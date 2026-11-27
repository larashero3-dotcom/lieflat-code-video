/**
 * Resolves film.config into ONE timeline: absolute slot frames, transition windows, camera keys, the two cursor
 * tracks across slots and the event list. Pure functions of the frame (no React, no DOM) — the Film component,
 * scripts/check.ts and scripts/events.ts all read the same numbers.
 */
import {fillOf} from './registry';
import {
  Anchors, CamKey, CursorTrack, EnterKind, Ev, EvKind, FilmConfig, FillModule, Rect, Role, Slot, T, enterKind, frames,
} from './types';
import {mix} from '../moves/theme';

// ------------------------------------------------------------------ easing (copied from kit/motion to stay node-light)
const bez = (x1: number, y1: number, x2: number, y2: number) => (x: number) => {
  if (x <= 0) return 0;
  if (x >= 1) return 1;
  let t = x;
  for (let i = 0; i < 8; i++) {
    const cx = 3 * x1 * t * (1 - t) ** 2 + 3 * x2 * t * t * (1 - t) + t ** 3 - x;
    const d = 3 * x1 * (1 - t) ** 2 + 6 * (x2 - x1) * t * (1 - t) + 3 * (1 - x2) * t * t;
    if (Math.abs(d) < 1e-6) break;
    t -= cx / d;
    t = Math.max(0, Math.min(1, t));
  }
  return 3 * y1 * t * (1 - t) ** 2 + 3 * y2 * t * t * (1 - t) + t ** 3;
};
export const easeInOut = bez(0.65, 0, 0.35, 1);
export const easeOut = bez(0.16, 1, 0.3, 1);
export const easeIn = bez(0.55, 0, 0.9, 0.4);
export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
export const prog = (g: number, a: number, b: number, e = easeOut) => (b <= a ? (g >= a ? 1 : 0) : e(clamp01((g - a) / (b - a))));
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;

// ------------------------------------------------------------------ resolved types
export type Aff = {s: number; x: number; y: number}; // screen' = s·screen + (x, y)
export const IDENT: Aff = {s: 1, x: 0, y: 0};
export type Box = {x: number; y: number; w: number; h: number; r: number};

export type REnter = {
  kind: EnterKind;
  D: number; // window length (frames)
  a: number; // window start (global)
  b: number; // window end (global)
  at: number; // the boundary (global)
  A?: Rect; // outgoing anchor (design space of the previous slot)
  B?: Rect; // incoming anchor (design space of this slot)
  dir?: [number, number];
  motive?: string;
  carrier?: string;
};

export type RTrack = {keys: [number, number, number][]; clicks: number[]; exit: boolean}; // global frames, design px

export type RSlot = {
  i: number;
  id: string;
  role: Role;
  from: number;
  to: number;
  dur: number;
  t0: number; // global frame where the fill's local time is 0
  slot: Slot;
  mod?: FillModule; // registered move/filler
  fragment?: React.FC<any>;
  props: Record<string, unknown>;
  anchors: Anchors;
  design: {w: number; h: number}; // the fill's design space
  fit: Aff; // design → screen (before camera transitions)
  enter: REnter;
  camKeys: [number, number, number, number][]; // global frame, zoom, fx, fy
  follow?: {who: 'you' | 'agent'; zoom?: number; amount: number};
  drift: number;
  field: string[];
  caption?: {text: string; a: number; b: number; pos: 'top' | 'bottom'};
  tracks: {you?: RTrack; agent?: RTrack};
  renderFrom: number;
  renderTo: number;
};

export type GEv = {at: number; kind: EvKind; hero?: boolean; gain?: number; dur?: number; note?: string};

export type Film = {
  cfg: FilmConfig;
  fps: number;
  bpm?: number;
  beatAnchor: number;
  W: number;
  H: number;
  duration: number;
  slots: RSlot[];
  events: GEv[];
  fr: (x: T | undefined) => number;
};

const WIN: Record<EnterKind, number> = {carry: 14, follow: 18, cut: 0, shrink: 20, push: 16};

