// Shared helpers for Seel, Dewgong and Cloyster: parametric surfaces merged into the baked kit
// mesh, spine skinning, shader hooks, named clip channels and ground contact.
import * as THREE from 'three';
import { creature, clip } from '../kit/index.js';
import { clamp, lerp, smooth } from '../../../core.js';

export { clamp, lerp, smooth };
export const TAU = Math.PI * 2;
export const V = (x = 0, y = 0, z = 0) => (Array.isArray(x) ? new THREE.Vector3(x[0], x[1], x[2]) : x.isVector3 ? x.clone() : new THREE.Vector3(x, y, z));
export const A = (v) => [v.x, v.y, v.z];
export const f = (v) => (+v).toFixed(5);
const v2 = (a, b) => `vec2(${f(a)},${f(b)})`;
export const v3 = (a) => { const v = V(a); return `vec3(${f(v.x)},${f(v.y)},${f(v.z)})`; };
export const gauss = (x, w) => Math.exp(-(x / w) * (x / w));

// ---------- curves ----------
/** Smooth monotone 1D profile through [[t, value], ...]. */
export function profile(keys) {
  const n = keys.length, X = keys.map((k) => k[0]), Y = keys.map((k) => k[1]), D = [], M = [];
  for (let i = 0; i < n - 1; i++) D.push((Y[i + 1] - Y[i]) / (X[i + 1] - X[i]));
  M[0] = D[0]; M[n - 1] = D[n - 2];
  for (let i = 1; i < n - 1; i++) M[i] = D[i - 1] * D[i] <= 0 ? 0 : (D[i - 1] + D[i]) / 2;
  for (let i = 0; i < n - 1; i++) {
    if (D[i] === 0) { M[i] = M[i + 1] = 0; continue; }
    const a = M[i] / D[i], b = M[i + 1] / D[i], s = a * a + b * b;
    if (s > 9) { const t = 3 / Math.sqrt(s); M[i] = t * a * D[i]; M[i + 1] = t * b * D[i]; }
  }
  return (t) => {
    if (t <= X[0]) return Y[0]; if (t >= X[n - 1]) return Y[n - 1];
    let i = 0; while (t > X[i + 1]) i++;
    const h = X[i + 1] - X[i], u = (t - X[i]) / h, u2 = u * u, u3 = u2 * u;
    return (2 * u3 - 3 * u2 + 1) * Y[i] + (u3 - 2 * u2 + u) * h * M[i] + (-2 * u3 + 3 * u2) * Y[i + 1] + (u3 - u2) * h * M[i + 1];
  };
}

/** Arc-length sampled spline. c(t) -> point, c.tan(t), c.len. */
export function curve(pts) {
  const c = new THREE.CatmullRomCurve3(pts.map((p) => V(p)), false, 'centripetal');
  c.arcLengthDivisions = 400;
  const fn = (t) => c.getPointAt(clamp(t, 0, 1));
  fn.tan = (t) => c.getTangentAt(clamp(t, 0, 1));
  fn.len = c.getLength();
  return fn;
}

/** Frames carried along a curve. */
function frames(c, n, up = [0, 1, 0]) {
  const F = []; let U = V(up).normalize();
  const T0 = c.tan(0); if (Math.abs(U.dot(T0)) > 0.97) U = Math.abs(T0.y) < 0.9 ? V(0, 1, 0) : V(0, 0, 1);
  for (let j = 0; j <= n; j++) {
    const t = j / n, T = c.tan(t), S = V().crossVectors(U, T).normalize(), N = V().crossVectors(T, S);
    U = N; F.push({ t, C: c(t), T, S, N });
  }
  return F;
}

// ---------- skin weights ----------
/** Weights along a chain; `at` is the parameter of each bone's center of influence. */
export function chainW(bones, at, soft = 1) {
  return (t) => {
    if (t <= at[0]) return [[bones[0], 1]];
    for (let i = 0; i < at.length - 1; i++) if (t <= at[i + 1]) {
      const w = smooth(0.5 - soft / 2, 0.5 + soft / 2, (t - at[i]) / (at[i + 1] - at[i]));
      return [[bones[i], 1 - w], [bones[i + 1], w]];
    }
    return [[bones[bones.length - 1], 1]];
  };
}
const asW = (w) => (typeof w === 'string' ? [[w, 1]] : w);
export function mixW(a, b, k) {
  a = asW(a); b = asW(b);
  if (k <= 0.001) return a; if (k >= 0.999) return b;
  const m = new Map();
  for (const [n, w] of a) m.set(n, (m.get(n) || 0) + w * (1 - k));
  for (const [n, w] of b) m.set(n, (m.get(n) || 0) + w * k);
  return [...m];
}
function writeW(si, sw, i, w, bi) {
  const L = asW(w).filter((e) => e[1] > 0.004).sort((a, b) => b[1] - a[1]).slice(0, 4);
  let tot = 0; for (const e of L) tot += e[1];
  let acc = 0;
  for (let k = 0; k < 4; k++) {
    const e = L[k]; let b = 0, q = 0;
    if (e) { b = bi[e[0]]; if (b === undefined) throw new Error('unknown bone ' + e[0]); q = Math.round((e[1] / tot) * 255); }
    si[i * 4 + k] = b; sw[i * 4 + k] = q; acc += q;
  }
  sw[i * 4] = clamp(sw[i * 4] + 255 - acc, 0, 255);
}

