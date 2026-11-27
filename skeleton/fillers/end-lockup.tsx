import React from 'react';
import {interpolate} from 'remotion';
import {easeInOut, easeOut, p} from '../kit';
import {Ground, Mark, measure, useT} from '../moves/_shared';
import {Theme, mix} from '../moves/theme';
import type {Anchors, Ev, Role} from '../engine/types';
import {Sphere} from './_softfield';

/**
 * end-lockup (from examples/soft-field close + examples/word-reel end).
 * Optional sentence "<before> ◯ <after>": the agent's sphere grows between the two halves of the line; the line
 * leaves and the sphere collapses into the logo mark at the lockup position; the wordmark slides in beside it, the
 * URL types on, a small uppercase footer fades in. Without a sentence the sphere glows up and collapses straight
 * into the mark. Optional pencil underline under the wordmark (word-reel). Holds with micro-motion (slow push,
 * underline, breathing) for at least 3 s.
 * Timing (soft-field close, 30 fps): sphere 90 → 300 px in 20 f ease-out · sentence fades in 14–26 · line out
 * 52–62 · sphere → mark 56–74 easeInOut · mark crossfade 68–76 · wordmark 70–82 (slides 10 px) · URL + footer from
 * 86 over 14 f · hold ≥ 90 f. Without a sentence everything after the grow moves 34 f earlier.
 */
type Props = {
  t0?: number;
  theme: Theme;
  name?: string;
  url?: string | null;
  footer?: string | null;
  /** the product's mark; default = the neutral Mark from moves/_shared */
  mark?: React.ReactNode;
  before?: string;
  after?: string;
  /** type the URL on (default) or fade it */
  typeUrl?: boolean;
  /** pencil underline under the wordmark (accent) */
  underline?: boolean;
};

const MARK = 56;
const GAP = 22;
const NAME = 72;

const timesOf = (pr: Partial<Props>) => {
  const S = pr.before || pr.after ? 1 : 0;
  const toLogo = S ? [56, 74] : [22, 40];
  const meta = toLogo[1] + 12;
  return {S, grow: [0, 20], words: 14, wordsOut: [toLogo[0] - 4, toLogo[0] + 6], toLogo, markIn: [toLogo[1] - 6, toLogo[1] + 2], word: [toLogo[1] - 4, toLogo[1] + 8], meta, end: meta + 14 + 90};
};
const lockGeo = (pr: Partial<Props>) => {
  const nameW = pr.theme ? measure(pr.name ?? DEF_NAME, NAME, pr.theme.fontDisplay, 500, -2.5) : (pr.name ?? DEF_NAME).length * NAME * 0.55;
  const total = MARK + GAP + nameW;
  const left = 960 - total / 2;
  return {nameW, total, left, markX: left + MARK / 2, textX: left + MARK + GAP};
};
const DEF_NAME = 'Halden';

export const dur = timesOf({}).end;
export const roles: Role[] = ['close'];
export const needs = 'product name, URL, a short footer line; optional SVG mark and a "before ... after" sentence';

export const anchors = (pr: Partial<Props>): Anchors => {
  const G = lockGeo(pr);
  return {in: {main: [915, 495, 90, 90, 45]}, out: {main: [G.left, 540 - 50, G.total, 100], mark: [G.markX - MARK / 2, 540 - MARK / 2, MARK, MARK]}};
};
export const events = (pr: Partial<Props>): Ev[] => {
  const T = timesOf(pr);
  return [
    {at: 0, kind: 'whoosh', note: 'sphere grows'},
    ...(T.S ? [{at: T.words, kind: 'pop' as const, note: 'sentence'}] : []),
    {at: T.toLogo[0], kind: 'whoosh', note: 'sphere collapses into the mark'},
    {at: T.toLogo[1], kind: 'land', hero: true, note: 'logo'},
    ...(pr.url !== null ? [{at: T.meta, kind: 'type' as const, note: 'url'}] : []),
  ];
};

