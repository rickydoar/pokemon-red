import { FX, mul, mix, curve, sag, archPts, circlePts } from '../../../town/kit.js';
import { PAL, bush, tuft, flower, lantern, coneRoof } from '../../../town/parts.js';
import { barrel, crate, clothPanel, bench } from '../../../town/props.js';
import { TAU, HP, COL, qn } from './util.js';

// Props authored at the origin of K, facing +Z.

export const BEDS = [
  [0xff5a6e, 0xff9aa8, 0xfff4e0], [0xffc93a, 0xfff6dc, 0xff8a3a], [0xb48cff, 0xff8ac0, 0xfff4f0],
  [0x6aa8ff, 0xfff8e8, 0xffd84a], [0xff7a3a, 0xffd040, 0xe8402e], [0xffffff, 0xfff0c0, 0xffe070],
];

/** Twin-armed garden lamp in Viridian green. */
export function cityLamp(K, flowers) {
  const m = COL.iron;
  K.mat(m, 'plain', FX.gloss);
  K.lathe(0, -0.2, 0, [[0.26, 0], [0.26, 0.36], [0.19, 0.46], [0.16, 0.85], [0.11, 0.95], [0.13, 1.03], [0.08, 1.14], [0.065, 3.5], [0.1, 3.58], [0.05, 3.7], [0, 3.95]], 10);
  K.mat(COL.gold, 'plain', FX.gloss);
  for (const y of [0.83, 2.7]) K.lathe(0, y, 0, [[0.08, 0], [0.14 - y * 0.01, 0.05], [0.08, 0.1]], 10);
  K.ball(0, 3.72, 0, 0.09, 0.09, 0.09, 8, 5);
  for (const s of [-1, 1]) {
    K.mat(m, 'plain', FX.gloss);
    K.tube(curve([[0, 2.75, 0], [s * 0.25, 3.05, 0], [s * 0.5, 3.25, 0], [s * 0.72, 3.22, 0], [s * 0.78, 3.08, 0]], 8), 0.032, 5);
    K.tube(curve([[0, 3.2, 0], [s * 0.18, 3.3, 0], [s * 0.3, 3.12, 0]], 4), 0.02, 4);
    lantern(K, s * 0.78, 2.78, 0, 1.35, m);
  }
  if (flowers) {
    K.mat(0x9a6a40, 'thatch'); K.lathe(0, 1.85, 0.36, [[0, 0], [0.14, 0.06], [0.22, 0.22]], 10);
    K.mat(m, 'plain', FX.gloss); K.rod([0, 2.5, 0], [0, 2.5, 0.36], 0.025, 0.025, 4);
    for (let i = 0; i < 3; i++) { const a = i * 2.09; K.rod([0, 2.5, 0.36], [Math.cos(a) * 0.18, 2.07, 0.36 + Math.sin(a) * 0.18], 0.01, 0.01, 3, { top: false }); }
    bush(K, 0, 2.12, 0.36, 0.26, { flowers, nf: 8, n: 3 });
  }
}

/** Stone urn planter. Returns the soil height. */
export function urn(K, s = 1, col = COL.stone) {
  K.push(0, 0, 0, 0, 0, 0, s);
  K.mat(col, 'stone');
  K.box(0, 0.05, 0, 0.7, 0.3, 0.7, { b: 0.04, ao: 0.3 });
  K.lathe(0, 0.2, 0, [[0.28, 0, 0.8], [0.26, 0.08], [0.14, 0.16, 0.8], [0.13, 0.3], [0.3, 0.4], [0.44, 0.62], [0.5, 0.66], [0.5, 0.74, 1.1], [0.42, 0.75], [0.4, 0.68, 0.6], [0, 0.68, 0.5]], 14);
  K.pop();
  return 0.88 * s;
}

/** Raised stone kerb around a circle. */
export function kerbRing(K, r, h = 0.35, col = COL.stone) {
  const n = Math.max(8, Math.round((r * TAU) / 0.6));
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU; K.mat(K.vary(col, 0.07), 'stone');
    K.rbox(Math.cos(a) * r, h / 2 - 0.1, Math.sin(a) * r, (r * TAU) / n - 0.03, h + 0.2, 0.3, 0, -a + HP, 0, { b: 0.05, ao: 0.3, skip: 'y' });
  }
}

/** Cheap mass of blooms on a leafy mound. */
export function bloomMound(K, x, y, z, rx, ry, rz, pal, n) {
  K.mat(K.vary(mix(PAL.leaf, PAL.leafDark, 0.3), 0.1), 'leaf', FX.leaf);
  tuft(K, x, y, z, rx, ry, rz, qn(10 + rx * 14));
  K.sway = 0.03; K.phase = K.R();
  const cnt = qn(n);
  for (let i = 0; i < cnt; i++) {
    const e = 0.25 + Math.asin(1 - (i + 0.5) / cnt) * 0.85, a = i * 2.4 + K.R() * 0.5, ce = Math.cos(e), se = Math.sin(e);
    const dx = Math.cos(a) * ce, dz = Math.sin(a) * ce;
    flower(K, x + dx * rx, y + se * ry + 0.04, z + dz * rz, K.rnd(0.1, 0.14), K.pick(pal), [dx, se + 0.6, dz]);
  }
  K.sway = 0;
}

