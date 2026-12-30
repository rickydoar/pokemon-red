import { Kit, M, C, HP, TAU, PI, LOW, seg, lit, prism, faces, pane, lancet, shift, disc, ring, eaveRoof, flame, ballRelief, candles, bouquet, circlePts, curve, stateOf, glowAt, poolAt, BLOOMS, WHITE } from './kit.js';
import { lavMat, solid } from './mat.js';
import * as c from '../../../../../hd/world/civic/common.js';

// The Pokémon Tower: a stone hall carrying five tapering tiers under swept eaves,
// crowned by an open lantern that cradles a spirit light.

export const TOWER_H = 63;
const WALL = 0xb8b0c6, WALL2 = 0xa69eb8, TRIM = 0xd6cede, SHADE = 0x7a7090, ROOF = 0x5a4c80, ROOF2 = 0x4a3e6c, RIB = 0x3a3154;
const AMBER = [1.25, 0.72, 0.36], LILAC = [0.85, 0.62, 1.35], DIM = [0.5, 0.3, 0.42];
const A8 = PI / 8;

const stone = (K, col = WALL) => { K.mat(col, 'stone', M.ashlar); K.us = 1; return K; };
const trim = (K, col = TRIM) => K.mat(col, 'stone');
const gold = (K) => K.mat(C.gold, 'plain', M.gloss);

/** Lancet window with a stone surround, standing on the wall plane. */
function window_(K, x, y, w, h, col, o = {}) {
  const pts = shift(lancet(w, h, o.n ?? 4), x, y);
  pane(K, pts, 0.04, col, M.pane, o.k ?? 1);
  trim(K, o.trim ?? TRIM);
  const out = shift(lancet(w + 0.36, h + 0.24, o.n ?? 4), x, y - 0.06);
  for (let i = 1; i < pts.length; i++) {
    const j = (i + 1) % pts.length, a = pts[i], b = pts[j], p = out[i], q = out[j];
    K.face([[p[0], p[1], 0.16], [q[0], q[1], 0.16], [b[0], b[1], 0.16], [a[0], a[1], 0.16]], [0, 0, 1], 1.05);
    const mx = (p[0] + q[0]) / 2 - x, my = (p[1] + q[1]) / 2 - y - h * 0.4;
    K.face([[p[0], p[1], 0], [q[0], q[1], 0], [q[0], q[1], 0.16], [p[0], p[1], 0.16]], [mx, my, 0.2], 0.8);
    K.face([[a[0], a[1], 0.04], [b[0], b[1], 0.04], [b[0], b[1], 0.16], [a[0], a[1], 0.16]], [-mx, -my, 0.3], 0.7);
  }
  K.box(x, y - 0.14, 0.14, w + 0.6, 0.2, 0.36, { b: 0 });
  K.mat(RIB, 'plain');
  K.box(x, y + h * 0.47, 0.08, 0.09, h * 0.94, 0.06, { b: 0, skip: 'zyY' });
  const bars = o.bars ?? 2;
  for (let i = 1; i <= bars; i++) K.box(x, y + (h * 0.7 * i) / bars, 0.08, w, 0.08, 0.06, { b: 0, skip: 'zxX' });
}

function rose(K, x, y, r) {
  trim(K, SHADE); disc(K, x, y, 0, r + 0.45, 0.12, 28);
  pane(K, shift(circlePts(r, 28), x, y), 0.14, LILAC, M.pane, 1.15);
  pane(K, shift(circlePts(r * 0.42, 16), x, y), 0.16, AMBER, M.pane, 1.3);
  trim(K); K.torus(x, y, 0.2, r + 0.18, 0.24, 32, 6);
  K.mat(RIB, 'plain'); K.torus(x, y, 0.2, r * 0.44, 0.08, 20, 4);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU, ca = Math.cos(a), sa = Math.sin(a);
    K.beam([x + ca * r * 0.44, y + sa * r * 0.44, 0.2], [x + ca * r, y + sa * r, 0.2], 0.08, 0.08, { b: 0, up: [0, 0, 1] });
    if (!LOW && i % 2 === 0) { const b = a + TAU / 24; K.torus(x + Math.cos(b) * r * 0.72, y + Math.sin(b) * r * 0.72, 0.2, r * 0.17, 0.05, 10, 3); }
  }
  gold(K); K.ball(x, y, 0.24, r * 0.12, r * 0.12, 0.1, 8, 5);
}

