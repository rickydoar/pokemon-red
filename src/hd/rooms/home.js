// The player's home in Pallet Town. See ./index.js for the contract.
import { createRoom, HP } from './cozy/room.js';
import { garden } from './cozy/outside.js';
import { F } from './cozy/mat.js';
import { ART } from './cozy/art.js';
import * as f from './cozy/furn.js';
import { curve, roundRect } from '../town/kit.js';
import { PAL, FLOWERS, chimney, stoneWall } from '../town/parts.js';
import { bench, barrel, wateringCan, sunflower, flowerBed } from '../town/props.js';

const CREAM = 0xf8e6c8, SAGE = 0x7fb09a, RED = 0xd24a36, TIMBER = 0x8c5634, BLUE = 0x4a72b4, GOLD = 0xf0b848, LINEN = 0xfbf3e2;
const { WOOD, WOOD_D, WOOD_L } = f;
const CURTAIN = { col: 0xe8806a, tex: 'gingham', band: GOLD };

export function build(A) {
  const R = createRoom(A, {
    seed: 11, H: 4.3, beamDir: [0.25, 0.58, -0.78],
    cam: { pitch: 0.56, dist: 10.5, minPitch: 0.4, maxYaw: 0.45, maxDist: 15 },
  });
  const { K, C, hw, hd, H } = R;

  R.win('b', -3.55, 1.6, 1.5, 1.55, { panes: [2, 2], beam: 0.9, aim: [-3.3, -1.6], curtain: { ...CURTAIN, w: 0.4, bot: 1.5, tie: 0.55 } });
  R.win('b', 2.75, 1.05, 2.3, 2.5, { panes: [3, 3], arch: 0.35, curtain: { ...CURTAIN, w: 0.7, bot: 0.75 }, dapple: 0.3, aim: [1.6, -1.2] });
  R.win('l', -0.7, 1.55, 2.2, 1.9, { panes: [3, 2], beam: 0.9, aim: [-3.0, 1.8], curtain: { ...CURTAIN, valance: 0xe8806a, bot: 1.35 } });
  R.shell({
    floor: 0xc4844e, wall: CREAM, wallFx: F.paper, wain: 0xb98050, wainH: 1.05, trim: TIMBER, beam: TIMBER, mat: ['#b8483a', '#f6dca8'],
    baseCols: [0xbcae9a, 0xc9b79c, 0xaaa39c], posts: { b: [-1.95] },
    roof: { col: 0xd2482f, alt: 0xe8743a, rise: 2.8, arch: 0.07, round: 0.15, px: 1.7, decor: (g) => gableDecor(R, g) },
  });

  kitchen(R);
  living(R);
  dining(R);
  hearth(R);
  entry(R);

  garden(R, {
    mailbox: RED,
    extra: (G) => {
      G.at(hw + 0.75, -1.6, 0, (O) => { chimney(O, 0, 0, -0.3, H + 2.2, 1.0, 1.5, { cols: [0xc4b29a, 0xb5a898, 0xcdb89c, 0xa9a29c], col: 0xbcae9a, row: 0.36 }); });
      G.at(-hw - 3.6, 1.5, HP, (O) => bench(O));
      G.at(-hw - 3.5, -2.5, 0, () => flowerBed(G, 1.2, FLOWERS[0]));
      G.at(hw + 2.2, 2.5, 0, (O) => barrel(O));
      G.at(hw + 2.6, 3.4, 1, (O) => wateringCan(O));
      for (let i = 0; i < 6; i++) G.at(hw + 6.2, -3 + i * 1.1, -HP, (O) => sunflower(O, 1.5 + (i % 3) * 0.25));
    },
    keep: (x, z) => x < 0 && Math.abs(x + hw + 3.5) < 1.6 && z > -4 && z < 3,
  });
  R.many(6, 5, 0, 0.6, hd + 3, [0xffd84a, 0xffffff, 0xff9ac0], 0.09, { a: 0.3, b: 5 });
  return R.finish();
}

function gableDecor(R) {
  const { K } = R, y = R.H + 0.62;
  // round sunburst window in the gable
  K.mat(0xfff0c8, 'plain', F.lamp); K.rod([0, y, 0], [0, y, 0.05], 0.42, 0.42, 28, { b: 0 });
  K.mat(TIMBER, 'wood'); K.torus(0, y, 0.08, 0.45, 0.07, 28, 6);
  for (let i = 0; i < 4; i++) K.rbox(0, y, 0.08, 0.9, 0.04, 0.04, 0, 0, (i * Math.PI) / 4, { b: 0 });
  R.glow(0, y, 0.3, 0xffd090, 1.2, 0.25);
  f.stringLights(R, [-1.8, R.H - 0.4, 0.24], [1.1, R.H - 0.4, 0.24], 0.16, 9);
}

