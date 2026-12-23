// 3D scenes from plain data: a place, a list of things, how they move and what the camera does.
// Everything is worked out from time, so any frame can be drawn alone (parts render on different machines).
import React, { useLayoutEffect, useMemo, useRef } from "react";
import { AbsoluteFill } from "remotion";
import * as THREE from "three";
import { stack } from "./fonts";
import { back, ease, H, In, T, useB, useS, W } from "./ui";
import * as K from "./world3d/kit";
import * as C from "./world3d/city";
import type { V3 } from "./world3d/kit";

type Obj = { o: THREE.Object3D; tick?: (t: number) => void; h: number; r: number };
const { P, box, cyl, ball, torus, join, mesh } = K;
const D = Math.PI / 180;

// ---------- things ----------
type Prop = Record<string, any>;
const GEO: Record<string, (p: Prop) => THREE.BufferGeometry> = {
  car: (p) => C.carGeo(p.color), auto: () => C.autoGeo(), ship: (p) => C.shipGeo(p.seed ?? 3), engine: () => C.engineGeo(), coach: (p) => C.coachGeo(p.color), cone_sign: () => C.coneGeo(), sign: () => C.signGeo(),
  building: (p) => C.buildingGeo(p.seed ?? 1, p.size?.[0] ?? 7, p.size?.[1] ?? 12, p.size?.[2] ?? 7), hill: (p) => C.hillGeo(p.seed ?? 1, p.color ?? "#6fa35a"),
  tree: (p) => K.treeGeo(p.seed ?? 1, p.color), palm: (p) => K.palmGeo(p.seed ?? 1), rock: (p) => K.rockGeo(p.seed ?? 1, p.color), horse: (p) => K.horseGeo(p.color), elephant: (p) => K.elephantGeo(p.color), chariot: () => K.chariotGeo(),
  soldier: (p) => K.soldierGeo({ cloth: p.color ?? "#c2452d", armour: "#b98a3a", spear: true }), walker: (p) => K.soldierGeo({ cloth: p.color ?? "#2f5fae", top: p.top ?? "#e8a25c", spear: false }),
  truck: (p) => join([P(box(2.3, 2.5, 5), p.color ?? "#2f7fd1", [0, 2, -1]), P(box(2.2, 1.9, 1.7), "#f2b632", [0, 1.55, 2.5]), P(box(1.9, 0.8, 0.1), "#22384c", [0, 1.95, 3.37]), P(box(2.3, 0.35, 7), "#26262b", [0, 0.65, 0]), ...[[-1.05, 2.3], [1.05, 2.3], [-1.05, -0.6], [1.05, -0.6], [-1.05, -2.2], [1.05, -2.2]].map(([x, z]) => P(cyl(0.52, 0.52, 0.32, 14), "#1d1d22", [x, 0.52, z], [0, 0, Math.PI / 2]))]),
  bus: (p) => join([P(box(2.5, 2.5, 9), p.color ?? "#d3222e", [0, 1.95, 0]), P(box(2.54, 0.9, 8.2), "#22384c", [0, 2.35, 0]), P(box(2.2, 1.1, 0.1), "#22384c", [0, 2.25, 4.52]), ...[[-1.1, 3], [1.1, 3], [-1.1, -3], [1.1, -3]].map(([x, z]) => P(cyl(0.55, 0.55, 0.3, 14), "#1d1d22", [x, 0.55, z], [0, 0, Math.PI / 2]))]),
  plane: (p) => join([P(cyl(0.9, 0.9, 11, 12), "#f3f1ea", [0, 0, 0], [Math.PI / 2, 0, 0]), P(new THREE.ConeGeometry(0.9, 2, 12), "#f3f1ea", [0, 0, 6.5], [Math.PI / 2, 0, 0]), P(new THREE.ConeGeometry(0.9, 3, 12), "#f3f1ea", [0, 0, -7], [-Math.PI / 2, 0, 0]), P(box(14, 0.18, 2.1), p.color ?? "#2f7fd1", [0, -0.2, 0.3]), P(box(5, 0.14, 1.2), p.color ?? "#2f7fd1", [0, 0.3, -7]), P(box(0.16, 2.2, 1.7), p.color ?? "#2f7fd1", [0, 1.4, -7]), P(cyl(0.42, 0.42, 1.6, 10), "#8a8f98", [-3.2, -0.6, 0.7], [Math.PI / 2, 0, 0]), P(cyl(0.42, 0.42, 1.6, 10), "#8a8f98", [3.2, -0.6, 0.7], [Math.PI / 2, 0, 0])]),
  rocket: (p) => join([P(cyl(0.8, 0.8, 6, 14), "#f3f1ea", [0, 4, 0]), P(new THREE.ConeGeometry(0.8, 2, 14), p.color ?? "#d3222e", [0, 8, 0]), P(cyl(0.5, 0.75, 1, 12), "#3a3d46", [0, 0.6, 0]), ...[0, 1, 2, 3].map((i) => P(box(0.12, 1.9, 1.3), p.color ?? "#d3222e", [Math.sin(i * 90 * D) * 1.1, 1.7, Math.cos(i * 90 * D) * 1.1], [0, i * 90 * D, 0])), P(cyl(0.82, 0.82, 0.3, 14), p.color ?? "#d3222e", [0, 5.2, 0])]),
  house: (p) => join([P(box(5, 3, 4.4), p.color ?? "#e6c98a", [0, 1.5, 0]), P(new THREE.ConeGeometry(4.1, 2.2, 4), "#b5482f", [0, 4.1, 0], [0, 45 * D, 0]), P(box(1.1, 2, 0.1), "#6b4423", [0, 1, 2.22]), P(box(1, 1, 0.1), "#33465a", [-1.6, 1.8, 2.22]), P(box(1, 1, 0.1), "#33465a", [1.6, 1.8, 2.22])]),
  temple: () => join([P(box(8, 0.8, 8), "#c9a06a", [0, 0.4, 0]), P(box(5.4, 3.4, 5.4), "#d9b27c", [0, 2.5, 0]), ...[0, 1, 2, 3, 4, 5].map((i) => P(box(4.9 - i * 0.72, 1.15, 4.9 - i * 0.72), i % 2 ? "#c9a06a" : "#e0bd8a", [0, 4.7 + i * 1.1, 0])), P(ball(0.55, 1), "#f2b632", [0, 11.2, 0]), P(box(1.7, 2.5, 0.2), "#4a3020", [0, 2.05, 2.72])]),
  tower: (p) => join([P(cyl(1.5, 2.3, 14, 12), p.color ?? "#d9b27c", [0, 7, 0]), P(cyl(2.1, 1.9, 0.8, 12), "#f4ead8", [0, 14.2, 0]), P(cyl(1.3, 1.5, 2, 12), "#c9a06a", [0, 15.5, 0]), P(new THREE.ConeGeometry(1.8, 2, 12), "#b5482f", [0, 17.4, 0])]),
  wall: (p) => join([P(box(12, 5, 1.6), p.color ?? "#b98a5a", [0, 2.5, 0]), ...Array.from({ length: 7 }, (_, i) => P(box(1, 1, 1.6), p.color ?? "#b98a5a", [-5.4 + i * 1.8, 5.5, 0]))]),
  bridge: (p) => join([P(box(22, 0.7, 5), "#7d828c", [0, 4, 0]), ...[-7.5, 0, 7.5].map((x) => P(box(1.3, 4, 4.4), "#a7abb3", [x, 2, 0])), P(box(22, 0.7, 0.2), p.color ?? "#d97a2b", [0, 4.8, 2.4]), P(box(22, 0.7, 0.2), p.color ?? "#d97a2b", [0, 4.8, -2.4])]),
  crate: (p) => join([P(box(1, 1, 1), p.color ?? "#c08a4e", [0, 0.5, 0]), P(box(1.06, 0.12, 1.06), "#8a5a2c", [0, 0.08, 0]), P(box(1.06, 0.12, 1.06), "#8a5a2c", [0, 0.94, 0])]),
  container: (p) => join([P(box(2.4, 2.5, 6), p.color ?? "#e0452f", [0, 1.25, 0]), ...Array.from({ length: 9 }, (_, i) => P(box(2.46, 2.2, 0.12), p.color2 ?? "#b9331f", [0, 1.25, -2.6 + i * 0.65]))]),
  barrel: (p) => join([P(cyl(0.55, 0.55, 1.5, 14), p.color ?? "#2f7fd1", [0, 0.75, 0]), P(torus(0.56, 0.05, 16, 5), "#dfe5ea", [0, 0.45, 0], [Math.PI / 2, 0, 0]), P(torus(0.56, 0.05, 16, 5), "#dfe5ea", [0, 1.05, 0], [Math.PI / 2, 0, 0])]),
  coin: (p) => join([P(cyl(0.5, 0.5, 0.12, 20), p.color ?? "#f2b632", [0, 0.06, 0]), P(cyl(0.36, 0.36, 0.14, 20), "#ffd96b", [0, 0.06, 0])]),
  note: (p) => join([P(box(1.6, 0.05, 0.8), p.color ?? "#57a773", [0, 0.03, 0]), P(cyl(0.2, 0.2, 0.06, 12), "#e9fbef", [0, 0.035, 0])]),
  phone: (p) => join([P(box(1.5, 3, 0.16), "#15171d", [0, 1.5, 0]), P(box(1.34, 2.7, 0.02), p.color ?? "#4cc9f0", [0, 1.5, 0.09])]),
  book: (p) => join([P(box(1.6, 0.36, 2.2), "#f7f1df", [0, 0.2, 0]), P(box(1.7, 0.07, 2.3), p.color ?? "#c2383a", [0, 0.03, 0]), P(box(1.7, 0.07, 2.3), p.color ?? "#c2383a", [0, 0.38, 0])]),
  gear: (p) => join([P(cyl(1, 1, 0.35, 24), p.color ?? "#9aa3b2", [0, 0, 0], [Math.PI / 2, 0, 0]), ...Array.from({ length: 10 }, (_, i) => P(box(0.34, 0.4, 0.35), p.color ?? "#9aa3b2", [Math.sin(i * 36 * D) * 1.12, Math.cos(i * 36 * D) * 1.12, 0], [0, 0, -i * 36 * D])), P(cyl(0.3, 0.3, 0.42, 14), "#3a3d46", [0, 0, 0], [Math.PI / 2, 0, 0])]),
  wheel: (p) => join([P(torus(1, 0.22, 26, 8), "#1d1d22"), P(cyl(0.7, 0.7, 0.16, 18), p.color ?? "#c9ccd2", [0, 0, 0], [Math.PI / 2, 0, 0]), P(cyl(0.18, 0.18, 0.24, 10), "#f2b632", [0, 0, 0], [Math.PI / 2, 0, 0])]),
  pipe: (p) => join([P(cyl(0.6, 0.6, 6, 14), p.color ?? "#8a8f98", [0, 0.6, 0], [0, 0, Math.PI / 2]), P(cyl(0.74, 0.74, 0.4, 14), "#5a5d66", [-2.8, 0.6, 0], [0, 0, Math.PI / 2]), P(cyl(0.74, 0.74, 0.4, 14), "#5a5d66", [2.8, 0.6, 0], [0, 0, Math.PI / 2])]),
  tank: (p) => join([P(cyl(2, 2, 3.4, 18), p.color ?? "#2a2d35", [0, 1.7, 0]), P(cyl(0.7, 2, 0.8, 18), p.color ?? "#2a2d35", [0, 3.8, 0]), P(cyl(0.6, 0.6, 0.25, 14), "#4a4e59", [0, 4.3, 0])]),
  lamp: () => join([P(cyl(0.07, 0.11, 6, 8), "#4a4e59", [0, 3, 0]), P(box(1.5, 0.1, 0.12), "#4a4e59", [0.7, 6, 0]), P(box(0.7, 0.14, 0.34), "#fff3b0", [1.3, 5.9, 0])]),
  windmill: () => join([P(cyl(0.18, 0.42, 12, 10), "#f3f1ea", [0, 6, 0]), P(box(0.7, 0.7, 1.4), "#dfe5ea", [0, 12.2, 0])]),
  pylon: () => join([...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([x, z]) => P(cyl(0.06, 0.09, 10, 5), "#8a8f98", [x * 0.65, 5, z * 0.65], [z * -0.07, 0, x * 0.07])), P(box(6, 0.18, 0.18), "#8a8f98", [0, 8.2, 0]), P(box(4.4, 0.18, 0.18), "#8a8f98", [0, 9.6, 0])]),
  solar: () => join([P(box(3.2, 0.1, 2), "#1f3a8a", [0, 1.4, 0], [0.5, 0, 0]), P(box(3.3, 0.06, 2.1), "#dfe5ea", [0, 1.35, -0.02], [0.5, 0, 0]), P(cyl(0.08, 0.08, 1.4, 6), "#8a8f98", [0, 0.7, 0])]),
  bulb: (p) => join([P(ball(0.8, 2), p.color ?? "#ffe98a", [0, 1.8, 0]), P(cyl(0.42, 0.36, 0.6, 12), "#9aa3b2", [0, 0.85, 0]), P(cyl(0.2, 0.2, 0.2, 10), "#3a3d46", [0, 0.48, 0])]),
  battery: (p) => join([P(cyl(0.8, 0.8, 2.4, 18), "#22252d", [0, 1.2, 0]), P(cyl(0.82, 0.82, 0.9, 18), p.color ?? "#f2b632", [0, 1.95, 0]), P(cyl(0.3, 0.3, 0.25, 12), "#c9ccd2", [0, 2.52, 0])]),
  magnet: () => join([P(new THREE.TorusGeometry(1.1, 0.35, 8, 18, Math.PI), "#d3222e", [0, 1.6, 0]), P(cyl(0.35, 0.35, 0.8, 10), "#d3222e", [-1.1, 1.2, 0]), P(cyl(0.35, 0.35, 0.8, 10), "#d3222e", [1.1, 1.2, 0]), P(cyl(0.36, 0.36, 0.5, 10), "#dfe5ea", [-1.1, 0.6, 0]), P(cyl(0.36, 0.36, 0.5, 10), "#dfe5ea", [1.1, 0.6, 0])]),
  arrow: (p) => join([P(cyl(0.16, 0.16, 2, 8), p.color ?? "#ffc93c", [0, 1, 0]), P(new THREE.ConeGeometry(0.42, 0.9, 10), p.color ?? "#ffc93c", [0, 2.4, 0])]),
  // A straight bar between two points: cables, struts, ropes, poles.
  beam: (p) => { const a = new THREE.Vector3(...((p.from ?? [0, 0, 0]) as V3)), b = new THREE.Vector3(...((p.to ?? [0, 3, 0]) as V3)), d = b.clone().sub(a), L = Math.max(0.05, d.length()), g = P(cyl(p.width ?? 0.08, p.width ?? 0.08, L, 8), p.color ?? "#e9ecef"); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())); g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2); return g; },
  box: (p) => P(box(...((p.size ?? [1, 1, 1]) as V3)), p.color ?? "#4cc9f0", [0, (p.size?.[1] ?? 1) / 2, 0]), plate: (p) => P(box(...((p.size ?? [6, 0.2, 6]) as V3)), p.color ?? "#e6e0d2", [0, (p.size?.[1] ?? 0.2) / 2, 0]),
  cylinder: (p) => P(cyl(p.size?.[0] ?? 0.5, p.size?.[2] ?? p.size?.[0] ?? 0.5, p.size?.[1] ?? 1, 28), p.color ?? "#4cc9f0", [0, (p.size?.[1] ?? 1) / 2, 0]), sphere: (p) => P(ball(p.size?.[0] ?? 0.6, 3), p.color ?? "#ff6b6b", [0, p.size?.[0] ?? 0.6, 0]),
  cone: (p) => P(new THREE.ConeGeometry(p.size?.[0] ?? 0.6, p.size?.[1] ?? 1.4, 24), p.color ?? "#ffc93c", [0, (p.size?.[1] ?? 1.4) / 2, 0]), ring: (p) => P(torus(p.size?.[0] ?? 1, p.size?.[1] ?? 0.15, 36, 10), p.color ?? "#ffc93c"),
};
export const KINDS = [...Object.keys(GEO), "person", "worker", "globe", "moon", "sun", "fire", "smoke", "flag", "water", "group", "bar"];
const seat = (o: THREE.Object3D): Obj => { const b = new THREE.Box3().setFromObject(o), z = b.getSize(new THREE.Vector3()); return { o, h: b.max.y, r: Math.max(z.x, z.z) / 2 }; };
const globe = (moon = false) => { const g = K.ball(1, 4).toNonIndexed() as THREE.BufferGeometry, n = g.attributes.position.count, col = new Float32Array(n * 3), v = g.attributes.position, a = new THREE.Color(), f = (x: number, y: number, z: number) => Math.sin(x * 2.3 + 1) + Math.sin(y * 2.9 + z * 1.7) + Math.sin(z * 3.1 - x * 1.3) + 0.5 * Math.sin(x * 7 + y * 5); for (let i = 0; i < n; i += 3) { const k = f(v.getX(i), v.getY(i), v.getZ(i)), y = Math.abs(v.getY(i)); a.set(moon ? (k > 0.7 ? "#a9adb5" : k < -0.8 ? "#80848d" : "#c6c9cf") : y > 0.9 ? "#f3f8ff" : k > 0.55 ? (k > 1.5 ? "#8fae5a" : "#4f9d54") : "#2a7fc4"); for (let j = 0; j < 3; j++) col.set([a.r, a.g, a.b], (i + j) * 3); } g.setAttribute("color", new THREE.BufferAttribute(col, 3)); g.computeVertexNormals(); return new THREE.Mesh(g, K.vmat()); };
const single = (p: Prop): Obj => {
  switch (p.kind) {
    case "person": case "worker": { const q = p.kind === "worker" ? C.worker() : K.person({ cloth: p.color ?? "#2f5fae", top: p.top ?? "#e8a25c", skin: p.skin, turban: p.turban, woman: p.woman, helmet: p.helmet, beard: p.beard }), off = (p.seed ?? 0) * 1.7; return { o: q.group, h: 1.85, r: 0.4, tick: (t) => (p.walk || p.move?.to ? q.walk((t + off) * 6.5) : q.idle(t + off)) }; }
    case "globe": case "moon": { const m = globe(p.kind === "moon"), g = new THREE.Group(); m.position.y = 1; g.add(m); return { o: g, h: 2, r: 1, tick: (t) => { m.rotation.y = t * (p.spin ?? 0.25); } }; }
    case "sun": { const g = new THREE.Group(), m = new THREE.Mesh(ball(1, 3), K.glow("#ffd35c")), h = new THREE.Mesh(ball(1.25, 3), K.glow("#ff9f1c", 0.28)); g.add(m, h); g.position.y = 1; const w = new THREE.Group(); w.add(g); return { o: w, h: 2.2, r: 1.2, tick: (t) => { h.scale.setScalar(1 + 0.05 * Math.sin(t * 2)); } }; }
    case "fire": { const f = K.fire(14, 1, 1, 1.5, p.seed ?? 5); return { o: f.group, h: 2, r: 0.8, tick: (t) => f.tick(t) }; }
    case "smoke": { const f = K.puffs(16, p.color ?? "#d9dde4", { spread: 1, rise: 4, size: 0.7 }); return { o: f.group, h: 4, r: 1, tick: (t) => f.tick(t) }; }
    case "flag": { const f = K.flag(1.8, 1.1, p.color ?? "#ff8a1f", 4); return { o: f.group, h: 4, r: 1, tick: f.tick }; }
    case "water": { const z = p.size ?? [20, 20], w = K.water(z[0], z[1], 34, p.color ?? "#2aa7c9", { amp: p.amp ?? 0.14 }); return { o: w.mesh, h: 0.2, r: 0.1, tick: w.tick }; }
    case "bar": { const m = mesh([P(box(1.4, 1, 1.4), p.color ?? "#ffc93c", [0, 0.5, 0])]), g = new THREE.Group(); g.add(m); const hgt = Math.max(0.05, +p.value || 1), at = p.t ?? 0.4; return { o: g, h: hgt, r: 0.7, tick: (t) => { m.scale.y = Math.max(0.01, hgt * ease((t - at) / 1.1)); } }; }
    case "windmill": { const g = new THREE.Group(); g.add(mesh(GEO.windmill(p))); const b = mesh([0, 1, 2].map((i) => { const x = P(box(0.35, 5.4, 0.08), "#ffffff", [0, 2.8, 0]); return x.rotateZ((i * 120) * D); })); b.position.set(0, 12.2, 0.85); g.add(b); return { o: g, h: 13, r: 3, tick: (t) => { b.rotation.z = t * 1.4; } }; }
    case "group": { const g = new THREE.Group(), kids = (p.parts || []).slice(0, 30).map((q: Prop) => { const k = single(q); put(k.o, q); g.add(k.o); return k; }); const s = seat(g); return { ...s, tick: (t) => kids.forEach((k: Obj) => k.tick?.(t)) }; }
    default: { const f = GEO[p.kind] ?? GEO.box; return seat(mesh(f(p))); }
  }
};
const DIRS: Record<string, V3> = { up: [0, 0, 0], down: [0, 0, 180], right: [0, 0, -90], left: [0, 0, 90], in: [-90, 0, 0], out: [90, 0, 0] };
const rotOf = (p: Prop): V3 => p.rot ?? (p.dir ? DIRS[p.dir] : null) ?? [0, p.ry ?? 0, 0];
const put = (o: THREE.Object3D, p: Prop) => { o.position.set(...((p.at ?? [0, 0, 0]) as V3)); const r = rotOf(p); o.rotation.set(r[0] * D, r[1] * D, r[2] * D); o.scale.setScalar(p.s ?? 1); o.userData.y = o.position.y; };
/** Copies: layout "row" | "grid" | "ring" | "pile" | "scatter". Each copy can arrive one by one. */
const many = (p: Prop): Obj => {
  const n = Math.min(1500, p.count), g = (GEO[p.kind === "person" || p.kind === "worker" ? "walker" : p.kind] ?? GEO.box)(p.kind === "worker" ? { color: "#33465a", top: "#ff8a1f", ...p } : p), z = new THREE.Box3().setFromBufferAttribute(g.attributes.position as THREE.BufferAttribute).getSize(new THREE.Vector3()), gap = p.gap ?? 1.25, dx = z.x * gap, dz = z.z * gap, c = K.crowd(g, n, n < 300), r = K.rng(p.seed ?? 4), grp = new THREE.Group(); grp.add(c.mesh);
  const cols = p.cols ?? (p.layout === "row" ? n : Math.ceil(Math.sqrt(n * (dz / dx || 1)))), rows = Math.ceil(n / cols), R = p.radius ?? Math.max(3, (n * z.x * gap) / (Math.PI * 2)), sp = p.spread ?? Math.sqrt(n) * Math.max(z.x, z.z) * 1.6;
  const pos = Array.from({ length: n }, (_, i): [number, number, number, number] => { if (p.layout === "ring") { const a = (i / n) * Math.PI * 2; return [Math.sin(a) * R, 0, Math.cos(a) * R, a + Math.PI]; } if (p.layout === "scatter") { const a = r() * 6.283, q = Math.sqrt(r()) * sp; return [Math.sin(a) * q, 0, Math.cos(a) * q, r() * 6.28]; } if (p.layout === "pile" || p.layout === "stack") { const per = p.cols ?? 1; const k = i % (per * per); return [((k % per) - (per - 1) / 2) * dx, Math.floor(i / (per * per)) * z.y * 1.01, (Math.floor(k / per) - (per - 1) / 2) * dz, r() * (per > 1 ? 0.1 : 0.4)]; } return [((i % cols) - (cols - 1) / 2) * dx, 0, (Math.floor(i / cols) - (rows - 1) / 2) * dz, 0]; });
  const at = p.t ?? 0, over = p.over ?? Math.min(2, n * 0.05);
  const tick = (t: number) => pos.forEach(([x, y, zz, ry], i) => { const q = p.t == null && !p.over ? 1 : back((t - at - (i / n) * over) / 0.4); c.set(i, x, y + (p.walk ? Math.abs(Math.sin(t * 6 + i)) * 0.05 : 0) + (q < 1 ? (1 - q) * 1.5 : 0), zz, ry, Math.max(0.0001, q)); });
  tick(999);
  const xs = pos.map((q) => Math.max(Math.abs(q[0]), Math.abs(q[2])));
  return { o: grp, h: Math.max(...pos.map((q) => q[1])) + z.y, r: Math.max(...xs) + z.x / 2, tick };
};

