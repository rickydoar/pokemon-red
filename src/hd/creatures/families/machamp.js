import * as THREE from 'three';
import { add, sub, mul, mix, dot, len, norm, cross, clamp, lerp, smooth, f, v2, v3, field, eyes, mouth, clip, Spring, Limb, spline, make } from './sandshrew.js';

// Shared sculpting, shading and fighting rig for Machop, Machoke and Machamp.
// The body is baked by the standard kit; crests, belts and lips are built at load.

export { add, sub, mix, norm, cross, clamp, lerp, smooth, f, v2, v3, field, mouth, spline };

export const PART = { crest: 1, band: 2, buckle: 3, lips: 4, skin: 5 };

// The first two and the last palette slots are region masks for the shader.
const colors = (c) => ({
  arm: 0x808080, leg: 0x808080,
  crest: c.crest || { c: 0xc9b8a4, c2: 0xa89480 },
  gold: c.gold || { c: 0xf2c94c, c2: 0xc08a22 },
  mark: c.mark || 0xd8403a,
  dark: c.dark || { c: 0x3a3644, c2: 0x26232e },
  lips: c.lips || { c: 0xf0dc98, c2: 0xd8b46a },
  arm2: 0x808080,
});

// ---------- sculpting ----------

/** Frame on a limb: F along it, U the back of the hand, T toward the thumb. */
function frame(o, fwd, up) {
  const F = norm(fwd), U = norm(add(up, F, -dot(up, F))), T = cross(F, U);
  return { F, U, at: (t, u, w) => add(add(add(o, T, t), U, u), F, w), dir: (t, u, w) => norm(add(add(mul(T, t), U, u), F, w)) };
}
// Ellipsoid in a hand frame with radii across, through and along.
const hball = (S, H, c, r, o = {}) => S.ball(H.at(...c), r, { dir: H.F, up: H.U, ...o });

/** Muscle bulge along a limb segment, offset sideways by `off`. */
function bulge(S, a, b, t, off, r, o = {}) {
  const d = norm(sub(b, a)), c = add(mix(a, b, t), off);
  return S.ball(c, r, { dir: d, ...o });
}

/** Clenched fist of size s (about half its width) growing from the wrist. */
export function fist(S, H, s) {
  const k = s * 0.05, A = (t, u, w) => H.at(t * s, u * s, w * s);
  S.limb(A(0, 0, -0.35), A(0, 0.05, 0.4), s * 0.66, s * 0.72, { k: s * 0.25 });
  S.box(A(0, 0.1, 0.8), [s * 0.95, s * 0.55, s * 0.6], { dir: H.F, up: H.U, round: s * 0.36, k: s * 0.2 });
  for (let i = 0; i < 4; i++) {
    const x = (1.5 - i) * 0.5, r = s * (i === 3 ? 0.26 : 0.285), w = i === 3 ? -0.12 : i === 1 ? 0.05 : 0;
    S.limb(A(x, 0.4, 0.85), A(x, 0.42, 1.4 + w), r * 0.95, r * 1.05, { k });
    S.limb(A(x, 0.42, 1.4 + w), A(x, -0.32, 1.45 + w), r * 1.05, r, { k });
    S.limb(A(x, -0.32, 1.45 + w), A(x, -0.5, 1.0 + w), r, r * 0.92, { k });
  }
  hball(S, H, [s * 0.72, -s * 0.22, s * 0.55], [s * 0.42, s * 0.42, s * 0.55], { k: s * 0.2 });
  S.limb(A(1.0, -0.3, 0.6), A(0.95, -0.66, 1.1), s * 0.31, s * 0.29, { k: k * 1.3 });
  S.limb(A(0.95, -0.66, 1.1), A(0.25, -0.76, 1.3), s * 0.29, s * 0.25, { k });
}

// ---- articulated hand: baked palm, fingers built at load so they can curl ----
const FING = { len: [1.1, 1.22, 1.15, 0.95], x: [0.66, 0.22, -0.22, -0.66], k: 1.3 };

export function gripBones(S, A, s) {
  const H = A.H, ha = A.bones[2];
  A.grip = { s, f1: A.name + 'F1L', f2: A.name + 'F2L', th: A.name + 'ThL' };
  S.bone(A.grip.f1, ha, H.at(0, 0, FING.k * s));
  S.bone(A.grip.f2, A.grip.f1, H.at(0, 0, (FING.k + 0.6) * s));
  S.bone(A.grip.th, ha, H.at(0.6 * s, -0.1 * s, 0.5 * s));
}
function gripPalm(S, H, s) {
  const A = (t, u, w) => H.at(t * s, u * s, w * s);
  S.limb(A(0, 0, -0.35), A(0, 0, 0.4), s * 0.64, s * 0.66, { k: s * 0.25 });
  S.box(A(0, 0, 0.8), [s * 0.9, s * 0.36, s * 0.62], { dir: H.F, up: H.U, round: s * 0.32, k: s * 0.2 });
  hball(S, H, [s * 0.6, -s * 0.12, s * 0.6], [s * 0.42, s * 0.36, s * 0.5], { k: s * 0.15 });
}
function digit(P, H, pts, r, w) {
  const path = spline(pts);
  P.sweep(path, (t) => { const cap = t > 0.8 ? Math.sqrt(Math.max(0, 1 - ((t - 0.8) / 0.2) ** 2)) : 1; const R = r * (1 - 0.18 * t) * cap; return [R, R * 0.92]; },
    { up: H.U, nu: 8, nv: 8, w, part: PART.skin, ao: (t) => 0.85 + 0.15 * t });
}
export function gripFingers(P, A) {
  const { H } = A, { s, f1, f2, th } = A.grip, ha = A.bones[2], at = (t, u, w) => H.at(t * s, u * s, w * s);
  for (let i = 0; i < 4; i++) {
    const x = FING.x[i], l = FING.len[i] + 0.45, w0 = FING.k - 0.3, sp = (1.5 - i) * 0.1;
    digit(P, H, [at(x, 0, w0), at(x + sp * 0.5, -0.02, w0 + l * 0.5), at(x + sp, -0.06, w0 + l)], s * 0.25, (t) => {
      const z = w0 + l * t, a = smooth(FING.k - 0.15, FING.k + 0.1, z), b = smooth(FING.k + 0.48, FING.k + 0.72, z);
      return [[ha, 1 - a], [f1, a * (1 - b)], [f2, a * b]];
    });
  }
  digit(P, H, [at(0.5, -0.1, 0.45), at(1.05, -0.2, 0.8), at(1.45, -0.3, 1.35)], s * 0.27, (t) => { const a = smooth(0.05, 0.35, t); return [[ha, 1 - a], [th, a]]; });
}

/**
 * Describes one arm (authored on +X). `pole` is the way the elbow points in the bind pose.
 * `back` is roughly where the back of the hand faces.
 */
export function armSpec(name, [sh, el, wr], pole, back, o = {}) {
  const F = norm(sub(wr, el));
  return { name, sh, el, wr, pole: norm(pole), H: frame(wr, F, back), bones: [name + 'UpL', name + 'LoL', name + 'HaL'], ...o };
}
export function armBones(S, A) {
  S.bone(A.bones[0], 'chest', A.sh); S.bone(A.bones[1], A.bones[0], A.el); S.bone(A.bones[2], A.bones[1], A.wr);
}

