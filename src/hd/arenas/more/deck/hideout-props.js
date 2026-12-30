import { QUALITY } from '../../../shared.js';
import { Kit, S, PAT, FIN, paint, matte, chrome, glow, fin, mul, seg, hoop, disc, sag, card, emblemCard, TAU, HP } from './kit.js';

// Equipment of Team Rocket's underground base.

export const C = {
  black: 0x23252f, dark: 0x363a4c, mid: 0x565c74, steel: 0x848ca4, light: 0xb4bccc, concrete: 0x6e6c80,
  red: 0xd8202e, redDeep: 0x8e1626, glow: 0xff2a30, amber: 0xffa020, haz: 0xf0b020, cool: 0xbcd8ff, cyan: 0x40d0ff, green: 0x50ff90, wood: 0xb08050,
};
const lo = QUALITY.low;

/** Steel cargo crate, unit-ish, for instancing. */
export function crateModel(w = 1.6, h = 1.4, d = 1.4, body = 0xffffff) {
  const K = new Kit(2);
  paint(K, body); K.box(0, h / 2, 0, w - 0.08, h - 0.08, d - 0.08, { b: 0.04, ao: 0.3 });
  paint(K, 0x8a8e9c);
  const e = 0.14;
  for (const a of [-1, 1]) for (const b of [-1, 1]) {
    K.box(a * (w / 2 - e / 2), h / 2, b * (d / 2 - e / 2), e, h, e, { b: lo ? 0 : 0.02 });
    K.box(0, h / 2 + a * (h / 2 - e / 2), b * (d / 2 - e / 2), w - e, e, e * 0.98, { b: 0 });
    K.box(a * (w / 2 - e / 2), h / 2 + b * (h / 2 - e / 2), 0, e * 0.98, e * 0.98, d - e, { b: 0 });
  }
  for (let i = 0; i < 4; i++) {
    K.push(0, h / 2, 0, i * HP);
    const z = (i % 2 ? w : d) / 2 - 0.04, fw = i % 2 ? d : w;
    matte(K, 0x30323e); K.box(0, 0, z + 0.005, fw * 0.62, h * 0.62, 0.02, { b: 0 });
    emblemCard(K, 0, 0, z + 0.02, h * 0.52, 0xff3040);
    K.pop();
  }
  return K;
}

export function woodCrateModel(s = 1.3) {
  const K = new Kit(3), h = s / 2, e = 0.16, o = h - e / 2;
  S(K, C.wood, 'planks'); K.box(0, h, 0, s - 0.06, s - 0.06, s - 0.06, { b: 0, grain: 0 });
  S(K, mul(C.wood, 0.75), 'wood');
  for (const a of [-1, 1]) for (const b of [-1, 1]) {
    K.box(a * o, h, b * o, e, s, e, { b: 0 }); K.box(0, h + a * o, b * o, s - e, e, e * 0.98, { b: 0 }); K.box(a * o, h + b * o, 0, e * 0.98, e * 0.98, s - e, { b: 0 });
  }
  for (let i = 0; i < 4; i++) { K.push(0, h, 0, i * HP); emblemCard(K, 0, 0, h - 0.02, s * 0.55, 0xc8202a); K.pop(); }
  return K;
}

export function drumModel() {
  const K = new Kit(4), n = seg(14, 8);
  paint(K, 0xffffff); K.lathe(0, 0, 0, [[0.42, 0, 0.7], [0.42, 1.25], [0.38, 1.25], [0.38, 1.2, 0.8], [0, 1.2, 0.8]], n);
  paint(K, 0x707480); for (const y of [0.02, 0.4, 0.82, 1.2]) K.cyl(0, y, 0, 0.445, 0.445, 0.06, n, { top: false });
  S(K, C.haz, PAT.hazard); K.cyl(0, 0.52, 0, 0.428, 0.428, 0.22, n, { top: false });
  return K;
}

