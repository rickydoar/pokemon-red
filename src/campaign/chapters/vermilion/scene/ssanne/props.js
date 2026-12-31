import { roundRect, circlePts, curve, sag, archPts } from '../../../../../hd/town/kit.js';
import { FLOWERS, bush } from '../../../../../hd/town/parts.js';
import * as f from '../../../../../hd/rooms/cozy/furn.js';
import * as sea from '../../../../../hd/rooms/cozy/nautical.js';
import { F, C, HP, TAU, PI, Q, seg, many, mul, mix, brass, metal, wood, paint, cloth, slab, rslab, disc, hring, remap, pane } from './kit.js';

// Fittings of a liner. Furniture stands at the origin facing +Z; wall pieces sit on z = 0.

// ---------------- walls and rails ----------------
export function porthole(K, x, y, r = 0.3) {
  pane(K, circlePts(r, 20).map(([a, b]) => [x + a, y + b]), 0.03);
  brass(K);
  K.push(x, y, 0, 0, HP); K.lathe(0, 0, 0, [[r + 0.11, 0], [r + 0.11, 0.05], [r + 0.07, 0.1], [r + 0.01, 0.09], [r - 0.01, 0.03]], seg(20, 12)); K.pop();
  if (Q > 0.6) for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; K.ball(x + Math.cos(a) * (r + 0.07), y + Math.sin(a) * (r + 0.07), 0.1, 0.022, 0.022, 0.018, 5, 3); }
}

/** Rectangular window with a view of the sea. */
export function windowPane(K, x, y, w, h, o = {}) {
  const r = o.r ?? 0.08;
  pane(K, roundRect(w, h, r, 3).map(([a, b]) => [x + a, y + b]), 0.03);
  const t = o.t ?? 0.08;
  wood(K, o.col ?? C.teakD);
  for (const s of [-1, 1]) { K.box(x + s * (w / 2 + t / 2 - 0.02), y, 0.05, t, h + t * 2 - 0.04, 0.1, { b: 0.02 }); K.box(x, y + s * (h / 2 + t / 2 - 0.02), 0.055, w + t * 2 - 0.04, t, 0.11, { b: 0.02 }); }
  const n = o.bars ?? 1;
  for (let i = 1; i <= n; i++) K.box(x - w / 2 + (w * i) / (n + 1), y, 0.05, 0.04, h, 0.04, { b: 0 });
}

/** Drapes either side of an opening. */
export function drapes(K, x, y0, y1, w, col, tie = C.gold) {
  brass(K); K.rod([x - w / 2 - 0.3, y1 + 0.08, 0.14], [x + w / 2 + 0.3, y1 + 0.08, 0.14], 0.022, 0.022, 6);
  for (const s of [-1, 1]) K.ball(x + s * (w / 2 + 0.32), y1 + 0.08, 0.14, 0.05, 0.05, 0.05, 6, 4);
  for (const s of [-1, 1]) {
    cloth(K, col);
    const e = x + s * (w / 2 + 0.22);
    K.grid(12, 6, (u, v) => {
      const pinch = v < 0.62 ? 1 - 0.5 * (v / 0.62) ** 1.5 : 0.5 + 0.35 * ((v - 0.62) / 0.38), fo = Math.sin(u * TAU * 3);
      return [e - s * u * 0.42 * pinch, y1 + 0.06 - v * (y1 - y0 + 0.06), 0.15 + fo * 0.035, 0.85 + fo * 0.18];
    }, { two: true, su: 0.5, sv: y1 - y0 });
    cloth(K, tie); K.box(e - s * 0.1, y1 + 0.06 - 0.62 * (y1 - y0 + 0.06), 0.16, 0.26, 0.05, 0.12, { b: 0.02 });
  }
}

/** Ship's rail along a polyline [[x,z]]. */
export function rail(K, pts, o = {}) {
  const h = o.h ?? 1.05, y = o.y ?? 0, gap = o.gap ?? 1.6;
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, az] = pts[i], [bx, bz] = pts[i + 1], len = Math.hypot(bx - ax, bz - az);
    if (len < 0.05) continue;
    const n = Math.max(1, Math.round(len / gap));
    wood(K, o.top ?? C.teak); K.beam([ax, y + h, az], [bx, y + h, bz], 0.13, 0.08, { b: 0.025, ext: 0.06 });
    paint(K, o.col ?? C.white);
    for (const k of [0.36, 0.68]) K.rod([ax, y + h * k, az], [bx, y + h * k, bz], 0.025, 0.025, 5, { top: false });
    K.beam([ax, y + 0.06, az], [bx, y + 0.06, bz], 0.08, 0.14, { b: 0, ext: 0.04 });
    for (let j = i ? 1 : 0; j <= n; j++) { const t = j / n; K.cyl(ax + (bx - ax) * t, y, az + (bz - az) * t, 0.04, 0.035, h, 6, { top: false }); }
  }
}

export function lifeRing(K, x, y, z, r = 0.3, col = 0xf05a30) {
  for (let i = 0; i < 8; i++) {
    K.mat(i % 2 ? C.linen : col, 'plain', F.gloss);
    K.push(x, y, z, 0, 0, (i / 8) * TAU); K.torus(0, 0, 0, r, r * 0.3, 4, 7, TAU / 8); K.pop();
  }
  if (Q > 0.6) {
    K.mat(C.rope, 'rope');
    for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU + 0.4, p = (t, q) => [x + Math.cos(t) * q, y + Math.sin(t) * q, z]; K.tube(curve([p(a, r * 1.25), p(a + HP / 2, r * 1.45), p(a + HP, r * 1.25)], 5), 0.015, 3); }
  }
}

/** Pennants on a line between two points. */
export function bunting(B, A, Z, drop = 0.6, cols = [C.red, C.gold, C.blue, C.linen, 0x3aa88a], size = 0.42) {
  const { K, C: W } = B;
  K.mat(0xf0e6d0, 'rope'); K.tube(sag(A, Z, drop, 14), 0.018, 3);
  const len = Math.hypot(Z[0] - A[0], Z[2] - A[2]), n = Math.max(2, Math.floor(len / (size * (Q < 0.6 ? 1.8 : 1.3))));
  const ang = Math.atan2(-(Z[2] - A[2]), Z[0] - A[0]);
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n;
    W.push(A[0] + (Z[0] - A[0]) * t, A[1] + (Z[1] - A[1]) * t - drop * 4 * t * (1 - t), A[2] + (Z[2] - A[2]) * t, ang);
    W.mat(cols[i % cols.length], 'cloth', F.cloth); W.phase = W.R(); W.swayFn = (x, y) => (-y / size) * 0.16;
    const sq = i % 4 === 3;
    W.grid(1, 2, (u, v) => [(u - 0.5) * size * (sq ? 1 : 1 - v * 0.96), -v * size * (sq ? 0.95 : 1.25), 0], { n: () => [0, 0.5, 1] });
    W.swayFn = null; W.pop();
  }
}

/** String of chasing bulbs. */
export function festoon(B, A, Z, drop = 0.4, cols = [0xffc070, 0xff8a90, 0x90d0ff], gap = 0.55) {
  const { K } = B;
  K.mat(0x3a3440, 'plain'); K.tube(sag(A, Z, drop, 12), 0.012, 3);
  const n = Math.max(3, Math.round(Math.hypot(Z[0] - A[0], Z[2] - A[2]) / gap));
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n, x = A[0] + (Z[0] - A[0]) * t, y = A[1] + (Z[1] - A[1]) * t - drop * 4 * t * (1 - t) - 0.07, z = A[2] + (Z[2] - A[2]) * t, c = cols[i % cols.length];
    K.mat(c, 'plain', F.twinkle); K.phase = (i % 4) / 4; K.ball(x, y, z, 0.06, 0.075, 0.06, 6, 4);
    if (i % 2 === 0) B.glow(x, y, z, c, 0.35, 0.3, 0.3);
  }
  K.phase = 0;
}

