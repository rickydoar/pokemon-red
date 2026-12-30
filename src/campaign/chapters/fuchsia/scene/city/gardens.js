import { rock, flame } from '../../../../../hd/world/civic/common.js';
import { vegPatch, crate, barrel, well } from '../../../../../hd/town/props.js';
import { picnicTable, fireRing, flowerCart, produceStack } from '../../../../../hd/world/regions/viridian/props.js';
import { campTable, supplies, logSeat, picnic, pack } from '../../../../../hd/world/trails/cape/props.js';
import { fishRack, telescope } from '../../../../../hd/world/trails/pallet/props.js';
import { seedBed, hive, fruitCrate } from '../../../../../hd/world/trails/cerulean/props.js';
import { fbm } from '../../../../../core.js';
import { POND_Y, GARDEN_POND, ZEN, CAMP, DOJO_YARD, MARKET, pondDist, outside, coast, ISLETS } from './ground.js';
import { P, BANK, gold, HP, Q, qn, toro, postLamp, lanternLine, nobori, koinobori, starPts, bamboo, niwaki, lilyPad, lotus, azalea } from './kit.js';
import * as G from './props.js';

// Gardens, market and planting inside the walls, and the woods beyond them.

const N = Math.PI, E = HP, W = -HP, S = 0;
const AZ = [0xff5a90, 0xff90b8, 0xfff0f4, 0xc8a0ff, 0xf04a78];

