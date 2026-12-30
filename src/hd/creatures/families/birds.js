import { flatShiny } from '../../../shiny/palette.js';
// Shared toolkit for the bird family (Pidgeotto, Spearow) and Zubat.
// Bodies are sculpted with the creature kit. Layered plumage and folding wings need per-feather
// bones and morph targets, which the kit lacks, so they are built here and baked by
// tools/bake/birds.mjs. The rig and performances below replace the kit's generic animator.
import * as THREE from 'three';
import { rng } from '../../../core.js';
import { toon } from '../../shared.js';
import { Sculpt } from '../kit/sculpt.js';

// ---------------------------------------------------------------------------
// Small vector helpers on plain arrays, used only while building geometry.
// ---------------------------------------------------------------------------
const { sin, cos, PI, sqrt, abs, min, max, pow, atan2, hypot } = Math;
export const sat = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
export const mix = (a, b, t) => a + (b - a) * t;
export const ss = (a, b, v) => { const t = sat((v - a) / (b - a)); return t * t * (3 - 2 * t); };
export const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
export const mad = (a, b, s) => [a[0] + b[0] * s, a[1] + b[1] * s, a[2] + b[2] * s];
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const len = (a) => hypot(a[0], a[1], a[2]);
export const norm = (a) => { const l = len(a); return l > 1e-12 ? [a[0] / l, a[1] / l, a[2] / l] : [0, 1, 0]; };
export const mixv = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
export const bez = (a, b, c, t) => mixv(mixv(a, b, t), mixv(b, c, t), t);
export const bez3 = (a, b, c, d, t) => bez(mixv(a, b, t), mixv(b, c, t), mixv(c, d, t), t);
export const mir = (a) => [-a[0], a[1], a[2]];
const cl = (v, a, b) => (v < a ? a : v > b ? b : v);

/** Catmull-Rom path through points, t in 0..1. */
export function spline(pts) {
  const c = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)), false, 'centripetal');
  const N = 96, tab = c.getSpacedPoints(N).map((v) => [v.x, v.y, v.z]);
  const f = (t) => { const x = sat(t) * N, i = min(N - 1, Math.floor(x)); return mixv(tab[i], tab[i + 1], x - i); };
  return f;
}

// ---------------------------------------------------------------------------
// Fast distance field over the kit's sculpt primitives.
// ---------------------------------------------------------------------------
export function field(S, filter) {
  const P = S.prims.filter((p) => p.op <= 2 && (!filter || filter(p)));
  const f = (q) => {
    const x = q[0], y = q[1], z = q[2]; let d = 1e3;
    for (let i = 0; i < P.length; i++) {
      const p = P[i], a = p.a, r = p.r; let wx = x - a[0], wy = y - a[1], wz = z - a[2], e;
      if (p.type === 1) {
        const bx = p.b[0] - a[0], by = p.b[1] - a[1], bz = p.b[2] - a[2];
        if (p.flat !== 1) { const u = p.up, k = (wx * u[0] + wy * u[1] + wz * u[2]) * (1 / p.flat - 1); wx += u[0] * k; wy += u[1] * k; wz += u[2] * k; }
        const t = sat((wx * bx + wy * by + wz * bz) / max(bx * bx + by * by + bz * bz, 1e-9));
        e = (hypot(wx - bx * t, wy - by * t, wz - bz * t) - (r[0] + (r[1] - r[0]) * t)) * min(1, p.flat);
      } else {
        const lx = wx * p.ax[0] + wy * p.ax[1] + wz * p.ax[2], ly = wx * p.ay[0] + wy * p.ay[1] + wz * p.ay[2], lz = wx * p.az[0] + wy * p.az[1] + wz * p.az[2];
        if (p.type === 3) e = ly;
        else if (p.type === 2) { const ex = abs(lx) - r[0] + p.round, ey = abs(ly) - r[1] + p.round, ez = abs(lz) - r[2] + p.round; e = hypot(max(ex, 0), max(ey, 0), max(ez, 0)) + min(max(ex, ey, ez), 0) - p.round; }
        else if (p.type === 4) e = hypot(hypot(lx, lz) - r[0], ly) - r[1];
        else { const k0 = hypot(lx / r[0], ly / r[1], lz / r[2]), k1 = hypot(lx / (r[0] * r[0]), ly / (r[1] * r[1]), lz / (r[2] * r[2])); e = k1 < 1e-6 ? -min(r[0], r[1], r[2]) : (k0 * (k0 - 1)) / k1; }
      }
      const k = p.k, A = p.op === 0 ? d : -d, B = p.op === 2 ? -e : e;
      let m = min(A, B); if (k > 1e-6) { const h = max(k - abs(A - B), 0) / k; m -= h * h * k * 0.25; }
      d = p.op === 0 ? m : -m;
    }
    return d;
  };
  f.n = (p, e = 0.004) => norm([f([p[0] + e, p[1], p[2]]) - f([p[0] - e, p[1], p[2]]), f([p[0], p[1] + e, p[2]]) - f([p[0], p[1] - e, p[2]]), f([p[0], p[1], p[2] + e]) - f([p[0], p[1], p[2] - e])]);
  f.out = (o, d, off = 0) => { d = norm(d); let t = 0; for (let i = 0; i < 200; i++) { const s = f(mad(o, d, t)); if (s > -1e-4) break; t += max(-s * 0.8, 0.001); } return mad(o, d, t + off); };
  f.proj = (p, off = 0, it = 4) => { for (let i = 0; i < it; i++) p = mad(p, f.n(p), off - f(p)); return p; };
  return f;
}

// ---------------------------------------------------------------------------
// Mesh builder. Each vertex carries part id, ao, (s, c) coordinates, face side, seed, extra.
// ---------------------------------------------------------------------------
export const PART = { BODY: 0, BEAK: 1, MOUTH: 2, FOOT: 3, CLAW: 4, TUFT: 5, CREST: 6, CREST2: 7, TAIL: 8, FLIGHT: 9, COVERT: 10, ARM: 11, MEMBRANE: 12, EAR: 13, RIB: 14, TONGUE: 15 };

class Geo {
  constructor(S, seed = 7) {
    this.S = S; this.f = field(S); this.rnd = rng(seed);
    this.pos = []; this.nor = []; this.mp = []; this.mn = []; this.d = []; this.e = []; this.si = []; this.sw = []; this.idx = [];
    this.rig = { wings: [], carrier: null };
    this.sx = 1;
  }
  get n() { return this.pos.length / 3; }
  bi(b) { return typeof b === 'number' ? b : this.S.idx(this.sx < 0 ? b.replace(/L$/, 'R') : b); }
  bone(name) { return this.S.bones[this.bi(name)].pos; }
  /** Run fn for both sides; author +X. Bones ending in L map to R. */
  both(fn) { this.sx = 1; fn(1); this.sx = -1; fn(-1); this.sx = 1; }
  v(p, n, o = {}) {
    const sx = this.sx;
    this.pos.push(p[0] * sx, p[1], p[2]); this.nor.push(n[0] * sx, n[1], n[2]);
    const mp = o.mp || [0, 0, 0], mn = o.mn || [0, 0, 0];
    this.mp.push(mp[0] * sx, mp[1], mp[2]); this.mn.push(mn[0] * sx, mn[1], mn[2]);
    this.d.push(o.part || 0, o.ao ?? 1, sat(o.s || 0), cl(o.c || 0, -1, 1));
    this.e.push(cl(o.face ?? 1, -1, 1), o.seed || 0, sat(o.ex || 0), sat(o.ex2 || 0));
    let w = o.w; if (!Array.isArray(w)) w = [[w, 1]];
    w = w.filter((x) => x[1] > 1e-3).sort((a, b) => b[1] - a[1]).slice(0, 4);
    const tot = w.reduce((s, x) => s + x[1], 0) || 1;
    for (let i = 0; i < 4; i++) { this.si.push(w[i] ? this.bi(w[i][0]) : 0); this.sw.push(w[i] ? w[i][1] / tot : 0); }
    return this.n - 1;
  }
  P(i) { return [this.pos[i * 3], this.pos[i * 3 + 1], this.pos[i * 3 + 2]]; }
  N(i) { return [this.nor[i * 3], this.nor[i * 3 + 1], this.nor[i * 3 + 2]]; }
  tri(a, b, c) {
    const A = this.P(a), n = cross(sub(this.P(b), A), sub(this.P(c), A));
    if (len(n) < 1e-13) return;
    if (dot(n, add(add(this.N(a), this.N(b)), this.N(c))) < 0) this.idx.push(a, c, b); else this.idx.push(a, b, c);
  }
  grid(base, rows, cols) {
    for (let i = 0; i < rows - 1; i++) for (let j = 0; j < cols - 1; j++) { const a = base + i * cols + j, b = a + 1, c = a + cols, d = c + 1; this.tri(a, b, d); this.tri(a, d, c); }
  }
  /**
   * Generic parametric surface. fn(i, j) -> { p, n?, ...attrs }. rows x cols samples.
   * Missing normals are derived from neighbours; o.wrap closes the columns.
   */
  surf(rows, cols, fn, o = {}) {
    const V = [];
    for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) V.push(fn(i / (rows - 1), j / (cols - 1), i, j));
    if (!V[0].n) gridNormals(V, rows, cols, o);
    const base = this.n;
    for (const v of V) this.v(v.p, v.n, v);
    this.grid(base, rows, cols);
    return base;
  }
  /** Swept tube. rad(t) -> r | [rx, ry]. mod(t, a, v) may edit the vertex. */
  tube(path, rad, o = {}) {
    const ns = o.ns || 8, nr = o.nr || 8, e = 0.01; let up = o.up || [0, 1, 0];
    const R = (t) => { const r = rad(t); return typeof r === 'number' ? [r, r] : r; };
    const frames = [];
    for (let i = 0; i <= ns; i++) {
      const t = o.map ? o.map(i / ns) : i / ns, t0 = max(0, t - e), t1 = min(1, t + e);
      const c = path(t), T = norm(sub(path(t1), path(t0)));
      let N = mad(up, T, -dot(up, T)); if (len(N) < 1e-4) N = cross(T, [1, 0, 0]); N = norm(N); up = N;
      const B = cross(T, N), r = R(t), r0 = R(t0), r1 = R(t1), seg = max(len(sub(path(t1), path(t0))), 1e-6);
      frames.push({ t, c, T, N, B, r, slope: cl(((r1[0] + r1[1]) - (r0[0] + r0[1])) * 0.5 / seg, -3, 3) });
    }
    const base = this.n;
    for (const F of frames) for (let j = 0; j <= nr; j++) {
      const a = (2 * PI * j) / nr, ca = cos(a), sa = sin(a);
      const p = mad(mad(F.c, F.B, ca * F.r[0]), F.N, sa * F.r[1]);
      const n = norm(mad(norm(mad(mul(F.B, ca / max(F.r[0], 1e-4)), F.N, sa / max(F.r[1], 1e-4))), F.T, -F.slope));
      const v = { part: o.part ?? PART.FOOT, s: F.t, c: sa, face: ca, seed: o.seed || 0, ex: o.ex || 0, ao: o.ao ?? 1, w: o.w, p, n };
      if (o.mod) o.mod(v, F.t, a, F);
      this.v(v.p, v.n, v);
    }
    this.grid(base, ns + 1, nr + 1);
  }
  /** Closed ellipsoid. */
  blob(c, r, o = {}) {
    const ax = o.ax || [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
    this.surf((o.ns || 8) + 1, (o.nr || 10) + 1, (u, v) => {
      const th = u * PI, ph = v * 2 * PI, d = [sin(th) * cos(ph), sin(th) * sin(ph), cos(th)];
      const W = (l) => mad(mad(mul(ax[0], l[0]), ax[1], l[1]), ax[2], l[2]);
      const out = { part: o.part ?? PART.FOOT, s: u, c: d[1], face: d[0], w: o.w, ao: o.ao ?? 1, ex: o.ex || 0, seed: o.seed || 0, p: add(c, W([d[0] * r[0], d[1] * r[1], d[2] * r[2]])), n: norm(W([d[0] / r[0], d[1] / r[1], d[2] / r[2]])) };
      if (o.mod) o.mod(out, d);
      return out;
    });
  }
  /**
   * A feather. pl(s, c) -> { p, n }. o: { width(s), ns, nc, thick, asym, ridge, ao0, aoEnd, part, w, alt, two, mod }
   */
  feather(pl, o = {}) {
    const ns = o.ns || 7, nc = o.nc || 4, thick = o.thick ?? 0.005, ridge = o.ridge ?? 0.25, two = o.two !== false, asym = o.asym || 0;
    const seed = o.seed ?? this.rnd();
    const ev = (P, s, c, face) => {
      const w = max(o.width(s), 0.0004), cc = c * w * (c > 0 ? 1 + asym : 1 - asym);
      const a = P(s, cc), across = norm(sub(P(s, cc + 0.004).p, P(s, cc - 0.004).p));
      const prof = sqrt(max(0, 1 - c * c)) * (1 - 0.7 * s * s) * (s > 0.999 ? 0 : 1);
      return { p: mad(a.p, a.n, (two ? thick * prof : 0) * face), n: norm(mad(mul(a.n, face), across, c * ridge)) };
    };
    for (const face of two ? [1, -1] : [1]) {
      const base = this.n;
      for (let i = 0; i <= ns; i++) for (let j = 0; j <= nc; j++) {
        const s = o.map ? o.map(i / ns) : 1 - pow(1 - i / ns, 1.25), c = -1 + (2 * j) / nc;
        const A = ev(pl, s, c, face);
        const v = { p: A.p, n: A.n, part: o.part ?? PART.FLIGHT, ao: mix(o.ao0 ?? 0.6, 1, ss(0, o.aoEnd ?? 0.5, s)), s, c, face, seed, ex: o.ex || 0, ex2: o.ex2 || 0, w: o.w };
        if (o.alt) { const B = ev(o.alt, s, c, face); v.mp = sub(B.p, A.p); v.mn = sub(B.n, A.n); }
        if (o.mod) o.mod(v, s, c);
        this.v(v.p, v.n, v);
      }
      this.grid(base, ns + 1, nc + 1);
    }
  }
  /** Solid tapered lock with a lens section, swept along path(t). */
  lock(path, o = {}) {
    const ns = o.ns || 12, nr = o.nr || 10, W = o.w0 || 0.05, flat = o.flat ?? 0.5, peak = o.peak ?? 0.45, root = o.root ?? 0.5, seed = o.seed ?? this.rnd();
    const wid = o.width || ((t) => { const g = mix(root, 1, sin((sat(t / peak) * PI) / 2)), u = sat((t - peak) / (1 - peak)); return W * g * pow(max(0, 1 - u * u * 0.6 - u * 0.4), o.sharp ?? 0.9) + 0.0005; });
    const up0 = o.up || [0, 1, 0], up1 = o.up1 || up0, base = this.n;
    for (let i = 0; i <= ns; i++) {
      const t = o.map ? o.map(i / ns) : i / ns, p = path(t), T = norm(sub(path(min(1, t + 0.01)), path(max(0, t - 0.01))));
      let X = norm(cross(mixv(up0, up1, t), T)), N = cross(T, X);
      if (o.twist) { const a = o.twist * t, X2 = mad(mul(X, cos(a)), N, sin(a)); N = mad(mul(N, cos(a)), X, -sin(a)); X = X2; }
      const w = wid(t), t0 = max(0, t - 0.02), t1 = min(1, t + 0.02), seg = max(len(sub(path(t1), path(t0))), 1e-6), sl = (wid(t1) - wid(t0)) / seg;
      const fl = typeof flat === 'function' ? flat(t) : flat;
      for (let j = 0; j <= nr; j++) {
        const an = (2 * PI * j) / nr, ca = cos(an), sa = sin(an), th = sa > 0 ? fl : fl * (o.under ?? 0.7);
        const v = { p: mad(mad(mad(p, X, ca * w), N, sa * w * th), N, -(o.cup || 0) * ca * ca * w), n: norm(mad(norm(mad(mul(X, ca * th), N, sa)), T, -cl(sl * (abs(ca) + abs(sa) * th), -1.5, 1.5))),
          part: o.part ?? PART.CREST, ao: mix(o.ao0 ?? 0.8, 1, ss(0, 0.4, t)) * mix(0.8, 1, ss(-0.6, 0.2, sa)), s: t, c: ca, face: sa, seed, ex: o.ex || 0, ex2: o.ex2 || 0, w: o.w };
        if (o.mod) o.mod(v, t, ca);
        this.v(v.p, v.n, v);
      }
    }
    this.grid(base, ns + 1, nr + 1);
  }
}

