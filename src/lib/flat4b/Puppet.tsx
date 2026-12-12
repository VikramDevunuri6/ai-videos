import React, { useId } from "react";
import { useCurrentFrame } from "remotion";
import type { VO } from "../vo";
import { DeliveryBox, INK, FONT, MARKER, Phone, Tablet } from "./Props";

/**
 * FLAT 4B puppet rig — one component, eight characters.
 *
 *   <Puppet who="rohan" x={300} y={FLOOR_Y} scale={0.86} pose="stand" mouth="open" eyes="open" brows="up" look={0.5} facing="right" />
 *
 * Coordinates: (x, y) is the point between the feet on the floor (for `sit` it is the seat, for
 * `sleepSofa` it is the hip resting on the seat). At scale 1 a standing puppet is ~800 px tall
 * and ~320 px wide including arms; use 0.8–0.9 for an episode, ~0.45 for a line-up.
 * `facing="right"` means the character looks toward +x. Props flip with the body but their text stays readable.
 * Jarvo is a smart speaker: `mouth` drives the light ring instead of a mouth; `eyes="closed"` = standby.
 */

export type Who = "rohan" | "tia" | "max" | "priya" | "batra" | "benny" | "kapoor" | "jarvo";
export type MouthShape = "closed" | "open" | "o" | "smile" | "big" | "flat";
export type EyeState = "open" | "closed" | "wide" | "side";
export type BrowState = "neutral" | "up" | "down" | "worried";
export type Pose = "stand" | "sit" | "sleepSofa" | "point" | "holdUp" | "shrug" | "phoneUp" | "doorway";
export type Facing = "left" | "right";
export type Arm = { a1: number; a2: number }; // degrees: shoulder from straight-down toward the front; elbow bend

export const WHO: Who[] = ["rohan", "tia", "max", "priya", "batra", "benny", "kapoor", "jarvo"];
export const NAMES: Record<Who, string> = {
  rohan: "ROHAN", tia: "TIA", max: "MAX", priya: "PRIYA", batra: "MR. BATRA", benny: "BENNY", kapoor: "MRS. KAPOOR", jarvo: "JARVO",
};

export type Character = {
  name: string;
  skin: string; hair: string;
  top: string; top2: string; sleeve: string; bottom: string; shoes: string;
  torsoW: number; // body width
  eyes: EyeState; brows: BrowState; mouth: MouthShape; // resting face
  twoHanded?: boolean; // prop is held with both hands (Benny's box)
  voiceNote: string;
};

export const CHARACTERS: Record<Who, Character> = {
  rohan: { name: "Rohan", skin: "#e2a977", hair: "#2a1b14", top: "#9ec9f5", top2: "#ffffff", sleeve: "#9ec9f5", bottom: "#3b4a6b", shoes: "#5a3b2a", torsoW: 130, eyes: "open", brows: "worried", mouth: "closed", voiceNote: "am_adam" },
  tia: { name: "Tia", skin: "#c98a5e", hair: "#2b1a12", top: "#8e6ad6", top2: "#a98ae6", sleeve: "#8e6ad6", bottom: "#2a2a35", shoes: "#ffffff", torsoW: 190, eyes: "wide", brows: "up", mouth: "smile", voiceNote: "af_sky" },
  max: { name: "Max", skin: "#f1c9a5", hair: "#e0b050", top: "#2ecc71", top2: "#27ae60", sleeve: "#f1c9a5", bottom: "#34495e", shoes: "#ffffff", torsoW: 180, eyes: "open", brows: "neutral", mouth: "smile", voiceNote: "am_puck" },
  priya: { name: "Priya", skin: "#b57a52", hair: "#1a1012", top: "#ffd1dc", top2: "#f49ac1", sleeve: "#2c3e50", bottom: "#ffd1dc", shoes: "#9aa5b1", torsoW: 130, eyes: "side", brows: "down", mouth: "flat", voiceNote: "bf_emma" },
  batra: { name: "Mr. Batra", skin: "#9c6b45", hair: "#8a8a8a", top: "#c9b37e", top2: "#b59f6a", sleeve: "#c9b37e", bottom: "#c9b37e", shoes: "#3b2a1f", torsoW: 185, eyes: "open", brows: "down", mouth: "closed", voiceNote: "am_onyx" },
  benny: { name: "Benny", skin: "#d9a06c", hair: "#3b2a1f", top: "#f4a742", top2: "#e08f2a", sleeve: "#f4a742", bottom: "#4a3b32", shoes: "#2b2b2b", torsoW: 135, eyes: "open", brows: "up", mouth: "smile", twoHanded: true, voiceNote: "am_echo" },
  kapoor: { name: "Mrs. Kapoor", skin: "#c48a60", hair: "#6b4a3a", top: "#d6a3e0", top2: "#f0c9f5", sleeve: "#d6a3e0", bottom: "#d6a3e0", shoes: "#ffb3c6", torsoW: 170, eyes: "open", brows: "up", mouth: "o", voiceNote: "bf_alice" },
  jarvo: { name: "Jarvo", skin: "#3a3f52", hair: "#2a2e3d", top: "#3a3f52", top2: "#4b5168", sleeve: "#3a3f52", bottom: "#3a3f52", shoes: "#1f2230", torsoW: 130, eyes: "open", brows: "neutral", mouth: "closed", voiceNote: "bm_lewis @0.88" },
};

/* ---------- geometry (scale 1, feet at y = 0) ---------- */
const LEG_TOP = -260;
const TORSO_TOP = -560;
const SHOULDER_Y = TORSO_TOP + 40;
const NECK_Y = TORSO_TOP - 15;
const HEAD_R = 82;
const HEAD_CY = NECK_Y - HEAD_R + 10;
const EYE_Y = HEAD_CY - 12;
const MOUTH_Y = HEAD_CY + 48;
const MX = 22; // mouth centre x (3/4 face, toward facing side)

