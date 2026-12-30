import { FX, mix, mul, archPts, curve } from '../../../../hd/town/kit.js';
import { wall, hole, windowUnit, archWindow, door, gableRoof, gableFill, roundWindow, tuft } from '../../../../hd/town/parts.js';
import { CFX } from '../../../../hd/world/civic/mat.js';
import * as c from '../../../../hd/world/civic/common.js';
import { COL, TAU, count, HIBISCUS, LANTERNS, hibiscus, paperLantern, amphora, pottedPlant } from './town-kit.js';
import { hooks } from './town-world.js';

// Island houses: whitewashed walls on basalt footings under barrel-tiled terracotta roofs.

const VARIANTS = {
  cin_h1: { kind: 'bath', wall: 0xfbf0dc, acc: 0x2a8a8a, flowers: [0xf0303a, 0xff5a7a] },
  cin_h2: { kind: 'quiz', wall: 0xfdf3e2, acc: 0x3a6ab0, flowers: [0xff8a2a, 0xffc83a] },
  cin_h3: { kind: 'glass', wall: 0xf8dcc0, acc: 0x8a3a6a, flowers: [0xff4a8a, 0xfff0e0] },
};
const ORDER = Object.values(VARIANTS);

const roofOf = (col) => ({ col, alt: mix(col, 0xf0a060, 0.35), trim: COL.woodDark, under: COL.wood, ridge: mul(col, 0.85), arch: 0.1, round: 0.05, tw: 0.46, step: 0.46, lite: true, flare: 0.15 });
const footing = (K, hw, hd, h = 0.7, gap = 0.95) => c.plinth(K, hw, hd, h, { gap, col: COL.basalt, cols: COL.basalts, cap: COL.lime, row: 0.35 });

/** Bougainvillea spilling over a wall. */
function bougainvillea(K, x, y, w, h, col = 0xe83a8a) {
  const n = count(w * h * 5, 6);
  for (let i = 0; i < n; i++) {
    const u = K.R(), v = K.R(), px = x + (u - 0.5) * w * (1 - v * 0.5), py = y - v * h * (0.4 + 0.6 * Math.sin(u * 3.1));
    const r = K.rnd(0.2, 0.36);
    K.mat(K.vary(i % 3 ? col : 0x3f7a3a, 0.12), 'leaf', FX.leaf);
    tuft(K, px, py, 0.18, r, r * 0.85, 0.2, 5);
  }
}

function hangLantern(K, x, y, col) {
  K.mat(COL.iron, 'plain'); K.rod([x, y + 0.45, 0], [x, y + 0.45, 0.45], 0.025, 0.025, 4);
  K.rod([x, y + 0.45, 0.42], [x, y + 0.25, 0.42], 0.012, 0.012, 3);
  paperLantern(K, x, y, 0.42, 0.9, col);
}

/** Split cloth curtain over a doorway. */
function noren(C, x, y, w, h, col) {
  const { K } = C;
  K.mat(COL.woodDark, 'wood'); K.rod([x - w / 2 - 0.1, y, 0.25], [x + w / 2 + 0.1, y, 0.25], 0.03, 0.03, 5, { bottom: true });
  c.sync(K, C.F2, (W) => {
    W.mat(col, 'cloth'); W.phase = W.R();
    for (let i = 0; i < 3; i++) {
      const a = x - w / 2 + (i * w) / 3 + 0.02, b = a + w / 3 - 0.04;
      c.clothGrid(W, 2, 4, (u, v) => [a + (b - a) * u, y - v * h, 0.26], (u, v) => v * v * 0.08, (u, v) => v * h);
      W.col(0xfff4e0);
      for (const e of [0.015, -0.015]) c.clothGrid(W, 2, 1, (u, v) => [a + (b - a) * u, y - h * (0.72 + v * 0.1), 0.26 + e], () => 0.05, () => h * 0.75);
      W.col(col);
    }
  });
}

function exposedStones(K, w, y0, y1, holes) {
  for (let k = 0; k < 2; k++) {
    const px = K.rnd(-w + 0.8, w - 0.8), py = K.rnd(y0 + 0.3, y1 - 0.8);
    if (holes.some((h) => Math.abs(h.x - px) < h.w / 2 + 0.9 && Math.abs(h.y - py) < h.h / 2 + 0.5)) continue;
    for (const [a, b, s] of [[0, 0, 0.4], [0.42, 0.02, 0.3], [0.2, 0.26, 0.34]]) { K.mat(K.pick(COL.basalts), 'stone'); K.box(px + a, py + b, 0.02, s, 0.22, 0.06, { b: 0.03, skip: 'z' }); }
  }
}

