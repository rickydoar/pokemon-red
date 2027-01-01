import { UPPER_AT } from '../layout.js';
import { F, PI, HP, TAU, ART } from '../../../scene/manor-kit.js';
import { buildShell } from '../../../scene/manor-shell.js';
import { PAINT } from '../../../scene/manor-art.js';
import { HOUSE } from '../../../scene/manor-house.js';
import * as P from '../../../scene/manor-props.js';
import { C, f, sci } from '../../../scene/manor-props.js';
import * as E from '../../../scene/manor-lab.js';
import { L } from '../../../scene/manor-lab.js';
import { SHELL, low, rug, pic, lampW, heap, candles, sheet, trunk, crates, floorSign, floorMark, stairsDown, noteDesk, bench, oculus, rafters, scatter, below } from './kit.js';

// 3F: the attic study, where the house gives way to the machinery of the laboratory below.

const AT = UPPER_AT.f3;
const timbered = { wallTex: 'planks', wallFx: F.scorch, dado: 0x4a3228, trim: 0x34241e };

const STYLES = {
  landing: { ...timbered, floor: 0x7a5a44, pat: 0, wall: 0x8a6a54, burn: 0.5 },
  loft: { ...timbered, floor: 0x84644a, pat: 0, wall: 0x7e6450, burn: 0.55, wear: 0.7 },
  study: { floor: 0x6e4630, pat: 8, wall: 0x4a5a78, wallFx: F.stripe, burn: 0.4 },
  lookout: { ...timbered, floor: 0x6a5a5a, pat: 8, wall: 0x4e5470, burn: 0.4 },
  store: { floor: 0x6a6664, pat: 3, wall: 0x7a7470, wallFx: F.brick, burn: 0.5, dado: 0x5a4a48, dadoTex: 'stone' },
  shaft: { floor: 0x66687a, pat: 6, wall: 0x7a7884, wallFx: F.scorch, burn: 0.6, dado: 0x3a4052, dadoTex: 'plain', dadoFx: F.metal, trim: 0x2a2e3c, trimTex: 'plain', trimFx: F.metal, band: L.violet },
};

export const ATTIC = {
  ...HOUSE, seed: 53, H: 3.9, shaftCol: 0xffb888,
  gaps: [['landing', 's', AT.back[0], 2.2], ['shaft', 'n', AT.next[0], 2.2]],
  light: { ...HOUSE.light, sky: [0.46, 0.42, 0.6], fill: [0.21, 0.18, 0.18], fog: 0x120f12 },
};

const eye = (R, side, w, v = 0, r = 0.85) => R.wall(side, w, () => oculus(R, 2.4, r, v));
const tankAt = (R, x, z, c, st, ins, r = 0.65, h = 1.9) => R.tall(x, z, () => R.round(x, z, r * 1.25, () => E.tank(R, r, h, c, st, ins), { age: 0.05 }));

export function buildAttic(R) {
  buildShell(R, STYLES, SHELL);
  const rooms = { landing, loft, study, lookout, store, shaft };
  for (const [id, fn] of Object.entries(rooms)) { R.room = id; fn(R, R.K); }
  R.room = null;
  scatter(R, { green: false, skip: ['shaft', 'store'] });
  below(R, 7, [[10, 13, 16, 25], [-20, -27, -14, -9]]);
}

function landing(R, K) {
  stairsDown(R, 13, 14, 1);
  floorMark(R, 13, 8.6, '3F');
  floorSign(R, 'n', 13, '3F', 'ATTIC');
  R.against('n', 13, 2.2, 0.7, () => bench(K, 0x6a3a3a), low);
  rafters(R, 'n', 10.5, 15.5, 5); rafters(R, 'e', 6, 12, 3);
  eye(R, 'e', 7.5, 1, 0.7); eye(R, 'e', 10.5, 0, 0.7);
  sheet(R, 16.8, 5.3, 1.6, 1.5, 1.3, 0.2);
  crates(R, 9.2, 5.2);
  candles(R, 16.9, 12.8);
  trunk(R, 9.3, 13.2, 0.1);
  R.shaft(14, 9.5, 1.8);
}

