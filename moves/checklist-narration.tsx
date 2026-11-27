import React from 'react';
import {interpolate} from 'remotion';
import {easeIn, easeOut, p, rand, springK, track} from '../kit';
import {Ground, MoveProps, Tick, useT} from './_shared';
import {Theme, alpha, mix} from './theme';

/**
 * checklist-narration (mechanism card P6, + assets settle to a grid).
 * A label holds while the product's assets burst from behind it and drift toward the camera as a loose
 * constellation; some settle into a grid, the rest fly out, and the label becomes a one-line checklist that
 * NARRATES the work: the active line shimmers, a tick pops when it is done, the stack scrolls up, and at each step
 * the grid re-organises in step (columns scroll to the next kind of asset).
 * Timing (measured): burst 10 f staggered · settle on springs 1.2 f apart · ~1.6–2.2 s per step (50 f here) ·
 * shimmer sweeps every 15 f · tick on a snappy spring · scroll on a heavy spring · columns 4 f apart.
 */
export const dur = 236;

type Props = MoveProps & {title?: string; steps?: string[]; swatches?: string[]};

const COLS = 3;
const TW = 252;
const TH = 236;
const GAP = 22;
const GX = 1010;
const GY = 130;
const colX = (c: number) => GX + c * (TW + GAP);
const SET_H = 3 * (TH + GAP);
const colShift = [0, 70, 30];

/** One asset tile. set 0 = compositions, 1 = swatches, 2 = type specimens. All from the theme. */
const Asset: React.FC<{th: Theme; set: number; i: number; swatches: string[]}> = ({th, set, i, swatches}) => {
  const pal = [th.accent, th.accent2 ?? th.accent, th.ink, th.bg, th.muted, mix(th.accent, th.bg, 0.5)];
  const base: React.CSSProperties = {width: TW, height: TH, borderRadius: th.radius, overflow: 'hidden', position: 'relative', boxShadow: th.shadow};
  if (set === 1) {
    const c = swatches[i % swatches.length];
    const dark = parseInt(c.replace('#', '').slice(0, 2), 16) < 140;
    return (
      <div style={{...base, background: c}}>
        <div style={{position: 'absolute', left: 20, bottom: 18, fontFamily: th.fontMono, fontSize: 26, color: dark ? '#fff' : '#111', opacity: 0.85}}>{c.toUpperCase()}</div>
      </div>
    );
  }
  if (set === 2) {
    const fonts = [th.fontDisplay, th.fontBody, th.fontMono];
    const f = fonts[i % 3];
    const inv = i % 4 === 1;
    return (
      <div style={{...base, background: inv ? th.ink : th.surface, color: inv ? th.surface : i % 3 === 0 ? th.accent : th.ink, display: 'grid', placeItems: 'center'}}>
        <div style={{fontFamily: f, fontSize: 118, fontWeight: i % 2 ? 700 : 500, lineHeight: 1}}>Aa</div>
        <div style={{position: 'absolute', left: 18, bottom: 14, fontFamily: th.fontMono, fontSize: 20, opacity: 0.6}}>{['display', 'body', 'mono'][i % 3]}</div>
      </div>
    );
  }
  const a = pal[i % pal.length];
  const b = pal[(i + 2) % pal.length];
  const k = i % 4;
  return (
    <div style={{...base, background: b}}>
      {k === 0 && <div style={{position: 'absolute', left: '22%', top: '18%', width: '56%', height: '60%', borderRadius: '50%', background: a}} />}
      {k === 1 && [0, 1, 2, 3].map((j) => <div key={j} style={{position: 'absolute', left: 0, right: 0, top: `${j * 25 + 6}%`, height: '12%', background: a, opacity: 1 - j * 0.2}} />)}
      {k === 2 && <div style={{position: 'absolute', left: '-20%', bottom: '-40%', width: '110%', height: '110%', borderRadius: '50%', border: `26px solid ${a}`}} />}
      {k === 3 && <div style={{position: 'absolute', left: '18%', top: '18%', width: '64%', height: '64%', background: a, transform: 'rotate(45deg) scale(.75)', borderRadius: th.radius * 0.6}} />}
    </div>
  );
};

