import { lerp } from '../../../../../../core.js';
import * as P from '../../../../../../hd/cave/props.js';
import { fall, hero } from '../../../scene/foam-landmarks.js';
import { ICE, GEM, V, icicle, spike, drift, lump, slab, seracs, blade } from '../../../scene/foam-forms.js';
import { count, aurora } from '../../../scene/foam-fx.js';
import { frostBoulder } from '../../../scene/foam-boulder.js';
import { SPOTS, CHUTE } from '../layout.js';
import { WATER_Y } from './shape.js';
import * as Q from './props.js';

// What sets each upper floor apart. zones: [x, z, reach, wall, crystal, bounce].

const F1 = SPOTS.seafoam_1f, B1 = SPOTS.seafoam_b1, B2 = SPOTS.seafoam_b2, B3 = SPOTS.seafoam_b3;
const TEAL = { col: ICE.teal, light: 0x40e0e0 };

/** A live fall pouring from the wall found along (dx, dz). */
function cascade(C, W, x, z, dx, dz, top, w) {
  const [hx, hz] = C.S.cast(x, 4, z, dx, dz, 40), px = hx - dx * 1.2, pz = hz - dz * 1.2, rot = Math.atan2(dx, dz);
  lump(C.ice, C.R, px + dx * 2.5, top - 1.2, pz + dz * 2.5, w * 0.9, 1.4, 3, ICE.deep, { rot, snow: 0.5 });
  lump(C.ice, C.R, px + dx * 3, top + 3, pz + dz * 3, w, 1.8, 3.2, ICE.deep, { rot });
  lump(C.ice, C.R, px + dx * 1.6, top * 0.4, pz + dz * 1.6, w * 0.75, top * 0.6, 2.2, ICE.deep, { rot, snow: 0.2, flow: 1 });
  for (const s of [-1, 1]) seracs(C.ice, C.R, px - dz * s * (w * 0.5 + 1.8), -1, pz + dx * s * (w * 0.5 + 1.8), top + 2, 1.6, dx, dz, { n: 3 });
  W.later.push((mat) => Q.fallSheet(mat, px, pz, top, w, -dx, -dz));
  const fx = px - dx * 3, fz = pz - dz * 3;
  C.lightAt(fx - dx, 3, fz - dz, 0x50c0ff, 1.8, 15);
  C.halo(fx, 0.5, fz, 5, 0x80d0ff, 0.25);
  C.mist(fx, 0.5, fz, 5, 0x90d0ff, 0.14);
  C.refl.push({ x: fx, y: top / 2, z: fz, col: 0x80d0ff, size: 5, k: 1 });
  for (let i = 0; i < count(50); i++) C.flake(fx + C.r(-2, 2), WATER_Y, fz + C.r(-2, 2), -C.r(1.5, 3.5), 0xc8ecff, { s: C.r(0.04, 0.09), k: 1.6, speed: 3 });
  C.claim(px, pz, w + 2);
}

function floes(C, n, r0 = 0.6, r1 = 1.8) {
  const [x0, z0, x1, z1] = C.S.water.box, put = [];
  for (let i = 0; i < 600 && put.length < n; i++) {
    const x = C.r(x0, x1), z = C.r(z0, z1), r = C.r(r0, r1);
    if (C.S.floor(x, z) > WATER_Y - 0.8 || C.S.walkD(x, z) < r + 1.2 || !C.free(x, z, r) || put.some(([a, b, q]) => Math.hypot(a - x, b - z) < q + r + 0.4)) continue;
    put.push([x, z, r]); Q.floe(C, x, z, r);
  }
}

function lodged(W, x, y, z, s = 1.2, seed = 11) {
  W.after.push((C) => { const o = frostBoulder(C, seed); o.position.set(x, y, z); o.rotation.set(0.1, seed, 0.08); o.scale.setScalar(s); return o; });
}

