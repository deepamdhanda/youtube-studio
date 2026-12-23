# The free voice (Kokoro-82M, Apache 2.0). Speaks sentence by sentence so the pictures can follow the words.
import json, os, re, sys, wave
import numpy as np
from kokoro import KPipeline
job = json.load(open(os.environ["JOB"], encoding="utf8"))
lang = {"hi": "h", "en": "b" if job["voice"].startswith("b") else "a"}.get(job["lang"], "a")
pipe = KPipeline(lang_code=lang, repo_id="hexgrad/Kokoro-82M")
SR = 24000
def cut(t):
    parts = [x for x in re.split(r"(?<=[।.!?,;:—])\s+", t) if x.strip()]
    out = []
    for x in parts:
        if out and len(out[-1]) < 28: out[-1] += " " + x
        else: out.append(x)
    return out or [t]
for n, it in enumerate(job["items"], 1):
    audio, marks, pos, at = [], [], 0, 0.0
    for piece in cut(it["text"]):
        a = [np.asarray(r.audio) for r in pipe(piece, voice=job["voice"], speed=job.get("speed") or 1)]
        a = np.concatenate(a) if a else np.zeros(int(SR * .2), dtype=np.float32)
        loud = np.where(np.abs(a) > .008)[0]
        if len(loud): a = a[max(0, loud[0] - 480): loud[-1] + 1200]
        start = it["text"].find(piece, pos); start = pos if start < 0 else start
        dur = len(a) / SR
        for k in range(len(piece)): marks.append([start + k, round(at + dur * k / len(piece), 3)])
        gap = .24 if re.search(r"[।.!?]$", piece) else .1
        audio += [a, np.zeros(int(SR * gap), dtype=np.float32)]; at += dur + gap; pos = start + len(piece)
    x = np.clip(np.concatenate(audio) * 32767, -32768, 32767).astype(np.int16)
    with wave.open(f"{job['dir']}/raw-{it['id']}.wav", "wb") as w: w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes(x.tobytes())
    json.dump({"marks": marks}, open(f"{job['dir']}/{it['id']}.json", "w"))
    print(f"voice {n}/{len(job['items'])}", flush=True)
