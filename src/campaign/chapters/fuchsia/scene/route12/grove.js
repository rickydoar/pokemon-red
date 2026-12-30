import * as THREE from 'three';
import { FX, curve, sag } from '../../../../../hd/town/kit.js';
import { TILE } from '../../../../../hd/nature/atlas.js';
import { along } from '../../../../geo.js';
import { createShafts } from '../../../../../hd/world/env/shafts.js';
import { driftingPetals } from '../../../../../hd/world/regions/cerulean/nature.js';
import { stoneLantern } from '../../../../../hd/world/regions/cerulean/route.js';
import { shrine } from '../../../../../hd/world/trails/pallet/props.js';
import { log, stump, mushrooms } from '../../../../../hd/world/regions/viridian/props.js';
import { SITES } from '../../layout/route12.js';
import { HP, TAU, count, face, armTo } from './ctx.js';
import { curtain } from './edges.js';
import { leeks, bigShroom, spire, cattails, lampString } from './props.js';
import { butterflies } from './life.js';

// Whispering Grove: a curtain of leaves hides the way in, and a quiet glade waits beyond.

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const BLOSSOM = [0xff8ac0, 0xffc0dc, 0xfff4f0], VIOLET = [0xb48cff, 0xd0b0ff, 0x8ab0ff];
const BARK = 0x7a5c48;

/** Two trunks leaning together over the path, hung with vines. Spans local X. */
function rootArch(B, x, z, ry, hw, h, o = {}) {
  const y = B.h(x, z), K = B.K(x, z), F = B.L(x, z), c = Math.cos(ry), s = Math.sin(ry);
  const W = (a, b, up) => [x + a * c + b * s, y + up, z - a * s + b * c];
  K.push(x, y, z, ry);
  for (const q of [-1, 1]) {
    const pts = curve([[q * (hw + 0.5), -0.6, 0.2 * q], [q * (hw + 0.2), h * 0.45, -0.2 * q], [q * hw * 0.7, h * 0.9, 0.1], [0, h, 0.25 * q], [-q * hw * 0.4, h * 0.95, 0.3 * q]], 12);
    K.mat(K.vary(BARK, 0.08), 'wood'); K.tube(pts, (t) => 0.55 - t * 0.38, 8, { k: (t) => 0.7 + t * 0.35 });
    for (let i = 0; i < 4; i++) { const a = i * 1.6 + q; K.tube([[q * (hw + 0.4), 0.8, 0], [q * (hw + 0.4) + Math.cos(a) * 0.9, 0.2, Math.sin(a) * 0.9], [q * (hw + 0.4) + Math.cos(a) * 1.7, -0.3, Math.sin(a) * 1.7]], (t) => 0.3 - t * 0.22, 6); }
    K.tube(curve([[q * hw * 0.8, h * 0.8, 0], [q * (hw + 1), h + 0.8, 0.6 * q], [q * (hw + 2), h + 1.4, q]], 6), (t) => 0.2 - t * 0.14, 5);
    K.mat(0x78a848, 'leaf', FX.leaf); K.ball(q * (hw + 0.3), 0.5, 0.3, 0.5, 0.3, 0.45, 8, 4, { wob: 0.25 });
  }
  K.pop();
  for (let i = 1; i <= 7; i++) {
    const t = i / 8, a = (t * 2 - 1) * (hw + 1.2), up = h * (1 - 0.25 * (t * 2 - 1) ** 2) + 0.5;
    const p = W(a, (i % 2 ? 0.4 : -0.4), up);
    F.topiary(p[0], p[1] + 0.2, p[2], 1.0, { h: 0.65, pal: o.pal ?? 7, flowers: o.flowers, every: 4, bs: 0.36, size: 0.7 });
  }
  const a = W(-hw, 0, 0), b = W(hw, 0, 0);
  curtain(F, [a[0], a[2]], [b[0], b[2]], (t) => y + h * (1 - 0.3 * (t * 2 - 1) ** 2), (t) => (o.drop ?? 1.2) + Math.abs(t * 2 - 1) ** 3 * 1.5, { flowers: o.flowers, gap: o.gap ?? 0, dens: o.dens ?? 1 });
  if (o.pods) {
    for (let i = 0; i < 5; i++) {
      const t = (i + 0.5) / 5, p = W((t * 2 - 1) * hw * 0.8, 0.3, h * (1 - 0.2 * (t * 2 - 1) ** 2) - 0.2), l = 0.5 + (i % 3) * 0.3;
      K.mat(0x4a6a3a); K.rod(p, [p[0], p[1] - l, p[2]], 0.015, 0.015, 3);
      K.mat(i % 2 ? 0x40c8b8 : 0x9080e0, 'plain', FX.glow); K.ball(p[0], p[1] - l - 0.15, p[2], 0.12, 0.18, 0.12, 8, 5);
      B.glow(p[0], p[1] - l - 0.15, p[2], 0.9, i % 2 ? [0.04, 0.16, 0.14] : [0.1, 0.07, 0.18]);
    }
  }
}