/** Dense samples of a spine curve with nearest-point lookup. */
export function spine(pts, n = 200) {
  const c = curve(pts), P = [], T = [];
  for (let i = 0; i <= n; i++) { P.push(c(i / n)); T.push(c.tan(i / n)); }
  c.at = (p) => {
    let best = 1e9, bi = 0;
    for (let i = 0; i <= n; i++) { const d = P[i].distanceToSquared(p); if (d < best) { best = d; bi = i; } }
    const d = (p.x - P[bi].x) * T[bi].x + (p.y - P[bi].y) * T[bi].y + (p.z - P[bi].z) * T[bi].z;
    return bi / n + d / c.len;
  };
  return c;
}

/** Sculpt a smooth tapered body along a curve. r(t) radius; bone(t) names the bone. */
export function body(S, c, r, bone, o = {}) {
  const n = o.n || 24;
  for (let i = 0; i < n; i++) {
    const a = i / n, b = (i + 1) / n;
    S.limb(A(c(a)), A(c(b)), r(a), r(b), { bone: bone((a + b) / 2), k: i ? 0.01 : 0.04 });
  }
}

// ---------- geometry ----------
const val = (x, ...a) => (typeof x === 'function' ? x(...a) : x);

function gridNormals(P, U, W, wrap, flip) {
  const N = P.map(() => V()), a = V(), b = V(), c = V();
  for (let j = 0; j < W - 1; j++) for (let i = 0; i < U - 1; i++) {
    const k = j * U + i, q = [k, k + 1, k + U + 1, k + U];
    a.subVectors(P[q[2]], P[q[0]]); b.subVectors(P[q[3]], P[q[1]]); c.crossVectors(a, b);
    for (const m of q) N[m].add(c);
  }
  if (wrap) {
    for (let j = 0; j < W; j++) { const x = N[j * U], y = N[j * U + U - 1]; x.add(y); y.copy(x); }
    // collapsed rows (poles) share one normal
    for (const j of [0, W - 1]) {
      let spread = 0; for (let i = 1; i < U; i++) spread = Math.max(spread, P[j * U + i].distanceToSquared(P[j * U]));
      if (spread < 1e-7) { const s = V(); for (let i = 0; i < U - 1; i++) s.add(N[j * U + i]); for (let i = 0; i < U; i++) N[j * U + i].copy(s); }
    }
  }
  for (const n of N) { if (n.lengthSq() < 1e-24) n.set(0, 1, 0); n.normalize(); if (flip) n.negate(); }
  return N;
}

/**
 * Collects parametric surfaces. Vertex options (values or fn(u, v, p)):
 * w weights, part id, uv [a, b, c], ao, layer paint index, face, line outline scale.
 */
class Geo {
  constructor() { this.p = []; this.n = []; this.k = []; this.ao = []; this.w = []; this.layer = []; this.face = []; this.line = []; this.i = []; this.mir = 1; }
  get count() { return this.p.length / 3; }
  both(fn) { this.mir = 1; fn(1); this.mir = -1; fn(-1); this.mir = 1; return this; }
  vert(p, n, o, u = 0, v = 0) {
    const s = this.mir;
    this.p.push(p.x * s, p.y, p.z); this.n.push(n.x * s, n.y, n.z);
    const uv = o.uv ? val(o.uv, u, v, p) : [u, v, 0];
    this.k.push(uv[0], uv[1], uv[2] || 0, o.part || 1);
    this.ao.push(val(o.ao ?? 1, u, v, p));
    this.layer.push(o.layer ?? -1); this.face.push(o.face ? 255 : 0); this.line.push(val(o.line ?? 1, u, v, p));
    let w = asW(val(o.w, u, v, p));
    if (s < 0) w = w.map(([b, k]) => [b.replace(/L$/, 'R'), k]);
    this.w.push(w);
    return this.count - 1;
  }
  tri(a, b, c) { if (this.mir < 0) this.i.push(a, c, b); else this.i.push(a, b, c); }

  /** Grid surface; the outward normal is d/du x d/dv unless o.flip. */
  grid(nu, nv, fn, o) {
    const us = o.us || Array.from({ length: nu + 1 }, (_, i) => i / nu), vs = o.vs || Array.from({ length: nv + 1 }, (_, j) => j / nv);
    const U = us.length, W = vs.length, P = [];
    for (let j = 0; j < W; j++) for (let i = 0; i < U; i++) P.push(fn(us[i], vs[j], i, j));
    const N = gridNormals(P, U, W, o.wrap, o.flip);
    const base = this.count;
    for (let j = 0; j < W; j++) for (let i = 0; i < U; i++) {
      const k = j * U + i, n = o.normal ? o.normal(us[i], vs[j], P[k], N[k]) : N[k];
      this.vert(P[k], n, o, us[i], vs[j]);
    }
    for (let j = 0; j < W - 1; j++) for (let i = 0; i < U - 1; i++) {
      const a = base + j * U + i, b = a + 1, c = a + U + 1, d = a + U;
      if (o.flip) { this.tri(a, d, c); this.tri(a, c, b); } else { this.tri(a, b, c); this.tri(a, c, d); }
    }
    return this;
  }