/** Round raised bed. */
export function roundBed(K, r, pal, o = {}) {
  kerbRing(K, r, 0.4);
  K.mat(PAL.soil, 'soil'); K.lathe(0, 0.3, 0, [[r, 0], [r * 0.6, 0.12], [0, 0.18]], 16);
  const n = Math.max(5, Math.round(r * 5));
  for (let i = 0; i < n; i++) { const a = (i / n) * TAU; bloomMound(K, Math.cos(a) * r * 0.62, 0.45, Math.sin(a) * r * 0.62, r * 0.36, 0.26, r * 0.36, pal, 9); }
  if (!o.open) bloomMound(K, 0, 0.62, 0, r * 0.5, 0.4, r * 0.5, o.inner || pal, 16);
}

/** Rectangular raised bed along X. */
export function longBed(K, len, wid, pal, o = {}) {
  const h = o.h ?? 0.4;
  for (const s of [-1, 1]) {
    const n = Math.max(1, Math.round(len / 0.7));
    for (let i = 0; i < n; i++) { K.mat(K.vary(COL.stone, 0.07), 'stone'); K.box(-len / 2 + ((i + 0.5) * len) / n, h / 2 - 0.1, (s * wid) / 2, len / n - 0.03, h + 0.2, 0.26, { b: 0.05, ao: 0.3, skip: 'y' }); }
    K.mat(K.vary(COL.stone, 0.07), 'stone'); K.box((s * len) / 2, h / 2 - 0.1, 0, 0.28, h + 0.22, wid + 0.26, { b: 0.05, ao: 0.3, skip: 'y' });
  }
  K.mat(PAL.soil, 'soil'); K.box(0, h / 2 - 0.08, 0, len, h, wid, { b: 0, skip: 'y' });
  const n = Math.max(1, Math.round(len / 0.75));
  for (let i = 0; i < n; i++) bloomMound(K, -len / 2 + ((i + 0.5) * len) / n, h + 0.08, K.rnd(-0.06, 0.06), (len / n) * 0.68, 0.26, wid * 0.5, i % 2 && o.alt ? o.alt : pal, 8);
}

/** Low kerb of stones along a world polyline. */
export function kerbLine(K, pts, ground, h = 0.22) {
  for (let i = 0; i < pts.length - 1; i++) {
    const [x0, z0] = pts[i], [x1, z1] = pts[i + 1], len = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.round(len / 0.55)), a = Math.atan2(-(z1 - z0), x1 - x0);
    for (let k = 0; k < n; k++) {
      const t = (k + 0.5) / n, x = x0 + (x1 - x0) * t, z = z0 + (z1 - z0) * t;
      K.mat(K.vary(COL.stone, 0.08), 'stone'); K.rbox(x, ground(x, z) + h / 2 - 0.1, z, len / n - 0.03, h + 0.2, 0.22, 0, a + K.rnd(-0.04, 0.04), 0, { b: 0.04, ao: 0.3, skip: 'y' });
    }
  }
}

/** Flat stepping stones. */
export function steppingStones(K, a, b, ground) {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.floor(len / 0.95);
  for (let i = 0; i <= n; i++) {
    const t = i / Math.max(1, n), x = a[0] + (b[0] - a[0]) * t + K.rnd(-0.12, 0.12), z = a[1] + (b[1] - a[1]) * t + K.rnd(-0.12, 0.12);
    K.mat(K.vary(0xcfc4ae, 0.08), 'stone'); K.push(x, ground(x, z) - 0.1, z, K.R() * 6, 0, 0, [1.25, 1, 0.95]);
    K.lathe(0, 0, 0, [[0.42, 0, 0.7], [0.42, 0.14], [0.36, 0.18], [0, 0.19]], 9); K.pop();
  }
}

// ---------------- market ----------------
function produce(K, x, y, z, col, kind = 0) {
  K.push(x, y, z, 0, 0.3);
  K.mat(K.vary(0xc8955c, 0.08), 'planks');
  K.box(0, 0.02, 0, 0.78, 0.05, 0.6, { b: 0 });
  for (const s of [-1, 1]) { K.box(0, 0.1, s * 0.3, 0.8, 0.18, 0.04, { b: 0.01 }); K.box(s * 0.39, 0.1, 0, 0.04, 0.18, 0.6, { b: 0.01 }); }
  K.mat(mul(col, 0.6)); K.box(0, 0.1, 0, 0.74, 0.1, 0.56, { b: 0 });
  const big = kind === 1, r = big ? 0.13 : 0.085, nx = big ? 3 : 4, nz = big ? 2 : 3;
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
    K.mat(K.vary(col, 0.1), 'plain', big ? 0 : FX.gloss);
    K.ball((i - (nx - 1) / 2) * (0.7 / nx) + K.rnd(-0.02, 0.02), 0.19 + (j === 1 ? 0.04 : 0), (j - (nz - 1) / 2) * (0.5 / nz), r, r * 0.92, r, 7, 4, { ao: 0.35 });
  }
  K.pop();
}
function pokeBall(K, x, y, z, r, top = 0xe8453a) {
  K.mat(0xfff8ee, 'plain', FX.gloss); K.ball(x, y, z, r, r, r, 10, 6);
  K.col(top); K.lathe(x, y, z, [0, 1, 2, 3].map((i) => [Math.cos((i / 3) * HP) * r * 1.03, Math.sin((i / 3) * HP) * r * 1.03]), 10);
  K.col(0x2e2c36); K.lathe(x, y - r * 0.1, z, [[r * 1.06, 0], [r * 1.06, r * 0.2]], 10);
  K.ball(x, y, z + r, r * 0.3, r * 0.3, r * 0.15, 6, 4);
}
function bottle(K, x, y, z, col) {
  K.mat(col, 'plain', FX.gloss); K.lathe(x, y, z, [[0.07, 0], [0.08, 0.14], [0.04, 0.2], [0.035, 0.26]], 7);
  K.col(0xf4f0e8); K.cyl(x, y + 0.26, z, 0.045, 0.04, 0.08, 6);
}

