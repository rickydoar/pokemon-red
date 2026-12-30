import { curve, sag, circlePts } from '../../../../../hd/town/kit.js';
import { tuft, flower } from '../../../../../hd/town/parts.js';
import { clothGrid, sync, disc } from '../../../../../hd/world/civic/common.js';
import { C, FX, CFX, HI, LO, HP, PI, TAU, seg, count, mul, blk, soft, quad2, FESTIVE } from './util.js';

// Street furniture of Saffron. Each prop stands at the origin of K and faces +Z.

const BRONZE = 0x3e3a36;

/** Art-deco street lamp with twin globes. */
export function streetLamp(K, o = {}) {
  const h = o.h ?? 4.4, n = seg(8, 6);
  K.mat(C.stone, 'stone'); K.lathe(0, -0.1, 0, [[0.34, 0, 0.7], [0.34, 0.4], [0.26, 0.5], [0, 0.5]], n);
  K.mat(BRONZE, 'plain', FX.gloss);
  K.lathe(0, 0.4, 0, [[0.2, 0], [0.2, 0.15], [0.13, 0.3], [0.11, 0.9], [0.07, 1.05], [0.06, h - 0.4]], n);
  K.mat(C.brass, 'plain', FX.gloss);
  K.lathe(0, 1.3, 0, [[0.12, 0], [0.15, 0.06], [0.1, 0.14]], n);
  K.lathe(0, h - 0.1, 0, [[0.07, 0], [0.12, 0.1], [0.05, 0.3], [0, 0.6]], 6);
  const arms = o.single ? [0] : [-1, 1];
  for (const s of arms) {
    const x = s * 0.55, y = s ? h - 0.25 : h + 0.3;
    if (s) { K.mat(BRONZE, 'plain', FX.gloss); K.tube(curve([[0, h - 0.9, 0], [s * 0.3, h - 0.75, 0], [x, h - 0.55, 0], [x, y - 0.1, 0]], 5), 0.035, 4); }
    K.mat(C.brass, 'plain', FX.gloss); K.lathe(x, y - 0.15, 0, [[0.04, 0], [0.16, 0.15], [0.14, 0.18]], 6);
    K.mat(0xffd890, 'plain', CFX.lamp); K.lathe(x, y, 0, [[0.1, 0], [0.2, 0.12], [0.22, 0.4], [0.14, 0.52], [0, 0.56]], n);
    K.mat(C.brass, 'plain', FX.gloss); K.lathe(x, y + 0.5, 0, [[0.17, 0], [0.08, 0.1], [0, 0.2]], 6);
  }
}

export function bench(K, col = 0xb87a48) {
  K.mat(BRONZE, 'plain', FX.gloss);
  for (const s of [-0.85, 0.85]) {
    blk(K, s, 0, 0.2, 0.07, 0.45, 0.07); blk(K, s, 0, -0.22, 0.07, 0.95, 0.07);
    K.box(s, 0.42, 0, 0.07, 0.06, 0.55, { b: 0 }); K.box(s, 0.68, 0.02, 0.07, 0.05, 0.5, { b: 0 }); blk(K, s, 0.42, 0.24, 0.06, 0.26, 0.06);
    K.mat(C.brass, 'plain', FX.gloss); K.ball(s, 0.98, -0.22, 0.06, 0.06, 0.06, 6, 4); K.mat(BRONZE, 'plain', FX.gloss);
  }
  K.mat(col, 'wood');
  for (let i = 0; i < 3; i++) K.box(0, 0.48, -0.16 + i * 0.18, 2.0, 0.05, 0.15, { b: 0.01 });
  for (let i = 0; i < 3; i++) K.rbox(0, 0.66 + i * 0.14, -0.25 - i * 0.025, 2.0, 0.11, 0.05, -0.18, 0, 0, { b: 0.01 });
}

