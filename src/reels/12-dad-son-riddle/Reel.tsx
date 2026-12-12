import React from "react";
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import vo from "./vo.json";
import type { VO } from "../../lib/vo";
import { at, lineFrames, voDuration } from "../../lib/vo";
import { Captions } from "../../lib/Captions";
import { Bed, Sfx, Voiceover, useDuck } from "../../lib/Sound";

/* ---------- timeline ---------- */
const FPS = 30;
const VO = vo as VO;
export const DURATION = voDuration(VO, FPS, 1.2);
const SLUG = "03-cartoon-comedy";
const F = {
  hook: at(VO, "hook", FPS),
  drawer: at(VO, "drawer", FPS),
  brick: at(VO, "brick", FPS),
  drop: at(VO, "drop", FPS),
  fine: at(VO, "fine", FPS),
  sneeze: at(VO, "sneeze", FPS),
  price: at(VO, "price", FPS),
  mom: at(VO, "mom", FPS),
};
/** frame a given word of a line starts */
const wordAt = (id: string, word: string) => {
  const l = lineFrames(VO, id, FPS).line;
  const w = l.words.find((x) => x.w.toLowerCase().startsWith(word.toLowerCase()));
  return Math.round((w ? w.start : l.start) * FPS);
};
const SPEAKER: Record<string, "son" | "dad" | "none"> = {
  hook: "son", drawer: "dad", brick: "dad", drop: "dad", fine: "dad", sneeze: "son", price: "dad", mom: "none",
};

/* ---------- look ---------- */
const FLOOR_Y = 1480;
const INK = "#2b1d1a";
const SKIN = "#f8caa2";
const FONT = "'Avenir Next', 'Helvetica Neue', Helvetica, Arial, sans-serif";
const SON_X = 300;
const DAD_X = 770;
const BRICK_LAND_X = 440; // where the brick lands on the floor

const clamp01 = (t: number) => Math.max(0, Math.min(1, t));
const seg = (f: number, a: number, b: number) => clamp01((f - a) / (b - a));
const ease = (t: number) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const pop = (frame: number, start: number) => (frame < start ? 0 : spring({ frame: frame - start, fps: FPS, config: { damping: 9, stiffness: 180, mass: 0.6 } }));

/* ---------- puppet ---------- */
type Eyes = "normal" | "wide" | "closed" | "squint" | "happy";
type Brows = "normal" | "up" | "angry" | "sad" | "one";
type Mouth = "closed" | "open" | "smile" | "o" | "frown" | "grin" | "big";
type Arm = { a1: number; a2: number }; // degrees: shoulder from straight-down toward the front; elbow bend
type Item = "none" | "newphone" | "crackedphone" | "brick";
type Puppet = {
  eyes: Eyes; brows: Brows; mouth: Mouth;
  front: Arm; back: Arm; // front arm = the one nearer the camera / toward facing dir
  frontItem?: Item; backItem?: Item;
  headTilt: number; // degrees, + = nod forward
  look: number; // -1..1 pupil offset toward facing dir
  shake: number; // px
  bob: number;
};

const armPoints = (sx: number, sy: number, arm: Arm, L1 = 112, L2 = 100) => {
  const r1 = (arm.a1 * Math.PI) / 180;
  const r2 = ((arm.a1 + arm.a2) * Math.PI) / 180;
  const ex = sx + L1 * Math.sin(r1), ey = sy + L1 * Math.cos(r1);
  const hx = ex + L2 * Math.sin(r2), hy = ey + L2 * Math.cos(r2);
  return { ex, ey, hx, hy };
};

const PhoneItem: React.FC<{ item: Item; facing: number; frame: number }> = ({ item, facing, frame }) => {
  if (item === "none") return null;
  // items are drawn un-mirrored so text/cracks read the same both ways
  const inner = item === "brick" ? (
    <g>
      <rect x={-34} y={-78} width={68} height={130} rx={10} fill="#9aa3ad" stroke={INK} strokeWidth={6} />
      <rect x={-22} y={-62} width={44} height={40} rx={4} fill="#b8e986" stroke={INK} strokeWidth={4} />
      <text x={0} y={-33} textAnchor="middle" fontFamily={FONT} fontWeight={800} fontSize={20} fill={INK}>11%</text>
      {[0, 1, 2].map((r) => [0, 1, 2].map((c) => (
        <rect key={`${r}${c}`} x={-24 + c * 16} y={-10 + r * 16} width={12} height={10} rx={2} fill="#dfe6ee" stroke={INK} strokeWidth={2} />
      )))}
      <line x1={22} y1={-78} x2={22} y2={-125} stroke={INK} strokeWidth={8} strokeLinecap="round" />
    </g>
  ) : (
    <g>
      <rect x={-28} y={-62} width={56} height={116} rx={10} fill="#1a1a22" stroke={INK} strokeWidth={6} />
      <rect x={-21} y={-52} width={42} height={96} rx={5} fill={item === "crackedphone" ? "#6b7fb3" : "#7fc8ff"} />
      <rect x={-8} y={-48} width={16} height={4} rx={2} fill="#1a1a22" />
      {item === "crackedphone" && (
        <g stroke="#fff" strokeWidth={3.5} fill="none" strokeLinecap="round" strokeLinejoin="round">
          <polyline points="-6,-40 2,-14 -10,4 6,20 -2,40" />
          <polyline points="2,-14 18,-24" /><polyline points="-10,4 -20,-4" /><polyline points="6,20 20,28" /><polyline points="-10,4 -18,24" />
          <polyline points="2,-14 14,2" />
        </g>
      )}
    </g>
  );
  return <g transform={`scale(${facing} 1) rotate(${item === "brick" ? -8 : 10 + Math.sin(frame * 0.1) * 2})`}>{inner}</g>;
};

type Costume = { who: "dad" | "son"; shirt: string; shirt2: string; pants: string; shoes: string; hair: string };
const DAD: Costume = { who: "dad", shirt: "#e8734f", shirt2: "#f5a37f", pants: "#9c7a53", shoes: "#4b3a2f", hair: "#5a4034" };
const SON: Costume = { who: "son", shirt: "#4f7ee8", shirt2: "#89aaf4", pants: "#3f4a66", shoes: "#f1f1f1", hair: "#2b1d1a" };

