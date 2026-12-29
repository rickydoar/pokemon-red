import * as THREE from 'three';
import { TILE, tileUV } from '../../../nature/atlas.js';

// Growable vertex buffers and sweeping helpers for the forest's own geometry.

export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const UP = V(0, 1, 0);
export const TAU = Math.PI * 2;
export const dirA = (a, y = 0) => V(Math.cos(a), y, Math.sin(a));

const cache = new Map();
export function lin(c) {
  if (Array.isArray(c)) return c;
  let v = cache.get(c);
  if (!v) { const k = new THREE.Color(c); cache.set(c, (v = [k.r, k.g, k.b])); }
  return v;
}
export const mixc = (a, b, t) => { a = lin(a); b = lin(b); return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; };
export const mulc = (a, k) => { a = lin(a); return [a[0] * k, a[1] * k, a[2] * k]; };

class Buf {
  constructor(spec, cap = 2048) {
    this.spec = spec; this.cap = cap; this.n = 0; this.ni = 0;
    for (const k in spec) this[k] = new Float32Array(cap * spec[k]);
    this.I = new Uint32Array(cap * 6);
  }
  next() {
    if (this.n >= this.cap) {
      this.cap *= 2;
      for (const k in this.spec) { const a = new Float32Array(this.cap * this.spec[k]); a.set(this[k]); this[k] = a; }
    }
    return this.n++;
  }
  tri(a, b, c) {
    if (this.ni + 3 > this.I.length) { const n = new Uint32Array(this.I.length * 2); n.set(this.I); this.I = n; }
    this.I[this.ni++] = a; this.I[this.ni++] = b; this.I[this.ni++] = c;
  }
  quad(a, b, c, d) { this.tri(a, b, c); this.tri(a, c, d); }
  /** Append another buffer, rotated about Y, scaled and moved. */
  stamp(o, x, y, z, ry = 0, s = 1, sy = s) {
    while (this.n + o.n >= this.cap) { this.cap *= 2; for (const k in this.spec) { const a = new Float32Array(this.cap * this.spec[k]); a.set(this[k]); this[k] = a; } }
    while (this.ni + o.ni >= this.I.length) { const n = new Uint32Array(this.I.length * 2); n.set(this.I); this.I = n; }
    for (const k in this.spec) { const w = this.spec[k]; this[k].set(o[k].subarray(0, o.n * w), this.n * w); }
    const c = Math.cos(ry), sn = Math.sin(ry), P = this.position, N = this.normal, base = this.n;
    for (let i = base; i < base + o.n; i++) {
      const j = i * 3, px = P[j] * s, pz = P[j + 2] * s;
      P[j] = x + px * c + pz * sn; P[j + 1] = y + P[j + 1] * sy; P[j + 2] = z - px * sn + pz * c;
      const nx = N[j], nz = N[j + 2]; N[j] = nx * c + nz * sn; N[j + 2] = -nx * sn + nz * c;
    }
    this.postStamp?.(base, base + o.n, s, x, z);
    for (let i = 0; i < o.ni; i++) this.I[this.ni + i] = o.I[i] + base;
    this.n += o.n; this.ni += o.ni;
    return base;
  }
  build(pad = 0) {
    const g = new THREE.BufferGeometry();
    for (const k in this.spec) g.setAttribute(k, new THREE.BufferAttribute(this[k].slice(0, this.n * this.spec[k]), this.spec[k]));
    g.setIndex(new THREE.BufferAttribute(this.n < 65536 ? Uint16Array.from(this.I.subarray(0, this.ni)) : this.I.slice(0, this.ni), 1));
    g.computeBoundingSphere(); g.boundingSphere.radius += pad;
    return g;
  }
}

/**
 * Solid surfaces. aF = (bark grain 0..1, moss 0..1, glow, sway).
 * uv runs around (u) and along (v) the grain.
 */
