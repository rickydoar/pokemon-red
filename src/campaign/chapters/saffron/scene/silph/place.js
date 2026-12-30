// Placement verbs the room recipes use. Positions given as fractions run 0..1 west to east and north to south.

export function furnish(B, r) {
  const X = (u) => r.x0 + r.w * u, Z = (v) => r.z0 + r.d * v;
  // Furniture is drawn a little oversized so it reads from the high camera.
  const S = (o) => (o.force ? 1 : o.s ?? 1.2);
  const put = (w, d, x, z, ry, fn, o = {}) => {
    const k = S(o); w *= k; d *= k;
    const b = r.foot(w, d, x, z, ry);
    if (!o.force && !r.fits(b, o)) return null;
    const it = r.claim(b, { x, z, ry, w, d, h: 0, tag: o.tag }), K0 = B.base.K, n0 = K0.n;
    B.at(x, 0, z, ry, () => {
      fn(B.K, it);
      for (let i = n0; i < K0.n; i++) it.h = Math.max(it.h, K0.P[i * 3 + 1]);
      if (o.blob !== false) { const [bw, bd, bz = 0] = o.blob || [w / k, d / k]; B.blob(0, bz, bw / 2 - 0.05, bd / 2 - 0.05, 0.5, 0.38); }
    }, 0, 0, k);
    if (o.solid !== false) {
      const [cw, cd, cz = 0] = (o.col || [w / k, d / k]).map((v) => v * k);
      const cx = x + Math.sin(ry) * cz, cz2 = z + Math.cos(ry) * cz;
      if (o.round) B.cols.push(['c', cx, cz2, cw / 2]); else B.cols.push(['r', cx, cz2, cw / 2, cd / 2, ry]);
    }
    return it;
  };
  const first = (cands, w, d, fn, o) => {
    let tries = 0;
    for (const c of cands) {
      if (o.max !== undefined && c.cost > o.max) break;
      const ry = c.ry ?? o.ry ?? 0;
      if (o.where && !o.where(c)) continue;
      const it = put(w, d, c.x, c.z, ry, fn, o);
      if (it) { it.side = c.side; return it; }
      if (++tries > 400) break;
    }
    return null;
  };
  const f = {
    B, r, X, Z, put, R: r.R,
    /** Against a wall. sides in order of preference, e.g. 'nwe'. */
    wall: (sides, w, d, fn, o = {}) => first(r.along([...sides], w * S(o), d * S(o), o), w, d, fn, o),
    /** Several along walls, spread out. */
    walls(n, sides, w, d, fn, o = {}) {
      const out = [];
      for (let i = 0; i < n; i++) {
        const at = o.spread ? o.spread[i % o.spread.length] : (i + 0.5) / n;
        const it = f.wall(sides, w, d, (K, q) => fn(K, i, q), { gap: 0.4, ...o, at });
        if (it) out.push(it);
      }
      return out;
    },
    /** Free-standing near a point given in fractions. */
    isle: (u, v, w, d, fn, o = {}) => f.near(X(u), Z(v), w, d, fn, { aisle: 1.8, gap: 1.8, rad: 6, ...o }),
    /** Fill leftover floor with one of several pieces: [w, d, fn, opts]. */
    fill(n, pieces, o = {}) {
      let made = 0;
      for (let i = 0; i < n * 3 && made < n; i++) {
        const [w, d, fn, po = {}] = pieces[i % pieces.length];
        const u = 0.15 + ((i * 0.618 + r.i * 0.31) % 1) * 0.7, v = 0.2 + ((i * 0.382 + r.i * 0.17) % 1) * 0.65;
        if (f.near(X(u), Z(v), w, d, (K, q) => fn(K, made, q), { aisle: 1.7, gap: 1.7, rad: 7, st: 0.75, ...o, ...po })) made++;
      }
      return made;
    },
    /** Line the walls with a mix of pieces. */
    line(n, sides, pieces, o = {}) {
      for (let i = 0; i < n; i++) { const [w, d, fn, po = {}] = pieces[i % pieces.length]; f.wall(sides, w, d, (K, q) => fn(K, i, q), { at: (i * 0.618 + 0.1) % 1, gap: 0.3, ...o, ...po }); }
    },
    near: (x, z, w, d, fn, o = {}) => {
      const rys = o.rys || [o.ry ?? 0];
      let c = r.around(x, z, o.rad ?? 3, o.st ?? 0.5);
      if (rys.length > 1) c = c.flatMap((q) => rys.map((ry) => ({ ...q, ry })));
      return first(c, w, d, fn, o);
    },
    /** In the corners, in the order given: 'nw', 'se'... */
    corners(list, s, fn, o = {}) {
      for (const c of list) {
        const x = c[1] === 'w' ? r.x0 + s / 2 + 0.25 : r.x1 - s / 2 - 0.25, z = c[0] === 'n' ? r.z0 + s / 2 + 0.25 : r.z1 - s / 2 - 0.25;
        f.near(x, z, s, s, (K, q) => fn(K, c, q), { rad: 1.6, st: 0.4, round: true, ...o });
      }
    },
    paint: (fn) => r.paint.push(fn),
    /** A rug under a placed item. */
    rug(it, mx, mz, col, edge, o) {
      if (!it) return;
      const b = it.b; r.paint.push((P) => P.rug((b[0] + b[2]) / 2, (b[1] + b[3]) / 2, b[2] - b[0] + mx * 2, b[3] - b[1] + mz * 2, col, edge, o));
    },
    /** Claim a stretch of north wall for a feature. Returns { x, z, w, h } or null. */
    feature(w, want = r.cx, minH = 2) {
      let best = null;
      for (const s of r.north) {
        if (s.h < minH) continue;
        const ww = Math.min(w, s.len - 0.4); if (ww < Math.min(w, 2.5)) continue;
        for (let x = s.a0 + ww / 2 + 0.2; x <= s.a1 - ww / 2 - 0.2 + 1e-6; x += 0.25) {
          if (!r.faceFree(x - ww / 2, x + ww / 2)) continue;
          const cost = Math.abs(x - want) + (w - ww) * 3;
          if (!best || cost < best.cost) best = { x, z: s.fixed, w: ww, h: s.h, cost, ext: s.ext };
        }
        const x = Math.min(s.a1 - ww / 2 - 0.2, Math.max(s.a0 + ww / 2 + 0.2, want));
        if (r.faceFree(x - ww / 2, x + ww / 2)) { const cost = Math.abs(x - want) + (w - ww) * 3 - 0.01; if (!best || cost < best.cost) best = { x, z: s.fixed, w: ww, h: s.h, cost, ext: s.ext }; }
      }
      if (best) r.takeFace(best.x - best.w / 2 - 0.1, best.x + best.w / 2 + 0.1);
      return best;
    },
    onWall(ft, fn) { if (ft) B.at(ft.x, 0, ft.z, 0, () => fn(B.K, ft)); return ft; },
  };
  return f;
}
