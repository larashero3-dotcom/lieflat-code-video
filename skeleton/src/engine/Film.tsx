/**
 * The Film: one composition driven by film.config.tsx. Draws, bottom → top:
 *   persistent soft field (colour per slot, drifts and pans with 'follow' moves)
 *   every slot alive at this frame, as 1–2 layers (transition transforms, ghosts, clips)
 *   captions · You / Agent cursors (continuous across slots) · grain
 * All slots read the GLOBAL frame (no Sequences), so a fill's time is a pure function of the film frame.
 */
import React, {useMemo} from 'react';
import {AbsoluteFill, useCurrentFrame} from 'remotion';
import {CameraMotionBlur} from '@remotion/motion-blur';
import {Cam, Grain} from '../kit';
import {GroundCtx} from '../moves/_shared';
import {alpha, mix} from '../moves/theme';
import {Cursors} from './cursors';
import {Field} from './field';
import {Soundtrack} from './Soundtrack';
import {Film as FilmT, Layer, RSlot, camAt, layersOf, prog, resolve} from './timeline';
import type {FilmConfig} from './types';

const SlotContent: React.FC<{F: FilmT; rs: RSlot; g: number}> = React.memo(({F, rs, g}) => {
  const c = camAt(F, rs, g);
  const theme = F.cfg.theme;
  const body = rs.mod ? (
    <rs.mod.C t0={rs.t0} theme={theme} {...rs.props} />
  ) : rs.fragment ? (
    <rs.fragment t={g - rs.t0} theme={theme} size={{w: F.W, h: F.H}} dur={rs.dur} {...rs.props} />
  ) : null;
  return (
    <div style={{position: 'absolute', left: rs.fit.x, top: rs.fit.y, width: rs.design.w, height: rs.design.h, transform: `scale(${rs.fit.s})`, transformOrigin: '0 0'}}>
      <Cam s={c.s} fx={c.fx} fy={c.fy} w={rs.design.w} h={rs.design.h}>
        <GroundCtx.Provider value={{transparent: true}}>{body}</GroundCtx.Provider>
      </Cam>
    </div>
  );
});

const LayerView: React.FC<{F: FilmT; rs: RSlot; L: Layer; g: number; id: string}> = ({F, rs, L, g, id}) => {
  if (L.opacity <= 0.001) return null;
  const clip = L.clip ? `inset(${L.clip.y}px ${F.W - L.clip.x - L.clip.w}px ${F.H - L.clip.y - L.clip.h}px ${L.clip.x}px round ${Math.max(0, L.clip.r)}px)` : undefined;
  const blur = L.blur && (L.blur[0] > 0.6 || L.blur[1] > 0.6) ? L.blur : undefined;
  const th = F.cfg.theme;
  return (
    <div style={{position: 'absolute', inset: 0, zIndex: L.z * 100 + rs.i, opacity: L.opacity}}>
      {L.clip && !L.ghost && (
        // the shrinking / opening frame casts a soft shadow so it reads as an object
        <div style={{position: 'absolute', left: L.clip.x, top: L.clip.y, width: L.clip.w, height: L.clip.h, borderRadius: L.clip.r,
          boxShadow: `0 30px 80px ${alpha(th.dark ? '#000000' : th.ink, th.dark ? 0.5 : 0.22)}`}} />
      )}
      <div style={{position: 'absolute', inset: 0, clipPath: clip, overflow: 'hidden', background: L.clip && !L.ghost ? th.bg : undefined}}>
        {blur && (
          <svg width={0} height={0} style={{position: 'absolute'}}>
            <filter id={id} x="-5%" y="-5%" width="110%" height="110%"><feGaussianBlur stdDeviation={`${blur[0].toFixed(2)} ${blur[1].toFixed(2)}`} /></filter>
          </svg>
        )}
        <div style={{position: 'absolute', left: 0, top: 0, width: F.W, height: F.H, transformOrigin: '0 0',
          transform: `translate(${L.aff.x}px, ${L.aff.y}px) scale(${L.aff.s})`, filter: blur ? `url(#${id})` : undefined}}>
          {L.clip && !L.ghost && <div style={{position: 'absolute', inset: 0, background: th.bg}} />}
          <SlotContent F={F} rs={rs} g={g} />
        </div>
      </div>
    </div>
  );
};

const Caption: React.FC<{F: FilmT; g: number}> = ({F, g}) => {
  const th = F.cfg.theme;
  return (
    <>
      {F.slots.map((s) => {
        const c = s.caption;
        if (!c || g < c.a - 1 || g > c.b + 10) return null;
        const k = prog(g, c.a, c.a + 10) * (1 - prog(g, c.b, c.b + 8));
        if (k <= 0) return null;
        const y = c.pos === 'top' ? F.H * 0.075 : F.H * 0.86;
        return (
          <div key={s.id} style={{position: 'absolute', left: 0, right: 0, top: y, display: 'flex', justifyContent: 'center', zIndex: 900, opacity: k,
            transform: `translateY(${(1 - k) * 14}px)`, filter: k < 1 ? `blur(${(1 - k) * 6}px)` : undefined}}>
            <div style={{fontFamily: th.fontBody, fontSize: Math.round(F.H * 0.027), fontWeight: 500, color: th.ink, letterSpacing: 0.2, padding: `${F.H * 0.009}px ${F.H * 0.022}px`,
              borderRadius: 999, background: alpha(th.surface, th.dark ? 0.55 : 0.72), backdropFilter: 'blur(14px)', border: `1px solid ${alpha(th.ink, 0.07)}`,
              boxShadow: `0 8px 24px ${alpha(th.dark ? '#000000' : th.ink, 0.08)}`, whiteSpace: 'nowrap'}}>
              {c.text}
            </div>
          </div>
        );
      })}
    </>
  );
};

export const FilmView: React.FC<{config: FilmConfig; blur?: boolean; grain?: boolean}> = ({config, blur = false, grain = true}) => {
  const g = useCurrentFrame();
  const F = useMemo(() => resolve(config), [config]);
  const th = F.cfg.theme;
  const body = (
    <AbsoluteFill style={{background: th.bg, overflow: 'hidden'}}>
      <Field F={F} g={g} />
      {F.slots.map((rs, i) => layersOf(F, i, g).map((L, j) => <LayerView key={`${i}-${j}`} F={F} rs={rs} L={L} g={g} id={`fb-${i}-${j}`} />))}
      <Caption F={F} g={g} />
      <Cursors F={F} g={g} />
      {grain && <Grain opacity={th.dark ? 0.035 : 0.025} />}
    </AbsoluteFill>
  );
  return <><Soundtrack />{blur ? <CameraMotionBlur shutterAngle={180} samples={6}>{body}</CameraMotionBlur> : body}</>;
};

export {mix};
