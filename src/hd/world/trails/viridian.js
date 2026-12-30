import { rng, smooth, noise } from '../../../core.js';
import { SITES, around } from '../../../explore/areas/viridian.js';
import { TRAIL_SPOTS, trailDist, trailGrass, alongTrail } from '../../../explore/trails.js';
import * as P from '../../town/props.js';
import * as Q from '../regions/viridian/props.js';
import { TAU, HP, QK, face, qn } from '../regions/viridian/util.js';
import { jetty } from '../regions/viridian/routes.js';
import { fountainWater } from '../regions/viridian/fx.js';
import * as S from './viridian/props.js';

// Hand-placed scenery for the side trails in src/explore/areas/viridian.js.

const pending = new WeakMap();

/** Runs before the region's own scenery. The region calls back with its shared batches through `dressTrails`. */
export function reserve(ctx) {
  pending.set(ctx.site, ctx);
  // keep the region's own scatter off the ground the set pieces will use
  for (const [x, z, r] of Object.values(SITES)) ctx.take(x, z, r + 1.5);
}

/** Called by regions/viridian.js between its built places and its woods, so trails share foliage, paving and fire. */
export function dressTrails(V) {
  const ctx = pending.get(V.site);
  if (!ctx) return;
  pending.delete(V.site);
  const T = makeTools(V, ctx);
  meadow(T); landing(T); tower(T); hollow(T); camp(T); verges(T);
}

function makeTools(V, ctx) {
  const { G, F } = V, R = rng(2207), mine = [];
  const T = {
    V, G, F, R, fol: V.fol, h: V.h,
    trail: (id) => ctx.trails.find((t) => t.id === 'viridian_' + id),
    rnd: (a, b) => a + (b - a) * R(),
    pick: (l) => l[Math.floor(R() * l.length)],
    add: (k, x, z, s = 1, o = {}) => ctx.add(k, x, z, s, { r: R() * TAU, ...o }),
    take(x, z, r) { mine.push([x, z, r]); ctx.take(x, z, r); },
    /** True when nothing placed here and no find or NPC is within r. */
    free: (x, z, r = 0.5) => !mine.some(([a, b, q]) => Math.hypot(a - x, b - z) < q + r) && !TRAIL_SPOTS.some(([a, b, q]) => Math.hypot(a - x, b - z) < q + r),
    /** One merged mesh per place; coordinates inside are world x/z. */
    chunk: (fn, far = 180) => V.site.chunk(0, 0, 0, 0, fn, far),
    /** Place a prop. o: { r } circle or { box: [hw, hd] } collider, space, tall, y, s (scale of the mesh). */
    put(C, [x, z], ry, fn, o = {}) {
      C.put(x, z, ry, (c) => {
        if (o.s) { c.K.push(0, 0, 0, 0, 0, 0, o.s); c.W.push(0, 0, 0, 0, 0, 0, o.s); }
        fn(c.K, c);
        if (o.s) { c.K.pop(); c.W.pop(); }
        if (o.box) { c.rect(0, o.oz || 0, o.box[0], o.box[1], 0, o.tall || 0); c.mow(0, o.oz || 0, o.box[0], o.box[1], 0, 0.2); }
        else if (o.r) { c.circ(0, 0, o.r, o.tall || 0); c.mow(0, 0, o.r * 0.8, o.r * 0.8, 0, 0.2); }
      }, o.y);
      T.take(x, z, o.space ?? (o.box ? Math.max(...o.box) : o.r || 0.5));
    },
    /** Helpers bound to one clearing. */
    site(id) {
      const [x, z, , b] = SITES[id];
      const at = (deg, d) => around(id, deg, d);
      return {
        x, z, at,
        /** Yaw that faces the centre from `deg`. */
        face: (deg) => face(...at(deg, 5), x, z),
        /** World angle of a relative bearing. */
        ang: (deg) => ((b + deg) * Math.PI) / 180,
      };
    },
    dirt(x, z, r) {
      V.spur([x - r - 1, z - r - 1, x + r + 1, z + r + 1], (X, Z) => Math.hypot(X - x, Z - z) - r + (noise(X * 0.4, Z * 0.4) - 0.5) * 1.6);
    },
    sand(x, z, r) {
      V.paint([x - r - 1, z - r - 1, x + r + 1, z + r + 1], (X, Z, k) => {
        const w = smooth(r, r - 2, Math.hypot(X - x, Z - z) + (noise(X * 0.35, Z * 0.35) - 0.5) * 2); if (w <= 0) return;
        F.A[k + 1] = Math.max(F.A[k + 1], Math.round(w * 255)); F.B[k] = Math.round(F.B[k] * (1 - smooth(0.1, 0.5, w)));
      });
    },
    /** Scatter soft planting in a ring sector. */
    scatter(s, n, a0, a1, [d0, d1], fn, gap = 0.5) {
      for (let i = 0; i < n; i++) {
        const [x, z] = s.at(T.rnd(a0, a1), T.rnd(d0, d1));
        if (!T.free(x, z, gap) || G.waterDist(x, z) < 1 || trailGrass(x, z, 1.1) || G.pathDist(x, z) < 0.6 || V.spurDist(x, z) < 0.3) continue;
        fn(x, z, i);
      }
    },
    /** A solid tree or boulder; collides only where the player can reach it. */
    solid(k, [x, z], s, r, { keep = r + 1.2, ...o } = {}) {
      T.add(k, x, z, s, { ...(G.edgeDist(x, z) < r + 0.5 ? { solid: r } : {}), ...o });
      T.take(x, z, keep);
    },
    fence(C, pts, kind = 'rail') {
      if (kind === 'picket') P.picketFence(C, pts); else P.railFence(C, pts);
      for (const [x, z] of pts) T.take(x, z, 0.8);
      for (let i = 0; i < pts.length - 1; i++) T.take((pts[i][0] + pts[i + 1][0]) / 2, (pts[i][1] + pts[i + 1][1]) / 2, 1.2);
    },
    lantern(C, [x, z], tx, tz) { T.put(C, [x, z], face(x, z, tx, tz) - HP, (K) => P.routeLantern(K), { r: 0.25, space: 0.7 }); },
  };
  return T;
}

