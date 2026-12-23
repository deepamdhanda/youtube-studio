// Shared helpers for every workflow script. Nothing here prints a secret.
import { spawn, spawnSync } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const ROOT = process.env.HUB_ROOT || path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
export const TMP = process.env.RUNNER_TEMP || os.tmpdir();
export const REPO = process.env.GITHUB_REPOSITORY || "deepamdhanda/youtube-studio";
export const p = (...x) => path.join(ROOT, ...x);
export const readJson = (f, d = null) => { try { return JSON.parse(fs.readFileSync(path.isAbsolute(f) ? f : p(f), "utf8")); } catch { return d; } };
export const writeJson = (f, v) => { const q = path.isAbsolute(f) ? f : p(f); fs.mkdirSync(path.dirname(q), { recursive: true }); fs.writeFileSync(q, JSON.stringify(v, null, 1) + "\n"); };
export const read = (f) => { try { return fs.readFileSync(path.isAbsolute(f) ? f : p(f), "utf8"); } catch { return ""; } };
export const str = (x, n = 500) => String(x ?? "").replace(/\s+/g, " ").trim().slice(0, n);
export const slug = (x) => String(x || "").toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 48);
export const okId = (x) => /^[a-z0-9][a-z0-9-]{1,60}$/.test(x || "");
export const config = readJson("hub/config.json", {});

// ---------- channels: every folder with a channel.json. This is the only list there is. ----------
export const channelIds = () => { try { return fs.readdirSync(p("channels")).filter((d) => okId(d) && fs.existsSync(p("channels", d, "channel.json"))).sort(); } catch { return []; } };
export const channel = (id) => {
  if (!okId(id) || !fs.existsSync(p("channels", id, "channel.json"))) throw new Error(`There is no folder called "${str(id, 60)}".`);
  const c = readJson(`channels/${id}/channel.json`, {});
  return { id, status: "active", postsTo: [], approve: false, clips: false, madeForKids: false, aiLabel: false, ...c,
    video: { minutes: 10, ...c.video }, voice: { provider: "auto", id: "", free: "", fallback: true, ...c.voice }, posting: postingOf(c.posting) };
};
export const saveChannel = (id, patch) => { const f = `channels/${id}/channel.json`; writeJson(f, { ...readJson(f, {}), ...patch }); };
export const channels = () => channelIds().map(channel);

