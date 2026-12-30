import * as THREE from 'three';
import { curve, archPts, sag, roundRect } from '../../../../hd/town/kit.js';
import { TILE } from '../../../../hd/nature/atlas.js';
import * as f from '../../../../hd/rooms/cozy/furn.js';
import * as sci from '../../../../hd/rooms/cozy/science.js';
import { barrel, crate } from '../../../../hd/town/props.js';
import { F, mix, mul, rgb, PI, HP, TAU, cnt, seg, Q, ART } from './manor-kit.js';
import { PAINT } from './manor-art.js';
import { blot } from './manor-shell.js';

// Furniture, wreckage and overgrowth. Pieces stand at the origin facing +Z.

export const C = {
  wood: 0x7a4a32, woodD: 0x55342a, woodL: 0x9a6a44, char: 0x3e3438, charD: 0x2a2428,
  stone: 0xb8ae9e, stoneD: 0x8a8078, plaster: 0xc8b49a, brick: 0xa8644a, brass: 0xc89a48, gold: 0xe0b050, copper: 0xb87050, iron: 0x4a4c5c,
  red: 0x8e2e3a, redD: 0x5e2232, green: 0x3e6a50, blue: 0x3a5078, cream: 0xe8dcc0, linen: 0xb8aa94,
};
export const BOOKS = [0x8a3a34, 0x3a5a80, 0x3e6a48, 0xa8803a, 0x6a4a78, 0x3a6a68, 0x7a5a40, 0xb8a888];
const V = (x, y, z) => new THREE.Vector3(x, y, z);

// ---------------------------------------------------------------- wreckage
export function timber(K, a, b, w = 0.3, hot = false) {
  K.s(K.vary(C.char, 0.15), 'wood', hot ? F.ember : F.char);
  K.beam(a, b, w, w * 0.9, { b: 0.03 });
  const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...d) || 1;
  for (let i = 0; i < 3; i++) {
    const o = [(K.R() - 0.5) * w * 0.6, (K.R() - 0.5) * w * 0.5, (K.R() - 0.5) * w * 0.6], e = K.rnd(0.15, 0.5);
    const p = [b[0] + o[0], b[1] + o[1], b[2] + o[2]];
    K.rod(p, [p[0] + (d[0] / l) * e, p[1] + (d[1] / l) * e, p[2] + (d[2] / l) * e], w * 0.22, 0.01, 4);
  }
}

export function rubble(K, x, z, r, h = r * 0.4, n = 12, cols = [C.stone, C.plaster, C.stoneD, C.brick]) {
  K.s(mul(cols[2] || cols[0], 0.6), 'soil'); K.ball(x, 0, z, r * 0.85, h * 0.7, r * 0.8, seg(10), 5, { wob: 0.15, ao: 0.4 });
  for (let i = 0, m = cnt(n); i < m; i++) {
    const a = K.R() * TAU, d = Math.sqrt(K.R()) * r, y = h * (1 - d / r) * 0.8, s = K.rnd(0.12, 0.3) * Math.min(1.4, 0.6 + r * 0.5);
    K.s(K.vary(K.pick(cols), 0.1), 'stone'); K.chunky(x + Math.cos(a) * d, y + s * 0.3, z + Math.sin(a) * d, s * 1.3, s * 0.7, s);
  }
}

/** Low scatter the player walks over. */
export function debris(K, x, z, r, n = 10, cols = [C.stoneD, C.plaster, C.char]) {
  for (let i = 0, m = cnt(n); i < m; i++) {
    const a = K.R() * TAU, d = Math.sqrt(K.R()) * r, s = K.rnd(0.05, 0.14);
    K.s(K.vary(K.pick(cols), 0.12), 'stone'); K.chunky(x + Math.cos(a) * d, s * 0.25, z + Math.sin(a) * d, s * 1.3, s * 0.5, s);
  }
}
export function planks(K, x, z, r, n = 5) {
  for (let i = 0, m = cnt(n); i < m; i++) {
    K.s(K.vary(K.R() < 0.5 ? C.char : C.woodD, 0.15), 'wood', F.char);
    K.rbox(x + K.rnd(-r, r), 0.04 + i * 0.012, z + K.rnd(-r, r), K.rnd(0.6, 1.6), 0.05, K.rnd(0.14, 0.24), K.rnd(-0.05, 0.05), K.R() * 3, 0, { b: 0 });
  }
}
export function pages(K, x, z, r, n = 10, col = 0xb0a898) {
  for (let i = 0, m = cnt(n * 0.6); i < m; i++) {
    const a = K.R() * TAU, d = Math.sqrt(K.R()) * r;
    K.s(K.vary(col, 0.1)); K.rbox(x + Math.cos(a) * d, 0.035 + (i % 5) * 0.004, z + Math.sin(a) * d, 0.3, 0.008, 0.4, K.rnd(-0.08, 0.08), K.R() * 6, K.rnd(-0.08, 0.08), { b: 0 });
  }
}
export function shards(K, x, z, r, n = 14, col = 0xa8d0e8, fx = F.gloss) {
  for (let i = 0, m = cnt(n); i < m; i++) {
    const a = K.R() * TAU, d = Math.sqrt(K.R()) * r, s = K.rnd(0.06, 0.2), px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d, t = K.R() * 6;
    K.s(K.vary(col, 0.15), 'plain', fx);
    K.face([[px + Math.cos(t) * s, 0.04, pz + Math.sin(t) * s], [px + Math.cos(t + 2.2) * s, 0.04, pz + Math.sin(t + 2.2) * s], [px + Math.cos(t + 3.6) * s * 0.8, 0.06, pz + Math.sin(t + 3.6) * s * 0.8]], [0.2, 1, 0.1]);
  }
}
export function books(K, x, z, r, n = 8) {
  for (let i = 0, m = cnt(n); i < m; i++) {
    const a = K.R() * TAU, d = Math.sqrt(K.R()) * r;
    K.push(x + Math.cos(a) * d, 0, z + Math.sin(a) * d, K.R() * 6);
    K.s(K.vary(K.pick(BOOKS), 0.1), 'cloth'); K.box(0, 0.05, 0, 0.36, 0.09, 0.27, { b: 0 });
    K.s(0xd8ccb0); K.box(0.012, 0.05, 0, 0.35, 0.06, 0.276, { b: 0 });
    K.pop();
  }
}

