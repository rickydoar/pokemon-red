// Shared helpers for Oddish, Paras and Abra: custom surfaces merged into the kit mesh,
// secondary motion, ground contact and small GLSL utilities.
import * as THREE from 'three';
import { creature, clip } from '../kit/index.js';
import { clamp, smooth, damp } from '../../../core.js';

export const V = (a) => (a.isVector3 ? a.clone() : new THREE.Vector3(a[0], a[1], a[2]));
export const arr = (v) => [v.x, v.y, v.z];
export const f = (v) => (+v).toFixed(5);
export const v2 = (x, y) => `vec2(${f(x)},${f(y)})`;
export const v3 = (a) => `vec3(${f(a[0] ?? a.x)},${f(a[1] ?? a.y)},${f(a[2] ?? a.z)})`;
export const curve = (pts) => new THREE.CatmullRomCurve3(pts.map(V), false, 'centripetal');
export const ch = (i) => `vP${i >> 2}.${'xyzw'[i & 3]}`;

/** Smooth (Catmull-Rom) lookup over evenly spaced keys. */
export function keys(k, t) {
  const n = k.length - 1, x = clamp(t, 0, 1) * n, i = Math.min(n - 1, Math.floor(x)), u = x - i;
  const a = k[Math.max(0, i - 1)], b = k[i], c = k[i + 1], d = k[Math.min(n, i + 2)];
  return b + 0.5 * u * (c - a + u * (2 * a - 5 * b + 4 * c - d + u * (3 * (b - c) + d - a)));
}

/** Tangent frame matching the kit's face projection. */
export function faceFrame(n) {
  const N = V(n).normalize(), R = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), N).normalize();
  return { N, R, U: new THREE.Vector3().crossVectors(N, R) };
}

// ---------- custom surfaces ----------
/**
 * Collects parametric surfaces that are merged into the baked skinned mesh, so they share
 * its material, outline and draw call. Paint channels carry either colors or free data.
 */
