import * as THREE from 'three';
import { rng, lerp, clamp, smooth, fbm } from '../../../core.js';
import { QUALITY } from '../../shared.js';
import { Kit, rgb, mix, mul, archPts } from '../../town/kit.js';

// Geometry kit shared by the Pewter Gym hall and the rock stadium.
// Vertex channel aS: x = surface kind, y = edge wear, z = chisel detail, w = per-piece seed.

export { Kit, rgb, mix, mul, archPts };
export const Q = QUALITY.k;
export const seg = (n, min = 5) => Math.max(min, Math.round(n * clamp(0.5 + 0.5 * Q, 0.65, 1.15)));
export const KIND = { cut: 0, rock: 1, brick: 2, metal: 3, glow: 4, lava: 5, plain: 6, crystal: 7 };

export const C = {
  stone: 0xaaa49c, stoneWarm: 0xc4a684, stoneLight: 0xd8cfc0, stoneCool: 0x86868f, slate: 0x565868, slateDark: 0x34364a,
  rock: 0xa89888, rockWarm: 0xb89a80, rockCool: 0x8c8a96, rockDark: 0x6e6a78,
  gold: 0xe8b04a, bronze: 0x9a6a40, iron: 0x3e4050, red: 0xb02c34, teal: 0x23788a, ember: 0xff7a28,
};

export function surf(K, col, kind = KIND.cut, detail = 0) { K.c = rgb(col); K.layer = kind; K.sway = 0; K.fx = detail; K.k = 1; K.phase = K.R(); return K; }

export function addMesh(parent, K, mat, cast = false, receive = true) {
  if (!K.n) return null;
  const m = new THREE.Mesh(K.geometry(), mat); m.castShadow = cast; m.receiveShadow = receive; parent.add(m); return m;
}

// ---------------------------------------------------------------- chiseled stones
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
function cube(s) {
  const c = (x, y, z) => V(x * s, y * s, z * s);
  return [[c(1, -1, 1), c(1, -1, -1), c(1, 1, -1), c(1, 1, 1)], [c(-1, -1, -1), c(-1, -1, 1), c(-1, 1, 1), c(-1, 1, -1)],
    [c(-1, 1, 1), c(1, 1, 1), c(1, 1, -1), c(-1, 1, -1)], [c(-1, -1, -1), c(1, -1, -1), c(1, -1, 1), c(-1, -1, 1)],
    [c(-1, -1, 1), c(1, -1, 1), c(1, 1, 1), c(-1, 1, 1)], [c(1, -1, -1), c(-1, -1, -1), c(-1, 1, -1), c(1, 1, -1)]];
}
const centroid = (f) => f.reduce((a, p) => a.add(p), V()).multiplyScalar(1 / f.length);
function clip(faces, n, d) {
  const out = [], cap = [];
  for (const f of faces) {
    const r = [];
    for (let i = 0; i < f.length; i++) {
      const a = f[i], b = f[(i + 1) % f.length], da = a.dot(n) - d, db = b.dot(n) - d;
      if (da <= 0) r.push(a);
      if ((da < 0 && db > 0) || (da > 0 && db < 0)) { const p = a.clone().lerp(b, da / (da - db)); r.push(p); cap.push(p); }
    }
    if (r.length >= 3) out.push(r);
  }
  const u = []; for (const p of cap) if (!u.some((q) => q.distanceToSquared(p) < 1e-10)) u.push(p);
  if (u.length >= 3) {
    const c = centroid(u), x = u[0].clone().sub(c).normalize(), y = n.clone().cross(x);
    const ang = (p) => { const q = p.clone().sub(c); return Math.atan2(q.dot(y), q.dot(x)); };
    u.sort((p, q) => ang(p) - ang(q)); out.push(u);
  }
  return out;
}
function fnorm(f) { const n = V(); for (let i = 0; i < f.length; i++) { const a = f[i], b = f[(i + 1) % f.length]; n.x += (a.y - b.y) * (a.z + b.z); n.y += (a.z - b.z) * (a.x + b.x); n.z += (a.x - b.x) * (a.y + b.y); } return n.normalize(); }

