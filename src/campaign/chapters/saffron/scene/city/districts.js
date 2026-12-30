import { rng, noise } from '../../../../../core.js';
import { curve } from '../../../../../hd/town/kit.js';
import { tuft, leaf, flower, FLOWERS } from '../../../../../hd/town/parts.js';
import { mailbox, barrel, clothPanel } from '../../../../../hd/town/props.js';
import { sign, ivy, railing, flagPole } from '../../../../../hd/world/civic/common.js';
import { PARK } from '../../layout/city.js';
import { ST, rectPlan } from './facade.js';
import { machiya, pagoda, torii, cottage, warehouse, container, kawara } from './houses.js';
import { C, FX, CFX, HP, PI, TAU, LO, HI, count, blk, soft, face, FESTIVE, BLOOMS } from './util.js';
import { cafeTable, lanternString, toro, box, drum, sack, rocketCrate, rocketR, hangingBanner, bunting, balloons, shrub, blooms, mast, clockFace, vending, planter } from './props.js';

// The neighbourhoods off the main streets.

export function buildDistricts(X, D) {
  const R = rng(777), r = (a, b) => a + (b - a) * R(), pick = (l) => l[Math.floor(R() * l.length)];
  const env = { X, D, R, r, pick, B: X.base, K: X.base.K, F: X.free, H: X.held };
  paintGround(X);
  park(env); market(env); lane(env); depot(env); row(env); courtyard(env); precincts(env); backAlley(env);
}

/** Repaints the terrain masks under the park and the hidden courtyard. */
function paintGround({ ctx }) {
  const F = ctx.F, b8 = (v) => Math.max(0, Math.min(255, Math.round(v * 255)));
  const path = parkPath();
  for (let j = 0; j < F.nz; j++) {
    const z = F.z0 + j * F.step; if (z < 20 || z > 106) continue;
    for (let i = 0; i < F.nx; i++) {
      const x = F.x0 + i * F.step, k = (j * F.nx + i) * 4;
      const inPark = x > -84 && x < -13 && z > 56.5, inCourt = x > 80.5 && x < 116 && z > 22 && z < 53;
      if (!inPark && !inCourt) continue;
      const n = noise(x * 0.3, z * 0.3) - 0.5;
      let p = 0;
      if (inPark) { let d = 1e9; for (const [px, pz] of path) d = Math.min(d, Math.hypot(px - x, pz - z)); p = Math.max(0, Math.min(1, (2.0 - d + n * 1.2) / 1.0)); }
      else { const d = Math.hypot(x - WELL[0], z - WELL[1]); p = Math.max(0, Math.min(0.8, (3.6 - d + n * 1.5) / 1.5)); }
      F.A[k] = b8(p); F.B[k] = b8(1 - p * 0.95);
      if (F.C) { F.C[k + 3] = 0; F.C[k + 1] = b8(inPark ? 0.75 : 0.2); F.C[k] = b8(inPark ? 0 : 0.5); }
    }
  }
  for (const u of ['uFieldA', 'uFieldB', 'uFieldC']) if (F.uniforms[u]) F.uniforms[u].value.needsUpdate = true;
}
let PATH;
const parkPath = () => (PATH ||= [
  ...curve([[-40, 0, 55], [-41, 0, 62], [-44, 0, 70], [-44, 0, 78], [-45, 0, 86]], 40),
  ...curve([[-41, 0, 63], [-30, 0, 66], [-22, 0, 72], [-21, 0, 80]], 24),
  ...curve([[-41, 0, 62], [-52, 0, 63], [-62, 0, 64], [-66, 0, 70]], 24),
].map((p) => [p[0], p[2]]));
const WELL = [101.2, 39.2];

