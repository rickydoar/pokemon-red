import { FX, mul, mix, curve, archPts } from '../../../town/kit.js';
import { PAL, lantern, gableRoof, gableFill, windowUnit, wallLantern, stone, FLOWERS } from '../../../town/parts.js';
import { barrel, crate, clothPanel, flag } from '../../../town/props.js';
import { TAU, HP, COL } from '../../regions/viridian/util.js';

// Hand-built props for the Viridian side trails. Authored at the origin of K, facing +Z.

const WOOD = 0x93603c, DARK = 0x6e4630, LIGHT = 0xc08c5c, STRAW = 0xe2b85a, HONEY = 0xf0a020;
const STONES = [0xc4b8a2, 0xb2aa9c, 0xcfc2a8, 0xa8a49a, 0xbcae94];
const MOSS = 0x6f9a40;

const hex = (r, cx = 0, cy = 0) => Array.from({ length: 6 }, (_, i) => [cx + Math.cos((i / 6) * TAU + HP) * r, cy + Math.sin((i / 6) * TAU + HP) * r]);
const disc = (K, x, y, z, r, d, seg = 16) => { K.push(x, y, z, 0, HP); K.cyl(0, 0, 0, r, r, d, seg, { b: 0 }); K.pop(); };
const moss = (K, x, y, z, r, sy = 0.25) => { K.mat(K.vary(MOSS, 0.12), 'leaf', FX.leaf); K.ball(x, y, z, r, r * sy, r * 0.8, 8, 4, { wob: 0.2 }); };

// ================= Honeybell Meadow =================

/** Coiled straw skep. */
export function skep(K, x, y, z, s = 1) {
  K.push(x, y, z, 0, 0, 0, s);
  const prof = [[0.36, 0, 0.7]], n = 7;
  for (let i = 0; i < n; i++) {
    const t0 = i / n, t1 = (i + 1) / n, R = (t) => 0.4 * Math.sqrt(Math.max(0.02, 1 - t * t * 0.98)) * (0.95 + 0.12 * Math.sin(t * 3));
    prof.push([R((t0 + t1) / 2) + 0.035, ((t0 + t1) / 2) * 0.72, 1.08], [R(t1) - 0.01, t1 * 0.72, 0.72]);
  }
  prof.push([0, 0.75]);
  K.mat(K.vary(STRAW, 0.07), 'thatch'); K.lathe(0, 0, 0, prof, 12, { crease: 0.2 });
  K.mat(0x3a2414); K.extrude(archPts(0.16, 0.13, 0.07, 5), 0.3, 0.43, { b: 0, back: false });
  K.pop();
}

/** Stacked box hive on legs. */
export function hive(K, col = 0xfff0c8) {
  K.mat(DARK, 'wood'); for (const a of [-1, 1]) for (const b of [-1, 1]) K.box(a * 0.26, 0.1, b * 0.22, 0.09, 0.8, 0.09, { b: 0 });
  K.mat(WOOD, 'wood'); K.box(0, 0.5, 0.06, 0.8, 0.07, 0.86);
  for (let i = 0; i < 3; i++) {
    K.mat(K.vary(i === 1 ? mix(col, HONEY, 0.45) : col, 0.04), 'wood'); K.box(0, 0.68 + i * 0.3, 0, 0.7, 0.28, 0.62, { b: 0.025, ao: 0.15 });
    K.mat(DARK, 'wood'); K.box(0, 0.72 + i * 0.3, 0.315, 0.22, 0.05, 0.03, { b: 0 });
  }
  K.mat(0x3a2414); K.box(0, 0.57, 0.312, 0.36, 0.05, 0.02, { b: 0 });
  K.mat(COL.green, 'clay'); K.lathe(0, 1.42, 0, [[0, 0], [0.62, 0], [0.62, 0.07], [0.08, 0.38], [0, 0.38]], 4, { a0: HP / 2 });
  K.mat(COL.gold, 'plain', FX.gloss); K.ball(0, 1.84, 0, 0.07, 0.07, 0.07, 6, 4);
}

function jar(K, x, y, z, s = 1) {
  K.mat(K.vary(HONEY, 0.1), 'plain', FX.gloss); K.lathe(x, y, z, [[0.08 * s, 0], [0.11 * s, 0.06 * s], [0.11 * s, 0.15 * s], [0.07 * s, 0.2 * s]], 8);
  K.mat(K.pick([0xe86a5a, 0xfff4e0, 0x6aa8d8]), 'cloth'); K.lathe(x, y + 0.18 * s, z, [[0.11 * s, 0], [0.09 * s, 0.06 * s], [0, 0.08 * s]], 8);
  K.mat(0xfff4dc); K.lathe(x, y + 0.07 * s, z, [[0.114 * s, 0], [0.114 * s, 0.06 * s]], 8);
}

/** Table of honey jars. */
export function honeyTable(K) {
  K.mat(LIGHT, 'planks'); K.box(0, 0.82, 0, 1.8, 0.08, 0.8);
  K.mat(WOOD, 'wood'); for (const a of [-1, 1]) for (const b of [-1, 1]) K.box(a * 0.78, 0.3, b * 0.3, 0.1, 1.1, 0.1, { b: 0.01 });
  K.box(0, 0.3, 0, 1.6, 0.05, 0.5, { b: 0 });
  K.mat(0xf2c040, 'gingham'); K.box(0, 0.865, 0, 1.5, 0.012, 0.84, { b: 0 }); K.box(0, 0.74, 0.42, 1.5, 0.26, 0.012, { b: 0 });
  for (let i = 0; i < 5; i++) jar(K, -0.6 + i * 0.3, 0.87, 0.18, 1.1);
  for (let i = 0; i < 3; i++) jar(K, -0.5 + i * 0.34, 0.87, -0.15, 1.5);
  // honeycomb slab
  K.mat(0xc8781a, 'plain', FX.gloss); K.push(0.55, 0.87, -0.12, 0.3, -HP); K.extrude(hex(0.2), 0, 0.1, { b: 0.02 }); K.pop();
  K.push(-0.4, 0.32, 0, 0.1); crate(K, 0.4); K.pop();
}

