import { QUALITY } from '../../../../hd/shared.js';
import { createRoom, HP } from '../../../../hd/rooms/cozy/room.js';
import { F } from '../../../../hd/rooms/cozy/mat.js';
import * as f from '../../../../hd/rooms/cozy/furn.js';
import * as sci from '../../../../hd/rooms/cozy/science.js';
import * as sea from '../../../../hd/rooms/cozy/nautical.js';
import { curve } from '../../../../hd/town/kit.js';
import { FLOWERS } from '../../../../hd/town/parts.js';
import { crate } from '../../../../hd/town/props.js';
import { LAB } from '../layout/lab.js';
import { has } from '../util.js';
import * as art from './lab-art.js';
import * as p from './lab-props.js';
import { C, JARS } from './lab-props.js';
import { buildChamber, KINDS } from './lab-chamber.js';
import { shore } from './lab-outside.js';

// Cinnabar Lab: a sunny island research station built around the fossil revival chamber.
// Scenery contract: ../../../README.md and ../scene.js.

const BOOKS = [0x2a8a90, 0xe8704a, 0xe8b040, 0x3a6a98, 0x5a9a5a, 0xe8dcc0, 0x8a5a8a];
const HIBISCUS = [0xff5a50, 0xffa040, 0xfff0d0];
const RUGS = { breeder: ['#c8704a', '#f6e2c0', '#e8b040'], study: ['#3a6a98', '#f6e2c0', '#e8a050'], dig: ['#5a8a5a', '#f6e2c0', '#d8a050'], walk: ['#1f7a80', '#f6e2c0', '#f08a5a'] };
const PAINTINGS = [
  ['board', art.board, 3.5 / 2, 900], ['inlay', art.inlay, 1, 560], ['pad', art.pad, 1, 400],
  ['sea', art.ancientSea, 3 / 1.9, 560], ['volcano', art.volcanoChart, 3.2 / 2.1, 480], ['photo', art.photo, 1.6 / 1.2, 400],
  ['rug-walk', art.runner(...RUGS.walk), 2 / 2.6, 320], ['rug-breeder', art.runner(...RUGS.breeder), 3 / 3.6, 320],
  ['rug-study', art.runner(...RUGS.study), 2.8 / 3.2, 320], ['rug-dig', art.runner(...RUGS.dig), 1, 300],
  ['title', art.title, 5.4 / 0.8, 640],
];
function rug(R, k, x, z, w, d) {
  R.K.mat(RUGS[k][0], 'cloth'); R.K.box(x, 0.01, z, w, 0.02, d, { b: 0.008, skip: 'y' });
  R.flat('rug-' + k, null, x, 0.024, z, w, d);
}

