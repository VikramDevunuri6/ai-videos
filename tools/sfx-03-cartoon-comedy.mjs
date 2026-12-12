// Synthesized SFX for reel 03 (cartoon comedy). No samples, no downloads.
// Output: public/audio/03-cartoon-comedy/{drawer,crack,pop,sparkle,whoosh}.wav at 44.1 kHz mono.
import { writeFileSync, mkdirSync } from "node:fs";
const SR = 44100;
const OUT = new URL("../public/audio/03-cartoon-comedy/", import.meta.url);
mkdirSync(OUT, { recursive: true });

// ---------- helpers (same as tools/make-audio.mjs) ----------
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

// ---------- 1. drawer: wooden slide (0.45 s of rising filtered noise) + end thunk ----------
const drawer = buf(0.9);
const slide = bandpass(noise(0.5), 250, 1600);
for (let i = 0; i < slide.length; i++) { const x = i / slide.length; slide[i] *= Math.sin(Math.PI * x) ** 0.6 * (0.5 + 0.5 * x); }
add(drawer, slide, 0.0, 0.6);
// rattle of stuff inside the drawer
for (let t = 0.05; t < 0.45; t += 0.06 + rnd() * 0.05) add(drawer, env(bandpass(noise(0.03), 1500, 5000), 0.001, 0.008), t, 0.25 + rnd() * 0.2);
// thunk at the end
add(drawer, env(tone(95, 0.25, [[1, 1], [2.1, 0.4], [3.3, 0.15]]), 0.002, 0.05), 0.48, 1);
add(drawer, env(bandpass(noise(0.05), 400, 2500), 0.001, 0.012), 0.48, 0.6);
wav("drawer.wav", normalize(drawer, 0.7));

// ---------- 2. crack: glass snap, then a cascade of tiny splinters ----------
const crack = buf(1.1);
add(crack, env(bandpass(noise(0.04), 2500, 11000), 0.0005, 0.006), 0.0, 1);
add(crack, env(tone(4200, 0.05, [[1, 1], [1.5, 0.5]]), 0.0005, 0.01), 0.0, 0.5);
for (let t = 0.03; t < 0.55; t += 0.025 + rnd() * 0.05) {
  add(crack, env(bandpass(noise(0.02), 3000 + rnd() * 5000, 12000), 0.0005, 0.004), t, (0.9 - t) * 0.8);
  add(crack, env(tone(2500 + rnd() * 3500, 0.03), 0.0005, 0.006), t, 0.3 * (1 - t));
}
wav("crack.wav", normalize(crack, 0.75));

// ---------- 3. pop: cartoon "!" appear (short pitched blip) ----------
const pop = buf(0.35);
add(pop, env(sweep(300, 900, 0.09), 0.002, 0.04), 0.0, 1);
add(pop, env(bandpass(noise(0.02), 1500, 6000), 0.0005, 0.005), 0.0, 0.3);
wav("pop.wav", normalize(pop, 0.6));

// ---------- 4. sparkle: three rising glassy notes ----------
const sparkle = buf(1.2);
[1568, 1976, 2637].forEach((f, i) => add(sparkle, env(tone(f, 0.8, [[1, 1], [2, 0.25], [3.01, 0.08]]), 0.002, 0.25), i * 0.09, 0.8 - i * 0.15));
add(sparkle, env(bandpass(noise(0.4), 6000, 14000), 0.01, 0.12), 0.0, 0.12);
wav("sparkle.wav", normalize(sparkle, 0.5));

// ---------- 5. whoosh: head whip for the sneeze / fall ----------
const whoosh = buf(0.5);
const w = bandpass(noise(0.45), 500, 4000);
for (let i = 0; i < w.length; i++) { const x = i / w.length; w[i] *= Math.sin(Math.PI * x) ** 1.5; }
add(whoosh, w, 0, 1);
wav("whoosh.wav", normalize(whoosh, 0.55));
