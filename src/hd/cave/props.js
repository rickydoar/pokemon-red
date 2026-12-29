import * as THREE from 'three';
import { FX, mul, curve, sag, roundRect } from '../town/kit.js';
import { barrel, crate } from '../town/props.js';
import { CFX } from './mats.js';
import { crystal, boulder } from './forms.js';
import { WARM } from './scene.js';

// Mining gear, camps and Team Rocket equipment. Each builder works in the kit's current frame
// and registers its lights on the CaveScene `C`.

export const WOOD = 0xa86c44, WOOD_D = 0x7c4c34, IRON = 0x4a5064, STEEL = 0x8a92a8;
export const RK = { dark: 0x3a3c4c, mid: 0x5a5e74, light: 0xc8ccd8, red: 0xe8323c, glow: 0xff3040, haz: 0xf0b030 };

const wood = (K, c = WOOD) => K.mat(K.vary(c, 0.1), 'wood');
const metal = (K, c = IRON) => K.mat(c, 'plain', FX.gloss);
const glow = (K, c, fx = FX.glow) => K.mat(c, 'plain', fx);

/** Hanging oil lantern centered at local (x,y,z). */
export function lamp(C, x, y, z, s = 1.3, o = {}) {
  const K = C.K, col = o.col ?? 0xffa848;
  K.push(x, y, z, 0, 0, 0, s);
  glow(K, col); K.lathe(0, -0.13, 0, [[0.06, 0], [0.11, 0.08], [0.11, 0.16], [0.06, 0.26]], 8);
  metal(K, o.metal ?? 0x5a4a48);
  K.lathe(0, -0.22, 0, [[0, 0], [0.12, 0.02], [0.13, 0.07], [0.08, 0.11], [0, 0.11]], 8);
  K.lathe(0, 0.11, 0, [[0.07, 0], [0.14, 0.02], [0.06, 0.1], [0.04, 0.15], [0, 0.15]], 8);
  for (let i = 0; i < 4; i++) { const a = i * 1.5708 + 0.78, c = Math.cos(a), q = Math.sin(a); K.tube([[c * 0.1, -0.12, q * 0.1], [c * 0.135, 0, q * 0.135], [c * 0.1, 0.13, q * 0.1]], 0.012, 3); }
  K.torus(0, 0.31, 0, 0.06, 0.012, 8, 3);
  const w = K.world(0, 0, 0); K.pop();
  C.lightAt(w.x, w.y, w.z, o.light ?? WARM, o.power ?? 2.4, o.reach ?? 8.5);
  C.halo(w.x, w.y, w.z, 1.3 * s, o.light ?? WARM, 0.4, { flicker: 1 });
  C.refl.push({ x: w.x, y: w.y, z: w.z, col: WARM, size: 0.8, k: 1.3 });
  return w;
}

/** Timber post with a lantern on an arm reaching along +X. */
export function lampPost(C, x, z, ry, y = 0) {
  const K = C.K; K.push(x, y, z, ry);
  wood(K, WOOD_D); K.box(0, 1.3, 0, 0.22, 3.2, 0.22, { ao: 0.3, b: 0.04 });
  wood(K); K.box(0.4, 2.75, 0, 1.1, 0.16, 0.16); K.beam([0.05, 2.2, 0], [0.55, 2.7, 0], 0.11, 0.11);
  K.mat(0xd8b888, 'rope'); K.cyl(0, 2.55, 0, 0.16, 0.16, 0.12, 8);
  metal(K); K.rod([0.8, 2.7, 0], [0.8, 2.55, 0], 0.015, 0.015, 4);
  lamp(C, 0.8, 2.12, 0, 1.3);
  K.pop();
  C.A.circ(x, z, 0.3);
}

/** Mine support frame spanning `w` along local X. */
export function support(C, x, z, ry, w, h = 5, o = {}) {
  const K = C.K, hw = w / 2; K.push(x, o.y ?? 0, z, ry);
  for (const s of [-1, 1]) {
    wood(K, WOOD_D); K.beam([s * (hw + 0.25), -0.3, 0], [s * hw, h, 0], 0.42, 0.42, { b: 0.05 });
    wood(K); K.beam([s * (hw + 0.05), h - 1.5, 0], [s * (hw - 1.3), h - 0.1, 0], 0.26, 0.26);
    metal(K); K.box(s * hw, h - 0.35, 0, 0.5, 0.14, 0.5, { b: 0.02 }); K.box(s * (hw + 0.22), 0.5, 0, 0.5, 0.14, 0.5, { b: 0.02 });
    for (const q of [-1, 1]) K.ball(s * hw + q * 0.12, h + 0.15, 0.25, 0.05, 0.05, 0.03, 6, 3);
    const p = K.world(s * (hw + 0.2), 0, 0); if (o.collide !== false) C.A.circ(p.x, p.z, 0.35);
  }
  wood(K); K.box(0, h + 0.15, 0, w + 1.6, 0.48, 0.48, { b: 0.05 });
  if (o.roof) for (let i = -3; i <= 3; i++) { wood(K, WOOD_D); K.box(i * (w / 7), h + 0.48, 0, 0.5, 0.12, o.roof, { b: 0.02 }); }
  if (o.lamp !== undefined) {
    metal(K); K.rod([o.lamp, h - 0.05, 0], [o.lamp, h - 0.45, 0], 0.018, 0.018, 4);
    lamp(C, o.lamp, h - 0.9, 0, 1.4, { reach: 10, power: 2.6 });
  }
  K.pop();
}

