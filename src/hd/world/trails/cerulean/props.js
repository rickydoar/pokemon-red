import { FX, mul, mix, sag, curve } from '../../../town/kit.js';
import { PAL, bush, flower, leaf, gableRoof, gableFill, windowUnit, roundWindow, lantern, wallLantern } from '../../../town/parts.js';
import { barrel, crate } from '../../../town/props.js';
import { C, BLOOM, TAU, HP, finial, drop } from '../../regions/cerulean/common.js';

// Props for the Cerulean trails, authored at the origin of K and facing +Z.

const PEACH = [0xff9a5a, 0xf8785a, 0xffb060, 0xf06050];
const WISTERIA = [0xb48cff, 0x9a8cff, 0xc8a0ff];

/** Arch of climbing roses spanning ±hw along X. */
export function roseArch(X, K, hw = 2, h = 2.5, bloom = 0xff7aa0) {
  const rise = 1.1, at = (t, z) => { const a = Math.PI * t; return [-Math.cos(a) * hw, h + Math.sin(a) * rise, z]; };
  K.mat(C.white, 'wood');
  for (const z of [-0.35, 0.35]) {
    for (const s of [-1, 1]) K.box(s * hw, h / 2 - 0.2, z, 0.14, h + 0.4, 0.14, { ao: 0.3 });
    K.tube(Array.from({ length: 13 }, (_, i) => at(i / 12, z)), 0.07, 6);
  }
  for (let i = 0; i <= 8; i++) K.beam(at(i / 8, -0.5), at(i / 8, 0.5), 0.07, 0.07, { b: 0 });
  for (const s of [-1, 1]) {
    for (let y = 0.5; y < h; y += 0.5) K.beam([s * hw, y, -0.35], [s * hw, y + 0.25, 0.35], 0.05, 0.05, { b: 0 });
    K.mat(C.stone, 'stone'); K.box(s * hw, 0.05, 0, 0.5, 0.7, 1.1, { b: 0.05 }); K.mat(C.white, 'wood');
    for (let y = 0.6; y < h; y += 0.75) { const p = K.world(s * (hw + 0.08), y, 0); X.leaves.clump(p.x, p.y, p.z, 0.38, 0.5, 0.45, { bloom, n: 8, size: 0.6 }); }
    bush(K, s * (hw + 0.3), 0.35, 0, 0.5, { flowers: [bloom, 0xffc0d4], nf: 8, fs: 0.12 });
  }
  for (let i = 0; i <= 8; i++) {
    const p = K.world(...at(i / 8, 0));
    X.leaves.clump(p.x, p.y + 0.08, p.z, 0.55, 0.4, 0.55, { bloom, n: 10, size: 0.7 });
    if (i % 3 === 1) X.leaves.hang(p.x, p.y, p.z, i, 0.6, 0.6, { col: bloom, bloom: true });
  }
}

/** Curved pergola of columns along an arc of radius r around the origin, from angle a0 to a1 (radians, x=cos, z=sin). */
export function pergola(X, K, r, a0, a1, n, h = 3.2) {
  const P = (a, rr = r) => [Math.cos(a) * rr, Math.sin(a) * rr], cols = [];
  for (let i = 0; i <= n; i++) {
    const a = a0 + ((a1 - a0) * i) / n, [x, z] = P(a);
    K.mat(C.marble2, 'stone'); K.box(x, 0.1, z, 0.62, 1.2, 0.62, { b: 0.05, ao: 0.2 });
    K.mat(C.marble, 'plain'); K.lathe(x, 0.7, z, [[0.26, 0], [0.24, 0.15], [0.17, 0.25], [0.15, h - 1.0], [0.24, h - 0.85], [0.28, h - 0.7], [0, h - 0.7]], 10);
    K.mat(C.gold, 'plain', FX.gloss); K.lathe(x, h - 0.5, z, [[0.17, 0], [0.17, 0.1]], 10);
    const w = K.world(x, 0, z); cols.push([w.x, w.z]);
  }
  const arc = (rr, y) => Array.from({ length: 17 }, (_, i) => { const [x, z] = P(a0 - 0.06 + ((a1 - a0 + 0.12) * i) / 16, rr); return [x, y, z]; });
  K.mat(C.marble, 'stone'); K.sweep(arc(r, h + 0.15), [[-0.2, -0.15], [0.2, -0.15], [0.2, 0.15], [-0.2, 0.15]]);
  K.mat(C.blue, 'plain', FX.gloss); K.sweep(arc(r, h + 0.15), [[-0.21, -0.04], [0.21, -0.04], [0.21, 0.04], [-0.21, 0.04]]);
  K.mat(C.white, 'wood');
  const m = n * 5;
  for (let i = 0; i <= m; i++) {
    const a = a0 - 0.04 + ((a1 - a0 + 0.08) * i) / m, [x0, z0] = P(a, r - 1.1), [x1, z1] = P(a, r + 0.8);
    K.beam([x0, h + 0.38, z0], [x1, h + 0.38, z1], 0.1, 0.16, { b: 0.02 });
  }
  for (let i = 0; i <= n * 3; i++) {
    const a = a0 + ((a1 - a0) * i) / (n * 3), [x, z] = P(a, r - 0.2 + K.rnd(-0.4, 0.4)), w = K.world(x, h + 0.55, z), col = WISTERIA[i % 3];
    X.leaves.clump(w.x, w.y, w.z, 0.85, 0.4, 0.85, { bloom: i % 2 ? col : null, n: 10, size: 0.9 });
    for (const o of [-0.9, -0.3]) {
      const [hx, hz] = P(a + K.rnd(-0.05, 0.05), r + o), q = K.world(hx, h + 0.35, hz);
      X.leaves.hang(q.x, q.y, q.z, K.R() * 3, 0.8, K.rnd(0.7, 1.3), { col, bloom: true });
    }
  }
  return cols;
}

