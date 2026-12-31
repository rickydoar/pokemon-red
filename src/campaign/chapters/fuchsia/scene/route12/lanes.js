import { noise } from '../../../../../core.js';
import { FX, mul } from '../../../../../hd/town/kit.js';
import { PAL, FLOWERS, gableRoof, gableFill, windowUnit } from '../../../../../hd/town/parts.js';
import { barrel, crate, bench, routeLantern, signpost, hayBale, cart, sunflower, scarecrow, vegPatch, well, woodpile } from '../../../../../hd/town/props.js';
import { breeze } from '../../../../../hd/world/regions/cape/fx.js';
import { kiteShape, kiteStall, mast, pinwheel, stake, tent, logSeat, campfire, pack, campTable, supplies, picnic } from '../../../../../hd/world/trails/cape/props.js';
import { fruitTree, fruitBasket, arbor, marker, lookout, telescope } from '../../../../../hd/world/trails/pallet/props.js';
import { hive } from '../../../../../hd/world/trails/cerulean/props.js';
import { picnicTable, milestone, flowerCart, produceStack, birdBath, sundial } from '../../../../../hd/world/regions/viridian/props.js';
import { SITES } from '../../layout/route12.js';
import { Q, HP, TAU, count, face, armTo, sphere } from './ctx.js';
import { contours, resample, runs } from './contour.js';
import { hedge, fence, fieldGate } from './edges.js';
import { windmill, windpump } from './landmarks.js';
import { butterflies } from './life.js';

// Routes 13 to 15: fenced lanes, the hedge maze, the windy pasture and Kite Meadow.

const PINK = [0xff5aa0, 0xff8ac0, 0xffd0e4], WARM = [0xffc93a, 0xfff6dc, 0xff8a3a], COOL = [0x8ab0ff, 0xffffff, 0xc8a0ff];
const BRIGHT = [0xe8503a, 0xf6c445, 0x3f8ad0, 0x5ab86a, 0xb46ad8, 0xff8a3a];
const MEADOW = [-8, 98], HIDE = [-82.6, 79.4];

/** Which edging belongs at a point on the outline. */
function styleAt(B, x, z) {
  const { def: D } = B;
  if (z < 56.5 && x > 48) return null;                       // open beach at the landing
  if (x < -121) return null;                                 // the gate to Fuchsia
  if (Math.hypot(x - HIDE[0], z - HIDE[1]) < 3.2) return null; // leafy screen instead
  if (B.wet(x, z) < 2.5) return null;
  const trail = D.trailSet.d(x, z, 4) < D.main.d(x, z, 4);
  const n = noise(x * 0.07 + 5, z * 0.07);
  if (trail && x > 0) return 'maze';
  if (x > -8) {
    if (Math.hypot(x - 40, z - 80) < 10 || Math.hypot(x - 14, z - 62) < 9) return 'hedge';
    return n > 0.62 ? 'hedge' : n < 0.36 ? 'cross' : 'ranch';
  }
  if (x > -44 || (x > -50 && z > 108)) {
    if (Math.hypot(x - MEADOW[0], z - MEADOW[1]) < 10) return Math.sin(Math.atan2(z - MEADOW[1], x - MEADOW[0]) * 3 + 1) > 0.3 ? null : 'split';
    return trail ? 'split' : 'ranch';
  }
  if (x < -94) return 'white';
  if (z < 82 && x < -70) return 'wild';
  return n > 0.45 ? 'bloom' : 'white';
}

const HEDGES = {
  maze: { h: 2.1, w: 1.2, pal: 7, flowers: [0xffffff, 0xffd84a, 0xff9ab0], nf: 0.05, wild: 0.25 },
  hedge: { h: 1.35, w: 1.1, pal: 7, flowers: WARM, nf: 0.06 },
  bloom: { h: 1.3, w: 1.1, pal: 7, flowers: PINK, nf: 0.12 },
  wild: { h: 2.0, w: 1.4, pal: 7, wild: 1 },
};

