import * as THREE from 'three';
import { BATTLE, WINDUP, STRIKE } from '../kit/clips.js';
import { shader, QUALITY } from '../../shared.js';
import { add, sub, mul, mix, norm, cross, dot, len, clamp, lerp, smooth, pulse, rng, f, v2, v3, field, eyes, mouth, clipSet, clip, rot, Spring, pivotAbout, Limb, stepCycle, layTail, bez, boneAt, make } from './sandshrew.js';

// Shared helpers for Growlithe, Arcanine, Vulpix and Ninetales: a four-legged body plan,
// layered fur, curled and plumed tails, cupped ears, canine faces and a quadruped rig.

export { add, sub, mul, norm, cross, lerp, smooth, rng, f, v2, v3, field, clip };

const TAU = Math.PI * 2;
export const aim = (yaw, pitch) => [Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)];

/** Smooth interpolation through [[t, v], ...]. */
export function ramp(K) {
  return (t) => {
    if (t <= K[0][0]) return K[0][1];
    for (let i = 1; i < K.length; i++) if (t <= K[i][0]) {
      const [a, x] = K[i - 1], [b, y] = K[i], u = (t - a) / (b - a);
      const p0 = K[Math.max(0, i - 2)][1], p3 = K[Math.min(K.length - 1, i + 1)][1];
      const m1 = i > 1 ? (y - p0) * 0.5 : y - x, m2 = i < K.length - 1 ? (p3 - x) * 0.5 : y - x;
      const u2 = u * u, u3 = u2 * u;
      return (2 * u3 - 3 * u2 + 1) * x + (u3 - 2 * u2 + u) * m1 + (-2 * u3 + 3 * u2) * y + (u3 - u2) * m2;
    }
    return K[K.length - 1][1];
  };
}

/** Arc-length parametrized curve through points. */
export function path(pts) {
  const c = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)), false, 'centripetal');
  c.arcLengthDivisions = 400;
  const fn = (t) => c.getPointAt(clamp(t, 0, 1)).toArray();
  fn.len = c.getLength();
  return fn;
}

// ---------- skeleton ----------
/** Chain of n bones along a path. Returns { names, w(t), at(t) }. */
export function chain(S, name, parent, at, n, o = {}) {
  const names = [], t1 = o.end ?? 1;
  for (let i = 0; i < n; i++) { const b = name + i; S.bone(b, i ? names[i - 1] : parent, at((t1 * i) / n)); names.push(b); }
  const root = o.root ?? 0.5;
  const w = (t) => {
    const x = (t / t1) * n - 0.5;
    if (x < 0) { const k = root ? clamp(1 + x / root, 0, 1) : 1; return k >= 1 ? names[0] : [[parent, 1 - k], [names[0], k]]; }
    if (x >= n - 1) return names[n - 1];
    const i = Math.floor(x), u = x - i, s = u * u * (3 - 2 * u);
    return [[names[i], 1 - s], [names[i + 1], s]];
  };
  return { names, w, at };
}

// ---------- geometry ----------
/**
 * Closed loft along path(t). r(t) -> radius or [rx, ry].
 * o: { up, nu, nv, w, ext(u, t, c, s), ao(t, c, s), n, nb }
 */
export function loft(P, at, r, o = {}) {
  const nu = o.nu || 10, nv = o.nv || 10, fr = [];
  let up = norm(o.up || [0, 1, 0]);
  for (let j = 0; j <= nv; j++) {
    const t = j / nv, C = at(t);
    const T = norm(sub(at(Math.min(1, t + 0.008)), at(Math.max(0, t - 0.008))));
    let X = cross(up, T); if (len(X) < 1e-4) X = cross([1, 0, 0], T); if (len(X) < 1e-4) X = cross([0, 0, 1], T);
    X = norm(X); const Y = cross(T, X); up = Y;
    let R = r(t); if (typeof R === 'number') R = [R, R];
    if (j === nv) R = [0, 0];
    fr.push({ C, X, Y, R, t, w: typeof o.w === 'function' ? o.w(t) : o.w });
  }
  P.grid(nu, nv, (u, _, i, j) => {
    const F = fr[j], a = u * TAU, c = Math.cos(a), s = Math.sin(a);
    const p = add(add(F.C, F.X, c * F.R[0]), F.Y, s * F.R[1]);
    const g = { p, w: F.w, ext: o.ext(u, F.t, c, s), ao: o.ao(F.t, c, s) };
    if (o.n) { g.n = typeof o.n === 'function' ? o.n(p, F.t) : o.n; g.nb = o.nb ?? 0.5; }
    return g;
  }, { wrap: true });
}

/** Ellipsoid. o: { X, Y, nu, nv, w, part, warp } */
function blob(P, C, R, o = {}) {
  const X = norm(o.X || [1, 0, 0]); let Y = o.Y || [0, 1, 0]; Y = norm(add(Y, X, -dot(Y, X))); const Z = cross(X, Y);
  P.grid(o.nu || 12, o.nv || 8, (u, v) => {
    const a = u * TAU, b = (v - 0.5) * Math.PI, cb = v === 0 || v === 1 ? 0 : Math.cos(b);
    let e = [Math.cos(a) * cb, Math.sin(b), -Math.sin(a) * cb];
    if (o.warp) e = o.warp(e);
    const p = add(add(add(C, X, e[0] * R[0]), Y, e[1] * R[1]), Z, e[2] * R[2]);
    return { p, w: o.w, ext: [e[0], e[1], e[2], o.part] };
  }, { wrap: true });
}

/** Dog or fox nose sitting on the muzzle. */
export function nose(P, at, r, o = {}) {
  const d = norm([0, 0.25, 1]), X = [1, 0, 0], Y = norm(cross(d, X));
  blob(P, add(at, d, -r * (o.sink ?? 0.25)), [r * (o.wide ?? 1.3), r * (o.tall ?? 0.85), r * 0.9], {
    X, Y, nu: 14, nv: 8, w: 'head', part: 3,
    warp: ([x, y, z]) => [x * (1 + 0.28 * y), y, z],
  });
}

/**
 * A pointed lock of fur from a to b, bowed through m.
 * o: { w, n (outward), sn (shading normal), at, flat, nb, part, nu, nv, full, base, pow, belly, ao0 }
 */
export function tuft(P, a, m, b, R, o = {}) {
  const fl = o.flat ?? 0.55, full = o.full ?? 0.3, pw = o.pow ?? 1.05, part = o.part ?? 1;
  const at = o.at || bez(a, m, b);
  loft(P, at, (t) => {
    const k = t < full ? lerp(o.base ?? 0.75, 1, Math.sin((t / full) * Math.PI * 0.5)) : Math.pow(Math.max(0, (1 - t) / (1 - full)), pw) * (1 + 0.35 * Math.sin(((t - full) / (1 - full)) * Math.PI) * (o.belly ?? 0.6));
    return [R * k, R * k * fl];
  }, {
    up: o.n || [0, 1, 0], nu: o.nu || 8, nv: o.nv || 6, w: o.w,
    ext: (u, t, c, s) => [c, t, s, part],
    ao: (t) => lerp(o.ao0 ?? 0.72, 1, smooth(0.05, 0.6, t)),
    n: o.sn || o.n, nb: o.nb ?? 0.45,
  });
}

/**
 * A flowing lock of fur over a smooth core. Starts buried under surface point s, follows the
 * core along `flow` and lifts away to a sharp tip. Normals lean toward the core's so locks merge.
 * o: { w, lift, flat, nb, center }
 */
export function flowLock(P, F, s, flow, L, R, o = {}) {
  const n = F.n(s);
  let fl = add(flow, n, -dot(flow, n)); fl = len(fl) < 1e-3 ? [0, -1, 0] : norm(fl);
  const lift = o.lift ?? 0.35, sink = R * 0.9;
  const a = add(add(s, n, -sink), fl, -L * 0.25);
  const m1 = add(add(s, fl, L * 0.3), n, R * 0.15 + L * lift * 0.3);
  const m2 = add(add(s, fl, L * 0.68), n, L * lift * 0.75);
  const b = add(add(s, fl, L), n, L * lift);
  const at = path([a, m1, m2, b]);
  const C = o.center;
  tuft(P, a, m1, b, R, { at, n, w: o.w, flat: o.flat ?? 0.55, full: 0.35, base: 0.8, pow: 1.2, belly: 1, nb: o.nb ?? 0.6, ao0: 0.82,
    sn: (p) => norm(mix(n, norm(sub(p, C)), 0.6)) });
}

