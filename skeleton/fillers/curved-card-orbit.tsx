import React from 'react';
import {easeInOut, easeOut, p, springK} from '../kit';
import {Ground, measure, useT} from '../moves/_shared';
import {Theme} from '../moves/theme';
import type {Role, Ev, Anchors, Rect} from '../engine/types';
import {
  CAM0, Cam, Card3D, baselineOff, CardSpec, DotGrid, Flat3D, HERO_FY, HERO_K, OVER, OrbitCard, Pt, R, RING_H, RecordDot, V3,
  cardPoint, cardRect, clamp01, faceOf, landOrder, lerp, lerp3, mbOf, proj, ringSlot, shadeOf, toCam, wOf, zOfK,
} from './_orbit-space';
import {arcDots, demoCards, palOf} from './_orbit-placeholders';

/**
 * curved-card-orbit (from examples/orbit-cards S2 · proof of breadth).
 * The hero card (centred, as point-line-open leaves it) curves: it is one of N curved cards on a cylinder
 * (360/N° apart, cards sliced into strips with per-strip perspective). The camera pulls back and tilts down into
 * the ring; the other cards fly in from a loose constellation in depth (heavy springs, 3.6 f apart, front-most
 * first, alternating sides), each playing its own entrance as it locks on. The count line rolls from → to at the
 * ring's axis, between the front and back cards; the suffix pops; the accent record travels from the hero card's
 * dot on an arc and lands as the line's full stop. The ring turns `turns` slots (ease-in-out, screen-space
 * motion blur ∝ spin speed); far cards soften with depth blur.
 * Timing (template frames −96): ring pull-back 0–40; cards land from f8; spin f40–116; count from f50 (rolls
 * 22 f), suffix f70, record lands f76. Holds with the ring drifting on (≈1.8°/s) and a slow camera sway.
 */
export const dur = 130;
export const roles: Role[] = ['proof'];
export const opaque = false;
export const needs = 'N artefact cards (captures; 8–12 reads best, cards[0] = the hero), a count {from, to, suffix, rest}; optional record dot on cards[0]';

type Count = {from: number; to: number; suffix?: string; rest?: string; sub?: string};
type Props = {
  t0?: number;
  theme: Theme;
  cards?: OrbitCard[]; // ring cards, cards[0] = the hero (starts centred and flat)
  count?: Count; // '{to}{suffix}{rest}' — e.g. 40 / '+' / ' components'
  turns?: number; // slots the ring turns (default 2)
  record?: [number, number, number] | null; // [x, y, r] of the record on cards[0] (capture px); null = it pops in as the full stop
  heroFrom?: number; // local anim frame the hero card shows at t 0 (default 56: its entrance already played)
  grid?: boolean;
  id?: string;
};

const RING = 0, LAND0 = 8, SPIN: [number, number] = [40, 116], T60 = 50;
const T60_Y = -340;
const DEF_COUNT: Count = {from: 8, to: 40, suffix: '+', rest: ' artefacts'};

type Geo = {cards: OrbitCard[]; n: number; step: number; turns: number; rec: [number, number, number] | null; U1: number; count: Count};
const geo = (pr: Props): Geo => {
  const cards = pr.cards ?? demoCards(pr.theme, 10);
  const c0 = cards[0];
  const rec = pr.record === null ? null : pr.record ?? (pr.cards ? null : (arcDots(palOf(pr.theme), c0.w, c0.h)[0].slice(0, 3) as [number, number, number]));
  return {cards, n: cards.length, step: 360 / cards.length, turns: pr.turns ?? 2, rec, U1: RING_H / c0.h, count: pr.count ?? DEF_COUNT};
};

/** ring angle: `turns` slots over the spin, then a slow drift so the hold never freezes */
const theta = (q: Geo, t: number) => {
  const d = t < 100 ? 0 : t < 130 ? ((t - 100) ** 2) / 60 : t - 115;
  return q.turns * q.step * p(t, SPIN[0], SPIN[1], easeInOut) + 0.06 * d;
};
const camOf = (t: number): Cam => {
  const k = p(t, RING, RING + 40, easeInOut);
  return {x: 0, y: lerp(0, -100, k), z: lerp(0, 380, k) + 60 * p(t, 44, 118, (x) => x), yaw: 2.5 * Math.sin((t - 4) / 60) * k, pitch: lerp(0, -8, k)};
};
const landT = (q: Geo, i: number) => LAND0 + landOrder(q.n).indexOf(i) * 3.6;
const heroC: V3 = [0, 0, zOfK(HERO_K)];