  /** Closed tube along a curve. r(t) -> radius or [across, up]. uv = (cos, t, sin). */
  tube(c, r, o) {
    if (Array.isArray(c)) c = curve(c);
    const nv = o.seg || 12, nu = o.nu || 10, F = frames(c, nv, o.up || [0, 1, 0]);
    const R = (t) => { const x = val(r, t); return typeof x === 'number' ? [x, x * (o.flat || 1)] : x; };
    const rows = [];
    const capN = o.cap ?? 2;
    for (const fr of F) rows.push({ F: fr, a: 0, d: 0 });
    for (let k = 1; k <= capN; k++) rows.push({ F: F[nv], a: (k / capN) * Math.PI / 2, d: 1 });
    const vs = rows.map((_, j) => j / (rows.length - 1)), row = (v) => rows[Math.round(v * (rows.length - 1))];
    const map = (x) => (typeof x === 'function' ? (u, v, p) => x(u, row(v).F.t, p) : x);
    return this.grid(nu, 0, (u, v, i, j) => {
      const { F: fr, a, d } = rows[j], [rx, ry] = R(fr.t), th = u * TAU, k = Math.cos(a);
      let ca = Math.cos(th), sa = Math.sin(th);
      if (o.shape) [ca, sa] = o.shape(ca, sa, fr.t);
      return fr.C.clone().addScaledVector(fr.S, ca * rx * k).addScaledVector(fr.N, sa * ry * k).addScaledVector(fr.T, d * Math.sin(a) * Math.min(rx, ry));
    }, { ...o, vs, wrap: true, w: map(o.w), ao: map(o.ao), line: map(o.line), uv: o.uv ? map(o.uv) : (u, v) => [Math.cos(u * TAU), row(v).F.t, Math.sin(u * TAU)] });
  }

  /** Surface of revolution about `dir` from `at`. prof: [[radius, height], ...] bottom to top. */
  lathe(at, dir, prof, o) {
    const O = V(at), Y = V(dir).normalize(), X = V().crossVectors(Math.abs(Y.y) < 0.9 ? V(0, 1, 0) : V(1, 0, 0), Y).normalize(), Z = V().crossVectors(X, Y);
    const n = prof.length - 1, vs = prof.map((_, j) => j / n);
    return this.grid(o.nu || 12, 0, (u, v, i, j) => {
      const [r, h] = prof[j], a = u * TAU;
      return O.clone().addScaledVector(X, Math.cos(a) * r).addScaledVector(Z, Math.sin(a) * r).addScaledVector(Y, h);
    }, { ...o, vs, wrap: true, flip: true, uv: o.uv || ((u, v) => [u, v, 0]) });
  }

  /** Ellipsoid. */
  ball(c, r, o) {
    const C = V(c), R = typeof r === 'number' ? V(r, r, r) : V(r);
    return this.grid(o.nu || 16, o.seg || 12, (u, v) => {
      const a = u * TAU, b = v * Math.PI;
      return V(Math.sin(b) * Math.cos(a) * R.x, Math.cos(b) * R.y, Math.sin(b) * Math.sin(a) * R.z).add(C);
    }, { ...o, wrap: true });
  }

  /**
   * Closed membrane. fn(u, v) -> mid surface, v from root (0) to edge (1), u across.
   * o.thick(u, v) half thickness. The edge and both sides pinch shut. uv = (u, v, side).
   */
  fin(nu, nv, fn, o) {
    const us = o.us || Array.from({ length: nu + 1 }, (_, i) => i / nu), vs = o.vs || Array.from({ length: nv + 1 }, (_, j) => j / nv);
    const U = us.length, W = vs.length, P = [];
    for (let j = 0; j < W; j++) for (let i = 0; i < U; i++) P.push(fn(us[i], vs[j]));
    const N = gridNormals(P, U, W, false, false);
    const th = (u, v) => val(o.thick ?? 0.008, u, v);
    const rim = o.rim ?? 0.25, sideK = o.sideK ?? 2.5, bevel = o.bevel ?? 0.7;
    for (const s of [1, -1]) {
      const base = this.count;
      for (let j = 0; j < W; j++) for (let i = 0; i < U; i++) {
        const k = j * U + i, u = us[i], v = vs[j];
        const eu = Math.min(u, 1 - u) * sideK, ev = 1 - v;
        const e = Math.min(eu, ev), pinch = Math.sqrt(clamp(e / rim, 0, 1));
        const p = P[k].clone().addScaledVector(N[k], s * th(u, v) * pinch);
        const n = N[k].clone().multiplyScalar(s), out = V();
        if (ev < rim) out.addScaledVector(P[Math.min(W - 1, j + 1) * U + i].clone().sub(P[Math.max(0, j - 1) * U + i]).normalize(), 1 - ev / rim);
        if (eu < rim) out.addScaledVector(P[j * U + Math.min(U - 1, i + 1)].clone().sub(P[j * U + Math.max(0, i - 1)]).normalize(), (u < 0.5 ? -1 : 1) * (1 - eu / rim));
        n.addScaledVector(out, bevel).normalize();
        this.vert(p, n, { ...o, uv: o.uv ? (a, b, c) => o.uv(a, b, s, c) : [u, v, s] }, u, v);
      }
      for (let j = 0; j < W - 1; j++) for (let i = 0; i < U - 1; i++) {
        const a = base + j * U + i, b = a + 1, c = a + U + 1, d = a + U;
        if (s > 0) { this.tri(a, b, c); this.tri(a, c, d); } else { this.tri(a, d, c); this.tri(a, c, b); }
      }
    }
    return this;
  }
}

