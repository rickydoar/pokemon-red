import { TRAILS, FINDS, FOLK, TRAIL_SPOTS, trailAt, trailDist, trailGrass, alongTrail } from '../../../explore/trails.js';
import { fbm } from '../../../core.js';
import * as pallet from './pallet.js';
import * as viridian from './viridian.js';
import * as forest from './forest.js';
import * as pewter from './pewter.js';
import * as cerulean from './cerulean.js';
import * as cape from './cape.js';

// Scenery along the side trails. Each set has its own module; this file adds the shared edge dressing.

const MODS = { pallet, viridian, forest, pewter, cerulean, cape };
const LOOK = {
  pallet: { trees: ['tree', 'tree', 'blossom'], bush: 'bush', small: ['fern', 'flowers', 'flowers', 'rock'] },
  viridian: { trees: ['tree', 'tree', 'birch'], bush: 'bush', small: ['fern', 'flowers', 'flowers', 'rock'] },
  forest: { trees: ['tree', 'pine', 'birch'], bush: 'bush', small: ['fern', 'fern', 'mushroom', 'stump'] },
  pewter: { trees: ['maple', 'autumn', 'ginkgo'], bush: 'autumnbush', small: ['rock', 'fern', 'pebbles', 'rock'] },
  cerulean: { trees: ['blossom', 'tree', 'willow'], bush: 'bush', small: ['flowers', 'flowers', 'fern', 'rock'] },
  cape: { trees: ['tree', 'pine', 'tree'], bush: 'bush', small: ['flowers', 'rock', 'fern', 'flowers'] },
};

export const reserveSpots = (take) => { for (const [x, z, r] of TRAIL_SPOTS) take(x, z, r); };

/** Wraps a region context. Call reserve() before the region builds and dress() after. */
export function trailScenery(id, base) {
  const mod = MODS[id], of = (l) => l.filter((o) => o.set === id);
  const ctx = { ...base, trails: of(TRAILS), finds: of(FINDS), folk: of(FOLK), add: (k, x, z, s, o = {}) => base.add(k, x, z, s, { ...o, trail: true }) };
  return {
    reserve() { mod.reserve?.(ctx); },
    dress() { mod.build?.(ctx); ctx.decorate?.(); edge(ctx, LOOK[id]); },
  };
}

function edge(ctx, L) {
  const { F, G, R } = ctx, pick = (a) => a[Math.floor(R() * a.length)];
  const ok = (x, z, r) => ctx.owns(x, z) && G.waterDist(x, z) > r + 0.5 && F.height(x, z) > -0.3 && ctx.free(x, z, r) && G.roadDist(x, z) > 0.5;
  for (const t of ctx.trails) {
    if (t.dress === false) continue;
    const hid = t.kind === 'hidden';
    for (const p of alongTrail(t, hid ? 2.2 : 3)) for (const side of [-1, 1]) {
      const at = (o) => [p.x + p.nx * side * (p.w + o) + (R() - 0.5), p.z + p.nz * side * (p.w + o) + (R() - 0.5)];
      const roll = R();
      let [x, z] = at(hid ? 0.6 : 1);
      if (roll < (hid ? 0.8 : 0.45) && trailDist(x, z) > 0.2 && ok(x, z, 0.8)) {
        if (R() < 0.6) ctx.add(L.bush, x, z, 0.8 + R() * 0.5, { space: 0.9 });
        else ctx.add(pick(L.small), x, z, 0.8 + R() * 0.5, { space: 0.6, tint: Math.floor(fbm(x * 0.05, z * 0.05) * 10) });
      }
      [x, z] = at(3 + R() * 3);
      if (R() < (hid ? 0.5 : 0.3) && trailDist(x, z) > 2.2 && G.roadDist(x, z) > 3 && ok(x, z, 2.2) && F.mask('rock', x, z) < 0.4) ctx.add(pick(L.trees), x, z, 0.85 + R() * 0.4, { space: 2.4 });
    }
  }
}

/** True when scenery scattered by a region would block a trail lane or a spot. */
export function blocksTrail(it, roadDist) {
  if (it.trail) return false;
  const tr = trailAt(it.x, it.z);
  if (tr.t && tr.d < 0.3 && roadDist(it.x, it.z) > 0) return true;
  if (tr.t && tr.c < 2.4 && !/flowers|pebbles|fern/.test(it.kind)) return true;
  if (trailGrass(it.x, it.z) && !/flowers|fern/.test(it.kind)) return true;
  for (const [x, z, r] of TRAIL_SPOTS) if (Math.hypot(x - it.x, z - it.z) < r * 0.8) return true;
  return false;
}
