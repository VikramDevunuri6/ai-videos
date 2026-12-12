import React from "react";
import { AbsoluteFill, interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import vo from "./vo.json";
import { at, voDuration, type VO } from "../../lib/vo";
import { Captions } from "../../lib/Captions";
import { Bed, Sfx, Voiceover, useDuck } from "../../lib/Sound";

/* ---------- timeline (frames @30fps), all tied to the voice ---------- */
const FPS = 30;
const VO = vo as VO;
export const DURATION = voDuration(VO, FPS, 1.2);
const SLUG = "08-blueprint-math";

const NAVY = "#0f2a5a";
const YELLOW = "#ffd500";
const MONO = "Menlo, 'Courier New', Courier, monospace";

/** Frame where a given word of a line starts/ends (first match, punctuation ignored). */
const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");
const wordFrame = (id: string, word: string, which: "start" | "end") => {
  const line = VO.lines.find((l) => l.id === id);
  const w = line?.words.find((x) => norm(x.w) === norm(word));
  if (!line || !w) throw new Error(`word "${word}" not in line "${id}"`);
  return Math.round(w[which] * FPS);
};

/** Copy of the voice timing for the captions with each line's end capped 0.5 s before the next line starts. */
const CAP_VO: VO = { ...VO, lines: VO.lines.map((l, i, arr) => ({ ...l, end: i + 1 < arr.length ? Math.min(l.end, arr[i + 1].start - 0.5) : l.end })) };

const T_SETUP = at(VO, "setup", FPS);
const T_HMM = at(VO, "hmm", FPS);
const T_SUSP = at(VO, "suspicious", FPS);
const T_REVEAL = at(VO, "reveal", FPS);
const T_PUNCH = at(VO, "punch", FPS);

/* ---------- geometry (px) ---------- */
const WALL_X = 150; // right face of the wall
const FLOOR_Y = 1100;
const WS = 90; // small block side
const XS0 = WALL_X + 130; // small block left edge at start
const XB0 = WALL_X + 560; // big block left edge at start

/* ---------- physics: exact event-driven 1D elastic collisions ---------- */
type Ev = { t: number; kind: "wall" | "block"; xs: number; xb: number; vs: number; vb: number };
function simulate(M: number): Ev[] {
  let xs = XS0, xb = XB0, vs = 0, vb = -1, t = 0;
  const ev: Ev[] = [];
  for (let i = 0; i < 5000; i++) {
    const tw = vs < 0 ? (xs - WALL_X) / -vs : Infinity;
    const rel = vs - vb;
    const tb = rel > 0 ? (xb - (xs + WS)) / rel : Infinity;
    if (tw === Infinity && tb === Infinity) break;
    const dt = Math.min(tw, tb);
    t += dt; xs += vs * dt; xb += vb * dt;
    if (tw < tb) { xs = WALL_X; vs = -vs; ev.push({ t, kind: "wall", xs, xb, vs, vb }); }
    else {
      xs = xb - WS;
      const m = 1;
      const nvs = ((m - M) * vs + 2 * M * vb) / (m + M);
      const nvb = ((M - m) * vb + 2 * m * vs) / (m + M);
      vs = nvs; vb = nvb;
      ev.push({ t, kind: "block", xs, xb, vs, vb });
    }
  }
  return ev;
}

type Scenario = { M: number; wb: number; label: string; start: number; end: number; events: Ev[]; tEnd: number; evFrames: number[]; tK: number[]; fK: number[] };
/**
 * Maps the run onto [start, end] frames. Physics time is warped (slow-motion) around the
 * collision cluster: any gap between consecutive collisions shorter than `gMin` time units is
 * stretched to `gMin`, so the counter ticks at most a handful per frame instead of jumping.
 * tK/fK are the monotone knots of that physics-time ↔ frame mapping.
 */
const mk = (M: number, wb: number, label: string, start: number, end: number, gMin: number): Scenario => {
  const events = simulate(M);
  const tEnd = events[events.length - 1].t + 60; // let the big block drift away a little
  const tK = [0], dK = [0];
  let d = 0, prev = 0;
  for (const e of events) { d += Math.max(e.t - prev, gMin); prev = e.t; tK.push(e.t); dK.push(d); }
  d += 60; tK.push(tEnd); dK.push(d);
  const fK = dK.map((x) => start + (x / d) * (end - start));
  const evFrames = events.map((_, i) => Math.round(fK[i + 1]));
  return { M, wb, label, start, end, events, tEnd, evFrames, tK, fK };
};
const SCEN: Scenario[] = [
  mk(1, 90, "1 : 1", wordFrame("setup", "Big", "start"), wordFrame("one", "collisions", "end"), 0.01),
  mk(100, 190, "100 : 1", at(VO, "hundred", FPS), wordFrame("hundred", "Thirty-one", "end") + 6, 6),
  mk(10000, 280, "10 000 : 1", at(VO, "tenk", FPS), wordFrame("tenk", "fourteen", "end"), 3),
];
export const COUNTS = SCEN.map((s) => s.events.length); // [3, 31, 314]

/** Block state at a frame for a scenario. */
function stateAt(s: Scenario, frame: number) {
  // local physics rate (time units per frame) of the warp segment this frame is in
  let seg = 0;
  while (seg < s.fK.length - 2 && frame >= s.fK[seg + 1]) seg++;
  const rate = (s.tK[seg + 1] - s.tK[seg]) / Math.max(1e-6, s.fK[seg + 1] - s.fK[seg]);
  const tailRate = 0.2 * (s.tK[s.tK.length - 1] - s.tK[s.tK.length - 2]) / Math.max(1e-6, s.fK[s.fK.length - 1] - s.fK[s.fK.length - 2]);
  // after the run the blocks keep drifting at 20% speed (the big one parks at the sheet edge)
  const tt = frame >= s.end ? s.tEnd + (frame - s.end) * tailRate : frame <= s.start ? 0 : interpolate(frame, s.fK, s.tK);
  let xs = XS0, xb = XB0, vs = 0, vb = -1, t0 = 0, count = 0;
  for (const e of s.events) {
    if (e.t > tt) break;
    xs = e.xs; xb = e.xb; vs = e.vs; vb = e.vb; t0 = e.t; count++;
  }
  const dt = tt - t0;
  const pxPerFrame = Math.abs(vs) * (frame >= s.end ? tailRate : rate);
  // drawing clamp: the big block parks at the right edge of the sheet instead of leaving it
  const xbReal = xb + vb * dt, xsReal = xs + vs * dt;
  const xbDraw = Math.min(xbReal, 990 - s.wb);
  const parked = xbDraw < xbReal;
  // while parked, compress the gap so the small block still meets it exactly on a collision
  const xsDraw = parked ? WALL_X + (xsReal - WALL_X) * ((xbDraw - WALL_X - WS) / (xbReal - WALL_X - WS)) : xsReal;
  return { xs: xsDraw, xb: xbDraw, vs, vb, count, pxPerFrame, parked, done: frame >= s.end };
}

/** SFX plan: a clack per collision, throttled; dense runs become one rising buzz. */
function sfxPlan(s: Scenario) {
  const clacks: number[] = [];
  const buzzes: { at: number; len: number }[] = [];
  const ev = s.evFrames;
  const dense = ev.map((f, i) => (i > 0 && f - ev[i - 1] < 3) || (i < ev.length - 1 && ev[i + 1] - f < 3));
  let runStart = -1;
  ev.forEach((f, i) => {
    if (!dense[i]) { clacks.push(f); return; }
    if (runStart < 0) runStart = f;
    if (i === ev.length - 1 || !dense[i + 1]) { buzzes.push({ at: runStart, len: f - runStart }); runStart = -1; }
  });
  return { clacks, buzzes };
}
const PLANS = SCEN.map(sfxPlan);

const ease = (t: number) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
const clamp01 = (t: number) => Math.max(0, Math.min(1, t));

/* ---------- drawing ---------- */
const Grid: React.FC<{ frame: number }> = ({ frame }) => {
  const dx = Math.sin(frame / 90) * 6, dy = Math.cos(frame / 110) * 6;
  return (
    <g transform={`translate(${dx} ${dy})`} stroke="#fff" fill="none">
      {Array.from({ length: 30 }, (_, i) => (
        <line key={`v${i}`} x1={i * 40 - 40} y1={-40} x2={i * 40 - 40} y2={2000} strokeWidth={1} opacity={i % 5 === 1 ? 0.16 : 0.07} />
      ))}
      {Array.from({ length: 51 }, (_, i) => (
        <line key={`h${i}`} x1={-40} y1={i * 40 - 40} x2={1120} y2={i * 40 - 40} strokeWidth={1} opacity={i % 5 === 1 ? 0.16 : 0.07} />
      ))}
    </g>
  );
};

const Block: React.FC<{ x: number; w: number; label: string; opacity?: number; accent?: boolean; hatch?: boolean; inside?: boolean }> = ({ x, w, label, opacity = 1, accent, hatch, inside }) => (
  <g opacity={opacity}>
    <rect x={x} y={FLOOR_Y - w} width={w} height={w} fill={accent ? "rgba(255,213,0,0.12)" : "rgba(255,255,255,0.06)"} stroke="#fff" strokeWidth={3} />
    {hatch && <line x1={x + 10} y1={FLOOR_Y - 10} x2={x + w - 10} y2={FLOOR_Y - w + 10} stroke="#fff" strokeWidth={1.5} opacity={0.5} />}
    <text x={x + w / 2} y={inside ? FLOOR_Y - w / 2 + 12 : FLOOR_Y - w - 22} textAnchor="middle" fontFamily={MONO} fontSize={inside ? 32 : 34} fill={accent ? YELLOW : "#fff"}>{label}</text>
  </g>
);

/** Velocity arrow: tip at (x, y), pointing left (dir -1) or right (dir 1). */
const Arrow: React.FC<{ x: number; y: number; len: number; dir: -1 | 1; opacity: number }> = ({ x, y, len, dir, opacity }) => (
  <g stroke={YELLOW} strokeWidth={4} fill="none" opacity={opacity} strokeLinecap="round">
    <line x1={x - dir * len} y1={y} x2={x} y2={y} />
    <path d={`M${x - dir * 22} ${y - 16} L${x} ${y} L${x - dir * 22} ${y + 16}`} />
  </g>
);

const WallAndFloor: React.FC = () => (
  <g stroke="#fff" fill="none">
    <rect x={WALL_X - 60} y={FLOOR_Y - 360} width={60} height={360} strokeWidth={3} fill="rgba(255,255,255,0.08)" />
    {Array.from({ length: 9 }, (_, i) => (
      <line key={i} x1={WALL_X - 60} y1={FLOOR_Y - 360 + i * 40 + 30} x2={WALL_X} y2={FLOOR_Y - 360 + i * 40 - 10} strokeWidth={1.5} opacity={0.5} />
    ))}
    <line x1={WALL_X - 60} y1={FLOOR_Y} x2={1000} y2={FLOOR_Y} strokeWidth={3} />
    {Array.from({ length: 20 }, (_, i) => (
      <line key={`f${i}`} x1={WALL_X + i * 44} y1={FLOOR_Y} x2={WALL_X + i * 44 - 14} y2={FLOOR_Y + 16} strokeWidth={1.5} opacity={0.4} />
    ))}
  </g>
);

/** Furious circle rolling in with a copyright claim. */
const Circle: React.FC<{ frame: number }> = ({ frame }) => {
  if (frame < T_PUNCH) return null;
  const t = ease(clamp01((frame - T_PUNCH) / 40));
  const r = 110;
  const cx = interpolate(t, [0, 1], [1250, 640]);
  const rot = (cx - 640) / r; // roll
  const brow = Math.sin((frame - T_PUNCH) / 4) * 4;
  const paperOp = interpolate(frame, [T_PUNCH + 38, T_PUNCH + 48], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  return (
    <g>
      <g transform={`translate(${cx} ${FLOOR_Y - r})`}>
        <circle r={r} fill="rgba(255,213,0,0.10)" stroke="#fff" strokeWidth={3} />
        <g transform={`rotate(${(rot * 180) / Math.PI})`}>
          <line x1={0} y1={0} x2={r} y2={0} stroke="#fff" strokeWidth={1.5} opacity={0.5} strokeDasharray="6 6" />
        </g>
        {/* angry face */}
        <line x1={-62} y1={-40 + brow} x2={-22} y2={-26} stroke="#fff" strokeWidth={5} strokeLinecap="round" />
        <line x1={62} y1={-40 + brow} x2={22} y2={-26} stroke="#fff" strokeWidth={5} strokeLinecap="round" />
        <circle cx={-38} cy={-10} r={7} fill="#fff" />
        <circle cx={38} cy={-10} r={7} fill="#fff" />
        <path d="M-32 42 Q0 24 32 42" stroke="#fff" strokeWidth={5} fill="none" strokeLinecap="round" />
      </g>
      {/* the claim form */}
      <g opacity={paperOp} transform={`translate(${cx - 340} ${FLOOR_Y - 236}) rotate(-6)`}>
        <rect x={0} y={0} width={190} height={220} fill={NAVY} stroke="#fff" strokeWidth={3} />
        <text x={95} y={62} textAnchor="middle" fontFamily={MONO} fontSize={34} fill="#fff">CLAIM</text>
        <text x={95} y={140} textAnchor="middle" fontFamily={MONO} fontSize={70} fill={YELLOW}>© π</text>
        <line x1={24} y1={176} x2={166} y2={176} stroke="#fff" strokeWidth={2} opacity={0.6} />
        <line x1={24} y1={196} x2={130} y2={196} stroke="#fff" strokeWidth={2} opacity={0.6} />
      </g>
      <text x={cx} y={FLOOR_Y - 2 * r - 40} textAnchor="middle" fontFamily={MONO} fontSize={34} fill="#fff" opacity={paperOp}>a circle. furious.</text>
    </g>
  );
};

/* ---------- scene state ---------- */
function activeScenario(frame: number): number {
  // -1 before any run; otherwise the index of the latest scenario that has started
  let idx = -1;
  SCEN.forEach((s, i) => { if (frame >= s.start) idx = i; });
  return idx;
}

/* ---------- composition ---------- */
export const Reel: React.FC = () => {
  const frame = useCurrentFrame();
  const { width, height } = useVideoConfig();
  const duck = useDuck(VO, 0.45);

  const idx = activeScenario(frame);
  const scen = idx >= 0 ? SCEN[idx] : null;
  const st = scen ? stateAt(scen, frame) : null;
  const blocksVisible = frame < T_REVEAL;
  const blocksOp = interpolate(frame, [T_REVEAL - 10, T_REVEAL + 6], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });

  // counter punch on each collision
  let punch = 1;
  if (scen) {
    const lastEv = [...scen.evFrames].reverse().find((f) => f <= frame);
    if (lastEv !== undefined) punch = 1 + 0.18 * Math.max(0, 1 - (frame - lastEv) / 6);
  }
  const counterOp = interpolate(frame, [T_SETUP, T_SETUP + 12, T_REVEAL - 12, T_REVEAL], [0, 1, 1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const ghostOp = interpolate(frame, [SCEN[0].start - 40, SCEN[0].start - 20], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const redraw = scen ? interpolate(frame, [scen.start, scen.start + 8], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }) : 0;

  // title (hook)
  const titleLines = ["TWO BLOCKS.", "ONE WALL.", "HOW MANY", "COLLISIONS?"];
  const titleOp = interpolate(frame, [T_SETUP - 14, T_SETUP], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const cursorOn = Math.floor(frame / 8) % 2 === 0;

  // ledger rows
  const rows = SCEN.map((s, i) => ({ label: s.label, n: s.events.length, show: frame >= s.end, i }));
  const suspicious = frame >= T_SUSP && frame < T_REVEAL;
  const shake = suspicious ? Math.sin(frame * 1.7) * 3 : 0;

  // reveal digits
  const revealT = frame - T_REVEAL;
  const piOp = interpolate(revealT, [0, 10], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const piScale = 1 + 0.25 * Math.max(0, 1 - revealT / 12);
  const tailChars = Math.max(0, Math.floor((revealT - 14) / 3));
  const tail = "15926535897932384626".slice(0, Math.min(14, tailChars));

  return (
    <AbsoluteFill style={{ background: NAVY, fontFamily: MONO }}>
      <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} style={{ position: "absolute", top: 0, left: 0 }}>
        <Grid frame={frame} />
        {/* corner marks, blueprint sheet */}
        <g stroke="#fff" strokeWidth={2} opacity={0.5} fill="none">
          <path d="M60 110 L60 60 L110 60" /><path d="M1020 110 L1020 60 L970 60" />
          <path d="M60 1810 L60 1860 L110 1860" /><path d="M1020 1810 L1020 1860 L970 1860" />
        </g>
        <text x={70} y={1850} fontFamily={MONO} fontSize={32} fill="#fff" opacity={0.55}>SHEET 08 · PI-BLOCKS · SCALE 1:1</text>
        <text x={1010} y={1850} textAnchor="end" fontFamily={MONO} fontSize={32} fill="#fff" opacity={0.55}>f {String(frame).padStart(4, "0")}</text>

        <WallAndFloor />

        {/* blocks */}
        {blocksVisible && (
          <g opacity={blocksOp}>
            {!st && (
              <>
                <Block x={XS0} w={WS} label="m=1" inside />
                <Block x={XB0} w={90} label="M = ?" hatch opacity={ghostOp} />
                <Arrow x={XB0 - 12} y={FLOOR_Y - 45} len={70} dir={-1} opacity={0.9 * ghostOp} />
              </>
            )}
            {scen && st && (
              <>
                {st.pxPerFrame > 45 && (
                  <rect x={WALL_X} y={FLOOR_Y - WS} width={Math.max(0, st.xb - WALL_X)} height={WS} fill="rgba(255,255,255,0.22)" stroke="#fff" strokeWidth={1} strokeDasharray="4 6" />
                )}
                <Block x={st.xs} w={WS} label="m=1" inside opacity={st.pxPerFrame > 45 ? 0.5 : 1} />
                <Block x={st.xb} w={scen.wb} label={`M = ${scen.M === 10000 ? "10 000" : scen.M}`} hatch accent={scen.M > 1} />
                {Math.abs(st.vb) > 0.05 && !st.done && !st.parked && (
                  <Arrow x={st.vb < 0 ? st.xb - 12 : st.xb + scen.wb + 82} y={FLOOR_Y - scen.wb / 2} len={70} dir={st.vb < 0 ? -1 : 1} opacity={0.9} />
                )}
                {/* redraw flash when a new run starts */}
                <rect x={WALL_X} y={FLOOR_Y - 380} width={850} height={380} fill="#fff" opacity={redraw * 0.25} />
                {/* collision spark */}
                {scen.evFrames.some((f) => frame - f >= 0 && frame - f < 3) && (
                  <circle cx={st.vs < 0 || st.xs <= WALL_X + 1 ? WALL_X : st.xb} cy={FLOOR_Y - WS / 2} r={18 + (frame % 3) * 8} fill="none" stroke={YELLOW} strokeWidth={3} opacity={0.9} />
                )}
              </>
            )}
          </g>
        )}
        <Circle frame={frame} />
      </svg>

      {/* hook title */}
      {frame < T_SETUP && (
        <div style={{ position: "absolute", top: 300, left: 0, width, textAlign: "center", opacity: titleOp }}>
          {titleLines.map((l, i) => {
            const show = frame >= 6 + i * 22;
            const chars = Math.min(l.length, Math.floor((frame - (6 + i * 22)) / 2));
            const last = i === titleLines.length - 1;
            return (
              <div key={l} style={{ fontSize: 96, lineHeight: 1.25, fontWeight: 700, color: last ? YELLOW : "#fff", letterSpacing: 2, textShadow: "0 0 24px rgba(0,0,0,0.4)" }}>
                {show ? l.slice(0, chars) : ""}
                {show && chars < l.length ? <span style={{ opacity: cursorOn ? 1 : 0 }}>_</span> : null}
              </div>
            );
          })}
        </div>
      )}

      {/* header + counter */}
      <div style={{ position: "absolute", top: 230, left: 0, width, textAlign: "center", opacity: counterOp }}>
        <div style={{ fontSize: 40, color: "#fff", letterSpacing: 4, opacity: 0.85 }}>MASS RATIO  <span style={{ color: YELLOW, fontWeight: 700 }}>{scen ? scen.label : "1 : ?"}</span></div>
        <div style={{ fontSize: 34, color: "#fff", letterSpacing: 6, marginTop: 70, opacity: 0.8 }}>COLLISIONS</div>
        <div style={{ fontSize: 190, lineHeight: 1, fontWeight: 700, color: YELLOW, marginTop: 10, transform: `scale(${punch})`, textShadow: `0 0 30px rgba(255,213,0,0.35)` }}>{st ? st.count : 0}</div>
      </div>

      {/* reveal */}
      {frame >= T_REVEAL && (
        <div style={{ position: "absolute", top: 300, left: 0, width, textAlign: "center", opacity: piOp, transform: `scale(${piScale})` }}>
          <div style={{ fontSize: 150, fontWeight: 700, color: YELLOW, lineHeight: 1 }}>π</div>
          <div style={{ fontSize: 110, fontWeight: 700, color: "#fff", lineHeight: 1.1, marginTop: 20 }}>
            <span style={{ color: YELLOW }}>3</span>.<span style={{ color: YELLOW }}>14</span>
            <span style={{ fontSize: 48, opacity: 0.75 }}>{tail}</span>
          </div>
        </div>
      )}

      {/* ledger */}
      <div style={{ position: "absolute", top: 1160, left: 0, width, display: "flex", flexDirection: "column", alignItems: "center", gap: 6, transform: `translateX(${shake}px)` }}>
        {rows.map((r) => {
          const op = r.show ? interpolate(frame, [SCEN[r.i].end, SCEN[r.i].end + 10], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }) : 0;
          const hot = frame >= T_SUSP;
          return (
            <div key={r.label} style={{ fontSize: 44, color: "#fff", opacity: op, whiteSpace: "pre", letterSpacing: 1 }}>
              {r.label.padStart(10, " ")}  →  <span style={{ color: hot ? YELLOW : "#fff", fontWeight: 700 }}>{String(r.n).padEnd(3, " ")}</span>
              {suspicious ? <span style={{ color: YELLOW, marginLeft: 20, display: "inline-block", transform: `rotate(${Math.sin(frame / 3 + r.i) * 12}deg)` }}>?</span> : <span style={{ marginLeft: 20, opacity: 0 }}>?</span>}
            </div>
          );
        })}
      </div>

      <Captions vo={CAP_VO} top={1390} fontFamily={MONO} fontSize={40} color="#fff" highlight={YELLOW} mode="word" maxWidth={900} fontWeight={700} keyWords={["pi"]} lineHeight={1.25} />

      {/* audio */}
      <Voiceover slug={SLUG} />
      <Bed src={`audio/${SLUG}/room.wav`} volume={0.22 * duck} />
      {PLANS.flatMap((p, si) => [
        ...p.clacks.map((f, i) => <Sfx key={`c${si}-${i}`} src={`audio/${SLUG}/clack.wav`} at={f} volume={0.5} />),
        ...p.buzzes.map((b, i) => <Sfx key={`b${si}-${i}`} src={`audio/${SLUG}/${b.len > 24 ? "buzz" : "buzz-short"}.wav`} at={b.at} volume={0.45} />),
      ])}
      {SCEN.map((s, i) => <Sfx key={`d${i}`} src="audio/ding.wav" at={s.end} volume={0.5} />)}
      <Sfx src="audio/hit.wav" at={T_REVEAL - 24} volume={0.9} />
      <Sfx src="audio/ding.wav" at={T_REVEAL + 14} volume={0.6} playbackRate={1.3} />
      <Sfx src="audio/paper.wav" at={T_PUNCH + 30} volume={0.6} />
    </AbsoluteFill>
  );
};
