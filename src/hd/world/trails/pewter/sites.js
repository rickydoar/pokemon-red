import { rng } from '../../../../core.js';
import { G as GAME } from '../../../../state.js';
import { TRAILS, FINDS, FOLK, alongTrail, trailAt, trailDist, trailGrass } from '../../../../explore/trails.js';
import { SITES } from '../../../../explore/areas/pewter.js';
import { QUALITY } from '../../../shared.js';
import { FX, Kit } from '../../../town/kit.js';
import { mesh } from '../../../town/mat.js';
import * as P from '../../../town/props.js';
import { face } from '../../regions/pewter/common.js';
import { CAMP } from '../../regions/pewter/camp.js';
import { crystals } from '../../regions/pewter/cave.js';
import { MUMS, cairn, stoneLantern, stoneBench, planter, brazier } from '../../regions/pewter/stone.js';
import { AT } from './ground.js';
import * as T from './props.js';

// Hand-placed scenery for each clearing on the Pewter trails. Shares the region's fires, glows and smoke.

const HP = Math.PI / 2, TAU = Math.PI * 2;
const WARM = [0xb8a088, 0xb2a090, 0xbca48a], GREY = [0xa8a49e, 0x9e9c9a, 0xb2aca2], RED = [0xb08068, 0xa87a64, 0xb88c70], COOL = [0x6c7084, 0x646a7e, 0x767a8c];
const BLUE = [0.04, 0.08, 0.26], WARMGLOW = [0.25, 0.12, 0.04];
const trail = (id) => TRAILS.find((t) => t.id === id);
const SPOTS = [...FINDS, ...FOLK].filter((o) => o.set === 'pewter');
const spot = (id) => SPOTS.find((o) => o.id === id).at;
const arc = (cx, cz, r, a0, a1, n = 6) => Array.from({ length: n + 1 }, (_, i) => { const a = a0 + ((a1 - a0) * i) / n; return [cx + Math.cos(a) * r, cz + Math.sin(a) * r]; });
// angle of a signpost arm pointing from (x,z) toward (tx,tz)
const arm = (x, z, tx, tz) => Math.atan2(-(tz - z), tx - x);

