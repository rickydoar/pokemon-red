import { mul, curve, archPts, chamferRect } from '../../../../hd/town/kit.js';
import { PAL, FLOWERS, bush } from '../../../../hd/town/parts.js';
import { F as FX } from '../../../../hd/rooms/cozy/mat.js';
import { ART } from '../../../../hd/rooms/cozy/art.js';
import * as f from '../../../../hd/rooms/cozy/furn.js';
import * as sci from '../../../../hd/rooms/cozy/science.js';
import { particles, wave, setA } from '../../../../hd/rooms/civic/fx.js';
import { smooth } from '../../../../core.js';
import { F, has } from '../layout/common.js';
import { ROOMS, AT } from '../layout/mansion.js';
import { showWhen } from './common.js';
import { HP, count, cozyRoom, finishRoom, dress, along, planks, parquet, tileFloor, tallWall, lowWall, wainscot, newel, cutaway, flourish, unshaded } from './home-kit.js';
import { PAINT } from './home-art.js';
import * as m from './home-furn.js';
import { plinth, roofStrip, grounds, stack } from './home-garden.js';

// Celadon Mansion: a panelled front hall, the developers' studio to the west and a glass conservatory behind.

const H = 4.6, LOW = 1.15;
const { MAHOG, GILT, IVORY, WINE, SAGE, MUSTARD, ROSE, CHINA } = m;
const HALL = { wall: 0xb4b48e, wallFx: FX.paper, wain: 0x8e5a3c, wainH: LOW, trim: 0x6a3e2c, crown: 0xf0e2c8, cap: 0x7a4a34, gilt: GILT, dentil: true, outer: 0xeadcc0 };
const DEN = { wall: 0xa8c0b0, wallFx: FX.paper, wain: 0xb07a50, wainH: LOW, trim: 0x7a4e36, crown: 0xf0e2c8, cap: 0x7a4a34, outer: 0xeadcc0 };
const SUN = { wall: 0xf6eedc, wallFx: 0, wain: 0x8ab49a, wainH: 0.9, trim: 0xf8f2e4, crown: 0xf8f2e4, cap: 0x6a9a80, winTrim: 0xfffaf0, outer: 0xf4ecdc };
const DRAPE = { col: 0x9a3a44, valance: 0x8a3440, band: 0xe8b850, w: 0.75 };
const SHEER = { col: 0xfbe8c8, band: 0x8ab49a, w: 0.6, bot: 0.3 };

export default { shell: false, doors: false, build };

function build(ctx) {
  const { A, D } = ctx;
  const R = cozyRoom(A, D.box, {
    seed: 41, H, beamDir: [-0.3, 0.62, -0.72], shaft: 0.9,
    lit: { beam: [1.45, 1.0, 0.55], sky: [0.52, 0.47, 0.58], gnd: [0.4, 0.3, 0.3], key: [0.24, 0.19, 0.15], spill: [0.36, 0.3, 0.25] },
    light: { far: 50 },
  });
  const door = Object.values(D.portals)[0];
  shell(R, door);
  const fx = {};
  for (const s of D.solids) {
    (DRESS[s.kind] || DRESS.shelf)(R, s, fx, ctx);
  }
  hall(R, door); studio(R); conservatory(R, ctx);
  events(R, fx);
  const foot = [[-8.5, -6.5, 8.5, 8.5], [-20.5, -4.5, -8, 6.5], [-1.5, -19.5, 11.5, -9], [2.5, -9.5, 7.5, -6]];
  plinth(R.O, foot);
  roofStrip(R.O, -20.4, -9.6, -4.3, H, 1.5, 2.2);
  roofStrip(R.O, -8.4, -1.8, -6.3, H, 1.2, 1.6);
  stack(R.O, -3.6, -7.5, -0.6, H + 2.4);
  grounds(R, foot, [door.x, 8.5]);
  R.many(6, 6, 0, 0.6, 12, [0xffd84a, 0xffffff, 0xff9ac0], 0.1, { a: 0.3, b: 6 });
  finishRoom(R, { ...D.cam, pitch: 0.7, dist: 12.5, minPitch: 0.55 });
}

// ---------------------------------------------------------------- shell
const inBack = (x, z) => z < -5.2 && x > -3;