/** Rails along a list of [x,z] points. Returns the curve. */
export function rails(C, pts, y = 0, gauge = 1.3) {
  const K = C.K, cv = new THREE.CatmullRomCurve3(pts.map(([x, z]) => new THREE.Vector3(x, y, z)));
  const L = cv.getLength(), n = Math.ceil(L / 0.9), side = (t) => { const T = cv.getTangentAt(t); return new THREE.Vector3(-T.z, 0, T.x).normalize(); };
  for (let i = 0; i <= n; i++) {
    const t = i / n, p = cv.getPointAt(t), T = cv.getTangentAt(t);
    wood(K, WOOD_D); K.rbox(p.x, y + 0.03, p.z, gauge + 0.8, 0.1, 0.32, 0, Math.atan2(T.x, T.z) + K.rnd(-0.05, 0.05), 0, { b: 0.02, skip: 'y' });
  }
  const m = Math.ceil(L / 0.8);
  for (const s of [-1, 1]) {
    const path = []; for (let i = 0; i <= m; i++) { const t = i / m; path.push(cv.getPointAt(t).addScaledVector(side(t), (s * gauge) / 2).setY(y + 0.08)); }
    metal(K, 0x7a7480); K.sweep(path, [[-0.07, 0], [0.07, 0], [0.03, 0.04], [0.045, 0.1], [-0.045, 0.1], [-0.03, 0.04]]);
  }
  return cv;
}

export function buffer(C, cv, t = 1) {
  const K = C.K, p = cv.getPointAt(t), T = cv.getTangentAt(t), ry = Math.atan2(T.x, T.z) + (t < 0.5 ? Math.PI : 0);
  K.push(p.x, p.y, p.z, ry);
  wood(K, WOOD_D); for (const s of [-1, 1]) { K.box(s * 0.65, 0.5, 0, 0.25, 1, 0.25); K.beam([s * 0.65, 0.8, 0], [s * 0.65, 0, 0.9], 0.2, 0.2); }
  K.mat(0xc8503c, 'wood'); K.box(0, 0.85, -0.15, 2, 0.3, 0.22);
  K.pop(); C.A.circ(p.x, p.z, 0.9);
}

/** Mine cart on a rail curve at parameter t. load: crystal color or null for ore. */
export function cart(C, cv, t, load) {
  const K = C.K, p = cv.getPointAt(t), T = cv.getTangentAt(t), ry = Math.atan2(T.x, T.z);
  K.push(p.x, p.y + 0.16, p.z, ry);
  metal(K, 0x3c3e4c); K.box(0, 0.42, 0, 1.1, 0.16, 2.1);
  for (const s of [-1, 1]) for (const q of [-1, 1]) {
    K.push(s * 0.65, 0.27, q * 0.65, 0, 0, Math.PI / 2); metal(K, 0x55586a); K.cyl(0, -0.06, 0, 0.27, 0.27, 0.12, 12, { bottom: true }); metal(K, 0xb08a50); K.cyl(0, -0.09, 0, 0.09, 0.09, 0.18, 8, { bottom: true }); K.pop();
  }
  // tapered tub
  const body = load ? 0x6a7898 : 0x9a5a48;
  const ring = (w, d, y) => [[-w, y, -d], [w, y, -d], [w, y, d], [-w, y, d]];
  const lo = ring(0.6, 0.9, 0.5), hi = ring(0.82, 1.15, 1.4);
  metal(K, body);
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4, a = lo[i], b = lo[j], c = hi[j], d = hi[i];
    const mx = (a[0] + b[0]) / 2, mz = (a[2] + b[2]) / 2, l = Math.hypot(mx, mz);
    K.face([a, b, c, d], [mx / l, -0.25, mz / l], [0.7, 0.7, 1, 1]);
    K.face([a, b, c, d], [-mx / l, 0.25, -mz / l], 0.5);
  }
  K.face(lo, [0, 1, 0], 0.5);
  metal(K, 0x4a4a58);
  for (let i = 0; i < 4; i++) { K.beam(hi[i], hi[(i + 1) % 4], 0.12, 0.12, { ext: 0.1 }); K.beam(lo[i], hi[i], 0.1, 0.1); }
  for (const s of [-1, 1]) for (const q of [-0.4, 0.4]) K.beam([s * 0.62, 0.5, q], [s * 0.84, 1.4, q * 1.2], 0.06, 0.1);
  K.mat(0x5a5470, 'soil'); K.ball(0, 1.25, 0, 0.75, 0.3, 1.05, 10, 5);
  const top = K.world(0, 1.3, 0);
  const spots = Array.from({ length: 7 }, () => K.world(K.rnd(-0.45, 0.45), 1.35, K.rnd(-0.75, 0.75)));
  K.pop();
  for (const q of spots) {
    if (load) crystal(C.gems, C.R, q, new THREE.Vector3(C.r(-0.7, 0.7), 1, C.r(-0.7, 0.7)), C.r(0.45, 0.85), 0.13, load);
    else boulder(C.forms, C.R, q.x, q.y + 0.1, q.z, 0.3, 0.25, 0.3, 0x8a8098, { sides: 8, rings: 5 });
  }
  if (load) { C.lightAt(top.x, top.y + 1, top.z, load, 1.5, 6); C.halo(top.x, top.y + 0.3, top.z, 1.8, load, 0.25); }
  C.A.rect(p.x, p.z, 0.85, 1.2, ry);
}

export function supplies(C, x, z, ry) {
  const K = C.K; K.push(x, 0, z, ry);
  crate(K, 1.05, 0xc08a55);
  K.at(1.1, 0, 0.2, 0.35, () => crate(K, 0.85, 0xb07a4a));
  K.at(0.15, 1.05, 0, 0.3, () => crate(K, 0.7, 0xc8985e));
  K.at(-1.05, 0, 0.3, 0, () => barrel(K, 1.1));
  K.at(-0.8, 0, -0.6, 0, () => barrel(K, 1));
  // pickaxe leaning on the crate
  K.push(0.3, 0, 0.75, 0.2, -0.3, 0.2);
  wood(K, 0xc89868); K.cyl(0, 0, 0, 0.035, 0.035, 1.1, 6);
  metal(K, STEEL); K.tube(curve([[-0.4, 0.95, 0], [0, 1.1, 0], [0.4, 0.95, 0]], 6), (t) => 0.015 + 0.04 * Math.sin(t * Math.PI), 5);
  K.pop();
  const c = K.world(0.1, 0, 0); K.pop();
  C.A.circ(c.x, c.z, 1.5);
}

