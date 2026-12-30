import { G } from '../../../state.js';
import { shapeSet, face, along, bakeGrid } from '../../geo.js';
import { sevenBadges } from '../../world.js';

// Shared, Node-safe helpers for the Cinnabar chapter.

export const PI = Math.PI;
export const N = PI, S = 0, E = PI / 2, W = -PI / 2;
export { face, along, shapeSet };

export const has = (k) => !!G.S?.flags?.[k];
export const held = (k) => has(k) || !!G.S?.bag?.[k];
export const here = () => G.area?.id;
/** Whether the Viridian Gym has opened. */
export const lastGymOpen = () => sevenBadges(G.S?.flags);
/** [x, z, yaw] at (x, z) facing (tx, tz). */
export const toward = (x, z, tx, tz) => [x, z, face(x, z, tx, tz)];
export const goal = (t, area, [x, z], o = {}) => ({ t, area, x, z, ...o });

/** Rect shape from its edges. */
export const box = (x0, z0, x1, z1, o = {}) => ({ rect: [(x0 + x1) / 2, (z0 + z1) / 2, (x1 - x0) / 2, (z1 - z0) / 2], ...o });

export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

function hash(x, y) { let h = (x * 374761393 + y * 668265263) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
export function noise(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  return lerp(lerp(hash(xi, yi), hash(xi + 1, yi), u), lerp(hash(xi, yi + 1), hash(xi + 1, yi + 1), u), v);
}
export function fbm(x, y, oct = 3) { let a = 0.5, s = 0, f = 1, n = 0; for (let i = 0; i < oct; i++) { s += a * noise(x * f + i * 17.3, y * f + i * 9.1); n += a; a *= 0.5; f *= 2.03; } return s / n; }

export const SEA_Y = -0.9;

/**
 * Open sea around a set of islands. `isles` are shapes of dry land (walkable or not).
 * Returns the `water` list and a cached distance to the coast (negative on land).
 */
export function archipelago(isles, span = 600) {
  const set = shapeSet(isles, 80), b = set.box, m = 90;
  let grid = null;
  const coast = (x, z) => (grid ||= bakeGrid([b[0] - m, b[1] - m, b[2] + m, b[3] + m], 2, (a, c) => set.d(a, c, 80)))(x, z);
  return { set, coast, water: [{ rect: [0, 0, span, span] }, ...isles.map((s) => ({ ...s, cut: true }))] };
}

/** Seabed and beach profile for a coast distance. */
export function shore(c, top = 0.6, beach = 9, depth = 6) {
  if (c >= 0) return SEA_Y + 0.15 - Math.min(depth, c * 0.22 + c * c * 0.004 + 0.25 * smooth(0, 2, c));
  return lerp(SEA_Y + 0.15, top, smooth(0, beach, -c));
}

/** Registers story hooks that layout data (blocks, exits) can call once the story is installed. */
export const hooks = {};
export const useHook = (name) => (api, b) => hooks[name]?.(api, b);