/** Smouldering heap of fallen timbers. */
export function embers(R, x, z, r = 1, o = {}) {
  const K = R.K;
  blot(R.g, x, z, r * 2.6, '15,10,10', 0.75, R);
  K.s(C.charD, 'soil'); K.ball(x, 0, z, r, 0.22 * r, r * 0.9, seg(10), 4, { wob: 0.2 });
  for (let i = 0; i < 4; i++) { const a = i * 1.7 + K.R(); timber(K, [x + Math.cos(a) * r * 1.1, 0.12, z + Math.sin(a) * r * 1.1], [x - Math.cos(a) * r * 0.6, 0.3 + i * 0.1, z - Math.sin(a) * r * 0.6], 0.24, true); }
  for (let i = 0, m = cnt(10); i < m; i++) { const a = K.R() * TAU, d = K.R() * r * 0.8; K.lit(K.pick([0xff5a18, 0xff8a20, 0xd83a10]), 0.9, F.pulse, K.R()); K.chunky(x + Math.cos(a) * d, 0.16, z + Math.sin(a) * d, 0.1, 0.06, 0.09); }
  K.phase = 0;
  fire(R, x, 0.25, z, r * 0.8, o.k ?? 1);
  if (o.solid !== false) R.A.circ(x, z, r * 0.85);
}
export function fire(R, x, y, z, s = 1, k = 1, light = true) {
  R.fx(7, 14, x, y, z, 0xffa040, 0.32 * s, { a: 0.9 * s, b: 0.7 * s, k: 1.6 * k });
  R.fx(2, 16, x, y, z, 0xffa040, 0.045, { a: 4.5, b: 1.2 * s, k: 3 });
  R.fx(5, 5, x, y + 0.8 * s, z, 0x4a4048, 0.8 * s, { a: 4, b: 0.35, k: 1 });
  R.glow(x, y + 0.3, z, 0xff7020, 1.8 * s, 0.4 * k, 0.2);
  if (light) R.light(x, z, 0xff7a30, 1.8 * k, 7 * Math.max(0.7, s));
}