/** Hiker's tent with a bedroll. Opening faces +Z. */
export function tent(C, x, z, ry, col = 0xe0803c) {
  const K = C.K; K.push(x, 0, z, ry);
  const H = 2, W = 1.45, L = 3.2;
  const S = (s, u, v) => { const sagk = Math.sin(u * Math.PI) * Math.sin(v * Math.PI); return [s * W * (1 - u) * (1 - 0.1 * sagk), H * u - 0.18 * sagk - 0.1 * Math.sin(v * Math.PI) * u, (v - 0.5) * L]; };
  for (const s of [-1, 1]) {
    K.mat(col, 'cloth'); K.grid(5, 6, (u, v) => [...S(s, 0.25 + u * 0.75, v), 0.85 + u * 0.2], { two: true, su: 2, sv: 3 });
    K.mat(0x3e6a8a, 'cloth'); K.grid(1, 6, (u, v) => [...S(s, u * 0.25, v), 0.8], { two: true, su: 0.6, sv: 3 });
  }
  K.mat(mul(col, 0.75), 'cloth'); K.face([[-W, 0, -L / 2], [W, 0, -L / 2], [0, H, -L / 2]], [0, 0, -1]);
  K.col(mul(col, 0.4)); K.face([[-W, 0, -L / 2 + 0.01], [W, 0, -L / 2 + 0.01], [0, H, -L / 2 + 0.01]], [0, 0, 1]);
  for (const s of [-1, 1]) {
    K.mat(mul(col, 0.92), 'cloth'); K.grid(3, 3, (u, v) => [s * W * (1 - v) * (1 - u * 0.45), H * v, L / 2 + u * 0.25 * (1 - v)], { two: true });
    K.mat(0xd8b888, 'rope'); K.tube([[0, H, s * L / 2], [0, 0, s * (L / 2 + 1.2)]], 0.015, 3);
    wood(K); K.cyl(0, -0.1, s * (L / 2 + 1.2), 0.04, 0.04, 0.3, 5);
  }
  wood(K); K.rod([0, 0, L / 2], [0, H + 0.15, L / 2], 0.045); K.rod([0, 0, -L / 2], [0, H + 0.15, -L / 2], 0.045);
  K.mat(0x5a8ac0, 'cloth'); K.box(0.35, 0.1, 0.1, 0.85, 0.18, 2, { b: 0.08 }); K.mat(0xf0e8d8, 'cloth'); K.box(0.35, 0.22, -0.7, 0.6, 0.12, 0.35, { b: 0.05 });
  // backpack
  K.push(-1.9, 0, 1.1, 0.5);
  K.mat(0x5a8a50, 'cloth'); K.box(0, 0.42, 0, 0.62, 0.84, 0.42, { b: 0.14, ao: 0.3 }); K.mat(0x4a7a48, 'cloth'); K.box(0, 0.3, 0.22, 0.42, 0.36, 0.14, { b: 0.06 });
  K.mat(0xc84a40, 'cloth'); K.rod([-0.42, 0.98, 0], [0.42, 0.98, 0], 0.17, 0.17, 10, { bottom: true });
  K.pop();
  lamp(C, 0, 1.45, L / 2 + 0.15, 0.9, { power: 1.2, reach: 5 });
  K.pop(); C.A.circ(x, z, 1.8);
}

/** String of small bulbs between two world points. */
export function stringLights(C, a, b, n = 8, col = 0xffb050, drop = 0.8) {
  const K = C.K, pts = sag(a, b, drop, 14);
  K.mat(0x2a2a34); K.tube(pts, 0.018, 3);
  const one = sag(a, b, drop, n + 1);
  for (let i = 1; i <= n; i++) {
    const [x, y, z] = one[i]; glow(K, col); K.ball(x, y - 0.12, z, 0.08, 0.1, 0.08, 6, 4);
    C.halo(x, y - 0.12, z, 0.6, col, 0.35, { flicker: 1 });
    if (i % 3 === 2) C.lightAt(x, y - 0.3, z, col, 0.9, 6);
  }
}

// ---------------- Team Rocket ----------------

/** The red R emblem in the XY plane, centered, height s. */
export function emblem(K, x, y, z, s, col = RK.red, fx = FX.gloss) {
  K.push(x, y, z, 0, 0, 0, s); K.mat(col, 'plain', fx);
  const d = 0.03;
  K.extrude([[-0.32, -0.5], [-0.1, -0.5], [-0.1, 0.5], [-0.32, 0.5]], 0, d, { b: 0, back: false });
  const bowl = [[-0.12, 0.5]]; for (let i = 0; i <= 8; i++) { const a = Math.PI / 2 - (i / 8) * Math.PI; bowl.push([0.08 + Math.cos(a) * 0.27, 0.22 + Math.sin(a) * 0.28]); } bowl.push([-0.12, -0.06]);
  K.extrude(bowl, 0, d, { b: 0, back: false });
  K.extrude([[-0.02, 0.0], [0.14, -0.5], [0.38, -0.5], [0.2, 0.02]], 0, d, { b: 0, back: false });
  K.mat(RK.dark, 'plain');
  const hole = [[-0.1, 0.34]]; for (let i = 0; i <= 6; i++) { const a = Math.PI / 2 - (i / 6) * Math.PI; hole.push([0.06 + Math.cos(a) * 0.12, 0.22 + Math.sin(a) * 0.12]); } hole.push([-0.1, 0.1]);
  K.extrude(hole, d, d + 0.012, { b: 0, back: false });
  K.pop();
}

