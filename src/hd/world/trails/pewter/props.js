import { FX, mix, curve, sag } from '../../../town/kit.js';
import { PAL, lantern, gableRoof, gableFill, coneRoof } from '../../../town/parts.js';
import * as P from '../../../town/props.js';
import { QUALITY } from '../../../shared.js';
import { ST, prism, slab, emblem, stoneLamp } from '../../regions/pewter/stone.js';
import { crystals } from '../../regions/pewter/cave.js';

// Hand-built props for the clearings around Pewter. Each stands at the origin facing +Z.

const HP = Math.PI / 2, TAU = 6.2832;
const WOOD = 0x9a6a44, BONE = 0xe6d8bc, BONE2 = 0xcdbb98, EARTH = 0x9a6444;
const seg = (n) => Math.max(5, Math.round(n * (QUALITY.low ? 0.7 : 1)));
const stone = (K, c) => K.mat(K.vary(c ?? K.pick(ST.cols), 0.06), 'stone');
const wood = (K, c = WOOD) => K.mat(K.vary(c, 0.08), 'wood');
const iron = (K) => K.mat(0x555a66, 'plain', FX.gloss);
const rope = (K, a, b, r = 0.02) => { K.mat(PAL.rope, 'rope'); K.rod(a, b, r, r, 4); };

// ---------------- quarry ----------------

/** One dressed block resting on y. */
export function cutBlock(K, x, y, z, w, h, d, ry = 0) {
  stone(K); K.rbox(x, y + h / 2, z, w, h, d, 0, ry, 0, { b: 0.06, ao: 0.25 });
}

export function blockStack(K, C) {
  cutBlock(K, -0.75, -0.05, 0, 1.4, 0.9, 1.0, 0.04); cutBlock(K, 0.75, -0.05, 0.05, 1.4, 0.9, 1.0, -0.05);
  cutBlock(K, -0.2, 0.85, 0, 1.5, 0.8, 0.95, 0.12); cutBlock(K, 1.0, 0.85, 0.1, 0.7, 0.6, 0.7, 0.4);
  cutBlock(K, -0.3, 1.65, -0.05, 0.9, 0.6, 0.7, -0.2);
  cutBlock(K, 0.4, -0.05, 1.15, 1.0, 0.6, 0.7, 0.3);
  C.rect(0, 0.2, 1.5, 0.8);
}

export function pickaxe(K, x, y, z, ry = 0, lean = 0.3) {
  K.push(x, y, z, ry, lean);
  wood(K, 0xc09060); K.rod([0, 0, 0], [0, 1.1, 0], 0.03, 0.03, 5);
  K.mat(0x8a909a, 'plain', FX.gloss); K.tube(curve([[-0.38, 0.95, 0], [0, 1.1, 0], [0.38, 0.95, 0]], 6), (t) => 0.05 * Math.sin(t * 3.14) + 0.012, 5);
  K.pop();
}
function shovel(K, x, y, z, ry = 0, lean = 0.25) {
  K.push(x, y, z, ry, lean);
  wood(K, 0xc09060); K.rod([0, 0.25, 0], [0, 1.3, 0], 0.025, 0.025, 5); K.rod([-0.08, 1.32, 0], [0.08, 1.32, 0], 0.025, 0.025, 5);
  K.mat(0x8a909a, 'plain', FX.gloss); K.extrude([[-0.13, 0.3], [0.13, 0.3], [0.12, 0.08], [0, -0.02], [-0.12, 0.08]], -0.01, 0.01, { b: 0.005 });
  K.pop();
}
function bucket(K, x, z, fill = 0x8a6a50) {
  K.mat(0x8a909a, 'plain', FX.gloss); K.lathe(x, 0, z, [[0.16, 0, 0.7], [0.22, 0.36], [0.2, 0.36], [0.19, 0.3]], 10);
  K.mat(fill, 'soil'); K.lathe(x, 0.3, z, [[0.2, 0], [0, 0.06]], 10);
}

/** Timber derrick with a block hanging from its jib, which reaches toward +Z. */
export function derrick(W, C, s = 1) {
  const { K } = C, H = 7.5, tip = [0, 6.6, 4.6];
  K.push(0, 0, 0, 0, 0, 0, s);
  for (const a of [-1, 1]) for (const b of [-1, 1]) cutBlock(K, a * 1.3, -0.1, b * 1.3, 0.7, 0.5, 0.7);
  wood(K, PAL.timber);
  K.beam([-1.8, 0.5, 0], [1.8, 0.5, 0], 0.3, 0.3); K.beam([0, 0.5, -1.8], [0, 0.5, 1.8], 0.3, 0.3);
  K.beam([0, 0.4, 0], [0, H, 0], 0.36, 0.36);
  for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) K.beam([a * 1.5, 0.6, b * 1.5], [a * 0.15, 3.2, b * 0.15], 0.18, 0.18);
  wood(K, PAL.timberLight);
  K.beam([0, 2.2, 0.1], tip, 0.26, 0.26, { ext: 0.3 });
  K.beam([0, 4.6, 0.1], [0, 4.4, 2.3], 0.14, 0.14);
  iron(K); for (const y of [2.2, 4.6, H - 0.4]) K.box(0, y, 0, 0.42, 0.16, 0.42, { b: 0.02 });
  K.push(0, tip[1] - 0.1, tip[2], HP); K.torus(0, 0, 0, 0.25, 0.06, 12, 5); K.pop();
  // stays and hoist
  rope(K, [0, H - 0.2, 0], tip, 0.03); rope(K, [0, H - 0.2, 0], [0, 0.3, -3.6], 0.03); rope(K, [0, H - 0.2, 0], [-2.6, 0.3, -2.4], 0.025); rope(K, [0, H - 0.2, 0], [2.6, 0.3, -2.4], 0.025);
  for (const [x, z] of [[0, -3.6], [-2.6, -2.4], [2.6, -2.4]]) { wood(K, PAL.timberDark); K.cyl(x, C.gy(x * s, z * s) / s - 0.3, z, 0.14, 0.12, 0.8, 6); }
  const hy = 3.3;
  rope(K, [0, tip[1] - 0.3, tip[2] + 0.2], [0, hy + 0.9, tip[2] + 0.2], 0.03);
  rope(K, [0, tip[1], tip[2]], [0.9, 1.2, 0.6], 0.025);
  for (const a of [-1, 1]) for (const b of [-1, 1]) rope(K, [0, hy + 0.9, tip[2] + 0.2], [a * 0.6, hy + 0.4, tip[2] + 0.2 + b * 0.4]);
  stone(K, ST.trim); K.rbox(0, hy, tip[2] + 0.2, 1.5, 0.85, 1.0, 0.03, 0.25, 0.02, { b: 0.07 });
  // winch
  wood(K, PAL.timberDark); for (const s of [-0.5, 0.5]) K.box(0.9 + s, 0.6, 0.6, 0.14, 1.3, 0.2);
  K.mat(PAL.rope, 'rope'); K.rod([0.45, 1.1, 0.6], [1.35, 1.1, 0.6], 0.2, 0.2, 10, { bottom: true });
  iron(K); K.rod([1.4, 1.1, 0.6], [1.6, 1.1, 0.6], 0.04); K.rod([1.6, 1.1, 0.6], [1.6, 0.75, 0.6], 0.03);
  lantern(K, 0.45, 3.6, 0.1, 1.2); wood(K); K.rod([0, 4.0, 0.1], [0.5, 4.0, 0.1], 0.04);
  W.glow(K, 0.45, 3.6, 0.3, 1.1, [0.25, 0.12, 0.04]);
  K.pop();
  C.circ(0, 0, 1.5 * s, 7);
}

