import { createRoom } from '../../../../hd/rooms/cozy/room.js';
import { FUJI } from '../layout/fuji.js';
import { shoji, buildShell } from './fuji/shell.js';
import { hearth, table, shelf, beds, cabinet, memorial } from './fuji/furniture.js';
import { buildGarden } from './fuji/garden.js';
import { PAINT } from './fuji/art.js';
import { C, F, f, PI, HP, slab, zabuton, roundCushion, petBed, bowl, temari, bone, ropeToy, duck, plush, blocks, daruma, bonsai, bamboo, ikebana, crane, andon, chochin } from './fuji/props.js';

// Mr. Fuji's volunteer house: a warm tatami home at dusk.

export default {
  shell: false, doors: false,
  build({ A, D, S }) {
    // The cozy room kit brings its own sun.
    if (A.light?.sun) A.scene.remove(A.light.sun);
    const L = D.look || {};
    const R = createRoom(A, { seed: 23, H: 4.3, bg: S.bg, beamDir: L.beamDir, lit: L.lit, shaft: L.shaft, light: { background: S.bg, ...D.env }, cam: D.cam });
    const { hw, hd } = R, fu = FUJI.furniture, sp = FUJI.spots;

    // windows; left-wall x runs toward -z, right-wall x toward +z
    shoji(R, 'b', -3.5, 0.95, 2.6, 2.0, { panels: 3, open: 1, aim: [-2.2, -1.6] });
    shoji(R, 'l', 2.6, 0.95, 2.6, 2.0, { panels: 3, open: 1, aim: [-3.6, -1.2] });
    shoji(R, 'l', -2.9, 0.5, 3.0, 2.45, { panels: 3, beam: 0.85, aim: [-3.8, 3.6] });
    shoji(R, 'r', -3.6, 2.0, 2.6, 0.95, { panels: 3, beam: 0, spill: 0.5 });
    shoji(R, 'r', 4.3, 0.95, 1.8, 2.0, { panels: 2, beam: 0, spill: 0.6 });
    buildShell(R, { floor: S.floor, wall: S.wall, tatami: [-6.6, -4.4, 6.6, 4.2], posts: { b: [-5.05, 1.95, 3.95], l: [4.2, 1.0, -1.15, -4.65], r: [-1.9, -0.1, 3.15] } });

    // furniture on its footprints
    const place = (k, fn, ry = 0) => {
      const [x, z, a, b] = fu[k], side = Math.abs(Math.sin(ry)) > 0.5;
      R.at(x, 0, z, ry, () => fn(R, (side ? b : a) * 2, (side ? a : b) * 2, hd - (-z + b)));
      A.rect(x, z, a, b); R.blobs.add(x, z, a, b, 0, 0.4);
    };
    place('hearth', hearth); place('table', table); place('shelf', shelf); place('beds', beds); place('cabinet', cabinet, -HP);

    walls(R);
    floorThings(R, sp);
    buildGarden(R);
    R.finish();
  },
};

function scrollOn(R, x, y, w, h) {
  const { K } = R;
  R.art('scroll', PAINT.scroll, x, y, 0.08, w, h, { px: 384 });
  K.mat(C.woodD, 'wood');
  K.rod([x - w / 2 - 0.08, y - h / 2, 0.09], [x + w / 2 + 0.08, y - h / 2, 0.09], 0.035, 0.035, 8, { bottom: true });
  K.rod([x - w / 2, y + h / 2, 0.09], [x + w / 2, y + h / 2, 0.09], 0.02, 0.02, 6, { bottom: true });
  K.mat(0x8a6a50, 'plain'); for (const s of [-1, 1]) K.rod([x + s * w * 0.35, y + h / 2, 0.09], [x, y + h / 2 + 0.2, 0.06], 0.006, 0.006, 3);
}