export function rocketCrate(K, s = 1.1, w = s) {
  metal(K, RK.dark); K.box(0, s / 2, 0, w, s, s, { b: 0.06, ao: 0.25 });
  metal(K, RK.mid); for (const y of [0.08, s - 0.08]) K.box(0, y, 0, w + 0.05, 0.14, s + 0.05, { b: 0.03 });
  for (const a of [-1, 1]) for (const b of [-1, 1]) K.box(a * (w / 2 - 0.04), s / 2, b * (s / 2 - 0.04), 0.14, s, 0.14, { b: 0.03 });
  metal(K, RK.red); K.box(0, s + 0.005, 0, w * 0.7, 0.03, 0.16, { b: 0 });
  for (let i = 0; i < 4; i++) { K.push(0, 0, 0, (i * Math.PI) / 2); emblem(K, 0, s / 2, (i % 2 ? w : s) / 2, s * 0.5); K.pop(); }
}

export function rocketStash(C, x, z, ry) {
  const K = C.K; K.push(x, 0, z, ry);
  rocketCrate(K, 1.2);
  K.at(1.45, 0, 0.15, 0.2, () => rocketCrate(K, 1.0, 1.4));
  K.at(0.1, 1.2, 0, -0.25, () => rocketCrate(K, 0.85));
  for (const [a, b] of [[-1.1, 0.3], [-1.0, -0.55]]) {
    metal(K, RK.red); K.cyl(a, 0, b, 0.36, 0.36, 1.1, 12, { k0: 0.7 });
    metal(K, RK.dark); for (const y of [0.3, 0.75]) K.cyl(a, y, b, 0.38, 0.38, 0.08, 12, { top: false });
    K.mat(RK.haz); K.cyl(a, 0.48, b, 0.365, 0.365, 0.16, 12, { top: false });
  }
  const c = K.world(0.4, 0, 0); K.pop(); C.A.circ(c.x, c.z, 1.7);
}

/** Tripod work light shining along local +Z. */
export function floodlight(C, x, z, ry, col = 0xd8ecff, o = {}) {
  const K = C.K; K.push(x, 0, z, ry);
  metal(K, RK.dark);
  for (let i = 0; i < 3; i++) { const a = i * 2.094 + 0.5; K.rod([0, 1.1, 0], [Math.cos(a) * 0.7, 0, Math.sin(a) * 0.7], 0.035, 0.03, 5); }
  metal(K, STEEL); K.rod([0, 0.9, 0], [0, 2.7, 0], 0.045, 0.04, 6);
  K.push(0, 2.85, 0, 0, 0.35);
  metal(K, RK.mid); K.box(0, 0, 0, 0.8, 0.55, 0.3, { b: 0.05 });
  metal(K, RK.red); K.box(0, 0.3, 0, 0.5, 0.06, 0.2, { b: 0.01 });
  glow(K, col); K.box(0, 0, 0.15, 0.66, 0.42, 0.04, { b: 0 });
  const w = K.world(0, 0, 0.3), tgt = K.world(0, 0, 7); K.pop(); K.pop();
  tgt.y = Math.max(tgt.y, 0);
  C.beamL.push({ a: w.toArray(), b: tgt.toArray(), r0: 0.3, r1: 2.2, col, k: 0.07, fade: 0.7 });
  C.halo(w.x, w.y, w.z, 1.4, col, 0.45);
  const mid = w.clone().lerp(tgt, 0.55);
  C.lightAt(mid.x, mid.y + 0.5, mid.z, col, o.power ?? 1.5, 8);
  C.A.circ(x, z, 0.5);
}

export function generator(C, x, z, ry) {
  const K = C.K; K.push(x, 0, z, ry);
  metal(K, RK.dark); K.box(0, 0.12, 0, 2.2, 0.24, 1.3, { b: 0.04 });
  metal(K, RK.red); K.box(0, 0.85, 0, 1.9, 1.2, 1.1, { b: 0.12, ao: 0.2 });
  metal(K, RK.dark); K.box(-0.45, 0.85, 0.55, 0.7, 0.7, 0.06, { b: 0.02 });
  for (let i = 0; i < 5; i++) { metal(K, RK.mid); K.box(-0.45, 0.6 + i * 0.12, 0.59, 0.6, 0.05, 0.04, { b: 0 }); }
  K.box(0.45, 0.95, 0.55, 0.6, 0.6, 0.06, { b: 0.02 });
  [0x40ff80, 0xffc030, RK.glow].forEach((c, i) => { K.phase = i * 0.31; glow(K, c, i === 2 ? CFX.blink : FX.glow); K.ball(0.28 + i * 0.17, 1.08, 0.59, 0.05, 0.05, 0.03, 6, 4); });
  K.phase = 0; glow(K, 0x60ffd0, CFX.soft); K.box(0.45, 0.85, 0.59, 0.4, 0.14, 0.03, { b: 0 });
  metal(K, STEEL); K.tube(curve([[0.6, 1.4, -0.3], [0.6, 1.9, -0.3], [0.8, 2.1, -0.3]], 5), 0.08, 6);
  metal(K, RK.dark); for (const s of [-1, 1]) K.tube([[s * 1.05, 0.2, -0.6], [s * 1.05, 1.6, -0.6], [s * 1.05, 1.6, 0.6], [s * 1.05, 0.2, 0.6]], 0.04, 5);
  K.tube([[-1.05, 1.6, -0.6], [1.05, 1.6, -0.6]], 0.04, 5); K.tube([[-1.05, 1.6, 0.6], [1.05, 1.6, 0.6]], 0.04, 5);
  K.pop(); C.A.rect(x, z, 1.1, 0.7, ry);
}

