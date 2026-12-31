import * as THREE from 'three';
import { rng, clamp } from '../../../../../core.js';
import { BADGES } from '../../../../../data.js';
import { QUALITY } from '../../../../../hd/shared.js';
import { Kit, FX, mix, mul, rgb, chamferRect, archPts, circlePts, curve } from '../../../../../hd/town/kit.js';
import { mesh } from '../../../../../hd/town/mat.js';
import { label, glass } from '../../../../../hd/town/parts.js';
import { CFX, civicMat, RigidKit, waveMesh, Atlas } from '../../../../../hd/world/civic/mat.js';
import * as c from '../../../../../hd/world/civic/common.js';
import { prism } from '../../../../../hd/world/regions/pewter/stone.js';
import { Foliage } from '../../../../../hd/world/regions/viridian/foliage.js';
import { Water } from '../../../../../hd/world/regions/cerulean/water.js';
import { INDIGO, LAND, rise } from '../../layout/indigo.js';

export { FX, CFX, mix, mul, rgb, chamferRect, archPts, circlePts, curve, glass, prism, c, INDIGO, LAND, rise };
export const TAU = Math.PI * 2, HP = Math.PI / 2;
export const QK = clamp(QUALITY.k, 0.4, 1.4);
export const seg = (n, min = 5) => Math.max(min, Math.round(n * clamp(0.45 + 0.55 * QK, 0.6, 1.2)));
export const qn = (n, floor = 0.4) => Math.max(1, Math.round(n * Math.max(floor, QK)));
export const face = (x, z, tx, tz) => Math.atan2(tx - x, tz - z);

// Ivory stone, indigo and gold.
export const P = {
  ivory: 0xf3ecdf, ivory2: 0xe6dccb, cream: 0xd9cdb8, stone: 0xc4b9aa, stoneDark: 0x9a93a0, slate: 0x6c6a84,
  indigo: 0x4a3fa8, indigoDeep: 0x2e2878, indigoLight: 0x6c64d0, violet: 0x8a6ee0,
  roof: 0x4a40b0, roof2: 0x6258cc, roofDark: 0x2c2870,
  gold: 0xf0bc48, goldDeep: 0xc88e30, goldPale: 0xffe08a,
  iron: 0x2e2c4c, glow: 0xffc070, wood: 0x9a6440, woodDark: 0x6a4030, red: 0xd8403a,
};
export const ASHLAR = [0xe8dfcf, 0xeee6d8, 0xe2d8c6, 0xebe2d2, 0xdfd5c4];
export const BLOOMS = [[0x8a78ff, 0xc0b0ff, 0xfff8f0], [0xffc83a, 0xfff4d8, 0xffa040], [0xb48cff, 0xff9ad0, 0xffffff], [0x6a90ff, 0xffffff, 0xffd860]];

export const BADGE_LIST = BADGES.slice(0, 8).map(([id, name, col]) => ({ id, name, col: parseInt(col.slice(1), 16) }));

export const stone = (K, col = P.ivory) => K.mat(col, 'stone');
export const gold = (K, col = P.gold) => K.mat(col, 'plain', FX.gloss);
export const glaze = (K, col = P.indigo) => K.mat(col, 'plain', CFX.enamel);

