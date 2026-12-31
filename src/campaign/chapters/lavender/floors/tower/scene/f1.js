import { mul } from '../../../../../../hd/town/kit.js';
import { TFX } from '../../../scene/tower/mat.js';
import { buildShell, buildExits, nook, BAYS, sconce } from '../../../scene/tower/shell.js';
import { roseWindow, altarBack } from '../../../scene/tower/floor1.js';
import { HP, TAU, WARM, GOLD, BLOOMS, candle, candles, bouquet, censer, offering, candelabra, burner, vase, petals, runner, pew, roundel, crescent, stone, metal, mum, miniBall } from '../../../scene/tower/props.js';
import { F1 as T } from '../plan.js';
import { begin, mid, lamp, prop, border, cushion, numberFloors, planGate, buildGate, glyphs, table, book, garland } from './kit.js';

// 1F: a warm, well-kept entrance hall with a reception counter, a memorial chapel and a waiting room.

const HALL = { H: 6.5, wall: 0xb0a4bc, tex: 'plaster', trim: 0xcac0d0, dado: 0x5e4050, dadoTex: 'planks', glass: 0xa0a8ff, moon: 0xb0b0ff, cloth: 0x6a3a6a, band: GOLD, band2: GOLD, flame: WARM, castO: { k: 1.0 } };
const WOOD = 0x5e3c48;

export function build1F(ctx) {
  const C = begin(ctx, T, {
    seed: 51, key: 0.66, flame: WARM, grime: 0.08, follow: [0.1, 0.09, 0.13],
    floor: { a: 0x8a8298, b: 0x807890, c: 0x968ca4, path: 0xa098ac, moss: 0x6a6a78, inlay: 0xa89cb4, scale: 1.5, cracks: 0.03, polish: 0.2 },
  }, { stone: 0xb0a8c0, col: 0xc0b0ff, carpet: 0x5e3a86 });
  const [x0, z0, x1, z1] = T.hall, [cx0, cz0, cx1, cz1] = T.chapel, [lx0, lz0, lx1, lz1] = T.lounge, [ax] = mid(T.altar);
  const feats = [...C.feats, planGate(C, T.spots.gate, lz0, true),
    { at: [T.spots.board[0], z0], w: 6, build: directory },
    nook(C, ax, cz0, 0, 1, 7, 1.5, altarBack),
    { at: [cx0, -1], w: 6, build: roseWindow },
    { at: [x1, 5], w: 4, build: BAYS.tablets },
    { at: [lx1, 0], w: 6, build: BAYS.window }];
  buildShell(C, (x, z, b) => ({ ...HALL, H: Math.abs(x) > 11.5 ? 6.5 : 7, fill: b.len < 3 ? null : x < -13 ? ['banner', 'window', 'tablets'] : ['window', 'sconce', 'banner', 'window'] }), feats);
  buildExits(C); buildGate(C, 0xb0a8c0);
  numberFloors(C, '1F', { side: { up: -1 } });

  // ---------- hall floor ----------
  C.inlays.push((g) => { g.fillRect(x0 + 1, z0 + 1, x1 - x0 - 2, z1 - z0 - 2); g.fillRect(cx0 + 1, cz0 + 1, cx1 - cx0 - 2, cz1 - cz0 - 2); });
  border(C, T.hall, 1, 0x7a6c90); border(C, T.chapel, 1, 0x7a6c90);
  const mx = -1, mz = -2.5;
  C.use(C.F, (K) => {
    C.at(T.door[0], 0, 6.5, 0, () => runner(K, 3, 7.5, 0x5e3a86));
    C.at(T.up[0], 0, -8.6, 0, () => runner(K, 3, 4, 0x5e3a86));
    K.mat(0x6e5c8c, 'stone'); K.lathe(mx, 0.012, mz, [[3.6, 0], [0, 0]], 48);
    K.mat(GOLD, 'plain', TFX.gloss); K.lathe(mx, 0.018, mz, [[3.7, 0], [3.55, 0]], 48); K.lathe(mx, 0.018, mz, [[2.2, 0], [2.12, 0]], 48);
    K.mat(0xb8a8cc, 'stone');
    for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU, p = (r, o) => [mx + Math.cos(a + o) * r, 0.016, mz + Math.sin(a + o) * r]; K.face([p(2.3, 0), p(2.85, 0.12), p(3.4, 0), p(2.85, -0.12)], [0, 1, 0]); }
    K.push(mx, 0.016, mz, 0, -HP); crescent(K, -0.2, 0, 0, 1.3, GOLD, TFX.gloss); K.pop();
    // rug in the waiting room
    K.mat(0x4e3a78, 'cloth'); K.box(19.5, 0.012, 2.5, 6, 0.02, 5, { b: 0 });
    K.mat(GOLD, 'cloth'); K.box(19.5, 0.008, 2.5, 6.3, 0.016, 5.3, { b: 0 });
  });

  desk(C);

  // seating and flowers around the hall
  C.at(x0 + 0.8, 0, -7, HP, (K) => pew(K, 3.2)); C.A.rect(x0 + 0.8, -7, 0.35, 1.65);
  C.at(x0 + 0.8, 0, 9.5, HP, (K) => pew(K, 3)); C.A.rect(x0 + 0.8, 9.5, 0.35, 1.55);
  for (const [x, z, i] of [[x0 + 1, z0 + 1, 0], [x1 - 1, z0 + 1, 2], [x0 + 0.9, -3.2, 1], [x0 + 0.9, 3.2, 1], [x1 - 0.9, -4.2, 3], [x0 + 1, z1 - 1, 2], [x1 - 1, -8, 0]]) prop(C, x, z, 0, 0.45, () => vase(C, 1.6, BLOOMS[i], { col: i % 2 ? 0x5a6aa8 : 0xe8e4f0 }));
  for (const s of [-1, 1]) lamp(C, T.door[0] + s * 3, z1 - 0.7, 'andon', { s: 1.4 });
  lamp(C, x1 - 0.8, 2, 'andon'); lamp(C, -1.5, z0 + 0.8, 'candelabra', { metal: 0x8a6a48 });
  prop(C, 1.5, 12, 0, 0.7, () => burner(C, 0.9));
  // flower stand for visitors beside the counter
  C.at(8.6, 0, 11.8, 0, (K) => {
    table(K, 2.6, 0.9, 0.7);
    for (let i = 0; i < 5; i++) bouquet(C, -1 + i * 0.5, 0.75, (i % 2) * 0.3 - 0.15, 1.5, BLOOMS[i % 4], { vase: 0x8a8aa0 });
  });
  C.A.rect(8.6, 11.8, 1.3, 0.5);
  garland(C, [x0, 6.2, -9], [x1, 6.2, -9], 7, [0xffb868, 0xffd8a0], 0.6);
  petals(C, mx, mz, 5, 50);
  C.lightAt(mx, 4.5, mz, 0xffc8a0, 0.5, 13); C.lightAt(-2, 4, 8, 0xffc8a0, 0.4, 10);
  C.motes(0, 2.5, 0, 10, 1.5, 11, 50, 0xffd8a0, { k: 1.4 });

  chapel(C, ax);
  lounge(C);
  C.finish();
}

