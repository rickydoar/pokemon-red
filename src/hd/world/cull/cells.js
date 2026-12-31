import * as THREE from 'three';

// Sub-cells of one merged static mesh. Every level of detail is stored grouped by cell, and each
// pass draws only the cells it needs: straight from the stored lists when they form one run,
// otherwise gathered into a scratch range of the same index buffer. One draw per mesh and pass.

const attr = (g, k, n) => { const a = g.attributes[k]; return a && a.itemSize === n && !a.isInterleavedBufferAttribute && !a.isInstancedBufferAttribute ? a.array : null; };

/** How far a vertex shader may carry each vertex from its stored position, or null when unknown. */
export function reach(g, key) {
  const A = g.attributes, P = A.position.array, nv = P.length / 3;
  const S = attr(g, 'aS', 4), Q = attr(g, 'aQ', 4), F = attr(g, 'aF', 4), M = attr(g, 'aM', 4), B = attr(g, 'aB', 4), Y = attr(g, 'aY', 3);
  if (A.aPiv) return null;
  let f;
  if (S) f = (v) => 0.5 + Math.max(0, S[v * 4 + 1]) * 4;
  else if (Q && A.aD) f = (v) => 0.75 + Math.sqrt(Q[v * 4] * Q[v * 4] + Q[v * 4 + 1] * Q[v * 4 + 1]) * 1.1 + Math.abs(Q[v * 4 + 3]) * 4;
  else if (F && A.color) f = (v) => 0.5 + Math.abs(F[v * 4 + 3]) * 3.5;
  else if (A.aR || (A.aW && key === 'hd|natrock') || key === 'hd|cerulean-water' || key === 'hd|diglett-earth') f = () => 0.5;
  else if (key === 'hd|cerulean-cloth' && attr(g, 'aC', 4)) { const C = A.aC.array; f = (v) => 1 + Math.abs(C[v * 4]) * 5; }
  else if (key === 'hd|riverarena-cloth' && attr(g, 'aC', 4)) { const C = A.aC.array; f = (v) => 1 + Math.abs(C[v * 4 + 3]) * 5; }
  else return null;
  const out = new Float32Array(nv);
  for (let v = 0; v < nv; v++) {
    let r = f(v);
    const i = v * 3, j = v * 4;
    if (M && M[j + 3] > 0) r += M[j + 3] * (1 + Math.hypot(P[i] - M[j], P[i + 1] - M[j + 1], P[i + 2] - M[j + 2]));
    if (B && Y) {
      const dx = P[i] - B[j], dy = P[i + 1] - B[j + 1], dz = P[i + 2] - B[j + 2], c = Y[i + 1];
      r += 0.3 + Math.hypot(dx, dy, dz) * 0.15 + (c > 0 ? c + 2 * Math.hypot(dx, dz) : 0);
    }
    out[v] = r;
  }
  return out;
}

/** Largest value of reach() over a geometry, without keeping the table. */
export function maxReach(g, key) {
  const r = reach(g, key); if (!r) return -1;
  let m = 0; for (let i = 0; i < r.length; i++) if (r[i] > m) m = r[i];
  return m;
}

/**
 * Assigns every triangle of `lists` to a cell. Parts up to about a cell wide stay whole, so a
 * change of level between cells does not cut through them.
 * o: { size, off: [x,y,z], parts, group(v) }
 */
function layout(g, lists, R, o) {
  const P = g.attributes.position.array, nv = P.length / 3, [ox, oy, oz] = o.off, size = o.size;
  let of = null, nk, nx = 1, nz = 1, kx = 0, kz = 0, x0 = 0, z0 = 0;
  if (o.group) {
    const ids = new Map(); of = new Int32Array(nv);
    for (let v = 0; v < nv; v++) { const k = o.group(v); let c = ids.get(k); if (c === undefined) ids.set(k, (c = ids.size)); of[v] = c; }
    nk = ids.size;
  } else {
    const B = g.boundingBox, sx = B.max.x - B.min.x, sz = B.max.z - B.min.z;
    nx = Math.max(1, Math.min(10, Math.round(sx / size))); nz = Math.max(1, Math.min(10, Math.round(sz / size)));
    if (nx * nz < 2) return null;
    kx = nx / (sx || 1); kz = nz / (sz || 1); x0 = B.min.x; z0 = B.min.z; nk = nx * nz;
    const A = o.parts;
    if (A) {
      of = new Int16Array(nv).fill(-1);
      const pc = new Int16Array(A.np), lim = size * 1.25, Q = A.B;
      for (let p = 0, b = 0; p < A.np; p++, b += 6) pc[p] = Q[b + 3] - Q[b] > lim || Q[b + 5] - Q[b + 2] > lim ? -1 : cellOf((Q[b] + Q[b + 3]) / 2, (Q[b + 2] + Q[b + 5]) / 2);
      for (let v = 0; v < nv; v++) { const p = A.of[v]; if (p >= 0) of[v] = pc[p]; }
    }
  }
  function cellOf(x, z) {
    const i = Math.min(nx - 1, Math.max(0, ((x - x0) * kx) | 0)), j = Math.min(nz - 1, Math.max(0, ((z - z0) * kz) | 0));
    return j * nx + (j & 1 ? nx - 1 - i : i); // serpentine, so neighbours in view tend to be neighbours in memory
  }

  const uniq = [...new Set(lists)], used = new Int32Array(nk).fill(-1);
  const K = uniq.map((l) => {
    const ks = new Int32Array(l.length / 3);
    for (let i = 0, t = 0; i < l.length; i += 3, t++) {
      const v = l[i]; let k = of ? of[v] : -1;
      if (k < 0) {
        const a = v * 3, b = l[i + 1] * 3, c = l[i + 2] * 3;
        const i2 = Math.min(nx - 1, Math.max(0, (((P[a] + P[b] + P[c]) / 3 - x0) * kx) | 0)), j2 = Math.min(nz - 1, Math.max(0, (((P[a + 2] + P[b + 2] + P[c + 2]) / 3 - z0) * kz) | 0));
        k = j2 * nx + (j2 & 1 ? nx - 1 - i2 : i2);
      }
      ks[t] = k; used[k] = 0;
    }
    return ks;
  });
  // number the cells that hold anything
  let n = 0; for (let k = 0; k < nk; k++) if (used[k] === 0) used[k] = n++;
  if (n < 2) return null;

  const box = new Float32Array(n * 6), seen = new Int32Array(nv).fill(-1);
  for (let c = 0; c < n * 6; c += 6) { box[c] = box[c + 1] = box[c + 2] = 1e9; box[c + 3] = box[c + 4] = box[c + 5] = -1e9; }
  const counts = uniq.map((l, u) => {
    const ks = K[u], cnt = new Int32Array(n);
    for (let i = 0, t = 0; i < l.length; i += 3, t++) {
      const c = (ks[t] = used[ks[t]]), b = c * 6; cnt[c] += 3;
      for (let q = i; q < i + 3; q++) {
        const v = l[q]; if (seen[v] === c) continue; seen[v] = c;
        const r = R[v], j = v * 3, x = P[j] + ox, y = P[j + 1] + oy, z = P[j + 2] + oz;
        if (x - r < box[b]) box[b] = x - r; if (y - r < box[b + 1]) box[b + 1] = y - r; if (z - r < box[b + 2]) box[b + 2] = z - r;
        if (x + r > box[b + 3]) box[b + 3] = x + r; if (y + r > box[b + 4]) box[b + 4] = y + r; if (z + r > box[b + 5]) box[b + 5] = z + r;
      }
    }
    return cnt;
  });
  return { n, box, K, counts, uniq };
}