// ---------- places ----------
const SKY: Record<string, { sky: [string, string, string]; fog: string; sun: string; power: number; amb: number; pos: V3 }> = {
  day: { sky: ["#3f9bea", "#9ad4f7", "#e9f6ff"], fog: "#dff1fb", sun: "#fff0cf", power: 2.7, amb: 1.55, pos: [14, 24, 16] }, morning: { sky: ["#5aa9e6", "#ffd6a5", "#fff1dc"], fog: "#ffe6c9", sun: "#ffd9a0", power: 2.6, amb: 1.4, pos: [-22, 14, 12] },
  sunset: { sky: ["#3b2a6b", "#e8615a", "#ffc371"], fog: "#f3a37a", sun: "#ffb36b", power: 2.7, amb: 1.25, pos: [-24, 10, -6] }, night: { sky: ["#070b1f", "#142452", "#35508f"], fog: "#1b2f63", sun: "#a9c4ff", power: 1.6, amb: 1.25, pos: [10, 24, 8] },
  storm: { sky: ["#2c3644", "#5a6b7d", "#93a3b1"], fog: "#8494a3", sun: "#dfe9f5", power: 1.7, amb: 1.35, pos: [8, 24, 10] }, space: { sky: ["#02030a", "#060a1c", "#0b1233"], fog: "#060a1c", sun: "#ffffff", power: 3.1, amb: 0.75, pos: [18, 12, 16] },
};
const PLACES: Record<string, { ground?: string[]; bump?: number; hills?: string; extra?: (add: (o: THREE.Object3D) => void, r: () => number, ticks: ((t: number) => void)[], R: number) => void }> = {
  studio: {}, field: { ground: ["#7cb85a", "#6fae50", "#88c265"], bump: 0.16, hills: "#6fa35a", extra: (add, r, _t, R) => { const g = K.crowd(K.treeGeo(2), 16); for (let i = 0; i < 16; i++) { const a = Math.PI + (r() - 0.5) * 3.1, d = R * (1.5 + r() * 1.6); g.set(i, Math.sin(a) * d, 0, Math.cos(a) * d - R * 0.5, r() * 6, 1 + r() * 0.8); } add(g.mesh); } },
  city: { ground: ["#5b606b", "#565b66", "#60656f"], bump: 0.02, extra: (add, r, _t, R) => { for (let i = 0; i < 9; i++) add(K.at(mesh(C.buildingGeo(i, 7 + r() * 3, 10 + r() * 14, 7)), [-40 + i * 10 + r() * 2, 0, -R - 9 - r() * 6])); for (let i = 0; i < 5; i++) add(K.at(mesh(C.buildingGeo(i + 3, 7, 14 + r() * 12, 7)), [-36 + i * 18, 0, -R - 24])); } },
  village: { ground: ["#c9a873", "#bf9d68", "#d3b27e"], bump: 0.1, hills: "#8fae6a", extra: (add, r, _t, R) => { for (let i = 0; i < 6; i++) add(K.at(mesh(GEO.house({ color: ["#e6c98a", "#e8a25c", "#dfe0c8"][i % 3] })), [-26 + i * 10, 0, -R - 5 - r() * 5], (r() - 0.5) * 0.6)); for (let i = 0; i < 6; i++) add(K.at(mesh(K.treeGeo(i)), [-28 + i * 11, 0, -R - 2 - r() * 3], 0, 1.3)); } },
  desert: { ground: ["#e3b778", "#dcae6c", "#eac389"], bump: 0.3, hills: "#d9a860", extra: (add, r, _t, R) => { for (let i = 0; i < 5; i++) add(K.at(mesh(K.palmGeo(i)), [(r() - 0.5) * R * 5, 0, -R - r() * R], r() * 6)); } },
  mountains: { ground: ["#7f9a6a", "#75915f", "#8aa676"], bump: 0.3, hills: "#7d8794", extra: (add, r, _t, R) => { for (let i = 0; i < 7; i++) { const h = 16 + r() * 18; add(mesh([P(new THREE.ConeGeometry(h * 0.75, h, 6), "#6f7a88", [-60 + i * 20, h / 2 - 1, -R - 34 - r() * 14], [0, r() * 3, 0]), P(new THREE.ConeGeometry(h * 0.265, h * 0.35, 6), "#f5f8fc", [-60 + i * 20, h - h * 0.17 - 0.98, -R - 34 - r() * 0], [0, r() * 3, 0])].slice(0, 1), { shadow: false })); } } },
  snow: { ground: ["#eef4fa", "#e3ecf5", "#f8fbff"], bump: 0.25, hills: "#dbe6f1" }, factory: { ground: ["#8d929c", "#878c96", "#949aa4"], bump: 0.01, extra: (add, _r, _t, R) => { add(mesh([P(box(70, 14, 1), "#5f6877", [0, 7, -R - 8]), ...Array.from({ length: 11 }, (_, i) => P(box(1, 14, 1.4), "#4c5462", [-35 + i * 7, 7, -R - 7.6])), ...Array.from({ length: 10 }, (_, i) => P(box(4, 2.4, 0.2), "#cfe8f5", [-31.5 + i * 7, 10, -R - 7.4]))])); } },
  room: { ground: ["#b9835a", "#b27c53", "#c08a61"], bump: 0, extra: (add, _r, _t, R) => { add(mesh([P(box(60, 22, 0.6), "#e9dcc6", [0, 11, -R - 4]), P(box(60, 0.8, 0.8), "#8a5a3c", [0, 0.4, -R - 3.6]), P(box(6, 5, 0.3), "#9ad4f7", [-9, 8, -R - 3.6]), P(box(6.6, 0.4, 0.5), "#ffffff", [-9, 5.4, -R - 3.5]), P(box(5, 3.4, 0.2), "#c2383a", [9, 8, -R - 3.6])])); } },
  sea: { extra: (add, _r, ticks) => { const w = K.water(150, 110, 56, "#1f8fb8", { amp: 0.3 }); w.mesh.position.y = -0.1; add(w.mesh); ticks.push(w.tick); } },
  underground: { ground: ["#5a4636", "#523f30", "#634e3c"], bump: 0.3, extra: (add, r, _t, R) => { for (let i = 0; i < 26; i++) add(K.at(mesh(K.rockGeo(i, i % 2 ? "#6b5442" : "#5a4636")), [-34 + (i % 13) * 5.6, i < 13 ? r() * 3 : 11 + r() * 3, -R - 5 - r() * 2], 0, 3.6 + r() * 1.6)); } },
  space: { extra: (add, r) => { const c = K.crowd(P(ball(0.3, 0), "#ffffff"), 260, false); (c.mesh.material as any) = K.glow("#ffffff"); for (let i = 0; i < 260; i++) { const a = r() * 6.28, b = (r() - 0.5) * 2.6, d = 150 + r() * 60; c.set(i, Math.sin(a) * Math.cos(b) * d, Math.sin(b) * d, Math.cos(a) * Math.cos(b) * d, 0, 0.6 + r() * 1.4); } add(c.mesh); } },
};
export const PLACE_NAMES = Object.keys(PLACES), TIMES = Object.keys(SKY);

