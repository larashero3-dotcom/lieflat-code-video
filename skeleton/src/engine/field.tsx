import React from 'react';
import {rand} from '../kit';
import {alpha, mix} from '../moves/theme';
import {Film, fieldAt, fieldPan} from './timeline';

/**
 * The persistent background: theme.bg + a soft drifting field whose colours belong to the current slot and blend
 * (or hard-cut, on a 'cut') into the next slot's. It never restarts, so every slot sits in one continuous world.
 * A slot with no field colours (no `field` in the slot or the config) shows the plain ground with a slow light.
 */
export const Field: React.FC<{F: Film; g: number}> = ({F, g}) => {
  const th = F.cfg.theme;
  const {a, b, k} = fieldAt(F, g);
  const n = Math.max(a.length, b.length);
  const [px, py] = fieldPan(F, g);
  const s = g / F.fps;
  const W = F.W;
  const H = F.H;
  const lx = 50 + Math.sin(g / 70) * 6;
  const ly = 40 + Math.cos(g / 90) * 5;
  const glow = th.dark ? 'rgba(255,255,255,.045)' : 'rgba(255,255,255,.55)';
  return (
    <div style={{position: 'absolute', inset: 0, overflow: 'hidden', background: th.bg}}>
      {Array.from({length: n}, (_, i) => {
        const ca = a[i];
        const cb = b[i];
        const o = (ca ? 1 - k : 0) + (cb ? k : 0);
        if (o <= 0.01) return null;
        const c = ca && cb ? mix(ca, cb, k) : (ca ?? cb)!;
        const bw = W * (0.5 + rand(i + 1) * 0.22);
        const bh = H * (0.72 + rand(i * 3 + 1) * 0.3);
        const x = -W * 0.12 + rand(i * 7 + 1) * W * 0.85 + Math.sin(s * 0.33 + i * 1.9) * W * 0.08 + (px * (0.6 + i * 0.12)) % (W * 1.5);
        const y = -H * 0.1 + rand(i * 11 + 1) * H * 0.75 + Math.cos(s * 0.27 + i * 1.3) * H * 0.1 + py * (0.6 + i * 0.12);
        return <div key={i} style={{position: 'absolute', left: x, top: y, width: bw, height: bh, borderRadius: '50%', background: c, opacity: 0.85 * o, filter: `blur(${Math.round(W * 0.06)}px)`}} />;
      })}
      <div style={{position: 'absolute', inset: 0, background: `radial-gradient(70% 60% at ${lx}% ${ly}%, ${glow}, transparent 70%)`}} />
      <div style={{position: 'absolute', inset: 0, boxShadow: `inset 0 0 ${W * 0.12}px ${alpha(th.dark ? '#000000' : th.ink, th.dark ? 0.35 : 0.05)}`}} />
    </div>
  );
};
