import { along } from '../../../../geo.js';
import { bush, flower, leaf, tuft, pot, FLOWERS, archWindow, wallLantern } from '../../../../../hd/town/parts.js';
import * as P from '../../../../../hd/town/props.js';
import { pool, rock, pokeBall } from '../../../../../hd/world/civic/common.js';
import { CAMP } from '../../../../../hd/world/regions/pewter/camp.js';
import { cairn, stoneLantern, stoneBench } from '../../../../../hd/world/regions/pewter/stone.js';
import { greatCairn } from '../../../../../hd/world/trails/pewter/props.js';
import { BEDS, bloomMound, steppingStones, sundial, birdBath, picnicTable, noticeBoard, stump, mushrooms, log } from '../../../../../hd/world/regions/viridian/props.js';
import { campArch, dummy, gearRack, skep, hive, honeyTable } from '../../../../../hd/world/trails/viridian/props.js';
import { arbor, fruitTree, fruitBasket, sacks, shrine, lookout, marker } from '../../../../../hd/world/trails/pallet/props.js';
import { ROUTE23, SCENERY } from '../../layout/route23.js';
import { L, FX, CFX, PAL, seg, count, mul, mix, curve, sag, archPts, lantern, face, HP, TAU, pennants, flagPole, gold } from './kit.js';

// The side places: Last Camp, Hermit's Hollow, Juniper Bend and the medic's post.

const trail = (B, id) => B.D.trails.find((t) => t.id === id);
const loose = { road: false };

export function buildPlaces(B) {
  buildCamp(B); buildHollow(B); buildBend(B); buildMedic(B);
}

/** Point around a clearing: angle 0 points back down the trail. */
function around(q, t) {
  const prev = t.raw.at(-2), a0 = Math.atan2(prev[1] - q.z, prev[0] - q.x);
  return (a, d) => [q.x + Math.cos(a0 + a) * d, q.z + Math.sin(a0 + a) * d];
}

