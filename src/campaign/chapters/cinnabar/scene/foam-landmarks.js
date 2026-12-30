import * as THREE from 'three';
import { lerp, smooth } from '../../../../core.js';
import { FX, rgb, mix } from '../../../../hd/town/kit.js';
import { crystal, cluster } from '../../../../hd/cave/forms.js';
import * as P from '../../../../hd/cave/props.js';
import { FOAM } from '../layout/seafoam.js';
import { ICE, GEM, V, seg, dress, body, icicle, spike, pillar, drift, lump, slab, seracs, frozenFall, arch, blade } from './foam-forms.js';
import { WATER_Y, MOUTH_Z, PITS, PIT_R, FALL_X, OUT_X, channelD } from './foam-shape.js';
import { FALL_TOP, ROCKS } from './foam-torrent.js';
import { count, seaView, aurora } from './foam-fx.js';

// Hand-placed set pieces of the Seafoam cavern.

const T = FOAM.torrent;

/** Finds where a fall poured from (x,z) toward the wall along (dx,dz) should hang. */
function fall(C, x, z, dx, dz, top, w, o = {}) {
  const S = C.S, l = Math.hypot(dx, dz); dx /= l; dz /= l;
  const hits = [];
  for (const y of [2, top * 0.5, top * 0.8]) for (const s of [-0.3, 0, 0.3]) { const ox = x - dz * s * w, oz = z + dx * s * w; const [a, b] = S.cast(ox, y, oz, dx, dz); hits.push(Math.hypot(a - ox, b - oz)); }
  hits.sort((a, b) => a - b);
  const near = hits[3] + 0.2;
  const px = x + dx * near, pz = z + dz * near, foot = Math.max(0, S.floor(px - dx * 2, pz - dz * 2));
  const f = frozenFall(C.ice, C.R, px, pz, top, foot, w, -dx, -dz, o);
  // the lip is bedded in the wall
  lump(C.ice, C.R, px + dx * 2.6, top - 0.4, pz + dz * 2.6, w * 0.7, 1.4, 2.8, ICE.blue, { rot: Math.atan2(dx, dz), snow: 0.9 });
  lump(C.ice, C.R, px + dx * 2.8, top * 0.45, pz + dz * 2.8, w * 0.75, top * 0.6, 2.6, ICE.deep, { rot: Math.atan2(dx, dz), snow: 0.5, flow: 0.6 });
  for (const s of [-1, 1]) seracs(C.ice, C.R, px - dz * s * (w * 0.7 + 1.4) + dx * 1.2, foot, pz + dx * s * (w * 0.7 + 1.4) + dz * 1.2, top * 0.8, 1.3, dx, dz, { n: 2 });
  const col = o.light || 0x50b8ff;
  C.lightAt(f.x - dx, foot + 3, f.z - dz, col, 1.5, 8 + w * 1.8);
  C.lightAt(px - dx * 3, top * 0.7, pz - dz * 3, col, 1.0, 6 + w);
  C.halo(f.x, foot + 1.5, f.z, w * 1.2, col, 0.16);
  C.mist(f.x, foot + 0.6, f.z, w * 1.3, col, 0.1);
  C.refl.push({ x: px - dx, y: top * 0.5, z: pz - dz, col, size: w, k: 0.8 });
  for (let i = 0; i < count(16); i++) C.flake(px - dx * 2.2 - dz * C.r(-0.5, 0.5) * w, foot + C.r(0.5, top - foot), pz - dz * 2.2 + dx * C.r(-0.5, 0.5) * w, 0.6, 0xc0e8ff, { s: 0.05, k: 2.5, star: true, speed: 0.15 });
  C.claim(px, pz, w + 1.5); C.claim(f.x, f.z, w * 0.7);
  return f;
}

function hero(C, x, z, size, col, dir, o = {}) {
  const y = Math.max(C.S.floor(x, z), -0.1);
  C.collide(x, z, size * 0.35);
  return C.gemsAt(x, y + 0.1, z, size, col, dir, { n: 11, ...o });
}