// ------------------------------------------------------------------ resolve
export const resolve = (cfg: FilmConfig): Film => {
  const fps = cfg.fps ?? 30;
  const W = cfg.size?.w ?? 1920;
  const H = cfg.size?.h ?? 1080;
  const fr = (x: T | undefined) => frames(x, fps, cfg.bpm);
  const scaleT = fps / 30;
  const baseField = cfg.field ?? [];
  let exact = 0; // boundaries are rounded from the EXACT cumulative time, so half-beat slots never drift off the grid
  const slots: RSlot[] = cfg.beats.map((s, i) => {
    const from = Math.round(exact);
    exact += fr(s.dur);
    const dur = Math.round(exact) - from;
    const isMove = 'move' in s.fill;
    const mod = isMove ? fillOf((s.fill as {move: string}).move) : undefined;
    const props = (s.fill.props ?? {}) as Record<string, unknown>;
    const fp = {...props, theme: cfg.theme}; // fills' anchors()/events()/cursors() may read the theme
    const anchors: Anchors = isMove ? (mod!.anchors?.(fp) ?? {}) : ((s.fill as {anchors?: Anchors}).anchors ?? {});
    const design = isMove ? {w: 1920, h: 1080} : {w: W, h: H};
    const fs = Math.min(W / design.w, H / design.h);
    const fit: Aff = {s: fs, x: (W - design.w * fs) / 2, y: (H - design.h * fs) / 2};
    const skip = fr(s.skip);
    const t0 = from - skip;
    const e = s.enter;
    const kind = i === 0 ? 'cut' : enterKind(e);
    const eo = (typeof e === 'object' ? e : {}) as Record<string, unknown>;
    const D = kind === 'cut' ? 0 : Math.round(eo.dur !== undefined ? fr(eo.dur as T) : WIN[kind] * scaleT);
    const enter: REnter = {kind, D, a: from - D / 2, b: from + D / 2, at: from, motive: eo.motive as string | undefined, carrier: eo.carrier as string | undefined,
      dir: eo.dir as [number, number] | undefined};
    // camera
    let camKeys: RSlot['camKeys'] = [];
    let follow: RSlot['follow'];
    const cam = s.camera;
    const toKeys = (ks: CamKey[]) => ks.map(([t, z, x, y]) => [from + fr(t), z, x ?? design.w / 2, y ?? design.h / 2] as [number, number, number, number]);
    if (Array.isArray(cam)) camKeys = toKeys(cam);
    else if (cam) {
      camKeys = cam.keys ? toKeys(cam.keys) : [];
      follow = {who: cam.follow, zoom: cam.zoom, amount: cam.amount ?? 0.6};
    }
    // field
    const field = s.field === undefined ? baseField : Array.isArray(s.field) ? s.field : [s.field, mix(s.field, '#ffffff', 0.35), s.field, mix(s.field, cfg.theme.bg, 0.45)];
    // caption
    let caption: RSlot['caption'];
    if (s.caption) {
      const c = typeof s.caption === 'string' ? {text: s.caption} : s.caption;
      caption = {text: c.text, a: from + (c.at !== undefined ? fr(c.at) : 6 * scaleT), b: from + (c.until !== undefined ? fr(c.until) : dur - 4 * scaleT), pos: c.pos ?? 'bottom'};
    }
    // cursors: slot-declared (slot-local) or the fill's suggestion (fill-local)
    const tracks: RSlot['tracks'] = {};
    const decl = s.cursors;
    const sugg = mod?.cursors?.(fp);
    for (const who of ['you', 'agent'] as const) {
      // per actor: the slot's track wins; else the fill's suggestion. `{path: []}` silences an actor.
      const own = decl?.[who];
      const tr: CursorTrack | undefined = own ?? sugg?.[who];
      if (!tr || !tr.path.length) continue;
      const base = own ? from : t0;
      tracks[who] = {keys: tr.path.map(([t, x, y]) => [base + fr(t), x, y]), clicks: (tr.clicks ?? []).map((c) => base + fr(c)), exit: !!tr.exit};
    }
    return {i, id: s.id ?? `${i}-${s.role}`, role: s.role, from, to: from + dur, dur, t0, slot: s, mod, fragment: isMove ? undefined : (s.fill as {fragment: React.FC}).fragment,
      props, anchors, design, fit, enter, camKeys, follow, drift: 0.012, field, caption, tracks, renderFrom: from, renderTo: from + dur};
  });
  const duration = Math.round(exact);
  // anchors for transitions (need the neighbour)
  slots.forEach((s, i) => {
    const e = s.slot.enter;
    const eo = (typeof e === 'object' ? e : {}) as Record<string, unknown>;
    const prev = slots[i - 1];
    const pick = (v: unknown, side: Anchors['in'] | undefined): Rect | undefined =>
      Array.isArray(v) ? (v as Rect) : typeof v === 'string' ? side?.[v] : side?.main;
    if (s.enter.kind === 'carry') {
      s.enter.A = pick(eo.from, prev?.anchors.out);
      s.enter.B = pick(eo.to, s.anchors.in);
    } else if (s.enter.kind === 'shrink') s.enter.B = pick(eo.into, s.anchors.in);
    else if (s.enter.kind === 'push') s.enter.A = pick(eo.through, prev?.anchors.out);
    s.renderFrom = Math.floor(s.from - s.enter.D / 2);
    if (prev) prev.renderTo = Math.ceil(prev.to + s.enter.D / 2);
  });
  // events
  const events: GEv[] = [];
  const push = (base: number, list: Ev[] | undefined) => list?.forEach((e) => events.push({...e, at: base + fr(e.at), dur: e.dur !== undefined ? fr(e.dur) : undefined}));
  for (const s of slots) {
    if (s.mod?.events) push(s.t0, s.mod.events({...s.props, theme: cfg.theme}));
    if (s.slot.fill && 'fragment' in s.slot.fill) push(s.t0, s.slot.fill.events);
    push(s.from, s.slot.events);
    for (const who of ['you', 'agent'] as const) s.tracks[who]?.clicks.forEach((c) => events.push({at: c, kind: 'click', note: `${who} click`}));
    if (s.i > 0) {
      const k = s.enter.kind;
      if (k === 'cut') events.push({at: s.from, kind: 'cut', note: `cut into ${s.id}`});
      else events.push({at: s.enter.a, kind: 'whoosh', note: `${k} into ${s.id}`, gain: k === 'carry' ? -3 : 0});
    }
  }
  push(0, cfg.events);
  events.sort((a, b) => a.at - b.at);
  return {cfg, fps, bpm: cfg.bpm, beatAnchor: cfg.beatAnchor ?? 0, W, H, duration, slots, events, fr};
};

