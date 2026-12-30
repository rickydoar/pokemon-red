import { createRoom, HP } from '../../../../hd/rooms/cozy/room.js';
import { F } from '../../../../hd/rooms/cozy/mat.js';
import { ART } from '../../../../hd/rooms/cozy/art.js';
import * as f from '../../../../hd/rooms/cozy/furn.js';
import * as sci from '../../../../hd/rooms/cozy/science.js';
import { PAL, FLOWERS } from '../../../../hd/town/parts.js';
import { barrel, crate, woodpile } from '../../../../hd/town/props.js';
import { PAINT } from './warden/art.js';
import { buildShell, finish, grounds } from './warden/shell.js';
import * as p from './warden/props.js';

// The Safari warden's lodge: a cluttered log cabin with a hearth, trophies and a storeroom to the east.

const { OAK, OAK_D, OAK_L, OLIVE, KHAKI, RUST, LEATHER, IVORY, BOOKS } = p;
const HEARTH_X = -5.4;
const CURTAIN = { col: 0x8a9a58, tex: 'gingham', band: RUST, w: 0.5 };
const JARS = [0x70d890, 0xf0a040, 0xe05a60, 0x60b0e0, 0xc080e0, 0xe8d050];

/** Work on a wall, just proud of the logs. */
const roundRug = (R, key, cols, x, z, r) => { R.K.mat(cols[0], 'cloth'); R.K.cyl(x, 0, z, r, r, 0.024, 40, { b: 0.01 }); R.flat(key, ART.roundRug(cols), x, 0.027, z, r * 2, r * 2, { round: true, px: 256 }); };
const onWall = (R, side, fn) => R.onWall(side, () => R.at(0, 0, 0.08, 0, fn));
const pic = (R, id, paint, x, y, w, h, o = {}) => f.picture(R, id, x, y, w, h, o.frame ?? OAK_D, { paint, ...o });

export default {
  shell: false, doors: false,
  build({ A, D }) {
    // the stock shell already lit the scene; the lodge brings its own sun
    A.scene.remove(A.light.sun); A.light.sun.dispose?.();
    const R = createRoom(A, {
      seed: 53, H: 4.8, beamDir: [-0.4, 0.62, -0.68], bg: 0x7a9a58,
      lit: { beam: [1.5, 0.98, 0.52], sky: [0.5, 0.45, 0.56], gnd: [0.42, 0.31, 0.28], key: [0.24, 0.19, 0.15], spill: [0.38, 0.31, 0.25] },
      cam: D.cam,
    });
    R.win('l', -0.1, 1.45, 2.8, 2.2, { panes: [4, 3], aim: [-3.6, 1.6], curtain: { ...CURTAIN, bot: 1.3 }, dapple: 0.35 });
    R.win('l', -4.5, 2.0, 1.3, 1.5, { panes: [2, 2], aim: [-4.6, 5.0], beam: 0.8 });
    buildShell(R, D.plan, () => gable(R));
    // sunlight through the storeroom's high window
    R.wins.push({ side: 'x', x: 14.2, y: 2.75, z: -3.5, tx: 1, tz: 0, hw: 0.6, hh: 0.4, w: 1.2, h: 0.8, beam: 0.8, arch: 0, round: false, panes: [2, 1], aim: [13.9, -1.0], dapple: 0.2 });

    rugs(R, D);
    study(R, D.plan.desk);
    display(R, D.plan.display);
    fireside(R);
    workbench(R);
    eastSide(R);
    entry(R);
    storeroom(R, D);
    grounds(R, D.plan, HEARTH_X);
    R.many(6, 5, 2, 0.6, R.hd + 3.5, [0xffd84a, 0xffffff, 0xff9a50], 0.09, { a: 0.3, b: 6 });
    finish(R, D.plan);
  },
};

function gable(R) {
  const { K, H } = R;
  p.tuskTrophy(K, 0, H + 0.78, 0.16, 1.15);
  p.mask(K, -1.75, H + 0.72, 0.05, 0.9, 0x4a8a78); p.mask(K, 1.75, H + 0.72, 0.05, 0.9, 0xd8a040);
  p.hornTrophy(K, -3.6, H + 0.62, 0.05, 0.8); p.hornTrophy(K, 3.6, H + 0.62, 0.05, 0.8, 0xe8c8a0);
  f.stringLights(R, [-2.8, H - 0.42, 0.3], [2.5, H - 0.42, 0.3], 0.18, 14, [0xffc070, 0xffe0a0]);
}

