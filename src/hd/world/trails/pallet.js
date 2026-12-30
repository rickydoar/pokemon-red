// Hand-placed scenery for the side trails in src/explore/areas/pallet.js.
// ctx is the region context described in ../index.js, plus ctx.trails, ctx.finds and ctx.folk of this set.
import { SITES } from '../../../explore/areas/pallet.js';
import { alongTrail, trailDist, trailGrass } from '../../../explore/trails.js';
import { FLOWERS, bush } from '../../town/parts.js';
import * as P from '../../town/props.js';
import * as Q from '../regions/viridian/props.js';
import { flames } from '../regions/viridian/fx.js';
import { stoneLantern, stoneBench, cairn } from '../regions/pewter/stone.js';
import { clearArea } from './pallet/scatter.js';
import * as S from './pallet/props.js';

const face = (x, z, tx, tz) => Math.atan2(tx - x, tz - z);
const HP = Math.PI / 2;
// Builds a prop larger; colliders are added unscaled by `solid`.
const scaled = (c, k, fn, solid) => { const o = { ...c, circ() {}, rect() {}, mow() {} }; c.K.push(0, 0, 0, 0, 0, 0, k); c.W.push(0, 0, 0, 0, 0, 0, k); fn(o); c.K.pop(); c.W.pop(); solid(); };
const isTree = (it) => /tree|pine|blossom/.test(it.kind);
const LOOKOUT = [69.5, 73.2], TENT = [86.6, 99.4], FIRE = [84.3, 102.6], JETTY = [76.2, 101.6], HAY = [33, 76.2];
const WRECK = [61, 205.5], HUT = [72.5, 200.5], GATE = [-24.6, 127.6], ARBOR = [52.6, 120.2];

/** Runs before the region's own scenery, so landmarks placed here keep their space. */
export function reserve(ctx) {
  const clear = (x, z, r, keep) => { clearArea(x, z, r, keep); ctx.take(x, z, r); };
  const [ox, oz] = SITES.orchard, [cx, cz] = SITES.camp, [vx, vz] = SITES.cove, [rx, rz] = SITES.grove;
  clear(ox, oz + 2, 10, (it) => isTree(it) && (it.x < ox - 10 || Math.hypot(it.x - ox, it.z - oz) > 10.5));
  clear(cx + 2, cz, 9.5); clear(JETTY[0] - 3, JETTY[1], 6);
  clear(...LOOKOUT, 5.5); clear(SITES.lookout[0] - 1, SITES.lookout[1] + 4, 4.5);
  clear(...HAY, 4.5); clear(...SITES.post2, 2.5);
  clear(...SITES.shrine, 5); clear(rx, rz, 7, isTree); clear(...GATE, 3.5, isTree);
  clear(SITES.gap[0] - 1, SITES.gap[1] - 0.5, 6.5, isTree); clear(25, 124, 2.2, isTree); clear(19.8, 118.2, 3.8, isTree); clear(24.5, 78.2, 2, isTree); clear(8.4, 123.6, 2.4, isTree);
  clear(vx, vz + 1, 12.5); clear(...WRECK, 5); clear(...HUT, 4);
  clear(vx, vz + 10, 9);
}