/**
 * A sculpted lock of fur that melts into the body. Runs from a through m to the tip b.
 * o: { k, flat, up, bone }
 */
export function lock(S, a, m, b, r, o = {}) {
  const at = bez(a, m, b), tip = Math.max(0.008, r * 0.14), n = 3;
  const R = (t) => lerp(r, tip, Math.pow(t, 1.25));
  const q = { bone: o.bone, flat: o.flat, up: o.up };
  for (let i = 0; i < n; i++) S.limb(at(i / n), at((i + 1) / n), R(i / n), R((i + 1) / n), { ...q, k: i ? 0.012 : (o.k ?? 0.03) });
}

/** Sculpted bushy plume along a chain. locks: [[t, angle, len, r, lift]], angle 0 toward `up`. */
export function shagPlume(S, ch, r, o = {}) {
  const at = ch.at, n = o.n || 12, nb = ch.names.length, end = o.end;
  const boneAtT = (t) => ch.names[clamp(Math.floor((t / end) * nb), 0, nb - 1)];
  const up0 = norm(o.up || [0, 1, 0]);
  const frame = (t) => { const T = norm(sub(at(Math.min(1, t + 0.02)), at(Math.max(0, t - 0.02)))); const X = norm(cross(up0, T)); return { T, X, Y: cross(T, X) }; };
  for (let i = 0; i < n; i++) {
    const t0 = i / n, t1 = (i + 1) / n, F = frame((t0 + t1) / 2);
    S.limb(at(t0), at(t1), Math.max(0.01, r(t0)), Math.max(0.01, r(t1)), { bone: boneAtT((t0 + t1) / 2), k: i ? 0.02 : 0.04, flat: o.flat, up: F.X });
  }
  for (const [t, ang, L, R, lift = 0.4] of o.locks || []) {
    const F = frame(t), c = at(t), rr = r(t);
    const nn = norm(add(mul(F.X, Math.sin(ang)), F.Y, Math.cos(ang)));
    const s = add(add(c, F.X, Math.sin(ang) * rr * (o.flat ?? 1)), F.Y, Math.cos(ang) * rr);
    const t2 = Math.min(1, t + L / at.len), ahead = sub(at(t2), c);
    const dir = norm(mix(len(ahead) > 0.02 ? norm(ahead) : F.T, F.T, t2 >= 1 ? 0.6 : 0.2));
    const a = add(s, nn, -R * 0.8), b = add(add(s, dir, L), nn, L * lift - rr * 0.25);
    lock(S, a, add(add(s, dir, L * 0.5), nn, L * lift * 0.6 + R * 0.2), b, R, { bone: boneAtT(t + 0.05), k: o.lk ?? 0.035, flat: 0.75, up: nn });
  }
}

/**
 * A smooth plume core along `at` with sharp locks peeling off it.
 * o: { w, up, flat, locks: [[t, angle, len, r, lift]] }. Angle 0 is the `up` side.
 */
export function plume(P, at, r, o = {}) {
  const fl = o.flat ?? 1, up0 = norm(o.up || [0, 1, 0]);
  loft(P, at, (t) => { const R = Math.max(0.002, r(t)); return [R * fl, R]; }, {
    up: up0, nu: 16, nv: 20, w: o.w,
    ext: (u, t, c, s) => [c, t, s, 5], ao: (t) => lerp(0.75, 1, smooth(0, 0.3, t)),
  });
  for (const [t, ang, L, R, lift = 0.35] of o.locks || []) {
    const C = at(t), T = norm(sub(at(Math.min(1, t + 0.02)), at(Math.max(0, t - 0.02))));
    const X = norm(cross(up0, T)), Y = cross(T, X), rr = r(t), c = Math.sin(ang), s = Math.cos(ang);
    const n = norm(add(mul(X, c), Y, s)), sp = add(add(C, X, c * rr * fl), Y, s * rr);
    const dt = L / at.len, t2 = Math.min(1, t + dt);
    let dir = norm(sub(at(t2), C));
    if (t + dt > 1) dir = norm(mix(dir, T, 0.6));
    const a = add(mix(sp, C, 0.75), dir, -R * 0.6);
    const b = add(add(sp, dir, L), n, L * lift - rr * 0.3);
    const m = add(add(sp, dir, L * 0.45), n, L * lift * 0.5 - R * 0.1);
    tuft(P, a, m, b, R, { n, w: (u) => o.w(Math.min(1, t + dt * u)), flat: 0.7, full: 0.4, base: 0.6, pow: 1.15, belly: 1, nb: 0.4, ao0: 0.95, nu: 8, nv: 7 });
  }
}

/**
 * Layout of a curled tail: a stem from `root` along `dir` ending in a round bulb of radius R
 * whose spiral lies in the plane of `dir` and `toward` (the side the curl rolls to).
 */
export function curlPath(root, dir, toward, L, R, o = {}) {
  const D = norm(dir), T = norm(add(toward, D, -dot(toward, D))), N = cross(D, T);
  const C = add(add(root, D, L), T, R * 0.35);
  const at = path([root, add(add(root, D, L * 0.5), T, -0.02), add(C, D, -R * 0.3), C]);
  return { at, C, N, D, T, R, root, wide: o.wide ?? 0.8 };
}

// Distance from the hub to the spiral groove, in bulb radii, for angle a (0..1 turns) on turn k.
const SPIRAL = { r0: 0.95, pitch: 0.55, turns: 1.45 };

/**
 * Curled tail mesh: a swelling stem and a bulb with a spiral groove.
 * ext = (x, y, depth, 5) in bulb space for the bulb, (c, t, s, 7) for the stem.
 */
export function curl(P, K, o = {}) {
  const { C, N, D, T, R, wide } = K, w = o.w;
  const wEnd = typeof w === 'function' ? w(1) : w;
  const r0 = o.r0 ?? R * 0.3, r1 = o.r1 ?? R * 0.9;
  const end = add(add(C, D, -R * 0.1), T, -R * 0.08);
  const mid = add(mix(K.root, end, 0.5), T, -R * 0.25);
  loft(P, bez(K.root, mid, end), (t) => { const r = lerp(r0, r1, Math.pow(t, 0.6)); return [r, r * lerp(1, wide * 0.95, t)]; }, {
    up: N, nu: 10, nv: o.nv || 7, w: typeof w === 'function' ? (t) => w(t * 0.9) : w,
    ext: (u, t, c, s) => [c, t, s, 7], ao: (t) => lerp(o.ao0 ?? 0.6, 0.95, smooth(0, 0.8, t)),
  });
  // Bulb built as rings around the hub so the groove can be pressed in.
  const nu = o.bu || 20, nv = o.bv || 12;
  P.grid(nu, nv, (u, v) => {
    const a = u * TAU, b = (v - 0.5) * Math.PI, cb = v === 0 || v === 1 ? 0 : Math.cos(b);
    // spiral angle: 0 at the stem side (-D), rolling over the outside (-T) and around
    const x = -Math.cos(a) * cb, y = -Math.sin(a) * cb, z = Math.sin(b);
    const rr = Math.hypot(x, y), turn = (((a / TAU) % 1) + 1) % 1;
    let g = 1;
    for (let k = 0; k < 2; k++) { const tt = turn + k; if (tt > SPIRAL.turns) continue; g = Math.min(g, Math.abs(rr - (SPIRAL.r0 - SPIRAL.pitch * tt))); }
    const press = (1 - smooth(0, 0.25, g)) * 0.14;
    const lump = 1 + 0.05 * Math.cos(a - 0.8);
    const zz = z * wide * (1 - press);
    const p = add(add(add(C, D, x * R * lump), T, y * R * lump), N, zz * R);
    return { p, w: wEnd, ext: [x, y, z, 5], ao: (1 - press * 2) * lerp(0.9, 1, smooth(-1, -0.3, x)) };
  }, { wrap: true });
}