export const PUPPET_HEIGHT = -(HEAD_CY - HEAD_R) + 60; // ≈ 800 incl. hair

const armPoints = (sx: number, sy: number, arm: Arm, L1 = 112, L2 = 100) => {
  const r1 = (arm.a1 * Math.PI) / 180;
  const r2 = ((arm.a1 + arm.a2) * Math.PI) / 180;
  const ex = sx + L1 * Math.sin(r1), ey = sy + L1 * Math.cos(r1);
  const hx = ex + L2 * Math.sin(r2), hy = ey + L2 * Math.cos(r2);
  return { ex, ey, hx, hy };
};

/* arm angles per pose: front = the arm nearer the camera (toward facing side) */
const POSE_ARMS: Record<Pose, { front: Arm; back: Arm }> = {
  stand: { front: { a1: 55, a2: -75 }, back: { a1: -12, a2: 10 } },
  sit: { front: { a1: 55, a2: -75 }, back: { a1: 10, a2: -40 } },
  sleepSofa: { front: { a1: 35, a2: -30 }, back: { a1: 40, a2: -20 } },
  point: { front: { a1: 95, a2: -10 }, back: { a1: -14, a2: 12 } },
  holdUp: { front: { a1: 150, a2: -20 }, back: { a1: -12, a2: 10 } },
  shrug: { front: { a1: 30, a2: 120 }, back: { a1: -30, a2: -120 } },
  phoneUp: { front: { a1: 60, a2: 110 }, back: { a1: -8, a2: 8 } },
  doorway: { front: { a1: 62, a2: -92 }, back: { a1: -10, a2: 8 } },
};

/* ---------- talking helpers ---------- */
/** cycles mouth shapes while `talking`; returns `idle` otherwise */
export const talkMouth = (frame: number, talking: boolean, idle: MouthShape = "closed"): MouthShape => {
  if (!talking) return idle;
  const cyc = Math.floor(frame / 3) % 4;
  return cyc === 0 ? "closed" : cyc === 1 ? "open" : cyc === 2 ? "o" : "open";
};
/** mouth shape for a character given the voiceover: `isMine(lineId)` says whether the line is theirs */
export const mouthFromVO = (vo: VO, frame: number, fps: number, isMine: (lineId: string) => boolean, idle: MouthShape = "closed"): MouthShape => {
  const t = frame / fps;
  const line = vo.lines.find((l) => t >= l.start && t < l.end + 0.1);
  if (!line || !isMine(line.id)) return idle;
  const inWord = line.words.some((w) => t >= w.start && t < w.end - 0.04);
  return inWord ? talkMouth(frame, true) : "closed";
};

/* ---------- component ---------- */
export type PuppetProps = {
  who: Who;
  x?: number; y?: number; scale?: number;
  pose?: Pose;
  mouth?: MouthShape; eyes?: EyeState; brows?: BrowState;
  look?: number; // -1..1 pupil offset toward the facing side
  facing?: Facing;
  headTilt?: number; // degrees, + = nod forward
  tilt?: number; // whole-body rotation about the anchor (degrees)
  bob?: boolean; // idle breathing (default on)
  shake?: number; // px of horizontal jitter
  showProp?: boolean; // signature prop in hand (default on)
  arms?: Partial<{ front: Arm; back: Arm }>; // override the pose's arms
  propLabel?: string; // text on the tablet / box
  propLive?: boolean; // Tia's phone shows the LIVE badge
  opacity?: number;
};

