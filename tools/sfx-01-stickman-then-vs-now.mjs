// Synthesized SFX for reel 01 (rooster crow, phone buzz, alarm beeps, candle blow).
// Helpers copied from tools/make-audio.mjs. Output: public/audio/01-stickman-then-vs-now/*.wav
import { writeFileSync, mkdirSync } from "node:fs";
const SR = 44100;
const OUT = new URL("../public/audio/01-stickman-then-vs-now/", import.meta.url);
mkdirSync(OUT, { recursive: true });
let seed = 424242;
const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
const buf = (sec) => new Float32Array(Math.round(sec * SR));
const clamp = (x) => Math.max(-1, Math.min(1, x));
function add(dst, src, atSec, gain = 1) { const o = Math.round(atSec * SR); for (let i = 0; i < src.length && o + i < dst.length; i++) dst[o + i] += src[i] * gain; }
function normalize(b, peak = 0.8) { let m = 0; for (const v of b) m = Math.max(m, Math.abs(v)); if (m > 0) for (let i = 0; i < b.length; i++) b[i] = (b[i] / m) * peak; return b; }
function lowpass(b, hz) { const a = 1 - Math.exp(-2 * Math.PI * hz / SR); let y = 0; for (let i = 0; i < b.length; i++) { y += a * (b[i] - y); b[i] = y; } return b; }
function highpass(b, hz) { const a = 1 - Math.exp(-2 * Math.PI * hz / SR); let y = 0, out = new Float32Array(b.length); for (let i = 0; i < b.length; i++) { y += a * (b[i] - y); out[i] = b[i] - y; } return out; }
function bandpass(b, lo, hi) { return highpass(lowpass(b, hi), lo); }
function noise(sec) { const b = buf(sec); for (let i = 0; i < b.length; i++) b[i] = rnd() * 2 - 1; return b; }
function env(b, attack, decay) { for (let i = 0; i < b.length; i++) { const t = i / SR; const a = t < attack ? t / attack : 1; b[i] *= a * Math.exp(-Math.max(0, t - attack) / decay); } return b; }
function wav(name, b) {
  const n = b.length, bytes = 44 + n * 2, out = Buffer.alloc(bytes);
  out.write("RIFF", 0); out.writeUInt32LE(bytes - 8, 4); out.write("WAVE", 8); out.write("fmt ", 12);
  out.writeUInt32LE(16, 16); out.writeUInt16LE(1, 20); out.writeUInt16LE(1, 22); out.writeUInt32LE(SR, 24);
  out.writeUInt32LE(SR * 2, 28); out.writeUInt16LE(2, 32); out.writeUInt16LE(16, 34); out.write("data", 36); out.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i++) out.writeInt16LE(Math.round(clamp(b[i]) * 32767), 44 + i * 2);
  writeFileSync(new URL(name, OUT), out); console.log("wrote", name, (n / SR).toFixed(2) + "s");
}
// buzzy "voice" syllable: frequency glides f0->f1 over sec with harmonics + vibrato, shaped by a sine window
function syllable(f0, f1, sec, vib = 0.03) {
  const b = buf(sec); let ph = 0;
  for (let i = 0; i < b.length; i++) {
    const t = i / SR, x = t / sec;
    const f = (f0 + (f1 - f0) * x) * (1 + vib * Math.sin(2 * Math.PI * 38 * t));
    ph += 2 * Math.PI * f / SR;
    let v = 0; for (let h = 1; h <= 7; h++) v += Math.sin(ph * h) / h;
    b[i] = v * Math.sin(Math.PI * x) ** 0.6;
  }
  return bandpass(b, 500, 3000);
}
// ---------- rooster crow (cock-a-doo-dle-dooooo) ----------
const rooster = buf(1.9);
add(rooster, syllable(620, 760, 0.17), 0.00, 1);
add(rooster, syllable(700, 900, 0.17), 0.19, 1);
add(rooster, syllable(820, 1150, 0.28), 0.38, 1);
add(rooster, syllable(1100, 1250, 0.55, 0.05), 0.68, 1);
add(rooster, syllable(1150, 650, 0.55, 0.04), 1.22, 0.9);
wav("rooster.wav", normalize(rooster, 0.5));
// ---------- phone buzz (two short vibrations) ----------
const buzz = buf(0.7);
for (let r = 0; r < 2; r++) {
  const v = buf(0.18);
  for (let i = 0; i < v.length; i++) { const t = i / SR; v[i] = Math.sign(Math.sin(2 * Math.PI * 165 * t)) * (0.6 + 0.4 * Math.sin(2 * Math.PI * 55 * t)); }
  lowpass(v, 1800); env(v, 0.01, 0.4);
  add(buzz, v, r * 0.28, 1);
  add(buzz, env(bandpass(noise(0.18), 200, 900), 0.005, 0.1), r * 0.28, 0.4);
}
wav("buzz.wav", normalize(buzz, 0.5));
// ---------- alarm (three sharp beeps) ----------
const alarm = buf(0.9);
for (let r = 0; r < 3; r++) {
  const bp = buf(0.12);
  for (let i = 0; i < bp.length; i++) { const t = i / SR; bp[i] = Math.sin(2 * Math.PI * 1480 * t) + 0.12 * Math.sin(2 * Math.PI * 2960 * t); }
  env(bp, 0.012, 0.2); add(alarm, bp, r * 0.2, 1);
}
wav("alarm.wav", normalize(alarm, 0.4));
// ---------- candle blow (soft breath) ----------
const blow = lowpass(noise(0.55), 900);
for (let i = 0; i < blow.length; i++) { const x = i / blow.length; blow[i] *= Math.sin(Math.PI * x) ** 1.5; }
wav("blow.wav", normalize(blow, 0.35));
