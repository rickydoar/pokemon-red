import * as SL from '../layout.js';
import * as WG from '../world/geo.js';
import { BIOMES } from './models.js';

// Where a hiding spot stands: its biome, which way it faces and how much room it may take.

export const hash = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return ((h >>> 0) % 100000) / 100000; };
export const free = (A, x, z, r = 0.3) => A.inside(x, z) && !A.blocked(x, z, r);

export function biomeAt(A, x, z, want) {
  if (want && Object.hasOwn(BIOMES, want)) return want;
  if (A.camp) return A.camp.spotLook || (A.camp.cave ? 'cave' : 'meadow');
  if (A.cave) return 'cave';
  if (A.id !== 'world') return 'meadow';
  if (z > 52 && Math.abs(x) < 108) return z - SL.shoreZ(x) > -16 ? 'coast' : 'meadow';
  const I = WG.zoneInfo(x, z);
  if (I.autumn > 0.5) return 'autumn';
  if (I.forest > 0.5) return 'forest';
  if (x > 320 && WG.waterDist(x, z) < 26) return 'coast';
  return 'meadow';
}

const DIRS = 16, RING = Array.from({ length: DIRS }, (_, i) => [Math.sin((i / DIRS) * Math.PI * 2), Math.cos((i / DIRS) * Math.PI * 2)]);

/** How far open ground runs from a point in each direction. */
export function survey(A, x, z, max = 6) {
  return RING.map(([dx, dz]) => { let d = 0.5; while (d <= max && free(A, x + dx * d, z + dz * d, 0.2)) d += 0.5; return d - 0.5; });
}

/** Turns the front of a spot toward open ground. */
export function faceOpen(run, seed) {
  let sx = 0, sz = 0, best = 0;
  run.forEach((d, i) => { sx += RING[i][0] * d * d; sz += RING[i][1] * d * d; if (d > run[best]) best = i; });
  if (Math.hypot(sx, sz) < 20) return seed * Math.PI * 2;
  const a = Math.atan2(sx, sz), i = ((Math.round((a / (Math.PI * 2)) * DIRS) % DIRS) + DIRS) % DIRS;
  return run[i] >= 2 ? a : (best / DIRS) * Math.PI * 2;
}

/** Shrinks a collider until the player can still walk around it between every way out. */
export function fitCollider(A, x, z, solid, others = []) {
  if (!solid) return 0;
  const open = (px, pz, r) => free(A, px, pz, r) && !others.some((o) => o.solid && Math.hypot(o.x - px, o.z - pz) < o.solid + 0.4 + 0.1);
  // ways out: directions with room well beyond the spot
  const out = RING.map(([dx, dz]) => open(x + dx * 2.6, z + dz * 2.6, 0.4));
  const arcs = (ring) => { let n = 0; for (let i = 0; i < DIRS; i++) if (ring[i] && !ring[(i + DIRS - 1) % DIRS]) n++; return n || (ring[0] ? 1 : 0); };
  const ways = arcs(out);
  for (let s = solid; s >= 0.2; s -= 0.1) {
    const R = s + 0.4 + 0.15, ring = RING.map(([dx, dz]) => open(x + dx * R, z + dz * R, 0.4));
    const n = arcs(ring);
    if (!n) continue;
    if (n === 1) {
      // one open side: fine unless a separate exit is cut off from it
      let cut = false;
      if (ways > 1) for (let i = 0; i < DIRS; i++) if (out[i] && !ring[i] && !ring[(i + 1) % DIRS] && !ring[(i + DIRS - 1) % DIRS]) cut = true;
      if (!cut) return s;
    }
  }
  return 0;
}