/** Bodybuilder arm: deltoid, biceps, triceps, forearm. r is the upper arm radius. */
export function muscleArm(S, A, r, o = {}) {
  const [up, lo, ha] = A.bones, { sh, el, wr } = A;
  const d1 = norm(sub(el, sh)), d2 = norm(sub(wr, el));
  const out = norm(add(A.pole, d1, -dot(A.pole, d1))); // triceps side
  const out2 = norm(add(A.pole, d2, -dot(A.pole, d2)));
  const side = cross(d1, out), side2 = cross(d2, out2);
  const L1 = len(sub(el, sh)), L2 = len(sub(wr, el));
  const m = o.mass ?? 1, k = r * 0.35;
  S.with({ bone: up }, () => {
    S.limb(add(sh, d1, -r * 0.3), el, r * 0.95, r * 0.72, { k: r * 0.6 });
    // deltoid
    S.ball(add(add(sh, d1, L1 * 0.12), out, r * 0.05), [r * 1.3 * m, r * 1.3 * m, L1 * 0.4], { dir: d1, up: out, k: r * 0.4 });
    // biceps and triceps
    bulge(S, sh, el, 0.56, mul(out, -r * 0.42), [r * 0.78, r * 0.78 * m, L1 * 0.34], { up: out, k });
    bulge(S, sh, el, 0.5, mul(out, r * 0.4), [r * 0.85, r * 0.8 * m, L1 * 0.38], { up: out, k });
    bulge(S, sh, el, 0.72, mul(side, r * 0.3), [r * 0.6, r * 0.6, L1 * 0.22], { up: out, k });
  });
  S.with({ bone: lo }, () => {
    S.limb(el, wr, r * 0.74, r * 0.62, { k: r * 0.4 });
    S.ball(add(el, out, r * 0.15), r * 0.66, { k: r * 0.45 });
    bulge(S, el, wr, 0.32, mul(out2, r * 0.3), [r * 0.85, r * 0.78 * m, L2 * 0.36], { up: out2, k });
    bulge(S, el, wr, 0.3, add(mul(out2, -r * 0.32), side2, r * 0.2), [r * 0.8, r * 0.75 * m, L2 * 0.34], { up: out2, k });
    bulge(S, el, wr, 0.38, mul(side2, -r * 0.35), [r * 0.7, r * 0.72, L2 * 0.34], { up: out2, k });
  });
  S.with({ bone: ha }, () => (A.grip ? gripPalm(S, A.H, A.grip.s) : fist(S, A.H, o.hand || r * 1.05)));
}

/** Bodybuilder leg. r is the thigh radius. */
export function muscleLeg(S, [hip, knee, ank], r, o = {}) {
  const d1 = norm(sub(knee, hip)), d2 = norm(sub(ank, knee));
  const fw1 = norm(add([0, 0, 1], d1, -d1[2])), fw2 = norm(add([0, 0, 1], d2, -d2[2]));
  const X = norm(cross(fw1, d1));
  const L1 = len(sub(knee, hip)), L2 = len(sub(ank, knee)), k = r * 0.3;
  S.with({ bone: 'thighL' }, () => {
    S.limb(hip, knee, r * 0.95, r * 0.62, { k: r * 0.5 });
    bulge(S, hip, knee, 0.45, add(mul(fw1, r * 0.38), X, r * 0.1), [r * 0.72, r * 0.68, L1 * 0.46], { up: fw1, k });
    bulge(S, hip, knee, 0.5, mul(X, r * 0.42), [r * 0.62, r * 0.72, L1 * 0.44], { up: fw1, k });
    bulge(S, hip, knee, 0.72, add(mul(X, -r * 0.38), fw1, r * 0.25), [r * 0.52, r * 0.52, L1 * 0.26], { up: fw1, k });
    bulge(S, hip, knee, 0.42, mul(fw1, -r * 0.38), [r * 0.75, r * 0.68, L1 * 0.42], { up: fw1, k });
  });
  S.with({ bone: 'calfL' }, () => {
    S.limb(knee, ank, r * 0.62, r * 0.46, { k: r * 0.4 });
    S.ball(add(knee, fw1, r * 0.22), [r * 0.45, r * 0.42, r * 0.48], { dir: d1, up: fw1, k: r * 0.4 });
    bulge(S, knee, ank, 0.32, add(mul(fw2, -r * 0.36), [r * 0.22, 0, 0]), [r * 0.5, r * 0.55, L2 * 0.32], { up: fw2, k: k * 0.8 });
    bulge(S, knee, ank, 0.34, add(mul(fw2, -r * 0.36), [-r * 0.24, 0, 0]), [r * 0.52, r * 0.56, L2 * 0.32], { up: fw2, k: k * 0.8 });
    bulge(S, knee, ank, 0.35, add(mul(fw2, r * 0.22), [r * 0.2, 0, 0]), [r * 0.38, r * 0.36, L2 * 0.36], { up: fw2, k });
  });
  S.with({ bone: 'pawL' }, () => foot(S, ank, r, o));
}

/** Foot under an ankle. toes: 0 (rounded), 2 or 5. */
export function foot(S, ank, r, o = {}) {
  const yaw = o.yaw ?? 0.25, L = o.len || r * 2.2, W = o.wide || r * 0.75, toes = o.toes ?? 0;
  const F = [Math.sin(yaw), 0, Math.cos(yaw)], X = [F[2], 0, -F[0]];
  const at = (x, y, z) => [ank[0] + X[0] * x + F[0] * z, y, ank[2] + X[2] * x + F[2] * z];
  const h = W * 0.62;
  S.limb(ank, at(0, h * 0.9, 0), r * 0.47, W * 0.64, { k: r * 0.3 });
  S.ball(at(0, h * 0.8, -W * 0.35), [W * 0.62, h * 0.85, W * 0.7], { dir: F, k: r * 0.25 });
  S.limb(at(0, h, 0), at(0, h * 0.7, L * 0.55), W * 0.7, W * (toes === 2 ? 0.8 : 0.95), { flat: 0.62, up: [0, 1, 0], k: r * 0.25 });
  if (toes === 2) {
    for (const s of [-1, 1]) {
      const a = at(s * W * 0.42, h * 0.62, L * 0.5), b = at(s * W * 0.85, h * 0.5, L);
      S.limb(a, b, W * 0.46, W * 0.4, { flat: 0.75, up: [0, 1, 0], k: r * 0.12 });
    }
  } else if (toes === 5) {
    for (let i = 0; i < 5; i++) {
      const u = i / 4, x = lerp(-0.78, 0.82, u) * W, tr = W * lerp(0.3, 0.2, u), z = L * lerp(1, 0.82, u);
      S.limb(at(x * 0.9, tr * 1.1, L * 0.55), at(x * 1.08, tr * 0.85, z), tr, tr * 0.95, { k: r * 0.06 });
    }
  } else {
    S.ball(at(0, h * 0.72, L * 0.62), [W, h * 0.8, W * 0.95], { dir: F, k: r * 0.25 });
  }
}

export function skeleton(S, { hips, spine, chest, head, leg }) {
  S.bone('hips', 'root', hips); S.bone('spine', 'hips', spine); S.bone('chest', 'spine', chest); S.bone('head', 'chest', head);
  S.both(() => { S.bone('thighL', 'hips', leg[0]); S.bone('calfL', 'thighL', leg[1]); S.bone('pawL', 'calfL', leg[2]); });
  S.on('hips');
}


/**
 * Bodybuilder torso. y0 is the waist, y1 the chest center, W and D the half width and depth.
 */
