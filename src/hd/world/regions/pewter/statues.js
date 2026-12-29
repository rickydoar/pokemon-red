import * as THREE from 'three';
import { FX, mul, mix, curve } from '../../../town/kit.js';
import { QUALITY } from '../../../shared.js';
import { ST, prism, emblem } from './stone.js';

// Carved monuments of Pewter City. Each stands at the origin facing +Z.

const Q = QUALITY.low ? 0.7 : 1;
const seg = (n) => Math.max(5, Math.round(n * Q));
const carve = (K, k = 1) => K.mat(mul(ST.carve, k * K.rnd(0.97, 1.03)), 'stone');
const dark = (K) => K.mat(0x55525c, 'stone');

/** Stepped octagonal plinth with a plaque. Returns the top height. */
export function plinth(K, r, h = 1.2) {
  K.mat(ST.base, 'stone'); prism(K, 0, -0.4, 0, [[r * 1.3, 0, 0.7], [r * 1.3, 0.62], [r * 1.24, 0.68], [r * 1.12, 0.68]]);
  K.mat(ST.trim, 'stone'); prism(K, 0, 0.28, 0, [[r * 1.12, 0, 0.85], [r * 1.12, 0.14], [r * 1.02, 0.22]]);
  K.mat(ST.cols[1], 'masonry'); prism(K, 0, 0.5, 0, [[r, 0, 0.8], [r * 0.97, h - 0.75]]);
  K.mat(ST.trim, 'stone'); prism(K, 0, h - 0.25, 0, [[r * 0.96, 0, 0.8], [r * 1.1, 0.1], [r * 1.1, 0.22], [r * 1.04, 0.28], [0, 0.28]]);
  // corner pilasters
  for (let i = 0; i < 8; i++) { const a = 0.3927 + i * 0.7854; K.rbox(Math.cos(a) * r * 0.98, (h + 0.25) / 2, Math.sin(a) * r * 0.98, 0.16, h - 0.75, 0.16, 0, -a, 0, { b: 0.03 }); }
  K.mat(ST.bronze, 'plain', FX.gloss); K.box(0, (h + 0.25) / 2, r * 0.92, r * 0.55, Math.min(0.5, (h - 0.75) * 0.8), 0.06, { b: 0.02 });
  emblem(K, 0, (h + 0.25) / 2, r * 0.92 + 0.03, Math.min(0.17, (h - 0.75) * 0.3));
  return h + 0.03;
}

/** Chiseled stone: a low-poly ellipsoid with flat-ish facets. */
function crag(K, x, y, z, rx, ry, rz, k = 1, o = {}) {
  carve(K, k);
  const n = o.n || 8, m = o.m || 5, ph = K.R() * 6, jit = Array.from({ length: n }, () => K.rnd(0.86, 1.1));
  const P = (i, j) => {
    const t = (j / m) * Math.PI, a = ((i % n) / n) * 6.2832 + ph + (j % 2) * 0.25, s = Math.pow(Math.sin(t), 0.8) * jit[i % n];
    return [x + Math.cos(a) * s * rx, y - Math.cos(t) * ry, z + Math.sin(a) * s * rz];
  };
  for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) {
    const q = [P(i, j), P(i + 1, j), P(i + 1, j + 1), P(i, j + 1)];
    const c = [0, 1, 2].map((d) => (q[0][d] + q[1][d] + q[2][d] + q[3][d]) / 4);
    const fn = [(c[0] - x) / (rx * rx), (c[1] - y) / (ry * ry), (c[2] - z) / (rz * rz)], l = Math.hypot(...fn) || 1;
    const kk = (0.72 + 0.33 * ((c[1] - y) / ry * 0.5 + 0.5)) * (0.95 + ((i * 7 + j * 3) % 5) * 0.025);
    const ids = q.map((p) => { const sn = [(p[0] - x) / rx, (p[1] - y) / ry, (p[2] - z) / rz], sl = Math.hypot(...sn) || 1; return K.v(p[0], p[1], p[2], fn[0] / l * 0.5 + sn[0] / sl * 0.5, fn[1] / l * 0.5 + sn[1] / sl * 0.5, fn[2] / l * 0.5 + sn[2] / sl * 0.5, p[0] + p[2], p[1], kk); });
    if (j === 0) K.otri(ids[0], ids[2], ids[3]); else if (j === m - 1) K.otri(ids[0], ids[1], ids[2]); else K.quad(...ids);
  }
}

