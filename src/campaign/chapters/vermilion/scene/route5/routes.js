import * as c from '../../../../../hd/world/civic/common.js';
import { FLOWERS, lantern } from '../../../../../hd/town/parts.js';
import * as P from '../../../../../hd/town/props.js';
import * as V from '../../../../../hd/world/regions/viridian/props.js';
import { Paving } from '../../../../../hd/world/regions/viridian/paving.js';
import * as T from '../../../../../hd/world/trails/pallet/props.js';
import { castRod, bucket, stool, netRack, ladder, hive, tackleShed } from '../../../../../hd/world/trails/cerulean/props.js';
import { hive as boxHive, honeyTable } from '../../../../../hd/world/trails/viridian/props.js';
import { walkLine } from '../../../../build/land/grid.js';
import { AT, R5, R6, R7, POND, SAFFRON } from '../../layout/route5.js';
import { curve as bend } from '../../../../geo.js';
import { cut, cityD, beyondD, JETTY, WATER, fbm, S_S } from '../../look/route5-plan.js';
import { FX, CFX, HP, TAU, qn, GOLD, face, along } from './kit.js';
import * as M from './props.js';

// Dressing of the three routes and their side trails.

const FRUIT = [0xe8402e, 0xf59a2a, 0xf2d040, 0x9a4a8a, 0xff8a6a];

function helpers(W) {
  const { D } = W;
  const trail = (id) => walkLine(D.trails.find((t) => t.id === id).pts, 1, 3);
  const road = (pts, w = 2.4) => walkLine(bend(pts, w), 1, w);
  const off = (p, o) => [p.x + p.nx * o, p.z + p.nz * o];
  /** Point on the rim of walkable ground, `o` metres outside, found by marching out from (x, z). */
  const rim = (x, z, a, o = 1) => { let d = 0; const dx = Math.cos(a), dz = Math.sin(a); while (d < 40 && W.edge(x + dx * d, z + dz * d) < o) d += 0.25; return [x + dx * d, z + dz * d]; };
  const beside = (L, s0, s1, o) => L.filter((p) => p.s >= s0 && p.s <= s1 && Math.round(p.s) % 2 === 0).map((p) => off(p, typeof o === 'function' ? o(p) : o));
  const okLine = (x, z) => W.road(x, z) > 1.3 && W.clear(x, z, 0.3) && !W.grass(x, z, 0.8) && W.ctx.water(x, z) > 1;
  const fence = (K, pts, col, o) => { for (const r of M.runs(W, pts, okLine)) M.fence(W, K, r, col, o); };
  const hedge = (pts, o) => { for (const r of M.runs(W, pts, okLine)) W.hedge(r, o); };
  const flowers = (x, z, r, n, tints, s = 1) => {
    for (let i = 0; i < qn(n); i++) {
      const a = W.R() * TAU, d = Math.sqrt(W.R()) * r, px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d;
      if (W.road(px, pz) < 0.4 || W.grass(px, pz, 0.5) || W.F.mask('grass', px, pz) < 0.5 || !W.clear(px, pz, -1.2)) continue;
      W.add('flowers', px, pz, s * W.rnd(0.9, 1.35), { tint: W.pick(tints) });
    }
  };
  const tree = (kind, x, z, s = 1, o = {}) => {
    const inside = W.edge(x, z) < 1;
    if (inside && !W.ok(x, z, 0.8, 2)) return;
    W.add(kind, x, z, s, { space: 2.5 * s, solid: inside ? 0.5 : 0, ...o });
  };
  const lamp = (C, x, z, tx, tz) => W.prop(C, x, z, face(x, z, tx, tz) - HP, 0.25, (K) => P.routeLantern(K), { ext: 0.3, m: 0.5 });
  /** Lantern near arc length s of a line, on whichever side has room. */
  const lampAt = (C, L, s, o) => {
    for (const d of [0, 2, -2, 4, -4, 6, -6]) for (const sg of [1, -1]) {
      const p = L[Math.max(0, Math.min(L.length - 1, Math.round(s + d)))], [x, z] = off(p, sg * o);
      if (W.ok(x, z, 0.3, 0.5) && W.free(x, z, 0.5) && !(x > 12 && Math.abs(z - JETTY.z) < 7)) return lamp(C, x, z, p.x, p.z);
    }
  };
  const seat = (C, x, z, ry) => W.prop(C, x, z, ry, 0, (K) => P.bench(K), { box: [1, 0.35], ext: 1 });
  return { trail, road, off, rim, beside, fence, hedge, flowers, tree, lampAt, seat };
}