export function torso(S, { y0, y1, W, D, hipW, hipY, sh, mass = 1, trap = 1 }) {
  const at = (x, y, z) => [x, y, z];
  const H = y1 - y0;
  S.with({ bone: 'hips', group: 'torso' }, () => {
    S.ball(at(0, hipY, -0.005), [hipW, H * 0.5, D * 0.8]);
    S.both(() => S.ball(at(hipW * 0.45, hipY - H * 0.1, -D * 0.4), [hipW * 0.55, H * 0.36, D * 0.5], { k: 0.03 }));
    S.ball(at(0, y0, 0), [hipW * 0.95, H * 0.3, D * 0.78], { k: 0.03 });
  });
  S.with({ bone: 'spine', group: 'torso' }, () => {
    S.limb(at(0, y0 + H * 0.1, 0), at(0, y1 - H * 0.2, 0), hipW * 0.95, W * 0.88, { flat: (D * 0.85) / (W * 0.88), up: [0, 0, 1], k: 0.03, bone2: 'chest' });
    S.both(() => {
      // obliques and abs
      S.ball(at(hipW * 0.7, y0 + H * 0.32, 0), [hipW * 0.36, H * 0.32, D * 0.6], { k: 0.025, rot: [0, 0, -0.25] });
      for (let i = 0; i < 2; i++) S.ball(at(W * 0.19, y0 + H * (0.3 + i * 0.22), D * 0.7), [W * 0.19, H * 0.12, D * 0.2], { k: 0.016 });
    });
  });
  S.with({ bone: 'chest', group: 'torso' }, () => {
    S.ball(at(0, y1, -D * 0.05), [W, H * 0.62, D * 0.95], { k: 0.04 });
    S.ball(at(0, y1 + H * 0.02, D * 0.6), [W * 0.4, H * 0.32, D * 0.42 * mass], { k: 0.04 });
    S.both(() => {
      // pectoral
      S.box(at(W * 0.47, y1 + H * 0.04, D * 0.6), [W * 0.5 * mass, H * 0.35 * mass, D * 0.4 * mass], { round: D * 0.36, k: 0.03, rot: [-0.15, 0.22, 0.14] });
      S.ball(at(W * 0.46, y1 + H * 0.0, D * 0.68), [W * 0.52, H * 0.36, D * 0.4 * mass], { k: 0.035, rot: [0, 0.2, 0.12] });
      S.limb(at(W * 0.65, y1 + H * 0.12, D * 0.6), add(sh, [-0.01, 0, 0.01]), W * 0.3, W * 0.26, { k: 0.03 });
      // lats and shoulder blades
      S.ball(at(W * 0.74, y1 - H * 0.12, -D * 0.3), [W * 0.42, H * 0.55, D * 0.62], { k: 0.035, rot: [0, 0, -0.35] });
      S.ball(at(W * 0.45, y1 + H * 0.12, -D * 0.62), [W * 0.45, H * 0.42, D * 0.45], { k: 0.03 });
      // traps
      S.limb(at(W * 0.25, y1 + H * 0.6 * trap, -D * 0.25), add(sh, [-0.02, 0.015, -0.01]), W * 0.34 * mass * trap, W * 0.25, { k: 0.035 });
    });
  });
}

// ---------- hand-built parts ----------

/**
 * A ridge running over the skull from front to back. Angles are measured in the YZ plane
 * from straight ahead (0) over the top (PI/2). `x(t)` places it sideways.
 */
export function crest(P, F, o) {
  const { c, a0, a1, h, w } = o, nv = o.nv || 18, nu = 10;
  const X = typeof o.x === 'function' ? o.x : () => o.x || 0;
  const prof = o.prof;
  const rows = [];
  for (let j = 0; j <= nv; j++) {
    const t = j / nv, a = lerp(a0, a1, t), d = [0, Math.sin(a), Math.cos(a)];
    const base = F.out([X(t), c[1], c[2]], d);
    let n = norm(mix(F.n(base), d, o.radial ?? 0.5));
    n = norm(add(n, [o.splay || 0, 0, 0]));
    rows.push({ base, n });
  }
  // relax the normals so the ridge stays smooth
  for (let it = 0; it < 4; it++) for (let j = 1; j < nv; j++) rows[j].n = norm(add(add(rows[j].n, rows[j - 1].n, 0.5), rows[j + 1].n, 0.5));
  const sink = w * 0.8;
  P.grid(nu, nv, (u, t, i, j) => {
    const R = rows[j], e = Math.max(0, prof(t)), ww = w * (o.wprof ? o.wprof(t) : 0.35 + 0.65 * Math.min(1, e * 1.6));
    const hh = h * e + sink;
    const th = lerp(-Math.PI / 2, Math.PI / 2, u), s = Math.sin(th), co = Math.cos(th);
    const sq = o.square;
    const across = Math.sign(s) * Math.pow(Math.abs(s), sq) * ww, upv = Math.pow(Math.max(co, 0), sq) * hh - sink;
    const side = norm(cross([0, R.n[2], -R.n[1]], R.n));
    let p = add(add(R.base, side, across), R.n, upv);
    if (o.rake) p = add(p, o.rake, Math.max(0, upv) * (o.rakeAt ? o.rakeAt(t) : 1));
    return { p, w: 'head', ext: [s, t, co, PART.crest], ao: 0.72 + 0.28 * smooth(0.1, 0.8, co) };
  });
}

/** Championship belt hugging the waist. */
export function belt(P, F, o) {
  const { y, h, thick: th } = o, nu = 36, w = 'hips';
  const rad = (a, yy) => { const p = F.out([0, yy, 0], [Math.sin(a), 0, Math.cos(a)]); return Math.hypot(p[0], p[2]); };
  const prof = [[-0.6, -0.5], [0.5, -0.52], [1, -0.4], [1, 0.4], [0.5, 0.52], [-0.6, 0.5]];
  const R = [];
  for (let i = 0; i < nu; i++) { const a = (i / nu) * Math.PI * 2; R.push(Math.max(rad(a, y - h * 0.5), rad(a, y), rad(a, y + h * 0.5))); }
  for (let it = 0; it < 3; it++) { const c = R.slice(); for (let i = 0; i < nu; i++) R[i] = (c[(i + nu - 1) % nu] + c[i] * 2 + c[(i + 1) % nu]) / 4; }
  P.grid(nu, prof.length - 1, (u, v, i, j) => {
    const a = u * Math.PI * 2 + Math.PI, ii = (i + nu / 2) % nu, [o1, o2] = prof[j];
    const r = R[ii] + o1 * th + 0.002;
    const hh = h * (o.taper ? o.taper(Math.abs(Math.atan2(Math.sin(a), Math.cos(a)))) : 1);
    return { p: [Math.sin(a) * r, y + o2 * hh, Math.cos(a) * r], w, ext: [a - Math.PI * 2, o2, r, PART.band], ao: 0.9 };
  }, { wrap: true });
  // buckle
  const br = o.r, front = R[0] + th + 0.002, depth = br * 0.28;
  const sx = o.sx || 1, sy = o.sy || 1;
  const rings = [[1.0, -2.5], [1.02, 0.2], [0.97, 0.75], [0.86, 1.0], [0.6, 1.08], [0.3, 1.12], [0, 1.13]];
  P.grid(28, rings.length - 1, (u, v, i, j) => {
    const a = u * Math.PI * 2, [rr, dz] = rings[j], cx = Math.cos(a) * rr, cy = Math.sin(a) * rr;
    const px = cx * br * sx, curve = (px * px) / (2 * R[0]) * 1.1;
    return { p: [px, y + cy * br * sy, front + dz * depth - curve], w, ext: [cx, cy, dz, PART.buckle] };
  }, { wrap: true });
}

// ---------- shading ----------

const HEAD = /* glsl */`
float mBox(vec2 p, vec2 b, float r){ vec2 d = abs(p) - b + r; return length(max(d, 0.)) + min(max(d.x, d.y), 0.) - r; }
// stroke that tapers at both ends
float mCut(vec2 p, vec2 a, vec2 b, float r){ vec2 pa = p - a, ba = b - a; float h = clamp(dot(pa, ba) / dot(ba, ba), 0., 1.); return length(pa - ba * h) - r * sin(3.14159 * h); }
// the power emblem on the buckle, in unit disc space
float mP(vec2 p){
  p.x -= p.y * .12;
  float stem = mBox(p - vec2(-.13, .02), vec2(.1, .36), .02);
  float bowl = max(length((p - vec2(.02, .17)) * vec2(.9, 1.1)) - .23, -.2 - p.x);
  float hole = length((p - vec2(.05, .17)) * vec2(.9, 1.2)) - .08;
  return max(min(stem, bowl), -hole);
}
// coordinates around a limb: x along 0..1, y around in radians from ref
vec2 mLimb(vec3 p, vec3 a, vec3 b, vec3 ref){
  vec3 ax = b - a; float L = length(ax); ax /= L;
  vec3 X = normalize(ref - ax * dot(ref, ax)), Y = cross(ax, X), d = p - a;
  float t = dot(d, ax); vec3 r = d - ax * t;
  return vec2(t / L, atan(dot(r, Y), dot(r, X) + 1e-6));
}
`;