/** Diffuse skin weights over the baked surface, keeping each vertex on one line of descent. */
function relax(I, SI, SW, n, nb, iters, parent) {
  let W = new Float32Array(n * nb), T = new Float32Array(n * nb);
  for (let i = 0; i < n; i++) for (let k = 0; k < 4; k++) W[i * nb + SI[i * 4 + k]] += SW[i * 4 + k] / 255;
  const deg = new Float32Array(n);
  for (let e = 0; e < I.length; e++) deg[I[e]] += 2;
  for (let it = 0; it < iters; it++) {
    T.fill(0);
    for (let e = 0; e < I.length; e += 3) for (let k = 0; k < 3; k++) {
      const a = I[e + k] * nb, b = I[e + ((k + 1) % 3)] * nb;
      for (let j = 0; j < nb; j++) { T[a + j] += W[b + j]; T[b + j] += W[a + j]; }
    }
    for (let i = 0; i < n; i++) if (deg[i]) for (let j = i * nb, o = 0; o < nb; o++, j++) W[j] = W[j] * 0.5 + (T[j] / deg[i]) * 0.5;
  }
  const up = (a, b) => { for (; a >= 0; a = parent[a]) if (a === b) return true; return false; };
  for (let i = 0; i < n; i++) {
    const L = []; for (let j = 0; j < nb; j++) if (W[i * nb + j] > 0.01) L.push([j, W[i * nb + j]]);
    L.sort((x, y) => y[1] - x[1]);
    const keep = [];
    for (const e of L) if (keep.length < 4 && keep.every((o) => up(o[0], e[0]) || up(e[0], o[0]))) keep.push(e);
    const tot = keep.reduce((s, e) => s + e[1], 0); let acc = 0;
    for (let k = 0; k < 4; k++) { const q = keep[k] ? Math.round((keep[k][1] / tot) * 255) : 0; SI[i * 4 + k] = keep[k] ? keep[k][0] : 0; SW[i * 4 + k] = q; acc += q; }
    SW[i * 4] = clamp(SW[i * 4] + 255 - acc, 0, 255);
  }
}

function merge(geo, G, bi, def) {
  const n0 = def.replace ? 0 : geo.attributes.position.count, n = n0 + G.count, at = geo.attributes;
  const mk = (name, T, size, norm, fill = 0) => {
    const a = new T(n * size); if (fill) a.fill(fill); if (n0) a.set(at[name].array.subarray(0, n0 * size));
    geo.setAttribute(name, new THREE.BufferAttribute(a, size, norm)); return a;
  };
  const P = mk('position', Float32Array, 3), N = mk('normal', Float32Array, 3), X = mk('aAux', Uint8Array, 4, true);
  const P0 = mk('aP0', Uint8Array, 4, true, 255), P1 = mk('aP1', Uint8Array, 4, true, 255);
  const SI = mk('skinIndex', Uint8Array, 4), SW = mk('skinWeight', Uint8Array, 4, true);
  const K = new Float32Array(n * 4); geo.setAttribute('aK', new THREE.BufferAttribute(K, 4));
  const p = V();
  for (let i = 0; i < n0; i++) {
    X[i * 4 + 2] = 255;
    if (def.edit) {
      const e = def.edit(p.fromArray(P, i * 3));
      writeW(SI, SW, i, e.w, bi);
      if (e.face !== undefined) X[i * 4 + 1] = e.face ? 255 : 0;
      K[i * 4] = e.uv[0]; K[i * 4 + 1] = e.uv[1]; K[i * 4 + 2] = e.uv[2];
    }
  }
  if (def.relax && n0) relax(geo.index.array, SI, SW, n0, Object.keys(bi).length, def.relax, def.parents);
  P.set(G.p, n0 * 3); N.set(G.n, n0 * 3); K.set(G.k, n0 * 4);
  for (let i = 0; i < G.count; i++) {
    const j = n0 + i;
    X[j * 4] = Math.round(clamp(G.ao[i], 0, 1) * 255); X[j * 4 + 1] = G.face[i]; X[j * 4 + 2] = Math.round(clamp(G.line[i], 0, 1) * 255); X[j * 4 + 3] = 0;
    const l = G.layer[i]; if (l >= 0) (l < 4 ? P0 : P1)[j * 4 + (l & 3)] = 0;
    writeW(SI, SW, j, G.w[i], bi);
  }
  const i0 = n0 ? geo.index.array : [], I = new Uint16Array(i0.length + G.i.length); I.set(i0);
  for (let i = 0; i < G.i.length; i++) I[i0.length + i] = G.i[i] + n0;
  geo.setIndex(new THREE.BufferAttribute(I, 1));
  geo.computeBoundingBox(); geo.computeBoundingSphere();
  geo.userData.merged = true;
}

