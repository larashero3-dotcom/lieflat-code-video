import React from 'react';
import {AbsoluteFill, interpolate} from 'remotion';
import {Pointer, clamp, easeIn, easeInOut, easeOut, p, sp, tween} from '../kit';
import {Ground, Mark, MoveProps, Tick, surface, useT} from './_shared';
import {Theme, alpha, mix} from './theme';

/**
 * carried-key-window-swap (exemplar E8).
 * Copy/paste made physical: the cursor clicks Copy, the value field FLIP-shrinks into a chip that rides the cursor
 * (screen space, +22/+22), the source window swings away in 3D while the destination swings in, and the chip is
 * pasted at the caret as an inline token. The cursor + chip are one continuous carrier through the scene change.
 * Timing (measured): click → shrink 12 f (ease-in-out); swing 14 f (out rotateY 0→−60°, in 50°→0, ±900 px);
 * paste 8 f lerp to the caret, token pops on a spring; result lines 6–8 f apart.
 */
export const dur = 210;

type Props = MoveProps & {
  sourceTitle?: string;
  sourceNote?: string;
  value?: string; // the field that gets copied
  chip?: string; // its short form on the cursor / as a token
  nav?: string[]; // dimmed app behind the source card
  destTitle?: string;
  command?: string; // typed before the paste
  result?: string[]; // lines after Enter (first one gets the tick)
};

const CLICK = 40;
const SHRINK: [number, number] = [46, 58];
const SWING: [number, number] = [66, 80];
const TYPE0 = 84;
const PASTE: [number, number] = [112, 120];
const ENTER = 134;
const PATH: [number, number, number][] = [[0, 1760, 1120], [34, 1238, 648], [CLICK + 6, 1238, 648], [64, 1290, 690], [104, 870, 360], [ENTER + 24, 1380, 760]];
const D = {x: 260, y: 230, w: 1400, h: 600};
const FS = 52; // destination mono size

const Chip: React.FC<{th: Theme; label: string}> = ({th, label}) => (
  <div style={{display: 'inline-flex', alignItems: 'center', gap: 10, height: 46, padding: '0 16px', borderRadius: Math.min(23, th.radius * 1.2), background: th.accent, color: th.dark ? th.bg : '#fff',
    fontFamily: th.fontMono, fontSize: 21, boxShadow: th.shadow, whiteSpace: 'nowrap'}}>
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round"><path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1" /></svg>
    {label}
  </div>
);