export const PLANS = {
  // ---------- 1F: open sea water, daylight and driftwood ----------
  seafoam_1f: {
    seed: 3, roof: 11, snow: 0.25, deep: 0x14507a, floorCol: 0xb4cce4,
    zones: [[0, 24, 12, 0x4a9ac8, GEM.aqua, 0xa0c8ff], [0, 5, 18, 0x30a0c8, GEM.aqua, 0x40c8e0], [25, 9, 10, 0x3a90c0, GEM.mint, 0x50d0c0], [-14, -16, 10, 0x3a88d0, GEM.ice, 0x50b0ff], [13, -18, 10, 0x3a80d8, GEM.ice, 0x50a0ff], [-16, 25, 8, 0x4a88c0, GEM.ice, 0x90b0e0]],
    halls: [[2, 5, 19, 17], [1, 23, 12, 8], [-17, 25, 8, 6.5], [28, 8, 10, 8], [-15, -19, 8, 7], [13, -18, 8, 7], [-22, 4, 6, 8]],
    roofs: [[0, 24, 12], [2, 5, 19], [-10, 6, 16], [12, 6, 16], [27, 9, 12], [-14, -18, 11], [13, -18, 12], [-16, 25, 11], [4, -10, 13]],
    water: [{ oval: [2.5, 5, 8, 10] }, { oval: [-22, 4, 4.5, 7] }, { oval: [33, 6, 5, 6] }, { oval: [-19, -23, 4, 3] }],
    flow: [0.12, 0],
    pans: [[-9, 12, 3, 4], [-8, -1, 3, 4], [3, -10, 4, 2.5], [12, 2, 2.5, 4], [13, -18, 4, 3.5]],
    flats: [[-18, 25, 5], [10, 24, 5]],
    pits: [[-20, 25, 1.9]],
    big: [[2, 5, 14]],
    crust: [-18.7, 22.1], mark: [-8.6, 20.3, 0.7],
    dress(C, W) {
      Q.hoist(C, -20, 25, F1.hoist[2], true);
      Q.crates(C, -14, 31, 0.3);
      // landing camp
      landing(C);
      // the brine pool
      C.shaft(2, 6, 3, 0xc0f0ff, { y: WATER_Y, power: 1.6 });
      C.shaft(-10, 8, 1.8, 0xb0f0ff, { power: 1.1 });
      C.shaft(12, -17, 1.8, 0xa0d8ff, { power: 1.1 });
      lump(C.solid, C.R, 3, -0.6, 1, 2.6, 1.6, 2.2, 0x5a6a90, { stone: true, snow: 0.9 });
      C.gemsAt(3, 0.6, 1, 4.2, GEM.aqua, [0.1, 1, 0.1], { n: 11, alt: GEM.ice, base: false, power: 1.8, reach: 16 });
      C.claim(3, 1, 3); C.block(3, 1, 1.8);
      lump(C.ice, C.R, 1, -0.5, 10, 1.6, 1, 1.3, 0x5a6a90, { stone: true, snow: 0.9 }); C.claim(1, 10, 2);
      Q.rowboat(C, 5, WATER_Y - 0.15, 8.5, 0.8, 0.05);
      cascade(C, W, -20, 4, -1, 0, 10, 5);
      floes(C, 16);
      for (const [x, z] of [[0, 12], [5, 4], [1, -2], [32, 6], [-19, -23]]) { C.lightAt(x, 1.5, z, 0x40d0e0, 1, 11); C.mist(x, 0.3, z, 5, 0x80e0f0, 0.08); }
      // wreck cove
      Q.rowboat(C, 31.5, -0.1, 7.5, -1.9, 0.3);
      for (let i = 0; i < 6; i++) slab(C.ice, C.R, 31 + C.r(-1, 3), -0.6, 5 + i * 1.1, 0.5, C.r(0.8, 1.6), 0.4, { taper: 0.5, tilt: 1, glow: 0.3 });
      Q.crates(C, 25, 16, 2.6);
      fall(C, 28, 8, 0.6, -0.8, 8, 4, TEAL);
      hero(C, 24, 1.5, 2.8, GEM.mint, [0.1, 1, 0.6], { alt: GEM.aqua });
      // tide marks
      Q.gauge(C, -16.8, -21.6, 4);
      hero(C, -21, -16, 3, GEM.ice, [0.6, 1, -0.2], { alt: GEM.aqua });
      fall(C, -14, -18, 0.1, -1, 8, 3.6);
      // around the hall
      fall(C, 12, 2, 0.8, -0.6, 11, 5, { ...TEAL, tiers: 3 });
      hero(C, -15, -4, 3.6, GEM.ice, [0.6, 1, 0.3], { alt: GEM.aqua });
      hero(C, 17.5, 17, 3, GEM.aqua, [-0.5, 1, -0.3], { alt: GEM.mint });
      hero(C, 21, -16, 3.2, GEM.azure, [-0.6, 1, 0.2], { alt: GEM.ice });
      hero(C, 5, -17, 2.6, GEM.ice, [0.3, 1, 0.5]);
      Q.column(C, -18, 14, 1.5, { col: ICE.teal });
      Q.column(C, 19, -6, 1.4, { col: ICE.teal });
    },
  },

  // ---------- B1F: ribs of icicles and chandeliers ----------
  seafoam_b1: {
    seed: 7, roof: 12, snow: 0.35, deep: 0x2a2c90, icicles: 520, margin: 2.6,
    zones: [[-18, 18, 10, 0x4a78e0, GEM.ice, 0x6088ff], [0, 2, 16, 0x5a68e8, GEM.violet, 0x8078ff], [19, 16, 10, 0x4a90e0, GEM.silver, 0x80b8ff], [-6, -16, 12, 0x3a90e0, GEM.aqua, 0x50c0ff], [12, -18, 10, 0x4a70e0, GEM.azure, 0x6078ff], [-33, 3, 8, 0x8a68e0, GEM.rose, 0xc080ff]],
    halls: [[0, 1, 15, 12], [-18, 18, 8.5, 7.5], [19, 16, 10, 9.5], [12, -19, 8, 8], [1, -9, 8, 6]],
    roofs: [[-18, 18, 12], [-12, 7, 13], [0, 2, 16], [19, 16, 14], [12, -8, 13], [12, -19, 13], [-10, -12, 11], [-3, -19, 11]],
    pools: [[1, -11, 5, 3.5], [-6, 13, 3.5, 2.5]],
    pans: [[0, 2, 8.5, 7], [19, 16, 6.5, 6.5], [-18, 18, 4, 3.5], [12, -20, 4, 4]],
    runs: [{ pts: CHUTE.path, w: 2.4 }],
    secret: [-33, 3, 5],
    big: [[0, 2, 10]], mark: [-10.8, 16, -0.6],
    dress(C) {
      C.U.uDais.value.set(0, 1.5, 5, 0.8);
      Q.hourglass(C, 0, 1.5, 2.2);
      Q.chandelier(C, 20, 16, 2.6, 4.2, GEM.ice);
      Q.chandelier(C, 12, -19, 2.2, 4.4, GEM.azure);
      Q.chandelier(C, -15, 11, 2, 4.6, GEM.ice);
      const R = { n: 30, len: 2.6, iglow: 0.6, icol: ICE.cyan, itop: ICE.white, col: ICE.violet, glow: 0.3 };
      Q.ribAcross(C, 12, -6, 0.3, -1, 8.5, 0.9, { ...R, gap: 2 });
      Q.ribAcross(C, 12.8, -12, 0, -1, 8, 0.8, { ...R, gap: 2 });
      Q.ribAcross(C, 10, 10.5, 0.7, 0.7, 7.5, 0.8, { ...R, gap: 1.8 });
      for (const [x, z] of [[-11, -9], [-9.5, -15], [-3, -19], [3, -19]]) Q.ribAcross(C, x, z, x < -10 ? 0 : x < -8 ? 0.5 : 1, x < -10 ? -1 : x < -8 ? -0.8 : 0, 6.5, 0.6, { ...R, n: 14, len: 1.5, col: ICE.cyan });
      Q.slick(C, CHUTE.path, 1.9);
      // great icicles reaching for the floor around the hall
      for (const [x, z, r] of [[-5, -9.5, 1.4], [7, -10.5, 1.2], [-3, 13.5, 1.3], [16, 3, 1.1]]) Q.column(C, x, z, r, { col: ICE.violet, top: ICE.blue, glow: 0.4 });
      for (let i = 0; i < 9; i++) {
        const a = i * 0.7 + 0.3, x = Math.cos(a) * 11.5, z = 1 + Math.sin(a) * 9.5, c = C.S.ceil(x, z);
        if (C.S.walkD(x, z) < 1.5) { icicle(C.ice, x, c, z, Math.min(5, c - 6), 0.6, { glow: 0.5 }); continue; }
        icicle(C.ice, x, c, z, c * 0.55, 1.1, { glow: (t) => 0.2 + t * 0.7, top: ICE.white });
        spike(C.ice, x, C.S.floor(x, z), z, c * 0.3, 1.1, { col: ICE.violet, top: ICE.pale, glow: 0.4 });
        C.claim(x, z, 2);
      }
      fall(C, 1, -8, 0, -1, 12, 5.5, { tiers: 3, light: 0x8080ff, col: 0x8090f0 });
      hero(C, -17, 0, 3, GEM.violet, [0.6, 1, 0.3], { alt: GEM.ice });
      hero(C, 27.5, 17, 3.6, GEM.silver, [-0.6, 1, 0], { alt: GEM.ice });
      hero(C, 18, 24.5, 2.6, GEM.ice, [0, 1, -0.6]);
      hero(C, -27, 14, 3, GEM.azure, [0.6, 1, 0], { alt: GEM.violet });
      hero(C, 19.5, -20, 3, GEM.azure, [-0.6, 1, 0.1], { alt: GEM.violet });
      Q.post(C, -24, 22.5, -18, 22);
      Q.sled(C, -25.5, 19, 0.6);
      // chime hollow
      Q.prismRing(C, -33, 3, 5, 0.5, [GEM.rose, GEM.violet, GEM.aqua, GEM.silver]);
      const [cx, cz] = [-38, 6.6];
      icicle(C.ice, cx, C.S.ceil(cx, cz), cz, C.S.ceil(cx, cz) - 1.2, 0.9, { col: 0xc080e0, top: ICE.white, glow: 0.9 });
      spike(C.ice, cx, 0, cz, 1.1, 0.6, { col: 0xc080e0, top: ICE.white, glow: 0.8 });
      C.halo(cx, 2, cz, 3, GEM.rose, 0.3);
      for (let i = 0; i < 8; i++) C.flake(-21 - i * 1.1, 0.8 + (i % 3) * 0.7, 10.5 - Math.max(0, i - 3) * 1.2, 1.2, i % 2 ? GEM.rose : GEM.violet, { s: 0.05, k: 2.5, star: true, speed: 0.2 });
      C.lightAt(-26, 2.5, 8, 0xb080ff, 0.5, 7);
    },
  },

  // ---------- B2F: frosted stone, boulders and the survey camp ----------
  seafoam_b2: {
    seed: 11, roof: 11, snow: 0.3, deep: 0x283860, stone: 0.7, stoneCol: 0x7884a8, rough: 1.15, icicles: 160,
    zones: [[0, 26, 12, 0x4a80c8, GEM.ice, 0x70a0f0], [16, 25, 9, 0x5a80c0, GEM.silver, 0xffb080], [-19, 25, 9, 0x4a78c0, GEM.azure, 0x5088ff], [0, 0, 18, 0x4a84c8, GEM.ice, 0x6098f0], [-2, -25, 10, 0x4070c8, GEM.azure, 0x5080ff]],
    halls: [[0, 1, 17, 14.5], [0, 26, 12, 10], [10, 26, 7, 7], [18, 25, 9, 8.5], [-21, 25, 9, 8], [-1, -25.5, 10, 5.5]],
    roofs: [[0, 26, 12], [17, 25, 11], [-20, 25, 12], [0, 0, 18], [-8, 0, 16], [8, 0, 16], [4, -16, 9], [-2, -25, 11]],
    tight: [[4, -15, 5], [4, -18, 4]],
    pans: [[-19, 25, 4, 4], [-2, -25, 5, 3]],
    flats: [[19, 25, 7], [0, 0, 15], [-8, 34, 4]],
    pits: [[-26.5, 23.5, 1.9], [15, -6, 1.7], [-15, 5, 1.7]],
    big: [[0, 0, 12]], mark: [-6.5, 30.5, 0.5],
    dress(C, W) {
      const site = W.D.sites[0];
      Q.narrows(C, site);
      // camp
      Q.camp(C, P.campfire, ...B2.fire);
      C.lightAt(B2.fire[0], 2.5, B2.fire[1], 0xff9048, 2.2, 14);
      Q.camp(C, P.tent, 22.5, 23.5, -1.7, 0xe8a03c);
      Q.camp(C, P.tent, 18.5, 18.5, -0.5, 0x4a9a78);
      Q.camp(C, P.supplies, 21.5, 30, -2.4);
      Q.sled(C, 14, 31.8, 1.2);
      Q.post(C, 10, 21.5, 10, 26);
      Q.pennants(C, [10, 2.9, 21.5], [18.5, 2.2, 18.5], 10);
      Q.pennants(C, [18.5, 2.2, 18.5], [22.5, 2.2, 23.5], 8);
      for (let i = 0; i < count(24); i++) C.flake(B2.fire[0] + C.r(-0.3, 0.3), 0.4, B2.fire[1] + C.r(-0.3, 0.3), -C.r(2, 4), 0xffa050, { s: 0.04, k: 3, speed: 1.5 });
      Q.lectern(C, 5.6, 27.6, -2.3);
      // old pit with a boulder wedged in it
      Q.pit(C, -26.5, 23.5, 1.9);
      lodged(W, -26.5, -1.3, 23.5, 1.15, 12);
      fall(C, -22, 24, -1, -0.2, 8.5, 3.6);
      Q.rock(C, -20, 0, 18.5, 1.5);
      // the shelf: boulders and pits wait around its edge
      Q.pit(C, 15, -6, 1.7); Q.pit(C, -15, 5, 1.7);
      for (const [x, z, s] of [[15, 3, 1.9], [14.5, 8, 1.3], [-15, -3, 2], [-14, -9, 1.4], [-5, -13.8, 1.6], [-9.5, -13.5, 1.2], [12, -12.5, 1.5], [-9, 14.5, 1.5], [9, 14.5, 1.6]]) Q.rock(C, x, 0, z, s);
      for (const [x, z] of [[-13.5, 13], [13.5, 12.5], [-13, -12.5]]) Q.column(C, x * 1.05, z * 1.05, 1.5);
      fall(C, -10, 0, -1, 0.05, 11, 5, { tiers: 3 });
      hero(C, 15.5, -1, 3.4, GEM.ice, [-0.6, 1, 0], { alt: GEM.silver });
      hero(C, -15.5, 10, 2.6, GEM.azure, [0.6, 1, -0.2]);
      hero(C, -1, -14, 2.4, GEM.ice, [0, 1, 0.6]);
      C.shaft(-3, -2, 2.6, 0xb0d0ff, { power: 1.2, k: 0.12 });
      C.shaft(5, 5, 1.8, 0xb0d0ff, { power: 1, k: 0.1 });
      Q.camp(C, P.scaffold, -8, 34.5, 2.4, 4.5, 3);
      Q.post(C, -4.5, 15, 0, 15); Q.post(C, 4.5, 15, 0, 15);
      hero(C, 8.5, -26, 2.6, GEM.azure, [-0.6, 1, 0.2]);
    },
  },

  // ---------- B3F: channels under ice ----------
  seafoam_b3: {
    seed: 17, roof: 11, snow: 0.45, deep: 0x1a2a88,
    zones: [[16, 24, 11, 0x3a70e0, GEM.ice, 0x5090ff], [3, 13, 16, 0x3068e0, GEM.azure, 0x4088ff], [-11, 24, 9, 0x4a68e0, GEM.violet, 0x7078ff], [-4, -8, 18, 0x4068e8, GEM.silver, 0x6880ff], [-28, -15, 10, 0x4a70e8, GEM.azure, 0x7088ff], [-10, -34, 8, 0x4a78d8, GEM.ice, 0x90a8ff], [-37, -7, 7, 0x3a90d8, GEM.aqua, 0x50c0f0]],
    halls: [[6, 13, 22, 8], [-4, -8, 17, 16], [17, 25, 11, 8], [-11, 24, 8, 7.5], [-28, -16, 7.5, 7], [-10, -36, 7.5, 7], [-38, -7, 7, 6.5]],
    roofs: [[17, 25, 12], [4, 13, 16], [-10, 13, 14], [20, 13, 14], [-11, 24, 12], [-4, -8, 20], [-20, -12, 9], [-28, -16, 12], [-20, -29, 10], [-10, -35, 14], [-37, -7, 10]],
    tight: [[-19.5, -12, 5]],
    water: [{ path: [[-18, 12], [-8, 13.5], [3, 13], [14, 12.5], [28, 13]], w: 3.6 }, { path: [[14, 10], [13.5, -4], [13, -16], [6, -25], [-8, -25.5]], w: 2.6 }],
    flow: [0.55, 0.42, -19],
    pans: [[-11, 24, 5, 5], [16, 25, 4, 3], [-28, -16, 4, 4], [-37, -7, 4, 4]],
    runs: [{ pts: [[4, 20], [3, 13], [1, 4]], w: 3 }],
    flats: [[-10, -37, 5]],
    big: [[-4, -8, 12], [4, 13, 8]],
    crust: [-7.1, -37.7], mark: [25.5, 27.5, -1.0],
    dress(C, W) {
      const site = W.D.sites[0];
      Q.narrows(C, site, GEM.azure);
      Q.hoist(C, -10, -39, B3.hoist[2], false);
      Q.crates(C, -4.5, -36, 0.6);
      cascade(C, W, -12, 12.5, -1, 0, 10, 5);
      // the bridge: rails of ice and crystal
      for (let z = 8; z <= 18.5; z += 1.5) {
        const cx = z > 13 ? lerp(3, 4, (z - 13) / 9) : lerp(3, 0, (13 - z) / 13);
        for (const s of [-1, 1]) {
          const x = cx + s * 3.9;
          if (C.S.wetD(x, z) > 0.5) continue;
          spike(C.ice, x, -0.6, z, C.r(1.3, 2.3), 0.4, { bend: V(s * 0.3, 0, 0), glow: 0.5 });
          C.gem(x + s * 0.4, -0.5, z + 0.6, s * 0.5, 1, 0, C.r(1, 1.8), 0.22, 0x70d0ff);
        }
      }
      for (const [x, z, r] of [[-8, 14, 1.2], [12, 12, 1], [20, 14, 1.3], [13.5, -8, 1]]) lump(C.ice, C.R, x, WATER_Y - 0.1, z, r * 1.2, r * 0.9, r, 0x5a6a90, { stone: true, snow: 0.9 });
      for (const [x, z] of [[-10, 13], [-2, 13], [10, 13], [20, 13], [13.5, 2], [13.5, -10], [8, -23], [-4, -25.5]]) { C.lightAt(x, 1.5, z, 0x40a0ff, 1, 12); C.mist(x, 0.3, z, 5, 0x80c0ff, 0.08); }
      for (let i = 0; i < count(80); i++) C.flake(C.r(-16, 26), WATER_Y, 13 + C.r(-2, 2), -C.r(0.5, 1.4), 0xd0f0ff, { s: C.r(0.03, 0.06), k: 1.5, speed: 2 });
      floes(C, 14, 0.5, 1.3);
      Q.gauge(C, 22.6, 23.8, 2.4, true);
      // the chamber, watched over by feathered ice
      for (const s of [-1, 1]) for (let i = 0; i < 5; i++) {
        const x = -4 + s * (4 + i * 1.6), z = -22.3 + i * 0.2;
        if (i === 0) Q.column(C, -4 + s * 2.5, -22.5, 1.1, { top: ICE.violet });
        blade(C.ice, V(x, -0.3, z), V(s * (0.15 + i * 0.12), 1, 0), 7 - i * 0.8, 0.8, V(s * 1.5, 0, 0), V(0, 0, 1), { glow: 0.5 });
      }
      C.claim(-4, -22.5, 6);
      fall(C, 8, -8, 1, 0, 12, 5, { tiers: 3, light: 0x7090ff });
      fall(C, -4, -20, 0, -1, 12, 5.5, { tiers: 3, light: 0x7090ff });
      hero(C, -18.5, -3, 3.6, GEM.violet, [0.6, 1, 0], { alt: GEM.azure });
      hero(C, -18, -19, 3, GEM.ice, [0.6, 1, 0.2], { alt: GEM.silver });
      hero(C, -10, 6.5, 2.6, GEM.azure, [0.3, 1, -0.6]);
      hero(C, 9, 6.5, 2.4, GEM.ice, [-0.3, 1, -0.6]);
      C.shaft(-4, -8, 3, 0xb8c8ff, { power: 1.2, k: 0.1 });
      C.shaft(10, 13, 2, 0xa0c8ff, { y: WATER_Y, power: 1.1 });
      W.extra.push(aurora(C.U, [{ pts: [[-14, -14], [-4, -18], [6, -13]], y: 10.5, h: 4.5 }, { pts: [[-12, -3], [-4, -6], [5, -2]], y: 11, h: 4 }]));
      C.U.uAurora.value = 0.6;
      // side rooms
      fall(C, -11, 24, -1, 0.2, 8, 3.6, { light: 0x9080ff });
      hero(C, -10, 31, 2.8, GEM.violet, [0, 1, -0.6], { alt: GEM.ice });
      hero(C, -43, -8, 3.2, GEM.aqua, [0.6, 1, 0], { alt: GEM.ice });
      hero(C, 25, 20, 2.4, GEM.ice, [-0.6, 1, 0.2]);
      drift(C.ice, -40, 0, -3, 2.5, 0.8, 1.8);
      for (let i = 0; i < 4; i++) { C.K.mat(0x9a8878, 'wood'); C.K.rod([-42 + i * 0.5, 0.15 + i * 0.1, -11 + i * 0.4], [-40 + i * 0.3, 0.2, -12.5 + i * 0.9], 0.14, 0.1, 6, { bottom: true }); }
    },
  },
};

function landing(C) {
  Q.camp(C, P.digTable, 10, 24.5, -1.6);
  Q.post(C, -5.5, 32, 0, 32);
  Q.post(C, 6.5, 32, 0, 32);
  Q.crates(C, 10.5, 28.5, 0.4);
}
