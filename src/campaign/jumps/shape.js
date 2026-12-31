import { clamp, lerp, smooth, noise } from '../../core.js';
import { shapeSet, curve } from '../geo.js';

// Geometry of one jump crossing. Pure math, usable in Node.
// Local frame: `v` runs along the crossing (from the near bank at -hd to the far bank at +hd),
// `u` runs across it. It matches the frame of Area.rect and the town kit.

const KIND = {
  gap: { len: 4.6, w: 2.6, hops: 1, drop: 4, label: 'Jump across the gap' },
  stones: { len: 9, w: 1.8, hops: 3, drop: 1.1, label: 'Hop across the stones' },
  hurdle: { len: 0.9, w: 2.4, hops: 1, drop: 0, label: 'Jump over' },
};
/** Distance beyond the lip at which a leap lands. */
export const LAND = 1.25;

export function compile(raw, area, walk) {
  const K = KIND[raw.kind];
  if (!K) throw new Error(`jumps: unknown kind ${raw.kind}`);
  let [x, z] = raw.at || [0, 0], yaw = raw.yaw || 0, len = raw.len ?? K.len;
  if (raw.from && raw.to) {
    const [ax, az] = raw.from, [bx, bz] = raw.to;
    x = (ax + bx) / 2; z = (az + bz) / 2; yaw = Math.atan2(bx - ax, bz - az); len = Math.hypot(bx - ax, bz - az);
  }
  const c = Math.cos(yaw), s = Math.sin(yaw), hd = len / 2, w = raw.w ?? K.w;
  const J = {
    label: K.label, drop: K.drop, hops: K.hops, ...raw,
    area, x, z, yaw, c, s, hd, w, len,
    open: raw.kind !== 'hurdle', // a pit or water lies in the band
  };
  J.u = (px, pz) => (px - x) * c - (pz - z) * s;
  J.v = (px, pz) => (px - x) * s + (pz - z) * c;
  J.wx = (u, v) => x + u * c + v * s;
  J.wz = (u, v) => z - u * s + v * c;
  J.at = (u, v) => ({ x: J.wx(u, v), z: J.wz(u, v) });

  // The barrier reaches past both edges of the walkable ground unless told otherwise.
  J.wing = Math.min(hd, 0.8);
  const reach = (sg, deep) => {
    let d = w;
    const inside = (q) => [-deep, 0, deep].some((v) => walk.d(J.wx(sg * q, v), J.wz(sg * q, v), 4) < 0.8);
    while (d < 30 && inside(d)) d += 0.5;
    return d;
  };
  const sp = raw.span ?? (raw.over ? w : null);
  // a pit may stop short of the barrier's ends; thinner wings close the rest
  const pit = raw.pit === undefined ? null : Array.isArray(raw.pit) ? raw.pit : [raw.pit, raw.pit];
  [J.left, J.right] = sp === null ? [reach(-1, pit ? J.wing : hd), reach(1, pit ? J.wing : hd)] : Array.isArray(sp) ? sp : [sp, sp];
  J.left = Math.max(J.left, w); J.right = Math.max(J.right, w);
  J.pl = pit ? Math.min(J.left, pit[0]) : J.left; J.pr = pit ? Math.min(J.right, pit[1]) : J.right;
  J.bound = Math.hypot(Math.max(J.left, J.right) + (raw.tail ?? 4) + 4, hd + 8);

  // footholds between the banks
  J.perches = [];
  const n = Math.max(1, Math.round(J.hops));
  J.hops = n;
  for (let i = 1; i < n; i++) {
    const v = lerp(-hd - 0.5, hd + 0.5, i / n), u = (i % 2 ? 1 : -1) * (raw.zig ?? 0.45);
    J.perches.push({ u, v, i, ...J.at(u, v) });
  }
  J.carve = J.open && !raw.over;
  J.dry = J.carve && J.kind === 'gap' && !raw.wet; // a chasm, cut cleanly out of the ground
  J.tail = raw.tail ?? (J.kind === 'gap' ? 3 : 4);
  J.seed = (Math.abs(x * 7.1 + z * 3.3) % 50) + 1;
  return J;
}

/** Whether a point lies in the barrier band, grown by m. */
export const inBand = (J, x, z, m = 0) => {
  if (Math.abs(x - J.x) > J.bound || Math.abs(z - J.z) > J.bound) return false;
  const u = J.u(x, z), v = J.v(x, z);
  if (u <= -J.left - m || u >= J.right + m) return false;
  return Math.abs(v) < (u < -J.pl || u > J.pr ? J.wing : J.hd) + m;
};

/** Half depth of a chasm at lateral offset u. build.js repeats this in GLSL. */
export function crackHalf(J, u, v) {
  const out = u < 0 ? -u - J.pl : u - J.pr, taper = 1 - smooth(0, J.tail, out), ph = J.seed + (v < 0 ? 0 : 2.1);
  const wob = J.square ? 0 : (Math.sin(u * 0.7 + ph) * 0.3 + Math.sin(u * 1.9 + ph * 1.7) * 0.12) * (0.4 + 0.6 * smooth(J.w * 0.6, J.w + 1.5, Math.abs(u)));
  return (J.hd + wob) * taper;
}

/** Signed distance outside the carved pit (negative inside). The pit tapers shut beyond the barrier. */
export function pitD(J, u, v) {
  if (J.dry) return Math.max(Math.abs(v) - crackHalf(J, u, v), (u < 0 ? -u - J.pl : u - J.pr) - J.tail);
  const out = u < 0 ? -u - J.pl : u - J.pr;
  const taper = out > 0 ? 1 - smooth(0, J.tail, out) : 1;
  const wob = J.square ? 0 : (noise(u * 0.35 + J.seed, v < 0 ? 3.1 : 9.7) - 0.5) * (Math.abs(u) < J.w ? 0.25 : 0.9);
  const half = J.hd * (0.15 + 0.85 * taper) + wob * taper;
  return Math.max(Math.abs(v) - half, out - J.tail);
}

/** Height of the ground at a point once the pit is carved. `rim` is the level of the banks. */
export function carveAt(J, x, z, h, rim) {
  const u = J.u(x, z), v = J.v(x, z), d = pitD(J, u, v);
  if (d > 1.6) return h;
  const k = smooth(1.2, -0.8, d), floor = rim - J.drop * (0.8 + 0.2 * smooth(0, -J.hd, d));
  return Math.min(h, lerp(h, floor, k));
}

/** Walkable shapes of a raw area definition. */
export function walkOf(D) {
  const g = D.ground || (D.size ? [{ rect: [0, 0, D.size[0] / 2, D.size[1] / 2] }] : []);
  return shapeSet([...g, ...(D.trails || []).map((t) => ({ path: t.sharp ? t.pts : curve(t.pts, t.w ?? 3.2), w: t.w ?? 3.2, sharp: true }))]);
}

export const laneU = (J, u, m = 0.5) => clamp(u, -Math.max(0, J.w - m), Math.max(0, J.w - m));