// ---------------------------------------------------------------- site
/** Shared construction context for the plateau. */
export function makeSite(ctx) {
  const { A, D, F } = ctx;
  const root = new THREE.Group(); root.name = 'indigo';
  const solids = new THREE.Group(); solids.name = 'indigo-solids';
  const cloth = new Kit(21), rigid = new RigidKit(), T = new Kit(5), atlas = new Atlas(2048, 1024);
  const kits = new Map(), fires = [], glows = [], taken = [];
  const keep = [...(D.keep || []), ...D.spots];

  const kitAt = (x, z) => {
    const key = (x < 0 ? 0 : 1) + (z < -14 ? 0 : z < 40 ? 2 : 4);
    let K = kits.get(key); if (!K) kits.set(key, (K = new Kit(100 + key)));
    return K;
  };
  const wrap = (K) => ({
    K, F2: cloth,
    spin: (x, y, z, axis, speed, fn, swing = 0, ry = 0) => rigid.part(K, x, y, z, axis, speed, fn, swing, ry),
    text: (text, x, y, z, w, h, o, px) => { T.M.copy(K.M); T.NM.copy(K.NM); label(T, atlas.get(text, w / h, o, px), x, y, z, w, h); },
    fire: (x, y, z, s) => { const p = K.world(x, y, z); fires.push([p.x, p.y, p.z, s]); },
    glow: (x, y, z, r, col, motes = 0) => { const p = K.world(x, y, z); glows.push({ x: p.x, y: p.y, z: p.z, r, c: col, motes }); },
  });

  const S = {
    ctx, A, D, F, root, solids, fires, glows, R: rng(8081),
    fol: new Foliage(F.height), water: new Water(),
    h: (x, z) => F.height(x, z),
    edge: (x, z) => D.walk.d(x, z, 20),
    /** World-space builder for the region around (x, z). */
    at: (x, z) => wrap(kitAt(x, z)),
    /** Build in a local frame standing on the ground. */
    put(x, z, ry, fn, y = F.height(x, z)) {
      const C = wrap(kitAt(x, z));
      C.K.push(x, y, z, ry); fn(C.K, C); C.K.pop();
    },
    circ: (x, z, r, tall = 0) => { if (D.walk.d(x, z, 6) < r + 0.5) A.circ(x, z, r, tall); taken.push([x, z, r]); },
    rect: (x, z, hw, hd, ry = 0, tall = 0) => { A.rect(x, z, hw, hd, ry, tall); taken.push([x, z, Math.max(hw, hd)]); },
    take: (x, z, r) => taken.push([x, z, r]),
    clear: (x, z, m = 0) => !keep.some(([a, b, r]) => Math.hypot(a - x, b - z) < r + m),
    free: (x, z, m = 0) => !taken.some(([a, b, r]) => Math.hypot(a - x, b - z) < r + m),
    ok: (x, z, m = 0.5) => S.clear(x, z, m) && S.free(x, z, m),
    add(kind, x, z, s = 1, o = {}) { ctx.add(kind, x, z, s, { r: (x * 7.13 + z * 3.71) % TAU, ...o }); },
    /** Edit the terrain masks inside a box. */
    paint(b, fn) {
      const i0 = clamp(Math.floor((b[0] - F.x0) / F.step), 0, F.nx - 1), i1 = clamp(Math.ceil((b[2] - F.x0) / F.step), 0, F.nx - 1);
      const j0 = clamp(Math.floor((b[1] - F.z0) / F.step), 0, F.nz - 1), j1 = clamp(Math.ceil((b[3] - F.z0) / F.step), 0, F.nz - 1);
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) fn(F.x0 + i * F.step, F.z0 + j * F.step, (j * F.nx + i) * 4);
    },
    mow(x, z, r) { S.paint([x - r - 1, z - r - 1, x + r + 1, z + r + 1], (X, Z, k) => { const d = Math.hypot(X - x, Z - z) - r; F.B[k] = Math.min(F.B[k], Math.round(255 * clamp(d * 1.5 + 0.2, 0, 1))); }); },
    finish() {
      for (const K of kits.values()) {
        if (K.n) { const m = mesh(K, civicMat()); m.matrixAutoUpdate = false; solids.add(m); }
        K.release();
      }
      root.add(solids);
      const w = waveMesh(cloth); if (w) { w.matrixAutoUpdate = false; root.add(w); }
      const r = rigid.build(); if (r) { r.matrixAutoUpdate = false; root.add(r); }
      if (T.n) { const m = mesh(T, atlas.material(), { cast: false }); m.matrixAutoUpdate = false; root.add(m); }
      cloth.release(); rigid.release(); T.release();
      if (F.uniforms?.uFieldB) { F.uniforms.uFieldB.value.needsUpdate = true; F.uniforms.uFieldA.value.needsUpdate = true; F.uniforms.uFieldC.value.needsUpdate = true; }
    },
  };
  return S;
}

// ---------------------------------------------------------------- ornaments
export function finial(K, x, y, z, s = 1) {
  gold(K);
  K.lathe(x, y, z, [[0.16, 0], [0.08, 0.14], [0.17, 0.3], [0.08, 0.46], [0.04, 0.7], [0, 1.05]].map(([a, b]) => [a * s, b * s]), 8);
}

export function globe(K, x, y, z, r = 0.22) {
  K.mat(P.iron, 'plain', FX.gloss); K.lathe(x, y - r * 1.3, z, [[r * 0.3, 0], [r * 0.7, r * 0.55], [r * 0.5, r * 0.65]], 8);
  K.mat(P.glow, 'plain', FX.glow); K.ball(x, y, z, r, r * 1.08, r, 10, 7, { ao: 0 });
  gold(K); K.lathe(x, y + r * 0.95, z, [[r * 0.5, 0], [r * 0.2, r * 0.35], [0, r * 0.9]], 6);
}

/** Twin-globe lamp. */
export function lamp(K, h = 3.8, twin = true) {
  stone(K, P.cream); K.lathe(0, -0.3, 0, [[0.36, 0, 0.8], [0.34, 0.6], [0.26, 0.7], [0, 0.7]], 8);
  K.mat(P.iron, 'plain', FX.gloss);
  K.lathe(0, 0.4, 0, [[0.22, 0], [0.17, 0.15], [0.13, 0.65], [0.08, 0.8], [0.065, h - 0.6], [0.11, h - 0.5], [0.05, h - 0.4]], 8);
  gold(K); for (const y of [1.2, 2.4]) K.lathe(0, y, 0, [[0.08, 0], [0.13, 0.06], [0.08, 0.12]], 8);
  if (twin) {
    for (const s of [-1, 1]) {
      K.mat(P.iron, 'plain', FX.gloss);
      K.tube(curve([[0, h - 0.8, 0], [s * 0.35, h - 0.85, 0], [s * 0.62, h - 0.62, 0], [s * 0.65, h - 0.35, 0]], 6), 0.04, 5);
      globe(K, s * 0.65, h - 0.1, 0, 0.21);
    }
    finial(K, 0, h, 0, 0.8);
  } else globe(K, 0, h + 0.25, 0, 0.26);
}

