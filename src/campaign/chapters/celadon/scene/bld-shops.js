import { FX, CFX, mix, mul, c, HP, TAU, LOW, cnt, COL, ASHLAR, BLOOMS, hole, glass, wall, archPts, circlePts, curve, flower, leaf, brass, iron, enamel, stoneM, quadXY, block, strip, arc, moulding, archPath, roofOf, hip, gable, gableZ, gableFill, footing, rustic, pilaster, course, entablature, pediment, win, entry, stoop, ironRail, balcony, corbel, bracket, cresting, finial, stoneUrn, sconce, clump, fbox, trail, ivyPatch, clearOf, garland, wisteria, topiaryPot, trough, mansard, lucarne, domeAwning, stack, plaque, hangSign, lantern, roundWindow } from './bld-kit.js';

// Café Céladon and the Petal & Thread boutique.

// ================================================================ café
const TERRA = 0xd8703e, BOTTLE = 0x2e6a50;

function cup(K, s = 1, col = 0xfff8ee, band = TERRA) {
  K.push(0, 0, 0, 0, 0, 0, s);
  enamel(K, col);
  K.lathe(0, -0.5, 0, [[0, 0], [0.7, 0.02], [0.95, 0.12], [0.9, 0.16], [0.4, 0.1], [0, 0.1]], 20);
  K.lathe(0, -0.4, 0, [[0.3, 0], [0.5, 0.15], [0.62, 0.5], [0.66, 0.85], [0.6, 0.85], [0.56, 0.7]], 20, { crease: 0.4 });
  K.torus(0.68, 0.08, 0, 0.22, 0.07, 12, 6);
  enamel(K, band); K.lathe(0, -0.4, 0, [[0.6, 0.42], [0.645, 0.62]], 20);
  K.mat(0x6a3a20, 'plain', FX.gloss); K.lathe(0, 0.32, 0, [[0.58, 0], [0, 0]], 16);
  K.mat(0xfff0d8); K.lathe(0, 0.33, 0, [[0.25, 0], [0, 0]], 10);
  K.pop();
}
function cake(K, x, y, z, r, col, icing = 0xfff4ec) {
  brass(K); K.lathe(x, y, z, [[r * 0.5, 0], [0.03, 0.05], [0.03, 0.2], [r * 1.2, 0.24], [0, 0.25]], 10);
  K.mat(col); K.cyl(x, y + 0.25, z, r, r, r * 0.8, 12);
  enamel(K, icing); K.cyl(x, y + 0.25 + r * 0.65, z, r * 1.04, r, r * 0.22, 12);
  K.mat(0xe8304a, 'plain', FX.gloss); for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU; K.ball(x + Math.cos(a) * r * 0.6, y + 0.3 + r * 0.87, z + Math.sin(a) * r * 0.6, 0.05, 0.06, 0.05, 5, 4); }
}
function pastries(K, h, z, k) {
  const zz = z + 0.35;
  K.mat(0xf4ece0, 'stone'); K.box(h.x, h.y0 + 0.15, zz, h.w, 0.3, 0.55, { b: 0.02 });
  const y = h.y0 + 0.3;
  cake(K, h.x - h.w * 0.3, y, zz, 0.26, k ? 0x7a4a30 : 0xf0a0b0, k ? 0x4a2a20 : 0xfff4ec);
  cake(K, h.x + h.w * 0.3, y, zz, 0.24, k ? 0xa8d890 : 0xf0d080, 0xffffff);
  // macaron tower
  for (let r = 0; r < 5; r++) { const n = 6 - r, rr = 0.26 - r * 0.05; for (let i = 0; i < n; i++) { const a = (i / n) * TAU; K.mat([0xff9ab8, 0xa8e0a0, 0xffe080, 0xc8a8ff, 0xffb080][r], 'plain', CFX.enamel); K.ball(h.x + Math.cos(a) * rr, y + 0.08 + r * 0.13, zz + Math.sin(a) * rr * 0.8, 0.09, 0.06, 0.09, 6, 4); } }
  // shelf of jars and pendant lamps
  K.mat(COL.wood, 'wood'); K.box(h.x, h.y0 + 1.35, z + 0.12, h.w, 0.05, 0.24, { b: 0 });
  for (let i = 0; i < 7; i++) { K.mat([0x6ab0a0, 0xe8a060, 0xf4ece0][i % 3], 'plain', FX.gloss); K.cyl(h.x0 + 0.3 + (i * (h.w - 0.6)) / 6, h.y0 + 1.37, z + 0.12, 0.09, 0.09, 0.2 + (i % 2) * 0.08, 7); }
  for (const s of [-1, 1]) { iron(K); K.rod([h.x + s * 0.7, h.y1, zz], [h.x + s * 0.7, h.y1 - 0.35, zz], 0.01, 0.01, 3); brass(K); K.lathe(h.x + s * 0.7, h.y1 - 0.5, zz, [[0.16, 0], [0.04, 0.16]], 8); K.mat(0xffd890, 'plain', FX.glow); K.ball(h.x + s * 0.7, h.y1 - 0.52, zz, 0.07, 0.07, 0.07, 6, 4); }
}
const menu = {
  id: 'celmenu', bg: '#26342e',
  art(g, w, h, font) {
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#ffe0a0'; g.font = font('serif', h * 0.15); g.fillText('Menu du Jour', w / 2, h * 0.13, w * 0.9);
    g.font = font('sans', h * 0.075);
    ['Tarte aux Baies', 'Mille-feuille', 'Thé Céladon', 'Croissant', 'Macarons'].forEach((t, i) => { g.fillStyle = i % 2 ? '#f8f0e0' : '#ffb0a0'; g.fillText(t, w / 2, h * (0.32 + i * 0.13), w * 0.85); });
  },
};
/** Painted timber shopfront pilaster. */
function shopPier(K, x, h, col, w = 0.4) {
  enamel(K, col); K.box(x, h / 2, 0.12, w, h, 0.26, { b: 0.03, skip: 'z' });
  K.box(x, 0.3, 0.15, w + 0.1, 0.6, 0.32, { b: 0.03, skip: 'z' });
  corbel(K, x, h + 0.75, 0.42, 0.9, col, w);
  brass(K); block(K, x, h * 0.55, w * 0.4, h * 0.6, 0.02, 0.25);
}