/** Rails along local X with a loaded ore cart. */
export function railCart(K, C, len = 7) {
  for (let x = -len / 2; x <= len / 2; x += 0.7) { wood(K, 0x6e4c36); K.rbox(x, 0.03, 0, 0.24, 0.12, 1.5, 0, K.rnd(-0.06, 0.06), 0, { b: 0.02 }); }
  iron(K); for (const s of [-0.5, 0.5]) K.box(0, 0.14, s, len + 0.3, 0.1, 0.08, { b: 0.01 });
  wood(K, PAL.timber); K.box(-len / 2, 0.4, 0, 0.3, 0.7, 1.5);
  // cart
  K.push(0.6, 0.2, 0);
  iron(K); for (const a of [-0.55, 0.55]) for (const s of [-0.5, 0.5]) K.rod([a, 0.22, s - 0.05], [a, 0.22, s + 0.05], 0.24, 0.24, 10, { bottom: true });
  K.mat(0x8a5a3a, 'planks');
  K.box(0, 0.45, 0, 1.6, 0.12, 1.0);
  for (const s of [-1, 1]) { K.rbox(0, 0.85, s * 0.56, 1.8, 0.8, 0.08, s * 0.18, 0, 0); K.rbox(s * 0.88, 0.85, 0, 0.08, 0.8, 1.15, 0, 0, -s * 0.18); }
  iron(K); for (const s of [-1, 1]) K.box(0, 1.25, s * 0.64, 2.0, 0.08, 0.12); for (const s of [-1, 1]) K.box(s * 0.97, 1.25, 0, 0.12, 0.08, 1.3);
  for (let i = 0; i < 9; i++) { stone(K); const r = K.rnd(0.22, 0.34); K.ball(K.rnd(-0.6, 0.6), 1.2 + K.rnd(0, 0.2), K.rnd(-0.3, 0.3), r, r * 0.8, r, 6, 4, { wob: 0.2 }); }
  K.pop();
  C.rect(0.6, 0, 1.05, 0.7);
}

/** Flat offcuts and chips lying on the quarry floor. */
export function offcuts(K, n = 7) {
  for (let i = 0; i < n; i++) {
    const a = K.rnd(0, TAU), d = K.rnd(0.2, 1.6), w = K.rnd(0.25, 0.8);
    stone(K); K.rbox(Math.cos(a) * d, 0.01, Math.sin(a) * d, w, 0.1, w * K.rnd(0.6, 1), 0, K.rnd(0, 3), 0, { b: 0.03 });
  }
}

/** Scaffold against the quarry face. */
export function scaffold(K, C, w = 5, h = 4.4) {
  const n = 3, xs = Array.from({ length: n }, (_, i) => -w / 2 + (i * w) / (n - 1));
  wood(K);
  for (const x of xs) for (const z of [-0.6, 0.6]) K.rod([x, -0.5, z], [x, h + 1, z], 0.08, 0.07, 6);
  for (const y of [2.2, h]) {
    wood(K); for (const z of [-0.6, 0.6]) K.rod([-w / 2 - 0.3, y, z], [w / 2 + 0.3, y, z], 0.06, 0.06, 6, { bottom: true });
    for (let i = 0; i < 4; i++) { K.mat(K.vary(0xb88a5a, 0.1), 'planks'); K.box(K.rnd(-0.1, 0.1), y + 0.1, -0.48 + i * 0.32, w + 0.4, 0.07, 0.29, { b: 0.01, grain: 0 }); }
  }
  wood(K); K.rod([-w / 2, 0.2, 0.62], [0, 2.2, 0.62], 0.05); K.rod([0, 2.3, 0.62], [w / 2, h, 0.62], 0.05);
  K.rod([-w / 2, h + 0.9, 0.6], [w / 2, h + 0.9, 0.6], 0.04);
  // ladder
  for (const s of [-0.25, 0.25]) K.rod([1.2 + s, 0, 1.5], [1.2 + s, 2.6, 0.65], 0.04);
  for (let i = 1; i < 8; i++) { const t = i / 8; K.rod([0.95, t * 2.6, 1.5 - t * 0.85], [1.45, t * 2.6, 1.5 - t * 0.85], 0.03); }
  K.push(-1.2, h + 0.14, 0, 0.3); P.crate(K, 0.6); K.pop();
  K.push(-1.3, 2.34, 0); bucket(K, 0, 0); K.pop();
  C.rect(0, 0, w / 2, 0.7);
}

/** Mason's bench with a half-carved guardian. */
export function carving(K, C) {
  cutBlock(K, 0, -0.05, 0, 1.6, 0.7, 1.4);
  stone(K, ST.carve); K.box(0, 1.1, -0.1, 1.2, 0.9, 1.0, { b: 0.08 });
  K.ball(0, 1.75, 0, 0.62, 0.55, 0.55, seg(12), 8, { wob: 0.05, ao: 0.3 });
  for (const s of [-1, 1]) { K.rbox(s * 0.22, 1.95, 0.45, 0.34, 0.1, 0.16, -0.2, s * 0.4, s * 0.3); }
  K.mat(0x55525c, 'stone'); for (const s of [-1, 1]) K.ball(s * 0.22, 1.82, 0.5, 0.09, 0.06, 0.05, 6, 4);
  K.ball(0.7, 1.5, 0.1, 0.2, 0.2, 0.2, 8, 6);
  // mallet and chisel
  wood(K, PAL.timberLight); K.rod([0.5, 0.7, 0.55], [0.75, 0.7, 0.3], 0.025); K.rod([0.68, 0.72, 0.22], [0.82, 0.72, 0.38], 0.07, 0.07, 8, { bottom: true });
  iron(K); K.rod([-0.6, 0.68, 0.55], [-0.35, 0.68, 0.6], 0.02);
  K.mat(ST.base, 'stone'); for (let i = 0; i < 14; i++) { const a = K.rnd(0, TAU), d = K.rnd(1, 1.6); K.ball(Math.cos(a) * d, 0.03, Math.sin(a) * d, 0.09, 0.05, 0.08, 5, 3); }
  pickaxe(K, -0.95, 0, 0.3, 0.4, -0.25);
  C.circ(0, 0, 0.95);
}

