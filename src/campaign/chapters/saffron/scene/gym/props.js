import { fbm } from '../../../../../core.js';
import { C, S, seg, count, curve, mix, mul, PI, TAU } from './core.js';

// Reusable pieces of Saffron Gym's architecture.

/** Faceted inverted mountain under a platform. */
export function underside(K, x, y, z, r, depth, col = C.rock, o = {}) {
  const n = o.n || seg(Math.round(14 + r * 2), 10), rows = o.rows || 7, sd = K.R() * 50;
  const grid = [];
  for (let j = 0; j <= rows; j++) {
    const t = j / rows, row = [];
    const prof = Math.pow(1 - t, 0.85) * (1 + 0.12 * Math.sin(t * PI));
    for (let i = 0; i < n; i++) {
      const a = ((i + (j % 2) * 0.5) / n) * TAU, ca = Math.cos(a), sa = Math.sin(a);
      const nz = fbm(ca * 1.6 + sd + t * 2, sa * 1.6 + sd, 3) - 0.5;
      const w = j === 0 ? 1 : 1 + nz * 0.7 + (K.R() - 0.5) * 0.12;
      const rr = j === rows ? 0 : r * prof * w;
      row.push([x + ca * rr, y - depth * t - (j && j < rows ? (K.R() - 0.3) * depth * 0.08 : 0), z + sa * rr]);
    }
    grid.push(row);
  }
  K.rock(col);
  for (let j = 0; j < rows; j++) for (let i = 0; i < n; i++) {
    const a = grid[j][i], b = grid[j][(i + 1) % n], c = grid[j + 1][i], d = grid[j + 1][(i + 1) % n];
    const ctr = [x, a[1] + 2, z], k = (1 - (j / rows) * 0.35) * (0.82 + K.R() * 0.3);
    K.c = K.vary(mix(col, C.rockD, j / rows), 0.08);
    if (j % 2) { K.facet(a, b, d, ctr, k); if (j < rows - 1) K.facet(a, d, c, ctr, k * 0.94); }
    else { K.facet(a, b, c, ctr, k); if (j < rows - 1) K.facet(b, d, c, ctr, k * 0.94); }
  }
  // hanging spurs
  const spurs = o.spurs ?? Math.round(r * 0.9);
  for (let i = 0; i < spurs; i++) {
    const a = K.R() * TAU, t = 0.15 + K.R() * 0.5, rr = r * Math.pow(1 - t, 0.85) * 0.85, len = depth * (0.25 + K.R() * 0.35);
    K.c = K.vary(col, 0.1);
    K.spindle(x + Math.cos(a) * rr, y - depth * t, z + Math.sin(a) * rr, len * 0.32, len * 0.3, len, 5);
  }
}

/** Fluted column with gilded base and capital. */
export function column(K, x, y, z, h, r = 0.35, col = C.pearl, o = {}) {
  const n = seg(16, 8);
  K.push(x, y, z);
  K.marble(mul(col, 0.8)); K.box(0, 0.15, 0, r * 2.9, 0.3, r * 2.9, { b: 0.05 });
  K.gold(); K.lathe(0, 0.3, 0, [[r * 1.35, 0], [r * 1.35, 0.1], [r * 1.15, 0.18], [r * 1.2, 0.26], [r, 0.36]], n);
  K.marble(col);
  const top = h - 0.5;
  if (o.broken) {
    K.cyl(0, 0.6, 0, r, r * 0.92, top - 0.6, n, { k0: 0.8 });
    K.lump(0, top, 0, r * 0.95, r * 0.6, r * 0.95, 7, 3);
  } else {
    K.lathe(0, 0.6, 0, [[r, 0, 0.78], [r * 0.98, (top - 0.6) * 0.3, 1], [r * 0.84, top - 0.6, 0.95]], n);
    const fl = seg(8, 6);
    K.gold(); for (let i = 0; i < fl; i++) { const a = (i / fl) * TAU; K.rod([Math.cos(a) * r * 0.99, 0.75, Math.sin(a) * r * 0.99], [Math.cos(a) * r * 0.84, top - 0.1, Math.sin(a) * r * 0.84], r * 0.06, r * 0.05, 4, { top: false }); }
    if (o.glow) { K.rune(o.glow, 1.5); K.cyl(0, h * 0.5, 0, r * 1.02, r * 1.0, 0.12, n, { top: false }); }
    K.gold(); K.lathe(0, top, 0, [[r * 0.84, -0.05], [r * 1.05, 0], [r * 1.0, 0.1], [r * 1.4, 0.35], [r * 1.4, 0.42], [0, 0.42]], n);
    K.marble(mul(col, 0.85)); K.box(0, h - 0.02, 0, r * 3, 0.18, r * 3, { b: 0.04 });
  }
  K.pop();
}