function gridNormals(V, rows, cols, o) {
  const at = (i, j) => V[cl(i, 0, rows - 1) * cols + (o.wrap ? (j + cols - 1) % (cols - 1) : cl(j, 0, cols - 1))].p;
  for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) {
    const v = V[i * cols + j];
    let n = cross(sub(at(i, j + 1), at(i, j - 1)), sub(at(i + 1, j), at(i - 1, j)));
    if (len(n) < 1e-12) { const ii = i === 0 ? 1 : i - 1; n = sub(v.p, at(ii, (j + (cols >> 1)) % cols)); n = add(n, sub(v.p, at(ii, j))); }
    n = norm(n);
    if (v.ctr && dot(n, sub(v.p, v.ctr)) < 0) n = mul(n, -1);
    if (o.flip) n = mul(n, -1);
    v.n = n;
  }
}

// ---------------------------------------------------------------------------
// Feather shapes and placers
// ---------------------------------------------------------------------------
export function plume(W, root = 0.6, tipStart = 0.6, point = 0.6) {
  return (s) => {
    const a = mix(root, 1, sin((sat(s / 0.4) * PI) / 2)), t = sat((s - tipStart) / (1 - tipStart));
    return W * a * mix(sqrt(max(0, 1 - t * t)), max(0, 1 - t * t) * (1 - 0.25 * t), point);
  };
}
export function lance(W, root = 0.7, tipStart = 0.4, sharp = 1) {
  return (s) => { const a = mix(root, 1, ss(0, 0.35, s)), t = sat((s - tipStart) / (1 - tipStart)); return W * a * pow(max(0, 1 - pow(t, 2.2 - sharp * 0.8)), 0.55 + sharp * 0.45); };
}
export function frame(o, dir, up) { const z = norm(dir), x = norm(cross(up, z)); return { o, x, y: cross(z, x), z }; }
const dirW = (f, l) => [f.x[0] * l[0] + f.y[0] * l[1] + f.z[0] * l[2], f.x[1] * l[0] + f.y[1] * l[1] + f.z[1] * l[2], f.x[2] * l[0] + f.y[2] * l[1] + f.z[2] * l[2]];
const toW = (f, l) => add(f.o, dirW(f, l));
const dirL = (f, d) => [dot(d, f.x), dot(d, f.y), dot(d, f.z)];
const toL = (f, w) => dirL(f, sub(w, f.o));

export function planar(f, L, bend = 0, sweep = 0, cup = 0, twist = 0) {
  const K = 4 / max(L, 0.05);
  return (s, c) => {
    const y = bend * L * s * s, x = sweep * L * s * s, tw = twist * s;
    const ac = [cos(tw), sin(tw), 0], up = [-sin(tw), cos(tw), 0];
    const l = mad(mad([x, y, s * L], ac, c), up, -cup * c * c * K);
    return { p: toW(f, l), n: dirW(f, norm(mad(add(up, [0, 0, -2 * bend * s]), ac, cup * c * K))) };
  };
}

/** Hanging tuft that follows the body and falls a little away from it. */
export function hanging(f, { az, y0, y1, lift = 0.02, drift = 0, z = 0.02, sink = 0.014, hang = 0.55, tilt = 0.25 }) {
  const cache = new Map();
  const row = (s) => {
    let r = cache.get(s); if (r) return r;
    const y = mix(y0, y1, s), a = az + drift * s, d = [sin(a), 0, cos(a)], side = [cos(a), 0, -sin(a)];
    const rad = (yy) => { const o = [0, yy, z]; return len(sub(f.out(o, d), o)); };
    const rr0 = rad(y), rmax = max(rr0, rad(mix(y0, y1, 0.45)) - 0.03 * s), rr = mix(rr0, rmax, hang * ss(0.3, 1, s));
    const base = mad([0, y, z], d, rr0);
    r = { base, side, n: f.n(base, 0.008), off: mix(-sink, lift, ss(0, 0.75, s)) + (rr - rr0) };
    cache.set(s, r); return r;
  };
  return (s, c) => {
    const r = row(s), p = f.proj(mad(r.base, r.side, c), 0, 2), n2 = f.n(p, 0.008);
    return { p: mad(p, n2, r.off), n: norm(add(mixv(n2, r.n, 0.3), [0, tilt * s, 0])) };
  };
}

// ---------------------------------------------------------------------------
// Folding wings. Every feather has its own bone and morphs from a folded shape that hugs
// the flank to a spread flight shape.
// ---------------------------------------------------------------------------
const frameOf = (P) => { const a = P(0, 0), b = P(1, 0), m = P(0.5, 0); return frame(a.p, sub(b.p, a.p), m.n); };
const rebased = (P, from, to) => (s, c) => { const r = P(s, c); return { p: toW(to, toL(from, r.p)), n: dirW(to, dirL(from, r.n)) }; };

function wingCount(W) { return (W.prim?.n ?? 6) + (W.sec?.n ?? 5) + (W.cov?.n ?? 7) + (W.med?.n ?? 5) + 1; }
/** Declare the wing bones on the kit sculpt. */
export function wingBones(S, W, parent = 'chest') {
  const n = wingCount(W);
  S.both(() => { for (let i = 0; i < n; i++) S.bone(`w${i}L`, parent, W.shoulder); });
}

