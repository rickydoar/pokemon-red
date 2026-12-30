import { FX, mix, mul, archPts, circlePts, curve } from '../../../../hd/town/kit.js';
import { PAL, bush, tuft, flower, leaf, wall, hole, glass, roundWindow, gableRoof, gableFill, coneRoof, tiles, lantern } from '../../../../hd/town/parts.js';
import { CFX } from '../../../../hd/world/civic/mat.js';
import * as c from '../../../../hd/world/civic/common.js';

// Shared palette and architectural parts for the Celadon exteriors.

export { FX, CFX, mix, mul, archPts, circlePts, curve, c };
export { flower, leaf, wall, hole, glass, roundWindow, gableFill, coneRoof, lantern };

export const { HP, TAU } = c;
const { Q } = c;
export const LOW = Q < 0.6;
/** Scales a decoration count with quality. */
export const cnt = (n, min = 1) => Math.max(min, Math.round(n * Math.min(1.2, Math.max(0.45, Q))));

export const COL = {
  cream: 0xf4e8cf, ivory: 0xfff6e4, stone: 0xe6d6b8, stone2: 0xd8c6a6, base: 0xbfae92,
  glaze: 0x4fa88c, glaze2: 0x74c4a4, jade: 0x2f7a68, mint: 0xb8dcc4,
  brass: 0xe2ac48, gold: 0xf2c458, iron: 0x2c3a3a, wood: 0x7a4e34,
};
const STONES = [0xc8b89c, 0xd2c2a4, 0xbcac92, 0xcbbba0];
export const ASHLAR = [0xeee0c4, 0xe8d8ba, 0xf2e6ce, 0xe4d2b2];
export const BLOOMS = {
  rose: [0xff5a78, 0xff9ab0, 0xfff2e6], gold: [0xffc43a, 0xfff4d8, 0xff9440], lilac: [0xb48cff, 0xe0c0ff, 0xfff4f0],
  blue: [0x6aa8ff, 0xfff8e8, 0xa8c8ff], coral: [0xff7a5a, 0xffb08a, 0xfff0d8], white: [0xfffaf0, 0xfff0c8, 0xf4e0ff],
};
export const RAINBOW = [0xff4a5a, 0xff9a3a, 0xffd83a, 0x58c868, 0x3aa8f0, 0x6a6ae8, 0xb05ae0];

// ---------------- materials ----------------
export const brass = (K, col = COL.brass) => K.mat(col, 'plain', FX.gloss);
export const iron = (K, col = COL.iron) => K.mat(col, 'plain', FX.gloss);
export const enamel = (K, col) => K.mat(col, 'plain', CFX.enamel);
export const stoneM = (K, col = COL.ivory) => K.mat(col, 'stone');

/** Gives every roof tile emitted by fn a glazed sheen. */
export function glazed(K, fn) {
  const n0 = K.n, r = fn();
  for (let i = n0; i < K.n; i++) if (K.S[i * 4] === 6 && K.S[i * 4 + 2] === 0) K.S[i * 4 + 2] = CFX.enamel;
  return r;
}
/** Tile options for a celadon roof. */
export const roofOf = (col = COL.glaze, alt = COL.glaze2, o = {}) => ({
  col, alt, trim: COL.ivory, trimTex: 'stone', ridge: mul(col, 0.78), under: 0xd8ccb4, tw: 0.7, step: 0.52, rr: 0.13, round: 0.7, lite: true, ...o,
});
export const hip = (K, hw, hd, y, rise, o) => glazed(K, () => c.hipRoof(K, hw, hd, y, rise, o));
export const gable = (K, o) => glazed(K, () => gableRoof(K, { lite: true, ...o }));
export const gableZ = (K, o) => glazed(K, () => c.gableZ(K, { lite: true, ...o }));

