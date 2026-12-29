import * as THREE from 'three';
import { F, PI, TAU, Q, seg, curve, part, mix } from './kit.js';
import { smin, smax, ell, cap, cap2, ext, sculpt } from './sculpt.js';

const BONE = 0xe8d0a8, BONE2 = 0xb8946c;
const V = (a) => new THREE.Vector3(...a);
const arr = (v) => [v.x, v.y, v.z];
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const lerp3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const sm = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

/** Long bone with knobbed ends. */
function longBone(K, a, b, r, bow = [0, 0, 0], n = 8) {
  const m = add(lerp3(a, b, 0.5), bow), steps = r > 0.05 ? 10 : 6;
  const pts = curve([a, lerp3(a, m, 0.5), m, lerp3(m, b, 0.5), b], steps);
  K.m(K.vary(BONE, 0.05), F.bone);
  K.tube(pts, (t) => { const e = Math.abs(t * 2 - 1); return r * (0.72 + 0.85 * sm(0.45, 0.85, e)) * (e > 0.99 ? 0.55 : 1); }, n, { cap: true, k: (t) => 0.9 + 0.12 * Math.sin(t * PI) });
}
function spike(K, a, b, r, n = 6) { K.tube([a, lerp3(a, b, 0.5), b], (t) => r * (1 - t * 0.92), n); }
function claw(K, a, dir, len, r) {
  const m = add(a, [dir[0] * len * 0.6, len * 0.12 + dir[1] * len * 0.4, dir[2] * len * 0.6]), e = add(a, [dir[0] * len, dir[1] * len - len * 0.35, dir[2] * len]);
  K.m(BONE2, F.bone); K.tube(curve([a, m, e], 5), (q) => r * (1 - q * 0.93), 6);
}

/**
 * Theropod skeleton with a crested skull. Stands on y=0, faces +X, about 6.4 m long.
 */
