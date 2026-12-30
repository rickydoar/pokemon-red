import { FX, mul, mix, sag, curve } from '../../../../../hd/town/kit.js';
import { PAL, leaf } from '../../../../../hd/town/parts.js';
import { barrel, crate } from '../../../../../hd/town/props.js';
import { bucket, stool, gull } from '../../../../../hd/world/trails/cerulean/props.js';
import { ropeCoil } from '../../../../../hd/world/trails/cape/props.js';
import { Q, HP, seg } from './ctx.js';

// Fishing gear and small fittings, authored at the origin of K and facing +Z.

export const WOOD = { post: 0x8a6446, dark: 0x6e4c36, beam: 0x7c5840, rail: 0xa9825c, pale: 0xc4a27c, drift: 0xb8a890 };
export const PAINT = { red: 0xd8503a, teal: 0x2f8a8a, blue: 0x3a74b4, yellow: 0xf0b83a, white: 0xf6efe0, orange: 0xf07a34, green: 0x4f9a6a, navy: 0x2c4a78 };
export const BRIGHTS = [PAINT.red, PAINT.teal, PAINT.yellow, PAINT.blue, PAINT.orange, PAINT.green];

/** Round timber pile from y0 to y1, darkened and weedy at the waterline. */
export function pile(K, x, z, y0, y1, r, wy, col = WOOD.post, n = 8) {
  K.mat(K.vary(col, 0.1), 'wood');
  const wet = Math.min(y1 - 0.25, Math.max(y0 + 0.1, wy + 0.3));
  K.lathe(x, 0, z, [[r * 1.06, y0, 0.45], [r, wet - 0.2, 0.55], [r, wet + 0.12, 0.95], [r * 0.96, y1 - 0.05, 1.05], [r * 0.8, y1, 1.2], [0, y1, 1.3]], seg(n, 6));
}

export function wrap(K, x, y, z, r, n = 2) {
  K.mat(PAL.rope, 'rope');
  for (let i = 0; i < n; i++) K.lathe(x, y + i * 0.065, z, [[r, 0, 0.7], [r + 0.035, 0.032], [r, 0.065, 0.7]], 7);
}

/** Hanging ship lantern with a rounded glass. */
export function shipLamp(K, x, y, z, s = 1) {
  K.push(x, y, z, 0, 0, 0, s);
  K.mat(0xffa040, 'plain', FX.glow); K.lathe(0, -0.16, 0, [[0.08, 0, 0.8], [0.14, 0.14, 1.1], [0.1, 0.3, 0.9]], 8);
  K.mat(0x3a4a50, 'plain', FX.gloss);
  K.lathe(0, 0.13, 0, [[0, 0], [0.17, 0], [0.08, 0.1], [0.04, 0.16], [0, 0.2]], 8);
  K.lathe(0, -0.24, 0, [[0, 0], [0.12, 0.05], [0.12, 0.09], [0, 0.09]], 8);
  if (Q > 0.5) for (let i = 0; i < 3; i++) { const a = i * 2.094; K.tube([[Math.cos(a) * 0.11, -0.16, Math.sin(a) * 0.11], [Math.cos(a) * 0.16, -0.02, Math.sin(a) * 0.16], [Math.cos(a) * 0.13, 0.13, Math.sin(a) * 0.13]], 0.014, 3); }
  K.pop();
}

/** Crook arm reaching along local +X from a post top at height h, with a lamp. Returns the lamp position. */
export function crook(K, x, h, z, ry, reach = 0.65) {
  K.push(x, h, z, ry);
  K.mat(0x3a4a50, 'plain', FX.gloss);
  K.tube(curve([[0, -0.4, 0], [0, 0.15, 0], [reach * 0.5, 0.38, 0], [reach, 0.22, 0], [reach, 0.08, 0]], 8), 0.03, 5);
  shipLamp(K, reach, -0.2, 0, 1.3);
  const p = K.world(reach, -0.2, 0).toArray();
  K.pop();
  return p;
}

export function fish(K, x, y, z, s, col, rz = 0, ry = 0) {
  K.push(x, y, z, ry, 0, rz, s);
  K.mat(col, 'plain', FX.gloss); K.ball(0, 0, 0, 0.3, 0.13, 0.06, 8, 5);
  K.extrude([[-0.24, 0], [-0.45, 0.14], [-0.4, 0], [-0.45, -0.14]], -0.02, 0.02, { b: 0 });
  K.mat(0x202838); for (const q of [-1, 1]) K.ball(0.17, 0.03, q * 0.05, 0.025, 0.025, 0.02, 4, 3);
  K.pop();
}

