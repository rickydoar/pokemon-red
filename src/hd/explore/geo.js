import * as THREE from 'three';
import { clamp } from '../../core.js';
import { LeafGeo, SolidGeo } from '../nature/geo.js';
import { tileUV, TILE } from '../nature/atlas.js';
import { tileUV2 } from '../nature/atlas2.js';

// Geometry builders for hiding spots. Every model is authored around the origin, front toward +Z,
// and comes out as flat arrays that the batcher copies into shared buffers.

export const TAU = Math.PI * 2;
export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const UP = V(0, 1, 0);
export const dirA = (a, y = 0) => V(Math.cos(a), y, Math.sin(a));
const _c = new THREE.Color();
export const lin = (h) => { _c.set(h); return [_c.r, _c.g, _c.b]; };
export const mixc = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
export const scl = (a, k) => [a[0] * k, a[1] * k, a[2] * k];

// Surface styles of the solid shader.
export const ST = { plain: 0, bark: 1, rock: 2, plank: 3, rings: 4, gem: 5, moss: 6, spots: 7, ribs: 8, soil: 9, metal: 10, cloth: 11, gills: 12, gloss: 13 };

// Attributes of each stream. aX = (slot, part): part 1 follows the spot's moving piece, +2 casts no shadow.
// aS = (style, occlusion, moss, glow).
export const SOLID = [['position', 3], ['normal', 3], ['color', 3], ['uv', 2], ['aS', 4], ['aX', 2]];
export const LEAF = [['position', 3], ['normal', 3], ['uv', 2], ['aQ', 4], ['aD', 4], ['aC', 4], ['aX', 2]];
export const FX = [['position', 3], ['color', 4], ['uv', 2], ['aF', 4], ['aX', 2]];

class Stream {
  constructor(layout) { this.layout = layout; this.a = {}; for (const [k] of layout) this.a[k] = []; this.idx = []; this.n = 0; this.part = 0; this.cast = 1; this.m = null; this.nm = null; }
  /** Applies a matrix to everything emitted until end(). */
  push(x = 0, y = 0, z = 0, { rx = 0, ry = 0, rz = 0, s = 1, sx = s, sy = s, sz = s } = {}) {
    const m = new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), V(sx, sy, sz));
    (this.stack ||= []).push(this.m);
    this.m = this.m ? this.m.clone().multiply(m) : m; this.nm = new THREE.Matrix3().getNormalMatrix(this.m);
    return this;
  }
  pushM(m) { (this.stack ||= []).push(this.m); this.m = this.m ? this.m.clone().multiply(m) : m; this.nm = new THREE.Matrix3().getNormalMatrix(this.m); return this; }
  pop() { this.m = this.stack.pop(); this.nm = this.m ? new THREE.Matrix3().getNormalMatrix(this.m) : null; return this; }
  tag() { this.a.aX.push(0, this.part + (this.cast ? 0 : 2)); }
  pos(x, y, z) { if (this.m) { _v.set(x, y, z).applyMatrix4(this.m); this.a.position.push(_v.x, _v.y, _v.z); } else this.a.position.push(x, y, z); }
  nrm(x, y, z) { _v.set(x, y, z); if (this.nm) _v.applyMatrix3(this.nm); _v.normalize(); this.a.normal.push(_v.x, _v.y, _v.z); }
  quad(a, b, c, d) { this.idx.push(a, b, c, a, c, d); }
  done() {
    if (!this.n) return null;
    const o = { n: this.n, idx: Uint32Array.from(this.idx) };
    for (const [k] of this.layout) o[k] = Float32Array.from(this.a[k]);
    return o;
  }
}
const _v = new THREE.Vector3();

