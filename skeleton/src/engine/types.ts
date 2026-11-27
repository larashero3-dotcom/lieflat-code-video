/**
 * The skeleton's contract. Pure types + tiny pure helpers only: scripts/check.ts imports this in node.
 *
 * A film = ONE ordered list of slots (beats). Each slot has a role, a length and a fill. The fill is either a
 * registered move/filler (`{move: '<id>', props}`) or the product's own UI (`{fragment: Component, props}`).
 * Two cursors, one camera and one background field live ACROSS slots; the engine keeps them continuous.
 */
import type React from 'react';
import type {Theme} from '../moves/theme';

export type Role = 'hook' | 'ask' | 'work' | 'proof' | 'handoff' | 'close';

/**
 * How a slot ENTERS (the transition from the previous slot, centred on the boundary).
 * carry  = the outgoing element flies/morphs into the incoming one (needs a shared anchor: `from` rect in the
 *          outgoing slot's last frame, `to` rect in the incoming slot's first frame)
 * follow = the camera pans with a cursor from slot to slot (needs a cursor keyed in both slots)
 * cut    = hard cut on the beat (give it a `motive`)
 * shrink = the whole outgoing frame shrinks into an element (`into` rect) of the incoming slot
 * push   = dive through an element (`through` rect) of the outgoing slot; the incoming slot grows out of it
 */
export type EnterKind = 'carry' | 'follow' | 'cut' | 'shrink' | 'push';

/** A time: frames (number), beats ('2b', needs bpm) or seconds ('1.5s'). Slot-local unless stated otherwise. */
export type T = number | `${number}b` | `${number}s`;

/** Screen rect in the 1920×1080 design space (or the film's size for fragments): [x, y, w, h, radius?]. */
export type Rect = [number, number, number, number, number?];

export type EvKind = 'type' | 'click' | 'tick' | 'whoosh' | 'cut' | 'land' | 'pop' | 'silence';
/** A sound-worthy event. `at` is slot-local inside a slot / a filler, global in the exported list. */
export type Ev = {at: T; kind: EvKind; hero?: boolean; gain?: number; dur?: T; note?: string};

/** Props every move / filler receives (moves read time with useT(t0) = global frame − t0). */
export type FillProps = {t0?: number; theme: Theme};

/** Props every product FRAGMENT receives. `t` is slot-local (frames since the slot's fill started). */
export type FragmentProps = {t: number; theme: Theme; size: {w: number; h: number}; dur: number};

/**
 * A registered fill (moves/*.tsx and fillers/*.tsx export these names; the registry collects them):
 *   export const dur: number                         natural length in frames @30
 *   export const roles: Role[]                       roles it suits (fillers; moves get them from the registry table)
 *   export const anchors?: (props) => Anchors        named rects for carry / shrink / push
 *   export const events?: (props) => Ev[]            sound-worthy moments, slot-local
 *   export const cursors?: (props) => {you?, agent?}  suggested cursor tracks (slot-local)
 *   export const needs?: string                      what it needs from the product (assets, copy)
 */
export type Anchors = {in?: Record<string, Rect>; out?: Record<string, Rect>};

export type FillModule = {
  C: React.FC<any>;
  dur: number;
  /** natural length for these props, when it depends on them (e.g. prompt length) */
  durOf?: (props: any) => number;
  roles: Role[];
  anchors?: (props: any) => Anchors;
  events?: (props: any) => Ev[];
  /** suggested You/Agent tracks (slot-local); used when the slot declares no `cursors` */
  cursors?: (props: any) => {you?: CursorTrack; agent?: CursorTrack};
  /** true = the fill paints its own opaque ground (the film's field will not show through). */
  opaque?: boolean;
  needs?: string;
};

export type CamKey = [T, number, number?, number?]; // [t, zoom, fx, fy] — fx/fy = design-space point at screen centre

