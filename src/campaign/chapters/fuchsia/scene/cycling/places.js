import { bench, crate, railFence, routeLantern, signpost, hayBale, cart } from '../../../../../hd/town/props.js';
import { bush, lantern } from '../../../../../hd/town/parts.js';
import { picnicTable, cafeTable, tent, fireRing, log, festoon, steppingStones } from '../../../../../hd/world/regions/viridian/props.js';
import { gull, gullPost } from '../../../../../hd/world/trails/cerulean/props.js';
import { road, loop, spur, GATES, HANGOUTS, REST, BLUFF, KIOSK } from '../../layout/cycling.js';
import { COL, FX, FLOWERS, HP, TAU, c, paint, gloss, wood, postSign, windsock, frame, lerp } from './kit.js';
import { bicycle, motorbike, helmet, tyres, drum, cone, toolbox } from './bikes.js';
import * as p from './props.js';
import { streetLamp, bunting } from './road.js';
import { birdhousePost, perch, roost, bird, birdPal, cottageGarden } from './cottage.js';

// Landmarks along Routes 16, 17 and 18.

const face = (x, z, tx, tz) => Math.atan2(tx - x, tz - z);
/** Walks out from (x, z) along yaw until `extra` metres past the edge of the walkable ground. */
export function rim(B, x, z, yaw, extra = 0, max = 30) {
  const dx = Math.sin(yaw), dz = Math.cos(yaw);
  let r = 0; while (r < max && B.edge(x + dx * r, z + dz * r) < extra) r += 0.25;
  return [x + dx * r, z + dz * r];
}
const arc = (B, x, z, a0, a1, extra, n = 8) => Array.from({ length: n + 1 }, (_, i) => rim(B, x, z, lerp(a0, a1, i / n), extra));

/** Places a prop, reserves its ground and adds a collider. */
function prop(B, C, x, z, ry, fn, { r = 0, box = null, tall = 0, space, y, mow = true } = {}) {
  C.put(x, z, ry, (P) => { fn(P, P.K); if (r) P.circ(0, 0, r, tall); if (box) P.rect(0, 0, box[0], box[1], 0, tall); }, y);
  const s = space ?? (box ? Math.max(...box) : Math.max(r, 0.6));
  B.take(x, z, s + 0.4);
  if (mow) B.mow(x, z, box ? box[0] : s * 0.7, box ? box[1] : s * 0.7, ry, 0.2);
}
const one = (fn, ...a) => (P, K) => fn(K, ...a);
const moto = (B, C, x, z, ry, col, o) => prop(B, C, x, z, ry, (P, K) => { K.push(0, 0, 0, 0, 0, 0, 1.15); motorbike(K, col, o); K.pop(); }, { space: 1.3 });

// ---------------------------------------------------------------- gates and the top plaza
export function buildGates(B) {
  const G = [
    { s: GATES[0], title: 'CYCLING ROAD', back: 'ROUTE 16', sub: 'START', col: COL.red, col2: COL.teal },
    { s: GATES[1], title: 'ROUTE 18', back: 'CYCLING ROAD', sub: 'FINISH', col: COL.blue, col2: COL.orange },
  ];
  for (const g of G) B.chunk((C) => {
    const f = road.at(g.s), yaw = f.yaw + Math.PI, w = frame(f.x, f.z, yaw);
    C.put(f.x, f.z, yaw, (P) => p.tollGate(P, g), f.y);
    for (const s of [-1, 1]) {
      B.take(...w(s * 8, 0), 3);
      // booth outside the pylon, window toward the road
      const [bx, bz] = w(s * 11, 0.5);
      prop(B, C, bx, bz, yaw - s * HP, (P) => p.booth(P, g.col), { box: [1.4, 1.7], tall: 4, y: f.y });
      const [ax, az] = w(s * 7.4, 2.6);
      if (B.edge(ax, az) > 0.1) C.put(ax, az, yaw + (s > 0 ? Math.PI : 0), (P) => p.barrier(P.K, 4.2, 1.3));
      for (let i = 0; i < 3; i++) { const [x, z] = w(s * 6.6, 4 + i * 1.6); if (B.edge(x, z) > -1) C.put(x, z, i, (P) => cone(P.K)); }
    }
    if (g.s < 100) for (const s of [-1, 1]) {
      const q = road.at(g.s + 11, s * 8.8);
      if (B.edge(q.x, q.z) < 0.3 || !B.free(q.x, q.z, 0.5)) continue;
      const y = B.h(q.x, q.z);
      c.flagPole(C, q.x, y, q.z, 6.5, 1.8, 1.1, [g.col, COL.white, g.col2]);
      B.take(q.x, q.z, 1.5);
      const [ax, az] = w(-s * 7.8, 0);
      bunting(C, [ax, f.y + 7.6, az], [q.x, y + 5.2, q.z], 0.8, 14, 0.5);
    }
  });
}