export function diner(C, b) {
  const { K } = C, E = b.d / 2, hw = b.w / 2 - 0.4, hd = E - 0.8, zc = -0.4, F0 = 4.3, H = 7.6, WALL = 0xf8e4c4;
  K.push(0, 0, zc);
  footing(K, hw, hd, 0.4, 1.2);
  c.allSides(K, hw, hd, (w, i) => {
    const front = i === 0, xs = i % 2 ? [-1.9, 1.9] : [-3.8, 0, 3.8];
    const up = xs.map((x) => hole(x, F0 + 1.75, 1.2, 1.9));
    K.mat(WALL, 'plaster'); wall(K, -w, w, F0, H, up, [0.93, 1, 0.8]);
    up.forEach((h, k) => win(K, h, { shutter: BOTTLE, sw: 0.48, rows: 3, lit: (i + k) % 3 === 0, curtain: 0xffd8b8, head: 'cap', lite: i === 2, flowers: front || i === 3 ? (k % 2 ? BLOOMS.gold : BLOOMS.coral) : null, boxCol: TERRA }));
    if (front) {
      const D = hole(0, 1.6, 1.8, 3.0), ws = [hole(-3.55, 1.95, 3.3, 2.3), hole(3.55, 1.95, 3.3, 2.3)];
      enamel(K, BOTTLE); wall(K, -w, w, 0, F0, [D, ...ws]);
      entry(K, D, { col: TERRA, single: true, rise: 0.5, trim: COL.ivory, trimTex: 'plain', trimFx: CFX.enamel, wall: BOTTLE, wallTex: 'plain', fw: 0.14, key: false });
      ws.forEach((h, k) => {
        c.shopWindow(K, h, { frame: COL.ivory, bg: 0xffdcae, side: 0xd8b088, d: 0.7, transom: 0.45 }, (q, z) => pastries(K, q, z, k));
        for (let j = 1; j < 6; j++) { enamel(K, COL.ivory); block(K, h.x0 + (h.w * j) / 6, h.y1 - 0.22, 0.04, 0.45, 0.04, -0.08); }
        enamel(K, mul(BOTTLE, 1.3)); for (const s of [-1, 1]) block(K, h.x + s * 0.8, 0.42, 1.3, 0.4, 0.05);
      });
      for (const x of [-w + 0.25, -1.45, 1.45, w - 0.25]) shopPier(K, x, 3.45, BOTTLE);
      enamel(K, BOTTLE); K.box(0, 3.85, 0.15, w * 2, 0.85, 0.3, { b: 0.03, skip: 'z' });
      enamel(K, COL.ivory); K.box(0, 4.35, 0.22, w * 2 + 0.3, 0.16, 0.5, { b: 0.04 });
      plaque(C, 'Café Céladon', 0, 3.88, 0.3, 6.4, 0.72, { bg: '#235a44', fg: '#ffd890', size: 0.95, track: 0.05, f: 0.05, d: 0.05 });
      for (const s of [-1, 1]) plaque(C, s < 0 ? 'Pâtisserie' : 'Salon de Thé', s * 4.55, 3.88, 0.3, 2.1, 0.5, { bg: '#235a44', fg: '#fff0d8', edge: null, size: 0.8, track: 0.02, f: 0.04, d: 0.04, px: 64 });
      c.awning(C, 0, w * 2 - 0.6, 3.42, 1.75, 0.6, TERRA, 0xfff2dc, { arm: COL.brass, bow: 0.05 });
      // festoon lights under the awning
      for (let j = 0; j < 14; j++) { K.mat(0xffc870, 'plain', FX.glow); K.ball(-w + 0.8 + (j * (w * 2 - 1.6)) / 13, 2.72 - Math.sin((j % 4) / 4 * Math.PI) * 0.08, 1.5, 0.06, 0.07, 0.06, 6, 4); }
    } else {
      const lo = xs.map((x) => hole(x, 2.2, 1.5, 2.1));
      rustic(K, -w, w, 0, F0, lo, ASHLAR[1], 0.6);
      lo.forEach((h, k) => { win(K, h, { arch: 0.5, frame: BOTTLE, wall: ASHLAR[1], lit: true, cols: 3, lite: i === 2 }); if (i === 3) c.awning(C, h.x, 1.9, h.y1 + 0.55, 0.8, 0.5, TERRA, 0xfff2dc); });
      const skip = clearOf([...lo, ...up], 0.55);
      if (i === 1) ivyPatch(K, 0, 0.3, 7, 1.0, { skip, z: 0.1, flowers: BLOOMS.coral });
      if (i === 2) ivyPatch(K, 1.9, 0.3, 6.5, 1.2, { skip, z: 0.1 });
      if (i === 3) ivyPatch(K, 0, 0.3, 6, 0.7, { skip, z: 0.1, flowers: BLOOMS.gold });
    }
  });
  course(K, hw, hd, F0 - 0.05, COL.ivory, 0.14, 0.22);
  stoneM(K, COL.ivory); c.cornice(K, hw, hd, H - 0.35, 0.35, 0.4);
  const roof = roofOf(0x58a888, 0x84c4a0, { round: 0.9 });
  const R = hip(K, hw + 0.5, hd + 0.5, H + 0.15, 2.8, { ...roof, flare: 0.35 });
  cresting(K, [-R.tw, R.top + 0.15, 0], [R.tw, R.top + 0.15, 0], 0.45);
  for (const s of [-1, 1]) { K.push(s * 3.4, H + 0.55, hd - 0.2); lucarne(K, { w: 1.4, h: 1.9, dep: 2.6, roof: 0x3e8a70, frame: BOTTLE, lit: s > 0 }); K.pop(); }
  stack(C, 3.6, -1.8, H, R.top + 1.0, { col: 0xc88a6a, smoke: true });
  // giant steaming cup on a front gable
  K.push(0, 0, hd);
  const R2 = gableZ(K, { hl: 1.5, hd: 1.9, y: H, rise: 1.9, over: 0.35, x0: -0.4, x1: 3.4, barge1: false, rafters: false, sagY: 0, ...roof, trim: COL.ivory, barge: COL.ivory, rr: 0.14 });
  K.mat(WALL, 'plaster'); gableFill(K, R2, 1.9, H, 0);
  roundWindow(K, 0, H + 0.75, 0.5, { trim: COL.ivory, frame: BOTTLE, spokes: true, lit: true });
  K.pop();
  brass(K); K.lathe(0, R.top - 0.3, 0.6, [[0.5, 0], [0.2, 0.5], [0.15, 1.3], [0.5, 1.5]], 10);
  C.spin(0, R.top + 1.85, 0.6, [0, 1, 0], 0.6, (S) => {
    cup(S, 1.4);
    S.mat(0xffffff, 'plain', CFX.enamel);
    for (const o of [-0.3, 0.3]) S.tube(curve([[o, 0.7, 0], [o + 0.2, 1.1, 0], [o - 0.15, 1.5, 0], [o + 0.1, 1.95, 0]], 10), (t) => 0.1 * Math.sin(t * Math.PI) + 0.02, 6);
  });
  K.push(-hw, 0, hd - 0.6, -HP);
  hangSign(C, 0, 5.6, (S) => { enamel(S, BOTTLE); S.push(0, 0, 0, 0, HP); S.cyl(0, -0.05, 0, 0.45, 0.45, 0.1, 16, { bottom: true }); S.pop(); brass(S); S.torus(0, 0, 0, 0.45, 0.05, 16, 4); for (const f of [-1, 1]) { S.push(0, 0, f * 0.06, 0, 0, 0, [1, 1, 0.3]); cup(S, 0.3); S.pop(); } });
  K.pop();
  K.pop();

  const fz = zc + hd;
  stoop(K, fz - 0.3, E, 2.4, { mat: BOTTLE, out: 0.4 });
  for (const s of [-1, 1]) {
    trough(K, s * 3.9, 0, fz + 0.6, 3.4, 0.5, { col: BOTTLE, tex: 'plain', fx: CFX.enamel, cap: COL.ivory, flowers: s < 0 ? BLOOMS.coral : BLOOMS.gold, h: 0.4, tall: 0.7 });
    topiaryPot(K, s * 1.65, 0, fz + 0.75, 0.8, { kind: 'ball', col: TERRA, round: true });
  }
  // chalkboard easel
  K.push(2.6, 0, E - 0.1, -0.3);
  K.mat(COL.wood, 'wood'); for (const s of [-1, 1]) { K.beam([s * 0.4, 0, 0.15], [s * 0.35, 1.6, 0], 0.06, 0.06, { b: 0 }); K.beam([s * 0.4, 0, -0.4], [s * 0.35, 1.6, -0.02], 0.05, 0.05, { b: 0 }); }
  K.push(0, 1.0, 0.08, 0, -0.09); c.sign(C, '', 0, 0, 0, 0.75, 1.0, { ...menu, frame: COL.wood, tex: 'wood', r: 0.03, d: 0.05, f: 0.06, px: 192 }); K.pop();
  K.pop();
  return 10;
}

