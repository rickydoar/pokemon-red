import { rock, pokeBall, disc, railing, flame } from '../../../../../hd/world/civic/common.js';
import { bloomMound } from '../../../../../hd/world/regions/viridian/props.js';
import { P, BLOOMS, BLOOMS2, FX, CFX, HP, TAU, Q, qn, NB, mix, lacquer, gold, lamp, roof, gable, finial, spire, chochin, noren, shoji, moonWindow, blossomPts } from './kit.js';

// Garden and street furniture, authored at the origin facing +Z.

/** Backless tea-house bench with a red cloth. */
export function teaBench(K, cloth = 0xd83a50) {
  K.mat(P.wood, 'wood'); K.box(0, 0.45, 0, 2.0, 0.08, 0.7, { b: 0.02 });
  K.mat(P.woodDark, 'wood'); for (const a of [-0.8, 0.8]) { for (const b of [-0.25, 0.25]) K.box(a, 0.2, b, 0.09, 0.5, 0.09, NB); K.box(a, 0.15, 0, 0.06, 0.06, 0.5, NB); }
  K.mat(cloth, 'cloth'); K.box(0, 0.5, 0, 1.9, 0.03, 0.74, NB);
  for (const s of [-1, 1]) K.box(0, 0.38, s * 0.37, 1.9, 0.26, 0.02, NB);
}

/** Slatted garden bench with a back. */
export function bench(K, col = P.woodLight) {
  K.mat(P.stoneDark, 'stone'); for (const s of [-0.75, 0.75]) K.box(s, 0.2, 0, 0.2, 0.5, 0.5, { b: 0.03, ao: 0.3 });
  for (let i = 0; i < 3; i++) { K.mat(K.vary(col, 0.07), 'wood'); K.box(0, 0.47, -0.18 + i * 0.18, 2.0, 0.06, 0.15, { b: 0.015 }); }
  K.mat(P.woodDark, 'wood'); for (const s of [-0.75, 0.75]) K.beam([s, 0.4, -0.22], [s, 1.0, -0.36], 0.07, 0.07, NB);
  for (let i = 0; i < 2; i++) { K.mat(K.vary(col, 0.07), 'wood'); K.rbox(0, 0.72 + i * 0.2, -0.27 - i * 0.05, 2.0, 0.14, 0.05, -0.22, 0, 0, { b: 0.015 }); }
}

/** Oiled-paper parasol. */
export function wagasa(K, h = 2.5, r = 1.5, col = 0xd83a50, tilt = 0.12) {
  K.push(0, 0, 0, 0, tilt);
  K.mat(P.woodDark, 'wood'); K.cyl(0, -0.2, 0, 0.035, 0.03, h + 0.3, 5);
  K.mat(col, 'cloth');
  const f = (u, v) => { const a = u * TAU, rr = r * (1 - v) + 0.02; return [Math.cos(a) * rr, h - 0.5 + v * 0.55 + Math.sin(v * Math.PI) * 0.06, Math.sin(a) * rr]; };
  K.grid(16, 1, (u, v) => f(u, v * 0.45), { two: true });
  K.col(P.white); K.grid(16, 1, (u, v) => f(u, 0.45 + v * 0.15), { two: true });
  K.col(col); K.grid(16, 1, (u, v) => f(u, 0.6 + v * 0.4), { two: true });
  K.mat(P.bambooDry, 'wood'); for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; K.rod([0, h - 0.55, 0], [Math.cos(a) * r * 0.6, h - 0.27, Math.sin(a) * r * 0.6], 0.012, 0.012, 3, { top: false }); }
  K.mat(P.ink); K.cyl(0, h + 0.03, 0, 0.1, 0.05, 0.1, 6);
  K.pop();
}

function dango(K, x, y, z) {
  K.mat(P.bambooDry); K.rod([x, y, z - 0.2], [x, y + 0.02, z + 0.2], 0.008, 0.008, 3, { top: false });
  [0x8ac060, 0xfff8f0, 0xff90b0].forEach((c, i) => { K.mat(c, 'plain', CFX.enamel); K.ball(x, y + 0.05, z - 0.1 + i * 0.1, 0.055, 0.055, 0.055, 6, 4); });
}