/** Raised bed of seedlings. */
export function seedBed(K, w = 2.2, d = 1.1) {
  K.mat(PAL.soil, 'soil'); K.box(0, 0.1, 0, w, 0.5, d, { b: 0.04 });
  K.mat(0xb07c4c, 'wood');
  for (const s of [-1, 1]) { K.box(0, 0.12, (s * d) / 2, w + 0.14, 0.6, 0.12); K.box((s * w) / 2, 0.12, 0, 0.12, 0.6, d); }
  for (let i = 0; i < 6; i++) for (const z of [-0.25, 0.25]) {
    const x = -w / 2 + 0.25 + (i * (w - 0.5)) / 5;
    for (let k = 0; k < 3; k++) leaf(K, x, 0.34, z, k * 2.1 + i, 0.22, 0.14, 0.8, 0.4, 0x7ab84a, 0.03);
    if ((i + (z > 0 ? 1 : 0)) % 2) flower(K, x, 0.55, z, 0.09, K.pick([0xffb030, 0xff8a30, 0xffd040]), [0, 1, 0.3], 8);
  }
}

/** Clipped rose bush in the kit. */
export function roseBush(K, x, y, z, r = 0.6, fl = BLOOM[0]) { bush(K, x, y + r * 0.6, z, r, { flowers: fl, nf: 12, fs: 0.13, n: 4 }); }

/** Plank door standing proud of a wall. */
function plankDoor(K, x, w, h, col) {
  K.mat(C.white, 'wood'); K.box(x, h / 2 + 0.05, 0.03, w + 0.3, h + 0.15, 0.1);
  K.mat(col, 'planks'); K.box(x, h / 2, 0.08, w, h, 0.08, { grain: 1 });
  K.mat(mul(col, 0.8), 'wood');
  for (const y of [0.4, h - 0.4]) K.box(x, y, 0.13, w - 0.1, 0.14, 0.04, { b: 0.01 });
  K.beam([x - w / 2 + 0.1, 0.45, 0.13], [x + w / 2 - 0.1, h - 0.45, 0.13], 0.12, 0.04, { up: [0, 0, 1], b: 0.01 });
  K.mat(C.gold, 'plain', FX.gloss); K.ball(x + w / 2 - 0.18, 1.05, 0.18, 0.06, 0.06, 0.06, 6, 4);
}

export function lifeRing(K, x, y, z, r = 0.32) {
  K.mat(C.white, 'plain'); K.torus(x, y, z, r, r * 0.28, 16, 6);
  K.mat(0xe8503a, 'plain');
  for (let i = 0; i < 4; i++) { K.push(x, y, z, 0, 0, i * HP + 0.4); K.torus(0, 0, 0, r, r * 0.3, 4, 6, 0.75); K.pop(); }
}

/** Small fish shape in the XY plane. */
function fish(K, x, y, z, s, col, rz = 0) {
  K.push(x, y, z, 0, 0, rz, s);
  K.mat(col, 'plain', FX.gloss); K.ball(0, 0, 0, 0.3, 0.13, 0.06, 10, 6);
  K.extrude([[-0.24, 0], [-0.45, 0.14], [-0.4, 0], [-0.45, -0.14]], -0.02, 0.02, { b: 0.005 });
  K.mat(0x202838); for (const q of [-1, 1]) K.ball(0.17, 0.03, q * 0.05, 0.025, 0.025, 0.02, 5, 3);
  K.pop();
}

