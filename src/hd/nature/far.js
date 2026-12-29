import { rng, lerp } from '../../core.js';
import { LeafGeo, SolidGeo, V } from './geo.js';
import { LeafGeo2 } from './geo2.js';
import { TILE } from './atlas.js';
import { TILE2 } from './atlas2.js';

// Derives a very cheap distant stand-in from a model's cheapest level, so every tree kind gets one.

const triCount = (g) => (g ? (g.index ? g.index.count : g.attributes.position.count) / 3 : 0);
export const cost = (geo) => triCount(geo.wood) + triCount(geo.leaf);

function kmeans(pts, k) {
  const cs = [];
  // farthest-point seeding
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
    const e = V(); let n = 0; const pals = new Map();
    pts.forEach((p, i) => { if (id[i] !== j) return; n++; e.x += (p.x - c.x) ** 2; e.y += (p.y - c.y) ** 2; e.z += (p.z - c.z) ** 2; pals.set(p.pal, (pals.get(p.pal) || 0) + 1); });
    if (!n) return null;
    let pal = 1, m = 0; for (const [q, v] of pals) if (v > m) { m = v; pal = q; }
    return { c, r: V(Math.sqrt(e.x / n), Math.sqrt(e.y / n), Math.sqrt(e.z / n)).multiplyScalar(1.5), pal };
  }).filter(Boolean);
}

function trunk(wood, top, r) {
  const P = wood.attributes.position, C = wood.attributes.color;
  const W = new SolidGeo(), col = [C.getX(0) * 0.8, C.getY(0) * 0.8, C.getZ(0) * 0.8];
  // estimate trunk radius near the ground
  let rr = 0, n = 0;
  for (let i = 0; i < P.count; i++) { const y = P.getY(i); if (y > 0.8 && y < 2.5) { rr = Math.max(rr, Math.min(Math.hypot(P.getX(i), P.getZ(i)), r)); n++; } }
  rr = n ? Math.max(0.15, rr) : 0.3;
  for (let j = 0; j < 4; j++) {
    const a = (j / 4) * Math.PI * 2, d = V(Math.cos(a), 0, Math.sin(a));
    W.v(d.clone().multiplyScalar(rr * 1.2).setY(-0.8), d, j * 0.25, 0, col, [0, 0.8, 0, 0.5]);
    W.v(d.clone().multiplyScalar(rr * 0.6).setY(top), d, j * 0.25, 2, col, [0, 0.6, 0, 0.5]);
  }
  for (let j = 0; j < 4; j++) { const a = j * 2, b = ((j + 1) % 4) * 2; W.i.push(a, a + 1, b + 1, a, b + 1, b); }
  return W.build();
}

function conifer(L, lo, hi, pal) {
  L.pal = pal;
  const R0 = Math.max(hi.x - lo.x, hi.z - lo.z) * 0.45, y0 = lo.y + 0.3, H = hi.y - y0, sides = 7;
  for (let t = 0; t < 3; t++) {
    const yb = y0 + H * t * 0.28, yt = t === 2 ? hi.y : yb + H * 0.5, r = R0 * (1 - t * 0.3);
    const apex = L.sv(V(0, yt, 0), V(0, 1, 0), 0, 0, 1, 0.1);
    for (let j = 0; j < sides; j++) { const a = (j / sides) * 6.283 + t, d = V(Math.cos(a), 0, Math.sin(a)); L.sv(d.clone().multiplyScalar(r).setY(yb), d.clone().setY(0.5).normalize(), 0, 0, 0.8, -0.05); }
    for (let j = 0; j < sides; j++) L.tri(apex, apex + 1 + j, apex + 1 + ((j + 1) % sides));
  }
}

/** Returns { wood, leaf } or null when the model is not a tree. */
export function makeFar(geo, K, kind) {
  if (!geo.leaf || !geo.wood) return null;
  const two = K.mat === 'leaf2', L = two ? new LeafGeo2() : new LeafGeo();
  const P = geo.leaf.attributes.position, D = geo.leaf.attributes.aD, Q = geo.leaf.attributes.aQ;
  const lo = V(1e9, 1e9, 1e9), hi = V(-1e9, -1e9, -1e9), pts = [];
  let pad = 0;
  const stride = Math.max(1, Math.floor(P.count / 600));
  for (let i = 0; i < P.count; i++) {
    const p = V(P.getX(i), P.getY(i), P.getZ(i)); lo.min(p); hi.max(p);
    pad = Math.max(pad, Math.abs(Q.getX(i)));
    if (i % stride === 0 && D.getZ(i) !== 19) { p.pal = Math.round(D.getZ(i)); pts.push(p); }
  }
  if (!pts.length) return null;
  if (kind === 'pine') { conifer(L, lo, hi, 5); return { wood: trunk(geo.wood, lo.y + 2, 0.4), leaf: L.build() }; }
  const R = rng(pts.length + 17), big = K.h > 12;
  const cl = kmeans(pts, big ? 7 : 5);
  const C = lo.clone().add(hi).multiplyScalar(0.5), E = hi.clone().sub(lo).multiplyScalar(0.5).max(V(0.5, 0.5, 0.5));
  const bloom = kind === 'blossom', tile = two ? (kind === 'maple' || kind === 'autumn' ? TILE2.mapleFar : TILE2.far) : bloom ? TILE.bloomFar : TILE.leafFar;
  const hang = kind === 'willow';
  for (const { c, r, pal } of cl) {
    L.pal = pal;
    const rx = Math.max(r.x, r.z) + pad * 0.35, ry = r.y + pad * 0.35;
    const gn = c.clone().sub(C).divide(E); if (gn.lengthSq() < 1e-3) gn.set(0, 1, 0); gn.normalize();
    const hgt = (c.y - lo.y) / Math.max(hi.y - lo.y, 0.1);
    for (let i = 0; i < 3; i++) {
      const a = i * 2.1 + R(), d = V(Math.cos(a), i === 0 ? 0.7 : -0.2, Math.sin(a)).normalize();
      const p = c.clone().add(V(d.x * rx * 0.35, d.y * ry * 0.35, d.z * rx * 0.35));
      const n = d.clone().lerp(gn, 0.6); n.y += 0.15; n.normalize();
      const size = Math.max(ry, rx * 0.7) * 2.1;
      L.card(p, n, size, hang ? 0 : R() * 6.283, hang ? TILE2.willowTop : tile, { ph: R(), sw: 0, ao: lerp(0.75, 1, hgt), bias: (hgt - 0.5) * 0.16, bend: hang ? -0.6 : 0.6, aspect: Math.min(1.5, Math.max(0.8, (rx * 2.1) / size)) });
    }
  }
  return { wood: trunk(geo.wood, C.y, big ? 1.6 : 0.6), leaf: L.build() };
}
