import { QUALITY } from '../../../../../hd/shared.js';
import { mul, curve, sag, archPts, chamferRect } from '../../../../../hd/town/kit.js';
import { F } from '../../../../../hd/rooms/cozy/mat.js';
import * as f from '../../../../../hd/rooms/cozy/furn.js';

// Trophies, plush toys, treats and the chairman's armchair. Authored facing +Z.

const PI = Math.PI, HP = PI / 2, TAU = PI * 2;
export const GOLD = 0xe8b040, GOLD_D = 0xb07a28, SILVER = 0xd0d6e0, BRONZE = 0xc8804a, WINE = 0xa8283e, CREAM = 0xfbf0dc, INK = 0x3a2c38;
export const RIBBONS = [0x3a6ad0, 0xd83a48, 0xf0b830, 0x48a868, 0x9a5ac8, 0xf07aa8];
const q = (n, min = 6) => Math.max(min, Math.round(n * Math.min(1, Math.max(0.6, QUALITY.k))));
const gilt = (K, c = GOLD) => K.mat(c, 'plain', F.metal);
const soft = (K, c) => K.mat(c, 'cloth', F.velvet);
const china = (K, c = 0xfffaf2) => K.mat(c, 'plain', F.gloss);

export const starPts = (r, n = 5, k = 0.45, a0 = HP) => Array.from({ length: n * 2 }, (_, i) => { const a = a0 + (i / (n * 2)) * TAU, s = i % 2 ? r * k : r; return [Math.cos(a) * s, Math.sin(a) * s]; });
export function heartPts(r, n = 20) { return Array.from({ length: n }, (_, i) => { const t = (i / n) * TAU; return [(16 * Math.sin(t) ** 3 * r) / 16, ((13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) * r) / 16]; }); }
export function shape(K, pts, x, y, z, d, b = d * 0.3) { K.extrude(pts.map(([a, c]) => [x + a, y + c]), z, z + d, { b, back: false }); }

// ---------------------------------------------------------------- prizes
/** kind 0 cup, 1 star, 2 ball, 3 horseshoe. About 0.5 tall at s = 1. */
export function trophy(K, x, y, z, s = 1, kind = 0, col = GOLD) {
  K.push(x, y, z, 0, 0, 0, s);
  const n = s > 1.5 ? 20 : q(10, 8);
  K.mat(0x5a3428, 'wood', F.gloss); K.box(0, 0.05, 0, 0.2, 0.1, 0.2, { b: 0.015 }); K.box(0, 0.12, 0, 0.15, 0.05, 0.15, { b: 0.01 });
  gilt(K); K.box(0, 0.05, 0.102, 0.11, 0.045, 0.006, { b: 0 });
  gilt(K, col);
  K.lathe(0, 0.145, 0, [[0.06, 0], [0.05, 0.02], [0.02, 0.05], [0.035, 0.08], [0.018, 0.11], [0.03, 0.14]], n);
  if (kind === 0) {
    K.lathe(0, 0.28, 0, [[0.03, 0], [0.09, 0.05], [0.115, 0.13], [0.13, 0.2], [0.115, 0.2], [0.09, 0.1, 0.6], [0, 0.06, 0.5]], n);
    for (const e of [-1, 1]) K.tube(curve([[e * 0.11, 0.45, 0], [e * 0.19, 0.45, 0], [e * 0.17, 0.36, 0], [e * 0.07, 0.31, 0]], 8), 0.012, 5);
  } else if (kind === 1) K.extrude(starPts(0.14).map(([a, b]) => [a, b + 0.4]), -0.025, 0.025, { b: 0.015 });
  else if (kind === 2) { K.ball(0, 0.38, 0, 0.11, 0.11, 0.11, n, 8); gilt(K, mul(col, 0.55)); K.lathe(0, 0.37, 0, [[0.113, 0], [0.113, 0.02]], n); K.rod([0, 0.38, 0.1], [0, 0.38, 0.125], 0.035, 0.035, 8); }
  else { K.push(0, 0.4, 0, 0, 0, PI * 0.75); K.torus(0, 0, 0, 0.1, 0.028, 14, 6, PI * 1.5); K.pop(); }
  K.pop();
}

