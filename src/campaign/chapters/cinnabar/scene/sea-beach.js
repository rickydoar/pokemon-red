import { lantern, windowUnit, roundWindow, glass, gableRoof, gableFill } from '../../../../hd/town/parts.js';
import { barrel, crate } from '../../../../hd/town/props.js';
import { fbm, smooth, lerp } from '../../../../core.js';
import { SEA, gateRoad } from '../layout/sea.js';
import { C, BRIGHT, HIBISCUS, SFX, FX, WY, HP, TAU, count, face, curve, paint, gloss, lamp, wood, swimRing, lifeRing, piling, ropeWrap, rope, bamboo, torch, flag, flagPole, bunting, lanterns, board, thatchCone, surfboard, scallop } from './sea-kit.js';
import { beachSet, beachBall, towel, boardRack, cooler, sandcastle, volleyNet, hammock, driftwood, gull, rowboat, kayak, outrigger, sailboat, bobber, ropeCoil, flotsam } from './sea-props.js';
import { palm, leafy, duneGrass, shrub, cycad, bloom } from './sea-flora.js';

// The Fuchsia shore: pier, beach hut, lifeguard tower, the gate home and a palm-lined beach.

const PLANKS = [0xd0a070, 0xc4925e, 0xdcb080, 0xc89a68];

