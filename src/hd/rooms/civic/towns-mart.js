import { Build, F, PI, TAU, FONT, cached, part, mesh, mount, setupRoom, addFloor, mul, sag, roundRect, circlePts } from './kit.js';
import { C, flower, leaf } from './props.js';
import { gem } from './exhibits.js';
import { particles } from './fx.js';
import * as P from './paint.js';
import * as Art from './towns-art.js';
import * as X from './towns-props.js';
import { townSurroundings } from './towns-out.js';
import { reskin, artSlots } from './towns-skin.js';
import { buildDeptStore } from './towns-dept.js';

// Per-town dressing for the later Poké Marts. The shared fixtures are recolored, and the loose
// pieces (stock crates, posters, baskets, berry bin, planters) give way to themed props in the same spots.

const HW = 7, HD = 5.5, LIFT = 0.22, GX = 3.1, GZ = -0.4, PX = -2.7, PZ = 2.7;
const { GOLD, WALNUT, ROPE } = X;

const near = (x, z, cx, cz, r) => Math.hypot(x - cx, z - cz) < r;
const inBin = (x, z) => { const dx = x - 4.6, dz = z - 4.3, c = Math.cos(-0.25), s = Math.sin(-0.25); return Math.abs(dx * c - dz * s) < 1.1 && Math.abs(dx * s + dz * c) < 0.6; };
const posters = (x, y, z) => (z < -HD + 0.1 && x > -6.7 && x < -4.0 && y > 1.9 && y < 3.5) || (x < -HW + 0.1 && Math.abs(z - 1.75) < 0.65 && y > 1.6 && y < 3.2);
const gondolaSign = (x, y, z) => Math.abs(x - GX) < 0.85 && Math.abs(z - GZ) < 0.1 && y > 1.8;
const signage = (x, y, z) => (z < -HD + 1.0 && x > -3.4 && y > 2.3) || (x < -HW + 0.15 && Math.abs(z + 1.5) < 1.3 && Math.abs(y - 3.3) < 0.3);
const onMat = (x, y, z) => y < 0.05 && Math.abs(x) < 1.6 && z > 4.0;

function martSkin(base) {
  return reskin(base, [
    { from: 0x3478dc, slot: 2 }, { from: 0x2a58b0, slot: 4 }, { from: 0x5a7ab8, slot: 4, k: 1.3 },
    { from: 0x8cc4f4, slot: 6 }, { from: 0x70c890, slot: 6, where: (x, y, z) => x < -4.3 && y > 0.9 && y < 1 }, { from: 0x6aa4f0, slot: 6 }, { from: 0xc8dcf4, slot: 5 },
    { from: 0xb8c8e0, slot: 5, k: 0.85, where: (x, y) => y < 0.3 },
    { from: 0xffc040, slot: 3, where: (x, y, z) => near(x, z, PX, PZ, 0.6) || (x < -HW + 0.15 && y > 2.9) || (x < -4.3 && x > -5.2 && y < 1.05) },
  ], {
    K: (x, y, z) => onMat(x, y, z) || posters(x, y, z) || gondolaSign(x, y, z)
      || (x < -4.15 && z < -4.35 && y < 1.5)
      || (near(x, z, -4.6, 4.7, 0.55) && y < 1.0)
      || (inBin(x, z) && y < 1.2)
      || (near(x, z, -6.3, 4.8, 0.45) && y < 0.8) || (near(x, z, 6.4, 3.4, 0.42) && y < 0.7),
    T: (x, y, z) => onMat(x, y, z) || signage(x, y, z) || posters(x, y, z) || gondolaSign(x, y, z),
    flora: (x, y, z) => (x < -4.8 && z > 3.3) || (x > 5.3 && z > 2.3),
  });
}

// ---------------------------------------------------------------- shared pieces
/** Two-tier display table in the berry bin's footprint. fill(x, y, z, i, tier). */
function table(K, body, top, fill, { fx = 0, layer = 'wood', topFx = 0, topLayer = 'wood', cloth } = {}) {
  K.m(body, fx, layer); K.box(0, 0.35, 0, 1.96, 0.7, 0.96, { ao: 0.3, skip: 'y' });
  K.m(top, topFx, topLayer); K.box(0, 0.73, 0, 2.06, 0.07, 1.04, { b: 0.02 });
  K.m(body, fx, layer); K.box(0, 0.9, -0.25, 1.8, 0.28, 0.44, { b: 0.02 });
  if (cloth) { K.m(cloth, F.cloth, 'cloth'); K.box(0, 0.77, 0.24, 2.08, 0.015, 0.6, { b: 0 }); K.box(0, 0.6, 0.53, 2.08, 0.34, 0.015, { b: 0 }); K.box(0, 1.045, -0.25, 1.84, 0.015, 0.48, { b: 0 }); }
  for (let i = 0; i < 4; i++) fill(-0.72 + i * 0.48, 0.775, 0.25, i, 0);
  for (let i = 0; i < 3; i++) fill(-0.6 + i * 0.6, 1.05, -0.25, i, 1);
}
function tray(K, x, y, z, w, col = 0xc8a070) {
  K.m(col, 0, 'rope'); K.cyl(x, y, z, w * 0.4, w * 0.5, 0.1, 12, { b: 0 }); K.m(mul(col, 0.7)); K.lathe(x, y + 0.101, z, [[w * 0.45, 0], [0, 0]], 12);
  return y + 0.1;
}
function heap(K, x, y, z, r, col, n = 9, s = 0.07) {
  for (let i = 0; i < n; i++) { const a = i * 2.4, d = Math.sqrt(i / n) * r; K.m(K.vary(col, 0.12), F.gloss); K.ball(x + Math.cos(a) * d, y + s * 0.6 + (1 - d / r) * s * 1.2, z + Math.sin(a) * d, s, s, s, 7, 5); }
}
function windows(B, A, o = {}) {
  const { frame = C.white, fx = F.gloss, layer = 'plain', shape = X.SHAPES.rect, k = 1.15, cols = 3, rows = 1 } = o;
  B.at(HW, 0, -1.0, -PI / 2, () => { [-1.6, 1.6].forEach((x, i) => X.windowShape(B, x, 2.72, 2.5, 0.8, i ? A.pano2 : A.pano, { shape, frame, fx, layer, t: 0.1, k, cols, rows })); });
}
function shoppingBag(K, x, y, z, col, trim, ry = 0, s = 1) {
  K.push(x, y, z, ry, 0, 0, s);
  K.m(col, 0, 'cloth'); K.box(0, 0.2, 0, 0.36, 0.4, 0.18, { b: 0.015, ao: 0.2 });
  K.m(trim); K.box(0, 0.3, 0, 0.365, 0.06, 0.185, { b: 0 }); K.torus(0, 0.4, 0, 0.09, 0.012, 8, 4, PI);
  K.pop();
}