export function buildGardens(X) {
  const { ctx, A, R } = X;
  const put = (x, z, ry, fn, o) => X.put(x, z, ry, fn, o);
  const bench = (x, z, ry) => put(x, z, ry, (K) => G.bench(K), { box: [1, 0.35], space: 1.2 });
  const toro_ = (x, z, s = 1, glow) => put(x, z, R() * 3, (K) => toro(K, s, glow), { r: 0.4 * s, space: 0.9 });
  const bed = (x, z, ry, len, c = 0xff5a9a) => { put(x, z, ry, (K, C) => G.bed(C, len, 1.1, c), { box: [len / 2, 0.55], space: 0.1, mow: [len / 2, 0.6] }); for (let t = -len / 2; t <= len / 2; t += 1) X.take(x + Math.cos(ry) * t, z - Math.sin(ry) * t, 0.9); };
  const tree = (kind, x, z, s = 1, ring = false) => { X.tree(kind, x, z, s); if (ring) put(x, z, 0, (K) => G.treeRing(K, 1.2 * s + 0.2)); };
  const grove = (x, z, n = 8, h = 5.5, sp = 1) => put(x, z, R() * 6, (K) => bamboo(K, n, h, sp), { r: sp * 0.9, space: sp + 0.6 });
  const pine = (x, z, s = 1.2) => put(x, z, 0, (K) => niwaki(K, s), { r: 0.4, space: 1.6 });
  const flagPole = (x, z, ry, col, o) => put(x, z, ry, (K, C) => nobori(C, 4.4, col, o), { r: 0.2, space: 0.6 });
  const hedge = (x, z, ry, n = 1) => { for (let i = 0; i < n; i++) { const t = (i - (n - 1) / 2) * 3, hx = x + Math.cos(ry) * t, hz = z - Math.sin(ry) * t; ctx.add('hedge', hx, hz, 1, { r: ry, variant: 0 }); X.take(hx, hz, 1.6); } A.rect(x, z, n * 1.5, 0.5, ry); };
  const cypress = (x, z, s = 0.8) => X.tree('cypress', x, z, s, { variant: (x * 7 + z) & 1, space: 1.2 });
  const tea = (x, z, ry, col) => put(x, z, ry, (K) => G.teaSet(K, col), { box: [1, 0.4], space: 1.8 });

  // ---- avenues: lamps and banners
  for (const d of [20, 32, 44]) for (const s of [-1, 1]) for (const e of [-1, 1]) {
    const x = e * (d + (s > 0 ? 3 : 0)), z = s * 4.3;
    if (X.clear(x, z, 0.3, { walk: 0.2 })) put(x, z, s > 0 ? HP : -HP, (K) => postLamp(K, 3.2, d === 32 ? P.lamp : P.lampPink), { r: 0.22, space: 0.8 });
  }
  for (const z of [-25, -35, 23, 35]) for (const s of [-1, 1]) {
    if (z === 23 && s > 0) continue;
    const x = s * 4.3;
    if (X.clear(x, z, 0.3, { walk: 0.2 })) put(x, z, s > 0 ? N : 0, (K) => postLamp(K, 3.2, P.lampPink), { r: 0.22, space: 0.8 });
  }
  for (const s of [-1, 1]) {
    flagPole(s * 4.4, -14.5, s > 0 ? 0 : N, P.olive, { trim: 0xf0c060, mark: starPts(0.3, 5, 0.45) });
    flagPole(s * 4.4, -28.5, s > 0 ? 0 : N, P.olive, { trim: 0xf0c060, mark: starPts(0.3, 5, 0.45) });
  }

  // ---- koi garden on the west side
  {
    const WY = POND_Y;
    for (const [x, z, rx, rz] of GARDEN_POND) for (const k of [-1, 0, 1]) A.circ(x, z + k * Math.max(0, rz - rx * 0.85), rx * 0.95);
    X.raw(-55, -18, (K) => {
      for (let i = 0; i < 500; i++) {
        const x = K.rnd(-61, -48), z = K.rnd(-28, -8), q = pondDist(x, z);
        if (q < -0.15 || q > 0.3 || Math.abs(z + 18) < 1.3 || fbm(x * 0.25, z * 0.25, 2) < 0.45) continue;
        const s = K.rnd(0.3, 0.8); rock(K, x, 0.08, z, s, s * K.rnd(0.35, 0.6), s * 0.75, K.pick(BANK), { n: 7, sq: 0.5 });
      }
      for (let i = 0, n = 0; i < 200 && n < qn(14, 7); i++) {
        const x = K.rnd(-59, -51), z = K.rnd(-26, -10); if (pondDist(x, z) > -0.8 || Math.abs(z + 18) < 1.6) continue;
        lilyPad(K, x, WY, z, K.rnd(0.3, 0.5)); if (n % 3 === 0) lotus(K, x, WY + 0.05, z, 0.3); n++;
      }
    });
    for (let i = 0, n = 0; i < 300 && n < qn(12, 5); i++) { const x = X.rnd(-60, -50), z = X.rnd(-27, -9), q = pondDist(x, z); if (q > -0.5 && q < 0 && Math.abs(z + 18) > 1.8) { ctx.add('reeds', x, z, X.rnd(0.8, 1.2)); n++; } }
    put(-54.8, -18, E, (K) => G.archBridge(K, 5.6, 0.95, 1.3), { y: 0.15, box: [1.0, 5.6], space: 0.1 });
    toro_(-49.6, -15.4); toro_(-49.8, -21);
    ctx.add('boulder', -50.8, -10.2, 0.55); A.circ(-50.8, -10.2, 1); X.take(-50.8, -10.2, 1.4);
    tree('willow', -58.5, -28.5, 0.85); tree('blossom', -59.5, -9, 0.8); tree('maple', -52, -28.5, 0.8);
    pine(-51.5, -25, 1.0);
  }

  // ---- tea pavilion between the northern houses
  put(-36, -33, S, (K) => G.pavilion(K, 2.1), { box: [2.6, 2.6], tall: 7, space: 4.2, mow: [2.7, 2.7] });
  toro_(-38.2, -27.5); toro_(-33.8, -27.5);
  tea(-41.5, -28.5, 0.5); tea(-30.3, -28.2, -0.5, 0xc83a70);
  tree('blossom', -40, -40, 1.0); tree('blossom', -32.5, -41.5, 0.9); tree('maple', -36.5, -42, 1.0);
  put(-30.5, -33, -0.6, (K, C) => G.shishiOdoshi(C), { r: 0.9, space: 1.6 });
  grove(-57, -38, 10, 6.5, 1.4); grove(-55, -42.5, 9, 6, 1.2); grove(-59.5, -33, 7, 5.5, 1);

  // ---- kitchen garden behind the Center
  put(-13.5, -38.5, S, (K, C) => vegPatch(C, 5, 3.2), { space: 3.6 });
  put(-8, -36.5, 0.2, (K) => seedBed(K, 2.4, 1.2), { box: [1.2, 0.6] });
  put(-18.5, -36, 0, (K) => hive(K), { r: 0.5 }); put(-19, -38, 0.5, (K) => hive(K), { r: 0.5 });
  put(-18.8, -42.5, 0, (K, C) => well(C), { space: 2.2 });

  // ---- strip between the Kangaskhan pen and the Center
  bed(-21.3, -12, HP, 5, 0xff5a9a);
  tree('blossom', -21.5, -18.5, 0.7);
  bed(-9.5, -13.5, HP, 4, 0xc070f0);

  // ---- ranger camp
  {
    const [cx, cz] = CAMP; X.take(cx, cz, 5.5);
    put(cx - 3, cz - 2.5, 0.5, (K) => G.safariTent(K), { box: [2, 2.4], tall: 3 });
    put(cx + 3.2, cz - 2.8, -0.5, (K) => G.safariTent(K, 0xc8c098), { box: [2, 2.4], tall: 3 });
    put(cx, cz + 2.2, 0, (K) => { fireRing(K); flame(K, 0, 0.15, 0, 0.35, 0.9); }, { r: 0.8 });
    put(cx - 2.2, cz + 2.4, HP + 0.2, (K) => logSeat(K), { r: 0.6 }); put(cx + 2.2, cz + 2.6, HP - 0.3, (K) => logSeat(K), { r: 0.6 });
    put(cx + 5.2, cz + 2.5, -0.8, (K) => campTable(K), { box: [0.9, 0.45] });
    put(cx - 5.5, cz + 2.2, 0.6, (K) => supplies(K), { r: 1.2 });
    X.tree('acacia', cx + 0.2, cz - 5.5, 0.85, { variant: 1 });
    for (const s of [-1, 1]) put(cx + s * 1.8, -31.6, 0, (K) => G.torch(K), { r: 0.12 });
    put(cx + 3.8, cz + 4.6, 0, (K) => pack(K, 0xc8703a));
    // behind the grove pen
    X.tree('acacia', 14, -38, 0.85, { variant: 0 });
    put(17.5, -35, -0.4, (K) => { crate(K, 0.9); K.push(1, 0, 0.2, 0.4); barrel(K); K.pop(); K.push(0, 0.9, 0, 0.5); crate(K, 0.6); K.pop(); }, { r: 1.1 });
    for (let i = 0; i < qn(30, 12); i++) { const x = X.rnd(9, 21), z = X.rnd(-42, -32); if (X.clear(x, z, 0.2)) ctx.add(i % 6 ? 'drygrass' : 'scrub', x, z, X.rnd(0.8, 1.2)); }
  }

  // ---- northeast corner
  put(55.5, -30, -0.6, (K) => G.shrine(K), { box: [1.5, 1.3], tall: 4, space: 2.6 });
  put(52.6, -25.6, -0.6, (K, C) => { G.torii(K, 1.6, 3.4); C.circ(-1.6, 0, 0.25); C.circ(1.6, 0, 0.25); }, { space: 0.1 });
  X.take(51.3, -26.5, 0.6); X.take(53.9, -24.7, 0.6);
  for (let i = 0; i < 7; i++) ctx.add('flagstones', 50.2 + i * 0.62, -21.5 - i * 1.0, 1.1, { variant: 0 });
  toro_(52.3, -30.5, 0.9); toro_(56.5, -26.5, 0.9);
  cypress(59.5, -33, 1); cypress(57, -35.5, 0.9); cypress(52, -35, 0.85); tree('maple', 58.5, -39, 0.9); tree('blossom', 51, -40, 0.9); tree('blossom', 58.5, -20, 0.95, true);
  bench(55, -13, W); bed(58.5, -12, HP, 5, 0xff80b0); hedge(60.3, -12, HP, 2);
  put(22.3, -12, 0, (K) => niwaki(K, 1.1), { r: 0.4, space: 1.5 });
  pine(6.6, -22.3, 0.9);

  // ---- dojo grounds
  {
    const [zx, zz, zw, zd] = ZEN;
    put(zx, zz, 0, (K) => G.zenGarden(K, zw, zd), { box: [zw, zd], space: 0.1, mow: [zw, zd] });
    for (const dx of [-3, 0, 3]) X.take(zx + dx, zz, 3.6);
    pine(zx - 6.2, zz + 3.5, 1.2); pine(zx + 6.5, zz + 2.5, 1.3); toro_(zx + 6, zz - 2, 1, 0xc070ff);
    const [dx, dz] = DOJO_YARD; for (const o of [-3, 0, 3]) X.take(dx + o, dz, 3);
    for (let i = 0; i < 3; i++) put(dx - 3 + i * 2.2, dz + 0.8, N + (i - 1) * 0.3, (K) => G.dummy(K), { r: 0.35 });
    put(dx + 3.8, dz + 0.5, N - 0.5, (K) => G.target(K), { r: 0.5 });
    put(dx - 6, dz, 0, (K) => G.brazier(K), { r: 0.45 }); put(dx + 6.2, dz, 0, (K) => G.brazier(K), { r: 0.45 });
    for (const x of [-36.5, -23.5]) flagPole(x, 33.6, x < -30 ? N : 0, 0x5c3a86, { mark: starPts(0.3), trim: 0xe0509a, markCol: 0xf0c8ff });
    toro_(-34.5, 33.5, 1.0, 0xc070ff); toro_(-25.5, 33.5, 1.0, 0xc070ff);
    tree('maple', -38.5, 37.5, 0.8);
  for (const x of [-21.5, -23.5]) cypress(x, 37.5, 0.8);
    grove(-46, 8.5, 7, 6, 1.0); grove(-46, 22.5, 6, 5.5, 0.9);
    grove(-58.5, 8, 9, 6.5, 1.2); grove(-59, 25, 9, 6, 1.2);
    // a quiet corner around the hidden find
    tree('blossom', -58.5, 30, 0.85); tree('blossom', -52.5, 37.8, 0.8);
    for (let i = 0; i < 8; i++) { const a = i * 0.8; ctx.add('flowers', -55 + Math.cos(a) * 2.2, 33 + Math.sin(a) * 2.2, 1.2, { tint: i % 2 ? 2 : 7 }); }
    bed(-30, 6.2, 0, 7, 0xc070f0);
  hedge(-36.5, 6.4, 0); hedge(-23.5, 6.4, 0);
    toro_(-12.5, 25.5, 0.9);
  }

  // ---- market
  {
    const mx = MARKET[0], mz = 19.5;
    const stalls = [[-1, -3.6, 'DANGO', 0xd84a7a, 'sweets'], [-1, 1.0, 'RAMEN', 0xc8402e, 'noodles'], [1, -4.2, 'SAFARI GOODS', 0x6a7a3e, 'safari'], [1, 0.2, 'BERRIES', 0xe0802a, 'fruit'], [1, 4.6, 'MASKS', 0x8a4ab0, 'masks']];
    for (const [s, dz, t, c, k] of stalls) put(mx + s * 4.6, mz + dz, s < 0 ? E : W, (K, C) => G.stall(C, t, c, k), { box: [1.7, 0.9], tall: 3, space: 2.3 });
    put(mx - 4.4, mz + 5.4, E, (K) => flowerCart(K), { box: [1.0, 0.6], space: 1.6 });
    put(mx + 4.8, mz - 7.6, 0.3, (K) => produceStack(K), { r: 1.0 });
    put(mx - 4.6, mz - 6.6, 0.2, (K) => fruitCrate(K), { r: 0.5 });
    for (const dz of [-1.6, 2.8]) X.raw(mx, mz + dz, (K) => lanternLine(K, [mx - 3.8, 3.3, mz + dz - 1], [mx + 3.8, 3.3, mz + dz + 1], 0.5, 8));
    for (let z = -6; z <= 9; z += 3) X.take(mx, mz + z, 3);
    tea(22, 9.5, N + 0.2); tea(28, 10, N - 0.2, 0x8a4ab0);
    tree('blossom', 25, 11.5, 0.85, true);
    put(17, 8.5, 0.4, (K, C) => G.stall(C, 'FLOWERS', 0xd8608a, 'flowers'), { box: [1.7, 0.9], tall: 3, space: 2.4 });
  }

  // ---- southeast gardens
  put(35.3, 16, 0, (K, C) => { G.pergola(C, 1.9, 6, 3.1); for (const s of [-1, 1]) for (const z of [-3, 0, 3]) C.circ(s * 1.9, z, 0.15); }, { space: 0.1 });
  for (const z of [13, 16, 19]) { X.take(33.2, z, 0.6); X.take(37.4, z, 0.6); }
  bed(32, 22.5, HP, 3.5, 0xc070f0);
  tree('blossom', 40, 7.5, 0.9, true); bench(44, 7.5, N);
  // picnic lawn and the angler's drying racks
  put(54.5, 19, 0.3, (K) => picnicTable(K), { box: [1, 0.9], space: 2 });
  put(57.5, 26, -0.5, (K, C) => picnic(K, C.gy), { space: 2, mow: [1.2, 1] });
  put(52.5, 28, -1.2, (K) => fishRack(K), { box: [1.1, 0.4] });
  put(58.5, 12, -2.4, (K) => telescope(K), { r: 0.4 });
  put(59, 16.5, 0, (K, C) => { K.mat(P.bambooDry, 'wood'); K.cyl(0, -0.2, 0, 0.09, 0.06, 9.5, 6); gold(K); K.ball(0, 9.4, 0, 0.16, 0.16, 0.16, 8, 5); koinobori(C, 0, 8.9, 0, 3.4, 0.45, 0x2a3a6a); koinobori(C, 0, 7.8, 0, 2.8, 0.38, 0xe84a5a); koinobori(C, 0, 6.85, 0, 2.2, 0.32, 0x3a9ad0); }, { r: 0.15, space: 1 });
  tree('blossom', 57, 33, 1.0); tree('tree', 50, 35.5, 0.9);
  bench(30, 33.2, N); bench(16, 33.6, N);
  bed(23, 34, 0, 6, 0xff5a9a); bed(38, 34, 0, 5, 0xffc040); hedge(23, 36.2, 0, 2); hedge(38, 36.2, 0, 2);
  tree('blossom', 10, 36.5, 0.85); tree('blossom', 44, 35.5, 0.85);

  // ---- fill the remaining lawn
  const spots = [];
  for (let i = 0; i < 900 && spots.length < 26; i++) {
    const x = X.rnd(-60, 60), z = X.rnd(-44, 38);
    if (!X.clear(x, z, 1.6, { walk: 2.2, gap: 2.6, wall: 1.5 })) continue;
    // keep the ground in front of buildings and pens open to the camera
    if (X.bDist(x, z - 6) < 1.5 || X.bDist(x, z - 3) < 1.5) continue;
    spots.push([x, z]);
    const k = R();
    tree(k < 0.68 ? 'blossom' : k < 0.74 ? 'maple' : k < 0.9 ? 'tree' : 'birch', x, z, X.rnd(0.75, 1.0));
    X.take(x, z, 4.5);
  }
  // shrubs along the wall foot and under trees
  const shrubs = [];
  for (let i = 0; i < 1600 && shrubs.length < 90; i++) {
    const x = X.rnd(-61, 61), z = X.rnd(-45, 39);
    if (fbm(x * 0.09, z * 0.09, 2) < 0.47 && outside(x, z) < -4) continue;
    if (!X.clear(x, z, 0.6, { walk: 0.5, gap: 0.6, wall: 0.3 })) continue;
    shrubs.push([x, z, X.rnd(0.55, 0.95), X.pick(AZ), R()]); X.take(x, z, 0.9);
  }
  shrubs.forEach(([x, z, r, c, k], i) => {
    if (i % 2 && Q < 0.6) return;
    if (k < 0.3) X.raw(x, z, (K, C) => azalea(C, x, 0, z, r, c), true);
    else ctx.add(k < 0.6 ? 'hibiscus' : 'bush', x, z, r * 1.15, k < 0.6 ? { variant: i % 2 ? 0 : 2 } : {});
  });
  for (let i = 0; i < qn(1400, 500); i++) {
    const x = X.rnd(-61, 61), z = X.rnd(-45, 39), f = fbm(x * 0.11 + 20, z * 0.11, 2);
    if (f < 0.55 || X.F.mask('grass', x, z) < 0.7 || !X.clear(x, z, 0.2, { walk: 0.3, gap: 0.3, wall: 0.3 })) continue;
    ctx.add('flowers', x, z, X.rnd(0.8, 1.3), { tint: [2, 7, 2, 0, 4, 7, 1][Math.floor(fbm(x * 0.05, z * 0.05 + 9, 2) * 14) % 7] });
  }
}