/** Prize rosette on a wall. */
export function rosette(K, x, y, z, r, col, col2 = CREAM) {
  for (const e of [-1, 1]) {
    K.mat(col, 'cloth', F.velvet); K.push(x + e * r * 0.25, y, z, 0, 0, e * 0.28);
    K.extrude([[-r * 0.28, 0], [r * 0.28, 0], [r * 0.28, -r * 2.1], [0, -r * 1.8], [-r * 0.28, -r * 2.1]], 0, 0.015, { b: 0, back: false });
    K.mat(col2, 'cloth'); K.box(0, -r * 1.1, 0.018, r * 0.14, r * 1.3, 0.005, { b: 0 });
    K.pop();
  }
  K.mat(col, 'cloth', F.velvet); shape(K, starPts(r, q(14, 10), 0.82), x, y, z + 0.01, 0.03, 0.01);
  K.mat(col2, 'cloth', F.velvet); shape(K, starPts(r * 0.72, q(12, 8), 0.82, 0.2), x, y, z + 0.035, 0.02, 0.008);
  gilt(K); K.rod([x, y, z + 0.05], [x, y, z + 0.075], r * 0.42, r * 0.4, 12, { b: 0.01 });
}
export function medal(K, x, y, z, r, col, metal = GOLD) {
  K.mat(col, 'cloth'); for (const e of [-1, 1]) K.rbox(x + e * r * 0.6, y + r * 1.8, z + 0.01, r * 0.7, r * 2.6, 0.01, 0, 0, -e * 0.35, { b: 0 });
  gilt(K, metal); K.rod([x, y, z], [x, y, z + 0.03], r, r, 14, { b: 0.01 });
  gilt(K, mul(metal, 1.15)); shape(K, starPts(r * 0.6), x, y, z + 0.03, 0.01, 0);
}

// ---------------------------------------------------------------- plushies
const eyes = (K, y, z, dx, r = 0.028, c = INK) => { for (const s of [-1, 1]) { china(K, c); K.ball(s * dx, y, z, r * 0.85, r * 1.1, r * 0.5, 8, 6, { ao: 0 }); china(K, 0xffffff); K.ball(s * dx - r * 0.25, y + r * 0.4, z + r * 0.4, r * 0.3, r * 0.3, r * 0.2, 5, 3, { ao: 0 }); } };
const cheeks = (K, y, z, dx, c = 0xf07a8a, r = 0.035) => { soft(K, c); for (const s of [-1, 1]) K.ball(s * dx, y, z, r, r * 0.8, r * 0.4, 8, 5, { ao: 0 }); };
const ear = (K, a, b, r, c, tip) => {
  soft(K, c); K.rod(a, b, r, r * 0.15, 8);
  if (tip) { soft(K, tip); const m = a.map((v, i) => v + (b[i] - v) * 0.62); K.rod(m, b, r * 0.5, r * 0.12, 8); }
};
const feet = (K, c, dx = 0.1, z = 0.1, r = 0.06) => { soft(K, c); for (const s of [-1, 1]) K.ball(s * dx, r * 0.7, z, r, r * 0.75, r * 1.3, 8, 6); };
const arms = (K, c, y = 0.2, dx = 0.16) => { soft(K, c); for (const s of [-1, 1]) { K.push(s * dx, y, 0.05, 0, 0, s * 0.6); K.ball(0, 0, 0, 0.045, 0.08, 0.05, 8, 6); K.pop(); } };