export function buildBeach(B) {
  const g = B.region('beach', 320), { K, L, rocks } = g;
  pier(B, K);
  gate(B, g);
  const [hx, hz] = SEA.hut, hry = face(hx, hz, 108, -74);
  B.at(K, hx, hz, hry, (K, S) => hut(B, K, S));
  B.take(hx, hz, 5);
  const [tx, tz] = SEA.tower;
  B.at(K, tx, tz, 0.25, (K, S) => tower(B, K, S));
  B.take(tx, tz, 3.5);
  B.take(SEA.sign[0], SEA.sign[1], 3.5);
  B.take(SEA.lifeguard[0], SEA.lifeguard[1], 3.5);

  // boardwalk from the gate toward the pier
  for (let z = -91; z < -71; z += 0.5) {
    const x = 104 + Math.sin(z * 0.15) * 0.3, y = B.h(x, z), sl = B.h(x, z + 0.5) - B.h(x, z - 0.5);
    wood(K, K.pick(PLANKS)); K.rbox(x + K.rnd(-0.05, 0.05), y + 0.0, z, 2.6 + K.rnd(-0.1, 0.1), 0.1, 0.42, -sl, K.rnd(-0.02, 0.02), 0, { b: 0.015, skip: 'y' });
  }
  // tiki torches lining the way
  for (const z of [-86, -74]) for (const s of [-1, 1]) {
    const x = 104 + s * 3.0; if (!B.clear(x, z, 2.5)) continue;
    torch(K, x, B.h(x, z), z); B.circ(x, z, 0.15); B.take(x, z, 0.8);
  }

  // umbrellas
  const sets = [[112.5, -73, C.coral], [120.5, -75, C.aqua], [86.5, -79.5, C.sun], [96.5, -84.5, C.pink], [123, -81, C.sky], [75, -84, C.orange], [131, -79, C.lime], [69, -88, C.pink]];
  sets.forEach(([x, z, c], i) => {
    B.at(K, x, z, face(x, z, x + (x - 104) * 0.3, z + 10), (K, S) => { beachSet(K, c, S.gy, i); if (B.edge(x, z) < 2) { S.circ(0, 0, 0.2); S.rect(1.0, 0.3, 0.35, 0.9, 0.15); } });
    B.take(x, z, 2.6);
  });
  B.at(K, 110, -70.5, 0.4, (K, S) => { sandcastle(K); S.circ(0, 0, 0.7); });
  B.take(110, -70.5, 1.5);
  B.at(K, 91, -82.5, 0.5, (K, S) => { boardRack(K, 4); S.rect(0, 0.1, 1.5, 0.4); });
  B.take(91, -82.5, 2);
  B.at(K, 95.5, -77.5, 0.6, (K, S) => { cooler(K, C.red); S.circ(0, 0, 0.4); });
  B.at(K, 108.5, -88, 0.3, (K, S) => { towel(K, 0, 0, 0, C.aqua, S.gy); });
  // volleyball on the west sand
  B.at(K, 80, -88, 0.6, (K, S) => { volleyNet(K, 7); S.circ(-3.5, 0, 0.2); S.circ(3.5, 0, 0.2); gloss(K, C.sun); K.ball(1.5, S.gy(1.5, 2.5) + 0.15, 2.5, 0.16, 0.16, 0.16, 8, 6); });
  B.take(80, -88, 4.5);
  // kayaks and a rowboat drawn up on the sand
  [[127, -74, C.sun], [128.3, -74.8, C.coral], [129.6, -75.6, C.aqua]].forEach(([x, z, c]) => B.at(K, x, z, 0.5, (K) => kayak(K, c)));
  B.take(128, -75, 3);
  B.at(K, 72, -79.5, -0.7, (K) => { K.push(0, 0.2, 0, 0, 0.05, 0.12); rowboat(K, C.coral); K.pop(); });
  B.take(72, -79.5, 2.5);

  // palms
  const palms = [[96.5, -92.5, 8.5], [111.5, -92.5, 9], [91, -89, 9], [121, -89, 8], [125.5, -86, 6.5], [84, -84.5, 8], [119.5, -80, 7], [86, -76.5, 6.5], [98.5, -69.8, 6.5], [115.5, -70.5, 7]];
  palms.forEach(([x, z, h], i) => {
    const dir = i < 2 ? (i ? -0.3 : Math.PI + 0.3) : Math.atan2(z + 100, x - 104) + (i % 2 ? 0.4 : -0.4);
    palm(K, L, x, B.h(x, z), z, { h, dir, lean: h * 0.25 });
    B.circ(x, z, 0.35); B.take(x, z, 1.2);
  });
  hammock(K, B.W, [121.2, B.h(121, -89) + 1.7, -88.8], [125.7, B.h(125.5, -86) + 1.6, -85.8], C.aqua);

  // grove behind and beside the beach
  const back = B.region('grove', 320);
  let n = 0;
  for (let i = 0; i < 500 && n < count(60); i++) {
    const x = B.rnd(40, 175), z = B.rnd(-125, -70), c = B.coast(x, z), e = B.edge(x, z);
    if (c > -5 || e < 2.5 || Math.abs(x - gateRoad(z)) < 9 || !B.free(x, z, 2.2)) continue;
    if (e > 30 && B.R() < 0.6) continue;
    const h = B.rnd(6, 11), y = B.h(x, z);
    palm(back.K, back.L, x, y, z, { h, lite: e > 12, dir: Math.atan2(z + 110, x - 104) + B.rnd(-0.8, 0.8) });
    B.take(x, z, 2.2); n++;
  }
  for (let i = 0; i < count(90); i++) {
    const x = B.rnd(55, 160), z = B.rnd(-115, -72), e = B.edge(x, z), c = B.coast(x, z);
    if (e < 1 || e > 22 || c > -4 || Math.abs(x - gateRoad(z)) < 4 || !B.free(x, z, 0.8)) continue;
    const y = B.h(x, z), r = B.R();
    if (c > -14 && z > -92) { if (r < 0.7) duneGrass(back.L, x, y, z, B.rnd(0.9, 1.5)); else cycad(back.L, x, y, z, B.rnd(0.8, 1.2)); }
    else if (r < 0.4) shrub(back.K, back.L, x, y, z, B.rnd(0.8, 1.4), B.R() < 0.7 ? HIBISCUS : null);
    else if (r < 0.7) leafy(back.L, x, y, z, B.rnd(1.1, 1.8));
    else cycad(back.L, x, y, z, B.rnd(1, 1.5));
  }
  // jungle on the headland
  for (let i = 0; i < count(200); i++) {
    const x = B.rnd(15, 185), z = B.rnd(-153, -95), e = B.edge(x, z);
    if (e < 14 || B.coast(x, z) > -8 || Math.abs(x - gateRoad(z)) < 7 || !B.free(x, z, 3)) continue;
    const r = B.R();
    B.add(r < 0.12 ? 'blossom' : r < 0.3 ? 'canopy' : r < 0.75 ? 'tree' : 'bush', x, z, r < 0.75 ? B.rnd(1, 1.6) : B.rnd(1.5, 2.5), { space: 3.5 });
  }
  for (let i = 0; i < count(40); i++) {
    const x = B.rnd(70, 140), z = B.rnd(-110, -90);
    if (B.edge(x, z) > 1 && B.F.mask('grass', x, z) > 0.7 && B.free(x, z, 0.5)) B.add(B.R() < 0.5 ? 'fern' : 'flowers', x, z, B.rnd(1, 1.5), { tint: B.pick([2, 5, 7, 1]) });
  }
  // rope fence edging the back of the beach
  fence(B, K, [[99, -91.5], [93, -91.5], [87, -89], [82, -85]]);
  fence(B, K, [[109, -91.5], [115, -91.8], [121, -91.5]]);

  // headland rocks
  for (const [x, z, r, h] of [[60, -84, 4, 5], [56, -92, 5, 8], [150, -86, 4, 6], [154, -94, 5, 9], [66, -76, 2, 1.5], [143, -78, 2.2, 2]]) {
    rocks.stack(x, z, r, h, { turf: 0.5 }); B.fx.foam(x, z, r * 1.2, r * 1.2, 2);
  }
  for (const [x, z, a] of [[78, -76, 0.5], [136, -78, -0.6], [64, -86, 1]]) B.at(K, x, z, a, (K) => driftwood(K, 3.5, 0.25));
  flotsam(B, K, 104, -76, 24, 9, 60);
  // odds and ends on the open sand
  for (const [x, z, r, c] of [[99, -80, 0.4, C.coral], [109, -83, -0.3, C.sun], [94, -70.5, 0.2, C.lime], [116, -77, 0.8, C.pink]]) B.at(K, x, z, r, (K, S) => towel(K, 0, 0, 0, c, S.gy));
  B.at(K, 100.5, -79, 0, (K) => beachBall(K, 0, 0.24, 0, 0.26));
  B.at(K, 107.8, -80.5, 0.7, (K) => { K.push(0, 0.08, 1.1, 0, -HP); surfboard(K, 0, 0, 0, 2.2, C.orange); K.pop(); });
  for (const [x, z] of [[100, -90.5], [108, -90.5], [113, -80.5], [94.5, -87], [89, -86.5]]) { shrub(K, L, x, B.h(x, z), z, 0.7, HIBISCUS); if (B.edge(x, z) < 0) B.circ(x, z, 0.5); }

  // swim line and boats off the beach
  for (const s of [-1, 1]) for (let i = 0; i < 9; i++) {
    const x = 104 + s * (21 + i * 2.2), z = -60 - i * 1.2 + Math.sin((i / 8) * Math.PI) * 2;
    B.float(x, z, 0, (K) => bobber(K, i % 2 ? C.white : C.orange, 0.28), { amp: 0.06 });
  }
  B.float(76, -66, 1.2, (K, W) => outrigger(K, W, C.coral), { amp: 0.06 });
  B.float(132, -66, -1.9, (K, W) => outrigger(K, W, C.aqua), { amp: 0.06 });
  B.float(62, -62, 0.8, (K, W) => sailboat(K, W, C.sun, C.teal), { amp: 0.07 });
  B.float(148, -70, -0.6, (K, W) => sailboat(K, W, C.pink, C.navy), { amp: 0.07 });
  B.float(80, -60, 0, (K) => swimRing(K, 0, 0.1, 0, 0.7, 0.28, C.pink), { amp: 0.08 });
  B.float(127, -58, 0, (K) => swimRing(K, 0, 0.1, 0, 0.7, 0.28, C.sun), { amp: 0.08 });
  mainland(B, back.K);
}

