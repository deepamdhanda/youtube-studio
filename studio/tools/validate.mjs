// The script rules, checked by code so they can't be forgotten. Exit 1 with a list of what to fix.
import fs from "node:fs";
import { pathToFileURL } from "node:url";
import { args, SCENE_TYPES } from "./paths.mjs";
import { readJson } from "../../hub/lib.mjs";

const words = (s) => String(s || "").toLowerCase().normalize("NFC").replace(/[^\p{L}\p{M}\p{N}\s]/gu, " ").split(/\s+/).filter(Boolean);
/** Seconds a line takes to say: about 14.5 characters a second in Hindi script, 15.5 in English. */
export const sayTime = (t) => String(t || "").length / (/[\u0900-\u097f]/.test(t) ? 14 : 15.5);
const KINDS = new Set("beam car auto ship engine coach cone_sign sign building hill tree palm rock horse elephant chariot soldier walker truck bus plane rocket house temple tower wall bridge crate container barrel coin note phone book gear wheel pipe tank lamp windmill pylon solar bulb battery magnet arrow box plate cylinder sphere cone ring person worker globe moon sun fire smoke flag water group bar".split(" "));
const PLACES = new Set("studio field city village desert mountains snow factory room sea underground space".split(" ")), TIMES = new Set("day morning sunset night storm space".split(" ")), MOVES = new Set("push pull orbit crane pan rise static none".split(" "));
const NEED = { title: ["title"], headline: ["text"], number: ["value", "label"], bars: ["items"], line: ["points"], timeline: ["items"], compare: ["left", "right"], steps: ["items"], quote: ["text"], myth: ["myth", "fact"], question: ["text"], chat: ["messages"], photo: ["search"], icons: ["items"], equation: ["parts"], table: ["rows"], chapter: ["title"], end: ["text"], "3d": ["place", "things"], custom: ["name"] };

