import * as THREE from 'three';
import { createPool, bakeField } from '../../../../hd/arenas/water/pool.js';
import { smooth } from '../../../../core.js';
import { Q, cnt, seg, C, S, BLOOMS, RAINBOW, TAU, HP, gold, stoneM, wood, jewel, arc, curve, rock, rose, blossom, lotus, lilyPad, iris, rainbowBadge, toro, yukimi, chochin, bamboo, niwaki, shrub } from './gym-kit.js';
import { HX, HZ, WATER_Y, DAIS, POOLS, ARBOR, LANTERNS, BEDS, CELLS, poolD, poolAt, pathD, nearKeep } from './gym-plan.js';

// Erika's bower: the flowering arbor with its rainbow, the lily pools and the beds around them.

export const EMBLEM = [ARBOR.x, 3.5, ARBOR.z + 0.75];

/** Band of the seven rainbow colours in the XY plane. */
function bow(K, x, y, z, r0, r1, depth = 0.1, a0 = 0, a1 = Math.PI) {
  const n = 7, w = (r1 - r0) / n, m = seg(28, 16);
  for (let i = 0; i < n; i++) {
    const ro = r1 - i * w, ri = ro - w;
    jewel(K, RAINBOW[i], i / n);
    K.grid(m, 1, (u, v) => { const a = a0 + (a1 - a0) * u, r = ri + w * v; return [x + Math.cos(a) * r, y + Math.sin(a) * r, z + depth, 1]; }, { n: () => [0, 0.3, 1] });
  }
  gold(K);
  for (const r of [r0, r1]) K.tube(arc(x, y, z + depth * 0.6, r, r, a0, a1, m), 0.05, 6);
  K.phase = 0;
}

