// Bill's Sea Cottage. See ./index.js for the contract.
import { createRoom, HP } from './cozy/room.js';
import { coast } from './cozy/outside.js';
import { F } from './cozy/mat.js';
import { ART } from './cozy/art.js';
import * as f from './cozy/furn.js';
import * as sci from './cozy/science.js';
import * as sea from './cozy/nautical.js';
import { buildSeparator } from './cozy/separator.js';
import { mul } from '../town/kit.js';
import { PAL, FLOWERS } from '../town/parts.js';
import { barrel, crate, railFence } from '../town/props.js';

const WHITE = 0xf8f4ea, TEAL = 0x2a8494, NAVY = 0x2c4a78, DRIFT = 0xb88a5c, CORAL = 0xf06a4a, SAND = 0xf0dcb0;
const LINEN = { col: 0xf6dca8, band: TEAL, tie: 0, w: 0.55 };

export function build(A) {
  const R = createRoom(A, {
    seed: 37, H: 4.8, beamDir: [-0.35, 0.62, -0.7], view: 'sea', viewGain: 1.1, bg: 0x9cc8e8,
    lit: { beam: [1.5, 0.98, 0.52], sky: [0.44, 0.42, 0.56], gnd: [0.38, 0.29, 0.28], spill: [0.34, 0.3, 0.28] },
    light: { fog: 0xa9d3ee, fogDensity: 0.004 },
    cam: { pitch: 0.52, dist: 11, minPitch: 0.38, maxYaw: 0.45, maxDist: 15 },
  });
  const { K, hw, hd, H } = R;

  R.win('b', 0, 1.6, 3.8, 2.7, { arch: 0.4, panes: [3, 2], aim: [1.2, -0.6], dapple: 0, view: 0.3 });
  R.win('l', -0.3, 1.4, 2.4, 2.3, { panes: [3, 3], aim: [-3.2, 1.4], dapple: 0, curtain: { ...LINEN, bot: 1.15 }, view: 0.9 });
  R.win('l', -3.7, 2.6, 1.1, 1.1, { round: true, panes: [2, 2], aim: [-4.0, 4.3], beam: 0.8, dapple: 0 });
  R.win('r', -0.2, 2.0, 1.4, 1.4, { round: true, panes: [2, 2], beam: 0, spill: 0.8 });
  R.win('r', 4.3, 2.2, 1.0, 1.0, { round: true, panes: [2, 2], beam: 0, spill: 0.6 });
  R.shell({
    floor: 0xbc8454, alongZ: true, plank: 0.42, wall: 0xf3e9d6, wallTex: 'boards', wain: 0x5a9aa8, wainH: 1.15, panel: 0.25, trim: WHITE, beam: 0xa87850, cap: 0xb88a5c,
    outer: 0xcfe6ea, outerTex: 'boards', base: 0xa8a8a4, baseCols: [0xa8a8a4, 0xb8b0a4, 0x9a9ea4], winTrim: WHITE,
    mat: ['#2a7484', '#f6e2b8'], posts: { b: [-2.45, 2.45], l: [1.9, -2.4], r: [-1.5, 1.0] },
    roof: { col: TEAL, alt: 0x3a9aa8, barge: WHITE, rise: 3.0, round: 0.6, flare: 0.4, px: 2.2, struts: false, decor: () => gable(R) },
  });

  // inlaid circuit traces running from the console across the floor
  for (const s of [-1, 1]) {
    K.mat(mul(s < 0 ? 0xff70c0 : 0x40e0ff, 0.7), 'plain', F.flow); K.us = 1;
    for (let i = 0; i < 2; i++) {
      const o = i * 0.25;
      K.tube([[s * (0.5 + o), 0.005, -4.0], [s * (0.5 + o), 0.005, -3.2 + o], [s * (1.2 + o), 0.005, -2.5 + o], [s * 2.9, 0.005, -2.5 + o]], 0.025, 4);
    }
  }
  buildSeparator(R, { x: 4.2, z: -3.5 });

  // compass rug
  K.mat(NAVY, 'cloth'); K.cyl(0, 0, 1.6, 2.1, 2.1, 0.024, 48, { b: 0.01 });
  R.flat('compass', ART.emblemRug('#2f6a8a', '#f6e6c4', '#f08a5a'), 0, 0.028, 1.6, 4.2, 4.2, { round: true, px: 512 });

  lounge(R);
  workbench(R);
  decor(R);

  coast(R, {
    extra: (G, WY) => {
      sea.dock(G, hw + 1.5, -1.5, WY);
      G.at(-hw - 1.8, 2.5, 0.2, (O) => sea.rowboat(O));
      G.at(hw + 1.6, 3.2, 0, (O) => barrel(O)); G.at(hw + 2.3, 3.8, 0.4, (O) => crate(O, 0.8));
      for (const s of [-1, 1]) railFence(G, [[s * 2.2, hd + 6], [s * (hw + 3), hd + 6]]);
    },
  });
  return R.finish();
}