function kitchen(R) {
  const { K, C, hw, hd } = R;
  R.put(-4.05, -hd + 0.48, 0, 3.7, 0.95, () => {
    f.cabinet(K, 3.7, 1.02, 0.9, SAGE, { top: 0xe0b080, n: 5 });
    // farmhouse sink
    const sx = 0.5;
    K.mat(0xfbf8f0, 'plain', F.gloss); K.box(sx, 0.9, 0.1, 1.05, 0.3, 0.78, { b: 0.05 });
    K.mat(0xb8c8d4, 'plain', F.gloss); K.box(sx, 1.052, 0.1, 0.88, 0.01, 0.6, { b: 0 });
    K.mat(0x8ac8e0, 'plain', F.gloss); K.box(sx, 1.058, 0.1, 0.7, 0.005, 0.44, { b: 0 });
    K.mat(PAL.brass, 'plain', F.metal); K.tube(curve([[sx, 1.02, -0.36], [sx, 1.42, -0.36], [sx, 1.46, -0.18], [sx, 1.34, -0.12]], 10), 0.025, 6);
    for (const s of [-1, 1]) { K.cyl(sx + s * 0.18, 1.02, -0.36, 0.03, 0.03, 0.1, 8); K.box(sx + s * 0.18, 1.13, -0.36, 0.1, 0.025, 0.025, { b: 0 }); }
    // dish rack
    for (let i = 0; i < 4; i++) { K.push(1.25 + i * 0.08, 1.2, -0.1, HP); K.mat(i % 2 ? 0xfbf6ec : 0xa8d0e8, 'plain', F.gloss); K.rod([0, 0, 0], [0, 0, 0.02], 0.15, 0.15, 16, { bottom: true }); K.pop(); }
    K.mat(WOOD_L, 'wood'); K.box(1.38, 1.05, -0.1, 0.45, 0.05, 0.3, { b: 0.01 });
    // range
    const rx = -1.15;
    K.mat(0xf6eedc, 'plain', F.gloss); K.box(rx, 0.52, 0.04, 1.15, 1.04, 0.94, { b: 0.05 });
    K.box(rx, 1.2, -0.38, 1.15, 0.36, 0.1, { b: 0.03 });
    K.mat(0x3e3c48, 'plain', F.gloss); K.box(rx, 1.045, 0.06, 1.02, 0.02, 0.76, { b: 0.005 });
    K.mat(RED, 'plain', F.gloss); K.box(rx, 0.45, 0.515, 0.95, 0.6, 0.03, { b: 0.015 });
    K.mat(0x3e3c48, 'plain', F.glass); K.box(rx, 0.43, 0.535, 0.62, 0.3, 0.02, { b: 0.01 });
    K.mat(0xe0e4e8, 'plain', F.metal); K.rod([rx - 0.4, 0.7, 0.58], [rx + 0.4, 0.7, 0.58], 0.022);
    for (let i = 0; i < 5; i++) { K.mat(0x3e3c48, 'plain', F.gloss); K.ball(rx - 0.4 + i * 0.2, 0.9, 0.52, 0.04, 0.04, 0.03, 8, 5); }
    C.mat(0x6aa8d8, 'gingham', F.cloth); C.grid(4, 4, (u, v) => [rx + 0.05 + u * 0.28, 0.71 - v * 0.36, 0.61 + Math.sin(u * 9) * 0.01 + v * 0.02], { su: 0.3, sv: 0.36 });
    // simmering pot with a rattling lid
    const px = rx - 0.22;
    K.mat(RED, 'plain', F.gloss); K.lathe(px, 1.05, 0.1, [[0.2, 0], [0.23, 0.03], [0.23, 0.25], [0.21, 0.25], [0.21, 0.2]], 18);
    for (const s of [-1, 1]) K.box(px + s * 0.27, 1.25, 0.1, 0.1, 0.035, 0.1, { b: 0.015 });
    K.mat(0xe8a040, 'plain'); K.lathe(px, 1.26, 0.1, [[0.21, 0], [0, 0]], 16);
    R.mover(px, 1.31, 0.1, (k) => { k.mat(0xe86a50, 'plain', F.gloss); k.lathe(0, 0, 0, [[0.235, 0], [0.2, 0.04], [0.1, 0.08], [0, 0.09]], 18); k.mat(0x3e3c48, 'plain'); k.ball(0, 0.11, 0, 0.04, 0.03, 0.04, 8, 5); },
      (m, t) => { const b = Math.max(0, Math.sin(t * 1.3)) ; m.position.y = 1.31 + Math.abs(Math.sin(t * 22)) * 0.012 * b; m.rotation.z = 0.06 + Math.sin(t * 17) * 0.03 * b; });
    R.many(1, 12, px + 0.1, 1.36, 0.1, 0xffffff, 0.2, { a: 1.0 });
    f.teapot(K, rx + 0.28, 1.05, -0.08, GOLD, 1.05, 2.6);
    // prep
    K.mat(WOOD_L, 'wood'); K.rbox(-0.3, 1.04, 0.1, 0.5, 0.04, 0.38, 0, 0.1, 0, { b: 0.012 });
    K.mat(0xd89048, 'plain'); K.ball(-0.32, 1.14, 0.08, 0.18, 0.1, 0.11, 12, 8);
    K.mat(0xf0c080, 'plain'); for (let i = -1; i <= 1; i++) K.rbox(-0.32 + i * 0.08, 1.235, 0.08, 0.02, 0.01, 0.12, 0, 0.5, 0, { b: 0 });
    f.jar(K, -0.42, 1.02, -0.3, 1.1, 0xf4e0c0); f.jar(K, -0.18, 1.02, -0.32, 0.85, 0xe8a0a0);
    f.bottle(K, 1.7, 1.02, 0.25, 0.8, 0x8ab040);
  });
  R.onWall('b', () => {
    K.mat(0xf2ece0, 'plain', F.bead); K.box(-4.05, 1.3, 0.14, 3.8, 0.6, 0.02, { b: 0 });
    K.box(-5.2, 2.0, 0.03, 1.5, 2.0, 0.02, { b: 0 });
    // copper hood
    K.mat(0xd08050, 'plain', F.metal);
    K.box(-5.2, 2.25, 0.4, 1.25, 0.16, 0.8, { b: 0.03 });
    K.push(-5.2, 2.33, 0.3, Math.PI / 4, 0, 0, [1, 1, 0.7]); K.lathe(0, 0, 0, [[0.85, 0], [0.36, 0.5]], 4, { crease: 0 }); K.pop();
    K.box(-5.2, 3.4, 0.22, 0.5, 1.2, 0.4, { b: 0.03 });
    f.smallPlant(K, -4.0, 1.6, 0.1, 0.5, FLOWERS[1]); f.smallPlant(K, -3.1, 1.6, 0.1, 0.5, null, 0x6aa8c8); f.smallPlant(K, -3.55, 1.6, 0.05, 0.4);
    // open shelves with crockery
    for (const y of [1.85, 2.5, 3.15]) f.wallShelf(K, -2.45, y, 0.75);
    for (let i = 0; i < 3; i++) { f.jar(K, -2.7 + i * 0.25, 1.88, 0.16, 0.95, [0xf0c060, 0xe87a6a, 0x8ac8a0][i]); f.mug(K, -2.7 + i * 0.25, 2.53, 0.16, [0x6aa8c8, LINEN, RED][i], 0.5); }
    for (let i = 0; i < 4; i++) f.plate(K, -2.55, 3.18 + i * 0.03, 0.16, 0.14, i % 2 ? 0xa8d0e8 : LINEN);
    f.smallPlant(K, -2.22, 3.18, 0.16, 0.4); f.vine(K, -2.22, 3.2, 0.3, 0.5, 2);
  });
  // retro fridge
  R.put(-hw + 0.5, -3.1, HP, 1.15, 0.95, () => {
    K.mat(0x9fd2cc, 'plain', F.gloss);
    K.extrude(roundRect(1.12, 2.25, 0.22, 6).map(([a, b]) => [a, b + 1.2]), -0.44, 0.36, { b: 0.1 });
    K.extrude(roundRect(1.06, 0.7, 0.16, 5).map(([a, b]) => [a, b + 1.93]), 0.3, 0.45, { b: 0.06 });
    K.extrude(roundRect(1.06, 1.4, 0.12, 5).map(([a, b]) => [a, b + 0.85]), 0.3, 0.45, { b: 0.06 });
    K.mat(0xe4e8ec, 'plain', F.metal);
    for (const [y, l] of [[1.8, 0.28], [1.2, 0.5]]) { K.rod([0.4, y - l / 2, 0.52], [0.4, y + l / 2, 0.52], 0.025, 0.025, 8); for (const s of [-1, 1]) K.rod([0.4, y + (s * l) / 2, 0.44], [0.4, y + (s * l) / 2, 0.52], 0.02); }
    K.box(-0.15, 2.1, 0.46, 0.3, 0.05, 0.02, { b: 0.01 });
    K.mat(0x4a4a58, 'plain'); K.box(0, 0.05, 0, 1.0, 0.1, 0.8, { b: 0.01 });
    R.at(-0.1, 1.15, 0.455, 0, () => R.art('drawing', ART.drawing, 0, 0, 0, 0.42, 0.32, { px: 160 }), 0, 0.06);
    R.at(-0.2, 0.7, 0.455, 0, () => R.art('notes', ART.notes, 0, 0, 0, 0.2, 0.26, { px: 160 }), 0, -0.1);
    [[-0.1, 1.3, RED], [-0.2, 0.82, GOLD], [0.15, 0.75, 0x6ac080], [0.1, 0.6, 0xf08ab0], [-0.3, 1.8, 0xf08a40]].forEach(([x, y, c]) => { K.mat(c, 'plain', F.gloss); K.ball(x, y, 0.465, 0.03, 0.03, 0.02, 8, 5); });
    f.wicker(K, -0.15, 2.32, 0, 0.28, 0.25, [0xf08a30, 0xe2453a, 0xf6c83a]);
  });
  // kitchen runner
  R.rug('krun', ['#5a9a8a', '#f6e8c8', '#e8a848', '#3f7a78'], -4.0, -3.35, 2.4, 0.9);
}