// Unit-sized beveled polytope template, cached and stamped many times.
function template(seed, { sx = 1, sy = 1, sz = 1, cuts = 7, sides = 6, top = 0.85, taper = 0.1, boxy = 0.35, bevel = 0.08, bottom = true, under = 3 }) {
  let f = cube(4); const R = rng(seed);
  const P = (x, y, z, k = 1) => {
    const n = V(x, y, z).normalize();
    const e = Math.hypot(n.x * sx, n.y * sy, n.z * sz), b = Math.abs(n.x * sx) + Math.abs(n.y * sy) + Math.abs(n.z * sz);
    f = clip(f, n, lerp(e, b, boxy) * k);
  };
  P((R() - 0.5) * 0.5, 1, (R() - 0.5) * 0.5, top); P(0, -1, 0, 1);
  const a0 = R() * 6;
  for (let i = 0; i < sides; i++) { const a = a0 + (i / sides) * 6.283 + (R() - 0.5) * 0.6; P(Math.cos(a), taper + (R() - 0.5) * 0.35, Math.sin(a), 0.82 + R() * 0.2); }
  for (let i = 0; i < cuts; i++) { const a = a0 + (i / cuts) * 6.283 + (R() - 0.5) * 0.8; P(Math.cos(a), 0.6 + R() * 1.1, Math.sin(a), 0.8 + R() * 0.14); }
  for (let i = 0; i < under; i++) { const a = R() * 6.283; P(Math.cos(a), -0.5 - R() * 0.4, Math.sin(a), 0.95); }

  const verts = [], weld = (p) => { for (let i = 0; i < verts.length; i++) if (verts[i].distanceToSquared(p) < 4e-6) return i; verts.push(p); return verts.length - 1; };
  const F = [];
  for (const face of f) { const ids = face.map(weld).filter((v, i, a) => v !== a[(i + 1) % a.length]); if (ids.length < 3) continue; const pts = ids.map((i) => verts[i]); F.push({ ids, pts, n: fnorm(pts), c: centroid(pts) }); }
  const out = [], idx = [];
  const put = (p, n, e, t) => { out.push(p.x, p.y, p.z, n.x, n.y, n.z, e, t); return out.length / 8 - 1; };
  const edge = new Map(), corner = new Map();
  F.forEach((q, fi) => {
    const t = 0.9 + ((fi * 0.618) % 1) * 0.2, k = q.pts.length;
    let minD = 1e9; for (let i = 0; i < k; i++) { const a = q.pts[i], e = q.pts[(i + 1) % k].clone().sub(a).normalize(); minD = Math.min(minD, q.c.clone().sub(a).cross(e).length()); }
    const s = Math.min(0.4, bevel / Math.max(minD, 1e-3));
    q.ins = q.pts.map((p) => p.clone().lerp(q.c, s));
    const ci = put(q.c.clone().addScaledVector(q.n, bevel * 0.2), q.n, 0, t);
    const vi = q.ins.map((p) => put(p, q.n.clone().addScaledVector(p.clone().sub(q.c).normalize(), 0.08).normalize(), 0, t));
    q.bi = bevel ? q.ins.map((p) => put(p, q.n, 1, 1.03)) : vi;
    const hide = !bottom && q.n.y < -0.95;
    for (let i = 0; i < k; i++) {
      const j = (i + 1) % k; if (!hide) idx.push(ci, vi[i], vi[j]);
      edge.set(q.ids[i] + '_' + q.ids[j], [q, i, j]);
      (corner.get(q.ids[i]) || corner.set(q.ids[i], []).get(q.ids[i])).push([q, i]);
    }
  });
  if (bevel) {
    for (const q of F) for (let i = 0; i < q.ids.length; i++) {
      const j = (i + 1) % q.ids.length, a = q.ids[i], b = q.ids[j]; if (a > b) continue;
      const o = edge.get(b + '_' + a); if (!o) continue; const [g, gi, gj] = o;
      idx.push(q.bi[j], q.bi[i], g.bi[gj], q.bi[j], g.bi[gj], g.bi[gi]);
    }
    for (const list of corner.values()) {
      if (list.length < 3) continue;
      const n = list.reduce((a, [q]) => a.add(q.n), V()).normalize();
      const c = list.reduce((a, [q, i]) => a.add(q.ins[i]), V()).multiplyScalar(1 / list.length);
      const x = list[0][0].ins[list[0][1]].clone().sub(c).normalize(), y = n.clone().cross(x);
      const ang = ([q, i]) => { const d = q.ins[i].clone().sub(c); return Math.atan2(d.dot(y), d.dot(x)); };
      list.sort((p, q) => ang(p) - ang(q));
      for (let i = 1; i < list.length - 1; i++) idx.push(list[0][0].bi[list[0][1]], list[i][0].bi[list[i][1]], list[i + 1][0].bi[list[i + 1][1]]);
    }
  }
  return { v: Float32Array.from(out), i: idx, sy };
}

