// Shared rig, surfaces, face shading and psychic effects for Kadabra, Alakazam and Golduck.
// The kit bakes the sculpted body. Spoons, claws, whiskers, bills and webbing are parametric
// surfaces merged into the same skinned mesh, and a target-driven biped rig poses everything.
import * as THREE from 'three';
import { clamp, damp, lerp, smooth, ease, rng } from '../../../core.js';
import { shader, QUALITY } from '../../shared.js';
import { creature, clip } from '../kit/index.js';
import { NEUTRAL } from '../kit/clips.js';
import { V, arr, f, v2, v3, curve, keys, chainW, faceFrame, frames, Spring, Motion, Limb, rootXf, rot, ground } from './oddish.js';

export { V, arr, f, v2, v3, curve, keys, chainW, clamp, lerp, smooth };

export const TAU = Math.PI * 2;
export const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
export const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
export const mix = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
export const norm = (a) => mul(a, 1 / (Math.hypot(a[0], a[1], a[2]) || 1));
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const dir = (a, b) => norm(sub(b, a));
export const mir = (a) => [-a[0], a[1], a[2]];

/** Local frame: F forward, U up, S across. at(s, u, w) and dir(s, u, w). */
export function frame(o, fwd, up = [0, 1, 0]) {
  const F = norm(fwd), S = norm(cross(up, F)), U = cross(F, S);
  const d = (s, u, w) => add(add(mul(S, s), U, u), F, w);
  return { o, F, S, U, at: (s, u, w) => add(o, d(s, u, w)), dir: (s, u, w) => norm(d(s, u, w)) };
}

/** March inward from outside to the first surface hit. */
export function cast(S, from, d, max = 1) {
  const n = norm(d); let t = 0;
  for (let i = 0; i < 300 && t < max; i++) { const p = add(from, n, t), s = S.dist(p); if (s < 2e-4) return p; t += Math.max(s * 0.8, 0.0008); }
  return add(from, n, max);
}

// ---------------------------------------------------------------- surfaces

// Surface kinds, read back in GLSL as `kind`.
export const K = { claw: 1, metal: 2, hair: 3, tail: 4, bill: 5, web: 6, gem: 7, mouth: 8, skin: 9, armor: 10 };

export class Geo {
  constructor(S) { this.S = S; this.pos = []; this.nor = []; this.aux = []; this.si = []; this.sw = []; this.p0 = []; this.p1 = []; this.idx = []; this.mir = 1; }
  get n() { return this.pos.length / 3; }
  both(fn) { this.mir = 1; fn(1); this.mir = -1; fn(-1); this.mir = 1; return this; }
  bone(n) { return this.S.idx(this.mir < 0 ? n.replace(/L$/, 'R') : n); }
  vert(p, n, a) {
    const m = this.mir;
    this.pos.push(p.x * m, p.y, p.z); this.nor.push(n.x * m, n.y, n.z);
    this.aux.push(Math.round(clamp(a.ao ?? 1, 0, 1) * 255), 0, (a.k ?? K.skin) * 20, 0);
    let w = a.w; if (typeof w === 'string') w = [[w, 1]];
    w = w.filter((x) => x[1] > 0.002).slice(0, 4);
    const tot = w.reduce((s, x) => s + x[1], 0); let acc = 0;
    const si = [0, 0, 0, 0], sw = [0, 0, 0, 0];
    w.forEach(([bn, x], k) => { si[k] = this.bone(bn); sw[k] = Math.round((x / tot) * 255); acc += sw[k]; });
    sw[0] += 255 - acc; this.si.push(...si); this.sw.push(...sw);
    const d = a.d || [];
    for (let k = 0; k < 8; k++) (k < 4 ? this.p0 : this.p1).push(Math.round(clamp(d[k] ?? 0, 0, 1) * 255));
    return this.n - 1;
  }
  /**
   * Grid surface. fn(u, v, i, j) -> { p: Vector3, n?, w?, d?, ao?, k? }.
   * Outward is cross(du, dv); o.flip reverses it.
   */
  grid(nu, nv, fn, o = {}) {
    const base = this.n, G = [], W = o.wrap ? nu : nu + 1;
    for (let j = 0; j <= nv; j++) for (let i = 0; i < W; i++) G.push(fn(i / nu, j / nv, i, j));
    const I = (i, j) => clamp(j, 0, nv) * W + (o.wrap ? ((i % nu) + nu) % nu : clamp(i, 0, nu));
    const N = G.map(() => new THREE.Vector3()), e1 = new THREE.Vector3(), e2 = new THREE.Vector3(), n = new THREE.Vector3();
    const quads = [];
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
      const a = I(i, j), b = I(i + 1, j), c = I(i + 1, j + 1), d = I(i, j + 1);
      n.crossVectors(e1.subVectors(G[c].p, G[a].p), e2.subVectors(G[d].p, G[b].p));
      if (o.flip) n.negate();
      for (const k of [a, b, c, d]) N[k].add(n);
      quads.push(a, b, c, d);
    }
    if (o.wrap) for (const j of [0, nv]) {
      if (G[I(0, j)].p.distanceToSquared(G[I(nu >> 1, j)].p) > 1e-9) continue;
      n.set(0, 0, 0); for (let i = 0; i < nu; i++) n.add(N[I(i, j)]);
      for (let i = 0; i < nu; i++) N[I(i, j)].copy(n);
    }
    G.forEach((g, i) => { const nn = g.n || N[i]; if (nn.lengthSq() < 1e-20) nn.set(0, 1, 0); this.vert(g.p, nn.normalize(), g); });
    const flip = !!o.flip !== this.mir < 0;
    for (let q = 0; q < quads.length; q += 4) {
      const a = base + quads[q], b = base + quads[q + 1], c = base + quads[q + 2], d = base + quads[q + 3];
      if (flip) this.idx.push(a, c, b, a, d, c); else this.idx.push(a, b, c, a, c, d);
    }
    return this;
  }
  /** Sweep a closed section along a curve. sec(a, t) -> [x, y]; attr(t, a, x, y, p). */
  sweep(c, nu, nv, up, sec, attr = () => ({}), o = {}) {
    if (Array.isArray(c)) c = curve(c);
    const F = frames(c, nv, up, o.twist);
    return this.grid(nu, nv, (u, v, i, j) => {
      const { C, S, N } = F[j], a = u * TAU, [x, y] = sec(a, v);
      const p = C.clone().addScaledVector(S, x).addScaledVector(N, y);
      return { p, ...attr(v, a, x, y, p) };
    }, { wrap: true });
  }
  /** Tapered tube. r: number[] keys or fn(t). */
  tube(c, r, nu = 8, nv = 8, attr, o = {}) {
    const R = typeof r === 'function' ? r : (t) => keys(r, t), fl = o.flat ?? 1;
    return this.sweep(c, nu, nv, o.up || [0, 1, 0], (a, t) => { const q = Math.max(0, R(t)) * (t >= 1 && !o.open ? 0 : 1); return [Math.cos(a) * q, Math.sin(a) * q * fl]; }, attr, o);
  }
  /** Ellipsoid in frame fr (radii along S, U, F). */
  ball(fr, r, nu = 12, nv = 8, attr = () => ({})) {
    const C = V(fr.o), S = V(fr.S), U = V(fr.U), F = V(fr.F);
    return this.grid(nu, nv, (u, v) => {
      const a = u * TAU, b = (v - 0.5) * Math.PI, x = Math.cos(a) * Math.cos(b), y = Math.sin(b), z = -Math.sin(a) * Math.cos(b);
      const p = C.clone().addScaledVector(S, x * r[0]).addScaledVector(U, y * r[1]).addScaledVector(F, z * r[2]);
      const n = new THREE.Vector3().addScaledVector(S, x / r[0]).addScaledVector(U, y / r[1]).addScaledVector(F, z / r[2]).normalize();
      return { p, n, ...attr([x, y, z], p) };
    }, { wrap: true });
  }
}

/** Hooked claw from `base` along d, curling toward `down`. */
export function claw(G, base, d, down, len, r, w, o = {}) {
  d = norm(d); const dn = norm(add(down, d, -dot(down, d))), hook = o.hook ?? 0.28;
  const P = (t) => add(add(base, d, len * t - r * 0.7 * (1 - t)), dn, len * hook * t * t);
  const pts = [0, 0.33, 0.66, 1].map(P);
  G.tube(pts, (t) => r * (1 - t) ** 0.85 * (1 + 0.2 * Math.sin(Math.PI * t)), o.nu || 6, o.nv || 4,
    (t) => ({ w, k: K.claw, ao: 0.75 + 0.25 * smooth(0, 0.5, t), d: [t] }), { up: mul(dn, -1), flat: o.flat ?? 0.9 });
}

/** Spoon. fr.o is the grip, fr.F runs toward the bowl, fr.U is the way the bowl opens. */
export function spoon(G, fr, len, w, o = {}) {
  const s = len / 0.3, back = (o.back ?? 0.07) * s, bend = o.bend ?? 0.12;
  // handle: flat strip that narrows toward the neck
  const neck = 0.115 * s;
  const hp = [fr.at(0, 0, -back), fr.at(0, 0, 0), fr.at(0, 0.002 * s, neck * 0.7), fr.at(0, -0.006 * s, neck + 0.004 * s)];
  G.sweep(hp, 8, 10, fr.U, (a, t) => {
    const cap = t < 0.08 ? Math.sqrt(Math.max(0, 1 - (1 - t / 0.08) ** 2)) : 1;
    const wd = keys([0.013, 0.0125, 0.0105, 0.009, 0.008, 0.011], t) * s * cap;
    const th = 0.0055 * s * (0.4 + 0.6 * cap) * (t >= 1 ? 0.3 : 1);
    const c = Math.cos(a), sn = Math.sin(a);
    return [Math.sign(c) * Math.abs(c) ** 0.6 * wd, Math.sign(sn) * Math.abs(sn) ** 0.8 * th];
  }, (t) => ({ w, k: K.metal, d: [t * 0.6, 0, 0] }));
  // bowl: an egg-shaped dish with a rim
  const L = 0.058 * s, Wd = 0.04 * s, D = 0.018 * s, T = 0.005 * s;
  const B = frame(fr.at(0, -0.004 * s, neck + L * 0.95), fr.dir(0, bend, 1), fr.U);
  const C = V(B.o), Sx = V(B.S), U = V(B.U), F = V(B.F);
  const rim = (a) => { const c = Math.cos(a), sn = Math.sin(a); return [c * Wd * (1 + 0.12 * sn), sn * L]; };
  // v: 0 inner center -> 0.45 inner rim -> 0.55 outer rim -> 1 outer center
  G.grid(16, 12, (u, v) => {
    const a = u * TAU, [rx, rz] = rim(a);
    let r, y, inner = 0;
    if (v <= 0.42) { r = v / 0.42; y = -D * (1 - r * r); inner = 1; }
    else if (v <= 0.58) { const q = (v - 0.42) / 0.16; r = 1 + 0.06 * Math.sin(q * Math.PI); y = 0.002 * s * Math.sin(q * Math.PI) - T * q; inner = 1 - q; }
    else { r = 1 - (v - 0.58) / 0.42; y = -T - D * (1 - r * r); }
    const p = C.clone().addScaledVector(Sx, rx * r).addScaledVector(F, rz * r).addScaledVector(U, y);
    return { p, w, k: K.metal, d: [0.6 + 0.4 * (0.5 + 0.5 * Math.sin(a) * r), inner, r > 1 ? 1 : r] };
  }, { wrap: true });
  return B.o;
}