// ------------------------------------------------------------------ camera
/** Slot camera at global frame g: zoom s and the design point (fx, fy) at the screen centre. */
export const camAt = (F: Film, rs: RSlot, g: number): {s: number; fx: number; fy: number} => {
  const ks = rs.camKeys;
  let s = 1 + rs.drift * Math.max(0, g - rs.from) / F.fps;
  let fx = rs.design.w / 2;
  let fy = rs.design.h / 2;
  if (ks.length) {
    if (g <= ks[0][0]) [, s, fx, fy] = ks[0];
    else if (g >= ks[ks.length - 1][0]) [, s, fx, fy] = ks[ks.length - 1];
    else
      for (let i = 1; i < ks.length; i++) {
        if (g <= ks[i][0]) {
          const k = easeInOut(clamp01((g - ks[i - 1][0]) / Math.max(1, ks[i][0] - ks[i - 1][0])));
          s = Math.exp(lerp(Math.log(ks[i - 1][1]), Math.log(ks[i][1]), k));
          fx = lerp(ks[i - 1][2], ks[i][2], k);
          fy = lerp(ks[i - 1][3], ks[i][3], k);
          break;
        }
      }
  }
  if (rs.follow) {
    const tr = rs.tracks[rs.follow.who];
    if (tr) {
      const [ax, ay] = designAt(tr, g - 4);
      const on = prog(g, tr.keys[0][0] - 6, tr.keys[0][0] + 10, easeInOut) * (1 - prog(g, tr.keys[tr.keys.length - 1][0], tr.keys[tr.keys.length - 1][0] + 14, easeInOut));
      fx = lerp(fx, ax, rs.follow.amount * on);
      fy = lerp(fy, ay, rs.follow.amount * on);
      if (rs.follow.zoom) s = lerp(s, rs.follow.zoom, on);
    }
  }
  return {s, fx, fy};
};