/** Market stall, 3.4 x 1.9 m. kind: 'fruit' | 'flowers' | 'goods' | 'bread' */
export function stall(c, col, kind, title) {
  const { K, W } = c, hw = 1.6, hd = 0.85, wood = 0xa8703f, dark = 0x7e4e32;
  K.mat(dark, 'wood');
  for (const s of [-1, 1]) { K.box(s * hw, 1.2, hd, 0.14, 2.6, 0.14, { ao: 0.3 }); K.box(s * hw, 1.45, -hd, 0.14, 3.1, 0.14, { ao: 0.3 }); K.beam([s * hw, 2.45, hd], [s * hw, 2.95, -hd], 0.1, 0.12); K.beam([s * hw, 2.0, hd], [s * (hw - 0.4), 2.42, hd], 0.08, 0.08); }
  K.box(0, 2.45, hd, hw * 2 + 0.3, 0.12, 0.12); K.box(0, 2.95, -hd, hw * 2 + 0.3, 0.12, 0.12);
  // counter
  K.mat(wood, 'boards'); K.box(0, 0.45, 0.5, hw * 2, 0.9, 0.8, { ao: 0.35, b: 0.02 });
  K.mat(0xc8945c, 'wood'); K.box(0, 0.93, 0.52, hw * 2 + 0.2, 0.08, 0.95, { b: 0.02 });
  K.mat(col, 'wood'); for (let i = -1; i <= 1; i++) K.box(i * 1.02, 0.48, 0.91, 0.8, 0.5, 0.04, { b: 0.015 });
  // back wall and shelf
  K.mat(mul(wood, 0.9), 'planks'); K.box(0, 1.1, -hd, hw * 2, 2.2, 0.06, { ao: 0.3, b: 0 });
  K.mat(dark, 'wood'); K.box(0, 1.55, -hd + 0.2, hw * 2, 0.06, 0.4, { b: 0.01 });
  // striped awning
  const n = 8, aw = hw * 2 + 0.5;
  for (let i = 0; i < n; i++) {
    const x0 = -aw / 2 + (i * aw) / n, x1 = x0 + aw / n;
    W.mat(i % 2 ? 0xfff4e0 : col, 'cloth', FX.cloth); W.phase = 0.2;
    W.grid(1, 4, (u, v) => [x0 + (x1 - x0) * u, 3.05 - v * 0.68 - Math.sin(v * Math.PI) * 0.06, -hd - 0.2 + v * (hd * 2 + 0.75)], { n: () => [0, 1, 0.3] });
    W.push((x0 + x1) / 2, 2.37, hd + 0.55);
    clothPanel(W, aw / n, 0.32, i % 2 ? 0xfff4e0 : col, { nu: 2, nv: 2, amp: 0.1, shape: (v) => 1 - v * v * 0.35 });
    W.pop();
  }
  // sign board on top
  if (title) {
    K.mat(dark, 'wood'); K.box(0, 3.35, -hd + 0.1, 2.5, 0.72, 0.12, { b: 0.03 });
    for (const s of [-0.9, 0.9]) K.box(s, 3.05, -hd + 0.05, 0.1, 0.3, 0.1, { b: 0 });
    c.label(title, 0, 3.35, -hd + 0.17, 2.3, 0.58, { bg: '#2f6a50', fg: '#fff3d6', edge: '#f0c060' }, 96);
  }
  lantern(K, hw - 0.35, 2.15, hd + 0.05, 0.9, COL.iron);
  // wares
  const y = 0.97;
  if (kind === 'fruit') {
    [0xe8402e, 0xf59a2a, 0x8ac84a].forEach((q, i) => produce(K, -1.0 + i, y + 0.1, 0.5, q, i === 2 ? 1 : 0));
    for (let i = 0; i < 6; i++) { K.mat(K.pick([0x6a8ae8, 0xe85a6a, 0xf2c040]), 'plain', FX.gloss); K.lathe(-1.25 + i * 0.5, 1.58, -hd + 0.22, [[0.1, 0], [0.12, 0.15], [0.07, 0.26], [0, 0.27]], 8); }
    K.push(-hw - 0.5, 0, 0.3); crate(K, 0.6); K.pop();
    K.mat(0xf08a28, 'clay'); for (let i = 0; i < 3; i++) K.ball(-hw - 0.62 + (i % 2) * 0.25, 0.72 + (i === 2 ? 0.2 : 0), 0.2 + i * 0.1, 0.18, 0.14, 0.18, 8, 5);
  } else if (kind === 'flowers') {
    for (let i = 0; i < 4; i++) {
      const x = -1.15 + i * 0.77;
      K.mat(i % 2 ? 0x6aa8c8 : 0xd8d8d0, 'plain', FX.gloss); K.cyl(x, y, 0.5, 0.17, 0.23, 0.34, 10);
      bloomMound(K, x, y + 0.45, 0.5, 0.32, 0.26, 0.32, BEDS[i], 9);
    }
    for (let i = 0; i < 5; i++) { K.mat(PAL.terra, 'clay'); K.cyl(-1.2 + i * 0.6, 1.58, -hd + 0.22, 0.1, 0.14, 0.18, 8); bloomMound(K, -1.2 + i * 0.6, 1.84, -hd + 0.25, 0.2, 0.16, 0.2, BEDS[(i + 2) % 6], 4); }
    for (let i = 0; i < 2; i++) { K.mat(0x6aa8c8, 'plain', FX.gloss); K.cyl(-hw - 0.45, 0, 0.6 - i * 0.7, 0.2, 0.27, 0.45, 10); bloomMound(K, -hw - 0.45, 0.6, 0.6 - i * 0.7, 0.38, 0.32, 0.38, BEDS[4 - i], 10); }
  } else if (kind === 'goods') {
    K.mat(0x3a5a8a, 'cloth'); K.box(0, y + 0.01, 0.5, 3.0, 0.02, 0.7, { b: 0 });
    for (let i = 0; i < 6; i++) pokeBall(K, -1.3 + (i % 3) * 0.3, y + 0.13, 0.35 + Math.floor(i / 3) * 0.3, 0.11, i === 4 ? 0x3a78d8 : 0xe8453a);
    for (let i = 0; i < 8; i++) bottle(K, -0.2 + (i % 4) * 0.22, y + 0.02, 0.35 + Math.floor(i / 4) * 0.28, [0xb070e0, 0xf08050, 0x60c0e0, 0xf0d050][i % 4]);
    K.mat(0x5a9a6a, 'cloth'); K.ball(1.15, y + 0.22, 0.5, 0.28, 0.24, 0.22, 8, 5); K.col(0xc87a40); K.box(1.15, y + 0.15, 0.72, 0.3, 0.2, 0.08, { b: 0.03 });
    for (let i = 0; i < 7; i++) bottle(K, -1.3 + i * 0.43, 1.58, -hd + 0.22, [0xb070e0, 0xf0d050, 0x60c0e0][i % 3]);
    K.push(-hw - 0.5, 0, 0.2); barrel(K, 0.9); K.pop();
  } else {
    for (let i = 0; i < 3; i++) {
      const x = -1.0 + i;
      K.mat(0xc89a58, 'thatch'); K.lathe(x, y, 0.5, [[0.3, 0, 0.7], [0.4, 0.14], [0.36, 0.14], [0, 0.08, 0.6]], 10);
      for (let j = 0; j < 3; j++) { K.mat(K.vary(0xd89a50, 0.1), 'clay'); K.ball(x + (j - 1) * 0.18, y + 0.18 + (j === 1 ? 0.08 : 0), 0.5 + (j - 1) * 0.08, 0.13, 0.1, 0.24, 8, 5); }
    }
    for (let i = 0; i < 6; i++) { K.mat(K.vary(0xd89a50, 0.1), 'clay'); K.ball(-1.25 + i * 0.5, 1.7, -hd + 0.22, 0.18, 0.12, 0.13, 8, 5); }
    K.push(-hw - 0.5, 0, 0.3); K.mat(0xe0cca0, 'cloth'); K.ball(0, 0.3, 0, 0.32, 0.36, 0.28, 8, 6, { wob: 0.1 }); K.ball(0.05, 0.25, -0.55, 0.3, 0.3, 0.26, 8, 6, { wob: 0.1 }); K.pop();
  }
}

