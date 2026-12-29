import { FX, mul, mix, curve } from '../../../town/kit.js';
import { PAL, stoneWall, tuft, bush } from '../../../town/parts.js';
import { QUALITY } from '../../../shared.js';

// Pewter's masonry vocabulary: cool gray granite, pale limestone trim, bronze and ochre.

export const ST = {
  cols: [0xb4b0aa, 0xa6a4a2, 0xbfb8ae, 0x9e9ea2, 0xb0aaa0],
  base: 0xaaa6a2, dark: 0x6c6a70, trim: 0xd8d0c2, carve: 0xc9c2b6, carveDark: 0x8e8a88,
  bronze: 0x6a5a48, gold: 0xd9a548, slate: 0x5d6676, slate2: 0x74809a, ochre: 0xc8782e, red: 0xb8452e,
};
export const AUTUMN_FLOWERS = [0xffb52e, 0xff7a2e, 0xfff0d0];
export const MUMS = [0xe8503a, 0xffc23a, 0xff9a3a];
const HP = Math.PI / 2;

/** Faceted prism/lathe with crisp vertical edges. */
export function prism(K, x, y, z, prof, seg = 8, a0 = 0.3927) {
  for (let j = 0; j < seg; j++) {
    const t0 = a0 + (j / seg) * 6.2832, t1 = a0 + ((j + 1) / seg) * 6.2832, tm = (t0 + t1) / 2;
    let len = 0;
    for (let i = 0; i < prof.length - 1; i++) {
      const [r0, y0, k0 = 1] = prof[i], [r1, y1, k1 = 1] = prof[i + 1], dr = r1 - r0, dy = y1 - y0, l = Math.hypot(dr, dy) || 1;
      const n = [Math.cos(tm) * dy / l, -dr / l, Math.sin(tm) * dy / l], w = Math.max(r0, r1) * 0.8, u = j * w;
      const V = (t, r, yy, uu, vv, k) => K.v(x + Math.cos(t) * r, y + yy, z + Math.sin(t) * r, n[0], n[1], n[2], uu, vv, k);
      const a = V(t0, r0, y0, u, len, k0), b = V(t1, r0, y0, u + w, len, k0), c = V(t1, r1, y1, u + w, len + l, k1), d = V(t0, r1, y1, u, len + l, k1);
      if (r1 < 1e-5) K.otri(a, b, c); else K.quad(a, b, c, d);
      len += l;
    }
  }
}

/** Coursed masonry block standing on y0, centered at (x,z). */
export function pier(K, x, y0, z, w, h, d, o = {}) {
  K.mat(ST.dark, 'stone'); K.box(x, y0 + h / 2, z, w - 0.08, h, d - 0.08, { b: 0, skip: 'yY' });
  for (let i = 0; i < 4; i++) {
    const hw = (i % 2 ? d : w) / 2, off = (i % 2 ? w : d) / 2;
    K.push(x, 0, z, i * HP); K.push(0, 0, off - 0.05);
    stoneWall(K, -hw, hw, y0, y0 + h, { row: o.row || 0.4, cols: o.cols || ST.cols, mortar: false, d: o.d || 0.09 });
    K.pop(); K.pop();
  }
}
export function slab(K, x, y, z, w, h, d, col = ST.trim, b = 0.05) { K.mat(K.vary(col, 0.04), 'stone'); K.box(x, y, z, w, h, d, { b }); }

/** Square pillar with plinth and capital. Returns top height. */
export function pillar(K, x, z, w, h, y0 = 0) {
  slab(K, x, y0 + 0.05, z, w + 0.24, 0.7, w + 0.24, ST.base, 0.06);
  pier(K, x, y0 + 0.4, z, w, h - 0.6, w, { row: 0.36 });
  slab(K, x, y0 + h - 0.12, z, w + 0.26, 0.22, w + 0.26);
  return y0 + h;
}

export function shrub(K, x, y, z, r, o = {}) {
  const col = o.col ?? K.pick([0xd9822a, 0xc9542a, 0xe0a82e, 0x6f9a3a]);
  bush(K, x, y, z, r, { col, n: o.n ?? 3, ...o });
}