export class Solid extends Buf {
  constructor() { super({ position: 3, normal: 3, color: 3, uv: 2, aF: 4 }); this.c = [1, 1, 1]; this.f = [0, 0, 0, 0]; }
  set(c, grain = 0, moss = 0, glow = 0, sway = 0) { this.c = lin(c); this.f = [grain, moss, glow, sway]; return this; }
  v(x, y, z, nx, ny, nz, u = 0, w = 0, k = 1, c = this.c, f = this.f) {
    const i = this.next(), a = i * 3, b = i * 2, d = i * 4;
    this.position[a] = x; this.position[a + 1] = y; this.position[a + 2] = z;
    const l = 1 / (Math.hypot(nx, ny, nz) || 1);
    this.normal[a] = nx * l; this.normal[a + 1] = ny * l; this.normal[a + 2] = nz * l;
    this.color[a] = c[0] * k; this.color[a + 1] = c[1] * k; this.color[a + 2] = c[2] * k;
    this.uv[b] = u; this.uv[b + 1] = w;
    this.aF[d] = f[0]; this.aF[d + 1] = f[1]; this.aF[d + 2] = f[2]; this.aF[d + 3] = f[3];
    return i;
  }
  /** Lathe around a vertical axis. prof = [[r, y, k?, color?, glow?]] from bottom to top. */
  lathe(x, y, z, prof, seg = 10, o = {}) {
    const n = prof.length, base = this.n, tx = o.tx || 0, tz = o.tz || 0, wob = o.wob || 0, ph = o.ph || 0, sq = o.sq || 1;
    for (let i = 0; i < n; i++) {
      const [r, py, k = 1, c = this.c, gl = this.f[2]] = prof[i];
      const A = prof[Math.max(0, i - 1)], B = prof[Math.min(n - 1, i + 1)];
      const dr = B[0] - A[0], dy = B[1] - A[1], l = Math.hypot(dr, dy) || 1;
      const f = gl === this.f[2] ? this.f : [this.f[0], this.f[1], gl, this.f[3]];
      for (let j = 0; j <= seg; j++) {
        const a = (j / seg) * TAU, ca = Math.cos(a), sa = Math.sin(a);
        const w = wob ? 1 + wob * Math.sin(a * 3 + ph) + wob * 0.5 * Math.sin(a * 5 + ph * 2) : 1;
        this.v(x + ca * r * w + tx * py, y + py, z + sa * r * w * sq + tz * py, (ca * dy) / l, -dr / l, (sa * dy) / l, j / seg * 2, py * 0.5, k, lin(c), f);
      }
      if (i) for (let j = 0; j < seg; j++) { const p = base + (i - 1) * (seg + 1) + j, q = p + seg + 1; this.quad(p, q, q + 1, p + 1); }
    }
  }
}

/**
 * Swept tube along a smooth curve through pts.
 * o.shape(t, a) radial multiplier; o.attr(t, p, n, m) -> { k, moss, sway } ; o.flat squashes vertically.
 */
export function tube(G, pts, rad, o = {}) {
  const { seg = 8, sides = 8, shape = null, twist = 0, flat = 1, seed = 0, uvs = 1 } = o;
  const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal');
  const len = curve.getLength();
  const C = [], T = [];
  for (let i = 0; i <= seg; i++) { C.push(curve.getPointAt(i / seg)); T.push(curve.getTangentAt(i / seg)); }
  const nrm = Math.abs(T[0].y) < 0.9 ? V(0, 1, 0) : V(1, 0, 0), bi = V();
  const R = typeof rad === 'function' ? rad : () => rad;
  const circ = Math.max(1, Math.round((R(0.3) * TAU) / 1.6 * uvs));
  const W = sides + 1, grid = new Float32Array((seg + 1) * W * 7);
  for (let i = 0; i <= seg; i++) {
    const t = i / seg, r = R(t), c = C[i];
    nrm.addScaledVector(T[i], -nrm.dot(T[i])); if (nrm.lengthSq() < 1e-8) nrm.set(1, 0, 0); nrm.normalize();
    bi.crossVectors(T[i], nrm);
    for (let j = 0; j <= sides; j++) {
      const a = (j / sides) * TAU + twist * t, m = shape ? shape(t, a) : 1, ca = Math.cos(a), sa = Math.sin(a);
      const dx = nrm.x * ca + bi.x * sa, dy = nrm.y * ca + bi.y * sa, dz = nrm.z * ca + bi.z * sa, q = (i * W + j) * 7;
      grid[q] = c.x + dx * r * m; grid[q + 1] = c.y + dy * r * m * flat; grid[q + 2] = c.z + dz * r * m;
      grid[q + 3] = dx; grid[q + 4] = dy; grid[q + 5] = dz; grid[q + 6] = m;
    }
  }
  const base = G.n, f = G.f.slice(), col = o.col ? lin(o.col) : G.c, st = { k: 1, moss: f[1], sway: f[3], c: col };
  for (let i = 0; i <= seg; i++) {
    const t = i / seg;
    for (let j = 0; j <= sides; j++) {
      const q = (i * W + j) * 7;
      let nx = grid[q + 3], ny = grid[q + 4], nz = grid[q + 5];
      if (shape || flat !== 1) {
        const jj = j % sides, L = (i * W + ((jj + sides - 1) % sides)) * 7, Rr = (i * W + ((jj + 1) % sides)) * 7;
        const A = (Math.max(0, i - 1) * W + jj) * 7, B = (Math.min(seg, i + 1) * W + jj) * 7;
        const ux = grid[Rr] - grid[L], uy = grid[Rr + 1] - grid[L + 1], uz = grid[Rr + 2] - grid[L + 2];
        const vx = grid[B] - grid[A], vy = grid[B + 1] - grid[A + 1], vz = grid[B + 2] - grid[A + 2];
        let ax = uy * vz - uz * vy, ay = uz * vx - ux * vz, az = ux * vy - uy * vx;
        if (ax * nx + ay * ny + az * nz < 0) { ax = -ax; ay = -ay; az = -az; }
        const l = Math.hypot(ax, ay, az);
        if (l > 1e-9) { nx = (ax / l) * 0.75 + nx * 0.25; ny = (ay / l) * 0.75 + ny * 0.25; nz = (az / l) * 0.75 + nz * 0.25; }
      }
      st.k = 1; st.moss = G.f[1]; st.sway = G.f[3]; st.c = col;
      if (o.attr) o.attr(t, grid[q], grid[q + 1], grid[q + 2], ny, grid[q + 6], st);
      f[1] = st.moss; f[3] = st.sway;
      G.v(grid[q], grid[q + 1], grid[q + 2], nx, ny, nz, (j / sides) * circ + seed, (t * len) / 3 * uvs + seed, st.k, st.c, f);
    }
    if (i) for (let j = 0; j < sides; j++) { const a = base + (i - 1) * W + j, b = a + W; G.quad(a, a + 1, b + 1, b); }
  }
  return curve;
}

