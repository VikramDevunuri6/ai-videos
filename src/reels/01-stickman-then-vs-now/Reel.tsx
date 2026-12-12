import React from "react";
import { AbsoluteFill, interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import voJson from "./vo.json";
import type { VO } from "../../lib/vo";
import { at, voDuration } from "../../lib/vo";
import { Captions } from "../../lib/Captions";
import { Bed as MusicBed, Sfx, Voiceover, useDuck } from "../../lib/Sound";

/* ---------- timeline ---------- */
const VO = voJson as VO;
const FPS = 30;
const SLUG = "01-stickman-then-vs-now";
export const DURATION = voDuration(VO, FPS, 1.2);
const W = 1080;
const H = 1920;
const FLOOR = 1250;
const SERIF = "Georgia, 'Iowan Old Style', 'Times New Roman', serif";

// frame where word i of a line starts
const wAt = (id: string, i: number) => {
  const l = VO.lines.find((x) => x.id === id);
  if (!l) throw new Error(`line ${id}`);
  const w = l.words[Math.min(i, l.words.length - 1)];
  return Math.round(w.start * FPS);
};
const T = {
  phone: at(VO, "phone", FPS),
  rooster: at(VO, "rooster", FPS),
  scroll: at(VO, "scroll", FPS),
  sun: at(VO, "sun", FPS),
  alarm: at(VO, "alarm", FPS),
  punch: at(VO, "punch", FPS),
};
const SHOTS = [0, T.phone, T.rooster, T.scroll, T.sun, T.alarm, DURATION];

/* ---------- palette ---------- */
const INK = "#1b100a";
const OLD = { wall: "#3a2415", wallDark: "#2a1a0f", floor: "#1e120a", light: "#f4b860", glow: "#ffd9a0", blanket: "#7a2f1f", linen: "#d9b98f", pillow: "#f1e2c8" };
const NEW = { wall: "#121a2b", wallDark: "#0a0f1a", floor: "#080c14", light: "#8fb8ff", glow: "#cfe3ff", blanket: "#26324a", linen: "#8a93a8", pillow: "#c7cfdd" };
const GREY = { wall: "#2b323d", wallDark: "#1b2029", floor: "#171b22", light: "#aab6c8", glow: "#dfe6f0", blanket: "#3b4a63", linen: "#9aa3b4", pillow: "#d6dce6" };
type Pal = typeof OLD;

/* ---------- poses ---------- */
type Pt = [number, number];
type Pose = { hip: Pt; shoulder: Pt; head: Pt; handA: Pt; handB: Pt; kneeA: Pt; footA: Pt; kneeB: Pt; footB: Pt };
const KEYS: (keyof Pose)[] = ["hip", "shoulder", "head", "handA", "handB", "kneeA", "footA", "kneeB", "footB"];
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const clamp01 = (t: number) => Math.max(0, Math.min(1, t));
const ease = (t: number) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
const seg = (f: number, a: number, b: number) => clamp01((f - a) / (b - a));
const mix = (a: Pose, b: Pose, tRaw: number): Pose => {
  const t = ease(clamp01(tRaw));
  const out = {} as Pose;
  KEYS.forEach((k) => (out[k] = [lerp(a[k][0], b[k][0], t), lerp(a[k][1], b[k][1], t)]));
  return out;
};
/** place a local pose at an origin, optionally mirrored */
const place = (p: Pose, ox: number, oy: number, sx = 1): Pose => {
  const out = {} as Pose;
  KEYS.forEach((k) => (out[k] = [ox + sx * p[k][0], oy + p[k][1]]));
  return out;
};
const lift = (p: Pose, dy: number): Pose => {
  const out = {} as Pose;
  KEYS.forEach((k) => (out[k] = [p[k][0], p[k][1] + dy]));
  return out;
};

// standing poses: origin at the feet
const STAND: Pose = { hip: [0, -330], shoulder: [0, -500], head: [0, -562], handA: [-30, -340], handB: [30, -340], kneeA: [-12, -170], footA: [-22, 0], kneeB: [12, -170], footB: [22, 0] };
const CARRY: Pose = { ...STAND, handA: [-70, -470], handB: [20, -350] }; // candle held up, left hand
const BLOW: Pose = { ...STAND, shoulder: [-14, -492], head: [-40, -548], handA: [-120, -500], handB: [10, -350] };
const STRETCH_LOW: Pose = { ...STAND, handA: [-40, -300], handB: [40, -300], head: [0, -550] };
const STRETCH_HIGH: Pose = { ...STAND, shoulder: [0, -520], head: [0, -585], handA: [-80, -690], handB: [80, -690] };
// lying poses: origin at the hip on the mattress top, head toward -x
const LIE: Pose = { hip: [0, 0], shoulder: [-170, -6], head: [-235, -20], handA: [-110, -34], handB: [-70, 6], kneeA: [120, -6], footA: [235, -2], kneeB: [110, 6], footB: [225, 8] };
const LIE_PHONE: Pose = { ...LIE, handA: [-205, -125], handB: [-165, -115] };
const SIT_UP: Pose = { ...LIE, shoulder: [-120, -160], head: [-125, -225], handA: [-40, -40], handB: [-200, -40] };
const REACH: Pose = { ...LIE, shoulder: [-180, -14], handA: [-370, -34], handB: [-80, 4] };
const HIDE: Pose = { ...LIE, head: [-205, -4], shoulder: [-140, 6], handA: [-230, -40], handB: [-200, -30] };

type Expr = "sleep" | "open" | "wide" | "squint" | "happy";

/* ---------- drawing ---------- */
const Man: React.FC<{ pose: Pose; expr?: Expr; look?: number; ink?: string; skin?: string; shade?: number }> = ({ pose: p, expr = "open", look = 0, ink = INK, skin = "#f0d6b4", shade = 0 }) => {
  const line = (a: Pt, b: Pt, k: string) => <line key={k} x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} />;
  const [hx, hy] = p.head;
  const eyeY = hy + 2;
  const ex = 15;
  const eye = (dx: number) => {
    const cx = hx + dx + look * 10;
    if (expr === "sleep") return <path key={dx} d={`M${cx - 9} ${eyeY} q9 7 18 0`} stroke={ink} strokeWidth={4} fill="none" />;
    if (expr === "squint") return <line key={dx} x1={cx - 9} y1={eyeY + 1} x2={cx + 9} y2={eyeY + 1} stroke={ink} strokeWidth={5} />;
    if (expr === "wide") return (
      <g key={dx}>
        <circle cx={cx} cy={eyeY} r={11} fill="#fff" />
        <circle cx={cx} cy={eyeY} r={5.5} fill={ink} />
      </g>
    );
    return <circle key={dx} cx={cx} cy={eyeY} r={5.5} fill={ink} />;
  };
  return (
    <g>
      {/* soft contact shadow */}
      <ellipse cx={(p.footA[0] + p.footB[0]) / 2} cy={Math.max(p.footA[1], p.footB[1]) + 6} rx={70} ry={12} fill="#000" opacity={0.35} filter="url(#shadow)" />
      <g stroke={ink} strokeWidth={11} strokeLinecap="round" fill="none">
        {line(p.hip, p.shoulder, "torso")}
        {line(p.shoulder, p.handA, "armA")}
        {line(p.shoulder, p.handB, "armB")}
        {line(p.hip, p.kneeA, "thighA")}
        {line(p.kneeA, p.footA, "shinA")}
        {line(p.hip, p.kneeB, "thighB")}
        {line(p.kneeB, p.footB, "shinB")}
      </g>
      <circle cx={hx} cy={hy} r={48} fill={skin} stroke={ink} strokeWidth={7} />
      <circle cx={hx} cy={hy} r={44} fill="url(#headShade)" opacity={0.55 + shade * 0.35} />
      {eye(-ex)}
      {eye(ex)}
      {expr === "happy" && <path d={`M${hx - 16} ${hy + 20} q16 14 32 0`} stroke={ink} strokeWidth={4} fill="none" />}
      {expr === "wide" && <ellipse cx={hx} cy={hy + 24} rx={7} ry={9} fill={ink} />}
    </g>
  );
};

