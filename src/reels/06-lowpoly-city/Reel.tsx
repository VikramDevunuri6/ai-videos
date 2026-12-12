import React, { useMemo } from "react";
import { AbsoluteFill, interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { ThreeCanvas } from "@remotion/three";
import { useThree } from "@react-three/fiber";
import * as THREE from "three";
import { Captions } from "../../lib/Captions";
import { Bed, Sfx, Voiceover, useDuck } from "../../lib/Sound";
import { at, voDuration, type VO } from "../../lib/vo";
import voJson from "./vo.json";

/* ---------- timing ---------- */
const vo = voJson as VO;
const FPS = 30;
const SLUG = "06-lowpoly-city";
export const DURATION = voDuration(vo, FPS, 1.2);
const F = (id: string) => at(vo, id, FPS);
/** frame where a given word of a line starts */
const W = (id: string, word: string) => {
  const l = vo.lines.find((x) => x.id === id)!;
  const n = (s: string) => s.toLowerCase().replace(/[^a-z0-9']/g, "");
  const w = l.words.find((x) => n(x.w) === n(word))!;
  return Math.round(w.start * FPS);
};
const BEATS = ["hook", "order", "warehouse", "oops", "hub", "van", "door", "punch"] as const;

const YELLOW = "#ffd83d";
const SANS = "'Helvetica Neue', Helvetica, Arial, sans-serif";
const MONO = "Menlo, Courier, monospace";

const clamp01 = (t: number) => Math.max(0, Math.min(1, t));
const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const seg = (f: number, a: number, b: number) => clamp01((f - a) / (b - a));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
type V3 = [number, number, number];
const lerp3 = (a: V3, b: V3, t: number): V3 => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];

/* ---------- world layout ---------- */
const TOWER: V3 = [-2, 0, -2];
const TOWER_H = 9;
const WH: V3 = [26, 0, 4]; // warehouse
const HUB: V3 = [-42, 0, -8]; // sorting hub
const ROAD_Z = -8; // the one road into town
const GATE_X = -17;
const HOUSE: V3 = [22, 0, 12];

type Cam = { pos: V3; target: V3 };
const HOOK_FAR: V3 = [3, 31, 49]; // hook dollies in from here
const CAMS: Record<(typeof BEATS)[number], Cam> = {
  hook: { pos: [3, 26, 40], target: [0, 1, -4] },
  order: { pos: [3.2, 14, 5.5], target: [-2, 9.6, -2] },
  warehouse: { pos: [26.3, 5.5, 17.5], target: [26.3, 1.5, 4] },
  oops: { pos: [27.6, 4.8, 16], target: [26.6, 1.5, 4] },
  hub: { pos: [-32.5, 3.2, -3.5], target: [-42, 0.6, -8] },
  van: { pos: [-33, 5, -2], target: [-22, 0.5, -8] },
  door: { pos: [24, 7, 21], target: [21, 0.8, 10.5] },
  punch: { pos: [66, 62, 2], target: [0, 0, 2] },
};

const CUT_LEAD = 20; // frames before a line starts that the camera begins moving
const CUT_LEN = 32;
function useCamera(frame: number): Cam {
  // slow dolly-in during the hook so the opening wide shot is never static
  let cam: Cam = { pos: lerp3(HOOK_FAR, CAMS.hook.pos, seg(frame, 0, F("order"))), target: CAMS.hook.target };
  for (let i = 1; i < BEATS.length; i++) {
    const b = BEATS[i];
    const start = F(b) - CUT_LEAD;
    if (frame < start) break;
    const t = ease(seg(frame, start, start + CUT_LEN));
    const prev = cam;
    let dst = CAMS[b];
    // punchline: keep rising slowly over the city
    if (b === "punch") { const k = seg(frame, F(b), DURATION); dst = { pos: [dst.pos[0] + k * 6, dst.pos[1] + k * 8, dst.pos[2]], target: dst.target }; }
    cam = { pos: lerp3(prev.pos, dst.pos, t), target: lerp3(prev.target, dst.target, t) };
  }
  // constant drone drift so no frame is static
  const d = frame * 0.012;
  const drift: V3 = [Math.sin(d) * 0.7, Math.sin(d * 0.7) * 0.25, Math.cos(d * 0.8) * 0.6];
  return { pos: [cam.pos[0] + drift[0], cam.pos[1] + drift[1], cam.pos[2] + drift[2]], target: cam.target };
}

const CameraRig: React.FC<{ cam: Cam }> = ({ cam }) => {
  const camera = useThree((s) => s.camera);
  camera.position.set(...cam.pos);
  camera.lookAt(...cam.target);
  camera.updateMatrixWorld();
  return null;
};

/* ---------- textures (canvas, generated once) ---------- */
function makeWindows(seed: number) {
  const c = document.createElement("canvas");
  c.width = 64; c.height = 128;
  const g = c.getContext("2d")!;
  g.fillStyle = "#000"; g.fillRect(0, 0, 64, 128);
  let s = seed;
  const r = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  for (let y = 0; y < 8; y++) for (let x = 0; x < 4; x++) {
    const v = r();
    if (v < 0.55) continue;
    g.fillStyle = v > 0.9 ? "#fff1b8" : v > 0.75 ? "#ffd27a" : "#9fd4ff";
    g.fillRect(x * 16 + 4, y * 16 + 4, 8, 9);
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.NearestFilter;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
function makeLabel(draw: (g: CanvasRenderingContext2D) => void, w = 128, h = 128) {
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  draw(c.getContext("2d")!);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/* ---------- city pieces ---------- */
const Building: React.FC<{ x: number; z: number; w: number; d: number; h: number; tex: THREE.Texture; tint: string }> = ({ x, z, w, d, h, tex, tint }) => {
  const mats = useMemo(() => {
    const c = tex.clone(); c.repeat.set(Math.max(1, Math.round(w * 0.8)), Math.max(1, Math.round(h * 0.45))); c.needsUpdate = true;
    const side = new THREE.MeshLambertMaterial({ color: tint, emissive: "#ffffff", emissiveMap: c, emissiveIntensity: 1.2 });
    const roof = new THREE.MeshLambertMaterial({ color: "#161c38" });
    return [side, side, roof, roof, side, side];
  }, [tex, w, h, tint]);
  return (
    <mesh position={[x, h / 2, z]} material={mats}>
      <boxGeometry args={[w, h, d]} />
    </mesh>
  );
};

const City: React.FC = () => {
  const texes = useMemo(() => [makeWindows(11), makeWindows(23), makeWindows(37), makeWindows(51)], []);
  const cells = useMemo(() => {
    const out: { x: number; z: number; w: number; d: number; h: number; ti: number; tint: string }[] = [];
    let s = 777;
    const r = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
    const tints = ["#232a4a", "#1d2340", "#2a2f55", "#1a2038"];
    for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) {
      const cx = (i - 3.5) * 4, cz = (j - 3.5) * 4;
      if (cx === TOWER[0] && cz === TOWER[2]) continue;
      const dist = Math.hypot(cx, cz);
      const h = 1.2 + r() * 2.2 + Math.max(0, 6 - dist * 0.35) * r();
      out.push({ x: cx + (r() - 0.5) * 0.4, z: cz + (r() - 0.5) * 0.4, w: 1.9 + r() * 0.8, d: 1.9 + r() * 0.8, h, ti: Math.floor(r() * 4), tint: tints[Math.floor(r() * 4)] });
    }
    return out;
  }, []);
  return (
    <group>
      {cells.map((c, i) => <Building key={i} x={c.x} z={c.z} w={c.w} d={c.d} h={c.h} tex={texes[c.ti]} tint={c.tint} />)}
      {/* tower */}
      <Building x={TOWER[0]} z={TOWER[2]} w={2.6} d={2.6} h={TOWER_H} tex={texes[0]} tint="#2b3360" />
    </group>
  );
};

const Roads: React.FC = () => {
  const lines: { x: number; z: number; w: number; d: number; c: string }[] = [];
  for (let k = 0; k < 9; k++) {
    const p = (k - 4) * 4 + 2 - 4; // between cells: -18..14 -> use -16..16
    const q = (k - 4) * 4;
    lines.push({ x: 0, z: q, w: 36, d: 1.4, c: q === ROAD_Z ? "#ff9f43" : "#3a63ff" });
    lines.push({ x: q, z: 0, w: 1.4, d: 36, c: "#3a63ff" });
    void p;
  }
  // the one road into town, from the hub past the gate, and out to the house / warehouse
  lines.push({ x: -33, z: ROAD_Z, w: 34, d: 1.4, c: "#ff9f43" });
  lines.push({ x: 26, z: ROAD_Z, w: 20, d: 1.4, c: "#3a63ff" });
  lines.push({ x: 24, z: 12, w: 18, d: 1.4, c: "#3a63ff" });
  lines.push({ x: 26, z: 0, w: 1.4, d: 18, c: "#3a63ff" });
  return (
    <group>
      {lines.map((l, i) => (
        <group key={i}>
          <mesh position={[l.x, 0.02, l.z]} rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[l.w, l.d]} />
            <meshBasicMaterial color="#151b3a" />
          </mesh>
          <mesh position={[l.x, 0.03, l.z]} rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[l.w > l.d ? l.w : 0.14, l.w > l.d ? 0.14 : l.d]} />
            <meshBasicMaterial color={l.c} transparent opacity={0.85} />
          </mesh>
        </group>
      ))}
    </group>
  );
};

const Box: React.FC<{ p: V3; s: V3; c: string; e?: string; ei?: number; rot?: V3; basic?: boolean; opacity?: number }> = ({ p, s, c, e, ei = 1, rot, basic, opacity }) => (
  <mesh position={p} rotation={rot ?? [0, 0, 0]}>
    <boxGeometry args={s} />
    {basic ? <meshBasicMaterial color={c} transparent={opacity !== undefined} opacity={opacity ?? 1} /> : <meshLambertMaterial color={c} emissive={e ?? "#000000"} emissiveIntensity={ei} transparent={opacity !== undefined} opacity={opacity ?? 1} />}
  </mesh>
);

/** tiny low-poly person. walk = leg swing phase (0 = still). lying = flat in bed */
const Person: React.FC<{ p: V3; ry?: number; walk?: number; lying?: boolean; shirt?: string }> = ({ p, ry = 0, walk = 0, lying, shirt = "#f45b69" }) => {
  const sw = Math.sin(walk) * 0.35;
  return (
    <group position={p} rotation={lying ? [-Math.PI / 2, ry, 0] : [0, ry, 0]}>
      <Box p={[0, 0.9, 0]} s={[0.26, 0.26, 0.24]} c="#f3c9a3" />
      <Box p={[0, 0.58, 0]} s={[0.32, 0.4, 0.2]} c={shirt} />
      <Box p={[-0.09, 0.2, sw * 0.4]} s={[0.12, 0.4, 0.14]} c="#2f3a6a" rot={[sw, 0, 0]} />
      <Box p={[0.09, 0.2, -sw * 0.4]} s={[0.12, 0.4, 0.14]} c="#2f3a6a" rot={[-sw, 0, 0]} />
    </group>
  );
};

/* ---------- beat 1: apartment on the tower roof ---------- */
const Apartment: React.FC<{ frame: number }> = ({ frame }) => {
  const buy = W("order", "buy");
  const screen = useMemo(() => makeLabel((g) => {
    g.fillStyle = "#101a3a"; g.fillRect(0, 0, 128, 128);
    g.fillStyle = "#ffd83d"; g.fillRect(16, 78, 96, 34);
    g.fillStyle = "#101a3a"; g.font = "bold 26px Helvetica"; g.textAlign = "center"; g.fillText("BUY", 64, 104);
    g.fillStyle = "#6f8cff"; g.fillRect(16, 16, 96, 48);
  }), []);
  const calendar = useMemo(() => makeLabel((g) => {
    g.fillStyle = "#fff"; g.fillRect(0, 0, 128, 128);
    g.fillStyle = "#e23b4a"; g.fillRect(0, 0, 128, 30);
    g.fillStyle = "#111"; g.font = "bold 64px Helvetica"; g.textAlign = "center"; g.fillText("12", 64, 100);
  }), []);
  const y = TOWER_H;
  const pressed = frame >= buy;
  const flash = pressed ? interpolate(frame, [buy, buy + 10], [2.5, 1], { extrapolateRight: "clamp" }) : 1;
  const bob = Math.sin(frame * 0.08) * 0.08;
  // after "buy", a glowing order dot flies off the phone and down into the street
  const fly = seg(frame, buy, buy + 60);
  const flip = ease(seg(frame, buy - 10, buy + 15)); // calendar page turns at midnight
  return (
    <group position={[TOWER[0], y, TOWER[2]]}>
      <Box p={[0, 0.05, 0]} s={[3, 0.1, 3]} c="#3a4475" />
      <Box p={[0, 0.6, -1.4]} s={[3, 1.2, 0.1]} c="#2c3566" />
      <Box p={[-1.45, 0.6, 0]} s={[0.1, 1.2, 3]} c="#2c3566" />
      {/* bed with the person in it */}
      <Box p={[-0.4, 0.3, 0.2]} s={[1.3, 0.4, 2]} c="#5d6fb3" />
      <Box p={[-0.4, 0.55, 0.3]} s={[1.2, 0.12, 1.4]} c="#f4f1ea" />
      <Person p={[-0.4, 0.72, -0.1]} lying ry={0} />
      {/* phone floating above the bed */}
      <group position={[-0.4, 1.7 + bob, 0.4]} rotation={[-0.6, 0.2, 0]}>
        <Box p={[0, 0, 0]} s={[0.55, 0.9, 0.06]} c="#111" />
        <mesh position={[0, 0, 0.035]}>
          <planeGeometry args={[0.48, 0.82]} />
          <meshBasicMaterial map={screen} color={pressed ? "#ffffff" : "#aab6ff"} />
        </mesh>
      </group>
      <pointLight position={[-0.4, 1.9, 0.6]} intensity={1.6 * flash} color="#9fb8ff" distance={5} />
      {/* thumb */}
      <Box p={[-0.1, 1.45 + (pressed ? 0.12 : 0.3) + bob, 0.75]} s={[0.14, 0.14, 0.3]} c="#f3c9a3" />
      {/* floating calendar: flips to the next day at midnight */}
      <group position={[1.0, 1.8 + Math.sin(frame * 0.06) * 0.1, -0.6]} rotation={[0, -0.4, 0]}>
        <mesh rotation={[flip * -Math.PI * 0.9, 0, 0]} position={[0, 0.3, 0]}>
          <planeGeometry args={[0.8, 0.6]} />
          <meshBasicMaterial map={calendar} side={THREE.DoubleSide} />
        </mesh>
        <mesh position={[0, 0, 0.01]}>
          <planeGeometry args={[0.8, 0.9]} />
          <meshBasicMaterial color="#fff" />
        </mesh>
      </group>
      {/* the order itself, a yellow spark leaving the phone */}
      {fly > 0 && fly < 1 && (
        <mesh position={[-0.4 + fly * 6, 1.7 - fly * fly * (y + 1), 0.4 + fly * 3]}>
          <sphereGeometry args={[0.18, 6, 6]} />
          <meshBasicMaterial color={YELLOW} />
        </mesh>
      )}
    </group>
  );
};

/* ---------- beat 2: warehouse with robot ---------- */
const Warehouse: React.FC<{ frame: number }> = ({ frame }) => {
  const f0 = F("warehouse"), wrong = F("oops"), back = W("oops", "back"), grabs = W("oops", "Grabs"), nobody = W("oops", "Nobody");
  const label = useMemo(() => makeLabel((g) => {
    g.fillStyle = "#c98b4e"; g.fillRect(0, 0, 128, 128);
    g.fillStyle = "#e9d6b4"; g.fillRect(52, 0, 24, 128);
    g.fillStyle = "#fff"; g.fillRect(14, 70, 44, 30);
    g.fillStyle = "#222"; for (let i = 0; i < 5; i++) g.fillRect(18 + i * 8, 76, 3, 18);
  }), []);
  const docTex = useMemo(() => makeLabel((g) => {
    g.fillStyle = "#fff"; g.fillRect(0, 0, 96, 128);
    g.fillStyle = "#3a63ff"; g.fillRect(14, 14, 50, 8);
    g.fillStyle = "#999"; for (let i = 0; i < 7; i++) g.fillRect(14, 34 + i * 12, 68 - (i % 3) * 14, 5);
    g.fillStyle = "#e23b4a"; g.fillRect(14, 112, 30, 6);
  }, 96, 128), []);
  const [wx, , wz] = WH;
  // arm x position over the shelves: shelf A (wrong, red) at +2.2, shelf B (right, brown) at -1.5
  const A = 2.2, B = -1.5;
  let armX = 0, armY = 2.2, holding: "none" | "wrong" | "right" = "none";
  if (frame < f0 + 25) { armX = lerp(0, A, ease(seg(frame, f0, f0 + 25))); }
  else if (frame < f0 + 55) { armX = A; armY = lerp(2.2, 1.0, ease(seg(frame, f0 + 25, f0 + 55))); }
  else if (frame < wrong) { armX = A; armY = lerp(1.0, 2.6, ease(seg(frame, f0 + 55, wrong))); holding = "wrong"; }
  else if (frame < back) { armX = A; armY = 2.6 + Math.sin(frame * 0.5) * 0.05; holding = "wrong"; } // a long awkward look
  else if (frame < back + 20) { armX = A; armY = lerp(2.6, 1.0, ease(seg(frame, back, back + 20))); holding = "wrong"; }
  else if (frame < grabs) { armX = lerp(A, B, ease(seg(frame, back + 20, grabs))); armY = lerp(1.0, 2.2, ease(seg(frame, back + 20, grabs))); }
  else if (frame < grabs + 20) { armX = B; armY = lerp(2.2, 1.0, ease(seg(frame, grabs, grabs + 20))); }
  else { armX = B; armY = lerp(1.0, 2.6, ease(seg(frame, grabs + 20, grabs + 40))); holding = "right"; }
  const camYaw = frame < nobody ? -0.5 : lerp(-0.5, 2.6, ease(seg(frame, nobody, nobody + 25))); // security camera looks away
  const wrongP: V3 = holding === "wrong" ? [A, armY - 0.45, 0.4] : [A, 1.0 - 0.45 + 0.2, 0.4];
  const rightP: V3 = holding === "right" ? [B, armY - 0.45, 0.4] : [B, 1.0 - 0.45 + 0.2, 0.4];
  const sweat = frame >= wrong && frame < back;
  return (
    <group position={[wx, 0, wz]}>
      {/* open-front warehouse shell */}
      <Box p={[0, 0.05, 0]} s={[9, 0.1, 6]} c="#2a3150" />
      <Box p={[0, 1.6, -2.9]} s={[9, 3.2, 0.2]} c="#2f3a68" />
      <Box p={[-4.4, 1.6, 0]} s={[0.2, 3.2, 6]} c="#2f3a68" />
      <Box p={[4.4, 1.6, 0]} s={[0.2, 3.2, 6]} c="#2f3a68" />
      <Box p={[0, 3.25, -2.9]} s={[9.4, 0.25, 0.6]} c="#3b4780" e="#ff9f43" ei={0.6} />
      {/* shelves (two rows) with assorted boxes */}
      {[-3, -1.5, 0, 1.5, 3].map((sx, i) => (
        <group key={i}>
          <Box p={[sx, 0.4, -1.8]} s={[1.2, 0.08, 0.8]} c="#5a6aa8" />
          <Box p={[sx, 1.3, -1.8]} s={[1.2, 0.08, 0.8]} c="#5a6aa8" />
          <Box p={[sx - 0.25, 0.7, -1.8]} s={[0.4, 0.4, 0.4]} c={["#8f6a3e", "#5a9a7a", "#8f6a3e", "#7a5aa0", "#8f6a3e"][i]} />
          <Box p={[sx + 0.3, 0.65, -1.7]} s={[0.3, 0.3, 0.3]} c="#a67c52" />
        </group>
      ))}
      {/* the two candidate items on the front shelf line */}
      <Box p={[A, 0.3, 0.4]} s={[1.4, 0.06, 1]} c="#5a6aa8" />
      <Box p={[B, 0.3, 0.4]} s={[1.4, 0.06, 1]} c="#5a6aa8" />
      <Box p={wrongP} s={[1.1, 0.35, 0.5]} c="#e23b4a" e="#e23b4a" ei={sweat ? 0.5 + Math.sin(frame * 0.6) * 0.3 : 0.1} />
      <mesh position={rightP}>
        <boxGeometry args={[0.6, 0.6, 0.6]} />
        <meshLambertMaterial map={label} />
      </mesh>
      {/* robot: rail + carriage + arm */}
      <Box p={[0, 3.1, 0.4]} s={[8, 0.15, 0.3]} c="#9aa6d8" e="#3a63ff" ei={0.4} />
      <Box p={[armX, 2.95, 0.4]} s={[0.7, 0.3, 0.5]} c="#c5cdf2" />
      <Box p={[armX, (armY + 2.9) / 2, 0.4]} s={[0.18, Math.max(0.1, 2.9 - armY), 0.18]} c="#c5cdf2" />
      <Box p={[armX, armY - 0.1, 0.4]} s={[0.6, 0.18, 0.4]} c="#f45b69" e="#ff9f43" ei={0.4} />
      <Box p={[armX - 0.3, armY - 0.3, 0.4]} s={[0.08, 0.3, 0.3]} c="#f45b69" />
      <Box p={[armX + 0.3, armY - 0.3, 0.4]} s={[0.08, 0.3, 0.3]} c="#f45b69" />
      {/* floating pick-list document */}
      <group position={[0.35, 1.75 + Math.sin(frame * 0.07) * 0.12, 1.5]} rotation={[0, 0.35 + Math.sin(frame * 0.02) * 0.2, 0.05]}>
        <mesh><planeGeometry args={[0.75, 1]} /><meshBasicMaterial map={docTex} side={THREE.DoubleSide} /></mesh>
      </group>
      {/* security camera in the corner, swivels away at "Nobody saw" */}
      <group position={[0.4, 2.6, 2.6]} rotation={[0, camYaw, 0]} scale={1.5}>
        <Box p={[0, 0, 0]} s={[0.18, 0.18, 0.18]} c="#8a94c8" />
        <Box p={[0.3, 0, 0]} s={[0.45, 0.22, 0.22]} c="#c5cdf2" />
        <Box p={[0.56, 0, 0]} s={[0.06, 0.1, 0.1]} c="#e23b4a" e="#ff2a2a" ei={1.5} basic />
      </group>
      <pointLight position={[0, 2.8, 1]} intensity={1.4} color="#ffd9a8" distance={12} />
    </group>
  );
};

/* ---------- beat 3: sorting hub ---------- */
const Hub: React.FC<{ frame: number }> = ({ frame }) => {
  const f0 = F("hub");
  const [hx, , hz] = HUB;
  const speed = interpolate(frame, [f0, f0 + 120], [0.05, 0.42], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }); // "no speed limit"
  const parcels = useMemo(() => {
    const out: { lane: number; off: number; s: number; c: string }[] = [];
    let s = 4242;
    const r = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
    for (let i = 0; i < 27; i++) out.push({ lane: i % 3, off: r() * 14, s: 0.3 + r() * 0.3, c: ["#a67c52", "#c98b4e", "#8f6a3e", "#ffd83d"][Math.floor(r() * 4)] });
    return out;
  }, []);
  const dist = (frame - f0) * speed * 10;
  return (
    <group position={[hx, 0, hz]}>
      <Box p={[0, 0.05, 0]} s={[14, 0.1, 7]} c="#2a3150" />
      <Box p={[0, 1.4, -3.4]} s={[14, 2.8, 0.2]} c="#2f3a68" />
      <Box p={[0, 2.85, -3.4]} s={[14.4, 0.25, 0.6]} c="#3b4780" e="#3a63ff" ei={0.5} />
      {/* three conveyor lanes, glowing like a highway */}
      {[-1.8, 0, 1.8].map((lz, i) => (
        <group key={i}>
          <Box p={[0, 0.5, lz]} s={[14, 0.12, 1.1]} c="#1a2244" e="#3a63ff" ei={0.35} />
          <mesh position={[0, 0.57, lz]} rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[14, 0.08]} />
            <meshBasicMaterial color={YELLOW} transparent opacity={0.6} />
          </mesh>
        </group>
      ))}
      {parcels.map((p, i) => {
        const x = ((p.off + dist * (1 + p.lane * 0.15)) % 14) - 7;
        const stretch = 1 + speed * 3;
        return (
          <group key={i} position={[x, 0.56 + p.s / 2, [-1.8, 0, 1.8][p.lane]]}>
            <Box p={[0, 0, 0]} s={[p.s * stretch, p.s, p.s]} c={p.c} />
            {speed > 0.2 && <Box p={[-p.s * stretch * 0.9, 0, 0]} s={[p.s * stretch * 0.9, p.s * 0.5, p.s * 0.5]} c={p.c} basic opacity={0.3} />}
          </group>
        );
      })}
      <pointLight position={[0, 2.5, 0]} intensity={1.6} color="#dfe6ff" distance={16} />
    </group>
  );
};

