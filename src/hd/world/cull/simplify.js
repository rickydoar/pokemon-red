import * as THREE from 'three';
import { FX } from '../../town/kit.js';

// Coarser index lists over the vertices of a finished static mesh. Connected parts are found
// from the index buffer, so this works for any builder.

const LEAF = FX.leaf;

/** Splits a geometry into connected parts. */
export function parts(g) {
  const P = g.attributes.position.array, I = g.index.array, nv = P.length / 3;
  const up = new Int32Array(nv); for (let i = 0; i < nv; i++) up[i] = i;
  const find = (a) => { while (up[a] !== a) { up[a] = up[up[a]]; a = up[a]; } return a; };
  for (let i = 0; i < I.length; i += 3) {
    const a = find(I[i]), b = find(I[i + 1]); if (a !== b) up[b] = a;
    const c = find(I[i + 2]); if (a !== c) up[c] = a;
  }
  const id = new Int32Array(nv).fill(-1), list = [];
  for (let i = 0; i < I.length; i += 3) {
    const r = find(I[i]); let p = id[r];
    if (p < 0) { p = id[r] = list.length; list.push({ v0: I[i], v1: I[i], n: 0, at: 0, box: [1e9, 1e9, 1e9, -1e9, -1e9, -1e9], size: 0 }); }
    list[p].n += 3;
  }
  let o = 0; for (const p of list) { p.at = o; o += p.n; p.n = 0; }
  const T = new Uint32Array(I.length), of = new Int32Array(nv).fill(-1);
  for (let i = 0; i < I.length; i += 3) {
    const k = id[find(I[i])], p = list[k];
    for (let c = 0; c < 3; c++) {
      const v = I[i + c]; T[p.at + p.n++] = v;
      if (of[v] >= 0) continue;
      of[v] = k; if (v < p.v0) p.v0 = v; if (v > p.v1) p.v1 = v;
      const B = p.box, x = P[v * 3], y = P[v * 3 + 1], z = P[v * 3 + 2];
      if (x < B[0]) B[0] = x; if (y < B[1]) B[1] = y; if (z < B[2]) B[2] = z; if (x > B[3]) B[3] = x; if (y > B[4]) B[4] = y; if (z > B[5]) B[5] = z;
    }
  }
  for (const p of list) { const B = p.box; p.size = Math.hypot(B[3] - B[0], B[4] - B[1], B[5] - B[2]); }
  return { g, P, N: g.attributes.normal?.array, S: g.attributes.aS?.array, T, list, map: new Int32Array(nv) };
}

const cells = new Map();

/**
 * min: parts smaller than this (diagonal, m) are dropped. cell: clustering size for dense parts.
 * leaves: keep leaf cards. Returns a geometry sharing g's attributes.
 */
export function coarsen(A, { min = 0.5, cell = 0.25, leaves = true, faces = true } = {}) {
  const { g, P, N, S, T, list, map } = A, out = new Uint32Array(T.length);
  let n = 0;
  for (const p of list) {
    const leaf = S && S[p.v0 * 4 + 2] === LEAF;
    if (leaf && !leaves) continue;
    if (p.size < min && !(S && S[p.v0 * 4 + 2] === FX.glow && p.size > min * 0.5)) continue;
    const a = p.at, b = a + p.n, nt = p.n / 3;
    if (nt <= 12 || !N) { out.set(T.subarray(a, b), n); n += p.n; continue; }
    // beveled kit box: keep the six faces
    if (S && p.v1 - p.v0 === 23 && nt > 12 && nt <= 44 && isBox(T, a, b, p.v0, N)) {
      for (let i = a; i < b; i += 3) { const f = (T[i] - p.v0) >> 2; if (((T[i + 1] - p.v0) >> 2) === f && ((T[i + 2] - p.v0) >> 2) === f) { out[n++] = T[i]; out[n++] = T[i + 1]; out[n++] = T[i + 2]; } }
      continue;
    }
    if (nt < 20) { out.set(T.subarray(a, b), n); n += p.n; continue; }
    const c = Math.min(cell, Math.max(0.06, p.size / 8)), inv = 1 / c, B = p.box;
    cells.clear();
    for (let i = a; i < b; i++) map[T[i]] = -1;
    const n0 = n;
    for (let i = a; i < b; i += 3) {
      for (let k = 0; k < 3; k++) {
        const v = T[i + k]; if (map[v] >= 0) continue;
        const j = v * 3; let dir = 0;
        if (faces) { const nx = Math.abs(N[j]), ny = Math.abs(N[j + 1]), nz = Math.abs(N[j + 2]); dir = nx > ny && nx > nz ? (N[j] > 0 ? 0 : 1) : ny > nz ? (N[j + 1] > 0 ? 2 : 3) : N[j + 2] > 0 ? 4 : 5; }
        const key = (((((P[j] - B[0]) * inv) | 0) * 2048 + (((P[j + 2] - B[2]) * inv) | 0)) * 2048 + (((P[j + 1] - B[1]) * inv) | 0)) * 8 + dir;
        let r = cells.get(key); if (r === undefined) cells.set(key, (r = v));
        map[v] = r;
      }
      const x = map[T[i]], y = map[T[i + 1]], z = map[T[i + 2]];
      if (x !== y && y !== z && x !== z) { out[n++] = x; out[n++] = y; out[n++] = z; }
    }
    // thin parts that collapsed entirely keep their shape
    if (n - n0 < 12) { n = n0; out.set(T.subarray(a, b), n); n += p.n; }
  }
  return share(g, out.subarray(0, n));
}

function isBox(T, a, b, v0, N) {
  const f = (T[a] - v0) >> 2;
  if (((T[a + 1] - v0) >> 2) !== f || ((T[a + 2] - v0) >> 2) !== f) return false;
  const j = v0 * 3;
  for (let q = 0; q < 24; q += 4) { const s = j + q * 3; if (N[s] !== N[s + 9] || N[s + 1] !== N[s + 10] || N[s + 2] !== N[s + 11]) return false; }
  return true;
}

/** A geometry sharing g's attributes with another index list. */
export function share(g, idx) {
  const c = new THREE.BufferGeometry();
  for (const k in g.attributes) c.setAttribute(k, g.attributes[k]);
  c.setIndex(new THREE.BufferAttribute(g.attributes.position.count < 65536 ? Uint16Array.from(idx) : Uint32Array.from(idx), 1));
  c.boundingSphere = g.boundingSphere; c.boundingBox = g.boundingBox;
  return c;
}
