// Professor Oak's lab. See ./index.js for the contract.
import { createRoom, HP } from './cozy/room.js';
import { garden } from './cozy/outside.js';
import { F } from './cozy/mat.js';
import { ART } from './cozy/art.js';
import * as f from './cozy/furn.js';
import * as sci from './cozy/science.js';
import { mul, roundRect, curve, chamferRect } from '../town/kit.js';
import { PAL, FLOWERS, flower } from '../town/parts.js';
import { bench, crate, flowerBed, lampPost } from '../town/props.js';

const CREAM = 0xf7ead0, TIMBER = 0x7d5238, PLUM = 0x7a5aa8, PLUM_D = 0x5a4484, SAGE = 0x5d8a6a, WALNUT = 0x94603c, OAK = 0xc08a58, IVORY = 0xefe4cc;
const DRAPE = { col: 0x8a68b8, band: 0xe8b850, rod: PAL.brass };
const SHELF = [0xa8483c, 0x3f6a98, 0x4f8a5a, 0xc8963a, 0x7a5aa8, 0x3a8a88, 0x8a5a3a, 0xd8c8a0, 0x5a4a80];

export function build(A) {
  const R = createRoom(A, {
    seed: 23, H: 5.2, beamDir: [-0.3, 0.6, -0.75],
    lit: { beam: [1.5, 1.02, 0.55], sky: [0.46, 0.43, 0.58] },
    cam: { pitch: 0.55, dist: 12, minPitch: 0.4, maxYaw: 0.45, maxDist: 17 },
  });
  const { hw, hd } = R;
  const arch = { arch: 1, trim: 0xfff6e4, frame: 0xe6d6b8, stone: true, key: 0xd8c4a0 };

  R.win('b', 0, 1.4, 3.0, 3.1, { ...arch, panes: [4, 4], aim: [1.9, -3.4], dapple: 0.2, curtain: { ...DRAPE, w: 0.8, bot: 0.9, tie: 0.62 } });
  R.win('b', 4.6, 1.9, 1.9, 2.6, { ...arch, panes: [2, 3], aim: [6.0, -3.6], dapple: 0.2, beam: 0.9 });
  R.win('b', -4.9, 2.75, 1.7, 1.75, { ...arch, panes: [2, 2], aim: [-3.0, -3.6], beam: 0.8 });
  R.win('l', 4.6, 1.5, 1.8, 2.7, { ...arch, panes: [2, 3], aim: [-5.0, -2.6], beam: 0.8, curtain: { ...DRAPE, w: 0.55 } });
  R.win('r', -4.6, 1.9, 1.8, 2.4, { ...arch, panes: [2, 3], beam: 0, spill: 0.6 });
  R.shell({
    floor: 0xb87c4c, alongZ: true, plank: 0.4, wall: CREAM, wain: 0xa8744a, wainH: 1.2, trim: TIMBER, beam: TIMBER, dentil: true,
    mat: ['#5a4484', '#f0d8a0'], base: 0xc6b49a, baseCols: [0xd2c2a8, 0xc6b49a, 0xdccdb4],
    posts: { b: [-2.75, 2.75, 6.6], l: [2.9, -2.2], r: [-2.9, 2.2] },
    roof: { col: PLUM, alt: 0x9a6cb8, barge: 0xfff6e4, rise: 3.4, arch: 0.03, round: 0.7, px: 2.6, struts: false, decor: () => gable(R) },
  });

  R.rug('runner', ['#6e5a8e', '#ecd8b0', '#d0a050', '#4c3e6a'], 0, 2.3, 2.6, 6.2);
  starterTable(R);
  study(R);
  machines(R);
  library(R);
  research(R);

  garden(R, {
    seed: 9, flowers: [FLOWERS[2], FLOWERS[3], FLOWERS[1]],
    extra: (G) => {
      for (const s of [-1, 1]) G.at(s * (hw + 2.2), hd + 3.5, 0, (O) => lampPost(O, FLOWERS[2]));
      G.at(-hw - 4, 0, 0, () => flowerBed(G, 1.4, FLOWERS[2]));
      G.at(hw + 3.5, 1, -HP, (O) => bench(O));
      G.at(hw + 2.4, -3, 0.3, (O) => crate(O, 0.9)); G.at(hw + 2.6, -4.1, -0.2, (O) => crate(O, 0.7));
    },
    keep: (x, z) => (x < 0 && Math.hypot(x + hw + 4, z) < 2) || (x > 0 && Math.abs(x - hw - 3.5) < 1 && Math.abs(z - 1) < 1.5),
  });
  return R.finish();
}

