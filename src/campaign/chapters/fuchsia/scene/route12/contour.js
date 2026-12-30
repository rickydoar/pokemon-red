// Traces the outline of a distance field as closed polylines.

/** Closed loops [[x, z], ...] where d(x, z) crosses `iso` inside box. */
export function contours(d, [x0, z0, x1, z1], step = 0.75, iso = 0) {
  const nx = Math.ceil((x1 - x0) / step) + 1, nz = Math.ceil((z1 - z0) / step) + 1, V = new Float32Array(nx * nz);
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) V[j * nx + i] = i === 0 || j === 0 || i === nx - 1 || j === nz - 1 ? 1 : d(x0 + i * step, z0 + j * step) - iso;
  const pts = new Map(), next = new Map();
  // edge ids: horizontal 2k, vertical 2k+1
  const edge = (i, j, vert) => {
    const k = j * nx + i, id = k * 2 + vert;
    if (!pts.has(id)) {
      const a = V[k], b = V[vert ? k + nx : k + 1], t = a / (a - b);
      pts.set(id, vert ? [x0 + i * step, z0 + (j + t) * step] : [x0 + (i + t) * step, z0 + j * step]);
    }
    return id;
  };
  for (let j = 0; j < nz - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const k = j * nx + i, c = (V[k] < 0 ? 1 : 0) | (V[k + 1] < 0 ? 2 : 0) | (V[k + nx + 1] < 0 ? 4 : 0) | (V[k + nx] < 0 ? 8 : 0);
    if (c === 0 || c === 15) continue;
    const T = () => edge(i, j, 0), R = () => edge(i + 1, j, 1), B = () => edge(i, j + 1, 0), L = () => edge(i, j, 1);
    const link = (a, b) => next.set(a, b);
    switch (c) {
      case 1: link(L(), T()); break; case 2: link(T(), R()); break; case 3: link(L(), R()); break;
      case 4: link(R(), B()); break; case 5: link(L(), T()); link(R(), B()); break; case 6: link(T(), B()); break;
      case 7: link(L(), B()); break; case 8: link(B(), L()); break; case 9: link(B(), T()); break;
      case 10: link(T(), R()); link(B(), L()); break; case 11: link(B(), R()); break; case 12: link(R(), L()); break;
      case 13: link(R(), T()); break; case 14: link(T(), L()); break;
    }
  }
  const loops = [];
  for (const start of [...next.keys()]) {
    if (!next.has(start)) continue;
    const loop = []; let e = start;
    while (next.has(e)) { loop.push(pts.get(e)); const n = next.get(e); next.delete(e); e = n; }
    if (loop.length > 6) loops.push(loop);
  }
  return loops;
}

/** Evenly spaced points along a polyline. */
export function resample(pts, step, closed = false) {
  const P = closed ? [...pts, pts[0]] : pts, acc = [0];
  for (let i = 1; i < P.length; i++) acc.push(acc[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
  const L = acc[acc.length - 1], n = Math.max(1, Math.round(L / step)), out = [];
  let k = 0;
  for (let i = 0; i <= (closed ? n - 1 : n); i++) {
    const s = (i / n) * L;
    while (k < P.length - 2 && acc[k + 1] < s) k++;
    const t = (s - acc[k]) / (acc[k + 1] - acc[k] || 1);
    out.push([P[k][0] + (P[k + 1][0] - P[k][0]) * t, P[k][1] + (P[k + 1][1] - P[k][1]) * t]);
  }
  return out;
}

/** Drops points that lie within `tol` of a straight line. */
export function simplify(pts, tol = 0.15) {
  if (pts.length < 3) return pts;
  const [ax, az] = pts[0], [bx, bz] = pts[pts.length - 1], dx = bx - ax, dz = bz - az, l = Math.hypot(dx, dz) || 1;
  let worst = 0, at = 0;
  for (let i = 1; i < pts.length - 1; i++) { const d = Math.abs((pts[i][0] - ax) * dz - (pts[i][1] - az) * dx) / l; if (d > worst) { worst = d; at = i; } }
  if (worst <= tol) return [pts[0], pts[pts.length - 1]];
  return [...simplify(pts.slice(0, at + 1), tol).slice(0, -1), ...simplify(pts.slice(at), tol)];
}

/** Splits a closed loop into runs sharing one label; null labels are dropped. */
export function runs(loop, label) {
  const n = loop.length, L = loop.map((p) => label(p[0], p[1]));
  let s = L.findIndex((v, i) => v !== L[(i + n - 1) % n]);
  if (s < 0) return L[0] === null ? [] : [{ kind: L[0], pts: [...loop, loop[0]], closed: true }];
  const out = []; let cur = null;
  for (let i = 0; i <= n; i++) {
    const k = (s + i) % n, v = i < n ? L[k] : null;
    if (cur && v !== cur.kind) { if (v !== null) cur.pts.push(loop[k]); out.push(cur); cur = null; }
    if (v === null) continue;
    (cur ||= { kind: v, pts: [] }).pts.push(loop[k]);
  }
  return out;
}
