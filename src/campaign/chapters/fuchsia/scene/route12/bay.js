import { fbm, noise } from '../../../../../core.js';
import { FX, sag } from '../../../../../hd/town/kit.js';
import { PAL } from '../../../../../hd/town/parts.js';
import { rowboat, sailboat, trawler, buoy } from '../../../../../hd/world/regions/cape/boats.js';
import { crag, islet } from '../../../../../hd/world/regions/cape/river.js';
import { gulls } from '../../../../../hd/world/regions/cape/fx.js';
import { telescope } from '../../../../../hd/world/regions/cape/coast.js';
import { netRack, castRod, bucket, stool, gull, gullPost, beachSet, towel } from '../../../../../hd/world/trails/cerulean/props.js';
import { ropeCoil, mast } from '../../../../../hd/world/trails/cape/props.js';
import { fishRack, sandcastle, shelter } from '../../../../../hd/world/trails/pallet/props.js';
import { SITES } from '../../layout/route12.js';
import { Q, HP, TAU, count, sphere } from './ctx.js';
import { WOOD, PAINT, BRIGHTS, pile, wrap, crook, fish, crabPot, potStack, cargo, netPile, net, anglerSpot, bollard, dolphin, floatBall, plankBench, canopy, lampString, cattails } from './props.js';
import { shack, lighthouse } from './landmarks.js';
import { leapingFish } from './life.js';

// Life on Silence Bay: moored boats, fishing gear, the islets and the open sea beyond.

const onDeck = (B, x, z, ry, fn, o = {}) => B.put(x, z, ry, fn, { y: B.Y, ...o });

function moor(B, x, z, ry, i, tie) {
  B.fleet.moor(x, z, ry, (K) => {
    rowboat(K, BRIGHTS[i % 6], i % 3 === 2 ? 0xc89a68 : 0xf6efe0);
    if (i % 2) { K.push(0.1, -0.1, -0.8, 0, 0, 0, 0.8); bucket(K, BRIGHTS[(i + 2) % 6]); K.pop(); }
    else { K.push(0, -0.1, 0.6, 0, 0, 0, 0.7); netPile(K, 0.45); K.pop(); }
  }, { amp: 0.05, lift: 0.08 });
  if (tie) {
    const K = B.K(x, z), fx = Math.sin(ry), fz = Math.cos(ry);
    K.mat(PAL.rope, 'rope');
    for (const s of [-1, 1]) K.tube(sag([tie[0] + fx * s * 1.5, B.Y + 0.9, tie[1] + fz * s * 1.5], [x + fx * s * 1.7, B.wy + 0.6, z + fz * s * 1.7], 0.3, 6), 0.025, 4);
  }
}

/** Timber arch over the head of the boardwalk. */
function arch(B, x, z, ry, hw, text, back) {
  const y = B.Y;
  onDeck(B, x, z, ry, (K, C) => {
    for (const s of [-1, 1]) {
      pile(K, s * hw, 0, -3, 4.6, 0.24, B.wy - y, WOOD.dark, 10);
      wrap(K, s * hw, 0.9, 0, 0.24, 4); wrap(K, s * hw, 3.6, 0, 0.24, 3);
      K.mat(WOOD.beam, 'wood'); K.beam([s * hw, 3.3, 0], [s * (hw - 1), 4.25, 0], 0.16, 0.16, { b: 0.02 });
      const p = crook(K, s * hw, 4.7, 0, s > 0 ? 0 : Math.PI, 0.7); B.glow(p[0], p[1], p[2], 1.2, [0.16, 0.09, 0.03]);
      for (let i = 0; i < 3; i++) { K.mat(BRIGHTS[(i + (s > 0 ? 3 : 0)) % 6], 'plain', FX.gloss); K.ball(s * (hw + 0.32), 1.6 + i * 0.45, 0.1 * i, 0.14, 0.19, 0.14, 8, 5); }
    }
    K.mat(WOOD.beam, 'wood'); K.box(0, 4.3, 0, hw * 2 + 1.4, 0.3, 0.3, { b: 0.04 });
    K.mat(WOOD.dark, 'wood'); K.box(0, 4.85, 0, 4.2, 0.95, 0.16, { b: 0.04 });
    const o = { bg: '#2c4a78', fg: '#fff4dc', edge: '#e8b44c', size: 0.62 };
    C.label(text, 0, 4.85, 0.09, 4, 0.8, o, 128);
    K.push(0, 0, 0, Math.PI); C.label(back, 0, 4.85, 0.09, 4, 0.8, o, 128); K.pop();
    fish(K, 0.2, 5.75, 0, 3.2, 0xf08a40);
    K.mat(PAL.rope, 'rope'); for (const s of [-1, 1]) K.tube(sag([s * 1.6, 4.15, 0], [s * hw, 3.9, 0], 0.3, 6), 0.03, 4);
    gull(K, -1.75, 5.32, 0, 0.6, 1.2);
  }, { space: 0 });
}

