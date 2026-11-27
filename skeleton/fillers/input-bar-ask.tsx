import React from 'react';
import {interpolate} from 'remotion';
import {easeInOut, easeOut, p, springK} from '../kit';
import {Ground, measure, surface, useT} from '../moves/_shared';
import {Theme, alpha, fieldOf, mix} from '../moves/theme';
import type {Anchors, CursorTrack, Ev, Rect, Role} from '../engine/types';
import {Key3, Photo, ReturnGlyph, Sphere, onAccent, pathAt, press} from './_softfield';

/**
 * input-bar-ask (from examples/soft-field, beat 2 "the ask").
 * The agent's presence is a soft glowing sphere: it pops, slides into the left end of a pill that carries a label,
 * the pill widens into the product's input bar; the prompt words land one by one (newest underlined in the accent
 * pair); an optional reference card is dragged in by You (the card hangs off the You cursor track exported by
 * `cursors()`), the bar grows upward to take it as a chip; You presses send. Optional photo behind (window inset,
 * the sphere's touch re-grades it radially); without one the film's field shows through.
 * Timing (soft-field, 30 fps): sphere playful pop 0 · pill 10–26 easeInOut (76 → ~420 px) · bar 32–48 (→ 1120 px)
 * · words from 58 every 14 f, each fades in 6 f · drag 68 → drop 136 · chip row spring 136 · send 166.
 */
export type Attach = {image?: string; label?: string};
type Props = {
  t0?: number;
  theme: Theme;
  /** label inside the pill */
  label?: string;
  /** the prompt, landed word by word */
  prompt?: string;
  placeholder?: string;
  /** reference dragged into the bar by You (photo and/or file label); omit for none */
  attach?: Attach | null;
  /** optional photo behind (staticFile path); omit = the film field / theme ground shows */
  image?: string;
  /** CSS filters: the photo before / after the sphere touches it */
  imageBefore?: string;
  imageAfter?: string;
  /** bottom-row strings (null hides meta) */
  meta?: string | null;
  tag?: string;
  hint?: string;
  button?: string;
  /** y of the pill / text row centre (the bar grows upward from here when the chip lands) */
  y?: number;
  /** frames between words */
  every?: number;
};

const BW = 1120;
const BX = 960 - BW / 2;
const H0 = 198;
const CHIP = 130;
const W0 = 58;

/** All beat times for a given set of props (shared by the component, anchors, events and cursors). */
const timesOf = (pr: Partial<Props>) => {
  const n = (pr.prompt ?? DEF.prompt).split(' ').length;
  const every = pr.every ?? 14;
  const words = Array.from({length: n}, (_, i) => W0 + i * every);
  const last = words[n - 1];
  const drop = last + 8;
  const send = last + 38;
  return {pill: [10, 26], bar: [32, 48], words, drop, stillIn: [W0 + 10, drop - 4], toSend: [drop + 6, send - 4], send, end: send + 14};
};
const DEF = {prompt: 'Match every chart to the brand', attach: {label: 'brand-guide.pdf'} as Attach};

/** natural length for the default props (6 words → send at 166); use durOf(props) for other prompts */
export const durOf = (pr: Partial<Props>) => timesOf(pr).end;
export const dur = 180;
export const roles: Role[] = ['ask'];
export const needs = 'one prompt line (≤ ~45 chars); optional pill label, a reference image or file name to drop in, and a photo to sit behind';

const geo = (pr: Partial<Props>) => {
  const y = pr.y ?? 580;
  const hasAttach = (pr.attach === undefined ? DEF.attach : pr.attach) != null;
  const top1 = y - H0 / 2 - (hasAttach ? CHIP : 0); // bar top when finished
  const chip: [number, number] = [BX + 36, y - H0 / 2 - CHIP + 30];
  const send: [number, number] = [BX + BW - 30 - 75, y + H0 / 2 - 26 - 32];
  return {y, hasAttach, top1, chip, send};
};

