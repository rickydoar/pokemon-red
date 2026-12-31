import { clamp, smooth } from '../../core.js';
import { shapeSet, curve } from '../geo.js';

// Geometry of climbable blocks. Pure math, usable in Node.
// A site's local frame has `u` across and `v` along its heading, matching Area.rect and the town kit.

/** Feel of the jump around blocks. */
export const TUNE = {
  height: 1.1,    // apex of a jump
  air: 0.72,      // seconds in the air on level ground
  step: 0.28,     // rise walked up without jumping
  ledge: 0.25,    // how far below a top the feet may be and still catch it coming down
  body: 0.3,      // radius kept from the side of a block
  foot: 0.18,     // how far past an edge the player still stands
  coyote: 0.16,   // seconds a jump still works after walking off an edge
  buffer: 0.2,    // seconds an early press is remembered
  pace: 5,        // walking speed carried through the air
  dash: 7.5,      // the same while sprinting
  near: 7,        // distance from a site within which this handling applies
  climb: 0.95,    // highest rise the planner attempts
  reach: 2.8,     // longest jump the planner attempts
};
/** How far above the feet a top may be and still be caught. */
export const catchOf = (vy) => (vy > 0 ? 0.12 : TUNE.ledge);
export const GRAV = (8 * TUNE.height) / (TUNE.air * TUNE.air), V0 = (4 * TUNE.height) / TUNE.air;

export function frame(x, z, yaw) {
  const c = Math.cos(yaw), s = Math.sin(yaw);
  return {
    x, z, yaw, c, s,
    u: (px, pz) => (px - x) * c - (pz - z) * s,
    v: (px, pz) => (px - x) * s + (pz - z) * c,
    wx: (u, v) => x + u * c + v * s,
    wz: (u, v) => z - u * s + v * c,
    at: (u, v) => ({ x: x + u * c + v * s, z: z - u * s + v * c }),
  };
}

/** Walkable shapes of a raw area definition. */
export function walkOf(D) {
  const g = D.ground || (D.size ? [{ rect: [0, 0, D.size[0] / 2, D.size[1] / 2] }] : []);
  return shapeSet([...g, ...(D.trails || []).map((t) => ({ path: t.sharp ? t.pts : curve(t.pts, t.w ?? 3.2), w: t.w ?? 3.2, sharp: true }))]);
}

/** How far walkable ground reaches sideways from a site at local v. */
export function reachOf(F, walk, sg, v = 0, from = 1) {
  let d = from;
  while (d < 24 && [-0.6, 0, 0.6].some((o) => walk.d(F.wx(sg * d, v + o), F.wz(sg * d, v + o), 4) < 0.6)) d += 0.5;
  return d;
}

/** Signed distance from a point to a block's footprint (negative inside). */
export function dist(b, x, z) {
  const dx = x - b.x, dz = z - b.z;
  if (b.r) return Math.hypot(dx, dz) - b.r;
  const qx = Math.abs(dx * b.c - dz * b.s) - b.hw, qz = Math.abs(dx * b.s + dz * b.c) - b.hd;
  return Math.hypot(Math.max(qx, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qz), 0);
}

/** Pushes p out of a block grown by r. Returns whether it moved. */
export function pushOut(b, p, r) {
  const dx = p.x - b.x, dz = p.z - b.z;
  if (b.r) {
    const d = Math.hypot(dx, dz), R = b.r + r;
    if (d >= R) return false;
    const k = d > 1e-5 ? R / d : 0;
    p.x = d > 1e-5 ? b.x + dx * k : b.x + R; p.z = d > 1e-5 ? b.z + dz * k : b.z;
    return true;
  }
  const lx = dx * b.c - dz * b.s, lz = dx * b.s + dz * b.c;
  let ox = lx - clamp(lx, -b.hw, b.hw), oz = lz - clamp(lz, -b.hd, b.hd);
  const d = Math.hypot(ox, oz);
  if (d >= r) return false;
  if (d < 1e-5) {
    const a = b.hw - Math.abs(lx), e = b.hd - Math.abs(lz);
    if (a < e) { ox = Math.sign(lx || 1) * (a + r); oz = 0; } else { ox = 0; oz = Math.sign(lz || 1) * (e + r); }
  } else { ox *= (r - d) / d; oz *= (r - d) / d; }
  p.x += ox * b.c + oz * b.s; p.z += -ox * b.s + oz * b.c;
  return true;
}

