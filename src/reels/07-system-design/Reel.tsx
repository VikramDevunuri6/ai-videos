import React from "react";
import { AbsoluteFill, interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import vo from "./vo.json";
import type { VO } from "../../lib/vo";
import { at, lineFrames, voDuration } from "../../lib/vo";
import { Captions } from "../../lib/Captions";
import { Bed, Sfx, Voiceover, useDuck } from "../../lib/Sound";

/* ---------- constants ---------- */
const VO = vo as VO;
const FPS = 30;
export const DURATION = voDuration(VO, FPS, 1.2);
const SLUG = "07-system-design";
const NAVY = "#0b1530";
const AMBER = "#ffb000";
const RED = "#ff4d3d";
const CYAN = "#5ee6ff";
const MONO = "Menlo, Monaco, 'Courier New', monospace";
const SANS = "'Helvetica Neue', Helvetica, Arial, sans-serif";
const MAP_TOP = 430;
const MAP_BOT = 1300;

type Pt = [number, number];
const REST: Pt = [190, 700];
const SERVER: Pt = [540, 540];
const USER: Pt = [856, 1090];
const GATE2: Pt = [856, 950];
// street-aligned polylines
const P_ORDER: Pt[] = [USER, [USER[0], 780], [540, 780], SERVER];
const P_ETA: Pt[] = [...P_ORDER].reverse();
const P_TO_REST: Pt[] = [SERVER, [540, 700], REST];
const P_RIDER: Pt[] = [REST, [190, 930], [530, 930], [530, 1090], USER];
const P_WRONG: Pt[] = [REST, [190, 930], [530, 930], [530, 950], GATE2];

/* ---------- geometry helpers ---------- */
const clamp01 = (t: number) => Math.max(0, Math.min(1, t));
const ease = (t: number) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
const segLens = (p: Pt[]) => p.slice(1).map((b, i) => Math.hypot(b[0] - p[i][0], b[1] - p[i][1]));
function pointAt(poly: Pt[], tRaw: number): Pt {
  const t = clamp01(tRaw);
  const lens = segLens(poly);
  const total = lens.reduce((a, b) => a + b, 0);
  let d = t * total;
  for (let i = 0; i < lens.length; i++) {
    if (d <= lens[i] || i === lens.length - 1) {
      const u = lens[i] === 0 ? 0 : d / lens[i];
      return [poly[i][0] + (poly[i + 1][0] - poly[i][0]) * u, poly[i][1] + (poly[i + 1][1] - poly[i][1]) * u];
    }
    d -= lens[i];
  }
  return poly[poly.length - 1];
}
function distToPoly(x: number, y: number, poly: Pt[]) {
  let best = 1e9;
  for (let i = 0; i < poly.length - 1; i++) {
    const [ax, ay] = poly[i], [bx, by] = poly[i + 1];
    const dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy || 1;
    const u = clamp01(((x - ax) * dx + (y - ay) * dy) / l2);
    best = Math.min(best, Math.hypot(x - (ax + dx * u), y - (ay + dy * u)));
  }
  return best;
}
const hash = (n: number) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
const pathD = (p: Pt[]) => p.map((q, i) => `${i ? "L" : "M"}${q[0]} ${q[1]}`).join(" ");

/* ---------- voice timing ---------- */
const S = {
  hook: at(VO, "hook", FPS), question: at(VO, "question", FPS), wrong: at(VO, "wrong", FPS),
  s1: at(VO, "s1", FPS), s2: at(VO, "s2", FPS), s3: at(VO, "s3", FPS), s4: at(VO, "s4", FPS),
  twist: at(VO, "twist", FPS), end: at(VO, "end", FPS),
};
type SceneId = keyof typeof S;
const ORDER: SceneId[] = ["hook", "question", "wrong", "s1", "s2", "s3", "s4", "twist", "end"];
const sceneOf = (f: number): SceneId => { let cur: SceneId = "hook"; for (const id of ORDER) if (f >= S[id]) cur = id; return cur; };
/** frame where a given word (regex) is spoken within a line */
const wordAt = (id: string, re: RegExp, nth = 0) => {
  const { line } = lineFrames(VO, id, FPS);
  const hits = line.words.filter((w) => re.test(w.w.toLowerCase().replace(/[^a-z0-9]/g, "")));
  const w = hits[Math.min(nth, hits.length - 1)];
  return Math.round((w ? w.start : line.start) * FPS);
};
const T = {
  n28: wordAt("hook", /^twentyeight$/),
  noGuy: wordAt("wrong", /^no$/),
  n11: wordAt("s1", /^eleven$/),
  n19: wordAt("s1", /^nineteen$/),
  red: wordAt("s2", /^red$/),
  forty: wordAt("s3", /^forty$/),
  thousand: wordAt("s3", /^thousand$/),
  n30: wordAt("s4", /^thirty$/),
  n26: wordAt("s4", /^twentysix$/),
  heroes: wordAt("s4", /^heroes$/),
  twistHit: wordAt("twist", /^twist$/),
  repromised: wordAt("twist", /^repromised$/),
  n14: wordAt("end", /^fourteen$/),
  gate: wordAt("end", /^wrong$/),
};
const CHAPTERS: Record<SceneId, string> = {
  hook: "01 · the order", question: "02 · the question", wrong: "03 · the wrong answer", s1: "04 · restaurant history",
  s2: "05 · live gps + traffic", s3: "06 · the eta model", s4: "07 · the buffer", twist: "08 · the twist", end: "09 · the wrong gate",
};

/* ---------- map layers ---------- */
const Grid: React.FC = () => (
  <g>
    <defs>
      <pattern id="grid" width="40" height="40" patternUnits="userSpaceOnUse">
        <path d="M40 0 H0 V40" fill="none" stroke="rgba(120,160,255,0.09)" strokeWidth={1} />
      </pattern>
    </defs>
    <rect x={-60} y={MAP_TOP - 60} width={1200} height={MAP_BOT - MAP_TOP + 120} fill="url(#grid)" />
  </g>
);

const STREETS: Pt[][] = (() => {
  const out: Pt[][] = [];
  for (let k = 0; k < 11; k++) { const x = -20 + k * 112 + (hash(k) - 0.5) * 30; out.push([[x, MAP_TOP - 40], [x + (hash(k + 50) - 0.5) * 40, MAP_BOT + 40]]); }
  for (let k = 0; k < 10; k++) { const y = MAP_TOP - 20 + k * 92 + (hash(k + 100) - 0.5) * 24; out.push([[-40, y], [1120, y + (hash(k + 150) - 0.5) * 30]]); }
  out.push([[0, 1240], [420, 440]]); out.push([[700, 1260], [1080, 620]]);
  return out;
})();
const Streets: React.FC = () => (
  <g stroke="rgba(150,190,255,0.14)" strokeWidth={2} fill="none">
    {STREETS.map((s, i) => <path key={i} d={pathD(s)} />)}
    {/* main data roads */}
    <g stroke="rgba(170,205,255,0.30)" strokeWidth={6} strokeLinejoin="round" strokeLinecap="round">
      <path d={pathD(P_ORDER)} /><path d={pathD(P_TO_REST)} /><path d={pathD(P_RIDER)} /><path d={pathD(P_WRONG)} />
    </g>
  </g>
);

const HEX_R = 30;
const HEXES: Pt[] = (() => {
  const out: Pt[] = [];
  const w = Math.sqrt(3) * HEX_R;
  for (let row = 0; row * HEX_R * 1.5 < MAP_BOT - MAP_TOP + 60; row++) {
    for (let col = 0; col * w < 1140; col++) out.push([col * w + (row % 2 ? w / 2 : 0) - 20, MAP_TOP - 20 + row * HEX_R * 1.5]);
  }
  return out;
})();
const hexPoints = (cx: number, cy: number, r: number) =>
  Array.from({ length: 6 }, (_, i) => { const a = Math.PI / 6 + (i * Math.PI) / 3; return `${(cx + r * Math.cos(a)).toFixed(1)},${(cy + r * Math.sin(a)).toFixed(1)}`; }).join(" ");

const Heatmap: React.FC<{ frame: number; traffic: number; riderPos: Pt; crowd: number }> = ({ frame, traffic, riderPos, crowd }) => (
  <g>
    {HEXES.map(([x, y], i) => {
      let v = 0.5 + 0.5 * Math.sin(x * 0.011 + frame * 0.022 + i * 0.01) * Math.cos(y * 0.009 - frame * 0.017);
      v = v * 0.55;
      const hot = (p: Pt, r: number, k: number) => k * Math.exp(-((x - p[0]) ** 2 + (y - p[1]) ** 2) / (2 * r * r));
      v += hot(SERVER, 90, 0.5 + crowd * 0.5) + hot(REST, 70, 0.4) + hot(USER, 70, 0.35) + hot(riderPos, 60, 0.45);
      const dTraffic = distToPoly(x, y, P_RIDER);
      v += traffic * Math.exp(-(dTraffic * dTraffic) / (2 * 55 * 55)) * (0.8 + 0.2 * Math.sin(frame * 0.3 + i));
      v = clamp01(v);
      const red = clamp01((v - 0.6) / 0.4);
      const fill = red > 0.05 ? RED : AMBER;
      return <polygon key={i} points={hexPoints(x, y, HEX_R - 1.5)} fill={fill} fillOpacity={0.03 + v * 0.26} stroke={fill} strokeOpacity={0.05 + v * 0.1} strokeWidth={1} />;
    })}
  </g>
);

/** glowing dots travelling along a polyline. Each dot starts `gap` frames after the previous one. */
const Dots: React.FC<{ poly: Pt[]; from: number; dur: number; count?: number; gap?: number; frame: number; color?: string; r?: number }> = ({ poly, from, dur, count = 1, gap = 14, frame, color = CYAN, r = 10 }) => (
  <g>
    {Array.from({ length: count }, (_, i) => {
      const t = (frame - from - i * gap) / dur;
      if (t < 0 || t > 1) return null;
      const p = pointAt(poly, t);
      const trail = [0.08, 0.05, 0.025].map((d, k) => { const q = pointAt(poly, t - d); return <circle key={k} cx={q[0]} cy={q[1]} r={r * (0.7 - k * 0.15)} fill={color} opacity={0.35 - k * 0.1} />; });
      return (
        <g key={i} filter="url(#glow)">
          {trail}
          <circle cx={p[0]} cy={p[1]} r={r} fill={color} />
          <circle cx={p[0]} cy={p[1]} r={r * 0.45} fill="#fff" />
        </g>
      );
    })}
  </g>
);

const Ring: React.FC<{ p: Pt; frame: number; from: number; period?: number; color?: string; max?: number }> = ({ p, frame, from, period = 36, color = CYAN, max = 70 }) => {
  if (frame < from) return null;
  const t = ((frame - from) % period) / period;
  return <circle cx={p[0]} cy={p[1]} r={12 + t * max} fill="none" stroke={color} strokeWidth={3} opacity={(1 - t) * 0.8} />;
};

const Label: React.FC<{ x: number; y: number; text: string; color?: string; anchor?: "start" | "middle" | "end"; size?: number }> = ({ x, y, text, color = "rgba(255,255,255,0.78)", anchor = "middle", size = 32 }) => (
  <text x={x} y={y} fontFamily={MONO} fontSize={size} fill={color} textAnchor={anchor} style={{ textTransform: "lowercase" }}>{text}</text>
);

const Restaurant: React.FC<{ frame: number; active: boolean }> = ({ frame, active }) => {
  const glow = active ? 1 : 0.6;
  const steam = [0, 1, 2].map((i) => { const t = ((frame + i * 20) % 60) / 60; return <path key={i} d={`M${REST[0] - 18 + i * 18} ${REST[1] - 46 - t * 40} q 8 -12 0 -24`} stroke="#fff" strokeWidth={3} fill="none" opacity={(1 - t) * 0.6 * glow} />; });
  return (
    <g filter="url(#glow)">
      <rect x={REST[0] - 44} y={REST[1] - 44} width={88} height={88} rx={14} fill={NAVY} stroke={active ? AMBER : "#fff"} strokeWidth={5} opacity={glow} />
      <path d={`M${REST[0] - 26} ${REST[1] + 6} h52 a26 26 0 0 0 -52 0z`} fill={active ? AMBER : "#fff"} opacity={glow} />
      <line x1={REST[0] - 32} y1={REST[1] + 14} x2={REST[0] + 32} y2={REST[1] + 14} stroke={active ? AMBER : "#fff"} strokeWidth={5} strokeLinecap="round" />
      {steam}
      <Label x={REST[0]} y={REST[1] + 86} text="restaurant" />
    </g>
  );
};

const Server: React.FC<{ frame: number; active: boolean }> = ({ frame, active }) => (
  <g filter="url(#glow)">
    {[0, 1, 2].map((i) => (
      <g key={i}>
        <rect x={SERVER[0] - 60} y={SERVER[1] - 54 + i * 36} width={120} height={30} rx={7} fill={NAVY} stroke={active ? AMBER : "#fff"} strokeWidth={4} />
        <circle cx={SERVER[0] + 40} cy={SERVER[1] - 39 + i * 36} r={5} fill={(frame + i * 7) % 20 < 10 ? CYAN : AMBER} />
        <line x1={SERVER[0] - 44} y1={SERVER[1] - 39 + i * 36} x2={SERVER[0] + 10} y2={SERVER[1] - 39 + i * 36} stroke="rgba(255,255,255,0.5)" strokeWidth={3} />
      </g>
    ))}
    <Label x={SERVER[0]} y={SERVER[1] + 96} text="eta service" />
  </g>
);

const Phone: React.FC<{ eta: string; spin?: number; frame: number; flash?: number }> = ({ eta, spin, frame, flash = 0 }) => (
  <g filter="url(#glow)">
    <rect x={USER[0] - 62} y={USER[1] - 92} width={124} height={184} rx={20} fill={NAVY} stroke="#fff" strokeWidth={5} />
    <rect x={USER[0] - 52} y={USER[1] - 78} width={104} height={152} rx={10} fill={`rgba(255,176,0,${0.12 + flash * 0.5})`} />
    <text x={USER[0]} y={USER[1] - 30} fontFamily={MONO} fontSize={32} fill="rgba(255,255,255,0.8)" textAnchor="middle">eta</text>
    <text x={USER[0]} y={USER[1] + 22} fontFamily={SANS} fontWeight={800} fontSize={36} fill={AMBER} textAnchor="middle">{eta}</text>
    {spin !== undefined && <circle cx={USER[0]} cy={USER[1] + 52} r={10} fill="none" stroke={CYAN} strokeWidth={3} strokeDasharray="30 32" transform={`rotate(${frame * 14} ${USER[0]} ${USER[1] + 52})`} />}
    <Label x={USER[0]} y={USER[1] + 128} text="you · gate 1" />
  </g>
);

const Rider: React.FC<{ p: Pt; frame: number; color?: string }> = ({ p, frame, color = AMBER }) => (
  <g filter="url(#glow)">
    <circle cx={p[0]} cy={p[1]} r={16} fill={color} />
    <circle cx={p[0]} cy={p[1]} r={7} fill="#fff" />
    <Ring p={p} frame={frame} from={0} period={30} color={color} max={40} />
    <Label x={p[0]} y={p[1] - 32} text="rider" color={color} />
  </g>
);

/* the wrong answer: a guy with a stopwatch */
const StopwatchGuy: React.FC<{ frame: number }> = ({ frame }) => {
  const lt = frame - S.wrong;
  const inT = ease(clamp01(lt / 14));
  const gone = frame >= T.noGuy;
  const poof = clamp01((frame - T.noGuy) / 14);
  if (poof >= 1) return null;
  const x = 700, y = 1000;
  const bob = Math.sin(frame * 0.3) * 4;
  const hand = Math.sin(frame * 0.6) * 10;
  return (
    <g transform={`translate(${x} ${y + (1 - inT) * 60}) scale(${1 + poof * 0.6})`} opacity={(1 - poof) * inT}>
      <g stroke="#fff" strokeWidth={7} strokeLinecap="round" fill="none" filter="url(#glow)">
        <circle cx={0} cy={-150 + bob} r={34} />
        <line x1={0} y1={-116 + bob} x2={0} y2={0} />
        <line x1={0} y1={-90 + bob} x2={-70} y2={-60 + hand} />
        <line x1={0} y1={-90 + bob} x2={80} y2={-110} />
        <line x1={0} y1={0} x2={-34} y2={80} /><line x1={0} y1={0} x2={34} y2={80} />
      </g>
      {/* stopwatch */}
      <g filter="url(#glow)">
        <circle cx={120} cy={-130} r={40} fill={NAVY} stroke={AMBER} strokeWidth={6} />
        <line x1={120} y1={-130} x2={120 + Math.cos(frame * 0.35) * 28} y2={-130 + Math.sin(frame * 0.35) * 28} stroke={AMBER} strokeWidth={5} strokeLinecap="round" />
        <rect x={112} y={-186} width={16} height={14} fill={AMBER} />
      </g>
      <text x={-60} y={-40} fontFamily={MONO} fontSize={32} fill="rgba(255,255,255,0.85)" textAnchor="end">"the guy"</text>
      {gone && (
        <g stroke={RED} strokeWidth={14} strokeLinecap="round" opacity={0.9}>
          <line x1={-110} y1={-220} x2={170} y2={110} /><line x1={170} y1={-220} x2={-110} y2={110} />
        </g>
      )}
    </g>
  );
};

/* step one: history bars */
const HistoryBars: React.FC<{ frame: number }> = ({ frame }) => {
  const lt = frame - S.s1;
  if (lt < 0 || frame >= S.s2 + 12) return null;
  const fade = frame >= S.s2 ? 1 - (frame - S.s2) / 12 : 1;
  const days = ["m", "t", "w", "t", "f", "s", "s"];
  const mins = [11, 10, 12, 11, 19, 14, 9];
  const x0 = 640, y0 = 690, w = 38, gap = 14, unit = 6.2;
  const fri = frame >= T.n19;
  return (
    <g opacity={fade}>
      <text x={x0} y={500} fontFamily={MONO} fontSize={32} fill="rgba(255,255,255,0.8)">prep · last 7 days</text>
      {mins.map((m, i) => {
        const grow = ease(clamp01((lt - 10 - i * 5) / 18));
        const isFri = i === 4;
        const h = m * unit * grow * (isFri && !fri ? 11 / 19 : 1);
        return (
          <g key={i}>
            <rect x={x0 + i * (w + gap)} y={y0 - h} width={w} height={h} rx={5} fill={isFri && fri ? AMBER : "rgba(94,230,255,0.75)"} filter="url(#glow)" />
            <text x={x0 + i * (w + gap) + w / 2} y={y0 + 32} fontFamily={MONO} fontSize={32} fill={isFri && fri ? AMBER : "rgba(255,255,255,0.6)"} textAnchor="middle">{days[i]}</text>
          </g>
        );
      })}
      {fri && <text x={x0 + 4 * (w + gap) + w / 2} y={y0 - 19 * unit - 14} fontFamily={MONO} fontSize={34} fill={AMBER} textAnchor="middle" fontWeight={700}>19</text>}
    </g>
  );
};

/* step three: a swarm of past orders converging on the server */
const Swarm: React.FC<{ frame: number }> = ({ frame }) => {
  const lt = frame - S.s3;
  if (lt < 0 || frame >= S.s4 + 10) return null;
  const n = 70;
  return (
    <g>
      {Array.from({ length: n }, (_, i) => {
        const period = 50 + hash(i) * 30;
        const phase = hash(i + 1000) * period;
        const t = ((lt + phase) % period) / period;
        const cycle = Math.floor((lt + phase) / period);
        if (lt + phase < period && cycle === 0 && lt < phase) return null;
        const a = hash(i + 2000 + cycle) * Math.PI * 2;
        const rad = 380 + hash(i + 3000 + cycle) * 260;
        const sx = SERVER[0] + Math.cos(a) * rad, sy = Math.min(MAP_BOT - 20, Math.max(MAP_TOP + 20, SERVER[1] + Math.sin(a) * rad));
        const e = ease(t);
        const x = sx + (SERVER[0] - sx) * e, y = sy + (SERVER[1] - sy) * e;
        return <circle key={i} cx={x} cy={y} r={3 + (1 - t) * 3} fill={hash(i + 4000) > 0.5 ? CYAN : AMBER} opacity={0.25 + t * 0.7} />;
      })}
    </g>
  );
};

/* ---------- stat panel (amber numbers) ---------- */
const fmt = (n: number) => Math.round(n).toLocaleString("en-US");
const Panel: React.FC<{ frame: number; scene: SceneId }> = ({ frame, scene }) => {
  let label = "", value = "", sub = "", bar: React.ReactNode = null;
  let valueColor = AMBER;
  let shown = true;
  const pop = (from: number) => { const t = clamp01((frame - from) / 10); return 0.8 + 0.2 * ease(t) + (t < 1 ? (1 - t) * 0.12 : 0); };
  let scale = 1;
  switch (scene) {
    case "hook": label = "promised eta"; if (frame >= T.n28) { value = "28 min"; scale = pop(T.n28); } else { value = "…"; } sub = frame >= T.n28 + 30 ? "trust: 100%" : ""; break;
    case "question": label = "promised eta"; value = (frame >> 3) % 2 ? "28 min" : "?? min"; sub = "how though"; break;
    case "wrong": label = "method"; if (frame < T.noGuy) { value = "a guy"; valueColor = "#fff"; } else { value = "no guy"; scale = pop(T.noGuy); } sub = frame < T.noGuy ? "with a stopwatch" : "never was"; break;
    case "s1": label = "prep · biryani"; if (frame < T.n11) value = "…"; else if (frame < T.n19) { value = "11 min"; scale = pop(T.n11); sub = "weekday"; } else { value = "19 min"; scale = pop(T.n19); sub = "friday. of course."; } break;
    case "s2": { label = "rider speed"; const lt = frame - S.s2; const v = frame < T.red ? 24 + Math.sin(lt * 0.2) * 2 : interpolate(frame, [T.red, T.red + 40], [24, 9], { extrapolateRight: "clamp" }); value = `${fmt(v)} km/h`; if (frame >= T.red) { valueColor = RED; sub = "red road"; } else sub = "gps · 1 ping/s"; break; }
    case "s3": { label = "orders like yours"; const n = interpolate(frame, [T.forty - 8, T.thousand + 12], [0, 40000], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }); value = fmt(n); if (frame >= T.thousand + 12) scale = pop(T.thousand + 12); sub = "dish · hour · rain"; break; }
    case "s4": {
      label = "promise → deliver";
      if (frame < T.n30) value = "…";
      else if (frame < T.n26) { value = "30 min"; scale = pop(T.n30); }
      else { value = "26 min"; scale = pop(T.n26); sub = frame >= T.heroes ? "★ heroes" : "4 min buffer"; }
      const p = clamp01((frame - T.n30) / 20), d = clamp01((frame - T.n26) / 20);
      bar = (
        <g>
          <rect x={0} y={0} width={300} height={16} rx={8} fill="rgba(255,255,255,0.12)" />
          <rect x={0} y={0} width={300 * p} height={16} rx={8} fill={AMBER} opacity={0.9} />
          {d > 0 && <rect x={260 - 40 * (1 - d)} y={-6} width={40 + 40 * (1 - d)} height={28} rx={6} fill={NAVY} stroke={CYAN} strokeWidth={3} />}
          {d > 0 && <text x={280} y={-14} fontFamily={MONO} fontSize={32} fill={CYAN} textAnchor="middle">26</text>}
        </g>
      );
      break;
    }
    case "twist": { label = "eta · re-promised"; const lt = frame - T.twistHit; const etas = [28, 31, 27, 33, 29, 35, 24, 38, 31]; const k = Math.max(0, Math.floor(lt / 30)); value = `${etas[Math.min(k, etas.length - 1)]} min`; scale = pop(T.twistHit + k * 30); sub = k === 0 ? "" : `revision ${k}`; valueColor = k % 2 ? RED : AMBER; break; }
    case "end": { label = "you refreshed"; const n = interpolate(frame, [S.end + 10, T.n14 + 10], [0, 14], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }); value = `${fmt(n)}×`; if (frame >= T.n14 + 10) scale = pop(T.n14 + 10); sub = frame >= T.gate ? "rider: gate 2" : "still 28 min"; if (frame >= T.gate) valueColor = RED; break; }
  }
  if (!shown) return null;
  const x = 100, y = 1010;
  return (
    <g>
      <rect x={x} y={y} width={380} height={210} rx={18} fill="rgba(11,21,48,0.85)" stroke="rgba(255,176,0,0.45)" strokeWidth={2} />
      <text x={x + 24} y={y + 46} fontFamily={MONO} fontSize={32} fill="rgba(255,255,255,0.75)">{label}</text>
      <text x={x + 24} y={y + 128} fontFamily={SANS} fontWeight={800} fontSize={78} fill={valueColor} filter="url(#glow)" transform={`translate(${x + 24} ${y + 128}) scale(${scale}) translate(${-(x + 24)} ${-(y + 128)})`}>{value}</text>
      {bar ? <g transform={`translate(${x + 24} ${y + 168})`}>{bar}</g> : <text x={x + 24} y={y + 188} fontFamily={MONO} fontSize={32} fill={valueColor === RED ? RED : "rgba(255,176,0,0.85)"}>{sub}</text>}
    </g>
  );
};

