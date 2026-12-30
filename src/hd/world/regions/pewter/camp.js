import * as THREE from 'three';
import { Kit, FX, mul, mix, curve, sag } from '../../../town/kit.js';
import { mesh } from '../../../town/mat.js';
import { PAL, lantern } from '../../../town/parts.js';
import * as P from '../../../town/props.js';
import { face, SPOTS } from './common.js';
import { cairn } from './stone.js';
import { crystals } from './cave.js';

const HP = Math.PI / 2, WOOD = 0x9a6a44;

function guy(K, a, b) {
  K.mat(PAL.rope, 'rope'); K.tube([a, b], 0.015, 3);
  K.mat(WOOD, 'wood'); K.rod([b[0], -0.1, b[2]], [b[0] * 1.03, 0.18, b[2] * 1.03], 0.03, 0.03, 4);
}

/** A-frame ridge tent, door toward +Z. */
function ridgeTent(C, col, trim, w = 2.8, l = 3.2, h = 2.3) {
  const { K, W } = C, hw = w / 2, hl = l / 2;
  K.mat(0x6a5a48, 'cloth'); K.box(0, 0.0, 0, w, 0.08, l, { b: 0 });
  for (const s of [-1, 1]) {
    W.mat(col, 'cloth', FX.cloth); W.phase = W.R();
    W.swayFn = (x, y, z) => 0.03 * Math.sin(Math.PI * Math.min(1, Math.max(0, y / h)));
    const f = (u, v) => { const z = (u - 0.5) * l, sagk = Math.sin(u * Math.PI) * Math.sin(v * Math.PI); return [s * (hw * (1 - v) - sagk * 0.12), v * (h - 0.1 * Math.sin(u * Math.PI)) + 0.03, z, 0.8 + v * 0.25]; };
    W.cells(6, 6, f, (i, j) => (j === 0 || j === 5 ? trim : i === 0 || i === 5 ? mix(col, trim, 0.25) : col), { n: () => [s, 0.8, 0] });
    W.swayFn = null;
  }
  // back and dark interior
  K.mat(mul(col, 0.9), 'cloth'); K.face([[-hw, 0, -hl], [hw, 0, -hl], [0, h, -hl]], [0, 0.3, -1]);
  K.mat(mul(col, 0.45), 'cloth'); K.face([[-hw, 0, -hl + 0.03], [hw, 0, -hl + 0.03], [0, h, -hl + 0.03]], [0, 0, 1], [0.6, 0.6, 0.9]);
  for (const s of [-1, 1]) K.face([[s * hw * 0.9, 0, -hl], [s * hw * 0.9, 0, hl - 0.05], [0, h * 0.9, hl - 0.05], [0, h * 0.9, -hl]], [-s, -0.5, 0], [0.5, 0.8, 0.8, 0.5]);
  // bedrolls and a warm lamp inside
  for (const [x, c] of [[-0.5, 0x4a78b8], [0.5, 0xc85a3a]]) { K.mat(c, 'cloth'); K.box(x, 0.1, 0, 0.75, 0.14, 1.9, { b: 0.06 }); K.mat(0xf4ecd8, 'cloth'); K.box(x, 0.2, -0.75, 0.5, 0.12, 0.3, { b: 0.05 }); }
  lantern(K, 0.0, h * 0.62, -0.2, 0.8);
  // tied-back flaps
  K.mat(mul(col, 1.05), 'cloth');
  for (const s of [-1, 1]) K.grid(3, 4, (u, v) => { const y = v * h, xe = s * hw * (1 - v), inner = s * hw * (1 - v) * (0.55 - 0.3 * Math.sin(v * 3)); return [xe + (inner - xe) * u, y, hl + u * 0.15 * (1 - v), 0.85 + v * 0.2]; }, { two: true });
  K.mat(PAL.rope, 'rope'); for (const s of [-1, 1]) K.ball(s * hw * 0.62, h * 0.4, hl + 0.1, 0.07, 0.05, 0.07, 6, 4);
  K.mat(WOOD, 'wood');
  K.rod([0, 0, -hl], [0, h + 0.25, -hl], 0.04, 0.035, 6);
  for (const s of [-1, 1]) K.rod([s * (hw + 0.05), 0, hl + 0.03], [-s * 0.15, h + 0.3, hl + 0.03], 0.04, 0.035, 6);
  K.rod([0, h, -hl - 0.2], [0, h, hl + 0.2], 0.035, 0.035, 6, { bottom: true });
  for (const s of [-1, 1]) for (const z of [-hl, 0, hl]) guy(K, [s * hw * 0.8, h * 0.2, z], [s * (hw + 0.6), 0, z * 1.1]);
  guy(K, [0, h, -hl], [0, 0, -hl - 1]);
  W.push(0, h + 0.2, hl, 0.5); P.flag(W, 0.6, 0.3, trim, { pennant: true, amp: 0.2 }); W.pop();
  C.rect(0, 0, hw, hl, 0, 2.5);
}

