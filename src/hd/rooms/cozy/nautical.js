import { mul, curve, sag, roundRect } from '../../town/kit.js';
import { PAL, lantern } from '../../town/parts.js';
import { F } from './mat.js';
import * as f from './furn.js';

const HP = Math.PI / 2, TAU = Math.PI * 2;

export function wheel(R, x, y, z, r) {
  R.mover(x, y, z, (k) => {
    k.mat(0x9a5a34, 'wood'); k.torus(0, 0, 0, r, r * 0.1, 32, 8);
    k.mat(PAL.brass, 'plain', F.metal); k.torus(0, 0, 0.04, r, r * 0.04, 32, 4); k.rod([0, 0, -0.08], [0, 0, 0.1], r * 0.22, r * 0.18, 12);
    k.mat(0xb87848, 'wood');
    for (let i = 0; i < 8; i++) { k.push(0, 0, 0, 0, 0, (i / 8) * TAU); k.lathe(0, 0, 0, [[0.03, 0], [0.035, r * 0.5], [0.025, r], [0.04, r * 1.15], [0.045, r * 1.3], [0, r * 1.4]], 6); k.pop(); }
  }, (m, t) => { m.rotation.z = Math.sin(t * 0.5) * 0.35 + R.U2.uEvent.value * t * 2; });
}

export function lifeRing(K, x, y, z, r) {
  for (let i = 0; i < 8; i++) {
    K.mat(i % 2 ? 0xfbf6ec : 0xf05a40, 'plain', F.gloss);
    K.push(x, y, z, 0, 0, (i / 8) * TAU); K.torus(0, 0, 0, r, r * 0.3, 5, 8, TAU / 8); K.pop();
  }
  K.mat(PAL.rope, 'rope');
  for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU + 0.4, b = a + HP, p = (t, q) => [x + Math.cos(t) * q, y + Math.sin(t) * q, z]; K.tube(curve([p(a, r * 1.25), p((a + b) / 2, r * 1.5), p(b, r * 1.25)], 6), 0.015, 4); }
}

export function bunting(R, a, b, drop, n) {
  const { K, C } = R, cols = [0xf06a4a, 0xf6c445, 0x2a8494, 0xfbf4e4, 0x3a6ab8];
  K.mat(PAL.rope, 'rope'); K.tube(sag(a, b, drop, 10), 0.012, 3);
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n, x = a[0] + (b[0] - a[0]) * t, y = a[1] + (b[1] - a[1]) * t - drop * 4 * t * (1 - t), z = a[2];
    C.mat(cols[i % 5], 'cloth', F.cloth); C.phase = C.R(); C.swayFn = (px, py) => Math.max(0, y - py) * 0.25;
    C.grid(1, 3, (u, v) => [x + (u - 0.5) * 0.3 * (1 - v * 0.97), y - v * 0.36, z]);
    C.swayFn = null;
  }
}

export function net(K, x, y, z, w, h) {
  K.mat(0xd8c8a0, 'rope');
  const P = (u, v) => [x + (u - 0.5) * w, y + h - v * h - Math.sin(u * Math.PI) * 0.3 * (1 - v * 0.5), z + Math.sin(u * Math.PI) * 0.05];
  for (let i = 0; i <= 8; i++) K.tube([0, 0.5, 1].map((v) => P(i / 8, v)), 0.01, 3);
  for (let j = 0; j <= 5; j++) K.tube([0, 0.25, 0.5, 0.75, 1].map((u) => P(u, j / 5)), 0.01, 3);
  starfish(K, ...P(0.3, 0.5), 0.16, 0xf08a4a); starfish(K, ...P(0.72, 0.7), 0.12, 0xe86a7a);
}
export function starfish(K, x, y, z, r, col) {
  K.mat(col, 'plain');
  const pts = Array.from({ length: 10 }, (_, i) => { const a = (i / 10) * TAU + 0.3, q = i % 2 ? r * 0.4 : r; return [x + Math.cos(a) * q, y + Math.sin(a) * q]; });
  K.extrude(pts, z, z + 0.05, { b: 0.02 });
}