function gable(R) {
  const { K, H } = R;
  sea.wheel(R, 0, H + 0.68, 0.2, 0.5);
  sea.oars(K, 3.7, H + 0.62, 0.2);
  sea.net(K, -3.6, H + 0.15, 0.22, 1.5, 0.8);
}

function lounge(R) {
  const { K, hw, hd } = R;
  // sofa under the sea window
  R.put(-hw + 0.7, 0.3, HP, 2.7, 1.1, () => {
    f.sofa(K, 2.7, 0xe8d8b8, [NAVY, WHITE, TEAL], { d: 1.1 });
    R.cloth('throw', ART.stripes(['#2a8494', '#fbf4e4', '#2a8494', '#f06a4a']), 0.8, 14, 4, (u, v) => {
      const over = u > 0.75 ? (u - 0.75) * 1.6 : u < 0.25 ? (0.25 - u) * 1.2 : 0, a = Math.PI * (1 - Math.min(1, Math.max(0, (u - 0.25) * 2)));
      return [-1.23 - Math.cos(a) * 0.19 + (u < 0.25 ? over * 0.3 : 0), 0.73 + Math.sin(a) * 0.19 - over, -0.1 + v * 0.5];
    }, { px: 192 });
  });
  // sea-chest coffee table
  R.put(-3.9, 0.5, HP, 1.3, 0.7, () => {
    K.mat(NAVY, 'wood'); K.box(0, 0.27, 0, 1.3, 0.5, 0.7, { b: 0.04 });
    K.mat(DRIFT, 'wood', F.floor); K.box(0, 0.55, 0, 1.36, 0.07, 0.76, { b: 0.02 });
    K.mat(PAL.brass, 'plain', F.metal); for (const a of [-1, 1]) for (const b of [-1, 1]) K.box(a * 0.62, 0.27, b * 0.32, 0.1, 0.52, 0.1, { b: 0.02 });
    K.box(0, 0.4, 0.36, 0.14, 0.14, 0.03, { b: 0.01 });
    f.teapot(K, -0.3, 0.585, 0, TEAL, 1, 0.4); f.mug(K, 0.05, 0.585, 0.15, CORAL);
    R.many(1, 6, 0.05, 0.72, 0.15, 0xffffff, 0.07, { a: 0.45 });
    f.bookStack(K, 0.4, 0.585, -0.08, 3, [NAVY, TEAL, CORAL, SAND], 0.9);
  });
  // aquarium
  R.put(-hw + 0.5, 3.75, HP, 2.2, 0.8, () => sea.aquarium(R, 2.2, 0.75, 1.05));
  R.round(-hw + 0.5, 2.2, 0.3, () => f.floorLamp(R, 0xffc878));
  R.onWall('l', () => {
    R.at(0, 0, 0.2, 0, () => f.pendant(R, 1.9, 3.7, 0.7, 0.6, 0xffb860, { arm: PAL.brass }));
  });
  R.round(-3.0, hd - 0.7, 0.4, () => f.plant(K, FLOWERS[3], 0.95, WHITE, 2));
}