/**
 * Softens the baked skin weights. Limb roots fade into the torso, weights diffuse over the
 * surface, and any weight from a side branch moves to the shared ancestor, so each vertex
 * is driven by a single chain of bones.
 */
export function softenSkin(geo, S, o = {}) {
  const nb = S.bones.length, par = S.bones.map((b) => b.parent), A = geo.attributes, n = A.position.count;
  const P = A.position.array, SI = A.skinIndex.array, SW = A.skinWeight.array, I = geo.index.array;
  const W = new Float32Array(n * nb);
  for (let i = 0; i < n; i++) for (let k = 0; k < 4; k++) W[i * nb + SI[i * 4 + k]] += SW[i * 4 + k] / 255;
  const give = (i, from, to, k) => { const w = W[i * nb + from]; if (w > 0 && k > 0) { W[i * nb + from] = w * (1 - k); W[i * nb + to] += w * k; } };
  const apply = (list) => {
    for (const [from, to, fn] of list || []) {
      const a = S.bi[from], b = S.bi[to];
      for (let i = 0; i < n; i++) if (W[i * nb + a] > 0) give(i, a, b, clamp(fn(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]), 0, 1));
    }
  };
  apply(o.fade);
  const used = [], extra = new Set((o.after || []).map((r) => S.bi[r[1]]));
  for (let b = 0; b < nb; b++) { if (extra.has(b)) { used.push(b); continue; } for (let i = 0; i < n; i++) if (W[i * nb + b] > 0) { used.push(b); break; } }
  const K_ = used.length;
  let X = new Float32Array(n * K_), Y = new Float32Array(n * K_);
  for (let i = 0; i < n; i++) for (let j = 0; j < K_; j++) X[i * K_ + j] = W[i * nb + used[j]];
  const deg = new Int32Array(n + 1); for (let i = 0; i < I.length; i++) deg[I[i] + 1]++;
  for (let i = 0; i < n; i++) deg[i + 1] += deg[i];
  const fill = deg.slice(0, n), adj = new Int32Array(I.length);
  for (let i = 0; i < I.length; i += 3) for (let k = 0; k < 3; k++) adj[fill[I[i + k]]++] = I[i + (k + 1) % 3];
  for (let it = 0; it < (o.iters ?? 10); it++) {
    for (let i = 0; i < n; i++) {
      const s = deg[i], e = deg[i + 1], d = e - s, q = i * K_;
      if (!d) { for (let j = 0; j < K_; j++) Y[q + j] = X[q + j]; continue; }
      for (let j = 0; j < K_; j++) Y[q + j] = X[q + j] * 0.5;
      const f_ = 0.5 / d;
      for (let m = s; m < e; m++) { const r = adj[m] * K_; for (let j = 0; j < K_; j++) Y[q + j] += X[r + j] * f_; }
    }
    [X, Y] = [Y, X];
  }
  if (o.after) {
    for (let i = 0; i < n; i++) for (let j = 0; j < K_; j++) W[i * nb + used[j]] = X[i * K_ + j];
    apply(o.after);
    for (let i = 0; i < n; i++) for (let j = 0; j < K_; j++) X[i * K_ + j] = W[i * nb + used[j]];
  }
  // Where branches meet, only the lead of the strongest branch survives and the rest goes to
  // their shared ancestor. The lead reaches zero exactly where the branches tie, so no seams form.
  const kids = par.map(() => []); for (let b = 1; b < nb; b++) kids[par[b]].push(b);
  const own = new Float32Array(nb), tot_ = new Float32Array(nb), list = [];
  const scale = (b, k) => { own[b] *= k; for (const c of kids[b]) if (tot_[c] > 0) scale(c, k); };
  for (let i = 0; i < n; i++) {
    own.fill(0); tot_.fill(0);
    for (let j = 0; j < K_; j++) own[used[j]] = tot_[used[j]] = X[i * K_ + j];
    for (let b = nb - 1; b >= 0; b--) {
      let best = -1, w1 = 0, w2 = 0;
      for (const c of kids[b]) { const w = tot_[c]; if (w > w1) { w2 = w1; w1 = w; best = c; } else if (w > w2) w2 = w; }
      if (w2 > 0) {
        const k = (w1 - w2) / w1;
        for (const c of kids[b]) if (tot_[c] > 0) { const kk = c === best ? k : 0; own[b] += tot_[c] * (1 - kk); scale(c, kk); }
      }
      if (b) tot_[par[b]] += tot_[b];
    }
    list.length = 0;
    for (let b = 0; b < nb; b++) if (own[b] > 0.004) list.push([b, own[b]]);
    const top = list.sort((a, b) => b[1] - a[1]).slice(0, 4), tot = top.reduce((s, x) => s + x[1], 0);
    let sum = 0;
    for (let k = 0; k < 4; k++) { const e = top[k]; SI[i * 4 + k] = e ? e[0] : 0; SW[i * 4 + k] = e ? Math.round((e[1] / tot) * 255) : 0; sum += SW[i * 4 + k]; }
    SW[i * 4] = clamp(SW[i * 4] + 255 - sum, 0, 255);
  }
}

function merge(geo, G) {
  if (geo.userData.merged) return;
  const n0 = geo.attributes.position.count;
  const cat = (name, more, size, nrm) => {
    const a = geo.attributes[name].array, b = new a.constructor(a.length + more.length); b.set(a); b.set(more, a.length);
    geo.setAttribute(name, new THREE.BufferAttribute(b, size, nrm));
  };
  cat('position', G.pos, 3); cat('normal', G.nor, 3); cat('aAux', G.aux, 4, true); cat('aP0', G.p0, 4, true); cat('aP1', G.p1, 4, true);
  cat('skinIndex', G.si, 4); cat('skinWeight', G.sw, 4, true);
  const i0 = geo.index.array, idx = new Uint16Array(i0.length + G.idx.length); idx.set(i0);
  for (let i = 0; i < G.idx.length; i++) idx[i0.length + i] = G.idx[i] + n0;
  geo.setIndex(new THREE.BufferAttribute(idx, 1));
  geo.computeBoundingBox(); geo.computeBoundingSphere(); geo.userData.merged = true;
}

// ---------------------------------------------------------------- shading

const HEAD = /* glsl */`
uniform vec4 uX; // x: psychic power
uniform vec3 uC[8];
float gMetal = 0., gGem = 0.; vec3 gEmit = vec3(0.);
float xFill(float d){ float w = clamp(fwidth(d), 1e-4, .4)*.75; return 1.-smoothstep(-w, w, d); }
float xSmax(float a, float b, float k){ return -cSmin(-a, -b, k); }
float xStar(vec2 p, float r, float rf){
  const vec2 k1 = vec2(.809017,-.587785), k2 = vec2(-.809017,-.587785);
  p.x = abs(p.x); p -= 2.*max(dot(k1,p),0.)*k1; p -= 2.*max(dot(k2,p),0.)*k2;
  p.x = abs(p.x); p.y -= r; vec2 ba = rf*vec2(-k1.y,k1.x)-vec2(0,1);
  float h = clamp(dot(p,ba)/dot(ba,ba), 0., r); return length(p-ba*h)*sign(p.y*ba.x-p.x*ba.y);
}
`;

/** Declares vec2 e and float edp in the tangent frame at `at`. */
export function onFace(at, n, v = 'q') {
  const F = faceFrame(n);
  return `vec3 eo = ${v} - ${v3(at)}; vec2 e = vec2(dot(eo, ${v3(F.R)}), dot(eo, ${v3(F.U)})); float edp = dot(eo, ${v3(F.N)});`;
}

/**
 * Angular eye. e.x points away from the nose, in units of the half width w.
 * E: { at, n, w, h, brow, slant, arch, low, lowSlant, lowBow, rx, ox, ir, look, pupil, lash, glint }
 */
export function eyeCode(E) {
  const w = E.w, H = E.h / w, g = (k, d) => f(E[k] ?? d);
  return /* glsl */`{
    ${onFace(E.at, E.n)} e /= ${f(w)};
    if (abs(edp) < ${f(E.depth || w * 1.5)} && length(e) < 2.8) {
      const float H = ${f(H)};
      float blink = uEye.x, angry = uEye.y, happy = uEye.z, hurt = uEye.w, wide = uEye2.z, psy = uX.x;
      float bl = 1.-smoothstep(0., .8, length((e-vec2(.35, -H-.6))*vec2(.7, 1.5)));
      col = mix(col, vec3(1., .2, .16), bl*.3*uFace.y);
      e = cRot(${g('tilt', 0)})*e; e /= 1.+wide*.1;
      float ux = clamp(e.x, -1.3, 1.3), bow = max(1.-ux*ux, 0.);
      float brow = H*(${g('brow', 0.3)} + ${g('slant', 0.6)}*ux) + H*${g('arch', 0.1)}*bow;
      brow += H*(wide*.5 + psy*.25 - angry*(.35-.3*ux));
      float low = -H*${g('low', 0.7)} + H*${g('lowSlant', 0.25)}*ux + H*${g('lowBow', 0.5)}*ux*ux;
      low += H*(angry*.12 + happy*.3);
      float outer = cEll(e-vec2(${g('ox', -0.05)}, 0.), vec2(${g('rx', 1.15)}, H*${g('ry', 1.8)}));
      float closeY = -H*.3 + H*.2*ux - H*.12*bow;
      float top = mix(brow, closeY, blink), bot = mix(low, closeY, blink);
      float ap = xSmax(outer, max(e.y-top, bot-e.y), ${g('round', 0.1)});
      float shut = smoothstep(.35, .6, max(happy, hurt));
      float vis = (1.-shut)*(1.-smoothstep(.86, 1., blink));
      float inside = xFill(ap)*vis;
      vec3 ec = mix(uWhite, uWhite*vec3(.62,.64,.8), smoothstep(-.35, -.03, e.y-top)*.5);
      vec2 ir = ${v2(E.ir[0], E.ir[1])}*(1.-wide*.15);
      vec2 ip = e-${v2(E.look[0], E.look[1])}-vec2(uEye2.x*side*.18, uEye2.y*.08);
      float id = cEll(ip, ir), gy = ip.y/ir.y;
      vec3 ic = mix(uIris2, uIris, smoothstep(-.8, -.1, gy)); ic = mix(ic, uIris3, smoothstep(0., .7, gy));
      ${E.pupil ? 'ic = mix(ic, uIris3*.45, smoothstep(-.12, -.02, id));' : ''}
      ec = mix(ec, ic, xFill(id));
      ${E.pupil ? `ec = mix(ec, vec3(.008,.01,.025), xFill(cEll(ip-vec2(0.,.03), ir*${v2(E.pupil[0], E.pupil[1])}*(1.-wide*.2))));` : ''}
      vec2 gp = vec2(ip.x*side, ip.y);
      float gl = xFill(cEll(gp-vec2(ir.x*.35, ir.y*.3-angry*.08), vec2(ir.x*.3, ir.y*.24)*${g('glint', 1)}));
      ec = mix(ec, vec3(1.), gl);
      float pr = length(ip/vec2(1., H*1.3));
      vec3 pc = mix(mix(uGlowC, vec3(1.), .75), uGlowC*.8, smoothstep(.05, 1., pr));
      pc = mix(pc, vec3(1.2), xFill(id+.02)*.8);
      ec = mix(ec, pc*1.15, psy);
      gGlint = gl*inside*(1.-psy);
      float ow = mix(${g('rim', 0.05)}, ${g('lash', 0.16)}, smoothstep(-.12, .04, e.y-top));
      float outline = xFill(ap-ow)*vis;
      float closed = xFill(max(abs(e.y-closeY)-.09*(.35+.65*bow), abs(e.x)-.95))*smoothstep(.8, .95, blink)*(1.-shut);
      col = mix(col, uGlowC, (1.-smoothstep(0., .6, ap))*psy*.3*(1.-shut));
      col = mix(col, uLine*.35, max(outline, closed));
      col = mix(col, ec, inside); gEye = inside*(1.-psy*.5); gGlow = max(gGlow, inside*psy*.5);
      vec2 hp = e-vec2(0., -.7);
      col = mix(col, uLine*.35, xFill(max(abs(length(hp*vec2(1., .9))-.78)-.12, -hp.y+.3))*smoothstep(.35, .6, happy));
      float hd = min(cSeg(e, vec2(.62, .48), vec2(-.58, 0.)), cSeg(e, vec2(.62, -.48), vec2(-.58, 0.)))-.13;
      col = mix(col, uLine*.35, xFill(hd)*smoothstep(.35, .6, hurt)*(1.-step(.5, happy)));
    }
  }`;
}

