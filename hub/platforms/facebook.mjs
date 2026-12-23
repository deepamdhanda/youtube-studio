// Facebook Pages through Meta's official Reels Publishing API. The accounts come from the same Facebook login as
// Instagram (platforms/instagram.mjs), when that login allowed posting on Pages (pages_manage_posts).
// https://developers.facebook.com/docs/video-api/guides/reels-publishing/
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import { trackedBody, wait } from "../progress.mjs";
import { handleCallback as metaCallback } from "./instagram.mjs";

const VERSION = process.env.INSTAGRAM_API_VERSION || "v27.0";
const GRAPH = process.env.META_GRAPH || `https://graph.facebook.com/${VERSION}`;
const UPLOAD = process.env.META_UPLOAD || `https://rupload.facebook.com/video-upload/${VERSION}`;
const SCOPES = ["pages_show_list", "pages_read_engagement", "pages_manage_posts", "business_management"];

export const platform = {
  id: "facebook", name: "Facebook", ready: true,
  connect: {
    idLabel: "Meta App ID", secretLabel: "Meta App Secret",
    steps: [
      "Use the same Meta app as Instagram.",
      "In the app's permissions, add pages_manage_posts, and set the app to Live.",
      "In Facebook Login > Settings, add this to Valid OAuth Redirect URIs:",
      "Copy the App ID and App Secret from App settings > Basic and paste them below.",
      "Click Connect, log in with Facebook and tick every Page you want here.",
    ],
    note: "Apps you use only for your own Pages need no App Review.",
  },
};

export const postKey = (url) => url?.match(/\/(?:reel|videos)\/(\d+)/)?.[1] || null;
export const accountsFrom = (folders, stored = []) => stored.filter((a) => a.platform === "facebook").map((a) => ({ ...a, homeFolder: null, removable: true }));

export const authUrl = (creds, state, redirect) =>
  `https://www.facebook.com/${VERSION}/dialog/oauth?${new URLSearchParams({ client_id: creds.clientId, redirect_uri: redirect, state, scope: SCOPES.join(","), response_type: "code" })}`;
export const handleCallback = async (creds, query, redirect) => {
  const found = (await metaCallback(creds, query, redirect)).filter((a) => a.platform === "facebook");
  if (!found.length) throw new Error("Facebook didn't allow posting on your Pages. Allow every permission in the login, and check that the app has pages_manage_posts.");
  return found;
};

const call = (account) => {
  const scrub = (text) => String(text).split(account.token).join("<secret>");
  const readJson = async (res) => {
    const json = await res.json().catch(() => ({}));
    if (!res.ok || json.error) throw new Error(`Facebook said (${res.status}): ${scrub(json.error?.error_user_msg || json.error?.message || JSON.stringify(json))}`);
    return json;
  };
  const headers = { Authorization: `OAuth ${account.token}` };
  return {
    scrub,
    get: async (url, params = {}) => readJson(await fetch(`${url}?${new URLSearchParams(params)}`, { headers })),
    post: async (url, body) => readJson(await fetch(url, { method: "POST", headers: { ...headers, "Content-Type": "application/json" }, body: JSON.stringify(body) })),
    upload: (url, data, onProgress, gate) => fetch(url, { method: "POST", headers: { ...headers, offset: "0", file_size: String(data.length), "Content-Type": "application/octet-stream", "Content-Length": String(data.length) }, ...trackedBody(data, onProgress, gate) }),
  };
};

const linkOf = (id, permalink) => (permalink ? new URL(permalink, "https://www.facebook.com").href : `https://www.facebook.com/reel/${id}/`);

/** Profile + the Page's reels with views and likes. Keyed by reel id. */
export const fetchAccount = async (account) => {
  const api = call(account);
  const page = await api.get(`${GRAPH}/${account.accountId}`, { fields: "id,name,followers_count,link,picture.type(large){url}" });
  const posts = {};
  let calls = 1, after = null;
  do {
    const list = await api.get(`${GRAPH}/${account.accountId}/video_reels`, { fields: "id,permalink_url,created_time,description,views,likes.limit(0).summary(true),comments.limit(0).summary(true)", limit: "50", ...(after ? { after } : {}) });
    calls++;
    for (const v of list.data || []) posts[v.id] = { mediaId: v.id, permalink: linkOf(v.id, v.permalink_url), at: v.created_time, type: "REELS", caption: v.description || "", metrics: { views: v.views ?? 0, likes: v.likes?.summary?.total_count ?? 0, comments: v.comments?.summary?.total_count ?? 0 } };
    after = list.paging?.next ? list.paging.cursors?.after : null;
  } while (after && calls < 10);
  return { profile: { handle: page.name, name: page.name, website: page.link, followers: page.followers_count, mediaCount: Object.keys(posts).length, picture: page.picture?.data?.url || null }, posts, apiCalls: calls };
};

