import * as THREE from 'three';
import { rng } from '../../../../core.js';

// Procedural solids for the earth effects. Attribute `aE`: x = bevel edge, y = per-face tint, z = style mask.
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const TAU = Math.PI * 2;
const cache = {};
const once = (k, f) => (cache[k] ||= f());

class Builder {
  constructor() { this.p = []; this.n = []; this.e = []; this.uv = []; this.i = []; }
  v(p, n, e = 0, t = 1, m = 0, u = 0, w = 0) { this.p.push(p.x, p.y, p.z); this.n.push(n.x, n.y, n.z); this.e.push(e, t, m); this.uv.push(u, w); return this.p.length / 3 - 1; }
  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('aE', new THREE.Float32BufferAttribute(this.e, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setIndex(this.i); g.computeBoundingSphere(); return g;
  }
}

// ---------- convex stones ----------
const centroid = (f) => f.reduce((a, p) => a.add(p), V()).multiplyScalar(1 / f.length);
function fnorm(f) { const n = V(); for (let i = 0; i < f.length; i++) { const a = f[i], b = f[(i + 1) % f.length]; n.x += (a.y - b.y) * (a.z + b.z); n.y += (a.z - b.z) * (a.x + b.x); n.z += (a.x - b.x) * (a.y + b.y); } return n.normalize(); }
function box(s) {
  const c = (x, y, z) => V(x * s, y * s, z * s);
  return [[c(1, -1, 1), c(1, -1, -1), c(1, 1, -1), c(1, 1, 1)], [c(-1, -1, -1), c(-1, -1, 1), c(-1, 1, 1), c(-1, 1, -1)], [c(-1, 1, 1), c(1, 1, 1), c(1, 1, -1), c(-1, 1, -1)],
    [c(-1, -1, -1), c(1, -1, -1), c(1, -1, 1), c(-1, -1, 1)], [c(-1, -1, 1), c(1, -1, 1), c(1, 1, 1), c(-1, 1, 1)], [c(1, -1, -1), c(-1, -1, -1), c(-1, 1, -1), c(1, 1, -1)]];
}
function clip(faces, n, d) {
  const out = [], cap = [];
  for (const f of faces) {
    const r = [];
    for (let i = 0; i < f.length; i++) {
      const a = f[i], b = f[(i + 1) % f.length], da = a.dot(n) - d, db = b.dot(n) - d;
      if (da <= 0) r.push(a);
      if ((da < 0 && db > 0) || (da > 0 && db < 0)) { const p = a.clone().lerp(b, da / (da - db)); r.push(p); cap.push(p); } else if (da === 0) cap.push(a);
    }
    if (r.length >= 3) out.push(r);
  }
  const u = []; for (const p of cap) if (!u.some((q) => q.distanceToSquared(p) < 1e-9)) u.push(p);
  if (u.length >= 3) {
    const c = centroid(u), x = u[0].clone().sub(c).normalize(), y = n.clone().cross(x);
    const ang = (p) => { const q = p.clone().sub(c); return Math.atan2(q.dot(y), q.dot(x)); };
    u.sort((p, q) => ang(p) - ang(q)); out.push(u);
  }
  return out;
}
const cutter = (s = 6) => { const o = { f: box(s), cut(x, y, z, d) { o.f = clip(o.f, V(x, y, z).normalize(), d); return o; } }; return o; };

// Inset every face and bridge the gaps with soft bevels that carry the edge highlight.
function emit(B, faces, bevel, off = V(), mask = () => 0) {
  const verts = [], F = [];
  const weld = (p) => { for (let i = 0; i < verts.length; i++) if (verts[i].distanceToSquared(p) < 1e-5) return i; verts.push(p); return verts.length - 1; };
  for (const f of faces) { const ids = f.map(weld).filter((v, i, a) => v !== a[(i + 1) % a.length]); if (ids.length < 3) continue; const pts = ids.map((i) => verts[i]); F.push({ ids, pts, n: fnorm(pts), c: centroid(pts) }); }
  const put = (p, n, e, t) => B.v(p.clone().add(off), n, e, t, mask(p, n));
  const edge = new Map(), corner = new Map();
  F.forEach((f, fi) => {
    const tint = 0.9 + ((fi * 0.618 + 0.3) % 1) * 0.2, k = f.pts.length;
    let minD = 1e9; for (let i = 0; i < k; i++) { const a = f.pts[i], e = f.pts[(i + 1) % k].clone().sub(a).normalize(); minD = Math.min(minD, f.c.clone().sub(a).cross(e).length()); }
    const s = Math.min(0.5, bevel / Math.max(minD, 1e-3));
    f.ins = f.pts.map((p) => p.clone().lerp(f.c, s));
    const ci = put(f.c.clone().addScaledVector(f.n, bevel * 0.2), f.n, 0, tint);
    f.vi = f.ins.map((p) => put(p, f.n.clone().addScaledVector(p.clone().sub(f.c).normalize(), 0.08).normalize(), 0, tint));
    f.bi = f.ins.map((p) => put(p, f.n, 1, tint));
    for (let i = 0; i < k; i++) {
      const j = (i + 1) % k; B.i.push(ci, f.vi[i], f.vi[j]);
      edge.set(f.ids[i] + '_' + f.ids[j], [f, i, j]);
      if (!corner.has(f.ids[i])) corner.set(f.ids[i], []);
      corner.get(f.ids[i]).push([f, i]);
    }
  });
  for (const f of F) for (let i = 0; i < f.ids.length; i++) {
    const j = (i + 1) % f.ids.length, a = f.ids[i], b = f.ids[j]; if (a > b) continue;
    const o = edge.get(b + '_' + a); if (!o) continue; const [g, gi, gj] = o;
    B.i.push(f.bi[j], f.bi[i], g.bi[gj], f.bi[j], g.bi[gj], g.bi[gi]);
  }
  for (const list of corner.values()) {
    if (list.length < 3) continue;
    const n = list.reduce((a, [f]) => a.add(f.n), V()).normalize();
    const c = list.reduce((a, [f, i]) => a.add(f.ins[i]), V()).multiplyScalar(1 / list.length);
    const x = list[0][0].ins[list[0][1]].clone().sub(c).normalize(), y = n.clone().cross(x);
    const ang = ([f, i]) => { const d = f.ins[i].clone().sub(c); return Math.atan2(d.dot(y), d.dot(x)); };
    list.sort((p, q) => ang(p) - ang(q));
    for (let i = 1; i < list.length - 1; i++) B.i.push(list[0][0].bi[list[0][1]], list[i][0].bi[list[i][1]], list[i + 1][0].bi[list[i + 1][1]]);
  }
}

function lump(R, sx, sy, sz, n = 13) {
  const c = cutter(3);
  for (let i = 0; i < n; i++) {
    const y = 1 - ((i + 0.5) / n) * 2, r = Math.sqrt(1 - y * y), a = i * 2.39996 + R() * 0.7;
    const d = V(Math.cos(a) * r + (R() - 0.5) * 0.3, y + (R() - 0.5) * 0.3, Math.sin(a) * r + (R() - 0.5) * 0.3).normalize();
    const e = Math.sqrt((d.x * sx) ** 2 + (d.y * sy) ** 2 + (d.z * sz) ** 2), b = Math.abs(d.x * sx) + Math.abs(d.y * sy) + Math.abs(d.z * sz);
    c.cut(d.x, d.y, d.z, (e * 0.75 + b * 0.25) * (0.8 + R() * 0.14));
  }
  return c.f;
}

// Prism around Y from y0 to y1. sides with radius r, taper leans the walls in.
function prism(R, { r = 0.5, rx = 1, rz = 1, y0 = 0, y1 = 3, sides = 6, taper = 0.08, tip = 0.5, tipCuts = 3, jit = 0.15, flat = 0 }) {
  const c = cutter(Math.max(8, y1 + 2)), a0 = R() * TAU;
  c.cut(0, -1, 0, -y0);
  for (let i = 0; i < sides; i++) {
    const a = a0 + (i / sides) * TAU + (R() - 0.5) * jit * 2, n = V(Math.cos(a) / rx, taper + (R() - 0.5) * jit * 0.3, Math.sin(a) / rz);
    const l = n.length(); n.divideScalar(l);
    c.f = clip(c.f, n, (r * (1 + (R() - 0.5) * jit)) / l + n.y * y0);
  }
  if (flat) c.cut((R() - 0.5) * flat, 1, (R() - 0.5) * flat, y1);
  for (let i = 0; i < tipCuts; i++) {
    const a = a0 + (i / tipCuts) * TAU + R() * 0.8, n = V(Math.cos(a) * tip, 1, Math.sin(a) * tip).normalize();
    c.f = clip(c.f, n, n.y * (y1 - R() * r * 0.25) + (flat ? r * 0.35 * tip : 0));
  }
  return c.f;
}

// ---------- smooth lathed shapes ----------
// Spine curve fn(t)->V with radius rad(t, a). uv.x around, uv.y along.
function lathe(B, nu, nv, spine, rad, { sx = 1, sz = 1, mask = (t) => t, edge = () => 0, ref = V(0, 0, 1) } = {}) {
  const P = [], C = [];
  for (let j = 0; j <= nv; j++) {
    const t = j / nv, c = spine(t), T = spine(Math.min(1, t + 0.01)).sub(spine(Math.max(0, t - 0.01))).normalize();
    const X = ref.clone().cross(T).normalize(), Z = T.clone().cross(X);
    C.push(c);
    for (let i = 0; i <= nu; i++) { const a = (i / nu) * TAU, r = rad(t, a); P.push(c.clone().addScaledVector(X, Math.cos(a) * r * sx).addScaledVector(Z, Math.sin(a) * r * sz)); }
  }
  const base = B.p.length / 3, at = (i, j) => P[Math.max(0, Math.min(nv, j)) * (nu + 1) + ((i + nu) % nu)];
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
    const du = at(i + 1, j).clone().sub(at(i - 1, j)), dv = at(i, j + 1).clone().sub(at(i, j - 1));
    let n = du.cross(dv); const out = at(i, j).clone().sub(C[j]);
    if (n.lengthSq() < 1e-12) n = j ? C[j].clone().sub(C[j - 1]) : C[0].clone().sub(C[1]);
    else if (n.dot(out) < 0) n.negate();
    n.normalize();
    B.v(at(i, j), n, edge(j / nv, (i / nu) * TAU), 1, mask(j / nv), i / nu, j / nv);
  }
  // winding: check first quad
  const a0 = at(0, 1), b0 = at(1, 1), c0 = at(0, 2), flip = b0.clone().sub(a0).cross(c0.clone().sub(a0)).dot(a0.clone().sub(C[1])) < 0;
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = base + j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1; if (flip) B.i.push(a, c, b, b, c, d); else B.i.push(a, b, c, b, d, c); }
  return B;
}