const Character: React.FC<{ c: Costume; p: Puppet; x: number; facing: number; scale: number; frame: number }> = ({ c, p, x, facing, scale, frame }) => {
  const wide = c.who === "dad";
  const torsoW = wide ? 190 : 130;
  const torsoTop = wide ? -520 : -560;
  const legTop = -260;
  const shoulderY = torsoTop + 40;
  const neckY = torsoTop - 15;
  const headR = wide ? 88 : 80;
  const headCY = neckY - headR + 10;
  const tilt = p.headTilt;
  const front = armPoints(45, shoulderY, p.front);
  const back = armPoints(-45, shoulderY, p.back);
  const look = p.look * 9;

  const eyeY = headCY - 12;
  const mouthY = headCY + 48;
  const eye = (ex: number, key: string) => {
    switch (p.eyes) {
      case "closed": return <path key={key} d={`M${ex - 16} ${eyeY + 4} q16 12 32 0`} stroke={INK} strokeWidth={6} fill="none" strokeLinecap="round" />;
      case "happy": return <path key={key} d={`M${ex - 16} ${eyeY + 6} q16 -16 32 0`} stroke={INK} strokeWidth={6} fill="none" strokeLinecap="round" />;
      case "squint": return <g key={key}><ellipse cx={ex} cy={eyeY} rx={17} ry={9} fill="#fff" stroke={INK} strokeWidth={5} /><circle cx={ex + look} cy={eyeY} r={6} fill={INK} /></g>;
      case "wide": return <g key={key}><ellipse cx={ex} cy={eyeY - 6} rx={26} ry={30} fill="#fff" stroke={INK} strokeWidth={5} /><circle cx={ex + look} cy={eyeY - 4} r={7} fill={INK} /></g>;
      default: return <g key={key}><ellipse cx={ex} cy={eyeY} rx={17} ry={20} fill="#fff" stroke={INK} strokeWidth={5} /><circle cx={ex + look} cy={eyeY + 2} r={8} fill={INK} /></g>;
    }
  };
  const brow = (ex: number, inner: boolean, key: string) => {
    let dy = -36, rot = 0;
    if (p.brows === "up") dy = -48;
    if (p.brows === "angry") rot = inner ? -18 : 18, dy = -30;
    if (p.brows === "sad") rot = inner ? 16 : -16, dy = -44;
    if (p.brows === "one") dy = inner ? -36 : -52;
    return <line key={key} x1={ex - 18} y1={eyeY + dy} x2={ex + 18} y2={eyeY + dy} stroke={INK} strokeWidth={8} strokeLinecap="round" transform={`rotate(${rot} ${ex} ${eyeY + dy})`} />;
  };
  const mouth = () => {
    const mx = 22;
    switch (p.mouth) {
      case "open": return <ellipse cx={mx} cy={mouthY + 6} rx={16} ry={20} fill="#5a1b22" stroke={INK} strokeWidth={5} />;
      case "big": return <g><ellipse cx={mx} cy={mouthY + 14} rx={30} ry={34} fill="#5a1b22" stroke={INK} strokeWidth={5} /><ellipse cx={mx} cy={mouthY + 34} rx={16} ry={10} fill="#e86a7a" /></g>;
      case "o": return <circle cx={mx} cy={mouthY + 6} r={13} fill="#5a1b22" stroke={INK} strokeWidth={5} />;
      case "smile": return <path d={`M${mx - 26} ${mouthY} q26 26 52 0`} stroke={INK} strokeWidth={6} fill="none" strokeLinecap="round" />;
      case "grin": return <path d={`M${mx - 30} ${mouthY - 4} q30 40 60 0 z`} stroke={INK} strokeWidth={5} fill="#fff" strokeLinejoin="round" />;
      case "frown": return <path d={`M${mx - 22} ${mouthY + 12} q22 -22 44 0`} stroke={INK} strokeWidth={6} fill="none" strokeLinecap="round" />;
      default: return <line x1={mx - 20} y1={mouthY + 4} x2={mx + 20} y2={mouthY + 4} stroke={INK} strokeWidth={6} strokeLinecap="round" />;
    }
  };

  const armEl = (pts: ReturnType<typeof armPoints>, sx: number, item: Item | undefined) => (
    <g>
      <polyline points={`${sx},${shoulderY} ${pts.ex},${pts.ey} ${pts.hx},${pts.hy}`} stroke={INK} strokeWidth={42} fill="none" strokeLinecap="round" strokeLinejoin="round" />
      <line x1={sx} y1={shoulderY} x2={pts.ex} y2={pts.ey} stroke={c.shirt} strokeWidth={30} strokeLinecap="round" />
      <line x1={pts.ex} y1={pts.ey} x2={pts.hx} y2={pts.hy} stroke={SKIN} strokeWidth={30} strokeLinecap="round" />
      <circle cx={pts.hx} cy={pts.hy} r={22} fill={SKIN} stroke={INK} strokeWidth={6} />
      {item && item !== "none" && <g transform={`translate(${pts.hx} ${pts.hy})`}><PhoneItem item={item} facing={facing} frame={frame} /></g>}
    </g>
  );

  return (
    <g transform={`translate(${x + p.shake} ${FLOOR_Y + p.bob}) scale(${facing * scale} ${scale})`}>
      {/* back arm */}
      {armEl(back, -45, p.backItem)}
      {/* legs */}
      {[-42, 14].map((lx, i) => (
        <g key={i}>
          <rect x={lx - 4} y={legTop} width={40} height={-legTop + 4} rx={12} fill={c.pants} stroke={INK} strokeWidth={6} />
          <path d={`M${lx - 14} -8 h58 a14 14 0 0 1 14 14 v2 h-82 v-2 a14 14 0 0 1 10 -14z`} fill={c.shoes} stroke={INK} strokeWidth={6} strokeLinejoin="round" />
        </g>
      ))}
      {/* torso */}
      <rect x={-torsoW / 2} y={torsoTop} width={torsoW} height={-torsoTop + legTop + 30} rx={wide ? 60 : 34} fill={c.shirt} stroke={INK} strokeWidth={7} />
      {wide ? (
        <g stroke={c.shirt2} strokeWidth={14}>
          {[0, 1, 2].map((i) => <line key={i} x1={-torsoW / 2 + 12} y1={torsoTop + 70 + i * 60} x2={torsoW / 2 - 12} y2={torsoTop + 70 + i * 60} />)}
        </g>
      ) : (
        <g>
          <path d={`M-40 ${torsoTop + 10} q40 50 80 0`} stroke={c.shirt2} strokeWidth={10} fill="none" />
          <rect x={-30} y={legTop - 90} width={60} height={60} rx={10} fill={c.shirt2} stroke={INK} strokeWidth={4} />
          <line x1={-36} y1={torsoTop + 20} x2={-36} y2={torsoTop + 70} stroke={INK} strokeWidth={5} strokeLinecap="round" />
          <line x1={36} y1={torsoTop + 20} x2={36} y2={torsoTop + 70} stroke={INK} strokeWidth={5} strokeLinecap="round" />
        </g>
      )}
      {/* neck */}
      <rect x={-18} y={neckY - 20} width={36} height={40} fill={SKIN} stroke={INK} strokeWidth={6} />
      {/* head (rotates about the neck) */}
      <g transform={`rotate(${tilt} 0 ${neckY})`}>
        {c.who === "son" ? (
          <path d={`M${-headR - 4} ${headCY - 10} L${-headR - 14} ${headCY - 70} L${-headR + 30} ${headCY - 72} L${-headR + 40} ${headCY - 122} L${-headR + 70} ${headCY - 78} L${0} ${headCY - 130} L${30} ${headCY - 86} L${headR - 20} ${headCY - 116} L${headR - 24} ${headCY - 62} L${headR + 6} ${headCY - 20} z`} fill={c.hair} stroke={INK} strokeWidth={6} strokeLinejoin="round" />
        ) : null}
        <circle cx={0} cy={headCY} r={headR} fill={SKIN} stroke={INK} strokeWidth={7} />
        {c.who === "dad" ? (
          <g>
            <path d={`M${-headR + 2} ${headCY - 10} q-6 -60 30 -72 q-18 30 -8 70z`} fill={c.hair} stroke={INK} strokeWidth={5} strokeLinejoin="round" />
            <path d={`M${headR - 2} ${headCY - 10} q6 -60 -30 -72 q18 30 8 70z`} fill={c.hair} stroke={INK} strokeWidth={5} strokeLinejoin="round" />
            <path d={`M-30 ${headCY - headR + 6} q30 -14 60 0`} stroke={INK} strokeWidth={5} fill="none" strokeLinecap="round" />
            {/* ear */}
            <circle cx={-headR + 2} cy={headCY + 8} r={16} fill={SKIN} stroke={INK} strokeWidth={5} />
          </g>
        ) : (
          <circle cx={-headR + 2} cy={headCY + 6} r={15} fill={SKIN} stroke={INK} strokeWidth={5} />
        )}
        {/* face */}
        {eye(-6, "e1")}{eye(46, "e2")}
        {brow(-6, false, "b1")}{brow(46, true, "b2")}
        <circle cx={headR - 14} cy={headCY + 18} r={c.who === "dad" ? 15 : 10} fill={c.who === "dad" ? "#f0a98a" : SKIN} stroke={INK} strokeWidth={5} />
        {c.who === "dad" && <path d={`M-6 ${mouthY - 14} q28 -20 56 0 q-10 12 -28 8 q-18 4 -28 -8z`} fill={c.hair} stroke={INK} strokeWidth={4} />}
        {mouth()}
        {/* blush */}
        <circle cx={-36} cy={headCY + 30} r={9} fill="#f3a39a" opacity={0.7} />
      </g>
      {/* front arm */}
      {armEl(front, 45, p.frontItem)}
    </g>
  );
};

