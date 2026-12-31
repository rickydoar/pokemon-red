import { G } from '../../../state.js';

// Small helpers shared by the layouts, story and scenery of the League chapter. Safe in Node.

export const PI = Math.PI, N = PI, S = 0, E = PI / 2, W = -PI / 2;

export const has = (k) => !!G.S?.flags[k];
export const owns = (k) => has(k) || !!G.S?.bag[k];

/** A rectangle from its corners. */
export const box = (x0, z0, x1, z1, more) => ({ rect: [(x0 + x1) / 2, (z0 + z1) / 2, Math.abs(x1 - x0) / 2, Math.abs(z1 - z0) / 2], ...more });

/**
 * Obstacle models. Layouts name a model with `look`; scenery registers a builder
 * `(A, b) => Object3D` under that name before any area is built.
 */
export const LOOKS = {};
export const block = (b) => ({ ...b, model: (A, q) => LOOKS[q.look]?.(A, q) || null });

/** Spots kept clear of scenery: [x, z, yaw] entries, nested in objects or arrays. */
export function keepClear(spots, r = 2.2, out = []) {
  if (Array.isArray(spots) && typeof spots[0] === 'number') out.push([spots[0], spots[1], r]);
  else if (spots && typeof spots === 'object') for (const v of Object.values(spots)) keepClear(v, r, out);
  return out;
}

/** Objective pointing at a spot. */
export const goal = (t, area, at, more) => ({ t, area, x: at[0], z: at[1], ...more });