function blob(seed, detail = 2, amp = 0.16) {
  const R = rng(seed), g = new THREE.SphereGeometry(1, detail * 10, detail * 7), B = new Builder(), pos = g.attributes.position, uv = g.attributes.uv;
  const L = Array.from({ length: 6 }, () => [V(R() - 0.5, R() - 0.5, R() - 0.5).normalize(), (R() - 0.3) * amp * 2]);
  const f = (d) => { let s = 1; for (const [l, a] of L) s += a * Math.max(0, d.dot(l)) ** 4; return s; };
  for (let i = 0; i < pos.count; i++) { const d = V().fromBufferAttribute(pos, i).normalize(); B.v(d.clone().multiplyScalar(f(d)), d, 0, 1, d.y * 0.5 + 0.5, uv.getX(i), uv.getY(i)); }
  B.i = Array.from(g.index.array); g.dispose();
  const out = B.build(); out.computeVertexNormals();
  // re-weld seam normals
  const n = out.attributes.normal, p = out.attributes.position, m = new Map();
  for (let i = 0; i < p.count; i++) { const k = `${p.getX(i).toFixed(3)},${p.getY(i).toFixed(3)},${p.getZ(i).toFixed(3)}`; (m.get(k) || m.set(k, []).get(k)).push(i); }
  for (const l of m.values()) { const s = V(); for (const i of l) s.add(V().fromBufferAttribute(n, i)); s.normalize(); for (const i of l) n.setXYZ(i, s.x, s.y, s.z); }
  return out;
}