function arbor(G, fx) {
  const { K, L } = G, { x, z, hw, hd } = ARBOR;
  const zf = z + hd - 0.25, zb = z - hd + 0.3, px = hw - 0.35, H = 2.7, RISE = 1.5;

  // timber deck
  wood(K, C.woodDark); K.box(x, 0.12, z, hw * 2, 0.3, hd * 2, { b: 0.03, ao: 0.3 });
  K.mat(C.woodLight, 'planks'); K.box(x, 0.3, z, hw * 2 + 0.08, 0.08, hd * 2 + 0.08, { b: 0.02 });
  wood(K, C.wood); K.box(x, 0.08, z + hd + 0.12, 3.2, 0.16, 0.3, { b: 0.02 });

  // posts and arched ribs
  const ribs = [zb, z, zf];
  for (const rz of ribs) {
    for (const sd of [-1, 1]) {
      K.mat(C.red, 'plain', S.enamel); K.cyl(x + sd * px, 0.34, rz, 0.13, 0.11, H - 0.34, 10, { k0: 0.8 });
      stoneM(K); K.cyl(x + sd * px, 0.34, rz, 0.2, 0.17, 0.2, 10);
      gold(K); K.cyl(x + sd * px, H - 0.12, rz, 0.15, 0.15, 0.12, 10, { b: 0 }); K.cyl(x + sd * px, 0.6, rz, 0.145, 0.145, 0.08, 10, { b: 0 });
    }
    wood(K, C.woodLight); K.tube(arc(x, H, rz, px, RISE, 0, Math.PI, 18), 0.09, 6);
  }
  wood(K, C.wood);
  for (const sd of [-1, 1]) {
    K.box(x + sd * px, H, z + 0.02, 0.18, 0.2, hd * 2 + 0.5, { b: 0.03 });
    // upturned beam ends
    K.tube(curve([[x + sd * px, H, zf + 0.3], [x + sd * px, H + 0.05, zf + 0.6], [x + sd * px, H + 0.25, zf + 0.8]], 5), (t) => 0.09 - t * 0.05, 6);
    // side trellis
    for (let k = 0; k < 5; k++) K.box(x + sd * px, 1.0 + k * 0.38, z, 0.05, 0.05, hd * 1.6, { b: 0 });
    for (let k = -1; k <= 1; k += 2) K.box(x + sd * px, 1.75, z + k * 0.4, 0.05, 1.7, 0.05, { b: 0 });
  }
  for (let k = 1; k < 10; k++) { const a = (k / 10) * Math.PI; K.box(x + Math.cos(a) * px, H + Math.sin(a) * RISE + 0.08, z + 0.05, 0.08, 0.1, hd * 2 + 0.3, { b: 0 }); }

  // back screen: shoji lattice around a moon window
  K.mat(0xf6ecd4, 'plain', S.soft); K.box(x, 1.55, zb - 0.05, px * 2, 2.4, 0.04, { b: 0 });
  wood(K, C.woodDark);
  for (let k = -6; k <= 6; k++) K.box(x + k * 0.42, 1.55, zb, 0.04, 2.4, 0.04, { b: 0 });
  for (let k = 0; k <= 5; k++) K.box(x, 0.45 + k * 0.45, zb, px * 2, 0.05, 0.05, { b: 0 });
  K.push(x, 0, zb + 0.04);
  K.mat(0x2f6a58, 'plain'); K.extrude(arc(0, H, 0, px, RISE, 0, Math.PI, 18).map((p) => [p[0], p[1]]), -0.05, 0, { b: 0 });
  K.extrude(arc(0, 1.75, 0, 1.0, 1.0, 0, TAU, 24).slice(0, -1).map((p) => [p[0], p[1]]), 0, 0.04, { b: 0 });
  gold(K); K.torus(0, 1.75, 0.06, 1.0, 0.06, 32, 5);
  bow(K, 0, 1.4, 0.04, 0.45, 0.85, 0.03);
  K.pop();

  // bench with a red felt cloth and a tea set
  wood(K, C.woodDark);
  for (const sd of [-1, 1]) for (const e of [-1, 1]) K.box(x + sd * 1.2, 0.55, z + 0.1 + e * 0.25, 0.1, 0.42, 0.1, { b: 0.01 });
  K.box(x, 0.78, z + 0.1, 2.8, 0.08, 0.7, { b: 0.02 });
  K.mat(0xc8383c, 'cloth'); K.box(x, 0.835, z + 0.1, 2.9, 0.04, 0.78, { b: 0.01 }); K.box(x, 0.7, z + 0.49, 2.9, 0.3, 0.03, { b: 0 });
  K.mat(0xf0e0c0, 'plain', S.enamel); K.lathe(x + 0.7, 0.855, z + 0.1, [[0.06, 0], [0.1, 0.06], [0.11, 0.12], [0.09, 0.12]], 10);
  K.mat(0x7aa040); K.lathe(x + 0.7, 0.96, z + 0.1, [[0.095, 0], [0, 0]], 10);
  K.mat(0x3a3038, 'plain', S.enamel); K.cyl(x + 0.3, 0.855, z + 0.1, 0.16, 0.16, 0.02, 12, { b: 0 });
  [0xffa8c0, 0xfff4e8, 0x9ad070].forEach((c, i) => { K.mat(c); K.ball(x + 0.22 + i * 0.08, 0.91, z + 0.1, 0.045, 0.045, 0.045, 8, 5); });
  // ikebana vase
  K.mat(0x3a6ab0, 'plain', S.enamel); K.lathe(x - 1.9, 0.34, z + 0.2, [[0.14, 0], [0.26, 0.25], [0.2, 0.5], [0.1, 0.6], [0.14, 0.7]], 12);
  for (let i = 0; i < 5; i++) {
    const a = i * 1.3, tx = x - 1.9 + Math.cos(a) * 0.35, ty = 1.4 + (i % 3) * 0.25, tz = z + 0.2 + Math.sin(a) * 0.2;
    wood(K, C.woodDark); K.rod([x - 1.9, 1.0, z + 0.2], [tx, ty, tz], 0.015, 0.01, 3, { top: false });
    L.bloom(tx, ty, tz, 0, 0.5, 1, 0.4, RAINBOW[(i * 3) % 8]);
  }

  // the great badge, leaning back toward the camera, crowned by a rainbow
  const [ex, ey, ez] = EMBLEM;
  K.push(ex, ey, ez, 0, -0.55);
  bow(K, 0, -0.9, -0.3, 1.75, 2.75, 0.1, 0, Math.PI);
  K.mat(0x2a5e50, 'plain', S.enamel); K.push(0, 0, -0.2, 0, HP); K.cyl(0, 0, 0, 1.3, 1.3, 0.12, 32, { bottom: true }); K.pop();
  gold(K); K.torus(0, 0, -0.08, 1.3, 0.08, 40, 6);
  for (let i = 0; i < 24; i++) { const a = (i / 24) * TAU; K.ball(Math.cos(a) * 1.3, Math.sin(a) * 1.3, -0.02, 0.06, 0.06, 0.06, 6, 4); }
  rainbowBadge(K, 0, 0, -0.05, 1.2, { depth: 0.16 });
  const feet = [-1, 1].map((sd) => K.world(sd * 2.25, -0.9, -0.1));
  K.pop();
  wood(K, C.woodDark); for (const sd of [-1, 1]) K.rod([x + sd * 0.8, H + RISE - 0.1, zf], [ex + sd * 0.6, ey - 0.6, ez + 0.2], 0.06, 0.06, 5);
  fx.halo(ex, ey, ez + 0.6, 2.6, 1, 0.35);

  // clouds of white blossom where the rainbow lands
  for (const f of feet) for (const [dx, dy, dz, r] of [[0, 0.05, 0.15, 0.42], [-0.42, -0.08, 0.2, 0.32], [0.42, -0.08, 0.2, 0.32], [0.1, -0.12, 0.45, 0.3]]) {
    K.mat(0xf4f0f8, 'plain', S.soft); K.ball(f.x + dx, f.y + dy, f.z + dz, r * 0.8, r * 0.65, r * 0.75, 10, 6, { ao: 0.2 });
    L.clump(f.x + dx, f.y + dy, f.z + dz, r, r * 0.8, r * 0.9, { pal: 'cloud', size: 0.4, minY: -1, bias: 0.25 });
  }

  // foliage and flowers smothering the frame
  const pals = [BLOOMS.rose, BLOOMS.blush, BLOOMS.white, BLOOMS.sun];
  for (const sd of [-1, 1]) {
    for (let k = 0; k < cnt(9, 5); k++) {
      const t = k / cnt(9, 5), y = 0.6 + t * (H - 0.5), zz = k % 2 ? zf : z - 0.3 + K.rnd(-0.4, 0.4);
      const cx = x + sd * (px + 0.1);
      L.clump(cx, y, zz, 0.42, 0.4, 0.45, { size: 0.45, dens: 0.8, pal: k % 2 ? 'green' : 'cool' });
      for (let m = 0; m < cnt(3, 2); m++) rose(K, cx + sd * K.rnd(-0.1, 0.4), y + K.rnd(-0.2, 0.3), zz + K.rnd(0.2, 0.45), 0.16, pals[(k + m) % 3][m % 2], [sd * 0.5, 0.5, 1]);
    }
    shrub(G, x + sd * (px - 0.1), 0.3, zf + 0.05, 0.55, BLOOMS.blush, { roses: true, n: 8 });
  }
  const n = cnt(22, 12);
  for (let i = 0; i < n; i++) {
    const a = ((i + 0.5) / n) * Math.PI;
    const cx = x + Math.cos(a) * (px + 0.1), cy = H + Math.sin(a) * (RISE + 0.15), zz = Math.abs(cx - x) < 1.8 ? z - 0.95 : z + K.rnd(-0.9, 0.5);
    L.clump(cx, cy, zz, 0.55, 0.4, 0.55, { size: 0.5, dens: 0.8, pal: i % 3 ? 'green' : 'warm', flowers: i % 2 ? BLOOMS.blush : undefined, nf: 4, fs: 0.4 });
    for (let m = 0; m < 2; m++) rose(K, cx + K.rnd(-0.3, 0.3), cy + 0.38, zz + K.rnd(-0.3, 0.3), 0.17, pals[(i + m) % 4][0], [Math.cos(a) * 0.5, 1, 0.3]);
  }
  // wisteria hanging from the front rib and the eaves
  for (let i = 0; i < cnt(16, 9); i++) {
    const t = (i + 0.5) / cnt(16, 9), a = 0.08 + t * (Math.PI - 0.16), cx = x + Math.cos(a) * px;
    if (Math.abs(cx - x) < 1.4) continue;
    L.raceme(cx, H + Math.sin(a) * RISE, zf + 0.25 + (i % 2) * 0.15, 0.5 + ((i * 0.37) % 0.5) + (1 - Math.abs(t - 0.5) * 2) * 0.3);
  }
  for (const sd of [-1, 1]) {
    for (let i = 0; i < 4; i++) L.raceme(x + sd * (px + 0.15), H + 0.05, zb + 0.2 + i * 0.45, 0.6 + (i % 2) * 0.3);
    K.mat(0x3a2c34); K.rod([x + sd * px, H + 0.2, zf + 0.75], [x + sd * px, H - 0.15, zf + 0.75], 0.012, 0.012, 3, { top: false });
    chochin(K, x + sd * px, H - 0.45, zf + 0.75, 1.1, 0xffb0c0);
    fx.halo(x + sd * px, H - 0.45, zf + 0.9, 0.8, 3, 0.5);
  }
}

