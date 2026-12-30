import { FX, mul, mix, curve, sag } from '../../../../../hd/town/kit.js';
import { PAL, lantern, stoneWall, leaf, bush, flower } from '../../../../../hd/town/parts.js';
import { clothPanel, flag } from '../../../../../hd/town/props.js';
import { prism } from '../../../../../hd/world/regions/pewter/stone.js';
import { Q } from './rock.js';

// Hand-built props of the pass. Each stands at the origin facing +Z.

const HP = Math.PI / 2, TAU = 6.2832;
export const WOOD = 0x94643e, DARK = 0x6a4630, PALE = 0xc09060;
export const STONES = [0xc4a88a, 0xb49a82, 0xccb498, 0xa89a8c, 0xbc9c80];
export const FLAGS = [0xd8503a, 0xf0b43a, 0x3f8a8a, 0xf4e8cc, 0x5a78b8];
const wood = (K, c = WOOD) => K.mat(K.vary(c, 0.08), 'wood');
const stone = (K, c) => K.mat(K.vary(c ?? K.pick(STONES), 0.07), 'stone');
const iron = (K) => K.mat(0x4a4e58, 'plain', FX.gloss);

/** Fieldstone pier standing on y. */
export function pier(K, x, y, z, w, h, d = w) {
  K.mat(0x6e6258, 'stone'); K.box(x, y + h / 2, z, w - 0.08, h, d - 0.08, { b: 0, skip: 'y' });
  for (let i = 0; i < 4; i++) {
    const hw = (i % 2 ? d : w) / 2, off = (i % 2 ? w : d) / 2;
    K.push(x, 0, z, i * HP); K.push(0, 0, off - 0.05);
    stoneWall(K, -hw, hw, y, y + h, { row: 0.36, cols: STONES, mortar: false, d: 0.1 });
    K.pop(); K.pop();
  }
  stone(K, 0xd2c0a6); K.box(x, y + h + 0.08, z, w + 0.2, 0.18, d + 0.2, { b: 0.05 });
}

/** Log lying along X. */
export function log(K, x, y, z, len, r = 0.22, a = 0, col = 0x7e5638) {
  K.push(x, y, z, a, 0, HP);
  wood(K, col); K.cyl(0, -len / 2, 0, r, r * 0.95, len, 9, { top: false });
  K.mat(0xe0b480, 'endgrain'); K.uo = K.vo = 0.5; K.us = 0.5 / r;
  for (const s of [-1, 1]) K.face(Array.from({ length: 9 }, (_, i) => [Math.cos((i / 9) * TAU) * r * 0.97, (s * len) / 2, Math.sin((i / 9) * TAU) * r * 0.97]), [0, s, 0]);
  K.pop();
}

/** String of square trail pennants. */
export function pennants(C, A, B, drop = 0.8, gap = 0.6, cols = FLAGS) {
  const { K, W } = C, len = Math.hypot(B[0] - A[0], B[2] - A[2]), n = Math.max(2, Math.round(len / gap));
  K.mat(PAL.rope, 'rope'); K.tube(sag(A, B, drop, 12), 0.018, 3);
  const ang = Math.atan2(-(B[2] - A[2]), B[0] - A[0]), w = Math.min(0.42, gap * 0.75);
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n;
    W.push(lerp3(A, B, t, 0), lerp3(A, B, t, 1) - drop * 4 * t * (1 - t), lerp3(A, B, t, 2), ang);
    clothPanel(W, w, w * 1.3, cols[i % cols.length], { nu: 1, nv: 2, amp: 0.16, shape: (v) => 1 - v * 0.3 });
    W.pop();
  }
}
const lerp3 = (a, b, t, i) => a[i] + (b[i] - a[i]) * t;

/** Tall pole with a pennant. Returns the top in chunk space. */
export function mast(C, x, z, h = 5, col = FLAGS[0]) {
  const { K, W } = C, y = C.gy(x, z);
  wood(K, DARK); K.cyl(x, y - 0.5, z, 0.11, 0.07, h + 0.5, 7);
  K.mat(PAL.brass, 'plain', FX.gloss); K.ball(x, y + h + 0.08, z, 0.12, 0.12, 0.12, 8, 5);
  for (let i = 0; i < 5; i++) { stone(K); K.ball(x + Math.cos(i * 1.26) * 0.25, y + 0.05, z + Math.sin(i * 1.26) * 0.25, 0.22, 0.18, 0.2, 6, 4, { wob: 0.15 }); }
  W.push(x, y + h - 0.4, z, -0.64); flag(W, 1.5, 0.6, col, { pennant: true, amp: 0.4 }); W.pop();
  C.circ(x, z, 0.2);
  return [x, y + h - 0.9, z];
}

