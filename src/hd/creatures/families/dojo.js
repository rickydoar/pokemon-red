import * as THREE from 'three';
import { NEUTRAL } from '../kit/clips.js';
import { add, sub, mul, mix, dot, len, norm, cross, clamp, lerp, smooth, f, field, eyes, mouth, mirror, clipSet, clip, rot, Spring, pivotAbout, stepCycle, bez, spline, make } from './sandshrew.js';

// Shared helpers for Hitmonlee, Hitmonchan and Jynx: swept and lathed mesh parts,
// stretchable two-bone IK, pose-blended arms and named animation channels.
// Built on the mesh, face and floor-contact helpers of the sandshrew family.

export { add, sub, mix, len, norm, clamp, lerp, smooth, f, field, eyes, mouth, mirror, rot, pivotAbout, stepCycle, bez, spline };
export const TAU = Math.PI * 2;
export const c01 = (v) => clamp(v, 0, 1);
export const dirTo = (a, b) => norm(sub(b, a));
export const gauss = (x, w) => Math.exp(-(x / w) * (x / w));

/** Smooth lookup over evenly spaced keys. */
export function keys(k, t) {
  const n = k.length - 1, x = c01(t) * n, i = Math.min(n - 1, Math.floor(x)), u = x - i;
  const a = k[Math.max(0, i - 1)], b = k[i], c = k[i + 1], d = k[Math.min(n, i + 2)];
  return b + 0.5 * u * (c - a + u * (2 * a - 5 * b + 4 * c - d + u * (3 * (b - c) + d - a)));
}

/** Local frame: returns (x, y, z) -> point, with local +Z along `fwd` and +Y near `up`. */
export function frame(o, fwd, up = [0, 1, 0], s = 1) {
  const Z = norm(fwd), X = norm(cross(up, Z)), Y = cross(Z, X);
  const P = (x, y, z) => [o[0] + (X[0] * x + Y[0] * y + Z[0] * z) * s, o[1] + (X[1] * x + Y[1] * y + Z[1] * z) * s, o[2] + (X[2] * x + Y[2] * y + Z[2] * z) * s];
  P.X = X; P.Y = Y; P.Z = Z;
  return P;
}

// ---------------------------------------------------------------- mesh parts

/** Weights along a chain whose joints sit at the given parameters. */
export function chainW(names, joints, t, soft = 0.1) {
  for (let i = names.length - 1; i > 0; i--) {
    const j = joints[i];
    if (t >= j + soft) return names[i];
    if (t > j - soft) { const k = smooth(j - soft, j + soft, t); return [[names[i], k], [names[i - 1], 1 - k]]; }
  }
  return names[0];
}

/**
 * Tube along path(t). r(t, a) -> radius or [rx, ry]. Both ends close when their radius is 0.
 * o: { up, nu, nv, ts (explicit row parameters), w, ext(u, t, a), ao(t, a), part, n, nb (blend toward normal n) }
 */
export function tube(P, path, r, o = {}) {
  const nu = o.nu || 12, ts = o.ts || Array.from({ length: (o.nv || 10) + 1 }, (_, j) => j / (o.nv || 10)), nv = ts.length - 1, fr = [];
  let up = norm(o.up || [0, 1, 0]);
  for (const t of ts) {
    const C = path(t), T = norm(sub(path(Math.min(1, t + 0.01)), path(Math.max(0, t - 0.01))));
    let X = cross(up, T); if (len(X) < 1e-4) X = cross([1, 0, 0], T); if (len(X) < 1e-4) X = cross([0, 0, 1], T);
    X = norm(X); const Y = cross(T, X); up = Y; fr.push({ C, X, Y, T });
  }
  return P.grid(nu, nv, (u, v, i, j) => {
    const t = ts[j], F = fr[j], a = u * TAU, c = Math.cos(a), s = Math.sin(a);
    let R = r(t, a); if (typeof R === 'number') R = [R, R];
    const p = add(add(F.C, F.X, c * R[0]), F.Y, s * R[1]);
    const g = { p, w: typeof o.w === 'function' ? o.w(t, a, p) : o.w, ext: o.ext ? [...o.ext(u, t, a), o.part ?? 1] : [u, t, 0, o.part ?? 1], ao: o.ao ? o.ao(t, a) : 1 };
    if (o.n) { g.nb = typeof o.nb === 'function' ? o.nb(t) : o.nb ?? 0.5; if (g.nb > 0) g.n = typeof o.n === 'function' ? o.n(t, p) : o.n; }
    return g;
  }, { wrap: true });
}

