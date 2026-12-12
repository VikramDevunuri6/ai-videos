import React from "react";
import { spring, useCurrentFrame } from "remotion";

/**
 * FLAT 4B — hand props and HUD stickers.
 * Everything here is a plain SVG <g> meant to be dropped inside the scene <svg>.
 * (x, y) is the anchor noted on each component; `scale` scales about that anchor.
 * Style: flat colours, bold ink outlines, same as reel 03.
 */

export const INK = "#2b1d1a";
export const FONT = "'Avenir Next', 'Helvetica Neue', Helvetica, Arial, sans-serif";
export const MARKER = "'Marker Felt', 'Comic Sans MS', 'Avenir Next', sans-serif";
export const MONO = "Menlo, Courier, monospace";
const FPS = 30;

type Place = { x?: number; y?: number; scale?: number; rotate?: number };
const place = ({ x = 0, y = 0, scale = 1, rotate = 0 }: Place) => `translate(${x} ${y}) rotate(${rotate}) scale(${scale})`;

/* ---------------- Tablet (Rohan's spreadsheet) ----------------
 * anchor: centre of the tablet. 150 × 110 at scale 1. */
export const Tablet: React.FC<Place & { label?: string; accent?: string }> = ({ label = "Fridge_v7_FINAL", accent = "#ffd23f", ...p }) => (
  <g transform={place(p)}>
    <rect x={-75} y={-55} width={150} height={110} rx={10} fill="#1f2230" stroke={INK} strokeWidth={6} />
    <rect x={-66} y={-46} width={132} height={92} rx={4} fill="#ffffff" />
    {/* header bar with the file name */}
    <rect x={-66} y={-46} width={132} height={18} fill="#2f6fe0" />
    <text x={-60} y={-33} fontFamily={MONO} fontWeight={700} fontSize={11} fill="#fff">{label.length > 20 ? label.slice(0, 19) + "…" : label}</text>
    {/* grid */}
    <g stroke="#c9d3e3" strokeWidth={1.5}>
      {[0, 1, 2, 3, 4, 5].map((i) => <line key={`r${i}`} x1={-66} y1={-20 + i * 12} x2={66} y2={-20 + i * 12} />)}
      {[0, 1, 2, 3].map((i) => <line key={`c${i}`} x1={-40 + i * 32} y1={-28} x2={-40 + i * 32} y2={46} />)}
    </g>
    {/* a few filled cells */}
    <rect x={-66} y={-28} width={26} height={8} fill="#dfe8f6" />
    <rect x={-8} y={-8} width={30} height={12} fill={accent} />
    <rect x={24} y={16} width={40} height={12} fill="#ff8c8c" />
    <rect x={-66} y={28} width={60} height={12} fill="#c9f7a4" />
  </g>
);

/* ---------------- Phone (Tia's) ----------------
 * anchor: centre of the phone. 56 × 116 at scale 1. `live` adds a LIVE badge. */
export const Phone: React.FC<Place & { live?: boolean; screen?: string }> = ({ live = false, screen = "#ff9ecb", ...p }) => {
  const frame = useCurrentFrame();
  const blink = Math.floor(frame / 8) % 2 === 0;
  return (
    <g transform={place(p)}>
      <rect x={-28} y={-58} width={56} height={116} rx={10} fill="#1a1a22" stroke={INK} strokeWidth={6} />
      <rect x={-21} y={-48} width={42} height={96} rx={5} fill={screen} />
      <rect x={-8} y={-44} width={16} height={4} rx={2} fill="#1a1a22" />
      {/* a little face on the screen (she is filming herself) */}
      <circle cx={0} cy={-6} r={12} fill="#f3c9a4" stroke={INK} strokeWidth={2.5} />
      <rect x={-14} y={8} width={28} height={30} rx={8} fill="#8e6ad6" stroke={INK} strokeWidth={2.5} />
      {live && (
        <g transform="translate(0 -74)">
          <rect x={-30} y={-13} width={60} height={26} rx={6} fill="#e03131" stroke={INK} strokeWidth={4} />
          <circle cx={-18} cy={0} r={5} fill={blink ? "#fff" : "#ffb3b3"} />
          <text x={6} y={6} textAnchor="middle" fontFamily={FONT} fontWeight={800} fontSize={15} fill="#fff">LIVE</text>
        </g>
      )}
    </g>
  );
};