// ---------------- Ginkgo Park ----------------
function park({ X, D, R, r, pick, B, K, F }) {
  const [x0, z0, x1, z1] = PARK, grass = X.D.patches;
  const nearGrass = (x, z, m) => grass.some((g) => Math.hypot(x - g.x, z - g.z) < g.r + m);
  const kinds = ['ginkgo', 'ginkgo', 'ginkgo', 'maple', 'autumn'];
  // two loose rows around the west, south and east edges
  const edge = [];
  for (let z = z0 + 4; z <= z1 + 4; z += 6.5) edge.push([x0 - 2.5, z], [x1 + 1.2, z]);
  for (let x = x0 + 3; x <= x1; x += 6.5) edge.push([x, z1 + 2.5]);
  for (const [x, z] of edge) X.tree(pick(kinds), x + r(-1, 1), z + r(-1, 1), r(0.85, 1.15));
  for (let z = z0 + 2; z <= z1 + 8; z += 7) X.tree(pick(kinds), x0 - 7.5 + r(-1, 1), z, r(1, 1.3));
  for (let x = x0 - 4; x <= x1 + 2; x += 7) X.tree(pick(kinds), x + r(-1.5, 1.5), z1 + 8 + r(-1, 1), r(1, 1.3));
  // a few inside the edge, clear of the tall grass and the hidden things
  for (const [x, z, k] of [[-68, 60, 'ginkgo'], [-68.3, 74, 'maple'], [-58, 88.5, 'ginkgo'], [-36, 88.8, 'autumn'], [-27, 88.6, 'ginkgo'], [-17.8, 62, 'ginkgo'], [-17.6, 76, 'maple'], [-52, 59, 'ginkgo']]) {
    if (nearGrass(x, z, 2.5) || !X.clear(x, z, 1)) continue;
    X.tree(k, x, z, r(0.8, 1.0), { solid: 0.45 }); X.take(x, z, 2);
  }
  // the great ginkgo at the end of the path
  X.tree('ginkgo', -45, 92.5, 1.7, { variant: 1 });
  for (let i = 0; i < count(70); i++) {
    const t = R(), side = Math.floor(R() * 3), o = r(0.3, 3);
    const [x, z] = side === 0 ? [x0 - o, z0 + 2 + t * 36] : side === 1 ? [x1 + o * 0.5, z0 + 2 + t * 36] : [x0 + t * 54, z1 + o];
    X.tree(R() < 0.7 ? 'autumnbush' : 'bush', x, z, r(0.8, 1.4));
  }
  for (let i = 0; i < count(60); i++) {
    const x = r(x0 + 1, x1 - 1), z = r(z0 + 2, z1 - 1);
    if (nearGrass(x, z, 2) || !X.clear(x, z, 0.5) || X.ctx.F.mask('path', x, z) > 0.1) continue;
    X.tree('flowers', x, z, r(0.9, 1.3), { tint: pick([1, 5, 6, 0]) });
  }
  // low wall and railing along the street, with three openings
  const gaps = [[-59, -53], [-43.5, -36.5], [-26, -21]];
  let a = x0;
  const wallRun = (u0, u1) => {
    if (u1 - u0 < 1) return;
    const z = z0 + 0.6;
    K.mat(C.stone, 'masonry'); blk(K, (u0 + u1) / 2, -0.2, z, u1 - u0, 0.75, 0.5);
    K.mat(C.ivory, 'stone'); K.box((u0 + u1) / 2, 0.6, z, u1 - u0 + 0.1, 0.12, 0.64, { b: 0.02 });
    railing(K, [u0, 0.65, z], [u1, 0.65, z], 0.7, 0x3e3a36, { gap: LO ? 0.8 : 0.4 });
    for (const u of [u0, u1]) { K.mat(C.stone, 'stone'); soft(K, u, -0.1, z, 0.7, 1.7, 0.7); K.mat(C.gilt, 'plain', FX.gloss); K.ball(u, 1.8, z, 0.22, 0.22, 0.22, 8, 6); }
    X.rect((u0 + u1) / 2, z, (u1 - u0) / 2 + 0.3, 0.3); X.mow((u0 + u1) / 2, z, (u1 - u0) / 2, 0.4);
  };
  for (const [g0, g1] of gaps) { wallRun(a, g0); a = g1; }
  wallRun(a, x1);
  // entrance arch
  const z = z0 + 0.6;
  K.mat(0x3e3a36, 'plain', FX.gloss);
  for (const s of [-1, 1]) K.cyl(-40 + s * 3.5, 1.5, z, 0.12, 0.1, 3.2, 8);
  K.tube(Array.from({ length: 13 }, (_, i) => { const t = (i / 12) * PI; return [-40 + Math.cos(t) * 3.5, 4.6 + Math.sin(t) * 1.2, z]; }), 0.08, 6);
  K.tube(Array.from({ length: 13 }, (_, i) => { const t = (i / 12) * PI; return [-40 + Math.cos(t) * 3.5, 4.3 + Math.sin(t) * 0.9, z]; }), 0.05, 5);
  for (const f of [0, PI]) B.at(-40, z, f, (K2, L) => sign(L, 'GINKGO PARK', 0, 4.75, 0.02, 4.2, 0.7, { bg: '#2f5a48', fg: '#f6cf6a', style: 'serif', track: 0.1, frame: C.gilt, f: 0.08, d: 0.08 }));
  for (const s of [-1, 1]) balloons(F, -40 + s * 3.5, 2, z, 5, 3.4);

  // benches and lamps beside the path
  for (const [x, zz, ry] of [[-47, 66, HP], [-41, 74, -HP], [-26, 65.5, -0.6], [-57, 60.8, 0], [-48, 84, HP]]) D.bench(x, zz, ry, { mow: true });
  for (const [x, zz] of [[-37, 60.5], [-47.5, 72], [-41.5, 82], [-25, 70], [-60, 66.5]]) D.lamp(x, zz, 0, { single: true, h: 4.0, force: true });
  // leaf piles the groundskeeper raked
  for (const [x, zz] of [[-33, 62.5], [-50, 66], [-24, 84]]) {
    K.mat(0xe8a020, 'leaf', FX.leaf); tuft(K, x, 0.1, zz, 1.0, 0.5, 0.9, 24);
    K.mat(0xc8a070, 'wood'); K.rod([x + 0.3, 0.3, zz], [x + 0.9, 1.7, zz + 0.2], 0.025, 0.025, 4);
  }
  // picnic blankets after liberation
  for (const [x, zz, c] of [[-35, 70, 0xd8483a], [-50, 60.5, 0x3a78c8]]) {
    F.at(x, zz, 0.4, (P) => { P.mat(c, 'gingham'); P.box(0, 0.06, 0, 2.4, 0.04, 1.8, { b: 0, skip: 'y' }); P.mat(0xc89a58, 'thatch'); P.box(0.5, 0.28, 0, 0.6, 0.4, 0.4, { b: 0.04 }); });
  }
  // stone lanterns mark the end of the path
  for (const s of [-1, 1]) D.prop(-45 + s * 2.6, 87.5, 0, 0.4, (P) => toro(P, 1.1));
  bunting(F, [-37, 4.2, 60.5], [-47.5, 4.2, 72], 0.8); bunting(F, [-47.5, 4.2, 72], [-41.5, 4.2, 82], 0.8);
}