/** Timber gateway over the path. */
export function timberGate(W, C, text, hw = 2.6) {
  const { K } = C, h = 4.2;
  for (const s of [-1, 1]) {
    const y = C.gy(s * hw, 0);
    wood(K, PAL.timber); K.beam([s * hw, y - 0.5, 0], [s * (hw - 0.15), h + 0.5, 0], 0.34, 0.34);
    K.beam([s * (hw - 0.1), h - 1.1, 0], [s * (hw - 1.1), h, 0], 0.16, 0.16);
    cutBlock(K, s * hw, y - 0.3, 0, 0.8, 0.8, 0.8, 0.2 * s);
    lantern(K, s * (hw - 0.55), h - 1.0 - 0.4, 0.25, 1.2);
    W.glow(K, s * (hw - 0.55), h - 1.4, 0.4, 1.0, [0.25, 0.12, 0.04]);
    C.circ(s * hw, 0, 0.4);
  }
  wood(K, PAL.timber); K.beam([-hw - 0.8, h, 0], [hw + 0.8, h, 0], 0.32, 0.36); K.beam([-hw - 0.3, h + 0.45, 0], [hw + 0.3, h + 0.45, 0], 0.22, 0.2);
  K.mat(0x7a4e30, 'planks'); K.box(0, h - 0.62, 0, 2.8, 0.62, 0.1, { grain: 0 });
  iron(K); for (const s of [-1, 1]) K.rod([s, h - 0.35, 0], [s, h - 0.1, 0], 0.02);
  const o = { bg: '#7a4e30', fg: '#f6e2b8', edge: null, size: 0.7 };
  C.label(text, 0, h - 0.62, 0.056, 2.6, 0.52, o, 96);
  K.push(0, 0, 0, Math.PI); C.label(text, 0, h - 0.62, 0.056, 2.6, 0.52, o, 96); K.pop();
}

// ---------------- overlooks ----------------

/** Disc of flagstones. */
export function paving(K, r, y = 0.04, o = {}) {
  K.mat(o.base ?? 0x77726e, 'stone'); K.lathe(0, 0, 0, [[r + 0.15, -0.6], [r + 0.1, y - 0.015], [0, y - 0.015]], 36);
  const n = Math.max(2, Math.round(r / 0.85)), dw = r / n;
  for (let j = 0; j < n; j++) {
    const a = j * dw + 0.03, b = a + dw - 0.06, m = Math.max(5, Math.round((TAU * (a + b)) / 2 / 1.0)), off = K.R();
    for (let i = 0; i < m; i++) {
      const t0 = ((i + off) / m) * TAU + 0.03 / b, t1 = ((i + 1 + off) / m) * TAU - 0.03 / b, p = (t, q) => [Math.cos(t) * q, y, Math.sin(t) * q];
      stone(K, j === n - 1 ? o.rim ?? ST.trim : o.cols && K.pick(o.cols));
      K.face([p(t0, a), p(t1, a), p(t1, b), p((t0 + t1) / 2, b), p(t0, b)], [0, 1, 0]);
    }
  }
}

/** Brass telescope on a tripod, aimed along +Z. */
export function telescope(K) {
  wood(K, PAL.timberDark); for (let i = 0; i < 3; i++) { const a = i * 2.094 + 0.5; K.rod([Math.cos(a) * 0.45, 0, Math.sin(a) * 0.45], [0, 1.25, 0], 0.035, 0.03, 5); }
  K.push(0, 1.35, 0, 0, -0.08);
  K.mat(PAL.brass, 'plain', FX.gloss); K.rod([0, 0, -0.5], [0, 0, 0.55], 0.07, 0.11, 10, { bottom: true });
  K.mat(ST.bronze, 'plain', FX.gloss); for (const z of [-0.2, 0.25, 0.52]) K.rod([0, 0, z], [0, 0, z + 0.06], 0.1 + z * 0.04, 0.1 + z * 0.04, 10, { bottom: true });
  K.rod([0, 0, -0.68], [0, 0, -0.5], 0.04, 0.05, 8, { bottom: true });
  K.mat(0x6ab0d8, 'plain', FX.glass); K.ball(0, 0, 0.59, 0.09, 0.09, 0.02, 8, 4);
  K.pop();
}

/** Stone balustrade along an arc in world space. */
export function balustrade(W, C, cx, cz, r, a0, a1, o = {}) {
  const { K } = C, n = Math.max(1, Math.round(((a1 - a0) * r) / 2.4)), y0 = o.y;
  const at = (i) => { const a = a0 + ((a1 - a0) * i) / n; return [cx + Math.cos(a) * r, cz + Math.sin(a) * r]; };
  for (let i = 0; i <= n; i++) {
    const [x, z] = at(i), y = y0 ?? C.gy(x, z);
    K.mat(ST.base, 'masonry'); K.box(x, y + 0.1, z, 0.55, 1.8, 0.55, { b: 0.04, ao: 0.3 });
    slab(K, x, y + 1.06, z, 0.7, 0.14, 0.7);
    if (o.lamp && (i === 0 || i === n)) stoneLamp(K, x, y + 1.13, z, 0.7);
    else { K.mat(ST.carve, 'stone'); K.ball(x, y + 1.3, z, 0.18, 0.18, 0.18, 8, 6); }
    if (i === n) break;
    const [x1, z1] = at(i + 1), mx = (x + x1) / 2, mz = (z + z1) / 2, len = Math.hypot(x1 - x, z1 - z), a = Math.atan2(-(z1 - z), x1 - x);
    K.push(mx, y0 ?? (y + C.gy(x1, z1)) / 2, mz, a);
    K.mat(ST.base, 'masonry'); K.box(0, -0.5, 0, len, 1.5, 0.5, { b: 0.03, ao: 0.3 });
    slab(K, 0, 0.9, 0, len, 0.14, 0.4);
    K.mat(ST.carve, 'stone'); for (let b = 0; b < 5; b++) K.lathe(-len / 2 + ((b + 0.5) * len) / 5, 0.25, 0, [[0.1, 0, 0.8], [0.07, 0.1], [0.12, 0.25], [0.06, 0.48], [0.09, 0.6]], 6);
    K.pop();
    C.rect(mx, mz, len / 2, 0.28, a); W.ctx.take(mx, mz, 1.3);
  }
}

