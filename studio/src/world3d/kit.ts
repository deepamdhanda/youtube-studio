// Low-poly 3D building blocks (three.js). Everything is original and made in code: no models, no image AI.
// Units are roughly metres. Copied from the reels studios; the camera is 16:9 here.
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

export { THREE };
export type V3 = [number, number, number];

export const rng = (seed: number) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
export const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a: number, b: number, p: number) => a + (b - a) * p;
export const smooth = (x: number) => { const p = clamp(x); return p * p * (3 - 2 * p); };
/** 0 -> 1 while x goes a -> b, eased. */
export const ramp = (x: number, a: number, b: number) => smooth((x - a) / Math.max(1e-6, b - a));
export const mix3 = (a: V3, b: V3, p: number): V3 => [lerp(a[0], b[0], p), lerp(a[1], b[1], p), lerp(a[2], b[2], p)];

const MAT = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
const MAT2 = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: THREE.DoubleSide });
export const vmat = (double = false) => (double ? MAT2 : MAT);
/** Smooth, slightly glossy: people look rounded like animation-film characters, the world stays faceted. */
const SOFT = new THREE.MeshPhongMaterial({ vertexColors: true, shininess: 18, specular: "#2a2420" });
export const mat = (color: string, o: Partial<THREE.MeshLambertMaterialParameters> = {}) => new THREE.MeshLambertMaterial({ color, flatShading: true, ...o });
export const glow = (color: string, opacity = 1) => new THREE.MeshBasicMaterial({ color, transparent: opacity < 1, opacity, depthWrite: opacity >= 1 });

/** One coloured piece, ready to merge. */
export const P = (geo: THREE.BufferGeometry, color: string, pos: V3 = [0, 0, 0], rot: V3 = [0, 0, 0], scale: V3 | number = 1) => {
  const g = geo.index ? geo.toNonIndexed() : geo.clone();
  for (const k of Object.keys(g.attributes)) if (k !== "position" && k !== "normal") g.deleteAttribute(k);
  const s: V3 = typeof scale === "number" ? [scale, scale, scale] : scale;
  g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(...pos), new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)), new THREE.Vector3(...s)));
  const c = new THREE.Color(color);
  const n = g.attributes.position.count;
  const col = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) col.set([c.r, c.g, c.b], i * 3);
  g.setAttribute("color", new THREE.BufferAttribute(col, 3));
  return g;
};
export const box = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d);
export const cyl = (rt: number, rb: number, h: number, n = 8) => new THREE.CylinderGeometry(rt, rb, h, n);
export const ball = (r: number, d = 1) => new THREE.IcosahedronGeometry(r, d);
export const torus = (r: number, t: number, n = 20, m = 6) => new THREE.TorusGeometry(r, t, m, n);
export const join = (parts: THREE.BufferGeometry[]) => mergeGeometries(parts, false)!;
export const mesh = (g: THREE.BufferGeometry | THREE.BufferGeometry[], o: { shadow?: boolean; double?: boolean; material?: THREE.Material } = {}) => {
  const m = new THREE.Mesh(Array.isArray(g) ? join(g) : g, o.material ?? vmat(o.double));
  m.castShadow = m.receiveShadow = o.shadow !== false;
  return m;
};
export const at = <T extends THREE.Object3D>(o: T, p: V3, ry = 0, s = 1) => { o.position.set(...p); o.rotation.y = ry; o.scale.setScalar(s); return o; };

/** Many copies of one shape. place(i, set) puts copy i at x,y,z, turned ry, scaled s. */
export const crowd = (g: THREE.BufferGeometry, n: number, shadow = true) => {
  const m = new THREE.InstancedMesh(g, MAT, n);
  m.castShadow = m.receiveShadow = shadow;
  m.frustumCulled = false;
  const M = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), sc = new THREE.Vector3();
  const set = (i: number, x: number, y: number, z: number, ry = 0, s = 1, rx = 0) => {
    e.set(rx, ry, 0, "YXZ"); q.setFromEuler(e); m.setMatrixAt(i, M.compose(v.set(x, y, z), q, sc.setScalar(Math.max(s, 1e-4)))); m.instanceMatrix.needsUpdate = true;
  };
  return { mesh: m, set };
};