/** Shipping container along X. */
export function container(K, x, y, z, ry, col, L = 7, H = 3, D = 3) {
  K.push(x, y, z, ry);
  S(K, col, PAT.rib); K.box(0, H / 2, 0, L - 0.1, H - 0.1, D - 0.1, { b: 0, ao: 0.35 });
  paint(K, mul(col, 0.6));
  for (const a of [-1, 1]) for (const b of [-1, 1]) {
    K.box(a * L / 2, H / 2, b * D / 2, 0.22, H, 0.22, { b: 0 });
    K.box(0, H / 2 + a * (H / 2 - 0.1), b * D / 2, L, 0.2, 0.2, { b: 0 });
    K.box(a * L / 2, H / 2 + b * (H / 2 - 0.1), 0, 0.2, 0.2, D, { b: 0 });
  }
  for (const sd of [0, Math.PI]) {
    K.push(0, H / 2, 0, sd);
    matte(K, C.black); K.box(-L * 0.18, 0, D / 2 - 0.02, 2.3, 2.3, 0.06, { b: 0 });
    emblemCard(K, -L * 0.18, 0, D / 2 + 0.03, 1.9, 0xe8283a);
    matte(K, 0xd8dce4); for (let i = 0; i < 3; i++) K.box(L * 0.22, 0.6 - i * 0.35, D / 2 - 0.03, 1.8 - i * 0.4, 0.14, 0.04, { b: 0 });
    K.pop();
  }
  chrome(K, C.steel); for (const o of [-0.9, -0.4, 0.4, 0.9]) K.rod([L / 2 + 0.02, 0.2, o], [L / 2 + 0.02, H - 0.2, o], 0.05, 0.05, 4, { top: false });
  K.pop();
}

/** Rotating warning beacon standing at (x,y,z). */
export function beacon(X, K, x, y, z, s = 1, col = C.glow, len = 9) {
  const ph = X.R();
  paint(K, C.black); K.cyl(x, y, z, 0.42 * s, 0.36 * s, 0.3 * s, 10);
  fin(K, col, FIN.beacon, 1, ph); K.lathe(x, y + 0.3 * s, z, [[0.3 * s, 0], [0.3 * s, 0.35 * s], [0.22 * s, 0.52 * s], [0, 0.58 * s]], 12); K.phase = 0;
  paint(K, C.black); for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU + 0.78; K.rod([x + Math.cos(a) * 0.34 * s, y + 0.3 * s, z + Math.sin(a) * 0.34 * s], [x + Math.cos(a) * 0.3 * s, y + 0.75 * s, z + Math.sin(a) * 0.3 * s], 0.025 * s, 0.025 * s, 3, { top: false }); }
  K.cyl(x, y + 0.86 * s, z, 0.12 * s, 0.08 * s, 0.08 * s, 6);
  const p = K.world(x, y + 0.55 * s, z).toArray();
  X.fx.halo(p, 2.2 * s, col, 0.55, { mode: 3, ph, push: 0.6 });
  if (len) X.fx.sweep(p, len * s, 1.5 * s, col, 0.32, ph, 0.12);
  X.light(p, col, 7 * s, 0.7);
}

/** Caged wall lamp facing +Z. */
export function wallLamp(X, K, x, y, z, col = C.amber, mode = 1, s = 1) {
  const ph = X.R();
  paint(K, C.black); K.box(x, y, z + 0.08, 0.7 * s, 0.9 * s, 0.16, { b: 0.03 });
  fin(K, col, mode === 1 ? FIN.pulse : mode === 2 ? FIN.blink : 3, 1, ph); K.ball(x, y, z + 0.25, 0.24 * s, 0.32 * s, 0.22 * s, 10, 6); K.phase = 0;
  paint(K, C.black); hoop(K, x, y, z + 0.25, 0.27 * s, 0.025, 10, 3); K.box(x, y, z + 0.47, 0.04, 0.7 * s, 0.04, { b: 0 });
  const p = K.world(x, y, z + 0.4).toArray();
  X.fx.halo(p, 1.8 * s, col, 0.45, { mode, ph, push: 0.5 });
  X.light(p, col, 6 * s, 0.6);
}

