import { fbm, smooth } from '../../../../core.js';
import { MANOR } from '../layout/mansion.js';
import { F, mul, mix, PI, HP, TAU, cnt, seg, ART, Q } from './manor-kit.js';
import { buildShell, blot, runs } from './manor-shell.js';
import { PAINT } from './manor-art.js';
import * as P from './manor-props.js';
import { sag } from '../../../../hd/town/kit.js';
import { C, f, sci, curve } from './manor-props.js';

// The main house: a grand estate gutted by fire and taken back by the jungle.

const rug = (a, b, c, d) => ART.rug(a, b, c, d);
const border = (col, inset = 0.8, w = 0.3) => (g, [x0, z0, x1, z1]) => { g.strokeStyle = col; g.lineWidth = w; g.strokeRect(x0 + inset, z0 + inset, x1 - x0 - inset * 2, z1 - z0 - inset * 2); };

const STYLES = {
  foyer: { floor: 0x85766c, pat: 2, wall: 0x9a5a50, wallFx: F.damask, burn: 0.45, paint: border('rgba(90,40,30,.5)') },
  atrium: { floor: 0x8a7c70, pat: 2, wall: 0xb8a488, wallFx: F.scorch, burn: 0.5, dado: 0x8a7c70, dadoTex: 'stone', trim: 0x6a5e58, trimTex: 'stone', wear: 0.8 },
  dining: { floor: 0x8a5a3c, pat: 1, wall: 0x4e6a58, wallFx: F.damask, burn: 0.5 },
  kitchen: { floor: 0x968e82, pat: 4, wall: 0xb4a890, wallFx: F.bead, burn: 0.55, dado: 0x5a7a78, dadoH: 1.0 },
  study: { floor: 0x6e4630, pat: 8, wall: 0x4a5a78, wallFx: F.stripe, burn: 0.4 },
  gallery: { floor: 0x94684a, pat: 1, wall: 0x7a3440, wallFx: F.damask, burn: 0.35, trim: 0x4a2e24 },
  stairs: { floor: 0x8a8078, pat: 3, wall: 0x8a7a70, wallFx: F.scorch, burn: 0.65, dado: 0x6a5e58, dadoTex: 'stone' },
  library: { floor: 0x7a5034, pat: 0, wall: 0x6a5a40, wallFx: F.stripe, burn: 0.45 },
  parlor: { floor: 0x9a6a48, pat: 1, wall: 0x7a5a80, wallFx: F.damask, burn: 0.4 },
  vault: { floor: 0x7a6a70, pat: 3, wall: 0x8a6a5a, wallFx: F.brick, burn: 0.2, dado: 0x5a4a48, dadoTex: 'stone', wear: 0.2 },
};

export const HOUSE = {
  seed: 11, H: 4.2, sunDir: [-0.38, 0.86, -0.3], age: 0.22, soot: 0.3, shaftCol: 0xffc890, shaftK: 0.24, leaf: 0.72,
  gaps: [['foyer', 's', 0, 2.2], ['stairs', 'n', -20, 2.2]],
  light: { sky: [0.46, 0.42, 0.56], gnd: [0.34, 0.27, 0.27], key: [0.42, 0.34, 0.27], sun: [0.95, 0.66, 0.38], fill: [0.2, 0.17, 0.15], fog: 0x15110f, fogR: [30, 62] },
};

export function buildHouse(R) {
  buildShell(R, STYLES, { floor: 0x7a5a44, pass: 3, passCol: 0x6a5e58, wall: 0x9a8a78, dado: C.woodD, trim: 0x3e2a22, cap: 0x2e2628, core: 0x5a4c48, mass: 0x241c1e, massY: 0.5, passWall: { wall: 0x7a6a60, wallFx: F.brick, burn: 0.3 }, });
  const rooms = { foyer, atrium, dining, kitchen, study, gallery, stairs, library, parlor, vault };
  for (const [id, fn] of Object.entries(rooms)) { R.room = id; fn(R, R.K); }
  R.room = null;
  scatter(R);
  grounds(R);
}

const low = { tall: false };
const win = (R, side, w, o) => R.wall(side, w, () => P.window_(R, o));
const pic = (R, side, w, key, paint, y = 2.5, pw = 1.3, ph = 1.6, o) => R.wall(side, w, () => P.portrait(R, key, paint, y, pw, ph, o));
const lampW = (R, side, w, lit = true) => R.wall(side, w, () => P.sconce(R, 0, 2.3, lit));
const ivyW = (R, side, w, width = 2, h = 2.8, pal) => R.wall(side, w, () => P.ivy(R, 0, R.H - 0.1, width, h, pal));
const creepW = (R, side, w, pal) => R.wall(side, w, () => P.creeper(R, 0, R.H - 0.2, pal));
const heap = (R, x, z, r = 1.1) => { R.round(x, z, r * 0.8, () => { P.rubble(R.K, 0, 0, r, r * 0.6, 14); P.timber(R.K, [-r, 0.2, -0.3], [r * 0.8, r * 0.7, 0.4], 0.3); }, { age: 0.1 }); };
const col = (R, x, z, h, broken) => R.tall(x, z, () => R.round(x, z, 0.5, () => P.column(R.K, h, 0.36, C.stone, broken), { age: 0.1 }));

// ---------------------------------------------------------------- foyer
function foyer(R, K) {
  R.rug('run1', PAINT.runner('#7a2a30', '#c8a050', '#3a2030'), 0, 16.5, 3, 12.5, 0.62);
  R.flat('exit', PAINT.exit, 0, 0.03, 23.1, 3, 1.3, { px: 128 });
  // entrance: open double doors and a porch
  for (const s of [-1, 1]) {
    R.tag([s * 2.4, 24, 0, -1]);
    K.s(C.stone, 'stone'); K.box(s * 2.5, 2.1, 24.25, 0.6, 4.2, 0.8, { b: 0.04 });
    R.tag();
    K.push(s * 2.2, 0, 24.3, s * 1.25);
    K.s(C.woodD, 'wood'); K.box(-s * 1.05, 1.5, 0, 2.1, 3, 0.14, { b: 0.03 });
    K.s(C.wood, 'wood'); for (const y of [0.8, 2.1]) K.box(-s * 1.05, y, 0, 1.5, 1.0, 0.18, { b: 0.03 });
    K.s(C.brass, 'plain', F.metal); K.ball(-s * 1.85, 1.4, 0, 0.08, 0.08, 0.16); K.pop();
    R.round(s * 3.6, 23.1, 0.45, () => P.pottedPalm(R, 1.3));
  }
  K.s(C.stoneD, 'stone'); K.box(0, -0.25, 26, 7, 0.5, 4, { b: 0.03 });
  for (let i = 0; i < 3; i++) K.box(0, -0.35 - i * 0.15, 28.3 + i * 0.5, 6 + i * 0.4, 0.4, 0.5, { b: 0.03 });
  R.light(0, 23, 0xffd8a8, 1.2, 7, true);

  // north wall: portraits and columns flanking the way in
  for (const s of [-1, 1]) {
    col(R, s * 3.1, 10.7, 4.2);
    R.wall('n', s * 6, () => { P.portrait(R, 'fp' + s, s < 0 ? PAINT.person(0, 0.4, 5) : PAINT.beast(1, 0.5), 2.75, 1.5, 1.8, { tilt: s > 0 ? 0.08 : 0 }); P.sconce(R, -1.5, 2.4); P.sconce(R, 1.5, 2.4, s < 0); });
    R.against('n', s * 6, 2.6, 0.7, () => { P.cabinet(K, 2.6, 1.0, 0.7, C.wood, { top: 0xa89c90, topTex: 'plain', topFx: F.marble }); K.push(-0.8, 1, 0); P.urn(K, 0.6); K.pop(); P.candle(R, 0.8, 1, 0); f.bookStack(K, 0.1, 1, 0, 3, P.BOOKS); }, low);
  }
  // east: windows and a longcase clock
  win(R, 'e', 13.5, { drape: C.red, broken: true, v: 1 }); win(R, 'e', 20.5, { drape: C.red, torn: true });
  R.against('e', 17, 1.0, 0.7, () => P.grandfather(R));
  R.against('e', 13.5, 2.2, 0.7, () => bench(K), low);
  // west
  R.against('w', 12, 1.6, 0.7, () => { P.cabinet(K, 1.6, 1.1, 0.7, C.woodD, { rows: 3 }); K.push(0, 1.1, 0); P.urn(K, 0.7, 0x8a4a3a); K.pop(); }, low);
  pic(R, 'w', 12, 'fvol', PAINT.volcano(0.5), 2.7, 1.8, 1.3);
  // the researcher's camp behind Imre
  R.put(-7.8, 20.8, HP, 2.4, 1.2, () => {
    K.s(0x4a6a8a, 'cloth', F.velvet); K.puff(0, 0.1, 0, 2.2, 0.2, 1.0, 0.4); K.s(0xd8d0c0, 'cloth'); K.puff(-0.8, 0.24, 0, 0.4, 0.16, 0.7, 0.5);
    K.s(0x8a6a40, 'cloth', F.velvet); K.puff(1.5, 0.4, -0.1, 0.6, 0.8, 0.45, 0.5); K.s(0x6a8a50, 'cloth'); K.rod([1.15, 0.9, -0.1], [1.85, 0.9, -0.1], 0.14, 0.14, 8, { bottom: true });
  }, { age: 0 });
  R.round(-7.9, 23, 0.5, () => {
    P.crate(K, 0.8, 0x9a7a50);
    K.s(C.iron, 'plain', F.metal); K.cyl(0, 0.8, 0, 0.14, 0.12, 0.06, 8); K.cyl(0, 1.14, 0, 0.14, 0.05, 0.1, 8);
    K.lit(0xffc070, 1.3, F.lamp); K.cyl(0, 0.86, 0, 0.1, 0.1, 0.28, 8);
    R.glow(0, 1, 0, 0xffb060, 1.4, 0.45, 0.08); R.light(0.5, -0.5, 0xffb060, 1.6, 7);
  }, { age: 0 });
  P.pages(K, -6.5, 21.5, 1, 4);
  // collapse in the south-east corner
  heap(R, 7.6, 22.4, 1.3);
  R.wall('e', 22.6, () => P.timber(K, [-0.5, 3.6, 0.2], [0.8, 0.1, 2.2], 0.36));
  creepW(R, 'e', 22.8); ivyW(R, 'n', -8, 2, 3); ivyW(R, 'w', 20.5, 2.5, 3);
  P.growth(R, 8.2, 18.6, 0.7); P.growth(R, -8.3, 10.9, 0.8);
  P.embers(R, 6.8, 17.2, 0.8);
  R.shaft(2.5, 15, 2.3); 
  P.debris(K, 4, 19, 3, 14);
}
function bench(K, colr = C.red) {
  K.s(C.woodD, 'wood'); K.box(0, 0.45, 0, 2.2, 0.1, 0.65, { b: 0.02 });
  for (const a of [-1, 1]) for (const b of [-1, 1]) f.leg(K, a * 0.95, b * 0.24, 0.42, 0.05, C.woodD);
  K.s(colr, 'cloth', F.velvet); K.puff(0, 0.57, 0, 2.1, 0.16, 0.6, 0.35);
}

