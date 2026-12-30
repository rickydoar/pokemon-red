import * as THREE from 'three';
import { clamp, lerp, smooth, damp, rng } from '../../../core.js';
import { shader, QUALITY } from '../../shared.js';
import { creature } from '../kit/runtime.js';
import { clip, NEUTRAL } from '../kit/clips.js';

// Shared rigging, animation and psychic effects for Mewtwo and Mr. Mime.

export { clamp, lerp, smooth, damp };

// ---------- vector helpers on [x, y, z] ----------
export const V = (a) => new THREE.Vector3(a[0], a[1], a[2]);
export const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
export const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
export const len = (a) => Math.hypot(a[0], a[1], a[2]);
export const norm = (a) => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const flip = (a, s) => [a[0] * s, a[1], a[2]];

export const f = (v) => (+v).toFixed(5);
export const v2 = (a, b) => `vec2(${f(a)},${f(b)})`;
export const v3 = (a) => `vec3(${f(a[0])},${f(a[1])},${f(a[2])})`;

/** Hand frame: `at(along, across, out)` maps hand coordinates to model space. `out` points out of the palm. */
export function handFrame(wrist, dir, palm) {
  const F = norm(dir), N = norm(add(palm, F, -dot(palm, F))), X = cross(F, N);
  return { F, N, X, at: (a, b = 0, c = 0) => add(add(add(wrist, F, a), X, b), N, c) };
}

/** Smooth piecewise curve through [[t, value], ...]. */
export function ramp(keys) {
  return (t) => {
    const n = keys.length; if (t <= keys[0][0]) return keys[0][1]; if (t >= keys[n - 1][0]) return keys[n - 1][1];
    let i = 0; while (t > keys[i + 1][0]) i++;
    const [t0, a] = keys[i], [t1, b] = keys[i + 1], h = t1 - t0, u = (t - t0) / h;
    const sl = (k) => (k <= 0 || k >= n - 1 ? 0 : (keys[k + 1][1] - keys[k - 1][1]) / (keys[k + 1][0] - keys[k - 1][0]));
    const m0 = sl(i) * h, m1 = sl(i + 1) * h, u2 = u * u, u3 = u2 * u;
    return (2 * u3 - 3 * u2 + 1) * a + (u3 - 2 * u2 + u) * m0 + (-2 * u3 + 3 * u2) * b + (u3 - u2) * m1;
  };
}
export const path = (pts) => new THREE.CatmullRomCurve3(pts.map(V), false, 'centripetal');

/** Scale the primitives added since index `from` about `c`, then shift them by `off`. */
export function rescale(S, from, c, k, off = [0, 0, 0]) {
  const T = (p) => add(add(c, sub(p, c), k), off);
  for (const P of S.prims.slice(from)) { P.a = T(P.a); P.b = T(P.b); P.r = P.r.map((r) => r * k); P.k *= k; P.round *= k; }
  return T;
}

// ---------- swept surfaces ----------
/**
 * Smooth closed surfaces merged into the baked skin at load time, for parts that need
 * cleaner shading and skinning than the voxel mesh gives (long tails, curled toes, hair).
 */