export function flagPole(B, x, y, z, h, col = C.red, o = {}) {
  const { K, C: W } = B;
  paint(K, o.pole ?? C.white); K.cyl(x, y, z, 0.07, 0.045, h, 8);
  brass(K); K.ball(x, y + h + 0.06, z, 0.09, 0.09, 0.09, 8, 6);
  const w = o.w ?? 1.3, fh = o.fh ?? 0.8;
  W.push(x + 0.04, y + h - fh / 2 - 0.05, z, o.ry ?? -0.3);
  W.mat(col, 'cloth', F.cloth); W.phase = W.R(); W.swayFn = (px) => (px / w) * 0.4;
  const fn = (u, v) => { const k = o.pennant ? 1 - u * 0.95 : 1; return [u * w, (v - 0.5) * fh * k - u * 0.08, Math.sin(u * 7) * 0.07 * u, 0.9 + 0.1 * Math.sin(u * 7)]; };
  if (o.stripes) W.cells(8, o.stripes.length, fn, (i, j) => o.stripes[j], { n: () => [0, 0.4, 1] });
  else W.grid(8, 3, fn, { n: () => [0, 0.4, 1] });
  W.swayFn = null; W.pop();
}

// ---------------- deck machinery ----------------
export function bollard(K, col = C.iron) {
  metal(K, col); K.box(0, 0.05, 0, 1.1, 0.1, 0.5, { b: 0.03 });
  for (const s of [-1, 1]) K.lathe(s * 0.3, 0.08, 0, [[0.16, 0], [0.13, 0.1], [0.13, 0.42], [0.19, 0.46], [0.18, 0.54], [0, 0.56]], 10);
}
export function coil(K, x, y, z, r = 0.4) {
  K.mat(C.rope, 'rope');
  const turns = Q < 0.6 ? 3 : 4, n = turns * 12;
  K.tube(Array.from({ length: n + 1 }, (_, i) => { const t = i / n, a = t * TAU * turns, q = r * (1 - t * 0.55); return [x + Math.cos(a) * q, y + 0.05 + t * 0.08, z + Math.sin(a) * q]; }), 0.055, 5);
}
export function capstan(K, col = C.navy) {
  metal(K, C.iron); K.cyl(0, 0, 0, 0.6, 0.55, 0.12, 14);
  paint(K, col); K.lathe(0, 0.1, 0, [[0.45, 0], [0.32, 0.2], [0.3, 0.5], [0.45, 0.68], [0.45, 0.78], [0, 0.85]], 14);
  brass(K); K.cyl(0, 0.92, 0, 0.2, 0.15, 0.08, 10);
  K.mat(C.rope, 'rope'); for (let i = 0; i < 3; i++) hring(K, 0, 0.36 + i * 0.09, 0, 0.35, 0.05, 14, 5);
}
/** Cowl ventilator facing +Z. */
export function cowl(K, s = 1, col = C.white, inner = C.red) {
  K.push(0, 0, 0, 0, 0, 0, s);
  const m = seg(16, 10);
  paint(K, col); K.cyl(0, 0, 0, 0.42, 0.4, 0.12, m);
  K.cyl(0, 0.1, 0, 0.28, 0.28, 0.9, m, { top: false, k0: 0.8 });
  K.ball(0, 1.05, 0.02, 0.36, 0.38, 0.38, m, 10, { ao: 0.1 });
  // bell mouth tipped up toward the camera
  K.push(0, 1.08, 0.05, 0, 1.05);
  K.lathe(0, 0, 0, [[0.3, 0], [0.36, 0.2], [0.48, 0.4], [0.6, 0.5]], m);
  hring(K, 0, 0.5, 0, 0.6, 0.05, m, 5);
  K.mat(inner, 'plain', F.enamel); K.lathe(0, 0, 0, [[0.58, 0.5], [0.44, 0.4, 0.9], [0.3, 0.3, 0.7], [0, 0.28, 0.5]], m);
  K.pop(); K.pop();
}
export function mushroom(K, s = 1, col = 0xe8e2d4) {
  paint(K, col); K.lathe(0, 0, 0, [[0.3 * s, 0], [0.28 * s, 0.5 * s], [0.5 * s, 0.55 * s], [0.5 * s, 0.68 * s], [0.3 * s, 0.82 * s], [0, 0.86 * s]], 12);
  K.mat(C.ink, 'plain'); K.cyl(0, 0.42 * s, 0, 0.3 * s, 0.3 * s, 0.1 * s, 12, { top: false });
}
/** Louvered vent box. */
export function ventBox(K, w = 1.6, h = 0.8, d = 1) {
  paint(K, 0xe4e6e4); K.box(0, h / 2, 0, w, h, d, { b: 0.06, ao: 0.2 });
  K.mat(0x4a5262, 'plain'); K.box(0, h / 2, d / 2, w - 0.3, h - 0.3, 0.02, { b: 0 });
  paint(K, 0xc8ccd0); for (let i = 0; i < 4; i++) K.rbox(0, 0.22 + (i * (h - 0.44)) / 3, d / 2 + 0.02, w - 0.3, 0.06, 0.06, 0.5, 0, 0, { b: 0 });
  metal(K, 0x8a94a0); K.cyl(0, h, 0, Math.min(w, d) * 0.32, Math.min(w, d) * 0.32, 0.06, 14);
}
/** Raised skylight. */
export function skylight(K, w, d, h = 0.35) {
  wood(K, C.teakD); K.box(0, h / 2, 0, w, h, d, { b: 0.03, ao: 0.2 });
  const rise = Math.min(w, d) * 0.25;
  for (const s of [-1, 1]) {
    K.mat(0xc8a878, 'plain', F.lamp); K.face([[-w / 2 + 0.05, h, s * (d / 2 - 0.03)], [w / 2 - 0.05, h, s * (d / 2 - 0.03)], [w / 2 - 0.05, h + rise, 0], [-w / 2 + 0.05, h + rise, 0]], [0, 1, s * 0.5], 0.7);
    brass(K); const n = Math.max(2, Math.round(w / 0.5));
    for (let i = 0; i <= n; i++) { const x = -w / 2 + 0.05 + ((w - 0.1) * i) / n; K.beam([x, h + 0.02, s * d / 2], [x, h + rise + 0.02, 0], 0.04, 0.04, { b: 0 }); }
    wood(K, C.teak); K.face([[s * w / 2, h, -d / 2], [s * w / 2, h, d / 2], [s * w / 2, h + rise, 0]], [s, 0, 0]);
  }
  wood(K, C.teak); K.box(0, h + rise + 0.02, 0, w + 0.06, 0.08, 0.12, { b: 0.02 });
}
/** Cargo hatch with a tarpaulin. */
export function hatch(K, w, d, col = 0x5a7a6a) {
  paint(K, 0xd8d8d0); K.box(0, 0.25, 0, w, 0.5, d, { b: 0.05, ao: 0.25 });
  K.mat(col, 'cloth'); K.grid(10, 8, (u, v) => { const a = u * 2 - 1, b = v * 2 - 1, e = Math.max(Math.abs(a), Math.abs(b)); return [a * (w / 2 + 0.06), 0.5 + 0.22 * (1 - e ** 4) - (e > 0.99 ? 0.18 : 0) + Math.sin(u * 20) * 0.015, b * (d / 2 + 0.06), 0.85 + 0.2 * (1 - e)]; }, { flip: true, su: w, sv: d });
  K.mat(C.rope, 'rope'); for (let i = 1; i < 4; i++) { const x = -w / 2 + (w * i) / 4; K.tube([[x, 0.3, -d / 2 - 0.08], [x, 0.56, -d / 2], [x, 0.73, -d * 0.2], [x, 0.73, d * 0.2], [x, 0.56, d / 2], [x, 0.3, d / 2 + 0.08]], 0.025, 4); }
}
/** Funnel, raked aft. */
export function funnel(K, rx, rz, h) {
  const n = seg(28, 16);
  K.push(0, 0, 0, 0, 0.1, 0, [rx, 1, rz]);
  const band = (y0, y1, col, e = 0) => { paint(K, col); const r = (y) => 1 - (y / h) * 0.1 + e; K.lathe(0, 0, 0, [[r(y0), y0, y0 === 0 ? 0.8 : 1], [r(y1), y1]], n); };
  band(0, h * 0.5, C.red); band(h * 0.5, h * 0.56, C.white, 0.005); band(h * 0.56, h * 0.66, C.navy, 0.005); band(h * 0.66, h * 0.72, C.white, 0.005); band(h * 0.72, h * 0.8, C.red); band(h * 0.8, h, C.ink, 0.01);
  paint(K, C.ink); K.lathe(0, h, 0, [[0.91, -0.05], [0.95, 0], [0.93, 0.08], [0.82, 0.08], [0.8, -0.5, 0.3], [0, -0.5, 0.2]], n);
  paint(K, C.white); K.lathe(0, 0, 0, [[1.12, -0.3], [1.1, 0.25], [1, 0.35]], n);
  K.pop();
  // steam pipe and emblem
  brass(K); K.cyl(0, 0, -rz - 0.05, 0.08, 0.08, h * 0.9, 8);
  for (const s of [-1, 1]) {
    K.push(s * (rx * 0.97 + 0.02), h * 0.3, h * 0.03, s * HP);
    paint(K, C.white); disc(K, 0, 0, -0.1, Math.min(0.6, h * 0.16), 0.14, 20);
    anchorMark(K, 0, 0, 0.05, Math.min(0.42, h * 0.11), C.navy);
    K.pop();
  }
}
/** Flat anchor emblem in the XY plane. */
export function anchorMark(K, x, y, z, s, col = C.brass, fx = F.metal) {
  K.mat(col, 'plain', fx); K.push(x, y, z, 0, 0, 0, s);
  K.box(0, 0, 0, 0.14, 1.5, 0.08, { b: 0.02 }); K.box(0, 0.45, 0, 0.8, 0.12, 0.08, { b: 0.02 });
  K.torus(0, 0.88, 0, 0.16, 0.05, 12, 5);
  K.push(0, -0.1, 0, 0, 0, PI + 0.35); K.torus(0, 0, 0, 0.65, 0.08, 12, 5, PI - 0.7); K.pop();
  for (const d of [-1, 1]) K.extrude([[d * 0.5, -0.3], [d * 0.85, -0.35], [d * 0.72, 0.05]], -0.04, 0.04, { b: 0.01 });
  K.pop();
}
/** Lifeboat lying along Z. */
export function lifeboat(K, L = 6, W = 2, o = {}) {
  const n = seg(14, 8), D = 0.8;
  const P = (u, v, k = 1) => { const t = u * 2 - 1, w = (W / 2) * Math.pow(Math.max(0, 1 - Math.abs(t) ** 2.4), 0.6) * k, a = v * HP; return [Math.sin(a) * w, D - Math.cos(a) * D + t * t * 0.25, (t * L) / 2]; };
  const hullC = o.col ?? C.white;
  for (const s of [-1, 1]) {
    paint(K, hullC); K.grid(n, 4, (u, v) => { const p = P(u, v * 0.8); return [p[0] * s, p[1], p[2], 0.75 + v * 0.25]; }, { flip: s > 0 });
    paint(K, o.band ?? 0xf07a30); K.grid(n, 1, (u, v) => { const p = P(u, 0.8 + v * 0.2, 1.01); return [p[0] * s, p[1], p[2]]; }, { flip: s > 0 });
    wood(K, C.teak); K.tube(Array.from({ length: n + 1 }, (_, i) => { const p = P(i / n, 1); return [p[0] * s, p[1] + 0.02, p[2]]; }), 0.06, 5);
  }
  if (o.cover) {
    K.mat(o.cover, 'cloth');
    K.grid(n, 6, (u, v) => { const p = P(u, 1), a = v * 2 - 1; return [p[0] * a, p[1] + 0.03 + (1 - a * a) * 0.35 * Math.min(1, p[0] * 2), p[2], 0.85 + (1 - Math.abs(a)) * 0.2]; }, { su: L, sv: W });
    K.mat(C.rope, 'rope'); for (let i = 1; i < 6; i++) { const p = P(i / 6, 1); K.tube([[-p[0], p[1], p[2]], [0, p[1] + 0.4 * Math.min(1, p[0] * 2), p[2]], [p[0], p[1], p[2]]], 0.02, 3); }
  } else {
    for (const s of [-1, 1]) { wood(K, C.teakL); K.grid(n, 3, (u, v) => { const p = P(u, 0.3 + v * 0.7, 0.94); return [p[0] * s, p[1] + 0.05, p[2] * 0.98, 0.7 + v * 0.3]; }, { flip: s < 0 }); }
    for (let i = -2; i <= 2; i++) { const p = P(0.5 + i * 0.14, 1); wood(K, C.teakL); K.box(0, p[1] - 0.18, p[2], p[0] * 1.85, 0.06, 0.3, { b: 0.01 }); }
    wood(K, 0xd8b080); for (const s of [-1, 1]) K.rod([s * 0.3, D - 0.1, -1.6], [s * 0.4, D - 0.1, 1.6], 0.03, 0.03, 5);
  }
  metal(K, C.iron); for (const z of [-L * 0.25, L * 0.25]) K.box(0, 0.05, z, W * 0.7, 0.3, 0.2, { b: 0.03 });
}
/** Davit arm arching toward +X. */
export function davit(K, h = 2.2, reach = 1.4) {
  paint(K, C.white); K.cyl(0, 0, 0, 0.16, 0.12, 0.3, 8);
  K.tube(curve([[0, 0.1, 0], [0, h * 0.6, 0], [reach * 0.3, h * 0.95, 0], [reach, h, 0]], 10), 0.08, 6);
  K.mat(C.rope, 'rope'); K.rod([reach, h, 0], [reach, h * 0.45, 0], 0.02, 0.02, 3, { top: false });
}
/** Low white deckhouse. */
export function deckhouse(K, w, d, h, o = {}) {
  const r = o.r ?? 0.5;
  paint(K, o.col ?? C.white); rslab(K, 0, 0, w, d, r, -0.05, h, { b: 0.05 });
  paint(K, o.band ?? C.navy); rslab(K, 0, 0, w + 0.04, d + 0.04, r, -0.05, 0.22, { b: 0 });
  K.mat(o.roof ?? 0x7f9a94, 'plain'); rslab(K, 0, 0, w - 0.3, d - 0.3, Math.max(0.1, r - 0.15), h, h + 0.03, { b: 0 });
  if (h > 0.9 && o.windows !== false) {
    const y = h * 0.58;
    for (const [ry, len, off] of [[0, w, d / 2], [HP, d, w / 2], [-HP, d, w / 2]]) {
      K.push(0, 0, 0, ry);
      const n = Math.floor((len - r * 2) / 1.3);
      for (let i = 0; i < n; i++) {
        const x = (i - (n - 1) / 2) * 1.3;
        pane(K, roundRect(0.8, Math.min(0.5, h * 0.36), 0.12, 2).map(([a, b]) => [x + a, y + b]), off + 0.015, F.glass, 0x6a90c0);
      }
      K.pop();
    }
  }
}
export function lifeRaft(K) {
  metal(K, C.iron); K.box(0, 0.15, 0, 0.9, 0.3, 0.5, { b: 0.02 });
  K.push(0, 0.62, 0, 0, 0, HP);
  paint(K, C.white); K.lathe(0, -0.65, 0, [[0, 0], [0.25, 0.03], [0.34, 0.15], [0.34, 1.15], [0.25, 1.27], [0, 1.3]], 12);
  paint(K, 0xf07a30); for (const y of [-0.3, 0.22]) K.cyl(0, y, 0, 0.35, 0.35, 0.08, 12, { top: false });
  K.pop();
}

