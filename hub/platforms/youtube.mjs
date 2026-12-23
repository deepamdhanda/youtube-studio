// YouTube: login, upload (in pieces, so a dropped connection carries on), thumbnail, captions, numbers.
// The addresses can be pointed at a fake server for tests.
import fs from "node:fs";
import { needKey, str } from "../lib.mjs";
const API = () => process.env.YT_API || "https://www.googleapis.com", OAUTH = () => process.env.YT_OAUTH || "https://oauth2.googleapis.com", AN = () => process.env.YT_ANALYTICS || "https://youtubeanalytics.googleapis.com", REP = () => process.env.YT_REPORTING || "https://youtubereporting.googleapis.com";
export const SCOPES = ["youtube.upload", "youtube.force-ssl", "youtube.readonly", "yt-analytics.readonly"].map((s) => `https://www.googleapis.com/auth/${s}`);
export class LoginError extends Error {}
const why = (j, status) => { const e = j?.error?.errors?.[0]?.reason || j?.error?.status || j?.error, m = str(j?.error?.message || j?.error_description || "", 220).replace(/<[^>]+>/g, "");
  if (e === "quotaExceeded" || e === "dailyLimitExceeded") return "YouTube's daily limit for the app is used up. It resets at midnight Pacific time (about 12:30 or 1:30 pm in India).";
  if (e === "uploadLimitExceeded") return "This channel has uploaded as many videos as YouTube allows for today. Trying again later."; if (e === "youtubeSignupRequired") return "This Google account has no YouTube channel yet. Create the channel first."; if (e === "forbidden" && /thumbnail/i.test(m)) return "YouTube doesn't allow custom thumbnails on this channel yet. Verify a phone number at youtube.com/verify.";
  if (e === "insufficientPermissions" || /insufficient.*scope/i.test(m)) return "This login is missing a permission. Press Reconnect and leave every box ticked."; return m || (typeof e === "string" ? e : "") || `HTTP ${status}`; };
const post = async (url, form) => { const r = await fetch(url, { method: "POST", body: new URLSearchParams(form), signal: AbortSignal.timeout(30000) }); return { r, j: await r.json().catch(() => ({})) }; };
export const token = async (a) => {
  const { r, j } = await post(`${OAUTH()}/token`, { client_id: needKey("GOOGLE_CLIENT_ID"), client_secret: needKey("GOOGLE_CLIENT_SECRET"), refresh_token: a.refreshToken, grant_type: "refresh_token" });
  if (!r.ok) throw j.error === "invalid_grant" ? new LoginError("The YouTube login has expired. Press Reconnect in More → Accounts.") : new Error(`Google didn't accept the login: ${why(j, r.status)}`); return j.access_token;
};
const call = async (t, path, { method = "GET", q = {}, body, base = API() } = {}) => { const u = new URL(base + path); for (const [k, v] of Object.entries(q)) if (v != null) u.searchParams.set(k, v); for (let i = 1; ; i++) { const r = await fetch(u, { method, headers: { authorization: `Bearer ${t}`, ...(body ? { "content-type": "application/json" } : {}) }, body: body ? JSON.stringify(body) : undefined, signal: AbortSignal.timeout(60000) }).catch((e) => ({ ok: false, status: 599, json: async () => ({ error: { message: e.message } }) })); const j = await r.json().catch(() => ({})); if (r.ok) return j; if (r.status >= 500 && i < 4) { await new Promise((z) => setTimeout(z, i * 3000)); continue; } throw Object.assign(new Error(why(j, r.status)), { status: r.status }); } };

/** Finishes a login: returns the channel(s) this Google account picked. */
export const handleCallback = async ({ code }, redirect) => {
  const { r, j } = await post(`${OAUTH()}/token`, { code, client_id: needKey("GOOGLE_CLIENT_ID"), client_secret: needKey("GOOGLE_CLIENT_SECRET"), redirect_uri: redirect, grant_type: "authorization_code" });
  if (!r.ok) throw new Error(`Google didn't accept the login: ${why(j, r.status)}`); if (!j.refresh_token) throw new Error("Google didn't give a lasting login. Remove this app at myaccount.google.com/connections, then connect again.");
  const scopes = String(j.scope || "").split(" "), c = await call(j.access_token, "/youtube/v3/channels", { q: { part: "snippet,statistics,status", mine: "true" } }); if (!c.items?.length) throw new Error("This Google account has no YouTube channel yet. Create the channel first, then connect it.");
  if (!scopes.some((s) => s.endsWith("youtube.upload"))) throw new Error('The box "Manage your YouTube videos" wasn\'t ticked. Connect again and tick every box.');
  return c.items.map((x) => ({ key: `youtube:${x.id}`, platform: "youtube", channelId: x.id, handle: x.snippet.customUrl?.replace(/^@/, "") || x.snippet.title, name: x.snippet.title, refreshToken: j.refresh_token, missing: SCOPES.filter((s) => !scopes.includes(s)).map((s) => s.split("/").pop()), longUploads: x.status?.longUploadsStatus || null, at: new Date().toISOString() }));
};
/** The last uploads, to never post the same video twice. */
export const recent = async (t, channelId) => { const j = await call(t, "/youtube/v3/playlistItems", { q: { part: "snippet", playlistId: channelId.replace(/^UC/, "UU"), maxResults: 25 } }).catch((e) => { if (e.status === 404) return { items: [] }; throw e; }); return (j.items || []).map((x) => ({ id: x.snippet.resourceId?.videoId, title: x.snippet.title, at: x.snippet.publishedAt })); };

