import * as THREE from 'three';
import { FX, Kit, mix, mul, curve } from '../../../../hd/town/kit.js';
import { CFX, waveMesh } from '../../../../hd/world/civic/mat.js';
import * as c from '../../../../hd/world/civic/common.js';
import { along, face, has, held } from '../util.js';
import { TOWN } from '../layout/town.js';
import { COL, TAU, HP, count, LANTERNS, palm, tropical, grassTuft, columns, boulder, spire, paperLantern, stoneLantern, torch, box, blob, water, ammonite, stoneBench } from './town-kit.js';
import { makeFx } from './town-fx.js';
import { deadTree, bramble } from './town-mansion.js';
import { gymLock } from './town-gym.js';

// The places around town: springs, Nils's camp, survey stakes, the grove, vents, Ember Point and Ash Walk.

const STEAM = { n: 8, rise: 4, drift: 2.5, r0: 0.7, r1: 2.0, spread: 1, speed: 0.13, alpha: 0.5, col: 0xf4f8ff, hard: 0.3, steam: 1, far: 110 };
const trail = (W, id) => W.D.trails.find((t) => t.id === id);

function rim(K, pts, y, s = 0.5, col = COL.basalt, low) {
  for (let i = 0; i < pts.length; i++) {
    const [ax, az] = pts[i], [bx, bz] = pts[(i + 1) % pts.length], n = Math.max(1, Math.round(Math.hypot(bx - ax, bz - az) / (s * 1.5)));
    for (let k = 0; k < n; k++) {
      const x = ax + ((bx - ax) * k) / n, z = az + ((bz - az) * k) / n;
      const r = s * K.rnd(0.75, 1.25), l = low?.(x, z);
      c.rock(K, x, l ? y - 0.12 : y, z, r, r * (l ? 0.4 : 0.7), r * 0.85, col, { n: 7, sq: 0.8 });
    }
  }
}
/** Raised basin of water ringed with stones. */
function basin(W, K, x, z, rx, rz, lift, seed, o = {}) {
  const g = W.gy(x, z), y = g + lift, pts = blob(x, z, rx, rz, 20, seed, o.amp ?? 0.1);
  K.mat(o.wall ?? COL.basaltDark, 'stone');
  c.slab(K, pts.map(([a, b]) => [x + (a - x) * 1.04, z + (b - z) * 1.04]), g - 1.5, y - 0.04, { b: 0 });
  water(K, x, y, z, pts, o.deep, o.shallow);
  rim(K, pts, y - 0.05, o.s ?? 0.5, o.col ?? COL.basalt, o.low);
  return y;
}

// ---------------- hot springs ----------------
function springs(W) {
  const [sx, sz] = TOWN.springs;
  W.chunk((K, C) => {
    const look = { deep: 0x1c90b0, shallow: 0x90e4d8, col: 0x6a6064 };
    const pools = [[sx - 0.5, sz + 0.5, 4.2, 3.0, 0.35], [sx - 8.3, sz + 1.8, 2.6, 2.1, 0.9], [sx + 7.2, sz + 3.2, 2.5, 1.9, 0.6], [sx - 3.5, sz + 6.6, 2.4, 1.6, 1.3]];
    const ys = pools.map(([x, z, rx, rz, lift], i) => {
      const y = basin(W, K, x, z, rx, rz, lift, i * 1.7 + 0.4, { ...look, s: i ? 0.5 : 0.6, low: i ? null : (a, b) => b < z - 0.5 });
      const n = rx > rz * 1.2 ? 3 : 1;
      for (let k = 0; k < n; k++) W.circ(x + (n > 1 ? (k - 1) * (rx - rz) : 0), z, rz + 0.2);
      W.take(x, z, rx + 1);
      W.fx.smoke(x, y, z, { ...STEAM, n: i ? 9 : 16, spread: rx * 0.6, r1: i ? 2.0 : 2.8, rise: i ? 4 : 5.5 });
      return y;
    });
    // spills between pools
    const spill = (a, b) => {
      const [ax, az] = pools[a], [bx, bz] = pools[b], ya = ys[a], yb = ys[b], dx = bx - ax, dz = bz - az, l = Math.hypot(dx, dz), ux = dx / l, uz = dz / l;
      const ra = pools[a][2] * 0.8, rb = pools[b][2] * 0.75;
      K.mat(0x80d8e0, 'plain', CFX.fall); K.us = 1;
      K.grid(1, 5, (u, v) => { const t = 1 - v, d = ra + (l - ra - rb) * t, o = (u - 0.5) * 0.9; return [ax + ux * d - uz * o, ya + 0.25 + (yb - ya - 0.25) * t * t, az + uz * d + ux * o]; }, { two: true, su: 1, sv: 2 });
      for (const s of [-1, 1]) for (let k = 0; k < 3; k++) { const d = ra + ((l - ra - rb) * k) / 2; c.rock(K, ax + ux * d - uz * s * 0.8, ya + (yb - ya) * (k / 2) - 0.2, az + uz * d + ux * s * 0.8, 0.5, 0.6, 0.5, 0x6a6064, { n: 7 }); }
    };
    spill(1, 0); spill(3, 0); spill(2, 0);
    // rock backdrop with a bamboo spout
    const bx = sx - 6, bz = sz + 8.5, by = W.gy(bx, bz);
    columns(K, bx, by, bz, 2.6, 3.6, { gy: W.gy, r: 0.5, col: 0x5e565c });
    boulder(K, sx + 1.5, W.gy(sx + 1.5, sz + 8), sz + 8, 2.2, 2.4, 1.6, 0x5e565c, { top: 0x5a8a40 });
    boulder(K, sx + 4, W.gy(sx + 4, sz + 7.5), sz + 7.5, 1.4, 1.4, 1.2, 0x5e565c, { top: 0x5a8a40 });
    W.circ(bx, bz, 2.4); W.circ(sx + 1.5, sz + 8, 2); W.circ(sx + 4, sz + 7.5, 1.3);
    W.take(bx, bz, 3); W.take(sx + 2.5, sz + 8, 3);
    const [px, pz] = pools[0], py = ys[0];
    K.mat(COL.bamboo, 'wood');
    K.rod([px + 1.2, py + 1.5, pz + 4.6], [px + 1.0, py + 1.2, pz + 2.2], 0.13, 0.13, 8);
    K.rod([px + 1.1, py - 0.5, pz + 3.4], [px + 1.1, py + 1.3, pz + 3.4], 0.08, 0.08, 6);
    K.mat(0x90e0e8, 'plain', CFX.fall); K.us = 1;
    K.grid(1, 4, (u, v) => { const t = 1 - v; return [px + 1.0 + (u - 0.5) * 0.2, py + 1.15 * (1 - t * t), pz + 2.2 - t * 0.5]; }, { two: true, su: 0.3, sv: 1.2 });
    // floating citrus
    K.mat(0xffb020, 'plain', FX.gloss); for (let i = 0; i < 6; i++) K.ball(px + K.rnd(-2.5, 2.5), py + 0.05, pz + K.rnd(-1.5, 1.5), 0.13, 0.12, 0.13, 6, 4);
    // bamboo screen on the west
    for (let i = 0; i < 16; i++) {
      const a = 2.6 + i * 0.07, x = sx + Math.cos(a) * 13.2, z = sz + Math.sin(a) * 8.6, y = W.gy(x, z);
      K.mat(K.vary(0xa8a850, 0.1), 'wood'); K.cyl(x, y - 0.3, z, 0.16, 0.16, 2.4 + (i % 3) * 0.12, 6, { b: 0 });
    }
    // lanterns and benches
    for (const [x, z] of [[sx + 4.6, sz - 2.6], [sx - 5.6, sz - 3.2], [sx + 3.4, sz + 4.6], [sx - 11.5, sz - 1]]) {
      const p = W.at(x, z, 0.3, () => stoneLantern(K, 1.1)); W.circ(x, z, 0.4); W.take(x, z, 1);
      W.fx.glow(p.x, p.y, p.z, 1.2, [0.35, 0.16, 0.05]);
    }
    // changing shelter to the east
    const hx = sx + 10.5, hz = sz - 2.2;
    W.at(hx, hz, -1.9, () => {
      K.mat(COL.woodLight, 'planks'); K.box(0, 0.1, 0, 3.4, 0.5, 2.4, { b: 0.03 });
      K.mat(COL.woodDark, 'wood'); for (const a of [-1.5, 1.5]) for (const d of [-1, 1]) K.box(a, 1.5, d, 0.16, 2.6, 0.16, { b: 0.02 });
      K.mat(COL.bamboo, 'boards'); K.box(0, 1.4, -1, 3.0, 2.0, 0.08, { b: 0 });
      c.hipRoof(K, 2.2, 1.7, 2.8, 1.1, { col: 0xd8b060, smooth: true, tex: 'thatch', fx: 0, trim: COL.woodDark, ridge: COL.woodDark, under: COL.wood, rr: 0.08 });
      K.push(0, 0.35, -0.5); stoneBench(K); K.pop();
      for (let i = 0; i < 3; i++) { K.mat([0xfff4e0, 0x60b8c8, 0xff8a70][i], 'cloth'); K.box(0.5, 0.95 + i * 0.1, -0.5, 0.5, 0.1, 0.36, { b: 0.03 }); }
      K.mat(COL.woodLight, 'planks'); K.cyl(-0.6, 0.35, 0.4, 0.22, 0.26, 0.3, 10);
      paperLantern(K, 0, 2.3, 1.0, 1, LANTERNS[1]);
    });
    W.rect(hx, hz, 1.7, 1.2, -1.9); W.take(hx, hz, 2.6);
    // entrance arch over the path
    const ax = -3.6, az = 36.2, ry = face(2, 22, -6, 42);
    W.at(ax, az, ry, () => {
      K.mat(COL.woodDark, 'wood'); for (const s of [-1, 1]) { K.cyl(s * 2.4, -0.4, 0, 0.16, 0.13, 4.6, 8); K.mat(COL.basalt, 'stone'); K.cyl(s * 2.4, -0.4, 0, 0.35, 0.3, 0.9, 6); K.mat(COL.woodDark, 'wood'); }
      K.push(0, 0.4, 0);
      K.box(0, 3.6, 0, 6.0, 0.24, 0.26); K.box(0, 3.1, 0, 5.2, 0.14, 0.16);
      K.mat(COL.terra, 'clay'); for (const s of [-1, 1]) K.rbox(0, 3.9, s * 0.3, 6.4, 0.1, 0.8, s * 0.45, 0, 0);
      K.mat(COL.woodDark, 'wood'); K.box(0, 2.75, 0, 2.6, 0.6, 0.1);
      for (const s of [0, Math.PI]) { K.push(0, 2.75, 0, s); C.label('HOT SPRINGS', 0, 0, 0.06, 2.5, 0.52, { bg: '#6a4028', fg: '#fff0d0' }, 96); K.pop(); }
      for (const s of [-1, 1]) paperLantern(K, s * 1.8, 2.7, 0, 1.1, LANTERNS[0]);
      K.pop();
    });
    for (const s of [-1, 1]) { const x = ax + Math.cos(ry) * 2.4 * s, z = az - Math.sin(ry) * 2.4 * s; W.circ(x, z, 0.3); W.take(x, z, 0.8); }
    for (const [x, z, s] of [[sx - 10, sz + 5.5, 1.3], [sx + 11, sz + 5, 1.2], [sx - 1, sz + 9.5, 1.4], [sx - 9, sz - 3.5, 1.0], [sx + 5.5, sz + 6.5, 1.1]]) tropical(W.V, x, W.gy(x, z), z, s, { spike: 0xff7a20 });
    for (const [x, z, h] of [[sx - 12.5, sz + 4, 7], [sx + 0.5, sz + 10.5, 8], [sx + 12.5, sz + 2.5, 6.5]]) { palm(K, W.V, x, W.gy(x, z), z, { h, dir: Math.atan2(z - sz, x - sx) + 2.6, R: W.R }); W.circ(x, z, 0.35); W.take(x, z, 1.5); }
  });
}

