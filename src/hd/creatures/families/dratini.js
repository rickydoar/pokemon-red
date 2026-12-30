// Shared meshing, face shading, rigging and animation helpers for Dratini, Dragonair and Dragonite.
// The kit bakes the sculpted parts. At load time this module cuts a hinged mouth into them,
// refines their skin weights and merges parametric surfaces (serpent bodies, fins, wings, claws)
// into the same skinned mesh, so the whole creature stays one draw plus its outline.
import * as THREE from 'three';
import { clamp, lerp, smooth, damp } from '../../../core.js';
import { shader } from '../../shared.js';
import { creature } from '../kit/index.js';
import { clip, NEUTRAL } from '../kit/clips.js';
import { profile } from './gyarados.js';

export { clamp, lerp, smooth, damp, profile };

// ---------- math ----------
export const V = (a = 0, b = 0, c = 0) => (Array.isArray(a) ? new THREE.Vector3(a[0], a[1], a[2]) : a.isVector3 ? a.clone() : new THREE.Vector3(a, b, c));
export const A3 = (v) => [v.x, v.y, v.z];
export const TAU = Math.PI * 2;
export const f = (v) => (+v).toFixed(5);
export const g2 = (x, y) => `vec2(${f(x)},${f(y)})`;
export const g3 = (a) => { const v = V(a); return `vec3(${f(v.x)},${f(v.y)},${f(v.z)})`; };
export const curve = (pts, closed = false) => { const c = new THREE.CatmullRomCurve3(pts.map((p) => V(p)), closed, 'centripetal'); c.arcLengthDivisions = 400; return c; };
export const burst = (t, period, len, off = 0) => { const x = (((t + off) % period) + period) % period; return x < len ? Math.sin((x / len) * Math.PI) : 0; };
const _e = new THREE.Euler(0, 0, 0, 'YXZ');
export const euler = (q, x, y, z, order = 'YXZ') => q.setFromEuler(_e.set(x, y, z, order));

/** Surface point and normal found by marching out from inside the sculpt. `toward` bends the normal. */
export function spot(S, from, dir, toward, k = 0) {
  const at = S.surf(from, dir), n = V(S.normal(at));
  if (toward) n.lerp(V(toward).normalize(), k).normalize();
  return { at, n: A3(n) };
}
export function faceFrame(n) {
  const N = V(n).normalize(), up = Math.abs(N.y) > 0.98 ? V(0, 0, -1) : V(0, 1, 0);
  const R = V().crossVectors(up, N).normalize();
  return { N, R, U: V().crossVectors(N, R) };
}

// ---------- skin weights ----------
export const one = (b) => [[b, 1]];
export function mixW(...pairs) { // [weights, k, weights, k, ...]
  const m = new Map();
  for (let i = 0; i < pairs.length; i += 2) { const k = pairs[i + 1]; if (k > 1e-4) for (const [b, v] of pairs[i]) m.set(b, (m.get(b) || 0) + v * k); }
  return [...m];
}
export const two = (a, b, t) => (t <= 0 ? one(a) : t >= 1 ? one(b) : [[a, 1 - t], [b, t]]);
/** Weights along a chain whose bone i is centered at index i + 0.5. */
export function chainW(names, x) {
  const n = names.length, g = clamp(x - 0.5, 0, n - 1), i = Math.min(Math.floor(g), Math.max(0, n - 2));
  return n === 1 ? one(names[0]) : two(names[i], names[i + 1], g - i);
}

// ---------- editable mesh ----------
export class Mesh {
  constructor(geo, S) {
    this.S = S; this.p = []; this.n = []; this.aux = []; this.p0 = []; this.p1 = []; this.fx = []; this.w = []; this.idx = []; this.mir = 1;
    const g = geo.attributes, n = g.position.count;
    this.p = Array.from(g.position.array); this.n = Array.from(g.normal.array);
    this.aux = Array.from(g.aAux.array); this.p0 = Array.from(g.aP0.array); this.p1 = Array.from(g.aP1.array);
    for (let i = 0; i < n; i++) {
      this.aux[i * 4 + 2] = 255; this.fx.push(0, 0, 0, 0);
      const w = []; for (let k = 0; k < 4; k++) { const v = g.skinWeight.array[i * 4 + k]; if (v) w.push([S.bones[g.skinIndex.array[i * 4 + k]].name, v / 255]); }
      this.w.push(w);
    }
    this.idx = Array.from(geo.index.array); this.body = n;
  }
  get count() { return this.w.length; }
  at(i, out = V()) { return out.set(this.p[i * 3], this.p[i * 3 + 1], this.p[i * 3 + 2]); }
  nrm(i, out = V()) { return out.set(this.n[i * 3], this.n[i * 3 + 1], this.n[i * 3 + 2]); }
  set(i, p) { this.p[i * 3] = p.x; this.p[i * 3 + 1] = p.y; this.p[i * 3 + 2] = p.z; }
  setN(i, n) { this.n[i * 3] = n.x; this.n[i * 3 + 1] = n.y; this.n[i * 3 + 2] = n.z; }
  weight(i, b) { for (const [n, v] of this.w[i]) if (n === b) return v; return 0; }
  ao(i, v) { if (v === undefined) return this.aux[i * 4] / 255; this.aux[i * 4] = Math.round(clamp(v, 0, 1) * 255); }
  line(i, v) { this.aux[i * 4 + 2] = Math.round(clamp(v, 0, 1) * 255); }
  both(fn) { this.mir = 1; fn(1); this.mir = -1; fn(-1); this.mir = 1; return this; }

  vert(p, n, w, o = {}) {
    const s = this.mir, i = this.w.length;
    this.p.push(p.x * s, p.y, p.z); this.n.push(n.x * s, n.y, n.z);
    this.aux.push(Math.round(clamp(o.ao ?? 1, 0, 1) * 255), o.face ? 255 : 0, Math.round(clamp(o.line ?? 1, 0, 1) * 255), 0);
    this.p0.push(255, 255, 255, 255); this.p1.push(255, 255, 255, 255);
    const x = o.fx || [0, 0, 0]; this.fx.push(x[0], x[1], x[2] || 0, o.id || 1);
    if (typeof w === 'string') w = one(w);
    if (s < 0) w = w.map(([b, v]) => [b.replace(/L$/, 'R'), v]);
    this.w.push(w);
    return i;
  }
  /** Triangle wound to agree with its vertex normals. */
  tri(a, b, c) {
    const P = this.p, N = this.n, A = a * 3, B = b * 3, C = c * 3;
    const ux = P[B] - P[A], uy = P[B + 1] - P[A + 1], uz = P[B + 2] - P[A + 2], vx = P[C] - P[A], vy = P[C + 1] - P[A + 1], vz = P[C + 2] - P[A + 2];
    const d = (uy * vz - uz * vy) * (N[A] + N[B] + N[C]) + (uz * vx - ux * vz) * (N[A + 1] + N[B + 1] + N[C + 1]) + (ux * vy - uy * vx) * (N[A + 2] + N[B + 2] + N[C + 2]);
    if (d < 0) this.idx.push(a, c, b); else this.idx.push(a, b, c);
  }
  quad(a, b, c, d) { this.tri(a, b, c); this.tri(a, c, d); }

