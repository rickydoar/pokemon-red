import { UPPER_AT } from '../layout.js';
import { F, PI, HP, TAU, ART } from '../../../scene/manor-kit.js';
import { buildShell } from '../../../scene/manor-shell.js';
import { PAINT } from '../../../scene/manor-art.js';
import { HOUSE } from '../../../scene/manor-house.js';
import * as P from '../../../scene/manor-props.js';
import { C, f, curve } from '../../../scene/manor-props.js';
import { SHELL, low, rug, border, win, pic, lampW, ivyW, creepW, heap, col, candles, palm, sheet, trunk, floorSign, floorMark, stairsUp, stairsDown, noteDesk, bed, wardrobe, nightstand, bench, sideboard, scatter, below } from './kit.js';

// 2F: the guest wing. Bedrooms, a nursery, a music room and a long-dry bathroom.

const AT = UPPER_AT.f2;

const STYLES = {
  landing: { floor: 0x8a6a54, pat: 1, wall: 0x9a5a50, wallFx: F.damask, burn: 0.4, paint: border('rgba(90,40,30,.45)') },
  hall: { floor: 0x8a7c70, pat: 2, wall: 0xa88a68, wallFx: F.damask, burn: 0.45 },
  suite: { floor: 0x8a5a3c, pat: 0, wall: 0x3e6a68, wallFx: F.damask, burn: 0.35 },
  stairs: { floor: 0x7e6450, pat: 8, wall: 0x8a7a70, wallFx: F.scorch, burn: 0.6 },
  bath: { floor: 0x8a9a98, pat: 4, wall: 0xa8b4a8, wallFx: F.bead, burn: 0.3, dado: 0x4a7a80, dadoH: 1.2, wear: 0.3 },
  nursery: { floor: 0xa07a58, pat: 0, wall: 0xb08a90, wallFx: F.stripe, burn: 0.3, dado: 0x8a7a80 },
  music: { floor: 0x94684a, pat: 1, wall: 0x5a4a80, wallFx: F.damask, burn: 0.35 },
};

export const GUEST = { ...HOUSE, seed: 37, gaps: [['landing', 's', AT.back[0], 2.2], ['stairs', 'n', AT.next[0], 2.2]] };

export function buildGuest(R) {
  buildShell(R, STYLES, SHELL);
  const rooms = { landing, hall, suite, stairs, bath, nursery, music };
  for (const [id, fn] of Object.entries(rooms)) { R.room = id; fn(R, R.K); }
  R.room = null;
  scatter(R, { skip: ['bath'] });
  below(R, 4, [[-3, 15, 3, 27], [13, -31, 19, -19]]);
}

function landing(R, K) {
  stairsDown(R, 0, 16, 1);
  R.rug('run1', PAINT.runner('#7a2a30', '#c8a050', '#3a2030'), 0, 10.2, 3, 7.6, 0.55);
  floorMark(R, 0, 9.6, '2F');
  floorSign(R, 'n', 4.2, '2F', 'GUEST WING');
  sideboard(R, 'n', 4.2, 2.2);
  pic(R, 'n', -4.2, 'l1', PAINT.person(2, 0.4), 2.7, 1.4, 1.7);
  lampW(R, 'n', -2.8);
  win(R, 'e', 11, { w: 2, drape: C.red, torn: true });
  R.against('e', 11, 2.2, 0.7, () => bench(K), low);
  R.against('e', 14.3, 1.0, 0.7, () => P.grandfather(R));
  palm(R, -5.2, 15.2); palm(R, -5.2, 7);
  trunk(R, 3.6, 15.3, 0.1);
  R.shaft(2.5, 12, 1.8);
}