function workbench(R) {
  const { K, hw, hd } = R;
  // chart table
  R.round(3.4, 1.6, 1.0, () => {
    f.roundTable(K, 1.0, 0.9, DRIFT);
    R.at(0, 0.905, 0, 0.3, () => R.flat('chartSea', ART.chartSea, 0, 0.004, 0, 1.3, 0.95, { px: 320 }));
    f.scroll(K, -0.2, 0.9, -0.7, 0.7, 0.2); f.scroll(K, 0.55, 0.9, 0.55, 0.6, 0.9);
    // brass compass
    K.mat(PAL.brass, 'plain', F.metal); K.cyl(0.35, 0.91, -0.15, 0.11, 0.11, 0.04, 16);
    K.mat(WHITE, 'plain'); K.cyl(0.35, 0.95, -0.15, 0.09, 0.09, 0.005, 16, { b: 0 });
    R.mover(0.35, 0.96, -0.15, (k) => { k.mat(CORAL, 'plain'); k.box(0, 0, -0.035, 0.02, 0.01, 0.07, { b: 0 }); k.mat(NAVY, 'plain'); k.box(0, 0, 0.035, 0.02, 0.01, 0.07, { b: 0 }); }, (m, t) => { m.rotation.y = Math.sin(t * 0.8) * 0.5 + Math.sin(t * 2.3) * 0.1 + R.U2.uEvent.value * t * 3; });
    f.mug(K, -0.6, 0.9, 0.45, 0xf0c040, 2);
    f.candle(R, 0.6, 0.9, -0.5, 0.18);
    R.lamp(0.6, 1.4, -0.4, 0xffb060, 2.6, 0.5);
  });
  R.put(3.5, 0.25, 0.2, 0.55, 0.55, () => f.chair(K, 0x9a6a44, TEAL));
  R.put(4.75, 2.0, -HP - 0.4, 0.55, 0.55, () => f.chair(K, 0x9a6a44, CORAL));
  // collector's shelves
  R.put(hw - 0.38, 2.4, -HP, 2.2, 0.55, () => {
    f.bookshelf(K, 2.2, 2.9, 0.5, 0x9a6a44, { base: 0.7, rows: 4, pal: [NAVY, TEAL, CORAL, 0xe0a83a, 0x4f8a5a, SAND, 0x5a7ab8], fill: (K, x0, x1, y, rh, r, i) => {
      if (r === 2) { for (let j = 0; j < 3; j++) { K.mat(DRIFT, 'wood'); K.cyl(x0 + 0.15 + j * 0.3, y, 0.05, 0.08, 0.06, 0.04, 10); f.pokeball(K, x0 + 0.15 + j * 0.3, y + 0.03, 0.05, 0.1, [0xe2453a, 0x3a78d8, 0x3a3a48, 0xf0b030, 0x8a50c0, 0x50a060][i * 3 + j]); } return true; }
      if (r === 1 && i === 0) { for (let j = 0; j < 3; j++) sci.specimen(R, x0 + 0.15 + j * 0.3, y, 0.05, 1, [0x40e0ff, 0xff70c0, 0x80ff90][j]); return true; }
      if (r === 3 && i === 1) { sea.coral(K, x0 + 0.25, y, 0, 0.8, CORAL); sea.shell(K, x0 + 0.65, y, 0.05, 1.2); return true; }
    } });
    f.globe(R, 0.6, 3.0, 0, 0.24); sea.shipModel(K, -0.5, 3.0, 0, 0.8);
  });
  // tinker bench under the porthole
  R.put(hw - 0.5, -0.25, -HP, 2.0, 0.8, () => {
    sci.desk(K, 2.0, 0.8, 0.88, 0x9a6a44, DRIFT);
    f.monitor(R, -0.45, 0.88, -0.1, 0.5, 0.38, 2, 0x60e0ff, 0xe8e0d0, 0.2);
    f.keyboard(K, -0.4, 0.88, 0.25, 0xe8e0d0);
    // half-built gadget
    K.mat(0x3a8a5a, 'plain'); K.box(0.45, 0.895, 0.05, 0.5, 0.03, 0.36, { b: 0.005 });
    for (let i = 0; i < 6; i++) { K.mat([0x3a3a48, 0xd8dce4, 0xf0c040][i % 3], 'plain', F.metal); K.box(0.3 + (i % 3) * 0.15, 0.94, -0.03 + Math.floor(i / 3) * 0.16, 0.08, 0.06 + (i % 2) * 0.04, 0.08, { b: 0.01 }); }
    K.mat(0xff5040, 'plain', F.pulse); K.ball(0.62, 0.93, 0.18, 0.025, 0.025, 0.025, 6, 4);
    sci.cable(K, [[0.3, 0.92, 0.1], [0.1, 0.9, 0.3], [-0.1, 0.9, 0.1], [-0.3, 0.95, -0.2]], CORAL, 0.012);
    f.papers(R, 0.75, 0.88, -0.15, 2);
    f.mug(K, 0.1, 0.88, -0.2, TEAL);
  });
  R.round(hw - 1.4, -0.3, 0.25, () => f.stool(K, 0x9a6a44, CORAL, 0.58));
  R.round(hw - 0.75, hd - 0.8, 0.45, () => f.plant(K, 'monstera', 1.1, TEAL, 2));
  R.put(3.6, hd - 0.6, Math.PI + 0.1, 1.2, 0.7, () => {
    f.chest(K, 1.2, 0.7, 0.65, 0xa8744a);
    sea.ropeCoil(K, 0.95, 0, 0.05, 0.3);
  });
}