export const Puppet: React.FC<PuppetProps> = (props) => {
  const { who, x = 0, y = 0, scale = 1, pose = "stand", facing = "right", look = 0.4, headTilt = 0, tilt = 0, bob = true, shake = 0, showProp = true, opacity = 1 } = props;
  const frame = useCurrentFrame();
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
  const c = CHARACTERS[who];
  const seed = WHO.indexOf(who) * 1.7;
  const dir = facing === "right" ? 1 : -1;
  const bobY = bob ? Math.sin(frame * 0.1 + seed) * 4 : 0;

  if (who === "jarvo") {
    return (
      <g transform={`translate(${x + shake} ${y}) scale(${scale})`} opacity={opacity}>
        <Jarvo mouth={props.mouth ?? "closed"} eyes={props.eyes ?? "open"} frame={frame} uid={uid} />
      </g>
    );
  }

  const eyes = props.eyes ?? (pose === "sleepSofa" ? "closed" : c.eyes);
  const brows = props.brows ?? c.brows;
  const mouth = props.mouth ?? (pose === "sleepSofa" ? "open" : c.mouth);
  const poseArms = POSE_ARMS[pose];
  const frontArm = props.arms?.front ?? poseArms.front;
  const backArm = props.arms?.back ?? (c.twoHanded && showProp && (pose === "stand" || pose === "doorway" || pose === "sit" || pose === "holdUp") ? poseArms.front : poseArms.back);
  const sitting = pose === "sit" || pose === "sleepSofa";
  const bodyShift = sitting ? -(LEG_TOP + 30) : 0; // hips down to the anchor when seated
  const lean = pose === "doorway" ? -10 : 0;
  const bodyRot = (pose === "sleepSofa" ? -84 : 0) + lean + tilt;

  const front = armPoints(45, SHOULDER_Y, frontArm);
  const back = armPoints(-45, SHOULDER_Y, backArm);
  const lookPx = look * 9;

  /* ----- face parts ----- */
  const eye = (ex: number, key: string) => {
    switch (eyes) {
      case "closed": return <path key={key} d={`M${ex - 16} ${EYE_Y + 4} q16 12 32 0`} stroke={INK} strokeWidth={6} fill="none" strokeLinecap="round" />;
      case "wide": return <g key={key}><ellipse cx={ex} cy={EYE_Y - 6} rx={26} ry={30} fill="#fff" stroke={INK} strokeWidth={5} /><circle cx={ex + lookPx} cy={EYE_Y - 4} r={7} fill={INK} /></g>;
      case "side": return <g key={key}><ellipse cx={ex} cy={EYE_Y} rx={19} ry={14} fill="#fff" stroke={INK} strokeWidth={5} /><circle cx={ex + 10 * Math.sign(look || 1)} cy={EYE_Y + 1} r={7} fill={INK} /><path d={`M${ex - 19} ${EYE_Y - 6} q19 -8 38 0`} stroke={INK} strokeWidth={5} fill="none" /></g>;
      default: return <g key={key}><ellipse cx={ex} cy={EYE_Y} rx={17} ry={20} fill="#fff" stroke={INK} strokeWidth={5} /><circle cx={ex + lookPx} cy={EYE_Y + 2} r={8} fill={INK} /></g>;
    }
  };
  const brow = (ex: number, inner: boolean, key: string) => {
    let dy = -36, rot = 0;
    if (brows === "up") dy = -50;
    if (brows === "down") { rot = inner ? -18 : 18; dy = -30; }
    if (brows === "worried") { rot = inner ? 16 : -16; dy = -44; }
    const w = who === "batra" ? 12 : 8;
    return <line key={key} x1={ex - 18} y1={EYE_Y + dy} x2={ex + 18} y2={EYE_Y + dy} stroke={who === "batra" ? c.hair : INK} strokeWidth={w} strokeLinecap="round" transform={`rotate(${rot} ${ex} ${EYE_Y + dy})`} />;
  };
  const mouthEl = () => {
    switch (mouth) {
      case "open": return <ellipse cx={MX} cy={MOUTH_Y + 6} rx={16} ry={20} fill="#5a1b22" stroke={INK} strokeWidth={5} />;
      case "big": return <g><ellipse cx={MX} cy={MOUTH_Y + 14} rx={30} ry={34} fill="#5a1b22" stroke={INK} strokeWidth={5} /><ellipse cx={MX} cy={MOUTH_Y + 34} rx={16} ry={10} fill="#e86a7a" /></g>;
      case "o": return <circle cx={MX} cy={MOUTH_Y + 6} r={13} fill="#5a1b22" stroke={INK} strokeWidth={5} />;
      case "smile": return <path d={`M${MX - 26} ${MOUTH_Y} q26 26 52 0`} stroke={INK} strokeWidth={6} fill="none" strokeLinecap="round" />;
      case "flat": return <line x1={MX - 30} y1={MOUTH_Y + 6} x2={MX + 30} y2={MOUTH_Y + 6} stroke={INK} strokeWidth={7} strokeLinecap="round" />;
      default: return <line x1={MX - 20} y1={MOUTH_Y + 4} x2={MX + 20} y2={MOUTH_Y + 4} stroke={INK} strokeWidth={6} strokeLinecap="round" />;
    }
  };

  /* ----- arms ----- */
  const armEl = (pts: ReturnType<typeof armPoints>, sx: number, withProp: boolean, pointing: boolean) => (
    <g>
      <polyline points={`${sx},${SHOULDER_Y} ${pts.ex},${pts.ey} ${pts.hx},${pts.hy}`} stroke={INK} strokeWidth={42} fill="none" strokeLinecap="round" strokeLinejoin="round" />
      <line x1={sx} y1={SHOULDER_Y} x2={pts.ex} y2={pts.ey} stroke={c.sleeve} strokeWidth={30} strokeLinecap="round" />
      <line x1={pts.ex} y1={pts.ey} x2={pts.hx} y2={pts.hy} stroke={c.skin} strokeWidth={30} strokeLinecap="round" />
      <circle cx={pts.hx} cy={pts.hy} r={22} fill={c.skin} stroke={INK} strokeWidth={6} />
      {pointing && <rect x={pts.hx + 10} y={pts.hy - 9} width={40} height={18} rx={9} fill={c.skin} stroke={INK} strokeWidth={5} />}
      {withProp && <g transform={`translate(${pts.hx} ${pts.hy}) scale(${dir} 1)`}><HandProp who={who} frame={frame} label={props.propLabel} live={props.propLive} /></g>}
    </g>
  );
  const propInHand = showProp && pose !== "shrug" && pose !== "point";
  const twoHand = c.twoHanded && propInHand;

  /* ----- legs ----- */
  const legs = () => {
    if (who === "kapoor") return null; // the nightgown covers them
    const shorts = who === "max" || who === "benny";
    if (sitting) {
      return [-45, 10].map((lx, i) => (
        <g key={i}>
          <rect x={lx} y={-44} width={130} height={40} rx={14} fill={c.bottom} stroke={INK} strokeWidth={6} />
          <rect x={lx + 88} y={-20} width={40} height={shorts ? 90 : 150} rx={12} fill={shorts ? c.skin : c.bottom} stroke={INK} strokeWidth={6} />
          {shorts && <rect x={lx + 88} y={70} width={40} height={80} rx={12} fill={c.skin} stroke={INK} strokeWidth={6} />}
          <path d={`M${lx + 80} 140 h56 a14 14 0 0 1 14 14 v2 h-82 v-2 a14 14 0 0 1 12 -14z`} fill={c.shoes} stroke={INK} strokeWidth={6} strokeLinejoin="round" />
        </g>
      ));
    }
    return [-42, 14].map((lx, i) => (
      <g key={i}>
        {shorts ? (
          <g>
            <rect x={lx - 4} y={LEG_TOP + 110} width={40} height={-LEG_TOP - 106} rx={12} fill={c.skin} stroke={INK} strokeWidth={6} />
            <rect x={lx - 6} y={LEG_TOP} width={44} height={130} rx={12} fill={c.bottom} stroke={INK} strokeWidth={6} />
          </g>
        ) : (
          <rect x={lx - 4} y={LEG_TOP} width={40} height={-LEG_TOP + 4} rx={12} fill={c.bottom} stroke={INK} strokeWidth={6} />
        )}
        {who === "priya" && <g stroke={c.top2} strokeWidth={6}>{[0, 1, 2].map((k) => <line key={k} x1={lx + 8 + k * 10} y1={LEG_TOP + 10} x2={lx + 8 + k * 10} y2={-20} />)}</g>}
        <path d={`M${lx - 14} -8 h58 a14 14 0 0 1 14 14 v2 h-82 v-2 a14 14 0 0 1 10 -14z`} fill={c.shoes} stroke={INK} strokeWidth={6} strokeLinejoin="round" />
      </g>
    ));
  };

  const clip = pose === "doorway" ? `url(#door${uid})` : undefined;

  return (
    <g transform={`translate(${x + shake} ${y + bobY}) rotate(${bodyRot}) scale(${dir * scale} ${scale})`} opacity={opacity}>
      {pose === "doorway" && <clipPath id={`door${uid}`}><rect x={-20} y={-1000} width={600} height={1200} /></clipPath>}
      <g clipPath={clip}>
        <g transform={`translate(0 ${bodyShift})`}>
          {/* back arm */}
          {armEl(back, -45, false, false)}
          {/* behind-the-head hair / hood */}
          <BackHair who={who} c={c} />
        </g>
        {/* legs stay on the anchor */}
        {legs()}
        <g transform={`translate(0 ${bodyShift})`}>
          <Torso who={who} c={c} sitting={sitting} dir={dir} />
          {/* neck */}
          <rect x={-18} y={NECK_Y - 20} width={36} height={40} fill={c.skin} stroke={INK} strokeWidth={6} />
          {/* head (rotates about the neck) */}
          <g transform={`rotate(${headTilt} 0 ${NECK_Y})`}>
            <circle cx={0} cy={HEAD_CY} r={HEAD_R} fill={c.skin} stroke={INK} strokeWidth={7} />
            <circle cx={-HEAD_R + 2} cy={HEAD_CY + 8} r={16} fill={c.skin} stroke={INK} strokeWidth={5} />
            <FrontHair who={who} c={c} frame={frame} />
            {eye(-6, "e1")}{eye(46, "e2")}
            {brow(-6, false, "b1")}{brow(46, true, "b2")}
            {/* nose */}
            <circle cx={HEAD_R - 14} cy={HEAD_CY + 18} r={who === "batra" || who === "kapoor" ? 15 : 10} fill={who === "batra" ? "#8a5a38" : c.skin} stroke={INK} strokeWidth={5} />
            {who === "batra" && <path d={`M-10 ${MOUTH_Y - 16} q32 -22 66 0 q-12 14 -33 10 q-21 4 -33 -10z`} fill="#2b2b2b" stroke={INK} strokeWidth={4} />}
            {who === "rohan" && <Glasses />}
            {who === "benny" && <g fill="#b5733f">{[[-20, 28], [-6, 36], [8, 30], [60, 30], [70, 40]].map(([fx, fy], i) => <circle key={i} cx={fx} cy={HEAD_CY + fy} r={3.5} />)}</g>}
            {mouthEl()}
            {/* blush */}
            <circle cx={-36} cy={HEAD_CY + 30} r={who === "kapoor" ? 13 : 9} fill="#f3a39a" opacity={0.7} />
            <Headwear who={who} c={c} />
          </g>
          {/* front arm with the prop; two-handed props sit between the hands */}
          {twoHand ? (
            <g>
              {armEl(front, 45, false, false)}
              <g transform={`translate(${(front.hx + back.hx) / 2} ${front.hy - 8}) scale(${dir} 1)`}><HandProp who={who} frame={frame} label={props.propLabel} /></g>
            </g>
          ) : (
            armEl(front, 45, propInHand, pose === "point")
          )}
        </g>
      </g>
    </g>
  );
};

