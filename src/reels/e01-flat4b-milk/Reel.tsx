import React from "react";
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import vo from "./vo.json";
import type { VO } from "../../lib/vo";
import { lineFrames, voDuration } from "../../lib/vo";
import { Captions } from "../../lib/Captions";
import { HookCard } from "../../lib/HookCard";
import { Bed, Sfx, Voiceover, useDuck } from "../../lib/Sound";
import { Puppet, mouthFromVO, CHARACTERS, type Who, type MouthShape, type EyeState, type BrowState, type Pose, type Facing, type Arm } from "../../lib/flat4b/Puppet";
import { Room, ROOM, FLOOR_Y, FridgeBill } from "../../lib/flat4b/Room";
import { FONT, INK, MilkCarton, MiniFridge, RentCounter, ThoughtZ } from "../../lib/flat4b/Props";

/* ================= FLAT 4B · E01 "Whose milk" =================
 * One set, four flatmates, three intruders, one smart speaker. Everything is timed to vo.json. */

const FPS = 30;
const VO = vo as VO;
export const DURATION = voDuration(VO, FPS, 2.0);
const SLUG = "e01-flat4b-milk";

/* ---------- timeline helpers ---------- */
const L = (id: string) => lineFrames(VO, id, FPS).start;
const E = (id: string) => lineFrames(VO, id, FPS).end;
/** frame a given word of a line starts (prefix match, case-insensitive) */
const wordAt = (id: string, word: string, nth = 0) => {
  const l = lineFrames(VO, id, FPS).line;
  const hits = l.words.filter((x) => x.w.toLowerCase().startsWith(word.toLowerCase()));
  const w = hits[nth] ?? hits[0];
  return Math.round((w ? w.start : l.start) * FPS);
};
const whoOf = (id: string): Who => id.split("_")[1] as Who;
const clamp01 = (t: number) => Math.max(0, Math.min(1, t));
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const seg = (f: number, a: number, b: number) => clamp01((f - a) / (b - a));
const ease = (t: number) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const pop = (frame: number, start: number) => (frame < start ? 0 : spring({ frame: frame - start, fps: FPS, config: { damping: 9, stiffness: 180, mass: 0.6 } }));

/* key frames */
const F = {
  spreadsheet: wordAt("l07_rohan", "Spreadsheet"),
  bill1: wordAt("l19_priya", "bill"),
  kapoorDoor: L("l20_kapoor") - 24,
  kapoorIn: wordAt("l22_kapoor", "door"),
  lightsOff: wordAt("l30_jarvo", "off"),
  lightsOn: L("l35_priya"),
  bill2: wordAt("l35_priya", "bill"),
  batraDoor: L("l37_batra") - 20,
  rent1: wordAt("l37_batra", "rent"),
  rent2: wordAt("l40_batra", "Two"),
  rent3: wordAt("l52_batra", "drama"),
  bennyDoor: L("l43_benny") - 22,
  signHere: L("l47_benny"),
  setDown: E("l47_benny") - 12,
  beat: E("l47_benny") + 2, // the silence
  rohanMilk: L("l48_rohan"),
  bill3: wordAt("l50_priya", "solved"),
  bill4: wordAt("l50_priya", "fridge"),
  bennyOut: L("l48_rohan"),
  end: E("l55_tia") + 12,
};
// the milk beat (frames, relative to F.beat)
const B = {
  eyes: F.beat + 2, up: F.beat + 8, upEnd: F.beat + 18, walkEnd: F.beat + 50, openEnd: F.beat + 58, grab: F.beat + 64,
  drink: F.beat + 70, drinkEnd: F.beat + 88, close: F.beat + 94, backStart: F.beat + 96, backEnd: F.beat + 124, lieEnd: F.beat + 134,
};

/* ---------- staging ---------- */
const S = 0.78; // puppet scale for the episode
const POS = {
  tia: 200, rohan: 480, priya: 700, visitor: 965, peek: 1016, batra: 995, bennyDoor: 1060,
  maxHip: 395, maxStand: 430, maxDrink: 860,
  cartonCounter: { x: 570, y: ROOM.counter.topY },
  miniFridge: { x: 790, y: FLOOR_Y, s: 1.6 },
  bill: { x: 843, y: 932, s: 0.95 },
  kapoorSeat: { x: ROOM.sofa.right - 60, y: ROOM.sofa.seatY }, // she makes herself at home on the sofa arm, behind Max's legs
};
const ARMS = {
  cartonUp: { a1: 150, a2: -20 } as Arm,
  tabletBelly: { a1: 15, a2: -60 } as Arm,
  pointJarvo: { a1: 50, a2: -40 } as Arm,
  mugChest: { a1: 90, a2: -150 } as Arm,
  writeBill: { a1: 30, a2: 60 } as Arm, // forearm runs along the bottom edge of the bill, hand at its corner, no line covered
  keysLow: { a1: 22, a2: -12 } as Arm, // Batra dangles the keys at hip height, clear of the bill
  reachFridge: { a1: 20, a2: -55 } as Arm,
  drink: { a1: 70, a2: 138 } as Arm,
  walk: { a1: 20, a2: -10 } as Arm,
  selfie: { a1: 95, a2: 125 } as Arm, // phone up beside her own head
};
/* arm geometry (same numbers as the rig) so props can be pinned to a hand */
const armPoints = (sx: number, sy: number, arm: Arm, L1 = 112, L2 = 100) => {
  const r1 = (arm.a1 * Math.PI) / 180;
  const r2 = ((arm.a1 + arm.a2) * Math.PI) / 180;
  const ex = sx + L1 * Math.sin(r1), ey = sy + L1 * Math.cos(r1);
  return { hx: ex + L2 * Math.sin(r2), hy: ey + L2 * Math.cos(r2) };
};
const SHOULDER_Y = -520;
const lerpArm = (a: Arm, b: Arm, t: number): Arm => ({ a1: lerp(a.a1, b.a1, t), a2: lerp(a.a2, b.a2, t) });

