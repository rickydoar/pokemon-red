import * as THREE from 'three';
import { rng, lerp } from '../../core.js';
import { V } from './geo.js';
import { TILE, tileUV } from './atlas.js';

// Distant stand-ins for trees. Every tree model is reduced to the same small set of quads
// (crown cards plus a trunk), stored in one float texture, so all far trees share a single draw call.

const triCount = (g) => (g ? (g.index ? g.index.count : g.attributes.position.count) / 3 : 0);
export const cost = (geo) => triCount(geo.wood) + triCount(geo.leaf);

const QUADS = 18, VERTS = QUADS * 4, TEXELS = 4;
export const FAR_COST = QUADS * 2;

function kmeans(pts, k) {
  const cs = [];
  let far = pts[0];
  for (let i = 0; i < k; i++) {
    cs.push(far.clone());
    let best = -1;
    for (const p of pts) { let d = 1e9; for (const c of cs) d = Math.min(d, p.distanceToSquared(c)); if (d > best) { best = d; far = p; } }
  }
  const id = new Int32Array(pts.length);
  for (let it = 0; it < 6; it++) {
    const acc = cs.map(() => V()), n = cs.map(() => 0);
    pts.forEach((p, i) => { let b = 0, bd = 1e9; cs.forEach((c, j) => { const d = p.distanceToSquared(c); if (d < bd) { bd = d; b = j; } }); id[i] = b; acc[b].add(p); n[b]++; });
    cs.forEach((c, j) => { if (n[j]) c.copy(acc[j]).multiplyScalar(1 / n[j]); });
  }
  return cs.map((c, j) => {
    const e = V(), pals = new Map(); let n = 0;
    pts.forEach((p, i) => { if (id[i] !== j) return; n++; e.x += (p.x - c.x) ** 2; e.y += (p.y - c.y) ** 2; e.z += (p.z - c.z) ** 2; pals.set(p.pal, (pals.get(p.pal) || 0) + 1); });
    if (!n) return null;
    let pal = 1, m = 0; for (const [q, v] of pals) if (v > m) { m = v; pal = q; }
    return { c, r: V(Math.sqrt(e.x / n), Math.sqrt(e.y / n), Math.sqrt(e.z / n)).multiplyScalar(1.5), pal };
  }).filter(Boolean);
}

class Quads {
  constructor() { this.v = []; }
  get n() { return this.v.length / 4; }
  // corners in order 0,1,2,3 around the quad
  vert(p, n, uv, ox, oy, pal, ao, bias, col = [1, 1, 1]) { this.v.push([p.x, p.y, p.z, pal, n.x, n.y, n.z, ao, uv[0], uv[1], ox, oy, col[0], col[1], col[2], bias]); }
  card(p, n, size, rot, tile, aspect, pal, ao, bias) {
    const cs = Math.cos(rot), sn = Math.sin(rot), h = size / 2;
    for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const X = x * h * aspect, Y = y * h; this.vert(p, n, tileUV(tile, x * 0.5 + 0.5, y * 0.5 + 0.5), X * cs - Y * sn, X * sn + Y * cs, pal, ao, bias); }
  }
  solid(ps, ns, pal, ao, bias, col) { ps.forEach((p, i) => this.vert(p, ns[i], SOLID, 0, 0, pal, ao, bias, col)); }
}
const SOLID = tileUV(TILE.solid, 0.5, 0.5);
const ring = (a, r, y, c = V()) => V(c.x + Math.cos(a) * r, y, c.z + Math.sin(a) * r);

function trunk(Q, wood, top, maxR) {
  const P = wood.attributes.position, C = wood.attributes.color, col = [C.getX(0) * 0.85, C.getY(0) * 0.85, C.getZ(0) * 0.85];
  let rr = 0, n = 0; const c = V();
  for (let i = 0; i < P.count; i++) { const y = P.getY(i); if (y > 0.5 && y < 3) { c.x += P.getX(i); c.z += P.getZ(i); n++; } }
  if (n) c.multiplyScalar(1 / n);
  for (let i = 0; i < P.count; i++) { const y = P.getY(i); if (y > 0.5 && y < 3) rr += Math.hypot(P.getX(i) - c.x, P.getZ(i) - c.z); }
  rr = n ? Math.min(maxR, Math.max(0.18, (rr / n) * 0.8)) : 0.3;
  for (let j = 0; j < 3; j++) {
    const a = (j / 3) * 6.2832, b = ((j + 1) / 3) * 6.2832, na = ring(a, 1, 0), nb = ring(b, 1, 0);
    Q.solid([ring(a, rr * 1.2, -1, c), ring(b, rr * 1.2, -1, c), ring(b, rr * 0.6, top, c), ring(a, rr * 0.6, top, c)], [na, nb, nb, na], 0, 0.8, 0, col);
  }
}