function shell(R, door) {
  const { S: K } = R;
  parquet(K, ROOMS.hall, 0xb07448, 0xa06840);
  planks(K, ROOMS.studio, 0xc08c5c);
  planks(K, [-10, -1, -8, 2.5], 0xb07c50);
  planks(K, [3, -9.5, 7, -6], 0xb07c50, true);
  tileFloor(K, ROOMS.back, 0xeee0c4, 0xd8b898, 1.0);

  // ---- hall: the hearth wall stands full height; the stretch in front of the conservatory sinks away
  along(R, -8, -6, -1, -6, (len) => {
    tallWall(R, len, H, HALL, [], { ext: 0.5 });
    m.portrait(R, 0, -2.1, 2.75, 1.1, 1.45, { light: true, px: 320 });
  });
  const east = (fn) => along(R, -1, -6, 3, -6, fn), stub = (fn) => along(R, 7, -6, 8, -6, fn);
  east((len) => lowWall(R, len, LOW, 0.4, HALL));
  stub((len) => lowWall(R, len, LOW, 0.4, HALL));
  cutaway(R, LOW, inBack, () => {
    east((len) => { tallWall(R, len, H, HALL, [], { y0: LOW, inner: true }); R.at(-0.05, 0, 0.35, 0, () => m.chinaHutch(R, 2.9, 0.7)); });
    stub((len) => tallWall(R, len, H, HALL, [], { y0: LOW, inner: true }));
    // arch over the corridor mouth
    R.at(5, 0, -6.2, 0, () => {
      const S = R.S, w = 4, top = 3.7, rise = 0.9;
      S.mat(HALL.wall, 'plaster', FX.paper);
      const pts = [[-w / 2, H], [w / 2, H]];
      for (let i = 0; i <= 12; i++) { const a = (i / 12) * Math.PI; pts.push([Math.cos(a) * w / 2, top - rise + Math.sin(a) * rise]); }
      S.extrude(pts, -0.2, 0.2, { b: 0 });
      S.mat(HALL.trim, 'wood');
      S.sweep(Array.from({ length: 13 }, (_, i) => { const a = (i / 12) * Math.PI; return [Math.cos(a) * w / 2, top - rise + Math.sin(a) * rise, 0]; }), chamferRect(0.16, 0.52, 0.03), { up: [0, 0, 1] });
      S.mat(HALL.crown, 'wood'); S.box(0, H - 0.14, 0.3, w, 0.28, 0.2);
      S.mat(HALL.cap, 'wood'); S.box(0, H + 0.06, -0.1, w, 0.14, 0.7, { b: 0.04 });
      S.mat(GILT, 'plain', FX.metal); S.extrude([[-0.14, top - 0.12], [0.14, top - 0.12], [0.2, top + 0.3], [-0.2, top + 0.3]], 0.2, 0.34);
      for (const s of [-1, 1]) { S.mat(HALL.trim, 'wood'); S.box(s * 2.05, (LOW + 2.9) / 2, 0, 0.3, 2.9 - LOW, 0.56); }
    });
  });
  for (const x of [2.9, 7.1]) newel(K, x, -6.2, LOW + 0.1, HALL.trim, 0.42);

  along(R, 8, -6, 8, 5, (len) => {
    // local x runs south; centre at z = -0.5
    tallWall(R, len, H, HALL, [
      { lx: -0.6, y0: 1.4, w: 2.2, h: 2.5, arch: 0.6, panes: [3, 3], beam: 0.8, aim: [3.6, 0.6], curtain: DRAPE },
    ]);
    m.gilded(R, 'manor', PAINT.manor, -3.9, 3.0, 1.9, 1.25, { px: 384, light: true });
    m.portrait(R, 1, 2.3, 2.8, 1.05, 1.4, { light: true, px: 288 });
    m.oval(R, 2, 3.75, 3.15, 0.7, 0.9); m.oval(R, 3, 3.75, 2.0, 0.6, 0.75);
    m.portrait(R, 5, 4.85, 2.75, 0.75, 1.0, { px: 224, t: 0.1 });
    for (const x of [-2.45, 1.25]) f.sconce(R, x, 2.7);
  });
  along(R, 8, 5, 8, 8, (len) => lowWall(R, len, 0.9, 0.4, HALL));
  K.mat(HALL.trim, 'wood'); K.box(8.15, H / 2, 5, 0.6, H + 0.02, 0.4, { skip: 'y' }); K.box(8.1, H / 2, -6.1, 0.5, H, 0.5, { skip: 'y' }); K.box(-8.1, H / 2, -6.1, 0.5, H, 0.5, { skip: 'y' });
  K.box(-1.05, H / 2, -6.2, 0.3, H + 0.05, 0.6, { skip: 'y' });

  // front of the hall
  for (const s of [-1, 1]) {
    const a = door.x + s * 1.8, b = s * 8.4;
    along(R, s > 0 ? b : a, 8, s > 0 ? a : b, 8, (len) => lowWall(R, len, 0.45, 0.35, HALL));
    newel(K, a, 8.18, 0.95, HALL.trim);
  }
  K.mat(HALL.trim, 'wood'); K.box(door.x, -0.03, 8.25, 3.4, 0.08, 0.6, { b: 0.02 });

  // ---- thick low partitions between hall and studio
  partition(R, -10, -4, -8, -1); partition(R, -10, 2.5, -8, 6);
  along(R, -8, -4, -8, -6, (len) => tallWall(R, len, H, HALL, []));
  along(R, -8, 8, -8, 6, (len) => lowWall(R, len, 0.9, 0.4, HALL));
  for (const z of [-1.1, 2.6]) for (const x of [-9.85, -8.15]) newel(K, x, z, LOW + 0.15, HALL.trim);
  K.mat(HALL.trim, 'wood'); K.box(-8.2, H / 2, -4.1, 0.6, H + 0.02, 0.4, { skip: 'y' });

  // ---- studio
  along(R, -20, -4, -10, -4, (len) => tallWall(R, len, H, DEN, [], { ext: 0.8 }));
  along(R, -20, 6, -20, -4, (len) => {
    // local x runs north; centre z = 1
    tallWall(R, len, H, DEN, [{ lx: 3.6, y0: 1.5, w: 1.6, h: 2.2, panes: [2, 3], beam: 0.8, aim: [-16.5, -1.2], curtain: { col: 0xd88a50, w: 0.5, bot: 1.3 } }]);
  });
  along(R, -10, 6, -20.4, 6, (len) => lowWall(R, len, 0.45, 0.35, DEN));
  K.mat(DEN.trim, 'wood'); K.box(-20.15, H / 2, 6, 0.6, H + 0.02, 0.4, { skip: 'y' }); K.box(-20, H / 2, -4, 0.6, H, 0.6, { skip: 'y' }); K.box(-10, H / 2, -4.15, 0.4, H + 0.02, 0.6, { skip: 'y' });

  // ---- corridor
  along(R, 3, -6.4, 3, -9.5, (len) => lowWall(R, len, LOW, 0.4, HALL));
  along(R, 7, -9.5, 7, -6.4, (len) => lowWall(R, len, LOW, 0.4, HALL));
  // a little light well between hall and conservatory
  K.mat(0x6a9a50, 'leaf'); K.box(0.6, -0.4, -7.8, 4.2, 0.6, 2.8, { b: 0 });
  for (let i = 0; i < 7; i++) bush(K, -0.9 + (i % 4) * 0.95, 0.2, -8.5 + Math.floor(i / 4) * 1.2 + (i % 2) * 0.2, 0.55, { flowers: FLOWERS[i % 4], nf: count(8, 4), n: 3 });

  // ---- conservatory
  const glass = (lx, w = 1.7, o = {}) => ({ lx, y0: 1.05, w, h: 3.0, arch: 0.7, panes: [2, 4], beam: 0, ...o });
  along(R, -1, -19, 11, -19, (len) => {
    const wx = AT.window[0] - 5;
    tallWall(R, len, H, SUN, [
      { lx: wx + 0.3, y0: 0.7, w: 3.6, h: 3.45, arch: 0.5, panes: [4, 4], beam: 1.15, aim: [AT.eevee[0] - 0.4, AT.eevee[1] + 2.0], dapple: 0.15, fan: true, view: 0.3 },
      glass(0.75, 2.9, { y0: 1.15, h: 2.9, arch: 0.4, panes: [3, 4], beam: 0.85, aim: [7.4, -14.2], dapple: 0.3, view: 0.75 }),
    ]);
  });
  along(R, -1, -9.5, -1, -19, (len) => tallWall(R, len, H, SUN, [-2.9, 0, 2.9].map((lx, i) => glass(lx, 2.1, i === 1 ? { beam: 0.8, aim: [3.2, -12.8], dapple: 0.35 } : { curtain: i === 2 ? SHEER : null }))));
  along(R, 11, -19, 11, -9.5, (len) => tallWall(R, len, H, SUN, [-1.6, 1.4].map((lx, i) => glass(lx + 0.6, 2.2, i === 1 ? { curtain: SHEER } : {}))));
  along(R, 3, -9.5, -1.4, -9.5, (len) => lowWall(R, len, 0.5, 0.35, SUN));
  along(R, 11.4, -9.5, 7, -9.5, (len) => lowWall(R, len, 0.5, 0.35, SUN));
  K.mat(SUN.trim, 'wood');
  for (const x of [-1.15, 11.15]) { K.box(x, H / 2, -9.4, 0.5, H + 0.02, 0.4, { skip: 'y' }); K.box(x, H / 2, -19.15, 0.5, H, 0.5, { skip: 'y' }); }
  for (const x of [2.85, 7.15]) newel(K, x, -9.4, LOW + 0.1, 0x6a9a80);
  // glazed lantern roof behind the back wall
  const { O } = R;
  O.mat(SUN.trim, 'wood');
  for (let x = -1.3; x <= 11.4; x += 1.4) O.tube(curve([[x, H, -19.2], [x, H + 1.0, -19.8], [x, H + 1.5, -21], [x, H + 1.0, -22.2], [x, H, -22.8]], 10), 0.05, 5);
  for (const [y, z] of [[H + 1.5, -21], [H + 1.0, -19.8], [H + 1.0, -22.2], [H, -22.8]]) O.rod([-1.3, y, z], [11.3, y, z], 0.06, 0.06, 5);
  O.mat(SUN.outer, 'plaster'); O.box(5, H / 2 - 0.3, -21.1, 12.6, H + 0.6, 3.3, { b: 0 });
  O.mat(0x7ab0c0, 'plain', 2); O.grid(1, 10, (u, v) => { const a = v * Math.PI; return [-1.3 + u * 12.6, H + Math.sin(a) * 1.4, -21 + Math.cos(a) * 1.75]; }, { two: true });
}