function partsGLSL(o) {
  return /* glsl */`
  float kind = vExt.w;
  if (kind > .5 && kind < 1.5) {
    col = mix(uPal2[3], uPal[3], smoothstep(.2, 1., vExt.z)); gSheen = .5;
  } else if (kind > 1.5 && kind < 2.5) {
    float ang = abs(vExt.x), vv = vExt.y;
    ${o.band || 'col = uPal[6];'}
  } else if (kind > 2.5 && kind < 3.5) {
    vec2 b = vExt.xy; float r = length(b);
    vec3 g = mix(uPal2[4], uPal[4], smoothstep(-1., .8, b.y + b.x * -.3));
    g = mix(g, uPal2[4] * .5, (1. - smoothstep(.03, .07, abs(r - .78))) * .85);
    g = mix(g, uPal2[4] * .55, (1. - smoothstep(.03, .07, abs(r - .52))) * .75);
    g = mix(g, uPal[4] * 1.2, (1. - smoothstep(.3, .46, r)) * .5);
    float pd = mP((b - vec2(0., .3)) * vec2(${f(o.sx || 1)}, ${f(o.sy || 1)}) * 1.15);
    g = mix(g, uPal2[4] * .35, cFill(pd - .06));
    g = mix(g, uPal[5] * mix(.8, 1.2, smoothstep(-.3, .4, b.y)), cFill(pd));
    col = g; gSpec = .35; gSheen = 1.;
  } else if (kind > 3.5 && kind < 4.5) {
    col = mix(uPal2[7], uPal[7], smoothstep(-1., .8, vExt.z)); gSheen = .7; gSpec = .06;
  } else if (kind > 4.5) {
    col = fPal(0, p.y);
  }`;
}

/** Red fighter's eye. */
export function redEye(S, F, o) {
  const ir = o.ir || [0.62, 0.95], look = o.look || [-0.2, -0.05], pup = o.pup || [0.3, 0.62];
  return eyes(S, F, {
    color: 0xe23a2c, color2: 0xff7a50, color3: 0x9a1a18, anger: 0.5, lineLo: 0.7, ...o,
    fill: `ec = mix(ec, uWhite * vec3(.7, .7, .85), smoothstep(-er.y * .5, 0., e.y - top) * .5);
      vec2 ic = ip - er * ${v2(...look)}; vec2 ir = er * ${v2(...ir)};
      float id = cEll(ic, ir), gy = ic.y / ir.y;
      vec3 icol = mix(uIris2, uIris, smoothstep(-.9, -.1, gy)); icol = mix(icol, uIris3, smoothstep(.1, .9, gy));
      icol = mix(icol, uIris3 * .5, smoothstep(-ir.x * .25, 0., id) * .8);
      ec = mix(ec, icol, cFill(id));
      ec = mix(ec, vec3(.015, .008, .012), cFill(cEll(ic, ir * ${v2(...pup)} * uEye2.w)));
      vec2 gp = vec2(ic.x * side, ic.y);
      gl = cFill(length(gp - vec2(ir.x * .42, ir.y * .38)) - ir.x * .24);`,
  });
}

/** Nostril pair at a surface point. */
export function nostrils(at, r, rot = -0.4) {
  return `{ vec3 nd = q - ${v3(at)}; if (abs(nd.z) < .04) col = mix(col, uLine, cFill(cEll(cRot(${f(rot)}) * nd.xy, ${v2(...r)})) * .85); }`;
}

/** GLSL for a set of tapered ink strokes in the mirrored XY plane. */
export const strokes = (list, r) => list.map(([a, b, k = 1]) => `d = min(d, mCut(q.xy, ${v2(...a)}, ${v2(...b)}, ${f(r * k)}));`).join('\n');

/** Ink and soft shade that pick out the chest, abs, back and thighs. */
export function muscleGLSL({ y0, y1, W, leg, r = 0.0028 }) {
  const H = y1 - y0, [hip, knee, ank] = leg;
  const L = (a, b, t, dx = 0, dy = 0) => [lerp(a[0], b[0], t) + dx, lerp(a[1], b[1], t) + dy];
  const pec = y1 - H * 0.37;
  return `
  if (mArm + mArm2 < .5) {
    float d = 1.;
    if (mLeg < .5) {
      if (p.z > .02) {
        // underside of the pecs
        float px = clamp(q.x / ${f(W * 1.0)}, 0., 1.);
        float py = ${f(pec)} + ${f(H * 0.16)} * px * px + ${f(H * 0.08)} * (1. - smoothstep(0., .25, px));
        float under = smoothstep(${f(-H * 0.16)}, 0., p.y - py) * (1. - smoothstep(0., .004, p.y - py)) * (1. - smoothstep(.7, 1., px));
        col *= 1. - under * .08;
        d = min(d, max(abs(p.y - py) - ${f(r)} * sin(3.14159 * clamp(px * 1.1, 0., 1.)), q.x - ${f(W * 0.9)}));
        ${strokes([[[0, pec + 0.005], [0, y1 + H * 0.4]], [[0, y0 + H * 0.15], [0, pec - 0.004], 0.8], [[0.004, y0 + H * 0.4], [W * 0.3, y0 + H * 0.42], 0.7], [[W * 0.42, y0 + H * 0.2], [W * 0.5, pec - 0.01], 0.7], [[W * 0.2, y1 + H * 0.48], [W * 0.65, y1 + H * 0.44], 0.6]], r)}
      } else if (p.z < -.02) {
        ${strokes([[[0, y0 + H * 0.2], [0, y1 + H * 0.5]], [[W * 0.25, y1 - H * 0.2], [W * 0.6, y1 + H * 0.05], 0.8], [[W * 0.6, y1 + H * 0.05], [W * 0.75, y1 + H * 0.3], 0.7]], r)}
      }
    } else if (p.z > ${f(hip[2] + 0.02)}) {
      ${strokes([[L(hip, knee, 0.35, 0.0), L(hip, knee, 0.85, -0.01)], [L(knee, ank, 0.15, 0.005), L(knee, ank, 0.6, 0.0), 0.8]], r)}
    }
    col = mix(col, col * vec3(.5, .5, .62), cFill(d) * .65);
  }`;
}

/** Wrestling briefs. */
export const briefsGLSL = (top, low, slope = 0.7) => `{
  float edge = ${f(low)} + max(q.x - .02, 0.) * ${f(slope)} - .02 * smoothstep(0., -.08, p.z);
  float bk = cFill(max(edge - p.y, p.y - ${f(top)})) * (1. - max(mArm, mArm2));
  col = mix(col, mix(uPal2[6], uPal[6], smoothstep(${f(low)}, ${f(top)}, p.y)), bk);
  gSheen = mix(gSheen, .25, bk);
}`;

// ---------- clips ----------

