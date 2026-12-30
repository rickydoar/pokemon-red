import * as THREE from 'three';
import { clamp, lerp, damp, smooth } from '../../../core.js';
import { creature } from '../kit/index.js';
import { shader } from '../../shared.js';

// Helpers for Scyther: hand-built armor and blade meshes merged into the baked skin, a hinged
// jaw cut into the head, a clip player that blends blade poses as rotations, and a solver that
// keeps the blades out of the body and above the floor.

export { clamp, lerp, damp, smooth };

// ---------- vector math on [x, y, z] ----------
export const add = (a, b, s = 1) => [a[0] + b[0] * s, a[1] + b[1] * s, a[2] + b[2] * s];
export const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
export const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const len = (a) => Math.hypot(a[0], a[1], a[2]);
export const norm = (a) => mul(a, 1 / (len(a) || 1));
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const V = (a) => new THREE.Vector3(a[0], a[1], a[2]);

export const f = (v) => (v < 0 ? `(${(+v).toFixed(5)})` : (+v).toFixed(5));
export const v2 = (a, b) => `vec2(${f(a)},${f(b)})`;
export const v3 = (a) => `vec3(${f(a[0])},${f(a[1])},${f(a[2])})`;

/** Smooth curve through [[t, value], ...]. */
export function curve(keys) {
  return (t) => {
    const n = keys.length; if (t <= keys[0][0]) return keys[0][1]; if (t >= keys[n - 1][0]) return keys[n - 1][1];
    let i = 0; while (t > keys[i + 1][0]) i++;
    const [t0, a] = keys[i], [t1, b] = keys[i + 1], h = t1 - t0, u = (t - t0) / h;
    const sl = (k) => (k <= 0 || k >= n - 1 ? 0 : (keys[k + 1][1] - keys[k - 1][1]) / (keys[k + 1][0] - keys[k - 1][0]));
    const m0 = sl(i) * h, m1 = sl(i + 1) * h, u2 = u * u, u3 = u2 * u;
    return (2 * u3 - 3 * u2 + 1) * a + (u3 - 2 * u2 + u) * m0 + (-2 * u3 + 3 * u2) * b + (u3 - u2) * m1;
  };
}
export function spline(pts) { const c = new THREE.CatmullRomCurve3(pts.map(V), false, 'centripetal'); return (t) => c.getPoint(clamp(t, 0, 1)).toArray(); }
export function spline2(pts) { const c = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(p[0], p[1], 0)), false, 'centripetal'); return (t) => { const p = c.getPointAt(clamp(t, 0, 1)); return [p.x, p.y]; }; }
export const bez = (a, m, b) => (t) => mix(mix(a, m, t), mix(m, b, t), t);

/** Orthonormal frame: F along `fwd`, U toward `up`, R = cross(U, F). */
export function frame(o, fwd, up = [0, 1, 0]) {
  const F = norm(fwd); let R = cross(up, F); if (len(R) < 1e-4) R = cross([0, 0, 1], F); R = norm(R); const U = cross(F, R);
  return { o, F, U, R, at: (x, y, z) => add(add(add(o, R, x), U, y), F, z), dir: (x, y, z) => norm(add(add(mul(R, x), U, y), F, z)) };
}