export class Sweep {
  constructor(bi) { this.bi = bi; this.pos = []; this.nor = []; this.aux = []; this.p0 = []; this.p1 = []; this.si = []; this.sw = []; this.idx = []; }
  get n() { return this.pos.length / 3; }
  vert(p, n, a) {
    this.pos.push(p[0], p[1], p[2]); this.nor.push(n[0], n[1], n[2]);
    this.aux.push(Math.round(clamp(a.ao ?? 1, 0, 1) * 255), 0, 0, 0);
    for (let l = 0; l < 8; l++) (l < 4 ? this.p0 : this.p1).push(a.layer === l ? 0 : 255);
    const L = (typeof a.w === 'string' ? [[a.w, 1]] : a.w).filter((x) => x[1] > 0.004).sort((x, y) => y[1] - x[1]).slice(0, 4), tot = L.reduce((s, x) => s + x[1], 0);
    let acc = 0;
    for (let k = 0; k < 4; k++) {
      const b = L[k] ? this.bi[L[k][0]] : 0; if (b === undefined) throw new Error('unknown bone ' + L[k][0]);
      const w = L[k] ? Math.round((L[k][1] / tot) * 255) : 0; this.si.push(b); this.sw.push(w); acc += w;
    }
    this.sw[this.sw.length - 4] += 255 - acc;
    return this.n - 1;
  }
  /** Closed-in-u grid. fn(u, v) -> point; attr(u, v, p) -> { w, ao, layer }. */
  grid(nu, nv, fn, attr, o = {}) {
    const P = [], N = [], I = (i, j) => j * nu + ((i + nu) % nu);
    for (let j = 0; j <= nv; j++) for (let i = 0; i < nu; i++) { P.push(fn(i / nu, j / nv)); N.push([0, 0, 0]); }
    const acc = (a, b, c) => { const n = cross(sub(P[b], P[a]), sub(P[c], P[a])); for (const k of [a, b, c]) for (let m = 0; m < 3; m++) N[k][m] += n[m]; };
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = I(i, j), b = I(i + 1, j), c = I(i + 1, j + 1), d = I(i, j + 1); acc(a, b, c); acc(a, c, d); }
    for (const j of [0, nv]) {
      if (len(sub(P[I(0, j)], P[I(nu >> 1, j)])) > 1e-5) continue;
      const s = [0, 0, 0]; for (let i = 0; i < nu; i++) for (let m = 0; m < 3; m++) s[m] += N[I(i, j)][m];
      for (let i = 0; i < nu; i++) N[I(i, j)] = s;
    }
    for (const m of o.mirror ? [1, -1] : [1]) {
      const base = this.n, r = (s) => (m < 0 ? s.replace(/L$/, 'R') : s);
      for (let j = 0; j <= nv; j++) for (let i = 0; i < nu; i++) {
        const k = I(i, j), a = { ...attr(i / nu, j / nv, P[k]) };
        a.w = typeof a.w === 'string' ? r(a.w) : a.w.map(([s, w]) => [r(s), w]);
        this.vert(flip(P[k], m), flip(norm(N[k]), m), a);
      }
      for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
        const a = base + I(i, j), b = base + I(i + 1, j), c = base + I(i + 1, j + 1), d = base + I(i, j + 1);
        if (m > 0) this.idx.push(a, b, c, a, c, d); else this.idx.push(a, c, b, a, d, c);
      }
    }
    return this;
  }
  /**
   * Tube along a curve. R(t) -> radius or [side, up].
   * Ends are capped round over o.cap0 / o.cap1 (fraction of length).
   */
  tube(curve, R, attr, o = {}) {
    const nv = o.seg || 16, nu = o.nu || 12, fr = [];
    let up = V(o.up || [0, 1, 0]).normalize();
    for (let j = 0; j <= nv; j++) {
      const t = j / nv, T = curve.getTangentAt(clamp(t, 0.0005, 0.9995));
      const S = new THREE.Vector3().crossVectors(up, T); if (S.lengthSq() < 1e-6) S.set(1, 0, 0).cross(T);
      S.normalize(); up = new THREE.Vector3().crossVectors(T, S);
      fr.push([curve.getPointAt(t).toArray(), S.toArray(), up.toArray()]);
    }
    const cap = (t, c) => (!c || t >= c ? 1 : Math.sqrt(Math.max(0, 1 - (1 - t / c) ** 2)));
    return this.grid(nu, nv, (u, v) => {
      const [C, S, U] = fr[Math.round(v * nv)], a = u * Math.PI * 2; let r = R(v); if (typeof r === 'number') r = [r, r];
      const k = cap(v, o.cap0) * cap(1 - v, o.cap1 ?? 0.05);
      return add(add(C, S, Math.cos(a) * r[0] * k), U, Math.sin(a) * r[1] * k);
    }, attr, o);
  }
  /** Ellipsoid; o.dir turns its +Z axis. */
  ball(c, r, attr, o = {}) {
    if (typeof r === 'number') r = [r, r, r];
    const q = new THREE.Quaternion(); if (o.dir) q.setFromUnitVectors(new THREE.Vector3(0, 0, 1), V(o.dir).normalize());
    const a = typeof attr === 'function' ? attr : () => attr;
    return this.grid(o.nu || 16, o.seg || 10, (u, v) => {
      const th = u * Math.PI * 2, ph = v * Math.PI, s = v <= 0 || v >= 1 ? 0 : Math.sin(ph);
      return new THREE.Vector3(s * Math.cos(th) * r[0], -Math.cos(ph) * r[1], -s * Math.sin(th) * r[2]).applyQuaternion(q).add(V(c)).toArray();
    }, a, o);
  }
  install(g) {
    const n0 = g.attributes.position.count;
    const cat = (name, T, arr, size, nrm) => { const out = new T(n0 * size + arr.length); out.set(g.attributes[name].array); out.set(arr, n0 * size); g.setAttribute(name, new THREE.BufferAttribute(out, size, nrm)); };
    cat('position', Float32Array, this.pos, 3); cat('normal', Float32Array, this.nor, 3); cat('aAux', Uint8Array, this.aux, 4, true);
    cat('aP0', Uint8Array, this.p0, 4, true); cat('aP1', Uint8Array, this.p1, 4, true); cat('skinIndex', Uint8Array, this.si, 4); cat('skinWeight', Uint8Array, this.sw, 4, true);
    const i0 = g.index.array, I = new Uint16Array(i0.length + this.idx.length); I.set(i0);
    for (let i = 0; i < this.idx.length; i++) I[i0.length + i] = this.idx[i] + n0;
    g.setIndex(new THREE.BufferAttribute(I, 1)); g.computeBoundingBox(); g.computeBoundingSphere();
  }
}
/** Skin weights along a chain whose bones start at joints[i] (0..1). `root` takes over before the first joint. */
export function chainW(bones, joints, t, root, soft = 0.6) {
  const n = bones.length; let i = 0; while (i < n - 1 && t > joints[i + 1]) i++;
  const t0 = joints[i], t1 = i < n - 1 ? joints[i + 1] : 1, u = (t - t0) / (t1 - t0), h = soft / 2;
  if (u < h) { const prev = i ? bones[i - 1] : root; if (prev) { const w = 0.5 + (u / h) * 0.5; return [[bones[i], w], [prev, 1 - w]]; } }
  if (u > 1 - h && i < n - 1) { const w = ((u - (1 - h)) / h) * 0.5; return [[bones[i], 1 - w], [bones[i + 1], w]]; }
  return [[bones[i], 1]];
}