export function buildPlaza(B) {
  const { rack } = B.D.plan;
  B.chunk((C, K) => {
    const z = rack.z - 0.4;
    C.put(rack.x, z, 0, (P) => {
      p.bikeRack(P, 5.6);
      [COL.red, COL.yellow, COL.blue, 0x50b070, COL.pink, COL.orange].forEach((col, i) => {
        if (i === 3) return; // one is out on loan
        P.K.push(-2.3 + i * 0.92 + 0.1, 0.05, 0.05, 0.45, 0, 0.04); bicycle(P.K, col, { basket: i % 2 === 0 }); P.K.pop();
      });
    });
    C.rect(rack.x, z - 1.4, 3.3, 0.3);
    B.take(rack.x, z, 4.5); B.mow(rack.x, z, 3.6, 1.8);
    prop(B, C, rack.x + 4.4, z - 0.2, -0.3, one(p.airPump), { r: 0.3 });
    prop(B, C, rack.x - 4.6, z + 0.2, 0.35, (P) => p.vending(P, COL.blue), { box: [0.6, 0.4] });
    prop(B, C, rack.x + 6.4, z - 0.6, -0.2, (P) => p.mapBoard(P, 'ROUTE 17'), { box: [1.3, 0.2] });
    // lamps and benches around the rim
    const cx = -12, cz = -98;
    for (const a of [2.2, -2.3, 0.5, -0.1]) {
      const [x, zz] = rim(B, cx, cz, a, 1.0);
      if (road.near(x, zz).d < 9 || !B.free(x, zz, 1)) continue;
      prop(B, C, x, zz, a + Math.PI, (P) => streetLamp(P, { h: 4.6, reach: 1.2, banner: [COL.red, COL.white] }), { space: 0.6 });
    }
    for (const a of [0.25, 0.85]) { const [x, zz] = rim(B, cx, cz, a, 0.9); if (B.free(x, zz, 1.2)) prop(B, C, x, zz, a + Math.PI, one(bench, 0xd8a060), { space: 1.2 }); }
    { const [x, zz] = rim(B, cx, cz, -0.45, 1.0); if (road.near(x, zz).d > 8) prop(B, C, x, zz, -0.45, one(p.viewer, COL.red), { space: 0.6 }); }
    // compass rose inlaid in the paving
    K.push(-13, B.h(-13, -100) + 0.03, -100, 0, 0, 0, 0.75);
    K.mat(0x5aa8b0, 'stone'); K.lathe(0, 0, 0, [[3.2, 0], [2.8, 0]], 32);
    for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU, L = i % 2 ? 1.6 : 2.6; K.push(0, 0.01, 0, a); K.mat(i % 2 ? 0x5a6a8a : 0xc86a58, 'stone'); K.face([[0, 0, 0], [0.4, 0, 0.5], [0, 0, L]], [0, 1, 0]); K.mat(0xf0e8d8, 'stone'); K.face([[0, 0, 0], [-0.4, 0, 0.5], [0, 0, L]], [0, 1, 0]); K.pop(); }
    K.pop();
    // fence along the northern rim
    railFence(C, [[-2, -110.2], [8, -110.2], [16, -110]], 0xc08a58);
    railFence(C, [[2, -90], [10, -90], [17, -90.2]], 0xc08a58);
    for (let x = -2; x < 18; x += 3) { B.take(x, -110, 1.2); B.take(x, -90, 1.2); }
    prop(B, C, 4, -111.5, 0, (P) => signpost(P, [['CYCLING ROAD', Math.PI], ['CELADON', 0]]), { space: 1 });
  });
}

// ---------------------------------------------------------------- biker hangouts
const GANGS = [
  { text: 'ROCCO RULES', sign: '#e8483a', mark: COL.red, bikes: [[COL.red, 0, COL.orange, true], [0x2c2e38, 1, COL.orange, true]] },
  { text: 'NO BRAKES', sign: '#f5892e', mark: COL.orange, bikes: [[COL.orange, 1, COL.yellow, true], [0x3a8a5a, 0, COL.white, false]] },
  { text: 'ROAD RASH', sign: '#2f78c8', mark: COL.blue, bikes: [[COL.blue, 2, COL.white, false], [COL.yellow, 2, 0x2c2e38, false], [0x2c2e38, 2, COL.red, false]] },
  { text: 'POISON GEAR', sign: '#8a4ac8', mark: COL.purple, bikes: [[COL.purple, 1, COL.lime, true], [0x2c2e38, 0, COL.purple, true], [0x6a3aa0, 2, COL.lime, false]] },
];

export function buildHangouts(B) {
  for (const h of HANGOUTS) B.chunk((C) => {
    const g = GANGS[h.i % 4];
    // local frame: +Z faces the road, X runs along it
    const yaw = h.yaw + (h.side > 0 ? HP : -HP), w0 = frame(h.x, h.z, yaw), w = (a, b) => w0(a * 0.85, b * 0.8 + 0.4);
    const at = (a, b, r, fn, o) => { const [x, z] = w(a, b); prop(B, C, x, z, yaw + r, fn, { space: 0.8, ...o }); };
    for (let a = -6; a <= 6; a += 3) B.take(...w(a, 0), 3.2);
    g.bikes.forEach(([col, style, accent, flame], i) => {
      const [x, z] = w(-4.8 + i * 2.3, 2.0 - (i % 2) * 0.5);
      moto(B, C, x, z, yaw + 1.05 + (i % 2) * 0.2, col, { style, accent, flame, lean: 0.12 });
    });
    at(2.6, -1.2, 0, (P) => p.fireBarrel(P, h.i === 3));
    at(4.3, -0.6, -1.3, one(p.campChair, g.mark));
    at(1.2, -2.4, 0.7, one(p.campChair, 0x4a4e5a));
    at(-6.2, -1.2, 0.3, (P) => p.gangFlag(P, 0x2c2a38, g.mark));
    at(5.8, 2.2, 0, one(cone), { space: 0.3 }); at(-6.4, 2.6, 0, one(cone), { space: 0.3 });
    at(5.6, -2.4, 0, one(tyres, 3)); at(6.3, -1.5, 0, one(tyres, 2));
    at(1.4, 0.4, 0.4, one(p.cooler, g.mark), { space: 0.5 });
    at(-5.6, -2.8, 0.5, (P, K) => { crate(K, 0.8); K.push(0.1, 0.8, 0, 0.5); crate(K, 0.55); K.pop(); });
    at(4.6, 2.0, 0.8, (P, K) => { tyres(K, 1); helmet(K, 0, 0.24, 0, g.mark, 0.5); }, { space: 0.5 });
    if (h.i === 0) {
      at(-1.5, -3.2, 0.1, (P) => p.gangSign(P, g.text, g.sign), { space: 1.8 });
      at(3.4, 1.2, 0.3, (P, K) => { crate(K, 0.7); K.push(0, 0.7, 0); p.boombox(K); K.pop(); });
      at(-3.8, -2.2, 0, one(drum, COL.red)); at(-3.1, -2.6, 0, one(drum, 0x3a6a8a));
    } else if (h.i === 1) {
      at(-1.2, -3.0, 0, one(p.shack, 4.6, 2.8, 0x8a6a5a), { space: 3 });
      at(3.2, -4.0, -0.2, (P) => p.gangSign(P, g.text, g.sign), { space: 1.8 });
      at(3.0, 1.4, 0.2, one(p.spoolTable));
      at(0.8, -0.9, 0.5, one(toolbox));
    } else if (h.i === 2) {
      at(1.0, -3.6, 0, one(p.sofa, 0x5a7a8a), { space: 1.3 });
      at(-3.2, -3.0, 0.2, (P) => p.gangSign(P, g.text, g.sign), { space: 1.8 });
      at(3.6, 1.4, -0.4, one(p.spoolTable));
      at(5.0, 1.0, 0.2, one(p.jerryCan)); at(5.4, 1.3, 1.0, one(p.jerryCan, COL.yellow));
    } else {
      at(-2.0, -3.4, 0, one(p.shack, 5.2, 3.0, 0x6a5a8a), { space: 3.2 });
      at(3.4, -3.8, -0.25, (P) => p.gangSign(P, g.text, g.sign), { space: 1.8 });
      at(6.4, 0.6, -0.4, (P) => p.gangFlag(P, 0x2c2a38, COL.lime, 5.4));
      at(3.0, 1.6, 0.1, one(p.sofa, 0x7a5a9a), { space: 1.3 });
      at(-0.2, -1.0, 0, one(drum, COL.purple)); at(0.3, -1.6, 0, one(drum, 0x5a8a3a));
      at(5.0, 0.8, -0.6, (P, K) => { crate(K, 0.7); K.push(0, 0.7, 0); p.boombox(K); K.pop(); });
      const A = w(-6.2, -1.2), Z = w(6.4, 0.6);
      festoon(C.K, [A[0], B.h(...A) + 3.0, A[1]], [Z[0], B.h(...Z) + 3.4, Z[1]], 0.8);
    }
  }, { dist: 200 });
}