/** Round expedition tent. */
function bellTent(C, col, trim, r = 2.2) {
  const { K, W } = C, wall = 1.25, h = 3.7, n = 12;
  const gap = 0.32;
  for (let i = 0; i < n; i++) {
    const a0 = HP + gap + (i / n) * (6.2832 - 2 * gap), a1 = HP + gap + ((i + 1) / n) * (6.2832 - 2 * gap);
    K.mat(i % 2 ? col : mix(col, 0xffffff, 0.3), 'cloth');
    K.grid(2, 2, (u, v) => { const a = a0 + (a1 - a0) * u, rr = r - Math.sin(u * 3.14) * 0.05; return [Math.cos(a) * rr, v * wall, Math.sin(a) * rr, 0.75 + v * 0.25]; }, { two: true });
  }
  K.mat(mul(col, 0.35), 'cloth'); K.lathe(0, 0, 0, [[0, h - 0.3], [r * 0.97, wall], [r * 0.97, 0, 0.6]], 16, { a0: HP + gap, arc: 6.2832 - 2 * gap });
  K.mat(0xc85a3a, 'cloth'); K.box(-0.5, 0.1, 0.3, 0.8, 0.14, 1.8, { b: 0.06 });
  K.push(0.6, 0, -0.2, 0.3); P.crate(K, 0.6); K.pop();
  K.mat(WOOD, 'wood'); K.rod([0, 0, 0], [0, h, 0], 0.05, 0.05, 6);
  for (const sd of [-1, 1]) { const a = HP + sd * gap; K.mat(mul(col, 0.95), 'cloth'); K.cyl(Math.cos(a) * r, 0, Math.sin(a) * r, 0.1, 0.12, wall, 7); }
  K.mat(0x6a5a48, 'cloth'); K.lathe(0, 0.03, 0, [[r, 0], [0, 0]], 12);
  const m = 12;
  for (let i = 0; i < m; i++) {
    const a0 = (i / m) * 6.2832, a1 = ((i + 1) / m) * 6.2832;
    W.mat(i % 2 ? trim : col, 'cloth', FX.cloth); W.phase = i * 0.1; W.swayFn = (x, y) => 0.04 * Math.max(0, 1 - (y - wall) / 1.5);
    W.grid(3, 5, (u, v) => { const a = a0 + (a1 - a0) * u, rr = (r + 0.2) * (1 - v) * (1 - 0.12 * Math.sin(v * 3.14)) + 0.05; return [Math.cos(a) * rr, wall + (h - wall) * Math.pow(v, 1.15), Math.sin(a) * rr, 0.9 + v * 0.15]; });
    W.swayFn = (x, y) => Math.max(0, wall - y) * 0.3;
    W.col(i % 2 ? col : trim);
    W.grid(2, 1, (u, v) => { const a = a0 + (a1 - a0) * u; return [Math.cos(a) * (r + 0.25), wall - v * (0.15 + 0.15 * Math.sin(u * 3.14)), Math.sin(a) * (r + 0.3)]; });
    W.swayFn = null;
    if (i % 2 === 0 && Math.abs(Math.atan2(Math.sin(a0 - HP), Math.cos(a0 - HP))) > 0.6) guy(K, [Math.cos(a0) * (r + 0.25), wall, Math.sin(a0) * (r + 0.25)], [Math.cos(a0) * (r + 1), 0, Math.sin(a0) * (r + 1)]);
  }
  K.mat(WOOD, 'wood'); K.rod([0, h - 0.2, 0], [0, h + 1.1, 0], 0.05, 0.04, 6);
  W.push(0, h + 0.85, 0, 0.3); P.flag(W, 1.0, 0.45, trim, { pennant: true, amp: 0.3 }); W.pop();
  lantern(K, 0.75, 0.85, r + 0.15, 0.8);
  C.circ(0, 0, r, 3);
}