// ---------------------------------------------------------------- overgrowth
export function growth(R, x, z, r = 1, o = {}) {
  const Fl = R.flora, pal = o.pal || 'green';
  if (o.paint !== false) blot(R.g, x, z, r * 2, '60,90,30', 0.6, R);
  Fl.fern(x, 0, z, r * 1.1, o.fern || 'fern');
  for (let i = 0, n = cnt(3); i < n; i++) { const a = R.R() * TAU, d = r * R.rnd(0.5, 1.1); Fl.clump(x + Math.cos(a) * d, 0.2 * r, z + Math.sin(a) * d, r * 0.5, r * 0.38, r * 0.5, { pal, size: 0.4, minY: -0.3, flowers: o.flowers, nf: 3, fs: 0.28 }); }
  for (let i = 0, n = cnt(6); i < n; i++) { const a = R.R() * TAU, d = r * R.rnd(0.6, 1.7); Fl.grass(x + Math.cos(a) * d, 0, z + Math.sin(a) * d, R.rnd(0.35, 0.7), o.grass || 'warm'); }
}
/** Ivy spilling down a wall from height y. */
export function ivy(R, x, y, w = 1.6, h = 2.4, pal = 'green') {
  const Fl = R.flora;
  for (let i = 0; i < 3; i++) Fl.ivy(x + (i - 1) * w * 0.33 + R.rnd(-0.2, 0.2), y, 0.16 + i * 0.03, w * 0.6, h * R.rnd(0.55, 1), pal);
  for (let i = 0, n = cnt(4); i < n; i++) Fl.clump(x + R.rnd(-w / 2, w / 2), y - R.rnd(0, 0.5), 0.15, 0.45, 0.3, 0.25, { pal, size: 0.42, minY: -1 });
}
/** Woody creeper climbing a wall. */
export function creeper(R, x, h = 3.6, pal = 'green') {
  const K = R.K, pts = []; let px = x;
  for (let i = 0; i <= 6; i++) { pts.push([px, (i / 6) * h, 0.14]); px += R.rnd(-0.5, 0.5); }
  K.s(0x5a4a34, 'wood'); K.tube(curve(pts, 14), (t) => 0.09 - t * 0.06, 5);
  for (let i = 1; i < pts.length; i++) {
    const p = pts[i], s = i % 2 ? 1 : -1, e = [p[0] + s * R.rnd(0.6, 1.3), p[1] + R.rnd(0.2, 0.7), 0.12];
    K.s(0x5a4a34, 'wood'); K.tube(curve([p, [(p[0] + e[0]) / 2, p[1] + 0.1, 0.13], e], 5), (t) => 0.04 - t * 0.03, 4);
    R.flora.clump(e[0], e[1], 0.18, 0.5, 0.4, 0.18, { pal, size: 0.4, minY: -1, dens: 0.7 });
    if (i % 2) R.flora.clump(p[0], p[1], 0.2, 0.4, 0.4, 0.18, { pal, size: 0.4, minY: -1, dens: 0.7 });
  }
}
export function leaves(K, x, z, r, n = 16, cols = [0x8a9a40, 0xb88a38, 0x6a8a3a, 0xa8603a]) {
  for (let i = 0, m = cnt(n); i < m; i++) {
    const a = K.R() * TAU, d = Math.sqrt(K.R()) * r, px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d, t = K.R() * 6, c = Math.cos(t) * 0.13, s = Math.sin(t) * 0.13;
    K.s(K.vary(K.pick(cols), 0.15), 'plain', F.leaf);
    K.face([[px - c, 0.04, pz - s], [px - s * 0.5, 0.05, pz + c * 0.5], [px + c, 0.04, pz + s], [px + s * 0.5, 0.05, pz - c * 0.5]], [0, 1, 0]);
  }
}
/** A sapling pushing up through the floor. */
export function sapling(R, h = 3.4, pal = 'warm') {
  const K = R.K;
  K.s(0x6a5040, 'wood');
  K.tube(curve([[0, 0, 0], [0.15, h * 0.35, 0.05], [-0.1, h * 0.7, 0], [0.1, h, 0.1]], 10), (t) => 0.22 - t * 0.15, 7);
  for (let i = 0; i < 5; i++) { const a = i * 1.3; K.tube(curve([[0, 0.3, 0], [Math.cos(a) * 0.5, 0.1, Math.sin(a) * 0.5], [Math.cos(a) * 1.1, 0, Math.sin(a) * 1.1]], 5), (t) => 0.12 - t * 0.1, 5); }
  for (let i = 0; i < 4; i++) {
    const a = i * 1.7, e = [Math.cos(a) * 1.0, h * (0.8 + (i % 2) * 0.15), Math.sin(a) * 1.0];
    K.s(0x6a5040, 'wood'); K.tube(curve([[0, h * 0.55, 0], [e[0] * 0.5, h * 0.7, e[2] * 0.5], e], 5), (t) => 0.08 - t * 0.05, 5);
    R.flora.clump(e[0], e[1] + 0.2, e[2], 0.95, 0.7, 0.95, { pal, size: 0.6 });
  }
  R.flora.clump(0.1, h + 0.3, 0.1, 1.1, 0.8, 1.1, { pal, size: 0.6 });
  R.flora.fern(0.3, 0, 0.3, 1.1);
}

// ---------------------------------------------------------------- architecture
export function column(K, h = 3.8, r = 0.35, col = C.stone, broken = false) {
  K.s(mul(col, 0.85), 'stone'); K.box(0, 0.2, 0, r * 2.8, 0.4, r * 2.8, { b: 0.04 });
  K.s(col, 'plain', F.marble);
  K.lathe(0, 0.4, 0, [[r * 1.3, 0], [r * 1.3, 0.1], [r * 1.1, 0.18], [r * 1.15, 0.25], [r, 0.32]], seg(14));
  const top = broken ? h : h - 0.5, n = seg(24, 12);
  K.grid(n, 3, (u, v) => { const a = u * TAU, fl = 1 - 0.06 * Math.abs(Math.sin(a * 6)), rr = r * fl * (1 - v * 0.1); const jag = broken && v === 1 ? Math.sin(a * 3) * 0.25 + Math.sin(a * 7) * 0.1 : 0; return [Math.cos(a) * rr, 0.7 + v * (top - 0.7) + jag, Math.sin(a) * rr, 0.8 + 0.2 * v]; }, { su: 2, sv: top, flip: true });
  if (broken) { K.s(mul(col, 0.8), 'stone'); K.ball(0, top - 0.05, 0, r * 0.85, 0.15, r * 0.85, 8, 4, { wob: 0.3 }); return; }
  K.lathe(0, top, 0, [[r * 0.9, 0], [r * 1.05, 0.06], [r * 1.0, 0.12], [r * 1.35, 0.32]], seg(14));
  K.s(mul(col, 0.9), 'stone'); K.box(0, h - 0.09, 0, r * 3, 0.18, r * 3, { b: 0.03 });
}
export function fallenColumn(K, len = 3, r = 0.35, col = C.stone) {
  const n = 3, l = len / n;
  for (let i = 0; i < n; i++) {
    K.push(-len / 2 + i * l, r * 0.9, K.rnd(-0.12, 0.12), K.rnd(-0.15, 0.15), 0, -HP);
    K.s(K.vary(col, 0.06), 'plain', F.marble); K.cyl(0, 0.03, 0, r, r, l - 0.08, seg(12), { bottom: true, b: 0.04 });
    K.pop();
  }
  K.s(mul(col, 0.85), 'stone'); K.rbox(len / 2 + 0.3, 0.3, 0.2, 0.4, 0.8, 0.9, 0.2, 0.4, 0.3);
}