// ---------------------------------------------------------------- Seabreeze Overlook
export function buildRestStop(B) {
  const { x: cx, z: cz, y } = REST, [mx, mz, myaw] = B.D.at.mechanic;
  B.chunk((C, K) => {
    // garage behind the mechanic
    const back = myaw + Math.PI, [gx, gz] = rim(B, mx, mz, back, 3.6);
    prop(B, C, gx, gz, myaw, (P) => {
      p.garage(P);
      P.K.push(-1.0, 0.1, 0.2, 0.9); motorbike(P.K, COL.teal, { style: 0, accent: COL.white, lean: 0 }); P.K.pop();
      P.K.push(1.8, 0.1, 0.6, -0.3); toolbox(P.K); P.K.pop();
      P.K.push(2.0, 0.1, -0.4, 1.2); bicycle(P.K, COL.yellow, { basket: false }); P.K.pop();
    }, { box: [3.6, 2.3], tall: 5, y, space: 5 });
    const gw = frame(gx, gz, myaw);
    prop(B, C, ...gw(-4.6, 1.6), 0, one(tyres, 4), { r: 0.4 });
    prop(B, C, ...gw(-4.5, 0.6), 0, one(drum, COL.teal), { r: 0.35 });
    prop(B, C, ...gw(4.4, 2.0), myaw, one(p.airPump), { r: 0.3 });
    prop(B, C, ...gw(4.6, 0.4), myaw + 0.3, one(toolbox, COL.blue), { r: 0.5 });

    // snack kiosk and vending machines to the north-east
    const kx = KIOSK.x, kz = KIOSK.z, ka = face(cx, cz, kx, kz);
    prop(B, C, kx, kz, ka + Math.PI, (P) => p.kiosk(P), { box: [2.1, 1.6], tall: 4, y, space: 3.5 });
    const kw = frame(kx, kz, ka + Math.PI);
    prop(B, C, ...kw(3.2, 0.6), ka + Math.PI - 0.2, (P) => p.vending(P, COL.red), { box: [0.6, 0.4] });
    prop(B, C, ...kw(4.5, 0.3), ka + Math.PI - 0.3, (P) => p.vending(P, COL.blue), { box: [0.6, 0.4] });
    prop(B, C, ...kw(5.8, 0.6), 0, one(p.bin), { r: 0.35 });
    prop(B, C, ...kw(-3.3, 0), 0.4, one(crate, 0.8), { r: 0.5 });

    // café tables on the paving's southern edge
    const [tx, tz] = kw(-4.6, 2.2);
    prop(B, C, tx, tz, 0.3, (P) => cafeTable(P, COL.teal), { r: 1.1, space: 2 });
    const [ux, uz] = rim(B, cx, cz + 4, 0.75, 1.8);
    if (B.free(ux, uz, 1.2)) prop(B, C, ux, uz, 1.2, (P) => cafeTable(P, COL.orange), { r: 1.1, space: 2 });

    // picnic pergola south-east
    const pa = 0.55, [px, pz] = rim(B, cx, cz + 6, pa, 7.5);
    prop(B, C, px, pz, pa + Math.PI, (P, Q) => {
      p.pergola(Q, 6, 4.4, 3.1);
      Q.mat(0xc08c5c, 'planks'); Q.box(0, -0.4, 0, 6.8, 1.0, 5.2, { b: 0.04 });
      for (const s of [-1.5, 1.5]) { Q.push(s, 0.1, 0, HP); picnicTable(Q); Q.pop(); }
      festoon(Q, [-3, 2.9, 2.2], [3, 2.9, -2.2], 0.4); festoon(Q, [3, 2.9, 2.2], [-3, 2.9, -2.2], 0.4);
    }, { y: B.h(px, pz), space: 4.5 });

    // viewing rail on the seaward side
    const vx = cx, vz = cz + 3, rail = arc(B, vx, vz, -0.75, -2.35, 0.6, 10);
    p.timberRail(K, rail, B.h, { col: COL.white, post: COL.navy });
    for (const [x, z] of rail) B.take(x, z, 1.2);
    for (const a of [-1.25, -1.85]) { const [x, z] = rim(B, vx, vz, a, -0.7); prop(B, C, x, z, a, one(p.viewer, a < -1.5 ? COL.orange : COL.teal), { r: 0.3 }); }
    { const [x, z] = rim(B, vx, vz, -1.55, -0.9); prop(B, C, x, z, -1.55, one(bench, 0xd8a060), { box: [1, 0.35] }); }
    for (const a of [-0.7, -2.4]) {
      const [x, z] = rim(B, vx, vz, a, 1.0), gy = B.h(x, z);
      paint(K, COL.white); K.cyl(x, gy - 0.5, z, 0.1, 0.07, 7.5, 8); windsock(C, x, gy + 6.7, z, 2.6, a > -1 ? COL.orange : COL.teal);
      B.take(x, z, 0.6);
    }
    // name board at the entrance
    const e = loop.at(22, -5.2);
    prop(B, C, e.x, e.z, e.yaw + Math.PI - 0.6, (P) => postSign(P, 'SEABREEZE OVERLOOK', 4.2, 0.8, 2.6, { bg: '#1f9aa0', fg: '#ffffff', edge: '#f8c63a', frame: COL.white, post: COL.woodDark, postTex: 'wood', px: 112 }), { space: 2 });
    const e2 = loop.at(loop.len - 20, 5.2);
    prop(B, C, e2.x, e2.z, e2.yaw + 0.6, (P) => postSign(P, 'REST STOP', 3.0, 0.8, 2.6, { bg: '#f5892e', fg: '#ffffff', edge: '#ffffff', frame: COL.white, post: COL.woodDark, postTex: 'wood', px: 112 }), { space: 1.6 });
    for (const a of [0.1, 2.9]) { const [x, z] = rim(B, cx, cz + 4, a, 1.0); if (B.free(x, z, 0.8) && road.near(x, z).d > 10) prop(B, C, x, z, a + Math.PI, (P) => streetLamp(P, { h: 4.4, reach: 1.0 }), { space: 0.5 }); }
    // parked bikes of other riders
    const [rx, rz] = rim(B, cx, cz + 4, -0.35, 1.2);
    prop(B, C, rx, rz, -0.35 + Math.PI, (P, Q) => {
      gloss(Q, COL.steel); Q.rod([-1.4, 0.7, -0.3], [1.4, 0.7, -0.3], 0.04, 0.04, 6, { bottom: true });
      for (const s of [-1.4, 1.4]) Q.rod([s, -0.3, -0.3], [s, 0.7, -0.3], 0.04, 0.04, 6);
      [COL.pink, COL.blue, COL.lime].forEach((col, i) => { Q.push(-0.9 + i * 0.9, 0, 0, 0, 0, 0.06); bicycle(Q, col, { basket: i === 1 }); Q.pop(); });
    }, { space: 1.6 });
    // lamps along the loop
    for (let s = 30; s < loop.len - 25; s += 14) {
      const f = loop.at(s), q = loop.at(s, -(f.w + 1));
      if (B.free(q.x, q.z, 1) && B.edge(q.x, q.z) > 0.3) prop(B, C, q.x, q.z, q.yaw + HP, one(routeLantern), { space: 0.5 });
    }
  });
}