/* ---------- reactions ---------- */
const Sweat: React.FC<{ x: number; y: number; frame: number; n?: number }> = ({ x, y, frame, n = 1 }) => (
  <g>
    {Array.from({ length: n }, (_, i) => {
      const t = ((frame + i * 11) % 26) / 26;
      return (
        <path key={i} d="M0 -22 C 10 -8 14 0 14 8 a14 14 0 1 1 -28 0 c0 -8 4 -16 14 -30z"
          transform={`translate(${x + i * 34} ${y + t * 46}) scale(${0.9 + i * 0.2})`} fill="#7cc8ff" stroke={INK} strokeWidth={4} opacity={1 - t * t} />
      );
    })}
  </g>
);

const Burst: React.FC<{ x: number; y: number; s: number; text: string; color: string; frame: number }> = ({ x, y, s, text, color, frame }) => {
  if (s <= 0.01) return null;
  const spikes = 12, R = 86, r = 60;
  const pts = Array.from({ length: spikes * 2 }, (_, i) => {
    const a = (i / (spikes * 2)) * Math.PI * 2 - Math.PI / 2;
    const rr = i % 2 === 0 ? R : r;
    return `${Math.cos(a) * rr},${Math.sin(a) * rr}`;
  }).join(" ");
  return (
    <g transform={`translate(${x} ${y}) scale(${s}) rotate(${Math.sin(frame * 0.25) * 6})`}>
      <polygon points={pts} fill={color} stroke={INK} strokeWidth={7} strokeLinejoin="round" />
      <text x={0} y={34} textAnchor="middle" fontFamily={FONT} fontWeight={900} fontSize={100} fill={INK}>{text}</text>
    </g>
  );
};

const Tag: React.FC<{ x: number; y: number; s: number; children: React.ReactNode; w: number; color?: string }> = ({ x, y, s, children, w, color = "#fff6c8" }) => {
  if (s <= 0.01) return null;
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <path d={`M${-w / 2} -36 h${w} a16 16 0 0 1 16 16 v40 a16 16 0 0 1 -16 16 h${-w / 2 + 30} l-14 22 l-14 -22 h${-w / 2 + 14} a16 16 0 0 1 -16 -16 v-40 a16 16 0 0 1 16 -16z`} fill={color} stroke={INK} strokeWidth={6} strokeLinejoin="round" />
      {children}
    </g>
  );
};

