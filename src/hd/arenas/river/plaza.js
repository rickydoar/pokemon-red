import * as THREE from 'three';
import { Kit } from '../../town/kit.js';
import { bush } from '../../town/parts.js';
import { lerp } from '../../../core.js';
import { QUALITY } from '../../shared.js';
import { PLAZA_R, WATER_Y, YAW, wx, wz, waterUV, heightUV, ROAD, PAGODA, PAVILION } from './layout.js';
import { M, C, solid } from './mats.js';
import { gold, lacquer, stone, finial, spire, gem, paperLantern, hipRoof, stoneLantern, hanger, bannerPole, BANNERS, curve, chamferRect } from './parts.js';

// Angles around the plaza in the view frame: 0 points at the bridge, positive turns right.
const polar = (deg, r) => { const t = (deg * Math.PI) / 180; return [Math.sin(t) * r, Math.cos(t) * r]; };
// Kit frame inside the view-frame root: local +Z faces the plaza centre.
const faceIn = (deg) => (-deg * Math.PI) / 180;

export const POLES = [
  // deg, r, h
  [-70, 17.2, 7.5], [-96, 17.2, 7], [-138, 17.2, 7.5], [-162, 21, 7],
  [100, 25, 7.5], [148, 25, 7.5], [186, 25, 7],
];
export const GATE = { u: 11.6, v: -42 };
export const BOATS = [[-27, 12, 1.0], [25, 38, -0.4], [-35, -30, 1.3]];
export const LANTERNS = [[-0.5, -24], [9.5, -21], [6.5, -34], [15.5, -32], [7.5, -52], [16.5, -52], [7.5, -62], [16.5, -62], [24, -8], [26, 6]];

function quay(K) {
  const n = 128, R = PLAZA_R;
  // coping and retaining wall
  stone(K, C.stone, 'masonry');
  K.lathe(0, 0, 0, [[R + 0.5, WATER_Y - 2.2, 0.7], [R + 0.35, -0.5, 0.9], [R + 0.3, -0.3]], n);
  stone(K, C.ivory);
  K.lathe(0, 0, 0, [[R + 0.3, -0.32], [R + 0.5, -0.25], [R + 0.5, -0.04], [R + 0.44, 0], [R - 0.05, 0]], n);
  gold(K); K.lathe(0, 0, 0, [[R + 0.4, -0.5], [R + 0.42, -0.34]], n);
  // short bollards on the flanks; the stretch facing the bridge stays open to the river
  const wet = (d) => { const [u, v] = polar(d, R + 3); return waterUV(u, v) < 0; };
  for (let d = -180; d < 180; d += 14) {
    if (!wet(d) || Math.abs(d) < 40 || POLES.some(([pd, pr]) => pr < 18 && Math.abs(pd - d) < 6)) continue;
    const [u, v] = polar(d, R + 0.15);
    K.push(u, 0, -v, faceIn(d));
    stone(K, C.ivory); K.box(0, 0.22, 0, 0.55, 0.5, 0.55, { b: 0.06 });
    finial(K, 0, 0.47, 0, 0.16, 8);
    K.pop();
  }
}

function planters(K) {
  // curved flower troughs on the landward rim, outside the fighting floor
  const cols = [[0xff8fb0, 0xfff4f0, 0xffc0d4], [0xfff4e0, 0xffd04a, 0xffb0c8]];
  [[190, 206], [124, 150]].forEach(([d0, d1], k) => {
    const arc = (r, y) => Array.from({ length: 13 }, (_, i) => { const [u, v] = polar(lerp(d0, d1, i / 12), r); return [u, y, -v]; });
    const r = PLAZA_R + 1.8;
    stone(K, C.stoneDark, 'masonry'); K.sweep(arc(r, 0.05), chamferRect(1.2, 0.8, 0.06));
    stone(K, C.ivory); K.sweep(arc(r, 0.48), chamferRect(1.4, 0.14, 0.04));
    for (let d = d0 + 3; d < d1 - 1; d += 5) {
      const [u, v] = polar(d, r);
      K.push(u, 0, -v, faceIn(d));
      bush(K, 0, 0.78, 0, 0.62, { sx: 1.4, sy: 0.75, n: 3, flowers: cols[k], nf: Math.round(7 * QUALITY.k) + 2, fs: 0.12 });
      K.pop();
    }
  });
}