/** Ellipsoid. */
export function blob(P, c, R, o = {}) {
  return P.grid(o.nu || 14, o.nv || 10, (u, v) => {
    const a = u * TAU, b = (v - 0.5) * Math.PI, cb = v === 0 || v === 1 ? 0 : Math.cos(b);
    const d = [Math.cos(a) * cb, Math.sin(b), -Math.sin(a) * cb];
    return {
      p: [c[0] + d[0] * R[0], c[1] + d[1] * R[1], c[2] + d[2] * R[2]], n: norm([d[0] / R[0], d[1] / R[1], d[2] / R[2]]),
      w: o.w, ext: o.ext ? [...o.ext(d, u, v), o.part ?? 1] : [u, v, 0, o.part ?? 1], ao: o.ao ? o.ao(d) : 1,
    };
  }, { wrap: true });
}

/**
 * Surface of revolution about +Y. prof: [[r, y], ...] from bottom to top.
 * o.mod(a, t, r, y) -> [r, y] reshapes it; angle 0 faces +Z and grows toward +X.
 */
export function lathe(P, prof, o = {}) {
  const sp = spline(prof.map(([r, y]) => [r, y, 0])), zs = o.zs || 1;
  return P.grid(o.nu || 24, o.nv || 12, (u, t) => {
    const a = u * TAU; let [r, y] = sp(t); r = Math.max(0, r);
    if (o.mod) [r, y] = o.mod(a, t, r, y);
    const p = [Math.sin(a) * r, y, Math.cos(a) * r * zs];
    return { p, w: typeof o.w === 'function' ? o.w(t, a, p) : o.w, ext: o.ext ? [...o.ext(u, t, a, p), o.part ?? 1] : [u, t, 0, o.part ?? 1], ao: o.ao ? o.ao(t, a, p) : 1 };
  }, { wrap: true });
}

/**
 * A patch with thickness. fn(u, v) -> point on the outer face, whose normal is cross(du, dv).
 * th(u, v) -> thickness. The inner face and the rim share the outer face's weights.
 */
export function slab(P, nu, nv, fn, th, o = {}) {
  const e = 0.01, G = [];
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
    const u = i / nu, v = j / nv, p = fn(u, v);
    const du = sub(fn(Math.min(1, u + e), v), fn(Math.max(0, u - e), v)), dv = sub(fn(u, Math.min(1, v + e)), fn(u, Math.max(0, v - e)));
    let n = norm(cross(du, dv)); if (o.flip) n = mul(n, -1);
    const w = typeof o.w === 'function' ? o.w(u, v, p) : o.w, ext = [...(o.ext ? o.ext(u, v) : [u, v, 0]), o.part ?? 1];
    G.push({ p, n, w, ext, ao: o.ao ? o.ao(u, v) : 1, q: add(p, n, -(typeof th === 'function' ? th(u, v) : th)) });
  }
  const at = (i, j) => G[j * (nu + 1) + i];
  P.grid(nu, nv, (u, v, i, j) => at(i, j), { flip: o.flip });
  P.grid(nu, nv, (u, v, i, j) => { const g = at(i, j); return { p: g.q, n: mul(g.n, -1), w: g.w, ext: g.ext, ao: g.ao * (o.inner ?? 0.7) }; }, { flip: !o.flip });
  const rim = [];
  for (let i = 0; i < nu; i++) rim.push(at(i, 0));
  for (let j = 0; j < nv; j++) rim.push(at(nu, j));
  for (let i = nu; i > 0; i--) rim.push(at(i, nv));
  for (let j = nv; j > 0; j--) rim.push(at(0, j));
  for (let k = 0; k < rim.length; k++) {
    const A = rim[k], B = rim[(k + 1) % rim.length];
    let n = norm(cross(sub(B.p, A.p), A.n)); if (o.flip) n = mul(n, -1);
    const a = P.v(A.p, n, A.w, A.ext, A.ao), b = P.v(B.p, n, B.w, B.ext, B.ao), c = P.v(B.q, n, B.w, B.ext, B.ao), d = P.v(A.q, n, A.w, A.ext, A.ao);
    if (o.flip) { P.tri(a, b, c); P.tri(a, c, d); } else { P.tri(a, c, b); P.tri(a, d, c); }
  }
}