function pool(G, p, fx, fish) {
  const { K, L, F } = G, at = (u, v) => poolAt(p, u, v), W = p.hw * 2, D = p.hd * 2;

  // edging stones
  const loop = p.loop || [];
  let acc = 0;
  for (let i = 0; i < loop.length; i++) {
    const a = loop[i], b = loop[(i + 1) % loop.length]; acc += Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (acc < 0.62) continue; acc = 0;
    const e = 0.05, nx = poolD(a[0] + e, a[1]) - poolD(a[0] - e, a[1]), nz = poolD(a[0], a[1] + e) - poolD(a[0], a[1] - e), l = Math.hypot(nx, nz) || 1;
    const big = K.R() < 0.18, r = big ? K.rnd(0.42, 0.55) : K.rnd(0.26, 0.38);
    rock(K, a[0] + (nx / l) * 0.12, WATER_Y - 0.05, a[1] + (nz / l) * 0.12, r, { sy: big ? 0.9 : 0.75, idx: big ? 2 : 1 });
  }

  // rockery and cascade in the outer corner
  const [cx, cz] = at(W - 0.75, D - 0.75), dirx = -p.side * Math.SQRT1_2, dirz = Math.SQRT1_2;
  rock(K, cx, -0.3, cz, 1.25, { sy: 1.25, idx: 2, ry: 0.4 });
  rock(K, ...xz(at(W - 2.0, D - 0.45), -0.3), 0.85, { sy: 1.3, idx: 2 });
  rock(K, ...xz(at(W - 0.45, D - 2.0), -0.3), 0.85, { sy: 1.15, idx: 0 });
  rock(K, ...xz(at(W - 0.5, D - 0.5), 1.3), 0.7, { sy: 1.1, idx: 2 });
  const lx = cx + dirx * 1.05, lz = cz + dirz * 1.05;
  rock(K, lx - dirx * 0.3, -0.3, lz - dirz * 0.3, 0.75, { sy: 1.05, idx: 1, ry: Math.atan2(dirx, dirz) });
  for (let i = -3; i <= 3; i++) {
    const o = i * 0.1, sx = lx + dirx * 0.2 - dirz * o, sz = lz + dirz * 0.2 + dirx * o;
    fx.jet([sx, 1.1 - Math.abs(i) * 0.05, sz], [sx + dirx * (0.6 + (i % 2) * 0.1) - dirz * o * 0.4, WATER_Y, sz + dirz * (0.6 + (i % 2) * 0.1) + dirx * o * 0.4], 0.15, 0.075 + (i & 1) * 0.03, { drops: 3, churn: 0.9, rows: 10 });
  }
  for (let i = 0; i < fx.n(4); i++) fx.mist(lx + dirx * 0.9, WATER_Y + 0.15, lz + dirz * 0.9, [dirx * 0.5, 0.5, dirz * 0.5], 0.5);
  for (const sd of [-1, 1]) rock(K, lx + dirx * 0.3 - dirz * sd * 0.75, WATER_Y - 0.1, lz + dirz * 0.3 + dirx * sd * 0.75, 0.45, { sy: 1.2, idx: 2 });
  L.fern(cx - dirx * 0.1, 2.0, cz - dirz * 0.1, 0.8);
  L.fern(...xz(at(W - 2.1, D - 0.4), 1.3), 0.7);
  shrub(G, ...xz(at(W - 0.5, D - 2.3), 0.9), 0.5, BLOOMS.blush, { n: 5 });

  // planting on the banks
  if (p.side < 0) { G.plant('maple', ...xz(at(2.7, D - 0.3), 0), 0.52, 0); shrub(G, ...xz(at(W - 0.8, 0.7), 0), 0.6, BLOOMS.rose, { roses: true, n: 8 }); }
  else { rock(K, ...xz(at(W - 0.6, 2.6), -0.3), 0.6, { sy: 0.6, idx: 1 }); niwaki(G, ...xz(at(W - 0.5, 2.6), 0.1), 1.05, Math.PI * 0.8); shrub(G, ...xz(at(W - 0.8, 0.7), 0), 0.6, BLOOMS.blush, { roses: true, n: 8 }); bamboo(G, ...xz(at(2.8, D - 0.25), 0), 6, 4.0, 0.3); }
  const lamp = yukimi(K, ...xz(at(0.75, D - 1.1), 0), 1.05);
  fx.halo(lamp[0], lamp[1], lamp[2] + 0.3, 0.9, 1, 0.5);
  shrub(G, ...xz(at(0.45, 0.45), 0), 0.5, p.side < 0 ? BLOOMS.violet : BLOOMS.sun, { n: 6 });
  shrub(G, ...xz(at(0.4, 3.4), 0), 0.42, BLOOMS.sky, { n: 5 });
  shrub(G, ...xz(at(3.3, 0.4), 0), 0.42, BLOOMS.white, { n: 5 });
  for (const [u, v] of [[0.55, 2.6], [2.5, 0.55], [4.2, 0.6], [1.3, D - 0.5], [3.4, D - 0.6], [W - 0.4, 1.7], [W - 0.45, 3.5]]) iris(K, ...xz(at(u, v), -0.05), 1.05, p.side < 0 ? 0x7a5ae0 : K.pick([0x6a6ae8, 0xffc83a, 0x9a5ad8]));
  for (const [u, v] of [[1.2, 0.9], [W - 1.0, 1.8], [3.6, D - 0.9]]) G.plant('reeds', ...xz(at(u, v), WATER_Y), 0.8, 0);

  // lilies
  const lilies = [[1.7, 1.7, 1.0, 0], [4.3, 1.6, 0.9, 1], [1.6, 3.9, 0.95, 1], [3.2, 4.6, 0.8, 0]];
  for (const [u, v, s, k] of lilies) G.plant('lily', ...xz(at(u, v), WATER_Y), s, k);
  let n = 0;
  for (let i = 0; i < 200 && n < cnt(16, 8); i++) {
    const [x, z] = at(K.rnd(0.6, W - 0.5), K.rnd(0.6, D - 0.5)), d = poolD(x, z);
    if (d > -0.35 || d < -1.5 || fx.churnAt(x, z) > 0) continue;
    const r = K.rnd(0.2, 0.38);
    lilyPad(F, x, WATER_Y + 0.02 + n * 0.002, z, r);
    if (n % 4 === 1) lotus(F, x, WATER_Y + 0.06, z, 0.3, n % 8 === 1 ? 0xff6aa0 : 0xffc0d8);
    n++;
  }
  // a few tall lotus leaves
  for (let i = 0; i < 3; i++) {
    const [x, z] = at(4.6 - i * 0.35, 2.3 + (i % 2) * 0.5), h = 0.5 + i * 0.18;
    F.mat(0x4a8a40); F.rod([x, WATER_Y, z], [x + 0.05, WATER_Y + h, z], 0.018, 0.015, 4, { top: false });
    if (i === 1) lotus(F, x + 0.05, WATER_Y + h, z, 0.34);
    else { F.mat(0x5aa858, 'plain', S.leaf); F.grid(12, 2, (u, v) => { const a = u * TAU, r = v * 0.4; return [x + 0.05 + Math.cos(a) * r, WATER_Y + h + v * v * 0.12 + Math.sin(a * 5) * 0.02 * v, z + Math.sin(a) * r, 0.8 + v * 0.3]; }, { two: true }); }
  }
  const [fx0, fz0] = at(2.9, 2.8);
  fish.push([fx0, fz0, 1.0, 0.45 * p.side], [fx0 + 0.2, fz0 + 0.2, 0.7, -0.55], [fx0 - 0.3, fz0 - 0.1, 1.2, 0.35], [fx0, fz0 + 0.3, 0.5, 0.7]);
  for (let i = 0; i < fx.n(8); i++) { const [x, z] = at(K.rnd(1.5, 4.5), K.rnd(1.5, 4)); fx.star(x, WATER_Y + 0.1, z, K.rnd(0.12, 0.22)); }
}
const xz = ([x, z], y) => [x, y, z];

