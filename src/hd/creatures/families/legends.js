// Shared toolkit for the legendary birds (Articuno, Zapdos, Moltres).
// Bodies are sculpted and baked with the creature kit. Plumage, beaks and talons are generated
// once at load and merged into the baked mesh, so every feather carries its own surface
// coordinates. The rig below drives the whole skeleton from the kit's clip channels.
import * as THREE from 'three';
import { clamp, lerp, smooth, damp, rng } from '../../../core.js';
import { shader, QUALITY } from '../../shared.js';
import { creature, clip } from '../kit/index.js';
import { field, polyFn } from './birds.js';

export { lerp, smooth, damp, polyFn };
const { sin, cos, PI, sqrt, abs, min, max, pow, hypot } = Math;
export const sat = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
export const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
export const mad = (a, b, s) => [a[0] + b[0] * s, a[1] + b[1] * s, a[2] + b[2] * s];
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const len = (a) => hypot(a[0], a[1], a[2]);
export const norm = (a) => { const l = len(a); return l > 1e-12 ? [a[0] / l, a[1] / l, a[2] / l] : [0, 1, 0]; };
export const mixv = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
export const bez = (a, b, c) => (t) => mixv(mixv(a, b, t), mixv(b, c, t), t);
export const f = (v) => (+v).toFixed(5);
export const g2 = (a, b) => `vec2(${f(a)},${f(b)})`;
export const g3 = (a) => `vec3(${f(a[0])},${f(a[1])},${f(a[2])})`;

/** Catmull-Rom path through points, sampled by arc length. */
export function spline(pts, N = 128) {
  const c = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(p[0], p[1], p[2] || 0)), false, 'centripetal');
  c.arcLengthDivisions = 400;
  const tab = c.getSpacedPoints(N).map((v) => [v.x, v.y, v.z]);
  const fn = (t) => { const x = sat(t) * N, i = min(N - 1, Math.floor(x)); return mixv(tab[i], tab[i + 1], x - i); };
  fn.len = c.getLength();
  return fn;
}
/** Smooth profile through [[t, v], ...]. */
export function keys(K) {
  return (t) => {
    if (t <= K[0][0]) return K[0][1];
    for (let i = 1; i < K.length; i++) if (t <= K[i][0]) {
      const [t0, a] = K[i - 1], [t1, b] = K[i], h = t1 - t0, u = (t - t0) / h;
      const sl = (k) => (k <= 0 || k >= K.length - 1 ? 0 : (K[k + 1][1] - K[k - 1][1]) / (K[k + 1][0] - K[k - 1][0]));
      const m0 = sl(i - 1) * h, m1 = sl(i) * h, u2 = u * u, u3 = u2 * u;
      return (2 * u3 - 3 * u2 + 1) * a + (u3 - 2 * u2 + u) * m0 + (-2 * u3 + 3 * u2) * b + (u3 - u2) * m1;
    }
    return K[K.length - 1][1];
  };
}

// Feather half-width profiles.
export const vane = (W, root = 0.55, tip = 0.6, point = 0.5) => (s) => {
  const a = lerp(root, 1, sin((sat(s / 0.4) * PI) / 2)), t = sat((s - tip) / (1 - tip));
  return W * a * lerp(sqrt(max(0, 1 - t * t)), max(0, 1 - t * t) * (1 - 0.3 * t), point);
};
export const blade = (W, root = 0.6, peak = 0.3, sharp = 1) => (s) => {
  const a = lerp(root, 1, sin((sat(s / peak) * PI) / 2)), t = sat((s - peak) / (1 - peak));
  return W * a * pow(max(0, 1 - pow(t, 1.6)), sharp);
};

/** Weights along a chain: names[0] at t = a, the last at t = b. */
export function chainW(names, t, a = 0, b = 1) {
  const n = names.length - 1; if (n < 1) return names[0];
  const x = clamp(((t - a) / (b - a)) * n, 0, n - 1e-4), i = Math.floor(x), k = smooth(0, 1, x - i);
  return [[names[i], 1 - k + 1e-3], [names[i + 1], k]];
}
/** Weights for bones whose joints sit at the listed parameters. names[0] is the parent. */
export function jointW(names, at, soft = 0.06) {
  return (t) => {
    let i = 0; while (i < at.length && t > at[i]) i++;
    if (i < at.length && t > at[i] - soft) { const k = smooth(at[i] - soft, at[i] + soft, t); return [[names[i], 1 - k], [names[i + 1], k]]; }
    if (i > 0 && t < at[i - 1] + soft) { const k = smooth(at[i - 1] - soft, at[i - 1] + soft, t); return [[names[i - 1], 1 - k], [names[i], k]]; }
    return names[i];
  };
}
export function mixW(a, b, k) {
  const L = (w) => (typeof w === 'string' ? [[w, 1]] : w);
  if (k <= 0) return a; if (k >= 1) return b;
  const m = new Map();
  for (const [n, w] of L(a)) m.set(n, (m.get(n) || 0) + w * (1 - k));
  for (const [n, w] of L(b)) m.set(n, (m.get(n) || 0) + w * k);
  return [...m];
}

/**
 * Smooth skin along a spine in the YZ plane. joints: [[bone, y, z, softness], ...] from the
 * lowest bone upward; each entry after the first marks where that bone takes over.
 */
export function spineSkin(joints) {
  const J = joints.map(([b, y, z, s = 0.06], i) => {
    const p = joints[max(0, i - 1)], q = joints[min(joints.length - 1, i + 1)];
    const dy = q[1] - p[1], dz = q[2] - p[2], l = hypot(dy, dz) || 1;
    return { b, y, z, s, dy: dy / l, dz: dz / l };
  });
  return (p) => {
    const out = []; let rest = 1;
    for (let i = J.length - 1; i > 0 && rest > 0; i--) {
      const j = J[i], d = (p[1] - j.y) * j.dy + (p[2] - j.z) * j.dz, k = smooth(-j.s, j.s, d);
      if (k > 0) { out.push([j.b, rest * k]); rest *= 1 - k; }
    }
    if (rest > 0) out.push([J[0].b, rest]);
    return out;
  };
}
/** Hand part of a weight list to a thigh near the given segment. */
export function withThighs(base, a, b, r0, r1) {
  const ab = sub(b, a), L2 = dot(ab, ab);
  return (p) => {
    const w = base(p), q = [abs(p[0]), p[1], p[2]], t = dot(sub(q, a), ab) / L2;
    const d = len(sub(q, mad(a, ab, sat(t))));
    const k = smooth(0.1, 0.85, t) * (1 - smooth(r0, r1, d));
    return k > 0.01 ? mixW(w, p[0] < 0 ? 'thighR' : 'thighL', k) : w;
  };
}

// ---------------------------------------------------------------------------
// Mesh builder. aK = (s along, c across, part, extra); aAux = (ao, face, side, line).
// ---------------------------------------------------------------------------
export const PART = { BODY: 0, BEAK: 1, MOUTH: 2, FOOT: 3, CLAW: 4, TUFT: 5, CREST: 6, TAIL: 7, FLIGHT: 8, COVERT: 9, ARM: 10, DARK: 11, EXTRA: 12 };

function packW(w, bi, si, sw, o) {
  let L = typeof w === 'string' ? [[w, 1]] : w.filter((x) => x[1] > 0.004).sort((a, b) => b[1] - a[1]).slice(0, 4);
  let tot = 0, acc = 0; for (const x of L) tot += x[1];
  for (let k = 0; k < 4; k++) {
    const e = L[k]; let b = 0, v = 0;
    if (e) { b = bi[e[0]]; if (b === undefined) throw new Error('unknown bone ' + e[0]); v = Math.round((e[1] / tot) * 255); }
    si[o + k] = b; sw[o + k] = v; acc += v;
  }
  sw[o] = clamp(sw[o] + 255 - acc, 0, 255);
}

