import { FX, mix, chamferRect, curve } from '../../town/kit.js';
import { PAL, pot, wall, hole, windowUnit, archWindow, roundWindow, door, gableRoof, gableFill, chimney } from '../../town/parts.js';
import { barrel, crate } from '../../town/props.js';
import { CFX } from './mat.js';
import { tileBand } from './services.js';
import * as c from './common.js';

const { HP, TAU } = c;
const WHITE = 0xfbfaf6, BLUE = 0x2f80d0, NAVY = 0x24508e, PINK = [0xff7aa8, 0xffb0cc, 0xffffff], STONES = [0xdfe3e6, 0xd2d8de, 0xe8e6e0];

function wheel(K, x, y, r, rim = 0xd8dde4, n = 10) {
  K.mat(0x30343e, 'plain'); K.torus(x, y, 0, r, r * 0.09, 20, 5);
  K.mat(rim, 'plain', FX.gloss); K.torus(x, y, 0, r * 0.9, r * 0.035, 20, 4);
  for (let i = 0; i < n / 2; i++) { const a = (i / n) * TAU; K.rod([x - Math.cos(a) * r * 0.9, y - Math.sin(a) * r * 0.9, 0], [x + Math.cos(a) * r * 0.9, y + Math.sin(a) * r * 0.9, 0], r * 0.018, r * 0.018, 3, { top: false }); }
  c.disc(K, x, y, -0.04, r * 0.12, 0.08, 8, 0);
}
/** Bicycle in the XY plane, wheels on y=0. */
function bike(K, col, s = 1) {
  K.push(0, 0, 0, 0, 0, 0, s);
  const r = 0.36, A = [-0.55, r, 0], B = [0.55, r, 0], P = [-0.05, 0.32, 0], S = [-0.22, 0.85, 0], Hd = [0.38, 0.85, 0], Hl = [0.42, 0.7, 0];
  wheel(K, A[0], r, r); wheel(K, B[0], r, r);
  K.mat(col, 'plain', FX.gloss);
  for (const [a, b] of [[A, P], [A, S], [P, S], [S, Hd], [P, Hl], [Hd, B]]) K.rod(a, b, 0.028, 0.028, 6, { top: false });
  K.mat(0x6a4030, 'plain'); K.ball(-0.25, 0.95, 0, 0.15, 0.05, 0.09, 8, 4);
  K.mat(0xd8dde4, 'plain', FX.gloss); K.rod(S, [-0.24, 0.94, 0], 0.02, 0.02, 5); K.rod(Hd, [0.35, 1.05, 0], 0.02, 0.02, 5);
  K.tube([[0.22, 1.05, -0.28], [0.35, 1.05, -0.15], [0.35, 1.05, 0.15], [0.22, 1.05, 0.28]], 0.02, 5);
  c.disc(K, P[0], P[1], 0.03, 0.1, 0.02, 10, 0);
  K.pop();
}
/** Bell-shaped canal gable outline. */
function bellGable(w, y, h) {
  const half = [[w, 0], [w, h * 0.18]];
  for (let i = 1; i <= 8; i++) { const t = i / 8, e = t * t * (3 - 2 * t); half.push([w - (w * 0.55) * e, h * (0.18 + 0.5 * t)]); }
  for (let i = 0; i <= 6; i++) { const a = (i / 6) * HP; half.push([w * 0.45 * Math.cos(a), h * 0.78 + h * 0.22 * Math.sin(a)]); }
  return [...half, ...half.slice(0, -1).reverse().map(([x, q]) => [-x, q])].map(([x, q]) => [x, y + q]);
}
function balcony(K, x, y, w, d, col) {
  K.mat(WHITE, 'stone'); K.box(x, y, d / 2, w, 0.18, d, { b: 0.04 });
  for (const s of [-1, 1]) K.box(x + s * (w / 2 - 0.3), y - 0.25, 0.2, 0.2, 0.35, 0.4);
  const a = [x - w / 2 + 0.08, y + 0.09, 0], b = [x - w / 2 + 0.08, y + 0.09, d - 0.08], e = [x + w / 2 - 0.08, y + 0.09, d - 0.08], f = [x + w / 2 - 0.08, y + 0.09, 0];
  c.railing(K, a, b, 0.85, col); c.railing(K, b, e, 0.85, col); c.railing(K, e, f, 0.85, col);
}