export const EndLockup: React.FC<Props> = (pr) => {
  const {t0 = 0, theme: th, name = DEF_NAME, url = 'halden.example', footer = 'Concept film · fictional product', mark, before, after, typeUrl = true, underline = false} = pr;
  const t = useT(t0);
  const T = timesOf(pr);
  const G = lockGeo(pr);

  const kSG = p(t, T.grow[0], T.grow[1], easeOut);
  const kLogo = p(t, T.toLogo[0], T.toLogo[1], easeInOut);
  const big = T.S ? 300 : 220;
  const sphD = interpolate(kLogo, [0, 1], [interpolate(kSG, [0, 1], [90, big]), MARK]) * (1 + Math.sin((t / 30) * 1.3) * 0.006);
  const sphX = interpolate(kLogo, [0, 1], [960, G.markX]);
  const wordsO = p(t, T.words, T.words + 12) * (1 - p(t, T.wordsOut[0], T.wordsOut[1]));
  const markO = p(t, T.markIn[0], T.markIn[1]);
  const wordmarkO = p(t, T.word[0], T.word[1]);
  const metaO = p(t, T.meta, T.meta + 14);
  const urlShown = url ? (typeUrl ? url.slice(0, Math.max(0, Math.floor((t - T.meta) * 1.5))) : url) : '';
  const ul = p(t, T.word[1] + 2, T.word[1] + 16, easeOut);
  const push = 1 + 0.015 * p(t, T.toLogo[1], T.toLogo[1] + 360, (x) => x);
  const half = big / 2 + 44;
  const line: React.CSSProperties = {position: 'absolute', top: 540, transform: 'translateY(-52%)', opacity: wordsO, fontFamily: th.fontDisplay, fontSize: 78, letterSpacing: -2.6, color: th.ink, whiteSpace: 'nowrap'};

  return (
    <Ground theme={th} t={t}>
      <div style={{position: 'absolute', inset: 0, transform: `scale(${push})`, transformOrigin: '960px 560px'}}>
        {T.S === 1 && wordsO > 0 && (
          <>
            <div style={{...line, right: 1920 - (960 - half), filter: `blur(${(1 - p(t, T.words, T.words + 10)) * 6}px)`}}>{before}</div>
            <div style={{...line, left: 960 + half, filter: `blur(${(1 - p(t, T.words + 3, T.words + 13)) * 6}px)`}}>{after}</div>
          </>
        )}
        {sphD > 1 && markO < 1 && <Sphere theme={th} d={sphD} t={t} x={sphX} y={540} glow={1 - kLogo} style={{opacity: 1 - markO}} />}
        {kLogo > 0.6 && (
          <div style={{position: 'absolute', left: sphX - MARK / 2, top: 540 - MARK / 2, width: MARK, height: MARK, opacity: markO, display: 'grid', placeItems: 'center',
            transform: `scale(${sphD / MARK})`}}>
            {mark ?? <Mark theme={th} size={MARK} />}
          </div>
        )}
        <div style={{position: 'absolute', left: G.textX, top: 540, transform: `translateY(-54%) translateX(${(1 - wordmarkO) * -10}px)`, opacity: wordmarkO,
          fontFamily: th.fontDisplay, fontSize: NAME, fontWeight: 500, letterSpacing: -2.5, color: th.ink, whiteSpace: 'nowrap', lineHeight: 1.15}}>
          {name}
          {underline && (
            <svg viewBox="0 0 100 10" preserveAspectRatio="none" style={{position: 'absolute', left: 0, width: '100%', bottom: -10, height: 14, overflow: 'visible', clipPath: `inset(-60% ${(1 - ul) * 100}% -60% -4%)`}}>
              <path d="M0 6 C 30 3, 70 8, 100 4" fill="none" stroke={th.accent} strokeWidth={5} strokeLinecap="round" vectorEffect="non-scaling-stroke" />
            </svg>
          )}
        </div>
        {url && (
          <div style={{position: 'absolute', left: 0, right: 0, top: 640, display: 'flex', justifyContent: 'center', opacity: typeUrl ? Math.min(1, metaO * 3) : metaO,
            fontFamily: th.fontMono, fontSize: 28, color: mix(th.ink, th.muted, 0.45), letterSpacing: 0, whiteSpace: 'pre'}}>
            {/* keep the line centred on its final width while it types */}
            <span style={{position: 'relative'}}><span style={{visibility: 'hidden'}}>{url}</span><span style={{position: 'absolute', left: 0, top: 0}}>{urlShown}</span></span>
          </div>
        )}
      </div>
      {footer && (
        <div style={{position: 'absolute', left: 0, right: 0, top: 990, display: 'flex', justifyContent: 'center', opacity: metaO * 0.8}}>
          <span style={{fontFamily: th.fontBody, fontSize: 18, letterSpacing: 2, textTransform: 'uppercase', color: th.muted}}>{footer}</span>
        </div>
      )}
    </Ground>
  );
};
export default EndLockup;
