// Authoring helpers and driver for the CSG mesher in onix.cpp.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as THREE from 'three';
import { ConvexHull } from 'three/addons/math/ConvexHull.js';
import { MeshoptSimplifier } from 'three/addons/libs/meshopt_simplifier.module.js';

const here = path.dirname(fileURLToPath(import.meta.url));
export const V = (a) => (a.isVector3 ? a.clone() : new THREE.Vector3(a[0], a[1], a[2]));
export const A3 = (v) => [v.x, v.y, v.z];
export const sym = (pts) => pts.flatMap((p) => (Math.abs(p[0]) < 1e-7 ? [p] : [p, [-p[0], p[1], p[2]]]));

const T = { GROUP: 0, POLY: 1, ELL: 2, CONE: 3, BOX: 4, PLANE: 5 };
const node = (type, o) => ({ type, op: 0, mirror: 0, k: 0, round: 0, grow: 0, a: [0, 0, 0], b: [0, 0, 0], r: [0, 0, 0], ax: [1, 0, 0], ay: [0, 1, 0], az: [0, 0, 1], ...o });

function basis(dir, up = [0, 1, 0]) {
  const z = V(dir).normalize(); let u = V(up);
  if (Math.abs(u.normalize().dot(z)) > 0.99) u = new THREE.Vector3(0, 0, 1);
  const x = new THREE.Vector3().crossVectors(u, z).normalize(), y = new THREE.Vector3().crossVectors(z, x);
  return { ax: A3(x), ay: A3(y), az: A3(z) };
}

/** Plane [n, d] through p facing n. */
export const plane = (p, n) => { const N = V(n).normalize(); return [A3(N), N.dot(V(p))]; };
/** Plane through three points, facing away from `inside`. */
export function through(a, b, c, inside) {
  const A = V(a), n = V(b).sub(A).cross(V(c).sub(A)).normalize();
  if (V(inside).sub(A).dot(n) > 0) n.negate();
  return [A3(n), n.dot(A)];
}
export const both = (list) => list.flatMap(([n, d]) => (Math.abs(n[0]) > 1e-6 ? [[n, d], [[-n[0], n[1], n[2]], d]] : [[n, d]]));
export const grow = (list, g) => list.map(([n, d]) => [n, d + g]);

/** Faces of the convex hull of pts, as planes. */
export function hullPlanes(pts) {
  const h = new ConvexHull().setFromPoints(pts.map(V)), out = [];
  for (const f of h.faces) {
    const n = A3(f.normal), d = f.constant;
    if (!out.some(([m, e]) => m[0] * n[0] + m[1] * n[1] + m[2] * n[2] > 0.9995 && Math.abs(e - d) < 1e-3)) out.push([n, d]);
  }
  return out;
}

export const poly = (planes, round = 0.01) => node(T.POLY, { planes, round });
export const hull = (pts, round = 0.01, extra = []) => poly([...hullPlanes(pts), ...extra], round);
export const hullS = (pts, round = 0.01, extra = []) => hull(sym(pts), round, extra);
export const ell = (c, r, dir, up) => node(T.ELL, { a: c, r: typeof r === 'number' ? [r, r, r] : r, ...(dir ? basis(dir, up) : {}) });
/** Tapered capsule. With `flat` < 1 it is squashed along `up`. */
export function cone(a, b, r0, r1 = r0, flat = 0, up = [0, 1, 0]) {
  if (!flat) return node(T.CONE, { a, b, r: [r0, r1, 0] });
  const d = V(b).sub(V(a)).normalize(), u = V(up); u.addScaledVector(d, -u.dot(d)).normalize();
  return node(T.CONE, { a, b, r: [r0, r1, flat], ay: A3(u) });
}
/** Smooth tube through points with per-point radii. */
export function tube(pts, radii, { sub: n = 4, k = 0, flat = 0, up } = {}) {
  const c = new THREE.CatmullRomCurve3(pts.map(V), false, 'centripetal'), m = pts.length - 1, out = [];
  const R = (t) => { const f = Math.min(m - 1e-6, t * m), i = Math.floor(f); return radii[i] + (radii[i + 1] - radii[i]) * (f - i); };
  for (let i = 0; i < m * n; i++) {
    const t0 = i / (m * n), t1 = (i + 1) / (m * n);
    out.push(add(cone(A3(c.getPoint(t0)), A3(c.getPoint(t1)), R(t0), R(t1), flat, up), i ? k : 0));
  }
  return group(...out);
}
export const box = (c, half, round = 0.005, dir, up) => node(T.BOX, { a: c, r: half, round, ...(dir ? basis(dir, up) : {}) });
export const half = (p, n) => node(T.PLANE, { a: p, ay: A3(V(n).normalize()) });
export const group = (...ch) => node(T.GROUP, { ch });
export const add = (n, k = 0) => ({ ...n, op: 0, k });
export const sub = (n, k = 0) => ({ ...n, op: 1, k });
export const cut = (n, k = 0) => ({ ...n, op: 2, k });
export const mir = (n) => ({ ...n, mirror: 1 });
export const inflate = (n, g) => ({ ...n, grow: n.grow + g });