/* ---------------- Mini fridge (the thing Benny delivers) ----------------
 * anchor: bottom centre, standing on the floor. 150 × 210 at scale 1. */
export const MiniFridge: React.FC<Place & { open?: number; color?: string }> = ({ open = 0, color = "#7fd3f7", ...p }) => (
  <g transform={place(p)}>
    <rect x={-75} y={-210} width={150} height={210} rx={12} fill={color} stroke={INK} strokeWidth={6} />
    {/* inside, shown when open */}
    {open > 0.02 && (
      <g>
        <rect x={-65} y={-200} width={130} height={190} rx={6} fill="#eef9ff" />
        <line x1={-65} y1={-140} x2={65} y2={-140} stroke={INK} strokeWidth={4} />
        <line x1={-65} y1={-80} x2={65} y2={-80} stroke={INK} strokeWidth={4} />
        <rect x={-40} y={-176} width={26} height={36} rx={4} fill="#fff" stroke={INK} strokeWidth={3} />
        <circle cx={20} cy={-100} r={14} fill="#ff6b6b" stroke={INK} strokeWidth={3} />
      </g>
    )}
    {/* door, hinged on the left */}
    <g transform={`translate(-75 0) scale(${1 - open * 0.8} 1) translate(75 0)`}>
      <rect x={-75} y={-210} width={150} height={210} rx={12} fill={color} stroke={INK} strokeWidth={6} />
      <line x1={-75} y1={-150} x2={75} y2={-150} stroke={INK} strokeWidth={5} />
      <rect x={44} y={-140} width={12} height={60} rx={6} fill={INK} />
      <rect x={44} y={-198} width={12} height={34} rx={6} fill={INK} />
      <text x={0} y={-40} textAnchor="middle" fontFamily={FONT} fontWeight={800} fontSize={18} fill={INK} opacity={0.6}>MINI</text>
    </g>
    <rect x={-60} y={-4} width={20} height={10} fill={INK} />
    <rect x={40} y={-4} width={20} height={10} fill={INK} />
  </g>
);

/* ---------------- Milk carton with names on it ----------------
 * anchor: bottom centre. 90 × 170 at scale 1. */
export const MilkCarton: React.FC<Place & { names?: string[]; crossed?: number[] }> = ({ names = [], crossed = [], ...p }) => (
  <g transform={place(p)}>
    <path d="M-45 -120 h90 v120 h-90z" fill="#ffffff" stroke={INK} strokeWidth={6} strokeLinejoin="round" />
    <path d="M-45 -120 l14 -40 h62 l14 40z" fill="#eaf4ff" stroke={INK} strokeWidth={6} strokeLinejoin="round" />
    <path d="M-31 -160 l12 -12 h38 l12 12z" fill="#dbe9fb" stroke={INK} strokeWidth={5} strokeLinejoin="round" />
    <rect x={-45} y={-120} width={90} height={26} fill="#2f6fe0" />
    <text x={0} y={-100} textAnchor="middle" fontFamily={FONT} fontWeight={900} fontSize={20} fill="#fff" letterSpacing={2}>MILK</text>
    {names.map((n, i) => (
      <g key={i}>
        <text x={0} y={-66 + i * 24} textAnchor="middle" fontFamily={MARKER} fontSize={19} fill={["#d9534f", "#2f6fe0", "#2e8b57", "#8e6ad6"][i % 4]}>{n}</text>
        {crossed.includes(i) && <line x1={-34} y1={-72 + i * 24} x2={34} y2={-70 + i * 24} stroke="#d9534f" strokeWidth={4} strokeLinecap="round" />}
      </g>
    ))}
  </g>
);

/* ---------------- Delivery box ----------------
 * anchor: centre. 150 × 120 at scale 1. */
