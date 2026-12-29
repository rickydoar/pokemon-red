import * as THREE from 'three';
import { FX } from '../../town/kit.js';
import { L } from '../../town/tex.js';

// Builds a coarse index list over the same vertices for distant views.
// Kit primitives are recorded as they are emitted; raw tiles, stones and leaves are recognised by layout.

const BOX = 1, BALL = 2, ROUND = 3, SOLID = 4;
const WRAPPED = ['box', 'ball', 'tube', 'lathe', 'extrude', 'sweep', 'grid'];

/** Start recording primitives on a Kit. Returns a function that finishes the record. */
export function record(K) {
  const spans = [];
  let depth = 0;
  const wrap = (name, kind, info) => {
    const f = K[name];
    K[name] = function (...a) {
      if (depth) return f.apply(this, a);
      const v0 = this.n, i0 = this.ni; depth++;
      const r = f.apply(this, a); depth--;
      if (this.ni > i0) { const e = this.M.elements; spans.push({ kind, v0, v1: this.n, i0, i1: this.ni, info: info ? info(a, Math.hypot(e[0], e[1], e[2])) : null }); }
      return r;
    };
  };
  wrap('box', BOX, (a, s) => Math.max(a[3], a[4], a[5]) * s);
  wrap('ball', BALL, (a, s) => [Math.max(a[3], a[4] ?? a[3], a[5] ?? a[3]) * s, a[6] ?? 8, a[7] ?? 6]);
  wrap('tube', ROUND, (a, s) => (typeof a[1] === 'number' ? a[1] : a[1](0.5)) * s);
  wrap('lathe', SOLID); wrap('extrude', SOLID); wrap('sweep', SOLID); wrap('grid', SOLID);
  return () => { for (const n of WRAPPED) delete K[n]; return spans; };
}

function extent(P, v0, v1) {
  let x0 = 1e9, y0 = 1e9, z0 = 1e9, x1 = -1e9, y1 = -1e9, z1 = -1e9;
  for (let i = v0 * 3; i < v1 * 3; i += 3) {
    const x = P[i], y = P[i + 1], z = P[i + 2];
    if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; if (z < z0) z0 = z; if (z > z1) z1 = z;
  }
  return Math.hypot(x1 - x0, y1 - y0, z1 - z0);
}

