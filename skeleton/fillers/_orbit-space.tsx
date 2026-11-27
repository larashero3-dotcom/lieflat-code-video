/**
 * _orbit-space — the curved-card 3D engine shared by the orbit fillers (point-line-open, curved-card-orbit,
 * colourway-flip, deck-fly-in). Ported from examples/orbit-cards/src/orbit-cards/space.tsx.
 *
 * Every card is sliced into vertical strips; each strip sits on a cylinder with its own CSS perspective transform
 * (no preserve-3d), so cards really curve, orbit, flip and fly. Coordinates are CSS-like: x right, y down, z toward
 * the viewer; the eye sits at z = +P in front of the screen. Depth blur, drop shadow and a screen-space motion blur
 * (SVG gaussian, from the card's screen velocity) are applied once per card on a full-frame wrapper.
 *
 * Also here: the card SPEC (`OrbitCard`, the template's card-library shape so real frame-sequence captures work),
 * the ring geometry constants, the dot-grid stage, and the accent record (one dot that stretches with velocity).
 */
import React from 'react';
import {Img, staticFile} from 'remotion';
import {Theme, alpha} from '../moves/theme';

export const P = 1700; // focal length (px)
export const W = 1920; // design space
export const H = 1080;
const OV = 1.2; // strip overlap (px) so seams never show

export type V3 = [number, number, number];
export type Cam = {x: number; y: number; z: number; yaw: number; pitch: number};
export const CAM0: Cam = {x: 0, y: 0, z: 0, yaw: 0, pitch: 0};

export const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
export const lerp3 = (a: V3, b: V3, k: number): V3 => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];
/** z-index for screen-space overlays (cards use round(z + 10000)). */
export const OVER = 30000;

const rad = (d: number) => (d * Math.PI) / 180;
export const ry = (v: V3, a: number): V3 => {
  const c = Math.cos(a), s = Math.sin(a);
  return [v[0] * c + v[2] * s, v[1], -v[0] * s + v[2] * c];
};
const rz = (v: V3, a: number): V3 => {
  const c = Math.cos(a), s = Math.sin(a);
  return [v[0] * c - v[1] * s, v[0] * s + v[1] * c, v[2]];
};
const rx = (v: V3, a: number): V3 => {
  const c = Math.cos(a), s = Math.sin(a);
  return [v[0], v[1] * c - v[2] * s, v[1] * s + v[2] * c];
};

/** World point -> camera space. */
export const toCam = (p: V3, cam: Cam): V3 => rx(ry([p[0] - cam.x, p[1] - cam.y, p[2] - cam.z], rad(cam.yaw)), rad(cam.pitch));
/** Camera-space point -> screen px [x, y, scale]. */
export const proj = (c: V3): [number, number, number] => {
  const k = P / Math.max(1, P - c[2]);
  return [W / 2 + c[0] * k, H / 2 + c[1] * k, k];
};
/** z at which a flat plane shows at screen scale k. */
export const zOfK = (k: number) => P * (1 - 1 / k);

// ── card spec (the template's card library shape) ─────────────────────────────────────────────────────────────────
/**
 * One product artefact on a card. A frame sequence: `dir` = folder under public/ with f000.png … f(N-2).png +
 * final.png and `frames: N` (local frame i < N-1 plays f{iii}.png, else final.png — scripts/capture/anim.py writes
 * exactly this). A still: `src` (public/-relative path, or a URL / data: URI) and frames 1. `src` may also be a
 * function of the local frame (used by the generated placeholder cards). w/h = capture px (2× captures are fine).
 */
export type OrbitCard = {
  dir?: string;
  src?: string | ((i: number) => string);
  frames?: number;
  w: number;
  h: number;
  radius?: number; // corner radius in world px on a 600-px-tall ring card (default 14)
  patch?: [number, number, number, number][]; // capture-px rects painted over (hide a stray label)
  patchColor?: string;
};