/** Views of one reel. */
export const reelViews = async (account, permalink) => ({ views: (await call(account).get(`${GRAPH}/${postKey(permalink)}`, { fields: "views" })).views ?? 0 });

/** Facebook takes reels of 3 to 90 seconds. */
const problemWith = (file) => {
  const r = spawnSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", file], { encoding: "utf8" });
  const s = Number(r.stdout);
  return r.status === 0 && s && (s < 3 || s > 90) ? `this reel is ${s.toFixed(0)} seconds; Facebook takes 3 to 90` : null;
};

/** Uploads the file, publishes it on the Page, waits until Facebook has processed it. Returns the link. */
export const publish = async (account, file, caption, log, opts = {}) => {
  const api = call(account);
  const gate = opts.gate || (async () => {});
  await gate();
  const bad = problemWith(file);
  if (bad) throw new Error(`Not posted: ${bad}.`);
  await checkLogin(account);
  const data = fs.readFileSync(file);
  let videoId = null, lastError = "";
  for (let attempt = 1; attempt <= 3 && !videoId; attempt++) {
    await gate();
    const { video_id: id } = await api.post(`${GRAPH}/${account.accountId}/video_reels`, { upload_phase: "start" });
    log(`Uploading ${(data.length / 1048576).toFixed(1)} MB to the Facebook Page ${account.handle}…`);
    const res = await api.upload(`${UPLOAD}/${id}`, data, opts.onProgress, gate);
    const sent = await res.json().catch(() => ({}));
    if (res.ok && sent.success === true) { videoId = id; break; }
    lastError = `(${res.status}) ${api.scrub(JSON.stringify(sent))}`;
    log(`Upload try ${attempt} refused${attempt < 3 ? ", retrying…" : "."}`);
    if (attempt < 3) await wait(attempt * 15000, gate);
  }
  if (!videoId) throw new Error(`Upload refused 3 times. Last error ${lastError}`);
  // Last moment to pause or cancel: after this call Facebook publishes the reel as soon as it is processed.
  await gate();
  opts.goingLive?.();
  await api.post(`${GRAPH}/${account.accountId}/video_reels`, { upload_phase: "finish", video_id: videoId, video_state: "PUBLISHED", description: caption });
  log("Uploaded. Facebook is processing the video…");
  // From here the reel is accepted. Only a clear "error" from Facebook is a failure: a slow or unreadable status is not,
  // because trying again would post the reel twice.
  for (let i = 0; i < 20; i++) {
    await wait(15000);
    let s;
    try { s = (await api.get(`${GRAPH}/${videoId}`, { fields: "status" })).status || {}; } catch (e) { log(`Status not readable yet: ${e.message}`); continue; }
    const failed = [s.uploading_phase, s.processing_phase, s.publishing_phase].find((p) => p?.status === "error");
    if (failed || ["error", "upload_failed", "expired"].includes(s.video_status)) throw new Error(`Facebook couldn't process the video: ${failed?.error?.message || failed?.errors?.[0]?.message || s.video_status}`);
    if (s.publishing_phase?.publish_status === "published" || /^complete/.test(s.publishing_phase?.status || "")) break;
    log(`Processing: ${s.video_status || "waiting"}`);
  }
  let permalink = null;
  try { permalink = (await api.get(`${GRAPH}/${videoId}`, { fields: "permalink_url" })).permalink_url; } catch {}
  return postKey(permalink) ? linkOf(videoId, permalink) : linkOf(videoId);
};

/** Login check: one light read of the Page with its token. */
export const checkLogin = async (account) => {
  const who = await call(account).get(`${GRAPH}/me`, { fields: "id,name" });
  if (String(who.id) !== String(account.accountId)) throw new Error(`Token belongs to ${who.name}, not ${account.handle}.`);
};
