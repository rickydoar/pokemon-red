import * as THREE from 'three';
import { rng } from '../../core.js';
import { L } from './tex.js';
import { QUALITY } from '../shared.js';
const LOW = QUALITY.low;

// Immediate-mode mesh builder. Every primitive is appended, transformed, into one growable buffer.

export const FX = { matte: 0, gloss: 1, glass: 2, glow: 3, cloth: 4, leaf: 5, lit: 6 };
// meters per texture repeat
const SCALE = [2, 1.6, 1.5, 3.2, 1.3, 2.6, 1.6, 1.1, 1.2, 0.3, 1.6, 1, 1.8, 3, 1.5, 0.6];

const cache = new Map();
export function rgb(c) {
  if (Array.isArray(c)) return c;
  let v = cache.get(c);
  if (!v) { const k = new THREE.Color(c); v = [k.r, k.g, k.b]; cache.set(c, v); }
  return v;
}
export const mix = (a, b, t) => { a = rgb(a); b = rgb(b); return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; };
export const mul = (a, k) => { a = rgb(a); return [a[0] * k, a[1] * k, a[2] * k]; };

const _m = new THREE.Matrix4(), _e = new THREE.Euler(0, 0, 0, 'YXZ'), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3();
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

export class Kit {
  constructor(seed = 1) {
    this.cap = 4096; this.n = 0; this.ni = 0;
    this.P = new Float32Array(this.cap * 3); this.N = new Float32Array(this.cap * 3); this.C = new Float32Array(this.cap * 3);
    this.T = new Float32Array(this.cap * 2); this.S = new Float32Array(this.cap * 4); this.I = new Uint32Array(this.cap * 6);
    this.M = new THREE.Matrix4(); this.NM = new THREE.Matrix3(); this.stack = [];
    this.R = rng(seed);
    this.c = [1, 1, 1]; this.layer = 0; this.fx = 0; this.sway = 0; this.phase = 0; this.k = 1; this.uo = 0; this.vo = 0; this.us = 1;
    this.shade = null; // optional (x,y,z,ny) => multiplier in world space
    this.swayFn = null;
  }
  grow() {
    this.cap *= 2;
    for (const [k, s] of [['P', 3], ['N', 3], ['C', 3], ['T', 2], ['S', 4]]) { const a = new Float32Array(this.cap * s); a.set(this[k]); this[k] = a; }
  }
  // ---- state ----
  mat(c, layer = 'plain', fx = 0) { this.c = rgb(c); this.layer = typeof layer === 'number' ? layer : L[layer]; this.fx = fx; this.us = 1 / SCALE[this.layer]; this.k = 1; this.uo = this.R() * 7; this.vo = this.R() * 7; return this; }
  col(c) { this.c = rgb(c); return this; }
  vary(c, a = 0.1, hue = 0.04) { c = rgb(c); const k = 1 + (this.R() - 0.5) * 2 * a, h = (this.R() - 0.5) * 2 * hue; return [c[0] * k * (1 + h), c[1] * k, c[2] * k * (1 - h)]; }
  rnd(a = 0, b = 1) { return a + (b - a) * this.R(); }
  pick(a) { return a[Math.floor(this.R() * a.length)]; }

  // ---- transforms ----
  push(x = 0, y = 0, z = 0, ry = 0, rx = 0, rz = 0, s = 1) {
    this.stack.push(this.M.clone());
    _e.set(rx, ry, rz, 'YXZ'); _q.setFromEuler(_e);
    if (Array.isArray(s)) _s.set(s[0], s[1], s[2]); else _s.set(s, s, s);
    this.M.multiply(_m.compose(_p.set(x, y, z), _q, _s)); this.NM.getNormalMatrix(this.M); return this;
  }
  pushM(m) { this.stack.push(this.M.clone()); this.M.multiply(m); this.NM.getNormalMatrix(this.M); return this; }
  basis(o, X, Y, Z) { return this.pushM(_m.makeBasis(X, Y, Z).setPosition(o)); }
  pop() { this.M = this.stack.pop(); this.NM.getNormalMatrix(this.M); return this; }
  at(x, y, z, ry, fn) { this.push(x, y, z, ry); fn(); this.pop(); }
  world(x, y, z) { return V(x, y, z).applyMatrix4(this.M); }

