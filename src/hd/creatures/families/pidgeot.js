// Shared helpers for the evolved birds (Pidgeot, Fearow), built on the bird family.
// Bake with `node tools/bake/birds.mjs pidgeot fearow`.
import * as THREE from 'three';
import { PART, sat, ss, mix, add, sub, mul, mad, dot, cross, norm, mixv, bez, field, frame, planar, chainW, buildWings, buildBeak, buildFeet, tr, bump, env, flap } from './birds.js';

const { sin, cos, PI, abs, min, max, pow, sqrt, hypot } = Math;
export const cl = (v, a, b) => (v < a ? a : v > b ? b : v);

// ---------------------------------------------------------------------------
// Geometry
// ---------------------------------------------------------------------------
/** Run a family builder with coarser tessellation. */
function lean(G, k, fn) {
  const { feather, tube, surf } = G;
  const cut = (n, lo) => max(lo, Math.round(n * k));
  G.feather = (pl, o) => feather.call(G, pl, { ...o, ns: cut(o.ns || 7, 5), nc: o.part === PART.COVERT ? 2 : o.nc });
  G.tube = (path, rad, o) => tube.call(G, path, rad, { ...o, ns: cut(o.ns || 8, 4), nr: cut(o.nr || 8, 6) });
  G.surf = (rows, cols, f, o) => surf.call(G, cut(rows, 5), cut(cols, 7), f, o);
  try { fn(); } finally { delete G.feather; delete G.tube; delete G.surf; }
}

/** Folding wings fitted to the 'torso' group of the sculpt. */
export function wings(G, W) {
  const tg = G.S.group('torso');
  lean(G, 0.78, () => buildWings(G, { ...W, torso: field(G.S, (p) => p.grp === tg) }));
}

export function feet(G, o) { lean(G, 0.8, () => buildFeet(G, o)); }

/** The mouth lining hangs between the head and the jaw, so no two sibling bones share it. */
function lineMouth(G, from) {
  const beak = G.bi('beak'), head = G.bi('head');
  for (let i = from; i < G.n; i++) if (G.d[i * 4] === PART.MOUTH) for (let k = 0; k < 4; k++) if (G.si[i * 4 + k] === beak) G.si[i * 4 + k] = head;
}
export function beak(G, o) { const n = G.n; buildBeak(G, { ns: 11, nr: 14, ...o }); lineMouth(G, n); }

/**
 * Long beak swept along arbitrary paths. up/lo: path(t). wU, hU, wD, hD: half width and depth at t.
 * Same vertex layout as the family's beak, so the shared beak shading applies.
 */
export function longBeak(G, o) {
  const ns = o.ns || 20, nr = o.nr || 12;
  const frameAt = (path, t) => { const T = norm(sub(path(min(1, t + 0.015)), path(max(0, t - 0.015)))); return { c: path(t), T, N: norm(cross(T, [1, 0, 0])) }; };
  for (const up of [true, false]) {
    const path = up ? o.up : o.lo, W = up ? o.wU : o.wD, D = up ? o.hU : o.hD, rows = up ? ns : Math.round(ns * 0.6);
    const at = (t, a) => {
      const { c, N } = frameAt(path, t), ca = cos(a), sa = sin(a), w = W(t) + 0.0008, h = D(t) + 0.0008, r = max(0, 1 - t);
      const out = up ? sa : -sa, sg = up ? 1 : -1;
      if (out > 0) return mad(add(c, [ca * w * (1 - (o.pinch ?? 0.25) * out), 0, 0]), N, sg * h * pow(out, 0.85));
      return mad(add(c, [ca * w, 0, 0]), N, sg * out * 0.004 * r);
    };
    G.surf(rows + 1, nr + 1, (u, v) => {
      const t = 1 - pow(1 - u, 1.3), a = 2 * PI * v, t0 = cl(t, 0.02, 0.97), sa = sin(a);
      let n = norm(cross(sub(at(t0, a + 0.06), at(t0, a - 0.06)), sub(at(t0 + 0.015, a), at(t0 - 0.015, a))));
      const F = frameAt(path, t0);
      if (dot(n, sub(sub(at(t0, a), F.c), mul(F.N, up ? 0.003 : -0.003))) < 0) n = mul(n, -1);
      return { p: at(t, a), n, part: PART.BEAK, w: up ? 'beak' : 'jaw', ao: mix(0.85, 1, ss(0.05, 0.3, t)), s: t, c: up ? sa : -sa, face: cos(a), ex: up ? 0 : 1 };
    });
  }
  const [g0, g1, l0, l1] = o.gape;
  G.surf(5, 11, (t, v) => {
    const q = mix(-1, 1, v), aq = abs(q), au = mix(g0, g1, aq * aq), al = mix(l0, l1, aq * aq), x = Math.sign(q) * sin((aq * PI) / 2) * 0.75;
    const a = add(o.up(au), [x * o.wU(au), 0.003, 0]), b = add(o.lo(al), [x * o.wD(al), -0.003, 0]);
    return { p: sub(mixv(a, b, t), [0, 0, 0.01 * sin(t * PI)]), n: norm([x, 0, 1]), part: PART.MOUTH, s: t, c: 1 - aq, w: [['head', 1 - t + 1e-3], ['jaw', t + 1e-3]] };
  });
}