/** Tall arched window on a wall, with torn drapes. */
export function window_(R, o = {}) {
  const K = R.K, w = o.w || 1.6, h = o.h || 2.3, y0 = o.y || 1.25, frame = o.frame || C.woodD;
  const pts = (ww, hh, dy = 0) => archPts(ww, hh, ww / 2, 10).map(([a, b]) => [a, y0 + b + dy]);
  K.s(frame, 'wood'); K.extrude(pts(w + 0.34, h + 0.3, -0.12), 0, 0.1, { back: false, b: 0.03 });
  const v = o.v ?? 0;
  if (o.stained) R.artPoly('stained', PAINT.stained, pts(w, h), 0.11, w / h, { mode: 2, k: 1.0, px: 256 });
  else R.artPoly('view' + v, PAINT.view(v), pts(w, h), 0.11, w / h, { mode: 2, k: 1.25, px: 192 });
  K.s(frame, 'wood');
  K.box(0, y0 + h / 2, 0.14, 0.07, h, 0.06, { b: 0 });
  K.box(0, y0 + h * 0.36, 0.14, w, 0.07, 0.06, { b: 0 });
  if (o.broken) K.rbox(-w * 0.2, y0 + h * 0.62, 0.14, w * 0.6, 0.07, 0.06, 0, 0, -0.3, { b: 0 }); else K.box(0, y0 + h - w / 2, 0.14, w, 0.07, 0.06, { b: 0 });
  if (o.boards) { K.s(C.woodL, 'wood'); K.rbox(0, y0 + 0.6, 0.2, w + 0.4, 0.22, 0.05, 0, 0, 0.18); K.rbox(0, y0 + 1.2, 0.22, w + 0.4, 0.22, 0.05, 0, 0, -0.25); }
  K.s(C.stone, 'stone'); K.box(0, y0 - 0.14, 0.16, w + 0.6, 0.14, 0.34, { b: 0.03 });
  if (o.drape) {
    const top = y0 + h + 0.2;
    K.s(C.brass, 'plain', F.metal); K.rod([-w / 2 - 0.6, top, 0.3], [w / 2 + 0.6, top, 0.3], 0.035, 0.035, 6);
    for (const s of [-1, 1]) {
      K.s(C.brass, 'plain', F.metal); K.ball(s * (w / 2 + 0.62), top, 0.3, 0.07);
      drape(K, s * (w / 2 + 0.25), top, 0.3, 0.7, s > 0 && o.torn ? top * 0.55 : top - 0.1, o.drape, s);
    }
  }
  R.glow(0, y0 + h / 2, 0.4, o.stained ? 0xffb0a0 : 0xffd8a0, w * 1.1, 0.12, 0);
  R.light(0, 1.8, o.stained ? 0xffa080 : 0xffd0a0, 0.7, 5.5);
}
export function drape(K, x, top, z, w, len, col, s = 1) {
  K.s(col, 'cloth', F.velvet);
  const ph = K.R() * 6;
  K.swayFn = (a, b) => ((top - b) / len) * 0.03;
  K.grid(8, 6, (u, v) => {
    const t = 1 - v, pinch = 1 - 0.45 * Math.exp(-(((t - 0.6) / 0.15) ** 2)), fold = Math.sin(u * TAU * 3 + ph);
    const rag = v === 0 ? (Math.sin(u * 23 + ph) * 0.5 + 0.5) * 0.35 : 0;
    return [x + s * (1 - pinch) * 0.2 + (u - 0.5) * w * pinch, top - t * len + rag, z + fold * 0.06, (0.8 + fold * 0.2) * (0.6 + 0.4 * v)];
  }, { su: w, sv: len });
  K.swayFn = null;
}

/** Gilt-framed painting. */
export function portrait(R, key, paint, y, w, h, o = {}) {
  const K = R.K, t = o.t ?? Math.max(0.1, w * 0.09), col = o.col || C.gold;
  R.at(o.x || 0, y, o.z || 0, 0, () => {
    K.s(col, 'plain', o.fx ?? F.metal);
    for (const s of [-1, 1]) { K.box(0, s * (h / 2 + t / 2), 0.06, w + t * 2, t, 0.12, { b: 0.03, skip: 'z' }); K.box(s * (w / 2 + t / 2), 0, 0.06, t, h, 0.12, { b: 0.03, skip: 'z' }); }
    K.s(mul(col, 0.6), 'plain', o.fx ?? F.metal);
    for (const s of [-1, 1]) { K.box(0, s * (h / 2), 0.07, w + 0.04, 0.04, 0.06, { b: 0 }); K.box(s * (w / 2), 0, 0.07, 0.04, h, 0.06, { b: 0 }); }
    if (o.crest !== false && w > 1) { K.s(col, 'plain', F.metal); K.ball(0, h / 2 + t + 0.06, 0.07, w * 0.16, 0.12, 0.06, 8, 5); for (const a of [-1, 1]) for (const b of [-1, 1]) K.ball(a * (w / 2 + t / 2), b * (h / 2 + t / 2), 0.12, t * 0.6, t * 0.6, 0.04, 6, 4); }
    R.art(key, paint, 0, 0, 0.06, w, h, { px: o.px || 256, mode: o.mode, k: o.k });
    if (o.lamp) {
      K.s(C.brass, 'plain', F.metal); K.rod([0, h / 2 + t, 0.05], [0, h / 2 + t + 0.15, 0.4], 0.02, 0.02, 4); K.rod([-w * 0.25, h / 2 + t + 0.15, 0.4], [w * 0.25, h / 2 + t + 0.15, 0.4], 0.06, 0.06, 8, { bottom: true });
      K.lit(0xffd090, 1.2, F.lamp); K.box(0, h / 2 + t + 0.1, 0.4, w * 0.45, 0.03, 0.06, { b: 0 });
      R.glow(0, h / 2, 0.4, 0xffc080, w * 0.9, 0.25);
    }
  }, 0, o.tilt || 0);
  if (o.lamp) R.light(o.x || 0, 1.0, 0xffc080, 0.9, 4.5);
}