// ---------------- Nils's dig camp ----------------
function tent(K, w, d, h, col, trim) {
  for (const s of [-1, 1]) {
    K.mat(col, 'cloth');
    K.grid(3, 4, (u, v) => [s * (w / 2) * (1 - v) * (1 - 0.12 * Math.sin(v * Math.PI)), v * h, (u - 0.5) * d, 0.85 + v * 0.2], { two: true, su: d, sv: h });
    K.mat(trim, 'cloth'); K.grid(1, 1, (u, v) => [s * (w / 2) * (1 - v * 0.18) + s * 0.02, v * h * 0.18, (u - 0.5) * d], { two: true });
  }
  K.mat(mul(col, 0.9), 'cloth');
  K.face([[-w / 2, 0, -d / 2], [w / 2, 0, -d / 2], [0, h, -d / 2]], [0, 0, -1]); K.face([[-w / 2, 0, -d / 2], [w / 2, 0, -d / 2], [0, h, -d / 2]], [0, 0, 1], 0.6);
  K.mat(0x3a2e28); K.face([[-w * 0.4, 0, d / 2 - 0.5], [w * 0.4, 0, d / 2 - 0.5], [0, h * 0.85, d / 2 - 0.5]], [0, 0, 1]);
  K.mat(col, 'cloth');
  for (const s of [-1, 1]) { K.face([[s * w / 2, 0, d / 2], [0, h, d / 2], [s * w * 0.32, h * 0.3, d / 2 + 0.25]], [0, 0.2, 1]); K.face([[s * w / 2, 0, d / 2], [0, h, d / 2], [s * w * 0.32, h * 0.3, d / 2 + 0.25]], [0, 0.2, -1], 0.8); }
  K.mat(COL.wood, 'wood'); for (const s of [-1, 1]) K.cyl(0, 0, s * d / 2, 0.04, 0.04, h + 0.15, 5);
  K.rod([0, h, -d / 2 - 0.1], [0, h, d / 2 + 0.1], 0.04, 0.04, 5);
  K.mat(COL.rope, 'rope'); for (const s of [-1, 1]) for (const e of [-1, 1]) K.rod([s * w * 0.25, h * 0.5, e * d * 0.4], [s * (w / 2 + 0.6), 0, e * d * 0.55], 0.012, 0.012, 3, { top: false });
  K.mat(0x5a8a6a, 'cloth'); K.rod([-0.5, 0.15, 0.2], [0.4, 0.15, 0.4], 0.15, 0.15, 8, { bottom: true });
}
function tripod(K, h = 1.5) {
  K.mat(0xe0a030, 'wood'); for (let i = 0; i < 3; i++) { const a = (i / 3) * TAU; K.rod([Math.cos(a) * 0.5, 0, Math.sin(a) * 0.5], [0, h, 0], 0.03, 0.03, 4); }
  K.mat(0xe8602a, 'plain', FX.gloss); K.box(0, h + 0.12, 0, 0.22, 0.24, 0.26, { b: 0.03 });
  K.mat(0x3a3a44, 'plain', FX.gloss); K.rod([0, h + 0.3, -0.2], [0, h + 0.3, 0.3], 0.07, 0.08, 8, { bottom: true });
}