/** Woods outside the wall and on the headlands. The shared scatter fills in around what is placed here. */
export function buildWilds(X) {
  const { ctx, R } = X;
  // savanna trees frame the road into the Safari Zone
  for (const [x, z, s] of [[-11, -66, 1], [12, -70, 1.1], [-17, -82, 1.1], [18, -88, 1], [-26, -70, 0.9], [28, -76, 1.1]]) { ctx.add('acacia', x, z, s); ctx.take(x, z, 4); }
  ctx.add('baobab', -24, -96, 1.1); ctx.take(-24, -96, 6);
  for (let i = 0; i < 160; i++) {
    const x = X.rnd(-34, 34), z = X.rnd(-110, -56);
    if (Math.abs(x) < 6.5 || !ctx.free(x, z, 1)) continue;
    const k = R();
    if (k < 0.1) { ctx.add('acacia', x, z, X.rnd(0.8, 1.2)); ctx.take(x, z, 5); } else if (k < 0.35) ctx.add('scrub', x, z, X.rnd(0.9, 1.5)); else if (k < 0.38) { ctx.add('mound', x, z, 1); ctx.take(x, z, 1.5); } else ctx.add('drygrass', x, z, X.rnd(1, 1.6));
  }
  for (let x = -30; x <= 30; x += 10) for (let z = -60; z > -115; z -= 10) ctx.take(x, z, 7.5);
  // keep the other two roads open
  for (let d = 64; d < 150; d += 6) for (const s of [-1, 1]) ctx.take(s * d, 0, 6.5);
  // headland rocks
  for (const s of [-1, 1]) for (let i = 0; i < 12; i++) {
    const x = s * X.rnd(66, 125), z = coast(x) - X.rnd(-6, 8);
    ctx.add(i % 4 === 0 ? 'cliff' : i % 4 === 1 ? 'spire' : 'boulder', x, z, i % 4 < 2 ? X.rnd(0.7, 1.2) : X.rnd(1, 2));
  }
  for (const [ix, iz, r] of ISLETS) {
    for (let i = 0; i < 5; i++) { const a = i * 1.3 + ix, d = r * 0.95; ctx.add(i ? 'boulder' : 'spire', ix + Math.cos(a) * d, iz + Math.sin(a) * d, i ? X.rnd(1.2, 2) : X.rnd(0.6, 1)); }
    for (let i = 0; i < 3; i++) { const a = i * 2.1 + iz; ctx.add('palm', ix + Math.cos(a) * r * 0.35, iz + Math.sin(a) * r * 0.35, X.rnd(0.9, 1.2), { r: -a }); }
    ctx.take(ix, iz, r);
  }
  // the town and the beach are dressed by hand
  for (let x = -64; x <= 64; x += 8) for (let z = -48; z <= 84; z += 8) ctx.take(x, z, 6.5);
}