// ---------------- furniture ----------------
/** Bed with its head at -Z. */
export function bed(K, w, l, o = {}) {
  const fr = o.frame ?? C.teakD, cov = o.cover ?? C.navy, acc = o.acc ?? C.gold, hh = o.head ?? 1.25;
  wood(K, fr); K.box(0, 0.24, 0, w, 0.3, l, { b: 0.04, ao: 0.25 });
  for (const a of [-1, 1]) for (const b of [-1, 1]) K.box(a * (w / 2 - 0.06), 0.1, b * (l / 2 - 0.06), 0.12, 0.2, 0.12, { b: 0.02 });
  // headboard
  const hz = -l / 2;
  if (o.style === 'brass') {
    brass(K);
    for (const s of [-1, 1]) { K.cyl(s * (w / 2 - 0.04), 0, hz + 0.04, 0.045, 0.045, hh, 8); K.ball(s * (w / 2 - 0.04), hh + 0.05, hz + 0.04, 0.08, 0.08, 0.08, 8, 6); K.cyl(s * (w / 2 - 0.04), 0, -hz - 0.04, 0.045, 0.045, 0.85, 8); K.ball(s * (w / 2 - 0.04), 0.9, -hz - 0.04, 0.07, 0.07, 0.07, 8, 6); }
    K.rod([-w / 2, hh - 0.05, hz + 0.04], [w / 2, hh - 0.05, hz + 0.04], 0.035); K.rod([-w / 2, 0.8, -hz - 0.04], [w / 2, 0.8, -hz - 0.04], 0.03);
    const n = Math.round(w / 0.22);
    for (let i = 1; i < n; i++) { const x = -w / 2 + (w * i) / n; K.rod([x, 0.4, hz + 0.04], [x, hh - 0.05, hz + 0.04], 0.016, 0.016, 4, { top: false }); K.rod([x, 0.35, -hz - 0.04], [x, 0.8, -hz - 0.04], 0.016, 0.016, 4, { top: false }); }
  } else if (o.style === 'soft') {
    wood(K, fr); K.extrude(archPts(w + 0.1, hh, 0.35, 10), hz - 0.02, hz + 0.08, { b: 0.03 });
    cloth(K, o.pad ?? acc); K.extrude(archPts(w - 0.12, hh - 0.5, 0.28, 10).map(([a, b]) => [a, b + 0.4]), hz + 0.06, hz + 0.16, { b: 0.05 });
    cloth(K, mul(o.pad ?? acc, 0.7)); for (let i = 0; i < 5; i++) K.ball((i - 2) * (w / 6), hh - 0.3 - (i % 2) * 0.12, hz + 0.165, 0.025, 0.025, 0.015, 5, 3);
    wood(K, fr); K.box(0, 0.36, -hz - 0.04, w + 0.04, 0.5, 0.1, { b: 0.03 });
  } else {
    wood(K, fr); K.extrude(archPts(w + 0.06, hh, 0.22, 8), hz - 0.02, hz + 0.1, { b: 0.03 });
    wood(K, mix(fr, 0xffffff, 0.1)); K.box(0, hh * 0.62, hz + 0.11, w - 0.3, hh * 0.4, 0.04, { b: 0.02 });
    brass(K); K.box(0, hh * 0.62, hz + 0.135, w * 0.3, 0.04, 0.01, { b: 0 });
    wood(K, fr); K.box(0, 0.4, -hz - 0.05, w + 0.04, 0.62, 0.1, { b: 0.03 });
    for (const s of [-1, 1]) { K.box(s * (w / 2), hh / 2, hz + 0.05, 0.12, hh, 0.14, { b: 0.02 }); K.ball(s * w / 2, hh + 0.06, hz + 0.05, 0.07, 0.07, 0.07, 8, 5); }
  }
  // mattress
  cloth(K, C.linen); K.box(0, 0.5, 0, w - 0.06, 0.24, l - 0.16, { b: 0.08 });
  // cover
  const z0 = hz + (o.open ? 1.15 : 0.85), z1 = -hz - 0.06, cw = w + 0.04;
  K.mat(cov, 'cloth', o.stripe ? F.stripe : F.quilt); K.phase = o.stripe ? 0 : (o.check ?? 0.6);
  let n0 = K.n;
  const drop = 0.3;
  K.grid(Q < 0.6 ? 8 : 14, Q < 0.6 ? 6 : 10, (u, v) => {
    const s = (u - 0.5) * (cw + drop * 2), ex = Math.max(0, Math.abs(s) - cw / 2), zz = z0 + v * (z1 - z0 + drop * 0.8), ez = Math.max(0, zz - z1);
    const puff = 0.05 * Math.sin(Math.min(1, Math.max(0, (s / cw + 0.5))) * PI) + Math.sin(v * 9 + u * 5) * 0.012;
    return [Math.sign(s) * (Math.min(Math.abs(s), cw / 2) + Math.min(ex, 0.05)), 0.66 + puff - ex - ez * (o.style === 'brass' ? 1 : 0.6), Math.min(zz, z1) + Math.min(ez, 0.04), 1 - (ex + ez) * 0.6];
  }, { flip: true });
  remap(K, n0, o.stripe ? (x, y, z) => [z * (o.stripe || 2.5), x] : (x, y, z) => [x + (0.66 - y) * Math.sign(x), z]);
  K.phase = 0;
  // turned-down sheet
  cloth(K, C.linen); K.box(0, 0.68, z0 + 0.12, cw + 0.08, 0.1, 0.34, { b: 0.05 });
  if (o.open) { // a corner folded back
    cloth(K, mix(cov, 0xffffff, 0.55));
    K.grid(6, 6, (u, v) => { const k = u * (1 - v); return [cw / 2 - 0.02 - k * w * 0.75, 0.74 + Math.sin(u * PI) * 0.05 * (1 - v) + (1 - u) * 0.02, z0 + 0.25 + v * w * 0.7]; }, { flip: true });
    cloth(K, C.linen); K.face([[cw / 2 - 0.01, 0.725, z0 + 0.2], [cw / 2 - w * 0.72, 0.725, z0 + 0.2], [cw / 2 - 0.01, 0.725, z0 + 0.22 + w * 0.66]], [0, 1, 0]);
  }
  if (o.throw !== false) { cloth(K, o.throw ?? acc); K.box(0, 0.69, z1 - 0.38, cw + 0.14, 0.12, 0.46, { b: 0.05 }); for (const s of [-1, 1]) K.box(s * (cw / 2 + 0.07), 0.55, z1 - 0.38, 0.05, 0.3, 0.46, { b: 0.02 }); }
  // pillows
  const np = w > 1.5 ? 2 : 1, pw = (w - 0.25) / np;
  for (let i = 0; i < np; i++) {
    const x = (i - (np - 1) / 2) * pw;
    f.cushion(K, x, 0.72, hz + 0.42, pw - 0.06, 0.2, 0.48, C.linen, 0.6);
    if (o.pillows !== false) f.pillow(K, x * 0.9, 0.86, hz + 0.68, Math.min(0.5, pw * 0.7), 0.36, 0.18, i % 2 ? (o.acc2 ?? acc) : acc, (i ? -1 : 1) * 0.12, -0.45, 0, o.pstripe);
  }
}

