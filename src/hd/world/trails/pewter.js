// Hand-placed scenery for the side trails in src/explore/areas/pewter.js.
// ctx is the region context described in ../index.js, plus ctx.trails, ctx.finds and ctx.folk of this set.
// The scenery itself (./pewter/sites.js) is built by ../regions/pewter.js so it shares that region's fires and glows.
import * as THREE from 'three';
import { shapeGround, SHAPED } from './pewter/ground.js';

/** Runs before the region's own scenery, so landmarks placed here keep their space. */
export function reserve(ctx) {
  const { F, G } = ctx;
  if (!F.C || !shapeGround(F, G)) return;
  const U = F.uniforms; if (!U?.uFieldH) return;
  const tex = U.uFieldH.value, [x0, z0, x1, z1] = SHAPED;
  for (let j = z0 - F.z0; j <= z1 - F.z0; j++) for (let i = x0 - F.x0; i <= x1 - F.x0; i++) { const k = j * F.nx + i; tex.image.data[k] = THREE.DataUtils.toHalfFloat(F.H[k]); }
  for (const u of ['uFieldH', 'uFieldA', 'uFieldB', 'uFieldC']) U[u].value.needsUpdate = true;
}

/** Runs after the region's own scenery and before the generic edge dressing. */
export function build(ctx) {}