// ---------------------------------------------------------------- Gull Bluff
export function buildBluff(B) {
  const { x: cx, z: cz, y } = BLUFF;
  B.chunk((C, K) => {
    // seaward arc faces west-north-west
    const out = face(cx, cz, cx - 1, cz - 0.45);
    const rail = arc(B, cx, cz, out - 1.9, out + 1.7, 0.5, 14);
    p.timberRail(K, rail, B.h, { col: COL.white, post: 0x8a6a50 });
    rail.forEach(([x, z], i) => { B.take(x, z, 1); if (i % 4 === 2) gull(K, x, B.h(x, z) + 1.05, z, out + i, 1.3); });
    // a timber deck cantilevered over the drop, just beyond the rail
    const [dx, dz] = rim(B, cx, cz, BLUFF.deck, 3.0);
    C.put(dx, dz, BLUFF.deck, (P) => {
      const Q = P.K;
      Q.mat(0xc8945c, 'planks'); Q.box(0, -0.1, 0, 5, 0.2, 5.4, { b: 0.03 });
      wood(Q, COL.woodDark);
      for (const a of [-2.3, 0, 2.3]) for (const b of [-2, 2.5]) Q.box(a, -5, b, 0.26, 10, 0.26, { b: 0 });
      Q.beam([-2.3, -4, 2.5], [2.3, -0.4, 2.5], 0.14, 0.14); Q.beam([2.3, -4, 2.5], [-2.3, -0.4, 2.5], 0.14, 0.14);
      for (const a of [-2.3, 2.3]) Q.beam([a, -4, -2], [a, -0.4, 2.5], 0.14, 0.14);
      p.timberRail(Q, [[-2.4, -2.4], [-2.4, 2.6], [2.4, 2.6], [2.4, -2.4]], () => 0, { col: COL.white, post: 0x8a6a50 });
      Q.push(1.0, 0, 1.8); p.viewer(Q, COL.red); Q.pop();
      Q.push(-1.2, 0, 1.8, -0.3); p.viewer(Q, COL.teal); Q.pop();
      Q.push(0, 0, -0.8); bench(Q, 0xd8a060); Q.pop();
      p.lifeRing(Q, 1.3, 0.6, 2.72);
      gull(Q, 2.4, 1.05, 2.6, 2.5, 1.4);
    }, y + 0.05);
    B.take(dx, dz, 4);

    // lookout tower on the southern shoulder
    const ta = out + 2.05, [tx, tz] = rim(B, cx, cz, ta, 3.2), ty = B.low(tx, tz, 2);
    prop(B, C, tx, tz, ta + Math.PI, (P) => lookoutTower(P, y - ty + 3.2), { y: ty, space: 3.5 });

    // a second viewer at the rail, clear of the tall grass and the hidden nugget
    for (const da of [1.5, 1.2, -1.6, -1.2, 0.9]) {
      const a = out + da, [x, z] = rim(B, cx, cz, a, -0.6);
      if (nearFind(B, x, z, 3) || B.D.patches.some((g) => Math.hypot(g.x - x, g.z - z) < g.r)) continue;
      prop(B, C, x, z, a, one(p.viewer, COL.orange), { r: 0.3 }); break;
    }
    { const [x, z] = rim(B, cx, cz, out + 1.75, 1.0), gy = B.h(x, z); paint(K, COL.white); K.cyl(x, gy - 0.5, z, 0.1, 0.07, 8, 8); windsock(C, x, gy + 7.2, z, 2.8); }
    // sign where the spur leaves the road
    const e = spur.at(13, 4.6);
    prop(B, C, e.x, e.z, e.yaw + Math.PI - 0.5, (P) => { postSign(P, 'GULL BLUFF', 3.0, 0.75, 2.3, { bg: '#27406e', fg: '#ffffff', edge: '#f8c63a', frame: COL.white, post: COL.woodDark, postTex: 'wood' }); gull(P.K, 0.8, 2.78, 0, 0.5, 1.3); }, { space: 1.6 });
    // bikers cooling off
    const m = spur.at(17, -6.2);
    moto(B, C, m.x, m.z, m.yaw + 0.5, 0x3a8a8a, { style: 1, accent: COL.white });
    const m2 = spur.at(19.5, -7.6);
    prop(B, C, m2.x, m2.z, m2.yaw, (P, Q) => { p.cooler(Q, COL.red); Q.push(0.9, 0, 0.3, -1); p.campChair(Q, COL.yellow); Q.pop(); }, { space: 1.2 });
    for (let i = 0; i < 3; i++) { const [x, z] = rim(B, cx, cz, out - 2.3 - i * 0.25, 1.5 + i); if (B.h(x, z) > y - 3) prop(B, C, x, z, 0, one(gullPost, 1.2 + i * 0.4, i !== 1), { space: 0.4 }); }
  });
}
const nearFind = (B, x, z, r) => B.D.finds.some((f) => Math.hypot(f.at[0] - x, f.at[1] - z) < r);