function log(K, x, z, len, a, r = 0.22) {
  K.push(x, r * 0.9, z, a, 0, HP);
  K.mat(K.vary(0x7e5638, 0.1), 'wood'); K.cyl(0, -len / 2, 0, r, r * 0.95, len, 9, { top: false });
  K.mat(0xe0b480, 'endgrain'); K.uo = K.vo = 0.5; K.us = 0.5 / r;
  for (const s of [-1, 1]) K.face(Array.from({ length: 9 }, (_, i) => [Math.cos((i / 9) * 6.2832) * r, (s * len) / 2, Math.sin((i / 9) * 6.2832) * r]), [0, s, 0]);
  K.pop();
}

function campfire(W, C) {
  const { K } = C;
  K.mat(0x6a5a50, 'soil'); K.lathe(0, 0, 0, [[1.2, -0.05], [0.9, 0.04], [0, 0.06]], 14);
  for (let i = 0; i < 11; i++) { const a = (i / 11) * 6.2832; K.mat(K.vary(0xa8a29a, 0.1), 'stone'); K.ball(Math.cos(a) * 0.8, 0.1, Math.sin(a) * 0.8, 0.22, 0.17, 0.2, 7, 4, { wob: 0.15 }); }
  K.mat(0xd04a18, 'stone', FX.glow); K.ball(0, 0.08, 0, 0.5, 0.1, 0.5, 8, 3);
  K.mat(0x5a3a2a, 'wood'); for (let i = 0; i < 5; i++) { const a = i * 1.2566; K.rod([Math.cos(a) * 0.55, 0.05, Math.sin(a) * 0.55], [Math.cos(a) * 0.08, 0.6, Math.sin(a) * 0.08], 0.07, 0.05, 6); }
  W.fire(K, 0, 0.15, 0, 1.25);
  W.smoke.push(K.world(0, 1.8, 0));
  // kettle on a swing arm beside the flames
  K.mat(PAL.iron, 'plain', FX.gloss);
  K.rod([1.15, 0, 0.3], [1.15, 1.5, 0.3], 0.03, 0.03, 5); K.rod([1.15, 1.45, 0.3], [0.45, 1.45, 0.12], 0.025, 0.025, 5); K.rod([0.5, 1.45, 0.13], [0.5, 1.15, 0.13], 0.012, 0.012, 3);
  K.lathe(0.5, 0.85, 0.13, [[0, 0], [0.15, 0.02], [0.2, 0.13], [0.16, 0.26], [0.18, 0.28], [0, 0.25]], 10);
  C.circ(0, 0, 0.95);
  for (const a of [0.6, 2.2, 3.6]) { const x = Math.cos(a) * 2.3, z = Math.sin(a) * 2.3; log(K, x, z, 1.8, -a + HP, 0.25); C.rect(x, z, 0.9, 0.25, -a + HP); }
  C.mow(0, 0, 1.6, 1.6, 0, 0.2);
}

function pack(K, col) {
  K.mat(col, 'cloth'); K.box(0, 0.35, 0, 0.5, 0.7, 0.35, { b: 0.1, ao: 0.3 });
  K.mat(mul(col, 0.8), 'cloth'); K.box(0, 0.25, 0.2, 0.36, 0.3, 0.12, { b: 0.05 }); K.box(0, 0.68, 0.03, 0.52, 0.12, 0.4, { b: 0.05 });
  K.mat(0xe8d8b0, 'cloth'); K.rod([-0.35, 0.86, 0], [0.35, 0.86, 0], 0.13, 0.13, 8, { bottom: true });
  K.mat(0x6a4a30, 'plain'); for (const s of [-0.18, 0.18]) K.rod([s - 0.02, 0.86, 0], [s + 0.02, 0.86, 0], 0.14, 0.14, 8);
}