// ---------------- Honeybell Meadow ----------------
function meadow(T) {
  const s = T.site('meadow'), { V, fol } = T, gold = [0xffc93a, 0xfff0a0, 0xff9a3a];
  T.dirt(s.x, s.z, 2.6);
  V.spurLine([s.x, s.z], s.at(0, 5.5), 1.0);
  T.chunk((C) => {
    // the lane out of town
    V.spurLine([16.5, 0.8], [21, 2.1], 1.0);
    const ax = 36.5, az = 2.25;
    C.put(ax, az, HP + 0.08, (c) => {
      const path = Q.trellis(c.K, 2.7, 2.4);
      fol.wrap(path.map((p) => c.K.world(...p).toArray()), 0.34, { bloom: gold, nb: 0.22 });
      for (const q of [-1, 1]) c.circ(q * 2.7, 0, 0.2);
    });
    for (const q of [-1, 1]) T.take(ax, az + q * 2.7, 0.8);
    T.fence(C, [[31, -0.9], [35.5, -1.1], [40, -1.9]], 'picket');
    T.fence(C, [[36, 5.8], [40.5, 5.3]], 'picket');
    for (let x = 30; x < 42; x += 1.1) for (const q of [-1, 1]) {
      const z = 2.35 + q * T.rnd(2.0, 2.8) - (x - 35) * 0.12;
      if (T.free(x, z, 0.1)) T.add('flowers', x, z, T.rnd(0.9, 1.2), { tint: T.pick([1, 6, 1, 4]) });
    }

    // bee house
    const home = s.at(0, 8), ry = s.face(0);
    T.put(C, home, ry, (K, c) => S.beeHouse(c), { s: 1.2, box: [3.6, 1.45], tall: 5, space: 4.2 });
    V.shadeGround(...home, 4, 0.75);
    T.put(C, s.at(30, 5.4), s.face(30) + 0.4, (K) => S.bellPost(K), { r: 0.3, space: 1 });
    T.put(C, s.at(-40, 7), s.face(-40), (K) => S.honeyTable(K), { box: [0.95, 0.45], space: 1.4 });
    T.put(C, s.at(-33, 10.2), 0.3, (K) => { P.barrel(K, 0.9); K.push(0.8, 0, 0.2, 0.4); P.crate(K, 0.7); K.pop(); }, { r: 0.8 });
    // hives in a row on the south side
    [-178, -164, 40, -152].forEach((a, i) => T.put(C, s.at(a, 9), s.face(a), (K) => S.hive(K, [0xfff0c8, 0xcfe6f0, 0xd8ecc0, 0xf6d0c0][i]), { s: 1.2, r: 0.6, space: 1.1 }));
    { const [x, z] = s.at(112, 8.6), arm = (tx, tz) => Math.atan2(-(tz - z), tx - x); T.put(C, [x, z], 0, (K, c) => P.signpost(c, [['WILLOWMERE', arm(62, -10)], ['WATCHTOWER', arm(66, 10)]]), { r: 0.25, space: 1 }); }
    // sunflowers behind the hives
    for (let i = 0; i < qn(22); i++) {
      const a = i % 3 === 0 ? T.rnd(32, 50) : T.rnd(175, 222), [x, z] = s.at(a, T.rnd(10.3, 12));
      if (T.free(x, z, 0.2)) C.put(x, z, s.face(a) + T.rnd(-0.5, 0.5), (c) => P.sunflower(c.K, T.rnd(1.5, 2.2)));
    }
    for (const q of [-1, 1]) T.put(C, s.at(q * 19, 5.9), s.face(q * 19), (K) => Q.longBed(K, 1.8, 0.7, Q.BEDS[q > 0 ? 1 : 4], { h: 0.3 }), { box: [1, 0.45], space: 1.2 });
  });
  // drifts of wildflowers
  const drift = (x, z) => T.add('flowers', x, z, T.rnd(1.0, 1.5), { tint: [1, 6, 4, 1, 5][Math.floor(noise(x * 0.18, z * 0.18) * 9) % 5] });
  T.scatter(s, qn(70), -180, 180, [5.2, 13], drift, 0.3);
  T.scatter(s, qn(14), -180, 180, [3.2, 5.2], (x, z) => T.add('flowers', x, z, 0.9, { tint: 1 }), 0.6);
  T.solid('blossom', s.at(-40, 14), 1.15, 0.6); T.solid('tree', s.at(28, 14.5), 1.2, 0.6, { variant: 1 });
  // hold the woods back so the meadow stays sunny
  for (let a = 0; a < 360; a += 30) T.take(...s.at(a, 11.5), 2.5);
}