class W { constructor() { this.b = []; } i(...v) { this.b.push(Buffer.from(new Int32Array(v).buffer)); } f(...v) { this.b.push(Buffer.from(new Float32Array(v.flat()).buffer)); } out() { return Buffer.concat(this.b); } }

function flatten(n, list) {
  const ch = (n.ch || []).map((c) => flatten(c, list));
  list.push({ ...n, ids: ch }); return list.length - 1;
}

/**
 * Meshes shells [{ root, h, reach, lo, hi, tris, paint: [node] }].
 * Returns per shell { pos, nor, ao, curv, paint: [Float32Array], idx }.
 */
export async function meshShells(shells, { draft = false } = {}) {
  const cpp = path.join(here, 'onix.cpp'), exe = path.join(os.tmpdir(), 'onix-csg-' + Math.round(fs.statSync(cpp).mtimeMs));
  if (!fs.existsSync(exe)) { execFileSync('g++', ['-O3', '-fopenmp', '-std=c++17', cpp, '-o', exe + process.pid], { stdio: 'inherit' }); fs.renameSync(exe + process.pid, exe); }
  await MeshoptSimplifier.ready;
  const list = [], roots = shells.map((s) => [flatten(s.root, list), (s.paint || []).map((p) => flatten(p, list))]);
  const w = new W(); w.i(list.length, shells.length);
  for (const n of list) {
    w.i(n.type, n.op, n.mirror, n.planes ? n.planes.length : n.ids.length);
    w.f(n.k, n.round, n.grow, n.a, n.b, n.r, n.ax, n.ay, n.az);
    if (n.planes) for (const [m, d] of n.planes) w.f(m, d); else if (n.ids.length) w.i(...n.ids);
  }
  shells.forEach((s, i) => { w.i(roots[i][0], roots[i][1].length); w.f(s.h * (draft ? 1.6 : 1), s.reach, s.lo, s.hi); if (roots[i][1].length) w.i(...roots[i][1]); });
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'onix-')), F = (n) => path.join(tmp, n);
  fs.writeFileSync(F('s'), w.out());
  execFileSync(exe, ['mesh', F('s'), F('m')], { stdio: 'inherit' });
  const raw = fs.readFileSync(F('m')), ab = raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength); let o = 0;
  const out = [];
  for (const s of shells) {
    const [nv, ni] = new Uint32Array(ab, o, 2); o += 8;
    const pos = new Float32Array(ab, o, nv * 3); o += nv * 12; const idx = new Uint32Array(ab, o, ni); o += ni * 4;
    if (!nv) throw new Error('empty shell');
    // Keep vertices where the surface turns so bevels stay clean.
    const nor = new Float32Array(nv * 3);
    for (let i = 0; i < ni; i += 3) {
      const a = idx[i] * 3, b = idx[i + 1] * 3, c = idx[i + 2] * 3;
      const ux = pos[b] - pos[a], uy = pos[b + 1] - pos[a + 1], uz = pos[b + 2] - pos[a + 2], vx = pos[c] - pos[a], vy = pos[c + 1] - pos[a + 1], vz = pos[c + 2] - pos[a + 2];
      const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      for (const j of [a, b, c]) { nor[j] += nx; nor[j + 1] += ny; nor[j + 2] += nz; }
    }
    for (let i = 0; i < nv * 3; i += 3) { const l = Math.hypot(nor[i], nor[i + 1], nor[i + 2]) || 1; nor[i] /= l; nor[i + 1] /= l; nor[i + 2] /= l; }
    const nw = s.nw ?? 0.15;
    const target = Math.round(s.tris * (draft ? 0.7 : 1)) * 3;
    const [si] = nw ? MeshoptSimplifier.simplifyWithAttributes(idx, pos, 3, nor, 3, [nw, nw, nw], null, target, 0.05, ['Regularize']) : MeshoptSimplifier.simplify(idx, pos, 3, target, 0.02, ['Regularize']);
    const map = new Int32Array(nv).fill(-1), np = [], I = new Uint32Array(si.length);
    si.forEach((v, i) => { if (map[v] < 0) { map[v] = np.length / 3; np.push(pos[v * 3], pos[v * 3 + 1], pos[v * 3 + 2]); } I[i] = map[v]; });
    const P = new Float32Array(np); out.push({ pos: P, idx: I, n: P.length / 3 });
  }
  const f32 = (b) => new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength));
  const pack = (arrs) => Buffer.concat(arrs.flatMap((a) => [Buffer.from(new Uint32Array([a.length / 3]).buffer), Buffer.from(a.buffer, a.byteOffset, a.byteLength)]));
  // Per-corner normals, sampled a little inside each triangle, keep flat faces flat right up to a bevel.
  const probes = out.map((m, j) => {
    const Q = new Float32Array(m.idx.length * 3), pull = shells[j].pull ?? 0.004;
    for (let t = 0; t < m.idx.length; t += 3) {
      const c = [0, 0, 0]; for (let k = 0; k < 3; k++) for (let a = 0; a < 3; a++) c[a] += m.pos[m.idx[t + k] * 3 + a] / 3;
      for (let k = 0; k < 3; k++) {
        const v = m.idx[t + k] * 3, d = [c[0] - m.pos[v], c[1] - m.pos[v + 1], c[2] - m.pos[v + 2]], l = Math.hypot(...d) || 1, s = Math.min(0.5, pull / l);
        for (let a = 0; a < 3; a++) Q[(t + k) * 3 + a] = m.pos[v + a] + d[a] * s;
      }
    }
    return Q;
  });
  fs.writeFileSync(F('n'), pack(probes));
  execFileSync(exe, ['norm', F('s'), F('n'), F('N')], { stdio: 'inherit' });
  const CN = f32(fs.readFileSync(F('N'))); let co = 0;
  out.forEach((m, j) => {
    const cn = CN.subarray(co, co + m.idx.length * 3); co += m.idx.length * 3;
    const cosA = Math.cos(((shells[j].split ?? 28) * Math.PI) / 180);
    const groups = Array.from({ length: m.n }, () => []), G = [], I = new Uint32Array(m.idx.length);
    for (let i = 0; i < m.idx.length; i++) {
      const v = m.idx[i], n = [cn[i * 3], cn[i * 3 + 1], cn[i * 3 + 2]];
      let g = groups[v].find((q) => q.n0[0] * n[0] + q.n0[1] * n[1] + q.n0[2] * n[2] > cosA);
      if (!g) { g = { v, n0: n, n: [0, 0, 0], id: G.length }; groups[v].push(g); G.push(g); }
      for (let a = 0; a < 3; a++) g.n[a] += n[a];
      I[i] = g.id;
    }
    const P = new Float32Array(G.length * 3), Nn = new Float32Array(G.length * 3);
    G.forEach((g, i) => { P.set(m.pos.subarray(g.v * 3, g.v * 3 + 3), i * 3); const l = Math.hypot(...g.n) || 1; for (let a = 0; a < 3; a++) Nn[i * 3 + a] = g.n[a] / l; });
    Object.assign(m, { pos: P, idx: I, n: G.length, nor: Nn });
  });
  fs.writeFileSync(F('i'), pack(out.map((m) => m.pos)));
  execFileSync(exe, ['attr', F('s'), F('i'), F('a')], { stdio: 'inherit' });
  const AF = f32(fs.readFileSync(F('a'))); o = 0;
  out.forEach((m, j) => {
    const np = roots[j][1].length, st = 5 + np;
    m.ao = new Float32Array(m.n); m.curv = new Float32Array(m.n); m.paint = Array.from({ length: np }, () => new Float32Array(m.n));
    for (let i = 0; i < m.n; i++, o += st) {
      m.ao[i] = AF[o + 3]; m.curv[i] = AF[o + 4];
      if (shells[j].pull === 0) m.nor.set(AF.subarray(o, o + 3), i * 3);
      for (let k = 0; k < np; k++) m.paint[k][i] = AF[o + 5 + k];
    }
  });
  fs.rmSync(tmp, { recursive: true });
  out.forEach((m, j) => { smoothAttr(m, m.curv, shells[j].smooth ?? 3); smoothAttr(m, m.ao, shells[j].aoSmooth ?? 2); });
  return out;
}