// Ceremonial gate on the approach road.
function gate(K, H) {
  const [u0, v0] = ROAD[2], [u1, v1] = ROAD[3];
  const ry = Math.atan2(-(u1 - u0), v1 - v0); // local +Z faces back up the road
  K.push(GATE.u, heightUV(GATE.u, GATE.v), -GATE.v, ry);
  const w = 4.2, h = 7;
  for (const s of [-1, 1]) {
    stone(K, C.stoneDark, 'masonry'); K.box(s * w, 0, 0, 1.8, 2.4, 1.8, { b: 0.1 });
    stone(K, C.ivory); K.box(s * w, 1.3, 0, 2.0, 0.3, 2.0, { b: 0.06 });
    lacquer(K); K.cyl(s * w, 1.4, 0, 0.55, 0.45, h - 1.4, 14, { k0: 0.8 });
    gold(K); K.cyl(s * w, 1.45, 0, 0.62, 0.6, 0.4, 14); K.cyl(s * w, h - 2.2, 0, 0.55, 0.55, 0.3, 14, { b: 0 });
    // side wings
    lacquer(K); K.cyl(s * (w + 3.6), -0.5, 0, 0.35, 0.3, 5.2, 10);
    K.box(s * (w + 1.8), 4.4, 0, 4.4, 0.4, 0.4, { b: 0.05 });
    gold(K); K.box(s * (w + 1.9), 4.75, 0, 4.6, 0.25, 0.9, { b: 0.06 });
    H.banner(s * (w + 1.9), 4.15, 0.25, 0, 1.8, 3.2, BANNERS[s > 0 ? 1 : 0], s > 0 ? 2 : 1, 0.3);
  }
  lacquer(K); K.box(0, h - 1.6, 0, w * 2 + 3, 0.6, 0.6, { b: 0.08 });
  lacquer(K, C.redDark); K.box(0, h - 0.2, 0, w * 2 + 2.5, 0.8, 1.0, { b: 0.08 });
  K.mat(C.ink, 'plain'); K.box(0, h - 0.95, 0, 2.6, 1.5, 0.8, { b: 0.06 });
  gold(K); K.box(0, h - 0.95, 0, 2.9, 1.75, 0.7, { b: 0.06 });
  for (const s of [-1, 1]) { K.push(0, h - 0.95, s * 0.4, s > 0 ? 0 : Math.PI); gem(K, 0, 0, 0, 0.6); K.pop(); }
  hipRoof(K, 0, h + 0.3, 0, w + 3.2, 2.4, 2.0, { lift: 0.8, lanterns: true });
  K.pop();
}

// Five-storey pagoda on the hill downstream.
function pagoda(K) {
  K.push(PAGODA.u, PAGODA.y, -PAGODA.v, Math.atan2(-PAGODA.u, PAGODA.v));
  stone(K, C.stone, 'masonry'); K.us *= 0.6; K.box(0, -2, 0, 13, 6, 13, { b: 0.15 });
  stone(K, C.ivory); K.box(0, 1.1, 0, 13.6, 0.4, 13.6, { b: 0.1 });
  let y = 1.3;
  for (let i = 0; i < 5; i++) {
    const w = 4.2 - i * 0.5, h = i ? 2.6 : 3.6;
    K.mat(C.cream, 'plaster'); K.box(0, y + h / 2, 0, w * 2, h, w * 2, { b: 0 });
    for (let f = 0; f < 4; f++) {
      K.push(0, y, 0, (f * Math.PI) / 2);
      lacquer(K);
      for (const o of [-1, -0.36, 0.36, 1]) K.box(o * w, h / 2, w, 0.45, h, 0.45, { b: 0 });
      K.box(0, h - 0.25, w + 0.1, w * 2 + 0.6, 0.5, 0.5, { b: 0 });
      K.mat(0xffc070, 'plain', M.glow); K.box(0, h * 0.5, w + 0.03, w * 0.5, h * 0.5, 0.08, { b: 0 });
      if (i) { gold(K); K.box(0, 0.9, w + 0.9, w * 2 + 1.8, 0.18, 0.18, { b: 0 }); lacquer(K, C.redDark); K.box(0, 0.3, w + 0.5, w * 2 + 1.8, 0.3, 1.2, { b: 0 }); }
      K.pop();
    }
    y += h;
    const last = i === 4;
    hipRoof(K, 0, y, 0, w + 2.8, w + 2.8, last ? 3.2 : 1.5, { ridge: 0, top: last ? 0 : w - 0.6, lift: 1.0, th: 0.25, simple: true, nu: 8 });
    y += 1.1;
  }
  spire(K, 0, y + 1.6, 0, 7);
  K.pop();
}