  /**
   * Grid surface. fn(u, v, i, j) -> { p, w, fx, ao, line, n? }. `wrap` closes u.
   * Without explicit normals they come from the grid, oriented away from each point's `c`.
   */
  grid(nu, nv, fn, o = {}) {
    const cols = o.wrap ? nu : nu + 1, G = [];
    for (let j = 0; j <= nv; j++) for (let i = 0; i < cols; i++) G.push(fn(i / nu, j / nv, i, j));
    const at = (i, j) => j * cols + (o.wrap ? (i + nu) % nu : clamp(i, 0, nu));
    let N = G.map((g) => g.n);
    if (!N[0]) {
      N = G.map(() => V()); const a = V(), b = V(), c = V();
      for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
        const q = [at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)];
        c.crossVectors(a.subVectors(G[q[2]].p, G[q[0]].p), b.subVectors(G[q[3]].p, G[q[1]].p));
        for (const k of q) N[k].add(c);
      }
      if (o.wrap) for (const j of [0, nv]) {
        if (G[at(0, j)].p.distanceToSquared(G[at(cols >> 1, j)].p) > 1e-10) continue;
        const s = V(); for (let i = 0; i < cols; i++) s.add(N[at(i, j)]);
        for (let i = 0; i < cols; i++) N[at(i, j)].copy(s);
      }
      let sign = 0;
      for (let k = 0; k < G.length; k++) if (G[k].c) sign += N[k].dot(a.subVectors(G[k].p, G[k].c));
      for (const n of N) { if (n.lengthSq() < 1e-24) n.set(0, 1, 0); n.normalize(); if (sign < 0) n.negate(); }
    }
    const base = this.count;
    G.forEach((g, k) => this.vert(g.p, N[k], g.w || o.w, { id: g.id ?? o.id, fx: g.fx, ao: g.ao ?? o.ao, line: g.line ?? o.line, face: g.face }));
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) this.quad(base + at(i, j), base + at(i + 1, j), base + at(i + 1, j + 1), base + at(i, j + 1));
    return base;
  }

  /** Tube through points. r(t) radius; o.flat squashes along o.up. fx = (t, cos, sin). */
  tube(pts, r, o = {}) {
    const c = pts.getPointAt ? pts : curve(pts), nv = o.seg || 12, nu = o.nu || 8, R = typeof r === 'function' ? r : () => r;
    const flat = o.flat ?? 1, F = [];
    let up = V(o.up || [0, 1, 0]).normalize();
    if (Math.abs(up.dot(c.getTangentAt(0))) > 0.95) up = Math.abs(up.y) > 0.9 ? V(0, 0, 1) : V(0, 1, 0);
    for (let j = 0; j <= nv; j++) {
      const t = j / nv, T = c.getTangentAt(Math.min(t, 0.9999));
      const S = V().crossVectors(up, T).normalize(), N = V().crossVectors(T, S); up = N;
      F.push({ C: c.getPointAt(t), T, S, N, t, k: 1, off: 0 });
    }
    const cap = (fr, d, n, len = 1) => { const out = []; for (let k = 1; k <= n; k++) { const a = (k / n) * Math.PI / 2; out.push({ ...fr, k: k === n ? 0 : Math.cos(a), off: d * Math.sin(a) * R(fr.t) * len }); } return out; };
    const rows = [...(o.cap0 ? cap(F[0], -1, o.cap0).reverse() : []), ...F, ...(o.cap1 === 0 ? [] : cap(F[nv], 1, o.cap1 || 2))];
    const W = typeof o.w === 'function' ? o.w : () => o.w, wc = new Map();
    return this.grid(nu, rows.length - 1, (u, v, i, j) => {
      const fr = rows[j], a = u * TAU, ca = Math.cos(a), sa = Math.sin(a), rr = R(fr.t) * fr.k, fl = typeof flat === 'function' ? flat(fr.t) : flat;
      const p = fr.C.clone().addScaledVector(fr.S, ca * rr).addScaledVector(fr.N, sa * rr * fl).addScaledVector(fr.T, fr.off);
      if (!wc.has(fr.t)) wc.set(fr.t, W(fr.t));
      const val = (x) => (typeof x === 'function' ? x(fr.t) : x);
      return { p, c: fr.C, w: wc.get(fr.t), fx: o.fx ? o.fx(fr.t, ca, sa) : [fr.t, ca, sa], ao: val(o.ao), line: val(o.line) };
    }, { wrap: true, id: o.id });
  }

  /** Ellipsoid. fx carries the unit-sphere position. */
  ball(c, r, o = {}) {
    const C = V(c), R = typeof r === 'number' ? V(r, r, r) : V(r), q = o.q || new THREE.Quaternion();
    return this.grid(o.nu || 16, o.seg || 12, (u, v) => {
      const a = u * TAU, b = (v - 0.5) * Math.PI, l = V(Math.cos(b) * Math.sin(a), Math.sin(b), Math.cos(b) * Math.cos(a));
      return { p: l.clone().multiply(R).applyQuaternion(q).add(C), n: l.clone().divide(R).normalize().applyQuaternion(q), fx: o.fx ? o.fx(l) : [l.x, l.y, l.z] };
    }, { wrap: true, ...o });
  }

  /** Curved claw or horn from `base` along `dir`, hooking toward `down`. */
  claw(base, dir, down, len, r, o = {}) {
    const b = V(base), d = V(dir).normalize(), dn = V(down); dn.addScaledVector(d, -dn.dot(d)).normalize();
    const hook = o.hook ?? 0.3, pts = [];
    for (let i = 0; i <= 6; i++) { const t = i / 6; pts.push(b.clone().addScaledVector(d, len * t - r * 0.6).addScaledVector(dn, len * hook * t * t)); }
    const pw = o.pow ?? 0.75;
    return this.tube(pts, (t) => r * Math.max(0.06, (1 - t) ** pw * (0.85 + 0.15 * smooth(0, 0.2, t))), { seg: o.seg || 6, nu: o.nu || 8, cap1: 1, up: dn.clone().negate(), flat: o.flat ?? 1, w: o.w, id: o.id, line: o.line ?? 0.7, ao: (t) => lerp(0.75, 1, smooth(0, 0.4, t)) });
  }

  /**
   * Closed membrane stretched between a root line and an edge line in 2D.
   * at(u, v) -> [x, y]; u runs across, v from root to edge. fx = (x, y, v * side).
   */
  fan(nu, nv, at, { place, thick, w, id, ao, line, rim = 0.3, sides = 0.15, us }) {
    const W = typeof w === 'function' ? w : () => w, G = [];
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const u = us ? us[i] : i / nu, v = 1 - (1 - j / nv) ** 1.3, [x, y] = at(u, v);
      const e = Math.min((1 - v) / rim, sides ? Math.min(u, 1 - u) / sides : 1, 1);
      G.push({ u, v, x, y, h: thick(u, v, x, y) * Math.sqrt(Math.max(0, 1 - (1 - e) ** 2)), w: W(x, y, u, v) });
    }
    const idx = (i, j) => clamp(j, 0, nv) * (nu + 1) + clamp(i, 0, nu);
    const M = G.map((g) => place(g.x, g.y, 0));
    const N = G.map((g, k) => {
      const i = k % (nu + 1), j = (k / (nu + 1)) | 0, jj = Math.max(j, 1);
      return V().subVectors(M[idx(i + 1, jj)], M[idx(i - 1, jj)]).cross(V().subVectors(M[idx(i, j + 1)], M[idx(i, j - 1)])).normalize();
    });
    const P = G.map((g, k) => [place(g.x, g.y, g.h), place(g.x, g.y, -g.h)]);
    const front = G.map((g, k) => (P[k][0].clone().sub(M[k]).dot(N[k]) < 0 ? -1 : 1)).reduce((a, b) => a + b, 0) < 0 ? -1 : 1;
    for (const sd of [0, 1]) {
      const base = this.count, sg = sd ? -1 : 1;
      G.forEach((g, k) => {
        const i = k % (nu + 1), j = (k / (nu + 1)) | 0, q = (a, b) => P[idx(a, b)][sd];
        const n = V().subVectors(q(i + 1, Math.max(j, 1)), q(i - 1, Math.max(j, 1))).cross(V().subVectors(q(i, j + 1), q(i, j - 1)));
        if (n.lengthSq() < 1e-16) n.copy(N[k]);
        n.normalize().multiplyScalar(front * sg);
        this.vert(P[k][sd], n, g.w, { id, fx: [g.x, g.y, g.v * sg], ao: ao ? ao(g.u, g.v) : 1, line });
      });
      for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = base + idx(i, j); this.quad(a, a + 1, a + nu + 2, a + nu + 1); }
    }
  }

  // ---- refinement of the baked body ----
  mid(a, b, t) {
    const i = this.w.length;
    for (const arr of [this.p, this.n]) for (let k = 0; k < 3; k++) arr.push(lerp(arr[a * 3 + k], arr[b * 3 + k], t));
    for (const arr of [this.aux, this.p0, this.p1]) for (let k = 0; k < 4; k++) arr.push(Math.round(lerp(arr[a * 4 + k], arr[b * 4 + k], t)));
    for (let k = 0; k < 4; k++) this.fx.push(lerp(this.fx[a * 4 + k], this.fx[b * 4 + k], t));
    this.w.push(mixW(this.w[a], 1 - t, this.w[b], t));
    return i;
  }
  /** Cut edges where field(x, y, z) crosses zero inside region(x, y, z, i). */
  split(field, region) {
    const P = this.p, val = new Float32Array(this.count), I = this.idx;
    for (let i = 0; i < this.count; i++) { let v = field(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]); if (Math.abs(v) < 1e-5) v = 1e-5; val[i] = v; }
    const key = (a, b) => (a < b ? a * 65536 + b : b * 65536 + a), want = new Set(), cut = new Map();
    for (let i = 0; i < I.length; i += 3) {
      const a = I[i], b = I[i + 1], c = I[i + 2], s = (val[a] < 0) + (val[b] < 0) + (val[c] < 0);
      if (s === 0 || s === 3) continue;
      if (!region((P[a * 3] + P[b * 3] + P[c * 3]) / 3, (P[a * 3 + 1] + P[b * 3 + 1] + P[c * 3 + 1]) / 3, (P[a * 3 + 2] + P[b * 3 + 2] + P[c * 3 + 2]) / 3, a)) continue;
      for (let k = 0; k < 3; k++) { const u = I[i + k], v = I[i + (k + 1) % 3]; if ((val[u] < 0) !== (val[v] < 0)) want.add(key(u, v)); }
    }
    const mid = (a, b) => { const k = key(a, b); let r = cut.get(k); if (r === undefined) cut.set(k, (r = this.mid(a, b, clamp(val[a] / (val[a] - val[b]), 0.05, 0.95)))); return r; };
    const out = [];
    for (let i = 0; i < I.length; i += 3) {
      const t = [I[i], I[i + 1], I[i + 2]], c = [want.has(key(t[0], t[1])), want.has(key(t[1], t[2])), want.has(key(t[2], t[0]))], n = c[0] + c[1] + c[2];
      if (n === 0 || n === 3) { out.push(t[0], t[1], t[2]); continue; }
      if (n === 2) {
        let k = 0; while (!(c[k] && c[(k + 2) % 3])) k++;
        const a = t[k], b = t[(k + 1) % 3], d = t[(k + 2) % 3], ab = mid(a, b), ad = mid(a, d);
        out.push(a, ab, ad, ab, b, d, ab, d, ad);
      } else { let k = 0; while (!c[k]) k++; const a = t[k], b = t[(k + 1) % 3], d = t[(k + 2) % 3], ab = mid(a, b); out.push(a, ab, d, ab, b, d); }
    }
    this.idx = out;
  }
  /** Diffuse skin weights over the surface to remove hard seams. */
  soften(iters, amount = 0.6) {
    const n = this.count, bi = this.S.bi, map = new Int32Array(this.S.bones.length).fill(-1), used = [];
    for (let i = 0; i < n; i++) for (const [b] of this.w[i]) if (map[bi[b]] < 0) map[bi[b]] = used.push(b) - 1;
    const K = used.length; let W = new Float32Array(n * K), T = new Float32Array(n * K);
    for (let i = 0; i < n; i++) for (const [b, v] of this.w[i]) W[i * K + map[bi[b]]] += v;
    const deg = new Int32Array(n + 1), I = this.idx;
    for (let i = 0; i < I.length; i++) deg[I[i] + 1]++;
    for (let i = 0; i < n; i++) deg[i + 1] += deg[i];
    const fill = deg.slice(0, n), adj = new Int32Array(deg[n]);
    for (let i = 0; i < I.length; i += 3) for (let k = 0; k < 3; k++) adj[fill[I[i + k]]++] = I[i + ((k + 1) % 3)];
    const lo = new Int32Array(n).fill(K), hi = new Int32Array(n).fill(-1), lo2 = new Int32Array(n), hi2 = new Int32Array(n);
    for (let i = 0; i < n; i++) for (let b = 0; b < K; b++) if (W[i * K + b] > 0) { if (b < lo[i]) lo[i] = b; hi[i] = b; }
    for (let it = 0; it < iters; it++) {
      for (let i = 0; i < n; i++) {
        const o = i * K, s = deg[i], e = deg[i + 1], d = e - s; let l = lo[i], h = hi[i];
        for (let j = s; j < e; j++) { const a = adj[j]; if (lo[a] < l) l = lo[a]; if (hi[a] > h) h = hi[a]; }
        lo2[i] = l; hi2[i] = h;
        const self = d ? 1 - amount : 1, inv = d ? amount / d : 0;
        for (let b = l; b <= h; b++) T[o + b] = W[o + b] * self;
        for (let j = s; j < e; j++) { const a = adj[j], q = a * K; for (let b = lo[a], z = hi[a]; b <= z; b++) T[o + b] += W[q + b] * inv; }
      }
      [W, T] = [T, W]; lo.set(lo2); hi.set(hi2);
    }
    for (let i = 0; i < n; i++) { const w = []; for (let b = lo[i]; b <= hi[i]; b++) { const v = W[i * K + b]; if (v > 0.004) w.push([used[b], v]); } this.w[i] = w; }
  }
  /** Hand a share k of bone `from`'s weight to bone `to`. */
  shift(i, from, to, k) {
    if (k <= 0) return; const w = this.w[i], e = w.find((x) => x[0] === from); if (!e) return;
    const m = e[1] * Math.min(1, k); e[1] -= m; const d = w.find((x) => x[0] === to); if (d) d[1] += m; else w.push([to, m]);
  }

  write(geo) {
    const n = this.count, si = new Uint8Array(n * 4), sw = new Uint8Array(n * 4), bi = this.S.bi;
    for (let i = 0; i < n; i++) {
      const e = this.w[i].filter((x) => x[1] > 0.003).sort((a, b) => b[1] - a[1]).slice(0, 4);
      if (!e.length) throw new Error('unweighted vertex');
      let tot = 0, acc = 0; for (const x of e) tot += x[1];
      e.forEach(([b, v], k) => { if (bi[b] === undefined) throw new Error('unknown bone ' + b); si[i * 4 + k] = bi[b]; sw[i * 4 + k] = Math.round((v / tot) * 255); acc += sw[i * 4 + k]; });
      sw[i * 4] = clamp(sw[i * 4] + 255 - acc, 0, 255);
    }
    const nor = new Float32Array(this.n);
    for (let i = 0; i < n * 3; i += 3) { const l = Math.hypot(nor[i], nor[i + 1], nor[i + 2]) || 1; nor[i] /= l; nor[i + 1] /= l; nor[i + 2] /= l; }
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.p), 3));
    geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    geo.setAttribute('aAux', new THREE.BufferAttribute(new Uint8Array(this.aux), 4, true));
    geo.setAttribute('aP0', new THREE.BufferAttribute(new Uint8Array(this.p0), 4, true));
    geo.setAttribute('aP1', new THREE.BufferAttribute(new Uint8Array(this.p1), 4, true));
    geo.setAttribute('aFx', new THREE.BufferAttribute(new Float32Array(this.fx), 4));
    geo.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4));
    geo.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4, true));
    geo.setIndex(new THREE.BufferAttribute(new Uint16Array(this.idx), 1));
    geo.computeBoundingBox(); geo.computeBoundingSphere();
    geo.userData.refined = true;
  }
}

