import { F, PI, TAU, Q, seg, mix, mul, curve, sag, circlePts, archPts, roundRect, part } from './kit.js';
import { C, ball, ballGeo, flower, leaf, PAL } from './props.js';
import { stone } from './flora.js';
import { gem, ammonite, domeFossil } from './exhibits.js';

// Themed props shared by the later towns' Centers and Marts. Props stand on y = 0 and face +Z.

export const GOLD = 0xe8b04a, IRON = 0x3e4250, ROPE = 0xdcc08a, MARBLE = 0xf2ece4, WALNUT = 0x7a4a34;
export const lo = Q < 0.6;
/** Scale a count with quality. */
export const cnt = (n, min = 1) => Math.max(min, Math.round(n * Math.min(1.2, Math.max(0.5, Q))));

const arcPts = (x, y, z, r, a0, a1, n = 12) => Array.from({ length: n + 1 }, (_, i) => { const a = a0 + ((a1 - a0) * i) / n; return [x + Math.cos(a) * r, y + Math.sin(a) * r, z]; });

// ---------------------------------------------------------------- generic furniture
/** Low cabinet against a wall. Returns the height of its top. */
export function cabinet(K, x, z, w, h, d, body, top = C.white, { fx = 0, layer = 'wood', topFx = F.gloss, topLayer = 'plain', doors = 3, knob = GOLD, inset } = {}) {
  K.m(mul(body, 0.6)); K.block(x, 0, z, w - 0.06, 0.1, d - 0.06, 0.04, { b: 0 });
  K.m(body, fx, layer); K.block(x, 0.08, z, w, h - 0.16, d, 0.06);
  K.m(top, topFx, topLayer); K.block(x, h - 0.09, z, w + 0.12, 0.09, d + 0.1, 0.08);
  const dw = (w - 0.16) / doors;
  for (let i = 0; i < doors; i++) {
    const cx = x - w / 2 + 0.08 + dw * (i + 0.5);
    K.m(inset ?? mul(body, 1.18), fx, layer); K.panel(cx, h / 2, z + d / 2, dw - 0.1, h - 0.36, 0.025, 0.04, { b: 0.01 });
    K.m(knob, F.metal); K.ball(cx + (i % 2 ? -1 : 1) * (dw / 2 - 0.16), h / 2, z + d / 2 + 0.04, 0.03, 0.03, 0.03, 6, 4);
  }
  return h;
}
/** Round pedestal. */
export function plinth(K, x, z, h, r = 0.36, col = MARBLE, trim = GOLD, fx = F.marble) {
  K.m(col, fx); K.lathe(x, 0, z, [[r * 1.1, 0, 0.8], [r * 1.1, 0.1], [r * 0.95, 0.14], [r * 0.8, 0.2], [r * 0.78, h - 0.2], [r, h - 0.1], [r, h], [0, h]], seg(20));
  K.m(trim, F.metal); K.ring(x, h - 0.12, z, r * 0.97, 0.02, seg(20), 4); K.ring(x, 0.12, z, r * 1.05, 0.02, seg(20), 4);
  return h;
}
/** Square plinth. */
export function block(K, x, z, w, h, col, trim = GOLD, fx = F.marble, layer = 'plain') {
  K.m(mul(col, 0.75), fx, layer); K.block(x, 0, z, w + 0.1, 0.12, w + 0.1, 0.04);
  K.m(col, fx, layer); K.block(x, 0.1, z, w, h - 0.18, w, 0.04);
  K.m(trim, F.metal); K.block(x, h - 0.1, z, w + 0.08, 0.1, w + 0.08, 0.04);
  return h;
}
/** Glass case sitting on y0. */
export function glassCase(B, x, y0, z, w, h, d, trim = GOLD, col = 0xcfeeff) {
  const K = B.K, a = w / 2, b = d / 2, y1 = y0 + h;
  K.m(trim, F.metal);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) K.box(x + sx * a, y0 + h / 2, z + sz * b, 0.035, h, 0.035, { b: 0 });
  for (const s of [-1, 1]) { K.box(x, y1, z + s * b, w + 0.03, 0.045, 0.045, { b: 0.01 }); K.box(x + s * a, y1, z, 0.045, 0.045, d, { b: 0.01 }); K.box(x, y0 + 0.02, z + s * b, w + 0.03, 0.04, 0.04, { b: 0 }); }
  B.glass([[x - a, y0, z + b], [x + a, y0, z + b], [x + a, y1, z + b], [x - a, y1, z + b]], col);
  for (const s of [-1, 1]) B.glass([[x + s * a, y0, z - b], [x + s * a, y0, z + b], [x + s * a, y1, z + b], [x + s * a, y1, z - b]], col);
  B.glass([[x - a, y1, z - b], [x + a, y1, z - b], [x + a, y1, z + b], [x - a, y1, z + b]], col);
}
/** Glass dome on y0. */
export function glassDome(B, x, y0, z, r, h, col = 0xcfeeff) {
  const G = B.G; G.m(col); G.lathe(x, y0, z, [[r, 0], [r, h - r], [r * 0.85, h - r * 0.45], [r * 0.5, h - r * 0.12], [0, h]], seg(16, 10), { crease: -1 });
}
/** Framed picture with a mat. */
export function picture(B, x, y, w, h, pic, col = C.wood, { fx = F.gloss, mat, mode = 0, k = 1, t = 0.09 } = {}) {
  const K = B.K, m = mat ? 0.08 : 0, W = w + (t + m) * 2, H = h + (t + m) * 2;
  K.m(col, fx); K.panel(x, y, 0, W, H, 0.07, 0.04);
  for (const s of [-1, 1]) { K.box(x, y + s * (H / 2 - t / 2), 0.09, W, t, 0.05, { b: 0.02 }); K.box(x + s * (W / 2 - t / 2), y, 0.09, t, H - t * 2, 0.05, { b: 0.02 }); }
  if (mat) { K.m(mat); K.face([[x - w / 2 - m, y - h / 2 - m, 0.075], [x + w / 2 + m, y - h / 2 - m, 0.075], [x + w / 2 + m, y + h / 2 + m, 0.075], [x - w / 2 - m, y + h / 2 + m, 0.075]], [0, 0, 1]); }
  B.decal(pic, x, y, 0.08, w, h, mode, k);
}
/** Sign board on a wall. */
export function plaque(B, x, y, w, h, r, col = C.white, { fx = F.gloss, mode = 0, z = 0, round = 0.08, back = false } = {}) {
  B.K.m(col, fx); B.K.panel(x, y, z, w + 0.12, h + 0.12, 0.08, round, { back });
  B.decal(r, x, y, z + 0.085, w, h, mode);
}
/** Swallow-tailed banner hanging from a rod. */
export function banner(B, x, top, w, h, r, rod = GOLD, z = 0.22) {
  const K = B.K;
  K.m(rod, F.metal); K.rod([x - w / 2 - 0.1, top, z], [x + w / 2 + 0.1, top, z], 0.03, 0.03, 6, { bottom: true });
  for (const s of [-1, 1]) { K.ball(x + s * (w / 2 + 0.12), top, z, 0.055); K.rod([x + s * w * 0.35, top, 0], [x + s * w * 0.35, top, z], 0.02, 0.02, 4); }
  B.decalPoly(r, [[x - w / 2, top - h], [x, top - h + w * 0.35], [x + w / 2, top - h], [x + w / 2, top], [x - w / 2, top]], z, 0, 1.1);
}
/** Window with a custom outline. shape(w, h) -> points with base at y = 0. */
export function windowShape(B, x, y0, w, h, view, { shape = (a, b) => archPts(a, b, a / 2, 12), frame = C.white, fx = F.gloss, layer = 'plain', t = 0.14, k = 1.15, cols = 2, rows = 3, sill = true } = {}) {
  const K = B.K, place = (pts, dy) => pts.map(([a, b]) => [x + a, y0 + b + dy]);
  K.m(frame, fx, layer); K.extrude(place(shape(w + t * 2, h + t * 2), -t), 0, 0.1, { back: false, b: 0.035 });
  const inner = place(shape(w, h), 0);
  B.decalPoly(view, inner, 0.105, 2, k);
  K.m(frame, fx, layer);
  // clip bars to the outline
  const span = (ax, v) => { let a = 1e9, b = -1e9; for (let i = 0; i < inner.length; i++) { const p = inner[i], q = inner[(i + 1) % inner.length], o = 1 - ax; if ((p[ax] - v) * (q[ax] - v) <= 0 && p[ax] !== q[ax]) { const s = p[o] + ((q[o] - p[o]) * (v - p[ax])) / (q[ax] - p[ax]); a = Math.min(a, s); b = Math.max(b, s); } } return [a, b]; };
  for (let i = 1; i < cols; i++) { const bx = x - w / 2 + (w * i) / cols, [a, b] = span(0, bx); K.box(bx, (a + b) / 2, 0.13, 0.055, b - a, 0.05, { b: 0.01 }); }
  for (let i = 1; i < rows; i++) { const by = y0 + (h * i) / rows, [a, b] = span(1, by); K.box((a + b) / 2, by, 0.13, b - a, 0.055, 0.05, { b: 0.01 }); }
  if (sill) K.box(x, y0 - t - 0.02, 0.14, w + t * 2 + 0.2, 0.1, 0.3, { b: 0.03 });
}
export const SHAPES = {
  arch: (w, h) => archPts(w, h, w / 2, 14),
  soft: (w, h) => archPts(w, h, Math.min(w, h) * 0.3, 12),
  rect: (w, h) => roundRect(w, h, 0.06, 2).map(([a, b]) => [a, b + h / 2]),
  round: (w, h) => circlePts(1, 28).map(([a, b]) => [(a * w) / 2, (b * h) / 2 + h / 2]),
  gothic: (w, h) => { const r = Math.min(h * 0.5, w * 0.85), side = Array.from({ length: 9 }, (_, i) => { const t = i / 8; return [(w / 2) * (1 - t ** 1.8), h - r + r * t]; }); return [[-w / 2, 0], [w / 2, 0], ...side, ...side.slice(0, 8).reverse().map(([a, b]) => [-a, b])]; },
  octa: (w, h) => { const c = Math.min(w, h) * 0.25; return [[-w / 2 + c, 0], [w / 2 - c, 0], [w / 2, c], [w / 2, h - c], [w / 2 - c, h], [-w / 2 + c, h], [-w / 2, h - c], [-w / 2, c]]; },
};
/** Drapes either side of a window. */
export function drapes(K, x, y0, w, h, col, tie = GOLD) {
  const top = y0 + h + 0.22;
  K.m(tie, F.metal); K.rod([x - w / 2 - 0.5, top, 0.26], [x + w / 2 + 0.5, top, 0.26], 0.03, 0.03, 6);
  for (const s of [-1, 1]) {
    K.m(tie, F.metal); K.ball(x + s * (w / 2 + 0.52), top, 0.26, 0.06);
    K.m(col, F.cloth, 'cloth'); K.swayFn = (a, b) => Math.max(0, (y0 + h - b) / h) * 0.012;
    K.grid(10, 8, (u, v) => {
      const pinch = 1 - 0.55 * Math.exp(-(((v - 0.35) / 0.18) ** 2)), ww = 0.5 * pinch, cx = x + s * (w / 2 + 0.38 - ww / 2 + (1 - pinch) * 0.05), f = Math.sin(u * TAU * 2.5);
      return [cx + (u - 0.5) * ww, y0 - 0.3 + v * (h + 0.52), 0.26 + f * 0.05, 0.85 + f * 0.15];
    }, { su: 0.6, sv: h });
    K.swayFn = null;
    K.m(tie, F.metal); K.box(x + s * (w / 2 + 0.3), y0 - 0.3 + 0.35 * (h + 0.52), 0.28, 0.28, 0.06, 0.14);
  }
}
/** Swagged valance. */
export function valance(K, x0, x1, y, z, col, trim, n = 3, drop = 0.3) {
  const w = (x1 - x0) / n;
  for (let i = 0; i < n; i++) {
    const a = x0 + i * w;
    K.m(col, F.cloth, 'cloth');
    K.grid(10, 4, (u, v) => { const d = 0.08 + drop * Math.sin(u * PI); return [a + u * w, y - d * (1 - v), z + 0.06 * Math.sin(u * PI) * (1 - v) + 0.015 * Math.sin(v * 12), 0.8 + 0.2 * Math.sin(v * 12 + 1)]; }, { two: true });
    if (trim) { K.m(trim, F.metal); K.tube(Array.from({ length: 11 }, (_, j) => { const u = j / 10; return [a + u * w, y - 0.08 - drop * Math.sin(u * PI), z + 0.06 * Math.sin(u * PI)]; }), 0.018, 4); }
  }
  if (trim) for (let i = 0; i <= n; i++) { K.m(trim, F.metal); K.ball(x0 + i * w, y - 0.08, z + 0.04, 0.06); K.cyl(x0 + i * w, y - 0.34, z + 0.04, 0.045, 0.015, 0.22, 6, { b: 0 }); }
}
/** String of pennants. */
export function bunting(K, a, b, cols, n = 10, drop = 0.2, len = 0.32, square = false) {
  const pts = sag(a, b, drop, n); K.m(0xf4ecdc); K.tube(pts, 0.012, 3);
  for (let i = 0; i < n; i++) {
    const p = pts[i], q = pts[i + 1]; K.m(cols[i % cols.length], F.cloth); K.phase = i * 0.13;
    const L = (t, dy) => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t - dy, p[2] + (q[2] - p[2]) * t];
    for (const s of [1, -1]) {
      const nn = [-(q[2] - p[2]) * s, 0.3, (q[0] - p[0]) * s];
      K.sway = 0; const A = K.v(...L(0.06, 0), ...nn), Bv = K.v(...L(0.94, 0), ...nn); K.sway = 0.03;
      if (square) { const Cv = K.v(...L(0.9, len), ...nn), D = K.v(...L(0.1, len), ...nn); K.quad(A, Bv, Cv, D); } else K.otri(A, Bv, K.v(...L(0.5, len), ...nn));
      K.sway = 0;
    }
  }
}
export function disc(K, x, z, r, y, n = 48) { K.lathe(x, 0, z, [[r, y], [0, y]], seg(n, 24)); }
export function annulus(K, x, z, r0, r1, y, n = 48, a0 = 0, arc = TAU) { K.lathe(x, 0, z, [[r1, y], [r0, y]], seg(n, 8), { a0, arc }); }
export const starPts = (x, z, r, n, inner, rot = 0) => Array.from({ length: n * 2 }, (_, i) => { const a = rot + (i / n) * PI, d = i % 2 ? r * inner : r; return [x + Math.cos(a) * d, z + Math.sin(a) * d]; });

