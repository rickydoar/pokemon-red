import { mul, archPts } from '../../../../../../hd/town/kit.js';
import { LOW } from '../../../scene/tower/core.js';
import { TFX } from '../../../scene/tower/mat.js';
import { buildShell, buildExits, nook, lancet } from '../../../scene/tower/shell.js';
import { graveRow } from '../../../scene/tower/rows.js';
import { HP, TAU, GOLD, BLOOMS, WAX, candle, candles, bouquet, censer, candelabra, vase, petals, runner, pew, shimenawa, crescent, stone, metal, grave } from '../../../scene/tower/props.js';
import { count } from '../../../scene/tower/fx.js';
import { F3 as T } from '../plan.js';
import { begin, rows, mid, lamp, prop, edgeDress, fog, wisps, border, cushion, numberFloors, votive, bigCandle, candleWall, garland, table, book } from './kit.js';

// 3F: amber candlelight everywhere, a tiered votive pyramid in the middle and the candle keeper's shrine to the east.

const AMBER = 0xff9a48;
const HALL = { H: 6.5, wall: 0x94849c, trim: 0xb8a8b8, dado: 0x6e5a70, glass: 0xc8a0e0, moon: 0xc0a0ff, cloth: 0x7a3a50, band: GOLD, flame: AMBER, nicheCandles: 0.5 };
const SHRINE = { ...HALL, H: 6 };