function decor(R) {
  const { K, hw, hd, H } = R;
  R.onWall('b', () => {
    // pipes feeding the pods from the corners
    for (const s of [-1, 1]) {
      K.mat(0xc88050, 'plain', F.metal);
      K.tube([[s * 6.1, 0, 0.25], [s * 6.1, 3.6, 0.25], [s * 6.0, 3.9, 0.25], [s * 5.7, 4.0, 0.25], [s * 4.6, 4.0, 0.25], [s * 4.3, 3.9, 0.4], [s * 4.2, 3.8, 1.0]], 0.08, 8);
      K.mat(PAL.brass, 'plain', F.metal); for (const y of [0.8, 2.0, 3.2]) K.cyl(s * 6.1, y, 0.25, 0.12, 0.12, 0.08, 10);
      f.gauge(K, s * 6.1, 2.6, 0.32, 0.14);
    }
  });
  // spare server racks tucked behind the pods
  for (const s of [-1, 1]) R.put(s * 6.05, -hd + 0.9, -s * 0.6, 0.7, 0.6, () => {
    K.mat(0x4a5468, 'plain', F.gloss); K.box(0, 0.9, 0, 0.7, 1.8, 0.6, { b: 0.04 });
    for (let i = 0; i < 6; i++) { K.mat(0x2e3444, 'plain'); K.box(0, 0.3 + i * 0.26, 0.3, 0.56, 0.2, 0.02, { b: 0 }); f.buttons(K, -0.1, 0.3 + i * 0.26, 0.315, 4, 0.08, [0x50e080, 0x40e0ff, 0xffc040], 0.022); }
  });
  R.onWall('l', () => {
    f.picture(R, 'ship', 3.6, 3.55, 1.5, 0.95, 0xc8963e, { px: 320 });
  });
  R.onWall('r', () => {
    f.picture(R, 'blueprint', -3.5, 3.6, 1.6, 1.0, NAVY, { t: 0.06, matte: false, px: 320 });
    R.at(0, 0, 0.2, 0, () => f.pendant(R, 1.0, 3.7, 0.7, 0.6, 0xffb860, { arm: PAL.brass }));
    // glass floats in netting
    sea.floats(R, 4.3, 1.75, 0.2);
  });
  R.onWall('l', () => sea.bunting(R, [-2.4, H - 0.5, 0.3], [1.9, H - 0.5, 0.3], 0.3, 10));
  R.onWall('r', () => f.stringLights(R, [1.0, H - 0.5, 0.3], [hw - 1.3, H - 0.5, 0.3], 0.35, 12, [0xffc070, 0x80e0ff, 0xffa0c0]));
}
