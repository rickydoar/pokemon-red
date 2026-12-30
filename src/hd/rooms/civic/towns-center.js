import { stoneWall } from '../../town/parts.js';
import { Build, F, PI, TAU, seg, mix, mul, sag, roundRect, circlePts, archPts } from './kit.js';
import { C, vase, sunbeam } from './props.js';
import { stone } from './flora.js';
import { gem } from './exhibits.js';
import * as P from './paint.js';
import * as Art from './towns-art.js';
import * as X from './towns-props.js';
import { townSurroundings } from './towns-out.js';
import { reskin, artSlots } from './towns-skin.js';

// Per-town dressing for the later Pokémon Centers. Uses the same slots as the original towns:
// the feature under the back-left window, one prop on each side wall, windows and pictures.

const HW = 8, HD = 6, FX = -6, FZ = -5.55, LX = -7.3, LZ = -1.9, RX = 7.3, RZ = -2.4, MZ = 1.1;
const { GOLD, IRON, MARBLE, ROPE } = X;

// ---------------------------------------------------------------- shared variant of the base layout
const nearWall = (x, z) => z < -HD + 0.3 || Math.abs(x) > HW - 0.3;
const inArch = (x, z) => Math.abs(x) < 3.9 && z < -HD + 0.6;
const corner = (x, z, r) => Math.hypot(Math.abs(x) - 7.3, z - 5.25) < r;
export function centerSkin(base) {
  return reskin(base, [
    { from: 0xf6c8b8, slot: 5, k: 1 }, { from: 0xfad8c8, slot: 5, k: 1.12 },
    { from: 0xfbd3c8, slot: 5, k: 1.25 },
    { from: 0xe8503f, slot: 6, k: 1, where: (x, y, z, fx, key) => key === 'K' && nearWall(x, z) && !inArch(x, z) && (y < 0.3 || y > 4.5) },
    { from: 0xe8503f, slot: 6, k: 1, where: (x, y, z, fx, key) => key === 'K' && Math.abs(x) > HW - 0.3 && Math.abs(z - 2.6) < 0.45 },
    { from: 0xfaf4ec, slot: 6, k: 1, where: (x, y, z) => y < 0.7 && Math.hypot(Math.abs(x) - 2.6, z - 5.35) < 0.4 },
  ], {
    K: (x, y, z) => (y < 0.04 && Math.hypot(x, z - MZ) < 2.6) || (y < 0.05 && Math.abs(x) < 1.6 && z > 4.4)
      || (x < -HW + 0.1 && Math.abs(z - 1) < 1.05 && Math.abs(y - 2.45) < 0.75)
      || (x > HW - 0.1 && Math.abs(z - 0.25) < 0.62 && Math.abs(y - 2.45) < 0.78)
      || (y < 0.8 && corner(x, z, 0.5)),
    T: (x, y, z) => (y < 0.05 && z > 4.4) || (Math.abs(x) > HW - 0.2 && y > 1.7 && y < 3.2),
    flora: (x, y, z) => z > 3.4 && Math.abs(x) > 5.6 && Math.abs(x) < 8.02,
  });
}

// ---------------------------------------------------------------- helpers
/** Runs fn(len) along each stretch of wainscot, in wall space facing +Z. */
function walls(B, fn, { low = true } = {}) {
  B.at(-5.95, 0, -HD, 0, () => fn(4.1, 'back')); B.at(5.95, 0, -HD, 0, () => fn(4.1, 'back'));
  for (const s of [-1, 1]) { B.at(s * HW, 0, -1.7, -s * PI / 2, () => fn(8.6, s)); if (low) B.at(s * HW, 0, 4.3, -s * PI / 2, () => fn(3.4, s, true)); }
}
const backWall = (B, fn) => B.at(0, 0, -HD, 0, fn);
const leftWall = (B, z, fn) => B.at(-HW, 0, z, PI / 2, fn);
const rightWall = (B, z, fn) => B.at(HW, 0, z, -PI / 2, fn);
/** Posts at the free spots on the walls. */
function posts(K, set, w = 0.26, d = 0.22) {
  set();
  for (const x of [-7.85, 7.85]) K.box(x, 2.4, -HD + d / 2, w, 4.8, d, { ao: 0.3 });
  for (const s of [-1, 1]) for (const z of s < 0 ? [-5.0, -1.9, -0.7] : [-4.6, -0.75]) K.box(s * (HW - d / 2), 2.4, z, d, 4.8, w, { ao: 0.3 });
}
function panelRun(K, len, col, rail, { layer = 'plain', fx = 0, railFx = F.gloss, h = 1.2 } = {}) {
  K.m(col, fx, layer); K.box(0, h / 2, 0.08, len, h, 0.16, { b: 0, ao: 0.3, skip: 'yz' });
  K.m(rail, railFx, railFx ? 'plain' : 'wood'); K.box(0, h + 0.03, 0.11, len, 0.1, 0.24, { b: 0.03 });
}
function side(B, x, z, ry, fn) { B.at(x, 0, z, ry, fn); B.blob(x, z, 0.15, 0.15, 0.45, 0.4); }

/** Floor medallion: keeps the ball motif and adds a town ring. */
function medallion(K, T, ring) {
  const [outer, mid, top] = T.medal;
  K.m(outer, F.gloss); X.disc(K, 0, MZ, 2.55, 0.008, 56);
  K.m(0xfbf5ec, F.gloss); X.disc(K, 0, MZ, 2.12, 0.012, 56);
  K.m(mid, F.gloss); X.disc(K, 0, MZ, 1.98, 0.016, 56);
  const half = (r, a0, y) => { const o = a0 ? 0.1 : -0.1, c = K.v(0, y, MZ + o, 0, 1, 0); let prev; for (let i = 0; i <= 24; i++) { const a = a0 + (i / 24) * PI, v = K.v(Math.cos(a) * r, y, MZ + o + Math.sin(a) * r * 0.95, 0, 1, 0); if (i) K.otri(c, prev, v); prev = v; } };
  K.m(top, F.gloss); half(1.82, PI, 0.02); K.m(0xfff8f0, F.gloss); half(1.82, 0, 0.02);
  K.m(mid, F.gloss); X.disc(K, 0, MZ, 0.68, 0.024, 32); K.m(0xfff8f0, F.gloss); X.disc(K, 0, MZ, 0.49, 0.028, 32);
  ring(K, (a, r = 2.33) => [Math.cos(a) * r, MZ + Math.sin(a) * r]);
}
const flat = (K, pts, y = 0.014) => K.face(pts.map(([x, z]) => [x, y, z]), [0, 1, 0]);
const dot = (K, x, z, r, n = 10, y = 0.014) => flat(K, circlePts(r, n).map(([a, b]) => [x + a, z + b]), y);
const spoke = (K, a, r0, r1, w0, w1 = 0, y = 0.014) => { const c = Math.cos(a), s = Math.sin(a), p = (r, w) => [c * r - s * w, MZ + s * r + c * w]; flat(K, w1 ? [p(r0, -w0), p(r1, -w1), p(r1, w1), p(r0, w0)] : [p(r0, -w0), p(r1, 0), p(r0, w0)], y); };

