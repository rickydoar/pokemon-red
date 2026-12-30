import { mul, mix } from '../../../town/kit.js';
import { PAL, lantern } from '../../../town/parts.js';
import { crate } from '../../../town/props.js';
import { C, FX, HP, TAU, curve, sag, gold, glow, enamel, lamp, finial, ashlar, prism } from '../../regions/cape/kit.js';
import { M, C as N } from '../../../arenas/river/mats.js';
import * as W from '../../../arenas/river/parts.js';

// Props for the Route 25 trails, authored at the origin of K and facing +Z.

const WHITE = 0xfbf6ec, WOOD = 0x9a6a44, BRIGHT = [0xe8503a, 0xf6c445, 0x3f8ad0, 0x5ab86a, 0xb46ad8, 0xff8a3a];

// ---------- symbols ----------
export function star(K, x, y, z, r, d = 0.05, n = 5, inner = 0.45) {
  const pts = Array.from({ length: n * 2 }, (_, i) => { const a = HP + (i / (n * 2)) * TAU, q = i % 2 ? r * inner : r; return [x + Math.cos(a) * q, y + Math.sin(a) * q]; });
  K.extrude(pts, z, z + d, { b: 0.005 });
}
export function moon(K, x, y, z, r, d = 0.05) {
  const pts = [];
  for (let i = 0; i <= 12; i++) { const a = 1.0 + (i / 12) * (TAU - 2.0); pts.push([x + Math.cos(a) * r, y + Math.sin(a) * r]); }
  for (let i = 11; i > 0; i--) { const a = 1.25 + (i / 12) * (TAU - 2.5); pts.push([x + r * 0.42 + Math.cos(a) * r * 0.82, y + Math.sin(a) * r * 0.86]); }
  K.extrude(pts, z, z + d, { b: 0.005 });
}
function wave(K, x, y, z, r) {
  for (let j = 0; j < 3; j++) {
    const pts = Array.from({ length: 13 }, (_, i) => { const t = i / 12; return [x + (t - 0.5) * r * 2.2, y + (j - 1) * r * 0.55 + Math.sin(t * TAU * 1.5) * r * 0.18, z]; });
    K.tube(pts, r * 0.09, 5, { cap: true });
  }
}

/** Standing stone carved with one or two glowing marks. */
export function carvedStone(K, marks, col = 0xa8a296) {
  K.mat(mul(col, 0.85), 'stone'); K.lathe(0, -0.4, 0, [[0.95, 0, 0.7], [0.9, 0.55], [0.75, 0.65], [0, 0.65]], 8);
  const H = marks.length > 1 ? 2.3 : 1.9;
  K.mat(col, 'stone');
  K.extrude([[-0.62, 0.1], [0.62, 0.1], [0.58, H - 0.5], [0.4, H - 0.12], [0.05, H + 0.05], [-0.35, H - 0.1], [-0.58, H - 0.45]], -0.25, 0.25, { b: 0.06 });
  K.mat(mul(col, 0.6), 'stone'); K.extrude([[-0.44, 0.45], [0.44, 0.45], [0.42, H - 0.55], [0.25, H - 0.3], [-0.25, H - 0.3], [-0.42, H - 0.55]], 0.24, 0.27, { b: 0.005 });
  marks.forEach((m, i) => {
    const y = marks.length > 1 ? 1.55 - i * 0.75 : 1.05;
    if (m === 'wave') { glow(K, 0x3a9ad8); wave(K, 0, y, 0.29, 0.32); }
    if (m === 'star') { glow(K, 0xe8a030); star(K, 0, y, 0.27, 0.32, 0.04); }
    if (m === 'moon') { glow(K, 0xa8b8e8); moon(K, 0.03, y, 0.27, 0.28, 0.04); }
  });
  K.mat(0x6a9a44, 'leaf', FX.leaf); K.ball(0.1, H - 0.02, 0, 0.35, 0.1, 0.28, 8, 4, { wob: 0.2 }); K.ball(-0.6, 0.3, 0.2, 0.25, 0.15, 0.25, 7, 4, { wob: 0.2 });
  for (let i = 0; i < 5; i++) { const a = 2.6 + i * 1.0; K.mat(K.vary(col, 0.1), 'stone'); K.ball(Math.cos(a) * 1.0, 0.08, Math.sin(a) * 0.8, 0.22, 0.16, 0.2, 6, 4, { wob: 0.2 }); }
}

