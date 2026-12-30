import * as THREE from 'three';
import { noise } from '../../../../../core.js';
import { mul } from '../../../../../hd/town/kit.js';
import { TILE } from '../../../../../hd/nature/atlas.js';
import { Q, count } from './ctx.js';
import { resample, simplify } from './contour.js';

// Fences and hedges that follow the edge of the walkable ground.

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const DENS = Math.min(1.15, 0.5 + 0.5 * Q);

/** Outward normal at each point of a polyline. */
function normals(pts, d) {
  return pts.map((p, i) => {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    let nx = -(b[1] - a[1]) / l, nz = (b[0] - a[0]) / l;
    if (d(p[0] + nx * 0.5, p[1] + nz * 0.5) < d(p[0] - nx * 0.5, p[1] - nz * 0.5)) { nx = -nx; nz = -nz; }
    return [nx, nz];
  });
}

/**
 * Continuous hedge along a polyline. Its inner face sits on the line and its body extends outward.
 * o: { h, w, pal, flowers, nf, wild }
 */
export function hedge(B, pts, d, { h = 1.3, w = 1.1, pal = 7, flowers = null, nf = 0.08, wild = 0 } = {}) {
  const P = resample(pts, 1.0).filter((p, i, a) => !i || Math.hypot(p[0] - a[i - 1][0], p[1] - a[i - 1][1]) > 0.05); if (P.length < 2) return;
  const N = normals(P, d), hw = w / 2, mid = P[P.length >> 1], F = B.L(mid[0], mid[1]), L = F.L, R = F.R;
  L.pal = pal;
  const sec = [[-1, -0.2], [-1.04, 0.5], [-0.9, 0.84], [-0.5, 1], [0.5, 1], [0.9, 0.84], [1.04, 0.5], [1, -0.2]];
  const nrm = [[-1, 0.3], [-1, 0.45], [-0.75, 0.8], [-0.25, 1], [0.25, 1], [0.75, 0.8], [1, 0.45], [1, 0.3]];
  const C = P.map(([x, z], i) => {
    const [nx, nz] = N[i], cx = x + nx * hw, cz = z + nz * hw, end = i === 0 || i === P.length - 1;
    const H = h * (1 + (noise(cx * 0.3, cz * 0.3) - 0.5) * (0.14 + wild * 0.5)) * (end ? 0.85 : 1);
    return { x: cx, z: cz, y: B.h(cx, cz), nx, nz, H, k: end ? 0.7 : 1 + (noise(cx * 0.5 + 3, cz * 0.5) - 0.5) * wild * 0.5 };
  });
  let prev = null;
  C.forEach((c, i) => {
    const row = sec.map(([s, u], j) => L.sv(V(c.x + c.nx * s * hw * 0.85 * c.k, c.y + u * c.H * 0.92, c.z + c.nz * s * hw * 0.85 * c.k), V(c.nx * nrm[j][0], nrm[j][1], c.nz * nrm[j][0]).normalize(), 0, 0, 0.6 + 0.3 * Math.max(0, u), -0.05));
    if (prev) for (let j = 0; j < row.length - 1; j++) L.quad(prev[j], prev[j + 1], row[j + 1], row[j]);
    if (i === 0 || i === C.length - 1) {
      for (let j = 1; j < row.length - 1; j++) L.tri(row[0], row[j], row[j + 1]);
      const o = C[i === 0 ? 1 : i - 1], ex = c.x - o.x, ez = c.z - o.z;
      for (let k = 0; k < 14 * DENS * h; k++) { const s = R() * 1.4 - 0.7, u = 0.1 + R() * 0.85; F.card(V(c.x + c.nx * s * hw, c.y + u * c.H, c.z + c.nz * s * hw), V(ex + c.nx * s * 0.5, 0.3, ez + c.nz * s * 0.5).normalize(), 0.6, 0.75 + 0.25 * u, (u - 0.5) * 0.16); }
    }
    prev = row;
  });
  const cs = 0.62 / Math.sqrt(DENS);
  for (let i = 0; i < C.length - 1; i++) {
    const a = C[i], b = C[i + 1], len = Math.hypot(b.x - a.x, b.z - a.z), n = Math.round(((len * (2 * h + w)) / 0.2) * DENS);
    for (let k = 0; k < n; k++) {
      const t = R(), j = Math.min(6, (R() * 7) | 0), f = R(), m = (p, q) => p + (q - p) * t, g = (A) => A[j][0] + (A[j + 1][0] - A[j][0]) * f, g1 = (A) => A[j][1] + (A[j + 1][1] - A[j][1]) * f;
      const s = g(sec) * hw * 0.95 * m(a.k, b.k), u = Math.max(0.08, g1(sec)), nx = m(a.nx, b.nx), nz = m(a.nz, b.nz);
      const p = V(m(a.x, b.x) + nx * s, m(a.y, b.y) + u * m(a.H, b.H) * 0.97, m(a.z, b.z) + nz * s), nn = V(nx * g(nrm), g1(nrm) + 0.1, nz * g(nrm)).normalize();
      const patch = noise(p.x * 0.35 + p.y * 0.5, p.z * 0.35) - 0.5;
      F.card(p, nn, cs * (1 + wild * 0.3), 0.62 + 0.38 * Math.min(1, u * 1.3), (u - 0.5) * 0.3 + patch * 0.35, wild && R() < 0.15 ? TILE.sprig : undefined);
      if (flowers && u > 0.3 && j < 5 && R() < nf) F.bloom(p.clone().addScaledVector(nn, 0.22), nn, F.pick(flowers), 0.34);
    }
    if (i % 2 === 0) { B.take(a.x, a.z, hw + 0.3); B.mow(a.x, a.z, 0.8, 0.8, 0, 0.3); }
  }
}

