import { lerp, smooth } from '../../../../core.js';
import { FX, sag, curve } from '../../../town/kit.js';
import { coneRoof, lantern } from '../../../town/parts.js';
import { barrel, crate, bench } from '../../../town/props.js';
import { C, BLOOM, TAU, HP, lamp, bannerPole, pennants, urn, finial, balustrade, trough, drop } from './common.js';
import { footbridge } from './canals.js';
import { HARBOR_R } from '../../../../explore/areas/cerulean.js';

const CX = 292, CZ = -210, D = Math.PI / 180;
export const pol = (a, r) => [CX + Math.cos(a * D) * r, CZ + Math.sin(a * D) * r];
const outYaw = (a) => Math.atan2(Math.cos(a * D), Math.sin(a * D));
const arcN = (a0, a1, r) => Math.max(2, Math.ceil((Math.abs(a1 - a0) * D * r) / 1.5));

function band(K, a0, a1, r0, r1, y) {
  K.grid(arcN(a0, a1, r1), 1, (u, v) => { const [x, z] = pol(lerp(a0, a1, u), lerp(r0, r1, v)); return [x, y, z]; }, { su: Math.abs(a1 - a0) * D * r1, sv: r1 - r0 });
}
function wall(K, a0, a1, r, y0, y1, out = 1) {
  K.grid(arcN(a0, a1, r), 1, (u, v) => { const [x, z] = pol(lerp(a0, a1, u), r); return [x, lerp(y0, y1, v), z, lerp(0.75, 1, v)]; }, { flip: out > 0, su: Math.abs(a1 - a0) * D * r, sv: y1 - y0 });
}
function arcBlock(K, a0, a1, r0, r1, y0, y1) {
  band(K, a0, a1, r0, r1, y1); wall(K, a0, a1, r1, y0, y1, 1); wall(K, a0, a1, r0, y0, y1, -1);
  for (const [a, sg] of [[a0, -1], [a1, 1]]) {
    const [x0, z0] = pol(a, r0), [x1, z1] = pol(a, r1), t = a * D;
    K.face([[x0, y0, z0], [x1, y0, z1], [x1, y1, z1], [x0, y1, z0]], [-Math.sin(t) * sg, 0, Math.cos(t) * sg], 0.9);
  }
}
const arcS = (a0, a1, r) => {
  const rf = typeof r === 'function' ? r : () => r, n = arcN(a0, a1, rf(a0)), L = Math.abs(a1 - a0) * D * rf((a0 + a1) / 2);
  return Array.from({ length: n + 1 }, (_, i) => { const a = lerp(a0, a1, i / n), t = a * D, [x, z] = pol(a, rf(a)); return { x, z, tx: -Math.sin(t), tz: Math.cos(t), s: (L * i) / n, a }; });
};

