import { fbm, smooth } from '../../../../../core.js';
import { SITES } from '../../layout/route12.js';
import { count } from './ctx.js';

// Woods and undergrowth around the routes, each stretch with its own mix.

const MIX = {
  grove: { d: 1.3, trees: ['canopy', 'tree', 'tree', 'birch', 'blossom'], bush: ['bush', 'monstera'], low: ['fern', 'fern', 'tuft'], fl: [3, 4, 7] },
  north: { d: 1.0, trees: ['willow', 'pine', 'duskwillow', 'cypress', 'duskpine', 'tree'], bush: ['bush', 'duskbush', 'bush'], low: ['duskgrass', 'tuft'], fl: [4, 4, 0, 3] },
  west: { d: 0.9, trees: ['tree', 'pine', 'willow', 'tree', 'birch'], bush: ['bush'], low: ['fern', 'tuft'], fl: [0, 1, 3] },
  r13: { d: 0.75, trees: ['tree', 'tree', 'birch', 'ginkgo', 'willow'], bush: ['bush'], low: ['tuft', 'fern'], fl: [0, 1, 5, 6] },
  r14: { d: 0.16, trees: ['tree', 'ginkgo', 'tree'], bush: ['bush'], low: ['drygrass', 'tuft', 'drygrass'], fl: [1, 0, 6, 5] },
  r15: { d: 0.8, trees: ['blossom', 'tree', 'blossom', 'birch', 'cypress'], bush: ['bush', 'hibiscus'], low: ['tuft', 'fern'], fl: [2, 7, 2, 0] },
};

function mixAt(x, z) {
  if (Math.hypot(x - SITES.grove[0], z - SITES.grove[1]) < 34 && z < 80) return MIX.grove;
  if (z < -100) return MIX.north;
  if (z < 44) return MIX.west;
  if (x > -6) return MIX.r13;
  if (x > -48 || (z > 112 && x > -70)) return MIX.r14;
  return MIX.r15;
}

const VARIANT = (kind, M, r) => (kind === 'cypress' ? { variant: M === MIX.north ? 2 : r < 0.5 ? 0 : 1 } : kind === 'hibiscus' ? { variant: r < 0.6 ? 0 : 2 } : kind === 'monstera' ? { variant: 0 } : {});