export function coral(K, x, y, z, s = 1, col = 0xf06a4a, fx = 0) {
  K.mat(col, 'plain', fx);
  const br = (p, a, len, r, d) => {
    const q = [p[0] + Math.sin(a) * len, p[1] + Math.cos(a) * len, p[2] + K.rnd(-0.04, 0.04) * s];
    K.rod(p, q, r, r * 0.75, 6); K.ball(...q, r * 0.8, r * 0.8, r * 0.8, 6, 4);
    if (d > 0) { br(q, a - 0.5, len * 0.75, r * 0.75, d - 1); br(q, a + 0.45, len * 0.7, r * 0.75, d - 1); }
  };
  br([x, y, z], 0, 0.16 * s, 0.035 * s, 3);
}
export function shell(K, x, y, z, s = 1) {
  K.mat(0xfbe0c8, 'plain', F.gloss);
  K.push(x, y + 0.1 * s, z, 0.5, 0, 1.2);
  K.lathe(0, -0.12 * s, 0, [[0, 0], [0.06, 0.06], [0.1, 0.12], [0.08, 0.16], [0.06, 0.18], [0.04, 0.22], [0, 0.28]].map(([r, h]) => [r * s, h * s]), 10);
  K.pop();
}

export function shipModel(K, x, y, z, s = 1) {
  K.push(x, y, z, 0, 0, 0, s);
  K.mat(f.WOOD_D, 'wood'); K.box(0, 0.02, 0, 0.5, 0.04, 0.16, { b: 0.01 });
  K.mat(0x8a4a30, 'wood'); K.extrude([[-0.4, 0.25], [0.45, 0.28], [0.3, 0.08], [-0.3, 0.08]], -0.09, 0.09, { b: 0.04 });
  K.mat(0xf0c060, 'plain'); K.box(0.02, 0.22, 0, 0.78, 0.03, 0.19, { b: 0 });
  for (const [mx, h] of [[-0.15, 0.6], [0.15, 0.7]]) {
    K.mat(f.WOOD_D, 'wood'); K.rod([mx, 0.25, 0], [mx, 0.25 + h, 0], 0.015, 0.01, 5);
    K.mat(0xfbf4e4, 'cloth');
    for (let i = 0; i < 2; i++) K.grid(4, 3, (u, v) => [mx + Math.sin(u * Math.PI) * 0.06 + Math.sin(v * Math.PI) * 0.03, 0.35 + i * h * 0.4 + v * h * 0.35, (u - 0.5) * (0.36 - i * 0.08) * (1 - v * 0.2)], { two: true });
  }
  K.mat(0xf05a40, 'cloth'); K.grid(1, 1, (u, v) => [0.15 - u * 0.15, 0.95 - v * 0.07 * (1 - u), 0], { two: true });
  K.pop();
}

export function ropeCoil(K, x, y, z, r) {
  K.mat(PAL.rope, 'rope');
  K.tube(Array.from({ length: 60 }, (_, i) => { const t = i / 59, a = t * TAU * 5, q = r * (1 - (t % 0.5) * 0.9); return [x + Math.cos(a) * q, y + 0.04 + Math.floor(t * 1.99) * 0.07, z + Math.sin(a) * q]; }), 0.04, 6);
}

export function oars(K, x, y, z) {
  for (const s of [-1, 1]) {
    K.push(x, y, z + (s > 0 ? 0.04 : 0), 0, 0, s * 1.25);
    K.mat(0xd8a870, 'wood'); K.rod([0, -0.9, 0], [0, 0.5, 0], 0.03, 0.03, 6);
    K.extrude(roundRect(0.2, 0.6, 0.09, 3).map(([a, b]) => [a, b + 0.7]), -0.015, 0.015, { b: 0.01 });
    K.mat(s > 0 ? 0x2a8494 : 0xf06a4a, 'plain'); K.box(0, 0.8, 0, 0.205, 0.1, 0.035, { b: 0 });
    K.pop();
  }
}

export function floats(R, x, y, z) {
  const { K } = R;
  [[-0.25, 0.3, 0.16, 0x50c8b0], [0.1, 0.5, 0.2, 0x5aa0e0], [0.35, 0.22, 0.13, 0x90d080]].forEach(([dx, d, r, c], i) => {
    R.mover(x + dx * 0.5, y, z, (k) => {
      k.mat(PAL.rope, 'rope'); k.rod([0, 0, 0], [dx * 0.5, -d, 0], 0.012, 0.012, 3);
      k.mat(mul(c, 0.75), 'plain', F.liquid); k.ball(dx * 0.5, -d - r, 0, r, r, r, 14, 10);
      k.mat(PAL.rope, 'rope'); for (let j = 0; j < 3; j++) { k.push(dx * 0.5, -d - r, 0, j * 1.047); k.torus(0, 0, 0, r * 1.02, 0.01, 14, 3); k.pop(); }
    }, (m, t) => { m.rotation.z = Math.sin(t * 1.2 + i * 2) * 0.05; });
  });
}