export function bunk(K, w, l, o = {}) {
  bed(K, w, l, { ...o, head: 1.0, pillows: false });
  const fr = o.frame ?? C.teak;
  wood(K, fr);
  for (const a of [-1, 1]) for (const b of [-1, 1]) K.box(a * (w / 2 - 0.04), 0.95, b * (l / 2 - 0.04), 0.1, 1.9, 0.1, { b: 0.02 });
  K.box(0, 1.25, 0, w, 0.12, l, { b: 0.03 });
  K.box(-w / 2 + 0.04, 1.62, -0.3, 0.05, 0.08, l - 0.7, { b: 0.01 }); K.box(w / 2 - 0.04, 1.62, -0.3, 0.05, 0.08, l - 0.7, { b: 0.01 });
  cloth(K, C.linen); K.box(0, 1.38, 0, w - 0.08, 0.16, l - 0.12, { b: 0.06 });
  cloth(K, o.cover2 ?? o.cover); K.box(0, 1.43, 0.3, w - 0.02, 0.14, l - 0.7, { b: 0.06 });
  f.cushion(K, 0, 1.52, -l / 2 + 0.35, w - 0.35, 0.16, 0.4, C.linen, 0.6);
  wood(K, C.teakL); const s = o.ladder ?? 1;
  for (const d of [-0.22, 0.22]) K.box(s * (w / 2 + 0.06), 0.85, l / 2 - 0.45 + d, 0.05, 1.7, 0.05, { b: 0.01 });
  for (let i = 0; i < 5; i++) K.box(s * (w / 2 + 0.06), 0.3 + i * 0.3, l / 2 - 0.45, 0.04, 0.04, 0.44, { b: 0 });
}

export function nightstand(B, col = C.teak, lamp = C.navy, shade = 0xffd090) {
  const K = B.K;
  f.cabinet(K, 0.6, 0.62, 0.5, col, { rows: 2, n: 1 });
  f.tableLamp(B, -0.08, 0.62, -0.05, shade, lamp, 0.85);
}