function dressDecks(B, deck) {
  const { def: D, Y, wy } = B, at = D.at;
  arch(B, 70, -101.5, Math.PI, 2.75, 'SILENCE BRIDGE', 'LAVENDER TOWN');
  arch(B, 64, 40, 0, 3.3, 'SILENCE BRIDGE', 'ROUTE 13');

  // ---- first landing ----
  onDeck(B, 75.6, -71.2, -HP, (K) => cargo(K, 0), { r: 1.0 });
  onDeck(B, 64.6, -63.4, 2.4, (K) => cargo(K, 1), { r: 1.0 });
  onDeck(B, 66.5, -62.8, Math.PI, (K) => plankBench(K), { box: [1, 0.3] });
  onDeck(B, 73.6, -62.6, 0, (K) => anglerSpot(K, wy - Y, 1, { stool: true, box: true }));
  onDeck(B, 76.4, -62.9, HP, (K) => anglerSpot(K, wy - Y, 3));
  onDeck(B, 68.4, -62.5, 0, (K) => bollard(K)); onDeck(B, 71.6, -62.5, 0, (K) => bollard(K));
  {
    const tops = [[63.2, -73.8], [76.8, -73.8], [76.8, -62.2], [63.2, -62.2]].map(([x, z], i) => {
      const K = B.K(x, z); K.mat(WOOD.dark, 'wood'); K.cyl(x, Y, z, 0.12, 0.08, 5.2, 7);
      B.banners.pennant(['f1', 'f2', 'f3', 'f2'][i], [x, Y + 4.9, z], 2, 0.6, 0.3);
      return [x, Y + 4.3, z];
    });
    B.banners.bunting(tops[0], tops[2], 0.8, 22); B.banners.bunting(tops[1], tops[3], 0.8, 22);
  }

  // ---- Angler's End ----
  onDeck(B, 119.6, -51.4, -2.3, (K) => cargo(K, 2), { r: 1.0 });
  onDeck(B, 120.4, -48.5, HP, (K) => telescope(K), { r: 0.3 });
  onDeck(B, 116.2, -52.4, Math.PI, (K) => anglerSpot(K, wy - Y, 0, { stool: true, box: true }));
  onDeck(B, 112.4, -52.4, Math.PI, (K) => anglerSpot(K, wy - Y, 4, { twin: true }));
  onDeck(B, 117.6, -43.5, 0, (K) => { bollard(K); K.push(0.6, 0, -0.3); ropeCoil(K); K.pop(); });
  onDeck(B, 112.8, -44.4, Math.PI, (K, C) => { canopy(K, C.W, 1.2, 0.9, 2.6, PAINT.teal); K.push(0, 0, -0.4); plankBench(K); K.pop(); }, { box: [1.1, 0.6] });
  B.put(120.8, -52.8, 0, (K) => { const t = mast(K, 6); B.banners.sock(t, 2.2, 0.32); }, { y: Y, space: 0 });

  // ---- second landing ----
  onDeck(B, 59.5, 20.4, 0.8, (K) => cargo(K, 0), { r: 1.0 });
  onDeck(B, 68.6, 27.6, -2.4, (K) => cargo(K, 2), { r: 1.0 });
  onDeck(B, 59.6, 27.6, 2.3, (K) => potStack(K), { r: 0.8 });
  onDeck(B, 68.5, 19.6, Math.PI, (K) => anglerSpot(K, wy - Y, 2, { stool: true }));
    onDeck(B, 58.6, 25.9, -HP, (K) => anglerSpot(K, wy - Y, 1, { box: true }));
  {
    const K = B.K(64, 24), tops = [[58.2, 19.2], [69.8, 19.2], [69.8, 28.8], [58.2, 28.8]].map(([x, z]) => { K.mat(WOOD.dark, 'wood'); K.cyl(x, Y, z, 0.12, 0.08, 4.8, 7); return [x, Y + 4.6, z]; });
    lampString(K, tops[0], tops[2], 0.9, 9); lampString(K, tops[1], tops[3], 0.9, 9);
  }
  // jetty head
  onDeck(B, 89.9, 26.6, HP, (K) => anglerSpot(K, wy - Y, 3, { stool: true, box: true }));
  onDeck(B, 85, 26.9, 0, (K) => anglerSpot(K, wy - Y, 0));
  onDeck(B, 84.3, 21.2, 0.4, (K) => crabPot(K), { r: 0.5 });
  onDeck(B, 87.5, 26.9, 0, (K) => plankBench(K, 0x6a9ab0), { box: [1, 0.3] });

  // gear beside each fisherman
  const near = (p, dx, dz, ry, i) => onDeck(B, p[0] + dx, p[1] + dz, ry, (K) => anglerSpot(K, wy - Y, i, { box: true }));
  near(at.fisher1, 0.2, 2.2, HP, 2); near(at.fisher2, 0, -2.3, HP, 4);

  // scattered along the railings
  let n = 0;
  for (const b of deck.bays) {
    if (b.used || b.len < 2.2) continue;
    const x = b.x - b.nx * 0.6, z = b.z - b.nz * 0.6, ry = Math.atan2(b.nx, b.nz);
    if (Math.hypot(x - at.snorlax[0], z - at.snorlax[1]) < 8 || !B.clear(x, z, 3.5) || !B.free(x, z, 1.5)) continue;
    if (B.wet(b.x + b.nx * 5, b.z + b.nz * 5) > -1.5 || deck.P.inside(b.x + b.nx * 5, b.z + b.nz * 5)) continue;
    const r = B.roll();
    if (b.style === 'dock') continue;
    if (r < 0.16) onDeck(B, x, z, ry, (K) => anglerSpot(K, wy - Y, n++, { rail: b.rail, box: n % 2 === 0 }), { space: 4 });
    else if (r < 0.3) {
      // net hung to dry over the outside of the rail
      const K = B.K(b.x, b.z), o = 0.14, A = [b.a.px + b.dx * 0.3 + b.nx * o, Y + b.rail, b.a.pz + b.dz * 0.3 + b.nz * o], C = [b.b.px - b.dx * 0.3 + b.nx * o, Y + b.rail, b.b.pz - b.dz * 0.3 + b.nz * o];
      net(K, A, C, (u) => 1.0 + 0.6 * Math.sin(u * Math.PI), { out: [b.nx * 0.25, b.nz * 0.25], col: n++ % 2 ? 0x8ab0a0 : 0xd0bc90, cell: 0.36 });
      B.take(x, z, 3);
    } else if (r < 0.4) {
      // a crab pot lowered on a line
      const K = B.K(b.x, b.z), px = b.x + b.nx * 0.7, pz = b.z + b.nz * 0.7;
      K.mat(PAL.rope, 'rope'); K.tube([[b.x, Y + b.rail, b.z], [px, Y + 0.3, pz], [px, wy + 0.6, pz]], 0.02, 3);
      K.push(px, wy + 0.1, pz, ry); crabPot(K, 0); K.pop();
      B.take(x, z, 3);
    } else if (r < 0.47 && b.style === 'main') {
      onDeck(B, b.x - b.nx * 0.45, b.z - b.nz * 0.45, ry, (K) => { bucket(K, BRIGHTS[n++ % 6]); K.push(0.7, 0, 0); ropeCoil(K); K.pop(); }, { space: 3 });
    }
  }
}