const Sparkles: React.FC<{ x: number; y: number; frame: number; start: number; on: boolean }> = ({ x, y, frame, start, on }) => {
  if (!on) return null;
  return (
    <g>
      {[0, 1, 2, 3, 4].map((i) => {
        const a = (i / 5) * Math.PI * 2 + frame * 0.03;
        const t = ((frame - start + i * 7) % 28) / 28;
        const rr = 60 + t * 40;
        const px = x + Math.cos(a) * rr, py = y - 30 + Math.sin(a) * rr * 0.5;
        const s = (1 - t) * 1.1;
        return <path key={i} d="M0 -16 L5 -5 L16 0 L5 5 L0 16 L-5 5 L-16 0 L-5 -5z" transform={`translate(${px} ${py}) scale(${s})`} fill="#ffe66d" stroke={INK} strokeWidth={3} />;
      })}
    </g>
  );
};

const Dust: React.FC<{ x: number; y: number; frame: number; start: number }> = ({ x, y, frame, start }) => {
  const t = (frame - start) / 22;
  if (t < 0 || t > 1) return null;
  return (
    <g opacity={1 - t}>
      {[-1, -0.5, 0.5, 1].map((d, i) => (
        <circle key={i} cx={x + d * (40 + t * 70)} cy={y - 10 - t * 40 * Math.abs(d)} r={14 + t * 22} fill="#e9d9c0" stroke={INK} strokeWidth={4} />
      ))}
    </g>
  );
};

const Shards: React.FC<{ x: number; y: number; frame: number; start: number }> = ({ x, y, frame, start }) => {
  const t = (frame - start) / 20;
  if (t < 0 || t > 1) return null;
  return (
    <g opacity={1 - t} fill="#dff3ff" stroke={INK} strokeWidth={3}>
      {[0, 1, 2, 3, 4, 5].map((i) => {
        const a = -Math.PI / 2 + (i - 2.5) * 0.5;
        const px = x + Math.cos(a) * t * 120, py = y + Math.sin(a) * t * 120 + t * t * 90;
        return <polygon key={i} points="0,-10 9,4 -8,6" transform={`translate(${px} ${py}) rotate(${t * 300 + i * 60})`} />;
      })}
    </g>
  );
};

