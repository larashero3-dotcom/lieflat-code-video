/**
 * The two persistent actors (You / Agent): a round puck whose nose turns to the heading + an UPRIGHT name tag that
 * trails behind the motion (below the puck, so it never covers what the actor works on). Styled from the theme
 * (You = ink, Agent = accent) unless config.cursors overrides. Constant on-screen size; a click squeezes the puck and
 * drops a ring. Positions come from timeline.actorAt, which keeps them continuous across slots.
 */
import React from 'react';
import {spring} from 'remotion';
import {alpha} from '../moves/theme';
import {Film, actorAt, prog} from './timeline';

const Puck: React.FC<{x: number; y: number; heading: number; label: string; color: string; tag: string; ink: string; edge: string; font: string; scale: number; press: number; vis: number; tagSide: number}> = ({
  x, y, heading, label, color, tag, ink, edge, font, scale, press, vis, tagSide,
}) => {
  const fs = 30;
  const tw = label.length * fs * 0.6 + 40;
  const th = 50;
  return (
    <div style={{position: 'absolute', left: x, top: y, transform: `scale(${scale * vis * (1 - press * 0.16)})`, zIndex: 950}}>
      <div style={{position: 'absolute', left: tagSide > 0 ? 18 : -18 - tw, top: 30, width: tw, height: th, borderRadius: th / 2, background: tag, color: ink,
        display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: font, fontSize: fs, fontWeight: 650, letterSpacing: 0.2, whiteSpace: 'nowrap',
        boxShadow: `0 10px 24px ${alpha('#000000', 0.2)}`, border: `2px solid ${edge}`}}>{label}</div>
      <svg width={100} height={100} viewBox="-40 -40 80 80" style={{position: 'absolute', left: -50, top: -50, overflow: 'visible', transform: `rotate(${heading}deg)`,
        filter: `drop-shadow(0 5px 8px ${alpha('#000000', 0.3)})`}}>
        <path d="M 26 0 L 9 -11 A 13.5 13.5 0 1 0 9 11 Z" fill={color} stroke={edge} strokeWidth={3.5} strokeLinejoin="round" />
        <circle cx="-1.5" cy="0" r="4.6" fill={edge} />
      </svg>
    </div>
  );
};

export const Cursors: React.FC<{F: Film; g: number}> = ({F, g}) => {
  const th = F.cfg.theme;
  const cc = F.cfg.cursors ?? {};
  const scale = (cc.scale ?? 1) * (F.H / 1080);
  const onAccent = th.dark ? th.bg : '#ffffff';
  const style = {
    you: {label: cc.you?.label ?? 'You', color: cc.you?.color ?? th.ink, ink: cc.you?.ink ?? (th.dark ? th.bg : th.surface), tag: cc.you?.tag},
    agent: {label: cc.agent?.label ?? 'Agent', color: cc.agent?.color ?? th.accent, ink: cc.agent?.ink ?? onAccent, tag: cc.agent?.tag},
  };
  const edge = th.dark ? th.bg : '#ffffff';
  const out: React.ReactNode[] = [];
  for (const who of ['you', 'agent'] as const) {
    const a = actorAt(F, who, g);
    if (!a || a.vis <= 0.01) continue;
    // heading from recent motion (search back until it moved)
    let heading = who === 'you' ? -125 : -55;
    for (let d = 3; d <= 45; d += 3) {
      const b = actorAt(F, who, g - d);
      if (b && Math.hypot(a.x - b.x, a.y - b.y) > 4) { heading = (Math.atan2(a.y - b.y, a.x - b.x) * 180) / Math.PI; break; }
    }
    const born = spring({frame: g - a.born + 3, fps: F.fps, config: {stiffness: 220, mass: 0.8, damping: 14.6}});
    const s = style[who];
    // ripple on clicks
    const clicks = F.slots.flatMap((rs) => rs.tracks[who]?.clicks ?? []);
    for (const c of clicks) {
      if (g < c || g > c + 14) continue;
      const k = prog(g, c, c + 14);
      const p = actorAt(F, who, c);
      if (!p) continue;
      out.push(<div key={`${who}-r${c}`} style={{position: 'absolute', left: p.x - 34, top: p.y - 34, width: 68, height: 68, borderRadius: 34, zIndex: 940,
        border: `${4 * (1 - k)}px solid ${alpha(s.color, 0.6)}`, transform: `scale(${(0.5 + k * 1.5) * scale})`, opacity: 1 - k}} />);
    }
    const tagSide = Math.cos((heading * Math.PI) / 180) > 0.35 ? -1 : 1;
    out.push(<Puck key={who} x={a.x} y={a.y} heading={heading} label={s.label} color={s.color} tag={s.tag ?? s.color} ink={s.ink} edge={edge} font={th.fontBody} scale={scale * Math.min(1, born)}
      press={a.press} vis={a.vis} tagSide={tagSide} />);
  }
  return <>{out}</>;
};