// ---------------- geometry helpers ----------------
/** Flat quad on the XY plane. */
export const quadXY = (K, x0, y0, x1, y1, z = 0, k = 1) => K.face([[x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z]], [0, 0, 1], k);
/** Cheap raised block on the wall plane: front and four sides. */
export function block(K, x, y, w, h, d, z = 0, k = 1) {
  // a box, so that distant views can drop the small ones
  const k0 = K.k; K.k = k0 * k; K.box(x, y, z + d / 2, w, h, d, { b: 0, skip: 'z' }); K.k = k0;
}
/** Flat strip between two points on the XY plane. */
export function strip(K, ax, ay, bx, by, w, z, k = 1) {
  const l = Math.hypot(bx - ax, by - ay) || 1, nx = (-(by - ay) / l) * w / 2, ny = ((bx - ax) / l) * w / 2;
  K.face([[ax - nx, ay - ny, z], [bx - nx, by - ny, z], [bx + nx, by + ny, z], [ax + nx, ay + ny, z]], [0, 0, 1], k);
}
/** Points along an elliptical arch, right to left. */
export const arc = (x, y, rx, ry = rx, n = 10, a0 = 0, a1 = Math.PI) => Array.from({ length: n + 1 }, (_, i) => { const a = a0 + ((a1 - a0) * i) / n; return [x + Math.cos(a) * rx, y + Math.sin(a) * ry]; });
/** Raised band following a 2D path (travelling anticlockwise), growing outward. */
export function moulding(K, path, t, d, z = 0) {
  const n = path.length, N = path.map((p, i) => {
    const a = path[Math.max(0, i - 1)], b = path[Math.min(n - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    return [(b[1] - a[1]) / l, -(b[0] - a[0]) / l];
  });
  const row = (e, zz, s, k) => path.map((p, i) => K.v(p[0] + N[i][0] * e, p[1] + N[i][1] * e, zz, N[i][0] * s, N[i][1] * s, s ? 0.3 : 1, p[0], p[1], k));
  const A = row(0, z + d, 0, 1), B = row(t, z + d, 0, 1.04), I0 = row(0, z, -1, 0.7), I1 = row(0, z + d, -1, 0.85), O0 = row(t, z, 1, 0.8), O1 = row(t, z + d, 1, 0.95);
  for (let i = 0; i < n - 1; i++) { K.quad(A[i], B[i], B[i + 1], A[i + 1]); K.quad(I0[i], I1[i], I1[i + 1], I0[i + 1]); K.quad(O0[i], O1[i], O1[i + 1], O0[i + 1]); }
}
/** Fills the spandrels above an arch inside a rectangular hole. */
export function spandrel(K, x, sy, rx, ry, top, d = 0, n = 5) {
  for (const s of [-1, 1]) for (let i = 0; i < n; i++) {
    const a0 = (i / n) * HP, a1 = ((i + 1) / n) * HP;
    const p0 = [x + s * Math.cos(a0) * rx, sy + Math.sin(a0) * ry], p1 = [x + s * Math.cos(a1) * rx, sy + Math.sin(a1) * ry];
    K.face([[x + s * rx, top, 0], [...p0, 0], [...p1, 0]], [0, 0, 1]);
    if (d) K.face([[...p0, 0], [...p1, 0], [...p1, -d], [...p0, -d]], [-s * Math.cos(a0), -Math.sin(a0), 0], 0.7);
  }
}
export const archPath = (x, y0, w, h, rise, n = 10) => [[x + w / 2, y0], ...arc(x, y0 + h - rise, w / 2, rise, n), [x - w / 2, y0]];

// ---------------- walls ----------------
/** Dressed plinth with a gap at the door. */
export function footing(K, hw, hd, h, gap, o = {}) {
  c.plinth(K, hw, hd, h, { gap, col: STONES[0], cols: STONES, cap: COL.stone, dressed: true, row: 0.4, ...o });
}
/** Horizontal rusticated courses, skipping holes. */
export function rustic(K, x0, x1, y0, y1, holes, col = COL.stone, row = 0.55) {
  c.ashlarWall(K, x0, x1, y0, y1, { col, holes, row, aspect: 2.6, d: 0.06, bev: 0.07, gap: 0.04, margin: 0.02 });
}
/** Cheaper coursed wall for upper storeys and rear faces. */
export function courses(K, x0, x1, y0, y1, holes, col = COL.cream, row = 0.6) {
  K.mat(col, 'stone'); wall(K, x0, x1, y0, y1, holes, [0.9, 1, 0.85]);
  if (LOW) return;
  K.col(mul(col, 0.8));
  for (let y = y0 + row; y < y1 - 0.1; y += row) {
    let spans = [[x0, x1]];
    for (const h of holes) if (h.y0 - 0.1 < y && h.y1 + 0.1 > y) spans = spans.flatMap(([a, b]) => (h.x1 + 0.1 <= a || h.x0 - 0.1 >= b ? [[a, b]] : [[a, h.x0 - 0.1], [h.x1 + 0.1, b]].filter(([p, q]) => q - p > 0.05)));
    for (const [a, b] of spans) quadXY(K, a, y - 0.018, b, y + 0.018, 0.006);
  }
}
export function pilaster(K, x, y0, y1, w = 0.6, col = COL.ivory, d = 0.18, o = {}) {
  stoneM(K, col);
  K.box(x, (y0 + y1) / 2, d / 2, w, y1 - y0, d, { b: o.lite ? 0 : 0.03, skip: 'zyY' });
  block(K, x, y0 + 0.2, w + 0.16, 0.4, d + 0.08);
  block(K, x, y1 - 0.14, w + 0.22, 0.28, d + 0.1);
  if (!o.lite) {
    block(K, x, y1 - 0.36, w + 0.08, 0.14, d + 0.05, 0, 0.92);
    if (o.cap) { brass(K, o.cap); block(K, x, y1 - 0.5, w + 0.04, 0.08, d + 0.03); }
    if (o.flute) { stoneM(K, mul(col, 0.86)); for (const f of [-0.25, 0, 0.25]) quadXY(K, x + f * w - 0.03, y0 + 0.7, x + f * w + 0.03, y1 - 0.8, d + 0.005); }
  }
}
/** String course around a body. */
export function course(K, hw, hd, y, col = COL.ivory, out = 0.16, h = 0.24) {
  stoneM(K, col); c.band(K, hw, hd, y, [[out * 0.6, 0, 0.8], [out, h * 0.35], [out, h * 0.85, 1.04], [out * 0.8, h, 1.05]]);
}
/** Full entablature with dentils. Returns its top. */
export function entablature(K, hw, hd, y, o = {}) {
  const col = o.col ?? COL.ivory, s = o.s ?? 1, out = (o.out ?? 0.55) * s;
  stoneM(K, col);
  c.band(K, hw, hd, y, [[0.12, 0, 0.85], [0.14, 0.12 * s], [0.14, 0.6 * s, 1], [0.24, 0.66 * s, 0.85], [out, 0.9 * s, 0.85], [out, 1.08 * s, 1.06], [out - 0.08, 1.16 * s, 1.06]]);
  c.allSides(K, hw, hd, (w, i) => {
    if (o.frieze) { enamel(K, o.frieze); quadXY(K, -w - 0.1, y + 0.2 * s, w + 0.1, y + 0.54 * s, 0.15); }
    if (o.dots && !LOW) { brass(K, o.dots); for (let x = -w + 0.5; x < w - 0.2; x += o.gap ?? 1.1) { const r = 0.11 * s, yy = y + 0.37 * s; K.face([[x - r, yy, 0.17], [x, yy - r, 0.17], [x + r, yy, 0.17], [x, yy + r, 0.17]], [0, 0, 1]); } }
    if (!LOW || i === 0) {
      stoneM(K, col); const st = (o.step ?? 0.7) * (i === 0 ? 1 : 1.5);
      for (let x = -w + 0.3; x < w - 0.1; x += st) block(K, x, y + 0.72 * s, 0.2 * s, 0.2 * s, out * 0.7, 0.12, 0.95);
    }
  });
  K.mat(o.deck ?? 0x9a9c94); K.face([[-hw - out * 0.8, y + 1.12 * s, -hd - out * 0.8], [hw + out * 0.8, y + 1.12 * s, -hd - out * 0.8], [hw + out * 0.8, y + 1.12 * s, hd + out * 0.8], [-hw - out * 0.8, y + 1.12 * s, hd + out * 0.8]], [0, 1, 0]);
  return y + 1.12 * s;
}
/** Triangular pediment in the XY plane. */
export function pediment(K, x, y, hw, h, z0, z1, o = {}) {
  const col = o.col ?? COL.ivory, t = o.t ?? Math.max(0.1, h * 0.16), d = o.d ?? t * 1.3;
  stoneM(K, col); K.extrude([[x - hw, y], [x + hw, y], [x, y + h]], z0, z1, { b: o.lite ? 0 : 0.03, back: o.back ?? false });
  if (o.inset) { K.mat(o.inset, o.insetTex || 'stone', o.insetFx || 0); K.face([[x - hw * 0.78, y + t * 1.2, z1 + 0.01], [x + hw * 0.78, y + t * 1.2, z1 + 0.01], [x, y + h - t * 1.6, z1 + 0.01]], [0, 0, 1], 0.95); }
  stoneM(K, col);
  for (const s of [-1, 1]) K.beam([x + s * (hw + t * 0.6), y + t * 0.2, z1 + d * 0.3], [x, y + h + t * 0.4, z1 + d * 0.3], t, d, { up: [0, 0, 1], b: o.lite ? 0 : 0.03, ext: t * 0.4 });
  K.box(x, y + t * 0.4, z1 + d * 0.3, hw * 2 + t * 2, t, d, { b: o.lite ? 0 : 0.03, skip: 'z' });
  if (o.roof) {
    enamel(K, o.roof);
    for (const s of [-1, 1]) K.face([[x + s * (hw + t * 0.5), y + t * 0.6, z0], [x + s * (hw + t * 0.5), y + t * 0.6, z1 + d * 0.7], [x, y + h + t * 0.9, z1 + d * 0.7], [x, y + h + t * 0.9, z0]], [s * h, hw, 0]);
  }
}

// ---------------- openings ----------------
/**
 * Classical window. Recessed into hole h unless o.flat.
 * o: arch (rise), frame, trim, head ('ped'|'seg'|'cap'|'key'), lit, curtain, flowers, rail, lite, cols, rows
 */
export function win(K, h, o = {}) {
  const { x, y0, y1, w } = h, H = h.h, rise = o.arch === true ? w / 2 : o.arch || 0;
  const frame = o.frame ?? COL.ivory, trim = o.trim ?? COL.ivory, d = o.flat ? 0 : o.d ?? 0.18, gz = o.flat ? 0.03 : -d;
  const n = o.lite ? 6 : 10, t = o.t ?? 0.14;
  if (!o.flat) { K.mat(o.reveal ?? mul(trim, 0.92), 'stone'); c.reveal(K, h, d); }
  if (rise) {
    if (!o.flat) { K.mat(o.wall ?? COL.cream, o.wallTex || 'stone'); spandrel(K, x, y1 - rise, w / 2, rise, y1, d, n / 2); }
    glass(K, archPts(w, H, rise, n).map(([a, b]) => [x + a, y0 + b]), gz, o.lit, o.tint);
  } else glass(K, [[h.x0, y0], [h.x1, y0], [h.x1, y1], [h.x0, y1]], gz, o.lit, o.tint);
  if (o.curtain && !LOW) {
    K.mat(o.curtain, 'cloth');
    const ch = H - rise * 0.6;
    for (const s of [-1, 1]) {
      const e = x + (s * w) / 2;
      K.grid(2, 4, (u, v) => { const ww = w * (0.26 - 0.17 * Math.sin(Math.min(1, v * 1.1) * 2.8)); return [e - s * u * ww, y0 + ch - v * ch, gz + 0.012, 1 - v * 0.2 - u * 0.12]; });
    }
  }
  // glazing bars
  K.mat(frame, 'plain', CFX.enamel);
  const cols = o.cols ?? 2, rows = o.rows ?? Math.max(1, Math.round((H - rise) / 0.75)), bz = gz + 0.04, sy = y1 - rise;
  for (let i = 1; i < cols; i++) { const bx = h.x0 + (w * i) / cols, u = (bx - x) / (w / 2), top = sy + rise * Math.sqrt(Math.max(0, 1 - u * u)); block(K, bx, (y0 + top) / 2, 0.06, top - y0, 0.04, gz); }
  for (let i = 1; i <= rows; i++) { if (i === rows && !rise) break; block(K, x, y0 + ((sy - y0) * i) / rows, w, 0.06, 0.045, gz); }
  if (rise && o.fan && !o.lite) for (const a of [0.8, Math.PI - 0.8]) strip(K, x, sy, x + Math.cos(a) * w / 2, sy + Math.sin(a) * rise, 0.05, bz);
  if (!o.lite) { for (const s of [-1, 1]) quadXY(K, x + s * (w / 2) - (s > 0 ? 0.07 : 0), y0, x + s * (w / 2) + (s < 0 ? 0.07 : 0), sy, gz + 0.03); quadXY(K, h.x0, y0, h.x1, y0 + 0.08, gz + 0.03); }
  // surround
  K.mat(trim, o.trimTex || 'stone', o.trimFx || 0);
  if (rise) moulding(K, archPath(x, y0, w, H, rise, n), t, o.fd ?? 0.1);
  else { for (const s of [-1, 1]) block(K, x + s * (w / 2 + t / 2), h.y, t, H, o.fd ?? 0.1); block(K, x, y1 + t / 2, w + t * 2, t, (o.fd ?? 0.1) + 0.01); }
  if (o.sill !== false) K.box(x, y0 - 0.07, 0.1, w + t * 2 + 0.16, 0.14, 0.26, { b: o.lite ? 0 : 0.03, skip: 'z' });
  const hy = y1 + t;
  if (o.head === 'ped') pediment(K, x, hy + 0.12, w / 2 + t + 0.1, Math.min(0.6, w * 0.36), 0, 0.1, { col: trim, t: 0.1, d: 0.16, lite: true, inset: mul(trim, 0.85) });
  else if (o.head === 'seg') { moulding(K, arc(x, hy + 0.05, w / 2 + t + 0.08, 0.4, 8), 0.12, 0.2); block(K, x, hy + 0.06, w + t * 2 + 0.36, 0.12, 0.2); }
  else if (o.head === 'cap') { K.box(x, hy + 0.1, 0.12, w + t * 2 + 0.2, 0.14, 0.26, { b: o.lite ? 0 : 0.03, skip: 'z' }); if (!o.lite) for (const s of [-1, 1]) block(K, x + s * (w / 2 + t / 2), hy - 0.12, t + 0.04, 0.3, 0.2); }
  if (rise && o.head !== 'none' && o.key !== false) { K.mat(o.key ?? trim, o.key ? 'plain' : 'stone', o.key ? FX.gloss : 0); K.extrude([[x - 0.1, y1 - 0.05], [x + 0.1, y1 - 0.05], [x + 0.15, y1 + t + 0.12], [x - 0.15, y1 + t + 0.12]], 0, 0.18, { b: 0, back: false }); }
  if (o.apron) { stoneM(K, mul(trim, 0.94)); block(K, x, y0 - 0.42, w, 0.5, 0.05); if (!o.lite) { stoneM(K, trim); block(K, x, y0 - 0.42, w - 0.3, 0.26, 0.04, 0.05); } }
  if (o.shutter) for (const s of [-1, 1]) shutter(K, x + s * (w / 2 + t + 0.02), h.y, s, o.sw ?? Math.min(0.48, w * 0.4), H - rise * 0.5, o.shutter);
  if (o.rail) juliet(K, x, y0, w + 0.2, o.rail === true ? COL.iron : o.rail);
  if (o.flowers) fbox(K, x, y0 - 0.32, 0.22, w + 0.15, o.flowers, o.boxCol ?? COL.jade);
}
function shutter(K, x, y, s, w, h, col) {
  const cx = x + (s * w) / 2;
  K.mat(col, 'wood'); block(K, cx, y, w, h, 0.06, 0.02);
  K.col(mul(col, 0.62)); quadXY(K, cx - w / 2 + 0.07, y - h / 2 + 0.08, cx + w / 2 - 0.07, y + h / 2 - 0.08, 0.085);
  K.col(mul(col, 1.12));
  const n = LOW ? 4 : Math.round(h / 0.16);
  for (let i = 0; i < n; i++) { const yy = y - h / 2 + 0.1 + ((h - 0.2) * i) / n, st = (h - 0.2) / n; K.face([[cx - w / 2 + 0.08, yy, 0.12], [cx + w / 2 - 0.08, yy, 0.12], [cx + w / 2 - 0.08, yy + st * 0.8, 0.09], [cx - w / 2 + 0.08, yy + st * 0.8, 0.09]], [0, 0.5, 1], [1.05, 1.05, 0.8, 0.8]); }
  K.col(col); quadXY(K, cx - w / 2 + 0.05, y - 0.05, cx + w / 2 - 0.05, y + 0.05, 0.125);
}

/** Panelled entrance with a fanlight, set in hole h. */
export function entry(K, h, o = {}) {
  const { x, y0, y1, w } = h, col = o.col ?? COL.jade, trim = o.trim ?? COL.ivory, rise = o.rise ?? w / 2, d = o.d ?? 0.28;
  const sy = y1 - rise, leaves = o.single ? 1 : 2, lw = w / leaves, z = -d;
  K.mat(o.reveal ?? mul(trim, 0.9), 'stone'); c.reveal(K, h, d);
  K.mat(o.wall ?? COL.cream, o.wallTex || 'stone'); spandrel(K, x, sy, w / 2, rise, y1, d, 6);
  glass(K, arc(x, sy, w / 2, rise, 12), z, o.lit ?? true, o.tint);
  K.mat(o.bar ?? col, 'plain', CFX.enamel);
  const nf = w > 2 ? 6 : 4;
  for (let i = 1; i < nf; i++) { const a = (i / nf) * Math.PI; K.beam([x, sy, z + 0.04], [x + Math.cos(a) * w / 2, sy + Math.sin(a) * rise, z + 0.04], 0.05, 0.05, { up: [0, 0, 1], b: 0 }); }
  moulding(K, arc(x, sy, w * 0.16, rise * 0.32, 6), 0.05, 0.06, z);
  K.box(x, sy, z + 0.06, w, 0.14, 0.12, { b: 0.02 });
  for (let i = 0; i < leaves; i++) {
    const cx = h.x0 + lw * (i + 0.5), lh = sy - y0;
    K.mat(col, 'plain', CFX.enamel); K.box(cx, y0 + lh / 2, z, lw - 0.02, lh, 0.08, { b: 0.015, skip: 'z' });
    const pw = lw - 0.3, gy0 = y0 + lh * 0.42, gy1 = sy - 0.25;
    if (o.glazed !== false) {
      glass(K, archPts(pw, gy1 - gy0, Math.min(pw / 2, 0.3), 8).map(([a, b]) => [cx + a, gy0 + b]), z + 0.05, true, o.tint);
      brass(K); moulding(K, [...archPath(cx, gy0, pw, gy1 - gy0, Math.min(pw / 2, 0.3), 8), [cx + pw / 2, gy0]], 0.04, 0.03, z + 0.04);
      K.mat(col, 'plain', CFX.enamel); block(K, cx, (gy0 + gy1) / 2, 0.04, gy1 - gy0, 0.02, z + 0.05); block(K, cx, (gy0 + gy1) / 2, pw, 0.04, 0.02, z + 0.05);
    } else {
      K.mat(mul(col, 1.25), 'plain', CFX.enamel); K.box(cx, (gy0 + gy1) / 2, z + 0.05, pw, gy1 - gy0, 0.05, { b: 0.02, skip: 'z' });
      brass(K); moulding(K, [[cx + pw / 2, gy0], [cx + pw / 2, gy1], [cx - pw / 2, gy1], [cx - pw / 2, gy0], [cx + pw / 2, gy0]], 0.03, 0.04, z + 0.04);
    }
    K.mat(mul(col, 1.25), 'plain', CFX.enamel); K.box(cx, y0 + lh * 0.2, z + 0.05, pw, lh * 0.24, 0.05, { b: 0.02, skip: 'z' });
    brass(K);
    const kx = leaves === 1 ? cx + lw / 2 - 0.16 : x + (i ? 0.16 : -0.16);
    if (o.pull) K.rod([kx, y0 + 0.85, z + 0.14], [kx, y0 + 1.5, z + 0.14], 0.03, 0.03, 6, { bottom: true });
    else K.ball(kx, y0 + 1.1, z + 0.11, 0.055, 0.055, 0.055, 8, 5);
    block(K, cx, y0 + 0.1, lw - 0.1, 0.16, 0.02, z + 0.04);
  }
  if (o.fw !== 0) {
    const fw = o.fw ?? 0.22;
    K.mat(trim, o.trimTex || 'stone', o.trimFx || 0);
    moulding(K, archPath(x, y0, w, h.h, rise, 12), fw, 0.16);
    for (const s of [-1, 1]) { K.box(x + s * (w / 2 + fw / 2), y0 + 0.2, 0.1, fw + 0.1, 0.4, 0.24, { skip: 'z' }); K.box(x + s * (w / 2 + fw / 2), sy, 0.1, fw + 0.12, 0.14, 0.24, { skip: 'z' }); }
    if (o.key !== false) { K.mat(o.key ?? trim, o.key ? 'plain' : 'stone', o.key ? FX.gloss : 0); K.extrude([[x - 0.14, y1 - 0.06], [x + 0.14, y1 - 0.06], [x + 0.22, y1 + fw + 0.16], [x - 0.22, y1 + fw + 0.16]], 0, 0.26, { b: 0.03, back: false }); }
  }
}

/** Shallow entrance steps from the door plane z out to just past the footprint edge `edge`. */
export function stoop(K, z, edge, w, o = {}) {
  const col = o.col ?? COL.stone, end = edge + (o.out ?? 0.55), len = end - z;
  stoneM(K, col);
  K.box(0, -0.08, z + (len - 0.3) / 2 - 0.1, w, 0.4, len - 0.1, { b: 0.03 });
  K.col(mul(col, 0.93)); K.box(0, -0.1, end - 0.25, w + 0.5, 0.32, 0.5, { b: 0.03 });
  if (o.mat) {
    K.mat(o.mat, 'cloth'); const mw = Math.min(w - 0.4, o.mw ?? 1.8), ml = o.runner ? len - 0.3 : Math.min(0.7, len - 0.3);
    K.box(0, 0.125, z + ml / 2, mw, 0.02, ml, { b: 0 });
    if (o.runner) { K.box(0, 0.065, end - 0.15, mw, 0.02, 0.3, { b: 0 }); K.box(0, 0.09, end - 0.295, mw, 0.08, 0.02, { b: 0 }); }
    if (o.edge) { K.col(o.edge); for (const s of [-1, 1]) K.box(s * (mw / 2 - 0.08), 0.137, z + ml / 2, 0.06, 0.01, ml, { b: 0 }); }
  }
}

// ---------------- ironwork ----------------
/** Wrought-iron railing along a straight run. */
export function ironRail(K, a, b, h = 0.95, o = {}) {
  const len = Math.hypot(b[0] - a[0], b[2] - a[2]); if (len < 0.1) return;
  const ang = Math.atan2(-(b[2] - a[2]), b[0] - a[0]);
  K.push(a[0], a[1], a[2], ang);
  iron(K, o.col ?? COL.iron);
  K.box(len / 2, h, 0, len + 0.05, 0.06, 0.08, { b: 0 });
  K.box(len / 2, 0.1, 0, len, 0.04, 0.04, { b: 0, skip: 'xX' });
  const fancy = o.fancy !== false && !LOW, n = Math.max(1, Math.round(len / (fancy ? 0.42 : 0.3))), st = len / n;
  if (fancy) K.box(len / 2, h - 0.2, 0, len, 0.035, 0.035, { b: 0, skip: 'xX' });
  for (let i = 0; i <= n; i++) {
    const e = i === 0 || i === n, t = e ? 0.07 : 0.035;
    K.box(i * st, h / 2, 0, t, h, t, { b: 0, skip: 'yY' });
    if (fancy && i < n) {
      const cx = (i + 0.5) * st, r = st * 0.36, cy = h * 0.48;
      for (const f of [1, -1]) {
        const P = (k, rr) => { const q = (k / 8) * TAU; return [cx + Math.cos(q) * rr, cy + Math.sin(q) * rr * 1.5, f * 0.005]; };
        for (let k = 0; k < 8; k++) K.face([P(k, r), P(k + 1, r), P(k + 1, r - 0.035), P(k, r - 0.035)], [0, 0, f]);
      }
      K.box(cx, (h + h - 0.2) / 2, 0, 0.03, 0.2, 0.03, { b: 0, skip: 'yY' });
    }
  }
  if (o.knob !== false) { brass(K); for (const x of [0, len]) K.ball(x, h + 0.08, 0, 0.06, 0.06, 0.06, 6, 4); }
  K.pop();
}
/** Flat Juliet balcony rail across a window. */
function juliet(K, x, y, w, col = COL.iron) {
  iron(K, col);
  const z = 0.2, h = 0.75;
  K.box(x, y + h, z, w + 0.1, 0.05, 0.06, { b: 0 }); K.box(x, y + 0.08, z, w, 0.04, 0.04, { b: 0 });
  for (const s of [-1, 1]) K.box(x + (s * w) / 2, y + h, z / 2, 0.04, 0.04, z, { b: 0 });
  const n = Math.max(3, Math.round(w / 0.2));
  for (let i = 0; i <= n; i++) { const bx = x - w / 2 + (w * i) / n; quadXY(K, bx - 0.018, y + 0.08, bx + 0.018, y + h, z); }
  for (let i = 0; i < n; i += 2) { const cx = x - w / 2 + (w * (i + 1)) / n, r = w / n; if (cx > x + w / 2 - 0.05) break; for (const s of [-1, 1]) { strip(K, cx - r, y + h * 0.55, cx, y + h * 0.55 + s * 0.2, 0.03, z + 0.005); strip(K, cx, y + h * 0.55 + s * 0.2, cx + r, y + h * 0.55, 0.03, z + 0.005); } }
}
/** Stone balcony with iron railing projecting from the wall. */
export function balcony(K, x, y, w, d = 0.9, o = {}) {
  stoneM(K, COL.ivory);
  K.box(x, y - 0.09, d / 2, w, 0.18, d, { b: 0.04, skip: 'z' });
  K.box(x, y - 0.23, d / 2 - 0.06, w - 0.16, 0.1, d - 0.12, { b: 0.02, skip: 'zY' });
  const nc = Math.max(2, Math.round(w / 2.2) + 1);
  for (let i = 0; i < nc; i++) corbel(K, x - w / 2 + 0.3 + ((w - 0.6) * i) / (nc - 1), y - 0.28, d * 0.8, 0.6, COL.ivory);
  const a = x - w / 2 + 0.08, b = x + w / 2 - 0.08, e = d - 0.08;
  ironRail(K, [a, y, e], [b, y, e], 0.95, { fancy: o.fancy }); ironRail(K, [a, y, 0.02], [a, y, e], 0.95, { knob: false, fancy: false }); ironRail(K, [b, y, e], [b, y, 0.02], 0.95, { knob: false, fancy: false });
  if (o.flowers) {
    const m = Math.max(1, Math.round(w / 3));
    for (let i = 0; i < m; i++) fbox(K, x - w / 2 + ((i + 0.5) / m) * w, y + 0.78, e + 0.16, Math.min(1.6, (w / m) * 0.6), o.flowers, o.boxCol ?? COL.jade, true);
  }
}
/** Scrolled stone bracket under a projection. */
export function corbel(K, x, y, d, h, col = COL.ivory, w = 0.22) {
  stoneM(K, col);
  K.push(x, y, 0, -HP);
  K.extrude([[0, 0], [d, 0], [d, -h * 0.18], [d * 0.55, -h * 0.4], [d * 0.3, -h * 0.7], [d * 0.22, -h], [0, -h]], -w / 2, w / 2, { b: 0 });
  K.pop();
}
/** Scrolled iron bracket. */
function bracket(K, x, y, d, h, col = COL.iron) {
  iron(K, col);
  K.tube([[x, y, 0], [x, y, d]], 0.03, 4);
  K.tube(curve([[x, y - h, 0], [x, y - h * 0.45, d * 0.25], [x, y - h * 0.12, d * 0.6], [x, y, d * 0.95]], 6), 0.025, 4);
  if (!LOW) { K.push(x, y - h * 0.28, d * 0.2, HP); K.torus(0, 0, 0, Math.min(d, h) * 0.16, 0.018, 8, 3); K.pop(); }
}
/** Iron cresting along a ridge or roof edge. */
export function cresting(K, a, b, h = 0.5, col = COL.iron) {
  const len = Math.hypot(b[0] - a[0], b[2] - a[2]), n = Math.max(2, Math.round(len / (LOW ? 0.9 : 0.5)));
  K.push(a[0], a[1], a[2], Math.atan2(-(b[2] - a[2]), b[0] - a[0]));
  iron(K, col);
  K.box(len / 2, h * 0.35, 0, len, 0.05, 0.05, { b: 0 });
  for (let i = 0; i <= n; i++) {
    const x = (len * i) / n, t = i % 2 ? h * 0.75 : h;
    for (const f of [1, -1]) {
      K.face([[x - 0.025, 0, 0], [x + 0.025, 0, 0], [x + 0.025, t, 0], [x - 0.025, t, 0]], [0, 0, f]);
      K.face([[x - 0.08, t, 0], [x + 0.08, t, 0], [x, t + 0.18, 0]], [0, 0, f]);
    }
  }
  K.pop();
}
export function finial(K, x, y, z, s = 1, col = COL.brass) {
  brass(K, col);
  K.lathe(x, y, z, [[0.22 * s, 0], [0.1 * s, 0.2 * s], [0.08 * s, 0.35 * s], [0.2 * s, 0.5 * s], [0.18 * s, 0.62 * s], [0.06 * s, 0.75 * s], [0.02 * s, 1.5 * s], [0, 1.55 * s]], 8);
}
export function stoneUrn(K, x, y, z, s = 1, col = COL.ivory) {
  stoneM(K, col);
  K.box(x, y + 0.15 * s, z, 0.5 * s, 0.3 * s, 0.5 * s, { b: 0.03 });
  K.lathe(x, y + 0.3 * s, z, [[0.16 * s, 0], [0.08 * s, 0.12 * s], [0.26 * s, 0.35 * s], [0.24 * s, 0.55 * s], [0.14 * s, 0.65 * s], [0.18 * s, 0.7 * s], [0.06 * s, 0.85 * s], [0, 1.0 * s]], 8);
}
/** Brass globe sconce on the wall. */
export function sconce(K, x, y, s = 1, col = COL.brass) {
  brass(K, col);
  block(K, x, y, 0.14 * s, 0.4 * s, 0.06);
  K.tube([[x, y - 0.1 * s, 0.04], [x, y - 0.12 * s, 0.2 * s], [x, y, 0.3 * s]], 0.025 * s, 5);
  K.cyl(x, y - 0.02, 0.3 * s, 0.05 * s, 0.1 * s, 0.1 * s, 8);
  K.mat(0xffc878, 'plain', FX.glow); K.ball(x, y + 0.22 * s, 0.3 * s, 0.15 * s, 0.17 * s, 0.15 * s, 10, 7);
}

// ---------------- greenery ----------------
/** Cheaper leafy clump. */
export function clump(K, x, y, z, rx, ry, rz, col = PAL.leaf, n = 6) {
  K.mat(K.vary(col, 0.1), 'leaf', FX.leaf);
  tuft(K, x, y, z, rx, ry, rz, LOW ? Math.ceil(n / 2) : n);
}
/** Painted flower box with trailing greenery. */
export function fbox(K, x, y, z, w, flowers, col = COL.jade, hang = false) {
  K.mat(col, 'plain', CFX.enamel); K.box(x, y, z, w, 0.26, 0.3, { b: 0.02, ao: 0.25 });
  brass(K); quadXY(K, x - w / 2 + 0.05, y + 0.04, x + w / 2 - 0.05, y + 0.08, z + 0.155);
  if (!hang) { iron(K); for (const s of [-1, 1]) K.box(x + s * w * 0.33, y - 0.18, z - 0.08, 0.04, 0.12, 0.22, { b: 0 }); }
  const n = Math.max(2, Math.round(w / 0.42));
  K.phase = K.R();
  for (let i = 0; i < n; i++) {
    const px = x - w / 2 + ((i + 0.5) / n) * w;
    clump(K, px, y + 0.2, z + 0.02, (w / n) * 0.68, 0.17, 0.2, mix(PAL.leaf, PAL.leafLight, K.rnd(0, 0.4)), 5);
    if (!LOW && i % 2 === 0) trail(K, px + 0.1, y + 0.15, z + 0.17, K.rnd(0.25, 0.5));
  }
  const nf = cnt(n * 3, 3);
  for (let i = 0; i < nf; i++) {
    const px = x + K.rnd(-0.47, 0.47) * w, a = K.rnd(-0.1, 1.3);
    flower(K, px, y + 0.22 + Math.cos(a) * 0.18, z + 0.03 + Math.sin(a) * 0.22, K.rnd(0.08, 0.11), flowers[i % flowers.length], [K.rnd(-0.3, 0.3), Math.cos(a), Math.sin(a) + 0.2]);
  }
}
/** One flat ivy leaf on the wall plane. */
function ivyLeaf(K, x, y, z, r, col) {
  K.mat(col, 'plain', FX.leaf);
  const a = K.rnd(-0.9, 0.9) - HP, ca = Math.cos(a), sa = Math.sin(a), k = K.rnd(0.85, 1.1);
  const V = (u, v, o, kk) => K.v(x + (ca * u - sa * v) * r, y + (sa * u + ca * v) * r, z + o * r, -sa * v * 0.6 + ca * u * 0.3, 0.45 + ca * v * 0.4, 1, 0, 0, kk * k);
  const A = V(-0.5, 0, 0, 0.7), B = V(0, 0.85, 0.1, 1), T = V(1.1, 0, 0.45, 1.15), D = V(0, -0.85, 0.1, 1), M = V(0.15, 0, 0.4, 1.05);
  K.otri(A, B, M); K.otri(B, T, M); K.otri(T, D, M); K.otri(D, A, M);
}
const leafCol = (K, t = 0.5) => K.vary(mix(0x2e6238, 0x74a848, Math.min(1, Math.max(0, t * 0.45 + K.rnd(0, 0.5)))), 0.1);
/** Hanging strand of leaves. */
export function trail(K, x, y, z, len, flowers) {
  const n = Math.max(2, Math.round(len / (LOW ? 0.3 : 0.16)));
  let px = x;
  for (let i = 0; i < n; i++) {
    const t = i / n; px += K.rnd(-0.05, 0.05);
    ivyLeaf(K, px + (i % 2 ? 0.06 : -0.06), y - t * len, z + 0.02, 0.11 * (1 - t * 0.4), leafCol(K, 0.6 - t * 0.4));
    if (flowers && i % 3 === 1) flower(K, px, y - t * len, z + 0.1, 0.09, K.pick(flowers), [0, 0.3, 1]);
  }
}
/** Climbing ivy. skip(x,y) keeps openings clear. */
export function ivyPatch(K, x, y, h, spread = 1.2, o = {}) {
  // a ragged mass that narrows as it climbs
  const z = o.z ?? 0.08, ph = K.R() * 9, sc = o.s ?? 1, W = spread * 1.15;
  const n = Math.round(h * W * (LOW ? 10 : 20) / (sc * sc));
  const mid = (t) => x + Math.sin(t * 5 + ph) * spread * 0.3;
  const half = (t) => W * (1.15 - 0.95 * t) * (0.8 + 0.35 * Math.sin(t * 8 + ph * 2));
  // dark backing so the mass reads as one
  K.mat(0x356a3a, 'leaf', FX.leaf);
  const rows = Math.max(2, Math.round(h / 0.45));
  for (let j = 0; j < rows; j++) {
    const t = (j + 0.5) / rows, hw = half(t), m = Math.max(1, Math.round(hw * 2 / 0.5));
    for (let i = 0; i < m; i++) {
      const px = mid(t) + ((i + 0.5) / m - 0.5) * hw * 1.7 + K.rnd(-0.1, 0.1), py = y + t * h + K.rnd(-0.1, 0.1), r = Math.min(0.42, (hw / m) * 1.3 + 0.1);
      if (o.skip?.(px, py) || o.skip?.(px + r * 0.6, py) || o.skip?.(px - r * 0.6, py)) continue;
      const ci = K.v(px, py, z + 0.08, 0, 0.4, 1, 0, 0, 1.1), ids = [];
      for (let k = 0; k < 6; k++) { const a = (k / 6) * TAU + j; ids.push(K.v(px + Math.cos(a) * r, py + Math.sin(a) * r, z, Math.cos(a) * 0.6, Math.sin(a) * 0.6 + 0.3, 1, 0, 0, 0.8)); }
      for (let k = 0; k < 6; k++) K.otri(ci, ids[k], ids[(k + 1) % 6]);
    }
  }
  for (let i = 0; i < n; i++) {
    const t = Math.pow(K.R(), 1.2), u = K.rnd(-1, 1), px = mid(t) + u * half(t), py = y + t * h;
    if (o.skip?.(px, py)) continue;
    const r = K.rnd(0.18, 0.28) * (1.15 - t * 0.35) * sc * (LOW ? 1.3 : 1), edge = Math.abs(u);
    ivyLeaf(K, px, py, z + (1 - edge) * 0.1 + K.rnd(0, 0.06), r, leafCol(K, 0.15 + t * 0.5 + (1 - edge) * 0.2 + K.rnd(-0.2, 0.3)));
    if (o.flowers && K.R() < (o.nf ?? 0.12) * 0.6) flower(K, px, py, z + 0.24, 0.13, K.pick(o.flowers), [0, 0.3, 1]);
  }
}
/** Predicate for keeping ivy off a list of holes and inside a wall of half width w. */
export const clearOf = (holes, m = 0.05, w = 1e9) => (x, y) => Math.abs(x) > w || holes.some((h) => x > h.x0 - m && x < h.x1 + m && y > h.y0 - m && y < h.y1 + m);
/** Garland of leaves and flowers along a sagging line. */
export function garland(K, a, b, drop, flowers, n = 10) {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]), m = cnt(Math.max(n, len * 6), 4);
  const P = (t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - drop * 4 * t * (1 - t), a[2] + (b[2] - a[2]) * t];
  K.mat(0x2f6e3a, 'leaf', FX.leaf); K.tube(Array.from({ length: 9 }, (_, i) => P(i / 8)), (t) => 0.06 + 0.06 * Math.sin(t * Math.PI), 6);
  for (let i = 0; i <= m; i++) {
    const t = i / m, [x, y, z] = P(t), th = 0.08 + 0.1 * Math.sin(t * Math.PI);
    for (let k = 0; k < 3; k++) ivyLeaf(K, x + K.rnd(-0.1, 0.1), y + K.rnd(-th, th), z + 0.06 + k * 0.03, 0.15, leafCol(K, 0.3 + k * 0.25));
    if (flowers && i % 2 === 0) flower(K, x + K.rnd(-0.08, 0.08), y + K.rnd(-th, th) * 0.7, z + 0.2, 0.13, flowers[(i / 2) % flowers.length], [0, 0.3, 1]);
  }
}
/** Wisteria or blossom clusters hanging from a point. */
export function wisteria(K, x, y, z, len = 0.8, col = 0xb48cff) {
  K.mat(col, 'plain', FX.leaf);
  const n = LOW ? 3 : 5;
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1), r = 0.13 - t * 0.08;
    K.col(mix(col, 0xffffff, t * 0.45));
    K.ball(x + Math.sin(i * 2.4) * 0.03, y - 0.08 - t * (len - 0.1), z + Math.cos(i * 2.4) * 0.03, r, (len / n) * 0.85, r, 6, 3, { ao: 0.3 });
  }
}
/** Clipped ball topiary in a planter. */
export function topiaryPot(K, x, y, z, s = 1, o = {}) {
  const col = o.col ?? COL.jade;
  if (o.round) { K.mat(col, 'plain', CFX.enamel); K.lathe(x, y, z, [[0.24 * s, 0, 0.7], [0.36 * s, 0.5 * s], [0.4 * s, 0.52 * s], [0.4 * s, 0.62 * s], [0, 0.6 * s, 0.5]], 12); brass(K); K.cyl(x, y + 0.4 * s, z, 0.345 * s, 0.36 * s, 0.06 * s, 12, { top: false }); }
  else {
    K.mat(col, 'plain', CFX.enamel); K.box(x, y + 0.32 * s, z, 0.7 * s, 0.64 * s, 0.7 * s, { b: 0.03, ao: 0.2 });
    K.mat(COL.ivory, 'plain', CFX.enamel); K.box(x, y + 0.64 * s, z, 0.78 * s, 0.08 * s, 0.78 * s, { b: 0.02 });
    brass(K); for (const i of [-1, 1]) for (const j of [-1, 1]) K.ball(x + i * 0.35 * s, y + 0.72 * s, z + j * 0.35 * s, 0.05 * s, 0.05 * s, 0.05 * s, 6, 4);
  }
  const g = 0x3c8a48, top = y + 0.66 * s;
  if (o.kind === 'cone') {
    K.mat(g, 'leaf', FX.leaf); K.lathe(x, top, z, [[0.3 * s, 0, 0.7], [0.36 * s, 0.2 * s, 0.85], [0.2 * s, 0.9 * s], [0, 1.6 * s, 1.2]], 10, { crease: 0 });
    clump(K, x, top + 0.3 * s, z, 0.36 * s, 0.35 * s, 0.36 * s, g, 12); clump(K, x, top + 0.85 * s, z, 0.22 * s, 0.3 * s, 0.22 * s, g, 8);
  } else if (o.kind === 'flowers') bush(K, x, top + 0.2 * s, z, 0.42 * s, { n: 3, flowers: o.flowers ?? BLOOMS.rose, nf: 12, fs: 0.1 * s });
  else {
    K.mat(COL.wood, 'wood'); K.cyl(x, top, z, 0.05 * s, 0.04 * s, 1.0 * s, 6, { top: false });
    clump(K, x, top + 1.05 * s, z, 0.4 * s, 0.4 * s, 0.4 * s, g, 22);
    if (o.kind === 'double') { K.mat(COL.wood, 'wood'); K.cyl(x, top + 1.3 * s, z, 0.04 * s, 0.03 * s, 0.5 * s, 5, { top: false }); clump(K, x, top + 1.85 * s, z, 0.26 * s, 0.26 * s, 0.26 * s, g, 12); }
    clump(K, x, top + 0.05 * s, z, 0.32 * s, 0.14 * s, 0.32 * s, g, 6);
    if (o.flowers) for (let i = 0; i < 6; i++) { const a = i * 1.05; flower(K, x + Math.cos(a) * 0.25 * s, top + 0.16 * s, z + Math.sin(a) * 0.25 * s, 0.08 * s, o.flowers[i % o.flowers.length], [Math.cos(a) * 0.5, 1, Math.sin(a) * 0.5]); }
  }
}
/** Long planter trough, no collider (sits inside the footprint). */
export function trough(K, x, y, z, w, d = 0.6, o = {}) {
  const h = o.h ?? 0.5, col = o.col ?? COL.stone;
  K.mat(col, o.tex || 'stone', o.fx || 0); K.box(x, y + h / 2 - 0.1, z, w, h + 0.2, d, { b: 0.04, ao: 0.25 });
  K.mat(o.cap ?? COL.ivory, o.tex || 'stone', o.fx || 0); K.box(x, y + h, z, w + 0.1, 0.1, d + 0.1, { b: 0.03 });
  const n = Math.max(1, Math.round(w / 0.7));
  for (let i = 0; i < n; i++) {
    const px = x - w / 2 + ((i + 0.5) / n) * w;
    clump(K, px, y + h + 0.2, z, (w / n) * 0.7, 0.3 * (o.tall ?? 1), d * 0.55, mix(PAL.leafDark, PAL.leaf, K.rnd(0.4, 1)), 10);
    if (o.flowers) for (let k = 0; k < cnt(5, 2); k++) { const a = K.rnd(0.2, 2.9), e = K.rnd(0.3, 1.3); flower(K, px + Math.cos(a) * Math.cos(e) * 0.4, y + h + 0.22 + Math.sin(e) * 0.3 * (o.tall ?? 1), z + Math.sin(a) * Math.cos(e) * d * 0.58, 0.11, K.pick(o.flowers), [Math.cos(a) * 0.5, 0.8, Math.sin(a)]); }
  }
}
/** Small ornamental tree. */
export function treelet(K, x, y, z, h = 3, col = PAL.leaf, flowers) {
  K.mat(0x7a5a40, 'wood'); K.tube([[x, y, z], [x + 0.08, y + h * 0.35, z], [x - 0.05, y + h * 0.7, z + 0.05]], (t) => h * 0.045 * (1 - t * 0.5), 6);
  const r = h * 0.28;
  for (let i = 0; i < 5; i++) {
    const a = i * 1.7, d = i ? r * 0.6 : 0, s = i ? r * 0.7 : r;
    const px = x + Math.cos(a) * d, py = y + h * 0.78 + (i ? -r * 0.15 + (i % 2) * r * 0.3 : r * 0.25), pz = z + Math.sin(a) * d;
    clump(K, px, py, pz, s, s * 0.85, s, col, 16);
    if (flowers) for (let k = 0; k < cnt(6, 2); k++) { const q = K.rnd(0, TAU), e = K.rnd(-0.3, 1.2); flower(K, px + Math.cos(q) * Math.cos(e) * s, py + Math.sin(e) * s * 0.85, pz + Math.sin(q) * Math.cos(e) * s, 0.13, K.pick(flowers), [Math.cos(q), Math.sin(e) + 0.3, Math.sin(q)]); }
  }
}

