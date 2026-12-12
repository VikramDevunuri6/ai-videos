import React from "react";
import { AbsoluteFill, interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import vo from "./vo.json";
import { at, voDuration } from "../../lib/vo";
import { Captions } from "../../lib/Captions";
import { Bed, Sfx, Voiceover, useDuck } from "../../lib/Sound";

/* ---------- timeline ---------- */
const FPS = 30;
export const DURATION = voDuration(vo, FPS, 1.2);
const SLUG = "04-doodles-on-photos";
const HAND = "'Marker Felt', 'Bradley Hand', 'Chalkboard', 'Comic Sans MS', cursive";
const INK = "#1b1b1b";

// voice-timed beats
const T = {
  hook: at(vo, "hook", FPS),
  work: at(vo, "work", FPS),
  dream: at(vo, "dream", FPS),
  look: at(vo, "look", FPS),
  business: at(vo, "business", FPS),
  slip: at(vo, "slip", FPS),
  empire: at(vo, "empire", FPS),
  success: at(vo, "success", FPS),
  look2: at(vo, "look2", FPS),
  punch: at(vo, "punch", FPS),
};
const wordFrame = (lineId: string, re: RegExp) => {
  const l = vo.lines.find((x) => x.id === lineId)!;
  const w = l.words.find((x) => re.test(x.w)) ?? l.words[0];
  return Math.round(w.start * FPS);
};
// captions: hide each line before the next one starts (the shared Captions keeps a line up 0.45 s past its end)
const CAP_VO = { ...vo, lines: vo.lines.map((l, i) => ({ ...l, end: Math.min(l.end, (vo.lines[i + 1]?.start ?? Infinity) - 0.5) })) };
const SLIP_AT = wordFrame("slip", /slip/i);
const DING_AT = wordFrame("success", /success/i);
const HIT_AT = wordFrame("punch", /charger/i);

/* ---------- geometry ---------- */
type Pt = [number, number];
const LEDGE = { work: 1560, dream: 1340, business: 1120, empire: 900, success: 690 };
const face = (y: number) => 640 + (LEDGE.work - y) * 0.1; // left edge of the cliff at height y
const CHARGER: Pt = [330, 1548];

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const clamp01 = (t: number) => Math.max(0, Math.min(1, t));
const ease = (t: number) => { const u = clamp01(t); return u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2; };
const seg = (f: number, a: number, b: number) => clamp01((f - a) / (b - a));

/* ---------- hand-drawn line helpers ---------- */
const boil = (frame: number) => Math.floor(frame / 3); // redraw the lines at 10 fps like real pencil animation
const jit = (b: number, i: number, amp: number): Pt => [
  Math.sin(b * 12.9898 + i * 78.233) * amp,
  Math.cos(b * 7.233 + i * 31.17 + 2) * amp,
];
/** Wobbly polyline through points (each segment split in 3 so the middle wobbles too). */
const wline = (pts: Pt[], b: number, seed: number, amp = 1.3) => {
  const out: string[] = [];
  let k = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, ay] = pts[i], [bx, by] = pts[i + 1];
    for (let s = 0; s < 3; s++) {
      const t = s / 3; const [jx, jy] = jit(b, seed * 97 + k++, amp);
      out.push(`${out.length ? "L" : "M"}${(lerp(ax, bx, t) + jx).toFixed(1)} ${(lerp(ay, by, t) + jy).toFixed(1)}`);
    }
  }
  const [lx, ly] = pts[pts.length - 1]; const [jx, jy] = jit(b, seed * 97 + k, amp);
  out.push(`L${(lx + jx).toFixed(1)} ${(ly + jy).toFixed(1)}`);
  return out.join(" ");
};
/** Wobbly closed blob: ellipse centre (cx,cy), radii rx, ry. */
const wblob = (cx: number, cy: number, rx: number, ry: number, b: number, seed: number, amp = 1.2, n = 36) => {
  const out: string[] = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2; const [jx, jy] = jit(b, seed * 131 + i, amp);
    out.push(`${i ? "L" : "M"}${(cx + Math.cos(a) * rx + jx).toFixed(1)} ${(cy + Math.sin(a) * ry + jy).toFixed(1)}`);
  }
  return out.join(" ") + " Z";
};
const wrect = (x: number, y: number, w: number, h: number, b: number, seed: number) =>
  wline([[x, y], [x + w, y], [x + w, y + h], [x, y + h], [x, y]], b, seed, 1.1);

/* ---------- Doug ---------- */
type Face = "smile" | "grin" | "worry" | "shock" | "flat";
type Doug = {
  x: number; y: number; dir: 1 | -1; rot: number;
  look: Pt; face: Face;
  handA: Pt; handB: Pt; footA: Pt; footB: Pt; // local coords, feet at (0,0), +x = facing direction
  visible: boolean; scale: number;
  sweat: boolean; stars: number; marks: string; // small doodles around the head
  blink: boolean;
};
const STAND = { handA: [-40, -48] as Pt, handB: [40, -48] as Pt, footA: [-16, 0] as Pt, footB: [16, 0] as Pt };