// ---------- people ----------
export type Look = { skin?: string; cloth?: string; top?: string; turban?: string; trim?: string; armour?: string; crown?: boolean; beard?: string; hair?: string; spear?: boolean; shield?: string; bow?: boolean; torch?: boolean; pick?: boolean; helmet?: string; bare?: boolean; woman?: boolean };
const SK = "#b9774a";
const torso = (l: Look) => [
  P(cyl(0.2, 0.15, 0.5, 8), l.armour ?? l.top ?? (l.bare ? l.skin ?? SK : l.cloth ?? "#efe3c6"), [0, 1.12, 0], [0, 0, 0], [1.15, 1, 0.75]),
  P(cyl(0.18, 0.18, 0.09, 8), l.trim ?? "#d9a02b", [0, 0.88, 0], [0, 0, 0], [1.05, 1, 0.8]),
  ...(l.armour ? [P(box(0.14, 0.16, 0.03), l.trim ?? "#d9a02b", [0, 1.2, 0.15])] : [P(box(0.09, 0.56, 0.03), l.trim ?? "#d9a02b", [0.02, 1.12, 0.15], [0, 0, 0.5])]),
];
const head = (l: Look) => {
  const s = l.skin ?? SK, out = [
    P(cyl(0.065, 0.075, 0.12, 6), s, [0, 1.42, 0]),
    P(ball(0.165, 2), s, [0, 1.58, 0], [0, 0, 0], [0.92, 1.08, 0.95]),
    // Big cartoon eyes (white, pupil, a spot of light) and a smile.
    ...[-0.062, 0.062].flatMap((x) => [P(ball(0.042, 2), "#ffffff", [x, 1.6, 0.135]), P(ball(0.024, 1), "#1d120c", [x, 1.598, 0.168]), P(ball(0.007, 0), "#ffffff", [x + 0.009, 1.609, 0.192])]),
    P(new THREE.TorusGeometry(0.036, 0.007, 5, 10, Math.PI), "#6e2a24", [0, 1.525, 0.153], [0, 0, Math.PI]),
    P(box(0.065, 0.014, 0.02), l.hair ?? "#1d120c", [-0.062, 1.66, 0.142], [0, 0, 0.12]), P(box(0.065, 0.014, 0.02), l.hair ?? "#1d120c", [0.062, 1.66, 0.142], [0, 0, -0.12]),
    P(new THREE.ConeGeometry(0.028, 0.06, 4), s, [0, 1.565, 0.165]),
    P(ball(0.17, 1), l.hair ?? "#1d120c", [0, 1.62, -0.035], [0, 0, 0], [1, 1, 0.95]),
  ];
  if (l.beard) out.push(P(ball(0.12, 1), l.beard, [0, 1.47, 0.085], [0, 0, 0], [0.95, 1.05, 0.6]));
  else if (!l.woman) out.push(P(box(0.1, 0.02, 0.03), l.hair ?? "#1d120c", [0, 1.543, 0.152]));
  if (l.turban) out.push(P(torus(0.14, 0.06, 12, 6), l.turban, [0, 1.7, -0.01], [Math.PI / 2 - 0.12, 0, 0]), P(ball(0.13, 1), l.turban, [0, 1.73, -0.02], [0, 0, 0], [1, 0.75, 1]), P(ball(0.03, 0), l.trim ?? "#d9a02b", [0, 1.71, 0.18]));
  if (l.helmet) out.push(P(new THREE.SphereGeometry(0.195, 10, 5, 0, Math.PI * 2, 0, Math.PI / 2), l.helmet, [0, 1.64, -0.01]), P(cyl(0.23, 0.23, 0.025, 12), l.helmet, [0, 1.645, 0.03]));
  if (l.crown) { out.push(P(cyl(0.165, 0.15, 0.1, 10), "#f2b632", [0, 1.72, 0])); for (let i = 0; i < 7; i++) { const a = (i / 7) * Math.PI * 2; out.push(P(new THREE.ConeGeometry(0.035, 0.12, 4), "#ffd35c", [Math.sin(a) * 0.14, 1.82, Math.cos(a) * 0.14])); } out.push(P(new THREE.ConeGeometry(0.06, 0.24, 6), "#ffd35c", [0, 1.86, 0]), P(ball(0.03, 0), "#d2263b", [0, 1.73, 0.165])); }
  if (l.woman) out.push(P(new THREE.ConeGeometry(0.25, 0.62, 9, 1, true), l.cloth ?? "#a33b4e", [0, 1.5, -0.07], [0.12, 0, 0]), P(ball(0.012, 0), "#c21f2b", [0, 1.665, 0.158]));
  // A bigger head than in life, grown from the neck: faces read better on a phone.
  return out.map((g) => g.translate(0, -1.42, 0).scale(1.25, 1.25, 1.25).translate(0, 1.42, 0));
};
const armG = (l: Look) => [P(cyl(0.055, 0.05, 0.28, 6), l.armour ? l.armour : l.top ?? l.skin ?? SK, [0, -0.13, 0]), P(cyl(0.048, 0.038, 0.26, 6), l.skin ?? SK, [0, -0.38, 0.03], [-0.2, 0, 0]), P(ball(0.05, 0), l.skin ?? SK, [0, -0.52, 0.06]), P(cyl(0.056, 0.052, 0.05, 6), l.trim ?? "#d9a02b", [0, -0.42, 0.035], [-0.2, 0, 0])];
const legG = (l: Look) => [P(cyl(0.1, 0.095, 0.42, 6), l.cloth ?? "#efe3c6", [0, -0.2, 0]), P(cyl(0.055, 0.045, 0.42, 6), l.skin ?? SK, [0, -0.6, 0]), P(box(0.09, 0.06, 0.2), "#5a3420", [0, -0.82, 0.045])];
const spearG = [P(cyl(0.017, 0.017, 2.3, 5), "#6b4423", [0, 0.2, 0]), P(new THREE.ConeGeometry(0.05, 0.22, 4), "#dfe5ea", [0, 1.45, 0])];