// ---------------- roofs ----------------
/**
 * Mansard roof: a steep, slightly curved lower slope and a shallow cap.
 * Returns { top, tw, td, at(t) } where at(t) gives [inset, height].
 */
export function mansard(K, hw, hd, y, h, run, o = {}) {
  const bulge = o.bulge ?? 0.25;
  const at = (t) => [run * (t - bulge * Math.sin(t * Math.PI) * 0.5) , y + h * t];
  const len = Math.hypot(run, h), col = o.col ?? COL.glaze;
  for (let i = 0; i < 4; i++) {
    const a = i % 2 ? hd : hw, b = i % 2 ? hw : hd;
    K.push(0, 0, 0, i * HP);
    const S = (u, t) => { const [r, yy] = at(t); return [u, yy, b - r]; };
    K.mat(mul(col, 0.5)); K.grid(1, 5, (u, v) => { const [r, yy] = at(v); return [(u * 2 - 1) * (a - r), yy, b - r]; });
    glazed(K, () => tiles(K, S, len, (t) => { const w = a - at(t)[0]; return [-w, w]; }, { lite: true, tw: 0.7, step: 0.5, round: 0.8, ...o, col, seed: i * 1.7, skip: o.skip && i === 0 ? o.skip : undefined }));
    enamel(K, o.ridge ?? mul(col, 0.75));
    K.tube([0, 0.2, 0.4, 0.6, 0.8, 1].map((t) => { const [r, yy] = at(t); return [a - r, yy, b - r]; }), o.rr ?? 0.12, 6);
    K.pop();
  }
  const tw = hw - run, td = hd - run, ty = y + h;
  enamel(K, o.ridge ?? mul(col, 0.75));
  c.band(K, tw, td, ty - 0.1, [[0.1, 0, 0.8], [0.16, 0.1], [0.16, 0.22, 1.1], [0.05, 0.28, 1.1]]);
  const cap = o.cap ?? Math.min(tw, td) * 0.35, crun = o.capRun ?? Math.min(tw, td);
  const R = c.hipRoof(K, tw, td, ty + 0.12, cap, { col: mix(col, 0x8a9a9a, 0.25), smooth: true, seams: LOW ? null : mul(col, 0.8), run: crun, flare: 0, thick: 0.05, trim: o.ridge ?? mul(col, 0.75), ridge: o.ridge ?? mul(col, 0.75), rr: 0.08, deck: o.deck ?? mul(col, 0.7) });
  return { top: ty + 0.15, tw, td, at, peak: R.top, R };
}
/** Round-headed dormer for a mansard, front at z=0. */
export function lucarne(K, o = {}) {
  const w = o.w ?? 1.5, h = o.h ?? 1.9, dep = o.dep ?? 1.8, col = o.col ?? COL.ivory, roof = o.roof ?? COL.jade;
  stoneM(K, col);
  K.extrude(archPts(w, h, w / 2, 10).map(([a, b]) => [a, b - 0.3]), -dep, 0, { b: 0.04, back: false });
  const gw = w - 0.5, gh = h - 0.75;
  glass(K, archPts(gw, gh, gw / 2, 8).map(([a, b]) => [a, b + 0.1]), 0.02, o.lit);
  K.mat(o.frame ?? COL.jade, 'plain', CFX.enamel);
  block(K, 0, 0.1 + gh / 2, 0.06, gh, 0.04, 0.02);
  for (const t of [0.35, 0.68]) block(K, 0, 0.1 + gh * t, gw, 0.06, 0.04, 0.02);
  stoneM(K, col); block(K, 0, 0.05, w + 0.2, 0.14, 0.16);
  enamel(K, roof);
  moulding(K, arc(0, h - 0.3 - w / 2, w / 2 - 0.02, w / 2 - 0.02, 10), 0.14, 0.5, -0.35);
  if (o.finial !== false) finial(K, 0, h - 0.22, -0.1, 0.45);
  if (o.flowers) fbox(K, 0, -0.12, 0.2, w - 0.2, o.flowers, o.boxCol ?? COL.jade, true);
}
/** Tall dressed chimney stack. */
export function stack(C, x, z, y0, y1, o = {}) {
  const { K } = C, w = o.w ?? 1.3, d = o.d ?? 0.8, col = o.col ?? COL.stone2;
  K.mat(col, 'masonry'); K.us = 0.6; K.box(x, (y0 + y1) / 2, z, w, y1 - y0, d, { b: 0.03, skip: 'y' });
  stoneM(K, o.cap ?? COL.ivory);
  K.box(x, y1 - 0.5, z, w + 0.12, 0.14, d + 0.12, { b: 0.03 });
  K.box(x, y1, z, w + 0.3, 0.22, d + 0.3, { b: 0.05 });
  K.mat(0xc8704e, 'clay');
  const n = w > 1.1 ? 2 : 1;
  for (let i = 0; i < n; i++) K.lathe(x + (i - (n - 1) / 2) * 0.55, y1 + 0.1, z, [[0.17, 0, 0.8], [0.13, 0.45], [0.18, 0.5], [0.18, 0.6], [0.11, 0.6], [0, 0.4, 0.3]], 8);
  if (o.smoke) C.puff(x, y1 + 0.8, z);
}
/** Domed half-round awning. */
export function domeAwning(C, x, y, r, c1, c2 = 0xfff6e8, o = {}) {
  const { K } = C, n = o.n ?? 10, hgt = o.h ?? r * 0.75, dep = o.dep ?? r * 0.8;
  for (let i = 0; i < n; i++) {
    const a0 = (i / n) * Math.PI, a1 = ((i + 1) / n) * Math.PI;
    K.mat(i % 2 ? c2 : c1, 'cloth');
    const P = (u, v) => { const a = a0 + (a1 - a0) * u, e = v * HP * 0.98, q = Math.cos(e); return [x + Math.cos(a) * r * q, y + Math.sin(e) * hgt, Math.sin(a) * dep * q, 0.92 + v * 0.12]; };
    K.grid(2, 5, P, { flip: true, two: true });
    const p0 = P(0, 0), p1 = P(1, 0), pm = P(0.5, 0), nx = pm[0] - x, nz = pm[2];
    for (const f of [1, -1]) K.face([[p0[0], y, p0[2]], [p1[0], y, p1[2]], [p1[0], y - 0.18, p1[2]], [pm[0], y - 0.3, pm[2]], [p0[0], y - 0.18, p0[2]]], [nx * f, 0, nz * f], 0.9);
  }
  brass(K); K.tube(Array.from({ length: 13 }, (_, i) => { const a = (i / 12) * Math.PI; return [x + Math.cos(a) * r, y, Math.sin(a) * dep]; }), 0.03, 4);
}

