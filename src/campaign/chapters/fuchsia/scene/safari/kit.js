import { FX, mix, mul, curve, sag } from '../../../../../hd/town/kit.js';
import { QUALITY } from '../../../../../hd/shared.js';

// Shared timber and thatch pieces for the reserve's buildings and props.

export const TAU = Math.PI * 2, HP = Math.PI / 2;
export const Q = Math.max(0.5, Math.min(1.2, QUALITY.k));
export const seg = (n, min = 4) => Math.max(min, Math.round(n * Q));
export const C = {
  log: 0x8a5c3a, logDark: 0x64402c, logLight: 0xb07c4c, deck: 0xb98a5a, weathered: 0x9a8068,
  thatch: 0xd8b060, thatch2: 0xc49a4c, thatchDark: 0x8a6a3a, rope: 0xd8bc84,
  mud: 0xd8a878, mudRed: 0xb86a44, cream: 0xf4e4c4, khaki: 0xc8b080, olive: 0x6a7a44, rust: 0xc0582e, ochre: 0xe0a030, teal: 0x3a8a84,
};

/** Rough log between two points. */
export function log(K, a, b, r = 0.12, col = C.log, o = {}) {
  K.mat(K.vary(col, 0.08), 'wood');
  K.rod(a, b, r, o.r2 ?? r * 0.92, o.seg ?? 7, { b: 0, bottom: o.bottom ?? true, k0: o.k0 ?? 0.9 });
}
/** Upright post sunk into the ground. */
export function post(K, x, z, h, r = 0.14, col = C.log, y0 = -0.5) {
  K.mat(K.vary(col, 0.08), 'wood'); K.cyl(x, y0, z, r, r * 0.88, h - y0, 8, { b: 0.02, k0: 0.7 });
}
export function lashing(K, x, y, z, r, n = 3) {
  K.mat(C.rope, 'rope');
  for (let i = 0; i < n; i++) K.cyl(x, y + i * 0.06, z, r + 0.025, r + 0.025, 0.055, 8, { b: 0, top: false });
}

/** Fringe of straw hanging from a ring or edge. pts: [[x,y,z,nx,nz]] */
function fringe(K, pts, len, col) {
  K.mat(col, 'thatch');
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, ay, az, anx, anz] = pts[i], [bx, by, bz] = pts[i + 1];
    const m = Math.max(1, Math.round(Math.hypot(bx - ax, bz - az) / (0.16 / Q)));
    for (let k = 0; k < m; k++) {
      const t0 = k / m, t1 = (k + 1) / m, tm = (t0 + t1) / 2, l = len * K.rnd(0.6, 1.3);
      K.col(K.vary(col, 0.12));
      const P = (t) => [ax + (bx - ax) * t, ay + (by - ay) * t, az + (bz - az) * t];
      const p0 = P(t0), p1 = P(t1), pm = P(tm);
      const tip = [pm[0] + anx * 0.06, pm[1] - l, pm[2] + anz * 0.06];
      K.face([p0, p1, tip], [anx, 0.3, anz], [1, 1, 0.8]);
      K.face([p0, p1, tip], [-anx, -0.3, -anz], [0.6, 0.6, 0.6]);
    }
  }
}

/**
 * Layered thatch over a rounded plan. half extents (hw, hd) at the eave, corner radius `round`,
 * eave height y, rising `rise` to a ridge. Each course overlaps the one below.
 */
