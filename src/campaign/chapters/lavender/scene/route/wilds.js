import { fbm, noise, lerp } from '../../../../../core.js';
import { along } from '../../../../geo.js';
import { floorDist, waterDist, vista, mine, CAVE, HOLLOW, ROADLINE } from './plan.js';
import { Q } from './rock.js';

// Sparse pines, scrub and loose stone across the pass.

export function buildWilds(W) {
  const { F, V, R, ctx } = W, [x0, z0, x1, z1] = ctx.box;
  const nearCave = (x, z, r) => Math.hypot(x - CAVE.x, z - CAVE.z) < r;

  // a few solid boulders on the verges, fixed at every quality
  for (let i = 0; i < 120; i++) {
    const p = along(ROADLINE, R(), (R() < 0.5 ? -1 : 1) * (6 + R() * 8)), s = 0.4 + R() * 0.4, k = R();
    if (W.walk(p.x, p.z) > -1 || W.tall(p.x, p.z, 2) || waterDist(p.x, p.z) < 6 || nearCave(p.x, p.z, 16) || !W.ok(p.x, p.z, 2.5) || !ctx.free(p.x, p.z, 3)) continue;
    if (k < 0.5) { W.rocks(p.x, p.z).rock(p.x, F.height(p.x, p.z), p.z, s * 1.2); W.A.circ(p.x, p.z, s * 1.2); ctx.take(p.x, p.z, 2.5); }
    else if (k < 0.62) W.add('pine', p.x, p.z, 0.7 + s * 0.3, { solid: 0.45, space: 3 });
  }

  // pines in loose clumps on the benches
  const nT = Math.round(5200 * lerp(0.7, 1.1, (Q - 0.4)));
  for (let i = 0; i < nT; i++) {
    const x = x0 + V() * (x1 - x0), z = z0 + V() * (z1 - z0);
    if (!mine(x, z, 4)) continue;
    const e = floorDist(x, z);
    if (e < 2 || waterDist(x, z) < 4 || vista(x, z) > 0.2 || nearCave(x, z, 22)) continue;
    const west = x < -135, grove = fbm(x * 0.045 + 9, z * 0.045, 3);
    if (grove < (west ? 0.4 : 0.5)) continue;
    if (W.slope(x, z) > 0.75 || !ctx.free(x, z, west ? 2.4 : 3.2)) continue;
    const r = V(), kind = west && r < 0.5 ? 'tree' : r < 0.06 ? 'maple' : r < 0.1 ? 'ginkgo' : 'pine';
    W.add(kind, x, z, 0.75 + V() * 0.6 + Math.min(e, 60) * 0.005, { space: west ? 2.4 : 3.2, y: F.height(x, z) - 0.2 });
  }

  // scrub and stone at the foot of the walls, pebbles and dry flowers on the floor
  const n = Math.round(9000 * Q);
  for (let i = 0; i < n; i++) {
    const x = -160 + V() * 220, z = -85 + V() * 170, e = floorDist(x, z);
    if (e > 12 || waterDist(x, z) < 4 || nearCave(x, z, 9)) continue;
    const r = V(), s = V();
    if (ctx.road(x, z) < 0.8 || W.tall(x, z, 0.5) || !ctx.free(x, z, 0.7) || Math.hypot(x - HOLLOW.x, z - HOLLOW.z) < 10) continue;
    if (e > 0.2) {
      if (W.slope(x, z) > 0.8) continue;
      if (r < 0.3) W.add('rock', x, z, 0.7 + s * 1.0, { space: 0.9 });
      else if (r < 0.36) W.add('boulder', x, z, 0.6 + s * 0.5, { space: 1.8 });
      else if (r < 0.62) W.add(s < 0.6 ? 'autumnbush' : 'bush', x, z, 0.6 + s * 0.6, { space: 0.9 });
      else if (r < 0.72) W.add('fern', x, z, 0.8 + s * 0.5, { space: 0.7 });
      else if (r < 0.75) W.add('stump', x, z, 1, { space: 1.2 });
      else if (r < 0.77) W.add('log', x, z, 1, { space: 2.2 });
      continue;
    }
    if (!W.ok(x, z, 0)) continue;
    const g = F.mask('grass', x, z);
    if (g > 0.7 && fbm(x * 0.11 + 40, z * 0.11, 3) > 0.58 && r < 0.5) W.add('flowers', x, z, 0.7 + s * 0.5, { tint: [1, 5, 6, 1, 4][Math.floor(noise(x * 0.07, z * 0.07) * 4.99)], space: 0.8 });
    else if (r < 0.16) W.add('pebbles', x, z, 0.9 + s * 0.8, { space: 1.2, tint: 0xd8c0a8 });
    else if (r < 0.2 && e > -4) W.add('fern', x, z, 0.6 + s * 0.3, { space: 1 });
  }
}