// ---------------- South Market ----------------
function market({ X, D, B, K, F, H }) {
  // market hall closing the south side
  const hall = [-9, 81, 27, 92], cx = 9;
  X.putTower([-14, 57, -9, 80], 14, 'slab', { face: 1, stone: 0xe0a878, acc: 3 });
  X.putTower([27, 57, 32, 80], 13, 'slab', { face: 3, stone: 0xe8c090, acc: 1 });
  X.solid(...hall, 16);
  const T = X.towers, brick = 0xc87850;
  T.seed = 0.31;
  T.s(ST.shop, 0xe8c8a0, 3); T.walls(rectPlan(18, 5.5, cx, 86.5), -0.2, 5, { style: (i) => (i === 2 ? ST.shop : ST.stone) });
  T.s(ST.arch, brick, 5); T.prism(rectPlan(18, 5.5, cx, 86.5), 5, 12.2);
  T.s(ST.flat, C.cream); T.ledge(rectPlan(18, 5.5, cx, 86.5), 4.9, 0.6, 0.4); T.ledge(rectPlan(18, 5.5, cx, 86.5), 12, 0.8, 0.6);
  // barrel-vaulted glass roof
  T.push(cx, 12.6, 86.5, 0, 0, HP);
  T.s(ST.glass, 0xd8c0a0); T.lathe(0, -17, 0, [[5, 0], [5, 34]], 16, { a0: -HP, arc: PI });
  T.s(ST.metal, C.copper); for (let i = 0; i <= 8; i++) T.lathe(0, -17 + i * 4.25 - 0.15, 0, [[5.15, 0], [5.15, 0.3]], 16, { a0: -HP, arc: PI });
  T.pop();
  for (const s of [-1, 1]) { T.s(ST.flat, brick); T.face(Array.from({ length: 9 }, (_, i) => { const a = (i / 8) * PI; return [cx + s * 17, 12.6 + Math.sin(a) * 5, 86.5 + Math.cos(a) * 5]; }), [s, 0, 0]); }
  // clock tower
  T.s(ST.tile, brick); T.prism(rectPlan(3, 3, cx, 83.5), 0, 20);
  T.s(ST.flat, C.cream); for (const y of [12, 19.8]) T.ledge(rectPlan(3, 3, cx, 83.5), y, 0.6, 0.4, { full: true });
  T.s(ST.glow, 0xffc870, 1); T.prism(rectPlan(2, 2, cx, 83.5), 20.4, 23);
  T.s(ST.flat, C.cream); for (const a of [-1, 1]) for (const b of [-1, 1]) T.blk(cx + a * 2, 20.4, 83.5 + b * 2, 0.7, 2.6, 0.7);
  T.s(ST.metal, C.copper); T.spire(rectPlan(2.6, 2.6, cx, 83.5), 23, 6);
  T.s(ST.metal, C.gilt); T.post(cx, 28.5, 83.5, 0.25, 0, 3, 5);
  B.at(cx, 80.5, PI, (P, L) => {
    clockFace(P, 0, 16.5, 0, 1.9);
    sign(L, 'SOUTH MARKET', 0, 9.5, 0.05, 5.4, 1.2, { bg: '#2f5a48', fg: '#f6cf6a', style: 'serif', track: 0.08, frame: C.gilt });
    P.mat(C.cream, 'stone'); P.box(0, 3, 0.1, 4.6, 6, 0.3, { b: 0.05 });
    P.mat(0x3a2a22, 'wood'); P.box(0, 2.2, 0.28, 3.4, 4.4, 0.1, { b: 0 });
    P.mat(0xffc880, 'plain', CFX.lamp); P.box(0, 5.1, 0.28, 3.2, 0.8, 0.08, { b: 0 });
    P.mat(C.brass, 'plain', FX.gloss); P.box(0, 2.2, 0.35, 0.1, 4.4, 0.06, { b: 0 });
  });
  H.at(cx, 80.5, PI, (P, L) => { hangingBanner(L, 0, 14.2, 0.8, 3.6, 7.5, 'rocket'); });
  for (const s of [-1, 1]) flagPole(F, cx + s * 16, 12.8, 81.5, 5, 2.6, 1.6, [0xd8503a, 0xfff4e0, 0xf0c050]);

  // entrance arch from the south street
  const gz = 57;
  for (const x of [-1, 19]) {
    K.mat(brick, 'masonry'); soft(K, x, -0.1, gz, 1.1, 6, 1.1, 0.05, 0.2);
    K.mat(C.cream, 'stone'); K.box(x, 6, gz, 1.4, 0.3, 1.4, { b: 0.04 }); K.box(x, 0.4, gz, 1.3, 0.8, 1.3, { b: 0.04 });
    K.mat(0xffd080, 'plain', CFX.lamp); K.ball(x, 6.6, gz, 0.4, 0.4, 0.4, 10, 8);
    X.rect(x, gz, 0.6, 0.6, 0, 6);
  }
  K.mat(0x2f5a48, 'plain', CFX.enamel);
  for (const dy of [0, 1.3]) K.tube(Array.from({ length: 17 }, (_, i) => { const t = i / 16; return [-1 + t * 20, 5.2 + dy + Math.sin(t * PI) * 1.6, gz]; }), 0.1, 6);
  for (let i = 1; i < 16; i++) { const t = i / 16, y = 5.2 + Math.sin(t * PI) * 1.6; K.rod([-1 + t * 20, y, gz], [-1 + t * 20, y + 1.3, gz], 0.04, 0.04, 4); }
  for (const f of [0, PI]) B.at(cx, gz, f, (P, L) => sign(L, 'SOUTH MARKET', 0, 7.45, 0.1, 8, 1.3, { bg: '#c8402e', fg: '#fff2d0', style: 'round', track: 0.05, frame: C.gilt, d: 0.1 }));

  // masts and criss-crossing bunting
  const M = [[-6.8, 58.5], [24.8, 58.5], [-6.8, 70], [24.8, 70], [4, 79], [15.5, 79]];
  for (const [x, z] of M) { B.at(x, z, 0, (P) => mast(P, 7)); X.circ(x, z, 0.4); balloons(F, x + 0.3, 0.6, z, 5, 3); }
  for (const [a, b] of [[0, 3], [1, 2], [2, 5], [3, 4], [0, 4], [1, 5]]) bunting(F, [M[a][0], 6.8, M[a][1]], [M[b][0], 6.8, M[b][1]], 1.3, FESTIVE, 0.9);
  for (const [a, b] of [[2, 3], [4, 5]]) lanternString(F.K, [M[a][0], 6.2, M[a][1]], [M[b][0], 6.2, M[b][1]], 1.0, a === 2 ? 16 : 7, [0xff7a40, 0xffc040, 0xff5a70], 1.1);
  // crates of produce stacked in the corners
  for (const [x, z] of [[-7, 79], [25, 79], [25, 61]]) {
    X.rect(x, z, 0.8, 0.8);
    F.at(x, z, 0.3, (P) => { box(P, -0.3, 0, 0, 0.8); box(P, 0.4, 0, 0.3, 0.7, 0xb07a48, 0.4); box(P, -0.3, 0.8, 0, 0.6, 0xc89a60, 0.2); P.mat(0xf2a020); for (let i = 0; i < 5; i++) P.ball(0.25 + (i % 3) * 0.15, 0.76, 0.2 + (i % 2) * 0.18, 0.1, 0.1, 0.1, 6, 4); });
    H.at(x, z, 0.3, (P) => { rocketCrate(P, 0, 0, 0, 1.2); rocketCrate(P, 0.1, 1.02, 0, 0.8, 0.5); });
  }
  D.bench(9, 79.2, PI, { force: true });
  // café tables and a produce cart along the open north side
  for (const [x, z, c] of [[-4.3, 60, 0xd8503a], [22, 60, 0x2f8a88], [-4.3, 69.5, 0xe0a020]]) D.prop(x, z, x, 1.0, (P) => cafeTable(P, c), { force: true });
  D.cache(-6.9, 74, HP); D.cache(24.9, 74, -HP);
  for (const x of [-5, 23]) D.planter(x, 57, 0, 3, 0.9, { force: true });
}

