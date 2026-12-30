import { mul, mix, curve, roundRect } from '../../../../../hd/town/kit.js';
import { PAL, stoneWall, flower } from '../../../../../hd/town/parts.js';
import { F } from '../../../../../hd/rooms/cozy/mat.js';
import * as f from '../../../../../hd/rooms/cozy/furn.js';
import { hring } from '../../../../../hd/rooms/cozy/science.js';
import { PAINT } from './art.js';

// Lodge furniture and safari curios. Authored at the origin, facing +Z.
const HP = Math.PI / 2;
export const OAK = 0x9a6440, OAK_D = 0x6e4430, OAK_L = 0xc08a58, OLIVE = 0x6f7f48, KHAKI = 0xc8b080, RUST = 0xb85a34, LEATHER = 0x8a4a2e, IVORY = 0xf2e6c8, SAFARI = 0x7a8a48;
export const BOOKS = [0x8a4a30, 0x5a6a38, 0xb8863a, 0x3f6a68, 0x7a3a3a, 0xd8c8a0, 0x4a5a78, 0xa8603a];
const brass = (K) => K.mat(PAL.brass, 'plain', F.metal);
const shield = (w, h) => [[-w / 2, h / 2], [w / 2, h / 2], [w / 2, 0], [w * 0.3, -h * 0.35], [0, -h / 2], [-w * 0.3, -h * 0.35], [-w / 2, 0]];

