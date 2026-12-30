import * as THREE from 'three';
import { Kit, mix, mul, chamferRect, archPts, circlePts, curve, sag } from '../../../../../hd/town/kit.js';
import { QUALITY } from '../../../../../hd/shared.js';
import { rng, clamp, lerp, smooth, damp } from '../../../../../core.js';
import { face } from '../../../../geo.js';
import { TOWN } from '../../layout/town.js';
import { M, solid } from './mat.js';
import { paved } from './plan.js';

export { Kit, M, mix, mul, chamferRect, archPts, circlePts, curve, sag, clamp, lerp, smooth, damp, face, TOWN };

export const HP = Math.PI / 2, TAU = Math.PI * 2, PI = Math.PI;
export const Q = QUALITY.k, LOW = QUALITY.low;
export const seg = (n, min = 4) => Math.max(min, Math.round(n * clamp(0.5 + 0.5 * Q, 0.6, 1.2)));
export const count = (n, floor = 0.4) => Math.max(1, Math.round(n * clamp(Q, floor, 1.3)));

// Lavender Town's palette: lilac limestone, violet slate, weathered timber and candlelight.
export const C = {
  stone: 0xb4acc0, stone2: 0xa49cb4, stone3: 0xc2b8c4, pale: 0xd8d0dc, dark: 0x6e6684, deep: 0x4a4262,
  slate: 0x5c5080, slate2: 0x6e6094, slateDark: 0x3e3658,
  wood: 0x7c5c50, woodDark: 0x54404a, woodLight: 0xa88468,
  iron: 0x34303e, bronze: 0x8a6c58, gold: 0xd8b070,
  leaf: 0x4e7a5a, leaf2: 0x6a8e68, moss: 0x6c8a5c,
  warm: 0xffb060, candle: 0xffc880, spirit: 0xa890ff, spirit2: 0x80c8ff,
  cloth: 0x6a4c96, cream: 0xeee4d8,
};
export const STONES = [C.stone, C.stone2, C.stone3, 0xaca4b8];
export const BLOOMS = [0xb48cff, 0xd2b8ff, 0xf4eeff, 0x9a78e8];
export const WHITE = [0xffffff, 0xf0e8ff, 0xfff0d8];
export const WARM_GLOW = [0.5, 0.26, 0.08], SOFT_GLOW = [0.26, 0.13, 0.05];

/** Linear colour scaled for emissive use. */
export const lit = (c, k = 1) => mul(c, k);