/** Hanging bronze bell under an eave corner. */
function bell(K, p, s = 1) {
  K.mat(C.bronze, 'plain', M.gloss);
  K.box(p[0], p[1] - 0.3 * s, p[2], 0.05, 0.6 * s, 0.05, { b: 0 });
  K.lathe(p[0], p[1] - 1.1 * s, p[2], [[0.26 * s, 0, 0.8], [0.2 * s, 0.25 * s], [0.12 * s, 0.5 * s], [0, 0.56 * s]], 6);
}

function finial(K, x, y, z, s = 1) {
  gold(K); K.lathe(x, y, z, [[0.3 * s, 0], [0.16 * s, 0.3 * s], [0.26 * s, 0.55 * s], [0.1 * s, 0.8 * s], [0.03 * s, 1.8 * s], [0, 1.9 * s]], 8);
}

// ---------------- ground hall ----------------
function hall(K, S) {
  const H = 7.6, W = 8.1, ch = 2.2;
  // chamfered square plan
  const plan = (e = 0) => { const w = W + e, k = w - ch; return [[k, w], [w, k], [w, -k], [k, -w], [-k, -w], [-w, -k], [-w, k], [-k, w]]; };
  const band = (y0, y1, e0, e1 = e0, k0 = 1, k1 = 1, cap = false) => {
    const a = plan(e0), b = plan(e1);
    for (let i = 0; i < 8; i++) {
      const j = (i + 1) % 8, mx = (a[i][0] + a[j][0]) / 2, mz = (a[i][1] + a[j][1]) / 2, l = Math.hypot(mx, mz), len = Math.hypot(a[j][0] - a[i][0], a[j][1] - a[i][1]);
      const n = [mx / l, (e0 - e1) / Math.max(0.01, y1 - y0), mz / l];
      K.quad(K.v(a[i][0], y0, a[i][1], ...n, 0, y0, k0), K.v(a[j][0], y0, a[j][1], ...n, len, y0, k0), K.v(b[j][0], y1, b[j][1], ...n, len, y1, k1), K.v(b[i][0], y1, b[i][1], ...n, 0, y1, k1));
    }
    if (cap) K.face(b.map(([x, z]) => [x, y1, z]), [0, 1, 0]);
  };
  stone(K, SHADE); band(-1.5, 0.9, 0.45, 0.4, 0.7, 1);
  trim(K); band(0.9, 1.1, 0.5); band(1.1, 1.3, 0.5, 0);
  stone(K); band(1.2, H, 0, 0, 0.85, 0.95);
  trim(K, WALL2); band(H - 0.9, H - 0.7, 0.15);
  trim(K); band(H - 0.4, H, 0.1, 0.5, 0.8, 1); band(H, H + 0.3, 0.55); band(H + 0.3, H + 0.35, 0.55, -0.5, 1, 1, true);

  for (let i = 0; i < 4; i++) {
    K.push(0, 0, 0, i * HP); K.push(0, 0, W);
    const xs = i === 0 ? [-4.3, 4.3] : [-3.6, 0, 3.6];
    for (const x of xs) window_(K, x, 2.3, 1.5, 3.6, i === 2 && x ? DIM : AMBER, { k: 0.9 });
    // pilasters
    for (const x of i === 0 ? [-5.7, 5.7] : [-5.7, -1.8, 1.8, 5.7]) {
      trim(K, WALL2); K.box(x, (1.2 + H - 0.4) / 2, 0.18, 0.7, H - 1.6, 0.4, { b: 0.05, ao: 0.2, skip: 'z' });
      trim(K); K.box(x, H - 0.75, 0.25, 0.95, 0.35, 0.55, { b: 0.04 }); K.box(x, 1.5, 0.25, 0.95, 0.4, 0.55, { b: 0.04 });
    }
    if (i === 0) for (const x of xs) {
      // long mourning banners beside the door
      K.mat(C.cloth, 'cloth');
      const bx = x * 0.66;
      K.push(bx, 0, 0);
      K.grid(2, 6, (u, v) => [(u - 0.5) * 0.9, 6.6 - v * 3.6 - (v === 1 ? Math.abs(u - 0.5) * 0.8 : 0), 0.3 + Math.sin(v * 5) * 0.03, 1 - v * 0.2], { two: true });
      K.mat(C.gold, 'cloth'); K.box(0, 6.2, 0.36, 0.9, 0.12, 0.03, { b: 0 });
      gold(K); K.rod([-0.6, 6.65, 0.3], [0.6, 6.65, 0.3], 0.05, 0.05, 5, { bottom: true });
      K.mat(C.cream, 'cloth'); K.extrude(shift([[0, 0.35], [0.18, 0], [0, -0.35], [-0.18, 0]], 0, 5.2), 0.34, 0.37, { b: 0 });
      K.pop();
    }
    K.pop(); K.pop();
  }

  // corner turrets
  for (let i = 0; i < 4; i++) {
    const a = PI / 4 + i * HP, x = Math.cos(a) * 10.4, z = Math.sin(a) * 10.4, top = 15.5;
    K.push(x, 0, z);
    stone(K, SHADE); prism(K, 0, -1.5, 0, [[1.75, 0, 0.7], [1.7, 2.6], [1.45, 2.9]], 8, A8);
    stone(K, WALL2); prism(K, 0, 1.3, 0, [[1.45, 0, 0.85], [1.3, top - 1.3]], 8, A8);
    trim(K);
    for (const y of [H, top - 0.3]) prism(K, 0, y - 0.3, 0, [[1.3, 0, 0.8], [1.6, 0.3], [1.6, 0.6], [1.2, 0.7]], 8, A8);
    faces(K, 1.36, 8, (hw, j, tm) => { if (Math.cos(tm - a) > 0.3) window_(K, 0, 11.6, 0.55, 2.6, j % 2 ? LILAC : AMBER, { bars: 1, n: 3 }); }, A8);
    eaveRoof(K, 0, top + 0.1, 0, 2.5, 0, 7.0, { col: ROOF2, ridge: RIB, lift: 0.6, th: 0.2, nu: 4, nv: 5, pw: 2.2 });
    finial(K, 0, top + 6.4, 0, 1.1);
    K.pop();
  }

  // first great eave
  const P = eaveRoof(K, 0, H + 0.1, 0, 11.4, 7.4, 3.0, { col: ROOF, ridge: RIB, lift: 1.6, pw: 2.1, th: 0.35, nu: seg(8, 4), nv: seg(6, 4) });
  for (let f = 0; f < 8; f++) bell(K, P(f, -1, 0.02), 1.3);
  porch(K, S, W);
}