// ---------- kite meadow ----------
/** Flat diamond kite in the XY plane. */
export function kiteShape(K, s, a, b, tail = 1) {
  const T = [0, s, 0], R = [s * 0.7, s * 0.3, 0], B = [0, -s * 1.1, 0], L = [-s * 0.7, s * 0.3, 0], O = [0, s * 0.3, s * 0.12];
  [[T, L], [L, B], [B, R], [R, T]].forEach(([p, q], i) => {
    K.mat(i % 2 ? a : b, 'cloth');
    K.face([O, p, q], [0, 0.2, 1]); K.face([O, p, q], [0, 0.2, -1], 0.85);
  });
  K.mat(0xd8b080, 'wood'); K.rod([0, s, 0.02], [0, s * 0.3, s * 0.13], 0.012, 0.012, 3); K.rod([0, s * 0.3, s * 0.13], [0, -s * 1.1, 0.02], 0.012, 0.012, 3);
  if (!tail) return;
  const pts = Array.from({ length: 7 }, (_, i) => [Math.sin(i * 1.1) * 0.12 * s, -s * 1.1 - (i / 6) * s * 1.6 * tail, 0]);
  K.mat(WHITE); K.tube(pts, 0.01, 3);
  K.mat(a, 'cloth');
  for (let i = 2; i < 7; i += 2) { const [x, y] = pts[i]; for (const d of [-1, 1]) K.extrude([[x, y], [x + d * 0.12, y + 0.07], [x + d * 0.12, y - 0.07]], -0.01, 0.01, { b: 0 }); }
}

/** Kite seller's stall. Footprint 3.4 x 1.8. Returns the top of its mast in world space. */
export function kiteStall(K) {
  const hw = 1.6, hd = 0.8;
  K.mat(WOOD, 'wood');
  for (const sx of [-1, 1]) { K.box(sx * hw, 1.2, hd, 0.14, 3.0, 0.14, { ao: 0.3 }); K.box(sx * hw, 1.45, -hd, 0.14, 3.5, 0.14, { ao: 0.3 }); }
  K.mat(0x3f8a9a, 'boards'); K.box(0, 0.45, hd - 0.25, hw * 2, 1.0, 0.6, { ao: 0.25 });
  K.mat(0xc4925e, 'wood'); K.box(0, 1.0, hd - 0.22, hw * 2 + 0.3, 0.1, 0.85, { b: 0.03 });
  K.mat(0xc4925e, 'planks'); K.box(0, 1.5, -hd, hw * 2, 3.0, 0.08, { b: 0, grain: 1 });
  K.mat(WHITE, 'cloth');
  K.cells(8, 2, (u, v) => [(u * 2 - 1) * (hw + 0.35), 3.25 - v * 0.6 - Math.sin(v * Math.PI) * 0.06, -hd - 0.3 + v * (hd * 2 + 0.9)], (i) => (i % 2 ? WHITE : 0xe8503a), { two: true });
  K.cells(8, 1, (u, v) => [(u * 2 - 1) * (hw + 0.35), 2.65 - v * 0.28, hd + 0.6], (i) => (i % 2 ? WHITE : 0xe8503a), { two: true });
  // kites on display
  for (let i = 0; i < 4; i++) { K.push(-1.15 + i * 0.77, 2.0 + (i % 2) * 0.15, -hd + 0.12, 0, 0, (i - 1.5) * 0.12); kiteShape(K, 0.42, BRIGHT[i], BRIGHT[(i + 2) % 6], 0.6); K.pop(); }
  for (const s of [-1, 1]) { K.push(s * (hw + 0.5), 1.0, 0.3, s * 0.5, -0.2, s * -0.15); kiteShape(K, 0.75, BRIGHT[s > 0 ? 4 : 1], BRIGHT[s > 0 ? 1 : 2], 0); K.pop(); }
  // spools on the counter
  for (let i = 0; i < 5; i++) {
    const x = -1.1 + i * 0.5;
    K.mat(0xd8b080, 'wood'); K.cyl(x, 1.05, hd - 0.2, 0.12, 0.12, 0.03, 8); K.cyl(x, 1.25, hd - 0.2, 0.12, 0.12, 0.03, 8, { bottom: true });
    K.mat(BRIGHT[i], 'rope'); K.cyl(x, 1.08, hd - 0.2, 0.09, 0.09, 0.17, 8, { top: false });
  }
  K.mat(WHITE, 'wood'); K.cyl(hw, 2.5, -hd, 0.07, 0.05, 3.4, 6);
  gold(K); K.ball(hw, 5.95, -hd, 0.1, 0.1, 0.1, 8, 5);
  return K.world(hw, 5.6, -hd).toArray();
}

/** Pole for a pennant or windsock. Returns a point below its top. */
export function mast(K, h = 5.5) {
  K.mat(0xc8bca6, 'stone'); K.cyl(0, -0.4, 0, 0.32, 0.26, 0.7, 8);
  K.mat(WHITE, 'wood'); K.cyl(0, 0.2, 0, 0.09, 0.06, h, 8);
  K.mat(0xd8443a, 'wood'); for (const y of [1, 2.5]) K.cyl(0, y, 0, 0.095, 0.09, 0.5, 8, { top: false });
  gold(K); K.ball(0, h + 0.28, 0, 0.12, 0.12, 0.12, 8, 5);
  return K.world(0, h - 0.25, 0).toArray();
}