/** Design point → screen point WITHOUT the transition transform (camera + fit). */
export const camPoint = (F: Film, rs: RSlot, g: number, x: number, y: number): [number, number] => {
  const c = camAt(F, rs, g);
  const sx = (x - c.fx) * c.s + rs.design.w / 2;
  const sy = (y - c.fy) * c.s + rs.design.h / 2;
  return [rs.fit.x + sx * rs.fit.s, rs.fit.y + sy * rs.fit.s];
};
export const camRect = (F: Film, rs: RSlot, g: number, r: Rect): Box => {
  const c = camAt(F, rs, g);
  const [x, y] = camPoint(F, rs, g, r[0], r[1]);
  const k = c.s * rs.fit.s;
  return {x, y, w: r[2] * k, h: r[3] * k, r: (r[4] ?? 0) * k};
};

// ------------------------------------------------------------------ transitions
export type Layer = {aff: Aff; opacity: number; clip?: Box; blur?: [number, number]; z: number; ghost?: boolean};
const full = (F: Film): Box => ({x: 0, y: 0, w: F.W, h: F.H, r: 0});
const lerpBox = (a: Box, b: Box, k: number): Box => ({x: lerp(a.x, b.x, k), y: lerp(a.y, b.y, k), w: lerp(a.w, b.w, k), h: lerp(a.h, b.h, k), r: lerp(a.r, b.r, k)});
/** Uniform affine that maps box `from` onto box `to` (scale by the geometric mean, centres aligned). */
const mapBox = (from: Box, to: Box, damp = 1): Aff => {
  const sFull = Math.sqrt((to.w / Math.max(1, from.w)) * (to.h / Math.max(1, from.h)));
  const s = Math.pow(sFull, damp);
  const cx0 = from.x + from.w / 2;
  const cy0 = from.y + from.h / 2;
  const cx1 = lerp(cx0, to.x + to.w / 2, damp);
  const cy1 = lerp(cy0, to.y + to.h / 2, damp);
  return {s, x: cx1 - cx0 * s, y: cy1 - cy0 * s};
};
export const applyAff = (a: Aff, x: number, y: number): [number, number] => [a.s * x + a.x, a.s * y + a.y];
export const affBox = (a: Aff, b: Box): Box => ({x: a.s * b.x + a.x, y: a.s * b.y + a.y, w: b.w * a.s, h: b.h * a.s, r: b.r * a.s});

const dirOf = (F: Film, inc: RSlot, out: RSlot): [number, number] => {
  if (inc.enter.dir) return inc.enter.dir;
  const by = (inc.slot.enter as {by?: 'you' | 'agent'})?.by;
  for (const who of by ? [by] : (['agent', 'you'] as const)) {
    const a = out.tracks[who];
    const b = inc.tracks[who];
    if (a && b) {
      const p0 = a.keys[a.keys.length - 1];
      const p1 = b.keys[0];
      const dx = p1[1] - p0[1] + F.W * 0.0001;
      const dy = p1[2] - p0[2];
      return Math.abs(dx) * 1.2 > Math.abs(dy) ? [Math.sign(dx), 0] : [0, Math.sign(dy)];
    }
  }
  return [1, 0];
};

/**
 * The layers a slot renders at frame g (usually one; a carry renders a bg + a ghost layer).
 * Handles both its own ENTER window and the next slot's window (its exit).
 */