/** Stacked trail marker. */
export function cairn(K, s = 1) {
  let y = -0.05;
  for (let i = 0; i < 6; i++) { const r = (0.55 - i * 0.075) * s, h = r * 0.42; stone(K); K.ball(K.rnd(-0.05, 0.05) * s, y + h * 0.7, K.rnd(-0.05, 0.05) * s, r, h, r * 0.85, 8, 5, { wob: 0.12, ao: 0.4 }); y += h * 1.5; }
  return y;
}

/** Trail blaze: a post with a painted band and a ribbon. */
export function blaze(C, col = 0xd8503a) {
  const { K, W } = C;
  wood(K); K.box(0, 0.6, 0, 0.22, 1.6, 0.22, { ao: 0.3, b: 0.04 });
  K.mat(col, 'wood'); K.box(0, 1.15, 0, 0.24, 0.22, 0.24, { b: 0.02 });
  K.mat(0xf4e8cc, 'wood'); K.box(0, 1.0, 0, 0.24, 0.06, 0.24, { b: 0 });
  W.push(0.12, 1.2, 0, 0.4); flag(W, 0.6, 0.14, col, { amp: 0.3, nv: 1 }); W.pop();
  for (let i = 0; i < 4; i++) { stone(K); K.ball(Math.cos(i * 1.6) * 0.22, 0.05, Math.sin(i * 1.6) * 0.22, 0.2, 0.15, 0.18, 6, 4, { wob: 0.15 }); }
}

/** Rope-and-post rail along points in chunk space. */
export function ropeRail(C, pts, o = {}) {
  const { K } = C, h = 0.95; let prev = null;
  for (let i = 0; i < pts.length - 1; i++) {
    const [x0, z0] = pts[i], [x1, z1] = pts[i + 1], len = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.round(len / 2.4));
    for (let k = i ? 1 : 0; k <= n; k++) {
      const x = x0 + ((x1 - x0) * k) / n, z = z0 + ((z1 - z0) * k) / n, y = o.y ?? C.gy(x, z);
      wood(K, DARK); K.cyl(x, y - 0.6, z, 0.11, 0.1, h + 0.7, 7);
      K.mat(PAL.rope, 'rope'); K.cyl(x, y + h - 0.15, z, 0.125, 0.125, 0.12, 7);
      if (prev) { K.tube(sag([prev[0], prev[1] + h - 0.08, prev[2]], [x, y + h - 0.08, z], 0.22, 6), 0.03, 4); K.tube(sag([prev[0], prev[1] + h * 0.5, prev[2]], [x, y + h * 0.5, z], 0.15, 6), 0.025, 4); }
      prev = [x, y, z];
    }
    C.rect((x0 + x1) / 2, (z0 + z1) / 2, len / 2, 0.12, Math.atan2(-(z1 - z0), x1 - x0));
  }
}

/** Split-log bench. */
export function logBench(K) {
  log(K, 0, 0.45, 0, 2.0, 0.2);
  for (const s of [-0.7, 0.7]) { wood(K, DARK); K.cyl(s, -0.2, 0, 0.2, 0.18, 0.55, 8); }
  wood(K, DARK); for (const s of [-0.7, 0.7]) K.beam([s, 0.3, -0.15], [s, 1.0, -0.35], 0.08, 0.08);
  wood(K, PALE); K.rbox(0, 0.9, -0.3, 2.0, 0.2, 0.06, -0.25, 0, 0);
}

/** Board on two posts with lettering on the front. */
export function board(C, text, o = {}) {
  const { K } = C, w = o.w ?? 2.2, h = o.h ?? 0.7, y = o.y ?? 1.5;
  wood(K, DARK); for (const s of [-1, 1]) K.box(s * (w / 2 - 0.15), (y + h / 2) / 2, -0.06, 0.14, y + h / 2 + 0.5, 0.14, { ao: 0.3 });
  wood(K, o.frame ?? DARK); K.box(0, y, 0.03, w + 0.12, h + 0.12, 0.08, { b: 0.02 });
  C.label(text, 0, y, 0.078, w, h, o.style || { bg: '#7a4e30', fg: '#fbe6bc', edge: '#d8a860', size: 0.6 }, 96);
  if (o.roof !== false) { K.mat(o.roof ?? 0x8a4a34, 'shingle'); K.rbox(0, y + h / 2 + 0.2, 0, w + 0.5, 0.08, 0.6, 0.25, 0, 0); }
  C.rect(0, 0, w / 2, 0.15);
}