// ---------------- Willowmere landing ----------------
function landing(T) {
  const s = T.site('landing'), { V, G } = T;
  T.dirt(s.x, s.z, 2.4);
  V.spurLine([s.x, s.z], s.at(0, 5), 1.0);
  // find the waterline west of the clearing
  const jz = s.z + 0.5; let jx = s.x; while (G.waterDist(jx, jz) > 2.2 && jx > 40) jx -= 0.2;
  T.sand(jx, jz, 4.5); T.sand(...s.at(-135, 7.5), 3);
  T.chunk((C) => {
    T.put(C, s.at(0, 9.3), s.face(0), (k, c) => { c.smoke.push(S.hut(c)); }, { s: 1.15, box: [2.6, 2.8], oz: 0.7, tall: 5, space: 4.5 });
    V.shadeGround(...s.at(0, 9.3), 4, 0.75);

    // jetty with a rod left out at its end
    jetty(V, C, jx, jz, -1, 0, 8);
    for (let d = 0; d <= 9; d += 2) T.take(jx - d, jz, 3);
    C.put(jx - 7.4, jz + 0.5, -HP, (c) => { S.rod(c.K, 0.7); S.bucket(c.K, 0.4, 0, -0.3); }, G.WATER_Y + 0.7);
    C.rect(jx - 1.6, jz, 0.2, 1.4);
    V.spurLine([s.x, s.z], [jx, jz], 0.9);

    // shore clutter
    T.put(C, s.at(-44, 7.8), s.face(-44), (k, c) => S.netRack(c), { box: [1.4, 0.15], space: 1.8 });
    T.put(C, s.at(44, 7), s.face(44) + 0.3, (k) => Q.picnicTable(k), { box: [1, 0.9], space: 1.6 });
    T.put(C, s.at(150, 9.5), 0.5, (k) => { k.push(0, 0.55, 0, 0, 0, Math.PI); Q.rowboat(k, 0x3f8a6a); k.pop(); }, { box: [0.65, 1.5], space: 1.8 });
    T.put(C, s.at(29, 10.5), 0, (k) => { P.barrel(k); k.push(0.75, 0, 0.3); P.barrel(k, 0.85); k.pop(); }, { r: 0.8 });
    T.lantern(C, s.at(-62, 8.2), s.x, s.z);

    // along the shore path
    const lake = [38, -34];
    T.put(C, [39, -54.6], face(39, -54.6, ...lake), (k) => P.bench(k), { box: [1, 0.35], space: 1.6 });
    T.lantern(C, [50.5, -53.4], 49, -50);
    T.lantern(C, [66.2, -17], 62.5, -17);
    T.fence(C, [[30.5, -54.2], [35.5, -54.4]]);
    T.fence(C, [[66.6, -13], [66.4, -8.5], [64.8, -4.8]]);
  });
  // keep the view over the water open
  for (const a of [-150, -165, 165, 180, 150]) T.take(...s.at(a, 10), 3);
  for (let x = 31; x <= 53; x += 4) T.take(x, x > 50 ? -44.5 : -47.3, 2.4);
  T.solid('willow', s.at(-45, 12), 1.2, 0.6); T.solid('willow', s.at(20, 16), 1.1, 0.6);
  T.solid('willow', [44.5, -57], 1.15, 0.6); T.solid('willow', [70, -15], 1.1, 0.6);
  for (const [x, z] of [[jx - 5, jz - 3.5], [jx - 6, jz - 4.5], [jx - 5, jz + 4], [jx - 8, jz + 4.5]]) if (G.waterDist(x, z) < -0.8) T.add('lily', x, z, 1.3, { y: G.WATER_Y });
  T.scatter(s, qn(16), -60, 70, [5, 11], (x, z) => T.add('flowers', x, z, 1.1, { tint: T.pick([3, 0, 1]) }));
}