// Stylized chrome and gem shading, applied after lighting.
const OUTC = /* glsl */`{
  vec3 Vd = normalize(vViewPosition);
  if (gMetal > 0.) {
    vec3 R = reflect(-Vd, normal);
    float y = R.y + R.x*.35;
    vec3 m = mix(vec3(.30,.33,.42), vec3(.62,.66,.76), smoothstep(-.6, -.15, y));
    m = mix(m, vec3(.95,.97,1.), smoothstep(-.05, .12, y));
    m = mix(m, vec3(.70,.76,.88), smoothstep(.45, .7, y));
    float st = smoothstep(.75, .9, dot(normal, normalize(vec3(-.45,.6,.65))));
    m += st*.5;
    float lit = clamp(dot(base, vec3(.33))/max(dot(diffuseColor.rgb, vec3(.33)), .05), .75, 1.15);
    base = mix(base, m*diffuseColor.rgb*1.25*lit, gMetal*.85);
  }
  if (gGem > 0.) {
    float fr = 1.-max(dot(normal, Vd), 0.);
    vec3 gm = diffuseColor.rgb*(.75+.5*smoothstep(.2,-.6,normal.y)) + diffuseColor.rgb*smoothstep(.5,.9,fr)*.6;
    float st = smoothstep(.93, .96, dot(normal, normalize(vec3(-.35,.5,.8))));
    base = mix(base, gm + st*.9, gGem);
  }
  base += gEmit;
}`;

// ---------------------------------------------------------------- effects

let fxGeo = null;
function getFxGeo() {
  if (fxGeo) return fxGeo;
  const c = [], info = [], idx = []; let n = 0;
  const quad = (k, a = 0, b = 0, d = 0) => { for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { c.push(x, y); info.push(k, a, b, d); } idx.push(n, n + 1, n + 2, n, n + 2, n + 3); n += 4; };
  for (let i = 0; i < 3; i++) quad(0, i / 3);
  quad(1); quad(2);
  const R = rng(7), m = Math.max(4, Math.round(8 * QUALITY.k));
  for (let i = 0; i < m; i++) quad(3, R(), R(), R());
  fxGeo = new THREE.BufferGeometry();
  fxGeo.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(n * 3), 3));
  fxGeo.setAttribute('aC', new THREE.Float32BufferAttribute(c, 2));
  fxGeo.setAttribute('aI', new THREE.Float32BufferAttribute(info, 4));
  fxGeo.setIndex(idx);
  fxGeo.boundingBox = new THREE.Box3(new THREE.Vector3(-0.05, -0.05, -0.05), new THREE.Vector3(0.05, 0.05, 0.05));
  return fxGeo;
}
/** Psychic rings, halo and motes around a point. o: { size, col, col2, rings, front } */
export function makeFx(o = {}) {
  const u = { uA: { value: new THREE.Vector4(0, 0, o.size || 0.2, o.rings ?? 1) }, uB: { value: new THREE.Vector4(o.front ?? 0.05, o.seed || 0, o.star ?? 1, 0) },
    uC1: { value: new THREE.Color(o.col ?? 0xff60c8) }, uC2: { value: new THREE.Color(o.col2 ?? 0x9a70ff) } };
  const mat = shader({
    uniforms: u, transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
    vertexShader: /* glsl */`
attribute vec2 aC; attribute vec4 aI; uniform vec4 uA; uniform vec4 uB; varying vec2 vC; varying vec4 vI; varying float vK;
void main(){
  float k = aI.x, t = uA.x + uB.y, S = length(modelMatrix[0].xyz), Z = uA.z; vC = aC; vI = aI;
  vec4 mv = viewMatrix*modelMatrix*vec4(0.,0.,0.,1.);
  vec2 off = vec2(0.); float sz = Z;
  if (k < .5) { float ph = fract(t*1.5+aI.y); sz = Z*mix(.35, 1.5, ph); vK = uA.y*sin(ph*3.14159)*uA.w; mv.z += uB.x*S; }
  else if (k < 1.5) { sz = Z*1.1; vK = uA.y*(.8+.2*sin(t*18.)); mv.z += uB.x*.5*S; }
  else if (k < 2.5) { sz = Z*.55*(.85+.15*sin(t*13.)); vK = uA.y*uB.z; mv.z += (uB.x+.04)*S; }
  else { float l = fract(t*.9+aI.y*5.), a = aI.z*6.283+t*3.; off = vec2(cos(a), sin(a)*.85)*Z*(.4+.9*l); sz = Z*.13*sin(l*3.14159); vK = uA.y; mv.z += uB.x*S; }
  mv.xy += (off+aC*sz)*S;
  gl_Position = projectionMatrix*mv;
}`,
    fragmentShader: /* glsl */`
uniform vec4 uA; uniform vec3 uC1; uniform vec3 uC2; varying vec2 vC; varying vec4 vI; varying float vK;
void main(){
  if (vK < .01) discard;
  float k = vI.x, r = length(vC), a, occ = .25;
  vec3 c = mix(uC1, uC2, .5+.5*sin(uA.x*5.+vI.y*9.))*1.6;
  if (k < .5) { float d = abs(r-.85); a = ((1.-smoothstep(0.,.04,d)) + (1.-smoothstep(0.,.12,d))*.25)*vK*step(r,1.)*.55; occ = .3; }
  else if (k < 1.5) { float g = max(1.-r,0.); a = g*g*.4*vK; occ = .08; }
  else if (k < 2.5) { vec2 q = abs(vC); float s = max(0., 1.-(sqrt(q.x)+sqrt(q.y))); a = clamp(s*3.,0.,1.)*vK; c = mix(c, vec3(1.8), .6); }
  else { a = max(1.-r,0.)*vK; c *= 1.3; }
  gl_FragColor = vec4(c*a, a*occ);
}`,
  });
  const mesh = new THREE.Mesh(getFxGeo(), mat); mesh.frustumCulled = false; mesh.raycast = () => {}; mesh.renderOrder = 6; mesh.visible = false;
  return { mesh, set(t, v) { u.uA.value.x = t; u.uA.value.y = v; mesh.visible = v > 0.01; }, dispose() { mat.dispose(); } };
}

// ---------------------------------------------------------------- pose channels

// Extra channels travel beside the kit's own and blend with the same rules.
//  hand / handL / handR   wrist offset from rest, in +X space carried by the chest
//  aim / aimL / aimR      direction the spoon or fingers point; `hold` weights it
//  flex, swivel           wrist bend and roll
//  pole                   elbow swing outward
//  step, lift, splay, pitch, yaw   feet
//  lev (levitate), psy, twirl, drift (spoons float free), flare (whiskers), knee
const PAIRS = { hand: 3, aim: 3, hold: 1, flex: 1, swivel: 1, pole: 1, step: 1, lift: 1, pitch: 1, twirl: 1, drift: 1 };
const SOLO = ['splay', 'yaw', 'lev', 'psy', 'flare', 'knee'];
const EXT = [];
for (const [n, c] of Object.entries(PAIRS)) for (const s of ['L', 'R']) for (let i = 0; i < c; i++) EXT.push(n + s + (c > 1 ? i : ''));
EXT.push(...SOLO);
const EI = Object.fromEntries(EXT.map((n, i) => [n, i]));
const NE = EXT.length;
const KIT = ['x', 'y', 'z', 'tilt', 'spin', 'roll', 'sq', 'hx', 'hy', 'hz', 'lean', 'twist', 'side', 'hp', 'hyaw', 'hr', 'tLift', 'tCurl', 'wag', 'ear', 'mouth', 'blink', 'angry', 'happy', 'hurt', 'wide', 'blush', 'glow', 'shake', 'down'];
const KITS = new Set(KIT);

function split(o, scale) {
  const kit = {}, ext = new Float32Array(NE);
  const put = (n, s, v) => {
    if (PAIRS[n] === 3) {
      let a = v; if (n === 'aim') a = norm(v); else a = mul(v, scale);
      for (let i = 0; i < 3; i++) ext[EI[n + s + i]] = a[i];
      if (n === 'aim') ext[EI['hold' + s]] = 1;
    } else ext[EI[n + s]] = v;
  };
  for (const k in o) {
    const v = o[k];
    if (k in PAIRS) { put(k, 'L', v); put(k, 'R', v); continue; }
    const b = k.slice(0, -1), s = k.slice(-1);
    if (b in PAIRS && (s === 'L' || s === 'R')) { put(b, s, v); continue; }
    if (k in EI) { ext[EI[k]] = v; continue; }
    if (KITS.has(k)) { kit[k] = v; continue; }
    throw new Error('unknown pose channel ' + k);
  }
  return { kit, ext };
}

let sampled = null, sampledK = 0;

/**
 * Authoring helpers. `scale` multiplies hand offsets so shared clips fit each build.
 * With `arms` ({ L: { sho, elb, wri }, R }) a pose may give `to`/`toL`/`toR`: a wrist target
 * measured from the shoulder in arm lengths.
 */