/** Open stone gazebo. */
export function gazebo(W, C, r = 2.3) {
  const { K } = C, h = 3.0;
  K.mat(ST.base, 'masonry'); prism(K, 0, -1, 0, [[r + 0.5, 0, 0.7], [r + 0.5, 1.12], [r + 0.4, 1.18], [0, 1.18]], 6, 0);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU, x = Math.cos(a) * r, z = Math.sin(a) * r;
    K.mat(ST.carve, 'stone'); K.lathe(x, 0.15, z, [[0.26, 0, 0.8], [0.26, 0.2], [0.17, 0.3], [0.15, h - 0.45], [0.26, h - 0.3], [0.26, h - 0.15]], 8, { crease: 0.5 });
    C.circ(x, z, 0.25);
    const b = ((i + 1) / 6) * TAU, x1 = Math.cos(b) * r, z1 = Math.sin(b) * r;
    K.mat(ST.trim, 'stone'); K.beam([x, h, z], [x1, h, z1], 0.3, 0.34, { ext: 0.2 });
  }
  coneRoof(K, 0, h + 0.2, 0, r + 0.9, 2.0, { seg: 6, a0: 0, flat: true, col: ST.slate, alt: 0x6e7888, ridge: ST.bronze, finial: ST.gold });
  K.mat(PAL.iron); K.rod([0, h + 0.3, 0], [0, h - 0.3, 0], 0.015, 0.015, 3);
  lantern(K, 0, h - 0.6, 0, 1.4); W.glow(K, 0, h - 0.6, 0, 1.4, [0.25, 0.12, 0.04]);
}

/** Great stacked cairn crowned by a wind bell and a pennant mast. Returns the mast top. */
export function greatCairn(W, C) {
  const { K } = C;
  K.mat(ST.base, 'stone'); prism(K, 0, -0.6, 0, [[2.0, 0, 0.7], [2.0, 0.9], [1.9, 1.0], [0, 1.0]], 10, 0.2, 0.05);
  let y = 0.4;
  const tiers = [[1.55, 0.42], [1.3, 0.38], [1.08, 0.34], [0.88, 0.3], [0.7, 0.27], [0.52, 0.23]];
  tiers.forEach(([r, h], i) => {
    K.mat(K.vary(i % 2 ? 0xb8a088 : ST.cols[i % 5], 0.06), 'stone');
    K.push(K.rnd(-0.08, 0.08), y + h * 0.8, K.rnd(-0.08, 0.08), i * 1.3, K.rnd(-0.05, 0.05), K.rnd(-0.05, 0.05));
    K.ball(0, 0, 0, r, h * 1.15, r * 0.88, seg(12), 6, { wob: 0.1, ao: 0.45 });
    K.pop(); y += h * 1.6;
  });
  // rope and paper streamers around the middle
  K.mat(PAL.rope, 'rope'); K.push(0, 1.75, 0, 0, HP); K.torus(0, 0, 0, 1.22, 0.07, 20, 5); K.pop();
  K.mat(0xfbf3e2, 'cloth'); for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; K.rbox(Math.cos(a) * 1.3, 1.52, Math.sin(a) * 1.3, 0.14, 0.36, 0.02, 0, -a + HP, 0.15, { b: 0 }); }
  K.mat(ST.bronze, 'plain', FX.gloss); K.box(0, 0.15, 1.93, 0.8, 0.4, 0.08); emblem(K, 0, 0.15, 1.97, 0.15);
  wood(K, PAL.timberDark); K.rod([0, y - 0.3, 0], [0, y + 3.4, 0], 0.08, 0.05, 6);
  K.rod([0, y + 1.6, 0], [0.7, y + 1.6, 0], 0.04);
  K.mat(ST.gold, 'plain', FX.gloss); K.lathe(0.62, y + 1.05, 0, [[0.2, 0], [0.16, 0.08], [0.12, 0.3], [0.05, 0.4], [0, 0.42]], 10);
  K.ball(0, y + 3.45, 0, 0.11, 0.11, 0.11, 8, 6);
  C.W.push(0, y + 2.9, 0, 0.4); P.flag(C.W, 1.8, 0.8, ST.red, { pennant: true, amp: 0.5 }); C.W.pop();
  C.circ(0, 0, 1.9, 4);
  return K.world(0, y + 2.2, 0);
}

/** Wooden post with a lantern, returns its top in world space. */
export function post(C, x, z, h = 2.8) {
  const { K } = C, y = C.gy(x, z);
  wood(K, PAL.timber); K.cyl(x, y - 0.4, z, 0.11, 0.09, h + 0.4, 7);
  K.mat(ST.gold, 'plain', FX.gloss); K.ball(x, y + h + 0.05, z, 0.11, 0.11, 0.11, 6, 4);
  C.circ(x, z, 0.15);
  return [x, y + h - 0.1, z];
}

// ---------------- camp ----------------

/** Surveyor's tripod with a brass theodolite. */
export function theodolite(K) {
  wood(K, 0xc09060); for (let i = 0; i < 3; i++) { const a = i * 2.094; K.rod([Math.cos(a) * 0.5, 0, Math.sin(a) * 0.5], [0, 1.35, 0], 0.03, 0.03, 5); }
  K.mat(PAL.brass, 'plain', FX.gloss); K.cyl(0, 1.35, 0, 0.14, 0.14, 0.06, 10); K.box(0, 1.5, 0, 0.08, 0.22, 0.16);
  K.rod([0, 1.62, -0.2], [0, 1.66, 0.25], 0.05, 0.06, 8, { bottom: true });
}

/** Easel holding a sketch of a skeleton. */
export function easel(K) {
  wood(K); for (const s of [-1, 1]) K.rod([s * 0.5, 0, 0.2], [s * 0.1, 2.1, -0.1], 0.03); K.rod([0, 0, -0.6], [0, 2.0, -0.1], 0.03);
  K.push(0, 1.35, 0.08, 0, -0.14);
  K.mat(0xf2e6c8, 'plain'); K.box(0, 0, 0, 1.1, 0.8, 0.03, { b: 0 });
  K.mat(0x5a4636, 'plain'); K.box(0, 0.08, 0.02, 0.7, 0.03, 0.01, { b: 0 });
  for (let i = 0; i < 6; i++) K.rbox(-0.25 + i * 0.09, -0.04, 0.02, 0.025, 0.22 - Math.abs(i - 2.5) * 0.03, 0.01, 0, 0, 0.15, { b: 0 });
  K.ball(0.38, 0.1, 0.02, 0.08, 0.06, 0.01, 6, 4);
  K.mat(0x4a78d8, 'plain'); for (let i = 0; i < 4; i++) K.ball(-0.4 + i * 0.12, -0.28, 0.02, 0.035, 0.035, 0.01, 5, 3);
  K.pop();
}

// ---------------- dig ----------------

const bone = (K, c = BONE) => K.mat(K.vary(c, 0.05), 'stone');

