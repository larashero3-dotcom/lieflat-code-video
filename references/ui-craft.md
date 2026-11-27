# UI craft at video scale

Design each product's UI yourself, redrawn for video — not screenshotted. A few big elements per screen, real
content, one obvious focal action, a state change in every shot. Components below are in `starter/src/kit`.

## Scale
- Rebuild UI at 2–3× real size: body text ≥ 24 px at 1080p (Good Tape, OpenDesign), labels 24–27 px, icons ~40 px,
  primary control ≥ 25 % frame width (Affinity pill 27 % W), cursor ≥ 3.5 % H (Shotbase 6.5 %, ~70 px).
- One card at 40–60 % W with chrome removed (HyperFrames) *or* a window at 85–95 % W that bleeds off the edges
  (OpenDesign, Tim). Never a small complete window centred in margin.
- One value per result card at ≥ 56 px (Unily).

## Light look (Shotbase / Tim / Good Tape)
- Ground: off-white `#F8F8F6` with one huge blurred accent ellipse, or a drifting blurred wallpaper
  (`GradientField`, blur 80–90 px, 3–6 %/s drift). Add 2–3 % grain (`Grain`) to stop banding.
- Card: `cardStyle()` — white 97 %, radius 0.16 × height, `0 30px 80px rgba(10,30,60,.16), 0 2px 6px rgba(0,0,0,.06)`,
  inner 1 px highlight. Segmented controls: well `rgba(0,0,0,.05)`, selected tile white + `0 1px 3px rgba(0,0,0,.12)`.
- Accent: one product colour. Active chip tint = accent at 12 % alpha.
- Depth: unfocused rows/cards blur 2–6 px + opacity .5; focused element lifted (bigger shadow, scale 1.03).

## Glass (Good Tape / Unily)
- `Glass`: blur 18–24 px, fill 12–20 % white (light) or `rgba(38,36,46,.55)` (dark), border 1.5–2 px at 55–90 % white,
  inner top highlight. **Put something bright behind it** (Unily: a tilted slab with a purple rim crossing behind
  every card; Good Tape: a moving gradient or live footage) or the glass is invisible.
- Specular sweep on entry: `Sheen` (diagonal band, opacity .15, 25°, 14 f).

## Dark look (Linear)
- Void `#000`; app `#0f1013–#131419`; panel `#191a1d–#1b1d22`; raised input `#1e2128–#21262c` (+3–4 L per layer).
- `darkCardStyle()`: radial key light per card, 1 px `rgba(255,255,255,.06–.10)` top edge.
- Text `#d5–#e3` (never pure white in macro), secondary `#a4a5aa`, tertiary `#5e5f62`. Saturated colour only for status.
- Content resolves from noise (`NoiseText`, stagger 5–8 f so 3–5 rows are mid-reveal), never slides in.

## Cinematic hero shot (Cinematic-Shot)
- Real page DOM at 2× inside `Cam` with `perspective 1100–1400`, plane `rotateX 20–50°, rotateY ±10–25°, rotateZ ±10°`.
- `DOFPlane`: sharp band ≤ 15 % H whose angle crosses text baselines at 10–25°; back blur 10–12 px; rack by animating `focus`.
- `Spotlight` centred on the subject: falls to pure `#000` within ~45 % of the half-diagonal; mean frame luma < 8 %.
- One move per shot < 250 px/s; change lean on the cut. Grade neutral; colour comes from the product.
- End on the inverse: flat, sharp, static, typed CTA on black.

## Type
- One grotesk (Inter / Geist / Aeonik-like) + one mono; optional display face with a defined role.
- Statement 8–12 % H, tracking −2…−4 %; reading 2–3 % H. A line spans 60–90 % W when it is the subject.
- `Headline` for in-place builds/swaps; `SlotWheel` for the varying word in a fixed pill; `PunchIn` + `Highlight`
  for emphasis; `Slam` for triads/payoffs; `CountUp` for numbers.
- Inline media in a sentence: tiles at cap height × 1.6–1.8, radius ≈ 13 % (HyperFrames).

## Interaction
- `Pointer` on eased paths, always landing on the thing that changes next; press = scale .88 + `ClickRing` on the target.
- Typing ~1 char/frame for long prompts (25–30 cps), slower for short identity strings; caret always visible;
  include one human revision (type, delete, retype) in long films (Good Tape).
- Every click → state change within 3 f: label + colour + check; confetti/ring on key successes.
- Loading is a show, not a spinner: assets orbit and snap into place (HyperFrames), a carousel lands on the source
  system (Unily), cells go Thinking… → value (Tim).

## Backgrounds
- Never static. Change the background *family* only every 5–15 s, as chapter markers (HyperFrames).
- Fill empty areas with a large out-of-bounds shape or blooms, not flat colour (Unily slab).