// ---------- hand-built meshes ----------
/** Geometry merged into the baked skin. Each vertex carries ext = (a, b, c, kind), read in GLSL as vK. */
export class Geo {
  constructor(bi) { this.bi = bi; this.pos = []; this.nor = []; this.ao = []; this.si = []; this.sw = []; this.ext = []; this.idx = []; this.mir = 1; }
  get n() { return this.pos.length / 3; }
  both(fn) { this.mir = 1; fn(1); this.mir = -1; fn(-1); this.mir = 1; }
  bone(name) { const n = this.mir < 0 ? name.replace(/L$/, 'R') : name; const i = this.bi[n] ?? this.bi[name]; if (i === undefined) throw new Error('unknown bone ' + name); return i; }
  v(p, n, w, ext, ao = 1) {
    const m = this.mir;
    this.pos.push(p[0] * m, p[1], p[2]); this.nor.push(n[0] * m, n[1], n[2]); this.ao.push(Math.round(clamp(ao, 0, 1) * 255));
    this.ext.push(ext[0], ext[1], ext[2], ext[3]);
    if (typeof w === 'string') { this.si.push(this.bone(w), 0, 0, 0); this.sw.push(255, 0, 0, 0); return this.n - 1; }
    const L = w.filter((e) => e[1] > 0.004).sort((a, b) => b[1] - a[1]).slice(0, 4), tot = L.reduce((s, e) => s + e[1], 0);
    let acc = 0;
    for (let i = 0; i < 4; i++) { const q = L[i] ? Math.round((L[i][1] / tot) * 255) : 0; acc += q; this.si.push(L[i] ? this.bone(L[i][0]) : 0); this.sw.push(q); }
    this.sw[this.sw.length - 4] += 255 - acc;
    return this.n - 1;
  }
  tri(a, b, c) { if (this.mir < 0) this.idx.push(a, c, b); else this.idx.push(a, b, c); }
  /**
   * Grid surface. fn(u, v, i, j) -> { p, w, ext, ao, n }. Faces point along cross(du, dv).
   * o.out: a point inside the surface; the winding is chosen so faces point away from it.
   */
  grid(nu, nv, fn, o = {}) {
    const wrap = !!o.wrap, cu = wrap ? nu : nu + 1, G = [];
    for (let j = 0; j <= nv; j++) for (let i = 0; i < cu; i++) G.push(fn(i / nu, j / nv, i, j));
    let T = [];
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
      const i1 = wrap ? (i + 1) % nu : i + 1, a = j * cu + i, b = j * cu + i1, c = (j + 1) * cu + i1, d = (j + 1) * cu + i;
      T.push([a, b, c], [a, c, d]);
    }
    T = T.filter(([a, b, c]) => len(cross(sub(G[b].p, G[a].p), sub(G[c].p, G[a].p))) > 1e-12);
    let flip = !!o.flip;
    if (o.out || o.face) {
      let s = 0;
      for (const [a, b, c] of T) {
        const n = cross(sub(G[b].p, G[a].p), sub(G[c].p, G[a].p)), m = mul(add(add(G[a].p, G[b].p), G[c].p), 1 / 3);
        s += dot(n, o.face || sub(m, typeof o.out === 'function' ? o.out(m, G[a]) : o.out));
      }
      flip = s < 0;
    }
    if (flip) T = T.map(([a, b, c]) => [a, c, b]);
    const N = G.map(() => [0, 0, 0]);
    for (const [a, b, c] of T) {
      const n = cross(sub(G[b].p, G[a].p), sub(G[c].p, G[a].p));
      for (const k of [a, b, c]) { N[k][0] += n[0]; N[k][1] += n[1]; N[k][2] += n[2]; }
    }
    if (wrap) for (const j of [0, nv]) {
      if (len(sub(G[j * cu].p, G[j * cu + (nu >> 1)].p)) > 1e-5) continue;
      let s = [0, 0, 0]; for (let i = 0; i < cu; i++) s = add(s, N[j * cu + i]);
      for (let i = 0; i < cu; i++) N[j * cu + i] = s;
    }
    const base = this.n;
    G.forEach((g, k) => {
      let n = len(N[k]) > 1e-14 ? norm(N[k]) : (g.n || [0, 1, 0]);
      if (g.n) n = g.nb !== undefined ? norm(mix(n, g.n, g.nb)) : g.n;
      this.v(g.p, n, g.w, g.ext, g.ao ?? 1);
    });
    for (const [a, b, c] of T) this.tri(base + a, base + b, base + c);
  }
  /**
   * Closed tube along path(t). r(t) -> radius or [rx, ry]. Ends close where r reaches 0.
   * o: { up, nu, nv, w, ext(c, s, t), ao(t), shape(c, s, t) -> [x, y] }
   */
  tube(path, r, o = {}) {
    const nu = o.nu || 12, nv = o.nv || 10, fr = [];
    let up = norm(o.up || [0, 0, 1]);
    for (let j = 0; j <= nv; j++) {
      const t = o.map ? o.map(j / nv) : j / nv, C = path(t), T = norm(sub(path(Math.min(1, t + 0.01)), path(Math.max(0, t - 0.01))));
      let X = cross(up, T); if (len(X) < 1e-4) X = cross([1, 0, 0], T); if (len(X) < 1e-4) X = cross([0, 1, 0], T);
      X = norm(X); const Y = cross(T, X); up = Y;
      let R = r(t); if (typeof R === 'number') R = [R, R];
      fr.push({ C, X, Y, R, t });
    }
    this.grid(nu, nv, (u, _, i, j) => {
      const F = fr[j], a = u * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
      const [x, y] = o.shape ? o.shape(c, s, F.t) : [c, s];
      return { p: add(add(F.C, F.X, x * F.R[0]), F.Y, y * F.R[1]), w: typeof o.w === 'function' ? o.w(F.t) : o.w, ext: o.ext(c, s, F.t), ao: o.ao ? o.ao(F.t, c, s) : 1 };
    }, { wrap: true });
  }
  ball(c, r, o = {}) {
    const F = frame(c, o.dir || [0, 0, 1], o.up || [0, 1, 0]);
    this.grid(o.nu || 14, o.nv || 10, (u, v) => {
      const a = u * Math.PI * 2, b = v * Math.PI, d = [Math.sin(b) * Math.cos(a), Math.sin(b) * Math.sin(a), Math.cos(b)];
      return { p: v === 0 || v === 1 ? F.at(0, 0, r[2] * Math.cos(b)) : F.at(d[0] * r[0], d[1] * r[1], d[2] * r[2]), n: F.dir(d[0] / r[0], d[1] / r[1], d[2] / r[2]), w: o.w, ext: o.ext(d), ao: o.ao ?? 1 };
    }, { wrap: true, out: c });
  }
  /** Curved claw rooted at `at`. */
  claw(at, dir, length, r, o = {}) {
    const d = norm(dir); let h = norm(o.hook || [0, -1, 0]); h = norm(add(h, d, -dot(h, d)));
    const curl = o.curl ?? 0.12, a = add(at, d, -(o.sink ?? r)), b = add(add(at, d, length), h, length * curl), m = add(mix(a, b, 0.55), h, -length * curl * 0.8);
    this.tube(bez(a, m, b), (t) => { const R = t >= 1 ? 0 : r * Math.pow(1 - t, 0.85) * (1 + 0.25 * Math.sin(Math.PI * t)); return [R * (o.wide ?? 1), R * (o.flat ?? 0.9)]; },
      { up: mul(h, -1), nu: o.nu || 10, nv: o.nv || 7, w: o.w, ext: (c, s, t) => [c, t, s, o.kind], ao: (t) => 0.72 + 0.28 * smooth(0.1, 0.5, t) });
  }
}

// ---------- jaw ----------
/** Mouth line around a vertical axis inside the head. */
export function mouthModel(M) {
  const sx = M.sx ?? 1, end = M.end, band = M.band ?? 0.004;
  const ang = (x, z) => Math.atan2(Math.abs(x) * sx, z - M.cz + 1e-6);
  const yAt = (a) => { const t = clamp(a / end, 0, 1.3); return M.y + (M.rise || 0) * t + (M.hook || 0) * smooth(0.7, 1, t); };
  const jawW = (x, y, z) => {
    const a = ang(x, z), s = y - yAt(a), open = 1 - smooth(end * 0.85, end * 1.1, a), b = lerp(0.02, band, open);
    return clamp(0.5 - s / (2 * b), 0, 1) * (1 - smooth(end * (M.hold ?? 0.45), end * 1.0, a)) * smooth(M.z0, M.z1, z);
  };
  const glsl = `float sMouthA(vec3 p){ return atan(abs(p.x)*${f(sx)}, p.z-${f(M.cz)}+1e-6); }
float sMouthY(float a){ float t = clamp(a/${f(end)},0.,1.3); return ${f(M.y)}+${f(M.rise || 0)}*t+${f(M.hook || 0)}*smoothstep(.7,1.,t); }\n`;
  return { ...M, sx, band, ang, yAt, jawW, glsl };
}

