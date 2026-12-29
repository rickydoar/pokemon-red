import { createSurface } from './water/surface.js';
import { createFalls } from './water/waterfall.js';
// Returns { object, update(dt, t, camera), ripple(x, z, strength) }.
// Extras: opts.reflections (bool) overrides planar reflections; result.setReflections(on), result.dispose().
export function createWater(F, opts = {}) { return createSurface(F, opts); }
// spec: { x, z, top, bottom, width, dx, dz }. (x,z) is the lip; (dx,dz) the flow direction.
export function createWaterfall(spec) { return createFalls(spec); }