/** Café table with parasol and stools. */
export function cafeTable(c, col) {
  const { K } = c;
  K.mat(COL.iron, 'plain', FX.gloss); K.lathe(0, 0, 0, [[0.3, 0], [0.28, 0.05], [0.05, 0.12], [0.04, 0.75]], 8);
  K.mat(COL.cream, 'stone'); K.cyl(0, 0.74, 0, 0.6, 0.6, 0.06, 16, { bottom: true });
  K.mat(0x9a6a44, 'wood'); K.rod([0, 0.8, 0], [0, 2.7, 0], 0.03, 0.03, 6);
  const n = 8;
  for (let i = 0; i < n; i++) {
    K.mat(i % 2 ? 0xfff4e0 : col, 'cloth');
    K.grid(2, 3, (u, v) => { const a = ((i + u) / n) * TAU, r = 0.02 + v * 1.45; return [Math.cos(a) * r, 2.7 - v * 0.5 - Math.sin(u * Math.PI) * 0.06 * v + Math.sin(v * Math.PI) * 0.08, Math.sin(a) * r]; }, { two: true, flip: true });
    K.grid(2, 1, (u, v) => { const a = ((i + u) / n) * TAU; return [Math.cos(a) * 1.47, 2.2 - v * (0.12 + Math.sin(u * Math.PI) * 0.08), Math.sin(a) * 1.47]; }, { two: true });
  }
  K.mat(COL.gold, 'plain', FX.gloss); K.ball(0, 2.74, 0, 0.06, 0.06, 0.06, 6, 4);
  K.mat(0xffffff, 'plain', FX.gloss); K.cyl(0.3, 0.8, 0.15, 0.05, 0.06, 0.1, 8); K.ball(-0.25, 0.9, -0.1, 0.12, 0.1, 0.12, 8, 5);
  for (const a of [0.4, 2.5, 4.6]) {
    const x = Math.cos(a) * 0.95, z = Math.sin(a) * 0.95;
    K.mat(COL.iron, 'plain', FX.gloss); for (let i = 0; i < 3; i++) K.rod([x + Math.cos(i * 2.1) * 0.2, 0, z + Math.sin(i * 2.1) * 0.2], [x + Math.cos(i * 2.1) * 0.14, 0.45, z + Math.sin(i * 2.1) * 0.14], 0.02, 0.02, 4, { top: false });
    K.mat(0xc08450, 'wood'); K.cyl(x, 0.44, z, 0.22, 0.22, 0.06, 10, { bottom: true });
  }
}