function living(R) {
  const { K, hw, hd } = R;
  // TV cabinet
  const tx = -0.45;
  R.put(tx, -hd + 0.45, 0, 2.3, 0.8, () => {
    f.cabinet(K, 2.3, 0.72, 0.7, WOOD, { n: 3 });
    K.mat(0xa8643c, 'wood', F.floor); K.box(0, 1.27, -0.02, 1.45, 1.02, 0.62, { b: 0.1 });
    K.mat(0x6a4030, 'wood'); K.box(0, 1.27, -0.4, 1.0, 0.75, 0.2, { b: 0.08 });
    K.mat(0xe8dcc4, 'plain'); K.box(0, 1.27, 0.285, 1.32, 0.9, 0.03, { b: 0.012 });
    K.mat(0x3a3038, 'plain'); K.box(-0.13, 1.27, 0.3, 1.0, 0.8, 0.03, { b: 0.012 });
    R.screen(-0.13, 1.27, 0.318, 0.92, 0.72, 0);
    R.glow(-0.13, 1.27, 0.5, 0x90c0ff, 1.1, 0.12, 0.3);
    const tv = R.lamp(-0.1, 1.3, 1.0, 0x90c0ff, 2.6, 0.3);
    R.anim((dt, t) => { const k = 0.26 + 0.06 * Math.sin(t * 7) * Math.sin(t * 2.3); tv.set(k * 0.6, k * 0.8, k * 1.2); });
    K.mat(0x3a3038, 'plain', F.gloss); for (const y of [1.55, 1.36]) K.rod([0.52, y, 0.3], [0.52, y, 0.34], 0.055, 0.05, 12);
    for (let i = 0; i < 4; i++) K.box(0.52, 0.98 + i * 0.06, 0.305, 0.16, 0.02, 0.01, { b: 0 });
    K.mat(0x555a66, 'plain', F.metal); K.ball(0, 1.79, -0.05, 0.13, 0.07, 0.1, 10, 6);
    for (const s of [-1, 1]) { K.rod([0, 1.82, -0.05], [s * 0.42, 2.3, -0.1], 0.012, 0.01, 4); K.ball(s * 0.42, 2.3, -0.1, 0.025, 0.025, 0.025, 6, 4); }
    // game console and controller
    K.mat(0xc8c8d4, 'plain', F.gloss); K.box(0.95, 0.78, 0.05, 0.36, 0.12, 0.4, { b: 0.03 });
    K.mat(0x8a7ac0, 'plain'); K.box(0.95, 0.87, 0.0, 0.06, 0.08, 0.22, { b: 0.01 });
    K.mat(0x555a66, 'plain'); K.tube(curve([[0.95, 0.76, 0.25], [0.9, 0.6, 0.45], [0.7, 0.02, 0.7], [0.5, 0.02, 1.0]], 10), 0.01, 4);
    K.mat(0xc8c8d4, 'plain'); K.rbox(0.45, 0.03, 1.05, 0.24, 0.05, 0.11, 0, 0.4, 0, { b: 0.02 });
    f.smallPlant(K, -0.95, 0.72, 0, 0.65, FLOWERS[2], LINEN);
  });
  R.onWall('b', () => {
    f.picture(R, 'meadow', tx, 3.05, 1.6, 1.0, 0xc8963e, { px: 384 });
    f.sconce(R, 0.9, 2.6, 0xffc070, true);
    f.picture(R, 'calendar', 0.9, 1.75, 0.38, 0.52, WOOD_D, { t: 0.03, matte: false, px: 160 });
  });
  // window seat
  R.put(2.75, -hd + 0.42, 0, 2.6, 0.8, () => {
    f.cabinet(K, 2.6, 0.48, 0.75, WOOD_L, { n: 3, rows: 1 });
    f.cushion(K, 0, 0.57, 0, 2.58, 0.18, 0.74, 0x5f9cc0, 0.1);
    f.pillow(K, -1.0, 0.86, -0.15, 0.5, 0.46, 0.22, GOLD, 0.35, -0.25, 0.12);
    f.pillow(K, -0.62, 0.82, -0.2, 0.42, 0.4, 0.2, LINEN, 0.15, -0.25, -0.05, 0xe8806a);
    f.pillow(K, 1.0, 0.86, -0.15, 0.5, 0.46, 0.22, RED, -0.35, -0.25, -0.12);
    f.openBook(R, 0.35, 0.66, 0.12, -0.25, BLUE);
    f.mug(K, 0.75, 0.66, 0.2, GOLD);
    // a sleeping plush
    plush(K, -0.15, 0.66, 0.0);
  });
  // sofa under the side window
  R.put(-hw + 0.68, 0.7, HP, 2.9, 1.1, () => {
    f.sofa(K, 2.9, BLUE, [GOLD, LINEN, 0xe8806a], { d: 1.1 });
    R.cloth('throw', ART.plaid('#e8a848', '#c8603a', '#fff4dc'), 0.8, 14, 4, (u, v) => {
      const a = Math.PI * (1.0 - u * 1.0), over = u > 0.75 ? (u - 0.75) * 1.6 : u < 0.25 ? (0.25 - u) * 1.2 : 0, aa = Math.PI * (1 - Math.min(1, Math.max(0, (u - 0.25) * 2)));
      return [1.33 + Math.cos(aa) * 0.19 + (u < 0.25 ? -over * 0.3 : 0), 0.73 + Math.sin(aa) * 0.19 - over + Math.sin(v * 9 + a) * 0.01, -0.05 + v * 0.5];
    }, { px: 192 });
  });
  R.round(-hw + 0.5, 2.75, 0.38, () => { f.roundTable(K, 0.4, 0.65); f.tableLamp(R, 0, 0.65, -0.05); f.bookStack(K, 0.05, 0.65, 0.22, 2, f.BOOKS, 0.6); });
  R.round(-hw + 0.5, -1.45, 0.3, () => f.floorLamp(R));
  R.onWall('l', () => {
    f.picture(R, 'family', -3.05, 2.55, 0.95, 0.72, WOOD_D);
    f.picture(R, 'flowers', -3.95, 2.2, 0.5, 0.66, 0xc8963e, { px: 192 });
    f.picture(R, 'sunset', -2.95, 1.75, 0.6, 0.42, SAGE, { t: 0.05, px: 192 });
    f.wallClock(R, 1.5, 2.95, 0.32, WOOD_D, true);
  });
}