export function sconce(R, x, y, lit = true, col = 0xffb060) {
  const K = R.K;
  K.s(C.brass, 'plain', F.metal); K.ball(x, y, 0.03, 0.1, 0.2, 0.05, 8, 5);
  for (const s of [-1, 1]) {
    K.s(C.brass, 'plain', F.metal); K.tube(curve([[x, y - 0.05, 0.05], [x + s * 0.15, y - 0.12, 0.2], [x + s * 0.22, y + 0.05, 0.25]], 5), 0.02, 4);
    K.cyl(x + s * 0.22, y + 0.03, 0.25, 0.03, 0.07, 0.05, 8);
    K.s(C.cream); K.cyl(x + s * 0.22, y + 0.08, 0.25, 0.03, 0.03, 0.18, 6, { b: 0 });
    if (lit) { K.lit(0xffa040, 1, F.flame); K.ball(x + s * 0.22, y + 0.33, 0.25, 0.035, 0.07, 0.035, 6, 4); }
  }
  if (lit) { R.glow(x, y + 0.3, 0.35, col, 1.1, 0.4, 0.12); R.light(x, 1.0, col, 1.0, 5.5); }
}

export function candle(R, x, y, z, h = 0.22, light = 0) {
  const K = R.K;
  K.s(C.brass, 'plain', F.metal); K.lathe(x, y, z, [[0.09, 0], [0.09, 0.02], [0.04, 0.04], [0.05, 0.08]], 8);
  K.s(0xf0e4c8); K.cyl(x, y + 0.07, z, 0.04, 0.04, h, 6, { b: 0 });
  K.lit(0xffa040, 1, F.flame); K.ball(x, y + h + 0.15, z, 0.035, 0.075, 0.035, 6, 4);
  R.glow(x, y + h + 0.15, z, 0xffa040, 0.6, 0.45, 0.15);
  if (light) R.light(x, z, 0xffa050, light, 5);
}
export function candelabra(R, x, y, z, s = 1, light = 1) {
  const K = R.K;
  R.at(x, y, z, 0, () => {
    K.s(C.brass, 'plain', F.metal); K.lathe(0, 0, 0, [[0.14, 0], [0.12, 0.04], [0.04, 0.1], [0.03, 0.3], [0.05, 0.34], [0.03, 0.5]], 8);
    K.tube(curve([[-0.25, 0.45, 0], [-0.15, 0.3, 0], [0, 0.3, 0], [0.15, 0.3, 0], [0.25, 0.45, 0]], 8), 0.02, 4);
    for (const [cx, cy] of [[-0.25, 0.43], [0, 0.5], [0.25, 0.43]]) candle(R, cx, cy, 0, 0.16);
  }, 0, 0, s);
  if (light) R.light(x, z, 0xffa050, light, 6);
}
export function floorCandelabra(R, light = 1.2) {
  const K = R.K;
  K.s(C.iron, 'plain', F.metal); K.lathe(0, 0, 0, [[0.3, 0], [0.26, 0.06], [0.06, 0.2], [0.04, 1.2], [0.08, 1.25], [0.04, 1.3]], 8);
  candelabra(R, 0, 1.25, 0, 1.5, light);
}

export function fireplace(R, o = {}) {
  const K = R.K, w = o.w || 3, col = o.col || C.stone, H = R.H;
  K.s(mul(col, 0.8), 'stone'); K.box(0, 0.08, 0.25, w + 0.6, 0.16, 1.3, { b: 0.03 });
  K.s(col, 'plain', F.marble);
  for (const s of [-1, 1]) { K.box(s * (w / 2 - 0.35), 0.85, 0, 0.7, 1.5, 0.8, { b: 0.04, ao: 0.2 }); K.s(mul(col, 0.9), 'plain', F.marble); K.box(s * (w / 2 - 0.35), 0.85, 0.42, 0.36, 1.1, 0.08, { b: 0.03 }); K.s(col, 'plain', F.marble); }
  K.box(0, 1.5, 0, w, 0.4, 0.8, { b: 0.04 });
  K.s(mul(col, 1.1), 'plain', F.marble); K.box(0, 1.78, 0.08, w + 0.4, 0.16, 1.05, { b: 0.04 });
  K.s(0x1a1416); K.box(0, 0.75, -0.2, w - 1.3, 1.3, 0.4, { b: 0 });
  // chimney breast
  K.mat(o.breast || C.brick, 'stone', F.brick); K.phase = 0.6; K.box(0, (1.86 + H) / 2, -0.15, w - 0.5, H - 1.86, 0.5, { b: 0, skip: 'y' }); K.phase = 0;
  K.s(C.charD, 'stone'); K.box(0, H, -0.15, w - 0.4, 0.1, 0.6, { b: 0 });
  timber(K, [-0.6, 0.3, 0.1], [0.6, 0.35, 0.0], 0.2, true); timber(K, [-0.4, 0.45, -0.05], [0.5, 0.3, 0.2], 0.18, true);
  fire(R, 0, 0.4, 0.15, 0.9, 1.1, false); R.light(0, 1.2, 0xff7a30, 2.2, 8);
  if (o.pic) portrait(R, o.pic[0], o.pic[1], 2.85, 1.3, 1.2, { z: 0.1 });
  candle(R, -w / 2 + 0.3, 1.86, 0.2); candle(R, w / 2 - 0.3, 1.86, 0.2, 0.3);
}