function dougAt(frame: number): Doug {
  const f = frame;
  const d: Doug = { x: 470, y: LEDGE.work, dir: 1, rot: 0, look: [0, 0], face: "smile", ...STAND, visible: true, scale: 1, sweat: false, stars: 0, marks: "", blink: (f % 97) < 4 };
  const sw = Math.sin(f * 0.55);
  const climbing = (y0: number, y1: number, a: number, b: number) => {
    const t = ease(seg(f, a, b));
    d.y = lerp(y0, y1, t); d.x = face(d.y) - 38; d.dir = 1;
    d.handA = [-26, -158 + sw * 22]; d.handB = [30, -158 - sw * 22];
    d.footA = [-30, -14 + sw * 14]; d.footB = [28, -14 - sw * 14];
    d.look = [0.6, -0.8];
  };
  const standOn = (y: number) => { d.y = y; d.x = face(y) - 100; d.dir = 1; d.look = [0.3, -0.3]; };
  const popOnto = (y: number, a: number, b: number) => {
    const t = ease(seg(f, a, b));
    d.y = lerp(y + 60, y, t) - Math.sin(t * Math.PI) * 50; d.x = lerp(face(y) - 38, face(y) - 100, t);
    d.handA = [-40, -140]; d.handB = [40, -140]; d.footA = [-16, -8]; d.footB = [16, -8];
  };

  if (f < T.hook) {
    d.scale = ease(seg(f, 0, T.hook)); // sketched in
    d.visible = f > 1;
  } else if (f < T.work) {
    // hook: stands by his desk, waves at the camera
    const wave = Math.sin((f - T.hook) * 0.5) * 20;
    d.handB = [48, -128 + wave * 0.2]; d.handA = [-40, -48];
    d.rot = Math.sin((f - T.hook) * 0.5) * 3;
    d.look = [-0.1, 0.1]; d.face = "grin";
  } else if (f < T.dream) {
    // work: walk to the cliff, start climbing to "dream"
    const walkEnd = T.work + 16;
    if (f < walkEnd) {
      const t = seg(f, T.work, walkEnd);
      d.x = lerp(470, face(LEDGE.work) - 38, t); d.y = LEDGE.work - Math.abs(Math.sin(t * Math.PI * 3)) * 10;
      d.footA = [-16 + Math.sin(f * 0.9) * 14, 0]; d.footB = [16 - Math.sin(f * 0.9) * 14, 0];
      d.look = [0.8, -0.2];
    } else climbing(LEDGE.work, LEDGE.dream, walkEnd, T.dream - 6);
    if (f >= T.dream - 6) popOnto(LEDGE.dream, T.dream - 6, T.dream);
  } else if (f < T.look) {
    standOn(LEDGE.dream);
    const t = seg(f, T.dream, T.dream + 14);
    const up = ease(t) * (1 - ease(seg(f, T.look - 20, T.look - 4)));
    d.handA = [-40, -48 - 100 * up]; d.handB = [40, -48 - 100 * up];
    d.face = "grin"; d.look = [0.2, -0.7];
    d.rot = Math.sin(f * 0.4) * 2;
  } else if (f < T.business) {
    // look: climbs toward "business" but keeps checking the drop
    const a = T.look + 6, b = T.business - 6;
    climbing(LEDGE.dream, LEDGE.business, a, b);
    const cyc = (f - T.look) % 26; // one look back every ~0.9 s
    const back = cyc < 11 ? Math.sin((cyc / 11) * Math.PI) : 0;
    d.rot = -back * 28; d.look = [lerp(0.6, -0.9, back), lerp(-0.8, 0.9, back)];
    d.face = back > 0.5 ? "worry" : "flat";
    d.marks = back > 0.5 ? "?" : "";
    if (f >= b) popOnto(LEDGE.business, b, T.business);
  } else if (f < T.slip) {
    standOn(LEDGE.business);
    d.look = [0.4, -0.4]; d.face = "smile";
    d.handB = [44, -60 - ease(seg(f, T.business + 4, T.business + 14)) * 30]; // holds the briefcase
    d.rot = Math.sin(f * 0.3) * 2;
  } else if (f < T.empire) {
    // slip: starts the climb, loses grip, drops, hangs on
    const drop = SLIP_AT, catchAt = SLIP_AT + 13;
    if (f < drop) climbing(LEDGE.business, LEDGE.business - 110, T.slip + 2, drop);
    else if (f < catchAt) {
      const t = seg(f, drop, catchAt);
      d.y = LEDGE.business - 110 + t * t * 150; d.x = face(d.y) - 38 + Math.sin(t * 20) * 6;
      d.handA = [-50 - t * 20, -150 + Math.sin(f * 2) * 20]; d.handB = [50, -150 - Math.sin(f * 2) * 20];
      d.footA = [-40, -20 + Math.sin(f * 1.7) * 20]; d.footB = [40, -20 - Math.sin(f * 1.7) * 20];
      d.face = "shock"; d.look = [-0.3, 1]; d.rot = -t * 25; d.marks = "!";
    } else {
      d.y = LEDGE.business + 40; d.x = face(d.y) - 38;
      d.handA = [-24, -168]; d.handB = [28, -168];
      d.footA = [-20 + Math.sin(f * 0.6) * 14, -6]; d.footB = [18 - Math.sin(f * 0.6) * 14, -2];
      d.face = "worry"; d.look = [0.2, -1]; d.sweat = true; d.rot = Math.sin(f * 0.6) * 3;
    }
  } else if (f < T.success) {
    // empire: climbs the whole way up anyway
    const b = T.empire + 46;
    if (f < b) { climbing(LEDGE.business + 40, LEDGE.empire, T.empire, b); d.face = "flat"; d.sweat = f < T.empire + 20; }
    else if (f < b + 6) popOnto(LEDGE.empire, b, b + 6);
    else { standOn(LEDGE.empire); d.face = "grin"; d.look = [0.3, -0.6]; d.rot = Math.sin(f * 0.4) * 2; }
  } else if (f < T.look2) {
    // success: sprints up the last stretch, stands on top
    const b = T.success + 22;
    if (f < b) { climbing(LEDGE.empire, LEDGE.success, T.success, b); d.face = "grin"; }
    else if (f < b + 6) popOnto(LEDGE.success, b, b + 6);
    else {
      d.y = LEDGE.success; d.x = face(LEDGE.success) + 10; d.face = "grin";
      const bounce = Math.abs(Math.sin((f - b) * 0.35)) * 14;
      d.y -= bounce;
      d.handA = [-44, -150 - bounce * 0.5]; d.handB = [44, -150 - bounce * 0.5];
      d.look = [-0.2, -0.5]; d.stars = Math.min(1, (f - b - 6) / 10);
    }
    d.x = Math.max(d.x, f >= b ? face(LEDGE.success) + 10 : d.x);
  } else if (f < T.punch) {
    // look2: one last look down
    d.y = LEDGE.success; d.x = face(LEDGE.success) + 10; d.dir = -1;
    const t = ease(seg(f, T.look2, T.look2 + 14));
    d.rot = -t * 30; d.look = [-0.9 * t, 0.9 * t]; d.face = t > 0.6 ? "flat" : "smile";
    d.handA = [-40, -48]; d.handB = [40, -48]; d.stars = 1 - t;
    d.marks = f > T.look2 + 22 ? "!" : "";
  } else {
    // punch: he sees the charger
    d.y = LEDGE.success; d.x = face(LEDGE.success) + 10; d.dir = -1;
    d.rot = -30 + Math.sin(f * 1.3) * 2; d.look = [-0.9, 0.9]; d.face = "shock";
    d.handA = [-56, -118]; d.handB = [56, -118]; // hands on head
    d.sweat = true;
  }
  return d;
}