// Friendly controls over spare kit channels.
const MAP = {
  guard: 'aux', over: 'aux2', wide: 'flap', low: 'fold', push: 'bz', free: 'jaw',
  gL: 'tCurl', gR: 'ear', hL: 'by', hR: 'puff',
};
const ALIAS = { g: ['gL', 'gR'], h: ['hL', 'hR'] };
function ch(o) {
  const r = {};
  for (const k in o) {
    if (ALIAS[k]) for (const a of ALIAS[k]) r[MAP[a]] = o[k];
    else r[MAP[k] || k] = o[k];
  }
  return r;
}
function flip(p) {
  const r = {};
  for (const k in p) {
    if (/^(up|fw|fz|fy|g|h)L$/.test(k)) r[k.slice(0, -1) + 'R'] = p[k];
    else if (/^(up|fw|fz|fy|g|h)R$/.test(k)) r[k.slice(0, -1) + 'L'] = p[k];
    else r[k] = ['twist', 'hyaw', 'side', 'hr', 'roll', 'hx', 'x'].includes(k) ? -p[k] : p[k];
  }
  return r;
}
const ZERO = { hy: 0, lean: 0, hp: 0, up: 0, fw: 0, bend: 0, fzL: 0, fzR: 0, angry: 0, tLift: 0, wag: 0, hz: 0, sq: 0, mouth: 0, flap: 0, ear: 0, aux: 0 };

function clips(spec) {
  const out = {}, fast = {};
  for (const [name, [dur, keys]] of Object.entries(spec)) {
    out[name] = clip(dur, keys, name === 'hit' ? { scaled: true } : name === 'faint' ? { hold: true } : {});
    if (name === 'attack' || name === 'shoot') {
      // Primed variant: starts coiled and lands early.
      const t0 = keys[1][0], t1 = keys[2][0], hitAt = name === 'attack' ? 0.22 : 0.16;
      fast[name] = clip(dur * (1 - t0), keys.slice(1).map(([t, p, e]) => [t <= t1 ? ((t - t0) / (t1 - t0)) * hitAt : hitAt + ((t - t1) / (1 - t1)) * (1 - hitAt), p, e]));
    }
  }
  return { clips: out, fast };
}

/**
 * The shared fighting repertoire. `s` scales body travel; `o` overrides whole clips.
 */
export function fighterAnim(o = {}) {
  const s = o.travel ?? 1, j = o.jump ?? 1, T = (v) => v * s;
  const crouch = { hy: T(-0.07), lean: 0.25, hp: 0.05, sq: 0.08, low: 1, angry: 0.6, fx: T(0.02) };
  const flex = { lean: -0.15, hp: -0.12, sq: -0.05, up: 1, h: 1, angry: 0.9, mouth: 1, fx: T(0.04), hy: T(-0.02) };
  const wind = { hz: T(-0.06), hy: T(-0.04), twist: -0.6, lean: -0.05, hyaw: 0.5, sq: 0.05, fwR: -1, fwL: 0.45, gR: -1, gL: 0.3, angry: 1, mouth: 0.2, fzL: T(0.06), fzR: T(-0.05) };
  const jab = { hz: T(0.15), hy: T(-0.05), twist: 0.65, lean: 0.35, hyaw: -0.55, hp: -0.25, sq: -0.05, fwR: 1.1, fwL: -0.5, gR: -0.6, gL: -0.3, angry: 1, mouth: 1, fzL: T(0.13), fzR: T(-0.06) };
  const wind2 = { ...flip(wind), hz: T(0.08), fzL: T(0.1), fzR: T(-0.04), twist: 0.45, hyaw: -0.4 };
  const jab2 = { ...flip(jab), hz: T(0.15), fzL: T(0.12), fzR: T(-0.02), fyR: T(0.02) };
  const gather = { hz: T(-0.05), hy: T(-0.06), twist: -0.5, hyaw: 0.45, lean: -0.12, sq: 0.06, fw: -1, g: -1, angry: 1, mouth: 0.2, glow: 0.6, fx: T(0.04), shake: 0.3 };
  const blast = { hz: T(0.09), hy: T(-0.06), lean: 0.22, hp: -0.2, sq: -0.04, push: 1, angry: 1, mouth: 1.1, glow: 0.7, shake: 0.5, fx: T(0.04), fzL: T(0.1), fzR: T(-0.08) };
  const hit = { z: T(-0.07), hz: T(-0.05), hy: T(-0.02), lean: -0.4, hp: -0.35, hr: 0.2, twist: 0.25, sq: 0.08, wide: 0.8, hurt: 1, mouth: 0.8, fyL: T(0.03), fzL: T(0.05) };
  const cheer = { y: 0.16 * j, sq: -0.08, lean: -0.15, hp: -0.2, over: 1, h: 1, happy: 1, mouth: 1, blush: 0.8, fy: T(0.04) };
  const land = { hy: T(-0.06), sq: 0.1, up: 0.8, h: 0.6, happy: 1, mouth: 0.7, blush: 0.8 };
  const ko = { down: 1, blink: 1, mouth: 0.35, free: 1, wide: 1, hp: -0.1, hyaw: 0.5, lean: -0.05 };
  const guard = { hy: T(-0.07), hz: T(-0.03), lean: 0.22, hp: 0.12, sq: 0.04, guard: 1, angry: 1, blink: 0.25, fx: T(0.03), fzL: T(0.06), fzR: T(-0.05) };
  const power = { hy: T(-0.08), lean: 0.2, hp: -0.05, sq: 0.06, low: 1, angry: 1, glow: 0.5, shake: 0.5, fx: T(0.05), mouth: 0.3 };

  const spec = {
    intro: [1.5, [[0, { ...crouch, sq: 0.16, blink: 1 }], [0.12, crouch], [0.26, { y: 0.12 * j, sq: -0.08, lean: -0.12, hp: -0.15, over: 0.7, mouth: 0.7, angry: 0.7, fy: T(0.04) }, 'out'], [0.38, { ...crouch, angry: 1, shake: 0.4 }, 'in'], [0.52, { ...flex, shake: 0.6 }, 'back'], [0.68, { ...flex, twist: 0.2, hyaw: -0.15, shake: 0.3 }], [0.84, { ...flex, twist: -0.1, shake: 0.2 }], [1, {}]]],
    attack: [0.85, [[0, {}], [0.24, wind, 'out'], [0.4, jab, 'snap'], [0.52, { ...jab, mouth: 0.7 }], [0.6, wind2], [0.72, jab2, 'snap'], [0.82, { ...jab2, mouth: 0.5, fyR: 0 }], [1, {}]]],
    shoot: [1.0, [[0, {}], [0.28, gather, 'out'], [0.4, blast, 'snap'], [0.78, { ...blast, hz: T(0.07), shake: 0.35 }], [1, {}]]],
    charge: [1.2, [[0, {}], [0.2, power, 'out'], [0.6, { ...power, hy: T(-0.1), glow: 1, shake: 1.1, mouth: 0.5 }], [0.72, { ...flex, glow: 1, shake: 0.8 }, 'snap'], [0.86, { ...flex, glow: 0.8, shake: 0.5 }], [1, {}]]],
    hit: [0.6, [[0, { ...hit, sq: 0.12 }], [0.2, hit, 'out'], [0.55, { hz: T(-0.02), lean: 0.12, hp: 0.1, angry: 0.8, blink: 0.3, guard: 0.5 }], [1, {}]]],
    faint: [1.4, [[0, hit], [0.18, { ...hit, hurt: 0.7, roll: 0.06 }, 'out'], [0.38, { hy: T(-0.06), lean: 0.2, hp: 0.3, hr: -0.2, roll: -0.05, blink: 0.7, mouth: 0.3, wide: 0.2 }], [0.52, { ...ko, down: 0.3, free: 0.6, wide: 0.6, hp: 0.3, hyaw: 0.1 }], [0.74, ko, 'in'], [0.84, { ...ko, y: 0.03, hp: 0.1 }, 'out'], [1, ko, 'in']]],
    guard: [0.9, [[0, {}], [0.18, { ...guard, glow: 0.3 }, 'back'], [0.78, guard], [1, {}]]],
    happy: [1.5, [[0, {}], [0.12, land, 'out'], [0.3, cheer, 'out'], [0.46, land, 'in'], [0.64, { ...cheer, hr: 0.2 }, 'out'], [0.8, land, 'in'], [1, {}]]],
    taunt: [1.4, [[0, {}], [0.2, { twist: -0.4, hyaw: 0.35, lean: -0.1, upL: 1, hL: 1, angry: 0.5, mouth: 0.5 }, 'back'], [0.45, { twist: -0.45, hyaw: 0.3, lean: -0.12, upL: 1, hL: 1, angry: 0.5, mouth: 0.4 }], [0.6, { twist: 0.4, hyaw: -0.35, lean: -0.1, upR: 1, hR: 1, angry: 0.5, mouth: 0.6 }, 'back'], [0.85, { twist: 0.45, hyaw: -0.3, lean: -0.12, upR: 1, hR: 1, angry: 0.5, mouth: 0.4 }], [1, {}]]],
    ...(o.clips ? o.clips({ crouch, flex, wind, jab, wind2, jab2, gather, blast, hit, cheer, land, ko, guard, power }) : {}),
  };
  const mapped = {};
  for (const k in spec) mapped[k] = [spec[k][0], spec[k][1].map(([t, p, e]) => [t, ch(p), e])];
  const fid = [
    // double biceps
    [2.4, [[0, {}], [0.2, { up: 1, h: 1, lean: -0.1, hyaw: 0.5, mouth: 0.3 }, 'back'], [0.45, { up: 1, h: 1, lean: -0.12, hyaw: 0.5, mouth: 0.3 }], [0.6, { up: 1, h: 1, lean: -0.12, hyaw: -0.5, mouth: 0.4 }], [0.82, { up: 1, h: 1, lean: -0.1, hyaw: -0.5, mouth: 0.4 }], [1, {}]]],
    // shadow boxing
    [1.8, [[0, {}], [0.15, { guard: 0.7, angry: 0.6, hy: T(-0.03) }], [0.28, { ...jab, hz: T(0.04), mouth: 0, fzL: T(0.05), fzR: 0 }, 'snap'], [0.4, { guard: 0.7, angry: 0.6, hy: T(-0.03) }], [0.52, { ...flip(jab), hz: T(0.04), mouth: 0, fzR: T(0.05), fzL: 0 }, 'snap'], [0.64, { guard: 0.7, angry: 0.6, hy: T(-0.03) }], [0.76, { ...jab, hz: T(0.04), mouth: 0.4, fzL: T(0.05), fzR: 0 }, 'snap'], [1, {}]]],
    [2.2, [[0, {}], [0.2, { hyaw: 0.6, twist: 0.15 }], [0.45, { hyaw: 0.6, twist: 0.15 }], [0.65, { hyaw: -0.5, twist: -0.1 }], [0.85, { hyaw: -0.5, twist: -0.1 }], [1, {}]]],
  ];
  return {
    plan: 'biped', fall: 'none', squash: 0.5, energy: 1, breath: 2.6, cadence: 10, stride: 0.1, lift: 0.05, waddle: 0.05, ...(o.anim || {}),
    battle: { ...ZERO, ...ch({ hy: T(-0.03), lean: 0.1, hp: -0.08, guard: 0.55, fzL: T(0.06), fzR: T(-0.05), fx: T(0.02), angry: 0.5, ...(o.battle || {}) }) },
    windup: { ...ZERO, ...ch({ hz: T(-0.06), hy: T(-0.05), lean: -0.1, hp: 0.05, sq: 0.06, fw: -0.8, g: -0.8, angry: 1 }) },
    strike: { ...ZERO, ...ch({ hz: T(0.1), hy: T(-0.03), lean: 0.25, hp: -0.2, sq: -0.05, fwR: 1, gL: 1, fwL: -0.3, angry: 1, mouth: 1 }) },
    ...clips(mapped),
    fidgets: fid.map(([d, keys]) => clip(d, keys.map(([t, p, e]) => [t, ch(p), e]))),
  };
}