// ---------------- Last Camp ----------------
function buildCamp(B) {
  const q = SCENERY.camp, t = trail(B, 'lg_r23camp'), at = around(q, t);
  // the fire burns off to one side, clear of the camper and of the way in
  const [fx, fz] = B.find(...at(1.25, 6.4), 0.6, 4, loose) || at(2.2, 6);
  const toF = (x, z) => face(x, z, fx, fz), toC = (x, z) => face(x, z, q.x, q.z);
  const put = (a, d, m, fn, o = {}) => { const [x, z] = at(a, d); return B.prop(x, z, o.ry ?? toF, m, fn, { r: 0, reach: 2.5, space: m + 0.2, ...loose, ...o }); };
  const fa = Math.atan2(fz - q.z, fx - q.x) - Math.atan2(t.raw.at(-2)[1] - q.z, t.raw.at(-2)[0] - q.x), side = Math.sin(fa) > 0 ? 1 : -1;

  B.prop(fx, fz, 0.8, 1.2, (C) => CAMP.campfire(B, C), { force: true, r: 0, space: 2.8 });
  B.tread(fx, fz, 3.6); B.glows.push({ x: fx, y: q.y + 1, z: fz, r: 3.5, c: [0.25, 0.12, 0.03], motes: 0 });
  const P2 = (a, d, m, fn, o) => put(a * side, d, m, fn, o);
  P2(Math.PI, 9.6, 2.3, (C) => CAMP.bellTent(C, 0xf2e2c0, 0xc8402e, 2.5), { ry: toC });
  P2(2.45, 9.4, 1.6, (C) => CAMP.ridgeTent(C, 0x4f8f74, 0xf0d890, 3.2, 3.6, 2.7));
  P2(1.75, 10.8, 1.5, (C) => CAMP.ridgeTent(C, 0xe0a83a, 0x8a4a30, 2.8, 3.2, 2.4));
  P2(-2.45, 9.4, 1.6, (C) => CAMP.ridgeTent(C, 0x4a6cb0, 0xf4ead8, 3.2, 3.6, 2.7), { ry: toC });
  P2(-1.8, 8.8, 1.5, (C) => CAMP.ridgeTent(C, 0xc85a3a, 0xf4e0b0, 2.8, 3.2, 2.4), { ry: toC });
  P2(-1.15, 6.0, 1.1, (C, K) => { picnicTable(K); C.rect(0, 0, 1, 0.9); }, { ry: toC });
  P2(-1.9, 5.6, 0.9, (C) => CAMP.table(C), { ry: toC });
  P2(-2.8, 7.4, 1.1, (C, K) => CAMP.supplies(K, C), { ry: toC });
  P2(2.8, 8.0, 1.0, (C, K) => CAMP.gearRack(K, C));
  P2(2.1, 11.8, 0.9, (C, K) => P.woodpile(K, 2), { r: 0.8 });
  P2(-1.5, 11.5, 1.0, (C, K) => gearRack(K), { r: 0.8, ry: toC });
  P2(-0.8, 7.6, 0.6, (C, K) => sacks(K), { r: 0.6 });
  P2(1.9, 5.2, 0.4, (C, K) => CAMP.pack(K, 0xc8503a), { r: 0.3 });
  P2(2.7, 4.6, 0.4, (C, K) => CAMP.pack(K, 0x4a78b8), { r: 0.3 });
  P2(-2.4, 4.8, 0.5, (C, K) => { stump(K, 0.4); K.mat(0xc09060, 'wood'); K.rod([0, 0.5, 0], [0.3, 1.1, 0.1], 0.03, 0.03, 5); }, { r: 0.4 });
  P2(-0.75, 5.6, 0.5, (C, K) => { P.barrel(K, 0.9); K.push(0.8, 0, 0.2, 0.4); P.crate(K, 0.6); K.pop(); }, { r: 0.6 });
  // training corner and lookout behind the tents
  P2(-1.45, 12, 0.6, (C, K) => dummy(K), { r: 0.5, ry: toC });
  P2(-1.25, 12.5, 0.6, (C, K) => dummy(K), { r: 0.5, ry: toC });
  P2(2.1, 14, 2, (C) => lookout(C), { ry: toC, reach: 4 });

  // lanterns strung across the clearing
  const mast = at(Math.PI, 13), my = B.h(...mast) + 7;
  B.world(q.x, q.z, (C) => {
    const { K } = C;
    K.mat(L.wood, 'wood'); K.cyl(mast[0], my - 7.5, mast[1], 0.16, 0.1, 7.9, 8);
    flagPole(C, mast[0], my, mast[1], 2.5, 2.2, L.red);
    for (const a of [0.6, -0.6, 2.15, -2.15]) {
      const [x, z] = at(a, Math.abs(a) < 1 ? 9.5 : 12), y = B.h(x, z);
      K.mat(L.wood, 'wood'); K.cyl(x, y - 0.4, z, 0.12, 0.09, 5.2, 7);
      gold(K); K.ball(x, y + 4.85, z, 0.13, 0.13, 0.13, 8, 5);
      const A = [mast[0], my, mast[1]], E = [x, y + 4.6, z];
      pennants(C, A, E, 1.0, 16, [0xe8503e, 0xf6c445, 0x4a90d8, 0x6ab86a, 0xfff4e0]);
      for (const u of [0.35, 0.7]) { const p = sag(A, E, 1.0, 20)[Math.round(u * 20)]; paperLantern(B, K, p[0], p[1] - 0.6, p[2], 0.28, u < 0.5 ? 0xff9a50 : 0xffc060); }
    }
  });
  B.take(mast[0], mast[1], 1);

  // entrance arch and lanterns along the spur
  const e = along(t.pts, 0.66);
  B.at(e.x, B.h(e.x, e.z), e.z, e.back, (C) => { campArch(C, 3.6, 'LAST CAMP'); for (const s of [-1, 1]) { C.circ(s * 3.6, 0, 0.3); C.block(s * 3.6, 0, 1); } });
  for (const [u, s] of [[0.3, 1], [0.4, -1], [0.5, 1], [0.76, -1]]) {
    const p = along(t.pts, u, s * 3.9);
    B.prop(p.x, p.z, p.yaw - HP, 0.3, (C, K) => { P.routeLantern(K); B.glow(K, 0.7, 1.85, 0, 1.1); }, { r: 0.25, road: 0.3 });
  }
  const j = along(t.pts, 0.22, 4.6);
  B.prop(j.x, j.z, 0, 0.3, (C) => P.signpost(C, [['LAST CAMP', Math.PI], ['LEAGUE', HP]]), { r: 0.25, reach: 3 });
  const n = along(t.pts, 0.55, -4.8);
  B.prop(n.x, n.z, n.yaw, 1.1, (C) => noticeBoard(C, 'CHALLENGERS'), { r: 0.6 });
  B.take(q.x, q.z, q.r + 4);
}