function porch(K, S, W) {
  const z = 9.3, hw = 2.7, top = 6.2;
  // projecting portal
  stone(K, WALL2);
  for (const s of [-1, 1]) K.box(s * (hw - 0.45), top / 2 - 0.3, (W + z) / 2 - 0.1, 0.9, top + 0.6, z - W + 0.4, { b: 0.06, ao: 0.2 });
  K.box(0, top - 0.7, (W + z) / 2 - 0.1, hw * 2, 1.4, z - W + 0.4, { b: 0.06 });
  K.push(0, 0, z + 0.1);
  const dw = 3.4, dh = 4.9;
  // dark reveal and a doorway glowing from within
  K.mat(0x2a2236, 'plain'); K.face(shift(lancet(dw + 0.2, dh + 0.1, 6), 0, 0).map(([x, y]) => [x, y, -0.9]), [0, 0, 1]);
  pane(K, shift(lancet(dw, dh, 6), 0, 0), -0.85, [0.95, 0.55, 0.4], M.pane, 0.7);
  trim(K, SHADE);
  const inner = lancet(dw, dh, 6);
  for (let i = 1; i < inner.length; i++) { const a = inner[i], b = inner[(i + 1) % inner.length]; K.face([[a[0], a[1], 0], [b[0], b[1], 0], [b[0], b[1], -0.9], [a[0], a[1], -0.9]], [-(a[0] + b[0]), 2 - (a[1] + b[1]) / 2, 0.3], [0.9, 0.9, 0.6, 0.6]); }
  // spandrels
  stone(K, WALL2);
  for (let i = 2; i < inner.length - 1; i++) { const a = inner[i], b = inner[(i + 1) % inner.length], sx = (a[0] + b[0]) / 2 > 0 ? 1.9 : -1.9; K.face([[a[0], a[1], 0.02], [b[0], b[1], 0.02], [sx, 5.2, 0.02]], [0, 0, 1]); }
  K.face([[-1.9, dh, 0.02], [1.9, dh, 0.02], [1.9, 5.3, 0.02], [-1.9, 5.3, 0.02]], [0, 0, 1]);
  for (const s of [-1, 1]) K.face([[s * 1.7, 0, 0.02], [s * 1.9, 0, 0.02], [s * 1.9, 5.2, 0.02], [s * 1.7, 5.2, 0.02]], [0, 0, 1]);
  // open door leaves
  for (const s of [-1, 1]) {
    K.push(s * 1.65, 0, -0.8, s * -1.25);
    K.mat(0x5a4050, 'planks'); K.box(-s * 0.75, 1.9, 0, 1.5, 3.8, 0.12, { b: 0.03 });
    K.mat(C.bronze, 'plain', M.gloss); for (const y of [0.8, 2.0, 3.2]) K.box(-s * 0.75, y, 0, 1.5, 0.12, 0.16, { b: 0 });
    K.pop();
  }
  // layered archivolts
  for (let k = 0; k < 3; k++) {
    const o = 0.25 + k * 0.32, pts = lancet(dw + o * 2, dh + o * 1.2, 6);
    trim(K, k === 1 ? WALL : TRIM);
    const path = [[pts[1][0], 0, 0.15 + k * 0.08], ...pts.slice(2).map(([x, y]) => [x, y, 0.15 + k * 0.08]), [pts[0][0], 0, 0.15 + k * 0.08]];
    K.sweep(path, [[-0.16, -0.2], [0.16, -0.2], [0.13, 0.12], [-0.13, 0.12]], { up: [0, 0, 1] });
  }
  // gable over the portal
  stone(K, WALL); K.extrude([[-hw - 0.2, top], [hw + 0.2, top], [0, top + 3.4]], -3.2, 0.1, { b: 0.05 });
  for (const s of [-1, 1]) {
    K.mat(ROOF, 'plain', M.tile); K.us = 1;
    K.beam([s * (hw + 0.6), top - 0.3, -1.5], [0, top + 3.65, -1.5], 3.8, 0.3, { b: 0.04, ext: 0.2 });
    trim(K); K.beam([s * (hw + 0.5), top - 0.35, 0.42], [0, top + 3.55, 0.42], 0.2, 0.4, { b: 0.04 });
  }
  finial(K, 0, top + 3.7, 0.2, 0.9);
  ballRelief(K, 0, top + 1.25, 0.12, 0.7, TRIM, 0.16);
  gold(K); K.torus(0, top + 1.25, 0.2, 0.92, 0.07, 24, 4);
  // columns and lamps
  for (const s of [-1, 1]) {
    trim(K); K.cyl(s * (hw + 0.25), 0, 0.2, 0.32, 0.28, top, 10, { k0: 0.8 });
    K.box(s * (hw + 0.25), 0.3, 0.2, 0.9, 0.8, 0.9, { b: 0.05 }); K.box(s * (hw + 0.25), top - 0.1, 0.2, 0.9, 0.4, 0.9, { b: 0.05 });
    K.mat(C.iron, 'plain', M.gloss); K.rod([s * (hw + 0.25), 3.6, 0.4], [s * (hw + 0.25), 3.6, 1.0], 0.04, 0.04, 4);
    K.lathe(s * (hw + 0.25), 3.35, 1.0, [[0.28, 0], [0.05, 0.25]], 6);
    K.mat(lit(0xffb060, 2.2), 'plain', M.emit); K.lathe(s * (hw + 0.25), 2.85, 1.0, [[0.1, 0], [0.2, 0.5]], 6);
    glowAt(S, K, s * (hw + 0.25), 3.1, 1.1, 1.8);
    // offerings
    candles(K, s * 4.0, 0.5, -0.3, 4, 1.3);
    trim(K, WALL2); K.box(s * 4.4, 0.2, -0.35, 1.8, 0.6, 0.8, { b: 0.05 });
    bouquet(K, s * 4.6, 0.5, -0.35, 1.6, WHITE); bouquet(K, s * 5.0, 0.5, -0.3, 1.3, BLOOMS);
  }
  glowAt(S, K, 0, 2.4, 0.3, 3.0, [0.22, 0.12, 0.08]);
  poolAt(S, K, 0, 2.5, 5, [0.4, 0.22, 0.12]);
  // shallow steps
  trim(K, C.stone3); K.box(0, -0.06, -0.2, 5.0, 0.3, 1.6, { b: 0.04 }); K.box(0, -0.1, 0.6, 5.8, 0.3, 0.7, { b: 0.04 });
  K.pop();
}