// ---------- rig ----------

const V3 = (a, sg = 1) => new THREE.Vector3(a[0] * sg, a[1], a[2]);
const _m = new THREE.Matrix4(), _x = new THREE.Vector3(), _y = new THREE.Vector3(), _z = new THREE.Vector3();
const _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _q3 = new THREE.Quaternion(), _cq = new THREE.Quaternion(), _ci = new THREE.Quaternion();
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _d = new THREE.Vector3(), _k = new THREE.Vector3(), _e = new THREE.Vector3(), _h = new THREE.Vector3(), _p = new THREE.Vector3();

function basis(out, dir, hinge) {
  _y.copy(dir).normalize(); _x.copy(hinge).addScaledVector(_y, -hinge.dot(_y)).normalize(); _z.crossVectors(_x, _y);
  return out.setFromRotationMatrix(_m.makeBasis(_x, _y, _z));
}
// Signed angle from a to b about axis.
function twistOf(a, b, axis) {
  _x.copy(a).addScaledVector(axis, -a.dot(axis)); _z.copy(b).addScaledVector(axis, -b.dot(axis));
  if (_x.lengthSq() < 1e-8 || _z.lengthSq() < 1e-8) return 0;
  _x.normalize(); _z.normalize();
  return Math.atan2(_y.crossVectors(_x, _z).dot(axis), _x.dot(_z));
}