function hall(R, K) {
  R.rug('mosaic', PAINT.mosaic, 0, -2, 8, 8, 0.4, { round: true, px: 512, k: 0.65 });
  // a dry basin where the chandelier chain once hung
  R.round(0, -2, 1.3, () => {
    K.s(C.stoneD, 'stone'); K.lathe(0, 0, 0, [[1.4, 0], [1.4, 0.5], [1.2, 0.6], [1.1, 0.3], [0, 0.3]], 20);
    K.s(C.stone, 'plain', F.marble); K.lathe(0, 0.3, 0, [[0.35, 0], [0.18, 0.3], [0.16, 0.9], [0.7, 1.15], [0.75, 1.25], [0, 1.15]], 16);
    K.s(C.iron, 'plain', F.metal); for (let i = 0; i < 10; i++) { K.push(Math.sin(i) * 0.5, 1.5 - i * 0.12, 0.3 + i * 0.1, i, i % 2 ? HP : 0); K.torus(0, 0, 0, 0.1, 0.03, 8, 4); K.pop(); }
  }, { age: 0.1 });
  P.growth(R, 0.9, -1.2, 0.6, { flowers: [0xff8aa0, 0xfff0c0] });
  for (const s of [-1, 1]) { col(R, s * 3, 3.3, 4.2); lampW(R, 'n', s * 2.9); }
  pic(R, 'n', 4.8, 'h1', PAINT.jungle(0.4), 2.7, 2.2, 1.6, { lamp: true });
  sideboard(R, 'n', 4.8, 2.6);
  R.put(4.6, 2.6, PI - 0.4, 1.3, 1.1, () => P.armchair(K, 0x7a3a2a));
  R.put(-4.8, 2.8, PI, 2.6, 1.1, () => P.sofa(K, 2.6, 0x6a4a3a));
  R.round(6.2, 1.6, 0.45, () => { P.sideTable(K, 0.45, 0.75); P.candle(R, 0, 0.75, 0, 0.25, 1.1); });
  ivyW(R, 'w', -6.5, 2, 3); ivyW(R, 'e', -6.5, 2, 2.6);
  P.leaves(K, 2, 0, 3, 20);
  R.shaft(0.5, -1.5, 2.4);
}

function suite(R, K) {
  R.rug('rugS', rug('#2e5a5a', '#c8a050', '#e0d0b0', '#6a2a30'), 15, -1.5, 7, 6, 0.5);
  R.against('e', -1.2, 2.4, 3.0, () => bed(R, 2.3, 2.9, 0x2e6a6a));
  R.against('e', 1.0, 0.7, 0.6, () => nightstand(R), low);
  R.against('e', -3.4, 0.7, 0.6, () => nightstand(R, false), low);
  noteDesk(R, AT.note2, 0, 0x2e6a50);
  R.against('n', 11.2, 2.2, 0.85, () => wardrobe(K, 2.2));
  R.against('s', 15, 3.2, 0.9, () => P.fireplace(R, { pic: ['s1', PAINT.beast(2, 0.4)] }));
  win(R, 'n', 18.6, { w: 1.4, drape: 0x2e6a6a, torn: true });
  win(R, 'w', -6, { w: 1.2, drape: 0x2e6a6a });
  R.put(18.6, 2.6, PI + 0.5, 1.3, 1.1, () => P.armchair(K, 0x8a6a3a));
  trunk(R, 17.2, -1.2, HP, 0x5a3a2a);
  P.pages(K, 17.5, -4.5, 1.2, 6);
  R.shaft(14, -2, 2);
}

function stairs(R, K) {
  const [x] = AT.next;
  stairsUp(R, x, -20);
  for (const s of [-1, 1]) candles(R, x + s * 3, -19.3);
  R.rug('runT', PAINT.runner('#6a2a34', '#b89050', '#2a2030'), x, -14.5, 2.6, 6.5, 0.6);
  R.against('w', -16.5, 1, 0.8, () => P.armor(K));
  pic(R, 'n', 11.2, 't1', PAINT.person(1, 0.8), 2.6, 1.4, 1.7, { tilt: 0.12 });
  win(R, 'e', -15, { w: 1.8, broken: true, v: 1 });
  sheet(R, 19.8, -12, 1.4, 1.3, 1.8);
  heap(R, 20, -18.6, 0.9);
  P.embers(R, 10.3, -18.8, 0.8);
  creepW(R, 'e', -12.5); P.growth(R, 20.3, -10.8, 0.8);
  R.shaft(15, -14, 2);
}

