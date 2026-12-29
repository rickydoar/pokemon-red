import * as THREE from 'three';
import { rng, clamp } from '../../core.js';

// Geometry helpers shared by the Mt. Moon interior and its battle arena.

// ---------- fast 3D value noise ----------
const PERM = new Uint8Array(512), VAL = new Float32Array(256);
{
  const R = rng(7717), p = Array.from({ length: 256 }, (_, i) => i);
  for (let i = 255; i > 0; i--) { const j = (R() * (i + 1)) | 0; [p[i], p[j]] = [p[j], p[i]]; }
  for (let i = 0; i < 512; i++) PERM[i] = p[i & 255];
  for (let i = 0; i < 256; i++) VAL[i] = R();
}
/** Value noise in 0..1. */
export function n3(x, y, z) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
  let u = x - xi, v = y - yi, w = z - zi;
  u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); w = w * w * (3 - 2 * w);
  const X = xi & 255, Y = yi & 255, Z = zi & 255;
  const a = PERM[X] + Y, b = PERM[X + 1] + Y;
  const aa = PERM[a] + Z, ab = PERM[a + 1] + Z, ba = PERM[b] + Z, bb = PERM[b + 1] + Z;
  const x0 = VAL[PERM[aa]] + (VAL[PERM[ba]] - VAL[PERM[aa]]) * u, x1 = VAL[PERM[ab]] + (VAL[PERM[bb]] - VAL[PERM[ab]]) * u;
  const x2 = VAL[PERM[aa + 1]] + (VAL[PERM[ba + 1]] - VAL[PERM[aa + 1]]) * u, x3 = VAL[PERM[ab + 1]] + (VAL[PERM[bb + 1]] - VAL[PERM[ab + 1]]) * u;
  const y0 = x0 + (x1 - x0) * v, y1 = x2 + (x3 - x2) * v;
  return y0 + (y1 - y0) * w;
}
export const f3 = (x, y, z) => n3(x, y, z) * 0.65 + n3(x * 2.1 + 5.2, y * 2.1 + 1.3, z * 2.1 + 7.7) * 0.35;

export const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
export const smax = (a, b, k) => -smin(-a, -b, k);

// ---------- 2D sampled field ----------
export class Field2 {
  constructor(x0, z0, w, d, step, fn) {
    Object.assign(this, { x0, z0, w, d, step });
    this.W = Math.ceil(w / step) + 1; this.H = Math.ceil(d / step) + 1;
    this.a = new Float32Array(this.W * this.H);
    if (fn) for (let j = 0; j < this.H; j++) for (let i = 0; i < this.W; i++) this.a[j * this.W + i] = fn(x0 + i * step, z0 + j * step);
  }
  at(x, z) {
    const fx = clamp((x - this.x0) / this.step, 0, this.W - 1.001), fz = clamp((z - this.z0) / this.step, 0, this.H - 1.001);
    const i = fx | 0, j = fz | 0, u = fx - i, v = fz - j, k = j * this.W + i, a = this.a;
    const t = a[k] + (a[k + 1] - a[k]) * u, b = a[k + this.W] + (a[k + this.W + 1] - a[k + this.W]) * u;
    return t + (b - t) * v;
  }
  /** Unit gradient (points toward increasing values). */
  grad(x, z, e = 0.6) {
    const gx = this.at(x + e, z) - this.at(x - e, z), gz = this.at(x, z + e) - this.at(x, z - e), l = Math.hypot(gx, gz) || 1;
    return [gx / l, gz / l];
  }
  blur(r = 2, passes = 2) {
    const { W, H } = this, t = new Float32Array(W * H);
    for (let p = 0; p < passes; p++) {
      for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { let s = 0; for (let k = -r; k <= r; k++) s += this.a[j * W + clamp(i + k, 0, W - 1)]; t[j * W + i] = s / (2 * r + 1); }
      for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { let s = 0; for (let k = -r; k <= r; k++) s += t[clamp(j + k, 0, H - 1) * W + i]; this.a[j * W + i] = s / (2 * r + 1); }
    }
    return this;
  }
}