// ---------------------------------------------------------------- plants
export function pot(K, x, y, z, s, col, { fx = F.gloss, layer = 'plain', band, tall = 1 } = {}) {
  K.push(x, y, z, 0, 0, 0, s);
  K.m(col, fx, layer); K.lathe(0, 0, 0, [[0.24, 0, 0.7], [0.3, 0.05, 0.8], [0.36, 0.4 * tall], [0.37, 0.62 * tall], [0.39, 0.64 * tall], [0.39, 0.7 * tall, 1.05], [0.33, 0.71 * tall], [0.32, 0.64 * tall, 0.6]], seg(18));
  if (band) { K.m(band, F.metal); K.lathe(0, 0, 0, [[0.372, 0.5 * tall], [0.378, 0.57 * tall]], seg(18)); }
  K.m(PAL.soil, 0, 'soil'); K.lathe(0, 0.64 * tall, 0, [[0.33, 0], [0, 0.02]], 10);
  K.pop();
  return y + 0.64 * tall * s;
}
/** Classical urn. Returns rim height. */
export function urn(K, x, y, z, s, col = MARBLE, fx = F.marble) {
  K.push(x, y, z, 0, 0, 0, s); K.m(col, fx);
  K.lathe(0, 0, 0, [[0.26, 0, 0.8], [0.26, 0.08], [0.12, 0.16], [0.1, 0.28], [0.3, 0.42], [0.4, 0.62], [0.38, 0.74], [0.44, 0.8], [0.36, 0.8], [0, 0.74, 0.6]], seg(18), { crease: 0.4 });
  K.m(GOLD, F.metal); K.ring(0, 0.6, 0, 0.4, 0.02, seg(18), 4);
  K.pop(); return y + 0.78 * s;
}
export function topiary(K, x, y, z, h = 1.2, tiers = 2, pal = 'cool') {
  K.m(0x7a5440, 0, 'wood'); K.cyl(x, y, z, 0.04, 0.03, h, 6, { top: false });
  for (let i = 0; i < tiers; i++) { const r = 0.36 - i * 0.09; K.flora.clump(x, y + h * (0.45 + (0.55 * i) / Math.max(1, tiers - 1)), z, r, r, r, { pal, size: 0.24, dens: 1.5, minY: -1, sw: 0.01 }); }
}
export function bouquet(K, x, y, z, r, cols, n = 14, pal = 'green') {
  K.flora.clump(x, y + r * 0.4, z, r, r * 0.75, r, { pal, size: r * 0.8, flowers: cols, nf: n, fs: r * 0.6, minY: -0.5 });
  for (let i = 0; i < cnt(n); i++) { const a = i * 2.4, e = 0.1 + (i / n) * 1.3, d = [Math.cos(a) * Math.cos(e), Math.sin(e), Math.sin(a) * Math.cos(e)]; flower(K, x + d[0] * r, y + r * 0.4 + d[1] * r * 0.8, z + d[2] * r, r * 0.24, cols[i % cols.length], d); }
}
/** Coconut palm. */
export function palm(K, x, y, z, h, lean = 0.4, a = 0, Fl = K.flora) {
  const dx = Math.cos(a) * lean, dz = Math.sin(a) * lean, r = 0.06 + h * 0.035;
  const pts = curve([[x, y, z], [x + dx * 0.15, y + h * 0.4, z + dz * 0.15], [x + dx * 0.55, y + h * 0.75, z + dz * 0.55], [x + dx, y + h, z + dz]], 12);
  K.m(0xa88a68, 0, 'wood'); K.tube(pts, (t) => r * (1.3 - t * 0.6) * (1 + 0.08 * Math.sin(t * 40)), 7, { k: (t) => 0.85 + 0.15 * Math.sin(t * 40) });
  const [tx, ty, tz] = pts[12], n = cnt(10, 7);
  const cr = Math.min(r, 0.13); K.m(0x6a4a30); for (let i = 0; i < 3; i++) K.ball(tx + Math.cos(i * 2.1) * cr, ty - cr, tz + Math.sin(i * 2.1) * cr, cr * 0.9, cr, cr * 0.9, 6, 4);
  for (let i = 0; i < n; i++) { Fl.use(i % 2 ? 'fern' : 'green'); const len = (h > 3 ? h * 0.42 : h * 0.5 + 0.3) + K.R() * 0.06 * h; Fl.frond(tx, ty, tz, (i / n) * TAU + K.R() * 0.4, len, len * 0.3, 0.5 + (i % 3) * 0.3, 1.6 - (i % 3) * 0.2, { sw: 0.05 }); }
}
export function bamboo(K, x, y, z, h, n = 5, spread = 0.25) {
  for (let i = 0; i < n; i++) {
    const a = i * 2.4, d = spread * Math.sqrt((i + 0.5) / n), bx = x + Math.cos(a) * d, bz = z + Math.sin(a) * d, hh = h * K.rnd(0.75, 1.05), lx = Math.cos(a) * 0.15, lz = Math.sin(a) * 0.15;
    K.m(K.vary(0x7aa848, 0.12), F.gloss); K.rod([bx, y, bz], [bx + lx, y + hh, bz + lz], 0.04, 0.03, 6);
    if (!lo) { K.m(0xc8d890); for (let t = 0.15; t < 1; t += 0.18) K.cyl(bx + lx * t, y + hh * t, bz + lz * t, 0.046, 0.046, 0.025, 6, { b: 0 }); }
    for (let j = 0; j < 4; j++) leaf(K, bx + lx, y + hh * (0.7 + j * 0.09), bz + lz, a + j * 1.7, 0.5, 0.1, 0.5, 0.8, j % 2 ? 0x5aa040 : 0x86c050, 0.04);
  }
}
export function lavender(K, x, y, z, r = 0.3, n = 16, h = 0.5) {
  for (let i = 0; i < 7; i++) leaf(K, x, y, z, i * 0.9, r * 1.2, 0.07, 0.9, 0.6, 0x7a9a80, 0.02);
  const m = cnt(n, 8);
  for (let i = 0; i < m; i++) {
    const a = i * 2.4, d = r * Math.sqrt((i + 0.5) / m), tx = x + Math.cos(a) * d, tz = z + Math.sin(a) * d, ty = y + h * (1 - (d / r) * 0.3) * K.rnd(0.85, 1.1);
    K.m(0x6a8a70); K.sway = 0.015; K.rod([x + Math.cos(a) * d * 0.3, y, z + Math.sin(a) * d * 0.3], [tx, ty, tz], 0.008, 0.008, 3, { top: false });
    K.m(K.vary(i % 3 ? 0x9a78e0 : 0xb898f0, 0.1), F.leaf); K.lathe(tx, ty - 0.06, tz, [[0.015, 0, 0.8], [0.04, 0.05], [0.035, 0.14], [0, 0.22, 1.2]], 5, { crease: -1 });
    K.sway = 0;
  }
}
export function lily(K, x, y, z, r, col = 0xfff8f4) {
  for (let i = 0; i < 6; i++) leaf(K, x, y, z, i * 1.047, r, r * 0.55, 0.9, 0.7, col, 0.01);
  K.m(0xf0a040); K.cyl(x, y, z, r * 0.08, r * 0.12, r * 0.6, 4, { b: 0 });
}
export function lilies(K, x, y, z, s = 1, col = 0xfff8f4, vaseCol = 0x6a5a98) {
  K.push(x, y, z, 0, 0, 0, s);
  K.m(vaseCol, F.gloss); K.lathe(0, 0, 0, [[0.08, 0, 0.8], [0.13, 0.12], [0.1, 0.26], [0.06, 0.34], [0.09, 0.4], [0, 0.36, 0.5]], 12, { crease: 0.2 });
  for (let i = 0; i < 6; i++) leaf(K, 0, 0.38, 0, i * 1.05, 0.35, 0.08, 1.0, 0.7, PAL.leaf, 0.01);
  for (let i = 0; i < 5; i++) { const a = i * 1.3, d = i ? 0.16 : 0, p = [Math.cos(a) * d, 0.85 - d * 0.8, Math.sin(a) * d]; K.m(PAL.leafDark); K.rod([0, 0.36, 0], p, 0.01, 0.01, 3, { top: false }); lily(K, ...p, 0.13, col); }
  K.pop();
}
export function hibiscus(K, x, y, z, r, col, d = [0, 0.6, 1]) {
  flower(K, x, y, z, r, col, d, 5);
  K.m(0xffd040); K.rod([x, y, z], [x + d[0] * r * 0.7, y + d[1] * r * 0.7, z + d[2] * r * 0.7], r * 0.07, r * 0.1, 4);
}
export function tropical(K, x, y, z, s = 1, cols = [0xff4a5a, 0xffa030, 0xff70a0]) {
  K.flora.broadleaf(x, y, z, s);
  for (let i = 0; i < 6; i++) { const a = i * 1.1 + 0.3; hibiscus(K, x + Math.cos(a) * 0.4 * s, y + (0.45 + (i % 3) * 0.15) * s, z + Math.sin(a) * 0.4 * s, 0.14 * s, cols[i % cols.length], [Math.cos(a) * 0.7, 0.7, Math.sin(a) * 0.7]); }
}
export function cycad(K, x, y, z, h) {
  K.m(0x8a6a50, 0, 'wood'); K.tube(curve([[x, y, z], [x + 0.03, y + h * 0.5, z], [x + 0.06, y + h, z]], 10), (t) => (0.15 - t * 0.04) * (1 + 0.15 * Math.sin(t * 30)), 8, { cap: true });
  const n = cnt(11, 8);
  for (let i = 0; i < n; i++) { K.flora.use(i % 2 ? 'cool' : 'fern'); const len = 0.75 + K.R() * 0.2; K.flora.frond(x + 0.06, y + h - 0.03, z, i * 2.4, len, len * 0.28, 0.5 + (i / n) * 0.8, 1.4 - (i / n) * 0.5); }
}

