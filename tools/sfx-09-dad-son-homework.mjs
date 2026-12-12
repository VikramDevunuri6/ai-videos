// Synthesized SFX for reel 09 (dad / son / homework). No samples, no downloads.
// Output: public/audio/09-dad-son-homework/{page,scribble,tick}.wav at 44.1 kHz mono.
import { writeFileSync, mkdirSync } from "node:fs";
const SR = 44100;
const OUT = new URL("../public/audio/09-dad-son-homework/", import.meta.url);
mkdirSync(OUT, { recursive: true });

// ---------- helpers (same as tools/make-audio.mjs) ----------
let seed = 90909;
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

// ---------- 1. page: one soft newspaper page turn (0.7 s) ----------
// a slow rustle that swells and settles, plus a light crisp flick near the end
const page = buf(0.8);
const rustle = bandpass(noise(0.6), 700, 3800);
for (let i = 0; i < rustle.length; i++) { const x = i / rustle.length; rustle[i] *= Math.sin(Math.PI * x) ** 1.4 * (0.6 + 0.4 * Math.sin(2 * Math.PI * 9 * x)); }
add(page, rustle, 0.0, 0.7);
add(page, env(bandpass(noise(0.08), 1500, 6000), 0.002, 0.02), 0.42, 0.5);
add(page, env(bandpass(noise(0.12), 500, 2500), 0.004, 0.04), 0.5, 0.35);
wav("page.wav", normalize(page, 0.45));

// ---------- 2. scribble: pencil writing on paper (1.0 s), seven little strokes ----------
const scribble = buf(1.1);
for (let i = 0; i < 7; i++) {
  const t0 = i * 0.1 + rnd() * 0.02;
  const stroke = bandpass(noise(0.07 + rnd() * 0.03), 1200 + rnd() * 800, 5500);
  for (let k = 0; k < stroke.length; k++) { const x = k / stroke.length; stroke[k] *= Math.sin(Math.PI * x) ** 0.8; }
  add(scribble, stroke, t0, 0.5 + rnd() * 0.4);
  // tiny graphite tap at the start of each stroke
  add(scribble, env(bandpass(noise(0.012), 2500, 8000), 0.0005, 0.003), t0, 0.35);
}
wav("scribble.wav", normalize(scribble, 0.4));

// ---------- 3. tick: one wall-clock tick (0.12 s) ----------
const tick = buf(0.15);
add(tick, env(bandpass(noise(0.015), 2000, 7000), 0.0005, 0.003), 0.0, 0.8);
add(tick, env(tone(1900, 0.03, [[1, 1], [2.3, 0.3]]), 0.0005, 0.006), 0.0, 0.5);
add(tick, env(tone(420, 0.05), 0.001, 0.012), 0.0, 0.35);
wav("tick.wav", normalize(tick, 0.5));
