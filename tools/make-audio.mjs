// Generates every sound for reel 01 from scratch (no samples, no downloads).
// Output: public/audio/*.wav at 44.1 kHz mono.
import { writeFileSync, mkdirSync } from "node:fs";
const SR = 44100;
const OUT = new URL("../public/audio/", import.meta.url);
mkdirSync(OUT, { recursive: true });

// ---------- helpers ----------
let seed = 1234567;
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
// one-pole low-pass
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
function env(b, attack, decay, curve = 1) { // attack sec, exponential decay time constant sec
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

// ---------- 1. lo-fi bed (15 s) ----------
// Am7 - Fmaj7 - Cmaj7 - G6, 3.75 s each. Electric-piano-ish partials, warm low-pass, vinyl crackle.
const EP = [[1, 1], [2, 0.35], [3, 0.12], [4, 0.05]];
const n2f = (midi) => 440 * 2 ** ((midi - 69) / 12);
const chords = [
  [57, 60, 64, 67], // A C E G  (Am7)
  [53, 57, 60, 64], // F A C E  (Fmaj7)
  [48, 52, 55, 59], // C E G B  (Cmaj7)
  [55, 59, 62, 64], // G B D E  (G6)
];
const bed = buf(15.5);
chords.forEach((ch, ci) => {
  const t0 = ci * 3.75;
  ch.forEach((m, k) => {
    const note = env(tone(n2f(m), 3.9, EP, (rnd() - 0.5) * 0.002), 0.03, 1.6);
    add(bed, note, t0 + k * 0.035, 0.22);
  });
  // sub bass root, one octave down
  add(bed, env(tone(n2f(ch[0] - 12), 3.7, [[1, 1], [2, 0.1]]), 0.02, 2.2), t0, 0.28);
  // soft arpeggio on the off-beats
  [1.25, 2.0, 2.75, 3.25].forEach((off, i) => {
    const m = ch[(i + 1) % ch.length] + 12;
    add(bed, env(tone(n2f(m), 1.4, EP), 0.01, 0.6), t0 + off, 0.09);
  });
});
lowpass(bed, 2600);
// tremolo + vinyl crackle + hiss
const crackle = buf(15.5);
for (let i = 0; i < crackle.length; i++) if (rnd() < 0.00035) crackle[i] = (rnd() * 2 - 1);
add(bed, lowpass(crackle, 4000), 0, 0.5);
add(bed, lowpass(noise(15.5), 900), 0, 0.012);
for (let i = 0; i < bed.length; i++) bed[i] *= 0.92 + 0.08 * Math.sin(2 * Math.PI * 4.2 * i / SR);
wav("bed.wav", normalize(bed, 0.7));

// ---------- 2. keyboard typing ----------
function keystroke() {
  const k = bandpass(noise(0.028), 1800, 7000); env(k, 0.001, 0.006);
  const thump = env(tone(140 + rnd() * 60, 0.03), 0.001, 0.008);
  add(k, thump, 0, 0.5);
  return k;
}
const slow = buf(5);
for (let t = 0.1; t < 4.6; t += 0.32 + rnd() * 0.45) add(slow, keystroke(), t, 0.6 + rnd() * 0.3);
wav("typing-slow.wav", normalize(slow, 0.5));
const fast = buf(3.2);
for (let t = 0.0; t < 3.0; t += 0.055 + rnd() * 0.05) add(fast, keystroke(), t, 0.5 + rnd() * 0.5);
wav("typing-fast.wav", normalize(fast, 0.7));

// ---------- 3. lamp click ----------
const click = buf(0.25);
add(click, env(bandpass(noise(0.02), 2500, 9000), 0.0005, 0.004), 0.0, 1);
add(click, env(tone(3200, 0.02), 0.0005, 0.003), 0.0, 0.4);
add(click, env(bandpass(noise(0.02), 1800, 7000), 0.0005, 0.005), 0.07, 0.7);
wav("lamp-click.wav", normalize(click, 0.8));

// ---------- 4. paper flutter (2.6 s) ----------
const paper = buf(2.8);
for (let t = 0.0; t < 2.4; t += 0.11 + rnd() * 0.08) {
  const w = bandpass(noise(0.22), 900 + rnd() * 800, 4500);
  for (let i = 0; i < w.length; i++) { const x = i / w.length; w[i] *= Math.sin(Math.PI * x) ** 2; }
  add(paper, w, t, 0.5 + rnd() * 0.5);
}
wav("paper.wav", normalize(paper, 0.5));

// ---------- 5. counter ding (47) ----------
const ding = buf(1.6);
add(ding, env(tone(1760, 1.6, [[1, 1], [2.76, 0.3], [5.4, 0.1]]), 0.002, 0.45), 0, 1);
wav("ding.wav", normalize(ding, 0.6));

// ---------- 6. footsteps (soft, 6 steps over 2 s) ----------
const steps = buf(2.4);
for (let i = 0; i < 6; i++) {
  const s = env(tone(70 + rnd() * 15, 0.09), 0.002, 0.03);
  add(s, env(bandpass(noise(0.05), 300, 1800), 0.001, 0.012), 0, 0.5);
  add(steps, s, 0.1 + i * 0.36, 0.8 + rnd() * 0.2);
}
wav("steps.wav", normalize(steps, 0.55));

// ---------- 7. slump sigh (descending soft tone) ----------
const sigh = buf(1.2);
for (let i = 0; i < sigh.length; i++) { const t = i / SR; sigh[i] = Math.sin(2 * Math.PI * (330 - 90 * t) * t); }
env(sigh, 0.15, 0.5); add(sigh, env(lowpass(noise(1.2), 1200), 0.2, 0.5), 0, 0.15);
wav("sigh.wav", normalize(sigh, 0.3));

// ---------- 8. headline hit (reverse swell into a soft thud) ----------
const hit = buf(1.8);
const swell = lowpass(noise(0.8), 1800); for (let i = 0; i < swell.length; i++) swell[i] *= (i / swell.length) ** 2.5;
add(hit, swell, 0, 0.35);
add(hit, env(tone(55, 1.0, [[1, 1], [2, 0.3]]), 0.003, 0.25), 0.8, 1);
add(hit, env(tone(110, 1.0), 0.003, 0.12), 0.8, 0.3);
wav("hit.wav", normalize(hit, 0.75));

// ---------- 9. sleepy snore loop (3.6 s) ----------
const snore = buf(3.6);
for (let r = 0; r < 2; r++) {
  const inh = buf(0.9); for (let i = 0; i < inh.length; i++) inh[i] = (rnd() * 2 - 1);
  lowpass(inh, 350); for (let i = 0; i < inh.length; i++) inh[i] *= Math.sin(Math.PI * i / inh.length) * (1 + 0.6 * Math.sin(2 * Math.PI * 24 * i / SR));
  add(snore, inh, r * 1.8, 1);
}
wav("snore.wav", normalize(snore, 0.25));