export function buildWings(G, W) {
  const K = W.k || 1; // overall scale of the layout relative to a Pidgey-sized wing
  const span = W.span || 1, chord = W.chord || 1, fk = W.fk || 1, fw = W.fw || 1;
  const torso = W.torso || G.f;
  // flank height field
  const N = 64, h = 0.016 * K, z0 = W.fold.at[0] - 0.75 * K * fk, y0 = W.fold.at[1] - 0.5 * K;
  let g = new Float32Array(N * N);
  const keel = W.keel;
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const z = z0 + i * h, y = y0 + j * h; let x = 0;
    if (torso([0, y, z]) < 0) x = torso.out([0, y, z], [1, 0, 0])[0];
    const kz = (z - keel.z) / keel.rz, ky = (y - (keel.y + (z - keel.z) * keel.slope)) / keel.ry;
    g[j * N + i] = max(x, keel.x * sqrt(max(0, 1 - kz * kz - ky * ky)));
  }
  for (let it = 0; it < 6; it++) {
    const o = g.slice();
    for (let j = 1; j < N - 1; j++) for (let i = 1; i < N - 1; i++) { let s = 0; for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) s += g[(j + b) * N + i + a]; o[j * N + i] = s / 9; }
    g = o;
  }
  const fx = (z, y) => {
    const fz = cl((z - z0) / h, 0, N - 1.001), fy = cl((y - y0) / h, 0, N - 1.001), i = Math.floor(fz), j = Math.floor(fy), u = fz - i, v = fy - j;
    return mix(mix(g[j * N + i], g[j * N + i + 1], u), mix(g[(j + 1) * N + i], g[(j + 1) * N + i + 1], u), v);
  };
  const fn = (z, y) => { const e = 0.03 * K; return norm([1, -cl((fx(z, y + e) - fx(z, y - e)) / (2 * e), -1.8, 1.8), -cl((fx(z + e, y) - fx(z - e, y)) / (2 * e), -1.8, 1.8)]); };
  const [FOZ, FOY] = W.fold.at, ang = W.fold.ang ?? 0.59, FAZ = -cos(ang), FAY = -sin(ang), bz = FAY, by = -FAZ;
  const A3 = [0, FAY, FAZ], B3 = [0, by, bz], R = W.fold.r || 0.24 * K, domeH = (W.fold.dome ?? 0.03) * K;
  const dome = (a, b) => { const u = (a - 0.13) / 0.24, v = b / 0.17; return domeH * max(0, 1 - u * u - v * v); };
  // a, b, off in layout units
  const foldChart = (a, b, off) => {
    const bb = R * sin(cl((b * K * fw) / R, -1.4, 1.4)), aa = a * K * fk;
    const z = FOZ + FAZ * aa + bz * bb, y = FOY + FAY * aa + by * bb, n = fn(z, y), e = 0.01;
    const ga = (dome(a + e, b) - dome(a - e, b)) / (2 * e * K), gb = (dome(a, b + e) - dome(a, b - e)) / (2 * e * K);
    return { p: mad([fx(z, y), y, z], n, off * K + dome(a, b)), n: norm(mad(mad(n, A3, -ga * 1.5), B3, -gb * 1.5)) };
  };
  const folded = (a0, b0, an, L, o0, o1, tilt = 0, cup = 0, ws = 1) => (s, c) => {
    c *= ws; const ca = cos(an), sa = sin(an);
    return foldChart(a0 + ca * s * L - sa * c, b0 + sa * s * L + ca * c, mix(o0, o1, s) + tilt * c - cup * c * c * 10);
  };
  const SH = W.shoulder, cam = W.camber ?? 0.028, arc = W.arch ?? 0.035;
  const spreadChart = (u, w, hh) => {
    const ph = cl(w / 0.32, -0.3, 1.3) * PI, pa = sat(u / 0.65) * PI * 0.8;
    return { p: add(SH, [u * K * span, (hh + cam * sin(ph) + arc * sin(pa)) * K, -w * K * chord]), n: norm([(-arc * PI * 0.8) / (0.65 * span) * cos(pa), 1, ((cam * PI) / (0.32 * chord)) * cos(ph)]) };
  };
  const spread = (u0, w0, an, L, h0, h1, tilt = 0, cup = 0, ws = 1) => (s, c) => {
    c *= ws; const du = sin(an), dw = cos(an);
    return spreadChart(u0 + du * s * L - dw * c, w0 + dw * s * L + du * c, mix(h0, h1, s) + tilt * c - cup * c * c * 10);
  };
  const leadK = W.lead ?? 0.07, lead = (u) => -leadK * sin(sat((u + 0.02) / 0.55) * PI * 0.85);
  {
    const a = foldChart(0.04, 0, 0.02), b = foldChart(0.3, 0, 0.02), c = spreadChart(0.04, 0.06, 0), d = spreadChart(0.3, 0.06, 0);
    G.rig.carrier = { F: frame(a.p, sub(b.p, a.p), a.n), S: frame(c.p, sub(d.p, c.p), [0, 1, 0]) };
  }
  let id = 0;
  const addF = (o, fo, sp, lag) => {
    const A = frameOf(fo), B = frameOf(sp), name = `w${id++}L`;
    G.rig.wings.push({ name, F: A, S: B, lag });
    const opt = { thick: 0.0025 * K, ridge: 0.12, nc: 4, seed: G.rnd(), ...o, w: name, alt: rebased(sp, B, A) };
    G.both(() => G.feather(fo, opt));
  };
  const P = { n: 6, w: 0.047, len: 1, a0: 1.32, a1: 0.5, point: 0.6, tip: 0.62, flen: 1, ...W.prim };
  for (let i = 0; i < P.n; i++) {
    const k = i / (P.n - 1), u0 = mix(0.32, 0.19, k), w0 = lead(u0) + 0.04;
    const L = (P.lenAt ? P.lenAt(k) : mix(0.27, 0.29, k) + 0.035 * sin(k * PI)) * P.len, hh = -0.01 + i * 0.0035, o = 0.004 + i * 0.0035;
    addF({ part: PART.FLIGHT, ns: 9, asym: 0.15, ex: k * 0.8, width: (P.shape || plume)(P.w, 0.6, P.tip, P.point), ao0: 0.8 },
      folded(0.14, mix(-0.07, 0.0, k), mix(0.2, 0.02, k), mix(0.36, 0.325, k) * P.flen, o - 0.012, o + 0.008, -0.03, 0.1, 0.95),
      spread(u0, w0, mix(P.a0, P.a1, k), L, hh, hh - 0.008, -0.03, 0.1), 1 - k * 0.4);
  }
  const Q = { n: 5, w: 0.056, len: 1, point: 0.5, tip: 0.64, flen: 1, ...W.sec };
  for (let i = 0; i < Q.n; i++) {
    const k = i / (Q.n - 1), u0 = mix(0.16, -0.01, k), w0 = lead(max(u0, 0)) + 0.04, hh = 0.011 + i * 0.003, o = 0.025 + i * 0.0028;
    addF({ part: PART.FLIGHT, ns: 8, asym: 0.1, ex: 1, width: (Q.shape || plume)(Q.w, 0.7, Q.tip, Q.point), ao0: 0.8, aoEnd: 0.55 },
      folded(0.15 - 0.03 * k, mix(0.015, 0.085, k), mix(0.0, -0.3, k), mix(0.315, 0.23, k) * Q.flen, o - 0.014, o + 0.004 - 0.016 * k, -0.03, 0.1, 0.85),
      spread(u0, w0, mix(0.36, -0.25, k), mix(0.29, 0.23, k * k) * Q.len, hh, hh - 0.008, -0.03, 0.1), 0.5 - k * 0.4);
  }
  const C = { n: 7, w: 0.054, len: 1, flen: 1, point: 0.75, tip: 0.55, ...W.cov };
  for (let i = 0; i < C.n; i++) {
    const k = i / (C.n - 1), u0 = mix(0.31, -0.01, k), w0 = lead(max(u0, 0)) + 0.025, hh = 0.028 + i * 0.0025;
    const o = 0.03 + 0.014 * ss(0, 0.6, k) + i * 0.0012, jag = i % 2 ? 0.022 : -0.01;
    addF({ part: PART.COVERT, ns: 8, thick: 0.003 * K, ex2: k, width: plume(C.w, 0.8, C.tip, C.point), ao0: 0.95 },
      folded(0.06, mix(-0.085, 0.1, k), mix(0.2, -0.26, k), (0.185 + 0.06 * sin(PI * (0.12 + 0.75 * k)) + jag) * C.flen, o - 0.012, o + 0.008 - 0.012 * k, -0.02, 0.05, 0.85),
      spread(u0, w0, mix(1.12, -0.12, pow(k, 0.8)), (mix(0.2, 0.18, k) + (i % 2) * 0.014) * C.len, hh, hh, -0.025, 0.1), 0.8 - k * 0.7);
  }
  const M = { n: 5, w: 0.058, len: 1, flen: 1, point: 0.55, ...W.med };
  for (let i = 0; i < M.n; i++) {
    const k = i / (M.n - 1), u0 = mix(0.27, -0.01, k), w0 = lead(max(u0, 0)) + 0.02, hh = 0.047 + i * 0.002, o = 0.05 + i * 0.0012;
    addF({ part: PART.COVERT, ns: 7, thick: 0.003 * K, ridge: 0.1, ex: 1, ex2: k, width: plume(M.w, 0.7, 0.55, M.point), ao0: 1, aoEnd: 0.4 },
      folded(0.02, mix(-0.06, 0.075, k), mix(0.18, -0.2, k), (0.175 + 0.035 * sin(PI * k)) * M.flen, o - 0.01, o + 0.004 - 0.012 * abs(k - 0.5) * 2, -0.015, 0.05, 0.85),
      spread(u0, w0, mix(1.05, 0.0, k), 0.125 * M.len, hh - 0.014, hh, -0.02, 0.1), 0.6 - k * 0.5);
  }
  // shoulder lobe
  const prof = (s) => pow(max(0, sin(PI * pow(sat(s), 0.7))), 0.55), taper = (s) => 1 - 0.8 * ss(0.35, 0.9, s);
  const sp = (s, c) => { const u = mix(-0.12, 0.38, s), hw = 0.075 * prof(s) * mix(1.25, 0.6, s) + 0.002; return spreadChart(u, lead(max(u, 0)) + 0.055 - c * hw, 0.014); };
  const fo = (s, c) => { const a = mix(-0.06, 0.24, s), hw = 0.118 * prof(s) + 0.002; return foldChart(a, c * hw, 0.012 - 0.03 * c ** 4); };
  const tF = (s, hh) => ((hh > 0 ? 0.04 * taper(s) : 0.07) * prof(s) + 0.001) * K, tS = (s, hh) => (0.036 * prof(s) * mix(1.2, 0.6, s) + 0.001) * K;
  const A = frameOf(fo), B = frameOf(sp), name = `w${id++}L`, NS = 12, NC = 14;
  G.rig.wings.push({ name, F: A, S: B, lag: 0.3 });
  const lobe = (L, T) => {
    const V = [];
    for (let i = 0; i <= NS; i++) { const s = 0.5 - 0.5 * cos((PI * i) / NS); for (let j = 0; j <= NC; j++) { const th = (2 * PI * j) / NC, m = L(s, cos(th)); V.push({ p: mad(m.p, m.n, sin(th) * T(s, sin(th))), ctr: L(cl(s, 0.08, 0.92), 0).p, cn: m.n, s, th }); } }
    gridNormals(V, NS + 1, NC + 1, { wrap: true });
    for (const v of V) { const hh = sin(v.th); if (v.s > 0 && v.s < 1) v.n = norm(mixv(v.n, mul(v.cn, hh > 0 ? 1 : -1), 0.75 * ss(0, 0.7, abs(hh)))); }
    return V;
  };
  const L0 = lobe(fo, tF), L1 = lobe(sp, tS);
  G.both(() => {
    const base = G.n;
    L0.forEach((v, i) => {
      const w = L1[i], p2 = toW(A, toL(B, w.p)), n2 = dirW(A, dirL(B, w.n));
      G.v(v.p, v.n, { mp: sub(p2, v.p), mn: sub(n2, v.n), part: PART.ARM, ao: mix(0.8, 1, ss(-0.8, 0.3, sin(v.th))), s: v.s, c: cos(v.th), face: sin(v.th), w: name });
    });
    G.grid(base, NS + 1, NC + 1);
  });
}

// ---------------------------------------------------------------------------
// Beak and feet
// ---------------------------------------------------------------------------
/**
 * Two-part beak. up/lo: [root, ctrl, tip]. w, hU, hL: half width and heights.
 * Bones: 'beak' (upper) and 'jaw' (lower).
 */
export function buildBeak(G, o) {
  const ns = o.ns || 12, nr = o.nr || 16, pw = o.pw ?? 0.68, ph = o.ph ?? 0.6;
  const wU = o.wU || ((t) => o.w * pow(max(0, 1 - t), pw) * (1 + 0.22 * sin(t * PI)));
  const wD = o.wD || ((t) => o.w * 0.88 * pow(max(0, 1 - t), pw + 0.02) * (1 + 0.22 * sin(t * PI)));
  const hU = o.hUf || ((t) => o.hU * pow(max(0, 1 - t), ph)), hD = o.hDf || ((t) => o.hL * pow(max(0, 1 - t), ph + 0.05));
  for (const up of [true, false]) {
    const C = up ? o.up : o.lo, path = (t) => bez(C[0], C[1], C[2], t);
    const at = (t, a) => {
      const c = path(t), T = norm(sub(path(min(1, t + 0.02)), path(max(0, t - 0.02)))), N = norm(cross(T, [1, 0, 0]));
      const ca = cos(a), sa = sin(a), r = max(0, 1 - t);
      if (up) { const w = wU(t) + 0.001, hh = hU(t) + 0.001; return mad(add(c, [ca * w * (sa > 0 ? 1 - (o.pinch ?? 0.2) * sa : 1), 0, 0]), N, sa > 0 ? hh * pow(sa, 0.9) : sa * 0.006 * r); }
      const w = wD(t) + 0.001, hh = hD(t) + 0.001; return mad(add(c, [ca * w, 0, 0]), N, sa < 0 ? hh * sa : sa * 0.005 * r);
    };
    G.surf(ns + 1, nr + 1, (u, v) => {
      const t = 1 - pow(1 - u, 1.35), a = 2 * PI * v, t0 = cl(t, 0.02, 0.96), sa = sin(a);
      let n = norm(cross(sub(at(t0, a + 0.05), at(t0, a - 0.05)), sub(at(t0 + 0.02, a), at(t0 - 0.02, a))));
      if (dot(n, sub(sub(at(t0, a), path(t0)), [0, up ? 0.004 : -0.004, 0])) < 0) n = mul(n, -1);
      return { p: at(t, a), n, part: PART.BEAK, w: up ? 'beak' : 'jaw', ao: mix(0.85, 1, ss(0.2, 0.5, t)), s: t, c: up ? sa : -sa, face: cos(a), ex: up ? 0 : 1 };
    });
  }
  const g0 = o.gape ?? 0.56, g1 = o.gape1 ?? 0.36;
  G.surf(5, 15, (t, v) => {
    const q = mix(-1, 1, v), aq = abs(q), al = mix(g0, g1, aq * aq), x = Math.sign(q) * sin((aq * PI) / 2) * 0.8;
    const a = add(bez(...o.up, al), [x * wU(al), 0.003, 0]), b = add(bez(...o.lo, al), [x * wD(al), -0.003, 0]);
    return { p: sub(mixv(a, b, t), [0, 0, 0.012 * sin(t * PI)]), n: norm([x, 0, 1]), part: PART.MOUTH, s: t, c: 1 - aq, w: [['beak', 1 - t + 1e-3], ['jaw', t + 1e-3]] };
  });
}

