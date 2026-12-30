import { M, set, metal, gloss, glow, seg, PI, TAU, W, curve, sag, mix, mul, Q } from './kit.js';
import { T, GREEN } from './flora.js';

// Topiary, ironwork and garden furniture for the Celadon conservatory.
export const C = {
  iron: 0xf2ead6, ironG: 0x4f8a72, ironD: 0x35685a, gold: 0xeab44e, stone: 0xe2d4b8, stoneD: 0xc4b294, brick: 0xc07a5c,
  terra: 0xd27a50, wood: 0xb07a4c, soil: 0x6a4a36, hedge: 0x3f7a3a, hedgeL: 0x5c9440, bark: 0x8a6a52, water: 0x4ab8c8, lamp: 0xffd890,
};
export const RAINBOW = [0xff5a5a, 0xff9a3a, 0xffd23a, 0x8ad04a, 0x3ac8b0, 0x4a9af0, 0x8a6ae8, 0xe86ac0];
export const BEDS = [
  [0xff6a8a, 0xffa0b8, 0xfff0f0], [0xffc83a, 0xff9a3a, 0xfff4d0], [0xa87af0, 0xd0a8ff, 0xfff0ff], [0xff5a4a, 0xff8a6a, 0xffd0a0],
  [0x6a9af8, 0xa8c8ff, 0xffffff], [0xf06ab8, 0xffb0d8, 0xffe070],
];

const fibd = (i, n) => { const y = 1 - (2 * (i + 0.5)) / n, r = Math.sqrt(Math.max(0, 1 - y * y)), a = i * 2.39996; return [Math.cos(a) * r, y, Math.sin(a) * r]; };
const hedge = (K, c = C.hedge) => set(K, c, M.hedge);