export class Solid extends Stream {
  constructor() { super(SOLID); this.st = 0; this.moss = 0; this.glow = 0; this.ao = 1; this.c = [1, 1, 1]; }
  /** Sets the material of what follows. */
  mat(c, st = ST.plain, { moss = 0, glow = 0, ao = 1 } = {}) { this.c = typeof c === 'number' ? lin(c) : c; this.st = st; this.moss = moss; this.glow = glow; this.ao = ao; return this; }
  v(x, y, z, nx, ny, nz, u = 0, w = 0, c = this.c, ao = this.ao, glow = this.glow) {
    this.pos(x, y, z); this.nrm(nx, ny, nz);
    const A = this.a; A.color.push(c[0], c[1], c[2]); A.uv.push(u, w); A.aS.push(this.st, ao, this.moss, glow); this.tag();
    return this.n++;
  }
  /** Parametric surface. f(u, v, o) fills o.p and optionally o.n, o.c, o.ao, o.g, o.uv. */
  grid(nu, nv, f, { wrap = false, flat = false, flip = false, us = 1, vs = 1 } = {}) {
    const W = nu + 1, P = [];
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const o = { p: V(), n: null, c: this.c, ao: this.ao, g: this.glow, uv: null };
      f(i / nu, j / nv, o, i, j); o.uv ||= [(i / nu) * us, (j / nv) * vs]; P.push(o);
    }
    const at = (i, j) => P[clamp(j, 0, nv) * W + (wrap ? ((i % nu) + nu) % nu : clamp(i, 0, nu))].p;
    const du = V(), dv = V();
    if (flat) {
      const tri = (a, b, c) => {
        du.subVectors(b.p, a.p); dv.subVectors(c.p, a.p); const n = du.clone().cross(dv);
        if (n.lengthSq() < 1e-12) return; n.normalize();
        const k = this.n; for (const o of [a, b, c]) this.v(o.p.x, o.p.y, o.p.z, n.x, n.y, n.z, o.uv[0], o.uv[1], o.c, o.ao, o.g);
        this.idx.push(k, k + 1, k + 2);
      };
      for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
        const a = P[j * W + i], b = P[j * W + i + 1], c = P[(j + 1) * W + i + 1], d = P[(j + 1) * W + i];
        if (flip) { tri(a, c, b); tri(a, d, c); } else { tri(a, b, c); tri(a, c, d); }
      }
      return this;
    }
    const base = this.n;
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const o = P[j * W + i]; let n = o.n;
      if (!n) {
        du.subVectors(at(i + 1, j), at(i - 1, j));
        if (du.lengthSq() < 1e-10) { const jj = j === 0 ? 1 : j - 1; du.subVectors(at(i + 1, jj), at(i - 1, jj)); }
        dv.subVectors(at(i, j + 1), at(i, j - 1));
        n = du.clone().cross(dv); if (flip) n.negate();
        if (n.lengthSq() < 1e-14) n.set(0, 1, 0);
      }
      this.v(o.p.x, o.p.y, o.p.z, n.x, n.y, n.z, o.uv[0], o.uv[1], o.c, o.ao, o.g);
    }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
      const a = base + j * W + i, b = a + 1, d = a + W, c = d + 1;
      if (flip) this.quad(a, d, c, b); else this.quad(a, b, c, d);
    }
    return this;
  }
  /** Revolved profile [[r, y, color?, ao?, glow?], ...] listed from bottom to top on the outside. */
  lathe(prof, seg = 12, { mod, a0 = 0, a1 = TAU, flat = false, sz = 1, vs = 1, us } = {}) {
    const wrap = a1 - a0 > TAU - 1e-4; let L = [0];
    for (let i = 1; i < prof.length; i++) L.push(L[i - 1] + Math.hypot(prof[i][0] - prof[i - 1][0], prof[i][1] - prof[i - 1][1]));
    const rmax = Math.max(...prof.map((p) => p[0]));
    return this.grid(seg, prof.length - 1, (u, v, o, i, j) => {
      const [r, y, c, ao, g] = prof[j], a = a0 + (a1 - a0) * u;
      let rr = r, yy = y;
      if (mod) { const m = mod(a, r, y, j, v); rr = m[0]; yy = m[1]; }
      o.p.set(Math.cos(a) * rr, yy, -Math.sin(a) * rr * sz);
      if (c) o.c = c; if (ao !== undefined) o.ao = ao; if (g !== undefined) o.g = g;
      o.uv = [u * (us ?? rmax * TAU), L[j] * vs];
    }, { wrap, flat });
  }
  /** Tube along points with radius r(t) or a number. */
  tube(pts, r, { seg = 7, n = 6, cap = true, mod, col, ao, sq = 1, us = 1 } = {}) {
    const cur = new THREE.CatmullRomCurve3(pts, false, 'centripetal'), L = cur.getLength();
    const fr = cur.computeFrenetFrames(n, false), R = typeof r === 'function' ? r : () => r;
    const C = []; for (let j = 0; j <= n; j++) C.push(cur.getPointAt(j / n));
    const rows = cap ? n + 1 : n;
    return this.grid(seg, rows, (u, v, o, i, j) => {
      const k = Math.min(j, n), t = k / n, a = (i % seg) / seg * TAU, rr = j > n ? 0 : R(t) * (mod ? mod(a, t) : 1);
      const N = fr.normals[k], B = fr.binormals[k], ca = Math.cos(a), sa = Math.sin(a);
      o.p.copy(C[k]).addScaledVector(N, ca * rr).addScaledVector(B, sa * rr * sq);
      if (j > n) o.p.addScaledVector(fr.tangents[k], R(1) * 0.5);
      if (col) o.c = col(t, a); if (ao) o.ao = ao(t);
      o.uv = [u * us, t * L];
    }, { wrap: true });
  }
  ball(x, y, z, rx, ry = rx, rz = rx, seg = 8, rings = 6, o = {}) {
    return this.grid(seg, rings, (u, v, q) => {
      const a = u * TAU, b = (v - 0.5) * Math.PI, cb = Math.cos(b);
      let k = o.mod ? o.mod(a, b) : 1;
      const nx = Math.cos(a) * cb, ny = Math.sin(b), nz = -Math.sin(a) * cb;
      q.p.set(x + nx * rx * k, y + ny * ry * k, z + nz * rz * k);
      if (!o.mod) q.n = V(nx / rx, ny / ry, nz / rz);
      if (o.col) q.c = o.col(ny, a); if (o.ao) q.ao = o.ao(ny);
      q.uv = [u * rx * TAU, v * ry * 3];
    }, { wrap: true, flat: o.flat });
  }
  /** Beveled box centered at (x, y, z). Grain runs along the longest side. */
  box(x, y, z, w, h, d, bev = 0.02, { ao, uo = 0, vo = 0, grain } = {}) {
    const H = [w / 2, h / 2, d / 2], b = Math.min(bev, w / 4, h / 4, d / 4);
    const ax = grain ?? (w >= h && w >= d ? 0 : h >= d ? 1 : 2);
    const steps = (hh) => (b > 0.004 ? [-hh, -hh + b, hh - b, hh] : [-hh, hh]);
    for (let f = 0; f < 3; f++) for (const s of [-1, 1]) {
      const i1 = (f + 1) % 3, i2 = (f + 2) % 3, S1 = steps(H[i1]), S2 = steps(H[i2]);
      const g = ax === f ? i1 : ax, q = g === i1 ? i2 : i1;
      this.grid(S1.length - 1, S2.length - 1, (u, v, o, i, j) => {
        const p = [0, 0, 0]; p[f] = s * H[f]; p[i1] = S1[i]; p[i2] = S2[j];
        const c = p.map((e, k) => clamp(e, -H[k] + b, H[k] - b));
        const n = V(p[0] - c[0], p[1] - c[1], p[2] - c[2]);
        if (b <= 0.004 || n.lengthSq() < 1e-12) { n.set(0, 0, 0).setComponent(f, s); } else { n.normalize(); for (let k = 0; k < 3; k++) p[k] = c[k] + n.getComponent(k) * b; }
        // blend toward the face normal so flat faces stay flat
        o.n = n; o.p.set(x + p[0], y + p[1], z + p[2]);
        o.uv = [p[q] + uo, p[g] + vo];
        if (ao) o.ao = ao(o.p.y);
      }, { flip: s < 0 });
    }
    return this;
  }
  /** Copies a nature SolidGeo / WoodGeo. */
  take(g, { st = ST.bark, tint = [1, 1, 1], moss = 1, map, glow = 1, rock = false } = {}) {
    const A = g.attributes, base = this.n, P = A.position, N = A.normal, C = A.color, U = A.uv, W = A.aW, S = A.aS;
    const MAP = [ST.bark, ST.plain, ST.rings, ST.plain, ST.spots, ST.gills, ST.moss];
    for (let i = 0; i < P.count; i++) {
      let c = [C.getX(i) * tint[0], C.getY(i) * tint[1], C.getZ(i) * tint[2]];
      const x = P.getX(i), y = P.getY(i), z = P.getZ(i);
      this.st = S ? MAP[S.getX(i)] : rock ? ST.rock : st;
      if (map) c = map(c, this.st, x, y, z);
      if (rock) { this.moss = W.getZ(i) * moss; this.v(x, y, z, N.getX(i), N.getY(i), N.getZ(i), W.getX(i), W.getW(i), c, W.getY(i), 0); }
      else { this.moss = W.getZ(i) * moss; this.v(x, y, z, N.getX(i), N.getY(i), N.getZ(i), U.getX(i), U.getY(i), c, W.getY(i), S ? S.getY(i) * glow : 0); }
    }
    const I = g.index; for (let i = 0; i < I.count; i++) this.idx.push(base + I.getX(i));
    g.dispose();
    return this;
  }
  /** Runs fn(G) on a nature SolidGeo and takes the result. */
  nat(fn, o) { const G = new SolidGeo(); fn(G); return this.take(G.build(), o); }
  /** Multiplies ambient occlusion near the ground. */
  ground(h = 0.4, k = 0.6) {
    const P = this.a.position, S = this.a.aS;
    for (let i = 0; i < this.n; i++) { const t = clamp(P[i * 3 + 1] / h, 0, 1); S[i * 4 + 1] *= k + (1 - k) * t * (2 - t); }
    return this;
  }
}