/** Gilded fire bowl standing on y. */
export function bowl(C, x, y, z, r = 0.6, fire = true) {
  const { K } = C;
  K.mat(P.goldDeep, 'plain', FX.gloss);
  K.lathe(x, y, z, [[r * 0.35, 0], [r * 0.3, r * 0.15], [r * 0.6, r * 0.3], [r * 0.95, r * 0.62], [r * 1.1, r * 0.75], [r * 1.1, r * 0.88], [r * 0.95, r * 0.88], [r * 0.8, r * 0.65, 0.5]], seg(14, 10));
  gold(K); K.lathe(x, y + r * 0.72, z, [[r * 1.13, 0], [r * 1.13, r * 0.12]], seg(14, 10));
  for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; K.ball(x + Math.cos(a) * r * 0.98, y + r * 0.55, z + Math.sin(a) * r * 0.98, r * 0.1, r * 0.14, r * 0.1, 5, 3); }
  K.mat(0xd8481a, 'plain', CFX.lamp); K.ball(x, y + r * 0.72, z, r * 0.85, r * 0.22, r * 0.85, 8, 4);
  if (fire && C.fire) C.fire(x, y + r * 0.75, z, r * 1.45);
}

/** Free-standing brazier on a stone pedestal. */
export function brazier(C, s = 1) {
  const { K } = C;
  K.push(0, 0, 0, 0, 0, 0, s);
  stone(K, P.stone); prism(K, 0, -0.4, 0, [[0.85, 0, 0.7], [0.85, 0.7], [0.75, 0.8], [0.6, 0.8]]);
  stone(K); prism(K, 0, 0.4, 0, [[0.55, 0, 0.85], [0.42, 0.3], [0.36, 1.0], [0.55, 1.25], [0.6, 1.4], [0, 1.4]]);
  glaze(K); prism(K, 0, 0.85, 0, [[0.42, 0], [0.4, 0.3]]);
  gold(K); prism(K, 0, 1.15, 0, [[0.43, 0], [0.43, 0.07]]);
  K.pop();
  bowl(C, 0, 1.8 * s, 0, 0.62 * s);
}

/** Stone urn; returns the soil height. */
export function urn(K, x, y, z, s = 1) {
  stone(K);
  K.lathe(x, y, z, [[0.26, 0, 0.8], [0.25, 0.08], [0.13, 0.16, 0.8], [0.13, 0.28], [0.32, 0.4], [0.46, 0.62], [0.5, 0.72, 1.1], [0.42, 0.73], [0, 0.66, 0.5]].map(([a, b, k]) => [a * s, b * s, k ?? 1]), 12);
  gold(K); K.lathe(x, y + 0.5 * s, z, [[0.4 * s, 0], [0.43 * s, 0.05 * s]], 12);
  return y + 0.68 * s;
}

/** Fluted column with gilded capital. */
export function column(K, x, y, z, r, h, o = {}) {
  const n = seg(16, 10);
  stone(K, P.cream); K.box(x, y + r * 0.3, z, r * 2.8, r * 0.6, r * 2.8, { b: r * 0.1, ao: 0.2, skip: 'y' });
  stone(K);
  K.lathe(x, y + r * 0.6, z, [[r * 1.32, 0], [r * 1.34, r * 0.22], [r * 1.12, r * 0.4], [r * 1.18, r * 0.55], [r, r * 0.75]], n);
  const s0 = y + r * 1.3, s1 = y + h - r * 1.5, fl = QK < 0.6 ? 8 : o.lite ? 10 : 14, m = fl * 2, base = K.n;
  for (const t of [0, 0.4, 1]) for (let i = 0; i <= m; i++) {
    const a = (i / m) * TAU, rr = r * (1 - 0.14 * t * t) * (i % 2 ? 0.93 : 1), ca = Math.cos(a), sa = Math.sin(a), tw = i % 2 ? 0 : 0.25;
    K.v(x + ca * rr, s0 + (s1 - s0) * t, z + sa * rr, ca - sa * tw, 0, sa + ca * tw, (i / m) * 6 * r, t * h, (i % 2 ? 0.84 : 1.04) * (t === 1 ? 0.88 : 1));
  }
  for (let j = 0; j < 2; j++) for (let i = 0; i < m; i++) { const q = base + j * (m + 1) + i; K.quad(q, q + 1, q + m + 2, q + m + 1); }
  gold(K);
  K.lathe(x, s1 - r * 0.1, z, [[r * 0.86, 0], [r * 1.02, r * 0.12], [r * 0.92, r * 0.3], [r * 1.3, r * 0.95, 0.95], [r * 1.36, r * 1.1]], n);
  K.lathe(x, s0 + r * 0.3, z, [[r, 0], [r * 1.08, r * 0.1], [r, r * 0.22]], n);
  if (!o.lite) for (const s of [-1, 1]) { K.push(x + s * r * 1.1, s1 + r * 0.7, z, 0, HP); K.cyl(0, -r * 1.15, 0, r * 0.34, r * 0.34, r * 2.3, 10, { bottom: true }); K.pop(); }
  stone(K); K.box(x, y + h - r * 0.25, z, r * 3, r * 0.5, r * 3, { b: r * 0.08 });
}