/** A run of rounded coil segments from a to b, like the springs on Hitmonlee's limbs. */
export function coil(P, a, b, n, r0, r1, o = {}) {
  const rows = [0, 0.12, 0.32, 0.68, 0.88], ts = [];
  for (let i = 0; i < n; i++) for (const s of rows) ts.push((i + s) / n);
  ts.push(1);
  const seg = (t) => { const x = t * n; return t >= 1 ? 1 : x - Math.floor(x); };
  const bulge = (t) => { const s = seg(t); return Math.pow(Math.sin(Math.PI * s), 0.45); };
  return tube(P, (t) => mix(a, b, t), (t) => lerp(r0, r1, t) * (0.84 + 0.2 * bulge(t)), {
    nu: o.nu || 12, ts, up: o.up || [0, 0, 1], w: o.w, part: o.part, ext: (u, t) => [u, t * n, 0], ao: (t) => 0.7 + 0.3 * bulge(t),
  });
}

// ---------------------------------------------------------------- rigging

const _X = new THREE.Vector3(), _Y = new THREE.Vector3(), _Z = new THREE.Vector3(), _m = new THREE.Matrix4();
const H = new THREE.Vector3(), D = new THREE.Vector3(), Pp = new THREE.Vector3(), K = new THREE.Vector3(), A = new THREE.Vector3(), T = new THREE.Vector3(), PO = new THREE.Vector3();
const pq = new THREE.Quaternion(), q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), qi = new THREE.Quaternion(), qe = new THREE.Quaternion();
function frameQ(out, dir, pole) { _Y.copy(dir).normalize(); _X.crossVectors(_Y, pole); if (_X.lengthSq() < 1e-8) _X.set(1, 0, 0); _X.normalize(); _Z.crossVectors(_X, _Y); return out.setFromRotationMatrix(_m.makeBasis(_X, _Y, _Z)); }
/** Transform of a bone in root space. */
export function xf(b, pos, q) { pos.set(0, 0, 0); q.identity(); for (; b.parent && b.parent.isBone; b = b.parent) { pos.applyQuaternion(b.quaternion).add(b.position); q.premultiply(b.quaternion); } return pos; }
/** A bind-space point carried by bone `b`, in root space. */
function carry(b, p, out, q = qi) { xf(b, out, q); return out.add(T.set(p[0], p[1], p[2]).sub(b.userData.bind).applyQuaternion(q)); }

/**
 * Two-bone IK in root space. The pole turns with the parent bone.
 * o.stretch: how far the limb may lengthen to reach its target (1 = rigid).
 * o.mid: extra bones between `lo` and `end` that spread the stretch along the lower segment.
 * o.swing: keep twist out of the upper bone, for limbs that grow out of the body.
 */