/* ---------- costume pieces ---------- */
const Torso: React.FC<{ who: Who; c: Character; sitting: boolean; dir: number }> = ({ who, c, sitting, dir }) => {
  const w = c.torsoW;
  const bottom = LEG_TOP + 30; // torso bottom edge
  const h = bottom - TORSO_TOP;
  switch (who) {
    case "rohan":
      return (
        <g>
          <rect x={-w / 2} y={TORSO_TOP} width={w} height={h} rx={34} fill={c.top} stroke={INK} strokeWidth={7} />
          <line x1={0} y1={TORSO_TOP + 40} x2={0} y2={bottom - 10} stroke={INK} strokeWidth={4} />
          {[0, 1, 2, 3].map((i) => <circle key={i} cx={0} cy={TORSO_TOP + 70 + i * 55} r={5} fill={INK} />)}
          <path d={`M-34 ${TORSO_TOP + 4} l34 44 l34 -44 l-12 -8 l-22 24 l-22 -24z`} fill={c.top2} stroke={INK} strokeWidth={5} strokeLinejoin="round" />
          <rect x={14} y={TORSO_TOP + 70} width={34} height={40} rx={4} fill="none" stroke={INK} strokeWidth={4} />
          <rect x={20} y={TORSO_TOP + 64} width={8} height={30} rx={3} fill="#2f6fe0" stroke={INK} strokeWidth={3} />
          <rect x={-w / 2 - 4} y={bottom - 30} width={w + 8} height={22} rx={6} fill="#5a3b2a" stroke={INK} strokeWidth={5} />
        </g>
      );
    case "tia":
      return (
        <g>
          <rect x={-w / 2} y={TORSO_TOP - 6} width={w} height={h + 40} rx={44} fill={c.top} stroke={INK} strokeWidth={7} />
          <path d={`M-60 ${bottom - 40} h120 v60 h-120z`} fill={c.top2} stroke={INK} strokeWidth={5} strokeLinejoin="round" />
          <line x1={-14} y1={TORSO_TOP + 30} x2={-18} y2={TORSO_TOP + 120} stroke="#fff" strokeWidth={5} strokeLinecap="round" />
          <line x1={14} y1={TORSO_TOP + 30} x2={20} y2={TORSO_TOP + 130} stroke="#fff" strokeWidth={5} strokeLinecap="round" />
          <circle cx={-18} cy={TORSO_TOP + 124} r={5} fill="#fff" stroke={INK} strokeWidth={2} />
          <circle cx={20} cy={TORSO_TOP + 134} r={5} fill="#fff" stroke={INK} strokeWidth={2} />
          <path d={`M-50 ${TORSO_TOP + 10} q50 40 100 0`} stroke={INK} strokeWidth={5} fill="none" />
        </g>
      );
    case "max":
      return (
        <g>
          <rect x={-w / 2} y={TORSO_TOP} width={w} height={h} rx={44} fill={c.skin} stroke={INK} strokeWidth={7} />
          <path d={`M${-w / 2 + 6} ${TORSO_TOP + 95} q${w / 2 - 6} -30 ${w - 12} 0 v${h - 100} h${-(w - 12)}z`} fill={c.top} stroke={INK} strokeWidth={6} strokeLinejoin="round" />
          <line x1={-48} y1={TORSO_TOP + 10} x2={-58} y2={TORSO_TOP + 92} stroke={c.top} strokeWidth={22} strokeLinecap="round" />
          <line x1={48} y1={TORSO_TOP + 10} x2={58} y2={TORSO_TOP + 92} stroke={c.top} strokeWidth={22} strokeLinecap="round" />
          <text x={0} y={TORSO_TOP + 180} textAnchor="middle" fontFamily={FONT} fontWeight={900} fontSize={34} fill={c.top2} letterSpacing={2} transform={`scale(${dir} 1)`}>GYM</text>
          <path d={`M-12 ${TORSO_TOP + 108} q12 -20 24 0`} stroke={INK} strokeWidth={4} fill="none" />
        </g>
      );
    case "priya":
      return (
        <g>
          <rect x={-w / 2} y={TORSO_TOP} width={w} height={h} rx={30} fill={c.top} stroke={INK} strokeWidth={7} />
          <g stroke={c.top2} strokeWidth={7}>{[-40, -20, 0, 20, 40].map((lx) => <line key={lx} x1={lx} y1={TORSO_TOP + 8} x2={lx} y2={bottom - 8} />)}</g>
          {/* blazer, open */}
          <path d={`M${-w / 2 - 14} ${TORSO_TOP + 10} h54 l-10 60 l-16 ${h - 80} h-40 z`} fill={c.sleeve} stroke={INK} strokeWidth={6} strokeLinejoin="round" />
          <path d={`M${w / 2 + 14} ${TORSO_TOP + 10} h-54 l10 60 l16 ${h - 80} h40 z`} fill={c.sleeve} stroke={INK} strokeWidth={6} strokeLinejoin="round" />
          <path d={`M-34 ${TORSO_TOP + 10} l24 62 l-14 20z`} fill="#3d5068" stroke={INK} strokeWidth={4} strokeLinejoin="round" />
          <path d={`M34 ${TORSO_TOP + 10} l-24 62 l14 20z`} fill="#3d5068" stroke={INK} strokeWidth={4} strokeLinejoin="round" />
        </g>
      );
    case "batra":
      return (
        <g>
          <rect x={-w / 2} y={TORSO_TOP} width={w} height={h} rx={56} fill={c.top} stroke={INK} strokeWidth={7} />
          <line x1={0} y1={TORSO_TOP + 36} x2={0} y2={bottom - 30} stroke={INK} strokeWidth={4} />
          {[0, 1, 2].map((i) => <circle key={i} cx={0} cy={TORSO_TOP + 80 + i * 60} r={6} fill={INK} />)}
          {[-56, 16].map((px) => (
            <g key={px}>
              <rect x={px} y={TORSO_TOP + 60} width={44} height={50} rx={5} fill={c.top2} stroke={INK} strokeWidth={5} />
              <rect x={px - 2} y={TORSO_TOP + 56} width={48} height={16} rx={4} fill={c.top} stroke={INK} strokeWidth={4} />
            </g>
          ))}
          <rect x={-78} y={TORSO_TOP + 8} width={46} height={16} rx={6} fill={c.top2} stroke={INK} strokeWidth={4} />
          <rect x={32} y={TORSO_TOP + 8} width={46} height={16} rx={6} fill={c.top2} stroke={INK} strokeWidth={4} />
          <path d={`M-34 ${TORSO_TOP + 4} l34 40 l34 -40 l-14 -6 l-20 20 l-20 -20z`} fill={c.top2} stroke={INK} strokeWidth={5} strokeLinejoin="round" />
          <rect x={-w / 2 - 4} y={bottom - 34} width={w + 8} height={26} rx={6} fill="#4a3324" stroke={INK} strokeWidth={5} />
          <rect x={-14} y={bottom - 36} width={28} height={30} rx={4} fill="#d9b85a" stroke={INK} strokeWidth={4} />
        </g>
      );
    case "benny":
      return (
        <g>
          <rect x={-w / 2} y={TORSO_TOP} width={w} height={h} rx={34} fill={c.top} stroke={INK} strokeWidth={7} />
          <path d={`M-30 ${TORSO_TOP + 4} l30 36 l30 -36z`} fill={c.top2} stroke={INK} strokeWidth={5} strokeLinejoin="round" />
          <rect x={-56} y={TORSO_TOP + 60} width={50} height={24} rx={4} fill="#fff" stroke={INK} strokeWidth={4} />
          <text x={-31} y={TORSO_TOP + 78} textAnchor="middle" fontFamily={FONT} fontWeight={800} fontSize={14} fill={INK} transform={`scale(${dir} 1) translate(${dir < 0 ? 62 : 0} 0)`}>BENNY</text>
          <rect x={-w / 2 - 4} y={bottom - 30} width={w + 8} height={22} rx={6} fill="#2b2b2b" stroke={INK} strokeWidth={5} />
          <path d={`M${-w / 2 + 10} ${TORSO_TOP + 150} q${w / 2 - 10} 30 ${w - 20} 0`} stroke={c.top2} strokeWidth={8} fill="none" />
        </g>
      );
    case "kapoor": {
      const hem = sitting ? -80 : 0; // seated: the body is already shifted down to the seat, so the gown ends at the floor (110 below the seat), not 200 px into it
      return (
        <g>
          <path d={`M-70 ${TORSO_TOP + 10} q-10 ${h + 40} -60 ${h + 190 + hem} h260 q-50 -150 -60 ${-(h + 190 + hem)}z`} fill={c.top} stroke={INK} strokeWidth={7} strokeLinejoin="round" />
          <path d={`M-130 ${hem - 8} h260 v6 q-130 20 -260 0z`} fill="#fff" stroke={INK} strokeWidth={5} strokeLinejoin="round" />
          <g fill={c.top2}>{[[-40, 80], [30, 140], [-20, 230], [50, 300], [-60, 330], [80, 200], [10, 20]].map(([fx, fy], i) => <circle key={i} cx={fx} cy={TORSO_TOP + fy} r={11} />)}</g>
          <path d={`M-46 ${TORSO_TOP + 10} q46 36 92 0`} stroke="#fff" strokeWidth={10} fill="none" />
          <path d={`M-46 ${TORSO_TOP + 10} q46 36 92 0`} stroke={INK} strokeWidth={4} fill="none" />
          {!sitting && [-40, 22].map((sx) => <path key={sx} d={`M${sx - 14} -8 h58 a14 14 0 0 1 14 14 v2 h-82 v-2 a14 14 0 0 1 10 -14z`} fill={c.shoes} stroke={INK} strokeWidth={6} strokeLinejoin="round" />)}
        </g>
      );
    }
    default:
      return <rect x={-w / 2} y={TORSO_TOP} width={w} height={h} rx={34} fill={c.top} stroke={INK} strokeWidth={7} />;
  }
};