/** A person you can pose: legs and arms swing from hip and shoulder. Faces +z. */
export const person = (l: Look = {}) => {
  const g = new THREE.Group();
  const body = mesh([...torso(l), ...head(l), ...(l.woman ? [P(cyl(0.17, 0.33, 0.88, 9), l.cloth ?? "#a33b4e", [0, 0.44, 0])] : [])], { material: SOFT });
  const limb = (parts: THREE.BufferGeometry[], x: number, y: number) => { const p = new THREE.Group(); p.position.set(x, y, 0); p.add(mesh(parts, { material: SOFT })); g.add(p); return p; };
  const legL = limb(l.woman ? [P(box(0.08, 0.05, 0.16), "#5a3420", [0, -0.82, 0.05])] : legG(l), -0.1, 0.86), legR = limb(l.woman ? [P(box(0.08, 0.05, 0.16), "#5a3420", [0, -0.82, 0.05])] : legG(l), 0.1, 0.86);
  const armL = limb(armG(l), -0.27, 1.32), armR = limb(armG(l), 0.27, 1.32);
  g.add(body);
  const hold = new THREE.Group(); hold.position.set(0, -0.52, 0.07); armR.add(hold);
  if (l.spear) hold.add(mesh(spearG));
  if (l.pick) hold.add(mesh([P(cyl(0.022, 0.026, 0.95, 6), "#7a4d28", [0, 0.1, 0.25], [1.2, 0, 0]), P(box(0.05, 0.62, 0.06), "#8b949c", [0, 0.27, 0.68], [0.2, 0, 0])]));
  if (l.torch) hold.add(mesh([P(cyl(0.035, 0.022, 0.6, 6), "#6b4423", [0, 0.18, 0])]));
  if (l.shield) armL.add(mesh([P(cyl(0.3, 0.3, 0.05, 14), l.shield, [-0.09, -0.36, 0.08], [0, 0, Math.PI / 2]), P(ball(0.08, 1), l.trim ?? "#d9a02b", [-0.13, -0.36, 0.08])]));
  if (l.bow) { armL.add(mesh([P(new THREE.TorusGeometry(0.62, 0.02, 5, 16, Math.PI * 0.86), "#c98a2c", [0.05, -0.5, -0.28], [0, -Math.PI / 2, Math.PI * 0.07 - Math.PI / 2]), P(cyl(0.006, 0.006, 1.2, 4), "#f5ecd2", [0.05, -0.5, -0.18])])); g.add(mesh([P(cyl(0.07, 0.055, 0.55, 7), "#8a3b20", [0.05, 1.22, -0.2], [0, 0, 0.35]), P(cyl(0.05, 0.05, 0.2, 5), "#f2e6c4", [-0.08, 1.56, -0.2], [0, 0, 0.35])])); }
  return {
    group: g, legL, legR, armL, armR, hold,
    walk(phase: number, amp = 0.55) { const s = Math.sin(phase) * amp; legL.rotation.x = s; legR.rotation.x = -s; armL.rotation.x = -s * 0.7; if (!l.spear && !l.torch && !l.pick) armR.rotation.x = s * 0.7; g.position.y = (g.userData.y ?? 0) + Math.abs(Math.cos(phase)) * 0.04; },
    idle(t: number) { body.scale.y = 1 + Math.sin(t * 2.4) * 0.006; armL.rotation.x = Math.sin(t * 1.7) * 0.05; },
  };
};

/** One merged soldier for crowds. */
export const soldierGeo = (l: Look) => join([
  ...torso(l), ...head({ ...l }),
  ...legG(l).map((g) => g.translate(-0.1, 0.86, 0)), ...legG(l).map((g) => g.translate(0.1, 0.86, 0)),
  ...armG(l).map((g) => g.translate(-0.27, 1.32, 0)), ...armG(l).map((g) => g.rotateX(-0.5).translate(0.27, 1.32, 0)),
  ...(l.spear === false ? [] : [P(cyl(0.017, 0.017, 2.3, 4), "#6b4423", [0.27, 1.05, 0.32]), P(new THREE.ConeGeometry(0.05, 0.22, 4), "#dfe5ea", [0.27, 2.3, 0.32])]),
  ...(l.shield ? [P(cyl(0.33, 0.33, 0.05, 10), l.shield, [-0.2, 1.0, 0.24], [Math.PI / 2, 0, 0]), P(ball(0.08, 0), l.trim ?? "#d9a02b", [-0.2, 1.0, 0.28])] : []),
]);
/** Very light shapes for armies of thousands. */
export const miniSoldier = (c: string, trim = "#d9a02b") => join([P(cyl(0.16, 0.22, 1.15, 5), c, [0, 0.6, 0]), P(ball(0.17, 0), SK, [0, 1.4, 0]), P(new THREE.ConeGeometry(0.2, 0.2, 5), trim, [0, 1.6, 0]), P(box(0.03, 2.1, 0.03), "#6b4423", [0.27, 1.05, 0.1])]);