/** Seated plush about 0.5 tall. 0 Pikachu 1 Clefairy 2 Jigglypuff 3 Psyduck 4 Eevee 5 Snorlax 6 Ponyta 7 Seel */
export function plush(K, kind, x, y, z, s = 1, ry = 0) {
  K.push(x, y, z, ry, 0, 0, s);
  const n = s > 2 ? 24 : q(14, 10), m = s > 2 ? 16 : q(10, 7), B = (c, a, b, d, rx, ry2, rz) => { soft(K, c); K.ball(a, b, d, rx, ry2, rz, n, m, { ao: 0.3 }); };
  switch (kind % 8) {
    case 0: {
      const c = 0xf8c830; B(c, 0, 0.16, 0, 0.16, 0.17, 0.14); B(c, 0, 0.38, 0.02, 0.19, 0.16, 0.16); feet(K, c); arms(K, c);
      for (const e of [-1, 1]) ear(K, [e * 0.09, 0.48, 0], [e * 0.2, 0.7, -0.02], 0.05, c, INK);
      eyes(K, 0.4, 0.165, 0.075); cheeks(K, 0.34, 0.14, 0.12, 0xe8402e, 0.04);
      soft(K, c); K.push(0.08, 0.12, -0.13, -0.6); K.extrude([[0, 0], [0.08, 0.02], [0.14, 0.14], [0.1, 0.16], [0.24, 0.26], [0.2, 0.28], [0.36, 0.46], [0.2, 0.48], [0.1, 0.3], [0.13, 0.27], [0.04, 0.16], [0.07, 0.13]], -0.015, 0.015, { b: 0.01 }); K.pop();
      break;
    }
    case 1: case 2: {
      const c = kind % 8 === 1 ? 0xf6a8b8 : 0xf8b8d4; B(c, 0, 0.22, 0, 0.24, 0.22, 0.21); feet(K, c, 0.11, 0.12); arms(K, c, 0.2, 0.23);
      for (const e of [-1, 1]) ear(K, [e * 0.12, 0.36, 0], [e * 0.22, 0.5, 0], 0.07, c, kind % 8 === 1 ? 0x7a4a3a : INK);
      soft(K, c); K.ball(0.02, 0.43, 0.08, 0.08, 0.06, 0.07, 10, 6); K.ball(0.05, 0.4, 0.15, 0.05, 0.05, 0.04, 8, 6);
      if (kind % 8 === 2) { for (const e of [-1, 1]) { china(K, 0xffffff); K.ball(e * 0.09, 0.25, 0.185, 0.06, 0.065, 0.03, 10, 6, { ao: 0 }); } eyes(K, 0.25, 0.21, 0.09, 0.045, 0x2a90c0); }
      else { eyes(K, 0.26, 0.2, 0.09); cheeks(K, 0.2, 0.18, 0.14); for (const e of [-1, 1]) { soft(K, c); K.push(e * 0.15, 0.28, -0.16, 0, 0, -e * 0.6); K.ball(0, 0.06, 0, 0.05, 0.1, 0.02, 8, 5); K.pop(); } }
      break;
    }
    case 3: {
      const c = 0xf4c048; B(c, 0, 0.16, 0, 0.17, 0.17, 0.15); B(c, 0, 0.39, 0.01, 0.19, 0.17, 0.17); feet(K, 0xf8e4a8);
      soft(K, 0xf8e4a8); K.ball(0, 0.34, 0.17, 0.11, 0.045, 0.08, 10, 6);
      for (const e of [-1, 1]) { china(K, 0xffffff); K.ball(e * 0.08, 0.43, 0.155, 0.04, 0.04, 0.02, 8, 6, { ao: 0 }); soft(K, c); K.ball(e * 0.19, 0.36, 0.04, 0.05, 0.09, 0.06, 8, 6); }
      eyes(K, 0.43, 0.175, 0.08, 0.012);
      K.mat(INK); for (const e of [-1, 0, 1]) K.rod([e * 0.02, 0.54, 0], [e * 0.07, 0.65, 0], 0.01, 0.006, 4);
      break;
    }
    case 4: {
      const c = 0xb87a48, w = 0xf8e8c4; B(c, 0, 0.16, 0, 0.14, 0.16, 0.14); B(c, 0, 0.38, 0.03, 0.18, 0.15, 0.15); feet(K, c, 0.08);
      soft(K, w); for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU; K.ball(Math.cos(a) * 0.13, 0.25, Math.sin(a) * 0.12, 0.07, 0.06, 0.07, 7, 5); }
      for (const e of [-1, 1]) ear(K, [e * 0.1, 0.46, 0], [e * 0.26, 0.66, -0.03], 0.065, c);
      eyes(K, 0.39, 0.165, 0.075, 0.035, 0x4a2a20);
      soft(K, c); K.push(0.12, 0.15, -0.15, 0, -0.5, -0.7); K.ball(0, 0.08, 0, 0.08, 0.15, 0.08, 10, 6); soft(K, w); K.ball(0, 0.2, 0, 0.06, 0.07, 0.06, 8, 5); K.pop();
      break;
    }
    case 5: {
      const c = 0x3c6c7c, w = 0xf4e2bc; B(c, 0, 0.22, 0, 0.3, 0.25, 0.25); B(w, 0, 0.2, 0.1, 0.23, 0.19, 0.17); B(c, 0, 0.46, 0.02, 0.19, 0.14, 0.16); B(w, 0, 0.44, 0.1, 0.15, 0.1, 0.1);
      for (const e of [-1, 1]) { ear(K, [e * 0.1, 0.55, 0], [e * 0.15, 0.65, 0], 0.05, c); K.mat(INK); K.box(e * 0.06, 0.47, 0.198, 0.05, 0.01, 0.01, { b: 0 }); soft(K, w); K.ball(e * 0.17, 0.08, 0.2, 0.09, 0.09, 0.06, 10, 6); soft(K, 0xb08a68); K.ball(e * 0.17, 0.08, 0.255, 0.045, 0.045, 0.01, 8, 4); soft(K, c); K.ball(e * 0.28, 0.27, 0.05, 0.07, 0.12, 0.08, 8, 6); }
      break;
    }
    case 6: {
      const c = 0xfaf0d4; B(c, 0, 0.18, -0.03, 0.14, 0.15, 0.18); B(c, 0, 0.42, 0.08, 0.13, 0.13, 0.13); B(c, 0, 0.38, 0.2, 0.08, 0.07, 0.09);
      soft(K, c); K.rod([0, 0.22, 0.05], [0, 0.38, 0.08], 0.09, 0.08, 8);
      for (const e of [-1, 1]) { soft(K, c); K.rod([e * 0.07, 0.2, 0.1], [e * 0.08, 0.04, 0.16], 0.045, 0.04, 8); soft(K, 0x6a5a68); K.cyl(e * 0.08, 0, 0.165, 0.045, 0.042, 0.04, 8); ear(K, [e * 0.07, 0.5, 0.05], [e * 0.1, 0.62, 0.03], 0.035, c); }
      eyes(K, 0.45, 0.19, 0.07, 0.025, 0x6a2a20);
      [[0, 0.55, 0.08, 0.07], [0, 0.52, -0.02, 0.08], [0, 0.44, -0.08, 0.08], [0, 0.35, -0.1, 0.07], [0, 0.25, -0.24, 0.08], [0, 0.18, -0.32, 0.07]].forEach(([a, b, d, r], i) => {
        soft(K, i % 2 ? 0xffa030 : 0xf05a28); K.ball(a, b, d, r, r, r, 8, 6); K.rod([a, b, d], [a, b + r * 1.3, d - r * 1.2], r * 0.8, 0.01, 7);
        soft(K, 0xffd850); K.ball(a, b + r * 0.3, d + r * 0.5, r * 0.5, r * 0.5, r * 0.5, 6, 4);
      });
      break;
    }
    default: {
      const c = 0xf2f4fa; B(c, 0, 0.15, -0.05, 0.17, 0.15, 0.24); B(c, 0, 0.32, 0.1, 0.16, 0.15, 0.15);
      for (const e of [-1, 1]) { soft(K, 0xffffff); K.ball(e * 0.04, 0.28, 0.24, 0.05, 0.04, 0.04, 8, 5); soft(K, c); K.push(e * 0.17, 0.06, 0.08, e * 0.5); K.ball(0, 0, 0, 0.09, 0.03, 0.06, 8, 5); K.pop(); K.push(e * 0.07, 0.1, -0.3, -e * 0.5); K.ball(0, 0, 0, 0.06, 0.03, 0.09, 8, 5); K.pop(); }
      soft(K, 0xf07a8a); K.ball(0, 0.23, 0.25, 0.03, 0.035, 0.015, 8, 5);
      ear(K, [0, 0.45, 0.12], [0, 0.56, 0.15], 0.03, 0xffffff); eyes(K, 0.36, 0.235, 0.07);
    }
  }
  K.pop();
}