export const WARN = { bg: '#f2c230', fg: '#2a2020', edge: '#2a2020', size: 0.6, shadow: 'rgba(255,240,180,0.4)' };

/** Yellow warning triangle with an exclamation mark. */
export function hazard(K, x, y, z, s = 1) {
  K.push(x, y, z, 0, 0, 0, s);
  K.mat(0x2a2428, 'plain'); K.extrude([[-0.5, -0.4], [0.5, -0.4], [0, 0.48]], -0.03, 0.03, { b: 0.01 });
  K.mat(0xf4c02a, 'plain'); K.extrude([[-0.38, -0.33], [0.38, -0.33], [0, 0.34]], 0.02, 0.045, { b: 0 });
  K.mat(0x2a2428, 'plain'); K.box(0, 0.0, 0.05, 0.08, 0.28, 0.02, { b: 0 }); K.box(0, -0.22, 0.05, 0.08, 0.08, 0.02, { b: 0 });
  K.pop();
}

/** Striped barricade across X. */
export function barricade(K, w = 3) {
  wood(K, DARK);
  for (const s of [-1, 1]) for (const d of [-1, 1]) K.beam([s * (w / 2 - 0.3), -0.1, d * 0.4], [s * (w / 2 - 0.3), 1.25, 0], 0.1, 0.1);
  for (const y of [0.6, 1.05]) {
    const n = Math.round(w / 0.4);
    for (let i = 0; i < n; i++) { K.mat(i % 2 ? 0xf4ece0 : 0xd8402e, 'wood'); K.box(-w / 2 + ((i + 0.5) * w) / n, y, 0.12 + (1.05 - y) * 0.3, w / n, 0.24, 0.05, { b: 0 }); }
  }
}

// ---------------- camp ----------------

/** Dome tent. */
export function domeTent(C, col, trim, r = 1.5) {
  const { K } = C, h = r * 1.2;
  const P = (a, t, k = 1) => { const e = t * HP, rr = r * Math.cos(e) * k; return [Math.cos(a) * rr, Math.sin(e) * h * k, Math.sin(a) * rr * 1.15]; };
  const n = 8;
  for (let i = 0; i < n; i++) {
    const a0 = HP + ((i - 0.5) / n) * TAU, a1 = a0 + TAU / n;
    K.mat(i === 0 ? mul(col, 0.35) : i % 2 ? col : mix(col, 0xffffff, 0.15), 'cloth');
    K.grid(3, 5, (u, v) => { const p = P(a0 + (a1 - a0) * u, v, 1 - Math.sin(u * Math.PI) * 0.04); return [p[0], p[1], p[2], 0.75 + v * 0.3]; }, { n: (p) => [p[0], p[1] + 0.2, p[2]] });
    if (i) { K.mat(trim, 'cloth'); K.grid(3, 1, (u, v) => P(a0 + (a1 - a0) * u, v * 0.16, 1.02), { n: (p) => [p[0], 0.2, p[2]] }); }
  }
  K.mat(0x3a3a44, 'plain');
  for (const a of [HP - TAU / 16, HP + TAU * 0.44]) K.tube(Array.from({ length: 13 }, (_, i) => (i <= 6 ? P(a, i / 6, 1.02) : P(a + Math.PI, (12 - i) / 6, 1.02))), 0.025, 4);
  // rain fly over the door
  C.W.mat(trim, 'cloth', FX.cloth); C.W.phase = C.W.R(); C.W.swayFn = (x, y, z) => Math.max(0, z - r) * 0.08;
  C.W.grid(4, 3, (u, v) => { const w = 0.5 + v * 0.5; return [(u - 0.5) * 2 * w, h * (0.85 - v * 0.1) - Math.sin(u * 3.14) * 0.08, r * 0.75 + v * 1.2]; });
  C.W.swayFn = null;
  iron(K); for (const s of [-1, 1]) K.rod([s, 0, r * 0.75 + 1.2], [s, h * 0.78, r * 0.75 + 1.2], 0.02, 0.02, 4);
  K.mat(0x4a78b8, 'cloth'); K.rod([-0.4, 0.14, r * 1.15 + 0.3], [0.4, 0.14, r * 1.15 + 0.3], 0.14, 0.14, 8, { bottom: true });
  C.circ(0, 0, r);
}