// ---------------------------------------------------------------- harbor
export function anchor(K, x, y, z, s = 1, col = IRON, rz = 0) {
  K.push(x, y, z, 0, 0, rz, s); K.m(col, F.metal);
  K.rod([0, -0.5, 0], [0, 0.5, 0], 0.05, 0.04, 8); K.torus(0, 0.6, 0, 0.1, 0.03, 12, 5);
  K.rod([-0.28, 0.32, 0], [0.28, 0.32, 0], 0.035, 0.035, 6, { bottom: true }); for (const d of [-1, 1]) K.ball(d * 0.29, 0.32, 0, 0.055);
  K.tube(arcPts(0, -0.08, 0, 0.44, PI * 1.08, PI * 1.92, 12), (t) => 0.035 + 0.025 * Math.sin(t * PI), 6);
  for (const d of [-1, 1]) K.extrude([[d * 0.44, -0.02], [d * 0.56, -0.26], [d * 0.3, -0.24]], -0.03, 0.03, { b: 0.01 });
  K.ball(0, -0.52, 0, 0.08);
  K.pop();
}
export function shipWheel(K, x, y, z, r, col = 0x9a5a34) {
  K.m(col, F.gloss, 'wood'); K.torus(x, y, z, r * 0.72, r * 0.07, seg(24, 16), 6);
  for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU, c = Math.cos(a), s = Math.sin(a); K.rod([x, y, z], [x + c * r, y + s * r, z], r * 0.04, r * 0.05, 5); K.ball(x + c * r, y + s * r, z, r * 0.065, r * 0.065, r * 0.065, 6, 4); }
  K.m(GOLD, F.metal); K.disc(x, y, z - r * 0.06, r * 0.18, r * 0.14, 14, { back: true }); K.torus(x, y, z + r * 0.05, r * 0.72, r * 0.025, seg(24, 16), 4);
}
export function lifeRing(K, x, y, z, r, col = 0xf06a30) {
  for (let i = 0; i < 8; i++) { K.m(i % 2 ? 0xfaf6ee : col, F.gloss); K.tube(arcPts(x, y, z, r, (i / 8) * TAU, ((i + 1) / 8) * TAU, 4), r * 0.28, 8); }
  K.m(ROPE, 0, 'rope'); K.torus(x, y, z, r * 1.3, r * 0.05, 20, 4);
}
export function porthole(B, x, y, r, view, k = 1.15) {
  const K = B.K;
  K.m(0x8a5a30, F.metal); K.disc(x, y, 0, r + 0.2, 0.06, 32);
  B.decalPoly(view, circlePts(r, 28).map(([a, b]) => [x + a, y + b]), 0.07, 2, k);
  K.m(GOLD, F.metal); K.torus(x, y, 0.1, r + 0.07, 0.09, seg(32, 20), 8);
  for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU; K.ball(x + Math.cos(a) * (r + 0.07), y + Math.sin(a) * (r + 0.07), 0.19, 0.03, 0.03, 0.02, 6, 4); }
}
export function barrel(K, x, y, z, s = 1, col = 0xa8703e) {
  K.push(x, y, z, K.R() * 3, 0, 0, s);
  K.m(col, 0, 'planks'); K.lathe(0, 0, 0, [[0.26, 0, 0.75], [0.32, 0.2], [0.34, 0.4], [0.32, 0.6], [0.26, 0.8], [0.23, 0.8], [0.22, 0.76, 0.8], [0, 0.76, 0.9]], seg(14, 10), { crease: 0.3 });
  K.m(IRON, F.metal); for (const [yy, r] of [[0.14, 0.31], [0.62, 0.322]]) K.lathe(0, yy, 0, [[r + (yy < 0.4 ? -0.005 : 0.004), 0], [r + (yy < 0.4 ? 0.014 : -0.012), 0.05]], seg(14, 10));
  K.pop();
}
export function crate(K, x, y, z, s, ry = 0, col = 0xc09060, mark) {
  K.push(x, y, z, ry);
  K.m(col, 0, 'planks'); K.box(0, s / 2, 0, s * 0.94, s * 0.94, s * 0.94, { ao: 0.3, skip: 'y', b: 0.01 });
  K.m(mul(col, 0.78), 0, 'wood'); const e = s * 0.45, t = s * 0.11;
  for (const a of [-1, 1]) for (const b of [-1, 1]) { K.box(a * e, s / 2, b * e, t, s, t, { b: 0, skip: 'y' }); K.box(0, s / 2 + a * e, b * e, s, t, t * 0.98, { b: 0 }); K.box(a * e, s / 2 + b * e, 0, t * 0.98, t * 0.98, s, { b: 0 }); }
  if (!lo) K.beam([-e * 0.9, s * 0.1, s * 0.48], [e * 0.9, s * 0.9, s * 0.48], 0.03, t * 0.8, { b: 0 });
  if (mark) { K.m(mark); K.box(s * 0.2, s * 0.3, s * 0.475, s * 0.25, s * 0.16, 0.01, { b: 0 }); }
  K.pop();
}
export function ropeCoil(K, x, y, z, r = 0.25, n = 4) {
  K.m(ROPE, 0, 'rope');
  for (let i = 0; i < n; i++) K.ring(x + (i % 2) * 0.01, y + 0.035 + i * 0.06, z, r - (i === n - 1 ? 0.05 : 0), 0.038, seg(16, 10), 5);
  K.ring(x, y + 0.035, z, r * 0.6, 0.038, 12, 5);
}
/** Hull along X, bow at +X. */
export function hull(K, len, wid, dep, col, o = {}) {
  const n = 12, pts = Array.from({ length: n + 1 }, (_, i) => [(-0.5 + i / n) * len, 0, 0]);
  K.m(col, o.fx ?? F.gloss);
  K.loft(pts, (t) => { const k = t > 0.5 ? Math.sqrt(Math.max(0.02, 1 - ((t - 0.5) * 2) ** 2)) : 0.7 + 0.3 * Math.sin(t * PI); return [(wid / 2) * k, dep * (0.75 + 0.25 * k), (t > 0.7 ? (t - 0.7) * dep * 0.8 : 0) + (o.lift || 0)]; }, o.n || 12, { cap: true, shape: (c, s) => [c, s > 0 ? s * 0.08 : s], ao: 0.25, ...o });
}
/** Model ocean liner, about 1.6 m long at s = 1. */
export function liner(K, x, y, z, s = 1, ry = 0) {
  K.push(x, y, z, ry, 0, 0, s);
  K.m(WALNUT, 0, 'wood'); K.block(0, 0, 0, 1.3, 0.05, 0.36, 0.04);
  K.m(GOLD, F.metal); for (const d of [-0.4, 0.4]) K.cyl(d, 0.05, 0, 0.03, 0.02, 0.14, 6);
  K.push(0, 0.36, 0); hull(K, 1.7, 0.36, 0.22, 0x2c3c68); K.push(0, -0.13, 0); hull(K, 1.62, 0.3, 0.1, 0xd8483a); K.pop();
  K.m(0xd8b080, 0, 'planks'); K.block(0, 0.005, 0, 1.4, 0.02, 0.3, 0.1, { b: 0 });
  K.m(0xfaf6ee, F.gloss); K.block(-0.05, 0.02, 0, 1.15, 0.12, 0.28, 0.08, { b: 0.01 }); K.block(-0.02, 0.14, 0, 0.85, 0.1, 0.22, 0.07, { b: 0.01 });
  K.m(0x3a5a88, F.gloss); K.block(-0.05, 0.06, 0, 1.16, 0.04, 0.29, 0.08, { b: 0 }); K.block(-0.02, 0.17, 0, 0.86, 0.035, 0.23, 0.07, { b: 0 });
  for (const d of [-0.28, 0, 0.28]) { K.push(d, 0.24, 0, 0, 0, 0.12); K.m(0xf07a30, F.gloss); K.cyl(0, 0, 0, 0.065, 0.06, 0.22, 10, { b: 0 }); K.m(0x2c3450); K.cyl(0, 0.2, 0, 0.063, 0.062, 0.06, 10, { b: 0 }); K.pop(); }
  K.m(0xfaf6ee); for (const d of [-0.68, 0.66]) K.cyl(d, 0, 0, 0.012, 0.008, 0.5, 4);
  K.m(0xf07a30, F.cloth); K.face([[0.66, 0.5, 0], [0.66, 0.42, 0], [0.54, 0.46, 0]], [0, 0, 1]);
  K.pop(); K.pop();
}
export function sailboat(K, x, y, z, s = 1, ry = 0, col = 0xc8503a, sailCol = 0xfff6e8) {
  K.push(x, y, z, ry, 0, 0, s);
  K.push(0, 0.3, 0); hull(K, 2.4, 0.9, 0.4, col); K.m(0xc8a070, 0, 'planks'); K.block(0, 0.02, 0, 1.8, 0.03, 0.7, 0.3, { b: 0 }); K.pop();
  K.m(WALNUT, 0, 'wood'); K.cyl(0.1, 0.3, 0, 0.05, 0.035, 3.0, 6); K.rod([0.1, 0.8, 0], [-1.1, 0.8, 0], 0.03, 0.03, 5);
  K.m(sailCol, F.cloth, 'cloth');
  K.grid(4, 5, (u, v) => [0.05 - u * 1.15 * (1 - v), 0.85 + v * 2.35, 0.12 * Math.sin(u * PI) * (1 - v)], { two: true });
  K.grid(3, 4, (u, v) => [0.18 + u * 0.95 * (1 - v), 0.7 + v * 2.1, 0.1 * Math.sin(u * PI) * (1 - v)], { two: true });
  K.pop();
}
export function lighthouse(K, x, y, z, s = 1) {
  K.push(x, y, z, 0, 0, 0, s);
  const n = seg(16, 10);
  for (let i = 0; i < 5; i++) { const r0 = 0.3 - i * 0.025; K.m(i % 2 ? 0xe0483a : 0xfaf6ee, F.gloss); K.lathe(0, i * 0.24, 0, [[r0, 0, i ? 1 : 0.8], [r0 - 0.025, 0.24]], n); }
  K.m(IRON, F.metal); K.cyl(0, 1.2, 0, 0.25, 0.25, 0.05, n, { bottom: true }); K.ring(0, 1.36, 0, 0.24, 0.012, n, 4);
  for (let i = 0; i < 8; i++) K.cyl(Math.cos(i * 0.785) * 0.24, 1.25, Math.sin(i * 0.785) * 0.24, 0.01, 0.01, 0.11, 3, { top: false });
  K.e(0xffe090, 1.8); K.cyl(0, 1.25, 0, 0.13, 0.13, 0.22, 10, { top: false });
  K.m(0xc83a34, F.gloss); K.lathe(0, 1.47, 0, [[0.18, 0], [0.12, 0.1], [0.02, 0.2], [0, 0.28]], n);
  K.m(0x2c3c68); K.box(0, 0.12, 0.29, 0.12, 0.22, 0.04, { b: 0 });
  K.pop();
}
export function bollard(K, x, y, z, s = 1) { K.m(IRON, F.metal); K.push(x, y, z, 0, 0, 0, s); K.lathe(0, 0, 0, [[0.22, 0], [0.2, 0.06], [0.13, 0.1], [0.12, 0.4], [0.19, 0.46], [0.17, 0.54], [0, 0.56]], 10); K.pop(); }
export function telescope(K, x, y, z, s = 1, ry = 0) {
  K.push(x, y, z, ry, 0, 0, s);
  K.m(WALNUT, 0, 'wood'); for (let i = 0; i < 3; i++) { const a = i * 2.094; K.rod([Math.cos(a) * 0.35, 0, Math.sin(a) * 0.35], [0, 1.15, 0], 0.025, 0.03, 5); }
  K.m(GOLD, F.metal); K.ball(0, 1.18, 0, 0.06);
  K.push(0, 1.28, 0, 0, 0, 0.35);
  K.rod([-0.5, 0, 0], [0.1, 0, 0], 0.045, 0.06, 10, { bottom: true }); K.rod([0.05, 0, 0], [0.6, 0, 0], 0.075, 0.085, 10, { bottom: true });
  K.m(0x2c3c68, F.gloss); K.rod([0.15, 0, 0], [0.45, 0, 0], 0.082, 0.086, 10);
  K.e(0x90d0ff, 1.1, F.soft); K.rod([0.6, 0, 0], [0.61, 0, 0], 0.07, 0.07, 10);
  K.pop(); K.pop();
}
export function oars(K, x, y, z, s = 1, col = 0x2f5a9a) {
  for (const d of [-1, 1]) {
    K.push(x, y, z + d * 0.02, 0, 0, d * 0.6, s);
    K.m(0xc89868, 0, 'wood'); K.cyl(0, -0.9, 0, 0.03, 0.03, 1.4, 6, { bottom: true });
    K.m(col, F.gloss); K.extrude([[-0.03, 0.4], [0.03, 0.4], [0.11, 0.6], [0.11, 1.0], [0, 1.06], [-0.11, 1.0], [-0.11, 0.6]], -0.015, 0.015, { b: 0.005 });
    K.m(0xfaf6ee); K.box(0, 0.8, 0, 0.225, 0.08, 0.04, { b: 0 });
    K.pop();
  }
}

