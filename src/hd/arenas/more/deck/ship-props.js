import { QUALITY } from '../../../shared.js';
import { bush, FLOWERS } from '../../../town/parts.js';
import { palm } from '../../water/props.js';
import { S, PAT, FIN, paint, matte, brass, glow, seg, hoop, disc, curve, roundRect, TAU, HP } from './kit.js';

// Fittings of the S.S. Anne.

export const C = {
  white: 0xf6f1e6, cream: 0xeadfc8, navy: 0x1f3f86, blue: 0x2f6cc0, sky: 0x6ab4e8, red: 0xd8402e, redDeep: 0xa82a2a,
  black: 0x2a2e3c, teak: 0xb87844, teakDark: 0x8a5230, mahog: 0x7a3a26, brass: 0xe8b04a, rope: 0xdcc08a, coral: 0xf0704e, yellow: 0xf4c040, teal: 0x2aa8a8,
};

/** Open ship's railing along a path of [x,z] points at height y. */
export function railing(K, pts, y = 0, { h = 1.05, gap = 2.2, bars = 2, cap = C.teak, post = C.white, closed = false, lo = false } = {}) {
  const P = closed ? [...pts, pts[0]] : pts;
  const path = (dy) => P.map(([x, z]) => [x, y + dy, z]);
  S(K, cap, 'wood', 1);
  K.sweep(path(h), [[-0.07, -0.04], [0.07, -0.04], [0.08, 0.02], [0.05, 0.05], [-0.05, 0.05], [-0.08, 0.02]], { cap: !closed });
  paint(K, post);
  for (let i = 1; i <= bars; i++) K.tube(path((h * i) / (bars + 1)), 0.022, lo ? 3 : 5);
  let carry = 0;
  for (let i = 0; i < P.length - 1; i++) {
    const [ax, az] = P[i], [bx, bz] = P[i + 1], L = Math.hypot(bx - ax, bz - az);
    let t = carry;
    for (; t < L; t += gap) {
      const x = ax + ((bx - ax) * t) / L, z = az + ((bz - az) * t) / L;
      K.cyl(x, y, z, 0.045, 0.035, h, lo ? 4 : 6, { top: false, k0: 0.8 });
      if (!lo) K.cyl(x, y, z, 0.08, 0.06, 0.08, 6);
    }
    carry = t - L;
  }
  if (!closed) { const [x, z] = P[P.length - 1]; K.cyl(x, y, z, 0.05, 0.04, h, 6, { top: false }); }
}

export function lifeRing(K, x, y, z, r = 0.36) {
  const n = QUALITY.low ? 2 : 4;
  for (let i = 0; i < 8; i++) {
    paint(K, i % 2 ? C.white : C.coral);
    const pts = []; for (let j = 0; j <= n; j++) { const a = ((i + j / n) / 8) * TAU; pts.push([x + Math.cos(a) * r, y + Math.sin(a) * r, z]); }
    K.tube(pts, r * 0.27, QUALITY.low ? 5 : 8);
  }
  if (!QUALITY.low) { S(K, C.rope, 'rope'); K.torus(x, y, z, r * 1.36, 0.018, 16, 3); }
}

export function porthole(K, x, y, z, r = 0.32, lit = false) {
  brass(K); K.torus(x, y, z + 0.03, r, r * 0.2, seg(16, 10), 5);
  if (lit) S(K, 0xffc070, 0, 6); else S(K, 0x9ab8e0, 0, FIN.glass);
  disc(K, x, y, z, r, 0.03, seg(16, 10), 0);
}

/** Rounded cabin window facing +Z. */
export function cabinWindow(K, x, y, z, w, h, lit = false) {
  K.push(x, y, z);
  paint(K, C.navy); K.extrude(roundRect(w + 0.16, h + 0.16, 0.2, 2), 0, 0.05, { b: 0, back: false });
  if (lit) S(K, 0xf0a860, 0, 6); else S(K, 0x9ab8e0, 0, FIN.glass);
  K.extrude(roundRect(w, h, 0.14, 2), 0.05, 0.07, { b: 0, back: false });
  if (w > 1.2) { paint(K, C.white); K.box(0, 0, 0.08, 0.06, h, 0.04, { b: 0 }); }
  K.pop();
}