/** Tea-house seating: bench, parasol and sweets. */
export function teaSet(K, col = 0xd83a50) {
  teaBench(K, col);
  K.push(0.3, 0, -0.6, 0.3); wagasa(K, 2.6, 1.6, col); K.pop();
  K.mat(0xffffff, 'plain', FX.gloss); K.box(-0.4, 0.53, 0, 0.3, 0.02, 0.4, NB);
  dango(K, -0.46, 0.54, 0); dango(K, -0.33, 0.54, 0);
  K.mat(0x6a8a6a, 'plain', FX.gloss); K.cyl(0.1, 0.51, 0.05, 0.05, 0.06, 0.1, 8);
}

const GOODS = {
  sweets(K, y, z) {
    for (let i = 0; i < 3; i++) {
      const x = -0.95 + i * 0.95; K.mat(P.woodLight, 'wood'); K.box(x, y + 0.03, z, 0.8, 0.06, 0.5, NB);
      if (i === 1) for (let k = 0; k < 5; k++) dango(K, x - 0.28 + k * 0.14, y + 0.06, z);
      else for (let k = 0; k < 8; k++) { K.mat(i ? 0xfff4f0 : 0xffa0c0, 'plain', CFX.enamel); K.ball(x - 0.27 + (k % 4) * 0.18, y + 0.12, z - 0.1 + (k >> 2) * 0.2, 0.08, 0.065, 0.08, 7, 4); }
    }
  },
  fruit(K, y, z) {
    const cols = [[0xe8402e, 0xf06a40], [0x5a6ad8, 0x7a8af0], [0xffa0b0, 0xff80a0], [0xf0c030, 0xf0a020]];
    for (let i = 0; i < 4; i++) {
      const x = -1.1 + i * 0.73; K.push(x, y + 0.1, z, 0, 0.25);
      K.mat(P.woodLight, 'planks'); K.box(0, 0, 0, 0.66, 0.14, 0.55, NB);
      K.mat(cols[i][0], 'plain', FX.gloss);
      for (let k = 0; k < 9; k++) { K.col(cols[i][k % 2]); K.ball(-0.2 + (k % 3) * 0.2, 0.12, -0.16 + Math.floor(k / 3) * 0.16, 0.1, 0.09, 0.1, 6, 4); }
      K.pop();
    }
  },
  safari(K, y, z) {
    for (let i = 0; i < 6; i++) pokeBall(K, -1.2 + i * 0.25, y + 0.1, z + (i % 2) * 0.2 - 0.1, 0.1, { top: 0x6a8a3a });
    for (let i = 0; i < 2; i++) { K.mat(P.khaki, 'cloth'); K.lathe(0.6 + i * 0.55, y + 0.1 + i * 0.05, z, [[0.3, 0], [0.3, 0.02], [0.17, 0.06], [0.14, 0.22], [0, 0.26]], 10); K.mat(0x7a4a2a); K.cyl(0.6 + i * 0.55, y + 0.16 + i * 0.05, z, 0.172, 0.168, 0.05, 10, { top: false }); }
    for (let i = 0; i < 4; i++) { K.mat(P.khaki, 'cloth'); K.lathe(-1 + i * 0.65, 1.75, -0.6, [[0.28, 0], [0.28, 0.02], [0.16, 0.06], [0.13, 0.2], [0, 0.24]], 10); }
  },
  masks(K, y, z) {
    for (let i = 0; i < 8; i++) {
      const x = -1.1 + (i % 4) * 0.73, yy = 1.55 + (i >> 2) * 0.5;
      K.mat([0xffffff, 0xffd0e0, 0xffe080, 0xc0e0ff][i % 4], 'plain', CFX.enamel); K.ball(x, yy, -0.62, 0.2, 0.22, 0.08, 8, 6);
      for (const s of [-1, 1]) K.cyl(x + s * 0.12, yy + 0.12, -0.62, 0.07, 0, 0.18, 4);
      K.mat(0xd83a50); for (const s of [-1, 1]) K.rbox(x + s * 0.08, yy + 0.04, -0.545, 0.09, 0.025, 0.02, 0, 0, s * 0.3, NB);
    }
    for (let i = 0; i < 5; i++) { K.mat([0xe84a7a, 0x3a7ad0, 0xf0b030, 0x5ab070, 0xa060d0][i], 'cloth'); K.push(-1.1 + i * 0.55, y, z, 0, -1.2); K.lathe(0, 0, 0, [[0, 0], [0.25, 0.01]], 8, { arc: 2.6 }); K.lathe(0, 0, 0, [[0.25, 0], [0, 0]], 8, { arc: 2.6 }); K.pop(); }
  },
  flowers(K, y, z) {
    for (let i = 0; i < 4; i++) bloomMound(K, -1.1 + i * 0.73, y + 0.15, z, 0.36, 0.25, 0.3, [BLOOMS, BLOOMS2, [0xffc84a, 0xffffff], BLOOMS][i], 9);
  },
  noodles(K, y, z) {
    K.mat(0x8a9098, 'plain', FX.gloss); K.cyl(-0.8, y, z - 0.1, 0.3, 0.3, 0.4, 12);
    for (let i = 0; i < 4; i++) { const x = -0.1 + i * 0.38; K.mat(0xc83a3a, 'plain', FX.gloss); K.lathe(x, y, z + 0.1, [[0.07, 0], [0.15, 0.12], [0.14, 0.12]], 10); K.mat(0xf0c870); K.lathe(x, y + 0.1, z + 0.1, [[0.14, 0], [0, 0]], 10); }
  },
};