// ---------- hinged mouth ----------
/**
 * A mouth sculpted shut. Its line wraps around a vertical axis at z = cz, from the front to angle `end`.
 * The skin along the line is cut into a thin band that stretches open as the jaw drops.
 * o: { cz, y, end, sx, smile, hook, band, soft, hold, round, low:[y0,y1], chinZ:[z0,z1], scale, line, recess, rest, fangs, tongue }
 */
export function mouth(o) {
  const M = { sx: 1, smile: 0, hook: 0, band: 0.004, soft: 0.02, hold: 0.35, line: 0.0022, recess: 0.02, rest: 0, scale: 0.1, fangs: [], tongue: [0.2, 1.8], ...o };
  M.ang = (x, z) => Math.atan2(Math.abs(x) * M.sx, z - M.cz + 1e-6);
  M.yAt = (a) => { const t = clamp(a / M.end, 0, 1.3); return M.y + M.smile * t * t + M.hook * smooth(0.7, 1, t); };
  M.jawW = (x, y, z) => {
    const a = M.ang(x, z), s = y - M.yAt(a), open = 1 - smooth(M.end * 0.9, M.end * 1.1, a);
    const below = clamp(0.5 - s / (2 * lerp(M.soft, M.band, open)), 0, 1);
    const front = M.round ? Math.sqrt(Math.max(0, 1 - (a / (M.end * 0.97)) ** 2)) * (1 - smooth(M.end * 0.6, M.end * 0.97, a) * 0.5) : 1 - smooth(M.end * M.hold, M.end * 0.95, a);
    return below * front * Math.max(smooth(M.low[0], M.low[1], y), M.chinZ ? smooth(M.chinZ[0], M.chinZ[1], z) : 0);
  };
  const top = M.y + Math.max(0, M.smile + M.hook) * 1.7 + 0.03, bot = M.low[0];
  M.cut = (m, head = 'head', jaw = 'maw') => {
    const region = (x, y, z, i) => y > M.y - 0.03 && y < top && M.ang(x, z) < M.end * 1.12 && z > M.cz - 0.06 && m.weight(i, head) > 0.05;
    for (const k of [1, -1, -0.5, 0, 0.5]) m.split((x, y, z) => y - M.yAt(M.ang(x, z)) + M.band * k, region);
    for (let i = 0; i < m.count; i++) if (m.weight(i, head) > 0) m.shift(i, head, jaw, M.jawW(m.p[i * 3], m.p[i * 3 + 1], m.p[i * 3 + 2]));
  };
  M.head = /* glsl */`
const float MCZ=${f(M.cz)}, MY0=${f(M.y)}, MEND=${f(M.end)}, MB=${f(M.band)}, MSX=${f(M.sx)};
float dMouthA(vec3 p){ return atan(abs(p.x)*MSX, p.z-MCZ+1e-6); }
float dMouthY(float a){ float t = clamp(a/MEND,0.,1.3); return MY0+${f(M.smile)}*t*t+${f(M.hook)}*smoothstep(.7,1.,t); }`;
  M.vert = /* glsl */`
float dIn = 0.;
#ifdef USE_SKINNING
if (aAux.y>.5 && uFace.x>0. && position.y>${f(M.y - 0.02)} && position.y<${f(top)}) {
  float ma=dMouthA(position); float s=(position.y-dMouthY(ma))/MB;
  if (abs(s)<.95) {
    float k=(1.-s*s)*(1.-smoothstep(.25,.85,ma/MEND)); dIn = k*smoothstep(0.,.3,uFace.x);
    vec3 inward=normalize(vec3(-position.x*MSX, 0., MCZ-.04-position.z));
    mat4 sm=skinWeight.x*boneMatX+skinWeight.y*boneMatY+skinWeight.z*boneMatZ+skinWeight.w*boneMatW;
    transformed += mat3(sm)*inward*(k*${f(M.recess)}*min(uFace.x,1.2));
  }
}
#endif`;
  const fangs = M.fangs.map(([t, wd, len, up]) => `teeth = max(teeth, dFill(abs(mt-${f(t)})*${f(M.scale)} - ${f(wd)}*(1.-(${up ? '(1.-v01)' : 'v01'})/${f(len)})));`).join('\n');
  M.frag = /* glsl */`if (p.y > ${f(Math.max(bot, M.y - 0.03))} && p.y < ${f(top)}) {
    float ma = dMouthA(p), s = p.y - dMouthY(ma), mt = ma/MEND;
    float ok = smoothstep(.03,.22,uFace.x), taper = 1.-smoothstep(.7,1.02,mt);
    float lineD = max(abs(s)-${f(M.line)}*(.35+.65*taper), (mt-1.)*.1);
    float band = MB*.98*(1.-.85*smoothstep(.6,.95,mt));
    float inM = cFill(max(abs(s)-band, (mt-.95)*.1))*ok;
    float v = clamp(s/MB,-1.,1.), v01 = .5-.5*v;
    vec3 inner = mix(uMouth*1.25, uMouth*.4, smoothstep(-.8,.8,v));
    float tg = dFill(length(vec2((mt-${f(M.tongue[0])})*${f(M.tongue[1])}, (v+1.)*1.15))-.6);
    inner = mix(inner, mix(uTongue, uTongue*.7, smoothstep(-.9,-.1,v)), tg);
    float fg = length(vec2(mt*1.6, v*.5)), fire = clamp(uD.y,0.,1.);
    inner = mix(inner, uGlowC*1.5, fire*(1.-smoothstep(.3,1.1,fg))*.85);
    inner = mix(inner, mix(uGlowC,vec3(1.),.6)*2.4, fire*(1.-smoothstep(.1,.55,fg)));
    float teeth = 0.; ${fangs}
    inner = mix(inner, mix(vec3(.98,.96,.92), vec3(.8,.76,.74), v01*.6), teeth);
    col = mix(col, uLine, max(cFill(lineD)*${f(M.rest)}, cFill(max(abs(s)-band-${f(M.band * 0.18)},(mt-.97)*.1))*ok)*.92);
    col = mix(col, inner, inM); gIn = inM; gGloss *= 1.-inM;
  }`;
  return M;
}

// ---------- eyes ----------
/**
 * Expressive eye. e.x points away from the nose. `shape` is a GLSL distance over vec2 e (units of w).
 * E: { at, n, w, h, tilt, egg, depth, ir, look, pupil, glint, lash, rim, angryK, blush, emote, emoteY, closeY }
 */