/** Pole carrying bunting. */
export function buntingPole(K, h = 4.2) {
  K.mat(COL.cream, 'wood'); K.cyl(0, -0.3, 0, 0.09, 0.07, h + 0.3, 8, { k0: 0.7 });
  K.mat(COL.green, 'wood'); K.cyl(0, -0.1, 0, 0.14, 0.12, 0.8, 8);
  K.mat(COL.gold, 'plain', FX.gloss); K.ball(0, h + 0.08, 0, 0.12, 0.12, 0.12, 8, 5);
}

/** Notice board. */
export function noticeBoard(c, title) {
  const { K } = c;
  K.mat(PAL.timber, 'wood'); for (const s of [-1, 1]) K.box(s * 1.0, 1.2, 0, 0.16, 2.8, 0.16, { ao: 0.3 });
  K.mat(0xc89a68, 'planks'); K.box(0, 1.5, 0, 1.9, 1.2, 0.08);
  K.mat(PAL.timberDark, 'wood'); K.box(0, 2.35, 0, 1.9, 0.46, 0.1);
  c.label(title, 0, 2.35, 0.06, 1.75, 0.38, { bg: '#2f6a50', fg: '#fff3d6', edge: null }, 80);
  for (let i = 0; i < 7; i++) { K.mat(K.pick([0xfff8e8, 0xffe8a0, 0xc8e8ff, 0xffd0d0])); K.rbox(-0.65 + (i % 4) * 0.43, 1.75 - Math.floor(i / 4) * 0.5 + K.rnd(-0.04, 0.04), 0.05, 0.32, 0.38, 0.01, 0, 0, K.rnd(-0.12, 0.12), { b: 0 }); }
  K.mat(COL.green, 'clay'); for (const s of [-1, 1]) K.rbox(0, 2.75, s * 0.25, 2.5, 0.08, 0.62, s * 0.5, 0, 0);
}

/** Octagonal gazebo. */
export function gazebo(c) {
  const { K } = c, r = 2.6, n = 8, a0 = Math.PI / 8;
  K.mat(COL.stoneDark, 'masonry'); K.cyl(0, -0.4, 0, r + 0.35, r + 0.3, 0.8, n, { a0, b: 0.05, k0: 0.7 });
  K.mat(0xc8945c, 'planks'); K.cyl(0, 0.4, 0, r + 0.15, r + 0.15, 0.06, n, { a0, b: 0 });
  K.mat(COL.stone, 'stone'); K.box(0, 0.1, r + 0.45, 1.8, 0.3, 0.6, { b: 0.04 });
  const P = (i) => { const a = a0 + (i / n) * TAU; return [Math.cos(a) * r, Math.sin(a) * r]; };
  for (let i = 0; i < n; i++) {
    const [x, z] = P(i), [x2, z2] = P(i + 1);
    K.mat(COL.cream, 'wood'); K.cyl(x, 0.4, z, 0.12, 0.1, 2.8, 8); K.box(x, 0.6, z, 0.3, 0.35, 0.3);
    K.mat(COL.cream, 'wood'); K.beam([x, 3.15, z], [x2, 3.15, z2], 0.16, 0.24, { ext: 0.1 });
    const mx = (x + x2) / 2, mz = (z + z2) / 2;
    K.tube(curve([[x, 2.5, z], [lerp3(x, mx, 0.4), 2.95, lerp3(z, mz, 0.4)], [mx, 3.05, mz], [lerp3(x2, mx, 0.4), 2.95, lerp3(z2, mz, 0.4)], [x2, 2.5, z2]], 8), 0.04, 4);
    if (mz > r * 0.8) continue;
    K.beam([x, 1.3, z], [x2, 1.3, z2], 0.12, 0.08); K.beam([x, 0.65, z], [x2, 0.65, z2], 0.08, 0.08, { b: 0 });
    for (let k = 1; k < 6; k++) K.box(lerp3(x, x2, k / 6), 0.97, lerp3(z, z2, k / 6), 0.06, 0.62, 0.06, { b: 0 });
  }
  coneRoof(K, 0, 3.3, 0, r + 0.75, 2.6, { seg: n, a0, flat: true, col: COL.green, alt: COL.greenLight, ridge: COL.greenDark, flare: 0.5, tw: 0.5, step: 0.4 });
  K.mat(COL.iron); K.rod([0, 3.4, 0], [0, 2.9, 0], 0.02, 0.02, 4); lantern(K, 0, 2.65, 0, 1.4, COL.iron);
  K.push(0, 0.46, -1.6); bench(K); K.pop();
  c.circ(0, 0, r + 0.2);
}
const lerp3 = (a, b, t) => a + (b - a) * t;