export function pinwheel(K, i, h = 1.3) {
  K.mat(0xd8b080, 'wood'); K.rod([0, -0.2, 0], [0, h, 0], 0.025, 0.02, 4);
  K.push(0, h, 0.05, 0, 0, i);
  for (let k = 0; k < 4; k++) {
    K.push(0, 0, 0, 0, 0, k * HP); K.mat(k % 2 ? WHITE : BRIGHT[i % 6], 'plain');
    const q = [[0, 0, 0], [0.3, 0.05, 0.06], [0.22, 0.26, -0.02]];
    K.face(q, [0, 0, 1]); K.face(q, [0, 0, -1], 0.8); K.pop();
  }
  K.pop();
}

export function stake(K) { K.mat(WOOD, 'wood'); K.cyl(0, -0.2, 0, 0.06, 0.05, 1.2, 5); K.mat(WHITE, 'rope'); K.cyl(0, 0.8, 0, 0.09, 0.09, 0.14, 6); return K.world(0, 0.95, 0).toArray(); }

// ---------- cove ----------
export function lobsterPot(K) {
  K.mat(0xa88458, 'wood'); K.box(0, 0.03, 0, 0.9, 0.06, 0.6, { b: 0 });
  const arc = (x) => Array.from({ length: 7 }, (_, i) => { const a = (i / 6) * Math.PI; return [x, 0.05 + Math.sin(a) * 0.45, Math.cos(a) * 0.3]; });
  for (const x of [-0.42, 0, 0.42]) K.tube(arc(x), 0.02, 4);
  K.mat(0x8aa898, 'rope');
  for (let i = 1; i < 6; i++) { const a = (i / 6) * Math.PI; K.rod([-0.42, 0.05 + Math.sin(a) * 0.45, Math.cos(a) * 0.3], [0.42, 0.05 + Math.sin(a) * 0.45, Math.cos(a) * 0.3], 0.012, 0.012, 3); }
  enamel(K, 0xf0642e); K.ball(0.6, 0.15, 0.1, 0.15, 0.15, 0.15, 8, 6);
}

export function ropeCoil(K) { K.mat(PAL.rope, 'rope'); for (let i = 0; i < 3; i++) { K.push(0, 0.05 + i * 0.08, 0, 0, HP); K.torus(0, 0, 0, 0.3 - i * 0.03, 0.05, 12, 4); K.pop(); } }

export function driftwood(K, len = 3) {
  K.mat(0xb8a890, 'wood');
  K.tube(curve([[-len / 2, 0.1, 0], [-len / 6, 0.2, 0.15], [len / 5, 0.15, -0.1], [len / 2, 0.12, 0.2]], 8), (t) => 0.2 - t * 0.1, 7, { cap: true });
  K.tube(curve([[0, 0.18, 0], [0.4, 0.5, 0.3], [0.9, 0.7, 0.4]], 5), (t) => 0.08 - t * 0.06, 5);
}

// ---------- shrine (drawn into B.works) ----------
/** Lacquered gate spanning ±hw. */
export function gate(K, hw = 2.4, h = 4.2) {
  for (const s of [-1, 1]) {
    W.stone(K, N.stoneDark); K.cyl(s * hw, -0.5, 0, 0.42, 0.36, 1.0, 10);
    W.lacquer(K); K.cyl(s * hw, 0.4, 0, 0.24, 0.2, h - 0.4, 12);
    K.mat(N.ink, 'plain', M.lacquer); K.cyl(s * hw, 0.45, 0, 0.28, 0.27, 0.5, 12);
    W.gold(K); K.cyl(s * hw, h - 1.25, 0, 0.24, 0.24, 0.12, 12, { top: false });
  }
  W.lacquer(K); K.box(0, h - 0.85, 0, hw * 2 + 1.3, 0.3, 0.24, { b: 0.04 }); K.box(0, h - 0.4, 0, 0.3, 0.7, 0.2, { b: 0.03 });
  K.mat(N.ink, 'plain', M.lacquer); K.box(0, h - 0.42, 0, 0.7, 0.75, 0.28, { b: 0.03 });
  W.gold(K); star(K, 0, h - 0.42, 0.14, 0.26, 0.03); K.push(0, 0, 0, Math.PI); star(K, 0, h - 0.42, 0.14, 0.26, 0.03); K.pop();
  const beam = (dy, ext) => Array.from({ length: 11 }, (_, i) => { const t = (i / 10) * 2 - 1; return [t * (hw + ext), h + dy + t ** 4 * 0.45, 0]; });
  W.lacquer(K); K.sweep(beam(0.05, 1.0), [[-0.18, -0.15], [0.18, -0.15], [0.18, 0.15], [-0.18, 0.15]]);
  K.mat(N.ink, 'plain', M.lacquer); K.sweep(beam(0.32, 1.3), [[-0.24, -0.12], [0.24, -0.12], [0.3, 0.12], [-0.3, 0.12]]);
  W.gold(K); K.sweep(beam(0.46, 1.3), [[-0.12, -0.03], [0.12, -0.03], [0.12, 0.03], [-0.12, 0.03]]);
  // sacred rope with paper streamers
  K.mat(0xd8bc78, 'rope'); K.tube(sag([-hw, h - 1.1, 0.25], [hw, h - 1.1, 0.25], 0.35, 10), (t) => 0.06 + Math.sin(t * Math.PI) * 0.07, 6);
  K.mat(0xffffff, 'plain');
  for (let i = -2; i <= 2; i++) {
    const t = 0.5 + i * 0.16, x = (t - 0.5) * hw * 2, y = h - 1.2 - 0.35 * 4 * t * (1 - t);
    for (let k = 0; k < 3; k++) K.rbox(x + (k % 2) * 0.08, y - 0.1 - k * 0.16, 0.27, 0.14, 0.17, 0.01, 0, 0, 0.3, { b: 0 });
  }
}

