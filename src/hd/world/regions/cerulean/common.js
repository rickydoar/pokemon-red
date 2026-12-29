import * as THREE from 'three';
import { rng, clamp, lerp } from '../../../../core.js';
import { QUALITY } from '../../../shared.js';
import { FX, mul, mix, curve, sag, chamferRect } from '../../../town/kit.js';
import { bush, tuft, flower, lantern } from '../../../town/parts.js';
import { bench } from '../../../town/props.js';
import { Water } from './water.js';

export const QK = clamp(QUALITY.k, 0.5, 1.3);
export const seg = (n, min = 4) => Math.max(min, Math.round(n * Math.min(1.2, 0.4 + 0.6 * QK)));
export const TAU = Math.PI * 2, HP = Math.PI / 2;

export const C = {
  marble: 0xf4ecdc, marble2: 0xe6dccb, stone: 0xd8ccb8, stone2: 0xc9bfb2, stoneDark: 0xa89e98,
  blue: 0x2a78c8, blueDeep: 0x1f4f9a, sky: 0x5ab4e8, aqua: 0x3fb8c0, navy: 0x2c3e66,
  gold: 0xe8b44c, pink: 0xf08aa8, rose: 0xd8607e, white: 0xfff8ee, wood: 0xb07a4c, woodDark: 0x7c5036, deck: 0xc8945e,
  glow: 0xffc070, crystal: 0x6ac8ff,
};
export const BLOOM = [[0xff8ab0, 0xffc0d4, 0xfff4f0], [0x6aa8ff, 0xa8ccff, 0xfff8e8], [0xb48cff, 0xff9ad0, 0xfff4f0], [0xfff4e8, 0xffd860, 0xff9ab8]];

// Fixed NPC, pickup and sign spots in this region (tools/dev/spots.md).
const SPOTS = [[226, -215], [292, -234], [284, -214], [304, -210], [300, -198], [292, -246], [250, -226], [270, -203]];

export const face = (x, z, tx, tz) => Math.atan2(tx - x, tz - z);

/** Resample a smooth curve through [x,z] points. Normal (nx,nz) = (-tz, tx). */
export function spline(pts, step = 1, closed = false) {
  const cv = new THREE.CatmullRomCurve3(pts.map(([x, z]) => new THREE.Vector3(x, 0, z)), closed, 'centripetal');
  const L = cv.getLength(), n = Math.max(2, Math.round(L / step)), P = cv.getSpacedPoints(n), out = [];
  for (let i = 0; i <= n; i++) {
    const a = P[Math.max(0, i - 1)], b = P[Math.min(n, i + 1)]; let tx = b.x - a.x, tz = b.z - a.z; const l = Math.hypot(tx, tz) || 1; tx /= l; tz /= l;
    out.push({ x: P[i].x, z: P[i].z, tx, tz, nx: -tz, nz: tx, s: (L * i) / n, t: i / n });
  }
  out.len = L;
  out.at = (s) => {
    const f = clamp(s / L, 0, 1) * n, i = Math.min(n - 1, Math.floor(f)), k = f - i, a = out[i], b = out[i + 1];
    let tx = lerp(a.tx, b.tx, k), tz = lerp(a.tz, b.tz, k); const l = Math.hypot(tx, tz) || 1; tx /= l; tz /= l;
    return { x: lerp(a.x, b.x, k), z: lerp(a.z, b.z, k), tx, tz, nx: -tz, nz: tx, s: f * (L / n), t: f / n, y: lerp(a.y || 0, b.y || 0, k), w: lerp(a.w || 0, b.w || 0, k) };
  };
  return out;
}