export class Reach {
  constructor(ctx, up, lo, end, pole, o = {}) {
    const B = ctx.B; this.up = B[up]; this.lo = B[lo]; this.end = B[end]; this.mid = (o.mid || []).map((n) => B[n]);
    const h = this.up.userData.bind, k = this.lo.userData.bind, a = this.end.userData.bind;
    this.sg = h.x < 0 ? -1 : 1; this.bind = a; this.stretch = o.stretch || 1; this.follow = o.follow ?? 1;
    this.pole = new THREE.Vector3(pole[0] * this.sg, pole[1], pole[2]).normalize();
    this.l1 = h.distanceTo(k); this.l2 = k.distanceTo(a);
    this.i1 = frameQ(new THREE.Quaternion(), T.subVectors(k, h), this.pole).invert();
    this.i2 = frameQ(new THREE.Quaternion(), T.subVectors(a, k), this.pole).invert();
    this.d1 = k.clone().sub(h).normalize(); this.swing = !!o.swing;
  }
  /** solve(target, endQ): endQ is the end bone's root-space rotation; omit it to keep the end in line with the limb. */
  solve(target, endQ, align = 0) {
    const { up, lo, end } = this;
    xf(up.parent, H, pq); H.add(T.copy(up.position).applyQuaternion(pq));
    let d = D.subVectors(target, H).length(); if (d < 1e-5) return; D.divideScalar(d);
    let l1 = this.l1, l2 = this.l2;
    if (this.stretch > 1) {
      const s = clamp((d / 0.985 - l1) / l2, 1, this.stretch); l2 *= s;
      for (const b of [...this.mid, end]) b.position.multiplyScalar(s);
    }
    d = clamp(d, Math.abs(l1 - l2) + 0.02, (l1 + l2) * 0.995);
    const al = (l1 * l1 - l2 * l2 + d * d) / (2 * d), hg = Math.sqrt(Math.max(0, l1 * l1 - al * al));
    PO.copy(this.pole); if (this.follow > 0) PO.lerp(T.copy(this.pole).applyQuaternion(pq), this.follow).normalize();
    Pp.copy(PO).addScaledVector(D, -PO.dot(D)); if (Pp.lengthSq() < 1e-6) Pp.set(0, 1, 0).addScaledVector(D, -D.y); Pp.normalize();
    K.copy(H).addScaledVector(D, al).addScaledVector(Pp, hg); A.copy(H).addScaledVector(D, d);
    if (this.swing) { T.subVectors(K, H).normalize().applyQuaternion(qi.copy(pq).invert()); q1.setFromUnitVectors(this.d1, T).premultiply(pq); }
    else frameQ(q1, T.subVectors(K, H), PO).multiply(this.i1);
    up.quaternion.copy(qi.copy(pq).invert()).multiply(q1);
    frameQ(q2, T.subVectors(A, K), PO).multiply(this.i2); lo.quaternion.copy(qi.copy(q1).invert()).multiply(q2);
    if (!endQ) { end.quaternion.identity(); return; }
    qe.copy(endQ); if (align > 0) qe.slerp(q2, align);
    end.quaternion.copy(q2).invert().multiply(qe);
  }
}

const _e = new THREE.Euler();
/** Mirrored rotation as a quaternion. */
export const quat = (out, sg, x, y, z) => out.setFromEuler(_e.set(x, y * sg, z * sg, 'YXZ'));

/**
 * Blends named hand poses. Each pose is { at: [x, y, z], r: [x, y, z] } authored on +X in bind space;
 * r rotates the hand from its bind orientation.
 */
export class Hand {
  constructor(reach, body, rest) {
    this.R = reach; this.body = body; this.sg = reach.sg; this.rest = rest;
    this.at = [0, 0, 0]; this.r = [0, 0, 0]; this.aim = 0; this.align = 0;
    this.t = new THREE.Vector3(); this.w = new THREE.Vector3(); this.q = new THREE.Quaternion(); this.bq = new THREE.Quaternion(); this.q2 = new THREE.Quaternion();
  }
  reset() { this.at = this.rest.at.slice(); this.r = (this.rest.r || [0, 0, 0]).slice(); this.aim = 0; this.align = this.rest.align || 0; return this; }
  /** aim: 1 places the hand in front of the body whatever way the torso is turned. */
  to(p, w) {
    if (w <= 0) return this;
    w = Math.min(w, 1.15);
    for (let i = 0; i < 3; i++) { this.at[i] = lerp(this.at[i], p.at[i], w); this.r[i] = lerp(this.r[i], p.r ? p.r[i] : 0, w); }
    this.aim = lerp(this.aim, p.aim || 0, Math.min(w, 1)); this.align = lerp(this.align, p.align || 0, Math.min(w, 1));
    return this;
  }
  move(x, y, z) { this.at[0] += x; this.at[1] += y; this.at[2] += z; return this; }
  apply() {
    const { sg, body, R } = this, p = [this.at[0] * sg, this.at[1], this.at[2]];
    carry(body, p, this.t, this.bq);
    quat(this.q, sg, this.r[0], this.r[1], this.r[2]);
    if (this.aim > 0) {
      xf(body, this.w, qi); const b = body.userData.bind;
      this.w.x += p[0] - b.x; this.w.y += p[1] - b.y; this.w.z += p[2] - b.z;
      this.t.lerp(this.w, this.aim);
      this.q2.copy(this.q).premultiply(this.bq); this.q.slerp(this.q2, 1 - this.aim);
    } else this.q.premultiply(this.bq);
    R.solve(this.t, this.q, this.align);
  }
}

