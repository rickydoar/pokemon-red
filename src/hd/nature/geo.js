import * as THREE from 'three';
import { TILE, tileUV } from './atlas.js';

export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const CORNERS = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
export const UP = V(0, 1, 0);
export const lin = (hex) => { const c = new THREE.Color(hex); return [c.r, c.g, c.b]; };

/**
 * Foliage geometry.
 * aQ: xy = billboard offset (object units), z = phase 0..1, w = sway weight (meters of travel at full gust)
 * aD: x = occlusion 0..1, y = gradient bias, z = palette index, w = normal bend / flutter
 * aC: rgb = custom albedo (palette 0), a = accent / translucency
 */
export class LeafGeo {
  constructor() { this.p = []; this.n = []; this.uv = []; this.q = []; this.d = []; this.c = []; this.i = []; this.pal = 1; this.col = [1, 1, 1]; this.tr = 1; }
  get count() { return this.p.length / 3; }
  v(p, n, u, v, ox, oy, ph, sw, ao, bias, bend) {
    this.p.push(p.x, p.y, p.z); this.n.push(n.x, n.y, n.z); this.uv.push(u, v);
    this.q.push(ox, oy, ph, sw); this.d.push(ao, bias, this.pal, bend); this.c.push(this.col[0], this.col[1], this.col[2], this.tr);
    return this.count - 1;
  }
  // camera-facing card
  card(p, n, size, rot, tile, { ph = 0, sw = 0.1, ao = 1, bias = 0, bend = 0.5, aspect = 1, flip = false } = {}) {
    const b = this.count, cs = Math.cos(rot), sn = Math.sin(rot), h = size / 2;
    for (const [x, y] of CORNERS) {
      const X = x * h * aspect, Y = y * h;
      const [u, v] = tileUV(tile, (flip ? -x : x) * 0.5 + 0.5, y * 0.5 + 0.5);
      this.v(p, n, u, v, X * cs - Y * sn, X * sn + Y * cs, ph, sw, ao, bias, bend);
    }
    this.i.push(b, b + 1, b + 2, b, b + 2, b + 3);
  }
  // fixed strip: rows of {c: center, s: half-width vector, n, t (0..1 along), sw, ao, bias}
  strip(rows, tile, ph = 0, u0 = 0, u1 = 1) {
    const b = this.count;
    rows.forEach((r, k) => {
      for (const s of [-1, 1]) {
        const [u, v] = tileUV(tile, s < 0 ? u0 : u1, r.t);
        this.v(r.c.clone().addScaledVector(r.s, s), r.n, u, v, 0, 0, ph, r.sw, r.ao ?? 1, r.bias ?? 0, 0);
      }
      if (k) { const a = b + (k - 1) * 2; this.i.push(a, a + 1, a + 3, a, a + 3, a + 2); }
    });
  }
  // solid vertex helpers
  sv(p, n, sw, ph = 0, ao = 1, bias = 0) { const [u, v] = SOLID; return this.v(p, n, u, v, 0, 0, ph, sw, ao, bias, 0); }
  tri(a, b, c) { this.i.push(a, b, c); }
  quad(a, b, c, d) { this.i.push(a, b, c, a, c, d); }
  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setAttribute('aQ', new THREE.Float32BufferAttribute(this.q, 4));
    g.setAttribute('aD', new THREE.Float32BufferAttribute(this.d, 4));
    g.setAttribute('aC', new THREE.Float32BufferAttribute(this.c, 4));
    g.setIndex(this.i); g.computeBoundingSphere(); g.boundingSphere.radius += 2;
    return g;
  }
}
const SOLID = tileUV(TILE.solid, 0.5, 0.5);

/** Solid geometry (bark, rock). color = albedo, aW = (sway, ao, moss, extra). */
export class SolidGeo {
  constructor() { this.p = []; this.n = []; this.uv = []; this.c = []; this.w = []; this.i = []; }
  get count() { return this.p.length / 3; }
  v(p, n, u, v, c, w) { this.p.push(p.x, p.y, p.z); this.n.push(n.x, n.y, n.z); this.uv.push(u, v); this.c.push(c[0], c[1], c[2]); this.w.push(w[0], w[1], w[2], w[3]); return this.count - 1; }
  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.setAttribute('aW', new THREE.Float32BufferAttribute(this.w, 4));
    g.setIndex(this.i); g.computeBoundingSphere();
    return g;
  }
}

