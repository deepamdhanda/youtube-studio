#!/usr/bin/env node
// Stands in for the free voice on a machine without it: the Mac's own voice if there is one, else a tone.
import { execFileSync, spawnSync } from "node:child_process"; import fs from "node:fs";
const job = JSON.parse(fs.readFileSync(process.env.JOB, "utf8"));
for (const it of job.items) { const raw = `${job.dir}/raw-${it.id}.wav`, a = `${job.dir}/raw-${it.id}.aiff`; if (process.env.FAKE_TONE || spawnSync("say", ["-v", job.lang === "hi" ? "Lekha" : "Samantha", "-r", "190", "-o", a, it.text]).status !== 0) execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-f", "lavfi", "-i", `sine=220:d=${it.text.length / 14}`, raw]); else { execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-i", a, raw]); fs.rmSync(a); } fs.writeFileSync(`${job.dir}/${it.id}.json`, "{}"); }
