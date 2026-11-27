/**
 * THE FILM. One ordered list of slots — the skeleton fixes beats, rhythm, camera, cursors and timing; the product
 * decides what fills each slot. This starter is a neutral concept film made only of library fills (no product UI):
 * replace slots with the product's own fragments first (see skeleton/README.md), keep fills where they fit.
 * Run `npm run check` after every edit; it prints this as a slot table.
 */
import {defineFilm} from './engine/types';
import {field} from './moves/theme';

export default defineFilm({
  title: 'Halden — concept film',
  theme: field, // build the product's own Theme (moves/theme.ts) from its brand
  outline: ['Introduce the object', 'Show the input', 'Show processing', 'Show a payoff', 'Show output range', 'Name and next step'],
  bpm: 120, // every time below is in beats ('2b'); 15 frames per beat at 120 bpm
  field: ['#CFEFDF', '#FFE6B0', '#E4F1EA', '#BFE6D2'],
  beats: [
    {role: 'hook', covers: ['Introduce the object'], dur: '6b', fill: {move: 'point-line-open'}},
    {role: 'ask', covers: ['Show the input'], dur: '9b', enter: {kind: 'shrink', into: 'main'},
      fill: {move: 'input-bar-ask', props: {label: 'Ask Halden', prompt: 'Plan the launch week', every: 8, attach: {label: 'notes.md'}}},
      cursors: {agent: {path: [[122, 1415, 621], [134, 1395, 660]]}}}, // the Agent is born at the send button (out anchor `send`)
    {role: 'work', covers: ['Show processing'], dur: '12b', enter: {kind: 'follow', dir: [0, 1], by: 'agent'}, fill: {move: 'checklist-narration'},
      cursors: {agent: {path: [[0, 1200, 300], [40, 760, 470], [100, 1180, 610], [170, 1020, 720]]}}, caption: 'the agent plans while you watch'},
    {role: 'proof', covers: ['Show a payoff'], dur: '2b', enter: {kind: 'cut', motive: 'breath on the beat after the burst'}, fill: {move: 'icon-replaces-letter'}, note: 'payoff lands by f18; the rest of the move is hold (check WARNs, by design)'},
    {role: 'proof', covers: ['Show output range'], dur: '7b', enter: {kind: 'shrink', into: 'main'}, fill: {move: 'curved-card-orbit'}},
    {role: 'close', covers: ['Name and next step'], dur: '10b', enter: {kind: 'carry', carrier: 'front card → mark'}, fill: {move: 'end-lockup', props: {name: 'Halden', url: 'halden.example', footer: 'Concept film · fictional product'}}},
  ],
});