function fleet(B) {
  const { wy } = B, F = B.fleet;
  moor(B, 70, -60.2, HP, 0, [70, -61.9]);
  moor(B, 56.2, 24, 0, 1, [57.9, 24]);
  moor(B, 116, -41.2, -HP, 2, [116, -42.9]);
  moor(B, 75.5, -75.8, HP, 3, [75.5, -74.1]);
  moor(B, 83.6, -40, 0.05, 4, [85.3, -40]);
  moor(B, 48, -20, Math.PI, 5, [46.3, -20]);
  moor(B, 54, -72, HP, 2, [54, -70.3]);
  moor(B, 100, -44.2, -HP, 1, [100, -45.9]);
  moor(B, 68.4, 35, 0.1, 0, [66.7, 35]);

  // boats riding at anchor
  const anchor = (x, z, ry, fn, s = 1, len = 3.5) => {
    F.moor(x, z, ry, fn, { s, amp: 0.07, lift: 0.1, r: 5 });
    const bx = x + Math.sin(ry) * (len * s + 2.5), bz = z + Math.cos(ry) * (len * s + 2.5);
    F.moor(bx, bz, 0, (K) => floatBall(K, PAINT.white), { amp: 0.06, lift: 0 });
    const K = B.K(x, z); K.mat(PAL.rope, 'rope'); K.tube(sag([x + Math.sin(ry) * len * s, wy + 1.1 * s, z + Math.cos(ry) * len * s], [bx, wy + 0.3, bz], 0.3, 6), 0.025, 3);
  };
  anchor(68, -46, 2.4, (K, W) => sailboat(K, W, 0xe85a44, 0x2c5c9a), 0.85);
  anchor(96, -82, 0.6, (K, W) => sailboat(K, W, 0x3a9a8a, 0x2f6a6a), 0.9);
  anchor(106, -66, -2.2, (K) => trawler(K, 0x3a8ac0));
  anchor(52, 10, 0.4, (K, W) => sailboat(K, W, 0xf0b83a, 0xb84a3a), 0.75);
  anchor(132, -30, 2.8, (K) => trawler(K, 0xd8603a));
  anchor(64, -18, -0.8, (K) => trawler(K, 0x4f9a6a), 0.9);
  moor(B, 54, -88, 0.7, 3); moor(B, 74, -34, 2, 5); moor(B, 46, 30, -0.5, 4);

  // under sail out on the open water
  F.cruise(150, -95, 22, 14, 2.2, 0.5, (K, W) => sailboat(K, W, 0x3a78c0, 0xc8452f), 1.1);
  F.cruise(160, 20, 14, 26, -2.0, 2, (K, W) => sailboat(K, W, 0xe85a44, 0x2c5c9a), 1.2);
  F.cruise(120, 70, 12, 16, 1.6, 4, (K) => trawler(K, 0xe0a040), 1.1);
  F.cruise(240, 40, 30, 50, 2.5, 1, (K, W) => sailboat(K, W, 0x5ab86a, 0x2c5c9a), 1.6);

  // channel buoys and the edge of the swimming water
  [[100, -96, PAINT.red], [128, -52, PAINT.red], [60, -84, PAINT.green], [78, -56, PAINT.yellow], [56, -14, PAINT.green], [74, 8, PAINT.yellow], [54, 34, PAINT.red], [112, -20, PAINT.green],
    [130, -8, PAINT.orange], [131, 12, PAINT.orange], [130, 32, PAINT.orange], [108, 35, PAINT.orange], [84, 35, PAINT.orange]].forEach(([x, z, c]) => F.moor(x, z, 0, (K) => buoy(K, c), { amp: 0.08, lift: 0, r: 1.5, s: 0.9 }));

  // lines of crab floats
  for (const [x, z, a, n] of [[48, -96, 0.5, 5], [84, -90, 1.2, 5], [124, -70, 0.3, 5], [104, -36, 0.8, 4], [36, -14, 1.5, 4], [44, 18, 1.3, 5], [74, 38, 0.2, 4]]) {
    for (let i = 0; i < n; i++) {
      const px = x + Math.cos(a) * i * 3.2, pz = z + Math.sin(a) * i * 3.2 + Math.sin(i) * 0.6;
      if (B.wet(px, pz) > -3 || B.deck(px, pz) < 3) continue;
      F.moor(px, pz, i, (K) => floatBall(K, BRIGHTS[(i + n) % 6]), { amp: 0.07, lift: 0, r: 0.5 });
    }
  }
  // mooring dolphins
  [[80, -78, 1], [60, -76, 0], [94, -72, 1], [82, -54, 0], [124, -40, 1], [124, -56, 0], [40, -74, 1], [50, -10, 0], [74, -10, 1], [58, 0, 0], [54, 16, 1], [73, 31, 0], [58, 36, 1], [96, 28, 1], [100, 2, 0]]
    .forEach(([x, z, bird], i) => { dolphin(B.K(x, z), wy, x, z, 2 + (i % 3) * 0.3, !!bird); B.foam.ellipse(x, z, 0.6, 0.6, 0.8, 0, 0.7); B.take(x, z, 1.5); });
}

