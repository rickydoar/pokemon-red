import * as THREE from 'three';
import { lerp, smooth } from '../../../../../core.js';
import { sculpt, smin, smax, ell, cap } from '../../../../../hd/rooms/civic/sculpt.js';
import { M, PI, TAU, SIDES, Q, seg, proto, curve, rgb, mix } from '../elite/kit.js';

// Dragon statues for Lance's sanctum. Heads face +Z.

export const PAL = { body: 0xa8323a, dark: 0x5a1c2c, belly: 0xc08848, gold: 0xe8b04a, horn: 0xf0dcb0, eye: 0xffc040, wing: 0xa02838 };

function headGeo(P, key, whiskers) {
  return proto('dhead' + key + whiskers, (K) => {
    const A = 0.3, ca = Math.cos(A), sa = Math.sin(A);
    const toJaw = (y, z) => { const py = y + 0.16, pz = z - 0.1; return [py * ca + pz * sa, pz * ca - py * sa]; };
    const fromJaw = (x, jy, jz) => [x, jy * ca - jz * sa - 0.16, jz * ca + jy * sa + 0.1];
    const sdf = (x, y, z) => {
      const ax = Math.abs(x);
      let d = ell(x, y, z, 0, 0.14, 0, 0.4, 0.34, 0.5);
      d = smin(d, cap(ax * 0.8, (y - 0.05) * 1.35, z, 0, 0.08, 0.2, 0, -0.02, 1.3, 0.3, 0.2), 0.12);
      d = smin(d, cap(x, y, z, 0, 0.3, 0.3, 0, 0.16, 1.2, 0.1, 0.08), 0.08); // snout ridge
      d = smin(d, ell(ax, y, z, 0.14, 0.12, 1.28, 0.11, 0.1, 0.13), 0.06);
      d = smin(d, cap(ax, y, z, 0.14, 0.3, 0.62, 0.38, 0.46, 0.0, 0.06, 0.13), 0.05); // brow
      d = smin(d, cap(ax, y, z, 0.3, 0.0, 0.2, 0.42, 0.02, -0.3, 0.16, 0.14), 0.1); // cheek
      d = smax(d, Math.min(-(y + 0.1), z - 0.15), 0.03);
      d = smax(d, -ell(ax, y, z, 0.3, 0.22, 0.42, 0.1, 0.06, 0.14), 0.03);
      const [jy, jz] = toJaw(y, z);
      const jaw = Math.min(cap(ax * 0.9, jy * 1.2, jz, 0.2, -0.06, 0, 0.06, -0.06, 1.1, 0.14, 0.1), ell(x, jy, jz, 0, -0.1, 0.55, 0.22, 0.07, 0.55));
      return smin(d, jaw, 0.05);
    };
    K.s(P.body, M.cut);
    const body = rgb(P.body), belly = rgb(P.belly), mouth = rgb(0x5a1018);
    sculpt(K, sdf, [-0.65, -0.75, -0.6], [0.65, 0.7, 1.6], Q < 0.6 ? 0.075 : 0.055, (x, y, z, ao, ny) => {
      const [jy] = toJaw(y, z);
      const inMouth = z > 0.3 && y < -0.04 && Math.abs(x) < 0.2 && ((y > -0.16 && ny < -0.5) || (y < -0.16 && jy > -0.08 && ny > 0.4));
      K.c = inMouth ? mouth : ny < -0.5 && y < -0.2 ? belly : body;
      return 0.55 + 0.55 * ao;
    });
    for (const s of SIDES) {
      K.glow(P.eye, 1.5); K.in(s * 0.27, 0.22, 0.43, s * 0.5, () => K.ball(0, 0, 0, 0.06, 0.045, 0.13, 8, 6), 1, -0.2);
      K.s(P.horn, M.gloss);
      for (let i = 0; i < 5; i++) { const z = 0.55 + i * 0.18, x = s * lerp(0.25, 0.15, i / 4), l = i === 3 ? 0.22 : 0.12; K.spike([x, -0.06, z], [x, -0.08 - l, z + 0.02], 0.04, 4); }
      for (let i = 0; i < 3; i++) { const z = 0.6 + i * 0.22, x = s * lerp(0.17, 0.11, i / 2); K.spike(fromJaw(x, -0.05, z), fromJaw(x, 0.1 + (i === 2 ? 0.06 : 0), z), 0.035, 4); }
      K.gold(P.gold);
      K.horn([[s * 0.24, 0.38, -0.1], [s * 0.42, 0.62, -0.55], [s * 0.52, 0.7, -1.15], [s * 0.48, 0.95, -1.7]], 0.13, 0.01, 7, 10);
      K.horn([[s * 0.44, 0.64, -0.65], [s * 0.55, 0.92, -0.75], [s * 0.56, 1.1, -0.95]], 0.06, 0.01, 5, 5);
      K.horn([[s * 0.4, 0.05, -0.25], [s * 0.68, 0.1, -0.65], [s * 0.8, 0.28, -1.05]], 0.1, 0.01, 6, 7);
      K.horn([[s * 0.36, -0.15, -0.15], [s * 0.58, -0.28, -0.5], [s * 0.66, -0.28, -0.8]], 0.07, 0.01, 5, 5);
      if (whiskers) K.horn([[s * 0.2, 0.02, 1.2], [s * 0.55, 0.05, 1.3], [s * 0.9, -0.25, 0.95], [s * 1.05, -0.2, 0.4], [s * 1.3, 0.1, 0.0]], 0.035, 0.008, 5, 14);
    }
    K.gold(P.gold);
    for (let i = 0; i < 4; i++) K.spike([0, 0.42 - i * 0.08, 0.15 - i * 0.2], [0, 0.72 - i * 0.06, -0.2 - i * 0.3], 0.08, 5);
    K.spike([0, 0.2, 1.05], [0, 0.4, 0.95], 0.06, 5);
    K.horn([fromJaw(0, -0.12, 0.8), fromJaw(0, -0.35, 0.7), fromJaw(0, -0.5, 0.45)], 0.07, 0.01, 5, 5);
  });
}

