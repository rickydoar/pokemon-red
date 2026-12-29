// Shared helpers for Magikarp and Gyarados: parametric skinned geometry merged into the baked
// kit mesh, extra shader inputs, named clip channels and secondary-motion springs.
import * as THREE from 'three';
import { clamp, lerp, smooth } from '../../../core.js';
import { clip } from '../kit/index.js';

export const V = (x = 0, y = 0, z = 0) => (Array.isArray(x) ? new THREE.Vector3(x[0], x[1], x[2]) : x.isVector3 ? x.clone() : new THREE.Vector3(x, y, z));
export const f = (v) => (+v).toFixed(5);
export const v3 = (a) => { const v = V(a); return `vec3(${f(v.x)},${f(v.y)},${f(v.z)})`; };
export const v2 = (a, b) => `vec2(${f(a)},${f(b)})`;
const TAU = Math.PI * 2;

// ---------- curves ----------
/** Catmull-Rom curve through points, sampled by arc length. */
export function curve(pts, closed = false) {
  const c = new THREE.CatmullRomCurve3(pts.map((p) => V(p)), closed, 'centripetal');
  c.arcLengthDivisions = 200;
  const fn = (t) => c.getPointAt(clamp(t, 0, 1));
  fn.tan = (t) => c.getTangentAt(clamp(t, 0, 1));
  fn.len = c.getLength(); fn.c = c;
  return fn;
}
/** Polyline sampled by arc length, keeping sharp corners. */
export function poly(pts) {
  const P = pts.map((p) => V(p)), L = [0];
  for (let i = 1; i < P.length; i++) L.push(L[i - 1] + P[i].distanceTo(P[i - 1]));
  const len = L[L.length - 1];
  const fn = (t) => {
    const d = clamp(t, 0, 1) * len; let i = 1; while (i < L.length - 1 && L[i] < d) i++;
    return P[i - 1].clone().lerp(P[i], (d - L[i - 1]) / Math.max(L[i] - L[i - 1], 1e-9));
  };
  fn.len = len; fn.knots = L.map((l) => l / len);
  /** n+1 samples that include every corner. */
  fn.samples = (n) => {
    const out = [0];
    for (let i = 1; i < L.length; i++) { const k = Math.max(1, Math.round(((L[i] - L[i - 1]) / len) * n)); for (let j = 1; j <= k; j++) out.push((L[i - 1] + ((L[i] - L[i - 1]) * j) / k) / len); }
    return out;
  };
  return fn;
}
/** Smooth 1D profile through [[t, value], ...] (monotone cubic). */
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

// ---------- skin weights ----------
/** Weights along a chain. `at` lists the parameter of each bone's center of influence. */
export function chainW(bones, at) {
  const A = at || bones.map((_, i) => (i + 0.5) / bones.length);
  return (t) => {
    if (t <= A[0]) return [[bones[0], 1]];
    for (let i = 0; i < A.length - 1; i++) if (t <= A[i + 1]) { const w = smooth(0, 1, (t - A[i]) / (A[i + 1] - A[i])); return [[bones[i], 1 - w], [bones[i + 1], w]]; }
    return [[bones[bones.length - 1], 1]];
  };
}
export function mixW(a, b, k) {
  if (k <= 0) return a; if (k >= 1) return b;
  const m = new Map();
  for (const [n, w] of a) m.set(n, (m.get(n) || 0) + w * (1 - k));
  for (const [n, w] of b) m.set(n, (m.get(n) || 0) + w * k);
  return [...m];
}
const asW = (w, ...a) => (typeof w === 'function' ? asW(w(...a)) : typeof w === 'string' ? [[w, 1]] : w);

// ---------- geometry ----------
/**
 * Collects parametric surfaces. Each vertex carries aFx = (u, v, part, extra) for the shader.
 * Part 0 is the baked mesh.
 */