function plush(K, x, y, z) {
  K.push(x, y, z, 0.3);
  K.mat(0xf4a8c0, 'cloth', F.velvet); K.ball(0, 0.17, 0, 0.2, 0.18, 0.18, 14, 10);
  for (const s of [-1, 1]) { K.rod([s * 0.1, 0.28, 0], [s * 0.17, 0.4, 0], 0.06, 0.01, 8); K.ball(s * 0.1, 0.03, 0.1, 0.06, 0.04, 0.07, 8, 5); }
  K.mat(0x3a3040, 'plain'); for (const s of [-1, 1]) K.rbox(s * 0.07, 0.2, 0.17, 0.06, 0.012, 0.01, 0, s * 0.3, s * 0.2, { b: 0 });
  K.pop();
}

function dining(R) {
  const { K } = R, x = -0.3, z = 0.5;
  R.rug('rug', ['#b04a3c', '#f2dcb0', '#e0a050', '#7a3a48'], x, z, 5.0, 3.9);
  R.put(x, z, 0, 2.5, 1.5, () => {
    f.table(K, 2.5, 1.5, 0.88, WOOD_L, { r: 0.25 });
    // gingham runner draping over both ends
    R.cloth('runner', ART.gingham('#e06050'), 0.3, 2, 20, (u, v) => {
      const s = (v - 0.5) * 2.2, e = Math.max(0, Math.abs(s) - 0.765);
      return [(u - 0.5) * 0.62, 0.888 - e, -Math.sign(s) * (Math.min(Math.abs(s), 0.765) + e * 0.05)];
    }, { px: 384 });
    f.bouquet(K, 0, 0.89, -0.3, 1.15, 0x4a88c8, FLOWERS[0]);
    f.teapot(K, 0.02, 0.89, 0.25, RED, 1.1, 0.5);
    R.many(1, 8, 0.26, 1.14, 0.12, 0xffffff, 0.1, { a: 0.55 });
    for (const s of [-1, 1]) {
      K.mat(0xd8b078, 'rope'); K.cyl(s * 0.8, 0.88, 0.05, 0.27, 0.27, 0.012, 20, { b: 0 });
      f.plate(K, s * 0.8, 0.892, 0.05, 0.19);
      for (let i = 0; i < 3; i++) { K.mat(i % 2 ? 0xe0a050 : 0xd8944a, 'plain'); K.cyl(s * 0.8, 0.905 + i * 0.028, 0.05, 0.12, 0.12, 0.028, 14, { b: 0.01 }); }
      K.mat(0xb86a20, 'plain', F.gloss); K.cyl(s * 0.8, 0.988, 0.05, 0.09, 0.09, 0.006, 12, { b: 0 });
      K.mat(0xfff0a0, 'plain'); K.rbox(s * 0.8, 1.005, 0.05, 0.05, 0.025, 0.05, 0, 0.5, 0, { b: 0.006 });
      f.plate(K, s * 0.72, 0.88, -0.38, 0.1); f.mug(K, s * 0.72, 0.895, -0.38, s > 0 ? GOLD : 0x6ab89a, s);
      K.mat(0xd8dce4, 'plain', F.metal); K.box(s * 0.8, 0.886, 0.37, 0.2, 0.01, 0.025, { b: 0 });
      K.mat(0xf8a830, 'plain', F.gloss); K.cyl(s * 0.5, 0.88, 0.5, 0.045, 0.055, 0.15, 10, { b: 0.005 });
    }
    f.fruitBowl(K, -0.52, 0.88, -0.5);
  });
  R.put(x - 1.75, z, HP, 0.55, 0.55, () => f.chair(K, WOOD, 0x6aa8c8));
  R.put(x + 1.8, z + 0.15, -HP - 0.3, 0.55, 0.55, () => f.chair(K, WOOD, 0x6aa8c8));
  R.put(x - 0.1, z - 1.2, 0.1, 0.55, 0.55, () => f.chair(K, WOOD, 0x6aa8c8));
}

