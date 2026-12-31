import * as THREE from 'three';
import { shader } from '../../../../../hd/shared.js';
import { AT } from '../../layout/gym.js';
import { C, S, ADD, STATE_GLSL, seg, count, curve, arc, rim, inward, glc, PI, TAU } from './core.js';
import { underside, column, brazier, monolith, rail, banner } from './props.js';
import { flame } from './isles.js';

// Sabrina's sanctum: a stepped dais, a throne under the golden rings of the Marsh Badge,
// and a great orrery turning above it.

const DAIS = { z: -10.6, r: 5.2, top: 1.7 };
const CORE = [0, 9.2, 0], ORRERY = { z: -18.5, s: 1.25 };

/** Colliders, independent of detail level. */
export function sanctumColliders(A, o) {
  A.circ(o.x, o.z + DAIS.z, DAIS.r + 0.1);
  // the terrace wings and everything behind them
  A.circ(o.x, o.z - 15.6, 8.7);
  A.rect(o.x, o.z - 14, 12, 4);
  for (const s of [-1, 1]) A.circ(o.x + s * 5.6, o.z - 7.9, 0.8);
}

export function sanctum(B, o) {
  const { K, M, G } = B, { x: X, z: Z } = o;
  const sz = AT.sabrina[1] - Z;
  K.push(X, 0, Z); M.push(X, 0, Z);
  const halo = (x, y, z, r, col, k, opt) => G.halo(X + x, y, Z + z, r, col, k, { sanct: true, ...opt });
  const n = seg(64, 32);

  // ---- apse: extra ground behind the dais
  K.marble(C.indigo); K.lathe(0, -1.6, -15, [[9.4, 0, 0.7], [9.8, 0.4], [9.8, 1.45], [9.7, 1.54], [0, 1.54]], n);
  K.gold(); K.ring(0, -0.1, -15, 9.82, 0.12, n, 6);
  underside(K, 0, -1.6, -15, 9.4, 14, C.rock);

  // ---- terrace wings: broad steps filling the apse behind the dais
  const wing = (zc, r, y0, y1, col, glow) => {
    K.marble(col); K.lathe(0, y0, zc, [[r, 0, 0.75], [r, y1 - y0 - 0.05], [r - 0.05, y1 - y0], [0, y1 - y0]], n);
    K.gold(); K.ring(0, y1 - 0.04, zc, r, 0.05, n, 5);
    K.rune(glow, 1.6); K.lathe(0, y0 + 0.16, zc, [[r + 0.012, 0], [r + 0.012, 0.08]], n);
  };
  wing(-15.6, 8.6, 0, 0.5, 0xc8b8f0, C.cyan); wing(-16.2, 8.2, 0.5, 1.0, 0xb4a4e4, C.magenta);
  K.m(0x4a3c90, S.marble); K.lathe(0, 1.0, -16.2, [[7.8, 0.01], [0, 0.01]], n);

  // ---- dais
  const dz = DAIS.z;
  const tiers = [[DAIS.r, 0, 0.36], [DAIS.r - 0.6, 0.36, 0.72], [DAIS.r - 1.2, 0.72, 1.08], [DAIS.r - 1.8, 1.08, DAIS.top]];
  tiers.forEach(([r, y0, y1], i) => {
    K.marble(i % 2 ? 0xc8b8f0 : C.pearl); K.lathe(0, y0, dz, [[r, 0, 0.75], [r, y1 - y0 - 0.05], [r - 0.05, y1 - y0], [i === 3 ? 0 : r - 0.7, y1 - y0]], n);
    K.gold(); K.ring(0, y1 - 0.04, dz, r, 0.06, n, 5);
    K.rune(i % 2 ? C.cyan : C.magenta, 1.7); K.lathe(0, y0 + (y1 - y0) * 0.35, dz, [[r + 0.012, 0], [r + 0.012, 0.08]], n);
  });
  const top = DAIS.top, tr = DAIS.r - 1.8;
  K.m(C.ink, S.marble); K.lathe(0, top, dz, [[tr - 0.25, 0.01], [0, 0.01]], n);
  K.gold(); K.ring(0, top + 0.01, dz, tr - 0.5, 0.05, n, 4); K.ring(0, top + 0.01, dz, tr - 1.2, 0.04, n, 4);
  for (let i = 0; i < 20; i++) { const a = (i / 20) * TAU; K.push(Math.cos(a) * (tr - 0.85), top + 0.02, dz + Math.sin(a) * (tr - 0.85), -a); K.glow(i % 2 ? C.magenta : C.goldL, 1.6); K.box(0, 0, 0, 0.4, 0.03, 0.08, { b: 0 }); K.pop(); }
  // carpet up the steps
  tiers.slice(0, 3).forEach(([r, , y1]) => { K.cloth(0x9a2c88); K.box(0, y1 + 0.015, dz + r - 0.33, 2.2, 0.03, 0.68, { b: 0 }); K.box(0, y1 - 0.17, dz + r + 0.01, 2.2, 0.36, 0.03, { b: 0 }); });
  K.cloth(0x9a2c88); K.box(0, top + 0.02, dz + tr - 1.4, 2.2, 0.03, 2.6, { b: 0 });
  // gilded newel posts beside the stair
  for (const s of [-1, 1]) {
    const px = s * 1.9, pz = dz + DAIS.r - 0.5;
    K.marble(C.pearl); K.block(px, 0, pz, 0.6, 1.0, 0.6, 0.08);
    K.gold(); K.block(px, 1.0, pz, 0.72, 0.12, 0.72, 0.08);
    M.move([px, 1.65, pz], { spin: 1.2, bob: 0.1, phase: s, sanct: true, lift: 0.5 }, () => { M.m(C.magenta, S.orb); M.ball(px, 1.65, pz, 0.26, 0.26, 0.26, 14, 10); M.gold(); M.ring(px, 1.65, pz, 0.4, 0.03, 20, 4); });
    halo(px, 1.65, pz, 1.2, C.magenta, 0.35, { bob: 0.1, phase: s, lift: 0.5 });
  }

  // ---- throne
  K.push(0, top, dz - 0.4, 0, 0, 0, 1.15);
  K.marble(C.indigo); K.block(0, 0, 0, 2.0, 0.25, 1.5, 0.2);
  K.gold(); K.block(0, 0.25, 0, 1.5, 0.35, 1.1, 0.1);
  K.cloth(0xb03090); K.puff(0, 0.7, 0.05, 1.3, 0.25, 1.0, 0.35, 12);
  for (const s of [-1, 1]) {
    K.gold(); K.tube(curve([[s * 0.8, 0.3, 0.5], [s * 0.85, 1.0, 0.55], [s * 0.85, 1.1, 0], [s * 0.8, 1.3, -0.5]], 8), 0.09, 6);
    K.glow(C.magenta, 2); K.ball(s * 0.85, 1.12, 0.55, 0.13, 0.13, 0.13, 8, 6);
  }
  const back = [[-0.8, 0.4], [0.8, 0.4], [0.95, 2.2], [0.6, 3.0], [0, 3.7], [-0.6, 3.0], [-0.95, 2.2]];
  K.gold(); K.extrude(back, -0.7, -0.45, { b: 0.06 });
  K.cloth(0x8a2880); K.extrude(back.map(([a, b]) => [a * 0.78, 0.6 + (b - 0.4) * 0.85]), -0.46, -0.4, { b: 0.03 });
  K.gold(); K.push(0, 2.3, -0.38); K.torus(0, 0, 0, 0.36, 0.06, 24, 6); K.torus(0, 0, 0, 0.18, 0.04, 16, 5); K.pop();
  K.gem([0, 3.6, -0.57], [0, 1, 0], 1.0, 0.2, C.magenta);
  K.pop();

  // ---- lower halo behind the throne: the rings of the badge, framed for the close conversation shot
  const hy = top + 3.0, hz = dz - 2.2;
  K.gold(); for (const s of [-1, 1]) K.tube(curve([[s * 2.0, top, hz + 0.6], [s * 3.2, top + 1.4, hz], [s * 3.6, hy, hz]], 10), (t) => 0.24 - t * 0.12, 8);
  M.move([0, hy, hz], { axis: [0, 0, 1], spin: 0.15, sanct: true }, () => {
    M.push(0, hy, hz, 0, 0, 0, 1.2);
    M.gold(); M.hoop(3.0, 0.32, 0.2, seg(64, 32)); M.hoop(2.45, 0.1, 0.14, seg(56, 28));
    M.rune(C.magenta, 2); M.torus(0, 0, 0.02, 2.72, 0.06, seg(56, 28), 5);
    for (let i = 0; i < 24; i++) {
      M.push(0, 0, 0, 0, 0, (i / 24) * TAU);
      if (i % 2) { M.gold(); M.spindle(0, 3.5, 0, 0.14, 0.7, 0.35, 4); } else { M.glow(C.magenta, 2.2); M.spindle(0, 3.4, 0, 0.1, 0.4, 0.25, 4); }
      M.pop();
    }
    M.pop();
  });
  M.move([0, hy, hz - 0.1], { axis: [0, 0, 1], spin: -0.25, sanct: true }, () => {
    M.push(0, hy, hz - 0.1, 0, 0, 0, 1.2); M.gold(C.goldL);
    for (let i = 0; i < 6; i++) { M.push(0, 0, 0, 0, 0, (i / 6) * TAU); M.torus(0, 0, 0, 2.05, 0.07, 10, 5, 0.7); M.glow(C.cyan, 2.2); M.ball(2.05, 0, 0, 0.13, 0.13, 0.13, 8, 6); M.gold(C.goldL); M.pop(); }
    M.pop();
  });
  halo(0, hy, hz - 0.3, 7, C.magenta, 0.35, { pull: 0 });
  // dark disc inside the halo so the throne and Sabrina stand out
  K.push(0, hy, hz - 0.35, 0, PI / 2); K.m(0x2a1a60, S.marble); K.lathe(0, 0, 0, [[0, -0.05], [3.3, -0.05], [3.3, 0.05], [0, 0.05]], 48); K.pop();

  // ---- braziers and crystal banks flanking the dais
  for (const s of [-1, 1]) {
    const y = brazier(K, s * 5.6, 0, -7.9, 1.6, C.magenta, C.pearl); flame(G, X + s * 5.6, y, Z - 7.9, 1.6, C.magenta);
    K.cluster([s * 5.6, 0.9, -10.6], [s * 0.3, 1, -0.1], 4.2, s < 0 ? C.magenta : C.cyan, 8, C.purple);
    K.cluster([s * 10.2, 0, -7.4], [s * 0.5, 1, 0], 2.4, C.purple, 6, C.magenta);
    halo(s * 5.8, 3, -10.6, 4, s < 0 ? C.magenta : C.cyan, 0.3);
    G.pool(X + s * 7, 0.03, Z - 8.4, 3.5, s < 0 ? C.magenta : C.cyan, 0.2, { sanct: true });
  }

  // ---- colonnade around the apse
  const cols = 8;
  const colAt = (i) => { const a = PI * (0.92 + (i / (cols - 1)) * 1.16); return [Math.cos(a) * 7.6, -15.5 + Math.sin(a) * 7.6, a]; };
  for (let i = 0; i < cols; i++) {
    const [cx, cz] = colAt(i), h = 6.5 + Math.sin((i / (cols - 1)) * PI) * 2.5;
    column(K, cx, 0.9, cz, h - 0.9, 0.45, C.pearl, { glow: i % 2 ? C.cyan : C.magenta });
    K.gold(); K.lathe(cx, h + 0.07, cz, [[0.5, 0], [0.55, 0.15], [0.2, 0.5], [0, 1.5]], 10);
    M.move([cx, h + 2.4, cz], { spin: 1, bob: 0.2, phase: i, sanct: true, lift: 0.8 }, () => M.gem([cx, h + 2.4, cz], [0, 1, 0], 1.4, 0.32, i % 2 ? C.cyan : C.magenta, true));
    halo(cx, h + 2.4, cz, 1.8, i % 2 ? C.cyan : C.magenta, 0.4, { bob: 0.2, phase: i, lift: 0.8 });
    if (i < cols - 1) {
      const [nx, nz] = colAt(i + 1), nh = 6.5 + Math.sin(((i + 1) / (cols - 1)) * PI) * 2.5;
      const pts = Array.from({ length: 13 }, (_, k) => { const t = k / 12; return [cx + (nx - cx) * t, h + (nh - h) * t - 0.6 + Math.sin(t * PI) * 1.3, cz + (nz - cz) * t]; });
      K.gold(); K.tube(pts, 0.14, 6);
      K.rune(C.purple, 1.6); K.tube(pts.map(([a, b, c]) => [a, b - 0.35, c]), 0.05, 4);
      if (i !== 3) banner(K, (cx + nx) / 2, (h + nh) / 2 - 0.2, (cz + nz) / 2, 1.5, 4.2, i % 2 ? 0x4a2c9a : 0x8a2c90, Math.atan2(-(cx + nx) / 2, -15.5 - (cz + nz) / 2));
    }
  }

  // ---- the great orrery, built at unit scale and enlarged
  const [cx, cy, cz] = CORE, OS = ORRERY.s, WX = X, WY = cy * OS, WZ = Z + ORRERY.z;
  for (const k of [K, M]) k.push(0, 0, ORRERY.z, 0, 0, 0, OS);
  // cradle rising from behind the throne
  for (const s of [-1, 1]) {
    const pts = curve([[s * 2.5, 0, cz + 0.5], [s * 5.5, 2.5, cz], [s * 7.6, 6.5, cz], [s * 7.4, 10.5, cz], [s * 6.2, 13, cz]], 20);
    K.gold(); K.loft(pts, (t) => [0.5 - t * 0.42, 0.7 - t * 0.6], 10, { up: [0, 0, 1], cap: true });
    K.marble(C.indigo); K.lathe(s * 2.8, 0, cz + 0.5, [[1.3, 0, 0.7], [1.3, 0.5], [0.9, 0.8], [0.7, 1.4], [0, 1.4]], 16);
    K.rune(C.cyan, 1.8); K.tube(pts.slice(2, 18).map(([a, b, c]) => [a - s * 0.1, b, c + 0.55 - (b / 13) * 0.4]), 0.07, 5);
  }
  K.marble(C.indigo); K.lathe(cx, 0, cz, [[2.2, 0, 0.7], [2.2, 0.6], [1.5, 1.0], [0.9, 2.5], [1.3, 3.2], [1.6, 3.5], [0, 3.5]], 24);
  K.gold(); K.ring(cx, 3.5, cz, 1.6, 0.12, 24, 6); K.ring(cx, 0.6, cz, 2.2, 0.1, 24, 6);
  for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; K.gold(); K.tube(curve([[cx + Math.cos(a) * 1.4, 3.5, cz + Math.sin(a) * 1.4], [cx + Math.cos(a) * 2.3, 4.8, cz + Math.sin(a) * 2.3], [cx + Math.cos(a) * 2.0, 6.4, cz + Math.sin(a) * 2.0]], 8), (t) => 0.14 - t * 0.11, 6); }

  // sun halo behind the orrery
  const bz = cz - 3.2;
  M.move([cx, cy, bz], { axis: [0, 0, 1], spin: 0.05, sanct: true }, () => {
    M.push(cx, cy, bz);
    M.gold(); M.hoop(7.6, 0.6, 0.4, seg(96, 48)); M.hoop(8.5, 0.16, 0.25, seg(96, 48));
    M.rune(C.goldL, 1.8); M.torus(0, 0, 0.22, 7.6, 0.1, seg(96, 48), 5);
    const rays = 32;
    for (let i = 0; i < rays; i++) {
      M.push(0, 0, 0, 0, 0, (i / rays) * TAU);
      const L = i % 4 === 0 ? 4.2 : i % 2 === 0 ? 2.8 : 1.6;
      if (i % 2 === 0) { M.gold(); M.push(0, 8.6, 0, 0, 0, 0, [1, 1, 0.45]); M.spindle(0, 0.5, 0, i % 4 ? 0.4 : 0.6, L, 0.6, 4); M.pop(); }
      else { M.glow(C.magenta, 2.0); M.spindle(0, 9.0, 0, 0.2, L, 0.4, 4); }
      M.gold(); M.box(0, 8.05, 0, 0.14, 0.8, 0.2, { b: 0 });
      M.pop();
    }
    M.pop();
  });
  M.move([cx, cy, bz + 0.4], { axis: [0, 0, 1], spin: -0.09, sanct: true }, () => {
    M.push(cx, cy, bz + 0.4);
    M.m(C.ink, S.marble); M.hoop(6.6, 0.9, 0.2, seg(80, 40));
    M.gold(); M.torus(0, 0, 0.1, 7.05, 0.08, seg(80, 40), 5); M.torus(0, 0, 0.1, 6.15, 0.08, seg(80, 40), 5);
    for (let i = 0; i < 36; i++) {
      M.push(0, 0, 0.12, 0, 0, (i / 36) * TAU); M.push(0, 6.6, 0); M.rune(i % 3 ? C.cyan : C.magenta, 2);
      if (i % 3 === 0) M.star(4, 0.36, 0.12, 0.08);
      else { M.box(0, 0, 0, 0.08, 0.5, 0.05, { b: 0 }); M.rbox(0.1, 0.1, 0, 0.07, 0.3, 0.05, 0, 0, i % 2 ? 0.8 : -0.8, { b: 0 }); }
      M.pop(); M.pop();
    }
    M.pop();
  });

  // core
  M.move(CORE, { spin: 0.4, sanct: true, bob: 0.25, phase: 0 }, () => {
    M.m(C.magenta, S.orb); M.ball(cx, cy, cz, 1.9, 1.9, 1.9, seg(32, 16), seg(24, 12));
    for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; M.gem([cx + Math.cos(a) * 1.5, cy + (i % 2 ? 0.8 : -0.8), cz + Math.sin(a) * 1.5], [Math.cos(a), i % 2 ? 0.6 : -0.6, Math.sin(a)], 1.3, 0.3, C.pink); }
  });
  G.halo(WX, WY, WZ, 6, 0xff90e0, 0.5, { pull: 0.6, sanct: true }); G.halo(WX, WY, WZ - 1, 16, C.magenta, 0.32, { pull: 0, sanct: true }); G.halo(WX, WY, WZ - 5, 34, C.purple, 0.25, { pull: 0, sanct: true });
  G.halo(WX, WY, WZ - 2, 20, C.magenta, 0.2, { pull: 0, wake: 1, sanct: true });

  // gimbal rings
  const gimbal = [[3.0, [1, 0.2, 0.3], 0.6, C.cyan], [3.8, [0.3, 1, 0.4], -0.45, C.goldL], [4.6, [-0.6, 0.6, 0.5], 0.32, C.magenta], [5.5, [0.5, -0.3, 1], -0.22, C.cyan]];
  gimbal.forEach(([r, ax, sp, col], i) => {
    M.move(CORE, { axis: ax, spin: sp, sanct: true }, () => {
      M.push(cx, cy, cz, i * 1.3, 0.5 + i * 0.8, i * 0.4);
      M.gold(); M.band(0, 0, 0, r, 0.16, 0.36 + i * 0.05, seg(72, 36));
      M.rune(col, 2); M.ring(0, 0, 0, r + 0.09, 0.05, seg(72, 36), 4);
      for (let k = 0; k < 4; k++) { const a = (k / 4) * TAU; M.push(Math.cos(a) * r, 0, Math.sin(a) * r); M.gold(); M.spindle(0, 0, 0, 0.25, 0.6, 0.6, 4); M.pop(); }
      M.m(col, S.orb); M.ball(Math.cos(0.8) * r, 0, Math.sin(0.8) * r, 0.42 + i * 0.06, 0.42 + i * 0.06, 0.42 + i * 0.06, 14, 10);
      M.pop();
    });
  });
  // planets on wide tilted orbits
  const planets = [[7.2, 0.16, 0.7, C.cyan, 0.3], [8.6, -0.11, 0.95, 0x9a6cff, 2.5], [10, 0.08, 0.6, C.amber, 4.2]];
  planets.forEach(([r, sp, s, col, a0], i) => {
    const tilt = 0.22 + (i % 2) * 0.1, roll = (i - 1) * 0.16;
    M.push(cx, cy, cz, 0, tilt, roll);
    M.move([0, 0, 0], { spin: sp, sanct: true }, () => {
      const px = Math.cos(a0) * r, pz = Math.sin(a0) * r;
      M.m(col, S.orb); M.ball(px, 0, pz, s, s, s, 16, 12);
      if (i % 2) { M.push(px, 0, pz, 0, 0.4, 0.3); M.gold(); M.band(0, 0, 0, s * 1.6, s * 0.5, 0.05, 32); M.pop(); }
      else { M.gold(); M.ball(px, s * 1.6, pz, 0.16, 0.16, 0.16, 6, 4); }
    });
    // orbit trail
    const pts = arc(0, 0, 0, r, 0, TAU, 96).map((p) => M.world(...p).toArray());
    G.ribbon(pts, 0.1, col, 0.45, { kind: 3, loop: true, sanct: true, speed: 2 });
    M.pop();
  });
  for (const k of [K, M]) k.pop();
  for (let i = 0; i < count(50, 24); i++) G.orbit(WX, WY, WZ, 4 + M.R() * 8, 0.1, i % 3 ? C.pink : C.cyan, 2.4, { speed: 0.3 + M.R() * 0.3, tilt: (i % 4) * 0.7, h: 0.6, sanct: true });

  // ---- rings circling the island itself, kept below the floor on the camera side
  [[o.rad + 2.4, -1.6, 0.06, 0.0], [o.rad + 5, -8, -0.04, 0.1]].forEach(([r, y, sp, tilt], i) => {
    M.push(0, y, 0, 0, -tilt);
    M.move([0, 0, 0], { spin: sp, sanct: true }, () => {
      const segs = 12;
      for (let k = 0; k < segs; k++) {
        const a0 = (k / segs) * TAU;
        M.gold(); M.band(0, 0, 0, r, 0.36, 0.18, 8, { a0, arc: (TAU / segs) * 0.78 });
        M.rune(i ? C.cyan : C.magenta, 2); M.band(0, 0, 0, r, 0.12, 0.22, 8, { a0: a0 + 0.03, arc: (TAU / segs) * 0.78 - 0.06 });
        const a = a0 + (TAU / segs) * 0.89;
        M.gem([Math.cos(a) * r, 0, Math.sin(a) * r], [0, 1, 0], 1.3, 0.3, i ? C.cyan : C.magenta, true);
      }
    });
    M.pop();
  });

  // ---- floating monoliths
  const mono = [[-62, 6, 5, 8, 1.8], [62, 6, 5, 8, 1.8], [-44, 13, 10, 12, 2.6], [44, 13, 10, 12, 2.6], [-28, 20, 15, 15, 3.2], [28, 20, 15, 15, 3.2], [84, 4.5, 0, 4.5, 1.2], [-128, 5, -5, 4, 1.1], [128, 5, -5, 4, 1.1]];
  mono.forEach(([d, out, y, h, w], i) => {
    const [mx, mz] = rim(o, d, out), col = i % 2 ? C.cyan : C.magenta, lift = y > 0 ? 2.2 : 1;
    M.push(mx - X, y, mz - Z, inward(d), 0, (d < 0 ? -1 : 1) * 0.08);
    M.move([0, 0, 0], { spin: 0.5, swing: 0.35, bob: 0.5, phase: i * 1.7, sanct: true, lift }, () => {
      monolith(M, h, w, i % 2 ? 0x4a4298 : 0x5a3c98, col, { gem: true });
      M.gold(); M.ring(0, -h * 0.05, 0, w * 1.15, w * 0.05, 24, 5);
    });
    M.pop();
    G.halo(mx, y, mz, h * 0.7, col, 0.22, { sanct: true, bob: 0.5, phase: i * 1.7, lift });
    for (let k = 0; k < 3; k++) { const p = [mx - X + (k - 1) * w, y - h * 0.6 - k * 0.5, mz - Z + 0.5]; M.move(p, { spin: 0.5, bob: 0.4, sanct: true, lift }, () => { M.rock(C.rock); M.lump(...p, w * 0.3, w * 0.4, w * 0.3); }); }
  });

  // ---- rim dressing on the flanks
  for (const s of [-1, 1]) {
    for (const d of [62, 84]) {
      const [lx, lz] = rim(o, s * d, 0.5), y = brazier(K, lx - X, 0, lz - Z, 1.15, d === 62 ? C.cyan : C.magenta, C.pearl);
      flame(G, lx, y, lz, 1.15, d === 62 ? C.cyan : C.magenta);
    }
    const a = (d) => ((s * d) * PI) / 180 - PI / 2;
    rail(K, 0, 0, o.rad + 0.55, Math.min(a(66), a(80)), Math.max(a(66), a(80)), 0.75, C.lilac);
    rail(K, 0, 0, o.rad + 0.55, Math.min(a(48), a(58)), Math.max(a(48), a(58)), 0.75, C.lilac);
  }
  // low crystal teeth outside the southern rim, below eye line
  for (let i = 0; i < 9; i++) {
    const d = 100 + i * 20; if (Math.abs(d - 180) < 30) continue;
    const [px, pz] = rim(o, d, 1.1), a = (d * PI) / 180;
    K.gem([px - X, -1.2, pz - Z], [Math.sin(a), -0.3, -Math.cos(a)], 1.4 + (i % 3) * 0.5, 0.3, i % 2 ? C.magenta : C.purple);
  }

  // ---- energy
  // streams climbing from the dais into the core
  for (let i = 0; i < 4; i++) {
    const pts = arc(0, 0, 0, 1, 0, TAU * 1.25, 60, (t, a) => { const r = 1.2 + t * 2.2, an = a + (i * TAU) / 4; return [WX + Math.cos(an) * r * OS, (3.4 + t * (cy - 3.4)) * OS, WZ + Math.sin(an) * r * OS]; });
    G.ribbon(pts, 0.35, i % 2 ? C.cyan : C.magenta, 1.0, { sanct: true, speed: 1.5 });
  }
  // pillar of light above the core, seen from across the void
  for (let i = 0; i < 3; i++) {
    const pts = Array.from({ length: 30 }, (_, k) => { const t = k / 29, a = t * 9 + i * 2.1, r = 0.6 + t * 3; return [WX + Math.cos(a) * r, WY + 2 + t * 50, WZ + Math.sin(a) * r]; });
    G.ribbon(pts, (t) => 1 + t * 3, i === 1 ? C.cyan : C.magenta, 0.6, { sanct: true, speed: 2 });
  }
  // curtain of light around the northern rim
  G.ribbon(arc(X, 1.5, Z, o.rad + 1.1, PI * 1.05, PI * 1.95, 48), 1.5, C.magenta, 0.35, { kind: 2, side: [0, 1, 0], sanct: true });
  G.ribbon(arc(X, 3, Z, o.rad + 1.2, PI * 0.9, PI * 2.1, 64), 3, C.magenta, 0.4, { kind: 2, side: [0, 1, 0], sanct: true, wake: true, speed: 2.5 });
  // an aura rising behind Sabrina, leaving her silhouette clear
  G.ribbon(arc(X, 2.2, Z + sz, 1.5, PI * 1.05, PI * 1.95, 24), 2.2, C.magenta, 0.4, { kind: 2, side: [0, 1, 0], sanct: true, wake: true, speed: 3 });
  for (let i = 0; i < count(60, 25); i++) G.swirl(X, 0, Z + sz - 4, 5 + M.R() * 7, 9, 0.08, i % 2 ? C.magenta : C.cyan, 2.6, { speed: 0.25, sanct: true, wake: 1 });
  for (let i = 0; i < count(30, 12); i++) G.swirl(X, top, Z + dz, 3, 6, 0.07, i % 2 ? C.goldL : C.pink, 2.2, { speed: 0.12, sanct: true });
  G.pool(X, 0.03, Z + sz, 4.5, 0xffd0f0, 0.2, { sanct: true });
  G.pool(X, 0.04, Z + sz, 9, C.magenta, 0.15, { sanct: true, wake: 1 });
  // expanding shock rings while awakened
  for (let i = 0; i < 3; i++) G.ribbon(arc(X + cx, cy, Z + cz, 6 + i * 3, 0, TAU, 80, (t, a) => [WX + Math.cos(a) * (9 + i * 4.5), WY + Math.sin(a) * (9 + i * 4.5), WZ + 1 - i]), 0.8, i % 2 ? C.cyan : C.magenta, 0.7, { loop: true, sanct: true, wake: true, speed: 3 });

  K.pop(); M.pop();
  return corona(B.u, WX, WY, WZ + (bz - 0.8) * OS);
}

