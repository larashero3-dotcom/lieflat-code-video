import fs from 'node:fs';
import {verifyAudio} from './verify_audio.mjs';
import {RenderInternals} from '@remotion/renderer';
import path from 'node:path';import {spawnSync} from 'node:child_process';import {fileURLToPath} from 'node:url';
const ff=RenderInternals.getExecutablePath({indent:false,logLevel:'error',binariesDirectory:null,type:'ffmpeg'});
const env={...process.env,PATH:path.dirname(ff)+path.delimiter+(process.env.PATH??''),DYLD_LIBRARY_PATH:path.dirname(ff),LD_LIBRARY_PATH:path.dirname(ff)};
const args=process.argv.slice(2);if(!args.length)args.push('out/film.mp4');
const script=path.join(path.dirname(fileURLToPath(import.meta.url)),'verify_film.py');
const r=spawnSync(process.env.PYTHON??'python3',[script,...args],{env,stdio:'inherit'});
if(r.error)console.error(r.error.message);
const sound=JSON.parse(fs.readFileSync('src/soundtrack.json','utf8'));
const audio=verifyAudio(args[0],{allowSilent:sound.mode==='silent' && !!sound.reason?.trim() && sound.tracks.length===0});
process.exit(r.status===0 && audio.status!=='FAIL'?0:1);