const resolve = (s: string) => (/^(https?:|data:|blob:|\/)/.test(s) ? s : staticFile(s));
/** Image URL of a card at local animation frame i (clamped; past the last frame → final; i < 0 → first). */
export const cardSrc = (c: OrbitCard, i: number): string => {
  const n = c.frames ?? 1;
  const j = Math.max(0, Math.floor(i));
  if (typeof c.src === 'function') return c.src(Math.min(j, n - 1));
  if (c.src) return resolve(c.src);
  if (!c.dir) throw new Error('orbit card needs `dir` (frame sequence) or `src` (still)');
  if (j >= n - 1) return staticFile(`${c.dir}/final.png`);
  return staticFile(`${c.dir}/f${String(j).padStart(3, '0')}.png`);
};
export type Face = {src: string; iw: number; ih: number; patch?: [number, number, number, number][]; patchColor?: string};
export const faceOf = (c: OrbitCard, i: number): Face => ({src: cardSrc(c, i), iw: c.w, ih: c.h, patch: c.patch, patchColor: c.patchColor});

// ── ring geometry (craft constants from the template) ─────────────────────────────────────────────────────────────
export const RING_H = 600; // world height of a ring card
export const R = 2100; // ring radius
export const RING_Y = 250; // ring centre height
/** Hero card scale at the end of the point → line opening (the ring starts from here). */
export const HERO_K = 1.42;
export const HERO_FY = 16; // capture px under the card centre the opening settles on
/** World width of a card shown RING_H tall. */
export const wOf = (c: OrbitCard) => (RING_H * c.w) / c.h;
/** Slot i of a ring with step `step` deg, turned by `theta` deg. */
export const ringSlot = (i: number, step: number, theta: number) => {
  const phi = i * step - theta;
  const a = rad(phi);
  return {c: [R * Math.sin(a), RING_Y, -R + R * Math.cos(a)] as V3, yaw: phi, bend: 1 / R};
};
/** front-most first, then alternating neighbours: 0, 1, N-1, 2, N-2 … */
export const landOrder = (n: number) => {
  const o = [0];
  for (let k = 1; o.length < n; k++) {
    o.push(k);
    if (o.length < n && n - k !== k) o.push(n - k);
  }
  return o;
};
/** Screen-space motion blur (px, x/y) from two projected positions. */
export const mbOf = (a: number[], b: number[], gain = 0.42, cap = 40): [number, number] => [
  Math.min(cap, Math.abs(a[0] - b[0]) * gain),
  Math.min(cap, Math.abs(a[1] - b[1]) * gain),
];

// ── card in 3D ────────────────────────────────────────────────────────────────────────────────────────────────────
export type CardSpec = {
  id: string; // unique per frame (also the SVG filter id) — prefix it per filler instance
  front: Face;
  back?: Face; // shown (unmirrored) when the card is seen from behind
  c: V3; // centre, world px
  w: number; // world width (arc length)
  yaw: number; // deg
  tilt?: number; // deg, pitch of the card itself
  roll?: number; // deg
  bend?: number; // curvature 1/R (positive = convex toward its facing direction)
  strips?: number;
  radius?: number; // corner radius in world px
  opacity?: number;
  blur?: number; // extra depth blur px
  mblur?: [number, number]; // motion blur px (x, y) in screen space
  shadow?: number; // 0..1
  shade?: [string, number]; // shadow colour + base alpha (from the theme: shadeOf)
  bright?: number; // 1 = as captured
};
/** Card drop-shadow colour for a theme (ink on light grounds, black on dark). */
export const shadeOf = (th: Theme): [string, number] => (th.dark ? ['#000000', 0.5] : [th.ink, 0.22]);