/** Clipped shrub, cheaper than the town bush. */
export function shrub(K, x, y, z, r, col = C.leaf, o = {}) {
  K.mat(K.vary(col, 0.08), 'leaf', FX.leaf);
  tuft(K, x, y, z, r * (o.sx || 1), r * (o.sy || 0.8), r * (o.sz || 1), Math.round((o.n ?? 10) * (LO ? 0.4 : 1)));
}
export function blooms(K, x, y, z, rx, ry, rz, n, cols, s = 0.11) {
  for (let i = 0, m = count(n); i < m; i++) {
    const a = K.rnd(0, TAU), e = K.rnd(0.15, 1.4), cx = Math.cos(a) * Math.cos(e), cy = Math.sin(e), cz = Math.sin(a) * Math.cos(e);
    flower(K, x + cx * rx, y + cy * ry, z + cz * rz, s * K.rnd(0.85, 1.2), cols[i % cols.length], [cx, cy + 0.5, cz], LO ? 4 : 5);
  }
}

/** Stone planter with clipped greenery. Flowers arrive with the festival. */
export function planter(K, w = 2.4, d = 1, o = {}) {
  const h = o.h ?? 0.55;
  K.mat(o.col ?? C.stone, 'stone'); soft(K, 0, -0.05, 0, w, h + 0.05, d, 0.04, 0.25);
  K.mat(C.ivory, 'stone'); soft(K, 0, h, 0, w + 0.12, 0.1, d + 0.12, 0.03);
  K.mat(C.brass, 'plain', FX.gloss); K.box(0, h * 0.55, 0, w + 0.03, 0.06, d + 0.03, { b: 0, skip: 'yY' });
  K.mat(0x6a4a34, 'soil'); K.face([[-w / 2 + 0.08, h + 0.105, -d / 2 + 0.08], [w / 2 - 0.08, h + 0.105, -d / 2 + 0.08], [w / 2 - 0.08, h + 0.105, d / 2 - 0.08], [-w / 2 + 0.08, h + 0.105, d / 2 - 0.08]], [0, 1, 0]);
  const n = Math.max(1, Math.round(w / 0.8));
  for (let i = 0; i < n; i++) shrub(K, -w / 2 + ((i + 0.5) / n) * w, h + 0.3, 0, Math.min(0.5, d * 0.48), o.leaf ?? (i % 2 ? 0x5c9a40 : 0x4c8a40), { n: 9 });
}
export function planterFlowers(K, w, d, h, cols) {
  const n = Math.max(1, Math.round(w / 0.8));
  for (let i = 0; i < n; i++) blooms(K, -w / 2 + ((i + 0.5) / n) * w, h + 0.3, 0, Math.min(0.52, d * 0.5), 0.42, Math.min(0.52, d * 0.5), 7, cols, 0.13);
}

/** Round raised bed for a street tree. */
export function treeBed(K, r = 1.3, h = 0.45) {
  const n = seg(16, 10);
  K.mat(C.stone, 'stone'); K.lathe(0, -0.05, 0, [[r, 0, 0.75], [r, h], [r + 0.08, h + 0.02], [r + 0.08, h + 0.12, 1.1], [r - 0.2, h + 0.12], [r - 0.22, h, 0.7]], n);
  K.mat(C.brass, 'plain', FX.gloss); K.lathe(0, h * 0.5, 0, [[r + 0.015, 0], [r + 0.015, 0.07]], n);
  K.mat(0x6a4a34, 'soil'); K.lathe(0, h, 0, [[r - 0.2, 0], [0, 0.05]], n);
  K.mat(0x5c9a40, 'leaf', FX.leaf); K.lathe(0, h + 0.02, 0, [[r - 0.25, 0, 0.7], [r - 0.4, 0.18], [0.4, 0.2], [0, 0.1, 0.6]], n);
}
/** Flush iron grate around a pavement tree. */
export function grate(K, s = 0.9) {
  K.mat(0x4a4038, 'plain'); K.box(0, 0.03, 0, s * 2, 0.04, s * 2, { b: 0, skip: 'y' });
  K.mat(C.stone, 'stone');
  for (const k of [-1, 1]) { blk(K, 0, 0, k * s, s * 2 + 0.2, 0.09, 0.18); blk(K, k * s, 0, 0, 0.18, 0.09, s * 2); }
}