export const layersOf = (F: Film, i: number, g: number): Layer[] => {
  const rs = F.slots[i];
  const next = F.slots[i + 1];
  if (g < rs.renderFrom || g >= rs.renderTo) return [];
  const id: Layer = {aff: IDENT, opacity: 1, z: 1};
  // ---- entering
  const e = rs.enter;
  if (i > 0 && e.kind !== 'cut' && g < e.b) {
    const prev = F.slots[i - 1];
    const k = prog(g, e.a, e.b, easeInOut);
    const kl = clamp01((g - e.a) / Math.max(1, e.b - e.a));
    if (e.kind === 'follow') {
      const [dx, dy] = dirOf(F, rs, prev);
      const sp = Math.abs(prog(g + 0.5, e.a, e.b, easeInOut) - prog(g - 0.5, e.a, e.b, easeInOut));
      return [{aff: {s: 1, x: dx * F.W * (1 - k), y: dy * F.H * (1 - k)}, opacity: 1, z: 2, blur: [Math.abs(dx) * sp * F.W * 0.06, Math.abs(dy) * sp * F.H * 0.06]}];
    }
    if (e.kind === 'shrink') return [{aff: IDENT, opacity: prog(g, e.a, e.a + e.D * 0.3), z: 1}];
    if (e.kind === 'push') {
      if (!e.A) return [{...id, opacity: kl}];
      const A = camRect(F, prev, e.at, e.A);
      const kk = Math.pow(kl, 1.6);
      const S1 = Math.max(F.W / A.w, F.H / A.h);
      const s = Math.pow(S1, kk);
      const c = {x: F.W / 2, y: F.H / 2};
      const cA = {x: A.x + A.w / 2, y: A.y + A.h / 2};
      const aO: Aff = {s, x: c.x - cA.x * s + (cA.x - c.x) * (1 - kk), y: c.y - cA.y * s + (cA.y - c.y) * (1 - kk)};
      const win = affBox(aO, A);
      const s0 = Math.min(A.w / F.W, A.h / F.H);
      const sI = lerp(s0, 1, kk);
      const cx = lerp(cA.x, c.x, kk);
      const cy = lerp(cA.y, c.y, kk);
      return [{aff: {s: sI, x: cx - (F.W / 2) * sI, y: cy - (F.H / 2) * sI}, opacity: prog(g, e.a, e.a + 4, easeOut), z: 3, clip: win}];
    }
    if (e.kind === 'carry') {
      if (!e.A || !e.B) return [{...id, opacity: prog(g, e.a, e.b)}];
      const A = camRect(F, prev, e.at, e.A);
      const B = camRect(F, rs, e.at, e.B);
      const C = lerpBox(A, B, k);
      return [
        {aff: mapBox(B, C, 0.3), opacity: prog(g, e.a + e.D * 0.25, e.a + e.D * 0.75, easeInOut), z: 1},
        {aff: mapBox(B, C), opacity: prog(g, e.a + e.D * 0.1, e.a + e.D * 0.5, easeInOut), z: 4, clip: C, ghost: true},
      ];
    }
  }
  // ---- exiting (the next slot's window)
  if (next && next.enter.kind !== 'cut' && g >= next.enter.a) {
    const ne = next.enter;
    const k = prog(g, ne.a, ne.b, easeInOut);
    const kl = clamp01((g - ne.a) / Math.max(1, ne.b - ne.a));
    if (ne.kind === 'follow') {
      const [dx, dy] = dirOf(F, next, rs);
      const sp = Math.abs(prog(g + 0.5, ne.a, ne.b, easeInOut) - prog(g - 0.5, ne.a, ne.b, easeInOut));
      return [{aff: {s: 1, x: -dx * F.W * k, y: -dy * F.H * k}, opacity: 1, z: 1, blur: [Math.abs(dx) * sp * F.W * 0.06, Math.abs(dy) * sp * F.H * 0.06]}];
    }
    if (ne.kind === 'shrink') {
      const B = ne.B ? camRect(F, next, ne.at, ne.B) : {x: F.W * 0.3, y: F.H * 0.3, w: F.W * 0.4, h: F.H * 0.4, r: 24};
      const C = lerpBox(full(F), B, k);
      const sC = Math.max(C.w / F.W, C.h / F.H);
      return [{aff: {s: sC, x: C.x + (C.w - F.W * sC) / 2, y: C.y + (C.h - F.H * sC) / 2}, opacity: 1 - prog(g, ne.a + ne.D * 0.8, ne.b, easeInOut), z: 3, clip: C}];
    }
    if (ne.kind === 'push') {
      if (!ne.A) return [{...id, opacity: 1 - kl}];
      const A = camRect(F, rs, ne.at, ne.A);
      const kk = Math.pow(kl, 1.6);
      const S1 = Math.max(F.W / A.w, F.H / A.h);
      const s = Math.pow(S1, kk);
      const c = {x: F.W / 2, y: F.H / 2};
      const cA = {x: A.x + A.w / 2, y: A.y + A.h / 2};
      return [{aff: {s, x: c.x - cA.x * s + (cA.x - c.x) * (1 - kk), y: c.y - cA.y * s + (cA.y - c.y) * (1 - kk)}, opacity: 1 - prog(g, ne.a + ne.D * 0.6, ne.b, easeInOut), z: 1}];
    }
    if (ne.kind === 'carry') {
      if (!ne.A || !ne.B) return [{...id, opacity: 1 - prog(g, ne.a, ne.b)}];
      const A = camRect(F, rs, ne.at, ne.A);
      const B = camRect(F, next, ne.at, ne.B);
      const C = lerpBox(A, B, k);
      return [
        {aff: mapBox(A, C, 0.3), opacity: 1 - prog(g, ne.a + ne.D * 0.15, ne.a + ne.D * 0.6, easeInOut), z: 0},
        {aff: mapBox(A, C), opacity: 1 - prog(g, ne.a + ne.D * 0.45, ne.a + ne.D * 0.85, easeInOut), z: 3, clip: C, ghost: true},
      ];
    }
  }
  return [id];
};