/** Point on a (curved) card: u = arc coordinate from the centre, v = down from the centre (world px). */
export const cardPoint = (s: Pick<CardSpec, 'c' | 'yaw' | 'tilt' | 'roll' | 'bend'>, u: number, v: number): V3 => {
  const k = s.bend ?? 0;
  const local: V3 = k === 0 ? [u, v, 0] : [Math.sin(k * u) / k, v, (Math.cos(k * u) - 1) / k];
  let p = rz(local, rad(s.roll ?? 0));
  p = rx(p, rad(s.tilt ?? 0));
  p = ry(p, rad(s.yaw));
  return [s.c[0] + p[0], s.c[1] + p[1], s.c[2] + p[2]];
};

type StripT = {tf: string; back: boolean; z: number};
const stripTransforms = (s: CardSpec, cam: Cam, n: number) => {
  const out: StripT[] = [];
  const k = s.bend ?? 0;
  const sw = s.w / n;
  for (let j = 0; j < n; j++) {
    const u = (j + 0.5) * sw - s.w / 2; // arc coordinate
    const world = cardPoint(s, u, 0);
    const cp = toCam(world, cam);
    let nn: V3 = ry([0, 0, 1], k * u);
    nn = rz(nn, rad(s.roll ?? 0));
    nn = rx(nn, rad(s.tilt ?? 0));
    nn = ry(nn, rad(s.yaw));
    nn = ry(nn, rad(cam.yaw));
    nn = rx(nn, rad(cam.pitch));
    const view: V3 = [-cp[0], -cp[1], P - cp[2]];
    const back = nn[0] * view[0] + nn[1] * view[1] + nn[2] * view[2] < 0;
    const tf =
      `perspective(${P}px) translate3d(${cp[0].toFixed(2)}px,${cp[1].toFixed(2)}px,${cp[2].toFixed(2)}px) ` +
      `rotateX(${cam.pitch.toFixed(3)}deg) rotateY(${(cam.yaw + s.yaw).toFixed(3)}deg) rotateX(${(s.tilt ?? 0).toFixed(3)}deg) ` +
      `rotateZ(${(s.roll ?? 0).toFixed(3)}deg) rotateY(${((k * u * 180) / Math.PI).toFixed(3)}deg)`;
    out.push({tf, back, z: cp[2]});
  }
  return out;
};

/** Screen-space centre + scale of a card (for overlays / labels / anchors). */
export const cardScreen = (s: Pick<CardSpec, 'c'>, cam: Cam) => proj(toCam(s.c, cam));
/** Screen rect [x, y, w, h, r] of a card (bounding box of its four corners + mid-edges). */
export const cardRect = (s: Pick<CardSpec, 'c' | 'yaw' | 'tilt' | 'roll' | 'bend' | 'w' | 'radius'>, h: number, cam: Cam): [number, number, number, number, number] => {
  const pts: [number, number][] = [];
  for (const u of [-0.5, 0, 0.5]) for (const v of [-0.5, 0.5]) {
    const q = proj(toCam(cardPoint(s, u * s.w, v * h), cam));
    pts.push([q[0], q[1]]);
  }
  const xs = pts.map((q) => q[0]);
  const ys = pts.map((q) => q[1]);
  const x0 = Math.min(...xs), y0 = Math.min(...ys);
  const k = cardScreen(s, cam)[2];
  return [Math.round(x0), Math.round(y0), Math.round(Math.max(...xs) - x0), Math.round(Math.max(...ys) - y0), Math.round((s.radius ?? 14) * k)];
};

const Slice: React.FC<{f: Face; j: number; n: number; w: number; h: number; flip: boolean}> = ({f, j, n, w, h, flip}) => {
  const sw = w / n;
  const jj = flip ? n - 1 - j : j;
  const sc = w / f.iw;
  return (
    <div style={{position: 'absolute', inset: 0, overflow: 'hidden', transform: flip ? 'scaleX(-1)' : undefined}}>
      <Img src={f.src} style={{position: 'absolute', left: -jj * sw + OV, top: 0, width: w, height: h, maxWidth: 'none'}} />
      {f.patch?.map(([x0, y0, x1, y1], i) => (
        <div key={i} style={{position: 'absolute', left: x0 * sc - jj * sw + OV, top: y0 * sc, width: (x1 - x0) * sc, height: (y1 - y0) * sc, background: f.patchColor ?? '#F0EFEB'}} />
      ))}
    </div>
  );
};