/** Solid low block filling the gap between two rooms, topped with a planter. */
function partition(R, x0, z0, x1, z1) {
  const K = R.S, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, w = x1 - x0, d = z1 - z0;
  K.mat(mul(HALL.wain, 0.85), 'wood'); K.box(cx, LOW / 2, cz, w, LOW, d, { b: 0.01, skip: 'y', ao: 0.25 });
  along(R, x1, z0, x1, z1, (len) => wainscot(K, -len / 2, len / 2, LOW, HALL));
  along(R, x0, z1, x0, z0, (len) => wainscot(K, -len / 2, len / 2, LOW, DEN));
  along(R, x0, z1, x1, z1, (len) => wainscot(K, -len / 2, len / 2, LOW, HALL));
  K.mat(HALL.cap, 'wood'); K.box(cx, LOW + 0.05, cz, w + 0.24, 0.1, d + 0.2, { b: 0.03 });
  K.mat(PAL.soil, 'soil'); K.box(cx, LOW + 0.105, cz, w - 0.7, 0.02, d - 0.8, { b: 0 });
  const n = Math.floor((d - 0.8) / 0.7);
  for (let i = 0; i < n; i++) bush(K, cx + (i % 2 ? 0.2 : -0.2), LOW + 0.35, z0 + 0.75 + (i * (d - 1.5)) / Math.max(1, n - 1), 0.42, { flowers: FLOWERS[(i + (z0 > 0 ? 1 : 0)) % 4], nf: count(7, 3), n: 3 });
}