const SOLID_UV = tileUV(TILE.solid, 0.5, 0.5);
/**
 * Foliage. aQ = (billboard x, billboard y, phase, sway); aD = (ao, light bias, palette, translucency).
 * Palette 0 uses the vertex color.
 */
export class Leaves extends Buf {
  constructor() { super({ position: 3, normal: 3, uv: 2, color: 3, aQ: 4, aD: 4 }); this.pal = 1; this.c = [1, 1, 1]; this.tr = 1; }
  postStamp(a, b, s, x, z) {
    const off = (((x * 0.137 + z * 0.291) % 1) + 1) % 1;
    for (let i = a; i < b; i++) { const d = i * 4; this.aQ[d] *= s; this.aQ[d + 1] *= s; this.aQ[d + 2] = (this.aQ[d + 2] + off) % 1; }
  }
  v(x, y, z, nx, ny, nz, u, w, ox, oy, ph, sw, ao, bias) {
    const i = this.next(), a = i * 3, b = i * 2, d = i * 4, l = 1 / (Math.hypot(nx, ny, nz) || 1);
    this.position[a] = x; this.position[a + 1] = y; this.position[a + 2] = z;
    this.normal[a] = nx * l; this.normal[a + 1] = ny * l; this.normal[a + 2] = nz * l;
    this.color[a] = this.c[0]; this.color[a + 1] = this.c[1]; this.color[a + 2] = this.c[2];
    this.uv[b] = u; this.uv[b + 1] = w;
    this.aQ[d] = ox; this.aQ[d + 1] = oy; this.aQ[d + 2] = ph; this.aQ[d + 3] = sw;
    this.aD[d] = ao; this.aD[d + 1] = bias; this.aD[d + 2] = this.pal; this.aD[d + 3] = this.tr;
    return i;
  }
  sv(x, y, z, nx, ny, nz, ph, sw, ao, bias) { return this.v(x, y, z, nx, ny, nz, SOLID_UV[0], SOLID_UV[1], 0, 0, ph, sw, ao, bias); }
  card(x, y, z, nx, ny, nz, size, rot, tile, ph, sw, ao, bias, aspect = 1) {
    const b = this.n, cs = Math.cos(rot), sn = Math.sin(rot), h = size / 2, [u0, v0, u1, v1] = rect(tile), fl = ph > 0.5;
    for (let k = 0; k < 4; k++) {
      const cx = k === 1 || k === 2 ? 1 : -1, cy = k > 1 ? 1 : -1, X = cx * h * aspect, Y = cy * h;
      this.v(x, y, z, nx, ny, nz, (cx > 0) !== fl ? u1 : u0, cy > 0 ? v1 : v0, X * cs - Y * sn, X * sn + Y * cs, ph, sw, ao, bias);
    }
    this.quad(b, b + 1, b + 2, b + 3);
  }
  /** Fixed ribbon. rows: [x,y,z, sx,sy,sz, nx,ny,nz, t, sw, ao, bias]. */
  strip(rows, tile, ph = 0, u0 = 0, u1 = 1) {
    const b = this.n;
    rows.forEach((r, k) => {
      for (const s of [-1, 1]) {
        const [u, v] = tileUV(tile, s < 0 ? u0 : u1, r[9]);
        this.v(r[0] + r[3] * s, r[1] + r[4] * s, r[2] + r[5] * s, r[6], r[7], r[8], u, v, 0, 0, ph, r[10], r[11], r[12]);
      }
      if (k) { const a = b + (k - 1) * 2; this.quad(a, a + 1, a + 3, a + 2); }
    });
  }
}
const rects = {};
function rect(t) { return rects[t] || (rects[t] = [...tileUV(t, 0, 0), ...tileUV(t, 1, 1)]); }
export { TILE };