/** Festival food or craft stall, 3.4 x 1.8. */
export function stall(C, title, col, kind) {
  const { K } = C, hw = 1.6, hd = 0.8;
  K.mat(P.woodDark, 'wood');
  for (const a of [-1, 1]) for (const b of [-1, 1]) K.box(a * hw, 1.3, b * hd, 0.14, 2.8, 0.14, { b: 0.02, ao: 0.3 });
  K.mat(P.wood, 'boards'); K.box(0, 0.48, hd - 0.3, hw * 2, 0.96, 0.6, { b: 0.02, ao: 0.25 });
  K.mat(P.deck, 'wood'); K.box(0, 1.0, hd - 0.25, hw * 2 + 0.3, 0.08, 0.85, { b: 0.02 });
  K.mat(P.woodLight, 'planks'); K.box(0, 1.3, -hd, hw * 2, 2.6, 0.08, { b: 0, grain: 1 });
  for (const a of [-1, 1]) K.box(a * hw, 0.6, -0.2, 0.06, 1.2, 1.2, NB);
  K.mat(col, 'cloth'); K.box(0, 0.55, hd + 0.01, hw * 2 - 0.3, 0.6, 0.02, NB);
  K.mat(P.white, 'cloth'); K.push(0, 0.55, hd + 0.025); K.extrude(blossomPts(0.22), 0, 0.01, { b: 0, back: false }); K.pop();
  gable(K, hw + 0.4, hd + 0.6, 2.6, 0.7, { col, simple: Q < 0.6, gap: 0.5, th: 0.12, kick: 0.12, rw: 0.18 });
  K.mat(P.woodDark, 'wood'); K.box(0, 2.6, hd, hw * 2 + 0.4, 0.14, 0.14, NB);
  // sign board above the eave
  K.mat(P.woodDark, 'wood'); for (const s of [-0.9, 0.9]) K.box(s, 3.2, hd + 0.1, 0.08, 0.9, 0.08, NB);
  K.push(0, 3.6, hd + 0.18, 0, -0.1);
  K.mat(P.woodDark, 'wood'); K.box(0, 0, 0, 2.5, 0.62, 0.1, { b: 0.02 });
  C.text(title, 0, 0, 0.06, 2.36, 0.5, { bg: '#fff4e4', fg: '#' + col.toString(16).padStart(6, '0'), edge: null, size: 0.78 });
  K.pop();
  noren(C, 0, 2.52, hd + 0.05, hw * 2 - 0.2, 0.42, col, 5, { trim: P.white });
  for (const s of [-1, 1]) chochin(K, s * (hw + 0.25), 2.2, hd + 0.4, 0.9, s > 0 ? P.lampRed : P.lamp, { cord: 0.2, tall: 1.2 });
  GOODS[kind](K, 1.04, hd - 0.25);
  if (kind === 'noodles') {
    C.puff(-0.8, 1.6, hd - 0.35);
    for (let i = 0; i < 3; i++) { K.mat(P.woodDark, 'wood'); K.cyl(-1 + i, 0, hd + 0.7, 0.05, 0.05, 0.6, 5); K.mat(col, 'cloth'); K.cyl(-1 + i, 0.6, hd + 0.7, 0.2, 0.2, 0.08, 10, { bottom: true }); }
  }
}

