import React from "react";
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { Sfx } from "./Sound";

/** Opening hook: a full-frame card with one big line, a hit, then a hard fade into the reel.
 *  Pair it with a voiceover generated with VO_LEAD=1.8 so the first line starts after the card. */
export const HookCard: React.FC<{
  text: string;
  frames?: number;
  bg?: string;
  color?: string;
  accent?: string;
  fontFamily?: string;
  fontSize?: number;
}> = ({ text, frames = 45, bg = "#0b0b0e", color = "#ffffff", accent = "#ffcc33", fontFamily = "Helvetica Neue, Helvetica, Arial, sans-serif", fontSize = 84 }) => {
  const frame = useCurrentFrame();
  const { fps, width } = useVideoConfig();
  if (frame >= frames) return null;
  const pop = spring({ frame, fps, config: { damping: 14, stiffness: 160 } });
  const out = interpolate(frame, [frames - 8, frames], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const words = text.split(" ");
  return (
    <AbsoluteFill style={{ background: bg, opacity: out, justifyContent: "center", alignItems: "center" }}>
      <Sfx src="audio/hit.wav" at={0} volume={0.55} />
      <div style={{ position: "absolute", top: "50%", left: 0, width, transform: "translateY(-50%)", padding: "0 90px", boxSizing: "border-box", textAlign: "center", fontFamily, fontWeight: 800, fontSize, lineHeight: 1.08, letterSpacing: -1, color }}>
        {words.map((w, i) => {
          const d = Math.max(0, frame - i * 2);
          const s = spring({ frame: d, fps, config: { damping: 12, stiffness: 180 } });
          const isLast = i >= words.length - 2;
          return (
            <span key={i} style={{ display: "inline-block", marginRight: "0.26em", transform: `translateY(${(1 - s) * 40}px) scale(${0.8 + 0.2 * pop})`, opacity: s, color: isLast ? accent : color }}>{w}</span>
          );
        })}
      </div>
      <div style={{ position: "absolute", bottom: 420, left: 0, width, textAlign: "center", fontFamily, fontSize: 30, letterSpacing: 6, textTransform: "uppercase", color: "rgba(255,255,255,0.45)", opacity: pop }}>watch till the end</div>
    </AbsoluteFill>
  );
};
