import { curve, sag } from '../../../../../hd/town/kit.js';
import { lantern, bush, FLOWERS } from '../../../../../hd/town/parts.js';
import * as P from '../../../../../hd/town/props.js';
import { CAMP as GEAR } from '../../../../../hd/world/regions/pewter/camp.js';
import { telescope, greatCairn, theodolite } from '../../../../../hd/world/trails/pewter/props.js';
import { along } from '../../../../geo.js';
import { CAMP, LOOKOUT, HOLLOW, LODGE, ROADLINE, ARCH, CAVE } from './plan.js';
import { face } from './common.js';
import * as T from './props.js';
import { Q, MOSSY } from './rock.js';

// Set pieces off the road: the hikers' camp, Crag Lookout and the overgrown hollow.

const HP = Math.PI / 2, TAU = 6.2832;

export function buildCamp(W) {
  const { x: cx, z: cz } = CAMP, fx = cx - 0.5, fz = cz + 2.6;
  const toF = (x, z) => face(x, z, fx, fz);
  W.site.chunk(0, 0, 0, 0, (C) => {
    const { K } = C;
    W.put(C, fx, fz, 0.4, (k, c) => T.firePit(W, c), { space: 3.2 });
    // log seats, leaving the camper's side open
    for (const a of [1.9, 3.3, 4.6]) {
      const x = fx + Math.cos(a) * 2.5, z = fz + Math.sin(a) * 2.5, ry = -a + HP;
      C.put(x, z, ry, (c) => { T.log(c.K, 0, 0.22, 0, 1.9, 0.26); c.rect(0, 0, 0.95, 0.26); });
    }
    const tent = (x, z, m, fn) => { W.put(C, x, z, toF(x, z), (k, c) => fn(c), { space: m + 0.6, mow: m }); W.tread(x, z, m + 0.4); };
    tent(cx - 1, cz + 9.6, 2.2, (c) => GEAR.bellTent(c, 0xf0e0bc, 0xc8583a));
    tent(cx + 7.6, cz + 6.2, 1.7, (c) => GEAR.ridgeTent(c, 0x3f8a7a, 0xf0d890));
    tent(cx - 10.8, cz + 6.0, 1.7, (c) => GEAR.ridgeTent(c, 0xe0a03a, 0x8a4a30, 2.7, 3.0, 2.3));
    tent(cx + 1.5, cz - 10.2, 1.6, (c) => T.domeTent(c, 0xd8603a, 0x3a4a6a));
    tent(cx - 6.5, cz - 9.4, 1.6, (c) => T.leanTo(c));
    tent(cx + 10.5, cz - 0.5, 1.4, (c) => T.domeTent(c, 0x4a80b8, 0xf0c040, 1.35));

    W.put(C, cx + 4.2, cz + 8.6, toF(cx + 4.2, cz + 8.6), (k, c) => T.campTable(W, c), { space: 1.4 });
    W.put(C, cx - 8.2, cz + 9.6, 2.4, (k, c) => GEAR.supplies(k, c), { space: 1.6 });
    W.put(C, cx - 2.6, cz - 10.6, 0.2, (k, c) => GEAR.gearRack(k, c), { space: 1.5 });
    W.put(C, cx - 5.4, cz + 11.2, 2.8, (k, c) => { P.woodpile(k, 2.2); c.rect(0, 0, 1.1, 0.4); }, { space: 1.4 });
    W.put(C, cx - 4.2, cz + 8.2, 0.5, (k) => T.chopBlock(k), { r: 0.4 });
    W.put(C, fx + 2.9, fz + 2.6, 2.5, (k) => GEAR.pack(k, 0xc8503a), { r: 0.3 });
    W.put(C, fx - 3.4, fz - 1.6, 1.2, (k) => GEAR.pack(k, 0x4a78b8), { r: 0.3 });
    W.put(C, cx + 5.2, cz - 9.6, -0.6, (k) => theodolite(k), { r: 0.4 });
    W.put(C, cx - 14.5, cz + 2.2, -2.2, (k, c) => T.board(c, "HIKERS' REST", { w: 2.2 }), { space: 1.5 });
    // washing line between two poles
    P.laundry(C, [cx + 5.5, cz + 11], [cx + 9.5, cz + 9]);
    W.ctx.take(cx + 7.5, cz + 10, 2.5);
    // pennants and lanterns strung over the camp
    const m = [[cx - 9.5, cz - 10.5], [cx + 4.2, cz - 11.8], [cx + 12, cz + 4], [cx - 3.8, cz + 12.2]].map(([x, z], i) => T.mast(C, x, z, 6.2, T.FLAGS[i]));
    for (const [i, j] of [[0, 2], [1, 3]]) {
      T.pennants(C, m[i], m[j], 1.1, 0.8);
      const pts = sag(m[i], m[j], 1.1, 8);
      for (const q of [2, 4, 6]) { const p = pts[q]; K.mat(0x3d4350); K.rod(p, [p[0], p[1] - 0.4, p[2]], 0.012, 0.012, 3); lantern(K, p[0], p[1] - 0.65, p[2], 1.1); W.glow(K, p[0], p[1] - 0.65, p[2], 0.9); }
    }
  }, 200);
  for (const [dx, dz, s] of [[-11.5, 11, 1.0], [11, 8.5, 1.0], [-11.5, -10, 0.9], [3, 13.5, 0.9]]) {
    const x = cx + dx, z = cz + dz; if (W.walk(x, z) > 1) W.add('pine', x, z, s, { space: 2.5 });
  }
}