const BackHair: React.FC<{ who: Who; c: Character }> = ({ who, c }) => {
  switch (who) {
    case "tia": // hood behind the head
      return <path d={`M-118 ${NECK_Y + 40} q-16 -150 86 -176 q100 -14 140 70 q14 60 -4 106z`} fill={c.top2} stroke={INK} strokeWidth={6} strokeLinejoin="round" />;
    case "priya": // long straight bob
      return <path d={`M${-HEAD_R - 12} ${HEAD_CY - 30} q0 -90 82 -94 q86 4 90 94 v120 q-10 20 -30 20 h-120 q-20 0 -22 -20z`} fill={c.hair} stroke={INK} strokeWidth={6} strokeLinejoin="round" />;
    case "kapoor":
      return <path d={`M${-HEAD_R - 6} ${HEAD_CY - 20} q0 -80 82 -84 q80 4 84 84 v60 q-6 18 -24 18 h-120 q-18 0 -22 -18z`} fill={c.hair} stroke={INK} strokeWidth={6} strokeLinejoin="round" />;
    default:
      return null;
  }
};

const FrontHair: React.FC<{ who: Who; c: Character; frame: number }> = ({ who, c, frame }) => {
  const top = HEAD_CY - HEAD_R;
  switch (who) {
    case "rohan": // neat, side-parted
      return <path d={`M${-HEAD_R - 2} ${HEAD_CY - 14} q-4 -60 40 -74 q40 -12 76 6 l12 20 q-30 -14 -52 -4 q-30 10 -70 54z`} fill={c.hair} stroke={INK} strokeWidth={6} strokeLinejoin="round" />;
    case "tia": // hairline under the bun
      return <path d={`M${-HEAD_R} ${HEAD_CY - 20} q10 -60 80 -64 q50 2 72 40 q-40 -24 -80 -14 q-40 10 -72 38z`} fill={c.hair} stroke={INK} strokeWidth={6} strokeLinejoin="round" />;
    case "max": // short spiky
      return <path d={`M${-HEAD_R + 4} ${HEAD_CY - 30} l-6 -44 l26 20 l6 -50 l24 30 l14 -52 l16 40 l22 -34 l2 44 l24 -16 l-14 46z`} fill={c.hair} stroke={INK} strokeWidth={6} strokeLinejoin="round" />;
    case "priya": // fringe
      return <path d={`M${-HEAD_R - 2} ${HEAD_CY - 10} q0 -84 82 -86 q78 2 84 70 q-30 -30 -70 -20 q-20 -16 -50 4 q-30 -10 -46 32z`} fill={c.hair} stroke={INK} strokeWidth={6} strokeLinejoin="round" />;
    case "batra": // bald with a comb-over
      return (
        <g>
          <path d={`M${-HEAD_R + 4} ${HEAD_CY - 6} q-8 -40 20 -56 q-8 30 4 60z`} fill={c.hair} stroke={INK} strokeWidth={5} strokeLinejoin="round" />
          <path d={`M${HEAD_R - 4} ${HEAD_CY - 6} q8 -40 -20 -56 q8 30 -4 60z`} fill={c.hair} stroke={INK} strokeWidth={5} strokeLinejoin="round" />
          <g stroke={c.hair} strokeWidth={5} fill="none" strokeLinecap="round">
            <path d={`M-60 ${top + 26} q50 -30 110 -6`} /><path d={`M-56 ${top + 42} q50 -28 108 -10`} />
          </g>
        </g>
      );
    case "benny": // tufts under the cap
      return <path d={`M${-HEAD_R + 2} ${HEAD_CY - 20} q20 -30 60 -26 q40 -4 70 26 q-40 -10 -70 2 q-30 -8 -60 -2z`} fill={c.hair} stroke={INK} strokeWidth={5} strokeLinejoin="round" />;
    case "kapoor":
      return <path d={`M${-HEAD_R} ${HEAD_CY - 24} q20 -50 82 -52 q60 2 80 46 q-40 -18 -80 -10 q-40 6 -82 16z`} fill={c.hair} stroke={INK} strokeWidth={6} strokeLinejoin="round" />;
    default:
      return null;
  }
};