export class Surfaces {
  constructor(S) { this.S = S; this.pos = []; this.nor = []; this.aux = []; this.si = []; this.sw = []; this.p0 = []; this.p1 = []; this.idx = []; this.mir = 1; }
  get n() { return this.pos.length / 3; }
  both(fn) { this.mir = 1; fn(1); this.mir = -1; fn(-1); this.mir = 1; return this; }
  bone(n) { return this.S.idx(this.mir < 0 ? n.replace(/L$/, 'R') : n); }
  /**
   * Grid surface. fn(u, v) -> { p: Vector3, n?, w: [[bone, weight]...], d?: [..0..1 per channel], ao?, face? }.
   * The outward side is cross(du, dv) unless o.flip.
   */
  grid(nu, nv, fn, o = {}) {
    const base = this.n, G = [];
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) G.push(fn(i / nu, j / nv, i, j));
    const at = (i, j) => G[clamp(j, 0, nv) * (nu + 1) + (o.wrap ? ((i % nu) + nu) % nu : clamp(i, 0, nu))].p;
    const du = new THREE.Vector3(), dv = new THREE.Vector3();
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const g = G[j * (nu + 1) + i]; let n = g.n;
      if (!n) {
        du.subVectors(at(i + 1, j), at(i - 1, j)); dv.subVectors(at(i, j + 1), at(i, j - 1));
        if (du.lengthSq() < 1e-12) { const jj = j === 0 ? 1 : j - 1; du.subVectors(at(i + 1, jj), at(i - 1, jj)); }
        n = new THREE.Vector3().crossVectors(du, dv);
        if (n.lengthSq() < 1e-16) n.set(0, 1, 0);
        n.normalize(); if (o.flip) n.negate();
        if (o.wrap && (j === 0 || j === nv) && at(0, j).distanceToSquared(at(nu >> 1, j)) < 1e-8) {
          const jj = j === 0 ? 1 : nv - 1, c = new THREE.Vector3();
          for (let k = 0; k < nu; k++) c.add(at(k, jj));
          n.subVectors(g.p, c.multiplyScalar(1 / nu)).normalize();
        }
      }
      this.vert(g, n);
    }
    const flip = !!o.flip !== this.mir < 0;
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
      const a = base + j * (nu + 1) + i, b = a + 1, c = a + nu + 2, d = a + nu + 1;
      if (flip) this.idx.push(a, c, b, a, d, c); else this.idx.push(a, b, c, a, c, d);
    }
    return this;
  }
  vert(g, n) {
    const m = this.mir;
    this.pos.push(g.p.x * m, g.p.y, g.p.z); this.nor.push(n.x * m, n.y, n.z);
    this.aux.push(Math.round(clamp(g.ao ?? 1, 0, 1) * 255), g.face ? 255 : 0, Math.round(clamp(g.tag ?? 1, 0, 1) * 255), Math.round(clamp(g.tag2 ?? 0, 0, 1) * 255));
    const w = g.w.filter((x) => x[1] > 0.001).slice(0, 4), tot = w.reduce((s, x) => s + x[1], 0); let acc = 0;
    const si = [0, 0, 0, 0], sw = [0, 0, 0, 0];
    w.forEach(([b, x], k) => { si[k] = this.bone(b); sw[k] = Math.round((x / tot) * 255); acc += sw[k]; });
    sw[0] += 255 - acc; this.si.push(...si); this.sw.push(...sw);
    for (let k = 0; k < 8; k++) (k < 4 ? this.p0 : this.p1).push(Math.round(clamp(g.d?.[k] ?? 1, 0, 1) * 255));
  }
  /** Sweep a closed cross-section along a curve. sec(a, t) -> [x, y] in the (side, normal) frame. */
  sweep(c, nu, nv, up, sec, attr, o = {}) {
    const F = frames(c, nv, up, o.twist);
    return this.grid(nu, nv, (u, v, i, j) => {
      const { C, S, N, T } = F[j], a = u * Math.PI * 2, [x, y] = sec(a, v);
      const p = C.clone().addScaledVector(S, x).addScaledVector(N, y);
      return { p, ...attr(v, a, x, y, p, F[j]) };
    }, { wrap: true });
  }
  /** Surface of revolution. prof: [[r, y], ...] running bottom to top; placed by matrix M. */
  lathe(prof, nu, M, attr, o = {}) {
    const c = new THREE.CatmullRomCurve3(prof.map(([r, y]) => new THREE.Vector3(r, y, 0)), false, 'centripetal');
    const nv = o.nv || (prof.length - 1) * 3, nm = new THREE.Matrix3().getNormalMatrix(M);
    return this.grid(nu, nv, (u, v) => {
      const q = c.getPoint(v), a = u * Math.PI * 2, r = Math.max(0, q.x);
      const l = new THREE.Vector3(Math.cos(a) * r, q.y, -Math.sin(a) * r);
      const t = c.getTangent(clamp(v, 0.001, 0.999));
      const n = new THREE.Vector3(Math.cos(a) * t.y, -t.x, -Math.sin(a) * t.y).normalize().applyMatrix3(nm).normalize();
      const p = l.clone().applyMatrix4(M);
      return { p, n, ...attr(v, a, l, p) };
    }, { wrap: true });
  }
  /** Ellipsoid. attr(dir) where dir is the unit direction in local space. */
  ball(c, r, nu, nv, attr, q = new THREE.Quaternion()) {
    const C0 = V(c), R = typeof r === 'number' ? new THREE.Vector3(r, r, r) : V(r);
    return this.grid(nu, nv, (u, v) => {
      const a = u * Math.PI * 2, b = (v - 0.5) * Math.PI;
      const d = new THREE.Vector3(Math.cos(a) * Math.cos(b), Math.sin(b), -Math.sin(a) * Math.cos(b));
      const p = d.clone().multiply(R).applyQuaternion(q).add(C0), n = d.clone().divide(R).normalize().applyQuaternion(q);
      return { p, n, ...attr(d, p) };
    }, { wrap: true });
  }
}

/** Matrix placing local +Y along `up` at `at`. */
export function place(at, up, spin = 0, s = 1) {
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), V(up).normalize());
  q.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), spin));
  return new THREE.Matrix4().compose(V(at), q, new THREE.Vector3(s, s, s));
}
/** Quaternion turning local +Z toward dir. */
export const facing = (dir) => new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(V(dir), new THREE.Vector3(), new THREE.Vector3(0, 1, 0)));