// ---------------- geometry helpers ----------------
/** Faceted prism with crisp vertical edges. prof: [[r, y, k]]. */
export function prism(K, x, y, z, prof, n = 8, a0 = PI / n) {
  for (let j = 0; j < n; j++) {
    const t0 = a0 + (j / n) * TAU, t1 = a0 + ((j + 1) / n) * TAU, tm = (t0 + t1) / 2, c0 = Math.cos(t0), s0 = Math.sin(t0), c1 = Math.cos(t1), s1 = Math.sin(t1);
    let len = 0;
    for (let i = 0; i < prof.length - 1; i++) {
      const [r0, y0, k0 = 1] = prof[i], [r1, y1, k1 = 1] = prof[i + 1], dr = r1 - r0, dy = y1 - y0, l = Math.hypot(dr, dy) || 1;
      const nx = (Math.cos(tm) * dy) / l, ny = -dr / l, nz = (Math.sin(tm) * dy) / l, w = Math.max(r0, r1) * (TAU / n), u = j * w;
      const a = K.v(x + c0 * r0, y + y0, z + s0 * r0, nx, ny, nz, u, len, k0), b = K.v(x + c1 * r0, y + y0, z + s1 * r0, nx, ny, nz, u + w, len, k0);
      const c = K.v(x + c1 * r1, y + y1, z + s1 * r1, nx, ny, nz, u + w, len + l, k1);
      if (r1 < 1e-5) K.otri(a, b, c); else K.quad(a, b, c, K.v(x + c0 * r1, y + y1, z + s0 * r1, nx, ny, nz, u, len + l, k1));
      len += l;
    }
  }
}
/** Runs fn on each face of a prism of circumradius r, with local +Z outward. */
export function faces(K, r, n, fn, a0 = PI / n) {
  const ap = r * Math.cos(PI / n), half = r * Math.sin(PI / n);
  for (let j = 0; j < n; j++) {
    const tm = a0 + ((j + 0.5) / n) * TAU;
    K.push(Math.cos(tm) * ap, 0, Math.sin(tm) * ap, Math.atan2(Math.cos(tm), Math.sin(tm)));
    fn(half, j, tm); K.pop();
  }
}
/** Flat polygon facing +Z with 0..1 uvs. */
export function pane(K, pts, z, col = C.warm, fx = M.pane, k = 1) {
  K.mat(mul(col, k), 'plain', fx); K.phase = K.R();
  let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
  for (const [x, y] of pts) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  const V = (x, y) => K.rawUV(K.v(x, y, z, 0, 0, 1), (x - x0) / (x1 - x0), (y - y0) / (y1 - y0));
  const c = V((x0 + x1) / 2, (y0 + y1) / 2), ids = pts.map(([x, y]) => V(x, y));
  for (let i = 0; i < ids.length; i++) K.otri(c, ids[i], ids[(i + 1) % ids.length]);
}
/** Pointed arch outline standing on y=0. */
export function lancet(w, h, n = 5) {
  const rise = Math.min(h * 0.6, w * 0.85), sy = h - rise, out = [[-w / 2, 0], [w / 2, 0]];
  for (let i = 0; i <= n; i++) { const t = i / n; out.push([(w / 2) * (1 - t * t * 0.55 - t * 0.45), sy + rise * Math.sin(t * HP) * (0.8 + 0.2 * t)]); }
  for (let i = n - 1; i >= 0; i--) out.push([-out[2 + i][0], out[2 + i][1]]);
  return out;
}
export const shift = (pts, x, y) => pts.map(([a, b]) => [x + a, y + b]);
/** Disc facing +Z. */
export function disc(K, x, y, z, r, d = 0.05, n = 16) { K.push(x, y, z, 0, HP); K.cyl(0, 0, 0, r, r, d, n, { b: 0 }); K.pop(); }
export function ring(K, x, y, z, R, r, n = 20, rs = 4) { K.push(x, y, z, 0, HP); K.torus(0, 0, 0, R, r, n, rs); K.pop(); }

/**
 * Swept polygonal roof with upturned corners. r0 eave radius, r1 top radius (0 closes it).
 * Returns P(face, s, t) for placing ornaments.
 */