function build(ctx) {
  const { A, D } = ctx;
  // the room kit brings its own light
  if (A.light?.sun) { A.scene.remove(A.light.sun); A.light.sun.dispose?.(); }
  const R = createRoom(A, {
    seed: 61, H: 5.6, beamDir: [-0.3, 0.62, -0.72], view: 'sea', viewGain: 1.15, bg: 0x8cc4e4,
    lit: { beam: [1.3, 1.0, 0.66], sky: [0.52, 0.54, 0.66], gnd: [0.4, 0.36, 0.36], key: [0.24, 0.22, 0.19], spill: [0.36, 0.36, 0.36], shade: [0.9, 0.9, 1.06] },
    light: { fog: 0xa9d3ee, fogDensity: 0.004, sunColor: 0xfff0dc, sunPower: 1.9, ambSky: [0.5, 0.54, 0.66], charFill: [0.1, 0.1, 0.1] },
    cam: D.cam,
  });
  const { K, hw } = R;
  // pack the large paintings first so they all fit the atlas
  for (const [k, fn, asp, px] of PAINTINGS) R.atlas.tile(k, asp, fn, px);
  const win = { arch: 0.5, trim: C.white, frame: C.white, key: C.coral, dapple: 0.15 };

  R.win('b', -6.5, 3.25, 3.6, 1.75, { ...win, arch: 0.35, panes: [4, 2], aim: [-4.5, -0.5], beam: 1, view: 0.2 });
  R.win('r', -6.6, 3.3, 1.1, 1.1, { round: true, panes: [2, 2], beam: 0, spill: 0.5 });
  // left wall: local x = -z
  R.win('l', 4.6, 1.5, 2.4, 2.9, { ...win, panes: [3, 3], aim: [-4.5, -2.5], view: 0.4 });
  R.win('l', -5.0, 1.6, 2.6, 2.8, { ...win, panes: [3, 3], aim: [-4.5, 5.5], view: 0.8 });
  // right wall: local x = z
  R.win('r', -0.6, 2.3, 2.6, 2.2, { ...win, panes: [3, 2], beam: 0, spill: 0.8, view: 0.1 });
  R.win('r', 5.6, 2.5, 1.3, 1.3, { round: true, panes: [2, 2], beam: 0, spill: 0.6 });
  R.shell({
    floor: 0xd8c8a8, wall: 0xf6f0e2, wain: 0x4aa8a8, wainH: 1.15, panel: 0.3, trim: C.white, beam: 0xb88a5c, cap: 0xc89a68,
    outer: 0xf4ecdc, base: 0x8a8088, baseCols: [0x8a8088, 0x9a8e90, 0x7a727c], winTrim: C.white,
    mat: ['#1f7a80', '#f6e2b8'], posts: { b: [-3.75, 3.75], l: [3.0, -3.3], r: [-2.4, 1.2, 4.4] },
    roof: { col: 0xe07a50, alt: 0xee9466, barge: C.white, rise: 3.2, round: 0.6, flare: 0.3, px: 3.4, struts: false, king: false, decor: () => gable(R) },
  });
  tiledFloor(R);

  const solid = (D.solids || []).find((s) => s.length === 3);
  const [cx, cz] = solid || LAB.chamber;
  ctx.lab = buildChamber(R, cx, cz);
  A.arrive = () => ctx.lab.reset();

  // floor inlays
  K.mat(C.ink, 'plain'); K.cyl(cx, 0, cz, 2.5, 2.5, 0.012, 48, { b: 0 });
  R.flat('pad', art.pad, cx, 0.016, cz, 5, 5, { round: true, px: 512 });
  R.flat('inlay', art.inlay, 0, 0.012, 1.0, 4.8, 4.8, { round: true });
  rug(R, 'walk', 0, 5.05, 2, 2.6);

  display(R);
  researchBoard(R);
  photograph(R);
  westSide(R);
  eastSide(R);
  front(R);
  shore(R);
  R.finish();
}

/** Pale stone tiles with a teal border, laid in place of the kit's planks. */
function tiledFloor(R) {
  const { S, hw, hd } = R;
  for (let i = 0; i < S.n; i++) if (S.S[i * 4 + 2] === F.floor && S.P[i * 3 + 1] <= 0.001) S.P[i * 3 + 1] -= 0.05;
  const n = QUALITY.low ? 10 : 20, w = (hw * 2) / n, m = Math.round((hd * 2) / w), d = (hd * 2) / m;
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) {
    const x = -hw + (i + 0.5) * w, z = -hd + (j + 0.5) * d, edge = Math.min(i, n - 1 - i, j);
    let c = (i + j) % 2 ? 0xe2d0b0 : 0xcbb492;
    if (!QUALITY.low && edge === 1) c = (i + j) % 2 ? 0x4aa0a0 : 0x3a8c92;
    else if (!QUALITY.low && edge === 2) c = (i + j) % 2 ? 0xd8a080 : 0xe0c0a0;
    S.mat(S.vary(c, 0.04, 0.02), 'stone', F.floor); S.us = 0.25;
    S.box(x, -0.02, z, w - 0.015, 0.04, d - 0.015, { b: 0.012, skip: 'y' });
    if (edge > 2 && (i + j) % 2 === 0 && !QUALITY.low) { S.mat(0x5aa8a4, 'plain', F.floor); const q = 0.13, X = x + w / 2, Z = z + d / 2; S.face([[X - q, 0.004, Z], [X, 0.004, Z + q], [X + q, 0.004, Z], [X, 0.004, Z - q]], [0, 1, 0]); }
  }
}