export const CarriedKeyWindowSwap: React.FC<Props> = ({
  t0 = 0, theme: th, sourceTitle = 'Invite your team', sourceNote = 'Anyone with the link joins this workspace.', value = 'halden.app/join/7f3a-week44', chip = 'join/7f3a',
  nav = ['Home', 'Projects', 'Members', 'Settings'], destTitle = 'team-chat', command = '/invite design-crew ', result = ['Invite sent to 6 people', '3 joined · 3 pending'],
}) => {
  const t = useT(t0);
  const cx = tween(t, PATH.map(([f, x]) => [f, x]), easeOut);
  const cy = tween(t, PATH.map(([f, , y]) => [f, y]), easeOut);
  const out = p(t, SWING[0], SWING[1], easeIn);
  const inn = p(t, SWING[0] + 2, SWING[1] + 4, easeOut);
  const copied = t >= CLICK + 1;
  const press = interpolate(t, [CLICK - 2, CLICK, CLICK + 6], [0, 1, 0], clamp);
  const onAcc = th.dark ? th.bg : '#fff';
  const typed = command.slice(0, Math.max(0, Math.min(command.length, Math.floor((t - TYPE0) * 0.8))));
  const pasted = t >= PASTE[1];
  const done = t >= ENTER + 6;
  const CH = 0.6 * FS;
  const caretX = D.x + 70 + CH * (2 + command.length);
  const k = p(t, SHRINK[0], SHRINK[1], easeInOut);
  const paste = p(t, PASTE[0], PASTE[1], easeInOut);
  const A = {x: 570, y: 498};
  const cxk = A.x + (cx + 22 - A.x) * k + (caretX - (cx + 22)) * paste;
  const cyk = A.y + (cy + 22 - A.y) * k + (D.y + 128 - (cy + 22)) * paste;
  // destination is the theme's own surface (not a black terminal): the swap reads by motion, not by colour
  const dest = th.surface;
  const destInk = th.ink;

  return (
    <Ground theme={th} t={t}>
      {/* source: dimmed app + card */}
      <div style={{position: 'absolute', inset: 0, perspective: 1600}}>
        <div style={{position: 'absolute', left: 60, top: 70, width: 1800, height: 940, ...surface(th, th.radius * 2), overflow: 'hidden', transformOrigin: 'left center',
          transform: `translateX(${-out * 900}px) rotateY(${-out * 60}deg) scale(${1.02 + 0.02 * p(t, 0, SWING[0], easeInOut)})`, opacity: 1 - out * 0.9, filter: `blur(${out * 10}px)`}}>
          <div style={{position: 'absolute', left: 0, top: 0, bottom: 0, width: 330, background: th.dark ? th.bg : th.bg, padding: 44, boxSizing: 'border-box', fontFamily: th.fontBody}}>
            <div style={{marginBottom: 36}}><Mark theme={th} size={52} /></div>
            {nav.map((n, i) => <div key={n} style={{fontSize: 28, padding: '14px 18px', borderRadius: th.radius, marginBottom: 6, background: i === 2 ? alpha(th.accent, 0.12) : 'transparent', color: i === 2 ? th.accent : th.muted}}>{n}</div>)}
          </div>
          <div style={{position: 'absolute', left: 400, top: 60, right: 60, fontFamily: th.fontDisplay, fontSize: 56, fontWeight: 600, color: th.ink}}>{nav[2]}</div>
          {[0, 1, 2, 3].map((i) => <div key={i} style={{position: 'absolute', left: 400, right: 60, top: 170 + i * 110, height: 86, borderRadius: th.radius, background: alpha(th.ink, 0.05)}} />)}
          <div style={{position: 'absolute', inset: 0, background: alpha(th.dark ? '#000000' : th.ink, th.dark ? 0.45 : 0.32)}} />
        </div>
        <div style={{position: 'absolute', left: 960 - 450, top: 560 - 215, width: 900, height: 430, ...surface(th, th.radius * 2), padding: 60, boxSizing: 'border-box', fontFamily: th.fontBody,
          transform: `translateX(${-out * 900}px) scale(${sp(t, -8, 14, 180)})`, opacity: 1 - out}}>
          <div style={{fontFamily: th.fontDisplay, fontSize: 44, fontWeight: 600, color: th.ink}}>{sourceTitle}</div>
          <div style={{fontSize: 25, color: th.muted, marginTop: 8}}>{sourceNote}</div>
          <div style={{position: 'absolute', left: 60, top: 150, width: 780, height: 90, borderRadius: th.radius, border: `2px dashed ${th.line}`, opacity: t >= SHRINK[0] ? 1 : 0}} />
          <div style={{position: 'absolute', right: 60, bottom: 50, height: 76, width: 220, borderRadius: Math.min(38, th.radius * 2), background: copied ? th.accent : th.ink, color: copied ? onAcc : th.dark ? th.bg : th.surface,
            fontSize: 28, fontWeight: 650, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10, transform: `scale(${1 - press * 0.05})`}}>
            {copied ? <><Tick size={30} color={onAcc} /> Copied</> : 'Copy link'}
          </div>
        </div>
      </div>
      {/* destination swings in */}
      <div style={{position: 'absolute', inset: 0, perspective: 1600}}>
        <div style={{position: 'absolute', left: D.x, top: D.y, width: D.w, height: D.h, borderRadius: th.radius * 2, background: dest, boxShadow: th.shadow,
          transform: `translateX(${(1 - inn) * 900}px) rotateY(${(1 - inn) * 50}deg) scale(${1 + 0.03 * p(t, SWING[1], dur, easeInOut)})`, transformOrigin: 'right center', opacity: inn, filter: `blur(${(1 - inn) * 10}px)`,
          fontFamily: th.fontMono, fontSize: FS, color: destInk}}>
          <div style={{height: 76, display: 'flex', alignItems: 'center', gap: 14, padding: '0 34px', fontFamily: th.fontBody, fontSize: 28, background: th.dark ? th.bg : th.bg, borderRadius: `${th.radius * 2}px ${th.radius * 2}px 0 0`, color: mix(destInk, dest, 0.45), borderBottom: `2px solid ${alpha(destInk, 0.08)}`}}>
            <span style={{width: 12, height: 12, borderRadius: 6, background: th.accent}} /># {destTitle}
          </div>
          <div style={{position: 'absolute', left: 70, top: 116, whiteSpace: 'nowrap'}}>
            <span style={{color: th.accent}}>› </span>{typed}
            {pasted && <span style={{display: 'inline-block', padding: '2px 14px', borderRadius: Math.min(12, th.radius), border: `2px solid ${th.accent}`, color: th.accent, fontSize: FS * 0.82, marginLeft: 4, verticalAlign: 4, transform: `scale(${sp(t, PASTE[1], 12, 220)})`}}>{chip}</span>}
            {!done && t >= TYPE0 - 6 && <span style={{display: 'inline-block', width: 26, height: 56, background: th.accent, marginLeft: 6, verticalAlign: -10, opacity: Math.floor(t / 8) % 2 ? 0.3 : 1}} />}
          </div>
          {done && (
            <div style={{position: 'absolute', left: 70, top: 240}}>
              {result.map((l, i) => (
                <div key={i} style={{display: 'flex', alignItems: 'center', gap: 14, marginBottom: 22, fontSize: i ? 40 : 50, color: i ? mix(destInk, dest, 0.4) : th.accent, opacity: p(t, ENTER + 6 + i * 8, ENTER + 12 + i * 8)}}>
                  {i === 0 && <Tick size={50} color={th.accent} draw={p(t, ENTER + 6, ENTER + 14)} />}{l}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
      {/* the carried value: field → chip on the cursor → token */}
      {t < SHRINK[0] && (
        <div style={{position: 'absolute', left: A.x, top: A.y, width: 780, height: 90, borderRadius: th.radius, background: th.dark ? th.bg : th.bg, border: `2px solid ${th.line}`, display: 'flex', alignItems: 'center',
          padding: '0 28px', boxSizing: 'border-box', fontFamily: th.fontMono, fontSize: 30, color: th.ink, opacity: p(t, -8, 6), zIndex: 70, transform: `translateX(${-out * 900}px)`}}>{value}</div>
      )}
      {t >= SHRINK[0] && t < PASTE[1] && (
        <div style={{position: 'absolute', left: cxk, top: cyk, zIndex: 85, transform: `scale(${1 + (1 - k) * 0.4})`, transformOrigin: 'top left'}}><Chip th={th} label={chip} /></div>
      )}
      <Pointer path={PATH.map(([f, x, y]) => [f + t0, x, y] as [number, number, number])} clicks={[CLICK + t0]} size={78} />
    </Ground>
  );
};