export function eaveRoof(K, x, y, z, r0, r1, h, o = {}) {
  const n = o.n ?? 8, a0 = o.a0 ?? PI / n, lift = o.lift ?? h * 0.3, th = o.th ?? 0.25, nu = o.nu ?? seg(6, 4), nv = o.nv ?? seg(5, 3);
  const col = o.col ?? C.slate, sz = o.sz ?? 1, pw = o.pw ?? 1.8;
  const P = (f, s, t) => {
    const t0 = a0 + (f / n) * TAU, t1 = a0 + ((f + 1) / n) * TAU, r = lerp(r0, Math.max(r1, 0.02), t), u = s * 0.5 + 0.5;
    const cn = Math.abs(s) ** 3 * (1 - t) ** 2, fl = 1 + 0.05 * cn;
    const px = lerp(Math.cos(t0), Math.cos(t1), u) * r * fl, pz = lerp(Math.sin(t0), Math.sin(t1), u) * r * fl * sz;
    return [x + px, y + h * (0.2 * t + 0.8 * t ** pw) + lift * cn, z + pz];
  };
  const span = 2 * r0 * Math.sin(PI / n), len = Math.hypot(r0 - r1, h);
  for (let f = 0; f < n; f++) {
    K.mat(col, 'plain', o.fx ?? M.tile); K.us = 1; K.uo = f * 3.1; K.vo = 0;
    const b = K.n;
    K.grid(nu, nv, (u, v) => [...P(f, u * 2 - 1, v), 0.82 + 0.3 * v], { n: (p, q) => (q[1] < 0 ? q.map((c) => -c) : q) });
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) K.rawUV(b + j * (nu + 1) + i, (i / nu - 0.5) * span * lerp(1, Math.max(r1, 0.02) / r0, j / nv) + f * 5, (j / nv) * len);
    K.mat(o.under ?? C.woodDark, 'planks');
    K.grid(nu, 2, (u, v) => { const p = P(f, u * 2 - 1, v * (o.underT ?? 0.7)); return [p[0], p[1] - th, p[2], 0.75 - v * 0.3]; }, { n: () => [0, -1, 0], su: span, sv: len });
    K.mat(o.edge ?? C.slateDark, 'wood');
    K.grid(nu, 1, (u, v) => { const p = P(f, u * 2 - 1, 0); return [p[0], p[1] - th * (1 - v), p[2]]; }, { n: (p) => [p[0] - x, 0, p[2] - z], su: span, sv: th });
    if (o.ridge !== false) {
      K.mat(o.ridge ?? C.slateDark, 'clay');
      const rr = o.rr ?? th * 0.7, pts = [0, 0.25, 0.5, 0.75, 1].map((t) => { const p = P(f, -1, t); return [p[0], p[1] + rr * 0.3, p[2]]; });
      const e = pts[0], l = Math.hypot(e[0] - x, e[2] - z) || 1;
      pts.unshift([e[0] + ((e[0] - x) / l) * rr * 2, e[1] + rr * 1.6, e[2] + ((e[2] - z) / l) * rr * 2]);
      K.tube(pts, (t) => rr * (1.1 - t * 0.5), o.rs ?? 5);
    }
  }
  return P;
}

/** Teardrop flame with uv.y running up it. */
export function flame(K, x, y, z, r, h, col = C.spirit, fx = M.soul) {
  K.mat(col, 'plain', fx); K.phase = K.R();
  const n0 = K.n;
  K.lathe(x, y, z, [[r * 0.5, 0], [r, h * 0.25], [r * 0.7, h * 0.55], [r * 0.3, h * 0.8], [0, h]], 8, { crease: 0 });
  const base = K.world(x, y, z).y, top = K.world(x, y + h, z).y;
  for (let i = n0; i < K.n; i++) K.rawUV(i, 0.5, clamp((K.P[i * 3 + 1] - base) / (top - base), 0, 1));
}

// ---------------- small props ----------------
export function candle(K, x, y, z, h = 0.22, r = 0.05) {
  K.mat(0xf0e6d0); K.cyl(x, y, z, r, r, h, 6, { b: 0 });
  K.mat(lit(0xffa040, 2.6), 'plain', M.emit); K.lathe(x, y + h, z, [[r * 0.3, 0], [r * 0.7, r * 1.1], [0, r * 3]], 5, { crease: 0 });
}
export function candles(K, x, y, z, n = 3, s = 1) {
  for (let i = 0; i < n; i++) { const a = i * 2.4; candle(K, x + Math.cos(a) * 0.13 * s * (i ? 1 : 0), y, z + Math.sin(a) * 0.13 * s * (i ? 1 : 0), (0.3 - i * 0.06) * s, 0.05 * s); }
}

