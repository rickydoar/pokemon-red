import * as THREE from 'three';
import { clamp, lerp, smooth, damp, rng } from '../../../core.js';
import { creature, clip } from '../kit/index.js';
import { evalPrim } from '../kit/sculpt.js';

// Shared sculpting, foliage, face shading and animation for the Bulbasaur line.
// The body is sculpted and baked by the kit. Foliage, claws and teeth are generated here and
// merged into the same skinned mesh, so each creature stays at one draw call plus its outline.

export const V = (x = 0, y = 0, z = 0) => (Array.isArray(x) ? new THREE.Vector3(x[0], x[1], x[2]) : x.isVector3 ? x.clone() : new THREE.Vector3(x, y, z));
const A3 = (v) => [v.x, v.y, v.z];
const TAU = Math.PI * 2;
export const f = (v) => (+v).toFixed(5);
export const v2 = (a, b) => (Array.isArray(a) ? `vec2(${f(a[0])},${f(a[1])})` : `vec2(${f(a)},${f(b)})`);
export const v3 = (a) => { const v = V(a); return `vec3(${f(v.x)},${f(v.y)},${f(v.z)})`; };
export const MAT = { body: 0, claw: 1, lobe: 2, frond: 3, petal: 4, trunk: 5, crown: 6, bud: 7, tongue: 8 };

/** Smooth interpolation through [[t, value], ...]. */
export function curve(pts) {
  return (t) => {
    if (t <= pts[0][0]) return pts[0][1];
    for (let i = 0; i < pts.length - 1; i++) {
      const [t0, a] = pts[i], [t1, b] = pts[i + 1];
      if (t <= t1) {
        const p = pts[Math.max(0, i - 1)], n = pts[Math.min(pts.length - 1, i + 2)], h = t1 - t0, u = (t - t0) / h;
        const m0 = ((b - p[1]) / (t1 - p[0])) * h, m1 = ((n[1] - a) / (n[0] - t0)) * h, u2 = u * u, u3 = u2 * u;
        return (2 * u3 - 3 * u2 + 1) * a + (u3 - 2 * u2 + u) * m0 + (-2 * u3 + 3 * u2) * b + (u3 - u2) * m1;
      }
    }
    return pts[pts.length - 1][1];
  };
}

// ---------------------------------------------------------------- mesh builder
class Geo {
  constructor(S) { this.S = S; this.p = []; this.n = []; this.d = []; this.w = []; this.i = []; }
  get count() { return this.p.length / 3; }
  /** d: [mat, u, v, a, b, c, e, ao] */
  vert(p, n, d, w) {
    this.p.push(p.x, p.y, p.z); this.n.push(n.x, n.y, n.z);
    for (let k = 0; k < 8; k++) this.d.push(d[k] ?? 0);
    this.w.push(w);
    return this.count - 1;
  }
  /**
   * Grid surface. fn(u, v) -> Vector3. o: { mat, w(u,v,p), uv(u,v), ao(u,v,p), wrap, flip, nrm(p,n,u,v), both, thick }
   * Front face follows cross(du, dv).
   */
  grid(nu, nv, fn, o = {}) {
    const P = [], e = 0.5 / Math.max(nu, nv);
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) P.push(fn(i / nu, j / nv));
    const at = (i, j) => P[clamp(j, 0, nv) * (nu + 1) + (o.wrap ? (i + nu) % nu : clamp(i, 0, nu))];
    const N = [];
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const u = i / nu, v = j / nv;
      let du = at(i + 1, j).clone().sub(at(i - 1, j)), dv = at(i, j + 1).clone().sub(at(i, j - 1));
      if (du.lengthSq() < 1e-12) { const jj = j === 0 ? 1 : j - 1; du = at(i + 1, jj).clone().sub(at(i - 1, jj)); }
      if (dv.lengthSq() < 1e-12) dv = fn(u, Math.min(1, v + e)).sub(fn(u, Math.max(0, v - e)));
      const n = du.cross(dv); if (n.lengthSq() < 1e-16) n.set(0, 1, 0); n.normalize(); if (o.flip) n.negate();
      N.push(o.nrm ? o.nrm(at(i, j), n, u, v) : n);
    }
    const sides = o.both ? [1, -1] : [1];
    for (const s of sides) {
      const base = this.count;
      for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
        const k = j * (nu + 1) + i, u = i / nu, v = j / nv;
        const n = s > 0 ? N[k] : N[k].clone().negate();
        const p = o.both ? P[k].clone().addScaledVector(n, (o.thick ?? 0.003) * 0.5) : P[k];
        const uv = o.uv ? o.uv(u, v, s) : [u, v, s > 0 ? 1 : 0, 0, 0];
        this.vert(p, n, [o.mat, uv[0], uv[1], uv[2], uv[3], uv[4], uv[5], o.ao ? o.ao(u, v, p, s) : 1], o.w(u, v, p));
      }
      const fwd = (s > 0) !== !!o.flip;
      for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
        const a = base + j * (nu + 1) + i, b = a + 1, c = a + nu + 2, d = a + nu + 1;
        if (fwd) this.i.push(a, b, c, a, c, d); else this.i.push(a, c, b, a, d, c);
      }
    }
    return this;
  }
  /**
   * Closed lens-section blade along a spine. spine(t) -> {c, s, n} (center, side, normal).
   * width(t) half width, thick(t) half thickness, lift(x, t) offset along n.
   */
  blade(spine, width, thick, o = {}) {
    const nu = o.nu || 10, nv = o.nv || 10, cache = [];
    for (let j = 0; j <= nv; j++) cache.push(spine(o.tmap ? o.tmap(j / nv) : j / nv));
    const T = (v) => (o.tmap ? o.tmap(v) : v);
    const X = (u) => Math.cos(u * TAU), Y = (u) => Math.sin(u * TAU);
    return this.grid(nu, nv, (u, v) => {
      const t = T(v), F = cache[Math.round(v * nv)] && Math.abs(v * nv - Math.round(v * nv)) < 1e-6 ? cache[Math.round(v * nv)] : spine(t);
      const x = X(u), y = Y(u), w = Math.max(width(t), 1e-4), h = Math.max(thick(t), 1e-4);
      const ww = o.asym && x < 0 ? w * o.asym : w;
      return F.c.clone().addScaledVector(F.s, x * ww).addScaledVector(F.n, y * h + (o.lift ? o.lift(x, t, w) : 0));
    }, {
      ...o, wrap: true,
      uv: (u, v) => { const t = T(v), x = X(u), y = Y(u); return [x * 0.5 + 0.5, t, y * 0.5 + 0.5, o.seed || 0, o.extra ? o.extra(x, t, y) : 0, o.extra2 ? o.extra2(x, t, y) : 0]; },
      ao: (u, v, p) => (o.aoAt ? o.aoAt(X(u), T(v), Y(u), p) : 1),
      w: (u, v, p) => o.wAt(T(v), p),
    });
  }
}

/** Spine along a Catmull-Rom path with a stable up vector. */
export function spineOf(pts, up = [0, 1, 0], twist = 0) {
  const c = new THREE.CatmullRomCurve3(pts.map(V), false, 'centripetal'), U = V(up).normalize();
  const fn = (t) => {
    const C = c.getPointAt(clamp(t, 0, 1)), T = c.getTangentAt(clamp(t, 0, 1));
    const s = new THREE.Vector3().crossVectors(U, T); if (s.lengthSq() < 1e-8) s.set(1, 0, 0); s.normalize();
    const n = new THREE.Vector3().crossVectors(T, s);
    if (twist) { const a = typeof twist === 'function' ? twist(t) : twist * t; s.applyAxisAngle(T, a); n.applyAxisAngle(T, a); }
    return { c: C, s, n, t: T };
  };
  fn.len = c.getLength(); fn.curve = c;
  return fn;
}

// ---------------------------------------------------------------- build context
class Kit {
  constructor(S, spec) {
    this.S = S; this.spec = spec; this.G = new Geo(S); this.spots = []; this.legs = []; this.sways = []; this.ears = [];
    this.rand = rng(spec.seed || 7); this.extraGlsl = ''; this.faceGlsl = '';
  }
  bone(name, parent, pos) { this.S.bone(name, parent, A3(V(pos))); return this.S.bi[name]; }
  bi(name) { return this.S.bi[name]; }
  bpos(name) { return V(this.S.bones[this.S.bi[name]].pos); }
  rigid(name) { const w = [[this.bi(name), 1]]; return () => w; }
  /** Blend along a list of bones over t in 0..1. */
  chainW(names, stops) {
    const B = names.map((n) => this.bi(n)), st = stops || B.map((_, i) => (i + 0.5) / B.length);
    return (t) => {
      if (t <= st[0]) return [[B[0], 1]];
      for (let i = 0; i < B.length - 1; i++) if (t <= st[i + 1]) { const k = smooth(st[i], st[i + 1], t); return [[B[i], 1 - k], [B[i + 1], k]]; }
      return [[B[B.length - 1], 1]];
    };
  }
  /** First surface hit marching inward from outside. */
  hit(from, dir, far = 1.2) {
    const o = V(from), d = V(dir).normalize(), S = this.S;
    let t = far, prev = far;
    for (let i = 0; i < 300 && t > 0; i++) {
      const s = S.dist(A3(o.clone().addScaledVector(d, t)));
      if (s < 0) break; prev = t; t -= Math.max(s * 0.8, 0.002);
    }
    let a = Math.max(t, 0), b = prev;
    for (let i = 0; i < 16; i++) { const m = (a + b) / 2; if (S.dist(A3(o.clone().addScaledVector(d, m))) < 0) a = m; else b = m; }
    return A3(o.addScaledVector(d, (a + b) / 2));
  }
  frame(n, up = [0, 1, 0]) {
    const N = V(n).normalize(); let U = V(up); if (Math.abs(U.dot(N)) > 0.97) U = V(0, 0, -1);
    const R = new THREE.Vector3().crossVectors(U, N).normalize();
    return { N, R, U: new THREE.Vector3().crossVectors(N, R) };
  }
  /**
   * A skin marking. pts: polygon in units of `r`, or a number of sides. o: { rot, r, round, depth, mirror, kind, at, n, up, stretch }
   */
  spot(from, dir, pts, o = {}) {
    const at = o.at || this.hit(from, dir), n = o.n || this.S.normal(at), F = this.frame(n, o.up);
    const r = o.r || 0.05, rot = o.rot || 0, [sx, sy] = o.stretch || [1, 1];
    let poly = pts;
    if (typeof pts === 'number') { poly = []; for (let i = 0; i < pts; i++) { const a = (i / pts) * TAU + (this.rand() - 0.5) * 0.5, k = 0.8 + this.rand() * 0.3; poly.push([Math.cos(a) * k, Math.sin(a) * k]); } }
    const round = (o.round ?? 0.22) * r;
    poly = poly.map(([x, y]) => { x *= sx; y *= sy; const c = Math.cos(rot), s = Math.sin(rot); const k = Math.max(0.2, 1 - round / r); return [(x * c - y * s) * r * k, (x * s + y * c) * r * k]; });
    let area = 0; poly.forEach((p, i) => { const q = poly[(i + 1) % poly.length]; area += p[0] * q[1] - q[0] * p[1]; }); if (area < 0) poly.reverse();
    const ext = Math.max(...poly.map((p) => Math.hypot(p[0], p[1]))) + round;
    this.spots.push({ at, ...F, poly, round, ext, depth: o.depth || Math.max(0.05, ext * 1.1), mirror: !!o.mirror, kind: o.kind || 0, on: o.on || 'any' });
    return this;
  }
  /** Tapered stroke on the face (brows, creases). Points in the decal plane. */
  stroke(from, dir, a, b, w, o = {}) {
    const at = o.at || this.hit(from, dir), n = o.n || this.S.normal(at), F = this.frame(n, o.up);
    (this.strokes ||= []).push({ at, ...F, a, b, w, bend: o.bend || 0, mirror: o.mirror ?? true, depth: o.depth || 0.08, alpha: o.alpha ?? 1, kind: o.kind || 0 });
    return this;
  }