function water(fx, fish) {
  const field = bakeField(-16, -23, 32, 8, Q < 0.6 ? 128 : 256, (x, z, o) => {
    const d = -poolD(x, z);
    o[0] = d; o[1] = 0.25 + 1.1 * smooth(0, 1.8, d); o[2] = d > -0.5 ? fx.churnAt(x, z) * 0.8 : 0; o[3] = 0;
  });
  const pos = [], idx = [];
  for (const p of POOLS) {
    const b = pos.length / 3;
    pos.push(p.x - p.hw, 0, p.z - p.hd, p.x + p.hw, 0, p.z - p.hd, p.x + p.hw, 0, p.z + p.hd, p.x - p.hw, 0, p.z + p.hd);
    idx.push(b, b + 2, b + 1, b, b + 3, b + 2);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  geo.setIndex(idx);
  return createPool({
    key: 'celgym', y: WATER_Y, field, fish, geo, reflections: false, scale: 0.5, reflMax: 0.45, reflMin: 0.06, sparkle: 0.05, absorb: 1.05, caustic: 0.8, wave: 0.1, ripScale: 0.4,
    edgeMask: '.45',
    bed: `vec3 bedCol(vec2 p, float d, float px){
      float a = texture2D(uNoise, p * .45).b, b = texture2D(uNoise, p * .9).b, n = texture2D(uNoise, p * .12).r;
      vec3 c = mix(vec3(.30, .34, .22), vec3(.62, .58, .42), smoothstep(.2, .7, a * .7 + b * .4));
      return mix(c, vec3(.22, .40, .26), smoothstep(.4, .7, n) * .7); }`,
  });
}

/** Low bamboo edging along a line. */
function edging(K, x0, z0, x1, z1, h = 0.32) {
  const len = Math.hypot(x1 - x0, z1 - z0), n = Math.max(2, Math.round(len / (Q < 0.6 ? 0.3 : 0.16)));
  for (let i = 0; i <= n; i++) {
    const t = i / n, hh = h * (i % 2 ? 0.9 : 1);
    K.mat(K.vary(C.bambooDry, 0.1), 'plain', S.enamel);
    K.cyl(x0 + (x1 - x0) * t, -0.05, z0 + (z1 - z0) * t, 0.07, 0.07, hh + 0.05, 6, { b: 0, k0: 0.7 });
  }
  K.mat(0x3a3030, 'rope');
  K.beam([x0, h * 0.6, z0], [x1, h * 0.6, z1], 0.16, 0.05, { b: 0 });
}

/** Raised bed of flowers filling a rectangle. */
export function flowerBed(G, [x0, z0, x1, z1], scheme, { tall = true, skip = [] } = {}) {
  const { K, L } = G, w = x1 - x0, d = z1 - z0, alongX = w > d, len = Math.max(w, d), dep = Math.min(w, d);
  // `back` is the side against the glass
  const backSign = alongX ? (Math.abs(z0) > Math.abs(z1) ? -1 : 1) : (Math.abs(x0) > Math.abs(x1) ? -1 : 1);
  const P = (t, k) => { // t along 0..1, k 0 front .. 1 back
    const kk = backSign > 0 ? k : 1 - k;
    return alongX ? [x0 + t * w, z0 + kk * d] : [x0 + kk * w, z0 + t * d];
  };
  K.mat(C.soil, 'soil'); K.box((x0 + x1) / 2, 0.1, (z0 + z1) / 2, w - 0.1, 0.3, d - 0.1, { b: 0.05 });
  const [ax, az] = P(0, 0.04), [bx, bz] = P(1, 0.04);
  edging(K, ax, az, bx, bz);
  for (const t of [0.01, 0.99]) { const [ex, ez] = P(t, 0.04), [fx, fz] = P(t, 1); if (Math.abs(ex) < HX - 0.3 && Math.abs(ez) < HZ - 0.3) edging(K, ex, ez, fx, fz); }
  const n = Math.max(1, Math.round(len / 0.95));
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n, [tint, pal] = scheme[Math.floor(i / 2) % scheme.length];
    const [x, z] = P(t, 0.38);
    if (skip.some(([a, b, r]) => Math.hypot(a - x, b - z) < r)) continue;
    G.plant('flowers', x, 0.25, z, Math.min(1, dep * 0.75), undefined, tint);
    if (dep > 1) {
      const [sx, sz] = P(t + (K.R() - 0.5) * 0.03, 0.72);
      if (tall && i % 2 === 0) shrub(G, sx, 0.2, sz, 0.55, pal, { n: 6, roses: i % 4 === 0 });
      else if (i % 3 === 1) L.fern(sx, 0.25, sz, 0.75);
      else G.plant('flowers', sx, 0.25, sz, 1.05, undefined, tint);
    }
  }
}