// ---------------------------------------------------------------- furniture
function bookRow(K, x0, x1, y, z, maxH, pal) {
  let x = x0;
  while (x < x1 - 0.08) {
    const t = Math.min(x1 - x, K.rnd(0.09, 0.2)), h = maxH * K.rnd(0.72, 1), zf = z + K.rnd(0.14, 0.2), zb = zf - 0.3, a = x, b = x + t - 0.008;
    K.s(K.vary(K.pick(pal), 0.15), 'cloth');
    K.face([[a, y, zf], [b, y, zf], [b, y + h, zf], [a, y + h, zf]], [0, 0, 1], [0.7, 0.7, 1.1, 1.1]);
    K.face([[a, y + h, zf], [b, y + h, zf], [b, y + h, zb], [a, y + h, zb]], [0, 1, 0], 0.8);
    K.face([[a, y, zb], [a, y, zf], [a, y + h, zf], [a, y + h, zb]], [-1, 0, 0], 0.6);
    K.face([[b, y, zb], [b, y, zf], [b, y + h, zf], [b, y + h, zb]], [1, 0, 0], 0.6);
    if (Q > 0.5 && K.R() < 0.6) { K.col(0xc8a060); const q = y + h * K.rnd(0.6, 0.8); K.face([[a + 0.01, q, zf + 0.004], [b - 0.01, q, zf + 0.004], [b - 0.01, q + 0.03, zf + 0.004], [a + 0.01, q + 0.03, zf + 0.004]], [0, 0, 1]); }
    x += t;
  }
}
export function shelf(K, w, h = 3, o = {}) {
  const gap = o.gap ?? 0.25, pal = o.pal || BOOKS;
  f.bookshelf(K, w, h, o.d || 0.6, o.col || C.woodD, { pal, rows: o.rows || Math.round(h / 0.62), fill: (k, x0, x1, y, rh) => {
    const r = k.R();
    if (r < gap * 0.4) f.bookStack(k, (x0 + x1) / 2, y, 0.05, 2, pal, 1.1);
    else if (r < gap) bookRow(k, x0, x0 + (x1 - x0) * k.rnd(0.3, 0.6), y, 0.02, rh - 0.14, pal);
    else bookRow(k, x0, x1, y, 0.02, rh - 0.14, pal);
    return true;
  } });
}
export function armchair(K, col = C.red) { f.sofa(K, 1.25, col, [0xb89a60, 0xd8ccb0]); }
export function sofa(K, w = 2.6, col = C.green) { f.sofa(K, w, col, [0xb89a60, 0x8a4a40]); }
export function chair(K, seat = C.red, col = C.woodD) {
  // sturdier, cheaper dining chair
  K.s(col, 'wood');
  for (const a of [-1, 1]) { K.box(a * 0.24, 0.27, 0.24, 0.07, 0.54, 0.07, { b: 0 }); K.box(a * 0.24, 0.7, -0.25, 0.07, 1.4, 0.07, { b: 0 }); K.ball(a * 0.24, 1.44, -0.25, 0.05, 0.06, 0.05, 6, 4); }
  K.box(0, 0.52, 0, 0.6, 0.08, 0.58, { b: 0.02 }); K.box(0, 1.32, -0.25, 0.56, 0.14, 0.08, { b: 0.02 });
  K.s(seat, 'cloth', F.velvet); K.box(0, 0.6, 0.02, 0.54, 0.1, 0.52, { b: 0.04 }); K.box(0, 0.98, -0.25, 0.4, 0.56, 0.07, { b: 0.03 });
}
export function tipped(K, fn, s = 1) { K.push(0, 0.3 * s, 0, 0, 0, HP * 0.95); fn(); K.pop(); }
export function sideTable(K, r = 0.5, h = 0.8) { f.roundTable(K, r, h, C.wood); }

export function grandfather(R) {
  const K = R.K;
  K.s(C.woodD, 'wood'); K.box(0, 0.3, 0, 0.9, 0.6, 0.6, { b: 0.03 }); K.box(0, 1.3, 0, 0.66, 1.5, 0.46, { b: 0.03 }); K.box(0, 2.4, 0, 0.86, 0.8, 0.56, { b: 0.03 });
  K.s(C.wood, 'wood'); K.extrude(archPts(1.0, 0.4, 0.35, 8).map(([a, b]) => [a, b + 2.8]), -0.3, 0.32, { b: 0.03 });
  K.s(0x1e1618); K.box(0, 1.3, 0.235, 0.4, 1.1, 0.02, { b: 0 });
  K.s(C.brass, 'plain', F.metal); K.box(0.03, 1.4, 0.25, 0.03, 0.7, 0.02, { b: 0 }); K.ball(0.05, 1.05, 0.26, 0.12, 0.12, 0.03, 10, 6); K.ball(0, 3.28, 0, 0.08);
  K.torus(0, 2.4, 0.29, 0.3, 0.035, 20, 5);
  R.art('clock', ART.clock, 0, 2.4, 0.285, 0.58, 0.58, { round: true, px: 96 });
  K.s(0x2a2028); K.rbox(0.06, 2.46, 0.3, 0.03, 0.2, 0.01, 0, 0, -0.8, { b: 0 }); K.rbox(-0.08, 2.42, 0.3, 0.03, 0.16, 0.01, 0, 0, 1.3, { b: 0 });
}