/**
 * Lofted body along a path. prof(t) -> [halfWidth, halfHeight, yOffset?]. Sections are superellipses.
 */
function loft(K, pts, prof, o = {}) {
  const P = pts.map((p) => new THREE.Vector3(...p)), n = P.length, S = seg(o.seg || 12), sq = o.sq ?? 1, base = K.n;
  const T = new THREE.Vector3(), X = new THREE.Vector3(), Y = new THREE.Vector3(), up = new THREE.Vector3(...(o.up || [0, 1, 0]));
  let len = 0;
  for (let i = 0; i < n; i++) {
    T.subVectors(P[Math.min(n - 1, i + 1)], P[Math.max(0, i - 1)]).normalize();
    if (i) len += P[i].distanceTo(P[i - 1]);
    X.crossVectors(up, T); if (X.lengthSq() < 1e-4) X.set(1, 0, 0); X.normalize(); Y.crossVectors(T, X);
    const t = i / (n - 1), [w, h, off = 0] = prof(t);
    for (let j = 0; j <= S; j++) {
      const a = (j / S) * 6.2832, c = Math.cos(a), s = Math.sin(a);
      const cx = Math.sign(c) * Math.pow(Math.abs(c), sq), cy = Math.sign(s) * Math.pow(Math.abs(s), sq);
      const px = P[i].x + X.x * cx * w + Y.x * (cy * h + off), py = P[i].y + X.y * cx * w + Y.y * (cy * h + off), pz = P[i].z + X.z * cx * w + Y.z * (cy * h + off);
      const cap = i === 0 ? -0.8 : i === n - 1 ? 0.8 : 0;
      K.v(px, py, pz, X.x * c + Y.x * s + T.x * cap, X.y * c + Y.y * s + T.y * cap, X.z * c + Y.z * s + T.z * cap, len, (j / S) * w * 6, (o.k ?? 1) * (0.78 + 0.27 * (s * 0.5 + 0.5)));
    }
  }
  for (let i = 0; i < n - 1; i++) for (let j = 0; j < S; j++) { const a = base + i * (S + 1) + j; K.quad(a, a + 1, a + S + 2, a + S + 1); }
  for (const [i, sg] of [[0, -1], [n - 1, 1]]) {
    T.subVectors(P[Math.min(n - 1, i + 1)], P[Math.max(0, i - 1)]).normalize().multiplyScalar(sg);
    const [w, , off = 0] = prof(i ? 1 : 0); if (w < 0.01) continue;
    const c = K.v(P[i].x, P[i].y + off, P[i].z, T.x, T.y, T.z, 0, 0, 0.85);
    for (let j = 0; j < S; j++) { const a = base + i * (S + 1) + j; K.otri(c, a, a + 1); }
  }
}
const keys = (arr) => (t) => { const f = Math.min(arr.length - 1.0001, t * (arr.length - 1)), i = Math.floor(f), u = f - i; return arr[i].map((v, d) => v + ((arr[i + 1][d] ?? 0) - v) * u); };
const limb = (K, pts, r0, r1, n = 8) => K.tube(curve(pts, n), (t) => r0 + (r1 - r0) * t, seg(8), { cap: true });
const spike = (K, a, b, r) => K.rod(a, b, r, 0.01, 6, { bottom: true });

function moss(K, x, y, z, r) { K.mat(K.vary(0x7a9a48, 0.1), 'leaf', FX.leaf); K.ball(x, y, z, r, r * 0.3, r * 0.8, 7, 3, { wob: 0.25 }); }

