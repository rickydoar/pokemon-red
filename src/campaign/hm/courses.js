import { clamp, smooth } from '../../core.js';
import { curve } from '../geo.js';

// Gentle currents for open water. Pure geometry, usable in Node.
// A current only ever helps a rider who steers along it. Riders going against it, across it or
// resting feel nothing, so the water stays free in every direction.

/** Strongest help any current gives, in metres per second. Riding pace is 7.5. */
export const MAX_ASSIST = 2;

const r2 = (v) => +v.toFixed(2);

/** Nearest point on a polyline: { d, i, t, ux, uz, s } with s the distance along it. */
export function nearest(pts, x, z) {
  let best = { d: 1e9, i: 0, t: 0, ux: 0, uz: 1, s: 0 }, acc = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, az] = pts[i], [bx, bz] = pts[i + 1], l = Math.hypot(bx - ax, bz - az) || 1e-6, ux = (bx - ax) / l, uz = (bz - az) / l;
    const t = clamp((x - ax) * ux + (z - az) * uz, 0, l), d = Math.hypot(x - ax - ux * t, z - az - uz * t);
    if (d < best.d) best = { d, i, t: t / l, ux, uz, s: acc + t };
    acc += l;
  }
  best.len = acc;
  return best;
}

/** A current along `pts`, `w` metres to either side. `speed` 0 makes it scenery only. */
export function stream(pts, w = 5, speed = 1.6, o = {}) {
  const line = pts.length > 2 ? curve(pts, w).map(([x, z]) => [r2(x), r2(z)]) : pts;
  const xs = line.map((p) => p[0]), zs = line.map((p) => p[1]);
  return { pts: line, w, speed: Math.min(speed, MAX_ASSIST), box: [Math.min(...xs) - w, Math.min(...zs) - w, Math.max(...xs) + w, Math.max(...zs) + w], ...o };
}

/** A slow eddy turning around `c` between radii r0 and r1. */
export function eddy(c, r0, r1, { speed = 0, arcs = 3, from = 1.9 } = {}) {
  const mid = (r0 + r1) / 2, P = (a, r) => [r2(c[0] + Math.cos(a) * r), r2(c[1] + Math.sin(a) * r)];
  const span = (Math.PI * 2) / arcs, lanes = [];
  for (let i = 0; i < arcs; i++) {
    const pts = [];
    for (let k = 0; k <= 6; k++) pts.push(P(from + i * span + (k / 6) * span * 0.72, mid));
    lanes.push(stream(pts, (r1 - r0) / 2, speed));
  }
  return { lanes, eddy: { c, r0, r1 }, way: [P(from, r1 + 4), P(from, mid), P(from, r0 - 3)] };
}

/** Velocity of the water at a point, written to out. */
export function current(lanes, x, z, out) {
  out.x = out.z = 0;
  for (const l of lanes) {
    if (!l.speed || x < l.box[0] || z < l.box[1] || x > l.box[2] || z > l.box[3]) continue;
    const n = nearest(l.pts, x, z); if (n.d > l.w) continue;
    const v = Math.min(l.speed, MAX_ASSIST) * smooth(l.w, l.w * 0.5, n.d) * smooth(0, 4, n.s) * smooth(n.len, n.len - 4, n.s);
    if (v > Math.hypot(out.x, out.z)) { out.x = n.ux * v; out.z = n.uz * v; }
  }
  return out;
}

/**
 * The help a rider steering along (mx, mz) gets from water moving at v. Scales v in place.
 * With `both`, the water helps in either direction along its line.
 */
export function assist(v, mx, mz, both = false) {
  const s = Math.hypot(v.x, v.z), m = Math.hypot(mx, mz);
  if (!s || m < 0.1) { v.x = v.z = 0; return v; }
  let dot = (v.x * mx + v.z * mz) / (s * m), sign = 1;
  if (both && dot < 0) { dot = -dot; sign = -1; }
  const k = smooth(0.5, 0.9, dot) * sign;
  v.x *= k; v.z *= k;
  return v;
}