/** The angler's tackle shed. Footprint 4.4 x 3.2. */
export function tackleShed(Cc) {
  const { K } = Cc, hw = 2.2, hd = 1.6, H = 2.7, wall = 0x8ec4e0;
  K.mat(C.stone, 'masonry'); K.box(0, -0.3, 0, hw * 2 + 0.3, 1.2, hd * 2 + 0.3, { b: 0.05, ao: 0.2 });
  K.mat(wall, 'boards'); K.box(0, H / 2 + 0.15, 0, hw * 2, H - 0.3, hd * 2, { b: 0.03, ao: 0.2 });
  K.mat(C.white, 'wood');
  for (const a of [-1, 1]) for (const b of [-1, 1]) K.box(a * hw, H / 2 + 0.15, b * hd, 0.22, H - 0.3, 0.22);
  for (const b of [-1, 1]) { K.box(0, H - 0.08, b * hd, hw * 2 + 0.1, 0.2, 0.16); K.box(0, 0.4, b * hd, hw * 2 + 0.1, 0.18, 0.14); }
  const R = gableRoof(K, { hl: hw, hd, y: H, rise: 1.5, over: 0.55, gover: 0.45, thick: 0.18, flare: 0.3, sagY: 0.06, col: C.blueDeep, alt: C.blue, trim: C.white, under: 0xe8dcc8, tw: 0.55, step: 0.42, lite: true });
  for (const s of [-1, 1]) {
    K.push(s * hw, 0, 0, s * HP);
    K.mat(wall, 'boards'); gableFill(K, R, hd, H, s * hw);
    roundWindow(K, 0, H + 0.5, 0.3, { lit: true, frame: C.gold });
    K.pop();
  }
  K.push(0, 0.3, hd);
  plankDoor(K, -0.9, 1.1, 2.0, C.rose);
  windowUnit(K, 0.95, 1.35, 1.1, 0.9, { flat: true, lit: true, shutter: C.blueDeep, sw: 0.36 });
  wallLantern(K, -0.05, 2.05);
  // striped awning over the window
  K.mat(C.white, 'cloth');
  K.cells(6, 1, (u, v) => [0.2 + u * 1.5, 2.2 - v * 0.25, v * 0.7], (i) => (i % 2 ? C.white : C.rose), { two: true });
  K.pop();
  // sign and weather vane
  K.mat(0x8a5a38, 'wood'); K.box(0, H - 0.1, hd + 0.66, 2.3, 0.62, 0.1, { b: 0.03 });
  Cc.label('TACKLE', 0, H - 0.1, hd + 0.72, 2.1, 0.5, { bg: '#2c4270', fg: '#fff4dc', edge: '#e8b44c', size: 0.7 }, 112);
  const top = R.top;
  K.mat(C.navy); K.rod([0, top - 0.1, 0], [0, top + 1.0, 0], 0.03, 0.03, 5);
  K.push(0, top + 1.05, 0, 0.5); fish(K, 0, 0, 0, 1.5, C.gold); K.pop();
  // life ring and rods on the side
  K.push(hw, 0, 0, HP); lifeRing(K, 0, 1.5, 0.1, 0.38); K.pop();
  for (let i = 0; i < 3; i++) rod(K, [-hw - 0.7, 0, -0.8 + i * 0.5], [-hw - 0.05, 2.5, -0.7 + i * 0.5]);
  K.mat(C.stone, 'stone'); K.box(-0.9, 0.05, hd + 0.45, 1.6, 0.3, 0.7, { b: 0.04 });
  K.push(1.6, 0, hd + 0.6); barrel(K, 0.9); K.pop();
  K.push(0.75, 0, hd + 0.55, 0.2); crate(K, 0.6); K.pop();
  Cc.rect(0, 0, hw + 0.1, hd + 0.1, 0, 4); Cc.circ(1.6, hd + 0.6, 0.4); Cc.mow(0, 0, hw + 0.3, hd + 0.3);
}

function rod(K, a, b) {
  K.mat(0xd8b070, 'wood'); K.rod(a, b, 0.025, 0.01, 5);
  const m = (t) => a.map((v, i) => v + (b[i] - v) * t);
  K.mat(0x4a3428); K.rod(a, m(0.2), 0.035, 0.03, 6);
}