// ---------------------------------------------------------------- atrium
function chandelier(R) {
  const K = R.K, brass = 0xc8963e;
  // cracked crater
  K.s(0x5a4e4a, 'stone'); K.patch(0, 0.03, 0, 2.6, 2.6, 16, 0.2, 0.5, 1);
  for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; K.s(K.vary(0xa89888, 0.1), 'stone'); K.push(Math.cos(a) * 2.2, 0.05, Math.sin(a) * 2.2, -a, 0, 0.25 + K.R() * 0.2); K.box(0, 0, 0, 0.6, 0.12, 0.7, { b: 0.03 }); K.pop(); }
  K.push(0, 0.95, 0, 0.4, 0.42, 0.15, 1.15);
  const gold = () => K.s(brass, 'plain', F.metal);
  gold(); K.lathe(0, -0.7, 0, [[0, 0], [0.15, 0.15], [0.4, 0.4], [0.45, 0.6], [0.2, 0.8], [0.12, 1.2], [0.25, 1.5], [0.1, 1.8], [0.08, 2.4], [0.18, 2.5], [0, 2.6]], seg(14));
  const tiers = [[1.9, 0, 12], [1.25, 0.8, 8], [0.65, 1.5, 6]];
  tiers.forEach(([r, y, n], t) => {
    gold(); K.ring(0, y, 0, r, 0.07, seg(32, 16), 6); K.ring(0, y - 0.18, 0, r * 0.96, 0.03, seg(32, 16), 4);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + t, c = Math.cos(a), s = Math.sin(a), bent = t === 0 && i % 5 === 2;
      gold(); K.tube(curve([[c * 0.2, y - 0.1, s * 0.2], [c * r * 0.5, y - 0.35, s * r * 0.5], [c * r, y, s * r], [c * (r + 0.15), y + (bent ? -0.3 : 0.15), s * (r + 0.15)]], 8), 0.04, 5);
      const px = c * (r + 0.15), pz = s * (r + 0.15), py = y + (bent ? -0.3 : 0.15);
      K.lathe(px, py, pz, [[0.03, 0], [0.13, 0.08], [0.12, 0.1]], 8);
      K.s(C.cream); K.cyl(px, py + 0.08, pz, 0.045, 0.045, 0.3, 6, { b: 0 });
      if (i % 3 === 0 && !bent) { K.lit(0xffa040, 1, F.flame); K.ball(px, py + 0.48, pz, 0.05, 0.1, 0.05, 6, 4); }
      // crystal drops and swags
      const b = a + TAU / n, m = a + PI / n;
      K.s(0xd8ecff, 'plain', F.gloss);
      K.lathe(c * r, y - 0.55, s * r, [[0, 0], [0.07, 0.15], [0, 0.35]], 5);
      if (Q > 0.5) for (let j = 1; j < 5; j++) { const q = j / 5, aa = a + (b - a) * q; K.ball(Math.cos(aa) * r, y - 0.1 - Math.sin(q * PI) * 0.3, Math.sin(aa) * r, 0.045, 0.06, 0.045, 4, 3, { ao: 0 }); }
      if (t < 2 && i % 2) { K.s(brass, 'plain', F.metal); K.rod([Math.cos(m) * r, y, Math.sin(m) * r], [0, y + 1.0, 0], 0.015, 0.015, 3); }
    }
  });
  K.pop();
  // broken chain
  K.s(C.iron, 'plain', F.metal);
  for (let i = 0; i < 16; i++) { const t = i / 15, x = 0.6 + t * 2.6, z = 0.5 + Math.sin(t * 5) * 0.5 + t; K.push(x, Math.max(0.06, 2.4 - t * 6), z, i, i % 2 ? HP : 0); K.torus(0, 0, 0, 0.1, 0.03, 8, 4); K.pop(); }
  P.shards(K, 0, 0, 4, 50, 0xd0e8ff);
  P.rubble(K, -1.2, -0.8, 0.9, 0.4, 8);
  P.timber(K, [-2.2, 0.2, 1.2], [1.0, 1.3, -1.6], 0.34);
}
function atrium(R, K) {
  const [x, z] = MANOR.chandelier;
  R.rug('mosaic', PAINT.mosaic, x, z, 11, 11, 0.4, { round: true, px: 512, k: 0.6 });
  blot(R.g, x, z, 5, '30,20,15', 0.5, R);
  R.round(x, z, 2.3, () => chandelier(R), { age: 0.05, soot: 0.15 });
  R.light(x, z, 0xffb060, 0.6, 7);
  R.glow(x, 1.6, z, 0xffc080, 2.2, 0.12, 0.1);
  R.fx(3, 14, x, 0.3, z, 0xd8ecff, 0.08, { a: 2, b: 2.5, k: 1.5 });
  R.shaft(x + 0.3, z + 0.3, 3.0, 0.8);

  // colonnade in the corners, some columns down
  col(R, -6.5, -5.6, 4.2); col(R, 6.5, -5.6, 2.2, true); col(R, -6.5, 5.6, 1.6, true); col(R, 6.5, 5.6, 4.2);
  R.put(4.6, -6.9, 0.1, 3.4, 0.9, () => P.fallenColumn(K, 3, 0.36), { age: 0.1 });
  R.put(-4.6, 6.9, -0.08, 3, 0.9, () => P.fallenColumn(K, 2.6, 0.36), { age: 0.1 });
  // dry fountain and stained glass on the north wall
  win(R, 'n', 0, { w: 2.6, h: 2.6, y: 1.3, stained: true, frame: C.stoneD });
  R.put(0, -7.0, 0, 4.4, 1.8, () => {
    K.s(C.stoneD, 'stone'); K.block(0, 0, 0, 4.4, 0.6, 1.8, 0.6);
    K.s(0x3a5a58, 'plain', F.gloss); K.block(0, 0.6, 0, 3.9, 0.02, 1.3, 0.5, { b: 0 });
    K.s(C.stone, 'plain', F.marble); K.lathe(0, 0.6, -0.3, [[0.3, 0], [0.15, 0.3], [0.15, 0.6], [0.7, 0.85], [0.75, 0.95], [0.6, 0.95], [0, 0.85]], 16);
    for (let i = 0; i < 6; i++) { K.s(0x5a8a40, 'plain', F.leaf); K.cyl(K.rnd(-1.6, 1.6), 0.62, K.rnd(-0.2, 0.5), 0.18, 0.18, 0.02, 8, { b: 0 }); }
  }, { age: 0.1 });
  for (const s of [-1, 1]) { win(R, 'n', s * 4.6, { w: 1.4, broken: s > 0, v: 1 }); creepW(R, 'n', s * 2.6); }
  // overgrown beds in the corners
  for (const [cx, cz] of [[-8, -7], [8, -7], [-8, 7], [8, 7]]) P.growth(R, cx, cz, 1.3, { flowers: [0xff8aa0, 0xfff0c0] });
  R.tall(-8, -7, () => R.round(-8, -7, 0.6, () => P.sapling(R, 3.6), { age: 0 }));
  R.tall(8, 7, () => R.round(8, 7, 0.6, () => P.sapling(R, 3.2, 'green'), { age: 0 }));
  for (const [s, w] of [['w', -5], ['w', 5], ['e', -5], ['e', 5]]) { ivyW(R, s, w, 2.6, 3.2); R.wall(s, w * 0.62, () => banner(R, '#7a2a30', '#d8b060')); }
  P.leaves(K, -5, -4, 3, 30); P.leaves(K, 5, 4, 3, 30);
  R.fx(3, 16, 0, 0.5, 0, 0xfff0a0, 0.06, { a: 3, b: 7, k: 1.2 });
  heap(R, 8, -3.8, 0.8);
}
function banner(R, a, b) {
  const K = R.K, top = 3.8;
  K.s(C.brass, 'plain', F.metal); K.rod([-0.6, top, 0.2], [0.6, top, 0.2], 0.04, 0.04, 6);
  R.cloth('ban' + a, PAINT.banner(a, b), 0.45, 4, 8, (u, v) => { const t = 1 - v, cut = v === 0 ? Math.abs(u - 0.5) * 0.6 + (u === 0.75 ? 0.3 : 0) : 0; return [(u - 0.5) * 1.0, top - t * 2.3 + cut, 0.2 + Math.sin(u * 9 + t * 3) * 0.04 + t * 0.05, 0.6 + 0.4 * v]; }, { px: 192, sway: (x, y) => ((top - y) / 2.3) * 0.04 });
}