function table(C) {
  const { K } = C;
  K.mat(0xb07a4a, 'planks'); K.box(0, 0.8, 0, 1.8, 0.08, 0.9, { grain: 0 });
  K.mat(WOOD, 'wood'); for (const s of [-0.7, 0.7]) for (const d of [-1, 1]) K.beam([s, 0, d * 0.4], [s, 0.8, -d * 0.3], 0.07, 0.07);
  K.mat(0xf0e2c0, 'plain'); K.rbox(-0.2, 0.85, 0, 0.9, 0.01, 0.6, 0, 0.15, 0, { b: 0 });
  K.mat(0xc84a3a, 'plain'); K.rbox(-0.2, 0.86, 0, 0.5, 0.01, 0.03, 0, 0.5, 0, { b: 0 });
  lantern(K, 0.6, 1.1, -0.15, 1.0);
  K.mat(0x4a8ac8, 'plain', FX.gloss); K.cyl(0.45, 0.84, 0.25, 0.06, 0.06, 0.12, 8);
  crystals(K, -0.7, 0.88, -0.2, 0.25, 3);
  C.rect(0, 0, 0.9, 0.45);
}

/** Stylized Magikarp-like fish along +X. */
function fish(K, s = 1, col = 0xf0602a) {
  K.push(0, 0, 0, 0, 0, 0, s);
  K.mat(col, 'plain', FX.gloss); K.ball(0, 0, 0, 0.32, 0.24, 0.15, 12, 8, { ao: 0.2 });
  K.mat(0xfff0d8, 'plain', FX.gloss);
  K.extrude([[-0.25, 0], [-0.52, 0.2], [-0.45, 0], [-0.52, -0.2]], -0.015, 0.015, { b: 0.005 });
  K.mat(0xffc83a, 'plain', FX.gloss);
  K.extrude([[-0.15, 0.18], [-0.18, 0.38], [-0.05, 0.3], [0.03, 0.42], [0.1, 0.3], [0.2, 0.34], [0.15, 0.18]], -0.015, 0.015, { b: 0.005 });
  for (const sd of [-1, 1]) {
    K.tube(curve([[0.25, -0.05, sd * 0.08], [0.3, -0.1, sd * 0.2], [0.2, -0.22, sd * 0.28]], 5), 0.015, 4);
    K.mat(0xffffff, 'plain', FX.gloss); K.ball(0.14, 0.05, sd * 0.125, 0.07, 0.07, 0.03, 8, 6);
    K.mat(0x201820, 'plain', FX.gloss); K.ball(0.15, 0.05, sd * 0.152, 0.025, 0.025, 0.01, 6, 4);
    K.mat(0xfff0d8, 'plain', FX.gloss); K.rbox(0, -0.12, sd * 0.15, 0.16, 0.1, 0.02, sd * 0.5, 0, 0.4, { b: 0.005 });
    K.mat(0xffc83a, 'plain', FX.gloss);
  }
  K.mat(0xf0a0a0, 'plain', FX.gloss); K.push(0.31, -0.02, 0, HP); K.torus(0, 0, 0, 0.06, 0.025, 10, 5); K.pop();
  K.pop();
}

function tub(K, r = 0.6) {
  K.mat(0xa86c40, 'wood'); K.lathe(0, 0, 0, [[r * 0.85, 0, 0.7], [r, 0.6], [r - 0.06, 0.6], [r - 0.08, 0.45, 0.6]], 16);
  K.mat(0x555a66, 'plain', FX.gloss); for (const y of [0.12, 0.45]) K.lathe(0, y, 0, [[r * (0.85 + 0.25 * y) + 0.012, 0], [r * (0.85 + 0.25 * y) + 0.025, 0.06]], 16);
  K.mat(0x3a9ad0, 'plain', FX.gloss); K.lathe(0, 0.5, 0, [[r - 0.07, 0], [0, 0]], 16);
}

