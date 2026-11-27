import React from 'react';
import {Audio, Sequence, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import data from '../soundtrack.json';
import type {Sound, SoundTrack} from './sound';
const sound = data as Sound;
const Track: React.FC<{track: SoundTrack; frames: number}> = ({track, frames}) => {
  const f = useCurrentFrame();
  const {fps} = useVideoConfig();
  const fadeIn = (track.fadeIn ?? 0) * fps;
  const fadeOut = (track.fadeOut ?? 0) * fps;
  const gain = (track.volume ?? 1) * Math.min(1, fadeIn ? f / fadeIn : 1) * Math.min(1, fadeOut ? Math.max(0, frames - 1 - f) / fadeOut : 1);
  return <Audio src={staticFile(track.src)} startFrom={Math.round((track.trimStart ?? 0) * fps)} loop={track.loop ?? false} volume={gain} />;
};
export const Soundtrack: React.FC = () => {
  const {fps, durationInFrames} = useVideoConfig();
  if (sound.mode === 'silent') return null;
  return <>{sound.tracks.map((track, i) => {
    const from = Math.round((track.start ?? 0) * fps);
    const frames = Math.min(durationInFrames - from, Math.round((track.duration ?? durationInFrames / fps) * fps));
    return frames > 0 ? <Sequence key={i} from={from} durationInFrames={frames} layout="none"><Track track={track} frames={frames}/></Sequence> : null;
  })}</>;
};