/**
 * Cupped ear from a (root) to b (tip). n faces out of the cup.
 * o: { W half width, T thickness, prof(t), cup, rim, start, end, w, nu, nv, skew }
 */
export function ear(P, a, b, n, o = {}) {
  const D = norm(sub(b, a)), L = len(sub(b, a)), X = norm(cross(D, n)), N = cross(X, D);
  const { W, T, prof, cup, rim, end } = o, start = o.start ?? 0;
  const at = (t, x = 0, z = 0) => add(add(add(a, D, t * L), X, x + (o.skew || 0) * Math.sin(t * Math.PI) * W), N, z);
  P.grid(o.nu || 16, o.nv || 10, (u, v) => {
    const t = 1 - Math.pow(1 - v, 1.15), ang = u * TAU, c = Math.cos(ang), s = Math.sin(ang);
    const k = v >= 1 ? 0 : prof(t), w = W * k, th = T * Math.pow(Math.max(k, 0), 0.8);
    const hollow = Math.max(0, 1 - (c / 0.85) ** 2) * (1 - smooth(end - 0.3, end + 0.08, t));
    const z = s > 0 ? s * th - cup * hollow * s : s * th * 1.1 - cup * 0.6 * hollow;
    const d = Math.max((Math.abs(c) - rim) * w, (t - end) * L, (start - t) * L, (0.15 - s) * W * 0.5);
    return { p: at(t, c * w, z), w: o.w, ext: [c, t, d, 2], ao: (s > 0 ? 1 - 0.3 * hollow : 1) * lerp(0.75, 1, smooth(0, 0.3, t)) };
  }, { wrap: true, flip: true });
}

// ---------- body plan ----------
/**
 * Four legs. Each spec: { j: [top, mid, ankle], r: [r0, r1, r2], paw: [w, h, l], toes, thigh, via, k }.
 * Call inside S.both. Front legs are masked with `mLeg`, hind legs with `mHind`.
 */
export function legs(S, front, hind) {
  const one = (L, pre, mask) => {
    const [a, b, c] = L.j, [r0, r1, r2] = L.r, [pw, ph, pl] = L.paw;
    const up = pre + 'UpL', lo = pre + 'LoL', ft = pre + 'PawL';
    S.bone(up, pre === 'f' ? 'chest' : 'hips', a); S.bone(lo, up, b); S.bone(ft, lo, c);
    S.with({ color: mask, group: 'leg' }, () => {
      S.limb(add(a, [-0.02, 0.03, 0]), b, r0, r1, { bone: up, k: L.k ?? 0.04 });
      if (L.thigh) S.ball(L.thigh[0], L.thigh[1], { bone: up, k: L.k ?? 0.035, rot: L.thigh[2] });
      if (L.via) { S.limb(a, L.via[0], r0, L.via[1], { bone: up, k: 0.03 }); S.limb(L.via[0], b, L.via[1], r1, { bone: up, k: 0.025 }); }
      S.limb(b, c, r1, r2, { bone: lo, k: 0.02 });
      S.with({ bone: ft }, () => {
        const pc = [c[0], ph * 0.85, c[2] + pl * 0.3];
        S.limb(c, [c[0], ph, c[2] + pl * 0.1], r2, r2 * 1.02, { k: 0.02 });
        S.ball(pc, [pw, ph, pl], { k: 0.025 });
        const n = L.toes ?? 3;
        for (let i = 0; i < n; i++) {
          const u = n > 1 ? (i / (n - 1)) * 2 - 1 : 0, tr = (pw / n) * 1.25;
          S.ball([pc[0] + u * pw * 0.62, tr * 0.95, pc[2] + pl * (0.72 - 0.18 * Math.abs(u))], [tr, tr * 1.15, tr * 1.35], { k: 0.008 });
        }
      });
    });
  };
  one(front, 'f', 'mLeg'); one(hind, 'h', 'mHind');
}
/** Positions of the toe tips of a leg spec. */
export function toeTips(L) {
  const c = L.j[2], [pw, , pl] = L.paw, n = L.toes ?? 3, out = [];
  for (let i = 0; i < n; i++) {
    const u = n > 1 ? (i / (n - 1)) * 2 - 1 : 0, tr = (pw / n) * 1.25;
    out.push({ p: [c[0] + u * pw * 0.62, tr * 0.8, c[2] + pl * 0.3 + pl * (0.72 - 0.18 * Math.abs(u)) + tr * 1.05], r: tr, u });
  }
  return out;
}

// ---------- GLSL ----------
const HEAD = /* glsl */`
// Jagged fur edge offset for a coordinate x (in teeth). Returns 0..1.
float aJag(float x, float seed){
  float i = floor(x), u = fract(x), h = fHash(vec2(i, seed)), h2 = fHash(vec2(i, seed + 7.));
  float pk = .3 + .4 * h2, z = u < pk ? u / pk : (1. - u) / (1. - pk);
  return pow(z, 1.3) * (.55 + .45 * h);
}
// Seamless version around a circle: ang in radians, n teeth.
float aJagR(float ang, float n, float seed){ return aJag(mod(floor((ang / 6.2831853 + .5) * n), n) + fract((ang / 6.2831853 + .5) * n), seed); }
// Tiger stripe from a to b, bowed sideways by bow, with a frayed tip.
float aStripe(vec2 p, vec2 a, vec2 b, float w, float bow, float seed){
  vec2 ba = b - a; float L = length(ba); vec2 d = ba / L, nn = vec2(-d.y, d.x);
  vec2 r = p - a; float x = dot(r, d) / L, y = dot(r, nn);
  float xc = clamp(x, 0., 1.);
  y -= bow * 4. * xc * (1. - xc);
  float hw = w * (1. - .55 * xc * xc);
  float fray = aJag(y / w * 2.2 + seed, seed);
  float tip = (x - 1. + .32 * (1. - fray) * (.6 + .4 * abs(y) / w)) * L;
  return max(max(abs(y) - hw, tip), -x * L);
}
// Coordinates around a limb: x = angle from the front toward the outside, y = distance along.
vec2 aLimb(vec3 p, vec3 a, vec3 b){
  vec3 ax = normalize(b - a), fw = normalize(cross(ax, vec3(1., 0., 0.))), sd = cross(fw, ax);
  vec3 d = p - a; return vec2(atan(dot(d, sd), dot(d, fw) + 1e-6), dot(d, ax));
}
// Distance to the spiral groove of a curled tail bulb (see curl()).
float aSpiral(vec2 q){
  float r = length(q), a = fract(atan(-q.y, -q.x + 1e-6) / 6.2831853);
  float d = 1.;
  for (int k = 0; k < 2; k++) {
    float tt = a + float(k), tc = clamp(tt, .12, 1.45);
    float ang = tc * 6.2831853, rr = .95 - .55 * tc;
    d = min(d, length(q - rr * vec2(-cos(ang), -sin(ang))));
  }
  return d;
}
float aEll3(vec3 p, vec3 c, vec3 r){ return (length((p - c) / r) - 1.) * min(r.x, min(r.y, r.z)); }
`;