function ball(K, x, y, z, r = 0.12) {
  K.mat(0xf8f4ec, 'plain', FX.gloss); K.ball(x, y, z, r, r, r, 10, 6);
  K.mat(0xe8402e, 'plain', FX.gloss); K.lathe(x, y, z, [[r * 1.04, 0], [r * 0.92, r * 0.5], [r * 0.54, r * 0.88], [0, r * 1.04]], 10);
  K.mat(0x2a2630, 'plain'); K.lathe(x, y - r * 0.1, z, [[r * 1.07, 0], [r * 1.07, r * 0.2]], 10);
  K.mat(0xffffff, 'plain', FX.gloss); K.ball(x, y, z + r, r * 0.25, r * 0.25, r * 0.12, 6, 4);
}

function stall(W, C) {
  const { K, W: Wc } = C, hw = 1.8, hd = 1.0;
  K.mat(0x8a6a4a, 'planks'); K.box(0, 0.0, 0, hw * 2 + 0.4, 0.16, hd * 2 + 0.4, { grain: 0 });
  K.mat(WOOD, 'wood');
  for (const s of [-1, 1]) {
    K.box(s * hw, 1.3, hd, 0.16, 2.8, 0.16, { ao: 0.3 }); K.box(s * hw, 1.6, -hd, 0.16, 3.4, 0.16, { ao: 0.3 });
    K.beam([s * hw, 2.65, hd + 0.1], [s * hw, 3.2, -hd - 0.1], 0.1, 0.12);
    K.beam([s * hw, 2.1, hd], [s * (hw - 0.5), 2.62, hd], 0.08, 0.08);
  }
  K.box(0, 2.65, hd, hw * 2 + 0.2, 0.12, 0.12);
  // counter
  K.mat(0x3f7ab0, 'boards'); K.box(0, 0.5, 0.65, hw * 2, 0.9, 0.6, { grain: 0, ao: 0.3 });
  K.mat(0xd8a868, 'wood'); K.box(0, 0.99, 0.68, hw * 2 + 0.25, 0.09, 0.85);
  K.mat(0xf0e2c0, 'wood'); K.box(0, 0.55, 0.96, 2.7, 0.62, 0.04, { b: 0.01 });
  C.label('MAGIKARP 500', 0, 0.55, 0.99, 2.6, 0.54, { bg: '#2f6aa8', fg: '#fff3d6', edge: '#f0c060' }, 112);
  // back wall and shelf
  K.mat(0xb88a58, 'boards'); K.box(0, 1.5, -hd, hw * 2, 3.0, 0.08, { grain: 0 });
  K.mat(WOOD, 'wood'); K.box(0, 1.3, -hd + 0.2, hw * 2 - 0.2, 0.07, 0.4);
  for (let i = 0; i < 5; i++) ball(K, -1.3 + i * 0.3, 1.45, -hd + 0.22);
  for (let i = 0; i < 3; i++) { K.mat([0x8ac8a0, 0xe8c070, 0xd88a8a][i], 'plain', FX.gloss); K.lathe(0.6 + i * 0.4, 1.33, -hd + 0.22, [[0.12, 0], [0.14, 0.2], [0.08, 0.3], [0.08, 0.36], [0, 0.36]], 8); }
  // striped awning with scalloped valance
  Wc.mat(0xffffff, 'cloth', FX.cloth); Wc.phase = 0.3; Wc.swayFn = (x, y, z) => Math.max(0, z - 0.6) * 0.1 + Math.max(0, 2.6 - y) * 0.25;
  const stripes = (i) => (i % 2 ? 0xfff2dc : 0xe05a36), AW = 4.2;
  Wc.cells(10, 4, (u, v) => [(u - 0.5) * AW, 3.3 - v * 0.72 - Math.sin(v * 3.14) * 0.06, -hd - 0.25 + v * 3.0], stripes, { n: () => [0, 1, 0.3] });
  for (let i = 0; i < 10; i++) { Wc.col(stripes(i)); Wc.grid(4, 1, (u, v) => [((i + u) / 10 - 0.5) * AW, 2.58 - v * (0.16 + 0.16 * Math.sin(u * Math.PI)), 1.75], { n: () => [0, 0.3, 1] }); }
  Wc.swayFn = null;
  // goods on the counter
  K.push(-1.05, 1.03, 0.65, 0, 0, 0, 0.6); tub(K, 0.6); K.pop();
  K.push(-1.05, 1.4, 0.65, 0.4, 0, 0.55); fish(K, 0.65); K.pop();
  K.mat(0x9a6a44, 'wood'); K.box(1.0, 1.07, 0.7, 1.1, 0.07, 0.4);
  for (let i = 0; i < 3; i++) ball(K, 0.65 + i * 0.35, 1.22, 0.7);
  K.mat(0x8ccce8, 'plain', FX.gloss); K.lathe(0, 1.03, 0.65, [[0.12, 0], [0.24, 0.1], [0.27, 0.24], [0.2, 0.4], [0.16, 0.44], [0.18, 0.47]], 14);
  K.mat(0xf0602a, 'plain', FX.gloss); K.ball(0.03, 1.26, 0.91, 0.1, 0.07, 0.03, 8, 5);
  // hanging fish
  for (let i = 0; i < 4; i++) { const x = -1.2 + i * 0.8; K.mat(PAL.rope, 'rope'); K.rod([x, 2.8, -hd + 0.15], [x, 2.5, -hd + 0.15], 0.012, 0.012, 3); K.push(x, 2.2, -hd + 0.17, 0, 0, -HP); fish(K, 0.75, i % 2 ? 0xe8a040 : 0xd86a3a); K.pop(); }
  for (const s of [-1, 1]) { lantern(K, s * 1.2, 2.3, hd + 0.05, 1.1); W.glow(K, s * 1.2, 2.3, hd + 0.3, 1.0, [0.25, 0.12, 0.04]); }
  // net and buoys on the side
  K.mat(0xe8dcc0, 'rope');
  for (let i = 0; i <= 8; i++) { const z = -0.9 + i * 0.22; K.tube([[hw + 0.1, 2.4, z], [hw + 0.2, 1.6, z * 0.95], [hw + 0.12, 0.9 + 0.1 * Math.sin(i), z * 0.9]], 0.012, 3); }
  for (let j = 0; j < 7; j++) { const y = 2.4 - j * 0.22; K.tube([[hw + 0.15, y, -0.9], [hw + 0.2, y - 0.08, 0], [hw + 0.15, y, 0.86]], 0.012, 3); }
  for (let i = 0; i < 4; i++) { K.mat(i % 2 ? 0xf2b83a : 0xe8603a, 'plain', FX.gloss); K.ball(hw + 0.2, 2.35, -0.7 + i * 0.45, 0.11, 0.11, 0.11, 8, 5); }
  // fishing rods
  for (let i = 0; i < 3; i++) { K.mat(0xc8a060, 'wood'); K.tube(curve([[hw + 0.4 + i * 0.12, 0, 1.1 - i * 0.15], [hw + 0.2, 2.0, 0.9 - i * 0.2], [hw + 0.3 + i * 0.15, 3.6, 0.5 - i * 0.3]], 6), (t) => 0.025 - t * 0.015, 4); }
  K.mat(WOOD, 'wood'); K.rod([0, 2.9, 0.1], [0, 3.8, 0.1], 0.06, 0.05, 6);
  C.rect(0, 0, hw + 0.1, hd + 0.1, 0, 3);
  C.mow(0, 0, hw, hd);
  // splash tub and crates beside the stall
  K.push(-hw - 1.05, 0, 0.4); tub(K, 0.75); K.pop(); C.circ(-hw - 1.05, 0.4, 0.75);
  K.push(-hw - 0.8, 0, -0.75, 0.3); P.crate(K, 0.7); K.pop(); C.circ(-hw - 0.8, -0.75, 0.4);
  const mk = (s) => { const k = new Kit(7); fish(k, s); return mesh(k); };
  const top = mk(2.4); top.position.copy(K.world(0, 4.3, 0.1));
  const base = new THREE.Euler().setFromRotationMatrix(K.M, 'YXZ').y;
  const tp = K.world(-hw - 1.05, 0.45, 0.4), jumper = mk(1.0);
  const grp = new THREE.Group(); grp.name = 'pewter-fish'; grp.add(top, jumper); W.add(grp);
  W.anims.push((t) => {
    top.rotation.set(0, base + Math.sin(t * 1.3) * 0.35, Math.sin(t * 2.1) * 0.08, 'YXZ');
    const cyc = t * 0.5, ph = cyc % 1, k = Math.min(1, ph / 0.45), a = Math.floor(cyc) * 2.4, d = (k - 0.5) * 0.7;
    jumper.position.set(tp.x + Math.cos(a) * d, tp.y - 0.25 + Math.sin(k * Math.PI) * 1.0, tp.z - Math.sin(a) * d);
    jumper.rotation.set(0, a, (0.5 - k) * 2.2 + Math.sin(t * 30) * 0.15, 'YXZ');
    jumper.visible = ph < 0.45;
  });
}