export class Geo {
  constructor() { this.p = []; this.n = []; this.fx = []; this.ao = []; this.face = []; this.w = []; this.i = []; this.mir = 1; }
  get count() { return this.p.length / 3; }
  vert(p, n, o, u = 0, v = 0, extra = 0) {
    const s = this.mir;
    this.p.push(p.x * s, p.y, p.z); this.n.push(n.x * s, n.y, n.z);
    const uv = o.uv ? o.uv(u, v, p) : [u, v];
    this.fx.push(uv[0], uv[1], o.part || 1, typeof o.extra === 'function' ? o.extra(u, v, p) : o.extra ?? extra);
    this.ao.push(typeof o.ao === 'function' ? o.ao(u, v, p) : o.ao ?? 1);
    this.face.push(o.face ? 1 : 0);
    let w = asW(o.w, u, v, p);
    if (s < 0) w = w.map(([b, k]) => [b.replace(/L$/, 'R'), k]);
    this.w.push(w);
    return this.count - 1;
  }
  tri(a, b, c) { if (this.mir < 0) this.i.push(a, c, b); else this.i.push(a, b, c); }
  both(fn) { this.mir = 1; fn(1); this.mir = -1; fn(-1); this.mir = 1; return this; }

  /**
   * Grid surface. fn(u, v) -> Vector3. Outward normal is d/du x d/dv unless o.flip.
   * o.us / o.vs: explicit sample lists. o.wrap closes u.
   */
  grid(nu, nv, fn, o) {
    const us = o.us || Array.from({ length: nu + 1 }, (_, i) => i / nu), vs = o.vs || Array.from({ length: nv + 1 }, (_, j) => j / nv);
    const U = us.length, W = vs.length, P = [];
    for (let j = 0; j < W; j++) for (let i = 0; i < U; i++) P.push(fn(us[i], vs[j]));
    const N = gridNormals(P, U, W, o.wrap, o.flip);
    const base = this.count;
    for (let j = 0; j < W; j++) for (let i = 0; i < U; i++) {
      const k = j * U + i; if (o.norm) o.norm(N[k], us[i], vs[j], P[k]);
      this.vert(P[k], N[k], o, us[i], vs[j]);
    }
    for (let j = 0; j < W - 1; j++) for (let i = 0; i < U - 1; i++) {
      const a = base + j * U + i, b = a + 1, c = a + U + 1, d = a + U;
      if (o.flip) { this.tri(a, d, c); this.tri(a, c, b); } else { this.tri(a, b, c); this.tri(a, c, d); }
    }
    return this;
  }

  /** Tube along a curve. r(t) radius. o.flat squashes along o.up. Ends are capped by default. */
  tube(c, r, o) {
    const nv = o.seg || 16, nu = o.nu || 8, R = typeof r === 'function' ? r : () => r;
    let up = V(o.up || [0, 1, 0]);
    const T0 = c.tan(0); if (Math.abs(up.dot(T0)) > 0.95) up = Math.abs(T0.y) < 0.9 ? V(0, 1, 0) : V(1, 0, 0);
    const fr = [];
    for (let j = 0; j <= nv; j++) {
      const t = j / nv, T = c.tan(t), S = V().crossVectors(up, T).normalize(), N = V().crossVectors(T, S);
      up = N; fr.push({ C: c(t), S, N, T, t });
    }
    const flat = o.flat || 1, rows = [];
    const capA = o.capA ?? false, capB = o.capB ?? true;
    if (capA) { const F = fr[0], rr = R(0); for (const a of [1, 0.6]) rows.push({ ...F, C: F.C.clone().addScaledVector(F.T, -rr * Math.sin(a * 1.57) * 0.8), r: rr * Math.cos(a * 1.57) }); }
    for (const F of fr) rows.push({ ...F, r: R(F.t) });
    if (capB) { const F = fr[nv], rr = R(1); for (const a of [0.5, 1]) rows.push({ ...F, C: F.C.clone().addScaledVector(F.T, rr * Math.sin(a * 1.57) * 0.8), r: rr * Math.cos(a * 1.57) }); }
    const vs = rows.map((_, j) => j / (rows.length - 1));
    const row = (v) => rows[Math.round(v * (rows.length - 1))];
    const map = (x) => (typeof x === 'function' ? (u, v, p) => x(u, row(v).t, p) : x);
    return this.grid(nu, 0, (u, v) => {
      const F = row(v), a = u * TAU, rr = Math.max(F.r, 1e-5);
      return F.C.clone().addScaledVector(F.S, Math.cos(a) * rr).addScaledVector(F.N, Math.sin(a) * rr * flat);
    }, { ...o, vs, wrap: true, w: map(o.w), ao: map(o.ao), extra: map(o.extra), uv: o.uv ? map(o.uv) : (u, v) => [u, row(v).t] });
  }

