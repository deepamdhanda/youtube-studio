// Still pictures: thumbnails (1280x720), channel profile picture (800x800) and banner (2560x1440).
import React, { useLayoutEffect, useMemo, useRef } from "react";
import { AbsoluteFill } from "remotion";
import * as THREE from "three";
import { stack } from "./fonts";
import { buildWorld, renderer } from "./scene3d";
import { BrandCtx, DEFAULT_BRAND, ink, T, type Brand } from "./ui";

const mk = (b?: Brand): Brand => ({ ...DEFAULT_BRAND, ...b, colors: { ...DEFAULT_BRAND.colors, ...b?.colors } });
const World: React.FC<{ v: any; w: number; h: number; brand: Brand; style?: React.CSSProperties; at?: number; dx?: number; dy?: number }> = ({ v, w, h, brand, style, at = 6, dx = 0, dy = 0 }) => {
  const cv = useRef<HTMLCanvasElement>(null), k = useMemo(() => buildWorld({ ...v, headline: undefined, camera: { move: "none", ...(Array.isArray(v.camera) ? v.camera[0] : v.camera) } }, [brand.colors.bg, brand.colors.bg2], w / h), [v, w, h, brand]);
  useLayoutEffect(() => { const gl = renderer(w, h); gl.outputColorSpace = THREE.SRGBColorSpace; k.draw(at, at); if (dx || dy) k.st.camera.setViewOffset(w, h, dx * w, dy * h, w, h); gl.render(k.st.scene, k.st.camera); gl.getContext().finish(); cv.current!.getContext("2d")!.drawImage(gl.domElement, 0, 0); });
  return <canvas ref={cv} width={w} height={h} style={{ width: w, height: h, filter: "saturate(1.25) contrast(1.06)", ...style }} />;
};
/** data: { text (2-4 words, *accent*), tag?, scene (a 3D scene), layout: left | right | top | split, color? } */
export const Thumb: React.FC<{ data: any; brand?: Brand }> = ({ data, brand }) => {
  const b = mk(brand), L = data.layout ?? "left", c = data.color ?? b.colors.accent, font = stack(b.titleFont), stroke: React.CSSProperties = { WebkitTextStroke: "22px #0b0d14", paintOrder: "stroke fill" };
  const words = String(data.text || ""), scene = data.scene || { place: "studio", things: [] };
  const block = (w: number, h: number, max: number, align: any = "left", plain = false) => <T w={w} h={h} max={max} min={70} title align={align} lh={1.04} color={plain ? ink(c) : "#fff"} accent={plain ? "#d3222e" : c} style={plain ? {} : stroke}>{words}</T>;
  const tag = data.tag && <div style={{ position: "absolute", right: 34, top: 30, background: "#e11d2e", color: "#fff", fontFamily: font, fontWeight: 800, fontSize: 60, lineHeight: 1.3, padding: "4px 28px", borderRadius: 16, transform: "rotate(3deg)", border: "6px solid #fff" }}>{data.tag}</div>;
  return <BrandCtx.Provider value={b}><AbsoluteFill style={{ background: b.colors.bg, overflow: "hidden" }}>
    {L === "split" ? <><div style={{ position: "absolute", left: 540, top: 0 }}><World v={scene} w={740} h={720} brand={b} /></div><div style={{ position: "absolute", left: -60, top: -20, width: 660, height: 760, background: c, transform: "skewX(-6deg)", borderRight: "14px solid #fff" }} /><div style={{ position: "absolute", left: 36, top: 0, height: 720, display: "flex", alignItems: "center" }}>{block(500, 620, 190, "left", true)}</div></>
      : <><World v={{ ...scene, camera: { ...(scene.camera || {}), zoom: (scene.camera?.zoom ?? 1) * (L === "top" ? 0.85 : 0.72) } }} w={1280} h={720} brand={b} dx={L === "left" ? -0.22 : L === "right" ? 0.22 : 0} dy={L === "top" ? -0.12 : 0} />
        {L === "left" && <div style={{ position: "absolute", left: 0, top: 0, width: 800, height: 720, background: `linear-gradient(90deg, ${b.colors.bg} 34%, ${b.colors.bg}00)` }} />}{L === "right" && <div style={{ position: "absolute", right: 0, top: 0, width: 800, height: 720, background: `linear-gradient(270deg, ${b.colors.bg} 34%, ${b.colors.bg}00)` }} />}{L === "top" && <div style={{ position: "absolute", left: 0, top: 0, width: 1280, height: 330, background: `linear-gradient(${b.colors.bg}f2 30%, ${b.colors.bg}00)` }} />}
        <div style={{ position: "absolute", ...(L === "top" ? { left: 50, top: 26, width: 1180 } : L === "right" ? { right: 40, top: 0, height: 720, display: "flex", alignItems: "center" } : { left: 44, top: 0, height: 720, display: "flex", alignItems: "center" }) }}>{L === "top" ? block(1180, 250, 210, "center") : block(640, 600, 200, L === "right" ? "right" : "left")}</div></>}
    {tag}<div style={{ position: "absolute", inset: 0, boxShadow: `inset 0 0 0 12px ${c}` }} />
  </AbsoluteFill></BrandCtx.Provider>;
};
/** Profile picture: still clear as a small circle, so one 3D object and at most a letter or two. */
export const Profile: React.FC<{ data: any; brand?: Brand }> = ({ data, brand }) => { const b = mk(brand); return <BrandCtx.Provider value={b}><AbsoluteFill style={{ background: `radial-gradient(circle at 50% 38%, ${b.colors.accent}, ${b.colors.bg2} 74%)` }}><div style={{ position: "absolute", inset: 0, borderRadius: "50%", overflow: "hidden" }}><World v={{ ...data.scene, place: "studio" }} w={800} h={800} brand={{ ...b, colors: { ...b.colors, bg: data.bg ?? b.colors.accent, bg2: data.bg2 ?? b.colors.accent2 } }} /></div>{data.letters && <div style={{ position: "absolute", left: 130, top: 540 }}><T w={540} h={170} max={170} title color="#fff" style={{ WebkitTextStroke: "24px #0b0d14", paintOrder: "stroke fill" }}>{data.letters}</T></div>}<div style={{ position: "absolute", inset: 10, borderRadius: "50%", border: `20px solid ${b.colors.surface}` }} /></AbsoluteFill></BrandCtx.Provider>; };
/** Banner: every word stays inside YouTube's safe area (1546x423 in the middle), so no device cuts it. */
export const Banner: React.FC<{ data: any; brand?: Brand }> = ({ data, brand }) => { const b = mk(brand), x = (2560 - 1546) / 2, y = (1440 - 423) / 2; return <BrandCtx.Provider value={b}><AbsoluteFill style={{ background: b.colors.bg }}><World v={data.scene} w={2560} h={1440} brand={b} /><AbsoluteFill style={{ background: `linear-gradient(90deg, ${b.colors.bg}00 8%, ${b.colors.bg}d9 32% 68%, ${b.colors.bg}00 92%)` }} /><div style={{ position: "absolute", left: x + 20, top: y + 16, width: 1506, height: 391, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 6 }}><T w={1480} h={190} max={170} title color="#fff">{data.name}</T><T w={1440} h={84} max={58} color={b.colors.accent}>{data.tagline}</T>{data.schedule && <T w={1300} h={60} max={40} weight={500} color="#ffffff">{data.schedule}</T>}</div></AbsoluteFill></BrandCtx.Provider>; };