// ---------------------------------------------------------------- layout solids
const DRESS = {
  teatable(R, s, fx, ctx) {
    dress(R, s, 0, () => {
      const p = m.teaTable(R, s.r), ry = -0.5, sc = 2.0;
      fx.pot = [s.x + p.x, p.y, s.z + p.z];
      fx.potMesh = R.mover(p.x, p.y, p.z, (k) => m.chinaPot(k, sc));
      fx.potMesh.rotation.y = ry; fx.potRy = ry;
      const sx = p.x + Math.cos(ry) * 0.25 * sc, sz = p.z - Math.sin(ry) * 0.25 * sc;
      R.many(1, 22, sx, p.y + 0.24 * sc, sz, 0xffffff, 0.24, { a: 1.5, k: 1.8 });
      R.many(1, 6, 0.55, p.y + 0.12, -0.3, 0xffffff, 0.08, { a: 0.5 });
      R.many(1, 6, -0.58, p.y + 0.12, 0.22, 0xffffff, 0.08, { a: 0.5 });
      // the flask waits on the tray until it is handed over
      const fl = R.mover(p.x + 0.5, p.y, p.z + 0.3, (k) => m.flaskOfTea(k, 0, 0, 0, 1.3));
      showWhen(ctx, fl.parent, () => !has('tea'));
    });
  },
  sofa: (R, s) => dress(R, s, HP, (w, d) => m.settee(R, w, d - 0.05, 0x4f8a70)),
  fireplace: (R, s) => dress(R, s, 0, (w, d) => m.fireplace(R, w, d, H)),
  piano: (R, s) => dress(R, s, 0, (w, d) => R.at(0.1, 0, 0, 0, () => m.piano(R, w, d + 0.1))),
  shelf(R, s) {
    if (s.z < -9) dress(R, s, 0, (w, d) => unshaded(R, () => m.nurseryShelf(R, w - 0.1, d)));
    else dress(R, s, 0, (w, d) => m.sideboard(R, w, d));
  },
  desk: (R, s) => (s.hw > s.hd ? dress(R, s, 0, (w, d) => devDesks(R, w, d)) : dress(R, s, HP, (w, d) => artDesks(R, w, d))),
  cushion: (R, s) => dress(R, s, 0, (w, d) => m.cushionBed(R, w + 0.2, d + 0.3), 0.3),
  armchair: (R, s) => dress(R, s, -HP - 0.25, (w, d) => m.wingChair(R.K, Math.min(w, 1.35), d - 0.2, ROSE, 0x8ac0a0)),
  plant(R, s) {
    dress(R, s, 0, () => unshaded(R, (k) => {
      if (s.z < -9) f.plant(k, 'palm', 1.25, 0xe8e0d0, 2);
      else m.topiary(k, 1.25, CHINA);
    }));
  },
};

// ---------------------------------------------------------------- hall
function hall(R, door) {
  const { K } = R;
  R.rug('hallrug', ['#9a3a40', '#f0dcb0', '#d8a048', '#5a2e40'], 0.8, 1.6, 7.0, 5.4);
  R.rug('hearthrug', ['#3f6a5a', '#f0dcb0', '#d8a048', '#2e4a44'], -3, -3.7, 3.4, 1.7);
  R.rug('doorrun', ['#7a3a48', '#f0dcb0', '#c89048', '#4a2a3a'], -9, 0.75, 2.6, 1.7);
  R.rug('corrrun', ['#9a3a40', '#f0dcb0', '#d8a048', '#5a2e40'], 4.9, -7.6, 2.0, 3.6);
  K.mat(0x4a6a58, 'cloth'); K.box(door.x, 0.015, 7.2, 2.6, 0.03, 1.15, { b: 0.01 });
  R.flat('mat', ART.mat('#4a6a58', '#f0d8a0'), door.x, 0.033, 7.2, 2.6, 1.15, { px: 320 });

  // hearth corner
  R.put(-7.6, -4.9, HP, 0.8, 0.5, () => m.longcase(R));
  R.round(-5.45, -5.55, 0.3, () => {
    f.wicker(K, 0, 0, 0, 0.36, 0.36);
    for (let i = 0; i < 5; i++) { K.mat(0x8a5a3a, 'wood'); K.rod([(i - 2) * 0.1, 0.2, (i % 2) * 0.1 - 0.05], [(i - 2) * 0.13, 0.7 + (i % 3) * 0.06, (i % 2) * 0.12 - 0.06], 0.07, 0.07, 7); }
  });
  R.round(-6.2, -4.25, 0.5, () => m.wingChair(K, 1.1, 0.95, WINE), { ry: 0.8 });
  R.lamp(-6.5, 2.6, -4.8, 0xffc070, 4, 0.5);

  // east wall: a seat under the window, a console beneath the portraits
  R.put(7.55, -1.1, -HP, 2.4, 0.7, () => {
    f.cabinet(K, 2.4, 0.5, 0.7, MAHOG, { n: 3 }); f.cushion(K, 0, 0.59, 0, 2.38, 0.18, 0.7, WINE, 0.1);
    f.pillow(K, -0.85, 0.88, -0.15, 0.5, 0.46, 0.22, MUSTARD, 0.3, -0.25, 0.1); f.pillow(K, 0.85, 0.88, -0.15, 0.5, 0.46, 0.22, SAGE, -0.3, -0.25, -0.1);
    f.openBook(R, 0.1, 0.68, 0.1, -0.25, 0x3a5a90);
  });
  R.put(7.65, 2.0, -HP, 1.5, 0.5, () => m.hallTable(R, 1.5, true));
  R.round(7.45, 0.6, 0.25, () => f.floorLamp(R));
  // Clefairy's and Meowth's beds
  R.at(7.0, 0, 5.6, 0, () => { m.petBed(K, 0.62, 0xc8a0e0); f.pokeball(K, 0.15, 0.18, 0.1, 0.12, 0xf08ab0, 0.6); });
  R.at(-6.9, 0, 3.9, 0, () => { m.petBed(K, 0.62, MUSTARD); K.mat(GILT, 'plain', FX.metal); for (let i = 0; i < 5; i++) K.cyl(0.1 + Math.cos(i * 2) * 0.12, 0.18 + i * 0.004, Math.sin(i * 2) * 0.12, 0.07, 0.07, 0.02, 10, { b: 0 }); });
  R.roundRug('nook', ['#e8c890', '#c86a5a', '#f6e8c8', '#6a9a80'], -6.2, 3.3, 1.5);

  // by the front door
  R.put(-4.3, 7.6, 0, 2.0, 0.55, () => {
    f.cabinet(K, 2.0, 0.55, 0.5, MAHOG, { n: 3 }); f.cushion(K, 0, 0.61, 0, 1.9, 0.12, 0.48, SAGE, 0.1);
    f.pillow(K, -0.6, 0.8, 0, 0.45, 0.4, 0.2, MUSTARD, 0.2, -0.5); f.pillow(K, 0.65, 0.8, 0, 0.42, 0.38, 0.2, IVORY, -0.2, -0.5, 0, ROSE);
  });
  R.put(4.3, 7.65, Math.PI, 1.8, 0.5, () => {
    f.table(K, 1.8, 0.5, 0.8, MAHOG, { r: 0.05 });
    f.bouquet(K, -0.5, 0.8, 0, 1.1, IVORY, FLOWERS[2]); f.bookStack(K, 0.4, 0.8, 0, 3); f.globe(R, 0.0, 0.8, 0, 0.16);
  });
  R.lamp(1.5, 3.6, 1.5, 0xffc890, 8, 0.45);
  R.lamp(5, 2.5, -7.8, 0xffc890, 4, 0.5);
  // still life on an easel beside the partition
  R.round(-7.3, 5.9, 0.35, () => m.easel(R, 'still', PAINT.tea), { ry: 0.9 });
}