function edging(B) {
  const d = (x, z) => B.def.open.d(x, z, 6);
  for (const loop of contours(d, [-132, 50, 82, 120], 0.75, 0.35)) {
    const P = resample(loop, 1.0, true);
    // smooth out flicker between styles
    const raw = P.map(([x, z]) => styleAt(B, x, z)), n = P.length, lab = raw.slice();
    for (let pass = 0; pass < 2; pass++) for (let i = 0; i < n; i++) {
      if (lab[i] === null || lab[i] === lab[(i + n - 1) % n]) continue;
      let k = 0; while (k < n && lab[(i + k) % n] === lab[i]) k++;
      const before = lab[(i + n - 1) % n];
      if (k < 5 && before !== null) for (let j = 0; j < k; j++) lab[(i + j) % n] = before;
    }
    const idx = new Map(P.map((p, i) => [p[0] + ',' + p[1], lab[i]]));
    for (const r of runs(P, (x, z) => idx.get(x + ',' + z))) {
      if (r.pts.length < 3) continue;
      if (HEDGES[r.kind]) {
        // keep each piece within its foliage cell
        for (let i = 0; i < r.pts.length - 1; i += 24) hedge(B, r.pts.slice(i, i + 25), d, HEDGES[r.kind]);
      } else fence(B, r.pts, r.kind, r.closed);
      // flowers and shrubs behind the fences
      if (!HEDGES[r.kind]) for (let i = 1; i < r.pts.length - 1; i += 2) {
        const [x, z] = r.pts[i], e = 0.5, gx = d(x + e, z) - d(x - e, z), gz = d(x, z + e) - d(x, z - e), l = Math.hypot(gx, gz) || 1, o = B.rnd(1.1, 2.6);
        const px = x + (gx / l) * o, pz = z + (gz / l) * o;
        if (!B.free(px, pz, 0.4) || B.roll() > 0.6 * Math.min(1, Q + 0.2)) continue;
        const tints = r.kind === 'white' ? [2, 7, 2, 4] : r.kind === 'split' ? [1, 0, 5] : [0, 1, 3, 6, 5];
        if (B.roll() < 0.18) B.plant(r.kind === 'white' ? 'hibiscus' : 'bush', px + (gx / l), pz + (gz / l), B.rnd(0.8, 1.2), { space: 1, variant: 0 });
        else if (B.roll() < 0.25) B.plant(x < -8 && x > -48 ? 'drygrass' : 'tuft', px, pz, B.rnd(1, 1.4), { space: 0.5 });
        else B.plant('flowers', px, pz, B.rnd(0.9, 1.4), { tint: tints[Math.floor(noise(px * 0.1, pz * 0.1) * 9) % tints.length], space: 0.6 });
      }
    }
  }
}

const lamp = (B, x, z, tx, tz) => { B.put(x, z, armTo(x, z, tx, tz), (K) => routeLantern(K), { space: 0.8 }); };
const sign = (B, x, z, arms) => B.put(x, z, 0, (K, C) => signpost(C, arms.map(([t, tx, tz]) => [t, armTo(x, z, tx, tz)])), { space: 1 });
const seat = (B, x, z, tx, tz, col) => B.put(x, z, face(x, z, tx, tz), (K) => bench(K, col), { space: 1.2 });
const pole = (B, x, z, h, kind) => {
  const t = B.put(x, z, 0, (K) => mast(K, h), { space: 0.6 });
  if (kind === 'sock') B.banners.sock(t, 2.4, 0.36); else if (kind) B.banners.pennant(kind, t, 2.6, 0.8, 0.4);
  return [t[0], t[1] - 1.1, t[2]];
};
const kite = (B, x, z, name, dist, up, size, side) => B.banners.kite(name, B.put(x, z, 0, (K) => stake(K), { space: 0.3 }), dist, up, size, side);