// ---------------- Route 5 ----------------
function route5(W, H) {
  const L = H.road(R5), len = L[L.length - 1].len;
  W.chunk((C, K) => {
    // fences along the lane out of Cerulean
    H.fence(K, H.beside(L, 0, 16, 5.4));
    H.fence(K, H.beside(L, 0, 8, -5.4));
    H.fence(K, H.beside(L, 18, 26, -6));
    H.fence(K, H.beside(L, 22, 28, 6));
    H.fence(K, H.beside(L, 38, 46, 6));
    // fenced meadows either side of the road
    H.fence(K, [[8, -96], [3, -98.5], [-4, -98], [-7, -92]]);
    H.fence(K, [[-7, -86], [-6, -78], [-2, -74]]);
    H.fence(K, [[31, -84.5], [35, -86.5], [38, -88.5]], 0xd8a870);
    H.fence(K, [[22, -98], [27, -95], [31, -90]]);
    H.fence(K, [[24, -76], [30, -75.5], [31.5, -70]]);
    H.fence(K, [[10, -76], [4, -77.5], [0, -75]]);
    H.fence(K, [[23, -62], [27, -60.5], [31, -58]]);
    // hedges in the classic style across the meadow
    H.hedge([[9.5, -88], [9, -84], [9.5, -80]], { h: 1.0, w: 0.5, bloom: [0xfff0a0, 0xffffff] });
    H.hedge([[26, -93], [27, -89], [28, -86]], { h: 1.0, w: 0.5 });
    H.hedge([[-1, -82], [3, -81.5]], { h: 1.1, w: 0.5, bloom: [0xff8aa0] });
    H.hedge([[12, -71], [12, -65]], { h: 0.9, w: 0.45 });
    H.hedge([[-2, -68], [0, -66], [3, -64.5]], { h: 0.9, w: 0.45, bloom: [0xffffff, 0xffd040] });
    H.hedge([[26, -112], [28, -106], [29, -101]], { h: 1.3, w: 0.6 });
    H.hedge([[5, -114], [3.5, -111], [1.5, -108]], { h: 1.3, w: 0.6 });
    // lanterns
    for (const [s, o] of [[10, 4.1], [22, -4.1], [34, 4.1], [46, -4.1], [56, 4.1]]) H.lampAt(C, L, s, o);
    // wayside life
    W.prop(C, 26.5, -101, face(26.5, -101, 14, -104), 0, (K) => { P.hayBale(K); K.push(1.5, 0, 0.4, 0.8); P.hayBale(K); K.pop(); }, { box: [1.2, 0.8], ext: 1.5 });
    W.prop(C, 3.5, -80.5, 0.5, 0, (K) => P.cart(K), { box: [1.5, 0.9], ext: 1.8 });
    W.prop(C, 28.5, -92.5, 0, 1.5, (K) => M.haystack(K, 0.9));
    W.prop(C, -9, -89, 0, 1.6, (K) => M.haystack(K, 1.1));
    W.prop(C, -10, -80, 0, 1.4, (K) => M.haystack(K, 0.95));
    W.prop(C, -3.5, -81.5, 1.2, 0.2, (K) => P.scarecrow(K), { ext: 0.6 });
    W.prop(C, 13, -74.5, face(13, -74.5, 18, -74), 0.35, (K) => V.milestone(K));
    H.seat(C, 22.5, -88, face(22.5, -88, 16, -86));
    for (let i = 0; i < 9; i++) { const x = 30.5 + (i % 2) * 0.7, z = -99 + i * 1.0; C.put(x, z, -1.9, (F) => P.sunflower(F.K, 1.6 + (i % 3) * 0.25)); }
    W.prop(C, 25, -77, 0, 0.2, (K, F) => P.signpost(F, [['DAY CARE', 0.1], ['SAFFRON', -HP]]), { ext: 0.3, m: 0.5 });
  }, { name: 'route5' });

  // drifts of flowers
  const drifts = [[7, -103, 4, [1, 6]], [22, -99, 4, [2, 7]], [6, -92, 3, [0, 3]], [27, -84, 3, [5, 1]], [5, -85, 4, [4, 2]], [12, -92, 2.5, [0, 1]], [24, -90, 3, [3, 0]], [1, -79, 4, [1, 5]], [13, -74, 2.5, [2, 0]], [21, -64, 2, [6]], [10, -66, 2.5, [7, 4]], [28, -70, 3, [1]], [-8, -94, 5, [0, 1]], [32, -104, 5, [2, 7]], [0, -112, 5, [3, 0]]];
  for (const [x, z, r, t] of drifts) H.flowers(x, z, r, r * 3.5, t, 1.05);
  for (let s = 4; s < len - 8; s += 3) { const p = L[s]; for (const sg of [1, -1]) if (fbm(s * 0.15, sg * 7) > 0.5) { const [x, z] = H.off(p, sg * 3.4); H.flowers(x, z, 1.2, 2, [[0, 1], [2, 7], [3, 4]][Math.floor(s / 15) % 3]); } }
  // blossom trees recall Cerulean
  for (const [x, z] of [[2, -116], [30, -116], [31, -107], [0, -111], [6, -124], [27, -125]]) H.tree('blossom', x, z, W.rnd(0.95, 1.2));
  H.tree('tree', -4.5, -84.5, 1.1, { variant: 1 });
  H.tree('tree', 31, -96, 1.1, { variant: 0 });
  H.tree('birch', 29.5, -87.5, 0.9);
}