/** Half-buried skeleton of a great sea reptile, lying along X with its skull toward +X. */
export function skeleton(K, C, s = 1) {
  K.push(0, 0, 0, 0, 0, 0, s);
  // mound of red earth
  K.mat(EARTH, 'soil');
  K.grid(24, 6, (u, v) => { const a = u * TAU, d = 1 - v, w = 1 + 0.08 * Math.sin(a * 5) + 0.05 * Math.sin(a * 9); return [Math.cos(a) * 5.2 * d * w, -0.1 + 0.75 * Math.pow(1 - d * d, 1.2), Math.sin(a) * 2.5 * d * w, 0.75 + v * 0.3]; }, { n: (p, n) => (n[1] < 0 ? [-n[0], -n[1], -n[2]] : n), su: 8, sv: 2 });
  const spine = curve([[-5.2, 0.1, 0.9], [-3.8, 0.6, 0.3], [-2.2, 1.5, -0.1], [-0.6, 2.15, -0.2], [1.0, 2.2, -0.1], [2.2, 1.9, 0.1], [3.0, 2.1, 0.4], [3.5, 2.6, 0.7]], 26);
  spine.forEach((p, i) => {
    const t = i / 26, r = 0.08 + 0.2 * Math.sin(Math.min(1, t * 1.25) * Math.PI * 0.85);
    bone(K, i % 2 ? BONE : BONE2); K.ball(p[0], p[1], p[2], r * 0.85, r, r, 7, 5, { ao: 0.3 });
    if (t > 0.1 && t < 0.85) K.rod([p[0], p[1], p[2]], [p[0] - 0.15, p[1] + r * 2.6, p[2]], r * 0.4, 0.03, 5);
  });
  // ribs
  for (let i = 0; i < 8; i++) {
    const p = spine[9 + Math.floor(i * 1.4)], s = 0.75 + 0.55 * Math.sin(((i + 1) / 9) * Math.PI);
    for (const sd of [-1, 1]) {
      if (i === 5 && sd > 0) { bone(K); K.tube(curve([[p[0], p[1], p[2]], [p[0] - 0.05, p[1] + 0.1, p[2] + 0.6 * s], [p[0] - 0.15, p[1] - 0.4, p[2] + 1.0 * s]], 5), 0.08, 5, { cap: true }); continue; }
      bone(K, i % 2 ? BONE : mix(BONE, BONE2, 0.5));
      K.tube(curve([[p[0], p[1], p[2]], [p[0] - 0.05, p[1] + 0.15, p[2] + sd * 0.7 * s], [p[0] - 0.2, p[1] - 0.6 * s, p[2] + sd * 1.25 * s], [p[0] - 0.35, p[1] - 1.5 * s, p[2] + sd * 1.1 * s], [p[0] - 0.4, -0.1, p[2] + sd * 0.7 * s]], seg(10)), (t) => 0.1 - t * 0.04, 6, { cap: true });
    }
  }
  // skull
  const hd = spine[26];
  K.push(hd[0] + 0.1, hd[1] + 0.1, hd[2], -0.6, 0, -0.28);
  bone(K); K.ball(0.3, 0.1, 0, 0.7, 0.55, 0.6, seg(12), 8, { ao: 0.3, wob: 0.04 });
  K.tube(curve([[0.5, 0.05, 0], [1.2, -0.05, 0], [1.9, -0.15, 0]], 6), (t) => 0.42 - t * 0.24, 8, { cap: true });
  K.ball(1.9, -0.15, 0, 0.2, 0.17, 0.2, 8, 5);
  for (const sd of [-1, 1]) {
    bone(K, BONE2); K.tube(curve([[0.1, 0.45, sd * 0.3], [-0.5, 0.8, sd * 0.5], [-1.1, 0.85, sd * 0.55]], 6), (t) => 0.16 - t * 0.14, 6, { cap: true });
    K.mat(0x3a2e2a, 'stone'); K.ball(0.55, 0.22, sd * 0.47, 0.2, 0.2, 0.1, 8, 6); K.ball(1.7, -0.05, sd * 0.17, 0.07, 0.05, 0.05, 5, 3);
    bone(K, 0xf4ecd8); for (let i = 0; i < 5; i++) { const x = 0.9 + i * 0.22, w = 0.27 - i * 0.03; K.rod([x, -0.25, sd * w], [x + 0.03, -0.5 + i * 0.02, sd * w], 0.05, 0.005, 4); }
  }
  K.push(0.1, -0.3, 0, 0, 0, -0.35); bone(K, BONE2);
  for (const sd of [-1, 1]) K.tube(curve([[0, 0, sd * 0.4], [0.9, -0.12, sd * 0.28], [1.7, -0.1, sd * 0.08]], 6), (t) => 0.13 - t * 0.05, 6, { cap: true });
  K.pop(); K.pop();
  // flippers
  for (const [x, sd, s] of [[1.6, 1, 1.1], [1.6, -1, 1.0], [-2.0, 1, 0.9], [-2.0, -1, 0.85]]) {
    bone(K, BONE2); K.ball(x, 1.1, sd * 0.9, 0.35, 0.3, 0.25, 7, 5);
    for (let f = 0; f < 4; f++) { bone(K); K.tube(curve([[x, 1.0, sd * 1.0], [x - 0.3 - f * 0.15, 0.6, sd * 1.7 * s], [x - 0.6 - f * 0.35, 0.25, sd * (2.5 - f * 0.15) * s]], 6), (t) => 0.08 - t * 0.04, 5, { cap: true }); }
  }
  // scattered bones
  for (let i = 0; i < 6; i++) { const x = K.rnd(-4, 4), z = K.rnd(2.4, 3.0), a = K.rnd(0, 3); bone(K, BONE2); K.rod([x, 0.06, z], [x + Math.cos(a) * 0.6, 0.08, z + Math.sin(a) * 0.6], 0.05, 0.05, 5); K.ball(x, 0.07, z, 0.09, 0.08, 0.09, 5, 3); }
  // props holding the spine up
  wood(K); for (const i of [12, 18]) { const p = spine[i]; K.rod([p[0], 0, p[2] - 0.5], [p[0], p[1] - 0.2, p[2]], 0.06); K.rod([p[0], 0, p[2] + 0.5], [p[0], p[1] - 0.2, p[2]], 0.06); }
  K.pop();
  C.rect(-0.4 * s, 0, 4.4 * s, 1.7 * s);
}

/** Spiral ammonite set in a slab, facing +Z. */
export function ammonite(K, x, y, z, r) {
  const pts = [], n = 40;
  for (let i = 0; i <= n; i++) { const t = i / n, a = t * 2.7 * TAU, q = r * Math.exp(-0.13 * (1 - t) * 2.7 * TAU) * 0.72; pts.push([x + Math.cos(a) * q, y + Math.sin(a) * q, z]); }
  K.mat(0xd8c09a, 'stone'); K.tube(pts, (t) => r * 0.3 * Math.exp(-0.13 * (1 - t) * 2.7 * TAU) + 0.01, 7, { cap: true, k: (t) => 0.85 + 0.2 * Math.sin(t * 160) });
}
export function fossilSlab(K, C) {
  K.push(0, 0, 0, 0, -0.3);
  K.mat(0xa88a70, 'stone'); K.box(0, 0.9, 0, 2.2, 2.2, 0.4, { b: 0.12, ao: 0.3 });
  ammonite(K, 0, 1.0, 0.2, 0.95);
  K.pop();
  C.circ(0, 0, 1.0);
}