  /**
   * A closed, lens-sectioned membrane. fn(u, v) -> mid-surface point, v from root (0) to edge (1).
   * o.thick(u, v) half thickness. The rim is pinched shut so both faces meet.
   */
  fin(nu, nv, fn, o) {
    const us = o.us || Array.from({ length: nu + 1 }, (_, i) => i / nu), vs = o.vs || Array.from({ length: nv + 1 }, (_, j) => j / nv);
    const U = us.length, W = vs.length, P = [];
    for (let j = 0; j < W; j++) for (let i = 0; i < U; i++) P.push(fn(us[i], vs[j]));
    const N = gridNormals(P, U, W, false, false);
    const th = typeof o.thick === 'function' ? o.thick : () => o.thick ?? 0.006;
    const rim = o.rim ?? 0.25, sides = o.sides ?? true, bevel = o.bevel ?? 0.6;
    for (const s of [1, -1]) {
      const base = this.count;
      for (let j = 0; j < W; j++) for (let i = 0; i < U; i++) {
        const k = j * U + i, u = us[i], v = vs[j];
        const eu = sides ? Math.min(u, 1 - u) : 1, ev = 1 - v, e = Math.min(eu * (o.sideK ?? 2), ev);
        const pinch = Math.sqrt(clamp(e / rim, 0, 1));
        const p = P[k].clone().addScaledVector(N[k], s * th(u, v) * pinch);
        // tilt normals outward near the rim for a rounded edge
        const n = N[k].clone().multiplyScalar(s), out = V();
        if (ev < rim) { const q = P[Math.max(0, j - 1) * U + i], d = P[Math.min(W - 1, j + 1) * U + i].clone().sub(q).normalize(); out.addScaledVector(d, 1 - ev / rim); }
        if (sides && eu * (o.sideK ?? 2) < rim) { const q = P[j * U + Math.max(0, i - 1)], d = P[j * U + Math.min(U - 1, i + 1)].clone().sub(q).normalize(); out.addScaledVector(d, (u < 0.5 ? -1 : 1) * (1 - (eu * (o.sideK ?? 2)) / rim)); }
        n.addScaledVector(out, bevel).normalize();
        if (o.norm) o.norm(n, u, v, p, s);
        this.vert(p, n, o, u, v, s);
      }
      for (let j = 0; j < W - 1; j++) for (let i = 0; i < U - 1; i++) {
        const a = base + j * U + i, b = a + 1, c = a + U + 1, d = a + U;
        if (s > 0) { this.tri(a, b, c); this.tri(a, c, d); } else { this.tri(a, d, c); this.tri(a, c, b); }
      }
    }
    return this;
  }

  /** Average normals of coincident vertices added since `from` (closes mirror seams). */
  weld(from = 0) {
    const m = new Map();
    for (let i = from; i < this.count; i++) { const k = `${Math.round(this.p[i * 3] * 2e4)},${Math.round(this.p[i * 3 + 1] * 2e4)},${Math.round(this.p[i * 3 + 2] * 2e4)}`; if (!m.has(k)) m.set(k, []); m.get(k).push(i); }
    for (const L of m.values()) {
      if (L.length < 2) continue; const n = V();
      for (const i of L) n.add(V(this.n[i * 3], this.n[i * 3 + 1], this.n[i * 3 + 2]));
      if (n.lengthSq() < 1e-6) continue; n.normalize();
      for (const i of L) { this.n[i * 3] = n.x; this.n[i * 3 + 1] = n.y; this.n[i * 3 + 2] = n.z; }
    }
    return this;
  }
  /** Ellipsoid. */
  blob(c, r, o) {
    const q = o.q || new THREE.Quaternion(), C = V(c), R = V(r);
    return this.grid(o.nu || 16, o.seg || 10, (u, v) => { const a = u * TAU, b = v * Math.PI; return V(Math.sin(b) * Math.cos(a) * R.x, Math.cos(b) * R.y, Math.sin(b) * Math.sin(a) * R.z).applyQuaternion(q).add(C); }, { ...o, wrap: true });
  }

