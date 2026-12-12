import React from "react";
import { AbsoluteFill, interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import vo from "./vo.json";
import { at, lineFrames, voDuration, type VO } from "../../lib/vo";
import { Captions } from "../../lib/Captions";
import { Bed, Sfx, Voiceover, useDuck } from "../../lib/Sound";

/* ---------- timeline (frames @30fps, derived from the voiceover) ---------- */
const FPS = 30;
const VO = vo as VO;
export const DURATION = voDuration(VO, FPS, 1.2);
const NINE = at(VO, "nine", FPS); // 9am me types, "ideas: 0" counter
const TWO = at(VO, "two", FPS); // walk-off + lamp flick + bolt upright
const IDEAS = at(VO, "ideas", FPS); // frenzy + counter
const AGAIN = at(VO, "again", FPS); // walk back + slump
const HEADLINE = at(VO, "headline", FPS); // headline card
// second half of the headline ("Only one of them...") lands on its spoken word
const HEADLINE_2 = (() => {
  const l = lineFrames(VO, "headline", FPS).line;
  const w = l.words.find((x) => /^only/i.test(x.w));
  return Math.round((w ? w.start : l.start + 1.6) * FPS);
})();
const STARE = TWO - 55; // 9am me runs dry and stares at the wall
const STAND_END = TWO + 25; // finished standing up
const WALK_OFF_END = TWO + 90; // off screen
const WALK_BACK_END = AGAIN + 42; // back at the desk with coffee
const SIT_END = AGAIN + 65; // sat down again
const BOLT_END = TWO + 17;
const COUNT_FROM = IDEAS + 5;
const COUNT_TO = IDEAS + 60; // counter hits 47 -> ding
const PAPERS_FROM = IDEAS + 8;
const SLUMP_END = AGAIN + 32;

const FLOOR_Y = 1290; // y of the floor line in the 1080x1920 canvas
const LEFT_X = 200; // anchor of the 9am desk
const RIGHT_X = 680; // anchor of the 2am desk
const AMBER = "#ffb347";
const SERIF = "Georgia, 'Iowan Old Style', 'Times New Roman', serif";

type Pt = [number, number];
type Pose = {
  hip: Pt; shoulder: Pt; head: Pt;
  handA: Pt; handB: Pt;
  kneeA: Pt; footA: Pt; kneeB: Pt; footB: Pt;
};

// Local coordinates: origin at the figure's floor point, desk is at +x.
const SIT: Pose = {
  hip: [0, -210], shoulder: [10, -380], head: [14, -440],
  handA: [150, -300], handB: [158, -296],
  kneeA: [110, -210], footA: [110, 0], kneeB: [90, -205], footB: [95, 0],
};
const SLEEP: Pose = {
  hip: [0, -210], shoulder: [70, -335], head: [112, -345],
  handA: [175, -300], handB: [85, -300],
  kneeA: [110, -210], footA: [110, 0], kneeB: [90, -205], footB: [95, 0],
};
const BOLT: Pose = {
  hip: [0, -210], shoulder: [-10, -400], head: [-12, -465],
  handA: [150, -300], handB: [158, -296],
  kneeA: [110, -210], footA: [110, 0], kneeB: [90, -205], footB: [95, 0],
};
const SLUMP: Pose = {
  hip: [0, -210], shoulder: [-40, -360], head: [-70, -400],
  handA: [-30, -230], handB: [30, -240],
  kneeA: [120, -210], footA: [130, 0], kneeB: [100, -205], footB: [110, 0],
};
const STAND: Pose = {
  hip: [0, -330], shoulder: [0, -500], head: [0, -560],
  handA: [-25, -330], handB: [25, -330],
  kneeA: [-10, -170], footA: [-20, 0], kneeB: [12, -170], footB: [22, 0],
};

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const lerpPt = (a: Pt, b: Pt, t: number): Pt => [lerp(a[0], b[0], t), lerp(a[1], b[1], t)];
const ease = (t: number) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
const mix = (a: Pose, b: Pose, tRaw: number): Pose => {
  const t = ease(Math.max(0, Math.min(1, tRaw)));
  const out = {} as Pose;
  (Object.keys(a) as (keyof Pose)[]).forEach((k) => (out[k] = lerpPt(a[k], b[k], t)));
  return out;
};
const seg = (f: number, a: number, b: number) => (f - a) / (b - a);

/* ---------- drawing ---------- */
const Figure: React.FC<{ pose: Pose; x: number; flip?: boolean; cup?: boolean }> = ({ pose, x, flip, cup }) => {
  const p = pose;
  const line = (a: Pt, b: Pt, key: string) => (
    <line key={key} x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} />
  );
  return (
    <g transform={`translate(${x} ${FLOOR_Y}) scale(${flip ? -1 : 1} 1)`} stroke="#fff" strokeWidth={7} strokeLinecap="round" fill="none" filter="url(#glow)">
      <circle cx={p.head[0]} cy={p.head[1]} r={44} />
      {line(p.hip, p.shoulder, "torso")}
      {line(p.shoulder, p.handA, "armA")}
      {line(p.shoulder, p.handB, "armB")}
      {line(p.hip, p.kneeA, "thighA")}
      {line(p.kneeA, p.footA, "shinA")}
      {line(p.hip, p.kneeB, "thighB")}
      {line(p.kneeB, p.footB, "shinB")}
      {cup && (
        <g transform={`translate(${p.handB[0]} ${p.handB[1]})`} strokeWidth={5}>
          {/* coffee cup: body + handle */}
          <path d="M-16 -6 L-12 30 L14 30 L18 -6 Z" />
          <path d="M18 2 Q34 6 20 22" />
        </g>
      )}
    </g>
  );
};