// ---------------------------------------------------------------- tea and treats
export function teacup(K, x, y, z, col = 0xf08aa0, ry = 0) {
  K.push(x, y, z, ry);
  china(K); K.lathe(0, 0, 0, [[0.06, 0], [0.12, 0.02], [0.115, 0.025], [0, 0.012]], 14);
  gilt(K); K.lathe(0, 0.018, 0, [[0.121, 0], [0.121, 0.008]], 14);
  china(K); K.lathe(0, 0.012, 0, [[0.035, 0], [0.04, 0.015], [0.07, 0.05], [0.078, 0.1], [0.07, 0.1], [0.065, 0.08]], 12);
  K.torus(0.085, 0.07, 0, 0.025, 0.008, 8, 4);
  china(K, col); K.lathe(0, 0.07, 0, [[0.075, 0], [0.079, 0.025]], 12);
  china(K, 0xb0602a); K.lathe(0, 0.095, 0, [[0.068, 0], [0, 0]], 12);
  K.pop();
}
export function fancyPot(K, x, y, z, col = 0xf08aa0, s = 1.3, ry = 0) {
  f.teapot(K, x, y, z, 0xfffaf2, s, ry);
  K.push(x, y, z, ry, 0, 0, s);
  china(K, col); K.lathe(0, 0.07, 0, [[0.164, 0], [0.166, 0.03], [0.163, 0.055]], 14);
  gilt(K); K.ball(0, 0.265, 0, 0.035, 0.035, 0.035, 8, 6); K.lathe(0, 0.195, 0, [[0.108, 0], [0.1, 0.015]], 14);
  K.pop();
}
function cupcake(K, x, y, z, c, s = 1) {
  K.push(x, y, z, 0, 0, 0, s);
  K.mat(0x7ab8e0, 'cloth'); K.cyl(0, 0, 0, 0.04, 0.055, 0.06, 8, { b: 0 });
  K.mat(c, 'plain'); K.lathe(0, 0.055, 0, [[0.06, 0], [0.062, 0.02], [0.04, 0.035], [0.042, 0.05], [0.02, 0.07], [0, 0.09]], 8);
  china(K, 0xd8202e); K.ball(0, 0.15, 0, 0.016, 0.016, 0.016, 6, 4);
  K.pop();
}
function macaron(K, x, y, z, c) { K.mat(c); K.ball(x, y + 0.012, z, 0.035, 0.013, 0.035, 8, 4); K.ball(x, y + 0.036, z, 0.035, 0.013, 0.035, 8, 4); K.mat(0xfff6e8); K.cyl(x, y + 0.018, z, 0.03, 0.03, 0.012, 8, { b: 0, top: false }); }
const SWEETS = [0xf8a0b8, 0xa8e0b8, 0xf8e090, 0xc8b0f0, 0xa8d0f8];
/** Three-tier afternoon tea stand. */
export function cakeStand(K, x, y, z) {
  K.push(x, y, z);
  gilt(K); K.cyl(0, 0, 0, 0.015, 0.015, 0.62, 6); K.torus(0, 0.66, 0, 0.04, 0.01, 10, 4);
  [[0.3, 0.06], [0.23, 0.28], [0.16, 0.48]].forEach(([r, h], t) => {
    f.plate(K, 0, h, 0, r); gilt(K); K.lathe(0, h + 0.028, 0, [[r * 1.01, 0], [r * 1.01, 0.01]], 16);
    const n = [7, 5, 3][t];
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + t, px = Math.cos(a) * r * 0.62, pz = Math.sin(a) * r * 0.62;
      if (t === 0) { K.push(px, h + 0.02, pz, -a); K.mat(0xf8ecd0); K.extrude([[-0.05, 0], [0.05, 0], [0, 0.08]], -0.04, 0.04, { b: 0.005 }); K.mat(i % 2 ? 0x80c060 : 0xf08080); K.box(0, 0.03, 0, 0.07, 0.012, 0.085, { b: 0 }); K.pop(); }
      else if (t === 1) cupcake(K, px, h + 0.02, pz, SWEETS[i % 5], 0.85);
      else macaron(K, px, h + 0.02, pz, SWEETS[(i + 2) % 5]);
    }
  });
  K.pop();
}
/** A two-tier celebration cake crowned with a Poké Ball. */
export function cake(K, x, y, z) {
  K.push(x, y, z);
  china(K); K.lathe(0, 0, 0, [[0.12, 0], [0.05, 0.04], [0.04, 0.1], [0.34, 0.13], [0.34, 0.15], [0, 0.15]], 20);
  K.mat(0xfff4e4); K.cyl(0, 0.15, 0, 0.28, 0.28, 0.18, 20, { b: 0.03 });
  K.mat(0xf8a8c0); K.cyl(0, 0.29, 0, 0.285, 0.28, 0.06, 20, { b: 0.03 });
  for (let i = 0; i < 14; i++) { const a = (i / 14) * TAU; K.ball(Math.cos(a) * 0.28, 0.28 - (i % 2) * 0.03, Math.sin(a) * 0.28, 0.035, 0.05, 0.035, 6, 4); }
  K.mat(0xfff4e4); K.cyl(0, 0.35, 0, 0.18, 0.18, 0.15, 18, { b: 0.03 });
  for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; china(K, 0xe0283a); K.ball(Math.cos(a) * 0.235, 0.38, Math.sin(a) * 0.235, 0.03, 0.038, 0.03, 7, 5); }
  f.pokeball(K, 0, 0.49, 0, 0.1);
  K.pop();
}
export function cookies(K, x, y, z) {
  f.plate(K, x, y, z, 0.22);
  for (let i = 0; i < 7; i++) {
    const a = i * 1.26, r = i < 5 ? 0.11 : 0.04, h = y + 0.02 + (i < 5 ? 0 : 0.025), px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r;
    K.mat(K.vary(0xd89a50, 0.1)); K.cyl(px, h, pz, 0.06, 0.058, 0.022, 10, { b: 0.008 });
    K.mat(0x5a3424); for (let j = 0; j < 3; j++) K.box(px + Math.cos(j * 2.1 + i) * 0.03, h + 0.023, pz + Math.sin(j * 2.1 + i) * 0.03, 0.018, 0.008, 0.018, { b: 0 });
  }
}
export function donuts(K, x, y, z) {
  f.plate(K, x, y, z, 0.22);
  for (let i = 0; i < 4; i++) {
    const a = i * 2.1, r = i < 3 ? 0.1 : 0;
    K.push(x + Math.cos(a) * r, y + 0.05 + (i < 3 ? 0 : 0.06), z + Math.sin(a) * r, 0, HP);
    K.mat(0xd8a060); K.torus(0, 0, 0, 0.055, 0.032, 12, 6);
    china(K, [0xf88ab0, 0x7a4a34, 0xfff0f4, 0xa8e0c0][i]); K.push(0, 0, -0.012, 0, 0, 0, [1, 1, 0.8]); K.torus(0, 0, 0, 0.055, 0.034, 12, 6); K.pop();
    K.pop();
  }
}
export { cupcake };

