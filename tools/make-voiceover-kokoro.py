"""Natural voiceover with real word timestamps (Kokoro-82M, local).
usage: .venv/bin/python tools/make-voiceover-kokoro.py <slug> [voice] [speed]
Reads  src/reels/<slug>/script.json (a line may carry "voice": "am_michael" to override the default)  -> writes public/audio/<slug>/vo.wav + src/reels/<slug>/vo.json
Same vo.json schema as make-voiceover.mjs, but word start/end come from the model, not estimates.
Voices: af_heart af_bella af_sarah am_michael am_fenrir (US) · bf_emma bm_george bm_fable bm_lewis (UK)
"""
import json, re, sys, os, warnings
warnings.filterwarnings("ignore")
import numpy as np, soundfile as sf
from kokoro import KPipeline

slug = sys.argv[1]
voice = sys.argv[2] if len(sys.argv) > 2 else "af_heart"
speed = float(sys.argv[3]) if len(sys.argv) > 3 else 1.0
root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
reel = os.path.join(root, "src/reels", slug)
out = os.path.join(root, "public/audio", slug); os.makedirs(out, exist_ok=True)
script = json.load(open(os.path.join(reel, "script.json")))
SR, GAP, LEAD = 24000, 0.35, float(os.environ.get("VO_LEAD", "0.25"))
_pipes = {}
def pipe_for(v):
    if v[0] not in _pipes: _pipes[v[0]] = KPipeline(lang_code=v[0], repo_id="hexgrad/Kokoro-82M")
    return _pipes[v[0]]

def say(text, v, spd):
    """Returns (audio float32, [(word, start, end)]) with timestamps relative to the clip."""
    chunks, words, offset = [], [], 0.0
    for r in pipe_for(v)(text, voice=v, speed=spd):
        audio = r.audio.numpy() if hasattr(r.audio, "numpy") else np.asarray(r.audio)
        cur = None
        for tk in (r.tokens or []):
            txt = tk.text or ""
            if re.search(r"[A-Za-z0-9]", txt):
                st = getattr(tk, "start_ts", None); en = getattr(tk, "end_ts", None)
                if cur is not None: words.append(cur)
                cur = [txt, (offset + st) if st is not None else None, (offset + en) if en is not None else None]
            elif cur is not None:
                cur[0] += txt  # glue punctuation onto the previous word
                en = getattr(tk, "end_ts", None)
                if en is not None: cur[2] = offset + en
        if cur is not None: words.append(cur)
        chunks.append(audio); offset += len(audio) / SR
    audio = np.concatenate(chunks) if chunks else np.zeros(1, np.float32)
    # trim leading/trailing silence below -45 dB
    thr = 10 ** (-45 / 20); nz = np.where(np.abs(audio) > thr)[0]
    lead = int(nz[0]) if len(nz) else 0; tail = int(nz[-1]) + 1 if len(nz) else len(audio)
    audio = audio[lead:tail]; shift = lead / SR
    # fill missing timestamps proportionally
    dur = len(audio) / SR
    fixed = []
    for i, (w, s, e) in enumerate(words):
        s = max(0.0, (s - shift)) if s is not None else None
        e = min(dur, (e - shift)) if e is not None else None
        fixed.append([w, s, e])
    n = len(fixed)
    for i, w in enumerate(fixed):
        if w[1] is None: w[1] = fixed[i-1][2] if i and fixed[i-1][2] is not None else i / max(n, 1) * dur
        if w[2] is None: w[2] = fixed[i+1][1] if i + 1 < n and fixed[i+1][1] is not None else dur
    return audio, fixed

t = LEAD; lines = []; mix = [np.zeros(int(LEAD * SR), np.float32)]
for line in script:
    audio, words = say(line["text"], line.get("voice", voice), float(line.get("speed", speed)))
    dur = len(audio) / SR
    ws = [{"w": w, "start": round(t + s, 3), "end": round(t + e, 3)} for w, s, e in words]
    # keep the caption words equal to the script words (the model may split hyphens/numbers)
    script_words = line["text"].split()
    if len(ws) != len(script_words):
        # fall back to proportional split of the measured span, keeps sync at line level
        total = sum(len(re.sub(r"[^A-Za-z0-9']", "", w)) + 1.2 for w in script_words); wt = t; ws = []
        for w in script_words:
            d = (len(re.sub(r"[^A-Za-z0-9']", "", w)) + 1.2) / total * dur
            ws.append({"w": w, "start": round(wt, 3), "end": round(wt + d, 3)}); wt += d
    else:
        for i, w in enumerate(script_words): ws[i]["w"] = w
    lines.append({"id": line["id"], "text": line["text"], "start": round(t, 3), "end": round(t + dur, 3), "words": ws})
    pause = line.get("pauseAfter", GAP)
    mix.append(audio.astype(np.float32)); mix.append(np.zeros(int(pause * SR), np.float32))
    t += dur + pause
mix.append(np.zeros(int(0.3 * SR), np.float32))
audio = np.concatenate(mix)
peak = float(np.max(np.abs(audio))) or 1.0
audio = audio / peak * float(os.environ.get("VO_PEAK", "0.7"))
sf.write(os.path.join(out, "vo.wav"), audio, SR)
total = len(audio) / SR
json.dump({"voice": f"kokoro:{voice}", "speed": speed, "duration": round(total, 3), "lines": lines}, open(os.path.join(reel, "vo.json"), "w"), indent=2)
print(f"voiceover for {slug}: {len(lines)} lines, {total:.2f}s, voice {voice} x{speed}")
for l in lines: print(f"  {l['start']:6.2f}-{l['end']:6.2f}  {l['id']}: {l['text']}")