/** Coiled rock serpent rearing up. */
export function serpentStatue(K, s = 1) {
  const y = plinth(K, 1.9 * s, 1.3);
  K.push(0, y, 0, 0, 0, 0, s);
  for (let i = 0; i < 7; i++) { const a = i * 0.9 + 0.3; crag(K, Math.cos(a) * 1.35, 0.1, Math.sin(a) * 1.35, 0.45, 0.3, 0.4, 0.85); }
  const path = new THREE.CatmullRomCurve3([[0.2, 0.25, 1.55], [1.25, 0.4, 0.9], [1.35, 0.55, -0.4], [0.5, 0.68, -1.3], [-0.75, 0.75, -1.15], [-1.35, 0.85, -0.2], [-1.05, 1.2, 0.75], [-0.1, 1.6, 0.6], [0.75, 2.1, -0.2], [0.7, 3.0, -0.75], [0.0, 3.8, -0.6], [-0.35, 4.3, -0.1]].map((p) => new THREE.Vector3(...p)));
  const L = path.getLength();
  let d = 0, i = 0;
  while (d < L) {
    const t = d / L, r = 0.2 + 0.58 * Math.sin(Math.min(1, t * 1.5) * 1.5708) - 0.1 * Math.max(0, t - 0.8) * 5;
    const p = path.getPointAt(t);
    crag(K, p.x, p.y, p.z, r * 1.1, r, r * 1.1, i % 2 ? 0.93 : 1.04, { n: 10, m: 7 });
    d += r * 1.35; i++;
  }
  // head
  K.push(-0.5, 4.75, 0.3, -0.75, 0.12, 0, 1.15);
  carve(K, 1.06);
  loft(K, curve([[0, 0.05, -0.75], [0, 0.15, -0.3], [0, 0.12, 0.3], [0, 0.02, 0.9], [0, -0.05, 1.3]], 10), keys([[0.35, 0.35], [0.75, 0.68], [0.78, 0.62], [0.66, 0.45], [0.55, 0.36], [0.42, 0.26]]), { sq: 0.55 });
  carve(K, 0.95);
  loft(K, curve([[0, -0.35, -0.3], [0, -0.5, 0.3], [0, -0.62, 0.8], [0, -0.66, 1.15]], 6), keys([[0.5, 0.28], [0.58, 0.22], [0.48, 0.18], [0.34, 0.14]]), { sq: 0.6 });
  dark(K); K.ball(0, -0.38, 0.35, 0.4, 0.16, 0.55, 8, 6);
  carve(K, 1.1);
  loft(K, curve([[0, 0.5, -0.1], [0, 1.0, -0.35], [0, 1.5, -0.8], [0, 1.85, -1.3]], 8), keys([[0.26, 0.45], [0.2, 0.34], [0.12, 0.2], [0.01, 0.01]]), { up: [0, 0, 1] });
  for (const sd of [-1, 1]) {
    carve(K, 1.1); K.rbox(sd * 0.58, 0.42, 0.55, 0.5, 0.16, 0.6, 0.1, sd * 0.45, -sd * 0.3, { b: 0.06 });
    spike(K, [sd * 0.55, 0.1, -0.4], [sd * 0.95, 0.35, -1.0], 0.2);
    dark(K); K.ball(sd * 0.68, 0.16, 0.6, 0.1, 0.12, 0.16, 8, 5);
  }
  K.pop();
  moss(K, 0.9, 0.95, -0.9, 0.4); moss(K, -1.2, 0.35, 0.9, 0.35);
  K.pop();
}

/** Round boulder guardian flexing both arms. */
export function guardianStatue(K, s = 1) {
  const y = plinth(K, 1.05 * s, 1.35);
  K.push(0, y, 0, 0, 0, 0, s);
  crag(K, 0, 0.2, 0, 0.75, 0.4, 0.65, 0.85); crag(K, 0.45, 0.15, 0.35, 0.35, 0.25, 0.3, 0.9); crag(K, -0.5, 0.12, 0.2, 0.3, 0.22, 0.3, 0.9);
  carve(K, 1.04);
  K.ball(0, 1.15, 0, 0.82, 0.72, 0.7, seg(16), seg(11), { wob: 0.06, ao: 0.35 });
  crag(K, 0.3, 1.7, -0.2, 0.3, 0.18, 0.3, 1.0); crag(K, -0.4, 1.6, -0.3, 0.25, 0.16, 0.25, 0.98);
  for (const sd of [-1, 1]) {
    carve(K, 1.1); K.rbox(sd * 0.3, 1.42, 0.6, 0.46, 0.14, 0.22, -0.2, sd * 0.4, sd * 0.32, { b: 0.05 });
    dark(K); K.ball(sd * 0.29, 1.26, 0.63, 0.12, 0.08, 0.06, 8, 5);
    carve(K, 1.0);
    K.ball(sd * 0.78, 1.1, 0, 0.24, 0.24, 0.24, 8, 6);
    limb(K, [[sd * 0.8, 1.1, 0], [sd * 1.15, 1.05, 0.05], [sd * 1.4, 1.15, 0.1]], 0.17, 0.15, 4);
    K.ball(sd * 1.12, 1.2, 0.05, 0.22, 0.17, 0.17, 8, 6);
    K.ball(sd * 1.4, 1.15, 0.1, 0.16, 0.16, 0.16, 8, 6);
    limb(K, [[sd * 1.4, 1.15, 0.1], [sd * 1.45, 1.45, 0.15], [sd * 1.38, 1.7, 0.2]], 0.15, 0.17, 4);
    K.ball(sd * 1.37, 1.85, 0.22, 0.26, 0.25, 0.25, 10, 7);
    for (let f = 0; f < 3; f++) K.ball(sd * (1.25 + f * 0.12), 1.9, 0.43, 0.07, 0.1, 0.07, 6, 4);
  }
  dark(K); K.tube(curve([[-0.32, 0.98, 0.62], [-0.15, 0.9, 0.68], [0, 0.89, 0.69], [0.15, 0.9, 0.68], [0.32, 0.98, 0.62]], 8), 0.035, 5);
  K.pop();
}