function loft(R, K) {
  R.rug('runL', PAINT.runner('#5a3a2a', '#b89050', '#2a2030'), -1, 9, 2.8, 13, 0.65, { ry: HP, px: 512 });
  noteDesk(R, AT.note2, PI, 0x7a5a2a);
  rafters(R, 'n', 1.6, 1.6); rafters(R, 's', -6, 0, 3);
  eye(R, 'n', 3.5, 0); eye(R, 's', -4.5, 1); eye(R, 's', -1.5, 0);
  // forgotten furniture under dust sheets
  sheet(R, 4.6, 5.2, 1.8, 1.4, 1.4, -0.2); sheet(R, 2.6, 5, 1.1, 1.9, 1.0);
  sheet(R, -5.8, 12.8, 2.2, 1.1, 1.2, 0.1);
  trunk(R, -3.6, 13.3, -0.1, 0x5a3a2a); trunk(R, -1.2, 13.3, 0.15);
  R.round(0.6, 13.2, 0.45, () => { P.plinth(K, 1.0); P.bust(K, 1.0, 0xc8b8a0); }, { ry: PI });
  R.at(-7.4, 0.8, 11.9, HP, () => P.portrait(R, 'lf1', PAINT.beast(1, 0.8), 0, 1.3, 1.1), -0.3);
  R.A.rect(-7.5, 11.9, 0.4, 0.8);
  candles(R, 1.9, 4.7, 1.2);
  // cables creeping in from the study
  E.cable(K, [[-2.6, 3.5], [-2.8, 5.5], [-4, 7], [-7.8, 7.6]], undefined, 0.05, L.violet);
  E.cable(K, [[0.6, 3.5], [0.9, 5.8], [3, 6.6], [5.8, 6.6]]);
  P.books(K, 1.5, 11.5, 1.2, 6); P.pages(K, -2, 10, 2.5, 10);
  R.shaft(-1.5, 9, 2.2);
}

function study(R, K) {
  R.rug('rugSt', rug('#2e4a6a', '#c8a050', '#d8c8a8', '#6a2a30'), -1, -3.5, 7, 6, 0.5);
  noteDesk(R, AT.note, 0, 0x6a2a4a);
  pic(R, 'n', -3, 'chalk', PAINT.chalk, 2.6, 3.4, 1.7, { col: C.woodD, fx: 0, crest: false, px: 384 });
  R.against('n', 0.8, 2.4, 0.7, () => P.shelf(K, 2.4, 3.2, { d: 0.7 }));
  R.against('n', -6.4, 2.4, 0.7, () => P.shelf(K, 2.4, 3.0, { d: 0.7, gap: 0.5 }));
  pic(R, 'w', -8, 'anat', PAINT.anatomy, 2.5, 1.4, 1.7, { col: C.woodD, fx: 0, crest: false });
  pic(R, 'e', 0, 'brd', PAINT.board, 2.5, 2.4, 1.5, { col: C.woodD, fx: 0, crest: false, px: 320 });
  // model of the estate and the shaft beneath it
  R.round(-1, -3.8, 1.2, () => {
    P.sideTable(K, 1.2, 0.85);
    K.s(0x5a6a48); K.cyl(0, 0.85, 0, 1.0, 1.0, 0.06, 20);
    K.s(0xc8b8a0, 'plaster'); K.box(0, 1.15, 0, 1.0, 0.5, 0.6, { b: 0.02 });
    K.s(0x6a3a34); K.push(0, 1.4, 0, 0, 0, 0, [1.3, 1, 0.8]); K.lathe(0, 0, 0, [[0.6, 0], [0, 0.4]], 4, { a0: PI / 4, crease: 2 }); K.pop();
    K.lit(L.violet, 0.9, F.pulse); K.cyl(-0.3, 1.4, 0, 0.05, 0.05, 0.5, 6); K.ball(-0.3, 1.95, 0, 0.09);
    K.lit(L.violet, 0.6, F.soft); K.ring(0, 0.92, 0, 0.95, 0.025, 24, 4);
    R.glow(0, 1.6, 0, L.violet, 1.4, 0.3); R.light(0, 0, 0xa080ff, 0.9, 5);
  });
  R.against('s', -5.5, 2.6, 0.8, () => sci.terrarium(R, 2.6, 0.8, 1.0, C.woodD), low);
  R.against('s', 3.5, 2.4, 0.7, () => { P.cabinet(K, 2.4, 1, 0.7, C.woodD, { rows: 3 }); sci.bellJar(R, -0.5, 1, 0, 0.28, 0.6, (x, y, z) => sci.egg(K, x, y, z, 1.2, 0xf8d8e4, 0xe88ab0)); sci.microscope(K, 0.6, 1, 0, 0.4); }, low);
  R.round(-6.8, 0.6, 0.6, () => P.globeStand(R));
  R.put(4.3, -0.6, -2.3, 1.3, 1.1, () => P.armchair(K, 0x6a2a3a));
  lampW(R, 'w', -0.8); lampW(R, 'e', -7.5);
  E.cable(K, [[-8.5, -5.6], [-6, -6], [-3.5, -5], [-2, -4]], undefined, 0.05, L.violet);
  P.pages(K, -3, -6.8, 2, 12); P.books(K, 1.5, -7.5, 1.2, 7);
  R.shaft(1.5, -2.5, 2);
}