/** Cheap five-petal bloom. */
export function bloom(K, x, y, z, r, col, d = [0, 1, 0.2]) {
  const l = Math.hypot(d[0], d[1], d[2]) || 1, nx = d[0] / l, ny = d[1] / l, nz = d[2] / l;
  let ax = nz, ay = 0, az = -nx; const al = Math.hypot(ax, az); if (al < 0.01) { ax = 1; az = 0; } else { ax /= al; az /= al; }
  const bx = ny * az - nz * ay, by = nz * ax - nx * az, bz = nx * ay - ny * ax;
  K.mat(K.vary(col, 0.08), 'plain', M.leaf);
  const V = (a, rr, h, k) => { const c = Math.cos(a) * rr, s = Math.sin(a) * rr; return K.v(x + ax * c + bx * s + nx * h, y + ay * c + by * s + ny * h, z + az * c + bz * s + nz * h, nx, ny + 0.6, nz, 0, 0, k); };
  const c = V(0, 0, 0, 0.75), rot = K.R() * 6, ids = [];
  for (let i = 0; i < 10; i++) ids.push(V(rot + (i / 10) * TAU, i % 2 ? r * 0.55 : r, r * 0.25, i % 2 ? 0.95 : 1.15));
  for (let i = 0; i < 10; i++) K.otri(c, ids[i], ids[(i + 1) % 10]);
}

/** Bunch of flowers in a small vase, or laid down. */
export function bouquet(K, x, y, z, s = 1, cols = BLOOMS) {
  K.mat(C.stone2, 'stone'); K.lathe(x, y, z, [[0.07 * s, 0, 0.8], [0.1 * s, 0.12 * s], [0.07 * s, 0.22 * s], [0.09 * s, 0.26 * s]], 6);
  K.mat(C.leaf, 'leaf', M.leaf); K.ball(x, y + 0.34 * s, z, 0.15 * s, 0.13 * s, 0.15 * s, 6, 4, { ao: 0.4 });
  for (let i = 0; i < 6; i++) { const a = i * 2.4, e = 0.3 + (i / 6) * 1.1, d = [Math.cos(a) * Math.cos(e), Math.sin(e), Math.sin(a) * Math.cos(e)]; bloom(K, x + d[0] * 0.15 * s, y + 0.35 * s + d[1] * 0.13 * s, z + d[2] * 0.15 * s, 0.075 * s, cols[i % cols.length], d); }
}

/** Rounded shrub without the cost of the town kit's leaf cards. */
export function shrub(K, x, y, z, r, o = {}) {
  const col = o.col ?? C.leaf, sy = o.sy ?? 0.8, sx = o.sx ?? 1;
  K.mat(K.vary(col, 0.08), 'leaf', M.leaf);
  K.ball(x, y, z, r * sx, r * sy, r, 8, 5, { ao: 0.5, wob: 0.14, top: 0.15 });
  if (!LOW) for (let i = 0; i < 2; i++) { const a = K.R() * TAU; K.col(K.vary(mix(col, C.leaf2, 0.5), 0.08)); K.ball(x + Math.cos(a) * r * 0.55 * sx, y + r * 0.15, z + Math.sin(a) * r * 0.55, r * 0.6, r * 0.5 * sy, r * 0.6, 7, 4, { ao: 0.45, wob: 0.15 }); }
  if (o.flowers) for (let i = 0, n = count(o.nf ?? 8); i < n; i++) {
    const a = K.R() * TAU, e = K.rnd(0.15, 1.3), d = [Math.cos(a) * Math.cos(e), Math.sin(e), Math.sin(a) * Math.cos(e)];
    bloom(K, x + d[0] * r * sx, y + d[1] * r * sy, z + d[2] * r, o.fs ?? 0.1, K.pick(o.flowers), d);
  }
}