/** Trellis arch spanning X. Returns the path of the arch in local coords. */
export function trellis(K, span = 1.4, h = 2.3) {
  const path = (z) => [[-span, 0, z], [-span, h, z], ...Array.from({ length: 9 }, (_, i) => { const a = Math.PI - ((i + 1) / 10) * Math.PI; return [Math.cos(a) * span, h + Math.sin(a) * span * 0.8, z]; }), [span, h, z], [span, 0, z]];
  K.mat(COL.cream, 'wood');
  for (const z of [-0.3, 0.3]) K.tube(path(z), 0.05, 5);
  const A = path(-0.3), B = path(0.3);
  for (let i = 1; i < A.length - 1; i++) K.rod(A[i], B[i], 0.03, 0.03, 4, { top: false });
  return path(0);
}

/** Sundial on a pedestal. */
export function sundial(K) {
  K.mat(COL.stone, 'stone');
  K.lathe(0, -0.2, 0, [[0.6, 0, 0.7], [0.6, 0.4], [0.35, 0.5], [0.22, 0.7], [0.3, 0.9], [0.2, 1.15], [0.45, 1.25], [0.48, 1.35], [0, 1.35]], 12);
  K.mat(COL.gold, 'plain', FX.gloss); K.cyl(0, 1.15, 0, 0.4, 0.4, 0.03, 16, { b: 0 });
  K.extrude([[-0.25, 1.17], [0.25, 1.17], [0.25, 1.5]], -0.015, 0.015, { b: 0 });
}

// ---------------- route ----------------
/** Fallen log along X. */
export function log(K, len = 3, r = 0.35) {
  K.mat(K.vary(0x8a6448, 0.08), 'wood');
  K.tube([[-len / 2, r * 0.8, 0], [0, r * 0.85, 0.05], [len / 2, r * 0.75, 0]], (t) => r * (1 - t * 0.15), 10, { k: (t) => 0.9 + t * 0.1 });
  for (const s of [-1, 1]) {
    const rr = r * (s < 0 ? 1 : 0.85), y = r * (s < 0 ? 0.8 : 0.75);
    K.push((s * len) / 2, y, 0, s * HP); K.mat(0xe0b480, 'endgrain'); K.uo = K.vo = 0.5; K.us = 0.5 / rr;
    const c = K.v(0, 0, 0.005, 0, 0, 1, 0, 0), ids = circlePts(rr, 10).map(([a, b]) => K.v(a, b, 0.005, 0, 0, 1, a, b));
    for (let i = 0; i < 10; i++) K.otri(c, ids[i], ids[(i + 1) % 10]);
    K.pop();
  }
  K.mat(0x8a6448, 'wood'); K.rod([len * 0.15, r * 1.3, 0], [len * 0.25, r * 2.4, 0.2], r * 0.3, r * 0.18, 6);
  K.mat(0x78a848, 'leaf', FX.leaf); K.ball(-len * 0.15, r * 1.7, 0, len * 0.22, r * 0.25, r * 0.7, 8, 4, { wob: 0.2 });
}
export function stump(K, r = 0.45) {
  K.mat(0x8a6448, 'wood'); K.lathe(0, -0.2, 0, [[r * 1.4, 0, 0.6], [r * 1.05, 0.4], [r, 0.75]], 10);
  K.mat(0xe0b480, 'endgrain'); K.uo = K.vo = 0.5; K.us = 0.5 / r;
  const c = K.v(0, 0.55, 0, 0, 1, 0, 0, 0), ids = circlePts(r, 10).map(([a, b]) => K.v(a, 0.55, b, 0, 1, 0, a, b));
  for (let i = 0; i < 10; i++) K.otri(c, ids[i], ids[(i + 1) % 10]);
}
export function mushrooms(K, x, y, z, s = 1, col = 0xe0503a) {
  for (let i = 0; i < 4; i++) {
    const a = i * 2.2, d = i ? 0.25 * s : 0, k = s * (i ? K.rnd(0.5, 0.8) : 1), px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d;
    K.mat(0xf4e8d0); K.cyl(px, y - 0.05, pz, 0.06 * k, 0.045 * k, 0.3 * k, 6, { top: false });
    K.mat(K.vary(col, 0.08), 'plain', FX.gloss); K.lathe(px, y + 0.22 * k, pz, [[0.04 * k, 0, 0.6], [0.18 * k, 0, 0.8], [0.15 * k, 0.09 * k], [0.07 * k, 0.15 * k], [0, 0.16 * k]], 8);
    K.mat(0xfff8ee); for (let j = 0; j < 3; j++) K.ball(px + Math.cos(j * 2.1 + i) * 0.1 * k, y + 0.34 * k, pz + Math.sin(j * 2.1 + i) * 0.1 * k, 0.03 * k, 0.02 * k, 0.03 * k, 5, 3);
  }
}