export function buildLookout(W) {
  const { x: cx, z: cz, r, view } = LOOKOUT, y0 = W.F.height(cx, cz);
  const at = (a, d) => [cx + Math.sin(a) * d, cz + Math.cos(a) * d]; // a is a yaw
  const G = W.rocks(cx, cz);
  // rock lip under the open edge
  for (let i = 0; i <= 10; i++) {
    const a = view - 1.0 + i * 0.2, [x, z] = at(a, r + 1.6), lo = W.F.height(...at(a, r + 6));
    G.stack(x, Math.min(lo, y0 - 3) - 0.5, z, 2.0, y0 - Math.min(lo, y0 - 3) + 0.1, { beds: 3, turf: 0.5, prof: (u) => 1.15 - 0.2 * u, tilt: 0.03, sink: 2 });
    W.ctx.take(x, z, 2.5);
  }
  W.site.chunk(0, 0, 0, 0, (C) => {
    C.put(cx, cz, 0, (c) => T.flagstones(c.K, 5.6), y0);
    const arc = []; for (let i = 0; i <= 8; i++) arc.push(at(view - 0.95 + (i / 8) * 1.9, r + 0.1));
    T.ropeRail(C, arc, { y: y0 });
    for (const p of arc) W.ctx.take(p[0], p[1], 1.2);
    const put = (a, d, ry, fn, o) => { const [x, z] = at(a, d); return W.put(C, x, z, ry ?? a, fn, o); };
    put(view - 0.3, r - 1.3, view - 0.15, (k) => T.viewer(k), { r: 0.35 });
    put(view + 0.45, r - 1.4, view + 0.3, (k) => telescope(k), { r: 0.4 });
    put(view + 0.08, r - 1.0, view + Math.PI, (k, c) => { T.panorama(k); c.rect(0, 0, 1.1, 0.3); }, { space: 1.2 });
    put(view - 0.75, r - 3.2, view - 0.2, (k, c) => { T.logBench(k); c.rect(0, 0, 1, 0.3); }, { space: 1.2 });
    // shelter and the great cairn behind the platform
    const sa = view + 2.05;
    put(sa, r + 1.2, sa + Math.PI, (k, c) => { T.shelter(W, c); c.rect(0, -0.6, 2.4, 1.2, 0, 4); }, { space: 3.5, y: y0 });
    const ca = view - 2.35;
    let top;
    put(ca, r + 1.8, ca + Math.PI, (k, c) => { top = greatCairn(W, c); }, { space: 3, y: y0 - 0.2 });
    const m1 = T.mast(C, ...at(view - 1.0, r + 0.6), 5.5, T.FLAGS[0]), m2 = T.mast(C, ...at(view + 1.0, r + 0.6), 5.5, T.FLAGS[2]);
    const [sx, sz] = at(sa, r + 1.2);
    const m3 = T.mast(C, ...at(view - 1.75, r + 1.0), 6.5, T.FLAGS[1]);
    T.pennants(C, [top.x, top.y + 0.8, top.z], m3, 0.5, 0.6);
    T.pennants(C, m3, m1, 0.8, 0.6);
    T.pennants(C, [sx, y0 + 4.6, sz], m2, 0.8, 0.6);
    put(view + 1.45, r - 0.5, view + 1.45 + Math.PI, (k) => T.cairn(k, 1.2), { r: 0.55 });
    put(-1.7, r - 0.4, -1.2 + Math.PI, (k, c) => T.board(c, 'CRAG LOOKOUT', { w: 2.2 }), { space: 1.4 });
    // blazes up the climb
    const t = W.D.trails.find((q) => q.id === 'lav_r9_lookout');
    for (const [u, sd] of [[0.3, 1], [0.5, -1], [0.68, 1]]) { const p = along(t.pts, u, sd * 3.9); W.put(C, p.x, p.z, p.yaw, (k, c) => T.blaze(c), { r: 0.2 }); }
  }, 220);
  // keep the vista clear of trees
  for (let d = 10; d < 34; d += 5) for (let a = -0.7; a <= 0.71; a += 0.35) W.ctx.take(...at(view + a, d), 4);
}

