// Real photos from Wikimedia Commons: only free licences, always credited on screen and in the description.
import fs from "node:fs";
import { pathToFileURL } from "node:url";
import { args } from "./paths.mjs";
import { must, readJson, str, writeJson } from "../../hub/lib.mjs";
const API = "https://commons.wikimedia.org/w/api.php", UA = { "user-agent": "youtube-studio-video-maker/1.0 (free-licence photo lookup)" }, OK = /^(cc0|cc[- ]by([- ]sa)?[- ]\d(\.\d)?|public domain|pd\b|no restrictions)/i, strip = (h) => str(String(h || "").replace(/<[^>]+>/g, " "), 90);
export const findPhoto = async (q, used = new Set()) => {
  const u = new URL(process.env.COMMONS_API || API); u.search = new URLSearchParams({ action: "query", format: "json", generator: "search", gsrsearch: `${q} filetype:bitmap`, gsrnamespace: "6", gsrlimit: "20", prop: "imageinfo", iiprop: "url|size|extmetadata|mime", iiurlwidth: "1920" });
  let j; for (let i = 1; ; i++) { const r = await fetch(u, { headers: UA, signal: AbortSignal.timeout(30000) }).catch((e) => ({ ok: false, status: e.message })); j = r.ok ? await r.json() : { error: { info: `HTTP ${r.status}` } }; if (!j.error) break; if (i === 5) throw new Error(`Wikimedia Commons isn't answering: ${str(j.error.info, 120)}`); await new Promise((z) => setTimeout(z, i * 4000)); }
  return Object.values(j.query?.pages || {}).sort((a, b) => a.index - b.index).map((x) => { const i = x.imageinfo?.[0] || {}, m = i.extmetadata || {}; return { title: x.title, url: i.thumburl || i.url, page: i.descriptionurl, w: i.width, h: i.height, mime: i.mime, licence: strip(m.LicenseShortName?.value), author: strip(m.Artist?.value) || "unknown", bad: !!m.Restrictions?.value && /trademark|personality/i.test(m.Restrictions.value) }; }).find((x) => x.url && /jpeg|png/.test(x.mime) && x.w >= 1000 && x.h >= 600 && OK.test(x.licence) && !/\b(NC|ND)\b/.test(x.licence) && !x.bad && !used.has(x.title)) || null;
};
export const fetchMedia = async (v, dir, vid) => {
  fs.mkdirSync(dir, { recursive: true }); const used = new Set(), credits = [], bad = [];
  for (const s of v.scenes) { const y = s.visual; if (y?.type !== "photo") continue;
    let x = null, busy = ""; for (const q of [].concat(y.search)) { x = await findPhoto(q, used).catch((e) => { busy = e.message; return null; }); if (x) break; } if (!x && busy) throw new Error(busy);
    if (!x) { bad.push(`scene ${s.id}: no free photo found for "${[].concat(y.search).join('", "')}". Try simpler English words, or use another scene type.`); continue; }
    used.add(x.title); const f = `${dir}/${s.id}.jpg`; const r = await fetch(x.url, { headers: UA, signal: AbortSignal.timeout(60000) }); if (!r.ok) { bad.push(`scene ${s.id}: the photo couldn't be downloaded.`); continue; } fs.writeFileSync(`${f}.src`, Buffer.from(await r.arrayBuffer())); must("ffmpeg", ["-y", "-loglevel", "error", "-i", `${f}.src`, "-vf", "scale='min(1920,iw)':-2", "-q:v", "3", "-f", "image2", f]); fs.rmSync(`${f}.src`);
    y.src = `v/${vid}/${s.id}.jpg`; y.credit = `Photo: ${x.author} · ${x.licence} · Wikimedia Commons`; credits.push({ scene: s.id, title: x.title.replace(/^File:/, ""), author: x.author, licence: x.licence, page: x.page }); }
  return { credits, bad };
};
if (import.meta.url === pathToFileURL(process.argv[1] || "").href) { const P = args(), v = readJson(P.video), r = await fetchMedia(v, P.media, P.vid); writeJson(P.video, { ...v, credits: r.credits }); console.log(`${r.credits.length} photos.`); if (r.bad.length) { console.log(`FIX THESE:\n- ${r.bad.join("\n- ")}`); process.exit(1); } }