  /** Pack into typed arrays in the kit's layout. */
  pack(bones) {
    const bi = {}; bones.forEach((b, i) => (bi[b.name] = i));
    const n = this.count, aux = new Uint8Array(n * 4), si = new Uint8Array(n * 4), sw = new Uint8Array(n * 4);
    for (let i = 0; i < n; i++) {
      aux[i * 4] = Math.round(clamp(this.ao[i], 0, 1) * 255); aux[i * 4 + 1] = this.face[i] * 255;
      const L = this.w[i].filter((x) => x[1] > 0.002).sort((a, b) => b[1] - a[1]).slice(0, 4); let tot = 0, acc = 0; for (const x of L) tot += x[1];
      L.forEach(([b, k], j) => { if (bi[b] === undefined) throw new Error('unknown bone ' + b); si[i * 4 + j] = bi[b]; sw[i * 4 + j] = Math.round((k / tot) * 255); acc += sw[i * 4 + j]; });
      sw[i * 4] += 255 - acc;
    }
    return { n, pos: new Float32Array(this.p), nor: new Float32Array(this.n), aux, si, sw, fx: new Float32Array(this.fx), idx: new Uint16Array(this.i) };
  }
}

function gridNormals(P, U, W, wrap, flip) {
  const N = P.map(() => V()), a = V(), b = V(), c = V();
  for (let j = 0; j < W - 1; j++) for (let i = 0; i < U - 1; i++) {
    const k = j * U + i, q = [k, k + 1, k + U + 1, k + U];
    a.subVectors(P[q[2]], P[q[0]]); b.subVectors(P[q[3]], P[q[1]]); c.crossVectors(a, b);
    for (const m of q) N[m].add(c);
  }
  if (wrap) for (let j = 0; j < W; j++) { const x = N[j * U], y = N[j * U + U - 1]; x.add(y); y.copy(x); }
  for (let j = 0; j < W; j++) for (let i = 0; i < U; i++) {
    const n = N[j * U + i];
    if (n.lengthSq() < 1e-20) { n.copy(N[(j ? j - 1 : 1) * U + i]); if (j && n.lengthSq() > 0.5) continue; }
    if (n.lengthSq() < 1e-20) n.set(0, 1, 0);
    n.normalize(); if (flip) n.negate();
  }
  return N;
}

/** Ruled membrane between a root curve and an edge curve, with optional bow along a direction. */
export const ruled = (root, edge, bow) => (u, v) => { const p = root(u).lerp(edge(u), v); if (bow) bow(p, u, v); return p; };

/**
 * Spiky fin: `edge` alternates valley, tip, valley, ... Each blade edge bows by `bow`.
 * Returns { fn, us } for Geo.fin.
 */
export function spikes(root, edge, { bow = 0.08, n = 4, center = null } = {}) {
  const E = edge.map((p) => V(p)), pts = [];
  const C = center ? V(center) : root(0.5);
  for (let i = 0; i < E.length - 1; i++) {
    const a = E[i], b = E[i + 1], d = b.clone().sub(a), m = a.clone().lerp(b, 0.5);
    // bow toward the blade's axis for a concave, thorn-like edge
    const axis = (i % 2 === 0 ? b : a).clone().sub(C).normalize();
    const inward = m.clone().sub(C); inward.addScaledVector(axis, -inward.dot(axis)).normalize().negate();
    for (let j = 0; j < n; j++) { const t = j / n; pts.push(a.clone().addScaledVector(d, t).addScaledVector(inward, Math.sin(t * Math.PI) * bow * d.length())); }
  }
  pts.push(E[E.length - 1].clone());
  const N = pts.length - 1, us = pts.map((_, i) => i / N);
  const at = (u) => pts[Math.round(u * N)].clone();
  return { us, fn: (u, v) => root(u).lerp(at(u), v), at };
}

// ---------- shader plumbing ----------
export const FX_HEAD = /* glsl */`
varying vec4 vFx;
uniform vec4 uFx;
float fLine(float d, float w){ return cFill(abs(d)-w); }
float fAA(float d){ float w = max(fwidth(d), 1e-5)*.75; return 1.-smoothstep(-w, w, d); }
float fSmax(float a, float b, float k){ return -cSmin(-a, -b, k); }
float gBump = 0., gGloss = 0., gSoft = 0.;
`;