// ---------- shading ----------
const LIB = /* glsl */`
varying vec4 vK;
uniform vec4 uK;
float gBump = 0., gGloss = 0.;
float kFill(float d){ float w = clamp(fwidth(d), 1e-5, .02)*.8; return 1.-smoothstep(-w, w, d); }
float kSmax(float a, float b, float k){ return -cSmin(-a, -b, k); }
float kHappy(vec2 e, float r, float w){ vec2 h = vec2(abs(e.x), e.y + r*.55); vec2 n = vec2(.94, .34); return (n.x*h.y > n.y*h.x ? abs(length(h)-r) : length(h-n*r)) - w; }
float kHurt(vec2 e, float r, float w){ return min(cSeg(e, vec2(r*.75,r*.7), vec2(-r*.7,0.)), cSeg(e, vec2(r*.75,-r*.7), vec2(-r*.7,0.)))-w; }
`;
const BUMP = `{
  vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition);
  vec3 r1 = cross(sy, normal), r2 = cross(normal, sx);
  float det = dot(sx, r1);
  float sc = length(sx)/max(length(dFdx(vHdL)), 1e-7);
  vec2 dh = clamp(vec2(dFdx(gBump), dFdy(gBump))*sc, -.5, .5);
  if (abs(det) > 1e-16 && (dh.x != 0. || dh.y != 0.)) { vec3 g = sign(det)*(dh.x*r1 + dh.y*r2); vec3 nn = abs(det)*normal - g; if (dot(nn,nn) > 1e-36) normal = normalize(nn); }
}`;
const SHEEN = `{
  vec3 Vd = normalize(vViewPosition);
  #if NUM_SUN_LIGHTS > 0
  vec3 L = sunLights[0].direction; vec3 LC = sunLights[0].color*RECIPROCAL_PI;
  #elif NUM_DIR_LIGHTS > 0
  vec3 L = directionalLights[0].direction; vec3 LC = min(directionalLights[0].color*RECIPROCAL_PI, vec3(1.));
  #else
  vec3 L = normalize(vec3(.4,.7,.5)); vec3 LC = vec3(.5);
  #endif
  float keep = 1.-max(gEye, gIn);
  float nl = dot(normal, L);
  float nh = max(dot(normal, normalize(L+Vd+vec3(0.,1e-4,0.))), 0.);
  float sp = pow(nh, 50.);
  outgoingLight += LC*((smoothstep(.35,.7,sp)*.6+sp*.4)*.1 + pow(nh,6.)*.02)*smoothstep(0.,.3,nl)*gGloss*keep*vAux.x;
}`;

/** Tangent frame matching the kit's face projection. */
function frame(n) {
  const N = V(n).normalize(), R = V().crossVectors(V(0, 1, 0), N).normalize();
  return { N, R, U: V().crossVectors(N, R) };
}
/** GLSL declaring e (2D, x outward) and ed (depth) around `at` on the mirrored point q. */
function project(at, n, src = 'q') {
  const F = frame(n);
  return `vec3 d3 = ${src} - ${v3(at)}; vec2 e = vec2(dot(d3, ${v3(F.R)}), dot(d3, ${v3(F.U)})); float ed = dot(d3, ${v3(F.N)});`;
}

/**
 * Dark glossy eye with expressions. `shape` is GLSL over vec2 e and vec2 er (default ellipse).
 * Colors come from uIris (top) and uIris2 (bottom glow).
 */
export function darkEye({ at, n, w, h, tilt = 0, shape = 'cEll(e, er)', glint = [0.1, 0.45, 0.36, 0.3], depth = 0.08, blush = [0.01, -0.06], extra = '' }) {
  const s = Math.min(w, h);
  return /* glsl */`{
    ${project(at, n)}
    if (abs(ed) < ${f(depth)} && length(e) < ${f(Math.max(w, h) * 3.2)}) {
      ${blush ? `float bl = 1.-smoothstep(0., ${f(s * 1.3)}, length((e-${v2(...blush)})*vec2(.75,1.3))); col = mix(col, vec3(1.,.3,.3), bl*.4*uFace.y);` : ''}
      e = cRot(${f(tilt)})*e;
      vec2 er = ${v2(w, h)}*(1.+uEye2.z*.08);
      float blink = uEye.x, angry = uEye.y, happy = smoothstep(.35,.6,uEye.z), hurt = smoothstep(.35,.6,uEye.w);
      ${extra}
      float ux = clamp(e.x/er.x, -1.2, 1.2), bow = max(1.-ux*ux, 0.), ob = 1.-blink;
      float cy = -er.y*.3;
      float top = mix(er.y*1.2, cy, blink) - angry*(er.y*.6 - er.y*.5*ux)*ob - bow*er.y*.15*blink;
      float bot = mix(-er.y*1.2, cy, blink) - bow*er.y*.15*blink + angry*er.y*.1*ob;
      float vis = 1.-max(happy,hurt);
      float ap = max(${shape}, max(e.y-top, bot-e.y));
      float inside = kFill(ap)*vis*(1.-smoothstep(.9,1.,blink));
      vec2 g = vec2(e.x*side, e.y) - vec2(uEye2.x, uEye2.y)*er*.12;
      vec3 ec = mix(uIris2, uIris, smoothstep(-.95,-.1,e.y/er.y));
      float gl = kFill(cEll(g-vec2(er.x*${f(glint[0])}, er.y*${f(glint[1])}-angry*er.y*.38), er*${v2(glint[2], glint[3])}));
      ec = mix(ec, vec3(1.), gl);
      col = mix(col, ec, inside); gEye = inside; gGlint = gl*inside;
      float R = max(er.x, er.y*.8), lw = ${f(s * 0.2)};
      float shut = kFill(max(abs(e.y-(cy-bow*er.y*.15))-lw*.8*(.4+.6*bow), abs(e.x)-er.x*1.05))*smoothstep(.8,.95,blink)*vis;
      col = mix(col, uIris, max(shut, max(kFill(kHappy(e, R, lw))*happy, kFill(kHurt(e, R, lw))*hurt)));
    }
  }`;
}