// ---------- entrance ----------
function entrance(C, extra) {
  const { R, ice } = C, z = MOUTH_Z;
  const door = seaView(C.U, 22, 16); door.position.set(0, 4.5, z + 1); door.rotation.y = Math.PI; extra.push(door);
  for (const k of [-1, 1]) {
    slab(ice, R, k * 5.2, -0.5, z - 1.5, 2, 9, 2.2, { rot: 0, taper: 0.8, lean: [-k * 0.1, 0] });
    slab(ice, R, k * 4.4, -0.5, z - 0.5, 1.3, 3 + C.r(0, 1.5), 1.4, { lean: [-k * 0.1, 0] });
  }
  lump(ice, R, 0, 8.6, z - 1.2, 6.5, 2.2, 2.6, ICE.blue, { rot: 0 });
  for (let i = 0, n = count(22); i < n; i++) { const x = C.r(-4.5, 4.5), l = C.r(0.5, 1.8) + Math.abs(x) * 0.3; icicle(ice, x, 6.9 - Math.abs(x) * 0.15, z - 2.5 + C.r(-0.5, 0.5), l, 0.08 + l * 0.07, { glow: 0.7, col: ICE.cyan, top: ICE.white }); }
  C.lightAt(0, 3.5, z - 3, 0xffe8c8, 3.2, 18);
  C.lightAt(0, 3, z - 12, 0xffe4c0, 1.3, 13);
  C.lightAt(0, 3, 44, 0xffe0c0, 0.45, 11);
  C.halo(0, 3.5, z - 3, 7, 0xffe8c8, 0.2);
  C.beamL.push({ a: [0.5, 6, z], b: [0, 0.3, z - 20], r0: 3, r1: 4.8, col: 0xffe6c0, k: 0.08, fade: 0.8 });
  C.beamL.push({ a: [-2, 6.5, z], b: [-2.5, 0.3, z - 15], r0: 0.8, r1: 1.6, col: 0xffe6c0, k: 0.07, fade: 0.8 });
  for (let i = 0; i < count(60); i++) C.mote(C.r(-3, 3), C.r(0.5, 5), C.r(46, 60), 0xfff0d0, { rise: 1, drift: 0.8, k: 1.6 });

  // the guide's camp
  P.tent(C, 12.5, 43, -1.9, 0xe8643c);
  const v0 = C.small.n; P.campfire(C, 10.2, 39.6); dress(C.small, v0, { snow: 0.3, flow: -1 });
  P.supplies(C, 13.8, 38.6, -1.2);
  P.lampPost(C, 8.6, 45.6, Math.PI);
  P.lampPost(C, -5.2, 49.5, 0);
  // snow on the tent ridge and a sled
  const K = C.K;
  K.at(9.6, 0, 44.6, 0.5, () => {
    K.mat(0xb07040, 'wood'); for (let i = -2; i <= 2; i++) K.box(i * 0.16, 0.35, 0, 0.13, 0.05, 1.6);
    K.mat(0xc83a30, 'plain', FX.gloss); for (const s of [-0.3, 0.3]) K.tube([[s, 0.05, -0.9], [s, 0.05, 0.7], [s, 0.25, 1.05], [s, 0.5, 0.95]], 0.03, 5);
    K.mat(0x7c4c34, 'wood'); for (const s of [-0.3, 0.3]) for (const q of [-0.5, 0.5]) K.box(s, 0.2, q, 0.05, 0.3, 0.06);
    K.mat(0x4a7ab0, 'cloth'); K.box(0, 0.6, -0.2, 0.6, 0.45, 0.8, { b: 0.12 });
    K.mat(0xeef4ff); K.ball(0, 0.84, -0.2, 0.3, 0.08, 0.4, 8, 4);
  });
  for (const [x, zz] of [[-5.2, 49.5], [8.6, 45.6]]) drift(ice, x, 0, zz, 0.8, 0.3, 0.7);
  C.claim(12, 41.5, 5.5); C.claim(-5.2, 49.5, 1.5);

  fall(C, -12, 42, -1, -0.25, 8, 3.6);
  hero(C, -15.5, 46.5, 2.6, GEM.ice, [0.5, 1, -0.4], { alt: GEM.silver });
  hero(C, -10.5, 37, 1.8, GEM.azure, [0.5, 1, 0.3]);
}

// ---------- the great pillar ----------
function greatPillar(C) {
  const { S } = C, [x, z, r] = FOAM.pillar, M = C.solid, top = S.ceil(x, z) + 1.5;
  const prof = (t) => r * (0.5 + 0.55 * Math.pow(1 - t, 6) + 0.75 * Math.pow(t, 5)) * (1 + 0.04 * Math.sin(t * 40));
  body(M, (t) => V(x + Math.sin(t * 3) * 0.3, -0.5 + t * (top + 0.5), z), prof, ICE.blue,
    { top: ICE.cyan, sides: seg(48, 24), rings: seg(40, 20), len: top, flute: 0.1, flutes: 11, twist: 1.4, rough: 0.14, snow: 0.6, flow: 1, glow: (t) => 0.25 + 0.6 * Math.exp(-(((t - 0.3) / 0.22) ** 2)), ao: (t) => 0.75 + 0.3 * Math.sin(t * Math.PI) });
  // spiralling buttress ribs
  const ribs = 7;
  for (let i = 0; i < ribs; i++) {
    const a0 = (i / ribs) * 6.283, h = top * C.r(0.75, 1);
    body(M, (t) => { const a = a0 + t * 1.5, d = prof(t) * 0.98 + 0.2 + Math.pow(1 - t, 5) * 0.6; return V(x + Math.cos(a) * d, -0.5 + t * h, z + Math.sin(a) * d); },
      (t) => (0.55 + 0.5 * Math.pow(Math.abs(t * 2 - 1), 3)) * (1 + 0.12 * Math.sin(t * 50 + i)), ICE.cyan, { top: ICE.pale, sides: seg(10, 6), rings: seg(30, 14), len: h, glow: 0.5, flow: 1, snow: 0.5, ao: () => 1.05 });
  }
  // collars of icicles
  for (const [t, n] of [[0.42, 34], [0.68, 40]]) {
    const y = t * top, d = prof(t);
    body(C.ice, (q) => V(x, y - 0.6 + q * 1.6, z), (q) => d * (0.9 + 0.55 * Math.sin(q * Math.PI) ** 0.7), ICE.cyan, { top: ICE.pale, sides: seg(36, 18), rings: 8, rough: 0.25, flute: 0.08, flutes: 13, snow: 0.9, glow: 0.4, ao: () => 1 });
    for (let i = 0, m = count(n); i < m; i++) { const a = (i / m) * 6.283 + C.r(0, 0.1), l = C.r(0.6, 2.8), q = d * 1.3; icicle(C.ice, x + Math.cos(a) * q, y, z + Math.sin(a) * q, l, 0.1 + l * 0.08, { col: ICE.cyan, top: ICE.white, glow: 0.6 }); }
  }
  // crown of crystals around the foot
  const n = 9;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * 6.283 + 0.35, ca = Math.cos(a), sa = Math.sin(a), big = i % 3 === 2, s = big ? 5 : C.r(2.2, 3.4);
    const d = r * 0.85;
    C.gemsAt(x + ca * d, 0.3, z + sa * d, s, i % 2 ? GEM.ice : GEM.azure, [ca * 0.45, 1, sa * 0.45], { n: big ? 9 : 6, alt: GEM.silver, power: big ? 1.6 : 0.8, reach: big ? 14 : 9, base: false });
    drift(C.ice, x + Math.cos(a + 0.35) * (d + 0.8), 0, z + Math.sin(a + 0.35) * (d + 0.8), 2.2, 0.8, 1.4, -a);
  }
  // crystals bursting from the shaft
  for (let i = 0; i < 6; i++) {
    const a = i * 1.05 + 0.9, y = 4 + (i % 3) * 2.6 + C.r(0, 1), d = prof(y / top) * 0.9;
    C.gemsAt(x + Math.cos(a) * d, y, z + Math.sin(a) * d, C.r(2.2, 3.4), i % 2 ? GEM.aqua : GEM.ice, [Math.cos(a), 0.7, Math.sin(a)], { n: 6, base: false, power: 1.2, reach: 12 });
  }
  C.lightAt(x, 6, z, 0x40a8ff, 2.2, 20, { through: true });
  C.halo(x, 6, z, 11, 0x40a0ff, 0.12);
  C.refl.push({ x, y: 6, z, col: 0x50b0ff, size: 8, k: 1 });
  C.shards(x, 9, z, 9, 10, 1.3, [GEM.ice, GEM.silver]);
  for (let i = 0; i < 6; i++) { const a = i * 1.05; C.mist(x + Math.cos(a) * 8, 0.6, z + Math.sin(a) * 8, 5, 0x70b8ff, 0.08); }
  C.claim(x, z, 9); C.block(x, z, r * 0.85);
}