/** Open-fronted bee house: 5.6 x 2.2 m, shelves of skeps under a thatched roof. */
export function beeHouse(c) {
  const { K } = c, hw = 2.8, hd = 1.0, H = 2.5;
  K.mat(0xa89c8a, 'masonry'); K.box(0, -0.3, 0, hw * 2 + 0.4, 1.2, hd * 2 + 0.4, { b: 0.05, ao: 0.3 });
  K.mat(0xd2c6ae, 'stone'); K.box(0, 0.33, 0, hw * 2 + 0.5, 0.1, hd * 2 + 0.5, { b: 0.03 });
  // back and side walls
  K.mat(0xb07a4c, 'boards'); K.box(0, (0.35 + H) / 2, -hd + 0.06, hw * 2, H - 0.35, 0.12, { b: 0, ao: 0.3 });
  for (const s of [-1, 1]) K.box(s * (hw - 0.06), (0.35 + H) / 2, -0.2, 0.12, H - 0.35, hd * 2 - 0.4, { b: 0, ao: 0.3 });
  K.mat(DARK, 'wood');
  for (const x of [-hw, -0.95, 0.95, hw]) K.box(x, (0.35 + H) / 2, hd - 0.1, 0.18, H - 0.35, 0.18, { ao: 0.2 });
  K.box(0, H, hd - 0.1, hw * 2 + 0.4, 0.22, 0.22); K.box(0, H, -hd + 0.1, hw * 2 + 0.4, 0.22, 0.22);
  for (const x of [-hw, -0.95, 0.95, hw]) for (const s of [-1, 1]) if (Math.abs(x + s) < hw + 0.5) K.beam([x, H - 0.6, hd - 0.1], [x + s * 0.5, H - 0.05, hd - 0.1], 0.1, 0.1, { b: 0 });
  // shelves of skeps
  for (const [y, n] of [[0.62, 5], [1.5, 5]]) {
    K.mat(LIGHT, 'planks'); K.box(0, y, -0.25, hw * 2 - 0.2, 0.1, 1.2);
    for (let i = 0; i < n; i++) skep(K, -2.1 + i * 1.05 + K.rnd(-0.05, 0.05), y + 0.05, -0.15, y > 1 ? 0.95 : 1.02);
  }
  // thatched roof in overlapping courses
  thatch(K, hw + 0.55, hd + 0.7, H + 0.05, 1.7);
  for (const s of [-1, 1]) {
    K.push(s * (hw - 0.05), 0, 0, s * HP); K.mat(0xb07a4c, 'boards');
    K.extrude([[-hd - 0.2, H - 0.05], [hd + 0.2, H - 0.05], [hd + 0.2, H + 0.3], [0, H + 1.65], [-hd - 0.2, H + 0.3]], -0.06, 0.06, { b: 0 }); K.pop();
  }
  // honeycomb crest over the middle bay
  K.push(0, H + 0.55, hd + 0.75);
  K.mat(DARK, 'wood'); K.extrude(hex(0.62), -0.1, 0.05, { b: 0.03 });
  K.mat(HONEY, 'plain', FX.gloss);
  K.extrude(hex(0.17), 0.04, 0.12, { b: 0.02, back: false });
  for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; K.col(K.vary(0xf6c040, 0.1)); K.extrude(hex(0.17, Math.cos(a) * 0.32, Math.sin(a) * 0.32), 0.04, 0.12, { b: 0.02, back: false }); }
  K.pop();
  K.mat(DARK, 'wood'); K.box(0, H + 0.1, hd + 0.35, 0.14, 0.14, 0.9, { b: 0 });
  for (const s of [-1, 1]) { K.mat(PAL.iron); K.rod([s * 1.9, H - 0.1, hd - 0.1], [s * 1.9, H - 0.25, hd - 0.1], 0.015, 0.015, 4); lantern(K, s * 1.9, H - 0.45, hd - 0.1, 0.9); }
}

/** Soft thatched gable roof, ridge along X. */
function thatch(K, X, E, y, rise) {
  const Y = (t) => y + rise * Math.pow(t, 1.15);
  for (const s of [-1, 1]) {
    const rows = 5;
    for (let r = 0; r < rows; r++) {
      const t0 = r / rows, t1 = Math.min(1, t0 + 1.5 / rows), ph = K.R() * 9;
      K.mat(K.vary(mix(0xc89a48, 0xe0b868, r / rows), 0.05), 'thatch');
      K.grid(14, 3, (u, v) => {
        const x = (u * 2 - 1) * X, t = t0 + (t1 - t0) * v, edge = 1 - Math.pow(Math.abs(u * 2 - 1), 8);
        const lift = 0.26 * (1 - v) + 0.08 + 0.03 * Math.sin(x * 3 + ph);
        return [x, Y(t) + lift - (1 - edge) * 0.12 - (v === 0 ? 0.12 : 0), s * E * (1 - t) * 1.0 + s * (v === 0 ? 0.06 : 0), 0.72 + v * 0.35];
      }, { n: () => [0, 0.8, s * 0.6], su: X * 2, sv: 0.8 });
    }
    K.mat(0x7a5a34, 'thatch');
    K.grid(4, 2, (u, v) => [(u * 2 - 1) * (X - 0.1), Y(v) - 0.08, s * (E - 0.1) * (1 - v), 0.6], { n: () => [0, -0.8, -s * 0.6] });
  }
  K.mat(0xa87c3c, 'thatch'); K.rod([-X + 0.15, y + rise + 0.02, 0], [X - 0.15, y + rise + 0.02, 0], 0.24, 0.24, 8, { bottom: true });
  K.mat(0x6e4a2a, 'rope'); for (let x = -X + 0.5; x < X - 0.4; x += 0.9) K.rod([x, y + rise + 0.02, 0], [x + 0.06, y + rise + 0.02, 0], 0.255, 0.255, 8, { top: false });
}

/** Crook post where the bell hangs. */
export function bellPost(K) {
  K.mat(WOOD, 'wood'); K.box(0, 1.1, 0, 0.18, 2.8, 0.18, { ao: 0.3 });
  K.box(0.4, 2.35, 0, 1.1, 0.14, 0.14); K.beam([0.05, 1.85, 0], [0.5, 2.3, 0], 0.1, 0.1);
  K.mat(0xa89c8a, 'stone'); K.box(0, 0.1, 0, 0.5, 0.5, 0.5, { b: 0.08 });
  K.mat(PAL.iron, 'plain', FX.gloss); K.rod([0.8, 2.3, 0], [0.8, 2.1, 0], 0.02, 0.02, 4); K.torus(0.8, 2.03, 0, 0.07, 0.018, 8, 4);
  // a ribbon left where the bell used to hang
  K.mat(0xe8503e, 'cloth'); K.rbox(0.8, 1.8, 0, 0.07, 0.36, 0.015, 0, 0, 0.12, { b: 0 }); K.rbox(0.86, 1.84, 0.01, 0.06, 0.28, 0.015, 0, 0.4, 0.3, { b: 0 });
}