type P = {
  who: Who; x: number; y: number; s: number; pose: Pose; facing: Facing;
  eyes?: EyeState; brows?: BrowState; mouth?: MouthShape; look: number; headTilt: number; tilt: number;
  arms?: Partial<{ front: Arm; back: Arm }>; showProp: boolean; propLabel?: string; propLive?: boolean;
  opacity: number; visible: boolean; bob: number;
};
type Scene = {
  p: Record<Who, P>;
  doorOpen: number; lightsOff: boolean; bill: string[];
  cartonOnCounter: number; cartonInHand?: { x: number; y: number; rot: number; s: number };
  rohanCarton?: { x: number; y: number };
  fridge: { visible: number; open: number };
  zs: boolean;
  rent: number; rentBumpAt?: number; rentOn: boolean;
  sticker?: { text: string; start: number };
  cam: { z: number; fx: number; fy: number };
  speaker?: Who;
};

const dirOf = (f: Facing) => (f === "right" ? 1 : -1);
/** approximate head centre of a puppet in world coordinates */
const headOf = (p: P) => {
  if (p.who === "jarvo") return { x: p.x, y: p.y - 125 };
  const d = dirOf(p.facing);
  if (p.pose === "sleepSofa") {
    const a = ((-84 + p.tilt) * Math.PI) / 180;
    const lx = 0, ly = -417 * p.s;
    const lxm = -d * lx;
    return { x: p.x + lxm * Math.cos(a) - ly * Math.sin(a), y: p.y + p.bob + lxm * Math.sin(a) + ly * Math.cos(a) };
  }
  if (p.pose === "sit") return { x: p.x, y: p.y + p.bob - 417 * p.s };
  return { x: p.x + d * 0, y: p.y + p.bob - 647 * p.s };
};

/* ---------- camera ---------- */
type Cam = { z: number; fx: number; fy: number };
const DEFAULT_CAM: Cam = { z: 1, fx: 540, fy: 960 };
type Shot = { start: number; end: number; who: Who; kind: "cut" | "push" | "drift" | "follow" | "bill" };
const SHOTS: Shot[] = VO.lines.map((l) => {
  const start = Math.round(l.start * FPS), end = Math.round(l.end * FPS);
  const dur = end - start;
  return { start, end, who: whoOf(l.id), kind: dur < 36 ? "cut" : dur >= 60 ? "push" : "drift" };
});
// the milk beat is a shot of its own, ending when Rohan speaks
SHOTS.push({ start: F.beat, end: F.rohanMilk, who: "max", kind: "follow" });
// Priya's bill lines cut in on the paper
SHOTS.push({ start: F.bill1 - 6, end: E("l19_priya"), who: "priya", kind: "bill" });
SHOTS.push({ start: F.bill2 - 6, end: E("l35_priya"), who: "priya", kind: "bill" });
SHOTS.push({ start: F.bill3 - 6, end: E("l50_priya"), who: "priya", kind: "bill" });
SHOTS.sort((a, b) => a.start - b.start);