// ---------- growable mesh ----------
export class Mesh3 {
  constructor(cap = 8192) {
    this.cap = cap; this.n = 0; this.ni = 0;
    this.P = new Float32Array(cap * 3); this.N = new Float32Array(cap * 3); this.C = new Float32Array(cap * 3); this.D = new Float32Array(cap * 4);
    this.I = new Uint32Array(cap * 6);
  }
  v(x, y, z, nx, ny, nz, c, k = 1, d0 = 0, d1 = 0, d2 = 0, d3 = 0) {
    if (this.n >= this.cap) {
      this.cap *= 2;
      for (const [key, s] of [['P', 3], ['N', 3], ['C', 3], ['D', 4]]) { const a = new Float32Array(this.cap * s); a.set(this[key]); this[key] = a; }
    }
    const i = this.n++, a = i * 3, b = i * 4;
    this.P[a] = x; this.P[a + 1] = y; this.P[a + 2] = z;
    this.N[a] = nx; this.N[a + 1] = ny; this.N[a + 2] = nz;
    this.C[a] = c[0] * k; this.C[a + 1] = c[1] * k; this.C[a + 2] = c[2] * k;
    this.D[b] = d0; this.D[b + 1] = d1; this.D[b + 2] = d2; this.D[b + 3] = d3;
    return i;
  }
  tri(a, b, c) {
    if (this.ni + 3 > this.I.length) { const n = new Uint32Array(this.I.length * 2); n.set(this.I); this.I = n; }
    this.I[this.ni++] = a; this.I[this.ni++] = b; this.I[this.ni++] = c;
  }
  /** Triangle wound to agree with its vertex normals. */
  otri(a, b, c) {
    const P = this.P, N = this.N, A = a * 3, B = b * 3, C = c * 3;
    const ux = P[B] - P[A], uy = P[B + 1] - P[A + 1], uz = P[B + 2] - P[A + 2], vx = P[C] - P[A], vy = P[C + 1] - P[A + 1], vz = P[C + 2] - P[A + 2];
    const d = (uy * vz - uz * vy) * (N[A] + N[B] + N[C]) + (uz * vx - ux * vz) * (N[A + 1] + N[B + 1] + N[C + 1]) + (ux * vy - uy * vx) * (N[A + 2] + N[B + 2] + N[C + 2]);
    if (d < 0) this.tri(a, c, b); else this.tri(a, b, c);
  }
  quad(a, b, c, d) { this.otri(a, b, c); this.otri(a, c, d); }
  /** Recompute smooth normals for vertices from `v0` and indices from `i0`. */
  smooth(v0 = 0, i0 = 0) {
    const { P, N, I } = this;
    N.fill(0, v0 * 3, this.n * 3);
    for (let t = i0; t < this.ni; t += 3) {
      const A = I[t] * 3, B = I[t + 1] * 3, C = I[t + 2] * 3;
      const ux = P[B] - P[A], uy = P[B + 1] - P[A + 1], uz = P[B + 2] - P[A + 2], vx = P[C] - P[A], vy = P[C + 1] - P[A + 1], vz = P[C + 2] - P[A + 2];
      const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      N[A] += nx; N[A + 1] += ny; N[A + 2] += nz; N[B] += nx; N[B + 1] += ny; N[B + 2] += nz; N[C] += nx; N[C + 1] += ny; N[C + 2] += nz;
    }
    for (let i = v0 * 3; i < this.n * 3; i += 3) {
      const l = Math.hypot(N[i], N[i + 1], N[i + 2]);
      if (l < 1e-12) { N[i + 1] = 1; continue; }
      N[i] /= l; N[i + 1] /= l; N[i + 2] /= l;
    }
  }
  geometry() { return toGeometry({ position: [this.P, 3], normal: [this.N, 3], color: [this.C, 3], aD: [this.D, 4] }, this.n, this.I.subarray(0, this.ni)); }
}