export function buildTrailSites(W) {
  const { ctx, F, G, site } = W, R = rng(7711), rnd = (a, b) => a + (b - a) * R(), pick = (a) => a[Math.floor(R() * a.length)];
  const add = (k, x, z, s = 1, o = {}) => ctx.add(k, x, z, s, { trail: true, r: R() * TAU, ...o });
  const nearSpot = (x, z, m) => SPOTS.some((o) => Math.hypot(o.at[0] - x, o.at[1] - z) < m);
  const rocks = W.rocks(5150, { big: 0.15 });

  /** Place a prop at an exact spot. */
  const put = (C, [x, z], ry, space, fn, y) => { C.put(x, z, ry, (c) => fn(c.K, c), y); if (space) ctx.take(x, z, space); };
  const toward = (p, c) => face(p[0], p[1], c.x, c.z);
  const lanternPost = (C, x, z, tx, tz) => put(C, [x, z], face(x, z, tx, tz) - HP, 0.8, (K, c) => { P.routeLantern(K); c.circ(0, 0, 0.25); W.glow(K, 0.7, 1.85, 0, 0.9, WARMGLOW); });
  const bench = (C, p, ry) => put(C, p, ry, 1.3, (K, c) => { stoneBench(K); c.rect(0, 0, 1.1, 0.35); });
  const lamp = (C, p, h = 1.5) => put(C, p, 0, 0.8, (K, c) => { stoneLantern(K, h); c.circ(0, 0, 0.4); W.glow(K, 0, h + 0.36, 0, 0.9, WARMGLOW); });
  /** Ring of crags around a clearing, skipping the trail. */
  const wall = (c, a0, a1, off, r, h, cols, o = {}) => {
    const n = Math.max(1, Math.round(((a1 - a0) * (c.r + off)) / (r * 1.7)));
    for (let i = 0; i <= n; i++) {
      const a = a0 + ((a1 - a0) * i) / n + rnd(-0.05, 0.05), q = r * rnd(0.8, 1.2), d = c.r + off + rnd(-0.4, 0.6);
      const x = c.x + Math.cos(a) * d, z = c.z + Math.sin(a) * d, hh = h * rnd(0.75, 1.25) * (o.taper ? 0.45 + 0.55 * Math.sin((Math.PI * (i + 0.5)) / (n + 1)) : 1);
      if (trailDist(x, z) < q * 0.9 || (o.skip && o.skip(x, z))) continue;
      const y = W.low(x, z, q * 0.7);
      const top = rocks.crag(x, y, z, q, hh + (F.height(x, z) - y), { col: pick(cols), taper: o.tp ?? 0.8, beds: hh > 4 ? 2 : 1, turf: o.turf ?? 0.5, sink: 1.5, crown: o.crown ?? 0.2, sx: 1.3, ry: -a + HP, lean: o.lean ? [-Math.cos(a) * o.lean, -Math.sin(a) * o.lean] : undefined, lod: o.lod });
      ctx.take(x, z, q);
      if (o.tree && R() < o.tree) add(pick(['pine', 'maple']), top[0], top[2], rnd(0.7, 0.9), { y: top[1] - 0.5 });
    }
  };
  const scatter = (c, n, r0, r1, kinds, s0 = 0.8, s1 = 1.3, o = {}) => {
    for (let i = 0; i < n; i++) {
      const a = R() * TAU, d = rnd(r0, r1), x = c.x + Math.cos(a) * d, z = c.z + Math.sin(a) * d, k = pick(kinds), s = rnd(s0, s1);
      if (!ctx.free(x, z, 0.7) || nearSpot(x, z, 2.5) || trailAt(x, z).c < (o.lane ?? 2.6) || G.waterDist(x, z) < 0.3 || trailGrass(x, z)) continue;
      add(k, x, z, s, { space: 0.8, ...(k === 'flowers' ? { tint: o.tint ?? 1 } : {}), ...(k === 'mushroom' ? { glow: false } : {}) });
    }
  };
  const trees = (list) => { for (const [k, x, z, s = 1] of list) if (trailDist(x, z) > 1.2 && G.waterDist(x, z) > 0.8) add(k, x, z, s, { space: 2.5 }); };
  const build = (fn, far = 180) => site.chunk(0, 0, 0, 0, fn, far);

  // ---------------- Old Quarry ----------------
  {
    const c = SITES.quarry;
    // squared-off quarry faces stepping up the bowl
    for (let tier = 0; tier < 3; tier++) {
      const d = c.r + 3.2 + tier * 4.6, n = 13 + tier * 3;
      for (let i = 0; i <= n; i++) {
        const a = Math.PI * (0.92 + (1.16 * i) / n) + tier * 0.07, x = c.x + Math.cos(a) * d, z = c.z + Math.sin(a) * d;
        const fade = Math.min(1, Math.min(i, n - i) / 2.5 + 0.3), hh = (2.4 + tier * 0.4) * fade * rnd(0.85, 1.15);
        if (trailDist(x, z) < 2.6) continue;
        const y = tier ? Math.max(F.height(x, z) - 1.5, tier * 4 - 0.5) : -0.3;
        rocks.block(x, y + hh * 0.8, z, 2.6, hh, 2.0, { col: pick(GREY), ay: -a + HP, boxy: 0.85, taper: 0.04, tilt: 0.05, cuts: 2, turf: tier === 2 ? 0.6 : 0.15, bevel: 0.25, g: y, lod: tier === 2 ? 1 : undefined });
        ctx.take(x, z, 2.6);
      }
    }
    for (let i = 0; i < 16; i++) {
      const a = Math.PI * rnd(0.95, 2.05), d = c.r + rnd(0.2, 1.2), x = c.x + Math.cos(a) * d, z = c.z + Math.sin(a) * d, r = rnd(0.3, 0.7);
      if (Math.hypot(x - AT.scaffold[0], z - AT.scaffold[1]) > 3.5 && Math.hypot(x - AT.derrick[0], z - AT.derrick[1]) > 2.5) rocks.chunk(x, F.height(x, z) + r * 0.3, z, r * 1.3, r, r, { col: pick(GREY), turf: 0, lod: 1 });
    }
    build((C) => {
      put(C, AT.derrick, 1.15, 3, (K, k) => T.derrick(W, k, 1.3));
      put(C, AT.scaffold, toward(AT.scaffold, c), 3, (K, k) => T.scaffold(K, k));
      put(C, AT.cart, HP - 0.05, 2.5, (K, k) => T.railCart(K, k, 12));
      for (const d of [-5, -2.5, 2.5, 5]) ctx.take(AT.cart[0], AT.cart[1] + d, 1.5);
      for (const p of [[3.5, -245], [0.5, -246.5], [5.5, -248.5], [1.5, -242], [2.5, -254], [6, -253.5]]) put(C, p, R() * 6, 0, (K) => T.offcuts(K));
      put(C, AT.stack, toward(AT.stack, c), 2, T.blockStack);
      put(C, [-6.4, -251.5], 1.1, 2, T.blockStack);
      put(C, [0.2, -249.6], 0.3, 1.2, (K, k) => { T.cutBlock(K, 0, -0.05, 0, 1.5, 0.85, 1.0); T.cutBlock(K, 0.3, -0.05, 1.1, 0.9, 0.6, 0.7, 0.4); k.circ(0, 0.3, 0.9); });
      put(C, [8.6, -242.6], -1.9, 1.2, (K, k) => { P.barrel(K); K.push(0.8, 0, 0.2); P.barrel(K, 0.9); K.pop(); k.circ(0.4, 0, 0.8); });
      put(C, AT.carving, 0.9, 1.6, T.carving);
      put(C, [10.6, -248], -1.6, 1.5, CAMP.gearRack);
      put(C, [-1.2, -239.6], 2.2, 1.5, CAMP.supplies);
      put(C, [1.8, -256.6], 0.1, 1, (K, k) => { T.cutBlock(K, 0, -0.05, 0, 1.6, 1, 1.1); T.pickaxe(K, 0.4, 0, 0.85, 0.2, -0.3); k.circ(0, 0, 0.9); });
      for (const [x, z] of [[-6.4, -245.5], [10.2, -242.5], [5.2, -256.4]]) put(C, [x, z], R() * 3, 1, (K, k) => { T.cutBlock(K, 0, -0.1, 0, 1.2, 0.8, 0.9); k.circ(0, 0, 0.65); });
      put(C, [9.3, -226.5], face(9.3, -226.5, 10.2, -221), 0, (K, k) => T.timberGate(W, k, 'OLD QUARRY', 2.9));
      ctx.take(6.4, -226, 1); ctx.take(12.2, -227, 1);
      lanternPost(C, 10.6, -234.5, 7, -233);
      put(C, [3.6, -232.5], 0.8, 1.2, (K, k) => { T.cutBlock(K, 0, -0.1, 0, 1.3, 0.8, 0.9); T.cutBlock(K, 0.2, 0.7, 0, 0.8, 0.6, 0.7, 0.4); k.circ(0, 0, 0.7); });
    }, 220);
    scatter(c, 22, 3, 9, ['pebbles'], 0.9, 1.5, { lane: 1.5 });
    trees([['maple', -9, -238, 1.2], ['autumn', 15, -236, 1.1], ['ginkgo', 1, -229, 1]]);
  }

  // ---------------- Falls Terrace ----------------
  {
    const c = SITES.falls, y = F.height(c.x, c.z), fall = G.FALLS.pewter;
    build((C) => {
      put(C, [c.x, c.z], 0, 0, (K, k) => { T.paving(K, 4.6); k.mow(0, 0, 4, 4); }, y);
      T.balustrade(W, C, c.x, c.z, 4.9, 1.75, 4.25, { y, lamp: true });
      put(C, [c.x - 3.4, c.z + 0.6], face(c.x, c.z, fall.x, fall.z), 0.8, (K, k) => { T.telescope(K); k.circ(0, 0, 0.35); }, y);
      put(C, [c.x - 1.6, c.z - 3.4], face(c.x - 1.6, c.z - 3.4, fall.x + 8, fall.z + 8), 1.2, (K, k) => { stoneBench(K); k.rect(0, 0, 1.1, 0.35); }, y);
      put(C, AT.gazebo, 0, 3.4, (K, k) => { T.gazebo(W, k); K.push(0, 0.18, -1.2); stoneBench(K); K.pop(); k.circ(0, 0, 2.6, 4); });
      for (const [x, z] of [[-32.6, -216.2], [-33.2, -208.4]]) put(C, [x, z], 0, 1.2, (K, k) => { planter(K, 0.9, 0.5, MUMS); k.circ(0, 0, 0.95); });
      lamp(C, [-28, -215.2]); lamp(C, [-29.2, -208.6]);
    });
    W.mist.push({ x: -50, y: 1.5, z: -209, r: 6, a: 0.25 });
    trees([['maple', -44.5, -220, 1.3], ['ginkgo', -33, -222, 1.1], ['willow', -40, -204.5, 0.9]]);
    scatter({ x: -36, z: -204 }, 8, 1, 5, ['flowers', 'fern'], 0.9, 1.3, { tint: 5 });
    for (let d = 6; d < 16; d += 3) ctx.take(c.x - d, c.z + d * 0.15, 3.5);
    for (let x = -32; x <= -18; x += 3) ctx.take(x, -210.5, 3.5);
  }

  // ---------------- survey camp ----------------
  {
    const c = SITES.camp, toF = (p) => face(p[0], p[1], AT.fire[0], AT.fire[1]);
    build((C) => {
      put(C, AT.tent, toF(AT.tent), 3.4, (K, k) => CAMP.bellTent(k, 0xe8dcc0, 0x3f7a8a, 2.3));
      put(C, AT.fire, -1.0, 3.2, (K, k) => CAMP.campfire(W, k));
      put(C, AT.tent2, toF(AT.tent2), 2.4, (K, k) => CAMP.ridgeTent(k, 0xc8a060, 0x7a4a30, 2.6, 2.9, 2.2));
      put(C, AT.table, 0.2, 1.4, (K, k) => CAMP.table(k));
      put(C, [63.6, -237.4], 0.5, 0.7, (K, k) => { T.easel(K); k.circ(0, 0, 0.4); });
      put(C, [69.6, -239.6], 0.1, 1.5, CAMP.supplies);
      put(C, [64.2, -224.6], 0.3, 0.8, (K, k) => { T.theodolite(K); k.circ(0, 0, 0.4); });
      put(C, [57.6, -230.5], 1.5, 1.2, (K, k) => { P.woodpile(K, 1.8); k.circ(0, 0, 0.8); });
      put(C, [63.4, -234.6], 0.6, 0.5, (K, k) => { CAMP.pack(K, 0x3f7a8a); k.circ(0, 0, 0.3); });
      put(C, [67.6, -224.4], 2.9, 1.4, CAMP.gearRack);
      CAMP.lampLine(W, C, [57.8, -233.6], [71.8, -240.4], 4.4);
      ctx.take(57.8, -233.6, 0.6); ctx.take(71.8, -240.4, 0.6);
    });
    wall(c, 2.9, 4.3, 4.5, 2.4, 4, WARM, { taper: true, tree: 0.3 });
    trees([['maple', 57, -226, 1.3], ['autumn', 66, -244, 1.2], ['ginkgo', 76, -229, 0.9]]);
  }

  // ---------------- lookout ----------------
  {
    const c = SITES.lookout, y = F.height(c.x, c.z);
    build((C) => {
      let top;
      put(C, AT.cairn, -0.3, 3, (K, k) => { top = T.greatCairn(W, k); });
      for (const [x, z] of [[95.2, -239.6], [104.6, -234.2]]) { const p = T.post(C, x, z, 3.2); ctx.take(x, z, 0.6); P.bunting(C, [top.x, top.y, top.z], p, 0.5, 10); }
      put(C, [c.x, c.z], 0, 0, (K, k) => { T.paving(K, 4.2); k.mow(0, 0, 3.6, 3.6); }, y + 0.02);
      const rail = arc(c.x, c.z, 6.6, 1.25, 2.75, 6);
      P.railFence(C, rail); for (const [x, z] of rail) ctx.take(x, z, 1.4);
      put(C, [96.6, -225.8], 0.1, 0.8, (K, k) => { T.telescope(K); k.circ(0, 0, 0.35); });
      bench(C, [93.6, -228.2], 0.5);
      put(C, [97.4, -237.6], 0, 0.8, (K, k) => { brazier(W, K, 1.3, 1); k.circ(0, 0, 0.5); });
      put(C, [103.2, -235.6], 0, 0.8, (K, k) => { brazier(W, K, 1.3, 1); k.circ(0, 0, 0.5); });
      put(C, [104.6, -231.6], 0, 0.6, (K, k) => { P.signpost(k, [['HOLLOW', arm(104.6, -231.6, 109, -237)], ['ROUTE 3', arm(104.6, -231.6, 113, -217)]]); k.circ(0, 0, 0.25); });
    }, 240);
    // cliff face under the overlook
    for (let i = 0; i < 9; i++) {
      const a = 1.15 + (i / 8) * 1.8, d = c.r + 2.6 + rnd(0, 0.8), x = c.x + Math.cos(a) * d, z = c.z + Math.sin(a) * d, q = rnd(1.6, 2.3);
      if (trailDist(x, z) < q) continue;
      const lo = W.low(x, z, q);
      rocks.crag(x, lo, z, q, Math.max(1.5, y - lo - rnd(0.2, 1.2)), { col: pick(WARM), taper: 0.85, beds: 2, turf: 0.6, sink: 1.5, crown: 0.15, sx: 1.3, ry: -a + HP });
      ctx.take(x, z, q);
    }
    // keep the view south open
    for (let z = -221; z <= -211; z += 5) for (let x = 92; x <= 104; x += 6) ctx.take(x, z, 3.2);
    trees([['maple', 99, -243, 1.4], ['ginkgo', 93, -242, 1.1]]);
  }

  // ---------------- hidden gap and Forgotten Dig ----------------
  {
    const c = SITES.dig, S = alongTrail(trail('pewter_dig'), 1.5);
    // two leaning rocks frame the way in
    const g = S[3], gx = g.x, gz = g.z - 0.5;
    for (const s of [-1, 1]) {
      const x = gx + s * 3.3, z = gz + s * 0.3, y = F.height(x, z);
      rocks.crag(x, y, z, 1.25, 4.6 + s * 0.3, { col: WARM[1], taper: 0.55, beds: 2, lean: [-s * 2.3, 0], turf: 0.5, sink: 1, crown: 0.4 });
      rocks.crag(x + s * 1.8, W.low(x + s * 1.8, z, 1), z - 0.6, 1.5, 2.0, { col: WARM[0], beds: 1, turf: 0.6 });
      W.area.circ(x, z, 1.2, 4); ctx.take(x, z, 2.2); ctx.take(x + s * 1.8, z - 0.6, 1.8);
      add('autumnbush', x + s * 0.4, z + 1.5, 1.1, { space: 0.8 });
      add('autumnbush', x + s * 3.6, z + 0.2, 1.4, { space: 1 });
    }
    // a trail of blue bellflowers leads through
    for (const [dx, dz] of [[-1.3, 2.4], [1.1, 1.6], [-0.7, 0.6], [0.8, -0.4]]) add('flowers', gx + dx, gz + dz, 1.25, { tint: 3 });
    S.forEach((p, i) => {
      if (i < 4 || p.w > 3) return;
      const s = i % 2 ? 1 : -1, o = rnd(0.6, 1.6) * s;
      if (i % 4 < 2 && !trailGrass(p.x, p.z)) add('flowers', p.x + p.nx * o, p.z + p.nz * o, rnd(1.1, 1.4), { tint: 3 });
      if (i % 3 === 0) { const x = p.x + p.nx * s * (p.w + 1.6), z = p.z + p.nz * s * (p.w + 1.6); if (trailDist(x, z) > 1.2) { rocks.crag(x, W.low(x, z, 1), z, rnd(1.2, 1.7), rnd(2, 3.5), { col: pick(WARM), beds: 1, turf: 0.6, taper: 0.75 }); ctx.take(x, z, 1.6); } }
    });

    const [bx, bz] = AT.bones, chest = spot('pewter_cache');
    build((C) => {
      put(C, AT.bones, 0.08, 0, (K, k) => T.skeleton(K, k, 1.2));
      for (let d = -4; d <= 4; d += 2) ctx.take(bx + d, bz, 2.6);
      // exactly five watch stones: the answer to the chest's dial
      [[54.4, -256.4], [53.4, -261.4], [55.2, -269.2], [69.6, -268.2], [70.2, -263.4]].forEach((p, i) => {
        put(C, p, face(p[0], p[1], c.x + 2, c.z + 3), 2.4, (K, k) => { T.watchStone(W, K, i); k.circ(0, 0, 0.6, 4); });
      });
      put(C, chest, face(chest[0], chest[1], c.x, c.z), 0, (K, k) => { T.chest(K); k.rect(0, 0, 0.65, 0.4); W.glow(K, 0, 1.0, 0.3, 0.9, [0.18, 0.12, 0.03], 4); });
      put(C, AT.awning, Math.PI + 0.2, 2.4, (K, k) => T.awning(W, k));
      put(C, AT.slab, toward(AT.slab, c), 1.5, T.fossilSlab);
      T.digGrid(C, 63.5, -258.4, 3, 2, 1.1);
      put(C, [56.4, -258.6], 1.5, 1.2, (K, k) => { P.crate(K, 0.8); K.push(0.9, 0, 0.1, 0.4); P.crate(K, 0.6); K.pop(); k.rect(0.4, 0, 0.9, 0.45); });
      lanternPost(C, 71.6, -255, 71, -258.5);
    });
    wall(c, 2.2, 6.0, 6.5, 2.6, 5, RED, { taper: true, tree: 0.25, turf: 0.4 });
    scatter(c, 10, 3, 8, ['pebbles'], 0.9, 1.3);
    ctx.take(c.x, c.z - 2, 11);
    trees([['maple', 75.5, -265, 1.3], ['autumn', 55, -249.5, 1.1]]);
  }

  // ---------------- Moonstone Hollow ----------------
  {
    const c = SITES.grotto;
    wall(c, 2.5, 6.9, 2.8, 2.3, 7, COOL, { taper: true, lean: 1.2, tp: 0.7, turf: 0.35, crown: 0.35 });
    wall(c, 3.6, 5.8, 6.5, 3.2, 11, COOL, { taper: true, tp: 0.6, turf: 0.3, crown: 0.4, lod: 1 });
    build((C) => {
      put(C, AT.moon, 0.15, 2.6, (K, k) => T.moonShrine(W, K, k, 1.4));
      for (const [a, d, s] of [[3.3, 6.2, 2.4], [3.75, 6.4, 1.8], [4.1, 6.6, 3.4], [5.2, 6.6, 3.2], [5.55, 6.4, 1.8], [2.8, 6.2, 1.5], [0.4, 6.3, 1.6]]) {
        const x = c.x + Math.cos(a) * d, z = c.z + Math.sin(a) * d, y = F.height(x, z);
        crystals(C.K, x, y, z, s, 6, [-Math.sin(a) * 0.3, Math.cos(a) * 0.3]);
        W.glow(C.K, x, y + s * 0.6, z, s * 1.3, BLUE, 6);
        C.circ(x, z, 0.4 * s); ctx.take(x, z, 1);
      }
      // ring of moonstones set in the floor
      const fy = F.height(c.x, c.z - 0.8);
      put(C, [c.x, c.z - 0.8], 0, 0, (K, k) => { T.paving(K, 5.4, 0.04, { base: 0x3c4050, rim: 0x8c94b0, cols: [0x5c6278, 0x666c82, 0x565c70] }); k.mow(0, 0, 4.6, 4.6); }, fy);
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * TAU, x = c.x + Math.cos(a) * 3.4, z = c.z - 0.8 + Math.sin(a) * 3.4;
        C.K.mat(i % 3 ? 0xa8acb8 : 0x4c6cd0, 'stone', i % 3 ? 0 : FX.glow); C.K.cyl(x, fy - 0.06, z, 0.32, 0.28, 0.16, 6);
      }
      // smaller crystals mark the way in
      for (const p of alongTrail(trail('pewter_grotto'), 6).slice(1, 4)) {
        const s = Math.round(p.u * 10) % 2 ? 1 : -1, x = p.x + p.nx * s * (p.w + 0.8), z = p.z + p.nz * s * (p.w + 0.8), y = F.height(x, z);
        rocks.chunk(x, y + 0.2, z, 0.9, 0.6, 0.8, { col: COOL[0], turf: 0.2 });
        crystals(C.K, x, y + 0.5, z, 0.9, 5); W.glow(C.K, x, y + 1.1, z, 1.2, BLUE, 3); ctx.take(x, z, 1.2);
      }
    });
    scatter({ x: c.x, z: c.z - 0.8 }, 16, 5.9, 7, ['glowshroom'], 1.3, 2);
    ctx.take(c.x, c.z, 8);
    trees([['pine', 100, -250, 1.1], ['pine', 115, -252, 1.2]]);
  }

  // ---------------- fishing jetty ----------------
  {
    const c = SITES.dock, [jx, jz] = AT.jetty, jy = face(jx, jz, 80, -161), len = 11;
    const along = (u, v) => [jx + u * Math.cos(jy) + v * Math.sin(jy), jz - u * Math.sin(jy) + v * Math.cos(jy)];
    const deck = Math.max(F.height(jx, jz), -0.3);
    build((C) => {
      put(C, AT.jetty, jy, 0, (K, k) => T.jetty(W, k, len), deck);
      put(C, along(-2.6, 7.5), jy + 0.15, 0, (K) => T.rowboat(K), G.WATER_Y - 0.12);
      put(C, along(3.4, 12.5), jy - 0.7, 0, (K) => T.rowboat(K, 0xc8603a), G.WATER_Y - 0.12);
      put(C, AT.rack, toward(AT.rack, c), 1.8, (K, k) => T.fishRack(K, k, CAMP.fish));
      put(C, [59.2, -160.6], Math.PI, 1.5, (K, k) => { CAMP.tub(K, 0.7); K.push(0.1, 0.55, 0, 0.5, 0, 0.5); CAMP.fish(K, 0.7); K.pop(); K.push(1.3, 0, 0, 0.3); P.crate(K, 0.7); K.pop(); K.push(-1.2, 0, 0.1); P.barrel(K, 0.9); K.pop(); k.rect(0, 0, 1.6, 0.6); });
      put(C, [56.6, -162.6], 2.4, 1.2, (K, k) => { P.bench(K); k.rect(0, 0, 1, 0.3); });
      lanternPost(C, 63.6, -171.8, 62, -168);
      put(C, [54.6, -169.6], 1.4, 1.3, CAMP.supplies);
    });
    for (let v = 0; v <= len; v += 2) ctx.take(...along(0, v), 2.4);
    ctx.take(...along(-2.6, 7.5), 2.2); ctx.take(...along(3.4, 12.5), 2.2);
    trees([['willow', 60, -157.5, 1.1], ['maple', 52, -165, 1.3], ['autumn', 52.5, -175, 1]]);
    for (const [x, z] of [[66.5, -159.5], [67.6, -160.8], [65.5, -158.4], [69.5, -166.8]]) add('reeds', x, z, rnd(1, 1.4));
    scatter({ x: 57, z: -162 }, 8, 3, 7, ['flowers', 'fern'], 0.9, 1.2, { tint: 0 });
  }

  // ---------------- lakeside shrine ----------------
  {
    const c = SITES.shrine, ry = toward(AT.shrine, c), [sx, sz] = AT.shrine;
    const at = (u, v) => [sx + u * Math.cos(ry) + v * Math.sin(ry), sz - u * Math.sin(ry) + v * Math.cos(ry)];
    build((C) => {
      put(C, AT.shrine, ry, 3, (K, k) => T.shrine(W, k));
      put(C, at(0, 4.6), ry, 0, (K, k) => T.torii(k, 1.7, 3.3));
      lamp(C, at(-2.7, 1.6), 1.3); lamp(C, at(2.7, 1.6), 1.3);
      put(C, spot('pewter_journal'), 0.4, 0, (K, k) => { T.journalStone(K); k.circ(0, 0, 0.6); });
      put(C, AT.picnic, 0.5, 1.6, (K, k) => { T.picnic(K); k.mow(0, 0, 1, 0.8); });
      bench(C, [80.5, -174.4], 0.05);
    });
    // the journal itself goes once it is picked up
    const [jx, jz] = spot('pewter_journal'), K = new Kit(3);
    K.push(jx, F.height(jx, jz), jz, 0.4); T.journalBook(K);
    const book = W.add(mesh(K));
    W.anims.push(() => { book.visible = !GAME.S?.flags?.xq_pewter_journal; });
    trees([['maple', 115.5, -160, 1.5], ['ginkgo', 110, -155.5, 1.2], ['autumn', 116, -167, 1.1], ['willow', 98.5, -175.5, 0.9]]);
    scatter({ x: 108, z: -161 }, 14, 2, 8, ['flowers', 'fern', 'flowers'], 0.9, 1.3, { tint: 2 });
  }

  // ---------------- along the way ----------------
  build((C) => {
    const sign = (x, z, arms) => { const p = W.find(x, z, 0.3, 3); if (p) put(C, p, 0, 1.6, (K, k) => { P.signpost(k, arms.map(([t, tx, tz]) => [t, arm(p[0], p[1], tx, tz)])); k.circ(0, 0, 0.25); }); };
    sign(79.6, -204.5, [['RIDGE', 76, -220]]);
    sign(109.4, -203, [['RIDGE', 113, -218]]);
    sign(60.4, -190.5, [['LAKE', 57, -175]]);
    sign(103, -184.5, [['LAKE', 108, -170]]);
    for (const [x, z] of [[72.6, -214], [80.5, -221.5], [78.5, -233.2], [116.8, -214], [53.4, -175], [111.4, -178]]) put(C, [x, z], 0, 0.8, (K, k) => { cairn(K, 1.2); k.circ(0, 0, 0.5); });
    lanternPost(C, 72.8, -240.2, 73.5, -236);
    lanternPost(C, 116.6, -220.5, 112, -219);
    lanternPost(C, 92, -173.8, 91.8, -170.2);
    P.railFence(C, [[80, -233.6], [84, -233.5], [87.8, -232.8], [90.5, -231.3]]);
  });
  ctx.take(82, -231.5, 3.5);
  // crags on the uphill side of the climbs
  for (const [x, z, r, h] of [[82, -217, 2, 3], [70, -218, 1.8, 2.6], [119, -224, 2.4, 4.5], [106, -216, 1.8, 2.2], [90, -243, 2, 3.2]]) {
    if (trailDist(x, z) < r) continue;
    rocks.crag(x, W.low(x, z, r), z, r, h, { col: pick(WARM), beds: 2, turf: 0.6, taper: 0.75, sx: 1.3, sink: 1.2 }); ctx.take(x, z, r + 0.5);
  }
  // reeds and lilies along the north shore
  for (let i = 0; i < 40; i++) {
    const x = rnd(70, 102), z = rnd(-170, -163), wd = G.waterDist(x, z);
    if (nearSpot(x, z, 2.5) || !ctx.free(x, z, 0.6)) continue;
    if (wd > -0.8 && wd < 0.8 && trailAt(x, z).c > 1.8) add('reeds', x, z, rnd(0.8, 1.3), { space: 0.8 });
    else if (wd < -1.5 && wd > -4) add('lily', x, z, rnd(0.9, 1.3), { y: G.WATER_Y, space: 1 });
  }
  trees([['willow', 76, -177, 1], ['maple', 86, -178, 1.2], ['birch', 70, -177, 1]]);
  W.add(rocks.mesh({ name: 'pewter-trail-rocks', cast: !QUALITY.low }), 260);
}