/** Campfire ringed with stones, a pot on a tripod. */
export function firePit(W, C) {
  const { K } = C;
  K.mat(0x5e5048, 'soil'); K.lathe(0, 0, 0, [[1.3, -0.05], [1.0, 0.04], [0, 0.06]], 14);
  for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; stone(K, 0xa89c90); K.ball(Math.cos(a) * 0.85, 0.1, Math.sin(a) * 0.85, 0.24, 0.18, 0.21, 7, 4, { wob: 0.15 }); }
  K.mat(0xd04a18, 'stone', FX.glow); K.ball(0, 0.08, 0, 0.55, 0.1, 0.55, 8, 3);
  K.mat(0x4a3226, 'wood'); for (let i = 0; i < 6; i++) { const a = i * 1.047; K.rod([Math.cos(a) * 0.6, 0.05, Math.sin(a) * 0.6], [Math.cos(a) * 0.1, 0.55, Math.sin(a) * 0.1], 0.07, 0.05, 6); }
  W.fire(K, 0, 0.15, 0, 1.3); W.smoke.push(K.world(0, 2.2, 0));
  wood(K, DARK); for (let i = 0; i < 3; i++) { const a = i * 2.094 + 0.3; K.rod([Math.cos(a) * 1.15, -0.1, Math.sin(a) * 1.15], [-Math.cos(a) * 0.1, 2.3, -Math.sin(a) * 0.1], 0.04, 0.03, 5); }
  K.mat(PAL.iron); K.rod([0, 2.1, 0], [0, 1.55, 0], 0.012, 0.012, 3);
  K.mat(0x3d4350, 'plain', FX.gloss); K.lathe(0, 1.15, 0, [[0, 0], [0.2, 0.02], [0.27, 0.16], [0.23, 0.32], [0.2, 0.32], [0, 0.28, 0.5]], 10);
  K.torus(0, 1.45, 0, 0.22, 0.014, 8, 3, Math.PI);
  C.circ(0, 0, 1.05); C.mow(0, 0, 1.8, 1.8, 0, 0.1);
}

/** Folding camp table with mugs, a map and a lantern. */
export function campTable(W, C) {
  const { K } = C;
  K.mat(0xb07a4a, 'planks'); K.box(0, 0.8, 0, 1.8, 0.07, 0.9);
  wood(K); for (const s of [-0.7, 0.7]) for (const d of [-1, 1]) K.beam([s, 0, d * 0.4], [s, 0.8, -d * 0.3], 0.07, 0.07);
  K.mat(0xf0e2c0); K.rbox(-0.25, 0.845, 0, 0.9, 0.01, 0.6, 0, 0.15, 0, { b: 0 });
  K.mat(0xc84a3a); K.rbox(-0.25, 0.855, 0, 0.55, 0.01, 0.03, 0, 0.5, 0, { b: 0 });
  K.mat(0x5a8a4a); K.rbox(-0.45, 0.855, -0.12, 0.2, 0.01, 0.15, 0, 0.3, 0, { b: 0 });
  lantern(K, 0.6, 1.1, -0.15, 1.0); W.glow(K, 0.6, 1.1, -0.15, 0.8);
  for (const [x, z, c] of [[0.4, 0.25, 0x4a8ac8], [0.7, 0.25, 0xd8503a]]) { K.mat(c, 'plain', FX.gloss); K.cyl(x, 0.835, z, 0.06, 0.06, 0.12, 8); }
  C.rect(0, 0, 0.9, 0.45);
}

/** Lean-to shelter of poles and canvas. */
export function leanTo(C, col = 0x8a9a5a) {
  const { K, W } = C;
  wood(K);
  for (const s of [-1.5, 1.5]) { K.rod([s, -0.2, 0.8], [s, 2.3, 0.8], 0.06, 0.05, 6); K.rod([s, -0.2, -1.1], [s, 0.9, -1.1], 0.06, 0.05, 6); }
  K.rod([-1.8, 2.2, 0.8], [1.8, 2.2, 0.8], 0.05, 0.05, 6, { bottom: true });
  W.mat(col, 'cloth', FX.cloth); W.phase = W.R(); W.swayFn = (x) => 0.04 * (1 - Math.abs(x) / 1.7);
  W.grid(6, 5, (u, v) => [(u - 0.5) * 3.3, 2.25 - v * 1.5 - Math.sin(u * 3.14) * Math.sin(v * 3.14) * 0.15, 1.0 - v * 2.4], { n: () => [0, 1, -0.5] });
  W.swayFn = null;
  for (const [x, c] of [[-0.7, 0xc85a3a], [0.6, 0x4a78b8]]) { K.mat(c, 'cloth'); K.box(x, 0.08, -0.1, 0.75, 0.14, 1.8, { b: 0.06 }); K.mat(0xf4ecd8, 'cloth'); K.box(x, 0.18, -0.8, 0.5, 0.12, 0.3, { b: 0.05 }); }
  C.rect(0, -0.1, 1.6, 1.1);
}