/** Shading for the shared part ids. `fur` is a GLSL expression for part 1. */
export const partsGLSL = ({ fur, coat, tail = '', extra = '' }) => /* glsl */`
  float pid = vExt.w;
  if (pid > .5) {
    gSheen = .15;
    if (pid < 1.5) { col = ${fur}; col *= mix(.95, 1.03, smoothstep(.2, 1., vExt.y)); }
    else if (pid < 2.5) { col = mix(${coat}, mix(uPal2[3], uPal[3], smoothstep(.1, .8, vExt.y)), cFill(vExt.z)); }
    else if (pid < 3.5) {
      col = mix(uPal2[5], uPal[5], smoothstep(-.6, .8, vExt.y)); gSheen = 1.; gSpec = .25;
      col = mix(col, vec3(.9), cFill(cEll(vExt.xy - vec2(.3, .45), vec2(.28, .16))) * step(0., vExt.z) * .55);
    }
    else if (pid < 4.5) { col = mix(uPal2[4] * .85, uPal[4], smoothstep(0., .7, vExt.y)); gSheen = .8; }
    else if (pid < 5.5) { col = ${fur}; ${tail} }
    else if (pid > 9.5) { col = mix(${fur}, uLine, cFill((vExt.z - .12) * .05) * smoothstep(.0, .25, vExt.y) * .85); }
    else if (pid > 8.5) { col = uTongue * mix(.8, 1.05, smoothstep(-.5, .8, vExt.y)); gIn = .8; }
    else if (pid > 7.5) { col = mix(uMouth * .5, uMouth * 1.15, smoothstep(0., .8, vExt.y)); gIn = .8; }
    ${extra}
  }`;

// ---------- faces ----------
/** Decal frame on the surface, matching canineEyes. Returns GLSL declaring vec2 `name` and float `name`D. */
export function decal(F, name, from, dir, front = 0.25) {
  const at = F.out(from, dir), n = norm(mix(norm(F.n(at)), [0, 0, 1], front)), R = norm(cross([0, 1, 0], n)), U = cross(n, R);
  return `vec3 ${name}_ = q - ${v3(at)}; vec2 ${name} = vec2(dot(${name}_, ${v3(R)}), dot(${name}_, ${v3(U)})); float ${name}D = dot(${name}_, ${v3(n)});`;
}

/**
 * Canine eye. o: { from, dir, w, h, tilt, kind: 'dog' | 'fierce' | 'bead' | 'fox', color, color2, color3, iris, look, line }
 */
export function canineEyes(S, F, o) {
  const s = Math.min(o.w, o.h), big = Math.max(o.w, o.h);
  const look = o.look || [-0.3, -0.05], ir = o.iris || [0.5, 1.05];
  let shape, fill, extra = '';
  if (o.kind === 'bead') {
    shape = `vec2 ee = e; ee.x *= 1. + .12 * (e.y / er.y); shape = cEll(ee, er);`;
    fill = `float gy = e.y / er.y;
      ec = mix(uIris2, uIris, smoothstep(-.95, -.1, gy)); ec = mix(ec, uIris3, smoothstep(-.1, .7, gy));
      vec2 gp = vec2(ip.x * side, ip.y);
      gl = max(cFill(cEll(gp - vec2(er.x * .3, er.y * .38), vec2(er.x * .3, er.y * .27))), cFill(length(gp - vec2(-er.x * .35, -er.y * .45)) - er.x * .12) * .8);`;
  } else if (o.kind === 'fox') {
    shape = `float lens = fSmax(cEll(e - vec2(0., -er.y * .9), vec2(er.x * 1.25, er.y * 1.9)), cEll(e - vec2(er.x * .1, er.y * 1.1), vec2(er.x * 1.3, er.y * 2.)), er.y * .2);
      shape = max(lens, cEll(e, er * vec2(1.1, 1.3)));`;
    fill = `vec2 ic = ip - er * ${v2(look[0], look[1])}; vec2 ir = vec2(er.x * ${f(ir[0])}, er.y * ${f(ir[1])});
      float id = cEll(ic, ir), gy = ic.y / ir.y;
      vec3 icol = mix(uIris2, uIris, smoothstep(-.9, -.1, gy)); icol = mix(icol, uIris3, smoothstep(0., .8, gy));
      icol = mix(icol, uIris3 * .4, smoothstep(-S_ * .25, 0., id));
      ec = mix(uWhite, icol, cFill(id));
      ec = mix(ec, uIris3 * .2, cFill(cEll(ic, ir * vec2(.28, .75) * uEye2.w)));
      vec2 gp = vec2(ic.x * side, ic.y);
      gl = cFill(length(gp - vec2(ir.x * .4, ir.y * .35)) - ir.x * .26);`;
    extra = `col = mix(col, ink, cFill(fStroke(e, er * vec2(.6, .55), er * vec2(1.3, .75), ${f(s * 0.16)}, ${f(s * 0.04)})) * vis);`;
  } else {
    const fierce = o.kind === 'fierce';
    // flat lower lid sitting on the muzzle, arched upper lid sloping down toward the nose
    shape = fierce
      ? `float tri = cTri(e, er * vec2(-1., -.55), er * vec2(.95, -.45), er * vec2(.75, .95)) - er.y * .18;
         shape = fSmax(tri, cEll(e - er * vec2(.2, -.2), er * vec2(1.35, 1.25)), er.y * .25);
         shape = max(shape, -e.y - er.y * .62);`
      : `float body = cEll(e - er * vec2(.05, -.3), er * vec2(1., 1.3));
         float lid = dot(e, normalize(vec2(-.35, 1.))) - er.y * .8;
         shape = fSmax(body, lid, er.y * .35);
         shape = fSmax(shape, -e.y - er.y * (.62 - .1 * (e.x / er.x)), er.y * .15);`;
    fill = `ec = mix(uWhite, uWhite * vec3(.72, .72, .85), smoothstep(-er.y * .5, 0., shape) * step(0., e.y) * .4);
      vec2 ic = ip - er * ${v2(look[0], look[1])}; vec2 ir = vec2(er.x * ${f(ir[0])}, er.y * ${f(ir[1])});
      float id = cEll(ic, ir), gy = ic.y / ir.y;
      vec3 icol = mix(uIris2, uIris, smoothstep(-.9, -.2, gy)); icol = mix(icol, uIris3, smoothstep(-.1, .6, gy));
      ec = mix(ec, icol, cFill(id));
      vec2 gp = vec2(ic.x * side, ic.y);
      gl = cFill(length(gp - vec2(ir.x * .3, ir.y * ${f(o.glintY ?? 0.3)})) - ir.x * .3);`;
    if (fierce) extra = `col = mix(col, ink, cFill(fStroke(e, er * vec2(-1.15, -.5), er * vec2(.95, 1.2) - vec2(0., angry * er.y * .15), ${f(s * 0.06)}, ${f(s * 0.16)})) * vis);`;
  }
  fill = `float S_ = ${f(s)};\n` + fill;
  return eyes(S, F, {
    from: o.from, dir: o.dir, front: o.front ?? 0.25, w: o.w, h: o.h, tilt: o.tilt || 0, depth: big * 1.2,
    color: o.color, color2: o.color2, color3: o.color3,
    line: o.line ?? s * 0.11, lineLo: 0.55, anger: o.anger ?? 0.6,
    closedW: o.closedW ?? Math.min(o.w, big) * 0.85, closedT: Math.max(s * 0.13, 0.003), closeY: -o.h * 0.15,
    blushAt: o.blushAt,
    shape, fill, extra,
  });
}

/**
 * Mouth wrapped around a muzzle. o: { at, axis (z of the wrap axis), w, open, smile, cat, fangs, line, round, curve, philtrum }
 */
export function canineMouth(S, o) {
  const R = o.at[2] - o.axis, sm = o.smile ?? 0.012, cat = o.cat ?? 0;
  const fangs = o.fangs ? `{ float fx = (abs(m.x) / MW - ${f(o.fangs)}) * MW; float fh = MO * .42 * min(op, 1.);
      float fd = cTri(vec2(fx, s - hi), vec2(-fh * .38, .004), vec2(fh * .38, .004), vec2(0., -fh));
      inner = mix(inner, vec3(.96, .94, .9), cFill(fd)); }` : '';
  return mouth(S, {
    at: o.at, w: o.w, open: o.open, rest: 0, line: o.line, round: o.round ?? 0.7, lift: 0.12,
    inside: 0x8c2a30, tongue: 0xf08a88, lineA: 0.92,
    coords: `float ma = atan(p.x, p.z - ${f(o.axis)} + 1e-6); m = vec2(ma * ${f(R)}, p.y - ${f(o.at[1])}); gate = step(${f(o.axis)}, p.z) * step(${f(o.at[1] - o.open * 1.8 - 0.03)}, p.y);`,
    curve: `${f(sm)} * t * t * (1. - 1.2 * uEye.y + .6 * uEye.z)${cat ? ` + ${f(cat)} * (1. - smoothstep(0., .35, t))` : ''}${o.curve ? ' + ' + o.curve : ''}`,
    inner: fangs,
    over: o.philtrum ? `col = mix(col, uLine, cFill(fStroke(m, vec2(0., curve), vec2(0., ${f(o.philtrum)}), ${f(o.line * 0.9)}, ${f(o.line * 0.7)})) * gate * .9);` : '',
  });
}