function paperLantern(B, K, x, y, z, r, col) {
  K.mat(PAL.iron); K.rod([x, y + r, z], [x, y + r + 0.4, z], 0.012, 0.012, 3);
  K.mat(mul(col, 0.75), 'plain', FX.glow); K.ball(x, y, z, r, r * 1.2, r, 10, 6);
  K.mat(0x3a2a24); for (const s of [-1, 1]) K.cyl(x, y + s * r * 1.15 - 0.04, z, r * 0.5, r * 0.5, 0.08, 8);
  B.glow(K, x, y, z, r * 4);
}

// ---------------- Hermit's Hollow ----------------

/** Round stone cottage under a mossy thatched cap. */
function cottage(B, C) {
  const { K } = C, r = 2.6, n = seg(18, 12);
  K.mat(0x9a9084, 'masonry'); K.lathe(0, -1, 0, [[r + 0.25, 0, 0.7], [r + 0.2, 1.5], [r, 1.6]], n);
  K.mat(0xf0e2c4, 'plaster'); K.lathe(0, 0.5, 0, [[r, 0, 0.85], [r + 0.08, 1.2], [r - 0.05, 2.4, 0.8]], n);
  K.mat(PAL.timber, 'wood');
  for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU + 0.39; K.rbox(Math.cos(a) * r, 1.7, Math.sin(a) * r, 0.22, 2.5, 0.22, 0, -a, 0, { b: 0.03 }); }
  K.lathe(0, 2.75, 0, [[r + 0.1, 0], [r + 0.12, 0.22]], n);
  // thatch in soft courses
  for (let i = 0; i < 5; i++) {
    const t0 = i / 5, t1 = (i + 1.4) / 5, R = (t) => (r + 1.0) * Math.pow(Math.max(0, 1 - t), 0.8), Y = (t) => 2.7 + t * 3.6;
    K.mat(K.vary(mix(0xc89a48, 0xe0b868, t0), 0.05), 'thatch');
    K.lathe(0, 0, 0, [[R(t0) - 0.1, Y(t0) - 0.15, 0.6], [R(t0) + 0.12, Y(t0), 0.85], [R(t0 + 0.08) + 0.15, Y(t0 + 0.08), 1.05], [Math.max(0, R(Math.min(1, t1))), Y(Math.min(1, t1)), 0.8]], n, { crease: 0 });
  }
  K.mat(0x7a5a34, 'thatch'); K.lathe(0, 2.6, 0, [[r - 0.2, 0.2, 0.6], [r + 0.95, 0, 0.7]], n);
  K.mat(0x6f9a40, 'leaf', FX.leaf);
  for (let i = 0; i < 9; i++) { const a = i * 2.4, t = 0.1 + (i % 4) * 0.15, rr = (r + 1.0) * Math.pow(1 - t, 0.8); K.push(Math.cos(a) * rr, 2.85 + t * 3.6, Math.sin(a) * rr, -a, 0, 0.8); tuft(K, 0, 0, 0, 0.7, 0.2, 0.6, 10); K.pop(); }
  K.mat(0xa89c8c, 'masonry'); K.box(1.4, 4.6, -0.8, 0.8, 3.6, 0.8, { b: 0.05 });
  K.mat(0xcfc3ac, 'stone'); K.box(1.4, 6.45, -0.8, 1.0, 0.2, 1.0, { b: 0.04 });
  B.smoke.push(K.world(1.4, 6.7, -0.8));
  // door and windows
  K.push(0, 0, r - 0.05);
  K.mat(PAL.timberDark, 'wood'); K.extrude(archPts(1.5, 2.3, 0.75, 10).map(([a, b]) => [a, b + 0.2]), -0.2, 0.15, { b: 0.03 });
  K.mat(0x4f8a6a, 'planks'); K.extrude(archPts(1.15, 2.1, 0.57, 10).map(([a, b]) => [a, b + 0.2]), 0.1, 0.2, { b: 0.02, back: false });
  gold(K); K.ball(0.35, 1.2, 0.25, 0.06, 0.06, 0.06, 6, 4);
  K.mat(0xc4b8a2, 'stone'); K.box(0, 0.05, 0.5, 1.9, 0.35, 0.8, { b: 0.05 });
  K.push(1.0, 0, 0.05); wallLantern(K, 0, 2.0); K.pop();
  B.glow(K, 1.0, 1.9, 0.5, 1.2);
  pot(K, -1.3, 0, 0.6, 1.3, FLOWERS[0]); pot(K, 1.35, 0, 0.7, 1.1, FLOWERS[1]);
  K.pop();
  for (const a of [1.2, -1.2, 2.4, -2.4]) { K.push(0, 0, 0, a); K.push(0, 0, r); archWindow(K, 0, 1.3, 0.8, 1.0, { trim: PAL.timber, lit: true, bars: 1, flowers: FLOWERS[2] }); K.pop(); K.pop(); }
  C.circ(0, 0, r + 0.2, 6);
}