/** Two-bone arm solved in the chest's frame. */
class Arm {
  constructor(B, A, sg) {
    const s = sg > 0 ? 'L' : 'R', nm = (n) => B[n.replace(/L$/, s)];
    this.A = A; this.sg = sg;
    [this.up, this.lo, this.ha] = A.bones.map(nm);
    const H = this.up.userData.bind, E = this.lo.userData.bind, W = this.ha.userData.bind;
    this.l1 = H.distanceTo(E); this.l2 = E.distanceTo(W); this.L = this.l1 + this.l2;
    const D = new THREE.Vector3().subVectors(W, E).add(new THREE.Vector3().subVectors(E, H)).normalize();
    const P = V3(A.pole, sg); P.addScaledVector(D, -P.dot(D)).normalize();
    const hinge = new THREE.Vector3().crossVectors(P, D).normalize();
    this.d1 = new THREE.Vector3().subVectors(E, H).normalize(); this.d2 = new THREE.Vector3().subVectors(W, E).normalize();
    this.i1 = basis(new THREE.Quaternion(), this.d1, hinge).invert();
    this.i2 = basis(new THREE.Quaternion(), this.d2, hinge).invert();
    this.back = V3(A.H.U, sg);
    this.bendAxis = new THREE.Vector3().crossVectors(this.d2, this.back).normalize(); // + lifts the back of the hand
    this.q1 = new THREE.Quaternion(); this.q2 = new THREE.Quaternion();
    if (A.grip) {
      this.f1 = nm(A.grip.f1); this.f2 = nm(A.grip.f2); this.th = nm(A.grip.th);
      // curling swings the fingers toward the palm
      this.curlAxis = this.bendAxis.clone().negate();
      const td = V3(A.H.dir(0.95, -0.2, 0.9), sg).normalize(), to = V3(A.H.dir(-0.5, -0.8, 0.5), sg).normalize();
      this.thQ = new THREE.Quaternion().setFromUnitVectors(td, to);
    }
    this.poses = {};
    for (const k in A.poses) this.poses[k] = this.prep(A.poses[k]);
    this.cur = { d: new THREE.Vector3(), r: 0, p: new THREE.Vector3(), roll: 0, bend: 0, aim: 0, reach: 0, open: 0 };
  }
  solve(D, dist, pole) {
    const { l1, l2 } = this;
    const d = clamp(dist, Math.abs(l1 - l2) + this.L * 0.2, this.L * 0.985);
    const al = (l1 * l1 - l2 * l2 + d * d) / (2 * d), hg = Math.sqrt(Math.max(0, l1 * l1 - al * al));
    _p.copy(pole).addScaledVector(D, -pole.dot(D));
    if (_p.lengthSq() < 1e-6) _p.set(0, 0, -1).addScaledVector(D, D.z);
    _p.normalize();
    _h.crossVectors(_p, D).normalize();
    _k.copy(D).multiplyScalar(al).addScaledVector(_p, hg);
    _e.copy(D).multiplyScalar(d).sub(_k).normalize();
    basis(this.q1, _k, _h).multiply(this.i1);
    basis(this.q2, _e, _h).multiply(this.i2);
  }
  prep(o) {
    const sg = this.sg, t = V3(o.t, sg), r = t.length();
    const P = { d: t.normalize(), r, p: V3(o.p, sg).normalize(), roll: 0, bend: o.bend || 0, aim: o.aim || 0, reach: o.reach || 0, open: o.open || 0 };
    this.solve(P.d, r * this.L, P.p);
    P.roll = twistOf(_a.copy(this.back).applyQuaternion(this.q2), V3(o.back, sg), _e);
    return P;
  }
  set(P) { const c = this.cur; c.d.copy(P.d); c.r = P.r; c.p.copy(P.p); c.roll = P.roll; c.bend = P.bend; c.aim = P.aim; c.reach = P.reach; c.open = P.open; }
  blend(name, w) {
    if (w <= 0.001) return;
    const P = this.poses[name];
    w = Math.min(w, 1.15); const c = this.cur, wc = Math.min(w, 1);
    _q.setFromUnitVectors(c.d, P.d); _q2.identity().slerp(_q, wc); c.d.applyQuaternion(_q2).normalize();
    c.p.lerp(P.p, wc); if (c.p.lengthSq() < 1e-4) c.p.copy(P.p); c.p.normalize();
    c.r = lerp(c.r, P.r, w); c.roll = lerp(c.roll, P.roll, wc); c.bend = lerp(c.bend, P.bend, wc);
    c.aim = lerp(c.aim, P.aim, wc); c.reach = lerp(c.reach, P.reach, wc); c.open = lerp(c.open, P.open, wc);
  }
  apply(chestInv) {
    const c = this.cur;
    _d.copy(c.d); _c.copy(c.p);
    if (c.aim > 0) { _b.copy(_d).applyQuaternion(chestInv); _d.lerp(_b, c.aim).normalize(); _b.copy(_c).applyQuaternion(chestInv); _c.lerp(_b, c.aim).normalize(); }
    this.up.position.copy(this.up.userData.rest).addScaledVector(_d, c.reach * this.L);
    this.solve(_d, c.r * this.L, _c);
    this.up.quaternion.copy(this.q1);
    const half = c.roll * 0.55;
    _q3.setFromAxisAngle(_e, half).multiply(this.q2);
    this.lo.quaternion.copy(this.q1).invert().multiply(_q3);
    // hand: remaining twist about the forearm, then wrist bend
    _q.setFromAxisAngle(this.d2, c.roll - half);
    _q2.setFromAxisAngle(this.bendAxis, c.bend);
    this.ha.quaternion.copy(_q).multiply(_q2);
    if (this.f1) {
      const k = 1 - clamp(c.open, 0, 1) * 0.85;
      this.f1.quaternion.setFromAxisAngle(this.curlAxis, k * 1.45);
      this.f2.quaternion.setFromAxisAngle(this.curlAxis, k * 1.7);
      this.th.quaternion.identity().slerp(this.thQ, k);
    }
  }
}

function chainQ(b, top, out, pos) {
  out.identity(); pos.set(0, 0, 0);
  for (let n = b; n && n !== top; n = n.parent) { pos.applyQuaternion(n.quaternion).add(n.position); out.premultiply(n.quaternion); }
  return out;
}

/**
 * Default arm poses. t: wrist offset from the shoulder in arm lengths (out, up, forward);
 * p: elbow direction; back: where the back of the hand faces.
 */
const POSES = {
  rest: { t: [0.38, -0.82, 0.12], p: [0.5, 0, -1], back: [1, 0, 0.3] },
  guard: { t: [-0.36, 0.2, 0.62], p: [0.3, -1, 0.15], back: [0.3, 0, 1] },
  flex: { t: [0.42, 0.5, 0.08], p: [1, -0.5, 0], back: [0, 0.3, -1] },
  over: { t: [0.35, 0.9, 0.08], p: [1, -0.3, -0.2], back: [0.2, 0, -1] },
  wide: { t: [0.8, 0.05, 0.3], p: [0.3, -1, -0.5], back: [0, 1, -0.3] },
  low: { t: [0.12, -0.62, 0.4], p: [1, 0.1, -0.6], back: [0.6, 0.3, 0.8] },
  cock: { t: [0.3, -0.15, -0.3], p: [0.6, -0.4, -1], back: [0.6, -0.6, 0.2] },
  punch: { t: [-0.3, 0.08, 0.98], p: [0.8, -0.6, 0], back: [0, 1, 0], aim: 0.85, reach: 0.1 },
  push: { t: [-0.3, -0.12, 0.92], p: [0.8, -0.6, 0], back: [0.8, 0.6, 0], aim: 0.8, reach: 0.1 },
  ko: { t: [0.85, 0.1, -0.15], p: [0.3, -1, 0], back: [0, 0, -1] },
  walk: { t: [0.3, -0.7, 0.3], p: [0.4, -0.3, -1], back: [1, 0, 0.2] },
};

function makeRig(ctx, R) {
  const B = ctx.B, top = ctx.bones[0];
  const sides = [1, -1].map((sg, i) => {
    const s = i ? 'R' : 'L';
    return { s, sg, i, arms: R.arms.map((A) => new Arm(B, A, sg)), leg: new Limb(ctx, 'thigh' + s, 'calf' + s, 'paw' + s, R.knee || [0.35, 0, 1]) };
  });
  const lag = new Spring(130, 10), tail = ctx.bones.filter((b) => b.name.startsWith('tail'));
  const cp = new THREE.Vector3();
  let py = 0, calm = 1, wag = 0;
  const fall = { tilt: -1.42, y: R.fallY, z: 0.4 };
  const en = R.energy ?? 1, toe = R.toe ?? 0.12;

  return (c) => {
    const { o, t, dt, mv, bat, gait, pivot } = c;
    const dn = clamp(o.down, 0, 1), live = 1 - dn, free = clamp(o.jaw, 0, 1);
    const acting = c.clip && c.clip !== 'fidget';
    const gm = acting ? 0 : mv; // share of the kit's gait still in the channels
    const gs = Math.sin(gait);
    calm += ((acting ? 0.25 : 1) - calm) * Math.min(1, dt * 8);

    const y = o.y + o.hy; if (dt > 0) lag.v += clamp((y - py) / dt, -3, 3) * dt * 4; py = y;
    const lg = clamp(lag.step(0, dt), -0.1, 0.1);

    // whole body
    const sh = o.shake * 0.005;
    pivot.position.set(o.x + Math.sin(t * 71) * sh, Math.max(o.y, 0) + Math.abs(Math.sin(t * 83)) * sh * 0.5 + dn * fall.y, o.z + dn * fall.z);
    pivot.rotation.set(o.tilt + dn * fall.tilt, o.spin, o.roll);

    // torso
    const bounce = Math.abs(Math.sin(t * 5)) * 0.012 * bat * (1 - mv) * calm * en;
    B.hips.position.y -= bounce + 0.01 * live;
    const lean = o.lean + (R.stoop || 0) * live;
    B.hips.rotation.set(lean * 0.2, o.twist * 0.3, o.side * 0.3);
    B.spine.rotation.set(lean * 0.42, o.twist * 0.35, o.side * 0.35);
    B.chest.rotation.set(lean * 0.42, o.twist * 0.35, o.side * 0.35);
    const br = 1 + (Math.sin(t * 2.6) * 0.01 + clamp(o.glow, 0, 1) * 0.015) * live;
    B.chest.scale.setScalar(br); B.head.scale.setScalar(1 / br);
    B.head.rotation.x += (R.chin || 0) * live;
    chainQ(B.chest, top, _cq, cp); _ci.copy(_cq).invert();

    for (const S of sides) {
      const { s, sg, i } = S;
      const fw = o['fw' + s] + gs * sg * 0.7 * gm, up = o['up' + s];
      const g = i ? o.ear : o.tCurl, h = i ? o.puff : o.by;
      S.arms.forEach((A, n) => {
        const second = n > 0, F = second ? g : fw, U = second ? h : up;
        A.set(A.poses.rest);
        if (mv > 0.01) A.blend('walk', mv * (A.A.walk ?? 0.7));
        A.blend('guard', o.aux);
        A.blend('low', o.fold);
        A.blend('wide', o.flap * live);
        A.blend('flex', U);
        A.blend('over', o.aux2);
        if (F > 0) A.blend('punch', F); else A.blend('cock', -F);
        A.blend('push', o.bz);
        A.blend('ko', dn);
        const cur = A.cur, w = live * calm;
        const idle = t * (2.4 + bat * 2.6) + i * 2.2 + n * 1.3;
        cur.d.y += (Math.sin(idle) * (0.025 + 0.03 * bat) * en * w) - lg * 1.2 * live;
        cur.d.z += Math.cos(idle) * 0.02 * en * w - gs * sg * (second ? -0.3 : 0.45) * mv * (A.A.swing ?? 1);
        cur.d.x += Math.sin(t * 1.3 + n) * 0.012 * w;
        cur.d.normalize();
        A.apply(_ci);
      });

      // legs
      const L = S.leg, fy = Math.max(0, o['fy' + s]);
      const fp = clamp(fy * 5, 0, 0.6) * (o.y > 0.02 ? 1 : 0.5);
      L.up.rotation.set(-0.05 - i * 0.15, 0, sg * 0.2, 'YXZ');
      L.lo.rotation.set(0.25 + i * 0.2, 0, 0, 'YXZ');
      L.end.rotation.set(0.7, 0, 0, 'YXZ');
      L.place(o.fx, fy + Math.sin(fp) * toe, o['fz' + s], fp, o.twist * 0.15, 0, free);
    }
    wag += dt * (3 + mv * 5 + o.happy * 8);
    tail.forEach((b, i) => b.rotation.set(lg * 2 * live - dn * 0.5, Math.sin(wag - i) * (0.12 + 0.2 * o.happy) * live + dn * 0.6, 0));
    R.pose?.(c);
  };
}

