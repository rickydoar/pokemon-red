import * as THREE from 'three';
import { pokeBall, ballBadge } from '../../../../../hd/world/civic/common.js';
import { L, FX, seg, mul, mix, curve, gold, stone, masonry, prism, HP, TAU } from './kit.js';

// Carved guardians of the League road. Each stands at the origin facing +Z.

const carve = (K, col, k = 1) => K.mat(mul(col, k), 'stone');
const blob = (K, x, y, z, a, b, c, rx = 0, ry = 0, rz = 0) => { K.push(x, y, z, ry, rx, rz); K.ball(0, 0, 0, a, b, c, seg(12, 8), seg(8, 6), { ao: 0.3 }); K.pop(); };
const limb = (K, pts, r0, r1, n = 8) => K.tube(curve(pts, n), (t) => r0 + (r1 - r0) * t, seg(8, 6), { cap: true, k: (t) => 0.85 + t * 0.15 });
const horn = (K, pts, r) => limb(K, pts, r, 0.01, 6);

/** Stepped pedestal with a gilded band. Returns its top. */
export function pedestal(K, w, h, col = L.stone) {
  stone(K, mul(col, 0.75)); K.box(0, -0.3, 0, w + 0.7, 1.3, w + 0.7, { b: 0.07, ao: 0.3 });
  stone(K, col); K.box(0, 0.45, 0, w + 0.35, 0.25, w + 0.35, { b: 0.05 });
  masonry(K, mul(col, 0.92), 1); K.box(0, (0.5 + h) / 2, 0, w, h - 0.5, w, { b: 0.05, ao: 0.2 });
  gold(K); K.box(0, h - 0.3, 0, w + 0.08, 0.12, w + 0.08, { b: 0.02 });
  stone(K, mul(col, 1.08)); K.box(0, h - 0.1, 0, w + 0.4, 0.3, w + 0.4, { b: 0.06 });
  K.mat(L.roofD, 'plain'); K.box(0, (0.5 + h) / 2 - 0.1, w / 2 + 0.02, w * 0.55, Math.min(0.6, h * 0.35), 0.06, { b: 0.02 });
  gold(K); K.rbox(0, (0.5 + h) / 2 - 0.1, w / 2 + 0.06, 0.26, 0.26, 0.05, 0, 0, Math.PI / 4, { b: 0.01 });
  return h + 0.05;
}

/** Lofted body through [x, y, z, halfWidth, halfHeight] sections. */
function body(K, secs, n = 10, o = {}) {
  const P = curve(secs.map((q) => q.slice(0, 3)), n), S = curve(secs.map((q) => [q[3], q[4], 0]), n), m = seg(o.seg ?? 12, 8), base = K.n;
  const T = new THREE.Vector3(), X = new THREE.Vector3(), Y = new THREE.Vector3(), up = new THREE.Vector3(...(o.up || [0, 1, 0]));
  for (let i = 0; i <= n; i++) {
    const a = P[Math.max(0, i - 1)], b = P[Math.min(n, i + 1)];
    T.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize(); X.crossVectors(up, T).normalize(); Y.crossVectors(T, X);
    const [w, h] = S[i], cap = i === 0 ? -0.7 : i === n ? 0.7 : 0;
    for (let j = 0; j <= m; j++) {
      const t = (j / m) * TAU, c = Math.cos(t), s = Math.sin(t);
      const nx = X.x * c + Y.x * s, ny = X.y * c + Y.y * s, nz = X.z * c + Y.z * s;
      K.v(P[i][0] + X.x * c * w + Y.x * s * h, P[i][1] + X.y * c * w + Y.y * s * h, P[i][2] + X.z * c * w + Y.z * s * h, nx + T.x * cap, ny + T.y * cap, nz + T.z * cap, i * 0.3, j * 0.3, 0.78 + 0.27 * (ny * 0.5 + 0.5));
    }
  }
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const q = base + i * (m + 1) + j; K.quad(q, q + 1, q + m + 2, q + m + 1); }
}
const tuftOf = (K, a, b, c, w, h) => body(K, [[...a, w, h], [...b, w * 0.8, h * 0.8], [...c, 0.01, 0.01]], 5, { seg: 7, up: Math.abs(c[1] - a[1]) > Math.abs(c[2] - a[2]) + Math.abs(c[0] - a[0]) ? [0, 0, 1] : [0, 1, 0] });