/** Open garden pavilion. */
export function pavilion(K, w = 2.0, col = P.rose) {
  K.mat(P.stoneDark, 'masonry'); K.box(0, 0.1, 0, w * 2 + 1, 0.6, w * 2 + 1, { b: 0.05 });
  K.mat(P.stoneLight, 'stone'); K.box(0, 0.45, 0, w * 2 + 1.2, 0.14, w * 2 + 1.2, { b: 0.04 });
  K.box(0, 0.12, w + 0.85, 2.0, 0.3, 0.6, { b: 0.03 });
  for (const a of [-1, 1]) for (const b of [-1, 1]) {
    lacquer(K); K.cyl(a * w, 0.5, b * w, 0.17, 0.15, 2.9, 10, { k0: 0.85 });
    gold(K); K.cyl(a * w, 0.52, b * w, 0.21, 0.2, 0.2, 10);
  }
  for (let i = 0; i < 4; i++) {
    K.push(0, 0, 0, i * HP);
    K.mat(P.wine, 'wood'); K.box(0, 3.25, w, w * 2 + 0.6, 0.3, 0.24);
    if (i) { railing(K, [-w, 0.52, w], [w, 0.52, w], 0.7, P.lacquer, { tex: 'wood', gap: 0.5, t: 0.07 }); K.mat(P.deck, 'wood'); K.box(0, 0.95, w - 0.35, w * 2 - 0.6, 0.08, 0.45, NB); }
    else for (const s of [-1, 1]) railing(K, [s * 1.0, 0.52, w], [s * w, 0.52, w], 0.7, P.lacquer, { tex: 'wood', gap: 0.5, t: 0.07 });
    K.pop();
  }
  roof(K, 0, 3.45, 0, w + 1.3, w + 1.3, 1.3, { col, top: [w * 0.5, w * 0.5], lift: 0.6, hornCol: P.gold });
  K.mat(P.cream, 'plaster'); K.box(0, 5.1, 0, w, 1.0, w, NB);
  for (let i = 0; i < 4; i++) { K.push(0, 0, 0, i * HP); K.push(0, 0, w / 2); moonWindow(K, 0, 5.15, 0.3, { bars: null, paper: 0xf0a0b0 }); K.pop(); K.pop(); }
  roof(K, 0, 5.6, 0, w * 0.5 + 1.1, w * 0.5 + 1.1, 1.5, { col, ridge: 0, lift: 0.55, hornCol: P.gold });
  spire(K, 0, 6.95, 0, 1.6);
  chochin(K, 0, 2.7, 0, 1.5, P.lamp, { cord: 1.6 });
}

/** Arched lacquered bridge along Z. */
export function archBridge(K, L = 4, w = 0.9, rise = 1.1, col = 0xd8483a) {
  const Y = (t) => Math.sin(t * Math.PI) * rise, n = Math.round(L * 5);
  for (let i = 0; i < n; i++) { const t = (i + 0.5) / n; K.mat(K.vary(P.deck, 0.08), 'wood'); K.rbox(0, Y(t), (t - 0.5) * 2 * L, w * 2, 0.1, (2 * L) / n - 0.03, -Math.atan((Math.cos(t * Math.PI) * Math.PI * rise) / (2 * L)), 0, 0, NB); }
  for (const s of [-1, 1]) {
    lacquer(K, col);
    const pts = (o) => Array.from({ length: 13 }, (_, i) => [s * w, Y(i / 12) + o, (i / 12 - 0.5) * 2 * L]);
    K.tube(pts(0.9), 0.06, 6, { cap: true }); K.tube(pts(-0.1), 0.1, 6); K.tube(pts(0.45), 0.035, 4);
    for (let i = 0; i <= 6; i++) { const t = i / 6; K.box(s * w, Y(t) + 0.4, (t - 0.5) * 2 * L, 0.12, 1.1, 0.12, NB); }
    for (const t of [0, 1]) finial(K, s * w, Y(t) + 0.95, (t - 0.5) * 2 * L, 0.11);
    for (const t of [0.3, 0.7]) { K.mat(P.woodDark, 'wood'); K.cyl(s * w * 0.8, -0.5, (t - 0.5) * 2 * L, 0.1, 0.1, 0.5 + Y(t), 6); }
  }
}