// ---------------------------------------------------------------- studio
function devDesks(R, w, d) {
  const { K } = R, h = 0.9, n = 3, dw = w / n;
  for (let i = 0; i < n; i++) { K.push((i - 1) * dw, 0, 0); sci.desk(K, dw - 0.04, d - 0.05, h, 0xb88458, 0xd8a870); K.pop(); }
  // designer
  m.screen(R, -2.9, h, -0.25, 1.0, 0.62, { mode: 2, col: 0x60e0a0, ry: 0.15, notes: true });
  m.screen(R, -1.85, h, -0.2, 0.8, 0.55, { key: 'pix1', art: PAINT.pixel(1), ry: -0.3, col: 0xffa080 });
  f.keyboard(K, -2.6, h, 0.25, 0x4a4c60); f.mug(K, -1.9, h, 0.3, 0xe86a50, 0.5);
  m.handheld(K, -3.5, h, 0.25, 0.4); f.paperStack(K, -3.65, h, -0.25, 6);
  // middle: keep the wall under the diploma clear
  f.openBook(R, -0.55, h, 0.15, 0.2, 0x3a5a90); m.sketches(R, 0.55, h, 0.15, 3, 0);
  sci.deskLamp(R, -1.05, h, -0.3, 0.3, true);
  m.trophy(K, 0.95, h, -0.3, 1.1); m.pencilCup(K, 0.1, h, -0.3);
  // composer and programmer
  m.screen(R, 2.2, h, -0.25, 0.95, 0.6, { mode: 4, col: 0xffb050, ry: 0.2 });
  m.screen(R, 3.2, h, -0.2, 0.8, 0.55, { key: 'pix0', art: PAINT.pixel(0), ry: -0.35, col: 0xa0d060, notes: true });
  f.keyboard(K, 2.5, h, 0.25, 0xe8dcc4);
  K.mat(0x2e2e3a, 'plain', FX.gloss); for (const s of [-1, 1]) K.box(2.7 + s * 1.15, h + 0.17, -0.3, 0.2, 0.34, 0.2, { b: 0.02 });
  m.plush(K, 1.6, h, 0.3, 0xf6c83a, 1, 0.7);
  R.lamp(0, 1.8, 0.8, 0xa0c8ff, 5, 0.3);
}