/** Fishing rod propped on a forked stick, casting toward +Z. */
export function castRod(K, len = 3.2) {
  K.mat(0x7a5034, 'wood'); K.rod([0, -0.2, 0.5], [0, 0.8, 0.5], 0.04, 0.03, 5);
  const tip = [0.1, 2.3, len];
  K.mat(0xd8b070, 'wood'); K.tube(curve([[0, 0.15, -0.6], [0, 0.85, 0.5], [0.05, 1.8, len * 0.65], tip], 8), (t) => 0.03 - t * 0.022, 5);
  K.mat(0x4a3428); K.rod([0, 0.15, -0.6], [0, 0.5, -0.05], 0.04, 0.035, 6);
  K.mat(0xf4f4f4); K.tube(sag(tip, [0.2, -0.9, len + 3], 0.2, 6), 0.008, 3);
  K.mat(0xe8503a, 'plain', FX.gloss); K.ball(0.2, -0.85, len + 3, 0.08, 0.08, 0.08, 8, 5);
}

export function bucket(K, col = C.blue) {
  K.mat(col, 'plain', FX.gloss); K.lathe(0, 0, 0, [[0.16, 0, 0.8], [0.22, 0.34], [0.2, 0.34], [0.19, 0.26, 0.6]], 12);
  K.mat(0x5ab0d8, 'plain', FX.gloss); K.lathe(0, 0.27, 0, [[0.2, 0], [0, 0]], 12);
  K.mat(PAL.iron); K.torus(0, 0.34, 0, 0.21, 0.012, 8, 3, Math.PI);
  fish(K, 0.02, 0.36, 0, 0.55, 0xff7a40, 1.1);
}

export function stool(K) {
  K.mat(0x9a6a44, 'wood'); K.cyl(0, 0.42, 0, 0.24, 0.24, 0.06, 10, { bottom: true });
  for (let i = 0; i < 3; i++) { const a = i * 2.09; K.rod([Math.cos(a) * 0.22, -0.1, Math.sin(a) * 0.22], [Math.cos(a) * 0.12, 0.44, Math.sin(a) * 0.12], 0.03, 0.03, 5); }
}

/** Rack of drying nets and fish, spanning X. */
export function netRack(K, w = 3) {
  const h = 2.2;
  K.mat(0x8a6040, 'wood');
  for (const s of [-1, 1]) { K.rod([s * w / 2, -0.3, 0.5], [s * w / 2, h + 0.15, -0.05], 0.07, 0.05, 6); K.rod([s * w / 2, -0.3, -0.5], [s * w / 2, h + 0.15, 0.05], 0.07, 0.05, 6); }
  K.rod([-w / 2 - 0.3, h, 0], [w / 2 + 0.3, h, 0], 0.06, 0.06, 6, { bottom: true });
  K.mat(0xd8c8a0, 'rope');
  const N = (u, v) => [-w / 2 + 0.2 + u * (w * 0.55), h - v * (1.5 + 0.2 * Math.sin(u * 3.1)), 0.05 + v * 0.45 + Math.sin(u * 8) * 0.04];
  for (let i = 0; i <= 8; i++) K.tube([0, 0.5, 1].map((v) => N(i / 8, v)), 0.012, 3);
  for (let j = 1; j <= 7; j++) K.tube([0, 0.25, 0.5, 0.75, 1].map((u) => N(u, j / 7)), 0.012, 3);
  for (let i = 0; i < 4; i++) { const p = N(i / 3, 1); K.mat(i % 2 ? C.white : 0xe8503a, 'plain', FX.gloss); K.ball(p[0], p[1], p[2], 0.09, 0.09, 0.09, 7, 5); }
  for (let i = 0; i < 3; i++) {
    const x = w * 0.2 + i * 0.3;
    K.mat(PAL.rope, 'rope'); K.rod([x, h, 0], [x, h - 0.3, 0], 0.01, 0.01, 3);
    fish(K, x, h - 0.6 - (i % 2) * 0.1, 0, 0.75, [0x8aa8c0, 0xff8a50, 0xa8b8c8][i], -HP);
  }
}