function forecourt(W, H) {
  const pav = new Paving(W.H);
  pav.patch(16, -47, 8.5, { inlay: 1 });
  W.part(pav.build());
  W.mow(16, -47, 7, 7);
  W.chunk((C, K) => {
    for (const s of [-1, 1]) {
      const X = (d) => 16 + s * d;
      // lamps and banners flanking the approach
      for (const z of [-56, -44]) {
        if (s < 0 && z === -44) continue;
        W.prop(C, X(9.5), z, 0, 0.3, (K) => V.cityLamp(K, V.BEDS[4]), { ext: 0.4, force: true });
      }
      W.prop(C, X(6.2), -39.5, Math.PI, 0.3, (K, F) => c.flagPole(F, 0, 0, 0, 7, 2.4, 1.4, [GOLD.wine, GOLD.trim, GOLD.wine], { pole: 0xe8e0d0, r: 0.1 }), { ext: 0.4, force: true });
      // planters
      if (s > 0) {
        W.prop(C, X(10.5), -47.5, HP, 0, (K) => V.longBed(K, 4, 1.2, V.BEDS[4], { alt: V.BEDS[1] }), { box: [2.1, 0.7], ext: 1.2, force: true });
        W.prop(C, X(9.5), -41, 0, 1.3, (K) => V.roundBed(K, 1.3, V.BEDS[1]), { force: true });
      } else W.prop(C, X(10.5), -41, 0, 1.3, (K) => V.roundBed(K, 1.3, V.BEDS[1]), { force: true });
      W.prop(C, X(5.5), -57.5, 0, 0.5, (K) => c.urn(K, 0, 0, 0, 1.8, GOLD.stone3, FLOWERS[1]), { ext: 0.5 });
    }
    // the guard's empty water barrel
    W.prop(C, 23.2, -38.8, 0, 0.4, (K) => { P.barrel(K); K.mat(0x48b0d8, 'plain', CFX.water); K.lathe(0, 0.93, 0, [[0.26, 0], [0, 0]], 12); }, { force: true });
    W.prop(C, 7, -58.5, 0, 0.2, (K, F) => P.signpost(F, [['UNDERPASS', Math.PI], ['SAFFRON', -HP]]), { ext: 0.3, force: true });
  }, { name: 'forecourt' });
  // cypresses along the foot of the wall
  for (let x = SAFFRON.x0 + 6; x < SAFFRON.x1; x += 7) {
    if (Math.abs(x - 16) < 17) continue;
    for (const z of [SAFFRON.z0 - 2.2, SAFFRON.z1 + 2.2]) if (W.edge(x, z) > 1.5 && cut(x, z).d > 4) W.add('cypress', x, z, W.rnd(0.8, 1.05), { variant: Math.floor(W.R() * 2), space: 1.5 });
  }
  // ivy on the walls
  for (let i = 0; i < qn(22); i++) {
    const x = W.rnd(SAFFRON.x0 + 8, 90); if (Math.abs(x - 16) < 18) continue;
    const north = i % 2 === 0, z = north ? SAFFRON.z0 + 1.3 : SAFFRON.z1 - 1.3;
    W.fol.vine(x, 2.6 + 10.2, z, 0, north ? -1 : 1, W.rnd(2, 4), W.rnd(3, 6), { out: 0.5 });
  }
}

// ---------------- Clover Bend ----------------
function cloverBend(W, H) {
  const L = H.trail('verm_r5_loop'), len = L[L.length - 1].len;
  const at = (s) => L[Math.max(0, Math.min(L.length - 1, Math.round(s)))];
  W.chunk((C, K) => {
    H.fence(K, H.beside(L, 12, 30, (p) => p.w + 0.8));
    H.fence(K, H.beside(L, len - 30, len - 12, (p) => p.w + 0.8));
    H.hedge(H.beside(L, 16, 28, (p) => -(p.w + 1.0)), { h: 1.0, w: 0.5, bloom: [0xffffff, 0xf0a0d0] });
    H.hedge(H.beside(L, len - 28, len - 16, (p) => -(p.w + 1.0)), { h: 1.0, w: 0.5 });
    // the lucky stone west of the clearing
    const [sx, sz] = H.rim(-36, -88, Math.PI + 0.25, 1.8);
    W.prop(C, sx, sz, face(sx, sz, -36, -88), 0, (K) => { K.push(0, 0, 0, 0, 0, 0, 1.3); M.cloverStone(K); K.pop(); }, { ext: 2.5, force: true });
    // apiary on the knoll
    for (let i = 0; i < 4; i++) W.prop(C, -22 + i * 2.2, -84 + (i % 2) * 1.2, -HP + 0.3, 0, (K) => (i % 2 ? hive(K) : boxHive(K, [0xfff0c8, 0, 0xbfe0f0][i])), { ext: 0.7, force: true });
    W.prop(C, -24.5, -90, -HP, 0, (K) => honeyTable(K), { ext: 1.2, force: true });
    H.fence(K, [[-27, -80], [-26, -76], [-22, -73]], 0xc8a070);
    const b = at(22), [bx, bz] = H.off(b, -(b.w - 0.4));
    H.seat(C, bx, bz, face(bx, bz, b.x, b.z));
    for (const s of [12, len - 12]) H.lampAt(C, L, s, 2.8);
    const e = at(len - 20), [ex, ez] = H.off(e, -(e.w + 1.5));
    W.prop(C, ex, ez, 0.4, 0, (K) => V.mushrooms(K, 0, 0, 0, 1.6), { ext: 0.5 });
    // clover carpets
    for (let s = 8; s < len - 8; s += 7) { const p = at(s), sg = (s / 7) % 2 < 1 ? 1 : -1, [x, z] = H.off(p, sg * (p.w - 0.6)); if (!W.grass(x, z, 1.5) && W.clear(x, z, -0.5)) M.cloverPatch(W, K, x, z, 1.8, 40); }
    M.cloverPatch(W, K, -36, -82, 2.5, 70); M.cloverPatch(W, K, -41, -96, 2.5, 60); M.cloverPatch(W, K, -31.5, -92, 2, 50);
  }, { name: 'clover' });
  for (let s = 6; s < len - 6; s += 5) { const p = at(s); for (const sg of [1, -1]) { const [x, z] = H.off(p, sg * Math.min(p.w, 3.2)); H.flowers(x, z, 1.6, 3, [0, 7, 2, 6]); } }
  H.flowers(-16, -86, 9, 60, [0, 1, 6, 7], 1.3);
  H.flowers(-40, -80, 4, 16, [7, 2]);
  // one great oak on the knoll
  W.add('tree', -14, -86, 1.9, { variant: 1, space: 6 });
  W.add('blossom', -47, -97, 1.1, { space: 3 }); W.add('blossom', -48, -81, 1.0, { space: 3 });
}

