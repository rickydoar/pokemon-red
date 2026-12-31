import { mix, curve, roundRect } from '../../../../../hd/town/kit.js';
import { flower, tuft } from '../../../../../hd/town/parts.js';
import { F } from '../../../../../hd/rooms/cozy/mat.js';
import * as f from '../../../../../hd/rooms/cozy/furn.js';
import { QUALITY } from '../../../../../hd/shared.js';

// Small things of a Japanese home shared with rescued Pokémon.

export const PI = Math.PI, HP = PI / 2, TAU = PI * 2;
export const C = {
  beam: 0x6e4632, wood: 0x9a6440, woodL: 0xc08a58, woodD: 0x5a3a2c, lacquer: 0x7a3a2e, plaster: 0xe6d2b4, clay: 0xc8a888,
  indigo: 0x4a5488, plum: 0x8a6aa8, rose: 0xd88a8a, sage: 0x8aa878, ochre: 0xe0a850, cream: 0xf6ead4, iron: 0x3a3640, brass: 0xd0a050,
  celadon: 0x9cc4b0, lamp: 0xffc890, stone: 0xa8a098,
};
export const MUMS = [0xfff6e8, 0xf6d060, 0xd8b8f0];
const q = (n, m = 6) => Math.max(m, Math.round(n * (QUALITY.low ? 0.65 : 1)));

export function hring(K, x, y, z, R, r, n = 20, rs = 6) { K.push(x, y, z, 0, HP); K.torus(0, 0, 0, R, r, q(n, 10), rs); K.pop(); }
/** Rounded slab lying flat. */
export function slab(K, x, y, z, w, d, t, r = 0.1, b = 0.02) { K.push(x, y, z, 0, -HP); K.extrude(roundRect(w, d, r, 4), 0, t, { b }); K.pop(); }

/** Soft rounded slab. */
export function cushion(K, x, y, z, w, h, d, col, puff = 0.25) {
  K.mat(col, 'cloth', F.velvet);
  const e = 0.28 + puff * 0.5, sp = (v, k) => Math.sign(v) * Math.pow(Math.abs(v), k);
  K.grid(q(16, 12), q(8, 6), (u, v) => {
    const a = u * TAU, b = (v - 0.5) * PI * 0.999, cb = Math.cos(b);
    return [x + sp(cb, e) * sp(Math.cos(a), e) * w / 2, y + sp(Math.sin(b), e + 0.15) * h / 2, z + sp(cb, e) * sp(Math.sin(a), e) * d / 2, 0.74 + 0.32 * Math.min(1, v * 1.3)];
  }, { flip: true, su: w * 2, sv: h + d });
}

/** Square floor cushion with a tuft and corner tassels. */
export function zabuton(K, x, z, col, ry = 0, s = 0.8, y = 0) {
  K.push(x, y, z, ry);
  cushion(K, 0, 0.065, 0, s, 0.13, s, col, 0.5);
  K.mat(mix(col, 0xffffff, 0.5), 'cloth'); K.ball(0, 0.125, 0, 0.035, 0.015, 0.035, 6, 4);
  for (const a of [-1, 1]) for (const b of [-1, 1]) K.ball(a * s * 0.47, 0.06, b * s * 0.47, 0.03, 0.03, 0.03, 5, 3);
  K.pop();
}

/** Round woven cushion. */
export function roundCushion(K, x, z, r, col, y = 0) {
  K.mat(col, 'cloth', F.velvet);
  K.lathe(x, y, z, [[r * 0.9, 0, 0.7], [r, 0.05], [r * 0.97, 0.11, 1.05], [r * 0.7, 0.15, 1.05], [0, 0.13, 0.9]], q(24, 14), { crease: 0 });
  K.mat(mix(col, 0xffffff, 0.45), 'cloth'); hring(K, x, y + 0.145, z, r * 0.62, 0.012, 24, 4);
  K.ball(x, y + 0.135, z, 0.04, 0.015, 0.04, 6, 4);
}

