import React from 'react';
import {easeInOut, p, springK, track} from '../kit';
import {Ground, measure, useT} from '../moves/_shared';
import {Theme, alpha} from '../moves/theme';
import type {Role, Ev, Anchors, Rect} from '../engine/types';
import {Cam, Card3D, CardSpec, DotGrid, OVER, OrbitCard, Pt, R, RING_Y, RecordDot, V3, cardRect, clamp01, faceOf, lerp, lerp3, mbOf, proj, ringSlot, shadeOf, toCam, wOf} from './_orbit-space';
import {demoCards, demoSystems} from './_orbit-placeholders';

/**
 * colourway-flip (from examples/orbit-cards S3 · proof of range).
 * One card lifts out of the ring toward the camera while the ring fades and softens behind it; the camera rises
 * level with it. A half-turn (spring) reveals colour system 0 on its back, then it flips on the beat to 1 (front),
 * 2 (back), 3 (front) — strips on a gently curved card, so each flip has real perspective. On the left a mono
 * label, the system NAME rolls up one slot per flip (snappy), and the accent record steps along four stops.
 * Timing (template frames −212): lift 0–24 (camera 0–34), half-turn from f4, flips f42 / f58 / f74, name rolls
 * +3 f after each flip, record steps +2 f. Holds with the card's slow sway and the ring drifting behind.
 * Faces: `card` is the face before the half-turn (default systems[2].card, as in the template: the ring face is
 * one of the systems and comes back on flip 2). Exactly four systems read best (fewer are cycled).
 */
export const dur = 96;
export const roles: Role[] = ['proof'];
export const opaque = false;
export const needs = 'one artefact captured in 4 colour systems (same layout/size, one capture per system) + their names; optional ring cards behind';

type System = {name: string; card: OrbitCard};
type Props = {
  t0?: number;
  theme: Theme;
  systems?: System[]; // 4: back 0, front 1, back 2, front 3
  card?: OrbitCard; // face before the half-turn (default systems[2].card)
  label?: string; // small mono line above the name
  ring?: OrbitCard[]; // cards on the ring behind (ring[front] is the one that lifts)
  front?: number; // index of the ring card at the front (default 0)
  animFrom?: number; // local anim frame the faces show at t 0 (default 40)
  recordFrom?: [number, number, number]; // screen [x, y, r] the record travels from (e.g. curved-card-orbit's out.record); omitted = pops in
  grid?: boolean;
  id?: string;
};

const LIFT: [number, number] = [0, 24];
const FLIPS: [number, number, number] = [42, 58, 74];
const LABEL = {x: 140, y: 420};
const STOP = 128;
const MAXW = 960; // lifted card width cap (world px): wide captures stay inside the frame
const METRO_Y = LABEL.y + 21 * 1.2 + 12 + 140 + 26 + 15 + 2;

type Geo = {sys: System[]; before: OrbitCard; ring: OrbitCard[]; front: number; step: number};
const geo = (pr: Props): Geo => {
  const sys0 = pr.systems ?? demoSystems(pr.theme);
  const sys = [0, 1, 2, 3].map((i) => sys0[i % sys0.length]);
  const d = demoCards(pr.theme, 10);
  const ring = pr.ring ?? [...d.slice(2), ...d.slice(0, 2)];
  const front = pr.front ?? 0;
  return {sys, before: pr.card ?? sys[2].card, ring, front, step: 360 / Math.max(1, ring.length)};
};

const liftK = (t: number) => p(t, LIFT[0], LIFT[1], easeInOut);
const camOf = (t: number): Cam => {
  const l = p(t, LIFT[0], LIFT[1] + 10, easeInOut);
  return {x: 0, y: -100 + lerp(0, 100 + RING_Y, l), z: 440 - 60 * l, yaw: 2.5 * Math.sin((t + 126) / 60) * (1 - l), pitch: -8 + 8 * l};
};
const theta = (t: number) => 0.06 * Math.max(0, t);
const flipYaw = (t: number) => track(t, [[0, 0], [LIFT[0] + 4, 180], [FLIPS[0], 360], [FLIPS[1], 540], [FLIPS[2], 720]], 'default');
const sysIdx = (t: number) => (t >= FLIPS[2] + 4 ? 3 : t >= FLIPS[1] + 4 ? 2 : t >= FLIPS[0] + 4 ? 1 : 0);