/** Ring of short pointed feathers around a thigh. */
export function ruff(G, { at, r, len: L, n = 8, w = 0.03, part = PART.TUFT, ex = 1, bone = 'hips' }) {
  G.both(() => {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * 2 * PI + 0.3, d = [sin(a), 0, cos(a)], side = [cos(a), 0, -sin(a)], l = L * (i % 2 ? 0.85 : 1);
      G.feather((s, c) => ({ p: mad(mad([at[0], at[1] - l * s, at[2]], d, r * mix(1.08, 0.95, s) + 0.012 * sin(s * PI)), side, c), n: norm(add(d, [0, 0.3, 0])) }),
        { part, ns: 4, nc: 2, thick: 0.006, width: (s) => w * pow(max(0, 1 - pow(sat((s - 0.3) / 0.7), 1.5)), 0.9), w: bone, ao0: 0.85, ex });
    }
  });
}

/** Fan of tail feathers on bones tf0..tf(n-1). */
export function tailFan(G, { at, n, spread, drop, splay = 0.1, len: L, w, roll = 0.6, notch = 0, round = 0, bend = -0.06, ns = 8 }) {
  for (let i = 0; i < n; i++) {
    const k = n > 1 ? (i / (n - 1)) * 2 - 1 : 0, ak = abs(k), dir = norm([k * spread, drop - ak * splay, -1]);
    const f = frame(add(at, [k * 0.03, -ak * 0.016, 0.03]), dir, [k * roll, 1, 0]);
    const pl = planar(f, L * (1 - ak * 0.12), bend, 0, 0.3), wid = (s) => mix(w * 0.4, w, ss(0, 0.8, s));
    G.feather((s, c) => {
      const u = sat((s - 0.7) / 0.3), e = min(1, abs(c) / wid(s));
      return pl(s - u * (notch * (1 - e) + round * e * e), c);
    }, { part: PART.TAIL, ns, nc: 4, thick: 0.009, ridge: 0.3, ao0: 0.6, aoEnd: 0.4, ex: (i % 2) * 0.6 + ak * 0.4, map: (u) => u, width: wid, mod: (v, s) => { v.w = chainW(['tail', 'tf' + i], s, 0, 0.3); } });
  }
}

/** Tapered spike from a root along dir, bowed by bend. */
export function spike(G, root, dir, L, W, o = {}) {
  const d = norm(dir), e = mad(root, d, L), m = add(mad(root, d, L * 0.5), o.bend || [0, 0, 0]);
  G.lock((t) => bez(root, m, e, t), { w0: W, flat: 0.45, root: 0.8, peak: 0.25, sharp: 1.15, up: [0, 1, 0], ns: 6, nr: 8, ao0: 0.85, ...o });
}

/**
 * Weights along a polyline of joints in the YZ plane. names[i] owns the stretch after joints[i].
 * Returns (p) => [[name, w], ...] with a soft blend of width `soft` around each joint.
 */
export function spineWeights(joints, names, soft = 0.04) {
  const acc = [0];
  for (let i = 1; i < joints.length; i++) acc.push(acc[i - 1] + hypot(joints[i][1] - joints[i - 1][1], joints[i][2] - joints[i - 1][2]));
  const along = (p) => {
    let best = 1e9, s = 0;
    for (let i = 0; i < joints.length - 1; i++) {
      const a = joints[i], b = joints[i + 1], dy = b[1] - a[1], dz = b[2] - a[2], l2 = dy * dy + dz * dz;
      const raw = ((p[1] - a[1]) * dy + (p[2] - a[2]) * dz) / l2, t = sat(raw), d = hypot(p[1] - a[1] - dy * t, p[2] - a[2] - dz * t);
      if (d < best - 1e-6) { best = d; s = acc[i] + (i === 0 ? min(1, raw) : i === joints.length - 2 ? max(0, raw) : t) * sqrt(l2); }
    }
    return s;
  };
  const f = (p) => {
    const s = along(p), out = [];
    let rest = 1;
    for (let i = names.length - 1; i >= 0; i--) {
      const w = i ? ss(acc[i] - soft, acc[i] + soft, s) : 1;
      if (w * rest > 1e-3) out.push([names[i], w * rest]);
      rest *= 1 - w;
    }
    return out;
  };
  f.along = along; f.acc = acc;
  return f;
}