function fence(B, K, pts) {
  let prev = null;
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, az] = pts[i], [bx, bz] = pts[i + 1], n = Math.ceil(Math.hypot(bx - ax, bz - az) / 2.6);
    for (let k = i ? 1 : 0; k <= n; k++) {
      const x = lerp(ax, bx, k / n), z = lerp(az, bz, k / n), y = B.h(x, z);
      piling(K, x, z, y - 0.4, y + 1.0, 0.1, WY - 5, C.drift);
      ropeWrap(K, x, y + 0.78, z, 0.1, 2);
      if (prev) rope(K, prev, [x, y + 0.85, z], 0.25);
      prev = [x, y + 0.85, z];
    }
  }
}

// ---------------- pier ----------------
function pier(B, K) {
  const d = B.D.decks[0], [x, zc, hw, hd] = d.rect, y = d.y;
  B.at(K, x, zc, 0, (K, S) => {
    const wy = WY - y, n = Math.round((hd * 2) / 0.4), pw = (hd * 2) / n;
    for (let i = 0; i < n; i++) {
      wood(K, K.pick(PLANKS));
      K.rbox(K.rnd(-0.03, 0.03), -0.06, -hd + (i + 0.5) * pw, hw * 2 + K.rnd(0, 0.1), 0.12, pw - 0.03, 0, K.rnd(-0.006, 0.006), 0, { b: 0.02, skip: 'y' });
    }
    K.mat(0x6a4a34, 'wood'); K.box(0, -0.15, 0, hw * 2 - 0.1, 0.05, hd * 2, { b: 0 });
    wood(K, C.woodDark); for (const a of [-hw + 0.15, 0, hw - 0.15]) K.box(a, -0.3, 0, 0.2, 0.3, hd * 2, { grain: 2, b: 0 });
    paint(K, C.white); for (const s of [-1, 1]) K.box(s * (hw + 0.04), -0.12, 0, 0.08, 0.22, hd * 2, { b: 0.01 });
    // ramp onto the sand
    for (let i = 0; i < 4; i++) { const z = -hd - 0.22 - i * 0.45, gy = S.gy(0, z); wood(K, K.pick(PLANKS)); K.box(0, Math.max(gy, -0.1 - i * 0.1) - 0.1, z, hw * 2, 0.2, 0.43, { b: 0.02 }); }
    const bays = 6, st = (hd * 2 - 0.6) / bays;
    for (let i = 0; i <= bays; i++) {
      const z = -hd + 0.3 + i * st, end = i === bays, start = i === 0, mid = i === 3;
      wood(K, C.woodDark); K.box(0, -0.55, z, hw * 2 + 0.6, 0.25, 0.25, { b: 0 });
      for (const s of [-1, 1]) {
        const a = s * (hw + 0.15), tall = end || start || mid, top = start ? 4.4 : tall ? 2.8 : 1.05, r = tall ? 0.2 : 0.16;
        piling(K, a, z, Math.min(-1.5, S.gy(a, z) - 0.6), top, r, wy);
        ropeWrap(K, a, 0.8, z, r);
        if (i > 1) B.fx.foam(x + a, zc + z, r, r, 0.5, { k: 0.7 });
        if (end || mid) {
          paint(K, C.teal); K.lathe(a, top, z, [[r * 1.15, 0], [r * 1.15, 0.08], [0, 0.3]], 8);
          K.mat(C.iron); K.tube(curve([[a, top - 0.3, z], [a - s * 0.25, top + 0.1, z], [a - s * 0.6, top + 0.1, z], [a - s * 0.7, top - 0.05, z]], 6), 0.03, 4);
          lantern(K, a - s * 0.7, top - 0.35, z, 1.3);
        }
        if (end) { paint(K, C.white); K.cyl(a, top, z, 0.04, 0.03, 1.7, 5); flag(K, B.W, a, top + 1.6, z, 1.3, 0.5, [s < 0 ? C.red : 0x3ab86a, C.white], { pennant: true }); }
        // rails stop short of the end so swimmers can step off either side
        if (i < bays - 1) {
          rope(K, [a, 0.9, z], [a, 0.9, z + st], 0.3, 0.035);
          rope(K, [a, 0.48, z], [a, 0.48, z + st], 0.18, 0.025);
        }
        if (i === 1 || i === 4) { K.push(a + s * 0.2, 0.6, z + st / 2, s * HP); lifeRing(K, 0, 0, 0, 0.36); K.pop(); }
        if (!tall && i === 5) gull(K, a, top, z, s * 2);
      }
    }
    for (const s of [-1, 1]) S.rect(s * (hw + 0.2), -hd + 0.3 + (st * (bays - 1)) / 2, 0.12, (st * (bays - 1)) / 2);
    // arch over the foot of the pier
    const z0 = -hd + 0.3;
    wood(K, C.woodDark);
    K.sweep(Array.from({ length: 13 }, (_, i) => { const t = i / 12 * 2 - 1; return [t * (hw + 0.8), 4.2 + (1 - t * t) * 0.5, z0]; }), [[-0.15, -0.15], [0.15, -0.15], [0.15, 0.15], [-0.15, 0.15]]);
    for (const s of [-1, 1]) rope(K, [s * 1.2, 4.55, z0], [s * 1.2, 4.0, z0], 0, 0.025);
    board(B, K, 'ROUTE 19', 0, 3.65, z0 - 0.06, 3.0, 0.75, { back: true, frame: C.white, style: { bg: '#1f9aa8', fg: '#fff8e8', edge: '#ffd060' } });
    K.push(0, 4.75, z0); scallop(K, 0.7, 0xffb0a0); K.pop();
    for (const s of [-1, 1]) bunting(K, B.W, [s * (hw + 0.15), 4.1, z0], [s * (hw + 0.15), 2.9, -hd + 0.3 + st * 3], 0.5, 14);
    // ladder off the end
    paint(K, 0xd8e0e8);
    for (const s of [-0.35, 0.35]) K.tube(curve([[s, 0, hd - 0.3], [s, 0.8, hd - 0.2], [s, 0.8, hd + 0.15], [s, 0, hd + 0.2], [s, wy - 1, hd + 0.2]], 10), 0.03, 5);
    for (let k = 0; k < 4; k++) K.rod([-0.35, -0.3 - k * 0.35, hd + 0.2], [0.35, -0.3 - k * 0.35, hd + 0.2], 0.025, 0.025, 4);
    // cargo on a side platform outside the walkway
    const px = hw + 1.3, pz = -2;
    K.mat(0xc4925e, 'planks'); K.box(px, -0.25, pz, 2.2, 0.2, 4, { b: 0.02 });
    for (const q of [-1, 1]) piling(K, px + 1.05, pz + q * 1.9, -5, 0.5, 0.14, wy);
    K.push(px + 0.2, -0.15, pz - 1.2); barrel(K, 0.9); K.pop();
    K.push(px + 0.1, -0.15, pz, 0.3); crate(K, 0.8); K.pop();
    K.push(px + 0.1, 0.65, pz, 0.8); crate(K, 0.55); K.pop();
    K.push(px + 0.3, -0.15, pz + 1.2); ropeCoil(K); K.pop();
    K.push(px - 0.3, -0.15, pz + 1.3, 0.4); cooler(K, C.sky); K.pop();
    S.rect(px, pz, 1.1, 2);
  }, y);
  B.float(x - hw - 2.2, zc + 1, 0.1, (K) => rowboat(K, C.coral), { amp: 0.05 });
  B.rect(x - hw - 2.2, zc + 1, 0.8, 1.9);
  rope(K, [x - hw - 0.15, y + 0.8, zc + 3], [x - hw - 2.0, WY + 0.5, zc + 2.8], 0.2);
}

