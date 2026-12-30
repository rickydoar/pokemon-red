import { FX } from '../../town/kit.js';
import { L } from '../../town/tex.js';

// Coarser index lists over the vertices of a finished static mesh. Connected parts are found
// from the index buffer, so this works for any builder.

/** Splits a geometry into connected parts. `index` may name a subset of its triangles. */
export function parts(g, index = g.index.array) {
  const P = g.attributes.position.array, I = index, nv = P.length / 3;
  const up = new Int32Array(nv); for (let i = 0; i < nv; i++) up[i] = i;
  const find = (a) => { while (up[a] !== a) { up[a] = up[up[a]]; a = up[a]; } return a; };
  for (let i = 0; i < I.length; i += 3) {
    const a = find(I[i]), b = find(I[i + 1]); if (a !== b) up[b] = a;
    const c = find(I[i + 2]); if (a !== c) up[c] = a;
  }
  const id = new Int32Array(nv).fill(-1), of = new Int32Array(nv).fill(-1), count = [];
  for (let i = 0; i < I.length; i += 3) {
    const r = find(I[i]); let p = id[r];
    if (p < 0) { p = id[r] = count.length; count.push(0); }
    count[p] += 3;
    of[I[i]] = of[I[i + 1]] = of[I[i + 2]] = p;
  }
  const np = count.length, at = new Int32Array(np + 1);
  for (let p = 0; p < np; p++) at[p + 1] = at[p] + count[p];
  const fill = at.slice(0, np), T = new Uint32Array(I.length);
  for (let i = 0; i < I.length; i += 3) { const p = of[I[i]], o = fill[p]; T[o] = I[i]; T[o + 1] = I[i + 1]; T[o + 2] = I[i + 2]; fill[p] = o + 3; }
  const v0 = new Int32Array(np).fill(nv), v1 = new Int32Array(np), B = new Float32Array(np * 6), size = new Float32Array(np);
  for (let p = 0; p < np * 6; p += 6) { B[p] = B[p + 1] = B[p + 2] = 1e9; B[p + 3] = B[p + 4] = B[p + 5] = -1e9; }
  for (let v = 0; v < nv; v++) {
    const p = of[v]; if (p < 0) continue;
    if (v < v0[p]) v0[p] = v; v1[p] = v;
    const o = p * 6;
    for (let k = 0; k < 3; k++) { const x = P[v * 3 + k]; if (x < B[o + k]) B[o + k] = x; if (x > B[o + 3 + k]) B[o + 3 + k] = x; }
  }
  for (let p = 0, o = 0; p < np; p++, o += 6) size[p] = Math.hypot(B[o + 3] - B[o], B[o + 4] - B[o + 1], B[o + 5] - B[o + 2]);
  return { P, N: g.attributes.normal.array, S: g.attributes.aS?.itemSize === 4 ? g.attributes.aS.array : null, T, np, at, v0, v1, B, size, map: new Int32Array(nv) };
}

// Open-addressed table from cluster cell to its representative vertex.
let HK = new Float64Array(4096), HV = new Int32Array(4096), HS = new Int32Array(4096), stamp = 0;
function table(n) {
  let s = HK.length; while (s < n * 2) s *= 2;
  if (s !== HK.length) { HK = new Float64Array(s); HV = new Int32Array(s); HS = new Int32Array(s); stamp = 0; }
  return s - 1;
}

/**
 * min: parts smaller than this (diagonal, m) are dropped. cell: clustering size for dense parts.
 * shade: for shadow maps, where facing does not matter and surface relief can go.
 * Returns an index list.
 */