function supplies(K, C) {
  P.crate(K, 0.9); K.push(0.95, 0, 0.1, 0.3); P.crate(K, 0.7); K.pop(); K.push(0.05, 0.9, 0, 0.4); P.crate(K, 0.6); K.pop();
  K.push(-0.9, 0, 0.2); P.barrel(K); K.pop();
  K.push(0.2, 0, 0.8, 0.3); pack(K, 0x4a8a6a); K.pop();
  C.rect(0, 0.1, 1.3, 0.6);
}

/** Rack of climbing gear. */
function gearRack(K, C) {
  K.mat(WOOD, 'wood');
  for (const s of [-1, 1]) { K.rod([s, 0, 0.4], [s, 1.9, 0], 0.05, 0.05, 5); K.rod([s, 0, -0.4], [s, 1.9, 0], 0.05, 0.05, 5); }
  K.rod([-1.2, 1.8, 0], [1.2, 1.8, 0], 0.05, 0.05, 6, { bottom: true });
  for (let i = 0; i < 3; i++) { K.mat([0xd8b070, 0xd8603a, 0x5a90c8][i], 'rope'); for (let j = 0; j < 3; j++) K.torus(-0.6 + i * 0.6, 1.5, 0.05 + j * 0.05, 0.26, 0.035, 12, 4); }
  for (let i = 0; i < 2; i++) { // pickaxes
    const x = -0.4 + i * 0.8; K.mat(0xc09060, 'wood'); K.rod([x, 0, 0.5], [x + 0.1, 1.1, 0.15], 0.03, 0.03, 5);
    K.mat(0x8a909a, 'plain', FX.gloss); K.tube(curve([[x - 0.25, 1.0, 0.18], [x + 0.1, 1.12, 0.15], [x + 0.45, 1.0, 0.18]], 6), (t) => 0.05 * Math.sin(t * 3.14) + 0.01, 5);
  }
  C.rect(0, 0, 1.1, 0.4);
}