/** Climbing autumn ivy up a face. */
export function ivy(K, x, y, z, h, spread = 0.5, n = 10, nz = 1) {
  for (let i = 0; i < n; i++) {
    const t = i / n, px = x + Math.sin(t * 7 + x) * spread * (1 - t * 0.5) + K.rnd(-0.15, 0.15), py = y + t * h, r = 0.32 * (1 - t * 0.55);
    K.mat(K.vary(mix(0xc8402a, 0xe8902a, K.R()), 0.1), 'leaf', FX.leaf);
    tuft(K, px, py, z, r * 1.2, r, r * 0.45 * Math.abs(nz), 8);
  }
}

/** Octagonal Boulder Badge emblem in the XY plane. */
export function emblem(K, x, y, z, r, col = ST.gold) {
  const oct = (rr) => Array.from({ length: 8 }, (_, i) => { const a = (i / 8) * 6.2832 + 0.3927; return [x + Math.cos(a) * rr, y + Math.sin(a) * rr]; });
  K.mat(col, 'plain', FX.gloss); K.extrude(oct(r), z - 0.05, z + 0.08 * r + 0.04, { b: 0.04 * r + 0.01, back: false, smooth: 0.99 });
  K.mat(ST.carve, 'stone'); K.extrude(oct(r * 0.72), z, z + 0.2 * r + 0.05, { b: 0.12 * r, back: false, smooth: 0.99 });
}

/** Low stone wall along a polyline in chunk space, skipping stretches that are not clear. */
export function wallRun(W, C, pts, o = {}) {
  const { K } = C, h = o.h ?? 0.8, th = o.th ?? 0.6, step = o.step ?? 2.2;
  const path = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const [x0, z0] = pts[i], [x1, z1] = pts[i + 1], n = Math.max(1, Math.round(Math.hypot(x1 - x0, z1 - z0) / step));
    for (let k = 0; k < n; k++) path.push([x0 + ((x1 - x0) * k) / n, z0 + ((z1 - z0) * k) / n]);
  }
  path.push(pts[pts.length - 1]);
  const good = (x, z) => o.force || (W.ok(x, z, 0.45) && W.ctx.free(x, z, 0.4));
  let open = false; const ends = [];
  for (let i = 0; i < path.length - 1; i++) {
    const [x0, z0] = path[i], [x1, z1] = path[i + 1], mx = (x0 + x1) / 2, mz = (z0 + z1) / 2;
    if (!(good(x0, z0) && good(x1, z1) && good(mx, mz))) { if (open) ends.push([x0, z0, 1]); open = false; continue; }
    if (!open) ends.push([x0, z0, 1]); else if (i % (o.every || 3) === 0) ends.push([x0, z0, 0]);
    open = true;
    const len = Math.hypot(x1 - x0, z1 - z0), a = Math.atan2(-(z1 - z0), x1 - x0), y = Math.min(C.gy(x0, z0), C.gy(x1, z1));
    K.push(mx, y, mz, a);
    K.mat(ST.dark, 'stone'); K.box(0, h / 2 - 0.4, 0, len + 0.05, h + 0.8, th - 0.08, { b: 0, skip: 'xXyY' });
    for (const s of o.oneSide ? [0] : [0, Math.PI]) {
      K.push(0, 0, 0, s); K.push(0, 0, th / 2 - 0.05);
      if (o.cheap) { K.mat(ST.base, 'masonry'); K.face([[-len / 2, -0.6, 0.02], [len / 2, -0.6, 0.02], [len / 2, h, 0.02], [-len / 2, h, 0.02]], [0, 0, 1], [0.6, 0.6, 1, 1]); }
      else stoneWall(K, -len / 2, len / 2, -0.2, h, { row: 0.34, cols: ST.cols, mortar: false, d: 0.1 });
      K.pop(); K.pop();
    }
    const m = Math.max(1, Math.round(len / 0.9));
    for (let j = 0; j < m; j++) { K.mat(K.vary(ST.trim, 0.06), 'stone'); K.rbox(-len / 2 + ((j + 0.5) * len) / m, h + 0.07, 0, len / m - 0.03, 0.18, th + 0.18, 0, K.rnd(-0.03, 0.03), 0, { b: o.cheap ? 0 : 0.05, skip: 'y' }); }
    K.pop();
    if (o.solid !== false) C.rect(mx, mz, len / 2 + 0.1, th / 2, a);
    C.mow(mx, mz, len / 2, th / 2, a, 0.3);
    W.ctx.take(mx, mz, 0.9);
    if (i === path.length - 2) ends.push([x1, z1, 1]);
  }
  for (const [x, z, end] of ends) {
    const y = C.gy(x, z), ph = h + (end ? 0.45 : 0.3);
    K.mat(ST.base, 'masonry'); K.box(x, y + ph / 2 - 0.3, z, 0.8, ph + 0.6, 0.8, { b: 0.05, ao: 0.3 });
    slab(K, x, y + ph + 0.08, z, 0.98, 0.18, 0.98);
    if (end && o.lamp) stoneLamp(K, x, y + ph + 0.17, z, 0.8);
    else { K.mat(ST.carve, 'stone'); K.ball(x, y + ph + 0.36, z, 0.22, 0.22, 0.22, 8, 6); }
  }
  return ends;
}

