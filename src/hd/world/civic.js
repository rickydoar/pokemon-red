import { createSite } from '../town.js';
import { buildBuilding } from '../town/buildings.js';

// Exteriors of every building outside Pallet Town. ctx: { area, F, buildings, G }.
// Returns { object, update(dt, t, camera), blocked }.
export function buildCivic({ area, F, buildings, G }) {
  const S = createSite({ area, F, layout: G, name: 'civic', seed: 100 });
  for (const b of buildings) S.chunk(b.x, F.height(b.x, b.z), b.z, b.ry, (C) => { buildBuilding(C, b); C.block(0, 0, Math.hypot(b.w, b.d) / 2 + 1); });
  return S.finish();
}