/** Cut the baked head along the mouth line and hand the chin to the jaw bone. */
function cutJaw(geo, M, hb, jb) {
  const A = geo.attributes, names = Object.keys(A);
  const data = names.map((k) => ({ k, s: A[k].itemSize, a: Array.from(A[k].array), C: A[k].array.constructor, n: A[k].normalized }));
  const D = Object.fromEntries(data.map((d) => [d.k, d]));
  const P = D.position.a, X = D.aAux.a, SI = D.skinIndex.a, SW = D.skinWeight.a;
  let n = P.length / 3, I = Array.from(geo.index.array);
  const inHead = (i) => X[i * 4 + 1] > 127 && P[i * 3 + 2] > M.z0 - 0.03 && Math.abs(P[i * 3 + 1] - M.y) < 0.08;
  const mid = (a, b, t) => {
    for (const d of data) for (let k = 0; k < d.s; k++) {
      const v = d.k === 'skinIndex' || d.k === 'skinWeight' ? d.a[(t < 0.5 ? a : b) * d.s + k] : lerp(d.a[a * d.s + k], d.a[b * d.s + k], t);
      d.a.push(d.C === Float32Array ? v : Math.round(v));
    }
    return n++;
  };
  for (const off of [1, -1, 0]) {
    const val = new Float32Array(n);
    for (let i = 0; i < n; i++) { let v = P[i * 3 + 1] - M.yAt(M.ang(P[i * 3], P[i * 3 + 2])) + off * M.band; if (Math.abs(v) < 1e-6) v = 1e-6; val[i] = v; }
    const key = (a, b) => (a < b ? a * 65536 + b : b * 65536 + a), want = new Set(), cut = new Map();
    for (let i = 0; i < I.length; i += 3) {
      const t = [I[i], I[i + 1], I[i + 2]], s = t.reduce((q, v) => q + (val[v] < 0), 0);
      if (!s || s === 3 || !t.every(inHead)) continue;
      for (let k = 0; k < 3; k++) { const u = t[k], v = t[(k + 1) % 3]; if ((val[u] < 0) !== (val[v] < 0)) want.add(key(u, v)); }
    }
    const at = (a, b) => { const k = key(a, b); let r = cut.get(k); if (r === undefined) cut.set(k, (r = mid(a, b, clamp(val[a] / (val[a] - val[b]), 0.05, 0.95)))); return r; };
    const out = [];
    for (let i = 0; i < I.length; i += 3) {
      const t = [I[i], I[i + 1], I[i + 2]], c = [0, 1, 2].map((k) => want.has(key(t[k], t[(k + 1) % 3]))), m = c.filter(Boolean).length;
      if (m === 2) { let k = 0; while (!(c[k] && c[(k + 2) % 3])) k++; const a = t[k], b = t[(k + 1) % 3], d = t[(k + 2) % 3], ab = at(a, b), ad = at(a, d); out.push(a, ab, ad, ab, b, d, ab, d, ad); }
      else if (m === 1) { const k = c.indexOf(true), a = t[k], b = t[(k + 1) % 3], d = t[(k + 2) % 3], ab = at(a, b); out.push(a, ab, d, ab, b, d); }
      else out.push(...t);
    }
    I = out;
  }
  for (let i = 0; i < n; i++) {
    if (X[i * 4 + 1] < 128) continue;
    const w = Math.round(M.jawW(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]) * 255);
    if (w <= 0) continue;
    const o = i * 4;
    if (w > 127) { SI[o] = jb; SI[o + 1] = hb; SW[o] = w; SW[o + 1] = 255 - w; } else { SI[o] = hb; SI[o + 1] = jb; SW[o] = 255 - w; SW[o + 1] = w; }
    SI[o + 2] = SI[o + 3] = SW[o + 2] = SW[o + 3] = 0;
  }
  for (const d of data) geo.setAttribute(d.k, new THREE.BufferAttribute(new d.C(d.a), d.s, d.n));
  geo.setIndex(new THREE.BufferAttribute(new Uint16Array(I), 1));
}

function install(geo, G) {
  const A = geo.attributes, n0 = A.position.count, n = n0 + G.n;
  const grow = (name, src, size, fill = 0) => {
    const a = A[name], arr = new a.array.constructor(n * size).fill(fill); arr.set(a.array); if (src) arr.set(src, n0 * size);
    geo.setAttribute(name, new THREE.BufferAttribute(arr, size, a.normalized)); return arr;
  };
  grow('position', G.pos, 3); grow('normal', G.nor, 3); grow('skinIndex', G.si, 4); grow('skinWeight', G.sw, 4);
  grow('aP0', null, 4, 255); grow('aP1', null, 4, 255);
  const aux = grow('aAux', null, 4); for (let i = 0; i < G.n; i++) aux[(n0 + i) * 4] = G.ao[i];
  const ext = new Float32Array(n * 4); ext.set(G.ext, n0 * 4); geo.setAttribute('aK', new THREE.BufferAttribute(ext, 4));
  const i0 = geo.index.array, idx = new (n > 65535 ? Uint32Array : Uint16Array)(i0.length + G.idx.length); idx.set(i0);
  for (let i = 0; i < G.idx.length; i++) idx[i0.length + i] = G.idx[i] + n0;
  geo.setIndex(new THREE.BufferAttribute(idx, 1)); geo.computeBoundingBox(); geo.computeBoundingSphere();
}