export function thatchRoof(K, hw, hd, y, rise, o = {}) {
  const col = o.col ?? C.thatch, col2 = o.col2 ?? C.thatch2, round = Math.min(o.round ?? Math.min(hw, hd), hw, hd);
  const run = o.run ?? Math.min(hw, hd), courses = o.courses ?? Math.max(3, Math.round(Math.hypot(run, rise) / 0.85));
  const nc = seg(o.nc ?? 5, 3), ne = seg(4, 2), flare = o.flare ?? 0.25, thick = o.thick ?? 0.28;
  const Y = (t) => y + rise * (t * (1 - flare) + flare * t * t);
  // plan outline inset by d
  const ring = (d, grow = 0) => {
    const a = Math.max(0.02, hw - d + grow), b = Math.max(0.02, hd - d + grow), r = Math.max(0.02, Math.min(round - d * 0.8, a, b) + grow);
    const pts = [];
    const cs = [[1, 1, 0], [-1, 1, HP], [-1, -1, Math.PI], [1, -1, 3 * HP]];
    for (let c = 0; c < 4; c++) {
      const [sx, sz, a0] = cs[c];
      for (let i = 0; i <= nc; i++) { const an = a0 + (i / nc) * HP; pts.push([sx * (a - r) + Math.cos(an) * r, sz * (b - r) + Math.sin(an) * r, Math.cos(an), Math.sin(an)]); }
      const [tx, tz, a1] = cs[(c + 1) % 4], p = pts[pts.length - 1], qx = tx * (a - r) + Math.cos(a1) * r, qz = tz * (b - r) + Math.sin(a1) * r;
      for (let i = 1; i < ne; i++) { const t = i / ne; pts.push([p[0] + (qx - p[0]) * t, p[1] + (qz - p[1]) * t, p[2], p[3]]); }
    }
    pts.push(pts[0]);
    return pts;
  };
  const slope = rise / run;
  const strip = (rows, jit) => {
    const base = K.n, n = rows[0].r.length;
    let len = 0; const L = rows[0].r.map((p, i, A) => (len += i ? Math.hypot(p[0] - A[i - 1][0], p[1] - A[i - 1][1]) : 0));
    rows.forEach(({ r, yy, k, up, v }) => r.forEach((p, i) => {
      const j = jit ? jit[i % (n - 1)] : 0;
      K.v(p[0], yy + j, p[1], p[2] * slope * (up < -0.9 ? -1 : 1), up, p[3] * slope * (up < -0.9 ? -1 : 1), L[i], v, k);
    }));
    for (let q = 0; q < rows.length - 1; q++) for (let i = 0; i < n - 1; i++) { const a = base + q * n + i; K.quad(a, a + 1, a + n + 2, a + n + 1); }
  };
  const N = ring(0).length;
  for (let c = 0; c < courses; c++) {
    const t0 = c / courses, t1 = Math.min(1, (c + 1.25) / courses), last = c === courses - 1;
    const jit = Array.from({ length: N }, () => K.rnd(-0.05, 0.05));
    K.mat(K.vary(mix(col, col2, K.R()), 0.05), 'thatch');
    const d0 = run * t0, d1 = run * (last ? 1 : t1), y0 = Y(t0), y1 = Y(last ? 1 : t1), th = c ? thick * 0.6 : thick;
    const tm = (t0 + t1) / 2;
    strip([
      { r: ring(d0, -0.12), yy: y0 - th, k: 0.55, up: -0.6, v: 0 },
      { r: ring(d0, 0.04), yy: y0 - th * 0.6, k: 0.85, up: 0.1, v: 0.15 },
      { r: ring(d0, 0), yy: y0, k: 1.08, up: 1, v: 0.3 },
      { r: ring(run * tm, 0.03), yy: Y(tm) + 0.02, k: 1.0, up: 1, v: 0.8 },
      { r: ring(d1, -0.02), yy: y1 - (last ? 0 : 0.06), k: last ? 1 : 0.7, up: 1, v: 1.3 },
    ], jit);
  }
  // underside
  K.mat(o.under ?? C.thatchDark, 'thatch');
  strip([{ r: ring(0, -0.12), yy: y - thick, k: 0.7, up: -1, v: 0 }, { r: ring(run * 0.5), yy: Y(0.5) - thick, k: 0.6, up: -1, v: 2 }, { r: ring(run), yy: Y(1) - thick, k: 0.5, up: -1, v: 4 }]);
  if (o.fringe !== false) fringe(K, ring(0, 0.02).map((p) => [p[0], y - thick * 0.7, p[1], p[2], p[3]]), 0.22, mul(col, 0.85));
  // ridge cap
  const top = Y(1), rl = Math.max(0, hw - run), rd = Math.max(0, hd - run);
  if (o.cap !== false) {
    if (rl > 0.2 || rd > 0.2) {
      K.mat(o.capCol ?? mul(col2, 0.8), 'thatch');
      K.rod([-rl - 0.3 * (rl > 0), top - 0.05, -rd - 0.3 * (rd > 0)], [rl + 0.3 * (rl > 0), top - 0.05, rd + 0.3 * (rd > 0)], 0.3, 0.3, 8, { bottom: true, b: 0.1 });
      K.mat(C.logDark, 'wood');
      const m = Math.max(2, Math.round((rl + rd) * 2));
      for (let i = 0; i <= m; i++) {
        const t = (i / m) * 2 - 1, px = rl * t, pz = rd * t;
        for (const s of [-1, 1]) {
          const ox = rl > 0 ? 0 : s * 0.5, oz = rl > 0 ? s * 0.5 : 0;
          K.rod([px + ox, top - 0.45, pz + oz], [px - ox * 0.7, top + 0.55, pz - oz * 0.7], 0.04, 0.03, 5, { b: 0 });
        }
      }
    } else finial(K, 0, top - 0.5, 0, o.capCol ?? mul(col2, 0.75), (run * 0.5) / rise + 0.1);
  }
  return { top, Y: (d) => Y(Math.min(1, d / run)) };
}