// ---------- GLSL ----------
/** Declares `e` (offset in the tangent plane, +x outward) and `ed` (depth) for the mirrored point q. */
export function project(at, n) {
  const N = norm(n), R = norm(cross([0, 1, 0], N)), U = cross(N, R);
  return `vec3 d3 = q - ${v3(at)}; vec2 e = vec2(dot(d3, ${v3(R)}), dot(d3, ${v3(U)})); float ed = dot(d3, ${v3(N)});`;
}
export const LIB = /* glsl */`
float mFill(float d){ float w = clamp(fwidth(d), 1e-5, .02)*.75; return 1.-smoothstep(-w, w, d); }
// Tapered stroke from a (radius ra) to b (radius rb).
float mStroke(vec2 p, vec2 a, vec2 b, float ra, float rb){ vec2 pa=p-a, ba=b-a; float h=clamp(dot(pa,ba)/max(dot(ba,ba),1e-9),0.,1.); return length(pa-ba*h)-mix(ra,rb,h); }
float mHappy(vec2 e, float r, float w){ vec2 h = vec2(abs(e.x), e.y + r*.55); vec2 n = vec2(.94, .34); return (n.x*h.y > n.y*h.x ? abs(length(h)-r) : length(h-n*r)) - w; }
float mHurt(vec2 e, float r, float w){ return min(cSeg(e, vec2(r*.75,r*.7), vec2(-r*.7,0.)), cSeg(e, vec2(r*.75,-r*.7), vec2(-r*.7,0.)))-w; }
vec3 mPal(int i, float y){ return mix(uPal2[i], uPal[i], smoothstep(uMat[i].z, uMat[i].w, y)); }
`;

// ---------- clips ----------
/**
 * Named aliases for spare kit channels. Returns helpers that author clips in those names.
 * `full` fills every channel so kit defaults for battle, windup and strike never leak in.
 */
export function channels(map) {
  const mp = (o) => { const r = {}; for (const k in o) r[map[k] || k] = o[k]; return r; };
  const C = (dur, keys, x) => clip(dur, keys.map(([t, o, e]) => [t, mp(o), e]), x);
  const full = (o) => ({ ...NEUTRAL, ...mp(o) });
  /** A strike clip and its twin without wind-up. `post` holds the keys after the wind-up pose. */
  const strike = (dur, fastDur, t0, pre, post) => ({
    slow: C(dur, [[0, {}], [t0, pre, 'out'], ...post, [1, {}]]),
    fast: C(fastDur, [[0, pre], ...post.map(([t, o, e], i) => [i === 0 ? 0.16 : 0.16 + ((t - post[0][0]) / (1 - post[0][0])) * 0.84, o, e]), [1, {}]]),
  });
  return { C, full, strike, ch: (o, k) => o[map[k]] };
}
/** Swap the left and right halves of a pose. */
export function mirror(o) {
  const r = {};
  for (const k in o) {
    if (/^(up|fw|fz|fy)[LR]$/.test(k)) r[k.slice(0, 2) + (k[2] === 'L' ? 'R' : 'L')] = o[k];
    else if (['twist', 'side', 'hyaw', 'hr', 'hx', 'x', 'roll', 'spin'].includes(k)) r[k] = -o[k];
    else r[k] = o[k];
  }
  return r;
}