/* ---------- room ---------- */
const Room: React.FC<{ frame: number; drawerOut: number; doorOpen: number; tvPrice: number; shout: boolean }> = ({ frame, drawerOut, doorOpen, tvPrice, shout }) => {
  const cloudX = 700 + ((frame * 1.1) % 380);
  const tick = Math.floor(frame / FPS);
  return (
    <g>
      {/* wall + floor */}
      <rect x={-80} y={-80} width={1240} height={FLOOR_Y + 80} fill="#f6e3b4" />
      <g stroke="#eed49a" strokeWidth={3}>{Array.from({ length: 12 }, (_, i) => <line key={i} x1={i * 100 - 60} y1={-80} x2={i * 100 - 60} y2={FLOOR_Y} />)}</g>
      <rect x={-80} y={FLOOR_Y} width={1240} height={600} fill="#c98a5c" />
      <g stroke="#a86f45" strokeWidth={4}>{Array.from({ length: 7 }, (_, i) => <line key={i} x1={-80} y1={FLOOR_Y + 60 + i * 70} x2={1160} y2={FLOOR_Y + 60 + i * 70} />)}</g>
      <rect x={-80} y={FLOOR_Y - 26} width={1240} height={30} fill="#8d5a3b" stroke={INK} strokeWidth={6} />
      <line x1={-80} y1={FLOOR_Y + 4} x2={1160} y2={FLOOR_Y + 4} stroke={INK} strokeWidth={6} />
      {/* rug */}
      <ellipse cx={560} cy={FLOOR_Y + 120} rx={420} ry={80} fill="#d9534f" stroke={INK} strokeWidth={6} />
      <ellipse cx={560} cy={FLOOR_Y + 120} rx={330} ry={56} fill="none" stroke="#f3b562" strokeWidth={10} />

      {/* picture frame */}
      <g transform="translate(150 150)">
        <rect x={0} y={0} width={230} height={170} rx={8} fill="#fff8e6" stroke={INK} strokeWidth={8} />
        <rect x={14} y={14} width={202} height={142} fill="#9ad0f5" />
        <circle cx={70} cy={70} r={22} fill={SKIN} stroke={INK} strokeWidth={4} />
        <circle cx={150} cy={64} r={26} fill={SKIN} stroke={INK} strokeWidth={4} />
        <rect x={40} y={92} width={60} height={60} rx={14} fill="#4f7ee8" stroke={INK} strokeWidth={4} />
        <rect x={112} y={90} width={76} height={66} rx={18} fill="#e8734f" stroke={INK} strokeWidth={4} />
      </g>
      {/* clock */}
      <g transform="translate(900 250)">
        <circle r={72} fill="#fff" stroke={INK} strokeWidth={8} />
        <line x1={0} y1={0} x2={0} y2={-42} stroke={INK} strokeWidth={8} strokeLinecap="round" transform={`rotate(${210 + frame * 0.01})`} />
        <line x1={0} y1={0} x2={0} y2={-56} stroke={INK} strokeWidth={6} strokeLinecap="round" transform={`rotate(${tick * 6 + 90})`} />
        <line x1={0} y1={0} x2={0} y2={-60} stroke="#d9534f" strokeWidth={4} strokeLinecap="round" transform={`rotate(${tick * 6})`} />
        <circle r={7} fill={INK} />
      </g>

      {/* door (hinge on the left) */}
      <g transform="translate(60 870)">
        <rect x={-14} y={-14} width={218} height={FLOOR_Y - 870 + 14} fill="#6a4a3a" stroke={INK} strokeWidth={7} />
        <rect x={0} y={0} width={190} height={FLOOR_Y - 870} fill="#1b1326" />
        {shout && (
          <g stroke={INK} strokeWidth={7} fill="none" strokeLinecap="round" opacity={0.8}>
            {[0, 1, 2].map((i) => {
              const t = ((frame + i * 9) % 27) / 27;
              // sound waves drift up-right out of the doorway, staying clear of the son's head
              return <path key={i} d={`M${20 + t * 130} ${-250 + t * 24} q${34} ${60} 0 ${120}`} opacity={1 - t} />;
            })}
          </g>
        )}
        <g transform={`scale(${1 - doorOpen * 0.72} 1)`}>
          <rect x={0} y={0} width={190} height={FLOOR_Y - 870} fill="#3c8d8c" stroke={INK} strokeWidth={7} />
          <rect x={26} y={34} width={138} height={200} rx={6} fill="none" stroke={INK} strokeWidth={5} />
          <rect x={26} y={280} width={138} height={250} rx={6} fill="none" stroke={INK} strokeWidth={5} />
          <circle cx={160} cy={300} r={12} fill="#ffd23f" stroke={INK} strokeWidth={5} />
        </g>
      </g>

      {/* sofa behind dad */}
      <g transform={`translate(640 ${FLOOR_Y})`}>
        <rect x={0} y={-220} width={340} height={200} rx={28} fill="#7b5ea7" stroke={INK} strokeWidth={7} />
        <rect x={-20} y={-150} width={60} height={150} rx={22} fill="#8f73b8" stroke={INK} strokeWidth={7} />
        <rect x={300} y={-150} width={60} height={150} rx={22} fill="#8f73b8" stroke={INK} strokeWidth={7} />
        <rect x={30} y={-140} width={135} height={90} rx={18} fill="#9d84c4" stroke={INK} strokeWidth={6} />
        <rect x={175} y={-140} width={135} height={90} rx={18} fill="#9d84c4" stroke={INK} strokeWidth={6} />
        <rect x={60} y={-200} width={70} height={60} rx={14} fill="#ffd23f" stroke={INK} strokeWidth={6} transform={`rotate(${-12 + Math.sin(frame * 0.05) * 2} 95 -170)`} />
      </g>
      {/* plant */}
      <g transform={`translate(1010 ${FLOOR_Y})`}>
        <path d="M-44 0 l10 -110 h68 l10 110z" fill="#d9794a" stroke={INK} strokeWidth={6} strokeLinejoin="round" />
        <g fill="#5bb36a" stroke={INK} strokeWidth={5} transform={`rotate(${Math.sin(frame * 0.07) * 3} 0 -110)`}>
          <ellipse cx={-30} cy={-180} rx={26} ry={70} transform="rotate(-30 -30 -180)" />
          <ellipse cx={30} cy={-185} rx={26} ry={70} transform="rotate(28 30 -185)" />
          <ellipse cx={0} cy={-210} rx={26} ry={85} />
        </g>
      </g>

      {/* chest of drawers between them; the top drawer slides out */}
      <g transform={`translate(520 ${FLOOR_Y})`}>
        <rect x={0} y={-350} width={180} height={350} rx={10} fill="#b0743f" stroke={INK} strokeWidth={7} />
        <rect x={-6} y={-362} width={192} height={24} rx={4} fill="#c98f52" stroke={INK} strokeWidth={6} />
        {[-240, -150].map((y) => (
          <g key={y}>
            <rect x={18} y={y} width={144} height={64} rx={6} fill="#c98f52" stroke={INK} strokeWidth={6} />
            <circle cx={90} cy={y + 32} r={9} fill={INK} />
          </g>
        ))}
        <g transform={`translate(0 ${drawerOut * 40})`}>
          <rect x={10} y={-330 - drawerOut * 24} width={160} height={drawerOut * 56 + 2} fill="#5c3a22" stroke={INK} strokeWidth={drawerOut > 0.05 ? 6 : 0} />
          <rect x={18} y={-330} width={144} height={64} rx={6} fill="#c98f52" stroke={INK} strokeWidth={6} />
          <circle cx={90} cy={-298} r={9} fill={INK} />
        </g>
      </g>

      {/* TV on the wall */}
      <g transform="translate(755 640)">
        <rect x={-14} y={-14} width={288} height={208} rx={14} fill="#2a2a33" stroke={INK} strokeWidth={8} />
        <rect x={0} y={0} width={260} height={180} rx={6} fill={tvPrice > 0 ? "#ffd23f" : "#8fd0ff"} />
        <clipPath id="tvScreen"><rect x={0} y={0} width={260} height={180} rx={6} /></clipPath>
        {tvPrice <= 0 ? (
          <g clipPath="url(#tvScreen)">
            <circle cx={60} cy={60} r={30} fill="#ffe66d" stroke={INK} strokeWidth={4} />
            <g transform={`translate(${cloudX - 700} 0)`}>
              <ellipse cx={140} cy={100} rx={46} ry={26} fill="#fff" stroke={INK} strokeWidth={4} />
              <ellipse cx={170} cy={88} rx={34} ry={26} fill="#fff" stroke={INK} strokeWidth={4} />
            </g>
            <rect x={0} y={130} width={260} height={50} fill="#5bb36a" />
            <rect x={0} y={130} width={260} height={50} fill="none" stroke={INK} strokeWidth={4} />
          </g>
        ) : (
          <g opacity={tvPrice}>
            <rect x={0} y={0} width={260} height={180} rx={6} fill={Math.floor(frame / 4) % 2 === 0 ? "#ffd23f" : "#ff8c42"} />
            <text x={130} y={62} textAnchor="middle" fontFamily={FONT} fontWeight={800} fontSize={32} fill={INK}>NEW PHONE</text>
            <text x={130} y={146} textAnchor="middle" fontFamily={FONT} fontWeight={900} fontSize={66} fill={INK} transform={`rotate(${Math.sin(frame * 0.4) * 2} 130 120)`}>$1,099</text>
          </g>
        )}
      </g>
    </g>
  );
};

/* ---------- scene logic ---------- */
const mouthFor = (frame: number, who: "son" | "dad", idle: Mouth): Mouth => {
  const t = frame / FPS;
  const line = VO.lines.find((l) => t >= l.start && t < l.end + 0.1);
  if (!line || SPEAKER[line.id] !== who) return idle;
  if (idle === "big") return idle; // the sneeze: keep the wide-open mouth instead of the talk cycle
  const inWord = line.words.some((w) => t >= w.start && t < w.end - 0.04);
  if (!inWord) return "closed";
  const cyc = Math.floor(frame / 3) % 3;
  return cyc === 0 ? "closed" : cyc === 1 ? "open" : "o";
};