function walls(R) {
  const { K } = R;
  R.onWall('b', () => {
    memorial(R, 2.95);
    // sill ornaments
    daruma(K, -4.45, 0.95, 0.06, 0.9); f.smallPlant(K, -2.55, 0.95, 0.06, 0.55, null, 0x6a7aa8);
    crane(K, -4.1, 0.99, 0.08, 0xf0a0b0, 0.3, 0.8);
    chochin(R, -5.05, 3.6, 0.95, 0.2, 0xe8a060, 0);
    chochin(R, 3.95, 3.6, 0.8, 0.2, 0xe8a060, 0);
  });
  R.onWall('l', () => {
    // alcove with a scroll between the windows
    K.mat(0xc8b090, 'plaster'); K.box(-0.08, 1.95, 0.03, 1.9, 2.1, 0.04, { b: 0 });
    K.mat(C.woodD, 'wood', F.gloss); K.box(-0.08, 0.98, 0.2, 1.95, 0.08, 0.36, { b: 0.015 });
    scrollOn(R, -0.35, 2.0, 0.72, 1.55);
    bonsai(K, 0.45, 1.02, 0.22, 0.9, 0x7a5a8a, 0xc8603a);
    chochin(R, 1.0, 3.6, 0.7, 0.3, 0xe8a060, 0.55);
    f.smallPlant(K, 3.6, 0.95, 0.06, 0.55, [0xfff6e8, 0xd8b8f0], 0xc87a5a);
    // wind chime in the open window
    R.mover(2.6, 2.95, 0.12, (k) => {
      k.mat(0x6a5a60, 'plain'); k.rod([0, 0, 0], [0, -0.75, 0], 0.004, 0.004, 3);
      k.mat(0x9ad0e8, 'plain', F.gloss); k.lathe(0, -0.42, 0, [[0.09, 0], [0.085, 0.06], [0.05, 0.11], [0, 0.12]], 12);
      k.mat(0xe86a6a, 'plain'); k.box(0, -0.68, 0, 0.07, 0.2, 0.005, { b: 0 });
    }, (m, t) => { m.rotation.z = Math.sin(t * 1.7) * 0.08 + Math.sin(t * 2.9) * 0.03; });
  });
  R.onWall('r', () => {
    // painted sliding doors of the closet
    K.mat(C.woodD, 'wood'); K.box(-1.0, 1.5, 0.08, 1.62, 2.95, 0.05, { b: 0.01 });
    R.art('fusuma', PAINT.fusuma, -1.0, 1.5, 0.11, 1.54, 2.85, { px: 384 });
    K.box(-1.0, 1.5, 0.12, 0.05, 2.9, 0.03, { b: 0 });
    K.mat(C.iron, 'plain', F.metal); for (const s of [-1, 1]) K.rod([-1.0 + s * 0.66, 1.3, 0.11], [-1.0 + s * 0.66, 1.3, 0.125], 0.05, 0.05, 10, { b: 0 });
    // volunteers' board above the chest
    f.picture(R, 'board', 1.5, 2.35, 1.8, 1.05, C.wood, { paint: PAINT.board, matte: false, t: 0.07, px: 384, z: 0.02 });
    chochin(R, 3.15, 3.6, 0.7, 0.3, 0xe89070, 0.5);
    // mobile of paper cranes over the beds
    K.mat(C.woodD, 'wood'); K.box(-2.7, 3.75, 1.1, 0.07, 0.07, 2.2, { b: 0.01 });
    R.mover(-2.7, 3.72, 2.1, (k) => {
      k.mat(0xe8e0d8, 'plain'); k.rod([0, 0, 0], [0, -0.3, 0], 0.005, 0.005, 3);
      k.mat(C.woodL, 'wood'); k.push(0, -0.3, 0, 0, HP); k.torus(0, 0, 0, 0.4, 0.015, 20, 4); k.pop();
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * PI * 2, x = Math.cos(a) * 0.4, z = Math.sin(a) * 0.4, l = 0.2 + (i % 3) * 0.15;
        k.mat(0xe8e0d8, 'plain'); k.rod([x, -0.3, z], [x, -0.3 - l, z], 0.004, 0.004, 3);
        if (i % 2) k.rod([0, -0.1, 0], [x, -0.3, z], 0.004, 0.004, 3);
        crane(k, x, -0.36 - l, z, [0xf0a0b0, 0xf6d070, 0xa8c8f0, 0xc8a8e8, 0xa8d8b0, 0xf6b890][i], -a, 1.1);
      }
    }, (m, t) => { m.rotation.y = t * 0.25; m.rotation.z = Math.sin(t * 0.8) * 0.03; });
  });
}