export const DeliveryBox: React.FC<Place & { label?: string; color?: string }> = ({ label = "TIA", color = "#c68642", ...p }) => (
  <g transform={place(p)}>
    <rect x={-75} y={-60} width={150} height={120} rx={6} fill={color} stroke={INK} strokeWidth={6} />
    <rect x={-75} y={-60} width={150} height={22} fill="#b3763a" stroke={INK} strokeWidth={6} />
    <rect x={-12} y={-60} width={24} height={120} fill="#e8d7a8" stroke={INK} strokeWidth={4} />
    <rect x={-66} y={0} width={54} height={36} rx={3} fill="#fff" stroke={INK} strokeWidth={4} />
    <text x={-39} y={26} textAnchor="middle" fontFamily={MARKER} fontWeight={700} fontSize={22} fill={INK}>{label}</text>
    <g stroke={INK} strokeWidth={3} opacity={0.55}><line x1={22} y1={8} x2={62} y2={8} /><line x1={22} y1={20} x2={62} y2={20} /><line x1={22} y1={32} x2={50} y2={32} /></g>
    <path d="M30 -48 l10 10 l16 -22" stroke={INK} strokeWidth={4} fill="none" strokeLinecap="round" strokeLinejoin="round" opacity={0.7} />
  </g>
);

/* ---------------- Snore Z's ----------------
 * anchor: where the z's start (just above a sleeping head). Animated. */
export const ThoughtZ: React.FC<Place & { color?: string; n?: number }> = ({ color = "#6ea8ff", n = 3, ...p }) => {
  const frame = useCurrentFrame();
  return (
    <g transform={place(p)}>
      {Array.from({ length: n }, (_, i) => {
        const t = ((frame + i * 14) % 42) / 42;
        const s = 0.6 + t * 1.1;
        return (
          <text key={i} x={t * 70 + i * 6} y={-t * 120} fontFamily={FONT} fontWeight={900} fontSize={46 * s} fill={color} stroke={INK} strokeWidth={5} paintOrder="stroke" opacity={1 - t * t} transform={`rotate(${-12 + t * 20} ${t * 70} ${-t * 120})`}>z</text>
        );
      })}
    </g>
  );
};

/* ---------------- Rent counter sticker ----------------
 * HUD sticker: "RENT ₹ 24,500". anchor: centre of the sticker; default top-right of a 1080 canvas.
 * Pass `bumpAt` = the frame the amount last changed; it jumps with a spring. */
export const RentCounter: React.FC<Place & { amount: number; bumpAt?: number; label?: string }> = ({ amount, bumpAt, label = "RENT", x = 900, y = 160, scale = 1, rotate = 4 }) => {
  const frame = useCurrentFrame();
  const b = bumpAt === undefined || frame < bumpAt ? 0 : spring({ frame: frame - bumpAt, fps: FPS, config: { damping: 7, stiffness: 220, mass: 0.5 } });
  const kick = Math.sin(b * Math.PI) * 0.35; // up then back
  const text = `₹ ${amount.toLocaleString("en-IN")}`;
  return (
    <g transform={`translate(${x} ${y}) rotate(${rotate + kick * 14}) scale(${scale * (1 + kick)})`}>
      <rect x={-150} y={-62} width={300} height={124} rx={18} fill="#ffd23f" stroke={INK} strokeWidth={7} />
      <rect x={-150} y={-62} width={300} height={34} rx={18} fill="#d9534f" stroke={INK} strokeWidth={7} />
      <rect x={-150} y={-40} width={300} height={14} fill="#d9534f" />
      <text x={0} y={-36} textAnchor="middle" fontFamily={FONT} fontWeight={900} fontSize={26} fill="#fff" letterSpacing={4}>{label}</text>
      <text x={0} y={30} textAnchor="middle" fontFamily={FONT} fontWeight={900} fontSize={54} fill={INK}>{text}</text>
      {b > 0.05 && b < 0.95 && (
        <text x={150} y={-70} textAnchor="middle" fontFamily={FONT} fontWeight={900} fontSize={40} fill="#d9534f" stroke={INK} strokeWidth={4} paintOrder="stroke" opacity={1 - b}>▲</text>
      )}
    </g>
  );
};