function bath(R, K) {
  const [x, z] = AT.tub;
  R.put(x, z, 0, 3.4, 2.2, () => {
    K.push(0, 0, 0, 0, 0, 0, [1.5, 1, 1]);
    K.s(0x8a847c, 'stone'); K.lathe(0, 0, 0, [[1.3, 0], [1.3, 0.15], [1.15, 0.2]], 28);
    K.s(0xb8b0a0, 'plain', F.marble); K.lathe(0, 0, 0, [[1.1, 0.15, 0.8], [1.15, 0.6], [1.2, 0.68], [1.15, 0.78], [1.0, 0.78], [0.92, 0.3, 0.6], [0, 0.28, 0.5]], 28);
    K.s(C.brass, 'plain', F.metal); K.lathe(0, 0.4, 0, [[1.14, 0], [1.15, 0.07]], 28);
    K.s(0x5a5048, 'soil'); K.cyl(0, 0.3, 0, 0.9, 0.9, 0.02, 24, { b: 0 });
    K.pop();
    K.s(C.brass, 'plain', F.metal); K.tube(curve([[-1.62, 0.7, 0], [-1.62, 1.3, 0], [-1.1, 1.35, 0], [-1.0, 1.15, 0]], 8), 0.06, 6);
    K.push(0, 0.33, 0); P.leaves(K, 0, 0, 0.7, 14); K.pop();
    P.candle(R, 1.6, 0.78, -0.2, 0.2, 1.0);
  }, { solid: false, age: 0.3, soot: 0.35 });
  R.light(x, z + 1.5, 0xffd0a0, 0.8, 7);
  R.rug('rugB', rug('#3a6a78', '#e0d0b0', '#f0e8d8', '#c88a60'), x, z + 2.6, 3.4, 1.6, 0.3);
  // washstands, towels and a mirror
  R.against('n', -11.5, 2.4, 0.7, () => {
    P.cabinet(K, 2.4, 0.95, 0.7, 0x5a7a78, { top: 0xc8c0b0, topTex: 'plain', topFx: F.marble });
    K.s(0xe8e4dc, 'plain', F.gloss); for (const s of [-0.6, 0.6]) K.lathe(s, 0.95, 0, [[0.15, 0], [0.3, 0.15], [0.27, 0.16], [0, 0.05]], 12);
  }, low);
  R.wall('n', -11.5, () => { K.s(C.gold, 'plain', F.metal); K.box(0, 2.4, 0.05, 2.2, 1.5, 0.1, { b: 0.03 }); K.s(0x9ab8c8, 'plain', F.gloss); K.box(0, 2.4, 0.11, 1.9, 1.2, 0.02, { b: 0 }); });
  win(R, 'n', -15.5, { w: 2, h: 2.2, y: 1.5, stained: true, frame: C.stoneD });
  R.against('w', 0.5, 2.2, 0.7, () => f.bookshelf(K, 2.2, 2.2, 0.7, C.woodL, { rows: 3, fill: (k, x0, x1, y) => { for (let q = x0 + 0.35; q < x1 - 0.3; q += 0.7) { k.s(k.pick([0xe8e0d0, 0x80b0b8, 0xd8a0a0]), 'cloth', F.cloth); k.puff(q, y + 0.12, 0.05, 0.55, 0.22, 0.45, 0.4, 10); k.puff(q, y + 0.32, 0.05, 0.5, 0.18, 0.42, 0.4, 10); } return true; } }));
  R.against('s', -15.5, 2.2, 0.7, () => bench(K, 0x4a7a80), low);
  R.round(-18.2, -7.2, 0.5, () => P.pottedPalm(R, 1.4));
  R.round(-18.3, -2.2, 0.4, () => { f.wicker(K, 0, 0, 0, 0.4, 0.5); K.s(0xe8e0d0, 'cloth'); K.ball(0, 0.55, 0, 0.32, 0.15, 0.32); });
  // the lost hiker's pack
  R.round(-13, 2.3, 0.4, () => { K.s(0x8a6a40, 'cloth', F.velvet); K.puff(0, 0.4, 0, 0.6, 0.8, 0.45, 0.5); K.s(0x6a8a50, 'cloth'); K.rod([-0.35, 0.9, 0], [0.35, 0.9, 0], 0.14, 0.14, 8, { bottom: true }); }, { age: 0 });
  lampW(R, 'e', -6.2); lampW(R, 's', -12);
}