// ---------- rig ----------
class Spring {
  constructor(k = 120, c = 10) { this.x = 0; this.v = 0; this.k = k; this.c = c; }
  step(t, dt) {
    const n = Math.ceil(dt / 0.012), h = dt / Math.max(n, 1);
    for (let i = 0; i < n; i++) { this.v += ((t - this.x) * this.k - this.v * this.c) * h; this.x += this.v * h; }
    this.x = clamp(this.x, -1, 1); return this.x;
  }
}
/** Follow-through driven by body motion. */
export class Lag {
  constructor(k = 90, c = 9) { this.s = [new Spring(k, c), new Spring(k, c), new Spring(k, c)]; this.prev = null; this.x = 0; this.y = 0; this.z = 0; }
  step(x, y, z, dt) {
    const p = [x, y, z]; if (!this.prev) this.prev = p;
    if (dt > 0) for (let i = 0; i < 3; i++) this.s[i].v -= clamp((p[i] - this.prev[i]) / dt, -3, 3) * dt * 10;
    this.prev = p;
    [this.x, this.y, this.z] = this.s.map((s) => s.step(0, dt));
    return this;
  }
}

const _pl = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _d = new THREE.Vector3(), _e = new THREE.Vector3(), _g = new THREE.Vector3();
const _X = new THREE.Vector3(), _Y = new THREE.Vector3(), _Z = new THREE.Vector3(), _m = new THREE.Matrix4();
const _q2 = new THREE.Quaternion(), _pq = new THREE.Quaternion(), _pp = new THREE.Vector3();

/** Orientation whose +Y follows `dir` and whose +Z leans toward `pole`. */
function frameQ(out, dir, pole) {
  _Y.copy(dir).normalize(); _X.crossVectors(_Y, pole); if (_X.lengthSq() < 1e-8) _X.set(1, 0, 0); _X.normalize(); _Z.crossVectors(_X, _Y);
  return out.setFromRotationMatrix(_m.makeBasis(_X, _Y, _Z));
}
/** Transform of `bone` in root space. */
function rootXf(bone, pos, q) {
  pos.set(0, 0, 0); q.identity();
  for (let b = bone; b && b.parent?.isBone; b = b.parent) { pos.applyQuaternion(b.quaternion).add(b.position); q.premultiply(b.quaternion); }
  return pos;
}
/** Carries bind-space points along with a bone. */
export class Carrier {
  constructor(bone) { this.b = bone; this.p = new THREE.Vector3(); this.q = new THREE.Quaternion(); }
  update() { rootXf(this.b, this.p, this.q); return this; }
  at(out, x, y, z) { return out.set(x, y, z).sub(this.b.userData.bind).applyQuaternion(this.q).add(this.p); }
}

/** Two-bone IK chain solved in root space. */
class Limb {
  constructor(up, lo, end, pole) {
    Object.assign(this, { up, lo, end });
    const h = up.userData.bind, k = lo.userData.bind, a = end.userData.bind;
    this.l1 = h.distanceTo(k); this.l2 = k.distanceTo(a); this.len = this.l1 + this.l2;
    const D = a.clone().sub(h).normalize(), bend = k.clone().sub(h); bend.addScaledVector(D, -bend.dot(D));
    this.bindPole = bend.length() > 0.004 ? bend.normalize() : V(pole).normalize();
    this.pole = pole ? V(pole).normalize() : this.bindPole.clone();
    this.i1 = frameQ(new THREE.Quaternion(), k.clone().sub(h), this.bindPole).invert();
    this.i2 = frameQ(new THREE.Quaternion(), a.clone().sub(k), this.bindPole).invert();
    this.q1 = new THREE.Quaternion(); this.q2 = new THREE.Quaternion(); this.base = new THREE.Vector3(); this.tip = new THREE.Vector3();
  }
  /** Reach for `target`; `endQ` orients the end bone in root space. */
  solve(target, endQ, pole = this.pole) {
    const { up, lo, end, l1, l2 } = this;
    rootXf(up.parent, _pp, _pq);
    const H = this.base.copy(up.position).applyQuaternion(_pq).add(_pp), D = _b.subVectors(target, H);
    let d = Math.max(D.length(), 1e-4); D.divideScalar(d);
    d = clamp(d, Math.max(Math.abs(l1 - l2) + 0.01, this.len * 0.25), this.len * 0.995);
    const al = (l1 * l1 - l2 * l2 + d * d) / (2 * d), hg = Math.sqrt(Math.max(0, l1 * l1 - al * al));
    const P = _c.copy(pole).addScaledVector(D, -pole.dot(D)).normalize();
    const K = _d.copy(H).addScaledVector(D, al).addScaledVector(P, hg), A = this.tip.copy(H).addScaledVector(D, d);
    frameQ(this.q1, _g.subVectors(K, H), pole).multiply(this.i1);
    up.quaternion.copy(_q2.copy(_pq).invert()).multiply(this.q1);
    frameQ(this.q2, _g.subVectors(A, K), pole).multiply(this.i2);
    lo.quaternion.copy(_q2.copy(this.q1).invert()).multiply(this.q2);
    if (endQ) end.quaternion.copy(_q2.copy(this.q2).invert()).multiply(endQ); else end.quaternion.identity();
    return this;
  }
}