// Clock and windmill gearing in the gable.
function gable(R) {
  const { K, H } = R;
  f.wallClock(R, 0, H + 0.75, 0.5, TIMBER);
  for (const s of [-1, 1]) {
    R.mover(s * 3.6, H + 0.75, 0.2, (k) => sci.gear(k, 0.55, 14), (m, t) => { m.rotation.z = s * t * 0.4; });
    R.mover(s * 4.38, H + 0.5, 0.2, (k) => sci.gear(k, 0.34, 9, 0xc88050), (m, t) => { m.rotation.z = -s * t * 0.4 * (14 / 9) + 0.2; });
  }
  // hanging banners
  for (const s of [-1, 1]) {
    R.cloth('banner', banner, 0.5, 6, 10, (u, v) => {
      const tail = v < 0.2 ? (1 - Math.abs(u - 0.5) * 2) * 0.18 * (1 - v / 0.2) : 0;
      return [s * 1.75 + (u - 0.5) * 0.6, H + 1.25 - (1 - v) * 1.15 + tail, 0.25 + Math.sin(u * 9) * 0.015];
    }, { px: 256, sway: (x, y) => Math.max(0, (H + 1.25 - y) / 1.15) * 0.04 });
    K.mat(PAL.brass, 'plain', F.metal); K.rod([s * 1.75 - 0.38, H + 1.27, 0.25], [s * 1.75 + 0.38, H + 1.27, 0.25], 0.025, 0.025, 6);
  }
}
function banner(g, w, h) {
  g.fillStyle = '#6a4c94'; g.fillRect(-6, -6, w + 12, h + 12);
  g.fillStyle = '#e8b850'; g.fillRect(w * 0.08, 0, w * 0.05, h); g.fillRect(w * 0.87, 0, w * 0.05, h); g.fillRect(0, h * 0.06, w, h * 0.025);
  const x = w / 2, y = h * 0.42, r = w * 0.26;
  g.strokeStyle = '#f6e2b0'; g.lineWidth = r * 0.16; g.beginPath(); g.arc(x, y, r, 0, 7); g.moveTo(x - r, y); g.lineTo(x + r, y); g.stroke();
  g.fillStyle = '#6a4c94'; g.beginPath(); g.arc(x, y, r * 0.32, 0, 7); g.fill(); g.stroke();
  // oak leaf
  g.fillStyle = '#e8b850'; g.beginPath(); g.ellipse(x, h * 0.7, r * 0.35, r * 0.6, 0, 0, 7); g.fill();
}

