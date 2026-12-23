// The three thumbnails (1280x720), plus how they look at phone size.
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { args, brandOf } from "./paths.mjs";
import { must, readJson } from "../../hub/lib.mjs";
import { makeBundle, withBrowser } from "./remotion.mjs";
export const makeThumbs = async (P, v, only) => {
  if (!fs.existsSync(P.bundle)) await makeBundle(P.bundle); const brand = brandOf(P.channel), files = [], info = [];
  await withBrowser(P.bundle, async (r) => { for (let i = 0; i < v.thumbs.length; i++) { const f = path.join(P.out, `thumb-${i + 1}.jpg`); if (only == null || only === i) await r.still("Thumb", { data: v.thumbs[i], brand }, f); files.push(f); } }, { onLog: (l) => { const m = /^THUMB (.*)/.exec(l.text); if (m) info.push(JSON.parse(m[1])); } });
  if (files.length === 3) must("ffmpeg", ["-y", "-loglevel", "error", ...files.flatMap((f) => ["-i", f]), "-filter_complex", "[0]scale=640:-1[a];[1]scale=640:-1[b];[2]scale=640:-1[c];[0]scale=168:-1,pad=640:110:10:8:gray[d];[1]scale=168:-1,pad=640:110:10:8:gray[e];[2]scale=168:-1,pad=640:110:10:8:gray[f];[a][b][c]hstack=3[x];[d][e][f]hstack=3[y];[x][y]vstack", "-frames:v", "1", path.join(P.out, "thumbs.jpg")]);
  return { files, info };
};
if (import.meta.url === pathToFileURL(process.argv[1] || "").href) { const P = args(), r = await makeThumbs(P, readJson(P.video)); console.log(r.files.join("\n")); console.log(JSON.stringify(r.info)); process.exit(0); }
