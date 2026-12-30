// Sculpting and skinning helpers for tools/bake/golem.mjs, on top of the Onix family's CSG mesher.
import * as THREE from 'three';
import { spread } from '../../src/hd/creatures/families/onix.js';
import { rng, smooth } from '../../src/core.js';
import { V, A3, plane, poly, ell, group, add, cut } from './onix-csg.mjs';

export const mix = (a, b, t, o = [0, 0, 0]) => a.map((v, i) => v + (b[i] - v) * t + o[i]);
export const dir = (a, b) => A3(V(b).sub(V(a)));
export const SOFT = { split: 180, pull: 0, nw: 0, smooth: 6 };

/** Facet planes around an ellipsoid. */
export function facets(c, r, list) {
  return list.map(([x, y, z, k]) => { const d = new THREE.Vector3(x, y, z).normalize(); return plane([c[0] + d.x * r[0] * k, c[1] + d.y * r[1] * k, c[2] + d.z * r[2] * k], [d.x / r[0], d.y / r[1], d.z / r[2]]); });
}
/** A weathered stone: an ellipsoid trimmed by a handful of planes. */
export function stone(c, r, seed, { n = 11, depth = 0.1, soft = 0.04, vary = 0.06 } = {}) {
  const rr = typeof r === 'number' ? [r, r, r] : r, Q = rng(seed * 17 + 5);
  const L = spread(n, seed, 0.3).map((d) => [d.x, d.y, d.z, 1 - depth + (Q() - 0.5) * 2 * vary]);
  return group(add(ell(c, rr.map((v) => v * 1.08))), cut(poly(facets(c, rr, L), soft), soft));
}

/** Maps points in a hand's frame (along, palm, thumb) into model space. */
export function handSpace(wr, H, thumbUp = [0, 1, 0]) {
  const L = V(H.L), P = V(H.P), T = V(H.T), k = H.k;
  if (T.dot(V(thumbUp)) < 0) T.negate();
  const at = (l, p, t) => A3(V(wr).addScaledVector(L, l * k).addScaledVector(P, p * k).addScaledVector(T, t * k));
  return { L, P, T, k, at };
}

/** Eye frame helpers: E(x, y, z) in eye units, T along the top edge. */
export function eyeSpace(at, n, s, quad) {
  const N = V(n).normalize(), R = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), N).normalize(), U = new THREE.Vector3().crossVectors(N, R);
  const E = (x, y, z = 0) => A3(V(at).addScaledVector(R, x * s).addScaledVector(U, y * s).addScaledVector(N, z));
  const [it, ot] = quad, sl = (ot[1] - it[1]) / (ot[0] - it[0]);
  return { E, T: (x, dy = 0, z = 0) => E(x, it[1] + (x - it[0]) * sl + dy, z) };
}

/** Emits a mesh, optionally mirrored across X. fn(i, p, n) -> [aux, weights, paint]. */
export function emit(out, m, fn, sg = 1, M = null) {
  const base = out.n, p = new THREE.Vector3(), n = new THREE.Vector3();
  for (let i = 0; i < m.n; i++) {
    p.fromArray(m.pos, i * 3); n.fromArray(m.nor, i * 3);
    if (M) { p.applyMatrix4(M); n.transformDirection(M); }
    const [aux, w, paint] = fn(i, p, n);
    out.vert([p.x * sg, p.y, p.z], [n.x * sg, n.y, n.z], aux, w, paint);
  }
  for (let t = 0; t < m.idx.length; t += 3) {
    const a = m.idx[t] + base, b = m.idx[t + 1] + base, c = m.idx[t + 2] + base;
    if (sg > 0) out.idx.push(a, b, c); else out.idx.push(a, c, b);
  }
}
export const SIDES = [['L', 1], ['R', -1]];

/** Skin weights along a three-bone limb. `axis` is the direction out of the last joint. */
export function limbWeights(S, names, s, [A, B, C], { e = 0.07, w = 0.05, axis } = {}) {
  const a = V(A), b = V(B), c = V(C), d1 = b.clone().sub(a).normalize(), d2 = c.clone().sub(b).normalize();
  const bis = d1.clone().add(d2).normalize(), bis2 = axis ? d2.clone().add(V(axis)).normalize() : d2;
  const [i1, i2, i3] = names.map((n) => S.idx(n + s)), q = new THREE.Vector3();
  return (p) => {
    const lo = smooth(-e, e, q.subVectors(p, b).dot(bis)), fi = smooth(-w, w, q.subVectors(p, c).dot(bis2)) * lo;
    return [[i1, 1 - lo], [i2, lo - fi], [i3, fi]];
  };
}

/** Explicit curved claw from `a` toward `b`, bending toward `bend`. Returns a mesh. */
export function claw(a, b, r, bend = [0, 0, 0], { ns = 6, nr = 8, flat = 1 } = {}) {
  const A = V(a), B = V(b), M = A.clone().lerp(B, 0.5).add(V(bend));
  const P = (t) => A.clone().lerp(M, t).lerp(M.clone().lerp(B, t), t);
  const D = B.clone().sub(A).normalize();
  let X = new THREE.Vector3().crossVectors(D, Math.abs(D.y) < 0.9 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0)).normalize();
  const pos = [], nor = [], idx = [], s = [];
  const L = A.distanceTo(B);
  for (let i = 0; i <= ns; i++) {
    const t = i / ns, c = P(t), T = P(Math.min(1, t + 0.02)).sub(P(Math.max(0, t - 0.02))).normalize();
    X = X.clone().addScaledVector(T, -X.dot(T)).normalize(); const Y = new THREE.Vector3().crossVectors(T, X);
    const rad = r * Math.pow(1 - t, 0.75) * (t < 0.15 ? 0.8 + t / 0.15 * 0.2 : 1);
    for (let j = 0; j < nr; j++) {
      const an = (j / nr) * Math.PI * 2, o = X.clone().multiplyScalar(Math.cos(an)).addScaledVector(Y, Math.sin(an) * flat);
      const p = c.clone().addScaledVector(o, rad), n = o.clone().normalize().addScaledVector(T, (r / L) * 0.9).normalize();
      pos.push(p.x, p.y, p.z); nor.push(n.x, n.y, n.z); s.push(t);
    }
  }
  for (let i = 0; i < ns; i++) for (let j = 0; j < nr; j++) {
    const p0 = i * nr + j, p1 = i * nr + ((j + 1) % nr), p2 = p0 + nr, p3 = p1 + nr;
    idx.push(p0, p1, p3, p0, p3, p2);
  }
  return { pos, nor, idx, s, n: s.length };
}

/** Bounds around a set of points, padded. */
export function bounds(pts, pad) {
  const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
  for (const p of pts) for (let i = 0; i < 3; i++) { lo[i] = Math.min(lo[i], p[i] - pad); hi[i] = Math.max(hi[i], p[i] + pad); }
  return { lo, hi };
}