// ---------------- Lantern Lane ----------------
function lane({ X, B, K, F, H }) {
  let s = 1;
  const M = (b, f, o) => machiya(X, b, f, s++, o);
  // inside the loop
  M([47, 57, 55, 63.8], 3, { sides: [3] }); M([47, 64.2, 55, 71], 0, { sides: [3] });
  M([55.4, 65.8, 64.6, 71], 0);
  M([65, 64.2, 73, 71], 0, { sides: [1] }); M([65, 57, 73, 63.8], 1, { sides: [1] });
  pagoda(X, 60, 61.2, 0.9);
  // west of lane 1
  M([32.5, 57, 39, 64], 1, { sides: [1] }); M([32.5, 64.4, 39, 71], 1); M([32.5, 71.4, 39, 79], 1);
  // south of lane 2
  for (let x = 33, i = 0; x < 80; x += 9.2, i++) M([x, 79.2 + (i % 2) * 0.4, x + 8.8, 87], 2);
  // along lane 3
  M([66.5, 21.5, 73, 30], 1, { sides: [1] }); M([66.5, 30.4, 73, 39], 1); M([66.5, 39.4, 73, 48], 1); M([66.5, 48.4, 73, 56.6], 1);
  M([81, 21.5, 88, 29], 3, { sides: [3] }); M([81, 29.4, 88, 37.3], 3);
  M([81, 46.2, 87.4, 52.4], 3); M([81, 52.8, 87.4, 59.2], 3);
  M([81, 66.8, 87.2, 72.5], 3); M([81, 72.9, 87.2, 78.6], 3);

  // close the gap between the ring road and the quarter
  for (const z of [21.2, 56.2]) { K.mat(0xe6d2b0, 'plaster'); blk(K, 64.6, -0.2, z, 4, 3.2, 0.5); K.push(64.6, 0, z); kawara(K, 2, 0.25, 3, 0.4, 0x4e5664, { over: 0.4, gover: 0.1, lift: 0, plain: true }); K.pop(); X.rect(64.6, z, 2, 0.3, 0, 3); }
  for (let z = 25; z < 54; z += 7) X.tree('maple', 64.6, z, 0.7);
  // gates into the quarter
  B.at(43, 57.5, 0, (P, L) => { torii(P, 3.4, 5.6); for (const f of [0, PI]) { P.push(0, 0, 0, f); sign(L, 'LANTERN LANE', 0, 5.05, 0.16, 2.6, 0.6, { bg: '#2a1e18', fg: '#f4d070', style: 'serif', frame: 0xc8a040, f: 0.05, d: 0.05, px: 64 }); P.pop(); } });
  B.at(77, 22, 0, (P, L) => { torii(P, 3.4, 5.6); for (const f of [0, PI]) { P.push(0, 0, 0, f); sign(L, 'LANTERN LANE', 0, 5.05, 0.16, 2.6, 0.6, { bg: '#2a1e18', fg: '#f4d070', style: 'serif', frame: 0xc8a040, f: 0.05, d: 0.05, px: 64 }); P.pop(); } });
  for (const [x, z] of [[43, 57.5], [77, 22]]) for (const q of [-1, 1]) X.circ(x + q * 3.4, z, 0.35);

  // strings of lanterns: all lit when free, a dim few under occupation
  const strings = [];
  for (let z = 61; z < 72; z += 4.5) strings.push([[39.3, 5.2, z], [46.7, 5.2, z + 1.5]]);
  for (let x = 48; x < 72; x += 5) strings.push([[x, 5.2, 71.3], [x + 1.5, 5.2, 79.2]]);
  for (let z = 26; z < 72; z += 5) if (Math.abs(z - 41) > 4 && Math.abs(z - 63) > 4) strings.push([[73.3, 5.2, z], [80.7, 5.2, z + 1.5]]);
  strings.forEach(([a, b], i) => {
    lanternString(F.K, a, b, 0.7, 6, i % 2 ? [0xff5a30, 0xffb040] : [0xffd890, 0xff5a30], 0.85);
    lanternString(H.K, a, b, 0.7, 4, [0x9a3a2a, 0x8a6a50], 0.85, i % 4 === 0);
  });
  // odds and ends against the walls, outside the walkable strip
  const nook = (x, z, ry, fn) => B.at(x, z, ry, fn);
  nook(39.6, 64.2, HP, (P) => barrel(P, 0.8)); nook(46.5, 64, 0, (P) => { box(P, 0, 0, 0, 0.7); box(P, 0, 0.7, 0, 0.5, 0xb07a48, 0.5); });
  nook(73.5, 48.2, HP, (P) => vending(P, 0xd8483a)); nook(51.6, 78.6, 0, (P) => { barrel(P, 0.8, 0x8a6a48); P.push(0.8, 0, 0); barrel(P, 0.7); P.pop(); });
  nook(61, 78.6, 0, (P) => toro(P, 0.8)); nook(73.6, 30.2, 0, (P) => toro(P, 0.8));
  for (const [x, z] of [[39.5, 60], [46.5, 68], [56, 78.6], [68, 78.6], [73.5, 45], [80.5, 26], [80.5, 55], [73.5, 60]]) {
    X.tree('bush', x, z, 0.55);
  }
  // Rocket supplies along the lane
  for (const [x, z, ry] of [[39.5, 68, HP], [58, 71.5, 0], [70, 78.6, PI], [73.5, 50, HP], [80.5, 33, -HP]]) H.at(x, z, ry, (P) => { rocketCrate(P, 0, 0, 0, 0.8); rocketCrate(P, 0.9, 0, 0, 0.7, 0.3); });
  for (const [x, z, ry] of [[39.5, 68, HP], [58, 71.5, 0], [70, 78.6, PI], [73.5, 50, HP], [80.5, 33, -HP]]) F.at(x, z, ry, (P) => {
    // red-clothed tea bench with a parasol
    P.mat(0xc8402e, 'cloth'); soft(P, 0, 0.4, 0, 1.8, 0.1, 0.6); P.mat(C.woodDark); for (const q of [-0.7, 0.7]) blk(P, q, 0, 0, 0.1, 0.4, 0.5);
    P.rod([0.6, 0, -0.2], [0.6, 2.4, -0.2], 0.03, 0.03, 4); P.mat(0xd8402e, 'cloth'); P.lathe(0.6, 2.1, -0.2, [[1.1, 0], [0, 0.45]], 10); P.lathe(0.6, 2.1, -0.2, [[0, 0.43], [1.1, -0.02]], 10);
  });
}