export function suitcase(K, x, y, z, w, h, d, col, ry = 0, o = {}) {
  K.push(x, y, z, ry);
  K.mat(col, 'plain', F.gloss); K.box(0, h / 2, 0, w, h, d, { b: Math.min(0.05, h * 0.2) });
  const strap = o.strap ?? 0x6a4028;
  K.mat(strap, 'plain'); for (const s of [-0.28, 0.28]) K.box(s * w, h / 2, 0, 0.06, h + 0.015, d + 0.015, { b: 0.005 });
  brass(K); for (const a of [-1, 1]) for (const b of [-1, 1]) K.box(a * (w / 2 - 0.03), h - 0.03, b * (d / 2 - 0.03), 0.08, 0.08, 0.08, { b: 0.02 });
  for (const s of [-0.28, 0.28]) K.box(s * w, h * 0.6, d / 2 + 0.012, 0.08, 0.06, 0.01, { b: 0 });
  K.mat(strap, 'plain'); K.torus(0, h * 0.5, d / 2 + 0.01, 0.08, 0.018, 6, 4, PI);
  if (o.sticker !== false && Q > 0.5) {
    K.mat(K.pick([0xf6c445, 0x60b8e0, 0xf07a8a, 0x80c070]), 'plain'); K.cyl(w * 0.05, h, d * 0.05, Math.min(0.08, d * 0.2), Math.min(0.08, d * 0.2), 0.006, 10, { b: 0 });
    K.mat(C.linen, 'plain'); K.rbox(-w * 0.1, h + 0.004, -d * 0.2, 0.12, 0.006, 0.08, 0, 0.4, 0, { b: 0 });
  }
  K.pop();
}
export function luggage(K, cols = [0x9a5a34, 0x3a5a8a, 0xc8a060]) {
  suitcase(K, 0, 0, 0, 1.0, 0.42, 0.6, cols[0]);
  suitcase(K, 0.04, 0.42, 0, 0.8, 0.3, 0.5, cols[1], 0.15);
  if (cols[2]) {
    K.mat(cols[2], 'cloth'); K.cyl(-0.05, 0.72, 0, 0.22, 0.22, 0.24, 16);
    K.mat(C.red, 'cloth'); K.cyl(-0.05, 0.9, 0, 0.23, 0.23, 0.07, 16); K.cyl(-0.05, 0.72, 0, 0.225, 0.225, 0.05, 16, { top: false });
  }
}
export function trunk(K, w = 1.2, col = C.navy) {
  K.mat(col, 'plain', F.gloss); K.box(0, 0.33, 0, w, 0.66, 0.62, { b: 0.04, ao: 0.2 });
  wood(K, C.teakL); for (const y of [0.12, 0.46]) K.box(0, y, 0, w + 0.02, 0.05, 0.64, { b: 0.01 });
  for (const s of [-0.3, 0.3]) K.box(s * w, 0.33, 0, 0.07, 0.68, 0.65, { b: 0.01 });
  brass(K); K.box(0, 0.44, 0.33, 0.14, 0.14, 0.03, { b: 0.01 });
  for (const a of [-1, 1]) for (const b of [-1, 1]) for (const y of [0.05, 0.62]) K.box(a * (w / 2 - 0.04), y, b * 0.27, 0.11, 0.11, 0.11, { b: 0.02 });
}
export function wardrobe(K, w = 1.3, h = 1.9, col = C.teakD) {
  wood(K, col); K.box(0, h / 2, 0, w, h, 0.6, { b: 0.03, ao: 0.2 });
  wood(K, mul(col, 1.15)); K.box(0, h + 0.04, 0.02, w + 0.12, 0.1, 0.7, { b: 0.03 });
  for (const s of [-1, 1]) {
    wood(K, mix(col, 0xffffff, 0.08)); K.box(s * w * 0.24, h * 0.55, 0.31, w * 0.44, h * 0.78, 0.04, { b: 0.015 });
    wood(K, mul(col, 0.85)); K.box(s * w * 0.24, h * 0.55, 0.335, w * 0.3, h * 0.62, 0.02, { b: 0.01 });
    brass(K); K.ball(s * 0.07, h * 0.52, 0.36, 0.035, 0.035, 0.03, 6, 4);
  }
}
/** Round table dressed with a cloth. */
export function clothTable(K, r, h = 0.8, col = C.linen, over) {
  wood(K, C.teakD); K.cyl(0, 0, 0, 0.08, 0.06, h - 0.1, 8); K.cyl(0, 0, 0, r * 0.5, r * 0.4, 0.05, 12);
  const skirt = (rr, len, c, y) => {
    cloth(K, c);
    K.grid(seg(32, 16), 4, (u, v) => { const a = u * TAU, t = Math.max(0, v - 0.25) / 0.75, q = v < 0.25 ? rr * (v / 0.25) : rr + 0.03 + t * 0.08 + Math.sin(a * 10) * 0.03 * t; return [Math.cos(a) * q, y - t * len, Math.sin(a) * q, 1 - t * 0.2]; });
  };
  skirt(r, h * 0.6, col, h);
  if (over) skirt(r + 0.03, 0.22, over, h + 0.015);
}
export function armchair(K, col, pil = C.gold) { f.sofa(K, 1.05, col, [pil, C.linen], { d: 0.95 }); }
/** Lighter chair for crowds. */
export function seat(K, col = C.teakD, pad = C.red) {
  wood(K, col);
  for (const a of [-1, 1]) for (const b of [-1, 1]) K.box(a * 0.2, 0.23, b * 0.2, 0.05, 0.46, 0.05, { b: 0 });
  for (const a of [-1, 1]) K.box(a * 0.2, 0.72, -0.21, 0.05, 0.55, 0.05, { b: 0 });
  K.box(0, 0.46, 0, 0.48, 0.05, 0.48, { b: 0.01 });
  cloth(K, pad); K.box(0, 0.52, 0.01, 0.46, 0.08, 0.46, { b: 0.035 }); K.box(0, 0.82, -0.21, 0.44, 0.34, 0.08, { b: 0.035 });
}
export function barStool(K, pad = C.red) {
  brass(K); K.cyl(0, 0, 0, 0.22, 0.18, 0.04, 12); K.cyl(0, 0, 0, 0.035, 0.035, 0.72, 6); hring(K, 0, 0.28, 0, 0.17, 0.015, 12, 4);
  cloth(K, pad); K.lathe(0, 0.7, 0, [[0.2, 0], [0.23, 0.05], [0.21, 0.12], [0, 0.13]], 14);
}
export function palm(K, s = 1, pot = C.navy) { f.plant(K, 'palm', s, pot, 2); }
export function planterBox(K, w, d = 0.6, fl = FLOWERS[0], col = C.white) {
  paint(K, col); K.box(0, 0.28, 0, w, 0.56, d, { b: 0.04, ao: 0.2 });
  wood(K, C.teak); K.box(0, 0.57, 0, w + 0.08, 0.07, d + 0.08, { b: 0.02 });
  const n = Math.max(1, Math.round(w / 0.7));
  for (let i = 0; i < n; i++) bush(K, -w / 2 + ((i + 0.5) / n) * w, 0.78, 0, 0.36, { n: 3, flowers: fl, nf: many(7, 3), fs: 0.1 });
}
export function globeLamp(K, x, y, z, r = 0.16) {
  brass(K); K.lathe(x, y, z, [[r * 0.7, 0], [r * 0.5, r * 0.4], [r * 0.6, r * 0.6]], 10);
  K.mat(0xffd890, 'plain', F.lamp); K.ball(x, y + r * 1.4, z, r, r, r, 10, 8);
}
export function bellhopCart(K) {
  cloth(K, C.carpet); K.box(0, 0.22, 0, 1.4, 0.1, 0.75, { b: 0.03 });
  K.mat(C.ink, 'plain'); for (const a of [-1, 1]) for (const b of [-1, 1]) K.ball(a * 0.6, 0.1, b * 0.3, 0.09, 0.09, 0.05, 8, 5);
  brass(K); K.box(0, 0.17, 0, 1.46, 0.05, 0.8, { b: 0.02 });
  for (const s of [-1, 1]) K.tube(curve([[s * 0.68, 0.2, -0.3], [s * 0.68, 1.5, -0.3], [s * 0.68, 1.9, 0], [s * 0.68, 1.5, 0.3], [s * 0.68, 0.2, 0.3]], 12), 0.025, 5);
  K.rod([-0.68, 1.9, 0], [0.68, 1.9, 0], 0.025, 0.025, 5);
  suitcase(K, -0.2, 0.27, 0, 0.9, 0.36, 0.55, 0x9a5a34, 0.05); suitcase(K, -0.2, 0.63, 0, 0.7, 0.28, 0.45, 0x3a6a8a, -0.12);
  suitcase(K, 0.45, 0.27, 0.05, 0.5, 0.6, 0.25, C.red, HP);
}

