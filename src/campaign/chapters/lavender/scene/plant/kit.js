import { Kit, mix, mul, rgb, sag, curve } from '../../../../../hd/town/kit.js';
import { QUALITY } from '../../../../../hd/shared.js';
import { PX } from './mat.js';

// Palette and shared parts for the Power Plant.

export { Kit, mix, mul, rgb, sag, curve, PX };
export const PI = Math.PI, HP = PI / 2, TAU = PI * 2;
export const Q = Math.max(0.4, Math.min(1.3, QUALITY.k));
export const seg = (n, min = 5) => Math.max(min, Math.round(n * Math.max(0.6, Math.min(1.15, Q))));
export const cnt = (n) => Math.max(1, Math.round(n * Q));

export const C = {
  brick: 0xb8604a, brickDark: 0x8e4a40, concrete: 0xb4aea4, concreteDark: 0x8c8884, stone: 0xd2c6b0,
  teal: 0x4f8f8c, tealDark: 0x3c6a72, blue: 0x5a78a0, ochre: 0xe0a838, red: 0xc24a3a, green: 0x6f8f6a,
  steel: 0x8a909c, iron: 0x4a4e5c, dark: 0x2c2e3a, copper: 0xd0804a, brass: 0xd8a848, ceramic: 0xe8dcc8, ceramic2: 0x9a5a44,
  wood: 0x8a6a50, woodDark: 0x5e4638, volt: 0xffc830, arc: 0x8cc8ff, leaf: 0x4c8a3c, leafLight: 0x8cb848, leafDark: 0x2c6440,
  hollow: 0x1c1c2a, glass: 0x6a90a8,
};

export const conc = (K, c = C.concrete) => { K.phase = 0; return K.mat(c, 'plain', PX.concrete); };
export const paint = (K, c, wear = 0) => { K.mat(c, 'plain', PX.paint); K.phase = wear; return K; };
export const steel = (K, c = C.steel, wear = 0) => { K.mat(c, 'plain', PX.steel); K.phase = wear; return K; };
export const glow = (K, c = C.volt, fx = PX.charge, ph = K.R()) => { K.mat(c, 'plain', fx); K.phase = ph; return K; };
export const plain = (K, c, fx = 0) => { K.mat(c, 'plain', fx); K.phase = 0; return K; };

/** Cheap unbevelled box. */
export const bx = (K, x, y, z, w, h, d) => K.box(x, y, z, w, h, d, { b: 0 });
/** Strut between points. */
export const strut = (K, a, b, w, h = w) => K.beam(a, b, w, h, { b: 0 });
/** Horizontal ring. */
export function ring(K, x, y, z, R, r, n = 20, rs = 6) { K.push(x, y, z, 0, HP); K.torus(0, 0, 0, R, r, n, rs); K.pop(); }
/** Disc facing +Z. */
export function disc(K, x, y, z, r, d = 0.06, n = 16) { K.push(x, y, z, 0, HP); K.cyl(0, 0, 0, r, r, d, n, { b: 0 }); K.pop(); }
/** Lathe lying along +X. */
export function alongX(K, x, y, z, prof, n = 16, o) { K.push(x, y, z, 0, 0, -HP); K.lathe(0, 0, 0, prof, n, o); K.pop(); }
/** Flat polygon in XZ. */
export const flat = (K, pts, y, k = 1) => K.face(pts.map(([x, z]) => [x, y, z]), [0, 1, 0], k);
export const quadZ = (K, x0, y0, x1, y1, z, k = 1) => K.face([[x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z]], [0, 0, 1], k);

/** Lightning bolt outline, height h, centred. */
export const boltPts = (h, x = 0, y = 0) => [[0.12, 0.5], [-0.26, -0.06], [-0.03, -0.06], [-0.14, -0.5], [0.26, 0.1], [0.04, 0.1], [0.24, 0.5]].map(([a, b]) => [x + a * h, y + b * h]);

