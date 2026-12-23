// Instagram through Meta's official API with Facebook Login, the same way the studios' own tool posts.
// Tokens stay on this Mac: they are read from each studio's .env and never sent to the browser.
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import { trackedBody, wait } from "../progress.mjs";

const VERSION = process.env.INSTAGRAM_API_VERSION || "v27.0";
const GRAPH = process.env.META_GRAPH || `https://graph.facebook.com/${VERSION}`;
const UPLOAD = process.env.META_UPLOAD || `https://rupload.facebook.com/ig-api-upload/${VERSION}`;
const METRICS = ["views", "reach", "likes", "comments", "shares", "saved", "total_interactions", "ig_reels_avg_watch_time"];

const SCOPES = ["instagram_basic", "instagram_content_publish", "pages_show_list", "pages_read_engagement", "instagram_manage_insights", "business_management"];

export const platform = {
  id: "instagram", name: "Instagram", ready: true,
  connect: {
    idLabel: "Meta App ID", secretLabel: "Meta App Secret",
    steps: [
      "The Instagram account must be a Professional (Creator or Business) account linked to a Facebook Page.",
      "Open developers.facebook.com/apps and choose your app, or create one: use case Other, type Business, then add Instagram > API setup with Facebook login.",
      "In Facebook Login > Settings, add this to Valid OAuth Redirect URIs:",
      "Copy the App ID and App Secret from App settings > Basic and paste them below.",
      "Click Connect, log in with Facebook and tick every Page and Instagram account you want here. All of them get added.",
    ],
    note: "Apps you use only for your own accounts need no App Review.",
  },
};

