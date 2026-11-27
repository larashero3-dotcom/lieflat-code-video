import {tsImport} from 'tsx/esm/api';
import {verifyAudio} from './verify_audio.mjs';
const {content}=await tsImport('../src/content.ts',import.meta.url);
const report=verifyAudio('out/film.mp4',{allowSilent:!!content.silenceReason.trim()});
process.exitCode=report.status==='FAIL'?1:0;