/* ---------- scene logic ---------- */
function useScene(frame: number): Scene {
  const f = frame;
  const idleBob = (seed: number) => Math.sin(f * 0.1 + seed) * 4;
  const mk = (who: Who, x: number, pose: Pose, facing: Facing, seed: number): P => ({
    who, x, y: FLOOR_Y, s: S, pose, facing, look: 0.4, headTilt: 0, tilt: 0, showProp: true, opacity: 1, visible: true, bob: idleBob(seed),
  });
  const p: Record<Who, P> = {
    tia: { ...mk("tia", POS.tia, "stand", "right", 0), propLive: true, arms: { front: ARMS.selfie } },
    rohan: { ...mk("rohan", POS.rohan, "stand", "right", 1.7), showProp: false, arms: { front: ARMS.cartonUp } },
    max: { ...mk("max", POS.maxHip, "sleepSofa", "left", 3.4), y: ROOM.sofa.seatY, s: 0.7, eyes: "closed", mouth: "open", bob: Math.sin(f * 0.08) * 3 },
    priya: { ...mk("priya", POS.priya, "stand", "left", 5.1), arms: { front: ARMS.mugChest } },
    batra: { ...mk("batra", POS.batra, "stand", "left", 6.8), s: 0.82, visible: false, arms: { front: ARMS.keysLow } },
    benny: { ...mk("benny", POS.bennyDoor, "stand", "left", 8.5), s: 0.7, propLabel: "TIA", visible: false },
    kapoor: { ...mk("kapoor", POS.peek, "doorway", "left", 10.2), visible: false },
    jarvo: { ...mk("jarvo", ROOM.jarvo.x, "stand", "right", 0), y: ROOM.jarvo.y, s: ROOM.jarvo.scale, bob: 0, eyes: "open" },
  };
  const s: Scene = {
    p, doorOpen: 0, lightsOff: false, bill: ["milk  ₹ 80"], cartonOnCounter: 0, fridge: { visible: 0, open: 0 }, zs: true,
    rent: 24500, rentOn: false, cam: DEFAULT_CAM,
  };

  /* ----- who is speaking ----- */
  const t = f / FPS;
  const line = VO.lines.find((l) => t >= l.start - 0.05 && t < l.end + 0.1);
  const speaker = line ? whoOf(line.id) : undefined;
  s.speaker = speaker;
  const lineId = line?.id;

  /* ----- Rohan: carton up, then the spreadsheet, pointing at Jarvo ----- */
  {
    const r = p.rohan;
    if (f < F.spreadsheet - 10) {
      r.arms = { front: ARMS.cartonUp };
      const h = armPoints(45, SHOULDER_Y, ARMS.cartonUp);
      s.rohanCarton = { x: r.x + h.hx * S, y: r.y + r.bob + h.hy * S };
      if (f > L("l01_rohan") && f < L("l01_rohan") + 40) r.arms = { front: { a1: 150 + Math.sin(f * 0.6) * 6, a2: -20 } }; // shakes the evidence
    } else {
      const down = ease(seg(f, F.spreadsheet - 10, F.spreadsheet + 2));
      r.arms = { front: lerpArm(ARMS.cartonUp, ARMS.tabletBelly, down) };
      if (down < 1) {
        const h = armPoints(45, SHOULDER_Y, r.arms.front!);
        const hand = { x: r.x + h.hx * S, y: r.y + r.bob + h.hy * S };
        s.rohanCarton = { x: lerp(hand.x, POS.cartonCounter.x, down), y: lerp(hand.y, POS.cartonCounter.y, down) };
      } else {
        s.cartonOnCounter = 1;
        r.showProp = true;
        r.propLabel = "MILK_INCIDENT_v1";
      }
    }
    // points at Jarvo while addressing him
    const pointing = ["l15_rohan", "l17_rohan", "l29_rohan"].includes(lineId ?? "") || (lineId === "l27_rohan" && f >= wordAt("l27_rohan", "Jarvo"));
    if (pointing) { r.pose = "point"; r.arms = { front: ARMS.pointJarvo }; r.look = 1; r.brows = "down"; }
    if (lineId === "l17_rohan") { r.eyes = "wide"; r.brows = "up"; r.tilt = Math.sin(f * 1.2) * 1.5; }
    if (lineId === "l36_rohan") { r.brows = "worried"; r.headTilt = 10; r.eyes = "closed"; }
    if (lineId === "l48_rohan") { r.eyes = "wide"; r.brows = "up"; }
  }

  /* ----- Priya: mug at the chest; turns to write on the bill ----- */
  {
    const q = p.priya;
    const writing = (a: number, b: number) => f >= a - 14 && f < b + 10;
    if (writing(F.bill1, E("l19_priya")) || writing(F.bill2, E("l35_priya")) || writing(F.bill3, E("l50_priya"))) {
      q.facing = "right"; q.showProp = false; q.look = 0.9;
      const scribble = Math.sin(f * 1.6) * 3;
      q.arms = { front: { a1: ARMS.writeBill.a1 + scribble, a2: ARMS.writeBill.a2 - scribble } };
    }
    if (lineId === "l54_priya") { q.eyes = "closed"; q.headTilt = 6; }
    if (lineId === "l13_priya" || lineId === "l33_priya") { q.brows = "up"; q.eyes = "open"; q.look = 0.8; }
  }

  /* ----- Tia ----- */
  {
    const q = p.tia;
    if (lineId === "l26_tia") { q.eyes = "wide"; q.brows = "up"; q.headTilt = -8; }
    if (lineId === "l32_tia") { q.pose = "holdUp"; q.arms = undefined; q.eyes = "closed"; q.mouth = "smile"; q.headTilt = -10; } // manifesting
    if (lineId === "l55_tia") { q.eyes = "open"; q.brows = "up"; q.headTilt = -6; }
  }

  /* ----- the bill ----- */
  if (f >= F.bill1) s.bill.push("fridge  ₹ 18,000");
  if (f >= F.bill2) s.bill.push("Goa  ₹ 9,400");
  if (f >= F.bill3) s.bill.push("milk: solved");
  if (f >= F.bill4) s.bill.push("cost: one fridge");

  /* ----- door + Kapoor ----- */
  s.doorOpen = ease(seg(f, F.kapoorDoor, F.kapoorDoor + 16));
  {
    const k = p.kapoor;
    if (f >= F.kapoorDoor + 4) {
      k.visible = true;
      k.opacity = seg(f, F.kapoorDoor + 4, F.kapoorDoor + 10);
      const step = ease(seg(f, F.kapoorIn, F.kapoorIn + 22));
      if (step > 0) { k.pose = "stand"; k.x = lerp(POS.peek, POS.visitor, step); k.bob += step < 1 ? -Math.abs(Math.sin(f * 0.6)) * 8 : 0; }
      // in the dark she crosses the room and sits on the sofa arm with her plate
      const cross = seg(f, F.lightsOff + 20, F.lightsOff + 110);
      if (cross > 0) {
        k.x = lerp(POS.visitor, POS.kapoorSeat.x, ease(cross));
        k.bob += cross < 1 ? -Math.abs(Math.sin(f * 0.6)) * 8 : 0;
        k.y = lerp(FLOOR_Y, POS.kapoorSeat.y, seg(cross, 0.9, 1));
        if (cross >= 0.9) { k.pose = "sit"; }
      }
      if (lineId === "l23_kapoor") { k.brows = "up"; k.look = 0.9; k.headTilt = -4; }
      if (lineId === "l51_kapoor") { k.eyes = "wide"; k.mouth = "smile"; k.look = -0.6; }
    }
    if (f >= F.kapoorIn + 22) s.doorOpen = 0.75; // the door never stays shut
  }

  /* ----- lights ----- */
  s.lightsOff = f >= F.lightsOff && f < F.lightsOn;

  /* ----- Batra ----- */
  {
    const b = p.batra;
    if (f >= F.batraDoor) {
      s.doorOpen = Math.max(s.doorOpen, lerp(0.75, 1, ease(seg(f, F.batraDoor, F.batraDoor + 10))));
      b.visible = true;
      b.opacity = seg(f, F.batraDoor + 2, F.batraDoor + 8);
      const walk = ease(seg(f, F.batraDoor + 2, F.batraDoor + 26));
      b.x = lerp(1110, POS.batra, walk);
      if (walk < 1) b.bob += -Math.abs(Math.sin(f * 0.6)) * 8;
      s.rentOn = true;
      if (f >= F.rent1) { s.rent += 500; s.rentBumpAt = F.rent1; }
      if (f >= F.rent2) { s.rent += 1000; s.rentBumpAt = F.rent2; }
      if (f >= F.rent3) { s.rent += 200; s.rentBumpAt = F.rent3; }
      if (lineId === "l40_batra" || lineId === "l52_batra") { b.mouth = undefined; b.brows = "up"; b.eyes = "wide"; }
    }
  }

  /* ----- Benny + the mini fridge ----- */
  {
    const b = p.benny;
    if (f >= F.bennyDoor && f < F.bennyOut + 40) {
      b.visible = true;
      s.doorOpen = 1;
      const walk = ease(seg(f, F.bennyDoor + 2, F.bennyDoor + 20));
      b.x = lerp(1120, POS.bennyDoor, walk);
      b.opacity = seg(f, F.bennyDoor + 2, F.bennyDoor + 8);
      if (walk < 1) b.bob += -Math.abs(Math.sin(f * 0.6)) * 8;
      if (f >= F.setDown) {
        // bends to put the box down; the box becomes the fridge on the floor by Priya
        const bend = Math.sin(Math.PI * seg(f, F.setDown, F.setDown + 16));
        b.tilt = -bend * 14;
        if (f >= F.setDown + 8) b.showProp = false;
      }
      if (f >= F.bennyOut) {
        const out = ease(seg(f, F.bennyOut, F.bennyOut + 30));
        b.x = lerp(POS.bennyDoor, 1140, out);
        b.opacity = 1 - seg(f, F.bennyOut + 20, F.bennyOut + 30);
        b.bob += -Math.abs(Math.sin(f * 0.6)) * 8;
      }
    }
    s.fridge.visible = pop(f, F.setDown + 8);
    s.fridge.open = ease(seg(f, B.walkEnd, B.openEnd)) * (1 - ease(seg(f, B.drinkEnd + 2, B.close)));
  }

  /* ----- Jarvo: ring flashes on every "Did you say" ----- */
  {
    const j = p.jarvo;
    const didYouSay = line && whoOf(line.id) === "jarvo" && t < (line.words[2]?.end ?? 0) + 0.05;
    if (didYouSay) j.mouth = Math.floor(f / 2) % 2 === 0 ? "big" : "closed";
    if (s.lightsOff) j.eyes = "open";
  }

  /* ----- THE MILK BEAT: Max wakes, drinks, sleeps ----- */
  {
    const m = p.max;
    const inBeat = f >= B.eyes && f < B.lieEnd + 6;
    if (inBeat) {
      s.zs = false;
      m.eyes = f < B.lieEnd + 2 ? "open" : "closed";
      m.mouth = f < B.eyes + 8 ? "flat" : "closed";
      m.bob = 0;
      if (f < B.up) {
        // lying, eyes open
      } else if (f < B.upEnd) {
        const u = ease(seg(f, B.up, B.upEnd));
        m.tilt = 84 * u; m.x = lerp(POS.maxHip, POS.maxStand - 5, u); m.y = lerp(ROOM.sofa.seatY, ROOM.sofa.seatY - 30, u);
      } else if (f < B.walkEnd) {
        const w = seg(f, B.upEnd, B.walkEnd);
        m.pose = "stand"; m.facing = "right"; m.y = FLOOR_Y; m.s = lerp(0.7, S, clamp01(w * 4));
        m.x = lerp(POS.maxStand, POS.maxDrink, ease(w));
        m.bob = -Math.abs(Math.sin(f * 0.7)) * 10; m.tilt = Math.sin(f * 0.7) * 2;
        m.arms = { front: ARMS.walk, back: { a1: -20, a2: 10 } };
        m.showProp = false; m.brows = "neutral"; m.look = 0.9;
      } else if (f < B.backStart) {
        m.pose = "stand"; m.facing = "left"; m.y = FLOOR_Y; m.x = POS.maxDrink; m.showProp = false;
        const reach = ease(seg(f, B.walkEnd, B.walkEnd + 6));
        let arm = lerpArm(ARMS.walk, ARMS.reachFridge, reach);
        if (f >= B.grab) {
          const lift = ease(seg(f, B.grab, B.drink));
          arm = lerpArm(ARMS.reachFridge, ARMS.drink, lift);
          m.headTilt = -16 * lift;
          const h = armPoints(45, SHOULDER_Y, arm);
          // carton pinned to the hand: tilted toward the mouth once it is up
          s.cartonInHand = { x: m.x - h.hx * m.s, y: m.y + h.hy * m.s, rot: lerp(0, 70, lift), s: 0.55 * m.s / 0.78 };
          if (f >= B.drink && f < B.drinkEnd) {
            m.eyes = "closed"; m.mouth = "o";
            m.headTilt = -16 + Math.sin((f - B.drink) * 0.9) * 2; // gulping
          }
          if (f >= B.drinkEnd) {
            const put = ease(seg(f, B.drinkEnd, B.close));
            arm = lerpArm(ARMS.drink, ARMS.reachFridge, put);
            m.headTilt = -16 * (1 - put);
            const h2 = armPoints(45, SHOULDER_Y, arm);
            s.cartonInHand = { x: m.x - h2.hx * m.s, y: m.y + h2.hy * m.s, rot: lerp(70, 0, put), s: 0.55 * m.s / 0.78 };
            if (put >= 1) s.cartonInHand = undefined;
            m.mouth = "smile";
          }
        }
        m.arms = { front: arm, back: { a1: -10, a2: 8 } };
        m.look = 0.9;
      } else if (f < B.backEnd) {
        const w = seg(f, B.backStart, B.backEnd);
        m.pose = "stand"; m.facing = "left"; m.y = FLOOR_Y; m.x = lerp(POS.maxDrink, POS.maxStand, ease(w)); m.showProp = false;
        m.bob = -Math.abs(Math.sin(f * 0.7)) * 10; m.tilt = -Math.sin(f * 0.7) * 2; m.mouth = "smile";
        m.arms = { front: ARMS.walk, back: { a1: -20, a2: 10 } };
        m.s = lerp(S, 0.7, clamp01((w - 0.75) * 4));
      } else {
        const u = 1 - ease(seg(f, B.backEnd, B.lieEnd));
        m.pose = "sleepSofa"; m.facing = "left"; m.s = 0.7; m.showProp = true;
        m.tilt = 84 * u; m.x = lerp(POS.maxHip, POS.maxStand - 5, u); m.y = lerp(ROOM.sofa.seatY, ROOM.sofa.seatY - 30, u);
        m.mouth = f >= B.lieEnd ? "open" : "smile";
      }
      // everyone else: wide eyes, following him
      const target = headOf(m).x;
      (["tia", "rohan", "priya", "batra", "benny", "kapoor"] as Who[]).forEach((w) => {
        const q = p[w];
        if (!q.visible) return;
        q.eyes = "wide"; q.brows = "up";
        q.look = clamp((dirOf(q.facing) * (target - q.x)) / 260, -1, 1);
        if (w === "priya") { q.facing = target < q.x ? "left" : "right"; q.look = 0.9; q.showProp = q.facing === "left"; q.arms = q.facing === "left" ? { front: ARMS.mugChest } : { front: { a1: 30, a2: -60 } }; }
        q.mouth = w === "rohan" && f >= F.rohanMilk ? undefined : "o";
        q.headTilt = 0;
      });
      if (f >= F.rohanMilk) p.rohan.mouth = undefined;
    }
    if (lineId === "l49_max") { m.eyes = "closed"; m.mouth = undefined; }
  }

  /* ----- mouths from the voice; the speaker bobs ----- */
  (Object.keys(p) as Who[]).forEach((w) => {
    const q = p[w];
    const idle: MouthShape = q.mouth ?? (q.pose === "sleepSofa" ? "open" : CHARACTERS[w].mouth);
    const mine = (id: string) => whoOf(id) === w;
    const m = mouthFromVO(VO, f, FPS, mine, idle);
    q.mouth = m;
    if (speaker === w && !s.lightsOff && w !== "jarvo" && w !== "max") {
      q.bob += -Math.abs(Math.sin(f * 0.45)) * 5;
      q.headTilt += Math.sin(f * 0.35) * 2.5;
    }
    // listeners glance at the speaker
    if (speaker && speaker !== w && w !== "jarvo" && !(f >= B.eyes && f < B.lieEnd)) {
      const sp = p[speaker];
      if (sp.visible) q.look = clamp((dirOf(q.facing) * (sp.x - q.x)) / 300, -1, 1) || q.look;
    }
  });

  /* ----- stickers ----- */
  if (f >= E("l19_priya") && f < E("l19_priya") + 60) s.sticker = { text: "it gets worse", start: E("l19_priya") };
  if (f >= E("l42_jarvo") && f < E("l42_jarvo") + 60) s.sticker = { text: "wait for the fridge", start: E("l42_jarvo") };

  /* ----- camera ----- */
  s.cam = camera(f, p);
  return s;
}

