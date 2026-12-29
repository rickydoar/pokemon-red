// Onix's boulder segments: explicit faceted stones with rounded bevels and gently domed faces.
import * as THREE from 'three';
import { ConvexHull } from 'three/addons/math/ConvexHull.js';
import { rng } from '../../src/core.js';
import { spread } from '../../src/hd/creatures/families/onix.js';

/** Convex polyhedron bounded by planes [[normal, d]], as shared vertices and polygon faces. */
export function polyhedron(planes) {
  const pts = [], n = planes.length, m = new THREE.Matrix3();
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) for (let k = j + 1; k < n; k++) {
    const [a, da] = planes[i], [b, db] = planes[j], [c, dc] = planes[k];
    m.set(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
    if (Math.abs(m.determinant()) < 1e-4) continue;
    const p = new THREE.Vector3(da, db, dc).applyMatrix3(m.invert());
    if (planes.some(([q, d]) => q.dot(p) - d > 1e-6)) continue;
    if (!pts.some((q) => q.distanceToSquared(p) < 1e-10)) pts.push(p);
  }
  return hullOf(pts);
}

function hullOf(pts) {
  const h = new ConvexHull().setFromPoints(pts), v = [], f = [], map = new Map(), seen = new Set();
  const id = (p) => { if (!map.has(p)) { map.set(p, v.length); v.push(p.clone()); } return map.get(p); };
  for (const f0 of h.faces) {
    if (seen.has(f0)) continue;
    const grp = [f0]; seen.add(f0);
    for (let g = 0; g < grp.length; g++) {
      let e = grp[g].edge;
      do { const o = e.twin.face; if (!seen.has(o) && o.normal.dot(f0.normal) > 0.999) { seen.add(o); grp.push(o); } e = e.next; } while (e !== grp[g].edge);
    }
    const S = new Set(grp), next = new Map();
    for (const fc of grp) { let e = fc.edge; do { if (!S.has(e.twin.face)) next.set(e.twin.vertex, e.vertex); e = e.next; } while (e !== fc.edge); }
    const start = next.keys().next().value, loop = []; let cur = start;
    do { loop.push(id(cur.point)); cur = next.get(cur); } while (cur && cur !== start && loop.length < 100);
    f.push({ v: loop, n: f0.normal.clone() });
  }
  return { v, f };
}

/**
 * Bevels a convex polyhedron. Each face keeps a flat core; two-step chamfers round the edges.
 * dome tilts core normals outward for a softly worn look. wear marks the chamfers.
 */
