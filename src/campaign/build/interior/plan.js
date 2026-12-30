// Turns the walkable shapes of an interior into wall outlines and floor cells.

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

/** Sampled signed distance to the edge of the floor (negative inside). */
export class Field {
  constructor(box, margin, step, fn) {
    const w = box[2] - box[0] + margin * 2, d = box[3] - box[1] + margin * 2;
    this.step = Math.max(step, Math.sqrt((w * d) / 90000));
    this.x0 = box[0] - margin; this.z0 = box[1] - margin;
    this.W = Math.ceil(w / this.step) + 1; this.H = Math.ceil(d / this.step) + 1;
    this.w = (this.W - 1) * this.step; this.d = (this.H - 1) * this.step;
    this.a = new Float32Array(this.W * this.H);
    if (fn) for (let j = 0; j < this.H; j++) for (let i = 0; i < this.W; i++) this.a[j * this.W + i] = fn(this.x0 + i * this.step, this.z0 + j * this.step);
  }
  at(x, z) {
    const fx = clamp((x - this.x0) / this.step, 0, this.W - 1.001), fz = clamp((z - this.z0) / this.step, 0, this.H - 1.001);
    const i = fx | 0, j = fz | 0, u = fx - i, v = fz - j, k = j * this.W + i, a = this.a;
    const t = a[k] + (a[k + 1] - a[k]) * u, b = a[k + this.W] + (a[k + this.W + 1] - a[k + this.W]) * u;
    return t + (b - t) * v;
  }
}

// Outlines run so that the floor lies on the left of travel in (x, z): inward normal = (-dz, dx).

function chain(segs) {
  const next = new Map();
  for (const s of segs) { let l = next.get(s.a); if (!l) next.set(s.a, (l = [])); l.push(s); }
  const loops = [];
  for (const s0 of segs) {
    if (s0.used) continue;
    const pts = []; let s = s0;
    while (s && !s.used) {
      s.used = true; pts.push(s.p);
      const l = next.get(s.b); s = l && l.find((q) => !q.used);
    }
    if (pts.length > 2) loops.push(pts);
  }
  return loops;
}

function dropCollinear(pts, eps = 1e-4) {
  const out = [];
  for (let i = 0; i < pts.length; i++) {
    const a = out.length ? out[out.length - 1] : pts[(i + pts.length - 1) % pts.length], b = pts[i], c = pts[(i + 1) % pts.length];
    const ux = b[0] - a[0], uz = b[1] - a[1], vx = c[0] - b[0], vz = c[1] - b[1];
    const l = Math.hypot(ux, uz) * Math.hypot(vx, vz);
    if (l < 1e-12) continue;
    if (Math.abs(ux * vz - uz * vx) / l < eps && ux * vx + uz * vz > 0) continue;
    out.push(b);
  }
  return out;
}

function rectPlan(shapes, fn) {
  const uniq = (v) => { v.sort((a, b) => a - b); return v.filter((q, i) => i === 0 || q - v[i - 1] > 0.01); };
  const xs = uniq(shapes.flatMap((s) => [s.box[0], s.box[2]])), zs = uniq(shapes.flatMap((s) => [s.box[1], s.box[3]]));
  const nx = xs.length - 1, nz = zs.length - 1, on = new Uint8Array(nx * nz);
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) on[j * nx + i] = fn((xs[i] + xs[i + 1]) / 2, (zs[j] + zs[j + 1]) / 2) < 0 ? 1 : 0;
  const at = (i, j) => i >= 0 && j >= 0 && i < nx && j < nz && on[j * nx + i] === 1;
  const segs = [], key = (i, j) => j * (nx + 1) + i;
  const seg = (i0, j0, i1, j1) => segs.push({ a: key(i0, j0), b: key(i1, j1), p: [xs[i0], zs[j0]] });
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    if (!at(i, j)) continue;
    if (!at(i, j - 1)) seg(i, j, i + 1, j);
    if (!at(i + 1, j)) seg(i + 1, j, i + 1, j + 1);
    if (!at(i, j + 1)) seg(i + 1, j + 1, i, j + 1);
    if (!at(i - 1, j)) seg(i, j + 1, i, j);
  }
  // merge floor cells greedily
  const cells = [], done = new Uint8Array(nx * nz);
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    if (!at(i, j) || done[j * nx + i]) continue;
    let i1 = i; while (at(i1 + 1, j) && !done[j * nx + i1 + 1]) i1++;
    let j1 = j;
    grow: while (j1 + 1 < nz) { for (let k = i; k <= i1; k++) if (!at(k, j1 + 1) || done[(j1 + 1) * nx + k]) break grow; j1++; }
    for (let b = j; b <= j1; b++) for (let a = i; a <= i1; a++) done[b * nx + a] = 1;
    cells.push([xs[i], zs[j], xs[i1 + 1], zs[j1 + 1]]);
  }
  return { loops: chain(segs).map((l) => dropCollinear(l)), cells };
}