// ================= Willowmere landing =================

/** Angler's hut, 4.2 x 3.4 m. Returns the chimney top. */
export function hut(c) {
  const { K } = c, hw = 2.1, hd = 1.7, y0 = 0.45, H = 2.9, wall = 0xd8c8a8, trim = 0x3f7f9a;
  K.mat(0x9c9284, 'masonry'); K.box(0, -0.4, 0, hw * 2 + 0.3, 1.7, hd * 2 + 0.3, { b: 0.05, ao: 0.3 });
  K.mat(wall, 'boards'); K.box(0, (y0 + H) / 2, 0, hw * 2, H - y0, hd * 2, { b: 0.02, ao: 0.25, skip: 'y' });
  K.mat(DARK, 'wood');
  for (const a of [-1, 1]) for (const b of [-1, 1]) K.box(a * hw, (y0 + H) / 2, b * hd, 0.24, H - y0, 0.24);
  for (const s of [-1, 1]) { K.box(0, y0 + 0.08, s * hd, hw * 2, 0.16, 0.16); K.box(s * hw, y0 + 0.08, 0, 0.16, 0.16, hd * 2); K.box(0, H - 0.05, s * hd, hw * 2 + 0.2, 0.2, 0.2); K.box(s * hw, H - 0.05, 0, 0.2, 0.2, hd * 2); }
  const R = gableRoof(K, { hl: hw, hd, y: H + 0.05, rise: 1.8, over: 0.6, gover: 0.5, col: 0x3c6c9a, alt: 0x5a88b0, trim: 0xf0e6d0, under: LIGHT, barge: 0xf0e6d0, ridge: 0x2c5078, arch: 0.06, tw: 0.6, step: 0.45, lite: true, rafters: false });
  for (const s of [-1, 1]) {
    K.push(s * (hw - 0.04), 0, 0, s * HP); K.mat(wall, 'boards'); gableFill(K, R, hd, H + 0.05, hw);
    K.mat(DARK, 'wood'); K.box(0, H + 0.8, 0.05, 0.16, 1.6, 0.1, { b: 0 });
    K.push(0, 0, 0.04); windowUnit(K, 0, 1.75, 0.9, 0.9, { flat: true, shutter: trim, lit: true }); K.pop();
    K.pop();
  }
  K.push(0, 0, hd);
  // door
  K.mat(DARK, 'wood'); K.extrude(archPts(1.35, 2.15, 0.4, 8).map(([a, b]) => [a - 0.8, b + y0]), 0, 0.08, { b: 0.02, back: false });
  K.mat(trim, 'planks'); K.extrude(archPts(1.05, 2.0, 0.35, 8).map(([a, b]) => [a - 0.8, b + y0]), 0.05, 0.13, { b: 0.02, back: false });
  K.mat(mul(trim, 0.7), 'wood'); for (const y of [0.5, 1.4]) K.box(-0.8, y0 + y, 0.14, 1.0, 0.12, 0.04, { b: 0 });
  K.mat(PAL.brass, 'plain', FX.gloss); K.ball(-0.45, y0 + 1.0, 0.2, 0.06, 0.06, 0.06, 6, 4);
  windowUnit(K, 1.05, 1.75, 0.95, 0.95, { flat: true, shutter: trim, sw: 0.36, flowers: FLOWERS[1], lit: true });
  wallLantern(K, 0.1, 2.2);
  // life ring
  K.mat(0xf6efe2, 'plain', FX.gloss); K.torus(-1.75, 1.9, 0.1, 0.2, 0.07, 12, 6);
  K.col(0xe04a3a); for (let i = 0; i < 4; i++) K.ball(-1.75 + Math.cos(i * HP + 0.78) * 0.2, 1.9 + Math.sin(i * HP + 0.78) * 0.2, 0.1, 0.085, 0.085, 0.085, 6, 4);
  // sign over the door
  K.mat(DARK, 'wood'); K.box(-0.8, 2.78, 0.12, 1.7, 0.4, 0.08);
  c.label('TACKLE', -0.8, 2.78, 0.17, 1.56, 0.32, { bg: '#2f5f86', fg: '#fff3d6', edge: null }, 64);
  K.pop();
  // porch and step
  K.mat(LIGHT, 'planks'); K.box(0, 0.2, hd + 0.6, hw * 2 + 0.2, 0.5, 1.2, { b: 0.02 });
  K.mat(0xc4b8a2, 'stone'); K.box(-0.8, 0.05, hd + 1.45, 1.6, 0.4, 0.55, { b: 0.05 });
  K.push(1.6, 0.45, hd + 0.6); barrel(K, 0.8); K.pop();
  K.push(0.8, 0.45, hd + 0.55, 0.3); crate(K, 0.55); K.pop();
  // rods leaning on the wall
  for (let i = 0; i < 3; i++) { K.mat(0xc8a060, 'wood'); K.rod([hw + 0.5, 0, -1.2 + i * 0.25], [hw + 0.1, 2.6, -0.9 + i * 0.2], 0.025, 0.012, 4); }
  // chimney
  K.mat(0xa89c8c, 'masonry'); K.box(1.2, 3.9, -0.7, 0.7, 2.6, 0.7, { b: 0.04 });
  K.mat(0xcfc3ac, 'stone'); K.box(1.2, 5.25, -0.7, 0.9, 0.18, 0.9, { b: 0.04 });
  return K.world(1.2, 5.5, -0.7);
}