/** Small stone lantern head sitting on y. */
export function stoneLamp(K, x, y, z, s = 1) {
  K.push(x, y, z, 0, 0, 0, s);
  K.mat(ST.carve, 'stone'); K.box(0, 0.06, 0, 0.62, 0.12, 0.62, { b: 0.03 });
  for (const a of [-1, 1]) for (const b of [-1, 1]) K.box(a * 0.22, 0.36, b * 0.22, 0.1, 0.5, 0.1, { b: 0.02 });
  K.mat(PAL.glow, 'plain', FX.glow); K.box(0, 0.36, 0, 0.36, 0.46, 0.36, { b: 0 });
  K.mat(ST.slate, 'stone'); K.box(0, 0.64, 0, 0.7, 0.08, 0.7, { b: 0.02 });
  prism(K, 0, 0.68, 0, [[0.62, 0], [0.64, 0.06], [0.4, 0.16], [0.16, 0.36], [0, 0.42]], 4, 0.785);
  K.mat(ST.gold, 'plain', FX.gloss); K.ball(0, 1.14, 0, 0.08, 0.1, 0.08, 6, 4);
  K.pop();
}

export function stoneLantern(K, h = 1.5) {
  K.mat(ST.base, 'stone'); K.lathe(0, -0.3, 0, [[0.45, 0, 0.7], [0.42, 0.5], [0.3, 0.62], [0.2, 0.7]], 8, { crease: 0.5 });
  K.mat(ST.carve, 'stone'); K.lathe(0, 0.38, 0, [[0.2, 0, 0.8], [0.16, h * 0.5], [0.22, h * 0.52], [0.22, h * 0.58], [0.16, h * 0.6], [0.16, h - 0.5], [0.36, h - 0.4], [0.36, h - 0.36]], 8, { crease: 0.5 });
  stoneLamp(K, 0, h, 0, 1.15);
}