// ---------- floor contact ----------
function probes(geo, nb) {
  const D = [[0, -1, 0], [0, 1, 0], [1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1]];
  for (let i = 0; i < 64; i++) { const y = 1 - (2 * (i + 0.5)) / 64, r = Math.sqrt(1 - y * y); D.push([Math.cos(i * 2.4) * r, y, Math.sin(i * 2.4) * r]); }
  const P = geo.attributes.position.array, SI = geo.attributes.skinIndex.array, SW = geo.attributes.skinWeight.array, nd = D.length;
  const best = new Float32Array(nb * nd).fill(-1e9), who = new Int32Array(nb * nd).fill(-1);
  for (let i = 0; i < P.length / 3; i++) {
    const b = SI[i * 4] * nd, x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2];
    for (let d = 0; d < nd; d++) { const s = x * D[d][0] + y * D[d][1] + z * D[d][2]; if (s > best[b + d]) { best[b + d] = s; who[b + d] = i; } }
  }
  return [...new Set(who)].filter((i) => i >= 0).map((i) => ({ x: P[i * 3], y: P[i * 3 + 1], z: P[i * 3 + 2], b: SI.slice(i * 4, i * 4 + 4), w: Array.from(SW.slice(i * 4, i * 4 + 4), (v) => v / 255) }));
}
function lowest(ctx) {
  const { pivot, bones, mesh } = ctx, pr = mesh.geometry.userData.probes;
  const M = ctx.mats || (ctx.mats = bones.map(() => new THREE.Matrix4()));
  pivot.updateMatrix();
  for (let i = 0; i < bones.length; i++) {
    const b = bones[i]; b.updateMatrix();
    b.matrixWorld.multiplyMatrices(i ? b.parent.matrixWorld : pivot.matrix, b.matrix);
    M[i].multiplyMatrices(b.matrixWorld, mesh.skeleton.boneInverses[i]);
  }
  let lo = 1e9;
  for (const p of pr) {
    let y = 0;
    for (let k = 0; k < 4; k++) { const w = p.w[k]; if (!w) continue; const e = M[p.b[k]].elements; y += w * (e[1] * p.x + e[5] * p.y + e[9] * p.z + e[13]); }
    if (y < lo) lo = y;
  }
  return lo;
}
export function ground(ctx, settle = 0, lift = 0) {
  const lo = lowest(ctx);
  if (lo < 0) ctx.pivot.position.y -= lo; else if (settle > 0) ctx.pivot.position.y -= Math.max(0, lo - lift) * Math.min(1, settle);
}

// ---------- rig math ----------
export class Spring {
  constructor(k = 120, c = 10, lim = 1) { this.x = 0; this.v = 0; this.k = k; this.c = c; this.lim = lim; }
  step(t, dt) {
    if (dt > 0) {
      const n = Math.ceil(dt / 0.012), h = dt / n;
      for (let i = 0; i < n; i++) { this.v += ((t - this.x) * this.k - this.v * this.c) * h; this.x += this.v * h; }
      if (Math.abs(this.x) > this.lim) { this.x = clamp(this.x, -this.lim, this.lim); this.v = 0; }
    }
    return this.x;
  }
  /** How far the spring trails a moving value. */
  lag(t, dt, lim = this.lim) { if (this.init === undefined) { this.x = t; this.init = 1; } return clamp(this.step(t, dt) - t, -lim, lim); }
  reset() { this.init = undefined; this.v = 0; }
}

const _X = new THREE.Vector3(), _Y = new THREE.Vector3(), _Z = new THREE.Vector3(), _m = new THREE.Matrix4();
/** Rotation whose +Y runs along `dir` and whose +X leans toward `side`. */
export function aimQ(out, dir, side) {
  _Y.copy(dir).normalize(); _Z.crossVectors(side, _Y);
  if (_Z.lengthSq() < 1e-8) _Z.set(0, 0, 1).cross(_Y);
  if (_Z.lengthSq() < 1e-8) _Z.set(1, 0, 0);
  _Z.normalize(); _X.crossVectors(_Y, _Z);
  return out.setFromRotationMatrix(_m.makeBasis(_X, _Y, _Z));
}
/** Transform of `bone` relative to the skeleton root. */
export function relTo(bone, pos, q) {
  pos.set(0, 0, 0); q.identity();
  for (let b = bone; b && b.parent && b.parent.isBone; b = b.parent) { pos.applyQuaternion(b.quaternion).add(b.position); q.premultiply(b.quaternion); }
}

const _h = new THREE.Vector3(), _d = new THREE.Vector3(), _p = new THREE.Vector3(), _k = new THREE.Vector3(), _g = new THREE.Vector3();
const _q1 = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _q3 = new THREE.Quaternion();
/** Two-bone IK solved in root space. */
export class Limb {
  constructor(up, lo, end, pole) {
    this.up = up; this.lo = lo; this.end = end;
    const h = up.userData.bind, k = lo.userData.bind, a = end.userData.bind;
    this.pole = V(pole).normalize(); this.l1 = h.distanceTo(k); this.l2 = k.distanceTo(a);
    this.i1 = aimQ(new THREE.Quaternion(), _g.subVectors(k, h), this.pole).invert();
    this.i2 = aimQ(new THREE.Quaternion(), _g.subVectors(a, k), this.pole).invert();
    this.H = new THREE.Vector3(); this.K = new THREE.Vector3(); this.A = new THREE.Vector3(); this.hq = new THREE.Quaternion();
  }
  root() { relTo(this.up.parent, _h, this.hq); this.H.copy(this.up.position).applyQuaternion(this.hq).add(_h); return this.H; }
  /** Clamp `t` into reach, in place. */
  limit(t) {
    _d.subVectors(t, this.H); const d = _d.length() || 1e-5, c = clamp(d, Math.abs(this.l1 - this.l2) + 0.03, (this.l1 + this.l2) * 0.985);
    return t.copy(this.H).addScaledVector(_d, c / d);
  }
  solve(target, endQ, pole = this.pole) {
    const { H, K, A, l1, l2 } = this;
    _d.subVectors(target, H); let d = _d.length() || 1e-5; _d.divideScalar(d);
    d = clamp(d, Math.abs(l1 - l2) + 0.02, (l1 + l2) * 0.995);
    const al = (l1 * l1 - l2 * l2 + d * d) / (2 * d), hg = Math.sqrt(Math.max(0, l1 * l1 - al * al));
    _p.copy(pole).addScaledVector(_d, -pole.dot(_d)); if (_p.lengthSq() < 1e-6) _p.set(0, 0, 1).addScaledVector(_d, -_d.z); _p.normalize();
    K.copy(H).addScaledVector(_d, al).addScaledVector(_p, hg); A.copy(H).addScaledVector(_d, d);
    aimQ(_q1, _g.subVectors(K, H), _p).multiply(this.i1);
    this.up.quaternion.copy(_q3.copy(this.hq).invert()).multiply(_q1);
    aimQ(_q2, _g.subVectors(A, K), _p).multiply(this.i2);
    this.lo.quaternion.copy(_q3.copy(_q1).invert()).multiply(_q2);
    this.end.quaternion.copy(_q3.copy(_q2).invert()).multiply(endQ);
  }
}