function gable(R) {
  const { K, H } = R;
  K.mat(C.brass, 'plain', F.metal); K.box(0, H + 0.68, 0.2, 5.6, 0.95, 0.1, { b: 0.03 });
  R.art('title', art.title, 0, H + 0.68, 0.26, 5.4, 0.8, { px: 768 });
  K.push(0, H + 2.15, 0.25); p.helix(K, 0.55, 0xe0b060); K.pop();
  for (const s of [-1, 1]) {
    R.cloth('banner', art.banner, 0.5, 6, 10, (u, v) => {
      const tail = v < 0.2 ? (1 - Math.abs(u - 0.5) * 2) * 0.18 * (1 - v / 0.2) : 0;
      return [s * 4.6 + (u - 0.5) * 0.7, H + 1.3 - (1 - v) * 1.3 + tail, 0.3 + Math.sin(u * 9) * 0.015];
    }, { px: 256, sway: (x, y) => Math.max(0, (H + 1.3 - y) / 1.3) * 0.04 });
    K.mat(C.brass, 'plain', F.metal); K.rod([s * 4.6 - 0.45, H + 1.32, 0.3], [s * 4.6 + 0.45, H + 1.32, 0.3], 0.025, 0.025, 6);
    f.vine(K, s * 9.2, H - 0.3, 0.25, 1.2, 4);
  }
}

// ---------------------------------------------------------------- fossil display
function display(R) {
  const { K, G, hd } = R, [x, z0] = LAB.display, z = z0 - 0.3, w = 3.2, d = 1.4, ph = 0.95, gh = 1.25;
  R.put(x, z, 0, w, d, () => {
    K.mat(C.ink, 'plain', F.gloss); p.slab(K, 0, 0, 0, w + 0.08, 0.13, d + 0.08, 0.06);
    K.mat(C.woodD, 'wood'); K.box(0, 0.5, 0, w - 0.04, 0.78, d - 0.04, { b: 0.03, ao: 0.2 });
    K.mat(C.brass, 'plain', F.metal); K.box(0, ph - 0.05, 0, w + 0.06, 0.1, d + 0.06, { b: 0.025 });
    K.mat(0x7a2a48, 'cloth', F.velvet); K.box(0, ph + 0.02, 0, w - 0.1, 0.04, d - 0.1, { b: 0.01 });
    const a = w / 2 - 0.03, b = d / 2 - 0.03, top = ph + gh;
    K.mat(C.brass, 'plain', F.metal);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) K.box(sx * a, ph + gh / 2, sz * b, 0.04, gh, 0.04, { b: 0 });
    for (const s of [-1, 1]) { K.box(0, top, s * b, w, 0.06, 0.06, { b: 0.01 }); K.box(s * a, top, 0, 0.06, 0.06, d, { b: 0.01 }); }
    K.mat(0xffe8c0, 'plain', F.lamp); K.box(0, top - 0.04, -b + 0.08, w - 0.3, 0.02, 0.05, { b: 0 });
    G.mat(0xd0ecff, 'plain'); G.box(0, ph + gh / 2, 0, a * 2, gh, b * 2, { b: 0, skip: 'y' });
    const stand = (sx, sz, h) => {
      K.mat(0xf4ece0, 'plain', F.gloss); K.cyl(sx, ph + 0.04, sz, 0.3, 0.27, h, 18);
      K.mat(C.brass, 'plain', F.metal); p.hring(K, sx, ph + 0.04 + h, sz, 0.27, 0.02, 18, 4); K.cyl(sx, ph + h, sz - 0.12, 0.02, 0.02, 0.4, 6);
      return ph + 0.04 + h;
    };
    let y = stand(-0.95, -0.1, 0.14); K.push(-0.95, y + 0.42, -0.05, 0.25, -0.25); p.helix(K, 0.4); K.pop();
    y = stand(0, -0.15, 0.22); K.push(0, y + 0.36, -0.1, 0, -0.3); p.dome(K, 0.4); K.pop();
    y = stand(0.95, -0.1, 0.14); K.push(0.95, y + 0.36, -0.05, -0.2, -0.15, 0.1); p.amber(K, 0.34); K.pop();
    R.glow(0.95, y + 0.36, 0, C.amber, 0.7, 0.3);
    // scattered shells and teeth in front
    for (let i = 0; i < 6; i++) { const sx = -1.25 + i * 0.5; if (i % 2) sea.shell(K, sx, ph + 0.02, 0.45, 0.6); else { K.mat(C.bone, 'plain', F.gloss); K.rod([sx - 0.08, ph + 0.07, 0.45], [sx + 0.1, ph + 0.07, 0.5], 0.04, 0.005, 6); } }
    [['HELIX', 'Omanyte', '#2a78b0'], ['DOME', 'Kabuto', '#a8682a'], ['AMBER', 'Aerodactyl', '#7a5aa8']].forEach(([t, s, c], i) => {
      const sx = (i - 1) * 0.98;
      K.mat(C.brass, 'plain', F.metal); K.box(sx, 0.52, d / 2 - 0.01, 0.78, 0.42, 0.03, { b: 0.01 });
      R.art('card' + t, art.card(t, s, c), sx, 0.52, d / 2 + 0.01, 0.7, 0.34, { px: 192 });
    });
  }, { solid: false });
  // a tick lamp on each card once that fossil has been revived
  Object.values(KINDS).forEach((k, i) => {
    const m = R.mover(x + (i - 1) * 0.98 + 0.36, 0.72, z + d / 2 + 0.03, (q) => { q.mat(0x50f080, 'plain', F.glow); q.ball(0, 0, 0, 0.05, 0.05, 0.03, 8, 6); });
    R.anim(() => { m.visible = has(k.flag); });
  });
  R.lamp(x, 2.4, z + 0.8, 0xffd8a0, 3.6, 0.55);
  R.A.rect(x, -hd + 0.75, w / 2, 0.75);

  // specimen shelves behind the case
  R.put(x, -hd + 0.4, 0, 4.4, 0.6, () => {
    f.bookshelf(K, 4.4, 2.95, 0.55, C.wood, { base: 0.9, rows: 3, bays: 3, pal: BOOKS, fill: (K, x0, x1, y, rh, r, i) => {
      const n = QUALITY.low ? 3 : 4, st = (x1 - x0) / n;
      for (let j = 0; j < n; j++) {
        const jx = x0 + (j + 0.5) * st, v = (r * 3 + i * 2 + j) % 7;
        if (v === 5) { K.push(jx, y + 0.15, 0.05, 0.3); p.helix(K, 0.15, 0xc8b0a0); K.pop(); }
        else if (v === 6) p.crystal(K, jx, y, 0.05, 0.07, 0.3, [0xff7040, 0x60b0ff, 0x80e080][i]);
        else p.specimenJar(R, jx, y, 0.05, 1.05 + ((j + r) % 2) * 0.25, JARS[(j + r * 2 + i) % 6], j + r + i);
      }
      return true;
    } });
    f.smallPlant(K, -1.8, 3.05, 0, 0.8, null, C.teal); f.vine(K, -1.8, 3.05, 0.32, 0.8, 3);
  });
  R.round(-9.3, -hd + 0.8, 0.45, () => f.plant(K, 'palm', 1.25, C.coral, 2));
}