// ---------------------------------------------------------------- towns
const DRESS = {
  verm: {
    hero: (K) => { X.anchor(K, 0, -0.05, 0, 0.72, 0xf0b848); },
    sign: ['SEA LEGS', '#f08a40'], aisle: 'DECK SUPPLIES', drinks: 'HARBOR FIZZ', promo: ['SHORE LEAVE', 'Stock up for the voyage'],
    win: { frame: 0xa8683a, shape: X.SHAPES.soft }, beam: 0xffd8a8,
    garland: (K, a, b, n) => X.bunting(K, a, b, [0xf08a40, 0xfaf6ee, 0x2f5a9a, 0xe8483a, 0xf8d050], n, 0.15, 0.24, true),
    corner(K) {
      X.crate(K, -6.4, 0, -4.95, 0.85, 0.1, 0xb88858, 0x2f5a9a); X.crate(K, -6.35, 0.85, -4.95, 0.6, 0.5, 0xc89868);
      X.barrel(K, -5.45, 0, -5.0, 1.2); X.barrel(K, -4.7, 0, -5.05, 1.0, 0x98683c); X.ropeCoil(K, -4.7, 0.8, -5.05, 0.17, 3);
      X.campLantern(K, -5.45, 0.96, -5.0, 1.0, 0x2f5a9a);
    },
    wall(B, A) {
      const K = B.K; X.porthole(B, -5.95, 2.85, 0.68, A.round);
      X.shipWheel(K, -4.45, 3.0, 0.12, 0.55);
      K.m(0x2f4a80, F.gloss); K.box(-5.3, 0.6, 0.1, 3.4, 1.2, 0.08, { b: 0, ao: 0.3 }); K.m(ROPE, 0, 'rope'); K.tube([[-7, 1.25, 0.16], [-3.65, 1.25, 0.16]], 0.04, 6);
    },
    side(B) { X.oars(B.K, 0, 2.5, 0.1, 0.9); X.lifeRing(B.K, 0, 2.5, 0.2, 0.32); },
    bin(K) {
      table(K, 0x2f4a80, 0xc89868, (x, y, z, i, t) => {
        if (t) { if (i === 1) X.lighthouse(K, x, y, z, 0.42); else { K.m(WALNUT); K.block(x, y, z, 0.4, 0.04, 0.2, 0.03); X.sailboat(K, x, y + 0.05, z, 0.2, 0, i ? 0xf08a40 : 0xc8503a); } return; }
        const yy = tray(K, x, y, z, 0.44, 0xd8c090);
        if (i % 2) heap(K, x, yy, z, 0.15, i === 1 ? 0xf8a030 : 0xf8e050, 8, 0.075);
        else for (let j = 0; j < 5; j++) { const a = j * 1.26; K.m(j % 2 ? 0xf8c8b0 : 0xfff0e0, F.gloss); K.ball(x + Math.cos(a) * 0.1, yy + 0.04, z + Math.sin(a) * 0.1, 0.07, 0.04, 0.06, 7, 4); }
      }, { fx: F.gloss, layer: 'plain', cloth: 0xf4ecdc });
      K.m(0x3a5c98); for (let i = 0; i < 8; i++) K.box(-0.91 + i * 0.26, 0.6, 0.54, 0.12, 0.34, 0.01, { b: 0 });
    },
    small(K) { X.barrel(K, 0, 0, 0, 1.0); for (let i = 0; i < 5; i++) { const a = i * 1.26; K.m(i % 2 ? 0x3a78e0 : 0xf08a40, F.cloth); K.rod([Math.cos(a) * 0.1, 0.6, Math.sin(a) * 0.1], [Math.cos(a) * 0.25, 1.25 + (i % 2) * 0.1, Math.sin(a) * 0.25], 0.02, 0.06, 6); K.m(WALNUT); K.rod([Math.cos(a) * 0.25, 1.25 + (i % 2) * 0.1, Math.sin(a) * 0.25], [Math.cos(a) * 0.27, 1.35 + (i % 2) * 0.1, Math.sin(a) * 0.27], 0.02, 0.02, 4); } },
    plant(K, x, z, s) { const t = X.pot(K, x, 0, z, s, 0x2f4a80, { band: GOLD }); X.palm(K, x, t, z, 1.1 * s, 0.2, x < 0 ? -0.5 : PI); },
    wing(K, i) { if (i === 1) X.lighthouse(K, 0, 0, 0, 0.4); else X.campLantern(K, 0, 0, 0, 0.9, i ? 0xf08a40 : 0x2f5a9a); },
    counter(K) { K.push(0, 0.07, 0, 0, -PI / 2); X.lifeRing(K, 0, 0, 0, 0.2); K.pop(); },
    fx: [],
  },
  lav: {
    hero: (K) => { X.paperLantern(K, 0, 0, 0, 1.35, 0xd0a0ff, 0x4a3458, 1.2); K.m(GOLD, F.metal); K.cyl(0, -0.62, 0, 0.05, 0.015, 0.22, 6); },
    sign: ['CALM CHARMS', '#7a62b4'], aisle: 'CHARMS', drinks: 'MOON MILK', promo: ['WARD CHARM', 'Keeps wild ones away'],
    win: { frame: 0x5e4458, fx: 0, layer: 'wood', cols: 5, rows: 2, k: 1.3 }, beam: 0xb8a0ff,
    garland(K, a, b, n) { const m = Math.max(2, Math.round(n / 2)), pts = sag(a, b, 0.18, m * 2); K.m(0x4a3440); K.tube(pts, 0.012, 3); for (let i = 1; i < pts.length; i += 2) X.paperLantern(K, pts[i][0], pts[i][1] - 0.15, pts[i][2], 0.48, (i >> 1) % 2 ? 0xffc080 : 0xc8a0ff); },
    corner(K) {
      K.m(0x5e4458, 0, 'wood'); K.block(-5.6, 0, -5.05, 2.5, 0.6, 0.7, 0.05); K.block(-5.6, 0.6, -5.2, 2.5, 0.4, 0.4, 0.04);
      K.m(0xb8a0d8, F.cloth, 'cloth'); K.box(-5.6, 0.61, -4.88, 2.4, 0.02, 0.4, { b: 0 });
      for (let i = 0; i < 6; i++) X.candle(K, -6.6 + i * 0.4, 0.62, -4.88, 0.15 + ((i * 7) % 4) * 0.07, 0.06, [0xfff4e4, 0xe0c8f8, 0xf8d0e0][i % 3]);
      for (let i = 0; i < 4; i++) { const x = -6.5 + i * 0.6; K.m([0x8a70c0, 0xc8c0d8, 0x6a78b0, 0xd8a0c0][i], F.gloss); K.lathe(x, 1.0, -5.2, [[0.1, 0], [0.17, 0.12], [0.15, 0.26], [0.08, 0.32], [0.1, 0.36], [0, 0.4]], 10, { crease: 0.3 }); }
    },
    wall(B, A) {
      const K = B.K; K.m(0x5e4458, 0, 'wood'); K.box(-5.4, 2.75, 0.05, 2.5, 1.9, 0.09);
      B.decal(A.wide, -5.4, 2.75, 0.1, 2.3, 1.7, 2, 1.3); X.shoji(K, -5.4, 1.9, 2.3, 1.7, 0.13, 0x5e4458, 4, 3);
      B.halo(-5.4, 1.2, 0.15, 1.6, 0.8, 0xffb070, 0.3);
    },
    side(B, A) {
      const K = B.K; K.m(0xd8c8e8, F.cloth, 'cloth'); K.box(0, 2.55, 0.06, 1.15, 2.1, 0.02, { b: 0 }); B.decal(A.tall, 0, 2.6, 0.075, 0.92, 1.5, 0, 1.2);
      K.m(0x5e4458, 0, 'wood'); for (const d of [-1, 1]) K.rod([-0.65, 2.55 + d * 1.05, 0.08], [0.65, 2.55 + d * 1.05, 0.08], 0.045, 0.045, 8, { bottom: true });
    },
    bin(K) {
      table(K, 0x5e4458, 0x7a5a70, (x, y, z, i, t) => {
        if (t) { if (i === 1) X.incense(K, x, y, z, 1.2); else X.lilies(K, x, y, z, 0.7, i ? 0xf0d8ff : 0xfff8f4); return; }
        if (i % 2) { const yy = tray(K, x, y, z, 0.42, 0xb89878); for (let j = 0; j < 6; j++) { K.m(j % 2 ? 0xc8b0f0 : 0xf0c0d8, F.cloth, 'cloth'); K.puff(x + Math.cos(j) * 0.1, yy + 0.05 + (j === 5 ? 0.07 : 0), z + Math.sin(j) * 0.1, 0.13, 0.09, 0.11, 0.5, 8); } }
        else { X.candle(K, x - 0.08, y, z, 0.3, 0.07, i ? 0xe0c8f8 : 0xfff4e4); X.candle(K, x + 0.09, y, z + 0.08, 0.2, 0.07, 0xf8d0e0); X.candle(K, x + 0.08, y, z - 0.1, 0.13, 0.06); }
      }, { cloth: 0xc8b4e8 });
    },
    small(K) { X.andon(K, 0, 0, 0, 1.15); },
    plant(K, x, z, s) { const t = X.pot(K, x, 0, z, s, 0x6a5a98, { band: GOLD }); X.lavender(K, x, t, z, 0.48 * s, 28, 0.9 * s); },
    wing(K, i) { if (i === 1) X.lilies(K, 0, 0, 0, 0.75); else X.paperLantern(K, 0, 0.24, 0, 0.8, i ? 0xc8a0ff : 0xffc080); },
    counter(K) { X.candles(K, 0, 0, 0, 0.8); },
    fx: [{ at: [4.6, 1.5, 4.05], n: 8, box: [0.05, 1.0, 0.05], size: 0.07, col: 0xd8c8ff, k: 0.8, speed: 0.25, drift: 0.1, alpha: 0.6 }, { at: [0, 0.5, 0], n: 14, box: [6, 3.2, 4.5], size: 0.08, col: 0xb8a0ff, k: 1.8, speed: 0.05, drift: 0.6 }],
  },
  fuch: {
    hero: (K) => { X.bigBall(K, 0, 0, 0, 0.32, 0x7a9a48); for (let i = 0; i < 7; i++) { const a = i * 0.95, e = 0.5 + (i % 2) * 0.45; K.push(Math.cos(a) * Math.cos(e) * 0.3, Math.sin(e) * 0.3, Math.sin(a) * Math.cos(e) * 0.3, PI / 2 - a, -e); K.m(i % 2 ? 0xd8c080 : 0x4a6a38, F.gloss); K.ball(0, 0, 0, 0.1, 0.07, 0.03, 8, 5); K.pop(); } },
    sign: ['TRAIL GEAR', '#c8408a'], aisle: 'CAMP SUPPLIES', drinks: 'JUNGLE JUICE', promo: ['EXPEDITION', 'Hats, nets and snacks'],
    win: { frame: 0x8a6a48, fx: 0, layer: 'wood' }, beam: 0xffd8a0,
    garland(K, a, b, n) {
      const pts = sag(a, b, 0.15, n); K.m(0x5a7a38); K.tube(pts, 0.02, 4);
      for (let i = 0; i < n; i++) { const p = pts[i]; leaf(K, p[0], p[1], p[2], i * 1.3, 0.3, 0.14, -0.3, 0.6, i % 2 ? 0x4a9a40 : 0x7ab848, 0.03); if (i % 2) flower(K, p[0] - Math.sign(p[0]) * 0.06, p[1] - 0.05, p[2] + 0.2, 0.12, i % 4 === 1 ? 0xff4aa8 : 0xffc040, [-Math.sign(p[0]), 0.3, 0.4]); }
    },
    corner(K) {
      X.trunk(K, -6.2, 0, -5.0, 1.2, 0.65, 0.7, 0x6a7a40); X.trunk(K, -6.25, 0.65, -5.0, 0.95, 0.45, 0.58, 0xa87848, 0.1); X.pithHelmet(K, -6.3, 1.13, -5.0, 1.1, 0.3);
      X.backpack(K, -5.15, 0, -5.05, 1.15, 0xc8408a, 0xd8b060, 0.2); X.backpack(K, -4.55, 0, -5.1, 0.95, 0xd8a040, 0x6a7a40, -0.3);
    },
    wall(B, A) {
      const K = B.K; X.picture(B, -5.4, 2.75, 2.1, 1.4, A.board, 0x8a6a48, { fx: 0, t: 0.1 });
      X.thatch(K, -6.9, -3.8, 3.95, 0.05, 0.5, 0.35);
      for (const x of [-6.8, -3.95]) X.bambooPole(K, [x, 0, 0.15], [x, 3.95, 0.15], 0.08);
    },
    side(B, A) { X.windowShape(B, 0, 1.7, 1.2, 1.7, A.tall, { shape: X.SHAPES.rect, frame: 0x8a6a48, fx: 0, layer: 'wood', cols: 2, rows: 2 }); X.thatch(B.K, -0.85, 0.85, 3.85, 0.05, 0.35, 0.3); },
    bin(K) {
      table(K, 0xa88848, 0x8a6a48, (x, y, z, i, t) => {
        if (t) { if (i === 1) { K.m(WALNUT); K.cyl(x, y, z, 0.03, 0.03, 0.3, 5); X.pithHelmet(K, x, y + 0.28, z, 1.15); } else X.binoculars(K, x, y, z, 1.5, (i - 1) * 0.3); return; }
        const yy = tray(K, x, y, z, 0.44);
        if (i % 2) for (let j = 0; j < 3; j++) X.safariBall(K, x + Math.cos(j * 2.1) * 0.1, yy + 0.08, z + Math.sin(j * 2.1) * 0.1, 0.09, j);
        else heap(K, x, yy, z, 0.15, i ? 0xf0c040 : 0xe8507a, 8, 0.075);
      }, { layer: 'planks', cloth: 0xd8609a });
    },
    small(K) { K.m(0xb89858, 0, 'rope'); K.lathe(0, 0, 0, [[0.25, 0, 0.7], [0.3, 0.6], [0.27, 0.6], [0.25, 0.5, 0.5], [0, 0.5, 0.5]], 12); for (let i = 0; i < 5; i++) { const a = i * 1.26, c = Math.cos(a), d = Math.sin(a), top = [c * 0.22, 1.15 + (i % 3) * 0.1, d * 0.22]; K.m([0xd8609a, 0x6a8a40, 0xe8c060, 0x5a90b0, 0xe8884a][i], F.cloth, 'cloth'); K.rod([c * 0.08, 0.45, d * 0.08], top, 0.08, 0.08, 8, { bottom: true }); K.m(0x5a3a28); const m = [c * 0.18, 0.95 + (i % 3) * 0.07, d * 0.18]; K.rod(m, [m[0] + c * 0.01, m[1] + 0.05, m[2] + d * 0.01], 0.087, 0.087, 8, { b: 0 }); } },
    plant(K, x, z, s) { const t = X.pot(K, x, 0, z, s, 0xc8a060, { fx: 0, layer: 'rope' }); if (x < 0) X.bamboo(K, x, t, z, 1.9, 6, 0.25); else X.tropical(K, x, t, z, s, [0xff4aa8, 0xff80c0, 0xffc040]); },
    wing(K, i) { if (i === 1) X.backpack(K, 0, 0, 0, 0.6, 0xc8408a, 0xd8b060); else X.safariBall(K, 0, 0.14, 0, 0.14); },
    counter(K) { X.pithHelmet(K, 0, 0.03, 0, 1.0, 0.5); },
    fx: [],
  },
  saff: {
    hero: (K) => X.masterBall(K, 0, 0, 0, 0.32),
    sign: ['MIND OVER MATTER', '#d8861a'], aisle: 'GADGETS', drinks: 'COLD BREW', promo: ['CITY SLICK', 'Gear for the fast lane'],
    win: { frame: 0x3e4050, cols: 4 }, beam: 0xffe0a0,
    garland(K, a, b, n) { K.m(0x3e4050, F.gloss); K.beam(a, b, 0.07, 0.07); K.e(0xffd080, 1.5); K.beam([a[0], a[1] - 0.05, a[2]], [b[0], b[1] - 0.05, b[2]], 0.04, 0.03, { b: 0 }); for (let i = 1; i < n; i += 3) { const t = i / n, x = a[0] + (b[0] - a[0]) * t, z = a[2] + (b[2] - a[2]) * t; K.m(0x3e4050, F.metal); K.cyl(x, a[1] - 0.2, z, 0.07, 0.05, 0.16, 8); K.e(0xffe0a0, 1.6); K.ball(x, a[1] - 0.21, z, 0.06, 0.03, 0.06, 8, 4, { ao: 0 }); } },
    corner(K) {
      // vending machine
      K.push(-6.2, 0, -5.0);
      K.m(0xe8961e, F.gloss); K.block(0, 0, 0, 1.2, 2.1, 0.75, 0.08);
      K.e(0xfff4e0, 1.0, F.soft); K.box(-0.12, 1.3, 0.38, 0.8, 1.2, 0.02, { b: 0 });
      for (let j = 0; j < 4; j++) for (let i = 0; i < 5; i++) { K.m([0xf06090, 0x50b8e0, 0x80c860, 0xf0a030, 0xa080e0][(i + j) % 5], F.gloss); K.cyl(-0.44 + i * 0.16, 0.76 + j * 0.29, 0.42, 0.05, 0.05, 0.2, 6, { b: 0 }); }
      K.m(0x3e4050, F.gloss); K.box(0.43, 1.3, 0.39, 0.2, 0.6, 0.04); K.box(-0.12, 0.35, 0.39, 0.7, 0.25, 0.04);
      K.e(0x60e0ff, 1.4); K.box(0.43, 1.45, 0.415, 0.14, 0.14, 0.01, { b: 0 });
      K.pop();
      K.m(0x3e4050, F.gloss); K.block(-4.9, 0, -5.05, 1.0, 0.9, 0.65, 0.06); K.m(0xe8961e, F.metal); K.block(-4.9, 0.9, -5.05, 1.04, 0.06, 0.69, 0.06);
      X.cityModel(K, -4.9, 0.96, -5.05, 0.85, 0.5, 0.6);
    },
    wall(B, A) { X.picture(B, -5.0, 3.05, 1.9, 1.27, A.board, 0x3e4050, { mode: 1, t: 0.06 }); },
    side(B) {
      const K = B.K; K.m(0x3e4050, F.gloss); K.panel(0, 2.5, 0, 1.3, 1.8, 0.06, 0.1);
      K.e(0xff70c0, 1.3); for (let i = 0; i < 3; i++) K.torus(0, 2.5, 0.08, 0.2 + i * 0.17, 0.022, 28, 5);
      X.spoon(K, 0, 2.5, 0.2, 1.1, -0.3); B.halo(0, 2.5, 0.1, 1.0, 1.1, 0xff60b0, 0.35);
    },
    bin(K) {
      table(K, 0x44465a, 0xeeeef2, (x, y, z, i, t) => {
        K.m(0xe8e8f0, F.gloss); K.cyl(x, y, z, 0.17, 0.15, 0.08 + (t ? 0 : (i % 2) * 0.08), 14); const yy = y + 0.08 + (t ? 0 : (i % 2) * 0.08);
        if (t && i === 1) X.orb(K, x, yy + 0.3, z, 0.13);
        else if (t) { K.m(0x3e4050, F.gloss); K.rbox(x, yy + 0.16, z, 0.3, 0.3, 0.05, -0.3); K.e(i ? 0x60e0ff : 0xff90c8, 1.2, F.soft); K.rbox(x, yy + 0.165, z + 0.028, 0.25, 0.25, 0.01, -0.3, 0, 0, { b: 0 }); }
        else X.bigBall(K, x, yy + 0.13, z, 0.13, [0x3a3a48, 0x3a78e0, 0x8a50c8, 0xf0a020][i], (i - 1.5) * 0.3);
      }, { fx: F.gloss, layer: 'plain', topFx: F.gloss, topLayer: 'plain' });
      K.e(0xffc060, 1.3); K.box(0, 0.6, 0.485, 1.9, 0.04, 0.02, { b: 0 });
    },
    small(K) { K.m(0x44465a, F.gloss); K.block(0, 0, 0, 0.6, 1.2, 0.45, 0.06); K.m(0xe8961e, F.metal); K.block(0, 1.2, 0, 0.64, 0.06, 0.49, 0.06); K.e(0x60d0ff, 1.2, F.soft); K.box(0, 0.85, 0.23, 0.44, 0.4, 0.02, { b: 0 }); K.m(0xffffff); for (let i = 0; i < 3; i++) K.box(-0.04, 0.95 - i * 0.1, 0.245, 0.28 - i * 0.06, 0.03, 0.01, { b: 0 }); },
    plant(K, x, z, s) { K.m(0x44465a, F.gloss); K.block(x, 0, z, 0.65 * s, 0.7 * s, 0.65 * s, 0.06); K.m(0xe8961e, F.metal); K.block(x, 0.55 * s, z, 0.68 * s, 0.06, 0.68 * s, 0.06, { b: 0 }); X.topiary(K, x, 0.7 * s, z, 1.2 * s, 2, 'ginkgo'); },
    wing(K, i) { K.m(0x44465a, F.gloss); K.cyl(0, 0, 0, 0.14, 0.12, 0.08 + i * 0.06, 12); X.bigBall(K, 0, 0.2 + i * 0.06, 0, 0.12, [0x3a3a48, 0x8a50c8, 0xf0a020][i]); },
    counter(K) { K.m(0x44465a, F.gloss); K.cyl(0, 0, 0, 0.15, 0.12, 0.06, 12); X.orb(K, 0, 0.3, 0, 0.1); },
    fx: [{ at: [4.6, 1.2, 4.05], n: 10, box: [0.3, 0.8, 0.3], size: 0.06, col: 0xff80c8, k: 2, speed: 0.3, shape: 1, swirl: 4, drift: 0.03 }],
  },
  cin: {
    hero: (K) => { X.bigBall(K, 0, 0, 0, 0.32, 0xf06a28); K.m(0xffc040, F.gloss); for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; K.push(Math.cos(a) * 0.27, 0.17, Math.sin(a) * 0.27, PI / 2 - a, -0.55); K.extrude([[-0.07, -0.08], [0.07, -0.08], [0, 0.1]], -0.01, 0.02, { b: 0 }); K.pop(); } },
    sign: ['HOT STUFF', '#d85a34'], aisle: 'BEACH GEAR', drinks: 'ICED COCONUT', promo: ['BURN HEAL', 'For toasty trainers'],
    win: { frame: 0x5a5058, fx: 0, layer: 'stone', shape: X.SHAPES.octa }, beam: 0xffc890,
    garland(K, a, b, n) {
      const pts = sag(a, b, 0.15, n); K.m(0x4a8a40); K.tube(pts, 0.02, 4);
      for (let i = 1; i < n; i++) { const p = pts[i]; K.m([0xff4a4a, 0xffa030, 0xffe060, 0xff70a0][i % 4], F.leaf); K.ball(p[0], p[1] - 0.04, p[2], 0.1, 0.1, 0.1, 7, 5); if (i % 2) leaf(K, p[0], p[1], p[2], i, 0.28, 0.12, -0.2, 0.6, 0x4a9a40, 0.03); }
    },
    corner(K) {
      K.m(0x5a5058, 0, 'stone'); K.block(-5.6, 0, -5.0, 2.5, 0.75, 0.75, 0.06); K.m(0xe8d8c8, F.marble); K.block(-5.6, 0.75, -5.0, 2.6, 0.08, 0.82, 0.06);
      K.e(0xff7020, 1.4); K.box(-5.6, 0.1, -4.62, 2.4, 0.05, 0.02, { b: 0 });
      X.fossil(K, -6.4, 0.83, -5.0, 0.3, 0, 0.3); X.fossil(K, -5.7, 0.83, -5.0, 0.25, 1);
      [0x60e0a0, 0xff70a0, 0x60c0ff, 0xffc040].forEach((c, i) => X.flask(K, -5.15 + (i % 2) * 0.3 + (i >> 1) * 0.15, 0.83, -5.15 + (i >> 1) * 0.3, 1.3, c));
    },
    wall(B, A) {
      const K = B.K; X.picture(B, -5.6, 2.8, 2.0, 1.33, A.board, 0x5a5058, { mode: 1 });
      X.surfboard(K, -4.05, 1.3, 0.12, 1.15, 0x3aa8a8, 0xfff4e0, 0.06);
    },
    side(B, A) { X.windowShape(B, 0, 1.7, 1.2, 1.7, A.tall, { shape: X.SHAPES.soft, frame: 0xc86848, cols: 2, rows: 2 }); },
    bin(K) {
      table(K, 0x5a5058, 0xc86848, (x, y, z, i, t) => {
        if (t) { if (i === 1) X.volcano(K, x, y, z, 0.55); else X.lavaLamp(K, x, y, z, 1.0, i ? 0xff4080 : 0xff6020); return; }
        const yy = tray(K, x, y, z, 0.44, 0xc8a070);
        if (i === 0) for (let j = 0; j < 4; j++) gem(K, x + Math.cos(j * 1.6) * 0.08, yy, z + Math.sin(j * 1.6) * 0.08, 0.05, 0.2 + (j % 2) * 0.08, 0xff7030, Math.sin(j * 1.6) * 0.3, -Math.cos(j * 1.6) * 0.3, 1.3);
        else if (i === 2) X.amber(K, x, yy, z, 0.9);
        else heap(K, x, yy, z, 0.14, i === 1 ? 0x7a5038 : 0xf8c030, 6, 0.09);
      }, { layer: 'stone', topLayer: 'clay' });
      K.m(0x48c0b8, F.gloss); K.box(0, 0.4, 0.485, 1.9, 0.12, 0.02, { b: 0 });
    },
    small(K) { X.basalt(K, 0, 0, 0, 0.8, 6); gem(K, 0.25, 0, 0.2, 0.07, 0.45, 0xff8030, 0.3, -0.3, 1.3); gem(K, -0.2, 0, 0.25, 0.06, 0.35, 0xffb040, 0.4, 0.3, 1.3); },
    plant(K, x, z, s) { const t = X.pot(K, x, 0, z, s, 0x3aa8a8, { band: 0xf08040 }); if (x < 0) X.palm(K, x, t, z, 1.1, 0.2, -0.5); else X.tropical(K, x, t, z, s); },
    wing(K, i) { if (i === 1) X.fossil(K, 0, 0, 0, 0.22, 0); else X.flask(K, 0, 0, 0, 1.6, i ? 0x60e0c0 : 0xff8040); },
    counter(K) { X.lavaLamp(K, 0, 0, 0, 0.9); },
    fx: [{ at: [4.66, 1.45, 4.06], n: 12, box: [0.1, 0.9, 0.1], size: 0.045, col: 0xff9030, k: 2.4, speed: 0.5, drift: 0.12 }],
  },
};