/** Stone lantern for the paths. Returns the height of its light. */
export function toro(K, s = 1, o = {}) {
  K.push(0, 0, 0, 0, 0, 0, s);
  const st = K.vary(o.col ?? C.stone, 0.06), h = o.h ?? 1.15;
  K.mat(mul(st, 0.9), 'stone'); prism(K, 0, -0.3, 0, [[0.42, 0, 0.7], [0.4, 0.45], [0.3, 0.55], [0.18, 0.62]], 6, 0);
  K.mat(st, 'stone'); K.lathe(0, 0.3, 0, [[0.16, 0, 0.85], [0.13, h * 0.45], [0.17, h * 0.48], [0.17, h * 0.54], [0.13, h * 0.57], [0.13, h - 0.3]], 8);
  prism(K, 0, h, 0, [[0.14, -0.05, 0.8], [0.36, 0.1], [0.38, 0.2], [0, 0.2]], 6, 0);
  for (let i = 0; i < 6; i += LOW ? 2 : 1) { const a = (i / 6) * TAU; K.box(Math.cos(a) * 0.24, h + 0.42, Math.sin(a) * 0.24, 0.08, 0.46, 0.08, { b: 0 }); }
  K.mat(o.light ?? lit(0xffa850, 1.9), 'plain', M.emit); prism(K, 0, h + 0.22, 0, [[0.19, 0, 1.2], [0.19, 0.4, 0.7]], 6, 0);
  K.mat(mul(st, 0.92), 'stone');
  prism(K, 0, h + 0.62, 0, [[0.2, 0.04, 0.6], [0.56, 0, 0.8], [0.58, 0.07], [0.3, 0.2], [0.12, 0.38]], 6, 0);
  K.lathe(0, h + 0.98, 0, [[0.1, 0], [0.13, 0.1], [0.06, 0.22], [0, 0.3]], 6);
  if (!LOW) { K.mat(C.moss, 'leaf', M.leaf); K.ball(0.16, h + 0.84, 0.1, 0.2, 0.06, 0.16, 6, 3, { wob: 0.2 }); }
  K.pop();
  return (h + 0.42) * s;
}

/** Hanging paper lantern centred at (x,y,z). */
export function paperLamp(K, x, y, z, s = 1, col = 0xffb868, drop = 0.3) {
  K.mat(C.iron); K.box(x, y + 0.3 * s + drop / 2, z, 0.025, drop + 0.05, 0.025, { b: 0 });
  K.lathe(x, y + 0.26 * s, z, [[0.12 * s, 0], [0.1 * s, 0.07 * s], [0, 0.07 * s]], 8);
  K.lathe(x, y - 0.33 * s, z, [[0, 0], [0.1 * s, 0], [0.12 * s, 0.07 * s]], 8);
  K.mat(lit(col, 1.5), 'plain', M.emit);
  K.lathe(x, y - 0.27 * s, z, [[0.11 * s, 0, 0.7], [0.22 * s, 0.14 * s, 1.1], [0.23 * s, 0.3 * s, 1.15], [0.2 * s, 0.44 * s, 0.95], [0.11 * s, 0.54 * s, 0.7]], 10, { crease: 0 });
}

export function stoneBench(K) {
  K.mat(C.stone2, 'stone'); for (const s of [-0.75, 0.75]) K.box(s, 0.15, 0, 0.3, 0.6, 0.5, { b: 0.04, ao: 0.3 });
  K.mat(C.pale, 'stone'); K.box(0, 0.5, 0, 2.1, 0.14, 0.62, { b: 0.04 });
}

/** Carved Poké Ball relief in stone, facing +Z. */
export function ballRelief(K, x, y, z, r, col = C.pale, d = r * 0.2) {
  const half = (s) => Array.from({ length: 9 }, (_, i) => { const a = (i / 8) * PI; return [x + Math.cos(a) * r, y + s * (Math.sin(a) * r * 0.92 + r * 0.08)]; });
  K.mat(mul(col, 0.6), 'stone'); disc(K, x, y, z - d * 0.5, r * 1.02, d * 0.8, 16);
  K.mat(col, 'stone'); K.extrude(half(1), z, z + d, { b: d * 0.3, back: false }); K.extrude(half(-1), z, z + d, { b: d * 0.3, back: false });
  K.mat(mul(col, 0.6), 'stone'); disc(K, x, y, z, r * 0.36, d * 1.2, 12);
  K.mat(col, 'stone'); disc(K, x, y, z, r * 0.22, d * 1.6, 10);
}