export const anchors = (pr: Partial<Props>): Anchors => {
  const {y, top1, chip, send, hasAttach} = geo(pr);
  const d = 124 * springK(0, -4, 'playful');
  const r = barR(pr.theme);
  return {
    in: {main: [960 - d / 2, y - d / 2, d, d, d / 2]},
    out: {main: [BX, top1, BW, y + H0 / 2 - top1, r], send: [send[0] - 75, send[1] - 32, 150, 64, Math.min(14, r)], ...(hasAttach ? {attach: [chip[0], chip[1], 160, 106, 16] as Rect} : {})},
  };
};

export const events = (pr: Partial<Props>): Ev[] => {
  const T = timesOf(pr);
  const words = (pr.prompt ?? DEF.prompt).split(' ');
  return [
    {at: 0, kind: 'pop', note: 'sphere'},
    {at: T.bar[0], kind: 'whoosh', note: 'pill widens to bar'},
    ...T.words.map((at, i) => ({at, kind: 'type' as const, note: words[i]})),
    ...(geo(pr).hasAttach ? [{at: T.drop, kind: 'land' as const, note: 'reference dropped'}] : []),
    {at: T.send, kind: 'click', hero: true, note: 'send'},
  ];
};

const youPath = (pr: Partial<Props>): Key3[] => {
  const T = timesOf(pr);
  const {chip, send, hasAttach, y} = geo(pr);
  const tip: [number, number] = [chip[0] + 152, chip[1] + 100];
  if (!hasAttach) return [[T.words[T.words.length - 1] - 10, 1520, 1010], [T.toSend[1], send[0] + 4, send[1] + 4], [T.send + 14, send[0] - 60, send[1] + 110]];
  return [
    [T.stillIn[0], -160, y - 300], [Math.round(T.stillIn[0] + (T.stillIn[1] - T.stillIn[0]) * 0.55), 330, y - 200], [T.stillIn[1], tip[0], tip[1]], [T.drop + 4, tip[0] + 4, tip[1] + 4],
    [T.toSend[0], tip[0] + 10, tip[1] + 10], [T.toSend[1], send[0] + 4, send[1] + 4], [T.send + 14, send[0] - 60, send[1] + 110],
  ];
};
export const cursors = (pr: Partial<Props>): {you?: CursorTrack; agent?: CursorTrack} => ({you: {path: youPath(pr), clicks: [timesOf(pr).send], exit: true}});

const barR = (th?: Theme) => Math.max(10, Math.min(24, (th?.radius ?? 14) * 1.3));

/** The reference card: photo in a thin surface frame, or a file tile when there is no photo. */
const AttachCard: React.FC<{th: Theme; a: Attach; s: number; tilt: number}> = ({th, a, s, tilt}) => {
  const r = Math.max(8, Math.min(16, th.radius * 1.2));
  if (a.image)
    return (
      <div style={{padding: 5 * s, background: th.surface, borderRadius: r * s, boxShadow: th.shadow, transform: `rotate(${tilt}deg)`, width: 'fit-content'}}>
        <div style={{width: 150 * s, height: 96 * s, borderRadius: (r - 4) * s, overflow: 'hidden', position: 'relative'}}><Photo src={a.image} w={150 * s} h={96 * s} /></div>
      </div>
    );
  const ext = (a.label ?? 'file').split('.').pop()!.toUpperCase().slice(0, 3);
  return (
    <div style={{height: 96 * s, padding: `0 ${26 * s}px 0 ${16 * s}px`, display: 'flex', alignItems: 'center', gap: 16 * s, borderRadius: r * s, background: th.surface, boxShadow: th.shadow,
      transform: `rotate(${tilt}deg)`, fontFamily: th.fontBody, fontSize: 26 * s, color: th.ink, whiteSpace: 'nowrap', width: 'fit-content'}}>
      <div style={{width: 48 * s, height: 60 * s, borderRadius: 7 * s, background: mix(th.surface, th.bg, 0.5), boxShadow: `inset 0 0 0 ${2 * s}px ${alpha(th.accent, 0.35)}`, position: 'relative', flex: 'none'}}>
        <div style={{position: 'absolute', left: '14%', right: '14%', bottom: '14%', height: '26%', borderRadius: 3 * s, background: th.accent, color: onAccent(th),
          font: `700 ${10 * s}px ${th.fontMono}`, display: 'grid', placeItems: 'center'}}>{ext}</div>
      </div>
      {a.label}
    </div>
  );
};