/** Chopping block with an axe. */
export function chopBlock(K) {
  wood(K, 0x7e5638); K.cyl(0, -0.1, 0, 0.36, 0.32, 0.6, 10);
  K.mat(0xe0b480, 'endgrain'); K.uo = K.vo = 0.5; K.us = 1.5; K.lathe(0, 0.505, 0, [[0.3, 0], [0, 0]], 10);
  wood(K, PALE); K.rod([0.05, 0.55, 0], [0.5, 1.1, 0.1], 0.025, 0.025, 5);
  iron(K); K.rbox(0.05, 0.55, 0, 0.2, 0.16, 0.04, 0, 0, 0.6);
  for (let i = 0; i < 4; i++) { wood(K, PALE); K.rbox(Math.cos(i * 1.7) * 0.7, 0.08, Math.sin(i * 1.7) * 0.7, 0.5, 0.14, 0.14, 0, i, 0.3); }
}

// ---------------- lookout ----------------

/** Coin-operated viewer on a post. */
export function viewer(K) {
  K.mat(0x3f6a6a, 'plain', FX.gloss); K.lathe(0, -0.1, 0, [[0.3, 0], [0.28, 0.2], [0.1, 0.3], [0.08, 1.3], [0.14, 1.35]], 10);
  K.push(0, 1.4, 0, 0, 0.12);
  K.mat(0xd8a040, 'plain', FX.gloss); K.box(0, 0, 0, 0.5, 0.3, 0.45, { b: 0.08 });
  for (const s of [-0.13, 0.13]) { K.rod([s, 0, 0.15], [s, 0, 0.42], 0.1, 0.12, 10, { bottom: true }); K.mat(0x2a3040, 'plain', FX.gloss); K.rod([s, 0, 0.42], [s, 0, 0.44], 0.09, 0.09, 10); K.rod([s * 0.7, 0, -0.3], [s * 0.7, 0, -0.2], 0.05, 0.05, 8, { bottom: true }); K.mat(0xd8a040, 'plain', FX.gloss); }
  K.pop();
}

/** Slanted panorama board. */
export function panorama(K) {
  wood(K, DARK); for (const s of [-0.8, 0.8]) K.box(s, 0.4, 0, 0.12, 1.2, 0.12);
  K.push(0, 1.05, 0, 0, -0.8);
  wood(K); K.box(0, 0, 0, 2.2, 0.9, 0.08);
  K.mat(0xf0e2c0); K.box(0, 0, 0.045, 2.0, 0.72, 0.01, { b: 0 });
  K.mat(0x8aa0c0); K.extrude([[-0.95, -0.3], [0.95, -0.3], [0.95, 0.0], [0.6, 0.25], [0.3, 0.02], [-0.1, 0.3], [-0.5, 0.0], [-0.75, 0.15], [-0.95, -0.05]], 0.05, 0.06, { b: 0, back: false });
  K.mat(0xb87a50); K.extrude([[-0.95, -0.3], [0.95, -0.3], [0.95, -0.15], [0.4, -0.02], [0.0, -0.18], [-0.4, 0.02], [-0.95, -0.12]], 0.06, 0.07, { b: 0, back: false });
  K.mat(0xd8402e); K.ball(0.1, -0.22, 0.075, 0.05, 0.05, 0.01, 6, 4);
  K.pop();
}