/** Pipe run with flanges. */
export function pipe(K, pts, r, col = C.steel, flanges = true) {
  paint(K, col); K.tube(pts, r, seg(10, 6));
  if (!flanges) return;
  paint(K, mul(col, 0.65));
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i], b = pts[i + 1], d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], L = Math.hypot(...d), n = Math.floor(L / 4);
    for (let k = 0; k <= n; k++) {
      const t = (k + 0.5) / (n + 1), c = a.map((v, j) => v + d[j] * t), o = d.map((v) => (v / L) * 0.1);
      K.rod(c.map((v, j) => v - o[j]), c.map((v, j) => v + o[j]), r * 1.3, r * 1.3, seg(10, 6), { bottom: true, b: 0 });
    }
  }
}

export function valve(K, x, y, z, r = 0.4) {
  paint(K, C.red); K.torus(x, y, z, r, r * 0.12, 14, 5);
  for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI; K.rod([x - Math.cos(a) * r, y - Math.sin(a) * r, z], [x + Math.cos(a) * r, y + Math.sin(a) * r, z], r * 0.07, r * 0.07, 4, { top: false }); }
  chrome(K); K.rod([x, y, z], [x, y, z - 0.5], r * 0.15, r * 0.15, 6);
}

/** Safety rail along [x,z] points. */
export function guardRail(K, pts, y, col = C.haz, h = 1.1) {
  paint(K, col);
  K.tube(pts.map(([x, z]) => [x, y + h, z]), 0.05, 5); K.tube(pts.map(([x, z]) => [x, y + h * 0.5, z]), 0.035, 4);
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, az] = pts[i], [bx, bz] = pts[i + 1], n = Math.max(1, Math.round(Math.hypot(bx - ax, bz - az) / 2));
    for (let k = 0; k <= n; k++) { if (k === n && i < pts.length - 2) continue; const t = k / n; K.cyl(ax + (bx - ax) * t, y, az + (bz - az) * t, 0.05, 0.05, h, 5, { top: false }); }
  }
}

/** Lattice truss between two points. */
export function truss(K, a, b, d = 1.2, col = C.mid) {
  const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], L = Math.hypot(dx, dy, dz), n = Math.max(2, Math.round(L / (d * 1.3)));
  const P = (t, o) => [a[0] + dx * t, a[1] + dy * t + o, a[2] + dz * t];
  paint(K, col);
  K.beam(P(0, d / 2), P(1, d / 2), 0.3, 0.25, { b: 0 }); K.beam(P(0, -d / 2), P(1, -d / 2), 0.3, 0.25, { b: 0 });
  for (let i = 0; i < n; i++) K.beam(P(i / n, i % 2 ? d / 2 : -d / 2), P((i + 1) / n, i % 2 ? -d / 2 : d / 2), 0.14, 0.14, { b: 0 });
}

/** I-beam column. */
export function column(K, x, z, h, w = 1.2, col = C.mid) {
  paint(K, col);
  K.box(x, h / 2, z, w * 0.3, h, w, { b: 0 });
  for (const s of [-1, 1]) K.box(x, h / 2, z + s * w / 2, w, h, 0.2, { b: 0.03, ao: 0.3 });
  S(K, C.haz, PAT.hazard); K.box(x, 0.9, z, w + 0.3, 1.8, w + 0.5, { b: 0.04 });
  paint(K, C.dark); K.box(x, 0.15, z, w + 0.7, 0.3, w + 0.9, { b: 0.04 }); K.box(x, 1.9, z, w + 0.4, 0.2, w + 0.6, { b: 0.03 });
}

/** Containment tank glowing from within. */
export function tank(X, K, x, y, z, r = 1.3, h = 4.5, col = 0x40e0c0) {
  const n = seg(20, 12);
  paint(K, C.dark); K.lathe(x, y, z, [[r * 1.25, 0, 0.7], [r * 1.25, 0.5], [r * 1.05, 0.8], [0, 0.8]], n);
  K.lathe(x, y + h, z, [[0, 0], [r * 1.05, 0], [r * 1.2, 0.2], [r * 1.2, 0.6], [r * 0.7, 1.0], [r * 0.3, 1.1], [0, 1.1]], n);
  paint(K, C.red); K.cyl(x, y + 0.2, z, r * 1.27, r * 1.27, 0.16, n, { top: false }); K.cyl(x, y + h + 0.32, z, r * 1.22, r * 1.22, 0.16, n, { top: false });
  fin(K, col, FIN.tank, 0.42, X.R()); K.cyl(x, y + 0.8, z, r, r, h - 0.8, n, { top: false }); K.phase = 0;
  chrome(K, C.steel); for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU + 0.78; K.rod([x + Math.cos(a) * r * 1.08, y + 0.7, z + Math.sin(a) * r * 1.08], [x + Math.cos(a) * r * 1.08, y + h, z + Math.sin(a) * r * 1.08], 0.08, 0.08, 5, { top: false }); }
  const p = K.world(x, y + h * 0.55, z).toArray();
  X.fx.halo(p, r * 3, col, 0.14, { push: r * 1.2 });
  X.light(p, col, 8, 0.7);
}

