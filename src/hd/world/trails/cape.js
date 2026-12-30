// Hand-placed scenery for the side trails in src/explore/areas/cape.js.
// ctx is the region context described in ../index.js, plus ctx.trails, ctx.finds and ctx.folk of this set.
import * as THREE from 'three';
import { around } from '../../../explore/areas/cerulean.js';
import { SPOT, QUEST } from '../../../explore/areas/cape.js';
import { trailDist } from '../../../explore/trails.js';
import { barrel, crate, bench, routeLantern, signpost, woodpile, railFence } from '../../town/props.js';
import { HP, capeMesh, gold, glow } from '../regions/cape/kit.js';
import { rail, terrace } from '../regions/cape/coast.js';
import { rowboat, jetty, buoy } from '../regions/cape/boats.js';
import { crag } from '../regions/cape/river.js';
import { makeFire, makeSmoke, makeGlows } from '../regions/pewter/fx.js';
import { placer, yawTo, frameAt, armTo, hasFlag } from './cerulean/place.js';
import { netRack, castRod, bucket, stool, gullPost, gull } from './cerulean/props.js';
import * as Pr from './cape/props.js';

const { meadow: M, cove: V, shrine: H, camp: Cp, bluff: Bl } = SPOT;

/** Runs before the region's own scenery, so landmarks placed here keep their space. */
export function reserve(ctx) {}

/** Runs after the region's own scenery and before the generic edge dressing. */
export function build(ctx) {}

const arc = (c, r, a0, a1, n = Math.ceil(Math.abs(a1 - a0) / 15)) => Array.from({ length: n + 1 }, (_, i) => around(c, a0 + ((a1 - a0) * i) / n, r));