const poseOf = (q: Geo, i: number, t: number, heroFrom: number, id: string): CardSpec => {
  const card = q.cards[i];
  const slot = ringSlot(i, q.step, theta(q, t));
  const w = wOf(card);
  if (i === 0) {
    const kr = p(t, RING, RING + 40, easeInOut);
    const c0: V3 = [heroC[0], -HERO_FY * q.U1, heroC[2]];
    return {id: `${id}-r0`, front: faceOf(card, t + heroFrom), w, radius: card.radius ?? 14, c: lerp3(c0, slot.c, kr), yaw: slot.yaw * kr, bend: slot.bend * kr, strips: 22};
  }
  // fly in from a loose constellation in depth
  const lk = springK(t, landT(q, i), 'heavy');
  const side = Math.sin(i * 2.3) > 0 ? 1 : -1;
  const from: V3 = [slot.c[0] * 1.5 + side * 1100, -900 + 300 * Math.cos(i * 1.7), slot.c[2] - 3200 - 500 * (i % 3)];
  return {
    id: `${id}-r${i}`, front: faceOf(card, Math.max(0, t - landT(q, i) - 4)), w, radius: card.radius ?? 14,
    c: lerp3(from, slot.c, lk), yaw: lerp(slot.yaw + side * 60, slot.yaw, lk), tilt: lerp(-30 * side, 0, lk), bend: slot.bend * lk, strips: 20,
    opacity: clamp01(lk * 2.5),
  };
};

/** count-line geometry (needs fonts; measure() falls back to an estimate outside the browser) */
const countGeo = (q: Geo, th: Theme) => {
  const {to, suffix = '', rest = ''} = q.count;
  const text = `${to}${suffix}${rest}`;
  let fs = 480;
  const ls = (f: number) => -0.046 * f;
  let w = measure(text, fs, th.fontDisplay, 700, ls(fs));
  if (w > 3400) {
    fs = (fs * 3400) / w;
    w = measure(text, fs, th.fontDisplay, 700, ls(fs));
  }
  const sw = suffix ? measure(suffix, fs, th.fontDisplay, 700, ls(fs)) : 0;
  return {text, fs, ls: ls(fs), w, sw, u: fs / 480, box: Math.round((fs * 4) / 3), base: baselineOff(th.fontDisplay, fs, 700)};
};
const stopOf = (q: Geo, th: Theme, t: number): Pt => {
  const cg = countGeo(q, th);
  const sc = proj(toCam([cg.w / 2 + 60 * cg.u, T60_Y + cg.base - 40 * cg.u, -R], camOf(t)));
  return {x: sc[0], y: sc[1], r: 42 * cg.u * sc[2]};
};
const recordAt = (q: Geo, th: Theme, t: number, heroFrom: number): Pt | null => {
  const stop = stopOf(q, th, t);
  if (!q.rec) {
    const k = springK(t, T60 + 24, 'playful');
    return {...stop, r: stop.r * k};
  }
  const c0 = q.cards[0];
  const s = poseOf(q, 0, t, heroFrom, '');
  const pk = proj(toCam(cardPoint(s, (q.rec[0] - c0.w / 2) * q.U1, (q.rec[1] - c0.h / 2) * q.U1), camOf(t)));
  const pkP: Pt = {x: pk[0], y: pk[1], r: q.rec[2] * q.U1 * pk[2]};
  if (t < RING + 30) return pkP;
  if (t < T60 + 26) {
    const k = p(t, RING + 30, T60 + 26, easeInOut);
    return {x: lerp(pkP.x, stop.x, k), y: lerp(pkP.y, stop.y, k) - 140 * Math.sin(Math.PI * k), r: lerp(pkP.r, stop.r, k)};
  }
  return stop;
};

