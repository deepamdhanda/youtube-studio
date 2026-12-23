// Posts what is due. Runs every 30 minutes, or by hand: --now <folder> [--video <id>] [--private]
import fs from "node:fs";
import path from "node:path";
import { mark } from "./accounts.mjs";
import { channel, channelIds, dropQueue, loadAccounts, loadPosts, localDate, localMinutes, postingOf, putQueue, queueOf, savePosts, slotMinutes, slotsFor, str, TMP } from "./lib.mjs";
import * as yt from "./platforms/youtube.mjs";
const argv = process.argv.slice(2), opt = (n) => { const i = argv.indexOf(n); return i < 0 ? null : argv[i + 1] || ""; }, now = opt("--now"), pick = opt("--video"), priv = argv.includes("--private"), MAX = 3; void postingOf;
const get = async (url, name) => { const f = path.join(TMP, name); if (fs.existsSync(f) && fs.statSync(f).size) return f; const r = await fetch(url, { redirect: "follow" }); if (!r.ok) throw new Error(`The stored file ${name} couldn't be downloaded (${r.status}).`); const { pipeline } = await import("node:stream/promises"), { Readable } = await import("node:stream"); await pipeline(Readable.fromWeb(r.body), fs.createWriteStream(`${f}.part`)); fs.renameSync(`${f}.part`, f); return f; };
let accounts; const account = (k) => { const a = (accounts ||= loadAccounts()).find((x) => x.key === k); if (!a) throw new Error("This account isn't connected any more."); return a; };

/** Posts one video to one YouTube channel. Each step is remembered, so a retry never uploads twice. */
const toYouTube = async (c, e, r, save) => {
  const a = account(r.account), t = await yt.token(a), log = (x) => console.log(`  [${r.handle}] ${x}`);
  if (!r.videoId) { const twin = (await yt.recent(t, a.channelId)).find((x) => x.title === e.title && Date.now() - Date.parse(x.at) < 14 * 864e5); if (twin) { r.videoId = twin.id; r.note = "It was already on the channel."; } }
  if (!r.videoId) { const f = await get(e.url, e.asset), u = await yt.upload(t, f, { title: e.title, description: e.description, tags: e.tags, lang: e.lang, category: c.category, privacy: e.private ? "private" : "public", madeForKids: c.madeForKids, aiLabel: c.aiLabel }, log); r.videoId = u.id; r.privacy = u.privacy; save(); }
  r.extras ||= {}; const extra = async (k, f) => { if (r.extras[k]?.ok || (r.extras[k]?.tries || 0) >= 3) return; const n = (r.extras[k]?.tries || 0) + 1; try { await f(); r.extras[k] = { ok: true, tries: n }; } catch (x) { r.extras[k] = { ok: false, tries: n, error: str(x.message, 240) }; console.log(`::warning::${k}: ${x.message}`); } save(); };
  const th = e.thumbs?.[e.bestThumb ?? 0]; if (th) await extra("thumbnail", async () => yt.setThumbnail(t, r.videoId, await get(th.url, th.asset)));
  if (e.srtUrl) await extra("captions", async () => yt.addCaptions(t, r.videoId, fs.readFileSync(await get(e.srtUrl, e.srtAsset), "utf8"), e.lang || "hi"));
  const s = await yt.videoStatus(t, r.videoId).catch(() => null); if (s) { r.privacy = s.privacy; if (s.problem) throw new Error(`YouTube turned the video down: ${s.problem}`); if (!e.private && s.privacy === "private") r.note = "YouTube kept this video Private. Check the app's API audit (SETUP.md)."; }
  return `https://www.youtube.com/watch?v=${r.videoId}`;
};
const attempt = async (c, e, save, targets, run) => {
  e.results ||= [];
  for (const key of targets) { let r = e.results.find((x) => x.account === key); if (!r) e.results.push((r = { account: key, platform: key.split(":")[0], tries: 0 })); if ((r.permalink && !Object.values(r.extras || {}).some((x) => !x.ok && x.tries < 3)) || r.tries >= MAX) continue; const first = !r.permalink; if (first) r.tries++; r.at = new Date().toISOString();
    try { const a = account(key); r.handle = a.handle; r.permalink = await run(a, r); r.error = null; mark(key, { expired: false, error: null }); console.log(`  Posted to ${r.handle}: ${r.permalink}`); }
    catch (x) { r.error = str(x.message, 300); if (x instanceof yt.LoginError || /expired|session has been invalidated/i.test(x.message)) { mark(key, { expired: true, error: r.error }); r.tries = Math.max(0, r.tries - 1); } console.log(`::warning::${c.id} → ${r.handle || key}: ${r.error}`); } save(); }
};
const unfinished = (e) => (e.results || []).some((r) => (!r.permalink && r.tries < MAX) || Object.values(r.extras || {}).some((x) => !x.ok && x.tries < 3));
const clip = async (c, e, k, save) => { const f = await get(k.url, k.asset); const keys = [...c.postsTo]; k.results ||= []; await attempt(c, k, save, keys, async (a) => a.platform === "youtube" ? yt.publishClip(a, f, { ...k, caption: `${k.caption || ""}\n\nPura video: ${e.results?.find((r) => r.platform === "youtube")?.permalink || ""}`.trim() }, { lang: e.lang, category: c.category, madeForKids: c.madeForKids, aiLabel: c.aiLabel, tags: e.tags }) : (await import(`./platforms/${a.platform}.mjs`)).publish(a, f, k.caption || k.title, (l) => console.log(`  [${a.handle}] ${l}`), { madeForKids: c.madeForKids })); k.postedAt ||= new Date().toISOString(); };

