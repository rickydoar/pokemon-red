import * as THREE from 'three';

export const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const ss = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
export const gauss = (x, w) => Math.exp(-(x * x) / (w * w));
export const TAU = Math.PI * 2;
export const spow = (v, e) => Math.sign(v) * Math.pow(Math.abs(v), e);

// tiny vec helpers on arrays
export const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
export const mad = (a, b, s) => [a[0] + b[0] * s, a[1] + b[1] * s, a[2] + b[2] * s];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const len = (a) => Math.sqrt(a[0] * a[0] + a[1] * a[1] + a[2] * a[2]);
export const norm = (a) => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
export const mix3 = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
export const bez = (a, b, c, d, t) => { const u = 1 - t, w0 = u * u * u, w1 = 3 * u * u * t, w2 = 3 * u * t * t, w3 = t * t * t; return [a[0] * w0 + b[0] * w1 + c[0] * w2 + d[0] * w3, a[1] * w0 + b[1] * w1 + c[1] * w2 + d[1] * w3, a[2] * w0 + b[2] * w1 + c[2] * w2 + d[2] * w3]; };

export function rng(seed) { let s = seed >>> 0; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

const ccache = new Map();
export function col(c) {
  if (Array.isArray(c)) return c;
  let v = ccache.get(c);
  if (!v) { const k = new THREE.Color(c); v = [k.r, k.g, k.b]; ccache.set(c, v); }
  return v;
}
export const tint = (c, s) => { const a = col(c); return Array.isArray(s) ? [a[0] * s[0], a[1] * s[1], a[2] * s[2]] : [a[0] * s, a[1] * s, a[2] * s]; };
export const mixc = (a, b, t) => mix3(col(a), col(b), t);
export function hsl(c, dh = 0, ds = 0, dl = 0) { const k = new THREE.Color(c); const o = {}; k.getHSL(o, THREE.SRGBColorSpace); k.setHSL(o.h + dh, clamp(o.s + ds), clamp(o.l + dl), THREE.SRGBColorSpace); return k.getHex(); }

// Smooth 1D profile through keys [[x, a, b, ...], ...] using monotone-ish Catmull-Rom (non-uniform Hermite).
export function prof(keys) {
  const n = keys.length, m = keys[0].length - 1;
  const tan = keys.map((k, i) => {
    const a = keys[Math.max(0, i - 1)], b = keys[Math.min(n - 1, i + 1)], out = [];
    for (let j = 1; j <= m; j++) {
      if (i === 0 || i === n - 1) { out.push((b[j] - a[j]) / (b[0] - a[0])); continue; }
      const d0 = (k[j] - a[j]) / (k[0] - a[0]), d1 = (b[j] - k[j]) / (b[0] - k[0]);
      out.push(d0 * d1 <= 0 ? 0 : (2 * d0 * d1) / (d0 + d1));
    }
    return out;
  });
  const o = new Array(m).fill(0);
  return (x, out = o) => {
    let i = 0;
    if (x <= keys[0][0]) { for (let j = 0; j < m; j++) out[j] = keys[0][j + 1]; return out; }
    if (x >= keys[n - 1][0]) { for (let j = 0; j < m; j++) out[j] = keys[n - 1][j + 1]; return out; }
    while (x > keys[i + 1][0]) i++;
    const A = keys[i], Bk = keys[i + 1], h = Bk[0] - A[0], t = (x - A[0]) / h, t2 = t * t, t3 = t2 * t;
    const h00 = 2 * t3 - 3 * t2 + 1, h10 = t3 - 2 * t2 + t, h01 = -2 * t3 + 3 * t2, h11 = t3 - t2;
    for (let j = 0; j < m; j++) out[j] = h00 * A[j + 1] + h10 * h * tan[i][j] + h01 * Bk[j + 1] + h11 * h * tan[i + 1][j];
    return out;
  };
}
export const prof1 = (keys) => { const f = prof(keys); return (x) => f(x)[0]; };

// Catmull-Rom through 3D points, t in 0..1
export function spline(pts) {
  const c = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)), false, 'centripetal');
  const v = new THREE.Vector3();
  return (t) => { c.getPointAt(clamp(t), v); return [v.x, v.y, v.z]; };
}