/** Weights along a path sampled from a spline, given the t of each joint. */
export function pathWeights(names, ts, soft = 0.06) {
  return (t) => {
    const out = []; let rest = 1;
    for (let i = names.length - 1; i >= 0; i--) {
      const w = i ? ss(ts[i - 1] - soft, ts[i - 1] + soft, t) : 1;
      if (w * rest > 1e-3) out.push([names[i], w * rest]);
      rest *= 1 - w;
    }
    return out;
  };
}

/** Frames along a path in the YZ plane: f(t) -> { p, T, N } with N on the outer side. */
export function ribbon(path) {
  return (t) => { const T = norm(sub(path(min(1, t + 0.01)), path(max(0, t - 0.01)))); return { p: path(t), T, N: norm([0, -T[2], T[1]]) }; };
}

// ---------------------------------------------------------------------------
// Rig helpers
// ---------------------------------------------------------------------------
const _q = new THREE.Quaternion(), _e = new THREE.Euler(0, 0, 0, 'YXZ'), _id = new THREE.Quaternion();
/** Undo `share` of the rotation `src` on bone `b`, then add a local offset. */
export function counter(b, inv, share, x, y, z) {
  b.quaternion.slerpQuaternions(_id, inv, share);
  b.quaternion.multiply(_q.setFromEuler(_e.set(x, y, z, 'YXZ')));
}
export function inverse(src, out = new THREE.Quaternion()) { return out.copy(src.quaternion).invert(); }

/** Split the head's turn and reach over a chain of neck bones. */
export function spreadNeck(B, names, P, share) {
  const h = B.head, n = names.length, k = share / n;
  const x = h.rotation.x, y = h.rotation.y, z = h.rotation.z;
  for (const nm of names) { const b = B[nm]; b.rotation.set(x * k, y * k, z * k); b.position.z += (P.hz * share) / n; b.position.y += (P.hy * share) / n; }
  h.rotation.set(x * (1 - share), y * (1 - share), z * (1 - share));
  h.position.z -= P.hz * share; h.position.y -= P.hy * share;
}

// ---------------------------------------------------------------------------
// Performances for large soaring birds
// ---------------------------------------------------------------------------
/** Upright hover with the underside of the wings toward the foe. */
export function soar(P, ph, h, amp, base = 0.45) {
  const f = flap(P, ph, amp * 0.8, base);
  P.open = 1; P.twist = 1.0 - cos(ph * 2 * PI) * 0.2 * amp; P.sweep = -0.05 + cos(ph * 2 * PI) * 0.15 * amp;
  P.y = h - f * 0.025 * amp; P.air = 1; P.fy = 0.07; P.fz = 0.05; P.fpitch = 0.25; P.curl = 0.5; P.fx = 0.02;
  P.pitch = -0.1; P.hpitch += 0.08; P.tfan = 0.9; P.tpitch = -0.3;
  return f;
}

/** Level flight. */
export function glide(Q, S, o = {}) {
  const f = flap(Q, S.flapPh, 0.9, 0.25);
  Object.assign(Q, { open: 1, y: (o.y ?? 0.2) - f * 0.025, air: 1, fy: 0.06, fz: -0.1, fpitch: 1.1, curl: 0.8, pitch: o.pitch ?? 0.6, hpitch: o.hpitch ?? -0.5, squash: 0, tfan: 0.7, tpitch: -0.1, crest: -0.3, roll: 0.06 * sin(S.t * 1.5), x: 0 });
  Q.sweep -= 0.15;
  return f;
}

/** Battle hover with an occasional cry. */
export function hoverBattle(Q, S, o = {}) {
  const t = S.t, f = soar(Q, S.flapPh * 0.8, (o.h ?? 0.12) + 0.025 * sin(t * 1.3), o.amp ?? 0.7);
  Q.roll = 0.04 * sin(t * 1.1); Q.x = 0.025 * sin(t * 1.1);
  Q.anger = 0.8; Q.crest = 0.4 + f * 0.15; Q.fluff = 0.3; Q.squash = 0;
  Q.fkick = 0.025 * sin(t * 2.5); Q.pitch += o.pitch || 0;
  const b = S.burst, j0 = o.jaw || 0;
  Q.jaw = max(j0, 0.9 * bump(0.3, 1.1, b) * (0.8 + 0.2 * sin(b * 30))); Q.y += 0.07 * bump(0, 1.6, b); Q.fL = Q.fR = 0.4 * bump(0.2, 1.2, b);
  return f;
}