export const InputBarAsk: React.FC<Props> = (pr) => {
  const {
    t0 = 0, theme: th, label = 'Ask Halden', prompt = DEF.prompt, placeholder = 'Describe what you want', image,
    imageBefore = 'saturate(.55) contrast(.86) brightness(1.04)', imageAfter = 'saturate(1.08) contrast(1.04)',
    meta = 'deck-q3 · 24 slides', tag = 'STYLE', hint = 'Ctrl Enter', button = 'Send',
  } = pr;
  const attach = pr.attach === undefined ? DEF.attach : pr.attach;
  const t = useT(t0);
  const T = timesOf(pr);
  const {y, chip} = geo(pr);
  const words = prompt.split(' ');
  const R = barR(th);

  // sphere → pill → bar
  const kSph = springK(t, -4, 'playful');
  const kPill = p(t, T.pill[0], T.pill[1], easeInOut);
  const kBar = p(t, T.bar[0], T.bar[1], easeInOut);
  const chipK = attach ? springK(t, T.drop, 'default') : 0;
  const pillW0 = Math.max(420, 84 + measure(label, 32, th.fontDisplay, 500) + 116);
  const pillW = interpolate(kPill, [0, 1], [76, pillW0]);
  const bw = interpolate(kBar, [0, 1], [pillW, BW]);
  const bh = interpolate(kBar, [0, 1], [76, H0]) + CHIP * chipK;
  const btop = interpolate(kBar, [0, 1], [y - 38, y - H0 / 2]) - CHIP * chipK;
  const br = interpolate(kBar, [0, 1], [38, R]);
  const shown = T.words.reduce((n, f, i) => (t >= f ? i + Math.min(1, (t - f) / 6) : n), 0);
  const sendPress = press(t, [T.send]);
  const push = 1 + 0.035 * p(t, 30, dur + 150, (x) => x);

  // the dragged reference hangs off the You track
  const path = youPath(pr);
  const [cx, cy] = pathAt(t, path);
  const carrying = attach && t >= T.stillIn[0] && t < T.drop;

  // photo behind: the sphere's touch re-grades it from the pill outward
  const kTouch = p(t, 2, T.pill[1] - 2, easeInOut);
  const Rr = kTouch * 2300;
  const at = `circle at 960px ${y}px`;
  const mask = `radial-gradient(${at}, #000 ${Math.max(0, Rr - 320)}px, transparent ${Rr}px)`;
  const band = `radial-gradient(${at}, transparent ${Math.max(0, Rr - 260)}px, ${alpha(mix(th.accent2 ?? th.accent, '#ffffff', 0.6), 0.22)} ${Math.max(1, Rr - 120)}px, transparent ${Rr + 20}px)`;
  const drift = 1.09 + 0.03 * p(t, 0, dur + 90, (x) => x);

  // swatches: neutral greys → the theme's field as the words land
  const lookK = Math.max(0, Math.min(1, shown / words.length));
  const f = fieldOf(th);
  const swFrom = [0, 1, 2, 3, 4, 5].map((i) => mix(th.muted, th.line, i / 5));
  const swTo = [f[0], th.accent, f[1], th.accent2 ?? f[2], f[3] ?? th.accent, mix(th.accent, '#ffffff', 0.5)];
  const grad = `linear-gradient(100deg, ${th.accent2 ?? th.accent} 0%, ${mix(th.accent2 ?? th.accent, th.accent, 0.5)} 45%, ${th.accent} 100%)`;
  const n = Math.ceil(shown);

  return (
    <Ground theme={th} t={t}>
      {image && (
        <div style={{position: 'absolute', left: 20, top: 20, right: 20, bottom: 20, borderRadius: Math.max(12, Math.min(28, th.radius * 1.8)), overflow: 'hidden', isolation: 'isolate'}}>
          <div style={{position: 'absolute', left: -20, top: -20, width: 1920, height: 1080, transform: `scale(${drift})`, filter: 'blur(1.4px)'}}>
            <Photo src={image} w={1920} h={1080} filter={imageBefore} />
            {kTouch > 0 && <Photo src={image} w={1920} h={1080} filter={imageAfter} style={{WebkitMaskImage: mask, maskImage: mask}} />}
            {kTouch > 0 && kTouch < 1 && <div style={{position: 'absolute', inset: 0, background: band, mixBlendMode: 'screen'}} />}
          </div>
        </div>
      )}
      <div style={{position: 'absolute', inset: 0, transform: `scale(${push})`, transformOrigin: `960px ${y}px`}}>
        {/* bar / pill */}
        <div style={{position: 'absolute', left: 960 - bw / 2, top: btop, width: bw, height: kBar >= 1 ? undefined : bh, ...surface(th, br), overflow: 'hidden', opacity: t < T.pill[0] ? 0 : 1}}>
          {kBar < 1 && (
            <div style={{position: 'absolute', left: 84, top: CHIP * chipK, height: 76, display: 'flex', alignItems: 'center', gap: 16, whiteSpace: 'nowrap',
              opacity: p(t, T.pill[0] + 6, T.pill[1]) * (1 - p(t, T.bar[0] - 2, T.bar[0] + 5))}}>
              <span style={{fontFamily: th.fontDisplay, fontSize: 32, fontWeight: 500, color: th.ink, letterSpacing: -0.6}}>{label}</span>
              <span style={{width: 1.5, height: 36, background: th.line, margin: '0 4px'}} />
              <span style={{display: 'flex', gap: 2, borderRadius: 4, overflow: 'hidden', boxShadow: `0 0 0 1px ${alpha(th.ink, 0.08)}`}}>
                {[f[0], th.accent, th.accent2 ?? f[1]].map((c, i) => <i key={i} style={{width: 18, height: 18, background: c, display: 'block'}} />)}
              </span>
            </div>
          )}
          {kBar > 0 && (
            <div style={{opacity: p(t, T.bar[0] + 6, T.bar[1] + 2), width: BW, boxSizing: 'border-box', padding: '30px 30px 26px 36px', fontFamily: th.fontBody, marginLeft: (bw - BW) / 2}}>
              {chipK > 0 && <div style={{height: CHIP * chipK}} />}
              <div style={{display: 'flex', alignItems: 'flex-start', gap: 18, minHeight: 48}}>
                <div style={{marginTop: 9, flex: 'none'}}><Sphere theme={th} d={30} t={t} /></div>
                <div style={{flex: 1, minWidth: 0, fontSize: 34, lineHeight: '48px', color: th.ink, letterSpacing: -0.3}}>
                  {n === 0 && <span style={{color: th.muted}}>{placeholder}</span>}
                  {words.slice(0, n).map((wd, i) => {
                    const k = Math.min(1, shown - i);
                    const newest = i === n - 1;
                    return (
                      <span key={i} style={{position: 'relative', display: 'inline-block', marginRight: '0.26em', opacity: 0.25 + 0.75 * k}}>
                        {newest && <span style={{position: 'absolute', left: 0, right: 0, bottom: 2, height: 3, borderRadius: 2, background: grad, transformOrigin: '0 50%', transform: `scaleX(${Math.min(1, k * 1.6)})`}} />}
                        <span style={{position: 'relative'}}>{wd}</span>
                      </span>
                    );
                  })}
                  {n > 0 && t < T.send && <span style={{display: 'inline-block', width: 2.5, height: 38, background: th.ink, verticalAlign: -6, marginLeft: -4, opacity: Math.floor(t / 8) % 2 ? 0 : 1}} />}
                </div>
              </div>
              <div style={{display: 'flex', alignItems: 'center', marginTop: 30, height: 64, gap: 16, borderTop: `1px solid ${alpha(th.ink, 0.07)}`}}>
                {meta != null && (
                  <>
                    <span style={{fontFamily: th.fontMono, fontSize: 19, color: th.muted, whiteSpace: 'nowrap', display: 'flex', alignItems: 'center', gap: 10}}>
                      <i style={{width: 9, height: 9, borderRadius: 2, background: th.accent, display: 'block'}} />{meta}
                    </span>
                    <span style={{width: 1, height: 26, background: th.line}} />
                  </>
                )}
                <span style={{fontFamily: th.fontMono, fontSize: 17, color: th.muted, letterSpacing: 0.4}}>{tag}</span>
                <div style={{display: 'flex', gap: 3, borderRadius: 6, overflow: 'hidden', boxShadow: `0 0 0 1px ${alpha(th.ink, 0.08)}`}}>
                  {swFrom.map((c, i) => <span key={i} style={{width: 30, height: 26, background: mix(c, swTo[i], Math.max(0, Math.min(1, lookK * 1.25 - i * 0.05))), display: 'block'}} />)}
                </div>
                <span style={{flex: 1}} />
                <span style={{fontFamily: th.fontMono, fontSize: 17, color: th.muted, whiteSpace: 'nowrap'}}>{hint}</span>
                <div style={{transform: `scale(${1 - 0.1 * sendPress})`, minWidth: 150, padding: '0 22px', boxSizing: 'border-box', height: 64, borderRadius: Math.min(14, R), background: grad,
                  display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10, color: onAccent(th), fontSize: 25, fontWeight: 600, letterSpacing: -0.2,
                  boxShadow: `inset 0 1px 0 rgba(255,255,255,.35), 0 6px 16px ${alpha(th.accent, 0.25)}`, flex: 'none'}}>
                  {button}<ReturnGlyph size={22} color={onAccent(th)} />
                </div>
              </div>
            </div>
          )}
        </div>
        {/* the landed reference (fixed in place; the bar grows up behind it) */}
        {attach && chipK > 0 && (
          <div style={{position: 'absolute', left: chip[0], top: chip[1], transform: `scale(${0.85 + 0.15 * Math.min(1, chipK)})`, transformOrigin: '0 0', opacity: Math.min(1, chipK * 3)}}>
            <AttachCard th={th} a={attach} s={1} tilt={0} />
          </div>
        )}
        {/* sphere: pops centre, slides into the pill's left end, fades as the bar widens */}
        {t < T.bar[1] && (
          <Sphere theme={th} d={interpolate(kPill, [0, 1], [124, 56]) * kSph} t={t} glow={1 - kPill}
            x={interpolate(kPill, [0, 1], [960, 960 - pillW / 2 + 42]) - ((bw - pillW) / 2) * kBar} y={y} style={{opacity: 1 - p(t, T.bar[0], T.bar[0] + 8)}} />
        )}
      </div>
      {/* carried reference (the engine draws the You cursor on the same track) */}
      {carrying && (
        <div style={{position: 'absolute', left: cx - 170, top: cy - 112, opacity: p(t, T.stillIn[0], T.stillIn[0] + 4, easeOut)}}>
          <AttachCard th={th} a={attach!} s={1.15} tilt={-5 + Math.sin(t / 6) * 1.5} />
        </div>
      )}
    </Ground>
  );
};
export default InputBarAsk;