function lampLine(W, C, a, b, h = 4.6) {
  const { K } = C;
  for (const [x, z] of [a, b]) { const y = C.gy(x, z); K.mat(WOOD, 'wood'); K.cyl(x, y - 0.3, z, 0.11, 0.08, h + 0.5, 7); K.mat(PAL.brass, 'plain', FX.gloss); K.ball(x, y + h + 0.25, z, 0.12, 0.12, 0.12, 8, 5); C.circ(x, z, 0.15); W.ctx.take(x, z, 0.5); }
  const A = [a[0], C.gy(...a) + h, a[1]], B = [b[0], C.gy(...b) + h, b[1]];
  P.bunting(C, A, B, 0.8, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) * 1.4));
  for (const t of [0.25, 0.5, 0.75]) { const p = sag(A, B, 0.8, 4)[t * 4]; lantern(K, p[0], p[1] - 0.75, p[2], 1.1); K.mat(PAL.iron); K.rod(p, [p[0], p[1] - 0.5, p[2]], 0.012, 0.012, 3); }
}

/** Props shared with the camps along the side trails. */
export const CAMP = { ridgeTent, bellTent, campfire, pack, table, fish, tub, supplies, gearRack, lampLine };

export function buildCamp(W) {
  const { site, ctx } = W, [kx, kz] = SPOTS.karpguy;
  site.chunk(0, 0, 0, 0, (C) => {
    // The merchant's stall stands just behind him, turned toward travellers coming up the road.
    const sry = (x, z) => face(x, z, kx - 9, kz - 7);
    const fits = (x, z) => { const a = sry(x, z), c = Math.cos(a), s = Math.sin(a); return [[-1.6, -0.8], [1.6, -0.8], [-1.6, 0.8], [1.6, 0.8], [-2.85, 0.4], [-2.6, -0.75]].every(([u, v]) => W.ok(x + u * c + v * s, z - u * s + v * c, 0.35)); };
    let best = null, bd = 1e9;
    for (let x = kx - 7; x <= kx + 6; x += 0.25) for (let z = kz - 1; z <= kz + 8; z += 0.25) { const d = Math.hypot(x - kx - 2.5, z - kz - 3); if (d < bd && ctx.free(x, z, 1.5) && fits(x, z)) { bd = d; best = [x, z]; } }
    if (best) { W.tread(best[0] - 1, best[1] - 1, 2.8, 2.4); W.put(C, best[0], best[1], sry, 0.5, (K, c) => stall(W, c), { r: 0, space: 1.5, reach: 0 }); ctx.take(best[0], best[1], 3); }
    W.tread(kx, kz - 1.5, 1.6);

    const fire = W.put(C, 139.5, -192.5, 0, 1.2, (K, c) => campfire(W, c), { r: 0, space: 3.3 });
    const [fx, fz] = fire || [139.5, -192.5];
    W.tread(fx, fz, 3.3, 3.1); W.tread(fx + 1, fz - 4, 1.1, 2.2);
    const toF = (x, z) => face(x, z, fx, fz);
    const tent = (x, z, ry, m, fn, reach = 4) => { const p = W.put(C, x, z, ry, m, (K, c) => fn(c), { r: 0, space: m + 0.9, reach }); if (p) W.tread(p[0] + Math.sin(p[2]) * m * 0.6, p[1] + Math.cos(p[2]) * m * 0.6, m * 0.9); return p; };
    tent(132.5, -188.5, toF, 2.2, (c) => bellTent(c, 0xf2e2c0, 0xd0603a), 5);
    tent(139.5, -186.8, toF, 1.6, (c) => ridgeTent(c, 0x4f8f74, 0xf0d890));
    tent(145, -189.3, (x, z) => face(x, z, fx + 2, fz - 3), 1.5, (c) => ridgeTent(c, 0xe0a83a, 0x8a4a30, 2.6, 2.9, 2.2));
    tent(149.5, -212.5, (x, z) => face(x, z, 148, -200), 1.6, (c) => ridgeTent(c, 0x5a80b8, 0xf4ead8));
    W.put(C, 147.5, -207.5, -0.6, 1.0, (K, c) => supplies(K, c), { r: 0, space: 1.5 });
    W.put(C, 153.5, -211, -1.0, 1.0, (K, c) => gearRack(K, c), { r: 0, space: 1.4 });
    W.put(C, 144.5, -194.8, 2.6, 0.9, (K, c) => table(c), { r: 0, space: 1.3 });
    W.put(C, 131, -207.5, 1.2, 1.0, (K, c) => supplies(K, c), { r: 0, space: 1.5 });
    W.put(C, 135.5, -193.5, 2.5, 0.4, (K) => pack(K, 0xc8503a), { r: 0.3 });
    W.put(C, 136, -186, 0.2, 0.9, (K) => P.woodpile(K, 1.8), { r: 0.8 });
    W.put(C, 123, -203.5, 0, 0.3, (K, c) => P.signpost(c, [['MT. MOON', 0.1], ['PEWTER', 3.3]]), { r: 0.25 });
    W.put(C, 147, -215, 0, 0.5, (K) => cairn(K, 1.2));
    W.put(C, 136.5, -195.5, 0.5, 0.5, (K) => { P.barrel(K, 0.9); K.push(0.7, 0, 0.3, 0.4); P.crate(K, 0.55); K.pop(); }, { r: 0.6 });
    W.put(C, 143, -190.5, -1.0, 0.4, (K) => pack(K, 0x4a78b8), { r: 0.3 });
    for (const [x, z, tz] of [[134.5, -204.8, -199]]) W.put(C, x, z, (px, pz) => face(px, pz, px, tz) - HP, 0.3, (K) => P.routeLantern(K), { r: 0.25, space: 0.6, reach: 2 });
    // bunting strung high across the road into camp
    const a = W.find(127, -205.5, 0.3, 3), b = W.find(126, -191.5, 0.3, 3);
    if (a && b) lampLine(W, C, a, b, 5.0);
  }, 200);
  ctx.take(145, -201, 3);
}