// ---------- animals and carts ----------
const horseParts = (c: string, x = 0, z = 0) => [
  P(cyl(0.27, 0.3, 1.25, 7), c, [x, 1.15, z], [Math.PI / 2, 0, 0]), P(cyl(0.14, 0.21, 0.75, 6), c, [x, 1.62, z + 0.72], [0.55, 0, 0]),
  P(box(0.19, 0.24, 0.52), c, [x, 1.93, z + 1.05], [0.35, 0, 0]), P(box(0.05, 0.62, 0.14), "#2a1a12", [x, 1.72, z + 0.56], [0.55, 0, 0]),
  P(new THREE.ConeGeometry(0.05, 0.14, 4), c, [x - 0.06, 2.11, z + 0.88]), P(new THREE.ConeGeometry(0.05, 0.14, 4), c, [x + 0.06, 2.11, z + 0.88]),
  P(cyl(0.05, 0.02, 0.75, 5), "#2a1a12", [x, 1.0, z - 0.75], [0.35, 0, 0]),
  ...([[-0.16, 0.45], [0.16, 0.45], [-0.16, -0.45], [0.16, -0.45]] as const).map(([a, b]) => P(cyl(0.08, 0.055, 0.95, 5), c, [x + a, 0.48, z + b])),
];
export const horseGeo = (c = "#8a5a35", cloth = "#c2452d", rider?: Look) => join([...horseParts(c), P(cyl(0.32, 0.32, 0.5, 7), cloth, [0, 1.17, 0], [Math.PI / 2, 0, 0]), ...(rider ? [...torso(rider), ...head(rider)].map((g) => g.translate(0, 0.6, -0.05)) : []), ...(rider ? [P(cyl(0.018, 0.018, 2.4, 4), "#6b4423", [0.3, 2.1, 0.2], [0.35, 0, 0]), P(cyl(0.07, 0.06, 0.6, 5), rider.cloth ?? "#efe3c6", [-0.3, 1.15, 0]), P(cyl(0.07, 0.06, 0.6, 5), rider.cloth ?? "#efe3c6", [0.3, 1.15, 0])] : [])]);
export const elephantGeo = (cloth = "#c2452d", rider?: Look) => {
  const c = "#8d8f98", d = "#7b7d86";
  return join([
    P(ball(1.05, 1), c, [0, 1.95, 0], [0, 0, 0], [0.92, 0.95, 1.3]), P(ball(0.66, 1), c, [0, 2.35, 1.45]), P(ball(0.3, 1), c, [0, 2.75, 1.45], [0, 0, 0], [1.4, 0.8, 1]),
    P(cyl(0.24, 0.18, 0.75, 7), d, [0, 1.85, 2.02], [-0.35, 0, 0]), P(cyl(0.18, 0.11, 0.8, 7), d, [0, 1.15, 2.22], [-0.1, 0, 0]), P(cyl(0.11, 0.08, 0.4, 6), d, [0, 0.68, 2.36], [-0.8, 0, 0]),
    P(cyl(0.02, 0.07, 0.85, 6), "#fff6df", [-0.32, 1.72, 2.15], [1.1, 0, 0]), P(cyl(0.02, 0.07, 0.85, 6), "#fff6df", [0.32, 1.72, 2.15], [1.1, 0, 0]),
    P(cyl(0.55, 0.55, 0.06, 9), d, [-0.72, 2.3, 1.25], [Math.PI / 2, 0.55, 0], [0.9, 1, 1.15]), P(cyl(0.55, 0.55, 0.06, 9), d, [0.72, 2.3, 1.25], [Math.PI / 2, -0.55, 0], [0.9, 1, 1.15]),
    P(ball(0.055, 0), "#15100c", [-0.42, 2.45, 1.94]), P(ball(0.055, 0), "#15100c", [0.42, 2.45, 1.94]),
    ...([[-0.5, 0.75], [0.5, 0.75], [-0.5, -0.75], [0.5, -0.75]] as const).map(([x, z]) => P(cyl(0.27, 0.29, 1.4, 8), d, [x, 0.7, z])),
    P(cyl(1.02, 1.02, 1.15, 12, ), cloth, [0, 1.99, -0.05], [Math.PI / 2, 0, 0], [0.96, 1, 0.98]), P(cyl(1.04, 1.04, 0.1, 12), "#f2b632", [0, 1.99, 0.5], [Math.PI / 2, 0, 0], [0.96, 1, 0.98]), P(cyl(1.04, 1.04, 0.1, 12), "#f2b632", [0, 1.99, -0.6], [Math.PI / 2, 0, 0], [0.96, 1, 0.98]),
    P(box(0.36, 0.5, 0.08), cloth, [0, 2.75, 1.86], [-0.5, 0, 0]),
    P(box(1.05, 0.14, 1.1), "#7a4a22", [0, 3.0, -0.05]), P(box(1.1, 0.3, 0.07), "#f2b632", [0, 3.2, 0.5]), P(box(1.1, 0.3, 0.07), "#f2b632", [0, 3.2, -0.6]), P(box(0.07, 0.3, 1.1), "#f2b632", [-0.54, 3.2, -0.05]), P(box(0.07, 0.3, 1.1), "#f2b632", [0.54, 3.2, -0.05]),
    ...(rider ? [...torso(rider), ...head(rider)].map((g) => g.translate(0, 2.25, -0.05)) : []),
  ]);
};
const wheelParts = (x: number, r = 0.62, c = "#a8641f") => [P(torus(r, 0.06, 18, 5), c, [x, r, 0], [0, Math.PI / 2, 0]), P(cyl(0.12, 0.12, 0.16, 8), "#f2b632", [x, r, 0], [0, 0, Math.PI / 2]), ...[0, 1, 2, 3].map((i) => P(box(0.05, r * 2, 0.06), c, [x, r, 0], [(i * Math.PI) / 4, 0, 0]))];
export const chariotGeo = (body = "#a53a24", flag = "#ff8a1f", rider?: Look, horses = "#f3efe6") => join([
  P(box(1.15, 0.12, 1.25), "#7a4a22", [0, 0.78, 0]), P(box(1.2, 0.62, 0.09), body, [0, 1.12, 0.62]), P(box(0.09, 0.5, 1.2), body, [-0.58, 1.05, 0.02]), P(box(0.09, 0.5, 1.2), body, [0.58, 1.05, 0.02]),
  P(box(1.28, 0.09, 0.13), "#f2b632", [0, 1.46, 0.62]), P(box(0.13, 0.08, 1.25), "#f2b632", [-0.58, 1.32, 0.02]), P(box(0.13, 0.08, 1.25), "#f2b632", [0.58, 1.32, 0.02]), P(ball(0.15, 1), "#ffd35c", [0, 1.16, 0.69]),
  ...wheelParts(-0.75), ...wheelParts(0.75), P(cyl(0.045, 0.045, 2.6, 5), "#7a4a22", [0, 0.92, 1.8], [Math.PI / 2, 0, 0]),
  P(cyl(0.03, 0.03, 3.0, 5), "#f2b632", [0, 2.3, -0.55]), P(new THREE.ConeGeometry(0.34, 1.0, 3), flag, [0, 3.45, -1.02], [-Math.PI / 2, 0, 0], [0.12, 1, 1]),
  ...horseParts(horses, -0.42, 2.3), ...horseParts(horses, 0.42, 2.3),
  ...(rider ? [...torso(rider), ...head(rider), ...legG(rider).map((g) => g.translate(-0.1, 0.86, 0)), ...legG(rider).map((g) => g.translate(0.1, 0.86, 0)), ...armG(rider).map((g) => g.rotateX(-1.4).translate(-0.27, 1.32, 0)), ...armG(rider).map((g) => g.rotateX(-0.9).translate(0.27, 1.32, 0)), P(new THREE.TorusGeometry(0.62, 0.022, 5, 14, Math.PI * 0.86), "#c98a2c", [-0.27, 1.35, 0.3], [0, -Math.PI / 2, Math.PI * 0.07 - Math.PI / 2])].map((g) => g.translate(0, 0.84, 0)) : []),
]);
export const miniHorse = (c = "#8a5a35", r = "#c2452d") => join([P(box(0.4, 0.5, 1.3), c, [0, 1.05, 0]), P(box(0.22, 0.75, 0.25), c, [0, 1.6, 0.65], [0.4, 0, 0]), P(box(0.2, 0.22, 0.5), c, [0, 1.95, 0.95]), P(box(0.36, 0.8, 0.12), c, [0, 0.42, 0.45]), P(box(0.36, 0.8, 0.12), c, [0, 0.42, -0.45]), P(cyl(0.15, 0.2, 0.75, 5), r, [0, 1.7, -0.05]), P(ball(0.17, 0), SK, [0, 2.2, -0.05])]);
export const miniElephant = (r = "#c2452d") => join([P(box(1.5, 1.4, 2.3), "#8d8f98", [0, 1.9, 0]), P(box(1.0, 1.0, 0.9), "#8d8f98", [0, 2.3, 1.45]), P(box(0.3, 1.5, 0.3), "#7b7d86", [0, 1.35, 2.0]), P(box(1.3, 1.2, 0.5), "#7b7d86", [0, 0.6, 0.75]), P(box(1.3, 1.2, 0.5), "#7b7d86", [0, 0.6, -0.75]), P(box(1.6, 0.9, 1.2), r, [0, 2.25, -0.1]), P(box(0.9, 0.5, 0.9), "#f2b632", [0, 2.95, -0.1]), P(ball(0.24, 0), SK, [0, 3.5, -0.1])]);
export const miniChariot = (r = "#c2452d") => join([P(box(1.2, 0.8, 1.2), r, [0, 1.05, 0]), P(cyl(0.6, 0.6, 0.12, 8), "#a8641f", [-0.72, 0.6, 0], [0, 0, Math.PI / 2]), P(cyl(0.6, 0.6, 0.12, 8), "#a8641f", [0.72, 0.6, 0], [0, 0, Math.PI / 2]), P(cyl(0.16, 0.2, 0.8, 5), "#efe3c6", [0, 1.8, 0]), P(ball(0.18, 0), SK, [0, 2.35, 0]), P(box(1.0, 0.6, 1.2), "#f3efe6", [0, 1.1, 2.0]), P(box(0.8, 0.5, 0.4), "#f3efe6", [0, 1.75, 2.6]), P(box(0.9, 0.8, 0.8), "#e6e0d2", [0, 0.42, 2.0]), P(box(0.05, 2.2, 0.05), "#f2b632", [0, 2.3, -0.5]), P(box(0.05, 0.5, 0.9), "#ff8a1f", [0, 3.2, -0.95])]);