// ================================================================ boutique
const ROSE = 0xd8607e, BLUSH = 0xf8dcd8, MAUVE = 0x8a4a78;

/** Kimono on a T-stand. */
function kimono(K, x, y, z, col, col2, s = 1) {
  K.push(x, y, z, 0, 0, 0, s);
  K.mat(0x3a2a28, 'wood'); K.box(0, 0.03, 0, 0.6, 0.06, 0.3, { b: 0 }); K.box(0, 1.0, -0.06, 0.05, 2.0, 0.05, { b: 0 }); K.box(0, 1.85, -0.06, 1.5, 0.05, 0.05, { b: 0 });
  K.mat(col, 'plain', CFX.enamel);
  K.grid(4, 6, (u, v) => [(u - 0.5) * (0.62 + (1 - v) * 0.12), 0.2 + v * 1.65, Math.sin(u * 9) * 0.015], { col: (u, v) => mix(col2, col, Math.min(1, v * 1.6)) });
  for (const q of [-1, 1]) K.grid(2, 3, (u, v) => [q * (0.3 + u * 0.42), 1.85 - v * (0.75 - (u > 0.9 ? 0.05 : 0)), 0.005], { col: (u, v) => mix(col, col2, v * 0.8) });
  enamel(K, COL.gold); block(K, 0, 1.2, 0.66, 0.26, 0.03, 0.01);
  enamel(K, 0xc8304a); block(K, 0, 1.2, 0.67, 0.04, 0.04, 0.01);
  K.mat(0xfff8f0); strip(K, -0.16, 1.85, 0.05, 1.35, 0.07, 0.03); strip(K, 0.16, 1.85, -0.02, 1.5, 0.07, 0.035);
  for (let i = 0; i < 9; i++) { const px = i < 5 ? K.rnd(-0.25, 0.25) : (i % 2 ? 1 : -1) * K.rnd(0.4, 0.65), py = i < 5 ? K.rnd(0.3, 0.95) : K.rnd(1.2, 1.7); flower(K, px, py, 0.04, 0.07, i % 2 ? 0xffffff : 0xffe0a0, [0, 0, 1]); }
  K.pop();
}
function parasol(K, x, y, z, r, col, tilt = 1.1, ry = 0) {
  K.push(x, y, z, ry, tilt);
  K.mat(0x8a5a38, 'wood'); K.cyl(0, -r * 1.3, 0, 0.02, 0.02, r * 1.6, 5);
  for (let i = 0; i < 12; i++) { K.mat(i % 2 ? col : mix(col, 0xffffff, 0.5), 'cloth'); const o = { a0: (i / 12) * TAU, arc: TAU / 12 }; K.lathe(0, 0, 0, [[r, 0], [r * 0.6, r * 0.22], [0, r * 0.32]], 1, o); K.lathe(0, -0.01, 0, [[0, r * 0.32, 0.8], [r * 0.6, r * 0.22, 0.8], [r, 0, 0.8]], 1, o); }
  K.pop();
}
function blossom(K, r, col = 0xff8aa8) {
  for (let i = 0; i < 5; i++) { K.push(0, 0, 0, 0, 0, (i / 5) * TAU); enamel(K, col); K.ball(0, r * 0.55, 0, r * 0.36, r * 0.48, r * 0.12, 10, 6); K.pop(); }
  brass(K, COL.gold); K.ball(0, 0, 0, r * 0.25, r * 0.25, r * 0.2, 10, 6);
}