/** Slatted crab pot with a float tied on. */
export function crabPot(K, float = PAINT.orange) {
  const w = 0.95, d = 0.62, h = 0.46;
  K.mat(K.vary(0xa07a52, 0.1), 'wood'); K.box(0, 0.03, 0, w, 0.06, d, { b: 0 });
  const arc = (x) => Array.from({ length: 7 }, (_, i) => { const a = (i / 6) * Math.PI; return [x, 0.05 + Math.sin(a) * h, Math.cos(a) * d * 0.48]; });
  for (const x of [-0.45, 0, 0.45]) K.tube(arc(x), 0.025, 4);
  // dark netting core so the pot reads from afar
  K.mat(0x4e6a60, 'thatch');
  K.grid(1, 6, (u, v) => { const a = v * Math.PI; return [(u - 0.5) * w * 0.92, 0.05 + Math.sin(a) * h * 0.9, Math.cos(a) * d * 0.43, 0.55 + Math.sin(a) * 0.3]; }, { two: true });
  K.mat(K.vary(0xc09a6c, 0.08), 'wood');
  for (let i = 1; i < 6; i++) { const a = (i / 6) * Math.PI; K.rbox(0, 0.05 + Math.sin(a) * h, Math.cos(a) * d * 0.48, w, 0.03, 0.07, HP - a, 0, 0, { b: 0 }); }
  if (float) { K.mat(float, 'plain', FX.gloss); K.ball(0.62, 0.14, 0.12, 0.14, 0.14, 0.14, 8, 5); K.mat(PAINT.white, 'plain', FX.gloss); K.cyl(0.62, 0.11, 0.12, 0.145, 0.145, 0.06, 8, { top: false }); }
}

export function potStack(K) {
  crabPot(K, PAINT.orange);
  K.push(0.05, 0, 0.7, 0.12); crabPot(K, PAINT.yellow); K.pop();
  K.push(0, 0.5, 0.35, 0.5); crabPot(K, 0); K.pop();
}

/** Box of the day's catch. */
export function fishCrate(K) {
  K.mat(K.vary(0xb88c60, 0.1), 'planks'); K.box(0, 0.16, 0, 0.8, 0.32, 0.52, { b: 0.02, ao: 0.3 });
  K.mat(0xd8ecf4, 'plain', FX.gloss); K.box(0, 0.32, 0, 0.7, 0.03, 0.42, { b: 0 });
  for (let i = 0; i < 3; i++) { K.push(0.03, 0.37, -0.13 + i * 0.13, i % 2 ? Math.PI : 0, -HP); fish(K, 0, 0, 0, 0.8, [0x8aa8c0, 0xe88a60, 0xa8b8c8][i]); K.pop(); }
}

/** Cluster of cargo about 2 m across. */
export function cargo(K, i = 0) {
  const at = (x, y, z, r, f) => { K.push(x, y, z, r); f(); K.pop(); };
  if (i % 3 === 0) {
    at(-0.4, 0, 0, 0.1, () => crate(K, 0.85, 0xb88a5c)); at(-0.38, 0.85, 0, 0.5, () => crate(K, 0.55, 0xc49a6a));
    at(0.55, 0, 0.1, 0, () => barrel(K, 0.95, 0x9a6c48)); at(0.45, 0, 0.85, 0.3, () => fishCrate(K));
  } else if (i % 3 === 1) {
    at(0, 0, -0.3, 0, () => potStack(K)); at(-0.95, 0, 0.1, 0, () => barrel(K, 0.9, 0x8a6a50)); at(0.9, 0, 0.6, 0, () => ropeCoil(K));
  } else {
    at(0, 0, 0, 0, () => barrel(K, 1, 0xa06c44)); at(0.78, 0, 0.2, 0, () => barrel(K, 0.85, 0x8c6448));
    at(-0.2, 0, 0.85, 0.2, () => fishCrate(K)); at(-0.15, 0.34, 0.85, -0.1, () => fishCrate(K));
    at(-0.9, 0, 0.1, 0, () => netPile(K, 0.5));
  }
}