/**
 * Arm driven by a library of poses. Each pose is authored on +X in bind space:
 * { at, pole, dir (fingers), palm (palm normal), aim }. `aim` keeps the pose facing forward whatever the torso does.
 */
export class Arm {
  constructor(B, s, names, hand, poses, carrier) {
    this.s = s; this.sg = s === 'L' ? 1 : -1; this.carrier = carrier;
    this.limb = new Limb(B[names[0] + s], B[names[1] + s], B[names[2] + s]);
    const inv = frameQ(new THREE.Quaternion(), V(flip(hand.F, this.sg)), V(flip(hand.N, this.sg))).invert();
    this.poses = {};
    for (const k in poses) {
      let P = poses[k]; if (P[s]) P = { ...P, ...P[s] };
      const m = (v) => V(flip(v, this.sg));
      this.poses[k] = { at: m(P.at), pole: m(P.pole || [0.6, -0.6, -0.5]).normalize(), q: frameQ(new THREE.Quaternion(), m(P.dir), m(P.palm)).multiply(inv), aim: P.aim || 0 };
    }
    this.at = new THREE.Vector3(); this.pole = new THREE.Vector3(); this.q = new THREE.Quaternion(); this.aim = 0;
    this.tgt = new THREE.Vector3(); this.wq = new THREE.Quaternion();
  }
  reset(name = 'rest') { const P = this.poses[name]; this.at.copy(P.at); this.pole.copy(P.pole); this.q.copy(P.q); this.aim = P.aim; return this; }
  to(name, w) {
    if (!(w > 0.001)) return this; w = Math.min(w, 1); const P = this.poses[name];
    this.at.lerp(P.at, w); this.pole.lerp(P.pole, w).normalize(); this.q.slerp(P.q, w); this.aim = lerp(this.aim, P.aim, w);
    return this;
  }
  solve() {
    const C = this.carrier, b = C.b.userData.bind;
    C.at(this.tgt, this.at.x, this.at.y, this.at.z); this.wq.copy(C.q).multiply(this.q); _pl.copy(this.pole).applyQuaternion(C.q);
    if (this.aim > 0.001) {
      _e.copy(this.at).sub(b).add(C.p); this.tgt.lerp(_e, this.aim); this.wq.slerp(this.q, this.aim); _pl.lerp(this.pole, this.aim).normalize();
    }
    this.limb.solve(this.tgt, this.wq, _pl);
  }
}

const _eu = new THREE.Euler(0, 0, 0, 'YXZ'), _v = new THREE.Vector3(), _ft = new THREE.Vector3(), _fq = new THREE.Quaternion(), _fr = new THREE.Quaternion(), _fp = new THREE.Vector3();
const euler = (out, x, y, z) => out.setFromEuler(_eu.set(x, y, z, 'YXZ'));

/** Leg with a planted foot that can also be carried freely by the hips. */
export class Leg {
  constructor(B, s, names, pole, hips) {
    this.s = s; this.sg = s === 'L' ? 1 : -1; this.hips = hips;
    this.limb = new Limb(B[names[0] + s], B[names[1] + s], B[names[2] + s], flip(pole, this.sg));
    this.rest = this.limb.end.userData.bind;
  }
  /** Offsets from the bind foot position; pitch > 0 points the toes down. `free` blends toward a hip-carried target. */
  place(x, y, z, pitch = 0, free = 0, fx = 0, fy = 0, fz = 0, fpitch = 0) {
    const { sg, rest, hips } = this;
    _ft.set(rest.x + x * sg, rest.y + Math.max(0, y), rest.z + z);
    euler(_fq, pitch, 0, 0); _fp.copy(this.limb.pole);
    if (free > 0.001) {
      hips.at(_v, rest.x + fx * sg, rest.y + fy, rest.z + fz); _ft.lerp(_v, free);
      euler(_fr, fpitch, 0, 0).premultiply(hips.q); _fq.slerp(_fr, free);
      _fp.lerp(_v.copy(this.limb.pole).applyQuaternion(hips.q), free).normalize();
    }
    this.limb.solve(_ft, _fq, _fp);
  }
}