// ---------- posting plan: days + times, with an optional best-time test ----------
const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/;
export const DAYS = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];
export const postingOf = (s = {}) => {
  const d = config.posting || { days: ["sat"], times: ["12:00", "18:00", "20:30"], mode: "test", samples: 2 };
  const times = [...new Set((s.times || d.times).filter((t) => HHMM.test(t)))].sort();
  const days = (s.days || d.days).filter((x) => DAYS.includes(x));
  return { days: days.length ? days : d.days, times: times.length ? times : d.times, mode: (s.mode || d.mode) === "fixed" ? "fixed" : "test", samples: Math.max(1, Math.min(10, +s.samples || d.samples)), auto: s.auto !== false, keepReady: Math.max(0, Math.min(5, s.keepReady ?? 1)) };
};
const zone = (d = new Date()) => Object.fromEntries(new Intl.DateTimeFormat("en-CA", { timeZone: config.timezone || "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(d).map((x) => [x.type, x.value]));
export const localDate = (d) => { const z = zone(d); return `${z.year}-${z.month}-${z.day}`; };
export const localMinutes = (d) => { const z = zone(d); return +z.hour * 60 + +z.minute; };
export const weekday = (date) => DAYS[new Date(`${date}T12:00:00Z`).getUTCDay()];
export const slotMinutes = (t) => { const [h, m] = t.split(":").map(Number); return h * 60 + m; };
export const median = (xs) => { const s = [...xs].sort((a, b) => a - b), n = s.length; return n ? (n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2) : null; };
export const timing = (db, posting) => {
  const summary = Object.fromEntries(posting.times.map((t) => [t, []]));
  for (const x of db.posts || []) if (x.onTime && summary[x.slot] && typeof x.views24 === "number") summary[x.slot].push(x.views24);
  const out = Object.fromEntries(Object.entries(summary).map(([t, v]) => [t, { n: v.length, median: median(v) }]));
  const ready = posting.mode === "test" && posting.times.every((t) => out[t].n >= posting.samples);
  const best = ready ? [...posting.times].sort((a, b) => out[b].median - out[a].median)[0] : null;
  return { summary: out, best, mode: posting.mode === "fixed" ? "fixed" : ready ? "best" : "testing" };
};
/** The times to post at on a date: all of them (fixed), or one (testing / best). Empty on a day that isn't chosen. */
export const slotsFor = (db, date, posting) => {
  if (!posting.days.includes(weekday(date))) return [];
  const known = db.plan?.[date];
  if (known?.length && known.every((t) => posting.times.includes(t)) && (posting.mode === "fixed" ? known.length === posting.times.length : known.length === 1)) return known;
  const t = timing(db, posting);
  let pick;
  if (posting.mode === "fixed") pick = [...posting.times];
  else {
    const used = Object.fromEntries(posting.times.map((x) => [x, 0]));
    const days = Object.entries(db.plan || {}).filter(([d]) => d < date);
    for (const [, v] of days) for (const x of v) if (x in used) used[x]++;
    const fewest = [...posting.times].sort((a, b) => used[a] - used[b] || a.localeCompare(b))[0];
    pick = [t.mode === "best" && days.length % 5 !== 4 ? t.best : fewest];
  }
  (db.plan ||= {})[date] = pick;
  for (const k of Object.keys(db.plan).sort().slice(0, -150)) delete db.plan[k];
  return pick;
};

// ---------- database ----------
/** Finished videos waiting to be posted. Turned-down ones are kept (nothing unposted is ever deleted) but only listed with all = true. */
export const queueOf = (id, all = false) => { const dir = p("db", id, "queue"); try { return fs.readdirSync(dir).filter((f) => f.endsWith(".json")).map((f) => readJson(path.join(dir, f))).filter((q) => q && (all || !q.rejected)).sort((a, b) => (a.order ?? 0) - (b.order ?? 0) || String(a.madeAt).localeCompare(String(b.madeAt))); } catch { return []; } };
export const putQueue = (id, item) => writeJson(`db/${id}/queue/${item.id}.json`, item);
export const dropQueue = (id, vid) => fs.rmSync(p("db", id, "queue", `${vid}.json`), { force: true });
export const loadPosts = (id) => ({ posts: [], runs: [], plan: {}, ...readJson(`db/${id}/posts.json`, {}) });
export const savePosts = (id, db) => { db.runs = (db.runs || []).slice(-60); db.posts = (db.posts || []).slice(-400); writeJson(`db/${id}/posts.json`, db); };
export const loadMake = (id) => ({ runs: [], ...readJson(`db/${id}/make.json`, {}) });
export const saveMake = (id, m) => { m.runs = (m.runs || []).slice(-60); writeJson(`db/${id}/make.json`, m); };
export const runUrl = () => (process.env.GITHUB_RUN_ID ? `https://github.com/${REPO}/actions/runs/${process.env.GITHUB_RUN_ID}` : null);

// ---------- keys: one shared secret (STUDIO_KEYS, NAME=value lines) for every folder ----------
let keyCache;
export const keys = () => {
  if (keyCache) return keyCache;
  keyCache = {};
  for (const l of String(process.env.STUDIO_KEYS || "").split(/\r?\n/)) { const m = l.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/); if (m && m[2]) keyCache[m[1]] = m[2].replace(/^["']|["']$/g, ""); }
  return keyCache;
};
export const needKey = (k) => { const v = keys()[k]; if (!v) throw new Error(`${k} is missing from the STUDIO_KEYS secret. Add it as SETUP.md shows.`); return v; };

// ---------- accounts: encrypted file, key in the ACCOUNTS_KEY secret (AES-256-GCM) ----------
const ACC = () => p("db", "accounts.enc");
const accKey = () => { const k = process.env.ACCOUNTS_KEY || ""; if (!/^[0-9a-f]{64}$/i.test(k)) throw new Error("The ACCOUNTS_KEY secret is missing."); return Buffer.from(k, "hex"); };
export const loadAccounts = () => {
  if (!fs.existsSync(ACC())) return [];
  const b = Buffer.from(fs.readFileSync(ACC(), "utf8").trim(), "base64"), d = crypto.createDecipheriv("aes-256-gcm", accKey(), b.subarray(0, 12));
  d.setAuthTag(b.subarray(12, 28));
  return JSON.parse(Buffer.concat([d.update(b.subarray(28)), d.final()]).toString("utf8"));
};
export const saveAccounts = (list) => { const iv = crypto.randomBytes(12), c = crypto.createCipheriv("aes-256-gcm", accKey(), iv), body = Buffer.concat([c.update(JSON.stringify(list), "utf8"), c.final()]); fs.mkdirSync(path.dirname(ACC()), { recursive: true }); fs.writeFileSync(ACC(), Buffer.concat([iv, c.getAuthTag(), body]).toString("base64") + "\n"); };
export const mergeAccounts = (a, b) => { const m = new Map(a.map((x) => [x.key, x])); for (const x of b) m.set(x.key, { ...m.get(x.key), ...x }); return [...m.values()]; };

// ---------- running things ----------
export const sh = (cmd, args = [], o = {}) => { const r = spawnSync(cmd, args, { encoding: "utf8", maxBuffer: 1 << 28, ...o }); return { ok: r.status === 0, out: r.stdout || "", err: r.stderr || String(r.error || ""), code: r.status }; };
export const must = (cmd, args, o) => { const r = sh(cmd, args, o); if (!r.ok) throw new Error(`${cmd} ${args[0] || ""} failed: ${r.err.slice(-600) || r.out.slice(-600)}`); return r.out; };
export const seconds = (f) => +sh("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", f]).out || 0;
export const gh = (...args) => sh("gh", [...args, "-R", REPO]);
export const dispatch = (workflow, inputs = {}) => gh("workflow", "run", workflow, ...Object.entries(inputs).flatMap(([k, v]) => ["-f", `${k}=${v}`]));
/** Stores files on a release ("videos" = finished videos, "work" = voice files kept while a video is being made). */
export const store = (tag, files, title) => {
  if (!gh("release", "view", tag).ok) gh("release", "create", tag, "--title", title || tag, "--notes", "Files made by the automatic runs.", ...(tag === "work" ? ["--prerelease"] : []));
  for (let i = 1; i <= 4; i++) { const r = gh("release", "upload", tag, ...files, "--clobber"); if (r.ok) return; if (i === 4) throw new Error(`Could not store the files on GitHub: ${r.err.slice(-300)}`); spawnSync("sleep", [String(i * 8)]); }
};
export const assetUrl = (tag, name) => `https://github.com/${REPO}/releases/download/${tag}/${encodeURIComponent(name)}`;

/** Runs Claude on a task. It gets only the tools named, and none of our keys. Returns { text, usage }. */
export const claude = async (prompt, { cwd = ROOT, tools = ["Read"], system = "", onStep, minutes = 45 } = {}) => {
  const env = { ...process.env };
  for (const k of ["STUDIO_KEYS", "ACCOUNTS_KEY", "GH_TOKEN", "GITHUB_TOKEN", "META_APP_SECRET", "CODE"]) delete env[k];
  const args = ["-p", "--output-format", "stream-json", "--verbose", "--permission-mode", "acceptEdits", "--allowedTools", ...tools, ...(system ? ["--append-system-prompt", system] : [])];
  const proc = spawn(process.env.CLAUDE_BIN || "claude", args, { cwd, env, stdio: ["pipe", "pipe", "inherit"] });
  proc.on("error", () => {}); proc.stdin.on("error", () => {}); proc.stdin.end(prompt);
  const timer = setTimeout(() => proc.kill("SIGTERM"), minutes * 60000);
  let buf = "", last = null, limit = null; const texts = [], steps = [];
  proc.stdout.on("data", (d) => {
    buf += d; let n;
    while ((n = buf.indexOf("\n")) >= 0) {
      let ev; try { ev = JSON.parse(buf.slice(0, n)); } catch { ev = {}; } buf = buf.slice(n + 1);
      if (ev.type === "assistant") for (const c of ev.message?.content || []) {
        if (c.type === "text" && c.text.trim()) texts.push(c.text.trim());
        if (c.type === "tool_use") { const i = c.input || {}, s = str({ Read: `Read ${path.basename(i.file_path || "")}`, Write: `Wrote ${path.basename(i.file_path || "")}`, Edit: `Edited ${path.basename(i.file_path || "")}`, WebSearch: `Searched: ${i.query}`, WebFetch: `Opened ${i.url}`, Bash: `Ran ${i.command}` }[c.name] || c.name, 110); if (steps.at(-1) !== s) { steps.push(s); console.log("•", s); onStep?.(s); } }
      }
      if (ev.type === "rate_limit_event" || ev.rate_limit_info) limit = ev.rate_limit_info || ev;
      if (ev.type === "result") last = ev;
    }
  });
  const code = await new Promise((r) => proc.on("close", r)); clearTimeout(timer);
  const u = last?.usage || {};
  const usage = { at: new Date().toISOString(), minutes: Math.round((last?.duration_ms || 0) / 6000) / 10, turns: last?.num_turns || 0, tokens: (u.input_tokens || 0) + (u.output_tokens || 0) + (u.cache_creation_input_tokens || 0) + (u.cache_read_input_tokens || 0), outputTokens: u.output_tokens || 0, costUsd: last?.total_cost_usd || null, rateLimit: limit };
  if (!last || last.is_error) {
    const why = str(last?.result || last?.subtype || (code === null ? "it ran out of time" : `it stopped with code ${code}`), 300);
    throw Object.assign(new Error(/auth|token|login|401|api key/i.test(why) || !process.env.CLAUDE_CODE_OAUTH_TOKEN && process.env.GITHUB_ACTIONS ? "Claude isn't logged in on GitHub. Add the CLAUDE_CODE_OAUTH_TOKEN secret (SETUP.md, step 2)." : /limit/i.test(why) ? `Your Claude plan's limit is reached: ${why}` : `Claude stopped: ${why}`), { usage });
  }
  return { text: String(last.result || texts.at(-1) || ""), usage, steps };
};
export const jsonIn = (text) => { const t = text.replace(/```json|```/g, ""), a = t.search(/[[{]/), b = Math.max(t.lastIndexOf("}"), t.lastIndexOf("]")); return JSON.parse(t.slice(a, b + 1)); };
/** Keeps the usage of small Claude jobs (research, kit) for the Limits page. */
export const logClaude = (kind, usage, error) => { const f = "db/claude.json", d = readJson(f, { runs: [] }); d.runs = [...d.runs, { kind, ...usage, error }].slice(-80); writeJson(f, d); };
export const fail = (e) => { console.error(`::error::${str(e.message, 600)}`); process.exitCode = 1; };