// ---------------------------------------------------------------- dining
function dining(R, K) {
  // the long table stands east of the burglar's sight line
  const tx = 22.6, tz = 2.2;
  R.rug('rugD', rug('#6a2a30', '#c8a050', '#e0d0b0', '#2e4a40'), tx, tz, 5.6, 8.4, 0.6);
  R.put(tx, tz, HP, 6.4, 1.9, () => {
    f.table(K, 6.4, 1.9, 0.95, C.woodD, { leg: 0.09 });
    for (const s of [-1, 1]) f.leg(K, 0, s * 0.75, 0.75, 0.09, C.woodD);
    // torn cloth
    K.s(C.linen, 'cloth', F.cloth);
    K.grid(16, 6, (u, v) => {
      const x = -3.1 + u * 4.6 + (u === 1 ? Math.sin(v * 20) * 0.3 : 0), q = (v - 0.5) * 2.6, over = Math.max(0, Math.abs(q) - 0.97);
      return [x, 0.97 - over - (over > 0 ? Math.sin(u * 30) * 0.08 : 0), Math.sign(q) * Math.min(Math.abs(q), 0.99), 1 - over];
    }, { su: 4, sv: 2, two: true });
    K.s(C.red, 'cloth'); K.box(-0.8, 0.985, 0, 4.4, 0.01, 0.5, { b: 0 });
    for (let i = 0; i < 5; i++) for (const s of [-1, 1]) {
      const x = -2.5 + i * 1.25; if (K.R() < 0.15) continue;
      f.plate(K, x, 0.98, s * 0.6, 0.22, 0xe8e0d0);
      K.s(C.gold, 'plain', F.metal); K.lathe(x + 0.3, 0.98, s * 0.35, [[0.06, 0], [0.015, 0.04], [0.015, 0.14], [0.07, 0.2], [0.07, 0.3], [0, 0.22]], 8);
    }
    P.candelabra(R, -1.6, 0.98, 0, 1.3, 1.3); P.candelabra(R, 1.4, 0.98, 0, 1.3, 1.0);
    K.s(0xc0c4cc, 'plain', F.metal); K.lathe(0, 0.98, 0, [[0.4, 0], [0.4, 0.03], [0.3, 0.05], [0.28, 0.2], [0.15, 0.32], [0.04, 0.36], [0.05, 0.42], [0, 0.44]], 14);
    f.bottle(K, 2.5, 0.96, 0.1, 1.6, 0x3a5a3a); K.push(2.7, 1.05, -0.3, 0.5, 0, HP); f.bottle(K, 0, 0, 0, 1.6, 0x6a2a30); K.pop();
    f.fruitBowl(K, -2.6, 0.98, 0);
  }, { soot: 0.2 });
  for (let i = 0; i < 4; i++) {
    const z = tz - 2.3 + i * 1.5;
    R.put(tx + 1.45, z, -HP + R.rnd(-0.2, 0.2), 0.6, 0.6, () => P.chair(K, C.green));
    if (i === 1) R.put(tx - 1.7, z, 0.6, 0.8, 0.8, () => P.tipped(K, () => P.chair(K, C.green)));
    else if (i !== 3) R.put(tx - 1.45, z + 0.1, HP + R.rnd(-0.4, 0.4), 0.6, 0.6, () => P.chair(K, C.green));
  }
  R.put(tx, tz + 3.75, PI, 0.6, 0.6, () => P.chair(K, C.red));
  R.against('e', 0, 2.6, 0.75, () => P.hutch(K, 2.6));
  R.against('e', 4.5, 2.6, 0.75, () => P.hutch(K, 2.6));
  R.against('n', 14, 3.2, 0.9, () => P.fireplace(R, { pic: ['dpic', PAINT.beast(3, 0.5)] }));
  win(R, 'w', -5, { drape: C.green, torn: true }); win(R, 'w', 5, { drape: C.green, boards: true });
  pic(R, 'n', 26, 'dp2', PAINT.old(ART.flowers, 0.6), 2.6, 1.1, 1.4, { tilt: -0.1 });
  R.against('s', 13.5, 2.4, 0.7, () => { P.cabinet(K, 2.4, 1, 0.7, C.wood); for (let i = 0; i < 4; i++) f.plate(K, -0.6, 1 + i * 0.04, 0, 0.2); f.teapot(K, 0.5, 1, 0, 0xc8d4e8, 1.5); }, low);
  // the burglar's loot
  R.round(12.2, 6.6, 0.7, () => {
    for (const [x, z, s] of [[0, 0, 1], [0.6, 0.3, 0.8]]) { K.s(0x8a7a5a, 'cloth', F.cloth); K.ball(x, 0.4 * s, z, 0.4 * s, 0.45 * s, 0.38 * s, 10, 7, { wob: 0.1 }); K.lathe(x, 0.75 * s, z, [[0.12 * s, 0], [0.2 * s, 0.2 * s], [0, 0.15]], 8); }
    K.s(0xc0c4cc, 'plain', F.metal); K.rod([0, 0.8, 0], [0.2, 1.3, 0.1], 0.04, 0.08, 6); K.rod([-0.1, 0.8, 0], [-0.3, 1.2, -0.1], 0.03, 0.06, 6);
  });
  R.wall('s', 24.5, () => P.timber(K, [-1.5, 3.4, 0.2], [1.2, 0.1, 1.0], 0.34));
  R.A.rect(24.5, 7.4, 1.6, 0.5);
  ivyW(R, 'e', -5.5, 2.4, 2.6); creepW(R, 'w', 7.3);
  P.growth(R, 26.3, 7.2, 0.8); P.growth(R, 11.8, 3.6, 0.6);
  R.shaft(18, -1.5, 2.2);
  P.shards(K, 19.5, 4, 1.5, 16, 0xe8e0d0);
}