// ---------- animation ----------
const EASE = {
  io: (t) => t * t * (3 - 2 * t), out: (t) => 1 - (1 - t) ** 3, snap: (t) => 1 - (1 - t) ** 4, in: (t) => t * t * t, in2: (t) => t * t,
  cut: (t) => { const s = t * t * (3 - 2 * t); return 1 - (1 - s) ** 2.2; },
  lin: (t) => t, back: (t) => 1 + 2.2 * (t - 1) ** 3 + 1.2 * (t - 1) ** 2,
};
const FACE = ['mouth', 'blink', 'angry', 'happy', 'hurt', 'wide', 'blush', 'glow', 'shake', 'down'];

/** A blade pose for the left arm (+X outward): wrist position, blade direction, cutting-edge direction. */
export function arm(p, d, e, o = {}) {
  return { p: V(p), q: aimQ(new THREE.Quaternion(), V(d), V(e)), pole: V(o.pole || [0.8, -0.5, -0.5]).normalize(), aim: o.aim ?? 0 };
}
const newArm = () => ({ p: new THREE.Vector3(), q: new THREE.Quaternion(), pole: new THREE.Vector3(1, 0, 0), aim: 0 });
const copyArm = (o, a) => { o.p.copy(a.p); o.q.copy(a.q); o.pole.copy(a.pole); o.aim = a.aim; return o; };
const _c0 = new THREE.Vector3(), _c1 = new THREE.Vector3();
/** Blend arm poses. The wrist travels on an arc around the shoulder so it never cuts through the chest. */
function mixArm(o, a, b, t, sh) {
  if (t === 0) return copyArm(o, a);
  _c0.subVectors(a.p, sh); _c1.subVectors(b.p, sh);
  const r0 = _c0.length(), r1 = _c1.length();
  _c0.divideScalar(r0); _c1.divideScalar(r1);
  const ang = Math.acos(clamp(_c0.dot(_c1), -1, 1));
  if (ang > 0.05 && ang < 3.0) {
    const s = Math.sin(ang), w0 = Math.sin((1 - t) * ang) / s, w1 = Math.sin(t * ang) / s;
    o.p.set(0, 0, 0).addScaledVector(_c0, w0).addScaledVector(_c1, w1).multiplyScalar(lerp(r0, r1, t)).add(sh);
  } else o.p.lerpVectors(a.p, b.p, t);
  o.q.slerpQuaternions(a.q, b.q, clamp(t, 0, 1));
  o.pole.lerpVectors(a.pole, b.pole, clamp(t, 0, 1)).normalize();
  o.aim = lerp(a.aim, b.aim, clamp(t, 0, 1));
  return o;
}

/**
 * Clip set over free scalar channels plus two blade poses (L, R, or A for both).
 * `alias` maps a shorthand to [left, right]. Unspecified channels are 0 and arms rest.
 */
export function clipSet({ names, pairs = [], rest, shoulder }, build) {
  const ch = [...FACE, ...names, ...pairs.flatMap((n) => [n + 'L', n + 'R'])], known = new Set(ch), pair = new Set(pairs), sh = V(shoulder);
  const blank = () => { const o = { L: newArm(), R: newArm() }; for (const k of ch) o[k] = 0; return o; };
  const full = (src = {}, base = rest) => {
    const o = blank(); copyArm(o.L, base.L); copyArm(o.R, base.R);
    for (const k in src) {
      const v = src[k];
      if (k === 'A') { copyArm(o.L, v); copyArm(o.R, v); } else if (k === 'L' || k === 'R') copyArm(o[k], v);
      else if (pair.has(k)) { o[k + 'L'] = v; o[k + 'R'] = v; } else if (known.has(k)) o[k] = v; else throw new Error('unknown channel ' + k);
    }
    return o;
  };
  const copy = (o, a) => { for (const k of ch) o[k] = a[k]; copyArm(o.L, a.L); copyArm(o.R, a.R); return o; };
  const blend = (o, a, b, t) => { for (const k of ch) o[k] = a[k] + (b[k] - a[k]) * t; mixArm(o.L, a.L, b.L, t, sh); mixArm(o.R, a.R, b.R, t, sh); return o; };
  const clip = (dur, keys, extra = {}) => ({ dur, keys: keys.map(([t, o, e = 'io']) => { if (!EASE[e]) throw new Error('ease ' + e); return { t, p: full(o), e: EASE[e] }; }), ...extra });
  const set = build(clip);
  return { ...set, ch, blank, copy, blend, battle: full(set.battle), windup: full(set.windup), strike: full(set.strike), idle: full(set.idle) };
}
function sample(set, c, k, out) {
  const K = c.keys; let i = 0; while (i < K.length - 2 && k > K[i + 1].t) i++;
  const a = K[i], b = K[i + 1];
  return set.blend(out, a.p, b.p, b.e(clamp((k - a.t) / Math.max(1e-5, b.t - a.t), 0, 1)));
}