/** Radiant disc behind the orrery. */
function corona(u, x, y, z) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(44, 44), shader({
    uniforms: u, ...ADD, side: THREE.DoubleSide,
    vertexShader: 'varying vec2 vQ; void main(){ vQ = uv*2. - 1.; gl_Position = projectionMatrix*modelViewMatrix*vec4(position, 1.); }',
    fragmentShader: STATE_GLSL + /* glsl */`
      varying vec2 vQ;
      void main(){
        float r = length(vQ)*22., a = atan(vQ.y, vQ.x), t = uMood.w;
        vec2 dir = vec2(cos(a), sin(a));
        float n = texture2D(uNoise, dir*.35 + vec2(t*.01, r*.01 - t*.03)).r;
        float rays = pow(.5 + .5*sin(a*18. + t*.2 + n*3.), 3.)*.6 + pow(.5 + .5*sin(a*31. - t*.13), 6.)*.5;
        float fall = exp(-max(r - 6., 0.)*.22)*smoothstep(22., 14., r);
        float inner = smoothstep(7.5, 0., r);
        float swirl = texture2D(uNoise, vec2(a*.32 + r*.05 - t*.02, r*.04)).g;
        vec3 c1 = mix(${glc(C.magenta)}, ${glc(0x50b8ff)}, uMood.y*.9), c2 = ${glc(0xffb850)};
        vec3 c = c1*(inner*.35 + swirl*inner*.5) + mix(c2, c1, smoothstep(8., 16., r))*rays*fall*step(7., r)*.55;
        c += c2*exp(-abs(r - 8.)*.8)*.35;
        float ring = smoothstep(.8, 1., sin(r*.9 - t*4.)*.5 + .5)*fall*uMood.x;
        c = c*(1. + uMood.x*.5 + uMood.z*1.2) + c1*ring*.4;
        gl_FragColor = vec4(hdDim(c), 1.);
      }`,
  }));
  m.position.set(x, y, z); m.scale.setScalar(ORRERY.s); m.renderOrder = 10;
  return m;
}