// ---------------------------------------------------------------- kitchen
function stove(R) {
  const K = R.K;
  K.mat(C.brick, 'stone', F.brick); K.phase = 0.7; K.box(0, 2.1, -0.3, 3.6, 4.2, 0.4, { b: 0 }); K.phase = 0;
  K.s(0x34343c, 'plain', F.metal); K.box(0, 0.55, 0.1, 3, 1.0, 1.0, { b: 0.05 }); K.box(0, 1.08, 0.1, 3.2, 0.08, 1.1, { b: 0.02 });
  for (const x of [-0.8, 0.8]) { K.s(0x4a4a54, 'plain', F.metal); K.box(x, 0.55, 0.62, 1.0, 0.6, 0.06, { b: 0.03 }); K.lit(0xff6a20, 0.8, F.flame); K.box(x, 0.6, 0.66, 0.6, 0.12, 0.02, { b: 0 }); }
  K.s(C.brass, 'plain', F.metal); K.rod([-1.5, 0.95, 0.72], [1.5, 0.95, 0.72], 0.03, 0.03, 6);
  K.s(C.copper, 'plain', F.metal); K.push(0, 2.4, -0.1, 0, 0, 0, [1.8, 1, 0.7]); K.lathe(0, 0, 0, [[1, 0], [1, 0.2], [0.4, 1.0], [0.35, 1.8], [0, 1.8]], 4, { a0: PI / 4, crease: 2 }); K.pop();
  pot(K, -0.8, 1.12, 0.1, 0.36); pot(K, 0.7, 1.12, 0.2, 0.26, 0x3a3a44);
  R.fx(5, 4, -0.8, 1.6, 0.1, 0xb0a8a8, 0.4, { a: 1.5, b: 0.3 });
  R.light(0, 1.5, 0xff7a30, 1.6, 6.5); R.glow(0, 0.6, 0.9, 0xff7020, 1.6, 0.3, 0.15);
}
function pot(K, x, y, z, r, c = C.copper) {
  K.s(c, 'plain', F.metal); K.lathe(x, y, z, [[r * 0.8, 0], [r, r * 0.3], [r, r * 1.1], [r * 1.08, r * 1.15], [r * 0.9, r * 1.15], [r * 0.9, r * 0.5, 0.4], [0, r * 0.5, 0.3]], 12);
}
function counter(R, w) {
  const K = R.K;
  f.cabinet(K, w, 1.0, 0.9, 0x5a7a78, { top: 0xb8a080 });
  for (let x = -w / 2 + 0.4; x < w / 2 - 0.3; x += R.rnd(0.5, 0.8)) {
    const r = K.R();
    if (r < 0.25) pot(K, x, 1, 0, 0.2); else if (r < 0.5) f.jar(K, x, 1, -0.1, 1.5, K.pick([0xc8b8a0, 0xa86a4a, 0x7a8a6a]));
    else if (r < 0.7) for (let i = 0; i < 4; i++) f.plate(K, x, 1 + i * 0.04, 0.1, 0.2);
    else if (r < 0.85) { K.s(0xc8a070, 'wood'); K.box(x, 1.02, 0.1, 0.5, 0.04, 0.35); K.s(0xb87a40); K.ball(x, 1.12, 0.1, 0.18, 0.1, 0.11); }
    else f.bottle(K, x, 1, 0, 1.5, 0x5a7a4a);
  }
}
function kitchen(R, K) {
  R.against('e', 15.5, 3.6, 1.2, () => stove(R));
  R.against('n', 13.4, 3.6, 0.9, () => counter(R, 3.6), low);
  R.against('w', 14.5, 4.4, 0.9, () => counter(R, 4.4), low);
  R.wall('w', 14.5, () => {
    K.s(C.iron, 'plain', F.metal); K.rod([-2, 2.6, 0.25], [2, 2.6, 0.25], 0.03, 0.03, 5);
    for (let i = 0; i < 6; i++) { const x = -1.7 + i * 0.68, r = 0.18 + (i % 3) * 0.05; K.s(C.iron, 'plain', F.metal); K.rod([x, 2.6, 0.25], [x, 2.2, 0.25], 0.025, 0.025, 4); K.push(x, 2.2 - r, 0.22, 0, HP); K.s(i % 2 ? C.copper : 0x4a4a54, 'plain', F.metal); K.cyl(0, 0, 0, r * 0.85, r, 0.08, 12, { bottom: true }); K.pop(); }
    f.wallShelf(K, 0, 3.1, 3.6, C.wood, 0.4);
    for (let i = 0; i < 7; i++) f.jar(K, -1.5 + i * 0.5, 3.13, 0.2, 1.4, K.pick([0xc8b8a0, 0xa86a4a, 0x7a8a6a, 0xc8a050]));
  });
  R.wall('n', 13.4, () => { f.wallShelf(K, 0, 2.1, 3.2, C.wood, 0.4); for (let i = 0; i < 6; i++) { K.push(-1.3 + i * 0.52, 2.35, 0.15, 0, 1.35); f.plate(K, 0, 0, 0, 0.22, i % 2 ? 0xc8d4e8 : 0xe8e0d0); K.pop(); } });
  win(R, 'n', 22.6, { w: 1.6, h: 1.9, y: 1.5, broken: true });
  // pantry shelves and sacks around the hidden barrel
  R.against('n', 22.8, 3, 0.9, () => {
    f.cabinet(K, 3, 1.0, 0.9, 0x5a7a78, { top: 0xb8a080 });
    K.s(0xd8d4c8, 'plain', F.gloss); K.box(0, 1.05, 0, 1.2, 0.14, 0.7, { b: 0.04 }); K.s(0x4a5a58); K.box(0, 1.125, 0, 1.0, 0.01, 0.5, { b: 0 });
    K.s(C.brass, 'plain', F.metal); K.tube(curve([[0, 1.1, -0.35], [0, 1.5, -0.35], [0, 1.45, -0.1]], 6), 0.03, 5);
  }, low);
  R.against('w', 19.6, 2.4, 0.7, () => f.bookshelf(K, 2.4, 2.6, 0.7, C.wood, { rows: 4, fill: (k, x0, x1, y) => { for (let x = x0 + 0.2; x < x1 - 0.1; x += 0.38) if (k.R() < 0.8) (k.R() < 0.6 ? f.jar : f.bottle)(k, x, y, 0.05, 1.5, k.pick([0xc8b8a0, 0xa86a4a, 0x7a8a6a, 0xc8a050])); return true; } }));
  for (const [x, z, s] of [[11.7, 17.6, 1.1], [11.8, 21.4, 1], [16.3, 21.3, 1.1]]) R.round(x, z, 0.45, () => P.barrel(K, s, 0x8a5a3a));
  R.round(17.6, 21.3, 0.6, () => { for (let i = 0; i < 3; i++) { K.s(K.vary(0xb8a078), 'cloth', F.cloth); K.push((i - 1) * 0.4, 0.3 + (i === 1 ? 0.35 : 0), 0, i); K.puff(0, 0, 0, 0.6, 0.6, 0.5, 0.6, 10); K.pop(); } });
  // butcher's block
  R.put(14.6, 14.6, 0.05, 2.2, 1.2, () => {
    f.table(K, 2.2, 1.2, 0.95, C.woodL, { leg: 0.1 });
    K.s(0xc89a68, 'wood'); K.box(0, 1.02, 0, 2.2, 0.14, 1.2, { b: 0.03 });
    f.fruitBowl(K, -0.5, 1.09, 0); pot(K, 0.5, 1.09, -0.1, 0.25);
    K.s(0xc0c4cc, 'plain', F.metal); K.rbox(0.1, 1.1, 0.35, 0.35, 0.02, 0.12, 0, 0.4, 0, { b: 0 });
  });
  R.round(24, 20.6, 0.8, () => { P.crate(K, 1, 0x9a7048); K.push(0.1, 1, 0, 0.4); P.crate(K, 0.7, 0x8a6440); K.pop(); });
  
  P.embers(R, 23.8, 18.6, 0.7, { k: 0.8 });
  // wine rack and hanging herbs on the south wall
  R.wall('s', 20.5, () => {
    K.s(C.woodD, 'wood'); K.box(0, 2.3, 0.1, 3.2, 1.8, 0.2, { b: 0.03 }); for (let j = 0; j < 5; j++) K.box(0, 1.52 + j * 0.4, 0.25, 3.2, 0.05, 0.3, { b: 0 });
    for (let i = 0; i < 8; i++) for (let j = 0; j < 4; j++) { if (K.R() < 0.3) continue; K.push(-1.3 + i * 0.37, 1.7 + j * 0.4, 0.15, 0, HP); K.s(K.pick([0x3a5a40, 0x6a3040, 0x6a5a3a]), 'plain', F.gloss); K.lathe(0, 0, 0, [[0.12, 0], [0.12, 0.15], [0.05, 0.25], [0.05, 0.38], [0, 0.38]], 8); K.pop(); }
  });
  R.wall('e', 20, () => {
    K.s(C.woodD, 'wood'); K.box(0, 3.2, 0.3, 3, 0.1, 0.1);
    for (let i = 0; i < 7; i++) { const x = -1.3 + i * 0.43; K.s(0x8a7a50, 'rope'); K.rod([x, 3.2, 0.3], [x, 2.8, 0.3], 0.01, 0.01, 3); if (i % 2) { K.s(0xd8c8a0); for (let j = 0; j < 4; j++) K.ball(x + (j % 2) * 0.06, 2.75 - j * 0.14, 0.3, 0.09); } else { K.s(K.pick([0x6a7a40, 0x8a6a40, 0x9a4a30]), 'leaf'); K.lathe(x, 2.2, 0.3, [[0.05, 0], [0.16, 0.15], [0.04, 0.6]], 6); } }
  });
  R.wall('s', 15, () => { f.wallShelf(K, 0, 2.2, 3, C.wood, 0.45); for (let i = 0; i < 4; i++) pot(K, -1.1 + i * 0.75, 2.23, 0.24, 0.2 + (i % 2) * 0.06); });
  R.against('e', 12.4, 1.2, 0.8, () => { K.s(0x8a9a90, 'plain', F.gloss); K.box(0, 1.1, 0, 1.1, 2.2, 0.8, { b: 0.1 }); K.s(C.iron); K.box(0, 1.5, 0.41, 1.0, 0.03, 0.02, { b: 0 }); K.s(0xc0c4cc, 'plain', F.metal); K.box(0.35, 1.2, 0.45, 0.05, 0.4, 0.06); K.box(0.35, 1.8, 0.45, 0.05, 0.3, 0.06); });
  blot(R.g, 23, 15.5, 4, '20,14,12', 0.6, R);
  creepW(R, 'w', 11.2); P.growth(R, 11.8, 10.9, 0.8);
  R.shaft(19.5, 15, 2);
  P.shards(K, 18, 17, 2, 14, 0xe0d8c8);
}

