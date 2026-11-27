import React, {createContext, useContext, useEffect, useState} from 'react';
import {continueRender, delayRender} from 'remotion';
import {interpolateColors} from 'remotion';
import {p, rand, useG, easeIn} from '../kit';
import {Theme, alpha, fieldOf, themeFontsReady} from './theme';

/** Every move takes these. t0 = GLOBAL frame where the move starts (it reads time with useG()). */
export type MoveProps = {t0?: number; theme: Theme};

/**
 * Holds the frame until webfonts are loaded, then re-renders. Needed because moves MEASURE text during render:
 * measured before the font arrives = fallback widths = letters overlap or drift apart (a real bug we hit).
 */
export const useFontsReady = () => {
  const [ready, setReady] = useState(false);
  const [handle] = useState(() => delayRender('moves: fonts'));
  useEffect(() => {
    let live = true;
    Promise.all([themeFontsReady, document.fonts?.ready]).then(() => {
      if (live) setReady(true);
      continueRender(handle);
    });
    return () => { live = false; };
  }, [handle]);
  return ready;
};

/** Local time of a move: frames since t0, on the film's global clock (also waits for fonts, see useFontsReady). */
export const useT = (t0 = 0) => {
  useFontsReady();
  return useG() - t0;
};

/** Floating surface (card, field, chip) in the theme's material. */
export const surface = (th: Theme, r = th.radius, extra?: React.CSSProperties): React.CSSProperties => ({
  background: th.surface, borderRadius: r, boxShadow: th.shadow,
  border: `1px solid ${th.dark ? 'rgba(255,255,255,.07)' : alpha(th.ink, 0.06)}`, ...extra,
});

/** The ground: theme bg with a barely moving light falloff so no frame is flat. */
/**
 * Set by the skeleton engine when a slot shows the film's persistent soft field: every Ground becomes transparent so
 * one background runs under all slots (one take). Moves rendered outside the engine are unaffected.
 */
export const GroundCtx = createContext<{transparent: boolean}>({transparent: false});

export const Ground: React.FC<{theme: Theme; t: number; children?: React.ReactNode; tint?: string}> = ({theme, t, children, tint}) => {
  const {transparent} = useContext(GroundCtx);
  const x = 50 + Math.sin(t / 70) * 6;
  const y = 40 + Math.cos(t / 90) * 5;
  const glow = theme.dark ? 'rgba(255,255,255,.045)' : 'rgba(255,255,255,.55)';
  return (
    <div style={{position: 'absolute', inset: 0, overflow: 'hidden', background: transparent ? 'transparent' : tint ?? theme.bg}}>
      {!transparent && <div style={{position: 'absolute', inset: 0, background: `radial-gradient(70% 60% at ${x}% ${y}%, ${glow}, transparent 70%)`}} />}
      {children}
    </div>
  );
};

/** Soft drifting field built ONLY from the theme's field colours (never from a reference palette). */
export const SoftField: React.FC<{theme: Theme; t: number; colors?: string[]; base?: string; blur?: number; speed?: number; seed?: number; opacity?: number}> = ({
  theme, t, colors, base, blur = 110, speed = 1, seed = 1, opacity = 0.9,
}) => {
  const cs = colors ?? fieldOf(theme);
  const s = (t / 30) * speed;
  return (
    <div style={{position: 'absolute', inset: -260, background: base ?? theme.bg, overflow: 'hidden'}}>
      {cs.map((c, i) => (
        <div key={i} style={{position: 'absolute', width: 1000 + rand(seed + i) * 400, height: 820 + rand(seed + i * 3) * 300, borderRadius: '50%', background: c,
          filter: `blur(${blur}px)`, opacity,
          left: 120 + rand(seed * 7 + i) * 1500 + Math.sin(s * 0.33 + i * 1.9) * 160,
          top: 60 + rand(seed * 11 + i) * 900 + Math.cos(s * 0.27 + i * 1.3) * 120}} />
      ))}
    </div>
  );
};