// ---------------- tiers ----------------
// r, y0, h, eave overhang, eave rise. The profile swells at the foot and draws in toward the crown.
const TIERS = [
  [8.0, 10.2, 7.6, 3.6, 2.8],
  [6.9, 19.8, 6.2, 3.3, 2.4],
  [5.7, 27.7, 5.6, 3.0, 2.2],
  [4.7, 34.9, 5.0, 2.7, 2.0],
  [3.9, 41.3, 4.6, 2.4, 1.9],
];
const CROWN = 47.2;

function tier(K, i) {
  const [r, y0, h, over, rise] = TIERS[i], next = TIERS[i + 1]?.[0] ?? 3.2;
  stone(K, i % 2 ? WALL2 : WALL); prism(K, 0, y0 - 0.8, 0, [[r, 0, 0.75], [r, 1.8, 1], [r * 0.985, h - 0.4, 1], [r * 0.985, h + 0.8, 0.72]], 8, A8);
  trim(K); prism(K, 0, y0 + 0.2, 0, [[r, 0], [r + 0.3, 0.15], [r + 0.3, 0.45], [r, 0.55]], 8, A8);
  prism(K, 0, y0 + h - 0.7, 0, [[r * 0.98, 0, 0.7], [r + 0.35, 0.45, 0.85], [r + 0.4, 0.75]], 8, A8);
  for (let j = 0; j < 8; j++) {
    const a = A8 + (j / 8) * TAU, ca = Math.cos(a), sa = Math.sin(a), x = ca * r, z = sa * r, w = 0.46 - i * 0.05;
    trim(K, TRIM); K.rbox(x, y0 + h / 2, z, w * 1.4, h, w * 1.4, 0, -a, 0, { b: 0, ao: 0.2 });
    K.mat(C.woodDark, 'wood');
    K.beam([x, y0 + h - 1.5, z], [ca * (r + over * 0.65), y0 + h + 0.1, sa * (r + over * 0.65)], 0.32, 0.32, { b: 0 });
    // buttress fins sweeping down from the two lowest tiers
    if (i < 2 && j % 2 === 0) {
      trim(K, TRIM);
      K.tube(curve([[ca * (r + 2.2), y0 - 1.2, sa * (r + 2.2)], [ca * (r + 1.6), y0 + 1.5, sa * (r + 1.6)], [ca * (r + 0.5), y0 + h * 0.55, sa * (r + 0.5)], [x, y0 + h - 1.2, z]], 8), (t) => 0.55 - t * 0.3, 6);
    }
  }
  faces(K, r * 0.995, 8, (hw, j, tm) => {
    const front = Math.sin(tm) > 0.9, west = Math.cos(tm) < -0.9, cardinal = j % 2 === 1;
    const pick = (k) => { const q = (i * 7 + j * 3 + k * 5) % 11; return q < 2 ? DIM : q < 4 ? LILAC : AMBER; };
    const wy = y0 + 1.5, wh = h - 2.9;
    if (i === 0 && (front || west)) rose(K, 0, y0 + h * 0.52, 2.2);
    else if (i < 2) for (const s of [-1, 1]) window_(K, s * hw * 0.42, wy, hw * 0.44, wh, pick(s + 1), { n: 3 });
    else if (i < 4) {
      window_(K, 0, wy - 0.1, hw * 0.6, wh, cardinal ? AMBER : pick(0), { n: 3, bars: 2 });
      if (i === 2) for (const s of [-1, 1]) window_(K, s * hw * 0.66, wy + 0.3, hw * 0.22, wh * 0.7, pick(s + 2), { n: 2, bars: 0 });
    } else window_(K, 0, wy - 0.2, hw * 0.7, wh + 0.2, LILAC, { n: 3, bars: 1, k: 1.1 });
    if (i > 0 && i < 4) {
      trim(K, WALL2); K.box(0, y0 + 0.75, 0.5, hw * 2 + 0.5, 0.25, 1.1, { b: 0 });
      K.mat(RIB, 'wood'); K.box(0, y0 + 1.65, 0.95, hw * 2 + 0.8, 0.14, 0.14, { b: 0 });
      if (!LOW) for (let k = -2; k <= 2; k++) K.box(k * hw * 0.45, y0 + 1.25, 0.95, 0.1, 0.8, 0.1, { b: 0, skip: 'yY' });
    }
  }, A8);
  const P = eaveRoof(K, 0, y0 + h - 0.2, 0, r + over, next - 0.2, rise, { col: i % 2 ? ROOF2 : ROOF, ridge: RIB, lift: 1.7 - i * 0.15, th: 0.36, nu: seg(6, 4), nv: seg(5, 3), pw: 2.1 });
  for (let f = 0; f < 8; f++) {
    if (i < 3) bell(K, P(f, -1, 0.04), 1.2 - i * 0.1);
    const q = P(f, -1, 0);
    K.mat(lit(i % 2 ? 0xc0a8ff : 0xffc080, 2.0), 'plain', M.emit); K.ball(q[0], q[1] + 0.6, q[2], 0.22, 0.26, 0.22, 6, 4);
  }
}