export function bollard(K) {
  K.mat(BRONZE, 'plain', FX.gloss); K.lathe(0, 0, 0, [[0.14, 0, 0.7], [0.12, 0.1], [0.1, 0.7], [0.13, 0.75], [0.1, 0.85], [0, 0.92]], 8);
  K.mat(C.brass, 'plain', FX.gloss); K.lathe(0, 0.6, 0, [[0.115, 0], [0.115, 0.08]], 8);
}

/** Japanese post box. */
export function postBox(K) {
  K.mat(0xd8402e, 'plain', CFX.enamel); K.lathe(0, 0, 0, [[0.26, 0, 0.7], [0.26, 1.15], [0.3, 1.18], [0.3, 1.26], [0.2, 1.38], [0, 1.42]], seg(12, 8));
  K.mat(0x2a2a30); K.box(0, 1.0, 0.25, 0.26, 0.05, 0.05, { b: 0 });
  K.mat(0xffffff); K.box(0, 0.75, 0.26, 0.2, 0.04, 0.02, { b: 0 }); K.box(0, 0.67, 0.26, 0.2, 0.04, 0.02, { b: 0 }); K.box(0, 0.6, 0.26, 0.04, 0.14, 0.02, { b: 0 });
}

export function vending(K, col = 0xd8483a) {
  K.mat(col, 'plain', CFX.enamel); soft(K, 0, 0, 0, 1.0, 1.85, 0.7, 0.04);
  K.mat(0xe8f0f4, 'plain', CFX.room);
  const ids = [[-0.4, 0.85, 0, 0], [0.4, 0.85, 1, 0], [0.4, 1.7, 1, 1], [-0.4, 1.7, 0, 1]].map(([x, y, u, v]) => K.rawUV(K.v(x, y, 0.356, 0, 0, 1), u, v)); K.quad(...ids);
  for (let j = 0; j < 3; j++) for (let i = 0; i < 5; i++) { K.mat(FESTIVE[(i + j * 2) % 6]); K.box(-0.3 + i * 0.15, 1.0 + j * 0.26, 0.365, 0.08, 0.16, 0.02, { b: 0, skip: 'z' }); }
  K.mat(0x2a2a30); K.box(0, 0.3, 0.355, 0.7, 0.2, 0.03, { b: 0 });
  K.mat(0xffffff, 'plain', CFX.lamp); K.box(0, 1.78, 0.36, 0.8, 0.06, 0.02, { b: 0 });
}

/** Paper lantern hanging with its centre at (x, y, z). */
export function chochin(K, x, y, z, s = 1, col = 0xff6a3a, lit = true) {
  const n = seg(8, 6);
  K.mat(lit ? col : mul(col, 0.6), 'plain', lit ? CFX.lamp : 0);
  K.lathe(x, y - 0.3 * s, z, [[0.12 * s, 0], [0.22 * s, 0.12 * s], [0.25 * s, 0.3 * s], [0.22 * s, 0.48 * s], [0.12 * s, 0.6 * s]], n, { crease: 0 });
  K.mat(0x2a2224);
  K.lathe(x, y + 0.28 * s, z, [[0.14 * s, 0], [0.14 * s, 0.07 * s], [0, 0.07 * s]], 6);
  K.lathe(x, y - 0.35 * s, z, [[0, 0], [0.14 * s, 0], [0.14 * s, 0.07 * s]], 6);
  if (HI) { K.mat(mul(col, 0.55)); K.lathe(x, y - 0.02 * s, z, [[0.256 * s, 0], [0.256 * s, 0.04 * s]], n); }
}
export function lanternString(K, A, B, drop, n, cols, s = 0.9, lit = true) {
  K.mat(0x3a3030); K.tube(sag(A, B, drop, 8), 0.015, 3);
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n;
    chochin(K, A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t - drop * 4 * t * (1 - t) - 0.36 * s, A[2] + (B[2] - A[2]) * t, s, cols[i % cols.length], lit);
  }
}