export function skeleton(K) {
  const n = seg(10, 7);
  const ctrl = [[-3.3, 1.7, 0.7], [-2.5, 1.95, 0.35], [-1.5, 2.2, 0.08], [-0.5, 2.35, 0], [0.4, 2.42, 0], [1.05, 2.4, 0.03], [1.5, 2.6, 0.1], [1.72, 3.0, 0.2], [2.0, 3.22, 0.32]];
  const sp = new THREE.CatmullRomCurve3(ctrl.map(V)), total = sp.getLength();
  const at = (t) => arr(sp.getPointAt(t));
  const rad = (t) => 0.035 + 0.115 * Math.sin(Math.min(1, t * 1.2) * PI * 0.72);
  K.m(BONE2, F.bone); K.tube(sp.getSpacedPoints(40), (t) => rad(t) * 0.6, 6);
  const NV = Math.round(36 * Math.max(0.7, Math.min(1, Q)));
  for (let i = 0; i < NV; i++) {
    const t = 0.02 + (i / (NV - 1)) * 0.97, p = sp.getPointAt(t), T = sp.getTangentAt(t), r = rad(t);
    const S = new THREE.Vector3().crossVectors(T, new THREE.Vector3(0, 1, 0)).normalize(), U = new THREE.Vector3().crossVectors(S, T);
    K.basis(p, T, U, S);
    K.m(K.vary(BONE, 0.06), F.bone);
    const L = (total / NV) * 0.44;
    K.loft([[-L, 0, 0], [-L * 0.8, 0, 0], [0, 0, 0], [L * 0.8, 0, 0], [L, 0, 0]], (u, j) => { const k = [0.6, 1.15, 0.85, 1.15, 0.6][j]; return [r * k, r * k]; }, 7);
    const sh = r * (1.4 + 1.5 * sm(0.25, 0.5, t) * (1 - sm(0.8, 0.95, t)));
    K.loft([[0, r * 0.5, 0], [-L * 0.3, r * 0.5 + sh * 0.6, 0], [-L * 0.6, r * 0.5 + sh, 0]], (u) => [r * 0.3, L * (0.85 - u * 0.3)], 5, { up: [1, 0, 0], cap: true });
    if (t > 0.15 && t < 0.8) for (const s of [-1, 1]) spike(K, [0, r * 0.3, 0], [-L * 0.2, r * 0.6, s * r * 2.3], r * 0.42, 4);
    if (t > 0.1 && t < 0.45) spike(K, [0, -r * 0.5, 0], [-L, -r * 0.5 - sh * 1.5, 0], r * 0.42, 4);
    K.pop();
  }
  // rib cage
  const NR = 10;
  for (let i = 0; i < NR; i++) {
    const u = i / (NR - 1), t = 0.585 + u * 0.2, p = at(t);
    const len = 0.6 + 0.62 * Math.sin(PI * (0.18 + u * 0.72)), w = 0.38 + 0.22 * Math.sin(PI * (0.15 + u * 0.7));
    for (const s of [-1, 1]) {
      K.m(K.vary(BONE, 0.05), F.bone);
      K.tube(curve([add(p, [0, 0.06, s * 0.1]), add(p, [-0.03, 0.04, s * w * 0.75]), add(p, [-0.1, -len * 0.35, s * w]), add(p, [-0.2, -len * 0.75, s * w * 0.82]), add(p, [-0.26, -len, s * w * 0.28])], 10), (q) => 0.05 - q * 0.028, 6, { cap: true, k: (q) => 1.05 - q * 0.2 });
    }
  }
  // gastralia along the belly
  K.m(BONE2, F.bone);
  for (let i = 0; i < 5; i++) { const p = add(at(0.62 + i * 0.03), [-0.25, -1.18, 0]); for (const s of [-1, 1]) K.tube(curve([p, add(p, [-0.05, 0.03, s * 0.18]), add(p, [-0.14, 0.14, s * 0.3])], 4), 0.018, 4); }

  // pelvis
  const hip = at(0.5);
  K.push(hip[0], hip[1] - 0.02, 0, 0, 0, 0.05);
  K.stamp(part('pelvis', (K) => {
    K.m(BONE, F.bone);
    sculpt(K, (x, y, z0) => {
      const z = Math.abs(z0);
      let d2 = cap2(x, y, -0.6, 0.08, 0.0, 0.14, 0.1, 0.2);
      d2 = smin(d2, cap2(x, y, 0.0, 0.14, 0.52, 0.06, 0.2, 0.15), 0.1);
      d2 = smin(d2, cap2(x, y, 0, 0.05, 0, -0.2, 0.2, 0.17), 0.1);
      const mid = 0.17 + 0.1 * sm(0.3, -0.25, y) + 0.06 * sm(0.2, 0.65, x);
      let d = ext(d2, Math.abs(z - mid) - (0.04 + 0.04 * sm(0.05, -0.25, y)), 0.035);
      d = smin(d, cap(x, y, z, -0.12, -0.06, mid + 0.05, 0.14, -0.06, mid + 0.05, 0.05), 0.05);
      return smax(d, -cap2(x, y, 0, -0.2, 0.01, -0.2, 0.1), 0.03);
    }, [-0.8, -0.45, -0.45], [0.78, 0.42, 0.45], 0.035, (x, y, z, ao, ny) => { K.c = mix(BONE2, BONE, sm(0.2, 0.9, ao)); return (0.6 + 0.45 * ao) * (0.92 + 0.1 * ny); });
  }));
  K.pop();
  for (const s of [-1, 1]) {
    longBone(K, add(hip, [0.15, -0.3, s * 0.24]), add(hip, [0.55, -1.15, s * 0.05]), 0.055);
    longBone(K, add(hip, [-0.15, -0.3, s * 0.24]), add(hip, [-0.7, -0.95, s * 0.06]), 0.05);
  }
  K.m(BONE, F.bone); K.ball(hip[0] + 0.55, hip[1] - 1.18, 0, 0.32, 0.09, 0.1, 10, 6);
  // legs in mid stride
  for (const s of [-1, 1]) {
    const st = s * 0.38, z = s * 0.46;
    const H = add(hip, [0, -0.2, s * 0.36]), Kn = [hip[0] + 0.5 + st * 0.6, 1.32, z], An = [hip[0] - 0.05 + st, 0.52, z], Ft = [hip[0] + 0.15 + st * 1.25, 0.1, z];
    K.m(BONE, F.bone); K.ball(...H, 0.14, 0.14, 0.14, 10, 7);
    longBone(K, H, Kn, 0.11, [0.09, 0, 0], n);
    K.ball(...Kn, 0.14, 0.13, 0.14, 10, 7);
    longBone(K, Kn, An, 0.095, [0, 0, 0], n);
    longBone(K, add(Kn, [-0.06, -0.05, s * 0.12]), add(An, [-0.03, 0.05, s * 0.09]), 0.04);
    for (let i = -1; i <= 1; i++) {
      const f = add(Ft, [0, 0, i * 0.1]);
      longBone(K, add(An, [0, 0, i * 0.06]), f, 0.045);
      const m1 = add(f, [0.26, -0.04, i * 0.11]), m2 = add(m1, [0.2 - Math.abs(i) * 0.06, 0, i * 0.08]);
      longBone(K, f, m1, 0.04, [0, 0, 0], 6); longBone(K, m1, m2, 0.035, [0, 0, 0], 6);
      claw(K, m2, [1, 0, i * 0.3], 0.2, 0.04);
    }
  }
  // shoulders and arms
  const sh = at(0.785);
  for (const s of [-1, 1]) {
    longBone(K, add(sh, [-0.5, -0.12, s * 0.46]), add(sh, [0.08, -0.7, s * 0.42]), 0.07, [0, 0, s * 0.07]);
    const a = add(sh, [0.08, -0.72, s * 0.42]), b = add(a, [-0.02, -0.38, s * 0.14]), c = add(b, [0.38, -0.06, 0]);
    longBone(K, a, b, 0.045); longBone(K, b, c, 0.035);
    for (const o of [-0.05, 0.05]) claw(K, add(c, [0, 0, o]), [0.8, -0.6, 0], 0.22, 0.03);
  }
  const head = at(1);
  K.push(head[0] - 0.02, head[1] + 0.06, head[2], -0.38, 0, -0.14, 1.12);
  skull(K);
  K.pop();
  // armature
  K.m(0x4a4650, F.metal);
  for (const t of [0.28, 0.5, 0.72]) { const p = at(t); K.cyl(p[0], 0, p[2], 0.028, 0.028, p[1], 6, { top: false }); K.cyl(p[0], 0, p[2], 0.15, 0.1, 0.05, 10); }
}