export function eye(E) {
  const F = faceFrame(E.n), H = E.h / E.w, ir = E.ir || [0.7, H * 0.85], look = E.look || [-0.2, -0.05], pup = E.pupil || [0.5, 0.6];
  const gl = E.glint || [0.3, 0.42, 0.26, 0.24], R = E.emote || Math.min(0.85, H * 0.9), ey = E.emoteY || 0;
  return /* glsl */`{
  vec3 ed = q-${g3(E.at)}; vec2 e = vec2(dot(ed,${g3(F.R)}), dot(ed,${g3(F.U)}))/${f(E.w)};
  if (abs(dot(ed,${g3(F.N)}))<${f(E.depth || E.w * 2)} && length(e)<${f(Math.max(1, H) * 2.4)}) {
    const float H=${f(H)};
    float blink=uEye.x, angry=uEye.y, happy=uEye.z, hurt=uEye.w, wide=uEye2.z;
    ${E.blush === false ? '' : `float bl = 1.-smoothstep(0.,1.,length((e-${g2(...(E.blush || [0.35, -H - 0.45]))})*vec2(.9,1.6))); col = mix(col, vec3(1.,.2,.22), bl*.4*uFace.y);`}
    e = cRot(${f(E.tilt || 0)})*e; e /= 1.+wide*.08;
    vec2 ee = e; ee.x *= 1.+${f(E.egg || 0)}*(e.y/H);
    float shape = ${E.shape || 'cEll(ee, vec2(1.,H))'};
    float ux = clamp(e.x,-1.3,1.3), bow = max(1.-ux*ux,0.), ob = 1.-blink, closeY = ${f(E.closeY ?? -H * 0.3)};
    float top = mix(H*1.2, closeY, blink) - angry*H*(${f(E.angryK ?? 0.62)}-.5*ux)*ob + bow*H*mix(.1,-.14,blink);
    float bot = mix(-H*1.2, closeY, blink) + bow*H*mix(-.1,-.14,blink) + (angry*.2+happy*.4)*H*ob;
    float ap = dSmax(shape, max(e.y-top, bot-e.y), .08);
    float emote = smoothstep(.35,.6,max(happy,hurt)), vis = (1.-emote)*(1.-smoothstep(.86,1.,blink));
    float inside = dFill(ap)*vis;
    vec3 ec = mix(uWhite, uWhite*vec3(.66,.68,.84), smoothstep(-.45,-.05,max(e.y-top, e.y<0.?-1.:shape))*.5);
    vec2 ir = ${g2(ir[0], ir[1])}*(1.-wide*.1);
    vec2 ip = e-${g2(look[0], look[1])}-vec2(uEye2.x*side, uEye2.y)*${g2(...(E.gaze || [0.16, 0.1]))};
    float id = cEll(ip, ir), gy = ip.y/ir.y;
    vec3 ic = mix(uIris2, uIris, smoothstep(-.95,-.25,gy)); ic = mix(ic, uIris3, smoothstep(-.2,.6,gy));
    ic = mix(ic, uIris3*.5, smoothstep(-.14,-.02,id)*.8);
    ec = mix(ec, ic, dFill(id));
    ${pup[0] > 0 ? `ec = mix(ec, uIris3*.35, dFill(cEll(ip-vec2(0.,ir.y*${f(E.py ?? 0.12)}), ir*${g2(pup[0], pup[1])}*uEye2.w)));` : ''}
    vec2 gp = vec2(ip.x*side, ip.y);
    vec2 gr = min(ir, vec2(1.,H));
    float g = max(dFill(cEll(cRot(.25)*(gp-vec2(gr.x*${f(gl[0])}, gr.y*${f(gl[1])}-angry*gr.y*.25)), vec2(gr.x*${f(gl[2])}, gr.y*${f(gl[3])}))), dFill(length(gp+vec2(gr.x*.38, gr.y*.5))-gr.x*.11));
    ec = mix(ec, vec3(1.), g); gGlint = g*inside;
    float ow = mix(${f(E.rim ?? 0.04)}, ${f(E.lash ?? 0.12)}, smoothstep(-H*.3,H*.6,e.y));
    ow = max(ow, ${f(E.lash ?? 0.12)}*smoothstep(-.1,.02,e.y-top)*step(.05,max(angry,blink)));
    col = mix(col, uLine*.35, dFill(ap-ow)*vis);
    float closed = dFill(max(abs(e.y-(closeY-bow*H*.14))-.09*(.35+.65*bow), abs(e.x)-.95))*smoothstep(.8,.95,blink)*(1.-emote);
    col = mix(col, uLine*.35, closed);
    col = mix(col, ec, inside); gEye = inside; gGloss *= 1.-inside;
    const float R=${f(R)}; e.y -= ${f(ey)}; vec2 hp = e-vec2(0.,-R*.7);
    col = mix(col, uLine*.35, dFill(max(abs(length(hp*vec2(1.,.85))-R)-.15, -hp.y+R*.2))*smoothstep(.35,.6,happy)*(1.-smoothstep(.35,.6,hurt)));
    float hd = min(cSeg(e, vec2(R*.85,R*.75), vec2(-R*.75,0.)), cSeg(e, vec2(R*.85,-R*.75), vec2(-R*.75,0.)))-.16;
    col = mix(col, uLine*.35, dFill(hd)*smoothstep(.35,.6,hurt));
  }
}`;
}
/** Small painted mark (nostril) on the surface. */
export function mark({ at, n }, r, rot = 0, color = 'uLine', k = 0.85) {
  const F = faceFrame(n);
  return `{ vec3 md = q-${g3(at)}; if (abs(dot(md,${g3(F.N)}))<.03) col = mix(col, ${color}, cFill(cEll(cRot(${f(rot)})*vec2(dot(md,${g3(F.R)}),dot(md,${g3(F.U)})), ${g2(r[0], r[1])}))*${f(k)}); }`;
}

// ---------- shading ----------
const LIB = /* glsl */`
varying vec4 vFx;
uniform vec4 uD; // energy, mouth fire, orb glow, -
float gGloss = 0., gSoft = 0., gOrb = 0.;
vec3 gEmit = vec3(0.);
float dFill(float d){ float w = clamp(fwidth(d), 1e-5, .5)*.75; return 1.-smoothstep(-w, w, d); }
float dSmax(float a, float b, float k){ return -cSmin(-a, -b, k); }
float dEll3(vec3 p, vec3 r){ float k0=length(p/r), k1=length(p/(r*r)); return k0*(k0-1.)/max(k1,1e-4); }
`;
const OUT = /* glsl */`{
  vec3 Vd = normalize(vViewPosition);
  #if NUM_SUN_LIGHTS > 0
  vec3 L = sunLights[0].direction; vec3 LC = min(sunLights[0].color*RECIPROCAL_PI, vec3(1.2));
  #elif NUM_DIR_LIGHTS > 0
  vec3 L = directionalLights[0].direction; vec3 LC = min(directionalLights[0].color*RECIPROCAL_PI, vec3(1.));
  #else
  vec3 L = normalize(vec3(.4,.7,.5)); vec3 LC = vec3(.5);
  #endif
  float keep = 1.-max(gEye, gIn), nl = dot(normal, L), nv = max(dot(normal,Vd),0.);
  float nh = max(dot(normal, normalize(L+Vd+vec3(0.,1e-4,0.))), 0.), sp = pow(nh, 50.);
  outgoingLight += (LC*((smoothstep(.4,.75,sp)*.6+sp*.4)*.11 + pow(nh,6.)*.03)*smoothstep(0.,.3,nl) + vec3(.85,.92,1.)*pow(1.-nv,3.)*.05)*gGloss*keep*vAux.x;
  outgoingLight = mix(outgoingLight, max(outgoingLight, diffuseColor.rgb*.8), gSoft*keep);
  if (gOrb > 0.) {
    // crystal: deep core, bright caustic low inside, a crisp window highlight
    vec3 deep = uPal2[4], lite = uPal[4];
    float pulse = uD.z;
    vec3 c = mix(lite*.9, deep*.55, smoothstep(.15,.85,nv));
    float caus = smoothstep(.1,.9,dot(normal, normalize(vec3(.35,-.75,.55))));
    c += lite*caus*.9;
    c += lite*smoothstep(.55,.95,1.-nv)*.7;
    float hl = smoothstep(.93,.95,dot(normal, normalize(vec3(-.4,.55,.73))));
    float hl2 = smoothstep(.975,.985,dot(normal, normalize(vec3(.45,-.35,.82))));
    c = c*(.85+.9*pulse) + vec3(1.3)*max(hl, hl2*.6);
    outgoingLight = mix(outgoingLight, c + uFlash.rgb*uFlash.a, gOrb);
  }
  outgoingLight += gEmit;
}`;

// ---------- assembly ----------
/**
 * Wraps a kit definition.
 *  refine(mesh, S)   edits the baked body and adds parametric parts (once per species)
 *  maw               result of mouth()
 *  shade(S)          -> { head, body, face } GLSL, evaluated after the sculpt exists
 *  rig(ctx)          -> state;  pose(ctx, state);  post(ctx, state) after the face uniforms are set
 *  bounds            [[min],[max]] of the posed body;  shinyLook { line, ao, glow, outline }
 */