// ---------- first hall ----------
function firstHall(C) {
  const { R } = C;
  fall(C, -20, 17, -1, -0.15, 12, 5.5, { tiers: 3 });
  hero(C, -23.5, 25.5, 5, GEM.ice, [0.5, 1, -0.2], { alt: GEM.azure });
  hero(C, -21, 9.5, 3.6, GEM.aqua, [0.5, 1, 0.5], { alt: GEM.ice });
  fall(C, 14, 9, 0.55, -1, 10, 4.2);
  hero(C, 21, 13, 4.2, GEM.azure, [-0.6, 1, 0.2], { alt: GEM.ice });
  hero(C, 19.5, 31.5, 2.8, GEM.ice, [-0.5, 1, -0.3]);
  hero(C, -17, 33.5, 3, GEM.azure, [0.5, 1, -0.4], { alt: GEM.silver });
  C.shaft(-13, 27, 2.4);
  C.shaft(12.5, 19, 2.0, 0xa0e0ff);
  // free-standing columns in the bays
  for (const [x, z, r] of [[-24.5, 8.5, 1.3], [20, 17.5, 1.2], [-11, 5.5, 1.1]]) {
    pillar(C.solid, x, C.S.floor(x, z), z, C.S.ceil(x, z), r * 1.4, { glow: 0.3 }); C.claim(x, z, 2.5); C.block(x, z, r);
  }
  // east spur: a quiet frozen grotto
  fall(C, 31, 26, 1, -0.1, 9, 4.5, { light: 0x40e0e0, col: ICE.teal });
  hero(C, 33, 18.5, 3.4, GEM.aqua, [-0.2, 1, 0.6], { alt: GEM.ice });
  hero(C, 28, 34, 2.6, GEM.ice, [0.1, 1, -0.6]);
  C.shaft(29, 26.5, 2, 0x90f0f0, { power: 1.2 });

  // gateway of the narrow passage
  const [bx, bz] = FOAM.boulder1;
  for (const s of [-1, 1]) {
    slab(C.solid, R, bx + s * 2.9, -0.5, bz - 0.2, 0.8, 4.5, 1.2, { taper: 0.7, lean: [0, 0], rot: 0 });
    slab(C.solid, R, bx + s * 3.7, -0.5, bz - 0.3, 1.2, 6.5, 1.4, { taper: 0.6, lean: [-s * 0.08, 0], rot: 0 });
    slab(C.solid, R, bx + s * 5.4, -0.5, bz + 1.2, 1.1, 3.2, 1.1, { taper: 0.5 });
    C.gemsAt(bx + s * 5.6, 0.2, bz + 2.6, 1.5, GEM.ice, [s * 0.3, 1, 0.5], { n: 5, power: 1 });
    C.claim(bx + s * 4, bz + 1.5, 2.5);
  }
  for (let i = 0, n = count(26); i < n; i++) { const x = C.r(-2.4, 2.4), z = C.r(-3, 4), c = C.S.ceil(x, z), l = Math.min(c - 4.6, C.r(0.5, 1.6)); if (l > 0.3) icicle(C.ice, x, c, z, l, 0.08 + l * 0.08); }
  C.lightAt(0, 4, 3, 0x60b0ff, 0.8, 9);
}