// ---------------------------------------------------------------- research board
function researchBoard(R) {
  const { K, hd } = R, [x, z] = LAB.board, w = 3.5, h = 2.0, y = 2.05;
  R.put(x, z - 0.25, 0, w + 0.3, 0.6, () => {
    K.mat(C.steel, 'plain', F.metal);
    for (const s of [-1, 1]) {
      K.box(s * (w / 2 + 0.1), 1.6, 0, 0.07, 3.1, 0.07, { b: 0.015 }); K.box(s * (w / 2 + 0.1), 0.1, 0, 0.08, 0.07, 0.7, { b: 0.015 });
      K.mat(C.ink, 'plain'); for (const e of [-1, 1]) K.ball(s * (w / 2 + 0.1), 0.05, e * 0.3, 0.05, 0.05, 0.05, 8, 6); K.mat(C.steel, 'plain', F.metal);
    }
    K.box(0, 0.35, 0, w + 0.2, 0.05, 0.05, { b: 0 });
    K.box(0, y, 0, w + 0.12, h + 0.12, 0.07, { b: 0.02 });
    R.art('board', art.board, 0, y, 0.04, w, h, { px: 1024 });
    K.mat(C.steel, 'plain', F.metal); K.box(0, y - h / 2 - 0.08, 0.1, w, 0.04, 0.16, { b: 0.01 });
    [0xe04040, 0x3060c0, 0x30a060, 0x303040].forEach((c, i) => { K.mat(c, 'plain', F.gloss); K.rod([-1.2 + i * 0.25, y - h / 2 - 0.04, 0.12], [-1.05 + i * 0.25, y - h / 2 - 0.04, 0.12], 0.018, 0.018, 6); });
    K.mat(C.navy, 'plain'); K.box(1.1, y - h / 2 - 0.03, 0.12, 0.22, 0.06, 0.09, { b: 0.01 });
    // the three stones on a little shelf under the board
    K.mat(C.wood, 'wood'); K.box(0, 0.6, 0.05, 1.8, 0.05, 0.4, { b: 0.015 });
    [0xff6030, 0x4090ff, 0xffd030].forEach((c, i) => { const sx = (i - 1) * 0.55; K.mat(C.white, 'plain', F.gloss); K.cyl(sx, 0.625, 0.05, 0.13, 0.12, 0.05, 12); p.crystal(K, sx, 0.67, 0.05, 0.08, 0.24, c); R.glow(sx, 0.8, 0.15, c, 0.35, 0.3); });
  });
  R.A.rect(x, (-hd + z) / 2 - 0.1, w / 2 + 0.15, (z + hd) / 2);
  R.lamp(x, 3.2, z + 1.2, 0xfff0d8, 3.5, 0.35);
  // flying reptile skeleton mounted on the wall above
  K.mat(C.woodD, 'wood'); K.box(x, 4.2, -hd + 0.05, 4.6, 1.75, 0.1, { b: 0.03 });
  K.mat(0x3a5a6a, 'stone'); K.box(x, 4.2, -hd + 0.1, 4.4, 1.55, 0.04, { b: 0.01 });
  K.push(x - 0.1, 4.2, -hd + 0.45, 0, 0, 0.12); K.push(0, 0, 0, 0, 1.25); K.push(0, 0, 0.4, HP, 0, 0, [0.42, 0.8, 1.15]); p.pterosaur(K, 0.85); K.pop(); K.pop(); K.pop();
  // mainframes in the back-right corner
  R.put(9.2, -hd + 0.5, 0, 1.2, 0.8, () => sci.mainframe(R, 1.2, 2.6, 0.8, C.cream, { glow: 0x50c8ff, band: C.teal }));
  R.round(4.15, -hd + 0.6, 0.4, () => f.plant(K, 'monstera', 1.1, C.white, 2));
  R.round(-4.15, -hd + 0.6, 0.4, () => f.plant(K, 'ficus', 1.15, C.white, 2));
}