// ---------------------------------------------------------------- study
function study(R, K) {
  R.rug('rugS', rug('#2e4a6a', '#c8a050', '#d8c8a8', '#6a2a30'), 19, -16.5, 7, 5.5, 0.55);
  R.against('n', 19.5, 3.2, 0.9, () => P.fireplace(R, { col: 0x9a8e88, pic: ['spic', PAINT.person(1, 0.3)] }));
  R.against('w', -20.6, 3.2, 0.65, () => P.shelf(K, 3.2, 3.2));
  R.against('w', -12, 2.8, 0.65, () => P.shelf(K, 2.8, 3.0, { gap: 0.5 }));
  R.against('e', -15.5, 3, 0.8, () => sci.terrarium(R, 3, 0.8, 1.0, C.woodD));
  pic(R, 'n', 15, 'smap', PAINT.old(ART.map, 0.3), 2.7, 2.6, 1.9, { col: C.woodD, fx: 0, crest: false, px: 320 });
  pic(R, 'e', -12, 'sjung', PAINT.jungle(0.4), 2.6, 2.2, 1.6, { lamp: true });
  win(R, 's', 23.5, { drape: C.blue, broken: true });
  R.put(22.8, -13.2, -2.3, 1.3, 1.1, () => P.armchair(K, 0x7a3a2a));
  R.put(24.6, -12.0, -2.6, 1.3, 1.1, () => P.armchair(K, 0x7a3a2a));
  R.round(25.6, -13.6, 0.5, () => { P.sideTable(K, 0.5); P.candle(R, 0, 0.8, 0, 0.25, 1.2); f.bookStack(K, 0.15, 0.8, 0.15, 2, P.BOOKS); });
  R.round(14.5, -11.6, 0.6, () => P.globeStand(R));
  R.round(26, -18.6, 0.55, () => sci.telescope(K), { ry: 2.4, s: 1.4 });
  R.against('s', 14.5, 2.4, 0.7, () => { P.cabinet(K, 2.4, 1, 0.7, C.woodD, { rows: 3 }); sci.orrery(R, -0.5, 1, 0, 0.4); sci.bellJar(R, 0.6, 1, 0, 0.25, 0.55, (x, y, z) => sci.egg(K, x, y, z, 1.1, 0xf8d8e4, 0xe88ab0)); }, low);
  // expedition trunk
  R.put(12.6, -23.4, 0.1, 1.2, 0.7, () => { f.chest(K, 1.2, 0.8, 0.7, 0x6a4a30); f.scroll(K, 0, 0.8, 0, 0.7, 0.3); }, { fill: false });
  P.pages(K, 16, -19.5, 2, 12); P.books(K, 13, -21, 1.2, 6);
  ivyW(R, 'e', -21.5, 2.5, 3); P.growth(R, 26.3, -23.3, 0.9);
  R.shaft(18.5, -16, 2);
}

// ---------------------------------------------------------------- gallery
function gallery(R, K) {
  R.rug('runG', PAINT.runner('#6a2434', '#c8a050', '#2a1a2a'), 0, -16, 3.2, 17, 0.55, { ry: HP, px: 512 });
  const N = [[-2.6, 'g1', PAINT.person(3, 0.3)], [1.2, 'g2', PAINT.person(0, 0.2, 5)], [6.6, 'g3', PAINT.person(4, 0.4)]];
  N.forEach(([x, k, p], i) => pic(R, 'n', x, k, p, 2.6, i === 1 ? 1.9 : 1.5, i === 1 ? 2.3 : 1.9, { lamp: true, px: 320, tilt: i === 2 ? 0.07 : 0 }));
  pic(R, 'n', -6.2, 'g0', PAINT.beast(0, 0.3), 3.0, 1.3, 1.5);
  const S = [[-6, 'g4', PAINT.beast(2, 0.6)], [-2, 'g5', PAINT.person(2, 0.5)], [2, 'g6', PAINT.volcano(0.5)], [6, 'g7', PAINT.beast(4, 0.5)]];
  S.forEach(([x, k, p], i) => pic(R, 's', x, k, p, 2.6, 1.6, 1.9, { lamp: i % 2 === 0, tilt: i === 1 ? -0.12 : 0 }));
  for (const [s, z] of [['w', -20], ['w', -12], ['e', -20], ['e', -12]]) pic(R, s, z, 'gs' + s + z, z < -16 ? PAINT.old(s === 'w' ? ART.sunset : ART.mountain, 0.5) : PAINT.person(s === 'w' ? 5 : 1, 0.5), 2.6, 1.4, 1.6);
  // busts and rope barriers
  for (const x of [-0.8]) R.round(x, -21.3, 0.45, () => { P.plinth(K, 1.2); P.bust(K, 1.2); });
  for (const x of [-4, 0, 4]) R.round(x, -10.7, 0.45, () => { P.plinth(K, 1.0); if (x === 0) { K.push(0, 1, 0); P.urn(K, 0.8, 0x7a3a4a); K.pop(); } else P.bust(K, 1, 0xc8b8a0); });
  for (const x of [-5.5, -1.5]) R.put(x, -12.4, 0, 2.2, 0.7, () => bench(K, 0x6a2a3a));
  for (const x of [-2.6, 1.2]) {
    for (const s of [-1, 1]) { K.s(C.brass, 'plain', F.metal); K.lathe(x + s * 1.1, 0, -20.6, [[0.18, 0], [0.05, 0.1], [0.04, 0.95], [0.08, 1.0], [0, 1.08]], 8); }
    K.s(C.red, 'cloth', F.velvet); K.tube(sag([x - 1.1, 0.95, -20.6], [x + 1.1, 0.95, -20.6], 0.35, 8), 0.04, 5);
    R.A.rect(x, -21.2, 1.15, 0.7);
  }
  // a fallen frame
  R.at(7.6, 0.75, -10.6, PI, () => P.portrait(R, 'g8', PAINT.beast(1, 0.8), 0, 1.3, 1.1), -0.3);
  R.A.rect(7.6, -10.5, 0.8, 0.4);
  R.against('n', 8.2, 0.9, 0.8, () => P.armor(K));
  P.embers(R, -8, -11.2, 0.8);
  ivyW(R, 'n', 4.2, 1.6, 2.2); creepW(R, 'w', -21.3);
  P.growth(R, -8.4, -21.4, 0.7);
  R.shaft(-2.5, -15.5, 2.3);
}