function artDesks(R, w, d) {
  // local +x runs north
  const { K } = R, h = 0.9;
  for (const s of [-1, 1]) { K.push(s * w / 4, 0, 0); sci.desk(K, w / 2 - 0.04, d - 0.05, h, 0xb88458, 0xd8a870); K.pop(); }
  m.drafting(R, -0.9, h, 0.05, 1);
  m.pencilCup(K, -0.15, h, -0.3); m.sketches(R, -1.95, h, 0.1, 4, 2);
  // paint pots
  [0xe04848, 0xf0c040, 0x4a88d8, 0x50a868, 0xb070d0].forEach((c, i) => { K.mat(c, 'plain', FX.gloss); K.cyl(-2.2 + i * 0.14, h, -0.35, 0.05, 0.05, 0.09, 8); });
  m.screen(R, 1.3, h, -0.25, 1.05, 0.65, { key: 'pix2', art: PAINT.pixel(2), col: 0x80c0ff, notes: true });
  K.mat(0x3c3e50, 'plain', FX.gloss); K.rbox(1.3, h + 0.015, 0.28, 0.6, 0.03, 0.4, 0, 0.1, 0, { b: 0.01 });
  K.mat(0xe8e8f0, 'plain'); K.rod([1.5, h + 0.04, 0.2], [1.65, h + 0.04, 0.38], 0.012, 0.012, 4);
  f.monitor(R, 0.25, h, -0.15, 0.5, 0.4, 0, 0x90c0ff, 0xe8dcc4, 0.25);
  f.mug(K, 2.1, h, 0.25, 0x6ab89a); f.smallPlant(K, 2.2, h, -0.3, 0.7);
  for (let i = 0; i < 3; i++) f.scroll(K, 0.3, h + (i === 2 ? 0.07 : 0), 0.3 + (i % 2) * 0.09 - (i === 2 ? -0.04 : 0), 0.6, 0.1);
}

function studio(R) {
  const { K } = R, dx = AT.diploma[0];
  R.at(0, 0, -4, 0, () => {
    // the diploma, centred over AT.diploma
    K.mat(0x6a3a48, 'cloth', FX.velvet); K.extrude(archPts(2.1, 2.5, 0.6, 12).map(([a, b]) => [dx + a, b + 1.3]), 0, 0.04, { b: 0.01, back: false });
    m.gilded(R, 'diploma', PAINT.diploma, dx, 2.6, 1.5, 1.1, { z: 0.04, px: 448, t: 0.13, light: true });
    K.mat(GILT, 'plain', FX.metal); K.box(dx, 1.78, 0.08, 0.6, 0.14, 0.04, { b: 0.01 });
    f.picture(R, 'sheet', dx - 3.0, 2.95, 2.6, 1.3, f.WOOD_D, { paint: PAINT.sheet, matte: false, t: 0.07, px: 512 });
    f.picture(R, 'board', dx + 3.0, 2.95, 2.6, 1.3, 0xb8c0cc, { paint: PAINT.board, matte: false, t: 0.06, px: 512, fx: FX.metal });
    K.mat(0xb8c0cc, 'plain', FX.metal); K.box(dx + 3.0, 2.24, 0.1, 2.4, 0.04, 0.14, { b: 0.01 });
    [0xd04040, 0x3a68c8, 0x30a050].forEach((c, i) => { K.mat(c, 'plain'); K.box(dx + 2.4 + i * 0.25, 2.28, 0.12, 0.16, 0.03, 0.03, { b: 0 }); });
    R.art('studiosign', PAINT.studioSign, dx, 3.95, 0.03, 2.0, 0.4, { px: 320 });
    m.pin(R, 3, dx - 1.35, 2.2, 0.01, 0.8, 0.1); m.pin(R, 4, dx + 1.35, 2.3, 0.01, 0.8, -0.08);
  });
  unshaded(R, () => R.at(-20, 0, 1, HP, () => {
    f.picture(R, 'map', -0.2, 2.95, 1.9, 1.4, f.WOOD_D, { px: 384, t: 0.06, matte: false });
    f.picture(R, 'poster', -2.75, 3.1, 0.9, 1.2, 0x3a4a88, { t: 0.05, matte: false });
    f.picture(R, 'poster2', -4.0, 3.05, 0.8, 1.05, f.WOOD_D, { t: 0.05, matte: false, px: 192 });
    f.picture(R, 'chart', 1.75, 3.1, 0.95, 1.25, f.WOOD_D, { t: 0.05, matte: false });
    [[0, -1.65, 2.4], [1, -1.65, 3.3], [2, -3.3, 2.05], [5, 1.75, 2.0]].forEach(([k, x, y], i) => m.pin(R, k, x, y, 0.012, 0.9, (i - 1.5) * 0.06));
    f.stringLights(R, [-4.6, 4.0, 0.25], [2.4, 4.0, 0.25], 0.25, 18, [0xffc070, 0xff9a80, 0xa0e0ff]);
  }));
  R.rug('denrug', ['#4a6a9a', '#f0e0c0', '#e0a048', '#34486e'], -14.6, 1.6, 5.2, 4.0);
  // chairs tucked in away from the developers
  R.round(-12.6, -2.25, 0.3, () => sci.officeChair(K, 0x4a7a8a), { ry: Math.PI + 0.3 });
  R.round(-18.25, 0.9, 0.3, () => sci.officeChair(K, 0xb85a50), { ry: -HP - 0.3 });
  R.put(-19.5, -3.5, 0.3, 0.6, 0.65, () => { const h = sci.filing(K, 0x7a9a8a, 4); f.smallPlant(K, 0, h, 0, 0.8); });
  R.put(-10.6, -2.5, -HP + 0.5, 0.85, 0.85, () => m.arcade(R));
  R.round(-17.4, 5.2, 0.4, () => m.easel(R, 'easel', PAINT.sketch(3)), { ry: 0.4 });
  // lounge corner
  R.round(-15.2, 5.2, 0.5, () => m.beanbag(K, 0xe07a5a), { ry: 2.6 });
  R.round(-13.8, 5.3, 0.5, () => m.beanbag(K, 0x5a9ac8), { ry: -2.7 });
  R.put(-10.45, 4.6, -HP, 2.2, 0.6, () => {
    f.bookshelf(K, 2.2, 1.15, 0.5, f.WOOD, { rows: 2, bays: 2, fill: (K, x0, x1, y, rh, r, i) => {
      if (r === 1 && i === 0) { for (let j = 0; j < 6; j++) { K.mat(0xa8a8b0, 'plain'); K.box(x0 + 0.08 + j * 0.14, y + 0.1, 0.05, 0.05, 0.2, 0.18, { b: 0.005 }); K.mat(f.BOOKS[j], 'plain'); K.box(x0 + 0.08 + j * 0.14, y + 0.12, 0.145, 0.04, 0.1, 0.01, { b: 0 }); } return true; }
    } });
    m.handheld(K, -0.6, 1.25, 0, 0.3, 0x8a6ac8); m.handheld(K, -0.3, 1.25, 0.05, -0.2, 0x50b0a0); m.trophy(K, 0.3, 1.25, 0); m.plush(K, 0.75, 1.25, 0, 0x6ac0a8);
  });
  m.sketches(R, -16.0, 0.03, 4.2, 3, 1, 1.1);
  // a low work table strewn with sketches
  R.put(-14.6, 1.3, 0.1, 1.8, 1.1, () => {
    f.table(K, 1.8, 1.1, 0.6, f.WOOD_L);
    m.sketches(R, -0.4, 0.6, 0, 4, 0, 1.1); m.sketches(R, 0.35, 0.6, 0.1, 3, 3, 1.1);
    m.pencilCup(K, 0.7, 0.6, -0.35); f.mug(K, -0.7, 0.6, -0.35, 0xe86a50); m.handheld(K, 0.0, 0.6, -0.35, 1.3, 0xe8c040);
  });
  R.lamp(-14.5, 3.4, 2, 0xffd8a8, 7, 0.45);
}