function shotState(i: number, f: number, p: Record<Who, P>): Cam {
  const sh = SHOTS[i];
  const next = SHOTS[i + 1];
  const until = next ? next.start : sh.end + 40;
  const ff = Math.min(f, until);
  const head = headOf(p[sh.who]);
  let z = 1.05;
  if (sh.kind === "cut") z = 1.2;
  if (sh.kind === "push") z = lerp(1.0, 1.12, clamp01((ff - sh.start) / Math.max(1, sh.end - sh.start)));
  if (sh.kind === "follow") z = 1.1;
  if (sh.kind === "bill") return { z: 1.3, fx: POS.bill.x, fy: POS.bill.y + 110 };
  if (ff > sh.end + 20) z = lerp(z, 1.0, seg(ff, sh.end + 20, sh.end + 50)); // nothing said: relax
  const fx = sh.kind === "follow" ? head.x : head.x;
  // a shot on Max asleep frames the sofa lower so the standing heads stay clear of the captions; the offset eases as he rises
  const q = p[sh.who];
  const dy = sh.who === "jarvo" ? 120 : q.pose === "sleepSofa" ? lerp(-40, 60, clamp01(Math.abs(q.tilt) / 84)) : 60;
  const fy = head.y + dy;
  return { z, fx, fy };
}
function camera(f: number, p: Record<Who, P>): Cam {
  let i = -1;
  for (let k = 0; k < SHOTS.length; k++) if (SHOTS[k].start <= f) i = k;
  let cam: Cam;
  if (i < 0) cam = { ...DEFAULT_CAM, z: lerp(1.0, 1.06, seg(f, 45, SHOTS[0].start)) };
  else {
    const cur = shotState(i, f, p);
    const sh = SHOTS[i];
    if (sh.kind !== "cut" && i > 0 && f < sh.start + 14) {
      const prev = shotState(i - 1, sh.start - 1, p);
      const tt = ease(seg(f, sh.start, sh.start + 14));
      cam = { z: lerp(prev.z, cur.z, tt), fx: lerp(prev.fx, cur.fx, tt), fy: lerp(prev.fy, cur.fy, tt) };
    } else cam = cur;
  }
  // end: ease back to the full room for the card
  if (f >= F.end - 20) {
    const tt = ease(seg(f, F.end - 20, F.end + 10));
    cam = { z: lerp(cam.z, 1, tt), fx: lerp(cam.fx, 540, tt), fy: lerp(cam.fy, 960, tt) };
  }
  // focus only matters when zoomed; keep the room's walls on screen
  const k = clamp01((cam.z - 1) * 10);
  let fx = lerp(540, cam.fx, k), fy = lerp(960, cam.fy, k);
  const hw = 540 / cam.z, hh = 960 / cam.z;
  fx = clamp(fx, hw - 180, 1260 - hw);
  fy = clamp(fy, hh - 280, FLOOR_Y + 1100 - hh);
  // a touch of drift so no frame is static
  fx += Math.sin(f * 0.02) * 6; fy += Math.cos(f * 0.017) * 4;
  return { z: cam.z, fx, fy };
}