  // ---- raw ----
  v(x, y, z, nx, ny, nz, u = 0, w = 0, k = 1) {
    if (this.n >= this.cap) this.grow();
    const e = this.M.elements, m = this.NM.elements, i = this.n++, i3 = i * 3;
    const X = e[0] * x + e[4] * y + e[8] * z + e[12], Y = e[1] * x + e[5] * y + e[9] * z + e[13], Z = e[2] * x + e[6] * y + e[10] * z + e[14];
    let a = m[0] * nx + m[3] * ny + m[6] * nz, b = m[1] * nx + m[4] * ny + m[7] * nz, c = m[2] * nx + m[5] * ny + m[8] * nz;
    const l = 1 / (Math.sqrt(a * a + b * b + c * c) || 1); a *= l; b *= l; c *= l;
    this.P[i3] = X; this.P[i3 + 1] = Y; this.P[i3 + 2] = Z; this.N[i3] = a; this.N[i3 + 1] = b; this.N[i3 + 2] = c;
    k *= this.k; if (this.shade) k *= this.shade(X, Y, Z, b);
    this.C[i3] = this.c[0] * k; this.C[i3 + 1] = this.c[1] * k; this.C[i3 + 2] = this.c[2] * k;
    this.T[i * 2] = u * this.us + this.uo; this.T[i * 2 + 1] = w * this.us + this.vo;
    const i4 = i * 4; this.S[i4] = this.layer; this.S[i4 + 1] = this.swayFn ? this.swayFn(x, y, z) : this.sway; this.S[i4 + 2] = this.fx; this.S[i4 + 3] = this.phase;
    return i;
  }
  rawUV(i, u, v) { this.T[i * 2] = u; this.T[i * 2 + 1] = v; return i; }
  tri(a, b, c) {
    if (this.ni + 3 > this.I.length) { const n = new Uint32Array(this.I.length * 2); n.set(this.I); this.I = n; }
    this.I[this.ni++] = a; this.I[this.ni++] = b; this.I[this.ni++] = c;
  }
  // triangle whose winding follows the vertex normals
  otri(a, b, c) {
    const P = this.P, N = this.N, A = a * 3, B = b * 3, C = c * 3;
    const ux = P[B] - P[A], uy = P[B + 1] - P[A + 1], uz = P[B + 2] - P[A + 2], vx = P[C] - P[A], vy = P[C + 1] - P[A + 1], vz = P[C + 2] - P[A + 2];
    const d = (uy * vz - uz * vy) * (N[A] + N[B] + N[C]) + (uz * vx - ux * vz) * (N[A + 1] + N[B + 1] + N[C + 1]) + (ux * vy - uy * vx) * (N[A + 2] + N[B + 2] + N[C + 2]);
    if (d < 0) this.tri(a, c, b); else this.tri(a, b, c);
  }
  quad(a, b, c, d) { this.otri(a, b, c); this.otri(a, c, d); }

  /** Flat polygon-ish quad from 4 points with one normal. */
  face(pts, n, k = 1) {
    const ax = Math.abs(n[0]), ay = Math.abs(n[1]), az = Math.abs(n[2]);
    const ids = pts.map((p, i) => { const u = ax > ay && ax > az ? p[2] : p[0], w = ay > ax && ay > az ? p[2] : p[1]; return this.v(p[0], p[1], p[2], n[0], n[1], n[2], u, w, Array.isArray(k) ? k[i] : k); });
    for (let i = 1; i < ids.length - 1; i++) this.otri(ids[0], ids[i], ids[i + 1]);
    return ids;
  }