// ---------------- galley and buffet ----------------
export function pot(K, x, y, z, r = 0.22, h = 0.26, col = C.copper, fill) {
  metal(K, col); K.lathe(x, y, z, [[r * 0.9, 0], [r, 0.03], [r, h], [r * 1.05, h + 0.01], [r * 0.93, h], [r * 0.93, h * 0.7, 0.6]], 14);
  for (const s of [-1, 1]) K.box(x + s * (r + 0.04), y + h * 0.8, z, 0.1, 0.03, 0.1, { b: 0.01 });
  if (fill) { K.mat(fill, 'plain', F.gloss); K.lathe(x, y + h * 0.8, z, [[r * 0.94, 0], [0, 0.01]], 14); }
  else { metal(K, col); K.lathe(x, y + h, z, [[r * 1.03, 0], [r * 0.7, 0.05], [0, 0.08]], 14); K.mat(C.ink, 'plain'); K.ball(x, y + h + 0.1, z, 0.035, 0.03, 0.035, 6, 4); }
}
export function pan(K, x, y, z, ry = 0, food = 0xf0c040) {
  K.push(x, y, z, ry);
  metal(K, 0x4a4a54); K.lathe(0, 0, 0, [[0.16, 0], [0.2, 0.06], [0.18, 0.06], [0.15, 0.015], [0, 0.015]], 14);
  K.rod([0.18, 0.05, 0], [0.45, 0.09, 0], 0.02, 0.02, 5);
  K.mat(C.linen, 'plain'); K.cyl(0, 0.015, 0, 0.11, 0.11, 0.01, 10, { b: 0 });
  K.mat(food, 'plain', F.gloss); K.ball(0.02, 0.03, 0, 0.045, 0.025, 0.045, 8, 4);
  K.pop();
}
export function stove(B, w = 1.8, d = 0.9) {
  const K = B.K, h = 0.95;
  metal(K, C.steel); K.box(0, h / 2, 0, w, h, d, { b: 0.03, ao: 0.2 });
  K.box(0, h + 0.15, -d / 2 + 0.05, w, 0.3, 0.1, { b: 0.02 });
  K.mat(0x30303a, 'plain'); K.box(0, h + 0.01, 0.03, w - 0.1, 0.03, d - 0.16, { b: 0.01 });
  const n = Math.max(1, Math.round(w / 0.9));
  for (let i = 0; i < n; i++) {
    const x = -w / 2 + ((i + 0.5) / n) * w;
    K.mat(0x3a3c48, 'plain', F.gloss); K.box(x, 0.4, d / 2 + 0.01, w / n - 0.14, 0.5, 0.03, { b: 0.01 });
    K.mat(0xff8a30, 'plain', F.lamp); K.box(x, 0.38, d / 2 + 0.03, w / n - 0.4, 0.2, 0.01, { b: 0 });
    metal(K); K.rod([x - w / n / 2 + 0.15, 0.62, d / 2 + 0.08], [x + w / n / 2 - 0.15, 0.62, d / 2 + 0.08], 0.02, 0.02, 5);
    K.mat(C.red, 'plain', F.gloss); for (const k of [-0.2, 0, 0.2]) K.ball(x + k, 0.8, d / 2 + 0.03, 0.04, 0.04, 0.03, 6, 4);
    for (const z of [-0.15, 0.22]) { K.mat(0x4a90ff, 'plain', F.glow); hring(K, x, h + 0.04, z, 0.13, 0.025, 10, 3); }
  }
  return h + 0.04;
}
export function counter(K, w, d = 0.8, col = C.white, top = C.steel, h = 0.95) {
  f.cabinet(K, w, h, d, col, { top, topTex: 'plain', topFx: top === C.steel ? F.metal : F.gloss, knob: C.steel });
  return h;
}
export function plates(K, x, y, z, n = 5, r = 0.16) {
  K.mat(C.linen, 'plain', F.gloss); K.cyl(x, y, z, r * 0.8, r, n * 0.03, 14, { b: 0.01 });
  K.mat(C.blue, 'plain'); hring(K, x, y + n * 0.03, z, r * 0.85, 0.012, 14, 3);
}
export function loaf(K, x, y, z, ry = 0, s = 1) {
  K.push(x, y, z, ry, 0, 0, s);
  K.mat(0xc8803a, 'plain'); K.ball(0, 0.08, 0, 0.2, 0.1, 0.11, 10, 6);
  K.mat(0xf0c888, 'plain'); for (let i = -1; i <= 1; i++) K.rbox(i * 0.08, 0.175, 0, 0.025, 0.015, 0.12, 0, 0.5, 0, { b: 0 });
  K.pop();
}
export function cake(K, x, y, z, s = 1, col = 0xfff0f0, icing = 0xf080a0) {
  K.push(x, y, z, 0, 0, 0, s);
  brass(K); K.lathe(0, 0, 0, [[0.12, 0], [0.04, 0.05], [0.04, 0.12], [0.36, 0.14], [0, 0.15]], 16);
  let yy = 0.15;
  for (const [r, h] of [[0.3, 0.2], [0.21, 0.18], [0.13, 0.15]]) {
    K.mat(col, 'plain'); K.cyl(0, yy, 0, r, r, h, 16, { b: 0.02 });
    K.mat(icing, 'plain', F.gloss); K.cyl(0, yy + h - 0.05, 0, r + 0.012, r + 0.005, 0.06, 16, { b: 0.02 });
    K.mat(0xd82030, 'plain', F.gloss); const n = Math.round(r * 30); for (let i = 0; i < n; i++) { const a = (i / n) * TAU; K.ball(Math.cos(a) * (r - 0.04), yy + h + 0.03, Math.sin(a) * (r - 0.04), 0.03, 0.03, 0.03, 5, 3); }
    yy += h;
  }
  K.mat(C.gold, 'plain', F.metal); K.ball(0, yy + 0.06, 0, 0.05, 0.06, 0.05, 8, 5);
  K.pop();
}
export function cloche(K, x, y, z, r = 0.24) {
  metal(K, 0xd8dee6); K.cyl(x, y, z, r * 1.2, r * 1.25, 0.03, 16);
  K.lathe(x, y + 0.03, z, [[r, 0], [r * 0.95, r * 0.35], [r * 0.7, r * 0.7], [r * 0.35, r * 0.88], [0, r * 0.92]], 16);
  brass(K); K.ball(x, y + r + 0.04, z, 0.04, 0.04, 0.04, 6, 4);
}
export function tray(K, x, y, z, w, d, food, kind = 0) {
  metal(K, 0xd8dee6); K.box(x, y + 0.03, z, w, 0.06, d, { b: 0.02 });
  K.mat(food, 'plain', F.gloss); K.box(x, y + 0.065, z, w - 0.08, 0.02, d - 0.08, { b: 0 });
  const nx = Math.max(2, Math.round(w / 0.2)), nz = Math.max(1, Math.round(d / 0.2));
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
    const px = x + ((i + 0.5) / nx - 0.5) * (w - 0.12), pz = z + ((j + 0.5) / nz - 0.5) * (d - 0.12);
    const c = Array.isArray(kind) ? kind[(i + j) % kind.length] : mul(food, 1.25);
    K.mat(c, 'plain', F.gloss);
    if (kind === 1) K.ball(px, y + 0.1, pz, 0.07, 0.04, 0.04, 6, 4); else K.ball(px, y + 0.1, pz, 0.055, 0.045, 0.055, 6, 4);
  }
}
export function glassOf(K, x, y, z, col = 0xf8c040) {
  K.mat(0xe8f4ff, 'plain', F.gloss); K.lathe(x, y, z, [[0.05, 0], [0.01, 0.02], [0.01, 0.1], [0.05, 0.13]], 8);
  K.mat(col, 'plain', F.gloss); K.lathe(x, y + 0.12, z, [[0.04, 0], [0.06, 0.1], [0, 0.1]], 8);
}
export function vegCrate(K, cols, w = 0.8) {
  wood(K, C.teakL); K.box(0, 0.2, 0, w, 0.4, 0.55, { b: 0.02, ao: 0.2 });
  wood(K, C.teak); for (const y of [0.12, 0.3]) K.box(0, y, 0, w + 0.02, 0.05, 0.57, { b: 0 });
  const n = many(12, 6);
  for (let i = 0; i < n; i++) { K.mat(K.vary(cols[i % cols.length], 0.1), 'plain', F.gloss); K.ball(((i % 4) - 1.5) * w * 0.22 + K.rnd(-0.03, 0.03), 0.43 + (i > 7 ? 0.08 : 0), (Math.floor(i / 4) % 2 - 0.5) * 0.24 * (i > 7 ? 0.3 : 1), 0.1, 0.09, 0.1, 7, 5); }
}
export function sack(K, x, y, z, s = 1, col = 0xd8c098, ry = 0) {
  K.push(x, y, z, ry, 0, 0, s);
  K.mat(K.vary(col, 0.06), 'cloth'); K.ball(0, 0.3, 0, 0.32, 0.34, 0.26, 10, 7, { wob: 0.08 });
  K.lathe(0, 0.58, 0, [[0.08, 0], [0.06, 0.06], [0.13, 0.16], [0, 0.14]], 8);
  K.mat(0x8a6a40, 'rope'); hring(K, 0, 0.63, 0, 0.07, 0.02, 8, 3);
  K.pop();
}
/** Cheaper shipping crate for stacks. */
export function cargo(K, x, y, z, w, h, d, col = 0xc08a55, ry = 0, mark) {
  K.push(x, y, z, ry);
  K.mat(K.vary(col, 0.1), 'planks'); K.box(0, h / 2, 0, w - 0.04, h - 0.04, d - 0.04, { b: 0, skip: 'y' });
  K.mat(mul(col, 0.78), 'wood'); const e = 0.1;
  for (const a of [-1, 1]) for (const b of [-1, 1]) K.box(a * (w / 2 - e / 2), h / 2, b * (d / 2 - e / 2), e, h, e, { b: 0, skip: 'y' });
  for (const yy of [e / 2, h - e / 2]) { for (const b of [-1, 1]) { K.box(0, yy, b * (d / 2 - e / 2 + 0.005), w - e, e, e, { b: 0 }); K.box(b * (w / 2 - e / 2 + 0.005), yy, 0, e, e * 0.98, d - e, { b: 0 }); } }
  K.beam([-w / 2 + e, e, d / 2 - 0.01], [w / 2 - e, h - e, d / 2 - 0.01], 0.09, 0.03, { up: [0, 0, 1], b: 0 });
  K.beam([-w / 2 + e, h - 0.01, -d / 2 + e], [w / 2 - e, h - 0.01, d / 2 - e], 0.09, 0.03, { b: 0 });
  if (mark) { K.mat(mark, 'plain'); K.box(w * 0.2, h * 0.35, d / 2 + 0.012, w * 0.3, h * 0.22, 0.01, { b: 0 }); K.box(-w * 0.22, h + 0.008, d * 0.22, w * 0.25, 0.01, d * 0.2, { b: 0 }); }
  K.pop();
}