/** Stone garden lantern. */
export function toro(K, s = 1) {
  K.push(0, 0, 0, 0, 0, 0, s);
  K.mat(0xa8a090, 'stone');
  K.lathe(0, -0.1, 0, [[0.4, 0, 0.7], [0.36, 0.25], [0.16, 0.35], [0.13, 1.0], [0.36, 1.1], [0.36, 1.2], [0, 1.2]], 6);
  for (let i = 0; i < 4; i++) { const a = i * HP + HP / 2; blk(K, Math.cos(a) * 0.2, 1.1, Math.sin(a) * 0.2, 0.08, 0.4, 0.08); }
  K.lathe(0, 1.48, 0, [[0, 0], [0.55, 0.02], [0.5, 0.1], [0.15, 0.35], [0.08, 0.4], [0.12, 0.48], [0, 0.6]], 6);
  K.mat(0xffc070, 'plain', CFX.lamp); K.box(0, 1.3, 0, 0.24, 0.3, 0.24, { b: 0 });
  K.pop();
}

// ---------------- crates and clutter ----------------
export function box(K, x, y, z, s, col = 0xc08a55, ry = 0, h = s) {
  K.push(x, y, z, ry);
  K.mat(K.vary(col, 0.08), 'planks'); soft(K, 0, 0, 0, s, h, s, 0.02, 0.2);
  K.mat(mul(col, 0.75), 'wood');
  for (const t of [0.08, 0.84]) K.box(0, h * t + h * 0.04, 0, s + 0.03, h * 0.1, s + 0.03, { b: 0, skip: 'yY' });
  for (const a of [-1, 1]) for (const b of [-1, 1]) blk(K, a * (s / 2 - 0.04), 0, b * (s / 2 - 0.04), 0.11, h + 0.01, 0.11);
  K.pop();
}
export function drum(K, x, y, z, col = 0x4a6a8a, s = 1) {
  K.mat(col, 'plain', CFX.enamel);
  K.lathe(x, y, z, [[0.3 * s, 0, 0.7], [0.3 * s, 0.28 * s], [0.32 * s, 0.3 * s], [0.3 * s, 0.33 * s], [0.3 * s, 0.6 * s], [0.32 * s, 0.62 * s], [0.3 * s, 0.65 * s], [0.3 * s, 0.9 * s], [0.27 * s, 0.88 * s, 0.8], [0, 0.88 * s, 0.8]], seg(10, 8));
}
export function sack(K, x, y, z, col = 0xc8b088, ry = 0) {
  K.push(x, y, z, ry); K.mat(K.vary(col, 0.08), 'cloth'); K.ball(0, 0.16, 0, 0.42, 0.18, 0.26, 8, 4, { wob: 0.08, ao: 0.35 }); K.pop();
}

// ---------------- the Rocket R ----------------
// Strokes of a bold R in a unit box centred on the origin.
const R_POLYS = [
  [[-0.42, -0.5], [-0.17, -0.5], [-0.17, 0.5], [-0.42, 0.5]],
  [[-0.17, 0.29], [0.14, 0.29], [0.14, 0.5], [-0.17, 0.5]],
  [[-0.17, -0.1], [0.14, -0.1], [0.14, 0.1], [-0.17, 0.1]],
  [[0.14, 0.29], [0.21, 0.24], [0.4, 0.4], [0.3, 0.47], [0.14, 0.5]],
  [[0.21, 0.24], [0.21, 0.15], [0.44, 0.12], [0.44, 0.28], [0.4, 0.4]],
  [[0.21, 0.15], [0.14, 0.1], [0.14, -0.1], [0.3, -0.07], [0.4, 0.0], [0.44, 0.12]],
  [[-0.08, -0.1], [0.18, -0.5], [0.48, -0.5], [0.22, -0.08]],
];
/** The red R on the XY plane. map(x, y) may place vertices itself. */
export function rocketR(K, x, y, z, s, col = C.red, fx = 0, vert) {
  K.mat(col, 'plain', fx);
  for (const P of R_POLYS) {
    const ids = P.map(([a, b]) => (vert ? vert(x + a * s, y + b * s) : K.v(x + a * s, y + b * s, z, 0, 0, 1)));
    for (let i = 1; i < ids.length - 1; i++) K.otri(ids[0], ids[i], ids[i + 1]);
  }
}