/** Bolstered pet bed. */
export function petBed(K, x, y, z, r, col, inner = C.cream, ry = 0) {
  K.push(x, y, z, ry);
  K.mat(col, 'cloth', F.velvet);
  const t = r * 0.3;
  K.grid(q(28, 16), 10, (u, v) => {
    const a = u * TAU, b = v * TAU, front = Math.max(0, Math.sin(a)), hh = t * (1.25 - front * front * 0.6);
    return [Math.cos(a) * (r * 0.8 + Math.cos(b) * t), hh + Math.sin(b) * hh, Math.sin(a) * (r * 0.8 + Math.cos(b) * t), 0.78 + 0.28 * Math.sin(b)];
  }, { flip: true, su: r * 5, sv: 0.6 });
  K.mat(inner, 'cloth', F.velvet);
  K.lathe(x * 0, 0.02, 0, [[r * 0.8, 0], [r * 0.75, 0.12], [r * 0.4, 0.16], [0, 0.15]], q(20, 12), { crease: 0 });
  K.pop();
}

export function bowl(K, x, y, z, col, fill = 'food', s = 1) {
  K.push(x, y, z, 0, 0, 0, s);
  K.mat(col, 'plain', F.gloss); K.lathe(0, 0, 0, [[0.2, 0, 0.8], [0.2, 0.02], [0.16, 0.12], [0.14, 0.125], [0.12, 0.05, 0.7], [0, 0.05, 0.7]], q(18, 10));
  K.mat(C.cream, 'plain', F.gloss); K.lathe(0, 0.05, 0, [[0.192, 0], [0.178, 0.035]], q(18, 10));
  if (fill === 'water') { K.mat(0x8ac8e8, 'plain', F.gloss); K.lathe(0, 0.1, 0, [[0.135, 0], [0, 0]], 14); }
  else if (fill === 'food') {
    K.mat(0x9a6038, 'plain'); K.ball(0, 0.09, 0, 0.13, 0.05, 0.13, 10, 5);
    for (let i = 0; i < (QUALITY.low ? 4 : 10); i++) { const a = i * 2.4, r = 0.03 + (i % 4) * 0.025; K.col(K.pick([0xb87a48, 0x8a5030, 0xc89058])); K.ball(Math.cos(a) * r, 0.135 - r * 0.3, Math.sin(a) * r, 0.022, 0.018, 0.022, 5, 3); }
  } else if (fill === 'berry') for (let i = 0; i < 5; i++) { K.mat([0x5a78d8, 0xe86a8a, 0x7a58c8][i % 3], 'plain', F.gloss); K.ball(Math.cos(i * 1.3) * (i ? 0.07 : 0), 0.12 + (i ? 0 : 0.05), Math.sin(i * 1.3) * (i ? 0.07 : 0), 0.05, 0.05, 0.05, 8, 6); }
  K.pop();
}