export function urn(K, s = 1, col = 0x4a6a9a) {
  K.push(0, 0, 0, 0, 0, 0, s);
  K.s(col, 'plain', F.gloss); K.lathe(0, 0, 0, [[0.2, 0, 0.7], [0.22, 0.06], [0.16, 0.12], [0.36, 0.45], [0.38, 0.65], [0.2, 0.9], [0.18, 1.0], [0.26, 1.08], [0.2, 1.08], [0.14, 0.95, 0.3], [0, 0.95, 0.2]], seg(14));
  K.s(0xe8e0d0, 'plain', F.gloss); K.lathe(0, 0.52, 0, [[0.378, 0], [0.388, 0.1]], seg(14));
  K.s(C.gold, 'plain', F.metal); for (const d of [-1, 1]) K.tube(curve([[d * 0.2, 0.95, 0], [d * 0.42, 0.98, 0], [d * 0.36, 0.72, 0]], 6), 0.03, 5);
  K.pop();
}
export function plinth(K, h = 1.1, w = 0.7, col = C.stone) {
  K.s(mul(col, 0.85), 'stone'); K.box(0, 0.1, 0, w + 0.16, 0.2, w + 0.16, { b: 0.03 });
  K.s(col, 'plain', F.marble); K.box(0, h / 2, 0, w, h - 0.2, w, { b: 0.03, ao: 0.2 });
  K.s(mul(col, 1.05), 'stone'); K.box(0, h - 0.06, 0, w + 0.16, 0.14, w + 0.16, { b: 0.03 });
}
export function bust(K, y, col = 0xd8d0c4) {
  K.s(col, 'plain', F.marble);
  K.lathe(0, y, 0, [[0.16, 0], [0.16, 0.05], [0.08, 0.1], [0.1, 0.18]], 10);
  K.ball(0, y + 0.32, 0, 0.32, 0.2, 0.18, 10, 6); K.cyl(0, y + 0.4, 0, 0.08, 0.08, 0.2, 8);
  K.ball(0, y + 0.72, 0.02, 0.15, 0.19, 0.17, 10, 8); K.ball(0, y + 0.7, 0.19, 0.03, 0.05, 0.04, 6, 4);
  K.s(mul(col, 0.85), 'plain', F.marble); K.ball(0, y + 0.8, -0.03, 0.165, 0.14, 0.17, 10, 6);
}
export function pottedFern(R, s = 1.3, col = 0x9a5a40) { f.planter(R.K, s, col, 0); R.flora.fern(0, 0.48 * s, 0, s * 0.95); }
export function pottedPalm(R, s = 1.4, col = 0x6a7a8a) {
  f.planter(R.K, s, col, 2);
  for (let i = 0; i < 9; i++) { R.flora.use(i % 2 ? 'fern' : 'green'); const l = 1.5 * s * R.rnd(0.8, 1.1); R.flora.frond(0, 0.5 * s + (i % 3) * 0.25, 0, i * 2.4, l, l * 0.28, 1.3, 1.7); }
}
/** Dust sheet thrown over furniture. */
export function sheeted(K, w, h, d, col = 0xc8c0b0) {
  K.s(col, 'cloth', F.cloth);
  const ph = K.R() * 6;
  K.grid(20, 8, (u, v) => {
    const a = u * TAU, c = Math.cos(a), s = Math.sin(a), sq = (q) => Math.sign(q) * Math.pow(Math.abs(q), 0.45);
    const top = Math.min(1, v / 0.4), side = Math.max(0, (v - 0.4) / 0.6), fold = 1 + Math.sin(a * 9 + ph) * 0.06 * side + side * 0.12;
    const r = Math.sin(top * HP) * fold;
    return [sq(c) * w * 0.5 * r, h * (1 - side) * (1 - 0.12 * top * top) + (s < 0 ? 0.15 * h * (1 - side) * -s : 0), sq(s) * d * 0.5 * r, 1 - side * 0.35];
  }, { su: w * 2, sv: h });
}