const LIB = {};
const SHAPES = {
  boulder: [{ sx: 1.1, sy: 0.95, cuts: 5, boxy: 0.45 }, { sx: 1.35, sy: 0.8, top: 0.75, cuts: 5, boxy: 0.5 }, { sx: 0.95, sy: 1.25, taper: 0.2, cuts: 5, sides: 5, boxy: 0.45 }, { sx: 1.2, sy: 1, sz: 0.85, cuts: 6, boxy: 0.4, top: 0.8 }],
  slab: [{ sx: 1, sy: 2.2, sz: 0.9, sides: 6, cuts: 4, taper: 0.08, boxy: 0.5, bevel: 0.1, top: 0.95, bottom: false, under: 0 },
    { sx: 1.2, sy: 1.8, sz: 1, sides: 5, cuts: 4, taper: 0.12, boxy: 0.5, bevel: 0.1, top: 0.95, bottom: false, under: 0 },
    { sx: 0.9, sy: 2.6, sz: 0.9, sides: 6, cuts: 3, taper: 0.1, boxy: 0.45, bevel: 0.1, top: 0.95, bottom: false, under: 0 },
    { sx: 1.4, sy: 1.4, sz: 1, sides: 6, cuts: 5, taper: 0.1, boxy: 0.5, bevel: 0.1, top: 0.9, bottom: false, under: 0 }],
  spike: [{ sx: 0.8, sy: 3, sz: 0.8, sides: 5, cuts: 4, taper: 0.3, boxy: 0.2, bevel: 0.08, top: 1.2, bottom: false, under: 0 },
    { sx: 0.9, sy: 2.6, sz: 0.8, sides: 6, cuts: 4, taper: 0.35, boxy: 0.2, bevel: 0.08, top: 1.2, bottom: false, under: 0 }],
  pebble: [{ cuts: 3, sides: 5, bevel: 0, under: 1 }, { sx: 1.3, sy: 0.7, cuts: 3, sides: 5, bevel: 0, under: 1 }],
};
function lib(kind) { return (LIB[kind] ||= SHAPES[kind].map((o, i) => template(kind.length * 977 + i * 31, o))); }

/** Stamp a template centered at the current origin. ao(y) darkens by local height. */
function stamp(K, T, ao) {
  const base = K.n, v = T.v, s0 = K.sway;
  for (let i = 0; i < v.length; i += 8) { K.sway = v[i + 6]; K.v(v[i], v[i + 1], v[i + 2], v[i + 3], v[i + 4], v[i + 5], 0, 0, v[i + 7] * ao(v[i + 1] / T.sy)); }
  for (let i = 0; i < T.i.length; i += 3) K.tri(base + T.i[i], base + T.i[i + 1], base + T.i[i + 2]);
  K.sway = s0;
}