const Light: React.FC<{ x: number; y: number; rx: number; ry: number; color: string; op: number; big?: boolean }> = ({ x, y, rx, ry, color, op, big }) => (
  <ellipse cx={x} cy={y} rx={rx} ry={ry} fill={color} opacity={op} filter={big ? "url(#softer)" : "url(#soft)"} />
);

const Room: React.FC<{ pal: Pal; children?: React.ReactNode }> = ({ pal, children }) => (
  <g>
    <rect width={W} height={H} fill={pal.wallDark} />
    <rect width={W} height={FLOOR} fill="url(#wallGrad)" />
    <rect y={FLOOR} width={W} height={H - FLOOR} fill={pal.floor} />
    {/* skirting + floor sheen */}
    <rect y={FLOOR - 6} width={W} height={10} fill="#000" opacity={0.35} />
    <rect y={FLOOR} width={W} height={160} fill="url(#floorSheen)" />
    {children}
  </g>
);

const Window: React.FC<{ sky: string; skyTop: string; glow: string; glowOp: number; moon?: boolean; sun?: number; city?: boolean }> = ({ sky, skyTop, glow, glowOp, moon, sun, city }) => {
  const x = 600, y = 440, w = 290, h = 360;
  return (
    <g>
      <Light x={x + w / 2} y={y + h / 2} rx={330} ry={360} color={glow} op={glowOp * 0.45} big />
      {/* light falling on the floor */}
      <polygon points={`${x - 60},${FLOOR} ${x + w + 80},${FLOOR} ${x + w + 220},${FLOOR + 160} ${x - 230},${FLOOR + 160}`} fill={glow} opacity={glowOp * 0.18} filter="url(#soft)" />
      <rect x={x - 16} y={y - 16} width={w + 32} height={h + 32} rx={6} fill="#120a05" />
      <rect x={x} y={y} width={w} height={h} fill="url(#skyGrad)" />
      <linearGradient id="skyGrad" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor={skyTop} />
        <stop offset="100%" stopColor={sky} />
      </linearGradient>
      {moon && <circle cx={x + 200} cy={y + 90} r={34} fill="#fff6d8" opacity={0.9} />}
      {sun !== undefined && (
        <g>
          <circle cx={x + 90} cy={y + 150} r={60} fill="#fff1b0" />
          <circle cx={x + 90} cy={y + 150} r={110} fill="#ffe28a" opacity={0.35} filter="url(#soft)" />
          {Array.from({ length: 10 }, (_, i) => (
            <line key={i} x1={x + 90} y1={y + 150} x2={x + 90 + Math.cos(sun + i * 0.63) * 190} y2={y + 150 + Math.sin(sun + i * 0.63) * 190} stroke="#fff1b0" strokeWidth={8} opacity={0.35} strokeLinecap="round" />
          ))}
        </g>
      )}
      {city && [0, 1, 2, 3, 4, 5].map((i) => (
        <rect key={i} x={x + 10 + i * 46} y={y + h - 60 - (i % 3) * 30} width={34} height={70 + (i % 3) * 30} fill="#060910" />
      ))}
      {/* mullions */}
      <rect x={x + w / 2 - 6} y={y} width={12} height={h} fill="#120a05" />
      <rect x={x} y={y + h / 2 - 6} width={w} height={12} fill="#120a05" />
      {/* sill */}
      <rect x={x - 30} y={y + h + 10} width={w + 60} height={18} rx={4} fill="#1a0f08" />
    </g>
  );
};

