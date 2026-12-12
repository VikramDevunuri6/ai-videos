// Wind ambience loop for reel 04 (synthesized, no samples). Output: public/audio/04-doodles-on-photos/wind.wav
import { writeFileSync, mkdirSync } from "node:fs";
const SR = 44100;
const OUT = new URL("../public/audio/04-doodles-on-photos/", import.meta.url);
mkdirSync(OUT, { recursive: true });
let seed = 424242;
const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
const clamp = (x) => Math.max(-1, Math.min(1, x));
function lowpass(b, hz) { const a = 1 - Math.exp(-2 * Math.PI * hz / SR); let y = 0; for (let i = 0; i < b.length; i++) { y += a * (b[i] - y); b[i] = y; } return b; }
function highpass(b, hz) { const a = 1 - Math.exp(-2 * Math.PI * hz / SR); let y = 0; const out = new Float32Array(b.length); for (let i = 0; i < b.length; i++) { y += a * (b[i] - y); out[i] = b[i] - y; } return out; }
function wav(name, b) {
  const n = b.length, bytes = 44 + n * 2, out = Buffer.alloc(bytes);
  out.write("RIFF", 0); out.writeUInt32LE(bytes - 8, 4); out.write("WAVE", 8); out.write("fmt ", 12);
  out.writeUInt32LE(16, 16); out.writeUInt16LE(1, 20); out.writeUInt16LE(1, 22); out.writeUInt32LE(SR, 24);
  out.writeUInt32LE(SR * 2, 28); out.writeUInt16LE(2, 32); out.writeUInt16LE(16, 34); out.write("data", 36); out.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i++) out.writeInt16LE(Math.round(clamp(b[i]) * 32767), 44 + i * 2);
  writeFileSync(new URL(name, OUT), out); console.log("wrote", name, (n / SR).toFixed(2) + "s");
}
// 12 s of filtered noise with slow gusts; crossfaded ends so it loops cleanly.
const SEC = 12, N = SEC * SR;
let b = new Float32Array(N);
for (let i = 0; i < N; i++) b[i] = rnd() * 2 - 1;
b = highpass(lowpass(b, 900), 120);
for (let i = 0; i < N; i++) {
  const t = i / SR;
  const gust = 0.55 + 0.45 * Math.sin(2 * Math.PI * t / 5.3) * Math.sin(2 * Math.PI * t / 2.1 + 1);
  b[i] *= gust;
}
const X = SR * 0.6;
for (let i = 0; i < X; i++) { const f = i / X; b[i] = b[i] * f + b[N - X + i] * (1 - f); }
const out = b.subarray(0, N - X);
let m = 0; for (const v of out) m = Math.max(m, Math.abs(v)); for (let i = 0; i < out.length; i++) out[i] = out[i] / m * 0.5;
wav("wind.wav", out);