export function cable(C, pts, col = 0x2c2c38) {
  C.K.mat(col, 'plain', FX.gloss); C.K.tube(curve(pts.map(([x, z]) => [x, 0.05, z]), pts.length * 6), 0.05, 5);
}

/** Containment tank holding a harvested crystal. */
export function tank(C, x, z, col) {
  const K = C.K; K.push(x, 0, z, 0);
  metal(K, RK.dark); K.lathe(0, 0, 0, [[0.75, 0], [0.75, 0.3], [0.6, 0.45], [0, 0.45]], 14);
  K.lathe(0, 2.2, 0, [[0, 0], [0.6, 0], [0.72, 0.1], [0.72, 0.3], [0.4, 0.5], [0, 0.55]], 14);
  metal(K, RK.red); K.cyl(0, 0.12, 0, 0.77, 0.77, 0.1, 14, { top: false }); K.cyl(0, 2.35, 0, 0.74, 0.74, 0.1, 14, { top: false });
  metal(K, STEEL); for (let i = 0; i < 4; i++) { const a = i * 1.5708 + 0.78; K.rod([Math.cos(a) * 0.62, 0.4, Math.sin(a) * 0.62], [Math.cos(a) * 0.62, 2.25, Math.sin(a) * 0.62], 0.04, 0.04, 5); }
  glow(K, col, CFX.soft); K.cyl(0, 0.45, 0, 0.45, 0.45, 0.03, 12);
  K.pop();
  crystal(C.gems, C.R, new THREE.Vector3(x, 0.75, z), new THREE.Vector3(0.08, 1, 0), 1.25, 0.24, col);
  crystal(C.gems, C.R, new THREE.Vector3(x, 0.95, z), new THREE.Vector3(-0.08, -1, 0), 0.4, 0.22, col);
  C.lightAt(x, 1.4, z, col, 1.6, 6); C.halo(x, 1.35, z, 1.6, col, 0.35);
  C.A.circ(x, z, 0.8);
}

/** Console with a glowing screen facing +Z. */
export function consoleDesk(C, x, z, ry) {
  const K = C.K; K.push(x, 0, z, ry);
  metal(K, RK.mid); K.box(0, 0.5, 0, 1.8, 1.0, 0.8, { b: 0.06, ao: 0.3 });
  metal(K, RK.red); K.box(0, 0.75, 0.41, 1.6, 0.1, 0.03, { b: 0 });
  K.push(0, 1.05, 0.1, 0, 0.4); metal(K, RK.dark); K.box(0, 0, 0, 1.7, 0.1, 0.6, { b: 0.02 });
  for (let i = 0; i < 8; i++) { glow(K, [RK.glow, 0xffc030, 0x40ff80, 0x50c0ff][i % 4], i % 3 ? CFX.soft : CFX.blink); K.phase = i * 0.17; K.box(-0.6 + i * 0.17, 0.06, (i % 2) * 0.15 - 0.05, 0.09, 0.04, 0.09, { b: 0 }); }
  K.phase = 0; K.pop();
  metal(K, RK.dark); K.box(0, 1.65, -0.25, 1.7, 1.0, 0.14, { b: 0.04 });
  glow(K, 0x30c8ff, CFX.screen);
  const ids = K.face([[-0.75, 1.25, -0.17], [0.75, 1.25, -0.17], [0.75, 2.05, -0.17], [-0.75, 2.05, -0.17]], [0, 0, 1]);
  [[0, 0], [1, 0], [1, 1], [0, 1]].forEach(([u, v], i) => K.rawUV(ids[i], u, v));
  metal(K, STEEL); K.rod([0.7, 2.1, -0.25], [0.7, 3.1, -0.25], 0.025, 0.015, 4);
  K.phase = 0.2; glow(K, RK.glow, CFX.blink); K.ball(0.7, 3.15, -0.25, 0.08); K.phase = 0;
  const w = K.world(0, 1.7, 0.4), b = K.world(0.7, 3.15, -0.25); K.pop();
  C.lightAt(w.x, w.y, w.z, 0x30c8ff, 1.2, 5); C.halo(b.x, b.y, b.z, 0.7, RK.glow, 0.6, { blink: 0.2 });
  C.A.rect(x, z, 0.95, 0.5, ry);
}

export function banner(C, x, z, ry, h = 4.2) {
  const K = C.K; K.push(x, 0, z, ry);
  metal(K, RK.mid); K.cyl(0, 0, 0, 0.35, 0.25, 0.3, 8); K.rod([0, 0, 0], [0, h, 0], 0.06, 0.05, 6); K.rod([-0.1, h - 0.15, 0], [1.5, h - 0.15, 0], 0.04, 0.04, 5);
  const n0 = K.n;
  K.swayFn = (px, py) => Math.max(0, (h - 0.2 - py) / 2.4) * 0.07; K.phase = K.R();
  K.mat(RK.dark, 'cloth');
  K.grid(3, 6, (u, v) => [0.12 + u * 1.3, h - 0.18 - v * 2.4 + (v > 0.99 ? Math.abs(u - 0.5) * -0.5 + 0.25 : 0), 0], { two: true, su: 1.3, sv: 2.4 });
  K.mat(RK.red, 'cloth'); K.grid(3, 1, (u, v) => [0.12 + u * 1.3, h - 0.3 - v * 0.15, 0.012], { two: true });
  emblem(K, 0.77, h - 1.25, 0.015, 0.95, RK.red, CFX.soft);
  K.push(0.77, 0, -0.015, Math.PI); emblem(K, 0, h - 1.25, 0, 0.95, RK.red, CFX.soft); K.pop();
  // emblem vertices were emitted in a scaled frame; give them the cloth's sway
  for (let i = n0; i < K.n; i++) K.S[i * 4 + 1] = Math.max(0, (h - 0.2 - K.P[i * 3 + 1]) / 2.4) * 0.07;
  K.swayFn = null; K.phase = 0; K.pop(); C.A.circ(x, z, 0.35);
}

