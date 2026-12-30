import { BADGES } from '../../../../../data.js';
import { FX, CFX, mul, mix, rgb, disc, polyPts, gold, L, HP, TAU, seg } from './kit.js';

// The eight Kanto badges as faceted reliefs. Outlines fit a unit circle, y up.

const rot = (pts, a) => pts.map(([x, y]) => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)]);
const scale = (pts, k, ox = 0, oy = 0) => pts.map(([x, y]) => [x * k + ox, y * k + oy]);
const mirror = (half) => [...half, ...half.slice(1, -1).reverse().map(([x, y]) => [-x, y])];
const star = (n, r0, r1, a0 = HP) => Array.from({ length: n * 2 }, (_, i) => { const a = a0 + (i / (n * 2)) * TAU, r = i % 2 ? r0 : r1; return [Math.cos(a) * r, Math.sin(a) * r]; });

const drop = Array.from({ length: 20 }, (_, i) => {
  const t = (i / 20) * TAU;
  return [Math.sin(t) * Math.pow(Math.sin(t / 2), 1.1), Math.cos(t)];
});
const heart = Array.from({ length: 24 }, (_, i) => {
  const t = (i / 24) * TAU;
  return [(16 * Math.sin(t) ** 3) / 17, (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) / 17 + 0.12];
});
const flame = [[0.08, 1.05], [0.42, 0.62], [0.5, 0.42], [0.72, 0.62], [0.84, 0.1], [0.74, -0.45], [0.4, -0.85], [0, -0.98], [-0.42, -0.85], [-0.74, -0.45], [-0.84, 0.05], [-0.66, 0.5], [-0.46, 0.3], [-0.3, 0.68]];
const leafHalf = [[0, 1.05], [0.3, 0.72], [0.55, 0.35], [0.64, -0.05], [0.56, -0.45], [0.34, -0.75], [0, -0.92]];
const petal = [[0, 0.25], [0.2, 0.55], [0.2, 0.82], [0, 1.02], [-0.2, 0.82], [-0.2, 0.55]];
const RAINBOW = [0x6fcf6a, 0x3fc8c0, 0x4a90f0, 0x9a6ae8, 0xe86aa8, 0xf05a4a, 0xf5a030, 0xf0d840];

const SHAPES = {
  boulder: polyPts(1, 8, Math.PI / 8),
  cascade: drop,
  thunder: star(8, 0.62, 1.05),
  rainbow: star(8, 0.7, 1.02),
  soul: heart,
  marsh: polyPts(1, 20),
  volcano: flame,
  earth: rot(mirror(leafHalf), -0.5),
};

export const badgeInfo = (id) => { const b = BADGES.find((q) => q[0] === id) || [id, 'Badge', '#e8c060']; return { id, name: b[1], short: b[1].replace(/ Badge$/, ''), col: b[2] }; };
export const badgeShape = (id) => SHAPES[id] || polyPts(1, 8);
/** Linear glow colour for a badge. */
export const badgeGlow = (id, k = 0.3) => rgb(badgeInfo(id).col).map((v) => v * k);

/** One-sided faceted cut stone. */
function cut(K, pts, z, d, col, fx = FX.gloss, inset = 0.62, c = [0, 0]) {
  K.mat(col, 'plain', fx);
  const n = pts.length, base = rgb(col);
  const I = ([x, y]) => [c[0] + (x - c[0]) * inset, c[1] + (y - c[1]) * inset, z + d];
  for (let i = 0; i < n; i++) {
    const a = pts[i], b = pts[(i + 1) % n], mx = (a[0] + b[0]) / 2 - c[0], my = (a[1] + b[1]) / 2 - c[1], l = Math.hypot(mx, my) || 1;
    const lit = (-mx * 0.5 + my * 0.85) / l;
    K.c = lit > 0 ? mix(base, 0xffffff, lit * 0.3) : mul(base, 1 + lit * 0.45);
    K.face([[a[0], a[1], z], [b[0], b[1], z], I(b), I(a)], [(mx / l) * 0.7, (my / l) * 0.7, 0.7]);
  }
  K.c = mix(base, 0xffffff, 0.12);
  const m = K.v(c[0], c[1], z + d * 1.15, 0, 0, 1, 0, 0, 1.08), ids = pts.map((p) => { const q = I(p); return K.v(q[0], q[1], q[2], (p[0] - c[0]) * 0.3, (p[1] - c[1]) * 0.3, 1, 0, 0, 0.95 + (p[1] - c[1]) * 0.1); });
  for (let i = 0; i < n; i++) K.otri(m, ids[i], ids[(i + 1) % n]);
}
const flat = (K, pts, z0, z1, col, fx = FX.gloss) => { K.mat(col, 'plain', fx); K.extrude(pts, z0, z1, { b: Math.min(0.03, (z1 - z0) * 0.3), back: false, smooth: 0.6 }); };