const clean = (s) => (s || "").replace(/^@/, "").toLowerCase();
export const shortcode = (permalink) => permalink?.match(/\/(?:reel|p)\/([^/?#]+)/)?.[1] || null;
export const postKey = shortcode;

/** Connected accounts: every studio .env that holds a long-lasting token, plus accounts connected from the browser. */
export const accountsFrom = (folders, stored = []) => {
  const byKey = new Map();
  for (const f of folders) {
    const { INSTAGRAM_USERNAME: user, INSTAGRAM_ACCESS_TOKEN: token, INSTAGRAM_ACCOUNT_ID: accountId } = f.env;
    if (!user || !token || !accountId) continue;
    const key = `instagram:${clean(user)}`;
    if (!byKey.has(key)) byKey.set(key, { key, platform: "instagram", handle: user.replace(/^@/, ""), accountId, token, homeFolder: f.name });
  }
  for (const a of stored.filter((s) => s.platform === "instagram")) if (!byKey.has(a.key)) byKey.set(a.key, { ...a, homeFolder: null, removable: true });
  return [...byKey.values()];
};

/** Facebook Login: step 1, the address to send the browser to. */
export const authUrl = (creds, state, redirect) =>
  `https://www.facebook.com/${VERSION}/dialog/oauth?${new URLSearchParams({ client_id: creds.clientId, redirect_uri: redirect, state, scope: SCOPES.join(","), response_type: "code" })}`;

/** Facebook Login: step 2. Swaps the code for a long-lasting token and returns every Instagram account behind the user's Pages. */
export const handleCallback = async (creds, query, redirect) => {
  const q = (o) => new URLSearchParams(o);
  const read = async (res) => { const j = await res.json().catch(() => ({})); if (!res.ok || j.error) throw new Error(j.error?.message || `Facebook said ${res.status}`); return j; };
  const short = await read(await fetch(`${GRAPH}/oauth/access_token?${q({ client_id: creds.clientId, client_secret: creds.clientSecret, redirect_uri: redirect, code: query.code })}`));
  const long = await read(await fetch(`${GRAPH}/oauth/access_token?${q({ grant_type: "fb_exchange_token", client_id: creds.clientId, client_secret: creds.clientSecret, fb_exchange_token: short.access_token })}`));
  const pages = [];
  let next = `${GRAPH}/me/accounts?${q({ fields: "id,name,access_token,instagram_business_account{id,username}", limit: "100", access_token: long.access_token })}`;
  while (next) { const page = await read(await fetch(next)); pages.push(...(page.data || [])); next = page.paging?.next; }
  const found = pages.filter((p) => p.instagram_business_account?.username);
  if (!found.length) throw new Error(`None of your Facebook Pages (${pages.map((p) => p.name).join(", ") || "none found"}) has an Instagram Professional account linked.`);
  // The same login can post on the Facebook Pages too, when it allowed pages_manage_posts.
  let granted = [];
  try { granted = ((await read(await fetch(`${GRAPH}/me/permissions?${q({ access_token: long.access_token })}`))).data || []).filter((x) => x.status === "granted").map((x) => x.permission); } catch {}
  const connectedAt = new Date().toISOString();
  return found.flatMap((p) => {
    const ig = { key: `instagram:${clean(p.instagram_business_account.username)}`, platform: "instagram",
      handle: p.instagram_business_account.username, accountId: p.instagram_business_account.id, token: p.access_token, page: p.name, connectedAt };
    return granted.includes("pages_manage_posts") ? [ig, { key: `facebook:${p.id}`, platform: "facebook", handle: p.name, accountId: p.id, token: p.access_token, instagram: ig.handle, connectedAt }] : [ig];
  });
};

/**
 * A token pasted by hand (from Graph API Explorer or anywhere else). A short user token is swapped for a
 * long-lasting one when the app details are saved; then every Instagram account behind it is listed, each with
 * its own Page token. A Page token pasted directly gives just that Page's account.
 */
export const fromToken = async (creds, pasted) => {
  const q = (o) => new URLSearchParams(o);
  const token = String(pasted || "").trim().replace(/^Bearer\s+/i, "");
  if (!/^[A-Za-z0-9]{40,}$/.test(token)) throw new Error("That doesn't look like a Facebook access token (it usually starts with EAA).");
  const scrub = (t) => String(t).split(token).join("<secret>");
  const read = async (res) => { const j = await res.json().catch(() => ({})); if (!res.ok || j.error) throw new Error(scrub(j.error?.message || `Facebook said ${res.status}`)); return j; };
  let long = token;
  let swapped = false;
  if (creds?.clientId && creds?.clientSecret) {
    try {
      const j = await read(await fetch(`${GRAPH}/oauth/access_token?${q({ grant_type: "fb_exchange_token", client_id: creds.clientId, client_secret: creds.clientSecret, fb_exchange_token: token })}`));
      if (j.access_token) { long = j.access_token; swapped = true; }
    } catch {} // a token from another app can't be swapped; it is used as it is
  }
  const expiry = async (t) => {
    const app = creds?.clientId && creds?.clientSecret ? `${creds.clientId}|${creds.clientSecret}` : t; // without app details, a token can inspect itself
    try {
      const d = (await read(await fetch(`${GRAPH}/debug_token?${q({ input_token: t, access_token: app })}`))).data || {};
      return { expiresAt: d.expires_at ? d.expires_at * 1000 : 0, type: d.type || null, valid: d.is_valid !== false };
    } catch { return null; }
  };
  const me = await read(await fetch(`${GRAPH}/me?${q({ fields: "id,name", access_token: long })}`));
  let pages = [];
  let pageToken = false;
  try {
    let next = `${GRAPH}/me/accounts?${q({ fields: "id,name,access_token,instagram_business_account{id,username,profile_picture_url,followers_count}", limit: "100", access_token: long })}`;
    while (next) { const page = await read(await fetch(next)); pages.push(...(page.data || [])); next = page.paging?.next; }
  } catch {
    // A Page token has no /me/accounts: the token is that Page.
    const pg = await read(await fetch(`${GRAPH}/me?${q({ fields: "id,name,instagram_business_account{id,username,profile_picture_url,followers_count}", access_token: long })}`));
    pages = [{ ...pg, access_token: long }];
    pageToken = true;
  }
  const found = pages.filter((p) => p.instagram_business_account?.username);
  if (!found.length) throw new Error(`No Instagram Professional account is linked to ${pages.length ? `these Pages: ${pages.map((p) => p.name).join(", ")}` : "any Page this token can see"}. Link it in Instagram settings, or tick the Page when you make the token.`);
  const exp = await expiry(found[0].access_token);
  return {
    owner: me.name, swapped, pageToken, canSwap: !!(creds?.clientId && creds?.clientSecret), expiresAt: exp ? exp.expiresAt : null,
    accounts: found.map((p) => ({
      key: `instagram:${clean(p.instagram_business_account.username)}`, platform: "instagram",
      handle: p.instagram_business_account.username, accountId: p.instagram_business_account.id, token: p.access_token, page: p.name,
      picture: p.instagram_business_account.profile_picture_url || null, followers: p.instagram_business_account.followers_count ?? null,
      connectedAt: new Date().toISOString(),
    })),
  };
};

const call = (account) => {
  const scrub = (text) => String(text).split(account.token).join("<secret>");
  const readJson = async (res) => {
    const json = await res.json().catch(() => ({}));
    if (!res.ok || json.error) throw new Error(`Instagram said (${res.status}): ${scrub(json.error?.message || JSON.stringify(json))}`);
    return json;
  };
  const auth = (scheme = "OAuth") => ({ Authorization: `${scheme} ${account.token}` });
  return {
    scrub,
    get: async (url, params = {}) => readJson(await fetch(`${url}?${new URLSearchParams(params)}`, { headers: auth() })),
    getUrl: async (url) => readJson(await fetch(url, { headers: auth() })),
    post: async (url, body, scheme) => readJson(await fetch(url, { method: "POST", headers: { ...auth(scheme), "Content-Type": "application/json" }, body: JSON.stringify(body) })),
    upload: (url, data, onProgress, gate) => fetch(url, { method: "POST", headers: { ...auth(), offset: "0", file_size: String(data.length), "Content-Length": String(data.length) }, ...trackedBody(data, onProgress, gate) }),
  };
};

/** Profile + every reel on the account, each with its insights. Keyed by permalink shortcode. */
export const fetchAccount = async (account) => {
  const api = call(account);
  const profile = await api.get(`${GRAPH}/${account.accountId}`, { fields: "username,name,biography,website,followers_count,media_count,profile_picture_url" });
  if (clean(profile.username) !== clean(account.handle)) throw new Error(`Token belongs to @${profile.username}, not @${account.handle}.`);
  const media = [];
  let next = `${GRAPH}/${account.accountId}/media?${new URLSearchParams({ fields: "id,permalink,timestamp,like_count,comments_count,media_product_type,thumbnail_url,caption", limit: "50" })}`;
  while (next && media.length < 500) {
    const page = await api.getUrl(next);
    media.push(...(page.data || []));
    next = page.paging?.next;
  }
  const posts = {};
  await Promise.all(media.map(async (m) => {
    const metrics = { likes: m.like_count ?? 0, comments: m.comments_count ?? 0 };
    if (m.media_product_type === "REELS") {
      try {
        const ins = await api.get(`${GRAPH}/${m.id}/insights`, { metric: METRICS.join(",") });
        for (const row of ins.data || []) metrics[row.name] = row.values?.[0]?.value ?? row.total_value?.value ?? 0;
      } catch (e) { metrics.error = e.message; }
    }
    posts[shortcode(m.permalink)] = { mediaId: m.id, permalink: m.permalink, at: m.timestamp, type: m.media_product_type, thumbnail: m.thumbnail_url, caption: m.caption || "", metrics };
  }));
  // Meta's publishing limit: API posts used in the last 24 hours out of the allowed number.
  let quota = null;
  try {
    const lim = (await api.get(`${GRAPH}/${account.accountId}/content_publishing_limit`, { fields: "quota_usage,config" })).data?.[0];
    if (lim) quota = { used: lim.quota_usage ?? 0, total: lim.config?.quota_total ?? null };
  } catch {}
  return { profile: { handle: profile.username, name: profile.name, bio: profile.biography, website: profile.website, followers: profile.followers_count, mediaCount: profile.media_count, picture: profile.profile_picture_url, quota }, posts, apiCalls: 3 + Math.ceil(media.length / 50) + media.length };
};

/** Checks the file against Meta's published Reel specifications. Returns a list of problems. */
export const checkReel = (file, caption) => {
  const problems = [];
  if (!file || !fs.existsSync(file)) return ["the video file is missing, render it first"];
  const probe = spawnSync("ffprobe", ["-v", "error", "-show_format", "-show_streams", "-of", "json", file], { encoding: "utf8" });
  if (probe.status !== 0) return ["ffprobe could not read the video"];
  const info = JSON.parse(probe.stdout);
  const video = info.streams.find((s) => s.codec_type === "video");
  const audio = info.streams.find((s) => s.codec_type === "audio");
  const seconds = +info.format.duration;
  const [n, d] = video.r_frame_rate.split("/").map(Number);
  if (!["h264", "hevc"].includes(video.codec_name)) problems.push(`video codec is ${video.codec_name}, needs H.264 or HEVC`);
  if (!["yuv420p", "yuvj420p"].includes(video.pix_fmt)) problems.push(`pixel format is ${video.pix_fmt}, needs 4:2:0`);
  if (n / d < 23 || n / d > 60) problems.push(`frame rate is ${n / d}, needs 23-60`);
  if (seconds < 3 || seconds > 900) problems.push(`length is ${seconds.toFixed(1)} s, needs 3 s to 15 min`);
  if (+info.format.size > 300 * 1024 * 1024) problems.push("file is over 300 MB");
  if ((+info.format.bit_rate || 0) / 1e6 > 25) problems.push("bitrate is over 25 Mbps");
  if (!audio) problems.push("there is no audio track");
  else if (audio.codec_name !== "aac") problems.push(`audio codec is ${audio.codec_name}, needs AAC`);
  if (!caption) problems.push("there is no caption (post.md is missing its Caption section)");
  if (caption.length > 2200) problems.push(`caption is ${caption.length} characters, maximum 2200`);
  if ((caption.match(/#\S+/g) || []).length > 30) problems.push("caption has over 30 hashtags");
  if (/yourhandle/i.test(caption)) problems.push("caption still has the placeholder handle");
  return problems;
};

/** Uploads the local file, waits for processing, publishes. Calls log() with progress. Returns the permalink. */
export const publish = async (account, file, caption, log, opts = {}) => {
  const api = call(account);
  const gate = opts.gate || (async () => {});
  await gate();
  const who = await api.get(`${GRAPH}/${account.accountId}`, { fields: "username" });
  if (clean(who.username) !== clean(account.handle)) throw new Error(`Token belongs to @${who.username}, not @${account.handle}. Nothing posted.`);
  const data = fs.readFileSync(file);
  let containerId;
  let uploaded = false;
  let lastError = "";
  // Meta's upload server sometimes refuses a good file and may then lock that container, so retry and use fresh containers.
  for (let slot = 1; slot <= 3 && !uploaded; slot++) {
    await gate();
    containerId = (await api.post(`${GRAPH}/${account.accountId}/media`, { media_type: "REELS", upload_type: "resumable", caption, share_to_feed: true }, "Bearer")).id;
    log(`Uploading ${(data.length / 1048576).toFixed(1)} MB to @${account.handle}…`);
    for (let attempt = 1; attempt <= 3; attempt++) {
      const res = await api.upload(`${UPLOAD}/${containerId}`, data, opts.onProgress, gate);
      const sent = await res.json().catch(() => ({}));
      if (res.ok && sent.success === true) { uploaded = true; break; }
      lastError = `(${res.status}) ${api.scrub(JSON.stringify(sent))}`;
      if (lastError.includes("not in the status")) {
        const now = (await api.get(`${GRAPH}/${containerId}`, { fields: "status_code" })).status_code;
        if (now === "IN_PROGRESS" || now === "FINISHED") uploaded = true;
        break;
      }
      log(`Upload try ${attempt} refused, retrying…`);
      if (attempt < 3) await wait(attempt * 20000, gate);
    }
  }
  if (!uploaded) throw new Error(`Upload refused 3 times. Last error ${lastError}`);
  log("Uploaded. Instagram is processing the video (up to 5 minutes)…");
  let status = "IN_PROGRESS";
  for (let i = 0; i < 10 && status === "IN_PROGRESS"; i++) {
    await wait(30000, gate);
    status = (await api.get(`${GRAPH}/${containerId}`, { fields: "status_code" })).status_code;
    log(`Processing: ${status.toLowerCase().replace("_", " ")}`);
  }
  if (status !== "FINISHED") throw new Error(`Processing ended at ${status}. Nothing is live.`);
  // Last moment to pause or cancel: after this call the reel is live.
  await gate();
  opts.goingLive?.();
  const post = await api.post(`${GRAPH}/${account.accountId}/media_publish`, { creation_id: containerId });
  return (await api.get(`${GRAPH}/${post.id}`, { fields: "permalink" })).permalink;
};

/** Login check: one light read of the account with its token. */
export const checkLogin = async (account) => {
  const who = await call(account).get(`${GRAPH}/${account.accountId}`, { fields: "username" });
  if (clean(who.username) !== clean(account.handle)) throw new Error(`Token belongs to @${who.username}, not @${account.handle}.`);
};