/** Small shrine hall on a stone plinth. Plinth 5.2 x 4.4, floor at 0.7. */
export function shrine(K) {
  W.stone(K, N.stone, 'masonry'); K.box(0, -0.6, 0, 5.2, 2.4, 4.4, { b: 0.08 });
  W.stone(K, N.ivory); K.box(0, 0.65, 0, 5.4, 0.2, 4.6, { b: 0.05 });
  for (let i = 0; i < 3; i++) K.box(0, 0.02 - i * 0.24, 2.45 + i * 0.4, 2.6, 1.0, 0.45, { b: 0.03 });
  const y = 0.75, hw = 1.7, hd = 1.3, H = 2.7;
  K.mat(N.wood, 'planks'); K.box(0, y + 0.15, 0, 4.4, 0.3, 3.6, { b: 0.03 });
  K.mat(N.cream, 'plaster'); K.box(0, y + 0.3 + H / 2, -0.3, hw * 2, H, hd * 2 - 0.6, { b: 0 });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    W.lacquer(K); K.cyl(sx * hw, y + 0.3, sz * hd, 0.17, 0.15, H, 10);
    W.gold(K); K.cyl(sx * hw, y + 0.3, sz * hd, 0.22, 0.21, 0.2, 10);
  }
  W.lacquer(K, N.redDark);
  for (const sz of [-1, 1]) K.box(0, y + 0.3 + H - 0.15, sz * hd, hw * 2 + 0.8, 0.35, 0.3, { b: 0.04 });
  for (const sx of [-1, 1]) K.box(sx * hw, y + 0.3 + H - 0.15, 0, 0.3, 0.35, hd * 2 + 0.8, { b: 0.04 });
  // glowing lattice doors
  const fz = hd - 0.6;
  K.mat(0xffb060, 'plain', M.glow); K.box(0, y + 1.45, fz + 0.02, 2.4, 2.1, 0.05, { b: 0 });
  W.lacquer(K, N.redDark);
  for (let i = 0; i <= 8; i++) K.box(-1.2 + i * 0.3, y + 1.45, fz + 0.07, i % 4 ? 0.05 : 0.14, 2.2, 0.06, { b: 0 });
  for (let i = 0; i <= 6; i++) K.box(0, y + 0.4 + i * 0.35, fz + 0.07, 2.5, i % 6 ? 0.05 : 0.14, 0.06, { b: 0 });
  for (const s of [-1, 1]) { K.push(s * hw, 0, -0.3, s * HP); W.gold(K); K.torus(0, y + 1.7, 0.04, 0.5, 0.07, 16, 4); K.mat(0xffb060, 'plain', M.glow); K.ball(0, y + 1.7, 0, 0.48, 0.48, 0.04, 12, 6); K.pop(); }
  W.hipRoof(K, 0, y + 0.3 + H + 0.05, 0, 3.3, 2.8, 2.0, { ridge: 0, lift: 0.8, lanterns: true });
  W.spire(K, 0, y + 0.3 + H + 1.9, 0, 1.6);
  // bell and rope
  W.gold(K); K.ball(0, y + 2.55, hd + 0.3, 0.24, 0.22, 0.24, 10, 7);
  K.mat(0xc8402c, 'rope'); K.rod([0, y + 2.4, hd + 0.3], [0, y + 1.1, hd + 0.3], 0.06, 0.05, 6);
  K.mat(0xffffff, 'rope'); for (let i = 0; i < 4; i++) K.cyl(0, y + 1.2 + i * 0.3, hd + 0.3, 0.065, 0.065, 0.12, 6, { top: false });
  // offering box
  K.mat(N.wood, 'wood'); K.box(0, y + 0.6, hd + 0.15, 1.3, 0.6, 0.5, { b: 0.03 });
  W.gold(K); K.box(0, y + 0.92, hd + 0.15, 1.36, 0.06, 0.56, { b: 0.02 });
}