function martLocal(T) {
  const B = new Build(T.seed, HW, HD, [1024, 1536]), K = B.K, D = DRESS[T.key], k = T.key, [fix, acc, dk] = T.fix;
  townSurroundings(B, k);
  const head = (s, bg = P.css(fix)) => [360, 66, P.sign(s, { bg, edge: null, shadow: 'rgba(20,10,30,.35)', size: 0.72, spacing: 0.06 })];
  const A = artSlots(B, {
    pano: [480, 164, Art.view(k, 5)], pano2: [480, 164, Art.view(k, 12)],
    round: [256, 256, Art.view(k, 3)], wide: [340, 250, Art.view(k, 8)], tall: [220, 320, Art.view(k, 3)], board: [390, 260, Art.board(T)],
    promo: [220, 290, Art.poster(T, ...D.promo)],
    logo: [840, 140, P.sign('POKÉ MART', { bg: Art.dark(fix, 0.25), bg2: Art.light(fix, 0.12), icon: '#e8483c', edge: null, shadow: 'rgba(20,10,30,.4)', size: 0.74, spacing: 0.06 })],
    h0: head('POKÉ BALLS'), h1: head('MEDICINE'), h2: head(D.aisle), h3: head(D.drinks, Art.dark(fix, 0.3)),
    till: [440, 82, P.sign('CHECKOUT', { bg: P.css(acc), fg: k === 'saff' ? '#ffc860' : Art.dark(fix, 0.55), edge: null, shadow: null, size: 0.75, spacing: 0.08 })],
  });
  B.at(0.6, 0, -HD, 0, () => B.decalPoly(A.logo, roundRect(5.0, 0.83, 0.24, 5).map(([x, y]) => [x, y + 3.72]), 0.315, 1, 1.05));
  [-2.2, 0.6, 3.4].forEach((x, i) => B.decal(A['h' + i], x, 2.64, -HD + 0.645, 1.94, 0.36, 1));
  B.decal(A.h3, 5.85, 2.5, -HD + 0.93, 1.7, 0.31, 1, 1.1);
  B.at(-HW, 0, -1.5, PI / 2, () => B.decal(A.till, 0, 3.3, 0.105, 2.4, 0.45, 1));

  windows(B, A, D.win);
  for (const z of [-2.6, 0.6]) B.card([[5.6, 0.03, z - 1.1], [5.6, 0.03, z + 1.1], [3.9, 0.03, z + 1.7], [3.9, 0.03, z - 0.5]], D.beam, 2, 0.12);
  D.garland(K, [-6.8, 3.95, 1.0], [-6.8, 3.95, 2.7], 6); D.garland(K, [6.72, 4.2, -4.6], [6.72, 4.2, 2.6], 14);

  // town name beside the main sign, and the crest on the other side
  B.at(0.6, 0, -HD, 0, () => {
    const tag = B.A.add(480, 200, (g, w, h) => {
      P.fill(g, w, h, P.grad(g, 0, 0, 0, h, [P.css(fix), Art.dark(fix, 0.3)]));
      g.strokeStyle = P.css(T.key === 'saff' ? 0xfff0c8 : acc); g.lineWidth = 7; g.beginPath(); g.roundRect(12, 12, w - 24, h - 24, 22); g.stroke();
      const [a, b] = T.name.split(' ');
      P.text(g, a, w / 2, h * 0.42, 96, '#fff8ee', { ...(T.serif ? Art.SERIF : {}), max: w - 70, spacing: 0.05, shadow: 'rgba(0,0,0,.3)' });
      P.text(g, b, w / 2, h * 0.76, 40, P.css(T.key === 'saff' ? 0xfff0c8 : acc), { font: FONT.sans, weight: 800, spacing: 0.4, max: w - 90 });
    });
    K.m(C.white, F.gloss); K.panel(4.55, 3.5, 0.02, 2.7, 1.18, 0.2, 0.16); B.decalPoly(tag, roundRect(2.52, 1.02, 0.1, 4).map(([x, y]) => [x + 4.55, y + 3.5]), 0.225, 1);
    K.m(C.white, F.gloss); K.disc(-3.3, 3.55, 0.02, 0.46, 0.2, 32);
    B.decalPoly(B.A.add(160, 160, Art.crest(T, P.css(fix), '#fff8ee')), circlePts(0.4, 32).map(([x, y]) => [x - 3.3, y + 3.55]), 0.225, 1);
  });

  D.corner(K); B.blob(-5.6, -5.0, 1.2, 0.3, 0.4, 0.35);
  B.at(0, 0, -HD, 0, () => D.wall(B, A));
  B.at(-HW, 0, 1.75, PI / 2, () => D.side(B, A));

  // gondola sign
  B.at(GX, 1.6, GZ, 0, () => {
    K.m(fix, F.gloss); K.panel(0, 0.45, -0.05, 1.9, 0.5, 0.1, 0.15, { back: true });
    B.decal(B.A.add(440, 96, P.sign(D.sign[0], { bg: D.sign[1], edge: null, shadow: 'rgba(20,10,30,.35)', size: 0.7, spacing: 0.06 })), 0, 0.45, 0.055, 1.76, 0.38, 1);
  });
  // promo poster on the left wall behind the counter
  B.at(-HW, 0, -4.55, PI / 2, () => X.picture(B, 0, 2.6, 1.0, 1.32, A.promo, D.win.frame, { fx: D.win.fx ?? F.gloss, t: 0.07 }));

  B.at(4.6, 0, 4.3, -0.25, () => D.bin(K));
  B.at(-4.6, 0, 4.7, 0.15, () => D.small(K)); B.blob(-4.6, 4.7, 0.2, 0.15, 0.35, 0.35);
  D.plant(K, -6.3, 4.8, 1.0); B.blob(-6.3, 4.8, 0.15, 0.15, 0.4, 0.35);
  D.plant(K, 6.4, 3.4, 0.9); B.blob(6.4, 3.4, 0.15, 0.15, 0.4, 0.35);
  B.at(-6.1, 0.94, 0.75, 0, () => D.counter(K));
  shoppingBag(K, -5.4, 0.94, 0.78, acc, dk, -0.3, 0.9);
  // themed goods lined up on the back wing of the counter
  for (let i = 0; i < 3; i++) { K.push(-6.5 + i * 0.5, 0.94, -3.75, 0.3 * (i - 1)); D.wing(K, i); K.pop(); }

  K.m(mul(T.main, 0.5), F.cloth, 'cloth'); K.block(0, 0, 4.7, 3.0, 0.03, 1.2, 0.12, { b: 0.01 });
  B.T.fx = 0; B.T.c = [1, 1, 1]; B.T.flatUV(B.A.add(360, 130, Art.doorMat(T)), 0, 0.034, 4.7, 2.8, 1.0);
  return B.finish();
}