export class Geo {
  constructor(S, seed = 5) {
    this.S = S; this.f = field(S); this.rnd = rng(seed); this.sx = 1;
    this.pos = []; this.nor = []; this.k = []; this.aux = []; this.si = []; this.sw = []; this.idx = [];
  }
  get n() { return this.pos.length / 3; }
  both(fn) { this.sx = 1; fn(1); this.sx = -1; fn(-1); this.sx = 1; }
  bone(name) { const p = this.S.bones[this.S.bi[name]].pos; return [abs(p[0]), p[1], p[2]]; }
  v(p, n, o) {
    const sx = this.sx;
    this.pos.push(p[0] * sx, p[1], p[2]); this.nor.push(n[0] * sx, n[1], n[2]);
    this.k.push(o.s || 0, o.c || 0, o.part || 0, o.ex || 0);
    this.aux.push(Math.round(sat(o.ao ?? 1) * 255), o.face ? 255 : 0, Math.round(sat((o.side ?? 1) * 0.5 + 0.5) * 255), Math.round(sat(o.line ?? 1) * 255));
    let w = o.w;
    if (sx < 0) w = typeof w === 'string' ? w.replace(/L$/, 'R') : w.map(([b, x]) => [b.replace(/L$/, 'R'), x]);
    packW(w, this.S.bi, this.si, this.sw, this.si.length);
    return this.n - 1;
  }
  tri(a, b, c) {
    const P = this.pos, N = this.nor, A = a * 3, B = b * 3, C = c * 3;
    const ux = P[B] - P[A], uy = P[B + 1] - P[A + 1], uz = P[B + 2] - P[A + 2], vx = P[C] - P[A], vy = P[C + 1] - P[A + 1], vz = P[C + 2] - P[A + 2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    if (nx * nx + ny * ny + nz * nz < 1e-22) return;
    const d = nx * (N[A] + N[B] + N[C]) + ny * (N[A + 1] + N[B + 1] + N[C + 1]) + nz * (N[A + 2] + N[B + 2] + N[C + 2]);
    if (d < 0) this.idx.push(a, c, b); else this.idx.push(a, b, c);
  }
  grid(base, rows, cols, wrap = false) {
    const m = wrap ? cols : cols - 1;
    for (let i = 0; i < rows - 1; i++) for (let j = 0; j < m; j++) {
      const a = base + i * cols + j, b = base + i * cols + ((j + 1) % cols), c = a + cols, d = b + cols;
      this.tri(a, b, d); this.tri(a, d, c);
    }
  }
  attrs(o, s, c, side, p) {
    return {
      s, c, side, part: o.part ?? PART.FLIGHT, ex: typeof o.ex === 'function' ? o.ex(s, c, side) : o.ex || 0,
      ao: typeof o.ao === 'function' ? o.ao(s, c, side) : o.ao ?? lerp(o.ao0 ?? 0.7, 1, smooth(0, o.aoEnd ?? 0.5, s)),
      line: typeof o.line === 'function' ? o.line(s, c) : o.line ?? 1,
      w: typeof o.w === 'function' ? o.w(s, c, p) : o.w,
    };
  }

  /** Frames along a path. up may be a vector or a function of t. */
  frames(path, ts, up, twist = 0) {
    let prev = typeof up === 'function' ? up(0) : up || [0, 1, 0];
    return ts.map((t) => {
      const C = path(t), T = norm(sub(path(min(1, t + 0.01)), path(max(0, t - 0.01))));
      const U = typeof up === 'function' ? up(t) : prev;
      let N = mad(U, T, -dot(U, T)); if (len(N) < 1e-4) N = cross(T, abs(T[0]) < 0.9 ? [1, 0, 0] : [0, 0, 1]);
      N = norm(N); prev = N;
      let X = cross(N, T);
      const tw = typeof twist === 'function' ? twist(t) : twist * t;
      if (tw) { const X2 = mad(mul(X, cos(tw)), N, sin(tw)); N = mad(mul(N, cos(tw)), X, -sin(tw)); X = X2; }
      return { t, C, T, N, X };
    });
  }

  /**
   * A closed feather or ribbon swept along path(t). o.width(t) half width; o.thick half
   * thickness; o.slant shifts the tip sideways; o.cup bows the edges away from the front.
   */
  plume(path, o) {
    const ns = o.ns || 8, nc = o.nc || 4, asym = o.asym || 0, ridge = o.ridge ?? 0.35, cup = o.cup || 0;
    const th = typeof o.thick === 'function' ? o.thick : (t) => (o.thick ?? 0.006) * (1 - 0.65 * t * t);
    const ts = []; for (let i = 0; i <= ns; i++) ts.push(o.map ? o.map(i / ns) : 1 - pow(1 - i / ns, 1.2));
    const F = this.frames(path, ts, o.up, o.twist);
    const L = path.len || len(sub(path(1), path(0))) || 0.1;
    for (const side of o.one ? [1] : [1, -1]) {
      const base = this.n;
      for (const { t, C, T, N, X } of F) {
        const w = max(o.width(t), 0.0003), h = t >= 1 && !o.open ? 0 : th(t) * (side < 0 ? o.under ?? 0.8 : 1);
        const t0 = max(0, t - 0.02), t1 = min(1, t + 0.02), slope = clamp((o.width(t1) - o.width(t0)) / ((t1 - t0) * L), -2, 2);
        const shift = (o.slant || 0) * smooth(0.5, 1, t);
        for (let j = 0; j <= nc; j++) {
          const c = -1 + (2 * j) / nc, cc = c * w * (c > 0 ? 1 + asym : 1 - asym) + shift;
          const prof = o.flat ? sqrt(max(0, 1 - c ** 4)) : sqrt(max(0, 1 - c * c));
          const p = mad(mad(C, X, cc), N, side * h * prof - cup * c * c * w);
          const edge = abs(c) ** 6;
          let n = mad(mul(N, side * (1 - 0.55 * edge)), X, c * ridge + Math.sign(c) * edge * 0.6 + side * cup * c * 1.5);
          n = norm(mad(n, T, -slope * (0.25 + 0.6 * edge) + (t >= 1 ? 0.6 : 0)));
          this.v(p, n, this.attrs(o, t, c, side, p));
        }
      }
      this.grid(base, ns + 1, nc + 1);
    }
  }

  /** A ridged spike with a diamond section: four crisp facets. */
  shard(path, o) {
    const ns = o.ns || 5, th = typeof o.thick === 'function' ? o.thick : (t) => o.width(t) * (o.thick ?? 0.35);
    const ts = []; for (let i = 0; i <= ns; i++) ts.push(i / ns);
    const F = this.frames(path, ts, o.up, o.twist), L = path.len || len(sub(path(1), path(0))) || 0.1;
    const soft = o.soft ?? 0.45;
    for (const side of [1, -1]) for (const sx of [1, -1]) {
      const base = this.n;
      for (const { t, C, T, N, X } of F) {
        const w = max(o.width(t), 0.0002) * (sx > 0 ? 1 + (o.asym || 0) : 1 - (o.asym || 0)), h = t >= 1 ? 0 : max(th(t), 0.0002);
        const t0 = max(0, t - 0.03), t1 = min(1, t + 0.03), slope = clamp((o.width(t1) - o.width(t0)) / ((t1 - t0) * L), -2, 2);
        const r = max(o.width(t), 1e-3), hh = max(th(t), 1e-3);
        const fn = norm(mad(mad(mul(N, side * r), X, sx * hh), T, -slope * hh));
        const cols = o.nc === 2 ? [0, 0.5, 1] : [0, 1];
        for (const c of cols) {
          const p = mad(mad(C, X, sx * c * w), N, side * h * (1 - c));
          const round = norm(mad(mad(mul(N, side * (1 - c * 0.8)), X, sx * (0.15 + c)), T, -slope * 0.5));
          this.v(p, norm(mixv(fn, round, soft)), this.attrs(o, t, sx * c, side, p));
        }
      }
      this.grid(base, ns + 1, o.nc === 2 ? 3 : 2);
    }
  }

  /** Swept tube. rad(t) -> r | [rx, ry]. Ends close where rad reaches 0. */
  tube(path, rad, o) {
    const ns = o.ns || 8, nr = o.nr || 8, R = (t) => { const r = rad(t); return typeof r === 'number' ? [r, r] : r; };
    const ts = []; for (let i = 0; i <= ns; i++) ts.push(o.map ? o.map(i / ns) : i / ns);
    const F = this.frames(path, ts, o.up || [0, 1, 0]), base = this.n;
    const L = path.len || len(sub(path(1), path(0))) || 0.1;
    for (const { t, C, T, N, X } of F) {
      const r = R(t), t0 = max(0, t - 0.02), t1 = min(1, t + 0.02), a0 = R(t0), a1 = R(t1);
      const slope = clamp((a1[0] + a1[1] - a0[0] - a0[1]) * 0.5 / ((t1 - t0) * L), -4, 4);
      for (let j = 0; j < nr; j++) {
        const a = (2 * PI * j) / nr, ca = cos(a), sa = sin(a);
        const p = mad(mad(C, X, ca * r[0]), N, sa * r[1]);
        const n = norm(mad(norm(mad(mul(X, ca / max(r[0], 1e-4)), N, sa / max(r[1], 1e-4))), T, -slope));
        this.v(p, n, this.attrs({ ao0: 1, ...o }, t, sa, ca, p));
      }
    }
    this.grid(base, ns + 1, nr, true);
  }

  /** Ellipsoid. */
  blob(c, r, o) {
    const ns = o.ns || 6, nr = o.nr || 10, base = this.n;
    for (let i = 0; i <= ns; i++) for (let j = 0; j < nr; j++) {
      const th = (i / ns) * PI, ph = (j / nr) * 2 * PI, d = [sin(th) * cos(ph), cos(th), sin(th) * sin(ph)];
      const p = add(c, [d[0] * r[0], d[1] * r[1], d[2] * r[2]]);
      this.v(p, norm([d[0] / r[0], d[1] / r[1], d[2] / r[2]]), this.attrs({ ao0: 1, ...o }, i / ns, d[1], d[2], p));
    }
    this.grid(base, ns + 1, nr, true);
  }
}

// ---------------------------------------------------------------------------
// Beak and talons
// ---------------------------------------------------------------------------
/** Two-part beak on bones 'head' and 'bill'. up/lo: [root, ctrl, tip]. */
export function beak(G, o) {
  const ns = o.ns || 9, nr = o.nr || 12, pw = o.pw ?? 0.7, ph = o.ph ?? 0.65, bulge = o.bulge ?? 0.15;
  const wU = (t) => o.w * pow(max(0, 1 - t), pw) * (1 + bulge * sin(t * PI));
  const wD = (t) => o.w * 0.8 * pow(max(0, 1 - t), pw + 0.03) * (1 + bulge * sin(t * PI));
  const hU = (t) => o.hU * pow(max(0, 1 - t), ph), hD = (t) => o.hL * pow(max(0, 1 - t), ph + 0.05);
  for (const up of [true, false]) {
    const path = bez(...(up ? o.up : o.lo)), base = G.n;
    const at = (t, a) => {
      const c = path(t), T = norm(sub(path(min(1, t + 0.02)), path(max(0, t - 0.02)))), N = norm(cross(T, [1, 0, 0]));
      const ca = cos(a), sa = sin(a), r = max(0, 1 - t);
      if (up) { const w = wU(t) + 0.0006, hh = hU(t) + 0.0006; return mad(add(c, [ca * w * (sa > 0 ? 1 - (o.pinch ?? 0.25) * sa : 1), 0, 0]), N, sa > 0 ? hh * pow(sa, 0.9) : sa * 0.004 * r); }
      const w = wD(t) + 0.0006, hh = hD(t) + 0.0006; return mad(add(c, [ca * w, 0, 0]), N, sa < 0 ? hh * sa : sa * 0.004 * r);
    };
    for (let i = 0; i <= ns; i++) for (let j = 0; j < nr; j++) {
      const t = 1 - pow(1 - i / ns, 1.25), a = (2 * PI * j) / nr, t0 = clamp(t, 0.03, 0.95), sa = sin(a);
      let n = norm(cross(sub(at(t0, a + 0.05), at(t0, a - 0.05)), sub(at(t0 + 0.02, a), at(t0 - 0.02, a))));
      if (dot(n, sub(sub(at(t0, a), path(t0)), [0, up ? 0.003 : -0.003, 0])) < 0) n = mul(n, -1);
      G.v(at(t, a), n, { part: PART.BEAK, w: up ? 'head' : 'bill', ao: lerp(0.8, 1, smooth(0.15, 0.45, t)), s: t, c: up ? sa : -sa, side: cos(a), ex: up ? 0 : 1, line: 0.8 });
    }
    G.grid(base, ns + 1, nr, true);
  }
  const g0 = o.gape ?? 0.6, g1 = o.gape1 ?? 0.3, base = G.n, U = bez(...o.up), D = bez(...o.lo);
  for (let i = 0; i <= 4; i++) for (let j = 0; j <= 12; j++) {
    const t = i / 4, q = -1 + j / 6, aq = abs(q), al = lerp(g0, g1, aq * aq), x = Math.sign(q) * sin((aq * PI) / 2) * 0.8;
    const a = add(U(al), [x * wU(al), 0.002, 0]), b = add(D(al), [x * wD(al), -0.002, 0]);
    G.v(sub(mixv(a, b, t), [0, 0, 0.01 * sin(t * PI)]), norm([x, 0, 1]), { part: PART.MOUTH, s: t, c: 1 - aq, w: [['head', 1 - t + 1e-3], ['bill', t + 1e-3]], line: 0 });
  }
  G.grid(base, 5, 13);
}

/** Declare leg bones for the +X side (call inside S.both). */
export function legBones(S, hip, knee, ankle, toe) {
  S.bone('thighL', 'hips', hip); S.bone('shankL', 'thighL', knee); S.bone('footL', 'shankL', ankle); S.bone('toeL', 'footL', toe);
}

/**
 * Shank and talons for both sides. The foot is laid out in a frame where `fwd` is the way
 * the toes point and `sole` faces away from the top of the foot.
 */
export function talons(G, o) {
  G.both(() => {
    const knee = G.bone('shankL'), ank = G.bone('footL'), r0 = o.r || 0.018, tr = o.tr || r0 * 0.95;
    const top = mad(knee, norm(sub(knee, ank)), o.sink ?? 0.04);
    G.tube((t) => mixv(top, ank, t), (t) => lerp(r0 * 1.15, r0 * 0.9, t) + r0 * 0.25 * smooth(0.8, 1, t),
      { part: PART.FOOT, ns: 6, nr: 8, up: [0, 0, 1], ex: 1, ao: (t) => lerp(0.55, 1, smooth(0.2, 0.6, t)), w: (t) => mixW('shankL', 'footL', smooth(0.8, 1, t)) });
    const F = norm(o.fwd || [0, -0.5, 1]), Sx = norm(cross(mul(o.sole || [0, -1, -0.4], -1), F)), Up = cross(F, Sx);
    const dir = (a) => mad(mul(F, cos(a)), Sx, sin(a));
    G.blob(ank, [tr * 1.4, tr * 1.3, tr * 1.4], { part: PART.FOOT, w: 'footL', ns: 5, nr: 8 });
    const toes = (o.toes || [[-0.45, 0.08], [0, 0.095], [0.45, 0.08]]).map(([a, L]) => [a, L, true]);
    if (o.back !== 0) toes.push([PI + (o.backA ?? 0.2), o.back ?? 0.055, false]);
    for (const [a, L, front] of toes) {
      const d = dir(a), droop = o.droop ?? 0.35;
      const e = mad(mad(ank, d, L), Up, -L * droop), m = mad(mad(ank, d, L * 0.6), Up, L * 0.18);
      const w = (t) => (front ? mixW('footL', 'toeL', smooth(0.05, 0.4, t)) : 'footL');
      const path = bez(ank, m, e);
      G.tube(path, (t) => { let r = lerp(tr * 1.05, tr * 0.85, t) * (1 + 0.1 * sin(t * 16)); if (t > 0.85) r *= sqrt(max(0.08, 1 - ((t - 0.85) / 0.15) ** 2)); return r; },
        { part: PART.FOOT, ns: 7, nr: 6, up: Up, w });
      const cl = (o.claw ?? 0.04) * (front ? 1 : 0.8), T = norm(sub(path(1), path(0.9)));
      const c0 = mad(e, T, -tr * 0.6), c1 = mad(mad(e, T, cl * 0.7), Up, cl * 0.25), c2 = mad(mad(e, T, cl * 0.85), Up, -cl * 0.6);
      G.tube(bez(c0, c1, c2), (t) => { const r = tr * 0.72 * pow(1 - t, 0.8) + 0.0005; return [r, r * 1.2]; }, { part: PART.CLAW, ns: 5, nr: 6, up: Up, w: front ? 'toeL' : 'footL', line: 0.7 });
    }
  });
}

/** Ring of short feathers around a limb. */
export function ruff(G, c, axis, r, o) {
  const A = norm(axis), X = norm(cross(A, abs(A[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0])), Y = cross(A, X), n = o.n || 8;
  for (let i = 0; i < n; i++) {
    const a = ((i + 0.5) / n) * 2 * PI, d = mad(mul(X, cos(a)), Y, sin(a)), L = o.len * (i % 2 ? 0.8 : 1);
    const p0 = mad(mad(c, A, -L * 0.5), d, r * 0.7), p1 = mad(mad(c, A, L * 0.1), d, r * (o.flare ?? 1.15)), p2 = mad(mad(c, A, L * 0.6), d, r * (o.end ?? 0.95));
    G.plume(bez(p0, p1, p2), { part: PART.TUFT, ns: 4, nc: 2, thick: 0.004, up: d, width: blade(o.w || r * 0.5, 0.9, 0.3, 0.9), ao0: 0.85, line: 0.6, ...o.attr });
  }
}

// ---------------------------------------------------------------------------
// Wings. Authored in a chart: u runs outward, v runs down the chord, h toward the viewer.
// ---------------------------------------------------------------------------
export function wingChart({ at, back = 0.25, tilt = 0.35, camber = 0.03, chord = 0.4, bow = 0 }) {
  const ct = cos(tilt), st = sin(tilt);
  const P = (u, v, h = 0) => {
    const k = clamp(v / chord, -0.3, 1.5), cam = -camber * sin(PI * clamp(k, 0, 1)) - bow * u * u;
    const hh = h + cam;
    return [at[0] + u, at[1] - v * ct + hh * st, at[2] - v * st - back * u + hh * ct];
  };
  const N = (u, v) => norm(cross(sub(P(u + 0.01, v), P(u - 0.01, v)), sub(P(u, v - 0.01), P(u, v + 0.01))));
  return { P, N, at };
}
export const WING = ['shL', 'elL', 'wrL'];
/** Declare the three wing bones. joints: [[u,v],[u,v],[u,v]]. */
export function wingBones(S, W, joints, parent = 'torso') {
  S.both(() => joints.forEach(([u, v], i) => S.bone(WING[i], i ? WING[i - 1] : parent, W.P(u, v))));
}
/** Path in the wing chart from (u, v) at angle `a` (0 = down the chord, PI/2 = outward). */
export function chartPath(W, u, v, a, L, { h0 = 0, h1 = 0, curve = 0, lift = 0 } = {}) {
  const du = sin(a), dv = cos(a), pu = cos(a), pv = -sin(a);
  const fn = (t) => { const b = curve * L * t * t; return W.P(u + du * L * t + pu * b, v + dv * L * t + pv * b, lerp(h0, h1, t) + lift * sin(PI * t)); };
  fn.len = L;
  return fn;
}

// ---------------------------------------------------------------------------
// Shading
// ---------------------------------------------------------------------------
const LIB = /* glsl */`
varying vec4 vK;
uniform vec4 uL; // flare, down, beat, time
float gLift = 0.; vec3 gAdd = vec3(0.); float gRim = 0.;
float lFill(float d){ float w = clamp(fwidth(d), 1e-5, .4)*.75; return 1.-smoothstep(-w, w, d); }
float lSmax(float a, float b, float k){ return -cSmin(-a, -b, k); }
float lZig(float x){ return abs(fract(x)-.5)*2.; }
float lScallop(vec2 g){ float row = floor(g.y); g.x += mod(row,2.)*.5; vec2 q = fract(g)-vec2(.5,0.); return smoothstep(.3,.62,length(vec2(q.x*1.1,(q.y-.05)*.8))); }
`;

/** Eye projection frame matching the kit. */
export function eyeFrame(n) {
  const N = norm(n), R = norm(cross([0, 1, 0], N));
  return { N, R, U: cross(N, R) };
}

/**
 * A fierce, almond-shaped eye. e.x points away from the beak; units are half widths.
 * o.mask: GLSL distance in `e` for a marking around the eye.
 */
export function eyeGLSL(E) {
  const F = eyeFrame(E.n), H = E.h / E.w, mark = E.mark || 'uLine*.35';
  return /* glsl */`{
    vec3 ed = q-${g3(E.at)}; vec2 e = vec2(dot(ed,${g3(F.R)}), dot(ed,${g3(F.U)}))/${f(E.w)};
    if (abs(dot(ed,${g3(F.N)}))<${f(E.depth || E.w * 1.8)} && length(e)<${f(E.reach || 3)}) {
      const float H=${f(H)};
      float blink=uEye.x, angry=uEye.y, happy=uEye.z, hurt=uEye.w, wide=uEye2.z;
      e = cRot(${f(E.tilt || 0)})*e;
      ${E.mask ? `col = mix(col, ${E.maskCol || 'uLine*.35'}, lFill(${E.mask}));` : ''}
      e /= 1.+wide*.08;
      float ux = clamp(e.x,-1.3,1.3), bow = max(1.-ux*ux,0.);
      float brow = H*(${f(E.brow ?? 0.4)} + ${f(E.slant ?? 0.5)}*ux) + H*${f(E.arch ?? 0.15)}*bow;
      brow += H*(wide*.4 - angry*(.38-.3*ux));
      float low = -H*${f(E.low ?? 0.8)} + H*${f(E.lowSlant ?? 0.2)}*ux + H*${f(E.lowBow ?? 0.6)}*ux*ux;
      low += H*(angry*.12+happy*.3);
      float outer = cEll(e-vec2(${f(E.ox ?? -0.05)},0.), vec2(${f(E.rx ?? 1.1)}, H*${f(E.ry ?? 1.5)}));
      float closeY = -H*.3 + H*.25*ux - H*.12*bow;
      float top = mix(brow, closeY, blink), bot = mix(low, closeY, blink);
      float ap = lSmax(outer, max(e.y-top, bot-e.y), .1);
      float alt = smoothstep(.35,.6,max(happy,hurt));
      float vis = (1.-alt)*(1.-smoothstep(.86,1.,blink));
      float inside = lFill(ap)*vis;
      vec3 ec = mix(uWhite, uWhite*vec3(.62,.64,.8), smoothstep(-.35,-.05,e.y-top)*.5);
      vec2 ir = ${g2(E.ir[0], E.ir[1])}*(1.-wide*.12);
      vec2 ip = e-${g2(E.look[0], E.look[1])}-vec2(uEye2.x*side*.15, uEye2.y*.08);
      float id = cEll(ip, ir), gy = ip.y/ir.y;
      vec3 ic = mix(uIris2, uIris, smoothstep(-.8,-.1,gy)); ic = mix(ic, uIris3, smoothstep(0.,.7,gy));
      ic = mix(ic, uIris3*.45, smoothstep(-.12,-.02,id));
      ec = mix(ec, ic, lFill(id));
      ${E.pupil ? `ec = mix(ec, vec3(.008,.01,.025), lFill(cEll(ip-vec2(0.,.02), ir*${g2(E.pupil[0], E.pupil[1])}*uEye2.w)));` : ''}
      vec2 gp = vec2(ip.x*side, ip.y);
      float gl = lFill(cEll(gp-vec2(ir.x*.35, ir.y*.3-angry*.1), vec2(ir.x*.3, ir.y*.22)));
      ec = mix(ec, vec3(1.), gl); gGlint = gl*inside;
      float ow = mix(${f(E.lineLo ?? 0.05)},${f(E.lash ?? 0.16)},smoothstep(-.15,.05,e.y-top));
      float outline = lFill(ap-ow)*vis;
      float closed = lFill(max(abs(e.y-closeY)-.09*(.35+.65*bow), abs(e.x)-.95))*smoothstep(.8,.95,blink)*(1.-alt);
      col = mix(col, uLine*.35, outline);
      col = mix(col, ${mark}, closed);
      col = mix(col, ec, inside); gEye = inside;
      vec2 hp = e-vec2(0.,-.7);
      col = mix(col, ${mark}, lFill(max(abs(length(hp*vec2(1.,.9))-.8)-.13, -hp.y+.3))*smoothstep(.35,.6,happy));
      float hd = min(cSeg(e, vec2(.65,.5), vec2(-.6,0.)), cSeg(e, vec2(.65,-.5), vec2(-.6,0.)))-.14;
      col = mix(col, ${mark}, lFill(hd)*smoothstep(.35,.6,hurt));
    }
  }`;
}

const OUTC = /* glsl */`{
  vec3 Vd = normalize(vViewPosition);
  float keep = 1.-max(gEye, gIn);
  float fr = 1.-max(dot(normal,Vd),0.);
  // thin plumage lets light through, so shaded faces stay luminous
  outgoingLight += diffuseColor.rgb*vec3(.42,.42,.48)*gLift*(1.-hdLit)*keep;
  outgoingLight += (diffuseColor.rgb*.7+.15)*smoothstep(.55,.95,fr)*gRim*keep;
  outgoingLight += gAdd*keep;
}`;

// ---------------------------------------------------------------------------
// Clips
// ---------------------------------------------------------------------------
// Friendly names over kit channels the flyer plan leaves alone.
const MAP = { lift: 'flap', sweep: 'fold', twist: 'ear', curlW: 'bend', fan: 'tCurl', still: 'fx', reach: 'fzL', grip: 'fyL', crest: 'fwL', asym: 'fwR', flare: 'aux', neck: 'fzR', tuck: 'by', kick: 'fyR', pitch: 'tilt', aux: 'aux2', puff: 'bz' };
const conv = (o) => { const r = {}; for (const k in o) r[MAP[k] || k] = o[k]; return r; };
const ZERO = { hy: 0, lean: 0, hp: 0, up: 0, fw: 0, bend: 0, fzL: 0, fzR: 0, angry: 0, tLift: 0, wag: 0, hz: 0, sq: 0, mouth: 0, flap: 0, ear: 0, aux: 0 };
export const lclip = (dur, K, extra) => clip(dur, K.map(([t, o, e]) => [t, conv(o), e]), extra);

/** The shared repertoire. over.poses adjusts named poses; over.clips and over.fast replace clips. */
export function repertoire(over = {}) {
  const P = {
    gather: { y: -0.06, pitch: 0.3, hp: 0.3, lift: -0.25, sweep: 0.7, tuck: 0.8, still: 1, blink: 1, crest: -0.5, grip: 0.6 },
    burst: { y: 0.12, pitch: -0.25, hp: -0.35, lift: 0.55, sweep: -0.25, twist: 0.15, fan: 1, still: 0.8, mouth: 1.1, angry: 0.8, crest: 1, flare: 1, glow: 0.6, reach: 0.35, grip: -0.4, tLift: 0.4, shake: 0.4 },
    wind: { y: 0.1, z: -0.1, pitch: -0.3, hp: 0.1, lift: 0.6, sweep: -0.4, fan: 0.8, still: 1, angry: 1, mouth: 0.6, reach: 0.5, grip: -0.5, crest: 0.6, flare: 0.4 },
    strike: { y: -0.02, z: 0.2, pitch: 0.5, hp: -0.35, neck: 1, lift: -0.15, sweep: -0.65, twist: 0.3, tuck: 0.35, fan: -0.3, still: 1, angry: 1, mouth: 1, reach: 0.9, grip: -0.5, crest: -0.5, flare: 0.8, tLift: 0.3 },
    follow: { y: 0.0, z: 0.14, pitch: 0.25, hp: -0.15, neck: 0.4, lift: -0.4, sweep: 0.45, twist: 0.2, still: 1, angry: 1, mouth: 0.5, reach: 0.5, grip: 0.8, flare: 0.4 },
    inhale: { y: 0.08, z: -0.08, pitch: -0.3, hp: -0.35, neck: -0.6, lift: 0.55, sweep: -0.4, fan: 1, still: 1, angry: 0.9, mouth: 0.3, crest: 0.8, flare: 0.8, glow: 0.5, puff: 1, tLift: 0.3 },
    exhale: { y: 0.03, z: 0.08, pitch: 0.2, hp: -0.3, neck: 1, lift: -0.2, sweep: 0.55, twist: 0.25, fan: 0.8, still: 1, angry: 1, mouth: 1.15, crest: -0.3, flare: 1.2, glow: 0.7, shake: 0.5, reach: 0.3, tLift: 0.4 },
    hit: { z: -0.1, y: 0.03, pitch: -0.4, roll: 0.15, hp: -0.35, hr: 0.3, lift: 0.45, sweep: 0.35, asym: 0.4, still: 1, hurt: 1, mouth: 0.8, reach: 0.5, grip: -0.4, crest: -0.6, sq: 0.06 },
    cheer: { y: 0.16, pitch: -0.2, hp: -0.3, lift: 0.35, fan: 1, beat: 1.2, happy: 1, mouth: 0.9, crest: 1, flare: 0.8, glow: 0.3, tLift: 0.5, wag: 1 },
    guard: { y: -0.04, z: -0.05, pitch: 0.22, hp: 0.3, neck: -0.6, lift: -0.15, sweep: 1.05, curlW: 0.8, tuck: 0.15, still: 1, angry: 0.9, blink: 0.3, glow: 0.4, flare: 0.5, grip: 0.8, crest: -0.4 },
    charge: { y: 0.04, pitch: 0.2, hp: 0.2, neck: -0.5, lift: 0.3, sweep: 0.35, curlW: 0.3, tuck: 0.25, fan: 1, still: 1, angry: 1, blink: 0.3, mouth: 0.35, glow: 1, flare: 1.3, shake: 0.9, crest: 1, grip: 0.7, tLift: 0.5 },
    ko: { down: 1, blink: 1, mouth: 0.3, still: 1 },
    taunt: { y: 0.06, pitch: -0.25, hp: -0.3, lift: 0.5, sweep: -0.2, fan: 1, still: 0.7, angry: 0.9, mouth: 1, crest: 1, flare: 0.9, reach: 0.5, grip: -0.4, tLift: 0.4 },
  };
  for (const k in over.poses || {}) P[k] = { ...P[k], ...over.poses[k] };
  const ex2 = { ...P.exhale, lift: 0.15, sweep: 0.2, z: 0.05, shake: 0.3 };
  const ex3 = { ...P.exhale, z: 0.07, shake: 0.3 };
  const clips = {
    intro: lclip(1.5, [[0, P.gather], [0.16, { ...P.gather, blink: 0, angry: 0.6 }], [0.36, P.burst, 'back'], [0.55, { ...P.burst, lift: 0.1, sweep: 0.2, shake: 0.2 }], [0.72, { ...P.burst, lift: 0.45, y: 0.08, shake: 0.1 }], [1, {}]]),
    attack: lclip(0.8, [[0, {}], [0.3, P.wind, 'out'], [0.46, P.strike, 'snap'], [0.68, P.follow], [1, {}]]),
    shoot: lclip(1.0, [[0, {}], [0.28, P.inhale, 'out'], [0.4, P.exhale, 'snap'], [0.55, ex2], [0.68, ex3, 'out'], [0.8, { ...ex3, lift: 0 }], [1, {}]]),
    charge: lclip(1.1, [[0, {}], [0.25, { ...P.charge, glow: 0.4, flare: 0.5, shake: 0.3, mouth: 0 }, 'out'], [0.85, P.charge], [1, { ...P.charge, glow: 0.5, shake: 0.3 }]]),
    hit: lclip(0.6, [[0, { ...P.hit, z: -0.05 }], [0.2, P.hit, 'out'], [0.55, { z: -0.03, pitch: 0.12, hp: 0.1, angry: 0.7, blink: 0.4, lift: -0.1 }], [1, {}]], { scaled: true }),
    happy: lclip(1.5, [[0, {}], [0.2, { ...P.cheer, roll: 0.2, spin: 0.35, x: 0.06, hr: 0.2 }, 'out'], [0.5, { ...P.cheer, y: 0.2, roll: -0.2, spin: -0.35, x: -0.06, hr: -0.2 }], [0.78, { ...P.cheer, y: 0.12, roll: 0.1, spin: 0.15, hr: 0.15 }], [1, {}]]),
    guard: lclip(1.0, [[0, {}], [0.18, P.guard, 'back'], [0.78, P.guard], [1, {}]]),
    faint: lclip(1.2, [[0, P.hit], [0.22, { ...P.hit, hurt: 0.7, blink: 0.5, roll: 0.2, lift: 0.2 }, 'out'], [0.45, { down: 0.35, blink: 1, mouth: 0.4, still: 1, roll: -0.1, lift: 0.4 }], [0.78, P.ko, 'in'], [0.88, { ...P.ko, down: 0.94 }, 'out'], [1, P.ko]], { hold: true }),
    taunt: lclip(1.2, [[0, {}], [0.22, { ...P.taunt, kick: 0.6 }, 'back'], [0.45, { ...P.taunt, lift: 0.1, sweep: 0.3, pitch: 0.05, hp: -0.05, kick: -0.6 }], [0.7, { ...P.taunt, kick: 0.4, shake: 0.3 }], [1, {}]]),
    ...over.clips,
  };
  const fast = {
    attack: lclip(0.6, [[0, P.wind], [0.25, P.strike, 'snap'], [0.58, P.follow], [1, {}]]),
    shoot: lclip(0.8, [[0, P.inhale], [0.15, P.exhale, 'snap'], [0.38, ex2], [0.55, ex3, 'out'], [0.72, { ...ex3, lift: 0 }], [1, {}]]),
    ...over.fast,
  };
  const fidgets = [
    lclip(3.0, [[0, {}], [0.2, { hyaw: 0.7, hr: 0.08, hp: -0.08 }], [0.45, { hyaw: 0.7, hr: 0.08, hp: -0.08 }], [0.65, { hyaw: -0.6, hr: -0.08 }], [0.85, { hyaw: -0.6, hr: -0.08 }], [1, {}]]),
    lclip(2.2, [[0, {}], [0.25, { y: 0.06, pitch: -0.15, hp: -0.3, lift: 0.4, fan: 0.8, still: 0.6, mouth: 0.9, crest: 0.8, flare: 0.7, glow: 0.3 }, 'out'], [0.65, { y: 0.07, pitch: -0.18, hp: -0.35, lift: 0.45, fan: 0.8, still: 0.6, mouth: 0.8, crest: 0.8, flare: 0.8, glow: 0.3 }], [1, {}]]),
  ];
  return {
    clips, fast, fidgets,
    idle: conv(over.idle || {}),
    battle: conv({ ...ZERO, ...conv({ pitch: 0.1, hp: -0.08, angry: 0.6, reach: 0.25, grip: -0.2, fan: 0.3, crest: 0.3, flare: 0.25, beat: 0.3, ...over.battle }) }),
    windup: conv({ ...ZERO, ...conv({ ...P.wind, z: 0 }) }),
    strike: conv({ ...ZERO, ...conv({ ...P.strike, z: 0 }) }),
  };
}

// ---------------------------------------------------------------------------
// Rig
// ---------------------------------------------------------------------------
export class Spring {
  constructor(k = 100, c = 10) { this.x = 0; this.v = 0; this.k = k; this.c = c; }
  step(t, dt, lim = 1.5) {
    const n = Math.ceil(dt / 0.016), h = dt / max(n, 1);
    for (let i = 0; i < n; i++) { this.v += ((t - this.x) * this.k - this.v * this.c) * h; this.x += this.v * h; }
    this.x = clamp(this.x, -lim, lim); return this.x;
  }
}
const _e = new THREE.Euler(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3();
export const rot = (b, x, y, z, order = 'YXZ') => b.quaternion.setFromEuler(_e.set(x, y, z, order));
export const turn = (b, x, y, z, order = 'YXZ') => b.quaternion.multiply(_q.setFromEuler(_e.set(x, y, z, order)));

/** Transform of a bone in the space of the body group. */
export function inBody(b, pivot, pos, q) {
  pos.set(0, 0, 0); q.identity();
  for (; b && b !== pivot.parent; b = b.parent) { pos.multiply(b.scale).applyQuaternion(b.quaternion).add(b.position); q.premultiply(b.quaternion); }
}

/**
 * Keep a chain above the floor by bending each joint upward. `tip` is the bind-space end.
 * Call after the chain has been posed.
 */
export function drape(ctx, bones, tip, floor = 0.02, flatten = 0) {
  const pos = _a, q = _q2, wq = new THREE.Quaternion(), d = new THREE.Vector3(), nd = new THREE.Vector3(), seg = new THREE.Vector3();
  inBody(bones[0].parent, ctx.pivot, pos, q);
  for (let i = 0; i < bones.length; i++) {
    const b = bones[i]; pos.add(_b.copy(b.position).applyQuaternion(q));
    if (i + 1 < bones.length) seg.copy(bones[i + 1].position); else seg.set(tip[0], tip[1], tip[2]).sub(b.userData.bind);
    wq.copy(q).multiply(b.quaternion); d.copy(seg).applyQuaternion(wq);
    const need = floor - (pos.y + d.y);
    if (need > 0 || flatten > 0) {
      const L = d.length(); d.divideScalar(L);
      const ny = clamp(d.y + (need > 0 ? need : need * flatten) / L, -1, 0.9); let hl = hypot(d.x, d.z);
      if (hl < 1e-3) { d.z = -1; hl = 1; }
      const k = sqrt(1 - ny * ny) / hl; nd.set(d.x * k, ny, d.z * k);
      wq.premultiply(_q.setFromUnitVectors(d, nd));
      b.quaternion.copy(q).invert().multiply(wq);
    }
    q.copy(wq);
  }
}

// Extreme vertices per bone for floor contact.
function probes(geo, bones, skip) {
  const P = geo.attributes.position.array, SI = geo.attributes.skinIndex.array, out = [];
  const dirs = []; for (let x = -1; x <= 1; x++) for (let y = -1; y <= 1; y++) for (let z = -1; z <= 1; z++) if (x || y || z) dirs.push([x, y, z]);
  const best = bones.map(() => dirs.map(() => [-1e9, -1]));
  for (let i = 0; i < P.length / 3; i++) {
    const b = SI[i * 4]; if (skip(bones[b].name)) continue;
    const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2], B = best[b];
    for (let d = 0; d < dirs.length; d++) { const D = dirs[d], s = x * D[0] + y * D[1] + z * D[2]; if (s > B[d][0]) { B[d][0] = s; B[d][1] = i; } }
  }
  bones.forEach((b, i) => {
    const set = new Set(best[i].map((e) => e[1]).filter((v) => v >= 0)); if (!set.size) return;
    out.push({ i, pts: [...set].map((v) => [P[v * 3] - b.userData.bind.x, P[v * 3 + 1] - b.userData.bind.y, P[v * 3 + 2] - b.userData.bind.z]) });
  });
  return out;
}
function lowest(R) {
  const { bones, mats, par } = R;
  R.ctx.pivot.updateMatrix();
  for (let i = 0; i < bones.length; i++) { bones[i].updateMatrix(); mats[i].multiplyMatrices(i ? mats[par[i]] : R.ctx.pivot.matrix, bones[i].matrix); }
  let lo = 1e9;
  for (const g of R.probes) { const e = mats[g.i].elements; for (const p of g.pts) { const y = e[1] * p[0] + e[5] * p[1] + e[9] * p[2] + e[13]; if (y < lo) lo = y; } }
  return lo;
}

function makeRig(ctx, def) {
  const B = ctx.B, T = def.rig;
  const list = (pre) => ctx.bones.filter((b) => b.name.startsWith(pre));
  return {
    ctx, B, T, bones: ctx.bones, mats: ctx.bones.map(() => new THREE.Matrix4()), par: ctx.bones.map((b) => ctx.bones.indexOf(b.parent)),
    probes: ctx.mesh.geometry.userData.probes,
    neck: list('nk'), tail: list('tl'), crest: list('cr'),
    sides: ['L', 'R'].map((s, i) => ({ s, sg: i ? -1 : 1, w: ['sh', 'el', 'wr'].map((n) => B[n + s]), thigh: B['thigh' + s], shank: B['shank' + s], foot: B['foot' + s], toe: B['toe' + s] })),
    ph: Math.random() * 6, prev: new THREE.Vector3(), init: false,
    lagY: new Spring(60, 7), lagZ: new Spring(60, 7), lagX: new Spring(60, 7), flareS: new Spring(50, 10),
    st: { flare: 0, down: 0, beat: 0, vel: 0, mouth: 0, t: 0, alive: 1, vy: 0, vz: 0 },
  };
}

function pose(ctx, R) {
  const { o, t, dt, mv, pivot } = ctx, { B, T, st } = R;
  const C = (k) => o[MAP[k]];
  const dn = sat(o.down), alive = 1 - dn;
  const still = sat(C('still')), flareIn = max(0, C('flare'));
  st.flare = dt > 0 ? max(0, R.flareS.step(flareIn * alive, dt, 2)) : flareIn;
  st.down = dn; st.alive = alive; st.t = t;

  // wingbeat: a quick downstroke and a slower recovery
  R.ph += dt * (T.rate || 4.2) * (1 + o.beat * 0.45 + mv * 0.3) * (1 - still * 0.5);
  const amp = (T.amp ?? 0.4) * (1 - still * 0.9) * alive * (1 + min(o.beat, 1.5) * 0.25);
  const ph = R.ph + 0.3 * sin(R.ph), wave = sin(ph), vel = cos(ph);
  st.beat = wave * amp; st.vel = vel * amp; st.ph = ph; st.amp = amp;

  // whole body, turning about the hips
  const F = T.fall || {}, hover = R.hover;
  const sh = o.shake * 0.004;
  const pitch = (T.pitch || 0) * alive + o.tilt + o.lean * 0.6 + dn * (F.pitch ?? 1.25);
  const roll = o.roll + dn * (F.roll ?? 0.12), yaw = o.spin + dn * (F.yaw ?? 0.3);
  const bob = -sin(ph - 0.6) * amp * 0.07;
  const sq = clamp(o.sq, -0.2, 0.2) * 0.6;
  pivot.scale.set(1 + sq * 0.5, 1 - sq, 1 + sq * 0.5);
  pivot.rotation.set(pitch, yaw, roll, 'YXZ');
  const c = B.hips.userData.bind;
  _c.copy(c).multiply(pivot.scale).applyQuaternion(pivot.quaternion);
  pivot.position.set(c.x - _c.x + o.x + sin(t * 71) * sh, c.y - _c.y + (hover + o.y + bob) * alive - dn * 0.4 + sin(t * 83) * sh * 0.5, c.z - _c.z + o.z + o.hz + dn * (F.z ?? -0.15));

  // follow-through
  _a.set(o.x + o.spin * 0.3 + o.hyaw * 0.1 + o.roll * 0.3, o.y + bob, o.z + pitch * 0.2);
  if (dt > 0 && R.init) {
    _b.subVectors(_a, R.prev).divideScalar(dt).clampLength(0, 3);
    R.lagX.v -= _b.x * dt * 12; R.lagY.v -= _b.y * dt * 12; R.lagZ.v -= _b.z * dt * 12;
    st.vy = _b.y; st.vz = _b.z;
  }
  R.prev.copy(_a); R.init = true;
  st.lx = R.lagX.step(0, dt, 0.8); st.ly = R.lagY.step(0, dt, 0.8); st.lz = R.lagZ.step(0, dt, 0.8);

  // torso and neck
  const br = sin(t * 2.2) * alive;
  rot(B.hips, 0, 0, 0);
  rot(B.torso, o.lean * 0.3 + br * 0.01, o.twist * 0.5, o.side * 0.4);
  const puff = 1 + C('puff') * 0.04 + br * 0.006;
  B.torso.scale.setScalar(puff);
  const mo = clamp(o.mouth + (T.gape || 0) * alive, 0, 1.3); st.mouth = mo;
  const ext = C('neck'), nn = R.neck.length;
  // the head stays level against the body's pitch
  const hp = o.hp - pitch * (T.level ?? 0.45) * alive - mo * 0.08 + dn * (F.hp ?? -0.5);
  const hyaw = o.hyaw * alive + dn * (F.hyaw ?? 0.5), hr = o.hr * alive + dn * (F.hr ?? 0);
  const share = T.neckShare ?? 0.5, reachK = T.neckK ?? 0.35;
  let net = 0;
  R.neck.forEach((b, i) => {
    // extending the neck swings its base forward and its top back
    const k = (nn > 1 ? lerp(1, -0.5, i / (nn - 1)) : 0.5) * ext * reachK; net += k;
    rot(b, (hp * share) / nn + k + st.lz * 0.1, (hyaw * share) / nn, (hr * share) / nn);
  });
  if (nn) R.neck[0].scale.setScalar(1 / puff);
  rot(B.head, hp * (1 - share) - net, hyaw * (1 - share), hr * (1 - share));
  if (B.bill) rot(B.bill, mo * (T.jaw ?? 0.4), 0, 0);

  // wings
  const W = T.wing || {};
  const cl = C('lift'), lift = (W.lift || 0) + cl * (cl > 0 ? W.up ?? 1 : W.down ?? 1), sweep = (W.sweep || 0) + C('sweep'), twist = (W.twist || 0) + C('twist');
  const tuck = sat(C('tuck')), curlW = C('curlW');
  for (const S of R.sides) {
    const g = S.sg, [a, b, d] = S.w;
    const L = lift + wave * amp + C('asym') * g, Sw = sweep - vel * amp * (T.swing ?? 0.45) - tuck * 0.2;
    const Tw = twist + vel * amp * 0.3;
    // +lift raises, +sweep brings forward (down toward the floor when fainted), +twist tips the leading edge forward
    const l0 = lerp(L, F.lift ?? 0.1, dn), s0 = lerp(Sw, F.sweep ?? 0.35, dn), t0 = lerp(Tw, F.twist ?? 0, dn);
    rot(a, t0, -g * s0, g * l0, 'YZX');
    const lag1 = -vel * amp * 0.45, lag2 = -cos(ph - 0.5) * amp * 0.6;
    const fold = tuck * alive;
    rot(b, 0, -g * (curlW * 0.5 + lag1 * 0.3), g * (lag1 + fold * 0.5 - curlW * 0.1), 'YZX');
    rot(d, 0, -g * (curlW * 0.6 + lag2 * 0.4 + fold * 0.2), g * (lag2 - fold * 1.1 + C('fan') * 0.08 * alive - (F.droop ?? 0.1) * dn), 'YZX');

    // legs
    const Lg = T.legs || {}, kick = C('kick') * g, sw = sin(t * 1.7 + g) * 0.05 * alive + st.lz * 0.3;
    const reach = C('reach') + kick * 0.5 - mv * 0.5;
    const grip = (Lg.grip ?? 0.3) + C('grip');
    const lk = Lg.k ?? 1;
    rot(S.thigh, lerp(-(Lg.reach || 0) - reach * 0.8 * lk + sw, F.leg ?? 0.6, dn), 0, g * (max(0, reach) * 0.15 + 0.1 * dn));
    rot(S.shank, lerp((-reach * 0.35 + max(0, -reach) * 0.3) * lk, 0.2, dn), 0, 0);
    rot(S.foot, lerp(-reach * 0.3 * lk + sw, 0.2, dn), 0, 0);
    rot(S.toe, clamp(grip, -0.6, 1.3) * (Lg.gripK ?? 0.7), 0, 0);
  }

  // crest
  const cr = C('crest') * alive - dn * 0.5;
  R.crest.forEach((b, i) => rot(b, cr * (T.crestK ?? 0.12) + st.ly * 0.15 + sin(t * 2.4 - i) * 0.02 * alive, st.lx * 0.2, 0));

  // tail
  const nt = R.tail.length, TK = T.tail || {};
  R.tail.forEach((b, i) => {
    const k = (i + 1) / nt, w = (TK.wave ?? 0.05) * (1 + o.wag) * alive;
    rot(b, (o.tLift * (TK.lift ?? 0.3)) / max(1, nt * 0.6) + sin(t * (TK.speed ?? 2) - i * 0.8) * w + sin(ph - 1 - i * 0.6) * amp * 0.08 * (TK.beat ?? 1) + st.ly * (TK.lag ?? 0.25) * (0.5 + k) - (i ? 0 : pitch * (TK.comp ?? 0.3) * alive),
      sin(t * (TK.speed ?? 2) * 0.7 - i * 0.7) * w * 1.3 + st.lx * 0.3 * (TK.beat ?? 1), 0);
  });

  st.fan = C('fan'); st.crest = cr; st.pitch = pitch; st.tuck = tuck;
  T.pose?.(ctx, R, st);

  // floor contact
  if (dn > 0 || pivot.position.y < hover * 0.5 || abs(pitch) > 0.35 || abs(roll) > 0.2) {
    const lo = lowest(R);
    if (lo < 0.005) pivot.position.y += 0.005 - lo;
    else if (dn > 0.5) pivot.position.y -= lo * smooth(0.5, 1, dn);
  }
  T.after?.(ctx, R, st);
}

// ---------------------------------------------------------------------------
// Ambient motes: frost glints, sparks or embers drifting around the body.
// ---------------------------------------------------------------------------
const MOTE_VS = /* glsl */`
attribute vec3 aCorner; attribute vec4 aSeed; attribute vec3 aAt;
uniform vec4 uM; // time, amount, size, kind
uniform vec4 uD; // drift xyz, spread
varying vec2 vQ; varying float vL; varying vec4 vS; varying vec3 vW;
void main(){
  float S = length(modelMatrix[0].xyz);
  bool spark = uM.w > .5 && uM.w < 1.5;
  float sp = spark ? 2.2+aSeed.x*2. : .25+aSeed.x*.3;
  if (uM.w > 1.5) sp = .6+aSeed.x*.7;
  float ph = uM.x*sp + aSeed.y*17., l = fract(ph), cyc = floor(ph);
  vec3 h = vec3(hdHash(vec2(cyc, aSeed.z*91.)), hdHash(vec2(cyc+7., aSeed.x*57.)), hdHash(vec2(cyc+3., aSeed.y*33.)))-.5;
  vec3 c = aAt + h*uD.w*vec3(1.,1.,.8);
  c += uD.xyz*l*(.6+.8*aSeed.z);
  c.x += sin(l*6.+aSeed.y*20.)*.03; c.z += cos(l*5.+aSeed.x*20.)*.03;
  float on = smoothstep(aSeed.w-.1, aSeed.w+.05, uM.y);
  float sz = uM.z*(.6+.8*aSeed.x)*sin(l*3.14159)*on;
  float r = aSeed.z*6.283 + (spark ? cyc : l*2.);
  vec4 w = modelMatrix*vec4(c,1.); vW = w.xyz;
  vec4 mv = viewMatrix*w;
  vec2 k = aCorner.xy; if (uM.w > 1.5) { k.y *= 1.6; r = 0.; }
  mv.xy += vec2(k.x*cos(r)-k.y*sin(r), k.x*sin(r)+k.y*cos(r))*sz*S;
  vQ = aCorner.xy; vL = l; vS = vec4(aSeed.xyz, cyc);
  gl_Position = projectionMatrix*mv;
}`;
const MOTE_FS = /* glsl */`
uniform vec4 uM; uniform vec3 uC0, uC1; uniform float uFade;
varying vec2 vQ; varying float vL; varying vec4 vS; varying vec3 vW;
float seg(vec2 p, vec2 a, vec2 b){ vec2 pa=p-a, ba=b-a; return length(pa-ba*clamp(dot(pa,ba)/dot(ba,ba),0.,1.)); }
void main(){
  vec2 p = vQ;
  if (uM.w < .5) {
    vec2 q = abs(p); float d = sqrt(q.x)+sqrt(q.y);
    float tw = .6+.4*sin(vL*30.+vS.x*20.);
    float s = (1.-smoothstep(.6,1.,d))*tw + exp(-length(p)*4.)*.6*(1.-smoothstep(.5,1.,length(p)));
    gl_FragColor = vec4(mix(uC0,uC1,vS.y)*s*uFade, 0.);
  } else if (uM.w < 1.5) {
    float j = (hdHash(vS.xw)-.5)*.6, k = (hdHash(vS.yw)-.5)*.6;
    vec2 a0=vec2(-.95,0.), a1=vec2(-.4,.3+j), a2=vec2(0.,-.3+k), a3=vec2(.45,.25-j), a4=vec2(.95,-.05);
    float d = min(min(seg(p,a0,a1),seg(p,a1,a2)),min(seg(p,a2,a3),seg(p,a3,a4)));
    float tp = 1.-.7*abs(p.x);
    float core = 1.-smoothstep(.04*tp,.09*tp,d), halo = 1.-smoothstep(.08*tp,.24*tp,d);
    float a = halo*(1.-vL*.5)*uFade;
    gl_FragColor = vec4(mix(uC0,uC1,core)*a, a*.7);
  } else {
    float r = length(p); float a = (1.-smoothstep(.2,1.,r))*uFade;
    gl_FragColor = vec4(mix(uC0,uC1,vL)*a, a*.4);
  }
}`;

/** kind 0 glint, 1 spark, 2 ember. anchors in the parent's space. */
export function motes(kind, anchors, { n = 24, size = 0.03, spread = 0.2, drift = [0, -0.2, 0], c0, c1, seed = 3 }) {
  n = max(6, Math.round(n * QUALITY.k));
  const R = rng(seed), corner = [], sd = [], at = [], idx = [];
  for (let i = 0; i < n; i++) {
    const s = [R(), R(), R(), (i + 0.5) / n], A = anchors[i % anchors.length];
    for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { corner.push(x, y, 0); sd.push(...s); at.push(...A); }
    idx.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(corner.length), 3));
  g.setAttribute('aCorner', new THREE.Float32BufferAttribute(corner, 3));
  g.setAttribute('aSeed', new THREE.Float32BufferAttribute(sd, 4));
  g.setAttribute('aAt', new THREE.Float32BufferAttribute(at, 3));
  g.setIndex(idx); g.boundingBox = new THREE.Box3(); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1);
  const u = { uM: { value: new THREE.Vector4(0, 0, size, kind) }, uD: { value: new THREE.Vector4(...drift, spread) }, uC0: { value: new THREE.Color().setRGB(...c0) }, uC1: { value: new THREE.Color().setRGB(...c1) }, uFade: { value: 1 } };
  const mat = shader({ uniforms: u, vertexShader: MOTE_VS, fragmentShader: MOTE_FS, transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor });
  const mesh = new THREE.Mesh(g, mat); mesh.frustumCulled = false; mesh.raycast = () => {}; mesh.renderOrder = 8;
  return { mesh, set(t, a) { u.uM.value.x = t; u.uM.value.y = a; mesh.visible = a > 0.01; }, flash(v) { u.uFade.value = v > 1 ? 0 : 1; }, dispose() { g.dispose(); mat.dispose(); } };
}