/** Legs and talons for both sides. Bones: shankL, footL, toeL. */
export function buildFeet(G, o) {
  const k = o.k || 1, r0 = o.r || 0.028, toes = o.toes || [[-0.34, 0.12], [0.42, 0.12]], back = o.back ?? 0.07;
  G.both(() => {
    const hip = [abs(G.bone('shankL')[0]), G.bone('shankL')[1], G.bone('shankL')[2]], ank = [abs(G.bone('footL')[0]), G.bone('footL')[1], G.bone('footL')[2]];
    const top = add(hip, [0, 0.04 * k, 0]);
    G.tube((t) => mixv(top, add(ank, [0, -0.005, 0]), t), (t) => mix(r0 * 1.1, r0 * 0.88, t) + r0 * 0.22 * ss(0.75, 1, t) + (o.knob || 0) * r0 * Math.exp(-(((t - 0.45) / 0.1) ** 2)),
      { ns: 8, nr: 10, up: [0, 0, 1], ex: 1, mod: (v, t) => { const w = ss(0.8, 1, t); v.w = [['shankL', 1 - w + 1e-3], ['footL', w]]; v.ao = mix(0.5, 1, ss(0.25, 0.7, t)); } });
    const tr = o.tr || r0 * 0.9;
    G.blob(add(ank, [0, -0.006 * k, 0.002]), [tr * 1.45, tr * 1.05, tr * 1.55], { w: 'footL', ns: 6, nr: 10 });
    const list = toes.map(([a, L]) => [a, L, true]).concat(back ? [[PI - 0.2, back, false]] : []);
    for (const [a, L, front] of list) {
      const d = [sin(a), 0, cos(a)], s0 = add(ank, [0, -0.006 * k, 0]), e = add(ank, mul(d, L)); e[1] = tr * 0.82;
      const m = add(mixv(s0, e, 0.5), [0, 0.01 * k, 0]);
      G.tube((t) => bez(s0, m, e, t), (t) => {
        let r = mix(tr * 1.05, tr * 0.84, t) * (1 + 0.08 * sin(t * 18)); if (t > 0.86) r *= sqrt(max(0.05, 1 - ((t - 0.86) / 0.14) ** 2)); return [r * 1.08, r * 0.95];
      }, { ns: 10, nr: 8, mod: (v, t) => { const w = front ? ss(0.1, 0.45, t) : 0; v.w = [['footL', 1 - w + 1e-3], ['toeL', w]]; } });
      const cl_ = (o.claw || 0.055) * (front ? 1 : 0.75), c0 = add(mad(e, d, -tr * 0.55), [0, 0.003, 0]), c1 = add(mad(e, d, cl_ * 0.7), [0, cl_ * 0.35, 0]), c2 = mad(e, d, cl_); c2[1] = 0.002;
      G.tube((t) => bez(c0, c1, c2, t), (t) => { const r = tr * 0.7 * pow(1 - t, 0.75) + 0.0008; return [r, r * 1.2]; }, { part: PART.CLAW, ns: 6, nr: 8, w: front ? 'toeL' : 'footL' });
    }
  });
}

/** Weights along a chain of bones: names[0] at t=0 ... */
export function chainW(names, t, a = 0, b = 1) {
  const n = names.length - 1; if (n < 1) return names[0];
  const x = cl(((t - a) / (b - a)) * n, 0, n - 1e-4), i = Math.floor(x), f = ss(0, 1, x - i);
  return [[names[i], 1 - f + 1e-3], [names[i + 1], f]];
}

// ---------------------------------------------------------------------------
// Shading
// ---------------------------------------------------------------------------
export const glf = (x) => (+x).toFixed(4);
export const gl3 = (a) => `vec3(${glf(a[0])},${glf(a[1])},${glf(a[2])})`;
const gl2 = (a, b) => `vec2(${glf(a)},${glf(b)})`;

/** GLSL signed distance to a smoothed closed outline. [x, y, 1] marks a sharp corner. */
export function polyFn(name, pts, sub_ = 4) {
  const n = pts.length, o = [];
  for (let i = 0; i < n; i++) {
    const a = pts[(i + n - 1) % n], b = pts[i], c = pts[(i + 1) % n], d = pts[(i + 2) % n];
    const tb = b[2] ? [0, 0] : [(c[0] - a[0]) * 0.5, (c[1] - a[1]) * 0.5], tc = c[2] ? [0, 0] : [(d[0] - b[0]) * 0.5, (d[1] - b[1]) * 0.5];
    const k = b[2] && c[2] ? 1 : sub_;
    for (let j = 0; j < k; j++) {
      const t = j / k, t2 = t * t, t3 = t2 * t, h = [2 * t3 - 3 * t2 + 1, t3 - 2 * t2 + t, -2 * t3 + 3 * t2, t3 - t2];
      o.push([0, 1].map((q) => h[0] * b[q] + h[1] * tb[q] + h[2] * c[q] + h[3] * tc[q]));
    }
  }
  return `float ${name}(vec2 p){ const vec2 v[${o.length}] = vec2[${o.length}](${o.map((p) => gl2(p[0], p[1])).join(',')});
  float d = dot(p-v[0],p-v[0]); float s = 1.;
  for (int i=0, j=${o.length - 1}; i<${o.length}; j=i, i++) { vec2 e=v[j]-v[i]; vec2 w=p-v[i]; vec2 b=w-e*clamp(dot(w,e)/max(dot(e,e),1e-10),0.,1.); d=min(d,dot(b,b));
    bvec3 c=bvec3(p.y>=v[i].y,p.y<v[j].y,e.x*w.y>e.y*w.x); if(all(c)||all(not(c))) s=-s; }
  return s*sqrt(d); }\n`;
}

/**
 * Expressive eye drawn in a 2D chart `fc` (x runs back from the beak).
 * Needs sdWhite(fc). o: { at, size, pupil:[x,y], pr:[rx,ry], line, markOn, lidTilt }
 */
export function eyeGLSL(o) {
  const S = o.size || 0.03, f = glf;
  return `{
  vec2 e = fc - ${gl2(o.at[0], o.at[1])}; const float ES = ${f(S)};
  float dw = sdWhite(fc) - uEye2.w*ES*.12;
  float lid = mix(ES*2.2, -ES*1.3, uEye.x) + e.x*(${f(o.lidTilt ?? 0.15)} + uEye.y*.5) - uEye.y*ES*${f(o.lidDrop ?? 0.75)};
  float low = -ES*1.6 + uEye.y*ES*.75 - e.x*.1;
  float alt = step(.5, max(uEye2.x, uEye2.y));
  float ap = max(max(dw, e.y - lid), low - e.y);
  float open = (1.-alt) * (1.-step(.97,uEye.x));
  float wh = fill(ap) * open;
  ${o.line ? `col = mix(col, ${o.lineCol || 'cMask'}, fill(max(dw - ES*${f(o.line)}, max(e.y - lid - ES*${f(o.line * 1.6)}, low - e.y - ES*${f(o.line * 0.7)}))) * open);` : ''}
  vec2 pc = e - ${gl2(o.pupil[0], o.pupil[1])} - vec2(uEye.z*ES*.4, uEye.w*ES*.2);
  vec2 pr = ${gl2(o.pr[0], o.pr[1])} * uEye2.z;
  float pu = fill((length(pc/pr)-1.)*pr.x);
  vec3 ec = mix(vec3(.97,.97,1.), vec3(.72,.72,.86), smoothstep(-ES*.6, 0., e.y-lid)*.5);
  ec = mix(ec, mix(vec3(.012,.01,.016), ${o.iris || 'vec3(.1,.055,.05)'}, smoothstep(0.,-pr.y,pc.y)), pu);
  float hl = fill(length(pc - vec2(-pr.x*.3, pr.y*.3)) - pr.x*.42)*pu;
  ec = mix(ec, vec3(1.), hl);
  col = mix(col, ec, wh);
  gEmit = wh*(1.-pu+hl);
  float shut = smoothstep(.75, 1., uEye.x) * (1.-alt);
  vec2 m = (e - vec2(ES*.35, 0.))/ES;
  float ln = max(abs(m.y - m.x*.2 - .15*m.x*m.x) - .11, abs(m.x) - 1.05)*ES;
  vec2 hq = m - vec2(0., -.3);
  float arc = max(abs(length(hq*vec2(.85,1.)) - .8) - .18, -hq.y - .06)*ES;
  vec2 pq = m - vec2(-.7, .2);
  float chev = max(abs(abs(pq.y) - pq.x*.5) - .18, max(-pq.x - .13, pq.x - 1.4))*ES;
  float mark = max(max(fill(ln)*shut*${f(o.shut ?? 0.5)}, fill(arc)*step(.5,uEye2.x)), fill(chev)*step(.5,uEye2.y));
  col = mix(col, ${o.mark || 'vec3(.95)'}, mark);
  ${o.mark ? '' : 'gEmit = max(gEmit, mark);'}
}`;
}

const LIB = `
varying vec4 vD; varying vec4 vE;
uniform vec4 uEye; uniform vec4 uEye2; uniform vec3 uGlow; uniform vec4 uFlash;
float gSpec = 0.; float gEmit = 0.; float gAO = 1.; float gDark = 0.; float gLift = 0.;
float fill(float d){ float w = clamp(fwidth(d), 1e-5, .02)*.75; return 1.-smoothstep(-w, w, d); }
float scallop(vec2 g){
  vec2 r = g; float row = floor(r.y); r.x += mod(row,2.)*.5;
  vec2 f = fract(r) - vec2(.5, 0.);
  return smoothstep(.25, .62, length(vec2(f.x*1.1, (f.y-.1)*.75)));
}
float zig(float x){ return abs(fract(x)-.5)*2.; }
`;

const COMMON = `
} else if (part == 1) {
  col = mix(cBeakD, cBeak, smoothstep(0., .7, c));
  col = mix(col, cBeak*1.08, smoothstep(.5,1.,s)*.5);
  col = mix(col, vec3(.42,.07,.09), fill(c + .3));
  gSpec = .6;
} else if (part == 2) {
  col = mix(vec3(.25,.03,.05), vec3(.6,.14,.16), smoothstep(.6,1.,s));
} else if (part == 3) {
  col = mix(cFootD, cFoot, ex > .5 ? .8 : smoothstep(-.9, .5, c));
  if (ex > .5) col *= 1. - .1*smoothstep(.6,1.,sin(s*40.));
  gSpec = .3;
} else if (part == 4) {
  col = mix(vec3(.72,.72,.84), vec3(.9,.89,.92), smoothstep(0.,.6,s)); gSpec = 1.;
`;

const OUTC = `{
  vec3 V = normalize(vViewPosition);
  vec3 base = outgoingLight - totalEmissiveRadiance;
  #if NUM_SUN_LIGHTS == 0
    float lum = max(max(base.r,base.g),base.b); base *= 1./(1.+max(lum-1.,0.)*.6);
  #endif
  float fr = 1. - max(dot(normal, V), 0.);
  vec3 wn = transformDirectionByInverseViewMatrix(normal, viewMatrix);
  base += diffuseColor.rgb * vec3(.10,.11,.16) * (.5+.5*wn.y) * (1.-hdLit) * gAO;
  base += diffuseColor.rgb * vec3(.5,.46,.44) * gLift * (1.-hdLit);
  base += diffuseColor.rgb * vec3(.5,.55,.7) * smoothstep(.6,.9,fr) * .18 * (1.-gDark);
  if (gSpec > 0.) { vec3 H = normalize(V + normalize(vec3(.3,.8,.5))); base += vec3(1.,.97,.95)*smoothstep(.955,.975,dot(normal,H))*.25*gSpec; }
  base = mix(base, max(base, diffuseColor.rgb*.8), gEmit);
  base += uGlow * (.4 + fr*2.);
  outgoingLight = base + totalEmissiveRadiance + uFlash.rgb*uFlash.a;
}`;