// ---------- hinged jaw ----------
/**
 * A hinged lower jaw under a sculpted muzzle. The lip line runs forward from `hinge`.
 * o: { hinge, depth, open, fangs, smile, wMax, cut }
 * Call J.carve(S) after sculpting the head, J.build(P) in parts, and pass J to the rig.
 */
export function jaw(o) {
  const [hx, hy, hz] = o.hinge;
  const at = (x, y, z) => [hx + x, hy + y, hz + z];
  let L = 0.15, prof = null;
  const W = (t) => { const x = clamp(t, 0, 1) * (prof.length - 1), i = Math.min(prof.length - 2, Math.floor(x)); return lerp(prof[i], prof[i + 1], x - i); };
  const D = (t) => o.depth * lerp(1.1, 0.75, t) * (t > 0.72 ? 0.25 + 0.75 * Math.sqrt(Math.max(0, 1 - ((t - 0.72) / 0.28) ** 2)) : 1);
  const lip = (t) => (o.smile || 0) * (1 - clamp(t, 0, 1)) ** 2;
  const J = {
    open: o.open,
    carve(S) {
      S.bone('maw', 'head', o.hinge);
      S.on('head');
      const F0 = field(S), probe = 0.012;
      L = F0.out(at(0, probe, 0), [0, 0, 1])[2] - hz - 0.008;
      prof = [];
      for (let i = 0; i <= 12; i++) {
        const t = i / 12, w = F0.out(at(0, probe, Math.min(t, 0.97) * L), [1, 0, 0])[0] * 0.93;
        prof.push(Math.min(w, o.wMax) * (t > 0.8 ? Math.sqrt(Math.max(0, 1 - ((t - 0.8) / 0.2) ** 2)) : 1));
      }
      for (let i = 1; i <= 12; i++) prof[i] = Math.min(prof[i], prof[i - 1] * 1.02);
      J.at = at(0, 0, L * 0.9);
      const from = 0.15, cw = prof[0] * 1.5 + 0.02, ch = o.cut;
      S.carve(() => S.box(at(0, -ch, L * from + L), [cw, ch, L], { round: Math.min(0.015, ch * 0.5) }), 0.012);
      S.with({ color: 'mHead' }, () => S.ball(at(0, -o.depth * 0.7, -L * 0.12), [prof[0] * 1.02, o.depth * 0.95, L * 0.4], { k: 0.03, bone: 'head' }));
    },
    register(S) { S.mouth({ at: J.at, n: [0, 0, 1], none: true, inside: 0x8c2a30, tongue: 0xf08a88 }); },
    build(P) {
      const nu = 14, nv = 12, t0 = -0.3, tuck = 0.006;
      const wt = (t) => { const k = smooth(-0.25, 0.2, t); return k >= 1 ? 'maw' : [['head', 1 - k], ['maw', k]]; };
      P.grid(nu, nv, (u, v) => {
        const t = lerp(t0, 1, v), tc = clamp(t, 0, 1), a = u * Math.PI, c = Math.cos(a), s = Math.sin(a);
        const w = v >= 1 ? 0 : W(tc) * (t < 0 ? 1 + t * 0.8 : 1), d = v >= 1 ? 0 : D(tc);
        const p = at(Math.sign(c) * Math.abs(c) ** 0.85 * w, lip(tc) - s ** 0.8 * d + tuck, t * L);
        return { p, w: wt(t), ext: [c, tc, s, 10], ao: lerp(0.75, 0.97, smooth(0, 0.6, t)) };
      }, { flip: true });
      const cw = (t) => W(t) * 0.88;
      const surf = (bone, y, flip) => P.grid(6, 8, (u, v) => {
        const t = lerp(0, 0.96, v), x = (u * 2 - 1) * cw(t);
        return { p: at(x, lip(t) + y, t * L), w: bone, ext: [u, t, 0, 8], ao: 1 };
      }, { flip });
      surf('maw', tuck - 0.003, true); surf('head', -0.0015, false);
      for (const s of [-1, 1]) P.grid(4, 6, (u, v) => {
        // cheek webbing bows back toward the hinge between the lips
        const bow = Math.sin(u * Math.PI), t = lerp(0, 0.5 * (1 - 0.45 * bow), v), x = s * cw(t) * (0.98 - 0.12 * bow);
        return { p: at(x, lip(t) + lerp(tuck - 0.005, 0.006, u), t * L), w: u <= 0 ? 'maw' : u >= 1 ? 'head' : [['head', u], ['maw', 1 - u]], ext: [u, t, 1, 8], ao: 1 };
      }, { flip: s < 0 });
      P.grid(4, 1, (u, v) => ({ p: at((u * 2 - 1) * cw(0.02), v ? 0.006 : tuck - 0.005, 0.02 * L), w: v ? 'head' : 'maw', ext: [u, 0, 1, 8] }));
      blob(P, at(0, tuck - 0.002, L * 0.5), [W(0.6) * 0.66, Math.min(0.014, o.depth * 0.28), L * 0.38], { w: 'maw', part: 9, nu: 10, nv: 6 });
      if (o.fangs) for (const s of [-1, 1]) {
        const t = 0.7, x = s * W(t) * 0.7, fl = o.fangs;
        const fo = { n: [0, 0, 1], flat: 1, part: 4, nu: 6, nv: 4, ao0: 0.9, nb: 0, base: 1, full: 0.05 };
        tuft(P, at(x, lip(t) + 0.008, t * L), at(x, lip(t) - fl * 0.5, t * L + fl * 0.05), at(x, lip(t) - fl, t * L - fl * 0.08), fl * 0.36, { ...fo, w: 'head' });
        const t2 = t - 0.13, x2 = s * W(t2) * 0.68;
        tuft(P, at(x2, lip(t2) - 0.004, t2 * L), at(x2, lip(t2) + fl * 0.35, t2 * L), at(x2, lip(t2) + fl * 0.65, t2 * L), fl * 0.28, { ...fo, w: 'maw', nv: 3 });
      }
    },
  };
  return J;
}

// ---------- animation ----------
const zero = (base) => Object.fromEntries(Object.keys(base).map((k) => [k, 0]));
const over = (base, o) => ({ ...zero(base), ...o });

/**
 * Quadruped clips. Channels: aux rears up, aux2 flares tails and mane, jaw frees the legs,
 * fold curls the tails around the body, flap lowers the chest, beat shakes the fur.
 */