function pavilion(K) {
  const { u, v } = PAVILION, y = heightUV(u, v);
  K.push(u, y, -v, Math.atan2(-u, v));
  stone(K, C.stone, 'masonry'); K.box(0, -0.8, 0, 8, 2.8, 8, { b: 0.1 });
  stone(K, C.ivory); K.box(0, 0.7, 0, 8.4, 0.3, 8.4, { b: 0.06 });
  for (let i = 0; i < 3; i++) K.box(0, 0.5 - i * 0.3 - 0.5, 4.5 + i * 0.6, 3, 1.2, 0.7, { b: 0.04 });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    lacquer(K); K.cyl(sx * 3, 0.8, sz * 3, 0.3, 0.26, 4.2, 10);
    gold(K); K.cyl(sx * 3, 0.85, sz * 3, 0.38, 0.36, 0.3, 10);
  }
  for (let i = 0; i < 4; i++) {
    K.push(0, 0, 0, (i * Math.PI) / 2);
    lacquer(K, C.redDark); K.box(0, 4.7, 3, 7, 0.45, 0.4, { b: 0.05 });
    if (i) { lacquer(K); K.box(0, 1.8, 3, 6, 0.18, 0.2, { b: 0.04 }); for (let k = -2; k <= 2; k++) K.box(k * 1.1, 1.3, 3, 0.12, 1, 0.12, { b: 0 }); }
    K.pop();
  }
  hipRoof(K, 0, 5.0, 0, 5.2, 5.2, 2.0, { top: 1.8, ridge: 0, lift: 0.9, lanterns: true });
  lacquer(K); K.box(0, 7.4, 0, 3.4, 1.6, 3.4, { b: 0.05 });
  gold(K); for (let i = 0; i < 4; i++) { K.push(0, 7.6, 0, (i * Math.PI) / 2); K.torus(0, 0, 1.72, 0.5, 0.08, 16, 5); K.pop(); }
  hipRoof(K, 0, 8.1, 0, 3.6, 3.6, 2.6, { ridge: 0, lift: 0.8 });
  spire(K, 0, 10.4, 0, 2.6);
  paperLantern(K, 0, 3.8, 0, 1.8);
  K.pop();
}

export function buildPlaza(cloth) {
  const group = new THREE.Group(); group.name = 'river-grounds';
  const part = (seed, fn) => {
    const K = new Kit(seed); K.push(0, 0, 0, YAW); fn(K, hanger(K, cloth)); K.pop();
    group.add(solid(K));
  };
  part(31, (K) => { quay(K); planters(K); });
  part(32, (K, H) => {
    POLES.forEach(([d, r, h], i) => {
      const [u, v] = polar(d, r), g = heightUV(u, v);
      K.push(u, r < 18 ? 0 : g, -v, faceIn(d));
      if (r < 18) { stone(K, C.stone, 'masonry'); K.cyl(0, -3, 0, 1.3, 1.1, 3.0, 14, { k0: 0.7 }); stone(K, C.ivory); K.cyl(0, -0.3, 0, 1.25, 1.25, 0.32, 14, { b: 0.05 }); }
      bannerPole(K, H, h, BANNERS[i % 5], i % 3, { w: 1.6, len: 3.6, side: d < 0 ? -1 : 1 });
      K.pop();
    });
    // lanterns lining the approach
    for (const [u, v] of LANTERNS) {
      K.push(u, heightUV(u, v), -v, 0.3); stoneLantern(K, 1.25); K.pop();
    }
  });
  part(33, gate);
  part(34, pavilion);
  part(35, pagoda);
  return group;
}

