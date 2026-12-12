import React from "react";
import { useCurrentFrame } from "remotion";
import { INK, FONT, MARKER } from "./Props";

/**
 * FLAT 4B — the set. A plain SVG <g> for a 1080 × 1920 canvas (drop it inside the scene <svg>,
 * under any camera transform). Children render on top of the furniture and under the lights-off tint,
 * so put puppets inside: <Room lightsOff>{puppets}</Room>.
 *
 * Layout (left → right): sofa + low table, gym bag, kitchen counter (Jarvo's spot), big fridge (with the
 * bill), front door on the right wall. Window over the sofa, clock and pendant lamp on the wall.
 */

export const FLOOR_Y = 1480;
export const WALL = "#d6e6d2";
export const WALL_DARK = "#0a1238";

export const ROOM = {
  floorY: FLOOR_Y,
  /** sofa on the left; sit a puppet with pose="sit" at (x, seatY); lie one with pose="sleepSofa" at (lieHipX, seatY) facing="left" */
  sofa: { x: 230, left: 50, right: 410, seatY: FLOOR_Y - 110, backY: FLOOR_Y - 250, lieHipX: 370 },
  /** low table in front of the sofa (top surface) */
  table: { x: 230, y: FLOOR_Y + 90 },
  /** Max's gym bag, on the floor by the sofa (always there) */
  gymBag: { x: 455, y: FLOOR_Y + 40 },
  /** kitchen counter; stand a puppet behind it at (x, floorY) — it hides their legs */
  counter: { x: 595, left: 470, right: 720, topY: FLOOR_Y - 230 },
  /** Jarvo's spot on the counter: <Puppet who="jarvo" x={ROOM.jarvo.x} y={ROOM.jarvo.y} scale={ROOM.jarvo.scale} /> */
  jarvo: { x: 625, y: FLOOR_Y - 230, scale: 0.5 },
  /** the big fridge; the bill is stuck at (billX, billY) */
  fridge: { x: 815, left: 730, right: 900, topY: FLOOR_Y - 560, billX: 815, billY: FLOOR_Y - 250 },
  /** front door on the right wall, hinge on the right; stand a visitor at (standX, floorY) facing="left" */
  door: { x: 990, left: 905, right: 1075, topY: 790, standX: 975, hinge: 1075 },
  window: { x: 230, y: 640, w: 280, h: 300 },
  clock: { x: 600, y: 330 },
  lamp: { x: 560, y: 190 },
  /** handy standing spots on the floor line */
  spots: { left: 300, centre: 560, right: 820 },
};

export type RoomProps = {
  doorOpen?: number; // 0 shut … 1 wide open
  lightsOff?: boolean; // night mode: everything dim blue, Jarvo's spot glows
  bill?: string[]; // lines on the fridge bill (omit for no paper)
  billTotal?: string;
  clockHour?: number; // decimal hours, e.g. 5 = 5:00, 7.5 = 7:30
  children?: React.ReactNode;
};