// Surface-gradient bump from gBump (model units) and a soft wet sheen scaled by gGloss.
export const FX_HOOKS = {
  fnorm: `{
  vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition);
  vec3 r1 = cross(sy, normal), r2 = cross(normal, sx);
  float det = dot(sx, r1);
  float sc = length(sx)/max(length(dFdx(vHdL)), 1e-7);
  vec2 dh = clamp(vec2(dFdx(gBump), dFdy(gBump))*sc, -1., 1.);
  if (abs(det) > 1e-14) { vec3 g = sign(det)*(dh.x*r1 + dh.y*r2); vec3 nn = abs(det)*normal - g; if (dot(nn,nn) > 1e-30) normal = normalize(nn); }
}`,
  outc: `{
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
  outgoingLight *= mix(1., .9+.16*smoothstep(-.6,1.,nl), keep);
  float nh = max(dot(normal, normalize(L+Vd+vec3(0.,1e-4,0.))), 0.);
  float sp = pow(nh, 60.);
  float fr = pow(1.-max(dot(normal,Vd),0.), 3.);
  outgoingLight += (LC*((smoothstep(.4,.75,sp)*.6+sp*.4)*.12 + pow(nh,6.)*.025)*smoothstep(0.,.3,nl) + vec3(.8,.9,1.)*fr*.05)*gGloss*keep*vAux.x;
  outgoingLight = mix(outgoingLight, max(outgoingLight, diffuseColor.rgb*.82), gSoft);
}`,
};

/**
 * Wrap a kit creature whose .bin (written by tools/bake/gyarados.mjs) carries per-vertex
 * surface coordinates after the index buffer.
 */
export function withSurface(mod) {
  let fx = null, pending = null;
  const load = () => (pending ||= fetch(import.meta.env.BASE_URL + `hd/creatures/${mod.def.id}.bin`)
    .then((r) => { if (!r.ok) throw new Error(mod.def.id + ' asset ' + r.status); return new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(); })
    .then((buf) => {
      const hl = new DataView(buf).getUint32(0, true), m = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, hl)));
      const q = new Int16Array(buf.slice(m.fxAt, m.fxAt + m.nv * 8)), out = new Float32Array(m.nv * 4);
      for (let i = 0; i < out.length; i++) out[i] = (q[i] / 32767) * m.fxScale[i & 3];
      fx = new THREE.BufferAttribute(out, 4);
    }).catch((e) => { pending = null; throw e; }));
  return {
    ...mod,
    preload: () => Promise.all([mod.preload(), load()]),
    make(shiny) { mod.def.surface = fx; return fx ? mod.make(shiny) : null; },
  };
}

/** Feed the surface coordinates to the kit material and add the shared shading hooks. */
export function install(ctx, def, hooks = FX_HOOKS) {
  const geo = ctx.mesh.geometry, m = ctx.mesh.material, prev = m.onBeforeCompile;
  if (!geo.attributes.aFx) geo.setAttribute('aFx', def.surface);
  ctx.u.uFx = { value: new THREE.Vector4() };
  m.customProgramCacheKey = () => 'hd|gyarados-fam-' + def.id;
  m.onBeforeCompile = (s, r) => {
    prev(s, r);
    s.vertexShader = s.vertexShader.replace('varying vec3 vHdL;', 'varying vec3 vHdL; attribute vec4 aFx; varying vec4 vFx;').replace('vHdL = position;', 'vHdL = position; vFx = aFx;');
    s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${hooks.fnorm}`)
      .replace('#if NUM_SUN_LIGHTS > 0\nif (uHdB.z < .5)', `${hooks.outc}\n#if NUM_SUN_LIGHTS > 0\nif (uHdB.z < .5)`);
  };
  return geo;
}

// ---------- clips with named channels ----------
// Channels the runtime never drives on its own for float and serpent plans.
const SPARE = ['upR', 'fwL', 'fwR', 'bend', 'fzL', 'fzR', 'fyL', 'fyR', 'fx', 'bz', 'by', 'flap', 'fold', 'tCurl', 'ear', 'aux', 'aux2', 'puff', 'hx', 'hz', 'side', 'x', 'z', 'jaw'];
const DRIVEN = ['upL', 'hy', 'sq', 'lean', 'twist', 'y', 'tilt', 'spin', 'roll', 'beat', 'wag', 'tLift'];
/** Map friendly names onto unused kit channels. */
export function channels(names) {
  if (names.length > SPARE.length) throw new Error('too many channels');
  const map = {}; names.forEach((n, i) => (map[n] = SPARE[i]));
  const conv = (o) => { const r = {}; for (const k in o) { if (map[k]) r[map[k]] = o[k]; else if (SPARE.includes(k) && names[SPARE.indexOf(k)]) throw new Error('channel taken ' + k); else r[k] = o[k]; } return r; };
  const zero = {}; for (const k of [...SPARE, ...DRIVEN]) zero[k] = 0;
  return {
    map: conv,
    /** Pose for idle/battle/windup/strike, clearing the kit defaults. */
    pose: (o) => ({ ...zero, ...conv(o) }),
    clip: (dur, keys, extra) => clip(dur, keys.map(([t, o, e]) => [t, conv(o), e]), extra),
    /** Live view of the channels. */
    view: (o) => { const v = {}; for (const n of names) Object.defineProperty(v, n, { get: () => o[map[n]] }); return v; },
  };
}