export function finial(K, x, y, z, col = C.thatchDark, r = 0.6) {
  K.mat(col, 'thatch'); K.lathe(x, y, z, [[r * 1.1, -0.1, 0.7], [r * 1.15, 0.05], [r * 0.5, 0.45], [0.12, 0.8], [0, 0.85]], 10);
  K.mat(C.logDark, 'wood'); K.cyl(x, y + 0.6, z, 0.06, 0.03, 0.9, 6, { b: 0 });
  K.mat(C.mudRed, 'clay'); K.ball(x, y + 0.95, z, 0.14, 0.16, 0.14, 8, 6);
}

/** Conical thatch roof. */
export const thatchCone = (K, x, y, z, r, h, o = {}) => { K.push(x, 0, z); const R = thatchRoof(K, r, r, y, h, { round: r, nc: 6, ne: 1, ...o }); K.pop(); return R; };

/** Single thatched slope from (z0, y0) high to (z1, y1) low, spanning x0..x1. */
export function thatchSlope(K, x0, x1, z0, y0, z1, y1, o = {}) {
  const col = o.col ?? C.thatch, len = Math.hypot(z1 - z0, y1 - y0), n = Math.max(2, Math.round(len / 0.8)), nu = seg(Math.max(2, Math.round((x1 - x0) / 0.8)), 2);
  const dir = Math.sign(z1 - z0) || 1;
  for (let i = 0; i < n; i++) {
    const t0 = i / n, t1 = Math.min(1.02, (i + 1.2) / n);
    K.mat(K.vary(mix(col, o.col2 ?? C.thatch2, K.R()), 0.05), 'thatch');
    // t runs from the eave up
    const P = (t, lift) => [y1 + (y0 - y1) * t + lift, z1 + (z0 - z1) * t];
    const rows = [[t0 + 0.02, -0.18, 0.55], [t0 - 0.01, -0.08, 0.85], [t0 + 0.01, 0.04, 1.08], [t1, -0.04, 0.7]];
    K.grid(nu, 3, (u, v) => { const [t, l, k] = rows[Math.round(v * 3)]; const [yy, zz] = P(t, l); return [x0 + (x1 - x0) * u, yy, zz, k]; }, { flip: dir < 0, su: x1 - x0, sv: 1 });
  }
  K.mat(C.thatchDark, 'thatch');
  K.grid(1, 1, (u, v) => [x0 + (x1 - x0) * u, y1 + (y0 - y1) * v - 0.16, z1 + (z0 - z1) * v, 0.6], { flip: dir > 0, su: x1 - x0, sv: len });
  for (const [x, s] of [[x0, -1], [x1, 1]]) K.face([[x, y1 - 0.16, z1], [x, y0 - 0.16, z0], [x, y0 + 0.02, z0], [x, y1 + 0.02, z1]], [s, 0, 0], 0.8);
  fringe(K, [[x0, y1 - 0.12, z1, 0, dir], [x1, y1 - 0.12, z1, 0, dir]], 0.2, mul(col, 0.85));
}