/** One curved card. Everything is flattened into a full-frame wrapper so depth blur / shadow / motion blur apply once. */
export const Card3D: React.FC<{s: CardSpec; cam: Cam; z?: number}> = ({s, cam, z}) => {
  const f = s.front;
  const n = s.strips ?? 18;
  const h = (s.w * f.ih) / f.iw;
  const sw = s.w / n;
  const cz = toCam(s.c, cam)[2];
  if ((s.opacity ?? 1) <= 0.001 || cz > P - 60) return null;
  const ts = stripTransforms(s, cam, n);
  const sc = P / (P - cz);
  const r = s.radius ?? 14;
  const mb = s.mblur ?? [0, 0];
  const id = `mb-${s.id}`;
  const hasMb = mb[0] > 0.4 || mb[1] > 0.4;
  const blur = s.blur ?? 0;
  const sh = s.shadow ?? 1;
  const [shC, shA] = s.shade ?? ['#000000', 0.22];
  const filters: string[] = [];
  if (sh > 0) filters.push(`drop-shadow(0 ${(18 * sc).toFixed(1)}px ${(26 * sc).toFixed(1)}px ${alpha(shC, Number((shA * sh).toFixed(3)))})`);
  if (blur > 0.3) filters.push(`blur(${blur.toFixed(2)}px)`);
  if (hasMb) filters.push(`url(#${id})`);
  if (s.bright !== undefined && s.bright !== 1) filters.push(`brightness(${s.bright.toFixed(3)})`);
  return (
    <div style={{position: 'absolute', inset: 0, zIndex: z ?? Math.round(cz + 10000), opacity: s.opacity ?? 1, filter: filters.join(' ') || undefined}}>
      {hasMb && (
        <svg width={0} height={0} style={{position: 'absolute'}}>
          <filter id={id} x="-20%" y="-20%" width="140%" height="140%">
            <feGaussianBlur stdDeviation={`${mb[0].toFixed(2)} ${mb[1].toFixed(2)}`} />
          </filter>
        </svg>
      )}
      {ts.map((t, j) => {
        const face = t.back && s.back ? s.back : f;
        const first = j === 0;
        const last = j === n - 1;
        return (
          <div
            key={j}
            style={{
              position: 'absolute', left: W / 2 - sw / 2 - OV, top: H / 2 - h / 2, width: sw + 2 * OV, height: h,
              transform: t.tf, transformOrigin: '50% 50%', overflow: 'hidden', backfaceVisibility: 'visible',
              borderTopLeftRadius: first ? r : 0, borderBottomLeftRadius: first ? r : 0,
              borderTopRightRadius: last ? r : 0, borderBottomRightRadius: last ? r : 0,
            }}
          >
            <Slice f={face} j={j} n={n} w={s.w} h={h} flip={t.back} />
          </div>
        );
      })}
    </div>
  );
};

/** Flat element (type, chips) placed in the same 3D space. */
export const Flat3D: React.FC<{c: V3; cam: Cam; yaw?: number; w: number; h: number; z?: number; opacity?: number; blur?: number; children: React.ReactNode}> = ({c, cam, yaw = 0, w, h, z, opacity = 1, blur = 0, children}) => {
  const cp = toCam(c, cam);
  if (cp[2] > P - 60 || opacity <= 0.001) return null;
  const tf = `perspective(${P}px) translate3d(${cp[0].toFixed(2)}px,${cp[1].toFixed(2)}px,${cp[2].toFixed(2)}px) rotateX(${cam.pitch}deg) rotateY(${cam.yaw + yaw}deg)`;
  return (
    <div style={{position: 'absolute', inset: 0, zIndex: z ?? Math.round(cp[2] + 10000), opacity, filter: blur > 0.3 ? `blur(${blur.toFixed(2)}px)` : undefined}}>
      <div style={{position: 'absolute', left: W / 2 - w / 2, top: H / 2 - h / 2, width: w, height: h, transform: tf}}>{children}</div>
    </div>
  );
};