/** Perch for the bird keepers' flocks. */
function perch(K, h = 2.6) {
  K.mat(0x8a6040, 'wood'); K.cyl(0, -0.3, 0, 0.09, 0.07, h + 0.3, 7); K.rod([-0.6, h, 0], [0.6, h, 0], 0.05, 0.05, 6, { bottom: true });
  K.mat(0xc8a060, 'rope'); K.rod([-0.3, h, 0], [0.3, h, 0], 0.065, 0.065, 6);
  K.mat(0xb04a3a, 'cloth'); K.tube([[0.4, h, 0], [0.42, h - 0.5, 0.03], [0.38, h - 0.8, 0]], 0.02, 3);
}
function birdHouse(K, col) {
  K.mat(0x8a6040, 'wood'); K.box(0, 0.9, 0, 0.12, 2.4, 0.12, { b: 0.02 });
  K.mat(col, 'wood'); K.box(0, 2.3, 0, 0.45, 0.5, 0.4, { b: 0.02 });
  K.mat(0x2a2020); K.ball(0, 2.35, 0.2, 0.08, 0.08, 0.02, 8, 4);
  K.mat(0xc85a3a, 'clay'); for (const s of [-1, 1]) K.rbox(s * 0.15, 2.65, 0, 0.4, 0.05, 0.55, 0, 0, -s * 0.7, { b: 0.01 });
}

/** Small red barn, 7 x 9. */
function barn(K) {
  const hw = 3.5, hd = 4.5, H = 3.6, red = 0xb84a38, wh = 0xf6eedc;
  K.mat(0xa89c8c, 'masonry'); K.box(0, -0.6, 0, hw * 2 + 0.2, 2, hd * 2 + 0.2, { b: 0.05 });
  K.mat(red, 'boards'); K.box(0, H / 2 + 0.2, 0, hw * 2, H - 0.4, hd * 2, { b: 0.03, ao: 0.2, grain: 1 });
  K.push(0, 0, 0, HP);
  const R = gableRoof(K, { hl: hd, hd: hw, y: H, rise: 3, over: 0.6, gover: 0.5, flare: -0.3, sagY: 0.1, col: 0x6a7484, alt: 0x7a8494, trim: wh, barge: wh, lite: true, tw: 0.8, step: 0.55 });
  K.pop();
  for (const s of [1, -1]) {
    K.push(0, 0, s * hd, s > 0 ? 0 : Math.PI);
    K.mat(red, 'boards'); gableFill(K, R, hw, H, s * hd);
    K.mat(mul(red, 0.85), 'planks'); K.box(0, 1.6, 0.05, 3, 2.8, 0.1, { b: 0.02, grain: 1 });
    K.mat(wh, 'wood');
    for (const x of [-1.5, 0, 1.5]) K.box(x, 1.6, 0.12, 0.16, 2.9, 0.08, { b: 0 });
    for (const y of [0.25, 3]) K.box(0, y, 0.12, 3.15, 0.16, 0.08, { b: 0 });
    for (const q of [-0.75, 0.75]) { K.beam([q - 0.7, 0.3, 0.13], [q + 0.7, 2.95, 0.13], 0.12, 0.06, { up: [0, 0, 1], b: 0 }); K.beam([q - 0.7, 2.95, 0.13], [q + 0.7, 0.3, 0.13], 0.12, 0.06, { up: [0, 0, 1], b: 0 }); }
    for (const x of [-hw, hw]) K.box(x, H / 2 + 0.2, 0.03, 0.22, H - 0.4, 0.12, { b: 0 });
    K.box(0, H + 1.1, 0.05, 1.3, 1.3, 0.1, { b: 0.02 }); K.mat(0x3a2a24); K.box(0, H + 1.1, 0.1, 1.05, 1.05, 0.04, { b: 0 });
    K.mat(0xe6c060, 'thatch'); K.ball(0, H + 0.75, 0.15, 0.5, 0.2, 0.2, 8, 4);
    K.pop();
  }
  for (const s of [1, -1]) { K.push(s * hw, 0, 0, s * HP); for (const x of [-2.2, 2.2]) windowUnit(K, x, 2.1, 1, 1, { flat: true, trim: wh }); K.pop(); }
  K.mat(wh, 'wood'); K.box(0, R.top + 0.4, 0, 1.1, 1.1, 1.1, { b: 0.03 });
  K.mat(0x6a7484, 'shingle'); K.lathe(0, R.top + 0.95, 0, [[1, 0], [0, 0.9]], 4, { a0: Math.PI / 4 });
  K.mat(PAL.iron); K.rod([0, R.top + 1.7, 0], [0, R.top + 2.7, 0], 0.03, 0.03, 4); K.box(0, R.top + 2.5, 0, 1, 0.06, 0.04, { b: 0 });
}

