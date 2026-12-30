import { clamp, smooth } from '../../core.js';

// Shared geometry of a waterfall so the plunge churn on the water matches the falling sheet.

const registry = [];
// Held weakly, so fields of released areas can be collected.
export function registerField(F) { if (!registry.some((r) => r.deref() === F)) registry.push(new WeakRef(F)); if (registry.length > 4) registry.shift(); }
// The most recent field whose terrain actually carries this waterfall.
export function fieldAt(x, z, top) {
  for (let i = registry.length - 1; i >= 0; i--) {
    const F = registry[i].deref();
    if (F && F.contains(x, z) && [[4, 0], [-4, 0], [0, 4], [0, -4]].some(([a, b]) => Math.abs(F.height(x + a, z + b) - top) < 2.5)) return F;
  }
  return null;
}

export function fallsList(f) { return (Array.isArray(f) ? f : f ? [f] : []).filter((s) => s && Number.isFinite(s.x) && Number.isFinite(s.z)); }

export function fallsShape(spec, F = fieldAt(spec.x, spec.z, spec.top ?? 10)) {
  const top = spec.top ?? 10, bottom = Math.min(spec.bottom ?? 0, top - 1), width = Math.max(0.5, spec.width ?? 6);
  let dx = spec.dx ?? 0, dz = spec.dz ?? 1; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
  const H = Math.max(1, top - bottom);
  const level = top - 0.02; // water surface of the feeder, ~0.28 above the bed
  const lip = -1.5; // where the surface starts to bend over
  const scale = clamp(H / 15, 0.45, 1.6);
  const reach = 2.0 + 2.2 * scale; // horizontal travel from the bend to the base
  const r = 2.2 * scale;
  // along-flow offset at a given drop below the surface
  const along = (drop) => { const d = Math.max(0, drop); return lip + reach * (0.72 * (1 - Math.exp(-Math.pow(d / r, 0.62))) + 0.28 * Math.sqrt(clamp(d / H, 0, 1.2))); };
  const land = along(level - bottom);
  const wx = (a, c) => spec.x + dx * a - dz * c, wz = (a, c) => spec.z + dz * a + dx * c;
  const ground = F ? (a, c) => F.height(wx(a, c), wz(a, c)) : (a, c) => {
    const t = top + 0.6 - smooth(width * 0.75, width * 0.45, Math.abs(c)) * 0.9;
    const cl = smooth(1.4, -1.4, a); return bottom - 1 + (t - bottom + 1) * cl;
  };
  return { x: spec.x, z: spec.z, top, bottom, width, dx, dz, H, level, lip, scale, along, land, wx, wz, ground, F };
}
