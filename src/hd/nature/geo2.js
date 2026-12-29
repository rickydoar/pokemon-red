import * as THREE from 'three';
import { LeafGeo, SolidGeo, V, UP } from './geo.js';
import { TILE2, tileUV2 } from './atlas2.js';

export const TAU = Math.PI * 2;
export const dirA = (a, y = 0) => V(Math.cos(a), y, Math.sin(a));
export const mixc = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
export const scl = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const SOLID2 = tileUV2(TILE2.solid, 0.5, 0.5);

/** LeafGeo that addresses the second atlas. */
export class LeafGeo2 extends LeafGeo {
  card(p, n, size, rot, tile, { ph = 0, sw = 0.1, ao = 1, bias = 0, bend = 0.5, aspect = 1, flip = false } = {}) {
    const b = this.count, cs = Math.cos(rot), sn = Math.sin(rot), h = size / 2;
    for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      const X = x * h * aspect, Y = y * h;
      const [u, v] = tileUV2(tile, (flip ? -x : x) * 0.5 + 0.5, y * 0.5 + 0.5);
      this.v(p, n, u, v, X * cs - Y * sn, X * sn + Y * cs, ph, sw, ao, bias, bend);
    }
    this.i.push(b, b + 1, b + 2, b, b + 2, b + 3);
  }
  strip(rows, tile, ph = 0, u0 = 0, u1 = 1) {
    const b = this.count;
    rows.forEach((r, k) => {
      for (const s of [-1, 1]) {
        const [u, v] = tileUV2(tile, s < 0 ? u0 : u1, r.t);
        this.v(r.c.clone().addScaledVector(r.s, s), r.n, u, v, 0, 0, ph, r.sw, r.ao ?? 1, r.bias ?? 0, 0);
      }
      if (k) { const a = b + (k - 1) * 2; this.i.push(a, a + 1, a + 3, a, a + 3, a + 2); }
    });
  }
  sv(p, n, sw, ph = 0, ao = 1, bias = 0) { return this.v(p, n, SOLID2[0], SOLID2[1], 0, 0, ph, sw, ao, bias, 0); }
}

// Surface styles understood by the `wood` material.
export const STYLE = { bark: 0, birch: 1, cut: 2, smooth: 3, spots: 4, gills: 5, moss: 6 };

/** SolidGeo with a per-vertex style and glow amount. */
export class WoodGeo extends SolidGeo {
  constructor() { super(); this.s = []; this.style = 0; this.glow = 0; }
  v(p, n, u, v, c, w) { this.s.push(this.style, this.glow); return super.v(p, n, u, v, c, w); }
  build() { const g = super.build(); g.setAttribute('aS', new THREE.Float32BufferAttribute(this.s, 2)); return g; }
}

/**
 * Closed-around grid surface. rows[i][j] = { p, c, w, uv, g? }. The last column duplicates the first.
 * Normals are smoothed across the seam; winding is fixed to face outward from `inside(i)`.
 */
export function grid(G, rows, inside) {
  const R = rows.length, C = rows[0].length, base = G.count;
  const e1 = V(), e2 = V();
  // orientation probe
  let sign = 1;
  for (let i = 0; i < R - 1; i++) {
    const a = rows[i][0].p, b = rows[i][1].p, d = rows[i + 1][0].p;
    e1.subVectors(b, a); e2.subVectors(d, a); const n = e1.clone().cross(e2);
    if (n.lengthSq() > 1e-12) { const o = a.clone().add(b).add(d).multiplyScalar(1 / 3).sub(inside(i)); sign = n.dot(o) < 0 ? -1 : 1; break; }
  }
  for (let i = 0; i < R; i++) for (let j = 0; j < C; j++) {
    const q = rows[i][j], jj = j % (C - 1);
    let n = q.n;
    if (!n) {
      const L = rows[i][(jj + C - 2) % (C - 1)].p, Rr = rows[i][(jj + 1) % (C - 1)].p;
      e1.subVectors(Rr, L); e2.subVectors(rows[Math.min(R - 1, i + 1)][jj].p, rows[Math.max(0, i - 1)][jj].p);
      n = e1.clone().cross(e2).multiplyScalar(sign);
      if (n.lengthSq() < 1e-14) n = q.p.clone().sub(inside(Math.min(i, R - 2)));
      if (n.lengthSq() < 1e-14) n = UP.clone();
      n.normalize();
    }
    if (q.g !== undefined) G.glow = q.g;
    if (q.st !== undefined) G.style = q.st;
    G.v(q.p, n, q.uv ? q.uv[0] : j / (C - 1), q.uv ? q.uv[1] : i / (R - 1), q.c, q.w);
  }
  for (let i = 0; i < R - 1; i++) for (let j = 0; j < C - 1; j++) {
    const a = base + i * C + j, b = a + C;
    if (sign > 0) G.i.push(a, a + 1, b + 1, a, b + 1, b); else G.i.push(a, b + 1, a + 1, a, b, b + 1);
  }
  return base;
}