function simplify(pts, tol) {
  // Douglas-Peucker on a closed loop, split at the point farthest from the first
  const n = pts.length; let far = 0, fd = -1;
  for (let i = 1; i < n; i++) { const d = Math.hypot(pts[i][0] - pts[0][0], pts[i][1] - pts[0][1]); if (d > fd) { fd = d; far = i; } }
  const P = [...pts, pts[0]], keep = new Uint8Array(n + 1); keep[0] = keep[far] = keep[n] = 1;
  const stack = [[0, far], [far, n]];
  while (stack.length) {
    const [a, b] = stack.pop(); if (b - a < 2) continue;
    const [ax, az] = P[a], dx = P[b][0] - ax, dz = P[b][1] - az, l = Math.hypot(dx, dz) || 1;
    let m = -1, md = tol;
    for (let i = a + 1; i < b; i++) { const d = Math.abs((P[i][0] - ax) * dz - (P[i][1] - az) * dx) / l; if (d > md) { md = d; m = i; } }
    if (m > 0) { keep[m] = 1; stack.push([a, m], [m, b]); }
  }
  return pts.filter((_, i) => keep[i]);
}

function freePlan(F, fn) {
  const { W, H, a, step, x0, z0 } = F, segs = [];
  const val = (i, j) => (i <= 0 || j <= 0 || i >= W - 1 || j >= H - 1 ? 1 : a[j * W + i]);
  const pt = (i0, j0, i1, j1) => {
    const p = val(i0, j0), q = val(i1, j1), t = clamp(p / (p - q || 1e-9), 0.02, 0.98);
    return [x0 + (i0 + (i1 - i0) * t) * step, z0 + (j0 + (j1 - j0) * t) * step];
  };
  for (let j = 0; j < H - 1; j++) for (let i = 0; i < W - 1; i++) {
    const c = [val(i, j) < 0, val(i + 1, j) < 0, val(i + 1, j + 1) < 0, val(i, j + 1) < 0];
    const m = c[0] | (c[1] << 1) | (c[2] << 2) | (c[3] << 3);
    if (m === 0 || m === 15) continue;
    const C = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]];
    // edges: 0 top, 1 right, 2 bottom, 3 left. Walking the cell clockwise-in-screen, an edge where we
    // leave the floor starts a segment and the next edge where we enter it ends one.
    const E = [];
    for (let e = 0; e < 4; e++) {
      const f = (e + 1) % 4; if (c[e] === c[f]) continue;
      const [p, q] = e < 2 ? [C[e], C[f]] : [C[f], C[e]];
      E.push({ k: (p[1] * W + p[0]) * 2 + (e & 1), p: pt(p[0], p[1], q[0], q[1]), out: c[e] });
    }
    for (let e = 0; e < E.length; e++) if (E[e].out) { const t = E[(e + 1) % E.length]; segs.push({ a: E[e].k, b: t.k, p: E[e].p }); }
  }
  // The cell walk above runs +x along the top, so leaving on the top edge and entering on the right
  // gives travel in +x/+z with the floor on the inward side.
  const loops = chain(segs).filter((l) => l.length > 5).map((l) => simplify(l, 0.07)).filter((l) => l.length > 2);
  // floor cells: coarse tiles touching the floor
  const cells = [], T = Math.max(2, Math.round(4 / step));
  for (let j = 0; j < H - 1; j += T) {
    let run = -1;
    for (let i = 0; i <= W - 1 + T; i += T) {
      let hit = false;
      if (i < W - 1) for (let b = j; b <= Math.min(H - 1, j + T) && !hit; b++) for (let q = i; q <= Math.min(W - 1, i + T); q++) if (a[b * W + q] < step) { hit = true; break; }
      if (hit && run < 0) run = i;
      if (!hit && run >= 0) { cells.push([x0 + run * step, z0 + j * step, x0 + Math.min(W - 1, i) * step, z0 + Math.min(H - 1, j + T) * step]); run = -1; }
    }
  }
  return { loops, cells };
}

