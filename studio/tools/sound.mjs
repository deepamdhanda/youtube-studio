// Music and sound effects, made in code (so nothing is borrowed), then mixed under the voice.
// The tune is different for every video: key, speed, chords and instruments come from the video's own name and mood.
import fs from "node:fs";
import { pathToFileURL } from "node:url";
import crypto from "node:crypto";
import { args, FPS } from "./paths.mjs";
import { must, readJson, sh } from "../../hub/lib.mjs";
const SR = 48000, TAU = Math.PI * 2;
const rng = (s) => { let a = s >>> 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const MOODS = { curious: { bpm: [92, 104], scale: [0, 2, 4, 5, 7, 9, 11], chords: [[0, 4, 5, 3], [0, 2, 3, 4], [5, 3, 0, 4]], perc: 0.5 }, tense: { bpm: [80, 92], scale: [0, 2, 3, 5, 7, 8, 10], chords: [[0, 5, 3, 4], [0, 3, 5, 6], [0, 6, 5, 4]], perc: 0.6 }, epic: { bpm: [84, 96], scale: [0, 2, 3, 5, 7, 8, 10], chords: [[0, 5, 2, 6], [0, 2, 5, 6], [5, 6, 0, 0]], perc: 0.9 }, warm: { bpm: [74, 86], scale: [0, 2, 4, 5, 7, 9, 11], chords: [[0, 5, 3, 4], [3, 4, 0, 5], [0, 3, 0, 4]], perc: 0.25 }, fast: { bpm: [112, 126], scale: [0, 2, 4, 5, 7, 9, 10], chords: [[0, 6, 3, 0], [0, 3, 4, 3], [0, 4, 6, 3]], perc: 1 } };
export const MOOD_NAMES = Object.keys(MOODS);
const hz = (m) => 440 * 2 ** ((m - 69) / 12);

export const music = (total, name, mood, marks = []) => {
  const seed = crypto.createHash("sha1").update(name).digest().readUInt32LE(0), r = rng(seed), m = MOODS[mood] || MOODS.curious, bpm = m.bpm[0] + r() * (m.bpm[1] - m.bpm[0]), beat = 60 / bpm, root = 45 + Math.floor(r() * 8), n = Math.ceil(total * SR), L = new Float32Array(n), R = new Float32Array(n);
  const deg = (d, o = 0) => root + 12 * (o + Math.floor(d / 7)) + m.scale[((d % 7) + 7) % 7], wave = ["soft", "bell", "pluck"][Math.floor(r() * 3)];
  const add = (t, dur, f, g, pan, kind) => { const a = Math.floor(t * SR), b = Math.min(n, a + Math.floor(dur * SR)), l = Math.cos((pan + 1) * Math.PI / 4), q = Math.sin((pan + 1) * Math.PI / 4), w = TAU * f / SR; for (let i = Math.max(0, a); i < b; i++) { const k = i - a, x = k / SR, z = dur - x; let v; if (kind === "pad") v = (Math.sin(w * k) + 0.5 * Math.sin(w * 1.004 * k) + 0.25 * Math.sin(2 * w * k + 0.4)) * Math.min(1, x / 0.9, z / 0.9) * 0.55; else if (kind === "bass") v = (Math.sin(w * k) + 0.28 * Math.sin(2 * w * k)) * Math.min(1, x / 0.012) * Math.exp(-x * 2.3); else if (kind === "bell") v = (Math.sin(w * k) + 0.35 * Math.sin(2.76 * w * k) * Math.exp(-x * 7)) * Math.min(1, x / 0.004) * Math.exp(-x * 3.2); else if (kind === "pluck") v = (Math.sin(w * k) + 0.5 * Math.sin(2 * w * k) * Math.exp(-x * 6) + 0.25 * Math.sin(3 * w * k) * Math.exp(-x * 11)) * Math.min(1, x / 0.003) * Math.exp(-x * 5); else v = (Math.sin(w * k) + 0.2 * Math.sin(3 * w * k)) * Math.min(1, x / 0.03) * Math.exp(-x * 2.6); if (z < 0.02) v *= z / 0.02; L[i] += v * g * l; R[i] += v * g * q; } };
  const noise = (t, dur, g, hp) => { const a = Math.floor(t * SR), b = Math.min(n, a + Math.floor(dur * SR)); let y = 0, px = 0; for (let i = a; i < b; i++) { const x = r() * 2 - 1; y = hp * (y + x - px); px = x; const v = y * Math.exp(-(i - a) / SR / (dur * 0.3)) * g; L[i] += v; R[i] += v; } };
  const kick = (t, g) => { const a = Math.floor(t * SR), b = Math.min(n, a + SR * 0.28); let ph = 0; for (let i = a; i < b; i++) { const x = (i - a) / SR; ph += TAU * (46 + 80 * Math.exp(-x * 28)) / SR; const v = Math.sin(ph) * Math.exp(-x * 13) * g; L[i] += v; R[i] += v; } };
  const cuts = [...new Set(marks.map((x) => Math.round(x / (beat * 4))))].filter((x) => x > 0); let sec = 0, prog = m.chords[0], pat = [0, 2, 4, 2, 5, 4, 2, 4], dens = 0.6, lift = 0;
  for (let bar = 0; bar * beat * 4 < total; bar++) {
    if (bar === 0 || cuts.includes(bar) || (!cuts.length && bar % 16 === 0)) { sec++; prog = m.chords[Math.floor(r() * m.chords.length)]; pat = Array.from({ length: 8 }, () => [0, 2, 4, 6, 7, 9][Math.floor(r() * 6)]); dens = 0.35 + r() * 0.5; lift = Math.floor(r() * 2); }
    const t = bar * beat * 4, c = prog[bar % 4], calm = sec % 3 === 0, b0 = 4 * beat;
    [0, 2, 4].forEach((d, i) => add(t, b0 * 1.25, hz(deg(c + d, 1)), 0.075, (i - 1) * 0.55, "pad")); add(t, b0 * 0.9, hz(deg(c, 0)), 0.17, 0, "bass"); if (!calm) add(t + beat * 2.5, beat * 1.4, hz(deg(c + (bar % 2 ? 4 : 0), 0)), 0.12, 0, "bass");
    for (let i = 0; i < 8; i++) if (r() < dens * (calm ? 0.6 : 1)) add(t + i * beat / 2 + (i % 2) * 0.012, beat * 2.2, hz(deg(c + pat[i], 2 + (lift && i % 4 === 3 ? 1 : 0))), 0.055 + r() * 0.02, Math.sin(i * 1.9) * 0.6, wave);
    if (!calm && bar > 1) for (let i = 0; i < 4; i++) { if (i % 2 === 0) kick(t + i * beat, 0.2 * m.perc); else noise(t + i * beat, 0.16, 0.05 * m.perc, 0.6); noise(t + (i + 0.5) * beat, 0.05, 0.022 * m.perc, 0.92); }
  }
  // a short echo gives it space
  const d1 = Math.floor(beat * 0.75 * SR); for (let i = d1; i < n; i++) { L[i] += R[i - d1] * 0.24; R[i] += L[i - d1] * 0.24; }
  for (let i = 0; i < SR * 1.5 && i < n; i++) { const k = i / (SR * 1.5); L[i] *= k; R[i] *= k; L[n - 1 - i] *= k; R[n - 1 - i] *= k; }
  return { L, R, about: { mood: MOODS[mood] ? mood : "curious", bpm: Math.round(bpm), seed } };
};
const SFX = {
  whoosh: (r) => { const n = SR * 0.55, o = new Float32Array(n); let y = 0; for (let i = 0; i < n; i++) { const p = i / n, a = 0.02 + 0.3 * Math.sin(p * Math.PI) ** 2; y += a * (r() * 2 - 1 - y); o[i] = y * Math.sin(p * Math.PI) ** 1.5 * 1.5; } return o; },
  pop: () => { const n = SR * 0.12, o = new Float32Array(n); let ph = 0; for (let i = 0; i < n; i++) { const x = i / SR; ph += TAU * (380 + 900 * Math.exp(-x * 60)) / SR; o[i] = Math.sin(ph) * Math.exp(-x * 38) * 0.6; } return o; },
  ding: () => { const n = SR * 1.1, o = new Float32Array(n); for (let i = 0; i < n; i++) { const x = i / SR; o[i] = (Math.sin(TAU * 1318 * x) + 0.6 * Math.sin(TAU * 1976 * x) + 0.2 * Math.sin(TAU * 3951 * x)) * Math.exp(-x * 5) * 0.3 * Math.min(1, x / 0.003); } return o; },
  hit: (r) => { const n = SR * 0.9, o = new Float32Array(n); let ph = 0, y = 0; for (let i = 0; i < n; i++) { const x = i / SR; ph += TAU * (38 + 70 * Math.exp(-x * 14)) / SR; y += 0.12 * (r() * 2 - 1 - y); o[i] = Math.sin(ph) * Math.exp(-x * 5) * 0.8 + y * Math.exp(-x * 16); } return o; },
  tick: (r) => { const n = SR * 0.04, o = new Float32Array(n); for (let i = 0; i < n; i++) o[i] = (r() * 2 - 1) * Math.exp(-i / SR * 260) * 0.45; return o; },
  rise: (r) => { const n = SR * 1.2, o = new Float32Array(n); let ph = 0, y = 0; for (let i = 0; i < n; i++) { const p = i / n; ph += TAU * (160 + 620 * p * p) / SR; y += 0.25 * (r() * 2 - 1 - y); o[i] = (Math.sin(ph) * 0.18 + y * 0.3) * p * p; } return o; },
};
/** Which effect plays when: worked out from what appears on screen. */
export const effects = (tl) => { const out = [], put = (kind, t, g = 1) => out.push({ kind, t: +t.toFixed(2), g }); let last = -9; tl.scenes.forEach((s, i) => { const t = s.from / FPS, y = s.visual, soft = (at, k, g) => { if (at - last > 0.35) { put(k, at, g); last = at; } }; if (y.type === "chapter") { put("whoosh", t, 0.9); put("hit", t + 0.15, 0.6); last = t; return; } if (i && i % 3 === 0) soft(t, "whoosh", 0.45); if (y.type === "number") { put("rise", t + (y.t ?? 0.15), 0.4); put("ding", t + (y.t ?? 0.15) + 1.25, 0.5); } if (y.type === "myth" || (y.type === "question" && y.t)) put(y.type === "myth" ? "hit" : "ding", t + (y.t ?? 2.2), 0.55); for (const q of [...(y.items || []), ...(y.nodes || []), ...(y.rows || []), ...(y.messages || []), ...(y.parts || [])]) if (typeof q?.t === "number") soft(t + q.t, y.type === "chat" ? "pop" : "tick", 0.55); for (const q of y.things || []) if (typeof q.t === "number" && q.t > 0.2) soft(t + q.t, "pop", 0.5); if (y.sfx && SFX[y.sfx]) put(y.sfx, t + (y.sfxT ?? 0), 0.8); }); return out; };
const pcm = (f) => { const b = fs.readFileSync(f); let o = 12; while (o < b.length && b.toString("ascii", o, o + 4) !== "data") o += 8 + b.readUInt32LE(o + 4); return new Int16Array(b.buffer.slice(b.byteOffset + o + 8, b.byteOffset + o + 8 + ((b.length - o - 8) & ~1))); };
export const mix = (P, v) => {
  const tl = readJson(P.timeline), s = readJson(`${P.out}/sound.json`), total = tl.frames / FPS, n = Math.ceil(total * SR), voice = new Float32Array(n);
  for (const x of s.sound) { const a = pcm(`${P.out}/${x.file}`), o = Math.round(x.at * SR); for (let i = 0; i < a.length && o + i < n; i++) voice[o + i] += a[i] / 32768; }
  const { L, R, about } = music(total, P.vid, v.mood, s.chapters.map((c) => c.at)), fx = effects(tl), r = rng(7), bank = Object.fromEntries(Object.entries(SFX).map(([k, f]) => [k, f(r)])), out = Buffer.alloc(44 + n * 4);
  const fl = new Float32Array(n); for (const e of fx) { const a = bank[e.kind], o = Math.round(e.t * SR); for (let i = 0; i < a.length && o + i < n; i++) fl[o + i] += a[i] * e.g * 0.3; }
  // the music steps back while someone is talking
  let env = 0, duck = 1; const up = Math.exp(-1 / (SR * 0.02)), dn = Math.exp(-1 / (SR * 0.45));
  out.write("RIFF", 0); out.writeUInt32LE(36 + n * 4, 4); out.write("WAVEfmt ", 8); out.writeUInt32LE(16, 16); out.writeUInt16LE(1, 20); out.writeUInt16LE(2, 22); out.writeUInt32LE(SR, 24); out.writeUInt32LE(SR * 4, 28); out.writeUInt16LE(4, 32); out.writeUInt16LE(16, 34); out.write("data", 36); out.writeUInt32LE(n * 4, 40);
  for (let i = 0; i < n; i++) { const a = Math.abs(voice[i]); env = a > env ? a + (env - a) * up : a + (env - a) * dn; const want = env > 0.012 ? 0.34 : 0.95; duck += (want - duck) * (want < duck ? 0.0006 : 0.00004); const c = (x) => Math.max(-32767, Math.min(32767, Math.tanh(x) * 32767)) | 0; out.writeInt16LE(c(voice[i] + L[i] * duck * 0.42 + fl[i]), 44 + i * 4); out.writeInt16LE(c(voice[i] + R[i] * duck * 0.42 + fl[i]), 46 + i * 4); }
  const raw = `${P.out}/mix.wav`; fs.writeFileSync(raw, out);
  // two passes: measure, then set to YouTube's level (-14 LUFS)
  const j = JSON.parse(/\{[^{}]*"input_i"[^{}]*\}/.exec(sh("ffmpeg", ["-hide_banner", "-i", raw, "-af", "loudnorm=I=-14:TP=-1.5:LRA=11:print_format=json", "-f", "null", "-"]).err)[0]);
  must("ffmpeg", ["-y", "-loglevel", "error", "-i", raw, "-af", `loudnorm=I=-14:TP=-1.5:LRA=11:measured_I=${j.input_i}:measured_TP=${j.input_tp}:measured_LRA=${j.input_lra}:measured_thresh=${j.input_thresh}:offset=${j.target_offset}:linear=true`, "-ar", "48000", "-c:a", "pcm_s16le", P.sound]); fs.rmSync(raw);
  return { ...about, effects: fx.length };
};
if (import.meta.url === pathToFileURL(process.argv[1] || "").href) { const P = args(); console.log(JSON.stringify(mix(P, readJson(P.video)))); }