export const validate = (v, { minutes = 10, customDir, sources = 5 } = {}) => {
  const bad = [], S = v?.scenes || [];
  if (!S.length) return { bad: ["There are no scenes."], stats: {} };
  const ids = new Set(), count = {}; let run = 0, prev = "", t = 0, lastChange = 0; const chapters = [];
  S.forEach((s, i) => {
    const n = `scene ${s.id || i + 1}`, y = s.visual || {};
    if (!s.id || !/^[a-z0-9-]{1,40}$/.test(s.id)) bad.push(`${n}: needs an id made of a-z, 0-9 and -.`); if (ids.has(s.id)) bad.push(`${n}: this id is used twice.`); ids.add(s.id);
    if (!s.say && !["chapter", "end"].includes(y.type)) bad.push(`${n}: "say" is empty.`);
    if (/[*_#<>[\]{}]|https?:/.test(s.say || "")) bad.push(`${n}: "say" is read aloud, so no symbols, tags or links in it.`);
    if (!SCENE_TYPES.includes(y.type)) { bad.push(`${n}: "${y.type}" isn't a scene type.`); return; }
    for (const k of NEED[y.type] || []) if (y[k] == null || y[k] === "" || (Array.isArray(y[k]) && !y[k].length)) bad.push(`${n} (${y.type}): "${k}" is missing.`);
    if (y.type === "flow" && !(y.nodes || y.items)?.length) bad.push(`${n} (flow): "nodes" is missing.`);
    if (y.type === "number" && typeof y.value !== "number") bad.push(`${n}: "value" must be a plain number.`);
    if (y.type === "photo" && !y.search) bad.push(`${n}: a photo needs "search" (words to find it on Wikimedia Commons).`);
    if (y.type === "custom" && !(customDir && fs.existsSync(`${customDir}/${y.name}.tsx`))) bad.push(`${n}: custom/${y.name}.tsx doesn't exist.`);
    if (y.type === "3d") { if (y.place && !PLACES.has(y.place)) bad.push(`${n}: place "${y.place}" doesn't exist.`); if (y.time && !TIMES.has(y.time)) bad.push(`${n}: time "${y.time}" doesn't exist.`); const kinds = (l) => (l || []).forEach((q) => { if (!KINDS.has(q.kind)) bad.push(`${n}: there is no 3D thing called "${q.kind}".`); for (const k of ["at"]) if (q[k] && (!Array.isArray(q[k]) || q[k].length !== 3 || q[k].some((x) => typeof x !== "number"))) bad.push(`${n}: "${k}" must be [x, y, z].`); if (q.move?.to && q.move.to.length !== 3) bad.push(`${n}: move.to must be [x, y, z].`); kinds(q.parts); }); kinds(y.things); for (const c of [].concat(y.camera || [])) if (c.move && !MOVES.has(c.move)) bad.push(`${n}: camera move "${c.move}" doesn't exist.`); }
    // cues must really be said in this scene
    (function walk(o) { if (!o || typeof o !== "object") return; for (const [k, q] of Object.entries(o)) { if (/^cue2?$|Cue$/.test(k) && typeof q === "string" && !String(s.say || "").toLowerCase().includes(q.toLowerCase())) bad.push(`${n}: the cue "${q}" isn't in what is said.`); else walk(q); } })(y);
    const d = y.type === "chapter" && !s.say ? 2.2 : y.type === "end" ? Math.max(18, sayTime(s.say)) : sayTime(s.say) + (s.pause ?? 0.35); if (d > 14 && y.type !== "end") bad.push(`${n}: about ${Math.round(d)} s on one picture. Split it: 4 to 10 s each.`);
    if (s.chapter) { if (chapters.length && t - chapters.at(-1).t < 12) bad.push(`${n}: chapters must be at least 10 s apart.`); chapters.push({ t, title: s.chapter }); }
    const key = y.type === "3d" ? `3d-${y.place}` : y.type; run = key === prev ? run + 1 : 1; if (run === 5) bad.push(`${n}: ${run} pictures in a row look alike (${key}). Change the picture.`); prev = key; count[y.type] = (count[y.type] || 0) + 1; t += d;
  });
  const min = t / 60, types = Object.keys(count).length, first = S.filter((_, i) => S.slice(0, i).reduce((a, x) => a + sayTime(x.say), 0) < 30);
  if (min < minutes * 0.85 || min > minutes * 1.2) bad.push(`The video would be about ${min.toFixed(1)} minutes. Aim for ${minutes} (between ${(minutes * 0.88).toFixed(1)} and ${(minutes * 1.15).toFixed(1)}).`);
  if (min > 14.5) bad.push("Over 15 minutes needs a phone-verified channel. Keep it under 14.5 minutes.");
  if (types < Math.min(8, Math.ceil(min * 1.2))) bad.push(`Only ${types} kinds of picture. Use at least ${Math.min(8, Math.ceil(min * 1.2))}.`);
  if ((count["3d"] || 0) / S.length < 0.3) bad.push(`Only ${Math.round(((count["3d"] || 0) / S.length) * 100)} % of scenes are 3D. Use at least 30 %.`);
  if (t / S.length > 9.5) bad.push(`Pictures change every ${(t / S.length).toFixed(1)} s on average. Keep it under 9 s.`);
  if (first.length < 4) bad.push("The first 30 seconds need at least 4 different pictures.");
  if (["title", "chapter"].includes(S[0].visual?.type)) bad.push("Don't open on a title card. Start in the middle of the story.");
  if (S.at(-1).visual?.type !== "end") bad.push('The last scene must be type "end" (room for YouTube\'s end screen).');
  if (!S[0].chapter) bad.push("The first scene needs a chapter name (YouTube chapters must start at 0:00).");
  if (min > 4 && chapters.length < 4) bad.push(`Only ${chapters.length} chapters. Use 4 to 9.`);
  // repetition: the same 6 words said twice is filler
  const seen = new Map(), rep = new Set(); S.forEach((s) => { const w = words(s.say); for (let i = 0; i + 6 <= w.length; i++) { const g = w.slice(i, i + 6).join(" "); if (seen.has(g) && seen.get(g) !== s.id) rep.add(`"${g}" (${seen.get(g)} and ${s.id})`); else seen.set(g, s.id); } }); [...rep].slice(0, 6).forEach((r) => bad.push(`Said twice: ${r}. Say it once.`));
  // title, description, tags, thumbnails
  if ((v.titles || []).length !== 3) bad.push("Give exactly 3 titles."); (v.titles || []).forEach((x) => { if (x.length > 95) bad.push(`Title too long (${x.length}): "${x.slice(0, 40)}…". Keep it under 70, never over 95.`); if (/[<>]/.test(x)) bad.push("Titles can't contain < or >."); }); if (!(v.bestTitle >= 0 && v.bestTitle < 3)) bad.push('"bestTitle" must be 0, 1 or 2.');
  if ((v.description || "").length < 200 || v.description.length > 3500) bad.push("The description must be 200 to 3,500 characters (chapters, sources and credits are added for you)."); if (/[<>]/.test(v.description || "")) bad.push("The description can't contain < or >.");
  const tags = (v.tags || []).join(",").length; if ((v.tags || []).length < 8 || tags > 450) bad.push("Give 8 to 25 tags, under 450 characters in all.");
  if ((v.thumbs || []).length !== 3) bad.push("Give exactly 3 thumbnail ideas."); (v.thumbs || []).forEach((x, i) => { const n = words(x.text).length; if (!n || n > 4 || String(x.text).replace(/\*/g, "").length > 26) bad.push(`Thumbnail ${i + 1}: 1 to 4 words, at most 26 letters.`); if (!x.scene?.things?.length) bad.push(`Thumbnail ${i + 1}: needs a "scene" with "things".`); (x.scene?.things || []).forEach((q) => { if (!KINDS.has(q.kind)) bad.push(`Thumbnail ${i + 1}: there is no 3D thing called "${q.kind}".`); }); }); if (!(v.bestThumb >= 0 && v.bestThumb < 3)) bad.push('"bestThumb" must be 0, 1 or 2.');
  // facts
  const src = new Map((v.sources || []).map((x) => [x.id, x])); if (src.size < sources) bad.push(`Only ${src.size} sources. Use at least ${sources}.`); (v.sources || []).forEach((x) => { if (!/^https?:\/\/\S+$/.test(x.url || "")) bad.push(`Source ${x.id}: needs a real link.`); });
  if ((v.claims || []).length < Math.max(3, Math.round(min))) bad.push(`List every fact you use in "claims" (at least ${Math.max(3, Math.round(min))}).`); (v.claims || []).forEach((c, i) => { if (!src.has(c.source)) bad.push(`Claim ${i + 1}: source "${c.source}" isn't in the list.`); if (!c.find || String(c.find).length < 3) bad.push(`Claim ${i + 1}: "find" must be a few exact words from the source page.`); });
  // every number shown big must be backed by a claim
  const known = (v.claims || []).map((c) => `${c.text} ${c.find}`).join(" ").replace(/[,\s]/g, ""); S.forEach((s) => { if (s.visual?.type === "number" && !s.visual.worked && !known.includes(String(s.visual.value))) bad.push(`scene ${s.id}: the number ${s.visual.value} isn't in any claim. Add the claim, or set "worked": true if it is a calculation shown in the video.`); });
  return { bad, stats: { minutes: +min.toFixed(1), scenes: S.length, types, share3d: Math.round(((count["3d"] || 0) / S.length) * 100), characters: S.reduce((a, s) => a + (s.say || "").length, 0), chapters: chapters.length, sources: src.size, claims: (v.claims || []).length } };
};
if (import.meta.url === pathToFileURL(process.argv[1] || "").href) {
  const P = args(), v = readJson(P.video); if (!v) { console.log("video.json is missing or isn't valid JSON."); process.exit(1); }
  const r = validate(v, { minutes: v.minutes || P.channel.video?.minutes || 10, customDir: P.custom }); console.log(JSON.stringify(r.stats)); if (r.bad.length) { console.log(`FIX THESE (${r.bad.length}):\n- ${r.bad.join("\n- ")}`); process.exit(1); } console.log("The script passes every rule.");
}