function shores(B) {
  const { def: D, wy } = B, [I1, I2, I3] = D.plan.ISLETS;
  const ring = ([cx, cz, rx, rz], a, o) => [cx + Math.cos(a) * (rx + o), cz + Math.sin(a) * (rz + o)];
  const ok = (x, z, m = 1.5) => B.deck(x, z) > m && B.free(x, z, 0.5);

  // reeds and lilies around the islets
  for (const [I, dens] of [[I1, 0.7], [I2, 1.3], [I3, 0.15]]) {
    for (let i = 0; i < count(70 * dens); i++) {
      const a = B.rnd(0, TAU), [x, z] = ring(I, a, B.rnd(-1.2, 1.8));
      if (!ok(x, z, 1.2) || noise(x * 0.15, z * 0.15) < 0.35) continue;
      if (B.roll() < 0.22) B.put(x, z, a, (K) => cattails(K, 6, B.rnd(1.5, 2.1)), { y: Math.max(B.h(x, z), wy - 0.3), space: 0.6 });
      else B.plant('reeds', x, z, B.rnd(1, 1.6), { y: Math.max(B.h(x, z), wy - 0.35), space: 0.5 });
    }
    if (dens < 0.5) continue;
    for (let c = 0; c < 7 * dens; c++) {
      const a = B.rnd(0, TAU), [cx, cz] = ring(I, a, B.rnd(3, 5));
      for (let i = 0; i < count(6); i++) {
        const x = cx + B.rnd(-2.5, 2.5), z = cz + B.rnd(-2.5, 2.5), w = B.wet(x, z);
        if (w < -1.5 && w > -9 && ok(x, z, 1.5)) B.plant('lily', x, z, B.rnd(1.1, 1.9), { y: wy + 0.03, space: 0.7 });
      }
    }
  }

  // ---- first islet ----
  B.plant('willow', 77.5, -24, 1.15, { space: 2 });
  B.plant('palm', 80.5, -14.8, 1.0, { space: 2 });
  B.plant('boulder', 99, -19, 0.9, { space: 2 }); B.plant('rock', 98.5, -25, 1.3); B.plant('rock', 81, -28.5, 1.1);
  B.put(80, -21, HP, (K) => plankBench(K), { box: [1, 0.3], space: 1.2 });
  B.put(76.8, -19.5, 0.3, (K) => { K.push(0, 0.55, 0, 0, 0, Math.PI); rowboat(K, PAINT.red); K.pop(); }, { space: 2 });
  B.put(97.5, -15.5, 2.2, (K) => { castRod(K); K.push(0.7, 0, 0); bucket(K, PAINT.red); K.pop(); K.push(-0.2, 0, -1); stool(K); K.pop(); });
  B.put(93, -30.5, 0, (K) => gullPost(K, 1.3));
  for (let i = 0; i < count(14); i++) { const [x, z] = ring(I1, B.rnd(0, TAU), B.rnd(-6, -3)); if (ok(x, z, 2) && B.F.mask('tall', x, z) < 0.1 && B.F.mask('grass', x, z) > 0.6) B.plant(i % 4 ? 'flowers' : 'bush', x, z, B.rnd(0.8, 1.2), { tint: i % 4 ? B.pick([0, 1, 3]) : undefined, space: 0.8 }); }

  // ---- Reed Islet and the guru's shack ----
  shack(B, D.plan.hut);
  B.plant('willow', 35, -45, 1.2, { space: 2.5 });
  B.plant('birch', 36.5, -35, 0.9, { space: 2 });
  B.put(54.2, -40, -HP + 0.2, (K) => netRack(K, 3.4), { space: 2 });
  B.put(53, -35.5, -2.2, (K) => fishRack(K), { space: 1.6 });
  B.put(52.5, -43.2, -0.6, (K) => potStack(K), { space: 1 });
  B.put(40.5, -49.5, 0.3, (K) => cargo(K, 2), { space: 1.3 });
  B.put(55.5, -46, 2.6, (K) => { K.push(0, 0.15, 0, 0, 0.08, 0.12); rowboat(K, PAINT.teal); K.pop(); }, { space: 2 });
  B.put(50.5, -33, 0.8, (K) => { castRod(K); K.push(-0.7, 0, 0.2); bucket(K, PAINT.blue); K.pop(); K.push(0, 0, -1.1); stool(K); K.pop(); });
  B.put(48.5, -50.5, 0, (K) => { const t = mast(K, 6.5); B.banners.pennant('f2', t, 2.4, 0.7, 0.35); });
  for (let i = 0; i < count(16); i++) { const [x, z] = ring(I2, B.rnd(0, TAU), B.rnd(-6, -3)); if (ok(x, z, 2) && B.F.mask('tall', x, z) < 0.1 && B.F.mask('grass', x, z) > 0.6 && B.clear(x, z, 2.5)) B.plant(i % 3 ? 'flowers' : 'fern', x, z, B.rnd(0.9, 1.3), { tint: i % 3 ? B.pick([1, 3, 6]) : undefined, space: 0.8 }); }

  // ---- Driftwood Bar ----
  for (const [a, o, l] of [[0.3, -1.5, 3.4], [1.4, -1.8, 2.6], [2.6, -1.6, 3], [3.6, -1.5, 2.4], [4.6, -1.7, 3.6], [5.6, -1.4, 2.2]]) { const [x, z] = ring(I3, a, o); B.plant('driftwood', x, z, l / 2.6, { r: -a + HP + 0.3, space: 1.2 }); }
  B.put(118.3, 10, -2, (K) => beachSet(K, PAINT.orange), { space: 1.8 });
  B.put(109.5, 15.5, 0.9, (K) => towel(K, PAINT.teal), { y: B.h(109.5, 15.5) + 0.02 });
  B.put(108, 10, 0.5, (K) => sandcastle(K));
  B.put(113, 20.5, 0, (K) => gullPost(K, 1.5)); B.put(104, 11, 0, (K) => gullPost(K, 1.1));
  for (let i = 0; i < 12; i++) { const [x, z] = ring(I3, i * 0.55 + 0.2, -1.2 - (i % 4)); if (B.clear(x, z, 2)) B.plant('shells', x, z, 1.4); }
  for (const [a, s] of [[5.3, 1.05], [5.8, 0.85]]) { const [x, z] = ring(I3, a, -2.6); B.plant('palm', x, z, s, { r: Math.atan2(-Math.sin(a), Math.cos(a)) }); }
  for (let i = 0; i < 8; i++) { const [x, z] = ring(I3, 4.8 + i * 0.2, -2.4 - (i % 2) * 0.6); B.plant('dunegrass', x, z, 1.2); }
  B.rocks.block(121, 15, wy - 1, wy + 1.6, 1.6, { moss: 0.3 }); B.rocks.block(122.5, 17.5, wy - 1, wy + 0.8, 1.1); B.foam.ellipse(121.5, 16, 2, 2.6, 1.5);

  // ---- north shore ----
  B.put(85.5, -110, -0.5, (K) => netRack(K, 3.6), { space: 2.2 });
  B.put(84, -116, -1.2, (K) => cargo(K, 0), { space: 1.5 });
  B.put(80, -106.5, 0.6, (K) => { K.push(0, 0.2, 0, 0, 0.05, 0.1); rowboat(K, PAINT.blue); K.pop(); }, { space: 2 });
  B.put(56, -113, 0.9, (K, C) => shelter(C), { space: 2.5 });
  B.put(58.5, -107.5, 0.3, (K) => fishRack(K), { space: 1.6 });
  B.put(61.5, -106, -0.4, (K) => { castRod(K); K.push(0.7, 0, 0); bucket(K, PAINT.yellow); K.pop(); });
  B.put(77, -109.8, 0.5, (K) => { bucket(K, PAINT.teal); K.push(0.6, 0, -0.3); crabPot(K); K.pop(); });

  // ---- south shore ----
  B.put(52, 50, 1.2, (K) => netRack(K, 3.4), { space: 2 });
  B.put(55, 46.5, 2.6, (K) => cargo(K, 1), { space: 1.4 });
  B.put(77, 52, -1.3, (K) => fishRack(K), { space: 1.6 });
  B.put(75, 47, 2.4, (K) => { K.push(0, 0.2, 0, 0, 0.05, -0.1); rowboat(K, PAINT.yellow); K.pop(); }, { space: 2 });
  B.put(50, 55, 0, (K) => { const t = mast(K, 6); B.banners.sock(t, 2.2, 0.32); });

  // reeds, lilies and stones along the mainland shore
  for (let i = 0; i < count(2600); i++) {
    const x = B.rnd(10, 130), z = B.rnd(-112, 60), w = B.ctx.water(x, z);
    if (w < -6 || w > 2.5 || D.plan.ISLETS.some((I) => Math.hypot((x - I[0]) / I[2], (z - I[1]) / I[3]) < 1.8)) continue;
    if (!ok(x, z, 3) || B.walk(x, z) < 1.5) continue;
    const f = fbm(x * 0.06, z * 0.06, 2);
    if (w > -1.2 && w < 1.2) {
      if (f > 0.5) { if (B.roll() < 0.12) B.put(x, z, 0, (K) => cattails(K, 6, 1.9), { y: Math.max(B.h(x, z), wy - 0.3), space: 0.8 }); else B.plant('reeds', x, z, B.rnd(1, 1.7), { y: Math.max(B.h(x, z), wy - 0.35), space: 0.6 }); }
      else if (f < 0.4 && B.roll() < 0.5) B.plant(B.roll() < 0.2 ? 'boulder' : 'rock', x, z, B.rnd(0.7, 1.5), { space: 1.2 });
    } else if (w < -2 && f > 0.52 && x < 60) B.plant('lily', x, z, B.rnd(1.1, 1.8), { y: wy + 0.03, space: 0.8 });
  }
  // dune grass, driftwood and a few palms on the beaches
  for (let i = 0; i < count(1800); i++) {
    const x = B.rnd(10, 130), z = B.rnd(-112, 90), w = B.ctx.water(x, z);
    if (w < 1.5 || w > 12 || B.walk(x, z) < 1.5 || !ok(x, z, 3) || D.plan.ISLETS.some((I) => Math.hypot((x - I[0]) / I[2], (z - I[1]) / I[3]) < 1.3)) continue;
    const r = B.roll(), sand = B.F.mask('sand', x, z) > 0.4;
    if (sand && r < 0.5) B.plant('dunegrass', x, z, B.rnd(0.9, 1.5), { space: 0.6 });
    else if (sand && r < 0.6) B.plant('shells', x, z, 1.3);
    else if (sand && r < 0.65 && B.free(x, z, 1.5)) B.plant('driftwood', x, z, 1, { space: 1.5 });
    else if (z > 30 && w > 4 && r > 0.95 && B.free(x, z, 4)) B.plant('palm', x, z, B.rnd(0.9, 1.3), { space: 3 });
  }
}