/** Seated maned guardian hound, the old watcher of the League road. About 3.6 m at s = 1. */
export function guardian(K, s = 1, col = L.pale) {
  K.push(0, 0, 0, 0, 0, 0, s);
  const Z = { up: [0, 0, 1] };
  carve(K, col);
  body(K, [[0, 0.25, -0.55, 0.3, 0.3], [0, 0.6, -0.5, 0.62, 0.6], [0, 1.2, -0.2, 0.52, 0.5], [0, 1.8, 0.1, 0.6, 0.55], [0, 2.3, 0.25, 0.42, 0.42], [0, 2.6, 0.3, 0.3, 0.3]], 12, Z);
  for (const d of [-1, 1]) {
    carve(K, col, 0.97);
    blob(K, d * 0.52, 0.62, -0.35, 0.3, 0.55, 0.62, -0.3);
    body(K, [[d * 0.62, 0.25, -0.6, 0.16, 0.16], [d * 0.66, 0.16, 0.0, 0.17, 0.15], [d * 0.66, 0.14, 0.4, 0.2, 0.14], [d * 0.66, 0.1, 0.55, 0.08, 0.06]], 6);
    // forelegs
    carve(K, col, 1.02);
    body(K, [[d * 0.38, 1.8, 0.2, 0.26, 0.3], [d * 0.4, 1.2, 0.35, 0.2, 0.22], [d * 0.4, 0.5, 0.5, 0.15, 0.16], [d * 0.4, 0.15, 0.58, 0.18, 0.2]], 8, Z);
    blob(K, d * 0.4, 0.14, 0.72, 0.22, 0.15, 0.28);
    carve(K, col, 1.1); for (let f = -1; f <= 1; f++) horn(K, [[d * 0.4 + f * 0.12, 0.14, 0.92], [d * 0.4 + f * 0.13, 0.12, 1.02], [d * 0.4 + f * 0.14, 0.03, 1.08]], 0.05);
    gold(K); K.lathe(d * 0.4, 0.55, 0.49, [[0.18, 0], [0.2, 0.06], [0.18, 0.14]], 10);
    // leg tufts
    carve(K, col, 1.08); tuftOf(K, [d * 0.42, 0.75, 0.4], [d * 0.5, 0.8, 0.15], [d * 0.55, 0.95, -0.05], 0.14, 0.16);
  }
  // plume of a tail
  carve(K, col, 1.06);
  body(K, [[0, 0.4, -0.9, 0.15, 0.15], [0.5, 0.3, -1.25, 0.3, 0.28], [1.05, 0.35, -0.9, 0.32, 0.3], [1.2, 0.6, -0.3, 0.2, 0.2], [1.1, 1.0, 0.0, 0.01, 0.01]], 12);
  // mane
  carve(K, col, 1.08);
  blob(K, 0, 2.05, 0.2, 0.68, 0.62, 0.6);
  for (let i = 0; i < 9; i++) {
    const a = (i / 8 - 0.5) * 3.6, cx = Math.sin(a), cz = Math.cos(a), l = 0.75 - Math.abs(a) * 0.15;
    tuftOf(K, [cx * 0.45, 2.0, 0.2 + cz * 0.4], [cx * 0.7, 1.75, 0.2 + cz * 0.6], [cx * 0.72, 1.95 - l, 0.2 + cz * 0.62], 0.22, 0.16);
  }
  for (let i = 0; i < 7; i++) {
    const a = (i / 6 - 0.5) * 3.4, cx = Math.sin(a), cy = Math.cos(a);
    tuftOf(K, [cx * 0.35, 2.6 + cy * 0.3, 0.2], [cx * 0.65, 2.65 + cy * 0.5, -0.1], [cx * 0.8, 2.6 + cy * 0.65, -0.6], 0.2, 0.16);
  }
  gold(K); K.push(0, 1.95, 0.82, 0, -0.2); K.extrude([[0, 0.2], [0.15, 0], [0, -0.2], [-0.15, 0]], 0, 0.08, { b: 0.02 }); K.pop();
  // head
  K.push(0, 2.75, 0.4, 0, 0.08);
  carve(K, col, 1.03);
  body(K, [[0, 0.05, -0.4, 0.15, 0.15], [0, 0.08, -0.1, 0.42, 0.4], [0, 0.05, 0.25, 0.38, 0.34], [0, -0.06, 0.5, 0.24, 0.2], [0, -0.08, 0.85, 0.18, 0.14], [0, -0.08, 0.95, 0.08, 0.07]], 12);
  carve(K, col, 0.95); body(K, [[0, -0.22, 0.1, 0.25, 0.12], [0, -0.3, 0.5, 0.17, 0.09], [0, -0.3, 0.8, 0.08, 0.05]], 6);
  K.mat(0x4a4658, 'stone'); K.ball(0, 0.0, 0.95, 0.1, 0.07, 0.06, 8, 5);
  carve(K, col, 1.1);
  tuftOf(K, [0, 0.35, 0.3], [0, 0.6, 0.0], [0, 0.62, -0.6], 0.2, 0.16);
  for (const d of [-1, 1]) {
    carve(K, col, 1.08);
    tuftOf(K, [d * 0.18, 0.38, 0.2], [d * 0.3, 0.52, -0.1], [d * 0.38, 0.5, -0.55], 0.14, 0.12);
    tuftOf(K, [d * 0.3, 0.3, -0.05], [d * 0.42, 0.55, -0.1], [d * 0.5, 0.78, -0.2], 0.13, 0.08);
    tuftOf(K, [d * 0.3, -0.1, 0.1], [d * 0.5, -0.2, -0.05], [d * 0.62, -0.35, -0.3], 0.14, 0.14);
    K.mat(0x4a4658, 'stone'); K.push(d * 0.27, 0.1, 0.42, d * 0.6, 0, d * 0.3); K.ball(0, 0, 0, 0.09, 0.05, 0.05, 8, 5); K.pop();
  }
  K.pop();
  K.pop();
}