function bales(B, x, z, n, r) {
  for (let i = 0; i < n; i++) {
    const a = B.rnd(0, TAU), d = B.rnd(0, r), px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d;
    if (B.walk(px, pz) > 2.5 && B.free(px, pz, 1)) B.put(px, pz, B.rnd(0, 3), (K) => hayBale(K), { space: 1.2, s: B.rnd(1.1, 1.4) });
  }
}

function route13(B) {
  const at = B.def.at;
  sign(B, 53.6, 67.2, [['HEDGE MAZE', 58, 80], ['FUCHSIA', 30, 62]]);
  lamp(B, 69.4, 64, 64, 62); lamp(B, 34.8, 56.8, 40, 62); lamp(B, 8.8, 85, 14, 80); lamp(B, -4, 56.8, -4, 62);
  // an orchard in the crook of the lane
  for (const [x, z, c] of [[22, 69.5, 0xe8402e], [27.5, 72, 0xf59a2a], [32, 69.5, 0xe8402e], [24, 73.5, 0xe8c040]]) B.put(x, z, 0, (K) => fruitTree(K, c, 1.05), { space: 2.2 });
  B.put(29.5, 74.3, 0.4, (K) => { fruitBasket(K); K.push(0.8, 0, 0.2); fruitBasket(K, 0xf59a2a); K.pop(); });
  // bird keeper's corner
  B.put(at.bird1[0] + 1.5, 74.6, 0.2, (K) => perch(K)); B.put(at.bird1[0] - 2, 74.6, -0.3, (K) => perch(K, 2.1));
  B.put(50.5, 76, -1.9, (K, C) => lookout(C), { space: 3 });
  B.put(47, 88.5, 0.5, (K) => birdHouse(K, 0x6aa8d8)); B.put(35, 89.8, 2.5, (K) => birdHouse(K, 0xf0c050));
  // the picnicker
  B.put(at.lass[0], at.lass[1] + 0.2, 0.2, (K) => {
    K.mat(0xe85a4a, 'gingham'); K.grid(4, 4, (u, v) => [(u - 0.5) * 2.6, 0.07, (v - 0.5) * 2.2], { n: () => [0, 1, 0], su: 2.6, sv: 2.2 });
    K.mat(0xc89a58, 'thatch'); K.box(-0.8, 0.25, 0.5, 0.6, 0.36, 0.4, { b: 0.05 }); K.torus(-0.8, 0.43, 0.5, 0.22, 0.025, 8, 4, Math.PI);
    K.mat(0xffffff, 'plain', FX.gloss); for (const [a, b] of [[0.7, -0.4], [0.6, 0.5]]) K.cyl(a, 0.07, b, 0.16, 0.2, 0.03, 10);
    K.mat(0xe8402e, 'plain', FX.gloss); K.ball(0.7, 0.16, -0.4, 0.07, 0.07, 0.07, 6, 4);
  }, { space: 1.5 });
  B.mow(at.lass[0], at.lass[1], 1.3, 1.1);
  B.put(5.5, 68.5, 1.2, (K, C) => picnic(K, C.gy), { space: 2 });
  B.put(1, 70, 0.3, (K) => picnicTable(K), { space: 1.6 });
  seat(B, 20.5, 56, 14, 62, 0xd86048);
  // kitchen garden south of the maze
  B.put(30, 104.5, Math.PI, (K, C) => vegPatch(C, 6, 4), { space: 4 });
  B.put(39, 104.5, Math.PI, (K, C) => vegPatch(C, 6, 4), { space: 4 });
  B.put(47, 104, 0.4, (K, C) => well(C), { space: 2 });
  B.put(22, 103, 0.3, (K) => cart(K), { space: 1.8 });
  for (let i = 0; i < count(16); i++) B.put(27 + i * 1.1 * (16 / count(16)), 101.6 + (i % 2) * 0.3, Math.PI + B.rnd(-0.3, 0.3), (K) => sunflower(K, B.rnd(2.4, 3)), { space: 0.3 });
  // garden enclosed by the maze
  B.put(26, 88.5, 0, (K) => sundial(K), { space: 1 });
  for (const [x, z] of [[21, 89.5], [23, 90.2], [31, 87.5]]) B.put(x, z, B.rnd(0, 3), (K) => hive(K), { space: 0.8 });
  for (const [x, z] of [[19.6, 87], [29, 87]]) B.L(x, z).topiary(x, B.h(x, z), z, 0.8, { cone: true, h: 3.2, pal: 2 });
  for (const [x, z] of [[64, 78], [64, 88], [52, 84], [48, 102], [24, 102], [8, 96], [8, 88]]) B.plant('cypress', x, z, 0.6, { variant: 1, space: 1.2 });
  // inner maze walls in the enclosed garden
  for (const [x, z, r] of [[22, 86.6, 0], [25.4, 86.6, 0], [28.8, 90.4, 0], [32, 90.4, 0]]) B.plant('hedge', x, z, 1.1, { r, variant: 1, space: 1.2 });
  // arches over the maze
  B.put(58, 72, 0, (K, C) => arbor(C, 3.3, FLOWERS[1]), { space: 0 });
  B.put(14, 89, 0, (K, C) => arbor(C, 3.3, FLOWERS[0]), { space: 0 });
  B.put(65, 97, -2.3, (K) => { crate(K, 0.8); K.push(0.9, 0, 0.2); barrel(K); K.pop(); }, { space: 1.2 });
  B.put(46, 70.5, -HP, (K) => milestone(K));
  // sunflowers north of the lane
  for (let i = 0; i < count(22); i++) { const x = B.rnd(24, 44), z = B.rnd(52.5, 56); if (B.free(x, z, 0.4) && B.wet(x, z) > 4) B.put(x, z, B.rnd(-0.4, 0.4), (K) => sunflower(K, B.rnd(1.6, 2.3)), { space: 0.4 }); }
  B.put(33, 54, 0.2, (K) => scarecrow(K), { space: 1 });
}