type Cam = { move?: string; zoom?: number; yaw?: number; pitch?: number; target?: V3; follow?: string; amount?: number; t?: number };
export const buildWorld = (v: any, bgHex?: [string, string], aspect = W / H) => {
  const cams0: Cam = (Array.isArray(v.camera) ? v.camera[0] : v.camera) ?? {}, place = PLACES[v.place] ? v.place : "field", sk = SKY[place === "space" ? "space" : v.time] ?? SKY.day, things: Obj[] = [], ids = new Map<string, Obj>(), ticks: ((t: number) => void)[] = [];
  const list: Prop[] = (v.things || []).slice(0, 40);
  for (const p of list) { const o = p.count > 1 ? many(p) : single(p); put(o.o, p); things.push(o); if (p.id) ids.set(p.id, o); }
  // Frame everything automatically: the camera distance comes from how big the scene really is.
  const bb = new THREE.Box3(); list.forEach((p, i) => {
    if (p.kind === "water" || p.frame === false) return; const a = (p.at ?? [0, 0, 0]) as V3, s = p.s ?? 1, q = things[i], at = new THREE.Vector3(...a); q.o.updateMatrixWorld(true); const b = new THREE.Box3().setFromObject(q.o);
    if (p.kind === "bar" || b.isEmpty() || !isFinite(b.min.x + b.max.x + b.max.y)) b.set(new THREE.Vector3(a[0] - q.r * s, a[1], a[2] - q.r * s), new THREE.Vector3(a[0] + q.r * s, a[1] + q.h * s, a[2] + q.r * s));
    bb.union(b); if (p.move?.to) { const d = new THREE.Vector3(...(p.move.to as V3)).sub(at), c = b.clone().translate(d), z = c.getSize(new THREE.Vector3()).multiplyScalar(-0.2); bb.union(c.expandByVector(z)); } });
  if (bb.isEmpty()) bb.set(new THREE.Vector3(-3, 0, -3), new THREE.Vector3(3, 3, 3));
  const size = bb.getSize(new THREE.Vector3()), mid = bb.getCenter(new THREE.Vector3()), fov = 38, R = Math.max(4, Math.max(size.x, size.z) / 2 + 2), half = Math.tan((fov / 2) * D), corners = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => new THREE.Vector3(i & 1 ? bb.max.x : bb.min.x, i & 2 ? bb.max.y : bb.min.y, i & 4 ? bb.max.z : bb.min.z)),
    // The nearest distance at which every corner of the scene is still inside the picture, seen from this angle.
    fitAt = (t: V3, yaw: number, pitch: number) => { const b = new THREE.Vector3(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)), rt = new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw)), up = new THREE.Vector3().crossVectors(b, rt); let d = 3; for (const c of corners) { const q = c.clone().sub(new THREE.Vector3(...t)), z = q.dot(b); d = Math.max(d, z + Math.abs(q.dot(rt)) / (half * aspect * 0.92), z + Math.abs(q.dot(up)) / (half * (v.headline || v.caption ? 0.76 : 0.88))); } return d; }, dist = fitAt([mid.x, mid.y, mid.z], (cams0.yaw ?? 20) * D, (cams0.pitch ?? 14) * D);
  const st = K.stage({ sky: v.place === "studio" && bgHex ? [bgHex[0], bgHex[1], bgHex[0]] : sk.sky, fog: place === "space" || place === "studio" ? undefined : [sk.fog, dist * 1.5 + 14, dist * 3 + 120], sun: sk.pos, sunColor: sk.sun, sunPower: sk.power, ambientPower: sk.amb, shadow: Math.max(12, R * 1.7), fov });
  st.camera.aspect = aspect; st.sun.shadow.mapSize.set(1024, 1024); st.follow([mid.x, 0, mid.z]);
  const pl = PLACES[place], r = K.rng(v.seed ?? 11), add = (o: THREE.Object3D) => { st.add(o); };
  if (pl.ground) add(K.ground(260, 200, 52, pl.ground, { bump: pl.bump }));
  if (place === "studio" && bgHex) { const g = new THREE.Mesh(new THREE.CircleGeometry(R * 1.25, 60), new THREE.MeshLambertMaterial({ color: bgHex[1] })); g.rotation.x = -Math.PI / 2; g.position.set(mid.x, Math.min(0, bb.min.y) - 0.01, mid.z); g.receiveShadow = true; add(g); }
  if (pl.hills) for (let i = 0; i < 6; i++) add(K.at(mesh(C.hillGeo(i + 1, pl.hills), { shadow: false }), [-75 + i * 30, 0, -R - 46 - r() * 16], r() * 3, 1.4));
  pl.extra?.(add, r, ticks, R);
  if (!["space", "studio", "underground", "room", "factory"].includes(place) && v.time !== "night") for (let i = 0; i < 5; i++) { const c = mesh([0, 1, 2].map((k) => P(ball(2 + r(), 1), "#ffffff", [k * 2.3, r(), r()], [0, 0, 0], [1.2, 0.62, 1])), { shadow: false, material: new THREE.MeshLambertMaterial({ color: "#ffffff", flatShading: true, transparent: true, opacity: 0.86, fog: false }) }), x0 = -60 + i * 28 + r() * 10, y = 24 + r() * 12; c.position.set(x0, y, -R - 62); add(c); ticks.push((t) => { c.position.x = x0 + t * 0.7; }); }
  things.forEach((x) => st.add(x.o));
  const cams: Cam[] = Array.isArray(v.camera) ? v.camera : [v.camera ?? {}];
  const draw = (s: number, dur: number) => {
    ticks.forEach((f) => f(s));
    list.forEach((p, i) => { const q = things[i], o = q.o, m = p.move; q.tick?.(s);
      const a = (p.at ?? [0, 0, 0]) as V3; let y = p.kind === "person" || p.kind === "worker" ? o.position.y - (o.userData.y ?? 0) : 0;
      o.position.set(a[0], a[1], a[2]);
      if (m) { const t0 = m.t ?? 0, t1 = m.t2 ?? dur, e = (s - t0) / Math.max(0.1, t1 - t0), k = m.linear || p.walk ? K.clamp(e) : K.smooth(e); if (m.to) { const b = m.to as V3; o.position.set(K.lerp(a[0], b[0], k), K.lerp(a[1], b[1], k), K.lerp(a[2], b[2], k)); if (m.arc) o.position.y += Math.sin(k * Math.PI) * m.arc; if (m.face !== false && p.ry == null && ["person", "worker", "car", "auto", "truck", "bus", "engine", "horse", "elephant", "plane"].includes(p.kind)) o.rotation.y = Math.atan2(b[0] - a[0], b[2] - a[2]); }
        if (m.orbit) { const w = s * (m.speed ?? 0.6) + (m.phase ?? 0); o.position.set(a[0] + Math.sin(w) * m.orbit, a[1], a[2] + Math.cos(w) * m.orbit); if (m.face) o.rotation.y = w + Math.PI / 2; }
        const rt = rotOf(p); if (m.spin && s >= t0) { const ax = m.axis ?? "y", base = { x: rt[0], y: rt[1], z: rt[2] }[ax as "x"] * D; (o.rotation as any)[ax] = base + Math.min(s - t0, (m.t2 ?? 1e9) - t0) * m.spin * Math.PI * 2; }
        if (m.turn) { const ax = m.axis ?? "y"; (o.rotation as any)[ax] = ({ x: rt[0], y: rt[1], z: rt[2] }[ax as "x"] + m.turn * k) * D; } const bob = m.bob ?? p.bob; if (bob) o.position.y += Math.sin(s * 2 + i) * bob;
        // Rocking back and forth, and sliding side to side. Both grow from nothing between cue and cue2.
        const grow = m.rock || m.sway ? Math.min(1, Math.max(0, (s - t0) / Math.max(0.6, m.t2 != null ? m.t2 - t0 : 2.5))) : 0, beat = Math.sin((s - t0) * (m.speed ?? 3));
        if (m.rock) { const ax = m.axis ?? "z"; (o.rotation as any)[ax] += m.rock * D * beat * grow; } if (m.sway) (o.position as any)[m.swayAxis ?? "z"] += m.sway * beat * grow; }
      o.position.y += y; const sc = p.s ?? 1, show = p.t != null && !(p.count > 1) && p.kind !== "bar" ? back((s - p.t) / 0.45) : 1, gone = p.until != null ? 1 - ease((s - p.until) / 0.3) : 1; o.scale.setScalar(Math.max(0.0001, sc * show * gone)); o.visible = show * gone > 0.001; });
    let c = cams[0], c0 = 0, c1 = dur; cams.forEach((x, i) => { if ((x.t ?? 0) <= s) { c = x; c0 = x.t ?? 0; c1 = cams[i + 1]?.t ?? dur; } });
    const k = K.smooth((s - c0) / Math.max(0.1, c1 - c0)), am = c.amount ?? 1, f = c.follow ? ids.get(c.follow) : null, tgt: V3 = f ? [f.o.position.x, f.o.position.y + f.h * f.o.scale.y * 0.5, f.o.position.z] : c.target ?? [mid.x, mid.y, mid.z];
    let yaw = (c.yaw ?? 20) * D, pitch = (c.pitch ?? 14) * D, d = (f ? Math.max(3, Math.max(f.h, f.r * 2) * 1.9) : c.target ? dist : fitAt(tgt, yaw, pitch)) / (c.zoom ?? 1); const mv = c.move ?? "push";
    if (mv === "push") d *= 1.2 - 0.2 * k * am; if (mv === "pull") d *= 0.96 + 0.26 * k * am; if (mv === "orbit") yaw += (k - 0.5) * 60 * D * am; if (mv === "crane") pitch += (k - 0.35) * 26 * D * am;
    const t2: V3 = [...tgt] as V3; if (mv === "pan") t2[0] += (k - 0.5) * size.x * 0.4 * am; if (mv === "rise") t2[1] += (k - 0.5) * size.y * 0.7 * am; if (mv === "static") yaw += (k - 0.5) * 5 * D;
    pitch = K.clamp(pitch, -8 * D, 86 * D); if (v.headline) t2[1] += half * d * 0.14; if (v.caption && !v.headline) t2[1] -= half * d * 0.12; st.orbit(t2, d, yaw, pitch); if (st.camera.position.y < 0.5 && place !== "space") { st.camera.position.y = 0.5; st.camera.lookAt(...t2); }
  };
  return { st, draw, list, things, dispose: () => st.scene.traverse((o: any) => { o.geometry?.dispose?.(); }) };
};