export function piano(R) {
  const K = R.K, col = 0x2e2428;
  const body = [[-0.9, 0.9], [0.9, 0.9], [0.9, 0.2], [0.6, -0.4], [0.2, -0.8], [0.1, -1.4], [-0.3, -1.7], [-0.8, -1.5], [-0.9, -1.0]];
  K.s(col, 'wood', F.gloss); K.slab(body, 0.8, 1.2, { b: 0.04, back: true });
  K.s(0xb88a48, 'wood'); K.slab(body.map(([x, z]) => [x * 0.88 - 0.05, z * 0.88]), 1.2, 1.21, { b: 0 });
  K.s(0xd8c8a0, 'plain', F.metal); for (let i = 0; i < 8; i++) K.box(-0.7 + i * 0.16, 1.22, -0.2 + i * 0.1, 0.015, 0.01, 1.8 - i * 0.18, { b: 0 });
  for (const [x, z] of [[-0.75, 0.75], [0.75, 0.75], [-0.4, -1.4]]) { K.s(col, 'wood', F.gloss); K.lathe(x, 0, z, [[0.05, 0], [0.07, 0.1], [0.1, 0.7], [0.12, 0.8]], 8); }
  K.s(col, 'wood', F.gloss); K.box(0, 0.86, 1.05, 1.8, 0.12, 0.36, { b: 0.02 });
  R.flat('keys', PAINT.keys, 0, 0.925, 1.06, 1.6, 0.3, { px: 256 });
  K.push(-0.9, 1.22, 0, 0, 0, 0.55); K.s(col, 'wood', F.gloss); K.slab(body.map(([x, z]) => [x + 0.9, z]), 0, 0.05, { b: 0.01, back: true }); K.pop();
  K.rod([0.6, 1.2, 0.3], [0.35, 2.0, 0.3], 0.02, 0.02, 4);
  K.box(0, 0.5, 1.75, 1.0, 0.1, 0.45, { b: 0.03 }); for (const a of [-1, 1]) for (const b of [-1, 1]) K.box(a * 0.42, 0.25, 1.75 + b * 0.16, 0.07, 0.5, 0.07, { b: 0 });
}

export function cabinet(K, w, h = 1, d = 0.7, col = C.wood, o = {}) { f.cabinet(K, w, h, d, col, o); }
export function hutch(K, w = 2.2, col = C.woodD) {
  f.cabinet(K, w, 1.0, 0.7, col);
  K.s(col, 'wood'); K.box(0, 1.8, -0.3, w - 0.1, 1.6, 0.08, { b: 0 });
  for (const s of [-1, 1]) K.box(s * (w / 2 - 0.1), 1.8, -0.1, 0.1, 1.6, 0.45, { b: 0.02 });
  K.box(0, 2.65, -0.08, w + 0.1, 0.16, 0.55, { b: 0.03 }); K.box(0, 1.8, -0.1, w - 0.2, 0.05, 0.42, { b: 0 });
  for (let i = 0; i < Math.floor(w / 0.45); i++) for (const y of [1.0, 1.83]) {
    if (K.R() < 0.25) continue;
    K.push(-w / 2 + 0.4 + i * 0.45, y + 0.2, -0.18, 0, 1.3); f.plate(K, 0, 0, 0, 0.19, K.pick([0xe8e0d0, 0xc8d4e8, 0xe0d0b0])); K.pop();
  }
}
export function armor(K) {
  K.s(C.stoneD, 'stone'); K.box(0, 0.1, 0, 0.8, 0.2, 0.7, { b: 0.03 });
  K.s(0x9aa0ac, 'plain', F.metal);
  for (const s of [-1, 1]) { K.cyl(s * 0.15, 0.2, 0, 0.09, 0.11, 0.9, 8); K.ball(s * 0.15, 0.65, 0.06, 0.1); K.box(s * 0.15, 0.26, 0.08, 0.16, 0.12, 0.3); K.ball(s * 0.36, 1.62, 0, 0.17, 0.14, 0.17); K.rod([s * 0.38, 1.6, 0], [s * 0.4, 1.1, 0.15], 0.09, 0.07, 8); }
  K.lathe(0, 1.0, 0, [[0.26, 0], [0.22, 0.2], [0.3, 0.5], [0.26, 0.68], [0.1, 0.75]], 10);
  K.ball(0, 1.95, 0, 0.17, 0.21, 0.19, 10, 8);
  K.s(0x1a1a20); K.box(0, 1.97, 0.17, 0.2, 0.03, 0.04, { b: 0 });
  K.s(C.red, 'cloth'); K.ball(0, 2.2, -0.05, 0.05, 0.12, 0.22, 6, 5);
  K.s(C.woodD, 'wood'); K.rod([0.45, 0.2, 0.2], [0.45, 2.7, 0.2], 0.025, 0.025, 5); K.s(0xb0b4c0, 'plain', F.metal); K.rod([0.45, 2.7, 0.2], [0.45, 3.05, 0.2], 0.06, 0.005, 4);
}

export function globeStand(R) {
  const K = R.K;
  for (let i = 0; i < 3; i++) { const a = i * 2.09; K.s(C.woodD, 'wood'); K.rod([Math.cos(a) * 0.45, 0, Math.sin(a) * 0.45], [Math.cos(a) * 0.5, 1.1, Math.sin(a) * 0.5], 0.04, 0.05, 6); }
  K.ring(0, 1.1, 0, 0.55, 0.05, 20, 5);
  K.push(0, 1.15, 0, 0.5, 0, 0.4);
  K.s(0x6a8a90, 'plain', F.gloss); K.ball(0, 0, 0, 0.45, 0.45, 0.45, 16, 10);
  for (let i = 0; i < 9; i++) { K.s(i % 2 ? 0xc8b080 : 0xa8a070); K.push(0, 0, 0, i * 2.4, Math.sin(i * 1.7) * 0.8); K.ball(0, 0, 0.42, 0.18, 0.13, 0.05, 8, 4, { ao: 0 }); K.pop(); }
  K.s(C.brass, 'plain', F.metal); K.torus(0, 0, 0, 0.5, 0.02, 20, 4); K.pop();
}

export { f, sci, barrel, crate, curve, archPts, sag, roundRect, mix, rgb, V, TILE };