// ---------- trophies ----------
function plaque(K, x, y, z, w, h) {
  K.push(x, y, z);
  K.mat(OAK_D, 'wood'); K.extrude(shield(w, h), 0, 0.08, { b: 0.03, back: false });
  K.mat(OAK, 'wood'); K.extrude(shield(w * 0.84, h * 0.84), 0.06, 0.11, { b: 0.02, back: false });
  brass(K); K.box(0, -h * 0.3, 0.12, w * 0.36, h * 0.08, 0.02, { b: 0.005 });
  K.pop();
}
/** Carved wooden Tauros head on a shield. */
export function bullTrophy(K, x, y, z = 0, s = 1) {
  K.push(x, y, z, 0, 0, 0, s);
  plaque(K, 0, 0, 0, 1.0, 1.25);
  K.mat(0x7a4e34, 'wood'); K.ball(0, 0.12, 0.3, 0.36, 0.4, 0.28, 12, 8, { wob: 0.12 });
  for (let i = 0; i < 9; i++) { const a = (i / 9) * 6.283; K.ball(Math.cos(a) * 0.3, 0.12 + Math.sin(a) * 0.33, 0.36, 0.13, 0.13, 0.12, 7, 5); }
  K.mat(0xc08a58, 'wood'); K.ball(0, 0.1, 0.52, 0.24, 0.26, 0.26, 12, 8); K.ball(0, -0.08, 0.72, 0.17, 0.14, 0.16, 10, 8);
  K.mat(0x4a3028, 'plain'); for (const d of [-1, 1]) { K.ball(d * 0.07, -0.06, 0.87, 0.03, 0.025, 0.02, 6, 4); K.ball(d * 0.15, 0.16, 0.72, 0.035, 0.04, 0.03, 6, 4); }
  K.mat(0x9a9088, 'stone'); for (const d of [-1, 0, 1]) K.ball(d * 0.08, 0.3, 0.66, 0.035, 0.035, 0.03, 6, 4);
  K.mat(IVORY, 'plain', F.gloss);
  for (const d of [-1, 1]) K.tube(curve([[d * 0.18, 0.26, 0.5], [d * 0.45, 0.3, 0.5], [d * 0.6, 0.5, 0.58], [d * 0.55, 0.68, 0.66]], 8), (t) => 0.08 - t * 0.07, 8);
  K.mat(0xc08a58, 'wood'); for (const d of [-1, 1]) K.ball(d * 0.3, 0.12, 0.5, 0.12, 0.06, 0.05, 8, 5);
  K.pop();
}
/** Mounted shed horn. */
export function hornTrophy(K, x, y, z = 0, s = 1, col = 0xd8d0c0) {
  K.push(x, y, z, 0, 0, 0, s);
  plaque(K, 0, 0, 0, 0.6, 0.75);
  K.mat(0x8a8894, 'stone'); K.ball(0, 0.05, 0.14, 0.18, 0.18, 0.08, 10, 6);
  K.mat(col, 'plain', F.gloss);
  K.tube(curve([[0, 0.05, 0.15], [0, 0.08, 0.4], [0, 0.25, 0.58], [0, 0.45, 0.62]], 14), (t) => (0.13 * (1 - t) + 0.01) * (1 + 0.12 * Math.sin(t * 40)), 10);
  K.pop();
}
/** Crossed tusks over a shield. */
export function tuskTrophy(K, x, y, z = 0, s = 1) {
  K.push(x, y, z, 0, 0, 0, s);
  plaque(K, 0, 0, 0, 0.8, 1.0);
  K.mat(IVORY, 'plain', F.gloss);
  for (const d of [-1, 1]) K.tube(curve([[d * -0.45, -0.4, 0.18 + d * 0.03], [d * -0.1, -0.05, 0.2 + d * 0.03], [d * 0.35, 0.25, 0.2 + d * 0.03], [d * 0.55, 0.65, 0.18 + d * 0.03]], 10), (t) => 0.09 - t * 0.08, 8, { cap: true });
  brass(K); K.ball(0, -0.03, 0.26, 0.1, 0.1, 0.05, 10, 6);
  K.pop();
}
/** Mounted Magikarp, the assistant's famous catch. */
export function fishTrophy(K, x, y, z = 0, s = 1) {
  K.push(x, y, z, 0, 0, 0, s);
  K.mat(OAK_D, 'wood'); K.extrude(roundRect(1.3, 0.7, 0.3, 5), 0, 0.08, { b: 0.03, back: false });
  K.push(0, 0.03, 0.2, 0, 0, 0.15);
  K.mat(0xf06a30, 'plain', F.gloss); K.ball(0, 0, 0, 0.36, 0.24, 0.12, 14, 10);
  K.mat(0xf8d060, 'plain'); K.extrude([[-0.15, 0.18], [-0.1, 0.36], [0, 0.28], [0.08, 0.38], [0.15, 0.18]], -0.015, 0.015, { b: 0.005 });
  K.mat(0xfbf0e0, 'plain'); K.extrude([[-0.3, 0], [-0.58, 0.22], [-0.5, 0], [-0.58, -0.22]], -0.015, 0.015, { b: 0.005 });
  K.ball(0, -0.05, 0.12, 0.1, 0.06, 0.02, 8, 5);
  K.mat(0xffffff, 'plain'); K.ball(0.18, 0.06, 0.1, 0.07, 0.07, 0.03, 10, 6);
  K.mat(0x202028, 'plain'); K.ball(0.19, 0.06, 0.13, 0.02, 0.02, 0.01, 6, 4);
  K.mat(0xf0a0a0, 'plain'); K.torus(0.35, -0.03, 0.02, 0.05, 0.025, 10, 5);
  K.mat(0xf8d060, 'plain'); K.tube(curve([[0.3, -0.05, 0.08], [0.4, -0.15, 0.12], [0.35, -0.3, 0.12]], 6), 0.012, 4);
  K.pop(); K.pop();
}
export function cup(K, x, y, z, s = 1, col = PAL.brass) {
  K.push(x, y, z, 0, 0, 0, s);
  K.mat(OAK_D, 'wood'); K.box(0, 0.04, 0, 0.18, 0.08, 0.18, { b: 0.015 });
  K.mat(col, 'plain', F.metal); K.lathe(0, 0.08, 0, [[0.07, 0], [0.06, 0.03], [0.02, 0.06], [0.02, 0.13], [0.08, 0.18], [0.11, 0.32], [0.095, 0.32], [0, 0.22, 0.5]], 12);
  for (const d of [-1, 1]) { K.push(d * 0.1, 0.33, 0, 0, 0, d > 0 ? -HP : HP); K.torus(0, 0, 0, 0.05, 0.012, 8, 4, Math.PI); K.pop(); }
  K.pop();
}
/** Carved tribal-style lodge mask. */
export function mask(K, x, y, z = 0, s = 1, col = 0x4a8a78) {
  K.push(x, y, z, 0, 0, 0, s);
  K.mat(OAK, 'wood'); K.ball(0, 0, 0.06, 0.24, 0.38, 0.1, 12, 10);
  K.mat(col, 'plain'); K.ball(0, 0.12, 0.13, 0.2, 0.12, 0.05, 10, 6);
  K.mat(0x2a2028, 'plain'); for (const d of [-1, 1]) K.ball(d * 0.09, 0.08, 0.17, 0.05, 0.025, 0.02, 8, 4);
  K.box(0, -0.2, 0.15, 0.14, 0.04, 0.03, { b: 0.01 });
  K.mat(RUST, 'plain'); K.box(0, -0.04, 0.17, 0.05, 0.18, 0.06, { b: 0.02 });
  for (let i = -2; i <= 2; i++) { K.mat([0xe8b040, RUST, col][(i + 3) % 3], 'plain'); K.push(i * 0.07, 0.32, 0.05, 0, 0, -i * 0.3); K.ball(0, 0.14, 0, 0.04, 0.16, 0.015, 6, 5); K.pop(); }
  K.pop();
}