/** Parallel-transported frames along a curve. */
export function frames(c, nv, up, twist) {
  const F = []; let prev = V(up).normalize();
  for (let j = 0; j <= nv; j++) {
    const t = j / nv, C = c.getPointAt(t), T = c.getTangentAt(t);
    const S = new THREE.Vector3().crossVectors(prev, T).normalize(), N = new THREE.Vector3().crossVectors(T, S);
    prev = N.clone();
    if (twist) { const a = typeof twist === 'function' ? twist(t) : twist * t; S.applyAxisAngle(T, a); N.applyAxisAngle(T, a); }
    F.push({ C, T, S, N });
  }
  return F;
}

/** Smooth weights along a chain whose joints sit at the given parameters. */
export function chainW(names, joints, t, soft = 0.12) {
  for (let i = names.length - 1; i > 0; i--) {
    const j = joints[i];
    if (t >= j + soft) return [[names[i], 1]];
    if (t > j - soft) { const k = smooth(j - soft, j + soft, t); return [[names[i], k], [names[i - 1], 1 - k]]; }
  }
  return [[names[0], 1]];
}

function merge(geo, X) {
  if (geo.userData.merged || !X.n) return;
  const n0 = geo.attributes.position.count;
  const cat = (name, add, size, norm) => {
    const a = geo.attributes[name].array, b = new a.constructor(a.length + add.length); b.set(a); b.set(add, a.length);
    geo.setAttribute(name, new THREE.BufferAttribute(b, size, norm));
  };
  cat('position', X.pos, 3); cat('normal', X.nor, 3); cat('aAux', X.aux, 4, true); cat('aP0', X.p0, 4, true); cat('aP1', X.p1, 4, true);
  cat('skinIndex', X.si, 4); cat('skinWeight', X.sw, 4, true);
  const i0 = geo.index.array, idx = new Uint16Array(i0.length + X.idx.length); idx.set(i0);
  for (let i = 0; i < X.idx.length; i++) idx[i0.length + i] = X.idx[i] + n0;
  geo.setIndex(new THREE.BufferAttribute(idx, 1));
  geo.computeBoundingBox(); geo.computeBoundingSphere(); geo.userData.merged = true;
}

// ---------- motion ----------
export class Spring {
  constructor(k = 120, c = 10, lim = 0.6) { this.x = 0; this.v = 0; this.k = k; this.c = c; this.lim = lim; }
  step(target, dt) {
    const n = Math.ceil(dt / 0.012), h = dt / Math.max(n, 1);
    for (let i = 0; i < n; i++) { this.v += ((target - this.x) * this.k - this.v * this.c) * h; this.x += this.v * h; }
    if (Math.abs(this.x) > this.lim) { this.x = clamp(this.x, -this.lim, this.lim); this.v *= 0.5; }
    return this.x;
  }
}

/** Tracks body velocity so secondary parts lag behind. */
export class Motion {
  constructor() { this.prev = new THREE.Vector3(); this.vel = new THREE.Vector3(); this.cur = new THREE.Vector3(); this.first = true; }
  step(o, dt) {
    this.cur.set(o.x + o.hx + (o.side + o.roll + o.hr * 0.5) * -0.2 + (o.twist + o.hyaw * 0.5) * 0.12, o.y + o.hy - o.sq * 0.4, o.z + o.hz + (o.lean + o.tilt + o.hp * 0.5) * 0.2);
    if (dt > 0) {
      if (this.first) { this.prev.copy(this.cur); this.first = false; }
      this.vel.subVectors(this.cur, this.prev).divideScalar(dt).clampLength(0, 3); this.prev.copy(this.cur);
    }
    return this.vel;
  }
}

const _q = new THREE.Quaternion(), _e = new THREE.Euler();
/** Rotate a bone about an axis given in its parent's space, on top of its current rotation. */
export function turn(b, axis, a) { if (a) b.quaternion.premultiply(_q.setFromAxisAngle(axis, a)); }
export function rot(b, x, y, z) { b.quaternion.setFromEuler(_e.set(x, y, z, 'YXZ')); }