/** Torii spanning ±hw. */
export function torii(K, hw = 1.8, h = 3.6, col = 0xd8483a) {
  for (const s of [-1, 1]) {
    lacquer(K, col); K.rod([s * hw, -0.2, 0], [s * (hw - 0.12), h, 0], 0.2, 0.17, 10);
    K.mat(P.ink, 'plain', CFX.enamel); K.cyl(s * hw, -0.2, 0, 0.26, 0.24, 0.8, 10);
  }
  lacquer(K, col); K.box(0, h - 0.75, 0, hw * 2 + 1.2, 0.24, 0.2, { b: 0.03 }); K.box(0, h - 0.4, 0, 0.24, 0.6, 0.18, NB);
  const arc = (o, e) => Array.from({ length: 11 }, (_, i) => { const u = i / 5 - 1; return [u * (hw + e), h + o + u * u * u * u * 0.35, 0]; });
  K.sweep(arc(0, 0.9), [[-0.14, -0.14], [0.14, -0.14], [0.14, 0.14], [-0.14, 0.14]]);
  K.mat(P.ink, 'plain', CFX.enamel); K.sweep(arc(0.24, 1.15), [[-0.2, -0.1], [0.2, -0.1], [0.26, 0.1], [-0.26, 0.1]]);
}

/** Wisteria pergola over a walk, spanning X. */
export function pergola(C, hw = 1.8, len = 5, h = 3.0, bloom = 0xb070f0) {
  const { K } = C, n = Math.max(1, Math.round(len / 2.5));
  K.mat(P.woodDark, 'wood');
  for (let i = 0; i <= n; i++) for (const s of [-1, 1]) K.box(s * hw, h / 2, -len / 2 + (i * len) / n, 0.18, h + 0.2, 0.18, { b: 0.02 });
  for (const s of [-1, 1]) K.box(s * hw, h, 0, 0.16, 0.2, len + 0.8, NB);
  for (let z = -len / 2 - 0.2; z <= len / 2 + 0.3; z += 0.6) K.box(0, h + 0.16, z, hw * 2 + 1.0, 0.12, 0.08, NB);
  for (let z = -len / 2; z <= len / 2 + 0.1; z += 1.1) for (const x of [-hw * 0.6, hw * 0.6]) C.clump(x, h + 0.35, z, 1.3, 0.35, 0.9, { col: P.leaf, bloom, n: 7, size: 1.3 });
  for (let i = 0; i < qn(len * 3, 6); i++) {
    const x = K.rnd(-hw - 0.3, hw + 0.3), z = K.rnd(-len / 2, len / 2), l = K.rnd(0.4, 0.8) * (Math.abs(x) < hw * 0.6 ? 0.7 : 1.1);
    K.mat(K.vary(mix(bloom, 0xe0c0ff, K.R() * 0.5), 0.08), 'plain', FX.leaf); K.phase = K.R();
    K.swayFn = (a, b) => Math.max(0, h - b) * 0.12;
    K.lathe(x, h - l, z, [[0, 0, 1.2], [0.06, l * 0.4, 1.05], [0.11, l * 0.8, 0.9], [0.08, l + 0.1, 0.7]], 5);
    K.swayFn = null;
  }
}