// ---------- curios ----------
/** Glass specimen jar holding something. kind picks the contents. */
export function specimenJar(R, x, y, z, s = 1, kind = 0, col = 0x80c890) {
  const { K, G } = R;
  R.at(x, y, z, 0, () => {
    const r = 0.12, h = 0.3;
    if (kind === 0) { // preserved in fluid
      K.mat(mul(col, 0.5), 'plain', F.liquid); K.cyl(0, 0.01, 0, r * 0.88, r * 0.88, h * 0.75, 12, { b: 0 });
      K.mat(mix(col, 0xffffff, 0.4), 'plain', F.glow); K.ball(0, h * 0.4, r * 0.75, 0.04, 0.06, 0.02, 8, 5);
    } else if (kind === 1) { // seeds and berries
      for (let i = 0; i < 9; i++) { K.mat(K.vary(col, 0.15), 'plain', F.gloss); K.ball(Math.cos(i * 2.4) * 0.055, 0.04 + i * 0.018, Math.sin(i * 2.4) * 0.055, 0.04, 0.04, 0.04, 6, 4); }
    } else if (kind === 2) { // fireflies
      K.mat(0x5a7a40, 'leaf'); K.cyl(0, 0, 0, r * 0.9, r * 0.9, 0.04, 10, { b: 0 });
      R.many(5, 5, 0, h * 0.5, 0, 0xe8ff80, 0.03 * s, { a: 0.15 * s, b: 0.06 * s, k: 3 });
      R.glow(0, h * 0.5, 0, 0xc8ff70, 0.3 * s, 0.3, 0.3);
    } else if (kind === 3) { // mushroom
      K.mat(0x6a4a34, 'soil'); K.cyl(0, 0, 0, r * 0.9, r * 0.9, 0.04, 10, { b: 0 });
      K.mat(IVORY, 'plain'); K.cyl(0, 0.03, 0, 0.025, 0.02, 0.12, 6);
      K.mat(col, 'plain', F.gloss); K.lathe(0, 0.13, 0, [[0, 0], [0.08, 0], [0.06, 0.05], [0, 0.08]], 10);
    } else { // feather
      K.push(0, 0.14, 0, 0, 0, 0.3); K.mat(col, 'plain'); K.ball(0, 0.02, 0, 0.04, 0.11, 0.012, 8, 6); K.mat(IVORY, 'plain'); K.rod([0, -0.13, 0], [0, 0.1, 0.012], 0.006, 0.006, 3); K.pop();
    }
    G.mat(0xd8f4ff, 'plain'); G.lathe(0, 0, 0, [[r, 0], [r, h - 0.04], [r * 0.8, h]], 12);
    if (kind % 2) { K.mat(0xc89058, 'wood'); K.cyl(0, h - 0.01, 0, r * 0.78, r * 0.85, 0.06, 10, { b: 0.01 }); }
    else { brass(K); K.cyl(0, h - 0.01, 0, r * 0.88, r * 0.88, 0.05, 12, { b: 0.01 }); }
    if (kind !== 2) { K.mat(0xf6ecd0, 'plain'); K.lathe(0, 0.08, 0, [[r + 0.004, 0], [r + 0.004, 0.08]], 6, { a0: HP - 0.6, arc: 1.2 }); }
  }, 0, 0, s);
}
/** The jar labelled "Do not open. Again." */
export function forbiddenJar(R, x, y, z) {
  const { K, G } = R;
  K.mat(0x5a2a80, 'plain', F.liquid); K.cyl(x, y + 0.01, z, 0.15, 0.15, 0.3, 14, { b: 0 });
  R.mover(x, y + 0.24, z + 0.14, (k) => { k.mat(0xffe060, 'plain', F.glow); for (const d of [-1, 1]) k.ball(d * 0.05, 0, 0, 0.025, 0.03, 0.015, 8, 5); },
    (m, t) => { const b = (t % 4) < 0.15 ? 0.1 : 1; m.scale.set(1, b, 1); m.position.x = x + Math.sin(t * 0.7) * 0.03; });
  G.mat(0xe0d0ff, 'plain'); G.lathe(x, y, z, [[0.17, 0], [0.17, 0.36], [0.13, 0.4]], 14);
  K.mat(0x4a4a58, 'plain', F.metal); K.cyl(x, y + 0.39, z, 0.15, 0.15, 0.07, 14);
  K.mat(0x8a8a98, 'plain', F.metal); hring(K, x, y + 0.37, z, 0.175, 0.015, 14, 4);
  for (const d of [-1, 1]) K.rbox(x, y + 0.465, z, 0.34, 0.015, 0.04, 0, d * 0.7, 0, { b: 0 });
  brass(K); K.box(x + 0.12, y + 0.33, z + 0.14, 0.06, 0.07, 0.03, { b: 0.01 });
  R.art('again', PAINT.label('DO NOT OPEN', '#f8e8b0', '#b02a20'), x, y + 0.11, z + 0.178, 0.26, 0.09, { px: 192 });
  R.glow(x, y + 0.2, z + 0.1, 0xb070ff, 0.5, 0.3, 0.3);
}
/** Coiled shed Arbok skin. */
export function shedSkin(K, x, y, z, s = 1) {
  K.push(x, y, z, 0, 0, 0, s);
  const pts = Array.from({ length: 40 }, (_, i) => { const t = i / 39, a = t * 11, r = 0.24 - t * 0.16; return [Math.cos(a) * r, 0.05 + t * 0.12, Math.sin(a) * r * 0.8]; });
  pts.push([0.05, 0.3, 0.02], [0.04, 0.42, 0.06]);
  K.mat(0xb8a0c8, 'cloth', F.gloss); K.tube(pts, (t) => 0.02 + 0.04 * Math.min(1, t * 3), 7, { k: (t) => 0.85 + 0.2 * Math.sin(t * 90) });
  K.ball(0.04, 0.42, 0.05, 0.15, 0.13, 0.04, 10, 8); K.ball(0.04, 0.5, 0.1, 0.07, 0.06, 0.09, 8, 6);
  K.mat(0xd8a040, 'plain'); K.ball(0.04, 0.39, 0.09, 0.07, 0.04, 0.01, 8, 4);
  K.pop();
}
/** Cracked Exeggcute shell. */
export function crackedEgg(K, x, y, z, s = 1) {
  K.push(x, y, z, 0, 0, 0, s);
  K.mat(0xf4c0b8, 'plain', F.gloss);
  K.grid(16, 6, (u, v) => {
    const a = u * Math.PI * 2, top = 0.62 + 0.1 * Math.abs(((u * 7) % 1) - 0.5) * 2, t = v * top * Math.PI;
    return [Math.cos(a) * Math.sin(t) * 0.16, 0.2 - Math.cos(t) * 0.2, Math.sin(a) * Math.sin(t) * 0.16];
  }, { two: true });
  K.mat(0x2a2430, 'plain'); for (const d of [-1, 1]) K.ball(d * 0.055, 0.2, 0.152, 0.018, 0.03, 0.01, 6, 4);
  K.rbox(0, 0.12, 0.148, 0.06, 0.012, 0.01, 0, 0, 0.2, { b: 0 });
  K.mat(0xf4c0b8, 'plain', F.gloss); K.push(0.24, 0.02, 0.05, 0, 2.6); K.lathe(0, -0.08, 0, [[0, 0], [0.07, 0.03], [0.1, 0.08]], 10); K.pop();
  K.pop();
}
export function ammonite(K, x, y, z, r = 0.15) {
  K.mat(OAK_D, 'wood'); K.box(x, y + 0.02, z, r * 1.4, 0.04, r * 0.6, { b: 0.01 });
  K.mat(0xd8b888, 'stone');
  const pts = Array.from({ length: 36 }, (_, i) => { const t = i / 35, a = t * 13, d = r * (0.08 + 0.65 * t * t); return [x + Math.cos(a) * d, y + r + 0.03 + Math.sin(a) * d, z]; });
  K.tube(pts, (t) => r * (0.06 + 0.32 * t * t), 7, { cap: true, k: (t) => 0.8 + 0.2 * Math.sin(t * 80) });
}
export function safariBall(K, x, y, z, r = 0.1, ry = 0) {
  f.pokeball(K, x, y, z, r, SAFARI, ry);
  K.mat(0xc8b070, 'plain', F.gloss); K.ball(x - r * 0.4, y + r * 1.6, z + r * 0.55, r * 0.25, r * 0.18, r * 0.15, 6, 4);
  K.mat(0x4a5a30, 'plain', F.gloss); K.ball(x + r * 0.35, y + r * 1.75, z + r * 0.4, r * 0.22, r * 0.15, r * 0.15, 6, 4);
}

