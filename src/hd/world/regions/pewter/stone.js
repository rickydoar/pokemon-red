import { FX, mix } from '../../../town/kit.js';
import { PAL, stoneWall, tuft, bush, flower } from '../../../town/parts.js';
import { QUALITY } from '../../../shared.js';

// Pewter's masonry vocabulary: cool gray granite, pale limestone trim, bronze and ochre.

export const ST = {
  cols: [0xaaa6a0, 0x9e9c9c, 0xb4ada4, 0x98989e, 0xa8a29a],
  base: 0xa29e9c, dark: 0x6c6a70, trim: 0xcac2b6, carve: 0xc2bbae, carveDark: 0x8e8a88,
  bronze: 0x6a5a48, gold: 0xd9a548, slate: 0x5d6676, slate2: 0x74809a, ochre: 0xc8782e, red: 0xb8452e,
};
export const AUTUMN_FLOWERS = [0xffb52e, 0xff7a2e, 0xfff0d0];
export const MUMS = [0xe8503a, 0xffc23a, 0xff9a3a];
const HP = Math.PI / 2;

/** Faceted prism/lathe with crisp vertical edges. */
export function prism(K, x, y, z, prof, seg = 8, a0 = 0.3927, vary = 0) {
  for (let j = 0; j < seg; j++) {
    const fk = 1 + vary * (((j * 0.618) % 1) * 2 - 1);
    const t0 = a0 + (j / seg) * 6.2832, t1 = a0 + ((j + 1) / seg) * 6.2832, tm = (t0 + t1) / 2;
    let len = 0;
    for (let i = 0; i < prof.length - 1; i++) {
      const [r0, y0, k0 = 1] = prof[i], [r1, y1, k1 = 1] = prof[i + 1], dr = r1 - r0, dy = y1 - y0, l = Math.hypot(dr, dy) || 1;
      const n = [Math.cos(tm) * dy / l, -dr / l, Math.sin(tm) * dy / l], w = Math.max(r0, r1) * 0.8, u = j * w;
      const V = (t, r, yy, uu, vv, k) => K.v(x + Math.cos(t) * r, y + yy, z + Math.sin(t) * r, n[0], n[1], n[2], uu, vv, k * fk);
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
  const col = o.col ?? K.pick([0xc8742a, 0xb84a2a, 0xd09a30, 0x6f9a3a]);
  const n = o.n ?? 4, ph = K.R();
  K.mat(col, 'leaf', FX.leaf); K.phase = ph;
  K.swayFn = (a, b) => Math.max(0, b - y + r * 0.3) * 0.05;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * 6.283 + ph * 6, d = i ? r * 0.5 : 0, q = i ? r * K.rnd(0.55, 0.72) : r * 0.8;
    K.col(K.vary(mix(col, 0xe8b040, i ? K.rnd(0, 0.25) : 0.3), 0.08));
    tuft(K, x + Math.cos(a) * d, y + (i ? -r * 0.1 : r * 0.15), z + Math.sin(a) * d, q, q * 0.85, q, Math.round((10 + r * 22) * Math.max(0.5, QUALITY.k)));
  }
  K.swayFn = null;
  if (o.flowers) for (let i = 0; i < (o.nf ?? 7); i++) { const a = K.rnd(0, 6.283), e = K.rnd(0.2, 1.3); flower(K, x + Math.cos(a) * Math.cos(e) * r * 0.95, y + Math.sin(e) * r * 0.85, z + Math.sin(a) * Math.cos(e) * r * 0.95, 0.1, K.pick(o.flowers), [Math.cos(a) * Math.cos(e), Math.sin(e) + 0.4, Math.sin(a) * Math.cos(e)]); }
}

/** Climbing autumn ivy: a flat mat of leaves on a face in the XY plane. */
export function ivy(K, x, y, z, h, spread = 0.5, n = 10, dir = 1) {
  const cols = [0xb83a2a, 0xd0602a, 0xc8482a, 0xe08a2a, 0x7a8a34];
  const count = Math.round(n * 9 * Math.max(0.5, QUALITY.k)), ph = K.R() * 6;
  for (let i = 0; i < count; i++) {
    const t = Math.pow(K.R(), 1.4), w = spread * (1 - t * 0.75);
    const px = x + Math.sin(t * 5 + ph) * spread * 0.5 + K.rnd(-w, w), py = y + t * h, pz = z + dir * K.rnd(0, 0.06);
    const s = K.rnd(0.09, 0.16) * (1 - t * 0.3), a = K.rnd(-0.8, 0.8), c = Math.cos(a) * s, d = Math.sin(a) * s;
    K.mat(K.vary(K.pick(cols), 0.1), 'plain', FX.leaf);
    const V = (u, v, o, k) => K.v(px + u * c - v * d, py + u * d + v * c, pz + dir * o, u * 0.3, 0.4 + v * 0.3, dir, 0, 0, k);
    const A = V(0, 0.8, 0, 0.8), B = V(0.8, 0, 0.03, 1), C = V(0, -1, 0.08, 1.1), D = V(-0.8, 0, 0.03, 1);
    K.quad(A, B, C, D);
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
    if (end && o.lamp) stoneLamp(K, x, y + ph + 0.17, z, 0.65);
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
  stoneLamp(K, 0, h, 0, 1.0);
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
  const ph = W.phase * 6;
  W.swayFn = (a, b) => Math.pow(Math.max(0, -b / h), 1.3) * 0.2;
  const zz = (u, v) => Math.sin(u * 8 + ph) * 0.03 * (0.3 + v);
  const f = (u, v) => { const notch = v > 0.8 ? (1 - Math.abs(u - 0.5) * 2) * ((v - 0.8) / 0.2) * 0.14 : 0; return [(u - 0.5) * w, -(v - notch) * h, zz(u, v), 1 - 0.1 * Math.sin(u * 8 + ph)]; };
  W.mat(col, 'cloth', FX.cloth);
  const gold = 0xe0a848;
  W.cells(10, 12, f, (i, j) => (i === 0 || i === 9 || j === 11 || j === 1 ? gold : col), { n: () => [0, 0.3, 1] });
  // badge device on both faces
  for (const sd of [1, -1]) {
    const cy = -h * 0.45, rr = w * 0.3;
    const disc = (r, c, off) => {
      W.mat(c, 'cloth', FX.cloth);
      const V = (px, py) => W.v(px, py, zz(px / w + 0.5, -py / h) + sd * off, 0, 0.3, sd);
      const m = V(0, cy), ids = Array.from({ length: 8 }, (_, i) => { const a = (i / 8) * 6.2832 + 0.39; return V(Math.cos(a) * r, cy + Math.sin(a) * r); });
      for (let i = 0; i < 8; i++) W.otri(m, ids[i], ids[(i + 1) % 8]);
    };
    disc(rr, 0xf0dcb0, 0.035); disc(rr * 0.68, mix(col, 0x000000, 0.3), 0.05); disc(rr * 0.36, gold, 0.065);
  }
  W.swayFn = null; W.pop();
}

/** Tapered obelisk. */
export function obelisk(K, h = 4) {
  slab(K, 0, 0.1, 0, 1.5, 0.8, 1.5, ST.base, 0.07);
  slab(K, 0, 0.62, 0, 1.2, 0.25, 1.2);
  K.mat(ST.carve, 'stone'); prism(K, 0, 0.74, 0, [[0.62, 0, 0.8], [0.4, h], [0, h + 0.6]], 4, 0.785);
  K.mat(ST.gold, 'plain', FX.gloss); prism(K, 0, 0.74 + h - 0.02, 0, [[0.42, 0], [0.42, 0.08], [0, 0.64]], 4, 0.785);
  for (let i = 0; i < 4; i++) { K.push(0, 0, 0, i * HP); emblem(K, 0, 1.9, 0.36, 0.2); K.pop(); }
}

export function cairn(K, s = 1) {
  let y = 0;
  for (let i = 0; i < 5; i++) { const r = (0.5 - i * 0.08) * s, h = r * 0.45; K.mat(K.vary(K.pick(ST.cols), 0.08), 'stone'); K.ball(K.rnd(-0.04, 0.04), y + h * 0.7, 0, r, h, r * 0.85, 9, 5, { wob: 0.12, ao: 0.4 }); y += h * 1.5; }
}