/** Brazier on a stand; returns the height of the flame. */
export function brazier(K, x, y, z, s, col, stone = C.lilac) {
  K.push(x, y, z, 0, 0, 0, s);
  const n = seg(14, 8);
  K.marble(stone); K.lathe(0, 0, 0, [[0.42, 0, 0.7], [0.42, 0.12], [0.3, 0.2], [0.16, 0.35], [0.13, 0.9], [0.2, 1.0]], n);
  K.gold(); K.ring(0, 0.55, 0, 0.16, 0.04, n, 5);
  K.lathe(0, 0.95, 0, [[0.15, 0], [0.35, 0.08], [0.52, 0.25], [0.56, 0.32], [0.48, 0.32], [0.3, 0.2]], n);
  K.glow(col, 1.8); K.lathe(0, 1.18, 0, [[0.4, 0], [0.3, 0.12], [0, 0.16]], n);
  K.glow(col, 2.0); K.lathe(0, 1.25, 0, [[0.22, 0], [0.26, 0.15], [0.16, 0.4], [0.05, 0.65], [0, 0.85]], 8);
  for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU; K.push(Math.cos(a) * 0.2, 1.25, Math.sin(a) * 0.2, -a, 0, -0.3); K.lathe(0, 0, 0, [[0.1, 0], [0.1, 0.1], [0, 0.45]], 6); K.pop(); }
  K.pop();
  return y + 1.6 * s;
}

/** Tapered obelisk with a glowing rune strip. Stands on y. */
export function obelisk(K, x, y, z, h, w, col, glow, ry = 0) {
  K.push(x, y, z, ry);
  K.stone(mul(col, 0.75)); K.box(0, w * 0.2, 0, w * 1.4, w * 0.4, w * 1.4, { b: 0.05 });
  K.stone(col); K.push(0, 0, 0, PI / 4); K.lathe(0, w * 0.4, 0, [[w * 0.7, 0, 0.75], [w * 0.48, h * 0.8]], 4, { crease: 2 });
  K.gold(); K.lathe(0, w * 0.4 + h * 0.8, 0, [[w * 0.52, 0], [w * 0.52, 0.08], [0, h * 0.2]], 4, { crease: 2 }); K.pop();
  for (let i = 0; i < 4; i++) {
    K.push(0, w * 0.4, 0, (i * PI) / 2);
    const z0 = w * 0.495, z1 = w * 0.34, L = h * 0.8, at = (t) => z0 + (z1 - z0) * t + 0.012;
    K.rune(glow, 1.6);
    K.face([[-w * 0.06, L * 0.12, at(0.12)], [w * 0.06, L * 0.12, at(0.12)], [w * 0.04, L * 0.88, at(0.88)], [-w * 0.04, L * 0.88, at(0.88)]], [0, 0.1, 1]);
    for (const t of [0.3, 0.55, 0.75]) { const d = w * 0.16, yy = L * t; K.face([[0, yy - d * 1.3, at(t - d / L) + 0.01], [d, yy, at(t) + 0.01], [0, yy + d * 1.3, at(t + d / L) + 0.01], [-d, yy, at(t) + 0.01]], [0, 0.1, 1]); }
    K.pop();
  }
  K.pop();
}

