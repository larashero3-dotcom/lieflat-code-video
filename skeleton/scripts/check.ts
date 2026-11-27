/**
 * Lints src/film.config.tsx against the skeleton's rules. Run: npm run check   (exit 1 on any FAIL)
 * It resolves the config with the SAME code the Film uses, so frames/beats/anchors here are what renders.
 */
import config from '../src/film.config';
import sound from '../src/soundtrack.json';
import {soundErrors, type Sound} from '../src/engine/sound';
import {existsSync} from 'node:fs';
import path from 'node:path';
import {resolve, beatOf, RSlot} from '../src/engine/timeline';
import {ROLES} from '../src/engine/types';

type Row = {rule: string; value: string; target: string; level: 'PASS' | 'WARN' | 'FAIL'; hint?: string};
const rows: Row[] = [];
const add = (rule: string, level: Row['level'], value: string, target: string, hint?: string) => rows.push({rule, level, value, target, hint: level === 'PASS' ? undefined : hint});

let F: ReturnType<typeof resolve>;
try {
  F = resolve(config);
} catch (e) {
  console.error(`config does not resolve: ${(e as Error).message}`);
  process.exit(1);
}
const audioErrors = soundErrors(sound as Sound);
for (const t of (sound as Sound).tracks) {
  if (!existsSync(path.join('public', t.src))) audioErrors.push(`Missing public/${t.src}`);
  if ((t.start ?? 0) >= F.duration / F.fps) audioErrors.push(`Audio starts after film end: ${t.src}`);
}
add('Soundtrack ready', audioErrors.length ? 'FAIL' : 'PASS', audioErrors.join('; ') || sound.mode, 'music or user-requested silence', 'Configure src/soundtrack.json and verify the exported audio.');
const fps = F.fps;
const S = F.slots;
const sec = (f: number) => `${(f / fps).toFixed(2)}s`;
const name = (s: RSlot) => `${s.i}:${s.role}`;

// 1. slot table (printed first: it is the storyboard)
console.log(`\n${config.title ?? 'film'} — ${S.length} slots, ${sec(F.duration)} (${F.duration} f @ ${fps}${F.bpm ? `, ${F.bpm} bpm` : ''})`);
console.log('  #  role     enter   from     len     fill');
for (const s of S) {
  const fill = s.mod ? (s.slot.fill as {move: string}).move : `fragment ${s.fragment?.displayName ?? s.fragment?.name ?? ''}`;
  console.log(`  ${String(s.i).padEnd(2)} ${s.role.padEnd(8)} ${s.enter.kind.padEnd(7)} ${sec(s.from).padStart(7)} ${sec(s.dur).padStart(7)}  ${fill}${s.slot.note ? ` — ${s.slot.note}` : ''}`);
}

// 2. durations
const short = S.filter((s) => s.dur < fps * 0.5);
add('Every slot ≥ 0.5 s', short.length ? 'FAIL' : 'PASS', short.map(name).join(', ') || 'ok', '≥ 0.5 s', 'A slot under half a second is a flash; merge it or give it a beat.');
const nat = (s: RSlot) => s.mod!.durOf?.({...s.props, theme: config.theme}) ?? s.mod!.dur;
const cut = S.filter((s) => s.mod && s.dur + 1 < nat(s) * 0.6 && !s.slot.skip);
add('Moves not cut short', cut.length ? 'WARN' : 'PASS', cut.map((s) => `${name(s)} ${sec(s.dur)} of ${sec(nat(s))}`).join(', ') || 'ok', '≥ 60 % of the move',
  'The slot ends before the move pays off: lengthen it, use `skip` to start mid-way, or retime the move.');
const long = S.filter((s) => s.mod && s.role !== 'close' && s.dur > nat(s) * 2.2);
add('No overlong holds', long.length ? 'WARN' : 'PASS', long.map((s) => `${name(s)} ${sec(s.dur)} vs ${sec(nat(s))}`).join(', ') || 'ok', '≤ 2.2× the move',
  'The move finishes long before the slot does: shorten the slot or add state changes.');