export function poser(scale = 1, arms, map = (o) => o) {
  const conv = (o) => {
    o = { ...map(o) };
    for (const s of ['L', 'R']) {
      const to = o['to' + s] || o.to; if (!to) continue;
      const A = arms[s] || arms, len = Math.hypot(...sub(A.elb, A.sho)) + Math.hypot(...sub(A.wri, A.elb));
      o['hand' + s] = mul(sub(add(A.sho, to, len), A.wri), 1 / scale);
    }
    delete o.to; delete o.toL; delete o.toR;
    return o;
  };
  const sp = (o) => split(conv(o), scale);
  const C = (dur, ks, extra) => {
    const parts = ks.map(([t, o, e]) => [t, sp(o), e]);
    const c = clip(dur, parts.map(([t, p, e]) => [t, p.kit, e]), extra);
    c.keys.forEach((k, i) => { k.x = parts[i][1].ext; });
    return tag(c);
  };
  return {
    C,
    stance: sp,
    /** Fast version: drops the first key and retimes the rest. */
    fast: (c, times, dur) => tag({ ...c, dur, keys: c.keys.slice(1).map((k, i) => ({ ...k, t: times[i] })) }),
  };
}
function tag(c) {
  c.keys = c.keys.map((k, i) => {
    const e0 = k.e0 || k.e, a = c.keys[Math.max(0, i - 1)].t;
    return { ...k, e0, e: (t) => { sampled = c; sampledK = a + (k.t - a) * t; return e0(t); } };
  });
  return c;
}
function sampleExt(c, k, out) {
  const Ks = c.keys; let i = 0; while (i < Ks.length - 2 && k > Ks[i + 1].t) i++;
  const a = Ks[i], b = Ks[i + 1], t = b.e0(clamp((k - a.t) / Math.max(1e-5, b.t - a.t), 0, 1));
  for (let j = 0; j < NE; j++) out[j] = a.x[j] + (b.x[j] - a.x[j]) * t;
}

// Mirrors the kit's blending of stances, lunges, clips and crossfades for the extra channels.
class Track {
  constructor(A) {
    const z = new Float32Array(NE);
    this.idle = A.idle?.ext || z; this.battle = A.battle?.ext || z; this.windup = A.windup?.ext || z; this.strike = A.strike?.ext || z;
    this.P = new Float32Array(NE); this.C = new Float32Array(NE); this.o = new Float32Array(NE); this.from = new Float32Array(NE);
    this.cur = null; this.k = 0; this.amp = 1; this.snap = false; this.fade = 1; this.fadeDur = 0.1; this.lng = 0; this.fid = false;
    this.v = {};
  }
  cut(d) { this.from.set(this.o); this.fade = 0; this.fadeDur = d; }
  start(name, opts) {
    this.amp = name === 'hit' && this.scaled ? lerp(0.55, 1.15, clamp(Number.isFinite(opts?.power) ? opts.power : 0.6, 0, 1)) : 1;
    this.pending = name;
    this.cut(name === 'intro' ? 0.001 : 0.1);
    if (name === 'intro') this.fade = 1;
  }
  step(ctx) {
    const { dt, c } = ctx, P = this.P, C = this.C;
    const cl = sampled; sampled = null;
    this.lng = damp(this.lng, clamp(c.lunge || 0, -1, 1.4), 18, dt);
    if (cl) {
      if (this.pending) { this.snap = !!cl.fast || this.pending === 'hit' || this.pending === 'intro'; if (this.snap && this.pending !== 'intro') this.fadeDur = 0.05; this.pending = null; this.fid = false; }
      else if (cl !== this.cur) { this.snap = false; this.amp = 1; this.fid = true; }
      this.cur = cl; this.k = sampledK;
    } else if (this.cur) {
      if (this.fid && this.k < 0.97) this.cut(0.2);
      this.cur = null;
    }
    const cw = cl && !this.fid ? 1 : 0;
    for (let j = 0; j < NE; j++) P[j] = this.idle[j] + this.battle[j] * ctx.bat;
    const L = this.lng, src = L < 0 ? this.windup : this.strike, lw = (L < 0 ? -L : Math.min(L, 1.2) * 0.85) * (1 - cw * 0.7);
    if (lw > 0) for (let j = 0; j < NE; j++) P[j] += src[j] * lw;
    if (cl) {
      const k = sampledK; sampleExt(cl, k, C);
      const act = cl.hold ? 1 : (this.snap ? 1 : smooth(0, 0.08, k)) * (1 - smooth(0.85, 1, k)), w = act * this.amp;
      for (let j = 0; j < NE; j++) P[j] = lerp(P[j], C[j] + this.idle[j] * 0.6, w);
    }
    if (this.fade < 1) { this.fade = Math.min(1, this.fade + dt / this.fadeDur); const w = ease.io(this.fade); for (let j = 0; j < NE; j++) this.o[j] = lerp(this.from[j], P[j], w); }
    else this.o.set(P);
    for (let j = 0; j < NE; j++) this.v[EXT[j]] = this.o[j];
    return this.v;
  }
}

// ---------------------------------------------------------------- rig

const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _d = new THREE.Vector3(), _e = new THREE.Vector3(), _g = new THREE.Vector3(), _t = new THREE.Vector3();
const _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _q3 = new THREE.Quaternion(), _m = new THREE.Matrix4(), _eu = new THREE.Euler(0, 0, 0, 'YXZ');
const X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3();
const AY = new THREE.Vector3(0, 1, 0);
/** Rotation taking local +Y to `d` and local +Z toward `pole`. */
function frameQ(out, d, pole) { Y.copy(d).normalize(); X.crossVectors(Y, pole); if (X.lengthSq() < 1e-8) X.set(1, 0, 0); X.normalize(); Z.crossVectors(X, Y); return out.setFromRotationMatrix(_m.makeBasis(X, Y, Z)); }

/** Two-bone IK solved in the parent bone's bind space. */
class Arm {
  constructor(B, s, sg, cfg) {
    this.s = s; this.sg = sg; this.cfg = cfg;
    this.up = B['uarm' + s]; this.lo = B['farm' + s]; this.hd = B['palm' + s];
    const h = this.up.userData.bind, k = this.lo.userData.bind, w = this.hd.userData.bind;
    this.S0 = h.clone(); this.W0 = w.clone();
    this.l1 = h.distanceTo(k); this.l2 = k.distanceTo(w);
    const D = w.clone().sub(h).normalize();
    this.pole = k.clone().sub(h); this.pole.addScaledVector(D, -this.pole.dot(D)).normalize();
    this.d1 = k.clone().sub(h).normalize(); this.d2 = w.clone().sub(k).normalize();
    this.i1 = frameQ(new THREE.Quaternion(), this.d1, this.pole).invert();
    this.i2 = frameQ(new THREE.Quaternion(), this.d2, this.pole).invert();
    const M = (a) => new THREE.Vector3(a[0] * sg, a[1], a[2]).normalize();
    // F: finger direction. U: the axis `aim` steers (spoon shaft, or the fingers themselves).
    this.F = M(cfg.F); this.U = M(cfg.U);
    this.axis = cfg.spoon ? this.U : this.F;
    this.flexAx = new THREE.Vector3().crossVectors(this.F, this.U).normalize();
    this.q1 = new THREE.Quaternion(); this.q2 = new THREE.Quaternion(); this.qh = new THREE.Quaternion();
    this.W = new THREE.Vector3(); this.K = new THREE.Vector3();
  }
  solve(target, pole) {
    const { l1, l2, S0 } = this, D = _b.subVectors(target, S0); let d = Math.max(D.length(), 1e-4); D.divideScalar(d);
    d = clamp(d, Math.max(Math.abs(l1 - l2) + 0.01, (l1 + l2) * 0.35), (l1 + l2) * 0.995);
    const al = (l1 * l1 - l2 * l2 + d * d) / (2 * d), hg = Math.sqrt(Math.max(0, l1 * l1 - al * al));
    const P = _c.copy(pole).addScaledVector(D, -pole.dot(D)).normalize();
    this.K.copy(S0).addScaledVector(D, al).addScaledVector(P, hg); this.W.copy(S0).addScaledVector(D, d);
    frameQ(this.q1, _g.subVectors(this.K, S0), pole).multiply(this.i1); this.up.quaternion.copy(this.q1);
    frameQ(this.q2, _g.subVectors(this.W, this.K), pole).multiply(this.i2); this.lo.quaternion.copy(_q.copy(this.q1).invert()).multiply(this.q2);
  }
  /** Orient the hand. aim: direction in bind space. */
  orient(aim, hold, flex, twist) {
    const qh = this.qh.copy(this.q2);
    if (hold > 0.001 && aim.lengthSq() > 1e-4) {
      aim.normalize();
      // swing the steered axis from where the forearm carries it toward the aim, within limits
      _e.copy(this.axis).applyQuaternion(this.q2);
      _q2.setFromUnitVectors(_e, aim);
      const ang = 2 * Math.acos(clamp(Math.abs(_q2.w), 0, 1)), lim = this.cfg.reach ?? (this.cfg.spoon ? 1.5 : 1.1);
      const k = clamp(hold, 0, 1) * (ang > lim ? lim / ang : 1);
      _q.identity().slerp(_q2, k);
      qh.premultiply(_q);
    }
    if (flex) qh.multiply(_q.setFromAxisAngle(this.flexAx, flex));
    if (twist) qh.multiply(_q.setFromAxisAngle(this.F, twist * this.sg));
    // share most of the roll with the forearm so the wrist does not wring
    _q.copy(this.q2).invert().multiply(qh);
    if (_q.w < 0) _q.set(-_q.x, -_q.y, -_q.z, -_q.w);
    const pr = _q.x * this.d2.x + _q.y * this.d2.y + _q.z * this.d2.z;
    _q3.set(this.d2.x * pr, this.d2.y * pr, this.d2.z * pr, _q.w);
    if (_q3.lengthSq() > 1e-8) {
      _q2.identity().slerp(_q3.normalize(), 0.7);
      this.lo.quaternion.multiply(_q2); this.q2.multiply(_q2);
    }
    this.hd.quaternion.copy(this.q2).invert().multiply(qh);
  }
}

/**
 * Biped rig. R: {
 *   arms: { L, R } each { F, U, spoon }, stoop, chin, stride, lift, cadence, glide,
 *   fall: { tilt, roll, spin, z, x, at }, tail: { names, tip, radii, sweep },
 *   stache: [names], jaw
 * }
 */
function makeRig(ctx, R) {
  const B = ctx.B;
  const G = {
    B, R, ctx, arms: [], legs: [], cp: new THREE.Vector3(), cq: new THREE.Quaternion(),
    lag: new Spring(110, 10, 0.5), lagX: new Spring(90, 9, 0.5), lagZ: new Spring(100, 10, 0.5),
    ph: Math.random() * 6, wag: Math.random() * 6, psy: 0, twirl: { L: 0, R: 0 },
    tail: (R.tail?.names || []).map((n) => B[n]),
    stache: ['L', 'R'].map((s) => (R.stache || []).map((n) => B[n + s])),
    piv: V(R.fall?.at || [0, 0.4, 0]),
  };
  ['L', 'R'].forEach((s, i) => {
    const sg = i ? -1 : 1;
    G.arms.push(new Arm(B, s, sg, R.arms[s] || R.arms));
    const th = B['thigh' + s], ca = B['calf' + s], so = B['sole' + s];
    const D = so.userData.bind.clone().sub(th.userData.bind).normalize(), pole = ca.userData.bind.clone().sub(th.userData.bind);
    pole.addScaledVector(D, -pole.dot(D)).normalize();
    const L = new Limb(th, ca, so, arr(pole)); L.pole0 = L.pole.clone(); L.s = s; L.sg = sg;
    G.legs.push(L);
  });
  if (G.tail.length) { const last = G.tail[G.tail.length - 1]; G.tip = V(R.tail.tip).sub(last.userData.bind); }
  G.stS = [new Spring(90, 8, 0.4), new Spring(80, 8, 0.4)];
  return G;
}