/** Clipped ball. */
export function ball(K, F, x, y, z, r, { c = C.hedge, sy = 1, flowers, nf = 0 } = {}) {
  hedge(K, c); K.ball(x, y, z, r, r * sy, r, seg(14, 10), seg(10, 7), { ao: 0.4, top: 0.1 });
  F.K = K; const n = Math.round(8 + r * r * 12);
  F.fuzz(n, (i, k) => { const [a, b, d] = fibd(i, k); return [x + a * r * 0.93, y + b * r * sy * 0.93, z + d * r * 0.93, a, b, d]; }, Math.min(0.7, 0.25 + r * 0.3), mul(c, 1.15));
  for (let i = 0; i < nf; i++) { const [a, b, d] = fibd(i, nf); F.bloom(F.w(x + a * r * 1.08, y + b * r * sy * 1.08, z + d * r * 1.08), F.wn(a, b + 0.3, d), 0.35 + r * 0.3, flowers[i % flowers.length], T.mixed, { sw: 0.01 }); }
  F.K = null;
}
/** Clipped cone. */
export function cone(K, F, x, y, z, r, h, c = C.hedge) {
  hedge(K, c); const R = (t) => r * (1 - t) ** 0.9 * (0.85 + 0.15 * Math.min(1, t * 8));
  K.lathe(x, y, z, [0, 0.08, 0.3, 0.55, 0.8, 1].map((t) => [R(t), t * h, 0.7 + t * 0.4]), seg(14, 10));
  F.K = K;
  F.fuzz(Math.round(r * h * 9), (i, k) => { const t = ((i + 0.5) / k) ** 1.5 * 0.75, a = i * 2.4, q = R(t) * 0.92; return [x + Math.cos(a) * q, y + t * h, z + Math.sin(a) * q, Math.cos(a), r / h, Math.sin(a)]; }, Math.min(0.7, 0.25 + r * 0.3), mul(c, 1.15));
  F.K = null;
}
/** Spiral topiary: a cone with a deep helical groove. */
export function spiral(K, F, x, y, z, r, h, turns = 3, c = C.hedge) {
  hedge(K, c);
  const prof = (u, t) => {
    const f = (((t * turns - u) % 1) + 1) % 1, lobe = Math.sqrt(Math.max(0, 1 - (2 * f - 1) ** 2));
    const env = r * (1 - t) ** 0.85 * Math.min(1, 0.7 + t * 6);
    return [env * (0.6 + 0.4 * lobe), 0.6 + 0.5 * lobe];
  };
  K.grid(seg(24, 16), Math.round(turns * seg(14, 10)), (u, v) => { const [q, k] = prof(u, v), a = -u * TAU; return [x + Math.cos(a) * q, y + v * h, z + Math.sin(a) * q, k * (0.85 + v * 0.25)]; });
  F.K = K;
  F.fuzz(Math.round(r * h * 5), (i, k) => { const t = ((i + 0.5) / k) ** 1.4 * 0.8, u = (t * turns + 0.5) % 1, a = -u * TAU, q = prof(u, t)[0] * 0.93; return [x + Math.cos(a) * q, y + t * h, z + Math.sin(a) * q, Math.cos(a), 0.3, Math.sin(a)]; }, Math.min(0.45, 0.2 + r * 0.18), mul(c, 1.15));
  F.K = null;
}
/** Stacked pompoms on a stem. */
export function pompoms(K, F, x, y, z, r, n = 3, o = {}) {
  let yy = y + r * 0.9, rr = r; const tops = [];
  for (let i = 0; i < n; i++) { tops.push([yy + rr * 0.8, rr]); yy += rr * 1.7 + r * 0.45; rr *= 0.72; }
  set(K, C.bark); K.cyl(x, y, z, r * 0.13, r * 0.07, yy - y - r * 0.5, 6);
  tops.forEach(([ty, q], i) => ball(K, F, x, ty, z, q, { ...o, sy: 0.9, nf: o.nf ? Math.max(2, o.nf - i * 2) : 0 }));
}
/** Clipped hedge along a path of [x,y,z] in world space. */
export function hedgeRun(K, F, path, w, h, c = C.hedge, fuzz = 1) {
  const b = Math.min(w, h) * 0.3;
  hedge(K, c);
  K.sweep(path, [[-w / 2, 0, 0.6], [-w / 2, h - b, 0.95], [-w / 2 + b * 0.3, h - b * 0.3, 1.05], [-w / 2 + b, h, 1.1], [w / 2 - b, h, 1.1], [w / 2 - b * 0.3, h - b * 0.3, 1.05], [w / 2, h - b, 0.95], [w / 2, 0, 0.6]]);
  if (!fuzz) return;
  F.K = null;
  for (let i = 0; i < path.length - 1; i++) {
    const a = path[i], e = path[i + 1], dx = e[0] - a[0], dz = e[2] - a[2], l = Math.hypot(dx, dz) || 1, sx = -dz / l, sz = dx / l;
    F.fuzz(Math.ceil(l * (h + w) * 2.2 * fuzz), (k) => {
      const t = F.R(), u = F.r(-1, 1), px = a[0] + dx * t, py = a[1] + (e[1] - a[1]) * t, pz = a[2] + dz * t;
      if (Math.abs(u) < 0.4) return [px + sx * u * w, py + h, pz + sz * u * w, sx * u, 1, sz * u];
      const s = Math.sign(u), v = (Math.abs(u) - 0.4) / 0.6;
      return [px + sx * s * w * 0.5, py + h * (0.25 + v * 0.7), pz + sz * s * w * 0.5, sx * s, 0.3, sz * s];
    }, 0.55, mul(c, 1.05));
  }
}
/** Hedge arch in the local XY plane. */
export function hedgeArch(K, F, w, h, th, { c = C.hedge, flowers, nf = 30, tile = T.rose } = {}) {
  const pts = [], r = w / 2, leg = h - r;
  for (let i = 0; i <= 3; i++) pts.push([-r, (leg * i) / 3, 0]);
  for (let i = 1; i < 14; i++) { const a = PI - (i / 14) * PI; pts.push([Math.cos(a) * r, leg + Math.sin(a) * r, 0]); }
  for (let i = 3; i >= 0; i--) pts.push([r, (leg * i) / 3, 0]);
  hedge(K, c); K.loft(pts, () => [th * 0.8, th], 10, { up: [0, 0, 1], shape: (a, b) => [Math.sign(a) * Math.abs(a) ** 0.6, Math.sign(b) * Math.abs(b) ** 0.6], ao: 0.3 });
  F.K = K;
  const samp = () => { const f = F.R() * (pts.length - 1), i = Math.min(pts.length - 2, Math.floor(f)), t = f - i, p = pts[i], q = pts[i + 1]; const x = p[0] + (q[0] - p[0]) * t, y = p[1] + (q[1] - p[1]) * t; let ox = x, oy = Math.max(0, y - leg); const l = Math.hypot(ox, oy) || 1; return [x, y, ox / l, oy / l]; };
  const len = leg * 2 + r * PI;
  F.fuzz(Math.round(len * th * 6), () => { const [x, y, ox, oy] = samp(), a = F.r(-1.9, 1.9), ca = Math.cos(a), sa = Math.sin(a); const nx = ox * sa, ny = oy * sa, nz = ca; return [x + nx * th * 0.8, y + ny * th * 0.8, nz * th, nx, ny, nz]; }, 0.4 + th * 0.5, mul(c, 1.05));
  if (flowers) for (let i = 0; i < nf * Math.max(0.6, Q); i++) { const [x, y, ox, oy] = samp(), a = F.r(-1.3, 1.3), nx = ox * Math.sin(a), ny = oy * Math.sin(a), nz = Math.cos(a); F.bloom(F.w(x + nx * th, y + ny * th, nz * th * 1.15), F.wn(nx, ny + 0.3, nz), 0.6 + th * 0.7, flowers[i % flowers.length], tile, { sw: 0.02 }); }
  F.K = null;
}