// ================================================================ bike shop
export function bikeShop(C, b) {
  const { K } = C, hw = b.w / 2, hd = b.d / 2, F0 = 0.5, M = 3.9, H = 7.1, TEAL = 0x2a9a9a, ACC = 0xffb030;
  c.plinth(K, hw, hd, F0, { gap: 1.0, cols: STONES, col: STONES[0], cap: 0xf2f2ee, dressed: true });
  const AW = (h, o) => archWindow(K, h.x, h.y0, h.w, h.h, { recess: true, trim: BLUE, wall: WHITE, key: BLUE, sill: WHITE, boxCol: WHITE, ...o });
  c.allSides(K, hw, hd, (w, i) => {
    const D = hole(0, 1.5, 1.6, 2.8);
    const lo = i === 0 ? [hole(-2.45, 1.9, 1.9, 2.0), hole(2.45, 1.9, 1.9, 2.0)] : [-1.7, 1.7].map((x) => hole(x, 2.2, 1.1, 1.8));
    const up = (i % 2 ? [-1.7, 1.7] : [-2.4, 0, 2.4]).map((x) => hole(x, M + 1.75, 1.1, 1.7));
    K.mat(WHITE, 'plaster'); wall(K, -w, w, 0, M, i === 0 ? [D, ...lo] : lo); wall(K, -w, w, M, H, up, [0.9, 1, 0.8]);
    if (i === 0) {
      c.glassDoor(K, D, { acc: TEAL, casing: TEAL, transom: 0.4 });
      lo.forEach((h, k) => c.shopWindow(K, h, { frame: TEAL, bg: 0xfff0d0, d: 0.6 }, (q, z) => { K.push(q.x, q.y0 + 0.15, z + 0.3, 0.15); bike(K, k ? 0xe8503e : 0x3a80e0, 0.95); K.pop(); K.mat(TEAL); K.box(q.x, q.y0 + 0.07, z + 0.3, q.w, 0.14, 0.5, { b: 0 }); }));
    } else { lo.forEach((h, k) => AW(h, { lit: k === 1 && i === 1 })); tileBand(K, -w, w, F0 + 0.3, 0.3); }
    up.forEach((h, k) => AW(h, { lit: (i + k) % 3 === 0, flowers: i === 0 && k !== 1 ? PINK : null }));
    K.mat(BLUE, 'plain', CFX.enamel); K.box(0, M, 0.06, w * 2 + 0.2, 0.22, 0.16, { skip: 'z' });
    if (i % 2) K.box(0, H - 0.15, 0.06, w * 2 + 0.2, 0.3, 0.18, { skip: 'z' });
  });
  K.mat(0xe8eef4, 'plaster'); for (const sx of [-1, 1]) for (const sz of [-1, 1]) K.box(sx * hw, H / 2 + 0.2, sz * hd, 0.4, H - 0.4, 0.4, { b: 0.05 });
  const R = c.gableZ(K, { hl: hd, hd: hw - 0.2, y: H, rise: 3.0, over: 0.7, gover: 0.3, x0: -hd + 0.2, x1: hd + 0.5, barge0: false, flare: 0.1, col: TEAL, alt: 0x40b0a8, trim: WHITE, arch: 0.08, round: 0.1, tw: 0.5, step: 0.45, lite: true, under: WHITE });
  c.facade(K, 2, hw, hd, () => { K.mat(WHITE, 'plaster'); gableFill(K, R, hw, H, hd); roundWindow(K, 0, H + 1.1, 0.5, { trim: BLUE }); });
  K.push(0, 0, hd);
  const G = bellGable(hw + 0.2, H - 0.1, 4.0);
  K.mat(WHITE, 'plaster'); K.extrude(G, -0.4, 0.12, { b: 0.05 });
  K.mat(BLUE, 'plain', CFX.enamel); K.sweep(G.map(([x, y]) => [x, y, 0.05]), chamferRect(0.24, 0.5, 0.06), { up: [0, 0, 1] });
  K.box(0, H, 0.15, hw * 2 + 0.6, 0.3, 0.4);
  // giant wheel in the gable
  K.mat(0xd8ecfa, 'plain', CFX.enamel); c.disc(K, 0, H + 1.5, 0.12, 1.15, 0.06, 28);
  K.mat(BLUE, 'plain', CFX.enamel); K.torus(0, H + 1.5, 0.18, 1.15, 0.1, 28, 6);
  C.spin(0, H + 1.5, 0.3, [0, 0, 1], -1.2, (S) => wheel(S, 0, 0, 0.92, 0xe8503e, 12));
  for (const s of [-1, 1]) { K.mat(BLUE, 'plain', CFX.enamel); K.torus(s * 2.6, H + 0.75, 0.15, 0.3, 0.07, 14, 5); K.mat(ACC, 'plain', CFX.enamel); c.disc(K, s * 2.6, H + 0.75, 0.12, 0.2, 0.06, 12); }
  K.mat(ACC, 'plain', CFX.enamel); K.ball(0, H + 3.05, 0.15, 0.18, 0.18, 0.1, 10, 6);
  for (const s of [-1, 1]) { K.mat(WHITE, 'stone'); K.lathe(s * (hw + 0.1), H + 0.7, 0, [[0.2, 0], [0.1, 0.2], [0.25, 0.45], [0, 0.75]], 10); }
  c.awning(C, 0, 7.2, 3.65, 1.1, 0.5, TEAL, 0xffffff);
  c.sign(C, 'MIRACLE CYCLE', 0, 4.12, 0.14, 5.0, 0.7, { bg: '#ffffff', fg: '#1f8a8a', frame: TEAL, size: 0.8 });
  K.pop();
  c.flagPole(C, 0, H + 3.9, hd - 0.1, 1.6, 1.4, 0.7, [TEAL, ACC]);
  c.steps(K, hd, 2.2, 0xe8e8e4, { mat: TEAL });
  // empty rack with one bike left
  C.put(-2.6, hd + 1.0, 0, (P) => {
    P.K.mat(0x8a94a4, 'plain', FX.gloss);
    for (let i = 0; i < 3; i++) { P.K.push(-0.7 + i * 0.7, 0, -0.2, HP); P.K.torus(0, 0.3, 0, 0.25, 0.03, 8, 4, Math.PI); for (const s of [-1, 1]) P.K.rod([s * 0.25, 0, 0], [s * 0.25, 0.3, 0], 0.03, 0.03, 4); P.K.pop(); }
    P.K.push(0, 0, 0.2); bike(P.K, ACC); P.K.pop();
    P.rect(0, 0, 1.0, 0.4);
  });
  C.put(4.9, hd + 1.2, -0.3, (P) => {
    P.K.mat(0x8a5a38, 'wood'); P.K.box(0, 0.6, 0, 0.1, 1.2, 0.1);
    c.sign(P, 'SOLD OUT', 0, 1.3, 0.05, 1.3, 0.45, { bg: '#e8503e', fg: '#ffffff', frame: WHITE, d: 0.06, f: 0.05, px: 96 });
    P.circ(0, 0, 0.3);
  });
  c.planter(C, 2.5, hd + 0.5, 1.9, 0.55, { col: WHITE, cap: TEAL, h: 0.35, flowers: PINK });
  c.facade(K, 1, hw, hd, () => { c.ivy(K, 0, 0.4, 6.0, 1.6, [0xff5aa0, 0xff8ac0]); c.ivy(K, 0.3, 4.5, 2.0, 2.4, [0xff5aa0, 0xff8ac0]); });
  C.put(-hw - 0.5, 0, HP, (P) => { bike(P.K, 0x50b070); P.rect(0, 0, 0.9, 0.3); });
  return 10;
}

