// Walkable ground of one campaign area, built from simple shapes. Pure geometry, usable in Node.
//
// Shapes (distances are negative inside):
//   { path: [[x, z, w?], ...], w, sharp? }   a strip of half width w along a rounded polyline
//   { disc: [x, z, r] }                      a circle
//   { oval: [x, z, rx, rz] }                 an ellipse
//   { rect: [x, z, hw, hd, ry?, round?] }    a rectangle of half extents hw, hd
// Any shape may carry `cut: true` to carve it out of the shapes before it.

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const face = (x, z, tx, tz) => Math.atan2(tx - x, tz - z);

export function curve(pts, w) {
  if (pts.length < 3) return pts.map(([x, z, r = w]) => [x, z, r]);
  const P = pts.map(([x, z, r = w]) => [x, z, r]), out = [];
  for (let i = 0; i < P.length - 1; i++) {
    const a = P[Math.max(0, i - 1)], b = P[i], c = P[i + 1], d = P[Math.min(P.length - 1, i + 2)];
    const n = Math.max(1, Math.ceil(Math.hypot(c[0] - b[0], c[1] - b[1]) / 4));
    for (let k = 0; k < n; k++) {
      const t = k / n, f = (j) => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t * t * t);
      out.push([f(0), f(1), b[2] + (c[2] - b[2]) * t]);
    }
  }
  out.push(P[P.length - 1]); return out;
}

/** Point at fraction t along a polyline, shifted `off` metres sideways. yaw faces back across the line. */
export function along(pts, t, off = 0) {
  const L = []; let tot = 0;
  for (let i = 0; i < pts.length - 1; i++) { const l = Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]); L.push(l); tot += l; }
  let d = clamp(t, 0, 1) * tot, i = 0; while (i < L.length - 1 && d > L[i]) d -= L[i++];
  const dx = (pts[i + 1][0] - pts[i][0]) / L[i], dz = (pts[i + 1][1] - pts[i][1]) / L[i], s = Math.sign(off) || 1;
  return { x: pts[i][0] + dx * d - dz * off, z: pts[i][1] + dz * d + dx * off, yaw: Math.atan2(dz * s, -dx * s), back: Math.atan2(-dx, -dz), fwd: Math.atan2(dx, dz) };
}
/** [x, z] of along(). */
export const alongXZ = (pts, t, off) => { const p = along(pts, t, off); return [p.x, p.z]; };