// ---------------------------------------------------------------- trail and tunnel
export function campLantern(K, x, y, z, s = 1, col = 0x3f7a78, glow = 0xffc060) {
  K.push(x, y, z, 0, 0, 0, s);
  K.m(col, F.gloss); K.lathe(0, 0, 0, [[0.12, 0], [0.12, 0.06], [0.08, 0.1], [0, 0.1]], 10);
  K.e(glow, 1.7); K.ball(0, 0.2, 0, 0.085, 0.11, 0.085, 10, 6, { ao: 0 });
  K.m(col, F.gloss); K.lathe(0, 0.29, 0, [[0, 0], [0.12, 0], [0.05, 0.08], [0.04, 0.12], [0, 0.12]], 10);
  K.m(IRON, F.metal); for (const d of [-1, 1]) K.rod([d * 0.11, 0.06, 0], [d * 0.11, 0.3, 0], 0.012, 0.012, 4);
  K.torus(0, 0.4, 0, 0.08, 0.01, 8, 3, PI);
  K.pop();
}
export function helmet(K, x, y, z, s = 1, col = 0xf0b030, ry = 0) {
  K.push(x, y, z, ry, 0, 0, s);
  K.m(col, F.gloss); K.lathe(0, 0, 0, [[0.2, 0], [0.2, 0.02], [0.16, 0.03], [0.15, 0.1], [0.1, 0.17], [0, 0.19]], 12, { crease: 0.3 });
  K.m(IRON, F.metal); K.disc(0, 0.1, 0.12, 0.05, 0.06, 10); K.e(0xfff0b0, 1.8); K.disc(0, 0.1, 0.18, 0.038, 0.01, 10);
  K.pop();
}
export function backpack(K, x, y, z, s = 1, col = 0xe08a40, col2 = 0x5a8a60, ry = 0) {
  K.push(x, y, z, ry, 0, 0, s);
  K.m(col, F.cloth, 'cloth'); K.puff(0, 0.36, 0, 0.52, 0.72, 0.38, 0.4, 12); K.m(mul(col, 0.8), F.cloth, 'cloth'); K.puff(0, 0.66, 0.04, 0.5, 0.18, 0.4, 0.4, 10);
  K.m(col2, F.cloth, 'cloth'); K.puff(0, 0.26, 0.2, 0.36, 0.3, 0.14, 0.4, 10); for (const d of [-1, 1]) K.puff(d * 0.28, 0.25, 0, 0.1, 0.26, 0.22, 0.4, 8);
  K.m(0x5a4030); for (const d of [-1, 1]) K.box(d * 0.12, 0.5, 0.2, 0.04, 0.3, 0.03, { b: 0 });
  K.m(0x6a90c0, F.cloth, 'cloth'); K.rod([-0.34, 0.84, -0.02], [0.34, 0.84, -0.02], 0.12, 0.12, 10, { bottom: true });
  K.pop();
}
export function pickaxe(K, x, y, z, s = 1, rz = 0) {
  K.push(x, y, z, 0, 0, rz, s);
  K.m(0xb88858, 0, 'wood'); K.cyl(0, -0.5, 0, 0.025, 0.03, 1.0, 6, { bottom: true });
  K.m(0x8a90a0, F.metal); K.tube(arcPts(0, 0.05, 0, 0.45, PI * 0.25, PI * 0.75, 8), (t) => 0.008 + 0.04 * Math.sin(t * PI), 6);
  K.pop();
}
export function mineCart(K, x, y, z, s = 1, ry = 0, ore = 0xf0b040) {
  K.push(x, y, z, ry, 0, 0, s);
  K.m(IRON, F.metal); for (const d of [-0.28, 0.28]) K.box(0, 0.06, d, 1.7, 0.05, 0.05, { b: 0 });
  K.m(WALNUT, 0, 'wood'); for (let i = 0; i < 6; i++) K.box(-0.75 + i * 0.3, 0.02, 0, 0.14, 0.04, 0.75, { b: 0 });
  K.m(IRON, F.metal); for (const a of [-0.3, 0.3]) for (const d of [-0.3, 0.26]) K.disc(a, 0.22, d, 0.14, 0.05, 12, { back: true });
  K.m(0x6a7078, F.metal);
  K.push(0, 0.28, 0, PI / 4, 0, 0, [1.25, 1, 0.85]); K.lathe(0, 0, 0, [[0, 0], [0.4, 0, 0.7], [0.52, 0.5], [0.48, 0.5], [0.4, 0.3, 0.5]], 4, { crease: 2 }); K.pop();
  K.m(0x8a5a3a, 0, 'wood'); for (const d of [-1, 1]) K.rbox(0, 0.55, d * 0.29, 0.8, 0.36, 0.03, d * 0.14, 0, 0, { b: 0.01 });
  for (let i = 0; i < 6; i++) stone(K, -0.28 + (i % 3) * 0.28, 0.66 + (i > 2 ? 0.05 : 0), (i % 2 ? 0.08 : -0.08), 0.17, 0x7a7480, 0.9, i % 4);
  for (let i = 0; i < 5; i++) gem(K, -0.25 + i * 0.12, 0.78, (i % 2) * 0.1 - 0.05, 0.05, 0.2 + (i % 3) * 0.06, ore, (i % 2 ? 0.3 : -0.3), (i - 2) * 0.15, 1.2);
  K.pop();
}
export function logStack(K, x, y, z, s = 1) {
  K.push(x, y, z, 0, 0, 0, s);
  [[-0.24, 0.12], [0, 0.12], [0.24, 0.12], [-0.12, 0.32], [0.12, 0.32], [0, 0.52]].forEach(([a, b], i) => {
    const o = (i % 2) * 0.05;
    K.m(0x7a5440, 0, 'wood'); K.rod([a, b, -0.35 + o], [a, b, 0.35 + o], 0.12, 0.12, 8, { top: false });
    K.m(0xe0b888, 0, 'endgrain'); K.disc(a, b, 0.34 + o, 0.105, 0.015, 8, { b: 0 });
  });
  K.pop();
}
export function shrooms(K, x, y, z, s = 1, col = 0x70e0c0) {
  for (let i = 0; i < 5; i++) {
    const a = i * 2.4, d = i ? 0.16 * s : 0, h = (i ? 0.12 + (i % 3) * 0.07 : 0.32) * s, px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d;
    K.m(0xe8e0d0); K.cyl(px, y, pz, 0.025 * s, 0.02 * s, h, 5, { top: false });
    K.e(col, 1.2, F.soft); K.lathe(px, y + h - 0.02 * s, pz, [[0, 0, 0.7], [0.1 * s, 0], [0.08 * s, 0.05 * s], [0, 0.08 * s, 1.2]], 8, { crease: 0.3 });
  }
}
export function crystals(K, x, y, z, s, col, rock = 0x6a6470, n = 7) {
  stone(K, x, y - 0.1 * s, z, 0.32 * s, rock, 0.7, 1);
  gem(K, x, y + 0.1 * s, z, 0.11 * s, 0.8 * s, col, 0.05, 0.05, 1.25);
  for (let i = 0; i < n; i++) { const a = i * 2.4, t = 0.4 + (i % 2) * 0.25; gem(K, x + Math.cos(a) * 0.14 * s, y + 0.08 * s, z + Math.sin(a) * 0.12 * s, (0.06 + (i % 3) * 0.015) * s, (0.35 + ((i * 7) % 5) * 0.07) * s, col, Math.sin(a) * t, -Math.cos(a) * t, 1.15); }
}