function lookoutTower(C, h) {
  const { K } = C, s = 1.5;
  wood(K, COL.woodDark);
  for (const a of [-1, 1]) for (const b of [-1, 1]) { K.beam([a * (s + 0.4), -1.5, b * (s + 0.4)], [a * s, h, b * s], 0.26, 0.26); K.box(a * s, h + 1.3, b * s, 0.18, 2.6, 0.18); }
  for (const a of [-1, 1]) { K.beam([a * s, 0, -s], [a * s, h - 0.2, s], 0.12, 0.12); K.beam([-s, 0, a * s], [s, h - 0.2, a * s], 0.12, 0.12); }
  K.mat(0xc8945c, 'planks'); K.box(0, h, 0, 3.8, 0.2, 3.8, { b: 0.03 });
  p.timberRail(K, [[-1.8, 1.8], [-1.8, -1.8], [1.8, -1.8], [1.8, 1.8], [0.6, 1.8]], () => h + 0.1, { col: COL.white, post: COL.woodDark, every: 1.8 });
  wood(K); for (const a of [-0.35, 0.35]) K.beam([a - 0.4, -0.5, s + 1.2], [a - 0.4, h + 0.2, s + 0.4], 0.08, 0.1);
  for (let y = 0.3; y < h; y += 0.4) K.box(-0.4, y, s + 1.2 - ((y + 0.5) / (h + 0.7)) * 0.8, 0.7, 0.06, 0.08, { b: 0 });
  c.hipRoof(K, 2.3, 2.3, h + 2.6, 1.6, { col: COL.red, alt: 0xf06a4a, trim: COL.white, under: COL.wood, tw: 0.6, step: 0.45, flare: 0.4 });
  K.push(0.5, h + 0.1, -0.9, Math.PI); p.viewer(K, COL.yellow); K.pop();
  lantern(K, 0, h + 2.0, 0, 1.3);
  c.flagPole(C, 0, h + 3.9, 0, 2.2, 1.6, 0.9, [COL.blue, COL.white, COL.red]);
  gull(K, -1.8, h + 1.15, 1.8, 0.7, 1.3);
}

