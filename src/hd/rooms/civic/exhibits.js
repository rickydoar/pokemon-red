import * as THREE from 'three';
import { F, PI, TAU, Q, seg, curve } from './kit.js';

const BONE = 0xe6cba0, BONE2 = 0xb8946c, DARK = 0x4a3430;
const V = (a) => new THREE.Vector3(...a);
const arr = (v) => [v.x, v.y, v.z];
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const lerp3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const sm = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

/** Closed smooth outline through control points. */
function loop(pts, n = 32) { return new THREE.CatmullRomCurve3(pts.map(([x, y]) => V([x, y, 0])), true, 'centripetal').getSpacedPoints(n).slice(0, n).map((p) => [p.x, p.y]); }
const oval = (x, y, rx, ry, rot = 0, n = 14) => Array.from({ length: n }, (_, i) => { const a = (i / n) * TAU, c = Math.cos(a) * rx, s = Math.sin(a) * ry; return [x + c * Math.cos(rot) - s * Math.sin(rot), y + c * Math.sin(rot) + s * Math.cos(rot)]; });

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
  const ilium = loop([[-0.7, 0.05], [-0.55, 0.28], [0, 0.36], [0.5, 0.3], [0.68, 0.05], [0.55, -0.12], [0.25, -0.12], [0.15, -0.32], [-0.15, -0.32], [-0.28, -0.12], [-0.6, -0.08]], 36);
  for (const s of [-1, 1]) {
    K.m(BONE, F.bone); K.push(hip[0], hip[1] - 0.02, 0, 0, 0, 0.05);
    K.plate(ilium, [oval(0, -0.17, 0.09, 0.08)], (x, y) => 0.05 + 0.04 * sm(0.1, -0.3, y), (x, y) => s * (0.2 + 0.08 * sm(0.3, -0.3, y)), { b: 0.025, both: true });
    K.pop();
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
  K.push(head[0] - 0.05, head[1] + 0.08, head[2], -0.38, 0, -0.16, 1.15);
  skull(K);
  K.pop();
  // armature
  K.m(0x4a4650, F.metal);
  for (const t of [0.28, 0.5, 0.72]) { const p = at(t); K.cyl(p[0], 0, p[2], 0.028, 0.028, p[1], 6, { top: false }); K.cyl(p[0], 0, p[2], 0.15, 0.1, 0.05, 10); }
}

/**
 * Rounded shell along X, pierced by elliptical openings on both flanks.
 * prof(x) -> [halfWidth, yBottom, yTop]; holes: [cx, cy, rx, ry, rot].
 */
