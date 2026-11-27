/**
 * Writes out/events.json for scripts/mix.py from the config's events (fills' events(), slot events, cursor clicks,
 * transitions). Kinds map onto the mixer's SFX classes: type→key, cut→hit, land→lock; the rest pass through.
 * Run: npm run events
 */
import {mkdirSync, writeFileSync} from 'node:fs';
import config from '../src/film.config';
import {resolve} from '../src/engine/timeline';

const F = resolve(config);
const MAP: Record<string, string> = {type: 'key', click: 'click', tick: 'tick', whoosh: 'whoosh', cut: 'hit', land: 'lock', pop: 'pop', silence: 'silence'};
const events = F.events.map((e) => ({...e, at: Math.round(e.at), kind: MAP[e.kind] ?? e.kind, src: e.kind}));
mkdirSync('out', {recursive: true});
writeFileSync('out/events.json', JSON.stringify({fps: F.fps, duration: F.duration, bpm: F.bpm, beatAnchor: F.beatAnchor, events}, null, 1));
const count = events.reduce<Record<string, number>>((m, e) => ((m[e.src] = (m[e.src] ?? 0) + 1), m), {});
console.log(`wrote out/events.json: ${events.length} events ${JSON.stringify(count)}`);
