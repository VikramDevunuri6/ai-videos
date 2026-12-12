import React from "react";
import { useCurrentFrame, useVideoConfig } from "remotion";
import type { VO } from "./vo";

type Props = {
  vo: VO;
  /** vertical position of the caption block in px from the top */
  top?: number;
  fontFamily?: string;
  fontSize?: number;
  color?: string;
  /** colour of the word being spoken */
  highlight?: string;
  fontWeight?: number | string;
  fontStyle?: "normal" | "italic";
  textTransform?: "none" | "uppercase" | "lowercase";
  /** "word" highlights the spoken word; "line" shows the whole line evenly */
  mode?: "word" | "line";
  maxWidth?: number;
  lineHeight?: number;
  background?: string;
  letterSpacing?: number;
  /** words to force into the highlight colour even when not being spoken (e.g. the key word) */
  keyWords?: string[];
  textShadow?: string;
};

/** Word-timed captions driven by vo.json. Shows the current line; the word being spoken lights up. */
export const Captions: React.FC<Props> = ({
  vo, top = 300, fontFamily = "Inter, Helvetica, Arial, sans-serif", fontSize = 54, color = "#fff", highlight = "#ffcc33",
  fontWeight = 700, fontStyle = "normal", textTransform = "none", mode = "word", maxWidth = 900, lineHeight = 1.2,
  background, letterSpacing = 0, keyWords = [], textShadow = "0 4px 24px rgba(0,0,0,0.6)",
}) => {
  const frame = useCurrentFrame();
  const { fps, width } = useVideoConfig();
  const t = frame / fps;
  // A line stays up 0.45 s after it ends, but never into the next line.
  const idx = vo.lines.findIndex((l, i) => {
    const next = vo.lines[i + 1];
    const until = Math.min(l.end + 0.45, next ? next.start - 0.1 : Infinity);
    return t >= l.start - 0.15 && t < until;
  });
  const line = idx >= 0 ? vo.lines[idx] : undefined;
  if (!line) return null;
  const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9']/g, "");
  const keys = new Set(keyWords.map(norm));
  return (
    <div style={{ position: "absolute", top, left: (width - maxWidth) / 2, width: maxWidth, textAlign: "center", fontFamily, fontSize, color, fontWeight, fontStyle, textTransform, lineHeight, letterSpacing, textShadow, padding: background ? "14px 24px" : 0, background, borderRadius: background ? 16 : 0, boxSizing: "border-box" }}>
      {line.words.map((w, i) => {
        const spoken = mode === "word" && t >= w.start - 0.03;
        const current = mode === "word" && t >= w.start - 0.03 && t < w.end + 0.03;
        const key = keys.has(norm(w.w));
        return (
          <span key={i} style={{ color: current || key ? highlight : color, opacity: mode === "line" || spoken ? 1 : 0.45, transition: "none", display: "inline-block", marginRight: "0.28em", transform: current ? "scale(1.06)" : "none" }}>
            {w.w}
          </span>
        );
      })}
    </div>
  );
};
