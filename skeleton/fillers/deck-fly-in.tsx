import React from 'react';
import {easeInOut, p, springK, track} from '../kit';
import {Ground, useT} from '../moves/_shared';
import {Theme, alpha} from '../moves/theme';
import type {Role, Ev, Anchors} from '../engine/types';
import {Cam, Card3D, CardSpec, OVER, OrbitCard, V3, cardRect, clamp01, faceOf, lerp, lerp3, mbOf, proj, shadeOf, toCam} from './_orbit-space';
import {demoSlides} from './_orbit-placeholders';

/**
 * deck-fly-in (from examples/orbit-cards S4 deck · work → proof).
 * Slide thumbnails gather in a loose constellation (default springs, 2.6 f apart), then fly into a 3D deck —
 * front slide large and yawed −15°, the rest stacked back in depth — and the deck pages forward on arrow-key
 * presses: the front slide swings out to the left with motion blur while the next steps up. The pressed key is the
 * accent (the record). Caption top-left, two key caps bottom-left.
 * Timing (template frames −366): thumbs gather from f−4 (two already arriving at t 0), deck flies in f30 (1.6 f
 * apart), caption f44, key presses f48 / f58 / f68. Holds on the last page with a slow sway.
 */
export const dur = 90;
export const roles: Role[] = ['work', 'proof'];
export const opaque = false;
export const needs = 'up to 8 slide images of one generated deck (same size, 16:9), a 1–2 line caption';

type Props = {
  t0?: number;
  theme: Theme;
  slides?: (string | OrbitCard)[]; // public/ paths (all w × h) or cards; up to 8
  w?: number; // slide px (for string slides)
  h?: number;
  caption?: string[];
  keysLabel?: string; // default '{n} SLIDES · ARROW KEYS'
  pages?: number[]; // key-press frames (default [48, 58, 68])
  id?: string;
};

const THUMBS: [number, number][] = [[-640, -40], [620, -20], [-560, 230], [650, 250], [-280, 380], [330, 400], [-780, 420], [790, 440]];
const G0 = -4, DECK = 30, SWD = 1180;
const deckRelPos = (rel: number): V3 => (rel >= 0 ? [110 + rel * 150, 40 - rel * 8, 140 - rel * 330] : [110 + rel * 1700, 40, 140 - rel * 160]);
const camOf = (t: number): Cam => ({x: 0, y: 0, z: 0, yaw: 1.2 * Math.sin((t - 70) / 40) * p(t, 70, 110, easeInOut), pitch: 0});

const slidesOf = (pr: Props): OrbitCard[] =>
  (pr.slides ?? demoSlides(pr.theme)).slice(0, THUMBS.length).map((s) => (typeof s === 'string' ? {src: s, frames: 1, w: pr.w ?? 1920, h: pr.h ?? 1080} : s));
const pagesOf = (pr: Props) => pr.pages ?? [48, 58, 68];

const poseOf = (pr: Props, cards: OrbitCard[], i: number, t: number, id: string): CardSpec => {
  const pg = track(t, [[0, 0], ...pagesOf(pr).map((f, j): [number, number] => [f, j + 1])], 'snappy');
  const gk = springK(t, G0 + i * 2.6, 'default');
  const k = springK(t, DECK + i * 1.6, 'default');
  const th: V3 = [THUMBS[i][0] * 1.45, THUMBS[i][1] * 1.45 + 60 + (1 - gk) * 160, -700];
  const rel = i - pg;
  const dk = deckRelPos(rel);
  const c = cards[i];
  return {
    id: `${id}-d${i}`, front: faceOf(c, 999), c: lerp3(th, dk, k), w: lerp(470, SWD, k), yaw: lerp(0, rel >= 0 ? -15 : -15 + 49 * clamp01(-rel * 1.6), k), tilt: lerp(0, 3, k), bend: 0, strips: 6,
    radius: c.radius ?? 10, opacity: gk * (rel < -0.8 ? clamp01(1 - (-rel - 0.8) * 2.5) : 1), blur: Math.max(0, rel - 0.6) * 1.8,
  };
};