// ---------------- signs ----------------
const SIGN = { bg: '#1f5a4e', fg: '#f6d27a', edge: '#d8a848', style: 'serif', track: 0.08, size: 0.78, frame: COL.brass, r: 0.04, f: 0.08, d: 0.1, shadow: 'rgba(0,0,0,0.55)' };
export const plaque = (C, text, x, y, z, w, h, o = {}) => c.sign(C, text, x, y, z, w, h, { ...SIGN, ...o });
/** Swinging bracket sign perpendicular to the wall. fn(S) builds around the pivot, hanging down. */
export function hangSign(C, x, y, fn, d = 1.3) {
  const { K } = C;
  bracket(K, x, y, d, 0.6);
  brass(K); K.ball(x, y, d + 0.05, 0.07, 0.07, 0.07, 6, 4);
  C.spin(x, y, d * 0.58, [0, 0, 1], 1.7, (S) => {
    iron(S); for (const s of [-1, 1]) S.rod([0, 0, s * 0.25], [0, -0.25, s * 0.25], 0.015, 0.015, 4);
    S.push(0, -0.65, 0, HP); fn(S); S.pop();
  }, 0.12);
}
/** Clock face on the XY plane. */
export function clock(K, x, y, z, r, o = {}) {
  K.push(x, y, z);
  K.mat(0xfff4dc, 'plain', CFX.lamp); K.k = 0.72;
  c.disc(K, 0, 0, 0, r, 0.08, 32, 0);
  brass(K); K.torus(0, 0, 0.1, r + r * 0.04, r * 0.09, 32, 6); K.torus(0, 0, 0.09, r * 0.62, r * 0.015, 28, 3);
  K.mat(0x24343a);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU, big = i % 3 === 0, l = big ? 0.24 : 0.14;
    K.rbox(Math.cos(a) * r * 0.8, Math.sin(a) * r * 0.8, 0.1, r * l, r * (big ? 0.08 : 0.045), 0.03, 0, 0, a, { b: 0 });
  }
  const hand = (a, l, w, zz) => { K.push(0, 0, zz, 0, 0, a); K.extrude([[-r * 0.15, 0], [0, -w], [l * 0.7, -w * 0.8], [l * 0.78, -w * 1.8], [l, 0], [l * 0.78, w * 1.8], [l * 0.7, w * 0.8], [0, w]], 0, 0.03, { b: 0 }); K.pop(); };
  hand(2.1, r * 0.55, r * 0.045, 0.12); hand(0.55, r * 0.8, r * 0.035, 0.16);
  brass(K); c.disc(K, 0, 0, 0.12, r * 0.08, 0.1, 10, 0.02);
  K.pop();
}

