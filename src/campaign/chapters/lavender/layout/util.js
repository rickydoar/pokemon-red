import { face, along, curve } from '../../../geo.js';

export const PI = Math.PI;
export const N = PI, S = 0, E = PI / 2, W = -PI / 2;

/** [x, z, yaw] facing a target. */
export const at = (x, z, tx, tz) => [x, z, face(x, z, tx, tz)];
/** [x, z, yaw] beside a path, facing across it. */
export const beside = (pts, t, off) => { const p = along(curve(pts, 4), t, off); return [+p.x.toFixed(2), +p.z.toFixed(2), +p.yaw.toFixed(3)]; };
export const near = (p, [x, z], r) => Math.hypot(p.x - x, p.z - z) < r;
/** Rectangle from its corners. */
export const box = (x0, z0, x1, z1, o = {}) => ({ rect: [(x0 + x1) / 2, (z0 + z1) / 2, Math.abs(x1 - x0) / 2, Math.abs(z1 - z0) / 2], ...o });

/** Merges the scenery tuning of an area over its layout. */
export function dress(def, look = {}) {
  const o = { ...def, ...look };
  for (const k of ['terrain', 'env', 'shell', 'look', 'cam', 'ambient', 'waterLook', 'horizon']) {
    if (def[k] && look[k] && typeof def[k] === 'object' && typeof look[k] === 'object') o[k] = { ...def[k], ...look[k] };
  }
  return o;
}