export function boutique(C, b) {
  const { K } = C, E = b.d / 2, hw = b.w / 2 - 0.4, hd = E - 0.8, zc = -0.4, F0 = 4.4, H = 7.5;
  K.push(0, 0, zc);
  footing(K, hw, hd, 0.4, 1.2);
  c.allSides(K, hw, hd, (w, i) => {
    const front = i === 0, xs = i % 2 ? [-1.6, 1.6] : [-3.4, 0, 3.4];
    const up = xs.map((x) => hole(x, F0 + 1.6, front && x === 0 ? 1.6 : 1.2, 1.95));
    K.mat(BLUSH, 'plaster'); wall(K, -w, w, F0, H, up, [0.93, 1, 0.82]);
    up.forEach((h, k) => win(K, h, { arch: true, wall: BLUSH, wallTex: 'plaster', frame: 0xffffff, cols: h.w > 1.5 ? 3 : 2, lit: (i + k) % 2 === 0, curtain: 0xffb8c8, key: COL.brass, lite: i === 2, fan: true, flowers: front && k !== 1 ? BLOOMS.rose : i % 2 && k === 0 ? BLOOMS.lilac : null, boxCol: 0xffffff }));
    if (front) {
      const D = hole(0, 1.65, 1.7, 3.1), ws = [hole(-3.3, 1.9, 3.0, 2.3), hole(3.3, 1.9, 3.0, 2.3)];
      enamel(K, MAUVE); wall(K, -w, w, 0, F0, [D, ...ws]);
      entry(K, D, { col: ROSE, single: true, rise: 0.85, trim: COL.ivory, trimTex: 'plain', trimFx: CFX.enamel, wall: MAUVE, wallTex: 'plain', fw: 0.14, key: COL.brass });
      ws.forEach((h, k) => {
        c.shopWindow(K, h, { frame: COL.gold, bg: 0xffe4e8, side: 0xe8b8c4, d: 0.75 }, (q, z) => {
          if (k === 0) { kimono(K, q.x - 0.65, q.y0, z + 0.3, 0xe84a6a, 0xffb0c0, 1.0); kimono(K, q.x + 0.7, q.y0, z + 0.45, 0x5a6ad8, 0xa8c8ff, 1.0); }
          else {
            kimono(K, q.x - 0.5, q.y0, z + 0.3, 0x3aa888, 0xf0e080, 1.0);
            parasol(K, q.x + 0.8, q.y0 + 1.5, z + 0.4, 0.55, 0xb060d0, 1.3, -0.2);
            for (let j = 0; j < 4; j++) { enamel(K, [0xff8aa8, 0xffd060, 0x80c0f0, 0xc090f0][j]); K.push(q.x + 0.5 + (j % 3) * 0.3 + (j > 2 ? 0.15 : 0), q.y0 + 0.14 + (j > 2 ? 0.25 : 0), z + 0.2, 0, HP); K.cyl(0, 0, 0, 0.14, 0.14, 0.4, 10); K.pop(); }
          }
        });
        enamel(K, mul(MAUVE, 1.3)); block(K, h.x, 0.4, h.w, 0.4, 0.05);
        brass(K); for (let j = -2; j <= 2; j++) { const x = h.x + j * 0.55; K.face([[x - 0.15, 0.4, 0.06], [x, 0.25, 0.06], [x + 0.15, 0.4, 0.06], [x, 0.55, 0.06]], [0, 0, 1]); }
        domeAwning(C, h.x, h.y1 + 0.1, 1.6, ROSE, 0xfff4f0, { dep: 1.0, h: 0.5, n: 12 });
      });
      for (const x of [-w + 0.25, -1.4, 1.4, w - 0.25]) shopPier(K, x, 3.7, MAUVE, 0.36);
      enamel(K, MAUVE); K.box(0, 4.1, 0.15, w * 2, 0.8, 0.3, { b: 0.03, skip: 'z' });
      enamel(K, COL.ivory); K.box(0, 4.56, 0.22, w * 2 + 0.3, 0.16, 0.5, { b: 0.04 });
      plaque(C, 'Petal & Thread', 0, 4.12, 0.3, 6.0, 0.7, { bg: '#fff0f0', fg: '#b03a68', edge: '#e0a0b0', size: 0.95, track: 0.04, f: 0.05, d: 0.05, shadow: 'rgba(200,80,120,0.25)' });
      for (const s of [-1, 1]) { K.push(s * 4.2, 4.12, 0.36); blossom(K, 0.3); K.pop(); }
      balcony(K, 0, F0 + 0.62, 2.8, 0.7, { flowers: BLOOMS.rose, boxCol: ROSE });
      garland(K, [-w + 0.3, H - 0.35, 0.2], [-1.6, H - 0.35, 0.2], 0.3, BLOOMS.rose, 10);
      garland(K, [1.6, H - 0.35, 0.2], [w - 0.3, H - 0.35, 0.2], 0.3, BLOOMS.rose, 10);
    } else {
      const lo = xs.map((x) => hole(x, 2.2, 1.3, 2.2));
      K.mat(0xf0ccc8, 'plaster'); wall(K, -w, w, 0, F0, lo);
      lo.forEach((h, k) => win(K, h, { arch: true, wall: 0xf0ccc8, wallTex: 'plaster', frame: 0xffffff, lit: k === 1, curtain: 0xffb8c8, lite: i === 2 }));
      const skip = clearOf([...lo, ...up], 0.2);
      ivyPatch(K, i % 2 ? 0 : -1.7, 0.3, 6.8, 1.0, { skip, z: 0.1, flowers: BLOOMS.rose, nf: 0.18 });
    }
  });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { stoneM(K, COL.ivory); K.box(sx * hw, (F0 + H) / 2, sz * hd, 0.45, H - F0, 0.45, { b: 0.04 }); }
  course(K, hw, hd, F0, COL.ivory, 0.14, 0.22);
  const R0 = entablature(K, hw, hd, H - 0.3, { s: 0.6, frieze: ROSE, dots: 0xffffff, gap: 0.6, step: 0.6 });
  const M = mansard(K, hw + 0.05, hd + 0.05, R0, 2.3, 0.9, { col: 0x5aa890, alt: 0x86c8aa, bulge: 0.6, cap: 0.9, ridge: COL.brass, rr: 0.08 });
  c.allSides(K, M.tw - 0.05, M.td - 0.05, (w) => cresting(K, [-w, M.top, 0], [w, M.top, 0], 0.4));
  for (const s of [-1, 1]) for (const f of [0, Math.PI]) { K.push(0, 0, 0, f); K.push(s * 3.4, R0 + 0.35, hd - 0.05); lucarne(K, { w: 1.3, h: 1.8, dep: 1.2, roof: ROSE, frame: MAUVE, lit: s > 0 }); K.pop(); K.pop(); }
  // curved centre gable with a turning blossom
  K.push(0, R0 - 0.1, hd);
  const half = [[1.9, 0], [1.9, 0.5], ...curve([[1.9, 0.5, 0], [1.4, 0.9, 0], [1.25, 1.8, 0], [0.8, 2.6, 0], [0, 2.85, 0]], 10).slice(1).map(([x, y]) => [x, y])];
  const out = [...half, ...half.slice(0, -1).reverse().map(([x, y]) => [-x, y])];
  K.mat(BLUSH, 'plaster'); K.extrude(out, -1.4, 0.1, { b: 0.04 });
  stoneM(K, COL.ivory); moulding(K, out.map(([x, y]) => [x * 0.97, y * 0.98]), 0.18, 0.22, 0.05);
  enamel(K, 0xfff4f0); c.disc(K, 0, 1.5, 0.1, 0.95, 0.06, 24);
  brass(K); K.torus(0, 1.5, 0.16, 0.97, 0.06, 24, 5);
  C.spin(0, 1.5, 0.3, [0, 0, 1], 0.5, (S) => blossom(S, 0.8, ROSE));
  finial(K, 0, 2.9, 0, 0.7);
  for (const s of [-1, 1]) stoneUrn(K, s * 2.3, 0.1, 0, 0.9);
  K.pop();
  K.push(hw, 0, hd - 0.5, HP);
  hangSign(C, 0, 5.4, (S) => { // a spool of thread
    S.mat(0xc89a68, 'wood'); for (const y of [-0.4, 0.32]) S.cyl(0, y, 0, 0.3, 0.3, 0.08, 12);
    S.mat(ROSE, 'rope'); S.cyl(0, -0.32, 0, 0.22, 0.22, 0.64, 12, { top: false });
  });
  K.pop();
  K.pop();

  const fz = zc + hd;
  stoop(K, fz - 0.3, E, 2.3, { mat: ROSE, out: 0.4 });
  for (const s of [-1, 1]) {
    topiaryPot(K, s * 1.6, 0, fz + 0.75, 0.85, { kind: 'double', col: 0xffffff, round: true, flowers: BLOOMS.rose });
    trough(K, s * 3.8, 0, fz + 0.65, 2.8, 0.5, { col: COL.ivory, flowers: s < 0 ? BLOOMS.rose : BLOOMS.lilac, h: 0.35, tall: 0.7 });
  }
  return 10;
}