const DougSprite: React.FC<{ d: Doug; b: number }> = ({ d, b }) => {
  if (!d.visible) return null;
  const sx = d.dir;
  const eyeY = -92, eyeDX = 15, eyeShift = 7;
  const eyes = [-1, 1].map((s) => [eyeShift + s * eyeDX, eyeY] as Pt);
  const mouth = (() => {
    switch (d.face) {
      case "grin": return <path d={wline([[-10, -62], [0, -52], [12, -62]], b, 7)} fill="#fff" stroke={INK} strokeWidth={3} />;
      case "smile": return <path d={wline([[-6, -60], [4, -55], [14, -60]], b, 7)} fill="none" stroke={INK} strokeWidth={3} />;
      case "worry": return <path d={wline([[-8, -55], [-2, -60], [4, -55], [10, -60]], b, 7, 0.8)} fill="none" stroke={INK} strokeWidth={3} />;
      case "shock": return <path d={wblob(4, -56, 9, 13, b, 9, 0.8, 16)} fill={INK} stroke={INK} strokeWidth={3} />;
      default: return <path d={wline([[-6, -58], [12, -58]], b, 7)} fill="none" stroke={INK} strokeWidth={3} />;
    }
  })();
  return (
    <g transform={`translate(${d.x} ${d.y}) rotate(${d.rot * sx}) scale(${d.scale * sx} ${d.scale})`}>
      {/* soft contact shadow */}
      <ellipse cx={0} cy={2} rx={36} ry={7} fill="rgba(0,0,0,0.25)" filter="url(#soft)" />
      {/* limbs behind the body */}
      <g stroke={INK} strokeWidth={3.5} strokeLinecap="round" fill="none">
        <path d={wline([[-14, -24], d.footA], b, 1)} />
        <path d={wline([[14, -24], d.footB], b, 2)} />
        <path d={wline([[-28, -74], d.handA], b, 3)} />
        <path d={wline([[28, -74], d.handB], b, 4)} />
      </g>
      {/* hands and feet */}
      <g fill="#fff" stroke={INK} strokeWidth={3}>
        <path d={wblob(d.handA[0], d.handA[1], 8, 8, b, 11, 0.8, 12)} />
        <path d={wblob(d.handB[0], d.handB[1], 8, 8, b, 12, 0.8, 12)} />
        <path d={wblob(d.footA[0], d.footA[1] - 3, 13, 7, b, 13, 0.8, 12)} />
        <path d={wblob(d.footB[0], d.footB[1] - 3, 13, 7, b, 14, 0.8, 12)} />
      </g>
      {/* body */}
      <path d={wblob(0, -78, 38, 58, b, 5)} fill="#fff" stroke={INK} strokeWidth={3.5} strokeLinejoin="round" />
      {/* eyes */}
      {eyes.map((e, i) => (
        <g key={i}>
          {d.blink ? (
            <path d={wline([[e[0] - 14, e[1]], [e[0] + 14, e[1]]], b, 20 + i)} stroke={INK} strokeWidth={3} fill="none" />
          ) : (
            <>
              <path d={wblob(e[0], e[1], 15, 16, b, 20 + i, 0.7, 20)} fill="#fff" stroke={INK} strokeWidth={3} />
              <circle cx={e[0] + d.look[0] * 6.5} cy={e[1] + d.look[1] * 6.5} r={6.5} fill={INK} />
              <circle cx={e[0] + d.look[0] * 6.5 - 2} cy={e[1] + d.look[1] * 6.5 - 2.5} r={1.8} fill="#fff" />
            </>
          )}
        </g>
      ))}
      {mouth}
      {/* little doodles around the head (drawn un-mirrored) */}
      <g transform={`scale(${sx} 1)`}>
        {d.sweat && (
          <g fill="#fff" stroke={INK} strokeWidth={2.5}>
            <path d={wblob(-50 * sx, -118 + (b % 3) * 3, 5, 8, b, 31, 0.6, 10)} />
            <path d={wblob(-62 * sx, -100 + (b % 2) * 3, 4, 6, b, 32, 0.6, 10)} />
          </g>
        )}
        {d.marks && (
          <text x={-46 * sx} y={-150} fontFamily={HAND} fontSize={48} fontWeight={700} fill="#fff" stroke={INK} strokeWidth={2} paintOrder="stroke" textAnchor="middle" transform={`rotate(${-12 * sx} ${-46 * sx} -150)`}>{d.marks}</text>
        )}
        {d.stars > 0 && [0, 1, 2, 3].map((i) => {
          const a = -2.6 + i * 0.75, r = 95 + Math.sin(b * 0.9 + i) * 8;
          const px = Math.cos(a) * r * sx, py = -95 + Math.sin(a) * r * 0.7;
          return <path key={i} d={wline(starPts(px, py, 13 * d.stars), b, 40 + i, 0.6)} fill="#ffd84d" stroke={INK} strokeWidth={2.5} strokeLinejoin="round" />;
        })}
      </g>
    </g>
  );
};
function starPts(cx: number, cy: number, r: number): Pt[] {
  const pts: Pt[] = [];
  for (let i = 0; i <= 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5; const rr = i % 2 ? r * 0.45 : r; pts.push([cx + Math.cos(a) * rr, cy + Math.sin(a) * rr]); }
  return pts;
}