// ---------- gear ----------
export function pithHelmet(K, x, y, z, s = 1, ry = 0) {
  K.push(x, y, z, ry, 0, 0, [s, s, s * 1.15]);
  K.mat(0xe0cc98, 'cloth'); K.lathe(0, 0, 0, [[0.3, 0], [0.3, 0.015], [0.19, 0.07], [0.18, 0.16], [0.12, 0.25], [0, 0.28]], 16);
  K.lathe(0, 0, 0, [[0.18, 0.06], [0.3, 0]], 16);
  K.mat(LEATHER, 'plain'); K.lathe(0, 0.07, 0, [[0.195, 0], [0.19, 0.05]], 16);
  K.pop();
}
export function binoculars(K, x, y, z, ry = 0) {
  K.push(x, y + 0.05, z, ry);
  for (const d of [-1, 1]) { K.mat(0x3a3a40, 'plain', F.gloss); K.rod([d * 0.06, 0, -0.1], [d * 0.07, 0, 0.1], 0.035, 0.05, 10, { bottom: true }); K.mat(0x80b0e0, 'plain', F.glass); K.rod([d * 0.07, 0, 0.1], [d * 0.07, 0, 0.105], 0.04, 0.04, 10, { b: 0 }); }
  brass(K); K.box(0, 0.01, 0, 0.1, 0.03, 0.06, { b: 0.01 });
  K.pop();
}
export function backpack(K, col = OLIVE) {
  f.cushion(K, 0, 0.36, 0, 0.56, 0.72, 0.38, col, 0.4, 0);
  f.cushion(K, 0, 0.24, 0.2, 0.38, 0.28, 0.14, mul(col, 0.85), 0.4, 0);
  f.cushion(K, 0, 0.66, 0.05, 0.58, 0.18, 0.44, LEATHER, 0.4, 0);
  for (const d of [-1, 1]) { f.cushion(K, d * 0.31, 0.3, 0, 0.12, 0.26, 0.24, mul(col, 0.9), 0.4, 0); K.mat(LEATHER, 'plain'); K.box(d * 0.14, 0.5, 0.24, 0.04, 0.3, 0.02, { b: 0 }); brass(K); K.box(d * 0.14, 0.42, 0.255, 0.06, 0.05, 0.02, { b: 0 }); }
  K.mat(RUST, 'cloth'); K.rod([-0.36, 0.86, -0.02], [0.36, 0.86, -0.02], 0.12, 0.12, 12, { bottom: true });
  K.mat(LEATHER, 'plain'); for (const d of [-1, 1]) K.rod([d * 0.2, 0.86, -0.02], [d * 0.24, 0.86, -0.02], 0.128, 0.128, 12, { b: 0 });
}
export function boots(K, x, z, ry = 0) {
  K.push(x, 0, z, ry);
  for (const d of [-1, 1]) {
    K.mat(0x6a4a30, 'plain'); K.ball(d * 0.12, 0.08, 0.06, 0.09, 0.08, 0.17, 8, 6); K.cyl(d * 0.12, 0.05, -0.02, 0.085, 0.09, 0.32, 10);
    K.mat(0x3a2a24, 'plain'); K.box(d * 0.12, 0.02, 0.05, 0.17, 0.04, 0.32, { b: 0.015 });
    K.mat(KHAKI, 'cloth'); K.cyl(d * 0.12, 0.34, -0.02, 0.1, 0.1, 0.06, 10, { b: 0.01 });
  }
  K.pop();
}
/** The ladder the assistant fetched. Leans back toward -Z. */
export function ladder(K, h = 3) {
  K.push(0, 0, 0, 0, -0.2);
  K.mat(OAK_L, 'wood'); for (const d of [-1, 1]) K.box(d * 0.28, h / 2, 0, 0.07, h, 0.06, { b: 0.015 });
  for (let y = 0.35; y < h - 0.1; y += 0.38) K.rod([-0.28, y, 0], [0.28, y, 0], 0.025, 0.025, 6);
  K.pop();
}
export function sandwich(K, x, y, z) {
  f.plate(K, x, y, z, 0.18);
  for (const [dx, a] of [[-0.05, 0.3], [0.06, 2.6]]) {
    K.push(x + dx, y + 0.015, z, a);
    const tri = [[-0.09, -0.07], [0.09, -0.07], [-0.09, 0.1]];
    [[0xe8c088, 0.03], [0x70b040, 0.015], [0xe05a40, 0.015], [0xf0c040, 0.01], [0xe8c088, 0.03]].reduce((h, [c, t]) => { K.mat(c, 'plain'); K.push(0, h, 0, 0, -HP); K.extrude(tri, 0, t, { b: 0.004 }); K.pop(); return h + t; }, 0);
    K.pop();
  }
}
export function bugNet(K) {
  K.mat(OAK_L, 'wood'); K.rod([0, 0, 0], [0, 1.5, 0], 0.02, 0.02, 6);
  brass(K); K.torus(0, 1.72, 0, 0.22, 0.015, 16, 4);
  K.mat(0xe8e4d0, 'cloth', F.cloth); K.tube(curve([[0, 1.72, 0], [0, 1.66, 0.15], [0.03, 1.45, 0.22], [0.05, 1.25, 0.2]], 6), (t) => 0.21 * (1 - t) + 0.01, 10);
}
export function oilLamp(R, x, y, z, light = 0) {
  const { K } = R;
  K.mat(0x4a6a58, 'plain', F.metal); K.lathe(x, y, z, [[0.1, 0], [0.1, 0.05], [0.06, 0.09]], 10); K.lathe(x, y + 0.28, z, [[0.08, 0], [0.03, 0.07], [0, 0.08]], 10);
  for (const d of [-1, 1]) K.rod([x + d * 0.09, y + 0.06, z], [x + d * 0.08, y + 0.3, z], 0.012, 0.012, 4);
  K.torus(x, y + 0.34, z, 0.07, 0.008, 8, 3, Math.PI);
  K.mat(0xffc070, 'plain', F.lamp); K.ball(x, y + 0.18, z, 0.07, 0.1, 0.07, 10, 6);
  R.glow(x, y + 0.18, z, 0xffb050, 0.7, 0.4, 0.08);
  if (light) R.lamp(x, y + 0.4, z + 0.3, 0xffb060, 3.5, light);
}
export function scrollBin(K) {
  f.wicker(K, 0, 0, 0, 0.28, 0.5);
  for (let i = 0; i < 7; i++) {
    const a = i * 2.4, r = i ? 0.14 : 0, h = 0.8 + (i % 3) * 0.15;
    K.push(Math.cos(a) * r * 0.6, 0.2, Math.sin(a) * r * 0.6, -a, 0, i ? -0.18 : 0);
    K.mat(i % 3 ? 0xf0e0b8 : 0xc8d8e0, 'plain'); K.cyl(0, 0, 0, 0.045, 0.045, h - 0.2, 8);
    K.mat(i % 2 ? RUST : OLIVE, 'plain'); K.cyl(0, h - 0.4, 0, 0.05, 0.05, 0.04, 8, { b: 0 });
    K.pop();
  }
}
export function sack(K, x, y, z, s = 1, col = 0xc8a878) {
  K.mat(K.vary(col, 0.08), 'cloth'); K.ball(x, y + 0.3 * s, z, 0.32 * s, 0.34 * s, 0.28 * s, 10, 8, { wob: 0.08, ao: 0.35 });
  K.lathe(x, y + 0.58 * s, z, [[0.1 * s, 0], [0.06 * s, 0.06 * s], [0.13 * s, 0.16 * s], [0, 0.14 * s]], 8);
  K.mat(0x8a6a40, 'rope'); K.cyl(x, y + 0.62 * s, z, 0.075 * s, 0.075 * s, 0.04 * s, 8, { b: 0 });
}