let failed = 0;
for (const id of now ? [now] : channelIds()) {
  const c = channel(id); if (!now && (c.status !== "active" || !c.posting.auto)) continue;
  const db = loadPosts(id), save = () => savePosts(id, db), date = localDate(), yts = c.postsTo.filter((k) => k.startsWith("youtube:")), run = (o) => { db.runs.push({ at: new Date().toISOString(), date, ...o }); if (!o.ok) failed++; };
  const go = async (item, slot, onTime) => { const e = { ...item, date, slot, onTime, postedAt: new Date().toISOString(), private: priv || undefined, results: [], views: {} }; db.posts.push(e); dropQueue(id, item.id); save(); console.log(`${id}: posting ${item.id}`); await attempt(c, e, save, yts, (a, r) => toYouTube(c, e, r, save)); const bad = e.results.filter((r) => !r.permalink); run({ kind: "post", slot, id: e.id, title: e.title, ok: !bad.length, error: bad.map((r) => `${r.handle || r.account}: ${r.error}`).join(" | ") || null });
    // Nothing went out anywhere and trying again can't help now: put it back, first in the queue.
    if (!e.results.some((r) => r.videoId || r.permalink) && bad.every((r) => /expired|not connected|isn't connected/i.test(r.error || ""))) { db.posts.splice(db.posts.indexOf(e), 1); putQueue(id, { ...item, order: -1 }); } };
  const queue = queueOf(id).filter((q) => !q.rejected), slots = slotsFor(db, date, c.posting);
  if (now) { const item = pick ? queue.find((q) => q.id === pick) : queue[0]; if (!yts.length) { console.error("::error::Connect this folder's YouTube channel first."); run({ kind: "post", slot: "manual", ok: false, error: "No YouTube channel is connected to this folder." }); } else if (!item) { console.error("::error::There is no finished video to post."); run({ kind: "post", slot: "manual", ok: false, error: "No finished video was ready to post." }); } else await go(item, "manual", false); save(); continue; }
  for (const e of db.posts.filter((e) => Date.now() - Date.parse(e.postedAt) < 3 * 864e5 && unfinished(e))) { console.log(`${id}: trying again for ${e.id}`); await attempt(c, e, save, e.results.map((r) => r.account), (a, r) => toYouTube(c, e, r, save)); }
  const m = localMinutes(), today = db.posts.filter((e) => e.date === date && e.slot !== "manual"), due = slots.filter((s) => m >= slotMinutes(s) && !today.some((e) => e.slot === s) && !db.runs.some((r) => r.date === date && r.slot === s && r.empty)), slot = due.at(-1);
  if (slot && yts.length) { const item = queue.find((q) => !c.approve || q.approved); if (item) await go(item, slot, m - slotMinutes(slot) <= 75); else { run({ kind: "post", slot, ok: false, empty: true, error: queue.length ? "A video is waiting for your approval." : `No video was ready at ${slot}.` }); failed--; } }
  // Clips: one a day after the video, at the folder's first time.
  if (c.clips) for (const e of db.posts.filter((e) => e.clips?.length && e.results?.some((r) => r.permalink)).slice(-6)) { const k = e.clips.find((q) => !q.postedAt || ((q.results || []).some((r) => !r.permalink && r.tries < MAX) && Date.now() - Date.parse(q.postedAt) < 2 * 864e5)); if (!k || (!k.postedAt && (e.clips.some((q) => q.postedAt && localDate(new Date(q.postedAt)) === date) || e.date === date || m < slotMinutes(c.posting.times[0])))) continue; await clip(c, e, k, save); save(); break; }
  save();
}
if (failed > 0) process.exitCode = 1;