const area2 = (l) => { let s = 0; for (let i = 0; i < l.length; i++) { const a = l[i], b = l[(i + 1) % l.length]; s += a[0] * b[1] - b[0] * a[1]; } return s / 2; };

/**
 * plan.loops: closed outlines [[x, z], ...] with the floor on the inward side.
 * plan.edges: [{ ax, az, bx, bz, len, tx, tz, nx, nz, ry, loop, i, prev, next, turnA, turnB }]
 *   (tx, tz) runs along the wall, (nx, nz) points into the room. ry turns local +X onto t and local +Z onto n.
 *   turnA/turnB: > 0 inside corner, < 0 outside corner (radians).
 */
export function makePlan(set, box, margin = 8) {
  const fn = (x, z) => set.d(x, z, margin + 4);
  const F = new Field(box, margin, 0.4, fn);
  const exact = set.shapes.every((s) => s.src.rect && !s.src.rect[4] && !s.src.rect[5]);
  const { loops, cells } = exact ? rectPlan(set.shapes, fn) : freePlan(F, fn);
  const edges = []; let total = 0, area = 0;
  loops.forEach((l, li) => {
    area += area2(l);
    const L = [];
    for (let i = 0; i < l.length; i++) {
      const [ax, az] = l[i], [bx, bz] = l[(i + 1) % l.length], len = Math.hypot(bx - ax, bz - az);
      const tx = (bx - ax) / len, tz = (bz - az) / len;
      L.push({ ax, az, bx, bz, len, tx, tz, nx: -tz, nz: tx, ry: Math.atan2(-tz, tx), loop: li, i, hole: area2(l) < 0 });
      total += len;
    }
    L.forEach((e, i) => { e.prev = L[(i + L.length - 1) % L.length]; e.next = L[(i + 1) % L.length]; });
    for (const e of L) { e.turnA = Math.atan2(e.prev.tx * e.tz - e.prev.tz * e.tx, e.prev.tx * e.tx + e.prev.tz * e.tz); }
    for (const e of L) e.turnB = e.next.turnA;
    edges.push(...L);
  });
  return { F, loops, edges, cells, exact, total, area, fn };
}

/** Nearest wall edge to a point: { e, t, d }. */
export function nearestEdge(plan, x, z, max = 6, facing) {
  let best = null;
  for (const e of plan.edges) {
    if (facing && e.nx * facing[0] + e.nz * facing[1] < 0.5) continue;
    const t = clamp((x - e.ax) * e.tx + (z - e.az) * e.tz, 0, e.len), d = Math.hypot(x - e.ax - e.tx * t, z - e.az - e.tz * t);
    if (d < max && (!best || d < best.d)) best = { e, t, d };
  }
  return best;
}