/** Skull with its origin at the neck joint and the snout toward +X. */
function skull(K) {
  K.stamp(part('skull', (K) => {
    const h = Q < 0.6 ? 0.038 : 0.028;
    const width = (x, y) => 0.31 - 0.18 * sm(0.1, 0.85, x) - 0.015 * sm(0.9, 1.3, x) - 0.1 * sm(0.02, 0.42, y) * (1 - sm(0.6, 1.2, x) * 0.55) - 0.03 * sm(-0.05, -0.2, y);
    const side = (x, y) => {
      let d = cap2(x, y, 0.05, 0.12, 0.32, 0.13, 0.3, 0.29);
      d = smin(d, cap2(x, y, 0.4, 0.08, 0.95, 0.06, 0.25, 0.19), 0.12);
      d = smin(d, cap2(x, y, 0.95, 0.05, 1.32, -0.03, 0.18, 0.14), 0.08);
      d = smin(d, cap2(x, y, -0.08, -0.14, 0.3, -0.12, 0.1, 0.09), 0.08);
      d = smin(d, cap2(x, y, 0.5, -0.1, 1.32, -0.1, 0.08, 0.07), 0.06);
      d = smin(d, cap2(x, y, -0.12, 0.3, 0.1, 0.3, 0.1, 0.12), 0.08);
      return d;
    };
    const holes = (x, y) => {
      let d = cap2(x, y, 0.3, 0.17, 0.27, -0.02, 0.115, 0.06); // orbit
      d = Math.min(d, cap2(x, y, 0.6, 0.07, 0.98, 0.02, 0.13, 0.06)); // antorbital
      d = Math.min(d, cap2(x, y, 0.02, 0.2, -0.02, -0.02, 0.07, 0.055)); // temporal
      d = Math.min(d, cap2(x, y, 1.2, 0.05, 1.3, 0.02, 0.035, 0.025)); // naris
      return d;
    };
    const upper = (x, y, z0) => {
      const z = Math.abs(z0), w = width(x, y);
      const sd = side(x, y);
      let d = ext(sd, z - w, 0.1);
      // hollow the interior, leaving a palate and a braincase
      d = smax(d, -ext(sd + 0.075, z - (w - 0.075), 0.04), 0.02);
      d = smax(d, -ell(x, y, z, 0.04, 0.38, 0.1, 0.1, 0.12, 0.05), 0.03); // upper temporal opening
      d = smax(d, -holes(x, y), 0.03);
      d = smin(d, ell(x, y, z, 0.08, 0.12, 0, 0.2, 0.2, 0.13), 0.05);
      d = smin(d, cap(x, y, z, 0.16, 0.3, 0.2, 0.44, 0.3, 0.15, 0.05, 0.06), 0.05); // brow
      d = smin(d, cap(x, y, z, 0.45, 0.3, 0.15, 0.4, 0.45, 0.19, 0.055, 0.02), 0.04); // brow horn
      d = smin(d, cap(x, y, z, 0.0, -0.12, 0.27, 0.5, -0.1, 0.19, 0.055, 0.04), 0.05); // cheek
      d = smin(d, cap(x, y, z, -0.1, 0.0, 0.26, -0.1, -0.2, 0.25, 0.06, 0.06), 0.05); // quadrate
      d = smin(d, cap(x, y, z, 0.7, 0.27, 0, 1.2, 0.16, 0, 0.03, 0.025), 0.06); // nasal ridge
      // crest horns
      d = smin(d, cap(x, y, z, -0.05, 0.3, 0.16, -0.25, 0.5, 0.27, 0.085, 0.05), 0.07);
      d = smin(d, cap(x, y, z, -0.25, 0.5, 0.27, -0.5, 0.55, 0.33, 0.05, 0.02), 0.04);
      return d;
    };
    const shade = (inner) => (x, y, z, ao, ny) => { K.c = mix(BONE2, BONE, sm(0.2, 0.9, ao) * (inner(x, y, Math.abs(z)) ? 0.3 : 1)); return (0.55 + 0.5 * ao) * (0.9 + 0.12 * ny); };
    K.m(BONE, F.bone);
    sculpt(K, upper, [-0.6, -0.36, -0.42], [1.56, 0.66, 0.42], h, shade((x, y, z) => x > -0.15 && z < width(x, y) - 0.06 && side(x, y) < -0.03));
    K.m(0xfff6e2, F.gloss);
    for (const s of [-1, 1]) for (let i = 0; i < 11; i++) {
      const x = 0.5 + i * 0.085, z = s * (width(x, -0.12) - 0.04), l = (0.1 + 0.09 * Math.sin((i / 10) * PI * 0.9)) * (i % 2 ? 0.85 : 1), b = [x, -0.13, z];
      K.tube([b, add(b, [0, -l * 0.55, 0]), add(b, [-0.03, -l, 0])], (t) => 0.03 * (1 - t * 0.93), 6);
    }
    // mandible
    const jw = (x) => (width(x - 0.1, -0.15) - 0.06) * (1 - 0.75 * sm(1.15, 1.45, x));
    const jside = (x, y) => {
      let d = cap2(x, y, 0.0, -0.03, 0.4, -0.1, 0.08, 0.15);
      d = smin(d, cap2(x, y, 0.4, -0.12, 1.38, -0.07, 0.13, 0.075), 0.1);
      return smin(d, cap2(x, y, 0.3, 0.0, 0.5, -0.03, 0.07, 0.06), 0.06);
    };
    const lower = (x, y, z0) => {
      const z = Math.abs(z0), th = 0.05 - 0.012 * sm(0.5, 1.3, x);
      let d = ext(jside(x, y), Math.abs(z - jw(x)) - th, 0.035);
      d = smax(d, -cap2(x, y, 0.28, -0.1, 0.52, -0.11, 0.06, 0.035), 0.02);
      return smin(d, ell(x, y, z, 1.4, -0.07, 0, 0.07, 0.075, 0.07), 0.04);
    };
    K.push(-0.1, -0.22, 0, 0, 0, -0.24);
    K.m(BONE, F.bone);
    sculpt(K, lower, [-0.16, -0.34, -0.36], [1.54, 0.14, 0.36], h, shade(() => false));
    K.m(0xfff6e2, F.gloss);
    for (const s of [-1, 1]) for (let i = 0; i < 9; i++) { const x = 0.68 + i * 0.085, z = s * jw(x); spike(K, [x, -0.03, z], [x - 0.02, 0.12 + (i % 2) * 0.03, z], 0.026, 6); }
    K.pop();
  }));
}

