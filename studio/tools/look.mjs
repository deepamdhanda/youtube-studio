// One picture of every scene (near its end, when everything is on screen) plus a check for text that is cut off.
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { args, flag, FPS } from "./paths.mjs";
import { must, readJson, writeJson } from "../../hub/lib.mjs";
import { makeBundle, withBrowser, writeCustom } from "./remotion.mjs";
const PER = 20;
export const look = async (P, only) => {
  const v = readJson(P.video), tl = { ...readJson(P.timeline), probe: true }, dir = path.join(P.out, "look"), bad = new Map(); fs.mkdirSync(dir, { recursive: true });
  if (!only) { writeCustom(P.custom); fs.rmSync(P.bundle, { recursive: true, force: true }); await makeBundle(P.bundle); }
  const list = tl.scenes.map((s, i) => ({ ...s, i })).filter((s) => !only || only.includes(s.id)), jobs = [...list], errors = [], thumbs = {}; let at = null;
  const onLog = (l) => { const m = /^PROBE (.*)/.exec(l.text); if (m) { const j = JSON.parse(m[1]); if (j.bad.length) bad.set(j.id, [...new Set([...(bad.get(j.id) || []), ...j.bad])]); } else if (l.type === "error" && /error|undefined|not a function/i.test(l.text)) errors.push(`${at}: ${l.text.slice(0, 160)}`); };
  await Promise.all(Array.from({ length: +process.env.LOOK_JOBS || 3 }, () => withBrowser(P.bundle, async (r) => { for (let s; (s = jobs.shift()); ) { at = s.id; const f = path.join(dir, `${String(s.i).padStart(3, "0")}.jpg`); try { await r.still("Video", tl, f, s.from + Math.min(s.frames - 4, Math.max(Math.round(s.frames * 0.8), s.frames - FPS)), { scale: 0.5 }); } catch (e) { bad.set(s.id, [`couldn't be drawn: ${e.message.split("\n")[0].slice(0, 160)}`]); must("ffmpeg", ["-y", "-loglevel", "error", "-f", "lavfi", "-i", "color=red:s=960x540", "-frames:v", "1", f]); } } }, { onLog })));
  const sheets = [];
  for (let k = 0; k * PER < tl.scenes.length; k++) { const f = path.join(P.out, `look-${k + 1}.jpg`), part = tl.scenes.slice(k * PER, k * PER + PER); must("ffmpeg", ["-y", "-loglevel", "error", "-start_number", String(k * PER), "-i", path.join(dir, "%03d.jpg"), "-frames:v", "1", "-vf", "scale=440:-1,tile=4x5:padding=8:color=white", "-q:v", "4", f]); sheets.push({ file: f, rows: Array.from({ length: Math.ceil(part.length / 4) }, (_, q) => part.slice(q * 4, q * 4 + 4).map((s) => s.id).join(" | ")) }); }
  const list2 = [...bad].map(([id, b]) => `${id}: ${b.join("; ")}`); writeJson(path.join(P.out, "look.json"), { bad: list2, errors: [...new Set(errors)].slice(0, 10), sheets }); void v; void thumbs; return { bad: list2, errors, sheets };
};
if (import.meta.url === pathToFileURL(process.argv[1] || "").href) { const P = args(), t = Date.now(), r = await look(P, typeof flag("only") === "string" ? flag("only").split(",") : null); console.log(`${r.sheets.length} sheets in ${Math.round((Date.now() - t) / 1000)} s:`); r.sheets.forEach((s) => console.log(`${s.file}\n  ${s.rows.join("\n  ")}`)); console.log(r.bad.length ? `FIX THESE:\n- ${r.bad.join("\n- ")}` : "No text is cut off or overlapping."); if (r.bad.length) process.exitCode = 1; }