// ---------- Riptide Hollow ----------
function hollow(C) {
  const { R, S, ice } = C;
  // source of the torrent
  const fz = T.z - 0.6;
  lump(ice, R, FALL_X - 2.5, FALL_TOP - 1.2, fz, 5.5, 1.4, 3, ICE.deep, { rot: Math.PI / 2, snow: 0.5 });
  lump(ice, R, FALL_X - 3, FALL_TOP + 3.2, fz, 6.5, 1.8, 3.2, ICE.deep, { rot: Math.PI / 2 });
  lump(ice, R, FALL_X - 1.5, 4, fz, 4.5, 6, 2.2, ICE.deep, { rot: Math.PI / 2, snow: 0.2, flow: 1 });
  for (const s of [-1, 1]) seracs(ice, R, FALL_X + 0.5, -1, fz + s * 5.2, 13, 1.8, -1, 0, { n: 3 });
  for (let i = 0, n = count(20); i < n; i++) { const l = C.r(0.6, 2.4); icicle(ice, FALL_X - 0.3 + C.r(-0.3, 0.3), FALL_TOP + 1.8, fz + C.r(-5, 5), l, 0.1 + l * 0.08); }
  C.lightAt(FALL_X + 5, 3, fz, 0x50c0ff, 1.8, 16);
  C.glow(FALL_X + 3.5, 0.5, fz, 6, 0x80d0ff, 0.3, 1);
  C.refl.push({ x: FALL_X + 2, y: 5, z: fz, col: 0x80d0ff, size: 5, k: 1 });
  for (let i = 0; i < count(70); i++) C.flake(FALL_X + C.r(2.5, 7), WATER_Y, fz + C.r(-3.5, 3.5), -C.r(1.5, 4), 0xc8ecff, { s: C.r(0.04, 0.09), k: 1.6, speed: 3, gate: 1 });
  C.claim(FALL_X + 1, fz, 8);

  // outflow arch
  const ox = OUT_X - 5;
  const at = arch(ice, [ox, fz - 5], [ox, fz + 5], 6, 1.3, { col: ICE.deep });
  for (let i = 0, n = count(16); i < n; i++) { const p = at(0.2 + (i / n) * 0.6), l = C.r(0.6, 2); icicle(ice, p.x, p.y - 0.5, p.z, l, 0.1 + l * 0.08); }
  C.claim(ox, fz, 7);

  for (const [x, z, r] of ROCKS) {
    lump(ice, R, x, WATER_Y - 0.1, z, r * 1.2, r * 0.9, r, 0x5a6a90, { stone: true, snow: 0.9 });
    lump(ice, R, x + r * 0.9, WATER_Y - 0.2, z + 0.4, r * 0.6, r * 0.5, r * 0.6, 0x5a6a90, { stone: true, snow: 0.8 });
  }
  // spray and mist over the rapids
  for (let i = 0; i < count(160); i++) { const x = C.r(FALL_X + 4, OUT_X - 6), z = T.z - 0.5 + C.r(-2.5, 2.5); C.flake(x, WATER_Y + 0.1, z, -C.r(0.6, 1.8), 0xd0f0ff, { s: C.r(0.03, 0.07), k: 1.5, speed: 2.5, gate: 1 }); }
  for (let x = -28; x <= 28; x += 7) { C.mist(x, 0.3, T.z, 6, 0x80c8ff, 0.09); C.glow(x + 3, 0.2, T.z, 5, 0x60c0ff, 0.12, 1, 0.4); }
  for (const x of [-20, -7, 7, 20]) C.lightAt(x, 1.5, T.z, 0x40b0ff, 1.1, 13);

  // ice shelves and rubble along the banks
  for (let x = FALL_X + 5; x < OUT_X - 7; x += C.r(1.2, 2.6) / Math.max(0.5, Math.min(1.2, count(100) / 100))) for (const s of [-1, 1]) {
    if (Math.abs(x) < 5.5) continue;
    let z = T.z; while (channelD(x, z) < 0.3 && Math.abs(z - T.z) < 8) z += s * 0.25;
    if (S.walkD(x, z) < 0.8 || S.W.at(x, z) > 0) continue;
    const k = C.r(0.3, 0.9);
    if (R() < 0.3) slab(ice, R, x, -0.6, z + s * 0.3, k, k * 1.8 + 0.5, k * 0.5, { lean: [0, -s * 0.4], taper: 0.6, glow: 0.25 });
    else lump(C.small, R, x, -0.15, z, k * 1.2, k * 0.6, k, ICE.cyan, { snow: 0.8 });
  }
  // markers either side of the crossing
  for (const s of [-1, 1]) for (const q of [-1, 1]) {
    const x = s * 4.6, z = T.z + q * 4.6;
    if (S.walkD(x, z) < 0.6) continue;
    slab(C.solid, R, x, -0.5, z, 0.8, 2.6, 0.8, { taper: 0.5, glow: 0.4, lean: [s * 0.1, 0] });
    C.gemsAt(x + s * 0.9, 0, z + q * 0.4, 1.6, GEM.ice, [s * 0.4, 1, 0], { n: 5, power: 1.1, reach: 8 });
    C.claim(x, z, 1.5);
  }

  // backdrop across the water
  fall(C, -17, -24, -0.25, -1, 11, 5, { tiers: 3 });
  hero(C, -26, -28.5, 5.5, GEM.azure, [0.3, 1, 0.5], { alt: GEM.ice });
  hero(C, -11.5, -27.8, 2.2, GEM.ice, [0.3, 1, 0.5]);
  hero(C, 22, -28.3, 3.6, GEM.aqua, [-0.3, 1, 0.5], { alt: GEM.ice });
  hero(C, -20.5, -12.5, 3.2, GEM.ice, [0.3, 1, 0.4], { alt: GEM.azure });
  hero(C, -11, -0.5, 3, GEM.azure, [0.3, 1, -0.6]);
  hero(C, 13, -3.5, 2.6, GEM.ice, [-0.3, 1, -0.6]);
  hero(C, 22, -7.5, 2.4, GEM.azure, [-0.2, 1, -0.6]);
  C.shaft(-9, T.z, 2.6, 0xa0d8ff, { y: WATER_Y });

  // pits
  PITS.forEach(([x, z], i) => {
    const gate = 2 + i, s = Math.sign(x);
    const n = 18;
    for (let k = 0; k < n; k++) {
      const a = (k / n) * 6.283, ca = Math.cos(a), sa = Math.sin(a);
      // leave the side facing the boulder open
      if (ca * s < -0.6) continue;
      const d = PIT_R + 0.25, h = 0.25 + R() * 0.35 + (ca * s > 0.3 ? 0.4 : 0);
      slab(ice, R, x + ca * d, -0.3, z + sa * d, 0.45, h + 0.3, 0.35, { rot: -a + Math.PI / 2, taper: 0.7, lean: [0, 0.2], glow: 0.4, snow: 0.6 });
    }
    for (let k = 0; k < 14; k++) { const a = (k / 14) * 6.283, l = 0.4 + R() * 0.7; icicle(ice, x + Math.cos(a) * (PIT_R - 0.15), -0.35, z + Math.sin(a) * (PIT_R - 0.15), l, 0.08, { glow: 0.6 }); }
    // lining of the shaft
    const v0 = ice.n, i0 = ice.ni, m = 20, c = rgb(ICE.deep);
    for (let j = 0; j <= 4; j++) for (let k = 0; k < m; k++) { const a = (k / m) * 6.283, d = PIT_R - 0.1 - j * 0.05 + Math.sin(k * 2.3 + j) * 0.08; ice.v(x + Math.cos(a) * d, -0.05 - j * 0.8, z + Math.sin(a) * d, 0, 1, 0, c, 1 - j * 0.18, 0, 0, 0.5, 1); }
    for (let j = 0; j < 4; j++) for (let k = 0; k < m; k++) { const a = v0 + j * m + k, b = v0 + j * m + ((k + 1) % m); ice.tri(a, a + m, b); ice.tri(b, a + m, b + m); }
    ice.smooth(v0, i0);
    C.lightAt(x, 1.2, z, 0x40c0ff, 1.6, 10);
    C.glow(x, -0.6, z, 3.2, 0x50c8ff, 0.4, gate);
    for (let k = 0; k < count(40); k++) C.flake(x + C.r(-1.2, 1.2), -1.2, z + C.r(-1.2, 1.2), -C.r(1.5, 3.5), 0xc0ecff, { s: C.r(0.04, 0.08), k: 1.8, speed: 2.5, gate });
    C.claim(x, z, 3.5);
    // a frozen cascade feeds each pit from behind
    fall(C, x - s * 2, z, s, 0.12, 8.5, 3.4);
  });
  hero(C, -33, 1.5, 3, GEM.azure, [0, 1, -0.6]);
  hero(C, 32, -0.5, 3, GEM.aqua, [0, 1, -0.6], { alt: GEM.ice });
  hero(C, -41, -15, 2.6, GEM.ice, [0.6, 1, 0.3]);
}