// ---------------------------------------------------------------- towns
const DRESS = {
  verm(B, T, A) {
    const K = B.K, NAVY = 0x2f4a80, TEAK = 0xa8683a;
    walls(B, (len) => {
      panelRun(K, len, 0xf2ece0, TEAK, { layer: 'boards', railFx: 0 });
      K.m(NAVY, F.gloss); K.box(0, 0.2, 0.17, len, 0.4, 0.03, { b: 0 });
      K.m(0xf08a40, F.gloss); K.box(0, 0.48, 0.17, len, 0.08, 0.03, { b: 0 });
      K.m(ROPE, 0, 'rope'); const n = Math.round(len / 1.4); for (let i = 0; i < n; i++) { const x0 = -len / 2 + (i * len) / n; K.tube(sag([x0, 1.08, 0.22], [x0 + len / n, 1.08, 0.22], 0.16, 8), 0.03, 5); }
    });
    backWall(B, () => {
      X.porthole(B, FX, 3.05, 0.85, A.round);
      X.lifeRing(K, -4.4, 3.2, 0.14, 0.26); X.lifeRing(K, -7.55, 3.2, 0.14, 0.24);
    });
    sunbeam(B, FX, 2.3, 1.7, 1.8, -HD, 0xffd0a0, 0.1, 1.0, 4.5);
    leftWall(B, -3.4, () => { X.porthole(B, 0, 2.9, 0.8, A.round2); });
    rightWall(B, -2.6, () => { K.m(NAVY, F.gloss); K.disc(0, 2.75, 0, 0.62, 0.06, 28); X.shipWheel(K, 0, 2.75, 0.16, 0.95); });
    rightWall(B, 0.25, () => { X.oars(K, 0, 2.6, 0.1, 0.95); X.lifeRing(K, 0, 2.6, 0.2, 0.32); });
    leftWall(B, 1.0, () => X.picture(B, 0, 2.5, 1.9, 1.27, A.board, TEAK));
    X.bunting(K, [-7.7, 4.4, -0.6], [-7.7, 4.4, 2.3], [0xf08a40, 0xfaf6ee, 0x3f6ab0, 0xe8483a], 8, 0.25, 0.3, true);
    // ship model on a teak sideboard
    const y = X.cabinet(K, FX, FZ, 3.1, 0.85, 0.72, NAVY, TEAK, { fx: F.gloss, layer: 'plain', topFx: 0, topLayer: 'wood', inset: 0x3f5f98 });
    X.liner(K, FX - 0.4, y, FZ, 1.3, 0.08);
    X.lighthouse(K, FX + 1.2, y, FZ - 0.05, 0.85);
    B.halo(FX + 1.2, y + 1.15, -5.85, 0.6, 0.6, 0xffd070, 0.4);
    X.bunting(K, [-7.9, 4.6, -5.7], [-3.9, 4.6, -5.7], [0xf08a40, 0xfaf6ee, 0x3f6ab0, 0xe8483a], 12, 0.15, 0.24, true);
    side(B, RX, RZ, -1.0, () => {
      X.barrel(K, -0.1, 0, -0.1, 1.15); X.ropeCoil(K, 0.25, 0, 0.25, 0.18, 3);
      K.push(0.15, 0.75, 0.3, 0, -0.25, 0); X.anchor(K, 0, 0, 0, 1.25, 0x4a5468, 0.15); K.pop();
    });
    side(B, LX, LZ, 0.5, () => { X.telescope(K, 0, 0, 0, 1.25, 0); });
    for (const s of [-1, 1]) { const t = X.pot(K, s * 7.3, 0, 5.25, 1.05, NAVY, { band: GOLD }); X.palm(K, s * 7.3, t, 5.25, 1.3, 0.25, s < 0 ? -0.5 : PI + 0.5); }
    medallion(K, T, (K) => {
      for (let i = 0; i < 16; i++) { K.m(i % 2 ? 0xfbf5ec : 0xf0a060, F.gloss); spoke(K, (i / 16) * TAU, 2.14, i % 4 ? 2.42 : 2.54, i % 4 ? 0.1 : 0.18); }
      K.m(0xfbf5ec, F.gloss); for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU; spoke(K, a, 2.6, 3.3, 0.3, 0, 0.01); }
    });
  },

  rt(B, T, A) {
    const K = B.K, WOOD = 0x8a5c40, TEAL = 0x3f7a78;
    const sw = { cols: [0x9a9088, 0x8a8480, 0xa89a88, 0x8c8c90], col: 0x9a9088, d: 0.07, row: 0.3 };
    walls(B, (len) => { K.push(0, 0, 0.15); stoneWall(K, -len / 2, len / 2, 0, 1.2, sw); K.pop(); K.m(WOOD, 0, 'wood'); K.box(0, 1.25, 0.12, len, 0.12, 0.28, { b: 0.03 }); });
    posts(K, () => K.m(WOOD, 0, 'wood'), 0.3, 0.26);
    backWall(B, () => {
      // tunnel mouth framed in timber, looking out on the pass
      K.m(0x6a625e, 0, 'stone'); K.extrude(archPts(3.3, 4.3, 1.4, 14).map(([a, b]) => [FX + a, b]), 0, 0.2, { back: false, b: 0.05 });
      B.decalPoly(A.tall, archPts(2.3, 2.6, 0.9, 14).map(([a, b]) => [FX + a, b + 1.35]), 0.21, 2, 1.1);
      for (let i = 0; i <= 10; i++) { const a = (i / 10) * PI; stone(K, FX + Math.cos(a) * 1.4, 3.0 + Math.sin(a) * 1.12 - 0.15, 0.2, 0.26, 0x8a8078, 1, i % 4); }
      K.m(WOOD, 0, 'wood'); for (const s of [-1, 1]) { K.box(FX + s * 1.2, 1.7, 0.3, 0.22, 3.4, 0.22, { ao: 0.3 }); K.beam([FX + s * 1.2, 2.8, 0.3], [FX + s * 0.7, 3.35, 0.3], 0.14, 0.14); }
      K.box(FX, 3.4, 0.32, 3.0, 0.26, 0.26);
      X.plaque(B, FX, 3.42, 1.8, 0.36, A.extra, WOOD, { fx: 0, z: 0.45, round: 0.03, mode: 1, k: 1 });
      for (const s of [-1, 1]) { K.m(IRON); K.rod([FX + s * 0.95, 3.28, 0.45], [FX + s * 0.95, 3.1, 0.45], 0.01, 0.01, 3); X.campLantern(K, FX + s * 0.95, 2.62, 0.45, 1.05); B.halo(FX + s * 0.95, 2.85, 0.3, 0.7, 0.7, 0xffb050, 0.45); }
    });
    // supply bench and ore cart
    K.m(0x7a6a60, 0, 'stone'); K.block(FX, 0, FZ + 0.05, 3.3, 0.25, 0.85, 0.1);
    X.mineCart(K, FX - 0.65, 0.25, FZ + 0.12, 1.15, 0.1, 0x70e0c0);
    B.halo(FX - 0.6, 1.3, -5.7, 1.2, 0.9, 0x60e0c0, 0.35);
    X.crate(K, FX + 0.95, 0.25, FZ + 0.1, 0.7, -0.1, 0xb08050, TEAL);
    X.helmet(K, FX + 0.85, 0.95, FZ + 0.15, 1.2, 0xf0b030, 0.3); X.campLantern(K, FX + 1.15, 0.95, FZ - 0.05, 0.8);
    X.ropeCoil(K, FX + 0.35, 0.25, FZ + 0.25, 0.16, 3);
    leftWall(B, -3.4, () => X.windowShape(B, 0, 1.8, 1.6, 2.1, A.tall2, { shape: X.SHAPES.rect, frame: WOOD, fx: 0, layer: 'wood', t: 0.16, cols: 2, rows: 3 }));
    rightWall(B, -2.6, () => {
      X.picture(B, 0, 2.6, 1.9, 1.24, A.wide, WOOD, { fx: 0, t: 0.12 });
      K.m(WOOD, 0, 'wood'); K.box(0, 1.7, 0.2, 2.2, 0.08, 0.36);
      [0xf0b030, 0xe8603a, 0x58a0d0, 0xf4f0e8].forEach((c, i) => X.helmet(K, -0.75 + i * 0.5, 1.74, 0.2, 1.0, c));
    });
    rightWall(B, 0.25, () => { X.pickaxe(K, 0, 2.5, 0.1, 1.3, 0.6); X.pickaxe(K, 0, 2.5, 0.16, 1.3, -0.6); K.push(0, 2.5, 0.22); K.m(ROPE, 0, 'rope'); for (let i = 0; i < 3; i++) K.torus(0, -0.05, i * 0.04, 0.22 - i * 0.03, 0.035, 16, 5); K.pop(); });
    leftWall(B, 1.0, () => X.picture(B, 0, 2.5, 1.9, 1.27, A.board, WOOD, { fx: 0, t: 0.12 }));
    side(B, LX, LZ, 0, () => {
      X.crystals(K, 0, 0.15, 0, 1.1, 0x70e0c0, 0x6a6468);
      stone(K, 0.3, 0, 0.3, 0.22, 0x7a7478); X.shrooms(K, 0.35, 0, -0.25, 1.3); K.flora.fern(-0.2, 0.1, 0.3, 0.5);
    });
    B.pool(LX + 0.3, 0.03, LZ, 1.4, 1.4, 0x50e0b0, 0.3);
    side(B, RX, RZ, -1.0, () => { X.backpack(K, -0.1, 0, -0.05, 1.25, TEAL, 0xe08a40); X.logStack(K, 0.35, 0, 0.1, 0.7); });
    for (const s of [-1, 1]) { const t = X.pot(K, s * 7.3, 0, 5.25, 1.05, 0x8a8480, { fx: 0, layer: 'stone' }); pinelet(K, s * 7.3, t, 5.25, 1.5); }
    medallion(K, T, (K, p) => {
      for (let i = 0; i < 20; i++) { const a = (i / 20) * TAU; K.m(i % 2 ? 0xb8ac98 : 0xd8ccb4, 0); X.annulus(K, 0, MZ, 2.18, 2.5, 0.012, 4, a + 0.02, TAU / 20 - 0.04); }
      K.m(0xf0b050, F.glow); for (let i = 0; i < 8; i++) { const [x, z] = p((i / 8) * TAU); dot(K, x, z, 0.07, 8, 0.016); }
    });
  },

  lav(B, T, A) {
    const K = B.K, WOOD = 0x5e4458, LILAC = 0xc8b0f0;
    walls(B, (len) => {
      panelRun(K, len, 0x7a6088, WOOD, { layer: 'wood', railFx: 0 });
      K.m(WOOD, 0, 'wood'); for (let x = -len / 2 + 0.2; x < len / 2; x += 0.4) K.box(x, 0.6, 0.17, 0.06, 1.2, 0.04, { b: 0 });
      K.box(0, 0.1, 0.18, len, 0.2, 0.06, { b: 0.01 });
    });
    posts(K, () => K.m(WOOD, 0, 'wood'), 0.22, 0.2);
    backWall(B, () => {
      // moon window
      K.m(WOOD, 0, 'wood'); K.disc(FX, 3.0, 0, 1.3, 0.1, 40, { b: 0.04 });
      B.decalPoly(A.round, circlePts(1.15, 36).map(([a, b]) => [FX + a, 3.0 + b]), 0.105, 2, 1.25);
      K.m(WOOD, 0, 'wood'); for (const s of [-1, 1]) { K.box(FX + s * 0.75, 3.0, 0.13, 0.04, 1.75, 0.04, { b: 0 }); K.box(FX + s * 0.95, 3.0, 0.13, 0.04, 1.3, 0.04, { b: 0 }); }
      K.box(FX, 2.25, 0.13, 1.75, 0.04, 0.04, { b: 0 });
      for (const s of [-1, 1]) { K.m(WOOD, 0, 'wood'); K.box(FX + s * 1.6, 4.1, 0.25, 0.08, 0.08, 0.5); X.hangLantern(K, FX + s * 1.6, 3.55, 0.45, 4.1, 1.1, 0xffc080); B.halo(FX + s * 1.6, 3.55, 0.05, 0.9, 1.0, 0xffb080, 0.45); }
    });
    sunbeam(B, FX, 2.0, 1.8, 2.0, -HD, 0xb8a0ff, 0.12, 1.0, 4.5);
    // memorial altar
    const y = X.cabinet(K, FX, FZ, 3.0, 0.8, 0.72, WOOD, 0x7a5a70, { topFx: 0, topLayer: 'wood', inset: 0x8a70a0, knob: GOLD });
    K.m(0xe8e0f4, F.cloth, 'cloth'); K.box(FX, y + 0.005, FZ, 1.3, 0.012, 0.84, { b: 0 }); K.box(FX, y - 0.25, FZ + 0.425, 1.3, 0.5, 0.012, { b: 0 });
    K.m(WOOD, 0, 'wood'); K.block(FX, y, FZ - 0.15, 1.4, 0.18, 0.36, 0.03);
    X.incense(K, FX, y, FZ + 0.2, 1.0);
    for (const s of [-1, 1]) { X.lilies(K, FX + s * 0.5, y + 0.18, FZ - 0.15, 0.95, s < 0 ? 0xfff8f4 : 0xf0d8ff); X.candles(K, FX + s * 1.15, y, FZ + 0.05, 1.05); B.halo(FX + s * 1.15, y + 0.4, -5.85, 0.8, 0.7, 0xffb060, 0.4); }
    B.at(FX, y + 0.18, FZ - 0.2, 0, () => X.picture(B, 0, 0.3, 0.36, 0.44, A.extra, GOLD, { fx: F.metal, t: 0.05 }), -0.12);
    leftWall(B, -3.4, () => { B.decal(A.tall2, 0, 2.85, 0.1, 1.8, 2.3, 2, 1.25); X.shoji(K, 0, 1.7, 1.8, 2.3, 0.13, WOOD, 3, 4); K.m(WOOD, 0, 'wood'); K.box(0, 2.85, 0.05, 2.0, 2.5, 0.09); });
    rightWall(B, -2.6, () => {
      // hanging scroll
      K.m(0xd8c8e8, F.cloth, 'cloth'); K.box(0, 2.85, 0.06, 1.5, 2.6, 0.02, { b: 0 });
      B.decal(A.tall, 0, 2.9, 0.075, 1.2, 1.9, 0, 1.2);
      K.m(WOOD, 0, 'wood'); for (const d of [-1, 1]) K.rod([-0.85, 2.85 + d * 1.3, 0.08], [0.85, 2.85 + d * 1.3, 0.08], 0.05, 0.05, 8, { bottom: true });
      K.m(GOLD, F.metal); for (const d of [-1, 1]) K.ball(d * 0.88, 1.55, 0.08, 0.07);
    });
    rightWall(B, 0.25, () => X.picture(B, 0, 2.5, 0.95, 1.25, A.poster, WOOD, { fx: 0 }));
    leftWall(B, 1.0, () => X.picture(B, 0, 2.5, 1.9, 1.27, A.board, WOOD, { fx: 0 }));
    // lantern strings along the side walls
    for (const s of [-1, 1]) {
      const a = [s * 7.6, 4.5, -1.6], b = [s * 7.6, 4.5, 2.3], pts = sag(a, b, 0.25, 12); K.m(WOOD); K.tube(pts, 0.012, 3);
      for (let i = 2; i < 12; i += 4) X.paperLantern(K, pts[i][0], pts[i][1] - 0.22, pts[i][2], 0.7, i === 6 ? 0xc8a0ff : 0xffc080);
    }
    side(B, LX, LZ, 0.5, () => { X.stoneLantern(K, 0, 0, 0, 1.05, 0xa8a0b8, 0xd0a8ff); X.lavender(K, 0.3, 0, 0.3, 0.2, 10, 0.5); });
    B.pool(LX + 0.3, 0.03, LZ, 1.4, 1.4, 0xb080ff, 0.35);
    side(B, RX, RZ, 0.3, () => { X.andon(K, 0, 0, 0, 1.4, 0xffd8b0); });
    B.pool(RX - 0.3, 0.03, RZ, 1.4, 1.4, 0xffb070, 0.3);
    for (const s of [-1, 1]) { const t = X.pot(K, s * 7.3, 0, 5.25, 1.05, 0x6a5a98, { band: GOLD }); X.lavender(K, s * 7.3, t, 5.25, 0.5, 30, 0.9); }
    medallion(K, T, (K, p) => {
      K.m(LILAC, F.gloss); for (let i = 0; i < 12; i++) { const [x, z] = p((i / 12) * TAU); for (let j = 0; j < 5; j++) dot(K, x + Math.cos(j * 1.257) * 0.09, z + Math.sin(j * 1.257) * 0.09, 0.07, 8); }
      K.e(0xffe0a0, 1.0, F.soft); for (let i = 0; i < 12; i++) { const [x, z] = p((i / 12) * TAU); dot(K, x, z, 0.05, 8, 0.018); }
    });
  },

  cel(B, T, A) {
    const K = B.K, JADE = 0x3a9a80, CREAM = 0xfbf4e6;
    walls(B, (len) => {
      panelRun(K, len, 0x6ab49a, CREAM);
      for (let x = -len / 2 + 0.6; x < len / 2 - 0.4; x += 1.2) { K.m(0x84c4ac); K.panel(x, 0.62, 0.16, 0.95, 0.7, 0.03, 0.12, { b: 0.01 }); K.m(GOLD, F.metal); K.box(x, 1.0, 0.19, 0.8, 0.025, 0.02, { b: 0 }); K.box(x, 0.24, 0.19, 0.8, 0.025, 0.02, { b: 0 }); }
    });
    backWall(B, () => {
      X.windowShape(B, FX, 1.75, 2.3, 2.5, A.tall, { shape: X.SHAPES.soft, frame: CREAM, cols: 3, rows: 3 });
      X.drapes(K, FX, 1.75, 2.3, 2.5, 0xf4b0c0);
      X.valance(K, FX - 1.65, FX + 1.65, 4.5, 0.36, 0xf4a0b4, GOLD, 3, 0.25);
    });
    sunbeam(B, FX, 1.75, 2.2, 2.5, -HD, 0xfff0c8, 0.11, 1.0, 4.5);
    // tea sideboard
    const y = X.cabinet(K, FX, FZ, 3.1, 0.9, 0.72, JADE, MARBLE, { fx: F.gloss, layer: 'plain', topFx: F.marble, inset: 0x58b098 });
    K.m(GOLD, F.metal); K.cyl(FX - 0.2, y, FZ + 0.05, 0.42, 0.44, 0.03, 20);
    X.teapot(K, FX - 0.25, y + 0.03, FZ, 1.5, 0xfbf6ee); X.teacup(K, FX + 0.08, y + 0.03, FZ + 0.22, 1.4); X.teacup(K, FX - 0.5, y + 0.03, FZ + 0.25, 1.4, 0xf8c8d4);
    X.cakeStand(K, FX + 0.75, y, FZ, 1.3);
    const u = X.urn(K, FX - 1.15, y, FZ, 0.6); X.bouquet(K, FX - 1.15, u - 0.05, FZ, 0.3, T.flowers, 12);
    [0xe8a0b0, 0xa8d0b8, 0xf0d080].forEach((c, i) => { K.m(c, F.gloss); K.cyl(FX + 1.25 + (i % 2) * 0.12, y, FZ - 0.2 + i * 0.2, 0.08, 0.08, 0.2 + (i % 2) * 0.06, 10); K.m(GOLD, F.metal); K.cyl(FX + 1.25 + (i % 2) * 0.12, y + 0.2 + (i % 2) * 0.06, FZ - 0.2 + i * 0.2, 0.085, 0.085, 0.04, 10); });
    leftWall(B, -3.4, () => X.windowShape(B, 0, 1.8, 1.7, 2.3, A.tall2, { frame: CREAM, cols: 3, rows: 4 }));
    rightWall(B, -2.6, () => {
      K.m(CREAM, F.gloss); K.extrude(archPts(2.5, 2.3, 1.25, 18).map(([a, b]) => [a, b + 1.6]), 0, 0.06, { back: false });
      B.decalPoly(A.wide, archPts(1.5, 1.5, 0.75, 14).map(([a, b]) => [a, b + 1.75]), 0.065, 0, 1.1);
      X.rainbowArch(K, 0, 2.5, 0.1, 1.15, 0.035);
      for (const s of [-1, 1]) { K.m(0xffffff, F.soft); for (const [a, b, r] of [[0, 0, 0.16], [0.15, -0.03, 0.12], [-0.15, -0.03, 0.12]]) K.ball(s * 0.98 + a, 2.45 + b, 0.14, r, r * 0.85, 0.1, 10, 6); }
    });
    rightWall(B, 0.25, () => X.picture(B, 0, 2.5, 0.95, 1.25, A.poster, GOLD, { fx: F.metal, mat: CREAM }));
    leftWall(B, 1.0, () => X.picture(B, 0, 2.5, 1.9, 1.27, A.board, GOLD, { fx: F.metal }));
    // flower garland over the board
    for (let i = 0; i < 9; i++) { const t = i / 8; K.flora.clump(-7.8, 3.75 - Math.sin(t * PI) * 0.3, -0.4 + t * 2.8, 0.22, 0.18, 0.24, { pal: i % 2 ? 'green' : 'cool', flowers: [X.RAINBOW[i % 6]], nf: 3, fs: 0.28 }); }
    side(B, LX, LZ, 0, () => X.fountain(K, 0, 0, 0, 1.05));
    B.pool(LX + 0.3, 0.03, LZ, 1.2, 1.2, 0x60d0e0, 0.25);
    side(B, RX, RZ, 0, () => { const t = X.urn(K, 0, 0, 0, 1.05); X.topiary(K, 0, t, 0, 1.3, 2); });
    for (const s of [-1, 1]) { const t = X.urn(K, s * 7.3, 0, 5.25, 1.1); X.bouquet(K, s * 7.3, t - 0.1, 5.25, 0.55, X.RAINBOW, 20); }
    medallion(K, T, (K) => { X.RAINBOW.forEach((c, i) => { K.m(mix(c, 0xffffff, 0.25), F.gloss); X.annulus(K, 0, MZ, 2.14 + i * 0.065, 2.205 + i * 0.065, 0.012, 56); }); });
  },

  fuch(B, T, A) {
    const K = B.K, BAM = 0xc8a868, OLIVE = 0x6a7a40, PINK = 0xd84890;
    walls(B, (len) => {
      K.m(0x8a6a48, 0, 'wood'); K.box(0, 0.6, 0.07, len, 1.2, 0.14, { b: 0, skip: 'yz' });
      const n = Math.round(len / (X.lo ? 0.3 : 0.16));
      for (let i = 0; i < n; i++) { K.m(K.vary(BAM, 0.12), F.gloss); K.cyl(-len / 2 + ((i + 0.5) * len) / n, 0, 0.16, (len / n) * 0.5, (len / n) * 0.5, 1.2, 6, { top: false, k0: 0.7 }); }
      X.bambooPole(K, [-len / 2, 1.22, 0.17], [len / 2, 1.22, 0.17], 0.08, 0xa88848);
      K.m(PINK, F.cloth, 'cloth'); K.box(0, 0.95, 0.24, len, 0.07, 0.02, { b: 0 });
    });
    for (const x of [-7.8, 7.8]) for (const [a, b] of [[0, 0], [0.14, 0.05], [0.05, 0.14]]) X.bambooPole(K, [x - Math.sign(x) * a, 0, -HD + 0.12 + b], [x - Math.sign(x) * a, 4.8, -HD + 0.12 + b], 0.08);
    backWall(B, () => {
      X.windowShape(B, FX, 1.8, 2.4, 2.0, A.wide, { shape: X.SHAPES.rect, frame: 0x8a6a48, fx: 0, layer: 'wood', cols: 3, rows: 1 });
      for (const s of [-1, 1]) X.bambooPole(K, [FX + s * 1.4, 1.5, 0.2], [FX + s * 1.4, 4.3, 0.2], 0.08);
      X.thatch(K, FX - 1.8, FX + 1.8, 4.45, 0.05, 0.7, 0.5);
      for (const s of [-1, 1]) { K.flora.ivy(FX + s * 1.65, 4.4, 0.3, 0.7, 2.2, 'fern'); for (let i = 0; i < 4; i++) X.hibiscus(K, FX + s * (1.6 + (i % 2) * 0.12), 3.9 - i * 0.45, 0.42, 0.13, i % 2 ? 0xff4aa8 : 0xff80c0, [0, 0.3, 1]); }
    });
    sunbeam(B, FX, 1.8, 2.3, 2.0, -HD, 0xffd8a0, 0.12, 1.0, 4.5);
    // expedition gear
    X.trunk(K, FX - 0.85, 0, FZ, 1.3, 0.7, 0.7, OLIVE); X.trunk(K, FX - 0.9, 0.7, FZ - 0.03, 1.0, 0.45, 0.58, 0xa87848, 0.08);
    X.pithHelmet(K, FX - 1.05, 1.18, FZ, 1.2, 0.4); X.binoculars(K, FX - 0.6, 1.15, FZ + 0.1, 1.2, 0.3);
    K.m(0x8a6a48, 0, 'planks'); K.box(FX + 0.75, 0.4, FZ, 1.5, 0.8, 0.7, { ao: 0.3, skip: 'y' });
    K.m(PINK, F.cloth, 'cloth'); K.box(FX + 0.75, 0.81, FZ, 1.56, 0.03, 0.76, { b: 0 }); K.box(FX + 0.75, 0.65, FZ + 0.38, 1.56, 0.32, 0.02, { b: 0 });
    for (let i = 0; i < 5; i++) X.safariBall(K, FX + 0.2 + i * 0.27, 0.95, FZ + 0.15, 0.12, (i - 2) * 0.2);
    for (let i = 0; i < 4; i++) X.safariBall(K, FX + 0.33 + i * 0.27, 0.95, FZ - 0.12, 0.12, 0);
    X.plaque(B, FX + 0.75, 0.3, 1.1, 0.26, A.extra, 0x6a4a30, { fx: 0, z: FZ + 0.35, round: 0.03 });
    leftWall(B, -3.4, () => { X.windowShape(B, 0, 1.8, 1.7, 2.1, A.tall, { shape: X.SHAPES.rect, frame: 0x8a6a48, fx: 0, layer: 'wood', cols: 2, rows: 2 }); X.thatch(K, -1.2, 1.2, 4.4, 0.05, 0.5, 0.4); });
    rightWall(B, -2.5, () => X.picture(B, 0, 2.95, 2.0, 1.33, A.board, 0x8a6a48, { fx: 0, t: 0.12 }));
    rightWall(B, 0.25, () => X.picture(B, 0, 2.5, 0.95, 1.25, A.poster, 0x8a6a48, { fx: 0 }));
    leftWall(B, 1.0, () => X.picture(B, 0, 2.5, 1.9, 1.24, A.wide2, 0x8a6a48, { fx: 0, t: 0.12 }));
    for (const [s, z, l] of [[-1, -5.3, 2.4], [-1, -1.6, 1.3], [-1, -0.6, 0.9], [1, -4.9, 2.2], [1, -4.2, 1.2], [1, -0.9, 1.1]]) B.at(s * (HW - 0.3), 0, z, -s * PI / 2, () => {
      K.flora.ivy(0, 4.65, 0, 1.0, l, 'fern'); K.flora.ivy(0.25, 4.65, 0.06, 0.8, l * 0.6);
      K.flora.clump(0, 4.55, 0, 0.45, 0.25, 0.3, { pal: 'green', flowers: [0xff4aa8, 0xff80c0], nf: 4, fs: 0.32 });
    });
    side(B, LX, LZ, 0.6, () => X.globe(K, 0, 0, 0, 1.1));
    side(B, RX, RZ, 0, () => { const t = X.pot(K, 0, 0, 0, 1.0, 0xc8a060, { fx: 0, layer: 'rope' }); X.tropical(K, 0, t, 0, 1.0, [0xff4aa8, 0xffc040, 0xff80c0]); });
    for (const s of [-1, 1]) { const t = X.pot(K, s * 7.3, 0, 5.25, 1.1, PINK, { band: 0xf0d080 }); if (s < 0) X.bamboo(K, s * 7.3, t, 5.25, 1.9, 7, 0.28); else X.tropical(K, s * 7.3, t, 5.25, 1.15, [0xff4aa8, 0xff80c0, 0xffc040]); }
    medallion(K, T, (K) => {
      for (let i = 0; i < 24; i++) { K.m(i % 2 ? 0xf0d080 : 0xe870a8, 0); spoke(K, (i / 24) * TAU, 2.16, 2.52, 0.26); }
    });
  },

  saff(B, T, A) {
    const K = B.K, CHAR = 0x3e4050, SAFF = 0xf0a020;
    walls(B, (len) => {
      panelRun(K, len, 0x4a4c5c, SAFF, { fx: F.gloss, railFx: F.metal });
      K.e(0xffc060, 1.1, F.soft); K.box(0, 1.12, 0.17, len, 0.03, 0.02, { b: 0 });
      K.m(0x5a5c6e, F.gloss); for (let x = -len / 2 + 0.5; x < len / 2 - 0.3; x += 1.0) K.box(x, 0.55, 0.17, 0.9, 0.9, 0.03, { b: 0.01 });
    });
    backWall(B, () => {
      X.windowShape(B, FX, 2.1, 3.0, 2.1, A.wide, { shape: X.SHAPES.rect, frame: CHAR, t: 0.1, cols: 3, rows: 1, sill: false });
      K.m(SAFF, F.metal); K.box(FX, 2.0, 0.12, 3.2, 0.05, 0.06, { b: 0 });
    });
    sunbeam(B, FX, 2.1, 2.8, 2.1, -HD, 0xffe0a0, 0.1, 1.0, 4.5);
    // holographic city table
    K.m(CHAR, F.gloss); K.block(FX, 0, FZ, 3.2, 0.85, 0.8, 0.15);
    K.m(SAFF, F.metal); K.block(FX, 0.6, FZ, 3.23, 0.08, 0.83, 0.16, { b: 0.01 });
    K.m(0xe8e8f0, F.gloss); K.block(FX, 0.85, FZ, 3.3, 0.08, 0.88, 0.16);
    K.e(0x3a80c0, 1.0, F.soft); K.block(FX, 0.93, FZ, 3.0, 0.01, 0.66, 0.1, { b: 0 });
    X.cityModel(K, FX, 0.94, FZ, 2.7, 0.55, 0.95, true);
    B.halo(FX, 1.4, -5.9, 2.0, 1.0, 0x50c0ff, 0.35); B.pool(FX, 0.03, -4.7, 2.2, 1.0, 0x50c0ff, 0.25);
    B.decal(A.extra, FX, 0.32, FZ + 0.405, 1.8, 0.36, 1, 1.1);
    leftWall(B, -3.4, () => X.windowShape(B, 0, 1.7, 1.9, 2.5, A.tall, { shape: X.SHAPES.rect, frame: CHAR, t: 0.1, cols: 2, rows: 3 }));
    rightWall(B, -2.6, () => X.picture(B, 0, 2.85, 2.1, 1.4, A.board, CHAR, { mode: 1, k: 1.05, t: 0.07 }));
    rightWall(B, 0.25, () => X.picture(B, 0, 2.5, 0.95, 1.25, A.poster, SAFF, { fx: F.metal, t: 0.06 }));
    leftWall(B, 1.0, () => {
      K.m(CHAR, F.gloss); K.panel(0, 2.6, 0, 2.4, 1.7, 0.06, 0.1);
      K.e(0xff70c0, 1.3); for (let i = 0; i < 3; i++) K.torus(0, 2.6, 0.08, 0.3 + i * 0.2, 0.025, 32, 5);
      X.spoon(K, 0, 2.6, 0.2, 1.2, -0.3); B.halo(0, 2.6, 0.1, 1.3, 1.0, 0xff60b0, 0.35);
    });
    // light fins
    for (const s of [-1, 1]) for (const z of s < 0 ? [-5.2, -1.4] : [-4.5, -1.1]) { K.m(CHAR, F.gloss); K.box(s * (HW - 0.06), 2.9, z, 0.12, 2.8, 0.2); K.e(0xffc060, 1.3); K.box(s * (HW - 0.13), 2.9, z, 0.03, 2.6, 0.06, { b: 0 }); }
    side(B, LX, LZ, 0, () => {
      K.m(CHAR, F.gloss); K.lathe(0, 0, 0, [[0.4, 0], [0.4, 0.1], [0.25, 0.2], [0.2, 0.9], [0.35, 1.05], [0.3, 1.1], [0, 1.05]], seg(20, 12));
      K.m(SAFF, F.metal); K.ring(0, 1.07, 0, 0.34, 0.025, 20, 4); K.ring(0, 0.15, 0, 0.33, 0.02, 20, 4);
      X.orb(K, 0, 1.65, 0, 0.26);
    });
    B.pool(LX + 0.3, 0.03, LZ, 1.4, 1.4, 0xff60b0, 0.35);
    side(B, RX, RZ, -0.8, () => {
      const t = X.block(K, 0, 0, 0.6, 1.0, 0xe8e8f0, SAFF, F.gloss);
      K.m(CHAR, F.gloss); K.cyl(0, t, 0, 0.16, 0.12, 0.1, 14); X.masterBall(K, 0, t + 0.28, 0, 0.2);
      X.glassCase(B, 0, t, 0, 0.6, 0.65, 0.6, SAFF);
    });
    for (const s of [-1, 1]) { K.m(CHAR, F.gloss); K.block(s * 7.3, 0, 5.25, 0.7, 0.75, 0.7, 0.06); K.m(SAFF, F.metal); K.block(s * 7.3, 0.6, 5.25, 0.73, 0.06, 0.73, 0.06, { b: 0 }); X.topiary(K, s * 7.3, 0.75, 5.25, 1.3, 2, 'warm'); }
    medallion(K, T, (K) => {
      K.m(SAFF, F.metal); for (let i = 0; i < 12; i++) X.annulus(K, 0, MZ, 2.24, 2.42, 0.012, 6, (i / 12) * TAU, TAU / 12 - 0.12);
      K.e(0xff80c0, 1.1, F.soft); X.annulus(K, 0, MZ, 2.62, 2.67, 0.01, 64);
    });
  },

  cin(B, T, A) {
    const K = B.K, BAS = 0x5a5058, EMBER = 0xff7020, TEAL = 0x3aa8a8;
    const sw = { cols: [0x6a5c60, 0x5e545a, 0x7a6460, 0x665a64], col: 0x6a5c60, d: 0.08, row: 0.32 };
    walls(B, (len) => {
      K.push(0, 0, 0.15); stoneWall(K, -len / 2, len / 2, 0, 1.2, sw); K.pop();
      K.m(0xc86848, 0, 'clay'); K.box(0, 1.25, 0.12, len, 0.12, 0.28, { b: 0.03 });
      K.e(EMBER, 1.4); K.box(0, 0.06, 0.24, len, 0.05, 0.03, { b: 0 });
    });
    backWall(B, () => {
      X.windowShape(B, FX, 2.35, 2.5, 1.85, A.wide, { shape: X.SHAPES.octa, frame: BAS, fx: 0, layer: 'stone', t: 0.18, cols: 3, rows: 1, sill: false });
      for (const s of [-1, 1]) { K.m(IRON, F.metal); K.rod([FX + s * 1.75, 2.6, 0], [FX + s * 1.75, 2.8, 0.3], 0.03, 0.03, 5); K.lathe(FX + s * 1.75, 2.75, 0.3, [[0.04, 0], [0.14, 0.2], [0.12, 0.25], [0, 0.22]], 8); X.flame(K, FX + s * 1.75, 2.98, 0.3, 0.6); B.halo(FX + s * 1.75, 3.1, 0.05, 0.8, 0.9, 0xff8030, 0.45); }
    });
    sunbeam(B, FX, 2.35, 2.3, 1.8, -HD, 0xffc890, 0.12, 1.0, 4.5);
    // fossil lab bench
    K.m(BAS, 0, 'stone'); K.block(FX, 0, FZ, 3.2, 0.8, 0.75, 0.06);
    K.push(FX, 0, FZ + 0.37); stoneWall(K, -1.55, 1.55, 0, 0.78, { ...sw, row: 0.26, d: 0.05 }); K.pop();
    K.m(0xe8d8c8, F.marble); K.block(FX, 0.8, FZ, 3.3, 0.1, 0.88, 0.06);
    X.volcano(K, FX - 0.95, 0.9, FZ, 0.95);
    B.halo(FX - 0.95, 1.6, -5.9, 1.0, 0.9, 0xff7020, 0.45);
    K.m(0x8a3a30, F.cloth, 'cloth'); K.box(FX + 0.6, 0.915, FZ, 1.7, 0.03, 0.66, { b: 0 });
    X.fossil(K, FX + 0.15, 0.93, FZ, 0.3, 0, 0.2); X.fossil(K, FX + 0.8, 0.93, FZ, 0.24, 1); X.amber(K, FX + 1.25, 0.93, FZ + 0.05, 1.0);
    X.glassCase(B, FX + 0.6, 0.9, FZ, 1.75, 0.95, 0.7, 0xc88848);
    X.plaque(B, FX + 0.6, 0.42, 1.2, 0.3, A.extra, 0xc88848, { fx: F.metal, z: FZ + 0.42, round: 0.03 });
    leftWall(B, -3.4, () => X.windowShape(B, 0, 1.8, 1.7, 2.3, A.tall, { shape: X.SHAPES.soft, frame: 0xc86848, cols: 2, rows: 2 }));
    rightWall(B, -2.6, () => X.picture(B, 0, 2.65, 2.1, 1.4, A.board, BAS, { mode: 1, k: 1.0 }));
    rightWall(B, 0.25, () => { X.surfboard(K, -0.2, 1.5, 0.1, 1.0, TEAL, 0xfff4e0, 0.12); X.surfboard(K, 0.25, 1.55, 0.2, 0.95, 0xf08040, 0xfff4e0, -0.1); });
    leftWall(B, 1.0, () => X.picture(B, 0, 2.5, 1.9, 1.24, A.wide2, 0xc86848, { t: 0.11 }));
    side(B, LX, LZ, 0, () => { X.basalt(K, 0, 0, 0, 1.15, 7); for (let i = 0; i < 5; i++) { const a = i * 1.3; gem(K, Math.cos(a) * 0.36, 0, Math.sin(a) * 0.36, 0.07, 0.4 + (i % 3) * 0.15, i % 2 ? 0xff8030 : 0xffb040, Math.sin(a) * 0.4, -Math.cos(a) * 0.4, 1.3); } });
    B.pool(LX + 0.3, 0.03, LZ, 1.4, 1.4, 0xff7020, 0.4);
    side(B, RX, RZ, 0, () => { const t = X.pot(K, 0, 0, 0, 1.0, BAS, { fx: 0, layer: 'stone' }); X.cycad(K, 0, t, 0, 0.7); });
    for (const s of [-1, 1]) { const t = X.pot(K, s * 7.3, 0, 5.25, 1.05, TEAL, { band: 0xf08040 }); X.palm(K, s * 7.3, t, 5.25, 1.2, 0.2, s < 0 ? -0.6 : PI + 0.6); for (let i = 0; i < 5; i++) X.hibiscus(K, s * 7.3 + Math.cos(i * 1.26) * 0.3, t + 0.12, 5.25 + Math.sin(i * 1.26) * 0.3, 0.13, i % 2 ? 0xff4a4a : 0xffa030, [Math.cos(i * 1.26), 0.8, Math.sin(i * 1.26)]); }
    medallion(K, T, (K) => {
      K.e(0xff8030, 1.15, F.soft); for (let i = 0; i < 16; i++) spoke(K, (i / 16) * TAU, 2.15, 2.52, 0.2);
      K.m(0xffc060, F.gloss); for (let i = 0; i < 16; i++) spoke(K, (i / 16) * TAU, 2.15, 2.36, 0.1, 0, 0.018);
    });
  },

  ind(B, T, A) {
    const K = B.K, INDIGO = 0x4a48b0, WINE = 0xb02a48;
    walls(B, (len) => {
      panelRun(K, len, 0xe4e0ec, GOLD, { fx: F.marble, railFx: F.metal });
      for (let x = -len / 2 + 0.65; x < len / 2 - 0.5; x += 1.3) { K.m(INDIGO, F.gloss); K.panel(x, 0.62, 0.16, 1.05, 0.72, 0.03, 0.05, { b: 0.01 }); K.m(GOLD, F.metal); K.extrude(X.starPts(x, 0.62, 0.2, 4, 0.4), 0.19, 0.21, { back: false, b: 0 }); }
    });
    for (const x of [-7.7, 7.7]) X.column(K, x, -5.72, 4.8, 0.22);
    for (const [x, z] of [[-7.8, -4.75], [7.8, -4.7]]) X.column(K, x, z, 4.8, 0.2);
    backWall(B, () => {
      X.windowShape(B, FX, 2.45, 1.6, 1.95, A.tall, { shape: X.SHAPES.gothic, frame: MARBLE, fx: F.marble, cols: 2, rows: 2, sill: false });
      for (const s of [-1, 1]) X.banner(B, FX + s * 1.3, 4.35, 0.62, 1.8, s < 0 ? A.ban : A.ban2);
    });
    // trophy cabinet
    const y = X.cabinet(K, FX, FZ, 3.1, 0.8, 0.75, INDIGO, MARBLE, { fx: F.gloss, layer: 'plain', topFx: F.marble, inset: 0x5c5ac8, doors: 4 });
    K.m(WINE, F.cloth, 'cloth'); K.box(FX, y + 0.015, FZ, 2.9, 0.03, 0.62, { b: 0 }); K.box(FX, y + 0.68, FZ - 0.32, 2.9, 1.36, 0.03, { b: 0 });
    K.m(MARBLE, F.marble); K.block(FX, y, FZ, 0.6, 0.2, 0.5, 0.03);
    X.trophy(K, FX, y + 0.2, FZ, 1.4, 0xffc850); X.trophy(K, FX - 0.9, y + 0.03, FZ, 1.15, 0xe0e8f8); X.trophy(K, FX + 0.9, y + 0.03, FZ, 1.15, 0xe09a60);
    X.glassCase(B, FX, y, FZ, 3.0, 1.4, 0.7);
    K.e(0xfff0c8, 1.5); K.box(FX, y + 1.36, FZ - 0.25, 2.8, 0.03, 0.05, { b: 0 });
    B.halo(FX, y + 0.7, FZ - 0.29, 1.5, 0.8, 0xffc860, 0.4);
    X.plaque(B, FX, 0.42, 1.3, 0.3, A.extra, GOLD, { fx: F.metal, z: FZ + 0.4, round: 0.03 });
    leftWall(B, -3.4, () => X.windowShape(B, 0, 1.7, 1.6, 2.5, A.tall2, { shape: X.SHAPES.gothic, frame: MARBLE, fx: F.marble, cols: 2, rows: 3 }));
    rightWall(B, -2.6, () => { X.picture(B, 0, 2.6, 2.1, 1.4, A.board, GOLD, { fx: F.metal, t: 0.12, k: 1.15 }); K.m(GOLD, F.metal); K.extrude(X.starPts(0, 3.75, 0.32, 5, 0.45, PI / 2), 0, 0.08, { back: false }); });
    rightWall(B, 0.25, () => X.banner(B, 0, 3.9, 0.95, 2.3, A.ban));
    leftWall(B, 1.0, () => { X.picture(B, 0, 2.6, 1.9, 1.24, A.wide, GOLD, { fx: F.metal, t: 0.12, mat: 0xf4f0f8 }); X.valance(K, -1.4, 1.4, 4.4, 0.25, INDIGO, GOLD, 3, 0.3); });
    side(B, LX, LZ, 0, () => {
      const t = X.plinth(K, 0, 0, 1.1, 0.36);
      K.m(WINE, F.cloth, 'cloth'); K.puff(0, t + 0.08, 0, 0.6, 0.16, 0.6, 0.4, 12);
      X.crown(K, 0, t + 0.15, 0, 1.2);
      X.glassDome(B, 0, t, 0, 0.36, 0.8);
    });
    B.pool(LX + 0.3, 0.03, LZ, 1.3, 1.3, 0xffd070, 0.3);
    side(B, RX, RZ, 0, () => X.brazier(K, 0, 0, 0, 1.15, 0x4a48a0));
    B.pool(RX - 0.3, 0.03, RZ, 1.5, 1.5, 0xff9040, 0.35);
    for (const s of [-1, 1]) { const t = X.urn(K, s * 7.3, 0, 5.25, 1.1); X.topiary(K, s * 7.3, t, 5.25, 1.2, 2); }
    medallion(K, T, (K, p) => {
      K.m(GOLD, F.metal); X.annulus(K, 0, MZ, 2.5, 2.58, 0.012, 64);
      for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU + PI / 8, [x, z] = p(a); K.m(parseInt(Art.BADGES[i][0].slice(1), 16), F.gloss); dot(K, x, z, 0.15, 8); K.m(GOLD, F.metal); X.annulus(K, x, z, 0.15, 0.19, 0.016, 16); }
      K.m(GOLD, F.metal); for (let i = 0; i < 8; i++) spoke(K, (i / 8) * TAU, 2.2, 2.46, 0.08);
    });
  },
};