/* ---------- labels: signs, flag, desk ---------- */
const Sign: React.FC<{ x: number; y: number; text: string; tilt?: number; b: number; seed: number; show: number }> = ({ x, y, text, tilt = -4, b, seed, show }) => {
  if (show <= 0) return null;
  const lines = text.split("|");
  const w = Math.max(...lines.map((l) => l.length)) * 17.5 + 44, h = 18 + lines.length * 38;
  return (
    <g transform={`translate(${x} ${y}) rotate(${tilt}) scale(${0.6 + 0.4 * ease(show)})`} opacity={Math.min(1, show * 2)}>
      <path d={wline([[0, 0], [0, -74]], b, seed)} stroke={INK} strokeWidth={4} fill="none" />
      <path d={wrect(-w / 2, -74 - h, w, h, b, seed + 1)} fill="#f3ead6" stroke={INK} strokeWidth={3.5} strokeLinejoin="round" />
      {lines.map((l, i) => <text key={i} x={0} y={-74 - h + 40 + i * 38} fontFamily={HAND} fontSize={34} fill={INK} textAnchor="middle">{l}</text>)}
    </g>
  );
};

const Flag: React.FC<{ x: number; y: number; b: number; show: number }> = ({ x, y, b, show }) => {
  if (show <= 0) return null;
  const h = 190 * ease(show);
  const wave = Math.sin(b * 0.8) * 6;
  return (
    <g transform={`translate(${x} ${y})`}>
      <path d={wline([[0, 0], [0, -h]], b, 50)} stroke={INK} strokeWidth={4.5} fill="none" />
      {show > 0.6 && (
        <g opacity={Math.min(1, (show - 0.6) * 4)}>
          <path d={wline([[0, -h], [-170, -h + 10 + wave], [-170, -h + 58 + wave], [0, -h + 50], [0, -h]], b, 51)} fill="#ffd84d" stroke={INK} strokeWidth={3.5} strokeLinejoin="round" />
          <text x={-88} y={-h + 42 + wave * 0.5} fontFamily={HAND} fontSize={34} fill={INK} textAnchor="middle">success</text>
        </g>
      )}
    </g>
  );
};