/* ---------- overlays ---------- */
const Headline: React.FC<{ frame: number }> = ({ frame }) => {
  const q = frame >= S.question && frame < S.wrong;
  const pulse = q ? 0.5 + 0.5 * Math.sin((frame - S.question) * 0.35) : 0;
  const inT = ease(clamp01(frame / 18));
  return (
    <div style={{ position: "absolute", top: 100, left: 90, width: 900, fontFamily: SANS, fontWeight: 800, fontSize: 66, lineHeight: 1.06, color: "#fff", letterSpacing: -1, opacity: inT, transform: `translateY(${(1 - inT) * 20}px)`, textShadow: `0 0 ${18 + pulse * 30}px rgba(255,176,0,${0.15 + pulse * 0.5})` }}>
      how does a food app <span style={{ color: AMBER }}>know</span> when your food will arrive?
    </div>
  );
};

const Chapter: React.FC<{ frame: number; scene: SceneId }> = ({ frame, scene }) => {
  const lt = frame - S[scene];
  const t = ease(clamp01(lt / 10));
  const text = CHAPTERS[scene];
  const shown = text.slice(0, Math.ceil(text.length * clamp01(lt / 14)));
  return (
    <div style={{ position: "absolute", top: 342, left: 90, fontFamily: MONO, fontSize: 34, color: AMBER, opacity: 0.4 + 0.6 * t, transform: `translateX(${(1 - t) * -14}px)`, letterSpacing: 1 }}>
      <span style={{ display: "inline-block", width: 14, height: 14, borderRadius: 7, background: AMBER, marginRight: 14, boxShadow: `0 0 12px ${AMBER}`, opacity: 0.6 + 0.4 * Math.sin(frame * 0.25) }} />
      {shown}<span style={{ opacity: (frame >> 3) % 2 ? 1 : 0 }}>_</span>
    </div>
  );
};