// ---------- approach and roost ----------
function approach(C) {
  fall(C, -16, -43, -1, -0.35, 10, 4.5);
  hero(C, -16, -37.5, 2.8, GEM.violet, [0.5, 1, -0.3], { alt: GEM.azure });
  hero(C, -13.5, -50, 3.4, GEM.azure, [0.6, 1, 0.2], { alt: GEM.silver });
  hero(C, 12.5, -44, 3.6, GEM.ice, [-0.6, 1, 0.3], { alt: GEM.violet });
  hero(C, 5, -39.5, 1.8, GEM.silver, [-0.6, 1, 0.3]);
  // gate of the roost
  const at = arch(C.solid, [-11, -47], [8.5, -45.5], 10, 1.2, { peak: 2.5, glow: 0.4 });
  for (let i = 0, n = count(20); i < n; i++) { const p = at(0.22 + (i / n) * 0.56), l = C.r(0.5, 2); icicle(C.ice, p.x, p.y - 0.5, p.z, l, 0.1 + l * 0.08, { glow: 0.6 }); }
  C.claim(-11, -47, 2.5); C.claim(8.5, -45.5, 2.5);
}

function roost(C, extra) {
  const { R, S, ice, solid } = C, [x, z, r] = FOAM.dais;
  C.U.uDais.value.set(x, z, r, 1);

  // low rim of the dais, flush enough to walk over
  const rim = (r0, r1, h, col, glow) => {
    const n = 72, v0 = C.small.n, c = rgb(col);
    for (let i = 0; i <= n; i++) {
      const a = (i / n) * 6.2832, ca = Math.cos(a), sa = Math.sin(a);
      for (const [q, y, up, o] of [[r0, 0, 0.5, -1], [r0 + 0.12, h, 1, 0], [r1 - 0.12, h, 1, 0], [r1, -0.02, 0.5, 1]]) C.small.v(x + ca * q, y, z + sa * q, ca * o * 0.7, up, sa * o * 0.7, c, 1, 0.3, 0, glow, 0.2);
      if (i) for (let k = 0; k < 3; k++) { const q = v0 + i * 4 + k; C.small.quad(q - 4, q, q + 1, q - 3); }
    }
  };
  rim(r - 0.02, r + 0.35, 0.05, ICE.blue, 0.3);

  // crescent terrace rising behind the dais
  const back = (a, d) => [x + Math.sin(a) * d, z - Math.cos(a) * d];
  const tiers = [[7.4, 0.5], [8.9, 1.2], [10.6, 2.1], [12.4, 3.2]];
  tiers.forEach(([d, h], ti) => {
    const span = 1.2 + ti * 0.12, n = 96, v0 = solid.n, i0 = solid.ni, c0 = rgb(0x16348c), c1 = rgb(ICE.blue);
    const prof = [[-0.25, -0.4], [-0.05, h * 0.55], [0.05, h - 0.1], [0.3, h], [1.2, h + 0.03], [ti === 3 ? 8 : 2.4, h + 0.05]];
    for (let i = 0; i <= n; i++) {
      const u = i / n, a = lerp(-span, span, u), end = smooth(0, 0.2, u) * smooth(1, 0.8, u), fl = Math.abs(Math.sin(a * d * 2.2 + ti));
      const wob = Math.sin(a * 5 + ti * 2) * 0.3 + Math.sin(a * 13 + ti) * 0.1 + fl * 0.12;
      for (const [o, y] of prof) { const [px, pz] = back(a, d + o + wob); solid.v(px, y > 0 ? y * (0.15 + 0.85 * end) - (1 - end) * 0.3 : y, pz, -Math.sin(a), 1, Math.cos(a), mix(c0, c1, smooth(0, h, y)), (0.55 + 0.45 * smooth(0, h, y)) * (0.75 + fl * 0.35), 0.45, 0, 0.2, 1); }
      if (i) for (let k = 0; k < prof.length - 1; k++) { const q = v0 + i * prof.length + k; solid.quad(q - prof.length, q, q + 1, q - prof.length + 1); }
    }
    solid.smooth(v0, i0);
    for (const s of [-1, 1]) {
      const [px, pz] = back(s * span * 0.86, d + 0.6);
      lump(solid, R, px, h * 0.3, pz, 1.3 + ti * 0.2, h * 0.6 + 0.4, 1.2, ICE.blue, { snow: 0.8, glow: 0.2 });
      if (ti % 2 === 0) C.gemsAt(px, h * 0.5, pz, 1.8 + ti * 0.6, ti ? GEM.violet : GEM.ice, [s * 0.3, 1, 0.3], { n: 7, alt: GEM.silver, base: false, power: 0.8 });
      C.collide(px, pz, 1.1);
    }
    for (let i = 0; i <= 12; i++) { const a = lerp(-span * 0.8, span * 0.8, i / 12), [px, pz] = back(a, d + 1); C.collide(px, pz, 1.1); }
    if (ti) for (let i = 0, m = count(40); i < m; i++) { const a = lerp(-span * 0.75, span * 0.75, (i + R()) / m), [px, pz] = back(a, d - 0.12); icicle(ice, px, h - 0.15, pz, C.r(0.2, 0.6), 0.06, { glow: 0.6 }); }
  });
  C.claim(x, z - 11, 7);

  // nest of crystal feathers cradling the perch
  for (let i = 0; i <= 16; i++) {
    const a = lerp(-1.0, 1.0, i / 16), k = Math.abs(a), [px, pz] = back(a, 7.9 + (i % 2) * 0.3);
    const len = 0.6 + k * 1.6 + C.r(0, 0.5);
    C.gem(px, 0.4, pz, Math.sin(a) * 0.6, 1, -Math.cos(a) * 0.6, len, 0.14 + len * 0.1, i % 3 ? GEM.ice : GEM.silver);
  }

  // throne: a pointed arch framing a great snowflake
  const tz = z - 12.5, ty = 3;
  for (const s of [-1, 1]) {
    body(ice, (t) => V(x + s * (5.6 * Math.pow(1 - t, 0.8) + Math.sin(t * Math.PI) * 1.3), ty - 1 + t * 13, tz - t), (t) => lerp(1.3, 0.12, t) * (1 + 0.08 * Math.sin(t * 40)), ICE.blue,
      { top: ICE.pale, sides: seg(14, 8), rings: seg(26, 12), len: 13, flute: 0.14, glow: (t) => 0.2 + t * 0.6, flow: 0.8, snow: 0.5 });
    body(ice, (t) => V(x + s * (4.1 * Math.pow(1 - t, 0.8) + Math.sin(t * Math.PI) * 0.9), ty - 1 + t * 10.5, tz + 0.9 - t * 0.6), (t) => lerp(0.5, 0.06, t), ICE.cyan,
      { top: ICE.white, sides: 10, rings: 18, len: 10, glow: 0.8, flow: 0.8, snow: 0.2 });
  }
  // dark recess behind the sigil so it reads
  lump(ice, R, x, 8, tz - 4, 7, 8, 2, 0x142c80, { rot: 0, snow: 0, glow: 0.15, flow: 0.5 });
  const sc = V(x, 7.6, tz - 0.2), seed = 0.42;
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * 6.2832 + Math.PI / 2, d = V(Math.cos(a), Math.sin(a), 0);
    crystal(C.gems, R, sc, d, 3.0, 0.34, 0x80d8ff, seed);
    for (const [t, l] of [[1.3, 1.15], [2.1, 0.75]]) for (const s of [-1, 1]) {
      const b = a + s * 0.9; crystal(C.gems, R, sc.clone().addScaledVector(d, t), V(Math.cos(b), Math.sin(b), 0), l, 0.18, GEM.ice, seed);
    }
  }
  crystal(C.gems, R, sc, V(0, 0, 1), 1.4, 0.65, GEM.ice, seed, { both: true });
  C.glow(sc.x, sc.y, sc.z + 1, 6, 0x50a8ff, 0.25, 4);
  C.lightAt(sc.x, sc.y, sc.z + 4, 0x70b0ff, 1.4, 16, { through: true });
  C.refl.push({ x: sc.x, y: sc.y, z: sc.z, col: 0x90c8ff, size: 9, k: 1.2 });

  // wings of crystal feathers fanning up and out from the throne
  for (const s of [-1, 1]) {
    const root = V(x + s * 5.4, 3.6, tz + 1.8), sd = 0.2 + s * 0.1;
    const fan = (t) => { const ang = lerp(1.35, 0.12, t), turn = t * 0.55; return V(s * Math.cos(ang) * Math.cos(turn), Math.sin(ang), Math.cos(ang) * Math.sin(turn)).normalize(); };
    const nf = 9;
    for (let i = 0; i < nf; i++) {
      const t = i / (nf - 1), d = fan(t), len = 7 + Math.sin(t * 2.7 + 0.3) * 4.5;
      const p = root.clone().addScaledVector(d, 1.2).add(V(s * t * 1.5, -t * 0.5, -0.3 * (i % 2)));
      crystal(C.gems, R, p, d, len, 0.75 + len * 0.03, i % 2 ? GEM.azure : 0x3aa0ff, sd);
    }
    for (let i = 0; i < 7; i++) {
      const t = (i + 0.5) / 7, d = fan(t), len = 4 + Math.sin(t * 2.7 + 0.3) * 2.5;
      crystal(C.gems, R, root.clone().addScaledVector(d, 0.8).add(V(s * t, 0, 0.9)), d, len, 0.6, i % 2 ? GEM.ice : 0x70d8ff, sd);
    }
    for (let i = 0; i < 5; i++) {
      const t = (i + 0.5) / 5, d = fan(t);
      const side = V(-d.y * s, d.x * s, 0).normalize();
      blade(ice, root.clone().add(V(0, -0.3, 1.6)), d, 3.2 + t, 0.7, V(0, -0.3, 0.4), side, { col: ICE.cyan, top: ICE.white, glow: 0.5 });
    }
    C.lightAt(x + s * 10, 7, tz + 8, 0x5088ff, 1.3, 15, { through: true });
    C.glow(x + s * 10, 8, tz + 5, 7, 0x4080ff, 0.14, 4);
    hero(C, x + s * 7.5, tz + 5, 3.6, GEM.ice, [s * 0.35, 1, 0.4], { n: 10, alt: GEM.silver, power: 1.4 });
    for (let i = 0; i < 3; i++) { const [px, pz] = back(s * (0.45 + i * 0.3), 16 + (i % 2)); spike(ice, px, 2.5, pz, 13 - i * 2.5 + C.r(0, 2), 1.5, { bend: V(s * 2, 0, 0), glow: (t) => 0.1 + t * 0.4 }); }
  }
  // frozen cascades flanking the throne
  fall(C, x - 12, z - 2, -0.85, -0.5, 13, 4, { tiers: 3, light: 0x7090ff });
  fall(C, x + 12, z - 2, 0.85, -0.5, 13, 4, { tiers: 3, light: 0x7090ff });

  // colonnade around the hall
  for (const s of [-1, 1]) for (const a of [1.75, 2.25]) {
    let dd = a > 2 ? 17 : 18.5; while (S.walkD(...back(s * a, dd)) < 4) dd += 0.5;
    const [px, pz] = back(s * a, dd);
    pillar(solid, px, S.floor(px, pz), pz, S.ceil(px, pz), 1.7, { glow: 0.35, col: ICE.blue, top: ICE.violet });
    C.gemsAt(px - s * 1.6, 0.2, pz + 0.3, 2.4, a > 2 ? GEM.violet : GEM.ice, [-s * 0.5, 1, 0.2], { n: 7, alt: GEM.silver });
    C.claim(px, pz, 3); C.block(px, pz, 1.6);
  }
  hero(C, x - 17, z - 3.5, 4.5, GEM.violet, [0.5, 1, 0.2], { alt: GEM.azure });
  hero(C, x + 17, z - 3.5, 4.5, GEM.violet, [-0.5, 1, 0.2], { alt: GEM.azure });

  C.shaft(x, z, 3.2, 0xb8d8ff, { power: 1.3, k: 0.09 });
  C.lightAt(x, 4, z + 4, 0x80a8ff, 0.6, 16, { through: true });
  C.glow(x, 2, z, 7, 0x80c0ff, 0.16, 4);
  C.shards(x, 11, z - 2, 9, 14, 1.5, [GEM.silver, GEM.ice, GEM.violet]);
  for (let i = 0; i < count(160); i++) { const a = C.r(0, 6.28), d = C.r(1, 14); C.flake(x + Math.cos(a) * d, 0, z + Math.sin(a) * d, C.r(6, 14), i % 4 ? 0xc8e4ff : 0xa0b0ff, { s: C.r(0.03, 0.07), k: 2, speed: 0.9, star: i % 5 === 0, gate: 4 }); }
  for (let i = 0; i < 8; i++) { const a = i * 0.785; C.mist(x + Math.cos(a) * 9, 0.5, z + Math.sin(a) * 9, 6, 0x80b0ff, 0.08); }

  extra.push(aurora(C.U, [
    { pts: [[-17, -60], [-9, -68], [0, -70], [9, -68], [17, -60]], y: 12, h: 6 },
    { pts: [[-14, -52], [-5, -56], [4, -53], [14, -57]], y: 12.5, h: 5 },
    { pts: [[-10, -72], [0, -76], [10, -72]], y: 13, h: 6 },
  ]));
}