/** Called from regions/cape.js before its woods are scattered, so these props share the region's batches. */
export function buildTrails(B, fleet) {
  const { ctx, G } = B, P = placer('cape', ctx), { rnd, pick } = P, h = (p) => B.h(p[0], p[1]);
  const glows = [];
  const halo = (p, y, r, c, motes = 0) => glows.push({ x: p[0], y: h(p) + y, z: p[1], r, c, motes });
  const flowers = (tints, s = 1.2) => () => ['flowers', s * rnd(0.85, 1.2), { tint: pick(tints) }];
  const tree = (kind, p, s = 1, space = 2.6) => P.add(kind, p[0], p[1], s, { space, solid: trailDist(p[0], p[1]) < 1.5 ? 0.5 : 0 });
  const keepOpen = (c, r) => B.take(c[0], c[1], r);
  const sign = (p, arms) => { ctx.site.chunk(p[0], h(p), p[1], 0, (c) => signpost(c, arms.map(([t, to]) => [t, armTo(p, to)])), 200); B.circ(p[0], p[1], 0.2); keepOpen(p, 1.2); };
  const stone = (p, r, ht, o = {}) => { const y = h(p); B.rocks.block(p[0], p[1], y - Math.max(0.6, ht * 0.3), y + ht, r, { ground: y, moss: 0.5, ...o }); keepOpen(p, r); };
  const lantern = (p, s = 0.9) => { B.works.lantern(p[0], h(p) - 0.05, p[1], s); B.circ(p[0], p[1], 0.45 * s); keepOpen(p, 0.9); };
  const fx = (m, c, r = 10) => B.object(m, 160, new THREE.Sphere(new THREE.Vector3(c[0], h(c) + 2, c[1]), r));

  const chunk = (fn, far = 220) => B.chunk((K) => {
    const put = (p, ry, f, { r = 0, space = Math.max(r, 0.5), y = h(p), tall = 0, box } = {}) => {
      K.push(p[0], y, p[1], ry); const out = f(K, B.town(K, p[0], y, p[1], ry)); K.pop();
      if (r) B.circ(p[0], p[1], r, tall);
      if (box) { B.rect(p[0], p[1], box[0], box[1], ry, tall); B.mow(p[0], p[1], box[0], box[1], ry, 0.2); }
      if (space) keepOpen(p, space);
      if (r > 0.5) B.mow(p[0], p[1], r * 0.8, r * 0.8, 0, 0.2);
      return out;
    };
    const seat = (p, to, col = 0x3f8a9a) => { const ry = yawTo(p, to); put(p, ry, (k) => bench(k, col), { space: 1.2 }); B.rect(p[0], p[1], 1, 0.35, ry); };
    const mast = (p, ht, kind) => {
      const top = put(p, 0, (k) => Pr.mast(k, ht), { r: 0.25, space: 0.8 });
      if (kind === 'sock') B.banners.sock([top[0] + 0.2, top[1], top[2] + 0.15], 2.4, 0.36);
      else if (kind) B.banners.pennant(kind, top, 2.6, 0.8, 0.4);
      return [top[0], top[1] - 1.1, top[2]];
    };
    const fence = (pts, style) => { if (style) rail(B, K, pts, style); else railFence(B.town(K), pts); P.hold(pts, 0.9); };
    const lamp = (p, to) => put(p, armTo(p, to), (k) => routeLantern(k), { r: 0.25, space: 0.8 });
    const stones = (pts, col = 0xd8c8ac) => {
      for (let i = 0; i < pts.length - 1; i++) {
        const [x0, z0] = pts[i], [x1, z1] = pts[i + 1], n = Math.max(1, Math.round(Math.hypot(x1 - x0, z1 - z0) / 1.1));
        for (let k = 0; k < n; k++) {
          const x = x0 + ((x1 - x0) * k) / n + rnd(-0.15, 0.15), z = z0 + ((z1 - z0) * k) / n + rnd(-0.15, 0.15);
          K.mat(K.vary(col, 0.08), 'stone'); K.push(x, B.h(x, z), z, rnd(0, 3), 0, 0, [1.3, 1, 1]);
          K.lathe(0, -0.12, 0, [[0.45, 0, 0.8], [0.45, 0.15], [0.38, 0.19], [0, 0.19]], 7); K.pop();
          B.mow(x, z, 0.4, 0.4, 0, 0.1); B.take(x, z, 0.6);
        }
      }
    };
    fn({ K, put, seat, mast, fence, lamp, stones });
  }, { far, reflect: false });

  // ---------- Kitewind Loop: entrances ----------
  chunk(({ mast, fence, lamp }) => {
    const a = P.on('r25_loop', 290.8, -318);
    sign(a.at(-3.6, -1), [['KITE MEADOW', a.at(-12, 6)]]);
    B.banners.bunting(mast(a.at(3.9, 1), 5.6, 'f1'), mast(a.at(-3.9, 1.5), 5.6, 'f2'), 0.6, 12);
    const b = P.on('r25_loop', 320.6, -325.5);
    sign(b.at(-3.6, 1.5), [['COVE', b.at(-12, -6)]]);
    lamp(b.at(3.6, 0.5), b.c);
    fence(P.edge('r25_loop', [320.7, -327], [320.6, -333], (p) => -(p.w + 0.8)));
    fence(P.edge('r25_loop', [289.5, -322], [287.5, -330], (p) => -(p.w + 1.0)));
    const c = P.on('r25_loop', 307, -350.3); lamp(c.at(-3.6), c.c);
  });

  // ---------- kite meadow ----------
  chunk(({ put, seat, mast, fence }) => {
    const S0 = SPOT.stall, ry = yawTo(S0, M), F0 = frameAt(S0, ry);
    const top = put(S0, ry, (k) => Pr.kiteStall(k), { box: [1.7, 0.9], space: 2.8, tall: 3 });
    B.banners.pennant('f3', top, 2.4, 0.8, 0.4);
    B.banners.kite('kite', top, 13, 8, 1.7, 3);
    put(F0(-2.9, -0.6), ry + 0.3, (k) => { crate(k, 0.8); k.push(0, 0.8, 0, 0.4); crate(k, 0.55); k.pop(); }, { r: 0.55, space: 0.8 });
    // Pip's kite, tethered beside him
    const kid = around(M, 196, 5.6);
    B.banners.kite('kite2', put(kid, 0, Pr.stake, { r: 0.1 }), 11, 9, 1.5, -2);
    // picnic on the east side
    const pc = around(M, 78, 6.2), pry = yawTo(pc, M) + 0.5;
    put(pc, pry, (k, c) => { Pr.picnic(k, c.gy); c.circ(0.9, 0.6, 0.15); c.mow(0, 0, 1.3, 1.1); }, { space: 1.8 });
    B.banners.kite('kite', put(around(M, 92, 8.6), 0, Pr.stake), 15, 12, 2.0, -5);
    seat(around(M, 138, 7.4), M, 0xe0a040);
    seat(around(M, 338, 7.6), M, 0xd86048);
    // bunting ring
    const m1 = mast(around(M, 268, 9.2), 5.8, 'sock'), m2 = mast(around(M, 352, 9.2), 5.8, 'f2'), m3 = mast(around(M, 70, 9.4), 5.8, 'f1'), m4 = mast(around(M, 130, 9.4), 5.8, 'f3');
    B.banners.bunting(m1, m2, 0.8, 16); B.banners.bunting(m3, m4, 0.7, 12);
    fence(arc(M, 9.3, 72, 128, 4), 'white');
    // pinwheels in the grass
    let i = 0;
    for (const [a, d] of [[150, 6.5], [155, 7.8], [190, 8], [225, 8.6], [255, 8.4], [325, 7.5], [330, 9], [5, 7], [10, 8.5], [65, 7.5], [122, 8.2], [200, 7.4]]) {
      const q = around(M, a, d); put(q, 2.2 + rnd(-0.4, 0.4), (k) => Pr.pinwheel(k, i++, rnd(1.1, 1.7)), { space: 0.3 });
    }
    // a fallen kite by the bush
    put(around(M, 112, 8.8), 0.8, (k) => { k.push(0, 0.12, 0, 0, -1.45); Pr.kiteShape(k, 0.7, 0xb46ad8, 0xf6c445, 0.8); k.pop(); }, { space: 1 });
  }, 260);
  keepOpen(around(M, 80, 12), 7); keepOpen(around(M, 0, 12), 6);
  tree('tree', around(M, 245, 13.5), 1.15); tree('birch', around(M, 215, 13), 1.0); tree('blossom', around(M, 140, 13.5), 1.0);
  P.scatter(M, 30, [5, 10.5], [0, 360], flowers([1, 0, 5, 3, 6], 1.1));
  P.scatter(M, 30, [9.5, 16], [0, 360], flowers([1, 0, 3, 5], 1.4));
  P.verge('r25_loop', 2, [-0.6, 4], (k, s) => ['flowers', rnd(1, 1.4), { tint: [1, 0, 3, 5][Math.floor(k / 5 + s + 1) % 4] }], { skip: (x, z) => z > -316 || x > 310 });

  // ---------- cove ----------
  chunk(({ K, put, seat, mast }) => {
    const T0 = SPOT.tide;
    put(T0, yawTo(T0, V), (k) => Pr.carvedStone(k, ['wave'], 0x9aa4a8), { r: 0.8, space: 1.6 });
    halo(T0, 1.1, 1.6, [0.02, 0.07, 0.14], 6);
    // jetty out into the bay
    const j0 = around(V, 75, 6.6), jry = yawTo(V, j0), jy = -0.3;
    const j = jetty(B, K, j0[0], j0[1], jry, 11, jy);
    K.push(j0[0], jy, j0[1], jry);
    K.mat(0xb07c4c, 'wood'); K.box(0, -0.35, -0.25, 2.2, 0.4, 0.5, { b: 0.02 });
    gull(K, 1.3, 0.9, 11 / 4 * 2, 1.2, 1.2); K.pop();
    const [bx, bz] = j(2.8, 7.5); fleet.moor(bx, bz, jry + 0.12, (k) => rowboat(k, 0x2f8a8a));
    const [cx, cz] = j(-2.9, 9); fleet.moor(cx, cz, jry - 0.2, (k) => rowboat(k, 0xe8a030));
    // beached rowboat
    const bt = around(V, 138, 8.4);
    put(bt, yawTo(V, bt) + 1.2, (k) => { k.push(0, 0.3, 0, 0, 0.05, 0.22); rowboat(k, 0xd8483a); k.pop(); }, { box: [0.75, 1.8], space: 2.2 });
    // fishing gear
    const g = around(V, 48, 6.3);
    put(g, yawTo(V, g), (k) => { castRod(k); k.push(0.9, 0, -0.4); stool(k); k.pop(); k.push(-0.7, 0, -0.5); bucket(k, 0xe8503a); k.pop(); }, { r: 0.5, space: 1.2 });
    const pots = around(V, 100, 6.6);
    put(pots, 0.6, (k) => { Pr.lobsterPot(k); k.push(0.1, 0.5, 0, 0.3); Pr.lobsterPot(k); k.pop(); k.push(0.2, 0, 0.9, -0.4); Pr.lobsterPot(k); k.pop(); k.push(-0.9, 0, 0.3); Pr.ropeCoil(k); k.pop(); }, { r: 0.7, space: 1.3 });
    const rack = around(V, 268, 8.3);
    put(rack, yawTo(rack, V), (k) => netRack(k, 3.2), { box: [1.6, 0.4], space: 2.2 });
    put(around(V, 195, 8.4), 0.4, (k) => { barrel(k); k.push(0.85, 0, 0.1); barrel(k, 0.9); k.pop(); k.push(0.3, 0, -0.9, 0.4); crate(k, 0.8); k.pop(); }, { r: 0.9, space: 1.5 });
    seat(around(V, 345, 7.6), around(V, 80, 12));
    put(around(V, 34, 9.5), 0.5, (k) => Pr.driftwood(k, 3.2), { space: 1.6 });
    put(around(V, 128, 11), 2.0, (k) => Pr.driftwood(k, 2.6), { space: 1.4 });
    for (const [a, d, ht] of [[58, 11, 1.6], [62, 12.6, 1.2], [98, 11.5, 1.7], [106, 13, 1.3]]) { const q = around(V, a, d); put(q, 0, (k) => gullPost(k, ht, ht > 1.25), { y: Math.max(h(q), B.wy) }); }
    mast(around(V, 245, 9.5), 6, 'sock');
  }, 280);
  keepOpen(around(V, 60, 11), 7);
  crag(B, 338, -351, 2.2, 2.6, { n: 4, moss: 0.3 }).put('bush', 0, 0, 0.9);
  fleet.moor(340, -338, 0, (k) => buoy(k, 0xf2b83a), { amp: 0.1, r: 1 });
  for (const [a, d, r, ht] of [[28, 12, 1.3, 1.4], [40, 11.5, 0.9, 0.8], [120, 13.5, 1.4, 1.2]]) stone(around(V, a, d), r, ht, { moss: 0.2 });
  tree('pine', around(V, 230, 12.5), 1.05); tree('birch', around(V, 280, 12), 0.95);
  P.scatter(V, 14, [4, 12], [180, 380], (i) => (i % 3 ? ['flowers', rnd(1, 1.3), { tint: pick([0, 3, 1]), wet: 2 }] : ['pebbles', rnd(1, 1.5), { wet: 0.3 }]));
  P.verge('r25_loop', 2, [-0.5, 4], () => (P.R() < 0.6 ? ['flowers', rnd(1, 1.3), { tint: pick([0, 3, 1]) }] : ['pebbles', 1.2]), { skip: (x) => x < 312 });

  // ---------- fork ----------
  sign([265.6, -350.6], [['SHRINE', [256, -345]], ['CAMP', [269.5, -358]], ['MEADOW', M]]);

  // ---------- Lantern Shrine ----------
  chunk(({ K, put, seat, fence, stones }) => {
    const A0 = SPOT.altar, C0 = SPOT.chest, ry = yawTo(A0, H), F0 = frameAt(A0, ry), ay = h(H) + 0.15;
    B.works.at(A0[0], ay, A0[1], ry, Pr.shrine);
    B.rect(A0[0], A0[1], 2.7, 2.3, ry, 6); B.mow(A0[0], A0[1], 3, 2.6, ry); keepOpen(A0, 4.5);
    const [sx, sz] = F0(0, 2.8); B.rect(sx, sz, 1.3, 0.6, ry);
    // paved court with the sealed chest
    const court = around(H, 235, 2.6);
    terrace(B, K, court[0], court[1], 4.2, [[0.05, 1.2, 8, [0xc8604a, 0xe8d8c0]], [1.2, 3.3, 16], [3.3, 3.6, 28, [0xb04a3a]], [3.6, 4.2, 24]]);
    keepOpen(court, 4.4);
    const cy = h(C0) + 0.06;
    put(C0, ry, Pr.chest, { box: [0.95, 0.7], y: cy, space: 1.4 });
    const lidK = B.kit(); Pr.chestLid(lidK);
    const lid = new THREE.Group(), hinge = capeMesh(lidK);
    hinge.position.set(0, 0.98, -0.4); lid.add(hinge); lid.position.set(C0[0], cy, C0[1]); lid.rotation.y = ry;
    fx(lid, C0, 2);
    const swing = () => { hinge.rotation.x = hasFlag(QUEST.open) ? -1.75 : 0; };
    swing(); B.anim(swing);
    for (const s of [-1, 1]) lantern(F0(s * 3.0, 3.6), 0.95);
    // gate over the entrance
    const g = P.on('r25_west', ...around(H, 47, 8.6)), hw = 3.0;
    B.works.at(g.x, h(g.c), g.z, g.yaw, (k) => Pr.gate(k, hw, 4.9));
    for (const s of [-1, 1]) { const q = g.at(s * hw); B.circ(q[0], q[1], 0.4, 5); keepOpen(q, 1.2); lantern(g.at(s * 3.6, -2.6), 0.8); }
    stones([g.at(0, 1.5), around(H, 47, 1.5)], 0xdccdb0);
    // lantern strings across the court
    const pole = (a) => { const q = around(H, a, 8.4); let t; B.works.at(q[0], h(q), q[1], 0, (k) => { t = Pr.lanternPole(k, 4.8); }); B.circ(q[0], q[1], 0.25); keepOpen(q, 0.8); return t; };
    const p1 = pole(110), p2 = pole(195), p3 = pole(278), p4 = pole(345);
    Pr.lanternLine(B.works.K, p1, p2, 0.7, 9); Pr.lanternLine(B.works.K, p3, p4, 0.7, 8); Pr.lanternLine(B.works.K, p2, p3, 0.5, 9);
    const pr = around(H, 310, 7.4), pry = yawTo(pr, H);
    B.works.at(pr[0], h(pr), pr[1], pry, Pr.plaqueRack); B.rect(pr[0], pr[1], 1.2, 0.25, pry); keepOpen(pr, 1.6);
    seat(around(H, 125, 7.0), A0, 0xb8402e);
    fence(arc(H, 8.8, 80, 108, 2), 'lacquer'); fence(arc(H, 8.8, 348, 376, 2), 'lacquer');
    // lanterns along the approach
    for (const [x, z, s] of [[264, -346.8, 1], [257, -345.2, -1]]) { const t = P.on('r25_west', x, z); lantern(t.at(s * 3.7), 0.8); }
  }, 300);
  for (const [a, d, s] of [[200, 13, 1.35], [272, 13, 1.3], [235, 15.5, 1.5], [150, 12.5, 1.05], [320, 12.5, 1.1], [100, 12, 0.95]]) tree('blossom', around(H, a, d), s);
  tree('blossom', [262, -340], 1.0); tree('blossom', [273, -339.5], 0.9);
  P.scatter(H, 22, [5.5, 12], [0, 360], flowers([2, 7, 0], 1.25));
  P.scatter(H, 8, [9, 12], [80, 380], () => ['bush', rnd(0.9, 1.3)], 1);
  P.verge('r25_west', 1.5, [-0.8, 3], () => ['flowers', rnd(1, 1.4), { tint: pick([2, 7, 0]) }]);

  // ---------- Ember Hollow ----------
  chunk(({ put, fence, lamp }) => {
    const F0 = SPOT.fire, fy = h(F0);
    put(F0, 0.4, Pr.campfire, { r: 1.0, space: 1.8 });
    B.mow(F0[0], F0[1], 2.6, 2.6, 0, 0.3);
    fx(makeFire([{ x: F0[0], y: fy + 0.15, z: F0[1], s: 1.15 }]), F0, 4);
    fx(makeSmoke([{ x: F0[0], y: fy + 2.2, z: F0[1] }]), F0, 10);
    for (const a of [40, 110, 185]) { const q = around(F0, a, 2.3); put(q, yawTo(q, F0), (k) => Pr.logSeat(k, 1.7), { box: [0.85, 0.25], space: 0.9 }); }
    const tent = (p, col, trim, w, l, ht) => put(p, yawTo(p, F0), (k) => Pr.tent(k, col, trim, w, l, ht), { box: [w / 2, l / 2], space: 2.6, tall: 2.5 });
    tent(SPOT.tent, 0xe8d8b0, 0xd8603a, 3.2, 3.6, 2.7);
    tent(around(Cp, 350, 8.2), 0x7aa860, 0xf0e0b0, 2.6, 3.0, 2.2);
    tent(around(Cp, 255, 8.4), 0x5a90c0, 0xf6c445, 2.6, 3.0, 2.2);
    const E0 = SPOT.ember;
    put(E0, yawTo(E0, Cp), (k) => Pr.carvedStone(k, ['star', 'moon'], 0x8a827c), { r: 0.8, space: 1.6 });
    halo(E0, 1.2, 1.8, [0.14, 0.08, 0.02], 6);
    const tb = around(Cp, 28, 6.4);
    put(tb, yawTo(tb, Cp), (k) => { Pr.campTable(k); k.push(-1.4, 0, 0.2, 0.5); Pr.pack(k, 0xc85a3a); k.pop(); }, { box: [0.9, 0.45], space: 1.5 });
    const wp = around(Cp, 328, 9.4); put(wp, yawTo(wp, Cp), (k) => woodpile(k, 2), { box: [1, 0.4], space: 1.4 });
    const sp = around(Cp, 280, 9.2); put(sp, yawTo(sp, Cp), Pr.supplies, { r: 0.9, space: 1.4 });
    const e = P.on('r25_north', 266.5, -363);
    lamp(e.at(3.3), e.c); lamp(e.at(-3.3, 0.8), e.c);
    fence(arc(Cp, 8.8, 160, 190, 2)); fence(arc(Cp, 8.8, 80, 104, 2));
    const t = P.on('r25_north', 269.3, -351.5); lamp(t.at(3.4), t.c);
  });
  for (const [a, d, s] of [[290, 15, 1.4], [340, 15, 1.3], [20, 14, 1.2], [255, 15, 1.3], [220, 13.5, 1.2], [90, 13, 1.1], [170, 13, 1.0]]) tree(a % 40 ? 'pine' : 'tree', around(Cp, a, d), s);
  for (const [a, d, r, ht] of [[195, 11, 1.8, 2.4], [215, 11.5, 1.4, 1.6], [50, 11.5, 1.6, 1.8]]) stone(around(Cp, a, d), r, ht, { moss: 0.7 });
  P.add('log', ...around(Cp, 175, 10.5), 1.1, { space: 2 }); P.add('stump', ...around(Cp, 98, 7.2), 1.0, { space: 1, solid: 0.5 });
  P.scatter(Cp, 22, [6, 13], [0, 360], (i) => (i % 4 ? ['fern', rnd(0.9, 1.4)] : ['mushroom', rnd(0.8, 1.2)]));
  P.verge('r25_north', 1.5, [-0.5, 4], (k) => (k % 5 ? ['fern', rnd(0.9, 1.4)] : ['mushroom', rnd(0.8, 1.2)]));
  P.verge('r25_north', 5, [3, 7], () => ['pine', rnd(1, 1.4)], { m: 2.2 });

  // ---------- Starwatch Bluff ----------
  const violet = [0.07, 0.04, 0.16];
  {
    // two leaning rocks hide the way in
    const g = P.on('r25_bluff', 300.2, -356.6);
    for (const s of [-1, 1]) {
      const q = g.at(s * 3.9), ht = 4.8 + s * 0.4;
      stone(q, 1.5, ht, { kind: 'tall', tilt: 0.03, ry: g.yaw, lean: -s * 0.24, moss: 0.6 });
      B.circ(q[0], q[1], 1.5, 5);
      stone(g.at(s * 6.2, -0.8), 1.8, 2.6, { moss: 0.6 }); stone(g.at(s * 8.4, -1.6), 1.5, 1.6, { moss: 0.6 });
      stone(g.at(s * 3.9, 2.6), 1.4, 2.4, { moss: 0.6 });
      for (let i = 0; i < 3; i++) { const f = g.at(s * rnd(2.2, 3.0), -1.6 - i * 0.7); P.add('flowers', f[0], f[1], rnd(1.1, 1.4), { tint: 4 }); }
      const b = g.at(s * 5.0, -2.6); P.add('bush', b[0], b[1], 1.4, { space: 1 });
    }
    // a thin thread of purple flowers
    P.lines.r25_bluff.forEach((p, i) => {
      if (i % 5 || p.u < 0.12 || p.u > 0.85) return;
      const o = ((i / 5) % 2 ? 1 : -1) * rnd(1.0, 1.9);
      P.add(i % 15 ? 'flowers' : 'glowshroom', p.x + p.nx * o, p.z + p.nz * o, rnd(0.9, 1.3), { tint: 4 });
    });
  }
  chunk(({ K, put, seat, stones }) => {
    const R0 = 5.6;
    terrace(B, K, Bl[0], Bl[1], R0, [[0.05, 3.4, 16, [0x5a6488, 0x66709a]], [3.4, 3.8, 32, [0xc8a860]], [3.8, R0, 28, [0xa8a8b8, 0x9898ac, 0xb4b4c4]]]);
    keepOpen(Bl, R0 + 0.5);
    const y = h(Bl) + 0.09;
    K.push(Bl[0], y, Bl[1], 0, -HP);
    gold(K); Pr.star(K, 0, 0, 0, 2.6, 0.015, 8, 0.4);
    glow(K, 0x6a58c8); Pr.star(K, 0, 0, 0.01, 1.7, 0.015, 8, 0.45);
    gold(K); Pr.moon(K, 0, 0, 0.02, 0.55, 0.015);
    K.pop();
    const S0 = SPOT.scope;
    put(S0, yawTo(Bl, S0), (k) => { k.push(0, 0, 0, 0, 0, 0, 1.35); Pr.starScope(k); k.pop(); }, { r: 1.0, y: h(S0) + 0.08, space: 1.4 });
    const A0 = around(Bl, 140, 7.6);
    put(A0, 0.6, Pr.armillary, { r: 0.85, space: 1.6, tall: 4 });
    halo(A0, 2.9, 2.2, [0.12, 0.08, 0.02], 8);
    const tb = around(Bl, 55, 5.0);
    put(tb, yawTo(tb, Bl), (k) => {
      Pr.campTable(k, 0x2c3a78);
      glow(k, 0xc8b060); for (let i = 0; i < 9; i++) k.ball(-0.2 + k.rnd(-0.4, 0.4), 0.865, k.rnd(-0.25, 0.25), 0.025, 0.01, 0.025, 5, 3);
    }, { box: [0.9, 0.45], y: h(tb) + 0.08, space: 1.3 });
    seat(around(Bl, 325, 5.0), around(Bl, 140, 10), 0x5a6aa8);
    // ring of standing stones, open toward the sea
    for (const [a, ht] of [[300, 3.0], [335, 2.4], [5, 3.4], [40, 2.6], [68, 3.0], [240, 3.0], [212, 2.3]]) {
      const q = around(Bl, a, 8.6); put(q, yawTo(q, Bl), (k) => Pr.menhir(k, ht, 0.6 + (ht - 2.3) * 0.15), { r: 0.7, space: 1.3, tall: 3 });
      halo(around(Bl, a, 8.1), ht * 0.62, 1.0, violet);
    }
    for (const [a, d, s] of [[318, 8.2, 1.3], [352, 9.4, 1.6], [25, 9.5, 1.2], [226, 8.4, 1.2], [112, 8.4, 1.0], [195, 8.8, 0.9]]) {
      const q = around(Bl, a, d); put(q, 0, (k) => Pr.shards(k, s), { r: 0.4, space: 1 }); halo(q, 0.7 * s, 1.6 * s, violet, 5);
    }
    for (const s of [-1, 1]) { const g = P.on('r25_bluff', 327.5, -371), q = g.at(s * 3.0); put(q, armTo(q, g.c), Pr.starLamp, { r: 0.2, space: 0.8 }); }
    stones(P.edge('r25_bluff', [318, -370], [329.5, -371], 0, 3), 0xa8a8b8);
    // Pip's lost kite, snagged by the stones
    put(around(Bl, 318, 9.6), yawTo(around(Bl, 318, 9.6), Bl), (k) => { k.push(0, 1.0, 0.4, 0, -0.35, 0.3); Pr.kiteShape(k, 0.8, 0xe8503a, 0xf6c445, 0.6); k.pop(); }, { space: 0.8 });
  }, 260);
  // keep the view over the bay open
  for (const [a, d, r] of [[150, 12, 7], [110, 13, 7], [185, 12, 6], [90, 14, 6]]) keepOpen(around(Bl, a, d), r);
  for (const [a, d, s] of [[320, 14, 1.2], [0, 14, 1.3], [50, 14, 1.1], [225, 13, 1.0]]) tree('blossom', around(Bl, a, d), s);
  for (const [a, d, r, ht] of [[20, 11.5, 2, 2.6], [340, 11.5, 1.8, 2], [80, 11, 1.5, 1.5]]) stone(around(Bl, a, d), r, ht, { moss: 0.5 });
  P.scatter(Bl, 24, [6.6, 12], [0, 360], (i) => (i % 5 ? ['flowers', rnd(1, 1.4), { tint: pick([4, 4, 3, 0]) }] : ['glowshroom', rnd(0.9, 1.3)]));
  P.verge('r25_bluff', 3, [0.6, 4], () => ['flowers', rnd(1, 1.3), { tint: 4 }]);

  // groves between the trails
  for (const [c, r, n, kinds] of [[[256, -356], 5, 3, ['pine', 'tree']], [[284, -362], 6, 4, ['pine', 'tree', 'birch']], [[312, -360], 4, 2, ['pine', 'tree']], [[303, -338], 5, 2, ['birch', 'tree']], [[262, -334], 4, 1, ['blossom']]]) {
    P.scatter(c, n, [0, r], [0, 360], () => [pick(kinds), rnd(0.95, 1.35)], 2.4);
  }

  fx(makeGlows(glows), [290, -355], 70);
}