// Stone hearth on the right wall, beneath the chimney outside.
function hearth(R) {
  const { K, hw, hd, H } = R, z = -1.6, cols = [0xc4b29a, 0xb5a898, 0xcdb89c, 0xa9a29c];
  R.put(hw - 0.4, z, -HP, 2.6, 0.8, () => {
    K.mat(0x8a7a70, 'stone');
    for (const s of [-1, 1]) K.box(s * 0.95, 0.8, 0, 0.7, 1.6, 0.8, { b: 0 });
    K.box(0, (1.6 + H) / 2, -0.1, 2.0, H - 1.6, 0.6, { b: 0 });
    K.box(0, 1.4, 0, 1.3, 0.4, 0.8, { b: 0 });
    K.push(0, 0, 0.4);
    stoneWall(K, -1.3, -0.6, 0.15, 1.6, { row: 0.3, cols, d: 0.08 }); stoneWall(K, 0.6, 1.3, 0.15, 1.6, { row: 0.3, cols, d: 0.08 }); stoneWall(K, -0.6, 0.6, 1.2, 1.6, { row: 0.4, cols, d: 0.08 });
    K.pop();
    K.push(0, 0, 0.2); stoneWall(K, -1.0, 1.0, 1.75, H, { row: 0.34, cols, d: 0.08 }); K.pop();
    for (const s of [-1, 1]) {
      K.push(s * 1.3, 0, 0, s * HP); stoneWall(K, -0.4, 0.4, 0.15, 1.6, { row: 0.3, cols, d: 0.06 }); K.pop();
      K.push(s * 1.0, 0, -0.1, s * HP); stoneWall(K, -0.3, 0.3, 1.75, H, { row: 0.34, cols, d: 0.06 }); K.pop();
    }
    K.mat(0x5a3a34, 'plain', F.brick); K.box(0, 0.7, -0.3, 1.3, 1.1, 0.1, { b: 0 });
    K.mat(0xd8c8b0, 'stone'); K.box(0, 0.08, 0.25, 3.0, 0.16, 1.3, { b: 0.04 });
    K.mat(TIMBER, 'wood'); K.box(0, 1.68, 0.12, 3.0, 0.2, 1.0, { b: 0.04 });
    // fire
    for (let i = 0; i < 3; i++) { K.mat(0x6a4030, 'wood'); K.rod([-0.4, 0.25 + (i === 2 ? 0.14 : 0), -0.1 + (i % 2) * 0.2 - (i === 2 ? 0.1 : 0)], [0.4, 0.25 + (i === 2 ? 0.14 : 0), 0.05 - (i % 2) * 0.1], 0.08, 0.08, 8, { bottom: true }); }
    K.mat(0xff7020, 'plain', F.flame); K.ball(0, 0.2, 0.05, 0.45, 0.06, 0.22, 10, 5);
    R.mover(0, 0.3, 0.02, (k) => {
      k.mat(0xff8a30, 'plain', F.flame);
      for (let i = 0; i < 5; i++) { const x = (i - 2) * 0.15, h = 0.55 - Math.abs(i - 2) * 0.12; k.lathe(x, 0, (i % 2) * 0.06, [[0.06, 0], [0.11, h * 0.3], [0.06, h * 0.65], [0, h]], 8); }
    }, (m, t) => { m.scale.set(1 + Math.sin(t * 9) * 0.04, 1 + Math.sin(t * 11) * 0.1 + Math.sin(t * 6.3) * 0.08, 1); m.rotation.z = Math.sin(t * 5) * 0.05; });
    R.glow(0, 0.6, 0.3, 0xff8a30, 1.3, 0.45, 0.12);
    R.many(7, 10, 0, 0.4, 0.05, 0xffa040, 0.02, { a: 0.8, b: 0.6, k: 3 });
    const fl = R.lamp(0, 0.8, 1.0, 0xff9040, 4.2, 0.9);
    R.anim((dt, t) => { const k = 0.85 + 0.1 * Math.sin(t * 8.1) + 0.07 * Math.sin(t * 13.7) + 0.05 * Math.sin(t * 3.1); fl.set(k, k * 0.42, k * 0.12); });
    // mantel
    f.candle(R, -1.2, 1.78, 0.4, 0.22); f.candle(R, -1.05, 1.78, 0.45, 0.14);
    f.bouquet(K, 1.15, 1.78, 0.4, 0.8, 0xfbf3e2, FLOWERS[1]);
    f.picture(R, 'mountain', 0, 2.75, 1.3, 0.95, 0xc8963e, { px: 320, z: 0.28 });
    for (let i = 0; i < 4; i++) f.vine(K, -0.7 + i * 0.45, 1.62, 0.6, 0.25 + (i % 2) * 0.15, 2);
  });
  R.A.rect(hw - 0.65, z, 0.65, 1.5);
  // firewood basket and corner plant
  R.round(hw - 0.7, -hd + 0.75, 0.45, () => f.plant(K, 'ficus', 1.2, 0xf4ecdc, 2));
  R.round(hw - 0.5, 0.45, 0.35, () => {
    f.wicker(K, 0, 0, 0, 0.35, 0.35);
    for (let i = 0; i < 5; i++) { K.mat(0x8a5a3a, 'wood'); K.rod([(i - 2) * 0.1, 0.2, (i % 2) * 0.1 - 0.05], [(i - 2) * 0.13, 0.7 + (i % 3) * 0.06, (i % 2) * 0.12 - 0.06], 0.07, 0.07, 7); }
  });
  // armchair angled toward the fire
  R.put(3.75, -3.25, 0.7, 1.15, 1.05, () => f.sofa(K, 1.2, 0x5f9a78, [GOLD, LINEN]));
  // bookshelf
  R.put(hw - 0.36, 2.3, -HP, 2.3, 0.55, () => {
    f.bookshelf(K, 2.3, 2.3, 0.5, WOOD_D, { base: 0.6, rows: 3, fill: (K, x0, x1, y, rh, r, i) => {
      if (r === 1 && i === 1) { for (let j = 0; j < 3; j++) { K.mat(WOOD_L, 'wood'); K.cyl(x0 + 0.17 + j * 0.3, y, 0.05, 0.09, 0.07, 0.05, 10); f.pokeball(K, x0 + 0.17 + j * 0.3, y + 0.04, 0.05, 0.11, [0xe2453a, 0x3a78d8, 0xf0b030][j]); } return true; }
      if (r === 2 && i === 0) { f.bookRow(K, x0, x1 - 0.4, y, 0.03, rh - 0.12); trophy(K, x1 - 0.2, y, 0.03); return true; }
    } });
    f.globe(R, -0.7, 2.4, 0, 0.22); f.smallPlant(K, 0.75, 2.4, 0, 0.75, null, 0xe8806a); f.vine(K, 0.75, 2.42, 0.3, 0.7);
    f.bookStack(K, 0.05, 2.4, 0, 3);
  });
  R.onWall('r', () => {
    f.picture(R, 'poster', 0.45, 2.3, 0.7, 0.95, 0x4a5a90, { t: 0.05, matte: false });
    f.picture(R, 'poster2', -4.0, 2.9, 0.6, 0.8, WOOD_D, { t: 0.05, matte: false, px: 192 });
    f.stringLights(R, [1.0, 3.55, 0.2], [3.7, 3.55, 0.2], 0.4, 11, [0xffc070, 0xff9a80, 0xffe0a0]);
  });
}
function trophy(K, x, y, z) { K.mat(PAL.brass, 'plain', F.metal); K.lathe(x, y, z, [[0.08, 0], [0.08, 0.04], [0.025, 0.06], [0.025, 0.14], [0.1, 0.22], [0.12, 0.36], [0.1, 0.36], [0, 0.25, 0.5]], 12); }