/** One of the five watch stones. */
export function watchStone(W, K, i) {
  const h = 3.0 + (i % 2) * 0.35;
  K.push(0, 0, 0, 0, 0, (i % 2 ? 1 : -1) * 0.04);
  K.mat(0x8e8478, 'stone'); prism(K, 0, -0.5, 0, [[0.62, 0, 0.7], [0.55, 0.8], [0.5, h], [0.28, h + 0.4], [0, h + 0.5]], 6, 0, 0.04);
  K.mat(0xffb050, 'plain', FX.glow);
  const pts = []; for (let k = 0; k <= 24; k++) { const t = k / 24, a = t * 2.2 * TAU; pts.push([Math.cos(a) * 0.3 * t, h - 1.1 + Math.sin(a) * 0.3 * t, 0.46]); }
  K.tube(pts, 0.04, 4);
  W.glow(K, 0, h - 1.1, 0.7, 0.8, [0.22, 0.1, 0.03]);
  K.mat(0xc8452e, 'cloth'); prism(K, 0, 0.7, 0, [[0.57, 0], [0.56, 0.16]], 6, 0);
  K.pop();
}

/** Supply chest with a numbered dial. */
export function chest(K) {
  K.mat(0x7a4a2c, 'planks'); K.box(0, 0.35, 0, 1.3, 0.7, 0.8, { b: 0.03, ao: 0.3, grain: 0 });
  K.push(0, 0.7, 0, 0, 0, HP); K.mat(0x8a5636, 'wood'); K.lathe(0, -0.65, 0, [[0.4, 0], [0.4, 1.3]], 10, { a0: -HP, arc: Math.PI }); K.pop();
  K.mat(0x7a4a2c, 'wood'); for (const s of [-1, 1]) K.face(Array.from({ length: 7 }, (_, i) => { const a = (i / 6) * Math.PI; return [s * 0.65, 0.7 + Math.sin(a) * 0.4, Math.cos(a) * 0.4]; }), [s, 0, 0]);
  K.mat(ST.gold, 'plain', FX.gloss);
  for (const s of [-0.45, 0.45]) { K.box(s, 0.36, 0, 0.1, 0.72, 0.84, { b: 0.01 }); K.push(s, 0.7, 0, 0, 0, HP); K.lathe(0, -0.05, 0, [[0.42, 0], [0.42, 0.1]], 10, { a0: -HP, arc: Math.PI }); K.pop(); }
  K.box(0, 0.7, 0, 1.34, 0.07, 0.84, { b: 0.01 });
  K.rod([0, 0.55, 0.4], [0, 0.55, 0.47], 0.17, 0.17, 12, { bottom: true });
  K.mat(0x3a2e2a); K.rod([0, 0.55, 0.47], [0, 0.55, 0.49], 0.08, 0.08, 8);
}

/** Canvas awning over a sorting table. */
export function awning(W, C) {
  const { K } = C, Wc = C.W, hw = 1.7, hd = 1.2;
  wood(K); for (const a of [-1, 1]) for (const b of [-1, 1]) { K.rod([a * hw, -0.2, b * hd], [a * hw, b > 0 ? 2.3 : 2.8, b * hd], 0.06, 0.05, 6); C.circ(a * hw, b * hd, 0.12); }
  Wc.mat(0xd8c49a, 'cloth', FX.cloth); Wc.phase = 0.3; Wc.swayFn = (x, y, z) => 0.03 * Math.max(0, 1 - Math.abs(x) / hw);
  Wc.cells(8, 4, (u, v) => [(u - 0.5) * hw * 2.15, 2.8 - v * 0.5 - Math.sin(u * Math.PI) * 0.12, (v - 0.5) * hd * 2.2], (i) => (i % 2 ? 0xe8d8b0 : 0xb86a3a), { n: () => [0, 1, 0.2] });
  Wc.swayFn = null;
  K.mat(0xa87a4a, 'planks'); K.box(0, 0.85, -0.2, 2.4, 0.08, 1.0, { grain: 0 });
  wood(K); for (const a of [-1, 1]) for (const b of [-1, 1]) K.box(a * 1.05, 0.42, -0.2 + b * 0.4, 0.09, 0.85, 0.09);
  // sieve and finds
  K.push(-0.6, 0.9, -0.2, 0.2); wood(K, 0xc09060); for (const s of [-1, 1]) { K.box(0, 0.05, s * 0.3, 0.7, 0.1, 0.05); K.box(s * 0.33, 0.05, 0, 0.05, 0.1, 0.6); }
  K.mat(0x8a6a50, 'soil'); K.box(0, 0.04, 0, 0.6, 0.03, 0.55, { b: 0 }); K.pop();
  K.push(0.3, 0.95, -0.2, 0, -HP); ammonite(K, 0, 0, 0, 0.25); K.pop();
  bone(K); K.rod([0.6, 0.95, 0], [1.0, 0.95, -0.3], 0.04); K.ball(0.6, 0.95, 0, 0.07); K.ball(1.0, 0.95, -0.3, 0.07);
  lantern(K, 0.9, 1.15, -0.5, 1.0); W.glow(K, 0.9, 1.2, -0.4, 1.0, [0.25, 0.12, 0.04]);
  K.push(-1.1, 0, 0.7, 0.3); P.crate(K, 0.6); K.pop();
  bucket(K, 1.1, 0.7); shovel(K, 1.5, 0, 0.9, 0.5, -0.2);
  C.rect(0, -0.2, 1.2, 0.5);
}

/** Stakes and string marking out an excavation grid, in world space. */
export function digGrid(C, x0, z0, nx, nz, s = 1.2) {
  const { K } = C, at = (i, j) => [x0 + i * s, C.gy(x0 + i * s, z0 + j * s), z0 + j * s];
  for (let i = 0; i <= nx; i++) for (let j = 0; j <= nz; j++) {
    const p = at(i, j); wood(K, 0xc09060); K.rod([p[0], p[1] - 0.1, p[2]], [p[0], p[1] + 0.3, p[2]], 0.03, 0.03, 4);
    K.mat(0xf0e6d0, 'rope');
    if (i < nx) { const q = at(i + 1, j); K.rod([p[0], p[1] + 0.22, p[2]], [q[0], q[1] + 0.22, q[2]], 0.012, 0.012, 3); }
    if (j < nz) { const q = at(i, j + 1); K.rod([p[0], p[1] + 0.22, p[2]], [q[0], q[1] + 0.22, q[2]], 0.012, 0.012, 3); }
  }
  bone(K, BONE2); const c = at(1, 0); K.ball(c[0] + 0.6, c[1] + 0.05, c[2] + 0.6, 0.3, 0.15, 0.22, 7, 4);
  K.push(c[0] - 0.6, c[1] + 0.05, c[2] + 0.6, 0, -HP); ammonite(K, 0, 0, 0, 0.35); K.pop();
  shovel(K, x0 + nx * s + 0.3, C.gy(x0 + nx * s, z0), z0 + 0.3, 1, 0.15);
}

// ---------------- grotto ----------------