// ---------------------------------------------------------------- Route 16
export function buildRoute16(B) {
  const [sx, sz] = B.D.at.snorlax, [kx, kz] = B.D.at.cut;
  // Snorlax's passage: rock walls close in on both sides
  for (const side of [-1, 1]) {
    const yaw = side > 0 ? 0 : Math.PI;
    // crags beside the sleeper, tapering into boulders toward both mouths
    for (let d = -9; d <= 9; d += 4.5) {
      const x = sx + d + (side > 0 ? 0.8 : -0.6), mid = 1 - Math.abs(d) / 12, s = 0.5 + mid * 0.45;
      const [, ez] = rim(B, x, sz, yaw, 0), z = ez + side * (2.6 * s + 0.5);
      B.add('cliff', x, z, s, { y: B.h(x, sz) - 0.4, r: side > 0 ? 0 : Math.PI, space: 3.5 * s + 1 });
    }
    for (let d = -14; d <= 14; d += 1.8) {
      const x = sx + d + B.rnd(-0.4, 0.4), [, ez] = rim(B, x, sz, yaw, 0);
      if (Math.abs(d) > 10) B.add('boulder', x, ez + side * 2.3, 0.6 + B.R() * 0.3, { space: 1.5 });
      else if (B.R() < 0.55) B.add(B.R() < 0.5 ? 'rock' : 'bush', x, ez + side * 0.8, 0.8 + B.R() * 0.4);
    }
    for (let d = -12; d <= 12; d += 5) { const [, z] = rim(B, sx + d, sz, yaw, 8); B.add(B.pick(['tree', 'pine', 'tree']), sx + d + B.R() * 2, z + side * B.R() * 3, 1.1 + B.R() * 0.3, { space: 2 }); }
    // hedge and fence carrying the barrier outward from each mouth
    for (const [mx, dir] of [[sx + 12, 1], [sx - 12, -1]]) {
      const pts = [];
      for (let i = 0; i <= 8; i++) {
        const ox = mx + dir * 14, yaw = (dir > 0 ? -HP : HP) + (dir > 0 ? 1 : -1) * (side > 0 ? 1 : -1) * (0.3 + i * 0.17);
        pts.push(rim(B, ox, sz, yaw, 1.3, 30));
      }
      for (let i = 0; i < pts.length - 1; i++) {
        const [ax, az] = pts[i], [bx, bz] = pts[i + 1];
        if (Math.hypot(bx - ax, bz - az) > 6 || (Math.abs(ax - kx) < 5 && az < sz) || road.near(ax, az).d < 12) continue;
        if (B.edge(ax, az) < 0.8) continue;
        B.leaves.hedge(pts[i], pts[i + 1], B.h, { h: 1.7, w: 1.2, flowers: i % 3 ? null : [0xffffff, 0xffd84a] });
        B.take(ax, az, 1.4);
      }
    }
  }
  B.chunk((C, K) => {
    // warning boards at both mouths
    for (const dir of [1, -1]) {
      const x = sx + dir * 13.5, [, z] = rim(B, x, sz, Math.PI, 0.6);
      prop(B, C, x, z, dir * HP - dir * 0.5, (P) => postSign(P, 'NARROW PASS', 2.6, 0.65, 2.4, { bg: '#f8c63a', fg: '#2c2e38', shadow: null, frame: 0x2c2e38, post: COL.woodDark, postTex: 'wood', f: 0.06 }), { space: 1.4 });
    }
    // Snorlax's leftovers: gnawed apples and a flattened crate
    const [ax, az] = rim(B, sx + 5, sz, 0, -0.25);
    for (let i = 0; i < 5; i++) { gloss(K, i % 2 ? 0xd83a2a : 0xe8a030); K.ball(ax + i * 0.7 - 1.4, B.h(ax, az) + 0.08, az - (i % 2) * 0.15, 0.11, 0.1, 0.11, 7, 5); }

    // thicket around the Cut tree
    thicket(B, C, kx, kz);
    const house = B.D.buildings.find((q) => q.style === 'flyhouse');
    if (house) cottageGarden(B, C, house);

    // wayside life on Route 16
    const [lx, lz] = B.D.at.local;
    { const [x, z] = rim(B, lx, lz, 0.3, 1.2); prop(B, C, x, z, Math.PI + 0.3, one(bench), { space: 1.2 }); }
    { const [x, z] = rim(B, 80, -100, 0.2, 2.4); prop(B, C, x, z, 0.4, one(cart), { space: 2.2 }); }
    { const [x, z] = rim(B, 84, -100, 0.1, 2.2); prop(B, C, x, z, 0.2, one(hayBale), { space: 1 }); prop(B, C, x + 1.5, z + 0.8, 1.2, one(hayBale), { space: 1 }); }
    for (const [x, a] of [[74, Math.PI], [86, Math.PI], [56, 0], [76, 0]]) { const [px, pz] = rim(B, x, -100, a, 0.9); if (B.free(px, pz, 0.5)) prop(B, C, px, pz, a > 1 ? -HP : HP, one(routeLantern), { space: 0.5 }); }
    for (const [x0, x1, a] of [[77, 89, 0], [76, 89, Math.PI]]) {
      const pts = []; for (let x = x0; x <= x1; x += 3) pts.push(rim(B, x, -100, a, 0.6));
      railFence(C, pts); for (const q of pts) B.take(...q, 1);
    }
    // the road carries on beyond the gate
    beyond(B, C, B.D.portals.route16);
  });
}