/** Chest body on a low plinth. */
export function chest(K) {
  ashlar(K, 0xcfc2a8); K.box(0, -0.1, 0, 1.8, 0.8, 1.3, { b: 0.05 });
  K.mat(0xe6dcc4, 'stone'); K.box(0, 0.33, 0, 1.9, 0.1, 1.4, { b: 0.03 });
  enamel(K, 0xa83028); K.box(0, 0.68, 0, 1.3, 0.6, 0.8, { b: 0.03 });
  K.mat(0x2a1a20); K.box(0, 0.985, 0, 1.16, 0.01, 0.66, { b: 0 });
  gold(K);
  for (const x of [-0.6, 0.6]) K.box(x, 0.68, 0, 0.12, 0.62, 0.83, { b: 0.01 });
  K.box(0, 0.42, 0, 1.33, 0.08, 0.83, { b: 0.01 }); K.box(0, 0.95, 0, 1.33, 0.06, 0.83, { b: 0 });
  K.mat(0x3a2c34, 'plain', FX.gloss); K.box(0, 0.7, 0.41, 0.86, 0.34, 0.04, { b: 0.01 });
  gold(K, 0xf6c860); for (const x of [-0.27, 0, 0.27]) K.rod([x, 0.7, 0.42], [x, 0.7, 0.47], 0.11, 0.11, 10);
}

/** Chest lid, hinged at the origin. */
export function chestLid(K) {
  const f = (e, g) => (u, v) => { const a = v * Math.PI; return [(u - 0.5) * (1.3 + e), Math.sin(a) * (0.32 + g), 0.4 - Math.cos(a) * (0.4 + g)]; };
  enamel(K, 0xa83028); K.grid(1, 8, f(0, 0), { two: true });
  const cap = Array.from({ length: 9 }, (_, i) => { const a = (i / 8) * Math.PI; return [0.4 - Math.cos(a) * 0.4, Math.sin(a) * 0.32]; });
  for (const s of [-1, 1]) { K.push(s * 0.65, 0, 0, -HP); K.extrude(cap, -0.02, 0.02, { b: 0 }); K.pop(); }
  gold(K);
  for (const x of [-0.6, 0.6]) { K.push(x, 0, 0); K.grid(1, 8, (u, v) => { const p = f(0, 0.015)(u, v); return [p[0] * 0.09, p[1], p[2]]; }, { two: true }); K.pop(); }
  K.box(0, 0.02, 0.81, 0.3, 0.16, 0.05, { b: 0.01 });
  K.mat(0x3a2c34); K.box(0, 0.01, 0.4, 1.2, 0.02, 0.7, { b: 0 });
}

/** Rack of wooden prayer plaques. */
export function plaqueRack(K) {
  W.lacquer(K); for (const s of [-1, 1]) K.box(s * 1.1, 0.9, 0, 0.14, 2.4, 0.14, { b: 0.02 });
  K.mat(N.wood, 'wood'); for (const y of [1.0, 1.5]) K.box(0, y, 0, 2.2, 0.06, 0.06, { b: 0 });
  W.hipRoof(K, 0, 2.05, 0, 1.5, 0.5, 0.4, { lift: 0.15, th: 0.1, simple: true, nu: 6 });
  for (const y of [1.0, 1.5]) for (let i = 0; i < 7; i++) {
    K.push(-0.85 + i * 0.28, y - 0.2, 0.05, 0, 0, K.rnd(-0.15, 0.15));
    K.mat(K.vary(0xe0b888, 0.08), 'wood'); K.extrude([[-0.11, -0.1], [0.11, -0.1], [0.11, 0.05], [0, 0.12], [-0.11, 0.05]], 0, 0.02, { b: 0 });
    K.mat(0xc8402c); K.box(0, 0.16, 0.01, 0.015, 0.1, 0.015, { b: 0 });
    K.pop();
  }
}

/** String of paper lanterns between two world points. */
export function lanternLine(K, A, B, drop = 0.7, n = 7) {
  K.mat(N.ink); K.tube(sag(A, B, drop, 12), 0.02, 4);
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n, p = A.map((v, k) => v + (B[k] - v) * t);
    W.paperLantern(K, p[0], p[1] - drop * 4 * t * (1 - t) - 0.28, p[2], 0.65, i % 2 ? 0xff7a50 : N.glow);
  }
}
export function lanternPole(K, h = 4.6) {
  W.stone(K, N.stoneDark); K.cyl(0, -0.4, 0, 0.3, 0.25, 0.8, 8);
  W.lacquer(K); K.cyl(0, 0.3, 0, 0.11, 0.09, h - 0.2, 8);
  W.finial(K, 0, h + 0.1, 0, 0.14, 8);
  return K.world(0, h, 0).toArray();
}