// ---------- furniture ----------
/** Heavy warden's desk. */
export function desk(K, w, d, h = 0.95) {
  K.mat(OAK_L, 'wood', F.floor); K.box(0, h - 0.05, 0, w, 0.1, d, { b: 0.035 });
  K.mat(OAK_D, 'wood'); K.box(0, h - 0.13, 0, w - 0.1, 0.07, d - 0.1, { b: 0.02 });
  K.mat(0x4f6a48, 'cloth'); K.box(0, h + 0.003, 0.05, w * 0.42, 0.008, d * 0.7, { b: 0 });
  for (const s of [-1, 1]) { K.push(s * (w / 2 - 0.6), 0, 0); f.cabinet(K, 1.0, h - 0.15, d - 0.16, OAK, { rows: 3, n: 1, top: OAK_D }); K.pop(); }
  K.mat(OAK, 'wood'); K.box(0, (h - 0.15) / 2 + 0.05, d / 2 - 0.2, w - 2.1, h - 0.3, 0.08, { b: 0.02 });
  K.mat(OAK_D, 'wood'); for (let i = -1; i <= 1; i++) K.box(i * (w - 2.2) / 3, 0.45, d / 2 - 0.155, (w - 2.4) / 3 - 0.1, 0.42, 0.03, { b: 0.012 });
  brass(K); K.rod([0, 0.45, d / 2 - 0.14], [0, 0.45, d / 2 - 0.12], 0.12, 0.12, 14, { b: 0 });
}
/** Curio cabinet: drawers below, three open bays above. fill(x0, x1, y, row, bay). */
export function curio(R, w, d, fill) {
  const { K } = R, base = 0.85, h = 3.0, rows = 3, rh = (h - base) / rows;
  f.cabinet(K, w, base, d, OAK, { n: 4, top: OAK_L });
  const ud = d * 0.62, uz = -d / 2 + ud / 2;
  K.mat(0x3f5a4a, 'cloth', F.velvet); K.box(0, (h + base) / 2, -d / 2 + 0.04, w - 0.1, h - base, 0.06, { b: 0 });
  K.mat(OAK_D, 'wood');
  for (let i = 0; i <= 3; i++) K.box(-w / 2 + 0.06 + (i * (w - 0.12)) / 3, (h + base) / 2, uz, 0.1, h - base, ud, { b: 0.02 });
  for (let r = 1; r < rows; r++) { K.mat(OAK, 'wood'); K.box(0, base + r * rh - 0.03, uz, w - 0.1, 0.06, ud - 0.02, { b: 0.015 }); }
  K.mat(OAK_D, 'wood'); K.box(0, h + 0.05, uz + 0.03, w + 0.1, 0.12, ud + 0.1, { b: 0.03 }); K.box(0, h + 0.15, uz + 0.05, w + 0.24, 0.08, ud + 0.18, { b: 0.03 });
  K.extrude([[-0.7, h + 0.18], [0.7, h + 0.18], [0.4, h + 0.36], [0, h + 0.46], [-0.4, h + 0.36]], uz + ud / 2 - 0.05, uz + ud / 2 + 0.05, { b: 0.02 });
  brass(K); K.rod([0, h + 0.3, uz + ud / 2 + 0.05], [0, h + 0.3, uz + ud / 2 + 0.08], 0.08, 0.08, 12, { b: 0 });
  const bw = (w - 0.12) / 3;
  for (let r = 0; r < rows; r++) for (let i = 0; i < 3; i++) {
    const x0 = -w / 2 + 0.06 + i * bw + 0.08;
    R.at(0, 0, uz + 0.05, 0, () => fill(x0, x0 + bw - 0.16, base + r * rh, r, i));
    brass(K); K.box(x0 + bw / 2 - 0.08, base + r * rh - 0.03 + (r ? 0 : -0.01), uz + ud / 2 + (r ? 0 : d - ud + 0.06), 0.2, 0.035, 0.01, { b: 0 });
  }
  return { top: h + 0.19, z: uz, ledge: d / 2 - (d - ud) / 2 };
}