/** Secondary motion: springs that lag behind the body's movement. */
export class Lag {
  constructor(k = 110, c = 9) { this.prev = null; this.x = new Spring(k, c); this.y = new Spring(k, c); this.z = new Spring(k, c); }
  step(o, dt, lim = 0.5) {
    const cur = [o.x + o.hx - (o.side + o.roll + o.hr * 0.5) * 0.25 + (o.twist + o.hyaw * 0.5 + o.spin * 0.5) * 0.15, o.y + o.hy - o.sq * 0.4, o.z + o.hz + (o.lean + o.tilt + o.hp * 0.5) * 0.25];
    const S = [this.x, this.y, this.z];
    if (dt > 0 && this.prev) S.forEach((s, i) => { s.v -= clamp((cur[i] - this.prev[i]) / dt, -3, 3) * dt * 10; });
    if (dt > 0 || !this.prev) this.prev = cur;
    return S.map((s) => (s.x = clamp(s.step(0, dt), -lim, lim)));
  }
}

const acting = (c) => !!c.clip && c.clip !== 'fidget';
/** Eases down while a clip plays, so idle motion stays out of the way. */
export function calmness() { let v = 1; return (c) => (v += ((acting(c) ? 0.25 : 1) - v) * Math.min(1, c.dt * 8)); }
/** An arm's forward reach without the swing the kit adds while walking. */
export const reachOf = (c, s) => c.o['fw' + s] + (acting(c) ? 0 : (s === 'L' ? 1 : -1) * Math.sin(c.gait) * 0.7 * c.mv);

// ---------------------------------------------------------------- clips

const ZERO = Object.fromEntries(Object.keys(NEUTRAL).map((k) => [k, 0]));
/**
 * Builds the anim block with friendly channel names.
 * map: { alias: 'kitChannel' }. spec: { clips: { name: [dur, keys] }, fidgets: [[dur, keys]], battle, windup, strike, ... }
 */
export function anim(map, spec) {
  const conv = (o) => { const r = {}; for (const k in o) r[map[k] || k] = o[k]; return r; };
  const K = (ks) => ks.map(([t, p, e]) => [t, conv(p), e]);
  const { clips, fidgets, battle, windup, strike, ...rest } = spec;
  return {
    plan: 'biped', fall: 'none', stride: 0, lift: 0, ...rest,
    battle: { ...ZERO, ...conv(battle) }, windup: { ...ZERO, ...conv(windup) }, strike: { ...ZERO, ...conv(strike) },
    ...clipSet(Object.fromEntries(Object.entries(clips).map(([n, [d, ks, x]]) => [n, [d, K(ks), x]]))),
    fidgets: fidgets.map(([d, ks]) => clip(d, K(ks))),
  };
}