function nursery(R, K) {
  R.rug('rugN', ART.roundRug(['#c88aa0', '#e8d8c0', '#8aa8c8', '#e8d8c0']), -13, 11.8, 5.5, 5.5, 0.4, { round: true });
  noteDesk(R, AT.note, 0, 0xa85a78);
  // crib
  R.against('w', 10, 1.8, 1.1, () => {
    K.s(0xd8c8b0, 'wood'); K.box(0, 0.5, 0, 1.8, 0.1, 1.0);
    for (const a of [-1, 1]) for (const b of [-1, 1]) K.box(a * 0.9, 0.65, b * 0.5, 0.1, 1.3, 0.1);
    for (const b of [-1, 1]) { K.box(0, 1.2, b * 0.5, 1.8, 0.07, 0.07); for (let i = 1; i < 9; i++) K.box(-0.9 + i * 0.2, 0.85, b * 0.5, 0.04, 0.7, 0.04, { b: 0 }); }
    for (const a of [-1, 1]) K.box(a * 0.9, 0.9, 0, 0.06, 0.8, 1.0);
    K.s(0xe8b0c0, 'cloth', F.velvet); K.puff(0, 0.62, 0, 1.6, 0.16, 0.85, 0.4, 10);
    // mobile
    K.s(C.brass, 'plain', F.metal); K.rod([0.9, 1.3, 0], [0.9, 2.3, 0], 0.025); K.rod([0.9, 2.3, 0], [0, 2.3, 0], 0.025); K.ring(0, 2.1, 0, 0.4, 0.015, 16, 4);
    for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU; K.lit([0xffd070, 0xff90c0, 0x90c8ff][i % 3], 0.6, F.soft); K.ball(Math.cos(a) * 0.4, 1.85 - (i % 2) * 0.12, Math.sin(a) * 0.4, 0.08); }
    R.glow(0, 1.9, 0, 0xffc0d0, 1.2, 0.3); R.light(0, 1, 0xffc0b0, 1.0, 5);
  }, low);
  // cushion for the sleeper
  K.s(0x8a5a8a, 'cloth', F.velvet); K.lathe(AT.mon[0], 0, AT.mon[1], [[1.1, 0], [1.15, 0.08], [1.0, 0.12], [0, 0.1]], 20);
  // toy shelf and blocks
  R.against('n', -10.6, 2.4, 0.7, () => f.bookshelf(K, 2.4, 1.8, 0.7, 0xb89878, { rows: 3, fill: (k, x0, x1, y) => { for (let q = x0 + 0.25; q < x1 - 0.2; q += 0.45) { if (k.R() < 0.5) f.pokeball(k, q, y, 0.05, 0.13, k.pick([0xe2453a, 0x3a8ac8, 0xe8a83a])); else { k.s(k.pick([0xd86a6a, 0x6a9ad8, 0x7ab86a, 0xe8c060])); k.rbox(q, y + 0.12, 0.05, 0.24, 0.24, 0.24, 0, k.R(), 0, { b: 0.03 }); } } return true; } }), low);
  for (let i = 0; i < 7; i++) { K.s(K.pick([0xd86a6a, 0x6a9ad8, 0x7ab86a, 0xe8c060])); K.rbox(-12 + K.rnd(-1.5, 1.5), 0.1, 12.5 + K.rnd(-1, 1), 0.2, 0.2, 0.2, 0, K.R() * 3, 0, { b: 0.03 }); }
  // rocking horse
  R.put(-13.2, 15.2, 0.3, 1.3, 0.5, () => {
    K.s(C.woodL, 'wood'); for (const s of [-0.2, 0.2]) K.tube(curve([[-0.7, 0.2, s], [0, 0.05, s], [0.7, 0.2, s]], 8), 0.04, 5);
    for (const a of [-0.35, 0.35]) for (const s of [-0.2, 0.2]) K.rod([a, 0.1, s], [a * 0.8, 0.65, s * 0.5], 0.04);
    K.s(0xe0d4c0); K.ball(0, 0.75, 0, 0.5, 0.2, 0.18); K.rod([0.35, 0.8, 0], [0.5, 1.15, 0], 0.12, 0.1); K.ball(0.62, 1.18, 0, 0.2, 0.12, 0.11);
    K.s(C.red, 'cloth'); K.box(-0.05, 0.94, 0, 0.35, 0.06, 0.36); K.s(0xe89040); K.box(0.36, 1.05, 0, 0.1, 0.4, 0.08);
  });
  pic(R, 'n', -14.5, 'n1', PAINT.old(ART.drawing, 0.3), 2.7, 1.6, 1.2, { col: C.woodL, fx: 0, crest: false });
  win(R, 's', -16, { w: 1.8, drape: 0xc88aa0 }); win(R, 'w', 13.5, { w: 1.4, drape: 0xc88aa0, torn: true });
  R.shaft(-12.5, 11.5, 1.8);
}

