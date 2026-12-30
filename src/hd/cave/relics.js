import * as THREE from 'three';
import { FX, mul, mix, curve } from '../town/kit.js';
import { crate, barrel } from '../town/props.js';
import { CFX } from './mats.js';
import { crystal, boulder, shard } from './forms.js';
import { MOON } from './scene.js';
import { WOOD, WOOD_D, IRON, STEEL, lamp } from './props.js';

// Landmarks of Mt. Moon's side chambers.

export const AMBER = 0xffa030, EMBER = 0xff7038, MOSS = 0x58f08a, ROSE = 0xff8ad0;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const STONE = 0xb4aecb, STONE_D = 0x847fa8;

/** Towering glowcap, `h` metres tall, with a cap of radius `r`. */
export function giantCap(C, x, z, h, r, col, lean = [0, 0]) {
  const K = C.G, y = C.ground(x, z) - 0.2, [lx, lz] = lean;
  const top = [x + lx * h, y + h, z + lz * h];
  const stem = curve([[x, y, z], [x + lx * h * 0.15, y + h * 0.35, z + lz * h * 0.15], [x + lx * h * 0.6, y + h * 0.72, z + lz * h * 0.6], top], 10);
  K.mat(0xc8c4dc, 'plain');
  K.tube(stem, (t) => r * (0.17 + 0.2 * Math.pow(1 - t, 4) + 0.02 * Math.sin(t * 9)), 12, { k: (t) => 0.55 + t * 0.6 });
  // skirt under the cap
  const s = stem[7];
  K.mat(mix(0xc8c4dc, col, 0.35), 'plain');
  K.lathe(s[0], s[1] - r * 0.1, s[2], [[r * 0.15, -r * 0.02, 0.6], [r * 0.3, -r * 0.12, 0.8], [r * 0.26, 0, 1], [r * 0.15, r * 0.1, 1]], 14);
  K.push(top[0], top[1], top[2], Math.atan2(lx, lz), Math.hypot(lx, lz) * 0.8);
  K.phase = K.R();
  // gills
  K.mat(mix(col, 0xffffff, 0.3), 'plain', CFX.soft);
  K.lathe(0, 0, 0, [[r * 0.15, -r * 0.12, 1.1], [r * 0.55, -r * 0.06, 0.95], [r * 0.97, -r * 0.16, 0.8]], 20);
  K.mat(mul(col, 0.6), 'plain', CFX.soft);
  for (let i = 0; i < 16; i++) { const a = (i / 16) * 6.283, c = Math.cos(a), q = Math.sin(a); K.beam([c * r * 0.25, -r * 0.12, q * r * 0.25], [c * r * 0.92, -r * 0.17, q * r * 0.92], 0.04, r * 0.06, { b: 0 }); }
  K.mat(col, 'plain', CFX.soft);
  const prof = [[r * 0.97, -r * 0.16, 1], [r * 1.04, -r * 0.08, 1], [r, r * 0.08, 0.8], [r * 0.86, r * 0.3, 0.6], [r * 0.62, r * 0.5, 0.45], [r * 0.32, r * 0.62, 0.4], [0, r * 0.66, 0.4]];
  K.lathe(0, 0, 0, prof, 22, { crease: 0.3 });
  // pale spots
  K.mat(mix(col, 0xffffff, 0.6), 'plain', CFX.soft);
  for (let i = 0; i < 9; i++) {
    const a = i * 2.4 + K.R(), j = 2 + (i % 3), [pr, py] = prof[j], [qr, qy] = prof[j + 1], t = 0.3 + K.R() * 0.4;
    const rr = pr + (qr - pr) * t, yy = py + (qy - py) * t, sz = r * (0.07 + K.R() * 0.06);
    K.push(Math.cos(a) * rr, yy, Math.sin(a) * rr, -a, 0, -Math.atan2(qy - py, pr - qr));
    K.ball(0, 0, 0, sz, sz * 0.35, sz, 8, 4); K.pop();
  }
  K.phase = 0; K.pop();
  C.lightAt(top[0], top[1] - 1, top[2], col, 0.9 + r * 0.25, 6 + r * 3);
  C.halo(top[0], top[1] + r * 0.1, top[2], r * 1.9, col, 0.14);
  for (let i = 0; i < 6 + r * 5; i++) { const a = C.r(0, 6.28), d = C.r(0.3, 1.1) * r; C.mote(top[0] + Math.cos(a) * d, top[1] - C.r(0.3, h * 0.8), top[2] + Math.sin(a) * d, col, { rise: 1.2, drift: 0.5 }); }
  if (C.A.caveD(x, z) < r * 0.4) C.A.circ(x, z, r * 0.35);
}