const Headwear: React.FC<{ who: Who; c: Character }> = ({ who, c }) => {
  const top = HEAD_CY - HEAD_R;
  switch (who) {
    case "tia": // bun with a pen stuck through it
      return (
        <g>
          <line x1={-40} y1={top - 10} x2={44} y2={top - 54} stroke="#ffd23f" strokeWidth={11} strokeLinecap="round" />
          <line x1={-40} y1={top - 10} x2={44} y2={top - 54} stroke={INK} strokeWidth={3} strokeLinecap="round" opacity={0.6} />
          <path d={`M44 ${top - 54} l14 -8 l-6 14z`} fill={INK} />
          <circle cx={-6} cy={top - 14} r={36} fill={c.hair} stroke={INK} strokeWidth={6} />
          <path d={`M-30 ${top - 20} q24 -16 48 0`} stroke="#5a3b2a" strokeWidth={4} fill="none" />
        </g>
      );
    case "max": // headband
      return (
        <g>
          <path d={`M${-HEAD_R - 2} ${HEAD_CY - 30} q82 -26 164 0 v22 q-82 -22 -164 0z`} fill="#e74c3c" stroke={INK} strokeWidth={5} strokeLinejoin="round" />
          <path d={`M${-HEAD_R - 2} ${HEAD_CY - 20} l-26 -14 l10 24 l-18 14z`} fill="#e74c3c" stroke={INK} strokeWidth={5} strokeLinejoin="round" />
        </g>
      );
    case "benny": // red cap, brim to the front
      return (
        <g>
          <path d={`M${-HEAD_R - 6} ${HEAD_CY - 26} q6 -80 86 -84 q78 4 86 84z`} fill="#e03131" stroke={INK} strokeWidth={6} strokeLinejoin="round" />
          <path d={`M30 ${HEAD_CY - 28} h86 a12 12 0 0 1 0 20 h-86z`} fill="#c0392b" stroke={INK} strokeWidth={6} strokeLinejoin="round" />
          <rect x={-HEAD_R - 8} y={HEAD_CY - 34} width={HEAD_R * 2 + 16} height={14} rx={6} fill="#c0392b" stroke={INK} strokeWidth={5} />
          <circle cx={6} cy={top - 4} r={9} fill="#e03131" stroke={INK} strokeWidth={4} />
        </g>
      );
    case "kapoor": // curlers
      return (
        <g>
          {[-62, -24, 14, 52].map((cx, i) => (
            <g key={i} transform={`translate(${cx} ${top - 6 + Math.abs(i - 1.5) * 10}) rotate(${(i - 1.5) * 18})`}>
              <rect x={-18} y={-16} width={36} height={32} rx={9} fill="#ff8fb1" stroke={INK} strokeWidth={5} />
              <g stroke="#ffd1dc" strokeWidth={3}><line x1={-10} y1={-12} x2={-10} y2={12} /><line x1={0} y1={-12} x2={0} y2={12} /><line x1={10} y1={-12} x2={10} y2={12} /></g>
            </g>
          ))}
        </g>
      );
    default:
      return null;
  }
};