/** Space shuttle orbiter, nose toward +X, about 3.7 m long. */
export function shuttle(K) {
  const WH = 0xf7f5f0, BK = 0x3c3e4e, GR = 0xa8acb8;
  const N = 28, X0 = -1.7, LEN = 3.6, pts = []; for (let i = 0; i <= N; i++) pts.push([X0 + (i / N) * LEN, 0, 0]);
  const sec = (t) => {
    let w = 0.4, h = 0.4, oy = 0;
    if (t > 0.64) { const u = (t - 0.64) / 0.36; const k = Math.sqrt(Math.max(0.004, 1 - Math.pow(u, 1.6))); w = 0.4 * k * (1 - u * 0.25); h = 0.4 * k * (1 - u * 0.2) + 0.04 * Math.sin(Math.min(1, u * 2.5) * PI); oy = -0.15 * Math.pow(u, 1.5); }
    return [w, h, oy];
  };
  const shape = (c, s) => [Math.sign(c) * Math.pow(Math.abs(c), 0.8), s < 0 ? -Math.pow(-s, 0.55) * 0.7 : Math.pow(s, 0.9)];
  const surf = (t, a, k = 1) => { const [w, h, oy] = sec(t), [c, s] = shape(Math.cos(a), Math.sin(a)); return [X0 + t * LEN, s * h * k + oy, c * w * k]; };
  K.m(WH, F.gloss);
  K.loft(pts, sec, seg(32, 20), { shape, cap: true, ao: 0.08 });
  // black heat shield with a clean edge
  K.m(BK, F.gloss);
  K.grid(seg(40, 24), 16, (u, v) => { const t = u, e = 0.22 + 0.1 * sm(0.7, 0.9, t); return surf(t, PI + e + v * (PI - 2 * e), 1.012); }, { n: (p, n) => (n[1] * p[1] + n[2] * p[2] < 0 ? n.map((q) => -q) : n) });
  K.grid(6, 28, (u, v) => surf(0.962 + u * 0.038, v * TAU, 1.03), { n: (p) => [0.5, p[1] + 0.12, p[2]] });
  // patch on the hull
  const patch = (t0, t1, a0, a1, k = 1.012) => K.grid(3, a1 - a0 > 1 ? 12 : 3, (u, v) => surf(t0 + (t1 - t0) * u, a0 + (a1 - a0) * v, k), { n: (p) => [0.3, p[1] + 0.1, p[2]] });
  K.m(0x26304c, F.gloss);
  for (let i = 0; i < 6; i++) { const a = PI / 2 + (i - 3) * 0.3 + 0.03, d = Math.abs(i - 2.5) * 0.008; patch(0.735 - d, 0.79 - d, a, a + 0.25, 1.025); }
  patch(0.62, 0.66, PI / 2 - 0.3, PI / 2 - 0.12, 1.015); patch(0.62, 0.66, PI / 2 + 0.12, PI / 2 + 0.3, 1.015);
  // payload doors
  K.m(GR);
  patch(0.14, 0.6, PI / 2 - 0.02, PI / 2 + 0.02);
  for (const t of [0.14, 0.255, 0.37, 0.485, 0.6]) patch(t, t + 0.006, 0.45, PI - 0.45);
  patch(0.14, 0.6, 0.44, 0.48); patch(0.14, 0.6, PI - 0.48, PI - 0.44);
  // delta wings with a thick root
  for (const s of [-1, 1]) {
    const wing = [[0.95, 0.3], [0.35, 0.5], [-0.2, 0.72], [-0.95, 1.38], [-1.15, 1.45], [-1.55, 1.42], [-1.62, 0.3]];
    const mk = (f) => wing.map(([x, z]) => { const [a, b] = f(x, z); return [a, b * s]; });
    K.m(GR, F.gloss); K.slab(mk((x, z) => [x + 0.03, z * 1.01]), -0.27, -0.19, { b: 0.03, back: true });
    K.m(BK); K.slab(mk((x, z) => [x, z]), -0.29, -0.24, { b: 0.02, back: true });
    K.m(WH, F.gloss); K.slab(mk((x, z) => [-1.6 + (x + 1.6) * 0.95, z * 0.97]), -0.22, -0.15, { b: 0.035, back: true });
    K.m(GR); K.box(-1.36, -0.148, s * 0.9, 0.018, 0.008, 0.95, { b: 0 }); K.box(-1.48, -0.148, s * 0.9, 0.24, 0.008, 0.018, { b: 0 });
    // roundel
    K.m(0xd8483c); K.cyl(-1.05, -0.152, s * 0.95, 0.15, 0.15, 0.008, 20, { b: 0 });
    K.m(WH); K.cyl(-1.05, -0.146, s * 0.95, 0.1, 0.1, 0.008, 20, { b: 0 });
    K.m(0x3a5ab0); K.cyl(-1.05, -0.14, s * 0.95, 0.06, 0.06, 0.008, 16, { b: 0 });
    // OMS pods
    K.m(WH, F.gloss); K.loft(Array.from({ length: 11 }, (_, i) => [-1.85 + i * 0.1, 0.27, s * 0.32]), (t) => { const k = t < 0.05 ? 0.85 : Math.sqrt(Math.max(0.02, 1 - t * t)); return [0.18 * k, 0.18 * k]; }, 12, { cap: true });
  }
  // tail fin
  K.m(WH, F.gloss); K.extrude([[-0.9, 0.3], [-1.62, 1.3], [-2.0, 1.3], [-1.82, 0.3]], -0.045, 0.045, { b: 0.025 });
  K.m(GR); K.beam([-0.92, 0.34, 0], [-1.62, 1.3, 0], 0.1, 0.07, { b: 0.02 });
  K.m(0xd8483c); K.extrude([[-1.42, 0.92], [-1.53, 1.08], [-1.95, 1.08], [-1.92, 0.92]], -0.05, 0.05, { b: 0 });
  K.m(GR); K.beam([-1.68, 0.45, 0], [-1.86, 1.25, 0], 0.095, 0.015, { b: 0 });
  // engines
  K.m(BK); K.box(-1.72, 0.0, 0, 0.1, 0.6, 0.66, { b: 0.04 }); K.box(-1.85, -0.26, 0, 0.35, 0.05, 0.7, { b: 0.02 });
  for (const [y, z] of [[0.16, 0], [-0.1, 0.18], [-0.1, -0.18]]) {
    K.push(-1.74, y, z, 0, 0, PI / 2); K.m(0x9a9caa, F.metal);
    K.lathe(0, 0, 0, [[0.07, 0], [0.1, 0.12], [0.16, 0.32], [0.14, 0.32, 0.4], [0.05, 0.1, 0.2], [0, 0.08, 0.2]], 16, { crease: 0.5 }); K.pop();
  }
}