function rugs(R, D) {
  const { K } = R, x = 0.3, z = 1.0, w = 6.2, d = 4.2;
  K.mat(0x9a4a34, 'cloth'); K.box(x, 0.012, z, w + 0.02, 0.024, d + 0.02, { b: 0.008, skip: 'y' });
  R.flat('kilim', PAINT.kilim('#9a4a34', '#ecd8b0', '#d8a048', '#34585a'), x, 0.027, z, w, d, { px: 640 });
  K.mat(0xf0e0c0, 'cloth');
  for (const s of [-1, 1]) for (let i = 0; i < 32; i++) K.box(x + s * (w / 2 + 0.08), 0.008, z - d / 2 + 0.1 + (i * (d - 0.2)) / 31, 0.16, 0.012, 0.05, { b: 0 });
  // round rug under the Slowpoke
  const [px, pz] = D.at.pet;
  K.mat(0x6a7a40, 'cloth'); K.cyl(px - 0.3, 0, pz, 1.35, 1.35, 0.024, 40, { b: 0.01 });
  R.flat('pawRug', PAINT.pawRug, px - 0.3, 0.028, pz, 2.7, 2.7, { round: true, px: 320 });
  K.mat(0x3f6a68, 'cloth'); K.box(5.7, 0.012, 0, 3.2, 0.024, 1.5, { b: 0.008, skip: 'y' });
  R.flat('runner', ART.rug('#3f6a68', '#f0dcb0', '#d89a40', '#7a4a30'), 5.7, 0.027, 0, 3.2, 1.5, { px: 384 });
}

function study(R, [x, z, hw, hd]) {
  const { K } = R, y = 0.95;
  R.put(x, z, 0, hw * 2, hd * 2, () => {
    p.desk(K, hw * 2, hd * 2, y);
    R.at(0.1, y + 0.008, 0.05, 0.06, () => R.flat('safariS', PAINT.safari, 0, 0.004, 0, 1.25, 0.85, { px: 256 }));
    // brass compass and magnifier on the map
    K.mat(PAL.brass, 'plain', F.metal); K.cyl(0.5, y + 0.012, 0.3, 0.09, 0.09, 0.035, 14);
    K.mat(IVORY, 'plain'); K.cyl(0.5, y + 0.047, 0.3, 0.072, 0.072, 0.004, 14, { b: 0 });
    K.mat(0xc83a2a, 'plain'); K.rbox(0.5, y + 0.055, 0.3, 0.015, 0.008, 0.11, 0, 0.5, 0, { b: 0 });
    K.mat(PAL.brass, 'plain', F.metal); sci.hring(K, -0.25, y + 0.03, 0.15, 0.1, 0.015, 16, 4);
    K.mat(OAK_D, 'wood'); K.rod([-0.33, y + 0.03, 0.22], [-0.48, y + 0.03, 0.34], 0.018, 0.018, 6);
    sci.deskLamp(R, -1.15, y, -0.35, 0.3, false);
    R.lamp(-1.0, y + 0.6, 0.2, 0xffc070, 3.6, 0.8);
    f.bookStack(K, -1.75, y, -0.3, 5, BOOKS, 1.1); f.bookStack(K, -1.7, y, 0.25, 3, BOOKS);
    f.paperStack(K, 1.15, y, -0.35, 5); f.papers(R, -0.95, y, 0.3, 3);
    f.openBook(R, 1.15, y, 0.25, -0.25, OLIVE);
    p.sandwich(K, 1.8, y, 0.3);
    f.mug(K, 0.85, y, -0.45, RUST, 1); R.many(1, 5, 0.85, y + 0.15, -0.45, 0xffffff, 0.07, { a: 0.4 });
    f.globe(R, 1.8, y, -0.35, 0.22);
    p.binoculars(K, -0.55, y, -0.48, 0.4);
    f.scroll(K, 0.2, y, -0.55, 0.7, 0.1);
    // empty denture dish
    K.mat(0x8ac0d8, 'plain', F.gloss); K.lathe(-1.25, y, 0.05, [[0.08, 0], [0.12, 0.06], [0.11, 0.06], [0, 0.02]], 12);
  }, { solid: false });
  R.at(0.5, 0, z - 1.25, 0.25, () => f.sofa(K, 1.15, LEATHER, [KHAKI, RUST]));
  R.A.rect(0, z - 1.4, hw, 0.75);
  // big map of the Safari Zone behind the desk
  onWall(R, 'b', () => {
    pic(R, 'safari', PAINT.safari, -0.15, 2.85, 3.9, 2.5, { px: 640, matte: false, t: 0.12 });
    R.at(2.05, 1.75, 0.07, 0, () => R.art('lost', PAINT.lost, 0, 0, 0, 0.42, 0.55, { px: 160 }), 0, -0.12);
    K.mat(0xd83a2a, 'plain', F.gloss); K.ball(2.08, 1.98, 0.09, 0.03, 0.03, 0.03, 6, 4);
    R.at(0, 0, 0.12, 0, () => { f.sconce(R, -2.9, 2.7, 0xffc070, false); f.sconce(R, 2.6, 2.7, 0xffc070, false); });
  });
  R.lamp(0, 3.2, -4.8, 0xffd0a0, 4.5, 0.45);
  R.round(-2.75, -5.95, 0.32, () => p.scrollBin(K));
}