// ---------------- toys ----------------
export function temari(K, x, y, z, r = 0.13, a = 0xd85a6a, b = 0xf6d070) {
  K.push(x, y + r, z, K.R() * 3, 0.5);
  K.mat(a, 'cloth', F.velvet); K.ball(0, 0, 0, r, r, r, 14, 10, { ao: 0.1 });
  K.mat(b, 'cloth'); for (let i = 0; i < 3; i++) { K.push(0, 0, 0, (i * PI) / 3); K.torus(0, 0, 0, r, r * 0.09, 16, 4); K.pop(); }
  K.mat(C.cream, 'cloth'); hring(K, 0, 0, 0, r, r * 0.12, 16, 4);
  K.pop();
}
export function bone(K, x, y, z, ry = 0, s = 1, col = 0xf4ead4) {
  K.push(x, y + 0.04 * s, z, ry, 0, 0, s); K.mat(col, 'plain');
  K.rod([-0.14, 0, 0], [0.14, 0, 0], 0.028, 0.028, 8);
  for (const a of [-1, 1]) for (const b of [-1, 1]) K.ball(a * 0.15, 0, b * 0.035, 0.045, 0.04, 0.045, 8, 6);
  K.pop();
}
export function ropeToy(K, x, y, z, ry = 0) {
  K.push(x, y + 0.03, z, ry);
  const pts = curve([[-0.25, 0, 0], [-0.1, 0.01, 0.08], [0.08, 0, -0.06], [0.25, 0, 0.03]], 10);
  K.mat(0x6a9ad0, 'rope'); K.tube(pts, 0.028, 6);
  K.mat(0xf0e0c0, 'rope'); for (const p of [pts[0], pts[10]]) K.ball(p[0], p[1] + 0.01, p[2], 0.055, 0.05, 0.055, 8, 6);
  K.pop();
}
export function duck(K, x, y, z, ry = 0, s = 1) {
  K.push(x, y, z, ry, 0, 0, s); K.mat(0xf8d048, 'plain', F.gloss);
  K.ball(0, 0.08, 0, 0.1, 0.08, 0.13, 10, 8); K.ball(0, 0.19, 0.06, 0.07, 0.07, 0.07, 10, 8); K.rod([0, 0.1, -0.1], [0, 0.15, -0.16], 0.04, 0.01, 6);
  K.mat(0xf08a30, 'plain', F.gloss); K.ball(0, 0.18, 0.14, 0.04, 0.015, 0.04, 8, 4);
  K.mat(0x2a2430, 'plain'); for (const k of [-1, 1]) K.ball(k * 0.035, 0.21, 0.118, 0.01, 0.012, 0.01, 5, 3);
  K.pop();
}
/** Soft plush friend. kind 0 round and pink, 1 long-eared, 2 sleepy bear. */
export function plush(K, x, y, z, kind = 0, ry = 0, s = 1) {
  K.push(x, y, z, ry, 0, 0, s);
  const col = [0xf4a8c0, 0xb08a68, 0x9ab8e0][kind % 3];
  K.mat(col, 'cloth', F.velvet);
  if (kind % 3 === 0) {
    K.ball(0, 0.17, 0, 0.19, 0.17, 0.17, 14, 10);
    for (const k of [-1, 1]) { K.rod([k * 0.1, 0.27, 0], [k * 0.16, 0.38, 0], 0.06, 0.01, 8); K.ball(k * 0.09, 0.03, 0.1, 0.06, 0.04, 0.07, 8, 5); }
    K.ball(0.02, 0.33, 0.08, 0.06, 0.05, 0.05, 8, 6);
    K.mat(0x3a90b8, 'plain', F.gloss); for (const k of [-1, 1]) K.ball(k * 0.07, 0.19, 0.155, 0.035, 0.04, 0.015, 8, 6);
  } else {
    K.ball(0, 0.12, 0, 0.12, 0.13, 0.11, 12, 8); K.ball(0, 0.3, 0.02, 0.13, 0.11, 0.11, 12, 8);
    for (const k of [-1, 1]) {
      if (kind % 3 === 1) { K.push(k * 0.09, 0.42, 0, 0, 0, -k * 0.4); K.ball(0, 0.03, 0, 0.04, 0.11, 0.025, 8, 6); K.pop(); } else K.ball(k * 0.1, 0.39, 0, 0.045, 0.045, 0.03, 8, 6);
      K.ball(k * 0.08, 0.04, 0.09, 0.05, 0.04, 0.07, 8, 5); K.ball(k * 0.12, 0.15, 0.04, 0.04, 0.06, 0.04, 8, 5);
    }
    K.mat(C.cream, 'cloth', F.velvet); K.ball(0, 0.22, 0.05, 0.12, 0.05, 0.1, 10, 6); K.ball(0, 0.11, 0.08, 0.07, 0.08, 0.04, 8, 6);
    K.mat(0x3a2c34, 'plain'); for (const k of [-1, 1]) K.ball(k * 0.05, 0.31, 0.122, 0.015, 0.02, 0.01, 6, 4);
    K.ball(0, 0.28, 0.132, 0.015, 0.012, 0.01, 6, 4);
  }
  K.pop();
}
export function blocks(K, x, y, z) {
  const cols = [0xd8604a, 0x5a88c8, 0xe8b848, 0x6aa878];
  [[0, 0, 0], [0.17, 0, 0.03], [0.08, 0.15, 0.01], [-0.2, 0, 0.2]].forEach(([a, b, c], i) => {
    K.push(x + a, y + b + 0.075, z + c, i * 0.4); K.mat(cols[i], 'wood'); K.box(0, 0, 0, 0.15, 0.15, 0.15, { b: 0.02 });
    K.mat(C.cream, 'plain'); K.rod([0, 0, 0.07], [0, 0, 0.08], 0.04, 0.04, 10, { b: 0 }); K.pop();
  });
  K.mat(C.woodL, 'wood'); K.push(x + 0.08, y + 0.3, z + 0.01, PI / 4); K.cyl(0, 0, 0, 0.11, 0, 0.12, 4, { b: 0 }); K.pop();
}
export function daruma(K, x, y, z, s = 1) {
  K.push(x, y, z, 0, 0, 0, s);
  K.mat(0xc83a30, 'plain', F.gloss); K.ball(0, 0.13, 0, 0.13, 0.14, 0.12, 14, 10);
  K.mat(0xf8ecd8, 'plain'); K.ball(0, 0.16, 0.085, 0.085, 0.065, 0.04, 12, 8);
  K.mat(0x2a2430, 'plain'); for (const k of [-1, 1]) K.ball(k * 0.035, 0.165, 0.123, 0.014, 0.016, 0.006, 6, 4);
  K.mat(C.brass, 'plain', F.metal); K.box(0, 0.06, 0.108, 0.08, 0.02, 0.01, { b: 0 });
  K.pop();
}

