/**
 * Shared pieces for the fillers extracted from examples/soft-field (input-bar-ask, field-metronome, filmstrip-grid,
 * end-lockup). Pure functions of their props; every colour comes from the Theme.
 */
import React from 'react';
import {Img, interpolate, staticFile} from 'remotion';
import {clamp, easeInOut} from '../kit';
import {Theme, alpha, fieldOf, mix} from '../moves/theme';

/** staticFile() for project-relative paths; absolute URLs / data URIs pass through. */
export const srcOf = (src: string) => (/^(https?:|data:|blob:|\/)/.test(src) ? src : staticFile(src));

/** A photo that covers a w×h box. focus = object-position (0…1), zoom ≥ 1 crops further in, flip mirrors it. */
export const Photo: React.FC<{src: string; w: number; h: number; filter?: string; focus?: [number, number]; zoom?: number; flip?: boolean; style?: React.CSSProperties}> = ({
  src, w, h, filter, focus = [0.5, 0.5], zoom = 1, flip, style,
}) => (
  <div style={{position: 'absolute', left: 0, top: 0, width: w, height: h, overflow: 'hidden', ...style}}>
    <Img src={srcOf(src)} style={{position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', objectPosition: `${focus[0] * 100}% ${focus[1] * 100}%`,
      filter, transform: zoom !== 1 || flip ? `scale(${flip ? -zoom : zoom}, ${zoom})` : undefined, transformOrigin: `${focus[0] * 100}% ${focus[1] * 100}%`}} />
  </div>
);

/** Sphere colours derived from the theme: warm highlight = accent2 (or field[0]), cool body = accent. */
const sphereCols = (th: Theme) => {
  const f = fieldOf(th);
  const warm = th.accent2 ?? f[0];
  const cool = th.accent;
  return {
    core: mix(warm, '#ffffff', 0.82), warmA: warm, warmB: mix(warm, '#ffffff', 0.45), coolA: cool, coolB: mix(cool, '#000000', 0.45),
    base: [mix(f[0], '#ffffff', 0.55), mix(cool, '#ffffff', 0.45), mix(cool, '#000000', 0.25)],
  };
};
const clear = (c: string) => alpha(c, 0);
/** Layered radial gradients rolling slowly: warm highlight over a cool body, light core (the agent's presence). */
export const sphereBg = (th: Theme, t: number) => {
  const a = 0.9 + t * 0.03;
  const wx = 50 + Math.cos(a) * 24;
  const wy = 42 + Math.sin(a) * 20;
  const cx = 50 + Math.cos(a + 2.7) * 26;
  const cy = 58 + Math.sin(a + 2.7) * 22;
  const S = sphereCols(th);
  return [
    `radial-gradient(38% 34% at ${(wx + cx) / 2 + 6}% ${(wy + cy) / 2 - 12}%, ${alpha(S.core, 0.95)}, ${clear(S.core)} 75%)`,
    `radial-gradient(58% 50% at ${wx}% ${wy}%, ${S.warmA}, ${clear(S.warmA)} 72%)`,
    `radial-gradient(50% 46% at ${wx + 8}% ${wy - 6}%, ${S.warmB}, ${clear(S.warmB)} 70%)`,
    `radial-gradient(66% 60% at ${cx}% ${cy}%, ${S.coolA}, ${clear(S.coolA)} 78%)`,
    `radial-gradient(52% 44% at ${cx - 6}% ${cy + 12}%, ${S.coolB}, ${clear(S.coolB)} 74%)`,
    `linear-gradient(160deg, ${S.base[0]}, ${S.base[1]} 50%, ${S.base[2]})`,
  ].join(',');
};