export const Room: React.FC<RoomProps> = ({ doorOpen = 0, lightsOff = false, bill, billTotal, clockHour = 7.5, children }) => {
  const frame = useCurrentFrame();
  const cloudX = (frame * 0.6) % 420;
  const tick = Math.floor(frame / 30);
  const hourRot = (clockHour % 12) * 30;
  const minRot = (clockHour * 60) % 60 * 6 + frame * 0.02;
  const S = ROOM.sofa, F = ROOM.fridge, D = ROOM.door, C = ROOM.counter, W = ROOM.window;

  return (
    <g>
      {/* wall + floor */}
      <rect x={-200} y={-300} width={1480} height={FLOOR_Y + 300} fill={WALL} />
      <g stroke="#c7dac3" strokeWidth={3}>{Array.from({ length: 15 }, (_, i) => <line key={i} x1={i * 100 - 120} y1={-300} x2={i * 100 - 120} y2={FLOOR_Y} />)}</g>
      <rect x={-200} y={FLOOR_Y} width={1480} height={1200} fill="#c98a5c" />
      <g stroke="#a86f45" strokeWidth={4}>{Array.from({ length: 16 }, (_, i) => <line key={i} x1={-200} y1={FLOOR_Y + 60 + i * 70} x2={1280} y2={FLOOR_Y + 60 + i * 70} />)}</g>
      <g stroke="#a86f45" strokeWidth={3}>{Array.from({ length: 8 }, (_, i) => <line key={i} x1={i * 180 - 100} y1={FLOOR_Y} x2={i * 180 - 160} y2={FLOOR_Y + 1200} />)}</g>
      <rect x={-200} y={FLOOR_Y - 26} width={1480} height={30} fill="#8d5a3b" stroke={INK} strokeWidth={6} />
      <line x1={-200} y1={FLOOR_Y + 4} x2={1280} y2={FLOOR_Y + 4} stroke={INK} strokeWidth={6} />
      {/* rug */}
      <ellipse cx={330} cy={FLOOR_Y + 170} rx={330} ry={90} fill="#d9534f" stroke={INK} strokeWidth={6} />
      <ellipse cx={330} cy={FLOOR_Y + 170} rx={250} ry={62} fill="none" stroke="#f3b562" strokeWidth={10} />

      {/* pendant lamp */}
      <g transform={`translate(${ROOM.lamp.x} 0)`}>
        <line x1={0} y1={-300} x2={0} y2={ROOM.lamp.y - 60} stroke={INK} strokeWidth={6} />
        <path d={`M-90 ${ROOM.lamp.y} l70 -70 h40 l70 70z`} fill={lightsOff ? "#5b6b8a" : "#ffd23f"} stroke={INK} strokeWidth={7} strokeLinejoin="round" />
        <ellipse cx={0} cy={ROOM.lamp.y + 2} rx={90} ry={14} fill={lightsOff ? "#3a4560" : "#fff6c8"} stroke={INK} strokeWidth={6} />
      </g>

      {/* window over the sofa */}
      <g transform={`translate(${W.x - W.w / 2} ${W.y - W.h / 2})`}>
        <rect x={-14} y={-14} width={W.w + 28} height={W.h + 28} rx={8} fill="#fff8e6" stroke={INK} strokeWidth={8} />
        <clipPath id="f4bWindow"><rect x={0} y={0} width={W.w} height={W.h} /></clipPath>
        <rect x={0} y={0} width={W.w} height={W.h} fill={lightsOff ? "#1a2550" : "#8fd0ff"} />
        <g clipPath="url(#f4bWindow)">
          {lightsOff ? (
            <g>
              <circle cx={200} cy={70} r={34} fill="#fff6c8" />
              <circle cx={214} cy={60} r={30} fill="#1a2550" />
              {[[30, 40], [90, 120], [160, 30], [250, 150], [60, 200]].map(([sx, sy], i) => <circle key={i} cx={sx} cy={sy} r={3} fill="#fff" opacity={0.6 + 0.4 * Math.sin(frame * 0.2 + i)} />)}
            </g>
          ) : (
            <g>
              <circle cx={60} cy={60} r={30} fill="#ffe66d" stroke={INK} strokeWidth={4} />
              <g transform={`translate(${cloudX - 140} 0)`}>
                <ellipse cx={120} cy={110} rx={50} ry={26} fill="#fff" stroke={INK} strokeWidth={4} />
                <ellipse cx={156} cy={96} rx={36} ry={28} fill="#fff" stroke={INK} strokeWidth={4} />
              </g>
            </g>
          )}
          {/* city across the road */}
          <g fill={lightsOff ? "#0d1636" : "#7aa6c9"} stroke={INK} strokeWidth={4}>
            <rect x={-10} y={170} width={70} height={140} /><rect x={70} y={130} width={60} height={180} /><rect x={140} y={190} width={80} height={120} /><rect x={230} y={150} width={70} height={160} />
          </g>
          {lightsOff && <g fill="#ffd23f" opacity={0.8}>{[[10, 200], [30, 230], [90, 160], [110, 190], [160, 220], [250, 180], [270, 210]].map(([sx, sy], i) => <rect key={i} x={sx} y={sy} width={10} height={12} />)}</g>}
        </g>
        <line x1={W.w / 2} y1={0} x2={W.w / 2} y2={W.h} stroke={INK} strokeWidth={8} />
        <line x1={0} y1={W.h / 2} x2={W.w} y2={W.h / 2} stroke={INK} strokeWidth={8} />
        <rect x={-30} y={W.h + 14} width={W.w + 60} height={18} rx={4} fill="#fff8e6" stroke={INK} strokeWidth={6} />
        {/* a small plant on the sill */}
        <g transform={`translate(${W.w - 30} ${W.h + 14})`}>
          <path d="M-22 0 l6 -40 h32 l6 40z" fill="#d9794a" stroke={INK} strokeWidth={5} strokeLinejoin="round" />
          <g fill="#5bb36a" stroke={INK} strokeWidth={4}><ellipse cx={-8} cy={-62} rx={12} ry={28} transform="rotate(-25 -8 -62)" /><ellipse cx={14} cy={-66} rx={12} ry={30} transform="rotate(20 14 -66)" /></g>
        </g>
      </g>

      {/* clock */}
      <g transform={`translate(${ROOM.clock.x} ${ROOM.clock.y})`}>
        <circle r={64} fill="#fff" stroke={INK} strokeWidth={8} />
        {[0, 90, 180, 270].map((a) => <line key={a} x1={0} y1={-52} x2={0} y2={-42} stroke={INK} strokeWidth={5} transform={`rotate(${a})`} />)}
        <line x1={0} y1={0} x2={0} y2={-34} stroke={INK} strokeWidth={8} strokeLinecap="round" transform={`rotate(${hourRot})`} />
        <line x1={0} y1={0} x2={0} y2={-48} stroke={INK} strokeWidth={6} strokeLinecap="round" transform={`rotate(${minRot})`} />
        <line x1={0} y1={6} x2={0} y2={-52} stroke="#d9534f" strokeWidth={4} strokeLinecap="round" transform={`rotate(${tick * 6})`} />
        <circle r={7} fill={INK} />
      </g>

      {/* shelf with jars over the counter */}
      <g transform={`translate(${C.left} 900)`}>
        <rect x={0} y={0} width={C.right - C.left} height={16} rx={4} fill="#8d5a3b" stroke={INK} strokeWidth={5} />
        {[30, 90, 150, 205].map((jx, i) => (
          <g key={i}>
            <rect x={jx} y={-56} width={40} height={56} rx={6} fill={["#f5c542", "#8bc34a", "#e8734f", "#fff"][i]} stroke={INK} strokeWidth={5} />
            <rect x={jx - 3} y={-66} width={46} height={14} rx={4} fill="#5a3b2a" stroke={INK} strokeWidth={4} />
          </g>
        ))}
      </g>

      {/* front door, hinged on the right wall */}
      <g>
        <rect x={D.left - 16} y={D.topY - 16} width={D.right - D.left + 32} height={FLOOR_Y - D.topY + 16} fill="#6a4a3a" stroke={INK} strokeWidth={7} />
        <rect x={D.left} y={D.topY} width={D.right - D.left} height={FLOOR_Y - D.topY} fill="#15101f" />
        {doorOpen > 0.05 && <rect x={D.left} y={D.topY} width={D.right - D.left} height={FLOOR_Y - D.topY} fill="#f6e3b4" opacity={0.18 * doorOpen} />}
        <g transform={`translate(${D.hinge} 0) scale(${1 - doorOpen * 0.74} 1) translate(${-D.hinge} 0)`}>
          <rect x={D.left} y={D.topY} width={D.right - D.left} height={FLOOR_Y - D.topY} fill="#3c8d8c" stroke={INK} strokeWidth={7} />
          <rect x={D.left + 22} y={D.topY + 40} width={D.right - D.left - 44} height={200} rx={6} fill="none" stroke={INK} strokeWidth={5} />
          <rect x={D.left + 22} y={D.topY + 300} width={D.right - D.left - 44} height={300} rx={6} fill="none" stroke={INK} strokeWidth={5} />
          <circle cx={D.left + 30} cy={D.topY + 350} r={12} fill="#ffd23f" stroke={INK} strokeWidth={5} />
          <circle cx={D.x} cy={D.topY + 140} r={10} fill="#1a1a22" stroke={INK} strokeWidth={4} />
          <rect x={D.x - 34} y={D.topY + 170} width={68} height={40} rx={6} fill="#d9b85a" stroke={INK} strokeWidth={5} />
          <text x={D.x} y={D.topY + 199} textAnchor="middle" fontFamily={FONT} fontWeight={900} fontSize={28} fill={INK}>4B</text>
        </g>
        {/* light switch beside the door */}
        <rect x={D.left - 60} y={D.topY + 320} width={30} height={44} rx={4} fill="#fff8e6" stroke={INK} strokeWidth={5} />
        <rect x={D.left - 52} y={lightsOff ? D.topY + 340 : D.topY + 326} width={14} height={18} rx={3} fill={INK} />
      </g>

      {/* the big fridge */}
      <g>
        <rect x={F.left} y={F.topY} width={F.right - F.left} height={FLOOR_Y - F.topY} rx={14} fill="#dfe6ee" stroke={INK} strokeWidth={7} />
        <line x1={F.left} y1={F.topY + 180} x2={F.right} y2={F.topY + 180} stroke={INK} strokeWidth={6} />
        <rect x={F.left + 14} y={F.topY + 60} width={12} height={90} rx={6} fill={INK} />
        <rect x={F.left + 14} y={F.topY + 210} width={12} height={160} rx={6} fill={INK} />
        {/* magnets */}
        <circle cx={F.right - 40} cy={F.topY + 40} r={12} fill="#e74c3c" stroke={INK} strokeWidth={4} />
        <rect x={F.right - 70} y={F.topY + 100} width={44} height={30} rx={4} fill="#ffd23f" stroke={INK} strokeWidth={4} />
        <circle cx={F.left + 60} cy={F.topY + 130} r={10} fill="#2f6fe0" stroke={INK} strokeWidth={4} />
        {/* a photo strip */}
        <rect x={F.right - 72} y={F.topY + 360} width={50} height={64} rx={3} fill="#fff" stroke={INK} strokeWidth={4} transform={`rotate(6 ${F.right - 47} ${F.topY + 392})`} />
        <rect x={F.right - 66} y={F.topY + 366} width={38} height={40} fill="#9ad0f5" transform={`rotate(6 ${F.right - 47} ${F.topY + 392})`} />
        {bill && <FridgeBill lines={bill} total={billTotal} x={F.billX} y={F.billY} />}
        <rect x={F.left + 10} y={FLOOR_Y - 20} width={F.right - F.left - 20} height={14} fill="#2b2b33" stroke={INK} strokeWidth={4} />
      </g>

      {/* kitchen counter (Jarvo lives on it) */}
      <g>
        <rect x={C.left} y={C.topY} width={C.right - C.left} height={FLOOR_Y - C.topY} fill="#5bb3a6" stroke={INK} strokeWidth={7} />
        <rect x={C.left - 10} y={C.topY - 18} width={C.right - C.left + 20} height={24} rx={4} fill="#f6e3b4" stroke={INK} strokeWidth={6} />
        {[0, 1].map((i) => (
          <g key={i}>
            <rect x={C.left + 16 + i * ((C.right - C.left) / 2 - 8)} y={C.topY + 30} width={(C.right - C.left) / 2 - 24} height={FLOOR_Y - C.topY - 60} rx={6} fill="#4a9d92" stroke={INK} strokeWidth={5} />
            <rect x={C.left + 44 + i * ((C.right - C.left) / 2 - 8)} y={C.topY + 60} width={40} height={10} rx={5} fill={INK} />
          </g>
        ))}
        {/* Jarvo's mat */}
        <ellipse cx={ROOM.jarvo.x} cy={ROOM.jarvo.y - 2} rx={54} ry={9} fill="#2b2b33" opacity={0.5} />
        {/* kettle */}
        <g transform={`translate(${C.left + 50} ${C.topY - 18})`}>
          <path d="M-26 0 q-6 -52 26 -56 q32 4 26 56z" fill="#e8734f" stroke={INK} strokeWidth={5} strokeLinejoin="round" />
          <path d="M22 -40 l20 -14 l-6 26" fill="#e8734f" stroke={INK} strokeWidth={5} strokeLinejoin="round" />
          <path d="M-22 -40 q-24 6 -10 30" fill="none" stroke={INK} strokeWidth={6} strokeLinecap="round" />
          <rect x={-8} y={-66} width={16} height={12} rx={4} fill={INK} />
        </g>
      </g>

      {/* sofa */}
      <g>
        <rect x={S.left + 10} y={S.backY} width={S.right - S.left - 20} height={S.seatY - S.backY + 30} rx={28} fill="#e26d5a" stroke={INK} strokeWidth={7} />
        <rect x={S.left + 40} y={S.backY + 20} width={(S.right - S.left) / 2 - 50} height={100} rx={18} fill="#f08c7a" stroke={INK} strokeWidth={6} />
        <rect x={S.left + (S.right - S.left) / 2 + 10} y={S.backY + 20} width={(S.right - S.left) / 2 - 50} height={100} rx={18} fill="#f08c7a" stroke={INK} strokeWidth={6} />
        <rect x={S.left + 20} y={S.seatY} width={S.right - S.left - 40} height={70} rx={16} fill="#f08c7a" stroke={INK} strokeWidth={6} />
        <rect x={S.left - 10} y={S.seatY - 40} width={60} height={150} rx={22} fill="#e26d5a" stroke={INK} strokeWidth={7} />
        <rect x={S.right - 50} y={S.seatY - 40} width={60} height={150} rx={22} fill="#e26d5a" stroke={INK} strokeWidth={7} />
        <rect x={S.left + 60} y={S.backY - 10} width={70} height={60} rx={14} fill="#ffd23f" stroke={INK} strokeWidth={6} transform={`rotate(${-12 + Math.sin(frame * 0.05) * 2} ${S.left + 95} ${S.backY + 20})`} />
        <rect x={S.left + 20} y={FLOOR_Y - 20} width={20} height={20} fill="#5a3b2a" stroke={INK} strokeWidth={4} />
        <rect x={S.right - 40} y={FLOOR_Y - 20} width={20} height={20} fill="#5a3b2a" stroke={INK} strokeWidth={4} />
      </g>

      {/* gym bag by the sofa (since episode 1) */}
      <g transform={`translate(${ROOM.gymBag.x} ${ROOM.gymBag.y})`}>
        <rect x={-75} y={-70} width={150} height={70} rx={28} fill="#2b2b33" stroke={INK} strokeWidth={6} />
        <rect x={-75} y={-48} width={150} height={16} fill="#2ecc71" />
        <path d="M-30 -70 q30 -40 60 0" fill="none" stroke={INK} strokeWidth={8} strokeLinecap="round" />
        <path d="M-30 -70 q30 -40 60 0" fill="none" stroke="#2ecc71" strokeWidth={4} strokeLinecap="round" />
        <text x={0} y={-20} textAnchor="middle" fontFamily={FONT} fontWeight={900} fontSize={18} fill="#fff" letterSpacing={2}>GYM</text>
        {/* a sock escaping */}
        <path d="M58 -30 q24 6 20 26 q-14 4 -24 -8" fill="#fff" stroke={INK} strokeWidth={4} strokeLinejoin="round" />
      </g>

      {/* low table in front of the sofa */}
      <g transform={`translate(${ROOM.table.x} ${ROOM.table.y})`}>
        <rect x={-90} y={0} width={14} height={60} fill="#8d5a3b" stroke={INK} strokeWidth={4} />
        <rect x={76} y={0} width={14} height={60} fill="#8d5a3b" stroke={INK} strokeWidth={4} />
        <rect x={-110} y={-20} width={220} height={26} rx={8} fill="#b0743f" stroke={INK} strokeWidth={6} />
        <rect x={-60} y={-34} width={44} height={16} rx={4} fill="#1a1a22" stroke={INK} strokeWidth={3} />
        <circle cx={40} cy={-30} r={14} fill="#fff" stroke={INK} strokeWidth={4} />
      </g>

      {/* the scene's puppets go here */}
      {children}

      {/* lights off: dim blue tint; the lamp is out, Jarvo's spot glows */}
      {lightsOff && (
        <g>
          <rect x={-200} y={-300} width={1480} height={3000} fill={WALL_DARK} opacity={0.72} style={{ mixBlendMode: "multiply" }} />
          <rect x={-200} y={-300} width={1480} height={3000} fill="#101a4a" opacity={0.28} />
          <defs>
            <radialGradient id="f4bNightGlow"><stop offset="0%" stopColor="#49e6ff" stopOpacity={0.55} /><stop offset="100%" stopColor="#49e6ff" stopOpacity={0} /></radialGradient>
            <radialGradient id="f4bMoonGlow"><stop offset="0%" stopColor="#dde8ff" stopOpacity={0.25} /><stop offset="100%" stopColor="#dde8ff" stopOpacity={0} /></radialGradient>
          </defs>
          <ellipse cx={ROOM.jarvo.x} cy={ROOM.jarvo.y - 100} rx={220} ry={160} fill="url(#f4bNightGlow)" opacity={0.75 + 0.25 * Math.sin(frame * 0.3)} />
          <ellipse cx={W.x} cy={W.y + 40} rx={260} ry={260} fill="url(#f4bMoonGlow)" />
        </g>
      )}
    </g>
  );
};