/** A swan clipped from box, facing +Z. */
export function swan(K, F, s = 1) {
  K.push(0, 0, 0, 0, 0, 0, s); hedge(K);
  K.ball(0, 1.0, 0, 0.9, 0.75, 1.4, 14, 10, { ao: 0.4 });
  K.loft([[0, 1.1, -0.8], [0, 1.4, -1.5], [0, 1.9, -1.9]], (t) => [0.6 * (1 - t) + 0.05, 0.4 * (1 - t) + 0.05], 8, { cap: true });
  for (const sd of [-1, 1]) { K.push(sd * 0.75, 1.3, -0.2, sd * 0.15, 0.3); hedge(K, C.hedgeL); K.ball(0, 0, 0, 0.3, 0.55, 1.1, 10, 8, { ao: 0.3 }); K.pop(); }
  hedge(K); K.tube(curve([[0, 1.2, 0.9], [0, 1.9, 1.35], [0, 2.6, 1.0], [0, 3.2, 0.95], [0, 3.45, 1.3]], 12), (t) => 0.42 - t * 0.2, 8);
  K.ball(0, 3.4, 1.4, 0.3, 0.3, 0.38, 10, 8);
  gloss(K, 0xf0a030); K.rod([0, 3.35, 1.7], [0, 3.2, 2.15], 0.13, 0.03, 6);
  gloss(K, 0x2a2a30); for (const sd of [-1, 1]) K.ball(sd * 0.26, 3.48, 1.52, 0.06, 0.06, 0.06, 6, 4);
  F.K = K; F.fuzz(50, (i, k) => { const [a, b, d] = fibd(i, k); return [a * 0.92, 1.0 + b * 0.76, d * 1.4, a, b, d]; }, 0.6 * s, GREEN.box); F.K = null;
  K.pop();
}
/** A Poké Ball grown in flowers, its button facing +Z. */
export function flowerBall(K, F, x, y, z, r) {
  const half = (s) => Array.from({ length: 7 }, (_, i) => { const t = (i / 6) * (PI / 2); return [Math.cos(t) * r * 0.96, s * Math.sin(t) * r * 0.96]; });
  set(K, 0xd83a3a, M.hedge); K.lathe(x, y, z, half(1), 18);
  set(K, 0xf4eee4, M.hedge); K.lathe(x, y, z, half(-1).reverse(), 18);
  set(K, 0x3a3448); K.lathe(x, y - r * 0.1, z, [[r * 0.97, 0], [r * 1.02, r * 0.1], [r * 0.97, r * 0.2]], 20);
  K.disc(x, y, z + r * 0.8, r * 0.36, r * 0.24, 16); gloss(K, 0xffffff); K.disc(x, y, z + r * 1.0, r * 0.22, r * 0.1, 14);
  F.K = K; const n = Math.round(110 * Math.max(0.6, Q));
  for (let i = 0; i < n; i++) {
    const [a, b, d] = fibd(i, n);
    if (Math.abs(b) < 0.2 || (d > 0 && Math.hypot(a, b) < 0.5)) continue;
    F.bloom(F.w(x + a * r * 0.97, y + b * r * 0.97, z + d * r * 0.97), F.wn(a, b, d), r * 0.36, b > 0 ? 0xf03a34 : 0xfffaf2, T.hydra, { sw: 0.01, bias: 0.1 });
  }
  F.K = null;
}