/** Small peach tree with a rounded crown. */
export function fruitTree(X, K, s = 1) {
  K.push(0, 0, 0, K.R() * TAU, 0, 0, s);
  K.mat(K.vary(0x7a5440, 0.08), 'wood');
  K.tube(curve([[0, -0.3, 0], [0.05, 0.6, 0], [-0.05, 1.3, 0.05], [0, 1.8, 0]], 6), (t) => 0.22 - t * 0.1, 7);
  const lobes = [[0, 3.0, 0, 1.25]];
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * TAU + K.rnd(-0.3, 0.3), d = K.rnd(0.85, 1.1), y = K.rnd(2.2, 2.6);
    const L = [Math.cos(a) * d, y, Math.sin(a) * d, K.rnd(0.8, 0.95)]; lobes.push(L);
    K.tube(curve([[0, 1.4, 0], [L[0] * 0.5, 1.8, L[2] * 0.5], [L[0], y, L[2]]], 4), (t) => 0.1 - t * 0.06, 5);
  }
  K.mat(0x5a9a40, 'leaf', FX.leaf);
  for (const [x, y, z, r] of lobes) {
    K.col(K.vary(mix(0x4f9040, 0x7ab048, K.R() * 0.6), 0.06));
    K.ball(x, y, z, r * 0.92, r * 0.78, r * 0.92, 10, 7, { wob: 0.12, ao: 0.4 });
    const w = K.world(x, y, z);
    X.leaves.clump(w.x, w.y, w.z, r * 1.25 * s, r * 1.05 * s, r * 1.25 * s, { col: 0x6aa848, n: 12, size: 1.0 * s });
  }
  K.mat(PEACH[0], 'plain', FX.gloss);
  for (const [x, y, z, r] of lobes.slice(1)) for (let i = 0; i < 4; i++) {
    const a = Math.atan2(z, x) + K.rnd(-1.1, 1.1), e = K.rnd(-0.6, 0.3), d = r * 0.95;
    K.col(K.pick(PEACH));
    K.ball(x + Math.cos(a) * Math.cos(e) * d, y + Math.sin(e) * d * 0.85, z + Math.sin(a) * Math.cos(e) * d, 0.11, 0.11, 0.11, 7, 5, { ao: 0.2 });
  }
  K.pop();
}

export function fruitBasket(K) {
  K.mat(0xc89a58, 'thatch'); K.lathe(0, 0, 0, [[0.26, 0, 0.7], [0.36, 0.36], [0.38, 0.4], [0.33, 0.4], [0.3, 0.3, 0.6]], 12);
  K.mat(PEACH[0], 'plain', FX.gloss);
  for (let i = 0; i < 9; i++) { const a = i * 2.4, d = i < 7 ? 0.2 : 0.07; K.col(K.pick(PEACH)); K.ball(Math.cos(a) * d, i < 7 ? 0.4 : 0.52, Math.sin(a) * d, 0.1, 0.1, 0.1, 7, 5); }
}

/** Open crate heaped with fruit. */
export function fruitCrate(K) {
  K.mat(0xc08a55, 'planks'); K.box(0, 0.2, 0, 0.8, 0.4, 0.55, { b: 0.02, grain: 0 });
  K.mat(0x9a6a40, 'wood'); for (const s of [-1, 1]) K.box(s * 0.38, 0.21, 0, 0.07, 0.44, 0.6, { b: 0.01 });
  K.mat(PEACH[0], 'plain', FX.gloss);
  for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) { K.col(K.pick(PEACH)); K.ball(-0.27 + i * 0.18, 0.43, -0.16 + j * 0.16, 0.09, 0.09, 0.09, 6, 4); }
}

/** Orchard ladder leaning toward -Z. */
export function ladder(K, h = 2.6) {
  K.push(0, 0, 0, 0, -0.3);
  K.mat(0xb07c4c, 'wood');
  for (const s of [-1, 1]) K.box(s * 0.28, h / 2, 0, 0.07, h, 0.09, { b: 0.015 });
  for (let y = 0.35; y < h; y += 0.4) K.box(0, y, 0, 0.56, 0.05, 0.06, { b: 0.01 });
  K.pop();
}

/** Straw beehive on a stand. */
export function hive(K) {
  K.mat(0x8a6040, 'wood'); K.box(0, 0.5, 0, 0.9, 0.08, 0.9);
  for (const a of [-0.35, 0.35]) for (const b of [-0.35, 0.35]) K.box(a, 0.15, b, 0.08, 0.7, 0.08, { b: 0 });
  K.mat(0xe0b860, 'thatch');
  for (let i = 0; i < 6; i++) { const r = 0.4 * Math.sqrt(1 - (i / 6.5) ** 2); K.push(0, 0.6 + i * 0.12, 0, 0, HP); K.torus(0, 0, 0, r - 0.05, 0.075, 14, 5); K.pop(); }
  K.ball(0, 1.28, 0, 0.16, 0.1, 0.16, 8, 5);
  K.mat(0x3a2a20); K.ball(0, 0.64, 0.41, 0.08, 0.07, 0.04, 6, 4);
}