function camp(W) {
  const [x0, z0] = TOWN.nilsCamp, ry = face(x0, z0, TOWN.nils[0], TOWN.nils[1]);
  const cs = Math.cos(ry), sn = Math.sin(ry), at = (u, v) => [x0 + u * cs + v * sn, z0 - u * sn + v * cs];
  W.chunk((K, C) => {
    W.at(x0, z0, ry, () => {
      // ground sheet
      K.mat(0xb89a70, 'cloth'); K.box(0.6, 0.03, 0.6, 3.4, 0.04, 2.6, { b: 0 });
      K.mat(0xb8503a, 'cloth'); K.box(0.6, 0.055, 0.6, 3.0, 0.01, 0.3, { b: 0 });
      K.push(0.4, 0, -1.6, 0.2); tent(K, 2.8, 3.2, 2.3, 0xd8c090, 0xc8602a); K.pop();
      // folding table with a map and finds
      K.push(2.4, 0, 0.6, -0.6);
      K.mat(COL.woodLight, 'wood'); K.box(0, 0.85, 0, 1.6, 0.06, 0.9);
      K.mat(0x6a6a70, 'plain'); for (const s of [-0.7, 0.7]) { K.rod([s, 0, -0.4], [s, 0.85, 0.4], 0.025, 0.025, 4); K.rod([s, 0, 0.4], [s, 0.85, -0.4], 0.025, 0.025, 4); }
      K.mat(0xf0e4c0); K.rbox(-0.2, 0.89, 0, 0.9, 0.01, 0.65, 0, 0.15, 0, { b: 0 });
      K.mat(0x6aa0c0); K.rbox(-0.3, 0.9, 0.05, 0.4, 0.01, 0.3, 0, 0.15, 0, { b: 0 });
      K.mat(0xd83a2a); for (let i = 0; i < 3; i++) K.box(-0.45 + i * 0.22, 0.91, -0.15 + (i % 2) * 0.25, 0.06, 0.01, 0.06, { b: 0 });
      K.push(0.5, 1.08, 0.1, 0.3); ammonite(K, 0.2, 0xd8b888, { n: 18 }); K.pop();
      paperLantern(K, 0.55, 1.15, -0.28, 0.6, LANTERNS[1]);
      K.pop();
      // dig pit with string grid
      K.push(-2.6, 0, -0.4, 0.3);
      K.mat(0x8a6a4a, 'soil'); K.box(0, 0.0, 0, 2.6, 0.2, 2.2, { b: 0.05 });
      K.mat(0x5a4030, 'soil'); K.box(0, 0.06, 0, 2.0, 0.12, 1.6, { b: 0 });
      K.mat(COL.wood, 'wood'); for (const a of [-1, 0, 1]) for (const d of [-0.8, 0.8]) K.box(a, 0.2, d, 0.06, 0.5, 0.06, { b: 0 });
      K.mat(0xfff0d0, 'rope'); for (const a of [-1, 0, 1]) K.rod([a, 0.4, -0.8], [a, 0.4, 0.8], 0.01, 0.01, 3); for (const d of [-0.8, 0, 0.8]) K.rod([-1, 0.4, d], [1, 0.4, d], 0.01, 0.01, 3);
      K.mat(0xf0e6d0, 'stone'); for (let i = 0; i < 5; i++) K.tube([[-0.6 + i * 0.25, 0.1, -0.4], [-0.55 + i * 0.25, 0.3, 0], [-0.6 + i * 0.25, 0.1, 0.4]], 0.04, 4);
      K.tube([[-0.8, 0.3, 0], [0.7, 0.28, 0.05]], 0.05, 5, { cap: true });
      K.mat(0x9a7a58, 'soil'); K.ball(1.9, 0, -0.6, 0.8, 0.45, 0.7, 8, 4, { wob: 0.15 });
      K.mat(COL.wood, 'wood'); K.rod([1.9, 0.3, -0.6], [2.1, 1.5, -0.7], 0.03, 0.03, 4);
      K.mat(0x8a8a90, 'plain', FX.gloss); K.rbox(1.88, 0.4, -0.6, 0.25, 0.3, 0.03, 0, 0, -0.15);
      K.pop();
      // sieve, crates, packs
      box(K, 2.6, 0, -1.6, 0.8, 0.3); box(K, 2.6, 0.8, -1.6, 0.55, -0.2, 0xa88058); box(K, 3.4, 0, -0.8, 0.6, 0.8);
      K.mat(0x6a8a4a, 'cloth'); K.box(-1.4, 0.35, 0.6, 0.5, 0.7, 0.35, { b: 0.1 }); K.mat(0xc8503a, 'cloth'); K.rod([-1.7, 0.8, 0.6], [-1.1, 0.8, 0.6], 0.13, 0.13, 8, { bottom: true });
      K.push(-1.6, 0, 1.8, 0.5); tripod(K); K.pop();
      // camp stool and a bundle of spare stakes
      K.mat(0x3a7a8a, 'cloth'); K.box(1.2, 0.45, 1.6, 0.45, 0.04, 0.45); K.mat(COL.wood); for (const s of [-1, 1]) K.rod([1.2 + s * 0.2, 0, 1.4], [1.2 - s * 0.2, 0.45, 1.8], 0.02, 0.02, 4);
      for (let i = 0; i < 4; i++) { K.mat(0xe8e0d0, 'wood'); K.rod([-1.2 + i * 0.08, 0, -0.2], [-1.0 + i * 0.05, 1.8, -0.6], 0.03, 0.03, 4); K.mat(0xff5a2a, 'cloth'); K.face([[-1.0 + i * 0.05, 1.8, -0.6], [-1.0 + i * 0.05, 1.6, -0.6], [-0.7 + i * 0.05, 1.7, -0.5]], [0, 0, 1]); }
      // signboard
      K.push(3.6, 0, 1.8, -0.4);
      K.mat(COL.woodDark, 'wood'); for (const s of [-0.6, 0.6]) K.box(s, 0.8, 0, 0.1, 1.8, 0.1);
      K.box(0, 1.4, 0, 1.5, 0.6, 0.08);
      C.label('SURVEY CAMP', 0, 1.4, 0.05, 1.4, 0.5, { bg: '#e8d8b0', fg: '#7a3a1a', edge: '#c8602a', shadow: 'rgba(255,255,255,0.3)' }, 96);
      K.pop();
    });
    for (const [u, v, r] of [[0.4, -1.6, 1.6], [2.4, 0.6, 0.8], [-2.6, -0.4, 1.2], [2.8, -1.3, 0.8], [3.6, 1.8, 0.5]]) { const [x, z] = at(u, v); W.circ(x, z, r); }
    W.take(x0, z0, 4.5); C.mow(x0, z0, 3.5, 3);
  });
}

// ---------------- state props ----------------
function pennant(col, col2, checked) {
  const W = new Kit(checked ? 3 : 2);
  W.mat(col, 'cloth'); W.phase = 0.4;
  const w = 1.0, h = 0.6;
  const P = (u, v, e = 0) => [u * w, -v * h * (checked ? 1 : 1 - u * 0.85) - (checked ? 0 : u * h * 0.42), e];
  c.clothGrid(W, 8, 3, (u, v) => P(u, v), (u) => u * 0.12, (u) => u * w);
  W.col(col2);
  for (const e of [0.015, -0.015]) {
    if (checked) {
      // a tick
      const seg = (a, b) => c.clothGrid(W, 1, 1, (u, v) => P(a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u + (v - 0.5) * 0.16, e), (u) => (a[0] + (b[0] - a[0]) * u) * 0.12, (u) => a[0] + (b[0] - a[0]) * u);
      seg([0.28, 0.5], [0.43, 0.72]); seg([0.41, 0.72], [0.72, 0.28]);
    } else c.clothGrid(W, 6, 1, (u, v) => P(u * 0.8, 0.4 + v * 0.2, e), (u) => u * 0.8 * 0.12, (u) => u * 0.8);
  }
  const m = waveMesh(W); W.release(); return m;
}