/**
 * Builds the packed geometry. lists: index lists per level (shared lists are stored once).
 * slots: for each pass, the levels it may draw from (null for an unused pass).
 */
export function buildCells(g, lists, R, o, slots) {
  const L = layout(g, lists, R, o); if (!L) return null;
  const { n, box, K, counts, uniq } = L;
  let total = 0; for (const l of uniq) total += l.length;
  // Scratch space covers about half of the largest level; longer selections draw an enclosing run.
  const cap = slots.map((s) => {
    if (!s) return 0;
    const most = Math.max(...s.map((l) => lists[l].length)), rest = Math.max(0, ...s.filter((l) => lists[l].length < most).map((l) => lists[l].length));
    return Math.min(most, Math.max(rest, Math.ceil(most / 6) * 3));
  });
  const all = new g.index.array.constructor(total + cap.reduce((a, b) => a + b, 0));
  const stored = new Map(); let at = 0;
  uniq.forEach((l, u) => {
    const ks = K[u], off = new Int32Array(n + 1);
    off[0] = at; for (let c = 0; c < n; c++) off[c + 1] = off[c] + counts[u][c];
    const fill = off.slice(0, n);
    for (let i = 0, t = 0; i < l.length; i += 3, t++) { const c = ks[t], w = fill[c]; all[w] = l[i]; all[w + 1] = l[i + 1]; all[w + 2] = l[i + 2]; fill[c] = w + 3; }
    stored.set(l, { off, range: [at, l.length] }); at += l.length;
  });
  const levels = lists.map((l) => stored.get(l));
  const index = new THREE.BufferAttribute(all, 1); index.setUsage(THREE.DynamicDrawUsage);
  const c = new THREE.BufferGeometry();
  for (const k in g.attributes) c.setAttribute(k, g.attributes[k]);
  c.setIndex(index); c.boundingSphere = g.boundingSphere; c.boundingBox = g.boundingBox;

  const passes = cap.map((m) => { const p = { at, cap: m, sel: new Int8Array(n).fill(-1), last: new Int8Array(n).fill(-2), start: 0, count: 0 }; at += m; return p; });

  /** Turns the per-cell levels in pass.sel (-1 = skip) into a drawable range. Returns its length. */
  function commit(p) {
    const sel = p.sel, last = p.last;
    let same = true; for (let i = 0; i < n; i++) if (sel[i] !== last[i]) { same = false; break; }
    if (same) return p.count;
    last.set(sel);
    // one unbroken run needs no copy
    let s0 = -1, s1 = -1, run = true, len = 0, best = null, first = -1, end = 0;
    for (let i = 0; i < n; i++) {
      const l = sel[i]; if (l < 0) continue;
      const L = levels[l], a = L.off[i], b = L.off[i + 1];
      if (first < 0) first = i; end = i;
      if (!best || L.range[1] > best.range[1]) best = L;
      if (a === b) continue;
      if (s0 < 0) s0 = a; else if (a !== s1) run = false;
      s1 = b; len += b - a;
    }
    p.count = len;
    if (!len) return 0;
    if (run) { p.start = s0; return len; }
    if (len > p.cap) { p.start = best.off[first]; return (p.count = best.off[end + 1] - p.start); }
    let w = p.at;
    for (let i = first; i <= end; i++) {
      const l = sel[i]; if (l < 0) continue;
      const off = levels[l].off, a = off[i], b = off[i + 1];
      if (b > a) { all.copyWithin(w, a, b); w += b - a; }
    }
    p.start = p.at;
    index.addUpdateRange(p.at, len); index.needsUpdate = true;
    return len;
  }
  return { n, box, geometry: c, ranges: levels.map((l) => l.range), passes, commit, lvl: new Int8Array(n) };
}