/** Stacked ceramic insulator standing on y. */
export function insulator(K, x, y, z, r, h, n = 5, col = C.ceramic) {
  plain(K, col, PX.ceramic);
  const pr = [[r * 0.5, 0, 0.7]], st = h / n;
  for (let i = 0; i < n; i++) { const b = i * st; pr.push([r, b + st * 0.25, 0.8], [r * 0.95, b + st * 0.45, 1.05], [r * 0.5, b + st * 0.8, 0.75]); }
  pr.push([r * 0.5, h]);
  K.lathe(x, y, z, pr, seg(10, 6), { crease: 0.3 });
  steel(K, C.steel); K.cyl(x, y + h, z, r * 0.55, r * 0.4, r * 0.6, seg(8, 6), { b: 0 });
  return y + h + r * 0.6;
}

/** Hanging insulator string; returns its lower end. */
export function hanger(K, x, y, z, len = 1.4, r = 0.2) {
  plain(K, C.ceramic, PX.ceramic);
  const n = seg(6, 3), st = len / n, pr = [];
  for (let i = 0; i < n; i++) pr.push([r * 0.4, i * st, 0.7], [r, i * st + st * 0.4], [r * 0.4, i * st + st * 0.8, 0.8]);
  K.lathe(x, y - len, z, pr, 6);
  return [x, y - len, z];
}

export function cable(K, a, b, drop, r = 0.05, col = C.dark, fx = 0) {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
  K.mat(col, 'plain', fx); K.phase = fx ? K.R() : 0;
  if (fx === PX.flow) { K.us = 1; K.uo = 0; }
  K.tube(sag(a, b, drop, Math.max(6, Math.min(18, Math.round(len / 1.6)))), r, r > 0.08 ? 5 : 4);
}
/** A snapped cable dangling from a. */
export function dangle(K, a, len, dx = 0.6, dz = 0.3, r = 0.05) {
  plain(K, C.dark);
  K.swayFn = (x, y) => Math.max(0, (a[1] - y) / len) * 0.12;
  const end = [a[0] + dx, a[1] - len, a[2] + dz];
  K.tube(curve([a, [a[0] + dx * 0.7, a[1] - len * 0.25, a[2] + dz * 0.7], [a[0] + dx, a[1] - len * 0.6, a[2] + dz], end], 8), r, 4);
  K.swayFn = null;
  return end;
}

/** Pipe along a polyline with rounded elbows. */
export function pipe(K, pts, r, col = C.teal, o = {}) {
  const out = [pts[0]], bend = o.bend ?? r * 1.8;
  for (let i = 1; i < pts.length - 1; i++) {
    const p = pts[i], a = pts[i - 1], b = pts[i + 1];
    const la = Math.hypot(a[0] - p[0], a[1] - p[1], a[2] - p[2]), lb = Math.hypot(b[0] - p[0], b[1] - p[1], b[2] - p[2]);
    const ka = Math.min(bend, la / 2) / la, kb = Math.min(bend, lb / 2) / lb;
    const A = p.map((v, j) => v + (a[j] - v) * ka), B = p.map((v, j) => v + (b[j] - v) * kb);
    for (let s = 0; s <= 4; s++) { const t = s / 4, u = 1 - t; out.push(p.map((v, j) => u * u * A[j] + 2 * u * t * v + t * t * B[j])); }
  }
  out.push(pts[pts.length - 1]);
  paint(K, col, o.wear ?? 0.3);
  K.tube(out, r, seg(o.n ?? 10, 6), { cap: o.cap });
  if (o.flange !== false) {
    steel(K, C.iron, 0.4);
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i], b = pts[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
      if (l < bend * 2.6) continue;
      const m = Math.max(1, Math.floor(l / 3.2));
      for (let j = 0; j < m; j++) {
        const t = (j + 0.5) / m, at = (s) => a.map((v, q) => v + (b[q] - v) * (t + s / l));
        K.rod(at(-0.07), at(0.07), r * 1.28, r * 1.28, seg(10, 6), { b: 0, bottom: true });
      }
    }
  }
}

