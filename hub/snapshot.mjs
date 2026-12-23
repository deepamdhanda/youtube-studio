// Puts everything the app shows into one file, db/state.json. No secrets are read here.
import fs from "node:fs";
import { publicAccounts } from "./accounts.mjs";
import { channels, config, loadMake, loadPosts, localDate, p, postingOf, queueOf, read, readJson, slotsFor, timing, writeJson } from "./lib.mjs";
const ls = (d) => { try { return fs.readdirSync(p(d)); } catch { return []; } }, titles = (id) => (read(`channels/${id}/IDEAS.md`).match(/^- \[ \] .+$/gm) || []).map((l) => l.slice(6).trim());
const st = { at: new Date().toISOString(), config: { timezone: config.timezone, voice: config.voice, keepPostedDays: config.keepPostedDays, posting: postingOf({}) }, accounts: publicAccounts(), limits: readJson("db/limits.json"), clock: readJson("db/clock.json"), reach: Object.fromEntries(Object.entries(readJson("db/reach.json", {})).map(([k, v]) => [k, { waiting: v.waiting, error: v.error }])), history: Object.fromEntries(Object.entries(readJson("db/history.json", {})).map(([k, v]) => [k, v.slice(-90)])), channels: [] };
for (const c of channels()) { const db = loadPosts(c.id), plan = {}; for (let i = 0; i < 8; i++) { const d = localDate(new Date(Date.now() + i * 864e5)); plan[d] = slotsFor(db, d, c.posting); }
  st.channels.push({ ...c, plan, timing: timing(db, c.posting), queue: queueOf(c.id, true), posts: db.posts.slice(-60).map(({ description, sceneStarts, tags, ...e }) => e), runs: db.runs.slice(-25), makes: loadMake(c.id).runs.slice(-20), ideas: titles(c.id).slice(0, 40), hasKit: fs.existsSync(p("channels", c.id, "kit.json")) }); }
const ideas = readJson("db/ideas/list.json", { ideas: [] }), gone = new Set(readJson("db/ideas/dismissed.json", []).map((x) => x.id || x)); st.ideas = { ...ideas, ideas: (ideas.ideas || []).filter((x) => !gone.has(x.id)) };
st.kits = ls("db/kits").filter((d) => fs.existsSync(p("db/kits", d, "kit.json"))).map((d) => { const k = readJson(`db/kits/${d}/kit.json`, {}); return { id: d, name: k.names?.[k.pick || 0]?.name || d, at: k.at, created: k.created || null, state: k.state || "ready", error: k.error || null }; });
writeJson("db/state.json", st); console.log(`State saved: ${st.channels.length} folders.`);
