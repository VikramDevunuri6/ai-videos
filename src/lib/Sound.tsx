import React from "react";
import { Audio, Sequence, interpolate, staticFile, useCurrentFrame, useVideoConfig } from "remotion";

/** One-shot sound effect from public/audio. `at` is the frame it starts on. */
export const Sfx: React.FC<{ src: string; at: number; volume?: number; durationInFrames?: number; playbackRate?: number }> = ({ src, at, volume = 1, durationInFrames, playbackRate }) => (
  <Sequence from={at} durationInFrames={durationInFrames} layout="none">
    <Audio src={staticFile(src)} volume={volume} playbackRate={playbackRate} />
  </Sequence>
);

/** Music bed with fade in/out. `src` relative to public/, e.g. "audio/bed.wav" */
export const Bed: React.FC<{ src: string; volume?: number; fadeOutFrames?: number; fadeInFrames?: number; loop?: boolean }> = ({ src, volume = 0.3, fadeOutFrames = 30, fadeInFrames = 10, loop = true }) => {
  const { durationInFrames } = useVideoConfig();
  return (
    <Audio
      src={staticFile(src)}
      loop={loop}
      volume={(f) => interpolate(f, [0, fadeInFrames, durationInFrames - fadeOutFrames, durationInFrames], [0, volume, volume, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" })}
    />
  );
};

/** The voiceover track for a reel: public/audio/<slug>/vo.wav */
export const Voiceover: React.FC<{ slug: string; volume?: number }> = ({ slug, volume = 1 }) => (
  <Audio src={staticFile(`audio/${slug}/vo.wav`)} volume={volume} />
);

/** Ducks a value (e.g. bed volume) while the voice speaks. */
export const useDuck = (vo: { lines: { start: number; end: number }[] }, amount = 0.5) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const speaking = vo.lines.some((l) => t >= l.start - 0.1 && t < l.end + 0.2);
  return speaking ? amount : 1;
};