/** Net drying on a frame. */
export function netRack(c) {
  const { K, W } = c;
  K.mat(WOOD, 'wood'); for (const s of [-1, 1]) K.cyl(s * 1.3, -0.4, 0, 0.08, 0.07, 2.5, 6);
  K.rod([-1.5, 1.95, 0], [1.5, 1.95, 0], 0.05, 0.05, 6, { bottom: true });
  W.push(0, 1.92, 0); W.mat(0xd8c8a0, 'rope', FX.cloth); W.phase = W.R(); W.swayFn = (x, y) => Math.max(0, -y / 1.5) * 0.2;
  const at = (u, v) => [(u - 0.5) * 2.4, -v * (1.3 + 0.2 * Math.sin(u * Math.PI)), 0.05 * Math.sin(u * 8)];
  for (let i = 0; i <= 10; i++) W.grid(1, 3, (a, v) => at(i / 10 + a * 0.012, v), { n: () => [0, 0.4, 1] });
  for (let j = 1; j <= 6; j++) W.grid(6, 1, (u, a) => at(u, j / 6 - a * 0.02), { n: () => [0, 0.4, 1] });
  W.swayFn = null; W.pop();
  for (let i = 0; i < 5; i++) { K.mat(i % 2 ? 0xf6efe2 : 0xe8603a, 'plain', FX.gloss); K.ball(-1 + i * 0.5, 1.85, 0.06, 0.09, 0.09, 0.09, 6, 4); }
}

/** Fishing rod propped in a forked stick, line dropping toward +Z. */
export function rod(K, drop = 1) {
  K.mat(DARK, 'wood'); K.rod([0, -0.2, 0.3], [0, 0.75, 0.3], 0.03, 0.025, 4);
  K.mat(0xc8a060, 'wood'); K.tube(curve([[0, 0.3, -0.5], [0, 0.78, 0.3], [0, 1.5, 1.6], [0, 1.75, 2.6]], 6), (t) => 0.03 - t * 0.02, 4);
  K.mat(0xf4f0e8); K.tube([[0, 1.75, 2.6], [0, -drop, 2.9]], 0.008, 3);
  K.mat(0xe8402e, 'plain', FX.gloss); K.ball(0, -drop + 0.05, 2.9, 0.08, 0.08, 0.08, 6, 4);
}

export function bucket(K, x, y, z) {
  K.mat(0x8a96a4, 'plain', FX.gloss); K.lathe(x, y, z, [[0.16, 0], [0.22, 0.36], [0.2, 0.36], [0.18, 0.25, 0.5]], 10);
  K.mat(0x4a90b8, 'plain', FX.gloss); K.lathe(x, y + 0.28, z, [[0.19, 0], [0, 0]], 10);
}

// ================= Watchtower =================

/** Ruined round tower of radius r. Height falls away toward +X. */
export function tower(K, fol, r = 3.2) {
  const n = 18, ch = 0.7, th = 0.8;
  const top = (a) => 10 + 3 * Math.cos(a - 3.6) + 0.9 * Math.sin(a * 5 + 1);
  // battered plinth
  K.mat(0x8e867a, 'masonry'); K.lathe(0, -2, 0, [[r + 0.7, 0, 0.6], [r + 0.55, 2.4], [r + 0.1, 3.2], [r - 0.3, 3.2]], n);
  K.mat(0x6e665c, 'stone');
  for (let i = 0; i < n; i++) {
    const a = ((i + 0.5) / n) * TAU, h = Math.round(top(a) / ch) * ch, w = (TAU * r) / n;
    K.push(Math.cos(a) * r, 0, Math.sin(a) * r, HP - a);
    K.mat(0x7a7266, 'stone'); K.box(0, h / 2 + 0.4, -th / 2 - 0.06, w + 0.12, h - 0.8, th - 0.12, { b: 0 });
    for (let y = 1.1, row = 0; y < h - 0.1; y += ch, row++) {
      const split = row % 2 ? 0.35 : 0.65, front = Math.sin(a) > -0.6;
      if (front) { stone(K, -w / 2 + (w * split) / 2, y + ch / 2, w * split + 0.02, ch - 0.03, 0.1, K.pick(STONES), -0.1); stone(K, w / 2 - (w * (1 - split)) / 2, y + ch / 2, w * (1 - split) + 0.02, ch - 0.03, 0.1, K.pick(STONES), -0.1); }
      else stone(K, 0, y + ch / 2, w + 0.04, ch - 0.03, 0.1, K.pick(STONES), -0.1);
    }
    // broken crown
    K.mat(K.vary(0xb8ac98, 0.08), 'stone'); K.rbox(K.rnd(-0.1, 0.1), h + 0.15, -th / 2, w * K.rnd(0.6, 1), 0.45, th, K.rnd(-0.06, 0.06), K.rnd(-0.1, 0.1), K.rnd(-0.08, 0.08), { b: 0.08 });
    if (i % 3 === 0) moss(K, 0, h + 0.38, -th / 2, 0.5);
    // string course
    K.mat(0xd2c6ae, 'stone'); K.box(0, 4.85, 0.05, w + 0.1, 0.26, 0.3, { b: 0.05 });
    if (i % 4 === 1 && h > 8) {
      K.mat(0x2a2630); K.extrude(archPts(0.5, 1.3, 0.25, 6).map(([p, q]) => [p, q + 5.8]), -0.05, 0.04, { b: 0, back: false });
      K.mat(0xd2c6ae, 'stone'); K.box(0, 5.75, 0.08, 0.85, 0.16, 0.3); K.box(0, 7.2, 0.06, 0.3, 0.3, 0.2);
    }
    K.pop();
    if (i % 2 === 0 && h > 6) {
      const ca = Math.cos(a), sa = Math.sin(a), p = K.world(ca * (r + 0.12), h + 0.2, sa * (r + 0.12)), o = K.world(0, 0, 0);
      const l = Math.hypot(p.x - o.x, p.z - o.z);
      fol.vine(p.x, p.y, p.z, (p.x - o.x) / l, (p.z - o.z) / l, 1.6 + K.R(), 2 + K.R() * 3.5, { out: 0.15 });
    }
  }
  // inner floor and snapped beams
  K.mat(0x5a4a3a, 'planks'); K.lathe(0, 5, 0, [[r - 0.6, 0], [0, 0]], n);
  K.mat(DARK, 'wood');
  K.beam([-r + 0.7, 9.6, -0.5], [0.8, 8.6, 0.2], 0.34, 0.34); K.beam([-r + 1.1, 10.6, -1.6], [1.4, 7.2, -1.2], 0.3, 0.3); K.beam([-1, 10, -r + 0.9], [-0.4, 9.8, 0.8], 0.3, 0.3);
  // doorway
  K.push(0, 0, r + 0.05, 0, 0, 0, 1.2);
  K.mat(0x2a2630); K.extrude(archPts(1.5, 2.6, 0.75, 10).map(([p, q]) => [p, q + 0.9]), -0.3, 0.06, { b: 0, back: false });
  for (let i = 0; i <= 8; i++) {
    const a = (i / 8) * Math.PI; K.mat(K.vary(0xd6cab2, 0.06), 'stone');
    K.rbox(Math.cos(a) * 0.95, 2.75 + Math.sin(a) * 0.95, 0.1, 0.36, 0.46, 0.4, 0, 0, a - HP, { b: 0.05 });
  }
  for (const s of [-1, 1]) for (let j = 0; j < 4; j++) { K.mat(K.vary(0xd0c4ac, 0.06), 'stone'); K.box(s * 0.95, 1.1 + j * 0.46, 0.12, j % 2 ? 0.5 : 0.4, 0.44, 0.44, { b: 0.05 }); }
  K.pop();
  // ivy climbing from the foot
  for (const a of [0.4, 2.5, 4.2]) {
    const pts = []; for (let i = 0; i <= 6; i++) { const b = a + Math.sin(i * 1.3) * 0.18, rr = r + (i ? 0.15 : 0.6); pts.push(K.world(Math.cos(b) * rr, 0.3 + i * 0.9, Math.sin(b) * rr).toArray()); }
    fol.wrap(pts, 0.32, { pal: 7, size: 0.55 });
  }
}