/* ---------- composition ---------- */
export const Reel: React.FC = () => {
  const frame = useCurrentFrame();
  const { width, height } = useVideoConfig();
  const scene = sceneOf(frame);
  const duck = useDuck(VO, 0.45);

  // rider position: waits at restaurant until step two, rides during s2..s4, in the end scene takes the wrong road.
  const WAIT = 0.17;
  let riderPos: Pt = pointAt(P_RIDER, WAIT);
  let riderColor = AMBER;
  if (frame >= S.s2 && frame < S.end) {
    const t = frame < T.red ? interpolate(frame, [S.s2, T.red], [WAIT, 0.42]) : interpolate(frame, [T.red, S.end], [0.42, 0.72], { extrapolateRight: "clamp" });
    riderPos = pointAt(P_RIDER, t);
  } else if (frame >= S.end) { const t = ease(clamp01((frame - S.end) / 40)); riderPos = pointAt(P_WRONG, 0.72 + 0.28 * t); if (frame >= T.gate) riderColor = RED; }
  const traffic = frame >= T.red ? clamp01((frame - T.red) / 30) * (frame >= S.s3 ? clamp01(1 - (frame - S.s3) / 40) : 1) : 0;
  const crowd = frame >= S.s3 && frame < S.s4 ? clamp01((frame - S.s3) / 40) : 0;

  // phone ETA text
  let eta = "28 min";
  if (frame < T.n28) eta = "…";
  if (scene === "twist") { const k = Math.max(0, Math.floor((frame - T.twistHit) / 30)); eta = `${[28, 31, 27, 33, 29, 35, 24, 38, 31][Math.min(k, 8)]} min`; }
  if (scene === "end") eta = "28 min";
  const flash = scene === "twist" ? Math.max(0, 1 - ((frame - T.twistHit) % 30) / 10) : scene === "hook" && frame >= T.n28 ? Math.max(0, 1 - (frame - T.n28) / 12) : 0;

  const drift = { x: Math.sin(frame * 0.012) * 10, y: Math.cos(frame * 0.009) * 8 };

  // sfx schedule
  const blips: number[] = [S.hook + 40, S.hook + 70, S.question + 20, S.question + 50, S.question + 80, S.s2 + 30, S.s2 + 60, S.s2 + 90, S.s2 + 120, S.s4 + 20, S.end + 20];
  const dings = [T.n28, T.n11, T.n19, T.thousand + 12, T.n30, T.n26, T.n14];
  const ticks = [1, 2, 3, 4, 5].map((k) => T.twistHit + k * 30).filter((f) => f < S.end);

  return (
    <AbsoluteFill style={{ background: NAVY }}>
      <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} style={{ position: "absolute", top: 0, left: 0 }}>
        <defs>
          <filter id="glow" x="-50%" y="-50%" width="200%" height="200%">
            <feGaussianBlur stdDeviation="5" result="b" />
            <feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge>
          </filter>
          <clipPath id="mapClip"><rect x={0} y={MAP_TOP} width={width} height={MAP_BOT - MAP_TOP} rx={0} /></clipPath>
          <linearGradient id="mapFade" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor={NAVY} stopOpacity={1} /><stop offset="0.08" stopColor={NAVY} stopOpacity={0} />
            <stop offset="0.95" stopColor={NAVY} stopOpacity={0} /><stop offset="1" stopColor={NAVY} stopOpacity={1} />
          </linearGradient>
        </defs>
        <g clipPath="url(#mapClip)">
          <g transform={`translate(${drift.x} ${drift.y})`}>
            <Grid />
            <Heatmap frame={frame} traffic={traffic} riderPos={riderPos} crowd={crowd} />
            <Streets />
            {/* ---- scene-specific motion ---- */}
            {scene === "hook" && <Dots poly={P_ORDER} from={S.hook} dur={40} frame={frame} />}
            {scene === "hook" && <Dots poly={P_TO_REST} from={S.hook + 42} dur={28} frame={frame} color={AMBER} />}
            {scene === "hook" && <Dots poly={P_ETA} from={T.n28 - 30} dur={30} frame={frame} color={AMBER} />}
            {scene === "question" && <Dots poly={P_ORDER} from={S.question - 20} dur={40} count={3} gap={30} frame={frame} />}
            {scene === "question" && <Dots poly={P_TO_REST} from={S.question} dur={30} count={3} gap={30} frame={frame} color={AMBER} />}
            {scene === "question" && <Dots poly={P_ETA} from={S.question + 10} dur={40} count={3} gap={30} frame={frame} color={AMBER} />}
            {scene === "wrong" && <StopwatchGuy frame={frame} />}
            {scene === "s1" && <Dots poly={P_TO_REST.slice().reverse()} from={S.s1 + 10} dur={34} count={4} gap={28} frame={frame} color={AMBER} />}
            {(scene === "s2") && <Ring p={riderPos} frame={frame} from={S.s2} period={30} color={CYAN} max={90} />}
            {(scene === "s2" || scene === "s3") && <line x1={riderPos[0]} y1={riderPos[1]} x2={SERVER[0]} y2={SERVER[1]} stroke={CYAN} strokeWidth={2} strokeDasharray="8 10" strokeDashoffset={-frame * 2} opacity={0.5} />}
            {scene === "s2" && <Dots poly={[riderPos, SERVER]} from={S.s2} dur={30} count={6} gap={30} frame={frame} r={7} />}
            <Swarm frame={frame} />
            {scene === "s4" && <Dots poly={P_ETA} from={T.n30 - 24} dur={30} frame={frame} color={AMBER} />}
            {scene === "s4" && <Dots poly={P_ETA} from={T.n26 - 24} dur={30} frame={frame} color={CYAN} />}
            {scene === "twist" && <Dots poly={P_ETA} from={T.twistHit - 24} dur={24} count={6} gap={30} frame={frame} color={RED} r={11} />}
            {scene === "end" && <Dots poly={P_ORDER} from={S.end + 10} dur={14} count={14} gap={7} frame={frame} r={6} />}
            {/* traffic overlay on the rider road */}
            {traffic > 0 && <path d={pathD(P_RIDER)} stroke={RED} strokeWidth={10} fill="none" strokeLinejoin="round" strokeLinecap="round" opacity={traffic * (0.5 + 0.2 * Math.sin(frame * 0.4))} strokeDasharray="22 14" strokeDashoffset={-frame} />}
            {/* nodes */}
            <HistoryBars frame={frame} />
            <Restaurant frame={frame} active={scene === "s1"} />
            <Server frame={frame} active={scene === "s3" || scene === "s4" || scene === "twist"} />
            <Phone eta={eta} frame={frame} spin={scene === "end" ? frame : undefined} flash={flash} />
            <Rider p={riderPos} frame={frame} color={riderColor} />
            {scene === "end" && frame >= T.gate && (
              <g>
                <rect x={GATE2[0] - 70} y={GATE2[1] - 150} width={140} height={56} rx={10} fill={NAVY} stroke={RED} strokeWidth={3} />
                <text x={GATE2[0]} y={GATE2[1] - 110} fontFamily={MONO} fontSize={34} fill={RED} textAnchor="middle">gate 2</text>
                <text x={GATE2[0] + 84} y={GATE2[1] - 104 + Math.sin(frame * 0.3) * 4} fontFamily={SANS} fontWeight={800} fontSize={48} fill={RED}>?</text>
                <line x1={USER[0]} y1={USER[1] - 96} x2={GATE2[0]} y2={GATE2[1] + 20} stroke={RED} strokeWidth={3} strokeDasharray="6 8" opacity={0.7} />
                <text x={USER[0] - 72} y={(USER[1] + GATE2[1]) / 2 + 6} fontFamily={MONO} fontSize={32} fill="rgba(255,255,255,0.8)" textAnchor="end">80 m</text>
              </g>
            )}
            <Panel frame={frame} scene={scene} />
          </g>
          <rect x={0} y={MAP_TOP} width={width} height={MAP_BOT - MAP_TOP} fill="url(#mapFade)" />
        </g>
        {/* map frame line */}
        <line x1={0} y1={MAP_TOP} x2={width} y2={MAP_TOP} stroke="rgba(255,176,0,0.25)" strokeWidth={2} />
        <line x1={0} y1={MAP_BOT} x2={width} y2={MAP_BOT} stroke="rgba(255,176,0,0.25)" strokeWidth={2} />
      </svg>

      <Headline frame={frame} />
      <Chapter frame={frame} scene={scene} />
      <Captions vo={VO} top={1345} fontFamily={MONO} fontSize={42} fontWeight={700} color="#fff" highlight={AMBER} mode="word" maxWidth={900} lineHeight={1.3} textShadow="0 3px 18px rgba(0,0,0,0.7)" keyWords={["twenty-eight", "eleven", "nineteen", "forty", "thousand", "thirty", "twenty-six", "fourteen"]} />

      {/* ---- sound ---- */}
      <Voiceover slug={SLUG} />
      <Bed src={`audio/${SLUG}/pulse-bed.wav`} volume={0.2 * duck} />
      {blips.map((f, i) => <Sfx key={`b${i}`} src={`audio/${SLUG}/blip.wav`} at={f} volume={0.35} />)}
      {dings.map((f, i) => <Sfx key={`d${i}`} src="audio/ding.wav" at={f} volume={0.45} />)}
      {ticks.map((f, i) => <Sfx key={`t${i}`} src={`audio/${SLUG}/tick.wav`} at={f} volume={0.7} />)}
      <Sfx src={`audio/${SLUG}/poof.wav`} at={T.noGuy} volume={0.7} />
      <Sfx src="audio/hit.wav" at={T.twistHit} volume={0.8} />
    </AbsoluteFill>
  );
};