export function quadAnim(o = {}) {
  const k = o.k ?? 1, hop = o.hop ?? 1, wagK = o.wagK ?? 1;
  const crouch = { hy: -0.05 * k, lean: 0.12, hp: 0.05, sq: 0.06, ear: -0.5, aux2: -0.3 };
  const roar = { aux: 0.35, lean: -0.15, hp: -0.4, sq: -0.05, mouth: 1.15, angry: 0.8, ear: 0.5, aux2: 1, tLift: 0.5, wag: 1 * wagK, fy: 0.04 * k };
  const wind = { hz: -0.07 * k, hy: -0.05 * k, lean: 0.08, hp: 0.05, sq: 0.07, angry: 1, mouth: 0.35, ear: -0.7, aux2: -0.4, tLift: 0.3 };
  const strike = { hz: 0.14 * k, z: 0.06, y: 0.1 * hop, lean: 0.1, hp: -0.18, sq: -0.07, angry: 1, mouth: 1.25, ear: -0.9, aux2: 1, fz: 0.1 * k, fy: 0.08 * k, bz: -0.08 * k, by: 0.04 * k, tLift: -0.2 };
  const bite = { z: 0.06, hz: 0.13 * k, hy: -0.035 * k, lean: 0.12, hp: 0.1, sq: 0.05, angry: 1, mouth: 0, ear: -0.5, aux2: 0.6, fz: 0.1 * k, tLift: 0.3 };
  const inhale = { hz: -0.06 * k, hy: -0.03 * k, aux: 0.2, lean: -0.15, hp: -0.25, sq: 0.05, angry: 0.8, mouth: 0.25, ear: -0.4, glow: 0.5, aux2: 0.8, tLift: 0.4 };
  const exhale = { hz: 0.07 * k, hy: -0.035 * k, lean: 0.12, hp: -0.25, sq: -0.04, angry: 1, mouth: 1.25, ear: -0.8, glow: 0.7, shake: 0.5, aux2: 1, fzL: 0.07 * k, fzR: -0.02, bz: -0.04 * k, tLift: 0.3 };
  const hit = { z: -0.08, hz: -0.05 * k, aux: 0.25, lean: -0.2, hp: -0.3, hr: 0.18, hyaw: 0.25, sq: 0.08, hurt: 1, mouth: 0.8, ear: -1, aux2: -0.6, tLift: -0.3 };
  const cheer = { y: 0.16 * hop, sq: -0.07, aux: 0.3, hp: -0.25, happy: 1, mouth: 0.9, blush: 1, fy: 0.06 * k, by: 0.05 * k, ear: 0.7, wag: 1.6 * wagK, tLift: 0.5, aux2: 1 };
  const land = { hy: -0.05 * k, sq: 0.1, happy: 1, mouth: 0.6, blush: 1, ear: -0.3, wag: 1.6 * wagK, tLift: 0.4, aux2: 0.3 };
  const ko = { down: 1, blink: 1, mouth: 0.35, ear: -0.8, hp: 0.1, jaw: 1, aux2: -0.5 };
  const guard = { hy: -0.06 * k, hz: -0.03 * k, lean: 0.12, hp: 0.22, sq: 0.06, angry: 0.9, blink: 0.25, ear: -1, fold: 1, aux2: -0.5, fx: 0.02 };
  const charge = { hy: -0.06 * k, lean: 0.14, hp: -0.1, sq: 0.06, angry: 1, ear: -0.5, aux2: 1, tLift: 0.6, fx: 0.025, beat: 1 };
  const growl = { flap: 0.8, hz: 0.03 * k, hp: -0.3, angry: 1, mouth: 0.7, ear: -0.5, shake: 0.4, fz: 0.06 * k, tLift: 0.6, aux2: 1, wag: 0.5 };
  const spec = {
    intro: [1.5, [[0, { ...crouch, sq: 0.14, blink: 1 }], [0.14, { ...crouch, angry: 0.5 }], [0.28, { y: 0.12 * hop, sq: -0.08, aux: 0.3, hp: -0.2, mouth: 0.7, angry: 0.6, fy: 0.06 * k, by: 0.04 * k, ear: 0.5, aux2: 0.6 }, 'out'], [0.4, { ...crouch, angry: 0.8 }, 'in'], [0.55, { ...roar, shake: 0.6, glow: 0.8 }, 'back'], [0.82, { ...roar, shake: 0.3, glow: 0.5 }], [1, {}]]],
    attack: [0.8, [[0, {}], [0.28, wind, 'out'], [0.42, strike, 'snap'], [0.5, { ...strike, y: 0.07 * hop }, 'lin'], [0.58, bite, 'snap'], [0.76, { ...bite, hp: 0.05 }], [1, {}]]],
    shoot: [1.0, [[0, {}], [0.3, inhale, 'out'], [0.42, exhale, 'snap'], [0.8, { ...exhale, hz: 0.05 * k, shake: 0.35 }], [1, {}]]],
    charge: [1.1, [[0, {}], [0.25, { ...charge, glow: 0.5, shake: 0.4, aux2: 0.6 }, 'out'], [0.8, { ...charge, hy: -0.07 * k, mouth: 0.5, glow: 1, shake: 1 }], [1, {}]]],
    hit: [0.6, [[0, { ...hit, sq: 0.12 }], [0.2, hit, 'out'], [0.55, { hz: -0.02, lean: 0.08, hp: 0.1, angry: 0.6, blink: 0.4 }], [1, {}]]],
    faint: [1.2, [[0, hit], [0.22, { ...hit, hurt: 0.6, blink: 0.5, roll: 0.05 }, 'out'], [0.45, { hy: -0.08 * k, hp: 0.35, blink: 0.8, down: 0.2, jaw: 0.2, ear: -0.6, roll: -0.05 }], [0.75, ko, 'in'], [0.86, { ...ko, y: 0.025 }, 'out'], [1, ko]]],
    guard: [1.0, [[0, {}], [0.2, { ...guard, glow: 0.4 }, 'back'], [0.78, guard], [1, {}]]],
    happy: [1.4, [[0, {}], [0.12, land, 'out'], [0.3, cheer, 'out'], [0.46, land, 'in'], [0.64, { ...cheer, hr: 0.25 }, 'out'], [0.8, land, 'in'], [1, {}]]],
    taunt: [1.2, [[0, {}], [0.2, growl, 'back'], [0.4, { ...growl, hr: 0.12, mouth: 1.1 }], [0.55, { ...growl, hr: -0.1, mouth: 0.4 }], [0.7, { ...growl, hr: 0.1, mouth: 1.1 }], [0.85, { ...growl, mouth: 0.5 }], [1, {}]]],
  };
  const poses = { crouch, roar, wind, strike, bite, inhale, exhale, hit, cheer, land, ko, guard, charge, growl };
  Object.assign(spec, o.clips(poses));
  const bow = { flap: 1, fz: 0.1 * k, hp: -0.35, tLift: 0.6, wag: 1.2 * wagK, mouth: 0.6 };
  return {
    plan: 'quad', fall: 'none', headAmp: 0.8, stride: 0, lift: 0, cadence: o.cadence ?? 11, waddle: 0.02, squash: 0.7, energy: o.energy ?? 1, breath: o.breath ?? 3,
    idle: o.idle || {},
    battle: over(BATTLE, { hy: -0.025 * k, lean: 0.08, hp: -0.08, fzL: 0.05 * k, fzR: -0.04 * k, angry: 0.5, ear: -0.2, tLift: 0.25, wag: 0.3 * wagK, aux2: 0.3, mouth: 0.15, ...o.battle }),
    windup: over(WINDUP, { ...wind, hz: -0.05 * k, hy: -0.04 * k }),
    strike: over(STRIKE, { hz: 0.1 * k, hy: -0.02, lean: 0.12, hp: -0.15, sq: -0.05, angry: 1, mouth: 1.1, ear: -0.7, aux2: 0.8, fzL: 0.06 * k }),
    ...clipSet(spec),
    fidgets: [...o.fidgets,
      // play bow and stretch
      clip(2.6, [[0, {}], [0.25, { ...bow, blink: 1, mouth: 1 }], [0.5, { ...bow, blink: 1, mouth: 1.1, shake: 0.2 }], [0.65, { ...bow, happy: 1, mouth: 0.6 }], [0.82, { ...bow, happy: 1, mouth: 0.6 }], [1, {}]]),
      // curious head tilt
      clip(2.4, [[0, {}], [0.18, { hr: 0.4, hyaw: 0.25, wide: 1, ear: 0.7, wag: 0.5 }, 'back'], [0.48, { hr: 0.4, hyaw: 0.25, ear: 0.6, wag: 0.5 }], [0.62, { hr: -0.35, hyaw: -0.2, ear: 0.5 }, 'back'], [0.85, { hr: -0.35, hyaw: -0.2 }], [1, {}]]),
      // sniff the ground
      clip(2.8, [[0, {}], [0.2, { flap: 0.5, hp: 0.5, hyaw: 0.3 }], [0.3, { flap: 0.5, hp: 0.42, hyaw: 0.3 }], [0.4, { flap: 0.5, hp: 0.52, hyaw: 0.1 }], [0.55, { flap: 0.5, hp: 0.45, hyaw: -0.3 }], [0.65, { flap: 0.5, hp: 0.53, hyaw: -0.3 }], [0.8, { hp: -0.15, ear: 0.6 }], [1, {}]]),
      // shake out the coat
      clip(1.3, [[0, {}], [0.15, { hr: 0.3, side: 0.12, blink: 1, ear: 0.8, wag: 1.5, beat: 1 }], [0.3, { hr: -0.3, side: -0.12, blink: 1, ear: -0.8, wag: 1.5, beat: 1 }], [0.45, { hr: 0.28, side: 0.1, blink: 1, ear: 0.7, wag: 1.5, beat: 1 }], [0.6, { hr: -0.2, side: -0.07, blink: 1, ear: -0.5, wag: 1 }], [0.78, { hr: 0.08, happy: 0.8 }], [1, {}]]),
    ],  };
}