// ---------------------------------------------------------------- stairs
function flight(K, w, n, rise, run, o = {}) {
  for (let i = 0; i < n; i++) {
    const y = (i + 1) * rise, z = -i * run;
    K.s(K.vary(o.col || C.stone, 0.05), 'stone'); K.box(0, y / 2 - 0.3, z - run / 2, w, y + 0.6, run, { b: 0.02, skip: 'y', ao: 0.3 });
    K.s(mul(o.col || C.stone, 1.1), 'stone'); K.box(0, y - 0.03, z - run / 2 + 0.03, w + 0.04, 0.07, run + 0.06, { b: 0.02 });
    if (o.runner) { K.s(o.runner, 'cloth'); K.box(0, y + 0.01, z - run / 2 + 0.03, w * 0.55, 0.02, run + 0.08, { b: 0 }); K.box(0, y - rise / 2, z + 0.07, w * 0.55, rise, 0.02, { b: 0 }); }
  }
}
function rail(K, a, b, n = 8, c = C.woodD) {
  K.s(c, 'wood'); K.beam([a[0], a[1] + 1, a[2]], [b[0], b[1] + 1, b[2]], 0.14, 0.12);
  for (let i = 0; i <= n; i++) { const t = i / n, p = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; if (i % 5 === 3) continue; K.s(C.iron, 'plain', F.metal); K.box(p[0], p[1] + 0.5, p[2], 0.06, 1, 0.06, { b: 0 }); }
  for (const p of [a, b]) { K.s(c, 'wood'); K.box(p[0], p[1] + 0.6, p[2], 0.26, 1.2, 0.26); K.s(C.brass, 'plain', F.metal); K.ball(p[0], p[1] + 1.32, p[2], 0.14); }
}
function stairs(R, K) {
  const [ux] = MANOR.up;
  // the way up climbs north out of the hall toward a cold glow
  K.s(C.stoneD, 'stone'); K.box(ux, -0.3, -24.4, 4.6, 0.6, 1, { b: 0 });
  K.push(ux, 0, -24.6); flight(K, 4.2, 14, 0.26, 0.5, { runner: 0x6a2a34 });
  for (const s of [-1, 1]) {
    rail(K, [s * 2.0, 0.26, -0.2], [s * 2.0, 3.64, -6.8], 12);
    K.s(0x6a5e58, 'masonry'); K.box(s * 2.5, 1.5, -3.8, 0.6, 4.2, 7.6, { b: 0.03, ao: 0.4 });
  }
  K.s(C.stoneD, 'stone'); K.box(0, 1.5, -8.5, 5.6, 4.28, 3, { b: 0 });
  K.s(0x4a4a5a, 'plain', F.metal); for (const s of [-1, 1]) K.box(s * 1.7, 5.2, -9.6, 0.5, 3.2, 0.6, { b: 0.05 }); K.box(0, 6.9, -9.6, 4, 0.5, 0.7, { b: 0.05 });
  K.lit(0x8a60ff, 0.9, F.soft); K.box(0, 5.15, -9.8, 3, 3, 0.1, { b: 0 });
  K.lit(0x50e0d0, 1, F.flow); K.box(0, 6.9, -9.24, 3, 0.1, 0.04, { b: 0 });
  K.pop();
  R.glow(ux, 5.2, -33.5, 0x9070ff, 4, 0.5, 0.05); R.glow(ux, 2, -27, 0x8070ff, 3, 0.25, 0.05);
  R.light(ux, -24, 0x8a70ff, 2.2, 9, true);
  R.flat('exit', PAINT.exit, ux, 0.03, -22.9, 3, 1.3, { px: 128, ry: PI });
  R.rug('runT', PAINT.runner('#6a2a34', '#b89050', '#2a2030'), ux, -19.3, 2.6, 5.6, 0.65);
  for (const s of [-1, 1]) R.round(ux + s * 3, -23.2, 0.4, () => P.floorCandelabra(R, 1.0));

  // collapsed grand stair along the west wall
  R.put(-23.6, -16.5, 0, 2.6, 8, () => {
    K.push(0, 0, 4); flight(K, 2.6, 7, 0.3, 0.6, { col: 0x9a8a7a, runner: 0x6a2a34 });
    rail(K, [1.2, 0.3, -0.3], [1.2, 2.1, -3.9], 7);
    K.s(0x9a8a7a, 'stone'); K.box(0, 1.05, -5.2, 2.6, 2.1, 2, { b: 0.03 });
    K.pop();
    P.rubble(K, 0, -2.8, 1.4, 1.2, 14); P.timber(K, [-1, 3.6, -3.8], [0.8, 2.1, -0.8], 0.36); P.timber(K, [1, 0.2, -3.9], [-0.8, 2.3, -1.5], 0.3, true);
  });
  win(R, 'w', -14, { w: 1.8, h: 1.9, y: 2.0, broken: true, v: 1 });
  win(R, 'n', -14.2, { w: 1.8, h: 2.4, stained: true, frame: C.stoneD });
  R.against('n', -14.2, 2.4, 0.7, () => bench(K, 0x5a3a4a), low);
  col(R, -13, -12, 2.4, true); col(R, -13, -20.3, 4.2);
  R.against('s', -18, 1, 0.8, () => P.armor(K));
  R.against('s', -15.5, 2, 0.7, () => { P.cabinet(K, 2, 1, 0.7, C.char); K.push(0.3, 1, 0); P.urn(K, 0.7, 0x5a6a5a); K.pop(); }, low);
  pic(R, 's', -21, 'tp', PAINT.person(1, 0.9), 2.6, 1.5, 1.8, { tilt: 0.15 });
  P.embers(R, -21.5, -11.4, 1.1, { k: 1.2 }); P.embers(R, -12.2, -22.8, 0.8);
  heap(R, -23.6, -11.3, 1.1);
  creepW(R, 'e', -21.5); ivyW(R, 'n', -16.5, 2, 3); P.growth(R, -11.8, -10.8, 0.9); P.growth(R, -24.2, -22.5, 1);
  R.shaft(-17, -16.5, 2.4);
  P.debris(K, -19, -14, 3, 16);
}