const liftedPose = (q: Geo, t: number, animFrom: number, id: string): CardSpec => {
  const lift = liftK(t);
  const slot = ringSlot(0, q.step, theta(t));
  const yawF = flipYaw(t);
  const frontC = yawF < 270 ? q.before : yawF < 630 ? q.sys[1].card : q.sys[3].card;
  const backC = yawF < 450 ? q.sys[0].card : q.sys[2].card;
  const target: V3 = [235, RING_Y + 10, 690];
  const loc = t + animFrom;
  return {
    id: `${id}-fan`, front: faceOf(frontC, loc), back: faceOf(backC, loc), w: lerp(wOf(q.before), Math.min(wOf(q.before), MAXW), lift), radius: q.before.radius ?? 14,
    c: lerp3(slot.c, target, lift),
    yaw: lerp(slot.yaw, 0, lift) + yawF - 9 * lift + 2 * Math.sin(t / 22),
    tilt: lerp(0, 3, lift), bend: lerp(slot.bend, 0.5 / R, lift), strips: 24,
  };
};
const metroX = (t: number) => LABEL.x + 9 + track(t, [[0, 0], [FLIPS[0] + 2, STOP], [FLIPS[1] + 2, 2 * STOP], [FLIPS[2] + 2, 3 * STOP]], 'snappy');
const recordAt = (pr: Props, t: number): Pt => {
  const metro: Pt = {x: metroX(t), y: METRO_Y, r: 13};
  if (!pr.recordFrom) return {...metro, r: 13 * springK(t, 16, 'playful')};
  const [x, y, r] = pr.recordFrom;
  const k = p(t, LIFT[0] + 4, LIFT[1] + 6, easeInOut);
  return {x: lerp(x, metro.x, k), y: lerp(y, metro.y, k) - 80 * Math.sin(Math.PI * k), r: lerp(r, metro.r, k)};
};