function route14(B) {
  const at = B.def.at;
  windmill(B, ...SITES.mill, face(...SITES.mill, -30, 92), { s: 1.05 });
  windmill(B, ...SITES.mill2, face(...SITES.mill2, -30, 100), { s: 1.15, cap: 0x3f7f9a, stripe: 0x3a78c0, lite: true });
  windmill(B, ...SITES.mill3, face(...SITES.mill3, -40, 100), { s: 1.3, cap: 0x5a8a50, stripe: 0x4f9a6a, lite: true });
  windpump(B, -42, 80, face(-42, 80, -30, 70), 10);
  windpump(B, 2, 80, face(2, 80, -20, 70), 9);
  B.put(-44, 122, face(-44, 122, -34, 104), (K) => barn(K), { space: 7 });
  B.put(-37, 118, 2.6, (K) => produceStack(K), { space: 1.3 });
  B.put(-51, 117, 0.6, (K) => cart(K), { space: 1.8 });
  bales(B, -18, 88, 5, 5); bales(B, -40, 90, 4, 4); bales(B, 4, 108, 5, 6); bales(B, -20, 116, 4, 5); bales(B, -16, 70, 3, 4); bales(B, -60, 118, 3, 4);

  lamp(B, -22, 67.8, -28, 64); lamp(B, -35.6, 78, -30, 78); lamp(B, -41, 109.6, -41, 104); lamp(B, -24.4, 90, -30, 90);
  sign(B, -21.5, 95.6, [['KITE MEADOW', -8, 98], ['FUCHSIA', -50, 104]]);
  B.put(-24.3, at.bird2[1] - 2, HP, (K) => perch(K, 2.8)); B.put(-24.3, at.bird2[1] + 2.2, HP, (K) => perch(K, 2.3));
  B.put(-23, at.bird2[1] + 4, -HP, (K) => telescope(K));
  pole(B, -37, 70, 7, 'sock'); pole(B, -38.5, 112, 7, 'f1');
  B.put(-35.4, 86, -HP * 0.7, (K) => fieldGate(K, 2.6), { space: 1 });
  seat(B, -30, 114.6, -30, 104);
  // a paddock fence running off into the pasture
  fence(B, [[-24.8, 74], [-16, 72], [-14, 68]], 'split');
  fence(B, [[-36, 92], [-46, 92]], 'split');

  // ---- Kite Meadow ----
  const [mx, mz] = MEADOW, around = (a, r) => [mx + Math.cos(a) * r, mz + Math.sin(a) * r];
  const g1 = pole(B, -19, 96, 5.6, 'f1'), g2 = pole(B, -19, 104, 5.6, 'f2');
  B.banners.bunting(g1, g2, 0.6, 12);
  { const [x, z] = around(-1.2, 9.6), top = B.put(x, z, face(x, z, mx, mz), (K) => kiteStall(K), { space: 2.8 }); B.banners.pennant('f3', top, 2.4, 0.8, 0.4); B.banners.kite('kite', top, 16, 5, 1.8, 3); }
  { const [x, z] = around(0.75, 10.5); B.put(x, z, face(x, z, mx, mz), (K) => tent(K, 0xe8863a, 0xfff0d4), { space: 2.6 }); }
  { const [x, z] = around(1.45, 9.2); B.put(x, z, 0, (K) => campfire(K), { space: 1.6 }); const y = B.h(x, z); B.fire(x, y + 0.15, z, 1.1); B.smoke(x, y + 2.2, z);
    B.put(x - 2.2, z + 0.3, HP + 0.2, (K) => logSeat(K)); B.put(x + 0.4, z + 2.2, 0.1, (K) => logSeat(K)); }
  { const [x, z] = around(2.05, 9.4); B.put(x, z, face(x, z, mx, mz), (K) => campTable(K), { space: 1.3 }); B.put(x - 1.8, z - 0.6, 0.5, (K) => supplies(K), { space: 1.2 }); }
  { const [x, z] = around(-0.35, 9.5); B.put(x, z, face(x, z, mx, mz) + 0.4, (K, C) => picnic(K, C.gy), { space: 2 }); }
  B.put(at.camper[0] + 1.3, at.camper[1] + 1.2, -2.2, (K) => pack(K, 0x4a8a5a), { space: 0.4 });
  kite(B, at.camper[0] + 1.6, at.camper[1] - 0.6, 'kite2', 14, 7, 1.5, -2);
  kite(B, ...around(-2.1, 8.5), 'kite', 20, 10, 2.1, -5);
  kite(B, ...around(0.2, 8.6), 'kite2', 18, 11, 2.2, 6);
  kite(B, ...around(2.5, 9), 'kite', 16, 9, 1.7, 7);
  kite(B, -42, 97.5, 'kite', 18, 14, 2.2, -3);
  const m1 = pole(B, ...around(-1.9, 9.5), 6, 'sock'), m2 = pole(B, ...around(-0.7, 10.5), 6, 'f2'), m3 = pole(B, ...around(0.35, 10), 6, 'f3');
  B.banners.bunting(m1, m2, 0.8, 16); B.banners.bunting(m2, m3, 0.8, 14);
  for (let i = 0; i < count(18); i++) { const [x, z] = around(-2.6 + i * (5.2 / count(18)), B.rnd(7.6, 8.8)); if (B.free(x, z, 0.3)) B.put(x, z, face(x, z, mx, mz) + B.rnd(-0.4, 0.4), (K) => pinwheel(K, i, B.rnd(1.1, 1.7)), { space: 0.3 }); }
  { const [x, z] = around(1.0, 8.2); B.put(x, z, 0.8, (K) => { K.push(0, 0.12, 0, 0, -1.45); kiteShape(K, 0.7, BRIGHT[4], BRIGHT[1], 0.8); K.pop(); }, { space: 1 }); }
  seat(B, ...around(-2.4, 8.4), mx, mz, 0xe0a040);
  for (let i = 0; i < count(40); i++) { const [x, z] = around(B.rnd(0, TAU), B.rnd(3, 12)); if (B.free(x, z, 0.5) && B.clear(x, z, 2.2) && B.ctx.road(x, z) > 0.5) B.plant('flowers', x, z, B.rnd(0.9, 1.3), { tint: B.pick([1, 0, 5, 3, 6]), space: 0.6 }); }
  B.object(breeze(-50, 60, 10, 120), 90, sphere(-20, 3, 90, 40));
}