/** Intersection point of three planes. */
export function meet(a, b, c) {
  const m = new THREE.Matrix3().set(...a[0], ...b[0], ...c[0]).invert();
  return A3(new THREE.Vector3(a[1], b[1], c[1]).applyMatrix3(m));
}
/** z on a plane at (x, y). */
export const zAt = ([n, d], x, y) => (d - n[0] * x - n[1] * y) / n[2];
export const yAt = ([n, d], x, z) => (d - n[0] * x - n[2] * z) / n[1];
export const xAt = ([n, d], y, z) => (d - n[1] * y - n[2] * z) / n[0];
export const flip = ([n, d], off = 0) => [[-n[0], -n[1], -n[2]], -d + off];

// Averages a per-vertex value with its neighbours, across split vertices too.
export function smoothAttr(m, A, iters) {
  const weld = new Map(), id = new Int32Array(m.n);
  for (let i = 0; i < m.n; i++) { const k = m.pos[i * 3] + ',' + m.pos[i * 3 + 1] + ',' + m.pos[i * 3 + 2]; if (!weld.has(k)) weld.set(k, weld.size); id[i] = weld.get(k); }
  let cur = new Float32Array(weld.size); for (let i = 0; i < m.n; i++) cur[id[i]] = A[i];
  for (let it = 0; it < iters; it++) {
    const acc = new Float32Array(cur.length), cnt = new Float32Array(cur.length);
    for (let t = 0; t < m.idx.length; t += 3) for (let k = 0; k < 3; k++) { const a = id[m.idx[t + k]], b = id[m.idx[t + ((k + 1) % 3)]]; acc[a] += cur[b]; cnt[a]++; }
    cur = cur.map((v, i) => (cnt[i] ? v * 0.4 + (acc[i] / cnt[i]) * 0.6 : v));
  }
  for (let i = 0; i < m.n; i++) A[i] = cur[id[i]];
}