const _l = new THREE.Vector3();
/** Replaces the kit's clip player on one instance and keeps its contract. */
function animator(ctx, set, eyeY) {
  const c = ctx.c, o = set.copy(set.blank(), set.idle), P = set.blank(), C = set.blank(), from = set.blank(), tmp = set.blank();
  const st = { o, t: ctx.t, dt: 0, mv: 0, bat: 0, clip: null, k: 0, act: 0, lookY: 0, lookP: 0, glance: 0, fresh: true, lunge: 0, wobble: 0, blink: 0 };
  let cur = null, fade = 1, fadeDur = 0.1, lastCharge = -9, fidT = 4 + Math.random() * 5, started = false, blinkT = 1.5 + Math.random() * 3, blinkP = -1, glanceT = 2, glance = 0;
  const snap = (d) => { set.copy(from, o); fade = 0; fadeDur = d; };
  const over = (src, w) => { if (w > 0.001) { set.copy(tmp, P); set.blend(P, tmp, src, w); } };
  c.play = (name, opts) => {
    let cl = Object.prototype.hasOwnProperty.call(set.clips, name) ? set.clips[name] : null;
    if (!cl || (cur?.name === 'faint' && name === 'hit')) return 0;
    opts = opts || {};
    const dur = opts.dur > 0 && Number.isFinite(+opts.dur) ? clamp(+opts.dur, 0.05, 20) : cl.dur;
    const a = cl.scaled ? lerp(0.6, 1.1, clamp(Number.isFinite(opts.power) ? opts.power : 0.6, 0, 1)) : 1;
    const primed = cur?.name === 'charge' || st.t - lastCharge < 0.6 || c.lunge < -0.2 || st.lunge < -0.2;
    const fast = !!set.fast[name] && (opts.windup === undefined ? primed : !opts.windup); if (fast) cl = set.fast[name];
    const sn = fast || name === 'hit' || name === 'intro';
    snap(name === 'intro' ? 0.001 : fast ? 0.1 : sn ? 0.07 : 0.12);
    cur = { name, clip: cl, t: 0, dur, amp: a, snap: sn };
    if (name === 'intro') { fade = 1; st.fresh = true; c.update(0); }
    return dur;
  };
  st.fidget = (i) => { const cl = set.fidgets[i]; snap(0.1); cur = { name: 'fidget', clip: cl, t: 0, dur: cl.dur, amp: 1, fid: true }; return cl.dur; };
  st.update = (dt) => {
    st.dt = dt; st.t += dt; st.mv = ctx.mv;
    if (!started) { st.bat = c.battle ? 1 : 0; if (dt > 0) started = true; } else st.bat = damp(st.bat, c.battle ? 1 : 0, 5, dt);
    st.lunge = damp(st.lunge, clamp(c.lunge || 0, -1, 1.4), 14, dt);
    set.blend(P, set.idle, set.battle, st.bat);
    const cw = cur && !cur.fid ? 1 : 0;
    if (!cur && !c.battle && st.mv < 0.05 && (fidT -= dt) < 0) { const cl = set.fidgets[Math.floor(Math.random() * set.fidgets.length)]; cur = { name: 'fidget', clip: cl, t: 0, dur: cl.dur, amp: 1, fid: true }; fidT = 6 + Math.random() * 7; }
    else if (cur?.fid && (c.battle || st.mv > 0.3 || c.wobble > 0.1)) { snap(0.25); cur = null; }
    if (st.lunge < 0) over(set.windup, -st.lunge * (1 - cw * 0.75)); else over(set.strike, Math.min(st.lunge, 1.1) * 0.9 * (1 - cw * 0.75));
    st.wobble = c.wobble > 0 && !(cur && (cur.name === 'hit' || cur.name === 'faint')) ? c.wobble : 0;
    if (st.wobble) { P.hurt = Math.max(P.hurt, st.wobble > 0.4 ? 1 : 0); P.mouth += 0.4 * st.wobble; P.lean -= 0.15 * st.wobble; }
    let act = 0;
    if (cur) {
      cur.t += dt / cur.dur; const k = Math.min(1, cur.t); sample(set, cur.clip, k, C);
      act = cur.clip.hold ? 1 : (cur.snap ? 1 : smooth(0, 0.08, k)) * (1 - smooth(0.85, 1, k));
      over(C, act * cur.amp);
      if (cur.amp < 1) P.hurt = Math.max(P.hurt, C.hurt * act);
      st.k = k; st.clip = cur.name;
      if (cur.t >= 1 && !cur.clip.hold) { if (cur.name === 'charge') lastCharge = st.t; cur = null; st.clip = null; st.k = 0; }
    } else { st.clip = null; st.k = 0; }
    st.act = act;
    let ly = 0, lp = 0;
    if (c.lookAt && Number.isFinite(c.lookAt.x)) {
      _l.copy(c.lookAt); c.obj.worldToLocal(_l); _l.y -= eyeY; const d = Math.hypot(_l.x, _l.z);
      if (d > 1e-3) { ly = clamp(Math.atan2(_l.x, _l.z), -1, 1); lp = clamp(-Math.atan2(_l.y, d), -0.4, 0.4); }
    }
    const lw = cur?.clip.hold ? 0 : 1 - act * 0.6;
    st.lookY = damp(st.lookY, ly * lw, 6, dt); st.lookP = damp(st.lookP, lp * lw, 6, dt);
    glanceT -= dt; if (glanceT < 0) { glanceT = 1.8 + Math.random() * 3; glance = Math.random() < 0.45 ? 0 : (Math.random() - 0.5) * 1.2; }
    st.glance = damp(st.glance, glance * (1 - st.mv) * (1 - st.bat * 0.7) * (1 - act), 6, dt);
    if (fade < 1) { fade = Math.min(1, fade + dt / fadeDur); set.blend(o, from, P, EASE.io(fade)); } else set.copy(o, P);
    blinkT -= dt; if (blinkT < 0 && blinkP < 0) { blinkP = 0; blinkT = Math.random() < 0.2 ? 0.3 : 2.2 + Math.random() * 3.5; }
    if (blinkP >= 0) { blinkP += dt / 0.16; if (blinkP >= 1) blinkP = -1; }
    st.blink = blinkP >= 0 ? Math.sin(blinkP * Math.PI) : 0;
  };
  st.face = () => {
    const u = ctx.u;
    u.uEye.value.set(clamp(Math.max(o.blink, st.blink), 0, 1), clamp(o.angry, 0, 1), clamp(o.happy, 0, 1), clamp(o.hurt, 0, 1));
    u.uEye2.value.set(clamp(st.lookY * 2 + st.glance, -1, 1), clamp(-st.lookP * 2, -1, 1), clamp(o.wide, 0, 1), 1 - clamp(o.angry, 0, 1) * 0.15);
    u.uFace.value.set(clamp(o.mouth, 0, 1.3), clamp(o.blush, 0, 1), Math.max(0, o.glow) * 0.45, st.t);
  };
  return st;
}