// Fills the arc length table of an open centripetal curve. Same arithmetic as three.js, but the
// polynomial of each segment is solved once instead of at every sample.
const CO = new Float64Array(12);
function poly(o, x0, x1, x2, x3, dt0, dt1, dt2) {
  let t1 = (x1 - x0) / dt0 - (x2 - x0) / (dt0 + dt1) + (x2 - x1) / dt1;
  let t2 = (x2 - x1) / dt1 - (x3 - x1) / (dt1 + dt2) + (x3 - x2) / dt2;
  t1 *= dt1; t2 *= dt1;
  CO[o] = x1; CO[o + 1] = t1; CO[o + 2] = -3 * x1 + 3 * x2 - 2 * t1 - t2; CO[o + 3] = 2 * x1 - 2 * x2 + t1 + t2;
}
const d2 = (ax, ay, az, b) => { const dx = ax - b.x, dy = ay - b.y, dz = az - b.z; return dx * dx + dy * dy + dz * dz; };
export function spline(pts) {
  const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal'), l = pts.length;
  if (l < 2) return curve;
  const div = curve.arcLengthDivisions, cache = new Array(div + 1);
  let seg = -1, sum = 0, lx = 0, ly = 0, lz = 0;
  for (let k = 0; k <= div; k++) {
    const p = (l - 1) * (k / div);
    let i = Math.floor(p), w = p - i;
    if (w === 0 && i === l - 1) { i = l - 2; w = 1; }
    if (i !== seg) {
      seg = i;
      const a = pts[i], b = pts[i + 1];
      let x0, y0, z0, x3, y3, z3;
      if (i > 0) { const q = pts[i - 1]; x0 = q.x; y0 = q.y; z0 = q.z; } else { x0 = a.x - b.x + a.x; y0 = a.y - b.y + a.y; z0 = a.z - b.z + a.z; }
      if (i + 2 < l) { const q = pts[i + 2]; x3 = q.x; y3 = q.y; z3 = q.z; } else { x3 = b.x - a.x + b.x; y3 = b.y - a.y + b.y; z3 = b.z - a.z + b.z; }
      let dt0 = Math.pow(d2(x0, y0, z0, a), 0.25), dt1 = Math.pow(d2(a.x, a.y, a.z, b), 0.25), dt2 = Math.pow(d2(x3, y3, z3, b), 0.25);
      if (dt1 < 1e-4) dt1 = 1.0;
      if (dt0 < 1e-4) dt0 = dt1;
      if (dt2 < 1e-4) dt2 = dt1;
      poly(0, x0, a.x, b.x, x3, dt0, dt1, dt2); poly(4, y0, a.y, b.y, y3, dt0, dt1, dt2); poly(8, z0, a.z, b.z, z3, dt0, dt1, dt2);
    }
    const w2 = w * w, w3 = w2 * w;
    const x = CO[0] + CO[1] * w + CO[2] * w2 + CO[3] * w3, y = CO[4] + CO[5] * w + CO[6] * w2 + CO[7] * w3, z = CO[8] + CO[9] * w + CO[10] * w2 + CO[11] * w3;
    if (k) { const dx = x - lx, dy = y - ly, dz = z - lz; sum += Math.sqrt(dx * dx + dy * dy + dz * dz); }
    cache[k] = sum; lx = x; ly = y; lz = z;
  }
  curve.cacheArcLengths = cache; curve.needsUpdate = false;
  return curve;
}

const E2 = V();
/**
 * Swept tube along a Catmull-Rom curve.
 * rad(t) radius; shape(t, ang) radial multiplier; attr(t, p, n) -> [sway, ao, moss, x]
 */
export function tube(G, pts, rad, { seg = 8, sides = 8, col = [0.3, 0.2, 0.1], shape = null, attr = () => [0, 1, 0, 0], twist = 0, flat = 1, uvScale = 1, seed = 0 } = {}) {
  const curve = spline(pts);
  const len = curve.getLength();
  let tan = curve.getTangentAt(0), nrm = Math.abs(tan.y) < 0.9 ? UP.clone() : V(1, 0, 0);
  nrm.addScaledVector(tan, -nrm.dot(tan)).normalize();
  const circ = Math.max(1, Math.round((rad(0) * 6.28) / 1.2 * uvScale));
  const base = G.count;
  const W = sides + 1, P = new Array((seg + 1) * W), D = new Array((seg + 1) * W), M = new Float64Array((seg + 1) * W);
  const bi = V();
  for (let i = 0; i <= seg; i++) {
    const t = i / seg, c = curve.getPointAt(t), T2 = curve.getTangentAt(t);
    nrm.addScaledVector(T2, -nrm.dot(T2)).normalize();
    bi.crossVectors(T2, nrm);
    const r = rad(t);
    for (let j = 0; j <= sides; j++) {
      const a = (j / sides) * Math.PI * 2 + twist * t;
      const m = shape ? shape(t, a) : 1;
      const d = nrm.clone().multiplyScalar(Math.cos(a)).addScaledVector(bi, Math.sin(a));
      const k = r * m;
      let oy = d.y * k;
      if (flat !== 1) oy *= flat;
      const q = i * W + j;
      P[q] = V(c.x + d.x * k, c.y + oy, c.z + d.z * k); D[q] = d; M[q] = m;
    }
  }
  for (let i = 0; i <= seg; i++) {
    const t = i / seg, o = i * W, v = (t * len) / 2.5 * uvScale + seed;
    for (let j = 0; j <= sides; j++) {
      const q = o + j;
      let n = D[q];
      if (shape || flat !== 1) {
        const jj = j % sides, L = P[o + (jj + sides - 1) % sides], Rr = P[o + (jj + 1) % sides];
        const A = P[Math.max(0, i - 1) * W + jj], B = P[Math.min(seg, i + 1) * W + jj];
        n = V().subVectors(Rr, L).cross(E2.subVectors(B, A)); if (n.lengthSq() < 1e-12) n.copy(D[q]); n.normalize(); if (n.dot(D[q]) < 0) n.negate();
      }
      const w = attr(t, P[q], n, M[q]);
      G.v(P[q], n, (j / sides) * circ + seed, v, col, w);
    }
    if (i) for (let j = 0; j < sides; j++) { const a = base + (i - 1) * W + j, b = a + W; G.i.push(a, a + 1, b + 1, a, b + 1, b); }
  }
  return curve;
}