/** Timber lookout tower on the shore. Platform at y=4.2. */
export function lookout(X, K) {
  const y = 4.2, b = 1.7, t = 1.25, top = y + 2.5;
  const leg = (sx, sz, h) => { const k = (h + 1) / (y + 1), r = b + (t - b) * k; return [sx * r, h, sz * r]; };
  const C4 = [[1, 1], [1, -1], [-1, -1], [-1, 1]];
  K.mat(0x8a6040, 'wood');
  for (const [sx, sz] of C4) K.beam(leg(sx, sz, -2), leg(sx, sz, y), 0.26, 0.26);
  K.mat(0xa87850, 'wood');
  for (let i = 0; i < 4; i++) {
    const [ax, az] = C4[i], [bx, bz] = C4[(i + 1) % 4];
    for (const [h0, h1] of [[0.3, 2.2], [2.2, y - 0.1]]) {
      K.beam(leg(ax, az, h1), leg(bx, bz, h1), 0.14, 0.16);
      if (i === 3) continue;
      K.beam(leg(ax, az, h0), leg(bx, bz, h1), 0.1, 0.12, { b: 0 }); K.beam(leg(bx, bz, h0), leg(ax, az, h1), 0.1, 0.12, { b: 0 });
    }
  }
  // ladder on the +Z face
  K.mat(0xc4925e, 'wood');
  for (const s of [-0.3, 0.3]) K.beam([s, -0.3, b + 0.5], [s, y + 0.9, t + 0.55], 0.07, 0.08, { b: 0.01 });
  for (let h = 0.3; h < y; h += 0.4) { const z = b + 0.5 + ((t - b + 0.05) * (h + 0.3)) / (y + 1.2); K.box(0, h, z, 0.6, 0.05, 0.06, { b: 0 }); }
  // deck
  const D = 1.75;
  for (let i = 0; i < 9; i++) { K.mat(K.vary(0xc4925e, 0.08), 'wood'); K.box(0, y + 0.05, -D + (i + 0.5) * ((2 * D) / 9), 2 * D, 0.12, (2 * D) / 9 - 0.03, { b: 0 }); }
  K.mat(C.blue, 'wood'); for (let i = 0; i < 4; i++) { K.push(0, 0, 0, i * HP); K.box(0, y - 0.05, D, 2 * D + 0.1, 0.3, 0.1); K.pop(); }
  for (let i = 0; i < 4; i++) {
    K.push(0, 0, 0, i * HP);
    K.mat(C.white, 'wood'); K.box(D - 0.1, (y + top) / 2, D - 0.1, 0.16, top - y, 0.16);
    const spans = i === 0 ? [[-D + 0.1, -0.45], [0.45, D - 0.1]] : [[-D + 0.1, D - 0.1]];
    for (const [x0, x1] of spans) {
      K.box((x0 + x1) / 2, y + 1.0, D - 0.1, x1 - x0, 0.1, 0.12, { b: 0.02 });
      for (let x = x0 + 0.3; x < x1 - 0.1; x += 0.4) K.box(x, y + 0.55, D - 0.1, 0.06, 0.9, 0.06, { b: 0 });
    }
    K.box(0, top, D - 0.1, 2 * D, 0.16, 0.16);
    K.pop();
  }
  lifeRing(K, 1.0, y + 0.65, D + 0.02, 0.3);
  // striped canopy
  K.mat(C.white, 'cloth');
  for (let i = 0; i < 4; i++) {
    K.push(0, top + 0.05, 0, i * HP);
    K.cells(6, 2, (u, v) => { const w = (D + 0.45) * (1 - v); return [(u * 2 - 1) * w, v * 1.5 - Math.sin(v * Math.PI) * 0.12, w]; }, (k) => (k % 2 ? C.white : C.rose), { two: true });
    K.cells(6, 1, (u, v) => [(u * 2 - 1) * (D + 0.45), -v * 0.3, D + 0.45], (k) => (k % 2 ? C.white : C.rose), { two: true });
    K.pop();
  }
  K.mat(C.navy); K.rod([0, top + 1.3, 0], [0, top + 3.6, 0], 0.05, 0.04, 6);
  finial(K, 0, top + 3.55, 0, 1.2);
  lantern(K, 0, top + 0.3, 0, 1.4, C.navy);
  K.mat(C.navy); K.rod([0, top + 0.6, 0], [0, top + 1.5, 0], 0.02, 0.02, 4);
  // spyglass
  K.push(-0.6, y + 0.1, -1.1, Math.PI);
  K.mat(C.navy); K.cyl(0, 0, 0, 0.05, 0.04, 1.3, 6);
  K.mat(C.gold, 'plain', FX.gloss); K.rod([0, 1.35, -0.4], [0, 1.45, 0.5], 0.06, 0.1, 8, { bottom: true });
  K.pop();
  // a gull on the rail
  gull(K, -1.1, y + 1.05, D - 0.1, 0.4);
  const f = K.world(0, top + 3.2, 0); X.cloth.flag(f.x, f.y, f.z, 2.2, 0.8, C.blue);
  return K.world(0, y + 1, 0);
}

