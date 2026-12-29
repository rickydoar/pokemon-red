import { createSurface } from './water/surface.js';
import { createFalls } from './water/waterfall.js';
export { WATER_PALETTES } from './water/style.js';
// Returns { object, update(dt, t, camera), ripple(x, z, strength) }.
// Extras: opts.reflections (bool) overrides planar reflections; result.setReflections(on), result.dispose().
// Flow: opts.flow is one polyline [[x,z],...]; opts.flows (or opts.flow) also takes a list of
//   polylines or { pts, width (half width), strength (0..1), basin (true keeps flow in wide water) }.
// Sea: opts.sea true/false forces sea or calm water; a function (x,z)=>0..1 marks where it is sea.
// Style (all optional, defaults keep the original look):
//   palette: preset name (see WATER_PALETTES), a single color, [shallow, deep], [shallow, mid, deep]
//     or { preset, clear, shallow, mid, deep, abyss, foam, ...any style value below }.
//   clarity, depth, waves, scale, speed, flowSpeed, foam (strength), caustics, sparkle,
//   reflectivity, opacity: multipliers. glow: added self-illumination (0 by default).
export function createWater(F, opts = {}) { return createSurface(F, opts); }
// spec: { x, z, top, bottom, width, dx, dz }. (x,z) is the lip; (dx,dz) the flow direction.
// Optional palette on spec or in opts recolors the falling water.
export function createWaterfall(spec, opts) { return createFalls(spec, opts); }