/** Big drilling rig. The bit points along local +Z into the rock. */
export function drillRig(C, x, z, ry) {
  const K = C.K; K.push(x, 0, z, ry);
  // treads
  for (const s of [-1, 1]) {
    K.push(s * 1.5, 0.6, 0, Math.PI / 2); K.mat(0x2a2a34, 'plain'); K.extrude(roundRect(4.2, 1.2, 0.58, 4), -0.4, 0.4, { b: 0.08 });
    for (let i = 0; i < 4; i++) { K.push(-1.5 + i, 0, s * 0.4, 0, (s * Math.PI) / 2); metal(K, STEEL); K.cyl(0, -0.02, 0, 0.36, 0.36, 0.08, 10); K.pop(); }
    K.pop();
  }
  metal(K, RK.dark); K.box(0, 1.2, 0, 2.6, 0.8, 4, { b: 0.1 });
  metal(K, RK.light); K.box(0, 2.4, -0.6, 2.8, 1.8, 2.8, { b: 0.3, ao: 0.2 });
  metal(K, RK.dark); for (const s of [-1, 1]) for (let i = 0; i < 4; i++) K.box(s * 1.41, 2.3 + i * 0.18, 0.4, 0.05, 0.08, 0.5, { b: 0 });
  metal(K, RK.red); K.box(0, 1.85, -0.6, 2.86, 0.35, 2.86, { b: 0.1 });
  for (const s of [-1, 1]) { K.push(s * 1.41, 0, -0.6, (s * Math.PI) / 2); metal(K, RK.dark); K.extrude(roundRect(1.1, 1.0, 0.15).map(([a, b]) => [a, b + 2.6]), 0, 0.03, { b: 0, back: false }); emblem(K, 0, 2.6, 0.035, 0.75); K.pop(); }
  K.push(0, 0, -2.01, Math.PI); metal(K, RK.dark); K.box(0, 2.6, 0, 1.3, 1.0, 0.05, { b: 0 }); emblem(K, 0, 2.6, 0.03, 0.8); K.pop();
  // cab
  metal(K, RK.mid); K.lathe(0, 3.25, -0.8, [[1.0, 0], [1.0, 0.2], [0.9, 0.6], [0.6, 0.95], [0, 1.05]], 16);
  glow(K, 0xff5040, CFX.soft); K.lathe(0, 3.5, -0.8, [[1.0, 0], [0.95, 0.25]], 12, { a0: 0.5, arc: 2.14 });
  for (const s of [-1, 1]) { metal(K, STEEL); K.cyl(s * 1.05, 3.2, -1.6, 0.14, 0.12, 1.5, 8); metal(K, RK.dark); K.cyl(s * 1.05, 4.6, -1.6, 0.17, 0.17, 0.15, 8); }
  K.phase = 0.6; glow(K, 0xff8020, CFX.blink); K.ball(0, 4.3, -0.9, 0.2, 0.2, 0.2, 8, 5); K.phase = 0;
  // hazard collar and arm
  K.push(0, 2.2, 0.8, 0, Math.PI / 2);
  metal(K, RK.mid); K.lathe(0, 0, 0, [[1.1, 0], [1.1, 0.5], [0.8, 0.8], [0.6, 0.8], [0.6, 1.6], [0, 1.6]], 16);
  K.mat(RK.haz); K.cyl(0, 0.15, 0, 1.12, 1.12, 0.2, 16, { top: false });
  K.pop();
  for (const s of [-1, 1]) { metal(K, STEEL); K.rod([s * 1.1, 1.4, 1.2], [s * 0.6, 2.0, 2.2], 0.1, 0.08, 6); glow(K, 0xfff0c0); K.ball(s * 1.0, 3.0, 0.82, 0.18, 0.18, 0.08, 8, 5); }
  const hub = K.world(0, 2.2, 2.3), beacon = K.world(0, 4.3, -0.9), lamps = [-1, 1].map((s) => K.world(s * 1.0, 3.0, 1.0)), tipW = K.world(0, 2.2, 5.2);
  K.pop();
  const g = new THREE.Group(); g.position.copy(hub); g.rotation.y = ry; C.S.add(g);
  C.mover(0, 0, 0, (D) => {
    D.push(0, 0, 0, 0, Math.PI / 2);
    metal(D, 0xa8aec0); D.lathe(0, 0, 0, [[0, 0], [1.0, 0], [1.0, 0.3], [0.75, 1.2], [0.45, 2.1], [0.15, 2.9], [0, 3.2]], 16);
    metal(D, RK.red);
    for (let k = 0; k < 3; k++) { const pts = []; for (let i = 0; i <= 24; i++) { const t = i / 24, a = k * 2.094 + t * 7, r = 1.02 * (1 - t) + 0.08; pts.push([Math.cos(a) * r, 0.2 + t * 2.8, Math.sin(a) * r]); } D.tube(pts, (t) => 0.13 * (1 - t * 0.7), 5); }
    D.pop();
  }, (m, dt, t) => { m.rotation.z = t * 2.5; }, g);
  C.halo(beacon.x, beacon.y, beacon.z, 1.6, 0xff8020, 0.6, { blink: 0.6 });
  for (const l of lamps) C.halo(l.x, l.y, l.z, 1.0, 0xffe0a0, 0.4);
  C.lightAt(tipW.x, tipW.y, tipW.z, 0xffb060, 1.6, 8);
  C.lightAt(beacon.x, beacon.y + 0.5, beacon.z, 0xff5040, 1.0, 8);
  for (let i = 0; i < 24; i++) C.mote(tipW.x + C.r(-1, 1), tipW.y + C.r(-1, 1), tipW.z + C.r(-1, 1), 0xffb050, { rise: 1, drift: 1.2, k: 4, s: 0.04 });
  C.A.rect(x, z, 2.0, 2.3, ry);
  return tipW;
}