/** Floating monolith centred on the current origin: a slender split spire bound in gold, its core bared in the gap. */
export function monolith(K, h, w, col, glow, o = {}) {
  const n = o.sides || 6, r = w * 0.62, gap = h * 0.07, flat = { crease: 2 };
  const sq = n === 4 ? (o.d ?? 0.6) : 1;
  K.push(0, 0, 0, n === 4 ? PI / 4 : 0, 0, 0, [1, 1, sq]);
  const R = n === 4 ? w * 0.68 : r;
  // lower and upper halves
  K.stone(col);
  K.lathe(0, 0, 0, [[0, -h * 0.55, 0.55], [R * 0.55, -h * 0.36, 0.75], [R, -h * 0.12, 0.95], [R * 0.92, -gap], [0, -gap, 0.6]], n, flat);
  K.lathe(0, 0, 0, [[0, gap, 0.6], [R * 0.92, gap], [R, h * 0.12, 0.9], [R * 0.78, h * 0.36, 1], [0, h * 0.52]], n, flat);
  K.gold();
  for (const s of [-1, 1]) K.lathe(0, s * gap, 0, [[R * 0.9, -h * 0.012], [R * 1.06, -h * 0.006], [R * 1.06, h * 0.006], [R * 0.9, h * 0.012]], n, flat);
  K.lathe(0, h * 0.35, 0, [[R * 0.8, -h * 0.01], [R * 0.88, 0], [R * 0.78, h * 0.01]], n, flat);
  K.lathe(0, h * 0.44, 0, [[R * 0.42, 0], [0, h * 0.1]], n, flat);
  K.glow(glow, 2.0); K.spindle(0, 0, 0, R * 0.55, gap * 1.3, gap * 1.3, n);
  K.pop();
  // inlaid runes on the faces
  const ap = Math.cos(PI / n);
  K.rune(glow, 1.6);
  for (let i = 0; i < n; i++) {
    if (n === 4 && i % 2) continue;
    const a = ((i + 0.5) / n) * TAU + (n === 4 ? PI / 4 : 0), ry = PI / 2 - a;
    K.push(0, 0, 0, ry);
    const k = n === 4 ? sq : 1, e = 0.02 * w + 0.01;
    const up = (t) => (R - (R * 0.22 * (t - 0.12)) / 0.24) * ap * k + e, dn = (t) => (R - (R * 0.45 * (-t - 0.12)) / 0.24) * ap * k + e;
    const ww = w * 0.05;
    K.face([[-ww, h * 0.13, up(0.13)], [ww, h * 0.13, up(0.13)], [ww * 0.5, h * 0.32, up(0.32)], [-ww * 0.5, h * 0.32, up(0.32)]], [0, 0.1, 1]);
    K.face([[-ww, -h * 0.13, dn(-0.13)], [ww, -h * 0.13, dn(-0.13)], [0, -h * 0.3, dn(-0.3)]], [0, -0.2, 1]);
    const d = w * 0.15, t = 0.21;
    K.face([[0, h * t - d * 1.5, up(t - (d * 1.5) / h) + e], [d, h * t, up(t) + e], [0, h * t + d * 1.5, up(t + (d * 1.5) / h) + e], [-d, h * t, up(t) + e]], [0, 0.1, 1]);
    K.pop();
  }
  if (o.gem) K.gem([0, h * 0.66, 0], [0, 1, 0], h * 0.18, w * 0.2, glow, true);
}

/** Crescent in XY, opening toward +X. */
export function crescent(K, r, thick = 0.42, depth = 0.3, span = 4.3) {
  const n = seg(28, 14), pts = [];
  for (let i = 0; i <= n; i++) { const a = PI - span / 2 + (i / n) * span; pts.push([Math.cos(a) * r, Math.sin(a) * r, 0]); }
  K.loft(pts, (t) => { const k = Math.pow(Math.sin(t * PI), 0.8); return [Math.max(0.01, r * thick * 0.5 * k), Math.max(0.01, r * depth * 0.6 * k)]; }, seg(12, 8), { up: [0, 0, 1], ao: 0.1 });
}

/** Low gilded balustrade along an arc (radians, standard atan2(z, x)). */
export function rail(K, x, z, r, a0, a1, h = 0.7, col = C.lilac) {
  const len = Math.abs(a1 - a0) * r, n = Math.max(2, Math.round(len / 0.55));
  const P = (t, y) => { const a = a0 + (a1 - a0) * t; return [x + Math.cos(a) * r, y, z + Math.sin(a) * r]; };
  const path = (y) => Array.from({ length: n + 1 }, (_, i) => P(i / n, y));
  K.marble(col); K.sweep(path(0.08), [[-0.16, -0.08], [0.16, -0.08], [0.14, 0.08], [-0.14, 0.08]]);
  K.gold(); K.sweep(path(h), [[-0.13, -0.05], [0.13, -0.05], [0.15, 0.03], [0.08, 0.08], [-0.08, 0.08], [-0.15, 0.03]]);
  K.marble(col);
  for (let i = 1; i < n; i++) { const [px, , pz] = P(i / n, 0); K.lathe(px, 0.15, pz, [[0.08, 0], [0.06, 0.08], [0.1, h * 0.35], [0.05, h * 0.65], [0.08, h - 0.2]], 6); }
  for (const t of [0, 1]) { const [px, , pz] = P(t, 0); K.marble(mul(col, 0.85)); K.box(px, h / 2 + 0.05, pz, 0.36, h + 0.1, 0.36, { b: 0.04 }); K.gold(); K.ball(px, h + 0.24, pz, 0.15, 0.15, 0.15, 8, 6); }
}

