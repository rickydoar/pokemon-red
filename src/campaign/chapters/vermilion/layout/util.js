import { along, curve, face } from '../../../geo.js';

export { face, curve };
export const N = Math.PI, S = 0, E = Math.PI / 2, W = -Math.PI / 2;

/** [x, z, yaw] standing at (x, z) and looking at (tx, tz). */
export const at = (x, z, tx, tz) => [x, z, face(x, z, tx, tz)];

/** [x, z, yaw] beside a path, looking across it. */
export const beside = (pts, t, off) => { const p = along(curve(pts, 1), t, off); return [+p.x.toFixed(1), +p.z.toFixed(1), +p.yaw.toFixed(3)]; };

/** Rectangle from its corners. */
export const box = (x0, z0, x1, z1, o = {}) => ({ rect: [(x0 + x1) / 2, (z0 + z1) / 2, Math.abs(x1 - x0) / 2, Math.abs(z1 - z0) / 2], ...o });