/** Spring pool fed by a little cascade. */
function spring(B, C) {
  const { K } = C, r = 3.2, n = 20;
  const pts = Array.from({ length: n }, (_, i) => { const a = (i / n) * TAU, k = r * (1 + 0.12 * Math.sin(a * 3)); return [Math.cos(a) * k, Math.sin(a) * k * 0.8]; });
  K.mat(0x6a7a70, 'stone'); K.lathe(0, -0.5, 0, [[r * 1.1, 0], [r * 1.05, 0.7], [0, 0.7]], 16);
  pool(K, pts, 0.32, 0x3ab8c8);
  for (let i = 0; i < n; i++) { const [x, z] = pts[i]; rock(K, x * 1.05, 0.25, z * 1.08, 0.7, 0.45, 0.55, 0xa4a49a); if (i % 3 === 0) { K.mat(0x6f9a40, 'leaf', FX.leaf); K.ball(x * 1.05, 0.65, z * 1.08, 0.4, 0.12, 0.35, 7, 3); } }
  for (const [x, y, z, a, b] of [[0, 1.5, -3.4, 2.6, 2.4], [-2.2, 1, -3, 1.6, 1.8], [2.3, 1.2, -3.1, 1.7, 2], [0.3, 3.6, -4, 2, 1.2]]) rock(K, x, y, z, a, b, 1.4, 0x9c9c94, { ry: 0 });
  K.mat(0x7ad0e8, 'plain', CFX.fall);
  K.grid(4, 8, (u, v) => [(u - 0.5) * (1.1 + (1 - v) * 0.5), 0.3 + v * 3.4, -1.7 - Math.pow(v, 3) * 1.2], { su: 1.5, sv: 3.5, n: () => [0, 0.2, 1] });
  K.mat(0xe8f8ff, 'plain', CFX.lamp); for (let i = 0; i < 6; i++) K.ball((i - 2.5) * 0.28, 0.35, -1.6 + (i % 2) * 0.2, 0.3, 0.12, 0.25, 6, 3);
  for (let i = 0; i < 7; i++) {
    const a = i * 2.1, d = 0.8 + (i % 3) * 0.6, x = Math.cos(a) * d * 1.2, z = Math.sin(a) * d * 0.7 + 0.5;
    K.mat(0x4f9a48, 'plain', FX.leaf); K.lathe(x, 0.34, z, [[0.35, 0], [0, 0.02]], 9);
    if (i % 2) flower(K, x, 0.45, z, 0.2, 0xffa0c8, [0, 1, 0], 7);
  }
  for (const s of [-1, 1]) bush(K, s * 2.4, 2.7, -3.1, 0.8, { flowers: FLOWERS[2], nf: 8, fs: 0.14 });
  B.glow(K, 0, 1.2, 0, 2.5, [0.02, 0.06, 0.08], 10);
  C.circ(0, 0, r);
}