// ---------- clips ----------
// Kit channels the runtime leaves alone on the serpent plan.
const SPARE = ['upR', 'fwL', 'fwR', 'bend', 'fzL', 'fzR', 'fyL', 'fyR', 'fx', 'bz', 'by', 'flap', 'fold', 'tCurl', 'ear', 'aux', 'aux2', 'puff', 'hx', 'hz', 'side', 'x', 'y', 'z', 'jaw', 'tilt', 'spin', 'roll'];
const ZERO = Object.fromEntries([...SPARE, 'upL', 'hy', 'sq', 'lean', 'twist', 'hp', 'hyaw', 'hr', 'beat', 'wag', 'tLift', 'angry', 'mouth', 'glow'].map((k) => [k, 0]));

/** Map friendly names onto spare kit channels. */
export function channels(names) {
  if (names.length > SPARE.length) throw new Error('too many channels');
  const map = {}; names.forEach((n, i) => (map[n] = SPARE[i]));
  const conv = (o) => { const r = {}; for (const k in o) { if (map[k]) r[map[k]] = o[k]; else if (SPARE.slice(0, names.length).includes(k)) throw new Error('channel taken ' + k); else r[k] = o[k]; } return r; };
  const mk = (dur, keys, extra) => clip(dur, keys.map(([t, o, e]) => [t, conv(o), e]), extra);
  return {
    stance: (o) => ({ ...ZERO, ...conv(o) }),
    clip: mk,
    /** Full and wind-up-free versions of an action. post: [[t, pose, ease]] after the wind-up at t0. */
    action(dur, fastDur, t0, wind, post) {
      return { slow: mk(dur, [[0, {}], [t0, wind, 'out'], ...post, [1, {}]]), fast: mk(fastDur, [[0, wind], ...post.map(([t, p, e]) => [((t - t0) / (1 - t0)) * 0.95, p, e]), [1, {}]]) };
    },
    view: (o) => { const v = {}; for (const n of names) Object.defineProperty(v, n, { get: () => o[map[n]] }); return v; },
  };
}
export const clipSet = (clips, attack, shoot) => ({ clips: { ...clips, attack: attack.slow, shoot: shoot.slow }, fast: { attack: attack.fast, shoot: shoot.fast } });

// ---------- motion ----------
export class Spring {
  constructor(k = 120, c = 10, lim = 2) { this.x = 0; this.v = 0; this.k = k; this.c = c; this.lim = lim; this.init = false; }
  step(t, dt) {
    if (!this.init) { this.x = t; this.init = true; }
    const n = Math.ceil(dt / 0.012), h = dt / Math.max(n, 1);
    for (let i = 0; i < n; i++) { this.v += ((t - this.x) * this.k - this.v * this.c) * h; this.x += this.v * h; }
    if (Math.abs(this.x - t) > this.lim) { this.x = t + clamp(this.x - t, -this.lim, this.lim); this.v *= 0.5; }
    return this.x;
  }
}

const _q = new THREE.Quaternion(), _e = new THREE.Euler();
export function rot(b, x, y, z, order = 'YXZ') { b.quaternion.setFromEuler(_e.set(x, y, z, order)); }
/** Rotate on top of the current rotation, about an axis in the parent's space. */
export function turn(b, axis, a) { if (a) b.quaternion.premultiply(_q.setFromAxisAngle(axis, a)); }
/** Same, about an axis in the bone's own space. */
export function twist(b, axis, a) { if (a) b.quaternion.multiply(_q.setFromAxisAngle(axis, a)); }