const Desk: React.FC<{ b: number; chargerPulse: number }> = ({ b, chargerPulse }) => (
  <g>
    {/* desk */}
    <path d={wline([[250, 1500], [430, 1500]], b, 60)} stroke={INK} strokeWidth={4} fill="none" />
    <path d={wline([[262, 1500], [258, 1560]], b, 61)} stroke={INK} strokeWidth={3.5} fill="none" />
    <path d={wline([[418, 1500], [424, 1560]], b, 62)} stroke={INK} strokeWidth={3.5} fill="none" />
    {/* laptop */}
    <path d={wline([[300, 1500], [306, 1446], [392, 1446], [396, 1500]], b, 63)} fill="#fff" stroke={INK} strokeWidth={3.5} strokeLinejoin="round" />
    {/* charger: brick + cable + plug, lying on the floor */}
    <path d={wline([[330, 1500], [322, 1522], [334, 1540], [CHARGER[0] - 14, CHARGER[1]]], b, 64, 0.8)} stroke={INK} strokeWidth={3} fill="none" />
    <path d={wrect(CHARGER[0] - 20, CHARGER[1] - 9, 40, 20, b, 65)} fill="#fff" stroke={INK} strokeWidth={3} />
    <path d={wline([[CHARGER[0] + 20, CHARGER[1] - 4], [CHARGER[0] + 32, CHARGER[1] - 4]], b, 66)} stroke={INK} strokeWidth={3} />
    <path d={wline([[CHARGER[0] + 20, CHARGER[1] + 4], [CHARGER[0] + 32, CHARGER[1] + 4]], b, 67)} stroke={INK} strokeWidth={3} />
    {chargerPulse > 0 && (
      <g opacity={Math.min(1, chargerPulse * 3)}>
        <path d={wblob(CHARGER[0] + 6, CHARGER[1] - 4, 60 + Math.sin(b) * 3, 32, b, 70, 2.2, 28)} fill="none" stroke="#ff4d4d" strokeWidth={5} strokeDasharray={360} strokeDashoffset={360 * (1 - Math.min(1, chargerPulse * 1.5))} />
        <text x={CHARGER[0] + 120} y={CHARGER[1] - 72} fontFamily={HAND} fontSize={36} fill="#ff4d4d" stroke="#fff" strokeWidth={3} paintOrder="stroke" transform={`rotate(-8 ${CHARGER[0] + 120} ${CHARGER[1] - 72})`} opacity={Math.max(0, chargerPulse * 2 - 1)}>charger.</text>
      </g>
    )}
  </g>
);

/* ---------- the "photo" ---------- */
const mountain = (baseY: number, peaks: [number, number][], left = -100, right = 1180) =>
  `M${left} ${baseY + 400} L${left} ${peaks[0][1]} ` + peaks.map(([x, y]) => `L${x} ${y}`).join(" ") + ` L${right} ${peaks[peaks.length - 1][1]} L${right} ${baseY + 400} Z`;