const BED_X0 = 240, BED_X1 = 800, MAT_Y = 1085;
const BedFurniture: React.FC<{ pal: Pal; pillowRight?: boolean; children?: React.ReactNode }> = ({ pal, pillowRight, children }) => {
  const headX = pillowRight ? BED_X1 - 22 : BED_X0;
  const pillowX = pillowRight ? BED_X1 - 90 : BED_X0 + 90;
  return (
    <g>
      <ellipse cx={(BED_X0 + BED_X1) / 2} cy={FLOOR + 8} rx={330} ry={22} fill="#000" opacity={0.5} filter="url(#shadow)" />
      {/* legs */}
      <rect x={BED_X0 + 10} y={MAT_Y + 60} width={22} height={FLOOR - MAT_Y - 60} fill="#1a0f08" />
      <rect x={BED_X1 - 32} y={MAT_Y + 60} width={22} height={FLOOR - MAT_Y - 60} fill="#1a0f08" />
      {/* headboard */}
      <rect x={headX} y={MAT_Y - 130} width={22} height={200} rx={8} fill="#1a0f08" />
      <rect x={headX - 8} y={MAT_Y - 145} width={38} height={22} rx={8} fill="#2b1a10" />
      {/* mattress */}
      <rect x={BED_X0} y={MAT_Y} width={BED_X1 - BED_X0} height={80} rx={14} fill={pal.linen} />
      <rect x={BED_X0} y={MAT_Y} width={BED_X1 - BED_X0} height={80} rx={14} fill="url(#matShade)" />
      {/* pillow */}
      <ellipse cx={pillowX} cy={MAT_Y - 12} rx={95} ry={34} fill={pal.pillow} />
      <ellipse cx={pillowX} cy={MAT_Y - 12} rx={95} ry={34} fill="url(#matShade)" opacity={0.6} />
      {children}
    </g>
  );
};

const Blanket: React.FC<{ pal: Pal; pillowRight?: boolean; overHead?: number }> = ({ pal, pillowRight, overHead = 0 }) => {
  // covers the body from the chest to the feet; overHead (0..1) pulls it up over the head
  const sx = pillowRight ? -1 : 1;
  const ox = pillowRight ? BED_X1 : BED_X0;
  const start = 190 - overHead * 130;
  const d = `M${ox + sx * start} ${MAT_Y + 4} q${sx * 40} -70 ${sx * 120} -62 L${ox + sx * (BED_X1 - BED_X0 - 10)} ${MAT_Y - 30} q${sx * 12} 0 ${sx * 12} 14 L${ox + sx * (BED_X1 - BED_X0 + 2)} ${MAT_Y + 60} L${ox + sx * (start - 16)} ${MAT_Y + 60} Z`;
  return (
    <g>
      <path d={d} fill={pal.blanket} />
      <path d={d} fill="url(#blanketShade)" opacity={0.7} />
      <path d={`M${ox + sx * (start + 60)} ${MAT_Y - 50} q${sx * 60} 50 ${sx * 160} 30`} stroke="#000" strokeOpacity={0.18} strokeWidth={6} fill="none" />
    </g>
  );
};

const Nightstand: React.FC<{ x: number; children?: React.ReactNode }> = ({ x, children }) => (
  <g>
    <rect x={x - 55} y={MAT_Y - 10} width={110} height={16} rx={4} fill="#1a0f08" />
    <rect x={x - 42} y={MAT_Y + 6} width={14} height={FLOOR - MAT_Y - 6} fill="#1a0f08" />
    <rect x={x + 28} y={MAT_Y + 6} width={14} height={FLOOR - MAT_Y - 6} fill="#1a0f08" />
    {children}
  </g>
);

const CandleLight: React.FC<{ x: number; y: number; flame: number }> = ({ x, y, flame }) =>
  flame > 0 ? (
    <g>
      <Light x={x} y={y - 60} rx={520 * flame} ry={620 * flame} color={OLD.light} op={0.5 * flame} big />
      <Light x={x} y={y - 60} rx={170 * flame} ry={200 * flame} color={OLD.glow} op={0.55 * flame} />
    </g>
  ) : null;

const Candle: React.FC<{ x: number; y: number; flame: number; f: number }> = ({ x, y, flame, f }) => {
  const flick = 1 + Math.sin(f * 0.9) * 0.08 + Math.sin(f * 2.3) * 0.05;
  return (
    <g>
      <rect x={x - 22} y={y - 4} width={44} height={14} rx={4} fill="#3a2415" />
      <rect x={x - 10} y={y - 62} width={20} height={62} rx={3} fill="#f3e6c8" />
      <line x1={x} y1={y - 72} x2={x} y2={y - 62} stroke="#222" strokeWidth={3} />
      {flame > 0 && (
        <g transform={`translate(${x} ${y - 72}) scale(${flick * flame} ${flick * flame})`} opacity={Math.min(1, flame * 2)}>
          <path d="M0 -42 C 14 -26, 14 -10, 0 2 C -14 -10, -14 -26, 0 -42 Z" fill="#ffd27a" />
          <path d="M0 -26 C 7 -18, 7 -8, 0 0 C -7 -8, -7 -18, 0 -26 Z" fill="#fff6d0" />
        </g>
      )}
      {flame <= 0 && f % 2 === 0 && <path d={`M${x} ${y - 76} q 8 -30 -4 -60`} stroke="#aaa" strokeWidth={3} fill="none" opacity={0.4} />}
    </g>
  );
};

const Phone: React.FC<{ x: number; y: number; rot: number; on: number; scroll?: number; glow: string }> = ({ x, y, rot, on, scroll, glow }) => (
  <g transform={`translate(${x} ${y}) rotate(${rot})`}>
    <rect x={-34} y={-66} width={68} height={132} rx={12} fill="#0b0b10" stroke="#2a2a33" strokeWidth={3} />
    {on > 0 && (
      <g opacity={on}>
        <rect x={-28} y={-58} width={56} height={116} rx={6} fill={glow} opacity={0.9} />
        {scroll !== undefined && (
          <g clipPath="url(#phoneClip)">
            {Array.from({ length: 8 }, (_, i) => {
              const yy = ((i * 42 - scroll) % 336 + 336) % 336 - 100;
              return <rect key={i} x={-20} y={yy} width={40} height={26} rx={4} fill="#1a2a44" opacity={0.7} />;
            })}
          </g>
        )}
      </g>
    )}
  </g>
);