/** Miners' signpost with one arrow board pointing along `ry` (local +X). */
export function signpost(C, x, z, ry) {
  const K = C.K; K.push(x, 0, z, ry);
  K.mat(WOOD_D, 'wood'); K.box(0, 1.4, 0, 0.2, 3.2, 0.2, { ao: 0.3, b: 0.03 });
  K.mat(0xc89860, 'wood');
  K.extrude([[-0.7, 1.55], [0.75, 1.55], [1.1, 1.85], [0.75, 2.15], [-0.7, 2.15]], 0.1, 0.18, { b: 0.02 });
  K.mat(0x4a2c1c, 'plain');
  for (const s of [0.185, 0.095]) for (let i = 0; i < 3; i++) K.box(-0.35 + i * 0.36, 1.85, s, 0.24, 0.07, 0.02, { b: 0 });
  K.mat(WOOD, 'wood'); K.rbox(0.05, 1.15, 0.14, 1.0, 0.32, 0.07, 0, 0, -0.12);
  K.mat(WOOD, 'wood'); K.box(0.35, 2.9, 0, 1.0, 0.12, 0.12);
  K.mat(IRON, 'plain', FX.gloss); K.rod([0.7, 2.85, 0], [0.7, 2.8, 0], 0.015, 0.015, 4);
  lamp(C, 0.7, 2.5, 0, 0.85, { power: 1.4, reach: 6 });
  K.pop();
  for (let i = 0; i < 4; i++) boulder(C.small, C.R, x + Math.cos(i * 1.6) * 0.25, 0.08, z + Math.sin(i * 1.6) * 0.25, 0.24, 0.18, 0.2, 0x8a8498);
  C.A.circ(x, z, 0.3);
}

/** Pickaxe stuck in a heap of ore. */
export function oreHeap(C, x, z, col) {
  for (let i = 0; i < 9; i++) { const a = i * 2.4, d = i ? 0.4 + (i / 9) * 0.8 : 0, s = i ? C.r(0.25, 0.45) : 0.7; boulder(C.decor, C.R, x + Math.cos(a) * d, s * 0.4, z + Math.sin(a) * d, s * 1.2, s * 0.8, s, 0x8a7c80); }
  for (let i = 0; i < 6; i++) { const a = C.r(0, 6.28), d = C.r(0.3, 0.9); crystal(C.gems, C.R, V(x + Math.cos(a) * d, 0.25, z + Math.sin(a) * d), V(Math.cos(a), 1, Math.sin(a)), C.r(0.3, 0.55), 0.1, col); }
  const K = C.K; K.push(x + 0.2, 0.45, z, C.r(0, 6), 0, 0.6);
  K.mat(0xc89868, 'wood'); K.cyl(0, 0, 0, 0.04, 0.035, 1.2, 6);
  K.mat(STEEL, 'plain', FX.gloss); K.tube(curve([[-0.45, -0.05, 0], [0, 0.1, 0], [0.45, -0.05, 0]], 6), (t) => 0.015 + 0.045 * Math.sin(t * Math.PI), 5);
  K.pop();
  C.lightAt(x, 1.2, z, col, 0.9, 5);
  C.A.circ(x, z, 1.1);
}