/** Dark supply crate stencilled with the R. */
export function rocketCrate(K, x, y, z, s = 1, ry = 0) {
  K.push(x, y, z, ry);
  K.mat(K.vary(0x4a4a54, 0.1), 'plain', CFX.enamel); soft(K, 0, 0, 0, s, s * 0.85, s, 0.04, 0.2);
  K.mat(0x2a2a32, 'plain');
  for (const a of [-1, 1]) for (const b of [-1, 1]) blk(K, a * (s / 2 - 0.05), 0, b * (s / 2 - 0.05), 0.14, s * 0.85 + 0.01, 0.14);
  K.box(0, s * 0.85, 0, s * 0.8, 0.03, s * 0.8, { b: 0, skip: 'y' });
  for (let i = 0; i < 4; i++) { K.push(0, 0, 0, i * HP); rocketR(K, 0, s * 0.43, s / 2 + 0.012, s * 0.5); K.pop(); }
  K.pop();
}

/**
 * Hanging cloth banner in K's frame, top centre at (x, y, z).
 * o.rocket paints the R; o.mark paints a ginkgo sun.
 */
export function hangingBanner(L, x, y, z, w, h, col, o = {}) {
  const { K, F2 } = L, trim = o.trim ?? (o.rocket ? C.red : C.gilt), amp = o.amp ?? Math.min(0.25, h * 0.025);
  K.mat(o.rocket ? 0x2a2a30 : C.brass, 'plain', FX.gloss);
  K.rod([x - w / 2 - 0.2, y, z], [x + w / 2 + 0.2, y, z], 0.05 + w * 0.01, 0.05 + w * 0.01, 5, { bottom: true });
  if (z > 0.15) for (const s of [-1, 1]) K.rod([x + s * w * 0.4, y, 0], [x + s * w * 0.4, y, z], 0.05, 0.05, 4, { top: false });
  sync(K, F2, (W) => {
    W.mat(col, 'cloth'); W.phase = W.R();
    const tail = w * 0.3;
    const P = (u, v, e = 0) => [x + (u - 0.5) * w, y - v * h + (o.rocket ? (1 - Math.abs(u - 0.5) * 2) : Math.abs(u - 0.5) * 2) * tail * v * v, z + e];
    const A = (u, v) => amp * v * v, D = (u, v) => v * h * 0.6;
    const nv = LO ? 4 : 8;
    clothGrid(W, 4, nv, (u, v) => P(u, v), A, D);
    const sides = o.both ? [0.03, -0.03] : [0.03];
    for (const e of sides) {
      W.col(trim);
      for (const [a, b] of [[0.05, 0.11], [0.89, 0.95]]) clothGrid(W, 1, nv, (u, v) => P(a + (b - a) * u, v, e), A, D);
      clothGrid(W, 4, 1, (u, v) => P(u, 0.06 + v * 0.03, e), A, D);
      const cv = o.at ?? 0.4, s = w * 0.62, flip = e < 0 ? -1 : 1;
      const vert = (a, b) => { const u = 0.5 + (a * flip) / w, v = cv - b / h, q = P(u, v, e * 1.3); W.sway = A(u, v); W.fx = D(u, v); return W.v(q[0], q[1], q[2], 0, 0, 1); };
      if (o.rocket) rocketR(W, 0, 0, 0, s, 0xf02a2a, 0, vert);
      else {
        // ginkgo leaf over a ring
        W.col(o.markCol ?? trim);
        const c = vert(0, -s * 0.35), n = 10, ids = [];
        for (let i = 0; i <= n; i++) { const a = PI * (0.15 + (0.7 * i) / n), rr = s * (i === n / 2 ? 0.62 : 0.85); ids.push(vert(Math.cos(a) * rr, -s * 0.35 + Math.sin(a) * rr)); }
        for (let i = 0; i < n; i++) W.otri(c, ids[i], ids[i + 1]);
        W.quad(vert(-s * 0.04, -s * 0.35), vert(s * 0.04, -s * 0.35), vert(s * 0.04, -s * 0.65), vert(-s * 0.04, -s * 0.65));
      }
      W.sway = 0;
    }
  });
}