/** Plank deck with its top at y. */
export function deck(K, x0, x1, z0, z1, y, o = {}) {
  const w = 0.32, n = Math.max(1, Math.round((x1 - x0) / w)), col = o.col ?? C.deck;
  for (let i = 0; i < n; i++) {
    K.mat(K.vary(col, 0.09), 'wood');
    K.box(x0 + ((i + 0.5) / n) * (x1 - x0), y - 0.05 + K.rnd(-0.006, 0.006), (z0 + z1) / 2 + K.rnd(-0.03, 0.03), (x1 - x0) / n - 0.02, 0.1, z1 - z0, { b: 0.015, grain: 2 });
  }
  K.mat(C.logDark, 'wood');
  const th = o.skirt ?? 0.3;
  for (const z of [z0 + 0.05, z1 - 0.05]) K.box((x0 + x1) / 2, y - 0.1 - th / 2, z, x1 - x0, th, 0.12, { b: 0.02, ao: 0.3 });
  for (const x of [x0 + 0.05, x1 - 0.05]) K.box(x, y - 0.1 - th / 2, (z0 + z1) / 2, 0.12, th, z1 - z0, { b: 0.02, ao: 0.3 });
}

/** Log railing between two points at floor height y. */
export function rail(K, a, b, y, h = 1, o = {}) {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(len / (o.gap ?? 1.6)));
  const P = (t, yy) => [a[0] + (b[0] - a[0]) * t, y + yy, a[1] + (b[1] - a[1]) * t];
  for (let i = 0; i <= n; i++) { const p = P(i / n, 0); post(K, p[0], p[2], y + h + 0.08, 0.07, C.log, y - 0.05); }
  log(K, P(0, h), P(1, h), 0.06, C.logLight);
  if (o.cross !== false) for (let i = 0; i < n; i++) {
    log(K, P(i / n, 0.15), P((i + 1) / n, h - 0.1), 0.035, C.log, { seg: 5, bottom: false });
    log(K, P(i / n, h - 0.1), P((i + 1) / n, 0.15), 0.035, C.log, { seg: 5, bottom: false });
  } else log(K, P(0, h * 0.5), P(1, h * 0.5), 0.045, C.log);
}

/** Clay water jar. */
export function jar(K, x, y, z, s = 1, col = C.mudRed) {
  K.mat(K.vary(col, 0.08), 'clay');
  K.lathe(x, y, z, [[0.16, 0, 0.7], [0.3, 0.2], [0.34, 0.38], [0.26, 0.56], [0.15, 0.64], [0.18, 0.72], [0.13, 0.72], [0.12, 0.6, 0.4], [0, 0.6, 0.3]].map(([r, h, k]) => [r * s, h * s, k ?? 1]), 12);
  K.mat(C.cream, 'plain'); K.lathe(x, y + 0.36 * s, z, [[0.345 * s, 0], [0.335 * s, 0.06 * s]], 12);
}

