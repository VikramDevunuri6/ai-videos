// Sounds for reel 05 (cinematic touchscreen close-up): node tools/sfx-05-cinematic-3d-closeup.mjs
// Output: public/audio/05-cinematic-3d-closeup/{pad,tick,whoosh,zap,paw}.wav  (44.1 kHz mono, synthesized)
import { writeFileSync, mkdirSync } from "node:fs";
const SR = 44100;
const OUT = new URL("../public/audio/05-cinematic-3d-closeup/", import.meta.url);
mkdirSync(OUT, { recursive: true });

// ---------- helpers (copied from tools/make-audio.mjs) ----------
let seed = 424242;
const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
const buf = (sec) => new Float32Array(Math.round(sec * SR));
const clamp = (x) => Math.max(-1, Math.min(1, x));
function add(dst, src, atSec, gain = 1) {
  const o = Math.round(atSec * SR);
  for (let i = 0; i < src.length && o + i < dst.length; i++) dst[o + i] += src[i] * gain;
}
function normalize(b, peak = 0.8) {
  let m = 0; for (const v of b) m = Math.max(m, Math.abs(v));
  if (m > 0) for (let i = 0; i < b.length; i++) b[i] = (b[i] / m) * peak;
  return b;
}
function lowpass(b, hz) {
  const a = 1 - Math.exp(-2 * Math.PI * hz / SR); let y = 0;
  for (let i = 0; i < b.length; i++) { y += a * (b[i] - y); b[i] = y; }
  return b;
}
function highpass(b, hz) {
  const a = 1 - Math.exp(-2 * Math.PI * hz / SR); let y = 0, out = new Float32Array(b.length);
  for (let i = 0; i < b.length; i++) { y += a * (b[i] - y); out[i] = b[i] - y; }
  return out;
}
function bandpass(b, lo, hi) { return highpass(lowpass(b, hi), lo); }
function noise(sec) { const b = buf(sec); for (let i = 0; i < b.length; i++) b[i] = rnd() * 2 - 1; return b; }
function env(b, attack, decay, curve = 1) {
  for (let i = 0; i < b.length; i++) {
    const t = i / SR;
    const a = t < attack ? t / attack : 1;
    b[i] *= a * Math.exp(-Math.max(0, t - attack) / decay) ** curve;
  }
  return b;
}
function tone(freq, sec, partials = [[1, 1]], detune = 0) {
  const b = buf(sec);
  for (let i = 0; i < b.length; i++) {
    const t = i / SR; let v = 0;
    for (const [mul, amp] of partials) v += amp * Math.sin(2 * Math.PI * freq * mul * (1 + detune) * t);
    b[i] = v;
  }
  return b;
}
function wav(name, b) {
  const n = b.length, bytes = 44 + n * 2, out = Buffer.alloc(bytes);
  out.write("RIFF", 0); out.writeUInt32LE(bytes - 8, 4); out.write("WAVE", 8); out.write("fmt ", 12);
  out.writeUInt32LE(16, 16); out.writeUInt16LE(1, 20); out.writeUInt16LE(1, 22); out.writeUInt32LE(SR, 24);
  out.writeUInt32LE(SR * 2, 28); out.writeUInt16LE(2, 32); out.writeUInt16LE(16, 34); out.write("data", 36); out.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i++) out.writeInt16LE(Math.round(clamp(b[i]) * 32767), 44 + i * 2);
  writeFileSync(new URL(name, OUT), out);
  console.log("wrote", name, (n / SR).toFixed(2) + "s");
}

// ---------- 1. soft hum / pad (16 s seamless loop) ----------
// Two detuned low drones (A1 + E2) with a slow breathing LFO and a faint airy top layer.
const LEN = 16;
const pad = buf(LEN);
const voices = [[55, 0], [55, 0.004], [82.4, -0.003], [110, 0.002], [164.8, 0.0015]];
for (const [f, det] of voices) {
  const v = buf(LEN);
  for (let i = 0; i < v.length; i++) {
    const t = i / SR;
    v[i] = Math.sin(2 * Math.PI * f * (1 + det) * t) + 0.25 * Math.sin(2 * Math.PI * f * 2 * (1 + det) * t + 0.3);
  }
  add(pad, v, 0, f < 100 ? 0.35 : 0.12);
}
// airy layer: filtered noise, very quiet
add(pad, bandpass(noise(LEN), 600, 1800), 0, 0.03);
// breathing: a slow sinusoidal LFO with an integer number of cycles so the loop point is seamless
for (let i = 0; i < pad.length; i++) pad[i] *= 0.75 + 0.25 * Math.sin(2 * Math.PI * 4 * i / pad.length - Math.PI / 2);
lowpass(pad, 900);
// crossfade the tail into the head so loop restarts are click-free
const XF = Math.round(0.4 * SR);
for (let i = 0; i < XF; i++) {
  const a = i / XF;
  const head = pad[i], tail = pad[pad.length - XF + i];
  pad[i] = head * a + tail * (1 - a);
}
wav("pad.wav", normalize(pad, 0.5));

// ---------- 2. electric tick (grid line lighting up) ----------
const tick = buf(0.3);
add(tick, env(bandpass(noise(0.05), 2500, 9000), 0.0005, 0.012), 0, 0.8);
add(tick, env(tone(2400, 0.12, [[1, 1], [1.5, 0.3]]), 0.001, 0.025), 0, 0.5);
add(tick, env(tone(5200, 0.06), 0.0005, 0.01), 0.004, 0.3);
wav("tick.wav", normalize(tick, 0.6));

// ---------- 3. whoosh (camera push-in / cut, 0.9 s) ----------
const whoosh = buf(1.0);
const w = noise(1.0);
// sweep the band upward with a sin^2 amplitude window
const out = new Float32Array(w.length);
let y1 = 0, y2 = 0;
for (let i = 0; i < w.length; i++) {
  const x = i / w.length;
  const hz = 300 + 2600 * x * x;
  const a = 1 - Math.exp(-2 * Math.PI * hz / SR);
  y1 += a * (w[i] - y1); y2 += a * (y1 - y2);
  out[i] = (y1 - y2) * Math.sin(Math.PI * Math.min(1, x * 1.15)) ** 2;
}
add(whoosh, out, 0, 1);
add(whoosh, env(tone(90, 0.5), 0.05, 0.15), 0.35, 0.5); // low thump at the landing
wav("whoosh.wav", normalize(whoosh, 0.55));

// ---------- 4. zap / glitch burst (ghost crosshairs, 0.7 s) ----------
const zap = buf(0.8);
for (let k = 0; k < 14; k++) {
  const t0 = k * 0.045 + rnd() * 0.01;
  const f = 900 + rnd() * 2400;
  add(zap, env(tone(f, 0.08, [[1, 1], [2.01, 0.4]]), 0.001, 0.015), t0, 0.5 + rnd() * 0.5);
  add(zap, env(bandpass(noise(0.03), 1500, 7000), 0.0005, 0.008), t0, 0.5);
}
wav("zap.wav", normalize(zap, 0.5));

// ---------- 5. paw thud (soft, 0.5 s) ----------
const paw = buf(0.5);
add(paw, env(tone(85, 0.3, [[1, 1], [2, 0.2]]), 0.003, 0.07), 0, 1);
add(paw, env(lowpass(noise(0.12), 600), 0.002, 0.03), 0, 0.5);
wav("paw.wav", normalize(paw, 0.6));