// ---------------------------------------------------------------- library
function library(R, K) {
  R.rug('rugL', rug('#3a5a40', '#c8a050', '#e0d0b0', '#6a2a30'), -18.5, 0, 7, 6, 0.6);
  const sh = (side, w, width, h = 3.4, gap = 0.25) => R.against(side, w, width, 0.7, () => P.shelf(K, width, h, { d: 0.7, gap }));
  sh('n', -19.5, 4); sh('n', -14.5, 4.4, 3.4, 0.35);
  sh('e', -5.3, 3.6); sh('e', 5.3, 3.6, 3.2, 0.5);
  sh('s', -23.8, 4.4); sh('s', -13.4, 3.4, 3, 0.4);
  // the west wall is one continuous run of bookcases hiding the vault
  sh('w', -5.2, 5.4, 3.2, 0.1); sh('w', 5.2, 5.4, 3.2, 0.1);
  secretCase(R);
  // rolling ladder
  R.wall('n', -18.6, () => { K.s(C.woodL, 'wood'); for (const s of [-0.3, 0.3]) K.beam([s, 0, 1.5], [s, 3.4, 0.8], 0.07, 0.09); for (let i = 1; i < 9; i++) { const t = i / 9; K.box(0, t * 3.4, 1.5 - t * 0.7, 0.6, 0.05, 0.06, { b: 0 }); } });
  R.A.rect(-18.6, -6.9, 0.4, 0.4);
  // reading corner
  R.put(-14.2, 4.6, -2.4, 1.3, 1.1, () => P.armchair(K, 0x3e5a48));
  R.round(-13, 3.4, 0.45, () => { P.sideTable(K, 0.45, 0.75); sci.deskLamp(R, 0, 0.75, 0, 0.5); });
  R.round(-23.5, 4.8, 0.9, () => { P.sideTable(K, 0.9, 0.85); f.bookStack(K, -0.3, 0.85, 0, 4, P.BOOKS, 1.2); f.bookStack(K, 0.3, 0.85, -0.3, 2, P.BOOKS, 1.2); P.candelabra(R, 0.2, 0.85, 0.3, 1, 1.4); f.scroll(K, -0.1, 0.85, 0.5, 0.6, 0.4); });
  R.put(-22.2, 5.6, -2.2, 0.6, 0.6, () => P.chair(K, C.green));
  // toppled case smouldering in the north-east
  R.put(-14.5, -4.8, 0.25, 3, 1.2, () => { K.push(0, 0.35, 0, 0, -HP + 0.12); K.push(0, -1.2, 0); P.shelf(K, 2.8, 2.4, { d: 0.6, gap: 0.7, col: C.char }); K.pop(); K.pop(); });
  P.embers(R, -16.8, -5.6, 0.8);
  for (const [x, z] of [[-20, -5.5], [-16, 5.5], [-24.5, 2.8], [-13.5, -3]]) { P.books(K, x, z, 1.4, 8); P.pages(K, x, z, 1.8, 8); }
  for (const [x, z] of [[-21.8, -6.6], [-21.2, 6.6]]) R.round(x, z, 0.35, () => { f.bookStack(K, 0, 0, 0, 9, P.BOOKS, 1.5); });
  ivyW(R, 'n', -24.5, 3, 2.6);
  creepW(R, 'n', -22.3);
  R.shaft(-19, -0.5, 2.3);
}
function secretCase(R) {
  const d = R.plan.doors.find((q) => q.secret); if (!d) return;
  const x = R.plan.rooms[d.from][0], w = d.hw * 2, K = R.DK;
  // two leaves slide apart behind their neighbours
  for (const s of [-1, 1]) {
    K.tag([0, s * (d.hw + 0.1), -3, -100]);
    const i0 = K.n;
    K.push(x + 0.3, 0, d.z + (s * w) / 4, HP);
    P.shelf(K, w / 2, 3.0, { d: 0.5, gap: 0.05, rows: 5 });
    if (s > 0) { K.lit(0xc83a30, 0.5, F.soft); K.rbox(-0.3, 1.55, 0.3, 0.1, 0.42, 0.34, 0.35, 0, 0, { b: 0.01 }); }
    K.pop(); K.weather(i0, 0.22, 0.3);
  }
  // scuffs on the floor and a draught of warm light
  const g = R.g; g.strokeStyle = 'rgba(230,210,180,.25)'; g.lineWidth = 0.06;
  for (let i = 0; i < 4; i++) { g.beginPath(); g.moveTo(x + 0.7 + i * 0.08, d.z - 2.6); g.lineTo(x + 0.7 + i * 0.08, d.z + 2.6); g.stroke(); }
  P.pages(R.K, x + 1.6, d.z + 0.4, 0.8, 5);
  R.motes.many(3, 6, [x + 0.8, 0.3, d.z], 0xffd890, 0.05, { a: 1.8, b: 0.6, k: 1.2 });
  R.motes.add(0, [x + 0.7, 0.2, d.z], 0xffc070, 1.2, { k: 0.25 });
}

// ---------------------------------------------------------------- parlor
function parlor(R, K) {
  R.rug('rugP', ART.emblemRug('#5a3a6a', '#c8a050', '#c88aa0'), -17.5, 16, 7, 7, 0.55, { round: true, px: 384 });
  R.put(-22.6, 12.6, 0.75, 2, 3.2, () => P.piano(R), { soot: 0.15 });
  R.against('w', 17.5, 3.2, 0.9, () => P.fireplace(R, { pic: ['ppic', PAINT.person(2, 0.4, 0)] }));
  R.put(-21.3, 16.2, -HP - 0.3, 1.3, 1.1, () => P.armchair(K, 0x8a4a6a));
  R.against('s', -15.5, 3, 1.1, () => P.sofa(K, 3, 0x6a4a7a), low);
  R.put(-15.5, 19.3, 0, 1.6, 0.9, () => { f.table(K, 1.6, 0.9, 0.55, C.wood); f.teapot(K, -0.3, 0.55, 0, 0xe8dce8, 1.4); f.mug(K, 0.2, 0.55, 0.15); f.mug(K, 0.45, 0.55, -0.15, 0xe8dce8); });
  win(R, 'n', -13.6, { drape: 0x7a4a7a, torn: true }); win(R, 'e', 11.9, { w: 1.3, drape: 0x7a4a7a, broken: true }); win(R, 's', -21, { w: 2, drape: 0x7a4a7a });
  R.against('e', 20.3, 2.2, 0.7, () => { P.cabinet(K, 2.2, 1, 0.7, C.wood); gramophone(K); }, low);
  R.against('n', -13.6, 2.2, 0.7, () => bench(K, 0x8a4a6a), low);
  R.round(-24, 21, 1, () => P.sheeted(K, 1.8, 1.3, 1.4));
  R.round(-12.2, 21.2, 0.5, () => P.pottedPalm(R, 1.4));
  R.round(-18.2, 21.2, 0.35, () => P.floorCandelabra(R));
  // harp
  R.round(-20.6, 11, 0.5, () => {
    K.s(C.gold, 'plain', F.metal); K.box(0, 0.1, 0, 0.5, 0.2, 0.5); K.rod([0.3, 0.1, 0], [0.3, 2.1, 0], 0.06, 0.05, 8);
    K.beam([-0.1, 0.2, 0], [-0.6, 1.5, 0], 0.16, 0.2); K.tube(curve([[0.3, 2.1, 0], [0, 2.0, 0], [-0.3, 1.6, 0], [-0.6, 1.55, 0]], 8), 0.06, 6);
    K.s(0xe8e0c8); for (let i = 1; i < 8; i++) { const t = i / 8, x = 0.3 - t * 0.85; K.rod([x, 0.2 + t * 1.3 - 0.2, 0], [x, 2.0 - Math.sin(t * 2.5) * 0.4, 0], 0.008, 0.008, 3); }
  }, { ry: 0.3 });
  P.pages(K, -21, 14.5, 1.5, 8);
  ivyW(R, 'w', 13, 2.5, 3); creepW(R, 's', -23.5); P.growth(R, -11.8, 10.8, 0.8, { flowers: [0xd8a0ff, 0xffffff] });
  R.shaft(-17, 15.5, 2.1);
}
function gramophone(K) {
  K.s(C.woodD, 'wood'); K.box(0, 1.15, 0, 0.6, 0.3, 0.6, { b: 0.03 }); K.s(0x1a1a20, 'plain', F.gloss); K.cyl(0, 1.3, 0, 0.25, 0.25, 0.02, 14);
  K.s(C.gold, 'plain', F.metal); K.tube(curve([[0.2, 1.3, -0.2], [0.25, 1.6, -0.25], [0.1, 1.75, -0.1]], 6), 0.04, 6);
  K.push(0.1, 1.72, -0.1, -0.5, 1.0); K.lathe(0, 0, 0, [[0.05, 0], [0.1, 0.25], [0.25, 0.45], [0.45, 0.55], [0.42, 0.55], [0.2, 0.42, 0.5], [0, 0.1, 0.3]], 12); K.pop();
}