/** Flat stepping stone. */
export function stepStone(K, x, y, z, r, col = C.stone2) {
  K.mat(K.vary(col, 0.08), 'stone');
  const n = 7, a0 = K.R() * 6, pts = Array.from({ length: n }, (_, i) => { const a = a0 + (i / n) * TAU, q = r * K.rnd(0.8, 1.1); return [Math.cos(a) * q, Math.sin(a) * q * 0.8]; });
  const c = K.v(x, y + 0.06, z, 0, 1, 0, 0, 0, 1.05);
  const top = pts.map(([a, b]) => K.v(x + a * 0.88, y + 0.05, z + b * 0.88, a * 0.3, 1, b * 0.3, a, b, 1));
  const low = pts.map(([a, b]) => K.v(x + a, y - 0.15, z + b, a, 0.2, b, a, b, 0.6));
  for (let i = 0; i < n; i++) { const j = (i + 1) % n; K.otri(c, top[i], top[j]); K.quad(top[i], top[j], low[j], low[i]); }
}

// ---------------- builder ----------------
const states = new WeakMap();
/** Per-area scratch shared by the building, gate and scene hooks. */
export function stateOf(A) {
  let s = states.get(A);
  if (!s) states.set(A, (s = { K: new Kit(4242), glows: [], pools: [], wisps: [], mist: [], root: new THREE.Group(), culled: new THREE.Group(), updaters: [] }));
  return s;
}