// ---------- motion ----------
export class Spring {
  constructor(k = 100, c = 10, x = 0) { this.k = k; this.c = c; this.x = x; this.v = 0; }
  step(t, dt) { const n = Math.ceil(dt / 0.012); if (!n) return this.x; const h = dt / n; for (let i = 0; i < n; i++) { this.v += ((t - this.x) * this.k - this.v * this.c) * h; this.x += this.v * h; } return this.x; }
}
export class Spring3 {
  constructor(k = 100, c = 10) { this.x = V(); this.v = V(); this.k = k; this.c = c; }
  step(t, dt) {
    const n = Math.ceil(dt / 0.012); if (!n) return this.x; const h = dt / n, { x, v, k, c } = this;
    for (let i = 0; i < n; i++) { v.x += ((t.x - x.x) * k - v.x * c) * h; v.y += ((t.y - x.y) * k - v.y * c) * h; v.z += ((t.z - x.z) * k - v.z * c) * h; x.addScaledVector(v, h); }
    return x;
  }
}

const _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _a = V(), _b = V(), _c = V();
/** Transform of a bone in pivot space. */
export function inPivot(bone, pivot, out) {
  out.copy(bone.matrix);
  for (let b = bone.parent; b && b !== pivot; b = b.parent) out.premultiply(b.matrix);
  return out;
}
export function refresh(root) { root.updateMatrix(); for (const c of root.children) refresh(c); }

const ID = new THREE.Quaternion();
/**
 * A dangling chain (barbel) simulated in pivot space. Bones must form a parent chain.
 * `rest` is the list of bind points including the tip.
 */
export class Dangle {
  constructor(ctx, names, rest, o = {}) {
    this.ctx = ctx; this.b = names.map((n) => ctx.B[n]); this.rest = rest.map((p) => V(p));
    this.seg = this.rest.slice(1).map((p, i) => p.clone().sub(this.rest[i]));
    this.len = this.seg.map((s) => s.length());
    this.pts = this.rest.map((p) => p.clone()); this.vel = this.rest.map(() => V());
    this.k = o.k ?? 160; this.fall = o.fall ?? 0.6; this.c = o.c ?? 9; this.grav = o.grav ?? 0; this.floor = o.floor ?? 0.01; this.bend = o.bend ?? 0.7; this.ready = false; this.wq = new THREE.Quaternion();
    this.M = new THREE.Matrix4(); this.rq = new THREE.Quaternion(); this.tg = this.rest.map(() => V());
  }
  /** offset(i, out) adds a pivot-space displacement to the target of point i. */
  update(dt, offset, stiff = 1, collide = null) {
    const { b, pts, vel, seg, len } = this, n = b.length;
    inPivot(b[0].parent, this.ctx.pivot, this.M);
    this.M.decompose(_a, _q, _b); this.rq.copy(_q);
    const root = _c.copy(b[0].position).applyMatrix4(this.M);
    const floor = this.floor - this.ctx.pivot.position.y;
    if (!this.ready) { pts[0].copy(root); for (let i = 0; i < n; i++) pts[i + 1].copy(seg[i]).applyQuaternion(_q).add(pts[i]); this.ready = true; }
    pts[0].copy(root); this.tg[0].copy(root);
    for (let i = 0; i < n; i++) {
      const T = this.tg[i + 1].copy(seg[i]).applyQuaternion(this.rq).add(this.tg[i]);
      T.y -= this.grav * len[i]; if (offset) offset(i, T);
    }
    const steps = Math.ceil(dt / 0.012), h = dt / Math.max(steps, 1);
    for (let i = 0; i < n; i++) {
      const tgt = _a.subVectors(this.tg[i + 1], this.tg[i]).add(pts[i]).lerp(this.tg[i + 1], 0.5);
      const k = this.k * stiff * lerp(1, this.fall, n > 1 ? i / (n - 1) : 0), P = pts[i + 1], W = vel[i + 1];
      for (let s = 0; s < steps; s++) { W.x += ((tgt.x - P.x) * k - W.x * this.c) * h; W.y += ((tgt.y - P.y) * k - W.y * this.c) * h; W.z += ((tgt.z - P.z) * k - W.z * this.c) * h; P.addScaledVector(W, h); }
      if (collide && i > 0) collide(P);
      _b.subVectors(P, pts[i]); if (_b.lengthSq() < 1e-12) _b.copy(seg[i]); _b.normalize();
      // limit how far each joint bends away from its rest direction
      _a.copy(seg[i]).normalize().applyQuaternion(_q);
      const ang = _a.angleTo(_b);
      if (ang > this.bend) { _q2.setFromUnitVectors(_a, _b); _q2.slerp(ID, 1 - this.bend / ang); _b.copy(_a).applyQuaternion(_q2); W.multiplyScalar(0.8); }
      P.copy(pts[i]).addScaledVector(_b, len[i]);
      if (P.y < floor) { P.y = Math.min(floor, pts[i].y + len[i] * 0.9); _b.subVectors(P, pts[i]); if (_b.lengthSq() < 1e-12) _b.set(1, 0, 0); _b.normalize(); P.copy(pts[i]).addScaledVector(_b, len[i]); W.y = Math.max(W.y, 0); }
      // carry the parent's rotation and add only the swing
      _a.copy(seg[i]).normalize();
      this.wq.copy(_q); _q2.setFromUnitVectors(_a.applyQuaternion(_q), _b); this.wq.premultiply(_q2);
      b[i].quaternion.copy(_q).invert().multiply(this.wq);
      _q.copy(this.wq);
      b[i].updateMatrix();
    }
  }
}