const _wq = new THREE.Quaternion(), _wp = new THREE.Vector3(), _aim = new THREE.Vector3(), _pole = new THREE.Vector3(), _fq = new THREE.Quaternion();

function poseRig(ctx, G) {
  const { o, B, t, dt, mv, bat, vel, pivot } = ctx, R = G.R, x = G.x;
  const dn = clamp(o.down, 0, 1), live = 1 - dn, lev = clamp(x.lev, 0, 1.5) * live;
  G.dn = dn; G.lev = lev;
  const m = mv * live;
  G.ph += dt * (R.cadence || 9) * (m > 0.01 ? 0.6 + 0.4 * m : 0);
  const gs = Math.sin(G.ph), gc = Math.cos(G.ph);
  const glide = R.glide ? m : 0, walk = R.glide ? 0 : m;

  // whole body
  const F = R.fall || {}, fall = smooth(0, 1, dn);
  const sh = o.shake * 0.005;
  const air = lev * (R.levH ?? 0.16) + glide * (R.glide || 0) + Math.sin(t * 2.4) * 0.015 * Math.min(1, lev + glide);
  const sq = clamp(o.sq, -0.25, 0.3) * 0.6;
  pivot.scale.set(1 + sq * 0.5, 1 - sq, 1 + sq * 0.5);
  pivot.rotation.set(o.tilt + (F.tilt || 0) * fall, o.spin + (F.spin || 0) * fall, o.roll + (F.roll || 0) * fall);
  _a.copy(G.piv).multiply(pivot.scale).applyQuaternion(pivot.quaternion);
  pivot.position.set(o.x + Math.sin(t * 71) * sh + (F.x || 0) * fall, Math.max(0, o.y) + air + Math.sin(dn * Math.PI) * 0.03 + (F.y || 0) * fall, o.z + (F.z || 0) * fall);
  // tilt about the body's middle; at rest this changes nothing
  pivot.position.add(G.piv).sub(_a);
  if (fall === 0 && !o.tilt && !o.roll) pivot.position.y = Math.max(0, o.y) + air;

  G.lag.v -= vel.y * dt * 9; G.lagZ.v -= vel.z * dt * 9; G.lagX.v -= vel.x * dt * 9;
  const lg = (G.lg = G.lag.step(0, dt)), lz = (G.lz = G.lagZ.step(0, dt)), lx = (G.lx = G.lagX.step(0, dt));

  // torso
  const br = Math.sin(t * (R.breath || 2.4)) * live;
  const bounce = Math.abs(Math.sin(t * 4)) * (R.bounce ?? 0.008) * bat * (1 - m) * live;
  const h = B.hips, r = h.userData.rest;
  const hyaw = x.yaw - gs * 0.12 * walk;
  h.position.set(r.x + o.hx - gc * 0.008 * walk, r.y + o.hy + br * 0.004 - bounce - (R.crouch || 0) * live + (Math.abs(gc) * 0.02 - 0.015) * walk, r.z + o.hz);
  const lean = o.lean + (R.stoop || 0) * live + walk * 0.15 + glide * 0.12;
  rot(h, lean * 0.2, hyaw + o.twist * (R.hipTwist ?? 0.25), o.side * 0.3 + gc * 0.04 * walk);
  const tw = 1 - (R.hipTwist ?? 0.25);
  rot(B.spine, lean * 0.4 + br * 0.012, o.twist * tw * 0.53 + gs * 0.1 * walk, o.side * 0.35);
  rot(B.chest, lean * 0.4 + br * 0.012, o.twist * tw * 0.47 + gs * 0.1 * walk, o.side * 0.35);
  const hp = clamp(o.hp + (R.chin || 0) * live - lg * 0.3 - lz * 0.3 - walk * 0.1, -0.6, 0.6), hy = clamp(o.hyaw, -1, 1);
  rot(B.neck, hp * 0.3, hy * 0.35, o.hr * 0.3);
  rot(B.head, hp * 0.7, hy * 0.65, o.hr * 0.7);
  if (B.jaw) B.jaw.rotation.x = (clamp(o.mouth, 0, 1.3) + (R.gape || 0) * live * (0.6 + 0.4 * bat)) * (R.jaw ?? 0.4);
  rootXf(B.chest, G.cp, G.cq);

  // arms
  for (const A of G.arms) {
    const { s, sg } = A, ph = sg > 0 ? 0 : 1.7;
    const idle = Math.sin(t * 2.1 + ph) * live;
    _t.copy(A.W0);
    _t.x += sg * x['hand' + s + '0']; _t.y += x['hand' + s + '1'] + idle * 0.006 + lg * 0.05; _t.z += x['hand' + s + '2'] + lz * 0.03;
    // counter the lean a little so hands stay in front
    _t.y += clamp(lean, 0, 0.5) * 0.08 * live;
    _t.z -= gs * sg * 0.05 * walk; _t.y += 0.01 * walk;
    _t.z -= 0.04 * glide;
    _pole.copy(A.pole); _pole.x += sg * x['pole' + s]; _pole.normalize();
    A.solve(_t, _pole);
    _aim.set(sg * x['aim' + s + '0'], x['aim' + s + '1'], x['aim' + s + '2']);
    A.orient(_aim, x['hold' + s], x['flex' + s] + idle * 0.04, x['swivel' + s]);
    const pad = B['pad' + s];
    if (pad) {
      _a.copy(A.d1).applyQuaternion(A.q1);
      _q.setFromUnitVectors(A.d1, _a);
      pad.quaternion.identity().slerp(_q, R.padFollow ?? 0.3);
    }
    const ear = B['ear' + s];
    if (ear) {
      const tw = Math.max(0, Math.sin(t * 0.8 + ph * 2) - 0.975) * 10 * live;
      const ek = R.earK ?? 1; rot(ear, (-o.ear * 0.1 - lz * 0.2) * ek, 0, sg * (o.ear * 0.12 - tw * 0.12 - dn * 0.1) * ek);
    }
    const sp = B['spoon' + s];
    if (sp) {
      G.twirl[s] += dt * x['twirl' + s] * 16;
      if (Math.abs(x['twirl' + s]) < 0.05) { const tgt = Math.round(G.twirl[s] / TAU) * TAU; G.twirl[s] = damp(G.twirl[s], tgt, 10, dt); }
      const dr = clamp(x['drift' + s], 0, 1.5);
      sp.quaternion.setFromAxisAngle(A.U, G.twirl[s] * sg);
      if (dr > 0.001) {
        const off = A.cfg.drift || [0.02, 0.1, 0.04];
        // drift in chest space, expressed in the hand's frame
        _a.set(sg * off[0], off[1] + Math.sin(t * 3 + ph) * 0.012, off[2]).multiplyScalar(dr).applyQuaternion(_q.copy(A.qh).invert());
        sp.position.add(_a);
        sp.quaternion.premultiply(_q.setFromAxisAngle(A.F, Math.sin(t * 2.2 + ph) * 0.15 * dr));
      }
    }
  }

  // legs
  const hang = Math.min(1, lev + glide);
  for (const L of G.legs) {
    const { s, sg } = L;
    let fz = x['step' + s], fy = Math.max(0, x['lift' + s]), fp = x['pitch' + s];
    fz += gs * sg * (R.stride || 0.09) * walk; fy += Math.max(0, gc * sg) * (R.lift || 0.05) * walk; fp += (0.1 - gc * sg * 0.2) * walk * (gc * sg > 0 ? 1 : 0.3);
    _t.copy(L.rest);
    _t.x += sg * x.splay; _t.z += fz;
    if (hang > 0) {
      const sw = Math.sin(t * 1.8 + (sg > 0 ? 0 : 2)) * 0.012;
      _t.x += sg * (R.hangX ?? 0.02) * hang; _t.z += ((R.hangZ ?? 0.02) + sw - glide * 0.06) * hang; fy += (R.hangY ?? 0.06) * hang; fp += (R.hangP ?? 0.7) * hang;
    }
    const clear = fp > 0 ? Math.sin(Math.min(fp, 1.4)) * (R.toe ?? 0.14) : Math.sin(Math.min(-fp, 1.4)) * (R.heel ?? 0.08);
    _t.y += Math.max(fy, clear * (1 - dn) * (1 - hang * 0.5)) ;
    _fq.setFromEuler(_eu.set(fp, hyaw * 0.6 + sg * x.splay * 2, 0));
    _t.applyAxisAngle(AY, x.yaw * 0.6);
    L.pole.copy(L.pole0).applyAxisAngle(AY, hyaw * 0.6 + sg * x.knee);
    L.solve(_t, _fq);
  }

  // whiskers
  const s0 = G.stS[0], s1 = G.stS[1];
  s0.v += (vel.y * 6 - vel.z * 3) * dt; s1.v -= vel.x * dt * 6;
  const w0 = s0.step(0, dt), w1 = s1.step(0, dt);
  G.stache.forEach((ch, i) => {
    const sg = i ? -1 : 1, n = ch.length, st = R.stacheK || {};
    ch.forEach((b, j) => {
      const k = (j + 1) / n, sway = Math.sin(t * 1.9 - j * 0.8 + i) * 0.025 * live;
      const fl = x.flare;
      const up = (st.up ?? 0.25) * fl + w0 * (st.lag ?? 0.5) * (0.5 + k) + sway + (st.droop ?? -0.2) * dn + Math.sin(t * 30 + j + i) * 0.02 * G.psy;
      rot(b, (st.back ?? 0) * fl + lz * 0.15 * k + (glide + walk) * 0.04, (w1 * 0.3 + sg * (st.sweep ?? 0) * fl) * k + sg * (st.out ?? 0) * dn * (j ? 0.5 : 1), sg * up * (j ? 0.7 : 1));
    });
  });

  // tail
  if (G.tail.length) {
    const T = R.tail, n = G.tail.length;
    G.wag += dt * (2 + o.wag * 5 + m * 3);
    pivot.updateMatrix();
    _wq.copy(pivot.quaternion).multiply(h.quaternion);
    _wp.copy(h.position).applyMatrix4(pivot.matrix);
    for (let i = 0; i < n; i++) {
      const b = G.tail[i], fr = (i + 1) / n;
      const w = Math.sin(G.wag - i * 0.7) * ((T.wag ?? 0.05) + 0.1 * o.wag + 0.05 * m) * (0.5 + fr) * live;
      const ty = (T.sweep || 0) * (i ? 0.5 : 1) + o.tCurl * 0.18 * live + w + lx * 0.3 * fr - (i ? 0 : hyaw * 0.5);
      const tp = o.tLift * (T.lift ?? 0.12) * live + lg * 0.25 + Math.sin(G.wag * 0.5 - i * 0.6) * 0.015;
      rot(b, tp, ty, 0);
      _wp.add(_a.copy(b.position).applyQuaternion(_wq));
      const seg = i + 1 < n ? G.tail[i + 1].position : G.tip, floor = T.radii[i + 1] * 0.95 + 0.005;
      _q.copy(_wq).multiply(b.quaternion);
      _b.copy(seg).applyQuaternion(_q);
      if (dn > 0) {
        // lay the tail out along the floor
        const L = T.lay || [1, 0, 0.3], Ln = seg.length();
        _c.set(L[0], 0, L[2] + (T.layCurl ?? 0.3) * i).normalize();
        _c.y = clamp((floor - _wp.y) / Ln, -0.5, 0.3); _c.x *= Math.sqrt(1 - _c.y * _c.y); _c.z *= Math.sqrt(1 - _c.y * _c.y);
        _d.copy(_b).normalize().lerp(_c, smooth(0, 0.8, dn) * (i ? 1 : T.layRoot ?? 0.6)).normalize();
        _q.premultiply(_q2.setFromUnitVectors(_e.copy(_b).normalize(), _d));
        b.quaternion.copy(_q3.copy(_wq).invert()).multiply(_q);
        _b.copy(seg).applyQuaternion(_q);
      }
      const need = floor - (_wp.y + _b.y);
      if (need > 0 && dn === 0) {
        const Ln = seg.length(); _b.normalize();
        const ny = clamp(_b.y + need / Ln, -1, 0.95), hl = Math.hypot(_b.x, _b.z) || 1, kk = Math.sqrt(1 - ny * ny) / hl;
        _c.set(_b.x * kk, ny, _b.z * kk);
        _q.premultiply(_q2.setFromUnitVectors(_b, _c));
        b.quaternion.copy(_q3.copy(_wq).invert()).multiply(_q);
      }
      _wq.copy(_q);
    }
  }
}