export function makeCtx(ctx) {
  const { G, F, area, site } = ctx;
  const root = new THREE.Group(); root.name = 'cerulean-fx';
  const X = {
    ...ctx, root, water: new Water(), R: rng(4242), anims: [], cull: [], decks: [], skipped: [], trees: [],
    h: (x, z) => F.height(x, z),
    clear: (x, z, m = 1) => G.clear(x, z, m) && !SPOTS.some(([a, b]) => Math.hypot(a - x, b - z) < m + 2.5),
    /** clear and unoccupied */
    ok: (x, z, m = 1) => X.clear(x, z, m) && ctx.free(x, z, m),
    /** nearest acceptable spot around (x,z) */
    find(x, z, m, reach = 3, test = X.ok) {
      if (test(x, z, m)) return [x, z];
      for (let d = 0.5; d <= reach; d += 0.5) for (let i = 0; i < 12; i++) { const a = i * 0.5236, px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d; if (test(px, pz, m)) return [px, pz]; }
      X.skipped.push([+x.toFixed(1), +z.toFixed(1), m]); return null;
    },
    chunk: (fn, far = 260) => site.chunk(0, 0, 0, 0, fn, far),
    /** Place a solid prop in a world-space chunk. */
    prop(Cc, x, z, ry, m, r, fn, { reach = 2.5, tall = 0, space = m } = {}) {
      const p = X.find(x, z, m, reach); if (!p) return null;
      const [px, pz] = p, y = F.height(px, pz), a = typeof ry === 'function' ? ry(px, pz) : ry;
      Cc.K.push(px, y, pz, a); Cc.W.push(px, y, pz, a); fn(Cc.K, Cc, px, pz, y); Cc.K.pop(); Cc.W.pop();
      if (r) area.circ(px, pz, r, tall);
      ctx.take(px, pz, Math.max(space, 0.5));
      if (m > 0.4) Cc.mow(px, pz, m * 0.7, m * 0.7, 0, 0.3);
      return p;
    },
    tree(kind, x, z, s = 1, { reach = 3, m = 1.2, space = 2.6 } = {}) {
      const p = X.find(x, z, m, reach, (a, b, q) => X.clear(a, b, q) && ctx.free(a, b, q) && G.buildingDist(a, b) > 3.2);
      if (!p) return null;
      ctx.add(kind, p[0], p[1], s, { solid: G.edgeDist(p[0], p[1]) < 2 ? 0.5 : 0, space });
      X.trees.push([kind, p[0], p[1], s]);
      return p;
    },
    obj(o, far = 0) { root.add(o); if (far) X.cull.push([o, far * (0.6 + 0.4 * QK)]); return o; },
    deck(d) { X.decks.push(d); },
  };
  return X;
}

// ---------------- shared ornaments ----------------

/** Teardrop emblem, the city's crest. */
export function drop(K, x, y, z, r, colr = C.crystal, fx = FX.gloss, flat = 1) {
  K.mat(colr, 'plain', fx);
  const pr = []; for (let i = 0; i <= 10; i++) { const t = i / 10, a = t * Math.PI; pr.push([r * Math.sin(a) * (1.25 - t * 0.75) * (i === 10 ? 0 : 1), r * (t * 2.8 - 1)]); }
  pr[0][0] = 0;
  K.push(x, y, z, 0, 0, 0, [1, 1, flat]); K.lathe(0, 0, 0, pr, 12, { crease: -1 }); K.pop();
}

export function finial(K, x, y, z, s = 1) {
  K.mat(C.gold, 'plain', FX.gloss);
  K.lathe(x, y, z, [[0.12, 0], [0.06, 0.1], [0.13, 0.22], [0.06, 0.34], [0.03, 0.5], [0, 0.75]].map(([a, b]) => [a * s, b * s]), 8);
}

/** Globe lamp. */
export function globe(K, x, y, z, r = 0.2) {
  K.mat(C.navy, 'plain', FX.gloss); K.lathe(x, y - r * 1.3, z, [[r * 0.3, 0], [r * 0.65, r * 0.5], [r * 0.5, r * 0.6]], 8);
  K.mat(C.glow, 'plain', FX.glow); K.ball(x, y, z, r, r * 1.05, r, 10, 7, { ao: 0 });
  K.mat(C.gold, 'plain', FX.gloss); K.lathe(x, y + r * 0.9, z, [[r * 0.45, 0], [r * 0.2, r * 0.3], [0, r * 0.7]], 6);
}