/** Valve handwheel facing +Z. */
export function valve(K, x, y, z, r = 0.3, col = C.red) {
  steel(K, C.iron); K.rod([x, y, z - 0.4], [x, y, z], 0.06, 0.06, 6, { b: 0 });
  paint(K, col); K.torus(x, y, z, r, r * 0.14, seg(14, 8), 5);
  for (let i = 0; i < 3; i++) K.rbox(x, y, z, r * 2, r * 0.14, r * 0.1, 0, 0, (i * PI) / 3, { b: 0 });
  disc(K, x, y, z - 0.04, r * 0.25, 0.1, 8);
}

export function gauge(K, x, y, z, r = 0.16) {
  steel(K, C.brass, -0.5); disc(K, x, y, z, r * 1.18, 0.06, 12);
  plain(K, 0xf0e6cc); disc(K, x, y, z + 0.05, r * 0.92, 0.02, 12);
  plain(K, C.red); K.rbox(x, y, z + 0.08, r * 0.14, r * 1.3, 0.01, 0, 0, K.rnd(-1.2, 1.2), { b: 0 });
}

/** I-beam between two points. */
export function girder(K, a, b, s = 0.4, col = C.iron) {
  steel(K, col, 0.6);
  K.beam(a, b, s * 0.25, s, { b: 0 });
  const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], l = Math.hypot(dx, dy, dz);
  let ux = 0, uy = 1, uz = 0;
  if (Math.abs(dy / l) > 0.95) { uy = 0; uz = 1; }
  // perpendicular "up" of the beam
  const d = (ux * dx + uy * dy + uz * dz) / (l * l); ux -= dx * d; uy -= dy * d; uz -= dz * d;
  const ul = Math.hypot(ux, uy, uz) / (s * 0.5); ux /= ul; uy /= ul; uz /= ul;
  for (const k of [-1, 1]) K.beam([a[0] + ux * k, a[1] + uy * k, a[2] + uz * k], [b[0] + ux * k, b[1] + uy * k, b[2] + uz * k], s * 0.8, s * 0.16, { b: 0 });
}

/** Lattice transmission tower. Arms run along local X. Returns world attach points. */
export function pylon(K, x, y, z, h, ry = 0, o = {}) {
  K.push(x, y, z, ry, o.tilt || 0, o.lean || 0);
  const w0 = o.w ?? h * 0.13, w1 = w0 * 0.28, levels = Math.round(h / 2.6), top = h * 0.86;
  const W = (t) => w0 + (w1 - w0) * Math.pow(Math.min(1, t / 0.62), 0.8);
  const P = (i, t) => { const w = W(t); return [(i === 0 || i === 3 ? -1 : 1) * w, t * top, (i < 2 ? 1 : -1) * w]; };
  conc(K, C.concreteDark);
  for (let i = 0; i < 4; i++) { const p = P(i, 0); K.box(p[0], -1.8, p[2], 0.9, 4.4, 0.9, { b: 0.05 }); }
  if (o.caisson) K.box(0, -2.5, 0, w0 * 2 + 2, 5, w0 * 2 + 2, { b: 0.1 });
  steel(K, o.col ?? 0xa4aab4, 0.2);
  const th = Math.max(0.12, h * 0.011);
  for (let l = 0; l < levels; l++) {
    const t0 = l / levels, t1 = (l + 1) / levels;
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4;
      strut(K, P(i, t0), P(i, t1), th * 1.5);
      strut(K, P(i, t1), P(j, t1), th * 0.8);
      strut(K, P(i, t0), P(j, t1), th * 0.7);
      if (l % 2 || l < 3) strut(K, P(j, t0), P(i, t1), th * 0.7);
    }
  }
  for (let i = 0; i < 4; i++) strut(K, P(i, 1), [0, h, 0], th);
  const out = [];
  const arms = o.arms ?? [[0.72, h * 0.24], [0.93, h * 0.18]];
  arms.forEach(([t, len], ai) => {
    for (const s of [-1, 1]) {
      const yy = t * top, w = W(t), broken = o.broken === ai * 2 + (s > 0 ? 1 : 0);
      const tip = broken ? [s * len * 0.8, yy - len * 0.55, 0.4] : [s * len, yy, 0];
      steel(K, o.col ?? 0xa4aab4, 0.2);
      for (const k of [-1, 1]) { strut(K, [s * w, yy, k * w], tip, th); strut(K, [s * w, yy + len * 0.35, k * w], tip, th * 0.8); }
      strut(K, [s * (w + len) / 2, yy + (tip[1] - yy) / 2, 0], [s * (w + len) / 2, yy + (tip[1] - yy) / 2 + len * 0.18, 0], th * 0.7);
      const e = hanger(K, tip[0], tip[1], tip[2], h * 0.07, Math.max(0.16, h * 0.011));
      out.push(K.world(...e).toArray());
    }
  });
  out.peak = K.world(0, h, 0).toArray();
  K.pop();
  return out;
}