// ---------- nature ----------
export const palmGeo = (seed = 1) => {
  const r = rng(seed), parts: THREE.BufferGeometry[] = [], h = 3.6 + r() * 1.4;
  let x = 0; for (let i = 0; i < 5; i++) { parts.push(P(cyl(0.12, 0.16, h / 5 + 0.05, 6), i % 2 ? "#8a5f38" : "#7c5431", [x, (h / 5) * (i + 0.5), 0], [0, 0, -0.06])); x += 0.05; }
  for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2 + r(); const g = new THREE.ConeGeometry(0.28, 1.9, 4); g.scale(1, 1, 0.18); g.translate(0, 0.95, 0); parts.push(P(g, i % 2 ? "#3f8f3f" : "#56a645", [x, h, 0], [Math.PI / 2 + 0.25 + r() * 0.3, 0, 0]).applyMatrix4(new THREE.Matrix4().makeTranslation(x, h, 0).multiply(new THREE.Matrix4().makeRotationY(a)).multiply(new THREE.Matrix4().makeTranslation(-x, -h, 0)))); }
  return join(parts);
};
export const treeGeo = (seed = 1, c = "#4b8f3c") => { const r = rng(seed); return join([P(cyl(0.12, 0.2, 1.3, 6), "#6f4a2a", [0, 0.65, 0]), ...[0, 1, 2, 3].map((i) => P(ball(0.75 + r() * 0.3, 1), i % 2 ? c : "#63a848", [(r() - 0.5) * 1.1, 1.8 + r() * 0.9, (r() - 0.5) * 1.1]))]); };
export const rockGeo = (seed = 1, c = "#7d7468") => { const g = ball(1, 1), r = rng(seed), seen = new Map<string, number>(), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const k = `${p.getX(i).toFixed(2)},${p.getY(i).toFixed(2)},${p.getZ(i).toFixed(2)}`; if (!seen.has(k)) seen.set(k, 0.75 + r() * 0.45); const s = seen.get(k)!; p.setXYZ(i, p.getX(i) * s, p.getY(i) * s * 0.7, p.getZ(i) * s); } return P(g, c); };