/** The slot's main (non-ghost) layer transform at g — used to place cursors on the moving content. */
export const mainAff = (F: Film, i: number, g: number): Aff => {
  const ls = layersOf(F, i, g).filter((l) => !l.ghost);
  return ls[0]?.aff ?? IDENT;
};

// ------------------------------------------------------------------ cursors
/** Design-space position on a track (eased between keys, clamped at the ends). */
export const designAt = (tr: RTrack, g: number): [number, number] => {
  const ks = tr.keys;
  if (g <= ks[0][0]) return [ks[0][1], ks[0][2]];
  for (let i = 1; i < ks.length; i++) {
    if (g <= ks[i][0]) {
      const k = easeInOut(clamp01((g - ks[i - 1][0]) / Math.max(1, ks[i][0] - ks[i - 1][0])));
      return [lerp(ks[i - 1][1], ks[i][1], k), lerp(ks[i - 1][2], ks[i][2], k)];
    }
  }
  const l = ks[ks.length - 1];
  return [l[1], l[2]];
};

const screenOn = (F: Film, i: number, g: number, x: number, y: number): [number, number] => {
  const rs = F.slots[i];
  const gg = Math.max(rs.renderFrom, Math.min(rs.renderTo - 1, g));
  const [sx, sy] = camPoint(F, rs, gg, x, y);
  return applyAff(mainAff(F, i, gg), sx, sy);
};

type Run = {segs: {i: number; tr: RTrack}[]; a: number; b: number};
const runsCache = new WeakMap<Film, Record<string, Run[]>>();
export const runsOf = (F: Film, who: 'you' | 'agent'): Run[] => {
  let c = runsCache.get(F);
  if (!c) { c = {}; runsCache.set(F, c); }
  if (c[who]) return c[who];
  const runs: Run[] = [];
  let cur: Run | null = null;
  F.slots.forEach((s, i) => {
    const tr = s.tracks[who];
    if (!tr) { cur = null; return; }
    if (!cur) { cur = {segs: [], a: tr.keys[0][0], b: 0}; runs.push(cur); }
    cur.segs.push({i, tr});
    cur.b = tr.keys[tr.keys.length - 1][0];
    if (tr.exit) cur = null;
  });
  c[who] = runs;
  return runs;
};