/* ---------- HUD bits ---------- */
const Sticker: React.FC<{ text: string; start: number; frame: number }> = ({ text, start, frame }) => {
  const sp = spring({ frame: frame - start, fps: FPS, config: { damping: 10, stiffness: 200, mass: 0.6 } });
  const out = 1 - seg(frame, start + 50, start + 60);
  const w = text.length * 30 + 80;
  return (
    <g transform={`translate(540 640) rotate(${-4 + Math.sin(frame * 0.15) * 1.5}) scale(${sp * (1 + (1 - out) * 0.2)})`} opacity={out}>
      <rect x={-w / 2} y={-46} width={w} height={92} rx={20} fill="#ffd23f" stroke={INK} strokeWidth={7} />
      <rect x={-w / 2 + 8} y={-38} width={w - 16} height={76} rx={14} fill="none" stroke="#fff" strokeWidth={3} strokeDasharray="10 8" opacity={0.7} />
      <text x={0} y={18} textAnchor="middle" fontFamily={FONT} fontWeight={900} fontSize={54} fill={INK} letterSpacing={1}>{text}</text>
    </g>
  );
};

/** cartoon blackout: floating eyes for everyone who is up */
const NightEyes: React.FC<{ p: Record<Who, P>; speaker?: Who; frame: number }> = ({ p, speaker, frame }) => (
  <g>
    {(Object.keys(p) as Who[]).map((w) => {
      const q = p[w];
      if (!q.visible || w === "jarvo" || w === "max" || q.eyes === "closed") return null;
      const h = headOf(q);
      const d = dirOf(q.facing);
      const bounce = speaker === w ? -Math.abs(Math.sin(frame * 0.45)) * 8 : 0;
      const sz = q.s;
      const blink = Math.floor((frame + w.length * 17) / 90) % 9 === 0 && (frame + w.length * 17) % 90 < 5;
      return (
        <g key={w} transform={`translate(${h.x} ${h.y - 12 * sz + bounce})`} opacity={q.opacity}>
          {[-6, 46].map((ex) => (
            <g key={ex} transform={`translate(${d * ex * sz} 0)`}>
              {blink ? (
                <path d={`M${-20 * sz} 0 q${20 * sz} ${10 * sz} ${40 * sz} 0`} stroke="#fff" strokeWidth={5} fill="none" strokeLinecap="round" />
              ) : (
                <g>
                  <ellipse cx={0} cy={0} rx={22 * sz} ry={27 * sz} fill="#fff" stroke={INK} strokeWidth={3} />
                  <circle cx={d * q.look * 9 * sz} cy={2 * sz} r={8 * sz} fill={INK} />
                </g>
              )}
            </g>
          ))}
        </g>
      );
    })}
  </g>
);