const _H = new THREE.Vector3(), _D = new THREE.Vector3(), _P = new THREE.Vector3(), _K = new THREE.Vector3(), _A = new THREE.Vector3(), _t = new THREE.Vector3();
const _pq = new THREE.Quaternion(), _q1 = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _qi = new THREE.Quaternion(), _m4 = new THREE.Matrix4();
const _x = new THREE.Vector3(), _y = new THREE.Vector3(), _z = new THREE.Vector3();
function frameQ(out, dir, pole) { _y.copy(dir).normalize(); _x.crossVectors(_y, pole); if (_x.lengthSq() < 1e-8) _x.set(1, 0, 0); _x.normalize(); _z.crossVectors(_x, _y); return out.setFromRotationMatrix(_m4.makeBasis(_x, _y, _z)); }
/** Transform of a bone in root space. */
export function rootXf(b, pos, q) { pos.set(0, 0, 0); q.identity(); for (; b.parent && b.parent.isBone; b = b.parent) { pos.applyQuaternion(b.quaternion).add(b.position); q.premultiply(b.quaternion); } return pos; }

/** Two-bone IK in root space. */
export class Limb {
  constructor(up, lo, end, pole) {
    Object.assign(this, { up, lo, end });
    const h = up.userData.bind, k = lo.userData.bind, a = end.userData.bind;
    this.pole = pole ? V(pole).normalize() : k.clone().sub(h.clone().lerp(a, 0.5)).normalize();
    this.l1 = h.distanceTo(k); this.l2 = k.distanceTo(a); this.rest = a.clone();
    this.i1 = frameQ(new THREE.Quaternion(), _t.subVectors(k, h), this.pole).invert();
    this.i2 = frameQ(new THREE.Quaternion(), _t.subVectors(a, k), this.pole).invert();
  }
  solve(target, endQ) {
    const { up, lo, end, l1, l2, pole } = this;
    rootXf(up, _H, _pq);
    let d = _D.subVectors(target, _H).length(); if (d < 1e-5) return;
    _D.divideScalar(d); d = clamp(d, Math.abs(l1 - l2) + 0.01, (l1 + l2) * 0.999);
    const al = (l1 * l1 - l2 * l2 + d * d) / (2 * d), hg = Math.sqrt(Math.max(0, l1 * l1 - al * al));
    _P.copy(pole).addScaledVector(_D, -pole.dot(_D)).normalize();
    _K.copy(_H).addScaledVector(_D, al).addScaledVector(_P, hg); _A.copy(_H).addScaledVector(_D, d);
    frameQ(_q1, _t.subVectors(_K, _H), pole).multiply(this.i1); up.quaternion.copy(_qi.copy(_pq).invert()).multiply(_q1);
    frameQ(_q2, _t.subVectors(_A, _K), pole).multiply(this.i2); lo.quaternion.copy(_qi.copy(_q1).invert()).multiply(_q2);
    end.quaternion.copy(_q2).invert(); if (endQ) end.quaternion.multiply(endQ);
  }
}