// ---------------------------------------------------------------- the old photograph
function photograph(R) {
  const { K, hw } = R, z = LAB.photo[1];
  // a shallow angled bay turns the frame toward the room
  const ry = HP - 0.5, bx = -hw + 0.55;
  K.mat(C.woodD, 'wood');
  const c = Math.cos(ry), s = Math.sin(ry), half = 1.05;
  const e1 = [bx + c * half, z - s * half], e2 = [bx - c * half, z + s * half];
  K.push(0, 0, 0, 0, -HP);
  K.extrude([[-hw, e1[1]], e1, e2, [-hw, e2[1]]].map(([a, b]) => [a, -b]), 0, 3.5, { b: 0.03 });
  K.mat(C.brass, 'plain', F.metal); K.extrude([[-hw, e1[1] - 0.04], [e1[0] + 0.04, e1[1] - 0.04], [e2[0] + 0.04, e2[1] + 0.04], [-hw, e2[1] + 0.04]].map(([a, b]) => [a, -b]), 3.5, 3.6, { b: 0.02 });
  K.pop();
  R.at(bx, 0, z, ry, () => {
    K.mat(0x6a3a34, 'cloth', F.velvet); K.box(0, 2.15, 0.01, 1.9, 2.3, 0.03, { b: 0.01 });
    f.picture(R, 'photo', 0, 2.25, 1.6, 1.2, 0xc8963e, { paint: art.photo, px: 512, t: 0.1, z: 0.03, fx: F.metal, inner: 0xe8dcc0 });
    R.art('photocard', art.card('FOUNDER', 'With an old friend', '#7a5a3a'), 0, 1.3, 0.035, 0.6, 0.26, { px: 160 });
    // picture light
    K.mat(C.brass, 'plain', F.metal); K.rod([0, 3.05, 0], [0, 3.15, 0.3], 0.02, 0.02, 5); K.rod([-0.4, 3.15, 0.3], [0.4, 3.15, 0.3], 0.05, 0.05, 8, { bottom: true });
    K.mat(0xffd890, 'plain', F.lamp); K.box(0, 3.1, 0.3, 0.7, 0.02, 0.06, { b: 0 });
    R.glow(0, 2.9, 0.4, 0xffc880, 0.9, 0.25);
    R.lamp(0, 2.8, 0.9, 0xffc880, 3, 0.6);
  });
  R.A.rect(-hw + 0.5, z, 0.55, 0.95);
}

