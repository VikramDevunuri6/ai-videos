// Synthesized SFX for FLAT 4B · E01 "Whose milk". No samples, no downloads.
// Output: public/audio/e01-flat4b-milk/{creak,thunk,gulp,jingle}.wav at 44.1 kHz mono.
import { writeFileSync, mkdirSync } from "node:fs";
const SR = 44100;
const OUT = new URL("../public/audio/e01-flat4b-milk/", import.meta.url);
mkdirSync(OUT, { recursive: true });

// ---------- helpers (same as tools/make-audio.mjs) ----------
let seed = 4242;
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

// ---------- 1. creak: door hinge — a slow, wobbling, slightly rising squeal with a latch click ----------
const creak = buf(1.1);
{
  const sq = buf(0.8); let ph = 0;
  for (let i = 0; i < sq.length; i++) {
    const t = i / SR, x = t / 0.8;
    const f = 520 + 260 * x + Math.sin(t * 38) * 40 + Math.sin(t * 9) * 25; // wobbling pitch
    ph += 2 * Math.PI * f / SR;
    const sawish = Math.sin(ph) + 0.45 * Math.sin(2 * ph) + 0.25 * Math.sin(3 * ph);
    sq[i] = sawish * Math.sin(Math.PI * x) ** 0.7 * (0.7 + 0.3 * Math.sin(t * 60)); // stutter
  }
  add(creak, lowpass(sq, 2600), 0.05, 0.8);
  add(creak, env(bandpass(noise(0.6), 300, 1800), 0.01, 0.2), 0.05, 0.12);
  add(creak, env(bandpass(noise(0.03), 1500, 6000), 0.0005, 0.01), 0.0, 0.5); // latch click
}
wav("creak.wav", normalize(creak, 0.6));

// ---------- 2. thunk: a small fridge door closing — soft low knock + rubber seal ----------
const thunk = buf(0.5);
add(thunk, env(tone(110, 0.3, [[1, 1], [1.9, 0.5], [2.8, 0.2]]), 0.002, 0.06), 0.0, 1);
add(thunk, env(sweep(240, 90, 0.08), 0.001, 0.03), 0.0, 0.6);
add(thunk, env(bandpass(noise(0.08), 300, 2200), 0.001, 0.02), 0.0, 0.5);
add(thunk, env(bandpass(noise(0.12), 150, 600), 0.01, 0.05), 0.02, 0.3); // seal puff
wav("thunk.wav", normalize(thunk, 0.7));

// ---------- 3. gulp: three cartoon swallows, each a falling blip + a wet click ----------
const gulp = buf(1.3);
[0.0, 0.32, 0.66].forEach((t0, i) => {
  add(gulp, env(sweep(420 - i * 30, 160, 0.16), 0.004, 0.07), t0, 0.9);
  add(gulp, env(sweep(900, 300, 0.05), 0.001, 0.02), t0 + 0.08, 0.5);
  add(gulp, env(bandpass(noise(0.04), 800, 3000), 0.001, 0.01), t0 + 0.1, 0.35);
});
add(gulp, env(sweep(300, 700, 0.18), 0.01, 0.08), 1.0, 0.5); // satisfied "ahh" blip
wav("gulp.wav", normalize(gulp, 0.6));

// ---------- 4. jingle: a bunch of keys — metallic ticks at random high pitches ----------
const jingle = buf(1.0);
for (let t = 0; t < 0.8; t += 0.03 + rnd() * 0.05) {
  const f = 2400 + rnd() * 3200;
  add(jingle, env(tone(f, 0.12, [[1, 1], [1.41, 0.5], [2.23, 0.3]]), 0.0005, 0.03), t, 0.35 + rnd() * 0.4);
  add(jingle, env(bandpass(noise(0.02), 3000, 10000), 0.0005, 0.005), t, 0.2);
}
wav("jingle.wav", normalize(jingle, 0.55));