// ---------- blade clearance ----------
const _s = new THREE.Vector3(), _n = new THREE.Vector3(), _r = new THREE.Vector3(), _ax = new THREE.Vector3(), _push = new THREE.Vector3(), _rq = new THREE.Quaternion();
/** Capsule collider in root space. */
export const capsule = (r) => ({ a: new THREE.Vector3(), b: new THREE.Vector3(), r });
function nearest(c, p, out) {
  _ax.subVectors(c.b, c.a); const l = _ax.lengthSq(), t = l > 1e-10 ? clamp(_r.subVectors(p, c.a).dot(_ax) / l, 0, 1) : 0;
  return out.copy(c.a).addScaledVector(_ax, t);
}
/**
 * Move a blade (wrist W, rotation Q) clear of the body capsules and the floor.
 * pts: sample points in blade space, each [x, y, z, radius]. floor: { n, d } plane in root space.
 * Near the wrist the arm shifts; further out the blade swings away.
 */
export function clearBlade(W, Q, pts, caps, floor, limb, iters = 4) {
  for (let it = 0; it < iters; it++) {
    let worst = 0, wi = -1;
    for (let i = 0; i < pts.length; i++) {
      const P = pts[i]; _s.set(P[0], P[1], P[2]).applyQuaternion(Q).add(W);
      for (let j = 0; j < caps.length; j++) {
        const c = caps[j]; nearest(c, _s, _k); _n.subVectors(_s, _k); const d = _n.length(), pen = c.r + P[3] - d;
        if (pen > worst) { worst = pen; wi = i; if (d > 1e-5) _push.copy(_n).divideScalar(d); else _push.set(0, 0, 1); }
      }
      if (floor) { const pen = floor.d + P[3] - _s.dot(floor.n); if (pen > worst) { worst = pen; wi = i; _push.copy(floor.n); } }
    }
    if (wi < 0 || worst < 0.0005) return;
    const P = pts[wi]; _r.set(P[0], P[1], P[2]).applyQuaternion(Q);
    const L = _r.length(), swing = smooth(0.06, 0.2, L);
    W.addScaledVector(_push, worst * (1 - swing * 0.75)); limb.limit(W);
    if (swing > 0) {
      _ax.crossVectors(_r, _push); const al = _ax.length();
      if (al > 1e-6) Q.premultiply(_rq.setFromAxisAngle(_ax.divideScalar(al), Math.min(0.5, (worst / Math.max(al, L * 0.4)) * swing * 1.05)));
    }
  }
}

// ---------- slash trails ----------
const _tw = new THREE.Vector3(), _tq = new THREE.Quaternion(), _ta = new THREE.Vector3(), _tb = new THREE.Vector3();
/**
 * Ribbons swept by fast-moving blades, one draw call for both. `inner` and `outer` are points in
 * blade space. push(i, W, Q, dt, gain) records a blade; end() uploads.
 */
export function trails(inner, outer, color, life = 0.14) {
  const N = 16, SUB = 2, M = (N - 1) * SUB + 1;
  const pos = new Float32Array(2 * M * 2 * 3), al = new Float32Array(2 * M * 2 * 2), idx = [];
  for (let s = 0; s < 2; s++) for (let i = 0; i < M - 1; i++) { const a = (s * M + i) * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
  g.setAttribute('aT', new THREE.BufferAttribute(al, 2).setUsage(THREE.DynamicDrawUsage));
  g.setIndex(idx); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.6, 0), 1.5); g.boundingBox = new THREE.Box3(new THREE.Vector3(-0.1, 0.5, -0.1), new THREE.Vector3(0.1, 0.7, 0.1));
  const mat = shader({
    uniforms: { uC: { value: new THREE.Color(color) } }, transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
    vertexShader: 'attribute vec2 aT; varying vec2 vT; void main(){ vT = aT; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `uniform vec3 uC; varying vec2 vT; void main(){ float a = vT.y * smoothstep(0., .85, vT.x) * .6; if (a < .005) discard; vec3 c = mix(uC, vec3(1.3), smoothstep(.6, 1., vT.x)); gl_FragColor = vec4(c * a, a * .45); }`,
  });
  const mesh = new THREE.Mesh(g, mat); mesh.frustumCulled = false; mesh.raycast = () => {}; mesh.renderOrder = 6; mesh.visible = false;
  const I = V(inner), O = V(outer);
  const H = [0, 1].map(() => ({ n: 0, s: Array.from({ length: N }, () => ({ w: new THREE.Vector3(), q: new THREE.Quaternion(), age: 0, k: 0 })) }));
  let any = false;
  return {
    mesh,
    clear() { for (const h of H) h.n = 0; al.fill(0); mesh.visible = false; },
    push(i, W, Q, dt, gain) {
      const h = H[i], S = h.s;
      if (dt <= 0) { if (h.n) any = true; return; }
      for (let j = 0; j < h.n; j++) S[j].age += dt;
      while (h.n && S[h.n - 1].age > life) h.n--;
      let lit = false; for (let j = 0; j < h.n; j++) if (S[j].k > 0.01) { lit = true; break; }
      if (gain <= 0.01 && !lit) { if (h.n) al.fill(0, i * M * 4, (i + 1) * M * 4); h.n = 0; return; }
      // the head sample follows the blade; older ones are laid down at a fixed rate
      if (h.n < 2 || S[1].age >= life / (N - 2)) { S.unshift(S.pop()); h.n = Math.min(N, h.n + 1); }
      let k = 0;
      if (h.n > 1) {
        _ta.copy(O).applyQuaternion(Q).add(W); _tb.copy(O).applyQuaternion(S[1].q).add(S[1].w);
        k = smooth(2.5, 6, _ta.distanceTo(_tb) / Math.max(S[1].age, 1e-3)) * gain;
      }
      S[0].w.copy(W); S[0].q.copy(Q); S[0].age = 0; S[0].k = k;
      for (let m = 0; m < M; m++) {
        const fpos = Math.min(m / SUB, h.n - 1), j = Math.min(Math.floor(fpos), Math.max(0, h.n - 2)), u = h.n > 1 ? fpos - j : 0, A = S[j], B = S[Math.min(j + 1, h.n - 1)];
        _tw.lerpVectors(A.w, B.w, u); _tq.slerpQuaternions(A.q, B.q, u);
        const fade = 1 - clamp(lerp(A.age, B.age, u) / life, 0, 1), a = lerp(A.k, B.k, u) * fade * fade * (m / SUB > h.n - 1 ? 0 : 1);
        if (a > 0.01) any = true;
        const o = (i * M + m) * 2;
        _ta.copy(O).applyQuaternion(_tq).add(_tw); _tb.copy(I).applyQuaternion(_tq).add(_tw).lerp(_ta, (1 - fade) * 0.7);
        _tb.toArray(pos, o * 3); _ta.toArray(pos, o * 3 + 3);
        al[o * 2] = 0; al[o * 2 + 1] = a; al[o * 2 + 2] = 1; al[o * 2 + 3] = a;
      }
    },
    end() { if (any) { g.attributes.position.needsUpdate = true; g.attributes.aT.needsUpdate = true; } mesh.visible = any; any = false; },
    dispose() { g.dispose(); mat.dispose(); },
  };
}