/** Tall arched window on the XY plane. */
export function windowArch(K, x, y0, w, h, o = {}) {
  const rise = o.rise ?? w / 2, n = o.n ?? 8, t = o.t ?? Math.max(0.14, w * 0.13);
  const pts = archPts(w, h, rise, n).map(([a, b]) => [x + a, y0 + b]);
  glass(K, pts, 0.04, o.lit ?? true, o.tint ?? 0xffe8c8);
  stone(K, o.trim ?? P.ivory);
  const path = [[x + w / 2 + t / 2, y0, 0.08], ...archPts(w + t, h + t / 2, rise + t / 2, n).slice(2).map(([a, b]) => [x + a, y0 + b, 0.08]), [x - w / 2 - t / 2, y0, 0.08]];
  K.sweep(path, [[-t / 2, -0.1], [t / 2, -0.1], [t / 2, 0.1], [t * 0.3, 0.18], [-t * 0.3, 0.18], [-t / 2, 0.1]], { up: [0, 0, 1], cap: false });
  K.box(x, y0 - t * 0.4, 0.14, w + t * 3.2, t * 0.9, 0.42, { skip: 'z', b: 0.03 });
  gold(K, o.bar ?? P.goldDeep);
  const bw = Math.max(0.06, w * 0.05);
  K.box(x, y0 + h / 2, 0.08, bw, h, 0.06, { b: 0, skip: 'z' });
  const bars = o.bars ?? Math.max(1, Math.round((h - rise) / 1.3));
  for (let i = 1; i <= bars; i++) K.box(x, y0 + ((h - rise) * i) / bars, 0.08, w, bw, 0.06, { b: 0, skip: 'z' });
  gold(K); K.extrude([[x - t * 0.6, y0 + h - t * 0.3], [x + t * 0.6, y0 + h - t * 0.3], [x + t, y0 + h + t * 1.6], [x - t, y0 + h + t * 1.6]], 0, 0.34, { b: 0.02, back: false });
}

/** Indigo frieze with gold lozenges on the XY plane. */
export function frieze(K, x0, x1, y, h, z = 0.05, step = 1.4) {
  glaze(K, P.indigoDeep); K.box((x0 + x1) / 2, y, z, x1 - x0, h, 0.1, { b: 0, skip: 'z' });
  gold(K);
  for (const s of [-1, 1]) K.box((x0 + x1) / 2, y + (s * h) / 2, z + 0.03, x1 - x0, h * 0.14, 0.12, { b: 0, skip: 'z' });
  const n = Math.max(1, Math.round((x1 - x0) / step)), w = (x1 - x0) / n, r = h * 0.3;
  for (let i = 0; i < n; i++) { const x = x0 + (i + 0.5) * w; K.face([[x - r, y, z + 0.07], [x, y - r, z + 0.07], [x + r, y, z + 0.07], [x, y + r, z + 0.07]], [0, 0, 1]); }
}

/** Outline of a five- or n-pointed star. */
export const starPts = (r, n = 5, k = 0.45, a0 = HP) => Array.from({ length: n * 2 }, (_, i) => { const a = a0 + (i / (n * 2)) * TAU, q = i % 2 ? r * k : r; return [Math.cos(a) * q, Math.sin(a) * q]; });

/** One stylized feather in the XY plane, from (x,y) along angle a. */
export function feather(K, x, y, a, len, w, z0, z1, bend = 0) {
  const ca = Math.cos(a), sa = Math.sin(a), L = [], R = [], n = 6;
  for (let i = 0; i <= n; i++) {
    const t = i / n, hw = w * 0.5 * (t < 0.7 ? 0.55 + 0.45 * Math.sin((t / 0.7) * HP) : Math.sqrt(Math.max(0, 1 - ((t - 0.7) / 0.3) ** 2)));
    const off = bend * len * t * t, px = x + ca * len * t - sa * off, py = y + sa * len * t + ca * off;
    L.push([px - sa * hw, py + ca * hw]); if (i < n) R.push([px + sa * hw, py - ca * hw]);
  }
  K.extrude([...L, ...R.reverse()], z0, z1, { b: Math.min(0.06, (z1 - z0) * 0.3), back: false });
}