// ---------------------------------------------------------------- assembly

const ZERO = Object.fromEntries(Object.keys(NEUTRAL).map((k) => [k, 0]));

/**
 * def extends the kit definition with:
 *  geo(G, S)        parametric surfaces
 *  pal, palShiny    up to 8 extra colors, uC[] in GLSL; eyes: { iris, iris2, iris3, white }
 *  body, parts, face  GLSL (strings or functions). `parts` runs for surfaces with `kind` and vP0/vP1.
 *  moves            { clips, fast, fidgets, idle, battle, windup, strike } from poser()
 *  rig              see makeRig
 *  fx(ctx, G)       -> [{ fx, bone, at, gain(G) }]
 */
export function psychic(def) {
  let S = null, cache = null;
  const val = (v) => (typeof v === 'function' ? v() : v || '');
  const code = () => (cache ||= {
    frag: `{
  int kind = int(vAux.z*12.75+.5);
  vec3 skin = mix(uPal2[0], uPal[0], smoothstep(uMat[0].z, uMat[0].w, p.y));
  if (kind == 0) { ${val(def.body)} }
  else {
    col = skin; gSpec = 0.; gGlow = 0.;
    if (kind == ${K.claw}) { col = mix(uC[0]*.82, uC[0], smoothstep(.1,.7,vP0.x)); gSpec = .25; }
    else if (kind == ${K.metal}) { col = uC[1]*mix(1., .9, vP0.y); gMetal = 1.; gEmit = uGlowC*uX.x*(.1+.35*vP0.x); }
    else if (kind == ${K.armor}) col = mix(uPal2[1], uPal[1], smoothstep(uMat[1].z, uMat[1].w, p.y));
    ${val(def.parts)}
  }
}`,
    face: val(def.face),
  });
  const M = def.moves;
  const clips = M.clips, fast = {};
  for (const k in M.fast || {}) { fast[k] = M.fast[k]; fast[k].fast = true; }

  const kdef = {
    ...def,
    glslHead: HEAD, get glsl() { return code().frag; }, get glslFace() { return code().face; },
    build(s) { S = s; def.build(s); },
    attach(ctx) {
      const geo = ctx.mesh.geometry;
      if (!geo.userData.merged) { const G = new Geo(S); def.prep?.(geo, S); def.geo(G, S); merge(geo, G); }
      ctx.mesh.boundingBox.copy(geo.boundingBox); ctx.mesh.boundingSphere.copy(geo.boundingSphere); ctx.mesh.boundingSphere.radius *= 1.6;
      const pal = ctx.shiny ? { ...def.pal, ...def.palShiny } : def.pal, u = ctx.u, C = (c) => new THREE.Color(c);
      u.uX = { value: new THREE.Vector4() };
      u.uC = { value: Array.from({ length: 8 }, (_, i) => C(pal.c[i] ?? 0xff00ff)) };
      u.uIris.value.set(pal.iris); u.uIris2.value.set(pal.iris2 ?? pal.iris); u.uIris3.value.set(pal.iris3 ?? pal.iris);
      if (pal.white) u.uWhite.value.set(pal.white);
      if (pal.line) u.uLine.value.set(pal.line);
      if (pal.ao) u.uAO.value.set(pal.ao);
      if (pal.glow) u.uGlowC.value.set(pal.glow);
      const mat = ctx.mesh.material, prev = mat.onBeforeCompile;
      mat.customProgramCacheKey = () => 'psyfam-' + def.id;
      mat.onBeforeCompile = (s, r) => { prev.call(mat, s, r); s.fragmentShader = s.fragmentShader.replace('float fr = 1.-max(dot(normal,Vd),0.);', OUTC + '\nfloat fr = 1.-max(dot(normal,Vd),0.);'); };
      const line = ctx.pivot.children.find((c) => c !== ctx.mesh && c.isSkinnedMesh);
      if (line && pal.outline) line.material = outline(def.id + (ctx.shiny ? 's' : ''), pal.outline);

      const G = (ctx.G = makeRig(ctx, def.rig));
      G.track = new Track(M); G.track.scaled = !!clips.hit?.scaled; G.motion = new Motion();
      G.fx = (def.fx?.(ctx, G, pal) || []).map((e) => { e.fx.mesh.position.copy(V(e.at).sub(ctx.B[e.bone].userData.bind)); ctx.B[e.bone].add(e.fx.mesh); return e; });
      ctx.track = G.track;
      return {
        update(dt) {
          G.psy = dt > 0 ? damp(G.psy, clamp(G.x.psy, 0, 1), 14, dt) : clamp(G.x.psy, 0, 1);
          u.uX.value.x = G.psy;
          u.uFace.value.z = Math.min(0.45, Math.max(ctx.o.glow, 0, G.psy * 0.3));
          if (G.dn > 0) ground(ctx, smooth(0.5, 1, G.dn));
          for (const e of G.fx) e.fx.set(ctx.t, G.hidden ? 0 : e.gain(G));
        },
        flash(c, v) { G.hidden = v > 1.5; },
        dispose() { for (const e of G.fx) e.fx.dispose(); },
      };
    },
    anim: {
      plan: 'serpent', fall: 'none', squash: 0, energy: 0, ...(def.anim || {}),
      idle: M.idle?.kit || {}, battle: { ...ZERO, ...M.battle?.kit }, windup: { ...ZERO, ...M.windup?.kit }, strike: { ...ZERO, ...M.strike?.kit },
      clips, fast, fidgets: M.fidgets || [],
      pose(ctx) {
        const G = ctx.G; ctx.vel = G.motion.step(ctx.o, ctx.dt);
        G.x = G.track.step(ctx);
        poseRig(ctx, G);
      },
    },
  };
  const mod = creature(kdef);
  let ctxRef = null;
  const att = kdef.attach; kdef.attach = (ctx) => { ctxRef = ctx; return att(ctx); };
  const make = mod.make;
  mod.make = (shiny) => {
    const c = make(shiny); if (!c) return c;
    const tr = ctxRef.track, play = c.play; ctxRef = null;
    c.play = (name, opts) => {
      const before = tr.cur;
      // `intro` poses immediately inside play(), so announce it first
      const ok = Object.prototype.hasOwnProperty.call(clips, name) && !(before && before === clips.faint && name === 'hit');
      if (ok) tr.start(name, opts);
      return play(name, opts);
    };
    return c;
  };
  const preload = mod.preload;
  mod.preload = () => preload().then(() => { if (!warm) { warm = true; make(false)?.dispose(); } });
  let warm = false;
  return mod;
}