/** Bamboo spout tipping into a stone basin. */
export function shishiOdoshi(C) {
  const { K } = C;
  K.mat(P.stoneDark, 'stone'); K.lathe(0, -0.1, 0.3, [[0.6, 0, 0.7], [0.65, 0.4], [0.55, 0.65], [0.4, 0.65], [0.38, 0.5, 0.6]], 10);
  K.mat(P.water, 'plain', CFX.water); K.lathe(0, 0.48, 0.3, [[0.4, 0], [0, 0]], 10);
  K.mat(P.bamboo, 'plain', FX.gloss);
  for (const s of [-1, 1]) K.cyl(s * 0.16, 0, -0.5, 0.05, 0.05, 0.8, 6);
  K.cyl(0, 0, -1.2, 0.06, 0.06, 1.4, 6); K.rod([0, 1.25, -1.2], [0, 1.2, -0.85], 0.04, 0.04, 5);
  C.spin(0, 0.7, -0.5, [1, 0, 0], 1.3, (S) => { S.mat(0xa8b860, 'plain', FX.gloss); S.rod([0, -0.1, -0.45], [0, 0.1, 0.6], 0.07, 0.07, 7, { bottom: true }); }, 0.35);
  for (let i = 0; i < 7; i++) rock(K, Math.cos(i) * 0.9, 0.05, Math.sin(i * 0.9) * 0.9 - 0.2, 0.25, 0.15, 0.2, P.stone, { n: 6 });
}

/** Raked gravel with set stones. */
export function zenGarden(K, hw, hd) {
  K.mat(0xe6dccb, 'soil'); K.box(0, 0.0, 0, hw * 2, 0.16, hd * 2, NB);
  K.mat(P.woodDark, 'wood');
  for (const s of [-1, 1]) { K.box(0, 0.1, s * hd, hw * 2 + 0.3, 0.3, 0.25, { b: 0.03 }); K.box(s * hw, 0.1, 0, 0.25, 0.3, hd * 2, { b: 0.03 }); }
  const groups = [[-hw * 0.5, -0.4, 1.0], [hw * 0.35, 0.6, 0.8], [hw * 0.62, -hd * 0.5, 0.5]];
  K.mat(0xc4b8a4, 'soil');
  const st = Q < 0.6 ? 0.5 : 0.3;
  for (let z = -hd + 0.3; z < hd - 0.2; z += st) {
    // break the lines around each group
    let x0 = -hw + 0.2; const cuts = groups.filter(([, gz, r]) => Math.abs(z - gz) < r + 0.9).map(([gx, gz, r]) => { const w = Math.sqrt((r + 0.9) ** 2 - (z - gz) ** 2); return [gx - w, gx + w]; }).sort((a, b) => a[0] - b[0]);
    for (const [a, b] of [...cuts, [hw - 0.2, hw]]) { if (a - x0 > 0.1) K.face([[x0, 0.09, z], [a, 0.09, z], [a, 0.09, z + 0.08], [x0, 0.09, z + 0.08]], [0, 1, 0]); x0 = Math.max(x0, b); }
  }
  for (const [x, z, r] of groups) {
    K.mat(0xc4b8a4, 'soil'); for (let k = 1; k <= 3; k++) K.lathe(x, 0.095, z, [[r + k * 0.28, 0], [r + k * 0.28 - 0.08, 0]], 20);
    K.mat(0x6a9a48, 'leaf', FX.leaf); K.ball(x, 0.08, z, r, 0.2, r * 0.9, 10, 4, { wob: 0.1 });
    rock(K, x, 0.5 * r + 0.1, z, r * 0.6, r * 0.95, r * 0.5, 0x8a8688, { lean: 0.2 });
    rock(K, x + r * 0.6, 0.25, z + r * 0.3, r * 0.4, r * 0.4, r * 0.35, 0x9a9494);
  }
}

/** Straw training dummy. */
export function dummy(K) {
  K.mat(P.woodDark, 'wood'); K.cyl(0, -0.2, 0, 0.08, 0.08, 2.0, 6); K.rod([-0.6, 1.35, 0], [0.6, 1.35, 0], 0.05, 0.05, 5, { bottom: true });
  K.mat(P.straw, 'thatch'); K.lathe(0, 0.7, 0, [[0.2, 0], [0.26, 0.4], [0.2, 0.85]], 8); K.ball(0, 1.78, 0, 0.2, 0.22, 0.2, 8, 6);
  K.mat(0x5c3a86, 'cloth'); K.cyl(0, 1.0, 0, 0.27, 0.27, 0.12, 8, { top: false }); K.cyl(0, 1.82, 0, 0.215, 0.2, 0.08, 8, { top: false });
}
/** Archery target on a stand. */
export function target(K) {
  K.mat(P.wood, 'wood'); for (const s of [-1, 1]) K.rod([s * 0.5, 0, 0.2], [s * 0.2, 1.6, -0.1], 0.04, 0.04, 5); K.rod([0, 0, -0.8], [0, 1.5, -0.1], 0.04, 0.04, 5);
  K.push(0, 1.3, 0.05, 0, -0.2);
  K.mat(P.straw, 'thatch'); disc(K, 0, 0, -0.1, 0.6, 0.2, 16, 0.03);
  [[0.52, 0xffffff], [0.4, 0x5c3a86], [0.27, 0xffffff], [0.13, 0xe0509a]].forEach(([r, c], i) => { K.mat(c); disc(K, 0, 0, 0.1 + i * 0.006, r, 0.01, 16, 0); });
  K.pop();
}