function fish(k, s, col, fin) {
  k.mat(col, 'plain', F.lamp); k.ball(0, 0, 0, 0.13 * s, 0.08 * s, 0.04 * s, 10, 6, { ao: 0 });
  k.mat(fin, 'plain', F.lamp);
  k.grid(1, 1, (u, v) => [(-0.1 - u * 0.1) * s, (v - 0.5) * (0.03 + u * 0.13) * s, 0], { two: true });
  k.grid(1, 1, (u, v) => [(u - 0.5) * 0.1 * s * (1 - v), (0.06 + v * 0.06) * s, 0], { two: true });
  k.mat(0xffffff, 'plain', F.lamp); k.ball(0.02 * s, 0, 0, 0.025 * s, 0.082 * s, 0.042 * s, 8, 5, { ao: 0 });
  k.mat(0x202030, 'plain'); for (const d of [-1, 1]) k.ball(0.08 * s, 0.02 * s, d * 0.03 * s, 0.014 * s, 0.014 * s, 0.01 * s, 6, 4);
}

export function aquarium(R, w, d, h) {
  const { K, G } = R, b = 0.85;
  f.cabinet(K, w, b, d, 0x2c4a78, { n: 3, top: 0xb88a5c });
  R.screen(0, b + h / 2, -d / 2 + 0.06, w - 0.08, h - 0.06, 6);
  K.mat(0xe8d0a0, 'plain', F.lamp); K.grid(12, 4, (u, v) => [(u - 0.5) * (w - 0.1), b + 0.1 + Math.sin(u * 8 + v * 2) * 0.03 + (1 - v) * 0.05, (v - 0.5) * (d - 0.1), 0.55]);
  K.mat(0x8a8078, 'stone'); K.ball(-w * 0.28, b + 0.22, -0.1, 0.25, 0.18, 0.16, 10, 6, { wob: 0.2 }); K.ball(w * 0.3, b + 0.18, 0, 0.18, 0.12, 0.14, 10, 6, { wob: 0.2 });
  coral(K, w * 0.12, b + 0.12, -0.12, 1.1, 0xd85a70, F.lamp); coral(K, -w * 0.1, b + 0.12, 0.05, 0.7, 0xd89040, F.lamp);
  for (let i = 0; i < 7; i++) {
    const x = (i / 6 - 0.5) * (w - 0.4), L = 0.4 + ((i * 5) % 3) * 0.15;
    K.mat(i % 2 ? 0x3a9a60 : 0x5ab060, 'plain', F.leaf); K.phase = i / 7; K.swayFn = (px, py) => (py - b) * 0.06;
    K.grid(1, 6, (u, v) => [x + (u - 0.5) * 0.08 * (1 - v * 0.7) + Math.sin(v * 6 + i) * 0.04, b + 0.12 + v * L, -0.2 + (i % 3) * 0.12], { two: true });
    K.swayFn = null;
  }
  [[0xff8030, 0xffffff, 1], [0xffd030, 0xfff0a0, 0.9], [0x4080ff, 0xffd030, 1.1], [0xff6090, 0xffc0d0, 0.8], [0xff8030, 0xffffff, 0.7]].forEach(([c, c2, s], i) => {
    R.mover(0, b + 0.4 + i * 0.11, 0, (k) => fish(k, s, mul(c, 0.8), mul(c2, 0.7)), (m, t) => {
      const a = t * (0.35 + i * 0.07) + i * 1.9, rx = w / 2 - 0.3, rz = d / 2 - 0.2;
      m.position.set(Math.cos(a) * rx, b + 0.42 + (i % 3) * 0.17 + Math.sin(t * 1.3 + i) * 0.06, Math.sin(a) * rz);
      m.rotation.y = Math.atan2(-Math.cos(a) * rz, -Math.sin(a) * rx) + Math.sin(t * 8 + i) * 0.12;
    });
  });
  R.many(2, 16, w * 0.3, b + 0.25, 0, 0xc0f0ff, 0.025, { a: h - 0.3, b: 0.06, k: 1.2 });
  K.mat(0x2c3448, 'plain', F.gloss);
  K.box(0, b + 0.04, 0, w, 0.08, d, { b: 0.02 }); K.box(0, b + h + 0.04, 0, w + 0.04, 0.12, d + 0.04, { b: 0.03 });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) K.box(sx * (w / 2 - 0.02), b + h / 2, sz * (d / 2 - 0.02), 0.04, h, 0.04, { b: 0 });
  K.mat(0xa0e8ff, 'plain', F.glow); K.box(0, b + h - 0.03, 0, w - 0.3, 0.02, 0.1, { b: 0 });
  G.mat(0x90d8ff, 'plain'); G.box(0, b + h / 2, 0, w - 0.04, h, d - 0.04, { b: 0, skip: 'yYz' });
  R.lamp(0, b + h / 2, d / 2 + 0.6, 0x50b8ff, 3.4, 0.6);
  R.glow(0, b + h / 2, d / 2, 0x50b8ff, 1.6, 0.15);
}