/** Dense growth hiding the path to the cottage. */
function thicket(B, C, kx, kz) {
  const { K } = C;
  // follow the path north and south of the tree
  for (let z = kz + 9; z > kz - 16; z -= 1.3) {
    if (B.edge(kx, z) > 0) continue;
    for (const s of [-1, 1]) {
      const [ex] = rim(B, kx, z, s * HP, 0, 14), half = Math.abs(ex - kx);
      if (half > 5) continue;
      const near = Math.abs(z - kz) < 3;
      // inner wall of bushes, tightest beside the tree
      const x = ex + s * (near ? 0.8 : 1.0 + B.R() * 0.4);
      const v = B.R() < 0.6 ? 0 : 1;
      B.add('bush', x, z, near ? 1.5 : 1.1 + B.R() * 0.5, { space: 0.8, variant: v });
      B.add('bush', ex + s * (2.2 + B.R()), z + 0.6, 1.6 + B.R() * 0.5, { space: 0.8, variant: 1 - v });
      if (B.R() < 0.6) B.add('bush', ex + s * 1.8, z, 1.3, { y: B.h(ex, z) + 1.0, variant: 1 - v });
      if (B.R() < 0.5) B.add('fern', ex + s * 0.3, z + 0.4, 1.1 + B.R() * 0.5);
      if (B.R() < 0.25) B.add('mushroom', ex + s * 0.2, z, 1.2, { glow: false });
    }
  }
  // bramble masses flanking the tree
  for (const s of [-1, 1]) {
    const [ex] = rim(B, kx, kz, s * HP, 0);
    for (let i = 0; i < 4; i++) {
      const x = ex + s * (1.1 + i * 1.5), z = kz + (i % 2 ? 0.8 : -0.6), r = 1.5 - i * 0.1;
      B.leaves.topiary(x, B.h(x, z) + 1.0 + (i % 2) * 0.4, z, r, { h: 1.7, pal: i % 2 ? 2 : 7, size: 0.55 });
      B.take(x, z, 1.4);
    }
  }
  // leafy arches over the path behind the tree screen the cottage from the road
  for (const dz of [-3.5, -7, -10.5, -14]) {
    const z = kz + dz, [l] = rim(B, kx, z, -HP, 0, 14), [r] = rim(B, kx, z, HP, 0, 14);
    if (r - l > 9) continue;
    const y = B.h(kx, z), mid = (l + r) / 2, hw = (r - l) / 2 + 1.0, H = 3.9;
    for (const s of [-1, 1]) {
      K.mat(0x6e5038, 'wood');
      const pts = Array.from({ length: 7 }, (_, i) => { const t = i / 6, a = t * HP; return [mid + s * hw * Math.cos(a) * (1 - t * 0.1), y - 0.3 + (H + 0.3) * Math.sin(a) ** 0.8 + (t > 0 ? 0.6 * (1 - t) : 0), z + Math.sin(t * 3 + s) * 0.3]; });
      K.tube(pts, (t) => 0.32 - t * 0.2, 7);
    }
    for (let i = 0; i <= 8; i++) {
      const a = (i / 8) * Math.PI, x = mid + Math.cos(a) * hw, yy = y + 1.2 + (H - 0.8) * Math.sin(a);
      if (Math.sin(a) < 0.45) continue;
      B.leaves.topiary(x, yy + 0.4, z + B.rnd(-0.6, 0.6), 1.5, { h: 1.1, rz: 1.8, pal: i % 2 ? 2 : 7, size: 0.6, flowers: dz < -12 ? [0xffffff, 0xa8c8ff] : null, every: 7 });
    }
    if (dz > -8) for (const s of [-1, 1]) B.leaves.topiary(mid + s * (hw - 1.3), y + 2.7, z - 0.5, 1.1, { h: 0.9, pal: 2, size: 0.55 });
    for (let i = 0; i < 6; i++) B.leaves.trail(mid + B.rnd(-hw, hw) * 0.6, y + H - 0.2, z + B.rnd(-0.8, 0.8), 0.6 + B.R() * (dz > -5 ? 1.0 : 0.5), 0, 1, null, 0.35);
  }
  // trees crowding both flanks
  for (let i = 0; i < 46; i++) {
    const x = kx + B.rnd(-20, 20), z = kz + B.rnd(-16, 9), e = B.edge(x, z);
    if (e < 3.2 || !B.free(x, z, 1.2)) continue;
    B.add(B.pick(['tree', 'tree', 'canopy', 'birch']), x, z, 0.9 + B.R() * 0.4, { space: 2.6 });
  }
  // a hint for the curious: one birdhouse and a few feathers
  const [hx, hz] = rim(B, kx, kz + 5, HP, 0.5);
  C.put(hx + 0.3, hz, -0.6, (P) => birdhousePost(P, 2.1, 0));
  for (const dz of [-7, -11]) { const s = dz < -8 ? 1 : -1, [x, z] = rim(B, kx, kz + dz, s * HP, 0.5); if (Math.abs(x - kx) < 6) C.put(x, z, -s * HP, (P) => birdhousePost(P, 1.6, dz < -8 ? 1 : 2)); }
}

/** Carries the road on past an exit so the gate leads somewhere. */
function beyond(B, C, portal) {
  if (!portal) return;
  const dx = -Math.sin(portal.yaw), dz = -Math.cos(portal.yaw);
  const P = (d, o) => [portal.x + dx * d - dz * o, portal.z + dz * d + dx * o];
  for (let d = 0; d < 50; d += 4) B.take(...P(d, 0), 4.5);
  for (const s of [-1, 1]) {
    const pts = []; for (let d = 4; d <= 28; d += 4) pts.push(P(d, s * 5));
    railFence(C, pts);
    for (let d = 8; d < 50; d += 9) { const [x, z] = P(d + B.R() * 3, s * (8 + B.R() * 3)); B.add(B.pick(['tree', 'birch']), x, z, 1 + B.R() * 0.3); }
  }
  steppingStones(C.K, P(4, 0), P(26, 0), B.h);
}