function foxglove(K, h, col) {
  K.mat(0x4f8a34); K.rod([0, 0, 0], [0, h, 0], 0.025, 0.015, 4);
  for (let i = 0; i < 3; i++) leaf(K, 0, 0.05, 0, i * 2.1, 0.5, 0.25, 0.6, 0.5, 0x4f9a3c);
  K.mat(col, 'plain', FX.leaf); K.sway = 0.04;
  for (let i = 0; i < 10; i++) { const t = i / 10, a = i * 2.4, s = 0.075 - t * 0.04; K.col(mix(col, 0xffffff, t * 0.4)); K.ball(Math.cos(a) * 0.06, h * (0.45 + t * 0.55), Math.sin(a) * 0.06, s, s * 1.2, s, 6, 4); }
  K.sway = 0;
}

function buildHollow(B) {
  const q = SCENERY.hollow, t = trail(B, 'lg_r23hermit'), at = around(q, t);
  const toC = (x, z) => face(x, z, q.x, q.z);
  const put = (a, d, m, fn, o = {}) => { const [x, z] = at(a, d); return B.prop(x, z, o.ry ?? toC, m, fn, { r: 0, reach: 2, space: m + 0.3, ...loose, ...o }); };

  put(Math.PI + 0.3, 9.6, 2.8, (C) => cottage(B, C), { space: 3.6 });
  put(-1.7, 9.6, 3.0, (C) => spring(B, C), { space: 3.8 });
  put(1.6, 9.8, 1.6, (C) => P.vegPatch(C, 3.2, 2.4), { space: 2.4 });
  put(2.35, 9.5, 0.9, (C, K) => { honeyTable(K); C.rect(0, 0, 0.9, 0.4); });
  put(1.0, 10.5, 0.5, (C, K) => hive(K), { r: 0.45 });
  put(1.15, 11.8, 0.5, (C, K) => hive(K, 0xc8e0f0), { r: 0.45 });
  put(2.1, 11.5, 0.6, (C, K) => { stump(K, 0.5); skep(K, 0, 0.55, 0, 1.1); }, { r: 0.5 });
  put(-2.6, 9.5, 1.4, (C) => shrine(C), { space: 2 });
  put(-0.95, 9, 1.0, (C, K) => { P.bench(K); C.rect(0, 0, 1, 0.35); });
  put(0.85, 6.2, 0.6, (C, K) => birdBath(K), { r: 0.5 });
  put(-0.9, 5.6, 0.5, (C, K) => sundial(K), { r: 0.5 });
  put(1.3, 7.4, 0.4, (C, K) => { fruitBasket(K); K.push(0.7, 0, 0.2, 1); P.wateringCan(K); K.pop(); }, { r: 0.3 });
  for (const [a, d, c] of [[0.75, 13, 0xe8402e], [-0.75, 13, 0xffa030], [2.0, 13.5, 0xe8402e], [-2.3, 14, 0xb060c0]]) put(a, d, 1.2, (C, K) => fruitTree(K, c, 1.15), { r: 0.4, space: 2 });
  for (const [a, d] of [[0.45, 6.5], [-0.45, 6.8], [2.75, 7.4], [-2.95, 7.6]]) put(a, d, 0.45, (C, K) => { stoneLantern(K, 1.3); B.glow(K, 0, 1.65, 0, 1.2); }, { r: 0.4 });

  // flowering arch where the path opens into the garden
  const e = along(t.pts, 0.8);
  B.at(e.x, B.h(e.x, e.z), e.z, e.fwd, (C) => { arbor(C, 2.7, FLOWERS[2]); for (const s of [-1, 1]) C.block(s * 2.7, 0, 1); });

  B.world(q.x, q.z, ({ K }) => {
    const door = at(Math.PI + 0.3, 6.4);
    steppingStones(K, at(0, 7), [q.x, q.z], B.h); steppingStones(K, [q.x, q.z], door, B.h);
    // beds of blooms ringing the clearing
    for (let i = 0; i < 26; i++) {
      const a = 0.5 + (i / 25) * (TAU - 1.0), [x, z] = at(a, 7.6 + (i % 3) * 0.7);
      if (!B.clear(x, z, 0.3) || !B.free(x, z, 0.5)) continue;
      const y = B.h(x, z), pal = BEDS[(i >> 1) % BEDS.length];
      bloomMound(K, x, y + 0.2, z, 0.9, 0.5, 0.9, pal, 16);
      for (let k = 0; k < count(3); k++) { K.push(x + K.rnd(-0.8, 0.8), y, z + K.rnd(-0.8, 0.8), K.R() * 6); if (i % 4 === 0) P.sunflower(K, K.rnd(1.3, 1.8)); else foxglove(K, K.rnd(0.8, 1.2), K.pick([0xe86aa8, 0xb48cff, 0x6aa8ff, 0xfff0f0])); K.pop(); }
      B.take(x, z, 0.8);
    }
    // broad-leaved plants and mushrooms
    for (let i = 0; i < count(30); i++) {
      const [x, z] = at(0.4 + K.R() * (TAU - 0.8), 8.5 + K.R() * 5);
      if (!B.free(x, z, 0.4)) continue;
      const y = B.h(x, z);
      if (i % 5 === 0) mushrooms(K, x, y, z, 1.6, K.pick([0xe0503a, 0xe8a040, 0xb070d0]));
      else for (let k = 0; k < 6; k++) leaf(K, x, y, z, k * 1.05, 1.1, 0.6, 0.9, 0.7, k % 2 ? 0x3f8a48 : 0x5aa848);
    }
    // lanterns hung between the trees
    const A = at(1.2, 9), E = at(-1.2, 9), y = q.y + 5.2;
    const line = sag([A[0], y, A[1]], [E[0], y, E[1]], 1.0, 12);
    K.mat(PAL.rope, 'rope'); K.tube(line, 0.02, 4);
    for (const p of [A, E]) { K.mat(L.wood, 'wood'); K.cyl(p[0], q.y - 0.5, p[1], 0.12, 0.09, 6, 7); }
    [0xffa0c0, 0xffd070, 0xa0e0ff, 0xc0a0ff, 0xffd070].forEach((c, i) => { const p = line[2 + i * 2]; paperLantern(B, K, p[0], p[1] - 0.6, p[2], 0.25, c); });
  });
  for (let i = 0; i < 5; i++) { const [x, z] = at(i * 1.3, 5); B.glows.push({ x, y: q.y + 1.6, z, r: 2.5, c: [0.06, 0.06, 0.015], motes: 10 }); }

  // the garden's trees
  B.add('ancient', ...at(Math.PI - 0.2, 19), 1.0, { space: 5 });
  for (let i = 0; i < 12; i++) {
    const a = 0.55 + (i / 11) * (TAU - 1.1), [x, z] = at(a, 15 + (i % 2) * 3);
    if (B.free(x, z, 2)) B.add(Math.min(a, TAU - a) < 1.7 ? 'pine' : ['blossom', 'tree', 'blossom', 'willow', 'canopy', 'blossom'][i % 6], x, z, i % 6 === 4 ? 0.8 : 1.1, { space: 2.5 });
  }
  const R = B.Rn;
  for (let i = 0; i < count(260); i++) {
    const a = R() * TAU, d = 2 + R() * 14, x = q.x + Math.cos(a) * d, z = q.z + Math.sin(a) * d, k = R();
    if (!B.clear(x, z, -1.2) || !B.free(x, z, 0.3)) continue;
    if (d < 8) { if (k < 0.55) B.add('flowers', x, z, 0.8 + R() * 0.4, { tint: Math.floor(a * 1.3) }); }
    else B.add(k < 0.4 ? 'bush' : k < 0.7 ? 'fern' : k < 0.9 ? 'flowers' : 'glowshroom', x, z, 0.8 + R() * 0.5, { space: 0.7, tint: k >= 0.7 && k < 0.9 ? i : undefined });
  }
  // the hidden way in: ferns, glowing mushrooms and a screen of growth at its mouth
  for (let i = 0; i < count(140); i++) {
    const u = 0.2 + R() * 0.6, s = R() < 0.5 ? -1 : 1, p = along(t.pts, u, s * (2.3 + R() * 4)), k = R();
    if (B.D.main.d(p.x, p.z, 6) < 1 || !B.free(p.x, p.z, 0.4)) continue;
    const kind = u < 0.6 ? (k < 0.5 ? 'bush' : k < 0.8 ? 'fern' : 'rock') : k < 0.45 ? 'fern' : k < 0.7 ? 'bush' : k < 0.85 ? 'glowshroom' : 'flowers';
    B.add(kind, p.x, p.z, 0.8 + R() * 0.6, { space: 0.6, tint: kind === 'flowers' ? 4 : undefined });
  }
  // crags and a stand of pines screen the garden from the road
  const screen = B.rock(q.x - 24, q.z, 'screen');
  for (const [u, off, r, h] of [[0.36, 6, 2.6, 7], [0.42, -6.2, 2.8, 8], [0.5, 6.5, 3, 10], [0.56, -6.5, 3, 9], [0.62, 6.2, 2.8, 9], [0.66, -6.2, 2.8, 9], [0.45, 11, 3.2, 11], [0.48, -11, 3.2, 11]]) {
    const p = along(t.pts, u, off);
    if (B.edge(p.x, p.z) < r + 0.4 || !B.free(p.x, p.z, r * 0.6)) continue;
    const g = B.low(p.x, p.z, r);
    screen.crag(p.x, g - 1.5, p.z, r, h + 1.5 + B.h(p.x, p.z) - g, { col: 0xa6a09c, turf: 0.5, beds: 2, taper: 0.65, crown: 0.5, g });
    B.take(p.x, p.z, r + 0.5);
  }
  for (let i = 0; i < 40; i++) {
    const u = 0.2 + (i / 40) * 0.5, s = i % 2 ? 1 : -1, p = along(t.pts, u, s * (4.8 + ((i >> 1) % 3) * 3 + R()));
    if (B.edge(p.x, p.z) > 1.8 && B.free(p.x, p.z, 1.6)) B.add('pine', p.x, p.z, 1.1 + R() * 0.4, { space: 1.8 });
  }
  for (let i = 0; i < 16; i++) {
    const p = along(t.pts, 0.2 + i * 0.022, (i % 2 ? 1 : -1) * 3.4);
    if (B.edge(p.x, p.z) > 0.4 && B.free(p.x, p.z, 0.5)) B.add(i % 5 === 2 ? 'boulder' : 'bush', p.x, p.z, i % 5 === 2 ? 0.8 : 1.5 + R() * 0.4, { space: 0.8 });
  }
  // a fallen trunk over the way hints that something lies beyond
  const m = along(t.pts, 0.66);
  B.at(m.x, B.h(m.x, m.z), m.z, m.fwd, ({ K }) => {
    K.mat(0x7e5c44, 'wood');
    const arch = curve([[-5, -0.5, 0], [-4.4, 3.2, 0.3], [0, 5.2, 0], [4.4, 3.2, -0.3], [5, -0.5, 0]], 16);
    K.tube(arch, (u) => 0.28 + Math.abs(u - 0.5) * 0.5, 9);
    B.fol.wrap(arch.slice(2, 15).map((p) => K.world(...p).toArray()), 0.5, { bloom: [0xff8ac0, 0xfff4f0, 0xb48cff], nb: 0.2 });
    for (const i of [5, 8, 11]) { const p = K.world(...arch[i]); B.fol.vine(p.x, p.y - 0.2, p.z, Math.sin(m.fwd), Math.cos(m.fwd), 1.0, 1.2); }
  });
  B.take(q.x, q.z, q.r + 6);
}

