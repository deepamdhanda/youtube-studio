// Cuts 2 or 3 vertical clips (1080x1920) from the finished video: the picture in the middle, the title above, the words below.
import path from "node:path";
import { args, brandOf, FPS } from "./paths.mjs";
import { must, readJson } from "../../hub/lib.mjs";
import { withBrowser } from "./remotion.mjs";
export const makeClips = async (P, v) => {
  const tl = readJson(P.timeline), subs = readJson(`${P.out}/sound.json`).subs, at = (id) => tl.scenes.find((s) => s.id === id), out = [];
  await withBrowser(P.bundle, async (r) => { for (const [i, k] of (v.clips || []).slice(0, 3).entries()) { const a = at(k.from), b = at(k.to); if (!a || !b) continue; const from = a.from / FPS, to = Math.min((b.from + b.frames) / FPS, from + 58); if (to - from < 12) continue;
    const card = path.join(P.out, `clip-${i + 1}.png`), file = path.join(P.out, `clip-${i + 1}.mp4`), lines = subs.filter((s) => s.to > from && s.from < to), pics = [card]; await r.still("ClipCard", { data: { title: k.title }, brand: brandOf(P.channel) }, card, 0, { imageFormat: "png" }); for (const [n, s] of lines.entries()) pics.push(await r.still("ClipCard", { data: { line: s.text }, brand: brandOf(P.channel) }, path.join(P.out, `clip-${i + 1}-${n}.png`), 0, { imageFormat: "png" }));
    const g = ["[0:v]split[a][b]", "[a]scale=-2:1920,crop=1080:1920,boxblur=30:3,eq=brightness=-0.22[bg]", "[b]scale=1350:-2,crop=1080:760[fg]", "[bg][fg]overlay=0:560[o0]", "[o0][1:v]overlay=0:0[o1]", ...lines.map((s, n) => `[o${n + 1}][${n + 2}:v]overlay=0:0:enable='between(t,${Math.max(0, s.from - from).toFixed(2)},${(s.to - from).toFixed(2)})'[o${n + 2}]`)];
    must("ffmpeg", ["-y", "-loglevel", "error", "-ss", String(from), "-t", String(to - from), "-i", P.final, ...pics.flatMap((f) => ["-i", f]), "-filter_complex", g.join(";"), "-map", `[o${lines.length + 1}]`, "-map", "0:a", "-r", "30", "-c:v", "libx264", "-preset", "veryfast", "-crf", "20", "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "160k", "-movflags", "+faststart", file]); out.push({ file, title: k.title.slice(0, 95), caption: k.caption || k.title, seconds: +(to - from).toFixed(1) }); } }); return out;
};
if (process.argv[1]?.endsWith("clips.mjs")) { const P = args(); console.log(await makeClips(P, readJson(P.video))); process.exit(0); }