const Rooster: React.FC<{ x: number; y: number; s: number; crow: number; flip?: boolean; crown?: number; f: number }> = ({ x, y, s, crow, flip, crown = 0, f }) => {
  const bob = Math.sin(f * 0.5) * 3;
  const headY = -74 - crow * 26 + bob;
  return (
    <g transform={`translate(${x} ${y}) scale(${flip ? -s : s} ${s})`}>
      <ellipse cx={0} cy={6} rx={34} ry={10} fill="#000" opacity={0.35} filter="url(#shadow)" />
      {/* legs */}
      <g stroke="#e9a23b" strokeWidth={5} strokeLinecap="round" fill="none">
        <path d="M-8 -26 L-10 0 M-18 0 L-2 0" />
        <path d="M10 -26 L12 0 M4 0 L20 0" />
      </g>
      {/* tail */}
      <path d="M-30 -50 q-50 -40 -40 -90 q10 40 30 60 q-30 -30 -10 -80 q15 40 30 70 Z" fill="#2d6b4a" />
      <path d="M-32 -46 q-30 -30 -20 -70 q10 30 26 50 Z" fill="#8a2a2a" />
      {/* body */}
      <ellipse cx={0} cy={-48} rx={44} ry={30} fill="#5a2d1a" />
      <ellipse cx={-6} cy={-54} rx={30} ry={18} fill="#8a4a2a" opacity={0.7} />
      {/* neck + head */}
      <path d={`M22 -62 Q30 ${headY + 20} 34 ${headY}`} stroke="#c0552a" strokeWidth={18} strokeLinecap="round" fill="none" />
      <g transform={`translate(34 ${headY}) rotate(${-crow * 28})`}>
        <circle r={16} fill="#c0552a" />
        <path d="M-6 -16 q4 -14 10 -2 q4 -14 10 -2 q2 -10 8 0" fill="#d8322a" />
        <path d={`M14 -2 L34 ${2 + crow * 6} L14 ${6 + crow * 10} Z`} fill="#f2b233" />
        <path d="M10 10 q0 14 -8 10" stroke="#d8322a" strokeWidth={5} fill="none" />
        <circle cx={6} cy={-3} r={3} fill="#111" />
      </g>
      {crown > 0 && (
        <g transform={`translate(34 ${headY - 34}) scale(${crown})`}>
          <path d="M-20 10 L-20 -14 L-9 -2 L0 -18 L9 -2 L20 -14 L20 10 Z" fill="#f4c542" stroke="#8a5a00" strokeWidth={2} />
          <circle cx={0} cy={2} r={3} fill="#d8322a" />
        </g>
      )}
    </g>
  );
};

const Zs: React.FC<{ x: number; y: number; f: number; color?: string }> = ({ x, y, f, color = "#fff" }) => (
  <g fontFamily={SERIF} fontStyle="italic" fill={color}>
    {[0, 1, 2].map((i) => {
      const t = ((f + i * 30) % 90) / 90;
      return <text key={i} x={x + t * 50} y={y - t * 130} fontSize={32 + t * 26} opacity={(1 - t) * 0.9}>z</text>;
    })}
  </g>
);

const ThoughtBubble: React.FC<{ x: number; y: number; grow: number; dots: number }> = ({ x, y, grow, dots }) => (
  <g opacity={grow} transform={`translate(${x} ${y})`}>
    <circle cx={-10} cy={-10} r={9 * grow} fill="#fff8e8" />
    <circle cx={14} cy={-44} r={14 * grow} fill="#fff8e8" />
    <g transform={`scale(${grow})`}>
      <ellipse cx={60} cy={-120} rx={120} ry={70} fill="#fff8e8" />
      <text x={60} y={-104} textAnchor="middle" fontFamily={SERIF} fontSize={54} fill={INK} opacity={dots}>. . .</text>
    </g>
  </g>
);

const Pill: React.FC<{ label: string; f: number }> = ({ label, f }) => {
  const s = interpolate(f, [0, 7, 14], [0.75, 1.08, 1], { extrapolateRight: "clamp", extrapolateLeft: "clamp" });
  const op = interpolate(f, [0, 4], [0.7, 1], { extrapolateRight: "clamp" });
  return (
    <div style={{ position: "absolute", top: 110, width: "100%", display: "flex", justifyContent: "center", opacity: op, transform: `scale(${s})` }}>
      <div style={{ background: "rgba(22,12,6,0.86)", border: "2px solid rgba(255,217,160,0.35)", color: "#ffd9a0", fontFamily: SERIF, fontWeight: 700, fontSize: 72, letterSpacing: 4, padding: "10px 54px", borderRadius: 999, boxShadow: "0 12px 40px rgba(0,0,0,0.45)" }}>
        {label}
      </div>
    </div>
  );
};

const Tag: React.FC<{ x: number; y: number; text: string; grow: number; color?: string; bg?: string; size?: number; strike?: boolean }> = ({ x, y, text, grow, color = "#fff", bg = "rgba(30,18,10,0.9)", size = 34, strike }) => {
  const w = text.length * size * 0.56 + 44;
  return (
    <g transform={`translate(${x} ${y}) scale(${grow})`} opacity={grow}>
      <rect x={-w / 2} y={-size * 0.8} width={w} height={size * 1.6} rx={size * 0.8} fill={bg} />
      <text x={0} y={size * 0.34} textAnchor="middle" fontFamily={SERIF} fontSize={size} fill={color}>{text}</text>
      {strike && <line x1={-w / 2 + 10} y1={0} x2={w / 2 - 10} y2={0} stroke="#ff5a4a" strokeWidth={6} strokeLinecap="round" />}
    </g>
  );
};

/* ---------- shots ---------- */
type ShotProps = { f: number; len: number; frame: number };