/** Half depth of a pool at lateral offset u. Pools taper shut past their ends. */
export function poolHalf(P, u) {
  const out = Math.abs(u) - P.w;
  return (P.d + Math.sin(u * 0.6 + P.seed) * 0.12) * (1 - smooth(0, P.tail, out));
}
export const poolD = (P, u, v) => Math.max(Math.abs(v - P.v) - poolHalf(P, u), Math.abs(u) - P.w - P.tail);

/** Turns a raw site into world-space blocks. */
export function compile(raw, area, walk) {
  const [x, z] = raw.at, S = { ...raw, area, ...frame(x, z, raw.yaw || 0) };
  S.reach = (sg, v = 0, from = 1) => reachOf(S, walk, sg, v, from);
  const parts = typeof raw.parts === 'function' ? raw.parts(S) : raw.parts;
  S.blocks = parts.map((q, i) => {
    const yaw = S.yaw + (q.ry || 0), b = { look: raw.look, ...q, i, site: S, x: S.wx(q.u, q.v), z: S.wz(q.u, q.v), yaw, c: Math.cos(yaw), s: Math.sin(yaw) };
    if (!q.r) { b.hw = q.w / 2; b.hd = q.d / 2; }
    b.ext = q.r || Math.hypot(b.hw, b.hd);
    return b;
  });
  if (raw.pool) {
    const P = { v: 0, tail: 3, ...raw.pool, seed: Math.abs(x * 0.7 + z * 0.3) % 6 };
    P.w ??= Math.max(S.reach(-1, P.v), S.reach(1, P.v));
    S.pool = P;
  }
  // extent in the local frame
  let u0 = 1e9, u1 = -1e9, v0 = 1e9, v1 = -1e9;
  const grow = (u, v, eu, ev) => { u0 = Math.min(u0, u - eu); u1 = Math.max(u1, u + eu); v0 = Math.min(v0, v - ev); v1 = Math.max(v1, v + ev); };
  for (const b of S.blocks) {
    if (b.r) grow(b.u, b.v, b.r, b.r);
    else { const c = Math.abs(Math.cos(b.ry || 0)), s = Math.abs(Math.sin(b.ry || 0)); grow(b.u, b.v, b.hw * c + b.hd * s, b.hw * s + b.hd * c); }
  }
  if (S.pool) grow(0, S.pool.v, S.pool.w, S.pool.d);
  S.box = [u0, v0, u1, v1];
  S.bound = Math.hypot(Math.max(-u0, u1), Math.max(-v0, v1)) + (S.pool ? S.pool.tail : 0);
  const mid = (u0 + u1) / 2;
  S.from = S.at(...(raw.from || [raw.lane ?? 0, v0 - 2.5]));
  S.to = S.at(...(raw.to || [raw.lane ?? 0, v1 + 2.5]));
  S.mid = S.at(mid, (v0 + v1) / 2);
  if (raw.prize) { const { at, ...f } = raw.prize; S.prize = { ...f, at: [S.wx(...at), S.wz(...at)] }; }
  return S;
}

/** Whether a point lies within m of a site's footprint. */
export function inSite(S, x, z, m = 0) {
  if (Math.abs(x - S.x) > S.bound + m || Math.abs(z - S.z) > S.bound + m) return false;
  for (const b of S.blocks) if (dist(b, x, z) < m) return true;
  return !!S.pool && poolD(S.pool, S.u(x, z), S.v(x, z)) < m;
}