function display(R, [x, z, hw, hd]) {
  const { K } = R;
  R.put(x, z, 0, hw * 2, hd * 2, () => {
    const c = p.curio(R, hw * 2 - 0.1, hd * 2 - 0.1, (x0, x1, y, r, i) => {
      const cx = (x0 + x1) / 2, row = (n, fn) => { for (let j = 0; j < n; j++) fn(x0 + ((j + 0.5) * (x1 - x0)) / n, j); };
      const key = r * 3 + i;
      if (key === 0) row(3, (px, j) => p.specimenJar(R, px, y, 0.05, 1.15 + (j % 2) * 0.3, [0, 1, 3][j], JARS[j]));
      else if (key === 1) p.shedSkin(K, cx, y, 0.05, 1.25);
      else if (key === 2) { p.crackedEgg(K, cx - 0.12, y, 0.05, 1.3); sci.egg(K, cx + 0.28, y, -0.12, 0.8, 0xf4c0b8, 0xe8a0a0); }
      else if (key === 3) { p.ammonite(K, cx - 0.18, y, 0, 0.2); p.cup(K, cx + 0.25, y, 0.05, 1.1); }
      else if (key === 4) p.forbiddenJar(R, cx, y, 0.08);
      else if (key === 5) row(3, (px, j) => { K.mat(OAK_L, 'wood'); K.cyl(px, y, 0.05, 0.1, 0.08, 0.06, 10); p.safariBall(K, px, y + 0.05, 0.05, 0.12, (j - 1) * 0.4); });
      else if (key === 6) f.bookRow(K, x0, x1, y, 0, 0.5, 0.35, BOOKS);
      else if (key === 7) { p.cup(K, cx, y, 0, 1.4); p.cup(K, cx - 0.3, y, 0.05, 0.9, 0xc8ccd4); p.cup(K, cx + 0.3, y, 0.05, 0.9, 0xc88050); }
      else row(3, (px, j) => p.specimenJar(R, px, y, 0.05, 1.3 - (j % 2) * 0.2, [2, 4, 0][j], JARS[3 + j]));
    });
    // ledge in front
    p.pithHelmet(K, -1.05, 0.85, c.ledge - 0.05, 0.8, 0.3);
    f.smallPlant(K, 1.35, 0.85, c.ledge + 0.05, 0.5, null, OLIVE);
    f.bookStack(K, 0.3, 0.85, c.ledge + 0.05, 2, BOOKS, 0.7);
    p.specimenJar(R, -0.55, 0.85, c.ledge, 0.8, 1, 0xe05a60);
    f.smallPlant(K, -1.45, c.top, c.z, 0.6, null, RUST); f.vine(K, -1.45, c.top, c.z + 0.4, 0.9, 3);
    R.lamp(0, 2.4, 1.2, 0xffd8a0, 3.8, 0.6);
  }, { solid: false });
  onWall(R, 'b', () => {
    pic(R, 'sk1', PAINT.sketch(1), 3.55, 3.95, 0.7, 0.55, { px: 160, t: 0.06 });
    pic(R, 'sk5', PAINT.sketch(5), 5.65, 3.95, 0.7, 0.55, { px: 160, t: 0.06 });
    p.hornTrophy(K, 7.1, 3.75, 0, 0.75, 0xf0e0c0);
  });
  // the ladder nobody asked for
  R.put(7.1, -R.hd + 0.7, 0.1, 0.7, 0.6, () => { K.push(0, 0, 0.15); p.ladder(K, 3.0); K.pop(); });
  R.round(2.62, -5.6, 0.3, () => p.snakePlant(K, 0.85));
}