function pinelet(K, x, y, z, h) {
  K.m(0x7a5440, 0, 'wood'); K.cyl(x, y, z, 0.07, 0.05, h * 0.4, 6);
  for (let i = 0; i < 4; i++) { const r = 0.55 - i * 0.12, yy = y + h * (0.25 + i * 0.2); K.m(mix(0x2f6a58, 0x5a9a68, i / 3), F.leaf, 'leaf'); K.lathe(x, yy, z, [[0, 0.05, 0.6], [r, 0, 0.8], [r * 0.5, h * 0.18], [0, h * 0.38, 1.15]], 10, { crease: 0.5 }); }
}

const EXTRA = {
  rt: [400, 80, Art.label('ROUTE 10 TRAIL', '#6a4430', '#ffe0a0', { edge: '#c89868' })],
  lav: [120, 150, (g, w, h) => { P.fill(g, w, h, P.grad(g, 0, 0, 0, h, ['#e8dcf8', '#c8b4e8'])); P.circ(g, w / 2, h * 0.5, 32, '#f0b8c8'); P.circ(g, w / 2 - 11, h * 0.47, 5, '#4a3a60'); P.circ(g, w / 2 + 11, h * 0.47, 5, '#4a3a60'); P.heart(g, w / 2, h * 0.85, 12, '#a888d8'); P.sparkle(g, 24, 26, 12, '#fff'); }],
  fuch: [340, 80, Art.label('SAFARI GEAR', '#5a7a3a', '#fff0c8')],
  saff: [400, 80, Art.label('SAFFRON SKYLINE', '#1c2a48', '#80e0ff', { edge: '#f0a020' })],
  cin: [320, 80, Art.label('ISLAND FOSSILS', '#4a3a40', '#ffc080', { edge: '#e87840' })],
  ind: [340, 80, Art.label('HALL OF FAME', '#2e2c68', '#f8d880', { font: Art.SERIF, edge: '#d8a848' })],
};