/** Open gazebo with a blue tiled roof. Openings face local ±Z. */
export function gazebo(K, r = 2.6, h = 3.2, colr = C.blue, { floor = true, wide = 0 } = {}) {
  const y = floor ? 0.5 : 0;
  if (floor) {
    K.mat(C.stone, 'masonry'); K.lathe(0, -3, 0, [[r + 0.5, 0, 0.7], [r + 0.5, 3.36]], 8, { a0: Math.PI / 8 });
    K.mat(C.marble, 'stone'); K.lathe(0, 0.36, 0, [[r + 0.6, 0], [r + 0.6, 0.14], [0, 0.14]], 8, { a0: Math.PI / 8 });
  }
  // `wide` spreads the columns beside the openings
  const col = (i) => (i / 8) * TAU + Math.PI / 8 + [-0.4, -1, 1, 0.4][i % 4] * wide;
  for (let i = 0; i < 8; i++) {
    const a = col(i), x = Math.cos(a) * r, z = Math.sin(a) * r;
    K.mat(C.marble, 'plain'); K.lathe(x, y, z, [[0.22, 0], [0.2, 0.2], [0.14, 0.3], [0.12, h - 0.3], [0.2, h - 0.15], [0.22, h]], 8);
    K.mat(C.gold, 'plain', FX.gloss); K.lathe(x, y + h - 0.45, z, [[0.15, 0], [0.15, 0.1]], 8);
    const b = col(i + 1), x2 = Math.cos(b) * r, z2 = Math.sin(b) * r;
    // scalloped valance
    K.mat(C.marble, 'plain');
    K.tube(Array.from({ length: 7 }, (_, k) => { const t = k / 6; return [lerp(x, x2, t), y + h - 0.7 + Math.sin(t * Math.PI) * 0.6, lerp(z, z2, t)]; }), 0.06, 5);
    if (i !== 1 && i !== 5) {
      K.beam([x, y + 0.8, z], [x2, y + 0.8, z2], 0.16, 0.1, { b: 0.02 });
      for (let k = 1; k < 5; k++) K.cyl(lerp(x, x2, k / 5), y, lerp(z, z2, k / 5), 0.05, 0.05, 0.8, 5, { top: false });
    }
  }
  const top = y + h;
  K.mat(C.marble, 'stone'); K.lathe(0, top, 0, [[0, 0, 0.7], [r + 0.3, 0], [r + 0.35, 0.4], [r + 0.2, 0.45]], 8, { a0: Math.PI / 8 });
  K.mat(C.blue, 'plain', FX.gloss); K.lathe(0, top + 0.12, 0, [[r + 0.34, 0], [r + 0.36, 0.16]], 8, { a0: Math.PI / 8 });
  coneRoof(K, 0, top + 0.5, 0, r + 0.9, 2.8, { seg: 8, flat: true, a0: Math.PI / 8, col: colr, alt: 0x4a9ad8, flare: 0.6, tw: 0.7, step: 0.5, lite: true, under: 0xe8dcc8 });
  lantern(K, 0, top - 0.8, 0, 1.4, C.navy);
  K.mat(C.navy); K.rod([0, top - 0.5, 0], [0, top + 0.1, 0], 0.02, 0.02, 4);
}

/** Slim beacon tower on the far bank. */
function tower(X, K, x, z, ry) {
  const y = X.h(x, z);
  K.push(x, y, z, ry);
  K.mat(C.stone, 'masonry'); K.lathe(0, -3, 0, [[3.4, 0, 0.7], [3.2, 4.2], [3.4, 4.3], [3.4, 4.6], [0, 4.6]], 20);
  const rr = (h) => lerp(2.4, 1.8, h / 11);
  K.mat(C.white, 'plaster'); K.lathe(0, 1.6, 0, [[rr(0), 0, 0.85], [rr(5), 5], [rr(11), 11, 0.85]], 20);
  K.mat(C.blue, 'plaster'); for (const [a, b] of [[3.0, 4.4], [7.4, 8.8]]) K.lathe(0, 1.6, 0, [[rr(a) + 0.03, a], [rr(b) + 0.03, b]], 20);
  for (let i = 0; i < 4; i++) {
    K.push(0, 7.5, 0, i * HP + 0.4); K.push(0, 0, rr(5.9) - 0.05);
    K.mat(C.gold, 'plain', FX.gloss); K.torus(0, 0, 0.05, 0.42, 0.08, 14, 5);
    K.mat(0x30507a, 'plain', FX.gloss); K.ball(0, 0, 0, 0.4, 0.4, 0.08, 10, 6); K.pop(); K.pop();
  }
  K.mat(C.marble, 'stone'); K.box(0, 2.8, 2.3, 1.7, 2.6, 0.4, { b: 0.05 });
  K.mat(C.blueDeep, 'planks'); K.box(0, 2.7, 2.45, 1.2, 2.2, 0.2, { b: 0.04 });
  K.mat(C.marble, 'stone'); K.lathe(0, 12.2, 0, [[1.75, 0, 0.7], [2.6, 0.5], [2.6, 0.8], [0, 0.8]], 20);
  K.mat(C.navy, 'plain', FX.gloss);
  for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU; K.cyl(Math.cos(a) * 2.45, 13, Math.sin(a) * 2.45, 0.04, 0.04, 0.9, 4, { top: false }); }
  K.push(0, 13.9, 0, 0, HP); K.torus(0, 0, 0, 2.45, 0.05, 32, 4); K.pop();
  K.mat(0xc88a40, 'plain', FX.glow); K.cyl(0, 13, 0, 1.1, 1.1, 2, 12, { top: false });
  K.mat(C.navy); for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; K.cyl(Math.cos(a) * 1.15, 13, Math.sin(a) * 1.15, 0.06, 0.06, 2, 4, { top: false }); }
  coneRoof(K, 0, 15.1, 0, 1.8, 2.6, { col: C.blue, alt: 0x4a9ad8, flare: 0.5, tw: 0.7, step: 0.55, lite: true });
  K.mat(C.navy); K.rod([0, 18, 0], [0, 20.5, 0], 0.05, 0.04, 5);
  K.pop();
  X.cloth.flag(x, y + 20, z, 2.8, 1.0, C.pink);
  X.take(x, z, 6);
}