/** Chunky boulder of radius r and height h resting on (x,y,z). */
export function boulder(K, x, y, z, r, h = r * 1.4, col = C.rock, o = {}) {
  const R = K.R, L = lib(r < 0.35 || o.lo ? 'pebble' : 'boulder'), T = L[Math.floor(R() * L.length)];
  surf(K, K.vary(col, 0.07, 0.04), o.kind ?? KIND.rock, o.detail ?? 0.45);
  const sy = (h / 1.5) / T.sy, t = o.tilt ?? 0.15;
  K.push(x, y + (o.center ? 0 : h * 0.36), z, o.ry ?? R() * 6.28, o.rx ?? (R() - 0.5) * t * 2, o.rz ?? (R() - 0.5) * t * 2, [r, sy, r * (o.flat ?? 1)]);
  const k0 = o.k0 ?? 0.55, k1 = o.k1 ?? 1.05;
  stamp(K, T, (u) => lerp(k0, k1, smooth(-0.6, 0.3, u)));
  K.pop();
}

/** Tall chiseled column standing on y. */
export function column(K, x, y, z, r, h, col = C.rock, o = {}) {
  const R = K.R, L = lib(o.spike ? 'spike' : 'slab'), T = L[Math.floor(R() * L.length)];
  surf(K, K.vary(col, 0.08, 0.05), o.kind ?? KIND.rock, o.detail ?? 1);
  const sy = h / (1.9 * T.sy);
  K.push(x, y + h * 0.5, z, o.ry ?? R() * 6.28, o.rx || 0, o.rz || 0, [r, sy, r * (o.flat ?? 1)]);
  const k0 = o.k0 ?? 0.55, k1 = o.k1 ?? 1.08;
  stamp(K, T, (u) => lerp(k0, k1, smooth(-1, 0.6, u)));
  K.pop();
}

/** A cluster: one dominant mass with shoulders and scree. */
export function cluster(K, x, y, z, r, h, col = C.rock, n = 3) {
  boulder(K, x, y, z, r, h, col);
  const a0 = K.R() * 6.28;
  for (let i = 0; i < n; i++) {
    const a = a0 + i * 2.3, s = r * (0.62 - i * 0.14), d = r * (0.95 + i * 0.1);
    boulder(K, x + Math.cos(a) * d, y, z + Math.sin(a) * d, s, s * 1.4, col, { tilt: 0.25 });
  }
}

/** Stratified stack of chiseled blocks. */
export function stack(K, x, y, z, r, h, col = C.rock, o = {}) {
  const R = K.R, n = clamp(Math.round(h / (r * 3.2)), 1, 4);
  if (n === 1) return column(K, x, y, z, r, h, col, o);
  let yy = y, ox = 0, oz = 0;
  for (let i = 0; i < n; i++) {
    const t = i / n, hh = (h / n) * (i === n - 1 ? 1 : 1.15), rr = r * (1 - t * 0.35) * (0.92 + R() * 0.16);
    column(K, x + ox, yy, z + oz, rr, hh, col, { ...o, k0: lerp(o.k0 ?? 0.55, 0.85, t), k1: lerp(0.95, o.k1 ?? 1.08, t) });
    yy += h / n; ox += (R() - 0.5) * r * 0.3; oz += (R() - 0.5) * r * 0.3;
  }
}

/** Formation of stepped columns. */
export function crag(K, x, y, z, r, h, col = C.rock, o = {}) {
  const R = K.R, n = o.n ?? 4;
  stack(K, x, y, z, r * 0.62, h, col, o);
  const a0 = R() * 6.28;
  for (let i = 0; i < n; i++) {
    const a = a0 + (i / n) * 6.28 + R() * 0.6, d = r * (0.45 + R() * 0.2);
    stack(K, x + Math.cos(a) * d, y, z + Math.sin(a) * d, r * (0.35 + R() * 0.2), h * (0.35 + R() * 0.45), col, o);
  }
}