// ---------- Rimeglass Grotto ----------
function grotto(C) {
  const { R, S, ice } = C, [gx, gz] = FOAM.grotto;
  C.U.uGrotto.value.set(gx + 1, gz, 9, 1);
  const PRISM = [0x60f0d8, 0xb090ff, 0x70c8ff, 0xf0a0e8, 0xa0e8ff, 0x8090ff];

  // the way in: leaning fins and a veil of icicles
  slab(C.solid, R, 14.6, -0.5, -29.4, 1.5, 5, 0.9, { rot: 0.15, taper: 0.55, lean: [-0.05, -0.1], glow: 0.05 });
  slab(C.solid, R, 16.8, -0.5, -29.8, 1.6, 4.5, 1.1, { taper: 0.6, glow: 0.05 });
  slab(C.solid, R, 14.2, -0.5, -36.4, 1.6, 5.2, 1.1, { rot: 0, taper: 0.6, lean: [0, 0.1], glow: 0.05 });
  lump(ice, R, 16, 4.4, -32.9, 3, 1.4, 4.2, ICE.deep, { rot: 0, snow: 0.8 });
  lump(ice, R, 14.2, 4.6, -34.2, 1.6, 1.6, 2.2, ICE.blue, { snow: 0.8 });
  lump(ice, R, 14.6, 4.2, -31.2, 1.5, 1.2, 1.8, ICE.deep, { snow: 0.8 });
  slab(ice, R, 15, -0.5, -30.7, 0.9, 3.8, 0.6, { rot: 0, taper: 0.5, lean: [0, -0.2], glow: 0.05 });
  slab(ice, R, 16.5, -0.5, -35.3, 0.9, 3.8, 0.6, { rot: 0, taper: 0.5, lean: [0, 0.2], glow: 0.05 });
  drift(ice, 13.6, 0, -29.3, 2.2, 0.6, 1.2);
  C.claim(16, -29.5, 3); C.claim(14.5, -36.6, 2.5);
  for (let i = 0, n = Math.max(20, count(40)); i < n; i++) {
    const zz = lerp(-35.2, -30.4, (i + R()) / n), edge = Math.abs(zz + 32.8) / 2.4, l = 0.5 + R() * 0.6 + edge * edge * 1.8;
    icicle(ice, 13.6 + R() * 1.4, 3.6, zz, l, 0.06 + l * 0.07, { glow: 0.25 });
  }
  for (let i = 0, n = count(30); i < n; i++) {
    const t = R(), px = lerp(17, 26, t), pz = (t < 0.35 ? lerp(-33, -34, t / 0.35) : lerp(-34, -40, (t - 0.35) / 0.65)) + C.r(-1.8, 1.8);
    if (S.sdf(px, 2.5, pz) > -0.2) continue;
    const c = S.ceil(px, pz), l = Math.min(c - 3.1, C.r(0.3, 1.1));
    if (l > 0.25) icicle(ice, px, c, pz, l, 0.06 + l * 0.07, { glow: 0.3 });
  }
  // a few faint glints betray the passage
  for (let i = 0; i < 8; i++) C.flake(14 + i * 1.4, 0.6 + (i % 3) * 0.7, -32.8 - Math.max(0, i - 4) * 1.3 + C.r(-1, 1), 1.2, PRISM[i % 6], { s: 0.05, k: 2.5, star: true, speed: 0.2 });
  C.lightAt(24, 2.5, -38, 0x9080ff, 0.5, 7);

  // ring of prismatic clusters
  const ring = [[-2.1, 3.6], [-1.7, 2.6], [-1.35, 5], [-1.0, 3], [-0.65, 7], [-0.3, 3.2], [0.05, 4.8], [0.4, 3], [0.7, 5.2], [1.0, 2.6], [1.3, 3.6], [1.9, 2.8]];
  ring.forEach(([a, s], i) => {
    const ca = Math.cos(a), sa = Math.sin(a);
    const [wx, wz] = S.cast(gx, 2, gz, ca, sa), d = Math.max(6.8 + s * 0.4, Math.min(Math.hypot(wx - gx, wz - gz) - 1.4, 8 + s * 0.4));
    hero(C, gx + ca * d, gz + sa * d, s, PRISM[i % 4], [-ca * 0.45, 1, -sa * 0.45], { n: 12, alt: PRISM[4], power: s > 3.3 ? 1.2 : 0.5, reach: 11, glow: 0.16 });
  });
  // crystals set in the walls and hanging from the dome
  for (let i = 0, n = count(26); i < n; i++) {
    const a = C.r(-2.4, 2.4), ca = Math.cos(a), sa = Math.sin(a), y = C.r(4, 9);
    const [wx, wz] = S.cast(gx, y, gz, ca, sa, 16);
    cluster(C.gems, R, V(wx + ca * 0.2, y, wz + sa * 0.2), V(-ca, C.r(-0.4, 0.4), -sa), C.r(0.9, 2), PRISM[i % 6], 5);
  }
  for (let i = 0, n = count(12); i < n; i++) {
    const a = C.r(0, 6.28), d = C.r(3, 7), px = gx + 1 + Math.cos(a) * d, pz = gz + Math.sin(a) * d, c = S.ceil(px, pz);
    if (c > 8) cluster(C.gems, R, V(px, c + 0.3, pz), V(C.r(-0.3, 0.3), -1, C.r(-0.3, 0.3)), Math.min(c - 6, C.r(1.2, 2.8)), PRISM[i % 6], 5);
  }
  const cy = S.ceil(gx + 1, gz);
  cluster(C.gems, R, V(gx + 1, cy + 0.5, gz), V(0, -1, 0), 4.5, PRISM[4], 12, PRISM[1]);
  C.halo(gx + 1, cy - 2.5, gz, 6, 0xb0a0ff, 0.2);
  C.lightAt(gx + 1, 6, gz, 0xa0a0ff, 0.9, 14, { through: true });
  C.shards(gx + 1, 5.5, gz, 5, 14, 0.8, PRISM);
  for (let i = 0, n = count(50); i < n; i++) {
    const a = C.r(0, 6.28), d = C.r(6.4, 11), px = gx + Math.cos(a) * d, pz = gz + Math.sin(a) * d;
    if (S.walkD(px, pz) < 0.4 || S.W.at(px, pz) > 0) continue;
    cluster(C.gems, R, V(px, S.floor(px, pz), pz), V(-Math.cos(a) * 0.4, 1, -Math.sin(a) * 0.4), C.r(0.4, 1.1), PRISM[i % 6], 5);
  }
  for (let i = 0; i < count(320); i++) {
    const a = C.r(0, 6.28), d = Math.sqrt(R()) * 9;
    C.flake(gx + 1 + Math.cos(a) * d, C.r(0.2, 9), gz + Math.sin(a) * d, C.r(0.5, 2), i % 3 ? PRISM[i % 6] : 0xffffff, { s: C.r(0.03, 0.07), k: 3, speed: 0.25, star: i % 2 === 0 });
  }
  for (let i = 0; i < 4; i++) C.mist(gx + C.r(-4, 5), 0.6, gz + C.r(-4, 4), 5, PRISM[i], 0.07);
  C.claim(gx + 1, gz, 12);
}

export function landmarks(C) {
  const extra = [];
  entrance(C, extra); greatPillar(C); firstHall(C); hollow(C); approach(C); roost(C, extra); grotto(C);
  return extra;
}