/** Hanging wisteria clusters. */
function wisteria(K, x, y, z, len, col) {
  K.phase = K.R(); K.swayFn = (a, b) => Math.max(0, (y - b) / len) * 0.08;
  const n = Math.max(4, Math.round(len / 0.14));
  K.mat(col, 'plain', FX.leaf);
  for (let i = 0; i < n; i++) { const t = i / n, r = 0.16 * (1 - t * 0.8); K.ball(x + Math.sin(i * 2.4) * r * 0.5, y - t * len, z + Math.cos(i * 2.4) * r * 0.5, r, r * 0.9, r, 5, 3, { ao: 0.2, top: 0.2 }); }
  K.swayFn = null;
}

export function buildGrove(B) {
  const { def: D } = B, T = D.trails.find((t) => t.kind === 'hidden'), [gx, gz] = SITES.grove, [px, pz, prx, prz] = SITES.pond;
  const onTrail = (t) => along(T.pts, t, 0);
  // find where the trail leaves the lane
  let t0 = 0; while (t0 < 1 && D.open.d(onTrail(t0).x, onTrail(t0).z) < 1.2) t0 += 0.01;
  const e = onTrail(t0), F = B.L(e.x, e.z), y = B.h(e.x, e.z);

  // ---- the leafy screen ----
  // bushes crowd both sides of the gap and a bough overhead trails a curtain of leaves
  const side = (p, o) => { const q = along(T.pts, p, o); return [q.x, q.z]; };
  for (const s of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      const [x, z] = side(t0, s * (2.6 + i * 1.1)), yy = B.h(x, z);
      F.topiary(x, yy + 0.9 + (i % 2) * 0.3, z, 1.25 - i * 0.1, { h: 1.3, pal: 7, size: 0.7 });
      B.take(x, z, 1.2);
    }
    const [x, z] = side(t0 + 0.08, s * 3.6); B.plant('tree', x, z, 1.05, { space: 2 });
    const [bx, bz] = side(t0, s * 1.9); B.plant('fern', bx, bz, 1.5); B.plant('bush', bx + s * 0.5, bz - 0.6, 1.1);
  }
  {
    const K = B.K(e.x, e.z), a = side(t0, -4.5), b = side(t0, 4.5), m = [e.x, e.z];
    K.mat(BARK, 'wood'); K.tube(curve([[a[0], y + 2.2, a[1]], [m[0], y + 3.5, m[1]], [b[0], y + 2.6, b[1]]], 10), (t) => 0.3 - t * 0.12, 7);
    for (let i = 0; i <= 6; i++) { const t = i / 6; F.topiary(a[0] + (b[0] - a[0]) * t, y + 3.0 + Math.sin(t * Math.PI) * 0.8, a[1] + (b[1] - a[1]) * t, 1.2, { h: 0.85, pal: 7, size: 0.75 }); }
    const c0 = side(t0, -2.6), c1 = side(t0, 2.6);
    curtain(F, c0, c1, (t) => y + 3.0 + Math.sin(t * Math.PI) * 0.4, 2.3, { dens: 1.8, gap: 0.45 });
    const d0 = side(t0 + 0.05, -2.4), d1 = side(t0 + 0.05, 2.4);
    curtain(F, d0, d1, y + 3.1, 1.9, { dens: 1.2, gap: 0.5 });
    // long vine strips for depth
    F.L.pal = 7;
    for (let i = 0; i < count(10); i++) {
      const o = (i / count(10) - 0.5) * 5, [x, z] = side(t0 + 0.02, o), l = 1.2 + B.rnd(0, 1.1) - (Math.abs(o) < 0.7 ? 0.6 : 0);
      F.L.card(V(x, y + 3.2 - l / 2, z), V(0, 0.6, 1).normalize(), l, 0, TILE.vine, { ph: B.roll(), sw: 0.08, ao: 0.9, bend: 0.2, aspect: 0.6 });
    }
  }
  // one telltale leek and a few petals at the gap
  { const [x, z] = side(t0 - 0.06, 2.3); B.put(x, z, 0, (K) => leeks(K, 3, 1.0), { space: 0.3 }); }

  // ---- the way in ----
  for (let t = t0 + 0.06; t < 0.62; t += 0.035) for (const s of [-1, 1]) {
    const w = 1.8 + Math.max(0, t - 0.42) * 14, [x, z] = side(t, s * (w + B.rnd(1.0, 1.8)));
    if (!B.free(x, z, 0.5) || B.walk(x, z) < 0.2) continue;
    const r = B.roll();
    if (r < 0.25) B.plant('bush', x, z, B.rnd(0.9, 1.2), { space: 1 });
    else if (r < 0.75) B.plant('fern', x, z, B.rnd(1.1, 1.7), { space: 0.6 });
    else B.plant('glowshroom', x, z, B.rnd(1.2, 1.8), { space: 0.5 });
  }
  // stepping stones appear only once inside
  for (let t = t0 + 0.1; t < 0.8; t += 0.06) {
    const p = along(T.pts, t, B.rnd(-0.3, 0.3));
    B.plant('flagstones', p.x, p.z, 1.1, { variant: 0 });
    B.mow(p.x, p.z, 0.5, 0.5, 0, 0); B.take(p.x, p.z, 0.9);
  }
  { const p = onTrail(0.5); rootArch(B, p.x, p.z, p.fwd, 4.6, 6.4, { flowers: VIOLET, pods: true, drop: 0.8, gap: 0.7, dens: 0.6 }); }

  // ---- the glade ----
  const around = (a, r) => [gx + Math.cos(a) * r, gz + Math.sin(a) * r];
  const inPond = (x, z, m = 1) => Math.hypot((x - px) / (prx + m), (z - pz) / (prz + m)) < 1;
  const entry = Math.atan2(0.7, 0.7), nearEntry = (a) => Math.abs(Math.atan2(Math.sin(a - entry), Math.cos(a - entry))) < 0.75;

  // an ancient tree watches over the far side
  { const [x, z] = around(-1.75, 12.5); B.plant('ancient', x, z, 0.85, { space: 5 }); }
  for (const [a, r, k, s] of [[-0.85, 11.5, 'blossom', 1.15], [-2.35, 12, 'blossom', 1.1], [2.2, 11, 'blossom', 1.2], [1.75, 12, 'birch', 1.0], [-2.6, 21, 'willow', 1.1], [3.0, 21, 'willow', 1.0], [0.0, 13, 'birch', 1.1], [-1.25, 16, 'canopy', 0.9], [2.5, 19, 'canopy', 1], [-2.2, 19, 'canopy', 1]]) {
    const [x, z] = around(a, r); if (!inPond(x, z, 1.5)) B.plant(k, x, z, s, { space: 2.5 });
  }
  { const [x, z] = around(-0.25, 9.3); B.put(x, z, face(x, z, gx, gz), (K, C) => shrine(C), { space: 2.4 }); B.glow(x, B.h(x, z) + 1.3, z, 2.2, [0.05, 0.14, 0.08], 10); }
  for (const a of [-0.62, 0.12]) { const [x, z] = around(a, 8.2); B.put(x, z, 0, (K) => stoneLantern(K), { space: 0.7 }); B.glow(x, B.h(x, z) + 1.4, z, 1.2, [0.16, 0.09, 0.03]); }

  // pond with lilies and a mossy spring
  for (let i = 0; i < count(12); i++) { const a = B.rnd(0, TAU), r = B.rnd(0.2, 0.65); B.plant('lily', px + Math.cos(a) * prx * r, pz + Math.sin(a) * prz * r, B.rnd(0.9, 1.4), { y: B.wy + 0.03 }); }
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * TAU, x = px + Math.cos(a) * (prx + 0.6), z = pz + Math.sin(a) * (prz + 0.6);
    if (B.walk(x, z) < 0.3) continue;
    if (Math.cos(a - 0.4) > 0.6 && i % 2) continue; // keep the near bank open
    if (i % 3 === 0) { const g = B.h(x, z); B.rocks.block(x, z, g - 0.6, g + B.rnd(0.3, 0.7), B.rnd(0.5, 0.9), { ground: g, moss: 0.8 }); }
    else if (i % 3 === 1) B.plant('reeds', x, z, B.rnd(0.9, 1.3));
    else if (i % 6 === 2) B.put(x, z, 0, (K) => cattails(K, 5, 1.5));
  }
  {
    const sx = px - prx - 1.2, sz = pz - 1, g = B.h(sx, sz);
    B.rocks.block(sx, sz, g - 1, g + 2.6, 2, { ground: g, moss: 0.9, tilt: 0.05 });
    B.rocks.block(sx + 0.6, sz + 2.4, g - 1, g + 1.5, 1.5, { ground: g, moss: 0.9 });
    B.rocks.block(sx + 0.8, sz - 2.3, g - 1, g + 1.8, 1.4, { ground: g, moss: 0.9 });
    B.plant('fern', sx, sz, 1.6, { y: g + 2.4 });
    B.put(sx + 0.6, sz + 2.4, 0, (K) => bigShroom(K, 0.9, 0.55, 0x50c8c0, true), { y: g + 1.3, space: 0 });
    B.glow(sx + 0.6, g + 2.2, sz + 2.4, 1.6, [0.04, 0.16, 0.15], 8);
    B.take(sx, sz, 3.5);
  }
  B.take(px, pz, prx + 2); B.take(gx - 7, gz - 3, 3.5);

  // Farfetch'd's leek patch
  for (const [a, r] of [[-1.3, 7.6], [-1.55, 8.4], [-1.15, 8.8], [-1.8, 7.8], [1.85, 8.0]]) { const [x, z] = around(a, r); B.put(x, z, a, (K) => leeks(K, 7, 1.4), { space: 0.8 }); }
  { const [x, z] = around(2.2, 8.8); B.put(x, z, armTo(x, z, gx, gz) + HP, (K) => { log(K, 3.4, 0.4); mushrooms(K, 0.6, 0, 0.6, 1.3); }, { space: 1.8 }); }
  { const [x, z] = around(1.6, 8.6); B.put(x, z, 0, (K) => stump(K, 0.6), { space: 1 }); }

  // great mushrooms and flower spires
  for (const [a, r, h, c, gl] of [[-2.15, 9.8, 1.5, 0x50c8c0, true], [-2.0, 10.6, 0.9, 0x50c8c0, true], [2.0, 9.6, 1.6, 0x9a80e8, true], [2.15, 10.4, 1.0, 0x9a80e8, true], [-1.0, 9.8, 1.0, 0xe0503a, false], [2.55, 9.2, 0.9, 0xf09040, false]]) {
    const [x, z] = around(a, r); if (inPond(x, z, 0.5)) continue;
    B.put(x, z, a, (K) => bigShroom(K, h, h * 0.65, c, gl), { space: 1 });
    if (gl) B.glow(x, B.h(x, z) + h, z, h * 1.3, c === 0x50c8c0 ? [0.04, 0.16, 0.15] : [0.1, 0.07, 0.18], 6);
  }
  for (let i = 0; i < count(26); i++) {
    const a = B.rnd(0, TAU), [x, z] = around(a, B.rnd(7.3, 10));
    if (nearEntry(a) || inPond(x, z, 2.5) || !B.free(x, z, 0.3)) continue;
    B.put(x, z, 0, (K) => spire(K, B.rnd(0.9, 1.5), B.pick([...VIOLET, ...BLOSSOM])), { space: 0.3 });
  }
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * TAU + 0.2, [x, z] = around(a, 9.6 + (i % 2));
    if (nearEntry(a) || inPond(x, z, 3) || !B.free(x, z, 0.6)) continue;
    B.L(x, z).topiary(x, B.h(x, z) + 0.5, z, 1.0, { h: 0.8, pal: 7, flowers: i % 2 ? BLOSSOM : VIOLET, every: 3, bs: 0.36 }); B.take(x, z, 1);
  }
  for (let i = 0; i < count(60); i++) {
    const a = B.rnd(0, TAU), r = B.rnd(5, 11), [x, z] = around(a, r);
    if (!B.free(x, z, 0.5) || !B.clear(x, z, 2.5) || inPond(x, z, 2.5) || Math.abs(Math.atan2(Math.sin(a + 2.75), Math.cos(a + 2.75))) < 0.45) continue;
    const k = B.roll();
    if (k < 0.6) B.plant('flowers', x, z, B.rnd(0.9, 1.4), { tint: B.pick([2, 3, 4, 7, 0]), space: 0.6 });
    else if (k < 0.8) B.plant('fern', x, z, B.rnd(0.9, 1.4), { space: 0.6 });
    else if (k < 0.88 && r > 7.5) B.plant('monstera', x, z, 1.1, { variant: 0, space: 0.8 });
    else B.plant('glowshroom', x, z, B.rnd(0.9, 1.4), { space: 0.5 });
  }
  // a fairy ring on the glade floor
  for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU; B.plant('glowshroom', gx - 1 + Math.cos(a) * 2, gz + 2.5 + Math.sin(a) * 2, 0.5 + (i % 3) * 0.1, { variant: i % 2 }); }

  // wisteria and lanterns strung over the glade
  {
    const K = B.K(gx, gz), g = B.h(gx, gz), tops = [-2.3, -1.1, -0.1, 2.4].map((a) => {
      const [x, z] = around(a, 8.6), yy = B.h(x, z);
      K.mat(BARK, 'wood'); K.tube(curve([[x, yy - 0.4, z], [x + 0.2, yy + 2.5, z], [x, yy + 6, z - 0.1]], 6), (t) => 0.2 - t * 0.1, 6);
      B.L(x, z).clump(x, yy + 5.9, z, 0.8, VIOLET, { n: 8, nb: 4 });
      return [x, yy + 5.8, z];
    });
    for (const [i, j] of [[0, 1], [1, 3], [0, 2]]) {
      const A = tops[i], C = tops[j];
      K.mat(0x5a6a3a, 'wood'); K.tube(sag(A, C, 0.8, 12), 0.04, 4);
      for (let k = 1; k < 14; k++) {
        const t = k / 14, x = A[0] + (C[0] - A[0]) * t, yy = A[1] + (C[1] - A[1]) * t - 0.8 * 4 * t * (1 - t), z = A[2] + (C[2] - A[2]) * t;
        B.L(gx, gz).clump(x, yy, z, 0.4, null, { n: 4 });
        if (k % 2 || k % 3 === 0) wisteria(K, x, yy - 0.1, z, B.rnd(0.6, 1.2), B.pick([0xa880f0, 0xc0a0ff, 0xe8a0e0]));
      }
    }
    lampString(K, tops[1], tops[2], 0.6, 5, [0xffd890, 0xffa8c8]);
    B.glow(gx, g + 1.5, gz, 5, [0.03, 0.04, 0.02], 40);
    B.glow(px, B.wy + 1.2, pz, 3.5, [0.02, 0.06, 0.07], 20);
  }

  const g = B.h(gx, gz);
  const sh = createShafts([[gx, g - 0.5, gz, 3], [gx - 4, g - 0.5, gz + 3, 1.8], [gx + 3, g - 0.5, gz - 4, 2.2], [px, B.wy, pz, 2.4], [gx + 5, g - 0.5, gz + 6, 1.5]], { color: [0.2, 0.19, 0.1], length: 24 });
  B.root.add(sh.object); B.shafts = sh;
  B.root.add(driftingPetals(gx, gz, 18));
  B.object(butterflies([[gx, g, gz, 6, 10], [px, B.wy + 0.5, pz, 4, 5]], [0xfff0a0, 0xc0a0ff, 0x90e0ff, 0xffa0d0]));
}