function compile(s) {
  const o = { src: s, cut: !!s.cut };
  if (s.path) {
    const w = s.w ?? 4, P = s.sharp ? s.path.map(([x, z, r = w]) => [x, z, r]) : curve(s.path, w);
    o.pts = P; o.segs = [];
    const b = [1e9, 1e9, -1e9, -1e9];
    for (const [x, z, r] of P) { b[0] = Math.min(b[0], x - r); b[1] = Math.min(b[1], z - r); b[2] = Math.max(b[2], x + r); b[3] = Math.max(b[3], z + r); }
    for (let i = 0; i < Math.max(1, P.length - 1); i++) {
      const [ax, az, aw] = P[i], [bx, bz, bw] = P[Math.min(i + 1, P.length - 1)], m = Math.max(aw, bw);
      o.segs.push({ ax, az, aw, dw: bw - aw, dx: bx - ax, dz: bz - az, l2: (bx - ax) ** 2 + (bz - az) ** 2 || 1e-9, x0: Math.min(ax, bx) - m, x1: Math.max(ax, bx) + m, z0: Math.min(az, bz) - m, z1: Math.max(az, bz) + m });
    }
    o.box = b;
    o.d = (x, z, lim = 1e9) => {
      let best = 1e9;
      for (let i = 0; i < o.segs.length; i++) {
        const g = o.segs[i], q = Math.min(best, lim);
        if (x < g.x0 - q || x > g.x1 + q || z < g.z0 - q || z > g.z1 + q) continue;
        const u = clamp(((x - g.ax) * g.dx + (z - g.az) * g.dz) / g.l2, 0, 1);
        const d = Math.hypot(x - g.ax - g.dx * u, z - g.az - g.dz * u) - (g.aw + g.dw * u);
        if (d < best) best = d;
      }
      return best;
    };
    o.c = (x, z) => {
      let best = 1e9;
      for (const g of o.segs) { const u = clamp(((x - g.ax) * g.dx + (z - g.az) * g.dz) / g.l2, 0, 1); best = Math.min(best, Math.hypot(x - g.ax - g.dx * u, z - g.az - g.dz * u)); }
      return best;
    };
  } else if (s.disc) {
    const [cx, cz, r] = s.disc; o.box = [cx - r, cz - r, cx + r, cz + r];
    o.d = (x, z) => Math.hypot(x - cx, z - cz) - r;
  } else if (s.oval) {
    const [cx, cz, rx, rz] = s.oval; o.box = [cx - rx, cz - rz, cx + rx, cz + rz];
    o.d = (x, z) => { const u = (x - cx) / rx, v = (z - cz) / rz, k = Math.hypot(u, v); return k < 1e-6 ? -Math.min(rx, rz) : ((k - 1) * Math.hypot(x - cx, z - cz)) / k; };
  } else if (s.rect) {
    const [cx, cz, hw, hd, ry = 0, round = 0] = s.rect, c = Math.cos(ry), n = Math.sin(ry), e = ry ? Math.hypot(hw, hd) : 0;
    o.box = ry ? [cx - e, cz - e, cx + e, cz + e] : [cx - hw, cz - hd, cx + hw, cz + hd];
    o.d = (x, z) => {
      const dx = x - cx, dz = z - cz, qx = Math.abs(dx * c - dz * n) - hw + round, qz = Math.abs(dx * n + dz * c) - hd + round;
      return Math.hypot(Math.max(qx, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qz), 0) - round;
    };
  } else throw new Error('unknown shape ' + JSON.stringify(s));
  return o;
}

/** A union of shapes. d(x, z) is capped at `reach`. */
export function shapeSet(list = [], reach = 60) {
  const S = list.map(compile), box = [1e9, 1e9, -1e9, -1e9];
  for (const s of S) if (!s.cut) { box[0] = Math.min(box[0], s.box[0]); box[1] = Math.min(box[1], s.box[1]); box[2] = Math.max(box[2], s.box[2]); box[3] = Math.max(box[3], s.box[3]); }
  const far = (s, x, z, m) => x < s.box[0] - m || x > s.box[2] + m || z < s.box[1] - m || z > s.box[3] + m;
  return {
    shapes: S, box, empty: !S.length,
    d(x, z, lim = reach) {
      let best = lim;
      for (let i = 0; i < S.length; i++) {
        const s = S[i];
        if (s.cut) { if (best < lim && !far(s, x, z, lim)) best = Math.max(best, -s.d(x, z)); continue; }
        if (far(s, x, z, best)) continue;
        const d = s.d(x, z, best); if (d < best) best = d;
      }
      return best;
    },
    /** The shape nearest to a point. */
    at(x, z) { let best = 1e9, hit = null; for (const s of S) { if (s.cut || far(s, x, z, best)) continue; const d = s.d(x, z); if (d < best) { best = d; hit = s; } } return hit; },
  };
}

/** Samples a distance function on a grid for cheap lookups. */
export function bakeGrid(box, step, fn) {
  const [x0, z0, x1, z1] = box, nx = Math.ceil((x1 - x0) / step) + 1, nz = Math.ceil((z1 - z0) / step) + 1, D = new Float32Array(nx * nz);
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) D[j * nx + i] = fn(x0 + i * step, z0 + j * step);
  return (x, z) => {
    const fx = clamp((x - x0) / step, 0, nx - 1.001), fz = clamp((z - z0) / step, 0, nz - 1.001), i = fx | 0, j = fz | 0, u = fx - i, v = fz - j, k = j * nx + i;
    return (D[k] * (1 - u) + D[k + 1] * u) * (1 - v) + (D[k + nx] * (1 - u) + D[k + nx + 1] * u) * v;
  };
}