/** Open timber shelter with a shingled roof. */
export function shelter(W, C, hw = 2.2, hd = 1.6) {
  const { K } = C, h = 2.8;
  K.mat(0xa89880, 'masonry'); K.box(0, -0.5, 0, hw * 2 + 0.8, 1.4, hd * 2 + 0.8, { b: 0.05, ao: 0.3 });
  K.mat(PAL.deck, 'planks'); K.box(0, 0.22, 0, hw * 2 + 0.5, 0.08, hd * 2 + 0.5, { b: 0.01 });
  for (const a of [-1, 1]) for (const b of [-1, 1]) {
    wood(K, DARK); K.box(a * hw, h / 2 + 0.2, b * hd, 0.24, h, 0.24, { ao: 0.3 });
    K.beam([a * hw, h - 0.5, b * hd], [a * (hw - 0.7), h + 0.15, b * hd], 0.12, 0.12);
    K.beam([a * hw, h - 0.5, b * hd], [a * hw, h + 0.15, b * (hd - 0.7)], 0.12, 0.12);
    C.circ(a * hw, b * hd, 0.2);
  }
  wood(K, DARK);
  for (const b of [-1, 1]) K.box(0, h + 0.2, b * hd, hw * 2 + 0.8, 0.24, 0.22);
  for (const a of [-1, 1]) K.box(a * hw, h + 0.2, 0, 0.22, 0.24, hd * 2 + 0.8);
  const rise = 1.5, e = hd + 0.7, ang = Math.atan2(rise, e), sl = Math.hypot(rise, e);
  for (const s of [-1, 1]) {
    K.mat(0x7a5a48, 'shingle'); K.rbox(0, h + 0.35 + rise / 2, (s * e) / 2, hw * 2 + 1.6, 0.16, sl + 0.1, s * ang, 0, 0, { b: 0.03 });
    wood(K, DARK); for (const a of [-1, 1]) K.rbox(a * (hw + 0.8), h + 0.3 + rise / 2, (s * e) / 2, 0.1, 0.26, sl + 0.15, s * ang, 0, 0);
  }
  log(K, 0, h + 0.45 + rise, 0, hw * 2 + 1.9, 0.14);
  K.mat(0xa87850, 'boards'); for (const a of [-1, 1]) { K.push(a * hw, 0, 0, HP); K.extrude([[-hd, h + 0.3], [hd, h + 0.3], [0, h + 0.3 + rise * 0.95]], -0.05, 0.05, { b: 0 }); K.pop(); }
  wood(K, PALE); K.box(0, 0.7, -hd + 0.3, hw * 2 - 0.6, 0.08, 0.45); for (const s of [-1.2, 0, 1.2]) K.box(s, 0.45, -hd + 0.3, 0.1, 0.45, 0.35);
  K.mat(PAL.iron); K.rod([0, h + 1.4, 0], [0, h, 0], 0.015, 0.015, 3);
  lantern(K, 0, h - 0.3, 0, 1.4); W.glow(K, 0, h - 0.3, 0, 1.4);
}

// ---------------- hollow ----------------

/** Clump of wild leeks. */
export function leeks(K, n = 7, r = 0.7) {
  for (let i = 0; i < n; i++) {
    const a = i * 2.4, d = r * Math.sqrt((i + 0.3) / n), x = Math.cos(a) * d, z = Math.sin(a) * d, h = K.rnd(0.35, 0.55);
    K.mat(0xf2f0dc); K.cyl(x, -0.05, z, 0.05, 0.045, h * 0.6, 6, { top: false });
    K.mat(0xa8d070); K.cyl(x, h * 0.55 - 0.05, z, 0.045, 0.04, h * 0.4, 6, { top: false });
    for (let k = 0; k < 3; k++) leaf(K, x, h * 0.85, z, a + k * 2.1, K.rnd(0.45, 0.7), 0.1, 1.3, 0.6, k % 2 ? 0x4f9a40 : 0x6ab048, 0.05);
  }
}

/** Hanging vine with leaves. */
export function vine(K, x, y, z, len, col = 0x4a8a3c) {
  const pts = []; for (let i = 0; i <= 6; i++) { const t = i / 6; pts.push([x + Math.sin(t * 4 + x) * 0.12 * t, y - len * t, z + Math.cos(t * 3 + z) * 0.1 * t]); }
  K.mat(0x4a6a30, 'plain', FX.leaf); K.swayFn = (a, b) => ((y - b) / len) * 0.15; K.tube(pts, 0.025, 3); K.swayFn = null;
  const n = Math.round(len * 5 * Math.max(0.5, Q));
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n, p = pts[Math.min(6, Math.round(t * 6))], a = i * 2.4, s = 0.16 * (1 - t * 0.4), py = y - len * t;
    K.mat(K.vary(i % 3 ? col : 0x7ab048, 0.1), 'plain', FX.leaf); K.sway = t * 0.15;
    const c = Math.cos(a) * s, d = Math.sin(a) * s;
    for (const sg of [1, -1]) {
      const A = K.v(p[0], py, p[2], c * sg, 0.5, d * sg, 0, 0, 0.8), B = K.v(p[0] + c - d * 0.5, py - s * 0.4, p[2] + d + c * 0.5, c * sg, 0.5, d * sg), Cc = K.v(p[0] + c * 2, py - s, p[2] + d * 2, c * sg, 0.5, d * sg, 0, 0, 1.1), D = K.v(p[0] + c + d * 0.5, py - s * 0.4, p[2] + d - c * 0.5, c * sg, 0.5, d * sg);
      K.quad(A, B, Cc, D);
    }
    K.sway = 0;
  }
}