/** Wayside shrine. */
export function shrine(K) {
  K.mat(P.stoneDark, 'masonry'); K.box(0, 0.2, 0, 3.0, 0.8, 2.6, { b: 0.05 });
  K.mat(P.stoneLight, 'stone'); K.box(0, 0.65, 0, 3.2, 0.14, 2.8, { b: 0.03 }); K.box(0, 0.15, 1.6, 1.6, 0.4, 0.5, { b: 0.03 });
  K.mat(P.cream, 'plaster'); K.box(0, 1.7, -0.2, 2.0, 2.0, 1.6, NB);
  lacquer(K, 0xd8483a); for (const a of [-1, 1]) for (const b of [-0.8, 0.8]) K.cyl(a * 1.05, 0.7, b, 0.12, 0.11, 2.1, 8);
  K.push(0, 0, 0.6); shoji(K, 0, 1.65, 1.4, 1.5, { frame: 0x8a2a2a, nx: 6, ny: 6, mid: true }); K.pop();
  roof(K, 0, 2.8, 0, 2.1, 1.9, 1.4, { col: 0x4a6a6a, rib: 0x6a8a84, ridge: 0.5, lift: 0.5, hornCol: P.gold });
  K.mat(P.straw, 'rope'); K.tube([[-1.05, 2.6, 0.95], [0, 2.4, 1.0], [1.05, 2.6, 0.95]], (t) => 0.06 + 0.06 * Math.sin(t * Math.PI), 6);
  K.mat(0xffffff); for (const x of [-0.6, 0, 0.6]) K.rbox(x, 2.2, 1.02, 0.1, 0.3, 0.01, 0, 0, 0.3, NB);
  K.mat(P.wood, 'wood'); K.box(0, 0.95, 1.05, 1.0, 0.45, 0.4, { b: 0.02 });
}

/** Long raised flower bed. */
export function bed(C, len, wid = 1.2, bloom = 0xff5a9a) {
  const { K } = C;
  K.mat(0x6a4a34, 'soil'); K.box(0, 0.1, 0, len, 0.4, wid, NB);
  K.mat(P.bambooDry, 'plain', CFX.enamel);
  for (const s of [-1, 1]) {
    for (const y of [0.14, 0.3]) { K.col(K.vary(0xb8a060, 0.08)); K.rod([-len / 2 - 0.05, y, (s * wid) / 2], [len / 2 + 0.05, y, (s * wid) / 2], 0.09, 0.09, 6, { bottom: true, b: 0 }); }
    K.rod([(s * len) / 2, 0.22, -wid / 2], [(s * len) / 2, 0.22, wid / 2], 0.12, 0.12, 6, { bottom: true, b: 0 });
  }
  K.mat(P.woodDark, 'wood'); const n = Math.max(1, Math.round(len / 1.5));
  for (let i = 0; i <= n; i++) for (const s of [-1, 1]) K.box(-len / 2 + (i / n) * len, 0.2, s * (wid / 2 + 0.08), 0.1, 0.6, 0.1, NB);
  const m = Math.max(2, Math.round(len / 0.9));
  for (let i = 0; i < m; i++) bloomMound(K, -len / 2 + ((i + 0.5) / m) * len, 0.42, 0, 0.55, 0.32, wid * 0.45, i % 3 === 2 ? [0xfff4f0, 0xffd0e0] : [bloom, bloom, mix(bloom, 0xffffff, 0.3)], 10);
}