/** Dragon head about 1.4 long, looking along +Z. */
export function dragonHead(K, x, y, z, s, ry = 0, rx = 0, { pal = PAL, key = 'a', whiskers = false, rz = 0 } = {}) {
  K.in(x, y, z, ry, () => K.stamp(headGeo(pal, key, whiskers)), s, rx, rz);
}

/** Scaled serpent body along a path from tail (t=0) to neck (t=1). */
export function serpent(K, pts, r, { pal = PAL, n = 80, spines = 30, up = [0, 1, 0] } = {}) {
  const C = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)));
  const P = C.getSpacedPoints(n), rad = (t) => r * (0.08 + 0.92 * smooth(0, 0.45, t)) * lerp(1, 0.72, smooth(0.8, 1, t));
  // parallel transport frames so the belly stays consistent
  const fr = []; let N = new THREE.Vector3(...up);
  for (let i = 0; i <= n; i++) {
    const T = C.getTangentAt(i / n);
    N = N.clone().addScaledVector(T, -N.dot(T)); if (N.lengthSq() < 1e-4) N.set(1, 0, 0).addScaledVector(T, -T.x); N.normalize();
    fr.push({ T, N, B: new THREE.Vector3().crossVectors(T, N) });
  }
  const m = seg(14, 10), base = K.n, len = C.getLength(), body = rgb(pal.body), belly = rgb(pal.belly), dark = rgb(pal.dark);
  K.s(pal.body, M.scale);
  for (let i = 0; i <= n; i++) {
    const t = i / n, R = rad(t), { N: U, B } = fr[i];
    for (let j = 0; j <= m; j++) {
      const a = (j / m) * TAU, c = Math.cos(a), s = Math.sin(a), d = U.clone().multiplyScalar(c).addScaledVector(B, s);
      K.c = c < -0.85 ? belly : mix(body, dark, smooth(0.3, 1, c) * 0.8);
      K.v(P[i].x + d.x * R, P[i].y + d.y * R, P[i].z + d.z * R, d.x, d.y, d.z, (j / m) * 6, t * len * (1 / r), 0.85 + 0.15 * d.y);
    }
  }
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const a = base + i * (m + 1) + j; K.quad(a, a + 1, a + m + 2, a + m + 1); }
  K.gold(pal.gold);
  for (let k = 1; k < spines; k++) {
    const i = Math.round((k / spines) * n * 0.95), R = rad(i / n), { T, N: U } = fr[i];
    const b = P[i].clone().addScaledVector(U, R * 0.85), e = b.clone().addScaledVector(U, R * 0.6 + 0.08).addScaledVector(T, -R * 0.6);
    K.spike(b.toArray(), e.toArray(), R * 0.2 + 0.03, 5);
  }
  return { C, fr, P, rad };
}