export const DeckFlyIn: React.FC<Props> = (pr) => {
  const {t0 = 0, theme: th, caption = ['One prompt.', 'A whole deck.'], id = 'dfi'} = pr;
  const t = useT(t0);
  const cards = slidesOf(pr);
  const cam = camOf(t);
  const camPrev = camOf(t - 1);
  const shade = shadeOf(th);
  const pg = track(t, [[0, 0], ...pagesOf(pr).map((f, j): [number, number] => [f, j + 1])], 'snappy');

  const items: React.ReactNode[] = [];
  for (let i = cards.length - 1; i >= 0; i--) {
    const s = poseOf(pr, cards, i, t, id);
    if ((s.opacity ?? 1) <= 0.001) continue;
    s.shade = shade;
    const a = proj(toCam(s.c, cam));
    const b = proj(toCam(poseOf(pr, cards, i, t - 1, id).c, camPrev));
    const settled = springK(t, DECK + i * 1.6, 'default') > 0.98;
    s.mblur = settled && i - pg < 0.15 ? mbOf(a, b, 0.5, 44) : mbOf(a, b, 0.18, 12);
    items.push(<Card3D key={i} s={s} cam={cam} />);
  }

  const capK = p(t, DECK + 14, DECK + 28);
  const press = pagesOf(pr).reduce((acc, f) => Math.max(acc, t >= f - 2 ? 1 - p(t, f, f + 6) : 0), 0);
  const label = pr.keysLabel ?? `${cards.length} SLIDES · ARROW KEYS`;
  return (
    <Ground theme={th} t={t}>
      {items}
      <div style={{position: 'absolute', left: 120, top: 116, opacity: capK, transform: `translateY(${(1 - capK) * 20}px)`, zIndex: OVER}}>
        <div style={{fontFamily: th.fontDisplay, fontSize: 66, fontWeight: 700, letterSpacing: -2.6, lineHeight: 1.04, color: th.ink}}>
          {caption.map((l, i) => (
            <React.Fragment key={i}>
              {i > 0 && <br />}
              {l}
            </React.Fragment>
          ))}
        </div>
      </div>
      <div style={{position: 'absolute', left: 120, top: 920, display: 'flex', gap: 12, opacity: capK, zIndex: OVER, alignItems: 'center'}}>
        {[-1, 1].map((dir) => {
          const down = dir === 1 ? clamp01(press) : 0;
          const on = down > 0.3;
          return (
            <div key={dir} style={{width: 64, height: 60, borderRadius: Math.min(12, th.radius + 4), boxSizing: 'border-box', background: on ? th.accent : th.surface, border: `1.5px solid ${alpha(th.ink, 0.14)}`, boxShadow: `0 ${4 - 3 * down}px 0 ${alpha(th.dark ? '#000000' : th.ink, th.dark ? 0.5 : 0.14)}`, transform: `translateY(${down * 3}px)`, display: 'flex', alignItems: 'center', justifyContent: 'center'}}>
              <svg width={28} height={28} viewBox="0 0 24 24" fill="none">
                <path d={dir === 1 ? 'M5 12h13M13 6.5l5.5 5.5-5.5 5.5' : 'M19 12H6M11 6.5L5.5 12l5.5 5.5'} stroke={on ? (th.dark ? th.bg : '#FFFFFF') : th.ink} strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </div>
          );
        })}
        <div style={{fontFamily: th.fontMono, fontSize: 20, letterSpacing: 2, color: th.muted, marginLeft: 12, whiteSpace: 'nowrap'}}>{label}</div>
      </div>
    </Ground>
  );
};
export default DeckFlyIn;

// ── engine hooks ──────────────────────────────────────────────────────────────────────────────────────────────────
export const anchors = (pr: Props): Anchors => {
  const cards = slidesOf(pr);
  const rects = cards.map((c, i) => {
    const s = poseOf(pr, cards, i, DECK - 1, '');
    return cardRect(s, (s.w * c.h) / c.w, camOf(0));
  });
  const x0 = Math.min(...rects.map((r) => r[0])), y0 = Math.min(...rects.map((r) => r[1]));
  const x1 = Math.max(...rects.map((r) => r[0] + r[2])), y1 = Math.max(...rects.map((r) => r[1] + r[3]));
  const n = pagesOf(pr).length;
  const fi = Math.min(cards.length - 1, n);
  const sf = poseOf(pr, cards, fi, dur, '');
  return {
    in: {main: [x0, y0, x1 - x0, y1 - y0], first: rects[0]},
    out: {main: cardRect(sf, (sf.w * cards[fi].h) / cards[fi].w, camOf(dur)), caption: [120, 116, 760, 140], keys: [120, 920, 140, 60, 12]},
  };
};
export const events = (pr: Props): Ev[] => {
  const n = slidesOf(pr).length;
  const pages = pagesOf(pr);
  return [
    ...Array.from({length: n}, (_, i): Ev => ({at: Math.max(0, Math.round(G0 + i * 2.6 + 3)), kind: 'pop', gain: 0.15})),
    {at: DECK, kind: 'whoosh', gain: 0.6, dur: 18, note: 'thumbnails fly into the deck'},
    ...pages.map((f, i): Ev => ({at: f, kind: 'click', gain: 0.5, hero: i === 0, note: 'arrow key'})),
  ];
};