/** Ring of stones around a tree. */
export function treeRing(K, r = 1.3) {
  const n = Math.round(r * 7);
  for (let i = 0; i < n; i++) { const a = (i / n) * TAU; K.mat(K.vary(P.stone, 0.08), 'stone'); K.ball(Math.cos(a) * r, 0.08, Math.sin(a) * r, 0.3, 0.2, 0.26, 6, 4, { wob: 0.15 }); }
}

/** Brazier on a stone foot. */
export function brazier(K) {
  K.mat(P.stoneDark, 'stone'); K.lathe(0, -0.1, 0, [[0.45, 0], [0.4, 0.3], [0.2, 0.5], [0.18, 1.0]], 8);
  K.mat(P.ink, 'plain', FX.gloss); K.lathe(0, 0.9, 0, [[0.15, 0], [0.5, 0.3], [0.52, 0.4], [0.45, 0.4], [0, 0.25]], 10);
  flame(K, 0, 1.15, 0, 0.3, 0.8);
}

/** Tiki torch. */
export function torch(K, h = 2.0) {
  K.mat(P.bambooDry, 'wood'); K.cyl(0, -0.3, 0, 0.05, 0.05, h + 0.3, 5);
  K.mat(0x9a7444, 'thatch'); K.lathe(0, h - 0.1, 0, [[0.06, 0], [0.12, 0.22], [0.11, 0.3], [0, 0.26]], 7);
  flame(K, 0, h + 0.16, 0, 0.1, 0.36);
}

/** Expedition tent with an awning. */
export function safariTent(K, col = 0xd8c49a) {
  const w = 1.8, d = 2.0, h = 1.6, top = 3.0;
  K.mat(P.deck, 'planks'); K.box(0, 0.05, 0.6, w * 2 + 0.4, 0.3, d * 2 + 1.6, { b: 0.02 });
  K.mat(col, 'cloth');
  for (const s of [-1, 1]) {
    K.grid(4, 2, (u, v) => [s * (w - 0.05 * Math.sin(u * 9)), 0.2 + v * (h - 0.2), -d + u * d * 2, 0.8 + v * 0.2], { two: true, su: 4, sv: 1.5 });
    K.grid(6, 3, (u, v) => [s * (w + 0.3) * (1 - v), h - 0.15 + v * (top - h + 0.15) - Math.sin(((u * 3) % 1) * Math.PI) * 0.06, -d - 0.3 + u * (d * 2 + 1.8)], { two: true, su: 5, sv: 2.5 });
    K.grid(1, 3, (u, v) => [s * w * (1 - u * (0.55 - v * 0.3)), 0.2 + v * (h - 0.2), d + u * 0.1], { two: true });
    K.face([[s * w, h, d], [0, h, d], [0, top, d]], [0, 0, 1]); K.face([[s * w, h, d - 0.01], [0, h, d - 0.01], [0, top, d - 0.01]], [0, 0, -1], 0.6);
    K.mat(P.woodDark, 'wood'); K.cyl(s * (w + 0.2), 0, d + 1.4, 0.05, 0.05, h - 0.1, 5); K.mat(col, 'cloth');
  }
  K.face([[-w, 0.2, -d], [w, 0.2, -d], [w, h, -d], [0, top, -d], [-w, h, -d]], [0, 0, -1]);
  K.mat(0x5a4a38, 'cloth'); K.face([[-w, 0.2, -d + 0.02], [w, 0.2, -d + 0.02], [w, h, -d + 0.02], [0, top, -d + 0.02], [-w, h, -d + 0.02]], [0, 0, 1]);
  K.mat(P.olive, 'cloth'); K.box(-0.8, 0.5, -0.5, 0.9, 0.2, 2.0, { b: 0.05 }); for (const s of [-1, 1]) K.beam([s * (w + 0.3), h - 0.2, -d - 0.3], [s * (w + 0.3), h - 0.2, d + 1.5], 0.03, 0.2, NB);
  K.mat(P.woodDark, 'wood'); K.cyl(0, 0, d + 1.4, 0.05, 0.05, top, 5); K.rod([0, top, -d - 0.4], [0, top, d + 1.6], 0.05, 0.05, 5);
  lamp(K); K.ball(0.5, 1.9, d + 0.6, 0.12, 0.16, 0.12, 6, 4);
}