// ---------------- bathhouse ----------------
function bath(C, b, V) {
  const { K } = C, H = hooks(C), hw = b.w / 2 - 0.1, hd = b.d / 2 - 0.1, F0 = 0.7, T = 3.7;
  footing(K, hw, hd, F0, 1.1);
  const D = hole(0, 1.4, 1.9, 2.6);
  c.allSides(K, hw, hd, (w, i) => {
    const ws = (i === 0 ? [-2.85, 2.85] : i === 2 ? [-2, 2] : [0]).map((x) => hole(x, 2.2, i % 2 ? 1.8 : 1.3, 1.3));
    K.mat(V.wall, 'plaster'); wall(K, -w, w, 0, T, i === 0 ? [D, ...ws] : ws);
    ws.forEach((h) => {
      windowUnit(K, h.x, h.y, h.w, h.h, { trim: COL.wood, cols: 4, rows: 3, lit: true, reveal: COL.woodDark });
      K.mat(COL.woodDark, 'wood'); K.rbox(h.x, h.y1 + 0.35, 0.3, h.w + 0.5, 0.06, 0.7, 0.35, 0, 0, { b: 0.01 });
    });
    // bamboo wainscot
    K.mat(COL.bamboo, 'wood');
    const spans = i === 0 ? [[-w, -1.2], [1.2, w]] : [[-w, w]];
    for (const [a, e] of spans) { K.box((a + e) / 2, F0 + 0.4, 0.04, e - a, 0.6, 0.08, { b: 0, grain: 1, skip: 'z' }); K.mat(COL.woodDark, 'wood'); K.box((a + e) / 2, F0 + 0.72, 0.07, e - a, 0.08, 0.1, { b: 0 }); K.mat(COL.bamboo, 'wood'); }
    if (i === 0) {
      door(K, 0, 0.1, 1.9, 2.6, { double: true, col: 0x8a5a3a, frame: COL.woodDark, wall: V.wall, rise: 0.2, peep: false });
      noren(C, 0, 2.65, 1.9, 0.85, V.acc);
      for (const s of [-1, 1]) hangLantern(K, s * 1.55, 2.5, LANTERNS[0]);
    }
  });
  c.posts(K, hw, hd, F0, T, COL.woodDark, 0.28);
  const roof = roofOf(b.roof);
  const R = c.hipRoof(K, hw + 0.8, hd + 0.8, T + 0.05, 2.2, { ...roof, flare: 0.6, run: 2.8, deck: COL.woodDark, rr: 0.16 });
  // steam cupola
  const cy = R.top;
  K.mat(COL.woodDark, 'wood'); K.box(0, cy + 0.6, 0, 2.6, 1.3, 1.8, { b: 0.03 });
  c.allSides(K, 1.3, 0.9, (w) => { K.mat(0x2a2020); K.box(0, cy + 0.65, 0.01, w * 2 - 0.4, 0.8, 0.02, { b: 0 }); K.mat(COL.woodLight, 'wood'); for (let k = 0; k < 4; k++) K.rbox(0, cy + 0.35 + k * 0.2, 0.05, w * 2 - 0.4, 0.12, 0.04, 0.6, 0, 0, { b: 0 }); });
  c.hipRoof(K, 1.9, 1.5, cy + 1.3, 1.0, { ...roof, flare: 0.6, tw: 0.4, step: 0.36 });
  K.mat(COL.brass, 'plain', FX.gloss); K.lathe(0, cy + 2.3, 0, [[0.2, 0], [0.1, 0.2], [0.18, 0.35], [0, 0.8]], 8);
  H.smoke(0, cy + 1.0, 0, { n: 12, rise: 7, drift: 5, r0: 0.8, r1: 2.6, spread: 1.2, speed: 0.1, alpha: 0.6, hard: 0.5 });
  // porch gable
  K.push(0, 0, hd);
  K.mat(COL.woodDark, 'wood'); for (const s of [-1, 1]) { K.box(s * 1.5, 1.5, 1.3, 0.2, 3.0, 0.2, { b: 0.03 }); K.mat(COL.basalt, 'stone'); K.box(s * 1.5, 0.2, 1.3, 0.4, 0.6, 0.4, { b: 0.05 }); K.mat(COL.woodDark, 'wood'); C.circ(s * 1.5, hd + 1.3, 0.22); }
  K.box(0, 3.0, 1.3, 3.4, 0.22, 0.22);
  K.push(0, 0, 1.4);
  const R2 = c.gableZ(K, { hl: 1.2, hd: 1.6, y: 3.1, rise: 1.0, over: 0.4, x0: -0.4, x1: 2.6, barge1: false, rafters: false, sagY: 0, ...roof, flare: 0.5, rr: 0.14 });
  K.mat(V.wall, 'plaster'); gableFill(K, R2, 1.6, 3.1, 0);
  K.pop();
  c.sign(C, 'BATHS', 0, 3.45, 1.45, 1.5, 0.42, { bg: '#6a4028', fg: '#fff0d0', frame: COL.woodDark, tex: 'wood', f: 0.06, px: 80 });
  K.pop();
  c.steps(K, hd, 2.4, COL.basaltLight);
  // tall basalt chimney on the left flank
  const chx = -hw - 0.6;
  K.mat(COL.basalt, 'masonry'); K.cyl(chx, -0.3, -1.2, 0.85, 0.5, 9.5, 10, { k0: 0.7 });
  K.mat(V.wall, 'plaster'); for (const y of [6.5, 7.6]) K.cyl(chx, y, -1.2, 0.62 - (y - 6.5) * 0.04, 0.6 - (y - 6.5) * 0.04, 0.4, 10, { top: false });
  K.mat(COL.iron, 'plain'); K.cyl(chx, 9.1, -1.2, 0.62, 0.62, 0.3, 10);
  H.smoke(chx, 9.5, -1.2, { n: 12, rise: 10, drift: 8, r0: 0.6, r1: 2.8, speed: 0.1, alpha: 0.6, hard: 0.6, far: 260 });
  C.circ(chx, -1.2, 0.85); H.take(chx, -1.2, 1.3);
  // wooden tubs and buckets
  const tub = (x, z, r) => {
    K.mat(COL.woodLight, 'planks'); K.lathe(x, 0, z, [[r * 0.9, 0, 0.7], [r, r * 0.9], [r * 0.88, r * 0.9], [r * 0.85, r * 0.6, 0.6]], 12);
    K.mat(COL.iron); K.lathe(x, r * 0.5, z, [[r * 0.98, 0], [r * 0.99, 0.06]], 12);
    c.pool(K, c.polyPts(r * 0.87, 12).map(([a, q]) => [x + a, z + q]), r * 0.75, 0x60c8d0);
  };
  tub(3.0, hd + 0.8, 0.6); tub(3.9, hd + 0.6, 0.3); tub(3.6, hd + 1.3, 0.25);
  H.smoke(3.0, 0.6, hd + 0.8, { n: 5, rise: 2.5, drift: 1, r0: 0.3, r1: 0.9, alpha: 0.35 });
  C.circ(3.2, hd + 0.9, 0.8);
  hibiscus(K, -3.0, 0, hd + 0.7, 0.75, V.flowers); C.circ(-3.0, hd + 0.7, 0.6);
  hibiscus(K, hw + 0.7, 0, 1.5, 0.8, V.flowers); C.circ(hw + 0.7, 1.5, 0.6);
  return 7;
}