// Extreme points of each bone, used to keep the posed body above the floor.
const DIRS = [];
for (let x = -1; x <= 1; x++) for (let y = -1; y <= 1; y++) for (let z = -1; z <= 1; z++) if (x || y || z) DIRS.push(new THREE.Vector3(x, y, z).normalize());
function hull(geo, nb) {
  if (geo.userData.hull) return geo.userData.hull;
  const P = geo.attributes.position.array, SI = geo.attributes.skinIndex.array, SW = geo.attributes.skinWeight.array;
  const best = new Float32Array(nb * DIRS.length).fill(-1e9), pick = new Int32Array(nb * DIRS.length).fill(-1);
  for (let i = 0; i < P.length / 3; i++) {
    if (SW[i * 4] < 150) continue; const b = SI[i * 4];
    for (let d = 0; d < DIRS.length; d++) { const D = DIRS[d], s = P[i * 3] * D.x + P[i * 3 + 1] * D.y + P[i * 3 + 2] * D.z, k = b * DIRS.length + d; if (s > best[k]) { best[k] = s; pick[k] = i; } }
  }
  const out = [];
  for (let b = 0; b < nb; b++) { const set = new Set(); for (let d = 0; d < DIRS.length; d++) { const i = pick[b * DIRS.length + d]; if (i >= 0) set.add(i); } for (const i of set) out.push([b, new THREE.Vector3(P[i * 3], P[i * 3 + 1], P[i * 3 + 2])]); }
  return (geo.userData.hull = out);
}
const _mats = [];
/** Lowest point of the posed body in the creature's own space. */
export function lowest(ctx) {
  const { bones, pivot } = ctx, H = hull(ctx.mesh.geometry, bones.length);
  pivot.updateMatrix();
  bones.forEach((b, i) => { b.updateMatrix(); const m = (_mats[i] ||= new THREE.Matrix4()); m.multiplyMatrices(i ? b.parent.userData.m : pivot.matrix, b.matrix); b.userData.m = m; });
  let lo = 1e9;
  for (const [b, p] of H) { const e = _mats[b].elements, o = bones[b].userData.bind, x = p.x - o.x, y = p.y - o.y, z = p.z - o.z; const w = e[1] * x + e[5] * y + e[9] * z + e[13]; if (w < lo) lo = w; }
  return lo;
}
/** Lift the body out of the floor; `settle` also pulls it down onto the floor. */
export function ground(ctx, settle = 0, slack = 0.004) {
  const lo = lowest(ctx);
  if (lo < -slack) ctx.pivot.position.y -= lo + slack * (1 - settle);
  else if (settle > 0) ctx.pivot.position.y -= lo * settle;
}

/** Rotate the pivot about a point instead of the origin. */
export function pivotAbout(ctx, c) {
  const p = ctx.pivot; _t.copy(c).multiply(p.scale).applyEuler(p.rotation);
  p.position.add(c).sub(_t);
}

/** Standard and fast versions of an action. */
export function action(dur, fastDur, wind, strike, hold, t = [0.3, 0.46, 0.7]) {
  return {
    slow: clip(dur, [[0, {}], [t[0], wind, 'out'], [t[1], strike, 'snap'], [t[2], hold || strike], [1, {}]]),
    fast: clip(fastDur, [[0, wind], [0.2, strike, 'snap'], [0.65, hold || strike], [1, {}]]),
  };
}
export const ZERO = { hx: 0, hy: 0, hz: 0, lean: 0, twist: 0, side: 0, hp: 0, hyaw: 0, hr: 0, sq: 0, up: 0, fw: 0, bend: 0, fz: 0, angry: 0, mouth: 0, flap: 0, tLift: 0, wag: 0, ear: 0, aux: 0 };
export const stance = (o) => ({ ...ZERO, ...o });

/**
 * creature() plus optional custom surfaces and a per-instance rig.
 * def.surfaces(X, S) adds geometry (vAux.z marks it); def.refine(geo, S) may adjust the baked mesh; def.rig(ctx) -> { pose(ctx), post(ctx), flash, dispose }.
 */
export function mon(def) {
  let X = null;
  const user = def.attach;
  def.attach = (ctx) => {
    if (def.surfaces) {
      const geo = ctx.mesh.geometry;
      if (!geo.userData.merged) { def.refine?.(geo, m.sculpt()); X = new Surfaces(m.sculpt()); def.surfaces(X, m.sculpt()); merge(geo, X); X = null; }
      ctx.mesh.boundingBox.copy(geo.boundingBox); ctx.mesh.boundingSphere.copy(geo.boundingSphere); ctx.mesh.boundingSphere.radius *= 1.6;
    }
    ctx.rig = def.rig ? def.rig(ctx) : {};
    ctx.motion = new Motion();
    const ex = user ? user(ctx) : null;
    return {
      update(dt, c) { ctx.rig.post?.(c); ex?.update?.(dt, c); },
      flash(col, v) { ctx.rig.flash?.(col, v); ex?.flash?.(col, v); },
      dispose() { ctx.rig.dispose?.(); ex?.dispose?.(); },
    };
  };
  def.anim = { ...def.anim, pose: (ctx) => { ctx.vel = ctx.motion.step(ctx.o, ctx.dt); ctx.rig.pose?.(ctx); } };
  const m = creature(def);
  return m;
}

export { clip, clamp, smooth, damp };