export function brazier(W, K, h = 1.3, s = 1) {
  K.push(0, 0, 0, 0, 0, 0, s);
  K.mat(ST.base, 'stone'); K.lathe(0, -0.3, 0, [[0.55, 0, 0.7], [0.55, 0.5], [0.48, 0.58], [0.36, 0.6]], 8, { crease: 0.5, a0: 0.39 });
  K.mat(ST.carve, 'stone'); K.lathe(0, 0.28, 0, [[0.34, 0, 0.8], [0.24, 0.25], [0.22, h - 0.6], [0.34, h - 0.45], [0.34, h - 0.35]], 8, { crease: 0.5, a0: 0.39 });
  bowl(W, K, 0, h - 0.1, 0, 0.5, s);
  K.pop();
}
export function bowl(W, K, x, y, z, r, s = 1) {
  K.mat(ST.bronze, 'plain', FX.gloss);
  K.lathe(x, y, z, [[0.3 * r, 0], [0.5 * r, 0.1 * r], [0.95 * r, 0.5 * r], [1.1 * r, 0.62 * r], [1.1 * r, 0.75 * r], [0.95 * r, 0.75 * r], [0.8 * r, 0.55 * r, 0.5]], 12, { crease: 0.6 });
  K.mat(ST.gold, 'plain', FX.gloss); K.lathe(x, y + 0.6 * r, z, [[1.12 * r, 0], [1.12 * r, 0.1 * r]], 12);
  K.mat(0xc8401a, 'stone', FX.glow); K.ball(x, y + 0.62 * r, z, 0.85 * r, 0.25 * r, 0.85 * r, 8, 4, { wob: 0.2 });
  W.fire(K, x, y + 0.65 * r, z, r * 2.1 * s);
}

export function stoneBench(K) {
  K.mat(ST.base, 'stone'); for (const s of [-0.75, 0.75]) K.box(s, 0.15, 0, 0.35, 0.6, 0.5, { b: 0.05, ao: 0.3 });
  slab(K, 0, 0.5, 0, 2.2, 0.16, 0.66);
}

/** Raised round planter. */
export function planter(K, r, h = 0.5, flowers = AUTUMN_FLOWERS, fill = true) {
  K.mat(ST.base, 'masonry'); K.lathe(0, -0.3, 0, [[r, 0, 0.7], [r, h + 0.3]], 16);
  const n = Math.round(r * 7);
  for (let i = 0; i < n; i++) { const a = (i / n) * 6.2832; K.mat(K.vary(ST.trim, 0.06), 'stone'); K.rbox(Math.cos(a) * r, h + 0.05, Math.sin(a) * r, (6.2832 * r) / n - 0.03, 0.16, 0.36, 0, -a + HP, 0, { b: 0.04, skip: 'y' }); }
  K.mat(PAL.soil, 'soil'); K.lathe(0, h, 0, [[r, 0], [0, 0.08]], 16);
  const m = Math.round(r * 4);
  for (let i = 0; i < m; i++) {
    const a = (i / m) * 6.2832, d = r * 0.68;
    bush(K, Math.cos(a) * d, h + 0.22, Math.sin(a) * d, 0.36, { n: 2, flowers, nf: QUALITY.low ? 3 : 6, fs: 0.11, col: i % 2 ? 0x5f9a3c : 0x7aa040 });
  }
  if (fill) shrub(K, 0, h + 0.45, 0, r * 0.55, { flowers, nf: 10, fs: 0.12 });
}

/** Hanging banner with a badge device. Top edge at the origin of the current W/K frame. */
export function banner(C, x, y, z, w, h, col = ST.red, ry = 0) {
  const { K, W } = C;
  K.push(x, y, z, ry); K.mat(ST.bronze, 'plain', FX.gloss); K.rod([-w / 2 - 0.15, 0.03, 0], [w / 2 + 0.15, 0.03, 0], 0.04, 0.04, 6, { bottom: true });
  K.mat(ST.gold, 'plain', FX.gloss); for (const s of [-1, 1]) K.ball(s * (w / 2 + 0.17), 0.03, 0, 0.08, 0.08, 0.08, 6, 4); K.pop();
  W.push(x, y, z, ry); W.phase = W.R();
  W.swayFn = (a, b) => Math.pow(Math.max(0, -b / h), 1.3) * 0.22;
  const zz = (u, v) => Math.sin(u * 8 + W.phase * 6) * 0.03 * (0.3 + v);
  const f = (u, v) => { const notch = v > 0.8 ? (1 - Math.abs(u - 0.5) * 2) * ((v - 0.8) / 0.2) * 0.14 : 0; return [(u - 0.5) * w, -(v - notch) * h, zz(u, v), 1 - 0.1 * Math.sin(u * 8)]; };
  W.mat(col, 'cloth', FX.cloth);
  W.cells(8, 10, f, (i, j) => (i === 0 || i === 7 || j === 9 ? 0xe8b048 : col), { n: () => [0, 0.3, 1] });
  W.mat(0xf4e2b8, 'cloth', FX.cloth);
  for (const sd of [1, -1]) {
    const cy = -h * 0.42, rr = w * 0.28, c = W.v(0, cy, zz(0.5, 0.42) + sd * 0.05, 0, 0.3, sd);
    const ids = Array.from({ length: 8 }, (_, i) => { const a = (i / 8) * 6.2832 + 0.39; return W.v(Math.cos(a) * rr, cy + Math.sin(a) * rr, zz(0.5, 0.42) + sd * 0.05, 0, 0.3, sd); });
    for (let i = 0; i < 8; i++) W.otri(c, ids[i], ids[(i + 1) % 8]);
  }
  W.swayFn = null; W.pop();
}

