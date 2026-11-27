# Sound for a product film

A finished promotional film includes suitable background music by default. Add selective sound effects to meaningful actions; narration is optional and should help the story. Use a silent final only when the user explicitly requests one. Choose music and its rhythm early enough to inform the edit.

Use the user's licensed track, an appropriately licensed library track, or original/generated music that the available tool's terms permit. Record source and usage rights in the project. Do not extract music from the reference films. When no usable track or generation tool is available, report the missing audio, request a track, and label any silent preview as unfinished; do not silently treat it as a finished promotional film. No music file is bundled in this package.

## Skeleton projects

Put files in the generated project's `public/` and edit `src/soundtrack.json`. Times are seconds, measured from the beginning of the film. `src` is relative to `public/`. This example uses filenames you must supply:

```json
{
  "mode": "required",
  "tracks": [
    {"role": "music", "src": "music.mp3", "volume": 0.22, "fadeIn": 0.3, "fadeOut": 1, "loop": true},
    {"role": "sfx", "src": "click.wav", "start": 4.5, "duration": 0.3, "volume": 0.35},
    {"role": "voice", "src": "narration.wav", "start": 1, "volume": 0.9}
  ]
}
```

Keep only tracks the story needs. `trimStart` skips seconds at the start of the source; `duration` bounds its timeline placement. Music looping is optional: use a clean loop or a track long enough for the film, and listen at the join. Lower music under narration; automate the mix or supply a pre-mixed music file if the voice needs varying ducking. Align effects to actual interaction events from `npm run events`.

Studio and exports use the same soundtrack component. Video is rendered in chunks, but audio is rendered once across the full timeline and then muxed into the MP4. This avoids audio gaps at video chunk boundaries. `npm run check` flags missing music/files. `npm run preview` may produce a clearly labelled silent draft; `npm run render` rejects an unconfigured soundtrack. Audio sits outside the motion-blur wrapper.

For explicit user-requested silence only, use:

```json
{"mode": "silent", "reason": "User requested a silent display loop", "tracks": []}
```

## Original compact starter

Set `musicFile` and `musicVolume` in `src/content.ts`; place the track in that project's `public/`. For narration and timed effects, add Audio/Sequence components or supply a licensed finished mix. `silenceReason` is reserved for explicit user-requested silence. `npm run render` runs configuration checks before rendering and exported-audio checks afterward. For manual verification, run `npm run verify:audio -- out/film.mp4` (add `--allow-silent` only for requested silence).

## Delivery checks

For skeleton projects, final rendering checks the exported audio automatically, and `npm run verify -- out/film.mp4` checks both pixels and audio. The standalone `node scripts/verify_audio.mjs out/film.mp4` also works in a generated project. It writes `<video>.audio.json`.

Missing audio and effectively silent audio fail; an audio track ending over 0.25 seconds early also fails. Long near-silent stretches and near-full-scale peaks raise warnings. These tests cannot judge musical quality, prove a license, or guarantee intelligible narration. Listen to the exported MP4: check the beginning, important actions, chunk/shot boundaries, voice/music balance, loops and ending. An exported event list is not proof that sound is present.
