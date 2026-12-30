import * as c from '../../../../../hd/world/civic/common.js';
import { P, FX, CFX, HP, TAU, Q, NB, mul, curve, lacquer, gold, lamp, roof, gable, gableWall, finial, spire, chochin, nobori, noren, shoji, moonWindow, slats, starPts, heartPts, bamboo, toro } from './kit.js';

// Koga's dojo: a three-tiered ninja hall in violet and charred timber.

const VIOLET = 0x5c3a86, VIOLET2 = 0x7e56b0, DEEP = 0x3a2658, CHAR = 0x3e2e34, CHAR2 = 0x54404a, PAPER = 0xc89ae8, MAGENTA = 0xe0509a, GLOW = 0xc070ff;
const ROOF = { col: VIOLET, rib: VIOLET2, trim: DEEP, edge: CHAR, under: CHAR, hornCol: P.gold, th: 0.24, gap: 0.6, rr: 0.09 };
const STONE = [0x8e8694, 0x9a929c, 0x847c8c, 0xa098a0];

/** Four-pointed throwing star in the XY plane. */
export function shuriken(K, r, d = r * 0.12, col = 0xc8ccd8) {
  const pts = [];
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU;
    pts.push([Math.cos(a) * r, Math.sin(a) * r], [Math.cos(a + 0.5) * r * 0.42, Math.sin(a + 0.5) * r * 0.42], [Math.cos(a + HP / 2) * r * 0.3, Math.sin(a + HP / 2) * r * 0.3], [Math.cos(a + HP - 0.5) * r * 0.42, Math.sin(a + HP - 0.5) * r * 0.42]);
  }
  for (let i = 0; i < pts.length; i++) {
    const [ax, ay] = pts[i], [bx, by] = pts[(i + 1) % pts.length], mx = (ax + bx) / 2, my = (ay + by) / 2, l = Math.hypot(mx, my) || 1;
    K.mat(i % 2 ? col : mul(col, 0.75), 'plain', FX.gloss);
    for (const s of [1, -1]) K.face([[ax, ay, 0], [bx, by, 0], [0, 0, s * d]], [(mx / l) * 0.6, (my / l) * 0.6, s], i % 2 ? 1.1 : 0.9);
  }
  K.mat(0x2a2030, 'plain', FX.gloss); K.torus(0, 0, 0, r * 0.16, r * 0.06, 10, 4);
}

/** One timber-framed storey. */
function storey(K, hw, hd, y, h, o = {}) {
  K.mat(o.wall ?? 0xd8cce0, 'plaster'); K.box(0, y + h / 2, 0, hw * 2 - 0.1, h, hd * 2 - 0.1, { b: 0, ao: 0.2 });
  c.allSides(K, hw - 0.05, hd - 0.05, (w, i) => {
    const n = Math.max(1, Math.round((w * 2) / (o.bay ?? 2.6))), bw = (w * 2) / n;
    K.mat(CHAR2, 'boards'); K.box(0, y + 0.45, 0.03, w * 2, 0.9, 0.08, { b: 0, skip: 'z' });
    K.mat(CHAR, 'wood');
    K.box(0, y + h - 0.2, 0.1, w * 2 + 0.4, 0.4, 0.3, { b: 0.03 });
    K.box(0, y + 0.92, 0.08, w * 2, 0.14, 0.16, NB);
    K.box(0, y + h - 0.95, 0.08, w * 2, 0.14, 0.16, NB);
    for (let k = 0; k <= n; k++) K.box(-w + k * bw, y + h / 2, 0.1, 0.3, h, 0.3, { b: 0.03, ao: 0.2 });
    for (let k = 0; k < n; k++) {
      const x = -w + (k + 0.5) * bw;
      if (o.skip?.(i, x)) continue;
      const wy = y + (0.95 + h - 0.95) / 2 + 0.02, wh = h - 2.2, ww = bw - 0.7;
      if (o.round && k % 2 === (n >> 1) % 2) moonWindow(K, x, wy, Math.min(ww, wh) * 0.48, { paper: PAPER, frame: CHAR, t: 0.1 });
      else shoji(K, x, wy, ww, wh, { paper: (k + i) % 3 === 2 ? 0x9a78c0 : PAPER, frame: CHAR, nx: 5, ny: 4, mid: false });
      // transom slats
      slats(K, x, y + h - 0.67, ww, 0.3, CHAR, 0x6a4a90, 0.3, true);
      // bracket sets
      if (Q > 0.5) { K.mat(CHAR, 'wood'); K.box(x - bw / 2, y + h + 0.1, 0.4, 0.3, 0.3, 0.9, NB); K.mat(VIOLET, 'wood'); K.box(x - bw / 2, y + h + 0.3, 0.55, 0.8, 0.18, 0.5, NB); }
    }
  });
}