const Glasses: React.FC = () => (
  <g fill="#bfe6ff" fillOpacity={0.35} stroke={INK} strokeWidth={5}>
    <circle cx={-6} cy={EYE_Y} r={27} /><circle cx={46} cy={EYE_Y} r={27} />
    <line x1={21} y1={EYE_Y - 4} x2={19} y2={EYE_Y - 4} strokeWidth={6} />
    <line x1={-33} y1={EYE_Y - 6} x2={-78} y2={EYE_Y - 14} strokeWidth={5} />
  </g>
);

/* ---------- signature hand props (drawn un-mirrored, anchored at the hand) ---------- */
const HandProp: React.FC<{ who: Who; frame: number; label?: string; live?: boolean }> = ({ who, frame, label, live }) => {
  const wob = Math.sin(frame * 0.1) * 2;
  switch (who) {
    case "rohan":
      return <Tablet label={label ?? "Fridge_v7_FINAL"} x={0} y={-26} rotate={-8 + wob} scale={0.95} />;
    case "tia":
      return <Phone x={0} y={-30} rotate={12 + wob} live={live} />;
    case "max": // shaker bottle
      return (
        <g transform={`translate(0 -34) rotate(${-6 + wob})`}>
          <rect x={-26} y={-60} width={52} height={120} rx={12} fill="#9ad0f5" stroke={INK} strokeWidth={6} />
          <rect x={-26} y={-20} width={52} height={70} rx={10} fill="#d9f2ff" opacity={0.7} />
          <rect x={-30} y={-78} width={60} height={26} rx={8} fill="#2b2b2b" stroke={INK} strokeWidth={5} />
          <rect x={-8} y={-96} width={16} height={22} rx={5} fill="#2b2b2b" stroke={INK} strokeWidth={4} />
          <g stroke="#fff" strokeWidth={3} opacity={0.8}><line x1={-16} y1={-30} x2={16} y2={-30} /><line x1={-16} y1={-10} x2={16} y2={-10} /><line x1={-16} y1={10} x2={16} y2={10} /></g>
        </g>
      );
    case "priya": // mug that says "no"
      return (
        <g transform="translate(0 -22)">
          <path d={`M30 -22 q30 0 30 24 q0 24 -30 24`} stroke={INK} strokeWidth={10} fill="none" />
          <path d={`M30 -22 q30 0 30 24 q0 24 -30 24`} stroke="#fff" strokeWidth={4} fill="none" />
          <rect x={-34} y={-44} width={68} height={82} rx={8} fill="#fff" stroke={INK} strokeWidth={6} />
          <text x={0} y={14} textAnchor="middle" fontFamily={MARKER} fontWeight={700} fontSize={36} fill={INK}>no</text>
          <path d={`M-14 -58 q6 -10 0 -20`} stroke="#c7c7c7" strokeWidth={4} fill="none" strokeLinecap="round" opacity={0.8} />
          <path d={`M6 -62 q6 -10 0 -20`} stroke="#c7c7c7" strokeWidth={4} fill="none" strokeLinecap="round" opacity={0.8} />
        </g>
      );
    case "batra": // a bunch of keys, jingling
      return (
        <g transform={`rotate(${Math.sin(frame * 0.3) * 5})`}>
          <circle cx={0} cy={6} r={20} fill="none" stroke="#8a8a8a" strokeWidth={9} />
          <circle cx={0} cy={6} r={20} fill="none" stroke={INK} strokeWidth={3} />
          {[-40, -14, 14, 40].map((a, i) => (
            <g key={i} transform={`rotate(${a + Math.sin(frame * 0.3 + i) * 6} 0 20) translate(0 24)`}>
              <rect x={-7} y={0} width={14} height={62} rx={4} fill={["#d9b85a", "#c0c0c0", "#d9b85a", "#b87333"][i]} stroke={INK} strokeWidth={4} />
              <circle cx={0} cy={6} r={11} fill={["#d9b85a", "#c0c0c0", "#d9b85a", "#b87333"][i]} stroke={INK} strokeWidth={4} />
              <rect x={6} y={44} width={8} height={6} fill={INK} /><rect x={6} y={54} width={8} height={5} fill={INK} />
            </g>
          ))}
        </g>
      );
    case "benny":
      return <DeliveryBox label={label ?? "TIA"} x={0} y={-40} scale={0.95} />;
    case "kapoor": // steel plate of food
      return (
        <g transform="translate(16 -8)">
          <ellipse cx={0} cy={0} rx={78} ry={22} fill="#cfd8dc" stroke={INK} strokeWidth={6} />
          <ellipse cx={0} cy={-3} rx={60} ry={13} fill="#eceff1" />
          <ellipse cx={-10} cy={-14} rx={40} ry={18} fill="#f5c542" stroke={INK} strokeWidth={5} />
          <ellipse cx={-10} cy={-24} rx={28} ry={10} fill="#ffe08a" />
          <circle cx={26} cy={-14} r={11} fill="#8bc34a" stroke={INK} strokeWidth={4} />
          <circle cx={-44} cy={-10} r={9} fill="#e74c3c" stroke={INK} strokeWidth={4} />
          {[0, 1, 2].map((i) => <path key={i} d={`M${-30 + i * 22} -40 q6 -12 0 -24`} stroke="#fff" strokeWidth={4} fill="none" strokeLinecap="round" opacity={0.5 + 0.4 * Math.sin(frame * 0.15 + i)} />)}
        </g>
      );
    default:
      return null;
  }
};