// ---------------------------------------------------------------- furniture
/** The chairman's overstuffed wingback armchair. */
export function armchair(K) {
  const V = 0x9a2a40, V2 = mul(V, 0.8);
  for (const a of [-1, 1]) for (const b of [-1, 1]) { gilt(K); K.lathe(a * 0.6, 0, b * 0.42, [[0.05, 0], [0.08, 0.05], [0.05, 0.1], [0.09, 0.2], [0.07, 0.25]], 10); }
  soft(K, V2); K.box(0, 0.36, 0, 1.4, 0.28, 1.05, { b: 0.08, ao: 0.2 });
  gilt(K); K.box(0, 0.25, 0, 1.44, 0.05, 1.09, { b: 0.02 });
  f.cushion(K, 0, 0.58, 0.08, 1.0, 0.22, 0.9, V, 0.2);
  const back = (w, h, y) => archPts(w, h, 0.32, 12).map(([a, b]) => [a, b + y]);
  gilt(K); K.extrude(back(1.42, 1.36, 0.38), -0.56, -0.46, { b: 0.03 });
  soft(K, V); K.extrude(back(1.32, 1.3, 0.4), -0.52, -0.26, { b: 0.09 });
  for (let j = 0; j < 3; j++) for (let i = -2; i <= 2; i++) {
    const bx = i * 0.24 + (j % 2) * 0.12; if (Math.abs(bx) > 0.5) continue;
    gilt(K); K.ball(bx, 0.95 + j * 0.24, -0.255, 0.025, 0.025, 0.015, 6, 4);
  }
  gilt(K); shape(K, starPts(0.16, 8, 0.65), 0, 1.78, -0.56, 0.08);
  for (const s of [-1, 1]) {
    soft(K, V); K.push(s * 0.66, 0, -0.2, s * 0.25); K.box(0, 1.12, -0.05, 0.18, 0.8, 0.52, { b: 0.08 }); K.pop();
    K.box(s * 0.62, 0.62, 0.05, 0.26, 0.4, 1.0, { b: 0.09, ao: 0.2 });
    K.rod([s * 0.64, 0.86, -0.4], [s * 0.64, 0.86, 0.56], 0.16, 0.16, 12);
    gilt(K); K.rod([s * 0.64, 0.86, 0.56], [s * 0.64, 0.86, 0.59], 0.08, 0.07, 12);
    for (let i = 0; i < 5; i++) K.ball(s * 0.755, 0.6, -0.3 + i * 0.18, 0.015, 0.015, 0.015, 5, 3);
  }
  f.pillow(K, 0.08, 0.88, -0.12, 0.5, 0.42, 0.2, 0xf0c050, 0.15, -0.3, 0.1, CREAM);
}