function directory(C, K) {
  K.mat(WOOD, 'wood'); K.box(0, 3.0, 0.1, 3.6, 3.8, 0.2, { b: 0.04 });
  K.mat(0x2e2640, 'plain'); K.box(0, 3.0, 0.21, 3.3, 3.5, 0.03, { b: 0 });
  metal(K, GOLD); for (const s of [-1, 1]) { K.box(0, 3.0 + s * 1.82, 0.22, 3.5, 0.06, 0.04, { b: 0 }); K.box(s * 1.72, 3.0, 0.22, 0.06, 3.7, 0.04, { b: 0 }); }
  for (let i = 0; i < 7; i++) {
    const y = 1.6 + i * 0.46, col = i ? 0xe8dcc0 : 0xffc860;
    K.mat(col, 'plain', i ? TFX.flat : TFX.soft); glyphs(K, `${i + 1}F`, 0.3, 0.025, (u, v) => [u - 1.15, v + y, 0.235], [0, 0, 1]);
    K.mat(i ? 0xa89cc0 : 0xffc860, 'plain', TFX.flat); const l = 1.1 + ((i * 5) % 4) * 0.25;
    K.face([[-0.7, y - 0.03, 0.235], [-0.7 + l, y - 0.03, 0.235], [-0.7 + l, y + 0.03, 0.235], [-0.7, y + 0.03, 0.235]], [0, 0, 1]);
  }
  for (const s of [-1, 1]) sconce(C, s * 2.4, 2.8);
  C.light(0, 3, 1.5, 0xffc890, 0.8, 6);
}