// ---------------- Wallside Orchard ----------------
function orchard(W, H) {
  W.chunk((C, K) => {
    let i = 0;
    const plant = (x, z, s = 1) => { if (W.edge(x, z) < 0.6 && !W.ok(x, z, 0.6, 1.5)) return; M.fruitTree(W, K, x, z, FRUIT[(i++ * 2 + (i >> 2)) % 5], s); if (W.edge(x, z) < 1) W.A.circ(x, z, 0.35); };
    for (let x = 33; x <= 78; x += 5.5) {
      if ((x < 56 || x > 66) && Math.abs(x - 50) > 2) plant(x + W.rnd(-0.4, 0.4), -41.5 + (x > 54 ? 1.5 : 0) + W.rnd(-0.3, 0.3), W.rnd(1.0, 1.2));
      if (x > 36) plant(x + 2 + W.rnd(-0.4, 0.4), x > 52 && x < 70 ? -59.5 : -55, W.rnd(1.0, 1.2));
      if (x > 58) plant(x + 4, -65, W.rnd(1.0, 1.2));
    }
    plant(72, -47, 1.2); plant(72.5, -52.5, 1.1); plant(77, -50, 1.1);
    // the leek patch the Farfetch'd guards
    M.leekPatch(W, K, 60.5, -42.2, 0.05, 5.6, 2.6);
    W.prop(C, 64.4, -42.6, 0.6, 0, (K) => M.leekBundle(K), { ext: 0.5, force: true });
    W.prop(C, 57, -42.8, 0.3, 0, (K) => P.wateringCan(K, 0x6ab86a), { ext: 0.3, force: true });
    // harvest
    const crates = (x, z, ry) => W.prop(C, x, z, ry, 0, (K) => { M.fruitCrate(K, FRUIT[0]); K.push(0.95, 0, 0.1, 0.2); M.fruitCrate(K, FRUIT[1]); K.pop(); K.push(0.4, 0.55, 0, -0.1); M.fruitCrate(K, FRUIT[2]); K.pop(); }, { box: [0.9, 0.4], ext: 1, force: true });
    crates(41, -44.2, 0.2); crates(58, -57.2, -0.3); crates(69.5, -45, 1.2);
    W.prop(C, 47, -53, 0.8, 0, (K) => { M.barrow(K); for (let k = 0; k < 8; k++) { K.mat(FRUIT[0], 'plain', FX.gloss); K.ball(K.rnd(-0.25, 0.25), 0.85, K.rnd(-0.35, 0.35), 0.12, 0.12, 0.12, 6, 4); } }, { ext: 1, force: true });
    W.prop(C, 38.5, -43.2, 0, 0, (K) => ladder(K, 3), { ext: 0.5, force: true });
    W.prop(C, 66, -57.8, Math.PI, 0, (K) => ladder(K, 3), { ext: 0.5, force: true });
    for (const [x, z, k] of [[44.5, -44.6, 0], [52.5, -53.8, 1], [56.5, -44.5, 4], [67.5, -55, 2]]) W.prop(C, x, z, k, 0, (K) => T.fruitBasket(K, FRUIT[k]), { ext: 0.4, force: true });
    W.prop(C, 50, -43.6, Math.PI, 0, (K, F) => V.stall(F, 0xe8603a, 'fruit', 'ORCHARD'), { ext: 2, force: true, box: [1.7, 1] });
    H.fence(K, [[30, -55.5], [36, -54], [44, -52.6]], 0xb88a5a);
    H.lampAt(C, H.trail('verm_r5_spur'), 8, 2.8);
  }, { name: 'orchard' });
  H.flowers(45, -48, 10, 30, [0, 6, 1]); H.flowers(62, -50, 8, 24, [0, 1, 6]);
}