const EndCard: React.FC<{ frame: number }> = ({ frame }) => {
  const a = seg(frame, F.end, F.end + 12);
  const sp = spring({ frame: frame - F.end, fps: FPS, config: { damping: 12, stiffness: 150 } });
  return (
    <AbsoluteFill style={{ background: `rgba(10, 10, 20, ${0.72 * a})`, justifyContent: "center", alignItems: "center", fontFamily: FONT, color: "#fff", textAlign: "center" }}>
      <div style={{ transform: `scale(${0.8 + 0.2 * sp})`, opacity: sp }}>
        <div style={{ fontSize: 190, fontWeight: 900, letterSpacing: 10, lineHeight: 1, textShadow: "0 10px 0 #000" }}>FLAT 4B</div>
        <div style={{ fontSize: 46, fontWeight: 700, letterSpacing: 4, marginTop: 22, color: "#ffd23f" }}>episode 1 · whose milk</div>
        <div style={{ fontSize: 40, fontWeight: 700, letterSpacing: 2, marginTop: 70, opacity: 0.85 + 0.15 * Math.sin(frame * 0.2) }}>next: the wifi password</div>
      </div>
    </AbsoluteFill>
  );
};

/* ---------- composition ---------- */
const CARTON_NAMES = ["ROHAN", "ROHAN", "ROHAN", "not Rohan's"];