/** Heaped fishing net with floats. */
export function netPile(K, r = 0.6, col = 0x6a9a88) {
  K.mat(col, 'thatch'); K.ball(0, r * 0.15, 0, r, r * 0.45, r * 0.85, 9, 5, { wob: 0.25, ao: 0.4 });
  K.col(mul(col, 0.9)); K.ball(r * 0.5, r * 0.1, r * 0.3, r * 0.6, r * 0.3, r * 0.55, 8, 4, { wob: 0.25 });
  for (let i = 0; i < 5; i++) {
    const a = i * 1.3 + 0.4; K.mat(i % 2 ? PAINT.white : PAINT.orange, 'plain', FX.gloss);
    K.ball(Math.cos(a) * r * 0.75, r * (0.3 + (i % 2) * 0.12), Math.sin(a) * r * 0.65, 0.1, 0.1, 0.1, 7, 4);
  }
}

/**
 * Diamond-mesh net hanging between A and B. drop(u) gives its depth; out pushes the hem sideways.
 */
export function net(K, A, B, drop, { col = 0xc8b890, out = [0, 0], cell = 0.32, floats = true, sagY = 0.15 } = {}) {
  const len = Math.hypot(B[0] - A[0], B[2] - A[2]), c = Q < 0.6 ? cell * 1.5 : cell;
  const D = typeof drop === 'function' ? drop : () => drop;
  const P = (u, v) => {
    const t = Math.max(0, Math.min(1, u)), dd = D(t) * v;
    return [A[0] + (B[0] - A[0]) * t + out[0] * v, A[1] + (B[1] - A[1]) * t - sagY * 4 * t * (1 - t) - dd, A[2] + (B[2] - A[2]) * t + out[1] * v];
  };
  const dmax = Math.max(D(0), D(0.5), D(1)), n = Math.max(2, Math.round(len / c)), m = Math.max(2, Math.round(dmax / c));
  K.mat(col, 'rope');
  for (const dir of [1, -1]) for (let i = -m; i < n + m; i++) {
    const pts = [];
    for (let j = 0; j <= m; j++) { const u = (i + dir * j) / n; if (u >= -0.001 && u <= 1.001) pts.push(P(u, j / m)); }
    if (pts.length > 1) K.tube(pts.length > 3 ? [pts[0], pts[pts.length >> 1], pts[pts.length - 1]] : pts, 0.014, 3);
  }
  K.mat(PAL.rope, 'rope');
  const hem = Array.from({ length: 9 }, (_, i) => P(i / 8, 1));
  K.tube(hem, 0.022, 4); K.tube(Array.from({ length: 9 }, (_, i) => P(i / 8, 0)), 0.022, 4);
  if (floats) for (let i = 1; i < 8; i += 2) { K.mat(i % 4 === 1 ? PAINT.orange : PAINT.white, 'plain', FX.gloss); K.ball(hem[i][0], hem[i][1], hem[i][2], 0.09, 0.09, 0.09, 7, 4); }
}

/** Rod leaning from a butt point over a rest point, its line dropping to waterY. */
export function rod(K, a, rest, waterY, len = 3.2, col = 0xc8a060) {
  const d = [rest[0] - a[0], rest[1] - a[1], rest[2] - a[2]], l = Math.hypot(...d), u = d.map((v) => v / l);
  const at = (t, bend = 0) => [a[0] + u[0] * t, a[1] + u[1] * t - bend, a[2] + u[2] * t];
  const tip = at(len, 0.35);
  K.mat(col, 'wood'); K.tube([a, at(len * 0.5), at(len * 0.8, 0.1), tip], (t) => 0.028 - t * 0.018, 4);
  K.mat(0x4a3428); K.rod(a, at(0.55), 0.036, 0.032, 5);
  const r = at(0.65); K.mat(0x8a94a0, 'plain', FX.gloss); K.ball(r[0], r[1] - 0.07, r[2], 0.06, 0.06, 0.06, 6, 4);
  if (waterY === null) return;
  const hl = Math.hypot(u[0], u[2]) || 1, f = [tip[0] + (u[0] / hl) * 1.6, waterY, tip[2] + (u[2] / hl) * 1.6];
  K.mat(0xf4f0e8); K.tube(sag(tip, f, 0.25, 5), 0.009, 3);
  K.mat(PAINT.red, 'plain', FX.gloss); K.ball(f[0], waterY + 0.08, f[2], 0.09, 0.09, 0.09, 7, 4);
  K.mat(PAINT.white, 'plain', FX.gloss); K.ball(f[0], waterY + 0.02, f[2], 0.085, 0.06, 0.085, 7, 3);
}

