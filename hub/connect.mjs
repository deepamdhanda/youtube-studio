// Finishes a login started in the app. CODE, STATE, REDIRECT, PLATFORM, CHANNEL come in as env. Tokens are stored encrypted.
import { publish } from "./accounts.mjs";
import { channelIds, channel, keys, loadAccounts, mergeAccounts, needKey, readJson, saveAccounts, saveChannel, str, writeJson } from "./lib.mjs";
const { REDIRECT, CHANNEL } = process.env, CODE = process.env.CODE || readJson(process.env.GITHUB_EVENT_PATH || "none", {}).inputs?.code, state = String(process.env.STATE || "").replace(/[^a-z0-9]/gi, "").slice(0, 40) || "unknown", yt = process.env.PLATFORM !== "meta";
const result = (o) => writeJson(`db/connect/${state}.json`, { at: new Date().toISOString(), ...o });
try {
  if (process.env.REMOVE) { const l = loadAccounts().filter((a) => a.key !== process.env.REMOVE); saveAccounts(l); publish(l); for (const id of channelIds()) { const c = channel(id); if (c.postsTo.includes(process.env.REMOVE)) saveChannel(id, { postsTo: c.postsTo.filter((k) => k !== process.env.REMOVE) }); } result({ ok: true, removed: process.env.REMOVE }); process.exit(0); }
  if (!CODE) throw new Error("No login code came back.");
  const mod = await import(`./platforms/${yt ? "youtube" : "instagram"}.mjs`), found = yt ? await mod.handleCallback({ code: CODE }, REDIRECT) : await mod.handleCallback({ clientId: needKey("META_APP_ID"), clientSecret: needKey("META_APP_SECRET") }, { code: CODE }, REDIRECT); void keys;
  const before = loadAccounts(), had = new Set(before.map((a) => a.key)), all = mergeAccounts(before, found.map((a) => ({ ...a, at: new Date().toISOString() }))); saveAccounts(all); publish(all);
  const { mark } = await import("./accounts.mjs"); found.forEach((a) => mark(a.key, { expired: false, error: null }));
  // Connected from a folder: that folder posts there from now on.
  let assigned = null; if (CHANNEL && channelIds().includes(CHANNEL)) { const c = channel(CHANNEL), keysNow = found.filter((a) => a.platform === "youtube" || !yt).map((a) => a.key); saveChannel(CHANNEL, { postsTo: [...new Set([...(yt ? c.postsTo.filter((k) => !k.startsWith("youtube:")) : c.postsTo), ...keysNow])] }); assigned = CHANNEL; }
  result({ ok: true, assigned, handles: found.map((a) => ({ key: a.key, platform: a.platform, handle: a.handle, name: a.name || a.page || "", isNew: !had.has(a.key), missing: a.missing || [] })) }); console.log(`Connected ${found.length} account(s).`);
} catch (e) { console.error(`::error::${str(e.message)}`); result({ ok: false, error: str(e.message, 400) }); }