function nest(K, x, y, z, s = 1) {
  K.push(x, y, z, 0, 0, 0, s);
  K.mat(0x9a7448, 'thatch'); K.lathe(0, 0, 0, [[0.2, 0, 0.7], [0.42, 0.1], [0.5, 0.26], [0.44, 0.36, 1.1], [0.32, 0.32, 0.8], [0.2, 0.2, 0.5], [0, 0.18, 0.4]], 12);
  K.mat(0x7a5a38, 'wood');
  for (let i = 0; i < 14; i++) {
    const a = i * 2.4, b = a + 1.3, yy = 0.12 + (i % 4) * 0.07, rr = 0.47 + (i % 3) * 0.03;
    K.col(K.vary(0x8a6440, 0.2)); K.rod([Math.cos(a) * rr, yy, Math.sin(a) * rr], [Math.cos(b) * (rr + 0.08), yy + 0.08, Math.sin(b) * (rr + 0.08)], 0.025, 0.02, 3, { top: false });
  }
  K.mat(0xc86a3a, 'plain'); K.rbox(0.2, 0.42, 0.3, 0.08, 0.3, 0.02, 0.5, 0.6, 0.4, { b: 0 });
  K.pop();
}

/** Stepped ruin wall carrying three nests, 5.4 m wide. */
export function nestWall(K) {
  const steps = [[-1.8, 0.9], [0, 1.9], [1.8, 3.0]];
  for (const [x, h] of steps) {
    K.mat(0x7a7266, 'stone'); K.box(x, h / 2 - 0.4, 0, 1.8, h + 0.8, 0.8, { b: 0 });
    for (let y = -0.1, row = 0; y < h - 0.2; y += 0.5, row++) {
      const hh = Math.min(0.5, h - y), cuts = row % 2 ? [-0.9, -0.4, 0.4, 0.9] : [-0.9, 0, 0.9];
      for (let i = 0; i < cuts.length - 1; i++) for (const f of [0, Math.PI]) {
        K.push(x, 0, 0, f); stone(K, (cuts[i] + cuts[i + 1]) / 2, y + hh / 2, cuts[i + 1] - cuts[i] - 0.02, hh - 0.02, 0.1, K.pick(STONES), 0.38); K.pop();
      }
    }
    K.mat(K.vary(0xcfc3ac, 0.05), 'stone'); K.box(x, h + 0.06, 0.05, 1.9, 0.2, 1.15, { b: 0.06 });
    nest(K, x, h + 0.14, 0.12, 1.35);
  }
  // end faces
  for (const [x, h, f] of [[2.7, 3.0, HP], [-2.7, 0.9, -HP]]) { K.push(x, 0, 0, f); for (let y = 0; y < h - 0.2; y += 0.5) stone(K, 0, y + 0.25, 0.9, 0.48, 0.1, K.pick(STONES), -0.02); K.pop(); }
  for (const [x, y0, y1] of [[-0.9, 1.0, 1.9], [0.9, 2.0, 3.0]]) { K.push(x, 0, 0, -HP); for (let y = y0; y < y1 - 0.2; y += 0.5) stone(K, 0, y + 0.25, 0.85, 0.48, 0.1, K.pick(STONES), -0.02); K.pop(); }
  moss(K, -2.4, 1.06, 0.2, 0.35); moss(K, 2.45, 3.16, -0.2, 0.35); moss(K, 0.7, 2.06, 0.3, 0.25);
  // a few fallen feathers
  for (let i = 0; i < 6; i++) { K.mat(i % 2 ? 0xc86a3a : 0xf0dcc0); K.rbox(K.rnd(-2.4, 2.4), 0.04, K.rnd(0.7, 1.5), 0.08, 0.015, 0.3, 0, K.R() * 6, 0, { b: 0 }); }
}

/** Broken wall segment along X with a ragged top. */
export function ruinWall(K, len, h) {
  const n = Math.max(2, Math.round(len / 1.1)), w = len / n;
  for (let i = 0; i < n; i++) {
    const x = -len / 2 + (i + 0.5) * w, t = (i + 0.5) / n, hh = Math.max(0.5, Math.round((h * (0.45 + 0.55 * Math.sin(t * Math.PI)) + K.rnd(-0.3, 0.3)) / 0.5) * 0.5);
    K.mat(0x7a7266, 'stone'); K.box(x, hh / 2 - 0.5, 0, w + 0.02, hh + 1, 0.6, { b: 0 });
    for (let y = -0.2; y < hh - 0.1; y += 0.5) for (const f of [0, Math.PI]) { K.push(x, 0, 0, f); stone(K, 0, y + 0.25, w - 0.02, 0.48, 0.1, K.pick(STONES), 0.28); K.pop(); }
    K.mat(K.vary(0xc4b8a2, 0.07), 'stone'); K.rbox(x, hh + 0.08, 0, w * 0.95, 0.24, 0.8, 0, K.rnd(-0.08, 0.08), K.rnd(-0.05, 0.05), { b: 0.06 });
    if (K.R() < 0.5) moss(K, x, hh + 0.2, 0, 0.4);
  }
}