// Fixed by gameplay: center (4, -1.5), 4 x 1.4, top at y = 1.0, creatures at x = 2.8, 4.0, 5.2.
function starterTable(R) {
  const { K } = R;
  R.rug('stage', ['#4f7a68', '#ecd8b0', '#d0a050', '#3a5a54'], 4.1, -1.4, 5.0, 3.0);
  R.put(4, -1.5, 0, 4, 1.4, () => {
    K.mat(WALNUT, 'wood', F.floor);
    K.push(0, 0.995, 0, 0, -HP); K.extrude(roundRect(4, 1.4, 0.3, 6), -0.1, 0, { b: 0.03 });
    K.mat(PAL.brass, 'plain', F.metal); K.extrude(roundRect(4.02, 1.42, 0.31, 6), -0.075, -0.045, { b: 0.005 });
    K.mat(mul(WALNUT, 0.8), 'wood'); K.extrude(roundRect(3.8, 1.2, 0.25, 5), -0.16, -0.09, { b: 0.02 }); K.pop();
    // inlaid top
    K.mat(0xefe2c4, 'stone', F.floor); K.push(0, 1.0, 0, 0, -HP); K.extrude(roundRect(3.76, 1.18, 0.22, 5), -0.02, 0, { b: 0 }); K.pop();
    // apron with carved panels
    K.mat(WALNUT, 'wood'); K.box(0, 0.74, 0, 3.5, 0.22, 0.96, { b: 0.02 });
    ['#5aa850', '#e8743a', '#4a90d8'].forEach((c, i) => {
      const x = (i - 1) * 1.2;
      R.flat('pad' + i, ART.pad(c, i), x - 0.05, 1.003, -0.08, 1.0, 1.0, { round: true, px: 256 });
      // socket for the Poké Ball the game places at (+0.4, +0.4)
      K.mat(PAL.brass, 'plain', F.metal); K.lathe(x + 0.4, 1.006, 0.4, [[0.13, 0], [0.09, 0]], 18);
      K.mat(c, 'plain', F.glow); K.cyl(x + 0.4, 1.0, 0.4, 0.09, 0.09, 0.006, 14, { b: 0 });
      // front plaque
      K.mat(PAL.brass, 'plain', F.metal); K.box(x, 0.74, 0.49, 0.7, 0.16, 0.03, { b: 0.01 });
      K.mat(c, 'plain', F.gloss); K.box(x, 0.74, 0.505, 0.6, 0.1, 0.02, { b: 0.008 });
      K.mat(c, 'plain', F.glow); K.ball(x, 0.74, 0.52, 0.035, 0.035, 0.015, 10, 6);
      R.many(4, 5, x - 0.05, 1.05, -0.08, c, 0.03, { a: 1.0, b: 0.45, k: 1.6 });
    });
    // turned legs and stretcher
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      const x = sx * 1.62, z = sz * 0.4;
      K.mat(WALNUT, 'wood');
      K.lathe(x, 0, z, [[0.07, 0, 0.8], [0.1, 0.06], [0.07, 0.12], [0.06, 0.25], [0.11, 0.4], [0.1, 0.48], [0.06, 0.56], [0.09, 0.6], [0.08, 0.66]], 12);
      K.box(x, 0.75, z, 0.2, 0.2, 0.2, { b: 0.02 });
      K.mat(PAL.brass, 'plain', F.metal); K.cyl(x, 0.6, z, 0.095, 0.095, 0.04, 12, { b: 0 });
    }
    K.mat(mul(WALNUT, 0.85), 'wood');
    for (const sx of [-1, 1]) K.box(sx * 1.62, 0.2, 0, 0.08, 0.08, 0.8, { b: 0.02 });
    K.box(0, 0.2, 0, 3.24, 0.08, 0.1, { b: 0.02 });
    K.lathe(0, 0.22, 0, [[0.06, 0], [0.09, 0.08], [0.04, 0.16], [0, 0.22]], 10);
    // velvet skirt along the back
    K.mat(PLUM_D, 'cloth', F.velvet); K.grid(30, 3, (u, v) => [(u - 0.5) * 3.1, 0.84 - v * 0.42 - Math.abs(Math.sin(u * Math.PI * 5)) * 0.06 * v, -0.5 - Math.sin(u * 60) * 0.015, 0.85 + 0.15 * Math.sin(u * 60)], { two: true });
  });
  // ceremonial arch standing behind the table
  const az = -3.35;
  for (const s of [-1, 1]) {
    const x = 4 + s * 2.3;
    R.round(x, az, 0.3, () => {
      K.mat(0xe6d6b8, 'stone'); K.box(0, 0.2, 0, 0.5, 0.4, 0.5, { b: 0.05 });
      K.mat(WALNUT, 'wood'); K.lathe(0, 0.4, 0, [[0.17, 0], [0.17, 0.1], [0.12, 0.18], [0.11, 2.3], [0.16, 2.4], [0.18, 2.5], [0, 2.5]], 14);
      K.mat(PAL.brass, 'plain', F.metal); for (const y of [0.62, 1.6, 2.65]) K.cyl(0, y, 0, 0.135, 0.135, 0.06, 14, { b: 0.01 });
      f.vine(K, 0, 2.85, 0.14, 1.3, 3);
      K.mat(0xffc070, 'plain', F.lamp); K.ball(-s * 0.3, 2.3, 0.1, 0.12, 0.14, 0.12, 12, 8);
      K.mat(PAL.brass, 'plain', F.metal); K.tube(curve([[0, 2.1, 0], [-s * 0.25, 2.05, 0.1], [-s * 0.3, 2.18, 0.1]], 6), 0.02, 5);
      R.glow(-s * 0.3, 2.3, 0.1, 0xffc070, 0.7, 0.35);
    });
  }
  K.mat(WALNUT, 'wood');
  const arc = (o) => Array.from({ length: 25 }, (_, i) => { const a = (i / 24) * Math.PI; return [4 + Math.cos(a) * (2.3 + o), 2.88 + Math.sin(a) * (1.0 + o), az]; });
  K.sweep(arc(0), chamferRect(0.2, 0.18, 0.04), { up: [0, 0, 1] });
  K.mat(PAL.brass, 'plain', F.metal); K.tube(arc(-0.2), 0.025, 5);
  for (let i = 1; i < 12; i++) { const a = (i / 12) * Math.PI; K.rod([4 + Math.cos(a) * 2.3, 2.88 + Math.sin(a), az], [4 + Math.cos(a) * 2.1, 2.88 + Math.sin(a) * 0.8, az], 0.015, 0.015, 4); }
  f.pokeball(K, 4, 3.72, az + 0.05, 0.3);
  for (let i = 0; i < 9; i++) { const a = 0.25 + (i / 8) * (Math.PI - 0.5); if (Math.abs(a - HP) < 0.3) continue; flower(K, 4 + Math.cos(a) * 2.3, 2.88 + Math.sin(a), az + 0.13, 0.13, FLOWERS[2][i % 3], [0, 0.3, 1]); }
  R.lamp(4, 2.6, -1.2, 0xffd8a0, 3.6, 0.35);
}