export function barricade(C, x, z, ry) {
  const K = C.K; K.push(x, 0, z, ry);
  metal(K, RK.mid); for (const s of [-1, 1]) { K.beam([s * 1.1, 0, -0.4], [s * 1.1, 1.1, 0], 0.1); K.beam([s * 1.1, 0, 0.4], [s * 1.1, 1.1, 0], 0.1); }
  for (let i = 0; i < 8; i++) { K.mat(i % 2 ? RK.light : RK.red, 'plain'); K.box(-1.225 + i * 0.35, 0.95, 0.06, 0.35, 0.32, 0.08, { b: 0 }); }
  K.phase = K.R(); const ph = K.phase; glow(K, 0xff9020, CFX.blink); K.ball(1.1, 1.25, 0, 0.1); K.phase = 0;
  const w = K.world(1.1, 1.25, 0); K.pop();
  C.halo(w.x, w.y, w.z, 0.8, 0xff9020, 0.5, { blink: ph });
  C.A.rect(x, z, 1.4, 0.4, ry);
}

// ---------------- camp and excavation ----------------

/** Timber scaffold against a wall. Front faces +Z. */
export function scaffold(C, x, z, ry, w = 5, h = 3.4) {
  const K = C.K, hw = w / 2; K.push(x, 0, z, ry);
  for (const s of [-1, 1]) for (const q of [-1, 1]) { wood(K, WOOD_D); K.box(s * hw, h / 2 + 0.5, q * 0.9, 0.24, h + 1.4, 0.24, { ao: 0.3 }); }
  for (const q of [-1, 1]) {
    wood(K); K.box(0, h - 0.15, q * 0.9, w + 0.6, 0.24, 0.2); K.box(0, h + 1.05, q * 0.9, w + 0.4, 0.12, 0.12);
    K.beam([-hw, 0.3, q * 0.9], [hw, h - 0.3, q * 0.9], 0.14, 0.16); K.beam([hw, 0.3, q * 0.95], [-hw, h - 0.3, q * 0.95], 0.14, 0.16);
  }
  for (let i = 0; i < Math.floor(w / 0.4) + 1; i++) { wood(K, 0xc08a58); K.box(-hw + i * 0.4, h + 0.02, K.rnd(-0.05, 0.05), 0.37, 0.08, 2.3, { b: 0.015 }); }
  // ladder
  wood(K, 0xc08a58); for (const s of [-0.3, 0.3]) K.beam([hw * 0.5 + s, 0, 2.0], [hw * 0.5 + s, h + 0.8, 1.05], 0.08, 0.1);
  for (let i = 1; i < 10; i++) { const t = i / 10; K.box(hw * 0.5, t * (h + 0.8), 2.0 - 0.95 * t, 0.6, 0.06, 0.06, { b: 0 }); }
  K.at(-hw * 0.5, h + 0.06, 0, 0.3, () => crate(K, 0.7, 0xc08a55));
  K.at(-hw * 0.5 + 0.9, h + 0.06, -0.3, 0, () => barrel(K, 0.8));
  wood(K); K.box(-hw - 0.4, h + 1.2, 0.9, 1.2, 0.14, 0.14);
  lamp(C, -hw - 0.8, h + 0.65, 0.9, 1.3);
  K.pop(); C.A.rect(x, z, hw + 0.2, 1.1, ry);
}

/** Ring of stones around a small campfire with a kettle. */
export function campfire(C, x, z) {
  const K = C.K; K.push(x, 0, z, 0);
  for (let i = 0; i < 9; i++) { const a = (i / 9) * 6.283; boulder(C.decor, C.R, x + Math.cos(a) * 0.6, 0.08, z + Math.sin(a) * 0.6, 0.2, 0.16, 0.18, 0x8a8498); }
  wood(K, 0x5a3a2a); for (let i = 0; i < 4; i++) { const a = i * 1.57 + 0.4; K.rod([Math.cos(a) * 0.45, 0.05, Math.sin(a) * 0.45], [0, 0.4, 0], 0.07, 0.05, 5); }
  glow(K, 0xff7020); K.ball(0, 0.1, 0, 0.35, 0.1, 0.35, 8, 4);
  for (let i = 0; i < 5; i++) { const a = i * 1.26, d = i ? 0.14 : 0, h = i ? 0.4 : 0.65; glow(K, i ? 0xff8030 : 0xffc050); K.lathe(Math.cos(a) * d, 0.12, Math.sin(a) * d, [[0.05, 0], [0.14, h * 0.3], [0.08, h * 0.65], [0, h]], 6); }
  metal(K); for (let i = 0; i < 3; i++) { const a = i * 2.09; K.rod([Math.cos(a) * 0.75, 0, Math.sin(a) * 0.75], [0, 1.5, 0], 0.025, 0.025, 4); }
  K.rod([0, 1.5, 0], [0, 1.15, 0], 0.012, 0.012, 3); K.lathe(0, 0.85, 0, [[0, 0], [0.16, 0.02], [0.2, 0.15], [0.17, 0.28], [0.15, 0.28]], 10);
  wood(K, WOOD_D); K.rod([1.3, 0.22, -0.8], [1.5, 0.22, 0.8], 0.24, 0.22, 8, { bottom: true });
  K.pop();
  C.lightAt(x, 0.9, z, 0xff8a40, 3, 9); C.halo(x, 0.5, z, 2.2, 0xff8a40, 0.45, { flicker: 1 });
  for (let i = 0; i < 16; i++) C.mote(x + C.r(-0.2, 0.2), C.r(0.8, 2.4), z + C.r(-0.2, 0.2), 0xff9040, { rise: 1.2, drift: 0.3, k: 4, s: 0.03 });
  C.A.circ(x, z, 0.8);
}