// ---------------- statues ----------------

function plinth(K, r, h = 1.2) {
  K.mat(ST.base, 'stone'); prism(K, 0, -0.4, 0, [[r * 1.25, 0, 0.7], [r * 1.25, 0.7], [r * 1.18, 0.78], [r * 1.05, 0.78]], 8, 0.3927);
  K.mat(ST.cols[1], 'masonry'); prism(K, 0, 0.38, 0, [[r, 0, 0.8], [r * 0.96, h - 0.6]], 8, 0.3927);
  K.mat(ST.trim, 'stone'); prism(K, 0, h - 0.25, 0, [[r * 0.95, 0], [r * 1.12, 0.08], [r * 1.12, 0.22], [r * 1.05, 0.28], [0, 0.28]], 8, 0.3927);
  emblem(K, 0, (h + 0.2) / 2, r * 0.9, Math.min(0.32, h * 0.25));
  return h + 0.03;
}
const carve = (K, k = 1) => K.mat(mul(ST.carve, k * K.rnd(0.96, 1.04)), 'stone');
const rockBall = (K, x, y, z, rx, ry, rz, k = 1) => { carve(K, k); K.ball(x, y, z, rx, ry, rz, 10, 7, { wob: 0.08, ao: 0.35 }); };

/** Coiled rock serpent rearing up. */
export function serpentStatue(K, s = 1) {
  const y = plinth(K, 1.7 * s, 1.2);
  K.push(0, y, 0, 0, 0, 0, s);
  const pts = curve([[-0.2, 0.2, 1.35], [1.0, 0.35, 0.9], [1.25, 0.5, -0.3], [0.4, 0.6, -1.15], [-0.8, 0.65, -0.8], [-1.1, 0.75, 0.2], [-0.5, 1.2, 0.3], [0.1, 1.9, -0.3], [0.25, 2.8, -0.5], [0.1, 3.6, -0.1], [0, 4.0, 0.4]], 13);
  pts.forEach((p, i) => { const t = i / 13, r = 0.2 + 0.48 * Math.sin(Math.min(1, t * 1.25) * 1.57); rockBall(K, p[0], p[1], p[2], r, r * 0.92, r, i % 2 ? 0.93 : 1.03); });
  K.push(0, 4.35, 0.75, 0, 0.12);
  carve(K, 1.05); K.ball(0, 0.1, 0, 0.72, 0.62, 0.85, 12, 8, { ao: 0.3 });
  K.box(0, -0.05, 0.65, 0.95, 0.6, 0.8, { b: 0.22 });
  carve(K, 0.92); K.rbox(0, -0.55, 0.5, 0.8, 0.3, 0.9, 0.25, 0, 0, { b: 0.12 });
  K.mat(0x4a4650, 'stone'); K.box(0, -0.4, 0.6, 0.7, 0.2, 0.7, { b: 0.05 });
  carve(K, 1.08); K.rod([0, 0.5, -0.1], [0, 1.5, -0.6], 0.3, 0.03, 7);
  for (const sd of [-1, 1]) { K.rbox(sd * 0.45, 0.32, 0.5, 0.45, 0.16, 0.5, 0, sd * 0.5, -sd * 0.35, { b: 0.06 }); }
  K.mat(0x4a4650, 'stone'); for (const sd of [-1, 1]) K.ball(sd * 0.52, 0.1, 0.55, 0.12, 0.12, 0.14, 8, 5);
  K.pop(); K.pop();
}

