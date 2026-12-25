#!/usr/bin/env node
// Plays Claude for the chat test: answers, and really changes a file, the way Claude Code reports it.
import fs from "node:fs"; let q = ""; for await (const d of process.stdin) q += d; const out = (o) => console.log(JSON.stringify(o));
if (process.env.STUDIO_KEYS || process.env.ACCOUNTS_KEY) { out({ type: "result", is_error: true, result: "KEYS LEAKED TO CLAUDE" }); process.exit(1); }
out({ type: "assistant", message: { content: [{ type: "tool_use", name: "Read", input: { file_path: "IDEAS.md" } }] } }); if (fs.existsSync("IDEAS.md")) { fs.appendFileSync("IDEAS.md", "- [ ] Added from the chat test\n"); out({ type: "assistant", message: { content: [{ type: "tool_use", name: "Edit", input: { file_path: "IDEAS.md" } }] } }); }
const text = `Done. **IDEAS.md** changed. You asked: ${q.trim().slice(-60)} <img src=x onerror=alert(1)>`; out({ type: "assistant", message: { content: [{ type: "text", text }] } }); out({ type: "result", subtype: "success", is_error: false, result: text, usage: { input_tokens: 10, output_tokens: 20 }, num_turns: 2, duration_ms: 900 });