const Photo: React.FC<{ frame: number }> = ({ frame }) => {
  const cloudDrift = frame * 0.12;
  const cliffTopX = face(LEDGE.success) - 80;
  const cliff = `M${face(1920)} 1960 L${face(1560)} 1560 L${face(1340) + 6} 1340 L${face(1120) - 4} 1120 L${face(900) + 8} 900 L${face(760)} 760 L${cliffTopX} 700 L${cliffTopX + 10} ${LEDGE.success} L1140 ${LEDGE.success - 6} L1140 1960 Z`;
  const ledgeShape = (y: number) => {
    const fx = face(y) + 30, tip = face(y) - 262;
    return `M${fx} ${y - 40} L${tip + 60} ${y - 22} L${tip + 10} ${y - 6} L${tip} ${y + 10} L${tip + 30} ${y + 36} L${tip + 120} ${y + 50} L${fx} ${y + 56} Z`;
  };
  return (
    <svg width={1080} height={1920} viewBox="0 0 1080 1920" style={{ position: "absolute", top: 0, left: 0 }}>
      <defs>
        <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#4f6f93" />
          <stop offset="38%" stopColor="#8fa9c0" />
          <stop offset="62%" stopColor="#d9d3c4" />
          <stop offset="75%" stopColor="#e9d8b6" />
          <stop offset="100%" stopColor="#c9c0a7" />
        </linearGradient>
        <radialGradient id="sun" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#fff6dc" stopOpacity="1" />
          <stop offset="18%" stopColor="#ffe9b5" stopOpacity="0.9" />
          <stop offset="45%" stopColor="#ffd38a" stopOpacity="0.28" />
          <stop offset="100%" stopColor="#ffd38a" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="haze" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#efe6d2" stopOpacity="0" />
          <stop offset="50%" stopColor="#efe6d2" stopOpacity="0.55" />
          <stop offset="100%" stopColor="#efe6d2" stopOpacity="0" />
        </linearGradient>
        <linearGradient id="rock" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#6e7d68" />
          <stop offset="35%" stopColor="#4d5a4b" />
          <stop offset="100%" stopColor="#262d28" />
        </linearGradient>
        <linearGradient id="rockEdge" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#b7b89c" stopOpacity="0.55" />
          <stop offset="100%" stopColor="#b7b89c" stopOpacity="0" />
        </linearGradient>
        <linearGradient id="ledge" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#8e9a6c" />
          <stop offset="45%" stopColor="#5c6650" />
          <stop offset="100%" stopColor="#23291f" />
        </linearGradient>
        <linearGradient id="valley" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#5a6b58" />
          <stop offset="100%" stopColor="#1d241d" />
        </linearGradient>
        <filter id="blur4"><feGaussianBlur stdDeviation="5" /></filter>
        <filter id="blur2"><feGaussianBlur stdDeviation="2.5" /></filter>
        <filter id="blur1"><feGaussianBlur stdDeviation="1.1" /></filter>
        <filter id="soft"><feGaussianBlur stdDeviation="3" /></filter>
        <filter id="cloud" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="26" /></filter>
        <filter id="rough" x="-10%" y="-10%" width="120%" height="120%">
          <feTurbulence type="fractalNoise" baseFrequency="0.018" numOctaves="3" seed="7" result="n" />
          <feDisplacementMap in="SourceGraphic" in2="n" scale="22" xChannelSelector="R" yChannelSelector="G" />
        </filter>
        <filter id="roughSmall" x="-10%" y="-10%" width="120%" height="120%">
          <feTurbulence type="fractalNoise" baseFrequency="0.03" numOctaves="2" seed="3" result="n" />
          <feDisplacementMap in="SourceGraphic" in2="n" scale="10" xChannelSelector="R" yChannelSelector="G" />
        </filter>
        <filter id="rockTex" x="0" y="0" width="100%" height="100%">
          <feTurbulence type="fractalNoise" baseFrequency="0.012 0.05" numOctaves="4" seed="11" result="n" />
          <feColorMatrix in="n" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 0.55 -0.1" result="a" />
          <feComposite in="a" in2="SourceGraphic" operator="in" />
        </filter>
      </defs>
      {/* sky */}
      <rect width="1080" height="1920" fill="url(#sky)" />
      {/* sun + flare */}
      <circle cx={230} cy={600} r={330} fill="url(#sun)" />
      <g opacity={0.35}>
        {[0.28, 0.5, 0.66, 0.85].map((t, i) => (
          <circle key={i} cx={lerp(230, 820, t)} cy={lerp(600, 1120, t)} r={[22, 48, 30, 70][i]} fill={["#fff1c9", "#ffd0a0", "#b6d7ff", "#ffe6b3"][i]} opacity={[0.6, 0.25, 0.35, 0.18][i]} filter="url(#blur2)" />
        ))}
      </g>
      {/* clouds: blurred ellipses */}
      <g filter="url(#cloud)" opacity={0.75}>
        <ellipse cx={420 + cloudDrift * 0.4} cy={560} rx={240} ry={38} fill="#fff" />
        <ellipse cx={560 + cloudDrift * 0.4} cy={590} rx={160} ry={30} fill="#fff" />
        <ellipse cx={-60 + cloudDrift * 0.6} cy={800} rx={300} ry={40} fill="#fbf4e6" opacity={0.7} />
        <ellipse cx={120 + cloudDrift * 0.6} cy={830} rx={180} ry={28} fill="#fbf4e6" opacity={0.7} />
        <ellipse cx={900 + cloudDrift * 0.3} cy={420} rx={260} ry={34} fill="#fff" opacity={0.5} />
      </g>
      {/* far mountains: hazy blue */}
      <path d={mountain(1250, [[-100, 1230], [60, 1080], [180, 1140], [330, 980], [470, 1110], [600, 1040], [760, 1160], [900, 1090], [1180, 1200]])} fill="#8ea4ba" filter="url(#blur4)" opacity={0.9} />
      <path d={mountain(1330, [[-100, 1330], [40, 1210], [170, 1270], [290, 1150], [420, 1250], [560, 1180], [700, 1290], [860, 1230], [1180, 1320]])} fill="#6c849a" filter="url(#blur2)" opacity={0.92} />
      <rect x="0" y="1080" width="1080" height="420" fill="url(#haze)" />
      <path d={mountain(1420, [[-100, 1440], [80, 1340], [200, 1380], [340, 1300], [460, 1370], [540, 1330], [660, 1400], [1180, 1420]])} fill="#4e6560" filter="url(#blur1)" />
      {/* valley floor */}
      <rect x="0" y="1480" width="1080" height="440" fill="url(#valley)" />
      <g filter="url(#blur1)" opacity={0.85}>
        {[40, 110, 170, 520, 580, 650, 700].map((x, i) => (
          <ellipse key={i} cx={x} cy={1520 + (i % 3) * 14} rx={28} ry={60 + (i % 2) * 20} fill="#1e2a1f" />
        ))}
      </g>
      <path d="M0 1565 L1080 1565 L1080 1920 L0 1920 Z" fill="#2b352b" opacity={0.9} filter="url(#blur1)" />
      {/* ground mist */}
      <rect x="0" y="1460" width="1080" height="200" fill="url(#haze)" opacity={0.6} />
      {/* the cliff */}
      <g filter="url(#rough)">
        <path d={cliff} fill="url(#rock)" />
        <path d={cliff} fill="url(#rockEdge)" />
      </g>
      <g filter="url(#rough)" opacity={0.9} style={{ mixBlendMode: "multiply" }}>
        <path d={cliff} fill="#000" filter="url(#rockTex)" opacity={0.5} />
      </g>
      {/* strata bands */}
      <g filter="url(#rough)" opacity={0.28} fill="#141a17">
        {[760, 880, 1010, 1180, 1330, 1470, 1620, 1780].map((y, i) => (
          <path key={i} d={`M${face(y) + 40} ${y} Q${face(y) + 200} ${y - 18 + (i % 2) * 30} 1140 ${y + 6} L1140 ${y + 16 + (i % 3) * 6} Q${face(y) + 220} ${y + 30 + (i % 2) * 20} ${face(y) + 40} ${y + 14} Z`} />
        ))}
      </g>
      {/* cracks */}
      <g stroke="#1b2220" strokeWidth={3} fill="none" opacity={0.55} filter="url(#roughSmall)">
        <path d="M760 1500 L790 1380 L770 1300 L800 1200" />
        <path d="M900 1700 L870 1600 L905 1480" />
        <path d="M980 1100 L940 1000 L960 880" />
        <path d="M820 1050 L850 960 L830 870" />
      </g>
      {/* ledges */}
      {[LEDGE.dream, LEDGE.business, LEDGE.empire].map((y) => (
        <g key={y} filter="url(#roughSmall)">
          <path d={ledgeShape(y)} fill="url(#ledge)" />
          <path d={`M${face(y) + 20} ${y - 30} L${face(y) - 240} ${y - 2}`} stroke="#9aa878" strokeWidth={6} fill="none" opacity={0.7} />
        </g>
      ))}
      {/* grass on the top plateau */}
      <path d={`M${cliffTopX - 10} ${LEDGE.success + 4} L1100 ${LEDGE.success - 4}`} stroke="#8f9d6c" strokeWidth={14} fill="none" opacity={0.8} filter="url(#roughSmall)" />
      <g fill="#6f7f52" opacity={0.7} filter="url(#blur1)">
        {[0, 1, 2, 3, 4, 5].map((i) => <ellipse key={i} cx={cliffTopX + 20 + i * 70} cy={LEDGE.success - 6} rx={26} ry={9} />)}
      </g>
    </svg>
  );
};