function makeMaterial(def, shiny, flash) {
  const pal = { ...def.pal, ...(shiny ? (def.shinyPal = flatShiny(def.pal, def.shinyPal, def.id)) : null) }, keys = Object.keys(def.pal);
  const cap = (k) => 'c' + k[0].toUpperCase() + k.slice(1);
  const uniforms = { uC: { value: keys.map((k) => new THREE.Color(pal[k])) }, uEye: { value: new THREE.Vector4() }, uEye2: { value: new THREE.Vector4(0, 0, 1, 0) }, uFluff: { value: new THREE.Vector4() }, uGlow: { value: new THREE.Color(0, 0, 0) }, uFlash: flash };
  const decl = keys.map((k, i) => `vec3 ${cap(k)}=uC[${i}];`).join('');
  const fl = def.fluff || [0.5, 0.65];
  const parts = Object.entries(def.parts).map(([k, code], i) => `${i ? '} else ' : ''}if (part == ${PART[k]}) { ${code}\n`).join('');
  const common = def.parts.BEAK || !('beak' in def.pal) ? '' : COMMON;
  return toon({
    character: true, rim: 0.35, soft: 0.14, ramp: 0.0, ...(def.shade || {}), key: 'birds-' + def.id, uniforms,
    vhead: 'attribute vec4 aD; attribute vec4 aE; varying vec4 vD; varying vec4 vE; uniform vec4 uFluff;',
    vert: `vD = vec4(aD.x*255., aD.y, aD.z, aD.w*2.-1.); vE = vec4(aE.x*2.-1., aE.yzw);
if (vD.x < .5 || (vD.x > 4.5 && vD.x < 5.5)) {
  float torso = 1. - smoothstep(${glf(fl[0])}, ${glf(fl[1])}, position.y);
  float rip = sin(position.y*30. - uFluff.z*32. + position.x*18. + vE.y*6.) * uFluff.y;
  float amt = (uFluff.x + rip*.35) * torso;
  if (vD.x > 4.5) amt = vD.z*vD.z*(uFluff.x*1.2 + rip*1.5);
  transformed += objectNormal * amt;
}`,
    fhead: LIB + `uniform vec3 uC[${keys.length}];\n` + (def.head || ''),
    frag: `{ ${decl}
int part = int(vD.x+.5); float ao=vD.y, s=vD.z, c=vD.w, face=vE.x, seed=vE.y, ex=vE.z, ex2=vE.w;
vec3 p = vHdL; vec3 col = uC[0];
${parts}${common}}
gAO = ao;
col *= mix(${def.aoTint || 'vec3(.6,.52,.62)'}, vec3(1.), ao);
diffuseColor.rgb = col; }`,
    outc: OUTC,
  });
}

// ---------------------------------------------------------------------------
// Performances
// ---------------------------------------------------------------------------
export const POSE = {
  x: 0, y: 0, z: 0, pitch: 0, yaw: 0, roll: 0, squash: 0,
  cpitch: 0, cyaw: 0, croll: 0,
  hpitch: 0, hyaw: 0, hroll: 0, hz: 0, hy: 0,
  jaw: 0, crest: 0, crestS: 0, crestY: 0,
  tpitch: 0, tyaw: 0, tfan: 0,
  open: 0, lift: 0, sweep: 0, twist: 0, drag: 0, asym: 0,
  air: 0, fy: 0, fz: 0, fx: 0, fpitch: 0, curl: 0, fkick: 0, fL: 0, fR: 0,
  fluff: 0, ruffle: 0,
  blink: 0, anger: 0, happy: 0, wide: 0, pain: 0, gx: 0, gy: 0,
  glow: 0, down: 0, aux: 0, aux2: 0,
};
const KEYS = Object.keys(POSE);
export const bump = (a, b, x) => (x <= a || x >= b ? 0 : sin(((x - a) / (b - a)) * PI));
export const env = (k, i = 0.12, o = 0.2) => ss(0, i, k) * (1 - ss(1 - o, 1, k));
export function tr(k, ks) {
  if (k <= ks[0][0]) return ks[0][1];
  for (let i = 1; i < ks.length; i++) {
    const [t1, v1, e] = ks[i];
    if (k <= t1) {
      const [t0, v0] = ks[i - 1]; let u = (k - t0) / (t1 - t0);
      u = e === 'o' ? 1 - (1 - u) ** 3 : e === 'i' ? u * u * u : e === 'l' ? u : u * u * (3 - 2 * u);
      return v0 + (v1 - v0) * u;
    }
  }
  return ks[ks.length - 1][1];
}
export function flap(P, ph, amp = 1, base = 0.25) {
  const a = ph * 2 * PI, w = a + 0.35 * sin(a);
  P.lift = base + sin(w) * 0.7 * amp; P.drag = -cos(w) * 0.45 * amp;
  P.twist = -cos(w) * 0.3 * amp + 0.2; P.sweep = 0.05 + cos(w) * 0.12 * amp;
  return sin(w);
}
function hover(P, t, h, rate = 4, amp = 1) {
  P.open = 1; const f = flap(P, t * rate, amp);
  P.y = h - f * 0.02; P.air = 1; P.fy = 0.04; P.fz = -0.03; P.fpitch = 0.7; P.curl = 0.7; P.tfan = 0.8; P.tpitch = 0.1;
  return f;
}

const ACTIONS = {
  intro: { dur: 1.5, fn(P, k, t, o, A) {
    const up = tr(k, [[0.12, 0], [0.3, 1, 'o'], [0.62, 1], [0.8, 0, 'i']]), crouch = bump(0, 0.2, k), land = bump(0.76, 0.98, k);
    P.y = -0.05 * crouch - 0.04 * land; P.squash = 0.1 * crouch + 0.1 * land; P.pitch = 0.25 * crouch + 0.15 * land;
    const op = tr(k, [[0.08, 0], [0.25, 1], [0.7, 1], [0.92, P.open]]);
    if (up > 0) { const y0 = P.y; hover(P, t, 0.2 * up, A.rate); P.y = y0 + P.y * up; P.air = ss(0, 0.3, up); }
    P.open = op;
    const cry = env(ss(0.25, 0.75, k), 0.2, 0.3);
    P.pitch -= 0.2 * cry; P.hpitch = -0.3 * cry; P.jaw = cry * (0.85 + 0.15 * sin(t * 40)); P.crest = cry; P.crestS = cry; P.tfan = max(P.tfan, cry);
    P.anger = 0.6 * cry; P.fluff = 0.6 * cry;
  } },
  attack: { dur: 0.85, skip: 0.2, fn(P, k, t, o, A) {
    const rise = tr(k, [[0, 0], [0.32, 1, 'o'], [0.5, 0, 'i']]), dive = tr(k, [[0.3, 0], [0.5, 1, 'i'], [0.6, 1], [0.95, 0]]);
    P.open = tr(k, [[0, P.open], [0.15, 1], [0.8, 1], [1, P.open]]);
    flap(P, t * A.rate * 1.4, 1 - dive);
    P.lift = P.lift * (1 - dive) + 0.1 * dive; P.sweep = P.sweep * (1 - dive) - 0.55 * dive; P.twist = P.twist * (1 - dive) - 0.3 * dive; P.open -= 0.25 * dive;
    P.y = 0.3 * rise + 0.14 * dive + 0.05 * bump(0.6, 0.95, k);
    P.z = (-0.12 * rise + 0.4 * dive) * (o.windup === false ? 0.5 : 1);
    P.air = tr(k, [[0, 0], [0.12, 1], [0.8, 1], [1, 0]]); P.fy = 0.05; P.fz = -0.1 * dive - 0.02; P.fpitch = 0.9; P.curl = 0.8;
    P.pitch = -0.3 * rise + 0.75 * dive; P.hpitch = -0.1 * rise - 0.45 * dive; P.hz = 0.05 * dive;
    P.jaw = 0.7 * bump(0.3, 0.52, k); P.anger = 1; P.crest = -0.5 * dive + 0.5 * rise; P.tfan = 0.6 * rise; P.tpitch = 0.2 * rise;
    P.squash = -0.08 * bump(0.35, 0.55, k) + 0.08 * bump(0.5, 0.65, k);
  } },
  shoot: { dur: 1.0, skip: 0.26, fn(P, k) {
    const air = tr(k, [[0, 0], [0.2, 1, 'o'], [0.75, 1], [1, 0]]);
    P.open = tr(k, [[0, P.open], [0.18, 1], [0.82, 1], [1, P.open]]);
    const beat = tr(k, [[0.05, 0], [0.28, -1], [0.4, 1, 'o'], [0.52, -0.8], [0.64, 1, 'o'], [0.9, 0]]);
    const vel = tr(k, [[0.05, 0], [0.2, -0.6], [0.28, 0], [0.33, 1], [0.42, 0], [0.47, -0.6], [0.52, 0], [0.57, 1], [0.66, 0]]);
    P.lift = 0.35 - beat * 0.45; P.sweep = 0.05 + beat * 0.75; P.twist = 0.9 + beat * 0.3; P.drag = vel * 0.6;
    P.y = 0.18 * air + 0.03 * beat; P.z = 0.06 * beat; P.air = ss(0, 0.4, air); P.fy = 0.03; P.fz = 0.03; P.fpitch = 0.5; P.curl = 0.5;
    P.pitch = -0.15 * air + 0.3 * beat; P.hpitch = -0.15 * beat; P.jaw = 0.8 * ss(0, 0.6, beat); P.anger = 1;
    P.tfan = air; P.tpitch = -0.1 * beat; P.crest = 0.6 * air - 0.5 * beat; P.fluff = 0.4 * air;
  } },
  charge: { dur: 1.2, fn(P, k, t) {
    const g = tr(k, [[0, 0], [0.7, 1], [0.8, 1], [1, 0]]), burst = bump(0.72, 1, k), sh = sin(t * 70) * g;
    P.y = -0.05 * g + 0.06 * burst; P.squash = 0.1 * g - 0.08 * burst; P.x = sh * 0.006;
    P.pitch = 0.28 * g - 0.4 * burst; P.hpitch = 0.1 * g - 0.4 * burst;
    P.open = max(P.open * 0.5, 0.6 * g + 0.4 * burst); P.lift = 0.15 + sh * 0.08 + burst * 0.8; P.sweep = -0.4 * g; P.twist = -0.6;
    P.fluff = 1.2 * g; P.ruffle = g; P.crest = g + burst; P.crestS = g; P.tfan = g; P.tpitch = 0.4 * g;
    P.anger = 1; P.blink = 0.35 * g * (1 - burst); P.jaw = burst; P.glow = 0.12 * g * (0.7 + 0.3 * sin(t * 25)) + 0.2 * burst;
  } },
  hit: { dur: 0.55, in: 0.04, fn(P, k, t, o) {
    const pw = 0.45 + 0.55 * (o.power ?? 0.6), r = tr(k, [[0, 0], [0.12, 1, 'o'], [0.35, 0.8], [1, 0]]) * pw;
    P.z -= 0.14 * r; P.y += 0.05 * bump(0, 0.5, k) * pw; P.pitch = P.pitch * (1 - r) - 0.4 * r; P.roll = 0.2 * r * sin(k * 9);
    P.hpitch = -0.25 * r; P.hroll = 0.35 * r; P.squash = 0.12 * bump(0, 0.3, k) * pw;
    P.open = max(P.open, 0.75 * r); P.lift = 0.7 * r; P.sweep = 0.3 * r; P.asym = 0.3 * r;
    P.pain = ss(0, 0.06, k) * (1 - ss(0.6, 0.8, k)); P.jaw = 0.8 * r; P.fluff = 1.3 * r; P.ruffle = r; P.crest = r; P.tfan = r; P.tpitch = 0.4 * r;
    P.air = max(P.air, 0.6 * r); P.fz = 0.06 * r;
  } },
  faint: { dur: 1.3, hold: true, in: 0.06, fn(P, k) {
    const stag = tr(k, [[0, 0], [0.15, 1, 'o'], [0.45, 0.6], [0.7, 0]]);
    const fall = tr(k, [[0.35, 0], [0.8, 1, 'i'], [0.88, 0.93, 'o'], [0.96, 1, 'i']]), sway = sin(k * 16) * stag;
    P.roll = 0.22 * sway + 1.38 * fall; P.yaw = 0.2 * sway - 0.25 * fall;
    P.y = -0.3 * fall + 0.03 * bump(0, 0.25, k); P.x = 0.15 * fall; P.z = -0.06 * stag; P.down = fall;
    P.pitch = -0.3 * stag; P.hpitch = 0.1 * fall - 0.2 * stag; P.hroll = 0.25 * sway - 0.2 * fall; P.hyaw = 0.3 * sway + 0.35 * fall;
    P.open = 0.5 * stag * (1 - ss(0.15, 0.4, k)); P.lift = -0.1; P.sweep = 0; P.twist = 0; P.asym = 0;
    P.air = ss(0.3, 0.6, k); P.fy = 0.05 * fall; P.fz = 0; P.fpitch = 0.9 * fall; P.curl = 0.6 + 0.4 * bump(0.85, 1, k);
    P.pain = 1 - ss(0.3, 0.4, k); P.blink = ss(0.3, 0.45, k); P.anger = 0; P.jaw = 0.5 * stag + 0.25 * fall;
    P.crest = -0.6 * fall; P.crestS = -0.5 * fall; P.tpitch = -0.1 * fall; P.tfan = 0.3; P.fluff = 0;
  } },
  happy: { dur: 1.4, fn(P, k, t, o, A) {
    const hop = abs(sin(k * PI * 3)) * env(k, 0.05, 0.1), side = sin(k * PI * 3);
    P.y = 0.13 * hop; P.squash = 0.08 * (1 - hop) * env(k) - 0.05 * hop; P.air = ss(0, 0.3, hop); P.fpitch = 0.5 * hop; P.curl = 0.5 * hop;
    P.roll = 0.15 * side; P.hroll = 0.3 * side; P.hpitch = -0.2; P.yaw = 0.2 * side;
    P.open = 0.85; flap(P, t * A.rate * 1.2, 0.8, 0.5);
    P.happy = 1; P.anger = 0; P.jaw = 0.6 * hop + 0.2; P.crest = 0.6 + 0.4 * hop; P.crestS = 0.6; P.tfan = 1; P.tpitch = 0.35; P.tyaw = 0.4 * sin(t * 25);
  } },
  guard: { dur: 1.0, fn(P, k, t) {
    const g = tr(k, [[0, 0], [0.15, 1, 'o'], [1, 1]]);
    P.y = -0.05 * g; P.z = -0.04 * g; P.squash = 0.07 * g; P.pitch = 0.22 * g; P.yaw = 0; P.cyaw = 0;
    P.hpitch = 0.15 * g; P.hyaw = 0; P.hy = -0.02 * g; P.hz = -0.02;
    P.open = 0.85 * g; P.lift = 0.1; P.sweep = 1.3 * g; P.twist = 1.25 * g; P.drag = 0.2 * g; P.air = 0; P.fpitch = 0; P.curl = 0;
    P.anger = 1; P.blink = 0.3; P.fluff = 0.8; P.crest = -0.4; P.tpitch = -0.1; P.tfan = 0.3;
    P.x = sin(t * 50) * 0.003 * bump(0.1, 0.4, k);
  } },
  taunt: { dur: 1.3, fn(P, k, t) {
    const g = env(k, 0.15, 0.2), bob = bump(0.2, 0.42, k) + bump(0.48, 0.7, k);
    P.pitch = -0.2 * g + 0.4 * bob; P.y = 0.02 * g + 0.03 * bob; P.hpitch = -0.2 * g + 0.1 * bob; P.hz = 0.04 * bob; P.hroll = 0.25 * bump(0.68, 0.95, k);
    P.open = max(P.open, 0.8 * g); P.lift = 0.7 - 0.4 * bob + 0.06 * sin(t * 30); P.sweep = -0.3 + 0.3 * bob; P.twist = -0.8 + 0.5 * bob; P.drag = 0.2 * bob;
    P.jaw = bob; P.anger = 0.8; P.fluff = 1.3 * g; P.crest = g; P.crestS = g; P.tfan = g; P.tpitch = 0.5 * g; P.tyaw = 0.3 * sin(t * 18) * g;
  } },
};