/** Small festival boats rocking on the river. */
export function buildBoats() {
  const group = new THREE.Group(), boats = [];
  BOATS.forEach(([u, v, r], i) => {
    const K = new Kit(50 + i);
    const L = 3.4, W = 1.1;
    const hull = (t, s, k = 1) => { // t 0..1 along, s -1..1 across, k > 1 swells the hull for trim
      const q = t * 2 - 1, w = W * Math.pow(Math.max(0, 1 - q * q), 0.6) + 0.02;
      const sheer = 0.55 + 0.6 * q * q * q * q;
      return [q * L, lerp(-0.35, sheer, Math.pow(Math.abs(s), 1.6)), s * w * k];
    };
    const paint = [C.red, C.roof, 0x2a8a6a][i % 3];
    K.mat(0x9a6040, 'planks');
    K.grid(16, 8, (a, b) => hull(a, b * 2 - 1), { two: true, su: 6, sv: 3 });
    K.mat(C.deck, 'planks'); K.grid(12, 1, (a, b) => { const p = hull(0.08 + a * 0.84, (b * 2 - 1) * 0.8); return [p[0], 0.2, p[2]]; }, { n: () => [0, 1, 0], su: 5 });
    for (const s of [-1, 1]) {
      lacquer(K, paint); K.grid(16, 1, (a, b) => hull(a, s * (0.82 + b * 0.18), 1.04), { two: true });
      gold(K); K.tube(Array.from({ length: 17 }, (_, k) => hull(k / 16, s)), 0.08, 5);
    }
    // curled prow
    gold(K); K.tube(curve([[L - 0.3, 0.9, 0], [L + 0.3, 1.4, 0], [L + 0.4, 1.9, 0], [L + 0.05, 2.0, 0]], 8), (t) => 0.16 - t * 0.1, 6);
    K.mat(C.wood, 'wood'); for (const x of [-1.8, 1.7]) K.box(x, 0.45, 0, 0.4, 0.08, 1.5, { b: 0.02 });
    // open canopy on slim posts
    lacquer(K, paint); for (const x of [-1.1, 1.1]) for (const z of [-0.7, 0.7]) K.cyl(x, 0.2, z, 0.05, 0.05, 1.75, 6);
    const roof = (a, b) => { const q = b * 2 - 1; return [lerp(-1.5, 1.5, a), 1.9 + 0.45 * (1 - q * q) + 0.12 * Math.abs(a * 2 - 1) ** 3, q * 1.05]; };
    K.mat(i === 1 ? 0xe8d8b0 : 0xd9b070, 'thatch'); K.grid(6, 8, roof, { two: true, su: 3, sv: 2 });
    lacquer(K, paint); for (const b of [0, 1]) K.tube(Array.from({ length: 7 }, (_, k) => roof(k / 6, b)), 0.07, 5);
    for (const x of [-1.3, 0, 1.3]) paperLantern(K, x, 1.6, 1.0, 0.6, x ? 0xff9a50 : C.glow);
    K.mat(paint, 'cloth'); K.box(0, 0.3, 0, 2.0, 0.14, 1.2, { b: 0.05 });
    const m = solid(K); m.matrixAutoUpdate = true; m.position.set(wx(u, v), WATER_Y, wz(u, v)); m.rotation.y = YAW + r;
    group.add(m); boats.push(m);
  });
  return { object: group, update(dt, t) { boats.forEach((b, i) => { b.position.y = WATER_Y + Math.sin(t * 1.3 + i * 2) * 0.05; b.rotation.x = Math.sin(t * 1.1 + i) * 0.025; b.rotation.z = Math.sin(t * 0.9 + i * 3) * 0.015; }); } };
}