// ---------------- Watchtower ----------------
function tower(T) {
  const s = T.site('tower'), { V, fol } = T;
  T.dirt(s.x, s.z, 5.6); V.pave.patch(s.x, s.z, 4.2, { ry: 0.4 });
  T.chunk((C) => {
    const home = s.at(-12, 11.8);
    T.put(C, home, s.face(-12), (K) => S.tower(K, fol, 3.8), { r: 4.4, tall: 12, space: 6.5, y: T.h(...s.at(-12, 8.5)) - 0.4 });
    V.shadeGround(...home, 6, 0.7);
    T.put(C, s.at(22, 6), s.face(22) - 0.15, (K) => S.nestWall(K), { box: [2.8, 0.55], space: 3 });
    for (const [a, len, h] of [[-64, 5, 2.2], [-105, 4, 1.4], [52, 4.4, 1.8], [108, 4.5, 1.5]]) {
      T.put(C, s.at(a, 8.6), s.face(a), (K) => S.ruinWall(K, len, h), { box: [len / 2, 0.4], space: len / 2 });
      const p = s.at(a, 8.3), y = T.h(...p), f = s.face(a);
      fol.vine(p[0], y + h * 0.85, p[1], Math.sin(f), Math.cos(f), 1.6, h * 0.7, { out: 0.12 });
    }
    T.put(C, s.at(-44, 7.4), 0, (K) => S.pillar(K, 2.6), { r: 0.7, space: 1.2 });
    T.put(C, s.at(60, 6.6), 0, (K) => S.pillar(K, 1.6), { r: 0.7, space: 1.2 });
    T.put(C, s.at(-128, 7.6), 0, (K) => S.pillar(K, 1.2), { r: 0.7, space: 1.2 });
    for (const [a, d] of [[-84, 8.4], [90, 9], [128, 8.2], [-142, 9.5], [-24, 6.4]]) T.put(C, s.at(a, d), a, (K) => S.rubble(K, 5, 1.1), { r: 0.9, space: 1.4 });
    // fallen drum
    T.put(C, s.at(-95, 6.6), s.face(-95) + 0.5, (K) => { K.mat(0xc0b49e, 'stone'); K.rod([-0.8, 0.35, 0], [0.8, 0.4, 0], 0.45, 0.43, 10, { bottom: true }); }, { box: [0.8, 0.45], space: 1.2 });
    // markers on the way in
    T.put(C, [87.3, 21.5], 0, (K) => S.pillar(K, 2.2), { r: 0.7, space: 1.2 });
    T.put(C, [96.5, 22.5], 0, (K) => S.pillar(K, 1.5), { r: 0.7, space: 1.2 });
    T.put(C, [83.5, 25], 0.3, (K) => S.rubble(K, 4, 1), { space: 1.4 });
    T.put(C, [64, 4.8], -0.35, (K) => S.ruinWall(K, 3.5, 1.3), { box: [1.75, 0.4], space: 2 });
    T.put(C, [74, 27.5], -1.0, (K) => S.ruinWall(K, 3.5, 1.2), { box: [1.75, 0.4], space: 2 });
    T.lantern(C, [60.5, 12.2], 61.5, 8.5);
  }, 260);
  T.scatter(s, qn(26), -140, 140, [6, 12], (x, z, i) => T.add(i % 3 ? 'fern' : 'flowers', x, z, T.rnd(0.9, 1.4), i % 3 ? {} : { tint: 4 }));
  T.scatter(s, qn(10), -130, 130, [10, 12], (x, z) => T.add('bush', x, z, T.rnd(1, 1.5)), 1);
  for (const [a, d] of [[-55, 14], [35, 14.5], [-95, 14], [80, 14], [115, 14]]) T.solid('pine', s.at(a, d), 1.3, 0.6);
  // woods on the slope south of the bend
  for (const [x, z, k] of [[72, 36, 'pine'], [79, 38, 'tree'], [86, 39, 'pine'], [94, 36, 'tree'], [68, 30, 'pine'], [99, 31, 'pine']]) T.solid(k, [x, z], T.rnd(1.1, 1.4), 0.6);
}