// ---------------- Route 6 ----------------
function route6(W, H) {
  const L = H.road(R6), len = L[L.length - 1].len;
  W.chunk((C, K) => {
    for (const [s, o] of [[14, -4.6], [26, 4.6], [40, -4.6], [54, 4.6], [64, -4.4]]) H.lampAt(C, L, s, o);
    H.fence(K, H.beside(L, len - 10, len, 5.5), 0x9a7a5a);
    H.fence(K, H.beside(L, len - 8, len, -5.5), 0x9a7a5a);
    H.fence(K, [[16, 57], [21, 61], [24, 66]], 0x9a7a5a);
    H.fence(K, [[-6, 80], [-6.5, 86], [-5, 90]], 0x9a7a5a);
    H.seat(C, 22.5, 76.5, face(22.5, 76.5, 40, 80));
    W.prop(C, 10.5, 86, face(10.5, 86, 6, 86), 0.35, (K) => V.milestone(K));
    W.prop(C, 18, 62, 0.5, 0, (K) => { P.barrel(K); K.push(0.9, 0, 0.2, 0.3); P.crate(K, 0.8); K.pop(); K.push(0.9, 0.8, 0.2, 0.7); P.crate(K, 0.55); K.pop(); }, { box: [0.9, 0.5], ext: 1.1 });
    W.prop(C, -4, 57.5, 0, 0.2, (K, F) => P.signpost(F, [['VERMILION', -1.2], ['CERULEAN', Math.PI]]), { ext: 0.3 });
    for (const [x, z, col] of [[-2, 83, 0xb48cff], [17, 88, 0xff8ab0], [22, 92, 0xffd040], [-3, 68, 0xff8ab0], [16, 66, 0x8ab0ff], [2, 97, 0xffd040]]) if (W.ok(x, z, 0.5, 1.5)) C.put(x, z, 0, (F) => M.spires(F.K, col, 6));
  }, { name: 'route6' });
  for (const [x, z, r, t] of [[19, 77, 3, [5, 1]], [17, 87, 3.5, [2, 7]], [-3, 84, 4, [3, 4]], [12, 92, 3, [1, 0]], [20, 64, 4, [7, 2]], [0, 58, 3, [0, 3]], [14, 108, 3, [5, 1]], [2, 108, 3, [2, 0]]]) H.flowers(x, z, r, r * 3, t, 1.05);
  H.tree('tree', 1, 85, 1.0, { variant: 4 });
  H.tree('willow', -10, 76, 1.1); H.tree('tree', -11, 92, 1.2, { variant: 1 }); H.tree('willow', 26, 62, 1.1);
  for (const [x, z] of [[-4, 112], [25, 110], [-3, 122], [24, 122], [27, 108]]) H.tree('palm', x, z, W.rnd(0.95, 1.2));
}

