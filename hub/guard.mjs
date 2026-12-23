// The secret check. Refuses a commit if a secret value or secret file is staged. Prints file names, never values.
import { execFileSync } from "node:child_process";
const values = new Set(), add = (v) => { v = String(v || "").trim(); if (v.length >= 12) values.add(v); };
for (const k of ["ACCOUNTS_KEY", "CLAUDE_CODE_OAUTH_TOKEN", "GH_TOKEN", "GITHUB_TOKEN", "CODE"]) add(process.env[k]);
for (const l of String(process.env.STUDIO_KEYS || "").split(/\r?\n/)) { const m = l.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/); if (m && /KEY|TOKEN|SECRET|PASSWORD/.test(m[1])) add(m[2].replace(/^["']|["']$/g, "")); }
// Known shapes of keys, so it also works on a Mac where the values aren't in the environment.
const SHAPES = [/sk-ant-[A-Za-z0-9_-]{20,}/, /\bsk_[a-f0-9]{32,}/, /\bgh[pousr]_[A-Za-z0-9]{30,}/, /github_pat_[A-Za-z0-9_]{40,}/, /\bGOCSPX-[A-Za-z0-9_-]{20,}/, /\bEAA[A-Za-z0-9]{60,}/, /\bya29\.[A-Za-z0-9_-]{30,}/, /\b1\/\/0[A-Za-z0-9_-]{40,}/, /-----BEGIN [A-Z ]*PRIVATE KEY-----/, /\bAIza[A-Za-z0-9_-]{35}/];
const git = (...a) => execFileSync("git", a, { encoding: "utf8", maxBuffer: 1 << 29, stdio: ["ignore", "pipe", "ignore"] });
const files = git("diff", "--cached", "--name-only", "--diff-filter=ACMR", "-z").split("\0").filter(Boolean);
const bad = new Set(files.filter((f) => /(^|\/)\.env($|\.(?!example))|accounts\.json$|credentials\.json$|\.pem$|id_(rsa|ed25519)/.test(f)));
for (const f of files) {
  if (/\.(mp3|wav|m4a|mp4|png|jpe?g|webp|gif|ttf|otf|woff2?|enc)$/i.test(f)) continue;
  let t; try { t = git("show", `:${f}`); } catch { continue; }
  if ([...values].some((v) => t.includes(v)) || SHAPES.some((r) => r.test(t))) bad.add(f);
}
// db/accounts.json is the public list of connected accounts. It may hold these fields and nothing else, so a login token can never slip in.
const PUBLIC = new Set(["key", "platform", "handle", "name", "missing", "longUploads", "at", "expired", "error", "analyticsError"]);
if (files.includes("db/accounts.json")) try { const l = JSON.parse(git("show", ":db/accounts.json")); if (Array.isArray(l) && l.every((a) => a && Object.keys(a).every((k) => PUBLIC.has(k)))) { const t = JSON.stringify(l); if (![...values].some((v) => t.includes(v)) && !SHAPES.some((r) => r.test(t))) bad.delete("db/accounts.json"); } } catch {}
if (bad.size) { console.error(`::error::Commit blocked: a secret was found in ${[...bad].join(", ")}`); process.exit(1); }
console.log(`Secret check passed (${files.length} files).`);