// ---------------- quiz house ----------------
function quiz(C, b, V) {
  const { K } = C, hw = b.w / 2 - 0.1, hd = b.d / 2 - 0.1, F0 = 0.7, M = 3.5, T = 6.2;
  footing(K, hw, hd, F0);
  const D = hole(0, 1.4, 1.5, 2.6);
  const win = (h, o) => windowUnit(K, h.x, h.y, h.w, h.h, { trim: 0xfff8ec, shutter: V.acc, louver: true, sw: 0.42, boxCol: COL.terra, ...o });
  c.allSides(K, hw, hd, (w, i) => {
    const xs = i % 2 ? [0] : [-2.6, 2.6];
    const lo = xs.map((x) => hole(x, 2.15, 1.1, 1.4)), up = (i === 0 ? [-2.6, 0, 2.6] : xs).map((x) => (i === 0 && !x ? hole(0, M + 1.15, 1.3, 2.1) : hole(x, M + 1.35, 1.0, 1.4)));
    const all = [...lo, ...up, ...(i === 0 ? [D] : [])];
    K.mat(V.wall, 'plaster'); wall(K, -w, w, 0, T, all);
    exposedStones(K, w, F0, T, all);
    lo.forEach((h, k) => win(h, { lit: i === 0 && k === 1, flowers: i === 0 ? V.flowers : null }));
    up.forEach((h, k) => (i === 0 && k === 1 ? windowUnit(K, h.x, h.y, h.w, h.h, { trim: V.acc, rows: 4, lit: true }) : win(h, { flowers: i === 0 ? V.flowers : null, lit: k === 0 && i === 2 })));
    K.mat(COL.lime, 'stone'); K.box(0, M, 0.06, w * 2 + 0.2, 0.2, 0.16, { b: 0.02, skip: 'z' });
    if (i === 0) {
      door(K, 0, 0.1, 1.5, 2.6, { col: V.acc, frame: COL.lime, stoneFrame: true, wall: V.wall, rise: 0.6 });
      bougainvillea(K, -hw + 0.6, T - 0.2, 1.8, 3.2);
      bougainvillea(K, hw - 0.5, T - 0.3, 1.2, 2.0);
    }
    if (i === 1) bougainvillea(K, 1.8, T - 0.3, 2.2, 3.5);
  });
  c.quoins(K, hw, hd, F0 + 0.1, T, COL.basaltLight, 0.8);
  const roof = roofOf(b.roof);
  const R = gableRoof(K, { hl: hw, hd, y: T, rise: 2.0, over: 0.7, gover: 0.5, ...roof });
  for (const i of [1, 3]) c.facade(K, i, hw, hd, () => { K.mat(V.wall, 'plaster'); gableFill(K, R, hd, T, hw); roundWindow(K, 0, T + 0.8, 0.4, { frame: V.acc, trim: V.acc }); });
  // whitewashed chimney with a little tiled cap
  K.mat(V.wall, 'plaster'); K.box(2.8, T + 1.6, -1.2, 0.8, 3.0, 0.8, { b: 0.05 });
  K.mat(0x2a2020); K.box(2.8, T + 3.3, -1.2, 0.6, 0.4, 0.6, { b: 0 });
  K.mat(b.roof, 'clay'); K.lathe(2.8, T + 3.5, -1.2, [[0.7, 0], [0, 0.5]], 4, { a0: 0.785 });
  // question-mark weathervane
  K.mat(COL.iron, 'plain', FX.gloss); K.rod([-2.5, R.top - 0.2, 0], [-2.5, R.top + 1.2, 0], 0.04, 0.03, 5);
  C.spin(-2.5, R.top + 1.9, 0, [0, 1, 0], 0.8, (S) => {
    S.mat(COL.brass, 'plain', FX.gloss);
    S.tube(curve([[-0.4, 0.3, 0], [-0.3, 0.7, 0], [0.1, 0.8, 0], [0.4, 0.5, 0], [0.3, 0.15, 0], [0, -0.05, 0], [0, -0.35, 0]], 16), 0.1, 6, { cap: true });
    S.ball(0, -0.65, 0, 0.13, 0.13, 0.13, 8, 6);
  }, 0.6);
  K.push(0, 0, hd);
  // balcony
  K.mat(COL.lime, 'stone'); K.box(0, M + 0.05, 0.5, 2.8, 0.18, 1.0, { b: 0.04 });
  for (const s of [-1, 1]) K.beam([s * 1.0, M - 0.6, 0.05], [s * 1.0, M, 0.8], 0.2, 0.2);
  c.railing(K, [-1.35, M + 0.14, 0.95], [1.35, M + 0.14, 0.95], 0.9, COL.iron, { gap: 0.22 });
  for (const s of [-1, 1]) c.railing(K, [s * 1.35, M + 0.14, 0.05], [s * 1.35, M + 0.14, 0.95], 0.9, COL.iron, { gap: 0.3 });
  pottedPlant(K, -1.0, M + 0.14, 0.6, 0.8, V.flowers[0]);
  c.sign(C, 'QUIZ HOUSE', 0, M + 0.62, 1.0, 1.9, 0.4, { bg: '#2e5a9a', fg: '#fff4dc', frame: COL.brass, f: 0.05, d: 0.06, px: 80 });
  c.sign(C, 'BACK NEVER', 0, 1.5, -0.1, 0.8, 0.3, { bg: '#fff6dc', fg: '#a8321e', f: 0, style: 'sans', shadow: null, px: 64 });
  for (const s of [-1, 1]) hangLantern(K, s * 1.35, 2.5, LANTERNS[1]);
  K.pop();
  c.steps(K, hd, 2.2, COL.lime);
  // chalkboard easel and stacks of books
  K.push(2.4, 0, hd + 1.2, -0.3);
  K.mat(COL.wood, 'wood'); for (const s of [-1, 1]) K.rod([s * 0.45, 0, 0.2], [s * 0.35, 1.8, -0.1], 0.03, 0.03, 4); K.rod([0, 0, -0.6], [0, 1.7, -0.1], 0.03, 0.03, 4);
  K.push(0, 1.2, 0.05, 0, -0.16); K.box(0, 0, 0, 1.1, 0.85, 0.06);
  C.text('2+2=?', 0, 0, 0.04, 0.98, 0.72, { bg: '#2e4a40', fg: '#f4f4ec', style: 'sans', shadow: null, size: 0.4 }, 96);
  K.pop(); K.pop();
  C.circ(2.4, hd + 1.1, 0.5);
  const books = [0xc8402e, 0x3a6ab0, 0xe0a040, 0x3a8a5a, 0x8a4a8a];
  for (const [x, z, n] of [[-2.2, hd + 0.8, 6], [-2.8, hd + 0.9, 4], [3.4, hd + 0.7, 5]]) for (let i = 0; i < n; i++) { K.mat(books[(i + n) % 5], 'cloth'); K.rbox(x, 0.07 + i * 0.13, z, 0.5, 0.12, 0.36, 0, K.rnd(-0.4, 0.4), 0, { b: 0.01 }); }
  C.circ(-2.5, hd + 0.85, 0.5);
  pottedPlant(K, -3.8, 0, hd + 0.6, 1.4, V.flowers[1]);
  return 9;
}