/** Hoist: a timber A-frame with a pulley and a hanging bucket of ore. Spans local X. */
export function hoist(C, x, z, ry, col) {
  const K = C.K, h = 4.6; K.push(x, 0, z, ry);
  for (const s of [-1, 1]) {
    for (const q of [-1, 1]) { K.mat(K.vary(WOOD_D, 0.1), 'wood'); K.beam([s * 1.8, -0.2, q * 1.1], [s * 1.5, h, 0], 0.26, 0.26); }
    K.mat(WOOD, 'wood'); K.beam([s * 1.7, 1.4, -0.8], [s * 1.7, 1.4, 0.8], 0.16, 0.16);
    K.beam([s * 1.55, h - 1.1, 0], [s * 0.6, h - 0.05, 0], 0.16, 0.16);
    const p = K.world(s * 1.75, 0, 0); C.A.circ(p.x, p.z, 0.8);
  }
  K.mat(WOOD, 'wood'); K.box(0, h, 0, 4.2, 0.34, 0.34, { b: 0.04 });
  K.mat(IRON, 'plain', FX.gloss); K.torus(0, h - 0.5, 0, 0.3, 0.06, 14, 5); K.rod([0, h - 0.1, 0], [0, h - 0.5, 0], 0.04, 0.04, 5);
  K.mat(0xd8b888, 'rope'); K.rod([0.3, h - 0.5, 0], [0.3, 2.9, 0], 0.03, 0.03, 5); K.rod([-0.3, h - 0.5, 0], [-1.6, 1.5, 0], 0.03, 0.03, 5);
  K.mat(WOOD, 'planks'); K.lathe(0.3, 1.9, 0, [[0, 0], [0.36, 0, 0.7], [0.48, 0.7], [0.42, 0.7], [0.36, 0.5, 0.6], [0, 0.5, 0.6]], 12);
  K.mat(IRON, 'plain', FX.gloss); K.cyl(0.3, 2.05, 0, 0.4, 0.41, 0.07, 12, { top: false }); K.cyl(0.3, 2.42, 0, 0.465, 0.475, 0.07, 12, { top: false });
  K.torus(0.3, 2.6, 0, 0.45, 0.025, 10, 4, Math.PI);
  lamp(C, 1.0, h - 0.75, 0.3, 1.1, { power: 1.8, reach: 8 });
  const b = K.world(0.3, 2.45, 0); K.pop();
  for (let i = 0; i < 5; i++) crystal(C.gems, C.R, V(b.x + C.r(-0.2, 0.2), b.y, b.z + C.r(-0.2, 0.2)), V(C.r(-0.6, 0.6), 1, C.r(-0.6, 0.6)), C.r(0.35, 0.6), 0.1, col);
  C.halo(b.x, b.y + 0.3, b.z, 1.2, col, 0.25);
}

/** Workbench with sorted amber samples. */
export function bench(C, x, z, ry, col) {
  const K = C.K; K.push(x, 0, z, ry);
  K.mat(0xb88050, 'wood'); K.box(0, 0.95, 0, 2.4, 0.12, 1.1, { b: 0.02 });
  K.mat(WOOD_D, 'wood'); for (const s of [-1, 1]) for (const q of [-0.42, 0.42]) K.box(s * 1.05, 0.45, q, 0.14, 0.9, 0.14);
  K.box(0, 0.3, 0, 2.1, 0.08, 0.8);
  K.mat(0x6a4a34, 'wood'); K.box(-0.4, 1.06, 0, 1.1, 0.1, 0.7);
  K.mat(STEEL, 'plain', FX.gloss); K.rbox(0.6, 1.05, 0.2, 0.4, 0.08, 0.12, 0, 0.5, 0); K.mat(WOOD, 'wood'); K.rbox(0.7, 1.04, 0.02, 0.06, 0.06, 0.5, 0, 0.5, 0);
  K.at(-1.75, 0, 0.1, 0, () => barrel(K, 1)); K.at(1.7, 0, -0.1, 0.3, () => crate(K, 0.8, 0xb07a4a));
  lamp(C, 0.95, 1.3, -0.3, 1.1, { power: 1.6, reach: 7 });
  const pts = Array.from({ length: 6 }, (_, i) => K.world(-0.75 + (i % 3) * 0.35, 1.1, (i < 3 ? -0.15 : 0.15)));
  K.pop();
  for (const p of pts) crystal(C.gems, C.R, p, V(C.r(-0.5, 0.5), 1, C.r(-0.5, 0.5)), C.r(0.18, 0.32), 0.07, col);
  C.A.rect(x, z, 2.1, 0.65, ry);
}