/** The League crest: a Poké Ball medallion between spread golden wings, crowned. Faces +Z. */
export function crest(K, r, o = {}) {
  const d = r * 0.16, grand = o.grand ?? r > 1.2;
  if (grand) {
    // sunburst
    gold(K, P.goldDeep);
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * TAU, l = r * (i % 2 ? 1.75 : 2.15), w = 0.09;
      K.extrude([[Math.cos(a - w) * r * 1.1, Math.sin(a - w) * r * 1.1], [Math.cos(a) * l, Math.sin(a) * l], [Math.cos(a + w) * r * 1.1, Math.sin(a + w) * r * 1.1]], -d, d * 0.3, { b: 0, back: false });
    }
  }
  for (const s of [-1, 1]) {
    const A = (a) => (s > 0 ? a : Math.PI - a);
    const nf = grand ? 7 : 4;
    for (let i = nf - 1; i >= 0; i--) {
      const t = i / (nf - 1), a = (grand ? 0.5 : 0.62) - t * 0.95, len = r * (grand ? 3.9 - t * 2.3 : 3.1 - t * 1.9);
      gold(K, i % 2 ? P.gold : mix(P.gold, P.goldPale, 0.5));
      feather(K, s * r * 0.8, r * (0.25 - t * 0.7), A(a), len, r * (grand ? 0.62 : 0.8), d * (0.2 + (1 - t) * 0.5), d * (0.8 + (1 - t) * 0.5), s * 0.12);
    }
    if (grand) for (let i = 4; i >= 0; i--) {
      const t = i / 4;
      glaze(K, i % 2 ? P.ivory : 0xfff8ec);
      feather(K, s * r * 0.9, r * (0.35 - t * 0.6), A(0.45 - t * 0.8), r * (2.1 - t * 0.9), r * 0.5, d * 1.2, d * (1.7 + (1 - t) * 0.3), s * 0.1);
    }
    gold(K);
    const wk = grand ? [1.22, 0.98] : [1, 1];
    K.tube(curve([[0.9, 0.4, 1.9], [1.8, 1.25, 1.9], [2.9, 1.9, 1.6], [3.5, 2.35, 1.2]].map(([a, b, e]) => [s * r * a * wk[0], r * b * wk[1], d * e]), 10), (t) => r * (0.16 - t * 0.12), 6, { cap: true });
  }
  // medallion
  gold(K); c.disc(K, 0, 0, -d * 0.5, r * 1.32, d * 2.4, seg(36, 20), d * 0.4);
  glaze(K, P.indigoDeep); c.disc(K, 0, 0, d * 1.6, r * 1.16, d * 0.6, seg(36, 20), d * 0.1);
  if (grand) BADGE_LIST.forEach((b, i) => {
    const a = HP + ((i + 0.5) / 8) * TAU;
    K.mat(b.col, 'plain', CFX.lamp); K.ball(Math.cos(a) * r * 1.24, Math.sin(a) * r * 1.24, d * 2.1, r * 0.09, r * 0.09, r * 0.07, 8, 5);
  });
  const br = r * 0.95, z = d * 2.1;
  K.mat(0x262838, 'plain', FX.gloss); c.disc(K, 0, 0, z, br * 1.04, d * 0.6, seg(32, 18), 0);
  const half = (sg) => Array.from({ length: 17 }, (_, i) => { const a = (i / 16) * Math.PI; return [Math.cos(a) * br, sg * (Math.sin(a) * br * 0.92 + br * 0.08)]; });
  K.mat(o.top ?? P.red, 'plain', FX.gloss); K.extrude(half(1), z + d * 0.4, z + d * 1.3, { b: d * 0.3, back: false });
  K.mat(0xfbf6ee, 'plain', FX.gloss); K.extrude(half(-1), z + d * 0.4, z + d * 1.3, { b: d * 0.3, back: false });
  K.mat(0x262838, 'plain', FX.gloss); c.disc(K, 0, 0, z + d * 0.8, br * 0.36, d * 0.9, 20, 0);
  K.mat(0xfff4e0, 'plain', CFX.lamp); c.disc(K, 0, 0, z + d * 1.6, br * 0.23, d * 0.4, 16, d * 0.1);
  if (grand) {
    // crown
    gold(K);
    const cy = r * 1.25;
    K.extrude([[-0.7, 0], [0.7, 0], [0.9, 0.85], [0.45, 0.45], [0.35, 1.0], [0.15, 0.55], [0, 1.25], [-0.15, 0.55], [-0.35, 1.0], [-0.45, 0.45], [-0.9, 0.85]].map(([a, b]) => [a * r, cy + b * r]), d * 0.6, d * 1.8, { b: d * 0.2 });
    for (const [a, b] of [[-0.9, 0.85], [-0.35, 1.0], [0, 1.25], [0.35, 1.0], [0.9, 0.85]]) K.ball(a * r, cy + b * r, d * 1.2, r * 0.1, r * 0.1, r * 0.1, 8, 5);
    K.mat(P.violet, 'plain', CFX.pulse); K.ball(0, cy + r * 0.28, d * 1.9, r * 0.13, r * 0.16, r * 0.08, 8, 6);
    // laurel below
    for (const s of [-1, 1]) for (let i = 0; i < 6; i++) {
      const a = -HP + s * (0.15 + i * 0.2), q = r * 1.55;
      gold(K, i % 2 ? P.goldDeep : P.gold);
      feather(K, Math.cos(a) * q, Math.sin(a) * q, a + s * 1.25, r * 0.55, r * 0.26, d * 0.8, d * 1.4);
    }
  }
}

// ---------------------------------------------------------------- cloth
const clothV = (W, x, y, z, amp, along) => { W.sway = amp; W.fx = along; return W.v(x, y, z, 0, 0, 1, x, y); };

