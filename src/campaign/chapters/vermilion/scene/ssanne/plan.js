import { ROOMS, DOORS, HULL } from '../../layout/ssanne.js';

// Geometry of the hull and helpers over the floor plan.

export const SEA_Y = -3.2;
const BEAM = HULL.x1; // half beam
export const BOW = HULL.z0 - 14; // tip of the stem; the forecastle runs past the bridge
export const SHOULDER = -24; // where the bow starts to taper
export const STERN = HULL.z1 + 2;
const TURN = 42; // where the quarters start to round off

/** Half width of the hull at z. */
export function halfBeam(z) {
  if (z <= BOW) return 0;
  if (z < SHOULDER) { const t = (SHOULDER - z) / (SHOULDER - BOW); return BEAM * (1 - Math.pow(t, 1.9)); }
  if (z > TURN) { const t = Math.min(1, (z - TURN) / (STERN - TURN)); return BEAM - 6 * (1 - Math.sqrt(Math.max(0, 1 - t * t))); }
  return BEAM;
}

/** Closed outline of the hull [[x, z]], clockwise seen from above starting at the stem. */
export function outline() {
  const side = [];
  for (let i = 0; i <= 40; i++) { const z = BOW + ((SHOULDER - BOW) * i) / 40; side.push([halfBeam(z), z]); }
  for (let z = SHOULDER + 8; z < TURN; z += 8) side.push([BEAM, z]);
  for (let i = 0; i <= 12; i++) { const a = (i / 12) * Math.PI / 2, z = TURN + Math.sin(a) * (STERN - TURN); side.push([halfBeam(z), z]); }
  const tail = halfBeam(STERN);
  const out = [...side];
  for (let x = tail - 3; x > -tail + 0.1; x -= 3) out.push([x, STERN]);
  for (let i = side.length - 1; i > 0; i--) out.push([-side[i][0], side[i][1]]);
  return out;
}

/** Rough signed distance outside the hull. */
export function hullDist(x, z) {
  const zc = Math.max(BOW, Math.min(STERN, z));
  const dx = Math.abs(x) - halfBeam(zc), dz = Math.max(BOW - z, z - STERN, 0);
  if (dz > 0) return Math.hypot(Math.max(dx, 0), dz);
  if (z < SHOULDER) { const s = (halfBeam(z + 0.5) - halfBeam(z - 0.5)); return dx / Math.hypot(1, s); }
  return Math.max(dx, z - STERN);
}

export const inRect = (r, x, z, m = 0) => x > r[0] - m && x < r[2] + m && z > r[1] - m && z < r[3] + m;
const ALL = [...Object.values(ROOMS).map((q) => q.r), ...DOORS];
export const walkable = (x, z) => ALL.some((r) => inRect(r, x, z));

const rectDist = (r, x, z) => Math.hypot(Math.max(r[0] - x, 0, x - r[2]), Math.max(r[1] - z, 0, z - r[3]));
const OPEN = Object.values(ROOMS).filter((q) => q.open).map((q) => q.r);
const SHUT = Object.values(ROOMS).filter((q) => !q.open).map((q) => q.r);
/** 1 on open deck, 0 indoors, blended across thresholds. */
export function openness(x, z) {
  let o = 1e9, s = 1e9;
  for (const r of OPEN) o = Math.min(o, rectDist(r, x, z));
  for (const r of SHUT) s = Math.min(s, rectDist(r, x, z));
  return Math.max(0, Math.min(1, 0.5 + (s - o) / 5));
}

/**
 * Solid runs along each side of a room. Each run: { side, a, b, x, z, ry, len, door0, door1 }.
 * In the run's frame x goes 0..len along the wall and +Z points into the room.
 */
export function walls(r) {
  const [x0, z0, x1, z1] = r, out = [];
  // side: [ox, oz, dx, dz, len, ry, nx, nz]
  const S = {
    n: [x0, z0, 1, 0, x1 - x0, 0, 0, -1],
    s: [x1, z1, -1, 0, x1 - x0, Math.PI, 0, 1],
    w: [x0, z1, 0, -1, z1 - z0, Math.PI / 2, -1, 0],
    e: [x1, z0, 0, 1, z1 - z0, -Math.PI / 2, 1, 0],
  };
  for (const side in S) {
    const [ox, oz, dx, dz, len, ry, nx, nz] = S[side];
    const cuts = new Set([0, len]);
    for (const q of ALL) for (const v of dx ? [q[0], q[2]] : [q[1], q[3]]) { const t = dx ? (v - ox) * dx : (v - oz) * dz; if (t > 0 && t < len) cuts.add(t); }
    const ts = [...cuts].sort((a, b) => a - b);
    let start = null;
    const close = (end) => {
      if (start === null) return;
      out.push({ side, a: start, b: end, len: end - start, x: ox + dx * start, z: oz + dz * start, ry, dx, dz, nx, nz, door0: start > 0, door1: end < len, full: len });
      start = null;
    };
    for (let i = 0; i < ts.length - 1; i++) {
      const m = (ts[i] + ts[i + 1]) / 2, solid = !walkable(ox + dx * m + nx * 0.2, oz + dz * m + nz * 0.2);
      if (solid && start === null) start = ts[i];
      if (!solid) close(ts[i]);
    }
    close(len);
  }
  return out;
}