// ---------------- depot ----------------
function depot({ X, B, K, F, H }) {
  warehouse(X, [100.8, 52, 112, 74], 3, 9, 0xc0a888, { sign: 'SAFFRON FREIGHT', doors: 2 });
  warehouse(X, [88, 72.8, 100.5, 83], 2, 7.5, 0x9aa4a8, { doors: 1, door: 0x6a7a8a });
  warehouse(X, [88, 47.5, 100.5, 53.4], 0, 6.5, 0xa89080, { doors: 1 });
  // gantry over the entrance
  K.mat(0xd8a020, 'plain', CFX.enamel);
  for (const z of [59.7, 66.3]) blk(K, 87.5, 0, z, 0.4, 5.5, 0.4);
  K.box(87.5, 5.5, 63, 0.5, 0.6, 7.4, { b: 0.03 });
  B.at(87.2, 63, -HP, (P, L) => sign(L, 'DEPOT 7', 0, 5.5, 0, 3.4, 0.8, { bg: '#2a2a30', fg: '#f0c020', style: 'sans', track: 0.1, frame: 0x2a2a30, f: 0.05, px: 64 }));
  // containers in the corners
  const cont = (x, z, ry, col, y = 0, len = 6) => { B.at(x, z, ry, (P) => container(P, col, len), y); if (!y) X.rect(x, z, len / 2, 1.2, ry, 3); };
  cont(91.3, 55.4, 0, 0x3a6a8a); cont(91.3, 55.4, 0.05, 0xb85a3a, 2.6);
  cont(91, 70.6, 0, 0x5a7a5a, 0, 5);
  // pallets and drums
  const pallet = (P) => { P.mat(0xb08a58, 'planks'); blk(P, 0, 0.08, 0, 1.4, 0.08, 1.2); for (const o of [-0.5, 0, 0.5]) blk(P, 0, 0, o, 1.4, 0.08, 0.12); };
  B.at(99.2, 62, HP, (P) => { pallet(P); box(P, -0.3, 0.16, 0, 0.7); box(P, 0.35, 0.16, 0.1, 0.6); box(P, -0.2, 0.86, 0, 0.55, 0xb07a48, 0.3); }); X.rect(99.2, 62, 0.6, 0.7);
  B.at(99.3, 71.2, 0, (P) => { drum(P, 0, 0, 0, 0x3a6a8a); drum(P, -0.7, 0, 0.1, 0xc8a030); drum(P, 0.1, 0, -0.7, 0x8a3a2a); }); X.circ(99.1, 71, 0.8);
  // forklift
  B.at(89.4, 58.3, 0.2, (P) => {
    P.mat(0xe8a820, 'plain', CFX.enamel); soft(P, 0, 0.3, 0, 1.1, 0.8, 1.7, 0.06); soft(P, 0, 1.0, -0.6, 1.1, 0.4, 0.5, 0.06);
    P.mat(0x2a2a30); for (const a of [-1, 1]) for (const b of [-0.55, 0.55]) { P.push(a * 0.55, 0.3, b, 0, 0, HP); P.cyl(0, -0.12, 0, 0.3, 0.3, 0.24, 10, { bottom: true }); P.pop(); }
    for (const a of [-1, 1]) { for (const b of [-0.5, 0.4]) blk(P, a * 0.48, 1.1, b, 0.06, 1.1, 0.06); blk(P, a * 0.35, 0.1, 0.95, 0.08, 2.4, 0.08); P.box(a * 0.25, 0.15, 1.4, 0.12, 0.05, 0.9, { b: 0 }); }
    P.box(0, 2.2, -0.05, 1.05, 0.06, 1.0, { b: 0 });
  });
  X.rect(89.4, 58.3, 0.6, 1.0, 0.2);
  // floodlight
  K.mat(0x5a5a60); K.cyl(100.4, 0, 54.4, 0.15, 0.1, 9, 6); K.box(100.2, 9, 54.6, 1.2, 0.5, 0.6, { b: 0.03 });
  K.mat(0xfff0d0, 'plain', CFX.lamp); K.box(100.2, 8.74, 54.6, 1.0, 0.05, 0.45, { b: 0 });

  // shared footprint for the hoard
  X.rect(95.5, 71.2, 1.6, 0.6);
  H.at(95.5, 71.2, PI, (P) => { rocketCrate(P, -1, 0, 0, 1.1); rocketCrate(P, 0.15, 0, 0, 1.1, 0.1); rocketCrate(P, 1.15, 0, 0, 0.9, -0.2); rocketCrate(P, -0.5, 0.94, 0, 1.0, 0.3); });
  F.at(95.5, 71.2, PI, (P) => { for (let i = 0; i < 3; i++) { P.push(-1 + i, 0, 0); pallet(P); P.pop(); } for (let i = 0; i < 6; i++) sack(P, -1.1 + (i % 3) * 1.05, 0.16 + Math.floor(i / 3) * 0.3, 0, [0xd8c8a0, 0xc8b088, 0xe0d0b0][i % 3]); });
  H.at(100.8, 63, -HP, (P, L) => { for (const q of [-1, 1]) hangingBanner(L, q * 8.6, 8.4, 0.5, 1.8, 5, 'rocket'); });
  H.at(91.3, 56.62, 0, (P) => rocketR(P, 0, 1.3, 0.03, 1.8));
  H.at(91.3, 55.4, 0.05, (P) => rocketR(P, 0, 3.9, 1.25, 1.8));
  F.at(91.3, 55.4, 0.05, (P, L) => sign(L, 'OPEN FOR BUSINESS', 0, 3.9, 1.26, 4.6, 0.9, { bg: '#fff6e6', fg: '#2f7a58', style: 'round', f: 0, px: 64 }));
  bunting(F, [88, 6, 54.5], [100, 6, 72], 1.5);
}