export function gull(K, x, y, z, ry = 0, s = 1) {
  K.push(x, y, z, ry, 0, 0, s);
  K.mat(0xf0a040); for (const q of [-1, 1]) K.rod([q * 0.05, 0, 0], [q * 0.05, 0.14, 0], 0.015, 0.015, 4);
  K.rod([0, 0.43, 0.22], [0, 0.41, 0.34], 0.03, 0.008, 5);
  K.mat(0xffffff, 'plain'); K.ball(0, 0.25, 0, 0.12, 0.13, 0.22, 8, 6); K.ball(0, 0.43, 0.16, 0.09, 0.09, 0.1, 8, 6);
  K.mat(0x9aa8b8, 'plain'); for (const q of [-1, 1]) K.ball(q * 0.1, 0.28, -0.06, 0.04, 0.09, 0.2, 6, 4);
  K.mat(0x404850); K.rbox(0, 0.27, -0.26, 0.12, 0.03, 0.16, 0.2, 0, 0, { b: 0 });
  for (const q of [-1, 1]) K.ball(q * 0.075, 0.45, 0.2, 0.015, 0.015, 0.015, 4, 3);
  K.pop();
}

/** Weathered mooring post with a gull. */
export function gullPost(K, h = 1.4, bird = true) {
  K.mat(K.vary(0x8a7058, 0.08), 'wood'); K.cyl(0, -1, 0, 0.17, 0.15, h + 1, 8, { k0: 0.6 });
  K.mat(PAL.rope, 'rope'); for (const y of [0.7, 0.8]) K.cyl(0, h * y, 0, 0.18, 0.18, 0.08, 8, { top: false });
  if (bird) gull(K, 0, h, 0, K.R() * TAU, 1.2);
}

/** Beach parasol with a towel and a deck chair. */
export function beachSet(K, col) {
  K.push(0, 0, 0, 0, 0.12);
  K.mat(C.white); K.cyl(0, -0.3, 0, 0.04, 0.04, 2.9, 6);
  K.mat(col, 'cloth');
  K.cells(10, 2, (u, v) => { const a = u * TAU, r = 1.6 * (1 - v) + 0.02; return [Math.cos(a) * r, 2.05 + v * 0.55 + Math.sin(v * Math.PI) * 0.08, Math.sin(a) * r]; }, (i) => (i % 2 ? C.white : col), { two: true, flip: true });
  finial(K, 0, 2.58, 0, 0.6);
  K.pop();
  // deck chair
  K.push(0.9, 0, 0.3, 0.3);
  K.mat(0xc4925e, 'wood');
  for (const s of [-0.32, 0.32]) { K.beam([s, 0, 0.5], [s, 1.0, -0.5], 0.05, 0.06, { b: 0 }); K.beam([s, 0, -0.5], [s, 0.45, 0.55], 0.05, 0.06, { b: 0 }); }
  K.mat(col, 'cloth');
  K.cells(4, 4, (u, v) => [(u - 0.5) * 0.6, 0.45 + v * 0.55 - Math.sin(v * Math.PI) * 0.3, 0.55 - v * 1.05], (i) => (i % 2 ? C.white : col), { two: true });
  K.pop();
  // beach ball
  for (let i = 0; i < 6; i++) { K.mat([0xe8503a, C.white, C.gold, C.white, C.blue, C.white][i], 'plain', FX.gloss); K.lathe(-0.9, 0.25, 0.9, Array.from({ length: 7 }, (_, k) => { const a = -HP + (k / 6) * Math.PI; return [Math.cos(a) * 0.26, Math.sin(a) * 0.26]; }), 3, { a0: (i / 6) * TAU, arc: TAU / 6 }); }
}