/** Classical urn. Returns the soil height. */
export function urn(K, x, y, z, r, c = C.stone) {
  set(K, c, M.matte, 'plaster'); const n = seg(16, 10);
  K.lathe(x, y, z, [[r * 0.55, 0, 0.7], [r * 0.55, r * 0.15], [r * 0.3, r * 0.3], [r * 0.28, r * 0.5], [r * 0.7, r * 0.7, 0.85], [r * 0.95, r * 1.05], [r * 1.05, r * 1.2, 1.05], [r * 1.05, r * 1.3], [r * 0.9, r * 1.3], [r * 0.88, r * 1.2, 0.6]], n);
  metal(K, C.gold); K.lathe(x, y + r * 1.0, z, [[r * 0.93, 0], [r * 0.99, r * 0.04], [r * 0.98, r * 0.1]], n);
  set(K, C.soil); K.lathe(x, y + r * 1.2, z, [[r * 0.9, 0], [0, r * 0.08]], n);
  return y + r * 1.22;
}
/** Square Versailles planter. */
export function planterBox(K, x, y, z, w, h, c = C.ironG) {
  gloss(K, c); K.box(x, y + h / 2 + 0.1, z, w, h - 0.1, w, { b: 0.05, ao: 0.25 });
  gloss(K, C.iron); K.box(x, y + h, z, w + 0.14, 0.14, w + 0.14, { b: 0.03 });
  for (const a of [-1, 1]) for (const b of [-1, 1]) { gloss(K, C.iron); K.box(x + (a * w) / 2, y + h / 2, z + (b * w) / 2, 0.16, h + 0.1, 0.16, { b: 0.02 }); metal(K, C.gold); K.ball(x + (a * w) / 2, y + h + 0.16, z + (b * w) / 2, 0.11, 0.11, 0.11, 6, 4); }
  set(K, C.soil); K.box(x, y + h + 0.06, z, w - 0.1, 0.04, w - 0.1, { b: 0 });
  return y + h + 0.05;
}

/** Slender cast-iron column. */
export function ironColumn(K, x, y, z, r, h, c = C.iron) {
  gloss(K, c);
  K.lathe(x, y, z, [[r * 2, 0, 0.75], [r * 2, r * 2], [r * 1.4, r * 2.6], [r * 1.5, r * 4], [r, r * 5], [r * 0.85, h - r * 4], [r * 1.2, h - r * 3], [r * 2.2, h - r * 0.8], [r * 2.3, h], [0, h]], 10);
  metal(K, C.gold); for (const t of [r * 5, h * 0.5, h - r * 4]) K.lathe(x, y + t, z, [[r, 0], [r * 1.35, r * 0.3], [r, r * 0.7]], 10);
}
/** Scroll bracket in the XY plane, springing from (0,0) toward +X. */
export function bracket(K, s, c = C.iron) {
  gloss(K, c); K.tube(curve([[0, 0, 0], [s * 0.15, s * 0.5, 0], [s * 0.5, s * 0.85, 0], [s, s, 0]], 8), s * 0.04, 5);
  K.torus(s * 0.25, s * 0.75, 0, s * 0.17, s * 0.025, 12, 4);
}
/** One curved petal in the XY plane growing along +Y, cupping toward +Z. */
export function petal(K, len, wid, c0, c1, { cup = 0.25, curl = 0.1, fx = M.petal, nu = 4, nv = 7, round = 0.6 } = {}) {
  set(K, c0, fx); K.us = 1; K.uo = K.vo = 0;
  K.grid(nu, nv, (u, v) => {
    const e = u * 2 - 1, w = wid * 0.5 * Math.sin(PI * Math.min(0.995, 0.04 + v ** (1 + (round - 0.5)) * 0.96)) ** 0.8;
    return [e * w, v * len, (e * e * cup * Math.sin(PI * v) + Math.sin(PI * v) * cup * 0.5 - v * v * curl) * len];
  }, { two: true, col: (u, v) => mul(mix(c0, c1, Math.min(1, v * 1.2)), 0.88 + 0.2 * (1 - Math.abs(u * 2 - 1))) });
}

