import { G } from '../../../../state.js';
import { solid, has } from './common.js';

// Spinner-tile mazes. A maze is a set of islands (walkable pads) on one open floor. Low rails
// fence each island in, and arrow tiles carry the player from one island to another.
//
// islands: { name: [[x0, z0, x1, z1], ...] }
// rides:   [[from, to, [x, z], [[x, z], ...]], ...]

const RAIL = 0.25;
/** The spinner floors power down once Team Rocket has fled. */
export const powered = () => !has('scope');

/**
 * Builds slides and rails. `hall` is [x0, z0, x1, z1]; `islands` maps a name to a list of rects.
 * Islands that touch the edge of the hall open onto whatever floor lies beyond it.
 */
export function spinnerMaze(area, hall, islands, rides) {
  const inside = (r, x, z, m = 0) => x > r[0] - m && x < r[2] + m && z > r[1] - m && z < r[3] + m;
  const where = (x, z) => { for (const k in islands) if (islands[k].some((r) => inside(r, x, z, 0.3))) return k; return null; };
  const slides = rides.map(([from, to, at, path]) => ({ from, to, at, path, get r() { return powered() ? 1.1 : 1e-6; } }));

  // Rails along every island edge that faces the hall, sampled on a half-metre grid.
  const rails = [], st = 0.5;
  const walk = (x, z) => !inside(hall, x, z) || !!Object.values(islands).some((l) => l.some((r) => inside(r, x, z)));
  for (const k in islands) for (const [x0, z0, x1, z1] of islands[k]) {
    const edges = [[x0, z0, x1, z0, 0, -1], [x0, z1, x1, z1, 0, 1], [x0, z0, x0, z1, -1, 0], [x1, z0, x1, z1, 1, 0]];
    for (const [ax, az, bx, bz, nx, nz] of edges) {
      const len = Math.hypot(bx - ax, bz - az), n = Math.round(len / st), dx = (bx - ax) / len, dz = (bz - az) / len;
      let run = -1;
      for (let i = 0; i <= n; i++) {
        const m = (i + 0.5) * st, px = ax + dx * m + nx * 0.25, pz = az + dz * m + nz * 0.25;
        const on = i < n && !walk(px, pz);
        if (on && run < 0) run = i;
        if (!on && run >= 0) {
          const a = run * st, b = i * st, sx = ax + dx * a, sz = az + dz * a, ex = ax + dx * b, ez = az + dz * b;
          const ox = nx * RAIL, oz = nz * RAIL;
          rails.push(solid('rail', Math.min(sx, ex, sx + ox * 2, ex + ox * 2), Math.min(sz, ez, sz + oz * 2, ez + oz * 2), Math.max(sx, ex, sx + ox * 2, ex + ox * 2), Math.max(sz, ez, sz + oz * 2, ez + oz * 2), { off: 'scope' }));
          run = -1;
        }
      }
    }
  }

  /** The first ride on the shortest way from island a to island b. */
  function next(a, b) {
    if (!a || !b || a === b) return null;
    const prev = new Map([[a, null]]), q = [a];
    while (q.length) {
      const k = q.shift();
      for (const s of slides) {
        if (s.from !== k || prev.has(s.to)) continue;
        prev.set(s.to, s);
        if (s.to === b) { let f = s; while (f.from !== a) f = prev.get(f.from); return f; }
        q.push(s.to);
      }
    }
    return null;
  }

  /** Steers a goal through the maze: the next arrow tile while the target lies on another island. */
  function steer(g, home, regionOf) {
    const P = G.player;
    if (G.area?.id !== area || !P || !powered()) return g;
    const here = where(P.x, P.z) || regionOf(P.x, P.z), there = g.area === area ? where(g.x, g.z) || regionOf(g.x, g.z) : home;
    const s = next(here, there);
    return s ? { area, x: s.at[0], z: s.at[1], r: 0.8, t: g.t, side: 'Ride the arrow tiles across the floor' } : g;
  }
  /** The same for any waypoint, so goals in other chapters lead out through the maze too. */
  const via = (regionOf) => (w, p) => {
    if (!powered()) return null;
    const s = next(where(p.x, p.z) || regionOf(p.x, p.z), where(w.x, w.z) || regionOf(w.x, w.z));
    return s && (s.wp ||= { area, x: s.at[0], z: s.at[1], r: 0.8 });
  };
  return { hall, islands, slides, rails, where, next, steer, via };
}