function claw(K, x, y, z, s, ry, pal) {
  K.in(x, y, z, ry, () => {
    K.s(pal.body, M.cut); K.ball(0, 0.25, 0, 0.5, 0.32, 0.6, 10, 8);
    for (let i = -1; i <= 1; i++) { K.s(pal.body, M.cut); K.tube([[i * 0.25, 0.25, 0.3], [i * 0.4, 0.3, 0.7], [i * 0.45, 0.15, 0.95]], 0.15, 6); K.s(pal.horn, M.gloss); K.horn([[i * 0.45, 0.2, 0.9], [i * 0.48, 0.2, 1.15], [i * 0.5, -0.05, 1.3]], 0.11, 0.01, 5, 5); }
  }, s);
}

/** Bat-like wing in the XY plane, spreading toward +X. */
export function wing(K, s, pal = PAL, side = 1) {
  const X = (p) => [p[0] * s * side, p[1] * s, (p[2] || 0) * s];
  const root = [0, 0, 0], elbow = [1.6, 1.8, -0.3], wrist = [3.2, 3.6, -0.2];
  const tips = [[6.4, 4.6, -0.8], [6.6, 2.0, -1.0], [5.6, -0.4, -0.9], [3.6, -1.6, -0.6], [0.6, -1.2, 0]];
  K.s(pal.body, M.cut);
  K.tube(curve([root, elbow, wrist].map(X), 8), (t) => lerp(0.32, 0.18, t) * s, 8);
  K.ball(...X(wrist), 0.26 * s, 0.26 * s, 0.26 * s, 8, 6);
  K.gold(pal.gold); K.horn([wrist, [3.3, 4.4, -0.1], [3.0, 4.9, 0]].map(X), 0.16 * s, 0.01, 6, 6);
  const lerp3 = (a, b, t) => a.map((v, i) => lerp(v, b[i], t));
  for (let i = 0; i < tips.length; i++) {
    const mid = lerp3(wrist, tips[i], 0.5); mid[1] += 0.35;
    if (i < tips.length - 1) { K.s(pal.dark, M.cut); K.tube(curve([wrist, mid, tips[i]].map(X), 6), (t) => lerp(0.13, 0.03, t) * s, 5); }
    if (i === tips.length - 1) break;
    const A = tips[i], B = tips[i + 1], G = [];
    for (let v = 0; v <= 5; v++) {
      const row = [];
      for (let u = 0; u <= 6; u++) {
        const fu = u / 6, edge = lerp3(A, B, fu), sc = Math.sin(fu * PI) * 0.28;
        const e = lerp3(edge, wrist, sc), p = lerp3(wrist, e, 0.04 + (v / 5) * 0.96);
        p[1] += Math.sin((v / 5) * PI) * 0.3; p[2] -= Math.sin(fu * PI) * 0.35 * (v / 5);
        row.push([...X(p), lerp(0.6, 1.15, v / 5)]);
      }
      G.push(row);
    }
    K.s(pal.wing, M.cloth);
    for (const f of [1, -1]) K.grid(6, 5, (u, v) => { const q = G[Math.round(v * 5)][Math.round(u * 6)]; return [q[0], q[1], q[2] + f * 0.01, q[3]]; }, { n: () => [0, 0.3, f], su: 4, sv: 4 });
  }
  // membrane between arm and body
  K.s(pal.wing, M.cloth);
  for (const f of [1, -1]) K.face([root, elbow, wrist].map((p) => { const q = X(p); q[2] += f * 0.01; return q; }), [0, 0.3, f], 0.7);
}