const IDLES = {
  peck: { dur: 1.5, fn(P, k) {
    const down = env(k, 0.18, 0.22), jab = bump(0.2, 0.36, k) + bump(0.4, 0.56, k) + bump(0.62, 0.78, k);
    P.pitch += 0.42 * down + 0.15 * jab; P.y -= 0.03 * down + 0.015 * jab; P.z += 0.02 * down;
    P.cpitch += 0.15 * down; P.hpitch += 0.05 * down + 0.2 * jab; P.hz += 0.03 * jab; P.tpitch -= 0.35 * down; P.crest -= 0.4 * down; P.jaw += 0.3 * jab;
    P.open = max(P.open, 0.08 * jab);
  } },
  ruffle: { dur: 1.3, fn(P, k, t) {
    const g = env(k, 0.2, 0.35), sh = bump(0.2, 0.75, k), o = sin(t * 48) * sh;
    P.fluff += 1.4 * g; P.ruffle += sh; P.roll += 0.12 * o; P.yaw += 0.15 * o; P.hroll -= 0.3 * sin(t * 48 - 1) * sh;
    P.squash += 0.05 * g; P.blink = max(P.blink, sh > 0.2 ? 1 : 0); P.open = max(P.open, 0.18 * g + 0.06 * o);
    P.crest += 0.8 * g; P.crestS += o; P.tfan += g; P.tyaw += 0.4 * o; P.tpitch += 0.2 * g;
  } },
  stretch: { dur: 1.8, fn(P, k, t, o, A) {
    const g = env(k, 0.25, 0.25), f = bump(0.3, 0.75, k);
    P.open = max(P.open, g); flap(P, t * A.rate * 1.2, f, 0.7); P.y += 0.04 * f; P.pitch -= 0.15 * g; P.hpitch -= 0.2 * g;
    P.tfan += g; P.crest += 0.5 * g; P.jaw += 0.5 * bump(0.1, 0.35, k); P.happy = max(P.happy, f > 0.3 ? 1 : 0);
  } },
  preen: { dur: 1.8, fn(P, k, t, o) {
    const g = env(k, 0.2, 0.2), n = sin(t * 22) * bump(0.25, 0.75, k);
    P.hyaw = P.hyaw * (1 - g) + 0.9 * g * o.side; P.hpitch += 0.32 * g + 0.08 * n; P.hroll = P.hroll * (1 - g) + 0.2 * g * o.side;
    P.cyaw += 0.2 * g * o.side; P.cpitch += 0.1 * g; P.jaw += 0.25 * max(0, n); P.blink = max(P.blink, 0.6 * g);
    P.open = max(P.open, 0.1 * g); P.asym = 0.4 * g * o.side;
  } },
  hop: { dur: 0.6, fn(P, k, t, o, A) {
    const a = bump(0.2, 0.75, k);
    P.y += 0.1 * a - 0.03 * bump(0, 0.25, k); P.squash += 0.08 * bump(0, 0.25, k) + 0.08 * bump(0.72, 1, k);
    P.air = max(P.air, ss(0, 0.3, a)); P.fpitch = 0.5 * a; P.curl = 0.5 * a; P.open = max(P.open, 0.6 * a); flap(P, t * A.rate * 1.5, 0.8, 0.4);
  } },
};

class Spring {
  constructor(k = 120, c = 9) { this.x = 0; this.v = 0; this.k = k; this.c = c; }
  step(target, dt) {
    const n = Math.ceil(dt / 0.017);
    for (let i = 0; i < n; i++) { const h = dt / n; this.v += ((target - this.x) * this.k - this.v * this.c) * h; this.x += this.v * h; }
    return this.x;
  }
}

// ---------------------------------------------------------------------------
// Baked asset (written by tools/bake/birds.mjs)
// ---------------------------------------------------------------------------
const V3 = (a) => new THREE.Vector3(a[0], a[1], a[2]);
function fq(F, sx = 1) {
  const m = (a) => new THREE.Vector3(a[0] * sx, a[1], a[2]);
  const z = m(F.z), y = m(F.y), x = new THREE.Vector3().crossVectors(y, z).normalize();
  return { p: m(F.o), q: new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z)) };
}

/** Run the plumage builder for a definition. Used by the baker. */
export function buildPlumage(def, S) { const G = new Geo(S, def.seed || 11); def.plumage(G); return G; }

function parse(buf) {
  const hl = new DataView(buf).getUint32(0, true), M = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, hl)));
  const n = M.nv; let o = 4 + hl;
  const take = (T, len_) => { const a = new T(buf, o, len_); o += Math.ceil((len_ * T.BYTES_PER_ELEMENT) / 4) * 4; return a; };
  const P = take(Int16Array, n * 3), N = take(Int8Array, n * 3), D = take(Uint8Array, n * 4), E = take(Uint8Array, n * 4), SI = take(Uint8Array, n * 4), SW = take(Uint8Array, n * 4), I = take(Uint16Array, M.ni);
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3);
  for (let i = 0; i < n * 3; i++) { pos[i] = (P[i] / 32767) * M.q; nor[i] = N[i] / 127; }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  let mp = null;
  if (M.nm) {
    const MP = take(Int16Array, M.nm * 3), MN = take(Int8Array, M.nm * 3); mp = new Float32Array(n * 3); const mn = new Float32Array(n * 3);
    for (let i = 0; i < M.nm * 3; i++) { mp[M.m0 * 3 + i] = (MP[i] / 32767) * M.mq; mn[M.m0 * 3 + i] = (MN[i] / 127) * 2; }
    g.morphAttributes.position = [new THREE.BufferAttribute(mp, 3)]; g.morphAttributes.normal = [new THREE.BufferAttribute(mn, 3)]; g.morphTargetsRelative = true;
  }
  g.setAttribute('aD', new THREE.BufferAttribute(D, 4, true)); g.setAttribute('aE', new THREE.BufferAttribute(E, 4, true));
  g.setAttribute('skinIndex', new THREE.BufferAttribute(SI, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(SW, 4, true));
  g.setIndex(new THREE.BufferAttribute(I, 1));
  g.boundingBox = new THREE.Box3().setFromBufferAttribute(g.attributes.position);
  g.boundingSphere = g.boundingBox.getBoundingSphere(new THREE.Sphere());
  const probes = M.probes.map((i) => {
    const b = SI[i * 4], ob = M.bones[b][2];
    return { b, p: new THREE.Vector3(pos[i * 3] - ob[0], pos[i * 3 + 1] - ob[1], pos[i * 3 + 2] - ob[2]), m: mp ? new THREE.Vector3(mp[i * 3], mp[i * 3 + 1], mp[i * 3 + 2]) : new THREE.Vector3(), kind: /^w\d/.test(M.bones[b][0]) ? (M.bones[b][0].endsWith('L') ? 1 : 2) : /^(foot|toe)/.test(M.bones[b][0]) ? (M.bones[b][0].endsWith('L') ? 3 : 4) : 0 };
  });
  const wings = [], carriers = [];
  if (M.rig.wings.length) for (const [s, sx] of [[0, 1], [1, -1]]) {
    const C = { F: fq(M.rig.carrier.F, sx), S: fq(M.rig.carrier.S, sx) }; carriers.push(C);
    const rel = (c, X) => { const qi = c.q.clone().invert(); return { p: X.p.clone().sub(c.p).applyQuaternion(qi), q: qi.multiply(X.q) }; };
    for (const w of M.rig.wings) { const F = fq(w.F, sx), Sp = fq(w.S, sx); wings.push({ name: sx > 0 ? w.name : w.name.replace(/L$/, 'R'), side: s, lag: w.lag, inv: F.q.clone().invert(), F: rel(C.F, F), S: rel(C.S, Sp) }); }
  }
  return { g, probes, wings, carriers, bones: M.bones, tris: M.ni / 3 };
}

const _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _q3 = new THREE.Quaternion(), _e = new THREE.Euler();
const _v = new THREE.Vector3(), _a = new THREE.Vector3(), _b = new THREE.Vector3(), _d = new THREE.Vector3(), _inv = new THREE.Matrix4();
const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
const blend = (P, Q, w) => { for (const k of KEYS) P[k] += (Q[k] - P[k]) * w; };