// 3. contrast between slot lengths
const body = S.filter((s) => s.role !== 'close');
const lens = body.map((s) => F.fr(s.slot.dur)); // exact (unrounded) lengths
const ratio = Math.max(...lens) / Math.max(1, Math.min(...lens));
add('Longest : shortest slot', ratio >= 6 ? 'PASS' : ratio >= 3 ? 'WARN' : 'FAIL', `${ratio.toFixed(1)} : 1`, '≥ 6 : 1', 'Make the work slot long (5–9 s) and bridges short (0.7–1.5 s).');
let metro = '';
for (let i = 2; i < body.length; i++) {
  const t = [F.fr(body[i - 2].slot.dur), F.fr(body[i - 1].slot.dur), F.fr(body[i].slot.dur)];
  const m = (t[0] + t[1] + t[2]) / 3;
  if (t.every((x) => Math.abs(x - m) / m <= 0.15)) metro += `${i - 2}–${i} `;
}
add('No 3 equal slots in a row (close excluded)', metro ? 'FAIL' : 'PASS', metro || 'none', 'none', 'Vary neighbouring slot lengths by more than 15 %.');

// 4. transitions
const T = S.slice(1);
const carries = T.filter((s) => s.enter.kind === 'carry');
add('At least one carry', carries.length ? 'PASS' : 'FAIL', `${carries.length}`, '≥ 1', 'Pick one element that exists on both sides of a boundary and carry it (enter: {kind: "carry", from, to}).');
const carried = T.filter((s) => s.enter.kind !== 'cut').length;
const pct = T.length ? (carried / T.length) * 100 : 100;
add('Carried transitions (not cut)', pct >= 60 ? 'PASS' : 'WARN', `${pct.toFixed(0)} % (${carried}/${T.length})`, '≥ 60 %', 'Replace cuts with carry / follow / shrink / push.');
const bareCuts = T.filter((s) => s.enter.kind === 'cut' && !s.enter.motive);
add('Every cut names its motive', bareCuts.length ? 'WARN' : 'PASS', bareCuts.map(name).join(', ') || 'ok', 'all', 'enter: {kind: "cut", motive: "palette flip on the drop"}');
const noAnchor = T.filter((s) => (s.enter.kind === 'carry' && (!s.enter.A || !s.enter.B)) || (s.enter.kind === 'shrink' && !s.enter.B) || (s.enter.kind === 'push' && !s.enter.A));
add('carry/shrink/push have anchors', noAnchor.length ? 'FAIL' : 'PASS', noAnchor.map((s) => `${name(s)} ${s.enter.kind}`).join(', ') || 'ok', 'all',
  'Give the rect(s) (design px [x,y,w,h,r]) or a named anchor the fill exports (fillers/README).');
const lonelyFollow = T.filter((s) => s.enter.kind === 'follow' && !s.enter.dir && !(['you', 'agent'] as const).some((w) => s.tracks[w] && S[s.i - 1].tracks[w]));
add('follow has a cursor on both sides', lonelyFollow.length ? 'WARN' : 'PASS', lonelyFollow.map(name).join(', ') || 'ok', 'all', 'Key the same cursor at the end of the previous slot and the start of this one.');

const badKeys = S.flatMap((s) => (['you', 'agent'] as const).filter((w) => s.tracks[w]?.keys.some((k, j, a) => j > 0 && k[0] < a[j - 1][0])).map((w) => `${name(s)} ${w}`));
add('Cursor keys in time order', badKeys.length ? 'FAIL' : 'PASS', badKeys.join(', ') || 'ok', 'ascending', 'A cursor key earlier than the one before it makes the cursor jump backwards.');

// 5. beat grid
if (F.bpm) {
  const half = (30 * fps) / F.bpm;
  const off = (f: number) => { const x = (((f - F.beatAnchor) % half) + half) % half; return Math.min(x, half - x); };
  const bounds = T.map((s) => s.from);
  const on = bounds.filter((f) => off(f) <= fps * 0.05).length;
  add('Slot boundaries on the half-beat grid', on === bounds.length ? 'PASS' : on / Math.max(1, bounds.length) >= 0.7 ? 'WARN' : 'FAIL', `${on}/${bounds.length}`, 'all (±50 ms)',
    `Off-grid: ${T.filter((s) => off(s.from) > fps * 0.05).map((s) => `${name(s)} @ beat ${beatOf(F, s.from).toFixed(2)}`).join(', ')}. Give durations in beats ('4b').`);
  const keys = F.events.filter((e) => e.kind === 'click' || e.kind === 'land' || e.hero);
  const kon = keys.filter((e) => off(e.at) <= fps * 0.05).length;
  add('Clicks / lands / hero hits on the grid', keys.length === 0 || kon / keys.length >= 0.6 ? 'PASS' : 'WARN', `${kon}/${keys.length}`, '≥ 60 %', 'Shift cursor clicks to beat times.');
} else add('Beat grid', 'WARN', 'no bpm', 'set bpm', 'Pick the music first, then set bpm (+ beatAnchor) and give slot lengths in beats.');