// 1760: carries a candle in, blows it out, drops flat asleep. "No thoughts" bubble empties.
const ShotCandle: React.FC<ShotProps> = ({ f, frame }) => {
  const blowF = wAt("candle", 3) - 10, flopF = wAt("candle", 4), zF = wAt("candle", 6), bubF = wAt("candle", 8), noneF = wAt("candle", 10);
  const walkEnd = 64;
  const standX = 560;
  const walkT = seg(f, 0, walkEnd);
  const x = lerp(1120, standX, ease(walkT));
  const swing = f < walkEnd ? Math.sin(f * 0.42) * 55 : 0;
  const walkPose: Pose = { ...CARRY, kneeA: [swing * 0.5, -170], footA: [swing, 0], kneeB: [-swing * 0.5, -170], footB: [-swing, 0] };
  const lieAbs = place(LIE, BED_X0 + 320, MAT_Y);
  let pose: Pose;
  let lying = false;
  if (frame < blowF) pose = place(frame < walkEnd ? walkPose : CARRY, x, FLOOR);
  else if (frame < flopF) pose = place(mix(CARRY, BLOW, seg(frame, blowF, blowF + 8)), standX, FLOOR);
  else {
    const t = seg(frame, flopF, flopF + 14);
    pose = mix(place(BLOW, standX, FLOOR), lieAbs, t);
    pose = lift(pose, -Math.sin(t * Math.PI) * 140);
    lying = t >= 1;
  }
  const flame = frame < blowF + 8 ? 1 : interpolate(frame, [blowF + 8, blowF + 14], [1, 0], { extrapolateRight: "clamp" });
  const candleOnStand = frame >= flopF;
  const candlePos: Pt = candleOnStand ? [920, MAT_Y - 10] : [pose.handA[0], pose.handA[1] + 10];
  const moonOp = interpolate(flame, [0, 1], [0.9, 0.25]);
  const bub = seg(frame, bubF, bubF + 10);
  const dots = 1 - seg(frame, noneF, noneF + 8);
  const expr: Expr = lying ? "sleep" : frame > blowF ? "squint" : "open";
  return (
    <Room pal={OLD}>
      <Window sky="#1a2340" skyTop="#0a0f22" glow="#9fb6e8" glowOp={moonOp * 0.5} moon />
      <CandleLight x={candlePos[0]} y={candlePos[1]} flame={flame} />
      <BedFurniture pal={OLD}>
        {lying && <Blanket pal={OLD} />}
      </BedFurniture>
      <Nightstand x={920} />
      {lying ? (
        <g>
          <Man pose={pose} expr={expr} />
          <Blanket pal={OLD} />
          {frame >= zF && <Zs x={BED_X0 + 120} y={MAT_Y - 80} f={f} color="#ffd9a0" />}
          {frame >= bubF && <ThoughtBubble x={BED_X0 + 40} y={MAT_Y - 90} grow={bub} dots={dots} />}
        </g>
      ) : (
        <Man pose={pose} expr={expr} look={-1} shade={1 - flame} />
      )}
      <Candle x={candlePos[0]} y={candlePos[1]} flame={flame} f={f} />
      {/* overall darkening once the candle is out */}
      <rect width={W} height={H} fill="#05030a" opacity={(1 - flame) * 0.45} />
    </Room>
  );
};

// 2026: lies down, phone comes on and lights the face "like a crime scene": chalk outline + flash.
const ShotPhone: React.FC<ShotProps> = ({ f, frame }) => {
  const onF = wAt("phone", 3), crimeF = wAt("phone", 9);
  const on = seg(frame, onF, onF + 6);
  const lieAbs = place(LIE, BED_X0 + 320, MAT_Y);
  const phoneAbs = place(LIE_PHONE, BED_X0 + 320, MAT_Y);
  const pose = mix(lieAbs, phoneAbs, seg(frame, onF - 12, onF + 4));
  const flash = frame >= crimeF ? interpolate(frame, [crimeF, crimeF + 3, crimeF + 14], [0, 0.85, 0], { extrapolateRight: "clamp" }) : 0;
  const chalk = seg(frame, crimeF, crimeF + 12);
  const expr: Expr = frame < onF ? "sleep" : "wide";
  const px = pose.handA[0] + 10, py = pose.handA[1] - 8;
  return (
    <Room pal={NEW}>
      <Window sky="#0d1630" skyTop="#040710" glow="#5a78b8" glowOp={0.25} city />
      <BedFurniture pal={NEW}>
        <Blanket pal={NEW} />
      </BedFurniture>
      <Nightstand x={920} />
      {on > 0 && (
        <g>
          <Light x={pose.head[0]} y={pose.head[1] + 20} rx={260} ry={200} color={NEW.light} op={0.55 * on} />
          <Light x={pose.head[0]} y={pose.head[1]} rx={620} ry={520} color={NEW.light} op={0.22 * on} big />
          <polygon points={`${px - 30},${py + 40} ${px + 30},${py + 40} ${pose.head[0] + 120},${pose.head[1] + 60} ${pose.head[0] - 120},${pose.head[1] + 60}`} fill={NEW.glow} opacity={0.22 * on} filter="url(#soft)" />
        </g>
      )}
      <Man pose={pose} expr={expr} look={0} skin={on > 0 ? "#dbe6ff" : "#f0d6b4"} shade={1 - on} />
      <Blanket pal={NEW} />
      <Phone x={px} y={py} rot={-78 + Math.sin(f * 0.3) * 2} on={on} glow={NEW.glow} />
      {chalk > 0 && (
        <g opacity={chalk} stroke="#fff" strokeWidth={5} strokeDasharray="18 12" fill="none" strokeLinecap="round">
          <path d={`M${pose.head[0] - 70} ${MAT_Y - 70} q60 -60 130 -10 L${BED_X1 - 20} ${MAT_Y - 36} q20 6 20 30 L${BED_X1 - 10} ${MAT_Y + 50} L${pose.head[0] - 60} ${MAT_Y + 50} q-30 0 -30 -40 Z`} />
        </g>
      )}
      {flash > 0 && <rect width={W} height={H} fill="#dfe8ff" opacity={flash} />}
    </Room>
  );
};