export function build3F(ctx) {
  const C = begin(ctx, T, {
    seed: 63, key: 0.6, flame: AMBER, wisp: 0xffb070, mist: 0xa888c0, grime: 0.2, follow: [0.13, 0.1, 0.14], abyss: 0x3a2040,
    floor: { a: 0x84788c, b: 0x7a6e84, c: 0x908098, path: 0x9c8ea4, moss: 0x6a5a68, inlay: 0xa08c9c, scale: 1.5, cracks: 0.12, polish: 0.1 },
  }, { stone: 0xa89cb0, col: 0xffc890 });
  const [x0, z0, x1, z1] = T.hall, [sx] = mid(T.altar);
  const feats = [...C.feats, nook(C, sx, T.shrine[1], 0, 1, 5, 1.2, shrineBack),
    { at: [1, z0], w: 7, build: candleWall }, { at: [-6, z1], w: 7, build: candleWall }, { at: [x1, 10.5], w: 6, build: candleWall }];
  buildShell(C, (x, z, b) => (x > x1 + 0.1 ? { ...SHRINE, fill: b.len < 4 ? null : ['window', 'banner', 'sconce'] }
    : { ...HALL, fill: b.len < 4 ? null : x < x0 ? ['niches', 'plain', 'sconce'] : [candleWall, 'window', 'niches', 'banner', candleWall, 'window'] }), feats);
  buildExits(C);
  numberFloors(C, '3F', { side: { down: -1, up: 1 } });

  const st = { kinds: ['pillar', 'slab', 'gorinto', 'roofed', 'jizo'], cols: [0xb8acb8, 0xa89cb0, 0xc0b0b4], kerb: 0xa090a4, bed: 0x746478, tilt: 0.03, care: 0.7, candle: 1, incense: 0.15, sotoba: 0.25, moss: 0.1, flame: AMBER, every: 4, lamp: 'candelabra', fill: 0.5, power: 1.3, blooms: [BLOOMS[1], BLOOMS[3], BLOOMS[0]], petals: [0xffd890, 0xfff0d0] };
  rows(C).forEach((g, i) => {
    const long = g[2] - g[0] > 12;
    graveRow(C, g, { ...st, phase: i, spine: long ? 0.5 : 0, gap: long ? 1.8 : 1.65 }, long ? (k, n) => (k === (g[0] <= x0 ? n - 1 : 0) ? (C2) => bigCandle(C2, 1.3, 0.24, { power: 1.6, reach: 8 }) : k % 4 === 2 ? (C2) => bigCandle(C2, 0.8, 0.16, { power: 0 }) : null) : null);
  });
  pyramid(C);
  shrine(C, sx);
  vestry(C);

  // votive stands against the walls
  for (const [x, z, ry] of [[1, z0 + 0.8, 0], [-6, z1 - 0.8, Math.PI], [x1 - 0.8, 10.5, -HP]]) {
    C.at(x, 0, z, ry, () => votive(C, 4)); C.A.rect(x, z, ry % Math.PI ? 0.65 : 2, ry % Math.PI ? 2 : 0.65);
  }
  for (const [x, z] of [[x1 - 1, z0 + 1], [x0 + 1, z1 - 1], [x0 + 1, -4.8], [x1 - 1, 4.8], [x1 - 1, -4.2], [x0 + 1, 5.2]]) prop(C, x, z, 0, 0.45, () => bigCandle(C, 1.2 + (((x + z) % 3) + 3) % 3 * 0.25, 0.2));
  edgeDress(C, T.hall, { ...st, kinds: ['jizo', 'slab', 'gorinto'] }, { skip: [[1, z0, 4], [-6, z1, 4], [x1, 10.5, 4], [x0, -4.8, 2], [x1, 4.8, 2], [x1, -4.2, 2], [x0, 5.2, 2], [x1, z0, 3], [x0, z1, 3], [13.5, 14, 3], [-13.5, -14, 3]] });

  // wax pools and stray candles along the rows
  for (const g of rows(C)) for (let i = 0; i < (g[2] - g[0]) / 3; i++) {
    const x = C.r(g[0] + 0.5, g[2] - 0.5), z = C.chance(0.5) ? g[3] + 0.35 : g[1] - 0.35;
    if (C.D.walk.d(x, z, 3) > -0.2) continue;
    C.F.mat(0xc8b8b0, 'plain'); C.F.lathe(x, 0.012, z, [[C.r(0.16, 0.26), 0], [0, 0.01]], 8);
    candles(C, x, 0, z, 2, { halo: 0.15 });
  }
  for (const [a, b] of [[[x0, 5.8, -3], [-1, 4.6, -0.5]], [[x1, 5.8, -4], [1, 4.6, -0.5]], [[x0, 5.8, 6], [-1, 4.6, 0.5]], [[x1, 5.8, 5], [1, 4.6, 0.5]]]) garland(C, a, b, 5, [0xffa860, 0xffc880], 0.7);

  fog(C, T.hall, 16, 0.18);
  wisps(C, [[-8, 3], [9, 1], [-11, 11], [10, -7], [0, 12]], [0xffb070, 0xc0a0ff]);
  C.motes(0, 2.5, 0, 14, 1.8, 14, 110, 0xffc080, { k: 1.8, rise: 3 });
  C.finish();
}

function pyramid(C) {
  C.inlays.push((g) => { g.beginPath(); g.arc(0, 0, 5, 0, TAU); g.fill(); });
  C.use(C.F, (K) => { K.mat(GOLD, 'plain', TFX.gloss); K.lathe(0, 0.014, 0, [[3.9, 0], [3.78, 0]], 48); });
  C.at(0, 0, 0, 0, (K) => {
    const tiers = 6;
    for (let i = 0; i < tiers; i++) {
      const r = 2.6 - i * 0.38, y = i * 0.42;
      stone(K, mul(0xa898ac, 0.85 + i * 0.05), 0.02); K.cyl(0, y, 0, r, r - 0.04, 0.42, 8, { k0: 0.75, b: 0.04 });
      metal(K, GOLD); K.lathe(0, y + 0.3, 0, [[r + 0.005, 0], [r - 0.005, 0.06]], 8);
      const n = Math.round(r * (LOW ? 5 : 9));
      for (let k = 0; k < n; k++) {
        const a = (k / n) * TAU + i * 0.3, rr = r - 0.3;
        candle(C, Math.cos(a) * rr, y + 0.42, Math.sin(a) * rr, C.r(0.12, 0.3), 0.05, { wax: k % 7 ? WAX : 0xf0c0b0 });
      }
    }
    C.at(0, tiers * 0.42, 0, 0, () => bigCandle(C, 1.3, 0.3, { power: 0 }));
    for (let i = 0; i < 4; i++) { const a = i * HP + HP / 2; bouquet(C, Math.cos(a) * 2.75, 0, Math.sin(a) * 2.75, 1.6, BLOOMS[1]); }
  });
  C.halo(0, 2.2, 0, 5, AMBER, 0.25, 1); C.halo(0, 4.6, 0, 3, 0xffc080, 0.35, 1);
  for (let i = 0; i < 4; i++) { const a = i * HP; C.lightAt(Math.cos(a) * 3.4, 2.2, Math.sin(a) * 3.4, AMBER, 1.3, 10); }
  for (let i = 0, n = count(40); i < n; i++) { const a = C.r(0, TAU), d = C.r(0.5, 3); C.mote(Math.cos(a) * d, C.r(1.5, 4), Math.sin(a) * d, 0xffc070, { rise: 4, k: 2.2 }); }
  cushion(C, T.spots.pyramid, 0x7a3a50);
}

