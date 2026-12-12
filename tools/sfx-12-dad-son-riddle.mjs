// Synthesized SFX for reel 12 (dad / son riddle). No samples, no downloads.
// Output: public/audio/12-dad-son-riddle/{pop,clunk}.wav at 44.1 kHz mono.
import { writeFileSync, mkdirSync } from "node:fs";
const SR = 44100;
const OUT = new URL("../public/audio/12-dad-son-riddle/", import.meta.url);
mkdirSync(OUT, { recursive: true });

// ---------- helpers (same as tools/make-audio.mjs) ----------
let seed = 121212;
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
function sweep(f0, f1, sec) {
  const b = buf(sec); let ph = 0;
  for (let i = 0; i < b.length; i++) { const t = i / sec / SR; ph += 2 * Math.PI * (f0 + (f1 - f0) * t) / SR; b[i] = Math.sin(ph); }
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

// ---------- 1. pop: soft thought-bubble appear (muted rising blip, low-passed) ----------
const pop = buf(0.3);
add(pop, env(sweep(260, 620, 0.08), 0.004, 0.045), 0.0, 1);
add(pop, env(bandpass(noise(0.02), 900, 3500), 0.001, 0.006), 0.0, 0.18);
lowpass(pop, 2400);
wav("pop.wav", normalize(pop, 0.45));

// ---------- 2. clunk: a small wooden table stopping on the floor ----------
const clunk = buf(0.7);
// body: low wood knock with a couple of inharmonic partials
add(clunk, env(tone(118, 0.35, [[1, 1], [1.9, 0.45], [2.8, 0.2], [4.1, 0.08]]), 0.001, 0.07), 0.0, 1);
// the slap of the legs
add(clunk, env(bandpass(noise(0.06), 350, 2200), 0.001, 0.014), 0.0, 0.7);
// a second, lighter tap as the far legs settle
add(clunk, env(tone(140, 0.2, [[1, 1], [2.1, 0.3]]), 0.001, 0.045), 0.085, 0.45);
add(clunk, env(bandpass(noise(0.04), 500, 2500), 0.001, 0.01), 0.085, 0.3);
lowpass(clunk, 3200);
wav("clunk.wav", normalize(clunk, 0.75));