export function ninjaGym(C, b) {
  const { K } = C, hw = b.w / 2, hd = b.d / 2;
  const F0 = 0.7, H1 = 4.4, bw = hw - 0.9, bd = hd - 1.1;

  // stone terrace
  K.mat(0x6e6676, 'masonry'); K.box(0, F0 / 2 - 0.5, 0, hw * 2, F0 + 1, hd * 2, { b: 0, skip: 'yY' });
  c.allSides(K, hw, hd, (w) => c.ashlarWall(K, -w, w, -0.1, F0, { col: STONE[0], cols: STONE, row: 0.4, mortar: false, d: 0.1 }));
  K.mat(0x6a4e50, 'planks'); K.box(0, F0 + 0.02, 0, hw * 2 + 0.3, 0.16, hd * 2 + 0.3, { b: 0.03 });
  // veranda rail
  const ry = F0 + 0.1;
  const rail = (a, e) => c.railing(K, [a[0], ry, a[1]], [e[0], ry, e[1]], 0.75, CHAR, { tex: 'wood', gap: 0.6, t: 0.08 });
  rail([-hw, hd], [-2.6, hd]); rail([2.6, hd], [hw, hd]); rail([-hw, -hd], [hw, -hd]);
  for (const s of [-1, 1]) { rail([s * hw, -hd], [s * hw, hd]); for (const q of [-1, 1]) { K.mat(CHAR, 'wood'); K.box(s * hw, ry + 0.5, q * hd, 0.22, 1.0, 0.22, NB); finial(K, s * hw, ry + 1.0, q * hd, 0.13); } }

  // ground hall
  const y1 = ry, top1 = y1 + H1;
  storey(K, bw, bd, y1, H1, { bay: 2.85, skip: (i, x) => i === 0 && Math.abs(x) < 1 });
  roof(K, 0, top1 + 0.35, 0, hw + 1.3, hd + 1.1, 2.0, { ...ROOF, top: [4.6, 3.3], lift: 1.1, horn: 3.2 });

  // second hall with a balcony
  const y2 = top1 + 2.1, H2 = 3.3, w2 = 4.6, d2 = 3.3;
  K.mat(CHAR, 'planks'); K.box(0, y2 + 0.2, 0, w2 * 2 + 1.4, 0.2, d2 * 2 + 1.4, { b: 0.03 });
  storey(K, w2, d2, y2 + 0.2, H2, { bay: 3.0, round: true, wall: 0x4a3858, skip: (i, x) => i === 0 && Math.abs(x) < 1 });
  const by = y2 + 0.3, ex = w2 + 0.65, ez = d2 + 0.65;
  for (const s of [-1, 1]) { c.railing(K, [-ex, by, s * ez], [ex, by, s * ez], 0.7, VIOLET, { tex: 'wood', gap: 0.7, t: 0.08 }); c.railing(K, [s * ex, by, -ez], [s * ex, by, ez], 0.7, VIOLET, { tex: 'wood', gap: 0.7, t: 0.08 }); }
  // great turning shuriken on the second storey
  K.push(0, y2 + 1.95, d2);
  K.mat(DEEP, 'plain', CFX.enamel); c.disc(K, 0, 0, 0, 1.45, 0.2, 28, 0.05);
  gold(K); K.torus(0, 0, 0.22, 1.45, 0.09, 28, 5);
  lamp(K, 0x8a40d0); c.disc(K, 0, 0, 0.2, 1.2, 0.03, 24, 0);
  C.spin(0, 0, 0.45, [0, 0, 1], 0.5, (S) => { shuriken(S, 1.25, 0.16, 0xe0e4f0); S.mat(MAGENTA, 'plain', CFX.pulse); S.ball(0, 0, 0.12, 0.2, 0.2, 0.12, 10, 6); });
  K.pop();
  const top2 = y2 + 0.2 + H2;
  roof(K, 0, top2 + 0.35, 0, w2 + 2.2, d2 + 2.1, 1.7, { ...ROOF, top: [2.5, 2.1], lift: 1.0, horn: 3.2 });
  // front gable over the emblem
  K.push(0, 0, d2 + 0.6, HP);
  const G2 = gable(K, 2.2, 2.3, top2 + 0.5, 2.2, { ...ROOF, open1: true, bend: 0.35 });
  K.pop();
  K.push(0, 0, d2 + 2.4); K.mat(DEEP, 'plaster'); gableWall(K, G2, 2.2, top2 + 0.5);
  K.push(0, top2 + 1.2, 0.12); c.gem(K, heartPts(0.5), 0.14, MAGENTA, CFX.pulse); K.pop();
  K.pop();

  // lookout tower
  const y3 = top2 + 1.8, H3 = 2.6;
  K.mat(CHAR, 'boards'); K.box(0, y3 + H3 / 2, 0, 5.0, H3, 4.2, NB);
  c.allSides(K, 2.5, 2.1, (w) => {
    slats(K, 0, y3 + 1.5, w * 1.5, 1.1, CHAR, 0xb060f0, 0.28, true);
    K.mat(CHAR2, 'wood'); K.box(w, y3 + H3 / 2, 0, 0.3, H3, 0.3, NB); K.box(0, y3 + H3 - 0.15, 0.08, w * 2 + 0.4, 0.3, 0.25, NB);
  });
  roof(K, 0, y3 + H3 + 0.2, 0, 4.4, 4.0, 3.0, { ...ROOF, ridge: 1.0, lift: 1.2, horn: 3.6 });
  spire(K, 0, y3 + H3 + 3.2, 0, 3.4);
  // golden shachihoko-like horns
  for (const s of [-1, 1]) { gold(K); K.tube(curve([[s * 1.1, y3 + H3 + 3.3, 0], [s * 1.7, y3 + H3 + 3.9, 0], [s * 1.5, y3 + H3 + 4.7, 0], [s * 1.0, y3 + H3 + 4.9, 0]], 8), (t) => 0.3 - t * 0.24, 7); }

  // entrance porch with a sweeping gable
  const pz = hd + 0.2, pw = 2.5, py = 4.3;
  for (const s of [-1, 1]) {
    lacquer(K, 0x6a3a9a); K.cyl(s * pw, 0, pz, 0.3, 0.27, py, 12, { k0: 0.8 });
    K.mat(CHAR, 'stone'); K.cyl(s * pw, -0.2, pz, 0.45, 0.4, 0.8, 10);
    gold(K); K.cyl(s * pw, 0.6, pz, 0.33, 0.33, 0.12, 12, { b: 0 }); K.cyl(s * pw, py - 0.9, pz, 0.31, 0.31, 0.12, 12, { b: 0 });
    K.mat(CHAR, 'wood'); K.box(s * pw, py - 0.2, (pz + bd) / 2, 0.35, 0.45, pz - bd + 0.6);
    K.beam([s * pw, py - 1.3, pz], [s * (pw - 0.9), py - 0.4, pz], 0.18, 0.18);
    C.circ(s * pw, pz, 0.4);
    C.spin(s * (pw + 0.75), py - 0.5, pz + 0.5, [1, 0, 0.3], 1.6, (S) => chochin(S, 0, -0.75, 0, 1.5, GLOW, { cord: 0.2, tall: 1.3, band: CHAR, tassel: MAGENTA }), 0.06);
  }
  K.mat(CHAR, 'wood'); K.box(0, py - 0.25, pz, pw * 2 + 1.6, 0.5, 0.4, { b: 0.04 });
  K.mat(CHAR2, 'planks'); K.box(0, py, (pz + bd) / 2, pw * 2, 0.1, pz - bd, NB);
  K.push(0, 0, pz - 1.6, HP);
  const G = gable(K, 2.7, pw + 1.1, py + 0.1, 3.0, { ...ROOF, open1: true, barge: 0x6a3a9a, kick: 0.4, bend: 0.35 });
  K.pop();
  K.push(0, 0, pz + 0.3);
  K.mat(0xd8cce0, 'plaster'); gableWall(K, G, pw + 0.9, py + 0.1);
  K.mat(CHAR, 'wood'); K.box(0, py + 0.2, 0.08, pw * 2 + 1.6, 0.3, 0.2);
  for (const s of [-1, 1]) K.beam([s * 2.6, py + 0.3, 0.08], [s * 1.1, py + 1.5, 0.08], 0.16, 0.14, { up: [0, 0, 1] });
  K.push(0, py + 1.15, 0.15); K.mat(DEEP, 'plain', CFX.enamel); c.disc(K, 0, 0, -0.1, 0.72, 0.12, 24, 0.03); gold(K); K.torus(0, 0, 0.04, 0.72, 0.07, 24, 5);
  K.push(0, 0, 0.14); c.gem(K, heartPts(0.5), 0.16, MAGENTA, CFX.pulse); K.pop(); K.pop();
  c.sign(C, 'FUCHSIA GYM', 0, py - 0.3, 0.0, 4.4, 0.8, { bg: '#2a1c40', fg: '#f0c8ff', edge: '#e8b04a', frame: 0x2a1c30, tex: 'wood', r: 0.04, style: 'serif', track: 0.1, size: 0.78, px: 160 });
  K.pop();
  // doors: a dark recess behind split curtains
  K.push(0, 0, bd);
  c.backdrop(K, { x0: -1.3, x1: 1.3, y0: y1, y1: y1 + 3.0 }, 0.06, 0x6a3aa0);
  K.mat(CHAR, 'wood'); for (const s of [-1, 1]) K.box(s * 1.4, y1 + 1.6, 0.15, 0.3, 3.2, 0.3); K.box(0, y1 + 3.15, 0.15, 3.4, 0.35, 0.3);
  for (const s of [-1, 1]) shoji(K, s * 1.0, y1 + 1.45, 0.6, 2.8, { z: 0.1, paper: 0xa878d8, frame: CHAR, nx: 2, ny: 7, kick: CHAR2 });
  noren(C, 0, y1 + 2.95, 0.4, 2.7, 1.1, VIOLET, 3, { mark: starPts(0.3), markCol: 0xf0c8ff, trim: MAGENTA, rod: CHAR });
  K.pop();
  // wide shallow steps
  K.mat(STONE[1], 'stone');
  for (let i = 0; i < 4; i++) { const h = F0 - i * 0.18; K.col(K.vary(STONE[i % 4], 0.04)); K.box(0, h / 2 - 0.1, hd - 0.1 + i * 0.28, 4.2, h + 0.2, 0.4, { b: 0.03 }); }
  K.mat(VIOLET, 'cloth'); K.box(0, F0 + 0.11, (hd + bd) / 2, 1.8, 0.02, hd - bd, NB);

  // banners and lanterns along the front
  for (const s of [-1, 1]) {
    c.banner(C, s * 5.7, top1 - 0.5, bd + 0.45, 1.3, 3.0, VIOLET, { mark: starPts(1), markCol: 0xf0c8ff, trim: MAGENTA });
    K.push(s * (hw + 1.2), 0, hd + 1.6, s > 0 ? 0 : Math.PI); nobori(C, 5.4, VIOLET, { mark: starPts(0.32), trim: MAGENTA, markCol: 0xf0c8ff, w: 0.85 }); K.pop();
    C.circ(s * (hw + 1.2), hd + 1.6, 0.2);
    K.push(s * 3.6, 0, hd + 1.5); toro(K, 1.0, GLOW); K.pop(); C.circ(s * 3.6, hd + 1.5, 0.4);
    // corner lanterns under the eaves
    for (const q of [-1, 1]) chochin(K, s * (hw + 0.3), top1 - 0.1, q * (hd + 0.1), 1.2, GLOW, { cord: 1.0 });
  }
  // stars stuck in the side wall and a bamboo screen behind
  c.facade(K, 1, bw, bd, () => { for (const [x, y, r] of [[-2.6, 2.2, 0.3], [-2.2, 2.9, 0.22], [2.4, 2.5, 0.28]]) { K.push(x, y, 0.3, 1.2, 0, x); shuriken(K, r); K.pop(); } });
  for (const s of [-1, 1]) { K.push(s * (hw - 1), 0, -hd - 1.0); bamboo(K, 7, 6, 0.9); K.pop(); C.circ(s * (hw - 1), -hd - 1.0, 0.9); }
  return 16;
}