// ---------------------------------------------------------------- lofts and surfaces
/** Loft an irregular chamfered outline through rings [{y, s, x, z, k}]. */
export function loft(K, ol, rings, o = {}) {
  const n = ol.length, ch = o.chamfer ?? 0.14, pts = [];
  for (let i = 0; i < n; i++) { const a = ol[(i + n - 1) % n], b = ol[i], c = ol[(i + 1) % n]; pts.push([lerp(b[0], a[0], ch), lerp(b[1], a[1], ch)], [lerp(b[0], c[0], ch), lerp(b[1], c[1], ch)]); }
  pts.push(pts[0]);
  const G = rings.map((r) => pts.map((p) => [p[0] * r.s + (r.x || 0), r.y, p[1] * r.s + (r.z || 0), r.k ?? 1]));
  facets(K, G, (p, i, j) => [rings[j].x || 0, p[1], rings[j].z || 0], o.fold ?? 0.8, (i) => (i % 2 === 0 ? 1 : 0));
  if (o.cap !== false) {
    const top = G[G.length - 1], r = rings[rings.length - 1];
    K.face(top.slice(0, -1).map((p) => [p[0], p[1], p[2]]), [0, 1, 0], r.k ?? 1);
  }
}
export const ngon = (n, rot = 0) => Array.from({ length: n }, (_, i) => [Math.cos(rot + (i / n) * 6.2832), Math.sin(rot + (i / n) * 6.2832)]);

/** Grid of [x,y,z,k] with per-quad normals smoothed across gentle folds. */
export function facets(K, G, inside, fold = 0.8, edge) {
  const nv = G.length - 1, nu = G[0].length - 1, N = [];
  let sign = 0;
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
    const a = G[j][i], b = G[j][i + 1], c = G[j + 1][i + 1], d = G[j + 1][i];
    const ux = c[0] - a[0], uy = c[1] - a[1], uz = c[2] - a[2], vx = d[0] - b[0], vy = d[1] - b[1], vz = d[2] - b[2];
    const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx, l = Math.hypot(x, y, z) || 1;
    const o = inside(a, i, j); sign += (x * (a[0] - o[0]) + y * (a[1] - o[1]) + z * (a[2] - o[2])) / l;
    N.push([x / l, y / l, z / l]);
  }
  if (sign < 0) for (const n of N) { n[0] = -n[0]; n[1] = -n[1]; n[2] = -n[2]; }
  const s0 = K.sway;
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
    const n = N[j * nu + i], ids = [];
    if (edge) K.sway = edge(i, j);
    for (const [di, dj] of [[0, 0], [1, 0], [1, 1], [0, 1]]) {
      let x = 0, y = 0, z = 0;
      for (let b = dj - 1; b <= dj; b++) for (let a = di - 1; a <= di; a++) {
        const ii = i + a, jj = j + b; if (ii < 0 || jj < 0 || ii >= nu || jj >= nv) continue;
        const q = N[jj * nu + ii]; if (n[0] * q[0] + n[1] * q[1] + n[2] * q[2] > fold) { x += q[0]; y += q[1]; z += q[2]; }
      }
      if (x === 0 && y === 0 && z === 0) { [x, y, z] = n; if (x === 0 && y === 0 && z === 0) y = 1; }
      const p = G[j + dj][i + di]; ids.push(K.v(p[0], p[1], p[2], x, y, z, 0, 0, p[3] ?? 1));
    }
    K.quad(...ids);
  }
  K.sway = s0;
}

