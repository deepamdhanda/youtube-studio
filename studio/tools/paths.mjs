// Where one video's files live. Text files stay in the repo; everything heavy goes to out/<video>/.
import fs from "node:fs";
import path from "node:path";
import { ROOT, readJson } from "../../hub/lib.mjs";
export const SCENE_TYPES = ["title", "headline", "number", "bars", "line", "timeline", "compare", "steps", "quote", "flow", "myth", "question", "chat", "photo", "icons", "equation", "table", "chapter", "end", "3d", "custom"];
export const FPS = 24;
export const STUDIO_PY = path.join(ROOT, "studio/tools/kokoro_voice.py");
export const args = () => { const [ch, vid] = process.argv.slice(2).filter((a) => !a.startsWith("--")); if (!ch || !vid) { console.error("Usage: node <tool> <channel> <video>"); process.exit(1); } return paths(ch, vid); };
export const flag = (n) => { const i = process.argv.indexOf(`--${n}`); return i < 0 ? null : process.argv[i + 1]?.startsWith("--") ? true : process.argv[i + 1] ?? true; };
export const paths = (ch, vid) => {
  const src = path.join(ROOT, "channels", ch, "videos", vid), out = path.join(ROOT, "out", vid);
  fs.mkdirSync(out, { recursive: true });
  return { ch, vid, src, out, video: path.join(src, "video.json"), custom: path.join(src, "custom"), voice: path.join(out, "voice.json"), voiceDir: path.join(out, "voice"), timeline: path.join(out, "timeline.json"), srt: path.join(out, "captions.srt"), sound: path.join(out, "sound.wav"), bundle: path.join(out, "bundle"), parts: path.join(out, "parts"), media: path.join(ROOT, "studio/public/v", vid), final: path.join(out, `${vid}.mp4`), report: path.join(out, "report.json"), channel: readJson(`channels/${ch}/channel.json`, {}) };
};
/** The look of a channel, as the engine wants it. */
export const brandOf = (c) => ({ colors: c.colors, font: c.fonts?.text, titleFont: c.fonts?.title });