/** Broken pillar. */
export function pillar(K, h = 2.4) {
  K.mat(0xa89c8a, 'stone'); K.box(0, -0.1, 0, 1.3, 1.0, 1.3, { b: 0.08, ao: 0.3 });
  for (let y = 0.4, i = 0; y < h; y += 0.7, i++) { K.mat(K.vary(0xc8bca6, 0.06), 'stone'); K.cyl(K.rnd(-0.03, 0.03), y, K.rnd(-0.03, 0.03), 0.46, 0.44, 0.68, 10, { b: 0.05 }); }
  const t = 0.4 + Math.ceil((h - 0.4) / 0.7) * 0.7;
  K.mat(0xc8bca6, 'stone'); K.rbox(0.1, t + 0.1, 0, 0.5, 0.4, 0.6, 0.2, 0.5, 0.3, { b: 0.08 });
  moss(K, -0.15, t, 0.1, 0.3);
}

/** Scattered fallen blocks. */
export function rubble(K, n = 5, r = 1.2) {
  for (let i = 0; i < n; i++) {
    const a = i * 2.4, d = r * Math.sqrt((i + 0.3) / n), s = K.rnd(0.35, 0.7);
    K.mat(K.vary(K.pick(STONES), 0.06), 'stone'); K.rbox(Math.cos(a) * d, s * 0.2, Math.sin(a) * d, s * 1.4, s * 0.8, s, K.rnd(-0.3, 0.3), K.R() * 3, K.rnd(-0.3, 0.3), { b: 0.07, ao: 0.3 });
  }
}

// ================= Bluebell Hollow =================

/** Tapered standing stone with a glowing rune on its face. */
export function menhir(K, h = 3, w = 0.6, rune = 0x8ab8ff) {
  const ph = K.R() * 9, lean = K.rnd(-0.06, 0.06);
  K.push(0, 0, 0, 0, K.rnd(-0.04, 0.04), lean);
  const R = (t) => w * (1 - 0.45 * t * t) * (t > 0.85 ? 0.3 + 0.7 * Math.sqrt(Math.max(0, 1 - ((t - 0.85) / 0.15) ** 2)) : 1);
  const base = K.vary(0x9aa0a8, 0.06);
  K.mat(base, 'stone');
  K.grid(10, 8, (u, v) => {
    const a = u * TAU, rr = R(v) * (1 + 0.1 * Math.sin(a * 3 + ph + v * 4)), y = -0.6 + v * (h + 0.6);
    return [Math.cos(a) * rr * 1.25, y, Math.sin(a) * rr * 0.8, 0.65 + v * 0.4];
  }, { flip: true, su: 3, sv: h, col: (u, v) => mix(base, 0x6a8a50, Math.max(0, 0.45 - v) * 1.6 + (v > 0.8 ? 0.35 : 0)) });
  K.ball(0, h - 0.03, 0, w * 0.24, 0.08, w * 0.16, 8, 4);
  // rune: a ring over a stem
  const zf = (y) => R((y + 0.6) / (h + 0.6)) * 0.8 * 1.1 + 0.03, cy = h * 0.58, s = w * 0.42;
  K.mat(rune, 'plain', FX.glow);
  K.torus(0, cy, zf(cy), s, 0.035, 14, 4);
  K.rod([0, cy - s, zf(cy - s)], [0, cy - s * 2.6, zf(cy - s * 2.6)], 0.035, 0.035, 4);
  K.ball(0, cy, zf(cy), s * 0.3, s * 0.3, 0.04, 6, 4);
  K.pop();
  moss(K, w * 0.6, 0.05, 0.3, w * 0.7, 0.4);
}

/** Trilithon: two uprights and a lintel. */
export function trilithon(K) {
  for (const s of [-1, 1]) { K.push(s * 1.7, 0, 0); menhir(K, 4.6, 0.85); K.pop(); }
  K.mat(0xa0a4aa, 'stone'); K.rbox(0, 4.8, 0, 5.4, 0.95, 1.3, 0, 0.04, 0.03, { b: 0.28 });
  moss(K, -1.3, 5.28, 0, 1.0); moss(K, 1.1, 5.32, 0.1, 0.8); moss(K, 0.1, 5.3, -0.2, 0.6);
}

/** Mossy spring basin of radius r. Water surfaces at y = 0.62 and 1.72. */
export function basin(K, r = 1.8) {
  K.mat(0x8a8e90, 'stone'); K.lathe(0, -0.6, 0, [[r + 0.3, 0, 0.6], [r + 0.25, 1.25], [r, 1.3], [r - 0.05, 1.0, 0.6], [0, 0.95, 0.5]], 20);
  const n = Math.round(r * 8);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU; K.mat(K.vary(0xa4a8a8, 0.1), 'stone');
    K.push(Math.cos(a) * (r + 0.15), 0.4, Math.sin(a) * (r + 0.15), -a); K.ball(0, 0, 0, 0.36, K.rnd(0.4, 0.5), 0.5, 7, 5, { wob: 0.15, ao: 0.4 }); K.pop();
    if (i % 3 === 0) moss(K, Math.cos(a) * (r + 0.15), 0.82, Math.sin(a) * (r + 0.15), 0.3, 0.3);
  }
  K.mat(0x9aa0a8, 'stone'); K.lathe(0, 0.3, 0, [[0.5, 0, 0.7], [0.36, 0.5], [0.26, 0.9], [0.5, 1.1], [0.85, 1.35], [0.88, 1.48], [0.76, 1.48], [0.6, 1.3, 0.7], [0, 1.28, 0.6]], 14);
  K.mat(0x8ab8ff, 'plain', FX.glow); K.lathe(0, 1.8, 0, [[0, -0.25], [0.16, 0.05], [0, 0.5]], 6, { crease: 2 });
}

// ================= Hopefuls' Camp =================