  // ---- body ----
  /**
   * Shared quadruped body. B: { torso:[c, r], chest:[c, r], head:{c, r, box, muzzle, jaw, cheek, brow, snout}, ear:{a, b, r, flat, n, inner}, front, hind }
   */
  body(B) {
    const S = this.S, H = B.head, [hx, hy, hz] = H.c, add = (o) => [hx + o[0], hy + o[1], hz + o[2]];
    this.H = H; this.hp = add;
    S.bone('hips', 'root', [0, B.torso[0][1], B.torso[0][2]]);
    S.with({ group: 'torso' }, () => {
      S.ball(B.torso[0], B.torso[1]);
      S.bone('chest', 'hips', [0, B.chest[0][1], lerp(B.torso[0][2], B.chest[0][2], 0.6)]);
      S.ball(B.chest[0], B.chest[1], { k: 0.1 });
      if (B.neck) S.ball(B.neck[0], B.neck[1], { k: 0.08 });
    });
    S.bone('head', 'chest', add([0, -H.r[1] * 0.4, -H.r[2] * 0.55]));
    S.bone('chin', 'head', add([0, H.jaw[0][1] + 0.05, -H.r[2] * 0.35]));
    S.on('head');
    S.ball(H.c, H.r, { k: H.k ?? 0.09 });
    if (H.box) S.box(add(H.box[0]), H.box[1], { round: H.box[2], k: 0.06 });
    S.ball(add(H.muzzle[0]), H.muzzle[1], { k: H.muzzle[2] ?? 0.06 });
    if (H.snout) S.ball(add(H.snout[0]), H.snout[1], { k: H.snout[2] ?? 0.05 });
    S.ball(add(H.jaw[0]), H.jaw[1], { k: H.jaw[2] ?? 0.04 });
    for (const [c, r, k] of H.more || []) S.ball(add(c), r, { k: k ?? 0.05 });
    S.both(() => {
      S.ball(add(H.cheek[0]), H.cheek[1], { k: H.cheek[2] ?? 0.06 });
      S.ball(add(H.brow[0]), H.brow[1], { k: H.brow[2] ?? 0.06 });
    });
    const E = B.ear, ea = add(E.a), eb = add(E.b);
    for (const sg of [1, -1]) {
      const n = sg > 0 ? 'earL_' : 'earR_', m = (p) => [p[0] * sg, p[1], p[2]];
      S.bone(n, 'head', m(V(ea).lerp(V(eb), 0.2).toArray()));
      S.limb(m(ea), m(eb), E.r[0], E.r[1], { k: E.k ?? 0.04, flat: E.flat ?? 0.8, up: m(E.n || [0.3, 0.1, 1]) });
      this.ears.push({ name: n, sg, amp: E.amp ?? 1 });
    }
    S.on('head');
    if (E.inner) {
      const n = V(E.n).normalize(), ax = V(eb).sub(V(ea)), len = ax.length(); ax.normalize();
      const c = V(ea).lerp(V(eb), E.inner.at ?? 0.55), at = this.hit(A3(c), A3(n), 0.3);
      const F = this.frame(n, A3(ax)), w = E.inner.w, h = len * (E.inner.h ?? 0.5);
      this.spot(null, null, [[-w, -h * 0.45], [w, -h * 0.45], [0, h * 0.6]].map(([x, y]) => [x / 0.1, y / 0.1]), { at, n: A3(n), up: A3(F.U), r: 0.1, round: 0.06, kind: 1, mirror: true, on: 'head', depth: E.inner.depth ?? 0.03 });
    }
    this.leg(true, { parent: 'chest', ...B.front });
    this.leg(false, { parent: 'hips', ...B.hind });
    S.on('head');
  }
  /** Place the eyes. dir from a point inside the head. */
  eyes(o) {
    const at = this.hit(this.hp(o.from), o.dir);
    const n = V(this.S.normal(at)).lerp(V(o.face || [0.5, 0.05, 1]).normalize(), o.mix ?? 0.4).normalize();
    this.E = { at, ...this.frame(n), ...o };
    return this.E;
  }
  mouth(o) { this.M = { ...o, y: this.H.c[1] + o.y, cz: this.H.c[2] + o.cz }; }
  /**
   * Sculpted open mouth. The head is modelled open; the chin bone swings it shut.
   * o: { y, cz, rx, rz, ang, gap, smile, beak, depth, teeth }
   */
  maw(o) {
    const S = this.S, M = { smile: 0.03, beak: 0, beakW: 0.35, curl: 0, ...o, y: this.H.c[1] + o.y, cz: this.H.c[2] + o.cz, open: o.gap, rest: 1, maw: true };
    M.top = (t) => mouthLine(M, Math.min(t, 1));
    M.gapAt = (t) => o.gap * Math.pow(Math.max(0, 1 - t * t), o.prof ?? 0.6);
    const dirAt = (t, sg = 1) => V(Math.sin(t * o.ang) * o.rx * sg, 0, Math.cos(t * o.ang) * o.rz).normalize();
    const C0 = (y) => V(0, y, M.cz);
    M.lip = (t, y, sg = 1) => V(this.hit([0, y, M.cz], A3(dirAt(t, sg))));
    const N = 16, cuts = [];
    for (let i = 0; i <= N; i++) {
      const t = (i / N) * 0.97, g = Math.max(M.gapAt(t), 0.012), y = M.top(t) - g / 2;
      cuts.push({ t, g, y, p: M.lip(t, y), up: M.lip(t, M.top(t) + 0.005), lo: M.lip(t, M.top(t) - g - 0.005) });
    }
    M.cuts = cuts;
    const at = (t, key) => { const fi = clamp(t / 0.97, 0, 1) * N, i0 = Math.min(N - 1, Math.floor(fi)); return cuts[i0][key].clone().lerp(cuts[i0 + 1][key], fi - i0); };
    const hinge = V(0, M.top(1) - 0.01, cuts[N].p.z - (o.hinge ?? 0.12));
    S.bones[S.bi.chin].pos = A3(hinge); M.hinge = hinge;
    M.shut = Math.atan2(o.gap, cuts[0].p.z - hinge.z);
    M.back = M.cz;
    // Only the primitives near the mouth matter for telling inside from outside.
    const probe = [];
    for (const c of cuts) for (const sg of [1, -1]) for (const k of [0.3, 0.7, 1]) probe.push(C0(c.y).lerp(V(c.p.x * sg, c.y, c.p.z), k));
    M.outer = S.prims.filter((P) => P.op === 0 && P.shell === 0 && (P.type === 0 || P.type === 2) && probe.some((q) => evalPrim(P, q) < 0.1));
    const midAt = (t) => M.top(clamp(t, 0, 1)) - M.gapAt(clamp(t, 0, 1)) / 2;
    S.carve(() => {
      for (const c of cuts) for (const sg of c.t ? [1, -1] : [1]) {
        const d = dirAt(c.t, sg), len = Math.hypot(c.p.x, c.p.z - M.cz);
        const inner = len * (0.25 + 0.4 * c.t * c.t), outer = len + 0.1, mid = C0(c.y).addScaledVector(d, (inner + outer) / 2);
        const arc = 0.1 * o.ang * len, slope = (midAt(c.t + 0.05) - midAt(c.t - 0.05)) / arc;
        const hw = Math.max(0.03, (o.ang / N) * len * 1.3);
        S.box(A3(mid), [hw, c.g / 2, (outer - inner) / 2], { dir: A3(d), round: Math.min(0.01, c.g / 2.2), roll: Math.atan(slope) * sg });
      }
    }, 0.01);
    // tongue: a soft mound filling the lower jaw
    const front = cuts[0].lo.z - (o.tongueIn ?? 0.035), rear = M.cz + 0.04, tw = at(o.tongueW ?? 0.6, 'lo').x;
    const floorY = M.top(0) - o.gap, th = o.gap * (o.tongueH ?? 0.7);
    const tc = V(0, floorY - 0.005, (front + rear) / 2), tr = V(tw, th, (front - rear) / 2);
    M.tongue = [tc, tr];
    // teeth and tongue tuck away as the jaw closes
    S.bone('tuckU', 'head', A3(hinge)); S.bone('tuckL', 'chin', A3(hinge)); S.bone('tongue', 'chin', A3(tc)); S.on('head');
    this.G.grid(20, 8, (u, v) => {
      const a = u * TAU, e = lerp(-0.5, 1.5708, v), ce = Math.cos(e), se = Math.sin(e);
      const x = Math.sin(a) * ce, z = Math.cos(a) * ce;
      const groove = 0.012 * Math.exp(-(x * x) / 0.02) * smooth(-0.2, 0.6, z) * Math.max(0, se);
      // follow the curve of the jaw so the tongue fills the opening
      const lift = (M.top(Math.abs(x) * 0.6) - M.gapAt(Math.abs(x) * 0.6) - floorY) * 0.8;
      return V(tc.x + x * tr.x, tc.y + se * tr.y - groove + lift, tc.z + z * tr.z - x * x * 0.03);
    }, { mat: MAT.tongue, wrap: true, w: this.rigid('tongue'), uv: (u, v) => [u, v, 1, 0, 0, 0] });
    for (const [t, w, h, lower] of o.teeth || []) for (const sg of [1, -1]) {
      const c = at(t, lower ? 'lo' : 'up'), g = M.gapAt(t), d = dirAt(t, sg);
      const a = V(c.x * sg, lower ? M.top(t) - g - 0.014 : M.top(t) + 0.014, c.z).addScaledVector(d, -(o.inset ?? 0.022)), s = lower ? 1 : -1;
      const b = a.clone().add(V(0, s * (h + 0.014), 0));
      const R = (k) => w * Math.pow(1 - k, 0.85) + 0.0015;
      this.G.blade(spineOf([a, a.clone().lerp(b, 0.5), b], A3(d)), R, (k) => R(k) * 0.6, { mat: MAT.claw, nu: 8, nv: 4, wAt: this.rigid(lower ? 'tuckL' : 'tuckU'), aoAt: (x, k) => 0.9 + 0.1 * k });
    }
    this.M = M;
  }
  mark(dir, pts, o) { return this.spot(this.H.c, dir, pts, { on: 'head', ...o }); }
  /** Marking on a leg: which = 'F' | 'B', sg side, h height. */
  legMark(which, sg, h, dir, pts, o) {
    const L = this.legs.find((l) => l.id === which + (sg > 0 ? 'L' : 'R')), p = this.bpos(L.lo);
    return this.spot([p.x, h, p.z], [dir[0] * sg, dir[1], dir[2]], pts, { on: 'body', depth: 0.07, ...o });
  }

  // ---- legs ----
  /**
   * Four stubby legs. L: { hip, knee, foot, r:[r0,r1,r2], thigh, paw:[x,y,z], claw, parent, pole, yaw }
   */
  leg(front, L) {
    for (const sg of [1, -1]) {
      const id = (front ? 'F' : 'B') + (sg > 0 ? 'L' : 'R'), m = (p) => [p[0] * sg, p[1], p[2]], S = this.S;
      const hip = m(L.hip), knee = m(L.knee), foot = m(L.foot), [r0, r1, r2] = L.r;
      const up = 'up' + id + '_', lo = 'lo' + id + '_', ft = 'ft' + id + '_';
      S.bone(up, L.parent, hip); S.bone(lo, up, knee); S.bone(ft, lo, foot);
      const yaw = (L.yaw ?? 0.2) * sg, fw = V(Math.sin(yaw), 0, Math.cos(yaw)), sd = V(Math.cos(yaw), 0, -Math.sin(yaw));
      const paw = L.paw, pc = V(foot[0], paw[1] * 0.8, foot[2]).addScaledVector(fw, paw[2] * 0.18);
      S.with({ group: 'leg', k: L.k ?? 0.035 }, () => {
        if (L.thigh) S.ball(m(L.thigh[0]), L.thigh[1], { bone: up, k: L.k0 ?? 0.05, rot: [L.thigh[2] || 0, 0, 0] });
        S.limb(hip, knee, r0, r1, { bone: up, k: L.thigh ? 0.04 : (L.k0 ?? 0.05) });
        S.limb(knee, [foot[0], foot[1] + 0.01, foot[2]], r1, r2, { bone: lo, k: 0.03 });
        S.ball(A3(pc), paw, { bone: ft, k: 0.035, rot: [0, yaw, 0] });
        const cr = L.claw || r2 * 0.3;
        const w = this.rigid(ft);
        for (let i = -1; i <= 1; i++) {
          const a = i * (L.spread ?? 0.5), d = fw.clone().applyAxisAngle(V(0, 1, 0), a * 0.7);
          const ex = Math.sin(a) * paw[0], ez = Math.cos(a) * paw[2];
          const base = pc.clone().addScaledVector(sd, ex * 0.95).addScaledVector(fw, ez * 0.8); base.y = cr * 1.15;
          S.ball(A3(base), [cr * 1.2, cr * 1.3, cr * 1.4], { bone: ft, k: 0.014, rot: [0, yaw + a * 0.7, 0] });
          const c0 = base.clone().addScaledVector(d, cr * 0.7), len = cr * (L.clawLen ?? 1.55);
          const c1 = c0.clone().addScaledVector(d, len * 0.6); c1.y = cr * 1.0;
          const c2 = c0.clone().addScaledVector(d, len); c2.y = 0.008;
          const sp = spineOf([c0, c1, c2]), R = (t) => cr * Math.sqrt(Math.max(0, 1 - t * t)) * (1 - 0.35 * t) + 0.003;
          this.G.blade(sp, R, (t) => R(t) * 0.95, { mat: MAT.claw, nu: 8, nv: 6, wAt: w, aoAt: (x, t) => 0.8 + 0.2 * t });
        }
      });
      this.legs.push({ id, front, sg, up, lo, ft, pole: V(m(L.pole || [0.3, 0, front ? -1 : 1])).normalize(), paw: paw[2], phase: L.phase });
    }
    this.S.on(L.parent);
  }

  /** Secondary-motion bone. o: { axis (lift axis), amp, stiff, lift, spread, phase, kind } */
  sway(name, parent, pos, o = {}) { this.bone(name, parent, pos); this.sways.push({ name, ...o }); return name; }

