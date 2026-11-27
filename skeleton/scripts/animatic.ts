/**
 * Previs: turns the config's per-slot `lens` ids into a link that plays those reference tiles full-screen, each for
 * its slot's real duration, on the film's beat — a few-second animatic of the structure before any render.
 * Run: npm run animatic   → prints a file:// URL to lens/index.html?seq=…&dur=…
 */
import path from 'path';
import fs from 'fs';
import config from '../src/film.config';
import {resolve} from '../src/engine/timeline';

const F = resolve(config);
const seq: string[] = [];
const dur: string[] = [];
const valid = (id: string) => +id >= 1 && +id <= 64;
for (const [i, s] of F.slots.entries()) {
  const all = (s.slot.lens ?? []).map((x) => String(x).padStart(2, '0'));
  const ids = all.filter(valid);
  all.filter((id) => !valid(id)).forEach((id) => console.log(`skip ${i}:${s.slot.role} #${id} (not in lens/catalog.json)`));
  if (!ids.length) { console.log(`skip ${i}:${s.slot.role} (no lens ids — not in the animatic)`); continue; }
  console.log(`${String(i).padStart(2)} ${s.slot.role.padEnd(8)} ${(s.dur / F.fps).toFixed(2)}s  ${ids.map((id) => '#' + id).join(' ')}`);
  const each = s.dur / F.fps / ids.length;
  ids.forEach((id) => { seq.push(id); dur.push(each.toFixed(2)); });
}
if (!seq.length) { console.log('No slot has `lens: [...]` — add reference ids (see lens/index.html) to preview the structure.'); process.exit(0); }
const cands = [path.resolve(__dirname, '../lens/index.html'), path.resolve(__dirname, '../../lens/index.html')];
const page = cands.find((p) => fs.existsSync(p));
if (!page) throw new Error('Missing local lens/index.html; regenerate the project from this package.');
console.log(`${seq.length} tiles · ${dur.reduce((a, b) => a + +b, 0).toFixed(1)} s${F.bpm ? ` · ${F.bpm} bpm` : ''}`);
console.log(`file://${page}?seq=${seq.join(',')}&dur=${dur.join(',')}${F.bpm ? `&bpm=${F.bpm}` : ''}`);