function stakes(W, state) {
  W.chunk((K) => {
    TOWN.stakes.forEach(([x, z], i) => {
      const y = W.gy(x, z);
      W.at(x, z, i * 1.3, () => {
        for (let k = 0; k < 6; k++) { const a = k * 1.05; boulder(K, Math.cos(a) * 0.3, 0, Math.sin(a) * 0.3, 0.22, 0.25, 0.2, COL.basaltLight, { n: 5 }); }
        for (let k = 0; k < 8; k++) { K.mat(k % 2 ? 0xfbf6ec : 0xe8402a, 'plain', CFX.enamel); K.cyl(0, k * 0.3, 0, 0.06, 0.06, 0.3, 6, { b: 0, top: false }); }
        // instrument box
        K.mat(0xe8a030, 'plain', CFX.enamel); K.box(0.16, 1.1, 0, 0.26, 0.36, 0.3, { b: 0.03 });
        K.mat(0x2a3040, 'plain', FX.gloss); K.box(0.3, 1.14, 0, 0.02, 0.16, 0.2, { b: 0 });
        K.mat(0x8a8a90, 'plain', FX.gloss); K.rod([0.16, 1.28, 0.1], [0.16, 1.7, 0.1], 0.012, 0.012, 3);
        K.mat(COL.rope, 'rope'); for (let k = 0; k < 3; k++) { const a = k * 2.1; K.rod([0, 1.6, 0], [Math.cos(a) * 0.9, 0, Math.sin(a) * 0.9], 0.01, 0.01, 3, { top: false }); }
      });
      W.circ(x, z, 0.3); W.take(x, z, 2);
    });
  });
  TOWN.stakes.forEach(([x, z], i) => {
    const y = W.gy(x, z);
    const make = (checked) => {
      const g = new THREE.Group(); g.position.set(x, y, z);
      const f = checked ? pennant(0x2aa860, 0xffffff, true) : pennant(0xff6a1a, 0xffe040, false);
      f.position.y = 2.4; f.rotation.y = -0.64; g.add(f);
      const K = new Kit(5);
      K.mat(checked ? 0x50ff90 : 0xff5020, 'plain', CFX.pulse); K.ball(0, 2.5, 0, 0.11, 0.11, 0.11, 8, 6);
      K.push(0, 0, 0, i * 1.3); K.box(0.315, 1.14, 0, 0.01, 0.12, 0.16, { b: 0 }); K.pop();
      const lamp = new THREE.Mesh(K.geometry(), W.mat); g.add(lamp);
      if (!checked) { const fx = makeFx(i + 3); fx.glow(x, y + 2.5, z, 1.3, [0.6, 0.25, 0.05], 90); fx.embers(x, y + 0.5, z, { n: 6, spread: 0.5, rise: 2.5, size: 0.05, c: [3, 1.6, 0.4], far: 60 }); const e = fx.build(); e.position.set(-x, -y, -z); g.add(e); }
      W.group.add(g); return g;
    };
    const off = make(false), on = make(true);
    let pop = 0;
    state.push({
      key: 'cin_stake' + i, at: new THREE.Vector3(x, y + 2.2, z), col: 0x60ff90,
      set(v, animate) { off.visible = !v; on.visible = v; pop = animate ? 1 : 0; on.children[0].scale.setScalar(1); },
      update(dt) { if (pop > 0) { pop = Math.max(0, pop - dt * 1.8); on.children[0].scale.setScalar(1 + Math.sin(pop * Math.PI) * 0.5); } },
    });
  });
}

// ---------------- petrified grove ----------------
const PETRIFIED = [0x8e7e7c, 0x9c8478, 0x847a84, 0xa48a74];
const RINGS = [0xb86a44, 0xd0a070, 0x9a5048, 0xd8c0a0, 0x7a6080];

/** Banded end grain disc in the XZ plane at height y. */
function rings(K, x, y, z, r, n = 10) {
  for (let i = 0; i < 5; i++) {
    const r0 = r * (1 - i / 5), r1 = r * (1 - (i + 1) / 5);
    K.mat(RINGS[i], 'plain', FX.gloss); K.lathe(x, y + i * 0.004, z, [[r0, 0], [r1, 0.01]], n);
  }
}
/** Gnarled limb of stone along a curve, banded like agate. */
function limb(K, pts, r0, r1, col, seg = 6, n = 6) {
  const P = curve(pts, n);
  K.mat(col, 'stone');
  const base = K.n;
  K.tube(P, (t) => (r0 + (r1 - r0) * t) * (1 + 0.08 * Math.sin(t * 17)), seg, { cap: true, k: (t) => 0.75 + 0.35 * t });
  // mineral banding
  const tint = RINGS[Math.floor(K.R() * 5)];
  for (let i = base; i < K.n; i++) {
    const y = K.P[i * 3 + 1], w = 0.5 + 0.5 * Math.sin(y * 2.2 + K.P[i * 3] * 1.3);
    const m = mix([K.C[i * 3], K.C[i * 3 + 1], K.C[i * 3 + 2]], mul(tint, 0.75), w * 0.35);
    K.C[i * 3] = m[0]; K.C[i * 3 + 1] = m[1]; K.C[i * 3 + 2] = m[2];
  }
  return P;
}
function stoneTree(K, x, y, z, h, r = 0.5, o = {}) {
  const col = K.pick(PETRIFIED);
  K.mat(mul(col, 0.9), 'stone');
  for (let i = 0; i < 5; i++) { const a = i * 1.26 + K.R() * 0.6, ca = Math.cos(a), sa = Math.sin(a); K.tube([[x + ca * r * 0.5, y + r * 1.4, z + sa * r * 0.5], [x + ca * r * 1.5, y + r * 0.4, z + sa * r * 1.5], [x + ca * r * 2.6, y - 0.25, z + sa * r * 2.6]], (t) => r * (0.5 - t * 0.35), 5); }
  if (o.flat) {
    K.mat(col, 'stone'); K.lathe(x, y - 0.4, z, [[r * 1.5, 0, 0.7], [r * 1.1, 0.4 + h * 0.3], [r, 0.4 + h]], 10);
    rings(K, x, y + h, z, r * 1.01, 10);
    return;
  }
  const a0 = K.R() * TAU, bend = h * 0.12;
  const T = limb(K, [[x, y - 0.5, z], [x, y + h * 0.25, z], [x + Math.cos(a0) * bend, y + h * 0.55, z + Math.sin(a0) * bend], [x + Math.cos(a0 + 1) * bend * 0.8, y + h * 0.8, z + Math.sin(a0 + 1) * bend * 0.8], [x + Math.cos(a0 + 2) * bend, y + h, z + Math.sin(a0 + 2) * bend]], r * 1.25, r * 0.3, col, 7, 8);
  const nb = o.branches ?? 4;
  for (let i = 0; i < nb; i++) {
    const a = a0 + (i / nb) * TAU + K.R() * 0.8, p = T[3 + (i % 4)], l = h * K.rnd(0.3, 0.45), ca = Math.cos(a), sa = Math.sin(a);
    const m = [p[0] + ca * l * 0.55, p[1] + l * 0.25, p[2] + sa * l * 0.55], e = [p[0] + ca * l - sa * l * 0.2, p[1] + l * 0.75, p[2] + sa * l + ca * l * 0.2];
    limb(K, [p, m, e], r * 0.5, r * 0.1, col, 5, 5);
    limb(K, [m, [m[0] + Math.cos(a - 0.8) * l * 0.35, m[1] + l * 0.25, m[2] + Math.sin(a - 0.8) * l * 0.35], [m[0] + Math.cos(a - 0.9) * l * 0.5, m[1] + l * 0.6, m[2] + Math.sin(a - 0.9) * l * 0.5]], r * 0.25, r * 0.06, col, 4, 3);
  }
}
function stoneLog(K, x, y, z, ry, len, r) {
  K.push(x, y + r * 0.7, z, ry);
  const n = Math.max(2, Math.round(len / 1.6));
  for (let i = 0; i < n; i++) {
    const l = len / n - 0.08;
    K.push(-len / 2 + (i + 0.5) * (len / n), 0, K.rnd(-0.1, 0.1), K.rnd(-0.08, 0.08), 0, HP);
    K.mat(K.vary(K.pick(PETRIFIED), 0.08), 'stone'); K.cyl(0, -l / 2, 0, r, r * 0.97, l, 9, { top: false });
    rings(K, 0, l / 2, 0, r, 9);
    K.push(0, -l / 2, 0, 0, Math.PI); rings(K, 0, 0, 0, r, 9); K.pop();
    K.pop();
  }
  K.pop();
}