function fireside(R) {
  const { K, hw, hd, H } = R;
  R.put(HEARTH_X, -hd + 0.5, 0, 2.8, 0.9, () => {
    p.hearth(R, H);
    p.bullTrophy(K, 0, 3.05, 0.28, 1.25);
    f.candle(R, -1.35, 1.92, 0.45, 0.24); f.candle(R, -1.18, 1.92, 0.52, 0.15);
    p.cup(K, 1.3, 1.92, 0.45, 1.1);
    pic(R, 'sk3', PAINT.sketch(3), 0.95, 2.14, 0.32, 0.38, { z: 0.35, t: 0.04, px: 128, frame: PAL.brass });
    for (const s of [-1, 1]) f.vine(K, s * 0.8, 1.72, 0.68, 0.35, 2);
  });
  R.A.rect(HEARTH_X, -hd + 0.8, 1.6, 0.8);
  // firewood and tools
  R.put(-7.5, -hd + 0.75, HP, 1.0, 0.7, () => woodpile(K, 1.0));
  R.round(-3.55, -5.9, 0.2, () => {
    K.mat(PAL.iron, 'plain', F.metal); K.cyl(0, 0, 0, 0.18, 0.16, 0.04, 10); K.rod([0, 0, 0], [0, 0.9, 0], 0.02, 0.02, 5);
    for (let i = 0; i < 3; i++) { const a = i * 2.1; K.rod([Math.cos(a) * 0.1, 0.1, Math.sin(a) * 0.1], [Math.cos(a) * 0.06, 0.85, Math.sin(a) * 0.06], 0.012, 0.012, 4); }
  });
  // reading nook on the west wall
  R.put(-hw + 0.75, -3.6, HP + 0.25, 1.2, 1.05, () => f.sofa(K, 1.25, 0x3f7a78, [0xe0a040, IVORY]));
  R.round(-hw + 0.5, -2.4, 0.36, () => { f.roundTable(K, 0.4, 0.68, OAK); f.tableLamp(R, -0.05, 0.68, -0.05, 0xffc878, RUST, 1); f.mug(K, 0.2, 0.68, 0.15, IVORY); });
  // low reading table with the warden's tea
  R.round(-5.6, -1.6, 0.45, () => {
    f.roundTable(K, 0.5, 0.55, OAK); f.teapot(K, -0.12, 0.55, 0, 0x3f8a88, 1, 0.5); f.mug(K, 0.2, 0.55, 0.15, IVORY); f.bookStack(K, 0.15, 0.55, -0.2, 2, BOOKS, 0.7);
    R.many(1, 5, 0.1, 0.8, -0.1, 0xffffff, 0.08, { a: 0.45 });
  });
  // food bowls for the Slowpoke
  for (const [dx, c] of [[0, RUST], [0.42, OLIVE]]) { K.mat(c, 'plain', F.gloss); K.lathe(-4.9 + dx, 0, -4.55, [[0.17, 0], [0.13, 0.11], [0.11, 0.11], [0, 0.08]], 14); }
  K.mat(0xa8683a, 'plain'); K.ball(-4.9, 0.09, -4.55, 0.1, 0.04, 0.1, 8, 4);
  K.mat(0x70b0e0, 'plain', F.gloss); K.cyl(-4.48, 0.08, -4.55, 0.1, 0.1, 0.01, 10, { b: 0 });
  onWall(R, 'l', () => {
    pic(R, 'savanna', PAINT.savanna, 3.9, 2.75, 1.9, 1.25, { px: 320, frame: 0xc8963e });
    p.hangingPlant(K, 5.6, 3.9, 0.6);
  });
}