/** Control console facing +Z. */
export function consoleDesk(X, K, x, y, z, ry = 0, w = 3, col = C.cyan) {
  K.push(x, y, z, ry);
  // side profile drawn in (depth, height); turning it maps profile x onto -z
  paint(K, C.dark); K.push(0, 0, 0, HP); K.extrude([[0.5, 0], [-0.5, 0], [-0.6, 0.95], [-0.1, 1.25], [0.5, 1.25]], -w / 2, w / 2, { b: 0.04 }); K.pop();
  paint(K, C.red); K.box(0, 0.5, 0.56, w * 0.9, 0.1, 0.04, { b: 0 });
  K.push(0, 1.12, 0.37, 0, -1.03);
  S(K, 0x404458, PAT.leds); card(K, 0, 0, 0.01, w * 0.85, 0.45);
  K.pop();
  const n = Math.max(1, Math.round(w / 1.4));
  for (let i = 0; i < n; i++) {
    const sx = (i - (n - 1) / 2) * (w / n), sw = w / n - 0.15;
    paint(K, C.black); K.box(sx, 1.85, -0.25, sw, 0.95, 0.14, { b: 0.03 }); K.box(sx, 1.35, -0.3, 0.15, 0.3, 0.1, { b: 0 });
    S(K, col, PAT.screen); K.phase = X.R(); card(K, sx, 1.85, -0.17, sw - 0.12, 0.82, false); K.phase = 0;
  }
  X.light(K.world(0, 1.8, 1.2).toArray(), col, 5, 0.5);
  K.pop();
}

/** Wall of monitors. */
export function screenWall(X, K, x, y, z, cols, rows, sw = 2.2, sh = 1.4, col = C.cyan) {
  paint(K, C.black); K.box(x, y, z, cols * sw + 0.4, rows * sh + 0.4, 0.4, { b: 0.06 });
  for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
    S(K, X.R() < 0.25 ? C.glow : col, PAT.screen); K.phase = X.R();
    card(K, x + (i - (cols - 1) / 2) * sw, y + (j - (rows - 1) / 2) * sh, z + 0.22, sw - 0.14, sh - 0.14, false);
  }
  K.phase = 0;
  X.light(K.world(x, y, z + 2.5).toArray(), col, 9, 0.7);
}

export function rack(K, x, y, z, ry = 0) {
  K.push(x, y, z, ry);
  paint(K, C.black); K.box(0, 1.4, 0, 1.2, 2.8, 1.0, { b: 0.04 });
  S(K, 0x3a3e50, PAT.leds); card(K, 0, 1.45, 0.51, 1.0, 2.4);
  K.pop();
}

/** Vent housing in the wall; the rotor is a separate spinning part. */
export function ventHousing(X, K, x, y, z, r, col = 0xff7040) {
  const n = seg(28, 16);
  fin(K, col, FIN.soft, 0.55); disc(K, x, y, z, r, 0.05, n, 0);
  paint(K, C.mid); K.push(x, y, z, 0, HP); K.lathe(0, 0, 0, [[r * 1.25, 0, 0.7], [r * 1.25, 0.6], [r * 1.15, 0.8], [r * 1.02, 0.8], [r, 0.05, 0.5]], n); K.pop();
  paint(K, C.black); for (let i = -2; i <= 2; i++) { const o = (i / 2.6) * r, l = Math.sqrt(r * r - o * o); K.box(x, y + o, z + 0.75, l * 2, 0.07, 0.07, { b: 0 }); }
  K.box(x, y, z + 0.78, 0.1, r * 2, 0.08, { b: 0 });
  const e = K.M.elements;
  X.fans.push({ p: K.world(x, y, z + 0.4).toArray(), ry: Math.atan2(e[8], e[10]), r });
  X.light(K.world(x, y, z + 3).toArray(), col, r * 4, 0.6);
}