/** Hanging basket. */
export function basket(K, F, x, y, z, r, drop, flowers) {
  set(K, C.ironD); for (let i = 0; i < 3; i++) { const a = i * 2.09; K.rod([x, y + drop, z], [x + Math.cos(a) * r, y, z + Math.sin(a) * r], 0.025, 0.025, 3, { top: false }); }
  set(K, 0x9a7048, M.matte, 'thatch'); K.lathe(x, y - r * 0.7, z, [[0, 0, 0.7], [r * 0.6, r * 0.2], [r, r * 0.7]], 10);
  F.K = K; F.clump(x, y + r * 0.2, z, r * 1.05, r * 0.7, r * 1.05, { flowers, nf: 9, fs: r * 0.9, size: r * 0.9 });
  for (let i = 0; i < 5; i++) { const a = i * 1.26; F.use(i % 2 ? flowers[0] : GREEN.leaf, i % 2 === 1); F.hang(F.w(x + Math.cos(a) * r * 0.8, y, z + Math.sin(a) * r * 0.8), F.wn(Math.cos(a), 0.3, Math.sin(a)), r * F.r(1.4, 2.2), i % 2 ? T.wisteria : T.vine, { sw: 0.08 }); }
  F.K = null;
}
/** Garland of leaves and hanging wisteria between two world points. */
export function garland(K, F, a, b, drop, { c = 0xb48cf0, size = 1, every = 1.1, hangLen = 2 } = {}) {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), n = Math.max(3, Math.round((len / every) * Math.max(0.6, Q)));
  const pts = sag(a, b, drop, n); F.K = null;
  set(K, 0x5a6a3a); K.tube(sag(a, b, drop, 8), 0.06 * size, 4);
  pts.forEach((p, i) => {
    const P = F.w(...p), N = F.wn(-p[0], 20, -p[2]);
    F.use(GREEN.leaf); F.card(P, N, 1.3 * size, T.leaf, { sw: 0.05 });
    if (c && i > 0 && i < n) { F.use(Array.isArray(c) ? c[i % c.length] : c, true); F.hang(P, N, hangLen * F.r(0.6, 1.2) * size, T.wisteria, { sw: 0.12, aspect: 0.8 }); }
  });
}
/** Palm with a ringed trunk. */
export function palm(K, F, x, y, z, h, lean = [0, 0]) {
  const pts = curve([[x, y - 0.2, z], [x + lean[0] * 0.2, y + h * 0.4, z + lean[1] * 0.2], [x + lean[0] * 0.6, y + h * 0.75, z + lean[1] * 0.6], [x + lean[0], y + h, z + lean[1]]], 14);
  set(K, 0xa88a68, M.matte, 'wood'); K.tube(pts, (t) => h * (0.04 - 0.018 * t) * (1 + 0.1 * Math.sin(t * 60)), 8, { k: (t) => 0.7 + 0.3 * t });
  const [tx, ty, tz] = pts[14];
  set(K, 0x7a6040); K.ball(tx, ty, tz, h * 0.045, h * 0.05, h * 0.045, 8, 6);
  F.K = K; F.crown(tx, ty + h * 0.02, tz, h * 0.5, GREEN.leaf); F.K = null;
  return W(K, tx, ty, tz);
}
/** Garden lamp. */
export function lamp(K, x, y, z, h = 3.4) {
  gloss(K, C.ironD); K.lathe(x, y, z, [[0.25, 0], [0.22, 0.3], [0.12, 0.5], [0.07, 0.8], [0.06, h]], 8);
  metal(K, C.gold); K.lathe(x, y + h - 0.1, z, [[0.08, 0], [0.25, 0.15], [0.2, 0.2]], 8); K.lathe(x, y + h + 0.6, z, [[0.3, 0], [0.1, 0.2], [0, 0.4]], 8);
  glow(K, C.lamp, 0.9); K.ball(x, y + h + 0.35, z, 0.26, 0.3, 0.26, 10, 8);
  return W(K, x, y + h + 0.35, z);
}