/** An angler's spot: rod over the rail at z = 0.5, water toward +Z, bucket and stool beside it. */
export function anglerSpot(K, waterY, i = 0, o = {}) {
  const rail = o.rail ?? 0.95;
  rod(K, [0, 0.05, -0.35], [0.05, rail + 0.06, 0.5], waterY, 3.3, i % 2 ? 0x8a5a3a : 0xc8a060);
  if (o.twin) rod(K, [0.55, 0.05, -0.3], [0.75, rail + 0.06, 0.5], waterY, 3.0, 0x3a6a9a);
  K.push(-0.55, 0, 0.05, i); bucket(K, BRIGHTS[i % 6]); K.pop();
  if (o.stool) { K.push(0.1, 0, -0.75); stool(K); K.pop(); }
  if (o.box) {
    K.push(0.75, 0, 0, 0.3); K.mat(PAINT.green, 'plain', FX.gloss); K.box(0, 0.13, 0, 0.5, 0.26, 0.28, { b: 0.03 });
    K.mat(PAINT.white); K.box(0, 0.27, 0, 0.52, 0.05, 0.3, { b: 0.01 }); K.mat(PAL.iron); K.box(0, 0.32, 0, 0.2, 0.04, 0.04, { b: 0 }); K.pop();
  }
}

/** Iron bollard. */
export function bollard(K) {
  K.mat(0x3c4650, 'plain', FX.gloss);
  K.lathe(0, 0, 0, [[0.22, 0], [0.22, 0.06], [0.14, 0.1], [0.13, 0.4], [0.2, 0.45], [0.2, 0.52], [0, 0.58]], 10);
  wrap(K, 0, 0.2, 0, 0.14, 2);
}

/** Cluster of three leaning mooring piles bound with rope. Origin at the waterline. */
export function dolphin(K, wy, x, z, h = 2.2, bird = false) {
  for (let i = 0; i < 3; i++) {
    const a = i * 2.094 + x, c = Math.cos(a), s = Math.sin(a), t = h - (i ? 0.35 + i * 0.1 : 0);
    K.mat(K.vary(WOOD.post, 0.1), 'wood');
    K.tube([[x + c * 0.45, wy - 2, z + s * 0.45], [x + c * 0.3, wy + 0.2, z + s * 0.3], [x + c * 0.14, wy + t, z + s * 0.14]], 0.17, 7, { cap: true, k: (q) => 0.5 + q * 0.6 });
  }
  wrap(K, x, wy + h - 0.95, z, 0.32, 3);
  K.mat(PAINT.white, 'wood'); K.cyl(x + Math.cos(x) * 0.14, wy + h - 0.3, z + Math.sin(x) * 0.14, 0.175, 0.175, 0.18, 7, { top: false });
  if (bird) gull(K, x + Math.cos(x) * 0.14, wy + h, z + Math.sin(x) * 0.14, x * 3, 1.3);
}

/** Small float for crab lines. */
export function floatBall(K, col) {
  K.mat(col, 'plain', FX.gloss); K.ball(0, 0.1, 0, 0.22, 0.26, 0.22, 8, 5);
  K.mat(PAINT.white, 'plain', FX.gloss); K.cyl(0, 0.06, 0, 0.225, 0.225, 0.1, 8, { top: false });
  K.mat(WOOD.dark); K.rod([0, 0.3, 0], [0, 0.75, 0], 0.02, 0.015, 4);
  K.mat(col, 'cloth'); K.extrude([[0, 0.75], [0.28, 0.66], [0, 0.57]], -0.01, 0.01, { b: 0 });
}

