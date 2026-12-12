// Synthesized SFX for reel 07 (system design). Output: public/audio/07-system-design/*.wav
// Helpers copied from tools/make-audio.mjs.
import { writeFileSync, mkdirSync } from "node:fs";
const SR = 44100;
const OUT = new URL("../public/audio/07-system-design/", import.meta.url);
mkdirSync(OUT, { recursive: true });
let seed = 424242;
const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
const buf = (sec) => new Float32Array(Math.round(sec * SR));
const clamp = (x) => Math.max(-1, Math.min(1, x));
function add(dst, src, atSec, gain = 1) { const o = Math.round(atSec * SR); for (let i = 0; i < src.length && o + i < dst.length; i++) dst[o + i] += src[i] * gain; }
function normalize(b, peak = 0.8) { let m = 0; for (const v of b) m = Math.max(m, Math.abs(v)); if (m > 0) for (let i = 0; i < b.length; i++) b[i] = (b[i] / m) * peak; return b; }
function lowpass(b, hz) { const a = 1 - Math.exp(-2 * Math.PI * hz / SR); let y = 0; for (let i = 0; i < b.length; i++) { y += a * (b[i] - y); b[i] = y; } return b; }
function env(b, attack, decay, curve = 1) { for (let i = 0; i < b.length; i++) { const t = i / SR; const a = t < attack ? t / attack : 1; b[i] *= a * Math.exp(-Math.max(0, t - attack) / decay) ** curve; } return b; }
function tone(freq, sec, partials = [[1, 1]], detune = 0) { const b = buf(sec); for (let i = 0; i < b.length; i++) { const t = i / SR; let v = 0; for (const [mul, amp] of partials) v += amp * Math.sin(2 * Math.PI * freq * mul * (1 + detune) * t); b[i] = v; } return b; }
function wav(name, b) {
  const n = b.length, bytes = 44 + n * 2, out = Buffer.alloc(bytes);
  out.write("RIFF", 0); out.writeUInt32LE(bytes - 8, 4); out.write("WAVE", 8); out.write("fmt ", 12);
  out.writeUInt32LE(16, 16); out.writeUInt16LE(1, 20); out.writeUInt16LE(1, 22); out.writeUInt32LE(SR, 24);
  out.writeUInt32LE(SR * 2, 28); out.writeUInt16LE(2, 32); out.writeUInt16LE(16, 34); out.write("data", 36); out.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i++) out.writeInt16LE(Math.round(clamp(b[i]) * 32767), 44 + i * 2);
  writeFileSync(new URL(name, OUT), out); console.log("wrote", name, (n / SR).toFixed(2) + "s");
}

// blip: a data packet arriving. Quick upward chirp, sine, 90 ms.
{
  const b = buf(0.14);
  for (let i = 0; i < b.length; i++) { const t = i / SR; const f = 900 + 1400 * Math.min(1, t / 0.05); b[i] = Math.sin(2 * Math.PI * f * t) * 0.8 + Math.sin(2 * Math.PI * f * 2 * t) * 0.15; }
  env(b, 0.004, 0.035);
  wav("blip.wav", normalize(b, 0.7));
}
// tick: ETA re-promise flip. Woodblock-ish click.
{
  const b = buf(0.12);
  const click = env(tone(1800, 0.12, [[1, 1], [2.7, 0.4]]), 0.001, 0.012);
  add(b, click, 0, 1);
  const body = env(tone(620, 0.12, [[1, 1]]), 0.001, 0.03);
  add(b, body, 0, 0.6);
  wav("tick.wav", normalize(b, 0.6));
}
// whoosh-poof: the stopwatch guy disappears. Filtered noise sweep.
{
  const b = buf(0.5);
  for (let i = 0; i < b.length; i++) b[i] = rnd() * 2 - 1;
  lowpass(b, 1400); env(b, 0.06, 0.12);
  wav("poof.wav", normalize(b, 0.55));
}
// pulse bed: subtle synth pulse, 8 s loop at 120 bpm, A minor drone + eighth-note pluck.
{
  const sec = 8; const b = buf(sec);
  const n2f = (m) => 440 * 2 ** ((m - 69) / 12);
  // drone
  for (const m of [45, 52, 57]) add(b, lowpass(tone(n2f(m), sec, [[1, 1], [2, 0.2], [3, 0.08]], (rnd() - 0.5) * 0.003), 600), 0, 0.18);
  // pulse
  const seq = [57, 57, 60, 57, 64, 57, 60, 62];
  for (let k = 0; k < 32; k++) {
    const m = seq[k % seq.length] + (Math.floor(k / 16) % 2 ? 0 : 0);
    const p = env(lowpass(tone(n2f(m), 0.3, [[1, 1], [2, 0.5], [3, 0.25], [4, 0.1]]), 1800), 0.003, 0.09);
    add(b, p, k * 0.25, k % 2 === 0 ? 0.42 : 0.26);
  }
  // soft noise hat every beat
  for (let k = 0; k < 16; k++) { const h = buf(0.06); for (let i = 0; i < h.length; i++) h[i] = rnd() * 2 - 1; env(h, 0.002, 0.012); add(b, h, k * 0.5 + 0.25, 0.08); }
  wav("pulse-bed.wav", normalize(b, 0.6));
}