export function bollard(K, x, y, z, ry = 0) {
  K.push(x, y, z, ry);
  paint(K, C.black); K.box(0, 0.06, 0, 1.5, 0.12, 0.6, { b: 0.03 });
  for (const s of [-0.42, 0.42]) {
    paint(K, C.black); K.lathe(s, 0.1, 0, [[0.2, 0, 0.7], [0.17, 0.5], [0.25, 0.55], [0.25, 0.64], [0, 0.68]], 10);
    S(K, C.rope, 'rope'); for (let i = 0; i < 3; i++) hoop(K, s, 0.22 + i * 0.09, 0, 0.22, 0.05, 10, 4);
  }
  K.pop();
}

export function ropeCoil(K, x, y, z, r = 0.6) {
  S(K, C.rope, 'rope');
  const pts = [], n = QUALITY.low ? 24 : 48;
  for (let i = 0; i <= n; i++) { const t = i / n, a = t * TAU * 4, rr = r * (1 - t * 0.55); pts.push([x + Math.cos(a) * rr, y + 0.06 + (i % 2) * 0.005 + t * 0.12, z + Math.sin(a) * rr]); }
  K.tube(pts, 0.065, 5, { cap: true });
}

export function capstan(K, x, y, z) {
  paint(K, C.navy); K.lathe(x, y, z, [[0.75, 0, 0.7], [0.75, 0.15], [0.5, 0.25], [0.4, 0.6], [0.55, 0.95], [0.6, 1.05], [0, 1.15]], seg(16, 10));
  brass(K); K.lathe(x, y + 1.0, z, [[0.62, 0], [0.62, 0.1], [0.3, 0.2], [0, 0.22]], seg(16, 10));
  S(K, C.rope, 'rope'); for (let i = 0; i < 4; i++) hoop(K, x, y + 0.38 + i * 0.11, z, 0.47, 0.06, 12, 4);
}

/** Cowl ventilator with a red throat, facing +Z. */
export function cowl(K, x, y, z, ry, s = 1) {
  K.push(x, y, z, ry, 0, 0, s);
  const n = seg(14, 8);
  paint(K, C.white);
  K.cyl(0, 0, 0, 0.5, 0.45, 0.25, n, { k0: 0.8 });
  K.tube(curve([[0, 0.2, 0], [0, 1.4, 0], [0, 2.1, 0.1], [0, 2.5, 0.45], [0, 2.6, 0.8]], 8), (t) => 0.36 + Math.max(0, t - 0.5) * 0.75, n);
  K.push(0, 2.62, 0.82, 0, HP - 0.2);
  paint(K, C.white); K.lathe(0, -0.05, 0, [[0.72, 0], [0.78, 0.06], [0.72, 0.12], [0.66, 0.06]], n);
  paint(K, C.red); K.lathe(0, 0, 0, [[0.68, 0.08], [0.5, -0.1, 0.8], [0.25, -0.3, 0.4], [0, -0.35, 0.25]], n);
  K.pop();
  brass(K); K.cyl(0, 0.9, 0, 0.39, 0.39, 0.1, n, { top: false });
  K.pop();
}

/** Striped deck chair facing +Z. */
export function deckChair(K, x, y, z, ry, col) {
  K.push(x, y, z, ry);
  S(K, C.teak, 'wood');
  for (const s of [-0.34, 0.34]) {
    K.beam([s, 0, 0.55], [s, 1.05, -0.55], 0.05, 0.06, { b: 0 });
    K.beam([s, 0, -0.5], [s, 0.42, 0.6], 0.05, 0.06, { b: 0 });
    K.beam([s, 0.62, -0.15], [s, 0.6, 0.45], 0.07, 0.04, { b: 0 });
  }
  S(K, col, PAT.stripes);
  K.grid(1, 6, (u, v) => { const t = v; return [(u - 0.5) * 0.62, 1.02 - t * 0.62 - Math.sin(t * Math.PI) * 0.18, -0.52 + t * 1.1]; }, { two: true, su: 1.25, sv: 1 });
  K.pop();
}

