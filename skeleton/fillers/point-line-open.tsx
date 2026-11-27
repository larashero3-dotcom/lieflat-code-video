import React from 'react';
import {easeInOut, p, springK} from '../kit';
import {Ground, useT} from '../moves/_shared';
import {Theme, alpha} from '../moves/theme';
import type {Role, Ev, Anchors, Rect} from '../engine/types';
import {CAM0, Card3D, DotGrid, H, HERO_FY, HERO_K, OVER, OrbitCard, RING_H, RecordDot, W, cardPoint, cardRect, clamp01, faceOf, lerp, proj, shadeOf, toCam, zOfK} from './_orbit-space';
import {arcDots, demoCards, palOf} from './_orbit-placeholders';

/**
 * point-line-open (from examples/orbit-cards S1 · hook).
 * Point → line → artefact. One accent dot ("the record") pops alone on a quiet dot-grid stage, extreme close. The
 * other records pop along their arc 2.4 f apart while a dotted hairline follows them (a point becomes a line); the
 * camera glides along the arc and pulls back 5.6× → 1.42×; the hero card fades up beneath the records and plays its
 * own entrance, completing the picture. The records hand over to the card's own dots and fade; the accent record
 * stays on its dot (it is the thread the next beats pick up: anchors.out.record).
 * Timing (template frames −5): record pops f−2 (visible at t 0), arc pops from f11, card fades up f31–45 and plays
 * from f35, camera settles f93, records fade f65–81. Holds with a slow push + a breath of yaw.
 * Default card = a themed arc chart whose dots ARE the default records. For a real capture, pass `dots` measured
 * on its final.png (capture px, entrance order, dots[0] = the record); without `dots` a neutral arc is derived and
 * every record (the accent one too) fades once the card is up.
 */
export const dur = 100;
export const roles: Role[] = ['hook'];
export const opaque = false;
export const needs = 'one hero artefact card (capture frame sequence or still) and, ideally, the [x, y, r, colour] of the dots/points on it (capture px)';

type Dot = [number, number, number, string];
type Props = {
  t0?: number;
  theme: Theme;
  card?: OrbitCard; // hero card; default = a themed arc chart
  dots?: Dot[]; // [x, y, r, colour] in card px, entrance order; dots[0] = the accent record
  arcMid?: [number, number]; // card px the camera glides to while the line draws (default: middle of the dots)
  lineColor?: string; // dotted hairline (default: ink at 45 %)
  countLabel?: [string, string] | null; // '{n} RECORD' / '{n} RECORDS' under the stage; null = none
  grid?: boolean; // the dot-grid stage (default true)
  id?: string; // unique prefix if two instances share a frame
};

const G = 5; // local t → template frame g
const DOT0 = 3, DOTS_A = 16, CARD = 40;
const popAt = (i: number) => (i === 0 ? DOT0 : DOTS_A + (i - 1) * 2.4);

type Geo = {card: OrbitCard; dots: Dot[]; measured: boolean; U1: number; W1: number; peak: [number, number]; mid: [number, number]};
const geo = (pr: Props): Geo => {
  const card = pr.card ?? demoCards(pr.theme, 1)[0];
  const measured = !!pr.dots || !pr.card;
  const dots = pr.dots ?? arcDots(palOf(pr.theme), card.w, card.h);
  const U1 = RING_H / card.h;
  const rel = (x: number, y: number): [number, number] => [x - card.w / 2, y - card.h / 2];
  const xs = dots.map((d) => d[0]);
  const mid = pr.arcMid ?? [(Math.min(...xs) + Math.max(...xs)) / 2, dots.reduce((a, d) => a + d[1], 0) / dots.length];
  return {card, dots, measured, U1, W1: card.w * U1, peak: rel(dots[0][0], dots[0][1]), mid: rel(mid[0], mid[1])};
};

// camera: scale k (5.6 → 5.3 slow, → 2.3 fast, → 1.42 long) and the focus point (card px from the centre)
const kOf = (g: number) =>
  (g < 14 ? lerp(5.6, 5.3, g / 14) : g < 46 ? lerp(5.3, 2.3, easeInOut(clamp01((g - 14) / 32))) : lerp(2.3, HERO_K, easeInOut(clamp01((g - 46) / 52)))) *
  (1 + 0.0004 * Math.max(0, g - 98));
const focusOf = (q: Geo, g: number): [number, number] => {
  const a = p(g, 12, 46, easeInOut);
  const b = p(g, 40, 98, easeInOut);
  const f: [number, number] = [lerp(q.peak[0], q.mid[0], a), lerp(q.peak[1], q.mid[1], a)];
  return [lerp(f[0], 0, b), lerp(f[1], 0, b) + HERO_FY * b];
};
const poseOf = (q: Geo, g: number) => {
  const k = kOf(g);
  const f = focusOf(q, g);
  const yaw = 1.2 * Math.sin((g - 98) / 50) * p(g, 90, 140, easeInOut);
  return {c: [-f[0] * q.U1, -f[1] * q.U1, zOfK(k)] as [number, number, number], k, yaw};
};
/** screen position of a card-px point (relative to the card centre) */
const onCard = (q: Geo, g: number, x: number, y: number) => {
  const s = poseOf(q, g);
  return proj(toCam(cardPoint({c: s.c, yaw: s.yaw}, x * q.U1, y * q.U1), CAM0));
};
const recordAt = (q: Geo, g: number) => {
  const s = onCard(q, g, q.peak[0], q.peak[1]);
  return {x: s[0], y: s[1], r: q.dots[0][2] * q.U1 * s[2]};
};