// ---------------- tableware ----------------
export function yunomi(K, x, y, z, col = C.celadon) {
  K.mat(C.woodD, 'wood'); K.cyl(x, y, z, 0.085, 0.085, 0.012, 12, { b: 0 });
  K.mat(col, 'plain', F.gloss); K.lathe(x, y + 0.012, z, [[0.04, 0], [0.052, 0.02], [0.056, 0.11], [0.048, 0.11], [0.046, 0.08]], 12);
  K.mat(0xa8b850, 'plain', F.gloss); K.lathe(x, y + 0.1, z, [[0.048, 0], [0, 0]], 12);
}
export function kyusu(K, x, y, z, col = 0x9a5a44, ry = 0) {
  K.push(x, y, z, ry);
  K.mat(col, 'clay', F.gloss); K.lathe(0, 0, 0, [[0.09, 0, 0.8], [0.15, 0.05], [0.155, 0.1], [0.11, 0.16], [0.09, 0.165], [0.06, 0.19], [0, 0.2]], 16);
  K.ball(0, 0.215, 0, 0.025, 0.02, 0.025, 8, 5);
  K.tube(curve([[0.13, 0.07, 0], [0.2, 0.1, 0], [0.24, 0.17, 0]], 5), (t) => 0.035 - t * 0.018, 6);
  K.rod([0, 0.1, 0.13], [0, 0.15, 0.3], 0.025, 0.032, 8);
  K.pop();
}
export function dango(K, x, y, z, ry = 0) {
  K.push(x, y + 0.04, z, ry);
  K.mat(0xd8b888, 'wood'); K.rod([-0.17, 0, 0], [0.15, 0, 0], 0.006, 0.006, 4);
  [0xf4a8b8, 0xfbf4e8, 0xa8cc88].forEach((c, i) => { K.mat(c, 'plain'); K.ball(-0.06 + i * 0.075, 0, 0, 0.04, 0.038, 0.04, 10, 7); });
  K.pop();
}
export function tetsubin(K, x, y, z, s = 1) {
  K.push(x, y, z, 0.4, 0, 0, s);
  K.mat(C.iron, 'plain', F.metal); K.lathe(0, 0, 0, [[0, 0], [0.14, 0.01], [0.22, 0.08], [0.23, 0.14], [0.18, 0.22], [0.1, 0.25], [0.1, 0.27], [0, 0.29]], q(20, 12));
  K.ball(0, 0.31, 0, 0.03, 0.025, 0.03, 8, 5);
  K.tube(curve([[0.2, 0.12, 0], [0.28, 0.16, 0], [0.32, 0.25, 0]], 5), (t) => 0.045 - t * 0.02, 8);
  K.torus(0, 0.24, 0, 0.17, 0.014, 12, 5, PI);
  K.pop();
}