function piling(K, x, z, y0, y1, r = 0.15) {
  K.mat(K.vary(0x8a6040, 0.08), 'wood'); K.lathe(x, 0, z, [[r, y0, 0.5], [r, -0.7, 0.6], [r, -0.4, 0.95], [r * 0.95, y1, 1.05], [0, y1 + 0.03]], 8);
}

/** Wooden pier running along +Z from (x,z). */
function pier(K, x, z, ry, len, y, hw = 1.3) {
  K.push(x, 0, z, ry);
  const n = Math.round(len / 0.4);
  for (let i = 0; i < n; i++) { K.mat(K.vary(K.pick([0xc4925e, 0xb07c4c, 0xd2a470]), 0.08), 'wood'); K.box(K.rnd(-0.03, 0.03), y - 0.06, (i + 0.5) * (len / n), hw * 2, 0.12, len / n - 0.03, { b: 0, skip: 'y' }); }
  K.mat(0x7a5034, 'wood'); for (const s of [-1, 1]) K.box(s * (hw - 0.2), y - 0.25, len / 2, 0.18, 0.28, len, { b: 0 });
  K.mat(C.stone, 'masonry'); K.box(0, y - 0.8, -0.6, hw * 2 + 0.6, 1.6, 1.4, { b: 0.06 });
  const bays = Math.round(len / 3);
  for (let i = 0; i <= bays; i++) {
    const b = (i / bays) * len;
    for (const s of [-1, 1]) {
      const tall = i === bays || i === 1;
      piling(K, s * (hw + 0.1), b, -5, y + (tall ? 2.6 : 0.9), tall ? 0.18 : 0.14);
      if (tall) { K.mat(C.navy); K.tube(curve([[s * (hw + 0.1), y + 2.4, b], [s * (hw - 0.2), y + 2.8, b], [s * (hw - 0.5), y + 2.6, b]], 6), 0.03, 4); lantern(K, s * (hw - 0.5), y + 2.3, b, 1.2, C.navy); }
      if (i < bays && s < 0) { K.mat(0xdcc08a, 'rope'); K.tube(sag([s * (hw + 0.1), y + 0.8, b], [s * (hw + 0.1), y + 0.8, b + len / bays], 0.3, 8), 0.03, 4); }
    }
  }
  K.push(-0.7, y, len - 1.2, 0.3); crate(K, 0.8); K.pop(); K.push(-0.8, y, len - 2.2); barrel(K, 0.9); K.pop();
  K.pop();
}

/** Striped parasol over a café table. */
export function parasol(K, colr) {
  K.mat(C.navy, 'plain', FX.gloss); K.cyl(0, 0, 0, 0.25, 0.05, 0.1, 8); K.cyl(0, 0, 0, 0.04, 0.04, 2.6, 6);
  K.mat(C.white, 'plain'); K.cyl(0, 0.72, 0, 0.6, 0.6, 0.05, 14, { bottom: true });
  K.mat(colr, 'cloth');
  K.cells(10, 2, (u, v) => { const a = u * TAU, r = 1.5 * (1 - v) + 0.02; return [Math.cos(a) * r, 2.15 + v * 0.5 + Math.sin(v * Math.PI) * 0.08, Math.sin(a) * r]; }, (i) => (i % 2 ? C.white : colr), { two: true, flip: true });
  K.cells(10, 1, (u, v) => { const a = u * TAU; return [Math.cos(a) * 1.52, 1.98 + v * 0.17, Math.sin(a) * 1.52]; }, (i) => (i % 2 ? C.white : colr), { two: true });
  finial(K, 0, 2.62, 0, 0.6);
  for (const s of [-1, 1]) {
    K.push(s * 1.0, 0, 0, -s * HP);
    K.mat(C.navy); for (const [a, b] of [[-0.2, -0.2], [0.2, -0.2], [-0.2, 0.2], [0.2, 0.2]]) K.cyl(a, 0, b, 0.025, 0.025, 0.45, 4, { top: false });
    K.mat(colr, 'wood'); K.box(0, 0.46, 0, 0.48, 0.06, 0.48, { b: 0.02 }); K.rbox(0, 0.75, -0.24, 0.48, 0.4, 0.05, -0.15, 0, 0, { b: 0.02 });
    K.pop();
  }
}