const CHUNK = 32 * 1024 * 1024;
export const upload = async (t, file, m, log = () => {}) => {
  const size = fs.statSync(file).size, meta = { snippet: { title: m.title.slice(0, 100), description: m.description.slice(0, 4900), tags: m.tags, categoryId: String(m.category || 27), defaultLanguage: m.lang, defaultAudioLanguage: m.lang }, status: { privacyStatus: m.privacy || "public", selfDeclaredMadeForKids: !!m.madeForKids, containsSyntheticMedia: !!m.aiLabel, embeddable: true, license: "youtube" }, paidProductPlacementDetails: { hasPaidProductPlacement: false } };
  const s = await fetch(`${API()}/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status,paidProductPlacementDetails&notifySubscribers=true`, { method: "POST", headers: { authorization: `Bearer ${t}`, "content-type": "application/json", "x-upload-content-length": String(size), "x-upload-content-type": "video/mp4" }, body: JSON.stringify(meta), signal: AbortSignal.timeout(60000) });
  if (!s.ok) throw new Error(why(await s.json().catch(() => ({})), s.status)); const where = s.headers.get("location"); if (!where) throw new Error("YouTube didn't open an upload."); const fd = fs.openSync(file, "r");
  try { let at = 0, tries = 0, shown = -1; for (;;) {
    const len = Math.min(CHUNK, size - at), buf = Buffer.alloc(len); fs.readSync(fd, buf, 0, len, at);
    let r = await fetch(where, { method: "PUT", headers: { "content-length": String(len), "content-range": `bytes ${at}-${at + len - 1}/${size}` }, body: buf, signal: AbortSignal.timeout(900000) }).catch(() => ({ status: 599 }));
    if (r.status >= 500) { if (++tries > 8) throw new Error("The upload to YouTube kept breaking off."); await new Promise((z) => setTimeout(z, Math.min(60000, 1000 * 2 ** tries) * (process.env.FAST_RETRY ? 0.01 : 1))); r = await fetch(where, { method: "PUT", headers: { "content-length": "0", "content-range": `bytes */${size}` } }).catch(() => ({ status: 599 })); if (r.status >= 500) continue; }
    if (r.status === 308) { const g = /-(\d+)$/.exec(r.headers.get("range") || ""); at = g ? +g[1] + 1 : 0; const pc = Math.floor((at / size) * 10); if (pc !== shown) { shown = pc; log(`uploading ${pc * 10} %`); } continue; }
    const j = await r.json().catch(() => ({})); if (r.status === 200 || r.status === 201) return { id: j.id, privacy: j.status?.privacyStatus }; throw new Error(why(j, r.status));
  } } finally { fs.closeSync(fd); }
};
export const setThumbnail = async (t, id, file) => { const r = await fetch(`${API()}/upload/youtube/v3/thumbnails/set?videoId=${id}&uploadType=media`, { method: "POST", headers: { authorization: `Bearer ${t}`, "content-type": "image/jpeg" }, body: fs.readFileSync(file), signal: AbortSignal.timeout(120000) }); if (!r.ok) throw new Error(why(await r.json().catch(() => ({})), r.status)); };
export const addCaptions = async (t, id, srt, lang, name = "") => { const b = `yts${Date.now()}`, body = Buffer.from(`--${b}\r\ncontent-type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify({ snippet: { videoId: id, language: lang, name, isDraft: false } })}\r\n--${b}\r\ncontent-type: application/x-subrip\r\n\r\n${srt}\r\n--${b}--\r\n`); const r = await fetch(`${API()}/upload/youtube/v3/captions?uploadType=multipart&part=snippet`, { method: "POST", headers: { authorization: `Bearer ${t}`, "content-type": `multipart/related; boundary=${b}` }, body, signal: AbortSignal.timeout(120000) }); if (!r.ok) { const j = await r.json().catch(() => ({})); if (j.error?.errors?.[0]?.reason === "captionExists") return; throw new Error(why(j, r.status)); } };
export const videoStatus = async (t, id) => { const x = (await call(t, "/youtube/v3/videos", { q: { part: "status,processingDetails", id } })).items?.[0]; return x ? { privacy: x.status.privacyStatus, upload: x.status.uploadStatus, problem: x.status.rejectionReason || x.status.failureReason || null } : null; };
/** Shorts: the same upload, short and vertical. Used by the clips option. */
export const publishClip = async (a, file, clip, opts) => { const t = await token(a), old = (await recent(t, a.channelId)).find((x) => x.title === clip.title.slice(0, 100)); return `https://www.youtube.com/shorts/${old?.id || (await upload(t, file, { ...opts, title: clip.title, description: clip.caption || clip.title, tags: opts.tags || [] })).id}`; };