export function fanModel() {
  const K = new Kit(6);
  paint(K, C.dark); disc(K, 0, 0, -0.1, 0.22, 0.25, 10);
  for (let i = 0; i < 6; i++) { K.push(0, 0, 0, 0, 0, (i / 6) * TAU); K.rbox(0.58, 0, 0, 0.78, 0.36, 0.04, 0.5, 0, 0, { b: 0 }); K.pop(); }
  return K;
}

/** Hanging industrial lamp; returns nothing, registers a beam. */
export function hangLamp(X, K, x, y, z, top, col = 0xfff0d8, reach = 5, k = 0.12) {
  matte(K, C.black); K.rod([x, y + 0.5, z], [x, top, z], 0.04, 0.04, 4, { top: false });
  paint(K, C.mid); K.lathe(x, y, z, [[1.0, 0], [0.9, 0.15], [0.35, 0.6], [0.2, 0.8], [0, 0.8]], 14);
  glow(K, col, 1.2); K.lathe(x, y + 0.02, z, [[0, 0], [0.9, 0]], 14);
  const p = K.world(x, y, z).toArray();
  X.fx.halo(p, 2.6, col, 0.35, { push: 1 });
  X.fx.beam(p, [p[0], 0, p[2]], 0.9, reach, col, k);
  X.light([p[0], 1.5, p[2]], col, reach * 1.8, 0.8);
}

/** Floodlight on a stand aimed along +Z. */
export function floodlight(X, K, x, y, z, ry, h = 4, col = 0xd8e8ff, dist = 10) {
  K.push(x, y, z, ry);
  paint(K, C.dark);
  for (let i = 0; i < 3; i++) { const a = i * 2.094 + 0.5; K.rod([0, 1.4, 0], [Math.cos(a) * 1.0, 0, Math.sin(a) * 1.0], 0.05, 0.05, 4); }
  chrome(K, C.steel); K.cyl(0, 1.2, 0, 0.07, 0.06, h - 1.2, 6);
  K.box(0, h, 0, 1.8, 0.1, 0.12, { b: 0 });
  for (const s of [-0.5, 0.5]) {
    K.push(s, h + 0.35, 0, 0, 0.35);
    paint(K, C.haz); K.box(0, 0, 0, 0.8, 0.6, 0.35, { b: 0.05 });
    glow(K, col, 1.3); K.box(0, 0, 0.18, 0.66, 0.46, 0.03, { b: 0 });
    K.pop();
  }
  const p = K.world(0, h + 0.3, 0.3).toArray(), t = K.world(0, 0, dist).toArray();
  X.fx.halo(p, 2.4, col, 0.4, { push: 0.8 });
  X.fx.beam(p, t, 0.6, 3.2, col, 0.1);
  X.light(K.world(0, 1, dist * 0.7).toArray(), col, 7, 0.7);
  K.pop();
}

/** Pallet racking filled with crates. */
export function shelving(X, K, x, z, ry, bays = 3, levels = 3) {
  K.push(x, 0, z, ry);
  const bw = 3.4, lh = 2.3, W = bays * bw, D = 1.8;
  paint(K, 0x3a5a9a);
  for (let i = 0; i <= bays; i++) for (const s of [-1, 1]) K.box(-W / 2 + i * bw, (levels * lh) / 2, s * D / 2, 0.16, levels * lh, 0.16, { b: 0 });
  for (let l = 0; l < levels; l++) {
    const y = 0.15 + l * lh;
    paint(K, 0xe07a20); for (const s of [-1, 1]) K.box(0, y, s * D / 2, W, 0.2, 0.12, { b: 0 });
    for (let i = 0; i < bays; i++) for (const o of [-0.82, 0.82]) if (X.R() < 0.82) X.crate(K, -W / 2 + (i + 0.5) * bw + o, y + 0.1, 0, (X.R() - 0.5) * 0.1, 0.95);
  }
  K.pop();
}