// ---------- assembly ----------

/**
 * Wraps a kit definition.
 *  skin: palette overrides { crest, gold, mark, dark, lips }
 *  body: GLSL for the baked skin (mArm, mArm2, mLeg in scope)
 *  belt: { band, sx, sy } shading for the belt
 *  skinFix(weights, x, y, z, boneIndex) adjusts baked weights
 *  rig: { arms, fall, ... }
 */
export function fighter(def) {
  const { skin = {}, body = '', belt: bl = {}, rig: R, skinFix, ...rest } = def;
  for (const A of R.arms) A.poses = { ...POSES, ...(A.poses || {}) };
  let fixed = null;
  const mod = make({
    res: 0.005, tris: 12000, floor: 0, blend: 0.03, skinSoft: 0.016, aoReach: 0.09,
    line: 0x2a2434, ao: 0x9890b8, glow: 0xffa060,
    shade: { rim: 0.45, soft: 0.1, ramp: 0.04, shade: 0xf0ecff, amb: 1.15 },
    ...rest,
    colors: colors(skin),
    glslHead: HEAD + (def.glslHead || ''),
    glsl: `{
  col = fPal(0, p.y); gSpec = 0.; gGlow = 0.; gSheen = .5;
  float mArm = cLayer(vP0.x), mLeg = cLayer(vP0.y), mArm2 = cLayer(vP1.w);
  if (vExt.w < .5) { ${body} }
  ${partsGLSL(bl)}
}`,
    rig: (ctx) => {
      const geo = ctx.mesh.geometry;
      if (fixed !== geo) { fixed = geo; fixSkin(geo, mod.sculpt(), skinFix); }
      return makeRig(ctx, R);
    },
  });
  return mod;
}

/**
 * Tidies baked skin weights. Where two unrelated bones meet across an edge the weight is
 * handed to their shared ancestor and eased outward, so the surface bends without tearing
 * and siblings still never share a vertex.
 */
function fixSkin(geo, S, extra) {
  const A = geo.attributes, P = A.position.array, SI = A.skinIndex.array, SW = A.skinWeight.array, X = A.aExt.array, I = geo.index.array;
  const n = P.length / 3, par = S.bones.map((b) => b.parent);
  let nb = 0; while (nb < n && X[nb * 4 + 3] === 0) nb++;
  const anc = (a, b) => { for (let d = 0; a >= 0; d++, a = par[a]) if (a === b) return d; return 99; };
  const kin = (a, b) => anc(a, b) < 99 || anc(b, a) < 99;
  const common = (a, b) => { while (anc(b, a) === 99) a = par[a]; return a; };
  const W = [];
  for (let i = 0; i < nb; i++) { const w = new Map(); for (let k = 0; k < 4; k++) { const v = SW[i * 4 + k]; if (v) w.set(SI[i * 4 + k], (w.get(SI[i * 4 + k]) || 0) + v / 255); } W.push(w); }
  const top = (w) => { let b = 0, m = -1; for (const [k, v] of w) if (v > m) { m = v; b = k; } return b; };
  const adj = Array.from({ length: nb }, () => []);
  for (let i = 0; i < I.length; i += 3) { if (I[i] >= nb) break; for (let e = 0; e < 3; e++) { const a = I[i + e], b = I[i + ((e + 1) % 3)]; adj[a].push(b); adj[b].push(a); } }
  const dom = W.map(top);
  // distance in edges from a seam between unrelated bones
  const RINGS = 3, dist = new Int8Array(nb).fill(99), via = new Int16Array(nb).fill(-1);
  let front = [];
  for (let i = 0; i < nb; i++) for (const j of adj[i]) if (!kin(dom[i], dom[j])) { dist[i] = 0; via[i] = common(dom[i], dom[j]); front.push(i); break; }
  for (let r = 1; r <= RINGS; r++) {
    const next = [];
    for (const i of front) for (const j of adj[i]) if (dist[j] === 99 && kin(dom[j], via[i])) { dist[j] = r; via[j] = via[i]; next.push(j); }
    front = next;
  }
  for (let i = 0; i < nb; i++) {
    if (via[i] < 0) continue;
    const k = 1 - dist[i] / (RINGS + 1), w = W[i]; let moved = 0;
    for (const [b, v] of w) if (b !== via[i] && anc(b, via[i]) < 99) { w.set(b, v * (1 - k)); moved += v * k; }
    w.set(via[i], (w.get(via[i]) || 0) + moved);
  }
  if (extra) for (let i = 0; i < nb; i++) extra(W[i], P[i * 3], P[i * 3 + 1], P[i * 3 + 2], S.bi);
  for (let i = 0; i < nb; i++) {
    const d = top(W[i]);
    const e = [...W[i]].filter(([b, v]) => v > 0.004 && kin(b, d)).sort((a, b) => b[1] - a[1]).slice(0, 4);
    const tot = e.reduce((s, x) => s + x[1], 0); let acc = 0;
    for (let k = 0; k < 4; k++) { const q = e[k] ? Math.round((e[k][1] / tot) * 255) : 0; SI[i * 4 + k] = e[k] ? e[k][0] : 0; SW[i * 4 + k] = q; acc += q; }
    SW[i * 4] = clamp(SW[i * 4] + 255 - acc, 0, 255);
  }
  A.skinIndex.needsUpdate = true; A.skinWeight.needsUpdate = true;
}