// ---------------- Copycat Row ----------------
function row({ X, D, B, K, F, H }) {
  cottage(X, [-97, -41, -88.6, -33.4], 0, 1, { smoke: true, h: 5.8 });
  cottage(X, [-87.8, -40.5, -80, -33.4], 0, 0);
  cottage(X, [-105, -32, -97.4, -22], 1, 3, { smoke: true });
  cottage(X, [-105, -21, -97.4, -11], 1, 2);
  cottage(X, [-96, -8.6, -87, -2], 2, 4);
  cottage(X, [-86, -8.6, -79, -2], 2, 1, { smoke: true });
  cottage(X, [-78.5, -33, -70, -25.4], 0, 2);
  cottage(X, [-78.5, -16.6, -70, -9], 2, 0);
  cottage(X, [-69.4, -33, -64, -25.4], 0, 4, { h: 5.8 });
  cottage(X, [-69.4, -16.6, -64, -9], 2, 3, { h: 5.8 });
  // picket fences in front of the houses, outside the walkable square
  const fence = (ax, az, bx, bz) => {
    const len = Math.hypot(bx - ax, bz - az), n = Math.round(len / (LO ? 0.5 : 0.3)), a = Math.atan2(-(bz - az), bx - ax);
    K.push(ax, 0, az, a); K.mat(0xfff8ec, 'wood');
    for (const y of [0.3, 0.65]) K.box(len / 2, y, 0, len, 0.07, 0.05, { b: 0 });
    for (let i = 0; i <= n; i++) K.box((i * len) / n, 0.45, 0.04, 0.1, 0.9, 0.04, { b: 0, skip: 'y' });
    K.pop();
  };
  fence(-96, -32.3, -94, -32.3); fence(-91.6, -32.3, -85.2, -32.3); fence(-82.6, -32.3, -80, -32.3);
  fence(-96.3, -32, -96.3, -28.3); fence(-96.3, -25.7, -96.3, -17.3); fence(-96.3, -14.7, -96.3, -10);
  fence(-96, -9.7, -92.8, -9.7); fence(-90.2, -9.7, -83.8, -9.7); fence(-81.2, -9.7, -80, -9.7);
  for (const [x, z, ry, c] of [[-91.2, -32.6, 0, 0xd8483a], [-82.2, -32.6, 0, 0x3a78c8], [-96.6, -25.3, HP, 0xe8a020], [-89.8, -9.4, PI, 0x4a9a5a]]) B.at(x, z, ry, (P) => mailbox(P, c));
  // garden greenery in the gaps
  for (const [x, z] of [[-88.2, -33], [-96.8, -21.5], [-86.5, -9.2], [-97, -33], [-79.5, -30], [-79.5, -12]]) { X.tree('bush', x, z, 0.7); X.tree('flowers', x + 0.3, z + 0.3, 1.2, { tint: 2 }); }
  X.tree('blossom', -100, -37, 0.9); X.tree('maple', -101, -6, 0.9); X.tree('ginkgo', -74, -37, 0.9); X.tree('blossom', -74, -5, 0.8);
  // a blossoming tree and benches in the square's corners
  D.tree(-82.3, -29.8, 0.62, { bed: 1.2, kind: 'blossom', force: true });
  D.tree(-82.3, -12.2, 0.6, { bed: 1.2, kind: 'ginkgo', force: true });
  D.bench(-93.5, -31.2, 0, { force: true }); D.bench(-95.2, -19.5, HP, { force: true }); D.bench(-86, -10.8, PI, { force: true });
  D.lamp(-79.4, -24.7, 0, { single: true, h: 3.4, force: true }); D.lamp(-79.4, -17.3, 0, { single: true, h: 3.4, force: true });
  // laundry strung high across the lane
  for (const x of [-76, -67]) {
    const W = X.cloth;
    K.mat(0xf0e6d0); K.rod([x, 5.0, -25.4], [x + 1, 5.0, -16.6], 0.015, 0.015, 3);
    for (let i = 0; i < 6; i++) { W.push(x + 0.15 + i * 0.14, 5.0, -24 + i * 1.2, HP - 0.11); clothPanel(W, 0.9, i % 2 ? 0.7 : 1.0, [0xfff8ec, 0xe87a8a, 0x6aa8d8, 0xf6c445, 0x8ac88a, 0xc8a0e8][(i + (x & 3)) % 6], { nu: 3, nv: 3, amp: 0.25 }); W.pop(); }
  }
  // a little stage for Mimic Mara
  B.at(-88, -22, HP, (P) => { P.mat(0xc86a8a, 'cloth'); P.lathe(0, 0.02, 0, [[1.8, 0.02], [0, 0.02]], 24); P.mat(0xfff0e0); P.lathe(0, 0.045, 0, [[1.6, 0], [1.45, 0]], 24); });
  for (const [x, z] of [[-91.5, -27], [-86.5, -15.5]]) D.planter(x, z, 0, 2.4, 1.0, { force: true, col: 0xd8b8a0 });
  bunting(F, [-96.5, 5.5, -32.5], [-80, 5.5, -10], 1.5); bunting(F, [-96.5, 5.5, -9.5], [-80, 5.5, -32], 1.5);
  balloons(F, -82.3, 0.6, -28.7, 5, 2.4, [0xff8ab0, 0xfff4f0, 0xc8a0ff]);
  H.at(-95.5, -27.5, HP, (P) => { rocketCrate(P, 0, 0, 0, 0.8); });
  F.at(-95.5, -27.5, HP, (P) => { planter(P, 1.2, 0.7); blooms(P, 0, 0.9, 0, 0.5, 0.3, 0.35, 12, BLOOMS[0], 0.13); });
  X.rect(-95.5, -27.5, 0.4, 0.6);
}