// ---------------------------------------------------------------- lavender
export function paperLantern(K, x, y, z, s = 1, col = 0xffc080, cap = 0x3a2e48, k = 1.15) {
  K.push(x, y, z, 0, 0, 0, s);
  K.e(col, k, F.soft);
  const prof = []; for (let i = 0; i <= 8; i++) { const t = i / 8; prof.push([0.09 + 0.13 * Math.sin(t * PI) ** 0.7, -0.26 + t * 0.52, i % 2 ? 0.82 : 1.05]); }
  K.lathe(0, 0, 0, prof, seg(12, 8), { crease: -1 });
  K.m(cap); K.cyl(0, 0.25, 0, 0.1, 0.1, 0.05, 8); K.cyl(0, -0.3, 0, 0.1, 0.1, 0.05, 8, { bottom: true });
  K.pop();
}
export function hangLantern(K, x, y, z, top, s, col, cap) { K.m(cap || IRON); K.rod([x, y + 0.28 * s, z], [x, top, z], 0.01, 0.01, 3, { top: false }); paperLantern(K, x, y, z, s, col, cap); }
export function candle(K, x, y, z, h = 0.25, r = 0.05, col = 0xfff4e4, flame = 0xffb050) {
  K.m(col, F.soft); K.cyl(x, y, z, r, r, h, 8, { b: 0.01, k0: 0.8 });
  K.e(flame, 2.0); K.lathe(x, y + h + 0.01, z, [[0, 0], [r * 0.45, r * 0.5], [r * 0.3, r * 1.1], [0, r * 1.9]], 6, { crease: -1 });
}
export function candles(K, x, y, z, s = 1, col = 0xfff4e4, flame) {
  K.m(GOLD, F.metal); K.cyl(x, y, z, 0.24 * s, 0.26 * s, 0.03, 14);
  [[0, 0, 0.4], [0.13, 0.06, 0.26], [-0.12, 0.08, 0.2], [-0.05, -0.13, 0.32], [0.1, -0.12, 0.16], [0.02, 0.16, 0.12]].forEach(([a, b, h]) => candle(K, x + a * s, y + 0.03, z + b * s, h * s, 0.05 * s, col, flame));
}
export function stoneLantern(K, x, y, z, s = 1, col = 0xa8a4b4, glow = 0xffc070) {
  K.push(x, y, z, 0, 0, 0, s); K.m(col, 0, 'stone');
  K.lathe(0, 0, 0, [[0.34, 0, 0.7], [0.32, 0.12], [0.14, 0.22], [0.12, 0.8], [0.3, 0.9], [0.32, 1.0], [0, 1.0]], 6, { crease: 0.5 });
  for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; K.cyl(Math.cos(a) * 0.2, 1.0, Math.sin(a) * 0.2, 0.035, 0.035, 0.32, 4, { top: false }); }
  K.lathe(0, 1.3, 0, [[0, 0], [0.46, 0.02], [0.48, 0.08], [0.24, 0.18], [0.08, 0.32], [0.1, 0.38], [0.06, 0.46], [0, 0.52]], 6, { crease: 0.5 });
  K.e(glow, 1.6); K.cyl(0, 1.02, 0, 0.15, 0.15, 0.26, 6, { b: 0 });
  K.pop();
}
export function andon(K, x, y, z, s = 1, col = 0xffe0b0) {
  K.push(x, y, z, 0, 0, 0, s);
  K.m(0x4a3440, 0, 'wood'); for (const a of [-1, 1]) for (const b of [-1, 1]) K.box(a * 0.18, 0.55, b * 0.18, 0.04, 1.1, 0.04, { b: 0 });
  for (const yy of [0.3, 0.7, 1.08]) K.box(0, yy, 0, 0.4, 0.03, 0.4, { b: 0 });
  K.e(col, 1.2, F.soft); K.box(0, 0.69, 0, 0.35, 0.76, 0.35, { b: 0 });
  K.m(0x4a3440); for (const a of [-1, 1]) { K.box(0, 0.69, a * 0.18, 0.02, 0.78, 0.02, { b: 0 }); K.box(a * 0.18, 0.69, 0, 0.02, 0.78, 0.02, { b: 0 }); }
  K.pop();
}
export function incense(K, x, y, z, s = 1) {
  K.push(x, y, z, 0, 0, 0, s);
  K.m(0x8a7a50, F.metal); for (let i = 0; i < 3; i++) K.ball(Math.cos(i * 2.1) * 0.12, 0.04, Math.sin(i * 2.1) * 0.12, 0.04);
  K.lathe(0, 0.05, 0, [[0, 0], [0.16, 0.04], [0.2, 0.14], [0.16, 0.22], [0.18, 0.24], [0.1, 0.3], [0.03, 0.34], [0.04, 0.38], [0, 0.42]], 12, { crease: 0.4 });
  K.e(0xc8a0ff, 1.5); K.lathe(0, 0.05, 0, [[0.155, 0.255], [0.125, 0.28]], 12);
  K.pop();
}
export function shoji(K, x, y0, w, h, z = 0.14, col = 0x5a4050, nx = 4, ny = 6) {
  K.m(col, 0, 'wood');
  for (let i = 0; i <= nx; i++) K.box(x - w / 2 + (w * i) / nx, y0 + h / 2, z, i % nx ? 0.025 : 0.07, h, 0.04, { b: 0 });
  for (let j = 0; j <= ny; j++) K.box(x, y0 + (h * j) / ny, z, w, j % ny ? 0.025 : 0.07, 0.04, { b: 0 });
}