/** Raptor with spread wings. About 3 m tall and 5 m wide at s = 1. */
export function raptor(K, s = 1, col = L.pale) {
  K.push(0, 0, 0, 0, 0, 0, s);
  carve(K, col);
  body(K, [[0, 0.6, -0.35, 0.1, 0.1], [0, 0.9, -0.15, 0.4, 0.4], [0, 1.4, 0.08, 0.52, 0.52], [0, 1.85, 0.2, 0.36, 0.36], [0, 2.2, 0.32, 0.25, 0.26], [0, 2.4, 0.4, 0.22, 0.22]], 12, { up: [0, 0, 1] });
  carve(K, col, 1.08);
  for (let i = -2; i <= 2; i++) tuftOf(K, [i * 0.16, 1.75 - Math.abs(i) * 0.05, 0.5 - Math.abs(i) * 0.06], [i * 0.2, 1.5, 0.62 - Math.abs(i) * 0.08], [i * 0.2, 1.2 + Math.abs(i) * 0.08, 0.58 - Math.abs(i) * 0.1], 0.13, 0.08);
  carve(K, col);
  body(K, [[0, 2.4, 0.1, 0.1, 0.1], [0, 2.42, 0.35, 0.3, 0.3], [0, 2.42, 0.6, 0.24, 0.24], [0, 2.4, 0.8, 0.12, 0.13]], 8);
  gold(K); horn(K, [[0, 2.4, 0.75], [0, 2.38, 1.05], [0, 2.2, 1.15]], 0.13);
  // crest plumes
  carve(K, col, 1.05);
  for (const [a, l] of [[0, 1.1], [0.25, 0.85], [-0.25, 0.85]]) tuftOf(K, [a * 0.4, 2.6, 0.45], [a, 2.85, 0.0], [a * 1.4, 2.75 - Math.abs(a), 0.4 - l], 0.14, 0.1);
  K.mat(0x4a4658, 'stone'); for (const d of [-1, 1]) K.ball(d * 0.24, 2.47, 0.66, 0.06, 0.05, 0.08, 6, 4);
  for (const d of [-1, 1]) {
    carve(K, col, 0.95);
    blob(K, d * 0.28, 0.65, 0, 0.2, 0.32, 0.22);
    limb(K, [[d * 0.28, 0.5, 0], [d * 0.3, 0.25, 0.05], [d * 0.3, 0.08, 0.1]], 0.09, 0.08, 3);
    gold(K); for (let f = -1; f <= 1; f++) horn(K, [[d * 0.3, 0.08, 0.1], [d * 0.3 + f * 0.12, 0.1, 0.35], [d * 0.3 + f * 0.16, 0.0, 0.5]], 0.06);
    // wing: an arm and two rows of feathers
    K.push(d * 0.4, 1.65, -0.05, -d * 0.45, 0, d * 0.55, 0.85);
    carve(K, col, 1.02);
    limb(K, [[0, 0, 0], [d * 0.8, 0.6, 0], [d * 1.5, 1.0, 0], [d * 2.1, 1.15, 0]], 0.22, 0.08, 8);
    const n = seg(10, 7);
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1), ax = d * (0.2 + t * 1.85), ay = 0.1 + Math.sin(t * 1.6) * 1.05, len = 1.0 + t * 0.9, ang = -HP + 0.1 + t * 1.75;
      carve(K, col, i % 2 ? 0.92 : 1.02);
      feather(K, ax, ay, (i % 2) * 0.03, d, ang, len, 0.2);
      if (i < n - 1) { carve(K, col, 1.1); feather(K, ax, ay, 0.1, d, ang - 0.1, len * 0.55, 0.2); }
    }
    K.pop();
  }
  carve(K, col, 0.95);
  for (let i = -2; i <= 2; i++) { K.push(0, 0.8, -0.35, i * 0.3, 0.9); K.ball(0, -0.6, 0, 0.18, 0.7, 0.06, 6, 4); K.pop(); }
  K.pop();
}
function feather(K, x, y, z, d, ang, len, w) {
  const a = d > 0 ? ang : Math.PI - ang;
  K.push(x, y, z, 0, 0, a);
  K.extrude([[-0.1, -w * 0.6], [len * 0.5, -w], [len * 0.85, -w * 0.6], [len, 0.02], [len * 0.8, w * 0.7], [len * 0.4, w * 0.9], [-0.1, w * 0.6]], -0.04, 0.04, { b: 0.035 });
  K.pop();
}