/** Sculpted cliff of buttresses. path(u) -> {x,z,nx,nz,h}; n points out of the face. */
export function cliff(K, path, { len = 100, y0 = 0, col = C.rock, col2 = C.rockWarm, depth = 4, lean = 0.08, seed = 1, cap = 10, jag = 0.2, k0 = 0.55 } = {}) {
  const R = rng(seed);
  surf(K, col, KIND.rock, 1);
  for (let u = 0; u < len;) {
    const w = depth * (1.4 + R() * 2.2), a = u / len, b = Math.min(1, (u + w) / len); u += w;
    const o = (R() - 0.4) * depth * 1.6, tilt = (R() - 0.5) * depth * 1.6, H = path((a + b) / 2).h * (1 + (R() - 0.5) * jag), k = 0.82 + R() * 0.3, sl = (R() - 0.5) * w * 0.4;
    const m = 4, ridge = 0.3 + R() * 0.4, prof = [[0, 1.3, k0], [0.18, 0.5, lerp(k0, 1, 0.6)]];
    for (const L of [0.4, 0.72]) { const l = L + (R() - 0.5) * 0.16; prof.push([l, 0.25, 1.0], [l + 0.025, -0.45, 1.08], [l + 0.06, -0.5, 0.72]); }
    prof.push([0.95, -0.7, 1.05], [1, -1.3, 1.1], [1.01, -1.3 - cap / depth, 1], [0.3, -1.6 - cap / depth, 0.7]);
    const S = Array.from({ length: m + 3 }, (_, i) => path(lerp(a, b, clamp((i - 1) / m, 0, 1))));
    const G = prof.map(([v, po, pk]) => S.map((s, i) => {
      const f = clamp((i - 1) / m, 0, 1), edge = i === 0 || i === m + 2;
      const wedge = (f < ridge ? f / ridge : (1 - f) / (1 - ridge)) * depth * 0.7;
      const off = o + tilt * (f - 0.5) + po * depth * (po < -1.5 ? 1 : 0.6) + wedge - lean * v * H - (edge ? depth * 3 : 0)
        + (fbm(s.x * 0.1 + v * 2 + seed, s.z * 0.1 + v, 2) - 0.5) * depth * 0.8;
      return [s.x + s.nx * off, y0 + v * H + (f - 0.5) * sl * v, s.z + s.nz * off, pk * k];
    }));
    K.c = mix(col, col2, R());
    facets(K, G, (p, i, j) => (j >= prof.length - 3 ? [p[0] - S[i].nx * 0.3, p[1] - 1, p[2] - S[i].nz * 0.3] : [p[0] - S[i].nx, p[1] - 0.5, p[2] - S[i].nz]), 0.85);
  }
}

/** Irregular rock tube for natural arches. */
export function rockTube(K, pts, rad, col = C.rock, { n = 10, seed = 3, flat = 1 } = {}) {
  surf(K, col, KIND.rock, 1);
  const R = rng(seed), cur = new THREE.CatmullRomCurve3(pts.map((p) => V(...p)));
  const M = pts.length * 5, fr = cur.computeFrenetFrames(M, false), P = cur.getSpacedPoints(M);
  const jit = Array.from({ length: n }, () => 0.85 + R() * 0.3);
  const G = P.map((c, j) => Array.from({ length: n + 1 }, (_, i) => {
    const a = ((i % n) / n) * 6.2832, t = j / M, r = rad(t) * jit[i % n] * (0.85 + 0.3 * fbm(t * 8 + seed, (i % n) * 0.7, 2));
    const d = fr.normals[j].clone().multiplyScalar(Math.cos(a) * r).addScaledVector(fr.binormals[j], Math.sin(a) * r * flat);
    return [c.x + d.x, c.y + d.y, c.z + d.z, 0.65 + 0.4 * clamp(d.y / r + 0.5, 0, 1)];
  }));
  facets(K, G, (p, i, j) => P[j].toArray(), 0.75);
}

export function crystals(K, x, y, z, s, col = 0xffb347, n = 5) {
  const R = K.R, ol = ngon(6);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * 6.283 + R(), d = i ? s * 0.3 : 0, h = s * (i ? 0.5 + R() * 0.6 : 1.4), r = h * 0.17;
    surf(K, K.vary(col, 0.15), KIND.crystal);
    K.push(x + Math.cos(a) * d, y - r * 0.5, z + Math.sin(a) * d, -a, 0, i ? -0.3 - R() * 0.4 : 0.08);
    loft(K, ol, [{ y: 0, s: r * 0.8, k: 0.35 }, { y: h * 0.72, s: r, k: 1 }, { y: h, s: r * 0.04, k: 1.4 }], { fold: 0.999, chamfer: 0.08, cap: false });
    K.pop();
  }
}

// ---------------------------------------------------------------- carved pieces
export const oct = (r, y = 0, rot = Math.PI / 8) => ngon(8, rot).map(([a, b]) => [a * r, y + b * r]);