/** Neutral product mark: pass the product's own SVG as children to replace it. */
export const Mark: React.FC<{theme: Theme; size?: number; kind?: 'ring' | 'dot' | 'bars' | 'diamond' | 'arc'; color?: string; on?: string}> = ({
  theme, size = 64, kind = 'arc', color, on,
}) => {
  const c = color ?? theme.accent;
  const o = on ?? (theme.dark ? theme.bg : '#fff');
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" style={{display: 'block', flex: 'none'}}>
      <rect x="0" y="0" width="24" height="24" rx={Math.min(12, theme.radius * 0.5)} fill={c} />
      {kind === 'ring' && <circle cx="12" cy="12" r="5.5" fill="none" stroke={o} strokeWidth="2.6" />}
      {kind === 'dot' && <circle cx="12" cy="12" r="4.5" fill={o} />}
      {kind === 'bars' && <path d="M7 16V9M12 16V6.5M17 16v-4" stroke={o} strokeWidth="2.6" strokeLinecap="round" />}
      {kind === 'diamond' && <path d="M12 5.5l6.5 6.5-6.5 6.5L5.5 12z" fill={o} />}
      {kind === 'arc' && <path d="M6.5 16.5a6.5 6.5 0 0 1 11 -6.5M17.5 16.5h0" stroke={o} strokeWidth="2.8" strokeLinecap="round" fill="none" />}
    </svg>
  );
};

/** Check glyph. */
export const Tick: React.FC<{size?: number; color: string; draw?: number}> = ({size = 24, color, draw = 1}) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" style={{display: 'block'}}>
    <path d="M5 12.5l4.2 4.2L19 7" stroke={color} strokeWidth={2.8} strokeLinecap="round" strokeLinejoin="round" pathLength={1} strokeDasharray={1} strokeDashoffset={1 - draw} />
  </svg>
);

/**
 * Words that build one by one: each enters muted, rises out of blur and settles to ink.
 * at = local frame of the first word, every = frames between words.
 */
export const BuildWords: React.FC<{text: string; t: number; at: number; every?: number; theme: Theme; color?: string; accentWords?: string[]; gap?: number; settle?: number}> = ({
  text, t, at, every = 4.5, theme, color, accentWords = [], gap = 0.26, settle = 9,
}) => (
  <>
    {text.split(' ').map((w, i) => {
      const d = at + i * every;
      const k = p(t, d, d + 7);
      const target = accentWords.includes(w.replace(/[.,!?:;]/g, '')) ? theme.accent : color ?? theme.ink;
      const c = interpolateColors(t, [d + 2, d + 2 + settle], [theme.muted, target]);
      return (
        <span key={i} style={{display: 'inline-block', marginRight: `${gap}em`, color: c, opacity: k, filter: `blur(${(1 - k) * 8}px)`,
          transform: `translateY(${(1 - k) * 0.18}em)`}}>{w}</span>
      );
    })}
  </>
);

/** Exit helper: 0→1 over n frames, accelerating (for blur-out exits). */
export const out = (t: number, at: number, n = 9) => p(t, at, at + n, easeIn);

/** A small label in the demo corner only (never inside a move). */
export const DemoLabel: React.FC<{text: string; theme: Theme}> = ({text, theme}) => (
  <div style={{position: 'absolute', left: 28, bottom: 20, fontFamily: theme.fontMono, fontSize: 18, color: theme.muted, opacity: 0.8, zIndex: 999}}>{text}</div>
);

let _probe: HTMLSpanElement | null = null;
/**
 * Text width in px exactly as the browser renders it (a hidden DOM probe, so optical sizing, kerning and variable
 * axes match the real text — canvas measureText ignores optical size and drifts on fonts like Fraunces/Bricolage).
 */
export const measure = (text: string, size: number, family: string, weight: number | string = 500, letterSpacing = 0) => {
  if (typeof document === 'undefined') return text.length * size * 0.55;
  if (!_probe) {
    _probe = document.createElement('span');
    Object.assign(_probe.style, {position: 'absolute', left: '-99999px', top: '0', whiteSpace: 'pre', visibility: 'hidden'});
    document.body.appendChild(_probe);
  }
  _probe.style.fontFamily = family;
  _probe.style.fontSize = `${size}px`;
  _probe.style.fontWeight = String(weight);
  _probe.style.letterSpacing = `${letterSpacing}px`;
  _probe.textContent = text;
  return _probe.getBoundingClientRect().width;
};