function study(R) {
  const { K, hd } = R;
  // Oak's desk behind him
  R.put(0, -5.3, 0, 2.8, 1.2, () => {
    sci.desk(K, 2.8, 1.2, 0.92, WALNUT, 0xa87048);
    K.mat(SAGE, 'cloth'); K.box(0, 0.925, 0.1, 1.1, 0.01, 0.6, { b: 0 });
    f.openBook(R, -0.1, 0.93, 0.15, 0.1, PLUM_D);
    sci.deskLamp(R, -1.05, 0.92, -0.3, 0.3);
    f.monitor(R, 0.85, 0.92, -0.2, 0.55, 0.42, 2, 0x60e0a0, IVORY, -0.35);
    f.bookStack(K, -1.05, 0.92, 0.25, 4, SHELF);
    f.papers(R, 0.45, 0.925, 0.3, 3);
    f.mug(K, -0.6, 0.92, 0.3, 0xfbf3e2, 1);
    R.many(1, 5, -0.6, 1.06, 0.3, 0xffffff, 0.07, { a: 0.4 });
    // Pokédex
    K.push(0.95, 0.92, 0.35, -0.3); K.mat(0xd8402e, 'plain', F.gloss); K.box(0, 0.02, 0, 0.18, 0.04, 0.28, { b: 0.012 }); K.mat(0x60c0ff, 'plain', F.glow); K.ball(-0.04, 0.045, -0.09, 0.025, 0.01, 0.025, 8, 4); K.mat(0x9ad0a0, 'plain'); K.box(0, 0.042, 0.03, 0.12, 0.005, 0.1, { b: 0 }); K.pop();
    // pen cup
    K.mat(0x4a78b8, 'plain', F.gloss); K.cyl(-0.55, 0.92, -0.35, 0.05, 0.055, 0.13, 10);
    for (let i = 0; i < 3; i++) { K.mat([0xe2453a, 0xf0c040, 0x50a060][i], 'plain'); K.rod([-0.55, 1.0, -0.35], [-0.6 + i * 0.05, 1.16, -0.37 + i * 0.02], 0.01, 0.01, 4); }
  });
  R.put(0.2, -6.45, 0.15, 0.6, 0.6, () => sci.officeChair(K, 0x8a4a50));
  R.round(2.3, -hd + 0.65, 0.4, () => f.plant(K, 'ficus', 1.2, 0xe6d6b8, 2));
  R.round(-2.35, -hd + 0.65, 0.4, () => f.plant(K, 'monstera', 1.1, 0xe6d6b8, 2));
  R.onWall('b', () => {
    for (const s of [-1, 1]) R.at(0, 0, 0.2, 0, () => f.sconce(R, s * 2.75, 3.0, 0xffc070));
  });
  // incubating eggs under the right window
  R.put(4.6, -hd + 0.5, 0, 3.2, 0.8, () => {
    f.cabinet(K, 3.2, 1.0, 0.75, WALNUT, { n: 4, top: OAK });
    [[-1.05, 0xfbf0d8, 0x6ab86a], [0, 0xfff4e0, 0xe86a50], [1.05, 0xf0f4ff, 0x5a90e0]].forEach(([x, c, s], i) => {
      K.mat(PAL.brass, 'plain', F.metal); K.lathe(x, 1.0, 0, [[0.3, 0], [0.3, 0.06], [0.24, 0.12], [0, 0.12]], 20);
      K.mat(s, 'plain', F.glow); K.cyl(x, 1.12, 0, 0.2, 0.2, 0.01, 18, { b: 0 });
      R.mover(x, 1.13, 0, (k) => sci.egg(k, 0, 0, 0, 1.15, c, s), (m, t) => { const w = Math.max(0, Math.sin(t * 0.9 + i * 2.1) - 0.7) / 0.3; m.rotation.z = Math.sin(t * 14) * 0.12 * w; m.position.y = 1.15 + Math.sin(t * 1.5 + i) * 0.015; });
      R.G.mat(0xd8f0ff, 'plain'); const p = [[0.24, 0], [0.24, 0.4]]; for (let j = 1; j <= 6; j++) p.push([Math.cos((j / 6) * HP) * 0.24, 0.4 + Math.sin((j / 6) * HP) * 0.24]);
      R.G.lathe(x, 1.12, 0, p, 20);
      K.mat(PAL.brass, 'plain', F.metal); K.ball(x, 1.78, 0, 0.04, 0.04, 0.04, 8, 6);
      R.glow(x, 1.35, 0, s, 0.5, 0.25, 0.2);
    });
    for (const x of [-0.52, 0.52]) f.smallPlant(K, x, 1.0, 0.1, 0.6, null, 0x8a68b8);
  });
  R.lamp(4.6, 1.6, -hd + 1.2, 0xffd0a0, 2.5, 0.3);
  // specimen cabinet in the back-right corner
  R.put(7.3, -hd + 0.4, 0, 1.0, 0.6, () => f.bookshelf(K, 1.0, 3.0, 0.55, WALNUT, { base: 0.8, rows: 4, fill: (K, x0, x1, y, rh, r) => { for (let i = 0; i < 3; i++) sci.specimen(R, x0 + 0.13 + i * 0.27, y, 0.05, 1.05, [0x50e0a0, 0xff80b0, 0x60b0ff, 0xffc040][(i + r) % 4]); return true; } }));
}

