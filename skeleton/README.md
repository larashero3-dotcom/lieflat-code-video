# Skeleton — one beat structure, every slot filled by the product

A film is ONE config file (`src/film.config.tsx`): an ordered list of slots. The skeleton fixes only the beats and
the rhythm (hook → ask → work → proof → handoff → close), the camera, the two cursors and the timing. What goes in
a slot is decided by the product: its own UI fragment, or a move/filler from the library.

## Public setup

From the package root, run `node skeleton/new.mjs <empty-project-directory>`. Then enter that directory and run:

```bash
npm ci
# Add licensed music to public/ and configure src/soundtrack.json first.
npm run typecheck
npm run check
npm run preview
npm run render
```

Node.js 22+ is required. Set CHROME_PATH to use an existing Chrome; otherwise Remotion manages its browser. Google Fonts are fetched at render time. The destination must be empty. No private directory or existing node_modules is required.

This public selection includes nine actions. Its default is a neutral concept demo using generated placeholders; it does not contain Lieflat Charts captures. Use the user's product UI and assets when making a real film.

## The config
```tsx
export default defineFilm({
  theme,                          // moves/theme.ts Theme, built from the product's brand
  field: ['#…', '#…'],            // optional soft colour field under every slot (per-slot override: slot.field)
  bpm: 120, beatAnchor: 0,        // all times may be beats ('2b'), seconds ('1.5s') or frames (number)
  size: {w: 1920, h: 1080},       // moves are 1920×1080 and are fitted; fragments get the real size
  cursors: {you: {label: 'You'}, agent: {label: 'Agent', color, tag: 'linear-gradient(…)'}, scale: 1},
  beats: [
    {role: 'hook', dur: '5b', fill: {fragment: Hook, props: {...}}},
    {role: 'ask', dur: '6b', enter: {kind: 'carry', from: CHIP_RECT, to: 'main'}, fill: {move: 'input-bar-ask', props: {...}},
      camera: [[0, 2.4, x, y], [30, 2.0, x2, y2]], cursors: {you: {path: [[12, x, y], …], clicks: [90]}}, caption: 'one line'},
    …
  ],
});
```
Slot fields: `role`, `dur`, `fill` (`{move: id, props}` or `{fragment: Component, props, anchors?, events?}`),
`enter`, `camera` (keys `[t, zoom, fx, fy]` or `{follow: 'agent'|'you', amount, zoom?, keys?}`), `cursors`
(`{you?, agent?}` = `{path: [[t, x, y]…], clicks?, exit?}`; per actor the slot's track wins over the fill's
suggestion, `{path: []}` silences one), `caption` (string or `{text, at, until, pos}`), `field`, `events`,
`skip` (start the fill N frames in — also how one fragment continues across two slots), `note`.
All slot times are slot-local; positions are in the slot's design space (the engine applies camera + transition).

**Fragments** are the product's own UI: `({t, theme, size, dur, ...props}) => JSX`, `t` = slot-local frames. Rebuild
the real UI 1:1 (see SKILL.md "Filming a REAL product"), export its geometry (button rects, row ends) so the config
can key cursors, camera and anchors on real elements. The full-package product demos are not included in this selection.

## Roles
Lengths are reference ranges, not requirements: the content outline decides how many slots a film has and how long it runs.

| role | the viewer learns | typical fill | reference length |
|---|---|---|---|
| hook | what this is, in one striking image or line | product output already moving, a claim with live objects in it | 1–3 s |
| ask | what the user does (one sentence, one click) | the product's input: composer, bar, field | 3–4.5 s |
| work | the product doing it, visibly | the real UI under a following camera, the agent cursor on real rows | 3–8 s (longest) |
| proof | that it is true / broad | a hard-cut claim card, a metronome of outputs, counters, a grid | 1–4 s |
| handoff | where the result goes next | second device, export, share, the next tool | 3–5 s |
| close | name + where to get it | lockup carried from the last element, hold ≥ 3 s | 3–5 s |
Roles may repeat, be skipped or reordered (`ldg` has two proofs and no handoff). One outline point per slot: add `outline: string[]` to the config and `covers: string[]` to each slot; `npm run check` fails when a point is not covered.

Optional `lens: string[]` per slot names moves from the camera-language reference (`lens/index.html`, ids 01–64; mapping to kit / enter / moves / fillers in `lens/catalog.json`). It changes nothing in the render — it is vocabulary: `npm run check` warns on unknown ids or the anti-example 16 (PPT fade), and `npm run animatic` prints a link that plays those tiles full-screen at each slot's real length and BPM, a previs before any render.