function workbench(R) {
  const { K, hw } = R;
  // the assistant's bench under the big window
  R.put(-hw + 0.55, 0.1, HP, 3.0, 0.9, () => {
    f.table(K, 3.0, 0.9, 0.92, OAK, { r: 0.05, leg: 0.07 });
    K.mat(OAK_D, 'wood'); K.box(0, 0.25, 0, 2.6, 0.05, 0.6, { b: 0.01 });
    f.wicker(K, -0.8, 0.28, 0, 0.25, 0.28, [KHAKI, RUST]); f.bookStack(K, 0.2, 0.28, 0, 4, BOOKS); f.paperStack(K, 0.9, 0.28, 0, 6);
    const y = 0.92;
    sci.microscope(K, -0.5, y, -0.1, 0.3);
    for (let i = 0; i < 4; i++) p.specimenJar(R, 0.45 + i * 0.28, y, -0.25, 0.9 + (i % 2) * 0.3, [0, 3, 2, 1][i], JARS[i + 1]);
    f.openBook(R, 0.15, y, 0.15, 0.15, RUST);
    f.monitor(R, -1.1, y, -0.05, 0.5, 0.36, 3, 0x80e090, 0xc8b890, 0.25);
    sci.testTubes(K, 0.95, y, 0.2, -0.2);
    f.papers(R, -0.55, y, 0.25, 2);
    f.mug(K, 0.6, y, 0.3, 0x4f8a78);
  });
  R.round(-hw + 1.45, 0.5, 0.25, () => f.stool(K, OAK, RUST, 0.6));
  // terrarium
  R.put(-hw + 0.55, 3.4, HP, 1.9, 0.85, () => sci.terrarium(R, 1.9, 0.85, 0.85, OAK));
  onWall(R, 'l', () => {
    for (const [x, fl] of [[-0.9, FLOWERS[1]], [0.1, null], [0.8, FLOWERS[0]]]) f.smallPlant(K, x, 1.45, 0.05, 0.45, fl, OLIVE);
    pic(R, 'butterflies', PAINT.butterflies, -3.25, 3.4, 0.9, 0.65, { px: 192, t: 0.06 });
    p.hangingPlant(K, -2.4, 3.9, 0.6);
    f.pendant(R, 2.4, 3.9, 0.8, 0.5, 0xffb860, { light: false });
  });
}

function eastSide(R) {
  const { K, hw } = R;
  // field library north of the doorway
  R.put(hw - 0.42, -3.6, -HP, 2.4, 0.55, () => {
    f.bookshelf(K, 2.4, 2.5, 0.5, OAK_D, { base: 0.6, rows: 3, pal: BOOKS, fill: (K, x0, x1, y, rh, r, i) => {
      if (r === 1 && i === 0) { for (let j = 0; j < 3; j++) p.specimenJar(R, x0 + 0.17 + j * 0.32, y, 0.05, 1.05, [1, 0, 4][j], JARS[(j + 2) % 6]); return true; }
      if (r === 2 && i === 1) { f.bookRow(K, x0, x1 - 0.4, y, 0.03, rh - 0.12, 0.3, BOOKS); p.cup(K, x1 - 0.18, y, 0.03, 1.1); return true; }
    } });
    p.pithHelmet(K, -0.6, 2.6, 0, 1, 0.4); f.bookStack(K, 0.1, 2.6, 0, 3, BOOKS); f.smallPlant(K, 0.8, 2.6, 0, 0.8, null, RUST); f.vine(K, 0.85, 2.62, 0.3, 0.8);
  });
  onWall(R, 'r', () => {
    p.fishTrophy(K, -3.6, 3.75, 0, 1.1);
    R.at(0, 0, 0.1, 0, () => f.sconce(R, -2.05, 2.4, 0xffc070, true));
  });
  // expedition table in the south-east
  roundRug(R, 'nook', ['#3f6a68', '#e8d0a0', '#c8783a', '#e8d0a0'], 5.0, 3.5, 1.75);
  R.round(4.9, 3.6, 1.0, () => {
    f.roundTable(K, 1.0, 0.9, OAK_L);
    R.at(0, 0.905, 0, -0.3, () => R.flat('topo', PAINT.topo, 0, 0.004, 0, 1.3, 0.95, { px: 256 }));
    // little route markers
    [[-0.3, -0.1, 0xd83a2a], [0.1, 0.15, 0x3a78d8], [0.35, -0.2, 0xd83a2a], [-0.1, -0.3, 0xe0a040]].forEach(([x, z, c]) => { K.mat(c, 'plain', F.gloss); K.cyl(x, 0.91, z, 0.035, 0.015, 0.1, 8); K.ball(x, 1.02, z, 0.03, 0.03, 0.03, 6, 4); });
    f.scroll(K, -0.1, 0.9, -0.68, 0.7, 0.2); f.scroll(K, 0.6, 0.9, 0.5, 0.6, 0.9);
    p.oilLamp(R, 0.62, 0.9, -0.4, 0.6);
    p.binoculars(K, -0.6, 0.9, 0.45, 0.8);
    p.safariBall(K, 0.15, 0.9, 0.72, 0.09, 0.3);
  });
  R.put(6.3, 3.3, -HP - 0.3, 0.6, 0.6, () => p.campChair(K, OLIVE));
  R.put(4.6, 2.2, 0.2, 0.6, 0.6, () => p.campChair(K, RUST));
}

