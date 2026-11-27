import React from 'react';
import {interpolateColors} from 'remotion';
import {easeOut, p, springK} from '../kit';
import {Ground, MoveProps, measure, useT} from './_shared';

/**
 * icon-replaces-letter (mechanism card T1).
 * The first word fills the frame, out of focus; then the camera snaps back to the whole line and a small live
 * icon has TAKEN THE PLACE of one letter in the key word, already animating, sitting on the cap height.
 * Timing (measured): big blurred word 0–7 f · snap to line with 4 f blur · icon fades/saturates in 6 f, then keeps
 * moving · slow push 1 → 1.07 over the line.
 */
export const dur = 72;

export type LetterIcon = 'progress' | 'pulse' | 'spark' | 'toggle';

type Props = MoveProps & {
  text?: string;
  word?: string; // word that hosts the icon
  letter?: number; // index of the replaced letter in `word`
  icon?: LetterIcon;
  renderIcon?: (t: number, size: number) => React.ReactNode; // the product's own icon (t = local frame)
  size?: number;
  snapAt?: number;
};

const Icon: React.FC<{kind: LetterIcon; t: number; s: number; c: string; c2: string; bg: string}> = ({kind, t, s, c, c2, bg}) => {
  const turn = (t * 9) % 360;
  if (kind === 'progress') {
    const fill = Math.min(0.92, 0.12 + t * 0.012);
    const r = 10;
    const C = 2 * Math.PI * r;
    return (
      <svg width={s} height={s} viewBox="0 0 24 24">
        <circle cx="12" cy="12" r={r} fill="none" stroke={c2} strokeWidth="3.6" />
        <circle cx="12" cy="12" r={r} fill="none" stroke={c} strokeWidth="3.6" strokeLinecap="round" strokeDasharray={`${C * fill} ${C}`} transform="rotate(-90 12 12)" />
      </svg>
    );
  }
  if (kind === 'pulse') {
    const k = (t % 20) / 20;
    return (
      <svg width={s} height={s} viewBox="0 0 24 24">
        <circle cx="12" cy="12" r={8 + 4 * k} fill="none" stroke={c} strokeWidth={2.4 * (1 - k)} opacity={1 - k} />
        <circle cx="12" cy="12" r="8" fill={c} />
      </svg>
    );
  }
  if (kind === 'spark') {
    return (
      <svg width={s} height={s} viewBox="0 0 24 24" style={{transform: `rotate(${turn * 0.25}deg)`}}>
        <path d="M12 2.5c.8 5.2 4.3 8.7 9.5 9.5-5.2.8-8.7 4.3-9.5 9.5-.8-5.2-4.3-8.7-9.5-9.5 5.2-.8 8.7-4.3 9.5-9.5z" fill={c} />
      </svg>
    );
  }
  // toggle: a switch that flips on every 18 f
  const on = Math.floor(t / 18) % 2 === 0 ? springK(t % 18, 0, 'snappy') : 1 - springK(t % 18, 0, 'snappy');
  return (
    <svg width={s} height={s} viewBox="0 0 24 24">
      <rect x="1.5" y="6" width="21" height="12" rx="6" fill={interpolateColors(on, [0, 1], [c2, c])} />
      <circle cx={7.5 + 9 * on} cy="12" r="4.4" fill={bg} />
    </svg>
  );
};

export const IconReplacesLetter: React.FC<Props> = ({
  t0 = 0, theme: th, text = 'Plans in one go', word = 'go', letter = 1, icon = 'progress', renderIcon, size = 200, snapAt = 8,
}) => {
  const t = useT(t0);
  const font = th.fontDisplay;
  const words = text.split(' ');
  const W = 500;
  const capH = size * 0.7;
  const iconS = capH * 1.23;

  if (t < snapAt) {
    // the first word alone, huge and soft
    const k = p(t, 0, snapAt);
    return (
      <Ground theme={th} t={t}>
        <div style={{position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', fontFamily: font, fontWeight: W, fontSize: size * 3.1,
          color: th.ink, letterSpacing: -size * 0.08, filter: `blur(${14 - 4 * k}px)`, transform: `scale(${1 + 0.04 * k})`, whiteSpace: 'nowrap',
          WebkitMaskImage: 'linear-gradient(180deg, rgba(0,0,0,.45), #000 70%)'}}>{words[0]}</div>
      </Ground>
    );
  }

  const u = t - snapAt;
  const snap = p(u, 0, 4, easeOut);
  const iconK = p(u, 1, 7);
  const push = 1 + 0.07 * p(u, 0, dur - snapAt, (v) => v);
  const host = words.indexOf(word);
  return (
    <Ground theme={th} t={t}>
      <div style={{position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: size * 0.26,
        fontFamily: font, fontWeight: W, fontSize: size, color: th.ink, letterSpacing: -size * 0.03, whiteSpace: 'nowrap',
        filter: `blur(${(1 - snap) * 8}px)`, transform: `scale(${push * (1.06 - 0.06 * snap)})`}}>
        {words.map((w, i) => {
          if (i !== host) return <span key={i}>{w}</span>;
          const before = w.slice(0, letter);
          const after = w.slice(letter + 1);
          const slot = Math.max(iconS * 1.04, measure(w[letter], size, font, W));
          return (
            <span key={i} style={{display: 'inline-flex', alignItems: 'baseline'}}>
              {before}
              <span style={{display: 'inline-block', position: 'relative', width: slot, height: capH}}>
                {/* centred on the cap height, sitting on the baseline */}
                <span style={{position: 'absolute', left: (slot - iconS) / 2, top: (capH - iconS) / 2, width: iconS, height: iconS,
                  opacity: iconK, filter: `saturate(${iconK}) blur(${(1 - iconK) * 4}px)`}}>
                  {renderIcon ? renderIcon(u, iconS) : <Icon kind={icon} t={u} s={iconS} c={th.accent} c2={th.line} bg={th.dark ? th.bg : '#fff'} />}
                </span>
              </span>
              {after}
            </span>
          );
        })}
      </div>
    </Ground>
  );
};
