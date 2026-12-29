import * as THREE from 'three';
import { Kit, FX, mul, mix, curve, sag } from '../../../town/kit.js';
import { mesh } from '../../../town/mat.js';
import { PAL, lantern } from '../../../town/parts.js';
import * as P from '../../../town/props.js';
import { face, SPOTS } from './common.js';
import { brazier, cairn } from './stone.js';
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
  K.mat(0x4a3a34, 'cloth'); K.face([[-hw, 0, -hl + 0.02], [hw, 0, -hl + 0.02], [0, h, -hl + 0.02]], [0, 0, 1], 0.6);
  K.face([[-hw * 0.97, 0, hl - 0.9], [hw * 0.97, 0, hl - 0.9], [0, h * 0.95, hl - 0.9]], [0, 0, 1], [0.5, 0.5, 0.8]);
  // tied-back flaps
  K.mat(mul(col, 1.05), 'cloth');
  for (const s of [-1, 1]) K.grid(3, 4, (u, v) => { const y = v * h, xe = s * hw * (1 - v), inner = s * hw * (1 - v) * (0.55 - 0.3 * Math.sin(v * 3)); return [xe + (inner - xe) * u, y, hl + u * 0.15 * (1 - v), 0.85 + v * 0.2]; }, { two: true });
  // bedroll inside
  K.mat(0x4a78b8, 'cloth'); K.box(0.4, 0.1, hl - 0.5, 0.7, 0.12, 0.8, { b: 0.05 });
  K.mat(WOOD, 'wood');
  for (const z of [-hl, hl]) K.rod([0, 0, z], [0, h + 0.25, z], 0.04, 0.035, 6);
  K.rod([0, h, -hl - 0.2], [0, h, hl + 0.2], 0.035, 0.035, 6, { bottom: true });
  for (const s of [-1, 1]) for (const z of [-hl, 0, hl]) guy(K, [s * hw * 0.8, h * 0.2, z], [s * (hw + 0.6), 0, z * 1.1]);
  guy(K, [0, h, -hl], [0, 0, -hl - 1]);
  W.push(0, h + 0.2, hl, 0.5); P.flag(W, 0.6, 0.3, trim, { pennant: true, amp: 0.2 }); W.pop();
  C.rect(0, 0, hw, hl, 0, 2.5);
}