// ---------------------------------------------------------------- garden city
export const RAINBOW = [0xf0605a, 0xf8a040, 0xf8d850, 0x68c878, 0x58a0e8, 0xa080e0];
export function teapot(K, x, y, z, s = 1, col = 0xf8f4ec, trim = GOLD) {
  K.push(x, y, z, 0.3, 0, 0, s);
  K.m(col, F.gloss); K.lathe(0, 0, 0, [[0.08, 0], [0.14, 0.06], [0.15, 0.12], [0.11, 0.19], [0.07, 0.21], [0.06, 0.24], [0, 0.26]], 12, { crease: 0.2 });
  K.tube(curve([[0.12, 0.08, 0], [0.2, 0.12, 0], [0.25, 0.22, 0]], 5), (t) => 0.035 - t * 0.018, 6);
  K.push(-0.14, 0.12, 0, 0, 0, PI / 2); K.torus(0, 0, 0, 0.07, 0.015, 8, 4, PI); K.pop();
  K.m(trim, F.metal); K.ball(0, 0.27, 0, 0.025); K.lathe(0, 0, 0, [[0.153, 0.1], [0.153, 0.13]], 12);
  K.pop();
}
export function teacup(K, x, y, z, s = 1, col = 0xf8f4ec) {
  K.push(x, y, z, 0, 0, 0, s);
  K.m(col, F.gloss); K.cyl(0, 0, 0, 0.06, 0.09, 0.015, 10, { b: 0 }); K.lathe(0, 0.015, 0, [[0.03, 0], [0.06, 0.04], [0.065, 0.08]], 10);
  K.m(0xa8b850); K.lathe(0, 0.085, 0, [[0.06, 0], [0, 0]], 10);
  K.pop();
}
export function cakeStand(K, x, y, z, s = 1) {
  K.push(x, y, z, 0, 0, 0, s);
  K.m(GOLD, F.metal); K.cyl(0, 0, 0, 0.015, 0.015, 0.5, 5); K.ball(0, 0.52, 0, 0.03);
  [0.24, 0.18, 0.12].forEach((r, i) => {
    const yy = 0.06 + i * 0.16; K.m(0xfaf6f0, F.gloss); K.cyl(0, yy, 0, r, r, 0.015, 14, { b: 0, bottom: true });
    const n = 6 - i * 2; for (let j = 0; j < n; j++) { const a = (j / n) * TAU + i; K.m([0xf4a0b8, 0xa8d8a0, 0xf8d880, 0xc8a8e8][(i + j) % 4], F.soft); K.cyl(Math.cos(a) * r * 0.65, yy + 0.015, Math.sin(a) * r * 0.65, 0.04, 0.04, 0.045, 8, { b: 0.015 }); }
  });
  K.pop();
}
export function gift(K, x, y, z, w, h, d, col, rib = GOLD, ry = 0) {
  K.push(x, y, z, ry);
  K.m(col, F.gloss); K.box(0, h / 2, 0, w, h, d, { b: 0.012, ao: 0.2, skip: 'y' });
  K.m(mul(col, 1.1), F.gloss); K.box(0, h - h * 0.1, 0, w + 0.02, h * 0.22, d + 0.02, { b: 0.01 });
  K.m(rib, F.gloss); const t = Math.min(w, d) * 0.16; K.box(0, h / 2 + 0.005, 0, t, h + 0.015, d + 0.03, { b: 0 }); K.box(0, h / 2 + 0.005, 0, w + 0.03, h + 0.015, t, { b: 0 });
  for (const s of [-1, 1]) { K.push(s * t * 0.9, h + t * 0.5, 0, 0, 0, s * 0.4); K.ball(0, 0, 0, t * 1.1, t * 0.6, t * 0.5, 6, 4); K.pop(); }
  K.pop();
}
export function rainbowArch(K, x, y, z, r, t = 0.06) { RAINBOW.forEach((c, i) => { K.m(c, F.gloss); K.torus(x, y, z, r - i * t * 1.7, t, seg(20, 12), 6, PI); }); }
export function fountain(K, x, y, z, s = 1) {
  K.push(x, y, z, 0, 0, 0, s); const n = seg(20, 12);
  K.m(MARBLE, F.marble); K.lathe(0, 0, 0, [[0.4, 0, 0.8], [0.42, 0.1], [0.2, 0.2], [0.16, 0.5], [0.45, 0.68], [0.48, 0.8], [0.42, 0.8], [0.4, 0.72, 0.7], [0, 0.72]], n, { crease: 0.4 });
  K.lathe(0, 0.72, 0, [[0.1, 0], [0.07, 0.4], [0.26, 0.5], [0.27, 0.56], [0.22, 0.56], [0, 0.52]], n, { crease: 0.4 });
  K.lathe(0, 1.25, 0, [[0.05, 0], [0.04, 0.2], [0.08, 0.26], [0, 0.36]], 8);
  K.e(0x70d0e8, 1.0, F.soft); K.lathe(0, 0.77, 0, [[0.42, 0], [0, 0]], n); K.lathe(0, 1.265, 0, [[0.23, 0], [0, 0]], n);
  K.e(0xc8f4ff, 1.1, F.soft); for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU, c = Math.cos(a), d = Math.sin(a); K.tube(curve([[c * 0.25, 1.27, d * 0.25], [c * 0.33, 1.15, d * 0.33], [c * 0.36, 0.78, d * 0.36]], 6), 0.015, 4); }
  K.pop();
}
export function perfume(K, x, y, z, s, col, i = 0) {
  K.push(x, y, z, 0, 0, 0, s); K.m(col, F.gloss);
  if (i % 3 === 0) K.ball(0, 0.09, 0, 0.09, 0.09, 0.06, 10, 6); else if (i % 3 === 1) K.block(0, 0, 0, 0.13, 0.18, 0.08, 0.02, { seg: 1, b: 0.01 }); else K.lathe(0, 0, 0, [[0.06, 0], [0.09, 0.08], [0.03, 0.18]], 6, { crease: 2 });
  K.m(GOLD, F.metal); K.cyl(0, 0.17, 0, 0.025, 0.035, 0.07, 6, { b: 0 });
  K.pop();
}