/** The Boulder Badge: a faceted octagon in the XY plane facing +Z. */
export function emblem(K, x, y, z, r, { face = 0xb8b6c0, rim = C.gold, kind = KIND.cut } = {}) {
  K.push(x, y, z);
  surf(K, rim, KIND.metal); K.extrude(oct(r * 1.14), -r * 0.12, r * 0.12, { b: r * 0.05, back: false, smooth: 1.1 });
  surf(K, face, kind);
  const O = oct(r), I = oct(r * 0.56);
  for (let i = 0; i < 8; i++) {
    const a = O[i], b = O[(i + 1) % 8], c = I[(i + 1) % 8], d = I[i], mx = (a[0] + b[0]) / 2 / r, my = (a[1] + b[1]) / 2 / r;
    K.face([[a[0], a[1], r * 0.12], [b[0], b[1], r * 0.12], [c[0], c[1], r * 0.34], [d[0], d[1], r * 0.34]], [mx * 0.6, my * 0.6, 0.8], 0.8 + 0.32 * (my * 0.8 - mx * 0.5));
  }
  K.face(I.map((p) => [p[0], p[1], r * 0.34]), [0, 0, 1], 1.08);
  K.pop();
}

/** Octagonal carved column with plinth, banded shaft and capital. */
export function pillar(K, x, y, z, r, h, { col = C.stone, trim = C.stoneLight, base = C.slate, gold = true } = {}) {
  K.push(x, y, z);
  const b = r * 0.1, o = { a0: Math.PI / 8, crease: 0.95 };
  surf(K, base); K.box(0, r * 0.35, 0, r * 2.7, r * 0.7, r * 2.7, { b, ao: 0.3, skip: 'y' });
  surf(K, trim); K.lathe(0, r * 0.7, 0, [[r * 1.3, 0, 0.85], [r * 1.3, r * 0.25], [r * 1.08, r * 0.45]], 8, o);
  const y0 = r * 1.1, y1 = h - r * 1.1, drums = Math.max(1, Math.round((y1 - y0) / (r * 3.2))), dh = (y1 - y0) / drums;
  for (let i = 0; i < drums; i++) {
    const ra = r * (1 - 0.1 * (i / drums)), rb = r * (1 - 0.1 * ((i + 1) / drums));
    surf(K, K.vary(col, 0.05)); K.lathe(0, y0 + i * dh, 0, [[ra * 0.96, 0, i ? 0.85 : 0.75], [ra, b, i ? 0.95 : 0.8], [rb, dh - b], [rb * 0.96, dh]], 8, o);
  }
  if (gold) { surf(K, C.gold, KIND.metal); K.lathe(0, y1 - r * 0.5, 0, [[r * 0.9, 0], [r * 1.0, r * 0.05], [r * 1.0, r * 0.3], [r * 0.9, r * 0.35]], 8, o); K.lathe(0, y0 + r * 0.1, 0, [[r, 0], [r * 1.08, r * 0.05], [r * 1.08, r * 0.3], [r, r * 0.35]], 8, o); }
  surf(K, trim); K.lathe(0, y1, 0, [[r * 0.9, 0, 0.8], [r * 1.35, r * 0.5], [r * 1.35, r * 0.6]], 8, o);
  surf(K, base); K.box(0, h - r * 0.25, 0, r * 2.8, r * 0.5, r * 2.8, { b });
  K.pop();
}