const Desk: React.FC<{ x: number; flip?: boolean }> = ({ x, flip }) => (
  <g transform={`translate(${x} ${FLOOR_Y}) scale(${flip ? -1 : 1} 1)`} stroke="#fff" strokeWidth={6} strokeLinecap="round" fill="none" filter="url(#glow)" opacity={0.9}>
    {/* chair */}
    <line x1={-20} y1={-210} x2={40} y2={-210} />
    <line x1={10} y1={-210} x2={10} y2={0} />
    <line x1={-20} y1={-210} x2={-26} y2={-330} />
    {/* desk */}
    <line x1={70} y1={-290} x2={300} y2={-290} />
    <line x1={85} y1={-290} x2={85} y2={0} />
    <line x1={285} y1={-290} x2={285} y2={0} />
    {/* laptop */}
    <path d="M165 -292 L173 -360 L288 -360 L280 -292" />
  </g>
);

const Lamp: React.FC<{ x: number; intensity: number }> = ({ x, intensity }) => (
  <g opacity={intensity}>
    <ellipse cx={x + 110} cy={FLOOR_Y - 260} rx={280} ry={560} fill={`url(#cone)`} />
    <ellipse cx={x + 110} cy={FLOOR_Y} rx={320} ry={60} fill={`url(#pool)`} />
  </g>
);

const Zs: React.FC<{ x: number; y: number; frame: number; on: boolean }> = ({ x, y, frame, on }) => {
  if (!on) return null;
  return (
    <g fontFamily={SERIF} fontStyle="italic" fill="#fff" filter="url(#glow)">
      {[0, 1, 2].map((i) => {
        const t = ((frame + i * 30) % 90) / 90;
        return (
          <text key={i} x={x + t * 40} y={y - t * 120} fontSize={28 + t * 22} opacity={(1 - t) * 0.9}>z</text>
        );
      })}
    </g>
  );
};

const Papers: React.FC<{ frame: number }> = ({ frame }) => {
  const papers = Array.from({ length: 14 }, (_, i) => i);
  return (
    <g fill="#fff" filter="url(#glow)" opacity={0.95}>
      {papers.map((i) => {
        const start = PAPERS_FROM + i * 4;
        const t = (frame - start) / 55;
        if (t < 0 || t > 1) return null;
        const seed = (i * 9301 + 49297) % 233280 / 233280;
        const dir = -1; // fly leftwards into the empty side, and up
        const px = RIGHT_X + 180 + dir * (t * (260 + seed * 420));
        const py = FLOOR_Y - 330 - Math.sin(t * Math.PI) * (260 + seed * 300) + t * 120;
        const rot = t * (360 + seed * 400) * (seed > 0.5 ? 1 : -1);
        return (
          <rect key={i} x={-20} y={-26} width={40} height={52} rx={3}
            transform={`translate(${px} ${py}) rotate(${rot})`} opacity={1 - t * t} />
        );
      })}
    </g>
  );
};