/** The soft glowing sphere. x/y = centre (absolute) or omit for inline. glow 0…1 = outer halo. */
export const Sphere: React.FC<{theme: Theme; d: number; t: number; x?: number; y?: number; glow?: number; style?: React.CSSProperties}> = ({theme: th, d, t, x, y, glow = 0, style}) => (
  <div style={{position: x === undefined ? 'relative' : 'absolute', left: x === undefined ? undefined : x - d / 2, top: y === undefined ? undefined : y - d / 2,
    width: d, height: d, borderRadius: '50%', flex: 'none', ...style}}>
    {glow > 0 && <div style={{position: 'absolute', inset: -d * 0.35, borderRadius: '50%', background: `radial-gradient(closest-side, ${alpha(th.accent2 ?? th.accent, 0.35 * glow)}, ${alpha(th.accent, 0.12 * glow)} 60%, ${alpha(th.accent, 0)})`,
      transform: `scale(${1 + Math.sin(t / 14) * 0.04})`}} />}
    <div style={{position: 'absolute', inset: 0, borderRadius: '50%', overflow: 'hidden', background: sphereBg(th, t),
      boxShadow: `inset ${-d * 0.04}px ${-d * 0.06}px ${d * 0.12}px rgba(20,20,60,.22), inset ${d * 0.02}px ${d * 0.03}px ${d * 0.06}px rgba(255,255,255,.2)`}}>
      <div style={{position: 'absolute', inset: -d * 0.1, background: 'inherit', filter: `blur(${Math.max(1, d * 0.05)}px)`}} />
    </div>
  </div>
);

/** Directional motion blur (SVG) — only switched on when the speed is high. `id` must be unique in the frame. */
export const MoveBlur: React.FC<{sx: number; sy: number; id: string; children: React.ReactNode}> = ({sx, sy, id, children}) => {
  const on = sx > 0.6 || sy > 0.6;
  return (
    <div style={{position: 'absolute', inset: 0, filter: on ? `url(#${id})` : undefined}}>
      {on && (
        <svg width={0} height={0} style={{position: 'absolute'}}><filter id={id} x="-5%" y="-5%" width="110%" height="110%"><feGaussianBlur stdDeviation={`${sx.toFixed(2)} ${sy.toFixed(2)}`} /></filter></svg>
      )}
      {children}
    </div>
  );
};

/** Button press curve: 0→1 in 2 f before the click, back to 0 over 6 f. */
export const press = (t: number, clicks: number[]) => Math.max(0, ...clicks.map((c) => interpolate(t, [c - 2, c, c + 6], [0, 1, 0], clamp)));

/** Keyed path [t, x, y][] eased per segment (the same shape as a CursorTrack path; carried objects hang off it). */
export type Key3 = [number, number, number];
export const pathAt = (t: number, keys: Key3[], ease = easeInOut): [number, number] => {
  if (t <= keys[0][0]) return [keys[0][1], keys[0][2]];
  for (let i = 1; i < keys.length; i++) {
    const [f1, x1, y1] = keys[i];
    const [f0, x0, y0] = keys[i - 1];
    if (t <= f1) {
      const k = interpolate(t, [f0, f1], [0, 1], {...clamp, easing: ease});
      return [x0 + (x1 - x0) * k, y0 + (y1 - y0) * k];
    }
  }
  const l = keys[keys.length - 1];
  return [l[1], l[2]];
};

/** Hand-drawn tick, stroke-drawn (draw 0→1). */
export const TickMark: React.FC<{size: number; color: string; draw?: number; w?: number}> = ({size, color, draw = 1, w = 3.2}) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" style={{display: 'block', flex: 'none'}}>
    <path d="M5 12.5l4.5 4.5L19 7.5" stroke={color} strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" pathLength={1} strokeDasharray={1} strokeDashoffset={1 - Math.max(0, Math.min(1, draw))} />
  </svg>
);

/** Return-key glyph drawn as SVG (no special characters). */
export const ReturnGlyph: React.FC<{size: number; color: string}> = ({size, color}) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" style={{display: 'block', flex: 'none'}}>
    <path d="M19 5v7a3 3 0 0 1-3 3H6M10 10.5L5.5 15l4.5 4.5" />
  </svg>
);

/** Text on the ground, readable on light and dark themes. */
export const onAccent = (th: Theme) => (th.dark ? th.bg : '#ffffff');