type Scene = {
  son: Puppet; dad: Puppet;
  drawerOut: number; doorOpen: number; tvPrice: number; shout: boolean;
  brick: { x: number; y: number; rot: number; held: boolean; onFloor: boolean };
  sonBang: number; sonQ: number; tag2009: number; tagBat: number;
  sonSweat: number; dadSweat: number; dust: number; crackAt: number; sparkle: boolean; cameraKick: number;
};

function useScene(frame: number): Scene {
  const f = frame;
  const bobS = Math.sin(f * 0.11) * 4, bobD = Math.sin(f * 0.09 + 1.5) * 4;
  const son: Puppet = { eyes: "normal", brows: "normal", mouth: "closed", front: { a1: 70, a2: -30 }, back: { a1: -10, a2: 15 }, frontItem: "newphone", headTilt: 0, look: 0.6, shake: 0, bob: bobS };
  const dad: Puppet = { eyes: "normal", brows: "normal", mouth: "closed", front: { a1: 52, a2: -80 }, back: { a1: -52, a2: 80 }, headTilt: 0, look: 0.6, shake: 0, bob: bobD };
  const s: Scene = {
    son, dad, drawerOut: 0, doorOpen: 0, tvPrice: 0, shout: false,
    brick: { x: 0, y: 0, rot: 0, held: false, onFloor: false },
    sonBang: 0, sonQ: 0, tag2009: 0, tagBat: 0, sonSweat: 0, dadSweat: 0, dust: -1000, crackAt: -1000, sparkle: false, cameraKick: 0,
  };

  const dropOpen = F.drop + 22; // hand opens
  const landAt = dropOpen + 17;
  const achoo = wordAt("sneeze", "ACHOO");
  const crackAt = achoo + 5;
  const priceAt = F.price + 10;

  // --- beat 1: the ask ---
  if (f < F.drawer) {
    son.brows = "sad"; son.headTilt = -4;
    son.front.a1 = 70 + Math.sin(f * 0.3) * 6; // waggling the phone
    dad.brows = f > wordAt("hook", "ancient") ? "one" : "normal";
    dad.eyes = f > wordAt("hook", "ancient") ? "squint" : "normal";
  }
  // --- beat 2: the drawer ---
  if (f >= F.drawer && f < F.brick) {
    const reach = seg(f, F.drawer + 8, F.drawer + 22);
    const lift = seg(f, F.drawer + 42, F.drawer + 60);
    s.drawerOut = ease(seg(f, F.drawer + 14, F.drawer + 26));
    dad.look = 0.9; dad.brows = "one"; dad.eyes = "squint";
    dad.headTilt = lerp(0, 18, ease(reach)) - lerp(0, 18, ease(lift));
    // reach down-front into the drawer, then lift the brick high
    dad.front = { a1: lerp(52, 45, ease(reach)) + lerp(0, 85, ease(lift)), a2: lerp(-80, 10, ease(reach)) + lerp(0, -30, ease(lift)) };
    dad.back = { a1: -52, a2: 80 };
    if (f >= F.drawer + 40) { dad.frontItem = "brick"; s.brick.held = true; }
    son.brows = "up"; son.eyes = "normal"; son.look = 0.9; son.headTilt = -6;
    s.sonQ = pop(f, F.drawer + 24) * (1 - seg(f, F.brick - 12, F.brick));
  }
  // --- beat 3: the brick ---
  if (f >= F.brick && f < F.drop) {
    dad.frontItem = "brick"; s.brick.held = true;
    dad.front = { a1: 130 + Math.sin(f * 0.2) * 3, a2: -20 };
    dad.back = { a1: -52, a2: 80 };
    dad.brows = "up"; dad.eyes = "happy"; dad.look = 0.6; dad.headTilt = -6;
    s.tag2009 = pop(f, wordAt("brick", "Two") + 6);
    s.tagBat = pop(f, wordAt("brick", "Eleven") + 4);
    const still = f >= wordAt("brick", "Still");
    son.eyes = still ? "wide" : "normal"; son.brows = still ? "up" : "sad"; son.look = 0.9;
    son.front = { a1: 40, a2: -40 };
    s.sonSweat = still ? 1 : 0;
  }
  // --- beat 4: the drop ---
  if (f >= F.drop && f < F.fine) {
    dad.back = { a1: -52, a2: 80 };
    dad.brows = "one"; dad.eyes = "squint"; dad.look = 0.9;
    const extend = ease(seg(f, F.drop, F.drop + 16));
    dad.front = { a1: lerp(130, 92, extend), a2: lerp(-20, 0, extend) };
    if (f < dropOpen) { dad.frontItem = "brick"; s.brick.held = true; }
    else {
      const t = (f - dropOpen) / FPS;
      const hand = armPoints(45, -480, dad.front);
      const x0 = DAD_X - hand.hx * 0.86, y0 = FLOOR_Y + hand.hy * 0.86;
      const fall = Math.min(y0 + 0.5 * 2400 * t * t, FLOOR_Y - 8);
      const bounce = f > landAt ? Math.max(0, Math.sin((f - landAt) / 6 * Math.PI)) * (f - landAt < 6 ? 40 : f - landAt < 12 ? 14 : 0) : 0;
      s.brick = { x: lerp(x0, BRICK_LAND_X, clamp01(t * 1.6)), y: fall - bounce, rot: f < landAt ? t * 500 : 90, held: false, onFloor: f >= landAt };
      dad.front = { a1: 92, a2: -10 };
      if (f >= landAt) { s.dust = landAt; s.cameraKick = Math.max(0, 1 - (f - landAt) / 10); }
      son.eyes = f >= landAt - 2 && f < landAt + 10 ? "closed" : "wide"; son.brows = "up"; son.headTilt = -10; son.look = 0.9;
      son.front = { a1: 30, a2: -60 };
      s.sonSweat = 1;
    }
    if (f < dropOpen) { son.eyes = "wide"; son.brows = "up"; son.look = 0.9; son.front = { a1: 40, a2: -40 }; }
  }
  // --- beat 5: not a scratch ---
  if (f >= F.fine && f < F.sneeze) {
    s.brick = { x: BRICK_LAND_X, y: FLOOR_Y - 8, rot: 90, held: false, onFloor: true };
    s.sparkle = true;
    dad.brows = "up"; dad.eyes = "happy"; dad.mouth = "smile"; dad.look = 0.6;
    const spread = ease(seg(f, F.fine, F.fine + 12));
    dad.front = { a1: lerp(92, 70, spread), a2: lerp(-10, 10, spread) };
    dad.back = { a1: -52, a2: 80 };
    dad.headTilt = -6;
    son.eyes = "wide"; son.brows = "up"; son.look = 0.9; son.front = { a1: 30, a2: -60 };
    s.sonBang = pop(f, F.fine + 10) * (1 - seg(f, F.sneeze - 10, F.sneeze));
    s.sonSweat = 1;
  }
  // --- beat 6: the sneeze ---
  if (f >= F.sneeze && f < F.price) {
    s.brick = { x: BRICK_LAND_X, y: FLOOR_Y - 8, rot: 90, held: false, onFloor: true };
    const ah1 = wordAt("sneeze", "Ah..."), ah2 = wordAt("sneeze", "ah...");
    if (f < achoo) {
      const back = f < ah2 ? seg(f, ah1, ah2) * 0.5 : 0.5 + seg(f, ah2, achoo) * 0.5;
      son.headTilt = -ease(back) * 28; son.eyes = "closed"; son.brows = "up";
      son.front = { a1: 60 + back * 20, a2: -40 - back * 20 };
      son.back = { a1: -30 - back * 60, a2: 60 };
      son.frontItem = "newphone";
      dad.brows = "normal"; dad.eyes = "normal"; dad.look = 0.9;
      dad.front = { a1: 70, a2: 10 }; dad.back = { a1: -52, a2: 80 };
    } else {
      const snap = ease(seg(f, achoo, achoo + 4));
      son.headTilt = lerp(-28, 26, snap); son.eyes = f < achoo + 10 ? "closed" : "wide"; son.brows = f < achoo + 10 ? "up" : "sad";
      son.mouth = f < achoo + 10 ? "big" : "o";
      son.front = { a1: 85, a2: -10 }; son.back = { a1: -30, a2: 40 };
      son.frontItem = f >= crackAt ? "crackedphone" : "newphone";
      son.shake = f >= crackAt && f < crackAt + 24 ? Math.sin(f * 2.4) * 7 : 0;
      s.crackAt = crackAt;
      s.sonSweat = f >= crackAt ? 2 : 0;
      s.cameraKick = f >= crackAt ? Math.max(0, 1 - (f - crackAt) / 8) : 0;
      dad.eyes = f >= crackAt ? "wide" : "normal"; dad.brows = "up"; dad.look = 0.9; dad.headTilt = f >= crackAt ? -8 : 0;
      dad.front = { a1: 70, a2: 10 }; dad.back = { a1: -52, a2: 80 };
    }
  }
  // --- beat 7: the price ---
  if (f >= F.price && f < F.mom) {
    s.brick = { x: BRICK_LAND_X, y: FLOOR_Y - 8, rot: 90, held: false, onFloor: true };
    s.tvPrice = seg(f, priceAt, priceAt + 6);
    son.frontItem = "crackedphone"; son.eyes = "wide"; son.brows = "sad"; son.mouth = "frown"; son.look = -0.4; son.headTilt = 12;
    son.front = { a1: 50, a2: -20 }; son.back = { a1: -15, a2: 10 }; s.sonSweat = 2;
    dad.eyes = "happy"; dad.brows = "up"; dad.mouth = "grin"; dad.look = 0.6;
    // dad points at the TV with the back arm (thumb up), front hand on hip
    const point = ease(seg(f, priceAt, priceAt + 10));
    dad.back = { a1: lerp(-70, -150, point), a2: lerp(20, 10, point) };
    dad.front = { a1: 52, a2: -80 };
    dad.headTilt = -4;
  }
  // --- punchline: mom ---
  if (f >= F.mom) {
    s.brick = { x: BRICK_LAND_X, y: FLOOR_Y - 8, rot: 90, held: false, onFloor: true };
    s.tvPrice = 1;
    s.doorOpen = ease(seg(f, F.mom - 4, F.mom + 14));
    s.shout = f < wordAt("mom", "brick") + 20;
    const turn = ease(seg(f, F.mom, F.mom + 8));
    son.frontItem = "crackedphone";
    son.eyes = "wide"; son.brows = "up"; son.look = lerp(-0.4, -1, turn); son.headTilt = lerp(12, -6, turn); son.mouth = "o";
    son.front = { a1: 50, a2: -20 }; son.back = { a1: -15, a2: 10 };
    dad.eyes = "wide"; dad.brows = "up"; dad.look = 1; dad.mouth = "o"; dad.headTilt = lerp(-4, 4, turn);
    dad.back = { a1: lerp(-150, -52, turn), a2: lerp(10, 80, turn) }; dad.front = { a1: 52, a2: -80 };
    const brickWord = wordAt("mom", "brick");
    if (f >= brickWord) {
      // both look down at the brick; dad's smile slowly returns, son deflates
      const t = ease(seg(f, brickWord, brickWord + 10));
      dad.look = lerp(1, 0.2, t); dad.headTilt = lerp(4, 16, t); dad.mouth = f > brickWord + 14 ? "smile" : "o"; dad.eyes = f > brickWord + 14 ? "happy" : "wide";
      son.look = lerp(-1, 0.9, t); son.headTilt = lerp(-6, 14, t); son.mouth = "frown"; son.brows = "sad"; son.eyes = "normal";
      son.front = { a1: lerp(50, 95, t), a2: lerp(-20, 0, t) }; // points at the brick
      s.sparkle = true;
    }
  }
  son.mouth = mouthFor(f, "son", son.mouth);
  dad.mouth = mouthFor(f, "dad", dad.mouth);
  return s;
}