export function toGeometry(attrs, n, index) {
  const g = new THREE.BufferGeometry();
  for (const k in attrs) { const [a, s] = attrs[k]; g.setAttribute(k, new THREE.BufferAttribute(a.slice(0, n * s), s)); }
  g.setIndex(new THREE.BufferAttribute(n < 65536 ? Uint16Array.from(index) : Uint32Array.from(index), 1));
  g.computeBoundingSphere(); g.computeBoundingBox();
  return g;
}

/** Split a geometry into chunks along Z (and optionally X) so off-screen parts are culled. */
export function chunk(g, size) {
  const P = g.attributes.position.array, I = g.index.array, bins = new Map();
  for (let t = 0; t < I.length; t += 3) {
    const a = I[t] * 3, key = Math.floor(P[a] / size) + ',' + Math.floor(P[a + 2] / size);
    let b = bins.get(key); if (!b) bins.set(key, (b = [])); b.push(I[t], I[t + 1], I[t + 2]);
  }
  const out = [], remap = new Int32Array(P.length / 3).fill(-1);
  for (const b of bins.values()) {
    const used = [], idx = new Uint32Array(b.length);
    for (let i = 0; i < b.length; i++) { const o = b[i]; if (remap[o] < 0) { remap[o] = used.length; used.push(o); } idx[i] = remap[o]; }
    const attrs = {};
    for (const k in g.attributes) {
      const s = g.attributes[k].itemSize, src = g.attributes[k].array, dst = new Float32Array(used.length * s);
      for (let i = 0; i < used.length; i++) for (let c = 0; c < s; c++) dst[i * s + c] = src[used[i] * s + c];
      attrs[k] = [dst, s];
    }
    for (const o of used) remap[o] = -1;
    out.push(toGeometry(attrs, used.length, idx));
  }
  return out;
}

/**
 * Surface nets over a signed distance field. sdf < 0 is open air; faces point into the air.
 * `near(x, z)` may reject whole columns far from any surface.
 */