// ================================================================ fisher's house
function fishPts(s) { return [[1, 0], [0.7, 0.3], [0.2, 0.42], [-0.4, 0.25], [-0.65, 0.08], [-1.05, 0.4], [-0.95, 0], [-1.05, -0.4], [-0.65, -0.08], [-0.4, -0.25], [0.2, -0.42], [0.7, -0.3]].map(([x, y]) => [x * s, y * s]); }
function buoy(K, x, y, z, col, r = 0.2) {
  K.mat(col, 'plain', FX.gloss); K.ball(x, y, z, r, r * 1.15, r, 10, 6);
  K.mat(0xffffff, 'plain', FX.gloss); K.cyl(x, y - r * 0.2, z, r * 1.02, r * 1.02, r * 0.4, 10, { top: false });
}
function lifeRing(K, x, y, z, r = 0.4) {
  for (let i = 0; i < 8; i++) { K.mat(i % 2 ? 0xffffff : 0xf05a3a, 'plain', CFX.enamel); K.push(x, y, z, 0, 0, (i / 8) * TAU); K.torus(0, 0, 0, r, r * 0.28, 4, 8, TAU / 8); K.pop(); }
}
function net(C, x, y, z, w, h) {
  const W = C.F2; c.sync(C.K, W, () => {
    W.mat(0x6a9a8a, 'rope'); W.phase = W.R();
    const P = (u, v) => [x + (u - 0.5) * w, y - v * h - Math.sin(u * Math.PI) * 0.3 * (0.4 + v), z + Math.sin(u * Math.PI) * 0.1 * v];
    const n = 8, m = 6, t = 0.02;
    const strip = (f, k) => c.clothGrid(W, k, 1, f, (u, v) => 0.06 * f.v(u, v), (u, v) => f.v(u, v) * 2);
    for (let i = 0; i <= n; i++) { const f = (a, b) => { const p = P(i / n, a); return [p[0] + (b - 0.5) * t * 2, p[1], p[2]]; }; f.v = (a) => a; strip(f, m); }
    for (let j = 0; j <= m; j++) { const f = (a, b) => { const p = P(a, j / m); return [p[0], p[1] + (b - 0.5) * t * 2, p[2]]; }; f.v = () => j / m; strip(f, n); }
  });
  for (let i = 0; i <= 4; i++) { const u = i / 4; buoy(C.K, x + (u - 0.5) * w, y - h - Math.sin(u * Math.PI) * 0.42, z + 0.1 * Math.sin(u * Math.PI), i % 2 ? 0xffc040 : 0xf06a3a, 0.1); }
}
function rowboat(K, col) {
  const L = 3.2, f = (u, v, e = 1) => { const t = u * 2 - 1, wd = 0.62 * Math.pow(Math.max(0, 1 - t * t), 0.6) + 0.01, a = v * HP; return [t * L / 2, 0.55 - Math.cos(a) * 0.5 * (0.4 + 0.6 * (1 - t * t)) + t * t * 0.15, Math.sin(a) * wd * e]; };
  for (const s of [1, -1]) {
    K.mat(col, 'planks'); K.grid(10, 4, (u, v) => f(u, v, s), { two: true, su: L, sv: 1 });
    K.mat(0xffffff, 'wood'); K.tube(Array.from({ length: 11 }, (_, i) => f(i / 10, 1, s)), 0.05, 5);
  }
  K.mat(0xc08c5c, 'wood'); for (const x of [-0.7, 0.2, 0.9]) K.box(x, 0.42, 0, 0.28, 0.05, 1.05, { b: 0.01 });
  K.beam([-1.2, 0.5, -0.2], [1.0, 0.55, 0.25], 0.05); K.box(1.1, 0.55, 0.27, 0.5, 0.03, 0.16, { b: 0 });
}
/** Carp streamer swimming downwind. */
function windsock(C, x, y, z, len, col) {
  const yaw = C.K.world(1, 0, 0).sub(C.K.world(0, 0, 0)), dir = Math.atan2(-yaw.z, yaw.x) + Math.PI - 0.3;
  const p = C.K.world(x, y, z), W = C.F2;
  W.M.identity(); W.NM.identity(); W.push(p.x, p.y, p.z, dir);
  W.mat(col, 'cloth'); W.phase = W.R();
  const n = 12, m = 10, base = W.n, R0 = len * 0.17;
  for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) {
    const u = i / n, a = (j / m) * TAU, r = R0 * (u < 0.25 ? 0.8 + u * 0.8 : 1 - (u - 0.25) * 0.75 + (u > 0.85 ? (u - 0.85) * 2 : 0));
    const flat = u > 0.7 ? 1 - (u - 0.7) * 2.5 : 1;
    W.sway = u * len * 0.1; W.fx = u * len;
    W.col(i === 0 ? 0xffd040 : i === 1 ? 0xffffff : i === 2 ? 0x303848 : (i + (j % 2)) % 2 && i < 10 ? mix(col, 0xffffff, 0.35) : col);
    W.v(0.3 + u * len, Math.cos(a) * r - u * 0.2, Math.sin(a) * r * flat, 0, Math.cos(a) * 0.4, Math.sin(a) >= 0 ? 1 : 0.9, u, j / m, 0.85 + 0.15 * Math.cos(a));
  }
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const q = base + i * (m + 1) + j; W.quad(q, q + 1, q + m + 2, q + m + 1); }
  W.sway = 0; W.pop();
  const K = C.K, M = K.M.clone(), N = K.NM.clone(); K.M.identity(); K.NM.identity(); K.push(p.x, p.y, p.z, dir);
  K.mat(PAL.rope, 'rope'); for (const s of [-1, 1]) K.rod([0, 0, 0], [0.3, s * R0 * 0.8, 0], 0.012, 0.012, 3);
  K.pop(); K.M.copy(M); K.NM.copy(N);
}