// ---------------------------------------------------------------- west: breeder's corner
function westSide(R) {
  const { K, hw, hd } = R;
  // chemistry bench under the back window
  R.put(-hw + 0.55, -4.6, HP, 2.8, 0.9, () => {
    p.bench(K, 2.8);
    sci.microscope(K, -0.9, 0.95, 0, 0.3); sci.testTubes(K, -0.2, 0.95, -0.2);
    f.flask(K, 0.35, 0.95, 0.1, 1.3, 0x50e0a0); f.flask(K, 0.6, 0.95, -0.15, 1.0, 0xff70a0);
    R.many(2, 6, 0.35, 1.3, 0.1, 0x80ffc0, 0.025, { a: 0.5, b: 0.04, k: 1.5 });
    p.centrifuge(R, 1.0, 0.95, 0.05); p.clipboard(K, -0.3, 0.95, 0.2, 0.2);
  });
  R.round(-hw + 1.5, -4.2, 0.25, () => p.labStool(K));

  // breeder's station behind Lune
  const tz = LAB.trader[1];
  R.put(-hw + 0.5, tz, HP, 3.0, 0.8, () => {
    f.cabinet(K, 3.0, 0.95, 0.75, C.wood, { n: 4, top: C.white, topTex: 'plain', topFx: F.gloss });
    [[-0.95, 0xfbf0d8, 0xe8704a], [-0.3, 0xfbf0d8, 0x50a0e0], [0.35, 0xfbf0d8, 0xe8c040]].forEach(([x, c, s], i) => {
      sci.bellJar(R, x, 0.95, 0, 0.22, 0.55, (a, y, b) => { f.cushion(K, a, y + 0.03, b, 0.3, 0.06, 0.3, s); sci.egg(K, a, y + 0.05, b, 0.95, c, s); });
    });
    for (let i = 0; i < 3; i++) f.pokeball(K, 0.85 + (i % 2) * 0.25, 0.95, -0.1 + i * 0.12, 0.1, [0xe2453a, 0x3a78d8, 0x3a3a48][i], 0.3 * i);
  });
  R.onWall('l', () => {
    f.picture(R, 'sea', -tz, 3.0, 3.0, 1.9, C.woodD, { paint: art.ancientSea, px: 640, t: 0.12, matte: false });
  });
  rug(R, 'breeder', -7.2, tz, 3.0, 3.6);

  // reading nook under the front window
  R.put(-hw + 0.75, 5.0, HP, 2.6, 1.05, () => f.sofa(K, 2.6, 0xe88a5a, [C.teal, C.white, C.sun], { d: 1.05 }));
  R.round(-7.4, 5.1, 0.5, () => {
    f.roundTable(K, 0.5, 0.55, C.wood);
    f.mug(K, 0.15, 0.55, 0.1, C.teal); R.many(1, 5, 0.15, 0.7, 0.1, 0xffffff, 0.07, { a: 0.4 });
    f.bookStack(K, -0.15, 0.55, -0.1, 3, BOOKS, 0.9);
  });
  R.round(-hw + 0.6, 3.25 + 0.1, 0.3, () => f.floorLamp(R, 0xffc878));
  // Eevee's bed
  const [px, pz] = LAB.pet;
  R.at(px, 0, pz, 0, () => p.petBed(K, 0.85, 0xb07a48));
  K.mat(0x4a90d8, 'plain', F.gloss); K.lathe(px - 1.2, 0, pz + 0.7, [[0.2, 0], [0.16, 0.1], [0.13, 0.1], [0.12, 0.06]], 14);
  K.mat(0x8a5a3a, 'plain'); K.ball(px - 1.2, 0.06, pz + 0.7, 0.12, 0.04, 0.12, 8, 4);
  K.mat(C.coral, 'plain', F.gloss); K.ball(px + 0.9, 0.12, pz + 0.9, 0.12, 0.12, 0.12, 10, 8);
  R.round(-hw + 0.7, hd - 0.75, 0.45, () => f.plant(K, 'palm', 1.1, C.teal, 2));
}