// ---------------- overgrowth ----------------
const greens = (K, t) => K.vary(mix(C.leafDark, C.leafLight, Math.max(0, Math.min(1, t))), 0.1, 0.06);

/** Two-sided blade of grass or leaf. */
function blade(K, x, y, z, a, len, wid, lean, col, sway = 0.08) {
  const cx = Math.cos(a), cz = Math.sin(a);
  K.c = col;
  for (const s of [1, -1]) {
    const nx = cx * 0.5 * s, nz = cz * 0.5 * s;
    K.sway = 0;
    const i0 = K.v(x - cz * wid, y, z + cx * wid, nx, 1, nz, 0, 0, 0.55), i1 = K.v(x + cz * wid, y, z - cx * wid, nx, 1, nz, 0, 0, 0.55);
    const mx = x + cx * lean * 0.35, mz = z + cz * lean * 0.35, my = y + len * 0.6;
    K.sway = sway * 0.5;
    const i2 = K.v(mx - cz * wid * 0.7, my, mz + cx * wid * 0.7, nx, 1, nz, 0, 0, 0.95), i3 = K.v(mx + cz * wid * 0.7, my, mz - cx * wid * 0.7, nx, 1, nz, 0, 0, 0.95);
    K.sway = sway;
    const i4 = K.v(x + cx * lean, y + len, z + cz * lean, nx, 1, nz, 0, 0, 1.2);
    if (s > 0) { K.tri(i0, i1, i3); K.tri(i0, i3, i2); K.tri(i2, i3, i4); } else { K.tri(i0, i3, i1); K.tri(i0, i2, i3); K.tri(i2, i4, i3); }
  }
  K.sway = 0;
}

/** Clump of weeds. */
export function weeds(K, x, y, z, s = 1, n = 7, bloom = false) {
  K.mat(C.leaf, 'plain', PX.leaf); K.phase = K.R();
  const m = Math.max(3, Math.round(n * 0.8 * Math.max(0.6, Q))), dry = K.R() < 0.2;
  for (let i = 0; i < m; i++) {
    const a = (i / m) * TAU + K.R(), r = K.R() * 0.18 * s;
    const col = dry ? K.vary(mix(0x8a7a40, 0xc8b060, K.R()), 0.1) : greens(K, K.rnd(0.25, 0.85));
    blade(K, x + Math.cos(a) * r, y - 0.03, z + Math.sin(a) * r, a, K.rnd(0.35, 0.75) * s, 0.05 * s + 0.015, K.rnd(0.15, 0.4) * s, col, 0.07 * s);
  }
  if (bloom) for (let i = 0; i < 3; i++) {
    const a = K.R() * TAU, fx = x + Math.cos(a) * 0.2 * s, fz = z + Math.sin(a) * 0.2 * s, fy = y + K.rnd(0.4, 0.65) * s;
    K.mat(K.pick([0xffd23a, 0xfff4e0, 0xffb030, 0xc8a0ff]), 'plain', PX.leaf); K.sway = 0.06;
    const r = 0.09 * s + 0.03, c = K.v(fx, fy - 0.02, fz, 0, 1, 0, 0, 0, 0.8), ids = [];
    for (let j = 0; j < 10; j++) { const q = j % 2 ? r * 0.5 : r, b = (j / 10) * TAU; ids.push(K.v(fx + Math.cos(b) * q, fy + 0.02, fz + Math.sin(b) * q, 0, 1, 0, 0, 0, 1.1)); }
    for (let j = 0; j < 10; j++) K.otri(c, ids[j], ids[(j + 1) % 10]);
    K.sway = 0;
  }
  K.phase = 0;
}

