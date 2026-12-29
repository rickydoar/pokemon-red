import * as THREE from 'three';
import { TILE, tileUV } from './atlas.js';

export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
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
    for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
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

/**
 * Swept tube along a Catmull-Rom curve.
 * rad(t) radius; shape(t, ang) radial multiplier; attr(t, p, n) -> [sway, ao, moss, x]
 */
export function tube(G, pts, rad, { seg = 8, sides = 8, col = [0.3, 0.2, 0.1], shape = null, attr = () => [0, 1, 0, 0], twist = 0, flat = 1, uvScale = 1, seed = 0 } = {}) {
  const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal');
  const len = curve.getLength();
  let tan = curve.getTangentAt(0), nrm = Math.abs(tan.y) < 0.9 ? UP.clone() : V(1, 0, 0);
  nrm.addScaledVector(tan, -nrm.dot(tan)).normalize();
  const circ = Math.max(1, Math.round((rad(0) * 6.28) / 1.2 * uvScale));
  const base = G.count;
  const grid = [];
  for (let i = 0; i <= seg; i++) {
    const t = i / seg, c = curve.getPointAt(t), T2 = curve.getTangentAt(t);
    nrm.addScaledVector(T2, -nrm.dot(T2)).normalize();
    const bi = new THREE.Vector3().crossVectors(T2, nrm);
    const r = rad(t), row = [];
    for (let j = 0; j <= sides; j++) {
      const a = (j / sides) * Math.PI * 2 + twist * t;
      const m = shape ? shape(t, a) : 1;
      const d = nrm.clone().multiplyScalar(Math.cos(a)).addScaledVector(bi, Math.sin(a));
      const o = d.clone().multiplyScalar(r * m);
      if (flat !== 1) o.y *= flat;
      row.push({ p: c.clone().add(o), d, a, m });
    }
    grid.push({ row, t, c });
  }
  for (let i = 0; i <= seg; i++) {
    const { row, t } = grid[i];
    for (let j = 0; j <= sides; j++) {
      let n = row[j].d;
      if (shape || flat !== 1) {
        const jj = j % sides, L = row[(jj + sides - 1) % sides].p, Rr = row[(jj + 1) % sides].p;
        const A = grid[Math.max(0, i - 1)].row[jj].p, B = grid[Math.min(seg, i + 1)].row[jj].p;
        const e1 = Rr.clone().sub(L), e2 = B.clone().sub(A);
        n = e1.cross(e2); if (n.lengthSq() < 1e-12) n = row[j].d.clone(); n.normalize(); if (n.dot(row[j].d) < 0) n.negate();
      }
      const w = attr(t, row[j].p, n, row[j].m);
      G.v(row[j].p, n, (j / sides) * circ + seed, (t * len) / 2.5 * uvScale + seed, col, w);
    }
    if (i) for (let j = 0; j < sides; j++) { const a = base + (i - 1) * (sides + 1) + j, b = a + sides + 1; G.i.push(a, a + 1, b + 1, a, b + 1, b); }
  }
  return curve;
}
