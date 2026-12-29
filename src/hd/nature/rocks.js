import * as THREE from 'three';
import { rng, lerp, smooth } from '../../core.js';
import { SolidGeo, V, lin } from './geo.js';

// Convex polytope as a list of faces (arrays of Vector3, CCW seen from outside).
function box(s) {
  const c = (x, y, z) => V(x * s, y * s, z * s);
  return [
    [c(1, -1, 1), c(1, -1, -1), c(1, 1, -1), c(1, 1, 1)], [c(-1, -1, -1), c(-1, -1, 1), c(-1, 1, 1), c(-1, 1, -1)],
    [c(-1, 1, 1), c(1, 1, 1), c(1, 1, -1), c(-1, 1, -1)], [c(-1, -1, -1), c(1, -1, -1), c(1, -1, 1), c(-1, -1, 1)],
    [c(-1, -1, 1), c(1, -1, 1), c(1, 1, 1), c(-1, 1, 1)], [c(1, -1, -1), c(-1, -1, -1), c(-1, 1, -1), c(1, 1, -1)],
  ];
}
function clip(faces, n, d) {
  const out = [], cap = [];
  for (const f of faces) {
    const r = [];
    for (let i = 0; i < f.length; i++) {
      const a = f[i], b = f[(i + 1) % f.length], da = a.dot(n) - d, db = b.dot(n) - d;
      if (da <= 0) r.push(a);
      if ((da < 0 && db > 0) || (da > 0 && db < 0)) { const p = a.clone().lerp(b, da / (da - db)); r.push(p); cap.push(p); }
      else if (da === 0) cap.push(a);
    }
    if (r.length >= 3) out.push(r);
  }
  const u = []; for (const p of cap) if (!u.some((q) => q.distanceToSquared(p) < 1e-10)) u.push(p);
  if (u.length >= 3) {
    const c = centroid(u), x = u[0].clone().sub(c).normalize(), y = n.clone().cross(x);
    u.sort((p, q) => Math.atan2(p.clone().sub(c).dot(y), p.clone().sub(c).dot(x)) - Math.atan2(q.clone().sub(c).dot(y), q.clone().sub(c).dot(x)));
    out.push(u);
  }
  return out;
}
const clamp01 = (v) => Math.max(0, Math.min(1, v));
const centroid = (f) => f.reduce((a, p) => a.add(p), V()).multiplyScalar(1 / f.length);
function fnorm(f) { const n = V(); for (let i = 0; i < f.length; i++) { const a = f[i], b = f[(i + 1) % f.length]; n.x += (a.y - b.y) * (a.z + b.z); n.y += (a.z - b.z) * (a.x + b.x); n.z += (a.x - b.x) * (a.y + b.y); } return n.normalize(); }

// Emit a beveled stone. Each face is inset; gaps become rounded bevels.
function emit(G, faces, { bevel, col, M, moss, ground, lod }) {
  // weld
  const verts = [];
  const weld = (p) => { for (let i = 0; i < verts.length; i++) if (verts[i].distanceToSquared(p) < 4e-6) return i; verts.push(p); return verts.length - 1; };
  const F = [];
  for (const f of faces) {
    let ids = f.map(weld).filter((v, i, a) => v !== a[(i + 1) % a.length]);
    if (ids.length < 3) continue;
    const pts = ids.map((i) => verts[i]);
    F.push({ ids, pts, n: fnorm(pts), c: centroid(pts) });
  }
  const nm = new THREE.Matrix3().getNormalMatrix(M);
  const tp = (p) => p.clone().applyMatrix4(M), tn = (n) => n.clone().applyMatrix3(nm).normalize();
  let topY = -1e9; for (const v of verts) topY = Math.max(topY, tp(v).y);
  const sc = M.getMaxScaleOnAxis();
  // smooth up-ness per polytope corner drives the moss cap, so it doesn't streak along bevels
  const up = verts.map(() => V()); for (const f of F) for (const i of f.ids) up[i].add(f.n);
  const cap = verts.map((v, i) => { const w = tp(v); return clamp01(tn(up[i]).y * 0.8 + 0.5 - (topY - w.y) / sc * 0.9); });
  const put = (p, n, e, tint, m) => { const w = tp(p); const ao = lerp(0.35, 1, smooth(ground - 0.1, ground + 0.5 * sc, w.y)); return G.v(w, tn(n), 0, 0, col.map((c) => c * tint), [e, ao, moss, m]); };
  const corner = new Map(), edge = new Map();
  F.forEach((f, fi) => {
    f.tint = 0.92 + ((fi * 0.618) % 1) * 0.16;
    const k = f.pts.length;
    let minD = 1e9; for (let i = 0; i < k; i++) { const a = f.pts[i], b = f.pts[(i + 1) % k]; const e = b.clone().sub(a); const l = e.length(); e.divideScalar(l); minD = Math.min(minD, f.c.clone().sub(a).cross(e).length()); }
    const s = lod ? 0 : Math.min(0.45, bevel / Math.max(minD, 1e-3));
    f.ins = f.pts.map((p) => p.clone().lerp(f.c, s));
    // slight dome so big faces aren't dead flat
    const cc = f.c.clone().addScaledVector(f.n, lod ? 0 : bevel * 0.15);
    const cm = f.ids.reduce((a, i) => a + cap[i], 0) / k;
    const ci = put(cc, f.n, 0, f.tint, clamp01(cm + (tn(f.n).y - 0.5) * 0.4));
    f.vi = f.ins.map((p, i) => put(p, f.n.clone().addScaledVector(p.clone().sub(f.c).normalize(), 0.05).normalize(), 0, f.tint, cap[f.ids[i]]));
    f.bi = f.ins.map((p, i) => put(p, f.n, 1, 1.02, cap[f.ids[i]]));
    for (let i = 0; i < k; i++) {
      const j = (i + 1) % k;
      G.i.push(ci, f.vi[i], f.vi[j]);
      edge.set(f.ids[i] + '_' + f.ids[j], [f, i, j]);
      if (!corner.has(f.ids[i])) corner.set(f.ids[i], []);
      corner.get(f.ids[i]).push([f, i]);
    }
  });
  if (lod) return;
  for (const f of F) for (let i = 0; i < f.ids.length; i++) {
    const j = (i + 1) % f.ids.length, a = f.ids[i], b = f.ids[j];
    if (a > b) continue;
    const o = edge.get(b + '_' + a); if (!o) continue;
    const [g, gi, gj] = o; // g: b->a
    G.i.push(f.bi[j], f.bi[i], g.bi[gj], f.bi[j], g.bi[gj], g.bi[gi]);
  }
  for (const [id, list] of corner) {
    if (list.length < 3) continue;
    const n = list.reduce((a, [f]) => a.add(f.n), V()).normalize();
    const c = list.reduce((a, [f, i]) => a.add(f.ins[i]), V()).multiplyScalar(1 / list.length);
    const x = list[0][0].ins[list[0][1]].clone().sub(c).normalize(), y = n.clone().cross(x);
    const ang = ([f, i]) => { const d = f.ins[i].clone().sub(c); return Math.atan2(d.dot(y), d.dot(x)); };
    list.sort((p, q) => ang(p) - ang(q));
    for (let i = 1; i < list.length - 1; i++) G.i.push(list[0][0].bi[list[0][1]], list[i][0].bi[list[i][1]], list[i + 1][0].bi[list[i + 1][1]]);
  }
}