function makeRig(def, A, ctx, mat) {
  const { B, bones, mesh } = ctx, U = mat.userData.u, T = def.tune || {};
  const cq = [new THREE.Quaternion(), new THREE.Quaternion()], cp = [new THREE.Vector3(), new THREE.Vector3()], dq = [new THREE.Quaternion(), new THREE.Quaternion()], wk = [0, 0];
  const chest = B.chest?.userData.bind, hips = B.hips, H0 = hips.userData.bind;
  const legs = B.shankL ? ['L', 'R'].map((s, i) => {
    const hip = B['shank' + s].userData.bind, ank = B['foot' + s].userData.bind;
    const rest = ank.clone().sub(hip); return { shin: B['shank' + s], foot: B['foot' + s], toe: B['toe' + s], hip, ank, sock: hip.clone().sub(H0), len: rest.length(), rest: rest.normalize(), sx: i ? -1 : 1, s, fi: bones.indexOf(B['foot' + s]), ti: bones.indexOf(B['toe' + s]) };
  }) : [];
  const tails = bones.filter((b) => /^tf\d/.test(b.name));
  const groups = [0, 1, 2, 3, 4].map((k) => A.probes.filter((p) => p.kind === k)), extra = [0, 0];
  let lastW = null, mw = 0;
  function setWings(P, e0 = 0, e1 = 0) {
    if (!A.wings.length) return;
    const key = P.open + P.lift * 3.1 + P.sweep * 7.3 + P.twist * 1.7 + P.drag * 5.9 + P.asym * 2.3 + e0 * 11.3 + e1 * 13.7;
    if (key === lastW) return; lastW = key;
    mw = mesh.morphTargetInfluences[0] = ss(0, 0.8, P.open);
    extra[0] = e0; extra[1] = e1;
    for (let s = 0; s < 2; s++) {
      const C = A.carriers[s], sx = s ? -1 : 1, open = sat(P.open + P.asym * sx * 0.3), k = ss(0, 1, open), g = ss(0.1, 0.8, open);
      wk[s] = open;
      cq[s].slerpQuaternions(C.F.q, C.S.q, k);
      _e.set(-P.twist * g, -P.sweep * g * sx, ((P.lift + P.asym * sx) * g + extra[s]) * sx, 'YZX');
      cq[s].premultiply(_q.setFromEuler(_e));
      dq[s].setFromEuler(_e.set(0, 0, P.drag * g * sx));
      cp[s].lerpVectors(C.F.p, C.S.p, k); cp[s].x += sx * sin(k * PI) * 0.04;
    }
    for (const w of A.wings) {
      const k = ss(w.lag * 0.2, 0.8 + w.lag * 0.2, wk[w.side]), b = B[w.name];
      _q3.identity().slerp(dq[w.side], w.lag).multiply(cq[w.side]);
      _v.lerpVectors(w.F.p, w.S.p, k).applyQuaternion(_q3).add(cp[w.side]);
      b.position.copy(_v).sub(chest);
      _q2.slerpQuaternions(w.F.q, w.S.q, k).premultiply(_q3);
      b.quaternion.copy(_q2).multiply(w.inv);
    }
  }
  const isWing = bones.map((b) => /^w\d/.test(b.name)), mats = bones.map(() => new THREE.Matrix4()), pidx = bones.map((b) => bones.indexOf(b.parent));
  const upd = (i) => { const b = bones[i]; b.updateMatrix(); if (pidx[i] <= 0) mats[i].copy(b.matrix); else mats[i].multiplyMatrices(mats[pidx[i]], b.matrix); };
  const updAll = (wings) => { for (let i = 1; i < bones.length; i++) if (isWing[i] === wings) upd(i); };
  function lowest(kind) {
    let lo = 1e9;
    for (const pr of groups[kind]) {
      const e = mats[pr.b].elements, x = pr.p.x + pr.m.x * mw, y = pr.p.y + pr.m.y * mw, z = pr.p.z + pr.m.z * mw;
      const wy = e[1] * x + e[5] * y + e[9] * z + e[13]; if (wy < lo) lo = wy;
    }
    return lo + mesh.position.y;
  }
  const R = { B, bones, U, A, mesh };
  R.apply = (P, t) => {
    for (let i = 0; i < bones.length; i++) { if (isWing[i]) continue; const b = bones[i]; b.position.copy(b.userData.rest); b.quaternion.identity(); b.scale.set(1, 1, 1); }
    hips.position.set(H0.x + P.x, H0.y + P.y, H0.z + P.z);
    hips.rotation.set(P.pitch, P.yaw, P.roll);
    const sq = P.squash; hips.scale.set(1 + sq * 0.5, 1 - sq, 1 + sq * 0.5);
    const share = B.chest ? T.share ?? 0.3 : 0;
    if (B.chest) B.chest.rotation.set(P.cpitch, P.cyaw + P.hyaw * share, P.croll);
    if (B.head) { B.head.rotation.set(P.hpitch, P.hyaw * (1 - share), P.hroll); B.head.position.z += P.hz; B.head.position.y += P.hy; }
    const jw = max(0, P.jaw);
    if (B.jaw) B.jaw.rotation.x = jw * (T.jaw ?? 0.36);
    if (B.beak) B.beak.rotation.x = -jw * (T.beak ?? 0.22);
    if (B.tail) B.tail.rotation.set(P.tpitch, P.tyaw, 0);
    tails.forEach((b, i) => { const k = tails.length > 1 ? (i / (tails.length - 1)) * 2 - 1 : 0; b.rotation.y = -k * P.tfan * (T.fan ?? 0.45); });
    setWings(P);
    def.pose?.(R, P, t);
    // keep the body above the floor, and raise any wing that would dig into it
    updAll(false);
    const floor = T.floor ?? 0.012;
    let lo = lowest(0);
    if (A.wings.length) {
      updAll(true);
      if (P.down > 0.05) lo = min(lo, lowest(1), lowest(2));
      else if (P.open > 0.1) {
        const l0 = lowest(1), l1 = lowest(2), g = ss(0.1, 0.5, P.open), reach = T.wingReach || 0.5;
        if (l0 < floor || l1 < floor) setWings(P, g * cl(((floor - l0) / reach) * 1.4, 0, 1.2), g * cl(((floor - l1) / reach) * 1.4, 0, 1.2));
      }
    }
    if (lo < floor) hips.position.y += floor - lo;
    legs.forEach((l, i) => {
      _a.copy(l.sock).multiply(hips.scale).applyQuaternion(hips.quaternion).add(hips.position);
      const kick = P['f' + l.s];
      _b.copy(l.ank).sub(H0); _b.y += P.fy + kick * 0.12; _b.z += P.fz + P.fkick * l.sx + kick * 0.1; _b.x = _b.x * 0.9 + l.sx * P.fx;
      _b.applyQuaternion(hips.quaternion).add(hips.position);
      const air = max(P.air, sat(kick * 3));
      l.foot.position.lerpVectors(l.ank, _b, air);
      l.foot.quaternion.identity().slerp(hips.quaternion, air * 0.8);
      l.foot.quaternion.multiply(_q.setFromEuler(_e.set(P.fpitch * air - kick * 0.9, 0, 0)));
      l.toe.rotation.x = (P.curl - kick * 0.3) * air;
      if (air > 0) { upd(l.fi); upd(l.ti); const f = lowest(3 + i); if (f < 0.002) l.foot.position.y += 0.002 - f; }
      _d.subVectors(l.foot.position, _a); const dist = max(_d.length(), 1e-3); _d.divideScalar(dist);
      l.shin.quaternion.setFromUnitVectors(l.rest, _d);
      const st = cl(dist / l.len, 0.55, 1.5);
      l.shin.scale.set(1, st, 1);
      l.shin.position.copy(l.foot.position).addScaledVector(_d, -l.len * st);
    });
    U.uEye.value.set(sat(P.blink), P.anger, P.gx, P.gy);
    U.uEye2.value.set(P.happy, P.pain, 1 + P.wide * 0.35 - P.anger * 0.15, P.wide);
    const fk = T.fluff ?? 1;
    U.uFluff.value.set(P.fluff * 0.018 * fk, P.ruffle * 0.012 * fk, t, 0);
    U.uGlow.value.setRGB(...(T.glow || [1, 0.85, 0.6])).multiplyScalar(P.glow);
  };
  return R;
}