function openSea(B) {
  lighthouse(B, ...SITES.light);
  const st = crag(B, 150, -30, 6, 9, { n: 6, sx: 1.2, moss: 0.5 }); st.put('pine', -0.5, 0, 1.0); st.put('bush', 1.5, 1, 1.4);
  crag(B, 160, -18, 3.2, 13, { n: 4, spread: 0.6 }).put('bush', 0, 0, 1.4);
  crag(B, 143, -18, 2.4, 4, { n: 3 });
  crag(B, 128, -112, 5, 7, { n: 6, moss: 0.5 }).put('pine', 0, 0, 1.0);
  crag(B, 136, -122, 3, 11, { n: 4 });
  const s2 = crag(B, 175, 70, 8, 10, { n: 7, sx: 1.3, moss: 0.5 }); s2.put('pine', -1, 0, 1.2); s2.put('tree', 2, 1, 0.9);
  crag(B, 190, 85, 4, 16, { n: 5 });
  crag(B, 230, -120, 9, 18, { n: 6, moss: 0.5 }).put('pine', 0, 0, 1.4);
  crag(B, 222, 15, 5, 14, { n: 5 });
  crag(B, 140, 55, 3, 5, { n: 4 });
  // a leaning pair of stacks
  B.rocks.block(205, -14, B.wy - 4, B.wy + 20, 5, { kind: 'tall', tilt: 0.05, lean: 0.12, ry: 0.4 });
  B.rocks.block(207, -24, B.wy - 4, B.wy + 12, 4, { kind: 'tall', tilt: 0.08, lean: -0.15, ry: 1.2 });
  B.rocks.block(201, -19, B.wy - 3, B.wy + 5, 4, { kind: 'round', moss: 0.5 });
  B.foam.ellipse(205, -19, 7, 10, 3);

  // a low sandy key to the south-east
  const K = B.kit(), I = islet(B, K, 150, 110, 16, 3, { sx: 1.3, seed: 4, flat: 0.3 });
  I.shore(5, 1.3);
  for (const [a, f, k, s] of [[0.5, 0.3, 'palm', 1.5], [2.5, 0.4, 'palm', 1.3], [4, 0.35, 'palm', 1.4], [3.2, 0.15, 'palm', 1.6], [1.5, 0.6, 'palmlet', 1.5], [3.3, 0.65, 'bush', 1.4], [5.5, 0.6, 'palmlet', 1.3]]) I.put(k, a, f, s);
  B.add(K, { far: 600 });
}

export function buildBay(B, deck) {
  dressDecks(B, deck);
  fleet(B);
  shores(B);
  openSea(B);
  B.object(gulls([[72, 13, -80, 14, 4], [112, 12, -48, 12, 4], [64, 12, 20, 13, 4], [100, 11, 10, 10, 3], [SITES.light[0], 34, SITES.light[1], 18, 5], [50, 12, -40, 10, 3]]), 400, sphere(100, 10, -30, 140));
  const spots = [[60, -92], [80, -86], [78, -78], [55, -60], [76, -52], [98, -58], [100, -38], [128, -46], [112, -60], [62, -30], [52, -22], [36, -20], [56, 4], [74, 14], [98, 16], [100, 28], [56, 32], [74, 36], [124, 4]];
  B.object(leapingFish(Q < 0.6 ? spots.filter((_, i) => i % 2) : spots, B.wy), 200, sphere(80, 0, -30, 90));
}