// ---------------- Bluebell Hollow ----------------
function hollow(T) {
  const s = T.site('hollow'), { V, fol, G } = T, r = SITES.hollow[2];
  const blue = (x, z, k = 1.2) => T.add('flowers', x, z, k, { tint: T.R() < 0.8 ? 3 : 4 });

  // the way in: two mossy boulders and a thin line of bluebells
  const gap = alongTrail(T.trail('gap'), 1);
  const g = gap.find((p) => p.x > 67.5) || gap[5];
  for (const q of [-1, 1]) {
    const x = g.x + g.nx * q * 3.6, z = g.z + g.nz * q * 3.6;
    T.solid('boulder', [x, z], 1.0, 1.6, { variant: q > 0 ? 1 : 0, keep: 2.2 });
    fol.clump(x, T.h(x, z) + 1.15, z, 0.9, { pal: 7, sy: 0.5 });
    T.add('bush', x + 1.5 + g.nx * q * 1.5, z + g.nz * q * 1.5, 1.5);
    T.add('fern', x - 1.6 - g.nx * q * 0.8, z - g.nz * q * 0.8, 1.3);
  }
  const way = [...gap, ...alongTrail(T.trail('hollow'), 1)];
  way.forEach((p, i) => {
    if (p.x < 64.5 || Math.hypot(p.x - s.x, p.z - s.z) < r - 1) return;
    if (i % 2 === 0) { const o = Math.sin(i * 0.7) * 1.1; blue(p.x + p.nx * o, p.z + p.nz * o, p.x < 68 ? 0.9 : 1.1); }
    if (i % 3 === 1) { const o = (i % 2 ? 1 : -1) * (p.w - 0.3); blue(p.x + p.nx * o, p.z + p.nz * o, 1.4); }
  });
  // trees arching over the gap
  for (const [i, q] of [[11, 1], [19, 1]]) { const p = way[Math.min(i, way.length - 1)]; T.solid('tree', [p.x + p.nx * q * 5, p.z + p.nz * q * 5], 1.2, 0.6); }
  // a screen of pines and bushes hides the stones from the shore
  for (const [x, z] of [[75.5, -32.5], [76.5, -36.5], [78.5, -40.5], [80.5, -44.5]]) T.solid('pine', [x, z], 1.15, 0.6);
  for (let i = 0; i < 8; i++) T.add('bush', 77 + i * 0.7 + T.rnd(-0.4, 0.4), -33.5 - i * 1.8, T.rnd(1.6, 2.2));

  T.chunk((C) => {
    const [bx, bz] = s.at(0, 4.2), by = T.h(bx, bz);
    T.put(C, [bx, bz], 0, (K) => S.basin(K, 1.9), { r: 2.3, space: 3.2 });
    C.mow(bx, bz, 2.6, 2.6, 0, 0.3);
    const w = fountainWater({ pools: [{ y: 0.62, r: 1.9, hits: [0.98] }, { y: 1.72, r: 0.78, hits: [0.2] }], jets: [], falls: [{ r0: 0.9, y0: 1.76, r1: 1.0, y1: 0.62 }] });
    w.position.set(bx, by, bz); V.fx(w, bx, bz, 60);
    T.put(C, s.at(0, 8.6), s.face(0), (K) => S.trilithon(K), { space: 3.4 });
    for (const q of [-1, 1]) { const a = s.face(0), [x, z] = s.at(0, 8.6); C.circ(x + Math.cos(a) * q * 1.7, z - Math.sin(a) * q * 1.7, 0.9, 4); }
    for (const [a, h] of [[-38, 3.6], [38, 3.4], [-60, 2.8], [62, 3.0], [-106, 2.8], [140, 2.4], [-132, 2.2]]) T.put(C, s.at(a, 8), s.face(a), (K) => S.menhir(K, h, 0.7), { r: 0.8, tall: 3, space: 1.3 });
    Q.steppingStones(C.K, s.at(185, 6.5), s.at(185, 1.5), T.h);
  });
  // a ring of glowcaps and carpets of bluebells
  for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU, [x, z] = s.at(0, 4.2); if (i % 4 !== 3) T.add('glowshroom', x + Math.cos(a) * 3, z + Math.sin(a) * 3, T.rnd(1.4, 2.2)); }
  T.scatter(s, qn(60), -150, 150, [5, 12], (x, z) => blue(x, z, T.rnd(1.1, 1.6)), 0.2);
  T.scatter(s, qn(10), -180, 180, [2.5, 5], (x, z) => blue(x, z, 0.9), 0.4);
  T.scatter(s, qn(16), -150, 150, [7, 11], (x, z) => T.add('fern', x, z, T.rnd(1.1, 1.6)));
  T.scatter(s, 8, -140, 140, [6.5, 9], (x, z) => T.add('glowshroom', x, z, T.rnd(1.4, 2.2)));
  // enclosing trees
  for (let a = -140; a <= 140; a += 28) {
    const p = s.at(a + T.rnd(-6, 6), 12.5 + T.rnd(0, 2));
    if (G.edgeDist(...p) > 3 && Math.hypot(p[0] - 97, p[1] + 52) > 7) T.solid(a % 56 === 0 ? 'canopy' : 'tree', p, a % 56 === 0 ? 0.85 : 1.35, 0.8);
  }
}