function lookout(R, K) {
  const [x, z] = AT.scope;
  R.rug('stars', PAINT.old(ART.stars, 0.2), -15, 9.5, 6, 6, 0.3, { round: true, px: 384 });
  R.round(x, z, 0.8, () => {
    K.s(C.woodD, 'wood'); K.cyl(0, 0, 0, 0.9, 0.85, 0.15, 16);
    K.s(C.wood, 'wood'); for (let i = 0; i < 3; i++) { const a = i * 2.094; K.rod([Math.cos(a) * 0.7, 0.1, Math.sin(a) * 0.7], [0, 1.6, 0], 0.07, 0.06, 6); }
    K.s(C.brass, 'plain', F.metal); K.ball(0, 1.65, 0, 0.2);
    K.push(0, 1.9, 0, 0, 0.95);
    K.lathe(0, -1.0, 0, [[0.07, -0.2], [0.07, 0], [0.16, 0.05], [0.18, 0.9], [0.24, 0.95], [0.28, 2.3], [0.33, 2.35], [0.33, 2.5], [0.26, 2.5], [0, 2.4, 0.3]], 16);
    K.s(0x3a4a8a, 'plain', F.gloss); K.lathe(0, -1.0, 0, [[0.25, 1.1], [0.28, 2.1]], 16);
    K.lit(0x90b8ff, 0.8, F.soft); K.cyl(0, 1.42, 0, 0.25, 0.25, 0.03, 16);
    K.pop();
  }, { ry: PI + 0.9, solid: false, age: 0.05 });
  R.fx(3, 6, x, 1.5, z, 0xd0e4ff, 0.07, { a: 1.5, b: 0.8, k: 1.6 });
  eye(R, 'n', -18, 1, 1.0); eye(R, 'w', 9.5, 0, 1.0);
  pic(R, 'n', -13.5, 'chart', PAINT.old(ART.stars, 0.3), 2.5, 2.4, 1.7, { col: C.woodD, fx: 0, crest: false, lamp: true });
  R.against('n', -13.5, 2.4, 0.7, () => { P.cabinet(K, 2.4, 1, 0.7, C.woodD, { rows: 2 }); f.scroll(K, -0.6, 1, 0, 0.7, 0.3); f.scroll(K, -0.4, 1, 0.15, 0.6, -0.2); f.bookStack(K, 0.6, 1, 0, 3, P.BOOKS); }, low);
  R.round(-13, 12.4, 0.8, () => { P.sideTable(K, 0.8, 0.85); sci.orrery(R, 0, 0.85, 0, 0.6); });
  R.light(-13, 12.4, 0xffb060, 1.0, 5);
  R.round(-19.3, 11, 0.45, () => P.barrel(K, 1.1, 0x8a5a3a));
  rafters(R, 's', -17, -11, 3);
  R.shaft(-15.5, 9.5, 2.2, 1, 0xc8c8ff);
}

function store(R, K) {
  R.against('n', 12.8, 3.4, 0.8, () => E.rack(R, 3.4, 2.8, 1));
  R.against('s', 13, 4, 0.8, () => E.rack(R, 4, 2.6, 2));
  tankAt(R, 9.4, -8.7, L.teal, 'half', 0); tankAt(R, 16.9, -1.5, L.violet, 'full', 1);
  R.put(12, -1.2, 0.2, 2.6, 1.3, () => { K.push(-0.65, 0, 0); E.crate(K, 1.2); K.pop(); K.push(0.7, 0, 0.05, 0.1); E.crate(K, 1.1, 1.2, 0x5a5070); K.pop(); K.push(-0.4, 1.2, 0, -0.2); E.crate(K, 0.9); K.pop(); });
  for (const [x, z, c] of [[17.4, -5.5, 0x5a4a8a], [17.3, -4.5, 0x3a6a68], [16.5, -5, 0x5a4a8a]]) R.round(x, z, 0.45, () => E.drum(R, c));
  R.round(9, 1, 0.4, () => E.canister(R, L.teal));
  E.puddle(R, 11, -6.5, 1.1, L.teal, 0.3);
  R.wall('e', -7.5, () => E.wallLamp(R, 0, 3.1, L.teal, true));
  R.wall('e', -3.2, () => E.board(R, 'warn', PAINT.warn, 2.4, 1.1, 1.1, { px: 128 }));
  R.light(13, -4, 0x80a0c0, 0.8, 8);
}