// ---------------- crown ----------------
// Four stone horns rise from the last eave and close over a floating spirit light.
function crown(K, S) {
  const y0 = CROWN;
  trim(K); prism(K, 0, y0 - 0.6, 0, [[3.3, 0], [3.6, 0.5], [3.6, 0.9], [0, 0.9]], 8, A8);
  stone(K, SHADE); prism(K, 0, y0 + 0.3, 0, [[1.6, 0], [1.0, 0.7], [0.9, 1.2], [1.7, 1.9], [1.8, 2.1], [0, 2.1]], 8, A8);
  gold(K); prism(K, 0, y0 + 2.2, 0, [[1.84, 0], [1.84, 0.2]], 8, A8);
  flame(K, 0, y0 + 2.6, 0, 1.25, 3.8, [0.8, 0.62, 1.7]);
  glowAt(S, K, 0, y0 + 4.0, 0, 10, [0.3, 0.22, 0.65]);
  for (let j = 0; j < 4; j++) {
    const a = PI / 4 + j * HP, ca = Math.cos(a), sa = Math.sin(a), at = (r, y) => [ca * r, y0 + y, sa * r];
    trim(K, TRIM);
    K.tube(curve([at(3.0, 0.5), at(4.3, 2.5), at(4.2, 5.0), at(2.6, 7.6), at(0.6, 9.4), at(0.2, 10.4)], 14), (t) => 0.62 - t * 0.4, 6);
    // outer prongs
    K.tube(curve([at(3.4, 0.6), at(5.4, 1.6), at(6.2, 3.6), at(6.0, 5.4)], 8), (t) => 0.4 - t * 0.36, 5);
    K.mat(lit(0xd0c0ff, 2.2), 'plain', M.emit); K.ball(...at(6.0, 5.7), 0.28, 0.36, 0.28, 6, 4);
  }
  gold(K); ring(K, 0, y0 + 4.2, 0, 2.7, 0.1, 40, 5);
  K.push(0, y0 + 4.2, 0, 0.6, 0.5); K.torus(0, 0, 0, 2.3, 0.08, 36, 4); K.pop();
  // spire and ringed needle
  eaveRoof(K, 0, y0 + 8.6, 0, 2.4, 0, 4.2, { col: ROOF2, ridge: RIB, lift: 0.6, th: 0.2, nu: 4, nv: 5, pw: 2.4 });
  K.mat(SHADE, 'stone'); prism(K, 0, y0 + 8.5, 0, [[0, 0], [2.0, 0]], 8, A8);
  const top = y0 + 11.6;
  gold(K);
  const prof = [[0.6, -0.6], [0.4, 0.2]];
  for (let k = 0; k < 4; k++) { const y = 0.4 + k * 0.5, w = 0.7 - k * 0.12; prof.push([0.14, y], [w, y + 0.08], [w, y + 0.17], [0.14, y + 0.26]); }
  prof.push([0.1, 2.6], [0.3, 2.9], [0.08, 3.2], [0, TOWER_H - top]);
  K.lathe(0, top, 0, prof, 8);
}

