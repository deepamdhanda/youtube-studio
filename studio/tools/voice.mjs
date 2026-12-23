// The narration, one file per scene, with the time of every letter. Finished pieces are kept by their exact words,
// so a retry never pays for the same sentence twice.
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { args, flag, STUDIO_PY } from "./paths.mjs";
import { config, keys, must, readJson, seconds, sh, str, writeJson } from "../../hub/lib.mjs";

const EL = process.env.ELEVENLABS_BASE || "https://api.elevenlabs.io";
export const FREE = { hi: ["hf_alpha", "hf_beta", "hm_omega", "hm_psi"], en: ["af_heart", "af_bella", "am_michael", "am_fenrir", "bf_emma", "bm_george"] };
const key = (o) => crypto.createHash("sha1").update(JSON.stringify(o)).digest("hex").slice(0, 16);
export class QuotaError extends Error {}

const eleven = async ({ text, voice, model, lang, before, after, file, speed }) => {
  for (let i = 1; ; i++) {
    const r = await fetch(`${EL}/v1/text-to-speech/${voice}/with-timestamps?output_format=mp3_44100_128`, { method: "POST", headers: { "xi-api-key": keys().ELEVENLABS_API_KEY, "content-type": "application/json" }, signal: AbortSignal.timeout(120000), body: JSON.stringify({ text, model_id: model, ...(/flash|turbo/.test(model) ? { language_code: lang } : {}), previous_text: before || undefined, next_text: after || undefined, voice_settings: { stability: 0.42, similarity_boost: 0.8, style: 0.25, use_speaker_boost: true, speed: speed || 1 } }) }).catch((e) => ({ ok: false, status: 0, text: async () => e.message }));
    if (r.ok) { const j = await r.json(); fs.writeFileSync(`${file}.mp3`, Buffer.from(j.audio_base64, "base64")); const a = j.alignment || j.normalized_alignment; return (a?.character_start_times_seconds || []).map((t, k) => [k, t]); }
    const body = str(await r.text(), 400);
    if (/quota|credits/i.test(body) || r.status === 402) throw new QuotaError("ElevenLabs has no credits left this month.");
    if (r.status === 401) throw new Error("ElevenLabs didn't accept the key in STUDIO_KEYS.");
    if (/voice_not_found|voice.*not.*(found|exist)/i.test(body)) throw new Error("The chosen ElevenLabs voice isn't in your library any more. Pick another in the folder's settings.");
    if (i === 5 || (r.status >= 400 && r.status < 500 && r.status !== 429)) throw new Error(`ElevenLabs said ${r.status}: ${body.slice(0, 200)}`);
    await new Promise((z) => setTimeout(z, i * 6000));
  }
};
/** Trims silence at both ends and gives every piece the same loudness, as 48 kHz mono. */
const clean = (from, to) => { must("ffmpeg", ["-y", "-loglevel", "error", "-i", from, "-af", "aresample=48000,silenceremove=start_periods=1:start_threshold=-50dB:start_silence=0.03,areverse,silenceremove=start_periods=1:start_threshold=-50dB:start_silence=0.08,areverse,highpass=f=70,loudnorm=I=-18:TP=-2:LRA=9", "-ar", "48000", "-ac", "1", "-c:a", "pcm_s16le", to]); };
const lead = (f) => { const m = /silence_end: ([\d.]+)/.exec(sh("ffmpeg", ["-hide_banner", "-i", f, "-af", "silencedetect=n=-50dB:d=0.02", "-f", "null", "-"]).err); const first = /silence_start: (-?[\d.]+)/.exec(sh("ffmpeg", ["-hide_banner", "-t", "2", "-i", f, "-af", "silencedetect=n=-50dB:d=0.02", "-f", "null", "-"]).err); return m && first && +first[1] <= 0.01 ? Math.max(0, +m[1] - 0.03) : 0; };