function desk(C) {
  const [dx0, dz0, dx1, dz1] = T.desk, bz = T.deskBack[1], w = dx1 - dx0, cx = (dx0 + dx1) / 2, cz = (dz0 + dz1) / 2;
  C.at(cx, 0, cz, 0, (K) => {
    K.mat(WOOD, 'wood'); K.box(0, 0.42, 0, w, 0.84, 1.0, { ao: 0.3, b: 0.03 });
    K.mat(0xd8d0dc, 'stone'); K.box(0, 0.89, 0, w + 0.2, 0.12, 1.25, { b: 0.04 });
    for (let i = 0; i < 5; i++) {
      const x = -w / 2 + (i + 0.5) * (w / 5);
      K.mat(0x6a3a78, 'cloth'); K.box(x, 0.43, 0.51, w / 5 - 0.3, 0.56, 0.03, { b: 0 });
      roundel(K, x, 0.43, 0.53, 0.18, GOLD, TFX.gloss);
    }
    metal(K, GOLD); K.box(0, 0.79, 0.52, w, 0.05, 0.04, { b: 0 });
    book(K, -0.6, 0.95, 0.1, 0.1);
    metal(K, GOLD); K.lathe(0.7, 0.95, 0.2, [[0.12, 0], [0.1, 0.06], [0.05, 0.12], [0, 0.14]], 10);
    bouquet(C, -2.8, 0.95, 0, 1.8, BLOOMS[0], { vase: 0xe8e4f0 });
    candles(C, 2.6, 0.95, 0, 3, { power: 1.2, reach: 6 });
    for (let i = 0; i < 4; i++) { K.mat(0xe8e0f0, 'plain', TFX.flat); K.rbox(1.6, 0.96 + i * 0.015, -0.1, 0.3, 0.012, 0.4, 0, i * 0.1, 0, { b: 0 }); }
    // side return
    K.mat(WOOD, 'wood'); K.box(-w / 2 + 0.5, 0.42, (bz - cz) / 2 - 0.3, 0.9, 0.84, cz - bz - 0.6, { ao: 0.3 });
    K.mat(0xd8d0dc, 'stone'); K.box(-w / 2 + 0.5, 0.89, (bz - cz) / 2 - 0.3, 1.1, 0.12, cz - bz - 0.6, { b: 0.04 });
  });
  C.A.rect(cx, cz, w / 2, 0.55); C.A.rect(dx0 + 0.5, (bz + cz) / 2, 0.5, (cz - bz) / 2); C.A.rect(cx, bz + 0.4, w / 2, 0.4);
  // cabinet of drawers behind the receptionist
  C.at(cx, 0, bz + 0.4, 0, (K) => {
    K.mat(mul(WOOD, 0.85), 'wood'); K.box(0, 0.9, 0, w, 1.8, 0.7, { ao: 0.3 });
    K.mat(WOOD, 'wood'); K.box(0, 1.85, 0, w + 0.15, 0.12, 0.85, { b: 0.03 });
    for (let i = 0; i < 10; i++) for (let j = 0; j < 3; j++) {
      const x = -w / 2 + (i + 0.5) * (w / 10), y = 0.45 + j * 0.48;
      K.mat(0x7a5058, 'wood'); K.box(x, y, 0.36, w / 10 - 0.1, 0.38, 0.03, { b: 0 });
      metal(K, GOLD); K.box(x, y, 0.39, 0.12, 0.04, 0.03, { b: 0 });
    }
    C.at(-2.6, 1.91, 0, 0, () => vase(C, 0.9, BLOOMS[2])); C.at(2.6, 1.91, 0, 0, () => vase(C, 0.9, BLOOMS[3]));
    for (let i = 0; i < 6; i++) candle(C, -1.2 + i * 0.48, 1.91, 0, 0.2 + (i % 3) * 0.08, 0.05, { out: true });
  });
}