/* ---------- composition ---------- */
export const Reel: React.FC = () => {
  const frame = useCurrentFrame();
  const { width, height } = useVideoConfig();
  const s = useScene(frame);
  const duck = useDuck(VO, 0.45);
  const landAt = F.drop + 22 + 17;
  const achoo = wordAt("sneeze", "ACHOO");

  // slow camera drift plus a kick on impacts
  const camX = Math.sin(frame * 0.021) * 10 + Math.sin(frame * 1.9) * 9 * s.cameraKick;
  const camY = Math.cos(frame * 0.017) * 8 + Math.cos(frame * 2.3) * 7 * s.cameraKick;
  const camS = 1.03 + Math.sin(frame * 0.012) * 0.012;

  const sonHeadX = SON_X + 10, sonHeadY = FLOOR_Y - 560 * 0.86;
  const dadHeadX = DAD_X - 10, dadHeadY = FLOOR_Y - 540 * 0.86;

  return (
    <AbsoluteFill style={{ background: "#f6e3b4" }}>
      <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} style={{ position: "absolute", top: 0, left: 0 }}>
        <g transform={`translate(${width / 2 + camX} ${height / 2 + camY}) scale(${camS}) translate(${-width / 2} ${-height / 2})`}>
          <Room frame={frame} drawerOut={s.drawerOut} doorOpen={s.doorOpen} tvPrice={s.tvPrice} shout={s.shout} />
          {/* brick in flight / on the floor */}
          {!s.brick.held && s.brick.x > 0 && (
            <g transform={`translate(${s.brick.x} ${s.brick.y}) rotate(${s.brick.rot}) translate(0 ${s.brick.onFloor ? 0 : 0})`}>
              <g transform="translate(0 -24)"><PhoneItem item="brick" facing={1} frame={0} /></g>
            </g>
          )}
          <Dust x={BRICK_LAND_X} y={FLOOR_Y - 10} frame={frame} start={s.dust} />
          <Sparkles x={BRICK_LAND_X} y={FLOOR_Y - 20} frame={frame} start={F.fine} on={s.sparkle} />

          <Character c={SON} p={s.son} x={SON_X} facing={1} scale={0.86} frame={frame} />
          <Character c={DAD} p={s.dad} x={DAD_X} facing={-1} scale={0.86} frame={frame} />

          {/* reactions */}
          {s.sonSweat > 0 && <Sweat x={sonHeadX - 92} y={sonHeadY - 40} frame={frame} n={s.sonSweat} />}
          <Burst x={sonHeadX + 120} y={sonHeadY - 150} s={s.sonBang} text="!" color="#ffd23f" frame={frame} />
          <Burst x={sonHeadX + 120} y={sonHeadY - 150} s={s.sonQ} text="?" color="#8fd0ff" frame={frame} />
          <Shards x={SON_X + 215} y={FLOOR_Y - 420} frame={frame} start={s.crackAt} />
          {/* tags beside the raised brick */}
          <Tag x={585} y={870} s={s.tag2009} w={200} color="#fff6c8">
            <text x={0} y={16} textAnchor="middle" fontFamily={FONT} fontWeight={800} fontSize={44} fill={INK}>est. 2009</text>
          </Tag>
          <Tag x={585} y={780} s={s.tagBat} w={190} color="#c9f7a4">
            <rect x={-70} y={-16} width={70} height={34} rx={6} fill="#fff" stroke={INK} strokeWidth={4} />
            <rect x={2} y={-6} width={8} height={14} fill={INK} />
            <rect x={-66} y={-12} width={8} height={26} fill="#5bb36a" />
            <text x={18} y={14} textAnchor="start" fontFamily={FONT} fontWeight={800} fontSize={40} fill={INK}>11%</text>
          </Tag>
        </g>
      </svg>

      <Captions
        vo={VO} top={400} mode="word" fontFamily={FONT} fontSize={56} fontWeight={800} color="#fff" highlight="#ffd23f" maxWidth={900} lineHeight={1.18}
        keyWords={["brick."]}
        textShadow="-3px -3px 0 #000, 3px -3px 0 #000, -3px 3px 0 #000, 3px 3px 0 #000, 0 -4px 0 #000, 0 4px 0 #000, -4px 0 0 #000, 4px 0 0 #000, 0 8px 0 #000, 0 10px 18px rgba(0,0,0,0.4)"
      />

      {/* sound */}
      <Voiceover slug={SLUG} />
      <Bed src="audio/bed.wav" volume={0.16 * duck} />
      <Sfx src={`audio/${SLUG}/drawer.wav`} at={F.drawer + 12} volume={0.8} />
      <Sfx src={`audio/${SLUG}/pop.wav`} at={F.drawer + 24} volume={0.6} />
      <Sfx src={`audio/${SLUG}/pop.wav`} at={wordAt("brick", "Two") + 6} volume={0.5} playbackRate={1.2} />
      <Sfx src={`audio/${SLUG}/pop.wav`} at={wordAt("brick", "Eleven") + 4} volume={0.5} playbackRate={1.4} />
      <Sfx src={`audio/${SLUG}/whoosh.wav`} at={F.drop + 22} volume={0.5} />
      <Sfx src="audio/hit.wav" at={landAt - 24} volume={0.9} />
      <Sfx src={`audio/${SLUG}/sparkle.wav`} at={F.fine + 2} volume={0.6} />
      <Sfx src={`audio/${SLUG}/pop.wav`} at={F.fine + 10} volume={0.6} />
      <Sfx src={`audio/${SLUG}/whoosh.wav`} at={achoo - 2} volume={0.7} playbackRate={1.3} />
      <Sfx src={`audio/${SLUG}/crack.wav`} at={achoo + 5} volume={0.9} />
      <Sfx src="audio/ding.wav" at={F.price + 10} volume={0.7} />
      <Sfx src={`audio/${SLUG}/drawer.wav`} at={F.mom - 4} volume={0.5} playbackRate={0.55} />
      <Sfx src={`audio/${SLUG}/sparkle.wav`} at={wordAt("mom", "brick")} volume={0.5} />
    </AbsoluteFill>
  );
};