/** Timber bench without ironwork. */
export function plankBench(K, col = WOOD.rail) {
  for (let i = 0; i < 3; i++) { K.mat(K.vary(col, 0.08), 'wood'); K.box(0, 0.46, -0.17 + i * 0.17, 1.9, 0.06, 0.15, { b: 0.015 }); }
  for (let i = 0; i < 2; i++) { K.mat(K.vary(col, 0.08), 'wood'); K.rbox(0, 0.72 + i * 0.2, -0.27 - i * 0.04, 1.9, 0.15, 0.05, -0.2, 0, 0, { b: 0.015 }); }
  K.mat(WOOD.dark, 'wood');
  for (const s of [-0.75, 0.75]) { K.box(s, 0.2, 0.15, 0.1, 0.5, 0.1, { b: 0.01 }); K.beam([s, -0.05, -0.18], [s, 1.0, -0.36], 0.1, 0.1, { b: 0.01 }); K.box(s, 0.4, 0, 0.1, 0.08, 0.5, { b: 0 }); }
}

/** Ladder down the side of a deck, facing +Z, top at y = 0. */
export function ladder(K, drop = 1.8) {
  K.mat(WOOD.beam, 'wood');
  for (const s of [-0.32, 0.32]) { K.box(s, (0.8 - drop) / 2, 0.08, 0.08, drop + 0.8, 0.08, { b: 0.01 }); K.box(s, 0.8, -0.1, 0.08, 0.08, 0.44, { b: 0.01 }); }
  for (let y = -0.15; y > -drop; y -= 0.32) K.box(0, y, 0.1, 0.64, 0.06, 0.06, { b: 0 });
}

/** Striped canvas shade on four posts. */
export function canopy(K, W, hw, hd, h, col) {
  K.mat(WOOD.post, 'wood');
  for (const a of [-1, 1]) for (const b of [-1, 1]) K.box(a * hw, h / 2, b * hd, 0.16, h + (b < 0 ? 0.5 : 0), 0.16, { b: 0.03, ao: 0.25 });
  K.box(0, h - 0.05, hd, hw * 2 + 0.4, 0.14, 0.12, { b: 0.02 }); K.box(0, h + 0.2, -hd, hw * 2 + 0.4, 0.14, 0.12, { b: 0.02 });
  for (const a of [-1, 1]) K.beam([a * hw, h + 0.2, -hd], [a * hw, h - 0.05, hd], 0.1, 0.12, { b: 0.01 });
  const n = Math.round(hw * 4);
  W.mat(PAINT.white, 'cloth', FX.cloth); W.phase = W.R();
  W.cells(n, 3, (u, v) => [(u * 2 - 1) * (hw + 0.25), h + 0.3 - v * 0.27 - Math.sin(v * Math.PI) * 0.1, -hd - 0.25 + v * (hd * 2 + 0.5)], (i) => (i % 2 ? PAINT.white : col), { n: () => [0, 1, 0.1] });
  W.swayFn = (x, y) => Math.max(0, h - y) * 0.3;
  W.cells(n, 1, (u, v) => [(u * 2 - 1) * (hw + 0.25), h + 0.03 - v * 0.3, hd + 0.25], (i) => (i % 2 ? PAINT.white : col), { n: () => [0, 0.3, 1] });
  W.swayFn = null;
}

/** Hanging paper lantern. */
export function paperLamp(K, x, y, z, s = 1, col = 0xffa860, cap = 0x3a2c34) {
  K.mat(mul(col, 0.75), 'plain', FX.glow); K.ball(x, y, z, 0.26 * s, 0.32 * s, 0.26 * s, 8, 5, { ao: 0.2 });
  K.mat(cap); K.cyl(x, y + 0.27 * s, z, 0.14 * s, 0.12 * s, 0.08 * s, 8, { b: 0 }); K.cyl(x, y - 0.35 * s, z, 0.12 * s, 0.14 * s, 0.08 * s, 8, { b: 0, bottom: true });
  K.mat(cap); K.rod([x, y - 0.35 * s, z], [x, y - 0.6 * s, z], 0.02 * s, 0.04 * s, 4);
}

export function lampString(K, A, B, drop, n, cols = [0xffa860, 0xff8a60, 0xffd890]) {
  K.mat(0x5a4a40, 'rope'); K.tube(sag(A, B, drop, 12), 0.018, 3);
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n; K.phase = K.R(); K.sway = 0.04;
    paperLamp(K, A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t - drop * 4 * t * (1 - t) - 0.25, A[2] + (B[2] - A[2]) * t, 0.65, cols[i % cols.length]);
    K.sway = 0;
  }
}