/** Brass compass lying open on a flat stone. `shown()` says whether it is still there. */
export function lostCompass(C, x, z, shown) {
  boulder(C.small, C.R, x, 0.05, z, 0.55, 0.22, 0.5, 0x9a94b0);
  return C.mover(x, 0.24, z, (K) => {
    K.push(0, 0, 0, 0.6, 0, 0, 1.5);
    K.mat(0xe8b850, 'plain', FX.gloss); K.cyl(0, 0, 0, 0.16, 0.16, 0.06, 14, { bottom: true });
    K.mat(0xfff0c8, 'plain', CFX.soft); K.cyl(0, 0.06, 0, 0.13, 0.13, 0.01, 14);
    K.mat(0xe04040, 'plain', CFX.soft); K.rbox(0, 0.075, 0, 0.03, 0.01, 0.2, 0, 0.7, 0, { b: 0 });
    K.push(0, 0.06, -0.16, 0, -1.2); K.mat(0xe8b850, 'plain', FX.gloss); K.cyl(0, 0, 0.16, 0.16, 0.16, 0.03, 14, { bottom: true }); K.pop();
    K.phase = 0.3; K.mat(0xffe8a0, 'plain', CFX.blink); K.ball(0.08, 0.4, 0, 0.04, 0.04, 0.04, 6, 4); K.phase = 0;
    K.pop();
  }, (m) => { m.visible = shown(); });
}

/** Listening horn on a tripod, aimed along local +Z. */
export function horn(C, x, z, ry) {
  const K = C.K; K.push(x, 0, z, ry);
  K.mat(WOOD_D, 'wood'); for (let i = 0; i < 3; i++) { const a = i * 2.094; K.rod([0, 1.3, 0], [Math.cos(a) * 0.6, 0, Math.sin(a) * 0.6], 0.04, 0.035, 5); }
  K.push(0, 1.45, -0.3, 0, 1.35);
  K.mat(0xd8a850, 'plain', FX.gloss);
  const pr = [[0.05, 0], [0.07, 0.3], [0.12, 0.6], [0.22, 0.85], [0.38, 1.02], [0.42, 1.06]];
  K.lathe(0, 0, 0, pr, 16); K.lathe(0, 0, 0, pr.map(([r, y]) => [r * 0.95, y, 0.6]).reverse(), 16);
  K.pop(); K.pop();
  C.A.circ(x, z, 0.5);
}

/** Crescent altar on a round dais, facing local +Z. */
export function moonAltar(C, x, z, ry) {
  const K = C.K; K.push(x, 0, z, ry);
  K.mat(STONE, 'stone');
  K.lathe(0, -0.05, 0, [[2.1, 0, 0.7], [2.1, 0.22], [2.0, 0.3], [1.6, 0.3], [1.55, 0.5], [1.45, 0.56], [0, 0.56]], 40);
  K.mat(0xa8c8ff, 'plain', CFX.soft);
  K.lathe(0, 0.25, 0, [[1.85, 0.012], [1.75, 0.012]], 40);
  K.mat(STONE_D, 'stone'); K.lathe(0, 0.5, 0, [[0.75, 0, 0.8], [0.7, 0.15], [0.5, 0.3], [0.42, 0.9], [0.62, 1.05], [0.62, 1.15], [0, 1.15]], 16);
  for (let i = 0; i < 3; i++) { const a = (i - 1) * 0.55; K.phase = i * 0.3; K.mat(0xb0d0ff, 'plain', CFX.soft); K.push(Math.sin(a) * 0.47, 1.1, Math.cos(a) * 0.47, a); K.rbox(0, 0, 0, 0.12, 0.12, 0.04, 0, 0, 0.785, { b: 0 }); K.pop(); }
  K.phase = 0;
  // crescent, horns up
  const out = [], R1 = 1.35, R2 = 1.12, dy = 0.5;
  const iy = (R1 * R1 - R2 * R2 + dy * dy) / (2 * dy), ix = Math.sqrt(R1 * R1 - iy * iy);
  const a0 = Math.atan2(iy, ix), b0 = Math.atan2(iy - dy, ix);
  for (let i = 0; i <= 28; i++) { const a = a0 - (i / 28) * (Math.PI + 2 * a0); out.push([Math.cos(a) * R1, Math.sin(a) * R1]); }
  for (let i = 1; i < 28; i++) { const a = Math.PI - b0 + (i / 28) * (Math.PI + 2 * b0); out.push([Math.cos(a) * R2, dy + Math.sin(a) * R2]); }
  K.mat(0xf0dcb0, 'stone'); K.extrude(out.map(([u, v]) => [u, v + 2.95]), -0.22, 0.22, { b: 0.07 });
  K.mat(0xffe0a0, 'plain', CFX.soft);
  for (let i = 0; i < 9; i++) { const a = -Math.PI / 2 + (i - 4) * 0.36, rr = R1 - 0.3 + Math.abs(i - 4) * 0.035; for (const s of [-1, 1]) K.ball(Math.cos(a) * rr, 2.95 + Math.sin(a) * rr, s * 0.22, 0.06, 0.06, 0.03, 6, 4); }
  const c = K.world(0, 3.25, 0); K.pop();
  crystal(C.gems, C.R, c, V(0, 1, 0), 1.3, 0.3, 0xffc0e8, 0.4, { both: true });
  for (let i = 0; i < 5; i++) { const a = i * 1.256; shard(C.gems, C.R, V(c.x + Math.cos(a) * 0.75, c.y + Math.sin(i * 2) * 0.3, c.z + Math.sin(a) * 0.75), 0.3, i % 2 ? ROSE : MOON.silver); }
  C.lightAt(c.x, c.y, c.z + 1.2, 0xc8d0ff, 1.5, 10);
  C.halo(c.x, c.y, c.z, 2.6, 0xd8c0ff, 0.16);
  for (let i = 0; i < 24; i++) C.mote(c.x + C.r(-1.6, 1.6), c.y + C.r(-2, 1.5), c.z + C.r(-1.2, 1.2), i % 2 ? ROSE : 0xc8d8ff, { rise: 1.6, drift: 0.5 });
  C.A.circ(x, z, 2.0);
}