// ---------------------------------------------------------------- Route 18
export function buildRoute18(B) {
  const R18 = B.D.plan.R18, [rx, rz] = B.D.at.rest, [bx, bz] = B.D.at.bird;
  B.chunk((C) => {
    // hiker's camp behind Oakes
    const [tx, tz] = rim(B, rx, rz, 0.15, 2.6);
    prop(B, C, tx, tz, Math.PI + 0.2, (P) => tent(P, 0xe8803a), { space: 2.4 });
    const [fx, fz] = rim(B, rx, rz, -0.5, 2.0);
    prop(B, C, fx, fz, 0, (P, Q) => { fireRing(Q); c.flame(Q, 0, 0.1, 0, 0.32, 0.9); P.puff(0, 1.2, 0); }, { space: 1.2 });
    prop(B, C, fx - 1.8, fz + 0.4, HP + 0.3, one(log, 2.2, 0.3), { space: 1.2 });
    prop(B, C, fx + 0.6, fz + 1.8, 0.2, one(log, 2.0, 0.3), { space: 1.2 });
    prop(B, C, tx + 2.4, tz - 0.4, 0, (P, Q) => { Q.mat(0x4a7a5a, 'cloth'); Q.box(0, 0.4, 0, 0.55, 0.75, 0.38, { b: 0.12 }); Q.mat(0xd8a040, 'cloth'); Q.rod([-0.35, 0.9, 0], [0.35, 0.9, 0], 0.14, 0.14, 8, { bottom: true }); }, { space: 0.6 });
    { const [x, z] = rim(B, rx, rz, -1.0, 2.4); if (B.free(x, z, 1.5)) prop(B, C, x, z, 0.3, one(picnicTable), { space: 1.6 }); }

    // bird keeper's roosts
    for (const [a, h] of [[0.2, 3.4], [-0.35, 2.8]]) { const [x, z] = rim(B, bx, bz, a, 1.6); if (B.free(x, z, 1)) prop(B, C, x, z, a, (P) => roost(P, h), { space: 1.4 }); }
    { const [x, z] = rim(B, bx, bz, 0.6, 0.9); if (B.free(x, z, 0.8)) prop(B, C, x, z, 0.6, (P) => perch(P, 1.8, 1.6, 3, 1), { space: 1 }); }

    // fences, lanterns and birdhouses down the route
    for (let i = 0; i < R18.length - 1; i++) {
      const [ax, az] = R18[i], [qx, qz] = R18[i + 1], L = Math.hypot(qx - ax, qz - az);
      for (let d = 6; d < L - 4; d += 12) {
        const x = lerp(ax, qx, d / L), z = lerp(az, qz, d / L), s = (Math.round(d / 12) + i) % 2 ? 0 : Math.PI;
        const [px, pz] = rim(B, x, z, s, 0.9);
        if (!B.free(px, pz, 1) || road.near(px, pz).d < 12) continue;
        if ((i + Math.round(d / 12)) % 3 === 0) prop(B, C, px, pz, s + Math.PI, (P) => birdhousePost(P, 1.9, i), { space: 0.6 });
        else prop(B, C, px, pz, s ? -HP : HP, one(routeLantern), { space: 0.6 });
      }
    }
    for (const [x0, x1, a] of [[-8, 6, Math.PI], [56, 68, 0], [54, 68, Math.PI], [-4, 8, 0]]) {
      const zc = 101, pts = []; for (let x = x0; x <= x1; x += 3.5) pts.push(rim(B, x, zc, a, 0.7));
      railFence(C, pts); for (const q of pts) B.take(...q, 1);
    }
    // around the foot of the hill
    const [ox, oz] = R18[0];
    for (const a of [0.2, 0.7, -0.4]) { const [x, z] = rim(B, ox, oz, a, 1.3); if (B.free(x, z, 1.2) && road.near(x, z).d > 9) prop(B, C, x, z, a, a === 0.2 ? one(p.viewer, COL.blue) : one(bench, 0xd8a060), { space: 1.1 }); }
    { const [x, z] = rim(B, ox, oz, 2.6, 1.4); if (B.free(x, z, 1.5)) prop(B, C, x, z, 2.6 + Math.PI, (P) => p.mapBoard(P, 'ROUTE 18'), { space: 1.6 }); }
    { const [x, z] = rim(B, ox, oz, 2.2, 1.2); if (B.free(x, z, 1)) prop(B, C, x, z, 2.2 + Math.PI, (P) => p.vending(P, COL.teal), { space: 1 }); }
    { const [x, z] = rim(B, -12, 102, Math.PI, 1.2); prop(B, C, x, z, 0, (P) => signpost(P, [['FUCHSIA CITY', 0], ['CYCLING ROAD', Math.PI]]), { space: 1 }); }
    beyond(B, C, B.D.portals.route18);
  });
}

/** Gateway at each end of the area. */
export function exitGate(K, C, portal) {
  const east = portal.link === 'route18', roof = east ? 0xd85a9a : 0x4a9a6a, w = 3.6;
  for (const s of [-1, 1]) {
    K.mat(0xc8bca8, 'masonry'); K.box(s * w, 0.3, 0, 1.4, 2.6, 1.4, { b: 0.08, ao: 0.3 });
    K.mat(0xe0d6c4, 'stone'); K.box(s * w, 1.65, 0, 1.6, 0.2, 1.6, { b: 0.05 });
    K.mat(0x8a5a38, 'wood'); K.box(s * w, 3.2, 0, 0.6, 3.2, 0.6, { b: 0.06 });
    K.beam([s * w, 3.6, 0], [s * (w - 1.1), 4.6, 0], 0.25, 0.25);
    K.mat(0xffd890, 'plain', FX.glow); K.ball(s * (w - 0.55), 3.1, 0.3, 0.22, 0.28, 0.22, 8, 6);
    bush(K, s * (w + 1.2), 0.5, 0.3, 0.9, { flowers: FLOWERS[east ? 2 : 1], nf: 12, fs: 0.13 });
  }
  K.mat(0x8a5a38, 'wood'); K.box(0, 4.7, 0, w * 2 + 1.8, 0.5, 0.7, { b: 0.06 });
  K.mat(roof, 'shingle'); K.rbox(0, 5.3, 0.55, w * 2 + 2.8, 0.22, 1.5, 0.5); K.rbox(0, 5.3, -0.55, w * 2 + 2.8, 0.22, 1.5, -0.5);
  K.mat(0x6e4430, 'wood'); K.box(0, 4.05, 0, 3.6, 0.8, 0.14);
  const o = { bg: east ? '#c84a8a' : '#3a7a5a', fg: '#fff3d6', edge: '#f0c060' };
  C.label(east ? 'FUCHSIA CITY' : 'CELADON CITY', 0, 4.05, 0.08, 3.4, 0.66, o, 96);
  K.push(0, 0, 0, Math.PI); C.label(east ? 'ROUTE 18' : 'ROUTE 16', 0, 4.05, 0.08, 3.4, 0.66, o, 96); K.pop();
  if (east) for (const s of [-1, 1]) bird(K, s * 2, 5.7, 0, s, birdPal(s + 2), 1.8);
}
