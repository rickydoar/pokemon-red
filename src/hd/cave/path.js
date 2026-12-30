import { clamp } from '../../core.js';

// Walkable tunnel of Mt. Moon: [x, z, half width].
export const CAVE_PATH = [[0, 40, 6], [0, 26, 6], [-14, 14, 9], [-6, 0, 6], [12, -8, 10], [10, -24, 6], [-4, -34, 9], [-4, -48, 5]];
// Small walkable bays off the tunnel, so that pickups authored at its edge stay on the floor.
export const CAVE_NOOKS = [[-17.5, 4.5, 2.6]];

/** Signed distance to the edge of the walkable tunnel (negative inside). */
export function caveD(x, z) {
  let best = 1e9;
  for (let i = 0; i < CAVE_PATH.length - 1; i++) {
    const [ax, az, aw] = CAVE_PATH[i], [bx, bz, bw] = CAVE_PATH[i + 1];
    const dx = bx - ax, dz = bz - az, t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz), 0, 1);
    best = Math.min(best, Math.hypot(x - ax - dx * t, z - az - dz * t) - (aw + (bw - aw) * t));
  }
  for (const [nx, nz, r] of CAVE_NOOKS) best = Math.min(best, Math.hypot(x - nx, z - nz) - r);
  return best;
}

// Box [x0, z0, x1, z1] around the walkable cave.
export const CAVE_BOX = [-26, -56, 26, 48];
