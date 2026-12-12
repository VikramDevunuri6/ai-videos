import React from "react";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import vo from "./vo.json";
import { at, voDuration, type VO } from "../../lib/vo";
import { Captions } from "../../lib/Captions";
import { Bed, Sfx, Voiceover, useDuck } from "../../lib/Sound";

/* ---------- timeline (frames @30fps, derived from the voiceover) ---------- */
const FPS = 30;
const VO = vo as VO;
export const DURATION = voDuration(VO, FPS, 1.2);
const HOOK = at(VO, "hook", FPS); // finger approaches, slow push-in
const GLASS = at(VO, "glass", FPS); // cover glass peels up, electrode grid revealed
const FIELD = at(VO, "field", FPS); // hum particles run along the electrodes
const FINGER = at(VO, "finger", FPS); // glass settles, finger lands, field forms
const LOCK = at(VO, "lock", FPS); // lines light, crosshair sweeps and locks
const GLOVE = at(VO, "glove", FPS); // gloved finger taps, nothing happens
const WET = at(VO, "wet", FPS); // droplets, a dozen ghost crosshairs
const CAT = at(VO, "cat", FPS); // paw lands, five fingers
const PUNCH = at(VO, "punch", FPS); // finger returns, "walking bag of salt water"
const LOCK_AT = LOCK + 22; // crosshair snaps (ding)
const RELOCK_AT = PUNCH + 52;
const TAP0 = GLOVE + 40; // first glove tap bottoms out at TAP0 + 7, then every 28 frames
const PAW_LAND = CAT + 38;

/* ---------- look ---------- */
const CYAN = "#7fe7ff";
const SANS = "'Helvetica Neue', Helvetica, Arial, sans-serif";
const MONO = "Menlo, 'Courier New', monospace";
const W = 1080;
const H = 1920;
const CX = 540;
const CY = 830;

/* ---------- phone geometry (local units, z up out of the screen) ---------- */
const BODY_W = 640;
const BODY_H = 1280;
const BODY_R = 92;
const THICK = 64;
const SCREEN_INSET = 22;
const GLASS_INSET = 14;
const COLS = Array.from({ length: 10 }, (_, i) => -270 + i * 60);
const ROWS = Array.from({ length: 19 }, (_, j) => -540 + j * 60);
const FX = 60; // where the finger lands
const FY = -120;

/* ---------- small maths ---------- */
type P2 = { x: number; y: number };
type P3 = { x: number; y: number; p: number };
const clamp01 = (t: number) => Math.max(0, Math.min(1, t));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const seg = (f: number, a: number, b: number) => clamp01((f - a) / (b - a));
const ezIO = (t: number) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
const ezO = (t: number) => 1 - Math.pow(1 - t, 3);
const hash = (i: number) => { const s = Math.sin(i * 12.9898 + 78.233) * 43758.5453; return s - Math.floor(s); };
const pad4 = (n: number) => String(Math.max(0, Math.round(n))).padStart(4, "0");

