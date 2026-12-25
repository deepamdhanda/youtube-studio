// The clock. Every few seconds it looks at India time and starts what is due. It reads the folders afresh every few
// minutes, so a new, paused or renamed folder counts at once.
import { spawnSync } from "node:child_process";
import { channels, config, dispatch, gh, loadMake, localDate, localMinutes, p, queueOf, weekday } from "./lib.mjs";
export const due = (now, done, cs) => {
  const m = localMinutes(now), d = localDate(now), h = Math.floor(m / 60), q = m % 60, out = [], add = (key, wf, inputs = {}) => { if (!done.has(`${d} ${key}`)) out.push({ key: `${d} ${key}`, wf, inputs }); };
  if (q % 30 < 6) add(`post ${h}:${q < 30 ? 0 : 30}`, "post.yml"); if (h % 3 === 0 && q >= 15 && q < 30) add(`stats ${h}`, "stats.yml"); if (h === 4 && q >= 20) add("clean", "clean.yml"); if (weekday(d) === "sun" && h === 10) add("ideas", "research.yml", { mode: "suggest", scheduled: "true" });
  // Making: whenever a folder has fewer finished videos than it should. Night first (01:00), then a second look every 6 hours.
  if (h % 6 === 1 && q < 30) for (const c of cs) if (c.status === "active" && c.posting.auto && c.postsTo.some((k) => k.startsWith("youtube:")) && c.ready < c.posting.keepReady && !c.making && c.failsToday < 2) add(`make ${c.id} ${h}`, "make.yml", { channel: c.id, if_needed: "true", why: "the queue was short" });
  if (weekday(d) === "sun" && h === 11) for (const c of cs) if (c.status === "active" && c.numbers >= 3) add(`learn ${c.id}`, "chat.yml", { scope: c.id, turn: `learn${d.replace(/-/g, "")}`, message: "Weekly review: read NUMBERS.md and STRATEGY.md. Write in STRATEGY.md under \"What we learned\" what kept people watching, where they left and which titles got pressed (say when it is too little data). Then improve IDEAS.md and the skills where the numbers clearly ask for it. Tell me in 3 lines what you changed." });
  return out;
};
const look = () => channels().map((c) => { const r = loadMake(c.id).runs; return { ...c, ready: queueOf(c.id).length, making: r.some((x) => x.state === "running" && Date.now() - Date.parse(x.at) < 5 * 36e5), failsToday: r.filter((x) => x.state === "failed" && Date.now() - Date.parse(x.at) < 20 * 36e5).length, numbers: queueCount(c.id) }; });
import { loadPosts } from "./lib.mjs"; const queueCount = (id) => loadPosts(id).posts.filter((e) => e.numbers?.averagePercent != null).length;
if (process.argv[1]?.endsWith("hub/clock.mjs")) {
  const t0 = Date.now(), done = new Set(), LIFE = 340 * 60000; let pulled = 0, cs = [];
  // A new clock run must not repeat what the one before started: read what already ran in the last hours.
  try { const seen = JSON.parse(gh("run", "list", "--limit", "100", "--json", "workflowName,createdAt,displayTitle").out); for (const r of seen) { const at = new Date(r.createdAt); for (const x of due(at, new Set(), look())) if ((x.wf === "make.yml" && r.workflowName === "Make video" && r.displayTitle.includes(x.inputs.channel)) || (x.wf === "clean.yml" && r.workflowName === "Clean up") || (x.wf === "research.yml" && r.workflowName === "Channel ideas") || (x.wf === "chat.yml" && r.workflowName === "Chat") || (x.wf === "stats.yml" && r.workflowName === "Numbers") || (x.wf === "post.yml" && r.workflowName === "Post")) done.add(x.key); } } catch {}
  console.log("Clock started.", config.timezone);
  while (Date.now() - t0 < LIFE) { if (Date.now() - pulled > 6 * 60000) { spawnSync("git", ["pull", "-q", "--ff-only"], { cwd: p() }); cs = look(); pulled = Date.now(); }
    for (const x of due(new Date(), done, cs)) { done.add(x.key); const r = dispatch(x.wf, x.inputs); console.log(`${new Date().toISOString()} ${x.key}: ${r.ok ? "started" : `could not start (${r.err.trim().slice(0, 200)})`}`); }
    await new Promise((z) => setTimeout(z, 20000)); }
  dispatch("clock.yml");
}