const STYLES = {
  ranch: { post: 0x8e6242, rail: 0xb07e52, rails: [0.42, 0.78, 1.12], h: 1.25, span: 2.6, thick: 0.2 },
  split: { post: 0x7e5c42, rail: 0xa07a58, rails: [0.5, 0.95], h: 1.15, span: 2.8, thick: 0.2, round: true },
  cross: { post: 0x8a5c3c, rail: 0xc09060, rails: [0.3, 1.05], h: 1.2, span: 2.4, thick: 0.2, x: true },
  white: { post: 0xf4ecdc, rail: 0xfbf4e6, rails: [0.45, 0.9], h: 1.1, span: 2.4, thick: 0.18, cap: 0xd8608a },
};

function fencePost(K, S, x, y, z, a, big = false) {
  const t = S.thick * (big ? 1.4 : 1), h = S.h + (big ? 0.35 : 0);
  K.mat(K.vary(S.post, 0.08), 'wood');
  if (S.round) K.cyl(x, y - 0.4, z, t * 0.6, t * 0.5, h + 0.4, 7, { k0: 0.7 });
  else {
    K.push(x, y, z, a, K.rnd(-0.025, 0.025), K.rnd(-0.025, 0.025));
    K.box(0, h / 2 - 0.2, 0, t, h + 0.4, t, { ao: 0.3, b: Q > 0.6 && big ? 0.03 : 0, skip: 'y' });
    if (S.cap) { K.mat(S.cap, 'wood'); K.lathe(0, h, 0, [[t * 0.85, 0], [t * 0.85, 0.05], [0, 0.2]], 4, { a0: Math.PI / 4 }); }
    else { K.col(mul(S.post, 1.1)); K.box(0, h + 0.02, 0, t + 0.05, 0.06, t + 0.05, { b: 0 }); }
    K.pop();
  }
  if (big && !S.cap) { K.mat(mul(S.post, 1.15), 'wood'); K.ball(x, y + h + 0.1, z, t * 0.55, t * 0.5, t * 0.55, 8, 5); }
}

/** Rail fence along a polyline. */
export function fence(B, pts, style = 'ranch', closed = false) {
  const S = STYLES[style], P = simplify(pts, 0.18);
  let first = true;
  for (let i = 0; i < P.length - 1; i++) {
    const [x0, z0] = P[i], [x1, z1] = P[i + 1], len = Math.hypot(x1 - x0, z1 - z0); if (len < 0.05) continue;
    const a = Math.atan2(-(z1 - z0), x1 - x0), n = Math.max(1, Math.round(len / S.span)), K = B.K(x0, z0);
    let px = x0, pz = z0, py = B.h(x0, z0);
    if (first) { fencePost(K, S, px, py, pz, a, !closed); first = false; }
    for (let k = 1; k <= n; k++) {
      const x = x0 + ((x1 - x0) * k) / n, z = z0 + ((z1 - z0) * k) / n, y = B.h(x, z), last = i === P.length - 2 && k === n;
      if (!(last && closed)) fencePost(K, S, x, y, z, a, last);
      for (const h of S.rails) {
        K.mat(K.vary(S.rail, 0.08), 'wood');
        const A = [px, py + h + K.rnd(-0.02, 0.02), pz], C = [x, y + h + K.rnd(-0.02, 0.02), z];
        if (S.round) K.rod(A, C, 0.065, 0.055, 5, { top: false });
        else K.beam(A, C, 0.07, 0.15, { ext: 0.08, b: 0 });
      }
      if (S.x) {
        K.mat(K.vary(mul(S.rail, 0.92), 0.06), 'wood');
        K.beam([px, py + 0.32, pz], [x, y + 1.02, z], 0.05, 0.11, { b: 0 }); K.beam([px, py + 1.02, pz], [x, y + 0.32, z], 0.05, 0.11, { b: 0 });
      }
      B.take((x + px) / 2, (z + pz) / 2, 0.7);
      px = x; pz = z; py = y;
    }
  }
}

/** A field gate standing open beside a gap. Hinge at the origin, leaf along +X. */
export function fieldGate(K, len = 2.4, col = 0xb07e52) {
  K.mat(0x7e5c42, 'wood'); K.box(0, 0.6, 0, 0.26, 1.8, 0.26, { b: 0.03, ao: 0.3 });
  K.mat(col, 'wood');
  for (const h of [0.35, 0.7, 1.05]) K.box(len / 2, h, 0, len, 0.12, 0.06, { b: 0.01 });
  for (const x of [0.2, len - 0.05]) K.box(x, 0.7, 0, 0.1, 0.9, 0.08, { b: 0.01 });
  K.beam([0.2, 0.35, 0.05], [len - 0.05, 1.05, 0.05], 0.1, 0.05, { up: [0, 0, 1], b: 0 });
}

/** Curtain of hanging leaves and vines between two points. */
export function curtain(F, a, b, top, drop, { dens = 1, pal = 7, flowers = null, gap = 0 } = {}) {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]), dx = (b[0] - a[0]) / len, dz = (b[1] - a[1]) / len, R = F.R;
  const n = count((len / 0.28) * dens);
  for (let i = 0; i < n; i++) {
    const t = (i + R()) / n, x = a[0] + dx * len * t, z = a[1] + dz * len * t, y = typeof top === 'function' ? top(t) : top;
    const l = (typeof drop === 'function' ? drop(t) : drop) * (0.6 + R() * 0.5) * (1 - gap * Math.exp(-(((t - 0.5) / 0.15) ** 2)));
    F.trail(x, y, z, l, -dz, dx, flowers, 0.26);
    F.L.pal = pal;
  }
}