export const PointLineOpen: React.FC<Props> = (pr) => {
  const {t0 = 0, theme: th, lineColor, countLabel = ['RECORD', 'RECORDS'], grid = true, id = 'plo'} = pr;
  const t = useT(t0);
  const g = t + G;
  const q = geo(pr);
  const pose = poseOf(q, g);
  const n = q.dots.length - 1;

  // the hero card: fades up beneath the records, plays its own entrance from CARD
  const cardO = p(g, CARD - 4, CARD + 10, easeInOut);
  const cardEl = g >= CARD - 4 && (
    <div style={{position: 'absolute', inset: 0, opacity: cardO}}>
      <Card3D
        s={{id: `${id}-hero`, front: faceOf(q.card, Math.max(0, g - CARD)), c: pose.c, w: q.W1, yaw: pose.yaw, radius: q.card.radius ?? 14, strips: 1, shade: shadeOf(th)}}
        cam={CAM0}
      />
    </div>
  );

  // the records (vector, crisp at any zoom) sit exactly on the card's dots
  const pts = q.dots.map(([x, y]) => {
    const s = onCard(q, g, x - q.card.w / 2, y - q.card.h / 2);
    return [s[0], s[1]] as [number, number];
  });
  const u = q.U1 * pose.k;
  const fade = 1 - p(g, CARD + 30, CARD + 46, easeInOut);
  const reach = clamp01((g - DOTS_A + 1) / (n * 2.4)) * n;
  let d = '';
  pts.forEach(([x, y], i) => {
    if (i > Math.ceil(reach)) return;
    let [px, py] = [x, y];
    if (i > reach) {
      const f = reach - Math.floor(reach);
      px = lerp(pts[i - 1][0], x, f);
      py = lerp(pts[i - 1][1], y, f);
    }
    d += `${i ? 'L' : 'M'}${px.toFixed(1)},${py.toFixed(1)}`;
  });
  const lineO = p(g, DOTS_A, DOTS_A + 6) * (1 - p(g, CARD + 10, CARD + 24, easeInOut));

  // the accent record
  const a = recordAt(q, g);
  const b = recordAt(q, Math.max(0, g - 1));
  const pop = springK(g, DOT0, 'playful');
  const keep = q.measured ? 1 : fade;
  const rr = a.r * (g < 20 ? pop : 1);

  const cnt = q.dots.filter((_, i) => g >= popAt(i) + 1).length;
  const cntO = p(g, 8, 18) * (1 - p(g, CARD - 6, CARD + 4, easeInOut));

  return (
    <Ground theme={th} t={t}>
      {grid && <DotGrid theme={th} zoom={lerp(1.6, 1, p(g, 0, 96, easeInOut))} />}
      {cardEl}
      {fade > 0.001 && (
        <svg width={W} height={H} style={{position: 'absolute', inset: 0, opacity: fade, zIndex: OVER - 10}}>
          {lineO > 0.01 && d && (
            <path d={d} fill="none" stroke={lineColor ?? alpha(th.ink, 0.45)} strokeWidth={Math.max(1.4, 1.6 * u)} strokeDasharray={`${(1.2 * u).toFixed(1)} ${(4.2 * u).toFixed(1)}`} strokeLinecap="round" opacity={lineO} />
          )}
          {q.dots.map(([, , r0, col], i) => {
            if (i === 0) return null;
            const s = springK(g, popAt(i), 'playful');
            if (s <= 0.001) return null;
            return <circle key={i} cx={pts[i][0]} cy={pts[i][1]} r={r0 * u * s} fill={col} />;
          })}
        </svg>
      )}
      {keep > 0.001 && (
        <div style={{position: 'absolute', inset: 0, opacity: keep}}>
          <RecordDot a={{...a, r: rr}} b={{...b, r: rr}} color={th.accent} ring={g >= DOT0 && g < 30 ? p(g, DOT0, 28) : 0} />
        </div>
      )}
      {countLabel && cntO > 0 && cnt > 0 && (
        <div style={{position: 'absolute', left: 0, right: 0, top: 900, textAlign: 'center', opacity: cntO, fontFamily: th.fontMono, fontSize: 24, letterSpacing: 2, color: th.muted, zIndex: OVER}}>
          {cnt} {cnt === 1 ? countLabel[0] : countLabel[1]}
        </div>
      )}
    </Ground>
  );
};
export default PointLineOpen;

// ── engine hooks ──────────────────────────────────────────────────────────────────────────────────────────────────
const dotRect = (x: number, y: number, r: number): Rect => [Math.round(x - r), Math.round(y - r), Math.round(2 * r), Math.round(2 * r), Math.round(r)];
export const anchors = (pr: Props): Anchors => {
  const q = geo(pr);
  const r0 = recordAt(q, G);
  const r1 = recordAt(q, dur + G);
  const s = poseOf(q, dur + G);
  const out: Record<string, Rect> = {main: cardRect({c: s.c, yaw: s.yaw, w: q.W1, radius: q.card.radius ?? 14}, RING_H, CAM0)};
  if (q.measured) out.record = dotRect(r1.x, r1.y, r1.r);
  return {in: {main: dotRect(r0.x, r0.y, r0.r), record: dotRect(r0.x, r0.y, r0.r)}, out};
};
export const events = (pr: Props): Ev[] => {
  const q = geo(pr);
  return [
    {at: 0, kind: 'pop', hero: true, note: 'the record'},
    ...q.dots.slice(1).map((_, i): Ev => ({at: +(popAt(i + 1) - G).toFixed(1), kind: 'tick', gain: 0.25 + 0.03 * i})),
    {at: CARD - 4 - G, kind: 'whoosh', gain: 0.5, dur: 50, note: 'pull back, card fades up'},
    {at: CARD - G, kind: 'land', gain: 0.4, note: 'card entrance starts'},
  ];
};