export type ActorState = {x: number; y: number; vis: number; press: number; born: number};
/** Screen position + visibility of a cursor at global frame g (continuous across slot boundaries). */
export const actorAt = (F: Film, who: 'you' | 'agent', g: number): ActorState | null => {
  for (const run of runsOf(F, who)) {
    if (g < run.a - 1 || g > run.b + 9) continue;
    // a cursor never outlives the slots it acts in (a hard cut takes it away with the picture)
    if (g >= F.slots[run.segs[run.segs.length - 1].i].renderTo || g < F.slots[run.segs[0].i].renderFrom) continue;
    let pos: [number, number] = [0, 0];
    const segs = run.segs;
    for (let j = 0; j < segs.length; j++) {
      const {i, tr} = segs[j];
      const first = tr.keys[0][0];
      const last = tr.keys[tr.keys.length - 1][0];
      if (g <= last || j === segs.length - 1) {
        if (g >= first || j === 0) {
          const [x, y] = designAt(tr, g);
          pos = screenOn(F, i, g, x, y);
        } else {
          // gliding from the previous slot's last key to this slot's first key (screen space)
          const p = segs[j - 1];
          const pl = p.tr.keys[p.tr.keys.length - 1];
          const a = screenOn(F, p.i, g, pl[1], pl[2]);
          const b = screenOn(F, i, g, tr.keys[0][1], tr.keys[0][2]);
          const k = easeInOut(clamp01((g - pl[0]) / Math.max(1, first - pl[0])));
          pos = [lerp(a[0], b[0], k), lerp(a[1], b[1], k)];
        }
        break;
      }
    }
    const clicks = segs.flatMap((s) => s.tr.clicks);
    const press = Math.max(0, ...clicks.map((c) => (g < c - 2 || g > c + 6 ? 0 : g <= c ? (g - c + 2) / 2 : 1 - (g - c) / 6)));
    const vis = Math.min(1, (1 - prog(g, run.b, run.b + 8, easeIn)));
    return {x: pos[0], y: pos[1], vis, press, born: run.a};
  }
  return null;
};

// ------------------------------------------------------------------ field colours across slots
/** Which slot "owns" the background at g and the blend toward the next slot's field. */
export const fieldAt = (F: Film, g: number): {a: string[]; b: string[]; k: number} => {
  const i = Math.max(0, F.slots.findIndex((s) => g < s.to));
  const s = F.slots[i] ?? F.slots[F.slots.length - 1];
  const next = F.slots[s.i + 1];
  if (next && g >= next.enter.a) {
    const k = next.enter.kind === 'cut' ? (g >= next.from ? 1 : 0) : prog(g, next.enter.a, next.enter.b, easeInOut);
    return {a: s.field, b: next.field, k};
  }
  const prev = F.slots[s.i - 1];
  if (prev && s.enter.kind !== 'cut' && g < s.enter.b) return {a: prev.field, b: s.field, k: prog(g, s.enter.a, s.enter.b, easeInOut)};
  return {a: s.field, b: s.field, k: 0};
};

/** Cumulative parallax of the field from 'follow' pans (the world slides with the camera). */
export const fieldPan = (F: Film, g: number): [number, number] => {
  let x = 0;
  let y = 0;
  F.slots.forEach((s, i) => {
    if (i === 0 || s.enter.kind !== 'follow') return;
    const [dx, dy] = dirOf(F, s, F.slots[i - 1]);
    const k = prog(g, s.enter.a, s.enter.b, easeInOut);
    x -= dx * F.W * 0.18 * k;
    y -= dy * F.H * 0.18 * k;
  });
  return [x, y];
};

// ------------------------------------------------------------------ beats
export const beatOf = (F: Film, g: number) => (F.bpm ? ((g - F.beatAnchor) * F.bpm) / (60 * F.fps) : NaN);
export const beatFrame = (F: Film, k: number) => F.beatAnchor + (k * 60 * F.fps) / (F.bpm ?? 120);