/**
 * A chain of bones that can be re-aimed segment by segment. `tip` is the bind position past the last bone.
 * aim(dirs, w) blends each segment toward a root-space direction.
 */
export class Chain {
  constructor(bones, tip) {
    this.b = bones;
    this.d = bones.map((b, i) => (i < bones.length - 1 ? bones[i + 1].userData.rest.clone() : V(tip).sub(b.userData.bind)).normalize());
    this.p = new THREE.Vector3(); this.pq = new THREE.Quaternion(); this.cq = new THREE.Quaternion(); this.tq = new THREE.Quaternion(); this.v = new THREE.Vector3();
  }
  aim(dirs, w) {
    if (w <= 0.001) return;
    rootXf(this.b[0].parent, this.p, this.pq);
    this.b.forEach((b, i) => {
      this.cq.copy(this.pq).multiply(b.quaternion);
      this.v.copy(this.d[i]).applyQuaternion(this.cq);
      this.tq.setFromUnitVectors(this.v, dirs[i]).multiply(this.cq);
      this.cq.slerp(this.tq, Math.min(1, w));
      b.quaternion.copy(this.pq).invert().multiply(this.cq);
      this.pq.copy(this.cq);
    });
  }
}

/** Rotate the pivot about a model-space point, keeping its squash anchored at the ground. */
export function turnAbout(pivot, c, rx, ry, rz, ox = 0, oy = 0, oz = 0) {
  pivot.rotation.set(rx, ry, rz, 'YXZ');
  _v.set(c[0], c[1], c[2]).applyQuaternion(pivot.quaternion);
  pivot.position.set(c[0] - _v.x + ox, c[1] - _v.y + oy, c[2] - _v.z + oz);
}

// Extreme vertices per bone keep the posed mesh out of the floor.
const DIRS = [];
for (let i = 0; i < 48; i++) { const y = 1 - (2 * (i + 0.5)) / 48, r = Math.sqrt(1 - y * y), a = i * 2.39996; DIRS.push([r * Math.cos(a), y, r * Math.sin(a)]); }
DIRS.push([0, -1, 0], [0, 1, 0], [1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1]);
function probes(geo, nb) {
  const P = geo.attributes.position.array, SI = geo.attributes.skinIndex.array, SW = geo.attributes.skinWeight.array, n = DIRS.length;
  const best = new Float32Array(nb * n).fill(-1e9), who = new Int32Array(nb * n).fill(-1);
  for (let i = 0; i < P.length / 3; i++) {
    const b = SI[i * 4], x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2];
    for (let d = 0; d < n; d++) { const D = DIRS[d], s = x * D[0] + y * D[1] + z * D[2], k = b * n + d; if (s > best[k]) { best[k] = s; who[k] = i; } }
  }
  const out = [];
  for (const i of new Set(who)) if (i >= 0) out.push({ x: P[i * 3], y: P[i * 3 + 1], z: P[i * 3 + 2], b: [0, 1, 2, 3].map((k) => SI[i * 4 + k]), w: [0, 1, 2, 3].map((k) => SW[i * 4 + k] / 255) });
  return out;
}
/** Lift the body out of the floor; `settle` also lowers it onto the floor. */
export function ground(ctx, settle = 0) {
  const { pivot, bones, mesh } = ctx, g = mesh.geometry, pr = g.userData.probes || (g.userData.probes = probes(g, bones.length));
  const M = ctx.mats || (ctx.mats = bones.map(() => new THREE.Matrix4())), inv = mesh.skeleton.boneInverses;
  pivot.updateMatrix();
  for (let i = 0; i < bones.length; i++) { const b = bones[i]; b.updateMatrix(); b.matrixWorld.multiplyMatrices(i ? b.parent.matrixWorld : pivot.matrix, b.matrix); M[i].multiplyMatrices(b.matrixWorld, inv[i]); }
  let lo = 1e9;
  for (const p of pr) {
    let y = 0;
    for (let k = 0; k < 4; k++) { const w = p.w[k]; if (!w) continue; const e = M[p.b[k]].elements; y += w * (e[1] * p.x + e[5] * p.y + e[9] * p.z + e[13]); }
    if (y < lo) lo = y;
  }
  if (lo < 0) pivot.position.y -= lo; else if (settle > 0) pivot.position.y -= lo * Math.min(1, settle);
}