/** Seated winged dragon, about 9 tall at scale 1, facing +Z. */
export function guardian(K, { pal = PAL, key = 'g', spread = 1 } = {}) {
  const g = proto('guard' + key, (G) => {
    const sdf = (x, y, z) => {
      const ax = Math.abs(x);
      let d = ell(x, y, z, 0, 0.95, -0.25, 0.7, 0.75, 0.75); // hips
      d = smin(d, cap(x, y, z, 0, 1.0, -0.1, 0, 1.9, 0.3, 0.62, 0.58), 0.25);
      d = smin(d, ell(x, y, z, 0, 2.0, 0.35, 0.68, 0.6, 0.58), 0.2); // chest
      d = smin(d, cap(x, y, z, 0, 2.3, 0.3, 0, 2.95, 0.3, 0.4, 0.28), 0.15);
      d = smin(d, cap(x, y, z, 0, 2.95, 0.3, 0, 3.35, 0.7, 0.28, 0.23), 0.1);
      d = smin(d, ell(ax, y, z, 0.68, 0.8, -0.05, 0.36, 0.6, 0.68), 0.15); // haunch
      d = smin(d, cap(ax, y, z, 0.8, 0.6, 0.3, 0.82, 0.2, 0.2, 0.26, 0.2), 0.1);
      d = smin(d, ell(ax, y, z, 0.55, 2.05, 0.4, 0.28, 0.32, 0.3), 0.1); // shoulder
      d = smin(d, cap(ax, y, z, 0.58, 1.95, 0.45, 0.62, 1.1, 0.55, 0.26, 0.2), 0.1);
      d = smin(d, cap(ax, y, z, 0.62, 1.1, 0.55, 0.55, 0.2, 0.85, 0.2, 0.17), 0.08);
      return d;
    };
    const body = rgb(pal.body), belly = rgb(pal.belly);
    G.s(pal.body, M.cut);
    sculpt(G, sdf, [-1.2, 0, -1.15], [1.2, 3.7, 1.2], Q < 0.6 ? 0.11 : 0.08, (x, y, z, ao) => {
      const axis = y < 2 ? lerp(-0.1, 0.35, smooth(0.8, 2, y)) : y < 2.95 ? 0.3 : lerp(0.3, 0.7, smooth(2.95, 3.35, y));
      K.c = Math.abs(x) < lerp(0.36, 0.17, smooth(1.8, 3, y)) && z > axis + 0.12 ? belly : body;
      return (0.5 + 0.6 * ao) * (K.c === belly ? 0.9 + 0.15 * Math.sin(y * 30) : 1);
    });
  });
  K.in(0, 0, 0, 0, () => {
    K.stamp(g);
    dragonHead(K, 0, 3.5, 0.8, 1.0, 0, 0.3, { pal, key });
    for (const s of SIDES) { claw(K, s * 0.55, 0, 0.95, 0.45, 0, pal); claw(K, s * 0.85, 0, 0.35, 0.5, s * 0.3, pal); }
    serpent(K, [[1.6, 0.1, 1.3], [1.9, 0.15, 0.2], [1.3, 0.25, -1.0], [0.3, 0.5, -1.1], [0, 0.8, -0.5]], 0.3, { pal, n: 30, spines: 10 });
    K.gold(pal.gold);
    for (let i = 0; i < 7; i++) { const t = i / 6, y = lerp(1.3, 3.2, t), z = y < 2.3 ? lerp(-0.9, -0.15, (y - 1.3)) : lerp(-0.05, 0.25, (y - 2.3)); K.spike([0, y, z + 0.1], [0, y + 0.2, z - 0.35], 0.09, 5); }
    // collar and chest gem
    K.in(0, 2.7, 0.3, 0, () => K.ring(0, 0, 0, 0.36, 0.06, 16, 6), 1, 0.2);
    K.s(pal.eye, M.crystal); K.ball(0, 2.1, 0.92, 0.14, 0.18, 0.08, 8, 6);
    if (spread) for (const s of SIDES) K.in(s * 0.4, 2.2, -0.1, s * 0.5, () => wing(K, 0.62 * spread, pal, s), 1, -0.1, 0);
  }, 2);
}