function grove(W, state) {
  const [gx, gz] = TOWN.grove, [ax, az] = TOWN.amber;
  // the trunk stands just behind the anchor so the amber sits over it
  const ry = face(ax, az, gx + 2, gz + 4), fx = Math.sin(ry), fz = Math.cos(ry);
  const tx = ax - fx * 1.25, tz = az - fz * 1.25, ty = W.gy(tx, tz);
  W.chunk((K) => {
    W.at(tx, tz, ry, () => {
      const r = 1.35, h = 7.5, n = 16;
      // hollowed trunk: a fluted shell with an opening toward +Z
      const rows = [[-0.6, 1.45], [0.4, 1.12], [0.85, 1.02], [2.55, 0.98], [3.6, 0.93], [4.8, 0.88], [6.1, 0.82], [h, 0.76]];
      const ang = (i) => ((i / n) - 0.5) * TAU, flute = (i) => (i % 2 ? 0.93 : 1.04) + 0.04 * Math.sin(i * 1.7);
      const P = (j, i, k = 1) => {
        const m = ((i % n) + n) % n, a = ang(i) + j * 0.05, [y, q] = rows[j], jag = j === rows.length - 1 ? Math.sin(m * 2.3) * 0.9 + (m % 2) * 0.5 : 0, rr = r * q * k * flute(m);
        return [Math.sin(a) * rr + j * 0.03, y + jag, Math.cos(a) * rr - Math.max(0, j - 3) * 0.06];
      };
      const o0 = n / 2 - 1, o1 = n / 2 + 1;
      K.mat(0xb0a098, 'stone');
      for (let j = 0; j < rows.length - 1; j++) for (let i = 0; i < n; i++) {
        if (j === 2 && i >= o0 && i < o1) continue;
        const a = ang(i + 0.5) + j * 0.05, band = 0.5 + 0.5 * Math.sin(j * 1.9 + i * 0.4);
        K.c = mul(mix(0x86746e, RINGS[j % 2 ? 0 : 2], 0.12 + band * 0.22), i % 2 ? 0.82 : 1.05);
        const k0 = 0.68 + j * 0.05;
        K.face([P(j, i), P(j, i + 1), P(j + 1, i + 1), P(j + 1, i)], [Math.sin(a), 0.1, Math.cos(a)], [k0, k0, k0 + 0.06, k0 + 0.06]);
      }
      // hollow
      const L0 = P(2, o0), R0 = P(2, o1), L1 = P(3, o0), R1 = P(3, o1), back = 0.2, B = (p) => [p[0] * 1.1, p[1], back];
      K.mat(0x3e2820, 'stone');
      K.face([B(L0), B(R0), B(R1), B(L1)], [0, 0, 1]);
      K.face([L0, B(L0), B(L1), L1], [1, 0, 0]);
      K.face([R0, B(R0), B(R1), R1], [-1, 0, 0]);
      K.face([L1, R1, B(R1), B(L1)], [0, -1, 0]);
      K.mat(0x7a5a48, 'stone'); K.face([L0, R0, B(R0), B(L0)], [0, 1, 0]);
      // gnarled burl around the hollow
      const lip = [];
      for (let i = 0; i <= 20; i++) {
        const a = (i / 20) * TAU, ca = Math.cos(a), sa = Math.sin(a), e = 0.8;
        const x = Math.sign(ca) * Math.abs(ca) ** e * 0.66, y = 1.7 + Math.sign(sa) * Math.abs(sa) ** e * 1.0;
        lip.push([x, y, Math.sqrt(Math.max(0.2, 1.42 * 1.42 - x * x)) - 0.04]);
      }
      K.mat(0x6e5a52, 'stone'); K.tube(lip, (t) => 0.17 + 0.06 * Math.sin(t * 31) + 0.04 * Math.sin(t * 13), 6);
      K.mat(0xb07a50, 'stone'); K.tube(lip.map(([x, y, z]) => [x * 0.86, 1.7 + (y - 1.7) * 0.9, z + 0.06]), 0.07, 4);
      const top = rows.length - 1;
      K.mat(RINGS[1], 'stone'); K.face(Array.from({ length: n }, (_, i) => P(top, i, 0.95)).map(([x, , z]) => [x, h - 1, z]), [0, 1, 0]);
      K.mat(0x7a6a66, 'stone'); for (let i = 0; i < n; i++) K.face([P(top - 1, i, 0.95), P(top - 1, i + 1, 0.95), P(top, i + 1, 0.97), P(top, i, 0.97)], [-Math.sin(ang(i)), 0, -Math.cos(ang(i))]);
      K.mat(0x7a6862, 'stone');
      for (let i = 0; i < 7; i++) { const a = 1.0 + (i / 6) * (TAU - 2.0); K.tube([[Math.sin(a) * 1.1, 1.0, Math.cos(a) * 1.1], [Math.sin(a) * 2.0, 0.3, Math.cos(a) * 2.0], [Math.sin(a + 0.2) * 2.9, -0.2, Math.cos(a + 0.2) * 2.9]], (t) => 0.45 - t * 0.3, 6); }
      for (const [a, y, l] of [[1.8, 4.2, 3.5], [3.4, 5.0, 3.2], [4.6, 3.8, 3.6], [2.6, 6, 2.4]]) {
        const d = [Math.sin(a), Math.cos(a)];
        limb(K, [[d[0] * 0.8, y, d[1] * 0.8], [d[0] * l * 0.7, y + 0.8, d[1] * l * 0.7], [d[0] * l * 1.1, y + 2.0, d[1] * l * 1.1], [d[0] * l * 1.2, y + 3.4, d[1] * l * 1.2]], 0.55, 0.1, 0x96847e, 6, 7);
        limb(K, [[d[0] * l * 0.7, y + 0.8, d[1] * l * 0.7], [Math.sin(a + 0.4) * l, y + 1.4, Math.cos(a + 0.4) * l], [Math.sin(a + 0.6) * l * 1.2, y + 2.6, Math.cos(a + 0.6) * l * 1.2]], 0.28, 0.07, 0x96847e, 5, 4);
      }
      // veins of resin
      K.mat(0xc87a20, 'plain', CFX.lamp);
      for (const i of [o0 - 2, o1 + 2, 2]) K.tube([3, 4, 5].map((j) => P(j, i, 1.01)), (t) => 0.06 - t * 0.05, 3);
    }, ty);
    W.circ(tx - fx * 0.2, tz - fz * 0.2, 1.35, 8); W.take(tx, tz, 3.5);

    // ring of stone trees around the clearing
    const R = W.R;
    for (let i = 0; i < 30; i++) {
      const a = (i / 30) * TAU + R() * 0.2, d = 8.6 + R() * 9, x = gx + Math.cos(a) * d, z = gz + Math.sin(a) * d, h = 3.5 + R() * 5, r = 0.35 + R() * 0.35, flat = R() < 0.3;
      if (W.edge(x, z) < 0.8 || !W.free(x, z, 1.2) || W.coast(x, z) > -3 || W.land.lava(x, z) < 3) continue;
      stoneTree(K, x, W.gy(x, z), z, flat ? 0.8 + h * 0.2 : h, flat ? r * 1.4 : r, { flat });
      W.take(x, z, 1.5); W.circ(x, z, r);
    }
    // a few stumps inside the clearing's rim
    for (const [a, d] of [[0.2, 6.8], [2.2, 6.6], [3.0, 7.0], [5.6, 6.5], [4.3, 7.2]]) {
      const x = gx + Math.cos(a) * d, z = gz + Math.sin(a) * d;
      if (!W.free(x, z, 0.8) || !W.clearOf(x, z, 0.5) || W.road(x, z) < 1.5) continue;
      stoneTree(K, x, W.gy(x, z), z, 0.7 + R() * 0.8, 0.6, { flat: true }); W.circ(x, z, 0.7); W.take(x, z, 1.2);
    }
    for (const [x, z, a, l] of [[gx - 11, gz + 6, 1.2, 6], [gx + 11, gz - 3, 1.9, 5], [gx - 3, gz - 12, 0.2, 7], [gx + 9, gz + 12, 1.3, 5], [gx - 9, gz + 14, 1.0, 4]]) {
      if (W.edge(x, z) < 2 || W.land.lava(x, z) < 4) continue;
      stoneLog(K, x, W.gy(x, z), z, a, l, 0.6); W.take(x, z, l / 2);
    }
    for (let i = 0; i < count(30, 12); i++) {
      const a = K.R() * TAU, d = 3 + K.R() * 14, x = gx + Math.cos(a) * d, z = gz + Math.sin(a) * d;
      if (W.coast(x, z) > -2) continue;
      const r = K.rnd(0.1, 0.28); boulder(K, x, W.gy(x, z), z, r, r * 0.6, r, mix(K.pick(RINGS), 0x6a6060, 0.7), { n: 5 });
    }
  });
  // the Old Amber
  const g = new THREE.Group();
  g.position.set(tx + fx * 1.05, ty + 1.65, tz + fz * 1.05); g.rotation.y = ry;
  const gemM = W.model((K) => {
    // a rounded teardrop of resin, brightest at its heart
    const nu = 14, nv = 10;
    K.mat(0xffffff, 'plain', CFX.pulse);
    K.grid(nu, nv, (u, v) => {
      const a = u * TAU, e = (v - 0.5) * Math.PI, q = Math.cos(e) * (1 - 0.22 * Math.sin(e)) * (1 + 0.05 * Math.sin(a * 3 + v * 5));
      return [Math.cos(a) * q * 0.46, Math.sin(e) * 0.6, Math.sin(a) * q * 0.34];
    }, { flip: true, col: (u, v) => mix(0xa84808, 0xe08a18, 0.5 + 0.5 * Math.sin(v * 9 + u * TAU * 2) * 0.6) });
    // the shape of something ancient inside
    K.mat(0x6a2c0c, 'plain', CFX.lamp);
    const zf = (x, y) => 0.34 * Math.sqrt(Math.max(0.05, 1 - (x / 0.47) ** 2 - (y / 0.6) ** 2)) * (1 - 0.22 * (y / 0.6)) + 0.025;
    const sil = (pts) => K.face(pts.map(([x, y]) => [x, y, zf(x, y)]), [0, 0, 1]);
    sil([[0, 0.14], [0.04, 0.02], [0.02, -0.16], [-0.02, -0.16], [-0.04, 0.02]]);
    for (const s of [-1, 1]) { sil([[0, 0.08], [s * 0.12, 0.17], [s * 0.22, 0.2], [s * 0.17, 0.06], [s * 0.1, 0.0], [0, -0.03]]); }
    K.mat(0xfff0c0, 'plain', CFX.lamp); sil([[-0.24, 0.22], [-0.17, 0.33], [-0.12, 0.34], [-0.2, 0.2]]);
    for (const [x, y, s, a] of [[0.42, -0.75, 0.6, -0.4], [-0.42, -0.78, 0.5, 0.5]]) { K.push(x, y, -0.1, 0, 0, a); K.mat(0xc86810, 'plain', CFX.pulse); K.lathe(0, 0, 0, [[0.2 * s, 0], [0.22 * s, 0.5 * s], [0, 0.9 * s]], 5, { crease: 0.99 }); K.pop(); }
  }, 0, 0, 0);
  gemM.castShadow = false;
  g.add(gemM);
  const fx2 = makeFx(8), gp = g.position; fx2.glow(gp.x + fx * 0.4, gp.y, gp.z + fz * 0.4, 2.4, [0.5, 0.22, 0.03], 140); fx2.embers(gp.x + fx * 0.6, gp.y - 0.8, gp.z + fz * 0.6, { n: 14, spread: 1.2, rise: 2.5, size: 0.05, c: [3, 1.8, 0.5], speed: 0.2 });
  const halo = fx2.build();
  W.group.add(g, halo);
  let fade = 0;
  state.push({
    key: 'cin_amber', at: g.position.clone(), col: 0xffb040,
    set(v, animate) { fade = v && animate ? 1 : 0; g.visible = !v || fade > 0; halo.visible = !v; gemM.scale.setScalar(1); gemM.position.set(0, 0, 0); },
    update(dt, t) {
      if (!g.visible) return;
      gemM.position.y = Math.sin(t * 1.5) * 0.04;
      if (fade > 0) { fade = Math.max(0, fade - dt * 1.6); gemM.scale.setScalar(Math.max(0.01, fade)); gemM.position.set(0, (1 - fade) * 0.8, (1 - fade) * 0.8); if (!fade) g.visible = false; }
    },
  });
}