// ---------------- plants and keepsakes ----------------
export function bonsai(K, x, y, z, s = 1, col = 0x4a6a9a, leaf = 0x4f8a48) {
  K.push(x, y, z, 0.3, 0, 0, s);
  K.mat(col, 'plain', F.gloss); slab(K, 0, 0.02, 0, 0.5, 0.32, 0.1, 0.06);
  for (const a of [-1, 1]) for (const b of [-1, 1]) K.box(a * 0.18, 0.01, b * 0.1, 0.05, 0.03, 0.05, { b: 0 });
  K.mat(0x6a8a48, 'leaf'); K.box(0, 0.125, 0, 0.44, 0.02, 0.26, { b: 0 });
  K.mat(0x6e5040, 'wood');
  K.tube(curve([[-0.05, 0.12, 0], [-0.12, 0.25, 0], [0.04, 0.36, 0.02], [0.02, 0.5, 0]], 8), (t) => 0.045 - t * 0.025, 6);
  K.rod([-0.08, 0.28, 0], [-0.24, 0.34, 0.02], 0.02, 0.012, 5); K.rod([0.03, 0.36, 0], [0.22, 0.4, 0], 0.02, 0.012, 5);
  K.mat(leaf, 'leaf', F.leaf);
  for (const [a, b, c, r] of [[0.02, 0.53, 0, 0.17], [-0.25, 0.37, 0.02, 0.13], [0.23, 0.43, 0, 0.14]]) { K.col(K.vary(leaf, 0.1)); tuft(K, a, b, c, r, r * 0.5, r * 0.8, 10); }
  K.pop();
}
export function bamboo(K, s = 1) {
  K.push(0, 0, 0, 0, 0, 0, s);
  f.planter(K, 1.1, 0x5a6a8a, 2);
  K.phase = K.R();
  for (let i = 0; i < 5; i++) {
    const a = i * 1.3, r = i ? 0.16 : 0, h = 1.6 + ((i * 7) % 5) * 0.22, x = Math.cos(a) * r, z = Math.sin(a) * r, lx = x * 1.2, lz = z * 1.2;
    K.mat(K.vary(0x7aa858, 0.1), 'plain', F.gloss);
    K.rod([x, 0.5, z], [x + lx, 0.5 + h, z + lz], 0.03, 0.022, 6, { b: 0 });
    K.col(0x5a8848); for (let t = 0.2; t < 1; t += 0.2) K.cyl(x + lx * t, 0.5 + h * t, z + lz * t, 0.036, 0.036, 0.025, 6, { b: 0 });
    for (let j = 0; j < (QUALITY.low ? 5 : 9); j++) { const t = 0.55 + (j / 9) * 0.45; f.blade(K, x + lx * t, 0.5 + h * t, z + lz * t, a + j * 2.4, 0.42, 0.1, 0.5, 0.7, mix(0x4f8a48, 0x9ac860, K.R()), 0.03); }
  }
  K.pop();
}
/** A spare ikebana arrangement. */
export function ikebana(K, x, y, z, s = 1, cols = MUMS) {
  K.push(x, y, z, 0, 0, 0, s);
  K.mat(0x4a5a7a, 'plain', F.gloss); K.lathe(0, 0, 0, [[0.12, 0], [0.2, 0.04], [0.22, 0.1], [0.2, 0.1], [0, 0.07]], 16);
  const stems = [[[0, 0.08, 0], [-0.1, 0.4, 0], [-0.05, 0.75, -0.02]], [[0, 0.08, 0], [0.15, 0.3, 0.02], [0.3, 0.5, 0.03]], [[0, 0.08, 0], [-0.15, 0.2, 0.06], [-0.28, 0.3, 0.08]]];
  stems.forEach((p, i) => {
    K.mat(0x5a4038, 'wood'); K.tube(curve(p, 6), 0.012, 4);
    const c = curve(p, 6);
    for (let j = 3; j <= 6; j++) { const e = c[j]; flower(K, e[0] + (j % 2 ? 0.04 : -0.04), e[1], e[2] + 0.03, j === 6 ? 0.09 : 0.06, cols[(i + j) % cols.length], [0, 0.5, 1], 7); }
  });
  for (let i = 0; i < 5; i++) f.blade(K, 0, 0.08, 0, i * 1.3, 0.3, 0.06, 1.6, 0.6, 0x4f8a48, 0.01, 2);
  K.pop();
}
export function chrysanthemums(K, x, y, z, s = 1, col = 0xf4f0e8) { f.bouquet(K, x, y, z, s, col, MUMS); }

/** Folded paper crane. */
export function crane(K, x, y, z, col, ry = 0, s = 1) {
  K.push(x, y, z, ry, 0, 0, s); K.mat(col, 'plain');
  const tri = (a, b, c) => { for (const g of [1, -1]) K.face([a, b, c], [0.2 * g, g, 0.3 * g], g > 0 ? 1.05 : 0.8); };
  for (const k of [-1, 1]) { tri([-0.06, 0, 0], [0.06, 0, 0], [0, 0.07, k * 0.16]); tri([-0.06, 0, 0], [0.06, 0, 0], [0, -0.04, k * 0.02]); }
  tri([0.03, -0.02, 0], [0.07, 0.01, 0], [0.15, 0.1, 0]); tri([-0.03, -0.02, 0], [-0.07, 0.01, 0], [-0.15, 0.09, 0]); tri([0.13, 0.1, 0], [0.15, 0.07, 0], [0.19, 0.06, 0]);
  K.pop();
}

