// The whole video from one timeline file. Sound is mixed afterwards, so parts can be drawn on different machines.
import React, { useEffect } from "react";
import { AbsoluteFill, Sequence, useCurrentFrame } from "remotion";
import { CUSTOM } from "./generated/custom";
import { Scene3D } from "./scene3d";
import { SCENES } from "./scenes";
import { BrandCtx, DEFAULT_BRAND, ease, SceneCtx, W, H, type Brand } from "./ui";

export type TScene = { id: string; from: number; frames: number; visual: any };
export type Timeline = { fps: number; frames: number; brand?: Brand; scenes: TScene[]; probe?: boolean };
export const EMPTY: Timeline = { fps: 24, frames: 48, scenes: [{ id: "x", from: 0, frames: 48, visual: { type: "title", title: "No video yet" } }] };

/** A quick wipe, slide or fade into each scene; the kind changes from scene to scene. */
const Enter: React.FC<{ n: number; children: React.ReactNode; hard?: boolean }> = ({ n, children, hard }) => {
  const f = useCurrentFrame(), p = hard ? 1 : ease(f / 8), k = n % 5;
  const st: React.CSSProperties = p >= 1 ? {} : k === 0 ? { opacity: p } : k === 1 ? { clipPath: `inset(0 ${(1 - p) * 100}% 0 0)` } : k === 2 ? { transform: `translateY(${(1 - p) * 14}%)`, opacity: p } : k === 3 ? { clipPath: `circle(${p * 75}% at 50% 50%)` } : { transform: `scale(${1.12 - 0.12 * p})`, opacity: p };
  return <AbsoluteFill style={st}>{children}</AbsoluteFill>;
};
/** Reports any text that is cut off or outside the picture (used by the self-check). */
const Probe: React.FC<{ id: string }> = ({ id }) => {
  const f = useCurrentFrame();
  useEffect(() => { const h = setTimeout(() => {
    const bad: string[] = [], seen: { r: DOMRect; t: string }[] = [], k = W / (document.querySelector("[data-stage]")?.getBoundingClientRect().width || W);
    document.querySelectorAll<HTMLElement>("[data-el]").forEach((e) => { const r = e.getBoundingClientRect(), t = (e.textContent || "").slice(0, 40); if (!t || getComputedStyle(e).display === "none" || r.width < 2) return; let o = 1; for (let q: HTMLElement | null = e; q; q = q.parentElement) o *= +getComputedStyle(q).opacity; if (o < 0.5) return; if (r.left * k < 8 || r.top * k < 4 || r.right * k > W - 8 || r.bottom * k > H - 4) bad.push(`outside the picture: "${t}"`); if (e.scrollWidth > e.clientWidth + 6 && e.dataset.el !== "credit") bad.push(`cut off: "${t}"`); if (e.dataset.el === "text") { const q = document.createRange(); q.selectNodeContents(e); const a = q.getBoundingClientRect(), tr = parseFloat(getComputedStyle(e).fontSize) * 0.27 / k, b = new DOMRect(a.left, a.top + tr, a.width, Math.max(1, a.height - 2 * tr)); for (const s of seen) { const ox = Math.min(s.r.right, b.right) - Math.max(s.r.left, b.left), oy = Math.min(s.r.bottom, b.bottom) - Math.max(s.r.top, b.top); if (ox * k > 30 && oy * k > 12) bad.push(`overlaps: "${s.t}" and "${t}"`); } seen.push({ r: b, t }); } });
    console.log(`PROBE ${JSON.stringify({ frame: f, id, bad: [...new Set(bad)] })}`); }, 30); return () => clearTimeout(h); });
  return null;
};
export const VideoComp: React.FC<Timeline> = ({ scenes, brand, probe }) => (
  <BrandCtx.Provider value={{ ...DEFAULT_BRAND, ...brand, colors: { ...DEFAULT_BRAND.colors, ...brand?.colors } }}>
    <AbsoluteFill data-stage style={{ background: brand?.colors?.bg ?? "#10131c" }}>
      {scenes.map((x, i) => { const v = x.visual || {}, C = v.type === "3d" ? Scene3D : v.type === "custom" ? CUSTOM[v.name] : SCENES[v.type], prev = scenes[i - 1]; return (
        <Sequence key={x.id} from={x.from} durationInFrames={x.frames} name={x.id}>
          <SceneCtx.Provider value={{ dur: x.frames / 24, seed: i + 1 }}>
            <Enter n={i} hard={i === 0 || v.cut || (v.type === "3d" && prev?.visual?.type === "3d" && v.place === prev.visual.place)}>{C ? <C v={v} /> : null}</Enter>
            {probe && <Probe id={x.id} />}
          </SceneCtx.Provider>
        </Sequence>); })}
    </AbsoluteFill>
  </BrandCtx.Provider>
);