/** Round boulder guardian flexing. */
export function guardianStatue(K, s = 1) {
  const y = plinth(K, 1.0 * s, 1.3);
  K.push(0, y, 0, 0, 0, 0, s);
  rockBall(K, 0, 0.15, 0, 0.6, 0.3, 0.5, 0.9);
  rockBall(K, 0, 0.95, 0, 0.75, 0.68, 0.65, 1.04);
  carve(K, 1.1);
  for (const sd of [-1, 1]) {
    K.rbox(sd * 0.28, 1.2, 0.55, 0.42, 0.14, 0.2, 0, sd * 0.35, sd * 0.35, { b: 0.05 });
    carve(K, 0.98);
    K.tube(curve([[sd * 0.6, 0.9, 0], [sd * 1.05, 0.85, 0.05], [sd * 1.25, 1.1, 0.1], [sd * 1.25, 1.45, 0.15]], 6), (t) => 0.17 + Math.sin(t * 3) * 0.06, 8);
    K.ball(sd * 1.25, 1.6, 0.18, 0.27, 0.27, 0.27, 9, 6);
    carve(K, 1.1);
  }
  K.mat(0x4a4650, 'stone');
  for (const sd of [-1, 1]) K.ball(sd * 0.27, 1.04, 0.58, 0.1, 0.09, 0.06, 8, 5);
  K.tube(curve([[-0.28, 0.75, 0.58], [0, 0.68, 0.64], [0.28, 0.75, 0.58]], 6), 0.035, 5);
  K.pop();
}

/** Giant ammonite fossil held upright on a cradle. */
export function fossilStatue(K, s = 1) {
  const y = plinth(K, 1.5 * s, 1.1);
  K.push(0, y, 0, 0, 0, 0, s);
  rockBall(K, 0, 0.3, 0, 1.2, 0.5, 0.8, 0.88);
  rockBall(K, -0.8, 0.5, 0.1, 0.5, 0.55, 0.5, 0.92); rockBall(K, 0.85, 0.45, -0.1, 0.5, 0.5, 0.5, 0.92);
  K.push(0, 2.0, 0, 0, 0, -0.5);
  const pts = [], N = 60;
  for (let i = 0; i <= N; i++) { const t = i / N, a = t * 6.2832 * 2.6, r = 0.12 * Math.exp(t * 2.35); pts.push([Math.cos(a) * r, Math.sin(a) * r, 0]); }
  K.mat(0xdcc8a4, 'stone');
  K.tube(pts, (t) => (0.07 + 0.55 * Math.pow(t, 1.8)) * (1 + 0.07 * Math.sin(t * 150)), 10);
  const e = pts[N], d = pts[N - 1];
  K.mat(0x8a7660, 'stone'); K.rod(d, [e[0] + (e[0] - d[0]) * 0.3, e[1] + (e[1] - d[1]) * 0.3, 0], 0.5, 0.48, 10);
  K.pop(); K.pop();
}