/** Faceted ground with small colour changes. height(x,z) is optional. */
export const ground = (w: number, d: number, seg: number, colors: string[], o: { height?: (x: number, z: number) => number; bump?: number; seed?: number } = {}) => {
  const g0 = new THREE.PlaneGeometry(w, d, seg, Math.round((seg * d) / w)); g0.rotateX(-Math.PI / 2);
  const r = rng(o.seed ?? 7), p0 = g0.attributes.position;
  for (let i = 0; i < p0.count; i++) { const x = p0.getX(i), z = p0.getZ(i); p0.setXYZ(i, x + (r() - 0.5) * (w / seg) * 0.5, (o.height?.(x, z) ?? 0) + (r() - 0.5) * (o.bump ?? 0.1), z + (r() - 0.5) * (w / seg) * 0.5); }
  const g = g0.toNonIndexed(); g.deleteAttribute("uv"); g.computeVertexNormals();
  const n = g.attributes.position.count, col = new Float32Array(n * 3), cs = colors.map((c) => new THREE.Color(c));
  for (let i = 0; i < n; i += 3) { const c = cs[Math.floor(r() * cs.length)]; for (let k = 0; k < 3; k++) col.set([c.r, c.g, c.b], (i + k) * 3); }
  g.setAttribute("color", new THREE.BufferAttribute(col, 3));
  const m = new THREE.Mesh(g, MAT); m.receiveShadow = true; return m;
};

