# Fillers — slot fills extracted selected from the example films

A filler is a move-shaped file: ONE mechanism, themed, no product strings. It fills one slot of the skeleton
(`../README.md`). The selected `moves/` are fillers too (the registry lists both).

## Contract (every file `fillers/<id>.tsx`)
```tsx
import {useT, Ground, surface} from '../moves/_shared';   // useT(t0) = global frame − t0 (waits for fonts)
import {Theme, alpha, mix, fieldOf} from '../moves/theme';
import type {Role, Rect, Ev, Anchors, CursorTrack} from '../engine/types';

export const dur = 150;                       // natural length, frames @30 fps
export const roles: Role[] = ['ask'];          // hook | ask | work | proof | handoff | close
export const needs = 'one prompt line; optional product mark';   // what the product must supply
export const anchors = (p: Props): Anchors => ({in: {bar: [400, 460, 1120, 160, 40]}, out: {bar: [...]}});
export const events = (p: Props): Ev[] => [{at: 40, kind: 'type'}, {at: 92, kind: 'click', hero: true}];
export const cursors = (p: Props): {you?: CursorTrack; agent?: CursorTrack} => ({you: {path: [[60, 900, 700], [90, 1400, 560]], clicks: [92]}});
export const InputBarAsk: React.FC<Props> = ({t0 = 0, theme, ...}) => { const t = useT(t0); ... };
export default InputBarAsk;
```
Rules:
- Props = `{t0?: number; theme: Theme}` + content props with NEUTRAL fictional defaults (never a real product's
  copy, logo or colours). Every colour/font/radius from `theme` (or a prop). Every value a pure function of `t`.
- Design space 1920×1080. Root = `<Ground theme t>` (the engine makes it transparent when the film's field shows)
  or your own full-bleed layer if the mechanism needs one (then mark it `opaque` in the README table).
- `t = 0` must already show a composition (the slot may enter on a carry/shrink); past `dur` it must HOLD with
  micro-motion, never vanish (the slot may run longer than `dur`).
- Never draw the You/Agent cursors yourself: the engine owns them across slots. Export suggested tracks in
  `cursors()` (slot-local frames, design-space px) — the engine uses them unless the slot overrides.
- `anchors().in` = rects of key elements at t = 0; `.out` = at t = dur. Name the main one `main`. They are what a
  `carry` / `shrink` / `push` transition morphs between.
- Assets come in as props (`staticFile`-relative paths + sizes/frame counts). No glyphs outside Latin; draw ticks as SVG.

## Index
Natural length in frames @30 (`dur`; `durOf(props)` where it depends on the props). All are non-opaque (the film's
field shows through) unless noted. Anchors: `in.main` at t = 0, `out.main` at t = dur.

| id | from | roles | dur | props (short) | needs from the product | anchors |
|---|---|---|---|---|---|---|
| `input-bar-ask` | soft-field | ask | durOf (~134–180) | label, prompt, every, attach {image?, label?}, image, imageBefore/After, placeholder, meta, tag, hint, button, y | one prompt line (≤ ~45 chars); optional reference image/file to drop in; optional photo behind | in: sphere · out: bar, `send`, `attach`; suggests a You track (drag + send click) |
| `end-lockup` | soft-field + word-reel | close | 154 (188 with sentence) | name, url, footer, mark (node), before/after, typeUrl, underline | name, URL, footer; optional SVG mark + sentence | in: 90 px sphere · out: lockup, `mark` |
| `point-line-open` | orbit-cards | hook | 100 | card (OrbitCard), dots [[x,y,r,c]], arcMid, lineColor, countLabel, grid | one hero card (captured frames); ideally dots measured on its final.png | in: `record` dot · out: centred card, `record` |
| `curved-card-orbit` | orbit-cards | proof | 130 | cards[] (cards[0] = hero), count {from, to, suffix, rest, sub}, turns, record, heroFrom, grid | 8–12 captured cards + a true count | in: hero · out: front card, `record`, `count` |
| `colourway-flip` | orbit-cards | proof | 96 | systems [{name, card}] ×4, card, label, ring, front, animFrom, recordFrom | one artefact captured in 4 colour systems + their names | in: card in the ring · out: card, `record`, `label` |
| `deck-fly-in` | orbit-cards | work, proof | 90 | slides[] (≤ 8), w/h, caption, keysLabel, pages | ≤ 8 slide images (16:9) + a caption | in: thumbnail spread · out: front slide, `caption`, `keys` |
<!-- C-ROWS -->

Shared helpers: `_softfield.tsx` (sphere, cover photo, directional blur, press curve, tick/return SVGs),
`_orbit-space.tsx` (curved-card 3D engine: strips on a cylinder, depth + screen-space motion blur; `OrbitCard` spec
`{dir|src, frames, w, h, radius?}` — frame i < N−1 plays `f{iii}.png`, else `final.png`), `_orbit-placeholders.ts`
(text-free themed placeholder cards/slides, so orbit fillers render with no assets).


Only the six fillers listed here and their shared helpers are included. The default cards are generated placeholders, not the original product captures. Supply the user product's content and assets through props.