let count = 0;
function makeAnimator(def, rig, obj) {
  const T = { rate: 4.5, gaze: 0.9, snap: 20, hopRate: 3.4, hop: 0.09, idles: ['peck', 'ruffle', 'preen', 'stretch', 'hop'], ...(def.tune || {}) };
  const acts = { ...ACTIONS, ...(def.actions || {}) }, idles = { ...IDLES, ...(def.idles || {}) };
  const R = rng(977 + 131 * count++);
  const P = { ...POSE }, Q = { ...POSE }, M = { ...POSE }, from = { ...POSE };
  const S = { t: R() * 20, mv: 0, bt: 0, lg: 0, hopPh: 0, flapPh: 0, hopN: 0, burst: 9, R, T, look: { y: 0, p: 0, r: 0 }, sCrest: new Spring(140, 8), sTail: new Spring(110, 8), sTailY: new Spring(90, 8), sYaw: new Spring(120, 8) };
  let act = null, idle = null, bl = 0, fresh = true, calm = false;
  const lookT = { y: 0, p: 0, r: 0 };
  let lookIn = 0.6 + R(), idleIn = 2 + R() * 4, blinkIn = 1 + R() * 3, blinkT = 1, flickIn = 2 + R() * 3, flick = 1, burstIn = 2 + R() * 3;
  let prevY = 0, prevPitch = 0, prevYaw = 0, lastCharge = -9;

  const base = def.base || ((P, S) => {
    const { t, look } = S, br = sin(t * 3.2);
    P.squash = br * 0.012; P.fluff = 0.15 + br * 0.12; P.hpitch = look.p - br * 0.015; P.hyaw = look.y * 0.8; P.cyaw = look.y * 0.2; P.hroll = look.r;
    P.crest = 0.1 * sin(t * 1.7); P.tpitch = 0.03 * br;
    P.tpitch += 0.35 * bump(0, 0.5, S.flick) + 0.15 * bump(0.45, 0.9, S.flick); P.tyaw = 0.2 * sin(S.flick * 12) * (1 - S.flick);
    T.idle?.(P, S);
  });

  function update(c, dt) {
    S.t += dt; const t = S.t;
    c.wobble = max(0, (c.wobble || 0) - dt * 2);
    const mT = sat(+c.move || 0), bT = c.battle ? 1 : 0;
    S.mv = fresh ? mT : damp(S.mv, mT, 10, dt); S.bt = fresh ? bT : damp(S.bt, bT, 6, dt);
    if (dt > 0) fresh = false;
    S.lg = damp(S.lg, act ? 0 : cl(+c.lunge || 0, -1, 1.4), 18, dt);
    const { mv, bt, lg, look } = S;
    Object.assign(P, POSE);
    if ((lookIn -= dt) < 0) {
      lookIn = (0.5 + R() * 1.8) * (T.gazeHold || 1); const still = R() < 0.3;
      lookT.y = still ? 0 : (R() * 2 - 1) * T.gaze; lookT.p = still ? 0 : (R() * 2 - 1) * 0.18; lookT.r = R() < 0.55 ? (R() < 0.5 ? -1 : 1) * (0.15 + R() * 0.25) * (T.tilt ?? 1) : 0;
    }
    let ty = lookT.y * (1 - 0.75 * bt), tp = lookT.p * (1 - 0.7 * bt), trr = lookT.r * (1 - 0.6 * bt);
    if (c.lookAt && Number.isFinite(c.lookAt.x)) {
      obj.updateWorldMatrix(true, false);
      _v.copy(c.lookAt).applyMatrix4(_inv.copy(obj.matrixWorld).invert());
      _v.y -= def.mouthAt[1]; _v.z -= def.mouthAt[2] * 0.5;
      const d = hypot(_v.x, _v.z);
      if (d > 1e-3) { ty = cl(atan2(_v.x, _v.z), -1.2, 1.2); tp = cl(-atan2(_v.y, d), -0.5, 0.5); trr *= 0.5; }
    }
    ty *= 1 - mv * 0.7; trr *= 1 - mv;
    look.y = damp(look.y, ty, T.snap, dt); look.p = damp(look.p, tp, T.snap, dt); look.r = damp(look.r, trr, T.snap, dt);
    P.gx = cl((ty - look.y) * 2, -1, 1) * 0.5;
    if ((flickIn -= dt) < 0) { flickIn = 2.5 + R() * 4; flick = 0; }
    flick = min(1, flick + dt * 2.5); S.flick = flick;
    S.flapPh += dt * (T.rate + 1.5 * mv);
    base(P, S);
    if ((blinkIn -= dt) < 0) { blinkIn = R() < 0.2 ? 0.3 : 1.8 + R() * 3; blinkT = 0; }
    blinkT = min(1, blinkT + dt / 0.16);
    P.blink = ss(0, 0.6, bump(0, 1, blinkT));

    const free = mv < 0.2 && bt < 0.2 && !act;
    if (free && !idle && T.idles.length && (idleIn -= dt) < 0) { const n = T.idles[Math.floor(R() * T.idles.length)]; idle = { ...idles[n], n, t: 0, w: 1, o: { side: R() < 0.5 ? -1 : 1 } }; }
    if (idle) {
      idle.t += dt; if (!free) idle.w = max(0, idle.w - dt * 5);
      const k = idle.t / idle.dur;
      if (k >= 1 || idle.w <= 0) { idle = null; idleIn = calm ? 1e9 : 3 + R() * 5; }
      else { Object.assign(Q, P); const w = 1 - env(k, 0.2, 0.2); Q.hyaw *= w; Q.hroll *= w; idle.fn(Q, k, t, idle.o, T); blend(P, Q, idle.w); }
    }
    if (bt > 0.001) {
      if ((burstIn -= dt) < 0) { burstIn = 4 + R() * 4; S.burst = 0; }
      S.burst += dt;
      Object.assign(Q, P);
      if (def.battle) def.battle(Q, S);
      else {
        const bob = sin(t * 5), slow = sin(t * 1.6);
        Q.open = 0.8 + 0.03 * slow; Q.lift = 0.45 + 0.1 * bob; Q.sweep = -0.35; Q.twist = -0.75; Q.drag = -0.12 * cos(t * 5);
        Q.y = -0.025 + 0.01 * bob; Q.squash = 0.03 - 0.015 * bob; Q.pitch = 0.16; Q.hpitch -= 0.14; Q.roll = 0.03 * slow;
        Q.anger = 0.7; Q.tfan = 0.7; Q.tpitch = 0.2 + 0.05 * bob; Q.crest = 0.45; Q.fluff = 0.4;
      }
      blend(P, Q, bt);
    }
    if (mv > 0.001) {
      const prev = S.hopPh; S.hopPh += dt * T.hopRate;
      if (Math.floor(prev) !== Math.floor(S.hopPh)) S.hopN++;
      Object.assign(Q, P);
      if (def.move) def.move(Q, S);
      else {
        const ph = S.hopPh % 1, big = S.hopN % 3 === 2 ? 1 : 0, a = bump(0.18, 0.92, ph), crouch = bump(0, 0.3, ph) + bump(0.85, 1.15, ph);
        Q.y = T.hop * (1 + 0.8 * big) * a - 0.025 * crouch; Q.squash = 0.09 * crouch - 0.05 * a;
        Q.air = ss(0, 0.25, a); Q.fz = -0.05 * sin(ph * PI * 2) * a + 0.02; Q.fy = 0.02 * a; Q.fpitch = 0.6 * a; Q.curl = 0.6 * a;
        Q.pitch = 0.28 + 0.08 * crouch - 0.08 * a; Q.hpitch = -0.22; Q.hz = 0.015 * sin(ph * PI * 2);
        Q.open = big ? 0.75 * ss(0, 0.6, a) : 0.22 * a; flap(Q, S.flapPh * 1.2, 0.9, 0.35);
        Q.tpitch = 0.15 + 0.15 * a; Q.tfan = 0.3 + 0.5 * big;
        if (bt > 0) {
          const G = Object.assign(M, P); flap(G, S.flapPh, 1, 0.3); G.open = 1; G.y = 0.18; G.air = 1; G.fy = 0.04; G.fz = -0.08; G.fpitch = 1; G.curl = 0.8;
          G.pitch = 0.5; G.hpitch = -0.4; G.squash = 0; G.sweep -= 0.2; blend(Q, G, bt);
        }
      }
      blend(P, Q, mv);
    }
    if (abs(lg) > 0.001) {
      const f = max(0, lg), b = max(0, -lg);
      P.pitch += 0.4 * f - 0.3 * b; P.z += 0.1 * f - 0.05 * b; P.hpitch -= 0.2 * f + 0.2 * b; P.hz += 0.03 * f;
      P.open = max(P.open, min(1, 0.6 * f + 0.6 * b)); P.lift += 0.4 * b; P.sweep -= 0.4 * f; P.jaw = max(P.jaw, 0.6 * b + 0.4 * f); P.anger = max(P.anger, 0.8 * min(1, abs(lg) * 2));
    }
    if (c.wobble > 0 && act?.n !== 'hit' && act?.n !== 'faint') { P.roll += sin(t * 40) * 0.15 * c.wobble; P.pitch -= 0.15 * c.wobble; P.ruffle = c.wobble; P.pain = c.wobble > 0.4 ? 1 : 0; }

    if (act) {
      act.t += dt;
      const k = min(1, act.t / act.dur);
      Object.assign(Q, P);
      Q.hyaw *= c.lookAt ? 0.6 : 0.2; Q.hroll = 0; Q.cyaw = 0; Q.blink = 0; Q.drag = 0; Q.asym = 0; Q.cpitch = 0; Q.hz = 0; Q.hy = 0; Q.croll = 0;
      if (act.n !== 'hit') Object.assign(Q, { air: 0, fpitch: 0, curl: 0, fy: 0, fz: 0, fx: 0, fkick: 0, fL: 0, fR: 0, x: 0, y: 0, z: 0, roll: 0, yaw: 0, pitch: 0, squash: 0, jaw: T.restJaw || 0, fluff: 0.15, hpitch: Q.hpitch * 0.5 });
      const skip = act.fast ? act.def.skip || 0 : 0;
      act.def.fn(Q, skip + (1 - skip) * k, act.t, act.o, T);
      blend(P, Q, (act.def.in === 0 ? 1 : ss(0, act.def.in ?? 0.1, k)) * (act.def.hold ? 1 : 1 - ss(0.82, 1, k)));
      if (k >= 1 && !act.def.hold) { if (act.n === 'charge') lastCharge = t; act = null; }
    }
    if (bl > 0) { bl = max(0, bl - dt * 8); blend(P, from, bl); }

    if (dt > 0) {
      const vy = (P.y - prevY) / dt, vp = (P.pitch + P.hpitch - prevPitch) / dt, vyaw = (P.hyaw + P.yaw - prevYaw) / dt, c1 = (x) => cl(x, -1, 1);
      S.sCrest.step(c1(-vy * 0.5 + vp * 0.08), dt); S.sTail.step(c1(-vy * 0.35 + vp * 0.06), dt); S.sTailY.step(c1(-vyaw * 0.05), dt); S.sYaw.step(c1(-vyaw * 0.08), dt);
    }
    prevY = P.y; prevPitch = P.pitch + P.hpitch; prevYaw = P.hyaw + P.yaw;
    const out = Object.assign(Q, P);
    out.crest += S.sCrest.x * 0.8; out.crestY += S.sYaw.x; out.tpitch += S.sTail.x * 0.8; out.tyaw += S.sTailY.x;
    rig.apply(out, t);
  }
  return {
    update, S, P,
    play(c, name, opts) {
      const d = Object.hasOwn(acts, name) ? acts[name] : null;
      if (!d || (act?.n === 'faint' && name === 'hit')) return 0;
      opts = opts || {};
      const primed = act?.n === 'charge' || S.t - lastCharge < 0.6 || c.lunge < -0.2 || S.lg < -0.2;
      const fast = !!d.skip && (opts.windup === undefined ? primed : !opts.windup);
      if (d.in === 0) bl = 0; else if (act) { Object.assign(from, P); bl = 1; }
      const dur = opts.dur > 0 && Number.isFinite(+opts.dur) ? cl(+opts.dur, 0.05, 20) : d.dur;
      act = { n: name, def: d, t: 0, dur, o: { ...opts, windup: fast ? false : opts.windup }, fast };
      if (d.in === 0) { update(c, 0); prevY = P.y; prevPitch = P.pitch + P.hpitch; prevYaw = P.hyaw + P.yaw; }
      return dur;
    },
    stop() { if (act) { Object.assign(from, P); bl = 1; act = null; } },
    dbg: { rig, P, S, idles: [...new Set(T.idles)], idle(n) { idle = n ? { ...idles[n], n, t: 0, w: 1, o: { side: 1 } } : null; idleIn = 1e9; },
      calm() { calm = true; idleIn = blinkIn = flickIn = burstIn = lookIn = 1e9; Object.assign(S.look, { y: 0, p: 0, r: 0 }); Object.assign(lookT, { y: 0, p: 0, r: 0 }); idle = null; flick = 1; S.burst = 9; },
      stop() { act = null; bl = 0; }, burst() { S.burst = 0; } },
  };
}

/**
 * Define a bird. `build(S)` sculpts the body and skeleton with the creature kit; `plumage(G)`
 * adds feathers, beak and feet. Bake with `node tools/bake/birds.mjs <id>`.
 */
export function bird(def) {
  let asset = null, pending = null;
  const size = def.size || 1, hover_ = def.hover || 0;
  return {
    def,
    makeSculpt() { const S = new Sculpt({ res: 0.007, tris: 5000, aoReach: 0.14, blend: 0.08, ...def, colors: {} }); def.build(S); return S; },
    preload() {
      return (pending ||= fetch(import.meta.env.BASE_URL + `hd/creatures/${def.id}.bin`)
        .then((r) => { if (!r.ok) throw new Error(def.id + ' asset ' + r.status); return new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(); })
        .then((b) => { asset = parse(b); })
        .catch((e) => { pending = null; throw e; }));
    },
    make(shiny) {
      if (!asset) return null;
      const A = asset, obj = new THREE.Group(), body = new THREE.Group(); obj.name = def.id; obj.add(body);
      const bones = [], B = {};
      for (const [n, par, p] of A.bones) {
        const b = new THREE.Bone(); b.name = n; b.userData.bind = V3(p);
        if (par >= 0) { bones[par].add(b); b.position.copy(b.userData.bind).sub(bones[par].userData.bind); } else b.position.copy(b.userData.bind);
        b.userData.rest = b.position.clone(); b.rotation.order = 'YXZ'; bones.push(b); B[n] = b;
      }
      bones[0].updateMatrixWorld(true);
      const skel = new THREE.Skeleton(bones), flash = { value: new THREE.Vector4() }, mat = makeMaterial(def, !!shiny, flash);
      const mesh = new THREE.SkinnedMesh(A.g, mat); mesh.add(bones[0]); mesh.bind(skel, new THREE.Matrix4()); mesh.castShadow = true;
      mesh.boundingBox = A.g.boundingBox.clone(); mesh.boundingSphere = new THREE.Sphere(A.g.boundingSphere.center.clone(), A.g.boundingSphere.radius * 2.2);
      mesh.position.y = hover_; body.add(mesh);
      const rig = makeRig(def, A, { B, bones, mesh }, mat), an = makeAnimator(def, rig, obj);
      const mb = B[def.mouthBone || 'head'] || B.hips, mouthL = V3(def.mouthAt).sub(mb.userData.bind), col = new THREE.Color();
      obj.scale.setScalar(size);
      const c = {
        obj, body, height: (def.height + hover_) * size, radius: def.radius * size, float: !!hover_, move: 0, lunge: 0, wobble: 0, scale: size,
        center: (def.center + hover_) * size, zoff: (def.zoff || 0) * size, hd: true, battle: false, lookAt: null,
        update: (dt) => an.update(c, cl(dt || 0, 0, 0.1)),
        play: (name, o) => an.play(c, name, o),
        stop: an.stop,
        mouth(target = new THREE.Vector3()) { mb.updateWorldMatrix(true, false); return target.copy(mouthL).applyMatrix4(mb.matrixWorld); },
        flash(cc = 0xffffff, v = 0) { if (v > 0) { col.set(cc); flash.value.set(col.r, col.g, col.b, v); } else flash.value.w = 0; },
        dispose() { obj.removeFromParent(); mat.dispose(); skel.dispose(); },
      };
      Object.defineProperty(c, '_dbg', { value: an.dbg });
      c.update(0);
      return c;
    },
  };
}