  /**
   * Beveled box centered at (x,y,z). Chamfers carry the neighbouring face normals so edges read round.
   * o: { b: bevel, skip: string of hidden faces e.g. 'xXyYzZ' (lower = negative), ao: bottom darkening, grain: 0|1|2 }
   */
  box(x, y, z, w, h, d, o = {}) {
    const H = [w / 2, h / 2, d / 2], mn = Math.min(w, h, d);
    let b = o.b ?? Math.min(0.035, mn * 0.22); b = Math.min(b, mn * 0.45); if (LOW && mn < 0.25) b = 0;
    const skip = o.skip || '', ao = o.ao ?? 0, C = [x, y, z];
    const g = o.grain ?? (w >= h && w >= d ? 0 : h >= d ? 1 : 2);
    const names = ['xX', 'yY', 'zZ'];
    const p = [0, 0, 0], n = [0, 0, 0];
    const id = new Array(24);
    for (let ax = 0; ax < 3; ax++) {
      const a1 = (ax + 1) % 3, a2 = (ax + 2) % 3;
      const ua = g === ax ? a1 : g, va = ua === a1 ? a2 : a1;
      for (let s = 0; s < 2; s++) {
        const sg = s ? 1 : -1;
        for (let c = 0; c < 4; c++) {
          p[ax] = sg * H[ax]; p[a1] = (c & 1 ? 1 : -1) * (H[a1] - b); p[a2] = (c & 2 ? 1 : -1) * (H[a2] - b);
          n[0] = n[1] = n[2] = 0; n[ax] = sg;
          const k = ao ? 1 - ao * (0.5 - p[1] / h) : 1;
          id[(ax * 2 + s) * 4 + c] = this.v(C[0] + p[0], C[1] + p[1], C[2] + p[2], n[0], n[1], n[2], p[ua], p[va], k);
        }
        if (!skip.includes(names[ax][s])) { const q = (ax * 2 + s) * 4; this.quad(id[q], id[q + 1], id[q + 3], id[q + 2]); }
      }
    }
    if (b <= 0) return this;
    // vertex on face (ax,s) at corner signs of the other axes
    const vid = (ax, sx, sy, sz) => { const S = [sx, sy, sz], a1 = (ax + 1) % 3, a2 = (ax + 2) % 3; return id[(ax * 2 + S[ax]) * 4 + S[a1] + S[a2] * 2]; };
    const hid = (ax, s) => skip.includes(names[ax][s]);
    for (let ax = 0; ax < 3; ax++) {
      const a1 = (ax + 1) % 3, a2 = (ax + 2) % 3; // edge runs along ax
      for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) {
        if (hid(a1, i) || hid(a2, j)) continue;
        const S0 = [0, 0, 0], S1 = [0, 0, 0]; S0[a1] = S1[a1] = i; S0[a2] = S1[a2] = j; S1[ax] = 1;
        this.quad(vid(a1, ...S0), vid(a1, ...S1), vid(a2, ...S1), vid(a2, ...S0));
      }
    }
    for (let i = 0; i < 8; i++) {
      const a = i & 1, c = (i >> 1) & 1, e = (i >> 2) & 1;
      if (hid(0, a) || hid(1, c) || hid(2, e)) continue;
      this.otri(vid(0, a, c, e), vid(1, a, c, e), vid(2, a, c, e));
    }
    return this;
  }
  /** Box with rotation. */
  rbox(x, y, z, w, h, d, rx = 0, ry = 0, rz = 0, o) { this.push(x, y, z, ry, rx, rz); this.box(0, 0, 0, w, h, d, o); this.pop(); return this; }

  /** Beam between two points; cross-section w (side) x h. */
  beam(a, b, w, h = w, o = {}) {
    const A = V(...a), B = V(...b), X = B.clone().sub(A), len = X.length(); X.normalize();
    const up = o.up ? V(...o.up) : Math.abs(X.y) > 0.95 ? V(0, 0, 1) : V(0, 1, 0);
    const Z = new THREE.Vector3().crossVectors(X, up).normalize(), Y = new THREE.Vector3().crossVectors(Z, X);
    this.basis(A.add(B).multiplyScalar(0.5), X, Y, Z); this.box(0, 0, 0, len + (o.ext || 0), h, w, { grain: 0, ...o }); this.pop(); return this;
  }
  /** Round rod between two points. */
  rod(a, b, r, r2 = r, seg = 8, o = {}) {
    const A = V(...a), B = V(...b), Y = B.clone().sub(A), len = Y.length(); Y.normalize();
    const t = Math.abs(Y.y) > 0.95 ? V(1, 0, 0) : V(0, 1, 0), X = new THREE.Vector3().crossVectors(t, Y).normalize(), Z = new THREE.Vector3().crossVectors(X, Y);
    this.basis(A, X, Y, Z); this.cyl(0, 0, 0, r, r2, len, seg, o); this.pop(); return this;
  }

  /**
   * Lathe around Y. prof: [[r,y,(k)]...] bottom to top. o.crease splits hard corners.
   */
  lathe(x, y, z, prof, seg = 12, o = {}) {
    const n = prof.length, a0 = o.a0 || 0, arc = o.arc || Math.PI * 2, crease = o.crease ?? 0.6;
    const sn = []; // segment normals
    for (let i = 0; i < n - 1; i++) { const dr = prof[i + 1][0] - prof[i][0], dy = prof[i + 1][1] - prof[i][1], l = Math.hypot(dr, dy) || 1; sn.push([dy / l, -dr / l]); }
    const circ = Math.max(...prof.map((p) => p[0])) * arc;
    const swap = o.swap ?? this.layer === L.wood;
    let len = 0;
    const ring = (i, nr) => {
      const [r, py, k = 1] = prof[i], out = [];
      for (let j = 0; j <= seg; j++) {
        const t = a0 + (j / seg) * arc, c = Math.cos(t), s = Math.sin(t), u = (j / seg) * circ;
        out.push(this.v(x + c * r, y + py, z + s * r, c * nr[0], nr[1], s * nr[0], swap ? len : u, swap ? u : len, k));
      }
      return out;
    };
    const avg = (i) => { const A = sn[i - 1], B = sn[i]; if (!A) return B; if (!B) return A; return [A[0] + B[0], A[1] + B[1]]; };
    const hard = (i) => i > 0 && i < n - 1 && sn[i - 1][0] * sn[i][0] + sn[i - 1][1] * sn[i][1] < crease;
    let prev = ring(0, sn[0]);
    for (let i = 1; i < n; i++) {
      len += Math.hypot(prof[i][0] - prof[i - 1][0], prof[i][1] - prof[i - 1][1]);
      const hd = hard(i), cur = ring(i, hd ? sn[i - 1] : avg(i));
      for (let j = 0; j < seg; j++) {
        if (prof[i - 1][0] < 1e-5) this.otri(prev[j], cur[j + 1], cur[j]);
        else if (prof[i][0] < 1e-5) this.otri(prev[j], prev[j + 1], cur[j]);
        else this.quad(prev[j], prev[j + 1], cur[j + 1], cur[j]);
      }
      prev = hd ? ring(i, sn[i]) : cur;
    }
    return this;
  }
  /** Cylinder standing on y. */
  cyl(x, y, z, r0, r1, h, seg = 10, o = {}) {
    const b = Math.min(o.b ?? 0.02, h * 0.3, r0 * 0.4 + 0.001), k0 = o.k0 ?? 1;
    const pr = [];
    if (o.bottom) pr.push([0, 0, k0]);
    pr.push([r0, 0, k0]);
    if (o.top === false) pr.push([r1, h]);
    else if (b > 0.004 && r1 > b) pr.push([r1 + (r0 - r1) * (b / h), h - b], [r1 - b, h], [0, h]);
    else pr.push([r1, h], [0, h]);
    return this.lathe(x, y, z, pr, seg, o);
  }
  ball(x, y, z, rx, ry = rx, rz = rx, seg = 8, rings = 6, o = {}) {
    const ao = o.ao ?? 0.25, base = this.n, wob = o.wob || 0, ph = this.R() * 10;
    for (let i = 0; i <= rings; i++) {
      const t = (i / rings) * Math.PI, cy = -Math.cos(t), sr = Math.sin(t);
      for (let j = 0; j <= seg; j++) {
        const a = (j / seg) * Math.PI * 2, cx = Math.cos(a) * sr, cz = Math.sin(a) * sr;
        const w = wob ? 1 + wob * Math.sin(cx * 3.1 + ph) * Math.sin(cz * 2.7 + cy * 2 + ph * 2) : 1;
        const k = 1 - ao * (0.5 - cy * 0.5) + (o.top || 0) * Math.max(0, cy);
        this.v(x + cx * rx * w, y + cy * ry * w, z + cz * rz * w, cx / rx, cy / ry, cz / rz, (j / seg) * rx * 6.28, (i / rings) * ry * 3.14, k);
      }
    }
    for (let i = 0; i < rings; i++) for (let j = 0; j < seg; j++) {
      const a = base + i * (seg + 1) + j, b = a + seg + 1;
      if (i > 0) this.otri(a, a + 1, b + 1); if (i < rings - 1) this.otri(a, b + 1, b);
    }
    return this;
  }

  /** Tube swept along points. r may be a function of t. */
  tube(pts, r, seg = 6, o = {}) {
    const P = pts.map((p) => (p.isVector3 ? p : V(...p))), n = P.length, base = this.n;
    const T = V(), Nn = V(), B = V(); let len = 0;
    for (let i = 0; i < n; i++) {
      T.subVectors(P[Math.min(n - 1, i + 1)], P[Math.max(0, i - 1)]).normalize();
      if (i === 0) { Nn.set(0, 1, 0); if (Math.abs(T.y) > 0.9) Nn.set(1, 0, 0); }
      else len += P[i].distanceTo(P[i - 1]);
      Nn.addScaledVector(T, -Nn.dot(T)).normalize(); B.crossVectors(T, Nn);
      const t = i / (n - 1), rr = typeof r === 'function' ? r(t) : r;
      for (let j = 0; j <= seg; j++) {
        const a = (j / seg) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
        const dx = Nn.x * c + B.x * s, dy = Nn.y * c + B.y * s, dz = Nn.z * c + B.z * s;
        this.v(P[i].x + dx * rr, P[i].y + dy * rr, P[i].z + dz * rr, dx, dy, dz, len, (j / seg) * rr * 6.28, o.k ? o.k(t) : 1);
      }
    }
    for (let i = 0; i < n - 1; i++) for (let j = 0; j < seg; j++) { const a = base + i * (seg + 1) + j; this.quad(a, a + 1, a + seg + 2, a + seg + 1); }
    if (o.cap) for (const [i, sg] of [[0, -1], [n - 1, 1]]) {
      T.subVectors(P[Math.min(n - 1, i + 1)], P[Math.max(0, i - 1)]).normalize().multiplyScalar(sg);
      const c = this.v(P[i].x, P[i].y, P[i].z, T.x, T.y, T.z);
      for (let j = 0; j < seg; j++) { const a = base + i * (seg + 1) + j; this.otri(c, a, a + 1); }
    }
    return this;
  }
  torus(x, y, z, R, r, seg = 16, rs = 6, arc = Math.PI * 2) { // in XY plane
    const pts = []; for (let i = 0; i <= seg; i++) { const a = (i / seg) * arc; pts.push([x + Math.cos(a) * R, y + Math.sin(a) * R, z]); }
    return this.tube(pts, r, rs);
  }

  /**
   * Extrude a 2D outline (XY) along Z from z0 to z1 with a bevel.
   */
  extrude(pts, z0, z1, o = {}) {
    let P = pts.map((p) => new THREE.Vector2(p[0], p[1]));
    if (THREE.ShapeUtils.isClockWise(P)) P.reverse();
    const n = P.length, b = Math.min(o.b ?? 0.02, (z1 - z0) * 0.4);
    const en = P.map((p, i) => { const q = P[(i + 1) % n], dx = q.x - p.x, dy = q.y - p.y, l = Math.hypot(dx, dy) || 1; return [dy / l, -dx / l]; });
    const vn = P.map((p, i) => { const a = en[(i + n - 1) % n], c = en[i]; let x = a[0] + c[0], y = a[1] + c[1]; const l = Math.hypot(x, y) || 1; return [x / l, y / l, Math.max(0.5, (x / l) * a[0] + (y / l) * a[1])]; });
    const inner = P.map((p, i) => new THREE.Vector2(p.x - (vn[i][0] * b) / vn[i][2], p.y - (vn[i][1] * b) / vn[i][2]));
    const tris = THREE.ShapeUtils.triangulateShape(inner, []);
    const sw = o.swap;
    const cap = (z, s, k) => { const ids = inner.map((p) => this.v(p.x, p.y, z, 0, 0, s, sw ? p.y : p.x, sw ? p.x : p.y, k)); for (const t of tris) this.otri(ids[t[0]], ids[t[1]], ids[t[2]]); return ids; };
    const front = cap(z1, 1, o.k ?? 1), back = o.back === false ? null : cap(z0, -1, o.k ?? 1);
    const ks = o.ks ?? 0.92, smoothA = o.smooth ?? 0.7;
    let len = 0;
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n, e = en[i], l = P[i].distanceTo(P[j]);
      const na = vn[i][0] * e[0] + vn[i][1] * e[1] > smoothA ? vn[i] : e, nb = vn[j][0] * e[0] + vn[j][1] * e[1] > smoothA ? vn[j] : e;
      const zf = z1 - b, zb = back ? z0 + b : z0;
      const a = this.v(P[i].x, P[i].y, zb, na[0], na[1], 0, len, zb, ks), c = this.v(P[j].x, P[j].y, zb, nb[0], nb[1], 0, len + l, zb, ks);
      const d = this.v(P[j].x, P[j].y, zf, nb[0], nb[1], 0, len + l, zf, ks), f = this.v(P[i].x, P[i].y, zf, na[0], na[1], 0, len, zf, ks);
      this.quad(a, c, d, f);
      if (b > 0) { this.quad(f, d, front[j], front[i]); if (back) this.quad(a, c, back[j], back[i]); }
      len += l;
    }
    return this;
  }

  /** Parametric grid. f(u,v) -> [x,y,z,k?]. Normals from finite differences; flip reverses. */
  grid(nu, nv, f, o = {}) {
    const pts = []; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) pts.push(f(i / nu, j / nv));
    const at = (i, j) => pts[Math.max(0, Math.min(nv, j)) * (nu + 1) + Math.max(0, Math.min(nu, i))];
    const sides = o.two ? [1, -1] : [o.flip ? -1 : 1];
    const su = o.su || 1, sv = o.sv || 1;
    for (const sg of sides) {
      const base = this.n;
      for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
        const p = at(i, j), a = at(i + 1, j), b = at(i - 1, j), c = at(i, j + 1), d = at(i, j - 1);
        const ux = a[0] - b[0], uy = a[1] - b[1], uz = a[2] - b[2], vx = c[0] - d[0], vy = c[1] - d[1], vz = c[2] - d[2];
        let nx = (uy * vz - uz * vy) * sg, ny = (uz * vx - ux * vz) * sg, nz = (ux * vy - uy * vx) * sg;
        if (o.n) [nx, ny, nz] = o.n(p, [nx, ny, nz]);
        if (nx * nx + ny * ny + nz * nz < 1e-14) ny = 1;
        if (o.col) this.c = rgb(o.col(i / nu, j / nv, i, j));
        this.v(p[0], p[1], p[2], nx, ny, nz, (i / nu) * su, (j / nv) * sv, (p[3] ?? 1) * (sg < 0 && o.two ? 0.9 : 1));
      }
      for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = base + j * (nu + 1) + i; this.quad(a, a + 1, a + nu + 2, a + nu + 1); }
    }
    return this;
  }

  /** Sweep a closed 2D profile [[s,t]] along a 3D path; s is sideways, t is up. */
  sweep(path, prof, o = {}) {
    const P = path.map((p) => (p.isVector3 ? p : V(...p))), n = P.length, m = prof.length;
    const frames = P.map((p, i) => { const T = V().subVectors(P[Math.min(n - 1, i + 1)], P[Math.max(0, i - 1)]).normalize(); const up = o.up ? V(...o.up) : V(0, 1, 0); const S = V().crossVectors(T, up).normalize(), U = V().crossVectors(S, T); return { T, S, U }; });
    let cx = 0, cy = 0; for (const q of prof) { cx += q[0] / m; cy += q[1] / m; }
    const en = prof.map((q, i) => { const r = prof[(i + 1) % m]; let nx = r[1] - q[1], ny = -(r[0] - q[0]); const l = Math.hypot(nx, ny) || 1; nx /= l; ny /= l; if (nx * ((q[0] + r[0]) / 2 - cx) + ny * ((q[1] + r[1]) / 2 - cy) < 0) { nx = -nx; ny = -ny; } return [nx, ny]; });
    const pos = (i, q) => { const f = frames[i], p = P[i]; return [p.x + f.S.x * q[0] + f.U.x * q[1], p.y + f.S.y * q[0] + f.U.y * q[1], p.z + f.S.z * q[0] + f.U.z * q[1]]; };
    const nor = (i, e) => { const f = frames[i]; return [f.S.x * e[0] + f.U.x * e[1], f.S.y * e[0] + f.U.y * e[1], f.S.z * e[0] + f.U.z * e[1]]; };
    const lens = [0]; for (let i = 1; i < n; i++) lens.push(lens[i - 1] + P[i].distanceTo(P[i - 1]));
    let acc = 0;
    const sm = (i, j) => { const a = en[i], b = en[(j + m) % m]; return a[0] * b[0] + a[1] * b[1] > (o.smooth ?? 0.5) ? [a[0] + b[0], a[1] + b[1]] : a; };
    for (let e = 0; e < m; e++) {
      const q0 = prof[e], q1 = prof[(e + 1) % m], w = Math.hypot(q1[0] - q0[0], q1[1] - q0[1]), n0 = sm(e, e - 1), n1 = sm(e, e + 1);
      let pa, pb;
      for (let i = 0; i < n; i++) {
        const a = this.v(...pos(i, q0), ...nor(i, n0), lens[i], acc, q0[2] ?? 1), b = this.v(...pos(i, q1), ...nor(i, n1), lens[i], acc + w, q1[2] ?? 1);
        if (i) this.quad(pa, pb, b, a); pa = a; pb = b;
      }
      acc += w;
    }
    if (o.cap !== false) for (const [i, s] of [[0, -1], [n - 1, 1]]) { const T = frames[i].T; const ids = prof.map((q) => this.v(...pos(i, q), T.x * s, T.y * s, T.z * s, q[0], q[1], 0.9)); for (let k = 1; k < m - 1; k++) this.otri(ids[0], ids[k], ids[k + 1]); }
    return this;
  }

  /** Grid with crisp per-cell colors. */
  cells(nu, nv, f, colFn, o = {}) {
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
      this.c = rgb(colFn(i, j));
      this.grid(1, 1, (u, v) => f((i + u) / nu, (j + v) / nv), o);
    }
    return this;
  }

  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.P.slice(0, this.n * 3), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(this.N.slice(0, this.n * 3), 3));
    g.setAttribute('color', new THREE.BufferAttribute(this.C.slice(0, this.n * 3), 3));
    g.setAttribute('uv', new THREE.BufferAttribute(this.T.slice(0, this.n * 2), 2));
    g.setAttribute('aS', new THREE.BufferAttribute(this.S.slice(0, this.n * 4), 4));
    g.setIndex(new THREE.BufferAttribute(this.n < 65536 ? Uint16Array.from(this.I.subarray(0, this.ni)) : this.I.slice(0, this.ni), 1));
    g.computeBoundingSphere(); g.computeBoundingBox();
    return g;
  }
}