function stone(R, { sx = 1, sy = 1, sz = 1, cuts = 8, top = 0.8, taper = 0.1 }) {
  let f = box(3);
  const P = (x, y, z, k = 1) => {
    const n = V(x, y, z).normalize();
    // blend of ellipsoid and box support for chunkier forms
    const e = Math.sqrt((n.x * sx) ** 2 + (n.y * sy) ** 2 + (n.z * sz) ** 2), b = Math.abs(n.x * sx) + Math.abs(n.y * sy) + Math.abs(n.z * sz);
    f = clip(f, n, lerp(e, b, 0.35) * k);
  };
  P((R() - 0.5) * 0.5, 1, (R() - 0.5) * 0.5, top);
  P(0, -1, 0, 1.0);
  const sides = 5 + ((R() * 2) | 0), a0 = R() * 6;
  for (let i = 0; i < sides; i++) { const a = a0 + (i / sides) * 6.283 + (R() - 0.5) * 0.6; P(Math.cos(a), taper + (R() - 0.5) * 0.4, Math.sin(a), 0.82 + R() * 0.2); }
  for (let i = 0; i < cuts; i++) { const a = a0 + (i / cuts) * 6.283 + (R() - 0.5) * 0.8; P(Math.cos(a), 0.6 + R() * 1.1, Math.sin(a), 0.78 + R() * 0.14); }
  for (let i = 0; i < 3; i++) { const a = R() * 6.283; P(Math.cos(a), -0.5 - R() * 0.4, Math.sin(a), 0.95); }
  return f;
}

export const N_ROCK = 4, N_BOULDER = 3;
export function makeRock(idx, lod, big = false) {
  const R = rng((big ? 5000 : 4000) + idx * 13), G = new SolidGeo();
  const base = big ? 1.25 : 0.55;
  const col = lin([0xaaa08c, 0xa29c90, 0xb0a48e, 0xa09c92][idx % 4]);
  const add = (x, y, z, s, o, ry = 0, tilt = 0.12) => {
    const f = stone(R, o);
    const M = new THREE.Matrix4().compose(V(x * base, y * base, z * base), new THREE.Quaternion().setFromEuler(new THREE.Euler((R() - 0.5) * tilt * 2, ry, (R() - 0.5) * tilt * 2)), V(s * base, s * base, s * base));
    emit(G, f, { bevel: 0.075, col, M, moss: 0.42, ground: 0, lod });
  };
  if (!big) {
    const shapes = [{ sx: 1.15, sy: 1.0, sz: 0.95 }, { sx: 1.35, sy: 0.75, sz: 1.0, top: 0.75 }, { sx: 0.95, sy: 1.3, sz: 0.85, taper: 0.18 }, { sx: 1.1, sy: 1.05, sz: 1.0 }];
    add(0, 0.4, 0, 1, { ...shapes[idx], cuts: lod ? 4 : 6 });
    if (idx === 3 || idx === 0) add(1.1, 0.12, 0.4, 0.45, { sx: 1.1, sy: 0.9, sz: 1, cuts: 4 }, 1, 0.3);
  } else {
    const shapes = [{ sx: 1.1, sy: 1.2, sz: 0.95 }, { sx: 1.35, sy: 0.95, sz: 1.0 }, { sx: 0.95, sy: 1.45, sz: 0.9, taper: 0.15 }];
    add(0, 0.5, 0, 1, { ...shapes[idx], cuts: lod ? 5 : 7 });
    add(1.0, 0.2, 0.35, 0.62, { sx: 1.1, sy: 1.05, sz: 1, cuts: lod ? 3 : 5 }, 2, 0.25);
    if (!lod) add(-0.75, 0.05, 0.9, 0.36, { sx: 1.2, sy: 0.85, sz: 1, cuts: 4 }, 4, 0.3);
  }
  return { wood: G.build() };
}
export { box, clip, emit, stone };
