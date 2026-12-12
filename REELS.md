# Reel conventions (read fully before building a reel)

Project: Remotion, 1080×1920, 30 fps. One reel = one folder `src/reels/<slug>/`, registered in `src/Root.tsx` as composition `R01`…`R08` (already done; do not edit Root.tsx).

## Files each reel owns
- `src/reels/<slug>/script.json` — the voiceover, `[{ "id": "hook", "text": "...", "pauseAfter": 0.5 }]`. 6–12 lines, 20–40 s spoken total. Write numbers as words ("forty-seven"). Keep lines short; one idea per line.
- `src/reels/<slug>/vo.json` + `public/audio/<slug>/vo.wav` — generated, never hand-edited: `.venv/bin/python tools/make-voiceover-kokoro.py <slug> <voice>`. Kokoro voices: `af_heart af_bella af_sarah am_michael am_fenrir am_puck` (US), `bf_emma bm_george bm_fable bm_lewis` (UK). For dialogue, give each line its own `"voice"` in script.json and never write the speaker's name in the spoken text (the voice is the speaker). Re-run after every script change.
- `src/reels/<slug>/Reel.tsx` — exports `Reel` (React.FC) and `DURATION` (frames). Set `DURATION = voDuration(vo, 30, 1.2)` so the reel always covers the voice.
- Optional `tools/sfx-<slug>.mjs` — if you need sounds beyond `public/audio/*.wav`, synthesize them (copy helpers from `tools/make-audio.mjs`) into `public/audio/<slug>/`. Never download audio or images.

## Shared code (src/lib)
- `vo.ts`: `at(vo, "lineId", fps)` → frame a line starts. Time every scene change to the voice with this, never to hand-typed frame numbers.
- `Captions.tsx`: `<Captions vo={vo} top={…} fontFamily=… fontSize=… color=… highlight=… mode="word"|"line" keyWords={[...]} />` — word-timed subtitles. Every reel uses it. Style it to match the reel (font, position, colour). Keep `maxWidth ≤ 920` and the block clear of the main artwork.
- `Sound.tsx`: `<Voiceover slug="…" />`, `<Bed src="audio/bed.wav" volume={0.25} />` (ducks nothing by itself; use `useDuck(vo)` to multiply volume while the voice speaks), `<Sfx src="audio/paper.wav" at={frame} volume={0.6} />`.
- Existing SFX in `public/audio/`: `bed.wav` (lo-fi chords, 15.5 s, loop it), `typing-slow.wav`, `typing-fast.wav`, `lamp-click.wav`, `paper.wav`, `ding.wav`, `steps.wav`, `sigh.wav`, `hit.wav`, `snore.wav`.
- Fonts: system fonts only (Georgia, Helvetica, Menlo/Courier for monospace, "Avenir Next", "Marker Felt" for handwritten). No Google Fonts loader.

## Build loop (mandatory)
1. Write `script.json`, generate the voiceover, read the printed line times.
2. Build `Reel.tsx` scene by scene, each scene starting at `at(vo, id, fps)`.
3. `npx tsc` must pass.
4. Stills: `npx remotion still R0X out/check/R0X-a.png --frame=N` for at least 4 frames (opening, two middle beats, ending). Look at every still with the Read tool. Fix anything cut off, overlapping, unreadable, or off-canvas. Captions must never overlap other text.
5. One quarter-size check render only: `npx remotion render R0X out/check/R0X.mp4 --scale=0.25 --concurrency=2`, then `ffmpeg -y -i out/check/R0X.mp4 -vf "fps=1,tile=8x5" out/check/R0X-sheet.png` and look at the sheet. Fix, re-render once more at most.
6. NEVER run a full-size render; the orchestrator renders all reels at the end.
7. Do not touch files outside your reel folder, `public/audio/<slug>/`, `tools/sfx-<slug>.mjs` and `out/check/`.

## Quality bar
- Funny. Every reel needs at least one visual gag, one escalation, and a punchline on the last line.
- Motion on every frame: something is always moving (camera drift, a character, particles, a counter).
- Nothing static for more than 2 seconds. No text smaller than 32 px. Keep a 90 px safe margin on all sides; the bottom 250 px is where Instagram's UI sits, so no essential text there.
- Reference for code style: `src/reels/02-glowing-stick-figures/Reel.tsx`.