function music(R, K) {
  R.rug('rugM', ART.emblemRug('#4a3a6a', '#c8a050', '#c88aa0'), 0, -15, 7, 7, 0.5, { round: true, px: 384 });
  R.put(0.8, -17.6, 0.5, 2, 3.2, () => P.piano(R), { soot: 0.15 });
  win(R, 'n', -3, { w: 2, h: 2.4, stained: true }); win(R, 'n', 2.5, { w: 1.6, drape: 0x5a4a80, torn: true });
  // harp
  R.round(-6, -15.5, 0.5, () => {
    K.s(C.gold, 'plain', F.metal); K.box(0, 0.1, 0, 0.5, 0.2, 0.5); K.rod([0.3, 0.1, 0], [0.3, 2.1, 0], 0.06, 0.05, 8);
    K.beam([-0.1, 0.2, 0], [-0.6, 1.5, 0], 0.16, 0.2); K.tube(curve([[0.3, 2.1, 0], [0, 2.0, 0], [-0.3, 1.6, 0], [-0.6, 1.55, 0]], 8), 0.06, 6);
    K.s(0xe8e0c8); for (let i = 1; i < 8; i++) { const t = i / 8, x = 0.3 - t * 0.85; K.rod([x, 0.2 + t * 1.3 - 0.2, 0], [x, 2.0 - Math.sin(t * 2.5) * 0.4, 0], 0.008, 0.008, 3); }
  }, { ry: 0.6, s: 1.2 });
  // cello and music stands
  R.round(6.1, -14.5, 0.45, () => {
    K.push(0, 0.1, 0, 0, -0.2);
    K.s(0x9a4a24, 'wood', F.gloss); K.ball(0, 0.55, 0, 0.38, 0.4, 0.16); K.ball(0, 1.05, 0, 0.3, 0.3, 0.15);
    K.s(0x2a2024); K.box(0, 1.4, 0.14, 0.1, 1.2, 0.05); K.ball(0, 2.05, 0.1, 0.08);
    K.s(C.iron, 'plain', F.metal); K.rod([0, -0.1, 0], [0, 0.2, 0], 0.02); K.pop();
  }, { ry: -1.2 });
  for (const [x, z, ry] of [[4.2, -13.5, 2.6], [-4.5, -12.2, -2.4]]) R.round(x, z, 0.3, () => {
    K.s(C.iron, 'plain', F.metal); K.cyl(0, 0, 0, 0.25, 0.2, 0.05, 8); K.cyl(0, 0, 0, 0.025, 0.025, 1.3, 6);
    R.at(0, 1.4, 0, 0, () => { K.s(C.iron, 'plain', F.metal); K.box(0, 0, 0, 0.7, 0.5, 0.03, { b: 0 }); R.art('note', ART.notes, 0, 0, 0.02, 0.6, 0.42, { px: 128 }); }, -0.4);
  }, { ry });
  R.against('s', -4.5, 2.8, 1.1, () => P.sofa(K, 2.8, 0x5a4a7a), low);
  R.against('s', 4.5, 2.2, 0.7, () => bench(K, 0x6a4a8a), low);
  R.round(5.8, -11.2, 0.6, () => { for (const [x, z, s] of [[0, 0, 1], [0.5, 0.3, 0.8]]) { K.s(0x8a7a5a, 'cloth', F.cloth); K.ball(x, 0.4 * s, z, 0.4 * s, 0.45 * s, 0.38 * s, 10, 7, { wob: 0.1 }); K.lathe(x, 0.75 * s, z, [[0.12 * s, 0], [0.2 * s, 0.2 * s], [0, 0.15]], 8); } });
  pic(R, 'w', -13, 'm1', PAINT.person(4, 0.4), 2.6, 1.4, 1.7, { lamp: true }); pic(R, 'e', -12.5, 'm2', PAINT.old(ART.flowers, 0.5), 2.6, 1.2, 1.5);
  candles(R, -1.6, -19.3); candles(R, 6.3, -19.3);
  P.pages(K, 1, -14, 2.5, 12);
  R.shaft(-1, -14.5, 2);
}