/** Round expedition tent. */
function bellTent(C, col, trim, r = 2.2) {
  const { K, W } = C, wall = 1.1, h = 3.4, n = 12;
  const gap = 0.45;
  for (let i = 0; i < n; i++) {
    const a0 = HP + gap + (i / n) * (6.2832 - 2 * gap), a1 = HP + gap + ((i + 1) / n) * (6.2832 - 2 * gap);
    K.mat(i % 2 ? col : mix(col, 0xffffff, 0.3), 'cloth');
    K.grid(2, 2, (u, v) => { const a = a0 + (a1 - a0) * u, rr = r - Math.sin(u * 3.14) * 0.05; return [Math.cos(a) * rr, v * wall, Math.sin(a) * rr, 0.75 + v * 0.25]; }, { two: true });
  }
  K.mat(0x3e3230, 'cloth'); K.lathe(0, 0, 0, [[r * 0.8, 0], [r * 0.8, wall + 0.3], [0, h - 0.4]], 10);
  K.mat(0x6a5a48, 'cloth'); K.lathe(0, 0.03, 0, [[r, 0], [0, 0]], 12);
  const m = 12;
  for (let i = 0; i < m; i++) {
    const a0 = (i / m) * 6.2832, a1 = ((i + 1) / m) * 6.2832;
    W.mat(i % 2 ? trim : col, 'cloth', FX.cloth); W.phase = i * 0.1; W.swayFn = (x, y) => 0.04 * Math.max(0, 1 - (y - wall) / 1.5);
    W.grid(3, 5, (u, v) => { const a = a0 + (a1 - a0) * u, rr = (r + 0.25) * (1 - v) * (1 - 0.18 * Math.sin(v * 3.14)) + 0.05; return [Math.cos(a) * rr, wall + (h - wall) * Math.pow(v, 1.25), Math.sin(a) * rr, 0.9 + v * 0.15]; });
    W.swayFn = (x, y) => Math.max(0, wall - y) * 0.3;
    W.col(i % 2 ? col : trim);
    W.grid(2, 1, (u, v) => { const a = a0 + (a1 - a0) * u; return [Math.cos(a) * (r + 0.3), wall - v * (0.15 + 0.15 * Math.sin(u * 3.14)), Math.sin(a) * (r + 0.3)]; });
    W.swayFn = null;
    if (i % 2 === 0 && Math.abs(Math.atan2(Math.sin(a0 - HP), Math.cos(a0 - HP))) > 0.6) guy(K, [Math.cos(a0) * (r + 0.25), wall, Math.sin(a0) * (r + 0.25)], [Math.cos(a0) * (r + 1), 0, Math.sin(a0) * (r + 1)]);
  }
  K.mat(WOOD, 'wood'); K.rod([0, h - 0.2, 0], [0, h + 1.1, 0], 0.05, 0.04, 6);
  W.push(0, h + 0.85, 0, 0.3); P.flag(W, 1.0, 0.45, trim, { pennant: true, amp: 0.3 }); W.pop();
  lantern(K, 0, 1.75, r + 0.1, 1.0);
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
  K.mat(0x5a4a40, 'soil'); K.lathe(0, 0, 0, [[1.3, -0.05], [1.0, 0.04], [0, 0.06]], 14);
  for (let i = 0; i < 11; i++) { const a = (i / 11) * 6.2832; K.mat(K.vary(0xa8a29a, 0.1), 'stone'); K.ball(Math.cos(a) * 0.8, 0.1, Math.sin(a) * 0.8, 0.22, 0.17, 0.2, 7, 4, { wob: 0.15 }); }
  K.mat(0xd04a18, 'stone', FX.glow); K.ball(0, 0.08, 0, 0.5, 0.1, 0.5, 8, 3);
  K.mat(0x5a3a2a, 'wood'); for (let i = 0; i < 5; i++) { const a = i * 1.2566; K.rod([Math.cos(a) * 0.55, 0.05, Math.sin(a) * 0.55], [Math.cos(a) * 0.08, 0.6, Math.sin(a) * 0.08], 0.07, 0.05, 6); }
  W.fire(K, 0, 0.15, 0, 1.5);
  C.smoke.push(K.world(0, 1.6, 0));
  K.mat(PAL.iron, 'plain', FX.gloss);
  for (let i = 0; i < 3; i++) { const a = i * 2.094 + 0.3; K.rod([Math.cos(a) * 1.05, 0, Math.sin(a) * 1.05], [0, 1.9, 0], 0.025, 0.025, 4); }
  K.rod([0, 1.9, 0], [0, 1.3, 0], 0.012, 0.012, 3);
  K.lathe(0, 1.0, 0, [[0, 0], [0.18, 0.02], [0.24, 0.15], [0.2, 0.3], [0.22, 0.32], [0, 0.28]], 10);
  C.circ(0, 0, 0.95);
  for (const a of [0.4, 2.5, 4.4]) { const x = Math.cos(a) * 2.2, z = Math.sin(a) * 2.2; log(K, x, z, 1.7, -a + HP); C.rect(x, z, 0.85, 0.22, -a + HP); }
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

function stall(W, C) {
  const { K, W: Wc } = C, hw = 1.7, hd = 0.9;
  K.mat(WOOD, 'wood');
  for (const s of [-1, 1]) { K.box(s * hw, 1.25, hd, 0.14, 2.7, 0.14, { ao: 0.3 }); K.box(s * hw, 1.5, -hd, 0.14, 3.2, 0.14, { ao: 0.3 }); K.beam([s * hw, 2.55, hd + 0.1], [s * hw, 3.05, -hd - 0.1], 0.1, 0.1); }
  // counter
  K.mat(0x3f7ab0, 'planks'); K.box(0, 0.45, 0.55, hw * 2, 0.9, 0.6, { grain: 0, ao: 0.3 });
  K.mat(0xd8a868, 'wood'); K.box(0, 0.94, 0.58, hw * 2 + 0.2, 0.08, 0.8);
  C.label('MAGIKARP 500', 0, 0.5, 0.86, 2.4, 0.5, { bg: '#2f6aa8', fg: '#fff3d6', edge: '#f0c060' }, 112);
  // back wall
  K.mat(0xb88a58, 'boards'); K.box(0, 1.4, -hd, hw * 2, 2.8, 0.08, { grain: 0 });
  // striped awning
  Wc.mat(0xffffff, 'cloth', FX.cloth); Wc.phase = 0.3; Wc.swayFn = (x, y, z) => Math.max(0, z - 0.6) * 0.12 + Math.max(0, 2.4 - y) * 0.3;
  const stripes = (i) => (i % 2 ? 0xfff2dc : 0xe8603a);
  Wc.cells(10, 4, (u, v) => [(u - 0.5) * 3.9, 3.15 - v * 0.7 - Math.sin(v * 3.14) * 0.06, -hd - 0.2 + v * 2.7], stripes, { n: () => [0, 1, 0.3] });
  Wc.cells(10, 1, (u, v) => [(u - 0.5) * 3.9, 2.45 - v * 0.28, 1.6], stripes, { n: () => [0, 0.3, 1] });
  Wc.swayFn = null;
  // goods
  K.push(-0.9, 0.98, 0.55, 0, 0, 0, 0.55); tub(K, 0.6); K.pop();
  K.push(-0.9, 1.3, 0.55, 0.4, 0, 0.5); fish(K, 0.6); K.pop();
  for (let i = 0; i < 3; i++) { // poké balls
    const x = 0.5 + i * 0.35; K.mat(0xf8f4ec, 'plain', FX.gloss); K.ball(x, 1.1, 0.6, 0.12, 0.12, 0.12, 10, 6);
    K.mat(0xe8402e, 'plain', FX.gloss); K.lathe(x, 1.1, 0.6, [[0.125, 0], [0.11, 0.06], [0.065, 0.105], [0, 0.125]], 10);
    K.mat(0x2a2630, 'plain'); K.lathe(x, 1.09, 0.6, [[0.128, 0], [0.128, 0.025]], 10);
  }
  K.mat(0x9ad8f0, 'plain', FX.gloss); K.ball(0, 1.2, 0.5, 0.24, 0.22, 0.24, 12, 8, { ao: 0.1 });
  K.mat(0xf0602a, 'plain', FX.gloss); K.ball(0.02, 1.2, 0.72, 0.1, 0.07, 0.03, 8, 5);
  // hanging dried fish and nets
  for (let i = 0; i < 4; i++) { const x = -1.2 + i * 0.8; K.mat(PAL.rope, 'rope'); K.rod([x, 2.5, -hd + 0.1], [x, 2.2, -hd + 0.1], 0.01, 0.01, 3); K.push(x, 1.95, -hd + 0.12, 0, 0, -HP); fish(K, 0.7, i % 2 ? 0xe8a040 : 0xd86a3a); K.pop(); }
  for (const s of [-1, 1]) { lantern(K, s * 1.3, 2.2, hd + 0.1, 1.1); }
  // fishing rods
  for (let i = 0; i < 3; i++) { K.mat(0xc8a060, 'wood'); K.tube(curve([[hw + 0.25 + i * 0.12, 0, 0.3 - i * 0.3], [hw + 0.15, 1.8, 0.2 - i * 0.3], [hw + 0.2 + i * 0.1, 3.2, -0.1 - i * 0.3]], 6), (t) => 0.025 - t * 0.015, 4); }
  // rooftop fish on a post
  K.mat(WOOD, 'wood'); K.rod([0, 2.8, 0], [0, 3.6, 0], 0.05, 0.05, 6);
  C.rect(0, 0, hw + 0.1, hd + 0.1, 0, 3);
  C.mow(0, 0, hw, hd);
  // animated fish
  const mk = (s) => { const k = new Kit(7); fish(k, s); return mesh(k); };
  const top = mk(2.2); top.position.copy(K.world(0, 4.05, 0));
  const base = new THREE.Euler().setFromRotationMatrix(K.M, 'YXZ').y;
  // splash tub beside the stall
  K.push(-hw - 0.95, 0, 0.3); tub(K, 0.7); K.pop(); C.circ(-hw - 0.95, 0.3, 0.7);
  const tp = K.world(-hw - 0.95, 0.45, 0.3), jumper = mk(0.9);
  const grp = new THREE.Group(); grp.add(top, jumper); W.add(grp);
  W.anims.push((t) => {
    top.rotation.set(0, base + Math.sin(t * 1.3) * 0.35, Math.sin(t * 2.1) * 0.08);
    const ph = (t * 0.45) % 1, k = Math.min(1, ph / 0.45), a = Math.floor(t * 0.45) * 2.4;
    const d = (k - 0.5) * 0.7;
    jumper.position.set(tp.x + Math.cos(a) * d, tp.y - 0.25 + Math.sin(k * Math.PI) * 0.95, tp.z - Math.sin(a) * d);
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

function lampLine(W, C, a, b, h = 4.2) {
  const { K } = C;
  for (const [x, z] of [a, b]) { const y = C.gy(x, z); K.mat(WOOD, 'wood'); K.cyl(x, y - 0.3, z, 0.1, 0.08, h + 0.5, 7); C.circ(x, z, 0.15); W.ctx.take(x, z, 0.5); }
  const A = [a[0], C.gy(...a) + h, a[1]], B = [b[0], C.gy(...b) + h, b[1]];
  P.bunting(C, A, B, 0.7, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) * 1.4));
  for (const t of [0.25, 0.5, 0.75]) { const p = sag(A, B, 0.7, 4)[t * 4]; lantern(K, p[0], p[1] - 0.55, p[2], 1.1); }
}

export function buildCamp(W) {
  const { site, ctx } = W, [kx, kz] = SPOTS.karpguy;
  site.chunk(0, 0, 0, 0, (C) => {
    // merchant's stall just behind him
    const sry = (x, z) => face(x, z, kx - 4, kz - 6);
    const fits = (x, z) => { const a = sry(x, z), c = Math.cos(a), s = Math.sin(a); return [[-1.5, -0.7], [1.5, -0.7], [-1.5, 0.7], [1.5, 0.7], [-2.65, 0.3]].every(([u, v]) => W.ok(x + u * c + v * s, z - u * s + v * c, 0.4)); };
    let best = null, bd = 1e9;
    for (let x = kx - 6; x <= kx + 6; x += 0.25) for (let z = kz - 2; z <= kz + 8; z += 0.25) { const d = Math.hypot(x - kx - 1.5, z - kz - 3.5); if (d < bd && fits(x, z)) { bd = d; best = [x, z]; } }
    if (best) W.put(C, best[0], best[1], sry, 0.5, (K, c) => stall(W, c), { r: 0, space: 2.8, reach: 0 });
    const fire = W.put(C, 141, -192.5, 0, 1.2, (K, c) => campfire(W, c), { r: 0, space: 3.2 });
    const [fx, fz] = fire || [141, -192];
    const toF = (x, z) => face(x, z, fx, fz);
    W.put(C, 133.5, -189.5, toF, 2.2, (K, c) => bellTent(c, 0xf2e2c0, 0xd8603a), { r: 0, space: 3.2, reach: 5 });
    W.put(C, 140.5, -187.3, toF, 1.6, (K, c) => ridgeTent(c, 0x5a9a78, 0xf0d890), { r: 0, space: 2.4, reach: 4 });
    W.put(C, 146, -189.5, toF, 1.5, (K, c) => ridgeTent(c, 0xe8b040, 0x8a4a30, 2.5, 2.8, 2.1), { r: 0, space: 2.2, reach: 4 });
    W.put(C, 149.5, -212.5, (x, z) => face(x, z, 150, -200), 1.6, (K, c) => ridgeTent(c, 0x5a86c0, 0xf4ead8), { r: 0, space: 2.4, reach: 4 });
    W.put(C, 147.3, -206.5, -1.2, 1.0, (K, c) => supplies(K, c), { r: 0, space: 1.5 });
    W.put(C, 145.5, -195, 2.8, 0.9, (K, c) => table(c), { r: 0, space: 1.3 });
    W.put(C, 131, -207.5, 1.2, 1.0, (K, c) => supplies(K, c), { r: 0, space: 1.5 });
    W.put(C, 136.5, -194.5, 2.5, 0.4, (K) => pack(K, 0xc8503a), { r: 0.3 });
    W.put(C, 136.8, -186.5, 0.2, 0.9, (K) => P.woodpile(K, 1.8), { r: 0.8 });
    for (const [x, z] of [[150, -205], [154, -195.5]]) W.put(C, x, z, 0, 0.5, (K) => brazier(W, K, 1.4), { reach: 2.5, space: 0.8 });
    W.put(C, 128, -204.5, 0, 0.3, (K, c) => P.signpost(c, [['MT. MOON', 0.1], ['PEWTER', 3.3]]), { r: 0.25 });
    W.put(C, 155, -210, 0, 0.5, (K) => cairn(K, 1.2));
    // bunting strung high across the road into camp
    const a = W.find(132, -205, 0.3, 3), b = W.find(130, -193.5, 0.3, 3);
    if (a && b) lampLine(W, C, a, b, 4.6);
  }, 200);
  ctx.take(145, -201, 3);
}