  // ---- foliage ----
  /**
   * Overlapping lobes wrapped around a bulb profile. o: { base, axis, h, r, prof(t), n, twist, overlap, tip, mat, w, flare, thick }
   */
  bulb(o) {
    const base = V(o.base), ax = V(o.axis || [0, 1, 0]).normalize();
    const X = V(1, 0, 0), Z = new THREE.Vector3().crossVectors(X, ax).normalize();
    const P = (ang, t, r) => base.clone().addScaledVector(ax, t * o.h).addScaledVector(X, Math.sin(ang) * r).addScaledVector(Z, Math.cos(ang) * r);
    const n = o.n || 6, R = (t) => o.prof(clamp(t, 0, 1)) * o.r;
    // core
    if (o.core !== 0) this.G.grid(o.coreU || 18, 12, (u, v) => { const t = v * (o.coreTop ?? 0.93); return P(u * TAU, t, R(t) * (o.core ?? 0.9) * (v >= 1 ? 0.05 : 1 - smooth(0.85, 1, v) * 0.3)); },
      { mat: o.mat, wrap: true, w: (u, v) => o.w(v * 0.93), uv: (u, v) => [0.5, v, 0, 0, 1, 0], ao: (u, v) => lerp(0.7, 0.95, v) });
    for (let i = 0; i < n; i++) {
      const a0 = (i / n) * TAU + (o.phase || 0), seed = this.rand(), len = o.lens ? o.lens[i % o.lens.length] : 1 + (o.jitter ? (this.rand() - 0.5) * o.jitter : 0);
      const half = (Math.PI / n) * (o.overlap ?? 1.35);
      const shape = o.shape || ((t) => (t < 0.6 ? 1 : Math.pow(Math.max(0, 1 - (t - 0.6) / 0.4), 0.8)));
      const nu = o.nu || 8, nv = o.nv || 14;
      this.G.grid(nu + 2, nv, (u, v) => {
        // first and last columns tuck under to give the edge thickness
        const x = clamp(((u * (nu + 2)) - 1) / nu, 0, 1) * 2 - 1, tuck = u === 0 || u === 1 ? 1 : 0;
        const t = lerp(o.t0 ?? 0.02, o.t1 ?? 1, v), sh = Math.max(0.015, shape(t));
        const ang = a0 + (o.twist || 0) * t + x * half * sh + (o.skew || 0) * t * t;
        let r = R(t) * (o.scale || 1);
        r += (o.flare ? o.flare(t) : 0) * o.r;
        const dome = (1 - x * x) * (o.dome ?? 0.06) * o.r * Math.min(1, sh * 1.5 + 0.2);
        const lap = o.lapAt ? o.lapAt(x, t, i) * o.r * Math.min(1, 0.4 + sh * 2) : x * (o.lap ?? 0.035) * o.r * Math.min(1, sh * 2);
        r += dome + lap - tuck * (o.thick ?? 0.05) * o.r;
        if (o.ridge) r += o.ridge * o.r * Math.max(0, 1 - Math.abs(x) * 2.5);
        return P(ang, t * len, Math.max(r, 0.002));
      }, {
        mat: o.mat, w: (u, v) => o.w(v),
        uv: (u, v) => { const x = clamp((u * (nu + 2) - 1) / nu, 0, 1) * 2 - 1, t = lerp(o.t0 ?? 0.02, o.t1 ?? 1, v), sh = Math.max(0.015, shape(t));
          // distance from the edge of the lobe lying on top
          const seam = o.seam ? o.seam(x, t) : (x * half * sh + 2 * Math.PI / n - half * sh) / half; return [x * 0.5 + 0.5, v, 1, seed, 0, clamp(seam, 0, 1)]; },
        ao: (u, v) => lerp(o.ao0 ?? 0.6, 1, smooth(0, 0.35, v)),
      });
    }
    return P;
  }

  /**
   * Closed, grooved bulb: one patch per lobe, sharing edges with its neighbours.
   * o: { base, axis, h, r, prof(t), n, twist, groove, phase, mat, w, nu, nv }
   */
  pod(o) {
    const base = V(o.base), ax = V(o.axis || [0, 1, 0]).normalize();
    const X = V(1, 0, 0), Z = new THREE.Vector3().crossVectors(X, ax).normalize();
    const P = (ang, t, r) => base.clone().addScaledVector(ax, t * o.h).addScaledVector(X, Math.sin(ang) * r).addScaledVector(Z, Math.cos(ang) * r);
    const n = o.n || 5, half = Math.PI / n, g = o.groove ?? 0.08;
    for (let i = 0; i < n; i++) {
      const a0 = (i / n) * TAU + (o.phase || 0), seed = this.rand();
      this.G.grid(o.nu || 10, o.nv || 18, (u, v) => {
        const x = u * 2 - 1, t = v, R = Math.max(0, o.prof(t)) * o.r;
        const b = Math.pow(Math.max(0, 1 - x * x), 0.6);
        const r = v >= 1 ? 0 : R * (1 - g + g * b * smooth(0, 0.15, t));
        return P(a0 + (o.twist || 0) * t + x * half, t, r);
      }, { mat: o.mat, w: (u, v) => o.w(v), uv: (u, v) => [u, v, 1, seed, o.inner ? 1 : 0, 1 - Math.abs(u * 2 - 1)], ao: (u, v) => lerp(o.ao0 ?? 0.6, 1, smooth(0, 0.35, v)) });
    }
    return { P, ax, X, Z };
  }

  /** Small closed spike, used for bulb tips. */
  tip(a, b, r, o) {
    const A = V(a), B = V(b), M = A.clone().lerp(B, 0.5).add(V(o.bend || [0, 0, 0]));
    const R = (t) => r * Math.pow(1 - t, 0.7) + 0.004;
    this.G.blade(spineOf([A, M, B], o.up || [0, 0, 1]), R, (t) => R(t) * (o.flat ?? 0.8), { mat: o.mat, nu: 8, nv: 6, wAt: o.w, seed: o.seed ?? 0.5, extra: () => 1 });
  }

  /**
   * Palm frond with separate leaflets. o: { pts, up, width, n, w(t), seed, cut, sweep, droop, tipBlunt }
   */
  frond(o) {
    const sp = spineOf(o.pts, o.up || [0, 1, 0], o.twist || 0), W = o.width, seed = this.rand();
    const env = o.env || ((t) => Math.pow(Math.sin(Math.PI * Math.pow(clamp(t * 0.92 + 0.04, 0, 1), 0.8)), 0.65));
    const droop = o.droop ?? 0.25, n = o.n || 9, t0 = o.t0 ?? 0.12, sweep = o.sweep ?? 0.6;
    const L = sp.len;
    // point on the frond's curved sheet: along t, across x (signed, model units)
    const sheet = (t, x, lift = 0) => {
      const F = sp(clamp(t, 0, 1)); const over = Math.max(0, t - 1) * L;
      const k = Math.abs(x) / W;
      return F.c.clone().addScaledVector(F.t, over).addScaledVector(F.s, x).addScaledVector(F.n, -droop * W * k * k - (o.fold ?? 0.08) * Math.abs(x) + lift);
    };
    const nrmAt = (t, x) => { const F = sp(clamp(t, 0, 1)); const k = x / W; return F.n.clone().addScaledVector(F.s, 2 * droop * k * 0.8 + (o.fold ?? 0.08) * Math.sign(x)).normalize(); };
    const core = o.core ?? 0.6;
    const emit = (nu, nv, fn) => {
      // fn(u,v) -> [t, x, lift, lu, lv]
      const cells = [];
      for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const c = fn(i / nu, j / nv); cells.push([c, sheet(c[0], c[1], c[2]), nrmAt(c[0], c[1])]); }
      let sgn = 0;
      for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const k = j * (nu + 1) + i, A = cells[k], cr = cells[k + 1][1].clone().sub(A[1]).cross(cells[k + nu + 1][1].clone().sub(A[1])); sgn += cr.dot(A[2]); }
      for (const s of [1, -1]) {
        const base = this.G.count;
        for (const [[t, x, , lu, lv], p0, N] of cells) {
          const p = p0.clone().addScaledVector(N, s * 0.0015);
          this.G.vert(p, s > 0 ? N : N.clone().negate(), [MAT.frond, clamp(x / W * 0.5 + 0.5, 0, 1), clamp(t, 0, 1), s > 0 ? 1 : 0, seed, lu, Math.max(lv, 0), lerp(o.ao0 ?? 0.55, 1, smooth(0, 0.4, t)) * (s > 0 ? 1 : 0.85)], o.w(clamp(t, 0, 1)));
        }
        const fwd = sgn * s > 0;
        for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
          const a = base + j * (nu + 1) + i, b = a + 1, c = a + nu + 2, d = a + nu + 1;
          if (fwd) this.G.i.push(a, b, c, a, c, d); else this.G.i.push(a, c, b, a, d, c);
        }
      }
    };
    // Leaflets are slices of one envelope, swept forward, split by V notches.
    const sw = (t) => (sweep * (0.6 + 1.1 * t * t)) / L; // advance in t per unit of x
    const tEnd = o.tEnd ?? 0.86, span = (tEnd - t0) / n;
    const reachAt = (tb) => W * env(clamp(tb + 0.1, 0, 0.98));
    emit(4, o.coreSeg || 10, (u, v) => { const tb = v * (tEnd + 0.04), q = u * 2 - 1, x = q * Math.max(0.006, reachAt(tb) * core * smooth(0, 0.25, v + 0.04) * (1 - smooth(0.85, 1, v) * 0.7)); return [Math.max(0, tb) + Math.abs(x) * sw(tb), x, 0.003, 0.5, 0]; });
    const blunt = o.blunt ?? 0.45, gap = o.gap ?? 1;
    for (const sd of [1, -1]) for (let i = 0; i < n; i++) {
      const tb = t0 + (i + (sd > 0 ? 0.25 : 0.75)) * span, reach = reachAt(tb) * (0.93 + this.rand() * 0.12), k = sw(tb);
      const x0 = reach * core * 0.6, skew = (this.rand() - 0.5) * 0.3;
      emit(2, o.seg || 4, (u, v) => {
        const q = u * 2 - 1, x = lerp(x0, reach, v), out = smooth(core * 0.95, 1, x / reach);
        const hw = span * 0.5 * lerp(1.25, blunt, Math.pow(out, 0.8) * gap);
        const tipCut = v > 0.99 ? (q * 0.5 + 0.5) * 0.07 * reach + Math.abs(q) * 0.02 * reach : 0;
        return [tb + x * k + q * hw + skew * span * out, sd * (x - tipCut), -0.003 * (i % 2) + (1 - Math.abs(q)) * 0.03 * W - (o.curl ?? 0.12) * out * out * reach, u, Math.max(0.02, out)];
      });
    }
    emit(2, 4, (u, v) => { const q = u * 2 - 1, t = lerp(tEnd - 0.08, 1.06, v); return [t, q * W * 0.16 * Math.sin(Math.PI * Math.min(0.97, 0.3 + v * 0.7)), 0.004, u, Math.max(0.02, v)]; });
    return sp;
  }

  /** A frond on its own two-bone chain. o: { name, parent, at, az, len, rise, arch, width, ... } */
  leaf(o) {
    const at = V(o.at), dir = V(Math.sin(o.az), 0, Math.cos(o.az)), L = o.len;
    const P = (r, y) => at.clone().addScaledVector(dir, r * L).add(V(0, y * L, 0));
    const path = o.path || [[0, 0], [0.35, 0.3], [0.7, 0.4], [1, 0.32]];
    const pts = path.map(([r, y]) => P(r, y));
    const axis = V(dir.z, 0, -dir.x); // rotating about this by -a lifts the tip
    const mid = pts[Math.floor(pts.length / 2)];
    this.sway(o.name, o.parent, pts[0], { axis, az: o.az, amp: o.amp ?? 1, lift: o.lift ?? 0.2, droopK: o.droopK, spread: (o.spread ?? 0.12) * Math.sign(dir.x || 1), stiff: o.stiff || 70, phase: o.phase });
    this.sway(o.name + 'b', o.name, mid, { axis, az: o.az, amp: (o.amp ?? 1) * 1.2, lift: (o.lift ?? 0.2) * 0.8, droopK: o.droopK, stiff: (o.stiff || 70) * 0.8, phase: (o.phase ?? 0) + 1 });
    const up = o.up || V(0, 1, 0).addScaledVector(dir, -0.5);
    return this.frond({ ...o, pts, up, w: this.chainW([o.name, o.name + 'b'], [0.25, 0.7]) });
  }

  /** Thick petal on a radial bone. */
  petal(o) {
    const at = V(o.at), dir = V(Math.sin(o.az), 0, Math.cos(o.az)), L = o.len;
    const pts = o.path.map(([r, y]) => at.clone().addScaledVector(dir, r * L).add(V(0, y * L, 0)));
    const axis = V(dir.z, 0, -dir.x);
    this.sway(o.name, o.parent, pts[0], { axis, az: o.az, amp: o.amp ?? 0.25, lift: o.lift ?? 0.1, droopK: o.droopK ?? 0.5, stiff: 90, damp: 10, phase: o.phase, grow: 0.02 });
    const sp = spineOf(pts, [0, 1, 0]), W = o.width, seed = o.seed ?? this.rand();
    const prof = o.prof || ((t) => 0.18 + 0.82 * Math.pow(Math.sin(Math.PI * Math.min(1, 0.08 + t * 0.92)), 0.6));
    this.G.blade(sp, (t) => W * prof(t), (t) => (o.thick || 0.012) * (0.4 + 0.6 * Math.sin(Math.PI * Math.min(0.97, t + 0.03))), {
      mat: MAT.petal, nu: o.nu || 14, nv: o.nv || 12, seed, wAt: this.chainW([o.parent, o.name], [0, 0.25]),
      lift: (x, t, w) => (o.cup ?? -0.25) * w * x * x + (o.tilt || 0) * w * x * smooth(0, 0.4, t) + (o.wave || 0) * Math.sin(x * 5 + seed * 6) * t,
      aoAt: (x, t, y) => lerp(0.6, 1, smooth(0, 0.4, t)) * (y < 0 ? 0.85 : 1),
    });
  }
  /** Surface of revolution about a vertical axis. prof(t) -> [r, y]. */
  lathe(at, prof, o) {
    const c = V(at);
    this.G.grid(o.nu || 16, o.nv || 8, (u, v) => { const [r, y] = prof(v, u); const a = u * TAU; return V(c.x + Math.sin(a) * r, c.y + y, c.z + Math.cos(a) * r); }, { wrap: true, ...o, uv: o.uv || ((u, v) => [u, v, 1, 0, o.ex || 0]) });
  }

}

// ---------------------------------------------------------------- shading
const PAL_KEYS = ['skin', 'skin2', 'spot', 'ink', 'iris', 'iris2', 'iris3', 'pupil', 'mouth', 'tongue', 'leaf', 'leaf2', 'leaf3', 'bloom', 'bloom2', 'bloom3', 'ear', 'trunk', 'crown', 'claw', 'glow', 'spot2'];
const C = (k) => `uC[${PAL_KEYS.indexOf(k)}]`;

