export type SoundTrack = {
  role: 'music' | 'voice' | 'sfx';
  src: string; // relative to public/
  start?: number; // seconds on the film timeline
  duration?: number; // seconds; defaults to the rest of the film
  trimStart?: number; // seconds into the source
  volume?: number;
  fadeIn?: number; // seconds
  fadeOut?: number;
  loop?: boolean;
};
export type Sound = {mode: 'required' | 'silent'; reason?: string; tracks: SoundTrack[]};
export function soundErrors(sound: Sound): string[] {
  if (sound.mode === 'silent') return sound.reason?.trim() && sound.tracks.length === 0 ? [] : ['Intentional silence requires a user-request reason and no tracks.'];
  const errors: string[] = [];
  if (sound.mode !== 'required') errors.push('Sound mode must be required or silent.');
  if (!sound.tracks.some(t => t.role === 'music' && (t.volume ?? 1) > 0)) errors.push('Add a music track to src/soundtrack.json; narration is optional.');
  for (const t of sound.tracks) {
    if (!['music','voice','sfx'].includes(t.role)) errors.push('Unknown audio role.');
    if (!t.src || /^(?:[a-z]+:|[/\\])/i.test(t.src) || t.src.split(/[/\\]/).includes('..')) errors.push('Audio src must be a file relative to public/.');
    for (const key of ['start','trimStart','volume','fadeIn','fadeOut'] as const) if (t[key] !== undefined && (!Number.isFinite(t[key]) || t[key]! < 0)) errors.push(`${key} must be nonnegative.`);
    if (t.duration !== undefined && (!Number.isFinite(t.duration) || t.duration <= 0)) errors.push('Audio duration must be positive.');
  }
  return errors;
}