/** Pennant string. */
export function bunting(L, A, B, drop = 0.8, cols = FESTIVE, gap = 0.75) {
  const { K, F2 } = L, len = Math.hypot(B[0] - A[0], B[2] - A[2]), n = Math.max(3, Math.round(len / (gap * (LO ? 1.6 : 1))));
  K.mat(0xf0e6d0); K.tube(sag(A, B, drop, 10), 0.018, 3);
  const ang = Math.atan2(-(B[2] - A[2]), B[0] - A[0]), w = (len / n) * 0.78;
  sync(K, F2, (W) => {
    W.mat(cols[0], 'cloth');
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n;
      W.push(A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t - drop * 4 * t * (1 - t), A[2] + (B[2] - A[2]) * t, ang);
      W.col(cols[i % cols.length]); W.phase = (i * 0.37) % 1;
      W.sway = 0; W.fx = 0;
      const a = W.v(-w / 2, 0, 0, 0, 0, 1), b = W.v(w / 2, 0, 0, 0, 0, 1);
      W.sway = 0.12; W.fx = 1;
      const c = W.v(0, -w * 1.25, 0, 0, 0, 1, 0, 0, 0.9);
      W.otri(a, b, c); W.sway = 0;
      W.pop();
    }
  });
}

/** Bunch of balloons tied at (x, y, z). */
export function balloons(L, x, y, z, n = 5, h = 2.4, cols = FESTIVE) {
  const { K } = L, m = LO ? Math.min(3, n) : n;
  L.spin(x, y, z, [0.6, 0, 0.8], 1.3 + K.R() * 0.5, (R) => {
    for (let i = 0; i < m; i++) {
      const a = i * 2.4, d = i ? 0.38 : 0, bx = Math.cos(a) * d, bz = Math.sin(a) * d, by = h + (i ? -0.15 - (i % 3) * 0.22 : 0.25);
      R.mat(0xf4f0e8); R.rod([0, 0, 0], [bx, by - 0.35, bz], 0.008, 0.008, 3, { top: false });
      R.mat(cols[(i + Math.abs(Math.floor(x + z))) % cols.length], 'plain', FX.gloss);
      R.lathe(bx, by - 0.38, bz, [[0.02, 0], [0.06, 0.04], [0.03, 0.07], [0.2, 0.2], [0.29, 0.42], [0.25, 0.62], [0.13, 0.73], [0, 0.76]], seg(10, 7), { crease: 0 });
    }
  }, 0.06);
}

/** Striped awning projecting from z = 0. */
export function awning(K, x, w, y, dep, drop, c1, c2 = 0xfff4e0) {
  const n = Math.max(2, Math.round(w / (LO ? 1 : 0.5))), sw = w / n;
  for (let i = 0; i < n; i++) {
    const a = x - w / 2 + i * sw, b = a + sw;
    K.mat(i % 2 ? c2 : c1, 'cloth');
    quad2(K, [[a, y, 0], [b, y, 0], [b, y - drop, dep], [a, y - drop, dep]], [0, dep, drop]);
    quad2(K, [[a, y - drop, dep], [b, y - drop, dep], [b, y - drop - 0.22, dep], [(a + b) / 2, y - drop - 0.32, dep], [a, y - drop - 0.22, dep]], [0, 0, 1]);
  }
  K.mat(mul(c1, 0.85), 'cloth');
  for (const s of [-1, 1]) quad2(K, [[x + (s * w) / 2, y, 0], [x + (s * w) / 2, y - drop, dep], [x + (s * w) / 2, y - drop, 0]], [s, 0, 0]);
}