// ---------------- lamps ----------------
/** Paper floor lantern. */
export function andon(R, x, y, z, h = 1.1, w = 0.42, light = 0.7, r = 3.8) {
  const { K } = R, b = h * 0.22, t = h;
  K.mat(C.woodD, 'wood');
  for (const i of [-1, 1]) for (const j of [-1, 1]) K.box(x + i * w / 2, y + h / 2, z + j * w / 2, 0.04, h, 0.04, { b: 0.008 });
  for (const yy of [b, t - 0.02]) for (const i of [-1, 1]) { K.box(x, y + yy, z + i * w / 2, w, 0.035, 0.035, { b: 0 }); K.box(x + i * w / 2, y + yy, z, 0.035, 0.035, w, { b: 0 }); }
  for (let k = 1; k < 4; k++) { const yy = y + b + ((t - b) * k) / 4; for (const i of [-1, 1]) { K.box(x, yy, z + i * (w / 2 - 0.005), w, 0.015, 0.015, { b: 0 }); K.box(x + i * (w / 2 - 0.005), yy, z, 0.015, 0.015, w, { b: 0 }); } }
  K.mat(0xe8a868, 'plain', F.lamp);
  const e = w / 2 - 0.015;
  for (let i = 0; i < 4; i++) { K.push(x, y, z, i * HP); K.grid(2, 3, (u, v) => [(u - 0.5) * e * 2, b + v * (t - b - 0.02), e, 0.75 + 0.45 * Math.sin(v * PI) * (0.6 + 0.4 * Math.sin(u * PI))]); K.pop(); }
  R.glow(x, y + (b + t) / 2, z, 0xffb060, 0.9 * (0.6 + h * 0.5), 0.32);
  if (light) R.lamp(x, y + h * 0.8 + 0.2, z + 0.3, 0xffb468, r, light);
}

/** Round paper lantern hanging from a bracket on the wall. */
export function chochin(R, x, y, reach = 0.6, drop = 0.4, col = 0xe8a060, light = 0.6) {
  const { K } = R;
  K.mat(C.woodD, 'wood'); K.box(x, y, 0.04, 0.1, 0.4, 0.08, { b: 0.01 }); K.box(x, y + 0.12, reach / 2 + 0.05, 0.06, 0.06, reach + 0.1, { b: 0.01 });
  K.beam([x, y - 0.15, 0.05], [x, y + 0.1, reach * 0.6], 0.04, 0.04, { b: 0 });
  const ph = K.R() * 6;
  R.mover(x, y + 0.1, reach, (k) => {
    k.mat(C.iron, 'plain'); k.rod([0, 0, 0], [0, -drop, 0], 0.01, 0.01, 4);
    const cy = -drop - 0.26, pr = [];
    for (let i = 0; i <= 12; i++) { const a = -1.15 + (i / 12) * 2.3; pr.push([Math.cos(a) * 0.24 * (i % 2 ? 1 : 0.97), Math.sin(a) * 0.27, (i % 2 ? 1.05 : 0.85) * (0.8 + 0.3 * Math.cos(a))]); }
    k.mat(col, 'plain', F.lamp); k.lathe(0, cy, 0, pr, 16, { crease: -1 });
    k.mat(C.woodD, 'wood'); for (const s of [-1, 1]) k.cyl(0, cy + s * 0.25 - 0.025, 0, 0.11, 0.11, 0.05, 12, { bottom: true });
    k.mat(0xc84a40, 'cloth'); k.cyl(0, cy - 0.45, 0, 0.03, 0.01, 0.18, 6, { b: 0 });
  }, (m, t) => { m.rotation.z = Math.sin(t * 0.9 + ph) * 0.03; m.rotation.x = Math.sin(t * 0.7 + ph) * 0.02; });
  R.glow(x, y - drop - 0.16, reach, 0xffb060, 0.9, 0.32);
  if (light) R.lamp(x, y - drop - 0.3, reach + 0.2, 0xffb468, 3.8, light);
}

export { f, F, mix, curve };