export const CurvedCardOrbit: React.FC<Props> = (pr) => {
  const {t0 = 0, theme: th, heroFrom = 56, grid = true, id = 'cco'} = pr;
  const t = useT(t0);
  const q = geo(pr);
  const cam = camOf(t);
  const camPrev = camOf(t - 1);
  const kRing = p(t, RING, RING + 40, easeInOut);
  const spinSpeed = Math.abs(theta(q, t) - theta(q, t - 1));
  const shade = shadeOf(th);

  const cards: React.ReactNode[] = [];
  for (let i = 0; i < q.n; i++) {
    if (i > 0 && t < landT(q, i) - 2) continue;
    const s = poseOf(q, i, t, heroFrom, id);
    s.shade = shade;
    const cz = toCam(s.c, cam)[2];
    const far = clamp01((-cz - 1100) / 2800);
    s.blur = far * 5 * kRing;
    const a = proj(toCam(s.c, cam));
    const b = proj(toCam(poseOf(q, i, t - 1, heroFrom, id).c, camPrev));
    s.mblur = mbOf(a, b, 0.4, t > SPIN[0] + 4 ? 8 : 34);
    if (spinSpeed > 0.2) s.mblur = [Math.min(7, Math.max(s.mblur[0], spinSpeed * 3 * a[2])), s.mblur[1]];
    cards.push(<Card3D key={i} s={s} cam={cam} />);
  }

  // the count line sits at the ring's axis, between the front and back cards
  const cg = countGeo(q, th);
  const k = p(t, T60, T60 + 16);
  const num = Math.round(lerp(q.count.from, q.count.to, p(t, T60, T60 + 22, easeOut)));
  const plus = p(t, T60 + 20, T60 + 26);
  const subK = p(t, T60 + 16, T60 + 30);
  const sub = proj(toCam([0, T60_Y - 300 * cg.u, -R], cam));

  const ra = recordAt(q, th, t, heroFrom);
  const rb = recordAt(q, th, t - 1, heroFrom);

  return (
    <Ground theme={th} t={t}>
      {grid && <DotGrid theme={th} shift={-cam.yaw * 40} />}
      {cards}
      {t >= T60 - 2 && (
        <Flat3D c={[0, T60_Y, -R]} cam={cam} w={4400} h={cg.box} opacity={k} z={10000 - R + 300}>
          <div style={{position: 'absolute', left: 2200 - cg.w / 2, top: 0, height: cg.box, display: 'flex', alignItems: 'center', fontFamily: th.fontDisplay, fontSize: cg.fs, fontWeight: 700, letterSpacing: cg.ls, lineHeight: 1, whiteSpace: 'pre', color: th.ink, transform: `translateY(${(1 - k) * 90}px)`}}>
            <span style={{fontVariantNumeric: 'tabular-nums'}}>{num}</span>
            {q.count.suffix && <span style={{opacity: plus, display: 'inline-block', width: plus * cg.sw, overflow: 'visible', transform: `scale(${0.6 + 0.4 * plus})`, transformOrigin: '0 60%', color: th.ink}}>{q.count.suffix}</span>}
            <span>{q.count.rest ?? ''}</span>
          </div>
        </Flat3D>
      )}
      {q.count.sub && (
        <div style={{position: 'absolute', left: 0, right: 0, top: sub[1], textAlign: 'center', zIndex: OVER, opacity: subK, fontFamily: th.fontMono, fontSize: 21, letterSpacing: 3, color: th.muted}}>
          {q.count.sub}
        </div>
      )}
      {ra && rb && <RecordDot a={ra} b={rb} color={th.accent} ring={!q.rec && t >= T60 + 24 && t < T60 + 50 ? p(t, T60 + 24, T60 + 50) : 0} />}
    </Ground>
  );
};
export default CurvedCardOrbit;

// ── engine hooks ──────────────────────────────────────────────────────────────────────────────────────────────────
const dotRect = (a: Pt): Rect => [Math.round(a.x - a.r), Math.round(a.y - a.r), Math.round(2 * a.r), Math.round(2 * a.r), Math.round(a.r)];
export const anchors = (pr: Props): Anchors => {
  const q = geo(pr);
  const th = pr.theme;
  const hf = pr.heroFrom ?? 56;
  const h0 = poseOf(q, 0, 0, hf, '');
  const front = Math.round(q.turns) % q.n;
  const f1 = poseOf(q, front, dur, hf, '');
  const r0 = recordAt(q, th, 0, hf);
  const r1 = recordAt(q, th, dur, hf)!;
  const cg = countGeo(q, th);
  const cam = camOf(dur);
  const a = proj(toCam([-cg.w / 2, T60_Y - cg.fs / 2, -R], cam));
  const b = proj(toCam([cg.w / 2, T60_Y + cg.fs / 2, -R], cam));
  const inA: Record<string, Rect> = {main: cardRect(h0, RING_H, CAM0)};
  if (q.rec && r0) inA.record = dotRect(r0);
  return {
    in: inA,
    out: {main: cardRect(f1, RING_H, cam), record: dotRect(r1), count: [Math.round(a[0]), Math.round(a[1]), Math.round(b[0] - a[0]), Math.round(b[1] - a[1])]},
  };
};
export const events = (pr: Props): Ev[] => {
  const q = geo(pr);
  return [
    {at: 0, kind: 'whoosh', gain: 0.6, dur: 40, note: 'pull back into the ring'},
    ...Array.from({length: q.n - 1}, (_, i): Ev => ({at: Math.round(landT(q, i + 1) + 8), kind: 'land', gain: 0.18})),
    {at: SPIN[0], kind: 'whoosh', gain: 0.5, dur: SPIN[1] - SPIN[0], note: 'ring turns'},
    {at: T60, kind: 'tick', gain: 0.4, dur: 22, note: 'count rolls'},
    {at: T60 + 20, kind: 'pop', gain: 0.5, note: 'suffix'},
    {at: T60 + 26, kind: 'land', hero: true, note: 'record = full stop'},
  ];
};