/** Leafy mass with a ragged silhouette. */
export function clump(K, x, y, z, rx, ry = rx * 0.8, rz = rx, tone = 0.45, o = {}) {
  K.mat(greens(K, tone), 'leaf', PX.leaf); K.phase = K.R();
  const c0 = K.c, sw = o.sway ?? 0.04;
  K.sway = sw * 0.5;
  K.c = mul(c0, 0.8);
  const big = Math.max(rx, ry, rz);
  K.ball(x, y, z, rx * 0.88, ry * 0.88, rz * 0.88, big > 1 ? 9 : 7, big > 1 ? 6 : 4, { ao: 0.5, wob: 0.12, top: 0.15 });
  K.layer = 0; K.sway = sw;
  const n = Math.round((o.n ?? Math.min(28, 7 + big * 15)) * Math.max(0.5, Q)), sz = Math.min(0.5, Math.max(0.16, big * 0.38));
  for (let i = 0; i < n; i++) {
    const e = Math.asin(1 - (1.45 * (i + 0.5)) / n), a = i * 2.4 + K.R() * 0.8;
    const dx = Math.cos(a) * Math.cos(e), dy = Math.sin(e), dz = Math.sin(a) * Math.cos(e);
    const px = x + dx * rx * 0.9, py = y + dy * ry * 0.9, pz = z + dz * rz * 0.9;
    const tx = -Math.sin(a), tz = Math.cos(a);
    let ux = dx * Math.sin(e) + dx * 0.3, uy = -Math.cos(e) + 0.1, uz = dz * Math.sin(e) + dz * 0.3;
    const l = Math.hypot(ux, uy, uz); ux /= l; uy /= l; uz /= l;
    const s = sz * K.rnd(0.8, 1.3), k = 0.75 + 0.4 * (dy * 0.5 + 0.5);
    K.c = K.vary(mix(c0, C.leafLight, Math.max(0, dy) * 0.4), 0.1);
    const V = (u, v, o2, kk) => K.v(px + (tx * u + ux * v + dx * o2) * s, py + (uy * v + dy * o2) * s, pz + (tz * u + uz * v + dz * o2) * s, dx + tx * u * 0.5, dy + 0.4, dz + tz * u * 0.5, 0, 0, kk);
    const A = V(0, -0.7, -0.1, k * 0.75), B = V(0.7, 0.1, 0.15, k), T = V(0, 1, 0.35, k * 1.12), D = V(-0.7, 0.1, 0.15, k), M = V(0, 0.1, 0.4, k);
    K.otri(A, B, M); K.otri(B, T, M); K.otri(T, D, M); K.otri(D, A, M);
  }
  K.sway = 0; K.phase = 0;
}

export function shrub(K, x, y, z, r = 0.8, tone = 0.4) {
  clump(K, x, y + r * 0.55, z, r * 0.8, r * 0.7, r * 0.8, tone + 0.15);
  for (let i = 0; i < 3; i++) { const a = i * 2.1 + K.R(); clump(K, x + Math.cos(a) * r * 0.6, y + r * 0.35, z + Math.sin(a) * r * 0.6, r * 0.55, r * 0.48, r * 0.55, tone); }
}