/** Round pavilion tent of radius r, open toward +Z. */
export function pavilion(c, col = 0xb8323a, r = 2.6) {
  const { K, W } = c, n = 14, wallH = 2.1, H = 4.6, cream = 0xfff0d4, gold = 0xeab648;
  const open = (i) => { const a = ((i + 0.5) / n) * TAU; return Math.abs(Math.atan2(Math.sin(a - HP), Math.cos(a - HP))) < 0.5; };
  const P = (a, rr, y) => [Math.cos(a) * rr, y, Math.sin(a) * rr];
  W.mat(col, 'cloth', FX.cloth);
  for (let i = 0; i < n; i++) {
    const a0 = (i / n) * TAU, a1 = ((i + 1) / n) * TAU, am = (a0 + a1) / 2, cc = i % 2 ? cream : col, nrm = () => [Math.cos(am), 0.5, Math.sin(am)];
    W.col(cc);
    W.grid(2, 5, (u, v) => { const a = a0 + (a1 - a0) * u, rr = (r + 0.35) * Math.pow(1 - v, 1.5) * (1 - 0.05 * Math.sin(u * Math.PI)) + 0.05; return [...P(a, rr, wallH + (H - wallH) * v), 0.85 + v * 0.2]; }, { n: nrm, su: 1.2, sv: 3 });
    W.col(gold); W.grid(2, 1, (u, v) => P(a0 + (a1 - a0) * u, r + 0.4, wallH + 0.02 - v * (0.22 + 0.14 * Math.sin(u * Math.PI))), { n: nrm });
    if (open(i)) continue;
    W.col(cc); W.grid(2, 2, (u, v) => [...P(a0 + (a1 - a0) * u, r * (1 - 0.03 * Math.sin(u * Math.PI)), -0.3 + v * (wallH + 0.4)), 0.75 + v * 0.25], { n: nrm, su: 1.2, sv: 2 });
  }
  // tied-back flaps
  W.col(mul(col, 0.9));
  for (const s of [-1, 1]) W.grid(2, 4, (u, v) => { const w = 0.7 * (1 - 0.75 * Math.sin(Math.min(1, v * 1.4) * HP)) + 0.15 * v; return [s * (1.15 - u * w), wallH - v * wallH, r - 0.25 + u * 0.25 + 0.1]; }, { n: () => [0, 0.3, 1] });
  K.mat(0x4a3a3a, 'cloth'); K.lathe(0, 0.03, 0, [[r - 0.05, 0], [0, 0]], n);
  K.mat(0x8a3a3a, 'cloth'); K.box(0, 0.05, 0.2, 1.6, 0.03, 3.4, { b: 0 });
  K.mat(DARK, 'wood'); K.cyl(0, 0, 0, 0.09, 0.07, H + 1.6, 6);
  K.mat(gold, 'plain', FX.gloss); K.ball(0, H + 0.05, 0, 0.18, 0.18, 0.18, 8, 5); K.ball(0, H + 1.65, 0, 0.1, 0.1, 0.1, 6, 4);
  W.push(0, H + 1.2, 0, 0.6); flag(W, 1.6, 0.7, col, { pennant: true, amp: 0.35 }); W.pop();
  // guy ropes and a supply table inside
  K.mat(PAL.rope, 'rope');
  for (let i = 0; i < n; i += 2) if (!open(i) && !open((i + n - 1) % n)) { const a = (i / n) * TAU; K.tube([P(a, r + 0.3, wallH), P(a, r + 1.3, -0.2)], 0.018, 3); }
  K.mat(LIGHT, 'planks'); K.box(0, 0.8, -1.0, 2.0, 0.08, 0.8); K.mat(DARK, 'wood'); for (const s of [-1, 1]) K.box(s * 0.85, 0.4, -1.0, 0.1, 0.8, 0.7, { b: 0 });
  K.mat(0xf0e0b8); K.box(-0.3, 0.85, -1.0, 0.9, 0.02, 0.6, { b: 0 });
  for (let i = 0; i < 3; i++) ball(K, 0.4 + i * 0.2, 0.93, -0.9 + (i % 2) * 0.15, 0.09);
  lantern(K, 0, 2.6, 0.3, 1.2);
}

function ball(K, x, y, z, r, top = 0xe8453a) {
  K.mat(0xfff8ee, 'plain', FX.gloss); K.ball(x, y, z, r, r, r, 10, 6);
  K.col(top); K.lathe(x, y, z, [0, 1, 2, 3].map((i) => [Math.cos((i / 3) * HP) * r * 1.03, Math.sin((i / 3) * HP) * r * 1.03]), 10);
  K.col(0x2e2c36); K.lathe(x, y - r * 0.1, z, [[r * 1.06, 0], [r * 1.06, r * 0.2]], 10);
  K.ball(x, y, z + r, r * 0.3, r * 0.3, r * 0.15, 6, 4);
}

/** Straw sparring dummy with a target on its chest. */
export function dummy(K) {
  K.mat(DARK, 'wood'); K.box(0, 0.05, 0, 1.1, 0.14, 0.18); K.box(0, 0.05, 0, 0.18, 0.14, 1.1);
  K.cyl(0, -0.3, 0, 0.08, 0.07, 2.3, 6);
  K.rod([-0.75, 1.45, 0], [0.75, 1.45, 0], 0.05, 0.05, 5, { bottom: true });
  K.mat(K.vary(0xd8b878, 0.06), 'cloth'); K.lathe(0, 0.7, 0, [[0, 0], [0.26, 0.03, 0.8], [0.34, 0.3], [0.33, 0.7], [0.22, 0.95], [0, 1.0]], 10);
  K.rod([-0.6, 1.45, 0], [0.6, 1.45, 0], 0.12, 0.12, 8, { bottom: true });
  K.ball(0, 1.9, 0, 0.24, 0.27, 0.24, 10, 7);
  K.mat(STRAW, 'thatch'); for (const s of [-1, 1]) K.rod([s * 0.58, 1.45, 0], [s * 0.85, 1.42, 0], 0.08, 0.15, 7);
  K.lathe(0, 0.55, 0, [[0.3, 0], [0.24, 0.2]], 9);
  K.mat(0x8a6a40, 'rope'); K.lathe(0, 1.64, 0, [[0.17, 0], [0.17, 0.07]], 8); K.lathe(0, 0.82, 0, [[0.31, 0], [0.33, 0.06]], 10);
  K.mat(0xd8403a); disc(K, 0, 1.2, 0.31, 0.24, 0.05);
  K.mat(0xfff4e0); disc(K, 0, 1.2, 0.32, 0.16, 0.05); K.mat(0xd8403a); disc(K, 0, 1.2, 0.33, 0.08, 0.05, 10);
}