// ---------------------------------------------------------------------------
// Assembly
// ---------------------------------------------------------------------------
function merge(geo, G, def) {
  const A = geo.attributes, n0 = A.position.count, n = n0 + G.n;
  if (n > 65535) throw new Error(def.id + ': too many vertices');
  const cat = (name, T, arr, size, nrm) => { const out = new T(n * size); out.set(A[name].array.subarray(0, n0 * size)); out.set(arr, n0 * size); geo.setAttribute(name, new THREE.BufferAttribute(out, size, nrm)); return out; };
  const pos = cat('position', Float32Array, G.pos, 3); cat('normal', Float32Array, G.nor, 3);
  const aux = cat('aAux', Uint8Array, G.aux, 4, true), si = cat('skinIndex', Uint8Array, G.si, 4), sw = cat('skinWeight', Uint8Array, G.sw, 4, true);
  const p0 = cat('aP0', Uint8Array, [], 4, true), p1 = cat('aP1', Uint8Array, [], 4, true); p0.fill(255, n0 * 4); p1.fill(255, n0 * 4);
  const K = new Float32Array(n * 4); K.set(G.k, n0 * 4); geo.setAttribute('aK', new THREE.BufferAttribute(K, 4));
  for (let i = 0; i < n0; i++) {
    aux[i * 4 + 2] = 255; aux[i * 4 + 3] = 255;
    if (def.skin) packW(def.skin([pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]]), G.S.bi, si, sw, i * 4);
  }
  const i0 = geo.index.array, I = new Uint16Array(i0.length + G.idx.length); I.set(i0);
  for (let i = 0; i < G.idx.length; i++) I[i0.length + i] = G.idx[i] + n0;
  geo.setIndex(new THREE.BufferAttribute(I, 1)); geo.computeBoundingBox(); geo.computeBoundingSphere();
  geo.userData.tris = I.length / 3;
}