const _q = new THREE.Quaternion(), _v2 = new THREE.Vector3(), _ax = new THREE.Vector3();

/** Rotate bone b about a model-space axis by angle a (on top of its current rotation). */
function turn(b, axis, a) { _q.setFromAxisAngle(_ax.set(axis[0], axis[1], axis[2]), a); b.quaternion.premultiply(_q); }

/**
 * Per-instance quadruped rig. cfg: { center, stride, lift, gait: 'trot'|'bound',
 * jaw, mane: [names], tails: [{ names, tip, phase, lift, sway, spread, fold, rest }] }
 */
export function quadRig(cfg) {
  return (ctx) => {
    const { B } = ctx;
    const legsI = ['L', 'R'].map((s, i) => ({
      s, sg: i ? -1 : 1,
      f: new Limb(ctx, 'fUp' + s, 'fLo' + s, 'fPaw' + s, [0.1, 0, -1]),
      h: new Limb(ctx, 'hUp' + s, 'hLo' + s, 'hPaw' + s, [0.1, 0, -1]),
    }));
    const tails = cfg.tails.map((T, i) => {
      const bs = T.names.map((n) => B[n]);
      const d = norm(sub(T.tip, bs[0].userData.bind.toArray()));
      let side = cross(d, [0, 1, 0]); side = len(side) < 0.2 ? [1, 0, 0] : norm(side);
      // rotating about `side` by +a lifts the tip
      return { ...T, bs, d, side, i, sp: new Spring(70 + (i % 3) * 12, 7) };
    });
    const mane = (cfg.mane || []).map((n) => B[n]);
    const sy = new Spring(110, 8), sz = new Spring(110, 8), sx = new Spring(90, 8);
    let py = 0, pz = 0, px = 0, wag = Math.random() * 6, sway = Math.random() * 6;
    const { stride, lift } = cfg, rear = cfg.rear ?? 0.5;
    return (c) => {
      const { o, t, dt, mv, gait } = c;
      const dn = clamp(o.down, 0, 1), live = 1 - dn, free = clamp(o.jaw, 0, 1);
      const y = o.y + o.hy + o.aux * 0.1, z = o.z + o.hz, x = o.twist + o.side + o.hx * 5 + o.hyaw * 0.3;
      if (dt > 0) {
        const vy = clamp((y - py) / dt, -3, 3), vz = clamp((z - pz) / dt, -3, 3), vx = clamp((x - px) / dt, -6, 6);
        sy.v += vy * dt * 30; sz.v += vz * dt * 30; sx.v += vx * dt * 12;
        for (const T of tails) T.sp.v += (vy + vz * 0.7) * dt * 25;
      }
      py = y; pz = z; px = x;
      const ly = clamp(sy.step(0, dt), -0.6, 0.6), lz = clamp(sz.step(0, dt), -0.6, 0.6), lx = clamp(sx.step(0, dt), -0.6, 0.6);
      wag += dt * ((cfg.wagRate ?? 3) + Math.max(0, o.wag) * 7 + mv * 4); sway += dt * ((cfg.swayRate ?? 1.6) + mv * 2.5 + Math.max(0, o.wag) * 1.5);

      // body
      const bound = cfg.gait === 'bound';
      const g = Math.sin(gait), gc = Math.cos(gait);
      const bow = o.flap, up = o.aux;
      B.hips.position.y += (bound ? 0.01 + 0.025 * g : 0.012 * Math.abs(gc)) * mv - 0.01 * mv;
      B.hips.rotation.x = o.lean * 0.2 - up * rear + bow * 0.22 + (bound ? gc * 0.07 : gc * 0.015) * mv;
      B.hips.rotation.y = o.twist * 0.3 + (bound ? 0 : g * 0.04 * mv);
      B.hips.rotation.z = o.side * 0.5 + gc * 0.03 * mv;
      B.hips.position.y += up * 0.04 + bow * 0.01;
      if (B.spine) { B.spine.rotation.set(o.lean * 0.2 + bow * 0.05, o.twist * 0.3, o.side * 0.3); }
      B.chest.rotation.set(o.lean * 0.2 + (bound ? -gc * 0.05 * mv : 0), o.twist * 0.3 - (bound ? 0 : g * 0.06 * mv), o.side * 0.3);
      if (B.neck) B.neck.rotation.set(o.lean * 0.6 + o.hp * 0.25 - bow * 0.1, o.hyaw * 0.3 + o.twist * 0.2, o.hr * 0.2);
      B.head.rotation.x += up * rear * 0.6 - (bound ? gc * 0.05 * mv : 0) - 0.3 * o.lean;
      if (cfg.jaw) B.maw.rotation.x = clamp(o.mouth, 0, 1.3) * cfg.jaw.open;

      // legs
      legsI.forEach((L, i) => {
        const ph = bound ? i * 0.6 : i * Math.PI, ph2 = bound ? Math.PI + i * 0.5 : Math.PI + i * Math.PI;
        const [fs, fl] = stepCycle(gait + ph, 0.55), [hs, hl] = stepCycle(gait + ph2, 0.55);
        rot(L.f.up, L.sg, -0.35 - i * 0.15, 0, 0.08); rot(L.f.lo, L.sg, 0.25, 0, 0); rot(L.f.end, L.sg, 0.5, 0, 0);
        rot(L.h.up, L.sg, 0.3 - i * 0.15, 0, 0.08); rot(L.h.lo, L.sg, 0.1, 0, 0); rot(L.h.end, L.sg, 0.5, 0, 0);
        const fy = Math.max(0, o['fy' + L.s]) + fl * lift * mv + Math.max(0, up - 0.2) * 0.25;
        // shoulders give a little and the paws step out so the forelegs stay fairly straight in a crouch
        boneAt(c, L.f.up, null, _v2);
        const sink = Math.max(0, L.f.up.userData.bind.y - _v2.y) * (1 - free);
        L.f.up.position.y += Math.min(0.04, sink * (cfg.give ?? 0.4));
        const follow = Math.max(0, _v2.z - L.f.up.userData.bind.z) * 0.25 * (1 - free);
        L.f.place(o.fx + sink * 0.3, fy, o['fz' + L.s] + fs * stride * mv + up * 0.06 + sink * (cfg.reach ?? 0.8) + follow, Math.min(0.9, fl * 0.5 * mv + fy * 4), 0, 0, free);
        const hy = Math.max(0, o.by) + hl * lift * 0.85 * mv;
        L.h.place(o.fx * 0.6, hy, o.bz + hs * stride * mv, Math.min(0.8, hl * 0.4 * mv + hy * 4), 0, 0, free);
      });

      // ears
      legsI.forEach((L, i) => {
        const e = B['ear' + L.s]; if (!e) return;
        const tw = pulse(t, 3.3 + i * 1.1, 0.2, i * 1.7) + 0.6 * pulse(t, 3.3 + i * 1.1, 0.18, i * 1.7 - 0.26);
        const ear = clamp(o.ear, -1.2, 1.2);
        const back = -Math.min(ear, 0) * 0.45 - Math.max(ear, 0) * 0.1 + lz * 0.4 + mv * 0.15;
        const drop = -ear * 0.18 + ly * 0.4 + tw * 0.22 + Math.sin(t * 1.7 + i) * 0.02 + gc * 0.05 * mv;
        rot(e, L.sg, -back, back * 0.5, -drop, 'YZX');
      });

      // mane and crest
      const flare = o.aux2, shake = o.beat * Math.sin(t * 40);
      mane.forEach((b, i) => {
        const a = cfg.maneAmp ?? 1;
        b.rotation.set((ly * 0.25 + lz * 0.25 + Math.sin(t * 2.1 + i) * 0.015 - flare * 0.04 + mv * -0.04) * a, lx * 0.2 * a + shake * 0.03, (lx * 0.15 + shake * 0.03) * a);
        b.scale.setScalar(1 + clamp(flare, -1, 1.2) * 0.05 * a * (i ? 0.5 : 1));
      });

      // whole-body fall
      if (dn > 0) {
        pivotAbout(c, cfg.center, 0, 0, dn * 1.4);
        c.pivot.position.x += dn * cfg.center[1] * 0.5;
        B.head.rotation.z += dn * 0.25; if (B.neck) B.neck.rotation.z += dn * 0.15;
      }

      // tails
      for (const T of tails) {
        const n = T.bs.length, a = live, ph = T.phase ?? T.i * 0.9, lag = clamp(T.sp.step(0, dt), -0.6, 0.6);
        const tl = T.lift ?? 1, fold = clamp(o.fold, 0, 1);
        for (let j = 0; j < n; j++) {
          const b = T.bs[j], kk = (j + 1) / n, w = 2 / n;
          const sw = Math.sin(wag - j * 0.8 - ph) * ((cfg.idleWag ?? 0.05) + (cfg.wagAmp ?? 0.16) * o.wag) * (0.6 + kk * 0.6) * a * w;
          const fl = Math.sin(sway - j * 0.7 - ph) * (T.sway ?? 0.04) * a * w;
          const raise = ((o.tLift * 0.3 + (T.flare ?? 0.1) * flare) * tl - lag * 0.35 - mv * (T.trail ?? 0.12)) * a * w * (j === 0 ? 1.3 : 0.8);
          b.quaternion.identity();
          turn(b, T.side, raise + fl + (T.foldLift || 0) * fold * w);
          turn(b, [0, 1, 0], sw + (o.tCurl * 0.5 + (T.fold ?? 0.5) * fold) * w * live - lx * 0.2 * a * w);
          if (T.spread && j === 0) turn(b, [0, 0, 1], T.spread * flare * live);
        }
        if (dn > 0) layTail(c, T.bs[0], T.tip, T.rest, dn);
      }
    };
  };
}