/** The usual shapes of the reaction clips, filled in with a species' own poses. */
export const react = {
  hit: (hit, rec) => [0.6, [[0, { ...hit, sq: (hit.sq || 0) + 0.05 }], [0.2, hit, 'out'], [0.55, rec], [1, {}]]],
  faint: (hit, ko) => [1.1, [[0, hit], [0.25, { ...hit, hurt: 0.6, blink: 0.5, roll: 0.08 }, 'out'], [0.45, { ...ko, down: 0.3, roll: -0.06 }], [0.75, ko, 'in'], [0.85, { ...ko, y: 0.035, sq: 0.06 }, 'out'], [1, ko]]],
  guard: (g) => [0.9, [[0, {}], [0.2, { ...g, glow: 0.25 }, 'back'], [0.78, g], [1, {}]]],
  charge: (a, b) => [1.1, [[0, {}], [0.25, { glow: 0.3, shake: 0.4, ...a }, 'out'], [0.82, { glow: 0.7, shake: 0.9, ...b }], [1, {}]]],
  happy: (land, cheer, cheer2) => [1.4, [[0, {}], [0.12, land, 'out'], [0.3, cheer, 'out'], [0.46, land, 'in'], [0.64, cheer2 || { ...cheer, hr: 0.2 }, 'out'], [0.8, land, 'in'], [1, {}]]],
  shoot: (inhale, exhale, hold) => [1.0, [[0, {}], [0.28, inhale, 'out'], [0.4, exhale, 'snap'], [0.78, hold || { ...exhale, shake: (exhale.shake || 0) * 0.5 }], [1, {}]]],
};

// ---------------------------------------------------------------- shading

const GLSL = /* glsl */`
// rounded polygon through four points in order
float dQuad(vec2 p, vec2 a, vec2 b, vec2 c, vec2 d, float r){ return min(cTri(p, a, b, c), cTri(p, a, c, d)) - r; }
`;

/**
 * Re-skins the baked body so every vertex blends the core bone with at most one limb.
 * limbs: [{ bone, a, b, r0, r1, from, to, near, far }]. The limb runs from a to b; its weight ramps
 * from 0 at `from` to 1 at `to` along that axis (fractions of a to b) and fades out between
 * `near` and `far` from its surface. Vertices led by a bone in `skip` keep their weights.
 */
export function reskin(geo, bones, core, limbs, skip = []) {
  const idx = (n) => bones.findIndex((b) => b.name === n), C = idx(core), keep = new Set(skip.map(idx));
  const L = limbs.map((l) => ({ ...l, i: idx(l.bone), ax: sub(l.b, l.a), l2: dot(sub(l.b, l.a), sub(l.b, l.a)) }));
  const P = geo.attributes.position.array, SI = geo.attributes.skinIndex.array, SW = geo.attributes.skinWeight.array;
  for (let v = 0; v < P.length / 3; v++) {
    if (keep.has(SI[v * 4])) continue;
    const p = [P[v * 3], P[v * 3 + 1], P[v * 3 + 2]];
    let best = L[0], w = 0, second = 0;
    for (const l of L) {
      const t = dot(sub(p, l.a), l.ax) / l.l2, tc = c01(t);
      const d = len(sub(p, add(l.a, l.ax, tc))) - lerp(l.r0, l.r1, tc);
      const x = smooth(l.from, l.to, t) * (1 - smooth(l.near ?? 0.02, l.far ?? 0.08, d));
      if (x > w) { second = w; w = x; best = l; } else if (x > second) second = x;
    }
    // fade to the core where two limbs meet
    const q = Math.round(c01(w - second) * 255);
    if (q > 127) { SI.set([best.i, C, 0, 0], v * 4); SW.set([q, 255 - q, 0, 0], v * 4); }
    else { SI.set([C, best.i, 0, 0], v * 4); SW.set([255 - q, q, 0, 0], v * 4); }
  }
}

/**
 * Wraps the family builder; `glsl` and `glslFace` may be set on the definition from build().
 * def.fix(geo, bones, S) adjusts the baked mesh once, before the extra parts join it.
 */
export function dojo(def) {
  const mod = make({ slack: 0.006, ...def, glslHead: GLSL + (def.glslHead || '') });
  if (def.fix) {
    const attach = mod.def.attach;
    mod.def.attach = (ctx) => { if (!ctx.mesh.geometry.attributes.aExt) def.fix(ctx.mesh.geometry, ctx.bones, mod.sculpt()); return attach(ctx); };
  }
  return mod;
}