/** Woven basket heaped with fruit. */
export function fruitBasket(K, x, y, z, s = 1) {
  K.mat(0xc09050, 'thatch'); K.lathe(x, y, z, [[0.25 * s, 0, 0.7], [0.36 * s, 0.3 * s], [0.38 * s, 0.34 * s], [0.33 * s, 0.34 * s], [0.3 * s, 0.26 * s, 0.6]], 12);
  const cols = [0xe8503a, 0xf0a030, 0x8ab840, 0x7a5ab0];
  const c = K.pick(cols);
  for (let i = 0; i < 7; i++) { const a = i * 2.4, d = i ? 0.18 * s : 0; K.mat(K.vary(i % 3 ? c : cols[(i + 1) % 4], 0.1), 'plain', FX.gloss); K.ball(x + Math.cos(a) * d, y + (i ? 0.33 : 0.42) * s, z + Math.sin(a) * d, 0.1 * s, 0.1 * s, 0.1 * s, 7, 5); }
}

/** Paper or gourd lantern hanging from (x,y,z). */
export function glowLamp(K, x, y, z, s = 1, col = 0xffb45a, drop = 0.3) {
  K.mat(0x3a2c24); K.rod([x, y, z], [x, y - drop, z], 0.012, 0.012, 3, { top: false });
  const cy = y - drop - 0.2 * s;
  K.mat(col, 'plain', FX.glow); K.ball(x, cy, z, 0.16 * s, 0.2 * s, 0.16 * s, 8, 6, { ao: 0 });
  K.mat(C.logDark, 'wood'); K.cyl(x, cy + 0.17 * s, z, 0.1 * s, 0.07 * s, 0.06 * s, 8, { b: 0 }); K.cyl(x, cy - 0.23 * s, z, 0.07 * s, 0.1 * s, 0.06 * s, 8, { b: 0, bottom: true });
}

/** String of small lamps. */
export function lampString(K, a, b, drop, n, cols = [0xffb45a, 0xffd080]) {
  const pts = sag(a, b, drop, 12);
  K.mat(0x4a3a2c, 'rope'); K.tube(pts, 0.015, 3);
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n;
    glowLamp(K, a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - drop * 4 * t * (1 - t), a[2] + (b[2] - a[2]) * t, 0.6, cols[i % cols.length], 0.08);
  }
}

/** Rustic log bench facing +Z. */
export function logBench(K, w = 1.8) {
  for (const s of [-1, 1]) { K.mat(C.log, 'wood'); K.cyl(s * (w / 2 - 0.3), -0.1, 0, 0.18, 0.17, 0.5, 8, { k0: 0.7 }); }
  K.mat(C.logLight, 'wood'); K.box(0, 0.45, 0, w, 0.1, 0.45, { b: 0.03 });
  K.mat(C.log, 'wood'); for (const s of [-1, 1]) K.rod([s * (w / 2 - 0.3), 0.3, -0.2], [s * (w / 2 - 0.3), 0.95, -0.3], 0.05, 0.05, 6);
  K.mat(C.logLight, 'wood'); K.rbox(0, 0.82, -0.27, w, 0.22, 0.07, -0.15);
}

/** Folding camp chair. */
export function campChair(K, col = C.olive) {
  K.mat(C.logLight, 'wood');
  for (const s of [-1, 1]) { K.rod([s * 0.28, 0, 0.25], [s * 0.28, 0.95, -0.3], 0.025, 0.025, 5); K.rod([s * 0.28, 0, -0.25], [s * 0.28, 0.45, 0.28], 0.025, 0.025, 5); }
  K.mat(col, 'cloth');
  K.grid(2, 4, (u, v) => { const x = (u - 0.5) * 0.54; return v < 0.5 ? [x, 0.44 - Math.sin(v * 6.28) * 0.04, 0.28 - v * 1.0] : [x, 0.44 + (v - 0.5) * 1.0, -0.22 - (v - 0.5) * 0.16]; }, { two: true });
}

export { curve, sag, mul, mix, FX };