function entry(R) {
  const { K, hw, hd } = R;
  R.round(-hw + 0.75, hd - 0.85, 0.45, () => f.plant(K, 'monstera', 1.2, RUST, 2));
  R.round(hw - 0.75, hd - 0.8, 0.45, () => f.plant(K, 'ficus', 1.25, 0x4f8a78, 2));
  // gear chest and packs
  R.put(-4.3, hd - 0.6, Math.PI, 1.5, 0.75, () => {
    f.chest(K, 1.5, 0.7, 0.7, OAK);
    p.pithHelmet(K, 0.35, 0.68, 0, 0.9, 2.5);
    p.coil(K, -0.4, 0.68, 0, 0.22);
  });
  R.round(-5.6, hd - 0.6, 0.35, () => p.backpack(K, OLIVE), { ry: 2.6 });
  R.round(-2.9, hd - 0.55, 0.3, () => p.backpack(K, 0xb8783a), { ry: -2.4 });
  p.boots(K, -2.2, hd - 1.3, 0.6);
  R.round(2.9, hd - 0.55, 0.35, () => p.snakePlant(K, 1.0));
  // crate of safari balls
  R.put(6.6, hd - 0.6, 0.1, 1.0, 0.7, () => {
    K.mat(OAK_L, 'planks'); K.box(0, 0.25, 0, 1.0, 0.5, 0.7, { b: 0.02 });
    K.mat(OAK_D, 'wood'); for (const s of [-1, 1]) K.box(s * 0.45, 0.25, 0, 0.1, 0.52, 0.72, { b: 0.01 });
    for (let i = 0; i < 6; i++) p.safariBall(K, -0.28 + (i % 3) * 0.28, 0.46, i < 3 ? -0.15 : 0.15, 0.13, i);
  });
  // supplies by the low wall
  R.put(7.4, 4.3, 0.2, 0.8, 0.8, () => { crate(K, 0.75); p.oilLamp(R, 0.1, 0.75, 0, 0); f.bookStack(K, -0.15, 0.75, 0.1, 2, BOOKS, 0.7); });
  // clutter in the south-west: a field easel and spare books
  roundRug(R, 'nook2', ['#c8783a', '#e8d0a0', '#6a7a40', '#e8d0a0'], -4.4, 4.1, 1.2);
  R.put(-4.6, 4.0, 0.5, 0.8, 0.6, () => {
    K.mat(OAK_L, 'wood'); for (const s of [-1, 1]) K.beam([s * 0.38, 0, 0.15], [s * 0.08, 1.9, -0.1], 0.05); K.beam([0, 0, -0.55], [0, 1.7, -0.1], 0.05);
    K.box(0, 0.85, 0.08, 0.9, 0.05, 0.12, { b: 0.01 });
    R.at(0, 1.25, 0.06, 0, () => { K.mat(IVORY, 'plain'); K.box(0, 0, -0.02, 0.95, 0.75, 0.03, { b: 0.005 }); R.art('cork', ART.cork, 0, 0, 0, 0.9, 0.7, { px: 192 }); }, -0.13);
  });
  R.round(-3.6, 4.5, 0.25, () => { f.bookStack(K, 0, 0, 0, 6, BOOKS, 1.1); f.paperStack(K, 0.05, 0, -0.5, 5); });
  R.round(-5.9, 3.6, 0.3, () => { f.wicker(K, 0, 0, 0, 0.32, 0.35, [RUST, 0x3f8a88, 0xe0a040]); });
}