/** Runs after the region's own scenery and before the generic edge dressing. */
export function build(ctx) {
  const { F, G, R, site } = ctx, fires = [];
  const trail = (id) => ctx.trails.find((t) => t.id === id);
  const near = (id, x, z) => alongTrail(trail(id), 0.5).reduce((a, b) => (Math.hypot(b.x - x, b.z - z) < Math.hypot(a.x - x, a.z - z) ? b : a));
  const across = (p) => Math.atan2(p.nz, -p.nx); // yaw that lays local X across the trail
  const add = (k, x, z, s = 1, o = {}) => ctx.add(k, x, z, s, { space: /tree|blossom|pine|willow/.test(k) ? 2.2 : k === 'flowers' ? 0 : 0.8, ...o });
  const ring = (k, x, z, r, n, s = 1, o = {}) => { for (let i = 0; i < n; i++) { const a = R() * 6.283, d = Math.sqrt(R()) * r; add(k, x + Math.cos(a) * d, z + Math.sin(a) * d, s * (0.8 + R() * 0.4), o); } };
  const chunk = (fn, far = 130) => site.chunk(0, 0, 0, 0, (C) => {
    // put(x, z, ry, r, fn): r > 0 adds a round collider and mows the grass beneath
    const put = (x, z, ry, r, f, y) => C.put(x, z, ry, (c) => { f(c.K, c); if (r) { c.circ(0, 0, r); c.mow(0, 0, r, r, 0, 0.3); } ctx.take(x, z, Math.max(0.8, r + 0.4)); }, y);
    const low = (x, z, r) => Math.min(...[[0, 0], [r, 0], [-r, 0], [0, r], [0, -r]].map(([a, b]) => F.height(x + a, z + b)));
    fn(C, put, low);
  }, far);
  const fire = (put, x, z) => { put(x, z, 0, 0.75, (K) => { Q.fireRing(K); S.kettle(K); }); fires.push([x, F.height(x, z) + 0.15, z, 0.55]); };
  const bench = (put, x, z, ry) => put(x, z, ry, 0, (K, c) => { P.bench(K); c.rect(0, 0, 1, 0.35); c.mow(0, 0.2, 1.1, 0.6, 0, 0.3); });

  // ---------- turnoff: flowers lead the eye down the path ----------
  chunk((C, put) => {
    put(25, 124, face(25, 124, 14, 119.6), 0, (K, c) => S.marker(c, 'LAKESIDE'));
  });
  for (const [x, z, t] of [[12.5, 122, 1], [15.5, 123.2, 1], [18.5, 124, 2], [21.5, 124, 1], [24, 118.2, 1], [26.5, 117.6, 2], [28, 122.8, 2], [23.5, 116.6, 2]]) add('flowers', x, z, 1.2, { tint: t });

  // ---------- rally booth in the orchard ----------
  const [ox, oz] = SITES.orchard, [stx, stz] = SITES.stall;
  chunk((C, put, low) => {
    const a = near('pallet_lake', ...ARBOR);
    put(a.x, a.z, across(a), 0, (K, c) => S.arbor(c, 2.0, FLOWERS[0]));
    put(stx, stz, face(stx, stz, ox - 3, oz - 2), 0, (K, c) => {
      Q.stall(c, 0x3a86c8, 'goods', 'RALLY'); c.rect(0, 0, 1.7, 1.0, 0, 3); c.mow(0, 0.3, 2, 1.4, 0, 0.2);
      K.mat(0x8a5a38, 'planks'); K.box(0, -0.2, 0.1, 3.6, 0.5, 2.2, { b: 0.02 });
      K.push(2.3, 0, 0.2, -0.3); S.prizes(K); K.pop(); c.circ(2.6, 0.5, 0.8);
    }, low(stx, stz, 1.2) + 0.1);
    put(ox - 2.6, oz + 5.6, 0.4, 0.35, (K) => S.fruitBasket(K));
    put(ox - 1.9, oz + 6.2, 1.2, 0.35, (K) => S.fruitBasket(K, 0xf59a2a));
    [[-7.0, 2.2, 0xe8402e], [-6.2, 6.6, 0xf59a2a], [-2.2, 8.6, 0xe8402e], [6.6, 6.4, 0x9ac84a], [8.6, 3.4, 0xe8402e]].forEach(([dx, dz, col], i) => put(ox + dx, oz + dz, 0, 0, (K, c) => { S.fruitTree(K, col, 1 + (i % 2) * 0.15); c.circ(0, 0, 0.35, 3); }));
    put(ox + 5.2, oz + 2.6, face(ox + 5.2, oz + 2.6, ox, oz), 0, (K, c) => { Q.picnicTable(K); c.rect(0, 0, 1, 0.9); c.mow(0, 0, 1.1, 1, 0, 0.3); });
    for (let i = 0; i < 6; i++) put(62.3 + i * 0.6, 118 - i * 0.25 + (i % 2) * 0.4, 0, 0, (K) => P.sunflower(K, 1.5 + (i % 3) * 0.25));
    P.railFence(C, [[52.3, 127.5], [53.5, 130.5], [57.5, 133.5], [63, 133.5], [67.5, 130.5], [69.5, 127]]);
    const A = [56.2, F.height(56.2, 130.6) + 3.4, 130.6], B = [64.8, F.height(64.8, 126.6) + 3.4, 126.6];
    for (const [x, , z] of [A, B]) put(x, z, 0, 0.15, (K) => Q.buntingPole(K, 3.5));
    P.bunting(C, A, B, 0.5, 14);
  });
  for (const [x, z, t] of [[55, 117.6, 1], [57.3, 117.4, 0], [60.6, 117.8, 2], [63, 119.6, 1], [55.5, 124.5, 0], [62.5, 124.5, 1], [66.5, 124.5, 2]]) add('flowers', x, z, 1.2, { tint: t });
  for (const [x, z] of [[53, 112.5], [55.5, 113.5], [58.5, 113.8], [61, 112.6], [44, 112.2], [42.5, 111.5]]) add('lily', x, z, 1.1, { y: G.WATER_Y });

  // ---------- angler's camp ----------
  const [cx, cz] = SITES.camp;
  chunk((C, put) => {
    const deck = G.WATER_Y + 0.62;
    put(JETTY[0], JETTY[1], -HP, 0, (K, c) => { S.jetty(K, 7); c.rect(0, 1.5, 1.1, 1.6); }, deck);
    put(JETTY[0] - 4.6, JETTY[1] + 2.6, -HP + 0.15, 0, (K) => Q.rowboat(K, 0xc8603e), G.WATER_Y - 0.02);
    put(cx - 4.6, cz - 3.2, 0, 0, (K) => S.fishingRod(K, [0.3, -0.1, 0], [-2.2, 1.8, -0.4], G.WATER_Y - F.height(cx - 4.6, cz - 3.2)));
    put(cx - 3.6, cz - 2.2, 0, 0.25, (K) => S.bucket(K));
    put(...TENT, face(...TENT, cx - 2, cz + 3), 0, (K, c) => scaled(c, 1.4, (q) => Q.tent(q, 0xe0863a), () => { c.rect(0, 0, 1.8, 2.0, 0, 2.6); c.mow(0, 0, 1.9, 2.1); }));
    fire(put, ...FIRE);
    put(FIRE[0] + 1.9, FIRE[1] + 0.9, 1.2, 0, (K, c) => { Q.log(K, 2.2, 0.28); c.rect(0, 0, 1.1, 0.3); });
    put(FIRE[0] - 0.6, FIRE[1] + 1.8, 0, 0.4, (K) => Q.stump(K, 0.38));
    put(cx + 4.6, cz - 4.6, face(cx + 4.6, cz - 4.6, cx, cz), 0, (K, c) => { S.fishRack(K); c.rect(0, 0, 1.2, 0.4); });
    put(cx + 7.6, cz + 1.6, 0.3, 0.4, (K) => P.barrel(K));
    put(cx + 8.2, cz + 0.8, 0, 0.35, (K) => P.barrel(K, 0.85));
    put(cx + 3.8, cz + 6.6, -0.6, 0, (K, c) => { P.woodpile(K, 1.6); c.rect(0, 0, 0.8, 0.4); });
    put(cx - 2.4, cz - 5.6, face(cx - 2.4, cz - 5.6, cx + 1, cz - 5.6) - HP, 0.25, (K) => P.routeLantern(K));
  });
  add('willow', 90.5, 108, 1.1); add('willow', 89.5, 92.5, 1.0);
  for (const [x, z] of [[75.2, 95.5], [75.6, 96.8], [73.6, 106.5], [72.8, 108]]) add('reeds', x, z, 1.1);
  for (const [x, z] of [[72.5, 97], [71.5, 98.5], [70.5, 106.5], [69.5, 105]]) add('lily', x, z, 1.2, { y: G.WATER_Y });

  // ---------- lookout ----------
  const [lx, lz] = SITES.lookout;
  chunk((C, put) => {
    put(...LOOKOUT, face(...LOOKOUT, 56, 98), 0, (K, c) => { S.lookout(c); c.mow(0, 0.5, 2, 2.4); });
    bench(put, lx - 3.6, lz - 3.4, face(lx - 3.6, lz - 3.4, 54, 98));
    put(lx + 5.2, lz - 2.2, 0, 0.5, (K) => cairn(K, 1.1));
    put(...SITES.post1, face(...SITES.post1, lx + 1.5, lz + 2), 0, (K, c) => S.stampPost(c));
    put(lx - 1.2, lz + 3.4, face(lx - 1.2, lz + 3.4, 52, 98), 0.35, (K) => S.telescope(K));
  }, 160);
  for (const [x, z, t] of [[64, 75.5, 4], [66.5, 75.8, 3], [73.5, 77.5, 4], [74.5, 79.5, 3], [64.5, 81.5, 3]]) add('flowers', x, z, 1.3, { tint: t });
  add('blossom', 75.5, 74, 1.1); add('tree', 63.5, 70.5, 1.1);

  // ---------- mill meadow ----------
  chunk((C, put, low) => {
    const [hx, hz] = HAY, seat = (x, z, r) => (F.height(x, z) + low(x, z, r)) / 2 - 0.08;
    put(hx, hz, 0.3, 0, (K, c) => { P.hayBale(K); K.push(1.4, c.gy(1.4, -0.3) - c.gy(0, 0), -0.3, 0.5); P.hayBale(K); K.pop(); K.push(0.7, 1.05, -0.2, 0.1); P.hayBale(K); K.pop(); c.circ(0.7, -0.1, 1.4); c.mow(0.7, 0, 1.4, 0.8, 0, 0.3); }, seat(hx, hz, 0.6));
    put(hx - 3.2, hz + 0.8, 0.2, 0, (K, c) => { P.cart(K); c.rect(0.3, 0, 1.5, 0.9); }, seat(hx - 3.2, hz + 0.8, 0.8));
    put(hx + 7, hz - 0.6, -0.2, 0.7, (K) => S.sacks(K), seat(hx + 7, hz - 0.6, 0.6));
    put(hx - 5.8, hz + 1.2, 0.3, 0.2, (K) => P.scarecrow(K));
    P.railFence(C, [[41.5, 75.2], [45, 74.8], [49, 74.4]]);
    put(...SITES.post2, face(...SITES.post2, 37, 81), 0, (K, c) => S.stampPost(c));
    put(24.5, 78.0, face(24.5, 78.0, 14, 79.5), 0, (K, c) => S.marker(c, 'LAKESIDE'));
  });
  for (const [x, z] of [[28, 78.5], [37, 83.5], [29.5, 84], [40, 77.8], [46, 77]]) add('flowers', x, z, 1.2, { tint: 1 });

  // ---------- hidden way to the cove ----------
  // two rocks and a hedge frame the gap; a second hedge screens it from the orchard
  for (const [x, z, s] of [[72.3, 122.4, 1.2], [77.6, 121.2, 1.3]]) add('rock', x, z, s);
  for (const [x, z, s] of [[71.6, 124.2, 1.5], [70.4, 126.4, 1.8], [71.4, 128.6, 1.5], [78.2, 123.4, 1.5], [79.2, 119.6, 1.7], [78.4, 126.4, 1.4], [69.8, 131, 1.7], [71.2, 133.5, 1.6]]) add('bush', x, z, s);
  // red poppies thread the way through the woods
  alongTrail(trail('pallet_cove'), 4.5).forEach((p, i) => {
    if (i === 0 || i === 1 || p.z > 182) return;
    const o = (i % 2 ? 1 : -1) * Math.min(1.3, p.w - 0.8), x = p.x + p.nx * o, z = p.z + p.nz * o;
    if (!trailGrass(x, z) && ctx.finds.every((f) => Math.hypot(f.at[0] - x, f.at[1] - z) > 2)) add('flowers', x, z, 1.15, { tint: 5 });
  });
  for (const [x, z] of [[72.6, 119.2], [74.6, 120.4], [74.2, 122.6], [75.6, 124.4]]) add('flowers', x, z, 1.25, { tint: 5 });
  const [dx, dz] = SITES.glade;
  chunk((C, put) => {
    { const p = near('pallet_cove', 74.6, 138); put(p.x, p.z, across(p), 0, (K, c) => S.trunkArch(c, 3.0)); }
    put(dx + 4.6, dz - 2.2, 0, 0.5, (K) => cairn(K, 1.2));
    put(dx + 4.4, dz + 2.6, 1.2, 0, (K, c) => { Q.log(K, 3, 0.35); Q.mushrooms(K, 0.6, 0, 0.6, 1.4); c.rect(0, 0, 1.5, 0.4); });
    put(dx - 4.2, dz + 2.4, 0, 0, (K) => { Q.mushrooms(K, 0, 0, 0, 1.8, 0xe8603a); Q.mushrooms(K, 0.7, 0, 0.4, 1.2, 0xe8603a); });
    for (const [x, z, s] of [[74.8, 130, 1], [73.3, 160, -1], [74, 170, 1], [73.5, 177, -1]]) { const p = near('pallet_cove', x, z); put(p.x + p.nx * s * 2.6, p.z + p.nz * s * 2.6, 0, 0, (K) => Q.mushrooms(K, 0, 0, 0, 1.6, 0xe8603a)); }
  }, 90);

  // ---------- driftwood cove ----------
  const [vx, vz] = SITES.cove;
  chunk((C, put, low) => {
    put(...WRECK, 2.5, 0, (K, c) => S.wreck(c), low(...WRECK, 1.5) + 0.15);
    put(...HUT, face(...HUT, vx - 1, vz - 1), 0, (K, c) => { S.shelter(c); c.mow(0, 0, 1.8, 1.4); });
    fire(put, 70.4, 203.4);
    put(69.4, 205.4, 0.3, 0, (K, c) => { S.driftwood(K, 2.4, 0.24); c.rect(0, 0, 1.1, 0.3); });
    put(vx - 2.0, vz + 3.8, 3.0, 0.6, (K) => S.sandcastle(K));
    for (const [x, z, r, l] of [[70.6, 208.2, -0.4, 2.2], [59.5, 201.5, 1.3, 2.8], [75.5, 201.8, 1.2, 2.6], [57.5, 208.5, -0.6, 2]]) put(x, z, r, 0, (K) => S.driftwood(K, l, 0.2));
    [[65, 207, 0xf08a5a], [71.8, 207.6, 0xe86a7a], [64.6, 205.5, 0xf2b04a], [68.6, 206.8, 0xb48ce0]].forEach(([x, z, col]) => S.starfish(C.K, x, F.height(x, z) + 0.02, z, 0.24, col));
    put(63.4, 197.2, 0, 0.45, (K) => cairn(K, 1));
  }, 110);
  for (const [x, z, s] of [[54.5, 209, 2.2], [56, 212.5, 1.6], [78, 207.5, 2.0], [80.5, 210, 1.4], [76.5, 211.5, 1.1]]) add('boulder', x, z, s, { y: Math.max(F.height(x, z), -2.5) });
  for (const [x, z, s] of [[62.2, 196.2, 1.2], [72.5, 195.5, 1.3], [57.5, 200, 1.4]]) add('rock', x, z, s);
  for (const [x, z] of [[61, 195], [74, 195.5], [58.5, 197.5], [77.5, 198]]) add('bush', x, z, 1.4);
  for (const [x, z] of [[67, 191], [69.3, 193.5], [63.5, 194.5]]) add('flowers', x, z, 1.2, { tint: 5 });

  // ---------- elder grove ----------
  const [rx, rz] = SITES.grove, [sx, sz] = SITES.shrine, ry = face(sx, sz, ...GATE);
  const at = (u, v) => [sx + u * Math.cos(ry) + v * Math.sin(ry), sz - u * Math.sin(ry) + v * Math.cos(ry)];
  chunk((C, put, low) => {
    put(sx, sz, ry, 0, (K, c) => scaled(c, 1.6, (q) => S.shrine(q), () => { c.rect(0, 0, 2.2, 2.0, 0, 5); c.mow(0, 0.5, 2.4, 2.4); }), F.height(sx, sz) + 0.1);
    for (const s of [-1, 1]) put(...at(s * 3.3, 3.0), ry, 0.4, (K) => stoneLantern(K, 1.6));
    const p = near('pallet_grove', ...GATE);
    put(p.x, p.z, across(p), 0, (K, c) => S.groveGate(c, 2.3));
    put(rx + 2.4, rz - 4.6, face(rx + 2.4, rz - 4.6, rx + 2.4, rz), 0, (K, c) => { stoneBench(K); c.rect(0, 0, 1.1, 0.35); }, low(rx + 2.4, rz - 4.6, 0.8) + 0.12);
    put(rx - 3.0, rz + 4.6, 0, 0.5, (K) => cairn(K, 1.2));
    for (const [u, v] of [[-3.2, -0.6], [3.2, -0.6], [-4.6, 1.4], [4.6, 1.4]]) put(...at(u, v), 0, 0, (K) => bush(K, 0, 0.3, 0, 0.6, { flowers: FLOWERS[v > 0 ? 2 : 3], nf: 10, fs: 0.12 }));
  }, 90);
  for (const [x, z] of [[-29.8, 124.4], [-34.5, 123.2], [-39.5, 131.6], [-29.4, 131.8], [-38, 133]]) add('fern', x, z, 1.3);
  ring('flowers', rx + 0.4, rz - 3.4, 1.2, 4, 1.1, { tint: 4 }); ring('flowers', rx - 1.6, rz + 3.0, 1.2, 3, 1.1, { tint: 0 });
  for (const [x, z] of [[-16, 125.8], [-21.5, 124], [-21.5, 128.8]]) add('flowers', x, z, 1.1, { tint: 4 });

  // keep the view across the water open
  for (const [x, z] of [[36, 114], [42, 115], [48, 116], [46, 81.5], [56, 80.5], [62, 81]]) if (trailDist(x, z) > -1) ctx.take(x, z, 3);

  if (fires.length) ctx.part({ object: flames(fires) });
}
