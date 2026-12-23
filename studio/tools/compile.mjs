// Turns the script + the real voice timing into the timeline the pictures follow, plus chapters and captions.
import fs from "node:fs";
import { pathToFileURL } from "node:url";
import { args, brandOf, FPS } from "./paths.mjs";
import { readJson, writeJson } from "../../hub/lib.mjs";
export const LEAD = 0.12;
const TO = { cue: "t", cue2: "t2", labelCue: "labelT", untilCue: "until", captionCue: "captionT" };
const timeOf = (say, sc, i) => { if (sc.marks?.length) { let lo = 0; for (let k = 0; k < sc.marks.length; k++) { if (sc.marks[k][0] <= i) lo = k; else break; } return sc.marks[lo][1]; } return (i / Math.max(1, say.length)) * sc.seconds; };
export const clock = (t) => { const s = Math.floor(t), h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), z = String(s % 60).padStart(2, "0"); return h ? `${h}:${String(m).padStart(2, "0")}:${z}` : `${m}:${z}`; };
const stamp = (t) => { const ms = Math.round(t * 1000), q = (n, l = 2) => String(n).padStart(l, "0"); return `${q(Math.floor(ms / 3600000))}:${q(Math.floor(ms / 60000) % 60)}:${q(Math.floor(ms / 1000) % 60)},${q(ms % 1000, 3)}`; };
export const compile = (v, voice, channel) => {
  let f = 0, chapterN = 0; const scenes = [], chapters = [], subs = [], sound = [], miss = [];
  v.scenes.forEach((s, i) => {
    const sc = voice.scenes[i], say = (s.say || "").trim(), y = structuredClone(s.visual), end = y.type === "end", dur = say ? LEAD + sc.seconds + Math.min(2, s.pause ?? 0.35) : y.type === "chapter" ? 2.2 : 3, frames = Math.max(12, Math.round(Math.max(dur, end ? 18 : 0) * FPS)), at = f / FPS;
    (function walk(o) { if (!o || typeof o !== "object") return; for (const k of Object.keys(o)) { if (TO[k] && (typeof o[k] === "string" || typeof o[k] === "number")) { let t = null; if (typeof o[k] === "number") t = o[k] * (frames / FPS); else { const j = say.toLowerCase().indexOf(o[k].toLowerCase()); if (j >= 0) t = LEAD + timeOf(say, sc, j) - 0.12; else miss.push(`${s.id}: "${o[k]}"`); } if (t != null) o[TO[k]] = +Math.max(0, t).toFixed(2); delete o[k]; } else walk(o[k]); } })(y);
    if (y.type === "chapter") y.n ??= ++chapterN;
    if (s.chapter && (!chapters.length || at - chapters.at(-1).at >= 10.5)) chapters.push({ at: +at.toFixed(2), title: s.chapter });
    scenes.push({ id: s.id, from: f, frames, visual: y });
    if (sc.file) sound.push({ id: s.id, file: sc.file, at: +(at + LEAD).toFixed(3), seconds: sc.seconds });
    if (say) { const w = [...say.matchAll(/\S+/g)], lines = []; let a = 0; while (a < w.length) { let b = a; while (b + 1 < w.length && w[b + 1].index + w[b + 1][0].length - w[a].index <= 76 && !/[।.!?]$/.test(w[b][0])) b++; if (w.length - b - 1 === 1 && !/[।.!?]$/.test(w[b][0])) b++; lines.push([w[a].index, w[b].index + w[b][0].length]); a = b + 1; }
      lines.forEach(([x, z], k) => { const t0 = at + LEAD + timeOf(say, sc, x), t1 = k + 1 < lines.length ? at + LEAD + timeOf(say, sc, lines[k + 1][0]) - 0.02 : at + LEAD + sc.seconds; subs.push({ from: t0, to: Math.max(t0 + 0.4, t1), text: say.slice(x, z) }); }); }
    f += frames;
  });
  for (let i = 0; i + 1 < subs.length; i++) if (subs[i].to > subs[i + 1].from) subs[i].to = subs[i + 1].from - 0.01;
  if (chapters[0]) chapters[0].at = 0;
  if (chapters.length > 1 && f / FPS - chapters.at(-1).at < 10.5) chapters.pop();
  const two = (t) => { if (t.length <= 42) return t; const m = t.length / 2; let best = -1; for (let i = 0; i < t.length; i++) if (t[i] === " " && (best < 0 || Math.abs(i - m) < Math.abs(best - m))) best = i; return best < 0 ? t : `${t.slice(0, best)}\n${t.slice(best + 1)}`; };
  return { timeline: { fps: FPS, frames: f, brand: brandOf(channel), scenes }, sound, chapters, subs, miss, srt: subs.map((x, i) => `${i + 1}\n${stamp(x.from)} --> ${stamp(x.to)}\n${two(x.text)}\n`).join("\n") };
};
export const compileFiles = (P) => { const r = compile(readJson(P.video), readJson(P.voice), P.channel); writeJson(P.timeline, r.timeline); writeJson(`${P.out}/sound.json`, { sound: r.sound, chapters: r.chapters, subs: r.subs }); fs.writeFileSync(P.srt, r.srt); return r; };
if (import.meta.url === pathToFileURL(process.argv[1] || "").href) { const r = compileFiles(args()); console.log(`${clock(r.timeline.frames / FPS)} long, ${r.timeline.scenes.length} scenes, ${r.chapters.length} chapters, ${r.subs.length} captions.${r.miss.length ? ` Cues not found: ${r.miss.join(", ")}` : ""}`); }
