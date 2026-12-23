// One place that talks to Remotion: bundle once, then draw frames, stills or a range of the video.
import { copyFileSync, existsSync, mkdirSync, readdirSync, writeFileSync } from "node:fs";
import { cpus, platform } from "node:os";
import { join } from "node:path";
import { bundle } from "@remotion/bundler";
import { ensureBrowser, openBrowser, renderMedia, renderStill, selectComposition } from "@remotion/renderer";

export const STUDIO = new URL("..", import.meta.url).pathname;
const MAC = platform() === "darwin", CHROME = process.env.BROWSER_EXECUTABLE || (MAC ? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" : null);
const browserExecutable = CHROME && existsSync(CHROME) ? CHROME : null;
// GitHub machines have no graphics card: SwiftShader draws the 3D there.
export const chromiumOptions = { gl: process.env.GL || (MAC ? "angle" : "swangle") };
const common = { browserExecutable, chromiumOptions, timeoutInMilliseconds: 180000, logLevel: "error" };

/** A video may bring its own scenes (custom/*.tsx); everything else comes from the shared engine. */
export const writeCustom = (dir) => { const g = join(STUDIO, "src/generated"), names = dir && existsSync(dir) ? readdirSync(dir).filter((f) => /^[A-Z][A-Za-z0-9]*\.tsx$/.test(f)).map((f) => f.slice(0, -4)) : []; mkdirSync(g, { recursive: true }); names.forEach((n) => copyFileSync(join(dir, `${n}.tsx`), join(g, `${n}.tsx`))); writeFileSync(join(g, "custom.ts"), `import React from "react";\n${names.map((n) => `import ${n} from "./${n}";\n`).join("")}export const CUSTOM: Record<string, React.FC<{ v: any }>> = { ${names.join(", ")} };\n`); return names; };
export const makeBundle = (outDir) => bundle({ entryPoint: join(STUDIO, "src/index.ts"), outDir, publicDir: join(STUDIO, "public"), onProgress: () => {} });
/** serve: a folder made by makeBundle. fn gets { still(id, props, file, frame), part(props, from, to, file) }. */
export const withBrowser = async (serve, fn, { onLog } = {}) => {
  if (!browserExecutable) await ensureBrowser({ logLevel: "error" });
  const browser = await openBrowser("chrome", { browserExecutable, chromiumOptions, logLevel: "error" }), base = { ...common, serveUrl: serve, puppeteerInstance: browser, onBrowserLog: onLog };
  const comps = new Map(), comp = async (id, inputProps) => { const k = id + (inputProps.scenes ? inputProps.frames : ""); if (!comps.has(k)) comps.set(k, await selectComposition({ ...base, id, inputProps })); return { ...comps.get(k), props: inputProps }; };
  try {
    return await fn({
      still: async (id, props, output, frame = 0, o = {}) => { mkdirSync(join(output, ".."), { recursive: true }); await renderStill({ ...base, composition: await comp(id, props), inputProps: props, output, frame, imageFormat: output.endsWith(".png") ? "png" : "jpeg", ...(output.endsWith(".png") ? {} : { jpegQuality: 92 }), overwrite: true, ...o }); return output; },
      part: async (props, from, to, outputLocation, onProgress) => { await renderMedia({ ...base, composition: await comp("Video", props), inputProps: props, codec: "h264", crf: 19, pixelFormat: "yuv420p", colorSpace: "bt709", x264Preset: "veryfast", imageFormat: "jpeg", jpegQuality: 90, muted: true, frameRange: [from, to - 1], outputLocation, concurrency: +process.env.CONCURRENCY || Math.max(2, Math.min(4, cpus().length)), overwrite: true, onProgress }); return outputLocation; },
    });
  } finally { await browser.close({ silent: true }).catch(() => {}); }
};