/** Heraldic banner hanging from (x,y,z) in C.K's frame. */
export function banner(C, x, y, z, w, h, col = P.indigo, o = {}) {
  const { K, F2: W } = C, trim = o.trim ?? P.gold, amp = o.amp ?? 0.12, rr = Math.max(0.04, w * 0.035);
  gold(K); K.rod([x - w / 2 - rr * 4, y, z], [x + w / 2 + rr * 4, y, z], rr, rr, 6, { bottom: true });
  for (const s of [-1, 1]) {
    K.ball(x + s * (w / 2 + rr * 4.5), y, z, rr * 1.8, rr * 1.8, rr * 1.8, 6, 4);
    if (o.reach) K.rod([x + s * w * 0.35, y, z - o.reach], [x + s * w * 0.35, y, z], rr * 0.8, rr * 0.8, 4);
  }
  c.sync(K, W, () => {
    W.mat(col, 'cloth'); W.phase = W.R();
    const tail = o.tail ?? w * 0.45, sides = o.two === false ? [1] : [1, -1], e0 = Math.max(0.02, w * 0.015);
    const A = (v) => amp * v * v, L = (v) => v * h * 0.5;
    const at = (u, v, e = 0) => [x + (u - 0.5) * w, y - v * h + (o.point ? Math.abs(u - 0.5) * 2 : 1 - Math.abs(u - 0.5) * 2) * tail * v * v * v, z + e];
    c.clothGrid(W, 6, 8, (u, v) => at(u, v), (u, v) => A(v), (u, v) => L(v));
    W.col(trim);
    for (const sd of sides) {
      const e = sd * e0;
      for (const [a, b] of [[0.07, 0.15], [0.85, 0.93]]) c.clothGrid(W, 1, 8, (u, v) => at(a + (b - a) * u, v, e), (u, v) => A(v), (u, v) => L(v));
      c.clothGrid(W, 6, 1, (u, v) => at(u, 0.05 + (v * w * 0.07) / h, e), (u, v) => A(0.05 + v * 0.02), (u, v) => L(0.05));
      c.clothGrid(W, 6, 1, (u, v) => at(u, 0.93 + v * 0.05, e * 1.2), (u, v) => A(0.93 + v * 0.05), (u, v) => L(0.93 + v * 0.05));
      // device
      const cv = o.at ?? Math.min(0.45, (w * 0.9) / h + 0.12), mr = w * 0.27, cy = y - cv * h;
      const V = (a, b, k) => { const v = cv - (b * mr) / h; return clothV(W, x + a * mr, cy + b * mr, z + e * k, A(v), L(v)); };
      const ring = (r0, r1, k, n = 20) => { const b0 = W.n; for (let i = 0; i <= n; i++) { const a = (i / n) * TAU; V(Math.cos(a) * r0, Math.sin(a) * r0, k); V(Math.cos(a) * r1, Math.sin(a) * r1, k); if (i) W.quad(b0 + i * 2 - 2, b0 + i * 2 - 1, b0 + i * 2 + 1, b0 + i * 2); } };
      const fan = (pts, k) => { const m = V(0, 0, k), ids = pts.map(([a, b]) => V(a, b, k)); for (let i = 0; i < ids.length; i++) W.otri(m, ids[i], ids[(i + 1) % ids.length]); };
      W.col(trim); ring(0.95, 1.15, 1.3);
      W.col(o.markCol ?? trim); fan(o.mark || starPts(0.8, 8, 0.45), 1.5);
      W.col(trim);
    }
    W.sway = 0;
  });
}

/** Flag streaming from (x,y,z). */
export function flag(C, x, y, z, w, h, cols, o = {}) {
  const W = C.F2, p = C.K.world(x, y, z);
  W.M.identity(); W.NM.identity();
  W.push(p.x, p.y, p.z, o.ry ?? -0.5);
  W.mat(cols[0], 'cloth'); W.phase = W.R();
  const amp = o.amp ?? w * 0.11, fr = o.fr || cols.map(() => 1 / cols.length);
  let v0 = 0;
  cols.forEach((col, k) => {
    const v1 = v0 + fr[k], a = v0; v0 = v1;
    W.col(col);
    c.clothGrid(W, 12, 2, (u, v) => {
      const t = a + (v1 - a) * v, s = o.pennant ? 1 - u * 0.9 : 1, notch = o.swallow ? (1 - Math.abs(t * 2 - 1)) * 0.22 * u * u * u : 0;
      return [(u - notch) * w, -h / 2 + (0.5 - t) * h * s - u * u * h * 0.15, 0, 1 - t * 0.08];
    }, (u) => amp * Math.pow(u, 0.9), (u) => u * w * Math.min(1, 2.5 / w));
  });
  W.pop();
}

export function flagPole(C, x, y, z, h, w, fh, cols, o = {}) {
  const { K } = C, r = o.r ?? 0.08;
  K.mat(o.pole ?? P.ivory, 'plain', CFX.enamel); K.cyl(x, y - 0.2, z, r, r * 0.7, h + 0.2, 8);
  gold(K); K.ball(x, y + h + r * 1.5, z, r * 2, r * 2, r * 2, 8, 6);
  flag(C, x, y + h - 0.1, z, w, fh, cols, o);
}

/** Standing standard: a pole on a plinth carrying a hanging banner. */
export function standard(C, h = 6.5, col = P.indigo, o = {}) {
  const { K } = C, w = o.w ?? 1.3;
  stone(K, P.stone); K.box(0, 0.2, 0, 0.9, 1.0, 0.9, { b: 0.06, ao: 0.25 });
  stone(K); K.box(0, 0.78, 0, 1.05, 0.16, 1.05, { b: 0.04 });
  K.mat(P.iron, 'plain', FX.gloss); K.lathe(0, 0.85, 0, [[0.2, 0], [0.12, 0.3], [0.09, 0.5], [0.07, h - 0.85]], 8);
  finial(K, 0, h - 0.05, 0, 1.0);
  banner(C, 0, h - 0.5, 0.16, w, o.len ?? h * 0.5, col, { amp: 0.22, reach: 0.16, ...o });
}