export const makeVoice = async (P, v, { provider, onNote = () => {} } = {}) => {
  const c = P.channel.voice || {}, lang = v.lang || P.channel.lang || "hi", want = provider || c.provider || "auto", hasKey = !!keys().ELEVENLABS_API_KEY, id = c.id;
  let use = want === "auto" ? (hasKey && id ? "elevenlabs" : "kokoro") : want, note = use === "kokoro" && want === "auto" ? (hasKey ? "No ElevenLabs voice is picked for this folder, so the free voice was used." : "There is no ElevenLabs key yet, so the free voice was used.") : "";
  const model = c.model || config.voice?.model || "eleven_flash_v2_5", say = v.scenes.map((s) => (s.say || "").trim()), speed = c.speed || 1;
  fs.mkdirSync(P.voiceDir, { recursive: true });
  const file = (k) => path.join(P.voiceDir, `${k}.wav`), meta = (k) => path.join(P.voiceDir, `${k}.json`), done = (k) => fs.existsSync(file(k)) && fs.existsSync(meta(k));
  let paid = 0; const out = [];
  const run = async (who) => {
    const ks = say.map((t) => (t ? key(who === "elevenlabs" ? [who, id, model, speed, t] : [who, freeVoice(c, lang), speed, t]) : null));
    if (who === "elevenlabs") {
      if (!hasKey) throw new Error("ELEVENLABS_API_KEY is missing from the STUDIO_KEYS secret."); if (!id) throw new Error("Pick an ElevenLabs voice in the folder's settings first.");
      const todo = ks.map((k, i) => i).filter((i) => ks[i] && !done(ks[i])); let n = 0;
      await Promise.all([0, 1, 2].map(async () => { while (n < todo.length) { const i = todo[n++], raw = path.join(P.voiceDir, `raw-${ks[i]}`), marks = await eleven({ text: say[i], voice: id, model, lang, speed, before: say[i - 1], after: say[i + 1], file: raw }); clean(`${raw}.mp3`, file(ks[i])); const off = lead(`${raw}.mp3`); writeJson(meta(ks[i]), { marks: marks.map(([a, t]) => [a, +Math.max(0, t - off).toFixed(3)]) }); fs.rmSync(`${raw}.mp3`, { force: true }); paid += say[i].length; console.log(`voice ${n}/${todo.length}`); } }));
    } else {
      const todo = ks.map((k, i) => ({ k, text: say[i] })).filter((x) => x.k && !done(x.k)).map((x) => ({ id: x.k, text: x.text })), job = path.join(P.voiceDir, "job.json");
      if (todo.length) { writeJson(job, { voice: freeVoice(c, lang), lang, speed, dir: P.voiceDir, items: todo }); const r = sh(process.env.KOKORO_PYTHON || "python3", [STUDIO_PY], { env: { ...process.env, JOB: job }, stdio: ["ignore", "inherit", "pipe"] }); if (!r.ok) throw new Error(`The free voice couldn't be made: ${str(r.err.slice(-400), 300)}`); for (const x of todo) { clean(path.join(P.voiceDir, `raw-${x.id}.wav`), file(x.id)); fs.rmSync(path.join(P.voiceDir, `raw-${x.id}.wav`)); } }
    }
    return ks;
  };
  let ks; try { ks = await run(use); } catch (e) { if (!(e instanceof QuotaError) || c.fallback === false || provider) throw e; note = "ElevenLabs has no credits left this month, so the free voice was used for this whole video."; use = "kokoro"; ks = await run(use); }
  if (note) onNote(note);
  ks.forEach((k, i) => { const t = say[i]; if (!k) { out.push({ id: v.scenes[i].id, file: null, seconds: 0, marks: [] }); return; } const sec = seconds(file(k)), m = readJson(meta(k), {}).marks; out.push({ id: v.scenes[i].id, file: path.relative(P.out, file(k)), seconds: +sec.toFixed(3), marks: m?.length ? m : null, exact: !!m?.length }); void t; });
  const r = { provider: use, voice: use === "elevenlabs" ? id : freeVoice(c, lang), model: use === "elevenlabs" ? model : "Kokoro-82M", note, characters: say.reduce((a, t) => a + t.length, 0), paidCharacters: paid, seconds: +out.reduce((a, x) => a + x.seconds, 0).toFixed(1), scenes: out };
  writeJson(P.voice, r); return r;
};
export const freeVoice = (c, lang) => { const l = FREE[lang] || FREE.en; return l.includes(c.free) ? c.free : l[0]; };
if (import.meta.url === pathToFileURL(process.argv[1] || "").href) { const P = args(), r = await makeVoice(P, readJson(P.video), { provider: flag("provider") || undefined }); console.log(`${r.provider}: ${r.seconds} s, ${r.characters} characters (${r.paidCharacters} paid now). ${r.note}`); }