function redParasol(G, x, z) {
  const { K } = G;
  wood(K, C.woodDark); K.cyl(x, 0, z, 0.05, 0.04, 2.6, 6);
  K.push(x, 2.3, z, 0, 0.1, 0.08, 0.75);
  K.mat(C.red, 'cloth');
  K.grid(16, 3, (u, v) => { const a = u * TAU, r = 0.05 + v * 1.45; return [Math.cos(a) * r, 0.55 * (1 - v) - 0.05 * v * v, Math.sin(a) * r, 1]; }, { two: true, col: (u, v, i) => (i % 2 ? 0xc84a3a : 0xb8403a) });
  K.mat(0xf6e8d0, 'cloth'); K.grid(16, 1, (u, v) => { const a = u * TAU, t = 0.6 + v * 0.08, r = 0.05 + t * 1.45; return [Math.cos(a) * r, 0.55 * (1 - t) - 0.05 * t * t + 0.02, Math.sin(a) * r]; }, { n: () => [0, 1, 0] });
  wood(K, C.woodDark); for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU; K.rod([0, 0.5, 0], [Math.cos(a) * 1.5, -0.1, Math.sin(a) * 1.5], 0.012, 0.012, 3, { top: false }); }
  gold(K); K.ball(0, 0.6, 0, 0.08, 0.08, 0.08, 8, 5);
  K.pop();
}