// ---------------------------------------------------------------- conservatory
function conservatory(R, ctx) {
  const { K } = R, [ex, ez] = AT.eevee;
  K.mat(0xe8b878, 'cloth'); K.cyl(ex, 0, ez + 1.6, 2.3, 2.3, 0.024, 48, { b: 0.01 });
  R.flat('pawrug', PAINT.pawRug, ex, 0.027, ez + 1.6, 4.6, 4.6, { round: true, px: 448 });
  // toys left about
  K.mat(0xe85a50, 'plain', FX.gloss); K.ball(ex + 1.5, 0.17, ez + 1.2, 0.15, 0.15, 0.15, 12, 8); K.mat(IVORY, 'plain', FX.gloss); sci.hring(K, ex + 1.5, 0.17, ez + 1.2, 0.15, 0.025, 14, 4);
  for (const [x, c] of [[6.9, 0x7ab8a0], [7.35, 0xe8a070]]) { K.mat(c, 'plain', FX.gloss); K.lathe(x, 0, -17.5, [[0.18, 0], [0.14, 0.12], [0.12, 0.12], [0, 0.08]], 14); }
  K.mat(0xa8683a, 'plain'); K.ball(6.9, 0.1, -17.5, 0.11, 0.05, 0.11, 8, 4); K.mat(0x80c0e8, 'plain', FX.gloss); K.cyl(7.35, 0.09, -17.5, 0.12, 0.12, 0.01, 10, { b: 0 });

  R.put(-0.25, -13.6, HP, 2.6, 1.3, () => m.daybed(R, 2.6, 1.3));
  R.round(-0.5, -15.7, 0.35, () => { f.roundTable(K, 0.38, 0.7, 0xf2e6cc); f.tableLamp(R, 0, 0.7, 0, 0xffd8a0, 0x8ab49a, 0.9, true); });
  R.put(10.5, -15.8, -HP, 2.4, 0.9, () => unshaded(R, () => m.plantStand(R, 2.4, 0.9)));
  R.round(10.4, -14.0, 0.32, () => { f.roundTable(K, 0.34, 0.65, 0xf2e6cc); m.teacup(K, 0.05, 0.65, 0.1, 1, ROSE); f.bookStack(K, -0.05, 0.65, -0.12, 2, f.BOOKS, 0.7); });
  R.round(-0.3, -10.4, 0.45, () => unshaded(R, (k) => f.plant(k, 'monstera', 1.15, 0xc89a58, 1)));
  R.round(10.3, -10.3, 0.45, () => unshaded(R, (k) => f.plant(k, FLOWERS[0], 1.3, 0x7aa8c8, 2)));
  R.round(7.55, -18.55, 0.3, () => unshaded(R, (k) => f.plant(k, 'ficus', 0.95, 0xe8a070, 0)));
  R.put(1.5, -9.85, Math.PI, 2.0, 0.5, () => unshaded(R, (k) => m.trough(k, 2.0, 0.45, 0.45, 0xf2e6cc, 1)));
  R.put(8.5, -9.85, Math.PI, 1.8, 0.5, () => unshaded(R, (k) => m.trough(k, 1.8, 0.45, 0.45, 0xf2e6cc, 2)));
  // floor cushions
  for (const [x, z, c] of [[1.6, -11.6, 0xf0b050], [1.9, -12.5, 0xe890a0]]) { K.mat(c, 'cloth', FX.velvet); K.lathe(x, 0, z, [[0.36, 0, 0.75], [0.45, 0.1], [0.42, 0.22], [0.2, 0.27], [0, 0.24, 0.85]], 18, { crease: 0.2 }); }

  // garlands and baskets
  for (const [x, z, i] of [[-0.3, -16.8, 0], [-0.3, -11.6, 2], [10.3, -17.2, 1]]) {
    const wx = x < 5 ? -1 : 11;
    K.mat(IVORY, 'plain'); K.tube(curve([[wx, 4.0, z], [(wx + x) / 2, 4.25, z], [x, 4.15, z]], 6), 0.025, 5);
    unshaded(R, () => m.hangingBasket(R, x, 4.15, z, 0.9, FLOWERS[i]));
  }
  [-0.6, 4.0, 7.6, 10.7].forEach((x, i) => f.vine(R.S, x, H - 0.3, -18.8, 0.9 + (i % 3) * 0.4, 3));
  unshaded(R, () => f.stringLights(R, [-0.8, 4.1, -18.7], [10.8, 4.1, -18.7], 0.35, 26, [0xffe0a0, 0xffc0c0, 0xfff0c0]));
  R.at(9.4, 0, -19, 0, () => m.gilded(R, 'portrait4', PAINT.portrait(4), 0, 3.55, 0.7, 0.85, { t: 0.08, px: 192 }));
  R.many(6, 7, 5, 1.8, -14.5, [0xffd84a, 0xffffff, 0xff9ac0, 0x90c8ff], 0.11, { a: 0.5, b: 4 });
  R.many(4, 16, 4, 0.4, -15.5, 0xfff0b0, 0.035, { a: 2.5, b: 3, k: 1.6 });
  R.lamp(5, 3.5, -14, 0xfff0d0, 9, 0.3);

  // a keepsake ribbon on the bed once Eevee has joined the team
  const gift = R.mover(ex + 0.1, 0.47, -18.15, (k) => {
    k.push(0, 0, 0, 0, 0, 0, 1.6);
    k.mat(0xe85a70, 'cloth', FX.velvet);
    for (const s of [-1, 1]) { k.push(s * 0.13, 0.06, 0, 0, 0, s * 0.3); k.ball(0, 0, 0, 0.13, 0.08, 0.06, 10, 6); k.pop(); k.rbox(s * 0.08, 0.02, 0.14, 0.07, 0.02, 0.22, 0, s * 0.4, 0, { b: 0 }); }
    k.mat(GILT, 'plain', FX.metal); k.ball(0, 0.06, 0.02, 0.06, 0.06, 0.06, 10, 6);
  });
  showWhen(ctx, gift.parent, () => has(F.eevee));
}