/** Flat striped towel. */
export function towel(K, col) {
  K.mat(col, 'cloth');
  K.cells(1, 8, (u, v) => [(u - 0.5) * 1.0, 0.04, (0.5 - v) * 1.9], (i, j) => (j % 2 ? C.white : col));
}

/** Five-pointed star in the XY plane. */
function star(K, r, d, inner = 0.45) {
  const pts = Array.from({ length: 10 }, (_, i) => { const a = HP + (i / 10) * TAU, q = i % 2 ? r * inner : r; return [Math.cos(a) * q, Math.sin(a) * q]; });
  for (let i = 0; i < 10; i++) {
    const [ax, ay] = pts[i], [bx, by] = pts[(i + 1) % 10], mx = (ax + bx) / 2, my = (ay + by) / 2;
    K.face([[ax, ay, 0], [bx, by, 0], [0, 0, d]], [mx, my, r * 0.6]);
    K.face([[ax, ay, 0], [bx, by, 0], [0, 0, -d]], [mx, my, -r * 0.6]);
  }
}

/** Scallop shell fanning upward in the XY plane. */
function scallop(K, r, col) {
  const n = 9;
  for (let i = 0; i < n; i++) {
    const a0 = 0.25 + (i / n) * (Math.PI - 0.5), a1 = 0.25 + ((i + 1) / n) * (Math.PI - 0.5), am = (a0 + a1) / 2;
    K.mat(i % 2 ? col : mul(col, 0.92), 'plain', FX.gloss);
    K.grid(2, 5, (u, v) => {
      const a = a0 + (a1 - a0) * u, rr = r * (0.08 + 0.92 * v) * (0.85 + 0.15 * Math.sin(am)) * (u === 0.5 ? 1.04 : 1);
      return [Math.cos(a) * rr, Math.sin(a) * rr, -Math.sin(v * Math.PI * 0.8) * r * 0.3 + (u === 0.5 ? -0.06 * r * v : 0)];
    }, { two: true });
  }
}

/** Tide shrine: a great shell cradling a golden star. */
export function tideShrine(K) {
  K.mat(C.stone, 'masonry'); K.lathe(0, -1.5, 0, [[1.7, 0, 0.7], [1.7, 1.75]], 8, { a0: Math.PI / 8 });
  K.mat(C.marble, 'stone'); K.lathe(0, 0.25, 0, [[1.78, 0], [1.78, 0.12], [0, 0.12]], 8, { a0: Math.PI / 8 });
  K.mat(C.marble2, 'stone'); K.lathe(0, 0.37, 0, [[1.25, 0], [1.2, 0.3], [0, 0.3]], 8, { a0: Math.PI / 8 });
  K.mat(C.pink, 'plain', FX.gloss); K.lathe(0, 0.47, 0, [[1.245, 0], [1.23, 0.1]], 8, { a0: Math.PI / 8 });
  K.push(0, 0.6, -0.45, 0, -0.15); scallop(K, 2.1, 0xffd0d8); K.pop();
  K.push(0, 0.95, -0.2, 0, HP - 0.1); scallop(K, 1.0, 0xffe0e4); K.pop();
  K.mat(C.gold, 'plain', FX.gloss); K.cyl(0, 0.6, -0.1, 0.12, 0.06, 0.8, 8);
  K.push(0, 1.85, -0.1);
  K.mat(C.gold, 'plain', FX.gloss); star(K, 0.85, 0.22);
  K.push(0, 0, 0, 0, 0, Math.PI / 5); K.mat(0xc88a30, 'plain', FX.gloss); star(K, 0.7, 0.16); K.pop();
  K.mat(0xff3050, 'plain', FX.glow); K.ball(0, 0, 0.2, 0.2, 0.2, 0.12, 10, 6, { ao: 0 });
  K.mat(C.gold, 'plain', FX.gloss); K.torus(0, 0, 0.2, 0.22, 0.04, 12, 4);
  K.pop();
  for (const s of [-1, 1]) {
    K.mat(C.marble, 'stone'); K.lathe(s * 1.25, 0.37, 0.75, [[0.18, 0], [0.1, 0.15], [0.08, 0.6], [0.2, 0.75], [0, 0.78]], 8);
    drop(K, s * 1.25, 1.35, 0.75, 0.16, 0x6a9ad8, FX.glow);
  }
  // offerings
  for (let i = 0; i < 5; i++) flower(K, -0.6 + i * 0.3, 0.42, 1.45 - Math.abs(i - 2) * 0.1, 0.12, i % 2 ? 0xff8ab0 : 0xfff4f0, [0, 1, 0.2]);
}
