// Small parts shared by every scene: brand, text that always fits, entrances, backgrounds.
import React, { createContext, useContext, useMemo } from "react";
import { AbsoluteFill, interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { stack } from "./fonts";
import { rng } from "./world3d/kit";

export const W = 1920, H = 1080, MX = 130, MY = 96;
export type Brand = { name?: string; handle?: string; font?: string; titleFont?: string; look?: string; colors: { bg: string; bg2: string; surface: string; text: string; muted: string; accent: string; accent2: string } };
export const DEFAULT_BRAND: Brand = { font: "Mukta", titleFont: "Mukta", colors: { bg: "#10131c", bg2: "#1d2740", surface: "#ffffff", text: "#ffffff", muted: "#b9c2d6", accent: "#ffc93c", accent2: "#4cc9f0" } };
export const BrandCtx = createContext<Brand>(DEFAULT_BRAND);
export const useB = () => useContext(BrandCtx);
/** Scene clock: s = seconds since the scene began, dur = its length, cue(i) = when item i appears. */
export const SceneCtx = createContext<{ dur: number; seed: number }>({ dur: 5, seed: 1 });
export const useS = () => { const f = useCurrentFrame(), { fps } = useVideoConfig(), c = useContext(SceneCtx); return { s: f / fps, ...c }; };

const lum = (h: string) => { const n = parseInt(h.slice(1, 7), 16), c = [n >> 16, (n >> 8) & 255, n & 255].map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
export const ink = (bg: string) => (lum(bg) > 0.36 ? "#14161c" : "#ffffff");

let ctx: CanvasRenderingContext2D | null = null;
const width = (t: string, size: number, font: string, weight: number) => { ctx ??= document.createElement("canvas").getContext("2d")!; ctx.font = `${weight} ${size}px ${font}`; return ctx.measureText(t).width; };
const lines = (text: string, size: number, w: number, font: string, weight: number) => { let n = 0; for (const para of text.split("\n")) { let cur = ""; n++; for (const word of para.split(/\s+/)) { if (width(word, size, font, weight) > w) return 99; const t = cur ? `${cur} ${word}` : word; if (width(t, size, font, weight) > w && cur) { n++; cur = word; } else cur = t; } } return n; };
/** The biggest size at which the text fits the box. */
export const fit = (text: string, w: number, h: number, max: number, font: string, weight = 800, lh = 1.18, min = 22) => { const t = text.replace(/\*/g, ""); let s = max; while (s > min && lines(t, s, w * 0.97, font, weight) * s * lh > h) s -= Math.max(1, Math.round(s * 0.03)); return s; };

/** Text in a box. *word* takes the accent colour. */
export const T: React.FC<{ children: React.ReactNode; w: number; h: number; max: number; min?: number; color?: string; accent?: string; weight?: number; title?: boolean; align?: "left" | "center" | "right"; lh?: number; style?: React.CSSProperties; el?: string }> = ({ children, w, h, max, min, color, accent, weight = 800, title, align = "center", lh = 1.18, style, el = "text" }) => {
  const b = useB(), font = stack(title ? b.titleFont : b.font), text = Array.isArray(children) ? children.join("") : String(children ?? "");
  const size = useMemo(() => fit(text, w, h, max, font, weight, lh, min), [text, w, h, max, font, weight, lh, min]);
  return <div data-el={el} style={{ width: w, maxHeight: h + size * 0.3, fontFamily: font, fontWeight: weight, fontSize: size, lineHeight: lh, color: color ?? b.colors.text, textAlign: align, whiteSpace: "pre-wrap", ...style }}>
    {text.split(/(\*[^*]+\*)/).map((x, i) => (x.startsWith("*") && x.length > 2 ? <span key={i} style={{ color: accent ?? b.colors.accent }}>{x.slice(1, -1)}</span> : x))}</div>;
};
export const ease = (x: number) => { const p = Math.min(1, Math.max(0, x)); return 1 - Math.pow(1 - p, 3); };
export const back = (x: number) => { const p = Math.min(1, Math.max(0, x)); return p === 0 ? 0 : p === 1 ? 1 : 1 + 2.1 * Math.pow(p - 1, 3) + 1.1 * Math.pow(p - 1, 2); };
/** Appears at second `at`. */
export const In: React.FC<{ at?: number; from?: "up" | "down" | "left" | "right" | "pop" | "fade"; children: React.ReactNode; style?: React.CSSProperties; dur?: number }> = ({ at = 0, from = "up", children, style, dur = 0.45 }) => {
  const { s } = useS(), p = ease((s - at) / dur), q = back((s - at) / dur), d = (1 - p) * 60;
  const t = from === "pop" ? `scale(${0.6 + 0.4 * q})` : from === "up" ? `translateY(${d}px)` : from === "down" ? `translateY(${-d}px)` : from === "left" ? `translateX(${-d * 1.6}px)` : from === "right" ? `translateX(${d * 1.6}px)` : "";
  return <div style={{ opacity: Math.min(1, p * 1.4), transform: t, ...style }}>{children}</div>;
};

/** Moving backgrounds. Each scene gets its own by seed, so the picture never sits still or repeats for long. */
export const Bg: React.FC<{ kind?: string }> = ({ kind }) => {
  const b = useB().colors, { s, seed } = useS(), r = useMemo(() => { const g = rng(seed * 97 + 5); return Array.from({ length: 40 }, () => g()); }, [seed]);
  const kinds = ["glow", "grid", "rays", "dots", "waves", "paper", "blocks"], k = kind && kinds.includes(kind) ? kind : kinds[Math.floor(r[0] * kinds.length)];
  const base = `linear-gradient(${120 + r[1] * 120}deg, ${b.bg}, ${b.bg2})`;
  const drift = s * 14;
  return <AbsoluteFill style={{ background: base, overflow: "hidden" }}>
    {k === "glow" && [0, 1, 2].map((i) => <div key={i} style={{ position: "absolute", width: 1100, height: 1100, borderRadius: "50%", left: r[i + 2] * 1500 - 300 + Math.sin(s * 0.35 + i * 2) * 90, top: r[i + 6] * 900 - 400 + Math.cos(s * 0.3 + i) * 80, background: `radial-gradient(circle, ${[b.accent, b.accent2, b.bg2][i]}55, transparent 65%)` }} />)}
    {k === "grid" && <div style={{ position: "absolute", inset: -200, backgroundImage: `linear-gradient(${b.accent2}22 2px, transparent 2px), linear-gradient(90deg, ${b.accent2}22 2px, transparent 2px)`, backgroundSize: "90px 90px", transform: `perspective(900px) rotateX(${28 + r[3] * 14}deg) translateY(${drift % 90}px)` }} />}
    {k === "rays" && <div style={{ position: "absolute", left: W / 2 - 1500, top: H / 2 - 1500, width: 3000, height: 3000, background: `repeating-conic-gradient(${b.accent}16 0 9deg, transparent 9deg 18deg)`, transform: `rotate(${s * 3 + r[4] * 90}deg)` }} />}
    {k === "dots" && <div style={{ position: "absolute", inset: -100, backgroundImage: `radial-gradient(${b.accent}40 4px, transparent 5px)`, backgroundSize: "64px 64px", transform: `translate(${drift % 64}px, ${(drift * 0.6) % 64}px)` }} />}
    {k === "waves" && <svg width={W} height={H} style={{ position: "absolute" }}>{[0, 1, 2, 3].map((i) => <path key={i} d={`M0 ${640 + i * 110} ${Array.from({ length: 25 }, (_, x) => `L${x * 80} ${640 + i * 110 + Math.sin(x * 0.55 + s * (0.7 + i * 0.12) + i) * 46}`).join(" ")} L${W} ${H} L0 ${H}Z`} fill={i % 2 ? b.accent : b.accent2} opacity={0.09 + i * 0.03} />)}</svg>}
    {k === "paper" && Array.from({ length: 9 }, (_, i) => <div key={i} style={{ position: "absolute", left: r[i + 5] * W - 200, top: r[i + 14] * H - 200, width: 260 + r[i + 20] * 360, height: 220 + r[i + 21] * 260, background: i % 2 ? b.accent2 : b.accent, opacity: 0.08, borderRadius: 28, transform: `rotate(${r[i + 9] * 60 - 30 + Math.sin(s * 0.4 + i) * 4}deg)` }} />)}
    {k === "blocks" && Array.from({ length: 12 }, (_, i) => <div key={i} style={{ position: "absolute", bottom: 0, left: i * 165, width: 150, height: 120 + r[i + 8] * 420 + Math.sin(s * 0.8 + i) * 26, background: `linear-gradient(${b.accent2}2e, transparent)`, borderRadius: "18px 18px 0 0" }} />)}
    <AbsoluteFill style={{ background: "radial-gradient(ellipse at center, transparent 55%, rgba(0,0,0,.34))" }} />
  </AbsoluteFill>;
};
export const Card: React.FC<{ children: React.ReactNode; style?: React.CSSProperties; color?: string }> = ({ children, style, color }) => { const b = useB(); return <div style={{ background: color ?? b.colors.surface, borderRadius: 30, boxShadow: "0 18px 50px rgba(0,0,0,.28)", ...style }}>{children}</div>; };
export { AbsoluteFill, interpolate };