/** One WebGL picture shared by a tab: making a new one for each scene would run out of them in a long video. */
let shared: THREE.WebGLRenderer | null = null;
export const renderer = (w: number, h: number) => { if (!shared) { shared = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); shared.setPixelRatio(1); shared.shadowMap.enabled = true; shared.shadowMap.type = THREE.PCFSoftShadowMap; } shared.setSize(w, h, false); return shared; };

const LABELS = 8;
export const Scene3D: React.FC<{ v: any }> = ({ v }) => {
  const b = useB(), { s, dur, seed } = useS(), cv = useRef<HTMLCanvasElement>(null), tags = useRef<(HTMLDivElement | null)[]>([]), q = v.quality ?? 1, cw = Math.round(W * q), ch = Math.round(H * q);
  const w = useMemo(() => buildWorld({ seed, ...v }, [b.colors.bg, b.colors.bg2]), [v, seed, b]);
  const labelled = useMemo(() => w.list.map((p, i) => ({ p, i })).filter((x) => x.p.label).slice(0, LABELS), [w]);
  useLayoutEffect(() => () => w.dispose(), [w]);
  useLayoutEffect(() => {
    const gl = renderer(cw, ch); w.draw(s, dur); gl.render(w.st.scene, w.st.camera); gl.getContext().finish(); cv.current!.getContext("2d")!.drawImage(gl.domElement, 0, 0);
    const used: { x: number; y: number; w: number }[] = [];
    labelled.forEach(({ p, i }, n) => { const el = tags.current[n]; if (!el) return; const t0 = p.labelT ?? (p.t != null ? p.t + 0.3 : 0.3 + n * 0.25), a = back((s - t0) / 0.35), o = w.things[i], pos = o.o.position.clone(); pos.y += (o.h + 0.25) * o.o.scale.y; const z = pos.project(w.st.camera); if (a <= 0 || z.z >= 1 || !o.o.visible || Math.abs(z.x) > 1.05) { el.style.display = "none"; return; }
      el.style.display = "block"; const hw = el.offsetWidth / 2 + 8, x = Math.min(W - 60 - hw, Math.max(60 + hw, (z.x * 0.5 + 0.5) * W)); let y = Math.min(H - 190, Math.max(v.headline ? 270 : 70, (-z.y * 0.5 + 0.5) * H - 34)); for (const u of used) if (Math.abs(u.x - x) < u.w + hw && Math.abs(u.y - y) < 74) y = u.y + (y >= u.y ? 78 : -78); y = Math.min(H - 120, Math.max(60, y)); used.push({ x, y, w: hw }); el.style.left = `${x}px`; el.style.top = `${y}px`; el.style.transform = `translate(-50%,-50%) scale(${a})`; });
  });
  return <AbsoluteFill style={{ background: b.colors.bg }}><canvas ref={cv} width={cw} height={ch} style={{ width: W, height: H }} />
    {labelled.map(({ p }, n) => <div key={n} ref={(e) => { tags.current[n] = e; }} data-el="tag" style={{ position: "absolute", whiteSpace: "nowrap", padding: "4px 26px", borderRadius: 18, background: "rgba(12,14,22,.82)", color: p.labelColor ?? "#fff", fontFamily: stack(b.font), fontWeight: 800, fontSize: 44, lineHeight: 1.4, borderBottom: `6px solid ${b.colors.accent}` }}>{p.label}</div>)}
    {v.headline && <><div style={{ position: "absolute", inset: 0, height: 330, background: "linear-gradient(rgba(8,10,18,.72), transparent)" }} /><In at={v.t ?? 0.1} from="pop" style={{ position: "absolute", left: 160, top: 56 }}><T w={1600} h={190} max={104} title color="#fff" style={{ textShadow: "0 5px 18px rgba(0,0,0,.6)" }}>{v.headline}</T></In></>}
    {v.caption && <In at={v.captionT ?? 0.6} style={{ position: "absolute", left: 260, bottom: 60 }}><div style={{ background: "rgba(12,14,22,.8)", borderRadius: 24, padding: "10px 30px" }}><T w={1340} h={100} max={52} weight={700} color="#fff">{v.caption}</T></div></In>}
  </AbsoluteFill>;
};