export function fisherHouse(C, b) {
  const { K } = C, hw = b.w / 2, hd = b.d / 2, F0 = 0.6, M = 3.5, H = 6.2;
  c.plinth(K, hw, hd, F0, { gap: 0.95, cols: STONES, col: STONES[0], cap: 0xf2f2ee });
  const W = (h, o) => windowUnit(K, h.x, h.y, h.w, h.h, { trim: WHITE, shutter: BLUE, louver: true, sw: 0.4, boxCol: BLUE, curtain: 0xcfe4fa, ...o });
  c.allSides(K, hw, hd, (w, i) => {
    const D = hole(0, 1.4, 1.5, 2.6), xs = i === 0 ? [-2.55, 2.55] : [-1.7, 1.7];
    const lo = xs.map((x) => hole(x, 2.15, 1.1, 1.4)), up = (i === 0 ? [-2.55, 0, 2.55] : xs).map((x) => (i === 0 && x === 0 ? hole(0, M + 1.2, 1.3, 2.2) : hole(x, M + 1.4, 1.0, 1.4)));
    K.mat(WHITE, 'plaster'); wall(K, -w, w, 0, M, i === 0 ? [D, ...lo] : lo); wall(K, -w, w, M, H, up, [0.9, 1, 0.78]);
    if (i === 0) {
      door(K, 0, 0.1, 1.5, 2.6, { col: BLUE, frame: WHITE, wall: WHITE, rise: 0.5 });
      for (const s of [-1, 1]) tileBand(K, s < 0 ? -w : 1.05, s < 0 ? -1.05 : w, F0 + 0.3, 0.3);
    } else tileBand(K, -w, w, F0 + 0.3, 0.3);
    lo.forEach((h, k) => W(h, { lit: i === 1 && k === 0, flowers: i === 0 ? PINK : null }));
    up.forEach((h, k) => (i === 0 && k === 1 ? windowUnit(K, h.x, h.y, h.w, h.h, { trim: BLUE, rows: 4, lit: true }) : W(h, { lit: k === 2, flowers: i === 0 ? [0x6aa8ff, 0xffffff] : null })));
    K.mat(0xe4ecf4, 'stone'); K.box(0, M, 0.06, w * 2 + 0.2, 0.2, 0.18, { skip: 'z' });
    K.mat(BLUE, 'plain', CFX.enamel); K.box(0, H - 0.15, 0.06, w * 2 + 0.2, 0.25, 0.16, { skip: 'z' });
  });
  const roof = { col: 0x3a78c8, alt: 0x5a98d8, trim: WHITE, under: 0xc8a07a, arch: 0.09, round: 0.1, tw: 0.46, step: 0.44, ridge: 0xe07a8a };
  const R = gableRoof(K, { hl: hw, hd, y: H, rise: 2.2, over: 0.7, gover: 0.5, flare: 0.2, ...roof });
  for (const i of [1, 3]) c.facade(K, i, hw, hd, () => { K.mat(WHITE, 'plaster'); gableFill(K, R, hd, H, hw); c.porthole(K, 0, H + 0.9, 0.4); });
  C.smoke.push(chimney(K, 2.6, -1.4, H, R.top + 1.0, 0.85, 0.85, { col: 0xe8e6e0, cols: STONES, cap: BLUE }));
  // wall dormer rising over the balcony
  K.push(0, 0, hd);
  const R2 = c.gableZ(K, { hl: 1.5, hd: 1.5, y: H + 0.3, rise: 1.6, over: 0.35, x0: -0.45, x1: hd, barge1: false, rafters: false, sagY: 0, flare: 0.2, ...roof, rr: 0.16 });
  K.mat(WHITE, 'plaster'); gableFill(K, R2, 1.5, H + 0.3, 0); K.box(0, H + 0.1, -1.5, 3.0, 0.5, 3.0, { b: 0 });
  K.mat(BLUE, 'plain', CFX.enamel); K.box(0, H + 0.05, 0.08, 3.3, 0.22, 0.2);
  c.porthole(K, 0, H + 0.85, 0.42, { lit: true, cross: WHITE });
  K.pop();
  K.mat(0xe4ecf4, 'stone'); for (const sx of [-1, 1]) for (const sz of [-1, 1]) K.box(sx * hw, (F0 + H) / 2, sz * hd, 0.36, H - F0, 0.36, { b: 0.05 });
  // fish weathervane
  K.mat(PAL.iron, 'plain', FX.gloss); K.rod([-2.6, R.top - 0.2, 0], [-2.6, R.top + 1.5, 0], 0.04, 0.03, 6);
  C.spin(-2.6, R.top + 1.8, 0, [0, 1, 0], 0.6, (S) => { S.push(0, 0, 0, 2.5); S.mat(0xe8a040, 'plain', FX.gloss); S.extrude(fishPts(1.0), -0.05, 0.05); S.pop(); }, 0.5);

  K.push(0, 0, hd);
  balcony(K, 0, M, 2.6, 1.0, NAVY);
  for (const s of [-1, 1]) pot(K, s * 0.95, M + 0.09, 0.6, 0.8, PINK, BLUE);
  // hanging fish sign
  K.mat(NAVY, 'plain', FX.gloss); K.rod([0, 3.4, 0.9], [0, 3.4, 1.0], 0.03, 0.03, 5);
  C.spin(0, 3.42, 0.9, [0, 0, 1], 2.0, (S) => {
    S.push(0, -0.32, 0);
    S.mat(0xf07a5a, 'plain', CFX.enamel); S.extrude(fishPts(0.4), -0.04, 0.04);
    S.mat(0xffffff); S.ball(0.25, 0.05, 0, 0.05, 0.05, 0.06, 6, 4);
    S.mat(PAL.rope, 'rope'); for (const s of [-0.15, 0.15]) S.rod([s, 0.1, 0], [s, 0.3, 0], 0.012, 0.012, 3);
    S.pop();
  }, 0.15);
  lifeRing(K, -1.4, 2.3, 0.15, 0.3);
  for (const s of [-1, 1]) c.awning(C, s * 2.6, 2.0, 3.3, 0.8, 0.35, 0xe07a8a, 0xffffff);
  // note on the door
  c.sign(C, 'GONE FISHING', 0, 1.45, -0.1, 0.8, 0.3, { bg: '#fff6dc', fg: '#24508e', f: 0, style: 'sans', shadow: null, px: 64 });
  K.pop();
  c.steps(K, hd, 2.2, 0xe8e8e4);
  // tackle by the door
  for (let i = 0; i < 3; i++) {
    const x = 3.5 + i * 0.18;
    K.mat(0xc8a060, 'wood'); K.tube(curve([[x, 0, hd + 0.9], [x + 0.05, 1.6, hd + 0.5], [x + 0.15, 3.0, hd + 0.15]], 6), (t) => 0.025 - t * 0.015, 4);
    K.mat(0x404858, 'plain', FX.gloss); K.ball(x, 0.6, hd + 0.82, 0.06, 0.06, 0.06, 6, 4);
  }
  C.put(2.5, hd + 0.7, 0.1, (P) => { crate(P.K, 0.7, 0xb08a60); P.K.mat(0x9ab8d0, 'plain', FX.gloss); for (let i = 0; i < 3; i++) { P.K.push(0, 0.74, -0.18 + i * 0.18, 0.2 * i, HP); P.K.extrude(fishPts(0.25), -0.03, 0.03); P.K.pop(); } P.circ(0, 0, 0.45); });
  C.put(-2.3, hd + 0.7, 0, (P) => { barrel(P.K, 0.9, 0x8a6a50); P.circ(0, 0, 0.35); });
  C.put(-3.3, hd + 0.7, 0, (P) => { P.K.mat(PAL.rope, 'rope'); for (let i = 0; i < 3; i++) c.hring(P.K, 0, 0.07 + i * 0.1, 0, 0.32 - i * 0.03, 0.06, 12, 5); buoy(P.K, 0, 0.5, 0, 0xf06a3a, 0.25); P.circ(0, 0, 0.4); });
  C.put(hw + 1.3, 0.8, HP + 0.15, (P) => { rowboat(P.K, 0xe07a8a); P.rect(0, 0, 1.6, 0.65); });
  c.facade(K, 3, hw, hd, () => net(C, 0, 3.4, 0.3, 2.0, 1.8));
  // windsock mast
  const mx = -hw - 1.0, mz = hd + 1.0;
  K.mat(0xc8a07a, 'wood'); K.cyl(mx, -0.2, mz, 0.09, 0.06, 7.4, 8); K.mat(PAL.brass, 'plain', FX.gloss); K.ball(mx, 7.25, mz, 0.14, 0.14, 0.14, 8, 6);
  windsock(C, mx, 6.7, mz, 2.8, 0xf0603a); windsock(C, mx, 5.6, mz, 2.3, 0x3a80e0); windsock(C, mx, 4.7, mz, 1.8, 0xf0a030);
  C.circ(mx, mz, 0.15);
  return 9;
}