/** Winged fossil guardian perched on a crag. */
export function wingStatue(K, s = 1) {
  const y = plinth(K, 1.5 * s, 1.1);
  K.push(0, y, 0, 0, 0, 0, s);
  rockBall(K, 0, 0.6, 0, 0.9, 0.9, 0.8, 0.88); rockBall(K, 0.1, 1.5, 0, 0.6, 0.7, 0.55, 0.92);
  K.push(0, 2.6, 0, 0, -0.25);
  carve(K, 1.02); K.ball(0, 0, 0, 0.5, 0.7, 0.5, 10, 8, { ao: 0.3 });
  K.tube(curve([[0, 0.4, 0.1], [0, 0.9, 0.3], [0, 1.2, 0.55]], 5), 0.22, 8);
  K.tube(curve([[0, -0.4, -0.2], [0.3, -1.0, -0.7], [0.9, -1.5, -0.6], [1.2, -1.6, 0.1]], 8), (t) => 0.25 * (1 - t) + 0.03, 7);
  K.rbox(1.2, -1.6, 0.25, 0.4, 0.08, 0.4, 0, 0.78, 0, { b: 0.02 });
  for (const sd of [-1, 1]) K.tube([[sd * 0.3, -0.4, 0], [sd * 0.4, -0.75, 0.25], [sd * 0.35, -0.95, 0.35]], 0.14, 6);
  K.push(0, 1.3, 0.7, 0, 0.3);
  carve(K, 1.06); K.ball(0, 0, 0, 0.34, 0.32, 0.45, 10, 7);
  K.rbox(0, 0.02, 0.55, 0.42, 0.22, 0.8, -0.15, 0, 0, { b: 0.09 });
  K.rbox(0, -0.32, 0.45, 0.36, 0.14, 0.7, 0.35, 0, 0, { b: 0.06 });
  for (const sd of [-1, 1]) K.rod([sd * 0.15, 0.15, -0.2], [sd * 0.3, 0.45, -0.8], 0.13, 0.02, 6);
  K.mat(0x4a4650, 'stone'); for (const sd of [-1, 1]) K.ball(sd * 0.28, 0.1, 0.2, 0.07, 0.07, 0.1, 6, 4);
  K.pop();
  for (const sd of [-1, 1]) {
    K.push(sd * 0.35, 0.3, -0.05, -sd * 0.35, 0, sd * 0.25);
    const P = (a, b) => [sd * a, b];
    carve(K, 1.05);
    K.tube([[0, 0, 0], [sd * 1.0, 0.9, 0], [sd * 2.0, 1.0, 0], [sd * 3.0, 0.3, 0]], (t) => 0.14 - t * 0.1, 6);
    K.rod([sd * 1.0, 0.9, 0], [sd * 1.2, -0.9, 0], 0.07, 0.03, 5); K.rod([sd * 1.0, 0.9, 0], [sd * 2.2, -0.5, 0], 0.07, 0.03, 5);
    K.rod([sd * 1.0, 0.9, 0], [sd * 1.1, 1.25, 0.1], 0.08, 0.02, 5);
    carve(K, 0.86);
    K.extrude([P(0, 0), P(1.0, 0.9), P(2.0, 1.0), P(3.0, 0.3), P(2.5, 0.05), P(2.2, -0.5), P(1.65, -0.35), P(1.2, -0.9), P(0.6, -0.6), P(0, -0.8)], -0.04, 0.04, { b: 0.01, ks: 1 });
    K.pop();
  }
  K.pop(); K.pop();
}

/** Tapered obelisk. */
export function obelisk(K, h = 4) {
  slab(K, 0, 0.1, 0, 1.5, 0.8, 1.5, ST.base, 0.07);
  slab(K, 0, 0.62, 0, 1.2, 0.25, 1.2);
  K.mat(ST.carve, 'stone'); prism(K, 0, 0.74, 0, [[0.62, 0, 0.8], [0.4, h], [0, h + 0.6]], 4, 0.785);
  K.mat(ST.gold, 'plain', FX.gloss); prism(K, 0, 0.74 + h - 0.02, 0, [[0.42, 0], [0.42, 0.08], [0, h * 0 + 0.64]], 4, 0.785);
  for (let i = 0; i < 4; i++) { K.push(0, 0, 0, i * HP); emblem(K, 0, 1.9, 0.36, 0.2); K.pop(); }
}

export function cairn(K, s = 1) {
  let y = 0;
  for (let i = 0; i < 5; i++) { const r = (0.5 - i * 0.08) * s, h = r * 0.45; K.mat(K.vary(K.pick(ST.cols), 0.08), 'stone'); K.ball(K.rnd(-0.04, 0.04), y + h * 0.7, 0, r, h, r * 0.85, 9, 5, { wob: 0.12, ao: 0.4 }); y += h * 1.5; }
}