/** Mossy standing stone, half swallowed by growth. */
export function mossStone(K, h = 2.6, w = 0.7) {
  K.push(0, 0, 0, 0, K.rnd(-0.08, 0.08), K.rnd(-0.1, 0.1));
  K.mat(K.vary(0x9a9a8a, 0.06), 'stone'); prism(K, 0, -0.4, 0, [[w * 1.1, 0, 0.6], [w, h * 0.5 + 0.4, 0.9], [w * 0.8, h + 0.2], [w * 0.45, h + 0.6], [0, h + 0.7]], 6, 0.3, 0.08);
  K.mat(0x6a9a40, 'leaf', FX.leaf); K.ball(0, h + 0.15, 0, w * 0.7, 0.22, w * 0.65, 8, 4, { wob: 0.2 });
  K.ball(w * 0.5, 0.3, w * 0.4, w * 0.7, 0.5, w * 0.6, 8, 4, { wob: 0.2 });
  // carved spiral
  K.mat(0xe8a050, 'plain', FX.glow);
  K.tube(Array.from({ length: 24 }, (_, i) => { const t = i / 23, a = t * 12, r = 0.04 + t * w * 0.4; return [Math.cos(a) * r, h * 0.55 + Math.sin(a) * r, w * 0.93 - (h * 0.55 + Math.sin(a) * r - h * 0.5) * 0.12]; }), 0.025, 3);
  K.pop();
  bush(K, -w * 0.8, 0.2, 0.2, 0.5, { n: 3 });
}

/** Fallen mossy trunk along X. */
export function fallenTrunk(K, len = 6, r = 0.5) {
  K.mat(0x6e5440, 'wood');
  K.tube(curve([[-len / 2, r * 0.7, 0], [-len / 6, r * 0.85, 0.15], [len / 6, r * 0.75, -0.1], [len / 2, r * 0.6, 0.1]], 10), (t) => r * (1.1 - t * 0.4), 10, { cap: true });
  K.rod([len * 0.1, r, 0], [len * 0.25, r * 3, 0.6], r * 0.3, r * 0.1, 6);
  for (let i = 0; i < 5; i++) { const a = i * 1.26; K.rod([-len / 2, r * 0.7, 0], [-len / 2 - 0.6, r * 0.7 + Math.sin(a) * 1.1, Math.cos(a) * 1.1], r * 0.35, 0.05, 5); }
  K.mat(0x6a9a40, 'leaf', FX.leaf); for (let i = 0; i < 5; i++) K.ball(-len * 0.35 + i * len * 0.17, r * 1.6 - i * 0.06, 0.05, 0.7, 0.14, r * 0.7, 8, 4, { wob: 0.25 });
  for (let i = 0; i < 6; i++) { K.mat(i % 2 ? 0xe0a060 : 0xd88a50, 'plain'); K.ball(-len * 0.3 + i * len * 0.11, r * (0.6 + (i % 3) * 0.3), r * 0.95, 0.2, 0.05, 0.16, 7, 3); }
}

/** Twig nest with a few eggs. */
export function nest(K, r = 0.7) {
  K.mat(0x8a6a44, 'thatch'); K.lathe(0, 0, 0, [[r * 0.7, -0.05, 0.7], [r, r * 0.3], [r * 0.95, r * 0.5], [r * 0.7, r * 0.5], [r * 0.5, r * 0.2, 0.6], [0, r * 0.18, 0.6]], 12);
  for (let i = 0; i < 14; i++) { const a = i * 0.9, b = a + 1.1; wood(K, 0x7a5a3a); K.rod([Math.cos(a) * r, r * (0.15 + (i % 4) * 0.1), Math.sin(a) * r], [Math.cos(b) * r * 1.05, r * (0.25 + (i % 3) * 0.1), Math.sin(b) * r * 1.05], 0.025, 0.02, 3); }
  K.mat(0xf4ecd8, 'plain', FX.gloss); for (let i = 0; i < 3; i++) K.ball(Math.cos(i * 2.1) * r * 0.25, r * 0.35, Math.sin(i * 2.1) * r * 0.25, r * 0.17, r * 0.22, r * 0.17, 8, 6);
}

export function blooms(K, r, n, cols) {
  for (let i = 0; i < n; i++) { const a = K.R() * TAU, d = Math.sqrt(K.R()) * r, x = Math.cos(a) * d, z = Math.sin(a) * d, h = K.rnd(0.3, 0.6); K.mat(0x4a8a3a); K.rod([x, 0, z], [x, h, z], 0.015, 0.012, 3); flower(K, x, h, z, 0.13, K.pick(cols), [x * 0.3, 1, z * 0.3]); }
}

// ---------------- shore ----------------