/** Standing stone with a glowing rune on its face (local +Z). */
export function menhir(C, x, z, ry, h, col) {
  const y = C.ground(x, z), K = C.K, j = () => C.r(-0.08, 0.08);
  K.push(x, y, z, ry, C.r(-0.05, 0.05), C.r(-0.06, 0.06));
  K.mat(mul(0x9a96b8, C.r(0.9, 1.08)), 'stone');
  K.extrude([[-0.62, -0.4], [0.62, -0.4], [0.56 + j(), h * 0.55], [0.42 + j(), h * 0.88], [0.1 + j(), h], [-0.36 + j(), h * 0.92], [-0.55 + j(), h * 0.5]], -0.34, 0.34, { b: 0.1, smooth: 0.1 });
  K.mat(STONE_D, 'stone'); K.box(0, 0.05, 0, 1.5, 0.4, 0.95, { b: 0.08 });
  K.phase = K.R(); K.mat(col, 'plain', CFX.soft);
  const f = 0.345, m = h * 0.55;
  K.rbox(0, m, f, 0.2, 0.2, 0.03, 0, 0, 0.785, { b: 0 });
  K.box(0, m - 0.45, f, 0.06, 0.4, 0.03, { b: 0 });
  for (const s of [-1, 1]) K.rbox(s * 0.13, m - 0.5, f, 0.05, 0.26, 0.03, 0, 0, -s * 0.7, { b: 0 });
  K.ball(0, m + 0.36, f, 0.07, 0.07, 0.03, 6, 4);
  K.phase = 0;
  const w = K.world(0, m, 1); K.pop();
  C.lightAt(w.x, w.y, w.z, col, 0.5, 4);
  if (C.A.caveD(x, z) < 0.6) C.A.circ(x, z, 0.7);
}

/** Low ring of flat stones set into the floor. */
export function stoneRing(C, x, z, r, n, col = 0xa8a2c0) {
  for (let i = 0; i < n; i++) {
    const a = (i / n) * 6.283, s = C.r(0.28, 0.4);
    boulder(C.small, C.R, x + Math.cos(a) * r, 0.02, z + Math.sin(a) * r, s * 1.3, 0.12, s, mul(col, C.r(0.9, 1.1)), { rot: -a + 1.57, sides: 8, rings: 4 });
  }
}