const lines = new Map();
function outline(def, shiny, col) {
  const key = def.id + (shiny ? 's' : '');
  if (lines.has(key)) return lines.get(key);
  const m = new THREE.MeshBasicMaterial({ color: col, side: THREE.BackSide });
  m.customProgramCacheKey = () => 'legend-outline';
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aAux;').replace('#include <project_vertex>', `vec4 mvPosition = modelViewMatrix * vec4(transformed, 1.);
float wpx = clamp(max(-mvPosition.z, .1)*.002, .0012, .011)*aAux.w;
mvPosition.xyz += normalize(normalMatrix * objectNormal)*wpx; mvPosition.z -= wpx*1.5 + (1.-step(.01,aAux.w))*.05;
gl_Position = projectionMatrix*mvPosition;`);
  };
  lines.set(key, m); return m;
}

const COMMON = {
  BEAK: 'col = mix(cBeakD, cBeak, smoothstep(0., .7, c)); col = mix(col, cMouth, cFill((c+.45)*.02)); gSpec = .12;',
  MOUTH: 'col = mix(cMouth*.45, cMouth*1.3, smoothstep(.5,1.,s)); gIn = 1.;',
  FOOT: 'col = mix(cFootD, cFoot, ex > .5 ? .75 : smoothstep(-.9,.5,c)); if (ex > .5) col *= 1.-.08*smoothstep(.6,1.,sin(s*30.)); gSpec = .1;',
  CLAW: 'col = mix(cClaw*.7, cClaw, smoothstep(0.,.6,s)); gSpec = .3;',
};

/**
 * Define a legendary bird on top of the kit.
 *  pal, shinyPal   named colors, visible in GLSL as cName
 *  eye             see eyeGLSL; pal.iris, iris2, iris3, line, white, glow, ao, outline
 *  skin(p)         optional weights for the baked body
 *  plumage(G)      generated geometry
 *  parts           GLSL per PART name, with s, c, ex, face (-1..1)
 *  rig             posing setup; fx(ctx, R, pal) returns { update, flash, dispose }
 */
export function legend(def) {
  let S0 = null, code = null;
  const names = Object.keys(def.pal);
  const glsl = () => {
    if (code) return code;
    const parts = { ...COMMON, ...def.parts };
    const decl = names.map((k, i) => `vec3 c${k[0].toUpperCase() + k.slice(1)} = uC[${i}];`).join('\n');
    const body = Object.entries(parts).map(([k, src], i) => `${i ? '} else ' : ''}if (part == ${PART[k]}) { ${src}\n`).join('');
    code = {
      head: LIB + `uniform vec3 uC[${names.length}];\n` + (def.head || ''),
      frag: `${decl}
int part = int(vK.z+.5); float s = vK.x, c = vK.y, ex = vK.w, face = vAux.z*2.-1.;
gSpec = 0.; gGlow = 0.;
${body}}`,
      face: def.eye ? eyeGLSL(typeof def.eye === 'function' ? def.eye(S0) : def.eye) : '',
    };
    return code;
  };
  const rep = repertoire(def.moves);
  const kdef = {
    res: 0.005, tris: 4200, blend: 0.05, aoReach: 0.1, ...def,
    colors: {}, shiny: {}, outline: def.pal.outline, glow: def.pal.glow, ao: def.pal.ao, line: def.pal.line,
    shade: { rim: 0.45, soft: 0.16, ramp: -0.08, trans: 0.25, ...def.shade },
    get glslHead() { return glsl().head; }, get glsl() { return glsl().frag; }, get glslFace() { return glsl().face; },
    build(S) { S0 = S; def.build(S); },
    anim: { plan: 'flyer', fall: 'none', squash: 0.5, energy: 0.6, bob: 0.02, bobRate: 1.6, ...rep },
    attach(ctx) {
      const geo = ctx.mesh.geometry;
      if (!geo.userData.probes) {
        const G = new Geo(S0, def.seed); def.plumage(G); merge(geo, G, def);
        geo.userData.probes = probes(geo, ctx.bones, def.rig.noProbe || (() => false));
      }
      const box = geo.boundingBox.clone(); if (def.pad) { box.min.add(new THREE.Vector3(...def.pad[0])); box.max.add(new THREE.Vector3(...def.pad[1])); }
      ctx.mesh.boundingBox.copy(box); box.getBoundingSphere(ctx.mesh.boundingSphere); ctx.mesh.boundingSphere.radius *= 1.5;
      const pal = ctx.shiny ? { ...def.pal, ...def.shinyPal } : def.pal, u = ctx.u;
      u.uC = { value: names.map((k) => new THREE.Color(pal[k])) };
      u.uL = { value: new THREE.Vector4() };
      u.uIris.value.set(pal.iris); u.uIris2.value.set(pal.iris2 ?? pal.iris); u.uIris3.value.set(pal.iris3 ?? pal.iris);
      u.uWhite.value.set(pal.white ?? 0xfffcf6); u.uLine.value.set(pal.line); u.uGlowC.value.set(pal.glow); u.uAO.value.set(pal.ao);
      Object.assign(u, def.uniforms?.(pal, ctx) || {});
      const mat = ctx.mesh.material, prev = mat.onBeforeCompile;
      mat.customProgramCacheKey = () => 'hd|legend-' + def.id;
      mat.onBeforeCompile = (s, r) => {
        prev.call(mat, s, r);
        s.vertexShader = s.vertexShader.replace('attribute vec4 aAux;', 'attribute vec4 aAux; attribute vec4 aK; varying vec4 vK;').replace('vAux=aAux;', 'vAux=aAux; vK=aK;');
        s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', OUTC + (def.outc || '') + '\n#include <opaque_fragment>');
      };
      const line = ctx.pivot.children.find((m) => m !== ctx.mesh && m.isSkinnedMesh);
      if (line) line.material = outline(def, ctx.shiny, pal.outline);
      const R = (ctx.R = makeRig(ctx, def)); R.hover = def.hover || 0;
      def.rig.init?.(ctx, R);
      const fx = def.fx?.(ctx, R, pal);
      return {
        update(dt) { const st = R.st; u.uL.value.set(st.flare, st.down, st.beat, ctx.t); fx?.update?.(dt, ctx, st); },
        flash(col, v) { fx?.flash?.(col, v); },
        dispose() { fx?.dispose?.(); },
      };
    },
  };
  kdef.anim.pose = (ctx) => pose(ctx, ctx.R);
  const mod = creature(kdef), pre = mod.preload, make = mod.make;
  let warmed = false;
  mod.preload = () => pre().then(() => { if (!warmed) { warmed = true; make(false)?.dispose(); } });
  return mod;
}

// ---------------------------------------------------------------------------
// Living fire. Flames follow the skeleton, stream with the body's motion and lick upward.
// Two kinds share one mesh: sheets (a continuous curtain of fire, as along a wing) and
// tongues (strips that turn about their own axis to face the camera). Flames are painted
// in three nested bands, every outer band before any inner one, so overlapping flames fuse
// into one body of fire. A last pass writes only the depth of the silhouette, which keeps
// the fire sharp under depth of field.
// ---------------------------------------------------------------------------
const MAXB = 16;
let fires = 0;
const FIRE_COMMON = /* glsl */`
uniform vec4 uF; // time, size, flare, -
uniform vec3 uC0, uC1, uC2, uC3;
uniform vec4 uFlash;
`;
const FIRE_VS = FIRE_COMMON + /* glsl */`
attribute vec3 aRoot; attribute vec3 aDir; attribute vec4 aCard; // x, y, band, width | frequency
attribute vec4 aInfo; // seed, buoyancy, heat, kind (0 tongue, >0 sheet: position along it 0..1 + 1)
attribute vec3 aBone; // bone a, bone b, weight of b
uniform mat4 uB[${MAXB}];
uniform vec3 uBend[${MAXB}];
varying vec4 vC; varying vec4 vI; varying vec3 vW; varying float vAsp;
void main(){
  int ia = int(aBone.x+.5), ib = int(aBone.y+.5);
  mat4 M = uB[ia]*(1.-aBone.z) + uB[ib]*aBone.z;
  vec3 bend = mix(uBend[ia], uBend[ib], aBone.z);
  float S = length(modelMatrix[0].xyz);
  vec3 root = (modelMatrix*M*vec4(aRoot,1.)).xyz;
  vec3 d = mat3(modelMatrix)*mat3(M)*aDir;
  float L = length(d); vec3 ax = d/max(L,1e-5);
  float t = uF.x, sd = aInfo.x*40., v = aCard.y, k = max(v,0.);
  float size = uF.y*(1.+uF.z*.3);
  vec3 toCam = normalize(cameraPosition-root);
  vec3 w;
  if (aInfo.w > .5) {
    float x = aCard.x;
    ax = normalize(mix(ax, vec3(0.,1.,0.), aInfo.y)+vec3(0.,1e-4,0.));
    L *= size*(1.+.06*sin(t*4.+x*9.+sd));
    vec3 up = vec3(0.,1.,0.);
    w = root + ax*L*v + bend*L*k*k*1.1 + up*L*k*k*aInfo.y*.9;
    vec3 wob = vec3(sin(x*11.-t*5.+k*4.+sd), sin(x*8.+t*4.3+k*5.), cos(x*9.-t*4.7+k*4.+sd));
    w += wob*L*.12*k*k;
    vC = vec4(x, v, aCard.z, aCard.w); vAsp = L/S;
  } else {
    ax = normalize(mix(ax, vec3(0.,1.,0.), aInfo.y)+vec3(0.,1e-4,0.));
    L *= size*(1. + .12*sin(t*5.3+sd) + .07*sin(t*8.9+sd*1.7));
    float Wd = aCard.w*S*mix(1., size, .6);
    vec3 side = cross(ax, toCam); float sl = length(side);
    vec3 camR = vec3(viewMatrix[0].x, viewMatrix[1].x, viewMatrix[2].x);
    side = sl > .05 ? side/sl : camR;
    // keep some body when seen end-on
    vec3 axv = normalize(mix(normalize(cross(toCam, side)), ax, smoothstep(.1,.6,sl)));
    vec3 nrm = cross(side, axv);
    float sway = sin(k*3.5-t*6.+sd)*.14 + sin(k*6.-t*9.5+sd*2.)*.05;
    vec3 c = root + axv*L*v + (side*sway + nrm*cos(k*3.-t*5.+sd)*.08)*L*k*k;
    c += bend*L*k*k*1.1 + vec3(0.,1.,0.)*L*k*k*aInfo.y*.8;
    w = c + side*aCard.x*Wd*1.4;
    vC = vec4(aCard.x*1.4, v, aCard.z, 0.); vAsp = L/max(Wd,1e-4);
  }
  vI = aInfo; vW = w;
  gl_Position = projectionMatrix*viewMatrix*vec4(w,1.);
}`;
const FIRE_FS = FIRE_COMMON + /* glsl */`
varying vec4 vC; varying vec4 vI; varying vec3 vW; varying float vAsp;
float smin(float a,float b,float k){ float h=max(k-abs(a-b),0.)/k; return min(a,b)-h*h*k*.25; }
float tongue(vec2 p, vec2 b, float len, float wid, float lean, float ph, float t){
  vec2 q = p-b; float h = clamp(q.y/len,0.,1.);
  float cx = lean*h*h + sin(h*5.-t*8.+ph)*.2*h;
  float r = wid*pow(max(1.-h,0.),.8)*(1.+.3*sin(h*3.14159));
  r *= 1.+.12*sin(h*8.-t*11.+ph)*smoothstep(0.,.4,h);
  return length(vec2(q.x-cx, (q.y-h*len)*vAsp))-r;
}
float shape(vec2 p, float t, float ph){
  float d = tongue(p, vec2(0.,.1), .9, .8, .3*sin(t*2.3+ph), ph, t);
  float s1 = sin(ph*3.)>0. ? 1. : -1.;
  d = smin(d, tongue(p, vec2(.3*s1,.15), .5+.12*sin(t*4.7+ph), .5, .6*s1, ph+2., t*1.1), .3);
  d = smin(d, tongue(p, vec2(-.3*s1,.2), .42+.12*sin(t*5.9+ph+1.), .45, -.6*s1, ph+4., t*1.2), .3);
  return d;
}
// A curtain of fire: x runs along its root and y away from it, both in model units.
// Returns a signed distance; k shrinks the curtain for the inner bands.
float curtain(vec2 p, float len, float cw, float t, float sd, float k, float ends){
  float y = p.y;
  float d = y - len*(.4+.06*sin(p.x*14.+t*3.+sd))*k*mix(.5,1.,ends);
  float i = floor(p.x/cw);
  for (int j=-1;j<=1;j++){
    float c = i+float(j), h1 = hdHash(vec2(c,sd)), h2 = hdHash(vec2(c+17.,sd+3.));
    float L = len*(.72+.3*h2)*(.85+.15*sin(t*(2.6+h1*2.4)+h2*30.))*k*mix(.55,1.,ends);
    float b = len*.12, h = clamp((y-b)/L,0.,1.);
    float cx = (c+.5+(h1-.5)*.4)*cw + (sin(h*4.5-t*6.5+h1*20.)*.45*h + (h2-.3)*.8*h*h)*cw;
    float r = cw*(1.+.3*h1)*pow(max(1.-h,0.),.7)*(.75+.25*k);
    r *= 1.+.15*sin(h*7.-t*9.+h2*10.);
    float e = length(vec2(p.x-cx, y-b-h*L))-r;
    d = smin(d, e, cw*.35);
  }
  return d;
}
void main(){
  float t = uF.x, band = vC.z, sd = vI.x, heat = vI.z, ph = sd*40.;
  vec2 p = vC.xy; float d, depth;
  if (vI.w > .5) {
    float u = vI.w-1., len = vAsp, cw = 1./vC.w;
    vec2 q = vec2(p.x, p.y*len);
    float n1 = texture2D(uNoise, vec2(q.x*1.3+sd*5., q.y*1.1-t*.6)).r-.5;
    float n2 = texture2D(uNoise, vec2(q.x*2.6+sd*3., q.y*2.-t*1.1)).g-.5;
    q.x += n1*.09*p.y;
    float ends = smoothstep(0.,.15,u)*smoothstep(1.,.88,u);
    float s0 = floor(sd*50.+.5);
    float d0 = curtain(q, len, cw, t, s0, 1., ends) + n2*.025*p.y;
    d = d0;
    if (band < .5) {
      // wisps breaking away
      float ci = floor(q.x/(cw*1.5)), wc = t*.8+hdHash(vec2(ci,s0))*9., wl = fract(wc);
      vec2 wq = q-vec2((ci+.5)*cw*1.5+sin(wl*6.+ci)*cw*.2, len*(.8+wl*.4));
      wq.y *= .55; wq.x *= 1.+max(wq.y,0.)*30.;
      if (hdHash(vec2(ci,floor(wc)))>.45) d = min(d, length(wq)-cw*.16*sin(wl*3.14159)*ends);
    } else if (band < 1.5) d = max(curtain(q+vec2(cw*.3,0.), len, cw*.9, t*1.05+2., s0+5., .74+.15*heat, ends)+n1*.04, d0+cw*.18);
    else d = max(curtain(q+vec2(cw*.6,0.), len, cw*.8, t*1.1+4., s0+9., .38+.2*heat, ends)+n2*.03, d0+cw*.36);
    depth = -d/len*1.5;
    d = d/cw;
  } else {
    float n = texture2D(uNoise, vec2(p.x*.12+sd*3.1, p.y*.3-t*.45)).g-.5;
    float n2 = texture2D(uNoise, vec2(p.x*.2+sd*7.3, p.y*.5-t*.7)).r-.5;
    vec2 q = p + vec2(n*.45*p.y, 0.);
    float d0 = shape(q, t, ph) + n2*.35*smoothstep(.2,.9,p.y);
    d = d0;
    if (band < .5) {
      float wc = fract(t*.9+sd*7.);
      vec2 wq = (p-vec2(sin(wc*5.+ph)*.4, .8+wc*.3))*vec2(1., vAsp*.6);
      d = min(d, length(wq)-.15*sin(wc*3.14159)*step(.4,fract(sd*13.)));
    } else if (band < 1.5) d = max(shape(vec2(q.x/(.76+.1*heat), (q.y+.02)/(.7+.2*heat)), t*1.05+.3, ph+1.)*.7 + n*.4, d0+.13);
    else d = max(shape(vec2(q.x/(.52+.12*heat), (q.y+.02)/(.42+.28*heat)), t*1.1+.6, ph+3.)*.5 + n*.3, d0+.26);
    depth = -d*.5;
  }
#ifdef DEPTH_ONLY
  if (d > 0.) discard;
  gl_FragColor = vec4(0.);
#else
  float aa = clamp(fwidth(d), .01, .3);
  float a = 1.-smoothstep(-aa, aa, d);
  if (a < .02) discard;
  vec3 col;
  if (band < .5) col = mix(uC0, uC0*vec3(.8,.5,.5), smoothstep(.4,1.1,p.y));
  else if (band < 1.5) col = mix(uC1, uC1*vec3(1.,.65,.5), smoothstep(.2,.9,p.y));
  else col = mix(uC2, uC3, smoothstep(.12,.14,depth));
  col *= 1.+min(uF.z,1.)*.1;
  col += uFlash.rgb*uFlash.a*.5;
  gl_FragColor = vec4(hdFog(col, vW), a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
#endif
}`;

/**
 * tongues: [{ at, dir (its length is the reach), w, bone | [a, b, k], rise, heat }].
 * sheets: [{ n, at(u) -> { at, dir, bone, heat }, span, freq, rise, seed }].
 * pal: four linear rgb triples from the outer edge to the core.
 */
export function fire(ctx, { tongues = [], sheets = [] }, pal) {
  const names = [], bi = (n) => { let i = names.indexOf(n); if (i < 0) { i = names.length; names.push(n); } if (i >= MAXB) throw new Error('too many fire bones'); return i; };
  const bw = (b) => (Array.isArray(b) ? [bi(b[0]), bi(b[1]), b[2]] : [bi(b), bi(b), 0]);
  const R = rng(17), root = [], dir = [], card = [], info = [], bone = [], idx = [];
  const quad = (a, b, c, d) => idx.push(a, b, c, a, c, d);
  const seeds = tongues.map(() => R()), cols = sheets.map((s) => Array.from({ length: s.n + 1 }, (_, i) => s.at(i / s.n)));
  let outer = 0;
  for (let band = 0; band < 3; band++) {
    sheets.forEach((s, si) => {
      const base = root.length / 3, NV = 6, top = [1.3, 1.15, 0.85][band];
      cols[si].forEach((C, i) => {
        const b = bw(C.bone);
        for (let j = 0; j <= NV; j++) { root.push(...C.at); dir.push(...C.dir); card.push((i / s.n) * s.span, (top * j) / NV, band, s.freq || 9); info.push(s.seed ?? 0.3, s.rise ?? 0.15, C.heat ?? 0.5, 1 + i / s.n); bone.push(...b); }
      });
      for (let i = 0; i < s.n; i++) for (let j = 0; j < NV; j++) { const a = base + i * (NV + 1) + j, c = a + NV + 1; quad(a, c, c + 1, a + 1); }
    });
    tongues.forEach((T, i) => {
      const b = bw(T.bone), base = root.length / 3, NV = 6, top = [1.15, 1.0, 0.8][band];
      for (let j = 0; j <= NV; j++) for (const x of [-1, 1]) {
        root.push(...T.at); dir.push(...T.dir); card.push(x, lerp(-0.25, top, j / NV), band, T.w); info.push(seeds[i], T.rise ?? 0.2, T.heat ?? 0.5, 0); bone.push(...b);
      }
      for (let j = 0; j < NV; j++) { const a = base + j * 2; quad(a, a + 1, a + 3, a + 2); }
    });
    if (!band) outer = idx.length;
  }
  const g = new THREE.BufferGeometry();
  // Positions stay collapsed so a substituted material draws nothing.
  g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(root.length), 3));
  for (const [n, a, s] of [['aRoot', root, 3], ['aDir', dir, 3], ['aCard', card, 4], ['aInfo', info, 4], ['aBone', bone, 3]]) g.setAttribute(n, new THREE.Float32BufferAttribute(a, s));
  g.setIndex(idx); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.5, 0), 1.5); g.boundingBox = new THREE.Box3();
  const C = (c) => ({ value: new THREE.Color().setRGB(...c) });
  const mats = Array.from({ length: MAXB }, () => new THREE.Matrix4()), bends = Array.from({ length: MAXB }, () => new THREE.Vector3());
  const u = { uF: { value: new THREE.Vector4(0, 1, 0, 1) }, uFlash: ctx.u.uFlash, uC0: C(pal[0]), uC1: C(pal[1]), uC2: C(pal[2]), uC3: C(pal[3]), uB: { value: mats }, uBend: { value: bends } };
  const common = { uniforms: u, vertexShader: FIRE_VS, fragmentShader: FIRE_FS, transparent: true, side: THREE.DoubleSide, forceSinglePass: true };
  const mat = shader({ ...common, depthWrite: false });
  const zmat = shader({ ...common, defines: { DEPTH_ONLY: '' }, depthWrite: true, colorWrite: false });
  const zg = new THREE.BufferGeometry();
  for (const n in g.attributes) zg.setAttribute(n, g.attributes[n]);
  zg.setIndex(g.index); zg.setDrawRange(0, outer); zg.boundingSphere = g.boundingSphere; zg.boundingBox = g.boundingBox;
  // Drawn ahead of other transparent effects, each bird's color and depth as a pair.
  const order = -0.9 + (fires++ % 64) * 0.01;
  const mesh = new THREE.Mesh(g, mat), zmesh = new THREE.Mesh(zg, zmat);
  for (const [m, o] of [[mesh, order], [zmesh, order + 0.005]]) { m.frustumCulled = false; m.raycast = () => {}; m.renderOrder = o; ctx.pivot.add(m); }
  const track = names.map((n) => { const i = ctx.bones.indexOf(ctx.B[n]); return { i, inv: ctx.mesh.skeleton.boneInverses[i], prev: new THREE.Vector3(), vel: new THREE.Vector3(), bv: new THREE.Vector3(), have: false }; });
  const all = ctx.bones.map(() => new THREE.Matrix4()), par = ctx.bones.map((b) => ctx.bones.indexOf(b.parent));
  const w = new THREE.Vector3(), d = new THREE.Vector3(), tg = new THREE.Vector3();
  // Where the flames reach in the current pose, for measuring the outline (see ../shape.js).
  const flame = (T, rise, len) => { const [i, j, k] = bw(T.bone); return { at: new THREE.Vector3(...T.at), dir: new THREE.Vector3(...T.dir), i, j, k, rise, len, w: T.w || 0 }; };
  const tips = [...sheets.flatMap((s, si) => cols[si].map((T) => flame(T, s.rise ?? 0.15, 1.15))), ...tongues.map((T) => flame(T, T.rise ?? 0.2, 1.12))];
  const tip = new THREE.Vector3(), tip2 = new THREE.Vector3(), ax = new THREE.Vector3(), ax2 = new THREE.Vector3(), bend = new THREE.Vector3(), side = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
  mesh.userData.reach = (add) => {
    const size = u.uF.value.y * (1 + u.uF.value.z * 0.3);
    for (const T of tips) {
      tip.copy(T.at).applyMatrix4(mats[T.i]).lerp(tip2.copy(T.at).applyMatrix4(mats[T.j]), T.k);
      ax.copy(T.dir).transformDirection(mats[T.i]).lerp(ax2.copy(T.dir).transformDirection(mats[T.j]), T.k).normalize().lerp(UP, T.rise).normalize();
      const L = T.dir.length() * size, k = Math.min(1, T.len);
      tip.addScaledVector(ax, L * T.len).addScaledVector(bend.copy(bends[T.i]).lerp(bends[T.j], T.k), L * k * k * 1.1);
      tip.y += L * k * k * T.rise * 0.85;
      add(tip);
      if (T.w) { side.crossVectors(ax, UP).normalize().multiplyScalar(T.w * 0.6 + L * 0.15); add(tip.addScaledVector(ax, -L * 0.3).add(side)); add(tip.addScaledVector(side, -2)); }
    }
  };
  return {
    mesh, u, all,
    update(dt, t, size, flare) {
      u.uF.value.set(t, size, flare, 1);
      const piv = ctx.pivot; piv.updateWorldMatrix(true, false);
      for (let i = 0; i < all.length; i++) { const b = ctx.bones[i]; b.updateMatrix(); if (i) all[i].multiplyMatrices(all[par[i]], b.matrix); else all[i].copy(b.matrix); }
      const S = max(piv.matrixWorld.getMaxScaleOnAxis(), 1e-3);
      for (let i = 0; i < track.length; i++) {
        const k = track[i];
        mats[i].multiplyMatrices(all[k.i], k.inv);
        if (dt <= 0) continue;
        w.setFromMatrixPosition(all[k.i]).applyMatrix4(piv.matrixWorld);
        if (k.have) { d.subVectors(w, k.prev); if (d.length() > 1.5 * S) { d.set(0, 0, 0); k.vel.set(0, 0, 0); } d.divideScalar(dt * S); k.vel.lerp(d, 1 - Math.exp(-12 * dt)); }
        k.prev.copy(w); k.have = true;
        tg.copy(k.vel).multiplyScalar(-0.35).clampLength(0, 0.7);
        const n = Math.ceil(dt / 0.016), h = dt / n;
        for (let s = 0; s < n; s++) { k.bv.addScaledVector(d.subVectors(tg, bends[i]), 70 * h).multiplyScalar(Math.exp(-8 * h)); bends[i].addScaledVector(k.bv, h); }
      }
    },
    dispose() { g.dispose(); zg.dispose(); mat.dispose(); zmat.dispose(); },
  };
}