/** Civic hook. The tower itself is one mesh outside the culler so it holds its shape from anywhere in town. */
export function tower(Cc, b) {
  const S = stateOf(Cc.area), K = new Kit(808);
  K.M.copy(Cc.K.M); K.NM.copy(Cc.K.NM);
  const y0 = K.world(0, 0, 0).y;
  K.shade = (X, Y) => 0.84 + 0.16 * Math.min(1, Math.max(0, (Y - y0) / 2));
  hall(K, S);
  K.shade = null;
  TIERS.forEach((_, i) => tier(K, i));
  crown(K, S);
  const mat = lavMat('lav-tower', { fog: 0.55, fill: 0.35 });
  const m = solid(K, mat, { name: 'lavender-tower' });
  m.matrixAutoUpdate = false; m.userData.keep = true;
  S.root.add(m); S.tower = { mesh: m, u: mat.userData.u.uLav.value };
  K.release();

  // inscription on a stone at the corner of the forecourt
  const { K: B } = Cc;
  const sx = -6.2, sz = b.d / 2 + 6.5, sy = Cc.gy(sx, sz);
  B.push(sx, sy, sz, 0.25);
  B.mat(C.stone2, 'stone'); B.box(0, 0.2, 0.05, 3.4, 1.0, 0.7, { b: 0.06, ao: 0.25 }); B.box(0, 1.2, -0.05, 3.3, 1.2, 0.3, { b: 0.06 });
  c.sign(Cc, 'POKÉMON TOWER', 0, 1.25, 0.1, 3.0, 0.62, { bg: '#3a3050', fg: '#f0e2c0', edge: '#c8a868', style: 'serif', size: 0.62, track: 0.06, frame: C.stone, tex: 'stone', r: 0.04, f: 0.1, shadow: 'rgba(0,0,0,0.4)' });
  B.pop();
  Cc.rect(sx, sz, 1.7, 0.4, 0.25);
  for (const s of [-1, 1]) Cc.rect(s * 2.6, 9.3, 0.9, 0.5);
  Cc.mow(0, 0, 10, 10);
  return 14;
}