// 6. roles and the end
add('Opens on a hook', S[0].role === 'hook' ? 'PASS' : 'WARN', S[0].role, 'hook');
const last = S[S.length - 1];
add('Ends on a close ≥ 3 s', last.role === 'close' && last.dur >= fps * 3 ? 'PASS' : 'WARN', `${last.role} ${sec(last.dur)}`, 'close ≥ 3 s', 'The end card must be readable: hold ≥ 3 s.');
const unknown = S.filter((s) => !ROLES.includes(s.role));
add('Known roles', unknown.length ? 'FAIL' : 'PASS', unknown.map(name).join(', ') || 'ok', ROLES.join('|'));
const misfit = S.filter((s) => s.mod && !s.mod.roles.includes(s.role));
add('Fill suits its role', misfit.length ? 'WARN' : 'PASS', misfit.map((s) => `${name(s)} (${(s.slot.fill as {move: string}).move} suits ${s.mod!.roles.join('/')})`).join(', ') || 'ok', 'per registry',
  'Allowed, but say why in the slot note.');
const total = F.duration / fps;
const cap = config.maxSeconds;
add('Length', cap == null || total <= cap ? 'PASS' : 'WARN', sec(F.duration), cap == null ? 'no cap (content decides)' : `≤ ${cap} s`,
  'Over the cap: list what could be cut and ask the user — never drop an outline point silently.');
const outline = config.outline ?? [];
const covered = new Set(S.flatMap((s) => s.slot.covers ?? []));
const missing = outline.filter((o) => !covered.has(o));
const stray = [...covered].filter((c) => outline.length && !outline.includes(c));
add('Outline covered', !outline.length ? 'WARN' : missing.length ? 'FAIL' : 'PASS',
  !outline.length ? 'no outline' : missing.length ? `missing: ${missing.join(' · ')}` : `${outline.length}/${outline.length}`,
  'every outline point told by a slot', !outline.length ? 'Write config.outline first (every point the film must tell) and mark slots with covers.' :
  `Add slots for the missing points${stray.length ? `; unknown covers: ${stray.join(', ')}` : ''}.`);
// lens ids (reference vocabulary): must exist; anti-examples warn
let LENS: {id: string; zh: string; en: string; status: string}[] = [];
try { LENS = require('../../lens/catalog.json').items; } catch { try { LENS = require('../lens/catalog.json').items; } catch { /* catalog not copied */ } }
const used = S.flatMap((s) => (s.slot.lens ?? []).map((id) => ({id: String(id).padStart(2, '0'), s})));
if (used.length) {
  const bad = used.filter((u) => LENS.length && !LENS.find((l) => l.id === u.id));
  const anti = used.filter((u) => LENS.find((l) => l.id === u.id && l.status === 'anti-example'));
  add('Lens ids exist', bad.length ? 'WARN' : 'PASS', bad.map((u) => `${name(u.s)} #${u.id}`).join(', ') || `${used.length} used`, 'ids in lens/catalog.json', 'See lens/index.html for the numbered reference.');
  if (anti.length) add('No anti-example lens', 'WARN', anti.map((u) => `${name(u.s)} #${u.id}`).join(', '), 'not 16 (PPT fade)', 'That tile is the slideshow anti-example.');
}
const ev = F.events.filter((e) => e.kind !== 'silence');
add('Sound-worthy events', ev.length >= S.length * 2 ? 'PASS' : 'WARN', `${ev.length}`, `≥ ${S.length * 2}`, 'Add type/tick/land events to slots (or use fills that export events()).');

const pad = (s: string, n: number) => (s + ' '.repeat(n)).slice(0, n);
console.log(`\n${pad('RULE', 40)}${pad('VALUE', 44)}${pad('TARGET', 14)}RESULT`);
for (const r of rows) {
  console.log(`${pad(r.rule, 40)}${pad(r.value, 44)}${pad(r.target, 14)}${r.level}`);
  if (r.hint) console.log(`    -> ${r.hint}`);
}
const fails = rows.filter((r) => r.level === 'FAIL').length;
const warns = rows.filter((r) => r.level === 'WARN').length;
console.log(`\n${fails} fail, ${warns} warn, ${rows.length - fails - warns} pass\n`);
process.exit(fails ? 1 : 0);