/** Camp tent opening toward +Z. */
export function tent(c, col) {
  const { K, W } = c, w = 1.3, h = 1.9, d = 1.4;
  for (const s of [-1, 1]) {
    // canvas panels with a cream band and darker hem
    const bands = [[0, 0.16, mul(col, 0.72)], [0.16, 0.62, col], [0.62, 0.76, 0xfff0d4], [0.76, 1, col]];
    for (const [v0, v1, bc] of bands) {
      W.mat(bc, 'cloth', FX.cloth);
      W.grid(6, 2, (u, q) => { const v = lerp3(v0, v1, q); return [s * w * (1 - v) * (1 - 0.14 * Math.sin(u * Math.PI) * Math.sin(v * Math.PI)), v * h, (u - 0.5) * 2 * d, 0.8 + v * 0.25]; }, { n: () => [s, 0.7, 0] });
    }
    W.mat(col, 'cloth', FX.cloth);
    // door flaps
    W.col(mul(col, 0.9)); W.grid(1, 1, (u, v) => [s * lerp3(lerp3(w, 0.55, u), 0.02, v), v * h, d + u * 0.15 * (1 - v)], { n: () => [0, 0.3, 1] });
    W.grid(1, 1, (u, v) => [s * w * (1 - v) * u, v * h, -d], { n: () => [0, 0.3, -1] });
  }
  K.mat(0x4a3a3a); K.face([[-w * 0.9, 0, -d + 0.05], [w * 0.9, 0, -d + 0.05], [0, h * 0.95, -d + 0.05]], [0, 0, 1]);
  K.mat(0x5a8ac0, 'cloth'); K.box(0.2, 0.08, -0.2, 0.8, 0.14, 1.8, { b: 0.06 });
  K.mat(PAL.timber, 'wood'); for (const s of [-1, 1]) K.rod([0, 0, s * d], [0, h + 0.2, s * d], 0.04, 0.04, 5);
  K.rod([0, h, -d - 0.15], [0, h, d + 0.15], 0.04, 0.04, 5);
  K.mat(PAL.rope, 'rope'); for (const s of [-1, 1]) K.tube([[0, h, s * d], [0, 0, s * (d + 1.0)]], 0.015, 3);
}

/** Stone fire ring. The caller adds the flame. */
export function fireRing(K) {
  for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU; K.mat(K.vary(0xa8a098, 0.1), 'stone'); K.ball(Math.cos(a) * 0.6, 0.08, Math.sin(a) * 0.6, 0.2, 0.16, 0.18, 7, 4, { wob: 0.15 }); }
  K.mat(0x3a3030, 'soil'); K.lathe(0, 0.05, 0, [[0.55, 0], [0, 0.04]], 10);
  K.mat(0x6a4630, 'wood'); for (let i = 0; i < 4; i++) { const a = i * 1.57; K.rod([Math.cos(a) * 0.4, 0.05, Math.sin(a) * 0.4], [0, 0.45, 0], 0.06, 0.05, 5); }
  K.mat(0xff7a2a, 'plain', FX.glow); K.ball(0, 0.08, 0, 0.25, 0.08, 0.25, 8, 4);
}

/** Picnic table. */
export function picnicTable(K) {
  for (let i = 0; i < 4; i++) { K.mat(K.vary(0xc08a58, 0.08), 'wood'); K.box(0, 0.78, -0.33 + i * 0.22, 2.0, 0.06, 0.2, { b: 0.015 }); }
  for (const s of [-1, 1]) {
    K.mat(K.vary(0xc08a58, 0.08), 'wood'); K.box(0, 0.46, s * 0.75, 2.0, 0.06, 0.3, { b: 0.015 });
    K.mat(PAL.timber, 'wood'); K.box(s * 0.7, 0.4, 0, 0.08, 0.08, 1.8, { b: 0.01 });
    for (const q of [-1, 1]) K.beam([s * 0.75, -0.05, q * 0.6], [s * 0.75, 0.76, q * 0.2], 0.08, 0.1);
  }
  K.mat(0xe86a5a, 'gingham'); K.box(0, 0.815, 0, 1.1, 0.01, 0.9, { b: 0 });
  K.mat(0xc89a58, 'thatch'); K.box(0.2, 0.95, 0, 0.45, 0.26, 0.32, { b: 0.04 }); K.torus(0.2, 1.08, 0, 0.16, 0.02, 8, 4, Math.PI);
}

/** Milestone. */
export function milestone(K) {
  K.mat(0xa89c8a, 'stone'); K.box(0, 0, 0, 0.8, 0.4, 0.55, { b: 0.06, ao: 0.3 });
  K.mat(0xcfc4ae, 'stone'); K.extrude(archPts(0.56, 0.95, 0.28, 8).map(([a, b]) => [a, b + 0.1]), -0.15, 0.15, { b: 0.04 });
  K.mat(COL.green, 'stone'); K.extrude(archPts(0.6, 0.32, 0.3, 8).map(([a, b]) => [a, b + 0.76]), -0.17, 0.17, { b: 0.03 });
  K.mat(0x6a5e54); for (let i = 0; i < 3; i++) for (const q of [-1, 1]) K.box(0, 0.62 - i * 0.12, q * 0.152, 0.3 - i * 0.06, 0.04, 0.01, { b: 0 });
}

