import React from "react";
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from "remotion";
import { Puppet, NAMES, WHO, type MouthShape } from "../../lib/flat4b/Puppet";
import { Room, WALL } from "../../lib/flat4b/Room";
import { FONT, INK } from "../../lib/flat4b/Props";

/** FLAT 4B character sheet: the eight puppets in two rows inside the set, mouths cycling. Composition id `Cast`. */
export const DURATION = 60;

const SHAPES: MouthShape[] = ["closed", "open", "o", "smile", "big", "flat"];
const COLS = [150, 410, 670, 930];
const ROWS = [
  { y: 1375, scale: 0.44 }, // back row, drawn first
  { y: 1832, scale: 0.46 }, // front row
];
const ROOM_SHIFT = -265; // slide the set up so there is floor for two rows
const LIGHTS_OFF = false; // flip for a night-mode check of the set

const Label: React.FC<{ x: number; y: number; text: string }> = ({ x, y, text }) => {
  const w = text.length * 22 + 44;
  return (
    <g transform={`translate(${x} ${y})`}>
      <rect x={-w / 2} y={-26} width={w} height={52} rx={12} fill="#fff6c8" stroke={INK} strokeWidth={5} />
      <text x={0} y={13} textAnchor="middle" fontFamily={FONT} fontWeight={800} fontSize={34} fill={INK} letterSpacing={1}>{text}</text>
    </g>
  );
};

export const Reel: React.FC = () => {
  const frame = useCurrentFrame();
  const { width, height } = useVideoConfig();
  const mouthFor = (i: number): MouthShape => SHAPES[Math.floor((frame + i * 7) / 10) % SHAPES.length];

  return (
    <AbsoluteFill style={{ background: LIGHTS_OFF ? "#0b1030" : WALL }}>
      <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} style={{ position: "absolute", top: 0, left: 0 }}>
        <g transform={`translate(0 ${ROOM_SHIFT})`}>
          <Room lightsOff={LIGHTS_OFF} bill={["milk  ₹ 80", "wifi  ₹ 400", "door  ₹ 2,000"]} billTotal="₹ 2,480">
            {ROWS.map((row, r) =>
              WHO.slice(r * 4, r * 4 + 4).map((who, i) => {
                const x = COLS[i];
                const y = row.y - ROOM_SHIFT;
                return (
                  <g key={who}>
                    <Puppet who={who} x={x} y={y} scale={who === "jarvo" ? row.scale * 2 : row.scale} mouth={mouthFor(r * 4 + i)} facing={i < 2 ? "right" : "left"} look={0.5} />
                    <Label x={x} y={y + 48} text={NAMES[who]} />
                  </g>
                );
              }),
            )}
          </Room>
        </g>
        {/* title */}
        <g transform="translate(745 250)">
          <rect x={-330} y={-70} width={660} height={140} rx={24} fill="#fff" stroke={INK} strokeWidth={8} transform="rotate(-2)" />
          <text x={0} y={-6} textAnchor="middle" fontFamily={FONT} fontWeight={900} fontSize={84} fill={INK} letterSpacing={6}>FLAT 4B</text>
          <text x={0} y={46} textAnchor="middle" fontFamily={FONT} fontWeight={700} fontSize={34} fill="#d9534f" letterSpacing={8}>THE CAST</text>
        </g>
      </svg>
    </AbsoluteFill>
  );
};