function machines(R) {
  const { K, hw, hd } = R;
  R.put(-5.85, -hd + 0.55, 0, 1.5, 0.9, () => sci.mainframe(R, 1.5, 2.4, 0.85, IVORY, { glow: 0x50c0ff }));
  R.put(-4.25, -hd + 0.55, 0, 1.5, 0.9, () => sci.mainframe(R, 1.5, 2.4, 0.85, IVORY, { reels: false, mode: 3, glow: 0x50e0a0 }));
  R.put(-7.3, -hd + 0.5, 0, 1.0, 0.8, () => {
    sci.mainframe(R, 1.0, 3.2, 0.8, 0xd8cce0, { reels: false, mode: 5, glow: 0xc090ff });
    // blinking beacon
    K.mat(0x4a4a58, 'plain', F.metal); K.cyl(0, 3.2, 0, 0.15, 0.12, 0.1, 12);
    K.mat(0xff6040, 'plain', F.pulse); K.phase = 0.3; K.ball(0, 3.36, 0, 0.11, 0.12, 0.11, 12, 8);
  });
  R.lamp(-4.8, 1.6, -hd + 1.8, 0x70d0e0, 3.5, 0.35);
  // operator console
  R.put(-4.8, -4.3, 0, 2.2, 0.8, () => {
    f.table(K, 2.2, 0.8, 0.85, OAK);
    f.monitor(R, -0.5, 0.85, -0.05, 0.6, 0.42, 1, 0x50c0ff, IVORY, 0.15);
    f.monitor(R, 0.45, 0.85, -0.08, 0.5, 0.38, 4, 0xffb050, IVORY, -0.15);
    f.keyboard(K, -0.45, 0.85, 0.27, IVORY);
    f.paperStack(K, 0.9, 0.85, 0.2, 4);
  });
  R.put(-4.9, -3.4, Math.PI + 0.3, 0.6, 0.6, () => sci.officeChair(K, 0x4a6a98));
  sci.cable(K, [[-5.4, 0.03, -hd + 1], [-5.3, 0.03, -5.4], [-5.0, 0.03, -5.0], [-5.2, 0.03, -4.6], [-5.3, 0.8, -4.6]]);
  sci.cable(K, [[-4.2, 0.03, -hd + 1], [-4.0, 0.03, -5.3], [-4.3, 0.03, -4.7], [-4.3, 0.8, -4.6]], 0x6a5a90);
  sci.cable(K, [[-5.6, 2.4, -hd + 0.4], [-5.6, 2.6, -hd + 0.2], [-6.4, 3.4, -hd + 0.15], [-7.2, 3.3, -hd + 0.3]], 0x5a5a70, 0.04);
  // telescope by the side window
  R.round(-hw + 1.0, -4.4, 0.45, () => sci.telescope(K), { ry: -2.0 });
}