/** Compute the coarse index list. Call before K.geometry(): it appends a few vertices. */
export function simplify(K, spans) {
  const out = [], total = K.ni;
  const keep = (a, b) => { for (let i = a; i < b; i++) out.push(K.I[i]); };
  const tri = (a, b, c) => {
    const { P, N } = K, A = a * 3, B = b * 3, C = c * 3;
    const ux = P[B] - P[A], uy = P[B + 1] - P[A + 1], uz = P[B + 2] - P[A + 2], vx = P[C] - P[A], vy = P[C + 1] - P[A + 1], vz = P[C + 2] - P[A + 2];
    const d = (uy * vz - uz * vy) * (N[A] + N[B] + N[C]) + (uz * vx - ux * vz) * (N[A + 1] + N[B + 1] + N[C + 1]) + (ux * vy - uy * vx) * (N[A + 2] + N[B + 2] + N[C + 2]);
    if (d < 0) out.push(a, c, b); else out.push(a, b, c);
  };
  const quad = (a, b, c, d) => { tri(a, b, c); tri(a, c, d); };
  // copy a vertex, optionally moved, reusing another's colour
  const clone = (src, x, y, z, col = src) => {
    if (K.n >= K.cap) K.grow();
    const i = K.n++, { P, N, C, T, S } = K;
    P[i * 3] = x; P[i * 3 + 1] = y; P[i * 3 + 2] = z;
    for (let k = 0; k < 3; k++) { N[i * 3 + k] = N[src * 3 + k]; C[i * 3 + k] = C[col * 3 + k]; }
    T[i * 2] = T[src * 2]; T[i * 2 + 1] = T[src * 2 + 1];
    for (let k = 0; k < 4; k++) S[i * 4 + k] = S[src * 4 + k];
    return i;
  };
  const at3 = (i, src, lift = 0) => clone(src, K.P[i * 3] + K.N[src * 3] * lift, K.P[i * 3 + 1] + K.N[src * 3 + 1] * lift, K.P[i * 3 + 2] + K.N[src * 3 + 2] * lift);

  const raw = (i0, i1) => {
    const I = K.I; let s = i0;
    while (s < i1) {
      let lo = I[s], hi = I[s], e = s;
      while (e < i1) {
        const a = I[e], b = I[e + 1], c = I[e + 2], mn = Math.min(a, b, c), mx = Math.max(a, b, c);
        if (e > s && (mn > hi || mx < lo)) break;
        if (mn < lo) lo = mn; if (mx > hi) hi = mx; e += 3;
      }
      const nv = hi - lo + 1, nt = (e - s) / 3, layer = K.S[lo * 4], fx = K.S[lo * 4 + 2];
      if (fx === FX.leaf) { /* leaf cards and petals */ }
      else if (layer === L.clay && ((nv === 16 && nt === 18) || (nv === 12 && nt === 12) || (nv === 9 && nt === 8))) {
        const w = nv === 9 ? 3 : 4, r0 = lo + (nv === 16 ? 2 : 1) * w, r1 = lo + nv - w, lip = nv === 16 ? lo + w : lo;
        quad(at3(lip, r0 + 1), at3(lip + w - 1, r0 + 1), r1 + w - 1, r1);
      } else if (layer === L.stone && nv === 8 && nt === 10) quad(at3(lo, lo + 4, 0.05), at3(lo + 1, lo + 5, 0.05), at3(lo + 2, lo + 6, 0.05), at3(lo + 3, lo + 7, 0.05));
      else if (layer === L.stone && nv === 16 && nt === 22) { const q = [1, 3, 5, 7].map((k) => at3(lo + k, lo + 8 + k, 0.06)); quad(q[0], q[1], q[2], q[3]); }
      else if (nt <= 2 || extent(K.P, lo, hi + 1) > 0.6) keep(s, e);
      s = e;
    }
  };

  // Unbevelled stand-in for a recorded box, reusing its face layout.
  const box = (v0, i0, i1) => {
    const { P, N, I } = K, used = new Set();
    for (let i = i0; i < i1; i += 3) { const f = (I[i] - v0) >> 2; if (((I[i + 1] - v0) >> 2) === f && ((I[i + 2] - v0) >> 2) === f) used.add(f); }
    const c = [0, 0, 0], ax = [];
    for (let i = 0; i < 24; i++) for (let k = 0; k < 3; k++) c[k] += P[(v0 + i) * 3 + k] / 24;
    for (let a = 0; a < 3; a++) {
      const v = (v0 + a * 8 + 4) * 3, n = [N[v], N[v + 1], N[v + 2]];
      ax.push([n, (P[v] - c[0]) * n[0] + (P[v + 1] - c[1]) * n[1] + (P[v + 2] - c[2]) * n[2]]);
    }
    for (const f of used) {
      const ids = [0, 1, 2, 3].map((q) => {
        const v = v0 + f * 4 + q, p = [c[0], c[1], c[2]];
        for (const [n, h] of ax) { const d = (K.P[v * 3] - c[0]) * n[0] + (K.P[v * 3 + 1] - c[1]) * n[1] + (K.P[v * 3 + 2] - c[2]) * n[2], sg = d < 0 ? -1 : 1; for (let k = 0; k < 3; k++) p[k] += n[k] * h * sg; }
        return clone(v, p[0], p[1], p[2]);
      });
      quad(ids[0], ids[1], ids[3], ids[2]);
    }
  };

  // Per-primitive vertex clustering that keeps facing.
  const cells = new Map();
  const cluster = (v0, v1, i0, i1, size) => {
    if ((i1 - i0) / 3 < 24 || size < 3) { keep(i0, i1); return; }
    const { P, N, I } = K, cell = Math.min(0.6, Math.max(0.12, size / 10)), map = new Int32Array(v1 - v0);
    cells.clear();
    for (let i = v0; i < v1; i++) {
      const j = i * 3, nx = Math.abs(N[j]), ny = Math.abs(N[j + 1]), nz = Math.abs(N[j + 2]);
      const dir = nx > ny && nx > nz ? (N[j] > 0 ? 0 : 1) : ny > nz ? (N[j + 1] > 0 ? 2 : 3) : N[j + 2] > 0 ? 4 : 5;
      const key = (((Math.floor(P[j] / cell) + 4096) * 8192 + Math.floor(P[j + 2] / cell) + 4096) * 1024 + Math.floor(P[j + 1] / cell) + 64) * 8 + dir;
      let r = cells.get(key); if (r === undefined) cells.set(key, (r = i));
      map[i - v0] = r;
    }
    for (let i = i0; i < i1; i += 3) { const a = map[I[i] - v0], b = map[I[i + 1] - v0], c = map[I[i + 2] - v0]; if (a !== b && b !== c && a !== c) out.push(a, b, c); }
  };

  let at = 0;
  for (const { kind, v0, v1, i0, i1, info } of spans) {
    if (i0 > at) raw(at, i0);
    at = i1;
    if (kind === BOX) {
      if (info < 0.6) continue;
      if ((i1 - i0) / 3 > 12) box(v0, i0, i1); else keep(i0, i1);
    } else if (kind === BALL) {
      const [r, seg, rings] = info;
      if (r < 0.2) continue;
      const su = seg >= 8 ? 2 : 1, sv = rings >= 6 ? 2 : 1, id = (j, i) => v0 + j * (seg + 1) + i;
      for (let j = 0; j < rings; j += sv) for (let i = 0; i < seg; i += su) {
        const j1 = Math.min(rings, j + sv), k = Math.min(seg, i + su);
        if (j > 0) tri(id(j, i), id(j, k), id(j1, k)); if (j1 < rings) tri(id(j, i), id(j1, k), id(j1, i));
      }
    } else if (kind === ROUND) { if (info >= 0.07) keep(i0, i1); }
    else { const s = extent(K.P, v0, v1); if (s > 0.6) cluster(v0, v1, i0, i1, s); }
  }
  if (total > at) raw(at, total);
  return out;
}

/** A geometry sharing g's attributes with the coarse index. */
export function coarse(g, idx) {
  const c = new THREE.BufferGeometry();
  for (const k in g.attributes) c.setAttribute(k, g.attributes[k]);
  c.setIndex(new THREE.BufferAttribute(g.attributes.position.count < 65536 ? Uint16Array.from(idx) : Uint32Array.from(idx), 1));
  c.boundingSphere = g.boundingSphere; c.boundingBox = g.boundingBox;
  return c;
}