/** A crescent moon carved in stone, cradling a crystal. */
export function moonShrine(W, K, C, s = 1) {
  K.push(0, 0, 0, 0, 0, 0, s);
  K.mat(0x7c8090, 'stone'); prism(K, 0, -0.5, 0, [[1.7, 0, 0.7], [1.7, 0.75], [1.6, 0.85], [1.3, 0.85], [1.3, 1.15], [1.2, 1.25], [0, 1.25]], 8, 0.39);
  const out = [], inn = [], R = 1.5;
  for (let i = 0; i <= 16; i++) { const a = -2.2 + (i / 16) * 4.4 - HP; out.push([Math.cos(a) * R, 2.3 + Math.sin(a) * R]); }
  for (let i = 16; i >= 0; i--) { const a = -2.2 + (i / 16) * 4.4 - HP, t = Math.sin((i / 16) * Math.PI); inn.push([Math.cos(a) * (R - 0.75 * t), 2.3 + Math.sin(a) * (R - 0.75 * t)]); }
  K.mat(0xc8ccd8, 'stone'); K.extrude([...out, ...inn.slice(1, -1)], -0.25, 0.25, { b: 0.08 });
  K.mat(0x7c8090, 'stone'); K.box(0, 0.85, 0, 0.9, 0.3, 0.7, { b: 0.05 });
  // floating shard
  K.mat(0x4c6cd0, 'plain', FX.glow); prism(K, 0, 2.5, 0, [[0, -0.75, 0.5], [0.38, 0, 0.9], [0, 0.85, 1.2]], 6, 0.3, 0.3);
  W.glow(K, 0, 2.5, 0.3, 2.6, [0.05, 0.1, 0.3], 14);
  for (const [x, z, s] of [[-1.5, 0.6, 0.9], [1.5, 0.5, 0.7], [0.9, -1.2, 1.1]]) crystals(K, x, 0.1, z, s, 5);
  K.pop();
  C.circ(0, 0, 1.6 * s, 3);
}

// ---------------- lake ----------------

/** Plank jetty running from the origin toward +Z. */
export function jetty(W, C, len = 9, hw = 1.1) {
  const { K } = C, y = 0.12;
  for (let z = 0; z < len; z += 0.36) { K.mat(K.vary(PAL.deck, 0.1), 'planks'); K.rbox(K.rnd(-0.04, 0.04), y, z, hw * 2 + K.rnd(-0.1, 0.1), 0.08, 0.32, 0, K.rnd(-0.02, 0.02), 0, { b: 0.015, grain: 0 }); }
  wood(K, PAL.timberDark); for (const s of [-0.8, 0.8]) K.box(s, y - 0.12, len / 2, 0.14, 0.16, len);
  for (let z = 1; z <= len; z += 2.6) for (const s of [-1, 1]) {
    wood(K, PAL.timber); K.cyl(s * (hw + 0.05), -3, z, 0.13, 0.12, 3.6 + (z > len - 3 ? 0.3 : 0), 7);
    K.mat(PAL.rope, 'rope'); K.cyl(s * (hw + 0.05), 0.35, z, 0.145, 0.145, 0.12, 7);
  }
  wood(K, PAL.timber); K.cyl(hw + 0.05, 0, len - 0.3, 0.1, 0.08, 2.6, 7); K.rod([hw + 0.05, 2.5, len - 0.3], [hw - 0.6, 2.5, len - 0.3], 0.05);
  lantern(K, hw - 0.5, 2.15, len - 0.3, 1.3); W.glow(K, hw - 0.5, 2.15, len - 0.3, 1.2, [0.25, 0.12, 0.04]);
  // rod resting over the water, stool and bucket
  K.push(-0.3, y + 0.04, len - 1.0);
  wood(K); K.cyl(0, 0.35, 0, 0.25, 0.25, 0.06, 10); for (let i = 0; i < 3; i++) K.rod([Math.cos(i * 2.1) * 0.2, 0, Math.sin(i * 2.1) * 0.2], [Math.cos(i * 2.1) * 0.12, 0.36, Math.sin(i * 2.1) * 0.12], 0.025);
  bucket(K, 0.6, 0.2, 0x3a9ad0);
  K.mat(0x6a4a30, 'wood'); K.tube(curve([[0.2, 0.05, 0.2], [0.3, 0.6, 1.0], [0.4, 1.5, 2.6], [0.45, 1.8, 3.6]], 8), (t) => 0.03 - t * 0.02, 4);
  K.mat(0xf0f0f0); K.rod([0.45, 1.8, 3.6], [0.45, -1.1, 3.8], 0.006, 0.006, 3);
  K.mat(0xe8402e, 'plain', FX.gloss); K.ball(0.45, -1.0, 3.8, 0.08, 0.08, 0.08, 6, 4);
  K.pop();
}

/** Rowboat floating at y=0, bow toward +Z. */
export function rowboat(K, col = 0x4a7ab0) {
  const L = 1.8, hull = (u, v, k = 1) => { const z = (u - 0.5) * 2 * L, w = 0.75 * Math.pow(Math.sin(Math.PI * (0.08 + u * 0.92)), 0.6) * k, a = (v - 0.5) * Math.PI; return [Math.sin(a) * w, 0.45 - Math.cos(a) * 0.6 + Math.pow(Math.abs(u - 0.5) * 2, 3) * 0.2, z]; };
  K.mat(col, 'planks'); K.grid(12, 8, (u, v) => hull(u, v), { two: true, su: 3, sv: 2 });
  K.mat(0xf4ecd8, 'wood'); for (const v of [0, 1]) K.tube(Array.from({ length: 13 }, (_, i) => hull(i / 12, v)), 0.05, 5);
  K.mat(PAL.deck, 'planks'); K.box(0, 0.12, 0, 0.9, 0.05, 2.4); for (const z of [-0.7, 0.4]) K.box(0, 0.35, z, 1.3, 0.05, 0.3);
  wood(K, 0xc8a070); for (const s of [-1, 1]) { K.rod([s * 0.2, 0.42, -0.9], [s * 0.5, 0.45, 1.0], 0.025); K.rbox(s * 0.53, 0.45, 1.2, 0.16, 0.03, 0.5, 0, s * 0.15, 0); }
}

/** Rack of drying fish. */
export function fishRack(K, C, fish) {
  wood(K); for (const s of [-1.2, 1.2]) { K.rod([s, -0.2, 0.4], [s, 2.0, 0], 0.05); K.rod([s, -0.2, -0.4], [s, 2.0, 0], 0.05); }
  K.rod([-1.4, 1.9, 0], [1.4, 1.9, 0], 0.05, 0.05, 6, { bottom: true });
  for (let i = 0; i < 4; i++) { const x = -0.8 + i * 0.53; rope(K, [x, 1.9, 0], [x, 1.65, 0], 0.01); K.push(x, 1.3, 0, 0.3 * i, 0, -HP + 0.1); fish(K, 0.75, i % 2 ? 0xe8a040 : 0xf0602a); K.pop(); }
  C.rect(0, 0, 1.3, 0.35);
}