export function centerLocal(T) {
  const B = new Build(T.seed, HW, HD, [1024, 1536]), K = B.K, k = T.key;
  townSurroundings(B, k);
  const art = artSlots(B, {
    round: [320, 320, Art.view(k, 3)], round2: [256, 256, Art.view(k, 8)],
    tall: [280, 360, Art.view(k, 3)], tall2: [260, 340, Art.view(k, 8)],
    wide: [400, 260, Art.view(k, 8)], wide2: [360, 234, Art.view(k, 5)], small: [300, 196, Art.view(k, 11)],
    board: [420, 280, Art.board(T)], poster: [220, 290, Art.poster(T)],
    ban: [140, 340, Art.banner(T)], ban2: [140, 340, Art.banner(T, '#b02a48', '#f0c860', (g, x, y, r) => P.ball2d(g, x, y, r))],
    ...(EXTRA[k] ? { extra: EXTRA[k] } : {}),
  });

  // name plate under the main sign
  const tag = B.A.add(720, 96, Art.namePlate(T));
  backWall(B, () => {
    K.m(T.trim ?? 0xfaf4ec, T.trimFx ?? F.gloss); K.panel(0, 3.12, 0.34, 3.3, 0.5, 0.17, 0.2, { seg: 4 });
    B.decalPoly(tag, roundRect(3.16, 0.42, 0.16, 4).map(([x, y]) => [x, y + 3.12]), 0.515, 1, 1.0);
  });
  // entrance mat
  K.m(mul(T.main, 0.5), F.cloth, 'cloth'); K.block(0, 0, 5.15, 3.0, 0.03, 1.3, 0.15, { b: 0.01 });
  B.T.fx = 0; B.T.c = [1, 1, 1]; B.T.flatUV(B.A.add(360, 140, Art.doorMat(T)), 0, 0.034, 5.15, 2.8, 1.1);
  // second lounge picture
  rightWall(B, 1.68, () => X.picture(B, 0, 2.5, 1.05, 0.69, k === 'fuch' || k === 'cin' || k === 'ind' ? art.small : art.wide, T.frame ?? C.wood, { fx: T.frameFx ?? F.gloss, t: 0.07 }));
  vase(K, -5.95, 0.53, 0.85, T.flowers, T.main, 0.8);

  B.rect(-6.1, -5.55, 1.9, 0.45); B.blob(-6, -5.5, 1.5, 0.35, 0.4, 0.4);
  B.circ(LX, LZ, 0.45); B.circ(RX, RZ, 0.45);
  DRESS[k](B, T, art);
  return B.finish();
}