function shrineBack(C, K, w, H, S) {
  const pts = lancet(3.4, 5).map(([a, b]) => [a, b + 0.3]);
  K.mat(0x5a4460, 'stone'); K.extrude(pts, 0, 0.2, { b: 0.05, back: false });
  K.mat(S.trim, 'stone'); K.tube(pts.slice(1).concat([pts[0]]).map(([a, b]) => [a, b, 0.22]), 0.1, 6);
  crescent(K, -0.1, 3.7, 0.22, 0.7, GOLD, TFX.gloss);
}

/** The candle keeper's shrine: an altar with the ledger of flames. */
function shrine(C, x) {
  const [x0, z0, x1, z1] = T.shrine, z = T.altar[3] - 1.1;
  C.inlays.push((g) => g.fillRect(x0, z0 - 2, x1 - x0, z1 - z0 + 2));
  border(C, T.shrine, 0.8, 0x6e5a70);
  C.use(C.F, (K) => C.at(x, 0, -0.5, 0, () => runner(K, 2.2, 7, 0x7a3a50)));
  C.at(x, 0, z, 0, (K) => {
    stone(K, 0x9a8ca0, 0.02); K.box(0, 0.1, -0.3, 3.4, 0.2, 2.6, { ao: 0.3, b: 0.04 });
    stone(K, 0xb0a2b4, 0.02); K.push(0, 0.2, -1.4); K.extrude(archPts(1.8, 2.6, 0.9, 8), -0.25, 0.25, { b: 0.05 });
    crescent(K, -0.05, 2.05, 0.25, 0.4, GOLD, TFX.gloss); K.pop();
    // altar
    K.mat(0x5a3a44, 'wood'); K.box(0, 0.6, 0.1, 2.6, 0.8, 1.1, { ao: 0.3, b: 0.03 });
    K.mat(0x6e4a50, 'wood'); K.box(0, 1.04, 0.1, 2.8, 0.1, 1.25, { b: 0.03 });
    K.mat(0x8a3a50, 'cloth'); K.box(0, 1.1, 0.1, 1.0, 0.02, 1.28, { b: 0 }); K.box(0, 0.75, 0.73, 1.0, 0.7, 0.02, { b: 0 });
    metal(K, GOLD); K.box(0, 0.45, 0.745, 1.0, 0.05, 0.02, { b: 0 });
    book(K, 0, 1.11, 0.3, 0.05, 0x7a3a50);
    censer(C, 0, 1.11, -0.25, 1.1, { n: 5, rise: 1.5 });
    for (const s of [-1, 1]) {
      bouquet(C, s * 1.05, 1.09, -0.1, 1.5, BLOOMS[1], { vase: 0xe8e0d8 });
      candles(C, s * 0.75, 1.09, 0.4, 2, { col: AMBER });
    }
    K.mat(0x6a4a5a, 'wood'); for (const s of [-1, 1]) K.cyl(s * 2.1, 0, -1.2, 0.12, 0.1, 3.4, 8);
    shimenawa(K, [-2.1, 3.2, -1.2], [2.1, 3.2, -1.2], 0.4, 5);
  });
  for (const s of [-1, 1]) { C.A.circ(x + s * 2.1, z - 1.2, 0.25); lamp(C, x + s * 3.8, z0 + 1, 'toro', { col: AMBER, stone: 0xa89cb0, power: 1.0 }); }
  C.at(x1 - 0.7, 0, -2.5, -HP, (K) => pew(K, 2.6, 0x6a4a50, 0x7a3a50)); C.A.rect(x1 - 0.7, -2.5, 0.35, 1.35);
  prop(C, x0 + 1, z1 - 1, 0, 0.45, () => vase(C, 1.5, BLOOMS[3], { col: 0xe8d8d0 }));
  prop(C, x1 - 1, z1 - 1, 0, 0.45, () => vase(C, 1.5, BLOOMS[1], { col: 0xe8d8d0 }));
  petals(C, x, 0, 4, 40, [0xffd890, 0xfff0d0]);
  C.lightAt(x, 2.5, z + 1.5, AMBER, 1.2, 9);
  garland(C, [x0, 5.2, -1], [x1, 5.2, 1], 4, [0xffa860, 0xffc880], 0.6);
  cushion(C, T.spots.altar, 0x7a3a50);
}