// ---------- psychic effects ----------
const fxGeos = new Map();
function fxGeo(kind) {
  if (fxGeos.has(kind)) return fxGeos.get(kind);
  const c = [], info = [], idx = []; let n = 0;
  const quad = (k, a = 0, b = 0, d = 0) => { for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { c.push(x, y); info.push(k, a, b, d); } idx.push(n, n + 1, n + 2, n, n + 2, n + 3); n += 4; };
  const R = rng(150), many = Math.max(6, Math.round(18 * QUALITY.k));
  if (kind === 'aura') { quad(0); for (let i = 0; i < 3; i++) quad(1, i / 3); for (let i = 0; i < many; i++) quad(2, R(), R(), R()); }
  else if (kind === 'orb') { quad(3); quad(4); quad(5, 0); quad(5, 0.5); for (let i = 0; i < 8; i++) quad(6, R(), R(), R()); }
  else quad(7);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(n * 3), 3));
  g.setAttribute('aC', new THREE.Float32BufferAttribute(c, 2));
  g.setAttribute('aI', new THREE.Float32BufferAttribute(info, 4));
  g.setIndex(idx); g.boundingBox = new THREE.Box3(new THREE.Vector3(-0.01, -0.01, -0.01), new THREE.Vector3(0.01, 0.01, 0.01));
  fxGeos.set(kind, g); return g;
}
/**
 * Psychic effect anchored at the mesh origin. kind: 'aura' (body glow, rising rings, motes), 'orb' (energy sphere),
 * 'wall' (a pane of force in the mesh's XY plane). Drive with set(time, strength).
 */
export function psychicFx(kind, size, color, color2 = color) {
  const u = { uA: { value: new THREE.Vector4(0, 0, size, 0) }, uC1: { value: new THREE.Color(color) }, uC2: { value: new THREE.Color(color2) } };
  const mat = shader({
    uniforms: u, transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
    vertexShader: /* glsl */`
attribute vec2 aC; attribute vec4 aI; uniform vec4 uA; varying vec2 vC; varying vec4 vI; varying float vK;
void main(){
  float k = aI.x, t = uA.x, A = uA.y, R = uA.z, S = length(modelMatrix[0].xyz); vC = aC; vI = aI; vK = A;
  if (k > 6.5) { gl_Position = projectionMatrix*modelViewMatrix*vec4(aC*R*mix(.6,1.,A), 0., 1.); return; }
  if (k > .5 && k < 1.5) { // ring rising around the body
    float ph = fract(t*.9+aI.y); vK = A*sin(ph*3.14159);
    float r = R*mix(1.05,.6,ph);
    gl_Position = projectionMatrix*modelViewMatrix*vec4(aC.x*r, (ph-.5)*R*2.2, aC.y*r, 1.); return;
  }
  vec3 o = vec3(0.); float sz = R, push = 0.;
  if (k < .5) { sz = R*1.7*(1.+.05*sin(t*13.)); push = -.6*R; }
  else if (k < 2.5) { float l = fract(t*(.7+aI.w*.6)+aI.y*7.), a = aI.z*6.283+t*1.5; o = vec3(cos(a), (l-.6)*2.6, sin(a))*R*vec3(.9,1.,.9); sz = R*.09*sin(l*3.14159); }
  else if (k < 3.5) { sz = R*2.3*A*(1.+.08*sin(t*17.)); }
  else if (k < 4.5) { sz = R*A*(1.+.06*sin(t*23.)); }
  else if (k < 5.5) { float ph = fract(t*2.2+aI.y); sz = R*mix(2.4,.8,ph)*A; vK = A*sin(ph*3.14159); }
  else { float l = fract(t*1.8+aI.y*5.), a = aI.z*6.283+t*4.; o = vec3(cos(a), sin(a), (aI.w-.5))*(1.-l)*R*2.2*A; sz = R*.22*sin(l*3.14159)*A; }
  vec4 mv = viewMatrix*modelMatrix*vec4(o, 1.);
  mv.xy += aC*sz*S; mv.z += push*S;
  gl_Position = projectionMatrix*mv;
}`,
    fragmentShader: /* glsl */`
uniform vec4 uA; uniform vec3 uC1, uC2; varying vec2 vC; varying vec4 vI; varying float vK;
void main(){
  if (vK < .01) discard;
  float k = vI.x, r = length(vC), t = uA.x; vec3 c = mix(uC1, uC2, .5+.5*sin(t*5.+vI.y*9.)); float a, occ = .3;
  if (k < .5) { float g = max(1.-r,0.); a = g*g*.55*vK; occ = .15; }
  else if (k < 1.5) { float d = abs(r-.85); a = ((1.-smoothstep(0.,.035,d)) + (1.-smoothstep(0.,.15,d))*.3)*vK*step(r,1.)*.8; c *= 1.5; }
  else if (k < 2.5 || (k > 5.5 && k < 6.5)) { a = smoothstep(1.,.1,r)*vK; c = mix(c, vec3(1.), .5)*1.6; occ = .2; }
  else if (k < 3.5) { float g = max(1.-r,0.); a = g*g*.9*min(vK*1.5,1.); occ = .2; }
  else if (k < 4.5) {
    float an = atan(vC.y, vC.x+1e-5), sw = .5+.5*sin(an*3.+r*9.-t*12.);
    a = (1.-smoothstep(.82,.9,r))*min(vK*2.,1.);
    c = mix(vec3(1.3), mix(uC1, uC2, sw)*1.5, smoothstep(.15,.75,r+sw*.15)); occ = .75;
  }
  else if (k < 5.5) { a = (1.-smoothstep(0.,.07,abs(r-.85)))*vK*.8; c *= 1.4; }
  else {
    // hexagonal lattice inside a rounded pane
    vec2 p = vC; vec2 b = abs(p)-vec2(.72); float edge = length(max(b,0.))+min(max(b.x,b.y),0.)-.22;
    vec2 h = p*4.; const vec2 s = vec2(1.,1.7320508);
    vec4 hc = floor(vec4(h, h-vec2(.5,1.))/s.xyxy)+.5; vec4 hh = vec4(h-hc.xy*s, h-(hc.zw+.5)*s);
    vec4 hx = dot(hh.xy,hh.xy) < dot(hh.zw,hh.zw) ? vec4(hh.xy,hc.xy) : vec4(hh.zw,hc.zw+.5);
    vec2 ap = abs(hx.xy); float hd = .5-max(dot(ap, s*.5), ap.x);
    float wave = .5+.5*sin(length(hx.zw*s)*.9-t*9.);
    float inside = 1.-smoothstep(-.01,.01,edge);
    float rim = 1.-smoothstep(0.,.05,abs(edge+.02)), lat = (1.-smoothstep(.02,.07,hd))*(.35+.65*wave);
    a = inside*(.08+.08*wave+lat*.4)+rim*.8; a *= vK; c = mix(uC1, vec3(1.2), rim*.4+lat*.2)*1.3; occ = .25;
  }
  gl_FragColor = vec4(c*a, a*occ);
}`,
  });
  const mesh = new THREE.Mesh(fxGeo(kind), mat); mesh.frustumCulled = false; mesh.raycast = () => {}; mesh.renderOrder = 6; mesh.visible = false;
  return { mesh, v: 0, set(t, target, dt, hidden) { this.v = dt > 0 ? damp(this.v, clamp(target, 0, 1), 14, dt) : this.v; u.uA.value.x = t; u.uA.value.y = this.v; mesh.visible = !hidden && this.v > 0.01; }, dispose() { mat.dispose(); } };
}