// ---------------- Hopefuls' Camp ----------------
function camp(T) {
  const s = T.site('camp'), { V } = T, red = 0xb8323a, blue = 0x3a5aa8;
  T.dirt(s.x, s.z, 5);
  T.chunk((C) => {
    C.put(s.x, s.z, s.face(95), (c) => S.sparRing(c.K, 3.0, c.gy));
    T.put(C, s.at(0, 10), s.face(0), (K, c) => S.pavilion(c, red, 2.7), { s: 1.25, r: 3.5, tall: 5, space: 5 });
    V.shadeGround(...s.at(0, 10), 4, 0.75);
    T.put(C, s.at(56, 9), s.face(56), (K, c) => Q.tent(c, 0x4a78c0), { box: [1.3, 1.4], space: 2.2 });
    T.put(C, s.at(132, 9.2), s.face(132), (K, c) => Q.tent(c, 0xe0a040), { box: [1.3, 1.4], space: 2.2 });
    T.put(C, s.at(-72, 9), s.face(-72), (K, c) => Q.tent(c, 0x5a9a60), { box: [1.3, 1.4], space: 2.2 });
    // sparring corner
    for (const a of [78, 108]) T.put(C, s.at(a, 6.8), s.face(a), (K) => S.dummy(K), { r: 0.45, space: 1 });
    T.put(C, s.at(93, 8.8), s.face(93), (K) => S.target(K), { r: 0.7, space: 1.2 });
    T.put(C, s.at(40, 7), s.face(40), (K) => S.gearRack(K), { box: [1, 0.25], space: 1.3 });
    // fire and seats
    const f = s.at(-100, 5.8);
    T.put(C, f, 0, (K) => Q.fireRing(K), { r: 0.75, space: 1.4 });
    V.fire(f[0], T.h(...f) + 0.15, f[1], 0.7);
    for (const a of [0.2, 1.9]) { const p = [f[0] + Math.cos(a + s.ang(-100)) * 1.9, f[1] + Math.sin(a + s.ang(-100)) * 1.9]; T.put(C, p, face(...p, ...f), (K) => Q.log(K, 1.6, 0.25), { box: [0.8, 0.28], space: 0.9 }); }
    T.put(C, s.at(-44, 7.8), s.face(-44), (K) => { P.hayBale(K); K.push(1.3, 0, 0.3, 1.2); P.hayBale(K); K.pop(); }, { r: 1.2, space: 1.6 });
    T.put(C, s.at(152, 8.4), 0.4, (K) => { P.crate(K, 0.8); K.push(0, 0.8, 0, 0.5); P.crate(K, 0.55); K.pop(); K.push(0.9, 0, 0.2); P.barrel(K, 0.9); K.pop(); }, { r: 0.9 });
    // banners
    const poles = [[-30, red], [30, blue], [70, red], [118, blue], [-56, blue], [-122, red]];
    const tops = poles.map(([a, col]) => { const p = s.at(a, 8.3); T.put(C, p, s.face(a), (K, c) => S.bannerPole(c, col), { r: 0.35, space: 0.6 }); return [p[0], T.h(...p) + 4.4, p[1]]; });
    for (const [i, j] of [[1, 2], [2, 3], [0, 4], [4, 5]]) P.bunting(C, tops[i], tops[j], 0.6, 10);

    // gateway on the approach
    const path = alongTrail(T.trail('camp'), 1), g = path.find((p) => p.z < -23.5);
    C.put(g.x, g.z, Math.atan2(-g.nz, g.nx), (c) => { S.campArch(c, 3.3, "HOPEFULS' CAMP"); for (const q of [-1, 1]) c.circ(q * 3.3, 0, 0.35); });
    for (const q of [-1, 1]) T.take(g.x + g.nx * q * 3.3, g.z + g.nz * q * 3.3, 1);
    T.lantern(C, [-37.6, -1.5], -34, -1.5);
    T.put(C, [-27.6, -19.5], -HP, (K, c) => S.bannerPole(c, blue, 4), { r: 0.35, space: 0.6 });
    T.put(C, [-34.6, -19.5], HP, (K, c) => S.bannerPole(c, red, 4), { r: 0.35, space: 0.6 });
    T.fence(C, [[-26.2, -8], [-26.4, -14]]);
  });
  // screen the camp from Route 2
  for (let a = 60; a <= 140; a += 10) T.add('bush', ...s.at(a, 10.6), T.rnd(1.8, 2.3));
  for (const a of [72, 92, 112]) T.solid('pine', s.at(a, 10.4), 1.0, 0.5);
  T.scatter(s, qn(14), -130, 160, [6, 11], (x, z, i) => T.add(i % 2 ? 'fern' : 'flowers', x, z, 1.1, i % 2 ? {} : { tint: 5 }));
}