// ---------------------------------------------------------------- events
function events(R, fx) {
  const A = R.A, [px, py, pz] = fx.pot, [ex, ez] = AT.eevee;
  const tea = flourish(R, 3.2, (s) => {
    s.many(1, 24, [px, py + 0.5, pz], 0xffffff, 0.3, { a: 1.8, k: 1.6 });
    s.many(5, 30, [px, py + 0.7, pz], [0xffd070, 0xa0f0b0, 0xfff0c0], 0.2, { a: 1.0, b: 1.1, k: 2.6 });
    s.many(4, 24, [px, py + 0.2, pz], 0xffd890, 0.16, { a: 2.2, b: 0.8, k: 2.2 });
    s.add(3, [px, py + 0.4, pz], 0xffc070, 1.8, { k: 0.5 });
  });
  const ev = flourish(R, 3.4, (s) => {
    s.many(5, 30, [ex, 0.9, ez], [0xffc0d0, 0xffe080, 0xffffff], 0.2, { a: 1.2, b: 1.2, k: 2.4 });
    s.many(4, 24, [ex, 0.2, ez], [0xffe080, 0xffb0c8], 0.12, { a: 3, b: 1.4, k: 2.2 });
    s.many(6, 12, [ex, 1.4, ez + 0.5], [0xffd84a, 0xff9ac0, 0xffffff], 0.14, { a: 0.6, b: 2.2 });
    s.add(3, [ex, 0.8, ez], 0xffd0a0, 2.2, { k: 0.5 });
  });
  const hearts = particles({ n: 14, box: [1.1, 2.6, 1.1], size: 0.26, col: 0xff6088, k: 1.1, speed: 0.45, shape: 2, swirl: 3, drift: 0.1, seed: 21, solid: true });
  hearts.position.set(ex, 0.5, ez); R.add(hearts);
  const ringA = wave(0xffc070), ringB = wave(0xffb0c0);
  ringA.position.set(px, 0.06, pz); ringB.position.set(ex, 0.06, ez); R.add(ringA); R.add(ringB);
  const pulse = (w, e) => { const p = e.t < 0 ? 1 : Math.min(1, e.t / 1.6); w.scale.setScalar(0.6 + p * 3.2); setA(w, (1 - p) * 0.8); };
  A.onEvent = (name) => { if (name === 'tea') tea.fire(); else if (name === 'eevee') ev.fire(); };
  A.arrive = () => { tea.reset(); ev.reset(); };
  R.anim((dt, t) => {
    const k = tea.k, hop = tea.t < 0 ? 0 : Math.abs(Math.sin(tea.t * 7)) * 0.12 * (1 - smooth(0, 1.4, tea.t));
    fx.potMesh.position.y = py + hop + k * 0.08;
    fx.potMesh.rotation.set(0, fx.potRy + (tea.t < 0 ? 0 : smooth(0.2, 1.8, tea.t) * Math.PI * 2), Math.sin(t * 9) * 0.12 * k);
    setA(hearts, ev.k); pulse(ringA, tea); pulse(ringB, ev);
  });
}