function vestry(C) {
  const [x0, z0, x1, z1] = T.vestry;
  // shelves of spare candles
  for (const x of [-22.5, -20]) {
    C.at(x, 0, z0 + 0.5, 0, (K) => {
      K.mat(0x5a3e48, 'wood'); for (const s of [-1, 1]) K.box(s * 1.1, 1.1, 0, 0.1, 2.2, 0.6);
      for (let j = 0; j < 4; j++) {
        const y = 0.3 + j * 0.6; K.mat(0x6a4a50, 'wood'); K.box(0, y, 0, 2.3, 0.07, 0.6, { b: 0.01 });
        for (let i = 0; i < 7; i++) candle(C, -0.9 + i * 0.3, y + 0.04, C.r(-0.1, 0.1), C.r(0.2, 0.4), 0.06, { out: true, wax: (i + j) % 5 ? WAX : 0xe0a0a8 });
      }
    });
    C.A.rect(x, z0 + 0.5, 1.15, 0.35);
  }
  C.at(-21.5, 0, 5.6, 0, (K) => {
    table(K, 2.4, 1.0);
    for (let i = 0; i < 8; i++) { K.mat(WAX, 'plain', TFX.flat); K.rod([-0.9 + (i % 4) * 0.12, 0.9 + Math.floor(i / 4) * 0.1, -0.25], [-0.9 + (i % 4) * 0.12, 0.9 + Math.floor(i / 4) * 0.1, 0.25], 0.05, 0.05, 6); }
    metal(K, 0x4a4050); K.lathe(0.5, 0.85, 0, [[0.2, 0], [0.3, 0.15], [0.28, 0.35], [0.25, 0.35]], 10);
    K.mat(0xfff0d8, 'plain', TFX.flat); K.lathe(0.5, 1.15, 0, [[0.26, 0], [0, 0]], 10);
    candles(C, 0, 0.85, 0.2, 3, { power: 1.3, reach: 7 });
  });
  C.A.rect(-21.5, 5.6, 1.2, 0.5);
  prop(C, x0 + 0.8, z1 - 0.8, 0, 0.4, () => candelabra(C, 1.5, { col: 0xb090ff }));
  prop(C, x0 + 0.8, 2, HP, 0.5, () => grave(C, { kinds: ['jizo'], cols: [0xa89cb0], care: 0, candle: 1, flame: 0xb090ff }));
  C.wisp(-23, 2, 2, 0xb090ff, { rx: 2, rz: 2 });
  fog(C, T.vestry, 4, 0.25);
}