// ---------------- gate ----------------
function gate(B, { K, L }) {
  const [x, z0] = SEA.arrive, z = z0 - 4.5, hw = 4.2;
  B.at(K, x, z, 0, (K, S) => {
    for (const s of [-1, 1]) {
      const a = s * hw;
      K.mat(0xd8c8b0, 'masonry'); K.cyl(a, -0.6, 0, 0.75, 0.65, 1.8, 10, { k0: 0.7 });
      K.mat(0xeee2cc, 'stone'); K.cyl(a, 1.2, 0, 0.78, 0.75, 0.2, 10);
      for (let i = 0; i < 3; i++) { const t = (i / 3) * TAU; bamboo(K, [a + Math.cos(t) * 0.2, 1.3, Math.sin(t) * 0.2], [a + Math.cos(t) * 0.16, 6.4, Math.sin(t) * 0.16], 0.17); }
      for (const y of [2, 3.4, 4.8]) ropeWrap(K, a, y, 0, 0.36, 3);
      // hibiscus garland
      for (let i = 0; i < count(16); i++) {
        const t = i / count(16), an = t * 12, r = 0.42;
        const p = K.world(a + Math.cos(an) * r, 1.6 + t * 3.6, Math.sin(an) * r);
        bloom(L, p.x, p.y, p.z, 0.2, HIBISCUS[i % 4], Math.cos(an), 0.2, Math.sin(an));
        K.mat(0x3f8a3c, 'leaf', FX.leaf); K.ball(a + Math.cos(an + 0.6) * 0.36, 1.7 + t * 3.6, Math.sin(an + 0.6) * 0.36, 0.16, 0.12, 0.16, 5, 3);
      }
      K.mat(C.iron); K.rod([a, 3.6, 0.3], [a, 3.6, 0.9], 0.03, 0.03, 4);
      lantern(K, a, 3.3, 0.9, 1.5);
      S.circ(a, 0, 0.8, 7);
      for (const q of [-1, 1]) { const p = K.world(a + s * 1.3, 0, q * 0.9); shrub(K, L, p.x, B.h(p.x, p.z), p.z, 0.8, HIBISCUS); }
      torch(K, a + s * 2.6, S.gy(a + s * 2.6, 1.5), 1.5, 2.4);
    }
    // lintel and tiled roof in Fuchsia pink
    bamboo(K, [-hw - 1.2, 5.6, 0], [hw + 1.2, 5.6, 0], 0.22);
    bamboo(K, [-hw - 0.6, 6.3, 0], [hw + 0.6, 6.3, 0], 0.18);
    gableRoof(K, { hl: hw + 0.6, hd: 0.6, y: 6.5, rise: 1.3, over: 0.7, gover: 0.7, thick: 0.2, flare: 0.5, sagY: 0.3, col: C.magenta, alt: 0xe8609a, trim: C.white, under: C.woodLight, barge: C.white, arch: 0.07, tw: 0.55, step: 0.4, ridge: 0xa83070, lite: true });
    K.mat(C.woodDark, 'wood'); K.push(0, 0, 0, HP); K.extrude([[-0.6, 6.45], [0.6, 6.45], [0, 7.7]], -hw - 0.6, hw + 0.6, { b: 0 }); K.pop();
    // crest: a hibiscus medallion
    for (const f of [0, Math.PI]) {
      K.push(0, 7.1, 0, f);
      paint(K, C.white); K.push(0, 0, 1.0, 0, HP); K.cyl(0, 0, 0, 0.85, 0.85, 0.2, 20, { bottom: true }); K.pop();
      for (let i = 0; i < 5; i++) { const t = (i / 5) * TAU + HP; paint(K, C.pink); K.push(Math.cos(t) * 0.36, Math.sin(t) * 0.36, 1.22, 0, 0, t); K.ball(0, 0, 0, 0.32, 0.24, 0.06, 8, 5); K.pop(); }
      gloss(K, C.sun); K.ball(0, 0, 1.3, 0.14, 0.14, 0.08, 8, 5);
      K.pop();
    }
    for (const s of [-1, 1]) {
      rope(K, [s * 1.8, 5.5, 0], [s * 1.8, 5.1, 0], 0, 0.03);
      flagPole(K, B.W, s * (hw + 1.0), 7.2, 0, 2.4, 1.6, 0.7, [C.pink, C.white], { pennant: true });
    }
    board(B, K, 'FUCHSIA CITY', 0, 4.65, -0.07, 4.4, 0.95, { d: 0.14, back: 'SUNNY SHORE', frame: C.white, style: { bg: '#c83a80', fg: '#fff8f0', edge: '#ffd0e4' } });
  });
  B.take(x, z, 7);
  // torches up the road
  for (let k = 1; k < 6; k++) for (const s of [-1, 1]) { const rz = z - k * 8, rx = gateRoad(rz) + s * 3.2; torch(K, rx, B.h(rx, rz), rz, 2.3); }
}