export function surfaceNets(M, { x0, y0, z0, w, h, d, s }, sdf, near, color) {
  const nx = Math.ceil(w / s) + 1, ny = Math.ceil(h / s) + 1, nz = Math.ceil(d / s) + 1;
  const F = new Float32Array(nx * ny * nz).fill(10);
  const id = (i, j, k) => (k * ny + j) * nx + i;
  const active = new Uint8Array(nx * nz);
  for (let k = 0; k < nz; k++) for (let i = 0; i < nx; i++) {
    const x = x0 + i * s, z = z0 + k * s;
    if (near && !near(x, z)) continue;
    active[k * nx + i] = 1;
    for (let j = 0; j < ny; j++) F[id(i, j, k)] = sdf(x, y0 + j * s, z);
  }
  const cell = new Int32Array(nx * ny * nz).fill(-1);
  const v0 = M.n, i0 = M.ni;
  const off = [0, 1, nx, nx + 1, nx * ny, nx * ny + 1, nx * ny + nx, nx * ny + nx + 1];
  const E = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  const c = new Float32Array(8);
  for (let k = 0; k < nz - 1; k++) for (let i = 0; i < nx - 1; i++) {
    if (!active[k * nx + i] && !active[k * nx + i + 1] && !active[(k + 1) * nx + i] && !active[(k + 1) * nx + i + 1]) continue;
    for (let j = 0; j < ny - 1; j++) {
      const b = id(i, j, k); let mask = 0;
      for (let q = 0; q < 8; q++) { c[q] = F[b + off[q]]; if (c[q] < 0) mask |= 1 << q; }
      if (mask === 0 || mask === 255) continue;
      let sx = 0, sy = 0, sz = 0, cnt = 0;
      for (const [e0, e1] of E) {
        if ((c[e0] < 0) === (c[e1] < 0)) continue;
        const t = c[e0] / (c[e0] - c[e1]);
        const ax = e0 & 1, ay = (e0 >> 1) & 1, az = e0 >> 2;
        sx += ax + ((e1 & 1) - ax) * t; sy += ay + (((e1 >> 1) & 1) - ay) * t; sz += az + ((e1 >> 2) - az) * t; cnt++;
      }
      const gx = (c[1] + c[3] + c[5] + c[7]) - (c[0] + c[2] + c[4] + c[6]);
      const gy = (c[2] + c[3] + c[6] + c[7]) - (c[0] + c[1] + c[4] + c[5]);
      const gz = (c[4] + c[5] + c[6] + c[7]) - (c[0] + c[1] + c[2] + c[3]);
      const l = Math.hypot(gx, gy, gz) || 1;
      const x = x0 + (i + sx / cnt) * s, y = y0 + (j + sy / cnt) * s, z = z0 + (k + sz / cnt) * s;
      cell[b] = M.v(x, y, z, -gx / l, -gy / l, -gz / l, color);
    }
  }
  const q4 = (a, b, c2, d2) => { a = cell[a]; b = cell[b]; c2 = cell[c2]; d2 = cell[d2]; if (a >= 0 && b >= 0 && c2 >= 0 && d2 >= 0) M.quad(a, b, c2, d2); };
  for (let k = 1; k < nz - 1; k++) for (let i = 1; i < nx - 1; i++) for (let j = 1; j < ny - 1; j++) {
    const b = id(i, j, k); if (cell[b] < 0) continue;
    const in0 = F[b] < 0, sy = nx, sz = nx * ny;
    if (in0 !== (F[b + 1] < 0)) q4(b, b - sy, b - sy - sz, b - sz);
    if (in0 !== (F[b + sy] < 0)) q4(b, b - 1, b - 1 - sz, b - sz);
    if (in0 !== (F[b + sz] < 0)) q4(b, b - 1, b - 1 - sy, b - sy);
  }
  // two relaxation passes remove voxel stair-stepping
  const cnt = M.n - v0, acc = new Float32Array(cnt * 4);
  for (let pass = 0; pass < 2; pass++) {
    acc.fill(0);
    for (let t = i0; t < M.ni; t += 3) for (let e = 0; e < 3; e++) {
      const a = M.I[t + e], b = M.I[t + ((e + 1) % 3)], o = (a - v0) * 4;
      acc[o] += M.P[b * 3]; acc[o + 1] += M.P[b * 3 + 1]; acc[o + 2] += M.P[b * 3 + 2]; acc[o + 3]++;
    }
    for (let i = 0; i < cnt; i++) { const o = i * 4, p = (v0 + i) * 3; if (!acc[o]) continue; for (let a = 0; a < 3; a++) M.P[p + a] += (acc[o + a] / acc[o + 3] - M.P[p + a]) * 0.5; }
  }
  M.smooth(v0, i0);
  return v0;
}

/** Heightfield over a rectangle; cells where keep(x,z) is false are skipped. */
export function heightGrid(M, { x0, z0, w, d, s }, hfn, keep, color) {
  const nx = Math.ceil(w / s), nz = Math.ceil(d / s), map = new Int32Array((nx + 1) * (nz + 1)).fill(-1);
  const v0 = M.n, i0 = M.ni;
  const vid = (i, j) => {
    const k = j * (nx + 1) + i;
    if (map[k] < 0) { const x = x0 + i * s, z = z0 + j * s; map[k] = M.v(x, hfn(x, z), z, 0, 1, 0, color); }
    return map[k];
  };
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    if (keep && !keep(x0 + (i + 0.5) * s, z0 + (j + 0.5) * s)) continue;
    const a = vid(i, j), b = vid(i + 1, j), c = vid(i + 1, j + 1), e = vid(i, j + 1);
    M.tri(a, c, b); M.tri(a, e, c);
  }
  M.smooth(v0, i0);
  return v0;
}