function entry(R) {
  const { K, hw, hd } = R;
  R.round(-hw + 0.75, hd - 0.85, 0.45, () => f.plant(K, 'monstera', 1.15, 0xc89a58, 1));
  R.round(hw - 0.75, hd - 0.85, 0.45, () => f.plant(K, 'palm', 1.15, 0x5a90c8, 2));
  R.roundRug('nook', ['#e8c890', '#d8805a', '#f6e8c8', '#7aa8a0'], 3.2, 3.0, 1.25);
  // Pokémon bed with a toy
  R.round(3.3, 3.1, 0.62, () => {
    K.mat(0xe8a848, 'cloth', F.velvet);
    K.grid(28, 10, (u, v) => { const a = u * Math.PI * 2, b = v * Math.PI * 2, rr = 0.17 * (1 + 0.25 * Math.max(0, -Math.sin(a))); return [Math.cos(a) * (0.5 + Math.cos(b) * 0.17), 0.17 + Math.sin(b) * rr, Math.sin(a) * (0.5 + Math.cos(b) * 0.17), 0.8 + 0.25 * Math.sin(b)]; });
    f.cushion(K, 0, 0.1, 0, 0.95, 0.18, 0.95, 0xfbf0d8, 1.2);
    f.pokeball(K, 0.15, 0.18, 0.1, 0.12, 0x3a78d8, 0.6);
  }, { solid: false });
  // food bowls
  for (const [dx, c] of [[0, RED], [0.4, BLUE]]) { K.mat(c, 'plain', F.gloss); K.lathe(4.3 + dx * 0.3, 0, 3.9 + dx, [[0.16, 0], [0.12, 0.1], [0.1, 0.1], [0, 0.07]], 14); }
  K.mat(0xa8683a, 'plain'); K.ball(4.3, 0.08, 3.9, 0.1, 0.04, 0.1, 8, 4);
  // shoe bench, backpack and umbrella stand by the door
  R.put(-3.2, hd - 0.5, Math.PI, 1.5, 0.5, () => {
    K.mat(WOOD, 'wood'); K.box(0, 0.5, 0, 1.5, 0.07, 0.48, { b: 0.02 }); K.box(0, 0.15, 0, 1.4, 0.04, 0.42, { b: 0.01 });
    for (const s of [-1, 1]) K.box(s * 0.7, 0.25, 0, 0.07, 0.5, 0.45, { b: 0.015 });
    f.cushion(K, 0, 0.58, 0, 1.4, 0.1, 0.44, SAGE, 0.1);
    for (const [x, c] of [[-0.35, RED], [0.3, 0x8a5a3a]]) for (const s of [-1, 1]) { K.mat(c, 'plain'); K.ball(x + s * 0.1, 0.24, 0.02, 0.075, 0.07, 0.15, 8, 6); K.mat(LINEN, 'plain'); K.box(x + s * 0.1, 0.185, 0.02, 0.14, 0.03, 0.28, { b: 0.01 }); }
    // backpack
    K.push(-0.35, 0.62, 0, 0.3);
    f.cushion(K, 0, 0.28, 0, 0.48, 0.56, 0.32, 0xe8b040, 0.4); f.cushion(K, 0, 0.18, 0.16, 0.32, 0.22, 0.12, 0xc88a30, 0.4); f.cushion(K, 0, 0.5, 0.04, 0.5, 0.16, 0.38, 0xa8683a, 0.4);
    K.mat(PAL.brass, 'plain', F.metal); K.box(0, 0.42, 0.23, 0.06, 0.06, 0.02, { b: 0.01 });
    K.pop();
    // folded cap-red scarf
    f.cushion(K, 0.4, 0.68, 0, 0.4, 0.1, 0.3, RED, 0.3); f.cushion(K, 0.4, 0.77, 0, 0.36, 0.09, 0.28, LINEN, 0.3);
  });
  R.round(-2.15, hd - 0.45, 0.2, () => {
    K.mat(0x4a88c8, 'plain', F.gloss); K.lathe(0, 0, 0, [[0.14, 0], [0.16, 0.55], [0.14, 0.55], [0.13, 0.3, 0.4]], 14);
    [[0.05, RED, 0.12], [-0.06, GOLD, -0.15]].forEach(([x, c, t]) => { K.push(x, 0.2, 0, 0, 0, -t); K.mat(c, 'cloth'); K.lathe(0, 0.2, 0, [[0.02, 0], [0.07, 0.5], [0.03, 0.6]], 8); K.mat(WOOD_D, 'wood'); K.tube(curve([[0, 0.75, 0], [0, 0.95, 0], [0.08, 1.0, 0], [0.13, 0.93, 0]], 6), 0.018, 5); K.pop(); });
  });
}