// ---------- assembly ----------
/** Iris colors for custom eyes: [mid, low, high]. */
export function setEyes(ctx, [a, b, c]) { ctx.u.uIris.value.set(a); ctx.u.uIris2.value.set(b); ctx.u.uIris3.value.set(c); }

/**
 * Wrap a kit definition. `rig(ctx)` returns { pose(ctx), post(ctx), fx: [] }.
 * `def.refine(geometry, boneIndex)` edits the shared baked geometry once.
 */
export function mon(def) {
  def.anim.pose = (ctx) => ctx.rig?.pose(ctx);
  def.attach = (ctx) => {
    const g = ctx.mesh.geometry;
    if (def.refine && !g.userData.refined) {
      g.userData.refined = true; const bi = {}; ctx.bones.forEach((b, i) => (bi[b.name] = i)); def.refine(g, bi);
    }
    for (const c of ctx.pivot.children) if (c.isSkinnedMesh) { c.boundingBox = g.boundingBox.clone(); c.boundingSphere = g.boundingSphere.clone(); c.boundingSphere.radius *= 1.6; }
    const st = (ctx.rig = def.rig(ctx));
    return {
      update() { st.post(ctx); },
      flash(c, v) { st.hidden = v > 1.5; },
      dispose() { for (const x of st.fx) x.dispose(); },
    };
  };
  const mod = creature(def), make = mod.make;
  // The kit measures depth from the baked bounds, which leave out swept parts.
  mod.make = (shiny) => { const c = make(shiny); if (c && def.zoff !== undefined) c.zoff = def.zoff * c.scale; return c; };
  return mod;
}