## Transitions (`enter` of the incoming slot, centred on the boundary)
| enter | what happens | needs | default window |
|---|---|---|---|
| `carry` | the outgoing element flies/morphs into the incoming one: both scenes move with the anchor, a clipped ghost of each crossfades inside the morphing rect | `from` (rect in the outgoing slot, or a name in its fill's `anchors().out`) + `to` (rect / name in the incoming fill's `anchors().in`); default `main` | 14 f |
| `follow` | whip-pan: the camera follows a cursor from one slot to the next, field parallax + directional blur | the same cursor keyed at the end of A and start of B (or `dir: [dx, dy]`) | 18 f |
| `cut` | hard cut on the beat | `motive` (named in the check) | 0 |
| `shrink` | the whole outgoing frame shrinks into an element of the incoming slot | `into` rect / anchor name | 20 f |
| `push` | dive through an element of the outgoing slot; the incoming slot grows out of it | `through` rect / anchor name | 16 f |
`dur` overrides the window. Use a carry at least once (the check fails without one), ≥ 60 % non-cuts.

## Cursors, camera, field, events
- **Cursors** (`engine/cursors.tsx`): a round puck whose nose turns to the heading + an upright tag, You = ink,
  Agent = accent (or `cursors.*.color/tag/ink/label`). Tracks from consecutive slots join into one run: the cursor
  glides from its last key in slot A to its first key in slot B in screen space, so it never teleports; clicks
  squeeze + ring; a run ends 8 f after its last key, at `exit`, or when its slot is cut away.
- **Camera**: per-slot keys (log-space zoom, eased) or follow mode; with no keys a slow 1.2 %/s push. Moves keep
  their own internal cameras inside.
- **Field** (`engine/field.tsx`): one soft field under all slots; colours per slot blend across carries and hard-cut
  on cuts; `follow` pans it. Moves' `Ground` turns transparent inside the engine so the field runs through.
- **Events**: fills' `events()`, slot `events`, cursor clicks and transitions → `npm run events` → `out/events.json`
  (type→key, cut→hit, land→lock for an external soundtrack workflow).

## `npm run check`
Slot table, then: slot ≥ 0.5 s · move not cut below 60 % of its natural length (`durOf(props)` when it depends on
props) · no overlong holds · near-equal slot lengths flagged for review (not a duration-ratio quota) ·
≥ 1 carry · ≥ 60 % non-cuts · cuts name a motive · carry/shrink/push anchors resolve · follow has a cursor on both
sides · boundaries on the half-beat grid · clicks/lands on the grid · opens on a hook · close ≥ 3 s · fill suits role ·
length within `maxSeconds` if set (no default cap) · ≥ 2 sound events per slot.

The checker only sees config and pixels. Before delivery, use the complete-shot, join and meaningful-event review in `../SKILL.md` §§3b–3c. Camera drift and looping movement can pass a freeze check while the story has stopped progressing. Do not lengthen a slot to satisfy a ratio; review its actual actions and reading time.

## Rendered-frame checks and sound

`npm run stills` writes keyframes. `npm run preview` exports a full 960×540 preview; `npm run render` exports 1080p, in foreground chunks of at most 200 frames. Set MOTION_BLUR=1 to enable the six-sample wrapper.

For pixel checks, reuse a suitable Python environment or create a project-local venv:

```bash
python3 -m venv .venv
.venv/bin/python -m pip install -r scripts/requirements.txt
PYTHON=.venv/bin/python npm run verify -- out/film.mp4 --src src
```

Windows uses the venv's Scripts/python.exe and the shell's environment-variable syntax. The verification wrapper reuses Remotion's ffmpeg. It checks rendered frames for blanks, freezes, cadence, edge detail and end hold, and writes report.md, report.json, sheet.png and energy.png. Fix FAILs and inspect or explain WARNs. This does not replace visual review or prove correct product claims.

Configure `src/soundtrack.json` with licensed files in `public/`; see [Sound setup](../references/sound.md). Music is required for promotional delivery by default; narration is optional. No track is bundled. An unconfigured preview is a silent draft, and final rendering rejects missing music. Explicit user-requested silence requires `mode: "silent"` and a reason. Studio and exports share the same audio timeline; video chunks are combined with one uninterrupted audio pass. Final rendering and verification check actual audio presence, audibility and duration, and write `<video>.audio.json`. Listen to the final MP4 as well. `npm run events` supplies timing cues, not audio. The full advanced mixing toolkit remains private.

Read ../references/ui-craft.md and ../references/rhythm-templates.md before composing. The rhythm schemes are references: map them to film.config.tsx slots, and let content determine length.

## Limits (known)
- Moves/fillers are designed at 1920×1080; other sizes letterbox them (fit), only fragments lay out to `size`.
- Carry ghosts are crossfades inside a morphing rect — great between similar shapes (chip → header, logo → logo,
  frame → window), weaker between very different ones. Anchors are rects at the boundary; an element that moves
  during the window is not tracked.
- Cursor positions are keyed by hand (or suggested by fills); the engine does not know where UI elements are.
- A transition window is centred on the boundary, so the outgoing fill renders ~½ window past its slot and the
  incoming one from ~½ window before (fills must hold past `dur` and show something at t = 0).
- `two-actors-one-world` draws its own cursors (it predates the engine); don't add engine cursors to that slot.
- No motion blur by default (`blur` prop wraps `CameraMotionBlur`, 6× render time); `follow` adds its own directional blur.