// ---------------- sulfur vents ----------------
function fumarole(W, K, x, z, s = 1, big = false) {
  const y = W.gy(x, z);
  K.mat(0x6a5a50, 'stone');
  const prof = [[1.9, -0.6], [1.5, 0.15], [1.1, 0.55], [0.8, 1.0], [0.6, 1.5], [0.5, 1.9], [0.36, 1.9], [0.3, 1.4]];
  const cols = [0x544c4c, 0x5e5450, 0x6e5e50, 0x9a7c48, 0xc4a448, 0xdcc45a, 0x8a6a30, 0x3a2a20];
  K.grid(12, prof.length - 1, (u, v) => {
    const j = Math.round(v * (prof.length - 1)), a = u * TAU, [r, h] = prof[j], w = 1 + 0.14 * Math.sin(a * 3 + x) + 0.08 * Math.sin(a * 5 + j);
    return [x + Math.cos(a) * r * s * w, y + h * s + (j > 3 && j < 7 ? Math.sin(a * 4 + z) * 0.08 * s : 0), z + Math.sin(a) * r * s * w, j > 6 ? 0.5 : 0.8 + j * 0.05];
  }, { flip: true, col: (u, v, i, j) => cols[j], su: 6, sv: 3 });
  K.mat(0xff7a20, 'plain', CFX.pulse); K.lathe(x, y + 1.5 * s, z, [[0.36 * s, 0], [0, 0]], 8);
  for (let i = 0; i < 5; i++) { const a = i * 1.3 + z; boulder(K, x + Math.cos(a) * 1.5 * s, y, z + Math.sin(a) * 1.5 * s, 0.5 * s, 0.4 * s, 0.45 * s, 0x5e5450, { n: 5, top: i % 2 ? 0xb8a050 : 0x7a6c64 }); }
  for (let i = 0; i < 6; i++) {
    const a = i * 1.1 + x; K.push(x + Math.cos(a) * 0.85 * s, y + 0.85 * s, z + Math.sin(a) * 0.9 * s, -a, 0, -0.6);
    K.mat(i % 2 ? 0xf0d850 : 0xe8b830, 'plain', FX.gloss); K.lathe(0, 0, 0, [[0.12 * s, 0], [0.1 * s, 0.35 * s], [0, 0.55 * s]], 5, { crease: 0.99 }); K.pop();
  }
  W.fx.smoke(x, y + 1.8 * s, z, { n: big ? 14 : 10, rise: big ? 13 : 8, drift: big ? 8 : 5, r0: 0.5 * s, r1: 2.5 * s, spread: 0.3, speed: 0.14, alpha: 0.8, col: 0xd8ccb0, hard: 0.75, steam: 1, far: 260 });
  W.take(x, z, 1.8 * s); W.circ(x, z, 1.4 * s);
}
function vents(W) {
  const [vx, vz] = TOWN.vent;
  W.chunk((K) => {
    const spots = [[-3, -10.5, 1.5, true], [4, -10, 1.1], [9.5, -5, 1.2], [10.5, 3, 1.0], [5, 9.5, 1.3], [-3, 10, 1.0], [-9, -7.5, 1.1], [-11, 6.5, 0.9], [-17, -6.5, 0.8]];
    for (const [dx, dz, s, big] of spots) fumarole(W, K, vx + dx, vz + dz, s, big);
    // bubbling mud and acid pools
    for (const [dx, dz, r, deep, sh] of [[-5.5, -5.5, 1.7, 0x8aa020, 0xe0e060], [0.5, -6.8, 1.4, 0x7a5a48, 0xa88a70], [-8.5, 4.6, 1.3, 0x7a5a48, 0xa88a70]]) {
      const x = vx + dx, z = vz + dz;
      if (!W.clearOf(x, z, r * 0.5) || W.inGrass(x, z, r)) continue;
      const y = basin(W, K, x, z, r, r * 0.85, 0.15, dx, { deep, shallow: sh, s: 0.3, col: 0x6e6458, low: () => true });
      K.mat(sh, 'plain', FX.gloss); for (let i = 0; i < 4; i++) K.ball(x + K.rnd(-0.6, 0.6) * r, y, z + K.rnd(-0.5, 0.5) * r, 0.15 + K.R() * 0.12, 0.12, 0.15 + K.R() * 0.1, 6, 3);
      W.circ(x, z, r); W.take(x, z, r + 0.5);
      W.fx.smoke(x, y, z, { ...STEAM, n: 6, col: 0xe8dcb0, r1: 1.5 });
    }
    // sulfur crystal clusters and rocks
    const R = W.R;
    for (let i = 0; i < 40; i++) {
      const a = R() * TAU, d = 6 + R() * 10, x = vx + Math.cos(a) * d * 1.1, z = vz + Math.sin(a) * d, s = 0.5 + R() * 1.2, kind = R();
      if (W.coast(x, z) > -1.5 || !W.free(x, z, s) || !W.clearOf(x, z, s) || W.road(x, z) < s + 0.5 || W.inGrass(x, z, 0.5)) continue;
      if (W.edge(x, z) < 0 && s > 0.8) continue;
      const y = W.gy(x, z);
      if (kind < 0.55) {
        for (let k = 0; k < 5; k++) { K.push(x + K.rnd(-0.3, 0.3) * s, y - 0.1, z + K.rnd(-0.3, 0.3) * s, K.R() * 6, 0, K.rnd(0, 0.7)); K.mat(K.pick([0xe8c840, 0xd8a830, 0xf0dc70]), 'plain', FX.gloss); const l = s * K.rnd(0.5, 1.1); K.lathe(0, 0, 0, [[0.16 * s, 0, 0.7], [0.14 * s, l * 0.7], [0, l]], 5, { crease: 0.99 }); K.pop(); }
      } else boulder(K, x, y, z, s, s * 0.8, s * 0.9, 0x5a5050, { top: 0xb8a050 });
      if (s > 0.9) W.circ(x, z, s * 0.8);
      W.take(x, z, s);
    }
    // warning posts where the spur leaves the road
    const t = trail(W, 'cin_vents');
    if (t) for (const o of [-4.2, 4.2]) {
      const p = along(t.pts, 0.3, o);
      const f = W.at(p.x, p.z, 0, () => torch(K, 2.2)); W.fx.fire(f.x, f.y, f.z, 0.6); W.take(p.x, p.z, 1);
    }
    W.fx.embers(vx, W.gy(vx, vz), vz, { n: 20, spread: 8, rise: 4, size: 0.05, speed: 0.15, c: [2.5, 1.6, 0.4] });
  });
}