// 1760: dawn, rooster on the sill crows with a red "1" badge; he jolts up. "no unsubscribe button".
const ShotRooster: React.FC<ShotProps> = ({ f, frame }) => {
  const crowF = wAt("rooster", 3), upF = wAt("rooster", 4), unsubF = wAt("rooster", 6);
  const crow = frame >= crowF ? Math.max(0, Math.sin(seg(frame, crowF, crowF + 36) * Math.PI)) : 0;
  const lieAbs = place(LIE, BED_X0 + 320, MAT_Y);
  const sitAbs = place(SIT_UP, BED_X0 + 320, MAT_Y);
  const pose = mix(lieAbs, sitAbs, seg(frame, upF, upF + 8));
  const jolt = frame >= upF && frame < upF + 10 ? Math.sin((frame - upF) * 1.6) * 6 : 0;
  const expr: Expr = frame < upF ? "sleep" : "wide";
  const badge = seg(frame, crowF, crowF + 8);
  const tag = seg(frame, unsubF, unsubF + 10);
  const glow = 0.35 + 0.25 * seg(f, 0, 60);
  return (
    <Room pal={OLD}>
      <Window sky="#f29a4a" skyTop="#5a3a6a" glow="#ffb060" glowOp={glow} />
      <Rooster x={745} y={810} s={1.15} crow={crow} f={f} />
      {badge > 0 && (
        <g transform={`translate(812 ${690 - crow * 26}) scale(${badge})`}>
          <circle r={26} fill="#e8352a" stroke="#fff" strokeWidth={4} />
          <text y={12} textAnchor="middle" fontFamily="Helvetica, Arial, sans-serif" fontWeight={700} fontSize={34} fill="#fff">1</text>
        </g>
      )}
      {tag > 0 && <Tag x={745} y={910} text="unsubscribe" grow={tag} strike />}
      <BedFurniture pal={OLD}>
        <Blanket pal={OLD} />
      </BedFurniture>
      <Nightstand x={920}>
        <Candle x={920} y={MAT_Y - 10} flame={0} f={1} />
      </Nightstand>
      <g transform={`translate(${jolt} 0)`}>
        <Man pose={pose} expr={expr} look={frame >= upF ? 1 : 0} />
      </g>
      <Blanket pal={OLD} />
      {frame < crowF && <Zs x={BED_X0 + 120} y={MAT_Y - 80} f={f} color="#ffd9a0" />}
      {crow > 0 && (
        <g opacity={crow} fontFamily={SERIF} fontStyle="italic" fontSize={44} fill="#ffd9a0">
          <text x={860} y={620 - crow * 30}>!</text>
          <text x={880} y={580 - crow * 40} fontSize={34}>!</text>
        </g>
      )}
    </Room>
  );
};

// 2026: 2am, "one more video", the thumb scrolls, the clock sprints.
const ShotScroll: React.FC<ShotProps> = ({ f, frame }) => {
  const startF = wAt("scroll", 3), endF = wAt("scroll", 10);
  const pose = place(LIE_PHONE, BED_X0 + 320, MAT_Y);
  const mins = Math.round(interpolate(frame, [startF, endF], [0, 47], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }));
  const speed = 1 + seg(frame, startF, endF) * 5;
  const scroll = f * 6 * speed;
  const thumb = Math.sin(f * 0.6 * speed) * 10;
  const px = pose.handA[0] + 10, py = pose.handA[1] - 8;
  const clock = `2:${String(mins).padStart(2, "0")} AM`;
  const pop = mins === 47 ? 1 + 0.2 * Math.max(0, 1 - (frame - endF) / 10) : 1;
  return (
    <Room pal={NEW}>
      <Window sky="#0d1630" skyTop="#040710" glow="#5a78b8" glowOp={0.2} city />
      <BedFurniture pal={NEW}>
        <Blanket pal={NEW} />
      </BedFurniture>
      <Nightstand x={920} />
      <Light x={pose.head[0]} y={pose.head[1] + 20} rx={260} ry={200} color={NEW.light} op={0.5 + Math.sin(f * 0.7) * 0.06} />
      <Light x={pose.head[0]} y={pose.head[1]} rx={620} ry={520} color={NEW.light} op={0.2} big />
      <Man pose={{ ...pose, handB: [pose.handB[0] + thumb * 0.3, pose.handB[1] + thumb] }} expr={mins > 30 ? "squint" : "wide"} skin="#dbe6ff" />
      {/* eye bags */}
      {mins > 20 && <g stroke="#5a6a8a" strokeWidth={4} fill="none" opacity={seg(mins, 20, 40)}>
        <path d={`M${pose.head[0] - 26} ${pose.head[1] + 16} q11 8 22 0`} />
        <path d={`M${pose.head[0] + 4} ${pose.head[1] + 16} q11 8 22 0`} />
      </g>}
      <Blanket pal={NEW} />
      <Phone x={px} y={py} rot={-78} on={1} scroll={scroll} glow={NEW.glow} />
      {/* thumb */}
      <line x1={pose.handB[0] + 10} y1={pose.handB[1] + thumb} x2={pose.handB[0] + 26} y2={pose.handB[1] - 26 + thumb} stroke={INK} strokeWidth={10} strokeLinecap="round" />
      {/* clock on the wall */}
      <g transform={`translate(300 420) scale(${pop})`}>
        <text textAnchor="middle" fontFamily="Helvetica Neue, Helvetica, Arial, sans-serif" fontWeight={300} fontSize={96} fill={mins >= 47 ? "#ff8a7a" : NEW.glow} opacity={0.9} filter="url(#textGlow)">{clock}</text>
      </g>
      {Array.from({ length: 3 }, (_, i) => {
        const t0 = startF + i * 22;
        const t = (frame - t0) / 26;
        if (t < 0 || t > 1) return null;
        return <Tag key={i} x={px + 90} y={py - 60 - t * 110} text={["new video", "liked", "for you"][i]} grow={Math.sin(t * Math.PI)} bg="rgba(40,60,110,0.9)" color="#dfe8ff" size={32} />;
      })}
    </Room>
  );
};

// 1760: sunrise, a big stretch, birds; "Disgusting" lands a halo on him.
const ShotSun: React.FC<ShotProps> = ({ f, frame }) => {
  const disgF = wAt("sun", 6), stretchF = wAt("sun", 4);
  const t = seg(frame, stretchF - 6, stretchF + 24);
  const breath = Math.sin(f * 0.18) * 6;
  const pose = lift(place(mix(STRETCH_LOW, STRETCH_HIGH, t), 560, FLOOR), breath * t);
  const halo = seg(frame, disgF, disgF + 10);
  const expr: Expr = frame >= disgF - 6 ? "happy" : "open";
  return (
    <Room pal={OLD}>
      <Window sky="#ffd27a" skyTop="#8ec5ff" glow="#ffe28a" glowOp={0.75} sun={f * 0.01} />
      {/* birds */}
      {[0, 1, 2].map((i) => {
        const bx = 640 + ((f * (3 + i) + i * 90) % 300);
        const by = 500 + i * 40 + Math.sin(f * 0.3 + i) * 10;
        const flap = Math.sin(f * 0.5 + i) * 6;
        return <path key={i} d={`M${bx - 14} ${by + flap} L${bx} ${by} L${bx + 14} ${by + flap}`} stroke="#3a2415" strokeWidth={4} fill="none" />;
      })}
      <BedFurniture pal={OLD}>
        <Blanket pal={OLD} />
      </BedFurniture>
      <Nightstand x={920}>
        <Candle x={920} y={MAT_Y - 10} flame={0} f={1} />
      </Nightstand>
      <Light x={560} y={900} rx={320} ry={420} color="#ffe28a" op={0.25} big />
      <Man pose={pose} expr={expr} />
      {halo > 0 && (
        <g opacity={halo}>
          <ellipse cx={pose.head[0]} cy={pose.head[1] - 78 - (1 - halo) * 30} rx={62} ry={14} fill="none" stroke="#fff1b0" strokeWidth={8} filter="url(#textGlow)" />
          {[0, 1, 2, 3].map((i) => {
            const a = f * 0.08 + i * 1.57;
            const sx = pose.head[0] + Math.cos(a) * 120, sy = pose.head[1] - 20 + Math.sin(a) * 90;
            return <path key={i} d={`M${sx} ${sy - 14} L${sx + 4} ${sy - 4} L${sx + 14} ${sy} L${sx + 4} ${sy + 4} L${sx} ${sy + 14} L${sx - 4} ${sy + 4} L${sx - 14} ${sy} L${sx - 4} ${sy - 4} Z`} fill="#fff6d0" opacity={0.9} />;
          })}
        </g>
      )}
    </Room>
  );
};

