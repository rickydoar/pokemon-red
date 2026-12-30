// Hand-placed scenery for the side trails in src/explore/areas/cerulean.js.
// ctx is the region context described in ../index.js, plus ctx.trails, ctx.finds and ctx.folk of this set.
import { SPOT, QUEST, around } from '../../../explore/areas/cerulean.js';
import { trailDist } from '../../../explore/trails.js';
import { pot } from '../../town/parts.js';
import { railFence, picketFence, barrel, crate, bench, routeLantern, signpost, wateringCan, well, cart, sunflower, vegPatch } from '../../town/props.js';
import { C, BLOOM, TAU, HP, spline, lamp, pennants, lanternString, urn, planter, finial, balustrade } from '../regions/cerulean/common.js';
import { basin } from '../regions/cerulean/canals.js';
import { parasol } from '../regions/cerulean/harbor.js';
import { stoneLantern } from '../regions/cerulean/route.js';
import { placer, yawTo, frameAt, armTo, hasFlag, toggled } from './cerulean/place.js';
import * as Pr from './cerulean/props.js';

const { garden: Gd, dock: D, orchard: O, shore: S, point: Pt, fork } = SPOT;

/** Runs before the region's own scenery, so landmarks placed here keep their space. */
export function reserve(ctx) {}

/** Runs after the region's own scenery and before the generic edge dressing. */
export function build(ctx) {}