// ---------- camp ----------
function guy(K, a, b) {
  K.mat(PAL.rope, 'rope'); K.tube([a, b], 0.015, 3);
  K.mat(WOOD, 'wood'); K.rod([b[0], -0.1, b[2]], [b[0], 0.18, b[2]], 0.03, 0.03, 4);
}

/** Ridge tent with its door toward +Z. */
export function tent(K, col, trim, w = 2.8, l = 3.2, h = 2.3) {
  const hw = w / 2, hl = l / 2;
  K.mat(0x6a5a48, 'cloth'); K.box(0, -0.1, 0, w, 0.3, l, { b: 0 });
  for (const s of [-1, 1]) {
    K.mat(col, 'cloth');
    K.cells(6, 5, (u, v) => { const k = Math.sin(u * Math.PI) * Math.sin(v * Math.PI); return [s * (hw * (1 - v) - k * 0.1), v * (h - 0.08 * Math.sin(u * Math.PI)) - 0.05, (u - 0.5) * l, 0.8 + v * 0.25]; },
      (i, j) => (j === 0 || j === 4 ? trim : col), { two: true });
    K.mat(mix(col, trim, 0.3), 'cloth');
    K.grid(2, 4, (u, v) => { const xe = s * hw * (1 - v); return [xe * (1 - u * (0.4 + 0.25 * Math.sin(v * 3))), v * h, hl + u * 0.15 * (1 - v)]; }, { two: true });
  }
  K.mat(mul(col, 0.9), 'cloth'); K.face([[-hw, -0.05, -hl], [hw, -0.05, -hl], [0, h, -hl]], [0, 0.3, -1]);
  K.mat(mul(col, 0.4), 'cloth'); K.face([[-hw, -0.05, -hl + 0.03], [hw, -0.05, -hl + 0.03], [0, h, -hl + 0.03]], [0, 0, 1]);
  K.mat(0x4a78b8, 'cloth'); K.box(-0.4, 0.12, 0, 0.7, 0.14, 1.8, { b: 0.06 });
  K.mat(0xf4ecd8, 'cloth'); K.box(-0.4, 0.22, -0.7, 0.5, 0.12, 0.3, { b: 0.05 });
  lantern(K, 0.3, 0.32, 0.6, 1.0);
  K.mat(WOOD, 'wood');
  K.rod([0, 0, -hl], [0, h + 0.25, -hl], 0.04, 0.035, 6);
  for (const s of [-1, 1]) K.rod([s * (hw + 0.05), 0, hl + 0.03], [-s * 0.15, h + 0.3, hl + 0.03], 0.04, 0.035, 6);
  K.rod([0, h, -hl - 0.2], [0, h, hl + 0.2], 0.035, 0.035, 6, { bottom: true });
  for (const s of [-1, 1]) for (const z of [-hl, hl]) guy(K, [s * hw * 0.8, h * 0.2, z], [s * (hw + 0.6), 0, z * 1.1]);
}

export function logSeat(K, len = 1.8, r = 0.25) {
  K.mat(K.vary(0x7e5638, 0.1), 'wood'); K.rod([-len / 2, r * 0.9, 0], [len / 2, r * 0.9, 0], r, r * 0.95, 9, { top: false });
  K.mat(0xe0b480, 'wood'); for (const s of [-1, 1]) K.rod([s * (len / 2 - 0.01), r * 0.9, 0], [s * (len / 2 + 0.01), r * 0.9, 0], r * 0.9, r * 0.9, 9);
}

export function campfire(K) {
  K.mat(0x6a5a50, 'soil'); K.lathe(0, 0, 0, [[1.3, -0.1], [0.95, 0.05], [0, 0.07]], 14);
  for (let i = 0; i < 11; i++) { const a = (i / 11) * TAU; K.mat(K.vary(0xa8a29a, 0.1), 'stone'); K.ball(Math.cos(a) * 0.8, 0.1, Math.sin(a) * 0.8, 0.22, 0.17, 0.2, 7, 4, { wob: 0.15 }); }
  glow(K, 0xd04a18); K.ball(0, 0.08, 0, 0.5, 0.1, 0.5, 8, 3);
  K.mat(0x5a3a2a, 'wood'); for (let i = 0; i < 5; i++) { const a = i * 1.2566; K.rod([Math.cos(a) * 0.55, 0.05, Math.sin(a) * 0.55], [Math.cos(a) * 0.08, 0.6, Math.sin(a) * 0.08], 0.07, 0.05, 6); }
  // tripod and kettle
  K.mat(C.iron, 'plain', FX.gloss);
  for (let i = 0; i < 3; i++) { const a = i * 2.094 + 0.5; K.rod([Math.cos(a) * 1.1, -0.1, Math.sin(a) * 1.1], [0, 2.1, 0], 0.03, 0.025, 5); }
  K.rod([0, 2.1, 0], [0, 1.6, 0], 0.012, 0.012, 3);
  K.lathe(0, 1.3, 0, [[0, 0], [0.16, 0.02], [0.22, 0.14], [0.17, 0.28], [0.19, 0.3], [0, 0.27]], 10);
}