const lines = new Map();
function outline(key, color) {
  if (lines.has(key)) return lines.get(key);
  const m = new THREE.MeshBasicMaterial({ color, side: THREE.BackSide });
  m.customProgramCacheKey = () => 'psyfam-outline';
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aAux;').replace('#include <project_vertex>', `vec4 mvPosition = modelViewMatrix * vec4(transformed, 1.);
float wpx = clamp(max(-mvPosition.z, .1)*.0022, .0012, .012);
int kd = int(aAux.z*12.75+.5);
wpx *= kd==${K.claw} ? .6 : kd==${K.web} ? .5 : kd==${K.gem} ? .5 : kd==${K.mouth} ? 0. : 1.;
mvPosition.xyz += normalize(normalMatrix * objectNormal)*wpx; mvPosition.z -= wpx*1.5;
gl_Position = projectionMatrix*mvPosition;`);
  };
  lines.set(key, m); return m;
}

// ---------------------------------------------------------------- Kadabra and Alakazam body parts

/** Fist closed around a spoon shaft. Returns the spoon frame. H: hand frame at the wrist, U along the shaft. */
export function fist(S, H, s, bone = 'palmL', face) {
  const o = { bone, k: 0.006 * s }, at = (a, b, c) => H.at(a * s, b * s, c * s), R = (r) => r.map((x) => x * s);
  const gx = -0.008, gz = 0.066; // shaft position
  S.limb(at(0, 0, -0.005), at(0.01, 0, 0.03), 0.022 * s, 0.026 * s, { ...o, k: 0.01 * s });
  S.ball(at(0.016, -0.004, 0.045), R([0.022, 0.036, 0.036]), { ...o, dir: H.F, up: H.U, k: 0.012 * s });
  for (const y of [-0.021, 0.015]) {
    S.tube([at(0.022, y, 0.05), at(gx + 0.03, y, gz + 0.012), at(gx + 0.008, y, gz + 0.03), at(gx - 0.02, y, gz + 0.022), at(gx - 0.028, y, gz - 0.004)],
      R([0.02, 0.02, 0.0195, 0.018, 0.014]), { ...o, k: 0.005 * s, inner: 0.003 });
  }
  // thumb wraps over the top from the inside
  S.tube([at(0.0, 0.02, 0.025), at(gx - 0.022, 0.036, gz - 0.025), at(gx - 0.03, 0.04, gz + 0.004), at(gx - 0.016, 0.04, gz + 0.026)],
    R([0.018, 0.016, 0.0145, 0.011]), { ...o, k: 0.008 * s, inner: 0.003 });
  return frame(at(gx, 0, gz), H.U, face || H.dir(-0.3, 0, 1));
}

/** Open three-fingered hand. Returns claw placements. */
export function openHand(S, H, s, bone = 'palmL', claws = []) {
  const at = (a, b, c) => H.at(a * s, b * s, c * s), o = { bone };
  S.ball(at(0, 0, 0.04), [0.042 * s, 0.022 * s, 0.044 * s], { ...o, dir: H.F, up: H.U, k: 0.014 * s });
  const fingers = [[-0.022, -0.5, 0.085], [0.004, 0.02, 0.1], [0.026, 0.5, 0.088]];
  for (const [x, sp, L] of fingers) {
    const a = at(x, 0, 0.06), d = H.dir(sp, 0.05, 1);
    const b = add(a, d, L * 0.5 * s), c = add(add(b, d, L * 0.42 * s), H.U, -0.016 * s);
    S.tube([a, b, c], [0.017 * s, 0.0155 * s, 0.012 * s], { ...o, k: 0.01 * s });
    claws.push({ at: add(c, dir(b, c), 0.004 * s), d: dir(b, c), down: mul(H.U, -1), len: 0.04 * s, r: 0.0115 * s, w: bone, hook: 0.3 });
  }
  return claws;
}

/** Three-toed foot: two splayed front toes and one heel toe. Ft: frame on the floor under the ankle. */
export function foot(S, Ft, s, bone, claws, o = {}) {
  const r = (o.r ?? 0.03) * s, L = o.len ?? 0.15, sp = o.spread ?? 0.55;
  S.ball(add(Ft.at(0, 0, 0.01 * s), [0, 0.035 * s, 0]), [0.05 * s * (o.w ?? 1), 0.042 * s, 0.06 * s], { bone, dir: Ft.F, k: 0.02 });
  const toe = (ang, len, rr) => {
    const d = Ft.dir(Math.sin(ang), 0, Math.cos(ang));
    const P = (k, y) => { const p = add(Ft.o, d, k * s); p[1] = y; return p; };
    const a = P(0.02, rr * (o.rise ?? 1.15)), b = P(len * 0.6, rr * 1.0), c = P(len, rr * 0.72);
    S.tube([a, b, c], [rr * 1.15, rr, rr * 0.72], { bone, k: (o.k ?? 0.02) * s });
    claws.push({ at: add(c, d, rr * 0.35), d: norm(add(d, [0, -0.15, 0])), down: [0, -1, 0], len: (o.claw ?? 0.045) * s, r: rr * 0.6, w: bone, hook: 0.3 });
  };
  toe(-sp, L, r); toe(sp, L, r); toe(Math.PI, L * (o.heel ?? 0.7), r * 0.9);
}

export function addClaws(G, list) { for (const c of list) claw(G, c.at, c.d, c.down, c.len, c.r, c.w, c); }

/** Armor cuff around the segment a->b. prof: [[r, t], ...] from the a end to the b end. */
export function cuff(G, a, b, prof, w, o = {}) {
  const A = V(a), B = V(b), T = B.clone().sub(A), L = T.length(); T.normalize();
  const up = V(o.up || (Math.abs(T.y) < 0.9 ? [0, 1, 0] : [0, 0, 1]));
  const Sx = new THREE.Vector3().crossVectors(up, T).normalize(), N = new THREE.Vector3().crossVectors(T, Sx);
  const c = new THREE.CatmullRomCurve3(prof.map(([r, t]) => new THREE.Vector3(r, t * L, 0)), false, 'centripetal');
  G.grid(o.nu || 14, o.nv || 10, (u, v) => {
    const q = c.getPoint(v), an = u * TAU, r = Math.max(0, q.x);
    const p = A.clone().addScaledVector(T, q.y).addScaledVector(Sx, Math.cos(an) * r).addScaledVector(N, Math.sin(an) * r);
    return { p, w, k: K.armor, d: [v], ao: 0.78 + 0.22 * Math.sin(Math.PI * v) };
  }, { wrap: true });
}

/**
 * Whisker chain. Defines bones along curve c and returns a description for whisker().
 * joints: parameters of each bone.
 */
export function whiskerRig(pts, joints, name = 'st') {
  const c = curve(pts), names = joints.map((_, i) => name + i);
  return { c, joints, names, bones(S) { S.both(() => joints.forEach((t, i) => S.bone(names[i] + 'L', i ? names[i - 1] + 'L' : 'head', arr(c.getPointAt(t))))); } };
}

/**
 * Flat blade along a whisker. W(t) half width, Th(t) half thickness.
 * tips: [[u, t], ...] extent of the end across the blade, for notched or pointed ends.
 */
export function whisker(G, R, o) {
  const { c, joints } = R, names = R.names.map((n) => n + 'L'), j0 = joints[0];
  const wt = (t) => (t < j0 + 0.06 ? [['head', 1 - smooth(j0 * 0.3, j0 + 0.06, t)], [names[0], smooth(j0 * 0.3, j0 + 0.06, t) + 1e-3]] : chainW(names, joints, t, 0.12));
  const up = V(o.up || [0, 0.3, 1]).normalize(), tips = o.tips || [[-1, 0.9], [0, 1], [1, 0.9]], from = o.from ?? 0.7;
  const tipAt = (u) => { for (let i = 0; i < tips.length - 1; i++) { const [a, ta] = tips[i], [b, tb] = tips[i + 1]; if (u <= b + 1e-9) return lerp(ta, tb, clamp((u - a) / (b - a), 0, 1)); } return tips[tips.length - 1][1]; };
  const us = []; const sub = o.sub || 2;
  for (let i = 0; i < tips.length - 1; i++) for (let k = 0; k < sub; k++) us.push(lerp(tips[i][0], tips[i + 1][0], k / sub));
  us.push(1);
  const ring = [...us.map((u) => [u, 1]), ...us.slice(1, -1).reverse().map((u) => [u, -1])];
  G.grid(ring.length, o.nv || 18, (uu, v, i) => {
    const [u, s] = ring[i], te = tipAt(u);
    const t = v < from ? v : from + ((v - from) / (1 - from)) * (te - from);
    const C = c.getPointAt(t), T = c.getTangentAt(t), Sd = new THREE.Vector3().crossVectors(up, T).normalize(), N = new THREE.Vector3().crossVectors(T, Sd);
    const w = o.W(t), lens = Math.sqrt(Math.max(0, 1 - u * u));
    const th = o.Th(t) * lens * (1 - smooth(o.close ?? 0.88, 1, v));
    const p = C.addScaledVector(Sd, u * w).addScaledVector(N, s * th - (o.cup || 0) * u * u * smooth(0.3, 0.9, t));
    return { p, w: wt(t), k: K.hair, d: [t, u * 0.5 + 0.5], ao: 0.8 + 0.2 * smooth(0, 0.2, t) };
  }, { wrap: true, flip: true });
}

/** Rounded shoulder pad on bone padL. */
export function pauldron(S, c, r, tilt, tris = 800) {
  const n = [-Math.sin(tilt), -Math.cos(tilt), 0];
  S.shell({ res: 0.004, tris, color: 'armor', group: 'armor' }, () => {
    S.ball(c, r, { rot: [0, 0, -tilt] });
    S.trim(() => S.plane(add(c, n, r[1] * 0.2), n), 0.012);
    S.carve(() => S.ball(add(c, n, r[1] * 0.62), [r[0] * 0.8, r[1] * 0.72, r[2] * 0.82], { rot: [0, 0, -tilt] }), 0.006);
  });
}

/** Uniformly rescale and shift everything sculpted inside fn (prims and bones) about `pivot`. Returns the point mapping. */
export function scaled(S, pivot, k, shift, fn) {
  const p0 = S.prims.length, b0 = S.bones.length;
  const M = (p) => [pivot[0] + (p[0] - pivot[0]) * k + shift[0], pivot[1] + (p[1] - pivot[1]) * k + shift[1], pivot[2] + (p[2] - pivot[2]) * k + shift[2]];
  fn();
  for (let i = p0; i < S.prims.length; i++) { const P = S.prims[i]; P.a = M(P.a); P.b = M(P.b); P.r = P.r.map((r) => r * k); P.k *= k; }
  for (let i = b0; i < S.bones.length; i++) S.bones[i].pos = M(S.bones[i].pos);
  return M;
}

// ---------------------------------------------------------------- moves shared by Kadabra and Alakazam

/**
 * o.arms for poser(); o.twin: a spoon in each hand (otherwise only the right).
 * o.tweak: per-pose overrides keyed by pose name. o.fidgets(C, P): extra idle fidgets.
 */
export function mageMoves(o) {
  const twin = !!o.twin;
  // An open left hand points its fingers where a spoon would go, palm out.
  const map = (p) => {
    if (twin || !p.aim) return p;
    const q = { ...p, aimR: p.aimR || p.aim, aimL: p.aimL || p.palm || [0.3, 0.8, 0.5] };
    delete q.aim; delete q.palm; return q;
  };
  const { C, stance, fast } = poser(1, o.arms, (p) => { const q = map(p); delete q.palm; return q; });
  const P = {
    wind: { hz: -0.06, hy: -0.04, twist: -0.55, lean: -0.1, hyaw: 0.45, sq: 0.05, toR: [0.6, 0.45, -0.35], aimR: [0.3, 0.7, -0.6], toL: [0.2, -0.1, 0.8], aimL: twin ? [0.1, 0.9, 0.4] : [0, 0.6, 0.8], angry: 1, psy: 0.4, ear: 0.5, tCurl: -0.6, tLift: 0.3, flare: 0.3 },
    strike: { hz: 0.13, hy: -0.04, twist: 0.5, lean: 0.15, hyaw: -0.45, hp: -0.3, sq: -0.05, toR: [0.3, 0.25, 0.92], aimR: [-0.1, 0.7, 0.9], toL: [0.6, -0.3, -0.4], aimL: twin ? [0.5, 0.8, -0.2] : [0.6, -0.3, -0.6], angry: 1, psy: 0.8, stepL: 0.1, stepR: -0.04, tCurl: 0.7, ear: 0.6, flare: 0.3 },
    gather: { hz: -0.04, lean: -0.15, hp: 0.15, lev: 0.5, to: [0.15, -0.25, 0.6], aim: [-0.5, 0.8, 0.3], palm: [-0.4, 0.6, 0.6], blink: 0.6, psy: 0.6, ear: 0.4, tLift: 0.4, flare: 0.4 },
    cast: { hz: 0.06, lean: 0.18, hp: -0.22, lev: 0.8, to: [0.5, -0.05, 0.82], aim: [0.35, 0.8, 0.7], palm: [0.15, 0.9, 0.4], angry: 1, psy: 1, shake: 0.4, ear: 0.8, tLift: 0.6, flare: 0.6, splay: 0.03 },
    focus: { lev: 0.7, hp: 0.2, lean: 0.05, to: [0.55, -0.25, 0.45], aim: [0.2, 1, 0.1], palm: [0.6, 0.1, 0.6], blink: 1, psy: 0.6, shake: 0.2, ear: 0.5, tLift: 0.5, flare: 0.6, splay: 0.05, lift: 0.04, knee: 0.6, drift: 0.6, twirl: 0.6 },
    burst: { lev: 1, lean: -0.18, hp: -0.2, to: [0.8, 0.35, 0.35], aim: [0.6, 0.8, 0.2], palm: [0.7, 0.7, 0.2], wide: 1, psy: 1, glow: 0.4, shake: 0.6, ear: 1, tLift: 0.7, flare: 0.8, splay: 0.05, drift: 0.8, twirl: 1 },
    hit: { z: -0.07, hz: -0.06, hy: -0.02, lean: -0.4, hp: -0.3, hr: 0.2, twist: 0.2, sq: 0.08, to: [0.75, 0.25, 0.3], aim: [0.7, 0.6, -0.3], hurt: 1, ear: -1, liftL: 0.05, stepL: 0.06, pitchL: -0.3, tLift: -0.3, flare: 0.4 },
    ko: { down: 1, hy: 0.06, lean: -0.1, hp: -0.3, hyaw: 0.45, hr: 0.1, to: [0.9, 0.15, -0.1], aim: [0.8, 0.6, 0], palm: [0.9, 0.3, 0], blink: 1, ear: -1, splay: 0.08, stepL: -0.03, stepR: -0.05, pitch: 0.3, knee: 0.8, flare: -0.3 },
    guard: { hy: -0.05, hz: -0.03, lean: 0.12, hp: -0.05, toR: [0.05, -0.3, 0.8], toL: [0.1, -0.4, 0.85], aim: [-0.7, 0.7, 0.25], palm: [-0.6, 0.8, 0.1], splay: 0.03, stepL: 0.05, stepR: -0.05, angry: 1, blink: 0.25, psy: 0.35, ear: -0.6, tCurl: 0.8 },
    cheer: { y: 0.12, sq: -0.06, lean: -0.15, hp: -0.2, to: [0.7, 0.65, 0.25], aim: [0.5, 1, 0.1], happy: 1, blush: 0.8, lift: 0.04, pitch: 0.4, wag: 1.5, tLift: 0.5, ear: 0.8, flare: 0.4 },
    land: { hy: -0.05, sq: 0.08, to: [0.7, 0.1, 0.4], aim: [0.5, 0.9, 0.2], happy: 1, blush: 0.8, wag: 1.5, ear: 0.2 },
    arrive: { lev: 1.2, hp: 0.3, lean: 0.1, to: [0.0, -0.3, 0.55], aim: [-0.6, 0.8, 0.2], palm: [-0.6, 0.5, 0.4], blink: 1, psy: 1, glow: 0.4, lift: 0.05, splay: -0.05, flare: -0.3 },
    pose: { lean: -0.12, hp: -0.12, hy: -0.02, toR: [0.55, 0.65, 0.45], aimR: [0.3, 1, 0.3], toL: [0.7, -0.1, 0.55], aimL: twin ? [0.7, 0.6, 0.4] : [0.3, 0.8, 0.5], angry: 0.8, psy: 0.9, ear: 0.8, tLift: 0.5, wag: 1, flare: 1, splay: 0.03 },
    beckon: { yaw: 0.3, lean: -0.18, hp: -0.18, hyaw: -0.25, hr: 0.18, toR: [0.3, 0.15, 0.85], aimR: [0.1, 0.8, 0.6], twirlR: 1, toL: [0.55, -0.6, 0.1], angry: 0.5, psy: 0.4, wag: 1, tCurl: 0.4, ear: 0.4 },
  };
  for (const k in o.tweak || {}) P[k] = { ...P[k], ...o.tweak[k] };
  const follow = { ...P.strike, hz: 0.1, twist: 0.6, hyaw: -0.55, toR: [0.1, 0.05, 0.95], aimR: [-0.5, 0.5, 0.8], psy: 0.4, sq: 0.02 };
  const clips = {
    intro: C(1.5, [[0, { ...P.arrive, spin: -2.5, sq: 0.12 }], [0.25, { ...P.arrive, spin: 0, lev: 0.9 }, 'out'], [0.4, { ...P.arrive, lev: 0.8, blink: 0, wide: 1, hp: 0 }],
      [0.55, { ...P.pose, shake: 0.4 }, 'back'], [0.82, { ...P.pose, psy: 0.6 }], [1, {}]]),
    attack: C(0.75, [[0, {}], [0.3, P.wind, 'out'], [0.45, P.strike, 'snap'], [0.68, follow, 'out'], [1, {}]]),
    shoot: C(1.0, [[0, {}], [0.28, P.gather, 'out'], [0.4, P.cast, 'snap'], [0.78, { ...P.cast, hz: 0.04, shake: 0.25, psy: 0.85 }], [1, {}]]),
    charge: C(1.3, [[0, {}], [0.22, P.focus, 'out'], [0.62, { ...P.focus, lev: 0.9, psy: 1, shake: 0.6, drift: 1, twirl: 1.2 }], [0.74, P.burst, 'snap'], [0.88, { ...P.burst, shake: 0.4 }], [1, {}]]),
    hit: C(0.6, [[0, { ...P.hit, sq: 0.12, lean: -0.25 }], [0.18, P.hit, 'out'], [0.55, { hz: -0.03, hy: -0.03, lean: 0.15, hp: 0.1, angry: 0.8, blink: 0.3 }], [1, {}]], { scaled: true }),
    faint: C(1.4, [[0, P.hit], [0.18, { ...P.hit, hurt: 1, roll: 0.06 }, 'out'], [0.36, { hy: -0.05, lean: 0.15, hp: 0.3, hr: -0.25, side: -0.15, to: [0.5, -0.75, 0.2], blink: 0.6, ear: -0.6, tLift: -0.3 }],
      [0.48, { hy: -0.07, lean: 0.25, hp: 0.35, hr: 0.15, side: 0.1, to: [0.45, -0.8, 0.25], blink: 1, ear: -0.8, down: 0.08 }], [0.74, { ...P.ko, sq: 0.06 }, 'in'], [0.84, { ...P.ko, y: 0.03, down: 0.95, lift: 0.04 }, 'out'], [1, P.ko, 'in']], { hold: true }),
    guard: C(0.9, [[0, {}], [0.2, { ...P.guard, psy: 0.9, sq: 0.05 }, 'back'], [0.75, P.guard], [1, {}]]),
    happy: C(1.5, [[0, {}], [0.12, P.land, 'out'], [0.3, { ...P.cheer, hr: 0.15 }, 'out'], [0.46, P.land, 'in'], [0.64, { ...P.cheer, hr: -0.15 }, 'out'], [0.8, P.land, 'in'], [1, {}]]),
    taunt: C(1.4, [[0, {}], [0.2, P.beckon, 'back'], [0.45, { ...P.beckon, hr: 0.1, hp: -0.25 }], [0.7, { ...P.beckon, psy: 0.7 }], [0.85, { ...P.beckon, twirlR: 0 }], [1, {}]]),
  };
  const look = { toR: [0.35, 0.05, 0.7], aimR: [-0.2, 1, 0.3], hyaw: -0.4, hp: 0.05, hr: -0.15, twist: -0.1 };
  const fidgets = [
    // inspects the spoon, then gives it a twirl
    C(3.0, [[0, {}], [0.18, look], [0.4, { ...look, hr: 0.1, aimR: [0.3, 1, 0.2] }], [0.5, { ...look, twirlR: 1.2, psy: 0.5, driftR: 0.5 }], [0.75, { ...look, twirlR: 1.2, psy: 0.5, driftR: 0.5, hp: -0.1 }], [0.85, look], [1, {}]]),
    // brief meditation
    C(3.6, [[0, {}], [0.25, { ...P.focus, shake: 0, psy: 0.35, twirl: 0.3, lev: 0.6 }], [0.75, { ...P.focus, shake: 0, psy: 0.45, twirl: 0.3, lev: 0.7 }], [1, {}]]),
    C(2.4, [[0, {}], [0.2, { hyaw: 0.6, hr: 0.12, twist: 0.15, ear: 0.6 }], [0.45, { hyaw: 0.6, hr: 0.12, twist: 0.15 }], [0.65, { hyaw: -0.5, hr: -0.1, twist: -0.1, ear: 0.5 }], [0.85, { hyaw: -0.5, hr: -0.1 }], [1, {}]]),
    ...(o.fidgets ? o.fidgets(C, P) : []),
  ];
  return {
    clips, fidgets, fast: { attack: fast(clips.attack, [0, 0.25, 0.6, 1], 0.55), shoot: fast(clips.shoot, [0, 0.15, 0.7, 1], 0.8) },
    battle: stance({ hy: -0.025, lean: 0.1, hp: -0.08, hand: [0.0, 0.04, 0.03], stepL: 0.05, stepR: -0.04, splay: 0.015, angry: 0.5, tLift: 0.2, wag: 0.3, ear: 0.3, flare: 0.2, ...o.battle }),
    windup: stance({ hz: -0.06, hy: -0.04, lean: -0.15, hp: 0.1, hand: [0.02, 0.06, -0.08], angry: 1, psy: 0.5, ear: 0.4, tLift: 0.4, flare: 0.4 }),
    strike: stance({ hz: 0.1, hy: -0.02, lean: 0.3, hp: -0.2, hand: [-0.08, 0.08, 0.12], angry: 1, psy: 0.8, ear: 0.6, flare: 0.8 }),
  };
}

/** Skin cleanup for the armored line: ear roots stay with the skull and each hand stays rigid. */
export function mageSkin(geo, S, o = {}) {
  const fade = [], after = [];
  for (const [s, sg] of [['L', 1], ['R', -1]]) {
    const e = S.bones[S.bi['ear' + s]].pos, w = S.bones[S.bi['palm' + s]].pos, el = S.bones[S.bi['farm' + s]].pos, d = dir(el, w);
    fade.push(['ear' + s, 'head', (x, y, z) => 1 - smooth(o.ear0 ?? 0.04, o.ear1 ?? 0.12, Math.hypot(x - e[0], y - e[1], z - e[2]) * (x * sg > e[0] * sg ? 1 : 0.5))]);
    const along = (x, y, z) => (x - w[0]) * d[0] + (y - w[1]) * d[1] + (z - w[2]) * d[2];
    fade.push(['palm' + s, 'farm' + s, (x, y, z) => 1 - smooth(-0.03, 0.0, along(x, y, z))]);
    fade.push(['uarm' + s, 'farm' + s, (x, y, z) => (Math.hypot(x - w[0], y - w[1], z - w[2]) < 0.08 ? 1 : 0)]);
    const rigid = (x, y, z) => (Math.hypot(x - w[0], y - w[1], z - w[2]) < 0.3 ? smooth(0.0, 0.03, along(x, y, z)) : 0);
    fade.push(['farm' + s, 'palm' + s, rigid]);
    after.push(['uarm' + s, 'palm' + s, rigid], ['farm' + s, 'palm' + s, rigid]);
    // claws ride the foot bone, so the toes must too
    const a = S.bones[S.bi['sole' + s]].pos;
    const r0 = o.ankle ?? 0.06;
    after.push(['calf' + s, 'sole' + s, (x, y, z) => Math.max(1 - smooth(0.03, a[1], y), smooth(r0, r0 + 0.07, Math.hypot(x - a[0], z - a[2])) * (1 - smooth(a[1] * 0.6, a[1] + 0.03, y)))]);
  }
  softenSkin(geo, S, { fade, after, iters: o.iters ?? 6 });
}