// ---------------------------------------------------------------- east: instruments and study
function eastSide(R) {
  const { K, hw } = R;
  // seismology station beside the aide
  const az = LAB.aide[1] - 1.0;
  R.put(hw - 0.55, az, -HP, 3.4, 0.9, () => {
    p.bench(K, 3.4, 0.9, 0.95, C.navy);
    f.monitor(R, -0.95, 0.95, -0.1, 0.75, 0.52, 1, 0x50e0a0, C.cream, 0.1);
    f.monitor(R, 0.05, 0.95, -0.12, 0.7, 0.5, 3, 0x60c8ff, C.cream, -0.1);
    f.keyboard(K, -0.9, 0.95, 0.28, C.cream);
    p.seismograph(R, 1.1, 0.95, 0.05);
    R.at(0.15, 0.955, 0.27, 0.1, () => R.flat('seismic', art.seismic, 0, 0.004, 0, 0.6, 0.3, { px: 192 }));
  });
  R.onWall('r', () => {
    f.picture(R, 'volcano', az + 0.3, 3.3, 2.8, 1.84, C.woodD, { paint: art.volcanoChart, px: 640, t: 0.1, matte: false });
  });
  R.lamp(hw - 1.6, 1.8, az, 0x70d0e0, 3.2, 0.35);
  R.put(hw - 1.6, az - 0.6, HP + 0.3, 0.6, 0.6, () => sci.officeChair(K, C.teal));

  // fossil prep bench under the window
  R.put(hw - 0.55, -0.6, -HP, 3.0, 0.9, () => {
    p.bench(K, 3.0, 0.9, 0.95, C.teal);
    p.digTray(K, -0.6, 0.95, 0.05, 1.0, 0.6); p.magLamp(R, -0.6, 0.95, -0.35);
    p.dnaModel(R, 0.35, 0.95, -0.1, 0.75);
    p.specimenJar(R, 0.85, 0.95, -0.15, 1.4, JARS[1], 2); p.specimenJar(R, 1.2, 0.95, 0.05, 1.1, JARS[4], 0);
    p.rock(K, 0.9, 0.95, 0.25, 0.12, 0x8a8090, 0.8);
  });
  R.round(hw - 1.5, -0.2, 0.25, () => p.labStool(K, C.sun));

  // the student's desk and books
  const sz = LAB.student[1] + 0.3;
  R.put(hw - 0.55, sz, -HP, 2.4, 0.9, () => {
    sci.desk(K, 2.4, 0.9, 0.9, C.wood, 0xd8a870);
    f.openBook(R, -0.1, 0.9, 0.12, 0.1, 0x3a6a98); f.papers(R, 0.55, 0.905, 0.2, 3);
    f.bookStack(K, 0.85, 0.9, -0.2, 5, BOOKS); f.bookStack(K, -0.95, 0.9, 0.15, 3, BOOKS);
    sci.deskLamp(R, -0.8, 0.9, -0.25, 0.4);
    f.monitor(R, 0.1, 0.9, -0.22, 0.55, 0.38, 2, 0xffc060, C.cream);
  });
  R.onWall('r', () => {
    f.picture(R, 'chart', sz - 0.6, 2.9, 1.3, 1.0, C.woodD, { t: 0.07, matte: false, px: 256 });
    f.picture(R, 'plate', sz + 0.75, 2.9, 0.9, 1.2, C.woodD, { paint: art.plate, t: 0.07, matte: false, px: 256 });
    f.wallShelf(K, sz, 3.9, 2.4, C.wood);
    f.bookRow(K, sz - 1.1, sz + 0.3, 3.93, 0.15, 0.4, 0.24, BOOKS); f.globe(R, sz + 0.75, 3.93, 0.16, 0.18);
  });
  rug(R, 'study', 7.4, sz, 2.8, 3.2);
  R.round(hw - 1.3, sz + 1.55, 0.35, () => { f.bookStack(K, 0, 0, 0, 6, BOOKS, 1.3); f.paperStack(K, -0.1, 0, 0.45, 5); });

  // aquarium of living fossils
  R.put(hw - 0.55, 6.0, -HP, 2.6, 0.85, () => sea.aquarium(R, 2.6, 0.8, 1.15));
}