function storeroom(R, D) {
  const { K, A } = R, [sx, , sw, sd] = D.plan.store, X0 = sx - sw, X1 = sx + sw, Z0 = -sd, Z1 = sd;
  const [fx, fz] = D.finds[0]?.at ?? [14, -1];
  // worn mat where the find lies
  roundRug(R, 'storeRug', ['#a88a60', '#8a6a48', '#c8b088', '#7a6a48'], fx, fz, 0.95);

  // back wall: shelving, crates, high window
  R.at(0, 0, Z0 + 0.08, 0, () => {
    K.mat(OAK_D, 'wood'); K.box(14.2, 2.75, 0.03, 1.4, 1.0, 0.08, { b: 0.02 });
    K.mat(0xc8a878, 'plain', F.lamp); K.box(14.2, 2.75, 0.075, 1.2, 0.8, 0.01, { b: 0 });
    K.mat(OAK_D, 'wood'); K.box(14.2, 2.75, 0.09, 0.05, 0.8, 0.03, { b: 0 });
    R.glow(14.2, 2.75, 0.3, 0xffd8a0, 0.9, 0.12);
    f.pendant(R, 13.1, 3.3, 0.7, 0.4, 0xffb860, { r: 5.5, k: 0.9 });
    pic(R, 'map', ART.map, 15.35, 2.6, 0.8, 0.62, { px: 192, t: 0.05, matte: false });
    f.wallShelf(K, 14.2, 1.75, 1.3, OAK);
    for (let i = 0; i < 4; i++) p.specimenJar(R, 13.75 + i * 0.3, 1.78, 0.16, 0.9 + (i % 2) * 0.25, [0, 1, 3, 4][i], JARS[i + 1]);
  });
  R.put(11.6, Z0 + 0.4, 0, 2.4, 0.6, () => {
    f.bookshelf(K, 2.4, 2.7, 0.55, OAK, { rows: 4, pal: BOOKS, fill: (K, x0, x1, y, rh, r, i) => {
      const n = 3, at = (j) => x0 + ((j + 0.5) * (x1 - x0)) / n;
      if ((r + i) % 4 === 0) for (let j = 0; j < n; j++) f.jar(K, at(j), y, 0.05, 1.3, JARS[(j + r) % 6]);
      else if ((r + i) % 4 === 1) for (let j = 0; j < n; j++) p.safariBall(K, at(j), y, 0.08, 0.13, j);
      else if ((r + i) % 4 === 2) { for (let j = 0; j < 2; j++) { K.mat(j ? KHAKI : 0xb08a60, 'cloth'); K.box(x0 + 0.25 + j * 0.5, y + 0.17, 0, 0.42, 0.34, 0.4, { b: 0.02 }); K.mat(IVORY, 'plain'); K.box(x0 + 0.25 + j * 0.5, y + 0.2, 0.205, 0.16, 0.08, 0.01, { b: 0 }); } }
      else for (let j = 0; j < 4; j++) f.bottle(K, x0 + 0.12 + j * 0.25, y, 0.05, 1.2, JARS[(j + i) % 6]);
      return true;
    } });
  });
  const stack = (x, z, s, ry, top) => R.put(x, z, ry, s, s, () => { crate(K, s); if (top) { K.push(0.05, s, 0, 0.4); crate(K, top); K.pop(); } });
  stack(15.35, Z0 + 0.6, 0.95, 0.1, 0.65);
  stack(13.4, Z0 + 0.5, 0.75, -0.15);
  R.put(14.3, Z0 + 0.45, 0, 0.8, 0.6, () => { f.chest(K, 0.8, 0.55, 0.55, 0x4f6a58); p.pithHelmet(K, 0, 0.54, 0, 0.8, 0.4); });
  R.at(13.4, 0.75, Z0 + 0.5, 0, () => { p.specimenJar(R, -0.12, 0, 0, 1.1, 2); f.bookStack(K, 0.15, 0, 0.05, 2, BOOKS, 0.7); });
  R.round(15.45, -1.6, 0.38, () => barrel(K));
  R.round(15.5, -0.75, 0.36, () => barrel(K, 0.9));
  // feed sacks and a rolled tent along the south and east
  R.put(15.3, 1.3, -HP, 1.6, 0.8, () => { p.sack(K, -0.4, 0, 0, 1.1); p.sack(K, 0.35, 0, 0.05, 1); p.sack(K, 0, 0.55, -0.05, 0.85, 0xb89868); });
  stack(15.4, 2.85, 0.85, 0.3);
  R.put(12.9, Z1 - 0.45, 0, 1.8, 0.6, () => {
    K.mat(OLIVE, 'cloth'); K.rod([-0.85, 0.25, 0], [0.85, 0.25, 0], 0.25, 0.25, 14, { bottom: true });
    K.mat(RUST, 'cloth'); K.rod([-0.6, 0.62, -0.05], [0.5, 0.62, -0.05], 0.15, 0.15, 12, { bottom: true });
    K.mat(LEATHER, 'plain'); for (const x of [-0.45, 0.4]) K.rod([x, 0.25, 0], [x + 0.06, 0.25, 0], 0.26, 0.26, 14, { b: 0 });
  });
  R.round(11.0, Z1 - 0.6, 0.4, () => p.backpack(K, 0x8a5a40), { ry: 2.8 });
  R.round(11.75, Z1 - 0.45, 0.3, () => { p.sack(K, 0, 0, 0, 0.9, 0xa8b088); });
  R.put(12.6, 1.95, 0.3, 0.6, 0.6, () => { crate(K, 0.55, 0xa87848); for (let i = 0; i < 3; i++) p.safariBall(K, -0.13 + (i % 2) * 0.26, 0.55, i < 2 ? 0.1 : -0.12, 0.11, i); });
  K.mat(0x8a6a48, 'cloth'); K.box(9.1, 0.012, 0, 2.3, 0.024, 2.2, { b: 0.008, skip: 'y' });
  R.flat('storeRun', ART.stripes(['#8a6a48', '#a88a60', '#7a5a40', '#a88a60']), 9.1, 0.027, 0, 2.3, 2.2, { px: 128 });
  // scuffs where the boulder was dragged
  for (let i = 0; i < 6; i++) { K.mat(0x8a8478, 'stone'); K.ball(8.6 + i * 0.5 + K.rnd(-0.1, 0.1), 0.02, (i % 2 ? 1 : -1) * 1.45, 0.08, 0.05, 0.07, 6, 4); }
  R.round(X0 + 0.45, Z0 + 1.15, 0.3, () => p.scrollBin(K));
  p.coil(K, 14.3, 0, Z1 - 0.5, 0.28);
  R.at(X1 - 0.08, 0, 0, -HP, () => {
    pic(R, 'guide', PAINT.guide, 0.8, 2.4, 1.5, 1.1, { px: 256, t: 0.06, matte: false });
    p.hornTrophy(K, -1.8, 2.5, 0, 0.9);
    p.hanging(R, 'hang', ART.stripes(['#b85a34', '#e8d0a0', '#3f6a68', '#e0a040']), -0.75, 3.0, 0.6, 1.1);
    K.push(2.3, 0, 0.2, 0, -0.12); p.bugNet(K); K.pop();
  });
  A.rect(X1 - 0.2, 2.3, 0.2, 0.3);
  R.lamp(sx + 0.5, 2.2, 1.5, 0xffc890, 5, 0.5);
  R.many(4, 8, fx, 0.3, fz, 0xffe0a0, 0.025, { a: 1.6, b: 0.8, k: 1.5 });
}
