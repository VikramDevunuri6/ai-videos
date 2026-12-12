// Sounds for reel 06 (low-poly city), synthesized from scratch: node tools/sfx-06-lowpoly-city.mjs
// Output: public/audio/06-lowpoly-city/{whoosh,doorbell,servo}.wav at 44.1 kHz mono.
import { writeFileSync, mkdirSync } from "node:fs";
const SR = 44100;
const OUT = new URL("../public/audio/06-lowpoly-city/", import.meta.url);
mkdirSync(OUT, { recursive: true });

let seed = 90210;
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
  const a = 1 - Math.exp(-2 * Math.PI * hz / SR); let y = 0; const out = new Float32Array(b.length);
  for (let i = 0; i < b.length; i++) { y += a * (b[i] - y); out[i] = b[i] - y; }
  return out;
}
function noise(sec) { const b = buf(sec); for (let i = 0; i < b.length; i++) b[i] = rnd() * 2 - 1; return b; }
function env(b, attack, decay) {
  for (let i = 0; i < b.length; i++) {
    const t = i / SR;
    b[i] *= (t < attack ? t / attack : 1) * Math.exp(-Math.max(0, t - attack) / decay);
  }
  return b;
}
function tone(freq, sec, partials = [[1, 1]]) {
  const b = buf(sec);
  for (let i = 0; i < b.length; i++) {
    const t = i / SR; let v = 0;
    for (const [mul, amp] of partials) v += amp * Math.sin(2 * Math.PI * freq * mul * t);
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

// 1. soft whoosh for drone camera moves (0.9 s): band-swept noise, swell then fade
const whoosh = buf(0.9);
const wn = noise(0.9);
{
  // time-varying one-pole lowpass: sweeps 300 Hz -> 2400 Hz -> 500 Hz
  let y = 0;
  for (let i = 0; i < wn.length; i++) {
    const x = i / wn.length;
    const hz = 300 + 2100 * Math.sin(Math.PI * x) ** 1.5;
    const a = 1 - Math.exp(-2 * Math.PI * hz / SR);
    y += a * (wn[i] - y);
    wn[i] = y * Math.sin(Math.PI * x) ** 1.8;
  }
}
add(whoosh, highpass(wn, 120), 0, 1);
wav("whoosh.wav", normalize(whoosh, 0.45));

// 2. doorbell: ding-dong (two chime tones a major third apart)
const bell = buf(2.2);
const CH = [[1, 1], [2.0, 0.4], [3.01, 0.18], [4.2, 0.06]];
add(bell, env(tone(659.25, 2.0, CH), 0.004, 0.55), 0.0, 1);   // E5
add(bell, env(tone(523.25, 1.8, CH), 0.004, 0.65), 0.42, 0.9); // C5
wav("doorbell.wav", normalize(bell, 0.6));

// 3. robot servo (0.5 s): buzzy sweep with a click at the end
const servo = buf(0.55);
for (let i = 0; i < servo.length; i++) {
  const t = i / SR; const x = t / 0.5;
  const f = 180 + 140 * x;
  servo[i] = (Math.sin(2 * Math.PI * f * t) > 0 ? 1 : -1) * 0.3 + Math.sin(2 * Math.PI * f * 2 * t) * 0.2;
}
lowpass(servo, 1400);
for (let i = 0; i < servo.length; i++) { const x = i / servo.length; servo[i] *= Math.min(1, x * 12) * (x < 0.9 ? 1 : (1 - x) * 10); }
add(servo, env(highpass(noise(0.03), 1500), 0.001, 0.006), 0.46, 0.8);
wav("servo.wav", normalize(servo, 0.35));
