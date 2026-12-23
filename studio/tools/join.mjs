// Joins the parts without drawing anything again, and adds the sound.
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { args } from "./paths.mjs";
import { missing, partFile, plan } from "./parts.mjs";
import { must, readJson, seconds } from "../../hub/lib.mjs";
export const join = (P) => {
  const gone = missing(P); if (gone.length) throw new Error(`These parts are missing: ${gone.join(", ")}`);
  const list = path.join(P.out, "parts.txt"); fs.writeFileSync(list, plan(readJson(P.timeline)).map((x) => `file '${partFile(P, x.n)}'`).join("\n"));
  must("ffmpeg", ["-y", "-loglevel", "error", "-f", "concat", "-safe", "0", "-i", list, "-i", P.sound, "-map", "0:v", "-map", "1:a", "-c:v", "copy", "-c:a", "aac", "-b:a", "256k", "-movflags", "+faststart", "-shortest", P.final]); return { seconds: seconds(P.final), bytes: fs.statSync(P.final).size };
};
if (import.meta.url === pathToFileURL(process.argv[1] || "").href) console.log(JSON.stringify(join(args())));