function shaft(R, K) {
  const [x] = AT.next;
  // the long drop to the laboratory
  stairsDown(R, x, -10, -1, 0x9070ff, 14, 0x6a6a80, 0.18, 0.75);
  for (let i = 0; i < 14; i++) {
    const y = -0.18 * (i + 1), z = -11 - i * 0.75;
    // treads darken toward the next drop, so each step reads from above
    K.s(0x14141e); K.flat(x - 2.2, z - 0.75, x + 2.2, z - 0.45, y + 0.008);
    K.lit(i % 2 ? L.teal : L.violet, 0.9 - i * 0.04, F.soft); K.flat(x - 2.1, z - 0.14, x + 2.1, z - 0.02, y + 0.012);
    if (i % 3 === 1) for (const s of [-1, 1]) { K.lit(L.violet, 1, F.flow); K.box(x + s * 2.17, y + 0.5, z - 0.4, 0.06, 0.14, 0.9, { b: 0 }); }
  }
  K.s(L.steel, 'plain', F.metal);
  for (const s of [-1, 1]) { K.rod([x + s * 1.9, 1, -11], [x + s * 1.9, -1.5, -21.5], 0.05, 0.05, 6); for (let i = 0; i <= 7; i++) K.rod([x + s * 1.9, -0.18 - i * 0.36, -11 - i * 1.5], [x + s * 1.9, 1 - i * 0.357, -11 - i * 1.5], 0.04, 0.04, 5); }
  K.s(L.dark, 'plain', F.metal); K.box(x, -1, -25.6, 5.6, 5, 0.6, { b: 0.04 });
  K.lit(0x8a60ff, 0.8, F.soft); K.box(x, -1.1, -25.25, 3, 2.8, 0.1, { b: 0 });
  R.glow(x, -1, -24, 0x9070ff, 4.5, 0.45);
  R.fx(3, 16, x, -2, -18, [0xc090ff, 0x80f0ff], 0.09, { a: 3.5, b: 1.8, k: 1.8 });
  for (const s of [-1, 1]) R.tall(x + s * 2.9, -9.3, () => R.round(x + s * 2.9, -9.3, 0.45, () => {
    K.s(L.dark, 'plain', F.metal); K.box(0, 1.6, 0, 0.6, 3.2, 0.8, { b: 0.06 });
    K.lit(L.violet, 1, F.flow); K.box(-s * 0.31, 1.6, 0, 0.04, 2.6, 0.45, { b: 0 });
    K.lit(L.violet, 0.8); K.box(0, 3.25, 0, 0.45, 0.1, 0.5, { b: 0 });
  }));
  K.s(L.warn, 'plain', F.hazard); K.flat(x - 2.4, -7.6, x + 2.4, -7.2, 0.02);
  R.flat('padV', PAINT.pad('#a070ff'), x, 0.02, -3.5, 6, 6, { round: true, mode: 4, k: 0.5, px: 384 });
  R.wall('n', -12.2, () => E.sign(R, 'B1F  LAB', 3.0, 2.8, '#b080ff'));
  R.against('n', -12.2, 2.6, 0.9, () => E.console_(R, 2.6, L.violet, 3, { dead: 1 }), low);
  R.against('w', -4, 3, 1.5, () => E.generator(R, L.violet), low);
  R.wall('w', -4, () => { E.pipe(K, [[-5, 3.3, 0.3], [5, 3.3, 0.3]], 0.16); E.pipe(K, [[-5, 2.9, 0.22], [5, 2.9, 0.22]], 0.09, 0x9a6a58); });
  R.against('s', -17, 2.6, 0.7, () => E.lockers(K, 4));
  R.wall('e', -8, () => E.wallLamp(R, 0, 3.0, L.teal, true));
  heap(R, -20.8, 0.8, 1);
  for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; K.s(0x8a78c0, 'plain', F.gloss); K.sway = 0.12; K.phase = R.R(); K.chunky(x + Math.cos(a) * 2.6, R.rnd(2.4, 3.6), -4 + Math.sin(a) * 2.4, 0.14, 0.2, 0.05); }
  K.sway = 0; K.phase = 0;
  E.cable(K, [[-20.5, -3.5], [-19, -1.5], [-15, -1], [-12, -5], [-9.5, -5.6]], undefined, 0.06, L.violet);
  R.light(x, -4, 0x9080ff, 0.7, 9);
}