// ---- outline helpers ----
export function chamferRect(w, h, b = 0.03) { const x = w / 2, y = h / 2; return [[-x + b, -y], [x - b, -y], [x, -y + b], [x, y - b], [x - b, y], [-x + b, y], [-x, y - b], [-x, -y + b]]; }
export function roundRect(w, h, r, seg = 3) {
  const out = [], x = w / 2 - r, y = h / 2 - r;
  [[x, -y, -Math.PI / 2], [x, y, 0], [-x, y, Math.PI / 2], [-x, -y, Math.PI]].forEach(([cx, cy, a]) => { for (let i = 0; i <= seg; i++) { const t = a + (i / seg) * Math.PI / 2; out.push([cx + Math.cos(t) * r, cy + Math.sin(t) * r]); } });
  return out;
}
/** Arch outline with its base at y=0: straight sides then a semicircle (rise defaults to w/2). */
export function archPts(w, h, rise = w / 2, seg = 10) {
  const out = [[-w / 2, 0], [w / 2, 0]];
  for (let i = 0; i <= seg; i++) { const a = (i / seg) * Math.PI; out.push([Math.cos(a) * w / 2, h - rise + Math.sin(a) * rise]); }
  return out;
}
export function circlePts(r, seg = 16) { return Array.from({ length: seg }, (_, i) => [Math.cos((i / seg) * 6.2832) * r, Math.sin((i / seg) * 6.2832) * r]); }
export function sag(a, b, drop, n = 10) { const out = []; for (let i = 0; i <= n; i++) { const t = i / n; out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - drop * 4 * t * (1 - t), a[2] + (b[2] - a[2]) * t]); } return out; }
export function curve(pts, n = 10) { return new THREE.CatmullRomCurve3(pts.map((p) => V(...p))).getPoints(n).map((p) => [p.x, p.y, p.z]); }