// ---------------------------------------------------------------- front of the room
function front(R) {
  const { K, hd } = R;
  // island workbench on the east side, clear of the walkway
  R.put(4.6, 5.6, 0, 2.8, 1.2, () => {
    p.bench(K, 2.8, 1.2, 0.95, 0x3a78a8);
    K.push(0, 0, 0.42); p.reagentShelf(R, 2.2, 0.95, 0.9); K.pop();
    f.monitor(R, -0.85, 0.95, 0.2, 0.6, 0.42, 5, 0xc090ff, C.cream, 0.15);
    sci.testTubes(K, 0.1, 0.95, 0.35, 0.1);
    sci.microscope(K, 0.75, 0.95, 0.3, -0.4);
    f.flask(K, 1.15, 0.95, 0.35, 1.2, 0x60b8ff);
    R.many(2, 6, 1.15, 1.28, 0.35, 0x90d0ff, 0.025, { a: 0.5, b: 0.04, k: 1.5 });
  });
  R.lamp(4.6, 2.0, 6.4, 0xc0a0ff, 3, 0.3);
  // computer station on the east side
  R.put(4.5, -0.9, 0, 2.4, 1.1, () => {
    p.bench(K, 2.4, 1.1, 0.9, C.teal);
    f.monitor(R, -0.55, 0.9, -0.15, 0.7, 0.48, 4, 0x50e0a0, C.cream, 0.12);
    f.monitor(R, 0.5, 0.9, -0.15, 0.7, 0.48, 1, 0x60c8ff, C.cream, -0.12);
    f.keyboard(K, -0.5, 0.9, 0.3, C.cream); f.keyboard(K, 0.45, 0.9, 0.3, C.cream);
    f.mug(K, 1.0, 0.9, 0.3, C.coral); f.paperStack(K, -0.02, 0.9, 0.32, 3);
  });
  for (const o of [-0.55, 0.55]) R.round(4.5 + o, 0.15, 0.25, () => p.labStool(K, o < 0 ? C.coral : C.sun));
  // excavation table on the west side
  rug(R, 'dig', -4.4, -1.2, 3.2, 3.2);
  R.round(-4.4, -1.2, 0.95, () => {
    K.mat(C.ink, 'plain', F.gloss); K.lathe(0, 0, 0, [[0.6, 0, 0.7], [0.55, 0.08], [0.25, 0.2], [0.2, 0.7], [0.5, 0.8]], 20);
    K.mat(C.wood, 'wood', F.floor); K.lathe(0, 0.78, 0, [[0, 0], [0.95, 0], [1.0, 0.05], [1.0, 0.16], [0.9, 0.16], [0.9, 0.1]], 28);
    K.mat(0xa87c50, 'soil'); K.lathe(0, 0.9, 0, [[0.92, 0], [0.6, 0.02], [0.3, 0.01], [0, 0.03]], 24);
    // a half-uncovered spine and ribs
    for (let i = 0; i < 9; i++) { const t = i / 8, x = -0.65 + t * 1.2, z = Math.sin(t * 3) * 0.15; K.mat(C.bone, 'plain', F.gloss); K.ball(x, 0.95, z, 0.08, 0.07, 0.08, 6, 4); if (i > 2 && i < 8) for (const s of [-1, 1]) K.tube(curve([[x, 0.93, z], [x - 0.03, 1.05, z + s * 0.2], [x - 0.1, 0.92, z + s * (0.38 - Math.abs(i - 5) * 0.05)]], 5), 0.03, 4); }
    K.mat(C.bone, 'plain', F.gloss); K.ball(0.68, 0.97, 0.03, 0.16, 0.1, 0.11, 10, 6);
    K.mat(C.coral, 'plain'); K.rod([-0.5, 0.95, 0.55], [-0.25, 0.95, 0.65], 0.02, 0.02, 5);
    p.clipboard(K, 0.4, 0.93, 0.6, -0.5);
  });
  for (const s of [-1, 1]) R.round(s * 2.5, hd - 0.6, 0.35, () => f.plant(K, s < 0 ? HIBISCUS : FLOWERS[1], 0.9, C.white, 2));
  R.put(-6.3, hd - 0.6, Math.PI, 1.6, 0.6, () => { K.mat(C.wood, 'wood'); K.box(0, 0.25, 0, 1.6, 0.5, 0.55, { b: 0.03 }); K.mat(0x6a4a34, 'soil'); K.box(0, 0.5, 0, 1.45, 0.02, 0.4, { b: 0 }); for (let i = 0; i < 4; i++) f.smallPlant(K, -0.55 + i * 0.37, 0.42, 0, 0.9, i % 2 ? HIBISCUS : null, C.white); });
  R.put(7.3, hd - 0.6, Math.PI, 0.5, 0.5, () => p.waterCooler(R));
  // field crates waiting to be unpacked
  R.put(-3.9, hd - 0.75, 0, 1.0, 0.9, () => { crate(K, 0.85, 0xc89a68); K.push(0.05, 0.85, 0, 0.5); crate(K, 0.55, 0xd8aa78); K.pop(); });
  R.art('fragile', art.card('FRAGILE', 'Mt. Moon dig', '#c8483c'), -3.9, 0.45, hd - 0.75 + 0.45, 0.5, 0.24, { px: 128 });
}

export default {
  shell: false, doors: false,
  build,
  events: { revive: (id, ctx) => ctx.lab?.revive(id) },
};