export function pack(K, col) {
  K.mat(col, 'cloth'); K.box(0, 0.35, 0, 0.5, 0.7, 0.35, { b: 0.1, ao: 0.3 });
  K.mat(mul(col, 0.8), 'cloth'); K.box(0, 0.25, 0.2, 0.36, 0.3, 0.12, { b: 0.05 });
  K.mat(0xe8d8b0, 'cloth'); K.rod([-0.35, 0.84, 0], [0.35, 0.84, 0], 0.13, 0.13, 8, { bottom: true });
}

/** Camp table with a map and a lantern. */
export function campTable(K, map = 0xf0e2c0) {
  K.mat(0xb07a4a, 'planks'); K.box(0, 0.8, 0, 1.8, 0.08, 0.9, { grain: 0 });
  K.mat(WOOD, 'wood'); for (const s of [-0.7, 0.7]) for (const d of [-1, 1]) K.beam([s, -0.1, d * 0.4], [s, 0.8, -d * 0.3], 0.07, 0.07);
  K.mat(map, 'plain'); K.rbox(-0.2, 0.85, 0, 1.0, 0.01, 0.65, 0, 0.15, 0, { b: 0 });
  lantern(K, 0.6, 1.08, -0.15, 1.0);
  enamel(K, 0x4a8ac8); K.cyl(0.55, 0.84, 0.25, 0.06, 0.06, 0.12, 8);
  enamel(K, 0xe8503a); K.ball(-0.6, 0.94, 0.25, 0.1, 0.1, 0.1, 8, 6);
}

export function supplies(K) {
  crate(K, 0.8); K.push(0.85, 0, 0.1, 0.3); crate(K, 0.6); K.pop(); K.push(0.05, 0.8, 0, 0.4); crate(K, 0.5); K.pop();
  K.push(-0.8, 0, 0.3, 0.6); pack(K, 0x5a8a4a); K.pop();
}

// ---------- stargazing bluff ----------
/** Brass observatory telescope on a tripod, aimed up toward +Z. */
export function starScope(K) {
  K.mat(0x7e5034, 'wood');
  for (let i = 0; i < 3; i++) { const a = i * 2.094 + 0.5; K.rod([Math.cos(a) * 0.9, 0, Math.sin(a) * 0.9], [Math.cos(a) * 0.1, 1.5, Math.sin(a) * 0.1], 0.06, 0.045, 6); }
  gold(K); K.cyl(0, 1.4, 0, 0.2, 0.16, 0.2, 10, { bottom: true });
  for (const s of [-1, 1]) K.box(s * 0.26, 1.8, 0, 0.06, 0.5, 0.14, { b: 0.01 });
  K.box(0, 1.62, 0, 0.58, 0.06, 0.16, { b: 0.01 });
  K.push(0, 1.95, 0, 0, HP - 0.6);
  enamel(K, 0x2c4a8a); K.lathe(0, -0.9, 0, [[0.14, 0], [0.2, 2.2]], 14);
  gold(K);
  for (const [y, r, l] of [[-1.0, 0.16, 0.2], [-0.1, 0.19, 0.2], [1.2, 0.23, 0.35]]) K.lathe(0, y, 0, [[r - 0.03, 0], [r, 0.02], [r + 0.01, l], [r - 0.03, l]], 14);
  K.lathe(0, -1.3, 0, [[0, 0], [0.05, 0], [0.05, 0.2], [0.12, 0.32]], 8);
  K.rod([0, -0.3, -0.28], [0, 0.5, -0.3], 0.05, 0.06, 8, { bottom: true });
  glow(K, 0x5a90d8); K.lathe(0, 1.5, 0, [[0.2, 0], [0, 0.03]], 14);
  K.pop();
}