/** Collector's field table with maps, tools and a lantern. */
export function digTable(C, x, z, ry) {
  const K = C.K; K.push(x, 0, z, ry);
  wood(K, 0xb88050); K.box(0, 0.95, 0, 2.4, 0.1, 1.2, { b: 0.02 });
  wood(K, WOOD_D); for (const s of [-1, 1]) { K.beam([s, 0, -0.5], [s, 0.92, 0.4], 0.1); K.beam([s, 0, 0.5], [s, 0.92, -0.4], 0.1); }
  K.box(0, 0.45, 0, 2, 0.08, 0.08);
  K.mat(0xeadcb8, 'plain'); K.rbox(-0.3, 1.01, 0.05, 1.1, 0.02, 0.8, 0, 0.15, 0, { b: 0 });
  K.mat(0x6a8ab0); for (let i = 0; i < 4; i++) K.rbox(-0.6 + i * 0.2, 1.025, (i % 2) * 0.2 - 0.1, 0.25, 0.01, 0.04, 0, i, 0, { b: 0 });
  K.mat(0xd8c8a0); K.rod([0.5, 1.07, -0.3], [0.5, 1.07, 0.3], 0.07, 0.07, 8, { bottom: true });
  K.mat(0x8a3a40); K.box(0.85, 1.06, 0.2, 0.35, 0.1, 0.45, { b: 0.01 }); K.mat(0x3a6a8a); K.rbox(0.85, 1.15, 0.2, 0.3, 0.08, 0.4, 0, 0.3, 0, { b: 0.01 });
  lamp(C, -0.95, 1.3, -0.3, 1.2);
  K.at(1.8, 0, 0.2, 0.4, () => crate(K, 0.8, 0xb07a4a));
  // sieve and bucket
  metal(K, 0x7a8494); K.lathe(-1.7, 0, 0.3, [[0.2, 0], [0.27, 0.45], [0.24, 0.45], [0.2, 0.1], [0, 0.1]], 10);
  K.pop(); C.A.rect(x, z, 1.3, 0.7, ry);
}

/** Low rope fence on stakes. */
export function ropeFence(C, pts) {
  const K = C.K;
  pts.forEach(([x, z], i) => {
    wood(K, WOOD_D); K.cyl(x, -0.1, z, 0.07, 0.06, 1.1, 6);
    if (i) { const [a, b] = pts[i - 1]; K.mat(0xd8b888, 'rope'); K.tube(sag([a, 0.9, b], [x, 0.9, z], 0.25, 8), 0.025, 4); }
  });
}

/** Spiral ammonite relief set into rock, facing along ry. */
export function ammonite(C, x, y, z, ry, s = 2) {
  const K = C.K; K.push(x, y, z, ry, 0, 0, s);
  K.mat(0x9a90a8, 'stone'); K.ball(0, 0, -0.25, 1.25, 1.2, 0.4, 14, 8, { wob: 0.08 });
  const pts = []; for (let i = 0; i <= 60; i++) { const t = i / 60, a = t * Math.PI * 5.5, r = 0.06 + 0.85 * t * t; pts.push([Math.cos(a) * r, Math.sin(a) * r, 0.12]); }
  K.mat(0xe0cca8, 'stone'); K.tube(pts, (t) => 0.03 + 0.24 * t * t, 8, { cap: true });
  K.mat(0xc0a888, 'stone');
  for (let i = 20; i < 60; i += 3) { const t = i / 60, p = pts[i], r = 0.03 + 0.24 * t * t; K.ball(p[0], p[1], p[2] + 0.01, r * 1.08, r * 1.08, r * 1.05, 6, 4); }
  K.pop();
}

/** Carved standing stone with a glowing crescent. */
export function menhir(C, x, z, ry, h = 3.4, col = 0x90c0ff) {
  const K = C.K; K.push(x, 0, z, ry);
  K.mat(0xa09ab8, 'stone');
  K.extrude([[-0.6, -0.2], [0.6, -0.2], [0.5, h - 0.6], [0.15, h], [-0.25, h - 0.1], [-0.5, h - 0.7]], -0.3, 0.3, { b: 0.1 });
  K.mat(0x8a84a4, 'stone'); K.box(0, 0.15, 0, 1.5, 0.5, 0.9, { b: 0.08 });
  const moon = []; for (let i = 0; i <= 12; i++) { const a = 0.9 + (i / 12) * 4.48; moon.push([Math.cos(a) * 0.32, h - 1.1 + Math.sin(a) * 0.32]); }
  for (let i = 12; i >= 0; i--) { const a = 1.25 + (i / 12) * 3.78; moon.push([0.13 + Math.cos(a) * 0.25, h - 1.1 + Math.sin(a) * 0.25]); }
  K.phase = K.R(); glow(K, col, CFX.soft); K.extrude(moon, 0.3, 0.33, { b: 0, back: false });
  for (let i = 0; i < 3; i++) K.box(0, h - 1.75 - i * 0.3, 0.31, 0.4 - i * 0.1, 0.06, 0.03, { b: 0 });
  K.phase = 0;
  const w = K.world(0, h - 1.1, 0.8); K.pop();
  C.lightAt(w.x, w.y, w.z, col, 0.9, 5); C.halo(w.x, w.y, w.z, 1.2, col, 0.2);
  C.A.circ(x, z, 0.7);
}