/* ---------------- Fridge bill ----------------
 * A paper stuck on the fridge. (x, y) = centre of the paper top edge; it grows downward as lines are added. */
export const FridgeBill: React.FC<{ lines: string[]; total?: string; x?: number; y?: number; scale?: number; title?: string }> = ({ lines, total, x = ROOM.fridge.billX, y = ROOM.fridge.billY, scale = 1, title = "FLAT 4B — BILL" }) => {
  const n = Math.max(3, lines.length) + (total ? 1 : 0);
  const h = 54 + n * 28 + 18;
  return (
    <g transform={`translate(${x} ${y}) scale(${scale}) rotate(-3)`}>
      <rect x={-72} y={0} width={144} height={h} fill="#fffdf3" stroke={INK} strokeWidth={5} />
      <circle cx={0} cy={0} r={11} fill="#e74c3c" stroke={INK} strokeWidth={4} />
      <text x={0} y={34} textAnchor="middle" fontFamily={MARKER} fontWeight={700} fontSize={17} fill={INK}>{title}</text>
      <line x1={-60} y1={44} x2={60} y2={44} stroke={INK} strokeWidth={3} />
      {lines.map((l, i) => (
        <text key={i} x={-60} y={70 + i * 28} fontFamily={MARKER} fontSize={19} fill={i === lines.length - 1 ? "#d9534f" : INK}>{l}</text>
      ))}
      {total && (
        <g>
          <line x1={-60} y1={54 + lines.length * 28} x2={60} y2={54 + lines.length * 28} stroke={INK} strokeWidth={3} />
          <text x={-60} y={54 + (lines.length + 1) * 28 + 6} fontFamily={MARKER} fontWeight={700} fontSize={21} fill={INK}>{total}</text>
        </g>
      )}
    </g>
  );
};
