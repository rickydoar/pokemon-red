// Splits an area's walkable ground into the regions that obstacles separate, so the guide knows
// which obstacle stands between the player and a goal. Pure logic.

/**
 * inside(x, z): walkable. cuts: [{ id, test(x, z), a: [x, z], b: [x, z] }] where `test` marks the
 * ground an obstacle occupies and a, b are points on either side.
 */
export function regions(box, inside, cuts, step = 1.5) {
  const [x0, z0, x1, z1] = box, W = Math.ceil((x1 - x0) / step) + 1, H = Math.ceil((z1 - z0) / step) + 1, N = W * H;
  const reg = new Int16Array(N); // 0 unknown-open, -1 closed, >0 region
  const px = (c) => x0 + (c % W) * step, pz = (c) => z0 + ((c / W) | 0) * step;
  for (let c = 0; c < N; c++) { const x = px(c), z = pz(c); if (!inside(x, z) || cuts.some((q) => q.test(x, z))) reg[c] = -1; }
  const q = new Int32Array(N); let n = 0;
  for (let c0 = 0; c0 < N; c0++) {
    if (reg[c0]) continue;
    reg[c0] = ++n; let h = 0, t = 0; q[t++] = c0;
    while (h < t) {
      const c = q[h++], i = c % W;
      for (const e of [i > 0 ? c - 1 : -1, i < W - 1 ? c + 1 : -1, c - W, c + W]) if (e >= 0 && e < N && !reg[e]) { reg[e] = n; q[t++] = e; }
    }
  }
  const at = (x, z) => {
    const i = Math.round((x - x0) / step), j = Math.round((z - z0) / step);
    for (let r = 0; r < 6; r++) {
      let best = 0, bd = 1e9;
      for (let b = -r; b <= r; b++) for (let a = -r; a <= r; a++) {
        if (Math.max(Math.abs(a), Math.abs(b)) !== r || i + a < 0 || j + b < 0 || i + a >= W || j + b >= H) continue;
        const v = reg[(j + b) * W + i + a], d = a * a + b * b;
        if (v > 0 && d < bd) { bd = d; best = v; }
      }
      if (best) return best;
    }
    return 0;
  };
  const edges = cuts.map((c) => ({ c, a: at(...c.a), b: at(...c.b) }));
  return {
    at,
    /** The first obstacle on the way from p to w for which `stop(c, fwd)` holds: { c, fwd } or null. */
    first(p, w, cost = () => 1, stop = () => true) {
      const s = at(p.x, p.z), e = at(w.x, w.z);
      if (!s || !e || s === e) return null;
      const best = new Map([[s, 0]]), via = new Map(), todo = [s];
      while (todo.length) {
        todo.sort((u, v) => best.get(u) - best.get(v));
        const r = todo.shift(); if (r === e) break;
        for (const E of edges) for (const fwd of [true, false]) {
          const [u, v] = fwd ? [E.a, E.b] : [E.b, E.a]; if (u !== r || !v) continue;
          const d = best.get(r) + cost(E.c, fwd);
          if (d < (best.get(v) ?? Infinity)) { best.set(v, d); via.set(v, via.get(r) || (stop(E.c, fwd) ? { c: E.c, fwd } : null)); todo.push(v); }
        }
      }
      return via.get(e) || null;
    },
  };
}

/** Ground covered by a barrier across a passage. */
export const bar = ([cx, cz], yaw, hw, hd = 1.6) => {
  const fx = Math.sin(yaw), fz = Math.cos(yaw);
  return (x, z) => { const dx = x - cx, dz = z - cz; return Math.abs(dx * fx + dz * fz) < hd && Math.abs(dx * fz - dz * fx) < hw + 1.5; };
};