/** Lowest point of a sparse set of skinned probe vertices, in pivot space. */
export class Probes {
  constructor(ctx, count = 300, filter) {
    const A = ctx.mesh.geometry.attributes, n = A.position.count, list = [];
    for (let i = 0; i < n; i++) if (!filter || filter(i, A)) list.push(i);
    // keep extremes per dominant bone
    const per = new Map();
    for (const i of list) { const b = A.skinIndex.getX(i); if (!per.has(b)) per.set(b, []); per.get(b).push(i); }
    const dirs = []; for (let x = -1; x <= 1; x++) for (let y = -1; y <= 1; y++) for (let z = -1; z <= 1; z++) if (x || y || z) dirs.push(V(x, y, z).normalize());
    this.list = [];
    const each = Math.max(6, Math.round(count / Math.max(per.size, 1)));
    for (const [b, L] of per) {
      const set = new Set();
      for (let d = 0; d < dirs.length; d += Math.max(1, Math.floor(26 / each))) {
        let best = -1e9, bi = L[0]; const D = dirs[d];
        for (const i of L) { const s = A.position.getX(i) * D.x + A.position.getY(i) * D.y + A.position.getZ(i) * D.z; if (s > best) { best = s; bi = i; } }
        set.add(bi);
      }
      const bone = ctx.bones[b];
      this.list.push({ bone, M: new THREE.Matrix4(), pts: [...set].map((i) => V().fromBufferAttribute(A.position, i).sub(bone.userData.bind)) });
    }
    this.ctx = ctx;
  }
  minY() {
    let m = 1e9;
    for (const g of this.list) { const e = inPivot(g.bone, this.ctx.pivot, g.M).elements; for (const p of g.pts) { const y = e[1] * p.x + e[5] * p.y + e[9] * p.z + e[13]; if (y < m) m = y; } }
    return m;
  }
  box(out) {
    out.makeEmpty();
    for (const g of this.list) { inPivot(g.bone, this.ctx.pivot, g.M); for (const p of g.pts) out.expandByPoint(_a.copy(p).applyMatrix4(g.M)); }
    return out;
  }
}
export function setBounds(ctx, box) {
  const s = box.getBoundingSphere(new THREE.Sphere()); s.radius *= 1.5;
  for (const c of ctx.pivot.children) if (c.isSkinnedMesh) { c.boundingBox = box.clone(); c.boundingSphere = s; }
}