/** One ivy leaf lying on a wall in the XY plane. */
function ivyLeaf(K, x, y, z, s, col, k = 1) {
  const a = K.rnd(-0.7, 0.7), c = Math.cos(a), n = Math.sin(a);
  K.c = col;
  const V = (u, v, o, kk) => K.v(x + (u * c - v * n) * s, y + (u * n + v * c) * s, z + o * s, u * 0.6, 0.45 + v * 0.3, 1, 0, 0, kk * k);
  const A = V(0, 0.6, 0, 0.8), B = V(0.75, 0.15, 0.2, 1), T = V(0, -0.9, 0.35, 1.12), D = V(-0.75, 0.15, 0.2, 1), M = V(0, 0, 0.4, 1.02);
  K.otri(A, B, M); K.otri(B, T, M); K.otri(T, D, M); K.otri(D, A, M);
}

/** Ivy climbing a wall (local XY plane, facing +Z). */
export function ivy(K, x, y, h, w = 2, z = 0.05, o = {}) {
  const s = o.s ?? 0.32, dens = (o.d ?? 9) * 0.8 * Math.max(0.5, Q), n = Math.round(h * w * dens * 0.6);
  const ph = K.R() * 9, autumn = o.autumn ?? 0;
  // backing mass so the patch reads from afar
  K.mat(mix(C.leafDark, C.leaf, 0.3), 'leaf', PX.leaf); K.phase = 0;
  const width = (t) => w * (o.hang ? 0.25 + 0.75 * t : 1 - t * 0.75) * (0.75 + 0.3 * Math.sin(t * 7 + ph));
  const mid = (t) => x + Math.sin(t * 4 + ph) * w * 0.2;
  K.grid(4, Math.max(3, Math.round(h / 0.8)), (u, v) => { const ww = width(v) * 0.3 * (0.6 + 0.4 * Math.sin(v * 23 + ph)); return [mid(v) + (u - 0.5) * 2 * ww, y + v * h * (u === 0.5 ? 1 : 0.94), z + 0.02 + (1 - Math.abs(u - 0.5) * 2) * 0.08, 0.7 + v * 0.3]; }, { su: w, sv: h });
  K.layer = 0; K.phase = K.R(); K.sway = 0.015;
  for (let i = 0; i < n; i++) {
    const t = K.R(), u = K.rnd(-1, 1), ww = width(t) * 0.6;
    let col = greens(K, 0.15 + t * 0.5 + K.R() * 0.35);
    if (autumn && K.R() < autumn) col = K.vary(K.pick([0xc8502e, 0xe08a30, 0xd8b040]), 0.1);
    ivyLeaf(K, mid(t) + u * ww, y + t * h, z + 0.06 + (1 - Math.abs(u)) * 0.12 + K.R() * 0.06, s * K.rnd(0.75, 1.3) * (1.25 - 0.4 * Q * 0.5), col);
  }
  K.sway = 0; K.phase = 0;
}