/**
 * Lathe. prof: [[r, y, color, ao, glow?], ...] ordered so that travelling along it keeps the outside on the right
 * (i.e. from the bottom center outward and up to the top). M transforms into place.
 */
export function lathe(G, prof, sides, M, { wob = null, style = STYLE.smooth, uvs = 1 } = {}) {
  const nm = new THREE.Matrix3().getNormalMatrix(M), base = G.count, prev = G.style;
  G.style = style;
  let len = 0;
  prof.forEach((q, i) => {
    const a = prof[Math.max(0, i - 1)], b = prof[Math.min(prof.length - 1, i + 1)];
    if (i) len += Math.hypot(q[0] - prof[i - 1][0], q[1] - prof[i - 1][1]);
    const dr = b[0] - a[0], dy = b[1] - a[1];
    for (let j = 0; j <= sides; j++) {
      const an = (j / sides) * TAU, cs = Math.cos(an), sn = Math.sin(an);
      const k = wob ? wob(an, i) : [1, 0];
      const p = V(cs * q[0] * k[0], q[1] + k[1], sn * q[0] * k[0]).applyMatrix4(M);
      const n = V(cs * dy, -dr, sn * dy).normalize().applyMatrix3(nm).normalize();
      G.glow = q[4] || 0;
      if (q[5] !== undefined) G.style = q[5];
      G.v(p, n, (j / sides) * uvs, len * (uvs > 1 ? 0.4 : 4), q[2], [0, q[3] ?? 1, 0, q[6] ?? 0.5]);
    }
    if (i) for (let j = 0; j < sides; j++) { const a0 = base + (i - 1) * (sides + 1) + j, b0 = a0 + sides + 1; G.i.push(a0, b0, b0 + 1, a0, b0 + 1, a0 + 1); }
  });
  G.style = prev; G.glow = 0;
}

/** Tube with a freely shaped cross-section. sec(t, a) -> [across, up] offsets in meters; `across` stays horizontal. */
export function sweep(G, pts, sec, { seg = 10, sides = 8, col, attr, seed = 0, uvScale = 1, circ = 2 }) {
  const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal'), len = curve.getLength();
  const rows = [], cs = [];
  let side = null;
  for (let i = 0; i <= seg; i++) {
    const t = i / seg, c = curve.getPointAt(t), T = curve.getTangentAt(t);
    let s = new THREE.Vector3().crossVectors(T, UP);
    if (s.lengthSq() < 0.02) s = side ? side.clone() : V(1, 0, 0);
    s.addScaledVector(T, -s.dot(T)).normalize();
    if (side && s.dot(side) < 0) s.negate();
    side = s;
    const u = new THREE.Vector3().crossVectors(s, T).normalize();
    cs.push(c);
    const row = [];
    for (let j = 0; j <= sides; j++) {
      const a = (j / sides) * TAU, [x, y] = sec(t, a);
      const d = s.clone().multiplyScalar(Math.cos(a)).addScaledVector(u, Math.sin(a));
      row.push({ p: c.clone().addScaledVector(s, x).addScaledVector(u, y), c: col, w: null, d, uv: [(j / sides) * circ + seed, ((t * len) / 2.5) * uvScale + seed], t });
    }
    rows.push(row);
  }
  for (const row of rows) for (const q of row) q.w = attr(q.t, q.p, q.d);
  grid(G, rows, (i) => cs[i]);
  return curve;
}