/** Fieldstone hearth. */
export function hearth(R, H) {
  const { K } = R, cols = [0xb8a48c, 0xa89888, 0xc4ae94, 0x9a9088];
  K.mat(0x6a5a50, 'stone');
  for (const s of [-1, 1]) K.box(s * 1.05, 0.85, 0, 0.7, 1.7, 0.9, { b: 0 });
  K.box(0, 1.5, 0, 1.5, 0.4, 0.9, { b: 0 }); K.box(0, (1.7 + H) / 2, -0.12, 2.2, H - 1.7, 0.66, { b: 0 });
  K.push(0, 0, 0.45);
  for (const s of [-1, 1]) stoneWall(K, s < 0 ? -1.4 : 0.7, s < 0 ? -0.7 : 1.4, 0.15, 1.7, { row: 0.3, cols, d: 0.09 });
  stoneWall(K, -0.7, 0.7, 1.3, 1.7, { row: 0.4, cols, d: 0.09 }); K.pop();
  K.push(0, 0, 0.21); stoneWall(K, -1.1, 1.1, 1.85, H, { row: 0.34, cols, d: 0.09 }); K.pop();
  for (const s of [-1, 1]) {
    K.push(s * 1.4, 0, 0, s * HP); stoneWall(K, -0.45, 0.45, 0.15, 1.7, { row: 0.3, cols, d: 0.07 }); K.pop();
    K.push(s * 1.1, 0, -0.12, s * HP); stoneWall(K, -0.33, 0.33, 1.85, H, { row: 0.34, cols, d: 0.07 }); K.pop();
  }
  K.mat(0x5a3a34, 'plain', F.brick); K.box(0, 0.72, -0.35, 1.5, 1.2, 0.1, { b: 0 });
  K.mat(0x3a2a28, 'stone'); for (const s of [-1, 1]) K.box(s * 0.69, 0.72, 0, 0.03, 1.2, 0.85, { b: 0 });
  K.mat(0xc8b8a0, 'stone'); K.box(0, 0.08, 0.3, 3.2, 0.16, 1.5, { b: 0.04 });
  K.mat(OAK_D, 'wood'); K.box(0, 1.8, 0.15, 3.3, 0.24, 1.1, { b: 0.05 });
  for (let i = 0; i < 3; i++) { K.mat(0x6a4030, 'wood'); const y = 0.26 + (i === 2 ? 0.15 : 0); K.rod([-0.45, y, -0.12 + (i % 2) * 0.24 - (i === 2 ? 0.12 : 0)], [0.45, y, 0.08 - (i % 2) * 0.14], 0.09, 0.09, 8, { bottom: true }); }
  K.mat(0xff7020, 'plain', F.flame); K.ball(0, 0.2, 0.05, 0.5, 0.06, 0.25, 10, 5);
  R.mover(0, 0.32, 0.02, (k) => {
    k.mat(0xff8a30, 'plain', F.flame);
    for (let i = 0; i < 6; i++) { const x = (i - 2.5) * 0.14, h = 0.62 - Math.abs(i - 2.5) * 0.13; k.lathe(x, 0, (i % 2) * 0.07, [[0.06, 0], [0.12, h * 0.3], [0.06, h * 0.65], [0, h]], 8); }
  }, (m, t) => { m.scale.set(1 + Math.sin(t * 9) * 0.04, 1 + Math.sin(t * 11) * 0.1 + Math.sin(t * 6.3) * 0.08, 1); m.rotation.z = Math.sin(t * 5) * 0.05; });
  // kettle on a swing arm
  K.mat(PAL.iron, 'plain', F.metal); K.rod([-0.68, 1.15, 0.1], [-0.3, 1.15, 0.15], 0.02, 0.02, 5); K.rod([-0.32, 1.15, 0.15], [-0.32, 0.98, 0.15], 0.01, 0.01, 4);
  f.teapot(K, -0.32, 0.72, 0.15, 0x3a3a44, 1.0, 0.3);
  R.many(1, 6, -0.08, 0.95, 0.1, 0xffffff, 0.1, { a: 0.35 });
  R.glow(0, 0.65, 0.35, 0xff8a30, 1.5, 0.45, 0.12);
  R.many(7, 12, 0, 0.4, 0.05, 0xffa040, 0.022, { a: 0.85, b: 0.7, k: 3 });
  const fl = R.lamp(0, 0.9, 1.2, 0xff9040, 5, 1.0);
  R.anim((dt, t) => { const k = 0.95 + 0.1 * Math.sin(t * 8.1) + 0.07 * Math.sin(t * 13.7) + 0.05 * Math.sin(t * 3.1); fl.set(k, k * 0.45, k * 0.14); });
}