export const Reel: React.FC = () => {
  const frame = useCurrentFrame();
  const { width, height } = useVideoConfig();
  const s = useScene(frame);
  const duck = useDuck(VO, 0.45);
  const { z, fx, fy } = s.cam;
  const p = s.p;

  const puppet = (w: Who) => {
    const q = p[w];
    if (!q.visible) return null;
    return (
      <Puppet key={w} who={w} x={q.x} y={q.y + q.bob} scale={q.s} pose={q.pose} facing={q.facing} eyes={q.eyes} brows={q.brows} mouth={q.mouth}
        look={q.look} headTilt={q.headTilt} tilt={q.tilt} bob={false} showProp={q.showProp} arms={q.arms} propLabel={q.propLabel} propLive={q.propLive} opacity={q.opacity} />
    );
  };
  const maxHead = headOf(p.max);
  const snores = [60, 330, 900, 1250, 1600, 2050, 2400, 2900, 3150, 3600];

  return (
    <AbsoluteFill style={{ background: "#d6e6d2" }}>
      <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} style={{ position: "absolute", top: 0, left: 0 }}>
        <g transform={`translate(${width / 2} ${height / 2}) scale(${z}) translate(${-fx} ${-fy})`}>
          <Room doorOpen={s.doorOpen} lightsOff={s.lightsOff} clockHour={7.4 + frame / 9000}>
            {/* the bill lives high on the fridge door so nobody's head covers it */}
            <FridgeBill lines={s.bill} x={POS.bill.x} y={POS.bill.y} scale={POS.bill.s} />
            {/* the evidence, once it is put down */}
            {s.cartonOnCounter > 0 && <MilkCarton x={POS.cartonCounter.x} y={POS.cartonCounter.y} scale={0.62} names={CARTON_NAMES} />}
            {s.rohanCarton && <MilkCarton x={s.rohanCarton.x} y={s.rohanCarton.y + 6} scale={0.7} rotate={-6 + Math.sin(frame * 0.3) * 2} names={CARTON_NAMES} />}
            {/* sofa side first (back), then the kitchen side, the door crowd, the fridge, and Max in front of it all */}
            {puppet("kapoor")}
            {puppet("tia")}
            {s.zs && p.max.pose === "sleepSofa" && <ThoughtZ x={maxHead.x - 75} y={maxHead.y - 75} />}
            {p.max.pose === "sleepSofa" && puppet("max")}
            {puppet("rohan")}
            {puppet("jarvo")}
            {puppet("priya")}
            {puppet("batra")}
            {puppet("benny")}
            {s.fridge.visible > 0.01 && <MiniFridge x={POS.miniFridge.x} y={POS.miniFridge.y} scale={POS.miniFridge.s * s.fridge.visible} open={s.fridge.open} />}
            {p.max.pose !== "sleepSofa" && puppet("max")}
            {s.cartonInHand && (
              <g transform={`translate(${s.cartonInHand.x} ${s.cartonInHand.y}) rotate(${s.cartonInHand.rot}) scale(${s.cartonInHand.s})`}>
                <MilkCarton names={["MAX?"]} />
              </g>
            )}
          </Room>
          {s.lightsOff && (
            <g>
              <rect x={-300} y={-400} width={1700} height={3200} fill="#05081c" opacity={0.55} />
              {puppet("jarvo")}
              <NightEyes p={p} speaker={s.speaker} frame={frame} />
              {/* Tia's phone keeps glowing */}
              <circle cx={p.tia.x + 92 * S} cy={p.tia.y + p.tia.bob - 606 * S} r={70} fill="#ff9ecb" opacity={0.18 + 0.05 * Math.sin(frame * 0.3)} />
            </g>
          )}
        </g>
      </svg>

      {/* HUD: rent counter + re-hook stickers (not part of the camera) */}
      <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} style={{ position: "absolute", top: 0, left: 0 }}>
        {s.rentOn && (
          <g transform={`translate(0 ${(1 - pop(frame, F.batraDoor)) * -200})`}>
            <RentCounter amount={s.rent} bumpAt={s.rentBumpAt} x={850} y={160} scale={0.9} />
          </g>
        )}
        {s.sticker && <Sticker text={s.sticker.text} start={s.sticker.start} frame={frame} />}
      </svg>

      <Captions
        vo={VO} top={330} mode="word" fontFamily={FONT} fontSize={50} fontWeight={800} color="#fff" highlight="#ffd23f" maxWidth={900} lineHeight={1.15}
        textShadow="-3px -3px 0 #000, 3px -3px 0 #000, -3px 3px 0 #000, 3px 3px 0 #000, 0 -4px 0 #000, 0 4px 0 #000, -4px 0 0 #000, 4px 0 0 #000, 0 7px 0 #000, 0 10px 18px rgba(0,0,0,0.45)"
      />

      {frame >= F.end && <EndCard frame={frame} />}
      <HookCard text="4 flatmates. 1 carton. 0 confessions." frames={45} fontFamily={FONT} fontSize={96} accent="#ffd23f" />

      {/* ---------- sound ---------- */}
      <Voiceover slug={SLUG} />
      <Bed src="audio/bed.wav" volume={0.14 * duck} />
      {snores.map((at) => <Sfx key={at} src="audio/snore.wav" at={at} volume={0.14} />)}
      <Sfx src={`audio/${SLUG}/creak.wav`} at={F.kapoorDoor} volume={0.3} />
      <Sfx src={`audio/${SLUG}/creak.wav`} at={F.batraDoor} volume={0.28} playbackRate={1.15} />
      <Sfx src={`audio/${SLUG}/jingle.wav`} at={F.batraDoor + 4} volume={0.3} />
      <Sfx src={`audio/${SLUG}/jingle.wav`} at={F.rent2 - 6} volume={0.2} />
      <Sfx src={`audio/${SLUG}/creak.wav`} at={F.bennyDoor} volume={0.26} playbackRate={0.9} />
      <Sfx src="audio/ding.wav" at={F.batraDoor + 8} volume={0.3} />
      <Sfx src="audio/ding.wav" at={F.rent1} volume={0.3} />
      <Sfx src="audio/ding.wav" at={F.rent2} volume={0.3} playbackRate={1.1} />
      <Sfx src="audio/ding.wav" at={F.rent3} volume={0.3} playbackRate={1.2} />
      <Sfx src="audio/paper.wav" at={F.bill1 - 6} volume={0.3} />
      <Sfx src="audio/paper.wav" at={F.bill2 - 6} volume={0.3} />
      <Sfx src="audio/paper.wav" at={F.bill3 - 6} volume={0.3} />
      <Sfx src="audio/paper.wav" at={F.bill4 - 4} volume={0.25} playbackRate={1.2} />
      <Sfx src="audio/lamp-click.wav" at={F.lightsOff} volume={0.35} />
      <Sfx src="audio/lamp-click.wav" at={F.lightsOn} volume={0.35} />
      <Sfx src="audio/typing-fast.wav" at={F.spreadsheet} volume={0.18} durationInFrames={40} />
      <Sfx src="audio/steps.wav" at={F.lightsOff + 22} volume={0.12} playbackRate={0.9} />
      <Sfx src={`audio/${SLUG}/thunk.wav`} at={F.setDown + 8} volume={0.35} playbackRate={0.8} />
      <Sfx src="audio/steps.wav" at={B.upEnd} volume={0.22} />
      <Sfx src={`audio/${SLUG}/thunk.wav`} at={B.walkEnd + 2} volume={0.35} />
      <Sfx src={`audio/${SLUG}/gulp.wav`} at={B.drink + 2} volume={0.45} />
      <Sfx src={`audio/${SLUG}/thunk.wav`} at={B.close - 2} volume={0.35} />
      <Sfx src="audio/steps.wav" at={B.backStart} volume={0.2} />
      <Sfx src="audio/sigh.wav" at={L("l54_priya") - 10} volume={0.2} />
    </AbsoluteFill>
  );
};