/* ---------- scene state from frame ---------- */
function useScene(frame: number) {
  // LEFT: 9am me
  let left: Pose = SIT;
  let leftX = LEFT_X;
  let leftVisible = true;
  const typeBob = Math.sin(frame * 0.35) * 5;
  if (frame < TWO) {
    left = { ...SIT, handA: [SIT.handA[0], SIT.handA[1] + typeBob], handB: [SIT.handB[0], SIT.handB[1] - typeBob] };
    if (frame > STARE) left = mix(left, { ...SIT, head: [-10, -440], shoulder: [0, -380] }, seg(frame, STARE, STARE + 20)); // stares at wall
  } else if (frame < STAND_END) {
    left = mix(SIT, STAND, seg(frame, TWO, STAND_END));
  } else if (frame < WALK_OFF_END) {
    // walks off screen to the left
    const t = seg(frame, STAND_END, WALK_OFF_END);
    leftX = LEFT_X - t * 520;
    const swing = Math.sin(frame * 0.45) * 60;
    left = { ...STAND, kneeA: [swing * 0.6, -170], footA: [swing, 0], kneeB: [-swing * 0.6, -170], footB: [-swing, 0], handA: [-swing * 0.5, -340], handB: [swing * 0.5, -340] };
    if (t > 0.98) leftVisible = false;
  } else if (frame < AGAIN) {
    leftVisible = false;
  } else if (frame < WALK_BACK_END) {
    const t = seg(frame, AGAIN, WALK_BACK_END);
    leftX = LEFT_X - (1 - t) * 520;
    const swing = Math.sin(frame * 0.45) * 60;
    left = { ...STAND, kneeA: [swing * 0.6, -170], footA: [swing, 0], kneeB: [-swing * 0.6, -170], footB: [-swing, 0], handA: [-30, -330], handB: [60, -420] }; // holding a cup
  } else if (frame < SIT_END) {
    left = mix({ ...STAND, handA: [-30, -330], handB: [60, -420] }, { ...SIT, handB: [70, -440] }, seg(frame, WALK_BACK_END, SIT_END)); // sits, sips
  } else {
    const sip = Math.sin(frame * 0.12) * 6;
    left = { ...SIT, handB: [70, -440 + sip] };
  }

  // RIGHT: 2am me
  let right: Pose = SLEEP;
  let rightLamp = 0;
  let rightZ = true;
  let counter = 0;
  if (frame < TWO) {
    const breathe = Math.sin(frame * 0.08) * 4;
    right = { ...SLEEP, shoulder: [SLEEP.shoulder[0], SLEEP.shoulder[1] + breathe], head: [SLEEP.head[0], SLEEP.head[1] + breathe] };
  } else if (frame < BOLT_END) {
    right = mix(SLEEP, BOLT, seg(frame, TWO, BOLT_END));
    rightZ = false;
  } else if (frame < IDEAS) {
    const tremble = Math.sin(frame * 1.1) * 3;
    right = { ...BOLT, head: [BOLT.head[0] + tremble, BOLT.head[1]] };
    rightZ = false;
  } else if (frame < AGAIN) {
    rightZ = false;
    const fr = Math.sin(frame * 1.3) * 28;
    right = { ...BOLT, handA: [150 + fr, -300 - Math.abs(fr) * 0.4], handB: [158 - fr, -296 - Math.abs(fr) * 0.4], head: [-12 + Math.sin(frame * 0.9) * 6, -465] };
    counter = Math.round(interpolate(frame, [COUNT_FROM, COUNT_TO], [0, 47], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }));
  } else if (frame < SLUMP_END) {
    right = mix(BOLT, SLUMP, seg(frame, AGAIN, SLUMP_END));
    rightZ = frame > AGAIN + 20;
    counter = 47;
  } else {
    right = SLUMP;
    counter = 47;
  }
  // lamp: flicker on at TWO, dim after AGAIN
  if (frame >= TWO && frame < TWO + 15) rightLamp = frame % 4 < 2 ? 1 : 0.15;
  else if (frame >= TWO + 15 && frame < AGAIN) rightLamp = 1;
  else if (frame >= AGAIN) rightLamp = interpolate(frame, [AGAIN, AGAIN + 35], [1, 0.22], { extrapolateRight: "clamp" });

  const leftCup = frame >= AGAIN; // walks back holding a coffee, keeps it for the sips
  return { left, leftX, leftVisible, right, rightLamp, rightZ, counter, leftCup };
}