function shellX(K, x0, x1, prof, holes, nu = 44, nv = 40) {
  const pt = (x, a, k = 1) => {
    const [w, y0, y1] = prof(x), c = Math.cos(a), s = Math.sin(a), cy = (y0 + y1) / 2, hy = (y1 - y0) / 2;
    const z = Math.sign(c) * Math.pow(Math.abs(c), 0.6) * w * (1 - 0.3 * Math.max(0, s)), y = Math.sign(s) * Math.pow(Math.abs(s), 0.75) * hy;
    return [x, cy + y * k, z * k];
  };
  const dist = (x, y, h) => { const dx = x - h[0], dy = y - h[1], c = Math.cos(h[4] || 0), s = Math.sin(h[4] || 0); const u = (dx * c + dy * s) / h[2], v = (-dx * s + dy * c) / h[3]; return [Math.hypot(u, v), u, v]; };
  const G = [];
  for (let i = 0; i <= nu; i++) {
    const row = [];
    for (let j = 0; j <= nv; j++) {
      const x = x0 + ((x1 - x0) * i) / nu, a = (j / nv) * TAU - PI / 2, p = pt(x, a);
      let hole = -1, d = 9;
      if (Math.abs(Math.cos(a)) > 0.3) holes.forEach((h, hi) => { const q = dist(p[0], p[1], h)[0]; if (q < d) { d = q; hole = hi; } });
      row.push({ x, a, p, hole, d });
    }
    G.push(row);
  }
  const inside = (i, j) => { const c = [G[i][j], G[i + 1][j], G[i + 1][j + 1], G[i][j + 1]]; const m = pt((c[0].x + c[1].x) / 2, (c[0].a + c[2].a) / 2); return Math.abs(Math.cos(c[0].a)) > 0.3 && holes.some((h) => dist(m[0], m[1], h)[0] < 1); };
  const cut = G.slice(0, nu).map((_, i) => Array.from({ length: nv }, (_, j) => inside(i, j)));
  const isCut = (i, j) => i >= 0 && i < nu && cut[i][(j + nv) % nv];
  const ids = [], rim = [];
  for (let i = 0; i <= nu; i++) {
    ids.push([]); rim.push([]);
    for (let j = 0; j <= nv; j++) {
      const g = G[i][j], nc = [isCut(i, j), isCut(i - 1, j), isCut(i, j - 1), isCut(i - 1, j - 1)].filter(Boolean).length;
      let p = g.p.slice(), a = g.a;
      if (nc && nc < 4 && g.hole >= 0) {
        const h = holes[g.hole], [d, u, v] = dist(p[0], p[1], h), c = Math.cos(h[4] || 0), s = Math.sin(h[4] || 0);
        const eu = (u / (d || 1)) * h[2], ev = (v / (d || 1)) * h[3];
        const x = h[0] + eu * c - ev * s, y = h[1] + eu * s + ev * c;
        const [w, y0, y1] = prof(x), sy = Math.max(-0.98, Math.min(0.98, (y - (y0 + y1) / 2) / ((y1 - y0) / 2)));
        const sn = Math.sign(sy) * Math.pow(Math.abs(sy), 1 / 0.75), aa = Math.asin(sn);
        a = p[2] > 0 ? aa : PI - aa; p = pt(x, a);
      }
      const e = 0.02, pa = pt(p[0], a + e), pb = pt(p[0], a - e), pc = pt(Math.min(x1, p[0] + e), a), pd = pt(Math.max(x0, p[0] - e), a);
      const n = V(pa).sub(V(pb)).cross(V(pc).sub(V(pd))).normalize();
      if (n.y * Math.sin(a) + n.z * Math.cos(a) < 0) n.negate();
      ids[i].push(K.v(p[0], p[1], p[2], n.x, n.y, n.z, p[0], p[1], 0.8 + 0.25 * (n.y * 0.5 + 0.5)));
      rim[i].push(nc && nc < 4 ? [p, a] : null);
    }
  }
  const edges = [];
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
    if (cut[i][j]) continue;
    K.quad(ids[i][j], ids[i + 1][j], ids[i + 1][j + 1], ids[i][j + 1]);
    if (isCut(i + 1, j)) edges.push([rim[i + 1][j], rim[i + 1][j + 1]]);
    if (isCut(i - 1, j)) edges.push([rim[i][j], rim[i][j + 1]]);
    if (isCut(i, j + 1)) edges.push([rim[i][j + 1], rim[i + 1][j + 1]]);
    if (isCut(i, j - 1)) edges.push([rim[i][j], rim[i + 1][j]]);
  }
  const c0 = K.c;
  for (const [A, B] of edges) {
    if (!A || !B) continue;
    const ia = pt(A[0][0], A[1], 0.7), ib = pt(B[0][0], B[1], 0.7);
    const q = [K.v(...A[0], 0, 0.5, Math.sign(A[0][2]), 0, 0, 0.75), K.v(...B[0], 0, 0.5, Math.sign(B[0][2]), 0, 0, 0.75), K.v(...ib, 0, 0.5, Math.sign(B[0][2]), 0, 0, 0.35), K.v(...ia, 0, 0.5, Math.sign(A[0][2]), 0, 0, 0.35)];
    K.tri(q[0], q[1], q[2]); K.tri(q[0], q[2], q[3]); K.tri(q[0], q[2], q[1]); K.tri(q[0], q[3], q[2]);
  }
  for (const [i, sg] of [[0, -1], [nu, 1]]) { const x = G[i][0].x, [, y0, y1] = prof(x), c = K.v(x + sg * 0.01, (y0 + y1) / 2, 0, sg, 0, 0); for (let j = 0; j < nv; j++) K.otri(c, ids[i][j], ids[i][j + 1]); }
  // dark interior
  const fx = K.fx; K.m(DARK);
  K.grid(16, 16, (u, v) => pt(x0 + (x1 - x0) * (0.03 + u * 0.94), v * TAU, 0.72), { n: (p) => [0, 0.3, p[2]] });
  K.c = c0; K.fx = fx;
  return pt;
}