// ---------------- Ember Point ----------------
function starfish(K, x, y, z, r, col) {
  K.mat(col, 'plain');
  const a0 = K.R() * 6, ctr = K.v(x, y + r * 0.25, z, 0, 1, 0, 0, 0, 1.15), ids = [];
  for (let i = 0; i < 10; i++) { const a = a0 + (i / 10) * TAU, q = i % 2 ? r * 0.35 : r; ids.push(K.v(x + Math.cos(a) * q, y + 0.02, z + Math.sin(a) * q, Math.cos(a) * 0.5, 1, Math.sin(a) * 0.5)); }
  for (let i = 0; i < 10; i++) K.otri(ctr, ids[i], ids[(i + 1) % 10]);
}
function point(W) {
  const t = trail(W, 'cin_point'), [px, pz] = t ? t.pts[t.pts.length - 1] : [60, 48];
  W.chunk((K) => {
    const pools = [[-3.5, 4.2, 1.8, 1.3], [1.5, 6.2, 2.2, 1.4], [7.0, -1.0, 1.6, 2.0], [4.5, -5.5, 1.7, 1.3], [-1.5, 9, 1.5, 1.0], [7.5, 4.5, 1.3, 1.1], [0.5, -4.6, 1.1, 0.9]];
    pools.forEach(([dx, dz, rx, rz], i) => {
      const x = px + dx, z = pz + dz;
      if (!W.clearOf(x, z, Math.max(rx, rz) * 0.3)) return;
      const y = basin(W, K, x, z, rx, rz, 0.12, i * 2.1, { deep: 0x1888a8, shallow: 0x60d8c8, s: 0.32, col: 0x4a4650, amp: 0.18 });
      for (let k = 0; k < 3; k++) starfish(K, x + K.rnd(-0.6, 0.6) * rx, y + 0.01, z + K.rnd(-0.5, 0.5) * rz, K.rnd(0.18, 0.28), K.pick([0xff6a3a, 0xffa030, 0xc050a0]));
      for (let k = 0; k < 4; k++) { K.mat(K.pick([0xff70a0, 0x9060e0, 0x50c080]), 'plain', FX.gloss); K.ball(x + K.rnd(-0.7, 0.7) * rx, y, z + K.rnd(-0.6, 0.6) * rz, 0.14, 0.1, 0.14, 6, 3); }
      W.take(x, z, Math.max(rx, rz) + 0.3);
      if (i % 2 === 0) W.fx.smoke(x, y, z, { ...STEAM, n: 5, rise: 2.5, r1: 1.3, alpha: 0.22, hard: 0.1 });
    });
    // sea stacks and column clusters offshore
    for (const [dx, dz, r, h] of [[16, 6, 3, 6], [12, 14, 2.5, 4], [4, 16, 2.2, 3], [18, -6, 2.4, 4.5], [-8, 14, 2, 2.5]]) {
      const x = px + dx, z = pz + dz;
      columns(K, x, -0.9, z, r, h, { r: 0.55, col: 0x4a444c, sink: 4 });
      W.foam?.ellipse(x, z, r + 0.3, r + 0.3, 2.2);
    }
    // a natural arch out in the surf
    const ax = px + 26, az = pz + 16;
    K.push(ax, -1, az, 0.8);
    K.mat(0x4e4850, 'stone');
    K.grid(10, 24, (u, v) => {
      const a = v * Math.PI, b = u * TAU, th = 3.0 - Math.sin(a) * 1.3 + 0.4 * Math.sin(v * 23) + 0.25 * Math.sin(b * 3 + v * 17);
      const R0 = 7 + Math.cos(b) * th;
      return [Math.cos(a) * R0, Math.sin(a) * (R0 + 2.5) - 2.5, Math.sin(b) * th * 1.1, 0.7 + 0.4 * Math.sin(a)];
    }, { su: 12, sv: 30, flip: true });
    for (const s of [-1, 1]) { boulder(K, s * 8.5, 0, 1.5, 3, 3.5, 2.6, 0x4a444c); spire(K, s * 9.5, -1, -1.5, 1.8, 7, 0x463f48); }
    K.pop();
    for (const s of [-1, 1]) W.foam?.ellipse(ax + Math.cos(0.8) * 7 * s, az - Math.sin(0.8) * 7 * s, 3, 3, 3);
    // driftwood, shells, warm stones
    const R = W.R;
    for (let i = 0; i < 3; i++) {
      const [dx, dz, a] = [[-7, 6.5, 0.4], [8, -5, 1.8], [-6, -3, 2.4]][i], x = px + dx, z = pz + dz;
      if (!W.free(x, z, 1)) continue;
      W.at(x, z, a, () => { K.mat(0xc8b8a8, 'wood'); K.tube(curve([[-1.6, 0.1, 0], [-0.5, 0.25, 0.2], [0.6, 0.2, -0.1], [1.6, 0.15, 0.1]], 6), (u) => 0.22 - u * 0.12, 6, { cap: true }); K.rod([0.3, 0.2, 0], [1.0, 0.7, 0.6], 0.08, 0.03, 4); });
      W.take(x, z, 1.5);
    }
    for (let i = 0; i < 36; i++) {
      const a = R() * TAU, d = 3 + R() * 11, x = px + Math.cos(a) * d, z = pz + Math.sin(a) * d, s = 0.2 + R() * 0.9, k = R();
      if (!W.free(x, z, s) || !W.clearOf(x, z, s * 0.5) || W.road(x, z) < 0.5) continue;
      const y = W.gy(x, z); if (y < -1.2) continue;
      if (k < 0.3) { starfish(K, x, y + 0.02, z, 0.25, K.pick([0xff7a4a, 0xffb040])); continue; }
      if (k < 0.45) { K.mat(0xfff0e0, 'plain', FX.gloss); K.ball(x, y + 0.05, z, 0.15, 0.08, 0.12, 6, 3); continue; }
      const inside = W.edge(x, z) < 0.5, r = inside ? Math.min(s, 0.35) : s;
      boulder(K, x, y, z, r, r * 0.7, r, 0x3e3a42, { n: 6 });
      if (k > 0.85) { K.mat(0xff5a1a, 'plain', CFX.pulse); K.ball(x, y + r * 0.62, z, r * 0.3, r * 0.12, r * 0.3, 5, 3); }
    }
    W.fx.embers(px, W.gy(px, pz), pz, { n: 16, spread: 7, rise: 3, size: 0.04, speed: 0.15 });
  });
}