function pond(W, H) {
  const [px, pz, rx, rz] = POND, J = JETTY, len = J.x1 - J.x0;
  const E = (a, o = 0) => [px + Math.cos(a) * (rx + o), pz + Math.sin(a) * (rz + o)];
  const nearJetty = (x, z, m) => x > J.x0 - 4 && x < J.x1 + m && Math.abs(z - J.z) < J.hw + m;
  W.chunk((C, K) => {
    K.push(J.x0, J.y, J.z, HP); M.jetty(K, len, J.hw);
    K.push(0.75, 0, len - 0.7, 0.4); bucket(K); K.pop();
    K.push(-0.75, 0, len - 1.2, 0.3); M.tackleBox(K); K.pop();
    K.push(-0.6, 0, len - 2.4); stool(K); K.pop();
    T.fishingRod(K, [0.8, 0.05, len - 1.6], [2.0, 2.0, len + 0.8], WATER - J.y);
    K.pop();
    // the angler's gear, kept to one side
    const [ax, az, ay] = AT.angler, sx = Math.cos(ay), sz = -Math.sin(ay);
    const g = (o, f) => [ax + sx * o + Math.sin(ay) * f, az + sz * o + Math.cos(ay) * f];
    C.put(...g(2.5, 0.6), ay, (F) => { bucket(F.K, 0xe8a040); F.K.push(0.6, 0, -0.5, 0.4); M.tackleBox(F.K); F.K.pop(); F.K.push(0.9, 0, 0.5); stool(F.K); F.K.pop(); });
    C.put(...g(2.6, 2.2), ay - 0.2, (F) => castRod(F.K, 3.4));
    // shed on the north bank
    W.prop(C, 31, 65.5, face(31, 65.5, 22, 76), 0, (K, F) => tackleShed(F), { ext: 3.2, force: true });
    W.prop(C, 37.5, 67.3, 0.1, 0, (K) => netRack(K, 3), { ext: 1.8, force: true });
    // boats
    K.push(33, WATER - 0.05, J.z - 3.0, 1.3); V.rowboat(K, 0xd8603e); K.pop();
    K.mat(0xdcc08a, 'rope'); K.tube([[31.6, WATER + 0.4, J.z - 2.7], [31.2, J.y + 0.7, J.z - J.hw - 0.1]], 0.02, 3);
    W.take(33, J.z - 3, 2.2);
    K.push(46, WATER - 0.05, 77, -0.6); V.rowboat(K, 0x3f8ab0); K.pop(); W.take(46, 77, 2.2);
    // cattail beds
    for (const [a, n] of [[-2.4, 5], [-1.2, 4], [-0.4, 6], [0.3, 5], [0.9, 6], [1.5, 6], [2.1, 4]]) for (let i = 0; i < n; i++) {
      const [x, z] = E(a + W.rnd(-0.15, 0.15), W.rnd(-1.6, -0.2)); if (nearJetty(x, z, 3)) continue;
      M.cattails(K, x, Math.max(W.H(x, z), WATER - 0.2), z, 7, W.rnd(1.5, 2.2));
    }
    // stepping stones to the jetty
    V.steppingStones(K, [15, 81.3], [J.x0 - 0.8, J.z], W.H);
  }, { name: 'pond' });
  for (let i = 0; i < qn(70); i++) {
    const a = W.rnd(-2.7, 2.7), [x, z] = E(a, W.rnd(-1.8, 0.3)); if (nearJetty(x, z, 3.5) || Math.hypot(x - AT.angler[0], z - AT.angler[1]) < 5) continue;
    W.add('reeds', x, z, W.rnd(1.0, 1.6));
  }
  for (const [cx, cz, r] of [[33, 85, 3], [38, 74, 3], [44, 85, 3.5], [49, 80, 2.5], [40, 80, 2]]) for (let i = 0; i < qn(6); i++) {
    const x = cx + W.rnd(-r, r), z = cz + W.rnd(-r, r) * 0.7; if (W.ctx.water(x, z) > -2.2 || nearJetty(x, z, 1.5) || !W.free(x, z, 0.5)) continue;
    W.add('lily', x, z, W.rnd(1.2, 1.9), { y: WATER, space: 0.6 });
  }
  for (const [a, s] of [[-1.0, 1.2], [-0.2, 1.3], [0.5, 1.1], [-1.9, 1.0]]) { const [x, z] = E(a, 4); W.add('willow', x, z, s, { space: 3.5 }); }
  for (const a of [-1.5, -0.6, 0.1, 1.8, 2.3]) { const [x, z] = E(a, 0.2); if (!nearJetty(x, z, 3)) W.add('rock', x, z, W.rnd(0.9, 1.5)); }
  for (let i = 0; i < 14; i++) { const [x, z] = E(W.rnd(-2.2, 2.2), W.rnd(2, 5)); if (W.edge(x, z) > 0.5 && W.free(x, z, 0.5)) W.add(i % 2 ? 'monstera' : 'fern', x, z, W.rnd(0.9, 1.3)); }
}

function reedShore(W, H) {
  const L = H.trail('verm_r6_spur'), len = L[L.length - 1].len;
  W.chunk((C, K) => {
    // boardwalk edging and posts along the trail
    for (let s = 12; s < len - 6; s += 4) { const p = L[s]; for (const sg of [1, -1]) { const [x, z] = H.off(p, sg * (p.w + 0.3)), y = W.H(x, z); K.mat(0x8a6a50, 'wood'); K.cyl(x, y - 0.4, z, 0.14, 0.12, 1.3, 7); K.mat(0xdcc08a, 'rope'); K.cyl(x, y + 0.65, z, 0.15, 0.15, 0.12, 7); if (s % 8 === 4 && sg > 0) { K.mat(0x8a6a50, 'wood'); K.cyl(x, y + 0.8, z, 0.08, 0.07, 1.2, 6); lantern(K, x, y + 2.25, z, 1.2); } } }
    for (let i = 0; i < 16; i++) {
      const a = -2.6 + (i / 16) * 4.6, [x, z] = H.rim(52, 96, a, W.rnd(0.3, 2.5));
      if (W.clear(x, z, 0) && W.road(x, z) > 1) M.cattails(K, x, W.H(x, z), z, 8, W.rnd(1.8, 2.6));
    }
    for (let s = 14; s < len - 8; s += 3) { const p = L[s], [x, z] = H.off(p, -(p.w + W.rnd(0.8, 3))); M.cattails(K, x, W.H(x, z), z, 6, W.rnd(1.6, 2.3)); }
    const [hx, hz] = H.rim(52, 96, 0.5, 2.6);
    W.prop(C, hx, hz, face(hx, hz, 52, 96), 0, (K, F) => T.shelter(F), { ext: 2.5, force: true });
    const [bx, bz] = H.rim(52, 96, 1.3, 2.2);
    W.prop(C, bx, bz, 1.2, 0, (K) => { K.push(0, 0.45, 0, 0, 0, Math.PI - 0.15); V.rowboat(K, 0x5a9a7a); K.pop(); }, { ext: 2, force: true });
    const [fx, fz] = H.rim(52, 96, -0.5, 1.8);
    W.prop(C, fx, fz, face(fx, fz, 52, 96), 0, (K) => T.fishRack(K), { ext: 1.5, force: true });
    for (const a of [-1.6, 0.0, 1.9]) { const [x, z] = H.rim(52, 96, a, 0.8); C.put(x, z, a * 2, (F) => T.driftwood(F.K, 2.8)); }
  }, { name: 'reeds' });
  for (let i = 0; i < qn(60); i++) { const [x, z] = H.rim(52, 96, W.rnd(-2.8, 2.6), W.rnd(-0.5, 5)); if (W.road(x, z) > 1.5) W.add(i % 3 ? 'reeds' : 'tuft', x, z, W.rnd(1.1, 1.7)); }
  for (let s = 12; s < len; s += 2) { const p = L[s]; for (const sg of [1, -1]) { const [x, z] = H.off(p, sg * (p.w + W.rnd(0.3, 4))); W.add(W.pick(['reeds', 'fern', 'tuft', 'monstera']), x, z, W.rnd(0.9, 1.4)); } }
}