/** Giant spiral fossil creature resting on a bed of rock. */
export function fossilStatue(K, s = 1) {
  const y = plinth(K, 1.6 * s, 1.2);
  K.push(0, y, 0, 0, 0, 0, s);
  crag(K, 0, 0.15, 0, 1.55, 0.4, 1.5, 0.84, { n: 12, m: 5 });
  crag(K, -1.15, 0.2, -0.6, 0.45, 0.4, 0.45, 0.9); crag(K, 1.15, 0.18, -0.7, 0.5, 0.35, 0.45, 0.9); crag(K, 0.3, 0.3, -1.15, 0.6, 0.45, 0.4, 0.86);
  // The shell coils in the YZ plane and sits over the head like a hood, its opening facing down and forward.
  K.push(0, 0.05, 0, -1.0);
  const cy = 2.3, cz = -0.05, turns = 2.6, grow = Math.log(2.1) / 6.2832, end = -1.95, W8 = 1.3;
  const at = (t) => { const th = (1 - t) * turns * 6.2832, a = end - th, r = 1.15 * Math.exp(-grow * th); return { a, r, q: r * 0.56, y: cy + Math.sin(a) * r, z: cz + Math.cos(a) * r }; };
  const ribs = 12, tv = (v) => 0.08 + 0.92 * Math.pow(v, 0.75);
  const ribAt = (p) => Math.pow(0.5 + 0.5 * Math.cos(p.a * ribs), 2);
  const shellPt = (p, b, k = 1) => { const cb = Math.cos(b), sb = Math.sin(b), q = p.q * k; return [sb * q * W8, p.y + Math.sin(p.a) * cb * q, p.z + Math.cos(p.a) * cb * q]; };
  K.mat(0xdcc8a4, 'stone');
  K.grid(seg(16), Math.round(190 * Q), (u, v) => {
    const p = at(tv(v)), b = u * 6.2832, rib = ribAt(p), cb = Math.cos(b);
    const flare = 1 + 0.12 * Math.max(0, (v - 0.96) / 0.04);
    const pt = shellPt(p, b, (1 + rib * 0.06 * (0.4 + 0.6 * Math.max(0, cb + 0.4))) * flare);
    return [...pt, (0.84 + 0.2 * rib) * (0.5 + 0.55 * Math.min(1, Math.max(0, cb * 0.9 + 0.65)))];
  }, { su: 4, sv: 12, col: (u, v) => mix(0xc4a882, 0xe6d4b2, ribAt(at(tv(v)))) });
  K.mat(0xc4a882, 'stone'); K.ball(0, cy, cz, 0.2, 0.26, 0.26, 10, 8);
  const e = at(1);
  K.mat(0xead9ba, 'stone');
  K.tube(Array.from({ length: 25 }, (_, i) => shellPt(e, (i / 24) * 6.2832, 1.12)), 0.085, 7);
  // head emerging from the opening
  const body = mix(ST.carve, 0x8fa0b4, 0.4), hy = 1.08, hz = -0.12;
  K.mat(body, 'stone');
  loft(K, curve([[0, e.y + 0.3, e.z - 0.2], [0, e.y, e.z], [0, hy + 0.12, hz - 0.2], [0, hy, hz + 0.3], [0, hy - 0.06, hz + 0.68], [0, hy - 0.1, hz + 0.86]], seg(14)),
    keys([[e.q * W8 * 0.8, e.q * 0.8], [e.q * W8 * 1.02, e.q * 1.02], [0.95, 0.66], [0.92, 0.64], [0.66, 0.48], [0.05, 0.04]]), { seg: 18 });
  K.ball(0, hy + 0.2, hz + 0.05, 0.8, 0.55, 0.7, seg(16), seg(10), { ao: 0.2 });
  for (const sd of [-1, 1]) {
    K.push(sd * 0.38, hy + 0.04, hz + 0.72, sd * 0.42, -0.1);
    K.mat(mul(body, 0.8), 'stone'); K.ball(0, 0, -0.02, 0.25, 0.32, 0.12, 12, 8);
    K.mat(0xeee8dc, 'stone'); K.ball(0, 0, 0.02, 0.2, 0.27, 0.11, 12, 8);
    dark(K); K.ball(0, 0, 0.11, 0.065, 0.16, 0.05, 8, 6);
    K.pop();
  }
  // tentacles curling out over the rock
  K.mat(body, 'stone');
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * 6.2832 + 0.31, c = Math.sin(a), d = Math.cos(a), w = i % 2 ? 1 : -1, L = 1.45 + (i % 3) * 0.08;
    const P = (r, h, o) => [c * r + d * o, h, hz + 0.05 + d * r - c * o];
    K.tube(curve([P(0.45, 0.85, 0), P(0.9, 0.62, 0.06 * w), P(1.2, 0.42, -0.08 * w), P(L, 0.3, 0.04 * w), P(L + 0.14, 0.42, 0.14 * w), P(L + 0.08, 0.56, 0.2 * w)], seg(14)), (t) => 0.2 * (1 - t) + 0.035, seg(8), { cap: true, k: (t) => 0.75 + t * 0.3 });
  }
  K.pop();
  moss(K, -1.15, 0.58, -0.6, 0.3);
  K.pop();
}

