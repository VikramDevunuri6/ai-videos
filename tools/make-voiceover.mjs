// Voiceover generator: node tools/make-voiceover.mjs <slug> [voice]
// Reads  src/reels/<slug>/script.json  -> [{ "id": "hook", "text": "...", "pauseAfter": 0.4 }]
// Writes public/audio/<slug>/vo.wav     (all lines joined, gaps between)
//        src/reels/<slug>/vo.json       ({ fps, lines: [{id,text,start,end,words:[{w,start,end}]}] })
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync, mkdirSync, rmSync, existsSync } from "node:fs";
import { join } from "node:path";
const [slug, voiceArg] = process.argv.slice(2);
if (!slug) { console.error("usage: node tools/make-voiceover.mjs <slug> [voice]"); process.exit(1); }
const voice = voiceArg || process.env.VO_VOICE || "Samantha";
const rate = process.env.VO_RATE || "165";
const root = new URL("..", import.meta.url).pathname;
const reelDir = join(root, "src/reels", slug);
const outDir = join(root, "public/audio", slug);
const tmp = join(root, ".vo-tmp", slug);
mkdirSync(outDir, { recursive: true }); rmSync(tmp, { recursive: true, force: true }); mkdirSync(tmp, { recursive: true });
const script = JSON.parse(readFileSync(join(reelDir, "script.json"), "utf8"));
const GAP = 0.35, LEAD = 0.25;
let t = LEAD; const lines = []; const parts = [];
for (const line of script) {
  const aiff = join(tmp, line.id + ".aiff"), wav = join(tmp, line.id + ".wav");
  execFileSync("say", ["-v", voice, "-r", rate, "-o", aiff, line.text]);
  execFileSync("ffmpeg", ["-v", "error", "-y", "-i", aiff, "-af", "silenceremove=start_periods=1:start_threshold=-45dB,areverse,silenceremove=start_periods=1:start_threshold=-45dB,areverse", "-ar", "44100", "-ac", "1", wav]);
  const dur = parseFloat(execFileSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", wav]).toString());
  const words = line.text.split(/\s+/).filter(Boolean);
  const weights = words.map(w => w.replace(/[^a-z0-9']/gi, "").length + 1.2);
  const total = weights.reduce((a, b) => a + b, 0);
  let wt = t; const ws = [];
  words.forEach((w, i) => { const d = (weights[i] / total) * dur; ws.push({ w, start: +wt.toFixed(3), end: +(wt + d).toFixed(3) }); wt += d; });
  lines.push({ id: line.id, text: line.text, start: +t.toFixed(3), end: +(t + dur).toFixed(3), words: ws });
  parts.push({ wav, at: t });
  t += dur + (line.pauseAfter ?? GAP);
}
const totalDur = t + 0.3;
// mix: each line delayed to its start
const inputs = parts.flatMap(p => ["-i", p.wav]);
const delays = parts.map((p, i) => `[${i}]adelay=${Math.round(p.at * 1000)}|${Math.round(p.at * 1000)}[d${i}]`).join(";");
const mixIn = parts.map((_, i) => `[d${i}]`).join("");
const filter = `${delays};${mixIn}amix=inputs=${parts.length}:normalize=0,apad=whole_dur=${totalDur.toFixed(3)}`;
execFileSync("ffmpeg", ["-v", "error", "-y", ...inputs, "-filter_complex", filter, "-ar", "44100", "-ac", "1", join(outDir, "vo.wav")]);
writeFileSync(join(reelDir, "vo.json"), JSON.stringify({ voice, duration: +totalDur.toFixed(3), lines }, null, 2));
rmSync(tmp, { recursive: true, force: true });
console.log(`voiceover for ${slug}: ${lines.length} lines, ${totalDur.toFixed(2)}s, voice ${voice}`);
lines.forEach(l => console.log(`  ${l.start.toFixed(2)}-${l.end.toFixed(2)}  ${l.id}: ${l.text}`));