// ---------- numbers ----------
export const channelNumbers = async (t) => { const x = (await call(t, "/youtube/v3/channels", { q: { part: "statistics", mine: "true" } })).items?.[0]?.statistics || {}; return { subscribers: +x.subscriberCount || 0, views: +x.viewCount || 0, videos: +x.videoCount || 0 }; };
export const videoCounts = async (t, ids) => { const out = {}; for (let i = 0; i < ids.length; i += 50) for (const x of (await call(t, "/youtube/v3/videos", { q: { part: "statistics,status", id: ids.slice(i, i + 50).join(",") } })).items || []) out[x.id] = { views: +x.statistics.viewCount || 0, likes: +x.statistics.likeCount || 0, comments: +x.statistics.commentCount || 0, privacy: x.status?.privacyStatus }; return out; };
const report = (t, q) => call(t, "/v2/reports", { base: AN(), q: { ids: "channel==MINE", ...q } });
export const videoAnalytics = async (t, id, from, to) => {
  const a = await report(t, { startDate: from, endDate: to, filters: `video==${id}`, metrics: "views,estimatedMinutesWatched,averageViewDuration,averageViewPercentage,subscribersGained,shares" }), row = a.rows?.[0]; if (!row) return null;
  const o = Object.fromEntries(a.columnHeaders.map((h, i) => [h.name, row[i]])), k = await report(t, { startDate: from, endDate: to, filters: `video==${id}`, dimensions: "elapsedVideoTimeRatio", metrics: "audienceWatchRatio", sort: "elapsedVideoTimeRatio" }).catch(() => ({}));
  return { watchMinutes: o.estimatedMinutesWatched, averageSeconds: o.averageViewDuration, averagePercent: o.averageViewPercentage, subscribersGained: o.subscribersGained, shares: o.shares, retention: (k.rows || []).map(([x, y]) => [+(+x).toFixed(2), +(+y).toFixed(3)]) };
};
/** Click-through rate comes only in YouTube's daily report files. The first call orders them; they start arriving a day or two later. */
export const reach = async (t, a, since) => {
  const b = REP(), jobs = (await call(t, "/v1/jobs", { base: b })).jobs || []; let job = jobs.find((j) => j.reportTypeId === "channel_reach_basic_a1"); if (!job) { job = await call(t, "/v1/jobs", { base: b, method: "POST", body: { reportTypeId: "channel_reach_basic_a1", name: "Thumbnail clicks" } }); return { waiting: true, days: {} }; }
  const list = ((await call(t, `/v1/jobs/${job.id}/reports`, { base: b, q: { createdAfter: since || undefined, pageSize: 100 } })).reports || []).sort((x, y) => x.createTime.localeCompare(y.createTime)), days = {}; let last = since;
  for (const r of list.slice(0, 60)) { const f = await fetch(r.downloadUrl, { headers: { authorization: `Bearer ${t}` }, signal: AbortSignal.timeout(60000) }); if (!f.ok) break; const [h, ...rows] = (await f.text()).trim().split(/\r?\n/).map((l) => l.split(",")); const c = (n) => h.indexOf(n); for (const x of rows) { const v = x[c("video_id")], d = x[c("date")], im = +x[c("video_thumbnail_impressions")] || 0, ct = +x[c("video_thumbnail_impressions_ctr")] || 0; if (v) { const q = ((days[v] ||= {})[`${d}-${r.id}`] ||= { d, im: 0, cl: 0 }); q.im += im; q.cl += im * ct; } } last = r.createTime; }
  for (const v of Object.keys(days)) days[v] = Object.values(days[v]); return { waiting: !list.length && !since, days, last };
};