export function ammonite(K, r, col = 0xd8b888) {
  const pts = []; for (let i = 0; i <= 72; i++) { const t = i / 72, a = t * 15, d = r * (0.06 + 0.7 * t * t); pts.push([Math.cos(a) * d, Math.sin(a) * d, 0]); }
  K.m(col, F.bone);
  K.tube(pts, (t) => r * (0.05 + 0.36 * t * t) * (1 + 0.07 * Math.sin(t * 150)), seg(12, 8), { cap: true, k: (t) => 0.82 + 0.18 * Math.sin(t * 150) });
}
export function domeFossil(K, r) {
  K.m(0xb88458, F.bone);
  K.loft(Array.from({ length: 13 }, (_, i) => [(-1 + i / 6) * r, 0, 0]), (t) => { const k = Math.sqrt(Math.max(0.03, 1 - (t * 2 - 1) ** 2)); return [r * 0.85 * k, r * 0.6 * k]; }, 18, { shape: (c, s) => [c, s < 0 ? s * 0.2 : s], ao: 0.3 });
  K.m(0x8a5a40, F.bone); for (const o of [-0.45, -0.15, 0.15]) K.tube(Array.from({ length: 11 }, (_, i) => { const a = (i / 10) * PI, k = Math.sqrt(1 - o * o); return [o * r, Math.sin(a) * r * 0.6 * k, Math.cos(a) * r * 0.85 * k]; }), r * 0.035, 4);
  K.e(0xff6040, 1.4); for (const s of [-1, 1]) K.ball(r * 0.6, r * 0.42, s * r * 0.25, r * 0.08);
}
export function gem(K, x, y, z, r, h, col, rx = 0, rz = 0, k = 1) {
  K.push(x, y, z, 0, rx, rz); K.e(col, k, F.soft);
  for (let i = 0; i < 6; i++) { const f = [1.3, 0.8, 1.0, 0.6, 1.1, 0.85][i]; K.lathe(0, 0, 0, [[r, 0, 0.6 * f], [r, h * 0.7, f], [0, h, 1.4 * f]], 1, { a0: (i / 6) * TAU, arc: TAU / 6, crease: 2 }); }
  K.pop();
}