export function buildThemedMart(A, T, base, kit) {
  if (T.dept) return buildDeptStore(A, T, kit);
  const D = DRESS[T.key];
  const light = { sunDir: [0.3, 1.1, 0.6], sunColor: 0xfff6ea, sunPower: 1.95, ambSky: [0.54, 0.56, 0.68], ambGround: [0.44, 0.42, 0.46], charFill: [0.06, 0.06, 0.07], ...T.light };
  const R = setupRoom(A, light, {
    pal: T.pal, haze: T.haze, hazeRange: [3, 20], hazeK: 0.85,
    lights: [[0.5, 3.5, -3.5, 7, 0xfff0e0, 0.2], [5.8, 1.5, -4, 3, 0x80c8ff, 0.3], [-4, 3, -1.5, 5, 0xffe8c8, 0.2], [-5.4, 2, -4.2, 3.5, T.glow[4], T.glow[5]], [4.6, 2.2, 4.2, 3, T.glow[4], T.glow[5] * 0.6]],
  });
  addFloor(A, R, kit.floor(), T.floorOpts);
  mount(A, cached('mart:towns', () => martSkin(base())), R);
  mount(A, cached('mart:' + T.id, () => martLocal(T)), R);
  A.ground = (x, z) => (x < -5 && z > -3.8 && z < 0.8 ? LIFT : 0);
  A.cam = { pitch: 0.62, dist: 10.5, minPitch: 0.45, maxYaw: 0.4, maxDist: 14 };
  const hero = mesh(part('hero:' + T.key, D.hero), R.mat); A.scene.add(hero);
  const halo = mesh(part('halo:' + T.key, (K) => { K.m(T.key === 'saff' ? 0xf0a020 : T.accent, F.metal); K.ring(0, 0, 0, 0.55, 0.025, 32, 6); }), R.mat, false); A.scene.add(halo);
  const sp = particles({ n: 14, box: [0.7, 1.2, 0.7], size: 0.09, col: T.motes, k: 1.8, speed: 0.3, shape: 1, swirl: 3, drift: 0.05 }); sp.position.set(PX, 1.3, PZ); A.scene.add(sp);
  A.scene.add(particles({ n: 36, box: [6.5, 4, 5], size: 0.045, col: T.motes, k: 1.1, speed: 0.03, drift: 0.5, alpha: 0.5, seed: 2 }));
  kit.addFx(A, D.fx);
  const up = (dt, t) => { hero.position.set(PX, 2.05 + Math.sin(t * 1.6) * 0.06, PZ); hero.rotation.y = t * 0.8; halo.position.copy(hero.position); halo.rotation.set(0.4 + Math.sin(t) * 0.1, t * 0.5, 0.3); };
  up(0, 0); A.updaters.push(up);
  return true;
}