/** Cerulean street lamp: navy iron, gold collars, twin globes. */
export function lamp(K, { twin = true, flowers = null, h = 3.6 } = {}) {
  K.mat(C.marble2, 'stone'); K.lathe(0, -0.3, 0, [[0.34, 0, 0.8], [0.32, 0.55], [0.26, 0.62], [0, 0.62]], 8);
  K.mat(C.navy, 'plain', FX.gloss);
  K.lathe(0, 0.3, 0, [[0.2, 0], [0.16, 0.15], [0.13, 0.6], [0.08, 0.75], [0.065, h - 0.5], [0.1, h - 0.4], [0.05, h - 0.3]], 8);
  K.mat(C.gold, 'plain', FX.gloss);
  for (const y of [1.05, 2.2]) K.lathe(0, y, 0, [[0.08, 0], [0.12, 0.05], [0.08, 0.1]], 8);
  if (twin) {
    for (const s of [-1, 1]) {
      K.mat(C.navy, 'plain', FX.gloss);
      K.tube(curve([[0, h - 0.75, 0], [s * 0.3, h - 0.8, 0], [s * 0.55, h - 0.6, 0], [s * 0.58, h - 0.35, 0]], 6), 0.035, 5);
      globe(K, s * 0.58, h - 0.12, 0, 0.19);
    }
    finial(K, 0, h, 0, 0.8);
  } else globe(K, 0, h + 0.2, 0, 0.24);
  if (flowers) {
    K.mat(C.navy, 'plain', FX.gloss); K.lathe(0, 1.75, 0, [[0.08, 0], [0.3, 0.2], [0.34, 0.3], [0, 0.3]], 10);
    bush(K, 0, 2.1, 0, 0.34, { flowers, nf: 8, n: 2, sy: 0.6 });
  }
}

/** Hanging swallow-tailed banner in the XY plane, top at y=0. */
export function banner(W, w, h, colr = C.blue, trim = C.gold, emblem = C.white) {
  W.mat(colr, 'cloth', FX.cloth); W.phase = W.R();
  const amp = 0.22 * h;
  W.swayFn = (x, y) => Math.pow(clamp(-y / h, 0, 1), 1.3) * amp;
  const ph = W.phase * 6, zz = (u) => Math.sin(u * 8 + ph) * 0.02;
  const bot = (u) => h * (1 - 0.16 * (1 - Math.abs(u * 2 - 1)));
  const n = () => [0, 0.25, 1];
  W.grid(4, 8, (u, v) => [(u - 0.5) * w, -v * bot(u), zz(u), 1 - 0.1 * Math.sin(u * 8 + ph)], { su: w, sv: h, n });
  // trim and emblem on both faces
  for (const f of [-1, 1]) {
    const o = f * 0.012;
    W.col(trim);
    W.grid(4, 1, (u, v) => [(u - 0.5) * w, -h * (0.06 + v * 0.04), zz(u) + o], { n });
    W.grid(4, 1, (u, v) => [(u - 0.5) * w, -bot(u) + h * (0.1 - v * 0.04), zz(u) + o], { n });
    W.col(emblem);
    const cy = -h * 0.45, r = w * 0.24;
    const c = W.v(0, cy - r * 0.2, zz(0.5) + o * 1.3, 0, 0.25, 1), ids = [];
    for (let i = 0; i <= 12; i++) {
      const a = (i / 12) * TAU, sy = Math.cos(a), px = Math.sin(a) * r * (sy > 0 ? 1 - sy * 0.55 : 1), py = cy + (sy > 0 ? sy * r * 1.9 : sy * r);
      ids.push(W.v(px, py, zz(px / w + 0.5) + o * 1.3, 0, 0.25, 1));
    }
    for (let i = 0; i < 12; i++) W.otri(c, ids[i], ids[i + 1]);
  }
  W.swayFn = null;
}

