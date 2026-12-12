// Sounds for reel 08 (blueprint math): node tools/sfx-08-blueprint-math.mjs
// Output: public/audio/08-blueprint-math/{clack,buzz,buzz-short,room}.wav at 44.1 kHz mono. Synthesized, no samples.
import { writeFileSync, mkdirSync } from "node:fs";
const SR = 44100;
const OUT = new URL("../public/audio/08-blueprint-math/", import.meta.url);
mkdirSync(OUT, { recursive: true });

let seed = 8080;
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

// 1. clack: wooden block tap (short, dry)
const clack = buf(0.14);
add(clack, env(bandpass(noise(0.03), 1200, 6000), 0.0005, 0.006), 0, 1);
add(clack, env(tone(620, 0.08, [[1, 1], [2.4, 0.4]]), 0.0005, 0.02), 0, 0.7);
add(clack, env(tone(190, 0.08), 0.001, 0.025), 0, 0.5);
wav("clack.wav", normalize(clack, 0.8));

// 2. buzz: fast collisions blurring into a rising buzz; long (1.5 s) and short (0.6 s) runs,
//    both fading to silence so they can play out in full without a hard cut
function makeBuzz(len) {
  const b = buf(len);
  for (let i = 0; i < b.length; i++) {
    const t = i / SR, x = t / len;
    const f = 18 + 160 * x * x; // impulse rate rises
    const ph = (f * t) % 1;
    const pulse = ph < 0.08 ? 1 - ph / 0.08 : 0;
    b[i] = pulse * (0.6 + 0.4 * Math.sin(2 * Math.PI * (520 + 900 * x) * t)) * Math.sin(Math.PI * x) ** 0.5;
  }
  lowpass(b, 4500);
  return normalize(b, 0.5);
}
wav("buzz.wav", makeBuzz(1.5));
wav("buzz-short.wav", makeBuzz(0.6));

// 3. room: soft blueprint-room tone, 16 s loop (low hum, slow pulse, faint pencil hiss)
const room = buf(16);
const n2f = (m) => 440 * 2 ** ((m - 69) / 12);
for (const m of [38, 45, 50, 57]) { // D A D A drone
  const t = tone(n2f(m), 16, [[1, 1], [2, 0.25], [3, 0.08]]);
  for (let i = 0; i < t.length; i++) t[i] *= 0.7 + 0.3 * Math.sin(2 * Math.PI * (0.11 + m * 0.001) * i / SR);
  add(room, t, 0, m < 45 ? 0.25 : 0.12);
}
lowpass(room, 900);
add(room, lowpass(noise(16), 1400), 0, 0.02);
for (let i = 0; i < room.length; i++) { const e = Math.min(1, i / (SR * 0.5), (room.length - i) / (SR * 0.5)); room[i] *= e; }
wav("room.wav", normalize(room, 0.5));