// ---------------- hut ----------------
function hut(B, K, S) {
  const hw = 2.6, hd = 1.9, f = 0.5, H = 3.0;
  // stilts and deck
  for (const a of [-1, 0, 1]) for (const b of [-1, 1]) piling(K, a * (hw + 0.2), b * (hd + 0.2) + (b > 0 ? 1.2 : 0), -0.8, f, 0.14, -5);
  K.mat(C.woodLight, 'planks'); K.box(0, f - 0.1, 0.6, hw * 2 + 0.8, 0.2, hd * 2 + 2.0, { b: 0.03 });
  for (let i = 0; i < 2; i++) { wood(K); K.box(0, f - 0.3 - i * 0.2, hd + 1.8 + i * 0.35, 2.2, 0.2, 0.4, { b: 0.02 }); }
  // striped board walls
  const cols = [0x7ad8d0, 0xfff4dc];
  const side = (len, i) => {
    const n = Math.round(len / 0.4);
    for (let k = 0; k < n; k++) {
      const u = -len / 2 + (k + 0.5) * (len / n);
      if (i === 0 && Math.abs(u) < 1.5) { K.mat(K.vary(cols[k % 2], 0.04), 'wood'); K.box(u, f + 0.5, 0, len / n - 0.01, 1.0, 0.12, { b: 0.01, grain: 1, ao: 0.2 }); continue; }
      K.mat(K.vary(cols[k % 2], 0.04), 'wood'); K.box(u, f + H / 2 - 0.25, 0, len / n - 0.01, H - 0.5, 0.12, { b: 0.01, grain: 1, ao: 0.2 });
    }
  };
  for (let i = 0; i < 4; i++) { K.push(0, 0, 0, i * HP); K.push(0, 0, i % 2 ? hw : hd); side(i % 2 ? hd * 2 : hw * 2, i); K.pop(); K.pop(); }
  const top = f + H - 0.5;
  for (const a of [-1, 1]) for (const b of [-1, 1]) bamboo(K, [a * hw, f, b * hd], [a * hw, top + 0.2, b * hd], 0.14);
  bamboo(K, [-hw, top, hd], [hw, top, hd], 0.13);
  // serving hatch with a warm interior
  K.mat(0x8a5a40, 'planks'); K.box(0, f + 1.75, hd - 1.2, 3.2, 1.6, 0.1, { b: 0 });
  for (const s of [-1, 1]) K.box(s * 1.55, f + 1.75, hd - 0.6, 0.1, 1.6, 1.2, { b: 0 });
  K.box(0, top - 0.05, hd - 0.6, 3.2, 0.1, 1.2, { b: 0 });
  lamp(K, 0xc88a50); K.face([[-1.5, f + 1.0, hd - 1.14], [1.5, f + 1.0, hd - 1.14], [1.5, top - 0.1, hd - 1.14], [-1.5, top - 0.1, hd - 1.14]], [0, 0, 1], [0.5, 0.5, 0.8, 0.8]);
  wood(K, C.woodDark); K.box(0, f + 1.6, hd - 1.0, 3, 0.06, 0.3, { b: 0 });
  for (let i = 0; i < 9; i++) { gloss(K, BRIGHT[i % 6]); K.lathe(-1.3 + i * 0.32, f + 1.63, hd - 1.0, [[0.07, 0], [0.07, 0.22], [0.03, 0.3], [0.03, 0.38], [0, 0.38]], 6); }
  wood(K, C.woodLight); K.box(0, f + 1.05, hd + 0.15, 3.5, 0.1, 0.7, { b: 0.03 });
  // coconut drinks and fruit on the counter
  for (let i = 0; i < 4; i++) {
    const u = -1.2 + i * 0.5;
    K.mat(0x7a9a40, 'plain', FX.gloss); K.ball(u, f + 1.24, hd + 0.25, 0.14, 0.15, 0.14, 8, 5);
    paint(K, BRIGHT[i]); K.rod([u, f + 1.3, hd + 0.25], [u + 0.08, f + 1.55, hd + 0.25], 0.012, 0.012, 3);
    K.cyl(u - 0.05, f + 1.45, hd + 0.2, 0.1, 0, 0.06, 6);
  }
  for (let i = 0; i < 6; i++) { gloss(K, i % 2 ? C.orange : C.sun); K.ball(0.9 + (i % 3) * 0.2, f + 1.2 + (i > 2 ? 0.14 : 0) - (i > 4 ? 0.14 : 0), hd + 0.2 + (i > 4 ? 0.15 : 0), 0.11, 0.11, 0.11, 6, 4); }
  for (const u of [-1.1, 0, 1.1]) { bamboo(K, [u, f, hd + 0.95], [u, f + 0.7, hd + 0.95], 0.06); paint(K, C.coral); K.cyl(u, f + 0.7, hd + 0.95, 0.24, 0.24, 0.1, 10, { bottom: true }); }
  // striped awning
  K.mat(C.white, 'cloth');
  K.cells(10, 2, (u, v) => [(u - 0.5) * 4, top + 0.05 - v * 0.45, hd + v * 1.5], (i) => (i % 2 ? C.white : C.coral), { two: true });
  for (let i = 0; i < 10; i++) { K.col(i % 2 ? C.white : C.coral); K.grid(2, 1, (u, v) => [((i + u) / 10 - 0.5) * 4, top - 0.4 - v * (0.12 + 0.1 * Math.sin(u * Math.PI)), hd + 1.5], { two: true }); }
  for (const s of [-1, 1]) bamboo(K, [s * 2.0, f, hd + 1.45], [s * 2.0, top - 0.4, hd + 1.45], 0.07);
  lanterns(K, [-2, top - 0.6, hd + 1.5], [2, top - 0.6, hd + 1.5], 0.15, 6);
  // thatch
  thatchCone(K, 0, top + 0.05, 0, 3.9, 3.0, { sx: 1.1, sz: 0.9, seg: 24, tiers: 5 });
  K.mat(C.woodDark, 'planks'); K.box(0, top + 0.1, 0, hw * 2, 0.2, hd * 2, { b: 0 });
  board(B, K, 'COCO SHACK', 0, top + 0.75, hd + 1.25, 2.8, 0.7, { frame: C.woodDark, style: { bg: '#ff7a5c', fg: '#fffbe8', edge: '#fff0c0' } });
  wood(K, C.woodDark); for (const s of [-1, 1]) K.rod([s * 1.2, top + 0.6, hd + 1.25], [s * 1.2, top + 0.6, hd], 0.05, 0.05, 4);
  flagPole(K, B.W, 0, top + 3.2, 0, 1.6, 1.2, 0.5, [C.sun, C.coral], { pennant: true });
  // sides
  K.push(hw + 0.07, 0, 0, HP); windowUnit(K, 0, f + 1.5, 1.2, 1.0, { flat: true, shutter: C.coral, louver: true, flowers: HIBISCUS }); K.pop();
  K.push(0, 0, -hd - 0.07, Math.PI); windowUnit(K, -1, f + 1.5, 1.1, 1.0, { flat: true, shutter: C.coral }); roundWindow(K, 1.2, f + 1.6, 0.35, { lit: true }); K.pop();
  for (let i = 0; i < 3; i++) surfboard(K, -hw - 0.55, 0, -1.1 + i * 0.9, 2.4 + (i % 2) * 0.3, [C.sun, C.pink, C.sky][i], C.white, -HP, -0.2);
  K.push(hw + 0.8, 0, 1.2); barrel(K, 0.9); K.pop();
  K.push(hw + 0.9, 0, 0.2, 0.3); crate(K, 0.7); K.pop();
  K.push(-hw - 0.1, 0, 0, -HP); lifeRing(K, 0, f + 2.1, 0.1, 0.3); K.pop();
  S.rect(0, 0.55, hw + 0.3, hd + 0.75, 0, 5);
  S.circ(hw + 0.85, 0.7, 0.6);
}