const HEAD = /* glsl */`
uniform vec3 uC[${PAL_KEYS.length}];
uniform vec4 uX; // plant glow, wink, mouth shut, unused
${PAL_KEYS.map((k, i) => `#define C_${k} uC[${i}]`).join('\n')}
float gPx = .002;
float fl(float d){ return 1.-smoothstep(-gPx, gPx, d); }
float smx(float a, float b, float k){ return -cSmin(-a, -b, k); }
float el(vec2 p, vec2 r){ return cEll(p, max(r, vec2(1e-4))); }
float taper(vec2 p, vec2 a, vec2 b, float w, float bend){
  vec2 ba=b-a; float L=max(length(ba),1e-5); vec2 d=ba/L; vec2 q=vec2(dot(p-a,d), dot(p-a,vec2(-d.y,d.x)));
  float t=clamp(q.x/L,0.,1.); q.y-=bend*4.*t*(1.-t);
  return length(vec2(q.x-t*L,q.y))-w*pow(max(sin(3.14159*t),0.),.6);
}
float arcS(vec2 e, float w, float h, float th){
  float s=h<0.?-1.:1.; float H=abs(h); vec2 p=vec2(abs(e.x),e.y*s);
  float R=(w*w+H*H)/(2.*H); vec2 c=vec2(0.,H-R); vec2 v=p-c;
  float d=(v.x*(R-H) > v.y*w) ? length(p-vec2(w,0.)) : abs(length(v)-R);
  return d-th*(1.-.4*clamp(p.x/w,0.,1.));
}
float polyE(vec2 p, vec2 a, vec2 b, inout float d, inout float s){
  vec2 e=b-a, w=p-a; vec2 q=w-e*clamp(dot(w,e)/max(dot(e,e),1e-9),0.,1.); d=min(d,dot(q,q));
  bvec3 c=bvec3(p.y>=a.y,p.y<b.y,e.x*w.y>e.y*w.x); if(all(c)||all(not(c))) s=-s; return 0.;
}
float fang(vec2 p, float w, float h){ // hangs down from y=0
  float t=clamp(-p.y/h,0.,1.); float hw=w*pow(1.-t,.75);
  return max(max((abs(p.x)-hw)*.85, -p.y-h), p.y-.02);
}
`;
void C;

function polyCode(poly, round) {
  return `d=1e9; s=1.; ${poly.map((p, i) => `polyE(e,${v2(p)},${v2(poly[(i + 1) % poly.length])},d,s);`).join('')} d=s*sqrt(d)-${f(round)};`;
}

function spotsCode(K) {
  let out = '';
  for (const S of K.spots) {
    const src = S.mirror ? 'q' : 'p', gate = S.on === 'head' ? '&& isHead>.5' : S.on === 'body' ? '&& isHead<.5' : '';
    const colr = S.kind === 1 ? 'C_ear' : S.kind === 2 ? 'C_spot2' : 'C_spot';
    out += `{ vec3 o=${src}-${v3(S.at)}; if(dot(o,o)<${f((S.ext + S.depth) ** 2)} ${gate}){ float z=dot(o,${v3(S.N)}); if(abs(z)<${f(S.depth)}){ vec2 e=vec2(dot(o,${v3(S.R)}),dot(o,${v3(S.U)})); float d,s; ${polyCode(S.poly, S.round)}
      ${S.kind === 1 ? `col=mix(col, C_ear*mix(1.15,.6,smoothstep(-${f(S.ext * 0.6)},0.,d)), fl(d));` : `col=mix(col, ${colr}*mix(.94,1.06,smoothstep(0.,-${f(S.ext * 0.5)},d)), fl(d));`} } } }\n`;
  }
  return out;
}
function strokesCode(K) {
  return (K.strokes || []).map((S) => {
    const R = Math.max(Math.hypot(...S.a), Math.hypot(...S.b)) + Math.abs(S.bend) + S.w + S.depth;
    return `{ vec3 o=${S.mirror ? 'q' : 'p'}-${v3(S.at)}; if(dot(o,o)<${f(R * R)} && abs(dot(o,${v3(S.N)}))<${f(S.depth)}){ vec2 e=vec2(dot(o,${v3(S.R)}),dot(o,${v3(S.U)}));
      col=mix(col, ${S.kind === 1 ? 'C_spot*.55' : S.kind === 2 ? 'C_skin2*.62' : 'C_ink'}, fl(taper(e,${v2(S.a)},${v2(S.b)},${f(S.w)},${f(S.bend)}))*${f(S.alpha)}); } }`;
  }).join('\n');
}

function eyeCode(E) {
  const w = E.w, h = E.h, S = E.scale || 1;
  // All eye math in a normalized frame where the eye is about 0.1 wide.
  const k = w / 0.05;
  const H = h / k, W = 0.05;
  const g = (key, d) => f(E[key] ?? d);
  return /* glsl */`{
  vec3 o=q-${v3(E.at)}; float z=dot(o,${v3(E.N)});
  vec2 e0=vec2(dot(o,${v3(E.R)}),dot(o,${v3(E.U)}))/${f(k * S)};
  if(abs(z)<${f(E.depth || w * 1.6)} && dot(e0,e0)<.016){
    float px0=gPx; gPx=px0/${f(k * S)};
    const float W=${f(W)}, H=${f(H)};
    vec2 bq=(e0-vec2(.012,-H-.022))/vec2(.04,.02); col=mix(col, vec3(1.,.32,.36), exp(-dot(bq,bq))*uFace.y*.45);
    float happy=uEye.z, hurt=uEye.w, special=max(happy,hurt);
    float blink=max(uEye.x, max(smoothstep(0.,.6,special), side>0.?uX.y:0.));
    float angry=uEye.y, wide=uEye2.z;
    vec2 e=cRot(${g('tilt', 0)})*e0/(1.+.08*wide);
    ${E.shape}
    float ux=clamp(e.x/W,-1.2,1.2), bow=max(1.-ux*ux,0.);
    float closeY=${g('closeY', -0.45)}*H;
    float lidTop=mix(mix(H*${g('lidTop', 1.25)}, H*${g('angryAt', 0.3)}, angry), closeY, blink) + wide*H*.2;
    float lid=e.y-(lidTop + (angry*${g('angrySlope', 0.55)}+${g('lidSlope', 0)})*e.x*(1.-blink) - bow*H*mix(-.12,.14,blink));
    float low=-(e.y-mix(-H*1.3, closeY, blink*blink) - angry*H*.12*(1.-blink) + bow*H*.14*blink);
    float ap=max(shape, max(lid, low));
    float show=1.-smoothstep(.86,.98,blink);
    float lw=mix(${g('line0', 0.0028)}, ${g('line1', 0.0062)}, smoothstep(-H*.6,H*.7,e.y));
    lw=max(lw, (1.-smoothstep(0.,.006,abs(lid-ap)))*mix(.004,.0075,max(angry,blink)));
    float outer=fl(ap-lw)*show;
    ${E.lash || ''}
    float inner=fl(ap)*show;
    vec3 ec=vec3(.97,.97,1.);
    ec*=mix(vec3(.72,.74,.86), vec3(1.), smoothstep(0.,.02,-max(lid, e.y>0.?shape:-1.)));
    vec2 ip=e-${v2(E.irisAt || [0, 0])}-vec2(uEye2.x*side,uEye2.y)*vec2(.008,.006);
    vec2 ir=${v2(E.irisR)}*(1.-.16*wide-.05*angry);
    float id=el(ip,ir), gy=ip.y/ir.y;
    vec3 ic=mix(C_iris2,C_iris,smoothstep(-.75,-.2,gy+ip.x*ip.x/ir.x*6.));
    ic=mix(ic,C_iris3,smoothstep(.05,.8,gy));
    ic+=C_iris2*.18*fl(el(ip-vec2(0.,-ir.y*.55),ir*vec2(.55,.2)));
    ic=mix(ic,C_iris3*.55,smoothstep(-.006,-.0015,id)*.85);
    ec=mix(ec,ic,fl(id));
    vec2 pp=ip-${v2(E.pupilAt || [0, 0.004])};
    float pd=el(pp, ${v2(E.pupilR)}*uEye2.w*(1.-.25*wide));
    ${E.whitePupil ? `ec=mix(ec,C_iris3*.6,fl(pd-.0022)*.7); ec=mix(ec,C_pupil,fl(pd)); gGlint=fl(pd)*inner*.5;` : `ec=mix(ec,C_pupil,fl(pd));`}
    vec2 hp=vec2(ip.x*side,ip.y);
    float gl=fl(el(hp-${v2(E.glintAt || [0.012, 0.022])}+vec2(0.,angry*.01), ${v2(E.glintR || [0.007, 0.008])}));
    ${E.glint2 === false ? '' : `gl=max(gl, fl(length(hp-vec2(-ir.x*.45,-ir.y*.5))-.0032)*.85);`}
    ec=mix(ec,vec3(1.),gl); gGlint=max(gGlint,gl*inner);
    col=mix(col,C_ink,outer); col=mix(col,ec,inner); gEye=max(inner,outer*.6);
    float closed=smoothstep(.75,.95,blink)*(1.-smoothstep(.3,.7,special));
    float sp=fl(arcS(e-vec2(0.,closeY),W*.95,-.008,.0048))*closed;
    float R=W*.78;
    if(happy>.01) sp=max(sp, fl(arcS(e0-vec2(0.,-.016),R,.03,.0078))*smoothstep(.4,.8,happy));
    if(hurt>.01){ vec2 c=vec2(-R*.8,0.); sp=max(sp, fl(min(cSeg(e0,c,vec2(R*.85,R*.75)),cSeg(e0,c,vec2(R*.85,-R*.7)))-.0068)*smoothstep(.4,.8,hurt)); }
    col=mix(col,C_ink,sp); gEye=max(gEye,sp*.6);
    gPx=px0;
  }
}`;
}

// Mouth line shared by the shader and the chin weights.
const mouthLine = (M, t) => M.y + (M.smile || 0) * t * t + (M.curl || 0) * t ** 6 - (M.beak || 0) * (1 - smooth(0, M.beakW || 0.25, t));
const mouthT = (M, x, z) => Math.atan2(Math.abs(x) / M.rx, (z - M.cz) / M.rz) / M.ang;

function mouthCode(M) {
  const R = M.ang * (M.rx + M.rz) * 0.5, g = (k, d) => f(M[k] ?? d);
  const teeth = (M.teeth || []).map(([t, w, h, lower, ext]) => {
    const x = f(t * R);
    if (lower) return `{ vec2 tp=vec2(mx-${x}, bot-y); float td=fang(tp,${f(w)},${f(h)}*min(1.,op*2.5)); mc=mix(mc,vec3(.96,.95,.9)*mix(.8,1.,smoothstep(0.,.01,-tp.y)),fl(td)); }`;
    return `{ vec2 tp=vec2(mx-${x}, y-top); float td=fang(tp,${f(w)},${f(h)}${ext ? '' : '*min(1.,op*2.5)'}); mc=mix(mc,vec3(.96,.95,.9)*mix(.78,1.,smoothstep(0.,.012,-tp.y)),fl(td)); ${ext ? `ext=min(ext,max(td,y-line));` : ''} }`;
  }).join('\n');
  return /* glsl */`{
  vec2 hz=vec2(abs(p.x)/${f(M.rx)}, (p.z-${f(M.cz)})/${f(M.rz)});
  float t=atan(hz.x,hz.y+1e-6)/${f(M.ang)}; const float R=${f(R)};
  float mx=t*R, y=p.y;
  if(t<1.25 && abs(y-${f(M.y)})<${f(M.open * 1.6 + 0.08)}){
    float angry=uEye.y, tc=min(t,1.), t2=tc*tc;
    float op=clamp(max(uFace.x, ${g('rest', 0)}*(1.-.75*uX.z)),0.,1.3);
    float sm=${g('smile', 0.02)}*(1.-angry*${g('frown', 0.7)}+uEye.z*.3);
    float line=${f(M.y)}+sm*t2+${g('curl', 0)}*t2*t2*t2*(1.-angry*.6)-${g('beak', 0)}*(1.-smoothstep(0.,${g('beakW', 0.25)},tc));
    float narrow=mix(1.,${g('narrow', 0.8)},clamp(op,0.,1.)*(1.-${g('rest', 0)}));
    float u=t/narrow, prof=pow(max(1.-u*u,0.),${g('prof', 0.55)});
    float H=${f(M.open)}*op;
    float top=line+H*${g('rise', 0.15)}*prof, bot=line-H*prof;
    float inD=max(max(y-top,bot-y),(u-1.)*R);
    float ok=smoothstep(.02,.12,op);
    float lw=${g('line', 0.0042)}*(1.-.55*smoothstep(.7,1.,tc));
    float edge=t>1.? length(vec2((t-1.)*R,y-line)) : abs(y-line);
    float ext=1.;
    float v=clamp((top-y)/max(top-bot,1e-3),0.,1.);
    vec3 mc=mix(C_mouth*.55,C_mouth*1.25,v);
    mc*=mix(1.,.6,smoothstep(.55,1.,u));
    float tg=el(vec2(mx, y-(${f(M.y)}-H*${g('tongueY', 0.95)})), vec2(R*narrow*${g('tongueW', 0.72)}, H*${g('tongueH', 0.62)}+.002));
    vec3 tcol=mix(C_tongue, C_tongue*vec3(.82,.62,.68), smoothstep(-.03,0.,tg));
    tcol*=1.-.12*fl(max(mx-.0025, abs(y-(${f(M.y)}-H*.6))-H*.2));
    mc=mix(mc,tcol,fl(tg));
    mc=mix(mc,C_mouth*.4,smoothstep(.7,1.,u)*.6);
    mc*=mix(.72,1.,smoothstep(0.,.018,top-y));
    ${teeth}
    col*=1.-.14*ok*(1.-smoothstep(0.,.02,inD))*step(y,line);
    float fill=fl(inD)*ok;
    col=mix(col,mc,fill); gIn=fill;
    float ln=max(fl(edge-lw)*(u<1.?1.-ok:1.), fl(abs(inD)-lw*.9)*ok);
    col=mix(col,C_ink*1.3+C_skin2*.04,ln*.95);
    if(ext<1.){ col=mix(col,C_ink,fl(ext-lw*.7)*(1.-fill)); col=mix(col,vec3(.96,.95,.9),fl(ext)); gIn=max(gIn,fl(ext)*.7); }
    ${M.nose ? `{ vec2 np=vec2(mx-${f(M.nose[0])}, y-${f(M.y + M.nose[1])}-op*.006); np=cRot(${f(M.nose[4] ?? 0.5)})*np; col=mix(col,C_ink,fl(el(np,${v2(M.nose[2], M.nose[3])}))*.9); }` : ''}
  }
}`;
}

// GLSL distance to the head surface as it was before the mouth was carved.
function outerCode(prims) {
  let s = 'float sEll(vec3 q, vec3 r){ float k0=length(q/r), k1=length(q/(r*r)); return k1<1e-6?-min(r.x,min(r.y,r.z)):k0*(k0-1.)/k1; }\n';
  s += 'float sBox(vec3 q, vec3 r, float k){ vec3 e=abs(q)-r+k; return length(max(e,0.))+min(max(e.x,max(e.y,e.z)),0.)-k; }\n';
  s += 'float outerD(vec3 p){ float d=1e3;\n';
  for (const P of prims) s += `d=cSmin(d, ${P.type === 2 ? `sBox(p-${v3(P.a)},${v3(P.r)},${f(P.round)})` : `sEll(p-${v3(P.a)},${v3(P.r)})`}, ${f(Math.max(P.k, 1e-4))});\n`;
  return s + 'return d; }\n';
}

function mawCode(M) {
  const g = (k, d) => f(M[k] ?? d);
  return `{
  vec2 hz=vec2(abs(p.x)/${f(M.rx)}, (p.z-${f(M.cz)})/${f(M.rz)});
  float t=atan(hz.x,hz.y+1e-6)/${f(M.ang)}, y=p.y;
  if(abs(y-${f(M.y - M.gap / 2)})<${f(M.gap + 0.1)} && p.z>${f(M.cz - 0.05)}){
    float tc=min(t,1.), t2=tc*tc;
    float top=${f(M.y)}+${g('smile', 0.03)}*t2+${g('curl', 0)}*t2*t2*t2-${g('beak', 0)}*(1.-smoothstep(0.,${g('beakW', 0.35)},tc));
    float gap=max(${f(M.gap)}*pow(max(1.-t2,0.),${g('prof', 0.6)}),.012);
    float band=max(max(y-top, top-gap-y), (t-1.)*.3);
    float dep=-outerD(p);
    float inM=fl(min(max(band-.03, .008-dep), band+.012));
    float v=clamp((top-y)/gap,0.,1.);
    vec3 mc=mix(C_mouth*.75,C_mouth*1.25,smoothstep(0.,1.,v))*mix(1.,.62,smoothstep(.02,.14,dep));
    mc=mix(mc,C_mouth*.7,smoothstep(.6,1.,t)*.5);
    col=mix(col,C_ink,fl(max(band-.03, abs(dep-.006)-.0025))*.45*(1.-inM));
    col=mix(col,mc,inM); gIn=inM*.9;
    ${M.nose ? `{ float R=${f(M.ang * (M.rx + M.rz) * 0.5)}; vec2 np=vec2(t*R-${f(M.nose[0])}, y-${f(M.y + M.nose[1])}); np=cRot(${f(M.nose[4] ?? 0.5)})*np; col=mix(col,C_ink,fl(el(np,${v2(M.nose[2], M.nose[3])}))*.9*(1.-inM)); }` : ''}
  }
}`;
}

function plantCode(K) {
  const P = K.plant || {};
  return /* glsl */`
  vec2 uv=vP0.xy; float fa=vP0.z, seed=vP0.w, ex=vP1.x, ex2=vP1.y;
  float x=uv.x*2.-1., ax=abs(x), t=uv.y;
  float glowK=0.;
  if(mat<1.5){ col=C_claw*mix(.86,1.04,smoothstep(0.,.6,t)); gSpec=.15; }
  else if(mat<2.5){ // bulb lobe
    col=mix(C_leaf2,C_leaf,smoothstep(.05,.6,t)); col=mix(col,C_leaf3,smoothstep(.55,1.,t)*.7);
    col*=.97+.06*seed;
    float seam=(1.-smoothstep(0.,.22,ex2))*smoothstep(.05,.25,t);
    col=mix(col,C_leaf2*.75,seam*.55);
    col=mix(col,C_leaf2*.55,fl(ex2-.025)*smoothstep(.1,.3,t)*.5);
    col*=1.+.06*ex2*smoothstep(.2,.6,t);
    col*=1.-.025*smoothstep(.5,1.,sin(x*11.+seed*9.+t*2.))*smoothstep(.2,.5,t);
    glowK=.1+smoothstep(.3,1.,t)*.45+seam*.7;
    if(ex>.5){ col=mix(C_leaf,C_leaf3,.55+.35*t); glowK=.6; }
  }
  else if(mat<3.5){ // frond
    col=mix(C_leaf2,C_leaf,smoothstep(0.,.45,t)); col=mix(col,C_leaf3,clamp(smoothstep(.4,1.,t)*.6+ex2*.35,0.,1.));
    col*=.92+.14*seed;
    float lx=abs(ex*2.-1.);
    col*=mix(1.06,.84,smoothstep(.3,1.,lx)*step(.001,ex2));
    col=mix(col,C_leaf2*.7,fl(lx-.09)*smoothstep(.1,.5,ex2)*.3);
    float rib=fl(ax-mix(.07,.015,t));
    col=mix(col,C_leaf2*.55,rib*.8);
    col=mix(col,C_leaf3*1.1,fl(abs(ax-mix(.11,.04,t))-.02)*.35*(1.-rib));
    if(fa<.5) col=mix(col,C_leaf2*1.15,.45)*vec3(.95,1.,.9);
    float vb=abs(fract((t-ax*.32)*7.)-.5);
    col=mix(col,C_leaf2*.7,(1.-smoothstep(.03,.08,vb))*smoothstep(.08,.2,ax)*(1.-smoothstep(.45,.7,ax))*.35);
    glowK=rib*.9+ex2*.35;
  }
  else if(mat<4.5){ // petal
    col=mix(C_bloom2,C_bloom,smoothstep(.05,.5,t)); col=mix(col,C_bloom3,smoothstep(.5,1.,t)*.6+smoothstep(.6,1.,ax)*.25);
    col*=1.-.07*smoothstep(.3,1.,sin(x*16.+t*3.+seed*7.))*(1.-smoothstep(.3,.9,t));
    col=mix(col,C_bloom2*.8,fl(ax-.03*(1.-t))*.5);
    ${P.petalSpots || ''}
    if(fa<.5) col=mix(col,C_bloom2,.35);
    glowK=(1.-smoothstep(0.,.7,t))*.8;
  }
  else if(mat<5.5){ // trunk
    col=C_trunk*mix(.8,1.08,smoothstep(0.,.8,t));
    float zz=abs(fract(uv.x*${f(P.zig || 12)})-.5)*2.;
    float row=fract(t*${f(P.rows || 5)}+zz*.28);
    col*=mix(.86,1.05,row);
    col=mix(col,C_trunk*.38,fl((abs(row-.5)-.5)*-1.*.1-.006)*.9);
    glowK=fl(abs(row-.5)*-1.*.1+.05-.006)*.8;
  }
  else if(mat<6.5){ // crown
    col=mix(C_crown*vec3(.95,.7,.45),C_crown,smoothstep(0.,.7,t));
    if(ex>.5) col=mix(C_spot2, C_crown, smoothstep(.3,1.,t)*.6);
    gSpec=.1; glowK=1.;
  }
  else if(mat>7.5){ // tongue
    float a=uv.x*6.2832, fz=cos(a);
    col=C_tongue*mix(.7,1.05,smoothstep(-.6,.7,fz))*mix(.82,1.04,smoothstep(.2,.7,t));
    gIn=.8;
  }
  else { // bud petal
    col=mix(C_bloom2,C_bloom,smoothstep(0.,.5,t)); col=mix(col,C_bloom3,smoothstep(.5,1.,t)*.75);
    col*=.97+.06*seed;
    col*=1.-.04*smoothstep(.4,1.,sin(x*13.+seed*8.))*(1.-smoothstep(.4,1.,t));
    glowK=.1+smoothstep(.3,1.,t)*.45+smoothstep(.75,1.,ax)*.5;
    if(ex>.5){ col=mix(col,C_bloom2,.3); col=mix(col,C_bloom2*.75,(1.-smoothstep(0.,.25,ex2))*.5); }
    else {
      col=mix(col,C_bloom2*.75,smoothstep(.93,1.,ax)*.5);
      col=mix(col,C_bloom3*1.06,smoothstep(.7,.92,ax)*(1.-smoothstep(.93,1.,ax))*.4);
    }
  }
  if(mat>1.5 && mat<7.5 && uX.x>.01){ float gk=uX.x*glowK*(.7+.3*sin(uFace.w*8.-t*7.)); col=mix(col,C_glow,clamp(gk*.45,0.,.55)); gGlow=gk*.55; }