/** Matrix placing +Y along `dir`. */
export const along = (p, dir, s = 1, spin = 0) => new THREE.Matrix4().compose(p, new THREE.Quaternion().setFromUnitVectors(UP, dir.clone().normalize()).multiply(new THREE.Quaternion().setFromAxisAngle(UP, spin)), typeof s === 'number' ? V(s, s, s) : s);

// Foliage in the layout of src/hd/nature/geo.js. Both nature atlases sit side by side in one texture.
export class Leaf extends Stream {
  constructor() { super(LEAF); this.pal = 0; this.col = [1, 1, 1]; this.tr = 1; this.atlas = 0; }
  uvOf(tile, u, v, atlas = this.atlas) { const [a, b] = atlas ? tileUV2(tile, u, v) : tileUV(tile, u, v); return [a * 0.5 + atlas * 0.5, b]; }
  use(pal, col, tr = 1) { this.pal = pal; if (col !== undefined) this.col = typeof col === 'number' ? lin(col) : col; this.tr = tr; return this; }
  v(p, n, u, w, ox, oy, ph, sw, ao, bias = 0, bend = 0, pal = this.pal, c = this.col, tr = this.tr) {
    this.pos(p.x, p.y, p.z); this.nrm(n.x, n.y, n.z);
    const k = this.m ? this.m.getMaxScaleOnAxis() : 1, A = this.a;
    A.uv.push(u, w); A.aQ.push(ox * k, oy * k, ph, sw); A.aD.push(ao, bias, pal, bend); A.aC.push(c[0], c[1], c[2], tr); this.tag();
    return this.n++;
  }
  sv(p, n, sw = 0, ph = 0, ao = 1, bias = 0.1) { const [u, w] = this.uvOf(TILE.solid, 0.5, 0.5, 0); return this.v(p, n, u, w, 0, 0, ph, sw, ao, bias, 0); }
  tri(a, b, c) { this.idx.push(a, b, c); }
  card(p, n, size, rot, tile, { ph = 0, sw = 0.05, ao = 1, bias = 0, bend = 0.5, aspect = 1, flip = false } = {}) {
    const b = this.n, cs = Math.cos(rot), sn = Math.sin(rot), h = size / 2;
    for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      const X = x * h * aspect, Y = y * h, [u, w] = this.uvOf(tile, (flip ? -x : x) * 0.5 + 0.5, y * 0.5 + 0.5);
      this.v(p, n, u, w, X * cs - Y * sn, X * sn + Y * cs, ph, sw, ao, bias, bend);
    }
    this.quad(b, b + 1, b + 2, b + 3);
  }
  strip(rows, tile, ph = 0) {
    const b = this.n;
    rows.forEach((r, k) => {
      if (r.col) this.col = r.col;
      for (const s of [-1, 1]) {
        const [u, w] = this.uvOf(tile, s < 0 ? 0 : 1, r.t);
        this.v(r.c.clone().addScaledVector(r.s, s), r.n, u, w, 0, 0, ph, r.sw, r.ao ?? 1, r.bias ?? 0, 0);
      }
      if (k) { const a = b + (k - 1) * 2; this.quad(a, a + 1, a + 3, a, a + 3, a + 2); }
    });
  }
  /** Curved blade of grass. */
  blade(base, a, h, w, lean, segs, c0, c1, sw, ph, bias = 0.1) {
    const d = dirA(a), s = dirA(a + 1.5708); let prev = -1;
    const n = d.clone().multiplyScalar(0.5).setY(1).normalize();
    this.pal = 0;
    for (let k = 0; k <= segs; k++) {
      const t = k / segs, p = base.clone().addScaledVector(d, lean * h * t * t); p.y += h * t * (1 - 0.25 * lean * t);
      this.col = mixc(c0, c1, t);
      const ww = w * (1 - t * t * 0.95);
      if (k < segs) {
        const i0 = this.sv(p.clone().addScaledVector(s, -ww), n, sw * t * t, ph, 0.6 + 0.4 * t, bias);
        this.sv(p.clone().addScaledVector(s, ww), n, sw * t * t, ph, 0.6 + 0.4 * t, bias);
        if (prev >= 0) this.quad(prev, prev + 1, i0 + 1, i0);
        prev = i0;
      } else this.tri(prev, prev + 1, this.sv(p, n, sw, ph, 1, bias));
    }
  }
  /** Copies nature foliage. pal(i) remaps palettes; col(c) remaps custom colors. */
  take(g, { atlas = 0, pal, col, sw = 1 } = {}) {
    const A = g.attributes, P = A.position, N = A.normal, U = A.uv, Q = A.aQ, D = A.aD, C = A.aC, base = this.n, p = V(), n = V();
    for (let i = 0; i < P.count; i++) {
      p.fromBufferAttribute(P, i); n.fromBufferAttribute(N, i);
      let pi = D.getZ(i), c = [C.getX(i), C.getY(i), C.getZ(i)];
      if (pi > 0.5 && pal) { const r = pal(pi); if (Array.isArray(r)) { pi = 0; c = r; } else pi = r; } else if (col) c = col(c);
      this.v(p, n, U.getX(i) * 0.5 + atlas * 0.5, U.getY(i), Q.getX(i), Q.getY(i), Q.getZ(i), Q.getW(i) * sw, D.getX(i), D.getY(i), D.getW(i), pi, c, C.getW(i));
    }
    const I = g.index; for (let i = 0; i < I.count; i++) this.idx.push(base + I.getX(i));
    g.dispose();
    return this;
  }
  nat(fn, o) { const G = new LeafGeo(); fn(G); return this.take(G.build(), o); }
}

// Soft sprites and decals: mode 0 halo, 1 contact shadow, 2 light pool on the ground, 3 glint.
export class Fx extends Stream {
  constructor() { super(FX); }
  q(x, y, z, size, c, mode, sz = size, seed = 0) {
    const k = this.n, A = this.a;
    for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      this.pos(x, y, z); A.color.push(c[0], c[1], c[2], c[3] ?? 1); A.uv.push(u, v); A.aF.push(size, sz, mode, seed); this.tag(); this.n++;
    }
    this.quad(k, k + 1, k + 2, k + 3);
    return this;
  }
  halo(x, y, z, r, c, a = 0.5) { return this.q(x, y, z, r, [...c, a], 0, r, (x * 7.1 + z * 3.3 + y) % 6.28); }
  shadow(x, z, rx, rz = rx, a = 0.5) { return this.q(x, 0.04, z, rx, [0, 0, 0, a], 1, rz); }
  pool(x, z, r, c, a = 0.4) { return this.q(x, 0.05, z, r, [...c, a], 2); }
}