export function buildWoods(B) {
  const { ctx, F, def: D } = B, [x0, z0, x1, z1] = ctx.box, area = (x1 - x0) * (z1 - z0), R = B.roll;
  const road = (x, z) => (z < -120 && Math.abs(x - 70) < 11) || (x < -118 && Math.abs(z - 100) < 11) || (z < -122 && z > -132 && Math.abs(x - 70) < 14) || (x < -120 && x > -130 && Math.abs(z - 100) < 20);
  const islet = (x, z) => D.plan.ISLETS.some((I) => Math.hypot((x - I[0]) / I[2], (z - I[1]) / I[3]) < 1.3);
  // keep the views toward the mills and across the pasture open
  const vista = (x, z) => Math.hypot(x + 12, z - 96) < 24;
  const plant = (k, x, z, s, M, o = {}) => B.plant(k, x, z, s, { ...VARIANT(k, M, R()), ...o });

  // blossom avenue beyond the west gate, cypresses beyond the north gate
  for (let i = 0; i < 6; i++) for (const s of [-1, 1]) {
    const x = -132 - i * 9, z = 100 + Math.sin((x + 122) * 0.07) * smooth(-124, -150, x) * 5 + s * 8;
    B.plant('blossom', x, z, 1.1, { space: 3 });
    const zz = -136 - i * 9, xx = 70 + Math.sin((zz + 124) * 0.06) * smooth(-126, -150, zz) * 5 + s * 7;
    B.plant(i % 2 ? 'cypress' : i % 4 ? 'willow' : 'duskwillow', xx, zz, 1.05, { space: 3, variant: i % 2 ? 2 : 0 });
  }

  for (let i = 0; i < (area / 14) * 1.1; i++) {
    const x = B.rnd(x0, x1), z = B.rnd(z0, z1), e = ctx.edge(x, z), r = R(), s = B.rnd(0.9, 1.5);
    if (e < 4 || e > 80 || ctx.water(x, z) < 5 || road(x, z) || islet(x, z) || vista(x, z)) continue;
    const M = mixAt(x, z), clump = fbm(x * 0.04, z * 0.04, 3);
    if (r > M.d * (e > 10 ? smooth(0.3, 0.5, clump) : 0.8)) continue;
    if (F.mask('rock', x, z) > 0.5 || ctx.slope(x, z) > 0.9 || !B.free(x, z, 2.5)) continue;
    let k = B.pick(M.trees);
    if (k === 'canopy' && e < 7) k = 'tree';
    plant(k, x, z, s, M, { space: 2.4 });
  }
  for (let i = 0; i < count(area / 14); i++) {
    const x = B.rnd(x0, x1), z = B.rnd(z0, z1), e = ctx.edge(x, z);
    if (ctx.water(x, z) < 3 || e > 30 || islet(x, z) || F.mask('grass', x, z) < 0.6) continue;
    const M = mixAt(x, z), r = R(), tint = M.fl[Math.floor(fbm(x * 0.06, z * 0.06 + 9, 2) * 12) % M.fl.length];
    if (e > 1.5 && e < 9) {
      if (!B.free(x, z, 0.8)) continue;
      if (r < 0.35 * Math.max(0.4, M.d)) plant(B.pick(M.bush), x, z, B.rnd(0.8, 1.4), M, { space: 1 });
      else if (r < 0.42) B.plant('rock', x, z, B.rnd(0.7, 1.3), { space: 1 });
      else if (r < 0.72) B.plant('flowers', x, z, B.rnd(0.9, 1.4), { tint, space: 0.6 });
      else plant(B.pick(M.low), x, z, B.rnd(0.9, 1.4), M, { space: 0.5 });
    } else if (e >= 9) {
      if (!B.free(x, z, 0.8)) continue;
      if (M === MIX.r14) {
        if (fbm(x * 0.08, z * 0.08, 2) > 0.5 && r < 0.4) B.plant('flowers', x, z, B.rnd(1, 1.6), { tint, space: 0.8 });
        else if (r < 0.5) B.plant('drygrass', x, z, B.rnd(1, 1.6), { space: 0.8 });
      } else if (r < 0.02) B.plant('log', x, z, 1.1, { space: 1.5 });
      else if (r < 0.08) plant(B.pick(M.bush), x, z, B.rnd(1, 1.5), M, { space: 1.5 });
    } else if (e < -0.5 && F.mask('tall', x, z) < 0.05 && ctx.road(x, z) > 0.8 && fbm(x * 0.12 + 40, z * 0.12, 3) > 0.5 && B.free(x, z, 0.6) && B.clear(x, z, 2)) {
      B.plant('flowers', x, z, B.rnd(0.8, 1.2), { tint, space: 0.6 });
    }
  }
  for (let i = 0; i < 60; i++) {
    const x = B.rnd(x0, x1), z = B.rnd(z0, z1), e = ctx.edge(x, z);
    if (e > 8 && e < 45 && ctx.water(x, z) > 6 && !road(x, z) && B.free(x, z, 3)) B.plant(z < -100 ? 'duskboulder' : 'boulder', x, z, B.rnd(0.8, 1.8), { space: 3 });
  }

  // hold the builder's own scatter back from the hand-dressed stretches
  const hold = (x, z, r) => ctx.take(x, z, r);
  for (let x = -50; x <= 12; x += 8) for (let z = 66; z <= 140; z += 8) if (ctx.edge(x, z) > -4) hold(x, z, 6);
  for (let z = -130; z > -190; z -= 6) hold(70, z, 8);
  for (let x = -126; x > -190; x -= 6) hold(x, 100, 8);
  for (const I of D.plan.ISLETS) hold(I[0], I[1], I[2] + 4);
  hold(...SITES.grove, 16); hold(-82, 76, 6); hold(-8, 98, 14);
  for (const [x, z] of [[58, 70], [14, 88], [-20, 100]]) hold(x, z, 6);
  for (let x = 14; x <= 60; x += 6) for (let z = 56; z <= 106; z += 6) if (ctx.edge(x, z) < 6) hold(x, z, 4.5);
}
