// Fine local search for the autopilot. The coarse navigation grid can miss thin
// obstacles that sit between its samples; this finds a way around them.

const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];

/** Waypoints from `from` to the first reachable point of `targets`, or []. */
export function detour(A, from, targets, blockers = [], range = 14, s = 0.4) {
  const N = Math.ceil(range / s), W = N * 2 + 1;
  const seen = new Int32Array(W * W).fill(-1), free = new Int8Array(W * W);
  const at = (c) => ({ x: from.x + ((c % W) - N) * s, z: from.z + (((c / W) | 0) - N) * s });
  const open = (c) => {
    if (!free[c]) { const { x, z } = at(c); free[c] = A.inside(x, z) && !A.blocked(x, z, 0.45) && !blockers.some((b) => Math.hypot(b.x - x, b.z - z) < b.solid + 0.45) ? 1 : 2; }
    return free[c] === 1;
  };
  const start = N * W + N, q = [start]; seen[start] = start;
  for (let i = 0; i < q.length; i++) {
    const c = q[i], p = at(c);
    if (c !== start && targets.some((t) => Math.hypot(t.x - p.x, t.z - p.z) < s)) {
      const out = []; for (let k = c; k !== start; k = seen[k]) out.push(at(k));
      return out.reverse();
    }
    const x = c % W, z = (c / W) | 0;
    for (const [dx, dz] of DIRS) {
      const u = x + dx, v = z + dz; if (u < 0 || v < 0 || u >= W || v >= W) continue;
      const n = v * W + u; if (seen[n] >= 0 || !open(n)) continue;
      if (dx && dz && (!open(z * W + u) || !open(v * W + x))) continue;
      seen[n] = c; q.push(n);
    }
  }
  return [];
}