export function makeBuilder(ctx) {
  const { A, D, F } = ctx, S = stateOf(A), K = S.K;
  S.root.name = 'lavender-town'; S.culled.name = 'lavender-props';
  const keep = [
    ...Object.values(TOWN.spots).map(([x, z]) => [x, z, 2.6]),
    ...D.finds.map((f) => [f.at[0], f.at[1], 3]),
    ...TOWN.lanterns.map(([x, z]) => [x, z, 3.4]),
    ...Object.values(D.portals).flatMap((p) => [[p.x, p.z, 3.5], [p.spawn.x, p.spawn.z, 3]]),
    ...D.buildings.map((b) => [b.door.x, b.door.z, 3]),
  ];
  let R = rng(1717);
  const B = {
    ...S, S, ctx, A, D, F, K, R: () => R(), rnd: (a, b) => a + R() * (b - a),
    /** Restarts the layout stream so each part places its colliders the same at every quality. */
    seed(n) { R = rng(n); },
    h: F.height,
    edge: (x, z) => D.walk.d(x, z, 40),
    road: (x, z) => D.roadSet.d(x, z, 10),
    wet: (x, z) => D.waterSet.d(x, z, 20),
    /** True when a solid prop of radius r leaves every anchor clear. */
    clear(x, z, r = 0) { for (const [a, b, q] of keep) if (Math.hypot(a - x, b - z) < q + r) return false; return true; },
    inBuilding(x, z, m = 0) {
      for (const b of D.buildings) { const dx = x - b.x, dz = z - b.z; if (Math.abs(dx * b.fz - dz * b.fx) < b.w / 2 + m && Math.abs(dx * b.fx + dz * b.fz) < b.d / 2 + m) return true; }
      return false;
    },
    /** Somewhere a solid prop may stand. */
    ok(x, z, r = 0.5, gap = 1) { return B.clear(x, z, r) && B.road(x, z) > r + gap && paved.d(x, z) > r + gap * 0.5 && B.wet(x, z) > r + 0.5 && !B.inBuilding(x, z, r + 1) && ctx.free(x, z, r); },
    /** Builds fn(K) on the ground at (x,z). o.r or o.box adds a collider. */
    put(x, z, ry, fn, o = {}) {
      const y = o.y ?? F.height(x, z);
      K.push(x, y, z, ry, 0, 0, o.s ?? 1); fn(K); K.pop();
      if (o.r) A.circ(x, z, o.r, o.tall || 0);
      if (o.box) A.rect(x, z, o.box[0], o.box[1], ry, o.tall || 0);
      const sp = o.space ?? (o.r || (o.box ? Math.max(...o.box) : 0.5));
      if (sp) ctx.take(x, z, sp);
      if (o.mow !== false && sp > 0.3) B.mow(x, z, Math.min(sp, 3) * 0.8);
      return y;
    },
    /** Like put, but only where ok(). */
    try(x, z, ry, r, fn, o = {}) { if (!B.ok(x, z, r, o.gap ?? 1)) return false; B.put(x, z, ry, fn, { r, ...o }); return true; },
    cells(x0, z0, x1, z1, fn) {
      for (let j = Math.max(0, Math.floor((z0 - F.z0) / F.step)); j <= Math.min(F.nz - 1, Math.ceil((z1 - F.z0) / F.step)); j++)
        for (let i = Math.max(0, Math.floor((x0 - F.x0) / F.step)); i <= Math.min(F.nx - 1, Math.ceil((x1 - F.x0) / F.step)); i++) fn((j * F.nx + i) * 4, F.x0 + i * F.step, F.z0 + j * F.step);
    },
    mow(x, z, r, keepG = 0) { B.cells(x - r - 1, z - r - 1, x + r + 1, z + r + 1, (k, px, pz) => { F.B[k] = Math.min(F.B[k], Math.round(255 * clamp(keepG + (Math.hypot(px - x, pz - z) - r), 0, 1))); }); },
    tread(x, z, r, k0 = 1) {
      B.cells(x - r - 1.5, z - r - 1.5, x + r + 1.5, z + r + 1.5, (k, px, pz) => {
        const v = smooth(r + 0.8, r - 0.6, Math.hypot(px - x, pz - z)) * k0; if (v <= 0) return;
        F.A[k] = Math.max(F.A[k], Math.round(v * 255)); F.B[k] = Math.min(F.B[k], Math.round(255 * (1 - smooth(0.1, 0.5, v))));
      });
    },
    /** Halo at a point in K's current frame. */
    glow(x, y, z, r = 1.2, c = WARM_GLOW) { const p = K.world(x, y, z); S.glows.push([p.x, p.y, p.z, r, ...c]); },
    /** Pool of light on the ground under a point in K's current frame. */
    pool(x, z, r = 3, c = SOFT_GLOW) { const p = K.world(x, 0, z); S.pools.push([p.x, p.z, r, ...c]); },
    /** Path lantern with its light. */
    lamp(x, z, ry = 0, s = 1, o = {}) {
      return B.put(x, z, ry, (k) => { const y = toro(k, s, o); B.glow(0, y, 0, 1.3 * s, [0.42, 0.22, 0.07]); B.pool(0, 0, 3.4 * s); }, { r: 0.38 * s, space: 1 });
    },
    add(o, cull = false) { (cull ? S.culled : S.root).add(o); return o; },
    onUpdate(f) { S.updaters.push(f); },
    finish() {
      if (K.n) { const m = solid(K); m.matrixAutoUpdate = false; S.culled.add(m); K.release(); }
      F.uniforms.uFieldA.value.needsUpdate = true; F.uniforms.uFieldB.value.needsUpdate = true;
      S.root.add(S.culled);
      ctx.part({ object: S.root, update: (dt, t, cam) => { for (const f of S.updaters) f(dt || 0, t || 0, cam); } });
    },
  };
  return B;
}

/** Runs fn with the shared kit in the frame of another kit (a building or gate). */
export function within(S, from, fn) { S.K.M.copy(from.M); S.K.NM.copy(from.NM); fn(S.K); S.K.M.identity(); S.K.NM.identity(); }
export function glowAt(S, K, x, y, z, r = 1.2, c = WARM_GLOW) { const p = K.world(x, y, z); S.glows.push([p.x, p.y, p.z, r, ...c]); }
export function poolAt(S, K, x, z, r = 3, c = SOFT_GLOW) { const p = K.world(x, 0, z); S.pools.push([p.x, p.z, r, ...c]); }