/** Winged fossil guardian perched on a crag. */
export function wingStatue(K, s = 1) {
  const y = plinth(K, 1.6 * s, 1.2);
  K.push(0, y, 0, 0, 0, 0, s);
  crag(K, 0, 0.4, -0.1, 1.25, 0.7, 1.15, 0.84, { n: 11, m: 7 }); crag(K, 0.05, 1.25, 0, 0.8, 1.15, 0.78, 0.9, { n: 11, m: 8 }); crag(K, -0.55, 0.95, 0.3, 0.5, 0.75, 0.5, 0.88, { n: 9, m: 6 });
  crag(K, 0.55, 0.8, -0.1, 0.5, 0.6, 0.5, 0.92, { n: 9, m: 6 }); crag(K, 0.1, 0.7, 0.6, 0.5, 0.5, 0.4, 0.9, { n: 9, m: 6 });
  crag(K, 0.9, 0.3, 0.5, 0.5, 0.45, 0.5, 0.88); crag(K, -0.95, 0.4, -0.3, 0.5, 0.6, 0.5, 0.88);
  K.push(0, 2.9, 0.1, 0, 0, 0);
  carve(K, 1.03);
  // torso
  loft(K, curve([[0, -0.6, -0.35], [0, -0.2, -0.1], [0, 0.3, 0.15], [0, 0.7, 0.3]], 8), keys([[0.25, 0.25], [0.45, 0.42], [0.55, 0.5], [0.3, 0.3]]), { up: [0, 0, 1] });
  // neck
  limb(K, [[0, 0.6, 0.28], [0, 1.05, 0.4], [0, 1.35, 0.7]], 0.26, 0.2, 6);
  // tail
  limb(K, [[0, -0.5, -0.3], [0.2, -1.0, -0.9], [0.8, -1.6, -1.0], [1.4, -1.9, -0.4], [1.6, -1.9, 0.3]], 0.24, 0.05, 12);
  K.push(1.6, -1.9, 0.3, 0.2, 1.5708); K.extrude([[0, 0.5], [0.3, 0], [0, 0.12], [-0.3, 0]], -0.04, 0.04, { b: 0.01 }); K.pop();
  // legs
  for (const sd of [-1, 1]) {
    K.ball(sd * 0.38, -0.4, -0.05, 0.22, 0.3, 0.28, 8, 6);
    limb(K, [[sd * 0.4, -0.5, 0], [sd * 0.5, -0.7, 0.35], [sd * 0.45, -0.75, 0.55]], 0.13, 0.1, 4);
    for (let f = -1; f <= 1; f++) spike(K, [sd * 0.45 + f * 0.08, -0.75, 0.55], [sd * 0.45 + f * 0.14, -1.0, 0.75], 0.06);
  }
  // head
  K.push(0, 1.5, 0.85, 0.7, 0.1, 0, 1.15);
  carve(K, 1.07);
  loft(K, curve([[0, 0.05, -0.4], [0, 0.1, 0], [0, 0.12, 0.5], [0, 0.1, 1.0], [0, 0.02, 1.35]], 10), keys([[0.15, 0.15], [0.4, 0.38], [0.34, 0.28, 0.06], [0.27, 0.2, 0.06], [0.12, 0.1, 0.02]]));
  carve(K, 0.97);
  loft(K, curve([[0, -0.15, -0.1], [0, -0.32, 0.5], [0, -0.45, 1.15]], 6), keys([[0.3, 0.16], [0.26, 0.13], [0.1, 0.07]]));
  dark(K); K.ball(0, -0.16, 0.45, 0.2, 0.13, 0.45, 8, 5);
  carve(K, 1.1);
  for (let i = 0; i < 4; i++) for (const sd of [-1, 1]) spike(K, [sd * (0.24 - i * 0.025), 0.0, 0.45 + i * 0.2], [sd * (0.24 - i * 0.025), -0.16, 0.47 + i * 0.2], 0.045);
  for (const sd of [-1, 1]) {
    loft(K, curve([[sd * 0.15, 0.25, -0.15], [sd * 0.28, 0.5, -0.6], [sd * 0.35, 0.7, -1.1]], 5), keys([[0.1, 0.16], [0.07, 0.1], [0.01, 0.01]]));
  }
  for (const sd of [-1, 1]) { carve(K, 1.1); K.rbox(sd * 0.3, 0.32, 0.25, 0.14, 0.08, 0.34, 0.25, sd * 0.2, 0, { b: 0.03 }); dark(K); K.ball(sd * 0.35, 0.2, 0.25, 0.06, 0.07, 0.12, 6, 4); }
  K.pop();
  // wings
  for (const sd of [-1, 1]) {
    K.push(sd * 0.4, 0.45, 0, -sd * 0.4, -0.15, sd * 0.3);
    const sh = [0, 0, 0], el = [sd * 1.1, 1.1, 0], tips = [[sd * 3.4, 0.5, -0.2], [sd * 2.6, -0.6, -0.1], [sd * 1.4, -1.1, 0], [sd * 0.1, -1.0, 0]];
    const mid = [sd * 2.3, 1.25, -0.1];
    carve(K, 1.06);
    K.tube([sh, [sd * 0.55, 0.55, 0], el, mid, [(mid[0] + tips[0][0]) / 2, (mid[1] + tips[0][1]) / 2, -0.15], tips[0]], (t) => 0.16 - t * 0.13, 7);
    for (const t of tips.slice(1, 3)) K.rod(el, t, 0.08, 0.03, 5);
    spike(K, el, [sd * 1.15, 1.5, 0.15], 0.09); spike(K, el, [sd * 0.9, 1.45, 0.2], 0.07);
    // membrane panels with scalloped trailing edges
    K.mat(mix(ST.carve, 0x8e8a96, 0.45), 'stone');
    K.grid(1, 1, (u, v) => { const e = [el[0] + (tips[0][0] - el[0]) * u, el[1] + (tips[0][1] - el[1]) * u, el[2] + (tips[0][2] - el[2]) * u]; return [0, 1, 2].map((d) => e[d] + (mid[d] - e[d]) * v).concat(0.85); }, { two: true });
    for (let i = 0; i < 3; i++) {
      const A = tips[i], B = tips[i + 1], O = i === 2 ? [sd * 0.9, 0.9, 0] : el;
      K.grid(6, 5, (u, v) => {
        const sc = Math.sin(u * Math.PI) * 0.28;
        let ex = A[0] + (B[0] - A[0]) * u, ey = A[1] + (B[1] - A[1]) * u, ez = A[2] + (B[2] - A[2]) * u;
        ex += (O[0] - ex) * sc; ey += (O[1] - ey) * sc;
        const ox = i === 2 ? el[0] + (sh[0] - el[0]) * u : O[0], oy = i === 2 ? el[1] + (sh[1] - el[1]) * u : O[1];
        return [ox + (ex - ox) * v, oy + (ey - oy) * v, ez * v - Math.sin(u * Math.PI) * Math.sin(v * Math.PI) * 0.18, 0.8 + v * 0.25];
      }, { two: true });
    }
    K.pop();
  }
  K.pop();
  moss(K, 0.9, 0.72, 0.5, 0.3);
  K.pop();
}