// ---------------------------------------------------------------- vault
function vault(R, K) {
  R.rug('rugV', ART.emblemRug('#6a2a3a', '#e0b050', '#f0d890'), -35, 0, 6.5, 6.5, -0.5, { round: true, px: 384, k: 1 });
  pic(R, 'w', 0, 'vpic', PAINT.person(0, 0, 5), 2.5, 2.0, 2.5, { lamp: true, px: 320 });
  pic(R, 'n', -35, 'vj', PAINT.jungle(0), 2.7, 2.6, 1.8, { lamp: true, px: 320 });
  // keepsakes under glass and heaps of gold
  const gold = (x, z, r) => R.round(x, z, r * 0.8, () => {
    K.s(0xd8a040, 'plain', F.metal); K.ball(0, 0, 0, r, r * 0.5, r, 12, 6, { wob: 0.15 });
    for (let i = 0; i < cnt(18); i++) { const a = K.R() * 6, d = K.R() * r * 1.2; K.s(0xf0c050, 'plain', F.metal); K.cyl(Math.cos(a) * d, Math.max(0, (1 - d / r) * r * 0.45), Math.sin(a) * d, 0.08, 0.08, 0.03, 6, { b: 0 }); }
    for (let i = 0; i < 3; i++) { K.lit([0xff4060, 0x40c0ff, 0x60ff90][i], 0.7, F.soft); K.ball(Math.cos(i * 2) * r * 0.5, r * 0.4, Math.sin(i * 2) * r * 0.5, 0.09, 0.12, 0.09, 5, 3); }
  }, { age: 0 });
  gold(-39, -4, 1.1); gold(-32, -4.1, 0.8);
  R.against('n', -35, 2.6, 0.8, () => {
    P.cabinet(K, 2.6, 0.9, 0.8, C.woodD, { top: 0x6a2a3a, topTex: 'cloth' });
    sci.bellJar(R, 0, 0.9, 0, 0.35, 0.75, (x, y, z) => { K.lit(0xffa0d0, 1, F.soft); K.ball(x, y + 0.3, z, 0.14, 0.18, 0.14, 10, 8); R.glow(x, y + 0.3, z, 0xff90c8, 1.2, 0.5); });
    for (const s of [-1, 1]) { K.push(s * 0.9, 0.9, 0); P.urn(K, 0.5, 0xc8a050); K.pop(); }
  }, { tall: false, age: 0 });
  R.against('s', -34, 2.4, 0.9, () => { f.chest(K, 1.6, 1.0, 0.9, 0x6a3a2a); K.push(1.3, 0, 0, 0.3); f.chest(K, 0.8, 0.6, 0.6, 0x5a4a3a); K.pop(); }, { tall: false, age: 0 });
  R.against('w', 0.6, 1.6, 0.6, () => { P.cabinet(K, 1.6, 0.9, 0.6, C.woodD); for (let i = 0; i < 3; i++) f.pokeball(K, -0.5 + i * 0.5, 0.9, 0, 0.14, [0xc8a050, 0x8a5ac8, 0x3a8a6a][i]); }, { tall: false, age: 0 });
  for (const [x, z] of [[-31, -3.2], [-31, 3.6]]) R.round(x, z, 0.35, () => P.floorCandelabra(R, 1.4), { age: 0 });
  // cushion for the old guardian
  K.s(0x8a2a4a, 'cloth', F.velvet); K.lathe(MANOR.mon[0], 0, MANOR.mon[1], [[1.3, 0], [1.35, 0.06], [1.2, 0.1], [0, 0.1]], 20);
  K.s(C.gold, 'plain', F.metal); K.ring(MANOR.mon[0], 0.07, MANOR.mon[1], 1.33, 0.04, 24, 4);
  R.light(-35, 0, 0xffc880, 1.2, 9);
  R.fx(3, 24, -35, 0.3, 0, 0xffd890, 0.07, { a: 3, b: 4, k: 1.6 });
}

// ---------------------------------------------------------------- general wear
function scatter(R) {
  const K = R.K;
  for (const [id, r] of Object.entries(R.plan.rooms)) {
    if (id === 'vault') continue;
    const [x0, z0, x1, z1] = r;
    for (let i = 0; i < 4; i++) blot(R.g, R.rnd(x0 + 2, x1 - 2), R.rnd(z0 + 2, z1 - 2), R.rnd(1.5, 3.5), '25,15,12', R.rnd(0.2, 0.45), R);
    for (const side of ['n', 's', 'w', 'e']) {
      const { out, toW, f: fr } = runs(R, id, side);
      for (const [a, b] of out) for (let l = a + 0.8; l < b - 0.8; l += R.rnd(1.8, 3.4)) {
        const [x, z] = toW(l, 0.5);
        if (R.A.blocked(x, z, 0.5)) continue;
        const k = R.R();
        if (k < 0.3) P.debris(K, x, z, 0.8, 6);
        else if (k < 0.45) P.planks(K, x, z, 0.6, 3);
        else if (k < 0.7) { for (let i = 0; i < cnt(4); i++) R.flora.grass(x + R.rnd(-0.6, 0.6), 0, z + R.rnd(-0.6, 0.6), R.rnd(0.3, 0.6)); blot(R.g, x, z, 1.3, '60,90,30', 0.45); }
        else if (k < 0.8 && id !== 'library' && id !== 'kitchen' && id !== 'gallery' && l > a + 1.5 && l < b - 1.5 && !R.A.blocked(x, z, 1.6) && !R.used.some(([ux, uz]) => Math.hypot(ux - x, uz - z) < 3.4)) {
          const wx = x - fr.nx * 0.5, wz = z - fr.nz * 0.5, v = Math.floor(R.R() * 4);
          R.tag([wx, wz, fr.nx * 2, fr.nz * 2]);
          R.at(wx, 0, wz, fr.ry, () => P.portrait(R, 'gen' + v, [PAINT.old(ART.meadow, 0.7), PAINT.beast(4, 0.8), PAINT.old(ART.sunset, 0.7), PAINT.person(5, 0.8)][v], 2.5, 1.1, 1.3, { tilt: R.rnd(-0.15, 0.15), px: 192 }));
          R.tag(); l += 2;
        }
        else if (k < 0.92) { R.tag([x - fr.nx * 0.5, z - fr.nz * 0.5, fr.nx * 2, fr.nz * 2]); R.at(x - fr.nx * 0.5, 0, z - fr.nz * 0.5, fr.ry, () => P.ivy(R, 0, R.H - 0.1, 1.6, R.rnd(1.5, 3))); R.tag(); }
      }
    }
    for (let i = 0; i < 3; i++) P.debris(K, R.rnd(x0 + 3, x1 - 3), R.rnd(z0 + 3, z1 - 3), 2, 5);
    R.fx(2, 7, (x0 + x1) / 2, 0.2, (z0 + z1) / 2, 0xff9040, 0.04, { a: 5, b: 1, k: 2.5, spread: [(x1 - x0) / 2 - 1, 0, (z1 - z0) / 2 - 1] });
  }
}

/** Overgrown grounds falling away into the dusk around the house. */
function grounds(R) {
  const O = R.O, n = Q < 0.6 ? 50 : 80, S = 70;
  O.s(0xffffff, 'soil'); O.us = 0.15;
  const dist = (x, z) => Math.max(0, R.edge(x, z));
  O.grid(n, n, (u, v) => { const x = -6 + (u - 0.5) * 2 * S, z = (v - 0.5) * 2 * S; return [x, -0.6 + smooth(3, 20, dist(x, z)) * (fbm(x * 0.05, z * 0.05, 2) - 0.3) * 3, z]; }, {
    flip: true, su: S * 2, sv: S * 2,
    col: (u, v) => { const x = -6 + (u - 0.5) * 2 * S, z = (v - 0.5) * 2 * S, d = dist(x, z), q = fbm(x * 0.08 + 5, z * 0.08, 2); return mul(mix(mix(0x4a4038, 0x34482e, smooth(1, 5, d + q * 3)), 0x4a5030, q * 0.6), 0.32 * (1 - smooth(2, 18, d)) + 0.02); },
  });
  // path from the front door
  O.s(0x6a6058, 'stone'); O.box(0, -0.62, 40, 4, 0.1, 22, { b: 0 });
  for (let i = 0, m = cnt(150); i < m; i++) {
    const x = R.rnd(-50, 38), z = R.rnd(-36, 36), d = R.edge(x, z);
    if (d < 2.5 || d > 12 || (Math.abs(x) < 4 && z > 24) || (Math.abs(x + 20) < 4 && z < -24)) continue;
    if (R.R() < 0.6) R.flora.clump(x, -0.2, z, R.rnd(0.8, 1.6), R.rnd(0.6, 1.1), R.rnd(0.8, 1.6), { pal: R.pick([0x2e4a30, 0x3a5230, 0x28403a]), size: 0.7, dens: 0.5, bias: -0.3 });
    else { O.s(0x5a5450, 'stone'); O.chunky(x, -0.5, z, R.rnd(0.4, 1), 0.4, R.rnd(0.4, 0.9)); }
  }
}