function route15(B) {
  const at = B.def.at;
  lamp(B, -57.6, 96, -52, 96); lamp(B, -46, 78, -52, 84); lamp(B, -66, 89.6, -66, 84); lamp(B, -78.4, 92, -84, 92); lamp(B, -92, 108.2, -92, 100); lamp(B, -100, 91.8, -100, 100); lamp(B, -114, 108.2, -114, 100);
  // flower garden in the bend
  B.put(-66, 97, 0, (K) => birdBath(K), { space: 1 });
  for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU, x = -66 + Math.cos(a) * 4, z = 97 + Math.sin(a) * 3; B.L(x, z).topiary(x, B.h(x, z) + 0.45, z, 0.8, { h: 0.65, flowers: i % 2 ? PINK : COOL, pal: 7, every: 3 }); B.take(x, z, 1); }
  B.put(at.beauty[0] + 3, 77.6, 0.2, (K) => flowerCart(K), { space: 1.6 });
  seat(B, -74, 90.2, -74, 84, 0xe88aa8);
  B.put(-43.8, 86, -HP, (K) => milestone(K));
  // the biker's corner
  B.put(-101, 110, Math.PI, (K) => {
    K.mat(0x2e2e36, 'plain'); for (let i = 0; i < 3; i++) { K.push(0, 0.15 + i * 0.26, 0, 0, HP); K.torus(0, 0, 0, 0.35, 0.14, 12, 6); K.pop(); }
    K.push(1.3, 0, 0.2); barrel(K, 1, 0x6a7a8a); K.pop(); K.push(-1.2, 0, 0.1, 0.3); crate(K, 0.7, 0x8a7a6a); K.pop();
  }, { space: 1.8 });
  B.put(-96, 109.5, 0, (K) => woodpile(K, 2), { space: 1.2 });
  // approach to Fuchsia: blossom beds and lamp pairs
  for (const s of [-1, 1]) for (let i = 0; i < 5; i++) {
    const x = -104 - i * 3.6, z = 100 + s * 9.4;
    if (B.free(x, z, 0.8)) { B.L(x, z).topiary(x, B.h(x, z) + 0.5, z, 0.9, { h: 0.75, flowers: PINK, pal: 7, every: 3, bs: 0.34 }); B.take(x, z, 1); }
  }
  B.put(-110, 90.5, 0, (K, C) => marker(C, 'FUCHSIA CITY'), { space: 1 });
  for (const s of [-1, 1]) for (const x of [-106, -116]) B.plant('cypress', x, 100 + s * 12, 0.8, { variant: 0, space: 1.5 });
  seat(B, -86, 110.2, -84, 100, 0xe88aa8);
}

export function buildLanes(B) {
  edging(B);
  route13(B); route14(B); route15(B);
  const g = (x, z, r, n) => [x, B.h(x, z), z, r, n];
  B.object(butterflies([g(40, 80, 6, 6), g(14, 62, 5, 5), g(26, 88, 5, 6), g(-30, 104, 6, 5), g(-8, 98, 6, 6), g(-66, 95, 6, 7), g(-108, 100, 8, 8), g(52, 62, 5, 4)], [0xffd040, 0xff8a40, 0xffffff, 0x80b0ff, 0xff80b0]), 120, sphere(-30, 2, 85, 110));
}