function picnicHollow(W, H) {
  const L = H.trail('verm_r6_loop'), len = L[L.length - 1].len, [cx, cz] = [-34, 84];
  W.chunk((C, K) => {
    const spots = [[-29.4, 82.6, 0.5, 0xe8503e], [-30.6, 89, -0.4, 0x4a90d8], [-37.6, 80.4, 1.2, 0x6ab86a], [-37.8, 89.6, 2.0, 0xf0a030]];
    spots.forEach(([x, z, ry, col], i) => M.picnic(W, K, x, z, ry, col, i % 2));
    C.put(-39.2, 79.2, 0.3, (F) => { M.parasol(F.K, 0x6ab86a); F.circ(0, 0, 0.15); });
    C.put(-29, 90, 2, (F) => { M.parasol(F.K, 0x4a90d8); F.circ(0, 0, 0.15); });
    C.put(-28, 85, 0.4, (F) => M.cooler(F.K));
    C.put(-36.2, 91.2, 1, (F) => M.picnicBasket(F.K));
    C.put(-31.5, 85.6, 0, (F) => c.pokeBall(F.K, 0, 0.25, 0, 0.25, { seg: 12, top: 0x3a78d8 }));
    // tables and a gazebo around the rim
    const [gx, gz] = H.rim(cx, cz, Math.PI, 3.6);
    W.prop(C, gx, gz, face(gx, gz, cx, cz), 0, (K, F) => V.gazebo(F), { ext: 3.5, force: true });
    for (const a of [2.3, -2.4, 0.1]) { const [x, z] = H.rim(cx, cz, a, 1.8); W.prop(C, x, z, face(x, z, cx, cz) + HP, 0, (K) => V.picnicTable(K), { ext: 1.5, force: true }); }
    // festoon lights
    const poles = [2.7, 1.9, 0.6, -0.5, -2.0, -2.7].map((a) => { const [x, z] = H.rim(cx, cz, a, 0.6), y = W.H(x, z); K.mat(0x8a5a38, 'wood'); K.cyl(x, y - 0.3, z, 0.1, 0.08, 6.6, 7); return [x, y + 6.2, z]; });
    for (let i = 0; i < poles.length - 1; i++) { V.festoon(K, poles[i], poles[i + 1], 0.6); if (i % 2) P.bunting(C, poles[i], poles[(i + 3) % 6], 0.8, 24); }
    const k0 = [cx - 3, W.H(cx - 3, cz) + 0.1, cz + 7.5];
    M.kite(K, k0, [cx + 4, k0[1] + 13, cz - 6], 0xe8503e);
    for (const s of [14, len - 14]) H.lampAt(C, L, s, 2.8);
    H.fence(K, H.beside(L, 16, 28, (p) => -(p.w + 0.7)), 0xc8a070);
    const m = L[Math.round(len - 24)], [bx, bz] = H.off(m, m.w + 1.2);
    W.prop(C, bx, bz, face(bx, bz, m.x, m.z), 0, (K) => V.log(K, 2.6, 0.3), { ext: 1.2 });
  }, { name: 'picnic' });
  for (let i = 0; i < 12; i++) { const [x, z] = H.rim(cx, cz, (i / 12) * TAU, -0.5); if (Math.hypot(x - cx, z - cz) < 10 && W.free(x, z, 1)) H.flowers(x, z, 1.5, 4, [0, 1, 2, 7]); }
  for (let s = 12; s < len - 12; s += 6) { const p = L[s], [x, z] = H.off(p, (s % 4 ? 1 : -1) * 2.8); if (p.w < 4.5) H.flowers(x, z, 1.4, 3, [0, 1, 7]); }
  for (const [a, k] of [[2.0, 'blossom'], [-2.1, 'blossom'], [Math.PI - 0.5, 'tree'], [0.4, 'willow']]) { const [x, z] = H.rim(cx, cz, a, 5.5); if (W.edge(x, z) > 3) W.add(k, x, z, 1.15, { space: 3 }); }
}