export function dragon(def) {
  let S = null, code = null;
  const C = () => (code ||= def.shade(S));
  const kdef = {
    ...def,
    get glslHead() { return LIB + (def.maw ? def.maw.head : '') + (C().head || ''); },
    get glsl() { return 'float part = floor(vFx.w+.5); vec3 fx = vFx.xyz;\n' + C().body; },
    get glslFace() { return (def.maw ? def.maw.frag : '') + (C().face || ''); },
    build(s) { S = s; def.build(s); },
    attach(ctx) {
      const geo = ctx.mesh.geometry;
      if (!geo.userData.refined) { const m = new Mesh(geo, S); def.refine(m, S); m.write(geo); }
      const box = def.bounds ? new THREE.Box3(V(def.bounds[0]), V(def.bounds[1])) : geo.boundingBox.clone();
      ctx.mesh.boundingBox.copy(box); box.getBoundingSphere(ctx.mesh.boundingSphere); ctx.mesh.boundingSphere.radius *= 1.7;
      const u = ctx.u; u.uD = { value: new THREE.Vector4() };
      const look = (ctx.shiny && def.shinyLook) || {};
      if (look.line) u.uLine.value.set(look.line); if (look.ao) u.uAO.value.set(look.ao); if (look.glow) u.uGlowC.value.set(look.glow);
      const mat = ctx.mesh.material, prev = mat.onBeforeCompile, vh = def.maw ? def.maw.head : '', vv = def.maw ? def.maw.vert : '';
      mat.customProgramCacheKey = () => 'hd|dragonfam-' + def.id;
      mat.onBeforeCompile = (s, r) => {
        prev.call(mat, s, r);
        s.vertexShader = s.vertexShader.replace('varying vec3 vHdL;', `varying vec3 vHdL; attribute vec4 aFx; varying vec4 vFx; uniform vec4 uFace;\n${vh}`).replace('vAux=aAux;', `vAux=aAux; vFx=aFx;\n${vv}\n`);
        s.fragmentShader = s.fragmentShader.replace('#if NUM_SUN_LIGHTS > 0\nif (uHdB.z < .5)', `${OUT}\n${def.outc || ''}\n#if NUM_SUN_LIGHTS > 0\nif (uHdB.z < .5)`);
      };
      const line = ctx.pivot.children.find((c) => c !== ctx.mesh && c.isSkinnedMesh);
      if (line) {
        const lm = line.material.clone(); if (look.outline) lm.color.set(look.outline);
        lm.customProgramCacheKey = () => 'dragonfam-line-' + def.id;
        lm.onBeforeCompile = (s) => {
          s.uniforms.uFace = u.uFace;
          s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nattribute vec4 aAux; uniform vec4 uFace;\n${vh}\n${def.maw ? '' : 'float dIn = 0.;'}`)
            .replace('#include <project_vertex>', `${vv}
vec4 mvPosition = modelViewMatrix * vec4(transformed, 1.);
float wpx = clamp(max(-mvPosition.z, .1)*.0022, .0012, .012)*aAux.z*(1.-.8*min(dIn*2.,1.));
mvPosition.xyz += normalize(normalMatrix * objectNormal)*wpx; mvPosition.z -= wpx*1.5;
gl_Position = projectionMatrix*mvPosition;`);
        };
        line.material = lm;
      }
      ctx.clips = kdef._p.clips;
      const st = (ctx.st = def.rig(ctx));
      return {
        update(dt) { def.post?.(ctx, st, dt); },
        flash(c, v) { st.flash?.(v); },
        dispose() { st.dispose?.(); line?.material.dispose(); },
      };
    },
    anim: { fall: 'none', ...def.anim, pose: (ctx) => def.pose(ctx, ctx.st) },
  };
  const mod = creature(kdef), pre = mod.preload, make = mod.make; let warm = false;
  mod.preload = () => pre().then(() => { if (!warm) { warm = true; make(false)?.dispose(); } });
  mod.make = (shiny) => { const c = make(shiny); if (c && def.bounds) c.zoff = ((def.bounds[0][2] + def.bounds[1][2]) / 2) * c.scale; return c; };
  return mod;
}

// ---------- animation channels ----------
/**
 * Friendly names over kit channels. map: { name: 'channel' }, alias: { both: ['nameL','nameR'] }.
 */
export function channels(map, alias = {}) {
  const taken = new Set(Object.values(map));
  const conv = (o) => {
    const r = {};
    for (const k in o) {
      if (alias[k]) for (const a of alias[k]) r[map[a]] = o[k];
      else if (map[k]) r[map[k]] = o[k];
      else if (taken.has(k) || taken.has(k + 'L')) throw new Error('channel taken: ' + k);
      else r[k] = o[k];
    }
    return r;
  };
  return {
    clip: (dur, keys, extra) => clip(dur, keys.map(([t, o, e]) => [t, conv(o), e]), extra),
    /** Full pose for battle, windup and strike, so kit defaults never leak in. */
    pose: (o) => ({ ...NEUTRAL, ...Object.fromEntries(Object.entries(conv(o)).flatMap(([k, v]) => (k in NEUTRAL ? [[k, v]] : [[k + 'L', v], [k + 'R', v]]))) }),
    view: (o) => { const v = {}; for (const n in map) Object.defineProperty(v, n, { get: () => o[map[n]], enumerable: true }); return v; },
  };
}
/** Fast variant: drop the lead-in and retime the remaining keys. */
export const fastOf = (c, times, dur) => ({ ...c, dur, keys: c.keys.slice(1).map((k, i) => ({ ...k, t: times[i] })) });

export class Spring {
  constructor(k = 120, c = 11) { this.x = 0; this.v = 0; this.k = k; this.c = c; this.init = false; }
  step(t, dt) { const n = Math.ceil(dt / 0.012), h = dt / Math.max(n, 1); for (let i = 0; i < n; i++) { this.v += ((t - this.x) * this.k - this.v * this.c) * h; this.x += this.v * h; } return this.x; }
  follow(t, dt, lim = 10) { if (!this.init) { this.x = t; this.init = true; } this.step(t, dt); this.x = clamp(this.x, -lim, lim); return this.x; }
}
export class Spring3 {
  constructor(k = 120, c = 12) { this.x = V(); this.v = V(); this.k = k; this.c = c; this.init = false; }
  step(t, dt) {
    if (!this.init) { this.x.copy(t); this.init = true; }
    const n = Math.ceil(dt / 0.012), h = dt / Math.max(n, 1), { x, v, k, c } = this;
    for (let i = 0; i < n; i++) { v.x += ((t.x - x.x) * k - v.x * c) * h; v.y += ((t.y - x.y) * k - v.y * c) * h; v.z += ((t.z - x.z) * k - v.z * c) * h; x.addScaledVector(v, h); }
    return x;
  }
}

// ---------- glow halos ----------
let haloGeo = null;
/** Soft additive halos around up to four points, drawn in one call. */
export function halos(color) {
  if (!haloGeo) {
    const c = [], idx = [];
    for (let i = 0; i < 4; i++) { for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) c.push(x, y, i); idx.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3); }
    haloGeo = new THREE.BufferGeometry();
    // zeroed positions keep the cards out of passes that substitute their own material
    haloGeo.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(c.length), 3)); haloGeo.setAttribute('aC', new THREE.Float32BufferAttribute(c, 3)); haloGeo.setIndex(idx);
    haloGeo.boundingBox = new THREE.Box3(V(), V()); haloGeo.boundingSphere = new THREE.Sphere(V(), 0.01);
  }
  const u = { uH: { value: [0, 1, 2, 3].map(() => new THREE.Vector4(0, 0, 0, 0)) }, uK: { value: new THREE.Vector4(0, 0, 0, 0) }, uC: { value: new THREE.Color(color) } };
  const mat = shader({
    uniforms: u, transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
    vertexShader: `attribute vec3 aC; uniform vec4 uH[4]; uniform vec4 uK; varying vec2 vC; varying float vK;
void main(){ int i = int(aC.z+.5); vec4 h = i==0?uH[0]:i==1?uH[1]:i==2?uH[2]:uH[3]; vC = aC.xy; vK = i==0?uK.x:i==1?uK.y:i==2?uK.z:uK.w;
  float S = length(modelMatrix[0].xyz); vec4 mv = modelViewMatrix*vec4(h.xyz,1.);
  mv.z += h.w*.45*S; mv.xy += aC.xy*h.w*S; gl_Position = projectionMatrix*mv; }`,
    fragmentShader: `uniform vec3 uC; varying vec2 vC; varying float vK;
void main(){ float r = length(vC); float g = max(1.-r,0.); gl_FragColor = vec4(uC*(g*g*g*.9+g*g*.25)*vK, 0.); }`,
  });
  const mesh = new THREE.Mesh(haloGeo, mat); mesh.frustumCulled = false; mesh.raycast = () => {}; mesh.renderOrder = 6;
  return { mesh, set(i, p, r, k) { u.uH.value[i].set(p.x, p.y, p.z, r); u.uK.value.setComponent(i, k); }, dispose() { mat.dispose(); } };
}

// ---------- serpents ----------
// The body is bound hanging straight down from the head joint J, belly facing +Z.
// Every segment bone hangs off the root and is placed along a solved centerline each frame.

export const SERPENT = channels({
  reach: 'hz', rise: 'hy', sway: 'hx', coil: 'aux', tuck: 'aux2', wave: 'wag', lift: 'tLift', lash: 'tCurl',
  fin: 'ear', flutter: 'beat', surge: 'puff', fire: 'jaw', curl: 'fold', bow: 'flap', hop: 'by', turnB: 'bz',
  orbit: 'fx', orbitR: 'fzL', shiver: 'fzR', slide: 'fyL', twistN: 'fyR', bulge: 'bend',
});

const _a = V(), _b = V(), _c = V(), _d = V(), _t = V(), _x = V(), _y = V(), _z = V(), _m4 = new THREE.Matrix4(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion();
const ZAX = V(0, 0, 1);

const NS = 24, RS = 96;
/** Sample a shape: NS neck steps and RS rear steps covering `reach` of arc length. */
function shapeOf(sh, reach) {
  const nc = curve(sh.neck), rc = curve([sh.neck[sh.neck.length - 1], ...sh.body]), rl = rc.getLength();
  const neck = nc.getSpacedPoints(NS), rear = [];
  const end = rc.getPointAt(1), dir = rc.getTangentAt(0.999);
  for (let i = 0; i <= RS; i++) { const d = (i / RS) * reach; rear.push(d <= rl ? rc.getPointAt(d / rl) : end.clone().addScaledVector(dir, d - rl)); }
  return { neck, rear, nl: nc.getLength() };
}

/**
 * cfg: { nb, J, rad(u), flat, shapes: { rest, curl, down, glide } each { neck:[pts], body:[pts] },
 *        center:[x,z], tailFrom, sway, rate, chin, jaw, ... }
 */
export function serpent(cfg) {
  const { nb, J, rad } = cfg, flat = cfg.flat ?? 0.95;
  const lens = (sh) => [curve(sh.neck).getLength(), curve([sh.neck[sh.neck.length - 1], ...sh.body]).getLength()];
  // the rest shape fixes the body's length and where the neck ends
  const [ln, lb] = lens(cfg.shapes.rest), len = ln + lb, seg = len / nb;
  const names = Array.from({ length: nb }, (_, i) => 'sp' + i);
  const bind = (s) => [J[0], J[1] - s, J[2]];
  const R = Float32Array.from({ length: nb + 1 }, (_, i) => rad(i / nb));
  const hs = cfg.headScale || 1, lead = cfg.lead || 4;
  const floor = Float32Array.from({ length: nb + 1 }, (_, i) => Math.max(R[i] * lerp(hs, 1, smooth(1, lead + 6, i)), cfg.clear?.(i / nb) || 0) * 1.0 + 0.005);
  let shapes = null;
  const [ox, oz] = cfg.offset || [0, 0];
  const build = () => {
    if (!shapes) {
      shapes = {};
      for (const k in cfg.shapes) { const sh = (shapes[k] = shapeOf(cfg.shapes[k], len)); for (const p of [...sh.neck, ...sh.rear]) { p.x += ox; p.z += oz; } }
    }
    return shapes;
  };
  const skin = (s) => {
    const b = smooth(cfg.join[0], cfg.join[1], s);
    return b >= 1 ? chainW(names, s / seg) : mixW(one('head'), 1 - b, chainW(names, Math.max(0, s) / seg), b);
  };
  const self = {
    ...cfg, center: [cfg.center[0] + ox, cfg.center[1] + oz], len, neckLen: ln, seg, names, bind, floor, skin,
    bones(S) { S.bone('head', 'root', J); for (let i = 0; i < nb; i++) S.bone(names[i], 'root', bind(i * seg)); },
    boneAt: (u) => names[clamp(Math.floor(u * nb), 0, nb - 1)],
    /** Conform the sculpted neck stub onto the tube and add the tube itself. */
    build(m) {
      const [c0, c1] = cfg.conform, p = V(), n = V(), rn = V();
      for (let i = 0; i < m.count; i++) {
        m.at(i, p); const s = J[1] - p.y, c = smooth(c0, c1, s);
        if (c > 0) {
          const x = p.x - J[0], z = (p.z - J[2]) / flat, l = Math.hypot(x, z) || 1e-4, r = rad(Math.max(0, s) / len) * (1 - 0.15 * smooth(c1, c1 + 0.025, s));
          p.x = J[0] + lerp(x, (x / l) * r, c); p.z = J[2] + lerp(z, (z / l) * r, c) * flat; m.set(i, p);
          m.setN(i, m.nrm(i, n).lerp(rn.set(x / l, 0, z / l / flat).normalize(), c).normalize());
          m.ao(i, lerp(m.ao(i), 1, c)); m.line(i, 1 - smooth(c1, c1 + 0.02, s));
        }
        const b = smooth(cfg.join[0], cfg.join[1], s);
        if (b > 0) m.w[i] = mixW(m.w[i], 1 - b, chainW(names, Math.max(0, s) / seg), b);
      }
      const s0 = lerp(c0, c1, 0.4), rings = cfg.rings || nb * 4, nu = cfg.nu || 22;
      m.grid(nu, rings, (u, v) => {
        const s = lerp(s0, len, v), t = s / len, a = u * TAU;
        const r = rad(t) * lerp(0.93, 1.004, smooth(s0, c1, s)) * (v >= 1 ? 0 : 1);
        const ca = Math.sin(a), sa = Math.cos(a); // a = 0 on the belly
        const dr = (rad(Math.min(1, t + 0.005)) - rad(Math.max(0, t - 0.005))) / (0.01 * len);
        const C = V(J[0], J[1] - s, J[2]);
        return { p: V(C.x + ca * r, C.y, C.z + sa * r * flat), n: v >= 1 ? V(0, -1, 0) : V(ca, dr, sa / flat).normalize(), w: skin(s), fx: [s, 0, 0] };
      }, { wrap: true, id: 1 });
    },
    rig(ctx) {
      const arr = (k) => Array.from({ length: k }, () => V());
      return {
        shapes: build(), k: SERPENT.view(ctx.o), B: names.map((n) => ctx.B[n]), N: arr(NS + 1), Rr: arr(RS + 1), P: arr(nb + 1), D: arr(nb + 1), F: arr(nb + 1), acc: new Float32Array(RS + 1),
        head: new Spring3(cfg.stiff || 150, 15), lag: new Spring3(70, 10), lash: new Spring(60, 7), lift: new Spring(70, 8), fin: new Spring(130, 9), jaw: new Spring(260, 22),
        hq: new THREE.Quaternion(), ph: Math.random() * 6, glide: 0, gph: 0, fl: 0, energy: 0, open: 0,
        prev: V(), vel: V(), probes: probes(ctx, 'head', (b) => !b.startsWith('sp')),
      };
    },
    pose(ctx, st) { solve(self, ctx, st); },
  };
  return self;
}

/** Extreme vertices per bone, for keeping parts above the floor. */
export function probes(ctx, key, keep) {
  const g = ctx.mesh.geometry; g.userData.probes ||= {};
  if (!g.userData.probes[key]) {
    const A = g.attributes, dirs = [];
    for (let x = -1; x <= 1; x++) for (let y = -1; y <= 1; y++) for (let z = -1; z <= 1; z++) if (x || y || z) dirs.push(V(x, y, z).normalize());
    const per = new Map();
    for (let i = 0; i < A.position.count; i++) {
      const b = A.skinIndex.getX(i); if (!keep(ctx.bones[b].name)) continue;
      if (!per.has(b)) per.set(b, { best: new Float32Array(26).fill(-1e9), idx: new Int32Array(26) });
      const e = per.get(b), x = A.position.getX(i), y = A.position.getY(i), z = A.position.getZ(i);
      for (let d = 0; d < 26; d++) { const s = x * dirs[d].x + y * dirs[d].y + z * dirs[d].z; if (s > e.best[d]) { e.best[d] = s; e.idx[d] = i; } }
    }
    g.userData.probes[key] = [...per].map(([b, e]) => [b, [...new Set(e.idx)].map((i) => V().fromBufferAttribute(A.position, i).sub(ctx.bones[b].userData.bind))]);
  }
  return g.userData.probes[key].map(([b, pts]) => ({ b: ctx.bones[b], pts }));
}
const _pm = new THREE.Matrix4();
/** Lowest y of the probed points in pivot space (or in `outer` space when given a matrix). */
export function lowest(list, outer) {
  let lo = 1e9;
  for (const { b, pts } of list) {
    b.updateMatrix(); _pm.copy(b.matrix);
    for (let p = b.parent; p && p.isBone; p = p.parent) { p.updateMatrix(); _pm.premultiply(p.matrix); }
    if (outer) _pm.premultiply(outer);
    const e = _pm.elements;
    for (const p of pts) { const y = e[1] * p.x + e[5] * p.y + e[9] * p.z + e[13]; if (y < lo) lo = y; }
  }
  return lo;
}

function pathLen(P, a, b) { let L = 0; for (let i = a; i < b; i++) L += P[i].distanceTo(P[i + 1]); return L; }
function measure(src, acc, n) { acc[0] = 0; for (let i = 0; i < n; i++) acc[i + 1] = acc[i] + src[i].distanceTo(src[i + 1]); return acc[n]; }
function blendShape(st, sh, w) {
  for (let i = 0; i <= NS; i++) st.N[i].lerp(sh.neck[i], w);
  for (let i = 0; i <= RS; i++) st.Rr[i].lerp(sh.rear[i], w);
  st.nl = lerp(st.nl, sh.nl, w);
}
const _acc2 = new Float32Array(NS + 1);
/** Whole-body turn driven by clip progress, for clips tagged with `spin: [k0, k1, turns]`. */
export function spinOf(ctx, clips) {
  const sp = ctx.clip && clips[ctx.clip]?.spin;
  return sp ? smooth(sp[0], sp[1], ctx.k) * sp[2] * TAU : 0;
}
function solve(S, ctx, st) {
  const { B, o, t, dt, bat, pivot } = ctx, k = st.k, { nb, seg, floor } = S, { shapes, N, Rr, P, D, F, acc } = st;
  const dn = clamp(o.down, 0, 1), live = 1 - dn, curl = clamp(k.curl, 0, 1) * live;
  if (dt > 0) st.glide = damp(st.glide, ctx.mv * (ctx.clip && ctx.clip !== 'fidget' ? 0.2 : 1), 5, dt);
  const go = smooth(0, 1, st.glide) * live;
  pivot.position.set(0, Math.max(0, k.hop), k.slide); pivot.rotation.set(0, spinOf(ctx, ctx.clips) + k.turnB, 0); pivot.scale.set(1, 1, 1);

  const wave = Math.max(0, k.wave);
  st.ph += dt * (S.rate + wave * 2.6 + bat * 0.7 + go * 2.5);
  st.gph += dt * 6.5 * go; st.fl += dt * (14 + 10 * Math.max(0, k.flutter));
  const ph = st.ph, U = S.unit;

  // ---- target shape ----
  for (let i = 0; i <= NS; i++) N[i].copy(shapes.rest.neck[i]);
  for (let i = 0; i <= RS; i++) Rr[i].copy(shapes.rest.rear[i]);
  st.nl = shapes.rest.nl;
  if (go > 0.001) blendShape(st, shapes.glide, go);
  if (curl > 0) blendShape(st, shapes.curl, curl);
  const tuck = clamp(k.tuck, -1, 1), [cx, cz] = S.center;
  if (tuck) for (let i = 1; i <= RS; i++) { const w = smooth(0, 0.15, i / RS) * tuck * 0.1; Rr[i].x = lerp(Rr[i].x, cx, w); Rr[i].z = lerp(Rr[i].z, cz, w); }
  if (dn > 0) blendShape(st, shapes.down, smooth(0, 1, dn));

  // ---- head offset ----
  const sw = (S.sway + wave * S.sway * 1.3 + bat * S.sway * 0.4) * live * (1 - curl);
  const orb = k.orbitR;
  _t.set((k.sway + Math.sin(ph) * sw + Math.sin(k.orbit) * orb + Math.sin(st.gph) * 0.03 * U * go + o.hyaw * 0.03 * U - o.side * 0.2 * U) * live,
    (k.rise + Math.sin(ph * 2) * sw * 0.25 + Math.cos(k.orbit) * orb * 0.6 + Math.sin(t * 2) * 0.008 * U) * live,
    (k.reach + o.lean * 0.15 * U + Math.sin(k.orbit + 1.57) * orb * 0.3) * live);
  const hd = st.head.step(_t, dt), lg = st.lag.step(_t, dt);
  if (dt > 0) { st.vel.subVectors(hd, st.prev).divideScalar(dt).clampLength(0, 5); st.prev.copy(hd); }

  const coil = clamp(k.coil, -1.2, 1.2) * live, sh = k.shiver * 0.006 * U;
  const lash = st.lash.follow(k.lash, dt, 2), lift = st.lift.follow(k.lift, dt, 2);
  for (let i = 0; i < NS; i++) {
    const c = N[i], u = i / NS, w = 1 - smooth(0, 1, u), mid = Math.sin(u * Math.PI);
    _a.lerpVectors(hd, lg, smooth(0.05, 0.6, u));
    c.x += _a.x * w; c.z += _a.z * w; c.y += _a.y * (1 - u);
    c.z -= coil * S.coilK * mid;
    c.z += k.bow * S.coilK * Math.sin(Math.min(1, u * 1.15) * Math.PI) * live;
    c.x += Math.sin(ph - u * 4.2 + 0.8) * (sw * 0.7 + wave * 0.02 * U) * mid;
    c.x += k.twistN * S.coilK * Math.sin(u * TAU) * live;
    if (sh) { c.x += Math.sin(t * 61 + i * 0.3) * sh * w; c.y += Math.sin(t * 73 + i * 0.2) * sh * w; }
  }

  // ---- head orientation ----
  const yaw = (clamp(o.hyaw, -1.3, 1.3) + o.twist * 0.5 + (Math.sin(ph + 0.5) * sw * 1.6) / U + (hd.x * 0.8) / U) * live;
  const pitch = (S.chin + o.hp + (k.reach * 0.25) / U) * live, roll = (o.hr - (Math.sin(ph) * sw * 1.5) / U) * live;
  const ch = S.curlHead;
  euler(st.hq, pitch + curl * ch[0], yaw + curl * ch[1], roll + curl * ch[2]);
  if (dn > 0) st.hq.slerp(euler(_q, S.downHead[0], S.downHead[1], S.downHead[2]), smooth(0.2, 1, dn));

  // ---- neck: part of any change in length is taken up by bowing, the rest slides along the body ----
  let Lc = pathLen(N, 0, NS);
  const want = lerp(Lc, st.nl, 0.5);
  _c.subVectors(N[0], N[NS]).normalize();
  _d.addVectors(N[0], N[NS]).multiplyScalar(0.5); _b.subVectors(N[NS >> 1], _d); _b.addScaledVector(_c, -_b.dot(_c));
  _b.multiplyScalar(1 / U).add(_a.set(0, 0, -0.1)); _b.addScaledVector(_c, -_b.dot(_c)).normalize();
  const chord = Math.max(N[0].distanceTo(N[NS]), 1e-3), sag = (L) => Math.sqrt(Math.max(0, (3 * chord * (L - chord)) / 8));
  for (let it = 0; it < 3 && Math.abs(Lc - want) > want * 0.01; it++) {
    const push = clamp((sag(want) - sag(Lc)) * 0.9, -0.08 * U, 0.12 * U);
    for (let i = 1; i < NS; i++) N[i].addScaledVector(_b, push * Math.sin((i / NS) * Math.PI));
    Lc = pathLen(N, 0, NS);
  }
  // lead the first rings out of the head
  _z.set(0, -1, 0).applyQuaternion(st.hq);
  const lead = S.lead || 4, leadL = lead * seg;
  for (let i = 1; i < NS; i++) { const d = (i / NS) * Lc; if (d > leadL * 1.3) break; N[i].lerp(_a.copy(N[0]).addScaledVector(_z, d), 0.8 * (1 - d / (leadL * 1.3))); }
  Lc = measure(N, _acc2, NS);
  measure(Rr, acc, RS);
  // The neck stretches to hold the anchor in place; past its limits the body slides along the path.
  const L0 = S.neckLen, fit = clamp(Lc / L0, S.give[0], S.give[1]), used = Lc / fit;
  for (let i = 0, j = 0, m = 0; i <= nb; i++) {
    const d = i * seg;
    if (d <= used) { const e = d * fit; while (j < NS - 1 && _acc2[j + 1] < e) j++; P[i].lerpVectors(N[j], N[j + 1], (e - _acc2[j]) / Math.max(_acc2[j + 1] - _acc2[j], 1e-7)); }
    else { const e = d - used; while (m < RS - 1 && acc[m + 1] < e) m++; P[i].lerpVectors(Rr[m], Rr[m + 1], (e - acc[m]) / Math.max(acc[m + 1] - acc[m], 1e-7)); }
  }
  const na = clamp(used / seg, 4, nb - 10);

  // ---- undulation along the body ----
  for (let i = Math.ceil(na); i <= nb; i++) {
    const c = P[i], u = (i - na) / (nb - na), tk = smooth(S.tailFrom, 1, u) * live, on = smooth(0, 0.25, u);
    _a.set(c.x - cx, 0, c.z - cz); _a.divideScalar(_a.length() || 1);
    const amp = (S.ripple + wave * S.ripple * 2.2 + go * S.ripple * 3) * on * live;
    c.addScaledVector(_a, Math.sin(u * 13 - ph * 1.6) * amp * (1 - go));
    c.x += Math.sin(u * 9 - st.gph) * 0.07 * U * go * on;
    c.y += (Math.cos(u * 11 - ph * 1.6) * 0.5 + 0.5) * amp * (0.8 + go * 1.2);
    const tw = Math.sin(ph * 1.7 - u * 9) * (0.05 + 0.06 * wave) * U, t2 = tk * tk;
    c.x += (tw + lash * S.lashK) * t2; c.z += Math.cos(ph * 1.3 - u * 8) * 0.03 * U * tk + Math.abs(lash) * S.lashK * 0.3 * tk;
    c.y += lift * S.liftK * t2 * (1 - go * 0.5);
  }

  // soften the join and any kink, then hold the floor
  for (let it = 0; it < 3; it++) {
    for (let i = 1; i < nb; i++) {
      _a.subVectors(P[i], P[i - 1]).normalize(); _b.subVectors(P[i + 1], P[i]).normalize();
      const lim = Math.cos(Math.min(0.7, (seg / Math.max(floor[i], 0.02)) * 0.75)), cs = _a.dot(_b);
      const w = Math.max(cs < lim ? Math.min(0.5, (lim - cs) * 5) : 0, 0.35 * (1 - smooth(2, 5, Math.abs(i - na))));
      if (w > 0) P[i].lerp(_d.addVectors(P[i - 1], P[i + 1]).multiplyScalar(0.5), w);
    }
    for (let i = 1; i <= nb; i++) if (P[i].y < floor[i]) P[i].y = floor[i];
  }

  // ---- frames: F is the belly direction ----
  for (let i = 0; i <= nb; i++) D[i].subVectors(P[Math.min(nb, i + 1)], P[Math.max(0, i - 1)]).normalize();
  const fwd = _x.set(0, 0, 1).applyQuaternion(st.hq);
  for (let i = 0; i <= nb; i++) {
    _a.set(P[i].x - cx, 0, P[i].z - cz).normalize();
    const steep = smooth(0.45, 0.9, Math.abs(D[i].y));
    // on the ground the belly faces down and a little outward; a raised tail turns it forward
    _b.set(0, -1, 0).addScaledVector(_a, S.show ?? 0.55);
    if (i > na) _b.lerp(_c.set(_a.x * 0.5, 0, 0.6 + _a.z * 0.5).normalize(), steep);
    else _b.copy(fwd).add(_c.set(0, -0.6, 0)).normalize().lerp(_d.set(0, -1, 0).addScaledVector(_a, S.show ?? 0.55).addScaledVector(fwd, 0.5), smooth(0.55, 1, i / na) * (1 - steep * 0.5));
    if (dn > 0) _b.lerp(_c.copy(fwd).add(_d.set(0, -0.3, 0)), dn * (1 - smooth(na * 0.5, na + 6, i)));
    F[i].copy(_b);
  }
  for (let i = 0; i <= nb; i++) { F[i].addScaledVector(D[i], -F[i].dot(D[i])); if (F[i].lengthSq() < 1e-5) F[i].copy(i ? F[i - 1] : fwd); F[i].normalize(); }
  for (let pass = 0; pass < 8; pass++) for (let i = 1; i < nb; i++) { F[i].lerp(_a.addVectors(F[i - 1], F[i + 1]), 0.5); F[i].addScaledVector(D[i], -F[i].dot(D[i])).normalize(); }

  const hs = S.headScale || 1;
  for (let i = 0; i < nb; i++) {
    _y.copy(D[i]).negate(); _x.crossVectors(_y, F[i]).normalize(); _z.crossVectors(_x, _y);
    const b = st.B[i]; b.position.copy(P[i]); b.quaternion.setFromRotationMatrix(_m4.makeBasis(_x, _y, _z));
    if (i < lead + 2) b.quaternion.slerp(st.hq, (1 - i / (lead + 2)) ** 1.5);
    let g = k.bulge ? 1 + k.bulge * 0.12 * Math.sin(clamp(i / na, 0, 1) * Math.PI) : 1;
    if (hs !== 1) g *= lerp(hs, 1, smooth(1, lead + 6, i));
    if (g !== 1) b.scale.set(g, 1, g);
  }
  B.head.position.copy(P[0]); B.head.quaternion.copy(st.hq); B.head.scale.setScalar(hs);

  // ---- face and fins ----
  const open = (st.open = clamp(st.jaw.follow(clamp(o.mouth, 0, 1.3), dt, 1.4), 0, 1.3));
  B.maw.rotation.x = open * S.jaw;
  const fin = st.fin.follow(k.fin * live - go * 0.4 - dn * 1.3, dt, 1.6), flut = Math.max(0, k.flutter) * live;
  const drag = clamp(st.vel.z * 0.25 / U, -0.4, 0.4), drop = clamp(st.vel.y * 0.3 / U, -0.4, 0.4);
  for (let s = 0; s < 2; s++) {
    const sg = s ? -1 : 1, a = B[s ? 'finR' : 'finL'], b = B[s ? 'finTipR' : 'finTipL'];
    const tw = burst(t, 4.3, 0.5, s * 1.9) * Math.sin(t * 30) * 0.18 * live;
    const idle = Math.sin(ph * 1.3 + s) * 0.05 * live;
    const fl = Math.sin(st.fl) * 0.4 * flut, fl2 = Math.sin(st.fl - 1.1) * 0.35 * flut;
    // +fin spreads the fins forward and up, -fin sweeps them back
    euler(a.quaternion, -dn * 0.5, sg * (-fin * 0.45 + drag + idle + fl + tw), sg * (fin * 0.18 - drop + fl * 0.4));
    euler(b.quaternion, 0, sg * (-fin * 0.2 + drag * 0.6 + fl2 + tw), sg * (-drop * 0.6 + fin * 0.1));
  }
  st.energy = dt > 0 ? damp(st.energy, clamp(k.surge, 0, 1.5), 10, dt) : clamp(k.surge, 0, 1.5);

  // keep the head out of the floor
  const lo = lowest(st.probes) + pivot.position.y;
  if (lo < 0.005) {
    const up = 0.005 - lo; B.head.position.y += up;
    for (let i = 0; i < na; i++) st.B[i].position.y += up * (1 - smooth(0, na, i));
  }
}

/** Shared body shading for the serpents, continuous across the head and the tube. `edge` is the belly's half-width in radians. */
export function serpentSkin(S, { edge = 1.25, start = 0.08, round = 0.1, end = 0.9, r = 0.1, scutes = 0 }) {
  return /* glsl */`
  vec3 bq = p - ${g3(S.J)};
  float s = -bq.y, ang = atan(abs(bq.x), bq.z/${f(S.flat ?? 0.95)}+1e-5), u = s/${f(S.len)};
  vec3 skin = mix(uPal[0], uPal2[0], smoothstep(1.3,3.1,ang)*.8);
  float e = ${f(edge)}*pow(max(1.-pow(1.-clamp((s-${f(start)})/${f(round)},0.,1.),2.),0.),.75)*(1.-smoothstep(${f(end - 0.25)},${f(end)},u)*.85);
  float bd = max((ang-e)*${f(r)}, ${f(start)}-s+.001);
  float bm = dFill(bd);
  vec3 bc = mix(uPal[1], uPal2[1], smoothstep(.2,1.,ang/max(e,.01))*.7);
  ${scutes ? `float sc = abs(fract(s/${f(scutes)} + .05*ang*ang)-.5); bc *= 1.-.06*(1.-smoothstep(.0,.06,sc))*(1.-smoothstep(.1,.3,fwidth(s/${f(scutes)})));` : ''}
  col = mix(skin, bc, bm); gGloss = mix(1., .5, bm);
  float pulse = pow(.5+.5*sin(u*22.+uFace.w*12.), 5.)*uD.x*smoothstep(0.,.1,s);
  col = mix(col, uGlowC, pulse*.4); gEmit += uGlowC*pulse*.35;`;
}

/** Points along a spiral on the ground. a0, a1 in radians (0 = +Z, rising toward +X). r(u), y(u). */
export function spiral(c, a0, a1, n, r, y, sx = 1, sz = 1) {
  const out = [];
  for (let i = 0; i <= n; i++) { const u = i / n, a = lerp(a0, a1, u), R = r(u); out.push([c[0] + Math.sin(a) * R * sx, y(u), c[1] + Math.cos(a) * R * sz]); }
  return out;
}

/** Places a fin drawn in 2D (x outward/back, y up) beside the head. */
export function finFrame(origin, out, up) {
  const O = V(origin), X = V(out).normalize(), Y = V(up); Y.addScaledVector(X, -Y.dot(X)).normalize();
  const Z = V().crossVectors(X, Y);
  return { Z, at: (x, y, z = 0) => O.clone().addScaledVector(X, x).addScaledVector(Y, y).addScaledVector(Z, z) };
}
export const facing = (n) => new THREE.Quaternion().setFromUnitVectors(ZAX, V(n).normalize());

/** Open 2D polyline through points, keeping sharp corners marked [x, y, 1]. Returns { at(u), us }. */
export function edgeLine(pts, n = 40) {
  const dense = [];
  const L = pts.length, get = (i) => pts[clamp(i, 0, L - 1)];
  for (let i = 0; i < L - 1; i++) {
    const a = get(i), b = get(i + 1), p0 = a[2] ? a : get(i - 1), p3 = b[2] ? b : get(i + 2);
    for (let k = 0; k < 10; k++) {
      const t = k / 10, t2 = t * t, t3 = t2 * t, o = [0, 0, k === 0 && (i === 0 || !!a[2])];
      for (let c = 0; c < 2; c++) o[c] = 0.5 * (2 * a[c] + (b[c] - p0[c]) * t + (2 * p0[c] - 5 * a[c] + 4 * b[c] - p3[c]) * t2 + (3 * a[c] - p0[c] - 3 * b[c] + p3[c]) * t3);
      dense.push(o);
    }
  }
  dense.push([...pts[L - 1].slice(0, 2), true]);
  const acc = [0]; for (let i = 1; i < dense.length; i++) acc.push(acc[i - 1] + Math.hypot(dense[i][0] - dense[i - 1][0], dense[i][1] - dense[i - 1][1]));
  const tot = acc[acc.length - 1], us = [];
  const cs = dense.map((d, i) => (d[2] ? i : -1)).filter((i) => i >= 0);
  for (let c = 0; c < cs.length - 1; c++) {
    const a = acc[cs[c]], b = acc[cs[c + 1]], m = Math.max(2, Math.round((n * (b - a)) / tot));
    for (let k = 0; k < m; k++) us.push((a + ((b - a) * k) / m) / tot);
  }
  us.push(1);
  const at = (u) => { const d = clamp(u, 0, 1) * tot; let i = 1; while (i < acc.length - 1 && acc[i] < d) i++; const t = (d - acc[i - 1]) / Math.max(acc[i] - acc[i - 1], 1e-9); return [lerp(dense[i - 1][0], dense[i][0], t), lerp(dense[i - 1][1], dense[i][1], t)]; };
  return { at, us };
}

// ---------- biped rigging ----------
const UP = V(0, 1, 0), XA = V(1, 0, 0);
export function aim(out, dir, pole) {
  _y.copy(dir).normalize(); _x.crossVectors(_y, pole); if (_x.lengthSq() < 1e-8) _x.set(1, 0, 0); _x.normalize(); _z.crossVectors(_x, _y);
  return out.setFromRotationMatrix(_m4.makeBasis(_x, _y, _z));
}
/** Model-space forward kinematics. */
export class Rig {
  constructor(ctx) {
    this.bones = ctx.bones; this.B = ctx.B;
    for (const b of this.bones) { b.userData.wp = V(); b.userData.wq = new THREE.Quaternion(); }
  }
  fk(b) {
    const u = b.userData;
    if (!b.parent.isBone) { u.wp.copy(b.position); u.wq.copy(b.quaternion); return b; }
    const p = b.parent.userData; u.wp.copy(b.position).applyQuaternion(p.wq).add(p.wp); u.wq.multiplyQuaternions(p.wq, b.quaternion); return b;
  }
  all() { for (const b of this.bones) this.fk(b); }
  rot(b, x, y, z) { euler(b.quaternion, x, y, z); return this.fk(b); }
  setQ(b, q) { b.quaternion.copy(b.parent.userData.wq).invert().multiply(q); return this.fk(b); }
}

/** Two-bone IK limb. */
export class Limb {
  constructor(rig, up, lo, end, pole) {
    Object.assign(this, { rig, up: rig.B[up], lo: rig.B[lo], end: rig.B[end], pole: V(pole).normalize() });
    const h = this.up.userData.bind, k = this.lo.userData.bind, a = this.end.userData.bind;
    this.rest = a.clone(); this.l1 = h.distanceTo(k); this.l2 = k.distanceTo(a);
    this.i1 = aim(new THREE.Quaternion(), V().subVectors(k, h), this.pole).invert();
    this.i2 = aim(new THREE.Quaternion(), V().subVectors(a, k), this.pole).invert();
    this.D = V(); this.K = V(); this.E = V(); this.P = V(); this.Q = new THREE.Quaternion();
  }
  solve(target, pole = this.pole, endQ) {
    const { rig, up, lo, D, K, E, P, Q, l1, l2 } = this;
    rig.fk(up); const H = up.userData.wp;
    D.subVectors(target, H); let d = Math.max(D.length(), 1e-5); D.divideScalar(d);
    d = clamp(d, (l1 + l2) * 0.4, (l1 + l2) * 0.995);
    const al = (l1 * l1 - l2 * l2 + d * d) / (2 * d), hg = Math.sqrt(Math.max(0, l1 * l1 - al * al));
    P.copy(pole).addScaledVector(D, -pole.dot(D)).normalize();
    K.copy(H).addScaledVector(D, al).addScaledVector(P, hg); E.copy(H).addScaledVector(D, d);
    rig.setQ(up, aim(Q, _a.subVectors(K, H), pole).multiply(this.i1));
    rig.setQ(lo, aim(Q, _a.subVectors(E, K), pole).multiply(this.i2));
    if (endQ) rig.setQ(this.end, endQ); else rig.fk(this.end);
  }
}

/** A chain laid out segment by segment in model space, kept above the floor. */
export class Tail {
  constructor(rig, names, tip, radii) {
    this.rig = rig; this.b = names.map((n) => rig.B[n]); this.n = this.b.length; this.radii = radii;
    const pts = [...this.b.map((b) => b.userData.bind.clone()), V(tip)];
    this.dir = []; this.len = [];
    for (let i = 0; i < this.n; i++) { const d = V().subVectors(pts[i + 1], pts[i]); this.len.push(d.length()); this.dir.push(d.normalize()); }
    this.p = pts.map((p) => p.clone()); this.q = new THREE.Quaternion(); this.f = new THREE.Quaternion(); this.d = V(); this.ax = V(); this.o = { yaw: 0, pitch: 0, to: null, mix: 0 };
  }
  /** bend(i, f, out) fills per-segment yaw and pitch increments, and optionally a direction `to` to blend toward. The ground is the plane dot(up, p) = floor. */
  pose(frame, bend, floor = 0, up = UP) {
    const { rig, b, p, q, f: F, d } = this;
    rig.fk(b[0]); p[0].copy(b[0].userData.wp); q.copy(b[0].parent.userData.wq); F.copy(frame);
    for (let i = 0; i < this.n; i++) {
      this.o.yaw = this.o.pitch = this.o.mix = 0; bend(i, (i + 1) / this.n, this.o);
      d.copy(this.dir[i]).applyQuaternion(F);
      if (this.o.yaw) { _q2.setFromAxisAngle(up, this.o.yaw); F.premultiply(_q2); d.applyQuaternion(_q2); }
      if (this.o.pitch) { this.ax.crossVectors(d, up); if (this.ax.lengthSq() < 1e-4) this.ax.copy(XA); _q2.setFromAxisAngle(this.ax.normalize(), this.o.pitch); F.premultiply(_q2); d.applyQuaternion(_q2); }
      if (this.o.mix > 0) d.lerp(this.o.to, this.o.mix).normalize();
      const L = this.len[i], lo = floor + this.radii[i + 1] * 1.02 + 0.008, h0 = p[i].dot(up), dy0 = d.dot(up);
      if (h0 + dy0 * L < lo) {
        const dy = clamp((lo - h0) / L, -0.95, 0.95);
        d.addScaledVector(up, -dy0); if (d.lengthSq() < 1e-6) d.set(0, 0, -1).addScaledVector(up, up.z);
        d.normalize().multiplyScalar(Math.sqrt(1 - dy * dy)).addScaledVector(up, dy);
      }
      p[i + 1].copy(p[i]).addScaledVector(d, L);
      q.premultiply(_q2.setFromUnitVectors(_a.copy(this.dir[i]).applyQuaternion(q), d));
      rig.setQ(b[i], q);
    }
  }
}

/** Foot cycle: [forward -1..1, lift 0..1]. */
export function stepCycle(ph, out, duty = 0.55) {
  const u = ((ph % 1) + 1) % 1;
  if (u < duty) { out[0] = 1 - (2 * u) / duty; out[1] = 0; } else { const s = (u - duty) / (1 - duty); out[0] = -1 + 2 * s * s * (3 - 2 * s); out[1] = Math.sin(s * Math.PI); }
  return out;
}
