// Splits the video at scene changes, draws one part, and says which parts are still missing.
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { args, flag, FPS } from "./paths.mjs";
import { config, readJson, seconds } from "../../hub/lib.mjs";
/** 3D frames take about six times as long to draw as flat ones, so parts are balanced by work, not by length. */
export const plan = (tl, max = 40) => {
  const cost = (s) => s.frames * (s.visual.type === "3d" || s.visual.type === "custom" ? 1 : 0.17), total = tl.scenes.reduce((a, s) => a + cost(s), 0), want = Math.max((config.render?.partSeconds || 45) * FPS * 0.6, total / max), out = []; let cur = null, c = 0;
  for (const s of tl.scenes) { if (!cur || c + cost(s) / 2 > want || s.from + s.frames - cur.from > 90 * FPS) { cur = { n: out.length, from: s.from, to: s.from }; out.push(cur); c = 0; } cur.to = s.from + s.frames; c += cost(s); }
  return out;
};
export const partFile = (P, n) => path.join(P.parts, `part-${String(n).padStart(3, "0")}.mp4`);
export const good = (P, x) => { const f = partFile(P, x.n); return fs.existsSync(f) && fs.statSync(f).size > 3000 && Math.abs(seconds(f) - (x.to - x.from) / FPS) < 0.12; };
export const missing = (P) => plan(readJson(P.timeline)).filter((x) => !good(P, x)).map((x) => x.n);
if (import.meta.url === pathToFileURL(process.argv[1] || "").href) {
  const P = args(), tl = readJson(P.timeline), all = plan(tl);
  if (flag("list")) console.log(JSON.stringify(all.map((x) => x.n)));
  else if (flag("missing")) console.log(JSON.stringify(missing(P)));
  else {
    const { withBrowser } = await import("./remotion.mjs"); fs.mkdirSync(P.parts, { recursive: true });
    for (const n of String(flag("part") ?? all.map((x) => x.n).join(",")).split(",").map(Number)) {
      const x = all[n]; if (!x) throw new Error(`There is no part ${n}.`); if (good(P, x)) { console.log(`part ${n} is already there`); continue; }
      // A part is only as good as its last try: draw it again (in a fresh browser) before giving up.
      for (let i = 1; ; i++) { const t = Date.now(); try { let last = 0; await withBrowser(P.bundle, (r) => r.part(tl, x.from, x.to, partFile(P, n), ({ progress }) => { if (progress - last > 0.2) { last = progress; console.log(`part ${n}: ${Math.round(progress * 100)} %`); } })); if (!good(P, x)) throw new Error("the part came out incomplete"); const s = (Date.now() - t) / 1000; console.log(`part ${n}: ${x.to - x.from} frames in ${Math.round(s)} s (${(s / (x.to - x.from)).toFixed(2)} s a frame)`); break; } catch (e) { console.error(`part ${n}, try ${i}: ${e.message}`); fs.rmSync(partFile(P, n), { force: true }); if (i === 3) throw e; } }
    }
  }
  process.exit(process.exitCode ?? 0); // a leftover browser handle must not keep the machine waiting
}