/** Ornate gilded frame around a w x h opening centred at (x, y). */
export function grandFrame(K, x, y, w, h) {
  const loop = (o, z) => { const a = w / 2 + o, b = h / 2 + o; return [[x - a, y - b, z], [x + a, y - b, z], [x + a, y + b, z], [x - a, y + b, z], [x - a, y - b, z]]; };
  K.mat(0x4a2a20, 'wood'); K.box(x, y, 0.04, w + 0.7, h + 0.7, 0.08, { b: 0.02, skip: 'z' });
  gilt(K, GOLD_D); K.sweep(loop(0.22, 0.1), chamferRect(0.42, 0.16, 0.05), { up: [0, 0, 1], cap: false });
  gilt(K); K.sweep(loop(0.27, 0.18), [[-0.13, 0], [-0.09, 0.09], [0, 0.13], [0.09, 0.09], [0.13, 0]], { up: [0, 0, 1], cap: false });
  gilt(K, 0xf4cc60); K.sweep(loop(0.05, 0.14), [[-0.05, 0], [-0.03, 0.05], [0.03, 0.05], [0.05, 0]], { up: [0, 0, 1], cap: false });
  // beading
  gilt(K, 0xf4cc60);
  const st = QUALITY.low ? 0.3 : 0.16;
  for (let i = -w / 2; i <= w / 2; i += st) for (const s of [-1, 1]) K.ball(x + i, y + s * (h / 2 + 0.13), 0.19, 0.03, 0.03, 0.03, 5, 3);
  for (let i = -h / 2; i <= h / 2; i += st) for (const s of [-1, 1]) K.ball(x + s * (w / 2 + 0.13), y + i, 0.19, 0.03, 0.03, 0.03, 5, 3);
  // corner cartouches
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
    const cx = x + sx * (w / 2 + 0.22), cy = y + sy * (h / 2 + 0.22);
    gilt(K); shape(K, starPts(0.36, 8, 0.7), cx, cy, 0.17, 0.14);
    china(K, 0xd0283a); K.ball(cx, cy, 0.32, 0.1, 0.1, 0.06, 10, 6);
    gilt(K);
    for (const [dx, dy] of [[-sx, 0], [0, -sy]]) K.tube(curve([[cx, cy, 0.24], [cx + dx * 0.35 + sx * 0.1 * !dx, cy + dy * 0.35 + sy * 0.1 * !dy, 0.26], [cx + dx * 0.6, cy + dy * 0.6, 0.26], [cx + dx * 0.7 - sx * 0.08 * !dx, cy + dy * 0.7 - sy * 0.08 * !dy, 0.26]], 8), (t) => 0.05 - t * 0.03, 6);
  }
  // laurel sprays along the top rail
  for (const s of [-1, 1]) for (let i = 0; i < 6; i++) {
    gilt(K, i % 2 ? GOLD : 0xf4cc60);
    K.push(x + s * (0.3 + i * 0.24), y + h / 2 + 0.3, 0.3, 0, 0, s * (i % 2 ? 0.5 : -0.5)); K.ball(0, 0, 0, 0.14, 0.06, 0.05, 8, 5); K.pop();
  }
  gilt(K); shape(K, starPts(0.3, 8, 0.7), x, y + h / 2 + 0.3, 0.28, 0.1);
  china(K, 0xd0283a); K.ball(x, y + h / 2 + 0.3, 0.4, 0.1, 0.1, 0.06, 10, 6);
}

