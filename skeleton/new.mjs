import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const arg=process.argv[2];if(!arg)throw Error('Usage: node skeleton/new.mjs <empty-project-directory>');
const target=path.resolve(arg);
await fs.mkdir(target,{recursive:true});
if((await fs.readdir(target)).length)throw Error('Destination must be empty; existing work will not be overwritten.');
const copy=async(a,b)=>{await fs.mkdir(path.dirname(b),{recursive:true});await fs.cp(a,b,{recursive:true});};
for(const f of ['tsconfig.json','remotion.config.ts','LICENSE.md','THIRD_PARTY_NOTICES.md'])await copy(path.join(root,'starter',f),path.join(target,f));
await copy(path.join(root,'starter/src/kit'),path.join(target,'src/kit'));
await copy(path.join(root,'skeleton/src'),path.join(target,'src'));
await copy(path.join(root,'moves'),path.join(target,'src/moves'));
await copy(path.join(root,'skeleton/fillers'),path.join(target,'src/fillers'));
await copy(path.join(root,'skeleton/scripts'),path.join(target,'scripts'));
await copy(path.join(root,'scripts/verify_audio.mjs'),path.join(target,'scripts/verify_audio.mjs'));
await copy(path.join(root,'scripts/verify_film.py'),path.join(target,'scripts/verify_film.py'));
await copy(path.join(root,'scripts/requirements.txt'),path.join(target,'scripts/requirements.txt'));
await copy(path.join(root,'lens'),path.join(target,'lens'));
await copy(path.join(root,'references'),path.join(target,'references'));
const guide=(await fs.readFile(path.join(root,'skeleton/README.md'),'utf8')).replaceAll('../references/','./').replaceAll('fillers/README.md','../src/fillers/README.md').replaceAll('../moves/README.md','../src/moves/README.md');
await fs.writeFile(path.join(target,'references/skeleton.md'),guide);
for(const [name,from] of [['moves','../skeleton/README.md'],['fillers','../README.md']]){
 const file=path.join(target,'src',name,'README.md');
 await fs.writeFile(file,(await fs.readFile(file,'utf8')).replaceAll(from,'../../references/skeleton.md'));
}
for(const f of ['package.json','package-lock.json'])await copy(path.join(root,'skeleton',f),path.join(target,f));
await fs.mkdir(path.join(target,'public'),{recursive:true});
await fs.writeFile(path.join(target,'.gitignore'),'node_modules/\nout/\n.tmp/\n.venv/\n.DS_Store\n');
await fs.writeFile(path.join(target,'README.md'),'# New film\n\nEdit src/film.config.tsx around your product. Use its real UI and assets; the defaults are a neutral mechanism demo.\n\nRun npm ci, npm run typecheck, npm run check, npm run preview, then npm run render. Set CHROME_PATH to reuse an existing Chrome.\n\nPixel checks: install scripts/requirements.txt in a Python virtual environment, then PYTHON=<venv-python> npm run verify -- out/film.mp4.\n\nConfigure src/soundtrack.json with licensed music in public/ before final rendering. Narration is optional; add sound effects where useful. The untouched sample is a silent draft and final rendering rejects it. npm run events exports timing cues.\n\nRead references/ui-craft.md, references/rhythm-templates.md and references/sound.md before composing.\n');
console.log(target);