export function buildHollow(W) {
  const { x: cx, z: cz, r } = HOLLOW, V = W.V, y0 = W.F.height(cx, cz);
  const [fx, fz] = W.D.folk.find((f) => f.id === 'lav_r9_farfetchd')?.at || [cx + 4, cz + 2];
  const G = W.rocks(cx, cz);
  const at = (a, d) => [cx + Math.sin(a) * d, cz + Math.cos(a) * d];
  for (let i = 0; i < 9; i++) {
    const a = 0.6 + i * 0.68, [x, z] = at(a, r + 1.8);
    if (W.walk(x, z) < 0.8) continue;
    G.rock(x, W.F.height(x, z), z, 0.9 + V() * 0.9, { col: MOSSY, turf: 1, w: 0.6 });
  }
  W.site.chunk(0, 0, 0, 0, (C) => {
    const { K } = C;
    // a living arch of roots over the passage behind the cut tree
    for (const [z, h, lean] of [[-41.5, 5.4, 0.6], [-45.5, 6.0, -0.5]]) {
      const x = z < -44 ? -99.4 : -100;
      for (let k = 0; k < 4; k++) {
        const o = (k - 1.5) * 0.3, s = 3.5 + k * 0.25, j = () => (V() - 0.5) * 0.7;
        K.mat(k % 2 ? 0x5e4a3a : 0x6e5844, 'wood');
        K.tube(curve([[x - s - 0.4, y0 - 0.6, z + o], [x - s + 0.2 + j(), y0 + h * 0.35, z - o], [x - s + 0.8, y0 + h * 0.75 + j(), z + o], [x - 1, y0 + h + o * 0.6, z + lean + j()], [x + 1.2, y0 + h - 0.2 - o * 0.5, z + lean * 0.5 + j()], [x + s - 0.7, y0 + h * 0.7 + j(), z + o], [x + s + j(), y0 + h * 0.3, z - o], [x + s + 0.5, y0 - 0.6, z - o]], 24), (t) => (0.3 - Math.sin(t * 3.14) * 0.17 - k * 0.04) * (1 + 0.2 * Math.sin(t * 30 + k)), 7);
      }
      for (let i = 0; i < 7; i++) { const u = (i - 3) / 3.4, vx = x + u * 2.8, vy = y0 + h - u * u * 1.8; T.vine(K, vx, vy, z + lean * 0.6 + (i % 2) * 0.3, 0.8 + V() * 1.3 * (0.5 + Math.abs(u))); }
      for (let i = 0; i < 6; i++) bush(K, x - 2.8 + i * 1.12, y0 + h - ((i - 2.5) / 2.5) ** 2 * 1.6 + 0.1, z + lean * 0.5, 0.6, { n: 2, flowers: i % 2 ? FLOWERS[2] : null, nf: 5, fs: 0.12 });
    }
    // thicket crowding the cut tree from both sides
    for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { const x = -100 + s * (2.9 + (i % 2) * 0.8), z = -40 + i * 1.3; bush(K, x + s * 0.4, W.F.height(x, z) + 0.5, z, 0.9 + V() * 0.4, { n: 3, col: i % 2 ? 0x3f7a3a : 0x4f8a3c }); }

    // Farfetch'd's leek patch and nest
    const [px, pz] = at(1.75, r - 0.6);
    W.put(C, px, pz, 0, (k) => { k.mat(0x6a4a34, 'soil'); k.lathe(0, 0, 0, [[1.7, -0.1], [1.4, 0.08], [0, 0.12]], 12); T.leeks(k, 16, 1.3); }, { r: 1.2, space: 1.8 });
    W.put(C, ...at(1.2, r + 0.2), 0, (k) => T.leeks(k, 8, 0.8), { space: 1 });
    W.put(C, ...at(2.3, r - 0.4), 0, (k) => T.nest(k, 0.8), { r: 0.7 });
    W.ctx.take(fx, fz, 2);
    // old stones swallowed by moss
    for (const [a, h] of [[2.85, 3.0], [3.4, 2.2], [3.95, 2.7], [5.2, 1.8]]) {
      const [x, z] = at(a, r + 0.4);
      W.put(C, x, z, a + Math.PI, (k) => { T.mossStone(k, h, 0.75); W.glow(k, 0, h * 0.55, 0.9, 1.0, [0.16, 0.08, 0.02], 3); }, { r: 0.8 });
    }
    W.put(C, ...at(4.5, r + 1.6), 4.5 + Math.PI, (k, c) => { T.fallenTrunk(k, 6, 0.5); c.rect(0, 0, 3, 0.5); }, { space: 2.5 });
    W.put(C, ...at(3.2, r - 1.2), 0, (k) => T.blooms(k, 1.0, 10, FLOWERS[2]), { space: 1 });
    W.put(C, ...at(4.5, r - 1.0), 0, (k) => T.blooms(k, 1.0, 10, FLOWERS[1]), { space: 1 });
    W.glows.push({ x: cx, y: y0 + 2, z: cz, r: 3.5, c: [0.05, 0.08, 0.02], motes: 16 });
  }, 160);

  // canopy closing over the hollow
  for (const [a, d, kind, s] of [[3.3, 12.5, 'ancient', 0.75], [2.2, 11, 'canopy', 0.8], [4.4, 11, 'maple', 1.3], [1.3, 11, 'tree', 1.1], [5.3, 11.5, 'canopy', 0.75]]) {
    const [x, z] = at(a, d); W.add(kind, x, z, s, { space: 3 });
  }
  for (let i = 0; i < 130 * Q; i++) {
    const a = V() * TAU, d = 3 + V() * 7, [x, z] = at(a, d), k = V();
    if (!W.ok(x, z, 0.2) && d < r) continue;
    if (!W.ctx.free(x, z, 0.4) || (a > 5.3 || a < 0.3) && d > 3) continue;
    if (d < r - 1.5) { if (k < 0.3) W.add('flowers', x, z, 0.8 + V() * 0.4, { tint: [2, 4, 0][i % 3], space: 0.6 }); else if (k < 0.45) W.add('fern', x, z, 0.6 + V() * 0.3, { space: 0.6 }); continue; }
    if (k < 0.4) W.add('fern', x, z, 1 + V() * 0.7, { space: 0.6 });
    else if (k < 0.65) W.add('bush', x, z, 0.9 + V() * 0.6, { space: 0.9 });
    else if (k < 0.8) W.add('glowshroom', x, z, 1.2 + V() * 0.6, { space: 0.5 });
    else W.add('flowers', x, z, 1.1, { tint: 7, space: 0.6 });
  }
  for (let i = 0; i < 24; i++) { const z = -31 - i * 0.7, s = i % 2 ? 1 : -1, x = -100 + s * (2.6 + V() * 1.2); if (W.walk(x, z) > 0.2) W.add(i % 3 ? 'fern' : 'bush', x, z, 0.9 + V() * 0.5); }
}