// ---------------- the Forgotten Courtyard ----------------
function courtyard({ X, B, K, R, r, pick }) {
  const T = X.D.trailSet, cx = 100, cz = 36;
  // old enclosing wall following the edge of the clearing
  const ring = [];
  for (let i = 0; i <= 40; i++) {
    const a = (i / 40) * TAU, dx = Math.cos(a), dz = Math.sin(a);
    let d = 5; while (d < 14 && T.d(cx + dx * d, cz + dz * d) < 1.0) d += 0.25;
    ring.push(d < 12 ? [cx + dx * d, cz + dz * d] : null);
  }
  const mossy = [0xa89c88, 0x9c9280, 0xb0a48e, 0x98a080];
  const wallSeg = (a, b, h) => {
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]), ang = Math.atan2(-(b[1] - a[1]), b[0] - a[0]);
    K.push((a[0] + b[0]) / 2, 0, (a[1] + b[1]) / 2, ang);
    K.mat(pick(mossy), 'masonry'); K.us *= 1.6; blk(K, 0, -0.3, 0, len + 0.25, h + 0.3, 0.7, 0.35);
    K.mat(0x6a8a48, 'leaf', FX.leaf); K.box(0, h + 0.03, 0, len + 0.3, 0.14, 0.8, { b: 0.04 });
    K.pop();
    X.rect((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, len / 2 + 0.1, 0.4, ang, h);
  };
  for (let i = 0; i < 40; i++) if (ring[i] && ring[i + 1]) wallSeg(ring[i], ring[i + 1], 2.6 + Math.sin(i * 0.7) * 0.5 + r(0, 0.4));
  // walls along the passage
  const pts = X.D.trails[0].pts;
  for (const s of [-1, 1]) {
    let prev = null;
    for (let i = 1; i < pts.length - 2; i++) {
      const p = pts[i], q = pts[i + 1], l = Math.hypot(q[0] - p[0], q[1] - p[1]), nx = (-(q[1] - p[1]) / l) * s, nz = ((q[0] - p[0]) / l) * s;
      const w = [p[0] + nx * 3.0, p[1] + nz * 3.0];
      if (prev && T.d(w[0], w[1]) > 0.5) wallSeg(prev, w, 3.2);
      prev = w;
    }
  }
  // towers crowding behind the wall
  X.putTower([89, 21, 100, 26.5], 16, 'slab', { lod: 1 });
  X.putTower([110, 28, 120, 48], 24, 'deco', { lod: 1 });

  // the old well
  B.at(WELL[0], WELL[1], face(WELL[0], WELL[1], 94, 37), (P) => {
    P.mat(0x8a8478, 'masonry'); P.lathe(0, -0.2, 0, [[1.25, 0, 0.6], [1.2, 1.1], [0.9, 1.1], [0.9, 0.4, 0.3]], 16);
    for (let j = 0; j < 3; j++) for (let i = 0; i < 12; i++) { const a = ((i + j * 0.5) / 12) * TAU; P.mat(P.vary(pick(mossy), 0.1), 'stone'); P.rbox(Math.cos(a) * 1.2, 0.16 + j * 0.3, Math.sin(a) * 1.2, 0.58, 0.27, 0.2, 0, -a + HP, 0, { b: 0.05 }); }
    for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU; P.mat(P.vary(0xb0a894, 0.08), 'stone'); P.rbox(Math.cos(a) * 1.08, 0.98, Math.sin(a) * 1.08, 0.66, 0.16, 0.5, 0, -a + HP, 0.03, { b: 0.04 }); }
    P.mat(0x2a7a8a, 'plain', CFX.water); P.lathe(0, 0.45, 0, [[0.92, 0], [0, 0]], 16);
    P.mat(0x6a8a48, 'leaf', FX.leaf); for (let i = 0; i < 6; i++) { const a = i * 1.1; tuft(P, Math.cos(a) * 1.3, 0.15 + (i % 3) * 0.3, Math.sin(a) * 1.3, 0.3, 0.2, 0.3, 8); }
    P.mat(0x6a5040, 'wood');
    for (const s of [-1, 1]) P.rbox(s * 1.1, 1.9, 0, 0.2, 2.2, 0.2, 0, 0, s * 0.03, { b: 0.03 });
    P.rod([-1.3, 2.2, 0], [1.4, 2.2, 0], 0.09, 0.09, 8, { bottom: true });
    P.mat(0x4a4a50, 'plain'); P.rod([1.4, 2.2, 0], [1.4, 1.9, 0.2], 0.03, 0.03, 4); P.rod([1.4, 1.9, 0.2], [1.65, 1.9, 0.2], 0.03, 0.03, 4);
    P.mat(0xc8b088, 'rope'); P.rod([-0.3, 2.2, 0], [0.3, 2.2, 0], 0.13, 0.13, 8); P.rod([0, 2.2, 0.12], [0, 1.6, 0.12], 0.02, 0.02, 4);
    P.mat(0x8a6a48, 'wood'); P.lathe(0, 1.25, 0.12, [[0, 0], [0.16, 0], [0.21, 0.34], [0.18, 0.34], [0, 0.25, 0.4]], 10);
    kawara(P, 1.3, 0.8, 2.95, 0.9, 0x5a6a5a, { over: 0.5, gover: 0.3 });
    P.mat(0x6a8a48, 'leaf', FX.leaf); tuft(P, 0.6, 3.5, 0.5, 0.5, 0.15, 0.4, 10); tuft(P, -0.8, 3.3, -0.7, 0.4, 0.12, 0.35, 8);
  });
  X.circ(WELL[0], WELL[1], 1.35); X.mow(WELL[0], WELL[1], 1.4, 1.4);

  // overgrowth
  X.tree('willow', 106.5, 43.5, 0.9); X.tree('maple', 95, 29.5, 0.9); X.tree('tree', 107, 29.5, 1.0); X.tree('ginkgo', 98, 45.6, 0.9);
  for (let i = 0; i < 40; i++) {
    const p = ring[i]; if (!p) continue;
    const x = cx + (p[0] - cx) * 0.9, z = cz + (p[1] - cz) * 0.9, v = R();
    if (Math.hypot(x - 103, z - 33) < 2.5) continue;
    if (v < 0.45) X.tree('bush', x, z, r(0.7, 1.1)); else if (v < 0.8) X.tree('fern', x, z, r(1, 1.5)); else X.tree('rock', x, z, r(0.5, 0.9));
    if (i % 4 === 0 && HI) B.at(p[0], p[1], face(p[0], p[1], cx, cz), (P) => { P.push(0, 0, 0.3); for (const o of [-0.6, 0, 0.6]) ivy(P, o, 0.2 + Math.abs(o), 2.2 - Math.abs(o), 1.3, o ? null : FLOWERS[2]); P.pop(); });
  }
  for (let i = 0; i < count(16); i++) { const a = r(0, TAU), d = r(3, 6.3), x = cx + Math.cos(a) * d, z = cz + Math.sin(a) * d; if (Math.hypot(x - WELL[0], z - WELL[1]) > 2.2 && Math.hypot(x - 103, z - 33) > 1.5) X.tree(i % 6 ? 'flowers' : 'glowshroom', x, z, r(0.8, 1.1), { tint: i % 6 ? pick([3, 4, 0]) : undefined }); }
  for (const [x, z] of [[97.5, 31.5], [105, 37.5]]) { B.at(x, z, 0.3, (P) => toro(P, 1)); X.circ(x, z, 0.4); }
  // stepping stones
  for (let i = 0; i < pts.length - 2; i++) for (let k = 0; k < 3; k++) {
    const p = pts[i], q = pts[i + 1], t = k / 3, x = p[0] + (q[0] - p[0]) * t + r(-0.2, 0.2), z = p[1] + (q[1] - p[1]) * t + r(-0.3, 0.3);
    if (x < 81) continue;
    K.mat(K.vary(0xa8a090, 0.1), 'stone'); K.push(x, 0, z, r(0, 3), 0, 0, [1.2, 1, 0.9]); K.cyl(0, -0.05, 0, 0.5, 0.46, 0.11, 8); K.pop();
    X.mow(x, z, 0.6, 0.6, 0, 0.15);
  }

  // the screened entrance: bushes pinch the gap and vines hang across it, with no colliders
  const ez = 40.9;
  // old walls close the gap up to the neighbouring houses
  wallSeg([81.3, 37.2], [81.3, 38.2], 3.4); wallSeg([81.3, 43.6], [81.3, 46.4], 3.4);
  for (const s of [-1, 1]) {
    X.tree('bush', 81.0, ez + s * 2.5, 1.15); X.tree('bush', 83, ez + 0.5 + s * 2.3, 1.0); X.tree('fern', 80.7, ez + s * 1.7, 1.2);
    K.mat(0x9c9280, 'masonry'); K.us *= 1.6; blk(K, 81, -0.2, ez + s * 2.9, 0.9, 4.4, 0.9, 0.3);
    B.at(80.6, ez + s * 2.9, -HP, (P) => { ivy(P, 0, 0.2, 3.8, 1.1, FLOWERS[2]); ivy(P, 0.2, 0.5, 3.2, 0.9); });
  }
  X.tree('bush', 80.8, 45, 1.2); X.tree('bush', 80.8, 37.6, 0.8);
  B.at(80.95, 45, -HP, (P) => { ivy(P, -0.5, 0.3, 3, 1.2); ivy(P, 0.6, 0.3, 2.6, 1.0, FLOWERS[0]); });
  X.tree('bush', 84.5, 43.6, 1.1); X.tree('bush', 85.5, 40.2, 0.9);
  K.mat(0x6a5040, 'wood'); K.beam([81, 4.0, ez - 3.4], [81, 4.3, ez + 3.4], 0.35, 0.35, { b: 0.04 });
  K.mat(0x4a8a40, 'leaf', FX.leaf);
  for (let i = 0; i < 11; i++) { K.col(K.vary(0x4f8a3c, 0.12)); tuft(K, 81 + r(-0.2, 0.3), 4.25 + r(-0.15, 0.25), ez - 3.4 + i * 0.68, 0.6, r(0.35, 0.6), 0.6, 14); }
  const vines = count(22, 0.6);
  for (let i = 0; i < vines; i++) {
    const z = ez - 2.8 + (5.6 * i) / (vines - 1), mid = 1 - Math.abs(z - ez) / 2.8, len = 3.0 - mid * 1.6 + r(-0.4, 0.4), x = 81 + r(-0.3, 0.6);
    K.phase = R(); K.mat(0x3e6a34);
    K.swayFn = (a, y) => Math.max(0, 4.1 - y) * 0.05;
    K.rod([x, 4.1, z], [x, 4.1 - len, z + 0.1], 0.02, 0.015, 3, { top: false });
    for (let d = 0.2; d < len; d += 0.22) leaf(K, x, 4.1 - d, z + (d / len) * 0.1, r(0, TAU), 0.38, 0.3, 0.2, 0.9, pick([0x4f9a3c, 0x3e8040, 0x6aa848]), d * 0.05);
    K.swayFn = null;
    if (i % 4 === 0) flower(K, x - 0.2, 4.1 - len * 0.6, z, 0.12, 0xc8a0ff, [-1, 0.3, 0]);
  }
  // a second, lighter screen further in
  for (const s of [-1, 1]) { X.tree('bush', 88, 42 + s * 2.4, 1.2); X.tree('fern', 86, 42 + s * 1.7, 1.2); }
  X.tree('maple', 90, 45.8, 0.8); X.tree('tree', 90.5, 35.5, 0.9);
}