// ---------------- lifeguard tower ----------------
function tower(B, K, S) {
  const f = 2.6, w = 1.4;
  for (const a of [-1, 1]) for (const b of [-1, 1]) {
    K.mat(C.white, 'wood'); K.beam([a * 1.7, -0.5, b * 1.7], [a * 1.25, f, b * 1.25], 0.2, 0.2);
    K.beam([a * 1.6, 0.3, b * 1.6], [-a * 1.3, f - 0.2, b * 1.3], 0.08, 0.12, { b: 0 });
    K.beam([a * 1.6, 0.3, b * 1.6], [a * 1.3, f - 0.2, -b * 1.3], 0.08, 0.12, { b: 0 });
  }
  K.mat(C.woodLight, 'planks'); K.box(0, f, 0.3, 3.6, 0.18, 4.0, { b: 0.03 });
  paint(K, C.red); K.box(0, f - 0.02, 0.3, 3.7, 0.12, 4.1, { b: 0.02 });
  // cabin
  const y = f + 0.09, cz = -0.3;
  K.mat(0xfff0c8, 'boards'); K.box(0, y + 0.5, cz, w * 2, 1.0, w * 2, { b: 0.03 });
  K.mat(C.red, 'boards'); K.box(0, y + 0.55, cz, w * 2 + 0.04, 0.3, w * 2 + 0.04, { b: 0 });
  for (const a of [-1, 1]) for (const b of [-1, 1]) { K.mat(C.white, 'wood'); K.box(a * (w - 0.06), y + 1.2, cz + b * (w - 0.06), 0.16, 2.4, 0.16); }
  for (let i = 0; i < 4; i++) {
    K.push(0, y, cz, i * HP);
    glass(K, [[-w + 0.1, 1.0], [w - 0.1, 1.0], [w - 0.1, 2.2], [-w + 0.1, 2.2]], w - 0.05, false);
    K.mat(C.white, 'wood'); K.box(0, 1.6, w - 0.03, 0.07, 1.2, 0.07, { b: 0 }); K.box(0, 1.02, w, w * 2 + 0.1, 0.1, 0.2, { b: 0.02 });
    K.pop();
  }
  K.mat(0xfff0c8, 'boards'); K.box(0, y + 2.35, cz, w * 2, 0.3, w * 2, { b: 0 });
  // roof
  K.push(0, 0, cz, HP);
  const R = gableRoof(K, { hl: w, hd: w, y: y + 2.5, rise: 1.1, over: 0.6, gover: 0.7, thick: 0.16, flare: 0.3, sagY: 0, col: C.red, alt: 0xf06a50, trim: C.white, under: C.woodLight, barge: C.white, tw: 0.5, step: 0.38, lite: true, rafters: false });
  K.pop();
  for (const s of [0, Math.PI]) { K.push(0, 0, cz, s); K.push(0, 0, w); K.mat(0xfff0c8, 'boards'); gableFill(K, R, w, y + 2.5, w); K.pop(); K.pop(); }
  // red cross medallion
  K.push(0, y + 2.95, cz + w + 0.02);
  paint(K, C.white); K.push(0, 0, 0, 0, HP); K.cyl(0, 0, 0, 0.36, 0.36, 0.06, 16); K.pop();
  paint(K, C.red); K.box(0, 0, 0.08, 0.44, 0.14, 0.04, { b: 0 }); K.box(0, 0, 0.08, 0.14, 0.44, 0.04, { b: 0 });
  K.pop();
  // railing
  K.mat(C.white, 'wood');
  const rail = (a, b) => { K.beam([a[0], y + 0.95, a[1]], [b[0], y + 0.95, b[1]], 0.1, 0.08, { b: 0.01 }); K.beam([a[0], y + 0.5, a[1]], [b[0], y + 0.5, b[1]], 0.06, 0.06, { b: 0 }); for (const p of [a, b]) K.box(p[0], y + 0.5, p[1], 0.1, 1.0, 0.1, { b: 0.01 }); };
  rail([-1.75, 2.25], [1.75, 2.25]); rail([1.75, 2.25], [1.75, -1.65]); rail([-1.75, 2.25], [-1.75, -0.4]);
  board(B, K, 'LIFEGUARD', 0, y + 0.55, 2.3, 2.4, 0.55, { frame: C.white, f: 0.06, style: { bg: '#e8483a', fg: '#ffffff' } });
  K.push(1.82, y + 0.5, 0.6, HP); lifeRing(K, 0, 0, 0, 0.36); K.pop();
  // ramp down the west side
  const r0 = [-2.3, f, -1.0], r1 = [-2.3, -0.1, 3.6];
  K.mat(C.woodLight, 'planks'); K.beam(r0, r1, 1.0, 0.12);
  K.box(-2.0, f, -1.2, 1.6, 0.16, 0.9, { b: 0.02 });
  K.mat(C.white, 'wood'); K.beam([-2.8, f + 0.95, -1.0], [-2.8, 0.9, 3.6], 0.08, 0.08, { b: 0 });
  for (const t of [0, 0.5, 1]) { const p = r0.map((v, i) => lerp(v, r1[i], t)); K.box(-2.8, p[1] / 2 + 0.4, p[2], 0.1, p[1] + 1.2, 0.1, { b: 0 }); }
  // rescue board and can
  surfboard(K, -0.6, -0.1, 2.3, 2.8, C.sun, C.red, 0, -0.25);
  gloss(K, C.red); K.push(1.0, 1.3, 1.75, 0, 0, 0.3); K.ball(0, 0, 0, 0.16, 0.45, 0.12, 8, 6); K.pop();
  // megaphone and binocular stand
  paint(K, C.orange); K.rod([1.2, y + 1.15, 2.0], [1.3, y + 1.2, 2.5], 0.06, 0.18, 8);
  flagPole(K, B.W, 0, y + 3.6, cz, 2.2, 1.5, 0.9, [C.red, C.sun]);
  S.rect(0, 0.2, 1.7, 1.8, 0, 6);
  S.rect(-2.3, 1.3, 0.5, 2.3);
}