export function parasol(K, x, y, z, col, r = 1.7) {
  S(K, C.teak, 'wood'); K.cyl(x, y, z, 0.04, 0.035, 2.9, 6);
  paint(K, C.white); K.cyl(x, y, z, 0.35, 0.3, 0.12, 10);
  K.cyl(x, y + 0.72, z, 0.6, 0.6, 0.05, 14, { bottom: true });
  const n = 10;
  for (let i = 0; i < n; i++) {
    matte(K, i % 2 ? C.white : col);
    const a0 = (i / n) * TAU, a1 = ((i + 1) / n) * TAU;
    K.grid(2, 3, (u, v) => { const a = a0 + (a1 - a0) * u, rr = r * (0.02 + v * 0.98); return [x + Math.cos(a) * rr, y + 3.0 - 0.65 * v ** 1.4 - Math.sin(u * Math.PI) * 0.06 * v, z + Math.sin(a) * rr]; }, { two: true });
    K.grid(2, 1, (u, v) => { const a = a0 + (a1 - a0) * u; return [x + Math.cos(a) * r, y + 2.35 - v * (0.12 + 0.1 * Math.sin(u * Math.PI)), z + Math.sin(a) * r]; }, { two: true });
  }
  brass(K); K.ball(x, y + 3.03, z, 0.07);
}

export function planterBox(K, x, y, z, ry, w = 2.4, i = 0) {
  K.push(x, y, z, ry);
  S(K, C.teak, 'planks'); K.box(0, 0.35, 0, w, 0.7, 0.8, { b: 0.04, ao: 0.3 });
  S(K, C.teakDark, 'wood'); K.box(0, 0.72, 0, w + 0.1, 0.08, 0.9, { b: 0.02 });
  const n = Math.max(1, Math.round(w / 0.9));
  for (let k = 0; k < n; k++) bush(K, (k - (n - 1) / 2) * (w / n), 0.95, 0, 0.48, { flowers: FLOWERS[(i + k) % 4], nf: 7, fs: 0.13, n: 3 });
  K.pop();
}

export function pottedPalm(K, x, y, z, h = 4.2) {
  paint(K, C.white); K.lathe(x, y, z, [[0.5, 0, 0.75], [0.7, 0.2], [0.8, 0.85], [0.88, 0.9], [0.88, 1.0], [0.75, 1.0], [0.72, 0.9, 0.6]], seg(16, 10));
  paint(K, C.navy); K.lathe(x, y + 0.45, z, [[0.755, 0], [0.79, 0.2]], seg(16, 10));
  matte(K, 0x6a4a34); K.lathe(x, y + 0.92, z, [[0.74, 0], [0, 0.05]], 10);
  palm(K, x, y + 0.95, z, h, 0.12);
  K.sway = 0; K.phase = 0;
}

/** Brass deck lamp. Returns the bulb position. */
export function deckLamp(K, x, y, z, h = 3.2) {
  paint(K, C.navy); K.lathe(x, y, z, [[0.22, 0], [0.18, 0.2], [0.09, 0.4], [0.06, h]], 8);
  brass(K); K.cyl(x, y + 0.5, z, 0.11, 0.11, 0.1, 8);
  K.lathe(x, y + h - 0.1, z, [[0.06, 0], [0.2, 0.15], [0.15, 0.2]], 8);
  K.lathe(x, y + h + 0.55, z, [[0.24, 0], [0.1, 0.15], [0, 0.3]], 8);
  glow(K, 0xffc878, 0.8); K.ball(x, y + h + 0.32, z, 0.22, 0.27, 0.22, 10, 6);
  return K.world(x, y + h + 0.32, z).toArray();
}

/** Lifeboat along local X, hanging between davits. */
export function lifeboat(K, x, y, z, ry, L = 6.5) {
  K.push(x, y, z, ry);
  const W = 1.15, n = seg(12, 8);
  const hull = (u, v, k = 1) => {
    const t = u * 2 - 1, w = W * Math.sqrt(Math.max(0, 1 - t * t)) * 0.98 + 0.02, a = (v - 0.5) * Math.PI;
    return [t * L / 2, -Math.cos(a) * 1.0 * (1 - t * t * 0.5) + t * t * 0.25, Math.sin(a) * w * k];
  };
  paint(K, C.white); K.grid(n, 6, (u, v) => [...hull(u, v), 0.75 + Math.abs(v - 0.5) * 0.5], { n: (p) => [p[0] * 0.1, p[1] - 0.3, p[2]] });
  paint(K, C.coral);
  K.grid(n, 6, (u, v) => { const t = u * 2 - 1, w = W * Math.sqrt(Math.max(0, 1 - t * t)) + 0.02, a = v * Math.PI; return [t * L / 2, t * t * 0.25 + Math.sin(a) * 0.75 * (1 - t * t * 0.7), Math.cos(a) * w]; }, { n: (p) => [p[0] * 0.15, p[1] + 0.2, p[2]] });
  paint(K, C.navy);
  for (const s of [-1, 1]) { const pts = []; for (let i = 0; i <= n; i++) pts.push(hull(i / n, s > 0 ? 1 : 0, 1.02)); K.tube(pts, 0.06, 4); }
  S(K, 0x9ab8e0, 0, FIN.glass);
  for (const s of [-1, 1]) for (let i = -1; i <= 1; i++) K.rbox(i * 1.1, 0.42, s * 0.93, 0.6, 0.22, 0.08, -s * 0.6, 0, 0, { b: 0 });
  for (const s of [-1, 1]) {
    const px = s * L * 0.36;
    paint(K, C.white); K.tube(curve([[px, -2.2, -1.9], [px, 0.6, -1.9], [px, 2.0, -1.2], [px, 2.3, 0]], 8), 0.13, 6, { cap: true });
    matte(K, 0x55504a); K.rod([px, 2.3, 0], [px, 0.4, 0], 0.025, 0.025, 3, { top: false });
  }
  K.pop();
}