export const SHAPES = {
  // centered boulders, radius ~1
  rock0: () => once('rock0', () => { const B = new Builder(); emit(B, lump(rng(11), 1.1, 0.95, 1), 0.13); return B.build(); }),
  rock1: () => once('rock1', () => { const B = new Builder(); emit(B, lump(rng(23), 1.2, 0.85, 0.95, 11), 0.13); return B.build(); }),
  rock2: () => once('rock2', () => { const B = new Builder(); emit(B, lump(rng(37), 0.95, 1.1, 1.05, 15), 0.12); return B.build(); }),
  chip: () => once('chip', () => { const B = new Builder(); emit(B, lump(rng(5), 1.1, 0.95, 1, 9), 0.16); return B.build(); }),
  // Tomb monolith: authored 1.3 wide, 3.4 tall, base sunk to -0.6. Mask marks the carved band.
  tomb: () => once('tomb', () => {
    const R = rng(71), B = new Builder();
    emit(B, prism(R, { r: 0.72, rx: 1.3, rz: 0.85, y0: -0.8, y1: 3.3, sides: 6, taper: 0.09, tip: 0.75, tipCuts: 3, jit: 0.2, flat: 0.5 }), 0.11, V(), () => 1);
    emit(B, prism(R, { r: 0.36, y0: -0.6, y1: 1.3, sides: 5, taper: 0.12, tip: 0.9, tipCuts: 3 }), 0.07, V(0.85, 0, 0.15));
    emit(B, lump(R, 0.45, 0.35, 0.4, 9), 0.06, V(-0.9, 0.1, -0.2));
    return B.build();
  }),
  // Jagged spire: authored 1 wide, 3 tall.
  spire: () => once('spire', () => {
    const R = rng(91), B = new Builder();
    emit(B, prism(R, { r: 0.55, y0: -0.8, y1: 3.2, sides: 5, taper: 0.1, tip: 1.9, tipCuts: 3, jit: 0.25 }), 0.08);
    emit(B, prism(R, { r: 0.32, y0: -0.6, y1: 1.5, sides: 5, taper: 0.1, tip: 1.6, tipCuts: 3, jit: 0.25 }), 0.06, V(0.5, 0, 0.2));
    return B.build();
  }),
  // Broken ground plate: top at y=0, radius ~1, 0.7 deep. Mask = top surface.
  slab: () => once('slab', () => {
    const R = rng(13), B = new Builder(), c = cutter(3);
    c.cut(0.04, 1, 0.03, 0); c.cut(0.1, -1, 0, 0.75);
    for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU + (R() - 0.5) * 0.5; c.cut(Math.cos(a), -0.25 - R() * 0.2, Math.sin(a), 0.85 + R() * 0.25); }
    emit(B, c.f, 0.08, V(), (p, n) => (n.y > 0.8 ? 1 : 0));
    return B.build();
  }),
  mud: () => once('mud', () => blob(3, 2, 0.14)),
  mudLo: () => once('mudLo', () => blob(8, 1, 0.12)),
  // Fang: base at origin, tip at y=1, curving toward +x.
  fang: () => once('fang', () => lathe(new Builder(), 12, 12, (t) => V(0.22 * t * t, t, 0), (t) => 0.2 * Math.pow(1 - t, 0.85) * (0.85 + 0.15 * Math.sin(Math.min(1, t * 4) * 1.57))).build()),
  // Steel talon: base at origin, tip near (0.45, 1, 0); flattened in z with a sharp spine.
  talon: () => once('talon', () => lathe(new Builder(), 8, 16, (t) => V(0.5 * t * t - 0.1 * t, t, 0), (t) => 0.17 * Math.pow(1 - t, 0.75) * Math.min(1, 0.55 + t * 3), { sz: 0.38, edge: (t, a) => Math.pow(Math.abs(Math.cos(a)), 12) }).build()),
};