export const ChecklistNarration: React.FC<Props> = ({
  t0 = 0, theme: th, title = 'Your brand, read', steps = ['Reading your guidelines', 'Matching the palette', 'Setting the type'], swatches,
}) => {
  const t = useT(t0);
  const sw = swatches ?? [th.accent, th.ink, th.bg, th.accent2 ?? th.muted, th.muted, mix(th.accent, th.bg, 0.45), th.surface, mix(th.accent2 ?? th.accent, th.ink, 0.4), th.line];
  const S = steps.map((_, i) => 62 + i * 50);
  const D = S.map((s) => s + 38);
  const PITCH = 96;

  // ---- constellation → grid ----
  const N = 13;
  const titleOut = p(t, 48, 56, easeIn);
  const assets = Array.from({length: N}, (_, i) => {
    const slot = i < 9 ? i : -1;
    const ang = (i / N) * Math.PI * 2 + rand(i + 3) * 0.6;
    const rad = 520 + rand(i + 9) * 260;
    const cx = 960 + Math.cos(ang) * rad * 1.25;
    const cy = 540 + Math.sin(ang) * rad * 0.62;
    const pop = p(t, 6 + i * 0.9, 16 + i * 0.9, easeOut);
    const z = 0.55 + 0.4 * p(t, 6, 56, (x) => x); // drifts toward camera
    const settle = springK(t, 44 + i * 1.2, 'default');
    const flyOut = slot < 0 ? p(t, 44 + i, 60 + i, easeIn) : 0;
    let x = 960 + (cx - 960) * pop;
    let y = 540 + (cy - 540) * pop;
    let s = (0.3 + 0.7 * pop) * z;
    if (slot >= 0) {
      const c = slot % COLS;
      const r = Math.floor(slot / COLS);
      const gx = colX(c) + TW / 2;
      const gy = GY + colShift[c] + r * (TH + GAP) + TH / 2;
      x += (gx - x) * settle;
      y += (gy - y) * settle;
      s += (1 - s) * settle;
    } else {
      x += (x - 960) * flyOut * 1.6;
      y += (y - 540) * flyOut * 1.6;
    }
    return {i, slot, x, y, s, o: pop * (1 - flyOut), blur: flyOut * 12 + (1 - pop) * 6};
  });
  const gridLive = t >= 66;

  return (
    <Ground theme={th} t={t}>
      {/* title holds, assets burst from behind it */}
      {!gridLive && assets.map((a) => (
        <div key={a.i} style={{position: 'absolute', left: a.x - TW / 2, top: a.y - TH / 2, transform: `scale(${a.s})`, opacity: a.o, filter: a.blur > 0.3 ? `blur(${a.blur}px)` : undefined,
          zIndex: a.slot >= 0 ? 2 : 1}}>
          <Asset th={th} set={a.slot >= 0 ? 0 : 1} i={a.i} swatches={sw} />
        </div>
      ))}
      {titleOut < 1 && (
        <div style={{position: 'absolute', top: 540, width: 1920, transform: 'translateY(-50%)', textAlign: 'center', fontFamily: th.fontDisplay, fontSize: 104, fontWeight: 600,
          letterSpacing: -2, color: th.ink, opacity: (1 - titleOut) * p(t, 0, 5), filter: `blur(${titleOut * 12}px)`, zIndex: 3}}>{title}</div>
      )}

      {/* the grid re-organises at each step: columns scroll to the next kind of asset */}
      {gridLive && (
        <div style={{position: 'absolute', left: GX - 40, top: 0, width: COLS * (TW + GAP) + 80, height: 1080, overflow: 'hidden',
          WebkitMaskImage: 'linear-gradient(180deg, transparent 0, #000 9%, #000 88%, transparent 100%)', maskImage: 'linear-gradient(180deg, transparent 0, #000 9%, #000 88%, transparent 100%)'}}>
          {Array.from({length: COLS}, (_, c) => {
            const keys: [number, number][] = [[0, 0], ...S.slice(1).map((s, k) => [s + c * 4, -(k + 1) * SET_H] as [number, number])];
            const off = track(t, keys, 'heavy') + Math.sin((t + c * 30) / 40) * 6;
            return (
              <div key={c} style={{position: 'absolute', left: 40 + c * (TW + GAP), top: GY + colShift[c] + off}}>
                {steps.map((_, set) => [0, 1, 2].map((r) => (
                  <div key={`${set}-${r}`} style={{position: 'absolute', left: 0, top: set * SET_H + r * (TH + GAP)}}>
                    <Asset th={th} set={set % 3} i={r * COLS + c + set} swatches={sw} />
                  </div>
                )))}
              </div>
            );
          })}
        </div>
      )}

      {/* the checklist narrates */}
      {steps.map((line, i) => {
        if (t < S[i] - 2) return null;
        const enter = p(t, S[i], S[i] + 10, easeOut);
        const above = track(t, [[0, 0], ...S.slice(i + 1).map((s, k) => [s, k + 1] as [number, number])], 'heavy');
        const y = 560 - above * PITCH + (1 - enter) * 40;
        const fadeTop = interpolate(above, [0, 1, 2, 2.6], [1, 0.55, 0.3, 0], {extrapolateRight: 'clamp'});
        const active = t < D[i];
        const done = springK(t, D[i], 'snappy');
        const band = (((t - S[i]) / 15) % 1.4) * 100;
        return (
          <div key={i} style={{position: 'absolute', left: 140, top: y - 40, height: 80, display: 'flex', alignItems: 'center', gap: 30, whiteSpace: 'nowrap',
            opacity: enter * fadeTop, filter: enter < 1 || above > 1.5 ? `blur(${(1 - enter) * 10 + Math.max(0, above - 1.5) * 6}px)` : undefined}}>
            <div style={{width: 62, height: 62, borderRadius: 31, flex: 'none', position: 'relative', display: 'grid', placeItems: 'center',
              background: done > 0 ? alpha(th.accent, done) : 'transparent', boxShadow: `inset 0 0 0 3px ${done > 0 ? th.accent : th.line}`, transform: `scale(${0.8 + 0.2 * (done > 0 ? done : 1)})`}}>
              {active && (
                <svg width={62} height={62} viewBox="0 0 62 62" style={{position: 'absolute', inset: 0, transform: `rotate(${t * 14}deg)`}}>
                  <path d="M31 3a28 28 0 0 1 28 28" fill="none" stroke={th.accent} strokeWidth="3.5" strokeLinecap="round" />
                </svg>
              )}
              {!active && <Tick size={38} color={th.dark ? th.bg : '#fff'} draw={p(t, D[i] + 1, D[i] + 7)} />}
            </div>
            <span style={{fontFamily: th.fontBody, fontSize: 60, fontWeight: 600, letterSpacing: -0.8,
              ...(active ? {backgroundImage: `linear-gradient(100deg, ${th.ink} ${band - 20}%, ${mix(th.ink, th.accent, 0.7)} ${band - 6}%, ${th.dark ? '#fff' : mix(th.accent, '#ffffff', 0.4)} ${band}%, ${mix(th.ink, th.accent, 0.7)} ${band + 6}%, ${th.ink} ${band + 20}%)`,
                WebkitBackgroundClip: 'text', backgroundClip: 'text', color: 'transparent'} : {color: above >= 1 ? th.muted : th.ink})}}>{line}</span>
          </div>
        );
      })}
    </Ground>
  );
};