/** Moving faceted water. Call tick(seconds) every frame. */
export const water = (w: number, d: number, seg: number, color = "#2aa7c9", o: { amp?: number; opacity?: number; foam?: string } = {}) => {
  const g0 = new THREE.PlaneGeometry(w, d, seg, Math.max(1, Math.round((seg * d) / w))); g0.rotateX(-Math.PI / 2);
  const g = g0.toNonIndexed(); g.deleteAttribute("uv");
  const p = g.attributes.position, n = p.count, X = new Float32Array(n), Z = new Float32Array(n), col = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { X[i] = p.getX(i); Z[i] = p.getZ(i); }
  g.setAttribute("color", new THREE.BufferAttribute(col, 3));
  const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, transparent: (o.opacity ?? 1) < 1, opacity: o.opacity ?? 1 }));
  m.receiveShadow = true;
  const base = new THREE.Color(color), foam = new THREE.Color(o.foam ?? "#e9fbff"), amp = o.amp ?? 0.18, c = new THREE.Color();
  const f = (x: number, z: number, t: number) => Math.sin(x * 0.55 + t * 1.5) * 0.5 + Math.sin(z * 0.75 - t * 1.2 + x * 0.3) * 0.5 + Math.sin((x + z) * 1.7 + t * 2.3) * 0.2;
  const tick = (t: number) => {
    for (let i = 0; i < n; i++) p.setY(i, f(X[i], Z[i], t) * amp);
    for (let i = 0; i < n; i += 3) { const h = (p.getY(i) + p.getY(i + 1) + p.getY(i + 2)) / 3 / (amp || 1); c.copy(base).lerp(foam, clamp((h - 0.45) * 1.1, 0, 0.75)); if (h < 0) c.multiplyScalar(1 + h * 0.18); for (let k = 0; k < 3; k++) col.set([c.r, c.g, c.b], (i + k) * 3); }
    p.needsUpdate = true; g.attributes.color.needsUpdate = true; g.computeVertexNormals();
  };
  tick(0);
  return { mesh: m, tick };
};

// ---------- effects (all worked out from time, so every frame renders the same) ----------
/** Soft puffs that rise, spread and fade: smoke, dust, steam. */
export const puffs = (n: number, color: string, o: { spread?: number; rise?: number; size?: number; life?: number; seed?: number; drift?: V3; opacity?: number; basic?: boolean } = {}) => {
  const g = new THREE.Group(), r = rng(o.seed ?? 3), life = o.life ?? 2.4, geo = ball(1, 1);
  const list = Array.from({ length: n }, () => { const M = o.basic ? new THREE.MeshBasicMaterial({ color, transparent: true, depthWrite: false }) : new THREE.MeshLambertMaterial({ color, transparent: true, depthWrite: false, flatShading: true }); const m = new THREE.Mesh(geo, M); g.add(m); return { m, M, a: r() * 6.28, d: r(), o: r() * life, s: 0.6 + r() * 0.8, v: 0.7 + r() * 0.6 }; });
  return { group: g, tick(t: number, power = 1) { for (const q of list) { const p = (((t + q.o) % life) + life) % life / life; const sp = (o.spread ?? 1) * (0.25 + p) * q.d; q.m.position.set(Math.cos(q.a) * sp + (o.drift?.[0] ?? 0) * p, (o.rise ?? 3) * p * q.v + (o.drift?.[1] ?? 0) * p, Math.sin(q.a) * sp + (o.drift?.[2] ?? 0) * p); q.m.scale.setScalar(Math.max(0.001, (o.size ?? 0.5) * q.s * (0.35 + p) * power)); q.m.rotation.set(p * 2, q.a, 0); q.M.opacity = (o.opacity ?? 0.55) * Math.min(1, p * 6) * (1 - p) * clamp(power); } } };
};
/** Layered low-poly flames. power 0..1. */
export const fire = (n: number, w: number, d: number, h: number, seed = 5) => {
  const g = new THREE.Group(), r = rng(seed), cols = ["#ff5a1c", "#ff8a1f", "#ffc53a", "#ffe98a"];
  const list = Array.from({ length: n }, (_, i) => { const k = i % 4, geo = new THREE.ConeGeometry(0.5 - k * 0.09, 1, 5); geo.translate(0, 0.5, 0); const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: cols[k], transparent: true, opacity: 0.92 })); g.add(m); return { m, x: (r() - 0.5) * w, z: (r() - 0.5) * d + k * 0.05, s: (0.65 + r() * 0.7) * (1 - k * 0.17), a: r() * 6.28, f: 6 + r() * 7 }; });
  const sparks = Array.from({ length: Math.round(n * 0.8) }, () => { const m = new THREE.Mesh(ball(0.05, 0), new THREE.MeshBasicMaterial({ color: "#ffd35c" })); g.add(m); return { m, x: (r() - 0.5) * w, z: (r() - 0.5) * d, o: r() * 2, v: 0.6 + r() }; });
  return { group: g, tick(t: number, power = 1) { g.visible = power > 0.01; for (const q of list) { const fl = 0.75 + 0.25 * Math.sin(t * q.f + q.a) + 0.14 * Math.sin(t * q.f * 2.3 + q.a * 2); q.m.position.set(q.x + Math.sin(t * 3 + q.a) * 0.06, 0, q.z); q.m.scale.set(q.s * h * 0.42 * power, h * q.s * fl * power, q.s * h * 0.42 * power); q.m.rotation.set(Math.sin(t * 4 + q.a) * 0.1, q.a, Math.cos(t * 5 + q.a) * 0.12); } for (const q of sparks) { const p = ((t * q.v + q.o) % 2) / 2; q.m.position.set(q.x + Math.sin(t * 4 + q.o * 9) * 0.3, h * (0.5 + p * 2.2), q.z); q.m.scale.setScalar(Math.max(0.001, (1 - p) * power)); } } };
};
/** A cloth flag that waves. Pole at x=0. */
export const flag = (w: number, h: number, color: string, pole = 3) => {
  const g = new THREE.Group(), geo = new THREE.PlaneGeometry(w, h, 8, 3); geo.translate(w / 2, 0, 0);
  const p = geo.attributes.position, X = Array.from({ length: p.count }, (_, i) => p.getX(i)), Y = Array.from({ length: p.count }, (_, i) => p.getY(i));
  for (let i = 0; i < p.count; i++) Y[i] *= 1 - (X[i] / w) * 0.55;
  const m = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ color, side: THREE.DoubleSide, flatShading: true })); m.position.y = pole - h / 2; m.castShadow = true;
  g.add(m, mesh([P(cyl(0.035, 0.045, pole, 6), "#d9a02b", [0, pole / 2, 0]), P(ball(0.09, 1), "#ffd35c", [0, pole, 0])]));
  return { group: g, tick(t: number) { for (let i = 0; i < p.count; i++) { p.setY(i, Y[i] + Math.sin(X[i] * 2 - t * 5) * 0.03 * X[i]); p.setZ(i, Math.sin(X[i] * 3.2 - t * 6) * 0.14 * (X[i] / w)); } p.needsUpdate = true; geo.computeVertexNormals(); } };
};
/** Flat arrow lying on the ground along points, drawn 0..1. */
export const path3 = (pts: V3[], color: string, width = 0.3) => {
  const curve = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), N = 140;
  const g = new THREE.TubeGeometry(curve, N, width, 5, false), m = new THREE.Mesh(g, glow(color)), tip = new THREE.Mesh(new THREE.ConeGeometry(width * 2.8, width * 6, 6), glow(color)), grp = new THREE.Group();
  grp.add(m, tip); const total = g.index!.count;
  return { group: grp, curve, tick(p: number) { grp.visible = p > 0.005; const q = clamp(p, 0.001, 1); g.setDrawRange(0, Math.floor((total * q) / 30) * 30); const v = curve.getPointAt(q), d = curve.getTangentAt(q); tip.position.copy(v); tip.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d); } };
};