// ---------------------------------------------------------------- badges
const dropPts = (n = 20) => Array.from({ length: n }, (_, i) => { const a = (i / n) * TAU; const t = Math.sin(a); return [Math.cos(a) * 0.72 * (1 - Math.max(0, t) * 0.75) * (t > 0 ? 1 - t * 0.3 : 1), t > 0 ? t * 1.15 - 0.1 : t * 0.8 - 0.1]; });
const heartPts = (n = 24) => Array.from({ length: n }, (_, i) => { const a = (i / n) * TAU; const x = 16 * Math.sin(a) ** 3, y = 13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a); return [x / 17, y / 17 + 0.1]; });
const flamePts = () => [[0, -1], [0.5, -0.85], [0.8, -0.4], [0.78, 0.1], [0.6, 0.55], [0.4, 0.25], [0.3, 0.7], [0.05, 1.15], [-0.2, 0.7], [-0.3, 0.4], [-0.5, 0.7], [-0.75, 0.15], [-0.8, -0.4], [-0.5, -0.85]];
const leafPts = (n = 16) => Array.from({ length: n }, (_, i) => { const a = (i / n) * TAU, t = Math.cos(a); return [Math.sin(a) * 0.55 * (0.75 + 0.25 * -t) * (1 - Math.max(0, t) * 0.4), t * 1.05]; });

/** Silhouette of a badge in unit space, for cloth. */
export function badgeMark(id) {
  return ({ boulder: c.polyPts(1, 8, Math.PI / 8), cascade: dropPts(), thunder: starPts(1.1, 8, 0.6), rainbow: starPts(1.05, 8, 0.75), soul: heartPts(), marsh: c.polyPts(0.95, 20), volcano: flamePts(), earth: leafPts() })[id] || starPts(1, 5);
}

/** A sculpted badge of radius r in the XY plane, visible from both sides. */
export function badge(K, id, r, col) {
  const d = r * 0.28, S = (pts, k = 1) => pts.map(([a, b]) => [a * r * k, b * r * k]);
  const body = (pts, colr, k = 1, dd = d, fx = FX.gloss) => { K.mat(colr, 'plain', fx); K.extrude(S(pts, k), -dd, dd, { b: dd * 0.45 }); };
  const both = (fn) => { for (const s of [0, Math.PI]) { K.push(0, 0, 0, s); fn(); K.pop(); } };
  switch (id) {
    case 'boulder':
      c.gem(K, c.polyPts(r, 8, Math.PI / 8), d * 1.2, mul(col, 0.8));
      c.gem(K, c.polyPts(r * 0.62, 8, Math.PI / 8), d * 1.7, mix(col, 0xffffff, 0.3));
      break;
    case 'cascade':
      c.gem(K, S(dropPts()), d * 1.3, col);
      both(() => { K.mat(0xd8f0ff, 'plain', CFX.lamp); K.ball(-r * 0.25, -r * 0.2, d * 1.3, r * 0.1, r * 0.2, r * 0.05, 8, 5); });
      break;
    case 'thunder':
      body(starPts(1.15, 8, 0.62), col);
      both(() => { K.mat(0xe8503a, 'plain', FX.gloss); K.extrude(c.polyPts(r * 0.42, 8, Math.PI / 8), d * 0.8, d * 1.5, { b: d * 0.3, back: false }); });
      break;
    case 'rainbow': {
      const cols = [0xf05050, 0xf59a30, 0xf5d840, 0x6fcf6a, 0x40c0c0, 0x4a80f0, 0x9060e0, 0xe060b0];
      cols.forEach((cc, i) => {
        const a = (i / 8) * TAU, pts = Array.from({ length: 10 }, (_, k) => { const q = (k / 10) * TAU, u = 0.58 + Math.cos(q) * 0.45, v = Math.sin(q) * 0.24; return [Math.cos(a) * u - Math.sin(a) * v, Math.sin(a) * u + Math.cos(a) * v]; });
        body(pts, cc, 1, d * 0.8);
      });
      K.mat(0xfff4e0, 'plain', FX.gloss); K.ball(0, 0, 0, r * 0.36, r * 0.36, d * 1.6, 12, 8);
      break;
    }
    case 'soul':
      body(heartPts(), col, 1.05);
      body(heartPts(), mix(col, 0xffffff, 0.4), 0.6, d * 1.4);
      break;
    case 'marsh':
      body(c.polyPts(1, 28), col);
      both(() => { gold(K, P.goldDeep); K.torus(0, 0, d, r * 0.62, r * 0.07, 24, 5); K.torus(0, 0, d, r * 0.3, r * 0.06, 16, 5); });
      break;
    case 'volcano':
      body(flamePts(), col);
      body(flamePts().map(([a, b]) => [a, b - 0.35]), 0xffb040, 0.55, d * 1.4);
      break;
    case 'earth':
      K.push(0, 0, 0, 0, 0, -0.5);
      body(leafPts(), col);
      both(() => { K.mat(0xd8f0a0, 'plain', FX.gloss); K.box(0, -r * 0.1, d, r * 0.08, r * 1.7, d * 0.4, { b: 0 }); for (const s of [-1, 1]) for (const y of [-0.3, 0.15]) K.beam([0, y * r, d], [s * r * 0.3, (y + 0.3) * r, d], r * 0.06, d * 0.4, { up: [0, 0, 1], b: 0 }); });
      K.pop();
      break;
    default: body(starPts(1, 5), col);
  }
}