/** Ship's wheel in XY. */
export function wheel(K, x, y, z, r) {
  S(K, C.mahog, 'wood', 1); K.torus(x, y, z, r, r * 0.09, seg(24, 12), 6);
  brass(K); K.torus(x, y, z + 0.02, r * 0.82, r * 0.035, seg(24, 12), 4);
  disc(K, x, y, z - 0.05, r * 0.22, r * 0.16, 12);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU, c = Math.cos(a), s = Math.sin(a);
    S(K, C.teak, 'wood'); K.rod([x + c * r * 0.2, y + s * r * 0.2, z], [x + c * r * 1.3, y + s * r * 1.3, z], r * 0.05, r * 0.04, 5);
    K.ball(x + c * r * 1.32, y + s * r * 1.32, z, r * 0.08, r * 0.08, r * 0.08, 6, 4);
  }
}

/** Anchor relief in XY, height h. */
export function anchor(K, x, y, z, h, set = brass) {
  K.push(x, y, z, 0, 0, 0, h);
  set(K);
  K.box(0, -0.03, 0, 0.09, 0.72, 0.06, { b: 0.015 });
  K.box(0, 0.2, 0, 0.42, 0.07, 0.06, { b: 0.015 });
  K.torus(0, 0.4, 0, 0.08, 0.03, 12, 5);
  const pts = []; for (let i = 0; i <= 12; i++) { const a = Math.PI * (1.1 + (0.8 * i) / 12); pts.push([Math.cos(a) * 0.36, -0.04 + Math.sin(a) * 0.36, 0]); }
  K.tube(pts, 0.045, 6);
  for (const s of [-1, 1]) K.extrude([[s * 0.26, -0.16], [s * 0.44, -0.18], [s * 0.37, -0.02]], -0.03, 0.03, { b: 0.01 });
  K.pop();
}

/** Luggage trunk. */
export function trunk(K, x, y, z, ry, col, s = 1) {
  K.push(x, y, z, ry, 0, 0, s);
  paint(K, col); K.box(0, 0.3, 0, 1.1, 0.6, 0.65, { b: 0.05, ao: 0.25 });
  matte(K, 0x6a4028); for (const o of [-0.3, 0.3]) K.box(o, 0.3, 0, 0.08, 0.62, 0.67, { b: 0 });
  brass(K); for (const a of [-1, 1]) for (const b of [-1, 1]) K.box(a * 0.52, 0.57, b * 0.3, 0.1, 0.1, 0.1, { b: 0 });
  K.box(0, 0.42, 0.33, 0.12, 0.1, 0.03, { b: 0 });
  K.pop();
}

/** Striped awning projecting along +Z. */
export function awning(K, x, y, z, w, d, col) {
  const n = Math.round(w / 0.4);
  for (let i = 0; i < n; i++) {
    matte(K, i % 2 ? 0xf6f2e8 : col);
    const x0 = x - w / 2 + (i * w) / n, x1 = x0 + w / n;
    K.grid(1, 3, (u, v) => [x0 + u * (x1 - x0), y - v * v * 0.7 - v * 0.2, z + v * d], { two: true });
    for (const s of [1, -1]) K.face([[x0, y - 0.9, z + d], [x1, y - 0.9, z + d], [x1, y - 1.1, z + d], [(x0 + x1) / 2, y - 1.22, z + d], [x0, y - 1.1, z + d]], [0, 0, s]);
  }
}