/** Tall festival pole. */
export function mast(K, h = 7) {
  K.mat(C.stone, 'stone'); K.lathe(0, -0.05, 0, [[0.45, 0, 0.7], [0.45, 0.5], [0.35, 0.6], [0, 0.6]], 8);
  K.mat(C.ivory, 'plain', CFX.enamel); K.lathe(0, 0.5, 0, [[0.12, 0], [0.08, h - 0.5]], 8);
  K.mat(C.gilt, 'plain', FX.gloss); K.ball(0, h + 0.15, 0, 0.2, 0.2, 0.2, 8, 6);
  for (const y of [1.2, h - 1]) K.lathe(0, y, 0, [[0.14, 0], [0.14, 0.15]], 8);
}

export function cafeTable(K, col) {
  K.mat(BRONZE, 'plain', FX.gloss); K.lathe(0, 0, 0, [[0.3, 0], [0.05, 0.08], [0.04, 2.5]], 6);
  K.mat(C.ivory, 'stone'); K.cyl(0, 0.72, 0, 0.5, 0.5, 0.05, 12, { bottom: true });
  const n = 8;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU, b = ((i + 1) / n) * TAU;
    K.mat(i % 2 ? 0xfff4e0 : col, 'cloth');
    quad2(K, [[0, 2.6, 0], [Math.cos(a) * 1.4, 2.15, Math.sin(a) * 1.4], [Math.cos(b) * 1.4, 2.15, Math.sin(b) * 1.4]], [Math.cos((a + b) / 2) * 0.3, 1, Math.sin((a + b) / 2) * 0.3]);
  }
  for (const s of [-1, 1]) {
    K.push(s * 0.85, 0, 0, -s * HP);
    K.mat(C.woodLight, 'wood'); K.box(0, 0.45, 0, 0.42, 0.05, 0.42, { b: 0 }); K.box(0, 0.72, -0.2, 0.42, 0.4, 0.04, { b: 0 });
    K.mat(BRONZE); for (const i of [-1, 1]) for (const j of [-1, 1]) blk(K, i * 0.18, 0, j * 0.18, 0.04, 0.45, 0.04);
    K.pop();
  }
}

/** Fallen ginkgo leaves scattered around a point. */
export function litter(K, x, z, r, n, y = 0.03) {
  K.mat(C.ginkgo, 'plain');
  for (let i = 0, m = count(n, 0.3); i < m; i++) {
    const a = K.R() * TAU, d = Math.sqrt(K.R()) * r, px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d, t = K.R() * TAU, s = K.rnd(0.07, 0.12);
    K.col(K.pick([0xf2b82a, 0xf6cc40, 0xe89a20, 0xf0a830]));
    const c = Math.cos(t) * s, q = Math.sin(t) * s, yy = y + (i % 5) * 0.002;
    const o = K.v(px - c, yy, pz - q, 0, 1, 0);
    K.otri(o, K.v(px + c * 0.6 - q, yy, pz + q * 0.6 + c, 0, 1, 0), K.v(px + c, yy, pz + q, 0, 1, 0));
    K.otri(o, K.v(px + c, yy, pz + q, 0, 1, 0), K.v(px + c * 0.6 + q, yy, pz + q * 0.6 - c, 0, 1, 0));
  }
}

export function clockFace(K, x, y, z, r) {
  K.mat(C.gilt, 'plain', FX.gloss); disc(K, x, y, z, r * 1.15, 0.15, seg(24, 14));
  K.mat(0xfff6e0, 'plain', CFX.lamp); K.face(circlePts(r, seg(24, 14)).map(([a, b]) => [x + a, y + b, z + 0.16]), [0, 0, 1]);
  K.mat(0x2a2a34);
  for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; K.rbox(x + Math.cos(a) * r * 0.82, y + Math.sin(a) * r * 0.82, z + 0.18, r * (i % 3 ? 0.1 : 0.2), r * 0.06, 0.03, 0, 0, a, { b: 0 }); }
  K.rbox(x + r * 0.2, y + r * 0.12, z + 0.2, r * 0.5, r * 0.09, 0.03, 0, 0, 0.55, { b: 0 });
  K.rbox(x - r * 0.12, y + r * 0.32, z + 0.21, r * 0.7, r * 0.06, 0.03, 0, 0, 1.93, { b: 0 });
}