// ---- outdoors ----
function hull(K, L, W, col) {
  const P = (u, v, k = 1) => { const t = u * 2 - 1, w = (W / 2) * Math.pow(Math.max(0, 1 - t * t * (t > 0 ? 1 : 0.6)), 0.6) * k, a = v * HP; return [Math.sin(a) * w, 0.55 - Math.cos(a) * 0.55 + t * t * 0.15, t * L / 2]; };
  K.mat(col, 'planks');
  for (const s of [-1, 1]) K.grid(12, 5, (u, v) => { const p = P(u, v); return [p[0] * s, p[1], p[2]]; }, { two: true, su: L, sv: 1 });
  K.mat(0xfbf4e4, 'wood'); for (const s of [-1, 1]) K.tube(Array.from({ length: 13 }, (_, i) => { const p = P(i / 12, 1); return [p[0] * s, p[1], p[2]]; }), 0.05, 5);
  K.mat(0xc89a68, 'wood'); for (const z of [-0.6, 0.3]) K.box(0, 0.42, z * L / 3, W * 0.85, 0.05, 0.28, { b: 0.01 });
}
export function rowboat(K) { K.push(0, -0.05, 0, 0, 0, 0.15); hull(K, 3.2, 1.3, 0xf06a4a); K.pop(); }

export function dock(G, x, z, WY) {
  const K = G.K, y = WY + 0.75;
  for (let i = 0; i < 30; i++) { K.mat(K.vary(0xc08c5c, 0.1), 'wood'); K.box(x + i * 0.42, y, z, 0.38, 0.08, 2.0 + K.rnd(-0.05, 0.05), { b: 0.015 }); }
  for (let i = 0; i <= 4; i++) for (const s of [-1, 1]) { K.mat(0x8a5a3a, 'wood'); K.cyl(x + i * 3, WY - 3, z + s * 1.05, 0.13, 0.12, 4.3, 8); }
  K.mat(PAL.rope, 'rope'); for (let i = 0; i < 4; i++) for (const s of [-1, 1]) K.tube(sag([x + i * 3, y + 0.45, z + s * 1.05], [x + i * 3 + 3, y + 0.45, z + s * 1.05], 0.25, 8), 0.03, 4);
  K.mat(0x8a5a3a, 'wood'); K.cyl(x + 12, y, z - 1.05, 0.1, 0.09, 2.2, 8); lantern(K, x + 12, y + 2.45, z - 1.05, 1.3);
  K.push(x + 9, WY - 0.2, z + 2.4, HP + 0.2); hull(K, 3.6, 1.5, 0x2a8494);
  K.mat(0x8a5a3a, 'wood'); K.cyl(0, 0.3, 0.3, 0.06, 0.04, 3.6, 6);
  K.mat(0xfbf4e4, 'cloth'); K.grid(4, 6, (u, v) => [Math.sin(u * Math.PI) * 0.2 * (1 - v), 1.0 + v * 2.7, 0.25 - u * 1.6 * (1 - v * 0.95)], { two: true });
  K.pop();
}