// [x, z, r, palette]
const ISLES = [[-8.3, -10.6, 1.0, BLOOMS.rose], [8.4, -10.4, 0.9, BLOOMS.violet], [-7.5, -18.0, 0.8, BLOOMS.blush], [7.5, -18.0, 0.8, BLOOMS.sun]];

export function buildBower(G, fx) {
  const { K, L, F } = G, fish = [];
  arbor(G, fx);
  for (const p of POOLS) pool(G, p, fx, fish);

  // beds flanking the arbor, each with a cherry tree
  const trees = [[-7.2, -21.3], [7.2, -21.3]];
  flowerBed(G, BEDS[0], [[2, BLOOMS.blush], [0, BLOOMS.white], [7, BLOOMS.rose]], { skip: trees.map(([x, z]) => [x, z + 0.3, 0.6]) });
  flowerBed(G, BEDS[1], [[2, BLOOMS.blush], [1, BLOOMS.sun], [7, BLOOMS.rose]], { skip: trees.map(([x, z]) => [x, z + 0.3, 0.6]) });
  trees.forEach(([x, z], i) => G.plant('blossom', x, 0.2, z, 0.58, i));
  // rainbow drifts in front of the arbor beds
  for (const sd of [-1, 1]) for (let i = 0; i < 7; i++) {
    const x = sd * (3.5 + i * 0.8);
    for (let k = 0; k < cnt(4, 2); k++) blossom(K, x + K.rnd(-0.3, 0.3), 0.62 + K.rnd(0, 0.15), -20.75 + K.rnd(-0.1, 0.2), 0.13, RAINBOW[i], [0, 1, 0.5]);
  }
  flowerBed(G, BEDS[2], [[4, BLOOMS.violet], [3, BLOOMS.sky], [0, BLOOMS.white]]);
  flowerBed(G, BEDS[3], [[5, BLOOMS.rose], [1, BLOOMS.sun], [0, BLOOMS.white]]);
  bamboo(G, -14.5, 0.2, -12.4, 7, 3.8, 0.35);
  bamboo(G, 14.5, 0.2, -10.2, 6, 3.6, 0.35);

  for (const [x, z] of LANTERNS) {
    const l = toro(K, x, 0, z, 0.95);
    fx.halo(l[0], l[1], l[2] + 0.3, 0.9, 1, 0.5);
    for (let i = 0; i < 5; i++) { const a = i * 1.26; F.mat(F.vary(C.moss, 0.1), 'leaf'); F.ball(x + Math.cos(a) * 0.45, 0, z + Math.sin(a) * 0.45, 0.25, 0.12, 0.22, 7, 3); }
    L.fern(x + Math.sign(x) * 0.5, 0, z - 0.2, 0.55);
  }

  // kerb around the dais
  const n = 40;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU, x = DAIS.x + Math.cos(a) * (DAIS.r + 0.08), z = DAIS.z + Math.sin(a) * (DAIS.r + 0.08);
    if (pathD(x, z) < 1.1 || z < -HZ + 2.3) continue;
    F.mat(F.vary(C.stoneDark, 0.08), 'stone', S.moss); F.rbox(x, 0.03, z, 0.5, 0.1, 0.2, 0, -a + HP, 0, { b: 0.03 });
  }

  // tea corner on the east lawn
  redParasol(G, 10.6, -12.2);
  wood(K, C.woodDark);
  for (const sx of [-0.8, 0.8]) for (const sz of [-0.25, 0.25]) K.box(10.2 + sx, 0.22, -11.6 + sz, 0.1, 0.44, 0.1, { b: 0.01 });
  wood(K, C.woodLight); K.box(10.2, 0.44, -11.6, 2.1, 0.06, 0.8, { b: 0.02 });
  K.mat(0xb83c40, 'cloth'); K.box(10.2, 0.49, -11.6, 1.9, 0.05, 0.82, { b: 0.02 }); K.box(10.2, 0.4, -11.19, 1.9, 0.2, 0.03, { b: 0 });
  K.mat(0x3a3038, 'plain', S.enamel); K.cyl(10.6, 0.51, -11.6, 0.18, 0.18, 0.02, 12, { b: 0 });
  K.mat(0x5a7a60, 'plain', S.enamel); K.ball(10.6, 0.62, -11.6, 0.1, 0.09, 0.1, 10, 6);

  // stone basin with a bamboo spout on the west lawn
  const bx = -10.8, bz = -11.8;
  K.mat(C.stoneCool, 'stone', S.moss); K.lathe(bx, 0, bz, [[0.6, 0, 0.7], [0.65, 0.3], [0.58, 0.55], [0.4, 0.58], [0.36, 0.45, 0.6]], 12);
  K.mat(0x2a7888, 'plain', S.water); K.lathe(bx, 0.5, bz, [[0.38, 0], [0, 0]], 12);
  K.mat(C.bamboo, 'plain', S.enamel);
  K.cyl(bx - 0.9, 0, bz - 0.5, 0.06, 0.06, 1.2, 8); K.rod([bx - 0.95, 1.0, bz - 0.53], [bx - 0.25, 0.9, bz - 0.14], 0.045, 0.045, 8);
  fx.jet([bx - 0.25, 0.88, bz - 0.14], [bx, 0.5, bz], 0.05, 0.025, { drops: 5, churn: 0, rows: 8 });
  wood(K, C.bambooDry); K.rod([bx - 0.3, 0.6, bz + 0.3], [bx + 0.5, 0.6, bz + 0.1], 0.015, 0.015, 4); K.cyl(bx - 0.3, 0.57, bz + 0.3, 0.06, 0.06, 0.08, 8);
  for (let i = 0; i < 9; i++) { const a = i * 0.7; rock(F, bx + Math.cos(a) * 0.85, -0.08, bz + Math.sin(a) * 0.85, 0.2, { sy: 0.6, idx: 1 }); }
  L.fern(bx - 0.9, 0, bz + 0.6, 0.8); L.fern(bx + 0.3, 0, bz - 1.0, 0.7);
  shrub(G, bx - 1.5, 0, bz - 0.9, 0.7, BLOOMS.violet, { n: 8 });

  // island beds of azaleas and stones on either lawn
  for (const [x, z, r, pal] of ISLES) {
    shrub(G, x, 0, z - 0.1, r * 0.75, pal, { n: 9, roses: true });
    shrub(G, x + r * 0.75, 0.05, z + 0.35, r * 0.5, BLOOMS.white, { n: 5, pal: 'warm' });
    shrub(G, x - r * 0.7, 0.05, z + 0.4, r * 0.45, pal, { n: 5 });
    rock(K, x - r * 0.6, 0, z - 0.5, 0.45, { sy: 1.3, idx: 2 });
    rock(K, x + 0.1, 0, z + r * 0.85, 0.3, { sy: 0.6, idx: 1 });
    for (let i = 0; i < 4; i++) { const a = i * 1.57 + 0.8; G.plant('flowers', x + Math.cos(a) * r * 1.25, 0, z + Math.sin(a) * r * 1.1, 0.8, undefined, pal === BLOOMS.sun ? 1 : pal === BLOOMS.violet ? 4 : 2); }
  }

  // drifts of low flowers across the lawn
  const drifts = [[-6.2, -10.4, 2], [-12.3, -14.6, 7], [-6.0, -19.6, 0], [6.4, -10.2, 1], [12.4, -14.6, 5], [6.0, -19.6, 2], [-4.2, -10.0, 7], [4.3, -10.0, 7], [12.3, -10.0, 6], [-12.6, -9.8, 4]];
  for (const [x, z, t] of drifts) for (let i = 0; i < cnt(3, 2); i++) {
    const px = x + Math.cos(i * 2.3) * 0.7, pz = z + Math.sin(i * 2.3) * 0.5;
    if (!nearKeep(px, pz, 1.8) && pathD(px, pz) > 1.3) G.plant('flowers', px, 0, pz, 0.85, undefined, t);
  }
  for (let i = 0; i < cnt(70, 20); i++) {
    const x = K.rnd(-13.5, 13.5), z = K.rnd(-20, -9);
    if (poolD(x, z) < 1.5 || (Math.abs(x) > 8.8 && z < -15.8) || Math.hypot(x - DAIS.x, z - DAIS.z) < DAIS.r + 1.8 || pathD(x, z) < 1.3 || nearKeep(x, z, 1.5)) continue;
    L.grass(x, 0, z, K.rnd(0.3, 0.5));
  }
  return water(fx, fish);
}