export function bannerPole(K, Cc, colr = C.blue, h = 5.2) {
  K.mat(C.marble2, 'stone'); K.box(0, 0.15, 0, 0.6, 0.9, 0.6, { b: 0.06, ao: 0.2 });
  K.mat(C.marble, 'stone'); K.box(0, 0.64, 0, 0.7, 0.12, 0.7, { b: 0.03 });
  K.mat(C.navy, 'plain', FX.gloss); K.cyl(0, 0.7, 0, 0.08, 0.055, h - 0.7, 8);
  K.rod([-0.65, h - 0.35, 0.12], [0.65, h - 0.35, 0.12], 0.035, 0.035, 6, { bottom: true });
  K.box(0, h - 0.35, 0.06, 0.06, 0.06, 0.14, { b: 0 });
  K.mat(C.gold, 'plain', FX.gloss); for (const s of [-1, 1]) K.ball(s * 0.67, h - 0.35, 0.12, 0.06, 0.06, 0.06, 6, 4);
  finial(K, 0, h, 0, 1.1);
  Cc.W.push(0, h - 0.37, 0.14); banner(Cc.W, 1.05, 2.3, colr); Cc.W.pop();
}

export function pennants(Cc, A, B, dropY = 0.8, n = 12) {
  const { K, W } = Cc, cols = [C.blue, C.white, C.pink, C.sky, C.gold];
  K.mat(0xf0e6d0, 'rope'); K.tube(sag(A, B, dropY, 12), 0.018, 4);
  const ang = Math.atan2(-(B[2] - A[2]), B[0] - A[0]), len = Math.hypot(B[0] - A[0], B[2] - A[2]), w = Math.min(0.5, (len / n) * 0.75);
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n;
    W.push(lerp(A[0], B[0], t), lerp(A[1], B[1], t) - dropY * 4 * t * (1 - t), lerp(A[2], B[2], t), ang);
    W.mat(cols[i % 5], 'cloth', FX.cloth); W.phase = W.R(); W.swayFn = (x, y) => (-y / 0.6) * 0.2;
    W.grid(1, 2, (u, v) => [(u - 0.5) * w * (1 - v * 0.97), -v * w * 1.3, 0], { n: () => [0, 0.3, 1] });
    W.swayFn = null; W.pop();
  }
}

/** String of paper lanterns. */
export function lanternString(Cc, A, B, dropY = 0.8, n = 7) {
  const { K } = Cc, cols = [0xff9ab0, 0xffc070, 0xfff0d0];
  K.mat(0x6a5a50, 'rope'); K.tube(sag(A, B, dropY, 12), 0.018, 4);
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n, x = lerp(A[0], B[0], t), y = lerp(A[1], B[1], t) - dropY * 4 * t * (1 - t), z = lerp(A[2], B[2], t);
    K.phase = K.R(); K.sway = 0.05;
    K.mat(mul(cols[i % 3], 0.62), 'plain', FX.glow); K.ball(x, y - 0.3, z, 0.17, 0.21, 0.17, 8, 5, { ao: 0 });
    K.mat(C.navy); K.cyl(x, y - 0.12, z, 0.08, 0.08, 0.06, 6, { b: 0 }); K.cyl(x, y - 0.54, z, 0.07, 0.07, 0.05, 6, { b: 0, bottom: true });
    K.sway = 0;
  }
}

export function urn(K, x, y, z, s = 1, fl = BLOOM[0]) {
  K.mat(C.marble, 'stone');
  K.lathe(x, y, z, [[0.2, 0, 0.8], [0.2, 0.08], [0.1, 0.14], [0.12, 0.22], [0.34, 0.42], [0.4, 0.6], [0.36, 0.62], [0, 0.58, 0.6]].map(([a, b, k]) => [a * s, b * s, k ?? 1]), 10);
  bush(K, x, y + 0.75 * s, z, 0.42 * s, { flowers: fl, nf: 8, n: 3, fs: 0.1 * s });
}

export function planter(K, r = 1.2, fl = BLOOM[0]) {
  K.mat(C.stone, 'masonry'); K.lathe(0, -0.3, 0, [[r, 0, 0.8], [r, 0.7]], 16);
  K.mat(C.marble, 'stone'); K.lathe(0, 0.38, 0, [[r, 0], [r + 0.08, 0.03], [r + 0.08, 0.13], [r - 0.18, 0.15], [r - 0.2, 0.05]], 16);
  K.mat(0x6a4a38, 'soil'); K.lathe(0, 0.45, 0, [[r - 0.18, 0], [0, 0.05]], 12);
  for (let i = 0; i < 5; i++) { const a = i * 1.2566; bush(K, Math.cos(a) * r * 0.5, 0.65, Math.sin(a) * r * 0.5, r * 0.4, { n: 2, flowers: fl, nf: 5, fs: 0.11 }); }
  bush(K, 0, 0.9, 0, r * 0.5, { flowers: fl, nf: 8, fs: 0.12, n: 3 });
}