/** Velvet swag and side drapes framing the portrait. */
export function drapes(R, x, top, w, drop) {
  const { C, K } = R, col = 0xb02a40;
  for (const s of [-1, 1]) {
    C.mat(col, 'cloth', F.cloth); C.phase = s;
    C.swayFn = (a, b) => Math.max(0, (top - b) / drop - 0.6) * 0.08;
    C.grid(q(18, 10), 14, (u, v) => {
      const pinch = v < 0.62 ? 1 - 0.6 * (v / 0.62) ** 1.5 : 0.4 + 0.35 * ((v - 0.62) / 0.38);
      const fold = Math.sin(u * TAU * 4);
      return [x + s * (w / 2 + 0.35 - u * 0.9 * pinch), top - v * drop, 0.5 + fold * 0.08, 0.8 + fold * 0.25];
    }, { su: 1, sv: drop });
    C.swayFn = null;
    gilt(K); K.box(x + s * (w / 2 + 0.17), top - 0.62 * drop, 0.52, 0.46, 0.08, 0.22, { b: 0.03 });
    K.lathe(x + s * (w / 2 - 0.05), top - 0.62 * drop - 0.35, 0.64, [[0.06, 0], [0.03, 0.15], [0.04, 0.2], [0.01, 0.35]], 8);
  }
  const n = 3, span = w + 0.8;
  for (let i = 0; i < n; i++) {
    const x0 = x - span / 2 + (i * span) / n;
    C.mat(col, 'cloth', F.cloth);
    C.grid(14, 6, (u, v) => { const d = Math.sin(u * PI); return [x0 + (u * span) / n, top + 0.1 - v * (0.1 + 0.3 * d), 0.62 + Math.sin(v * 12) * 0.025 + d * 0.05, 0.85 + Math.sin(v * 12) * 0.15]; });
    gilt(K); K.tube(sag([x0, top, 0.65], [x0 + span / n, top, 0.65], 0.3, 10).map(([a, b, c], j) => [a, b, c + Math.sin((j / 10) * PI) * 0.06]), 0.025, 5);
  }
  gilt(K); K.rod([x - span / 2 - 0.15, top + 0.12, 0.58], [x + span / 2 + 0.15, top + 0.12, 0.58], 0.05, 0.05, 8);
  for (const s of [-1, 1]) K.ball(x + s * (span / 2 + 0.2), top + 0.12, 0.58, 0.1, 0.1, 0.1, 10, 6);
}

/** Bunch of balloons tied at the origin. */
export function balloons(K, n = 5, h = 2.2, cols = RIBBONS) {
  gilt(K); K.cyl(0, 0, 0, 0.12, 0.08, 0.12, 10);
  K.phase = K.R();
  for (let i = 0; i < n; i++) {
    const a = i * 2.4, r = i ? 0.28 : 0, bx = Math.cos(a) * r, bz = Math.sin(a) * r, by = h + (i ? -0.15 - (i % 2) * 0.25 : 0.15);
    K.swayFn = (px, py) => (py / h) * 0.06;
    K.mat(0xf8f4ec); K.tube([[0, 0.1, 0], [bx * 0.5, by * 0.5, bz * 0.5], [bx, by - 0.28, bz]], 0.006, 3);
    const c = cols[i % cols.length]; china(K, c);
    K.lathe(bx, by - 0.3, bz, [[0.03, 0], [0.01, 0.04], [0.12, 0.1], [0.2, 0.22], [0.21, 0.32], [0.16, 0.45], [0.08, 0.51], [0, 0.52]], q(14, 8), { crease: -1 });
    K.swayFn = null;
  }
}