/* ---------- composition ---------- */
export const Reel: React.FC = () => {
  const frame = useCurrentFrame();
  const { width, height } = useVideoConfig();
  const b = boil(frame);
  const d = dougAt(frame);
  const duck = useDuck(vo, 0.45);

  // gentle camera drift that loosely follows Doug up the cliff
  const camY = interpolate(d.y, [LEDGE.success, LEDGE.work], [42, -30], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const bump = frame >= T.punch ? ease(seg(frame, T.punch, T.punch + 10)) * 0.025 : 0;
  const scale = 1.035 + 0.045 * (frame / DURATION) + bump;
  const camX = Math.sin(frame * 0.012) * 9;

  const signShow = (f0: number) => seg(frame, f0, f0 + 10);
  const chargerPulse = seg(frame, T.punch + 4, T.punch + 24);
  const sightT = frame >= T.look2 + 12 && frame < T.punch + 30 ? seg(frame, T.look2 + 12, T.look2 + 30) : 0;
  const eyeWorld: Pt = [d.x - 20, d.y - 95];

  const questionIn = seg(frame, 10, 34);

  return (
    <AbsoluteFill style={{ background: "#2b3a4a", overflow: "hidden" }}>
      {/* drifting "photo" with the doodles drawn on it */}
      <div style={{ position: "absolute", inset: 0, transform: `scale(${scale}) translate(${camX}px, ${camY}px)`, transformOrigin: "50% 55%" }}>
        <Photo frame={frame} />
        <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} style={{ position: "absolute", top: 0, left: 0 }}>
          <defs>
            <filter id="soft"><feGaussianBlur stdDeviation="3" /></filter>
          </defs>
          <Desk b={b} chargerPulse={chargerPulse} />
          <Sign x={170} y={LEDGE.work} text="work" tilt={-6} b={b} seed={80} show={signShow(T.hook + 6)} />
          <Sign x={face(LEDGE.dream) - 230} y={LEDGE.dream} text="dream" tilt={5} b={b} seed={82} show={signShow(T.dream - 10)} />
          <Sign x={face(LEDGE.business) - 240} y={LEDGE.business} text="start a|business" tilt={-3} b={b} seed={84} show={signShow(T.business - 10)} />
          <Sign x={face(LEDGE.empire) - 240} y={LEDGE.empire} text="build an|empire" tilt={4} b={b} seed={86} show={signShow(T.empire + 30)} />
          <Flag x={face(LEDGE.success) + 255} y={LEDGE.success} b={b} show={seg(frame, T.success + 14, T.success + 34)} />
          {/* briefcase he picks up at "start a business" */}
          {frame >= T.business + 4 && frame < T.slip && (
            <g transform={`translate(${d.x + 46} ${d.y - 36})`} opacity={seg(frame, T.business + 4, T.business + 10)}>
              <path d={wrect(-20, 0, 40, 30, b, 90)} fill="#fff" stroke={INK} strokeWidth={3} />
              <path d={wline([[-8, 0], [-8, -8], [8, -8], [8, 0]], b, 91)} fill="none" stroke={INK} strokeWidth={3} />
            </g>
          )}
          {/* dotted line of sight down to the charger */}
          {sightT > 0 && (
            <path d={`M${eyeWorld[0]} ${eyeWorld[1]} L${lerp(eyeWorld[0], CHARGER[0] + 10, ease(sightT))} ${lerp(eyeWorld[1], CHARGER[1] - 10, ease(sightT))}`} stroke="#fff" strokeWidth={4} strokeDasharray="10 16" strokeLinecap="round" fill="none" opacity={0.9} style={{ filter: "drop-shadow(0 2px 2px rgba(0,0,0,0.6))" }} />
          )}
          <DougSprite d={d} b={b} />
          {/* battery over his head at the punchline */}
          {frame >= HIT_AT && (
            <g transform={`translate(${d.x - 44} ${d.y - 196}) rotate(-6) scale(${0.5 + 0.5 * ease(seg(frame, HIT_AT, HIT_AT + 8))})`}>
              <path d={wrect(-48, -22, 96, 44, b, 95)} fill="#fff" stroke={INK} strokeWidth={3.5} />
              <path d={wrect(48, -10, 10, 20, b, 96)} fill={INK} stroke={INK} strokeWidth={2} />
              <rect x={-42} y={-16} width={8 + (b % 2) * 2} height={32} fill="#ff4d4d" />
              <text x={10} y={12} fontFamily={HAND} fontSize={34} fill="#ff4d4d" textAnchor="middle">2%</text>
            </g>
          )}
        </svg>
      </div>

      {/* photo grade: warm top, cool shadow, vignette, grain */}
      <div style={{ position: "absolute", inset: 0, background: "linear-gradient(180deg, rgba(255,205,140,0.10), rgba(40,60,90,0.14))", mixBlendMode: "soft-light", pointerEvents: "none" }} />
      <div style={{ position: "absolute", inset: 0, background: "radial-gradient(ellipse at 50% 50%, rgba(0,0,0,0) 55%, rgba(0,0,0,0.42) 100%)", pointerEvents: "none" }} />
      <svg width={width} height={height} style={{ position: "absolute", top: 0, left: 0, mixBlendMode: "overlay", opacity: 0.22, pointerEvents: "none" }}>
        <filter id="grain"><feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="2" seed={frame % 60} stitchTiles="stitch" /><feColorMatrix type="saturate" values="0" /></filter>
        <rect width={width} height={height} filter="url(#grain)" />
      </svg>

      {/* question in the top corner */}
      <div style={{ position: "absolute", top: 104, left: 92, transform: "rotate(-3deg)", transformOrigin: "left center", fontFamily: HAND, fontSize: 42, color: "#fff", textShadow: "0 3px 0 rgba(0,0,0,0.55), 0 6px 16px rgba(0,0,0,0.6)", whiteSpace: "nowrap", clipPath: `inset(-20px ${(1 - ease(questionIn)) * 100}% -20px 0)`, lineHeight: 1 }}>
        did he make the right move?
        <svg width={560} height={16} style={{ position: "absolute", left: 0, top: 48 }}>
          <path d={wline([[0, 8], [540 * ease(seg(frame, 26, 40)), 6]], b, 99, 2)} stroke="#ffd84d" strokeWidth={5} fill="none" strokeLinecap="round" />
        </svg>
      </div>

      <Captions vo={CAP_VO} top={300} fontFamily={HAND} fontSize={56} fontWeight={400} color="#fff" highlight="#ffd84d" maxWidth={900} lineHeight={1.2} keyWords={["charger."]} textShadow="0 3px 0 rgba(0,0,0,0.6), 0 8px 22px rgba(0,0,0,0.6)" />

      {/* sound */}
      <Voiceover slug={SLUG} />
      <Bed src="audio/bed.wav" volume={0.16 * duck} />
      <Bed src={`audio/${SLUG}/wind.wav`} volume={0.22 * duck} fadeInFrames={30} />
      <Sfx src="audio/steps.wav" at={T.work + 14} volume={0.55} />
      <Sfx src="audio/steps.wav" at={T.look + 6} volume={0.5} />
      <Sfx src="audio/steps.wav" at={T.slip + 2} volume={0.5} />
      <Sfx src="audio/sigh.wav" at={SLIP_AT + 12} volume={0.5} />
      <Sfx src="audio/steps.wav" at={T.empire + 4} volume={0.5} />
      <Sfx src="audio/steps.wav" at={T.success} volume={0.5} playbackRate={1.4} />
      <Sfx src="audio/ding.wav" at={DING_AT} volume={0.45} />
      <Sfx src="audio/hit.wav" at={HIT_AT} volume={0.55} />
    </AbsoluteFill>
  );
};