// ---------------- around the Gym and the Dojo ----------------
function precincts({ X, K }) {
  // Low enclosures only, set back from the landmark footprints.
  const hedge = (ax, az, bx, bz, col = 0x4c8a40) => {
    const len = Math.hypot(bx - ax, bz - az), ang = Math.atan2(-(bz - az), bx - ax), n = Math.max(1, Math.round(len / 1.4));
    K.push((ax + bx) / 2, 0, (az + bz) / 2, ang);
    K.mat(C.stone, 'stone'); blk(K, 0, -0.2, 0, len, 0.7, 1.0);
    K.mat(col, 'leaf', FX.leaf); K.box(0, 1.0, 0, len - 0.2, 1.1, 0.8, { b: 0.2, ao: 0.3 });
    if (HI) for (let i = 0; i < n; i++) shrub(K, -len / 2 + ((i + 0.5) * len) / n, 1.5, 0, 0.5, col, { n: 6, sy: 0.5 });
    K.pop();
    X.rect((ax + bx) / 2, (az + bz) / 2, len / 2, 0.5, ang);
  };
  // dojo: plastered wall with a tiled cap
  const dwall = (ax, az, bx, bz) => {
    const len = Math.hypot(bx - ax, bz - az), ang = Math.atan2(-(bz - az), bx - ax);
    K.push((ax + bx) / 2, 0, (az + bz) / 2, ang);
    K.mat(0x8a8478, 'stone'); blk(K, 0, -0.2, 0, len, 0.8, 0.6);
    K.mat(0xefe2c8, 'plaster'); blk(K, 0, 0.6, 0, len, 1.6, 0.45);
    kawara(K, len / 2, 0.2, 2.2, 0.4, 0x4e5664, { over: 0.4, gover: 0.1, lift: 0, plain: true });
    K.pop(); X.rect((ax + bx) / 2, (az + bz) / 2, len / 2, 0.3, ang, 2.5);
  };
  dwall(-44.6, -52.6, -44.6, -74); dwall(-19.4, -52.6, -19.4, -74); dwall(-44.6, -74, -19.4, -74);
  for (const [x, z] of [[-42.5, -64], [-21.5, -64], [-42.5, -71], [-21.5, -71]]) X.tree(z < -70 ? 'pine' : 'maple', x, z, 0.75);
  hedge(17.4, -52.6, 17.4, -79); hedge(46.6, -52.6, 46.6, -79); hedge(17.4, -79, 46.6, -79);
  for (const x of [19.5, 44.5]) for (const z of [-64, -70, -76]) X.tree('ginkgo', x, z, 0.7);
}

function backAlley({ X, B, K }) {
  // pipes, bins and a fire escape in the cut-through behind the Mart
  B.at(31, -16.6, PI, (P) => { P.mat(0x3a6a5a, 'plain', CFX.enamel); soft(P, 0, 0.1, 0, 1.8, 1.2, 0.9); P.mat(0x2a2a30); P.rbox(0, 1.35, 0, 1.9, 0.08, 1.0, 0.1, 0, 0, { b: 0 }); });
  B.at(41.5, -30, -HP, (P) => { box(P, 0, 0, 0, 0.8); box(P, 0.9, 0, 0, 0.7, 0xb07a48, 0.3); drum(P, -1, 0, 0, 0x6a7a6a); });
  K.mat(0x3a3a44, 'plain');
  for (let y = 8; y < 30; y += 6.8) { K.box(35.6, y, -31, 1.2, 0.1, 5, { b: 0 }); railing(K, [36.2, y, -33.5], [36.2, y, -28.5], 1, 0x3a3a44, { gap: 0.6 }); K.beam([35.6, y, -33], [35.6, y + 6.8, -29], 0.6, 0.08, { b: 0 }); }
  for (const z of [-36, -26]) { K.mat(0xffe0a0, 'plain', CFX.lamp); K.box(41.8, 4, z, 0.3, 0.3, 0.5, { b: 0 }); }
}