// ---------- wrapper ----------
const lines = new Map();
/**
 * Wraps creature(). Extra fields: parts(G, S), mouth (mouthModel), rig(ctx) -> (st) => void,
 * set (clipSet), uniforms(), outc, fnorm, lineCol, lineWidth, eyeY, zoff. A rig may leave an effect on ctx.fx.
 */
export function make(def) {
  let ready = false;
  const full = {
    ...def,
    glslHead: (def.mouth ? def.mouth.glsl : '') + (def.glslHead || ''),
    build(S) { def.build(S, full); },
    anim: { plan: 'serpent', fidgets: [], fall: 'none' },
    attach(ctx) {
      const geo = ctx.mesh.geometry, S = mod.sculpt();
      if (!ready) {
        ready = true;
        if (def.mouth) cutJaw(geo, def.mouth, S.bi.head, S.bi.jaw);
        const G = new Geo(S.bi); def.parts(G, S); install(geo, G);
        geo.userData.probes = probes(geo, ctx.bones.length);
      }
      ctx.mesh.boundingBox.copy(geo.boundingBox); ctx.mesh.boundingSphere.copy(geo.boundingSphere); ctx.mesh.boundingSphere.radius *= 1.8;
      Object.assign(ctx.u, def.uniforms?.(ctx.shiny));
      const mat = ctx.mesh.material, base = mat.onBeforeCompile;
      mat.customProgramCacheKey = () => 'hd|scyther-fam-' + def.id;
      mat.onBeforeCompile = (s, r) => {
        base(s, r);
        s.vertexShader = s.vertexShader.replace('varying vec4 vAux;', 'attribute vec4 aK; varying vec4 vK; varying vec4 vAux;').replace('vAux=aAux;', 'vAux=aAux; vK=aK;');
        s.fragmentShader = s.fragmentShader.replace('varying vec4 vAux;', 'varying vec4 vAux; varying vec4 vK;')
          .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + (def.fnorm || ''))
          .replace('#include <opaque_fragment>', (def.outc || '') + '\n#include <opaque_fragment>');
      };
      const line = ctx.pivot.children.find((c) => c !== ctx.mesh && c.isSkinnedMesh);
      if (line) {
        const key = def.id + (ctx.shiny ? 's' : '');
        if (!lines.has(key)) {
          const lm = new THREE.MeshBasicMaterial({ color: def.lineCol[ctx.shiny ? 1 : 0], side: THREE.BackSide });
          lm.customProgramCacheKey = () => 'scyther-fam-line-' + def.id;
          lm.onBeforeCompile = (s) => {
            s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aK;').replace('#include <project_vertex>', `vec4 mvPosition = modelViewMatrix * vec4(transformed, 1.);
float wpx = clamp(max(-mvPosition.z, .1)*.0022, .0012, .012) * (${def.lineWidth || '1.'});
mvPosition.xyz += normalize(normalMatrix * objectNormal)*wpx; mvPosition.z -= wpx*1.5;
gl_Position = projectionMatrix*mvPosition;`);
          };
          lines.set(key, lm);
        }
        line.material = lines.get(key);
      }
      const drive = def.rig(ctx);
      return {
        dispose() { ctx.fx?.dispose(); },
        update(dt) {
          const st = ctx.st || (ctx.st = animator(ctx, def.set, def.eyeY || 0.8));
          if (def.zoff !== undefined) ctx.c.zoff = def.zoff;
          st.update(dt); st.face();
          ctx.pivot.position.set(0, 0, 0); ctx.pivot.rotation.set(0, 0, 0); ctx.pivot.scale.set(1, 1, 1);
          drive(st); st.fresh = false;
        },
      };
    },
  };
  const mod = creature(full);
  const preload = () => mod.preload().then(() => { if (!ready) mod.make(false)?.dispose(); });
  return { ...mod, preload };
}