/** Mooring buoy floating at y=0. */
export function buoy(K, col = 0xe8502e) {
  K.mat(col, 'plain', FX.gloss); K.lathe(0, -0.3, 0, [[0.3, 0], [0.45, 0.3], [0.42, 0.6], [0.2, 0.9]], 10);
  K.mat(0xf4ece0, 'plain', FX.gloss); K.lathe(0, 0.15, 0, [[0.445, 0], [0.43, 0.15]], 10);
  iron(K); K.rod([0, 0.6, 0], [0, 1.3, 0], 0.04, 0.04, 5);
  K.mat(0xffb040, 'plain', FX.glow); K.ball(0, 1.35, 0, 0.1, 0.12, 0.1, 8, 5);
}

/** Life ring on a post. */
export function ringPost(K) {
  wood(K, DARK); K.box(0, 0.8, 0, 0.16, 2.0, 0.16, { ao: 0.3 });
  K.push(0, 1.3, 0.14);
  for (let i = 0; i < 8; i++) { K.mat(i % 2 ? 0xf8f0e4 : 0xe8502e, 'plain', FX.gloss); K.push(0, 0, 0, 0, 0, (i / 8) * TAU); K.torus(0, 0, 0, 0.32, 0.08, 4, 6, TAU / 8); K.pop(); }
  K.pop();
}

/** Tackle box and folding stool. */
export function tackle(K) {
  K.mat(0x4a8a6a, 'plain', FX.gloss); K.box(0, 0.16, 0, 0.55, 0.32, 0.32, { b: 0.03 });
  K.mat(0xe8e0c8, 'plain'); K.box(0, 0.33, 0, 0.57, 0.05, 0.34, { b: 0.01 });
  iron(K); K.box(0, 0.4, 0, 0.2, 0.03, 0.03);
  K.push(0.9, 0, 0.1, 0.4);
  wood(K); for (const s of [-0.18, 0.18]) { K.rod([s, 0, -0.2], [s, 0.45, 0.2], 0.02); K.rod([s, 0, 0.2], [s, 0.45, -0.2], 0.02); }
  K.mat(0xc85a3a, 'cloth'); K.box(0, 0.46, 0, 0.42, 0.03, 0.42, { b: 0 });
  K.pop();
}

/** Weathered utility pole with a crossarm; returns the insulator tips. */
export function pole(K, x, y, z, h = 7, lean = 0, ry = 0) {
  K.push(x, y, z, ry, 0, lean);
  wood(K, 0x6e5444); K.cyl(0, -1, 0, 0.17, 0.12, h + 1, 8);
  K.box(0, h - 0.6, 0, 2.2, 0.14, 0.14); for (const s of [-1, 1]) K.beam([0, h - 1.2, 0], [s * 0.6, h - 0.65, 0], 0.06, 0.06);
  const tips = [];
  for (const s of [-0.9, -0.4, 0.4, 0.9]) { K.mat(0x8ac0c8, 'plain', FX.gloss); K.cyl(s, h - 0.53, 0, 0.06, 0.04, 0.18, 6); tips.push(K.world(s, h - 0.35, 0)); }
  K.pop();
  return tips.map((p) => [p.x, p.y, p.z]);
}
export function wire(K, a, b, drop = 0.8) { K.mat(0x2e2e36, 'plain'); K.tube(sag(a, b, drop, 10), 0.02, 3); }

/** Rough flagstone disc with a broken rim. */
export function flagstones(K, r) {
  K.mat(0x8a7a68, 'stone'); K.lathe(0, 0, 0, [[r * 0.8, -0.3], [r * 0.8, 0.03], [0, 0.03]], 28);
  const rings = Math.round(r / 0.95), dw = r / rings;
  for (let j = 0; j < rings; j++) {
    const a = j * dw, b = a + dw, m = Math.max(4, Math.round((TAU * (a + b)) / 2 / 1.15)), off = K.R();
    for (let i = 0; i < m; i++) {
      if (j === rings - 1 && K.R() < 0.45) continue;
      const t0 = ((i + off) / m) * TAU, t1 = t0 + TAU / m, g = 0.04, y = 0.06 + K.R() * 0.02, bb = b - (j === rings - 1 ? K.R() * 0.3 : 0);
      const p = (t, q, h = y) => [Math.cos(t) * q, h, Math.sin(t) * q];
      const e0 = t0 + g / Math.max(b, 0.5), e1 = t1 - g / Math.max(b, 0.5), em = (e0 + e1) / 2;
      stone(K, j === 0 ? 0xd8c4a8 : undefined);
      K.face([p(e0, a + g), p(e1, a + g), p(e1, bb - g), p(em, bb - g), p(e0, bb - g)], [0, 1, 0]);
      K.face([p(e0, bb - g), p(e1, bb - g), p(e1, bb, -0.1), p(e0, bb, -0.1)], [Math.cos(em), 0.5, Math.sin(em)], 0.75);
    }
  }
}