/** Colliders for the freestanding pieces above: [x, z, r] or [x, z, hw, hd]. */
export const BOWER_COLS = [...ISLES.map(([x, z, r]) => [x, z, r * 0.85]), [10.2, -11.6, 1.0, 0.4], [10.6, -12.2, 0.15], [-10.8, -11.8, 0.7], [-11.7, -12.3, 0.2], [-12.3, -12.7, 0.6]];

/** Cells the hedges seal off become little display gardens. */
export function buildCourts(G) {
  const { K, L } = G;
  for (const c of CELLS) {
    if (c.open.length) continue;
    const { x, z } = c;
    rock(K, x - 0.3, 0, z - 0.5, 0.8, { sy: 1.2, idx: 2 });
    rock(K, x + 0.6, 0, z - 0.2, 0.55, { sy: 0.8, idx: 0 });
    rock(K, x - 1.1, 0, z + 0.1, 0.4, { sy: 0.7, idx: 1 });
    niwaki(G, x + 0.9, 0, z - 1.0, 1.0, Math.PI * 0.9);
    shrub(G, x - 1.3, 0, z - 1.3, 0.75, BLOOMS.rose, { roses: true, n: 9 });
    shrub(G, x + 1.4, 0, z + 0.8, 0.6, BLOOMS.sun, { n: 7 });
    shrub(G, x - 0.2, 0, z + 0.7, 0.5, BLOOMS.blush, { n: 6 });
    L.fern(x - 1.4, 0, z + 1.1, 0.9);
    for (let i = 0; i < 6; i++) { const a = i * 1.05; G.plant('flowers', x + Math.cos(a) * 1.6, 0, z + Math.sin(a) * 1.6, 0.9, undefined, i % 2 ? 7 : 0); }
  }
}