// ---------- embers ----------
const EMBER_VS = /* glsl */`
attribute vec3 aCorner; attribute vec4 aSeed; attribute vec3 aAt;
uniform vec4 uF; // time, amount, size, rise
varying vec2 vQ; varying float vL; varying float vA;
void main(){
  float S = length(modelMatrix[0].xyz);
  float ph = uF.x * (.7 + aSeed.x * .6) + aSeed.y * 7.; float life = fract(ph), cyc = floor(ph);
  float h1 = hdHash(vec2(cyc, aSeed.z * 91.)), h2 = hdHash(vec2(aSeed.w * 57., cyc));
  vec3 c = aAt + vec3((h1 - .5) * .16 + sin(life * 6. + aSeed.z * 9.) * .04, life * uF.w * (.6 + .6 * h2), (h2 - .5) * .16 - life * .08);
  float on = smoothstep(aSeed.w * .8, aSeed.w * .8 + .2, uF.y);
  float sz = uF.z * (.6 + .8 * aSeed.x) * sin(life * 3.14159) * on;
  vec4 mv = viewMatrix * modelMatrix * vec4(c, 1.);
  mv.xy += aCorner.xy * vec2(.8, 1.25) * sz * S;
  vQ = aCorner.xy; vL = life; vA = on;
  gl_Position = projectionMatrix * mv;
}`;
const EMBER_FS = /* glsl */`
uniform vec3 uC0; uniform vec3 uC1; uniform float uFade;
varying vec2 vQ; varying float vL; varying float vA;
void main(){
  float r = length(vQ);
  float core = 1. - smoothstep(.25, .45, r), halo = 1. - smoothstep(.2, 1., r);
  vec3 c = mix(uC0, uC1, core * (1. - vL * .6));
  float a = max(core, halo * halo * .6) * vA * uFade;
  gl_FragColor = vec4(c * a, a * .7);
}`;

/** Rising embers around a list of anchor points, in one draw call. */
function embers({ at, n, size, rise, c0 = [1.6, 0.32, 0.03], c1 = [2.2, 1.3, 0.3] }) {
  n = Math.max(6, Math.round(n * QUALITY.k));
  const R = rng(7), corner = [], seed = [], pos = [], idx = [];
  for (let i = 0; i < n; i++) {
    const s = [R(), R(), R(), (i + 0.5) / n], A = at[i % at.length];
    for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { corner.push(x, y, 0); seed.push(...s); pos.push(...A); }
    idx.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3);
  }
  const g = new THREE.BufferGeometry();
  // Zeroed positions keep the cards invisible when another material is substituted.
  g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(corner.length), 3));
  g.setAttribute('aCorner', new THREE.Float32BufferAttribute(corner, 3));
  g.setAttribute('aSeed', new THREE.Float32BufferAttribute(seed, 4));
  g.setAttribute('aAt', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.boundingBox = new THREE.Box3(new THREE.Vector3(), new THREE.Vector3()); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 0.01);
  const u = { uF: { value: new THREE.Vector4(0, 0, size, rise) }, uC0: { value: new THREE.Color().setRGB(...c0) }, uC1: { value: new THREE.Color().setRGB(...c1) }, uFade: { value: 1 } };
  const mat = shader({ uniforms: u, vertexShader: EMBER_VS, fragmentShader: EMBER_FS, transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor });
  const mesh = new THREE.Mesh(g, mat); mesh.frustumCulled = false; mesh.raycast = () => {}; mesh.renderOrder = 8; mesh.visible = false;
  return { mesh, u, dispose() { g.dispose(); mat.dispose(); } };
}

/** Wrap a species definition. Palette slots are fixed so shared shading works. */
export function canine(def) {
  const C = def.colors, base = def.base;
  const colors = { fur: C.fur, mark: C.mark, ear: C.ear, pale: C.pale ?? 0xfff8ec, nose: C.nose ?? { c: 0x3a3438, c2: 0x1c181c }, mLeg: base, mHind: base, mHead: base };
  let last = null;
  const rig = (ctx) => {
    last = ctx;
    const drive = def.rig(ctx);
      const E = def.embers, fx = (ctx.fx = embers(ctx.shiny && E.shiny ? { ...E, ...E.shiny } : E));
    ctx.bones[0].add(fx.mesh);
    let amt = 0;
    return (c) => {
      drive(c);
      const want = clamp(Math.max(c.o.glow, (E.idle || 0) * c.bat) * (1 - c.o.down), 0, 1);
      amt += (want - amt) * Math.min(1, c.dt * 6);
      fx.u.uF.value.x = c.t; fx.u.uF.value.y = amt; fx.mesh.visible = amt > 0.02;
    };
  };
  const mod = make({
    res: 0.006, floor: 0, skinSoft: 0.025, aoReach: 0.1, smoothSkin: 4, glow: 0xffa040,
    shade: { rim: 0.45, soft: 0.2, ramp: -0.08, shade: 0xfff2ec },
    ...def, colors, glslHead: HEAD + (def.glslHead || ''),
    rig,
  });
  const build = mod.make;
  mod.make = (shiny) => {
    last = null;
    const c = build(shiny);
    if (!c || !last) return c;
    const { fx, mesh } = last; last = null;
    const bb = mesh.geometry.boundingBox;
    c.zoff = ((bb.min.z + bb.max.z) / 2) * c.scale;
    const fl = c.flash, dp = c.dispose;
    c.flash = (col, v) => { fl(col, v); fx.u.uFade.value = v > 1 ? 0 : 1; };
    c.dispose = () => { dp(); fx.dispose(); };
    return c;
  };
  return mod;
}