/** Small furnishings along the road and around the lodge. */
export function buildWayside(W) {
  W.site.chunk(0, 0, 0, 0, (C) => {
    const ok = (x, z) => !W.tall(x, z, 1) && W.walk(x, z) < 1.5 && Math.hypot(x - ARCH.x, z - ARCH.z) > 6 && Math.hypot(x - CAVE.x, z - CAVE.z) > 14;
    // signposts at the forks
    const post = (x, z, arms) => W.near(C, x, z, 0, 0.3, (k, c) => P.signpost(c, arms), { r: 0.25, space: 1.2, test: ok, reach: 4 });
    // arm angle 0 points +X; angle a points along (cos a, -sin a)
    const dir = (dx, dz) => Math.atan2(-dz, dx);
    post(-113, -13.5, [['ROUTE 10', dir(1, 0.3)], ['CAMP', dir(0.3, 1)]]);
    post(-51, -28.5, [['LOOKOUT', dir(-0.3, -1)], ['ROUTE 10', dir(1, -0.2)]]);
    post(25, 1, [['ROCK TUNNEL', dir(0.3, 1)], ['SHORE', dir(1, 0.2)]]);
    for (let i = 0; i < 16; i++) {
      const t = 0.04 + i * 0.058, sd = i % 2 ? 1 : -1, p = along(ROADLINE, t, sd * 4.6);
      if (i % 3 === 0) W.near(C, p.x, p.z, p.yaw - HP, 0.3, (k) => { P.routeLantern(k); W.glow(k, 0.7, 1.85, 0, 1.0); }, { r: 0.25, space: 1, test: ok });
      else if (i % 3 === 1) W.near(C, p.x, p.z, 0, 0.5, (k) => T.cairn(k, 1 + (i % 4) * 0.1), { r: 0.5, test: ok });
      else W.near(C, p.x, p.z, p.yaw, 0.25, (k, c) => T.blaze(c, i % 2 ? T.FLAGS[0] : T.FLAGS[1]), { r: 0.2, test: ok });
    }
    // lodge yard
    const L = (a, b) => LODGE.at(a, b);
    W.put(C, ...L(-8.5, 1), LODGE.ry, (k, c) => { T.logBench(k); c.rect(0, 0, 1, 0.3); }, { space: 1.3 });
    W.put(C, ...L(-9, -3), LODGE.ry + HP, (k, c) => GEAR.gearRack(k, c), { space: 1.5 });
    W.put(C, ...L(8.8, -2.5), LODGE.ry - HP, (k, c) => GEAR.supplies(k, c), { space: 1.6 });
    for (const s of [-1, 1]) W.near(C, ...L(s * 3.4, 10), LODGE.ry + (s > 0 ? Math.PI : 0), 0.3, (k) => { P.routeLantern(k); W.glow(k, 0.7, 1.85, 0, 1.0); }, { r: 0.25, test: ok });
    W.near(C, 22, 38.5, 1.9, 1.0, (k, c) => { P.crate(k, 0.8); k.push(0.9, 0, 0, 0.3); P.crate(k, 0.6); k.pop(); c.rect(0.4, 0, 0.9, 0.45); }, { r: 0, test: ok });
  }, 180);
  for (const [a, b, s] of [[-11, -6, 1.2], [11, -6.5, 1.1], [-3, -8, 1.3], [4, -8.5, 1.0]]) W.add('pine', ...LODGE.at(a, b), s, { space: 2 });
}