/* ---------- beat 4: vans on the one road, and the town gate ---------- */
const Van: React.FC<{ x: number; z: number; c: string; mine?: boolean }> = ({ x, z, c, mine }) => (
  <group position={[x, 0, z]}>
    <Box p={[0, 0.5, 0]} s={[1.5, 0.8, 0.8]} c={c} e={mine ? YELLOW : "#000"} ei={0.35} />
    <Box p={[0.95, 0.4, 0]} s={[0.5, 0.6, 0.78]} c={mine ? "#f1c232" : "#dde3f5"} />
    <Box p={[1.21, 0.35, 0.25]} s={[0.04, 0.12, 0.16]} c="#fff" e="#fff" ei={2} basic />
    <Box p={[1.21, 0.35, -0.25]} s={[0.04, 0.12, 0.16]} c="#fff" e="#fff" ei={2} basic />
    <Box p={[-0.76, 0.4, 0.3]} s={[0.04, 0.1, 0.1]} c="#ff2a2a" basic />
    <Box p={[-0.76, 0.4, -0.3]} s={[0.04, 0.1, 0.1]} c="#ff2a2a" basic />
  </group>
);

const Convoy: React.FC<{ frame: number }> = ({ frame }) => {
  const f0 = F("hub");
  // vans crawl toward town; they stay bumper-to-bumper the whole way
  const crawl = interpolate(frame, [f0, f0 + 400], [0, 11], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const stutter = Math.sin(frame * 0.3) * 0.06;
  const vans = [0, 1, 2, 3, 4, 5, 6, 7, 8];
  return (
    <group>
      {vans.map((i) => (
        <Van key={i} x={-36 + i * 1.95 + crawl + (i % 2 ? stutter : 0)} z={ROAD_Z + 0.05} c={i === 4 ? "#f1c232" : ["#dde3f5", "#c9d1ee", "#e8ecfa"][i % 3]} mine={i === 4} />
      ))}
      {/* the gate into town */}
      <group position={[GATE_X, 0, ROAD_Z]}>
        <Box p={[0, 1.3, -1.3]} s={[0.4, 2.6, 0.4]} c="#3b4780" />
        <Box p={[0, 1.3, 1.3]} s={[0.4, 2.6, 0.4]} c="#3b4780" />
        <Box p={[0, 2.7, 0]} s={[0.5, 0.3, 3.2]} c="#3b4780" e="#ff9f43" ei={0.7} />
        <Box p={[0, 2.2, 0]} s={[0.1, 0.4, 2.4]} c="#ff9f43" basic />
      </group>
    </group>
  );
};

/* ---------- beat 5: the house, the rider, the shower ---------- */
const House: React.FC<{ frame: number }> = ({ frame }) => {
  const f0 = F("door"), ring = W("door", "rings"), shower = W("door", "shower"), punch = F("punch");
  const [hx, , hz] = HOUSE;
  // rider comes along the z=12 road from the west and stops at the door
  const rideT = ease(seg(frame, f0 - 10, ring));
  const riderX = lerp(-9, -1.5, rideT);
  const wheel = frame * 0.5;
  // the person walks from the left room to the shower stall on the right, arriving at "shower"
  const walkT = ease(seg(frame, f0 + 5, shower + 4));
  const px = lerp(-1.3, 1.25, walkT);
  const walking = walkT > 0 && walkT < 1;
  const steam = frame >= shower;
  const bellGlow = frame >= ring && frame < ring + 20 ? 3 : 0.6;
  const leftT = seg(frame, punch + 20, punch + 90); // rider leaves after the punchline starts
  return (
    <group position={[hx, 0, hz]}>
      {/* cutaway house: floor, back wall, right wall, roof slab */}
      <Box p={[0, 0.05, -1.6]} s={[4.2, 0.1, 3.2]} c="#2a3150" />
      <Box p={[0, 1.1, -3.1]} s={[4.2, 2.2, 0.15]} c="#3a4680" />
      <Box p={[2.1, 1.1, -1.6]} s={[0.15, 2.2, 3.2]} c="#3a4680" />
      <Box p={[-2.1, 1.1, -1.6]} s={[0.15, 2.2, 3.2]} c="#3a4680" />
      <Box p={[0, 2.25, -3.1]} s={[4.6, 0.15, 0.3]} c="#4a5590" />
      {/* front wall with a door, left half; the right half is open so we can see in */}
      <Box p={[-1.35, 1.1, -0.05]} s={[1.5, 2.2, 0.12]} c="#3a4680" />
      <Box p={[-0.3, 0.9, -0.05]} s={[0.8, 1.8, 0.1]} c="#8a5a2b" />
      <Box p={[-0.05, 0.9, 0.03]} s={[0.08, 0.08, 0.08]} c={YELLOW} basic />
      {/* doorbell */}
      <Box p={[-0.9, 1.2, 0.05]} s={[0.14, 0.14, 0.08]} c={YELLOW} e={YELLOW} ei={bellGlow} basic />
      {bellGlow > 1 && <pointLight position={[-0.9, 1.3, 0.6]} intensity={3} color={YELLOW} distance={4} />}
      {/* shower stall on the right */}
      <Box p={[1.4, 0.08, -2.2]} s={[1.2, 0.06, 1.2]} c="#dfe6ff" />
      <Box p={[1.4, 2.0, -2.2]} s={[0.1, 0.1, 0.5]} c="#c5cdf2" />
      <Box p={[1.4, 1.9, -1.95]} s={[0.3, 0.06, 0.3]} c="#c5cdf2" />
      <Box p={[0.78, 1.0, -2.2]} s={[0.04, 1.9, 1.2]} c="#9fd4ff" opacity={0.35} />
      {steam && [0, 1, 2, 3, 4, 5].map((i) => {
        const t = ((frame - shower) * 0.03 + i * 0.17) % 1;
        return <Box key={i} p={[1.2 + Math.sin(i * 2.1 + frame * 0.05) * 0.3, 0.4 + t * 1.6, -2.2 + Math.cos(i * 1.3) * 0.3]} s={[0.25 + t * 0.2, 0.25 + t * 0.2, 0.25 + t * 0.2]} c="#ffffff" basic opacity={0.45 * (1 - t)} />;
      })}
      {/* the person inside */}
      <Person p={[px, 0.1, -2.1]} ry={walking ? -Math.PI / 2 : 0} walk={walking ? frame * 0.6 : 0} shirt="#5ac8fa" />
      {/* the rider: bike, person, big yellow parcel */}
      <group position={[riderX + leftT * 12, 0, 1.4]} rotation={[0, 0, 0]}>
        <mesh position={[-0.45, 0.3, 0]} rotation={[0, 0, wheel]}><cylinderGeometry args={[0.3, 0.3, 0.1, 8]} /><meshLambertMaterial color="#222" /></mesh>
        <mesh position={[0.45, 0.3, 0]} rotation={[0, 0, wheel]}><cylinderGeometry args={[0.3, 0.3, 0.1, 8]} /><meshLambertMaterial color="#222" /></mesh>
        <Box p={[0, 0.5, 0]} s={[1.0, 0.1, 0.12]} c="#f45b69" />
        <Box p={[-0.55, 0.9, 0]} s={[0.5, 0.5, 0.5]} c={YELLOW} e={YELLOW} ei={0.35} />
        <group rotation={[0, Math.PI / 2, 0]} position={[0.1, 0.35, 0]}><Person p={[0, 0, 0]} shirt="#2ec27e" /></group>
      </group>
      {/* the parcel on the doorstep after the ring */}
      {frame >= ring + 12 && <Box p={[-0.9, 0.3, 0.45]} s={[0.5, 0.5, 0.5]} c={YELLOW} e={YELLOW} ei={0.5} />}
      <pointLight position={[0.5, 1.8, -1]} intensity={1.6} color="#ffe2b8" distance={8} />
    </group>
  );
};

/* ---------- punchline: the parcel's route lights up across the city ---------- */
const ROUTE: V3[] = [[WH[0], 0.12, WH[2]], [WH[0], 0.12, ROAD_Z], [HUB[0], 0.12, ROAD_Z], [26, 0.12, ROAD_Z], [26, 0.12, 12], [HOUSE[0], 0.12, HOUSE[2]]];
const Route: React.FC<{ frame: number }> = ({ frame }) => {
  const f0 = F("punch"), f1 = W("punch", "hours");
  if (frame < f0) return null;
  const segs = ROUTE.slice(1).map((b, i) => { const a = ROUTE[i]; return { a, b, len: Math.hypot(b[0] - a[0], b[2] - a[2]) }; });
  const total = segs.reduce((n, s) => n + s.len, 0);
  const prog = ease(seg(frame, f0, f1)) * total;
  let acc = 0;
  let head: V3 = ROUTE[0];
  const pulse = 0.7 + Math.sin(frame * 0.4) * 0.3;
  return (
    <group>
      {segs.map((s, i) => {
        const start = acc; acc += s.len;
        const vis = clamp01((prog - start) / s.len) * s.len;
        if (vis <= 0) return null;
        const dx = (s.b[0] - s.a[0]) / s.len, dz = (s.b[2] - s.a[2]) / s.len;
        head = [s.a[0] + dx * vis, 0.12, s.a[2] + dz * vis];
        const mid: V3 = [s.a[0] + dx * vis / 2, 0.12 + i * 0.02, s.a[2] + dz * vis / 2];
        return <Box key={i} p={mid} s={[Math.abs(dx) > 0.5 ? vis : 0.7, 0.1, Math.abs(dz) > 0.5 ? vis : 0.7]} c={YELLOW} basic opacity={0.9} />;
      })}
      <mesh position={[head[0], 0.6, head[2]]}><sphereGeometry args={[1.1 * pulse, 8, 8]} /><meshBasicMaterial color={YELLOW} /></mesh>
      <pointLight position={[head[0], 4, head[2]]} intensity={30} color={YELLOW} distance={30} />
    </group>
  );
};

/* ---------- 3D scene ---------- */
const Scene: React.FC<{ frame: number }> = ({ frame }) => {
  const cam = useCamera(frame);
  const aerial = ease(seg(frame, F("punch") - CUT_LEAD, F("punch") + 12));
  return (
    <>
      <CameraRig cam={cam} />
      <fog attach="fog" args={["#070a16", lerp(25, 90, aerial), lerp(80, 260, aerial)]} />
      <ambientLight intensity={0.85} color="#8ea2ff" />
      <directionalLight position={[20, 30, 10]} intensity={0.9} color="#b9c6ff" />
      <mesh position={[0, -0.01, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[200, 200]} />
        <meshLambertMaterial color="#0c1226" />
      </mesh>
      <Roads />
      <City />
      <Apartment frame={frame} />
      <Warehouse frame={frame} />
      <Hub frame={frame} />
      <Convoy frame={frame} />
      <House frame={frame} />
      <Route frame={frame} />
    </>
  );
};

/* ---------- HUD: clock ---------- */
const CLOCK: Record<(typeof BEATS)[number], string> = { hook: "11:59 PM", order: "11:59 PM", warehouse: "1:12 AM", oops: "1:13 AM", hub: "3:40 AM", van: "7:15 AM", door: "9:00 AM", punch: "9:00 AM" };
const Clock: React.FC<{ frame: number }> = ({ frame }) => {
  const buy = W("order", "buy");
  let label = CLOCK.hook;
  for (const b of BEATS) if (frame >= F(b)) label = CLOCK[b];
  if (frame >= buy && frame < F("warehouse")) label = "12:00 AM";
  const colon = Math.floor(frame / 15) % 2 === 0 ? 1 : 0.35;
  const [h, ap] = label.split(" ");
  const [hh, mm] = h.split(":");
  return (
    <div style={{ position: "absolute", top: 1560, left: 0, width: "100%", textAlign: "center", fontFamily: MONO, fontSize: 40, fontWeight: 700, color: "#fff", letterSpacing: 2 }}>
      <span style={{ background: "rgba(10,14,32,0.75)", border: "2px solid rgba(255,216,61,0.6)", borderRadius: 14, padding: "8px 22px" }}>
        {hh}<span style={{ opacity: colon }}>:</span>{mm} <span style={{ color: YELLOW }}>{ap}</span>
      </span>
    </div>
  );
};

const Stars: React.FC<{ frame: number }> = ({ frame }) => {
  const stars = useMemo(() => {
    let s = 99;
    const r = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
    return Array.from({ length: 90 }, () => ({ x: r() * 1080, y: r() * 900, r: 1 + r() * 2, p: r() * 6.28 }));
  }, []);
  return (
    <svg width={1080} height={1920} style={{ position: "absolute", top: 0, left: 0 }}>
      {stars.map((st, i) => <circle key={i} cx={st.x} cy={st.y} r={st.r} fill="#fff" opacity={0.35 + 0.45 * Math.sin(frame * 0.06 + st.p)} />)}
    </svg>
  );
};

/* ---------- composition ---------- */
export const Reel: React.FC = () => {
  const frame = useCurrentFrame();
  const { width, height } = useVideoConfig();
  const duck = useDuck(vo, 0.45);
  const beatSfx = BEATS.slice(1).map((b) => F(b) - CUT_LEAD);
  return (
    <AbsoluteFill style={{ background: "linear-gradient(180deg, #05070f 0%, #0b1130 55%, #1a1f4a 100%)" }}>
      <Stars frame={frame} />
      <ThreeCanvas width={width} height={height} gl={{ alpha: true, antialias: true }} camera={{ fov: 42, near: 0.1, far: 200, position: CAMS.hook.pos }} style={{ position: "absolute", top: 0, left: 0 }}>
        <Scene frame={frame} />
      </ThreeCanvas>
      {/* soft vignette so the sky stays dark behind the captions */}
      <div style={{ position: "absolute", inset: 0, background: "linear-gradient(180deg, rgba(5,7,15,0.9) 0%, rgba(5,7,15,0.65) 20%, rgba(0,0,0,0) 38%, rgba(0,0,0,0) 80%, rgba(5,7,15,0.7) 100%)" }} />
      <Captions vo={vo} top={150} fontFamily={SANS} fontSize={52} fontWeight={800} color="#fff" highlight={YELLOW} mode="word" maxWidth={900} lineHeight={1.2}
        keyWords={["midnight", "phone", "robot", "wrong", "highway", "road", "shower", "bathroom"]} textShadow="0 4px 24px rgba(0,0,0,0.8)" />
      <Clock frame={frame} />
      {/* audio */}
      <Voiceover slug={SLUG} />
      <Bed src="audio/bed.wav" volume={0.22 * duck} />
      {beatSfx.map((f, i) => <Sfx key={i} src={`audio/${SLUG}/whoosh.wav`} at={f} volume={0.5} />)}
      <Sfx src="audio/ding.wav" at={W("order", "buy")} volume={0.6} />
      <Sfx src={`audio/${SLUG}/servo.wav`} at={F("warehouse") + 25} volume={0.6} />
      <Sfx src={`audio/${SLUG}/servo.wav`} at={W("oops", "back")} volume={0.6} />
      <Sfx src={`audio/${SLUG}/servo.wav`} at={W("oops", "Grabs")} volume={0.6} />
      <Sfx src="audio/ding.wav" at={W("oops", "Grabs") + 30} volume={0.4} />
      <Sfx src="audio/steps.wav" at={F("door") + 5} volume={0.5} />
      <Sfx src={`audio/${SLUG}/doorbell.wav`} at={W("door", "rings")} volume={0.7} />
      <Sfx src="audio/hit.wav" at={F("punch") - 24} volume={0.5} />
    </AbsoluteFill>
  );
};