/* ---------- JARVO: the smart speaker ---------- */
const RING: Record<MouthShape, { glow: number; w: number }> = {
  closed: { glow: 0.35, w: 10 }, flat: { glow: 0.5, w: 10 }, smile: { glow: 0.7, w: 12 }, o: { glow: 0.85, w: 14 }, open: { glow: 0.95, w: 16 }, big: { glow: 1, w: 22 },
};
export const JARVO_HEIGHT = 250;

const Jarvo: React.FC<{ mouth: MouthShape; eyes: EyeState; frame: number; uid: string }> = ({ mouth, eyes, frame, uid }) => {
  const standby = eyes === "closed";
  const r = RING[mouth];
  const pulse = 0.5 + 0.5 * Math.sin(frame * 0.35);
  const glow = standby ? 0.12 + pulse * 0.1 : r.glow * (0.85 + 0.15 * pulse);
  const w = standby ? 6 : r.w;
  const ring = "#49e6ff";
  return (
    <g>
      <defs>
        <filter id={`glow${uid}`} x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="14" /></filter>
      </defs>
      {/* glow halo */}
      <ellipse cx={0} cy={-JARVO_HEIGHT + 30} rx={110} ry={50} fill={ring} opacity={glow * 0.55} filter={`url(#glow${uid})`} />
      {/* body */}
      <rect x={-65} y={-JARVO_HEIGHT} width={130} height={JARVO_HEIGHT} rx={26} fill="#3a3f52" stroke={INK} strokeWidth={7} />
      {/* speaker mesh */}
      <g fill="#262a38">
        {Array.from({ length: 6 }, (_, row) => Array.from({ length: 5 }, (_, col) => <circle key={`${row}${col}`} cx={-40 + col * 20} cy={-JARVO_HEIGHT + 80 + row * 22} r={5} />))}
      </g>
      {/* light ring */}
      <ellipse cx={0} cy={-JARVO_HEIGHT + 30} rx={58} ry={18} fill="none" stroke={ring} strokeWidth={w} opacity={glow} />
      <ellipse cx={0} cy={-JARVO_HEIGHT + 30} rx={58} ry={18} fill="none" stroke="#fff" strokeWidth={Math.max(2, w * 0.35)} opacity={glow * 0.8} />
      <ellipse cx={0} cy={-JARVO_HEIGHT + 30} rx={58} ry={18} fill="none" stroke={INK} strokeWidth={3} opacity={0.25} />
      {/* top cap */}
      <ellipse cx={0} cy={-JARVO_HEIGHT + 4} rx={52} ry={12} fill="#2a2e3d" stroke={INK} strokeWidth={5} />
      {/* base + a tiny status dot */}
      <rect x={-72} y={-16} width={144} height={16} rx={6} fill="#1f2230" stroke={INK} strokeWidth={5} />
      <circle cx={0} cy={-36} r={6} fill={standby ? "#e74c3c" : ring} opacity={0.6 + 0.4 * pulse} />
      <text x={0} y={-50} textAnchor="middle" fontFamily={FONT} fontWeight={800} fontSize={16} fill="#8b93ad" letterSpacing={2}>JARVO</text>
    </g>
  );
};