/** Called from regions/cerulean.js before its woods are scattered, so these props share the region's batches. */
export function buildTrails(X) {
  const { G, area } = X, P = placer('cerulean', X), { rnd, pick } = P, h = (p) => X.h(p[0], p[1]);
  const tree = (kind, p, s = 1, space = 2.4) => {
    P.add(kind, p[0], p[1], s, { solid: trailDist(p[0], p[1]) < 1.5 ? 0.5 : 0 });
    X.take(p[0], p[1], space); X.trees.push([kind, p[0], p[1], s]);
  };
  const flowers = (tints, s = 1.2) => () => ['flowers', s * rnd(0.85, 1.2), { tint: pick(tints) }];
  // chunk-scoped helpers
  const chunk = (fn, far = 200) => X.chunk((Cc) => {
    const { K } = Cc;
    const put = (p, ry, f, { r = 0, space = Math.max(r, 0.5), y = h(p), tall = 0 } = {}) => {
      Cc.put(p[0], p[1], ry, (c) => f(c.K, c), y);
      if (r) area.circ(p[0], p[1], r, tall);
      if (space) X.take(p[0], p[1], space);
      if (r > 0.5) Cc.mow(p[0], p[1], r * 0.8, r * 0.8, 0, 0.2);
    };
    const seat = (p, to, col = 0xc89060) => { const ry = yawTo(p, to); put(p, ry, (k) => bench(k, col), { space: 1.2 }); area.rect(p[0], p[1], 1, 0.35, ry); };
    const fence = (pts, kind = railFence, ...a) => { kind(Cc, pts, ...a); P.hold(pts, 0.9); };
    const sign = (p, arms) => put(p, 0, (k, c) => signpost(c, arms.map(([t, to]) => [t, armTo(p, to)])), { r: 0.2, space: 1.2 });
    const post = (p, ht = 4.6) => { put(p, 0, (k) => { k.mat(C.woodDark, 'wood'); k.cyl(0, -0.4, 0, 0.12, 0.09, ht + 0.6, 8); finial(k, 0, ht + 0.2, 0, 0.7); }, { r: 0.2 }); return [p[0], h(p) + ht, p[1]]; };
    const arc = (c, r, a0, a1, n = Math.ceil(Math.abs(a1 - a0) / 15)) => Array.from({ length: n + 1 }, (_, i) => around(c, a0 + ((a1 - a0) * i) / n, r));
    fn({ Cc, K, put, seat, fence, sign, post, arc });
  }, far);
  const toggle = (p, ry, shown, fn) => { const t = toggled(p, h(p), ry, shown, fn); X.obj(t.object); X.anims.push(t.update); };
  const brassCan = (K) => { K.push(0, 0, 0, 0, 0, 0, 1.9); wateringCan(K, 0xf0b840); K.pop(); };

  // ---------- Petal Gardens ----------
  chunk(({ Cc, K, put, seat, fence, sign, arc }) => {
    const F0 = SPOT.fountain;
    // mosaic court around the fountain
    const R0 = 4.6, k = 2.2;
    X.paving.grid(40, 8, (u, v) => {
      const a = u * TAU, r = 2 + v * (R0 - 2), x = F0[0] + Math.cos(a) * r, z = F0[1] + Math.sin(a) * r;
      return [[x, X.h(x, z) + 0.03, z], [Math.cos(a) * r * k, Math.sin(a) * r * k, R0 * k + 0.1, 1]];
    });
    for (let i = -3; i <= 3; i++) { const w = Math.sqrt(Math.max(0, (R0 - 0.6) ** 2 - (i * 1.2) ** 2)); Cc.mow(F0[0], F0[1] + i * 1.2, w, 0.6); }
    basin(X, Cc, F0[0], F0[1], 1.9, { lift: 0.35 });
    const walk = (pts, hw = 1.25, taper = [1, 1]) => X.paving.walk(X, spline(pts, 0.8), hw, taper, Cc);
    walk([[260.6, -177], around(Gd, 353, 8), [261, -168.5], [259.5, -166.5]], 1.25, [1, 0]);
    walk([[259.5, -163.5], [261.8, -161], around(Gd, 169, 8), [264.6, -153.5]], 1.25, [0, 1]);

    // wisteria pergola behind the fountain
    Cc.put(F0[0], F0[1], 0, (c) => {
      for (const [x, z] of Pr.pergola(X, c.K, 4.9, Math.PI * 0.62, Math.PI * 1.38, 4)) { area.circ(x, z, 0.35, 3); X.take(x, z, 1.2); }
    });
    seat(around(F0, 270, 4.1), F0, 0xf0e6d8);
    for (const a of [205, 335]) put(around(F0, a, 5.2), 0, (k2) => planter(k2, 0.8, BLOOM[a > 270 ? 0 : 2]), { r: 0.85, space: 1.1 });

    // rose arches over both entrances
    for (const [x, z, col] of [[260.7, -175.2, 0xff7aa0], [264.3, -154.6, 0xff5a78]]) {
      const t = P.on('c_garden', x, z);
      put(t.c, t.yaw, (k2) => Pr.roseArch(X, k2, 2.1, 2.5, col), { space: 0 });
      for (const s of [-1, 1]) { const q = t.at(s * 2.1); area.circ(q[0], q[1], 0.3, 3); X.take(q[0], q[1], 1); }
    }
    // lamps
    for (const [a, i] of [[28, 0], [140, 1]]) put(around(Gd, a, 8.6), yawTo(around(Gd, a, 8.6), Gd), (k2) => lamp(k2, { flowers: BLOOM[i] }), { r: 0.3, space: 0.8 });

    // café corner on the east lawn
    const cafe = around(Gd, 62, 5.6);
    put(cafe, yawTo(cafe, Gd) + HP, (k2) => parasol(k2, C.rose), { r: 1.2, space: 2 });
    fence(arc(Gd, 9.6, 22, 145, 8), picketFence, C.white, { wave: true });
    for (let a = 30, i = 0; a < 140; a += 11, i++) {
      if (Math.abs(a - 110) < 12) continue;
      const q = around(Gd, a, 10.5); Pr.roseBush(K, q[0], h(q), q[1], 0.65, BLOOM[i % 4]);
    }

    // the gardener's corner
    const bed = around(Gd, 218, 7.6);
    put(bed, yawTo(bed, Gd), (k2, c) => { Pr.seedBed(k2, 2.6, 1.2); c.rect(0, 0, 1.35, 0.65); }, { space: 1.8 });
    const pots = around(Gd, 198, 7.4);
    put(pots, 0.5, (k2) => { pot(k2, 0, 0, 0, 1.5, [0xffb030, 0xff8a30]); pot(k2, 0.6, 0, 0.2, 1.1, BLOOM[0]); pot(k2, 0.2, 0, 0.65, 0.9, BLOOM[3]); }, { r: 0.5 });
    toggle(around(Gd, 203, 5.6), 1.2, () => hasFlag(QUEST.done), brassCan);

    // approach from the red bridge
    sign([258.4, -188.5], [['GARDENS', [263, -183]]]);
    for (const [z, s] of [[-186, 1], [-181, -1]]) { const t = P.on('c_garden', 260, z); put(t.at(s * 3.1), t.yaw, (k2) => stoneLantern(k2), { r: 0.35, space: 0.8 }); }
    fence(P.edge('c_garden', [260.5, -187], [260.2, -178], 3.9), picketFence, C.white);
    // rose border filling the narrow bank between the trail and the canal
    [[266.9, -192.4], [267.2, -191.2], [267.6, -190], [268.2, -188.9], [268.9, -187.8], [269.7, -186.8], [270.6, -185.9], [271.8, -184.8], [272.6, -183.6]].forEach((q, i) => {
      Pr.roseBush(K, q[0], h(q), q[1], 0.75, BLOOM[i % 4]); area.circ(q[0], q[1], 1.0); X.take(q[0], q[1], 1);
    });
  });
  for (const [a, d, s] of [[40, 13.5, 1.05], [95, 14, 1.15], [135, 13, 0.95], [200, 13, 1.0], [320, 12.5, 1.0], [270, 15, 1.3]]) tree('blossom', around(Gd, a, d), s);
  P.scatter(Gd, 24, [5.5, 9.5], [15, 150], flowers([2, 0, 7, 4]));
  P.scatter(Gd, 14, [5, 9.5], [185, 345], flowers([2, 3, 7]));
  P.scatter(Gd, 24, [10, 16], [0, 360], flowers([2, 0, 3, 7], 1.4));
  P.verge('c_garden', 1.5, [-1.0, 1.5], () => ['flowers', rnd(1, 1.4), { tint: pick([2, 0, 7, 3]) }], { skip: (x, z) => z < -190 || z > -174 });

  // ---------- meadow, fork ----------
  chunk(({ put, seat, fence, sign }) => {
    const t = P.on('c_garden', 280, -140);
    seat(t.at(-4.2), t.c);
    put(t.at(-4.4, 2), 0, (k) => { for (let i = 0; i < 5; i++) { k.push(i * 0.45 - 0.9, 0, (i % 2) * 0.4, t.yaw); sunflower(k, 1.5 + (i % 3) * 0.25); k.pop(); } }, { space: 1.2 });
    fence(P.edge('c_garden', [266, -151], [284, -139], (p) => p.w + 0.8));
    sign([288.5, -142.6], [['LAKE', [299, -142]], ['ORCHARD', [291.5, -130]], ['GARDENS', [278, -141]]]);
    const l = P.on('c_garden', 296, -140.5); put(l.at(3.5), l.yaw, (k) => routeLantern(k), { r: 0.25, space: 0.8 });
  });
  P.verge('c_garden', 1.2, [-1.8, 3], (k, s) => ['flowers', rnd(1, 1.5), { tint: [1, 5, 0, 6][Math.floor(k / 4 + s + 1) % 4] }], { skip: (x, z) => z < -153 || x > 300 });
  P.scatter([282.5, -137.2], 10, [2, 5], [60, 220], flowers([5, 1, 2], 1.3));

  // ---------- lakeside dock ----------
  chunk(({ K, put, seat, post, fence, arc }) => {
    const sh = SPOT.shed, ry = yawTo(sh, D);
    put(sh, ry, (k, c) => Pr.tackleShed(c), { space: 3.6, y: P.low(sh, 2) + 0.05 });
    X.noTrees.push([...sh, 6]);
    const rack = around(D, 140, 8.6);
    put(rack, yawTo(rack, D), (k, c) => { Pr.netRack(k, 3); c.rect(0, 0, 1.5, 0.4); }, { space: 2 });
    const pile = around(D, 185, 8.4);
    put(pile, 0.3, (k) => { barrel(k); k.push(0.8, 0, 0.1); barrel(k, 0.9); k.pop(); k.push(0.3, 0, -0.9, 0.4); crate(k, 0.8); k.pop(); k.push(0.3, 0.8, -0.9, 0.1); crate(k, 0.55); k.pop(); }, { r: 0.9, space: 1.5 });
    // fishing gear by the water
    const gear = [313.2, -152.6], out = yawTo(gear, [330, -156]);
    put(gear, out, (k) => { Pr.castRod(k); k.push(0.9, 0, -0.2); Pr.stool(k); k.pop(); k.push(-0.7, 0, -0.3); Pr.bucket(k); k.pop(); }, { r: 0.5, space: 1.2 });
    put([310.4, -155.0], 0, (k) => Pr.bucket(k, 0xe8503a), { space: 0.3 });
    const b = around(D, 118, 6.6); seat(b, [330, -156]);
    // pennants from the shed to the pier
    const a1 = post(around(D, 300, 8.8)), a2 = post([310.5, -160.6]), a3 = post(around(D, 238, 8.6)), a4 = post(around(D, 128, 9.4));
    pennants(X, K, a1, a2, 0.7, 14); pennants(X, K, a3, a4, 0.9, 18);
    fence(arc(D, 8.7, 350, 375, 2));
  });
  tree('willow', around(D, 245, 13), 1.1); tree('willow', [313, -141.5], 1.0); tree('blossom', around(D, 290, 14), 1.0);
  for (let i = 0; i < 26; i++) {
    const q = around(D, rnd(20, 140), rnd(8.5, 13)), wd = G.waterDist(...q);
    if (wd > -1 && wd < 1.5) P.add('reeds', q[0], q[1], rnd(0.8, 1.3));
    else if (wd < -2 && wd > -6 && i % 2) P.add('lily', q[0], q[1], rnd(0.9, 1.4), { y: G.WATER_Y });
  }
  P.scatter(D, 16, [4, 9], [150, 340], flowers([3, 0, 1]));
  X.fleet.add('row', 328, G.WATER_Y + 0.05, -149, 0.6, C.rose);
  X.fleet.add('buoy', 326, G.WATER_Y + 0.05, -163, 0, 0xe8503a);

  // ---------- Old Orchard ----------
  chunk(({ K, put, fence, post, arc }) => {
    const W0 = SPOT.well;
    put(W0, yawTo(W0, O), (k, c) => well(c), { space: 2 });
    toggle(SPOT.can, yawTo(SPOT.can, O) + 0.6, () => !hasFlag(QUEST.can), brassCan);
    // rows of peach trees, set back so their low crowns stay clear of the camera
    const fruit = (p, s = 1) => { put(p, 0, (k) => Pr.fruitTree(X, k, s), { r: trailDist(...p) < 1.5 ? 0.35 : 0, space: 2, tall: 3 }); };
    [[302, 11.5], [345, 13], [20, 13.5], [150, 12], [195, 11.5], [230, 11.5], [272, 11.8]].forEach(([a, d], i) => fruit(around(O, a, d), 1 + (i % 3) * 0.1));
    for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) {
      const p = [262 + i * 6.5 + j * 3, -98.5 + j * 5.5];
      if (h(p) < 2.5) fruit(p, rnd(0.95, 1.15));
    }
    for (const p of [[258.5, -109], [258.5, -117], [261, -126], [276, -132]]) fruit(p, rnd(0.9, 1.1));
    X.noTrees.push([...O, 15], [272, -100, 12]);
    const lad = around(O, 302, 11.5), lt = around(lad, 122, 1.3);
    put(lt, yawTo(lad, lt), (k) => Pr.ladder(k), { space: 0 });
    const harv = around(O, 322, 5.4);
    put(harv, 0.4, (k) => { Pr.fruitBasket(k); k.push(1, 0, 0.2, 0.3); Pr.fruitCrate(k); k.pop(); k.push(1.05, 0, -0.5, -0.2); Pr.fruitCrate(k); k.pop(); k.push(-0.8, 0, -0.3); Pr.fruitBasket(k); k.pop(); }, { r: 0.9, space: 1.5 });
    const ct = around(O, 8, 5.8);
    put(ct, yawTo(ct, O), (k, c) => { cart(k); c.rect(0.4, 0, 1.5, 0.85); }, { space: 2 });
    for (const [a, d] of [[170, 10.5], [178, 11.5]]) put(around(O, a, d), yawTo(around(O, a, d), O), (k) => Pr.hive(k), { space: 0.8 });
    const vp = [287, -111];
    put(vp, yawTo(vp, O), (k, c) => vegPatch(c, 3.6, 2.6), { space: 3 });
    fence(arc(O, 8.8, 100, 145, 3)); fence(arc(O, 8.8, 330, 405, 5));
    const e = P.on('c_orchard', 283.5, -117.5);
    lanternString(K, post(e.at(3.6), 4.2), post(e.at(-3.6), 4.2), 0.6, 7);
    fence(P.edge('c_orchard', [290, -134], [291, -125], (p) => -(p.w + 0.8)));
  });
  P.scatter(O, 30, [3.5, 14], [0, 360], flowers([1, 0, 6, 5]));
  P.verge('c_orchard', 1.5, [-0.8, 3], () => (P.R() < 0.75 ? ['flowers', rnd(1, 1.4), { tint: pick([1, 0, 6]) }] : ['fern', rnd(0.9, 1.3)]));
  P.verge('c_garden', 1.5, [0.5, 6], () => ['flowers', rnd(1, 1.4), { tint: pick([1, 0, 3]) }], { skip: (x, z) => z < -140 });

  // ---------- Gullwatch Shore ----------
  chunk(({ K, put, seat, post, sign }) => {
    const L0 = SPOT.lookout, ry = yawTo(L0, S);
    let deck;
    put(L0, ry, (k) => { deck = Pr.lookout(X, k); }, { r: 2.2, space: 3.5, y: h(L0), tall: 8 });
    for (let i = 0; i < 6; i++) { const q = around(L0, i * 60, 2.3); X.rocks.add(q[0], h(q) - 0.2, q[1], 0.9, 0.6, 0.8, { moss: 0.2, col: 0xb4aca0 }); }
    const b1 = around(S, 20, 7.6); pennants(X, K, [deck.x, deck.y + 2.4, deck.z], post(b1, 4.4), 0.6, 10);
    const bs = around(S, 350, 6.4);
    put(bs, yawTo(bs, [380, -236]), (k) => Pr.beachSet(k, C.blue), { r: 0.9, space: 2 });
    const bs2 = around(S, 112, 7.2);
    put(bs2, yawTo(bs2, [385, -222]), (k) => Pr.beachSet(k, C.gold), { r: 0.9, space: 2 });
    put(around(S, 95, 5.4), 1.3, (k) => Pr.towel(k, C.aqua), { space: 1.2, y: P.high(around(S, 95, 5.4), 0.8) });
    seat(around(S, 280, 6.8), around(S, 90, 10));
    for (const [a, d, ht] of [[35, 10.5, 1.5], [42, 12, 1.1], [88, 11, 1.6], [100, 12.5, 1.2]]) put(around(S, a, d), 0, (k) => Pr.gullPost(k, ht, a !== 42), { space: 0.6 });
    const t = P.on('c_shore', 344.5, -216.8);
    sign(t.at(-3.4), [['SHORE', t.at(6, 6)]]);
    put(t.at(3.4), t.yaw, (k) => lamp(k, { twin: false }), { r: 0.3 });
  }, 300);
  X.noTrees.push([...around(S, 70, 8), 10]);
  for (const [a, d, s] of [[10, 13, 1.4], [120, 14, 1.6], [75, 16, 1.2]]) { const q = around(S, a, d); X.rocks.add(q[0], -0.8, q[1], s * 1.3, s, s, { moss: 0.15, col: 0xb0a89c }); }
  for (const [a, d] of [[265, 10], [300, 10.5], [200, 11], [185, 12]]) P.add('boulder', ...around(S, a, d), rnd(0.6, 0.9), { space: 1.8 });
  tree('pine', around(S, 320, 13), 1.0); tree('tree', around(S, 250, 14), 1.0);
  P.scatter(S, 10, [5, 12], [240, 380], () => ['pebbles', rnd(1, 1.5), { wet: 0.5 }]);
  P.scatter(S, 4, [8, 12], [240, 380], () => ['rock', rnd(0.6, 1), { wet: 0.5 }]);
  X.fleet.add('row', 378, G.WATER_Y + 0.05, -236, 2.2, C.aqua);
  X.fleet.add('buoy', 376, G.WATER_Y + 0.05, -224, 0, 0xf2b83a);

  // ---------- Blossom Point ----------
  const gate = P.on('c_point', 362, -219.8);
  for (const s of [-1, 1]) {
    for (const [o, f, sc] of [[2.9, 0, 1.5], [3.9, -0.6, 1.7], [5.2, -1.2, 1.4], [3.2, 1.8, 1.3]]) { const q = gate.at(s * o, f); P.add('bush', q[0], q[1], sc, { space: 1 }); }
    const q = gate.at(s * 2.6, -0.9); P.add('flowers', q[0], q[1], 1.4, { tint: 2 });
  }
  // a thread of pink flowers leads in
  P.lines.c_point.forEach((p, i) => {
    if (i % 3 || p.u > 0.72) return;
    const o = (i % 2 ? 1 : -1) * rnd(0.6, 1.7) + Math.sin(i * 0.2) * 0.4;
    P.add('flowers', p.x + p.nx * o, p.z + p.nz * o, rnd(0.9, 1.3), { tint: i % 4 ? 2 : 7 });
  });
  for (const [a, d] of [[128, 6.5], [180, 6.8]]) P.add('flowers', ...around(S, a, d), 1.2, { tint: 2 });
  chunk(({ Cc, put, seat }) => {
    const sh = SPOT.shrine, ry = yawTo(sh, around(Pt, 320, 6));
    put(sh, ry, (k) => Pr.tideShrine(k), { r: 1.7, space: 2.4, y: h(sh) - 0.1, tall: 3 });
    const F0 = frameAt(sh, ry);
    for (const s of [-1, 1]) put(F0(s * 2.8, 0.6), ry, (k) => stoneLantern(k), { r: 0.35, space: 0.7 });
    seat(around(Pt, 255, 5.6), around(Pt, 80, 10), 0xf0e6d8);
    // low sea wall
    const ring = Array.from({ length: 13 }, (_, i) => {
      const a = 20 + i * 7, q = around(Pt, a, 7.2), t = (a * Math.PI) / 180;
      return { x: q[0], z: q[1], tx: Math.cos(t), tz: Math.sin(t), s: i * 0.88 };
    });
    const y = h(around(Pt, 60, 6.5));
    Cc.K.mat(C.stone, 'masonry'); Cc.K.sweep(ring.map((p) => [p.x, y - 0.8, p.z]), [[-0.3, -1], [0.3, -1], [0.3, 1], [-0.3, 1]]);
    balustrade(Cc.K, ring, y + 0.2, { lite: true, h: 0.7, every: 3.5 });
    for (const p of [ring[0], ring[12]]) urn(Cc.K, p.x, y + 1.06, p.z, 0.7, BLOOM[0]);
    P.hold(ring.map((p) => [p.x, p.z]), 1);
  });
  tree('blossom', around(Pt, 270, 9.5), 1.3, 3); tree('blossom', around(Pt, 225, 10), 1.1); tree('blossom', around(Pt, 5, 10.5), 0.95);
  tree('blossom', [358.5, -212], 1.0);
  X.trees.push(['blossom', ...Pt, 1.3], ['blossom', ...around(Pt, 120, 3), 1]);
  X.noTrees.push([...around(Pt, 110, 8), 8]);
  for (const [a, d, s] of [[150, 10, 1.3], [175, 11, 1.0], [120, 11, 1.5], [60, 11, 1.1]]) { const q = around(Pt, a, d); X.rocks.add(q[0], -0.9, q[1], s * 1.4, s * 0.9, s, { moss: 0.3, col: 0xb4aca4 }); }
  P.scatter(Pt, 22, [3, 9], [160, 380], flowers([2, 7, 0], 1.2));
  X.fleet.add('gondola', 388, G.WATER_Y + 0.05, -196, 0.3, C.rose, 1, [5, 0.8]);
}