/** Champion's monument: a gilded Poké Ball held aloft between wings on a column. */
export function monument(K, h = 4, col = L.pale) {
  stone(K, mul(col, 0.8)); prism(K, 0, -0.6, 0, [[1.5, 0, 0.7], [1.5, 0.95], [1.4, 1.05], [1.2, 1.05]]);
  stone(K, col); prism(K, 0, 0.45, 0, [[1.15, 0, 0.85], [1.15, 0.3], [0.9, 0.45], [0.8, 1.3], [0.95, 1.4], [0.95, 1.55], [0.6, 1.6]]);
  gold(K); prism(K, 0, 1.3, 0, [[0.86, 0], [0.85, 0.12]]);
  K.mat(col, 'stone'); K.lathe(0, 2.0, 0, [[0.55, 0, 0.85], [0.45, 0.3], [0.36, h - 2.3], [0.55, h - 2.1], [0.7, h - 1.9], [0, h - 1.9]], seg(14, 8));
  for (let i = 0; i < 4; i++) { K.push(0, 0, 0, i * HP); ballBadge(K, 0, 1.15, 0.76, 0.2, { rim: L.gold }); K.pop(); }
  gold(K);
  for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU + 0.785; K.tube(curve([[Math.cos(a) * 0.3, h + 0.05, Math.sin(a) * 0.3], [Math.cos(a) * 0.75, h + 0.5, Math.sin(a) * 0.75], [Math.cos(a) * 0.62, h + 1.1, Math.sin(a) * 0.62]], 6), (t) => 0.1 - t * 0.07, 5); }
  pokeBall(K, 0, h + 0.85, 0, 0.6, { both: true, top: 0xd8403a });
}

/** Obelisk inlaid with a glowing seam. */
export function obelisk(K, h = 6, col = L.stone, glow = 0xffc860) {
  stone(K, mul(col, 0.75)); K.box(0, -0.2, 0, 1.9, 1.4, 1.9, { b: 0.08, ao: 0.3 });
  stone(K, col); K.box(0, 0.65, 0, 1.5, 0.3, 1.5, { b: 0.05 });
  K.mat(col, 'stone'); prism(K, 0, 0.8, 0, [[0.78, 0, 0.8], [0.5, h], [0.5, h + 0.01]], 4, 0.785);
  gold(K); prism(K, 0, 0.8 + h, 0, [[0.54, 0], [0.54, 0.12], [0, 1.1]], 4, 0.785);
  for (let i = 0; i < 4; i++) {
    K.push(0, 0.8, 0, i * HP); K.push(0, 0, 0.56, 0, -Math.atan((0.2) / h));
    K.mat(L.roofD, 'plain'); K.box(0, h * 0.5, -0.01, 0.36, h * 0.78, 0.05, { b: 0 });
    K.mat(mix(glow, 0x000000, 0.3), 'plain', FX.glow); K.box(0, h * 0.5, 0.02, 0.06, h * 0.7, 0.04, { b: 0 });
    gold(K); for (let j = 0; j < 4; j++) K.rbox(0, h * (0.22 + j * 0.19), 0.04, 0.24, 0.24, 0.06, 0, 0, Math.PI / 4, { b: 0.02 });
    K.pop(); K.pop();
  }
}