export function bevel({ v, f }, { width, dome = 0.12, rings = 1, steps = 2 }) {
  const pos = [], nor = [], edge = [], idx = [];
  const emit = (p, n, e) => { pos.push(p.x, p.y, p.z); nor.push(n.x, n.y, n.z); edge.push(e); return edge.length - 1; };
  const P = (i) => new THREE.Vector3(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]);
  const Nn = (i) => new THREE.Vector3(nor[i * 3], nor[i * 3 + 1], nor[i * 3 + 2]);
  const quad = (a, b, c, d) => idx.push(a, b, c, a, c, d);
  const rim = f.map((fc) => {
    const L = fc.v.length, Q = fc.v.map((i) => v[i]), n = fc.n;
    const c = Q.reduce((s, p) => s.add(p), new THREE.Vector3()).multiplyScalar(1 / L);
    let minR = 1e9;
    const en = Q.map((a, i) => { const m = n.clone().cross(Q[(i + 1) % L].clone().sub(a).normalize()).normalize(); minR = Math.min(minR, c.clone().sub(a).dot(m)); return m; });
    const w = Math.min(width, minR * 0.4);
    const ring = Q.map((a, i) => {
      const m0 = en[(i + L - 1) % L], m1 = en[i], bis = m0.clone().add(m1).normalize();
      return a.clone().addScaledVector(bis, w / Math.max(0.4, bis.dot(m1)));
    });
    const nrm = (p, k = 1) => { const o = p.clone().sub(c); const l = o.length() || 1; return n.clone().addScaledVector(o, (dome * k) / Math.max(l, minR)).normalize(); };
    const ids = ring.map((p) => emit(p, nrm(p), 1));
    let prev = ids;
    for (let r = 1; r <= rings; r++) {
      const t = r === 1 ? Math.min(0.45, (width * 1.3) / minR) : 0.6;
      const cur = ring.map((p) => { const q = p.clone().lerp(c, t); return emit(q, nrm(q, 1 - t), 0); });
      for (let i = 0; i < L; i++) { const j = (i + 1) % L; quad(prev[i], prev[j], cur[j], cur[i]); }
      prev = cur;
    }
    const ci = emit(c, n, 0);
    for (let i = 0; i < L; i++) idx.push(prev[i], prev[(i + 1) % L], ci);
    return ids;
  });
  const E = new Map(), key = (a, b) => a * 10000 + b;
  f.forEach((fc, fi) => fc.v.forEach((a, i) => E.set(key(a, fc.v[(i + 1) % fc.v.length]), [fi, i])));
  const around = v.map(() => new Map());
  // point on a quadratic curve between two rim points, pulled toward the original edge
  const mid = (a, b, ctrl, t) => {
    const A = P(a), B = P(b), u = 1 - t;
    const p = A.multiplyScalar(u * u).addScaledVector(ctrl, 2 * u * t).addScaledVector(B, t * t);
    return emit(p, Nn(a).lerp(Nn(b), t).normalize(), 1);
  };
  const strips = new Map();
  for (const [fi, i] of E.values()) {
    const fc = f[fi], L = fc.v.length, a = fc.v[i], j = (i + 1) % L, b = fc.v[j], tw = E.get(key(b, a));
    if (!tw) continue;
    around[a].set(fi, tw[0]);
    if (a > b) continue;
    const [gi, g] = tw, h = (g + 1) % f[gi].v.length;
    // a side: this face's rim[i] -> other face's rim[h]; b side: rim[j] -> other rim[g]
    const ctrl = (x, y, s, e) => { const m = P(x).add(P(y)).multiplyScalar(0.5), d = e.clone().sub(s).normalize(); return s.clone().addScaledVector(d, m.sub(s).dot(d)); };
    const ca = ctrl(rim[fi][i], rim[gi][h], v[a], v[b]), cb = ctrl(rim[fi][j], rim[gi][g], v[a], v[b]);
    const A = [rim[fi][i]], B = [rim[fi][j]];
    for (let s = 1; s < steps; s++) { A.push(mid(rim[fi][i], rim[gi][h], ca, s / steps)); B.push(mid(rim[fi][j], rim[gi][g], cb, s / steps)); }
    A.push(rim[gi][h]); B.push(rim[gi][g]);
    for (let s = 0; s < steps; s++) quad(B[s], A[s], A[s + 1], B[s + 1]);
    strips.set(key(a, fi), A.slice(1, -1)); strips.set(key(b, gi), B.slice(1, -1).reverse());
  }
  around.forEach((nx, vi) => {
    if (nx.size < 3) return;
    const s0 = nx.keys().next().value, loop = []; let cur = s0, guard = 0;
    do { loop.push(rim[cur][f[cur].v.indexOf(vi)], ...(strips.get(key(vi, cur)) || [])); cur = nx.get(cur); } while (cur !== undefined && cur !== s0 && guard++ < 20);
    const c = new THREE.Vector3(), n = new THREE.Vector3();
    for (const i of loop) { c.add(P(i)); n.add(Nn(i)); }
    c.multiplyScalar(1 / loop.length).lerp(v[vi], 0.45);
    const ci = emit(c, n.normalize(), 1);
    for (let i = 0; i < loop.length; i++) idx.push(loop[i], ci, loop[(i + 1) % loop.length]);
  });
  return { pos: new Float32Array(pos), nor: new Float32Array(nor), edge: new Float32Array(edge), idx: new Uint32Array(idx), n: edge.length };
}

/** One boulder around the origin; local +Y runs along the spine. */
export function boulder(r, seed, { n = 16, chips = 2, detail = 1 } = {}) {
  const R = rng(seed * 31 + 7);
  const rad = [r * (1.0 + R() * 0.08), r * (0.94 + R() * 0.06), r * (0.98 + R() * 0.08)];
  const face = (d, k) => {
    const p = new THREE.Vector3(d.x * rad[0] * k, d.y * rad[1] * k, d.z * rad[2] * k), q = new THREE.Vector3(d.x / rad[0], d.y / rad[1], d.z / rad[2]).normalize();
    return [q, q.dot(p)];
  };
  const planes = spread(n, seed, 0.22).map((d) => face(d, 0.96 + (R() - 0.5) * 0.12));
  // flat-ish poles where neighbours meet
  planes.push(face(new THREE.Vector3((R() - 0.5) * 0.3, 1, (R() - 0.5) * 0.3).normalize(), 0.92), face(new THREE.Vector3((R() - 0.5) * 0.3, -1, (R() - 0.5) * 0.3).normalize(), 0.92));
  const a0 = R() * 6.283;
  for (let i = 0; i < chips; i++) {
    const a = a0 + i * 2.6 + R(), d = new THREE.Vector3(Math.cos(a), (R() - 0.5) * 0.9, Math.sin(a)).normalize();
    planes.push(face(d, 0.8 + R() * 0.05));
  }
  let poly = polyhedron(planes);
  // collapse slivers so bevels stay even
  const keep = [];
  for (const p of poly.v) if (!keep.some((q) => q.distanceTo(p) < r * 0.16)) keep.push(p);
  poly = hullOf(keep);
  return bevel(poly, { width: r * 0.11, dome: 0.16, rings: detail > 1 ? 2 : 1, steps: detail ? 2 : 1 });
}