export type CursorKey = [T, number, number]; // [t, x, y] in the slot's design space (the engine applies the camera)
export type CursorTrack = {
  path: CursorKey[];
  clicks?: T[];
  /** leave at the end of this slot (scale out) instead of carrying over into the next slot */
  exit?: boolean;
  /** hold still (no carry-over glide) — rarely needed */
  label?: string;
};

export type Enter =
  | EnterKind
  | {kind: 'carry'; from?: Rect | string; to?: Rect | string; dur?: T; carrier?: string}
  | {kind: 'follow'; dir?: [number, number]; dur?: T; by?: 'you' | 'agent'}
  | {kind: 'cut'; motive?: string}
  | {kind: 'shrink'; into?: Rect | string; dur?: T}
  | {kind: 'push'; through?: Rect | string; dur?: T};

export type Fill =
  | {move: string; props?: Record<string, unknown>}
  | {fragment: React.FC<FragmentProps & any>; props?: Record<string, unknown>; anchors?: Anchors; events?: Ev[]; opaque?: boolean};

export type Slot = {
  id?: string;
  role: Role;
  dur: T;
  fill: Fill;
  /** small caption over the slot: text, or {text, at, until, pos} (slot-local times) */
  caption?: string | {text: string; at?: T; until?: T; pos?: 'top' | 'bottom'};
  /** tint of the film's soft field behind this slot: one colour or a list of blob colours */
  field?: string | string[];
  /** camera keys (slot-local); or follow a cursor */
  camera?: CamKey[] | {follow: 'you' | 'agent'; zoom?: number; amount?: number; keys?: CamKey[]};
  enter?: Enter;
  cursors?: {you?: CursorTrack; agent?: CursorTrack};
  events?: Ev[];
  /** skip the first N frames of the fill (start a move mid-way) */
  skip?: T;
  /** outline points this slot tells (must match FilmConfig.outline entries) */
  covers?: string[];
  /** reference ids from lens/catalog.json (e.g. ['11', '29']) — the camera/transition language this slot uses; previs with `npm run animatic` */
  lens?: string[];
  note?: string;
};

/** color = puck (solid CSS colour), ink = tag text, tag = tag background (any CSS background, e.g. a brand gradient). */
export type CursorStyle = {label: string; color?: string; ink?: string; tag?: string};

export type FilmConfig = {
  title?: string;
  /** every point the film must tell — written FIRST; slots declare which points they cover */
  outline?: string[];
  /** optional length cap in seconds (no default cap: content decides length) */
  maxSeconds?: number;
  theme: Theme;
  /** soft colour-field blobs for the persistent background (defaults to theme.field) */
  field?: string[];
  fps?: number;
  bpm?: number;
  /** frame of beat 0 (default 0) */
  beatAnchor?: number;
  size?: {w: number; h: number};
  cursors?: {you?: CursorStyle; agent?: CursorStyle; scale?: number};
  beats: Slot[];
  /** extra global events (frames) */
  events?: Ev[];
};

// ---------------------------------------------------------------- pure helpers (node-safe)
export const ROLES: Role[] = ['hook', 'ask', 'work', 'proof', 'handoff', 'close'];

/** Resolve a time to frames. */
export const frames = (x: T | undefined, fps = 30, bpm?: number): number => {
  if (x === undefined) return 0;
  if (typeof x === 'number') return x;
  const v = parseFloat(x);
  if (x.endsWith('b')) {
    if (!bpm) throw new Error(`time "${x}" is in beats but the film has no bpm`);
    return (v * 60 * fps) / bpm;
  }
  if (x.endsWith('s')) return v * fps;
  return v;
};

export const enterKind = (e: Enter | undefined): EnterKind => (e === undefined ? 'cut' : typeof e === 'string' ? e : e.kind);

/** Identity helper so a config file gets full type checking: `export default defineFilm({...})`. */
export const defineFilm = (c: FilmConfig): FilmConfig => c;