export const ColourwayFlip: React.FC<Props> = (pr) => {
  const {t0 = 0, theme: th, label = 'ONE ARTEFACT · FOUR COLOUR SYSTEMS', animFrom = 40, grid = true, id = 'cwf'} = pr;
  const t = useT(t0);
  const q = geo(pr);
  const cam = camOf(t);
  const camPrev = camOf(t - 1);
  const shade = shadeOf(th);
  const ringFade = 1 - p(t, LIFT[0] + 4, LIFT[1] + 16, easeInOut);

  // the ring behind (the lifted card's own slot is skipped)
  const cards: React.ReactNode[] = [];
  q.ring.forEach((c, i) => {
    if (i === q.front) return;
    const slot = ringSlot(i - q.front, q.step, theta(t));
    const s: CardSpec = {id: `${id}-r${i}`, front: faceOf(c, 999), w: wOf(c), radius: c.radius ?? 14, c: slot.c, yaw: slot.yaw, bend: slot.bend, strips: 16, shade};
    const cz = toCam(s.c, cam)[2];
    const far = clamp01((-cz - 1100) / 2800);
    s.opacity = lerp(0.08, 1, ringFade);
    s.blur = far * 5 + 12 * (1 - ringFade);
    const a = proj(toCam(s.c, cam));
    const b = proj(toCam(ringSlot(i - q.front, q.step, theta(t - 1)).c, camPrev));
    s.mblur = mbOf(a, b, 0.4, 8);
    cards.push(<Card3D key={i} s={s} cam={cam} />);
  });
  const s = liftedPose(q, t, animFrom, id);
  s.shade = shade;
  const a = proj(toCam(s.c, cam));
  const b = proj(toCam(liftedPose(q, t - 1, animFrom, id).c, camPrev));
  s.mblur = mbOf(a, b, 0.22, 18);
  cards.push(<Card3D key="fan" s={s} cam={cam} />);

  // label: name rolls, the record steps along four stops
  const inK = p(t, LIFT[0] + 8, LIFT[1] + 4);
  const idx = sysIdx(t);
  const roll = track(t, [[0, 0], [FLIPS[0] + 3, 1], [FLIPS[1] + 3, 2], [FLIPS[2] + 3, 3]], 'snappy');
  const longest = Math.max(...q.sys.map((x) => measure(x.name, 118, th.fontDisplay, 700, -4.5)));
  const nfs = Math.min(118, (118 * 620) / Math.max(1, longest));
  const ra = recordAt(pr, t);
  const rb = recordAt(pr, t - 1);

  return (
    <Ground theme={th} t={t}>
      {grid && <DotGrid theme={th} shift={-cam.yaw * 40} />}
      {cards}
      <div style={{position: 'absolute', left: LABEL.x, top: LABEL.y, zIndex: OVER, opacity: inK, transform: `translateY(${(1 - inK) * 30}px)`, color: th.ink}}>
        <div style={{fontFamily: th.fontMono, fontSize: 21, letterSpacing: 3, color: th.muted, whiteSpace: 'nowrap'}}>{label}</div>
        <div style={{position: 'relative', height: 140, width: 640, marginTop: 12, overflow: 'hidden'}}>
          {q.sys.map((x, i) => {
            const y = (i - roll) * 140;
            if (Math.abs(y) > 150) return null;
            return (
              <div key={i} style={{position: 'absolute', left: 0, top: 0, fontFamily: th.fontDisplay, fontSize: nfs, fontWeight: 700, letterSpacing: -4.5 * (nfs / 118), lineHeight: '140px', whiteSpace: 'nowrap', transform: `translateY(${y}px)`, opacity: 1 - Math.min(1, Math.abs(y) / 140) * 0.7}}>
                {x.name}
              </div>
            );
          })}
        </div>
        <div style={{position: 'relative', marginTop: 26, height: 30, width: 420}}>
          <div style={{position: 'absolute', left: 9, width: 3 * STOP, top: 14, height: 1.5, background: alpha(th.ink, 0.25)}} />
          {q.sys.map((x, i) => (
            <div key={i} style={{position: 'absolute', left: i * STOP, top: 6, width: 18, height: 18, borderRadius: 9, boxSizing: 'border-box', background: th.surface, border: `2px solid ${i <= idx ? th.ink : alpha(th.ink, 0.35)}`}} />
          ))}
          {q.sys.map((x, i) => (
            <div key={'t' + i} style={{position: 'absolute', left: i * STOP - 41, top: 40, width: 100, textAlign: 'center', fontFamily: th.fontMono, fontSize: 15, letterSpacing: 1.5, color: i === idx ? th.ink : th.muted, whiteSpace: 'nowrap'}}>{x.name.toUpperCase()}</div>
          ))}
        </div>
      </div>
      <RecordDot a={ra} b={rb} color={th.accent} ring={!pr.recordFrom && t >= 16 && t < 40 ? p(t, 16, 40) : 0} />
    </Ground>
  );
};
export default ColourwayFlip;

// ── engine hooks ──────────────────────────────────────────────────────────────────────────────────────────────────
const dotRect = (a: Pt): Rect => [Math.round(a.x - a.r), Math.round(a.y - a.r), Math.round(2 * a.r), Math.round(2 * a.r), Math.round(a.r)];
export const anchors = (pr: Props): Anchors => {
  const q = geo(pr);
  const af = pr.animFrom ?? 40;
  const s0 = liftedPose(q, 0, af, '');
  const s1 = liftedPose(q, dur, af, '');
  const inA: Record<string, Rect> = {main: cardRect(s0, (s0.w * q.before.h) / q.before.w, camOf(0))};
  if (pr.recordFrom) inA.record = dotRect(recordAt(pr, 0));
  return {
    in: inA,
    out: {main: cardRect({...s1, yaw: s1.yaw % 360}, (s1.w * q.before.h) / q.before.w, camOf(dur)), record: dotRect(recordAt(pr, dur)), label: [LABEL.x, LABEL.y, 640, 250]},
  };
};
export const events = (): Ev[] => [
  {at: LIFT[0], kind: 'whoosh', gain: 0.5, dur: 24, note: 'lift + half-turn'},
  ...FLIPS.map((f, i): Ev => ({at: f, kind: 'whoosh', gain: 0.35 + 0.05 * i, dur: 10, hero: i === 2, note: `flip to system ${i + 1}`})),
  ...FLIPS.map((f): Ev => ({at: f + 2, kind: 'tick', gain: 0.35, note: 'record steps'})),
];