export const HARBOR = { A0: -40, A1: 112, Q0: 27.8, R0: 32.0, WY: 0.36 };

export function buildHarbor(X) {
  const { A0, A1, Q0, R0, WY } = HARBOR, Q1 = R0 - 0.45, QY = 0.05, LIPY = 0.56;
  const SA = 49.5, SW = 5;
  // outer bank: as wide as the ground allows, bulging into a basin toward the lake
  const raw = [];
  for (let a = A0 - 10; a <= A1 + 10; a++) {
    let r = R0 + 5; while (r < R0 + 8 && X.h(...pol(a, r + 0.5)) < WY - 0.08) r += 0.25;
    raw.push(r);
  }
  const tab = raw.map((_, i) => { let m = 0; for (let k = -8; k <= 8; k++) { let lo = 99; for (let j = -6; j <= 6; j++) lo = Math.min(lo, raw[Math.max(0, Math.min(raw.length - 1, i + k + j))]); m += lo; } return m / 17; });
  const bridges = [[-7, 'stone'], [80, 'red']];
  const outer = (a) => {
    const f = Math.max(0, Math.min(tab.length - 1.001, a - A0 + 10)), i = Math.floor(f);
    const r = lerp(lerp(tab[i], tab[i + 1], f - i), 46.3, smooth(35, 45, a) * smooth(64, 54, a));
    const e = Math.min(1, Math.max(0, Math.min(a - A0, A1 - a)) / 6); // rounded ends
    // fixed at the bridges, where the side trails cross
    const pin = Math.max(...bridges.map(([b]) => smooth(16, 6, Math.abs(a - b))));
    return R0 + (lerp(r, HARBOR_R, pin) - R0) * (0.25 + 0.75 * Math.sqrt(1 - (1 - e) ** 2));
  };
  const nearB = (a, m) => bridges.some(([b]) => Math.abs(a - b) < m);
  const entries = [-7, 31, 93];
  const nearE = (a, m) => entries.some((e) => Math.abs(a - e) < m);
  HARBOR.entries = entries.map((a) => pol(a, Q0 + 0.5));

  // ---- promenade paving ----
  X.paving.grid(120, 2, (u, v) => {
    const a = lerp(A0 - 3, A1 + 3, u), r = lerp(Q0, Q1 + 0.05, v), [x, z] = pol(a, r), hw = (Q1 - Q0) / 2;
    return [[x, QY, z], [a * D * 30, (v * 2 - 1) * hw, hw, 0]];
  });

  // ---- grand canal water ----
  const S = [], M = 160;
  for (let i = 0; i <= M; i++) {
    const a = lerp(A0, A1, i / M), t = a * D, ro = outer(a), [x, z] = pol(a, (R0 + ro) / 2);
    S.push({ x, z, y: WY, nx: Math.cos(t), nz: Math.sin(t), w: (ro - R0) / 2, s: (a - A0) * D * 35, a });
  }
  X.water.ribbon(S, { speed: 0.3, petals: 0.6, depth: 0.95 });

  X.chunk((Cc) => {
    const { K } = Cc;
    // curb along the inner edge of the promenade
    K.mat(C.stone2, 'stone'); wall(K, A0 - 3, A1 + 3, Q0, -0.3, QY, -1);
    for (const a of [A0 - 3, A1 + 3]) { const [x, z] = pol(a, (Q0 + Q1) / 2); K.push(x, 0, z, -a * D); K.box(0, -0.13, 0, Q1 - Q0, 0.34, 0.1, { b: 0 }); K.pop(); }
    for (let a = A0 - 3; a <= A1 + 3; a += 2.5) { const [x, z] = pol(a, (Q0 + Q1) / 2); Cc.mow(x, z, 2.6, 1.2, -a * D); X.take(x, z, 2.3); }

    // quay wall, broken at the bridges
    const cuts = [A0 - 0.8, ...bridges.flatMap(([b]) => [b - 2.7, b + 2.7]), A1 + 0.8];
    for (let i = 0; i < cuts.length; i += 2) {
      K.mat(C.stone, 'masonry'); arcBlock(K, cuts[i], cuts[i + 1], Q1, R0, -1, LIPY - 0.12);
      K.mat(C.blue, 'plain', FX.gloss); wall(K, cuts[i], cuts[i + 1], Q1 - 0.01, 0.22, 0.34, -1);
      K.mat(C.marble, 'stone'); arcBlock(K, cuts[i] - 0.05, cuts[i + 1] + 0.05, Q1 - 0.08, R0 + 0.08, LIPY - 0.12, LIPY);
    }
    for (const [b] of bridges) { K.mat(C.stone, 'masonry'); arcBlock(K, b - 2.8, b + 2.8, Q1, R0, -1, WY + 0.05); }

    // outer wall
    for (const sg of [S.filter((p) => p.a <= SA - SW), S.filter((p) => p.a >= SA + SW)]) {
      const pth = sg.map((p) => { const [x, z] = pol(p.a, outer(p.a) + 0.3); return [x, WY, z]; });
      K.mat(C.stone, 'masonry'); K.sweep(pth, [[-0.3, -4, 0.7], [0.3, -4, 0.7], [0.3, 0.25], [-0.3, 0.25]]);
      K.mat(C.marble, 'stone'); K.sweep(pth, [[-0.4, 0.23, 0.85], [0.4, 0.23, 0.85], [0.4, 0.4], [-0.4, 0.4]]);
    }
    for (const a of [A0 - 0.5, A1 + 0.5]) {
      const ro = outer(a), [x, z] = pol(a, (R0 + ro) / 2);
      K.push(x, 0, z, -a * D); K.mat(C.stone, 'masonry'); K.box(0, -0.7, 0, ro - R0 + 1.2, 2.6, 0.6, { b: 0 }); K.mat(C.marble, 'stone'); K.box(0, 0.68, 0, ro - R0 + 1.4, 0.18, 0.8, { b: 0.04 }); K.pop();
    }

    // weir spilling into the lake
    {
      const ro = outer(SA), [x, z] = pol(SA, ro), wdt = 2 * SW * D * ro + 0.8;
      K.push(x, 0, z, -SA * D); K.mat(C.stone, 'masonry'); K.box(0.3, -2, 0, 0.6, 4.68, wdt, { b: 0 });
      for (const s of [-1, 1]) {
        K.mat(C.marble2, 'stone'); K.box(0.3, -0.5, s * (wdt / 2 + 0.2), 1.1, 4.4, 1.1, { b: 0.06 });
        K.mat(C.marble, 'stone'); K.box(0.3, 1.75, s * (wdt / 2 + 0.2), 1.3, 0.16, 1.3, { b: 0.04 });
        urn(K, 0.3, 1.83, s * (wdt / 2 + 0.2), 1.3, BLOOM[0]);
      }
      K.pop();
      const dx = Math.cos(SA * D), dz = Math.sin(SA * D), [lx, lz] = pol(SA, ro + 0.6), wy = X.G.WATER_Y;
      X.water.spill(lx - dx * 0.5, WY + 0.01, lz - dz * 0.5, dx, dz, wdt - 0.6, WY - wy + 0.1, 1.2, { nu: 12 });
      for (let i = -2; i <= 2; i++) {
        const px = lx + dx * 0.9 - dz * i * 1.6, pz = lz + dz * 0.9 + dx * i * 1.6;
        X.water.mist(px, wy + 0.15, pz, 3, 0.7, { spread: 0.7, rise: 0.3, alpha: 0.7, puff: true });
        X.water.drops(px, wy, pz, 8, { spread: 0.7, up: 2.4, out: 1, dir: [dx, dz] });
      }
      X.water.mist(lx + dx, wy + 0.6, lz + dz, 6, 1.8, { spread: 3, rise: 1.5, alpha: 0.16 });
    }

    // collision along the quay edge
    const gap = (1.5 / R0) / D;
    const edges = [A0 - 1, ...bridges.flatMap(([b]) => [b - gap, b + gap]), A1 + 1];
    for (let i = 0; i < edges.length; i += 2) {
      const n = Math.ceil((edges[i + 1] - edges[i]) / 2), st = (edges[i + 1] - edges[i]) / n;
      for (let j = 0; j < n; j++) { const m = edges[i] + (j + 0.5) * st, [x, z] = pol(m, R0 + 0.1); X.area.rect(x, z, 0.55, (st * D * R0) / 2, -m * D); }
    }
    for (let a = A0; a <= A1; a += 4) { const ro = outer(a), [x, z] = pol(a, (R0 + ro) / 2); X.take(x, z, (ro - R0) / 2 + 1.2); Cc.mow(x, z, (ro - R0) / 2 + 0.8, 2.2, -a * D); }

    // bridges to belvederes on the far bank
    for (const [a, style] of bridges) {
      const ro = outer(a), r0 = Q1 - 1.6, r1 = ro + 2.2, rc = (r0 + r1) / 2, half = (r1 - r0) / 2, [x, z] = pol(a, rc), ry = outYaw(a);
      const LY = Math.max(0.8, X.h(...pol(a, r1 + 5)) + 0.1), LR = 3.4, [lx, lz] = pol(a, r1 + LR - 0.6);
      footbridge(X, Cc, x, z, ry, { half, hw: 1.5, top: 1.9, style, ends: [QY, LY], arch: Math.min(0.75, (ro - R0) / 2 / half), under: WY - 0.1 });
      X.decks[X.decks.length - 1].open = true;
      K.mat(C.stone, 'masonry'); K.lathe(lx, LY - 4, lz, [[LR, 0, 0.7], [LR, 3.9]], 24);
      K.mat(C.marble, 'stone'); K.lathe(lx, LY - 0.12, lz, [[LR + 0.1, 0], [LR + 0.1, 0.12], [0, 0.12]], 24);
      K.mat(0x5a90c4, 'stone'); K.lathe(lx, LY + 0.01, lz, [[2.3, 0], [2.0, 0]], 24);
      // open on both sides: the side trails pass through
      const back = Math.atan2(CZ - lz, CX - lx);
      for (const side of [0, Math.PI]) {
        const ring = [];
        for (let i = 0; i <= 8; i++) { const t = back + side + 0.55 + (i / 8) * (Math.PI - 1.1); ring.push({ x: lx + Math.cos(t) * (LR - 0.2), z: lz + Math.sin(t) * (LR - 0.2), tx: -Math.sin(t), tz: Math.cos(t), s: i * 0.82 }); }
        balustrade(K, ring, LY, { every: 3.3 });
        for (let i = 0; i < 8; i++) {
          const p = ring[i], q = ring[i + 1];
          X.area.rect((p.x + q.x) / 2, (p.z + q.z) / 2, 0.18, Math.hypot(q.x - p.x, q.z - p.z) / 2 + 0.1, Math.atan2(q.x - p.x, q.z - p.z));
        }
      }
      K.push(lx, LY, lz, ry); gazebo(K, 2.9, 3.3, C.blue, { floor: false, wide: 0.16 }); K.pop();
      X.deck({ cx: lx, cz: lz, r: LR - 0.3, y: LY, open: true });
      // steps down to the trail
      const s0 = 2.6, s1 = 5.6, g = X.h(...pol(a, r1 + LR - 0.6 + s1)), N = 4, run = (s1 - 3.1) / N;
      K.push(lx, 0, lz, ry);
      for (let i = 0; i < N; i++) {
        const top = lerp(LY, g, (i + 1) / (N + 1)), b = 3.1 + (i + 0.5) * run;
        K.mat(i % 2 ? C.marble2 : C.stone, 'stone'); K.box(0, top - 1, b, 3.0, 2, run + 0.02, { b: 0.03, ao: 0.2 });
      }
      K.mat(C.marble, 'stone'); K.box(0, LY - 0.06, 2.9, 3.0, 0.12, 0.5, { b: 0 });
      for (const sx of [-1, 1]) {
        K.mat(C.stone, 'masonry'); K.beam([sx * 1.72, LY - 0.5, 2.7], [sx * 1.72, g - 0.6, s1], 0.44, 1.6, { b: 0.04 });
        K.mat(C.marble2, 'stone'); K.box(sx * 1.8, g + 0.3, s1, 0.6, 1.6, 0.6, { b: 0.05, ao: 0.2 });
        K.mat(C.marble, 'stone'); K.box(sx * 1.8, g + 1.15, s1, 0.72, 0.12, 0.72, { b: 0.03 });
        urn(K, sx * 1.8, g + 1.21, s1, 0.8, BLOOM[sx > 0 ? 0 : 1]);
      }
      K.pop();
      const c = Math.cos(ry), sn = Math.sin(ry), W = (u, v) => [lx + u * c + v * sn, lz - u * sn + v * c];
      for (const sx of [-1, 1]) X.area.rect(...W(sx * 1.8, 4.2), 0.25, 1.7, ry);
      const [mx, mz] = W(0, (s0 + s1) / 2);
      X.deck({ x: mx, z: mz, c, s: sn, hw: 1.6, half: (s1 - s0) / 2, open: true, Y: (b) => lerp(LY, g, Math.max(0, Math.min(1, (b + (s0 + s1) / 2 - 3.0) / (s1 - 3.0)))) });
      X.take(lx, lz, LR + 2.5); X.take(...W(0, 5), 3); Cc.mow(...W(0, 4.3), 2.2, 1.8, ry);
    }

    // far-bank balustrade
    for (const [b0, b1] of [[A0 + 6, -12], [-2, 36], [85, A1 - 6]]) balustrade(K, arcS(b0, b1, (a) => outer(a) + 0.3), WY + 0.4, { lite: true, h: 0.7, every: 5 });
  }, 450);

  // ---- quay furniture ----
  X.chunk((Cc) => {
    const { K } = Cc;
    let k = 0, prev = null;
    for (let a = A0 + 3; a <= A1 - 2; a += 10.5, k++) {
      if (nearB(a, 5)) { prev = null; continue; }
      const [x, z] = pol(a, R0 - 0.22), ry = outYaw(a) + Math.PI;
      X.in(K, x, 0, z, ry, () => {
        K.mat(C.marble2, 'stone'); K.box(0, 0.35, 0, 0.75, 0.9, 0.75, { b: 0.05 });
        X.in(K, 0, 0.75, 0, 0, () => { if (k % 3 === 1) bannerPole(X, K, k % 2 ? 0 : 1, 4.6); else lamp(K, { flowers: k % 3 === 0 ? BLOOM[k % 4] : null }); });
      });
      X.area.circ(x, z, 0.4);
      const cur = [x, 4.0, z];
      if (prev && k % 2 === 0 && a > 20 && a < 75) pennants(X, K, prev, cur, 0.6, 9);
      prev = cur;
      const b = a + 5.2;
      if (b > A1 - 2 || nearB(b, 6)) continue;
      const [mx, mz] = pol(b, R0 - 0.22);
      K.mat(C.navy, 'plain', FX.gloss); K.lathe(mx, LIPY, mz, [[0.13, 0], [0.09, 0.22], [0.15, 0.28], [0, 0.34]], 8);
      if (nearE(b, 6)) continue;
      const [bx, bz] = pol(b, Q0 + 0.55), out = outYaw(b);
      if (X.G.buildingDist(bx, bz) < 1.8) continue;
      K.push(bx, QY, bz, out);
      if (k % 2 === 0) bench(K, 0xc89060); else trough(K, 2.0, BLOOM[k % 4]);
      K.pop(); X.area.rect(bx, bz, 1, 0.35, out);
    }
    // café corner facing the basin
    for (const [a, colr] of [[42, C.blue], [56, C.rose]]) {
      const [x, z] = pol(a, Q0 - 1.6);
      K.mat(C.stone, 'masonry'); K.lathe(x, -0.2, z, [[2.3, 0], [2.3, 0.24], [0, 0.24]], 20);
      K.push(x, 0.04, z, outYaw(a)); parasol(K, colr); K.pop();
      X.area.circ(x, z, 1.2); X.take(x, z, 2.6); Cc.mow(x, z, 2.2, 2.2);
    }
    // gateway piers at the ends of the promenade
    for (const a of [A0 - 3.5, A1 + 3.5]) for (const r of [Q0 - 0.2, Q1]) {
      const [x, z] = pol(a, r);
      K.mat(C.marble2, 'stone'); K.box(x, 0.6, z, 0.8, 1.8, 0.8, { b: 0.06, ao: 0.2 });
      K.mat(C.marble, 'stone'); K.box(x, 1.55, z, 1.0, 0.16, 1.0, { b: 0.04 });
      drop(K, x, 2.05, z, 0.3, C.sky, FX.gloss);
      X.area.circ(x, z, 0.5); X.take(x, z, 1);
    }
  }, 220);

  X.chunk((Cc) => {
    const { K } = Cc;
    const [tx, tz] = pol(14, 54); tower(X, K, tx, tz, outYaw(14) + Math.PI);
    // shore piers
    const shore = (x, z, dx, dz, len) => {
      let d = 0; while (d < 40 && X.G.waterDist(x + dx * d, z + dz * d) > 1.5) d += 0.5;
      const px = x + dx * d, pz = z + dz * d, y = Math.max(0.0, X.h(px, pz) + 0.15);
      pier(K, px, pz, Math.atan2(dx, dz), len, y); X.take(px, pz, 4);
      return (f, o) => [px + dx * f - dz * o, pz + dz * f + dx * o];
    };
    const wy = X.G.WATER_Y + 0.05, F = X.fleet;
    const p1 = shore(...pol(33, 44), Math.cos(33 * D), Math.sin(33 * D), 13);
    const [ax, az] = p1(9, -2.6); F.add('row', ax, wy, az, outYaw(33) + 0.1, C.aqua);
    const [bx, bz] = p1(8, 2.7); F.add('gondola', bx, wy, bz, outYaw(33) + Math.PI, C.rose);
    const p2 = shore(305, -158, 1, 0, 12);
    X.area.rect(...p2(1, 0), 1.5, 2.3, HP);
    const [cx, cz] = p2(8, 2.6); F.add('swan', cx, wy, cz, HP);
    const [ex, ez] = p2(9, -2.6); F.add('row', ex, wy, ez, -HP, C.gold);
    const p3 = shore(...pol(68, 42), Math.cos(68 * D), Math.sin(68 * D), 10);
    const [gx, gz] = p3(7, -2.6); F.add('swan', gx, wy, gz, outYaw(68));
  }, 600);

  // ---- boats ----
  const F = X.fleet, along = (a) => Math.atan2(-Math.sin(a * D), Math.cos(a * D));
  const put = (kind, a, off, flip, colr, s = 1) => { const [x, z] = pol(a, off < 0 ? outer(a) + off : R0 + off); F.add(kind, x, WY + 0.02, z, along(a) + (flip ? Math.PI : 0) + 0.06, colr, s); };
  put('gondola', -25, 1.5, 0, C.blue, 0.9); put('row', -17, -1.4, 1, C.rose);
  put('gondola', 5, 1.5, 1, C.rose, 0.9); put('row', 15, -1.4, 0, C.aqua); put('swan', 25, 1.6, 0); put('row', 31, -1.5, 1, C.gold);
  put('gondola', 44, 4.5, 0, C.aqua); put('gondola', 55, 8.5, 1, C.blue); put('swan', 49, 10, 1); put('row', 62, 1.4, 0, C.blue); put('row', 70, -1.4, 1, C.rose);
  put('gondola', 93, 1.5, 1, 0x7a68c8, 0.9); put('swan', 102, -1.6, 0);
  const wy = X.G.WATER_Y + 0.05;
  F.add('sail', 352, wy, -156, 2.3, C.blue, 0.9); F.add('gondola', 338, wy, -160, 0, C.rose, 1, [6, 1.0]);
  F.add('sail', 410, wy, -205, 0, C.blue, 1.3, [14, 1.6]); F.add('sail', 425, wy, -172, 2.8, C.aqua, 1.2); F.add('sail', 400, wy, -232, -0.5, C.rose, 1.1);
  F.add('buoy', 352, wy, -170, 0, 0xe8503a); F.add('buoy', 346, wy, -146, 0, 0xf2b83a);
  for (let i = 0; i < 18; i++) { const a = A0 + 7 + X.R() * (A1 - A0 - 14); if (nearB(a, 6) || Math.abs(a - SA) < 8) continue; const [x, z] = pol(a, outer(a) - 1.0); X.add('lily', x, z, 0.9 + X.R() * 0.4, { y: WY }); }
  for (const a of [-22, 10, 50, 98]) { const [x, z] = pol(a, (R0 + outer(a)) / 2); for (let i = 0; i < 3; i++) X.water.koi(x, WY, z, along(a) + i * 0.3, 3, 1.2); }
  HARBOR.outer = outer;
}