/** Reduces a tree model to far quads, or returns null when it is not a tree. */
export function makeFar(geo, K, kind) {
  if (!geo.leaf || !geo.wood) return null;
  const P = geo.leaf.attributes.position, D = geo.leaf.attributes.aD, A = geo.leaf.attributes.aQ;
  const lo = V(1e9, 1e9, 1e9), hi = V(-1e9, -1e9, -1e9), pts = [];
  let pad = 0, np = 0;
  const stride = Math.max(1, Math.floor(P.count / 500));
  for (let i = 0; i < P.count; i++) {
    const pal = Math.round(D.getZ(i)); if (pal === 19 || pal === 0) continue;
    const p = V(P.getX(i), P.getY(i), P.getZ(i));
    if (K.h > 12 && p.y < K.h * 0.4) continue; // ignore low drapes
    lo.min(p); hi.max(p);
    const o = Math.hypot(A.getX(i), A.getY(i)); if (o > 0) { pad += o * 0.7; np++; }
    if (i % stride === 0) { p.pal = pal; pts.push(p); }
  }
  if (pts.length < 4) return null;
  pad = np ? pad / np : 0;
  const Q = new Quads(), R = rng(pts.length + 17);
  const C = lo.clone().add(hi).multiplyScalar(0.5), E = hi.clone().sub(lo).multiplyScalar(0.5).max(V(0.5, 0.5, 0.5));
  if (kind === 'pine') {
    trunk(Q, geo.wood, lo.y + 2, 0.4);
    const R0 = Math.max(E.x, E.z) * 1.05, y0 = lo.y + 0.3, H = hi.y - y0, sides = 5;
    for (let t = 0; t < 3; t++) {
      const yb = y0 + H * t * 0.28, yt = t === 2 ? hi.y : yb + H * 0.5, r = R0 * (1 - t * 0.3), rt = t === 2 ? 0.02 : r * 0.15;
      for (let j = 0; j < sides; j++) {
        const a = (j / sides) * 6.2832 + t, b = ((j + 1) / sides) * 6.2832 + t, na = ring(a, 1, 0.5).normalize(), nb = ring(b, 1, 0.5).normalize();
        Q.solid([ring(a, r, yb), ring(b, r, yb), ring(b, rt, yt), ring(a, rt, yt)], [na, nb, nb, na], 5, 0.9, 0.02);
      }
    }
    return Q;
  }
  trunk(Q, geo.wood, C.y, K.h > 16 ? 1.3 : K.h > 12 ? 0.6 : 0.4);
  const cl = kmeans(pts, 5), tile = kind === 'blossom' ? TILE.bloomFar : TILE.leafFar, hang = kind === 'willow';
  for (let q = 0; Q.n < QUADS; q++) {
    const { c, r, pal } = cl[q % cl.length], i = Math.floor(q / cl.length);
    const rx = Math.max(r.x, r.z) + pad * 0.5, ry = r.y + pad * 0.5;
    const gn = c.clone().sub(C).divide(E); if (gn.lengthSq() < 1e-3) gn.set(0, 1, 0); gn.normalize();
    const hgt = (c.y - lo.y) / Math.max(hi.y - lo.y, 0.1);
    const a = i * 2.1 + R(), d = V(Math.cos(a), i === 0 ? 0.7 : -0.25, Math.sin(a)).normalize();
    const p = c.clone().add(V(d.x * rx * 0.35, d.y * ry * 0.35, d.z * rx * 0.35));
    const n = d.clone().lerp(gn, 0.6); n.y += 0.15; n.normalize();
    const size = Math.max(ry, rx * 0.7) * (hang ? 2.9 : 2.5);
    Q.card(p, n, size, hang ? 0 : R() * 6.283, tile, hang ? 0.7 : Math.min(1.5, Math.max(0.75, (rx * 2.5) / size)), pal, lerp(0.75, 1, hgt) * (i === 0 ? 1 : 0.92), (hgt - 0.5) * 0.16 + (i === 0 ? 0.06 : -0.03));
  }
  return Q;
}

/** Packs far models into a texture and builds the template geometry that reads it. */
export function packFar(models) {
  const data = new Float32Array(VERTS * TEXELS * 4 * models.length);
  models.forEach((Q, m) => Q.v.forEach((v, i) => data.set(v, (m * VERTS + i) * 16)));
  const tex = new THREE.DataTexture(data, VERTS * TEXELS, models.length, THREE.RGBAFormat, THREE.FloatType);
  tex.minFilter = tex.magFilter = THREE.NearestFilter; tex.needsUpdate = true;
  const g = new THREE.BufferGeometry(), pos = new Float32Array(VERTS * 3), idx = [];
  for (let i = 0; i < VERTS; i++) pos[i * 3] = i;
  for (let q = 0; q < QUADS; q++) { const b = q * 4; idx.push(b, b + 1, b + 2, b, b + 2, b + 3); }
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(VERTS * 3).fill(0.577), 3));
  g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(VERTS * 2), 2));
  g.setIndex(idx); g.boundingSphere = new THREE.Sphere(V(), 1);
  return { geo: g, tex };
}
