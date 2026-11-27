// Usage: node tools/stills.mjs <entry> <outDir> <scale> <compId>:<f1,f2,...> [<compId>:<frames> ...]
// Frames may be fractions of the duration (0.5) or absolute frames (60). Bundles once, renders all stills.
import {bundle} from '@remotion/bundler';
import {renderStill, selectComposition} from '@remotion/renderer';
import path from 'node:path';
import fs from 'node:fs';

const [entry, outDir, scaleS, ...specs] = process.argv.slice(2);
const scale = Number(scaleS);
fs.mkdirSync(outDir, {recursive: true});
const serveUrl = await bundle({entryPoint: path.resolve(entry), onProgress: () => {}});
for (const spec of specs) {
  const [id, fr] = spec.split(':');
  const comp = await selectComposition({serveUrl, id, inputProps: {}});
  for (const s of fr.split(',')) {
    const v = Number(s);
    const frame = Math.min(comp.durationInFrames - 1, v < 1 && s.includes('.') ? Math.round(v * comp.durationInFrames) : Math.round(v));
    const output = path.join(outDir, `${id}_f${String(frame).padStart(3, '0')}.png`);
    await renderStill({serveUrl, composition: comp, frame, output, scale, inputProps: {}, chromiumOptions: {gl: 'swangle'}, logLevel: 'error'});
    console.log(output);
  }
}