// ---------------- lounge ----------------
export function piano(K, col = 0x1e2030) {
  // keyboard faces +Z, tail toward -Z
  const out = [[-0.8, 0.7], [0.8, 0.7], [0.8, 0.1], [0.65, -0.3], [0.3, -0.6], [0.1, -1.0], [-0.2, -1.3], [-0.55, -1.3], [-0.78, -1.05], [-0.8, -0.6]];
  K.mat(col, 'plain', F.gloss); slab(K, out, 0.72, 1.05, { b: 0.03, back: true });
  K.mat(0xd8a850, 'wood', F.floor); slab(K, out.map(([x, z]) => [x * 0.9 - 0.02, z * 0.9 - 0.05]), 1.05, 1.06, { b: 0 });
  brass(K); for (let i = 0; i < 7; i++) { const x = -0.65 + i * 0.17; K.box(x, 1.07, -0.2 + i * 0.08, 0.02, 0.01, 1.4 - i * 0.17, { b: 0 }); }
  K.mat(col, 'plain', F.gloss);
  for (const [x, z] of [[-0.65, 0.55], [0.65, 0.55], [-0.45, -1.05]]) { K.lathe(x, 0.05, z, [[0.05, 0], [0.07, 0.3], [0.1, 0.68]], 8); }
  K.box(0, 0.74, 0.85, 1.6, 0.1, 0.34, { b: 0.02 });
  for (const s of [-1, 1]) K.box(s * 0.76, 0.82, 0.85, 0.08, 0.12, 0.34, { b: 0.02 });
  K.push(-0.8, 1.06, 0, 0, 0, 0.55); slab(K, out.map(([x, z]) => [x + 0.8, z]), 0, 0.04, { b: 0.01, back: true }); K.pop();
  K.rod([0.6, 1.05, 0.1], [0.4, 1.78, 0.1], 0.02, 0.02, 5);
  K.mat(C.linen, 'plain', F.gloss); K.box(0, 0.81, 0.86, 1.42, 0.04, 0.28, { b: 0 });
  K.mat(C.ink, 'plain'); for (let i = 0; i < 26; i++) if (i % 7 !== 2 && i % 7 !== 6) K.box(-0.68 + i * 0.054, 0.84, 0.8, 0.03, 0.03, 0.16, { b: 0 });
  K.mat(C.linen, 'plain'); K.rbox(0, 1.2, 0.6, 0.5, 0.3, 0.02, -0.3, 0, 0, { b: 0 });
  brass(K); for (const [x, z] of [[-0.65, 0.55], [0.65, 0.55], [-0.45, -1.05]]) K.ball(x, 0.05, z, 0.05, 0.05, 0.05, 6, 4);
  // bench
  K.mat(col, 'plain', F.gloss); for (const a of [-1, 1]) for (const b of [-1, 1]) K.box(a * 0.35, 0.25, 1.5 + b * 0.14, 0.06, 0.5, 0.06, { b: 0 });
  cloth(K, C.carpet); K.box(0, 0.54, 1.5, 0.85, 0.12, 0.4, { b: 0.04 });
}
export function balloons(K, x, y, z, n = 5, cols = [C.red, C.gold, C.blue, C.linen, 0xf080a0], h = 2.2) {
  brass(K); K.cyl(x, y, z, 0.12, 0.08, 0.14, 8);
  n = many(n, 3);
  for (let i = 0; i < n; i++) {
    const a = i * 2.4, r = i ? 0.32 : 0, bx = x + Math.cos(a) * r, bz = z + Math.sin(a) * r, by = y + h + (i ? -0.15 * (i % 3) : 0.25);
    K.phase = K.R();
    K.mat(0xf0f0f0, 'plain', F.bob); K.swayFn = (px, py) => Math.max(0, (py - y) / h) * 0.1;
    K.rod([x, y + 0.1, z], [bx, by - 0.3, bz], 0.008, 0.008, 3, { top: false });
    K.swayFn = null; K.sway = 0.1;
    K.mat(cols[i % cols.length], 'plain', F.bob); K.ball(bx, by, bz, 0.26, 0.31, 0.26, seg(12, 8), seg(9, 6), { ao: 0.2 });
    K.cyl(bx, by - 0.36, bz, 0.05, 0.01, 0.08, 5);
    K.sway = 0;
  }
  K.phase = 0;
}