function floorThings(R, sp) {
  const { K, hw, hd } = R, [tx, tz, ta, tb] = FUJI.furniture.table;
  // cushions around the table and before the hearth; low enough to step over
  zabuton(K, tx - 0.1, tz - tb - 0.55, C.indigo, 0.05);
  zabuton(K, tx + 0.2, tz + tb + 0.55, C.rose, -0.08);
  zabuton(K, tx + ta + 0.55, tz + 0.1, C.sage, 0.1);
  zabuton(K, tx - ta - 0.55, tz - 0.2, C.ochre, -0.1);
  zabuton(K, sp.fuji[0], sp.fuji[1], C.plum, 0, 0.9);
  zabuton(K, 2.95, -hd + 1.05, 0x6a5a8a, 0, 0.7);

  // each resident has a cushion and a bowl nearby
  roundCushion(K, sp.cubone[0], sp.cubone[1], 0.62, 0xc89a70);
  bowl(K, sp.cubone[0] - 0.95, 0, sp.cubone[1] - 0.55, 0xc87a5a, 'food');
  bone(K, sp.cubone[0] + 0.75, 0, sp.cubone[1] + 0.55, 0.7);
  roundCushion(K, sp.psyduck[0], sp.psyduck[1], 0.55, 0x7aa0c8);
  duck(K, sp.psyduck[0] + 0.85, 0, sp.psyduck[1] + 0.3, -0.8, 1.2);
  roundCushion(K, sp.nidoran[0], sp.nidoran[1], 0.58, 0x9a88c8);
  bowl(K, sp.nidoran[0] + 0.95, 0, sp.nidoran[1] - 0.35, 0x8a78c0, 'berry');
  temari(K, sp.nidoran[0] + 0.2, 0, sp.nidoran[1] + 0.95, 0.13, 0x6a88c8, 0xf6e0a0);

  // feeding station by the chest
  const fx = 6.25, fz = 1.6;
  K.mat(C.woodL, 'wood'); slab(K, fx, 0.005, fz, 0.6, 1.7, 0.03, 0.1, 0.01);
  bowl(K, fx, 0.035, fz - 0.55, 0xd8604a, 'food', 1.15); bowl(K, fx, 0.035, fz, 0x5a88c8, 'water', 1.15); bowl(K, fx, 0.035, fz + 0.55, 0x6aa878, 'food', 1.15);

  // play mat
  const px = 2.2, pz = 1.9, pr = 1.35;
  K.mat(0xb86a5a, 'cloth'); K.cyl(px, 0.005, pz, pr, pr, 0.02, 40, { b: 0 });
  R.flat('pawmat', PAINT.pawMat, px, 0.03, pz, pr * 2, pr * 2, { round: true, px: 448 });
  blocks(K, px - 0.5, 0.03, pz - 0.4); temari(K, px + 0.55, 0.03, pz - 0.5, 0.16); ropeToy(K, px + 0.3, 0.03, pz + 0.6, 0.4);
  f.pokeball(K, px - 0.7, 0.03, pz + 0.45, 0.12, 0xe2453a, 0.5); plush(K, px + 0.75, 0.03, pz + 0.15, 0, -0.6, 1.1);
  // a ball that never quite settles
  R.mover(px - 1.75, 0.14, pz + 0.9, (k) => temari(k, 0, -0.14, 0, 0.14, 0x6aa878, 0xf6f0e0), (m, t) => { const a = Math.sin(t * 0.7) * 0.12; m.position.x = px - 1.75 + a; m.rotation.z = -a / 0.14; });

  // a quiet corner by the low window
  roundCushion(K, -5.6, 3.2, 0.5, C.sage); plush(K, -5.65, 0.13, 3.15, 1, 0.7, 1.2);
  ropeToy(K, -4.7, 0, 3.5, -0.5); f.pokeball(K, -1.2, 0, -1.6, 0.11, 0x3a78d8, 0.4);
  // spare bed and folded cushions in the front corner
  petBed(K, -4.6, 0, 4.9, 0.6, C.rose, C.cream, PI + 0.3);
  plush(K, -4.6, 0.15, 5.0, 2, 0.2, 1);
  [C.indigo, C.ochre, C.sage].forEach((c, i) => zabuton(K, -6.0, 5.1, c, i * 0.15, 0.75, i * 0.12));

  // solid extras hug the walls
  R.round(-hw + 0.6, hd - 0.65, 0.4, () => bamboo(K, 1.0));
  R.round(hw - 0.6, hd - 0.65, 0.4, () => f.plant(K, 'monstera', 0.95, 0x5a6a8a, 2));
  R.round(-hw + 0.45, 0.1, 0.3, () => andon(R, 0, 0, 0, 1.15, 0.42, 0.7, 4));
  R.round(-2.45, -hd + 0.45, 0.3, () => {
    K.mat(C.woodD, 'wood'); K.box(0, 0.3, 0, 0.5, 0.6, 0.45, { b: 0.02 }); K.box(0, 0.62, 0, 0.58, 0.05, 0.52, { b: 0.015 });
    ikebana(K, 0, 0.645, 0, 1.2, [0xe86a78, 0xfff6e8, 0xf6d060]);
  });
  // sack of feed and a broom
  R.round(hw - 0.45, 3.55, 0.32, () => {
    K.mat(0xd8c098, 'cloth'); K.lathe(0, 0, 0, [[0.26, 0, 0.7], [0.32, 0.15], [0.3, 0.45], [0.24, 0.62], [0.28, 0.7], [0.22, 0.7], [0.2, 0.6, 0.6]], 14);
    K.mat(0x9a6038, 'plain'); K.ball(0, 0.6, 0, 0.21, 0.07, 0.21, 10, 5);
    K.mat(0xc85a48, 'cloth'); K.lathe(0, 0.25, 0, [[0.322, 0], [0.315, 0.12]], 14);
    K.mat(C.woodL, 'wood'); K.rod([0.05, 0.6, 0], [0.15, 0.85, 0.1], 0.02, 0.02, 5);
  });
  // shoe rack by the door
  R.put(3.3, hd - 0.4, PI, 1.5, 0.45, () => {
    K.mat(C.wood, 'wood'); for (const y of [0.08, 0.36, 0.64]) K.box(0, y, 0, 1.5, 0.05, 0.42, { b: 0.012 });
    for (const s of [-1, 1]) K.box(s * 0.72, 0.33, 0, 0.06, 0.66, 0.42, { b: 0.012 });
    [[-0.4, 0.105, 0xc85a48], [0.35, 0.105, 0x5a6a9a], [-0.35, 0.385, 0x8aa878], [0.4, 0.385, 0xd8a050]].forEach(([x, y, c]) => {
      for (const s of [-1, 1]) { K.mat(0xd8c090, 'rope'); K.box(x + s * 0.08, y + 0.015, 0, 0.12, 0.03, 0.3, { b: 0.01 }); K.mat(c, 'cloth'); K.ball(x + s * 0.08, y + 0.05, -0.05, 0.06, 0.035, 0.08, 8, 5); }
    });
    f.wicker(K, 0.35, 0.665, 0, 0.2, 0.16, [0xf0a0b0, 0xa8c8f0, 0xf6d070]);
    f.smallPlant(K, -0.4, 0.665, 0, 0.6, null, C.celadon);
  });
  // paper umbrella in a stand
  R.round(-2.3, hd - 0.45, 0.22, () => {
    K.mat(0x6a5a50, 'clay', F.gloss); K.lathe(0, 0, 0, [[0.15, 0], [0.18, 0.3], [0.17, 0.55], [0.15, 0.55], [0.14, 0.3, 0.4]], 14);
    [[0.05, 0xc84a40, 0.12], [-0.06, 0x6a5a9a, -0.14]].forEach(([x, c, t]) => { K.push(x, 0.2, 0, 0, 0, -t); K.mat(c, 'plain'); K.lathe(0, 0.25, 0, [[0.03, 0], [0.07, 0.45], [0.04, 0.62], [0.02, 0.64]], 10); K.mat(0xc8a870, 'wood'); K.rod([0, 0.8, 0], [0, 1.05, 0], 0.015, 0.015, 5); K.pop(); });
  });
  // slippers left at the edge of the step
  for (const s of [-1, 1]) { K.mat(0x8a78b0, 'cloth', F.velvet); K.ball(1.45 + s * 0.09, 0.04, hd - 0.75, 0.07, 0.04, 0.15, 8, 5); }
}