export function coarsen(A, { min = 0.5, cell = 0.25, shade = false } = {}) {
  const { P, N, S, T, np, at, v0, v1, B, size, map } = A, out = new Uint32Array(T.length);
  let n = 0;
  const keep = (a, b) => { out.set(T.subarray(a, b), n); n += b - a; };
  const tri = (a, b, c, ref) => {
    const i = a * 3, j = b * 3, k = c * 3, r = ref * 3;
    const ux = P[j] - P[i], uy = P[j + 1] - P[i + 1], uz = P[j + 2] - P[i + 2], vx = P[k] - P[i], vy = P[k + 1] - P[i + 1], vz = P[k + 2] - P[i + 2];
    const d = (uy * vz - uz * vy) * N[r] + (uz * vx - ux * vz) * N[r + 1] + (ux * vy - uy * vx) * N[r + 2];
    out[n++] = a; out[n++] = d < 0 ? c : b; out[n++] = d < 0 ? b : c;
  };
  const quad = (a, b, c, d, ref = a) => { tri(a, b, c, ref); tri(a, c, d, ref); };

  for (let p = 0; p < np; p++) {
    const a = at[p], b = at[p + 1], nt = (b - a) / 3, lo = v0[p], nv = v1[p] - lo + 1, sz = size[p];
    const fx = S ? S[lo * 4 + 2] : -1, layer = S ? S[lo * 4] : -1;
    // roof tiles and wall stones cover whole surfaces, so they stay as single quads
    if (layer === L.clay && ((nv === 16 && nt === 18) || (nv === 12 && nt === 12) || (nv === 9 && nt === 8))) {
      if (shade) continue;
      const w = nv === 9 ? 3 : 4, r = lo + (nv === 16 ? 2 : 1) * w, e = lo + nv - w;
      quad(r, r + w - 1, e + w - 1, e, r + 1); continue;
    }
    if (layer === L.stone && nv === 16 && nt === 22) { if (!shade) quad(lo + 1, lo + 5, lo + 9, lo + 13); continue; }
    if (shade && fx === FX.leaf && nt <= 6) continue;
    // flat single quads are cheap and often are the surface itself
    const lim = nt <= 2 && fx !== FX.leaf && !shade ? min * 0.6 : fx === FX.glow || fx === FX.glass || fx === FX.lit ? min * 0.5 : min;
    if (sz < lim) continue;
    if (nt <= 12) { keep(a, b); continue; }
    // beveled kit box: keep the six faces
    if (S && nv === 24 && nt <= 44 && isBox(T, a, lo, N)) {
      for (let i = a; i < b; i += 3) { const f = (T[i] - lo) >> 2; if (((T[i + 1] - lo) >> 2) === f && ((T[i + 2] - lo) >> 2) === f) { out[n++] = T[i]; out[n++] = T[i + 1]; out[n++] = T[i + 2]; } }
      continue;
    }
    if (nt < 20) { keep(a, b); continue; }
    const inv = 1 / Math.min(cell, Math.max(0.06, sz / 8)), o = p * 6, bx = B[o], by = B[o + 1], bz = B[o + 2];
    const mask = table(b - a); stamp++;
    for (let i = a; i < b; i++) map[T[i]] = -1;
    const n0 = n;
    for (let i = a; i < b; i += 3) {
      for (let k = 0; k < 3; k++) {
        const v = T[i + k]; if (map[v] >= 0) continue;
        const j = v * 3; let dir = 0;
        if (!shade) { const nx = Math.abs(N[j]), ny = Math.abs(N[j + 1]), nz = Math.abs(N[j + 2]); dir = nx > ny && nx > nz ? (N[j] > 0 ? 0 : 1) : ny > nz ? (N[j + 1] > 0 ? 2 : 3) : N[j + 2] > 0 ? 4 : 5; }
        const cx = ((P[j] - bx) * inv) | 0, cy = ((P[j + 1] - by) * inv) | 0, cz = ((P[j + 2] - bz) * inv) | 0;
        const key = ((cx * 4096 + cz) * 4096 + cy) * 8 + dir;
        let h = (Math.imul(cx, 73856093) ^ Math.imul(cy, 19349663) ^ Math.imul(cz, 83492791) ^ (dir * 2654435)) & mask;
        while (HS[h] === stamp && HK[h] !== key) h = (h + 1) & mask;
        if (HS[h] !== stamp) { HS[h] = stamp; HK[h] = key; HV[h] = v; }
        map[v] = HV[h];
      }
      const x = map[T[i]], y = map[T[i + 1]], z = map[T[i + 2]];
      if (x !== y && y !== z && x !== z) { out[n++] = x; out[n++] = y; out[n++] = z; }
    }
    // thin parts that collapsed entirely keep their shape
    if (n - n0 < 12) { n = n0; keep(a, b); }
  }
  return out.subarray(0, n);
}

function isBox(T, a, v0, N) {
  const f = (T[a] - v0) >> 2;
  if (((T[a + 1] - v0) >> 2) !== f || ((T[a + 2] - v0) >> 2) !== f) return false;
  const j = v0 * 3;
  for (let q = 0; q < 24; q += 4) { const s = j + q * 3; if (N[s] !== N[s + 9] || N[s + 1] !== N[s + 10] || N[s + 2] !== N[s + 11]) return false; }
  return true;
}