// ---------------------------------------------------------------- rails
/** Balustrade along world points [[x,z]]. */
export function balustrade(K, pts, ground, o = {}) {
  const h = o.h ?? 0.95, every = o.every ?? 5;
  const L = [0]; for (let i = 1; i < pts.length; i++) L.push(L[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const len = L[L.length - 1]; if (len < 1) return;
  const at = (s) => { let i = 0; while (i < L.length - 2 && L[i + 1] < s) i++; const k = clamp((s - L[i]) / (L[i + 1] - L[i] || 1), 0, 1), a = pts[i], b = pts[i + 1]; return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, Math.atan2(b[0] - a[0], b[1] - a[1])]; };
  const prof = (w, t, dn = 0) => [[-w / 2, -t / 2 - dn, 0.8], [w / 2, -t / 2 - dn, 0.8], [w / 2, t / 2 - 0.04], [w / 2 - 0.04, t / 2], [-w / 2 + 0.04, t / 2], [-w / 2, t / 2 - 0.04]];
  const path = (dy) => pts.map(([x, z]) => [x, ground(x, z) + dy, z]);
  stone(K, P.cream); K.sweep(path(0.1), prof(0.42, 0.22, o.skirt ?? 0.6));
  stone(K); K.sweep(path(h), prof(0.38, 0.16));
  glaze(K); K.sweep(path(h - 0.11), [[-0.15, -0.04], [0.15, -0.04], [0.15, 0.04], [-0.15, 0.04]], { cap: false });
  const bays = Math.max(1, Math.round(len / every)), gap = QK < 0.6 ? 0.75 : 0.5;
  for (let b = 0; b <= bays; b++) {
    const [x, z, ry] = at((len * b) / bays), y = ground(x, z);
    K.push(x, y, z, ry);
    stone(K, P.ivory2); K.box(0, h / 2 - 0.2, 0, 0.52, h + 0.6, 0.52, { b: 0.04, ao: 0.2, skip: 'y' });
    stone(K); K.box(0, h + 0.16, 0, 0.66, 0.14, 0.66, { b: 0.04 });
    if (o.post) o.post(K, b, bays, h + 0.23);
    else if (b % 2 === 0) { gold(K); K.lathe(0, h + 0.23, 0, [[0.16, 0], [0.08, 0.1], [0.17, 0.25], [0.12, 0.38], [0, 0.44]], 8); }
    K.pop();
    if (b === bays) break;
    const m = Math.max(2, Math.round(len / bays / gap)), hh = h - 0.34;
    K.mat(P.ivory, 'plain');
    for (let i = 1; i < m; i++) {
      const [px, pz] = at((len * (b + i / m)) / bays);
      K.lathe(px, ground(px, pz) + 0.2, pz, [[0.09, 0, 0.8], [0.12, hh * 0.3], [0.06, hh * 0.72, 0.9], [0.1, hh]], QK < 0.6 ? 5 : 6, { crease: -1 });
    }
  }
}

/** Traces closed contours of a signed distance field. */
export function contours(f, box, step = 1, iso = 0) {
  const [x0, z0, x1, z1] = box, nx = Math.ceil((x1 - x0) / step), nz = Math.ceil((z1 - z0) / step);
  const G = new Float32Array((nx + 1) * (nz + 1));
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) G[j * (nx + 1) + i] = f(x0 + i * step, z0 + j * step) - iso;
  const g = (i, j) => G[j * (nx + 1) + i];
  const pts = new Map(), next = new Map();
  const edgePt = (i, j, dir) => {
    const key = (j * (nx + 1) + i) * 2 + dir;
    if (!pts.has(key)) {
      const a = g(i, j), b = dir ? g(i, j + 1) : g(i + 1, j), t = a / (a - b);
      pts.set(key, [x0 + (i + (dir ? 0 : t)) * step, z0 + (j + (dir ? t : 0)) * step]);
    }
    return key;
  };
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const v = [g(i, j), g(i + 1, j), g(i + 1, j + 1), g(i, j + 1)];
    const E = [[i, j, 0], [i + 1, j, 1], [i, j + 1, 0], [i, j, 1]];
    const ins = [], outs = [];
    for (let k = 0; k < 4; k++) { const a = v[k] < 0, b = v[(k + 1) % 4] < 0; if (a !== b) (a ? outs : ins).push(edgePt(...E[k])); }
    for (let k = 0; k < outs.length; k++) next.set(outs[k], ins[k]);
  }
  const loops = [];
  while (next.size) {
    const start = next.keys().next().value, loop = []; let k = start;
    while (next.has(k)) { loop.push(pts.get(k)); const n = next.get(k); next.delete(k); k = n; }
    if (loop.length > 8) loops.push(loop);
  }
  return loops;
}

/** Resample a polyline evenly. */
export function resample(pts, step, closed = false) {
  const P2 = closed ? [...pts, pts[0]] : pts, L = [0];
  for (let i = 1; i < P2.length; i++) L.push(L[i - 1] + Math.hypot(P2[i][0] - P2[i - 1][0], P2[i][1] - P2[i - 1][1]));
  const len = L[L.length - 1], n = Math.max(1, Math.round(len / step)), out = [];
  for (let k = 0, i = 0; k <= (closed ? n - 1 : n); k++) {
    const s = (len * k) / n; while (i < L.length - 2 && L[i + 1] < s) i++;
    const t = (s - L[i]) / (L[i + 1] - L[i] || 1); out.push([P2[i][0] + (P2[i + 1][0] - P2[i][0]) * t, P2[i][1] + (P2[i + 1][1] - P2[i][1]) * t]);
  }
  return out;
}