/** A badge of radius r centred at (x, y, z), facing +Z. */
export function badge(K, id, x, y, z, r, o = {}) {
  const col = badgeInfo(id).col, fx = o.fx ?? FX.gloss, d = 0.22;
  const light = mix(col, 0xffffff, 0.45), deep = mul(col, 0.55);
  K.push(x, y, z, 0, 0, 0, r);
  const S = badgeShape(id);
  // dark setting and gilded rim
  if (id !== 'rainbow') {
    flat(K, scale(S, 1.16), 0, 0.1, o.rim ?? L.gold);
    flat(K, scale(S, 1.05), 0.08, 0.14, 0x2a2c40, 0);
  }
  const z0 = 0.13;
  switch (id) {
    case 'boulder':
      cut(K, S, z0, d * 1.3, mix(col, 0xb8c0d4, 0.5), fx, 0.58);
      break;
    case 'cascade':
      cut(K, S, z0, d, col, fx, 0.62, [0, -0.25]);
      cut(K, scale(S, 0.5, 0, -0.18), z0 + d, d * 0.5, light, fx, 0.6, [0, -0.3]);
      break;
    case 'thunder':
      cut(K, S, z0, d, col, fx, 0.7);
      flat(K, polyPts(0.56, 8, Math.PI / 8), z0 + d * 0.8, z0 + d + 0.04, deep);
      cut(K, polyPts(0.46, 8, Math.PI / 8), z0 + d + 0.03, d * 0.6, 0xffd860, fx);
      break;
    case 'rainbow':
      flat(K, star(8, 0.8, 1.16), 0, 0.1, o.rim ?? L.gold);
      flat(K, polyPts(0.95, 16), 0.08, 0.13, 0x2a2c40, 0);
      RAINBOW.forEach((c, i) => { const a = (i / 8) * TAU; cut(K, rot(petal, a), z0, d * 0.8, c, fx, 0.55, rot([[0, 0.66]], a)[0]); });
      cut(K, polyPts(0.4, 8, Math.PI / 8), z0 + 0.05, d, col, fx);
      cut(K, polyPts(0.2, 8), z0 + d + 0.04, d * 0.4, 0xfff4c0, fx);
      break;
    case 'soul':
      cut(K, S, z0, d, col, fx, 0.62, [0, 0.05]);
      cut(K, scale(S, 0.48, 0, 0.05), z0 + d, d * 0.5, light, fx, 0.6, [0, 0.05]);
      break;
    case 'marsh':
      cut(K, S, z0, d * 0.8, col, fx, 0.8);
      flat(K, polyPts(0.74, 20), z0 + d * 0.8, z0 + d + 0.02, deep);
      cut(K, polyPts(0.64, 20), z0 + d, d * 0.5, col, fx, 0.75);
      flat(K, polyPts(0.42, 16), z0 + d * 1.5, z0 + d * 1.6, deep);
      cut(K, polyPts(0.34, 16), z0 + d * 1.55, d * 0.5, light, fx);
      break;
    case 'volcano':
      cut(K, S, z0, d, col, fx, 0.62, [0, -0.2]);
      cut(K, scale(S, 0.55, 0, -0.3), z0 + d, d * 0.5, 0xffa040, fx, 0.6, [0, -0.4]);
      cut(K, scale(S, 0.26, 0, -0.5), z0 + d * 1.5, d * 0.3, 0xffe080, fx, 0.6, [0, -0.55]);
      break;
    case 'earth': {
      K.push(0, 0, 0, 0, 0, -0.5);
      const P = mirror(leafHalf);
      cut(K, P, z0, d, col, fx, 0.6);
      K.mat(light, 'plain', fx);
      K.box(0, -0.1, z0 + d + 0.03, 0.08, 1.9, 0.06, { b: 0.02 });
      for (const s of [-1, 1]) for (const v of [-0.4, -0.05, 0.3]) K.rbox(s * 0.2, v + 0.12, z0 + d + 0.02, 0.46 - Math.max(0, v) * 0.4, 0.06, 0.05, 0, 0, s * 0.7, { b: 0.01 });
      K.pop();
      break;
    }
    default: cut(K, S, z0, d, col, fx);
  }
  K.pop();
}

/** Badge set in a round medallion on a wall. */
export function medallion(K, id, x, y, z, r, o = {}) {
  const n = seg(28, 16), col = badgeInfo(id).col;
  K.mat(o.stone ?? L.pale, 'stone'); disc(K, x, y, z, r * 1.5, r * 0.25, n, r * 0.08);
  gold(K); disc(K, x, y, z + r * 0.2, r * 1.34, r * 0.14, n, r * 0.04);
  K.mat(o.field ?? mix(L.roofD, col, 0.12), 'plain', CFX.enamel); disc(K, x, y, z + r * 0.3, r * 1.2, r * 0.08, n, 0);
  badge(K, id, x, y, z + r * 0.37, r * 0.92, o);
  return z + r * 0.37;
}