type Cam = { s: number; tilt: number; yaw: number; look: [number, number, number]; D: number };
const proj = (c: Cam, x: number, y: number, z: number): P3 => {
  const dx = x - c.look[0], dy = y - c.look[1], dz = z - c.look[2];
  const cy = Math.cos(c.yaw), sy = Math.sin(c.yaw);
  const xr = dx * cy - dy * sy, yr = dx * sy + dy * cy;
  const ct = Math.cos(c.tilt), st = Math.sin(c.tilt);
  const yv = yr * ct + dz * st;
  const zv = -yr * st + dz * ct;
  const p = c.D / (c.D - zv);
  return { x: CX + xr * p * c.s, y: CY - yv * p * c.s, p: p * c.s };
};
const rrect = (w: number, h: number, r: number, n = 7): [number, number][] => {
  const pts: [number, number][] = [];
  const corners: [number, number, number][] = [[w / 2 - r, h / 2 - r, 0], [-w / 2 + r, h / 2 - r, Math.PI / 2], [-w / 2 + r, -h / 2 + r, Math.PI], [w / 2 - r, -h / 2 + r, 1.5 * Math.PI]];
  for (const [cx, cy, a0] of corners) for (let k = 0; k <= n; k++) { const a = a0 + (k / n) * (Math.PI / 2); pts.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]); }
  return pts;
};
const BODY = rrect(BODY_W, BODY_H, BODY_R);
const SCREEN = rrect(BODY_W - 2 * SCREEN_INSET, BODY_H - 2 * SCREEN_INSET, BODY_R - SCREEN_INSET);
const GLASSR = rrect(BODY_W - 2 * GLASS_INSET, BODY_H - 2 * GLASS_INSET, BODY_R - GLASS_INSET);
const pathOf = (pts: P2[]) => pts.map((p, i) => `${i ? "L" : "M"}${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join("") + "Z";

/* ---------- scene state ---------- */
type Src = { x: number; y: number; F: number };
type Cross = { x: number; y: number; a: number; full: boolean; colX?: number; rowY?: number };
type Droplet = { x: number; y: number; r: number; a: number; flick: number };
type State = {
  cam: Cam; lift: number; hum: number;
  finger: { x: number; y: number; z: number; on: boolean; glove: number; F: number };
  paw: { x: number; y: number; z: number; on: boolean; F: number; pads: [number, number][] };
  droplets: Droplet[]; crosses: Cross[]; sources: Src[]; sweep: { colX: number; rowY: number; a: number } | null;
};

function useScene(f: number): State {
  /* camera: a gentle push-in inside every scene, a cut between scenes */
  const drift = Math.sin(f * 0.013) * 0.02;
  let cam: Cam = { s: 0.66, tilt: 0.62, yaw: -0.3 + drift, look: [0, 0, 0], D: 2600 };
  const push = (a: number, b: number, s0: number, s1: number) => lerp(s0, s1, ezIO(seg(f, a, b)));
  if (f < GLASS) cam.s = push(0, GLASS, 0.62, 0.72);
  else if (f < FIELD) cam = { ...cam, s: push(GLASS, FIELD, 0.74, 0.8), tilt: 0.7, look: [0, 40, 60] };
  else if (f < FINGER) cam = { ...cam, s: push(FIELD, FINGER, 0.82, 0.88), tilt: 0.66, look: [0, 0, 40] };
  else if (f < LOCK) cam = { ...cam, s: push(FINGER, LOCK, 0.92, 1.0), tilt: 0.6, look: [FX, FY, 0] };
  else if (f < GLOVE) cam = { ...cam, s: push(LOCK, GLOVE, 1.02, 1.1), tilt: 0.58, look: [FX, FY, 0] };
  else if (f < WET) cam = { ...cam, s: push(GLOVE, WET, 0.9, 0.96), tilt: 0.6, look: [FX, FY, 0] };
  else if (f < CAT) cam = { ...cam, s: push(WET, CAT, 0.74, 0.8), tilt: 0.64, look: [0, 0, 0] };
  else if (f < PUNCH) cam = { ...cam, s: push(CAT, PUNCH, 0.78, 0.84), tilt: 0.62, look: [-20, 40, 0] };
  else cam = { ...cam, s: push(PUNCH, DURATION, 0.96, 0.78), tilt: 0.6, look: [FX * 0.6, FY * 0.6, 0] };

  /* cover glass lift */
  let lift = 0;
  if (f >= GLASS && f < FINGER) lift = 190 * ezIO(seg(f, GLASS, GLASS + 40));
  else if (f >= FINGER) lift = 190 * (1 - ezIO(seg(f, FINGER, FINGER + 36)));

  /* hum particles fade in during FIELD and stay */
  const hum = f < FIELD ? 0 : lerp(0, 1, ezO(seg(f, FIELD, FIELD + 30)));

  /* finger */
  let fx = FX + Math.sin(f * 0.05) * 6, fy = FY, fz = 760, on = true, glove = 0;
  if (f < GLASS) fz = lerp(760, 330, ezO(seg(f, 0, HOOK + 70)));
  else if (f < FIELD) fz = 310 + Math.sin(f * 0.08) * 14;
  else if (f < FINGER) fz = lerp(310, 240, seg(f, FIELD, FINGER));
  else if (f < GLOVE) fz = lerp(240, 18, ezIO(seg(f, FINGER + 4, FINGER + 60)));
  else if (f < WET) {
    fx = FX; glove = ezO(seg(f, GLOVE + 10, GLOVE + 30));
    if (f < TAP0) fz = lerp(18, 320, ezIO(seg(f, GLOVE, GLOVE + 20)));
    else { const t = (f - TAP0) % 28; fz = t < 14 ? 320 - 302 * Math.sin((Math.PI * t) / 14) : 320; }
  } else if (f < CAT) { const t = ezIO(seg(f, WET, WET + 26)); fx = lerp(FX, 420, t); fz = lerp(320, 950, t); glove = 1 - t; on = t < 1; }
  else if (f < PUNCH) on = false;
  else { on = f >= PUNCH + 8; fx = FX; fz = lerp(760, 18, ezIO(seg(f, PUNCH + 8, PUNCH + 48))); }
  const fingerF = on ? Math.pow(clamp01(1 - (fz - 18) / 220), 2) * (1 - glove) : 0;

  /* cat paw */
  const PR = 95;
  let PX = -20, PY = 40, pz = 800, pon = false;
  if (f >= CAT && f < PUNCH + 24) {
    pon = true;
    if (f < PUNCH) {
      pz = lerp(800, 14, ezO(seg(f, CAT + 4, PAW_LAND)));
      if (f > PAW_LAND) { const k = Math.max(0, Math.sin((f - PAW_LAND) * 0.16)); pz = 14 + 22 * k; PX += 6 * k; PY -= 4 * k; } // kneading
    } else pz = lerp(14, 900, ezIO(seg(f, PUNCH, PUNCH + 24)));
  }
  const pawF = pon ? Math.pow(clamp01(1 - (pz - 14) / 200), 2) : 0;
  const pads: [number, number][] = [[PX, PY - 0.1 * PR]];
  [-100, -65, -30, 5].forEach((deg) => { const a = (deg * Math.PI) / 180; pads.push([PX + 0.95 * PR * Math.cos(a), PY + 0.95 * PR * Math.sin(a)]); });

  /* droplets (WET only) */
  const droplets: Droplet[] = [];
  if (f >= WET && f < CAT + 20) {
    for (let i = 0; i < 12; i++) {
      const x = -230 + hash(i + 1) * 460, y = -470 + hash(i + 21) * 940, r = 16 + hash(i + 41) * 18;
      const a = ezO(seg(f, WET + 6 + i * 3, WET + 18 + i * 3)) * (1 - seg(f, CAT, CAT + 18));
      const flick = f > WET + 22 + i * 4 && Math.sin(f * 0.6 + i * 1.7) > -0.35 ? 1 : 0;
      droplets.push({ x, y, r, a, flick });
    }
  }

  /* sources that energise grid lines */
  const sources: Src[] = [];
  if (fingerF > 0) sources.push({ x: fx, y: fy, F: fingerF });
  if (pawF > 0) pads.forEach(([x, y]) => sources.push({ x, y, F: pawF }));
  droplets.forEach((d) => { if (d.flick) sources.push({ x: d.x, y: d.y, F: 0.8 * d.a }); });

  /* crosshairs */
  const crosses: Cross[] = [];
  let sweep: State["sweep"] = null;
  if (f >= LOCK && f < GLOVE) {
    if (f < LOCK_AT) sweep = { colX: lerp(-270, FX, ezO(seg(f, LOCK, LOCK + 18))), rowY: lerp(540, FY, ezO(seg(f, LOCK + 4, LOCK_AT))), a: ezO(seg(f, LOCK, LOCK + 6)) };
    else crosses.push({ x: fx, y: fy, a: 1 - seg(f, GLOVE - 10, GLOVE), full: true });
  }
  if (f >= RELOCK_AT) crosses.push({ x: fx, y: fy, a: 1, full: true });
  droplets.forEach((d, i) => { if (d.flick) crosses.push({ x: d.x, y: d.y, a: 0.7 * d.a * (0.7 + 0.3 * hash(i + f)), full: false }); });
  if (pon && f >= PAW_LAND) pads.forEach(([x, y], i) => { const a = ezO(seg(f, PAW_LAND + i * 4, PAW_LAND + 8 + i * 4)) * (1 - seg(f, PUNCH, PUNCH + 10)); if (a > 0) crosses.push({ x, y, a, full: true }); });

  return { cam, lift, hum, finger: { x: fx, y: fy, z: fz, on, glove, F: fingerF }, paw: { x: PX, y: PY, z: pz, on: pon, F: pawF, pads }, droplets, crosses, sources, sweep };
}

/* ---------- drawing ---------- */
const glassZ = (lift: number, y: number) => lift * (0.35 + 0.65 * (y + BODY_H / 2) / BODY_H);

const Phone: React.FC<{ cam: Cam }> = ({ cam }) => {
  const layers = [-THICK, -THICK * 0.75, -THICK * 0.5, -THICK * 0.25, -6];
  return (
    <g>
      {layers.map((z, i) => (
        <path key={i} d={pathOf(BODY.map(([x, y]) => proj(cam, x, y, z)))} fill={i === 0 ? "#06070a" : `rgb(${22 + i * 4},${25 + i * 4},${33 + i * 5})`} />
      ))}
      <path d={pathOf(BODY.map(([x, y]) => proj(cam, x, y, 0)))} fill="#0c0e13" stroke="url(#rim)" strokeWidth={2} />
      <path d={pathOf(SCREEN.map(([x, y]) => proj(cam, x, y, 0)))} fill="url(#screen)" />
      <clipPath id="screenclip"><path d={pathOf(SCREEN.map(([x, y]) => proj(cam, x, y, 0)))} /></clipPath>
      <rect x={0} y={0} width={W} height={H} fill="url(#sheen)" clipPath="url(#screenclip)" />
    </g>
  );
};

const Grid: React.FC<{ cam: Cam; sources: Src[]; hum: number; frame: number }> = ({ cam, sources, hum, frame }) => {
  const energy = (d: (s: Src) => number) => Math.min(1, sources.reduce((acc, s) => acc + s.F * Math.exp(-Math.pow(d(s) / 70, 2)), 0));
  const colE = COLS.map((x) => energy((s) => s.x - x));
  const rowE = ROWS.map((y) => energy((s) => s.y - y));
  const line = (a: P3, b: P3, e: number, key: string) => (
    <line key={key} x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={CYAN} strokeWidth={1.6 + 2.6 * e} opacity={0.2 + 0.8 * e} />
  );
  const cols = COLS.map((x, i) => line(proj(cam, x, -560, 0), proj(cam, x, 560, 0), colE[i], `c${i}`));
  const rows = ROWS.map((y, j) => line(proj(cam, -290, y, 0), proj(cam, 290, y, 0), rowE[j], `r${j}`));
  const hot = [
    ...COLS.map((x, i) => (colE[i] > 0.15 ? line(proj(cam, x, -560, 0), proj(cam, x, 560, 0), colE[i], `hc${i}`) : null)),
    ...ROWS.map((y, j) => (rowE[j] > 0.15 ? line(proj(cam, -290, y, 0), proj(cam, 290, y, 0), rowE[j], `hr${j}`) : null)),
  ];
  const dots: React.ReactNode[] = [];
  COLS.forEach((x, i) => ROWS.forEach((y, j) => {
    const q = proj(cam, x, y, 0);
    const e = Math.max(colE[i], rowE[j]);
    dots.push(<circle key={`d${i}-${j}`} cx={q.x} cy={q.y} r={(2.2 + 2 * e) * q.p} fill={e > 0.5 ? "#fff" : CYAN} opacity={0.35 + 0.65 * e} />);
  }));
  const parts: React.ReactNode[] = [];
  if (hum > 0) {
    COLS.forEach((x, i) => {
      const y = ((frame * 3.1 * (0.7 + hash(i)) + hash(i + 3) * 1200) % 1120) - 560;
      const q = proj(cam, x, y, 2);
      parts.push(<g key={`pc${i}`} opacity={hum}><circle cx={q.x} cy={q.y} r={13 * q.p} fill={CYAN} opacity={0.22} /><circle cx={q.x} cy={q.y} r={4 * q.p} fill="#fff" /></g>);
    });
    ROWS.forEach((y, j) => {
      if (j % 2) return;
      const x = ((frame * 2.4 * (0.7 + hash(j + 50)) + hash(j + 9) * 600) % 560) - 280;
      const q = proj(cam, x, y, 2);
      parts.push(<g key={`pr${j}`} opacity={hum}><circle cx={q.x} cy={q.y} r={13 * q.p} fill={CYAN} opacity={0.22} /><circle cx={q.x} cy={q.y} r={4 * q.p} fill="#fff" /></g>);
    });
  }
  return (
    <g>
      {cols}{rows}{dots}
      <g filter="url(#glow)">{hot}</g>
      {parts}
    </g>
  );
};

const Glass: React.FC<{ cam: Cam; lift: number }> = ({ cam, lift }) => {
  const top = GLASSR.map(([x, y]) => proj(cam, x, y, glassZ(lift, y)));
  const under = GLASSR.map(([x, y]) => proj(cam, x, y, glassZ(lift, y) - 10));
  const streak = [[-220, 626], [-130, 626], [210, -626], [120, -626]].map(([x, y]) => proj(cam, x, y, glassZ(lift, y) + 1));
  return (
    <g>
      <path d={pathOf(under)} fill="none" stroke={CYAN} strokeWidth={1.4} opacity={0.35 + 0.4 * clamp01(lift / 190)} />
      <path d={pathOf(top)} fill="rgba(170,215,255,0.07)" stroke="rgba(255,255,255,0.55)" strokeWidth={1.6} />
      <path d={pathOf(streak)} fill="rgba(255,255,255,0.06)" />
    </g>
  );
};

const Crosshair: React.FC<{ cam: Cam; c: Cross }> = ({ cam, c }) => {
  const q = proj(cam, c.x, c.y, 0);
  const ring = Array.from({ length: 28 }, (_, k) => { const a = (k / 28) * Math.PI * 2; return proj(cam, c.x + 30 * Math.cos(a), c.y + 30 * Math.sin(a), 0); });
  const tick = (x1: number, y1: number, x2: number, y2: number, key: string) => { const a = proj(cam, x1, y1, 0), b = proj(cam, x2, y2, 0); return <line key={key} x1={a.x} y1={a.y} x2={b.x} y2={b.y} />; };
  return (
    <g opacity={c.a} stroke="#fff" strokeWidth={2.4} fill="none" filter="url(#glow)">
      {c.full && (() => { const a = proj(cam, c.x, -560, 0), b = proj(cam, c.x, 560, 0), d = proj(cam, -290, c.y, 0), e = proj(cam, 290, c.y, 0); return (
        <g stroke={CYAN} strokeWidth={3} opacity={0.9}><line x1={a.x} y1={a.y} x2={b.x} y2={b.y} /><line x1={d.x} y1={d.y} x2={e.x} y2={e.y} /></g>
      ); })()}
      <path d={pathOf(ring)} />
      {tick(c.x + 16, c.y, c.x + 48, c.y, "a")}{tick(c.x - 16, c.y, c.x - 48, c.y, "b")}{tick(c.x, c.y + 16, c.x, c.y + 48, "c")}{tick(c.x, c.y - 16, c.x, c.y - 48, "d")}
      <circle cx={q.x} cy={q.y} r={4 * q.p} fill="#fff" />
    </g>
  );
};

const Finger: React.FC<{ cam: Cam; st: State; frame: number }> = ({ cam, st, frame }) => {
  const { x, y, z, on, glove, F } = st.finger;
  if (!on) return null;
  const P = proj(cam, x, y, z);
  const Q = proj(cam, x, y, glassZ(st.lift, y));
  const w = 175 * P.p;
  const B = { x: P.x + 640, y: P.y - 1040 };
  const L = Math.hypot(B.x - P.x, B.y - P.y);
  const d = { x: (B.x - P.x) / L, y: (B.y - P.y) / L };
  const n = { x: d.y, y: -d.x }; // toward top-left (the key light)
  const ang = (Math.atan2(d.y, d.x) * 180) / Math.PI;
  const ct = Math.cos(cam.tilt);
  const shadowA = 0.55 * (1 - clamp01(z / 520));
  const streams: React.ReactNode[] = [];
  if (F > 0.03) {
    for (let k = 0; k < 16; k++) {
      const sx = Math.round((x + (hash(k) - 0.5) * 240) / 60) * 60, sy = Math.round((y + (hash(k + 31) - 0.5) * 240) / 60) * 60;
      const u = (frame * 0.028 * (0.7 + hash(k + 7)) + hash(k + 3)) % 1;
      const q = proj(cam, lerp(sx, x, u), lerp(sy, y, u), u * z + Math.sin(u * Math.PI) * 50);
      streams.push(<circle key={k} cx={q.x} cy={q.y} r={(3 + 3 * (1 - u)) * q.p} fill="#fff" opacity={F * (1 - u * 0.6)} />);
    }
  }
  return (
    <g>
      {/* field footprint on the plane + shadow */}
      <ellipse cx={Q.x} cy={Q.y} rx={190 * Q.p * (0.5 + 0.5 * F)} ry={190 * Q.p * (0.5 + 0.5 * F) * ct} fill="url(#field)" opacity={F} />
      <ellipse cx={Q.x} cy={Q.y} rx={100 * Q.p} ry={100 * Q.p * ct} fill="url(#shadow)" opacity={shadowA} />
      <g fill={CYAN}>{streams}</g>
      {/* glow sphere around the tip */}
      <circle cx={P.x} cy={P.y} r={w * 1.15} fill="url(#tipglow)" opacity={F * 0.9} />
      {/* the finger */}
      <line x1={P.x} y1={P.y} x2={B.x} y2={B.y} stroke="url(#skin)" strokeWidth={w} strokeLinecap="round" />
      <line x1={P.x + n.x * 0.3 * w} y1={P.y + n.y * 0.3 * w} x2={B.x + n.x * 0.3 * w} y2={B.y + n.y * 0.3 * w} stroke="rgba(255,255,255,0.16)" strokeWidth={w * 0.16} strokeLinecap="round" />
      <g opacity={1 - glove}>
        <ellipse cx={P.x + d.x * 0.8 * w} cy={P.y + d.y * 0.8 * w} rx={0.42 * w} ry={0.3 * w} transform={`rotate(${ang} ${P.x + d.x * 0.8 * w} ${P.y + d.y * 0.8 * w})`} fill="rgba(255,236,228,0.5)" stroke="rgba(255,255,255,0.4)" strokeWidth={1.5} />
        {[0.2, 0.3, 0.4].map((r) => <circle key={r} cx={P.x + d.x * 0.3 * w} cy={P.y + d.y * 0.3 * w} r={r * w} fill="none" stroke="rgba(60,20,10,0.18)" strokeWidth={1.5} />)}
      </g>
      {/* wool glove */}
      {glove > 0 && (
        <g opacity={glove}>
          <line x1={P.x} y1={P.y} x2={P.x + d.x * 2.4 * w} y2={P.y + d.y * 2.4 * w} stroke="#5d6170" strokeWidth={w * 1.14} strokeLinecap="round" />
          <line x1={P.x} y1={P.y} x2={P.x + d.x * 2.4 * w} y2={P.y + d.y * 2.4 * w} stroke="rgba(255,255,255,0.1)" strokeWidth={w * 1.14} strokeLinecap="round" strokeDasharray={`${0.09 * w} ${0.12 * w}`} />
          <line x1={P.x + d.x * 2.3 * w} y1={P.y + d.y * 2.3 * w} x2={P.x + d.x * 3.05 * w} y2={P.y + d.y * 3.05 * w} stroke="#464a57" strokeWidth={w * 1.26} strokeLinecap="butt" />
          <line x1={P.x + n.x * 0.28 * w} y1={P.y + n.y * 0.28 * w} x2={P.x + d.x * 2.3 * w + n.x * 0.28 * w} y2={P.y + d.y * 2.3 * w + n.y * 0.28 * w} stroke="rgba(255,255,255,0.12)" strokeWidth={w * 0.14} strokeLinecap="round" />
        </g>
      )}
    </g>
  );
};

const Paw: React.FC<{ cam: Cam; st: State; frame: number }> = ({ cam, st, frame }) => {
  const { x, y, z, on, pads } = st.paw;
  if (!on) return null;
  const R = 95;
  const P = proj(cam, x, y, z);
  const Q = proj(cam, x, y, 0);
  const ct = Math.cos(cam.tilt);
  const B = { x: P.x - 620, y: P.y - 1040 };
  const fur = Array.from({ length: 40 }, (_, k) => { const a = (k / 40) * Math.PI * 2; const r = R * (1.3 + 0.07 * Math.sin(k * 5 + frame * 0.15)); return proj(cam, x + r * Math.cos(a), y + r * Math.sin(a), z); });
  const shadowA = 0.5 * (1 - clamp01(z / 520));
  return (
    <g>
      <ellipse cx={Q.x} cy={Q.y} rx={150 * Q.p} ry={150 * Q.p * ct} fill="url(#shadow)" opacity={shadowA} />
      <line x1={P.x} y1={P.y} x2={B.x} y2={B.y} stroke="#e9dcc6" strokeWidth={2.3 * R * P.p} strokeLinecap="round" />
      <line x1={P.x - 0.3 * R * P.p} y1={P.y - 0.3 * R * P.p} x2={B.x} y2={B.y} stroke="rgba(255,255,255,0.18)" strokeWidth={0.5 * R * P.p} strokeLinecap="round" />
      <path d={pathOf(fur)} fill="#efe4d2" />
      {pads.map(([px, py], i) => { const q = proj(cam, px, py, z); const r = (i === 0 ? 0.58 : 0.27) * R * q.p; return <ellipse key={i} cx={q.x} cy={q.y} rx={r} ry={(i === 0 ? 0.85 : 1) * r * (0.6 + 0.4 * ct)} fill="#f0a4b1" stroke="#cf8290" strokeWidth={1.5} />; })}
    </g>
  );
};

const Droplets: React.FC<{ cam: Cam; st: State }> = ({ cam, st }) => (
  <g>
    {st.droplets.map((d, i) => {
      if (d.a <= 0) return null;
      const q = proj(cam, d.x, d.y, 2);
      const r = d.r * q.p * (0.6 + 0.4 * d.a);
      return (
        <g key={i} opacity={d.a}>
          <ellipse cx={q.x} cy={q.y} rx={r} ry={r * Math.cos(cam.tilt)} fill="rgba(170,225,255,0.22)" stroke="rgba(255,255,255,0.6)" strokeWidth={1.4} />
          <ellipse cx={q.x - r * 0.35} cy={q.y - r * 0.3} rx={r * 0.22} ry={r * 0.14} fill="rgba(255,255,255,0.8)" />
        </g>
      );
    })}
  </g>
);

/* thin white labels with leader lines; text ≥ 34 px, kept inside the safe area */
const Label: React.FC<{ anchor: P2; side: "left" | "right"; dy: number; lines: string[]; start: number; end?: number; mono?: boolean; frame: number; color?: string; shake?: number }> =
  ({ anchor, side, dy, lines, start, end, mono, frame, color = "rgba(255,255,255,0.92)", shake = 0 }) => {
    if (frame < start || (end !== undefined && frame >= end)) return null;
    const prog = ezO(seg(frame, start, start + 14));
    const tOp = ezO(seg(frame, start + 8, start + 22)) * (end === undefined ? 1 : 1 - seg(frame, end - 8, end));
    const size = mono ? 36 : 34;
    const textW = Math.max(...lines.map((l) => l.length)) * (mono ? size * 0.62 : size * 0.52);
    const right = side === "right";
    let ex = right ? Math.min(anchor.x + 200, 976 - textW - 40) : Math.max(anchor.x - 200, 104 + textW + 40);
    const ey = Math.max(130, Math.min(1340 - 44 * (lines.length - 1), anchor.y + dy));
    const sx = ex + (right ? 28 : -28);
    const tx = sx + (right ? 10 : -10) + Math.sin(frame * 2.1) * shake;
    const mx = lerp(anchor.x, ex, Math.min(1, prog * 1.4)), my = lerp(anchor.y, ey, Math.min(1, prog * 1.4));
    const stub = clamp01((prog - 0.6) / 0.4);
    return (
      <g>
        <circle cx={anchor.x} cy={anchor.y} r={5} fill="#fff" opacity={Math.min(1, prog * 3)} />
        <circle cx={anchor.x} cy={anchor.y} r={11} fill="none" stroke="#fff" strokeWidth={1.2} opacity={0.5 * Math.min(1, prog * 3)} />
        <line x1={anchor.x} y1={anchor.y} x2={mx} y2={my} stroke="#fff" strokeWidth={1.4} opacity={0.75} />
        <line x1={ex} y1={ey} x2={lerp(ex, sx, stub)} y2={ey} stroke="#fff" strokeWidth={1.4} opacity={0.75} />
        <g fontFamily={mono ? MONO : SANS} fontSize={size} fontWeight={mono ? 400 : 300} letterSpacing={mono ? 0 : 1.5} fill={color} textAnchor={right ? "start" : "end"} opacity={tOp}>
          {lines.map((l, i) => <text key={i} x={tx} y={ey + 12 + i * 44}>{l}</text>)}
        </g>
      </g>
    );
  };

const Labels: React.FC<{ st: State; frame: number }> = ({ st, frame }) => {
  const f = frame;
  const cam = st.cam;
  const tip = proj(cam, st.finger.x, st.finger.y, st.finger.z);
  const foot = proj(cam, st.finger.x, st.finger.y, 0);
  const xStr = `X ${pad4(f < LOCK_AT ? hash(f * 3) * 1080 : 648)}`;
  const yStr = `Y ${pad4(f < LOCK_AT ? hash(f * 7 + 1) * 2340 : 1404)}`;
  const taps = f < TAP0 + 7 ? 0 : Math.floor((f - TAP0 - 7) / 28) + 1;
  const tapShake = (f - TAP0 - 7) % 28 < 8 && f >= TAP0 + 7 ? 5 : 0;
  const ghostN = f < WET + 22 ? 0 : Math.min(12, Math.floor((f - WET - 22) / 3) + 1);
  const ghostShown = f > WET + 60 ? 11 + Math.floor(hash(Math.floor(f / 5)) * 3) : ghostN;
  const pawN = f < PAW_LAND ? 0 : Math.min(5, Math.floor((f - PAW_LAND) / 4) + 1);
  const padQ = proj(cam, st.paw.pads[2][0], st.paw.pads[2][1], 0);
  const drop0 = st.droplets[0] ? proj(cam, st.droplets[0].x, st.droplets[0].y, 0) : foot;
  return (
    <g>
      {/* hook / glass / field */}
      <Label frame={f} start={HOOK + 24} end={GLASS + 40} anchor={proj(cam, -200, 430, glassZ(st.lift, 430))} side="left" dy={-130} lines={["cover glass · 0.7 mm"]} />
      <Label frame={f} start={GLASS + 36} end={FIELD + 26} anchor={proj(cam, -90, -60, 0)} side="left" dy={110} lines={["electrode grid", "invisible, under the glass"]} />
      <Label frame={f} start={FIELD + 20} end={FINGER + 30} anchor={proj(cam, -150, 240, 2)} side="left" dy={-170} lines={["electric field", "a few volts, always on"]} />
      {/* finger / lock */}
      <Label frame={f} start={FINGER + 40} end={LOCK} anchor={{ x: tip.x - 60 * tip.p, y: tip.y + 20 }} side="left" dy={-240} lines={["charge pulled", "into the finger"]} />
      <Label frame={f} start={LOCK + 2} end={GLOVE} mono anchor={{ x: foot.x, y: foot.y }} side="left" dy={170} lines={f < LOCK_AT ? [xStr, yStr] : [xStr, yStr, "LOCKED"]} color={f < LOCK_AT ? "rgba(255,255,255,0.9)" : CYAN} />
      {/* glove */}
      <Label frame={f} start={GLOVE + 26} end={WET} anchor={{ x: tip.x + 50 * tip.p, y: tip.y - 50 * tip.p }} side="left" dy={-180} lines={["wool glove", "insulator"]} />
      <Label frame={f} start={GLOVE + 34} end={WET} mono anchor={{ x: foot.x, y: foot.y }} side="left" dy={170} lines={["X ----", "Y ----", `TOUCHES ${taps > 0 ? taps : 0} → 0`]} shake={tapShake} />
      {/* wet */}
      <Label frame={f} start={WET + 26} end={CAT} anchor={drop0} side="right" dy={-120} lines={["water", "conductive"]} />
      <Label frame={f} start={WET + 22} end={CAT} mono anchor={proj(cam, 0, -560, 0)} side="left" dy={110} lines={[`FINGERS ${String(ghostShown).padStart(2, " ")}`, ghostShown > 10 ? "PANIC" : "?"]} color={ghostShown > 10 ? CYAN : "rgba(255,255,255,0.9)"} />
      {/* cat */}
      <Label frame={f} start={PAW_LAND + 24} end={PUNCH} anchor={padQ} side="right" dy={120} lines={["paw pads", "conductive"]} />
      <Label frame={f} start={PAW_LAND + 4} end={PUNCH} mono anchor={proj(cam, 270, -420, 0)} side="right" dy={150} lines={[`FINGERS ${pawN}`, ...(f > PAW_LAND + 60 ? ["USER: CAT", "CALIBRATION OK"] : [])]} color={CYAN} />
      {/* punch */}
      <Label frame={f} start={RELOCK_AT} mono anchor={{ x: foot.x, y: foot.y }} side="left" dy={170} lines={["X 0648", "Y 1404", "LOCKED"]} color={CYAN} />
      <Label frame={f} start={PUNCH + 92} anchor={{ x: tip.x + 60 * tip.p, y: tip.y - 60 * tip.p }} side="left" dy={-190} lines={["human", "sixty percent salt water"]} />
    </g>
  );
};

const Dust: React.FC<{ frame: number }> = ({ frame }) => (
  <g fill="#fff">
    {Array.from({ length: 36 }, (_, i) => {
      const x = hash(i) * W + Math.sin(frame * 0.01 + i) * 20;
      const y = (hash(i + 99) * H + frame * 0.3 * (0.4 + hash(i + 7))) % H;
      return <circle key={i} cx={x} cy={y} r={1.4 + hash(i + 3) * 1.8} opacity={0.08 + 0.1 * (0.5 + 0.5 * Math.sin(frame * 0.1 + i))} />;
    })}
  </g>
);

/* ---------- sound ---------- */
const SoundTrack: React.FC = () => {
  const duck = useDuck(VO, 0.55);
  const slug = "05-cinematic-3d-closeup";
  const whoosh = (f: number, k: string) => <Sfx key={k} src={`audio/${slug}/whoosh.wav`} at={f - 10} volume={0.4} />;
  const tick = (f: number, k: string, v = 0.6) => <Sfx key={k} src={`audio/${slug}/tick.wav`} at={f} volume={v} />;
  return (
    <>
      <Voiceover slug={slug} />
      <Bed src={`audio/${slug}/pad.wav`} volume={0.3 * duck} />
      {[GLASS, FIELD, FINGER, GLOVE, WET, CAT, PUNCH].map((f, i) => whoosh(f, `w${i}`))}
      {/* lock: lines light up, then the ding */}
      {[LOCK + 4, LOCK + 10, LOCK + 16].map((f, i) => tick(f, `lt${i}`))}
      <Sfx src="audio/ding.wav" at={LOCK_AT} volume={0.7} />
      {/* glove taps: dull thuds, no tick */}
      {[0, 1, 2, 3].map((k) => <Sfx key={`tap${k}`} src="audio/hit.wav" at={TAP0 + 7 + k * 28 - 24} volume={0.35} />)}
      {/* wet: glitch burst as the ghosts appear */}
      <Sfx src={`audio/${slug}/zap.wav`} at={WET + 22} volume={0.55} />
      <Sfx src={`audio/${slug}/zap.wav`} at={WET + 62} volume={0.35} />
      {/* cat: paw lands, five ticks */}
      <Sfx src={`audio/${slug}/paw.wav`} at={PAW_LAND} volume={0.65} />
      {[0, 1, 2, 3, 4].map((k) => tick(PAW_LAND + 2 + k * 4, `pt${k}`, 0.5))}
      {/* punch: relock ding */}
      {[RELOCK_AT - 12, RELOCK_AT - 6].map((f, i) => tick(f, `rt${i}`))}
      <Sfx src="audio/ding.wav" at={RELOCK_AT} volume={0.7} />
    </>
  );
};

/* ---------- composition ---------- */
export const Reel: React.FC = () => {
  const frame = useCurrentFrame();
  const st = useScene(frame);
  const cam = st.cam;
  const tip = st.finger.on ? proj(cam, st.finger.x, st.finger.y, st.finger.z) : { x: 0, y: 0, p: 1 };
  const B = { x: tip.x + 640, y: tip.y - 1040 };
  return (
    <AbsoluteFill style={{ background: "#04060a" }}>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: "absolute", top: 0, left: 0 }}>
        <defs>
          <radialGradient id="bg" cx="50%" cy="42%" r="70%"><stop offset="0%" stopColor="#111a2a" /><stop offset="100%" stopColor="#04060a" /></radialGradient>
          <linearGradient id="rim" gradientUnits="userSpaceOnUse" x1={0} y1={0} x2={W} y2={H}><stop offset="0%" stopColor="rgba(255,255,255,0.9)" /><stop offset="55%" stopColor="rgba(255,255,255,0.25)" /><stop offset="100%" stopColor="rgba(127,231,255,0.5)" /></linearGradient>
          <linearGradient id="screen" gradientUnits="userSpaceOnUse" x1={0} y1={0} x2={W} y2={H}><stop offset="0%" stopColor="#0f1725" /><stop offset="100%" stopColor="#05080e" /></linearGradient>
          <radialGradient id="sheen" gradientUnits="userSpaceOnUse" cx={260} cy={420} r={720}><stop offset="0%" stopColor="rgba(255,255,255,0.12)" /><stop offset="100%" stopColor="rgba(255,255,255,0)" /></radialGradient>
          <radialGradient id="field"><stop offset="0%" stopColor={CYAN} stopOpacity={0.75} /><stop offset="45%" stopColor={CYAN} stopOpacity={0.25} /><stop offset="100%" stopColor={CYAN} stopOpacity={0} /></radialGradient>
          <radialGradient id="tipglow"><stop offset="0%" stopColor="#ffffff" stopOpacity={0.6} /><stop offset="35%" stopColor={CYAN} stopOpacity={0.45} /><stop offset="100%" stopColor={CYAN} stopOpacity={0} /></radialGradient>
          <radialGradient id="shadow"><stop offset="0%" stopColor="#000" stopOpacity={0.9} /><stop offset="100%" stopColor="#000" stopOpacity={0} /></radialGradient>
          <linearGradient id="skin" gradientUnits="userSpaceOnUse" x1={tip.x} y1={tip.y} x2={B.x} y2={B.y}><stop offset="0%" stopColor="#f6cdb4" /><stop offset="18%" stopColor="#e2ad93" /><stop offset="100%" stopColor="#6f4536" /></linearGradient>
          <filter id="glow" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="7" result="b" /><feMerge><feMergeNode in="b" /><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge></filter>
        </defs>
        <rect width={W} height={H} fill="url(#bg)" />
        <Dust frame={frame} />
        <Phone cam={cam} />
        <Grid cam={cam} sources={st.sources} hum={st.hum} frame={frame} />
        {st.sweep && (() => { const a = proj(cam, st.sweep.colX, -560, 0), b = proj(cam, st.sweep.colX, 560, 0), c = proj(cam, -290, st.sweep.rowY, 0), d = proj(cam, 290, st.sweep.rowY, 0); return (
          <g stroke={CYAN} strokeWidth={3} opacity={st.sweep.a} filter="url(#glow)"><line x1={a.x} y1={a.y} x2={b.x} y2={b.y} /><line x1={c.x} y1={c.y} x2={d.x} y2={d.y} /></g>
        ); })()}
        <Glass cam={cam} lift={st.lift} />
        {st.crosses.map((c, i) => <Crosshair key={i} cam={cam} c={c} />)}
        <Droplets cam={cam} st={st} />
        <Finger cam={cam} st={st} frame={frame} />
        <Paw cam={cam} st={st} frame={frame} />
        <Labels st={st} frame={frame} />
      </svg>
      <Captions vo={VO} top={1400} fontFamily={SANS} fontWeight={500} fontSize={44} color="#fff" highlight={CYAN} mode="word" maxWidth={900} lineHeight={1.25} textShadow="0 2px 18px rgba(0,0,0,0.8)" />
      <SoundTrack />
    </AbsoluteFill>
  );
};