/** Hanging banner in XY, top at y. */
export function banner(K, x, y, z, w, h, col, ry = 0) {
  K.push(x, y, z, ry);
  K.gold(); K.rod([-w * 0.62, 0, 0], [w * 0.62, 0, 0], 0.05, 0.05, 6);
  for (const s of [-1, 1]) K.ball(s * w * 0.64, 0, 0, 0.09, 0.09, 0.09, 6, 4);
  K.cloth(col); K.phase = K.R();
  K.swayFn = (px, py) => (-py / h) * 0.12;
  const shape = (u, v) => [(u - 0.5) * w, -v * h * (0.82 + 0.36 * Math.abs(u - 0.5)), Math.sin(u * 9) * 0.03];
  K.grid(8, 8, (u, v) => { const p = shape(u, v); return [p[0], p[1], p[2], 0.75 + 0.25 * (1 - v) + Math.sin(u * 9) * 0.08]; }, { two: true, col: (u, v) => (u < 0.13 || u > 0.87 || v > 0.87 ? C.gold : col) });
  K.gold();
  for (const s of [1, -1]) { K.push(0, -h * 0.4, s * 0.06); K.torus(0, 0, 0, w * 0.24, w * 0.04, 16, 4); K.ball(0, 0, 0, w * 0.1, w * 0.1, 0.03, 8, 4); K.pop(); }
  K.swayFn = null; K.phase = 0;
  K.pop();
}

/** Puffy cloud with a flattened base. */
export function cloud(K, x, y, z, s, col = 0xf0d8ff, n = 7) {
  K.cloud(col);
  const m = count(n, 4);
  K.ball(x, y, z, s * 1.3, s * 0.32, s * 0.6, seg(14, 8), 6, { ao: 0 });
  for (let i = 0; i < m; i++) {
    const t = i / (m - 1) - 0.5, k = 1 - Math.abs(t) * 1.4, r = s * (0.28 + k * 0.42) * (0.8 + K.R() * 0.4);
    K.ball(x + t * s * 2.3, y + r * 0.45, z + (K.R() - 0.5) * s * 0.5, r * 1.1, r * 0.9, r, seg(12, 8), seg(8, 6), { ao: 0 });
  }
}

/** Small floating islet. */
export function islet(K, x, y, z, r, col = C.lilac) {
  K.marble(col); K.lathe(x, y - 0.3, z, [[r * 0.95, 0], [r, 0.1], [r, 0.25], [r * 0.95, 0.3], [0, 0.3]], seg(20, 10));
  K.gold(); K.ring(x, y - 0.08, z, r, 0.07, seg(20, 10), 5);
  underside(K, x, y - 0.3, z, r * 0.95, r * 1.8, C.rock, { n: 9, rows: 4, spurs: 1 });
}

/** Lotus of crystal petals. */
export function lotus(K, x, y, z, s, col, core) {
  K.push(x, y, z, K.R() * 6, 0, 0, s);
  for (const [n, len, tilt, off] of [[8, 1, 0.35, 0], [6, 0.75, 0.9, 0.4]]) for (let i = 0; i < n; i++) {
    K.push(0, 0, 0, (i / n) * TAU + off, 0, tilt);
    K.m(col, S.cloud);
    K.loft(curve([[0.1, 0, 0], [len * 0.5, 0.05, 0], [len, 0.25, 0]], 5), (t) => [Math.max(0.01, Math.sin(t * PI) * 0.28), Math.max(0.01, Math.sin(t * PI) * 0.06)], 6);
    K.pop();
  }
  K.glow(core, 2.2); K.ball(0, 0.25, 0, 0.22, 0.22, 0.22, 8, 6);
  K.pop();
}