/** Camp chair of canvas and crossed legs. */
export function campChair(K, col = OLIVE) {
  K.mat(OAK_L, 'wood');
  for (const z of [-0.25, 0.25]) { K.beam([-0.3, 0, z], [0.3, 0.5, z], 0.04); K.beam([0.3, 0, z + 0.03], [-0.3, 0.5, z + 0.03], 0.04); }
  for (const s of [-1, 1]) { K.box(s * 0.3, 0.75, -0.27, 0.04, 0.55, 0.04, { b: 0.01 }); K.box(s * 0.32, 0.72, 0, 0.06, 0.03, 0.55, { b: 0.01 }); K.box(s * 0.31, 0.6, 0.24, 0.04, 0.24, 0.04, { b: 0 }); }
  K.mat(col, 'cloth'); K.grid(6, 1, (u, v) => [(u - 0.5) * 0.6, 0.5 - Math.sin(u * Math.PI) * 0.05, (0.5 - v) * 0.52], { two: true });
  K.grid(6, 1, (u, v) => [(u - 0.5) * 0.6, 0.78 + v * 0.22, -0.28 - Math.sin(u * Math.PI) * 0.04], { two: true });
}
/** Hanging planter on a wall bracket. */
export function hangingPlant(K, x, y, reach = 0.6) {
  K.mat(PAL.iron, 'plain', F.metal); K.rod([x, y, 0], [x, y, reach + 0.05], 0.02, 0.02, 5); K.rod([x, y - 0.3, 0], [x, y, reach * 0.6], 0.015, 0.015, 4);
  const py = y - 0.75;
  K.mat(PAL.rope, 'rope'); for (let i = 0; i < 3; i++) { const a = i * 2.09; K.rod([x, y, reach], [x + Math.cos(a) * 0.2, py + 0.2, reach + Math.sin(a) * 0.2], 0.01, 0.01, 3, { top: false }); }
  K.push(x, py, reach); f.planter(K, 0.6, PAL.terra, 0);
  for (let i = 0; i < 10; i++) f.blade(K, 0, 0.28, 0, i * 2.4, 0.4, 0.16, 0.8, 1.1, mix(PAL.leaf, PAL.leafLight, i / 10), 0.03, 1);
  for (let i = 0; i < 4; i++) flower(K, Math.cos(i * 1.6) * 0.2, 0.45, Math.sin(i * 1.6) * 0.2, 0.07, 0xff8a6a, [Math.cos(i * 1.6), 1, Math.sin(i * 1.6)]);
  K.pop();
  f.vine(K, x, py + 0.25, reach + 0.15, 0.8, 3);
}
/** Tall snake plant in a basket. */
export function snakePlant(K, s = 1) {
  f.planter(K, s, 0xc89a58, 1); K.phase = K.R();
  for (let i = 0; i < 11; i++) f.blade(K, Math.cos(i * 2.4) * 0.12 * s, 0.46 * s, Math.sin(i * 2.4) * 0.12 * s, i * 2.4, (0.55 + (i % 4) * 0.1) * s, 0.17 * s, 1.9, 0.1, i % 2 ? 0x3f7a48 : 0x6a9a48, 0.015, 2);
}
/** Coil of rope lying flat. */
export function coil(K, x, y, z, r = 0.28) {
  K.mat(PAL.rope, 'rope');
  for (let i = 0; i < 4; i++) hring(K, x + (i % 2) * 0.02, y + 0.035 + i * 0.05, z, r - i * 0.025, 0.035, 16, 5);
  K.tube(curve([[x + r, y + 0.04, z], [x + r + 0.2, y + 0.035, z + 0.1], [x + r + 0.3, y + 0.035, z + 0.3]], 5), 0.03, 5);
}
/** Woven wall hanging. */
export function hanging(R, key, paint, x, y, w, h) {
  const { K } = R;
  K.mat(OAK_D, 'wood'); K.rod([x - w / 2 - 0.12, y, 0.08], [x + w / 2 + 0.12, y, 0.08], 0.03, 0.03, 6, { bottom: true });
  K.mat(PAL.rope, 'rope'); K.tube([[x - w * 0.35, y, 0.08], [x, y + 0.3, 0.03], [x + w * 0.35, y, 0.08]], 0.012, 3);
  R.cloth(key, paint, w / h, 8, 6, (u, v) => [x + (u - 0.5) * w, y - (1 - v) * h, 0.1 + Math.sin(u * 12) * 0.015 * (1 - v)], { px: 256 });
  K.mat(IVORY, 'cloth'); for (let i = 0; i < 12; i++) K.box(x - w / 2 + ((i + 0.5) * w) / 12, y - h - 0.07, 0.1, 0.03, 0.14, 0.01, { b: 0 });
}