// ---------------- Juniper Bend ----------------
function buildBend(B) {
  const t = trail(B, 'lg_r23loop');
  // dry-stone walls and sheep-country clutter along the outer edge
  for (const [u0, u1] of [[0.2, 0.33], [0.55, 0.7]]) {
    const pts = []; for (let u = u0; u <= u1; u += 0.03) { const p = along(t.pts, u, 4.4); pts.push([p.x, p.z]); }
    const side = along(t.pts, u0, 4.4), other = along(t.pts, u0, -4.4), c = [-22, 10];
    const flip = Math.hypot(side.x - c[0], side.z - c[1]) < Math.hypot(other.x - c[0], other.z - c[1]);
    const line = flip ? pts.map((_, i) => { const p = along(t.pts, u0 + i * 0.03, -4.4); return [p.x, p.z]; }) : pts;
    B.world(line[0][0], line[0][1], (C) => P.lowWall(C, line, 0.8));
  }
  const outer = (u, d) => { const a = along(t.pts, u, d), b = along(t.pts, u, -d); return Math.hypot(a.x + 22, a.z - 10) > Math.hypot(b.x + 22, b.z - 10) ? a : b; };
  let p = outer(0.47, 7);
  B.prop(p.x, p.z, p.yaw, 2, (C) => greatCairn(B, C), { r: 0, sink: true, space: 2.6, reach: 3 });
  p = outer(0.62, 7.5);
  B.prop(p.x, p.z, p.yaw, 1.5, (C, K) => { P.cart(K); K.push(0.5, 0, 2, 0.4); P.hayBale(K); K.pop(); K.push(-1.2, 0, 2.2, 1.2); P.hayBale(K); K.pop(); }, { r: 1.3, space: 3 });
  p = outer(0.27, 7);
  B.prop(p.x, p.z, p.yaw, 1.2, (C, K) => { log(K, 3, 0.35); K.push(1.8, 0, 1); stump(K); K.pop(); }, { r: 1 });
  for (const u of [0.12, 0.88]) { p = outer(u, 4.5); B.prop(p.x, p.z, (x, z) => face(x, z, 0, z + 8), 0.5, (C) => marker(C, 'JUNIPER BEND'), { r: 0.3 }); }
  for (const u of [0.36, 0.75]) { p = outer(u, 4.3); B.prop(p.x, p.z, 0, 0.5, (C, K) => cairn(K, 1.4), { r: 0.5 }); }
  p = outer(0.8, 4.6); B.prop(p.x, p.z, p.yaw, 1, (C, K) => stoneBench(K), { r: 0.8 });
  // a lone great tree on the knoll inside the loop
  if (B.edge(-22, 10) > 4) B.add('ancient', -22, 10, 0.75, { space: 6 });
}