// Extreme vertices per bone for ground contact.
const DIRS = [];
for (let i = 0; i < 48; i++) { const y = 1 - (2 * (i + 0.5)) / 48, r = Math.sqrt(1 - y * y), a = i * 2.39996; DIRS.push([r * Math.cos(a), y, r * Math.sin(a)]); }
DIRS.push([0, -1, 0], [0, 1, 0], [1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1]);
function probes(geo, nb) {
  if (geo.userData.probes) return geo.userData.probes;
  const P = geo.attributes.position.array, SI = geo.attributes.skinIndex.array, SW = geo.attributes.skinWeight.array, D = DIRS.length;
  const best = new Float32Array(nb * D).fill(-1e9), who = new Int32Array(nb * D).fill(-1);
  for (let i = 0; i < P.length / 3; i++) {
    const b = SI[i * 4], x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2];
    for (let d = 0; d < D; d++) { const Q = DIRS[d], s = x * Q[0] + y * Q[1] + z * Q[2], k = b * D + d; if (s > best[k]) { best[k] = s; who[k] = i; } }
  }
  const out = [];
  for (const i of new Set(who)) if (i >= 0) out.push({ x: P[i * 3], y: P[i * 3 + 1], z: P[i * 3 + 2], b: [0, 1, 2, 3].map((k) => SI[i * 4 + k]), w: [0, 1, 2, 3].map((k) => SW[i * 4 + k] / 255) });
  return (geo.userData.probes = out);
}
/** Refresh bone matrices in the space of the pivot's parent. */
function refresh(ctx) {
  const { pivot, bones } = ctx, M = ctx.mats || (ctx.mats = bones.map(() => new THREE.Matrix4())), W = ctx.wm || (ctx.wm = bones.map(() => new THREE.Matrix4()));
  pivot.updateMatrix();
  const inv = ctx.mesh.skeleton.boneInverses;
  for (let i = 0; i < bones.length; i++) {
    const b = bones[i]; b.updateMatrix();
    W[i].multiplyMatrices(i ? W[b.parent.userData.i] : pivot.matrix, b.matrix);
    M[i].multiplyMatrices(W[i], inv[i]);
  }
}
function lowest(ctx) {
  const pr = probes(ctx.mesh.geometry, ctx.bones.length);
  refresh(ctx);
  let lo = 1e9;
  for (const p of pr) {
    let y = 0;
    for (let k = 0; k < 4; k++) { const w = p.w[k]; if (!w) continue; const e = ctx.mats[p.b[k]].elements; y += w * (e[1] * p.x + e[5] * p.y + e[9] * p.z + e[13]); }
    if (y < lo) lo = y;
  }
  return lo;
}
/** Keep the posed body above the floor; `settle` also pulls it down onto it. */
export function ground(ctx, settle = 0, floor = 0.002) {
  const lo = lowest(ctx) - floor;
  if (lo < 0) ctx.pivot.position.y -= lo; else if (settle > 0) ctx.pivot.position.y -= lo * Math.min(1, settle);
}
const _v = V();
/** Place the pivot, rotating about model-space point c. */
export function place(pivot, c, rx, ry, rz, ox = 0, oy = 0, oz = 0) {
  pivot.rotation.set(rx, ry, rz, 'YXZ');
  _v.set(c[0], c[1], c[2]).multiply(pivot.scale).applyQuaternion(pivot.quaternion);
  pivot.position.set(c[0] - _v.x + ox, c[1] - _v.y + oy, c[2] - _v.z + oz);
}

/**
 * Kit creature with extras. def.mesh(G, S) adds surfaces; def.edit(p) sets weights, uv and face flag of baked vertices;
 * def.rig(ctx) -> pose(ctx). def.shinyLook: { outline, ao, shade, line }.
 */
