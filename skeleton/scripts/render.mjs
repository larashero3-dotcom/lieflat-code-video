import {bundle} from '@remotion/bundler';
import {openBrowser,selectComposition,renderStill,renderMedia,RenderInternals} from '@remotion/renderer';
import fs from 'node:fs/promises';import path from 'node:path';import {spawnSync} from 'node:child_process';
import {tsImport} from 'tsx/esm/api';
import {verifyAudio} from './verify_audio.mjs';
const sound=JSON.parse(await fs.readFile('src/soundtrack.json','utf8'));
const {soundErrors}=await tsImport('../src/engine/sound.ts',import.meta.url);
const mode=process.argv[2]??'preview';
if(!['preview','render','stills'].includes(mode))throw Error('Expected preview, render, or stills');
const errors=soundErrors(sound);
if(mode==='render' && errors.length) throw Error(errors.join(' '));
if(mode==='preview' && errors.length) console.warn('DRAFT ONLY: '+errors.join(' '));
for(const t of sound.tracks) await fs.access(path.join('public',t.src));
await fs.mkdir('.tmp/render',{recursive:true});await fs.mkdir('out',{recursive:true});
const serveUrl=await bundle({entryPoint:path.resolve('src/index.ts'),outDir:path.resolve('.tmp/bundle')});
const browser=await openBrowser('chrome',{browserExecutable:process.env.CHROME_PATH??null});
try{
 const inputProps={blur:process.env.MOTION_BLUR==='1'};
 const composition=await selectComposition({serveUrl,id:'Film',inputProps,puppeteerInstance:browser});
 const common={serveUrl,composition,inputProps,puppeteerInstance:browser,concurrency:2,logLevel:'error'};
 if(mode==='stills'){
  await fs.mkdir('out/stills',{recursive:true});
  const frames=[...new Set([0,...Array.from({length:12},(_,i)=>Math.round((composition.durationInFrames-1)*(i+1)/12))])];
  for(const frame of frames)await renderStill({...common,frame,scale:.5,output:`out/stills/${frame}.png`});
 }else{
  const chunks=[];
  for(let start=0;start<composition.durationInFrames;start+=200){
   const outputLocation=path.resolve(`.tmp/render/${start}.mp4`);chunks.push(outputLocation);
   await renderMedia({...common,frameRange:[start,Math.min(start+199,composition.durationInFrames-1)],scale:mode==='preview'?.5:1,codec:'h264',crf:18,muted:true,outputLocation});
   console.log(`Rendered ${Math.min(start+200,composition.durationInFrames)}/${composition.durationInFrames} frames`);
  }
  const opts={indent:false,logLevel:'error',binariesDirectory:null};
  const ff=RenderInternals.getExecutablePath({...opts,type:'ffmpeg'}),probe=RenderInternals.getExecutablePath({...opts,type:'ffprobe'});
  const env={...process.env,DYLD_LIBRARY_PATH:path.dirname(ff),LD_LIBRARY_PATH:path.dirname(ff)};
  const run=(bin,args)=>{const r=spawnSync(bin,args,{env,encoding:'utf8'});if(r.status!==0)throw Error(r.stderr||String(r.error));return r.stdout;};
  await fs.writeFile('.tmp/render/concat.txt',chunks.map(f=>"file '"+f.replaceAll("'","'\\''")+"'").join('\n'));
  const output=mode==='preview'?'out/preview.mp4':'out/film.mp4';
  const video='.tmp/render/picture.mp4';
  // Render picture chunks separately, then one uninterrupted audio pass to avoid AAC gaps at chunk joins.
  run(ff,['-v','error','-y','-f','concat','-safe','0','-i','.tmp/render/concat.txt','-c','copy',video]);
  if(sound.mode!=='silent' && sound.tracks.length) {
   const audioComposition=await selectComposition({serveUrl,id:'Soundtrack',puppeteerInstance:browser});
   if(sound.tracks.some(t=>(t.start??0)>=composition.durationInFrames/composition.fps)) throw Error('An audio track starts after the film ends.');
   await renderMedia({...common,composition:audioComposition,inputProps:{},codec:'aac',audioBitrate:'192k',enforceAudioTrack:true,outputLocation:'.tmp/render/sound.m4a'});
   run(ff,['-v','error','-y','-i',video,'-i','.tmp/render/sound.m4a','-map','0:v:0','-map','1:a:0','-c','copy','-movflags','+faststart',output]);
  } else await fs.copyFile(video,output);
  if(mode==='render' || sound.tracks.length) {
   const report=verifyAudio(output,{allowSilent:sound.mode==='silent'});
   if(report.status==='FAIL') throw Error('Exported audio failed verification; see '+output+'.audio.json');
  }
  const meta=JSON.parse(run(probe,['-v','error','-count_frames','-show_entries','stream=width,height,nb_read_frames,r_frame_rate:format=duration','-of','json',output]));
  if(Number(meta.streams[0].nb_read_frames)!==composition.durationInFrames)throw Error('Unexpected exported frame count');
  await fs.writeFile(output+'.json',JSON.stringify(meta,null,2));console.log(path.resolve(output));
 }
}finally{await browser.close({silent:true});}