export const SOAR_IDLES = {
  scan: { dur: 2.8, fn(P, k) {
    const g = env(k, 0.15, 0.2);
    P.hyaw = tr(k, [[0, 0], [0.18, 0.7], [0.4, 0.7], [0.58, -0.7], [0.8, -0.7], [1, 0]]); P.yaw += P.hyaw * 0.3;
    P.hpitch -= 0.12 * g; P.pitch -= 0.06 * g; P.y += 0.012 * g; P.anger = max(P.anger, 0.6 * g); P.crest += 0.4 * g; P.fluff += 0.3 * g;
  } },
  cry: { dur: 1.8, fn(P, k, t) {
    const g = env(k, 0.2, 0.3), c = bump(0.25, 0.8, k);
    P.pitch -= 0.12 * g; P.hpitch -= 0.35 * g; P.jaw = max(P.jaw, c * (0.8 + 0.2 * sin(t * 35))); P.open = max(P.open, 0.75 * g); P.lift = 0.6; P.twist = 0.6; P.sweep = -0.1;
    P.crest += g; P.tfan += g; P.tpitch += 0.3 * g;
  } },
};

/** Airborne action set. `rate` scales the wingbeat, `h` is the hover height. */
export function soarActions({ rate = 3.2, h = 0.12, reach = 0.8 } = {}) {
  return {
    intro: { dur: 1.6, in: 0, fn(P, k, t) {
      // swoop in from above, flare the wings and cry
      const fall = tr(k, [[0, 1], [0.32, 0, 'o']]), cry = env(ss(0.25, 0.88, k), 0.2, 0.3);
      soar(P, t * rate, h + 0.3 * fall, 1 - 0.6 * cry, 0.45 + 0.25 * cry);
      P.z = -0.35 * fall; P.pitch += 0.5 * fall - 0.15 * cry; P.hpitch = -0.3 * cry - 0.3 * fall;
      P.jaw = max(P.jaw, cry * (0.85 + 0.15 * sin(t * 40))); P.crest = cry; P.crestS = cry; P.anger = 0.8; P.fluff = 0.5 * cry;
      P.fL = P.fR = 0.5 * cry; P.aux = -0.5 * cry;
    } },
    attack: { dur: 0.9, skip: 0.22, fn(P, k, t, o) {
      // climb, then rake with both talons
      const rise = tr(k, [[0, 0], [0.32, 1, 'o'], [0.5, 0, 'i']]), hit = tr(k, [[0.3, 0], [0.48, 1, 'o'], [0.62, 1], [0.95, 0]]);
      const rake = tr(k, [[0.3, 0], [0.45, 1, 'o'], [0.62, 0.3], [0.9, 0]]);
      soar(P, t * rate * 1.4, h + 0.06, 1 - hit * 0.7);
      P.y = h + 0.15 * rise + 0.1 * hit; P.z = (-0.12 * rise + 0.4 * hit) * reach * (o.windup === false ? 0.5 : 1);
      P.pitch = -0.1 - 0.2 * rise - 0.3 * rake + 0.4 * bump(0.5, 0.8, k); P.hpitch = 0.25 * rake - 0.1 * rise;
      P.fL = P.fR = 0.6 * rake; P.fz = 0.1 * rake; P.fy = 0.03; P.curl = -0.3 * rake + 0.8 * bump(0.5, 0.8, k); P.fx = 0.03 * rake;
      P.lift += 0.45 * rise - 0.3 * hit; P.sweep += 0.5 * hit;
      P.jaw = bump(0.25, 0.65, k); P.anger = 1; P.crest = 0.6 * rise - 0.4 * hit; P.tfan = 1;
      P.squash = -0.05 * bump(0.35, 0.55, k);
    } },
    shoot: { dur: 1.0, skip: 0.26, fn(P, k) {
      // two heavy wingbeats drive a gust forward
      const beat = tr(k, [[0.05, 0], [0.28, -1], [0.4, 1, 'o'], [0.52, -0.8], [0.64, 1, 'o'], [0.9, 0]]);
      const vel = tr(k, [[0.05, 0], [0.2, -0.6], [0.28, 0], [0.33, 1], [0.42, 0], [0.47, -0.6], [0.52, 0], [0.57, 1], [0.66, 0]]);
      soar(P, 0, h + 0.05, 0);
      P.lift = 0.4 - beat * 0.45; P.sweep = 0.05 + beat * 0.7; P.twist = 0.9 + beat * 0.3; P.drag = vel * 0.6;
      P.y += 0.04 * beat; P.z = 0.05 * beat; P.pitch = -0.12 + 0.28 * beat; P.hpitch = -0.15 * beat; P.jaw = max(P.jaw, 0.8 * ss(0, 0.6, beat)); P.anger = 1;
      P.tfan = 1; P.tpitch = -0.1 * beat; P.crest = 0.5 - 0.5 * beat; P.fluff = 0.4; P.aux = 0.6 * beat;
    } },
    charge: { dur: 1.2, fn(P, k, t) {
      const g = tr(k, [[0, 0], [0.7, 1], [0.8, 1], [1, 0]]), burst = bump(0.72, 1, k), sh = sin(t * 70) * g;
      soar(P, t * rate, h + 0.06, 0.4);
      P.y = h - 0.05 * g + 0.1 * burst; P.x = sh * 0.005; P.squash = 0.07 * g - 0.05 * burst;
      P.pitch = 0.22 * g - 0.35 * burst; P.hpitch = 0.1 * g - 0.35 * burst;
      P.open = 1 - 0.35 * g + 0.35 * burst; P.lift = 0.2 + sh * 0.08 + burst * 0.8; P.sweep = 0.3 * g - 0.5 * burst; P.twist = 0.6;
      P.fluff = 1.1 * g; P.ruffle = g; P.crest = g + burst; P.crestS = g; P.tfan = g; P.tpitch = 0.3 * g; P.aux = -0.6 * g + burst;
      P.anger = 1; P.blink = 0.35 * g * (1 - burst); P.jaw = max(P.jaw, burst); P.glow = 0.12 * g * (0.7 + 0.3 * sin(t * 25)) + 0.2 * burst;
    } },
    happy: { dur: 1.6, fn(P, k, t) {
      // climb and wheel from side to side
      const g = env(k, 0.2, 0.25);
      soar(P, t * rate * 1.3, 0.25 * g + 0.05, 1);
      P.air = ss(0, 0.15, k) * (1 - ss(0.85, 1, k)); P.open = ss(0, 0.15, k);
      P.yaw = 0.55 * sin(k * 2 * PI) * g; P.roll = -0.22 * cos(k * 2 * PI) * g; P.x = 0.1 * sin(k * 2 * PI) * g; P.hroll = 0.22 * sin(k * 4 * PI);
      P.hpitch = -0.22; P.happy = 1; P.anger = 0; P.jaw = 0.7 * bump(0.1, 0.5, k) + 0.6 * bump(0.7, 0.95, k); P.crest = 0.8; P.crestS = 0.8; P.tfan = 1;
    } },
    guard: { dur: 1.0, fn(P, k, t) {
      const g = tr(k, [[0, 0], [0.15, 1, 'o'], [1, 1]]);
      soar(P, t * rate, h, 0.2);
      P.z = -0.05 * g; P.squash = 0.05 * g; P.pitch = 0.15 * g; P.hpitch = 0.2 * g; P.hyaw = 0; P.hy = -0.015 * g; P.hz = -0.02;
      P.open = 1 - 0.15 * g; P.lift = 0.1; P.sweep = 1.2 * g; P.twist = mix(0.9, 1.25, g); P.drag = 0.2 * g; P.aux = -0.8 * g;
      P.anger = 1; P.blink = 0.3; P.fluff = 0.7; P.crest = -0.4; P.tfan = 0.3; P.x = sin(t * 50) * 0.003 * bump(0.1, 0.4, k);
    } },
    taunt: { dur: 1.3, fn(P, k, t) {
      const g = env(k, 0.15, 0.2), bob = bump(0.2, 0.45, k) + bump(0.5, 0.75, k);
      soar(P, t * rate, h + 0.05 * g, 0.6);
      P.lift = 0.7 - 0.4 * bob + 0.05 * sin(t * 30); P.sweep = -0.2 + 0.4 * bob; P.twist = 0.9; P.drag = 0.2 * bob;
      P.pitch = -0.22 * g + 0.3 * bob; P.hpitch = -0.2 * g + 0.1 * bob; P.hz = 0.03 * bob; P.aux = 0.6 * bob - 0.3 * g;
      P.fL = 0.7 * bump(0.2, 0.45, k); P.fR = 0.7 * bump(0.5, 0.75, k);
      P.jaw = max(P.jaw, bob); P.anger = 1; P.fluff = g; P.crest = g; P.crestS = g; P.tfan = g; P.tyaw = 0.3 * sin(t * 18) * g;
    } },
  };
}