export function mon(def) {
  def.glslHead = LIB + (def.glslHead || '');
  def.attach = (ctx) => {
    const geo = ctx.mesh.geometry, S = mod.sculpt();
    ctx.bones.forEach((b, i) => (b.userData.i = i));
    if (!geo.userData.merged) {
      const bi = {}; ctx.bones.forEach((b, i) => (bi[b.name] = i));
      const G = new Geo(); def.mesh?.(G, S); def.parents = S.bones.map((b) => b.parent); merge(geo, G, bi, def);
    }
    const m = ctx.mesh.material, prev = m.onBeforeCompile, key = m.customProgramCacheKey();
    ctx.u.uK = { value: new THREE.Vector4() };
    const iris = (ctx.shiny && def.shinyIris) || def.iris;
    if (iris) ['uIris', 'uIris2', 'uIris3'].forEach((n, i) => iris[i] !== undefined && ctx.u[n].value.set(iris[i]));
    m.customProgramCacheKey = () => 'dewgong-fam|' + key;
    m.onBeforeCompile = (s, r) => {
      prev(s, r);
      s.vertexShader = s.vertexShader.replace('attribute vec4 aAux;', 'attribute vec4 aAux; attribute vec4 aK; varying vec4 vK;').replace('vAux=aAux;', 'vAux=aAux; vK=aK;');
      s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${BUMP}`)
        .replace('#include <opaque_fragment>', `${SHEEN}\n#include <opaque_fragment>`);
    };
    const look = ctx.shiny ? def.shinyLook || {} : {};
    if (look.ao !== undefined) ctx.u.uAO.value.set(look.ao);
    if (look.shade !== undefined) ctx.u.uHdShade.value.set(look.shade);
    if (look.line !== undefined) ctx.u.uLine.value.set(look.line);
    for (const c of ctx.pivot.children) if (c.isSkinnedMesh) {
      c.boundingBox = geo.boundingBox.clone(); c.boundingSphere = geo.boundingSphere.clone(); c.boundingSphere.radius *= 1.7;
      if (c === ctx.mesh) continue;
      const lm = c.material;
      if (look.outline !== undefined) lm.color.set(look.outline);
      if (!lm.userData.fam) {
        const lp = lm.onBeforeCompile; lm.userData.fam = true;
        lm.customProgramCacheKey = () => 'dewgong-fam-outline';
        lm.onBeforeCompile = (s, r) => { lp(s, r); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aAux;').replace('mvPosition.xyz +=', 'wpx *= aAux.z; mvPosition.xyz +='); };
      }
    }
    ctx.pose = def.rig(ctx);
  };
  def.anim = { plan: 'serpent', fall: 'none', energy: 0.5, ...def.anim, pose: (ctx) => {
    ctx.pivot.scale.set(1, 1, 1);
    for (const b of ctx.bones) { b.position.copy(b.userData.rest); b.quaternion.identity(); b.scale.set(1, 1, 1); }
    ctx.pose(ctx);
  } };
  const mod = creature(def);
  return mod;
}

// ---------- shared seal parts ----------
/** Local frame for a flipper: f along its length, x across, n out of its top. */
export function paddleFrame(o, fwd, up) {
  const O = V(o), F = V(fwd).normalize(), X = V().crossVectors(F, V(up)).normalize(), N = V().crossVectors(X, F);
  const at = (a, b, c = 0) => O.clone().addScaledVector(F, a).addScaledVector(X, b).addScaledVector(N, c);
  return { O, F, X, N, at };
}

/** Tapered fang or horn from a to b with an optional sideways bow. */
export function fang(G, a, b, r, o = {}) {
  const A0 = V(a), B0 = V(b), bow = V(o.bow || [0, 0, 0]);
  const c = curve([A0, A0.clone().lerp(B0, 0.5).add(bow), B0]);
  const pw = o.pow ?? 0.8;
  return G.tube(c, (t) => r * Math.max(0.03, (1 - t) ** pw * (o.bulge ? 1 + o.bulge * Math.sin(Math.PI * t) : 1)), { seg: 8, nu: 10, cap: 1, up: o.up || [0, 0, 1], ...o });
}

/** A small glossy nose. */
export function nose(G, at, n, r, o = {}) {
  const F = frame(n), q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(F.R, F.U, F.N));
  const C = V(at);
  return G.grid(14, 8, (u, v) => {
    const a = u * TAU, b = v * Math.PI, y = Math.cos(b), s = Math.sin(b);
    const taper = 1 + (o.taper ?? 0.25) * y;
    return V(s * Math.cos(a) * r[0] * taper, y * r[1], s * Math.sin(a) * r[2]).add(C);
  }, { wrap: true, ...o });
}

/**
 * Scalloped, softly folded fin in a paddle frame. `edge` lists [along, across] rim points from
 * the leading tip to the trailing corner. u runs across, v from root to rim.
 * `lead` and `trail` bow the two side edges outward.
 */
export function scallopFin(G, F, { edge, root = 0.03, lobes = 3, notch = 0.06, fold = 0.01, bend = 0, cup = 0, lead = 0.08, trail = 0.08, thick = [0.02, 0.008], nu = 24, ...o }) {
  const E = curve(edge.map(([a, b]) => [a, b, 0]));
  const L = Math.max(...edge.map((e) => e[0]));
  const r0 = edge[0][1] < edge[edge.length - 1][1] ? 1 : -1;
  const rimAt = (u) => {
    const e = E(u), ph = (u * lobes) % 1;
    const sc = (Math.sqrt(0.01 + Math.sin(Math.PI * ph) ** 2) - 0.1) / 0.905;
    const c = Math.min(u, 1 - u), corner = c < 0.07 ? 0.07 * (1 - Math.sqrt(1 - (1 - c / 0.07) ** 2)) : 0;
    const k = 1 - notch * (1 - sc) * smooth(0.03, 0.15, c) - corner;
    return [e.x * k, e.y * k];
  };
  const fn = (u, v) => {
    const [ea, eb] = rimAt(u), a = u * 2 - 1;
    const rb = a * root * r0;
    const len = Math.hypot(ea, eb - rb) || 1, na = -(eb - rb) / len * r0, nb = (ea / len) * r0; // toward +u side
    const bw = (u < 0.5 ? -lead : trail) * Math.abs(a) ** 1.5 * len;
    const ma = ea * 0.5 + na * bw, mb = lerp(rb, eb, 0.5) + nb * bw;
    const s = 1 - v;
    const pa = 2 * s * v * ma + v * v * ea, pb = s * s * rb + 2 * s * v * mb + v * v * eb;
    const wave = Math.cos(u * lobes * TAU) * fold * smooth(0.2, 1, v);
    const h = bend * L * v * v + cup * L * a * a * v - wave;
    return F.at(pa, pb, h);
  };
  const vs = [0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.69, 0.77, 0.84, 0.9, 0.95, 0.98, 1];
  return G.fin(nu, 0, fn, {
    vs, rim: 0.22, sideK: 3.5, bevel: 1.2,
    thick: (u, v) => lerp(thick[0], thick[1], smooth(0, 0.6, v)) * lerp(1.5, 0.8, smooth(0, 0.4, u)),
    ...o,
  });
}