// 2026: alarm, nine snoozes with a counter, then the rooster walks in wearing a crown.
const ShotAlarm: React.FC<ShotProps> = ({ f, frame }) => {
  const snoozeFs = [wAt("alarm", 1), wAt("alarm", 2), wAt("alarm", 3)];
  const nineF = wAt("alarm", 4), laterF = wAt("alarm", 6);
  const crownF = wAt("punch", 7);
  const ox = BED_X1 - 320;
  const lieAbs = place(LIE, ox, MAT_Y, -1);
  const reachAbs = place(REACH, ox, MAT_Y, -1);
  const hideAbs = place(HIDE, ox, MAT_Y, -1);
  // count snoozes
  let count = 0;
  snoozeFs.forEach((s) => { if (frame >= s) count += 1; });
  if (frame >= nineF) count = Math.min(9, 3 + Math.floor((frame - nineF) / 4));
  // slap: 3 explicit slaps, then rapid ones during "nine snoozes"
  let slap = 0;
  snoozeFs.forEach((s) => { if (frame >= s - 6 && frame < s + 10) slap = Math.sin(seg(frame, s - 6, s + 10) * Math.PI); });
  if (frame >= nineF && frame < nineF + 24) slap = Math.abs(Math.sin((frame - nineF) * 0.8));
  const hide = seg(frame, crownF - 6, crownF + 10);
  let pose = mix(lieAbs, reachAbs, slap);
  pose = mix(pose, hideAbs, hide);
  const ringing = frame < laterF && !(count >= 9 && frame > nineF + 24);
  const pulse = ringing ? 0.5 + 0.5 * Math.abs(Math.sin(f * 0.6)) : 0;
  const roosterX = interpolate(frame, [T.punch, T.punch + 36], [1240, 885], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const walking = frame >= T.punch && frame < T.punch + 36;
  const crown = seg(frame, crownF, crownF + 8);
  const expr: Expr = frame < snoozeFs[0] - 6 ? "sleep" : frame >= crownF - 6 ? "squint" : "squint";
  const look = frame >= T.punch ? 1 : 0;
  return (
    <Room pal={GREY}>
      <Window sky="#aab6c8" skyTop="#7f8da3" glow="#c9d3e0" glowOp={0.7} city />
      <BedFurniture pal={GREY} pillowRight>
        <Blanket pal={GREY} pillowRight />
      </BedFurniture>
      <Nightstand x={920} />
      {pulse > 0 && <Light x={920} y={MAT_Y - 30} rx={200} ry={160} color="#ff6a5a" op={0.45 * pulse} />}
      <Man pose={pose} expr={expr} look={look} />
      <Blanket pal={GREY} pillowRight overHead={hide} />
      <Phone x={920} y={MAT_Y - 24} rot={90} on={ringing ? 1 : 0.25} glow={ringing ? "#ff8a7a" : "#2a3140"} />
      {ringing && (
        <g stroke="#ff8a7a" strokeWidth={5} fill="none" opacity={pulse} strokeLinecap="round">
          <path d="M860 1010 q-20 -30 0 -60" />
          <path d="M980 1010 q20 -30 0 -60" />
        </g>
      )}
      {/* counter on the wall */}
      {count > 0 && (
        <g transform={`translate(300 440) scale(${1 + 0.18 * (frame >= nineF ? Math.max(0, 1 - ((frame - nineF) % 4) / 4) : 0)})`}>
          <text textAnchor="middle" fontFamily={SERIF} fontStyle="italic" fontSize={48} fill="#dfe6f0" opacity={0.85}>snoozes</text>
          <text y={120} textAnchor="middle" fontFamily="Helvetica Neue, Helvetica, Arial, sans-serif" fontWeight={300} fontSize={150} fill={count >= 9 ? "#ff8a7a" : "#dfe6f0"} filter="url(#textGlow)">{count}</text>
        </g>
      )}
      {frame >= T.punch && (
        <Rooster x={roosterX} y={FLOOR} s={1.45} crow={frame >= crownF ? 0.6 : 0} flip f={f} crown={crown} />
      )}
      {walking && [0, 1].map((i) => <ellipse key={i} cx={roosterX + 60 + i * 50} cy={FLOOR + 2} rx={22} ry={5} fill="#000" opacity={0.2} />)}
    </Room>
  );
};

const SHOT_COMPONENTS: React.FC<ShotProps>[] = [ShotCandle, ShotPhone, ShotRooster, ShotScroll, ShotSun, ShotAlarm];
const YEARS = ["1760", "2026", "1760", "2026", "1760", "2026"];

/* ---------- composition ---------- */
export const Reel: React.FC = () => {
  const frame = useCurrentFrame();
  const { width, height } = useVideoConfig();
  const duck = useDuck(VO, 0.45);
  let idx = 0;
  for (let i = 0; i < 6; i++) if (frame >= SHOTS[i]) idx = i;
  const start = SHOTS[idx], end = SHOTS[idx + 1];
  const f = frame - start, len = end - start;
  const Shot = SHOT_COMPONENTS[idx];
  const push = 1 + 0.07 * (f / len);
  const drift = Math.sin(frame * 0.02) * 6;
  // short dip to dark at the tail of each shot; the next shot opens on a clean hard cut
  const fade = idx === 5 ? 0 : interpolate(f, [len - 5, len - 1], [0, 0.7], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const sx = SHOTS;
  return (
    <AbsoluteFill style={{ background: "#05030a" }}>
      <svg width={width} height={height} viewBox={`0 0 ${W} ${H}`} style={{ position: "absolute", top: 0, left: 0 }}>
        <defs>
          <filter id="soft" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="40" /></filter>
          <filter id="softer" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="110" /></filter>
          <filter id="shadow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="12" /></filter>
          <filter id="textGlow" x="-50%" y="-50%" width="200%" height="200%">
            <feGaussianBlur stdDeviation="10" result="b" />
            <feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge>
          </filter>
          <filter id="grain" x="0" y="0" width="100%" height="100%">
            <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed={frame % 97} stitchTiles="stitch" />
            <feColorMatrix type="saturate" values="0" />
          </filter>
          <linearGradient id="wallGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={idx % 2 === 0 ? (idx === 4 ? "#6a4a2a" : OLD.wallDark) : idx === 5 ? GREY.wall : NEW.wallDark} />
            <stop offset="55%" stopColor={idx % 2 === 0 ? (idx === 4 ? "#8a5f36" : OLD.wall) : idx === 5 ? GREY.wall : NEW.wall} />
            <stop offset="100%" stopColor={idx % 2 === 0 ? (idx === 4 ? "#5a3a20" : OLD.wallDark) : idx === 5 ? GREY.wallDark : NEW.wallDark} />
          </linearGradient>
          <linearGradient id="floorSheen" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#fff" stopOpacity="0.08" />
            <stop offset="100%" stopColor="#fff" stopOpacity="0" />
          </linearGradient>
          <linearGradient id="matShade" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#fff" stopOpacity="0.18" />
            <stop offset="100%" stopColor="#000" stopOpacity="0.45" />
          </linearGradient>
          <linearGradient id="blanketShade" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#fff" stopOpacity="0.16" />
            <stop offset="100%" stopColor="#000" stopOpacity="0.45" />
          </linearGradient>
          <radialGradient id="headShade" cx="38%" cy="32%" r="75%">
            <stop offset="0%" stopColor="#fff" stopOpacity="0.35" />
            <stop offset="60%" stopColor="#000" stopOpacity="0" />
            <stop offset="100%" stopColor="#000" stopOpacity="0.4" />
          </radialGradient>
          <clipPath id="phoneClip"><rect x={-28} y={-58} width={56} height={116} rx={6} /></clipPath>
        </defs>
        <g transform={`translate(${W / 2 + drift} ${H / 2}) scale(${push}) translate(${-W / 2} ${-H / 2})`}>
          <Shot f={f} len={len} frame={frame} />
        </g>
        {/* vignette */}
        <radialGradient id="vig" cx="50%" cy="48%" r="68%">
          <stop offset="55%" stopColor="#000" stopOpacity="0" />
          <stop offset="100%" stopColor="#000" stopOpacity="0.75" />
        </radialGradient>
        <rect width={W} height={H} fill="url(#vig)" />
        {/* film grain */}
        <rect width={W} height={H} filter="url(#grain)" opacity={0.075} />
        {/* cut fade */}
        <rect width={W} height={H} fill="#05030a" opacity={fade} />
      </svg>

      <Pill label={YEARS[idx]} f={f} />

      <Captions vo={VO} top={1400} fontFamily={SERIF} fontStyle="italic" fontWeight={400} fontSize={42} color="rgba(255,255,255,0.95)" highlight="#ffd9a0" mode="word" maxWidth={880} lineHeight={1.3} textShadow="0 3px 18px rgba(0,0,0,0.8)" keyWords={["rooster", "undefeated"]} />

      {/* ---------- sound ---------- */}
      <Voiceover slug={SLUG} />
      <MusicBed src="audio/bed.wav" volume={0.16 * duck} />
      <Sfx src="audio/steps.wav" at={2} volume={0.45} />
      <Sfx src={`audio/${SLUG}/blow.wav`} at={wAt("candle", 3) - 2} volume={0.8} />
      <Sfx src="audio/hit.wav" at={wAt("candle", 4) + 8} volume={0.35} />
      <Sfx src="audio/snore.wav" at={wAt("candle", 6)} volume={0.6} />
      <Sfx src="audio/lamp-click.wav" at={wAt("phone", 3)} volume={0.8} />
      <Sfx src="audio/hit.wav" at={wAt("phone", 9)} volume={0.4} />
      <Sfx src="audio/snore.wav" at={sx[2]} volume={0.4} durationInFrames={wAt("rooster", 3) - sx[2]} />
      <Sfx src={`audio/${SLUG}/rooster.wav`} at={wAt("rooster", 3)} volume={0.5} />
      {[0, 1, 2].map((i) => <Sfx key={i} src="audio/ding.wav" at={wAt("scroll", 3) + i * 22} volume={0.35} />)}
      <Sfx src="audio/ding.wav" at={wAt("sun", 6)} volume={0.5} playbackRate={1.3} />
      <Sfx src={`audio/${SLUG}/alarm.wav`} at={sx[5]} volume={0.28} />
      {[1, 2, 3].map((i) => <Sfx key={i} src={`audio/${SLUG}/buzz.wav`} at={wAt("alarm", i) + 2} volume={0.3} />)}
      {[0, 1, 2, 3, 4, 5].map((i) => <Sfx key={i} src={`audio/${SLUG}/alarm.wav`} at={wAt("alarm", 4) + i * 4} volume={0.18} durationInFrames={4} />)}
      <Sfx src="audio/sigh.wav" at={wAt("alarm", 6)} volume={0.7} />
      <Sfx src="audio/steps.wav" at={T.punch} volume={0.4} playbackRate={1.4} />
      <Sfx src={`audio/${SLUG}/rooster.wav`} at={wAt("punch", 7)} volume={0.5} />
      <Sfx src="audio/ding.wav" at={wAt("punch", 7) + 6} volume={0.5} />
    </AbsoluteFill>
  );
};
