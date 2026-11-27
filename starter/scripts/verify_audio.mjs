import {createRequire} from 'node:module';
import {spawnSync} from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
const require = createRequire(path.resolve('package.json'));
const {RenderInternals} = require('@remotion/renderer');
const options = {indent:false, logLevel:'error', binariesDirectory:null};
const ffmpeg = RenderInternals.getExecutablePath({...options,type:'ffmpeg'});
const ffprobe = RenderInternals.getExecutablePath({...options,type:'ffprobe'});
const env = {...process.env,DYLD_LIBRARY_PATH:path.dirname(ffmpeg),LD_LIBRARY_PATH:path.dirname(ffmpeg)};
function run(bin,args,binary=false) {
  const r=spawnSync(bin,args,{env,encoding:binary?null:'utf8',maxBuffer:256*1024*1024});
  if(r.error || r.status!==0) throw Error(String(r.error || r.stderr));
  return r.stdout;
}
export function verifyAudio(file,{allowSilent=false}={}) {
  const meta=JSON.parse(run(ffprobe,['-v','error','-show_streams','-show_format','-of','json',file]));
  const audio=meta.streams.find(s=>s.codec_type==='audio');
  const report={file,status:'PASS',errors:[],warnings:[],audioPresent:!!audio,intentionalSilence:allowSilent};
  if (!audio) { if(!allowSilent) report.errors.push('No audio stream. Add music before delivering a promotional film.'); }
  else {
    const wav=run(ffmpeg,['-v','error','-i',file,'-map','0:a:0','-vn','-ac','1','-ar','8000','-c:a','pcm_s16le','-f','wav','pipe:1'],true);
    let pcm=null;
    for(let pos=12;pos+8<=wav.length;) {
      const id=wav.toString('ascii',pos,pos+4), len=wav.readUInt32LE(pos+4);
      if(id==='data') {pcm=wav.subarray(pos+8,Math.min(wav.length,pos+8+len));break;}
      pos+=8+len+(len%2);
    }
    if(!pcm || pcm.length<2) report.errors.push('Audio could not be decoded.');
    else {
      const samples=Math.floor(pcm.length/2); let sum=0,peak=0,quiet=0,longestQuiet=0;
      for(let i=0;i<samples;i++) {const v=Math.abs(pcm.readInt16LE(i*2)/32768);sum+=v*v;peak=Math.max(peak,v);quiet=v<.001?quiet+1:0;longestQuiet=Math.max(longestQuiet,quiet);}
      const rms=Math.sqrt(sum/samples);report.rmsDb=rms?20*Math.log10(rms):null;report.peak=peak;report.decodedSeconds=samples/8000;report.longestQuietSeconds=longestQuiet/8000;
      if(!allowSilent && rms<.00056) report.errors.push('Audio is silent or effectively inaudible (RMS below -65 dBFS).');
      const duration=Number(meta.format.duration);
      if(!allowSilent && duration-report.decodedSeconds>.25) report.errors.push('Audio ends more than 0.25 seconds before the film.');
      if(peak>=.99) report.warnings.push('Audio approaches full scale; listen for clipping.');
      if(!allowSilent && longestQuiet/8000>2) report.warnings.push('More than 2 seconds of near-silence; confirm it is intentional.');
    }
  }
  if(report.errors.length) report.status='FAIL';
  else if(report.warnings.length) report.status='WARN';
  fs.writeFileSync(file+'.audio.json',JSON.stringify(report,null,2)+'\n');
  console.log(`Audio ${report.status}: ${[...report.errors,...report.warnings].join('; ') || (allowSilent?'user-requested silence':'audible audio verified')}`);
  return report;
}
if(process.argv[1] && import.meta.url===pathToFileURL(path.resolve(process.argv[1])).href) {
  const args=process.argv.slice(2),file=args.find(a=>!a.startsWith('--'))??'out/film.mp4';
  process.exitCode=verifyAudio(file,{allowSilent:args.includes('--allow-silent')}).status==='FAIL'?1:0;
}