/* ---------- headline ---------- */
const Headline: React.FC<{ frame: number }> = ({ frame }) => {
  if (frame < HEADLINE) return null;
  const op = interpolate(frame, [HEADLINE, HEADLINE + 16], [0, 1], { extrapolateRight: "clamp" });
  const y = interpolate(frame, [HEADLINE, HEADLINE + 16], [14, 0], { extrapolateRight: "clamp" });
  const op2 = interpolate(frame, [HEADLINE_2, HEADLINE_2 + 16], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const pulse = 24 + Math.sin(frame * 0.14) * 10; // slow breathing glow on the punchline
  return (
    <div style={{ position: "absolute", top: 250, width: "100%", textAlign: "center", padding: "0 80px", boxSizing: "border-box", fontFamily: SERIF, color: "#fff", lineHeight: 1.15, transform: `translateY(${y}px)` }}>
      <div style={{ fontSize: 66, opacity: op, textShadow: "0 0 30px rgba(255,255,255,0.35)" }}>two people share your body.</div>
      <div style={{ fontSize: 56, opacity: op2, marginTop: 14 }}>
        only one of them <span style={{ color: AMBER, fontStyle: "italic", textShadow: `0 0 ${pulse}px ${AMBER}` }}>has a bedtime.</span>
      </div>
    </div>
  );
};

/* ---------- sound ---------- */
const SoundTrack: React.FC = () => {
  const duck = useDuck(VO);
  return (
    <>
      <Voiceover slug="02-glowing-stick-figures" />
      <Bed src="audio/bed.wav" volume={0.22 * duck} />
      {/* 9am: slow typing (5 s) until the stare */}
      <Sfx src="audio/typing-slow.wav" at={4} volume={0.5} durationInFrames={STARE - 4} />
      {/* 2am: snoring until the bolt, then again after the slump */}
      <Sfx src="audio/snore.wav" at={16} volume={0.45} />
      <Sfx src="audio/snore.wav" at={124} volume={0.45} durationInFrames={TWO - 124} />
      <Sfx src="audio/lamp-click.wav" at={TWO} volume={0.7} />
      <Sfx src="audio/steps.wav" at={STAND_END} volume={0.5} durationInFrames={WALK_OFF_END - STAND_END} />
      {/* frenzy */}
      <Sfx src="audio/typing-fast.wav" at={IDEAS} volume={0.6} />
      <Sfx src="audio/typing-fast.wav" at={IDEAS + 50} volume={0.6} durationInFrames={AGAIN - (IDEAS + 50)} />
      <Sfx src="audio/paper.wav" at={PAPERS_FROM} volume={0.4} />
      <Sfx src="audio/ding.wav" at={COUNT_TO} volume={0.45} />
      {/* again: walk back + slump */}
      <Sfx src="audio/steps.wav" at={AGAIN} volume={0.5} durationInFrames={WALK_BACK_END - AGAIN} />
      <Sfx src="audio/sigh.wav" at={AGAIN + 4} volume={0.5} />
      <Sfx src="audio/snore.wav" at={AGAIN + 24} volume={0.3} />
      <Sfx src="audio/hit.wav" at={HEADLINE} volume={0.5} />
    </>
  );
};

/* ---------- composition ---------- */
export const Reel: React.FC = () => {
  const frame = useCurrentFrame();
  const { width, height } = useVideoConfig();
  const s = useScene(frame);

  const scene = (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} style={{ position: "absolute", top: 0, left: 0 }}>
      <defs>
        <filter id="glow" x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="6" result="b" />
          <feMerge><feMergeNode in="b" /><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge>
        </filter>
        <radialGradient id="cone" cx="50%" cy="0%" r="100%">
          <stop offset="0%" stopColor={AMBER} stopOpacity="0.55" />
          <stop offset="55%" stopColor={AMBER} stopOpacity="0.12" />
          <stop offset="100%" stopColor={AMBER} stopOpacity="0" />
        </radialGradient>
        <radialGradient id="pool" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor={AMBER} stopOpacity="0.5" />
          <stop offset="100%" stopColor={AMBER} stopOpacity="0" />
        </radialGradient>
      </defs>
      <Lamp x={LEFT_X} intensity={0.95} />
      <Lamp x={RIGHT_X} intensity={s.rightLamp} />
      <Desk x={LEFT_X} />
      <Desk x={RIGHT_X} />
      {s.leftVisible && <Figure pose={s.left} x={s.leftX} cup={s.leftCup} />}
      <Figure pose={s.right} x={RIGHT_X} />
      <Zs x={RIGHT_X + s.right.head[0] + 50} y={FLOOR_Y + s.right.head[1] - 40} frame={frame} on={s.rightZ} />
      <Papers frame={frame} />
      {/* labels */}
      <g fontFamily={SERIF} fontStyle="italic" fontSize={34} fill="rgba(255,255,255,0.75)" textAnchor="middle">
        <text x={LEFT_X + 120} y={FLOOR_Y + 70}>9am me</text>
        <text x={RIGHT_X + 120} y={FLOOR_Y + 70}>2am me</text>
      </g>
      {/* counters */}
      <g fontFamily={SERIF} fontSize={36} fill="rgba(255,255,255,0.85)" textAnchor="middle">
        {frame >= NINE && frame < TWO && <text x={LEFT_X + 230} y={FLOOR_Y - 560}>ideas: 0</text>}
        {frame >= IDEAS && <text x={RIGHT_X + 230} y={FLOOR_Y - 560} fontSize={counterSize(frame)} fill={s.counter >= 47 ? AMBER : "#fff"} filter="url(#glow)">ideas: {s.counter}</text>}
      </g>
      {/* floor line */}
      <line x1={0} y1={FLOOR_Y} x2={width} y2={FLOOR_Y} stroke="rgba(255,255,255,0.18)" strokeWidth={2} />
    </svg>
  );

  return (
    <AbsoluteFill style={{ background: "#000" }}>
      <SoundTrack />
      {/* reflection: flipped copy of the scene, masked to fade out */}
      <div style={{ position: "absolute", top: FLOOR_Y, left: 0, width, height: 420, overflow: "hidden", opacity: 0.22, WebkitMaskImage: "linear-gradient(to bottom, rgba(0,0,0,0.9) 0%, rgba(0,0,0,0) 75%)", maskImage: "linear-gradient(to bottom, rgba(0,0,0,0.9) 0%, rgba(0,0,0,0) 75%)", filter: "blur(1.5px)" }}>
        <div style={{ position: "absolute", top: -FLOOR_Y, left: 0, width, height, transform: "scaleY(-1)", transformOrigin: `0 ${FLOOR_Y}px` }}>{scene}</div>
      </div>
      {scene}
      {/* word-timed captions for every line except the headline, which gets its own card */}
      {frame < HEADLINE - 6 && (
        <Captions vo={VO} top={300} fontFamily={SERIF} fontStyle="italic" fontWeight={400} fontSize={50} color="rgba(255,255,255,0.92)" highlight={AMBER} mode="word" maxWidth={900} lineHeight={1.25} textShadow="0 0 24px rgba(255,255,255,0.35)" />
      )}
      <Headline frame={frame} />
    </AbsoluteFill>
  );
};

function counterSize(frame: number) {
  if (frame < COUNT_TO) return 36 + (frame - IDEAS) * 0.25;
  return 52 + Math.max(0, 8 - (frame - COUNT_TO)) * 2;
}