/** Skull with its origin at the neck joint and the snout toward +X. */
function skull(K) {
  const prof = (x) => {
    const u = Math.max(0, (x - 1.12) / 0.3), r0 = Math.max(0, (-0.06 - x) / 0.18);
    const end = Math.sqrt(Math.max(0.03, 1 - u * u)) * Math.sqrt(Math.max(0.05, 1 - r0 * r0));
    const w = (0.32 - 0.16 * sm(0.15, 0.8, x)) * (0.3 + 0.7 * end), top = 0.42 - 0.16 * sm(0.25, 1.2, x), bot = -0.2;
    const mid = (top + bot) / 2 - 0.06 * u, hh = ((top - bot) / 2) * (0.3 + 0.7 * end);
    return [Math.max(0.01, w), mid - hh, mid + hh];
  };
  K.m(BONE, F.bone);
  const pt = shellX(K, -0.24, 1.42, prof, [[0.33, 0.12, 0.12, 0.14, -0.15], [0.75, 0.06, 0.2, 0.11, -0.12], [0.06, 0.1, 0.065, 0.13, 0.15], [1.1, 0.08, 0.06, 0.035, -0.2]], seg(72, 48), seg(60, 40));
  for (const s of [-1, 1]) {
    const on = (x, a, k = 1) => pt(x, s > 0 ? a : PI - a, k);
    K.m(BONE, F.bone);
    K.tube(curve([on(0.16, 0.9, 0.97), on(0.33, 1.05, 1.05), on(0.52, 0.9, 0.97)], 6), (t) => 0.025 + 0.04 * Math.sin(t * PI), 7, { cap: true });
    const h0 = on(-0.05, 0.8, 0.95);
    K.tube(curve([h0, add(h0, [-0.14, 0.12, s * 0.06]), add(h0, [-0.3, 0.17, s * 0.1])], 6), (t) => 0.07 * (1 - t * 0.9), 8);
    K.tube(curve([on(-0.05, -0.55, 0.97), on(0.2, -0.62, 1.03), on(0.48, -0.6, 0.97)], 6), (t) => 0.025 + 0.03 * Math.sin(t * PI), 6, { cap: true });
    K.m(0xfff6e2, F.gloss);
    for (let i = 0; i < 9; i++) { const x = 0.5 + i * 0.095, b = on(x, -0.85, 0.92), l = 0.11 + 0.07 * Math.sin((i / 8) * PI) + (i % 2) * 0.02; K.tube([b, add(b, [-0.005, -l * 0.6, 0]), add(b, [-0.035, -l, 0])], (t) => 0.03 * (1 - t * 0.92), 6); }
  }

  K.push(0.0, -0.2, 0, 0, 0, -0.3);
  const jaw = loop([[-0.14, 0.03], [0.1, 0.07], [0.4, 0.0], [0.85, -0.02], [1.2, 0.0], [1.26, -0.1], [1.12, -0.17], [0.7, -0.19], [0.3, -0.27], [0.0, -0.18]], 40);
  const jh = (x) => (prof(Math.min(x, 1.1))[0] - 0.07) * (1 - 0.5 * sm(1.0, 1.28, x));
  for (const s of [-1, 1]) {
    K.m(BONE, F.bone);
    K.plate(jaw, [oval(0.3, -0.11, 0.13, 0.05, 0, 12)], () => 0.05, (x) => s * jh(x), { b: 0.03, both: true });
    K.m(0xfff6e2, F.gloss);
    for (let i = 0; i < 7; i++) { const x = 0.55 + i * 0.1, z = s * jh(x); spike(K, [x, -0.03, z], [x - 0.02, 0.1 + (i % 2) * 0.03, z], 0.026, 5); }
  }
  K.m(BONE, F.bone); K.ball(1.2, -0.08, 0, 0.08, 0.08, jh(1.2) + 0.05, 10, 6);
  K.pop();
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
  K.loft(pts, sec, seg(28, 18), { shape, cap: true, ao: 0.08, col: (t, a, s) => (s < -0.2 - 0.1 * sm(0.7, 0.9, t) || t > 0.95 ? BK : WH) });
  // patch on the hull
  const patch = (t0, t1, a0, a1, k = 1.012) => K.grid(3, 3, (u, v) => surf(t0 + (t1 - t0) * u, a0 + (a1 - a0) * v, k), { n: (p) => [0.3, p[1] + 0.1, p[2]] });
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