export function cable(K, a, b, drop, col = C.black, r = 0.05) { paint(K, col); K.tube(sag(a, b, drop, 10), r, 4); }

/** Forklift facing +Z. */
export function forklift(K, x, z, ry) {
  K.push(x, 0, z, ry);
  paint(K, C.haz); K.box(0, 0.85, -0.2, 1.5, 0.9, 2.2, { b: 0.12, ao: 0.3 });
  paint(K, C.dark); K.box(0, 1.0, -1.2, 1.55, 1.1, 0.6, { b: 0.15 });
  matte(K, C.black); for (const a of [-0.75, 0.75]) for (const b of [-0.9, 0.6]) K.rod([a - 0.15, 0.42, b], [a + 0.15, 0.42, b], 0.42, 0.42, 12, { bottom: true });
  K.box(0, 1.5, -0.4, 0.6, 0.5, 0.5, { b: 0.05 });
  paint(K, C.dark);
  for (const a of [-0.65, 0.65]) { K.rod([a, 1.3, 0.6], [a, 2.7, 0.4], 0.05, 0.05, 4); K.rod([a, 1.3, -0.9], [a, 2.7, -0.9], 0.05, 0.05, 4); K.box(a * 0.8, 1.6, 1.05, 0.14, 3.0, 0.16, { b: 0 }); }
  K.box(0, 2.72, -0.25, 1.4, 0.08, 1.4, { b: 0 });
  chrome(K, C.steel); for (const a of [-0.4, 0.4]) K.box(a, 0.5, 1.8, 0.16, 0.08, 1.5, { b: 0 });
  K.box(0, 0.8, 1.15, 1.2, 0.7, 0.08, { b: 0 });
  K.pop();
}

/** Stack of captured Poké Balls in an open cage. */
export function ballCage(X, K, x, z, ry) {
  K.push(x, 0, z, ry);
  const w = 2.6, h = 1.8, d = 1.8;
  paint(K, C.dark); K.box(0, 0.15, 0, w, 0.3, d, { b: 0.04 });
  chrome(K, C.steel);
  for (let i = 0; i <= 8; i++) for (const s of [-1, 1]) K.box(-w / 2 + (i * w) / 8, h / 2 + 0.2, s * d / 2, 0.04, h, 0.04, { b: 0 });
  for (let i = 1; i < 6; i++) for (const s of [-1, 1]) K.box(s * w / 2, h / 2 + 0.2, -d / 2 + (i * d) / 6, 0.04, h, 0.04, { b: 0 });
  paint(K, C.red); for (const s of [-1, 1]) { K.box(0, h + 0.2, s * d / 2, w + 0.1, 0.12, 0.12, { b: 0 }); K.box(s * w / 2, h + 0.2, 0, 0.12, 0.12, d, { b: 0 }); }
  const n = lo ? 10 : 18;
  for (let i = 0; i < n; i++) {
    const l = i < n * 0.65 ? 0 : 1, r = 0.24;
    K.push((X.R() - 0.5) * (w - 0.7 - l * 0.6), 0.3 + r + l * 0.36, (X.R() - 0.5) * (d - 0.6 - l * 0.4), X.R() * 6, (X.R() - 0.5) * 1.2);
    paint(K, 0xe83030); K.lathe(0, 0, 0, [[r, 0.02], [r * 0.86, r * 0.5], [r * 0.5, r * 0.86], [0, r]], 10);
    paint(K, 0xf0f0f0); K.lathe(0, 0, 0, [[0, -r], [r * 0.5, -r * 0.86], [r * 0.86, -r * 0.5], [r, -0.02]], 10);
    matte(K, 0x202020); K.cyl(0, -0.025, 0, r * 1.01, r * 1.01, 0.05, 10, { top: false });
    paint(K, 0xffffff); K.ball(0, 0, r, 0.06, 0.06, 0.04, 6, 4);
    K.pop();
  }
  K.pop();
}