// ---------- a stage: sky, light, fog, camera ----------
export type StageOpts = { sky: [string, string] | [string, string, string]; fog?: [string, number, number]; sun?: V3; sunColor?: string; sunPower?: number; ambient?: string; groundLight?: string; ambientPower?: number; shadow?: number; fov?: number };
export const stage = (o: StageOpts) => {
  const scene = new THREE.Scene();
  const c = document.createElement("canvas"); c.width = 4; c.height = 256;
  const x = c.getContext("2d")!, gr = x.createLinearGradient(0, 0, 0, 256); o.sky.forEach((s, i) => gr.addColorStop(i / (o.sky.length - 1), s)); x.fillStyle = gr; x.fillRect(0, 0, 4, 256);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; scene.background = tex;
  if (o.fog) scene.fog = new THREE.Fog(o.fog[0], o.fog[1], o.fog[2]);
  const hemi = new THREE.HemisphereLight(o.ambient ?? "#fff3dd", o.groundLight ?? "#8a6a4a", o.ambientPower ?? 1.5);
  const sun = new THREE.DirectionalLight(o.sunColor ?? "#fff0cf", o.sunPower ?? 2.4), s = o.shadow ?? 20;
  sun.position.set(...(o.sun ?? [12, 22, 14])); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.04;
  Object.assign(sun.shadow.camera, { left: -s, right: s, top: s, bottom: -s, near: 0.5, far: 160 });
  // A cool light from behind draws a bright edge around things, as in animation films.
  const rim = new THREE.DirectionalLight("#bcd4ff", 0.7);
  rim.position.set(-10, 9, -14);
  scene.add(hemi, sun, sun.target, rim);
  const camera = new THREE.PerspectiveCamera(o.fov ?? 42, 16 / 9, 0.05, 900);
  const look = (from: V3, to: V3, roll = 0, fov?: number) => { camera.position.set(...from); camera.up.set(0, 1, 0); camera.lookAt(...to); if (roll) camera.rotateZ(roll); if (fov && fov !== camera.fov) { camera.fov = fov; } camera.updateProjectionMatrix(); };
  const orbit = (to: V3, dist: number, yaw: number, pitch: number, fov?: number) => look([to[0] + Math.sin(yaw) * Math.cos(pitch) * dist, to[1] + Math.sin(pitch) * dist, to[2] + Math.cos(yaw) * Math.cos(pitch) * dist], to, 0, fov);
  /** keep the shadow area around a point */
  const follow = (p: V3) => { const d = o.sun ?? [12, 22, 14]; sun.position.set(p[0] + d[0], p[1] + d[1], p[2] + d[2]); sun.target.position.set(...p); };
  return { scene, camera, look, orbit, sun, hemi, follow, add: (...x: THREE.Object3D[]) => { scene.add(...x); return x[0]; } };
};
export type Stage = ReturnType<typeof stage>;