/** Hanging vine. */
export function vine(K, x, y, z, len, s = 0.22) {
  const ph = K.R() * 6, at = (t) => [x + Math.sin(t * 5 + ph) * 0.15, y - t * len, z + Math.sin(t * 3 + ph) * 0.1];
  K.mat(C.leafDark, 'plain', PX.leaf); K.phase = K.R();
  K.swayFn = (a, b) => ((y - b) / len) * 0.12;
  K.tube([0, 0.25, 0.5, 0.75, 1].map(at), 0.025, 3);
  const n = Math.round((len / (s * 0.9)) * Math.max(0.5, Q));
  for (let i = 0; i < n; i++) {
    const t = i / n, p = at(t), a = i * 2.4, cx = Math.cos(a), cz = Math.sin(a), l = s * (1.3 - t * 0.6) * 1.4;
    K.c = greens(K, K.rnd(0.2, 0.8));
    for (const sg of [1, -1]) {
      const A = K.v(p[0], p[1], p[2], cx * 0.5, 0.8, cz * 0.5, 0, 0, 0.8), B = K.v(p[0] + cx * l * 0.5 - cz * l * 0.4, p[1] - l * 0.2, p[2] + cz * l * 0.5 + cx * l * 0.4, cx * 0.5, 0.8, cz * 0.5);
      const D = K.v(p[0] + cx * l * 0.5 + cz * l * 0.4, p[1] - l * 0.2, p[2] + cz * l * 0.5 - cx * l * 0.4, cx * 0.5, 0.8, cz * 0.5), T = K.v(p[0] + cx * l, p[1] - l * 0.7, p[2] + cz * l, cx * 0.5, 0.8, cz * 0.5, 0, 0, 1.15);
      if (sg > 0) { K.tri(A, B, T); K.tri(A, T, D); } else { K.tri(A, T, B); K.tri(A, D, T); }
    }
  }
  K.swayFn = null; K.phase = 0;
}

/** Scrappy young tree growing out of the ruins. */
export function sapling(K, x, y, z, h = 4, tone = 0.5) {
  K.mat(0x6e5444, 'wood'); K.phase = 0;
  const lx = K.rnd(-0.6, 0.6), lz = K.rnd(-0.6, 0.6), top = [x + lx, y + h * 0.75, z + lz];
  K.tube(curve([[x, y - 0.3, z], [x - lx * 0.3, y + h * 0.35, z], top], 6), (t) => h * 0.045 * (1 - t * 0.6), 6);
  const tips = [top];
  for (let i = 0; i < 3; i++) {
    const a = i * 2.1 + K.R(), e = [top[0] + Math.cos(a) * h * 0.25, y + h * K.rnd(0.6, 0.8), top[2] + Math.sin(a) * h * 0.25];
    K.rod([x + lx * 0.3, y + h * 0.45, z + lz * 0.3], e, h * 0.022, h * 0.012, 5, { b: 0 }); tips.push(e);
  }
  tips.forEach((p, i) => { const r = h * (i ? 0.2 : 0.26); clump(K, p[0], p[1] + r * 0.3, p[2], r, r * 0.75, r, tone + (i ? 0 : 0.2), { sway: 0.08 }); });
}

/** Heap of broken concrete and brick. */
export function rubble(K, x, y, z, r = 1.2, n = 8, col = C.concrete) {
  conc(K, mul(col, 0.8)); K.phase = 0.15;
  K.ball(x, y - r * 0.1, z, r, r * 0.4, r * 0.85, 8, 4, { wob: 0.15, ao: 0.4 });
  K.phase = 0.1;
  const m = cnt(n);
  for (let i = 0; i < m; i++) {
    const a = K.R() * TAU, d = Math.sqrt(K.R()) * r * 1.15, s = r * K.rnd(0.15, 0.38);
    if (i % 3 === 2) K.mat(K.vary(C.brick, 0.15), 'plain', PX.concrete); else conc(K, K.vary(col, 0.12));
    K.rbox(x + Math.cos(a) * d, y + Math.max(0, (1 - d / r)) * r * 0.3 + s * 0.15, z + Math.sin(a) * d * 0.85, s * 1.3, s * 0.7, s, K.rnd(-0.5, 0.5), K.R() * 3, K.rnd(-0.5, 0.5), { b: s > 0.3 ? 0.04 : 0 });
  }
}