/** Display window with a lit interior and a discreet glint; fill(h, z) places goods inside. */
export function showcase(K, h, o, fill) {
  const d = o.d ?? 0.7, t = o.t ?? 0.14, frame = o.frame ?? COL.ivory;
  K.mat(o.side ?? 0xe8d8c0, 'plaster'); c.reveal(K, h, d);
  c.backdrop(K, h, -d, o.bg ?? 0xffe2b8);
  fill?.(h, -d);
  enamel(K, frame);
  if (o.transom) K.box(h.x, h.y1 - o.transom, -0.05, h.w, 0.08, 0.08, { b: 0 });
  for (const s of [-1, 1]) K.box(h.x + s * (h.w / 2 + t / 2 - 0.02), h.y, 0.06, t, h.h + t, 0.16, { skip: 'z' });
  K.box(h.x, h.y1 + t / 2 - 0.02, 0.08, t * 2 + h.w, t, 0.2, { skip: 'z' });
  K.box(h.x, h.y0 - t / 2 + 0.02, 0.12, t * 2 + h.w + 0.1, t, 0.28, { skip: 'z' });
  // short glints tucked into the upper corner
  const g = Math.min(0.7, h.w * 0.25, h.h * 0.3), x = h.x1 - 0.12, y = h.y1 - (o.transom || 0) - 0.12;
  K.mat(0xe8f4f8, 'plain', CFX.room);
  for (const [o2, w, l] of [[0.1, 0.07, 1], [0.3, 0.03, 0.7]]) {
    const ax = x - o2 - g * 0.5, ay = y - g * l;
    K.quad(...[[ax, ay], [ax + w, ay], [ax + w + g * 0.5 * l, y], [ax + g * 0.5 * l, y]].map(([a, b]) => K.rawUV(K.v(a, b, -0.03, 0, 0, 1), 0.5, 0.6)));
  }
}