// Surface kinds understood by the material.
export const K = { cloth: 0, skin: 1, face: 2, hair: 3, gloss: 4, denim: 5, cap: 6, pack: 7, shoe: 8, knit: 9, metal: 10, straw: 11, flat: 12, decal: 13, leather: 14, stripe: 16, torso: 17, sole: 18, limb: 19, glow: 20, garb: 21, net: 22 };

/**
 * Accumulates skinned parts into one geometry.
 * Each part is a parametric grid. Vertex record filled by callbacks:
 *  p [x,y,z], c color, c2 secondary, u, v, ao, w [[bone, weight],...] or bone index, k kind, o outline scale
 */
export class Builder {
  constructor(q = 1) {
    this.q = q;
    this.cap = 16384; this.n = 0; this.nx = 0;
    for (const [k, m] of ATTR) this[k] = k === 'I' ? new Uint16Array(this.cap * m) : new Float32Array(this.cap * m);
    this.X = new Uint32Array(this.cap * 6);
  }
  seg(n, min = 4) { return Math.max(min, Math.round(n * this.q)); }

  /**
   * nu x nv grid. fn(u, v, o) writes o.p and may override o.c, o.c2, o.u, o.v, o.ao, o.w, o.n (custom normal) , o.nb (blend to custom)
   * opts: c, c2, k, w, wrap (closed in u), flip, out (point inside for auto orientation) , mirror (also emit mirrored copy with bone remap), ao, line
   */
  grid(nu, nv, fn, opts = {}) {
    const wrap = !!opts.wrap;
    const cu = nu + 1, cv = nv + 1, cnt = cu * cv;
    const P = new Float32Array(cnt * 3), C = new Float32Array(cnt * 3), C2 = new Float32Array(cnt * 3), S = new Float32Array(cnt * 4), E = new Float32Array(cnt * 4);
    const CN = new Float32Array(cnt * 4);
    const W = new Array(cnt);
    const c0 = col(opts.c ?? 0xffffff), c20 = col(opts.c2 ?? opts.c ?? 0xffffff);
    const o = {};
    for (let j = 0; j < cv; j++) for (let i = 0; i < cu; i++) {
      const u = i / nu, v = j / nv, id = j * cu + i;
      o.p = null; o.c = c0; o.c2 = c20; o.u = u; o.v = v; o.ao = opts.ao ?? 1; o.w = opts.w ?? 0; o.n = null; o.nb = 0; o.k = opts.k ?? 0; o.line = opts.line ?? 1; o.e = opts.e ?? 0; o.f = opts.f ?? 0; o.g = opts.g ?? 0;
      fn(u, v, o, i, j);
      const i3 = id * 3, cc = col(o.c), cd = col(o.c2);
      P[i3] = o.p[0]; P[i3 + 1] = o.p[1]; P[i3 + 2] = o.p[2]; C[i3] = cc[0]; C[i3 + 1] = cc[1]; C[i3 + 2] = cc[2]; C2[i3] = cd[0]; C2[i3 + 1] = cd[1]; C2[i3 + 2] = cd[2];
      S[id * 4] = o.u; S[id * 4 + 1] = o.v; S[id * 4 + 2] = o.k; S[id * 4 + 3] = o.ao;
      E[id * 4] = o.line; E[id * 4 + 1] = o.e; E[id * 4 + 2] = o.f; E[id * 4 + 3] = o.g;
      if (o.n) { CN[id * 4] = o.n[0]; CN[id * 4 + 1] = o.n[1]; CN[id * 4 + 2] = o.n[2]; CN[id * 4 + 3] = o.nb; }
      W[id] = o.w;
    }
    const idx = new Uint32Array(nu * nv * 6); let ii = 0;
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
      const a = j * cu + i, b = a + 1, c = a + cu, d = c + 1;
      idx[ii++] = a; idx[ii++] = b; idx[ii++] = c; idx[ii++] = b; idx[ii++] = d; idx[ii++] = c;
    }
    // auto orient: normals should point away from opts.in (a point or fn(p)->point)
    let flip = !!opts.flip;
    if (opts.in) {
      let acc = 0;
      const stp = 3 * Math.max(1, Math.floor(idx.length / 600));
      for (let t = 0; t < idx.length; t += stp) {
        const A = g3(P, idx[t]), Bq = g3(P, idx[t + 1]), Cq = g3(P, idx[t + 2]);
        const n = cross(sub(Bq, A), sub(Cq, A));
        const ctr = typeof opts.in === 'function' ? opts.in(A, Math.floor(idx[t] / cu) / nv, (idx[t] % cu) / nu) : opts.in;
        acc += dot(n, sub(A, ctr));
      }
      if (acc < 0) flip = !flip;
    }
    if (flip) for (let t = 0; t < idx.length; t += 3) { const x = idx[t + 1]; idx[t + 1] = idx[t + 2]; idx[t + 2] = x; }
    const N = new Float32Array(cnt * 3);
    const acc = (q, x, y, z) => { N[q] += x; N[q + 1] += y; N[q + 2] += z; };
    for (let t = 0; t < idx.length; t += 3) {
      const a = idx[t] * 3, b = idx[t + 1] * 3, c = idx[t + 2] * 3;
      const ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2];
      const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      acc(a, nx, ny, nz); acc(b, nx, ny, nz); acc(c, nx, ny, nz);
    }
    const weld = (ids) => { let x = 0, y = 0, z = 0; for (const q of ids) { x += N[q * 3]; y += N[q * 3 + 1]; z += N[q * 3 + 2]; } for (const q of ids) { N[q * 3] = x; N[q * 3 + 1] = y; N[q * 3 + 2] = z; } };
    if (wrap) for (let j = 0; j < cv; j++) weld([j * cu, j * cu + nu]);
    if (opts.wrapV) for (let i = 0; i < cu; i++) weld([i, nv * cu + i]);
    for (const j of [0, nv]) {
      const a = g3(P, j * cu), b = g3(P, j * cu + (nu >> 1)), c = g3(P, j * cu + (nu >> 2));
      if (len(sub(a, b)) < 1e-5 && len(sub(a, c)) < 1e-5) weld(Array.from({ length: cu }, (_, i) => j * cu + i));
    }
    for (let id = 0; id < cnt; id++) {
      let x = N[id * 3], y = N[id * 3 + 1], z = N[id * 3 + 2], l = Math.sqrt(x * x + y * y + z * z) || 1;
      x /= l; y /= l; z /= l;
      const nb = CN[id * 4 + 3];
      if (nb > 0) {
        const cx = CN[id * 4], cy = CN[id * 4 + 1], cz = CN[id * 4 + 2], cl = Math.sqrt(cx * cx + cy * cy + cz * cz) || 1;
        x += (cx / cl - x) * nb; y += (cy / cl - y) * nb; z += (cz / cl - z) * nb;
        l = Math.sqrt(x * x + y * y + z * z) || 1; x /= l; y /= l; z /= l;
      }
      N[id * 3] = x; N[id * 3 + 1] = y; N[id * 3 + 2] = z;
    }
    this.emit(P, N, C, C2, S, E, W, idx, false);
    if (opts.mirror) this.emit(P, N, C, C2, S, E, W, idx, opts.mirror);
  }

  reserve(n) {
    if (this.n + n <= this.cap) return;
    let cap = this.cap * 2; while (cap < this.n + n) cap *= 2;
    for (const [k, m] of ATTR) { const o = this[k], x = new o.constructor(cap * m); x.set(o); this[k] = x; }
    this.cap = cap;
  }

  emit(P, N, C, C2, S, E, W, idx, mir) {
    const cnt = P.length / 3, base = this.n;
    this.reserve(cnt);
    const { P: oP, N: oN, I, W: oW } = this;
    oP.set(P, base * 3); oN.set(N, base * 3); this.C.set(C, base * 3); this.C2.set(C2, base * 3); this.S.set(S, base * 4); this.E.set(E, base * 4);
    if (mir) for (let i = 0; i < cnt; i++) { oP[(base + i) * 3] = -P[i * 3]; oN[(base + i) * 3] = -N[i * 3]; }
    const mb = MB, mw = MW;
    for (let i = 0; i < cnt; i++) {
      const w = W[i], o = (base + i) * 4;
      I[o + 1] = I[o + 2] = I[o + 3] = 0; oW[o + 1] = oW[o + 2] = oW[o + 3] = 0;
      if (typeof w === 'number') { I[o] = mir && mir[w] !== undefined ? mir[w] : w; oW[o] = 1; continue; }
      // merge duplicates, keep the four strongest
      let m = 0;
      for (let k = 0; k < w.length; k++) {
        const b = w[k][0], x = w[k][1];
        if (!(x > 1e-4)) continue;
        let f = 0; while (f < m && mb[f] !== b) f++;
        if (f < m) mw[f] += x; else if (m < 12) { mb[m] = b; mw[m++] = x; }
      }
      for (let k = 1; k < m; k++) { const b = mb[k], x = mw[k]; let j = k - 1; while (j >= 0 && mw[j] < x) { mb[j + 1] = mb[j]; mw[j + 1] = mw[j]; j--; } mb[j + 1] = b; mw[j + 1] = x; }
      if (m > 4) m = 4;
      let tot = 0; for (let k = 0; k < m; k++) tot += mw[k];
      if (!m) { I[o] = 0; oW[o] = 1; }
      for (let k = 0; k < m; k++) { I[o + k] = mir && mir[mb[k]] !== undefined ? mir[mb[k]] : mb[k]; oW[o + k] = mw[k] / tot; }
    }
    const X = this.X;
    if (this.nx + idx.length > X.length) { const x = new Uint32Array(Math.max(X.length * 2, this.nx + idx.length)); x.set(X); this.X = x; }
    const Y = this.X; let n = this.nx;
    for (let t = 0; t < idx.length; t += 3) {
      Y[n++] = base + idx[t];
      if (mir) { Y[n++] = base + idx[t + 2]; Y[n++] = base + idx[t + 1]; } else { Y[n++] = base + idx[t + 1]; Y[n++] = base + idx[t + 2]; }
    }
    this.nx = n; this.n += cnt;
  }

  /**
   * Sweep a cross-section along a path.
   * path(t)->[x,y,z]; sec(t)->[halfWidth, halfThick] ; up: reference vector or fn(t,p) for the thickness axis.
   * shape(a, t)->[x,y] unit section (x across, y along up).
   */
  sweep(path, sec, opts = {}) {
    const nu = opts.nu ?? 10, nv = opts.nv ?? 12;
    const cs = [], T = [], U = [], V = [];
    for (let j = 0; j <= nv; j++) cs.push(path(j / nv));
    for (let j = 0; j <= nv; j++) T.push(norm(sub(cs[Math.min(nv, j + 1)], cs[Math.max(0, j - 1)])));
    let prev = null;
    for (let j = 0; j <= nv; j++) {
      let up = typeof opts.up === 'function' ? opts.up(j / nv, cs[j]) : (prev || opts.up || [0, 0, 1]);
      let x = cross(up, T[j]);
      if (len(x) < 1e-4) x = cross([1, 0.3, 0.1], T[j]);
      x = norm(x);
      let y = cross(T[j], x);
      prev = y;
      if (opts.twist) { const a = opts.twist(j / nv), c = Math.cos(a), s = Math.sin(a); const nx = add(mul(x, c), mul(y, s)); y = add(mul(y, c), mul(x, -s)); x = nx; }
      U.push(x); V.push(y);
    }
    const shape = opts.shape || ((a) => [Math.cos(a), Math.sin(a)]);
    this.grid(nu, nv, (u, v, o, i, j) => {
      const a = u * TAU, r = sec(v), s = shape(a, v);
      o.p = mad(mad(cs[j], U[j], s[0] * r[0]), V[j], s[1] * r[1]);
      if (opts.fn) opts.fn(u, v, o, s, a);
    }, { wrap: true, ...opts, in: (p, v) => cs[Math.round(v * nv)] });
  }

  // Superellipsoid blob. e1 vertical exponent, e2 horizontal (1 = sphere, smaller = boxier)
  blob(c, r, opts = {}) {
    const e1 = opts.e1 ?? 1, e2 = opts.e2 ?? e1, R = opts.rot;
    this.grid(opts.nu ?? 16, opts.nv ?? 10, (u, v, o) => {
      const th = (v - 0.5) * Math.PI, ph = u * TAU + (opts.ph ?? 0);
      const ct = spow(Math.cos(th), e1);
      let l = [ct * spow(Math.sin(ph), e2) * r[0], spow(Math.sin(th), e1) * r[1], ct * spow(Math.cos(ph), e2) * r[2]];
      if (opts.warp) l = opts.warp(l, u, v);
      o.p = add(c, R ? R(l) : l);
      if (opts.fn) opts.fn(u, v, o, l);
    }, { wrap: true, in: c, ...opts });
  }

  warp(fn) {
    const P = this.P, p = [0, 0, 0];
    for (let i = 0; i < this.n; i++) {
      p[0] = P[i * 3]; p[1] = P[i * 3 + 1]; p[2] = P[i * 3 + 2];
      const r = fn(p, i);
      P[i * 3] = r[0]; P[i * 3 + 1] = r[1]; P[i * 3 + 2] = r[2];
    }
  }
  build() {
    const g = new THREE.BufferGeometry(), n = this.n;
    for (const [k, m, name] of ATTR) g.setAttribute(name, new THREE.BufferAttribute(this[k].slice(0, n * m), m));
    g.setIndex(new THREE.BufferAttribute(n > 65535 ? this.X.slice(0, this.nx) : Uint16Array.from(this.X.subarray(0, this.nx)), 1));
    g.computeBoundingBox(); g.computeBoundingSphere();
    return g;
  }
}
const ATTR = [['P', 3, 'position'], ['N', 3, 'normal'], ['C', 3, 'color'], ['C2', 3, 'aCol2'], ['S', 4, 'aSurf'], ['E', 4, 'aExt'], ['I', 4, 'skinIndex'], ['W', 4, 'skinWeight']];
const MB = new Int32Array(12), MW = new Float64Array(12);
const g3 = (A, i) => [A[i * 3], A[i * 3 + 1], A[i * 3 + 2]];

export function rotX(a) { const c = Math.cos(a), s = Math.sin(a); return (p) => [p[0], p[1] * c - p[2] * s, p[1] * s + p[2] * c]; }
export function rotY(a) { const c = Math.cos(a), s = Math.sin(a); return (p) => [p[0] * c + p[2] * s, p[1], -p[0] * s + p[2] * c]; }

// Rounded-rectangle unit section
export const rrect = (e = 0.5) => (a) => [spow(Math.cos(a), e), spow(Math.sin(a), e)];
export function rotZ(a) { const c = Math.cos(a), s = Math.sin(a); return (p) => [p[0] * c - p[1] * s, p[0] * s + p[1] * c, p[2]]; }
