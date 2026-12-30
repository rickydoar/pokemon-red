import './env/prebaked.js';
import { createHorizon } from '../sky.js';
import { setOverworldGround } from '../sky/horizon.js';
import { createNature } from '../nature.js';
import { makeLand, HORIZON } from './env/land.js';
import { buildLand, landTrees, outerWater } from './env/land-mesh.js';

// Land and mountains beyond the detailed terrain.
export function buildBackdrop(area, F) {
  const S = area.slice?.F, L = makeLand(F, S), { x, z, radius } = HORIZON;
  setOverworldGround((px, pz) => Math.max(0, L.height(px, pz)));
  // open the horizon where the eastern bay runs out to sea
  const u = (Math.atan2(F.x0 + F.w + 300 - x, z - (L.bayN + L.bayS) / 2 + 60) / (Math.PI * 2) + 1) % 1;
  createHorizon(area.scene, { x, z, radius, height: 260, openSouth: true, gap: [u, 0.07, 0.13] });
  area.scene.add(buildLand(L, F));
  const trees = createNature(landTrees(L, F), { batch: true });
  trees.object.name = 'backdrop-trees'; trees.object.userData.noReflect = true;
  area.scene.add(trees.object);
  area.updaters.push((dt, t, cam) => trees.update(dt, t, cam));
  area.backdrop = { land: L, outer: () => outerWater(L, F) };
  return area.backdrop;
}