// ---------------- Route 7 ----------------
function route7(W, H) {
  const L = H.road(R7, 2.2), len = L[L.length - 1].len;
  const at = (s) => L[Math.min(L.length - 1, Math.round(s))];
  W.chunk((C, K) => {
    for (const sg of [1, -1]) {
      H.hedge(H.beside(L, 27, len - 3, sg * 8.2), { h: 1.3, w: 0.6, bloom: [0xff8ab0, 0xffffff, 0xffd0e0] });
      for (let s = 30; s < len - 2; s += 8) { const p = at(s + (sg > 0 ? 0 : 4)), [x, z] = H.off(p, sg * 6.6); W.prop(C, x, z, along(p.dx, p.dz), 0.3, (K) => V.cityLamp(K, V.BEDS[2]), { ext: 0.4, force: true }); }
      for (const s of [35, 43]) { const p = at(s), [x, z] = H.off(p, sg * 10.5); W.add('cypress', x, z, 0.9, { variant: 1, space: 1.5 }); }
    }
    for (const s of [36, 42]) { const p = at(s); C.put(p.x, p.z, Math.atan2(p.dx, p.dz), (F) => M.gardenArch(W, F, 3.6, 5.0)); }
    const p = at(39);
    { const [x, z] = H.off(p, -6.2); W.prop(C, x, z, along(p.dx, p.dz), 0, (K) => V.flowerCart(K), { box: [1.1, 0.7], ext: 1.2, force: true }); }
    { const [x, z] = H.off(p, 6.0); H.seat(C, x, z, face(x, z, p.x, p.z)); }
    { const q = at(31), [x, z] = H.off(q, 11.5); W.prop(C, x, z, face(x, z, q.x, q.z), 0, (K, F) => V.gazebo(F), { ext: 3.5, force: true }); }
    { const q = at(33), [x, z] = H.off(q, -11); W.prop(C, x, z, 0, 0, (K) => V.roundBed(K, 1.8, V.BEDS[2], { inner: V.BEDS[0] }), { ext: 2.2, force: true }); }
    { const q = at(45), [x, z] = H.off(q, -5.4); W.prop(C, x, z, 0, 0.4, (K) => V.birdBath(K), { ext: 0.6 }); }
    for (const s of [33, 39, 45]) { const q = at(s + 1.5); for (const sg of [1, -1]) { const [x, z] = H.off(q, sg * 7.2); C.put(x, z, 0, (F) => M.spires(F.K, sg > 0 ? 0xff8ab0 : 0xb48cff, 6)); } }
  }, { name: 'route7' });
  for (let s = 20; s < len; s += 2.5) { const p = at(s); for (const sg of [1, -1]) { const [x, z] = H.off(p, sg * W.rnd(3.2, 7)); H.flowers(x, z, 1.5, 2, [2, 7, 4, 0], 1.05); } }
  for (const [s, o] of [[24, 13], [28, -13], [38, 14], [40, -14], [47, 13], [47, -13]]) { const [x, z] = H.off(at(s), o); W.add(s % 4 ? 'ginkgo' : 'blossom', x, z, W.rnd(1.0, 1.2), { space: 3 }); }
}

/** Where the shared scatter may plant. */
function wild(W, x, z, r) {
  const tree = r > 1.4;
  if (cityD(x, z) < (tree ? 12 : 3)) return false;
  const q = cut(x, z);
  if (q.d < (tree ? 7 : 3.5) && (q.w ? q.ws < 34 : q.s > 0 && q.s < S_S + 8)) return false;
  if (beyondD(x, z) < (tree ? 5 : 1)) return false;
  if (tree) {
    // keep sightlines to the city open
    if (x > -30 && x < 80 && z > -70 && z < (x < 34 ? 58 : 46)) return false;
    if (Math.hypot(x + 15, z + 85) < 16) return false; // the knoll
    if (x > 26 && x < 66 && z > -104 && z < -56) return false; // the farm
  }
  if (Math.hypot((x - 44) / 12, (z + 70) / 9) < 1) return false;
  if (x > 2 && x < 30 && z > -60 && z < -30) return false;
  return true;
}

export function buildRoutes(W) {
  const H = helpers(W);
  route5(W, H); forecourt(W, H); cloverBend(W, H); orchard(W, H);
  route6(W, H); pond(W, H); reedShore(W, H); picnicHollow(W, H); route7(W, H);
  const { ctx } = W, free = ctx.free, T0 = ctx.T;
  // lusher woods in the south, gardens in the west
  const pass = (test, o) => {
    const keep = { trees: T0.trees, dress: T0.dress, woods: T0.woods };
    Object.assign(T0, o, { dress: { ...T0.dress, ...o.dress } });
    ctx.free = (x, z, r) => test(x, z) && wild(W, x, z, r) && free(x, z, r);
    ctx.scatter(1);
    Object.assign(T0, keep);
  };
  pass((x, z) => z < 25 && !(x < -55 && z > -30), {});
  pass((x, z) => x < -55 && z > -30 && z < 30, { trees: ['tree', 'blossom', 'ginkgo', 'birch'], dress: { flowers: [2, 7, 4, 0] } });
  pass((x, z) => z >= 25 && !(x < -55 && z < 30), { trees: ['tree', 'willow', 'canopy', 'tree', 'birch'], woods: 1.05, dress: { under: ['fern', 'monstera', 'bush'], bushes: ['bush', 'hibiscus', 'bush'], verge: ['fern', 'flowers', 'tuft'], glade: 0.33 } });
  // the builder's own pass would plant over the city and the passage
  ctx.free = () => false;
}