/** Bent rebar sticking out of broken concrete. */
export function rebar(K, x, y, z, n = 3, len = 0.8) {
  steel(K, 0x7a4a34, 1);
  for (let i = 0; i < n; i++) {
    const ox = K.rnd(-0.3, 0.3), oz = K.rnd(-0.15, 0.15), l = len * K.rnd(0.6, 1.2);
    K.tube([[x + ox, y - 0.1, z + oz], [x + ox, y + l * 0.6, z + oz], [x + ox + K.rnd(-0.3, 0.3), y + l, z + oz + K.rnd(-0.3, 0.3)]], 0.025, 3);
  }
}

export function drum(K, x, y, z, col = C.blue, lying = false, ry = 0) {
  K.push(x, y + (lying ? 0.32 : 0), z, ry, 0, lying ? HP : 0);
  const o = lying ? -0.48 : 0;
  paint(K, K.vary(col, 0.1), K.rnd(0.2, 1));
  K.lathe(0, o, 0, [[0, 0], [0.31, 0, 0.7], [0.31, 0.3], [0.335, 0.32], [0.31, 0.35], [0.31, 0.62], [0.335, 0.64], [0.31, 0.67], [0.31, 0.96], [0.28, 0.96], [0.28, 0.92, 0.8], [0, 0.92, 0.8]], seg(12, 8));
  K.mat(C.ochre, 'plain', PX.hazard); K.phase = 0.5; K.cyl(0, o + 0.4, 0, 0.318, 0.318, 0.16, seg(12, 8), { top: false });
  K.pop(); K.phase = 0;
}

/** Wooden cable spool. */
export function spool(K, x, y, z, r = 0.8, ry = 0, lying = false) {
  K.push(x, y + (lying ? 0 : r), z, ry, lying ? 0 : HP, 0);
  const o = lying ? 0 : -r * 0.5, w = r;
  K.mat(K.vary(C.wood, 0.1), 'planks'); K.phase = 0;
  for (const e of [0, w - 0.1]) K.cyl(0, o + e, 0, r, r, 0.1, seg(16, 10), { b: 0.02, bottom: true });
  plain(K, C.dark, PX.gloss);
  const pr = []; for (let i = 0; i <= 8; i++) pr.push([r * (i % 2 ? 0.68 : 0.62), 0.1 + (i / 8) * (w - 0.2), i % 2 ? 1.2 : 0.7]);
  K.lathe(0, o, 0, pr, seg(12, 8));
  steel(K, C.iron); K.cyl(0, o - 0.02, 0, r * 0.18, r * 0.18, w + 0.04, 8, { b: 0, bottom: true });
  K.pop();
}

/** Yard lamp on a post; the head reaches toward +Z. Returns the bulb position in world space. */
export function lampPost(K, x, y, z, ry, h = 5, o = {}) {
  K.push(x, y, z, ry, o.tilt || 0, 0);
  conc(K, C.concreteDark); K.box(0, 0, 0, 0.6, 1.2, 0.6, { b: 0.05 });
  paint(K, C.tealDark, 0.5);
  K.cyl(0, 0.5, 0, 0.13, 0.08, h - 0.5, 8, { b: 0 });
  K.tube(curve([[0, h - 0.3, 0], [0, h + 0.25, 0.2], [0, h + 0.35, 0.8], [0, h + 0.25, 1.3]], 6), 0.06, 5);
  K.lathe(0, h - 0.05, 1.3, [[0.42, 0], [0.36, 0.1], [0.12, 0.3], [0, 0.32]], 10);
  plain(K, 0xd8d0c0); K.lathe(0, h - 0.05, 1.3, [[0, 0.2], [0.4, 0.01]], 10);
  const ph = o.ph ?? K.R();
  if (o.dead) plain(K, 0x8a8a90, PX.gloss); else glow(K, o.col ?? 0xffd890, PX.flicker, ph);
  K.ball(0, h - 0.05, 1.3, 0.17, 0.15, 0.17, 8, 6);
  K.phase = 0;
  const p = K.world(0, h - 0.15, 1.3).toArray();
  K.pop();
  return o.dead ? null : { p, ph, col: o.col ?? 0xffd890 };
}