/** Glass-fronted trophy cabinet. */
export function vitrine(R, w, h, d = 0.6, seed = 0) {
  const { K, G } = R, wood = 0x7a3e2c, base = 0.75;
  f.cabinet(K, w, base, d, wood, { n: Math.round(w / 0.7), top: mul(wood, 1.2) });
  soft(K, 0x6a2c40); K.box(0, (h + base) / 2, -d / 2 + 0.04, w - 0.1, h - base, 0.06, { b: 0 });
  K.mat(wood, 'wood');
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) K.box(sx * (w / 2 - 0.05), (h + base) / 2, sz * (d / 2 - 0.05), 0.1, h - base, 0.1, { b: 0.02 });
  K.box(0, h + 0.06, 0, w + 0.12, 0.14, d + 0.1, { b: 0.03 });
  K.extrude(archPts(w * 0.7, 0.35, 0.3, 10).map(([a, b]) => [a, b + h + 0.12]), d / 2 - 0.1, d / 2, { b: 0.02 });
  gilt(K); K.box(0, h - 0.03, d / 2 + 0.01, w + 0.04, 0.04, 0.03, { b: 0.01 }); shape(K, starPts(0.13), 0, h + 0.28, d / 2, 0.04);
  const rows = 3, rh = (h - base) / rows, per = Math.max(2, Math.floor(w / 0.55));
  for (let r = 0; r < rows; r++) {
    const y = base + r * rh;
    if (r) { K.mat(0xc89a68, 'wood'); K.box(0, y - 0.015, 0, w - 0.16, 0.03, d - 0.14, { b: 0 }); }
    for (let i = 0; i < per; i++) {
      const k = r * per + i + seed, x = ((i + 0.5) / per - 0.5) * (w - 0.3);
      trophy(K, x, y, 0.02, (rh / 0.62) * (0.85 + ((k * 7) % 3) * 0.1), k % 4, [GOLD, GOLD, SILVER, GOLD, BRONZE][k % 5]);
    }
  }
  K.mat(0xffd890, 'plain', F.lamp); K.box(0, h - 0.03, 0.1, w - 0.4, 0.03, 0.06, { b: 0 });
  G.mat(0xd8ecff); G.box(0, (h + base) / 2, 0, w - 0.1, h - base, d - 0.1, { b: 0, skip: 'yYz' });
  R.glow(0, h * 0.65, d / 2, w * 0.6, 0xffc070, 0.12);
}

/** Brass stanchions joined by a velvet rope. */
export function stanchions(K, pts) {
  for (const [x, z] of pts) { gilt(K); K.lathe(x, 0, z, [[0.16, 0], [0.15, 0.04], [0.04, 0.08], [0.03, 0.9], [0.05, 0.92]], 10); K.ball(x, 0.98, z, 0.06, 0.06, 0.06, 10, 6); }
  soft(K, WINE); for (let i = 0; i < pts.length - 1; i++) K.tube(sag([pts[i][0], 0.9, pts[i][1]], [pts[i + 1][0], 0.9, pts[i + 1][1]], 0.22, 8), 0.03, 6);
}

export function bunting(R, a, b, drop, n, cols = RIBBONS) {
  const { K, C } = R; K.mat(0xf0e0c0); K.tube(sag(a, b, drop, 12), 0.012, 3);
  const dx = b[0] - a[0], dz = b[2] - a[2], L = Math.hypot(dx, dz), ux = dx / L, uz = dz / L, hw = Math.min(0.17, (L / n) * 0.42);
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n, x = a[0] + dx * t, y = a[1] + (b[1] - a[1]) * t - drop * 4 * t * (1 - t), z = a[2] + dz * t;
    C.mat(cols[i % cols.length], 'cloth', F.cloth); C.phase = C.R(); C.swayFn = (px, py) => Math.max(0, y - py) * 0.2;
    C.grid(1, 3, (u, v) => { const o = (u - 0.5) * 2 * hw * (1 - v * 0.97); return [x + ux * o, y - v * 0.38, z + uz * o]; });
    C.swayFn = null;
  }
}

export function pouf(K, col) {
  soft(K, col); K.lathe(0, 0, 0, [[0.3, 0, 0.7], [0.4, 0.1], [0.42, 0.25], [0.36, 0.4], [0.15, 0.44], [0, 0.42, 0.8]], 18, { crease: 0 });
  gilt(K); K.ball(0, 0.43, 0, 0.04, 0.02, 0.04, 8, 4);
}

/** Low tea table with a few treats. */
export function sideTea(K) {
  f.roundTable(K, 0.55, 0.55, 0x8a4a30);
  teacup(K, -0.25, 0.55, 0.15, 0x5a90d0, 1); teacup(K, 0.25, 0.55, 0.2, 0xe8607a, 2.5);
  K.push(0, 0.55, -0.18, 0, 0, 0, 0.9); cookies(K, 0, 0, 0); K.pop();
}