function chapel(C, ax) {
  const [x0, z0, x1, z1] = T.chapel, front = T.altar[3];
  C.at(ax, 0, front, 0, (K) => {
    stone(K, 0xa098b4, 0.02); K.box(0, 0.1, -1.8, 5.4, 0.2, 3.6, { b: 0.04 });
    stone(K, 0xc4bcd4, 0.02); K.box(0, 0.65, -1.0, 3.6, 0.9, 1.1, { b: 0.05, ao: 0.25 }); K.box(0, 1.15, -1.0, 3.9, 0.14, 1.3, { b: 0.04 });
    K.mat(0x5e3a86, 'cloth'); K.box(0, 1.23, -1.0, 1.5, 0.03, 1.34, { b: 0 }); K.box(0, 0.8, -0.44, 1.5, 0.86, 0.03, { b: 0 });
    roundel(K, 0, 0.8, -0.42, 0.2, GOLD);
    book(K, 0.8, 1.22, -0.7, -0.15);
    censer(C, -0.3, 1.24, -1.2, 1.3, { col: 0x8a7048, n: 10, rise: 2.6, s: 0.22 });
    for (let i = 0; i < 3; i++) {
      const y = 1.4 + i * 0.35, zz = -2.1 - i * 0.4;
      stone(K, 0xa8a0bc, 0.03); K.box(0, y / 2, zz, 4.2 - i * 0.7, y, 0.4, { b: 0.03 });
      for (let k = -4 + i; k <= 4 - i; k++) candle(C, k * 0.42, y, zz, 0.15 + ((k * 5 + i * 3 + 40) % 4) * 0.06, 0.05);
    }
    for (const s of [-1, 1]) {
      bouquet(C, s * 1.55, 1.22, -1.2, 1.9, BLOOMS[0], { vase: 0xe8e4f0 });
      C.at(s * 2.4, 0.2, -0.6, 0, () => candelabra(C, 1.6, { metal: 0x8a6a48, power: 1.4 }));
    }
    offering(C, -1.0, 1.22, -0.65); miniBall(K, -0.6, 1.35, -0.7, 0.11, 0.3, 0x4a70c8);
    C.halo(0, 2.1, -2.3, 3, WARM, 0.28, 1); C.light(0, 2.6, -0.4, 0xffb870, 1.6, 10);
  });
  cushion(C, T.spots.altar); cushion(C, T.spots.m2);
  for (const z of [-1.5, 1.5]) { C.at(ax - 1.5, 0, z, Math.PI, (K) => pew(K, 3.4)); C.A.rect(ax - 1.5, z, 1.75, 0.35); }
  C.use(C.F, (K) => C.at(ax + 2.2, 0, 0.5, 0, () => runner(K, 2, 9, 0x5e3a86)));
  // beds of chrysanthemums along the south wall
  for (let i = 0; i < 4; i++) {
    const x = x0 + 4.2 + i * 1.4;
    prop(C, x, z1 - 0.7, 0, 0.5, (K) => {
      stone(K, 0xa098b4); K.box(0, 0.25, 0, 1.2, 0.5, 0.8, { ao: 0.3 });
      K.mat(0x3e7a58, 'leaf', TFX.leaf); K.ball(0, 0.55, 0, 0.6, 0.2, 0.38, 8, 4);
      for (let k = 0; k < 7; k++) mum(K, -0.45 + (k % 4) * 0.3 + (k > 3 ? 0.15 : 0), 0.72, k > 3 ? 0.15 : -0.12, 0.13, BLOOMS[i % 2 ? 1 : 0][k % 3]);
    });
  }
  prop(C, x0 + 0.9, z0 + 0.9, 0, 0.45, () => vase(C, 1.6, BLOOMS[0], { col: 0xe8e4f0 }));
  prop(C, x1 - 0.9, z0 + 0.9, 0, 0.45, () => vase(C, 1.6, BLOOMS[0], { col: 0xe8e4f0 }));
  petals(C, ax, -3, 4, 60);
  C.motes(ax, 2.5, -1, 4, 1.5, 6, 30, 0xffe0b0, { k: 1.5 });
}

function lounge(C) {
  const [x0, z0, x1, z1] = T.lounge;
  C.at(x1 - 0.8, 0, 1.5, -HP, (K) => pew(K, 3.6)); C.A.rect(x1 - 0.8, 1.5, 0.35, 1.85);
  C.at(20, 0, z1 - 0.8, Math.PI, (K) => pew(K, 3.6)); C.A.rect(20, z1 - 0.8, 1.85, 0.35);
  prop(C, 20, 2.6, 0, 0.8, (K) => {
    K.mat(WOOD, 'wood'); K.cyl(0, 0, 0, 0.3, 0.12, 0.5, 8); K.cyl(0, 0.5, 0, 0.8, 0.8, 0.08, 16);
    K.mat(0x7aa8a0, 'plain', TFX.gloss); K.ball(0, 0.74, 0, 0.18, 0.15, 0.18, 10, 6); K.rod([0.15, 0.72, 0], [0.3, 0.84, 0], 0.04, 0.02, 5);
    for (let i = 0; i < 3; i++) { const a = i * 2.1 + 1; K.mat(0xe8e4f0, 'plain', TFX.gloss); K.cyl(Math.cos(a) * 0.5, 0.58, Math.sin(a) * 0.5, 0.06, 0.08, 0.1, 8); K.mat(0x90a050); K.cyl(Math.cos(a) * 0.5, 0.68, Math.sin(a) * 0.5, 0.07, 0.07, 0.005, 8); }
  });
  lamp(C, x0 + 0.8, z0 + 0.8, 'andon'); lamp(C, x1 - 0.8, z0 + 0.8, 'andon'); lamp(C, x1 - 0.8, z1 - 0.8, 'andon');
  prop(C, x0 + 0.9, z1 - 0.9, 0, 0.45, () => vase(C, 1.5, BLOOMS[3]));
  C.lightAt(19, 4, 1, 0xffc8a0, 0.5, 9);
}