function library(R) {
  const { K, hw } = R;
  for (const s of [-1, 1]) {
    const ry = -s * HP;
    R.put(s * (hw - 0.4), 0.35, ry, 5.6, 0.6, () => {
      f.bookshelf(K, 5.6, 3.5, 0.55, WALNUT, { base: 0.75, rows: 5, bays: 4, pal: SHELF, fill: (K, x0, x1, y, rh, r, i) => {
        if ((r + i * 2 + (s > 0 ? 1 : 0)) % 7 === 3) { for (let j = 0; j < 4; j++) f.pokeball(K, x0 + 0.15 + j * 0.3, y, 0.05, 0.11, j === 2 ? 0x3a78d8 : 0xe2453a); return true; }
        if ((r * 3 + i + (s > 0 ? 2 : 0)) % 9 === 4) { for (let j = 0; j < 3; j++) sci.specimen(R, x0 + 0.2 + j * 0.38, y, 0.05, 1.1, [0x50e0a0, 0xffc040, 0x60b0ff][j]); return true; }
      } });
      // rolling ladder
      K.mat(PAL.brass, 'plain', F.metal); K.rod([-2.8, 3.3, 0.36], [2.8, 3.3, 0.36], 0.025, 0.025, 6);
      const lx = s * 1.2;
      K.mat(OAK, 'wood');
      for (const d of [-0.28, 0.28]) K.beam([lx + d, 0.05, 0.95], [lx + d, 3.35, 0.38], 0.06, 0.08, { b: 0.015 });
      for (let i = 1; i < 10; i++) { const t = i / 10; K.rod([lx - 0.28, 0.05 + t * 3.3, 0.95 - t * 0.57], [lx + 0.28, 0.05 + t * 3.3, 0.95 - t * 0.57], 0.022, 0.022, 6); }
      f.smallPlant(K, -2.3, 3.6, 0, 0.8); f.vine(K, -2.3, 3.62, 0.36, 0.9, 3);
      f.bookStack(K, 0, 3.6, 0.05, 2, SHELF); f.globe(R, 2.3, 3.6, 0, 0.25);
    });
    R.A.rect(s * (hw - 1.0), 1.55, 0.35, 0.35);
    R.onWall(s < 0 ? 'l' : 'r', () => {
      const c = -s * 0.35;
      f.picture(R, s < 0 ? 'stars' : 'chart', c + s * 0.9, 4.25, 1.3, 0.75, 0xc8963e, { t: 0.06, matte: false, px: 256 });
      if (s < 0) f.picture(R, 'diploma', c - s * 0.9, 4.25, 0.8, 0.6, TIMBER, { t: 0.05, px: 160 }); else f.picture(R, 'cork', c - s * 0.9, 4.25, 1.2, 0.75, TIMBER, { t: 0.06, matte: false, px: 256 });
    });
  }
  // reading corner, back right
  R.put(hw - 0.8, -4.6, -HP, 2.2, 0.7, () => {
    f.cabinet(K, 2.2, 0.9, 0.65, WALNUT, { rows: 2, n: 3, top: OAK });
    f.fan(R, -0.6, 0.9, 0, 0.5, 0x8a68b8); f.bookStack(K, -0.05, 0.9, 0, 4, SHELF);
    sci.bellJar(R, 0.55, 0.9, 0, 0.2, 0.45, (x, y, z) => { K.mat(0xc8b088, 'stone'); K.ball(x, y + 0.14, z, 0.12, 0.13, 0.07, 12, 8); K.mat(0x8a7050, 'stone'); K.tube(Array.from({ length: 24 }, (_, i) => { const a = i * 0.5, r = 0.11 - i * 0.0045; return [x + Math.cos(a) * r, y + 0.14 + Math.sin(a) * r, z + 0.07 - r * 0.2]; }), 0.015, 4); });
  });
  // front-left: map and filing
  R.onWall('l', () => {
    f.picture(R, 'map', -4.3, 2.75, 2.8, 2.0, TIMBER, { t: 0.12, matte: false, px: 512 });
    f.pendant(R, -2.55, 3.9, 0.6, 0.5, 0xffc070, { shade: SAGE });
  });
  R.put(-hw + 0.45, 4.3, HP, 2.0, 0.7, () => {
    for (let i = -1; i <= 1; i++) { K.push(i * 0.64, 0, 0); const h = sci.filing(K, [0x7a9a8a, 0x8aa898, 0x7a9a8a][i + 1], 3); K.pop(); if (i === 0) f.fan(R, 0, h, 0, 0.4); else if (i < 0) f.paperStack(K, -0.64, h, 0, 5); else f.smallPlant(K, 0.64, h, 0, 0.7, FLOWERS[2]); }
  });
  // front-right: chalkboard
  R.onWall('r', () => {
    f.picture(R, 'chalk', 4.6, 3.45, 2.8, 1.6, TIMBER, { t: 0.12, matte: false, px: 512 });
    K.mat(TIMBER, 'wood'); K.box(4.6, 2.55, 0.12, 3.0, 0.06, 0.2, { b: 0.015 });
    for (let i = 0; i < 4; i++) { K.mat([0xffffff, 0xffe08a, 0xffa0a0, 0xa0d0ff][i], 'plain'); K.rod([3.8 + i * 0.3, 2.6, 0.15], [3.9 + i * 0.3, 2.6, 0.16], 0.015, 0.015, 5); }
    K.mat(0x6a5a50, 'plain'); K.box(5.4, 2.62, 0.14, 0.22, 0.07, 0.1, { b: 0.01 });
    f.pendant(R, 2.55, 3.9, 0.6, 0.5, 0xffc070, { shade: SAGE });
  });
}