/** Clump of cattails and tall reeds. */
export function cattails(K, n = 7, h = 1.7) {
  K.phase = K.R();
  for (let i = 0; i < n; i++) {
    const a = i * 2.4, r = 0.1 + (i / n) * 0.45, x = Math.cos(a) * r, z = Math.sin(a) * r, t = h * K.rnd(0.7, 1.15), lx = Math.cos(a) * 0.2, lz = Math.sin(a) * 0.2;
    K.swayFn = (px, py) => Math.max(0, py / h) * 0.12;
    K.mat(mix(0x5a8a3a, 0x8aa848, K.R())); K.tube([[x, -0.4, z], [x + lx * 0.4, t * 0.5, z + lz * 0.4], [x + lx, t, z + lz]], 0.018, 3);
    K.mat(K.vary(0x7a4a2c, 0.1), 'cloth'); K.rod([x + lx * 0.85, t * 0.8, z + lz * 0.85], [x + lx, t * 0.98, z + lz], 0.05, 0.045, 6, { bottom: true });
    K.swayFn = null;
    leaf(K, x, -0.1, z, a, t * 0.55, 0.12, 2.4, 0.9, 0x6a9a40, 0.1);
  }
}

/** Clump of wild leeks, Farfetch'd's favourite. */
export function leeks(K, n = 5, s = 1) {
  for (let i = 0; i < n; i++) {
    const a = i * 2.4, r = i ? 0.25 * s + (i % 3) * 0.12 : 0, x = Math.cos(a) * r, z = Math.sin(a) * r, h = K.rnd(0.28, 0.38) * s;
    K.mat(0xf2f0dc, 'plain', FX.gloss); K.cyl(x, -0.05, z, 0.06 * s, 0.055 * s, h, 6, { top: false });
    K.mat(0xb8d880); K.cyl(x, h - 0.05, z, 0.055 * s, 0.05 * s, 0.14 * s, 6, { top: false });
    for (let k = 0; k < 4; k++) leaf(K, x, h + 0.05 * s, z, a + k * 1.57, 0.5 * s, 0.16 * s, 1.7, 1.0, 0x4f9a44, 0.05);
  }
}

/** Oversized woodland mushroom. */
export function bigShroom(K, h, r, col, glow = false) {
  const lean = K.rnd(-0.15, 0.15) * h;
  K.mat(0xf0e4cc, 'plaster'); K.tube([[0, -0.2, 0], [lean * 0.3, h * 0.5, 0], [lean, h, 0]], (t) => r * (0.32 - t * 0.12), 8, { k: (t) => 0.7 + t * 0.3 });
  K.push(lean, h, 0, 0, 0, -lean * 0.4);
  K.mat(glow ? mul(col, 0.7) : col, 'plain', glow ? FX.glow : FX.gloss);
  K.lathe(0, -r * 0.1, 0, [[r * 0.95, 0, 0.8], [r, r * 0.12], [r * 0.8, r * 0.45], [r * 0.4, r * 0.68, 1.1], [0, r * 0.72, 1.15]], seg(14, 8));
  K.mat(glow ? mul(col, 0.5) : 0xe8d0b0, 'plain', glow ? FX.glow : 0); K.lathe(0, -r * 0.1, 0, [[0, r * 0.15, 0.6], [r * 0.95, 0, 0.8]], 10);
  if (!glow) { K.mat(0xfff6e8); for (let i = 0; i < 6; i++) { const a = i * 1.1 + 0.3, q = i % 2 ? 0.45 : 0.72; K.ball(Math.cos(a) * r * q, r * (q < 0.5 ? 0.55 : 0.4), Math.sin(a) * r * q, r * 0.12, r * 0.06, r * 0.12, 6, 3); } }
  K.pop();
}

/** Tall foxglove-like spire. */
export function spire(K, h, col) {
  K.phase = K.R(); K.swayFn = (x, y) => Math.max(0, y / h) * 0.08;
  K.mat(0x4f8a3a); K.tube([[0, -0.1, 0], [0.03, h * 0.5, 0], [0, h, 0.02]], 0.02, 3);
  K.mat(col, 'plain', FX.leaf);
  for (let i = 0; i < 8; i++) { const t = i / 8, a = i * 2.4, r = 0.09 * (1 - t * 0.6); K.col(mix(col, 0xffffff, t * 0.4)); K.ball(Math.cos(a) * 0.07, h * (0.45 + t * 0.55), Math.sin(a) * 0.07, r, r * 1.1, r, 5, 3, { ao: 0.1 }); }
  K.swayFn = null;
}