// ---------------- Ash Walk ----------------
function ashWalk(W) {
  const t = trail(W, 'cin_ashwalk'); if (!t) return;
  W.chunk((K) => {
    const R = W.R;
    for (let i = 0; i < 22; i++) {
      const u = 0.08 + (i / 22) * 0.86, side = i % 2 ? 1 : -1, off = side * (5 + R() * 6), p = along(t.pts, u, off), h = 3 + R() * 4, k = R();
      if (W.edge(p.x, p.z) < 1 || W.coast(p.x, p.z) > -2.5 || !W.free(p.x, p.z, 1.5) || W.inB(p.x, p.z, 3)) continue;
      const y = W.gy(p.x, p.z);
      if (k < 0.5) deadTree(K, p.x, y, p.z, h, 0x4a4040, 1.3);
      else if (k < 0.75) { K.mat(0x3e3636, 'wood'); K.lathe(p.x, y - 0.4, p.z, [[0.8, 0, 0.7], [0.5, 0.7], [0.42, 1.0 + h * 0.15], [0.3, 1.0 + h * 0.15]], 7); for (let q = 0; q < 4; q++) K.rod([p.x + Math.cos(q * 1.6) * 0.35, y + 0.5 + h * 0.15, p.z + Math.sin(q * 1.6) * 0.35], [p.x + Math.cos(q * 1.6) * 0.3, y + 0.9 + h * 0.15 + (q % 2) * 0.4, p.z + Math.sin(q * 1.6) * 0.3], 0.12, 0.02, 4); K.mat(0xc84a1a, 'plain', CFX.pulse); K.cyl(p.x, y + 0.55 + h * 0.15, p.z, 0.3, 0.25, 0.06, 7, { b: 0 }); W.fx.embers(p.x, y + 1.5, p.z, { n: 5, spread: 0.3, rise: 3 }); }
      else boulder(K, p.x, y, p.z, 1.4, 1.2 + h * 0.2, 1.2, 0x4a444a, { top: 0x8a8084 });
      W.take(p.x, p.z, 1.5);
    }
    // cairns with embers marking the way
    for (let i = 0; i < 7; i++) {
      const p = along(t.pts, 0.12 + i * 0.13, (i % 2 ? 1 : -1) * 4.3);
      if (W.edge(p.x, p.z) < 0.3 || !W.clearOf(p.x, p.z, 0.5)) continue;
      W.at(p.x, p.z, i, () => {
        let y = 0;
        for (let k = 0; k < 4; k++) { const r = 0.55 - k * 0.1; boulder(K, 0, y, 0, r, 0.3, r, COL.basalts[k], { n: 6 }); y += 0.28; }
        K.mat(0xff6a20, 'plain', CFX.pulse); K.ball(0, y + 0.1, 0, 0.16, 0.2, 0.16, 6, 4);
      });
      W.fx.glow(p.x, W.gy(p.x, p.z) + 1.3, p.z, 1.4, [0.45, 0.14, 0.03], 80);
      W.take(p.x, p.z, 1);
    }
    // charred logs and cinder heaps
    for (let i = 0; i < 6; i++) {
      const p = along(t.pts, 0.15 + i * 0.14, (i % 2 ? -1 : 1) * 6.5);
      if (W.edge(p.x, p.z) < 1.5 || W.coast(p.x, p.z) > -2 || W.inB(p.x, p.z, 2)) continue;
      W.at(p.x, p.z, p.fwd + 0.4, () => {
        K.mat(0x3a3232, 'wood'); K.rod([0, 0.25, -1.8], [0.2, 0.3, 1.8], 0.35, 0.28, 7, { bottom: true });
        K.mat(0xff5a1a, 'plain', CFX.pulse); K.rod([0.05, 0.58, -0.8], [0.12, 0.6, 0.6], 0.05, 0.03, 4);
      });
      if (i % 2) W.fx.smoke(p.x, W.gy(p.x, p.z) + 0.5, p.z, { n: 6, rise: 5, drift: 3, r0: 0.4, r1: 1.6, alpha: 0.35, col: 0x8a8488 });
    }
    for (let i = 0; i < count(45, 20); i++) {
      const p = along(t.pts, K.R(), (K.R() < 0.5 ? -1 : 1) * K.rnd(1.8, 9)), r = K.rnd(0.08, 0.25);
      if (W.coast(p.x, p.z) > -2) continue;
      if (i % 6 === 0 && W.edge(p.x, p.z) > 0) grassTuft(W.V, p.x, W.gy(p.x, p.z), p.z, 0.8, 0xa89060);
      else boulder(K, p.x, W.gy(p.x, p.z), p.z, r, r * 0.7, r, i % 3 ? 0x3a3438 : 0x7a4a3a, { n: 5 });
    }
    for (let i = 0; i < 6; i++) { const p = along(t.pts, 0.1 + i * 0.16, 0); W.fx.embers(p.x, W.gy(p.x, p.z), p.z, { n: 10, spread: 5, rise: 4, size: 0.045, speed: 0.12 }); }
    for (let i = 0; i < 8; i++) { const p = along(t.pts, 0.1 + i * 0.1, (i % 2 ? 1 : -1) * 4.6); if (W.edge(p.x, p.z) > 0.5 && W.clearOf(p.x, p.z, 0.5)) bramble(K, p.x, W.gy(p.x, p.z), p.z, 0.7, 0x5a4c48); }
  });
}

// ---------------- gym lock ----------------
function lock(W, state) {
  const m = W.marks.lock; if (!m) return;
  const o = W.model(gymLock, m.p.x, m.p.y, m.p.z, m.ry);
  let drop = 0;
  state.push({
    key: 'secretkey', read: () => held('secretkey'), at: new THREE.Vector3(m.p.x + Math.sin(m.ry) * 0.5, m.p.y + 1.6, m.p.z + Math.cos(m.ry) * 0.5), col: 0xffc040,
    set(v, animate) { drop = v && animate ? 1 : 0; o.visible = !v || drop > 0; o.position.y = m.p.y; o.scale.setScalar(1); },
    update(dt) { if (drop > 0) { drop = Math.max(0, drop - dt * 1.4); const k = 1 - drop; o.position.y = m.p.y - k * k * 1.5; o.scale.set(1, Math.max(0.01, drop), 1); if (!drop) o.visible = false; } },
  });
}

export function buildSites(W) {
  const state = [];
  springs(W); camp(W); stakes(W, state); grove(W, state); vents(W); point(W); ashWalk(W); lock(W, state);
  const read = (s) => (s.read ? s.read() : has(s.key));
  const sync = (animate) => {
    for (const s of state) {
      const v = read(s);
      if (v === s.v) continue;
      const anim = animate && s.v !== undefined && v;
      s.v = v; s.set(v, anim);
      if (anim) W.burst.play(s.at, s.col);
    }
  };
  sync(false);
  W.anim((dt, t) => { sync(true); for (const s of state) s.update(dt, t); });
  W.sync = () => sync(false);
  /** Plays the flourish for an event even when its flag was set earlier or is still to come. */
  W.flourish = (key) => {
    const s = state.find((q) => q.key === key); if (!s) return;
    if (read(s) && !s.v) sync(true); else W.burst.play(s.at, s.col);
  };
}