export function seat(K, X) {
  bench(K, 0xc89060);
}

/** Low clipped hedge along points. */
export function hedge(K, X, pts, fl = BLOOM[0]) {
  const S = spline(pts, 0.7);
  S.forEach((p, i) => {
    const y = X.h(p.x, p.z);
    K.mat(K.vary(mix(0x3f8a40, 0x6aa844, 0.3), 0.08), 'leaf', FX.leaf);
    tuft(K, p.x, y + 0.35, p.z, 0.6, 0.5, 0.6, Math.round(12 * QK));
    if (fl && i % 2 === 0) for (let k = 0; k < 3; k++) { const a = K.R() * TAU; flower(K, p.x + Math.cos(a) * 0.4, y + 0.7, p.z + Math.sin(a) * 0.4, 0.11, K.pick(fl), [Math.cos(a), 1, Math.sin(a)]); }
  });
  for (let i = 0; i < S.length - 1; i += 3) {
    const a = S[i], b = S[Math.min(S.length - 1, i + 3)], l = Math.hypot(b.x - a.x, b.z - a.z);
    X.area.rect((a.x + b.x) / 2, (a.z + b.z) / 2, l / 2 + 0.3, 0.4, Math.atan2(-(b.z - a.z), b.x - a.x));
    X.take(a.x, a.z, 0.9); X.take(b.x, b.z, 0.9);
  }
}

/** Stone balustrade along samples. */
export function balustrade(K, S, y, { h = 0.85, every = 4, lite = false } = {}) {
  const path = (dy) => S.map((p) => [p.x, (typeof y === 'function' ? y(p) : y) + dy, p.z]);
  K.mat(C.marble2, 'stone'); K.sweep(path(0.08), chamferRect(0.34, 0.18, 0.03));
  K.mat(C.marble, 'stone'); K.sweep(path(h), chamferRect(0.32, 0.13, 0.04));
  const L = S[S.length - 1].s - S[0].s, s0 = S[0].s;
  const at = (s) => { let i = 0; while (i < S.length - 2 && S[i + 1].s < s) i++; const a = S[i], b = S[i + 1], k = clamp((s - a.s) / (b.s - a.s || 1), 0, 1); return { x: lerp(a.x, b.x, k), z: lerp(a.z, b.z, k), tx: a.tx, tz: a.tz, s }; };
  const bays = Math.max(1, Math.round(L / every));
  for (let b = 0; b <= bays; b++) {
    const p = at(s0 + (L * b) / bays), y0 = typeof y === 'function' ? y(p) : y;
    K.push(p.x, y0, p.z, Math.atan2(p.tx, p.tz));
    K.mat(C.marble2, 'stone'); K.box(0, h / 2, 0, 0.42, h + 0.1, 0.42, { b: 0.04, ao: 0.15 });
    K.mat(C.marble, 'stone'); K.box(0, h + 0.1, 0, 0.52, 0.12, 0.52, { b: 0.03 });
    K.pop();
    if (b === bays) break;
    const m = Math.max(2, Math.round(L / bays / (lite ? 0.8 : 0.42)));
    K.mat(C.marble, 'plain');
    for (let i = 1; i < m; i++) {
      const q = at(s0 + (L * (b + i / m)) / bays), y1 = typeof y === 'function' ? y(q) : y, hh = h - 0.2;
      if (lite) K.cyl(q.x, y1 + 0.15, q.z, 0.07, 0.06, hh, 5, { top: false });
      else K.lathe(q.x, y1 + 0.15, q.z, [[0.08, 0, 0.8], [0.1, hh * 0.3], [0.05, hh * 0.7], [0.08, hh]], 6, { crease: -1 });
    }
  }
}

export { lantern, FX, mul, mix };