/** Coarse land carrying the mainland on past the edge of the terrain. */
function mainland(B, K) {
  const F = B.F, x1 = F.x0 + F.w, z0 = F.z0, nx = 60, nz = 36;
  const X0 = -120, X1 = 420, Z0 = -420, Z1 = -90;
  const inside = (x, z) => x >= F.x0 && x <= x1 && z >= z0;
  const H = (x, z) => {
    const cx = Math.min(x1, Math.max(F.x0, x)), cz = Math.max(z0, z), out = Math.hypot(x - cx, z - cz);
    const edge = F.height(cx, cz);
    const coastZ = -105 - Math.max(0, 40 - x) * 0.9 - Math.max(0, x - 180) * 0.5;
    const far = lerp(-6, 14 + fbm(x * 0.012, z * 0.012, 3) * 40, smooth(0, 90, coastZ - z));
    if (inside(x, z)) return edge - 1.5;
    const rim = smooth(0, 80, Math.min(x - X0, X1 - x, z - Z0));
    return lerp(-8, lerp(edge - 0.3, far, smooth(0, 80, out)), rim);
  };
  K.mat(0xffffff, 'plain', SFX.ground);
  const base = K.n;
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
    const x = lerp(X0, X1, i / nx), z = lerp(Z0, Z1, j / nz), y = H(x, z), e = 6;
    K.rawUV(K.v(x, y, z, H(x - e, z) - H(x + e, z), 2 * e, H(x, z - e) - H(x, z + e), 0, 0, 0.85), smooth(0.5, 3, y), smooth(0.5, -0.8, y));
  }
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const xa = lerp(X0, X1, i / nx), xb = lerp(X0, X1, (i + 1) / nx), za = lerp(Z0, Z1, j / nz);
    if (inside(xa, za) && inside(xb, za)) continue;
    const a = base + j * (nx + 1) + i; K.quad(a, a + 1, a + nx + 2, a + nx + 1);
  }
}