`;
}

function fragCode(K) {
  const B = K.skin || {};
  return /* glsl */`
  gPx=clamp(length(fwidth(p))*.55, 2e-4, .01); gSpec=0.; gGlow=0.;
  float mat=floor(vAux.z*16.+.5);
  if(mat<.5){
    float isHead=vP0.x, ny=vP0.y*2.-1.;
    col=mix(C_skin2,C_skin,smoothstep(-.9,.5,ny)*.75+.25*smoothstep(${f(B.lo ?? 0)},${f(B.hi ?? 0.7)},p.y));
    ${spotsCode(K)}
    ${K.extraGlsl}
    ${K.M?.maw ? mawCode(K.M) : ''}
    if(isHead>.5){ ${strokesCode(K)} ${K.M && !K.M.maw ? mouthCode(K.M) : ''} ${K.E ? eyeCode(K.E) : ''} ${K.faceGlsl} }
  } else { ${plantCode(K)} }`;
}

// ---------------------------------------------------------------- geometry merge
// The baker only blends weights along one bone chain, which tears where the cheeks meet the
// shoulders. Diffusing the weights over the surface closes those seams.
// `fold(i, W, row, slot)` reassigns weights per vertex; `jaw(i)` is the chin share of the head weight.
function relaxWeights(n, idx, si, sw, iters, lock, { hi, ci, fold, jaw, parent, need }) {
  const used = [], slot = new Map();
  const add = (b) => { if (!slot.has(b)) { slot.set(b, used.length); used.push(b); } };
  for (let i = 0; i < n * 4; i++) if (sw[i]) add(si[i]);
  need.forEach(add);
  const nb = used.length, W = new Float32Array(n * nb), T = new Float32Array(n * nb);
  for (let i = 0; i < n; i++) for (let k = 0; k < 4; k++) if (sw[i * 4 + k]) W[i * nb + slot.get(si[i * 4 + k])] += sw[i * 4 + k] / 255;
  const deg = new Float32Array(n);
  for (let i = 0; i < idx.length; i++) deg[idx[i]] += 2;
  const diffuse = (count) => {
    for (let it = 0; it < count; it++) {
      T.fill(0);
      for (let i = 0; i < idx.length; i += 3) for (let e = 0; e < 3; e++) {
        const a = idx[i + e] * nb, b = idx[i + ((e + 1) % 3)] * nb;
        for (let j = 0; j < nb; j++) { T[a + j] += W[b + j]; T[b + j] += W[a + j]; }
      }
      for (let i = 0; i < n; i++) { const d = deg[i]; if (!d) continue; const k = 0.6 * (1 - lock[i]); for (let j = i * nb; j < i * nb + nb; j++) W[j] += (T[j] / d - W[j]) * k; }
    }
  };
  diffuse(iters);
  for (let i = 0; i < n; i++) fold(i, W, i * nb, slot);
  diffuse(6);
  const hs = slot.get(hi), order = [], val = new Float32Array(nb + 1);
  const par = used.map((b) => { let p = parent[b]; while (p >= 0 && !slot.has(p)) p = parent[p]; return p >= 0 ? slot.get(p) : -1; });
  par.push(hs);
  const depth = (j) => { let d = 0; for (let p = par[j]; p !== undefined && p >= 0; p = par[p]) d++; return d; };
  const byDepth = [...Array(nb + 1).keys()].sort((a, b) => depth(b) - depth(a));
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < nb; j++) val[j] = W[i * nb + j];
    val[nb] = 0;
    if (hs !== undefined && val[hs] > 0) { const c = val[hs] * jaw(i); val[hs] -= c; val[nb] = c; }
    // Fade weak influences into their parent so that dropping them later is invisible.
    for (const j of byDepth) if (par[j] >= 0 && val[j] > 0 && val[j] < 0.12) { const v = val[j] * (1 - smooth(0.03, 0.12, val[j])); val[j] -= v; val[par[j]] += v; }
    order.length = 0; for (let j = 0; j <= nb; j++) if (val[j] > 0.001) order.push(j);
    order.sort((a, b) => val[b] - val[a]);
    for (let k = order.length - 1; k >= 4; k--) { // hand any remainder to the nearest kept ancestor
      const j = order[k]; let p = par[j]; while (p >= 0 && order.indexOf(p) >= 4 || (p >= 0 && order.indexOf(p) < 0)) p = par[p];
      val[p >= 0 ? p : order[0]] += val[j]; val[j] = 0;
    }
    const cap = Math.min(order.length, 4);
    let tot = 0; for (let k = 0; k < cap; k++) tot += val[order[k]];
    let acc = 0;
    for (let k = 0; k < 4; k++) {
      const on = k < cap, v = on ? Math.round((val[order[k]] / tot) * 255) : 0;
      si[i * 4 + k] = on ? (order[k] === nb ? ci : used[order[k]]) : 0; sw[i * 4 + k] = v; acc += v;
    }
    sw[i * 4] = clamp(sw[i * 4] + 255 - acc, 0, 255);
  }
}

function merge(geo, K, bones) {
  if (geo.userData.saur) return geo.userData.saur;
  const G = K.G, A = geo.attributes, n0 = A.position.count, n1 = G.count, n = n0 + n1;
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), aux = new Uint8Array(n * 4), p0 = new Uint8Array(n * 4), p1 = new Uint8Array(n * 4), si = new Uint8Array(n * 4), sw = new Uint8Array(n * 4);
  pos.set(A.position.array); nor.set(A.normal.array); si.set(A.skinIndex.array); sw.set(A.skinWeight.array);
  const b8 = (v) => Math.round(clamp(v, 0, 1) * 255);
  const headSet = new Set(['head', 'chin', ...K.ears.map((e) => e.name)].map((k) => K.bi(k)).filter((k) => k !== undefined));
  const hi = K.bi('head'), ci = K.bi('chin'), M = K.M;
  const occ = K.occluders || [];
  const lock = new Float32Array(n0), feet = new Map(K.legs.map((L) => [K.bi(L.lo), L]));
  const footOf = new Map(K.legs.map((L) => [K.bi(L.ft), L]));
  for (let i = 0; i < n0; i++) {
    const y = pos[i * 3 + 1], b = si[i * 4], L = feet.get(b) || footOf.get(b);
    lock[i] = 1 - smooth(0.02, 0.07, y);
    if (L && y < 0.04) { si[i * 4] = K.bi(L.ft); sw[i * 4] = 255; sw[i * 4 + 1] = sw[i * 4 + 2] = sw[i * 4 + 3] = 0; }
  }
  const hw0 = new Float32Array(n0);
  for (let i = 0; i < n0; i++) for (let k = 0; k < 4; k++) if (headSet.has(si[i * 4 + k])) hw0[i] += sw[i * 4 + k] / 255;
  if (M?.maw) for (let i = 0; i < n0; i++) { // keep the whole mouth on the head
    const x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2];
    if (z > M.cz && hw0[i] > 0.2 && mouthT(M, x, z) < 1.1 && y < M.top(1) + 0.04 && y > M.top(0) - M.gap - 0.05) {
      si[i * 4] = hi; sw[i * 4] = 255; sw[i * 4 + 1] = sw[i * 4 + 2] = sw[i * 4 + 3] = 0; hw0[i] = 1;
    }
  }
  const chinLow = K.H.c[1] + K.H.jaw[0][1] - K.H.jaw[1][1];
  const jaw = (i) => {
    if (!M) return 0;
    const x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2];
    const t = mouthT(M, x, z), line = mouthLine(M, Math.min(t, 1));
    if (M.maw) {
      const g = M.gapAt(Math.min(t, 1)), mid = line - g / 2, bw = Math.max(0.006, Math.min(g * 0.3, 0.02)) + smooth(0.8, 1.3, t) * 0.05;
      return smooth(mid + bw, mid - bw, y) * smooth(M.hinge.z - 0.08, M.hinge.z + 0.08, z);
    }
    return smooth(line + 0.004, line - M.open * (M.band ?? 0.8), y) * (1 - smooth(0.7, 1.4, t)) * smooth(chinLow - 0.06, chinLow + 0.04, y);
  };
  // Keep the number of competing influences low so four slots are enough.
  const hipsI = K.bi('hips'), chestI = K.bi('chest');
  const legs = K.legs.map((L) => ({ ...L, u: K.bi(L.up), l: K.bi(L.lo), f: K.bi(L.ft), hip: K.bpos(L.up), knee: K.bpos(L.lo), foot: K.bpos(L.ft) }));
  const midZ = (legs.find((L) => L.front).hip.z + legs.find((L) => !L.front).hip.z) / 2;
  const fold = (i, W, r, slot) => {
    const x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2];
    const move = (a, b, k) => { const A = slot.get(a), B = slot.get(b); if (A === undefined || B === undefined || k <= 0) return; const v = W[r + A] * Math.min(1, k); W[r + A] -= v; W[r + B] += v; };
    for (const L of legs) {
      if (Math.sign(x) !== L.sg && Math.abs(x) > 0.02) { for (const b of [L.u, L.l, L.f]) move(b, L.front ? chestI : hipsI, smooth(0.02, 0.06, Math.abs(x))); }
      move(L.u, L.l, 1 - smooth(L.foot.y + 0.02, L.foot.y + 0.09, y));
      move(L.f, L.l, smooth(L.foot.y + 0.01, L.foot.y + 0.08, y));
      move(L.l, L.u, smooth(L.knee.y - 0.02, L.knee.y + 0.06, y));
      const away = L.front ? midZ - z : z - midZ; // toward the other pair of legs
      const k = smooth(-0.12, 0.03, away) * smooth(0.03, 0.16, y);
      for (const b of [L.u, L.l, L.f]) move(b, L.front ? chestI : hipsI, k);
      move(L.u, L.front ? chestI : hipsI, (1 - smooth(0.02, 0.12, Math.abs(x))) * smooth(0.06, 0.16, y));
    }
    move(hi, chestI, 1 - smooth(chinLow - 0.12, chinLow, y));
    move(hipsI, chestI, smooth(midZ + 0.08, midZ + 0.2, z));
    move(chestI, hipsI, smooth(midZ - 0.1, midZ - 0.22, z));
  };
  relaxWeights(n0, geo.index.array, si, sw, K.spec.relax ?? 16, lock, { hi, ci, fold, jaw, parent: K.S.bones.map((b) => b.parent), need: [hipsI, chestI, hi, ...legs.flatMap((L) => [L.u, L.l, L.f])] });
  for (let i = 0; i < n0; i++) {
    const x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2];
    const hw = hw0[i]; let ao = A.aAux.array[i * 4] / 255;
    for (const o of occ) { const d = Math.hypot(x - o[0], y - o[1], z - o[2]); ao *= lerp(o[4] ?? 0.6, 1, smooth(o[3] * 0.6, o[3] * 1.25, d)); }
    aux[i * 4] = b8(ao); aux[i * 4 + 1] = 0; aux[i * 4 + 2] = 0;
    p0[i * 4] = b8(hw); p0[i * 4 + 1] = b8(nor[i * 3 + 1] * 0.5 + 0.5);
  }
  pos.set(G.p, n0 * 3); nor.set(G.n, n0 * 3);
  for (let i = 0; i < n1; i++) {
    const j = n0 + i, d = G.d, o = i * 8;
    aux[j * 4] = b8(d[o + 7]); aux[j * 4 + 2] = Math.round((d[o] / 16) * 255);
    p0[j * 4] = b8(d[o + 1]); p0[j * 4 + 1] = b8(d[o + 2]); p0[j * 4 + 2] = b8(d[o + 3]); p0[j * 4 + 3] = b8(d[o + 4]);
    p1[j * 4] = b8(d[o + 5]); p1[j * 4 + 1] = b8(d[o + 6]);
    let acc = 0; const w = G.w[i];
    for (let k = 0; k < 4; k++) if (w[k]) { si[j * 4 + k] = w[k][0]; const v = Math.round(w[k][1] * 255); sw[j * 4 + k] = v; acc += v; }
    sw[j * 4] = clamp(sw[j * 4] + 255 - acc, 0, 255);
  }
  const I0 = geo.index.array, idx = new Uint16Array(I0.length + G.i.length); idx.set(I0);
  for (let i = 0; i < G.i.length; i++) idx[I0.length + i] = G.i[i] + n0;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  g.setAttribute('aAux', new THREE.BufferAttribute(aux, 4, true)); g.setAttribute('aP0', new THREE.BufferAttribute(p0, 4, true)); g.setAttribute('aP1', new THREE.BufferAttribute(p1, 4, true));
  g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4, true));
  g.setIndex(new THREE.BufferAttribute(idx, 1)); g.computeBoundingBox(); g.computeBoundingSphere();
  void bones;
  geo.userData.saur = g;
  return g;
}

// ---------------------------------------------------------------- animation
// Semantic channels mapped onto kit channels the runtime leaves alone.
const MAP = { rear: 'aux2', lift: 'flap', spread: 'fold', rustle: 'fwL', bloom: 'aux', wink: 'fwR', shut: 'bend', chin: 'jaw' };
const pose = (o) => {
  const r = {};
  for (const k in o) {
    if (k === 'feet') { r.fyL = r.fyR = r.by = o[k]; continue; }
    r[MAP[k] || k] = o[k];
  }
  return r;
};
const ZERO = { upL: 0, upR: 0, fwL: 0, fwR: 0, bend: 0, fzL: 0, fzR: 0, tLift: 0, wag: 0, flap: 0, ear: 0, aux: 0, hp: 0, lean: 0, sq: 0, mouth: 0, hy: 0, hz: 0 };
export const K_ = (dur, keys, extra) => clip(dur, keys.map(([t, o, e]) => [t, pose(o), e]), extra);

/** Default quadruped clips; `s` tunes weight and personality. */
export function saurClips(s = {}) {
  const hop = s.hop ?? 1, rear = s.rear ?? 1, heavy = s.heavy ?? 0, slow = s.slow ?? 1, crouchY = s.crouch ?? 0.05;
  const c = (d, keys, x) => K_(d * slow, keys, x);
  const crouch = { hy: -crouchY, sq: 0.08, hp: 0.12, lift: -0.5, ear: -0.5, spread: -0.4 };
  const roar = { rear: 0.17 * rear, hp: -0.25, sq: -0.05, mouth: 1.1, angry: 0.8, lift: 0.8, spread: 0.8, bloom: 1, rustle: 1, ear: 0.6, fyL: 0.04 * rear, fzL: 0.05 };
  const wind = { hz: -0.07, hy: -crouchY, rear: 0.08, hp: 0.18, sq: 0.08, angry: 1, mouth: 0.2, lift: -0.4, spread: -0.5, ear: -0.6, twist: -0.12 };
  const strike = { hz: 0.13, z: 0.06, hy: -0.01, rear: -0.06, hp: 0.05, sq: -0.07, angry: 1, mouth: 1, fzL: 0.1, fyL: 0.05, fzR: 0.06, bz: -0.04, lift: 0.6, spread: 0.7, ear: -0.3, twist: 0.12, rustle: 0.6 };
  const follow = { ...strike, hz: 0.1, z: 0.05, fyL: 0, hp: -0.05, mouth: 0.6, sq: 0.03, lift: 0.2 };
  const inhale = { hz: -0.06, hy: -0.03, rear: 0.16 * rear, hp: -0.25, sq: 0.06, angry: 0.8, mouth: 0.25, bloom: 1.2, lift: 0.7, spread: -0.3, glow: 0.4, ear: 0.3, fx: 0.02 };
  const exhale = { hz: 0.07, hy: -0.035, rear: -0.05, hp: -0.12, sq: -0.04, angry: 1, mouth: 1.15, bloom: -0.5, lift: 0.2, spread: 1, rustle: 1, glow: 0.6, ear: -0.7, shake: 0.5, fx: 0.03, fz: 0.04 };
  const hit = { z: -0.07, hz: -0.05, rear: 0.18 * rear, hp: -0.3, hr: 0.18, hyaw: 0.2, sq: 0.08, hurt: 1, mouth: 0.7, lift: 0.7, ear: -0.9, fyL: 0.04, fzL: -0.03, shut: 0 };
  const ko = { down: 1, blink: 1, mouth: 0.3, hp: s.koHead ?? 0.2, hr: 0.22, hyaw: 0.18, side: 0.14, sq: 0.06, fx: 0.09, fz: 0.1, bz: -0.09, lift: -1, spread: 0.3, bloom: -0.6, ear: -1 };
  const land = { hy: -crouchY, sq: 0.1, happy: 1, mouth: 0.6, blush: 1, wag: 1.5, lift: -0.4, ear: -0.3 };
  const cheer = { y: 0.16 * hop, sq: -0.08, rear: 0.2, hp: -0.22, happy: 1, mouth: 1, blush: 1, feet: 0.05 * hop, fz: 0.04, bz: -0.04, lift: 0.9, spread: 0.8, bloom: 0.8, rustle: 1, wag: 1.5, ear: 0.7 };
  const guard = { hy: -crouchY * 1.2, hz: -0.03, hp: 0.2, sq: 0.07, fx: 0.04, angry: 0.9, blink: 0.25, lift: -0.6, spread: -0.8, bloom: -0.4, ear: -0.8, shut: 1 };
  const chg = { hy: -crouchY, hp: 0.1, sq: 0.05, fx: 0.04, fz: 0.03, angry: 1, glow: 0.5, shake: 0.3, lift: 0.5, spread: 0.6, bloom: 0.6, rustle: 0.4, shut: 0.6 };
  const clips = {
    intro: c(1.3, [[0, { ...crouch, sq: 0.14, blink: 1 }], [0.14, { ...crouch, angry: 0.5 }],
      [0.28, { y: 0.12 * hop, sq: -0.1, rear: 0.15, hp: -0.2, mouth: 0.8, angry: 0.5, lift: 0.8, feet: 0.04 * hop, ear: 0.5 }, 'out'],
      [0.4, { ...crouch, angry: 0.8, fx: 0.02 }, 'in'], [0.55, { ...roar, shake: 0.5 }, 'back'], [0.8, { ...roar, shake: 0.25, rear: roar.rear * 0.85 }], [0.9, { hy: -0.03, sq: 0.06, angry: 0.6, lift: -0.3 }], [1, {}]]),
    attack: c(0.75, [[0, {}], [0.3, wind, 'out'], [0.46, strike, 'snap'], [0.68, follow], [1, {}]]),
    shoot: c(1.0, [[0, {}], [0.28, inhale, 'out'], [0.4, exhale, 'snap'], [0.78, { ...exhale, hz: 0.05, shake: 0.3, bloom: -0.3 }], [1, {}]]),
    charge: c(1.1, [[0, {}], [0.25, chg, 'out'], [0.8, { ...chg, hy: -crouchY * 1.2, glow: 1, shake: 0.9, bloom: 1.3, lift: 1, spread: 1, rustle: 1, mouth: 0.4, shut: 0, hp: -0.05 }], [1, {}]]),
    hit: c(0.6, [[0, { ...hit, sq: 0.13 }], [0.2, hit, 'out'], [0.55, { hz: -0.02, hy: -0.02, hp: 0.1, angry: 0.7, blink: 0.35, lift: -0.3 }], [1, {}]], { scaled: true }),
    faint: c(1.1, [[0, hit], [0.22, { ...hit, hurt: 0.6, blink: 0.5, rear: 0.1, side: 0.12 }, 'out'], [0.45, { down: 0.3, blink: 0.7, side: -0.14, hr: -0.2, hp: 0.15, mouth: 0.4, lift: -0.5, ear: -0.6, fx: 0.03 }],
      [0.72, ko, 'in'], [0.82, { ...ko, down: 0.9, sq: 0.07 }, 'out'], [1, ko]], { hold: true }),
    guard: c(0.9, [[0, {}], [0.2, { ...guard, glow: 0.3 }, 'back'], [0.75, guard], [1, {}]]),
    happy: heavy ? c(1.4, [[0, {}], [0.15, { ...land, side: 0.1 }], [0.32, { ...cheer, y: 0.05, feet: 0, by: 0, fyL: 0.09, fyR: 0, side: -0.12, hr: -0.15 }, 'out'], [0.48, { ...land, sq: 0.12, shake: 0.6 }, 'in'],
      [0.64, { ...cheer, y: 0.05, fyL: 0, fyR: 0.09, by: 0, side: 0.12, hr: 0.15 }, 'out'], [0.8, { ...land, sq: 0.12, shake: 0.6 }, 'in'], [1, {}]])
      : c(1.4, [[0, {}], [0.12, land, 'out'], [0.3, { ...cheer, hr: -0.12 }, 'out'], [0.46, land, 'in'], [0.64, { ...cheer, hr: 0.18, spin: 0.25 }, 'out'], [0.8, land, 'in'], [1, {}]]),
    taunt: heavy ? c(1.3, [[0, {}], [0.2, { rear: 0.16, hp: -0.2, angry: 0.8, mouth: 0.6, lift: 0.6, spread: 0.6, bloom: 0.8, fyL: 0.06 }, 'out'],
      [0.34, { hy: -0.04, rear: -0.05, hp: 0.05, sq: 0.1, angry: 1, mouth: 1.1, shake: 1, lift: -0.5, rustle: 1, fzL: 0.05 }, 'in'],
      [0.5, { rear: 0.12, hp: -0.15, angry: 1, mouth: 0.8, lift: 0.5, spread: 0.6, fyR: 0.06, fzL: 0.05 }, 'out'],
      [0.64, { hy: -0.04, rear: -0.05, hp: 0.02, sq: 0.1, angry: 1, mouth: 1.15, shake: 1, lift: -0.5, rustle: 1, fz: 0.05, spread: 0.8 }, 'in'],
      [0.82, { hy: -0.02, hp: -0.08, angry: 1, mouth: 0.9, shake: 0.4, fz: 0.04, rustle: 0.6 }], [1, {}]])
      : c(1.2, [[0, {}], [0.16, { hy: -0.03, side: 0.14, hr: 0.2, hyaw: 0.15, twist: 0.2, wag: 1.5, angry: 0.4, mouth: 0.5, wink: 1, lift: 0.5, spread: 0.5, ear: 0.5, fyL: 0.05, fzL: 0.05 }, 'out'],
        [0.34, { hy: -0.01, side: -0.14, hr: -0.2, hyaw: -0.1, twist: -0.2, wag: 1.5, angry: 0.4, mouth: 0.8, wink: 1, lift: 0.2, spread: 0.6, rustle: 1, ear: 0.2 }],
        [0.52, { hy: -0.03, side: 0.14, hr: 0.2, hyaw: 0.15, twist: 0.2, wag: 1.5, angry: 0.4, mouth: 0.5, wink: 1, lift: 0.6, spread: 0.5, rustle: 1, ear: 0.5, fyR: 0.05, fzR: 0.05 }],
        [0.7, { hy: -0.01, side: -0.1, hr: -0.15, twist: -0.12, wag: 1.2, angry: 0.5, mouth: 0.8, lift: 0.3, spread: 0.5, rustle: 0.6 }], [1, {}]]),
  };
  const fast = {
    attack: c(0.55, [[0, wind], [0.3, strike, 'snap'], [0.58, follow], [1, {}]]),
    shoot: c(0.8, [[0, inhale], [0.15, exhale, 'snap'], [0.7, { ...exhale, hz: 0.05, shake: 0.3 }], [1, {}]]),
  };
  const fidgets = [
    // look around curiously
    c(2.6, [[0, {}], [0.18, { hyaw: 0.45, hr: 0.14, twist: 0.1, ear: 0.4 }], [0.42, { hyaw: 0.45, hr: 0.18, hp: -0.06, twist: 0.1, ear: 0.4 }], [0.62, { hyaw: -0.4, hr: -0.12, twist: -0.08 }], [0.84, { hyaw: -0.4, hr: -0.12, twist: -0.08 }], [1, {}]]),
    // soak up the sun
    c(3.2, [[0, {}], [0.25, { rear: 0.1, hp: -0.35, happy: 1, mouth: 0.35, lift: 1, spread: 1, bloom: 0.8, glow: 0.25, blush: 0.5 }], [0.5, { rear: 0.1, hp: -0.35, side: 0.08, hr: 0.1, happy: 1, mouth: 0.4, lift: 1, spread: 1, bloom: 1, glow: 0.35, blush: 0.5 }],
      [0.75, { rear: 0.1, hp: -0.33, side: -0.08, hr: -0.1, happy: 1, mouth: 0.4, lift: 1, spread: 1, bloom: 0.9, glow: 0.3, blush: 0.5 }], [1, {}]]),
    // shake off
    c(1.3, [[0, {}], [0.15, { hy: -0.03, blink: 1, lift: -0.4 }], [0.3, { side: 0.16, hr: 0.25, blink: 1, rustle: 1, wag: 1.5, ear: 0.6 }], [0.45, { side: -0.16, hr: -0.25, blink: 1, rustle: 1, wag: 1.5, ear: -0.6 }], [0.6, { side: 0.12, hr: 0.2, blink: 1, rustle: 1, wag: 1 }], [0.75, { side: -0.06, hr: -0.1, rustle: 0.5 }], [1, {}]]),
    // stretch and yawn
    c(2.6, [[0, {}], [0.25, { hz: -0.05, hy: -0.02, rear: -0.14, fz: 0.09, hp: -0.3, blink: 1, mouth: 1, lift: 0.8, spread: 0.7, ear: -0.5 }], [0.6, { hz: -0.055, hy: -0.02, rear: -0.15, fz: 0.09, hp: -0.33, blink: 1, mouth: 0.9, lift: 0.9, spread: 0.8, shake: 0.2, ear: -0.5 }], [0.8, { hp: 0.05, mouth: 0.1, blink: 0.4 }], [1, {}]]),
    // sniff the ground, then perk up
    c(3.0, [[0, {}], [0.2, { rear: -0.08, hp: 0.3, hyaw: 0.15, hz: 0.02 }], [0.3, { rear: -0.08, hp: 0.24, hyaw: 0.18, hz: 0.03 }], [0.38, { rear: -0.08, hp: 0.3, hyaw: 0.1, hz: 0.03 }], [0.46, { rear: -0.08, hp: 0.24, hyaw: -0.05, hz: 0.03 }],
      [0.62, { rear: 0.06, hp: -0.15, hr: 0.18, wide: 1, ear: 0.8, lift: 0.6, mouth: 0.3 }, 'back'], [0.82, { rear: 0.04, hp: -0.1, hr: 0.18, wide: 0.6, ear: 0.6, lift: 0.4, mouth: 0.3 }], [1, {}]]),
  ];
  s.custom?.({ clips, fast, fidgets, c, crouch, roar, wind, strike, follow, inhale, exhale, land, cheer });
  return {
    clips, fast, fidgets,
    battle: { ...ZERO, ...pose({ hy: -0.025, rear: -0.04, hp: -0.04, fzL: 0.04, fzR: -0.02, fx: 0.02, angry: 0.5, lift: 0.25, spread: 0.3, ear: -0.2, ...(s.battle || {}) }) },
    windup: { ...ZERO, ...pose(wind) }, strike: { ...ZERO, ...pose({ ...strike, z: 0 }) },
    idle: pose(s.idle || {}),
  };
}

// ---------------------------------------------------------------- rig
class Spring { constructor(k = 90, c = 9) { this.x = 0; this.v = 0; this.k = k; this.c = c; } step(t, dt) { const n = Math.ceil(dt / 0.016), h = dt / Math.max(n, 1); for (let i = 0; i < n; i++) { this.v += ((t - this.x) * this.k - this.v * this.c) * h; this.x += this.v * h; } return this.x; } }
const _m = new THREE.Matrix4(), _inv = new THREE.Matrix4(), _mi = new THREE.Matrix4(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _q3 = new THREE.Quaternion();
const _h = new THREE.Vector3(), _d = new THREE.Vector3(), _k = new THREE.Vector3(), _a = new THREE.Vector3(), _p = new THREE.Vector3(), _t = new THREE.Vector3(), _s = new THREE.Vector3(), _x = new THREE.Vector3(), _y = new THREE.Vector3(), _z = new THREE.Vector3();
const _w = new THREE.Vector3(), _qi = new THREE.Quaternion();
function frameQ(out, dir, pole) { _y.copy(dir).normalize(); _x.crossVectors(_y, pole); if (_x.lengthSq() < 1e-8) _x.set(1, 0, 0); _x.normalize(); _z.crossVectors(_x, _y); return out.setFromRotationMatrix(_mi.makeBasis(_x, _y, _z)); }
function relM(b, out) { // matrix of b in root space
  out.identity(); const st = []; for (let n = b; n && n.parent && n.parent.isBone; n = n.parent) st.push(n);
  for (let i = st.length - 1; i >= 0; i--) { st[i].updateMatrix(); out.multiply(st[i].matrix); }
  return out;
}

function makeRig(K, ctx, spec) {
  const { B, o, u } = ctx, R = { drop: 0.1, stride: 0.09, step: 0.06, cadence: 1.7, bob: 0.015, sway: 0.05, head: 1, jaw: 0.25, ...(spec.rig || {}) };
  const hips = B.hips, chest = B.chest, head = B.head, chin = B.chin;
  const legs = K.legs.map((L) => {
    const up = B[L.up], lo = B[L.lo], ft = B[L.ft], h = up.userData.bind, k = lo.userData.bind, a = ft.userData.bind;
    const ph = L.phase ?? (R.walk ? { FL: 0.25, FR: 0.75, BL: 0, BR: 0.5 } : { FL: 0, BR: 0.06, FR: 0.5, BL: 0.56 })[L.id];
    return { ...L, up, lo, ft, ph, rest: h.distanceTo(a), l1: h.distanceTo(k), l2: k.distanceTo(a), i1: frameQ(new THREE.Quaternion(), _d.subVectors(k, h), L.pole).invert(), i2: frameQ(new THREE.Quaternion(), _d.subVectors(a, k), L.pole).invert() };
  });
  const hind = legs.find((l) => !l.front), fore = legs.find((l) => l.front);
  const pivB = V(0, hind.up.userData.bind.y, hind.up.userData.bind.z), pivF = V(0, fore.up.userData.bind.y, fore.up.userData.bind.z);
  const sways = K.sways.map((s, i) => ({ ...s, b: B[s.name], i, sx: new Spring(s.stiff || 80, s.damp || 7), sz: new Spring(s.stiff || 80, s.damp || 7), sl: new Spring((s.stiff || 80) * 1.2, (s.damp || 7) * 1.1), ss: new Spring(s.stiff || 80, s.damp || 7), sb: new Spring(140, 10) }));
  const ears = K.ears.map((e) => ({ ...e, b: B[e.name], s: new Spring(160, 10) }));
  const prev = V(), vel = V(), cur = V(), headS = new Spring(140, 11), headY = new Spring(120, 12);
  let gait = 0, wagPh = 0, first = true, glow = 0;
  const st = { lift: 0, spread: 0, bloom: 0, rustle: 0, down: 0, glow: 0, gait: 0, mv: 0, t: 0, dt: 0, vel, o, B };

  return (dt) => {
    const t = ctx.t, mv = ctx.mv;
    const wink = clamp(o.fwR, 0, 1), shut = clamp(o.bend, 0, 1);
    const dn = clamp(o.down, 0, 1.1);
    for (const b of ctx.bones) { b.position.copy(b.userData.rest); b.rotation.set(0, 0, 0); b.scale.set(1, 1, 1); }

    gait = (gait + dt * R.cadence * (mv > 0.01 ? 0.55 + 0.45 * mv : 0)) % 1;
    wagPh += dt * (3 + o.wag * 7);
    const gp = gait * TAU, breath = Math.sin(t * (R.breath || 2.6));
    const bob = (Math.cos(gp * 2) * 0.5 + 0.5) * R.bob * mv;

    // whole body: keep rotations from dipping through the floor
    const pv = ctx.pivot;
    pv.rotation.x = 0;
    pv.position.y = Math.max(pv.position.y, 0);
    if (pv.rotation.x || pv.rotation.z) pv.position.y += Math.abs(pv.rotation.x) * 0.45 + Math.abs(pv.rotation.z) * 0.3;

    // torso
    const rear = o.aux2 + Math.sin(gp * 2 + 1) * 0.02 * mv;
    const roll = o.side + Math.sin(gp) * R.sway * mv;
    const yaw = o.twist + Math.sin(gp) * 0.06 * mv + Math.sin(wagPh) * 0.07 * o.wag;
    const hy = Math.max(o.hy - R.bob * 0.8 * mv + bob - dn * R.drop, -R.drop - 0.005);
    hips.position.set(hips.userData.rest.x + o.hx + Math.sin(gp) * 0.012 * mv, hips.userData.rest.y + hy, hips.userData.rest.z + o.hz);
    hips.rotation.set(-rear, yaw, roll);
    const pc = rear > 0 ? pivB : pivF; // pivot about the planted pair
    _t.copy(hips.userData.bind).sub(pc); _s.copy(_t).applyEuler(hips.rotation); hips.position.add(_s.sub(_t));
    if (chest) {
      chest.rotation.set(-rear * 0.25 + breath * 0.008, -yaw * 0.6 + Math.sin(gp) * -0.05 * mv, -roll * 0.3);
      const pf = 1 + breath * 0.012 + Math.max(0, o.aux) * 0.02; chest.scale.set(pf, 1 + (pf - 1) * 0.6, 1);
    }

    // motion estimate for secondary springs
    cur.set(o.x + o.hx + yaw * 0.3 + roll * 0.3, pv.position.y + hy + rear * 0.3 - o.sq * 0.3, o.z + o.hz);
    if (first) { prev.copy(cur); first = false; }
    if (dt > 0) { vel.subVectors(cur, prev).divideScalar(dt).clampLength(0, 3); prev.copy(cur); }

    // head
    const hk = R.head;
    headS.v += (vel.y * 0.5 - vel.z * 0.4) * dt * 8; headS.x = clamp(headS.step(0, dt), -0.2, 0.2);
    const hyaw = headY.step(clamp(o.hyaw * hk, -0.5, 0.5), dt);
    if (chest) chest.rotation.y += hyaw * 0.25;
    head.rotation.set(clamp(o.hp * hk, -0.35, 0.3) * 0.85 + rear * 0.5 + headS.x * 0.5 + Math.sin(gp * 2 + 2) * 0.03 * mv, hyaw * 0.6 - yaw * 0.3, clamp(o.hr * hk, -0.3, 0.3) * 0.8 - roll * 0.5);
    if (chest) head.scale.set(1 / chest.scale.x, 1 / chest.scale.y, 1);
    if (chin && K.M.maw) {
      const op = clamp(Math.max(o.mouth, K.M.idle * (1 - shut)), 0.12, 1.25); chin.rotation.x = -(1 - op) * K.M.shut * 0.95;
      const k = 1 - smooth(0.25, 0.7, op), tuck = k * K.M.gap * 0.3;
      B.tuckU.position.y += tuck; B.tuckL.position.y -= tuck * 0.8; B.tuckU.position.z -= tuck; B.tuckL.position.z -= tuck;
      B.tongue.scale.set(1 - 0.3 * k, 1 - 0.6 * k, 1 - 0.4 * k);
    }
    else if (chin) { const op = clamp(Math.max(o.mouth, (K.M.rest || 0) * (1 - 0.75 * shut)), 0, 1.3) - (K.M.rest || 0); chin.rotation.x = (Math.max(op, -0.3) + o.jaw) * R.jaw; }

    for (const e of ears) {
      e.s.v += (vel.y + vel.z * 0.5) * dt * 10; const s = clamp(e.s.step(0, dt), -0.4, 0.4);
      const tw = Math.max(0, Math.sin(t * 0.9 + e.sg * 2) - 0.97) * 30 * Math.sin(t * 40) * 0.12;
      e.b.rotation.set(-o.ear * -0.0 + (o.ear < 0 ? o.ear * 0.35 : -o.ear * 0.1) + s * 0.5, 0, e.sg * (-o.ear * -0.15 + (o.ear < 0 ? o.ear * 0.2 : 0)) + tw * (e.amp ?? 1));
      e.b.rotation.x *= e.amp ?? 1;
    }

    // foliage
    glow = damp(glow, Math.max(0, o.glow), 12, dt);
    Object.assign(st, { lift: o.flap, spread: o.fold, bloom: o.aux, rustle: o.fwL, down: dn, glow, gait: gp, mv, t, dt });
    for (const s of sways) {
      const a = s.amp ?? 1;
      s.sx.v += (-vel.z * 0.8 + vel.y * 0.5) * dt * 9 * a; s.sz.v += (vel.x + Math.sin(gp) * mv * 0.3) * dt * 9 * a;
      s.sx.x = clamp(s.sx.step(0, dt), -0.5, 0.5); s.sz.x = clamp(s.sz.step(0, dt), -0.5, 0.5);
      const L = s.sl.step(o.flap, dt), Sp = s.ss.step(o.fold, dt), Bl = s.sb.step(o.aux, dt);
      const ph = (s.phase ?? s.i * 1.3), idle = Math.sin(t * 1.7 + ph) * 0.025 * a + Math.sin(gp * 2 - ph * 0.3) * 0.05 * mv * a;
      const rus = Math.sin(t * 26 + ph * 2.1) * 0.06 * o.fwL * a;
      if (s.fn) { s.fn(s.b, { L, Sp, Bl, sx: s.sx.x, sz: s.sz.x, idle, rus, breath, st, dn }); continue; }
      if (s.axis) { // radial leaf: lift about its tangent axis
        const lim = s.lift ?? 0.25, ang = clamp((L < 0 ? L * (s.droopK ?? 0.6) : L) * lim + idle + rus + (s.sx.x * Math.cos(s.az) + s.sz.x * Math.sin(s.az)) * 0.4, -lim * (s.droopK ?? 0.6) * 1.3, lim * 1.4);
        s.b.quaternion.setFromAxisAngle(s.axis, -ang);
        _q.setFromAxisAngle(_y.set(0, 1, 0), Sp * (s.spread ?? 0) + Math.sin(t * 1.3 + ph) * 0.02 * a);
        s.b.quaternion.premultiply(_q);
        if (s.grow) s.b.scale.setScalar(1 + Sp * s.grow);
      } else {
        const keep = s.steady || 0;
        s.b.rotation.set(s.sx.x * 0.5 + idle * 0.6 + rus * 0.5 - L * (s.lift ?? 0.08) - (hips.rotation.x + chest.rotation.x) * keep, 0, s.sz.x * 0.5 + Math.sin(t * 1.3 + ph) * 0.02 * a + Math.sin(gp + 1) * 0.04 * mv * a - (hips.rotation.z + chest.rotation.z) * keep);
        const g = (s.grow ?? 0.08) * Bl + breath * (s.breathe ?? 0.012);
        s.b.scale.set(1 + g, 1 + g * 0.6 - s.sx.x * 0.1, 1 + g);
      }
    }

    // legs
    for (const L of legs) {
      const s = L.sg > 0 ? 'L' : 'R';
      let fx = o.fx * L.sg, fy, fz;
      if (L.front) { fy = o['fy' + s]; fz = o['fz' + s]; }
      else { fy = o.by; fz = o.bz; }
      // gait cycle: stance then swing
      const duty = R.duty ?? 0.6, ph = (gait + L.ph) % 1; let gz, gy = 0, pitch = 0;
      if (ph < duty) gz = lerp(1, -1, ph / duty);
      else { const w = (ph - duty) / (1 - duty); gz = lerp(-1, 1, w * w * (3 - 2 * w)); gy = Math.sin(w * Math.PI); pitch = Math.sin(w * Math.PI) * 0.12; }
      fz += gz * R.stride * mv; fy = Math.max(0, fy) + gy * R.step * mv; pitch *= mv;

      relM(L.up.parent, _m); _m.decompose(_s, _q, _p);
      _h.copy(L.up.position).applyMatrix4(_m);
      _t.copy(L.ft.userData.bind); _t.x += fx; _t.y += fy; _t.z += fz;
      // when rearing, lifted front feet follow the body
      const maxL = (L.l1 + L.l2) * 0.985;
      if (L.front && rear > 0.02) {
        _a.copy(L.ft.userData.bind).applyMatrix4(_m); _a.y += fy; _a.z += fz * 0.5;
        const w = smooth(0.04, 0.3, rear) * 0.7; _t.lerp(_a, w); _t.y = Math.max(_t.y, L.ft.userData.bind.y);
      }
      // Stubby legs bend less if the hip gives a little toward the foot.
      _d.subVectors(_t, _h); let d = _d.length(); _d.divideScalar(Math.max(d, 1e-5));
      const rest = L.rest, give = clamp((d - rest) * (d > rest ? 1 : 0.5), -0.05, 0.06);
      if (give) { _h.addScaledVector(_d, give); d -= give; L.up.position.copy(_h).applyMatrix4(_inv.copy(_m).invert()); }
      d = clamp(d, Math.max(Math.abs(L.l1 - L.l2) + 0.02, maxL * 0.45), maxL);
      const al = (L.l1 * L.l1 - L.l2 * L.l2 + d * d) / (2 * d), hg = Math.sqrt(Math.max(0, L.l1 * L.l1 - al * al));
      _p.copy(L.pole).addScaledVector(_d, -L.pole.dot(_d)).normalize();
      _k.copy(_h).addScaledVector(_d, al).addScaledVector(_p, hg); _a.copy(_h).addScaledVector(_d, d);
      frameQ(_q2, _w.subVectors(_k, _h), L.pole).multiply(L.i1);
      L.up.quaternion.copy(_q).invert().multiply(_q2);
      frameQ(_q3, _d.subVectors(_a, _k), L.pole).multiply(L.i2);
      L.lo.quaternion.copy(_q2).invert().multiply(_q3);
      const air = Math.max(0, _a.y - L.ft.userData.bind.y);
      pitch += clamp(air * 1.2, 0, 0.08) * (mv > 0.5 ? 0.3 : 1) * (L.front ? 1 : 0.6);
      L.ft.quaternion.copy(_q3).invert().multiply(_q.setFromAxisAngle(_x.set(1, 0, 0), pitch));
      L.ft.quaternion.slerp(_qi, clamp(air * 8, 0, 0.4));
    }
    u.uX.value.set(glow, wink, shut, 0);
    spec.pose?.(st, ctx);
  };
}

// ---------------------------------------------------------------- assembly
/**
 * spec: { id, height, modelH, radius, center, pal, shiny, build(K), rig, clips, ... }
 */
export function saur(spec) {
  let K = null;
  const A = spec.anim || saurClips(spec.style);
  const def = {
    id: spec.id, size: spec.height / spec.modelH, height: spec.modelH, radius: spec.radius, center: spec.center ?? spec.modelH * 0.5,
    res: spec.res || 0.006, tris: spec.tris || 12000, floor: 0, blend: 0.04, skinSoft: spec.skinSoft || 0.025, aoReach: spec.aoReach || 0.14,
    base: spec.pal.skin, colors: {}, line: spec.pal.ink, outline: spec.outline, ao: spec.ao ?? 0xa8b4d8, glow: spec.pal.glow,
    shade: { rim: 0.35, soft: 0.2, ramp: -0.1, shade: 0xf2f4ff, amb: 1.35, ...(spec.shade || {}) },
    glslHead: HEAD,
    build(S) {
      K = new Kit(S, spec); spec.build(K);
      if (K.M) { const at = K.hit([0, K.M.y, K.M.cz], [0, 0, 1]); S.mouth({ at, n: [0, 0, 1], none: true }); }
      def.glsl = fragCode(K);
      if (K.M?.maw) def.glslHead = HEAD + outerCode(K.M.outer);
    },
    attach(ctx) {
      const g = merge(ctx.mesh.geometry, K, ctx.bones);
      for (const m of ctx.pivot.children) if (m.isSkinnedMesh) { m.geometry = g; m.boundingBox = g.boundingBox.clone(); m.boundingSphere = g.boundingSphere.clone(); m.boundingSphere.radius *= 1.8; }
      const pal = { ...spec.pal, ...(ctx.shiny ? spec.shiny : {}) };
      ctx.u.uC = { value: PAL_KEYS.map((k) => new THREE.Color(pal[k] ?? 0xff00ff)) };
      ctx.u.uX = { value: new THREE.Vector4() };
      if (ctx.shiny && spec.shinyGlow) ctx.u.uGlowC.value.set(spec.shinyGlow);
      ctx.rig = makeRig(K, ctx, spec);
      return { update() { ctx.u.uFace.value.z *= 0.3; } };
    },
    // 'float' keeps the runtime from driving the legs; the rig below owns locomotion.
    anim: { plan: 'float', fall: 'slump', slump: 0, squash: 0.7, energy: 0.8, breath: 3, stride: 0.1, lift: 0.06, ...A, pose: (ctx) => ctx.rig(ctx.dt) },
  };
  if (spec.shinyOutline) { /* outline is shared per palette by the kit */ }
  const mod = creature(def);
  mod.kit = () => { mod.sculpt(); return K; };
  return mod;
}
export { evalPrim };