function research(R) {
  const { K, hw, hd } = R;
  // the aide's worktable
  R.put(-4.7, 2.5, 0, 2.4, 1.3, () => {
    sci.desk(K, 2.4, 1.3, 0.92, OAK, 0xd8a870);
    f.openBook(R, 0.1, 0.92, 0.2, -0.15, 0x3f6a98);
    sci.microscope(K, -0.75, 0.92, -0.15, 0.5);
    sci.testTubes(K, 0.7, 0.92, -0.35, -0.2);
    f.flask(K, 0.95, 0.92, 0.15, 1.2, 0x50e0a0); f.flask(K, 0.7, 0.92, 0.35, 0.9, 0xff70a0);
    R.many(2, 6, 0.95, 1.25, 0.15, 0x80ffc0, 0.025, { a: 0.5, b: 0.04, k: 1.5 });
    R.lamp(0.9, 1.3, 0.3, 0x60e0a0, 1.8, 0.4);
    f.bookStack(K, -0.1, 0.92, -0.38, 4, SHELF);
    f.papers(R, -0.7, 0.92, 0.35, 3);
    sci.deskLamp(R, 0.3, 0.92, -0.45, 0, false);
  });
  R.round(-4.8, 1.45, 0.25, () => f.stool(K, WALNUT, PLUM, 0.6));
  // stacks of notes waiting to be filed
  R.rug('study', ['#5a6a8a', '#ecd8b0', '#c88a50', '#444e6e'], -4.7, 2.6, 3.8, 3.2);
  R.round(-5.9, 4.6, 0.4, () => { f.bookStack(K, 0, 0, 0, 7, SHELF, 1.3); f.bookStack(K, 0.45, 0, 0.2, 4, SHELF, 1.2); f.paperStack(K, 0.1, 0, 0.5, 6); });
  // terrarium
  R.put(hw - 0.75, 4.9, -HP, 2.4, 1.05, () => sci.terrarium(R, 2.4, 1.05, 0.95, WALNUT));
  R.lamp(hw - 1.8, 1.6, 4.6, 0xc8f0a0, 2.8, 0.35);
  // reading nook
  K.mat(0x8a6a4a, 'cloth'); K.cyl(4.1, 0, 4.0, 1.8, 1.8, 0.024, 40, { b: 0.01 });
  R.flat('nook', ART.emblemRug('#8a5a48', '#ecd8b0', '#d0a050'), 4.1, 0.028, 4.0, 3.6, 3.6, { round: true, px: 384 });
  R.round(4.1, 4.0, 0.6, () => {
    f.roundTable(K, 0.62, 0.62, WALNUT);
    sci.orrery(R, 0, 0.62, -0.05, 0.36);
    f.openBook(R, 0.05, 0.62, 0.38, 0.2, 0x3f6a98);
  });
  R.put(2.75, 3.4, 1.15, 1.1, 1.0, () => f.sofa(K, 1.15, 0x8a4a50, [0xe0b050, 0xf4e8d0], { d: 1.0 }));
  R.put(5.2, 3.0, -0.9, 1.1, 1.0, () => f.sofa(K, 1.15, SAGE, [0xe0b050, 0xf4e8d0], { d: 1.0 }));
  R.round(-hw + 0.8, hd - 0.8, 0.45, () => f.plant(K, 'palm', 1.0, 0x8a68b8, 2));
  R.round(2.5, hd - 0.6, 0.35, () => f.plant(K, FLOWERS[1], 0.9, 0xe6d6b8, 2));
  R.round(-2.5, hd - 0.6, 0.35, () => f.plant(K, FLOWERS[2], 0.9, 0xe6d6b8, 2));
  // delivery crates
  R.put(-4.3, hd - 0.8, 0.2, 1.0, 0.9, () => { crate(K, 0.85, 0xc89a68); K.push(0.05, 0.85, 0, 0.5); crate(K, 0.55, 0xd8aa78); K.pop(); });
}