/** Small rowboat along Z. */
export function rowboat(K, col = 0x3f8a6a) {
  const L = 3.2, half = (t) => 0.65 * Math.max(0.03, t < 0.5 ? 0.55 + 0.45 * Math.sin(t * Math.PI) : Math.cos((t - 0.5) * Math.PI));
  const f = (u, v) => { const a = (u - 0.5) * Math.PI, sh = 0.45 + 0.15 * (2 * v - 1) ** 2; return [Math.sin(a) * half(v), sh - Math.cos(a) * 0.6, (v - 0.5) * L]; };
  K.mat(col, 'planks'); K.grid(8, 10, f, { two: true, su: 2, sv: 3 });
  K.mat(0xc8945c, 'wood');
  for (const u of [0, 1]) K.tube(Array.from({ length: 11 }, (_, i) => f(u, i / 10)), 0.04, 4);
  for (const v of [0.3, 0.62]) K.box(0, 0.3, (v - 0.5) * L, half(v) * 1.9, 0.05, 0.3, { b: 0.01 });
  K.box(0, 0.08, -0.2, 0.6, 0.04, 1.8, { b: 0 });
  K.rod([-0.3, 0.36, -0.9], [0.35, 0.36, 1.0], 0.025, 0.025, 4);
}

/** Hand cart heaped with flowers. */
export function flowerCart(K) {
  K.mat(COL.green, 'planks'); K.box(0, 0.8, 0, 1.8, 0.5, 1.0, { b: 0.03, ao: 0.2 });
  K.mat(COL.cream, 'wood'); K.box(0, 1.07, 0, 1.95, 0.08, 1.12, { b: 0.02 });
  K.mat(PAL.timber, 'wood');
  for (const s of [-1, 1]) {
    K.torus(-0.3, 0.45, s * 0.6, 0.42, 0.045, 16, 5);
    for (let i = 0; i < 4; i++) K.rbox(-0.3, 0.45, s * 0.6, 0.84, 0.04, 0.04, 0, 0, (i * Math.PI) / 4, { b: 0 });
    K.beam([0.8, 0.85, s * 0.4], [1.6, 0.95, s * 0.4], 0.06, 0.06); K.box(0.7, 0.3, s * 0.4, 0.07, 0.6, 0.07, { b: 0 });
    K.rod([s * 0.85, 1.1, -0.45], [s * 0.85, 2.3, -0.45], 0.03, 0.03, 5); K.rod([s * 0.85, 1.1, 0.45], [s * 0.85, 2.3, 0.45], 0.03, 0.03, 5);
  }
  for (let i = 0; i < 6; i++) {
    K.mat(i % 2 ? 0xfff4e0 : 0xe86a7a, 'cloth');
    K.grid(1, 6, (u, v) => [-1.1 + (i + u) * (2.2 / 6), 2.3 + Math.sin(v * Math.PI) * 0.3, -0.7 + v * 1.4], { two: true, flip: true });
  }
  for (let i = 0; i < 6; i++) bloomMound(K, -0.6 + (i % 3) * 0.6, 1.22, i < 3 ? -0.24 : 0.24, 0.34, 0.24, 0.3, BEDS[i], 8);
}

/** Stack of produce crates and sacks. */
export function produceStack(K) {
  crate(K, 0.7); K.push(0.75, 0, 0.1, 0.3); crate(K, 0.6); K.pop();
  K.push(0, 0.62, 0); produce(K, 0, 0, 0, 0xe8402e); K.pop();
  K.push(0.75, 0.52, 0.1, 0.3); produce(K, 0, 0, 0, 0xf59a2a); K.pop();
  K.mat(0xe0cca0, 'cloth'); K.ball(-0.7, 0.3, 0.1, 0.32, 0.36, 0.28, 8, 6, { wob: 0.1 }); K.ball(-0.7, 0.68, 0.1, 0.12, 0.1, 0.12, 6, 4);
  K.mat(0xf08a28, 'clay'); K.ball(0.2, 0.18, 0.7, 0.26, 0.2, 0.26, 10, 6, { wob: 0.06 }); K.ball(0.7, 0.14, 0.75, 0.2, 0.16, 0.2, 10, 6);
}

/** String of warm bulbs between two points. */
export function festoon(K, A, B, drop = 0.6) {
  const len = Math.hypot(B[0] - A[0], B[2] - A[2]), n = Math.round(len / 0.9);
  K.mat(0x3a3a40); K.tube(sag(A, B, drop, 12), 0.015, 3);
  K.mat(0xffc070, 'plain', FX.glow);
  for (let i = 1; i < n; i++) { const t = i / n; K.ball(A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t - drop * 4 * t * (1 - t) - 0.1, A[2] + (B[2] - A[2]) * t, 0.07, 0.09, 0.07, 6, 4, { ao: 0 }); }
}

/** Bird bath. */
export function birdBath(K) {
  K.mat(COL.stone, 'stone'); K.lathe(0, -0.2, 0, [[0.4, 0, 0.7], [0.38, 0.35], [0.16, 0.5], [0.12, 1.0], [0.3, 1.1], [0.6, 1.25], [0.62, 1.32], [0.55, 1.32], [0.5, 1.26]], 14);
  K.mat(0x4aa8d0, 'plain', FX.gloss); K.lathe(0, 1.08, 0, [[0.54, 0], [0, 0]], 14);
}