/** Armillary sphere on a pedestal. */
export function armillary(K) {
  ashlar(K, 0xc8c0b4); prism(K, 0, 0, 0, [[0.8, -0.6, 0.7], [0.8, 0.3], [0.5, 0.45], [0.4, 1.2], [0.6, 1.35], [0.6, 1.5]], { n: 8 });
  gold(K); K.lathe(0, 1.5, 0, [[0.3, 0], [0.1, 0.15], [0.08, 0.5]], 8);
  K.push(0, 2.9, 0, 0, 0, 0.4);
  K.torus(0, 0, 0, 0.95, 0.05, 32, 5);
  K.push(0, 0, 0, HP); K.torus(0, 0, 0, 0.9, 0.04, 32, 4); K.pop();
  K.push(0, 0, 0, 0, HP); K.torus(0, 0, 0, 0.92, 0.06, 32, 4); K.pop();
  K.push(0, 0, 0, 0.6, HP + 0.5); enamel(K, 0x3a5aa8); K.torus(0, 0, 0, 0.85, 0.05, 32, 4); K.pop();
  gold(K); K.rod([0, -1.3, 0], [0, 1.3, 0], 0.03, 0.03, 5);
  glow(K, 0xf0b040); K.ball(0, 0, 0, 0.25, 0.25, 0.25, 12, 8, { ao: 0 });
  enamel(K, 0xe88ab0); K.ball(0.9, 0.2, 0, 0.12, 0.12, 0.12, 8, 6);
  enamel(K, 0x5ab0d8); K.ball(-0.5, -0.1, 0.75, 0.1, 0.1, 0.1, 8, 6);
  K.pop();
}

/** Standing stone of the star circle with a glowing star. */
export function menhir(K, h = 2.6, w = 0.55) {
  K.push(0, 0, 0, 0, K.rnd(-0.05, 0.05), K.rnd(-0.06, 0.06));
  K.mat(K.vary(0x9a9aa8, 0.06), 'stone');
  K.extrude([[-w, -0.6], [w, -0.6], [w * 0.9, h * 0.7], [w * 0.5, h], [-w * 0.3, h * 1.04], [-w * 0.85, h * 0.8]], -0.3, 0.3, { b: 0.1 });
  glow(K, 0x8a70e0); star(K, 0, h * 0.62, 0.3, w * 0.5, 0.03);
  K.mat(0x5f8a4a, 'leaf', FX.leaf); K.ball(0, h * 0.98, 0, w * 0.5, 0.12, 0.32, 7, 4, { wob: 0.2 });
  K.pop();
}

export function starLamp(K) {
  K.mat(C.iron, 'plain', FX.gloss); K.cyl(0, -0.3, 0, 0.14, 0.05, 2.6, 6);
  K.tube(curve([[0, 2.2, 0], [0.3, 2.6, 0], [0.6, 2.4, 0]], 6), 0.03, 4);
  lamp(K, 0.6, 2.1, 0, 1.1, { col: 0x9a80ff, lite: true });
  finial(K, 0, 2.3, 0, 0.4);
}

/** Cluster of pale moon crystals. */
export function shards(K, s = 1, n = 5) {
  for (let i = 0; i < n; i++) {
    const a = i * 2.4 + K.R(), d = i ? 0.3 * s : 0, h = (i ? K.rnd(0.35, 0.8) : 1.15) * s, r = h * 0.17, lean = i ? 0.5 : 0.1;
    K.push(Math.cos(a) * d, -0.12 * s, Math.sin(a) * d, 0, Math.sin(a) * lean, -Math.cos(a) * lean);
    glow(K, [0x6a4cc0, 0x4c5cc0, 0x8a50b8][i % 3]);
    K.lathe(0, 0, 0, [[r * 0.8, 0, 0.35], [r, h * 0.72, 0.7], [0, h, 1.15]], 6, { crease: 1.1 });
    K.pop();
  }
}

/** Picnic blanket with a basket and a parasol. gy(a, b) gives the ground height. */
export function picnic(K, gy) {
  K.mat(0xe85a4a, 'gingham'); K.grid(4, 4, (u, v) => { const a = (u - 0.5) * 2.4, b = (v - 0.5) * 2; return [a, gy(a, b) + 0.06, b]; }, { flip: true, su: 2.4, sv: 2 });
  K.mat(0xc89a58, 'thatch'); K.box(0.4, 0.22, -0.3, 0.6, 0.36, 0.4, { b: 0.05 }); K.torus(0.4, 0.4, -0.3, 0.22, 0.025, 8, 4, Math.PI);
  enamel(K, 0xffffff); for (const [a, b] of [[-0.4, 0.2], [0.2, 0.5]]) K.cyl(a, 0.06, b, 0.16, 0.2, 0.03, 10);
  enamel(K, 0xe8402e); K.ball(-0.4, 0.15, 0.2, 0.07, 0.07, 0.07, 6, 4);
  K.mat(WHITE, 'wood'); K.rod([0.9, -0.2, 0.6], [0.7, 2.5, 0.5], 0.035, 0.035, 6);
  K.mat(WHITE, 'cloth');
  K.cells(8, 2, (u, v) => { const a = u * TAU, r = 0.02 + v * 1.5; return [0.7 + Math.cos(a) * r, 2.6 - v * v * 0.55, 0.5 + Math.sin(a) * r]; }, (i) => (i % 2 ? WHITE : 0xf0a030), { two: true });
}