// ---------------------------------------------------------------- safari
export function pithHelmet(K, x, y, z, s = 1, ry = 0) {
  K.push(x, y, z, ry, 0, 0, s);
  K.m(0xe8d8a8, F.cloth, 'cloth'); K.push(0, 0, 0, 0, 0, 0, [1, 1, 1.2]); K.lathe(0, 0, 0, [[0.27, -0.03, 0.8], [0.17, 0.04], [0.16, 0.14], [0.1, 0.22], [0, 0.25]], 14, { crease: 0.3 });
  K.m(0x7a5a38); K.lathe(0, 0, 0, [[0.175, 0.04], [0.17, 0.09]], 14); K.pop(); K.pop();
}
export function binoculars(K, x, y, z, s = 1, ry = 0) {
  K.push(x, y, z, ry, 0, 0, s);
  for (const d of [-1, 1]) { K.m(0x3a4040, F.gloss); K.rod([d * 0.07, 0.06, -0.1], [d * 0.08, 0.06, 0.12], 0.04, 0.058, 8, { bottom: true }); K.e(0x80c0e0, 1, F.soft); K.disc(d * 0.08, 0.06, 0.12, 0.045, 0.005, 8, { b: 0 }); }
  K.m(0x6a6a50); K.box(0, 0.07, 0, 0.12, 0.04, 0.1, { b: 0.01 });
  K.pop();
}
export function trunk(K, x, y, z, w, h, d, col = 0x8a6a40, ry = 0) {
  K.push(x, y, z, ry);
  K.m(col, 0, 'cloth'); K.box(0, h / 2, 0, w, h, d, { b: 0.03, ao: 0.25, skip: 'y' });
  K.m(0x5a3a28); for (const s of [-0.3, 0.3]) K.box(s * w, h / 2, 0, 0.07, h + 0.015, d + 0.015, { b: 0 });
  K.box(0, h * 0.7, 0, w + 0.01, 0.03, d + 0.01, { b: 0 });
  K.m(GOLD, F.metal); for (const a of [-1, 1]) for (const b of [-1, 1]) for (const c of [0.04, h - 0.04]) K.box(a * (w / 2 - 0.03), c, b * (d / 2 - 0.03), 0.09, 0.09, 0.09, { b: 0.01 });
  K.box(0, h * 0.68, d / 2 + 0.01, 0.1, 0.1, 0.02, { b: 0 });
  K.pop();
}
export function safariBall(K, x, y, z, r = 0.14, ry = 0) {
  K.push(x, y, z, ry, 0, 0, r / 0.14);
  K.stamp(part('safariball', (P) => { ball(P, 0, 0, 0, 0.14, 0x7a9a48); for (let i = 0; i < 5; i++) { const a = i * 1.3; P.m(i % 2 ? 0xc8b070 : 0x4a6a38, F.gloss); P.ball(Math.cos(a) * 0.085, 0.085 + (i % 2) * 0.02, Math.sin(a) * 0.085, 0.04, 0.025, 0.04, 6, 3); } }));
  K.pop();
}
export function bambooPole(K, a, b, r = 0.05, col = 0xc8b070) {
  K.m(K.vary(col, 0.08), F.gloss); K.rod(a, b, r, r, 7, { b: 0 });
  if (lo) return;
  const len = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), n = Math.floor(len / 0.45);
  K.m(mul(col, 0.75));
  for (let i = 1; i <= n; i++) { const t = i / (n + 1), e = 0.03 / len, P = (q) => [a[0] + (b[0] - a[0]) * q, a[1] + (b[1] - a[1]) * q, a[2] + (b[2] - a[2]) * q]; K.rod(P(t), P(t + e), r * 1.15, r * 1.15, 7, { b: 0 }); }
}
export function thatch(K, x0, x1, y, z, dep = 0.5, drop = 0.35) {
  const len = x1 - x0, n = Math.max(4, Math.round(len * 5));
  K.m(0xd8b870, 0, 'thatch');
  K.grid(n, 3, (u, v) => { const j = Math.sin(u * len * 23) * 0.04 + Math.sin(u * len * 7) * 0.03; return [x0 + u * len, y - (1 - v) * (drop + j), z + (1 - v) * dep, 0.75 + v * 0.3]; }, { two: true, su: len, sv: 1 });
}
export function globe(K, x, y, z, s = 1) {
  K.push(x, y, z, 0, 0, 0, s);
  K.m(WALNUT, 0, 'wood'); K.lathe(0, 0, 0, [[0.25, 0], [0.22, 0.05], [0.05, 0.15], [0.04, 0.7], [0.08, 0.75], [0, 0.78]], 10);
  K.m(GOLD, F.metal); K.torus(0, 1.12, 0, 0.38, 0.02, 20, 4, PI * 1.3);
  K.push(0, 1.12, 0, 0, 0, 0.4);
  K.m(0x5aa8c8, F.gloss); K.ball(0, 0, 0, 0.33, 0.33, 0.33, 16, 12, { ao: 0.1 });
  K.m(0xc8c080); for (let i = 0; i < 9; i++) { const a = i * 2.4, e = Math.sin(i * 1.7) * 0.9; K.push(Math.cos(a) * Math.cos(e) * 0.3, Math.sin(e) * 0.3, Math.sin(a) * Math.cos(e) * 0.3, PI / 2 - a, -e); K.ball(0, 0, 0, 0.13, 0.1 + (i % 3) * 0.03, 0.05, 8, 5, { ao: 0, wob: 0.3 }); K.pop(); }
  K.pop(); K.pop();
}
export function tikiTorch(K, x, y, z, h = 1.8) {
  bambooPole(K, [x, y, z], [x, y + h, z], 0.04, 0xb89858);
  K.m(0x7a5a38, 0, 'rope'); K.lathe(x, y + h - 0.1, z, [[0.05, 0], [0.12, 0.2], [0.1, 0.28], [0, 0.26]], 8);
  flame(K, x, y + h + 0.16, z, 0.5);
}
export function flame(K, x, y, z, s = 1, c0 = 0xff7020, c1 = 0xffc040) {
  const f = (ox, oz, k, h) => K.lathe(x + ox * s, y, z + oz * s, [[0.05 * s * k, 0], [0.16 * s * k, 0.12 * s], [0.12 * s * k, 0.3 * s * h], [0.05 * s * k, 0.48 * s * h], [0, 0.65 * s * h]], 8, { crease: -1 });
  K.swayFn = (a, b) => Math.max(0, b - y) * 0.06;
  K.e(c0, 1.6); f(0, 0, 1, 1); f(0.1, 0.04, 0.6, 0.7); f(-0.09, -0.05, 0.6, 0.8);
  K.e(c1, 1.9); f(0, 0.08, 0.65, 0.7);
  K.swayFn = null;
}

// ---------------------------------------------------------------- metropolis
export function cityModel(K, x, y, z, w, d, s = 1, holo = false) {
  const nx = Math.max(3, Math.round(w / (0.22 * s))), nz = Math.max(2, Math.round(d / (0.22 * s)));
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
    const cx = x - w / 2 + ((i + 0.5) * w) / nx, cz = z - d / 2 + ((j + 0.5) * d) / nz, mid = 1 - Math.abs(i / (nx - 1) - 0.5) * 1.6;
    const bw = (w / nx) * 0.75, bd = (d / nz) * 0.75, h = (0.12 + K.R() * 0.3 + mid * 0.35) * s;
    if (holo) { const c = (i + j) % 4 ? 0x3aa8f0 : 0xe060c0; K.e(c, 0.9, F.soft); K.box(cx, y + h / 2, cz, bw, h, bd, { b: 0, ao: 0.75, skip: 'y' }); K.e(mix(c, 0xffffff, 0.5), 1.5); K.box(cx, y + h, cz, bw + 0.006, 0.018, bd + 0.006, { b: 0 }); if (!lo) for (let q = 0.1; q < h - 0.05; q += 0.1) K.box(cx, y + q, cz, bw + 0.004, 0.008, bd + 0.004, { b: 0 }); }
    else { K.m(K.pick([0xe8dcc8, 0xc8b8a8, 0x8890a8, 0xd8b888]), F.gloss); K.box(cx, y + h / 2, cz, bw, h, bd, { b: 0.01, ao: 0.3, skip: 'y' }); K.e(0xffd890, 1.1, F.soft); for (let q = 0.06; q < h - 0.04; q += 0.08) K.box(cx, y + q, cz, bw + 0.006, 0.025, bd * 0.7, { b: 0 }); }
  }
  const th = 1.05 * s;
  if (holo) K.e(0xffc040, 1.3, F.soft); else K.m(0xf0c060, F.metal);
  K.box(x, y + th * 0.35, z, 0.24 * s, th * 0.7, 0.24 * s, { b: 0.01, ao: 0.4 }); K.box(x, y + th * 0.8, z, 0.16 * s, th * 0.2, 0.16 * s, { b: 0.01 }); K.cyl(x, y + th * 0.9, z, 0.03 * s, 0.005, th * 0.25, 5);
}
export function orb(K, x, y, z, r, col = 0xff70c0, rings = GOLD) {
  K.e(col, 1.3, F.soft); K.ball(x, y, z, r, r, r, seg(18, 12), 12, { ao: 0.35, top: 0.3 });
  K.m(rings, F.metal);
  K.push(x, y, z, 0.3, 1.2, 0.3); K.torus(0, 0, 0, r * 1.45, r * 0.06, seg(28, 16), 5); K.pop();
  K.push(x, y, z, -0.5, 0.5, -0.5); K.torus(0, 0, 0, r * 1.7, r * 0.045, seg(28, 16), 5); K.pop();
  K.e(0xffe0f4, 1.8); for (let i = 0; i < 4; i++) { const a = i * 1.7; K.ball(x + Math.cos(a) * r * 1.6, y + Math.sin(a * 1.3) * r * 0.8, z + Math.sin(a) * r * 1.2, r * 0.12, r * 0.12, r * 0.12, 6, 4, { ao: 0 }); }
}
export function spoon(K, x, y, z, s = 1, rz = 0) {
  K.push(x, y, z, 0, 0, rz, s); K.m(0xd8dce8, F.metal);
  K.tube(curve([[0, -0.5, 0], [0, -0.1, 0], [0.12, 0.05, 0.05], [0.05, 0.2, 0]], 10), (t) => 0.035 - 0.015 * t, 6, { cap: true });
  K.ball(0.05, 0.36, 0, 0.13, 0.18, 0.04, 12, 8);
  K.pop();
}
export function masterBall(K, x, y, z, r, ry = 0) {
  K.push(x, y, z, ry, 0, 0, r / 0.14); K.stamp(ballGeoHi(0x8a50c8));
  K.m(0xf060a0, F.gloss); for (const d of [-1, 1]) K.ball(d * 0.075, 0.085, 0.03, 0.04, 0.035, 0.04, 8, 6);
  K.pop();
}
const ballGeoHi = (c) => ballGeo(c, 0.14, true);
export function bigBall(K, x, y, z, r, col, ry = 0) { K.push(x, y, z, ry, 0, 0, r / 0.14); K.stamp(ballGeoHi(col)); K.pop(); }