// ---------------- verges ----------------
/** Fills the woods east of x = 50, beyond the reach of the region's own undergrowth. */
function verges(T) {
  const { G, F } = T;
  for (const id of ['meadow', 'lake', 'tower', 'gap', 'hollow']) {
    const t = T.trail(id), hid = t.kind === 'hidden';
    for (const p of alongTrail(t, 1.6 / Math.max(0.6, QK))) for (const q of [-1, 1]) {
      const o = p.w + T.rnd(0.8, 7), x = p.x + p.nx * q * o + T.rnd(-1, 1), z = p.z + p.nz * q * o + T.rnd(-1, 1), r = T.R(), k = T.R();
      if (x < 50 || trailDist(x, z) < 0.6 || G.waterDist(x, z) < 2.5 || !T.free(x, z, 0.8) || F.mask('rock', x, z) > 0.3) continue;
      if (r < 0.3) { T.add('bush', x, z, 0.9 + k * 0.7); T.take(x, z, 1); }
      else if (r < 0.6) T.add('fern', x, z, 1 + k * 0.6);
      else if (r < 0.68) { T.add('rock', x, z, 0.7 + k * 0.8); T.take(x, z, 0.8); }
      else if (r < 0.74 && z < -15) T.add('mushroom', x, z, 1.3 + k * 0.7, { glow: false });
      else if (r < 0.9 && !hid) T.add('flowers', x, z, 1 + k * 0.5, { tint: id === 'tower' ? [4, 0, 2][Math.floor(k * 3)] : [1, 3, 6][Math.floor(k * 3)] });
    }
  }
}