// ---------------- medic's post ----------------
function buildMedic(B) {
  const [x, z, yaw] = ROUTE23.spots.medic, bx = x - Math.sin(yaw) * 4.6, bz = z - Math.cos(yaw) * 4.6;
  B.prop(bx, bz, yaw, 1.3, (C, K) => {
    K.mat(0xf6f0e6, 'wood'); for (const a of [-1, 1]) for (const b of [-1, 1]) K.cyl(a * 1.8, -0.5, b * 1.1, 0.08, 0.08, b < 0 ? 3.6 : 3.0, 8);
    K.mat(0xf6f0e6, 'cloth'); K.box(0, 1.4, -1.1, 3.6, 3.2, 0.06, { b: 0 });
    for (const s of [-1, 1]) K.box(s * 1.8, 1.2, -0.3, 0.06, 2.8, 1.6, { b: 0 });
    for (let i = 0; i < 8; i++) { K.mat(i % 2 ? 0xfff6ee : 0xe8504a, 'cloth'); K.rbox(-1.75 + i * 0.5, 2.85, 0.2, 0.5, 0.06, 3.2, 0.2, 0, 0, { b: 0 }); K.box(-1.75 + i * 0.5, 2.4, 1.78, 0.5, 0.3, 0.04, { b: 0 }); }
    K.mat(0xe8504a, 'plain', CFX.enamel); K.box(0, 0.5, 0.5, 3.0, 1.0, 0.7, { b: 0.05 });
    K.mat(0xfff6ee, 'plain', CFX.enamel); K.box(0, 1.03, 0.5, 3.2, 0.08, 0.85, { b: 0.03 });
    K.box(0, 0.55, 0.86, 0.6, 0.18, 0.03, { b: 0 }); K.box(0, 0.55, 0.86, 0.18, 0.6, 0.03, { b: 0 });
    for (let i = 0; i < 6; i++) pokeBall(K, -1.0 + (i % 3) * 0.25, 1.17, 0.4 + Math.floor(i / 3) * 0.25, 0.1);
    for (let i = 0; i < 4; i++) { K.mat([0xa66be0, 0xf08a3c, 0xe8b830, 0x5aa86a][i], 'plain', FX.gloss); K.lathe(0.5 + i * 0.22, 1.07, 0.5, [[0.07, 0], [0.08, 0.18], [0.04, 0.25], [0.04, 0.3], [0, 0.3]], 8); }
    lantern(K, 0, 2.3, 0.2, 1.3); B.glow(K, 0, 2.3, 0.4, 1.6);
    C.rect(0, 0, 1.9, 1.2, 0, 3);
  }, { r: 0, reach: 4, road: 0, space: 1.4, sink: true });
  B.take(bx, bz, 3);
}