/** Brazier: stone pedestal and bronze bowl. Returns the flame anchor in world space. */
export function brazier(K, x, y, z, s = 1, h = 1.3) {
  K.push(x, y, z, 0.39, 0, 0, s);
  const o = { crease: 0.9 };
  surf(K, C.slate); K.lathe(0, 0, 0, [[0.55, 0, 0.7], [0.55, 0.16], [0.48, 0.22], [0.34, 0.24]], 8, o);
  surf(K, C.stone); K.lathe(0, 0, 0, [[0.33, 0.22, 0.8], [0.24, Math.max(0.3, h * 0.55)], [0.3, h - 0.08], [0.38, h - 0.04], [0.38, h]], 8, o);
  if (h > 0.8) { surf(K, C.gold, KIND.metal); K.lathe(0, 0, 0, [[0.25, h * 0.55], [0.3, h * 0.55 + 0.03], [0.3, h * 0.55 + 0.1], [0.25, h * 0.55 + 0.13]], 8, o); }
  surf(K, C.iron, KIND.metal);
  const sg = seg(14, 10);
  K.lathe(0, h, 0, [[0.2, -0.02, 0.7], [0.42, 0.06], [0.6, 0.2], [0.68, 0.36], [0.6, 0.38], [0.5, 0.26, 0.6]], sg);
  surf(K, C.gold, KIND.metal); K.lathe(0, h, 0, [[0.65, 0.3], [0.72, 0.33], [0.72, 0.4], [0.64, 0.41]], sg);
  for (let i = 0; i < 6; i++) { const a = i * 1.0472; K.rod([Math.cos(a) * 0.66, h + 0.36, Math.sin(a) * 0.66], [Math.cos(a) * 0.76, h + 0.64, Math.sin(a) * 0.76], 0.05, 0.015, 5); }
  surf(K, C.ember, KIND.lava); K.lathe(0, h, 0, [[0.56, 0.28], [0.35, 0.4], [0, 0.44]], sg);
  const w = K.world(0, h + 0.34, 0);
  K.pop();
  return { x: w.x, y: w.y, z: w.z, s };
}

/** Ring of voussoirs in XY. */
export function archRing(K, x, y, z, r, th, depth, { n = 11, col = C.stone, key = C.stoneLight, a0 = 0, a1 = Math.PI } = {}) {
  K.push(x, y, z);
  const full = a1 - a0 > 6.2;
  for (let i = 0; i < n; i++) {
    const p = lerp(a0, a1, i / n) + 0.006, q = lerp(a0, a1, (i + 1) / n) - 0.006, mid = !full && i === n >> 1, ro = r + th * (mid ? 1.3 : 1);
    surf(K, mid ? key : K.vary(col, 0.07));
    K.extrude([[Math.cos(p) * r, Math.sin(p) * r], [Math.cos(p) * ro, Math.sin(p) * ro], [Math.cos(q) * ro, Math.sin(q) * ro], [Math.cos(q) * r, Math.sin(q) * r]], -depth / 2, depth / 2 + (mid ? th * 0.15 : 0), { b: th * 0.08, smooth: 1.1 });
  }
  K.pop();
}

/** Wall slab in XY with an arched opening. */
export function archWall(K, w, h, ow, oh, z0, z1, b = 0.05) {
  const r = ow / 2, pts = [[-w / 2, 0], [-r, 0]];
  for (let i = 0; i <= 14; i++) { const a = Math.PI - (i / 14) * Math.PI; pts.push([Math.cos(a) * r, oh - r + Math.sin(a) * r]); }
  pts.push([r, 0], [w / 2, 0], [w / 2, h], [-w / 2, h]);
  K.extrude(pts, z0, z1, { b });
}

/** Gilded inscription on a dark plaque. */
export function signTexture(text) {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 160;
  const g = c.getContext('2d');
  g.fillStyle = '#2c2a34'; g.fillRect(0, 0, 1024, 160);
  g.strokeStyle = '#d8a448'; g.lineWidth = 8; g.strokeRect(10, 10, 1004, 140);
  g.font = '900 96px "Rockwell", "Roboto Slab", "Georgia", "Noto Serif", "DejaVu Serif", serif';
  if ('letterSpacing' in g) g.letterSpacing = '12px';
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillStyle = '#120e14'; g.fillText(text, 518, 90, 900);
  const gr = g.createLinearGradient(0, 40, 0, 125); gr.addColorStop(0, '#fff0b8'); gr.addColorStop(1, '#e0a040');
  g.fillStyle = gr; g.fillText(text, 514, 85, 900);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