// ---------------- sun deck ----------------
/** Steamer chair, foot toward +Z. */
export function lounger(K, col = C.navy, towel) {
  wood(K, C.teak);
  for (const s of [-1, 1]) {
    K.box(s * 0.36, 0.3, 0.1, 0.06, 0.08, 1.9, { b: 0.015 });
    for (const z of [-0.7, 0.9]) K.box(s * 0.36, 0.15, z, 0.07, 0.3, 0.07, { b: 0.01 });
    K.beam([s * 0.36, 0.32, -0.35], [s * 0.36, 0.95, -0.9], 0.06, 0.07, { b: 0.01 });
    K.box(s * 0.4, 0.55, -0.2, 0.09, 0.04, 0.7, { b: 0.01 }); K.box(s * 0.4, 0.42, 0.1, 0.05, 0.25, 0.05, { b: 0 });
  }
  const n0 = K.n; K.mat(col, 'cloth', F.stripe);
  K.box(0, 0.39, 0.35, 0.68, 0.12, 1.4, { b: 0.05 });
  K.rbox(0, 0.68, -0.58, 0.68, 0.12, 0.85, 0.85, 0, 0, { b: 0.05 });
  remap(K, n0, (x, y, z) => [x * 3.6 + 0.25, z + y]);
  f.cushion(K, 0, 0.92, -0.68, 0.5, 0.16, 0.26, C.linen, 0.6);
  if (towel) { cloth(K, towel); K.box(0, 0.47, 0.75, 0.72, 0.05, 0.4, { b: 0.02 }); K.box(0, 0.36, 1.07, 0.72, 0.25, 0.04, { b: 0.01 }); }
}
export function parasol(B, col = C.red, r = 1.6, h = 2.5, tilt = 0.08) {
  const { K, C: W } = B;
  paint(K, C.white); K.lathe(0, 0, 0, [[0.32, 0], [0.3, 0.08], [0.08, 0.14]], 12);
  wood(K, C.teakL); K.cyl(0, 0, 0, 0.04, 0.035, h + 0.1, 6);
  brass(K); K.ball(0, h + 0.14, 0, 0.07, 0.07, 0.07, 6, 4);
  const n = 8;
  W.push(0, h, 0, K.R() * 3, tilt);
  for (let i = 0; i < n; i++) {
    W.mat(i % 2 ? C.linen : col, 'cloth', F.cloth);
    const a0 = (i / n) * TAU, a1 = ((i + 1) / n) * TAU;
    W.swayFn = (x, y) => Math.max(0, -y) * 0.08;
    W.grid(3, 3, (u, v) => {
      const ax = Math.cos(a0) + (Math.cos(a1) - Math.cos(a0)) * u, az = Math.sin(a0) + (Math.sin(a1) - Math.sin(a0)) * u, sagk = Math.sin(u * PI) * 0.06 * v;
      return [ax * r * v, -0.55 * v ** 1.3 - sagk, az * r * v, 1.05 - v * 0.1];
    }, { n: (p) => [p[0] * 0.4, 1, p[2] * 0.4] });
    W.grid(3, 1, (u, v) => { const ax = Math.cos(a0) + (Math.cos(a1) - Math.cos(a0)) * u, az = Math.sin(a0) + (Math.sin(a1) - Math.sin(a0)) * u; return [ax * r, -0.55 - Math.sin(u * PI) * 0.06 - v * (0.14 + Math.sin(u * PI) * 0.06), az * r, 0.9]; }, { n: (p) => [p[0], 0.6, p[2]] });
    W.swayFn = null;
  }
  W.pop();
}
export function floatRing(K, x, y, z, col = 0xff6a8a, r = 0.5) {
  for (let i = 0; i < 8; i++) { K.mat(i % 2 ? C.linen : col, 'plain', F.gloss); K.push(x, y, z, (i / 8) * TAU, HP); K.torus(0, 0, 0, r, r * 0.36, 4, 8, TAU / 8); K.pop(); }
}
export function beachBall(K, x, y, z, r = 0.3) {
  const cols = [C.red, C.linen, C.gold, C.linen, C.blue, C.linen];
  K.push(x, y + r, z, 0.4, 0.5);
  cols.forEach((c, i) => { K.mat(c, 'plain', F.gloss); K.lathe(0, 0, 0, Array.from({ length: 7 }, (_, j) => { const a = (j / 6 - 0.5) * PI; return [Math.max(0, Math.cos(a) * r), Math.sin(a) * r]; }), 3, { a0: (i / 6) * TAU, arc: TAU / 6 }); });
  K.pop();
}
/** Coin-operated viewer facing +Z. */
export function viewer(K) {
  paint(K, C.navy); K.lathe(0, 0, 0, [[0.25, 0], [0.22, 0.06], [0.08, 0.15], [0.07, 1.1], [0.12, 1.2]], 10);
  brass(K); K.box(0, 1.38, 0, 0.5, 0.3, 0.4, { b: 0.08 });
  for (const s of [-1, 1]) { K.rod([s * 0.13, 1.4, 0.1], [s * 0.13, 1.42, 0.4], 0.1, 0.12, 10); K.mat(0x203050, 'plain', F.glass); K.rod([s * 0.13, 1.42, 0.4], [s * 0.13, 1.42, 0.41], 0.09, 0.09, 10, { b: 0 }); brass(K); }
}

// ---------------- bridge ----------------
export function helm(k, r = 0.6) {
  wood(k, C.mahog); k.torus(0, 0, 0, r, r * 0.09, 32, 8);
  brass(k); k.torus(0, 0, 0.05, r, r * 0.035, 32, 4); k.rod([0, 0, -0.1], [0, 0, 0.12], r * 0.2, r * 0.16, 12);
  wood(k, C.teak);
  for (let i = 0; i < 8; i++) { k.push(0, 0, 0, 0, 0, (i / 8) * TAU); k.lathe(0, 0, 0, [[0.04, 0], [0.045, r * 0.5], [0.03, r], [0.05, r * 1.15], [0.055, r * 1.3], [0, r * 1.42]], 6); k.pop(); }
}
export function telegraph(K) {
  brass(K); K.lathe(0, 0, 0, [[0.25, 0], [0.2, 0.08], [0.1, 0.2], [0.09, 0.9], [0.16, 1.0]], 12);
  disc(K, 0, 1.25, -0.12, 0.3, 0.24, 20, 0.03);
  K.mat(C.linen, 'plain', F.lamp); disc(K, 0, 1.25, 0.12, 0.24, 0.01, 20, 0);
  K.mat(C.red, 'plain'); K.rbox(-0.1, 1.3, 0.135, 0.04, 0.3, 0.01, 0, 0, 0.6, { b: 0 });
  K.mat(0x3a9a50, 'plain'); K.rbox(0.1, 1.3, 0.135, 0.04, 0.3, 0.01, 0, 0, -0.6, { b: 0 });
  brass(K); K.rod([0, 1.25, 0.16], [0.25, 1.65, 0.16], 0.02, 0.02, 5);
  wood(K, C.mahog); K.rod([0.25, 1.65, 0.14], [0.25, 1.65, 0.32], 0.035, 0.035, 6);
}
export function binnacle(K) {
  wood(K, C.mahog); K.lathe(0, 0, 0, [[0.28, 0], [0.24, 0.1], [0.18, 0.3], [0.2, 1.0], [0.26, 1.05]], 12);
  brass(K); K.lathe(0, 1.05, 0, [[0.26, 0], [0.25, 0.15], [0.15, 0.3], [0, 0.34]], 14);
  K.mat(C.red, 'plain', F.gloss); K.ball(-0.42, 1.05, 0, 0.13, 0.13, 0.13, 10, 7);
  K.mat(0x3a9a50, 'plain', F.gloss); K.ball(0.42, 1.05, 0, 0.13, 0.13, 0.13, 10, 7);
  brass(K); K.rod([-0.42, 1.0, 0], [0.42, 1.0, 0], 0.03, 0.03, 5);
}
export function bucket(K) {
  metal(K, 0xa8b4c0); K.lathe(0, 0, 0, [[0.2, 0, 0.8], [0.27, 0.42], [0.29, 0.43], [0.26, 0.43], [0.2, 0.05, 0.5], [0, 0.05, 0.5]], 16);
  hring(K, 0, 0.15, 0, 0.23, 0.012, 16, 3); hring(K, 0, 0.3, 0, 0.255, 0.012, 16, 3);
  K.push(0, 0.4, 0, 0.3, 0.9); K.torus(0, 0, 0, 0.28, 0.012, 12, 4, PI); K.pop();
  cloth(K, C.linen); K.rbox(0.22, 0.4, 0.12, 0.06, 0.3, 0.22, 0, -0.5, -0.2, { b: 0.02 });
}

export { f, sea, FLOWERS };