// ---------------- glassblower ----------------
function glassShop(C, b, V) {
  const { K } = C, H = hooks(C), hw = b.w / 2 - 0.1, hd = b.d / 2 - 0.1, F0 = 0.8, T = 4.0;
  footing(K, hw, hd, F0, 1.0);
  const D = hole(0, 1.45, 1.6, 2.7);
  const GEMS = [0x30c0c0, 0xff7040, 0x9070ff, 0x60d060, 0xffc030, 0x4090ff];
  const vase = (x, y, z, s, col) => { K.mat(col, 'plain', CFX.dome); K.lathe(x, y, z, [[0.08, 0], [0.16, 0.12], [0.15, 0.25], [0.06, 0.38], [0.09, 0.48], [0, 0.46]].map(([r, h]) => [r * s, h * s]), 8); };
  c.allSides(K, hw, hd, (w, i) => {
    const ws = i === 0 ? [hole(-2.5, 2.2, 1.7, 1.6)] : i === 2 ? [hole(-1.6, 2.3, 1.0, 1.5), hole(1.6, 2.3, 1.0, 1.5)] : [hole(0, 2.3, 1.1, 1.6)];
    K.mat(V.wall, 'plaster'); wall(K, -w, w, 0, T, i === 0 ? [D, ...ws] : ws);
    if (i === 0) {
      door(K, 0, 0.1, 1.6, 2.7, { col: V.acc, frame: COL.lime, stoneFrame: true, wall: V.wall, rise: 0.7 });
      c.shopWindow(K, ws[0], { frame: COL.wood, tex: 'wood', bg: 0xffd8a0, side: 0xd8b890, d: 0.45 }, (h, z) => {
        for (let r = 0; r < 2; r++) {
          const y = h.y0 + 0.05 + r * 0.75;
          K.mat(COL.wood, 'wood'); K.box(h.x, y, z + 0.22, h.w, 0.06, 0.4, { b: 0 });
          for (let k = 0; k < 4; k++) vase(h.x0 + 0.28 + k * 0.38, y + 0.03, z + 0.22, 0.8 + ((k + r) % 2) * 0.3, GEMS[(k + r * 2) % 6]);
        }
      });
      archWindow(K, 2.5, 1.4, 1.1, 1.7, { trim: COL.lime, key: COL.terra, sill: COL.lime, lit: true });
      // stained glass rose
      for (let k = 0; k < 8; k++) { const a = (k / 8) * TAU, e = a + TAU / 8; K.mat(mul(GEMS[k % 6], 0.8), 'plain', CFX.lamp); K.face([[2.5, 2.55, 0.05], [2.5 + Math.cos(a) * 0.4, 2.55 + Math.sin(a) * 0.4, 0.05], [2.5 + Math.cos(e) * 0.4, 2.55 + Math.sin(e) * 0.4, 0.05]], [0, 0, 1]); }
      hangLantern(K, 1.35, 2.6, LANTERNS[2]);
    } else ws.forEach((h, k) => archWindow(K, h.x, h.y0, h.w, h.h, { recess: true, trim: COL.lime, reveal: COL.lime, wall: V.wall, key: COL.terra, sill: COL.lime, lit: (i + k) % 2 === 0 }));
  });
  // flat terrace roof with a curved parapet, and a small upper room
  K.mat(COL.lime, 'stone'); c.cornice(K, hw, hd, T - 0.1, 0.25, 0.35);
  K.mat(COL.terra, 'clay'); K.box(0, T + 0.22, 0, hw * 2 + 0.3, 0.1, hd * 2 + 0.3, { b: 0 });
  K.mat(V.wall, 'plaster'); c.band(K, hw, hd, T + 0.25, [[0.05, 0], [0.05, 0.7], [-0.2, 0.7], [-0.2, 0]]);
  K.mat(b.roof, 'clay'); c.band(K, hw, hd, T + 0.95, [[0.12, 0], [0.1, 0.1], [-0.08, 0.2], [-0.26, 0.1]]);
  // bell gable over the door
  K.push(0, T + 0.2, hd - 0.1);
  K.mat(V.wall, 'plaster');
  const g = [[-1.8, 0], [1.8, 0], [1.8, 0.9], [1.2, 1.1], [0.9, 1.6], [0.7, 2.3], [0.35, 2.65], [0, 2.75], [-0.35, 2.65], [-0.7, 2.3], [-0.9, 1.6], [-1.2, 1.1], [-1.8, 0.9]];
  K.extrude(g, -0.2, 0.2, { b: 0.05 });
  K.mat(b.roof, 'clay'); K.tube(g.slice(2).map(([x, y]) => [x, y + 0.03, 0]), 0.13, 6, { cap: true });
  K.mat(0x3a2a30); K.face(archPts(0.7, 1.0, 0.35, 8).map(([x, y]) => [x, y + 1.3, 0.21]), [0, 0, 1]);
  K.mat(COL.brass, 'plain', FX.gloss); K.lathe(0, 1.5, 0.25, [[0.25, 0], [0.16, 0.15], [0.12, 0.4], [0, 0.48]], 10);
  K.pop();
  // upper studio
  K.push(-1.6, T + 0.25, -1.3);
  const uw = 2.0, ud = 1.7, uh = 2.4;
  c.allSides(K, uw, ud, (w, i) => { K.mat(0xfbf0dc, 'plaster'); wall(K, -w, w, 0, uh); archWindow(K, 0, 0.8, 0.9, 1.2, { trim: V.acc, sill: COL.lime, lit: i === 0, bars: 1 }); });
  c.hipRoof(K, uw + 0.45, ud + 0.45, uh, 1.3, { ...roofOf(b.roof), tw: 0.42, step: 0.4 });
  K.pop();
  // pergola on the terrace with glass floats
  K.mat(COL.wood, 'wood');
  for (const [x, z] of [[1.0, 0.6], [3.4, 0.6], [1.0, 2.8], [3.4, 2.8]]) K.box(x, T + 1.4, z, 0.14, 2.3, 0.14, { b: 0.02 });
  for (const z of [0.6, 2.8]) K.box(2.2, T + 2.55, z, 3.0, 0.16, 0.12, { b: 0.02 });
  for (let i = 0; i < 6; i++) K.box(0.9 + i * 0.52, T + 2.68, 1.7, 0.08, 0.12, 2.8, { b: 0 });
  for (let i = 0; i < 5; i++) { K.mat(GEMS[i], 'plain', CFX.dome); K.ball(1.2 + i * 0.5, T + 2.1 - (i % 2) * 0.25, 2.8, 0.16, 0.16, 0.16, 8, 6); }
  for (let i = 0; i < count(8, 4); i++) { K.mat(K.vary(i % 2 ? 0xe83a8a : 0x4a8a3a, 0.1), 'leaf', FX.leaf); tuft(K, 1.0 + K.R() * 2.4, T + 2.8, 0.6 + K.R() * 2.2, 0.45, 0.2, 0.45, 6); }
  pottedPlant(K, -3.2, T + 0.27, 2.5, 1.3, HIBISCUS[0]); pottedPlant(K, -2.2, T + 0.27, 2.7, 1.0, HIBISCUS[3]);

  K.push(0, 0, hd);
  c.awning(C, -2.5, 2.3, 3.55, 0.9, 0.4, V.acc, 0xfff0dc);
  c.sign(C, 'GLASSWORKS', 0, 3.55, 0.05, 2.4, 0.45, { bg: '#7a2e5e', fg: '#ffe8c0', frame: COL.brass, f: 0.05, d: 0.08, px: 80 });
  K.pop();
  c.steps(K, hd, 2.3, COL.lime);
  // beehive kiln on the right flank
  const kx = hw + 1.5, kz = -0.6;
  K.mat(COL.basalt, 'stone'); K.cyl(kx, -0.3, kz, 1.5, 1.45, 0.9, 14);
  K.mat(0xc06a44, 'masonry'); K.lathe(kx, 0.6, kz, [[1.35, 0, 0.8], [1.35, 0.6], [1.15, 1.4], [0.7, 2.1], [0.4, 2.4], [0.35, 4.6], [0.45, 4.7], [0.45, 4.9], [0.25, 4.9, 0.3]], 14);
  K.push(kx, 0.7, kz + 1.33);
  K.mat(0xffffff, 'plain', CFX.fire);
  { const ids = archPts(0.8, 0.8, 0.4, 8).map(([x, y]) => K.rawUV(K.v(x, y, 0.06, 0, 0, 1), 0, y / 0.8)); for (let i = 1; i < ids.length - 1; i++) K.otri(ids[0], ids[i], ids[i + 1]); }
  K.mat(COL.iron, 'plain', FX.gloss); K.tube(archPts(0.9, 0.85, 0.45, 8).map(([x, y]) => [x, y, 0.08]), 0.08, 4);
  K.pop();
  H.glow(kx, 1.1, kz + 1.8, 1.8, [0.5, 0.18, 0.04]);
  H.smoke(kx, 5.6, kz, { n: 8, rise: 7, r0: 0.4, r1: 1.8, alpha: 0.45, col: 0xb0a8a8 });
  C.circ(kx, kz, 1.5); H.take(kx, kz, 2);
  // display table of wares
  K.push(2.6, 0, hd + 1.0);
  K.mat(COL.wood, 'wood'); K.box(0, 0.8, 0, 1.8, 0.08, 0.8); for (const sx of [-0.8, 0.8]) for (const sz of [-0.3, 0.3]) K.box(sx, 0.4, sz, 0.08, 0.8, 0.08, { b: 0 });
  for (let i = 0; i < 6; i++) vase(-0.6 + (i % 3) * 0.6, 0.84, i < 3 ? -0.18 : 0.18, 0.9 + (i % 2) * 0.4, GEMS[i]);
  K.pop();
  C.rect(2.6, hd + 1.0, 0.9, 0.4);
  amphora(K, -2.0, 0, hd + 0.6, 1.2); amphora(K, -2.7, 0, hd + 0.7, 0.9, 0xc08050); pottedPlant(K, -3.5, 0, hd + 0.6, 1.3, V.flowers[0]);
  C.rect(-2.8, hd + 0.65, 1.1, 0.35);
  return 8;
}

export function house(C, b) {
  let V = VARIANTS[b.id];
  if (!V) { let h = 0; for (const ch of String(b.id)) h = (h * 31 + ch.charCodeAt(0)) % 997; V = ORDER[(h + ((b.roof || 0) & 7)) % 3]; }
  return V.kind === 'bath' ? bath(C, b, V) : V.kind === 'quiz' ? quiz(C, b, V) : glassShop(C, b, V);
}