/**
 * Baseline offset (px, downward) from the vertical centre of a line-height:1 line box, for a font at `size`:
 * (ascent − descent) / 2 from the font's own metrics (canvas). Used to sit the record ON the baseline as a full stop.
 */
export const baselineOff = (family: string, size: number, weight: number | string = 700) => {
  if (typeof document === 'undefined') return size * 0.3;
  const c = document.createElement('canvas').getContext('2d');
  if (!c) return size * 0.3;
  c.font = `${weight} ${size}px ${family}`;
  const m = c.measureText('Hxy');
  const a = m.fontBoundingBoxAscent ?? size * 0.8;
  const d = m.fontBoundingBoxDescent ?? size * 0.2;
  return (a - d) / 2;
};

// ── stage + record ────────────────────────────────────────────────────────────────────────────────────────────────
/** Quiet dot grid (transparent; the film's field / Ground shows through). zoom > 1 = closer; shift = parallax px. */
export const DotGrid: React.FC<{theme: Theme; zoom?: number; shift?: number; opacity?: number}> = ({theme, zoom = 1, shift = 0, opacity = 1}) => {
  const step = 26 * zoom;
  const r = Math.max(0.9, 1.15 * zoom);
  return (
    <div
      style={{
        position: 'absolute', inset: 0, opacity,
        backgroundImage: `radial-gradient(circle, ${alpha(theme.ink, theme.dark ? 0.1 : 0.13)} ${r.toFixed(2)}px, transparent ${(r + 0.6).toFixed(2)}px)`,
        backgroundSize: `${step.toFixed(2)}px ${step.toFixed(2)}px`,
        backgroundPosition: `${(960 + shift).toFixed(1)}px 540px`,
        WebkitMaskImage: 'radial-gradient(ellipse 75% 70% at 50% 45%, #000 30%, rgba(0,0,0,0.25) 100%)',
      }}
    />
  );
};

export type Pt = {x: number; y: number; r: number};
/**
 * The accent record: one dot that stretches along its screen velocity (a = now, b = one frame earlier).
 * ring = 0..1 expanding pulse ring (the first pop); press = 0..1 squash for a click/press.
 */
export const RecordDot: React.FC<{a: Pt; b: Pt; color: string; ring?: number; z?: number}> = ({a, b, color, ring = 0, z}) => {
  const r = a.r;
  if (r < 0.3) return null;
  const vx = a.x - b.x;
  const vy = a.y - b.y;
  const sp = Math.hypot(vx, vy);
  const ang = (Math.atan2(vy, vx) * 180) / Math.PI;
  const stretch = 1 + Math.min(1.6, sp / (r * 3));
  return (
    <div style={{position: 'absolute', left: a.x, top: a.y, width: 0, height: 0, zIndex: z ?? OVER + 10000}}>
      {ring > 0 && ring < 1 && (
        <div style={{position: 'absolute', left: -r * (1 + ring * 2.4), top: -r * (1 + ring * 2.4), width: 2 * r * (1 + ring * 2.4), height: 2 * r * (1 + ring * 2.4), borderRadius: '50%', border: `2px solid ${alpha(color, 0.5 * (1 - ring))}`}} />
      )}
      <div style={{position: 'absolute', left: -r, top: -r, width: 2 * r, height: 2 * r, borderRadius: '50%', background: color, transform: `rotate(${ang.toFixed(2)}deg) scaleX(${stretch.toFixed(3)})`, boxShadow: `0 ${(r * 0.25).toFixed(1)}px ${(r * 0.7).toFixed(1)}px ${alpha(color, 0.32)}`}} />
    </div>
  );
};