// ---------------------------------------------------------------- volcano
export function volcano(K, x, y, z, s = 1) {
  K.push(x, y, z, 0, 0, 0, s);
  const n = seg(18, 12), R = (t) => 0.14 + 0.46 * (1 - t) ** 1.8;
  K.m(0x6a5050, 0, 'stone');
  K.grid(n, 6, (u, v) => { const a = -u * TAU, r = R(v) * (1 + 0.08 * Math.sin(a * 5) * (1 - v)); return [Math.cos(a) * r, v * 0.7, Math.sin(a) * r, 0.7 + v * 0.4]; }, { su: 2, sv: 1 });
  K.lathe(0, 0.6, 0, [[0.14, 0.1], [0.1, 0, 0.5]], n);
  K.e(0xff8020, 1.8); K.lathe(0, 0.66, 0, [[0.13, 0], [0, 0.02]], n);
  for (let i = 0; i < 4; i++) {
    const a0 = 0.6 + i * 1.6, len = 0.5 + (i % 2) * 0.35;
    K.e(i % 2 ? 0xff6a20 : 0xffa030, 1.7);
    K.tube(Array.from({ length: 9 }, (_, j) => { const v = 1 - (j / 8) * len, a = a0 + Math.sin(j * 1.3 + i) * 0.12, r = R(v) * (1 + 0.08 * Math.sin(a * 5) * (1 - v)) + 0.005; return [Math.cos(a) * r, v * 0.7, Math.sin(a) * r]; }), (t) => 0.035 - t * 0.015, 5, { cap: true });
  }
  K.pop();
}
export function basalt(K, x, y, z, s = 1, n = 7, col = 0x5a5460) {
  for (let i = 0; i < n; i++) {
    const a = i * 2.4, d = i ? 0.2 * s * (i > 6 ? 1.7 : 1) : 0, h = (i ? 0.5 + ((i * 5) % 7) * 0.13 : 1.5) * s;
    K.m(K.vary(col, 0.12), 0, 'stone'); K.push(x + Math.cos(a) * d, y, z + Math.sin(a) * d, 0.3); K.lathe(0, 0, 0, [[0.13 * s, 0, 0.6], [0.13 * s, h], [0.11 * s, h + 0.03, 1.3], [0, h + 0.03, 1.3]], 6, { crease: 2 }); K.pop();
  }
}
export function lavaLamp(K, x, y, z, s = 1, col = 0xff6020) {
  K.push(x, y, z, 0, 0, 0, s);
  K.m(0x4a4450, F.metal); K.lathe(0, 0, 0, [[0.12, 0], [0.07, 0.18]], 10); K.lathe(0, 0.52, 0, [[0.05, 0], [0.02, 0.1], [0, 0.1]], 10);
  K.e(col, 1.2, F.soft); K.lathe(0, 0.18, 0, [[0.07, 0], [0.1, 0.08], [0.05, 0.34]], 10, { crease: -1 });
  K.e(0xffc040, 1.8); for (let i = 0; i < 3; i++) K.ball(Math.cos(i * 2) * 0.06, 0.25 + i * 0.09, 0.05 + (i % 2) * 0.02 - i * 0.012, 0.035, 0.045, 0.03, 6, 4, { ao: 0 });
  K.pop();
}
export function fossil(K, x, y, z, r, kind = 0, ry = 0) {
  K.m(IRON, F.metal); K.cyl(x, y, z, r * 0.5, r * 0.4, 0.04, 10); K.cyl(x, y, z - 0.02, 0.015, 0.015, r * 0.6, 4);
  if (kind === 0) { K.push(x, y + r * 1.05, z, ry); ammonite(K, r, 0xd8b888); K.pop(); }
  else { K.push(x, y + r * 0.7, z, ry - PI / 2 + 0.3, 0, 0.9); domeFossil(K, r); K.pop(); }
}
export function amber(K, x, y, z, s = 1) {
  K.e(0xffa020, 1.25, F.soft); K.push(x, y + 0.16 * s, z, 0.4, 0.2, 0.3); K.lathe(0, -0.16 * s, 0, [[0, 0, 0.7], [0.13 * s, 0.08 * s, 0.9], [0.14 * s, 0.22 * s, 1.1], [0, 0.34 * s, 1.4]], 6, { crease: 2 }); K.pop();
  K.m(0x4a2a20); K.ball(x, y + 0.17 * s, z + 0.125 * s, 0.03 * s, 0.015 * s, 0.01, 6, 4);
}
export function flask(K, x, y, z, s, col) {
  K.push(x, y, z, 0, 0, 0, s);
  K.e(col, 1.1, F.soft); K.lathe(0, 0, 0, [[0.1, 0], [0.1, 0.03], [0.06, 0.12], [0, 0.12]], 10);
  K.m(0xd8f0f8, F.gloss); K.lathe(0, 0.12, 0, [[0.06, 0], [0.03, 0.07], [0.03, 0.16], [0.04, 0.17], [0, 0.17]], 8);
  K.pop();
}
export function surfboard(K, x, y, z, s, col, col2, rz = 0) {
  K.push(x, y, z, 0, 0, rz, s);
  const pts = Array.from({ length: 20 }, (_, i) => { const a = (i / 20) * TAU; return [Math.sin(a) * 0.26 * (1 - 0.2 * Math.cos(a)), 1 + Math.cos(a) * 1.0]; });
  K.m(col, F.gloss); K.extrude(pts, -0.03, 0.03, { b: 0.02 });
  K.m(col2, F.gloss); K.box(0, 1, 0.03, 0.08, 1.8, 0.01, { b: 0 }); K.box(0, 1.3, 0.032, 0.44, 0.1, 0.01, { b: 0 });
  K.pop();
}
export function brazier(K, x, y, z, s = 1, col = IRON, c0, c1) {
  K.push(x, y, z, 0, 0, 0, s);
  K.m(col, F.metal); K.lathe(0, 0, 0, [[0.28, 0], [0.26, 0.06], [0.08, 0.16], [0.06, 0.8], [0.12, 0.9], [0.34, 1.05], [0.36, 1.15], [0.3, 1.15], [0, 1.05, 0.5]], seg(14, 10), { crease: 0.4 });
  K.m(GOLD, F.metal); K.ring(0, 1.12, 0, 0.36, 0.025, seg(14, 10), 4); K.ring(0, 0.5, 0, 0.08, 0.03, 10, 4);
  K.e(c0 || 0xff6020, 1.3); K.lathe(0, 1.1, 0, [[0.3, 0], [0, 0.06]], 10);
  flame(K, 0, 1.1, 0, 1.1, c0, c1);
  K.pop();
}

// ---------------------------------------------------------------- league
export function trophy(K, x, y, z, s = 1, col = GOLD) {
  K.push(x, y, z, 0, 0, 0, s);
  K.m(0x3a3450, F.gloss); K.block(0, 0, 0, 0.34, 0.12, 0.34, 0.03); K.m(col, F.metal); K.box(0, 0.06, 0.172, 0.18, 0.05, 0.01, { b: 0 });
  K.lathe(0, 0.12, 0, [[0.13, 0], [0.12, 0.04], [0.04, 0.1], [0.03, 0.2], [0.06, 0.24], [0.04, 0.28], [0.16, 0.4], [0.2, 0.6], [0.22, 0.64], [0.18, 0.64], [0.14, 0.45, 0.6], [0, 0.4, 0.5]], seg(16, 10), { crease: 0.4 });
  for (const d of [-1, 1]) { K.push(d * 0.18, 0.6, 0, 0, 0, d > 0 ? -PI / 2 : PI / 2); K.torus(0, 0, 0, 0.11, 0.02, 10, 5, PI); K.pop(); }
  K.pop();
}
export function column(K, x, z, h, r = 0.25, col = MARBLE, y = 0) {
  K.m(col, F.marble); K.block(x, y, z, r * 2.6, 0.2, r * 2.6, 0.03);
  K.lathe(x, y + 0.2, z, [[r * 1.25, 0], [r * 1.25, 0.08], [r, 0.16]], seg(16, 10));
  const fl = lo ? 8 : 12, n = fl * 2;
  K.grid(n, 2, (u, v) => { const a = -u * TAU, i = Math.round(u * n) % 2, rr = r * (1 - v * 0.12) - i * r * 0.08; return [x + Math.cos(a) * rr, y + 0.36 + v * (h - 0.8), z + Math.sin(a) * rr, i ? 0.85 : 1]; });
  K.lathe(x, y + h - 0.44, z, [[r * 0.88, 0], [r, 0.06], [r * 0.95, 0.12], [r * 1.3, 0.28]], seg(16, 10));
  K.block(x, y + h - 0.16, z, r * 2.8, 0.16, r * 2.8, 0.03);
  K.m(GOLD, F.metal); K.ring(x, y + h - 0.4, z, r, 0.025, seg(16, 10), 4);
}
export function crown(K, x, y, z, s = 1) {
  K.push(x, y, z, 0, 0, 0, s); K.m(GOLD, F.metal);
  K.lathe(0, 0, 0, [[0.2, 0], [0.22, 0.14], [0.19, 0.14], [0.18, 0.02]], 16);
  for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; K.cyl(Math.cos(a) * 0.2, 0.12, Math.sin(a) * 0.2, 0.06, 0.005, 0.18, 4, { b: 0 }); K.ball(Math.cos(a) * 0.2, 0.31, Math.sin(a) * 0.2, 0.025); }
  K.m(0xb02a48, F.cloth); K.ball(0, 0.12, 0, 0.18, 0.12, 0.18, 10, 6);
  for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU + 0.5; K.e(i % 2 ? 0x6080ff : 0xff4060, 1.3, F.soft); K.ball(Math.cos(a) * 0.215, 0.07, Math.sin(a) * 0.215, 0.03); }
  K.pop();
}

// ---------------------------------------------------------------- street furniture
export function streetLamp(K, x, y, z, h = 3.2, col = IRON, glow = 0xffd090) {
  K.m(col, F.metal); K.lathe(x, y, z, [[0.2, 0], [0.16, 0.3], [0.07, 0.5], [0.05, h]], 8);
  K.cyl(x, y + h, z, 0.08, 0.16, 0.1, 8);
  K.e(glow, 1.6); K.ball(x, y + h + 0.3, z, 0.22, 0.24, 0.22, 10, 8, { ao: 0 });
  K.m(col, F.metal); K.lathe(x, y + h + 0.5, z, [[0.16, 0], [0, 0.18]], 8);
}
export function bench(K, x, y, z, ry = 0, col = 0xb88050) {
  K.push(x, y, z, ry); K.m(col, 0, 'planks'); K.box(0, 0.45, 0, 1.6, 0.07, 0.45); K.rbox(0, 0.75, -0.22, 1.6, 0.35, 0.06, -0.15);
  K.m(IRON, F.metal); for (const d of [-0.65, 0.65]) { K.box(d, 0.22, 0, 0.07, 0.45, 0.4, { b: 0 }); K.box(d, 0.6, -0.25, 0.06, 0.5, 0.05, { b: 0 }); }
  K.pop();
}