/** Practice target on an easel. */
export function target(K) {
  K.mat(WOOD, 'wood');
  for (const s of [-1, 1]) K.beam([s * 0.6, -0.2, 0.2], [s * 0.15, 2.0, -0.15], 0.1, 0.1);
  K.beam([0, -0.2, -0.9], [0, 1.8, -0.15], 0.1, 0.1);
  K.push(0, 1.25, 0.1, 0, -0.15);
  K.mat(STRAW, 'thatch'); disc(K, 0, 0, -0.1, 0.75, 0.25, 18);
  [[0.66, 0xfff4e0], [0.5, 0x3a78c8], [0.34, 0xd8403a], [0.16, 0xf6c445]].forEach(([r, col], i) => { K.mat(col); disc(K, 0, 0, 0.14 + i * 0.012, r, 0.02, 18); });
  K.pop();
}

/** Banner pole. */
export function bannerPole(c, col, h = 4.6) {
  const { K, W } = c;
  K.mat(DARK, 'wood'); K.cyl(0, -0.4, 0, 0.1, 0.08, h + 0.4, 7, { k0: 0.7 });
  K.rod([-0.6, h - 0.3, 0.12], [0.6, h - 0.3, 0.12], 0.04, 0.04, 5, { bottom: true });
  K.mat(COL.gold, 'plain', FX.gloss); K.ball(0, h + 0.1, 0, 0.14, 0.14, 0.14, 8, 5);
  K.mat(0xa89c8a, 'stone'); K.cyl(0, -0.3, 0, 0.4, 0.32, 0.6, 8);
  W.push(0, h - 0.34, 0.14); clothPanel(W, 1.0, 1.9, col, { stripes: [col, COL.gold, col, col, col, col, COL.gold, col], nv: 8, nu: 3, amp: 0.2, shape: (v) => (v > 0.8 ? 1 - (v - 0.8) * 3.5 : 1) }); W.pop();
}

/** Timber arch over the path, half span s. */
export function campArch(c, s, title) {
  const { K, W } = c, H = 3.9;
  for (const q of [-1, 1]) {
    K.mat(WOOD, 'wood'); K.cyl(q * s, -0.5, 0, 0.2, 0.17, H + 1.0, 8, { k0: 0.7 });
    K.beam([q * s, H - 1.0, 0], [q * (s - 0.9), H, 0], 0.14, 0.14);
    K.mat(PAL.rope, 'rope'); K.cyl(q * s, H - 0.25, 0, 0.22, 0.22, 0.5, 8, { top: false });
    for (let i = 0; i < 5; i++) { K.mat(K.vary(0xb0a698, 0.1), 'stone'); K.ball(q * s + Math.cos(i * 1.26) * 0.32, 0.1, Math.sin(i * 1.26) * 0.32, 0.26, 0.2, 0.24, 6, 4, { wob: 0.15 }); }
    K.mat(PAL.iron); K.rod([q * (s - 0.5), H - 0.1, 0], [q * (s - 0.5), H - 0.5, 0], 0.015, 0.015, 3); lantern(K, q * (s - 0.5), H - 0.75, 0, 1.1);
    W.push(q * s, H + 0.75, 0, q > 0 ? 0 : Math.PI); flag(W, 0.9, 0.45, q > 0 ? 0x3a78c8 : 0xd8403a, { pennant: true, amp: 0.25 }); W.pop();
    K.mat(DARK, 'wood'); K.cyl(q * s, H + 0.4, 0, 0.04, 0.04, 0.7, 4);
  }
  K.mat(WOOD, 'wood'); K.rod([-s - 0.6, H, 0], [s + 0.6, H, 0], 0.16, 0.16, 8, { bottom: true });
  K.mat(DARK, 'wood'); K.box(0, H + 0.5, 0, 3.6, 0.75, 0.14, { b: 0.04 });
  const o = { bg: '#8a2e30', fg: '#fff3d6', edge: '#f0c060' };
  c.label(title, 0, H + 0.5, 0.08, 3.4, 0.62, o, 80);
  K.push(0, 0, 0, Math.PI); c.label(title, 0, H + 0.5, 0.08, 3.4, 0.62, o, 80); K.pop();
}

/** Rack of training gear. */
export function gearRack(K) {
  K.mat(WOOD, 'wood'); for (const s of [-1, 1]) K.box(s * 0.9, 0.6, 0, 0.12, 1.8, 0.12);
  for (const y of [0.6, 1.3]) K.box(0, y, 0, 2.0, 0.08, 0.3);
  for (let i = 0; i < 6; i++) ball(K, -0.65 + i * 0.26, 1.44, 0, 0.1, i === 2 ? 0x3a78c8 : 0xe8453a);
  for (let i = 0; i < 3; i++) { K.mat([0x5a8ac0, 0xc8604a, 0x6aa060][i], 'cloth'); K.rod([-0.7 + i * 0.5, 0.78, 0], [-0.3 + i * 0.5, 0.78, 0], 0.14, 0.14, 8, { bottom: true }); }
}

/** Flat painted ring on the ground with a centre line; `g(x,z)` gives local ground height. */
export function sparRing(K, r, g) {
  const band = (pts, w, col) => {
    K.mat(col);
    K.grid(pts.length - 1, 1, (u, v) => { const [x, z, nx, nz] = pts[Math.round(u * (pts.length - 1))], o = (v - 0.5) * w, X = x + nx * o, Z = z + nz * o; return [X, g(X, Z) + 0.05, Z]; }, { n: () => [0, 1, 0] });
  };
  const circ = (rr, cx = 0, cz = 0, n = 40) => Array.from({ length: n + 1 }, (_, i) => { const a = (i / n) * TAU; return [cx + Math.cos(a) * rr, cz + Math.sin(a) * rr, Math.cos(a), Math.sin(a)]; });
  const line = (x0, z0, x1, z1) => { const l = Math.hypot(x1 - x0, z1 - z0); return Array.from({ length: 9 }, (_, i) => [x0 + ((x1 - x0) * i) / 8, z0 + ((z1 - z0) * i) / 8, -(z1 - z0) / l, (x1 - x0) / l]); };
  const chalk = 0xe6dcc4;
  band(circ(r), 0.16, chalk); band(circ(0.9, 0, 0, 20), 0.14, chalk);
  band(line(-r, 0, -0.9, 0), 0.14, chalk); band(line(0.9, 0, r, 0), 0.14, chalk);
  band(circ(0.55, 0, -r * 0.62, 14), 0.12, 0xd8604a); band(circ(0.55, 0, r * 0.62, 14), 0.12, 0x5a8ac8);
}