/** Small lakeside shrine on a stone base. */
export function shrine(W, C) {
  const { K } = C;
  K.mat(ST.base, 'masonry'); K.box(0, -0.1, 0, 3.0, 1.4, 2.6, { b: 0.06, ao: 0.3 });
  slab(K, 0, 0.65, 0, 3.2, 0.16, 2.8);
  for (let i = 0; i < 3; i++) slab(K, 0, 0.0 + i * 0.2 - 0.1, 2.1 - i * 0.3, 1.6, 0.5, 0.4, ST.cols[i]);
  const y = 0.73, red = 0xb8452e;
  K.mat(red, 'wood'); for (const a of [-1, 1]) for (const b of [-1, 1]) K.cyl(a * 1.05, y, b * 0.85, 0.11, 0.1, 2.0, 8);
  K.mat(0x7a4e30, 'boards'); K.box(0, y + 0.9, -0.75, 2.0, 1.8, 0.12); for (const a of [-1, 1]) K.box(a * 1.0, y + 0.9, -0.2, 0.1, 1.8, 1.2);
  K.mat(red, 'wood'); K.box(0, y + 1.95, 0.85, 2.5, 0.18, 0.18); K.box(0, y + 1.95, -0.85, 2.5, 0.18, 0.18); for (const a of [-1, 1]) K.box(a * 1.05, y + 1.95, 0, 0.18, 0.18, 2.0);
  const R = gableRoof(K, { hl: 1.3, hd: 1.1, y: y + 2.05, rise: 1.1, over: 0.6, gover: 0.5, thick: 0.16, col: 0x4e6a78, alt: 0x5c7a88, trim: red, barge: ST.gold, rafters: false, tw: 0.4, step: 0.3, rr: 0.14 });
  K.mat(0x7a4e30, 'boards'); for (const a of [-1, 1]) { K.push(a * 1.05, 0, 0, a * HP); gableFill(K, R, 1.0, y + 2.05, a * 1.05); K.pop(); }
  // offering: a polished blue stone in a bowl
  K.mat(ST.carve, 'stone'); K.box(0, y + 0.35, -0.2, 1.0, 0.7, 0.7, { b: 0.05 });
  K.mat(ST.gold, 'plain', FX.gloss); K.lathe(0, y + 0.7, -0.2, [[0.15, 0], [0.35, 0.15], [0.32, 0.17], [0, 0.08]], 12);
  K.mat(0x3a90d8, 'plain', FX.glow); K.ball(0, y + 1.02, -0.2, 0.2, 0.24, 0.2, 10, 8);
  W.glow(K, 0, y + 1.05, 0, 1.3, [0.04, 0.12, 0.26], 8);
  K.mat(PAL.rope, 'rope'); K.tube(sag([-1.05, y + 1.8, 0.95], [1.05, y + 1.8, 0.95], 0.25, 8), (t) => 0.05 + 0.05 * Math.sin(t * Math.PI), 6);
  K.mat(0xfbf3e2, 'cloth'); for (const x of [-0.6, -0.2, 0.2, 0.6]) K.rbox(x, y + 1.42 + Math.abs(x) * 0.2, 0.97, 0.12, 0.3, 0.02, 0, 0, 0.2, { b: 0 });
  C.rect(0, 0, 1.55, 1.35, 0, 3.5);
}

/** Red torii-like gate. */
export function torii(C, hw = 1.9, h = 3.4) {
  const { K } = C, red = 0xc04a30;
  for (const s of [-1, 1]) {
    const y = C.gy(s * hw, 0);
    K.mat(red, 'wood'); K.rod([s * hw, y - 0.4, 0], [s * (hw - 0.12), h, 0], 0.17, 0.14, 10);
    K.mat(0x3a3a44, 'stone'); K.cyl(s * hw, y - 0.4, 0, 0.22, 0.21, 0.9, 10);
    C.circ(s * hw, 0, 0.22);
  }
  K.mat(red, 'wood'); K.box(0, h - 0.7, 0, hw * 2 + 1.0, 0.2, 0.16); K.box(0, h - 0.35, 0, 0.2, 0.6, 0.14);
  const arc = (dy) => curve([[-hw - 0.9, h + 0.25 + dy, 0], [-hw * 0.5, h + dy, 0], [hw * 0.5, h + dy, 0], [hw + 0.9, h + 0.25 + dy, 0]], 10);
  K.sweep(arc(0), [[-0.14, -0.12], [0.14, -0.12], [0.14, 0.12], [-0.14, 0.12]]);
  K.mat(0x3a3a44, 'wood'); K.sweep(arc(0.18), [[-0.2, -0.07], [0.2, -0.07], [0.24, 0.08], [-0.24, 0.08]]);
}

/** Flat stone that held the lost journal. */
export function journalStone(K) {
  K.mat(0xa8a29a, 'stone'); K.ball(0, 0.2, 0, 0.75, 0.42, 0.6, 10, 6, { wob: 0.08, ao: 0.4 });
}
export function journalBook(K) {
  K.push(0.05, 0.6, 0.05, 0.4);
  K.mat(0x8a3a2a, 'plain'); K.box(0, 0.04, 0, 0.42, 0.1, 0.54, { b: 0.02 });
  K.mat(0xf6ecd0, 'plain'); K.box(0.02, 0.04, 0, 0.4, 0.06, 0.5, { b: 0 });
  K.mat(0x4a78d8, 'cloth'); K.box(0.05, 0.1, 0.3, 0.05, 0.01, 0.2, { b: 0 });
  K.mat(ST.gold, 'plain', FX.gloss); K.box(0.2, 0.05, 0, 0.06, 0.12, 0.1, { b: 0.01 });
  K.pop();
}

/** Picnic blanket with a basket. */
export function picnic(K) {
  K.mat(0xffffff, 'gingham'); K.grid(4, 4, (u, v) => [(u - 0.5) * 2.2, 0.06, (0.5 - v) * 1.8], { n: () => [0, 1, 0], su: 3, sv: 2.5 });
  K.mat(0xc89a58, 'thatch'); K.box(0.5, 0.25, -0.3, 0.6, 0.36, 0.4, { b: 0.05 });
  wood(K); K.push(0.5, 0.42, -0.3); K.torus(0, 0, 0, 0.22, 0.025, 10, 4, Math.PI); K.pop();
  K.mat(0xfbf3e2, 'plain', FX.gloss); for (const [x, z] of [[-0.5, 0.2], [0.1, 0.4]]) K.cyl(x, 0.06, z, 0.18, 0.2, 0.03, 10);
  K.mat(0xe8c080); K.box(-0.5, 0.14, 0.2, 0.18, 0.1, 0.14); K.mat(0xd83a2a, 'plain', FX.gloss); K.ball(0.1, 0.16, 0.4, 0.08); K.ball(-0.2, 0.14, -0.4, 0.08);
  K.mat(0x4a90c8, 'plain', FX.gloss); K.cyl(-0.7, 0.06, -0.4, 0.08, 0.08, 0.3, 8);
}
