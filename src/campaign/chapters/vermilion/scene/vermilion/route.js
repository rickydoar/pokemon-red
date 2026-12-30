import { breeze } from '../../../../../hd/world/regions/cape/fx.js';
import { FX, CFX, curve, sag, tp, c, vp, cp, pp, qp, lobsterPot, rowboat, campTent, logSeat, campfire, pinwheel, HP, TAU, qn, face, V } from './lib.js';
import { fence, ropeLine, windsock, float, coil } from './props.js';
import { insulator, hazard, boltPts } from './gym.js';
import { AT } from '../../layout/vermilion.js';
import { WY, CAVE, COVE, coast } from '../../look/vermilion-plan.js';

const enamel = (K, col) => K.mat(col, 'plain', CFX.enamel);
const metal = (K, col = 0x8a929e) => K.mat(col, 'plain', FX.gloss);
const WIND = -0.64; // yaw that turns local +X downwind
const DRIFT = [0xcbbfae, 0xb8ab98, 0xd6ccbc, 0xa89c8c];

/** Lattice transmission tower. Lines run along local Z. Returns the six attachment points. */
function pylon(K, h = 22) {
  const steel = 0x7c8696, W = (y) => (y < h * 0.6 ? 2.6 - (1.8 * y) / (h * 0.6) : 0.8 - (0.5 * (y - h * 0.6)) / (h * 0.4));
  const C4 = [[1, 1], [-1, 1], [-1, -1], [1, -1]], at = (i, y) => [C4[i % 4][0] * W(y), y, C4[i % 4][1] * W(y)];
  for (let i = 0; i < 4; i++) { const [x, , z] = at(i, 0); K.mat(0xb8b0a4, 'stone'); K.box(x, 0, z, 0.9, 1.6, 0.9, { b: 0.05 }); }
  const n = 8, st = (h * 0.92) / n;
  for (let k = 0; k < n; k++) {
    const y0 = k * st, y1 = y0 + st;
    enamel(K, k >= n - 3 ? (k % 2 ? V.white : V.red) : steel);
    for (let i = 0; i < 4; i++) {
      K.beam(at(i, y0), at(i, y1), 0.3 - k * 0.015, 0.3 - k * 0.015, { b: 0 });
      K.beam(at(i, y1), at(i + 1, y1), 0.15, 0.15, { b: 0 });
      K.beam(at(i, y0), at(i + 1, y1), 0.12, 0.12, { b: 0 });
      if (k < 5) K.beam(at(i + 1, y0), at(i, y1), 0.12, 0.12, { b: 0 });
    }
  }
  enamel(K, V.red); for (let i = 0; i < 4; i++) K.beam(at(i, h * 0.92), [0, h + 1.5, 0], 0.1, 0.1, { b: 0 });
  K.mat(0xff4030, 'plain', CFX.pulse); K.ball(0, h + 1.7, 0, 0.25, 0.25, 0.25, 8, 6);
  const out = [];
  [[0.6, 5.5], [0.74, 4.6], [0.88, 3.6]].forEach(([t, span]) => {
    const y = h * t;
    for (const s of [-1, 1]) {
      enamel(K, t > 0.8 ? V.red : steel);
      const tip = [s * span, y, 0];
      for (const q of [-1, 1]) { K.beam([s * W(y), y, q * W(y)], tip, 0.12, 0.12, { b: 0 }); K.beam([s * W(y + 1.4), y + 1.4, q * W(y + 1.4)], tip, 0.09, 0.09, { b: 0 }); }
      K.beam([s * span * 0.55, y, 0], [s * span * 0.4, y + 0.9, 0], 0.07, 0.07, { b: 0 });
      enamel(K, 0x6a9a8a); for (let i = 0; i < 5; i++) K.cyl(s * span, y - 0.4 - i * 0.25, 0, 0.2, 0.12, 0.14, 6, { b: 0 });
      out.push(K.world(s * span, y - 1.5, 0).toArray());
    }
  });
  // warning plate
  enamel(K, V.volt); K.extrude([[-0.5, 2.2], [0.5, 2.2], [0, 3.1]], W(2.5), W(2.5) + 0.05, { b: 0 });
  K.mat(0x2a2c32); K.extrude(boltPts(0.25, 0, 2.55), W(2.5) + 0.05, W(2.5) + 0.07, { b: 0 });
  return out;
}

function spool(K, s = 1) {
  K.push(0, 0.8 * s, 0, 0, 0, HP, s);
  K.mat(V.woodLight, 'planks'); for (const y of [-0.5, 0.42]) K.cyl(0, y, 0, 0.8, 0.8, 0.08, 14, { bottom: true });
  K.mat(0x30343c, 'rope'); K.cyl(0, -0.42, 0, 0.55, 0.55, 0.84, 12, { top: false });
  K.pop();
}
function transformer(K) {
  K.mat(0xb8b0a4, 'stone'); K.box(0, 0, 0, 3.4, 0.8, 2.6, { b: 0.05 });
  enamel(K, 0x7a8a80); K.box(0, 1.4, 0, 2.2, 2.0, 1.5, { b: 0.08 });
  for (const s of [-1, 1]) for (let i = 0; i < 7; i++) K.box(-0.9 + i * 0.3, 1.4, s * 0.95, 0.06, 1.6, 0.4, { b: 0 });
  for (const x of [-0.7, 0, 0.7]) insulator(K, x, 2.4, 0, 1.0, 0.2);
  K.push(0, 0, 1.17); hazard(K, -1, 1, 0.5, 0.25, 0); K.pop();
}
/** Wooden telegraph pole; returns wire points. */
function pole(K, h = 7.5) {
  K.mat(K.vary(0x7a5a40, 0.08), 'wood'); K.cyl(0, -0.5, 0, 0.17, 0.12, h + 0.5, 7, { k0: 0.7 });
  K.box(0, h - 0.6, 0, 2.0, 0.14, 0.14, { b: 0 }); K.beam([0, h - 1.3, 0], [0.6, h - 0.65, 0], 0.06, 0.06, { b: 0 }); K.beam([0, h - 1.3, 0], [-0.6, h - 0.65, 0], 0.06, 0.06, { b: 0 });
  enamel(K, 0xe8f0f0); for (const x of [-0.85, 0.85]) K.cyl(x, h - 0.53, 0, 0.07, 0.05, 0.2, 6);
  return [-0.85, 0.85].map((x) => K.world(x, h - 0.35, 0).toArray());
}
function wires(K, a, b, drop, r = 0.03) { K.mat(0x2e323a); a.forEach((p, i) => K.tube(sag(p, b[i], drop, 14), r, 3)); }

/** Follows the edge of walkable ground from a seed point. */
function edgeRun(X, x, z, dir, n, off = 1.0, st = 2.6) {
  const E = (a, b) => X.D.walk.d(a, b, 20);
  const g = (a, b) => { const gx = E(a + 0.5, b) - E(a - 0.5, b), gz = E(a, b + 0.5) - E(a, b - 0.5), l = Math.hypot(gx, gz) || 1; return [gx / l, gz / l]; };
  const snap = () => { for (let i = 0; i < 4; i++) { const [gx, gz] = g(x, z), d = E(x, z) - off; x -= gx * d; z -= gz * d; } };
  const pts = []; snap();
  for (let i = 0; i <= n; i++) {
    if (coast(x, z) < 4 || !X.free(x, z, 0.3) || X.A.blocked(x, z, 0.5)) break;
    pts.push([x, z]);
    const [gx, gz] = g(x, z); x += -gz * st * dir; z += gx * st * dir; snap();
  }
  return pts;
}

/** Great bleached trunk with a root plate. */
function trunk(K, len = 6, r = 0.45) {
  K.mat(K.vary(K.pick(DRIFT), 0.05), 'wood');
  K.tube(curve([[-len / 2, r * 0.8, 0], [-len / 6, r * 0.9, 0.3], [len / 5, r * 0.7, -0.1], [len / 2, r * 0.5, 0.4]], 10), (t) => r * (1 - t * 0.6), 9, { cap: true });
  for (let i = 0; i < 7; i++) { const a = (i / 7) * TAU, l = r * K.rnd(2, 3.4); K.tube(curve([[-len / 2 + 0.3, r * 0.8, 0], [-len / 2 - 0.2, r * 0.8 + Math.sin(a) * l * 0.6, Math.cos(a) * l * 0.6], [-len / 2 - 0.6 + K.rnd(-0.3, 0.3), Math.max(0, r * 0.8 + Math.sin(a) * l), Math.cos(a) * l]], 5), (t) => r * 0.4 * (1 - t) + 0.03, 5); }
  K.tube(curve([[len * 0.1, r, 0], [len * 0.2, r * 3, 0.5], [len * 0.32, r * 4, 0.7]], 5), (t) => r * 0.35 * (1 - t) + 0.03, 5);
}
/** Ribs of an old hull half buried in sand. */
function ribs(K, len = 8) {
  K.mat(0x9a8670, 'wood');
  K.tube(curve([[-len / 2, 0.2, 0], [0, -0.1, 0], [len / 2 - 1, 0.3, 0], [len / 2 + 0.4, 2.6, 0]], 10), 0.22, 6, { cap: true });
  for (let i = 0; i < 9; i++) {
    const t = i / 8, x = -len / 2 + 0.6 + t * (len - 1.8), w = 1.2 + Math.sin(t * Math.PI) * 1.4;
    for (const s of [-1, 1]) {
      if (K.R() < 0.15) continue;
      const h = (1.6 + Math.sin(t * Math.PI)) * K.rnd(0.5, 1.1);
      K.mat(K.vary(0xa89478, 0.1), 'wood');
      K.tube(curve([[x, 0, 0], [x, h * 0.25, s * w * 0.7], [x, h * 0.7, s * w], [x, h, s * w * 0.95]], 7), (q) => 0.13 - q * 0.05, 5, { cap: true });
    }
  }
  for (let i = 0; i < 5; i++) { K.mat(K.vary(i === 2 ? 0xa85a48 : 0x9a8670, 0.1), 'planks'); K.rbox(K.rnd(-2, 2), 0.5 + i * 0.3, 1.6 + i * 0.22, K.rnd(2, 4.5), 0.28, 0.08, 0.5 - i * 0.1, 0, K.rnd(-0.05, 0.05), { b: 0.01 }); }
}
/** Driftwood den sheltering the lost pet; opens toward +Z. */
function den(K) {
  for (let i = 0; i <= 10; i++) {
    const a = Math.PI * (1.0 + i / 10), x = Math.cos(a) * 3.0, z = Math.sin(a) * 2.8, h = 2.2 + Math.sin((i / 10) * Math.PI) * 1.2;
    K.mat(K.vary(K.pick(DRIFT), 0.06), 'wood');
    K.tube([[x, -0.4, z], [x * 0.8, h * 0.6, z * 0.8], [x * 0.35, h + 0.4, z * 0.4 - 0.6]], (t) => 0.2 - t * 0.1, 6, { cap: true });
  }
  K.mat(DRIFT[1], 'wood'); K.tube(curve([[-3.4, 0.3, -0.6], [-1.5, 2.6, -1.8], [0.5, 3.3, -2.0], [2.4, 2.2, -1.4], [3.4, 0.2, -0.4]], 10), (t) => 0.35 - t * 0.15, 8, { cap: true });
  // a scrap of sailcloth and the pet's blanket and ball
  K.mat(0xe8dcc0, 'cloth'); K.grid(5, 4, (u, v) => [(u - 0.5) * 3.4 * (1 - v * 0.4), 1.0 + v * 2.2 - Math.sin(u * Math.PI) * 0.2, -2.6 + v * 1.0 - Math.sin(u * Math.PI) * 0.3], { two: true });
  K.mat(V.red, 'gingham'); K.box(0.3, 0.04, -1.2, 1.8, 0.08, 1.3, { b: 0.02 });
  enamel(K, V.gold); K.ball(1.6, 0.15, 0.6, 0.15, 0.15, 0.15, 8, 6);
  float(K, -2.2, 1.6, -1.3, V.red, 0.22);
}

function fields(X) {
  X.chunk((C, K) => {
    const P = (x, z, r, f, col, o) => X.put(C, x, z, r, f, col, o);
    // fences along the rim of the fields
    for (const [x, z, d, n] of [[46, -27, -1, 3], [47, -4, 1, 4], [70, -27, -1, 4], [72, 1, 1, 6], [112, -23, -1, 4], [114, 0, 1, 5], [128, -23, -1, 2], [68, -29, -1, 3], [96, -27, 1, 3]]) {
      const pts = edgeRun(X, x, z, d, n);
      if (pts.length > 2) { fence(C, pts, { solid: false }); for (const [a, b] of pts) X.take(a, b, 1.0); }
    }
    // short runs inside the wide meadow
    for (const pts of [[[72, -3], [78, -1.5], [84, -1.5]], [[74, -19], [77, -21.5]], [[118, -5], [124, -5.5]]]) {
      if (pts.every(([x, z]) => X.clear(x, z, 0.8))) fence(C, pts);
    }
    // telegraph line beside the road
    let prev = null;
    for (const [x, z] of [[45, -1.5], [56, 2], [70, 5], [86, 7], [106, 6], [120, 3], [134, 2]]) {
      let w; X.at(C, x, z, HP, (k) => { w = pole(k); });
      X.take(x, z, 1.5);
      if (prev) wires(K, prev, w, 0.9);
      prev = w;
      if (x === 70 || x === 120) cp.gull(K, w[0][0], w[0][1] - 0.12, (w[0][2] + w[1][2]) / 2, 1, 1.5);
    }
    // wind-bent trees
    for (const [i, [x, z]] of [[52, 6], [64, 9], [80, 10], [90, 12], [112, 8], [124, 8], [76, -28.5], [92, -28], [118, -28], [54, -34], [108, -40]].entries()) {
      if (i % 3 === 0) X.palm(x, z, 0.9, 0.64, { variant: 1 });
      else X.add(i % 3 === 1 ? 'pine' : 'tree', x, z, 0.75 + (i % 4) * 0.08, { space: 3 });
    }
    // hay meadow north-east
    for (const [x, z, r] of [[116, -32, 0.3], [119, -34, 1.2], [123, -31, 2], [127, -36, 0.8], [114, -38, 2.5], [121, -40, 1]]) X.at(C, x, z, r, (k) => tp.hayBale(k));
    X.at(C, 117.5, -33, 0.5, (k) => tp.hayBale(k), X.h(117.5, -33) + 1.0);
    X.at(C, 130, -30, -0.6, (k) => tp.cart(k)); X.at(C, 125, -42, 0.2, (k) => tp.scarecrow(k));
    X.reserve(112, -44, 132, -28, 6);
    // paddock south of the road
    for (const [x, z] of [[60, 12], [63, 14], [74, 14]]) X.at(C, x, z, x, (k) => tp.hayBale(k));
    X.at(C, 80, 15, 0.4, (k) => vp.picnicTable(k));
    // windsocks and pinwheels
    for (const [x, z] of [[50, -28], [88, 4.5], [110, -25]]) X.at(C, x, z, 0, (k, p) => { enamel(k, V.white); k.cyl(0, -0.3, 0, 0.08, 0.06, 6, 6); windsock(p, 0, 5.5, 0, 2.6); });
    for (let i = 0; i < qn(10); i++) { const x = 74 + i * 1.3, z = 3.6 + Math.sin(i) * 0.5; if (X.edge(x, z) > -0.5) X.at(C, x, z, WIND - HP, (k) => pinwheel(k, i, 1.2 + (i % 3) * 0.3)); }
    // roadside touches
    P(46, -20.5, 0.2, (k) => vp.milestone(k), 0.4);
    P(76, -3.8, Math.PI, (k) => tp.bench(k), [1, 0.35]);
    P(100, -6.5, -HP, (k) => tp.routeLantern(k), 0.25, { r: 0.2 });
    P(56, -22, 0, (k) => tp.routeLantern(k), 0.25, { r: 0.2 });
    // a trainer's camp in the meadow
    P(85, -0.5, Math.PI, (k) => campTent(k, V.red, V.cream), [1.4, 1.6], { r: 1.5 });
    P(80.5, 0.3, 0, campfire, 0.9);
    // kites over the fields
    for (const [x, z, col] of [[66, 12, V.red], [74, 16, V.gold]]) {
      const y = X.h(x, z), kx = x + 10, ky = y + 16, kz = z + 7;
      K.mat(V.wood, 'wood'); K.cyl(x, y - 0.3, z, 0.06, 0.05, 1.3, 5);
      K.mat(0xf0f0f0); K.tube(sag([x, y + 1, z], [kx, ky, kz], 1.5, 8), 0.015, 3);
      C.spin(kx, ky, kz, [0, 0, 1], 1.3, (S) => {
        S.mat(col, 'cloth'); const q = [[0, 1.4, 0], [1, 0.2, 0], [0, -1.6, 0], [-1, 0.2, 0]];
        for (let i = 0; i < 4; i++) { S.col(i % 2 ? V.white : col); for (const f of [1, -1]) S.face([q[i], q[(i + 1) % 4], [0, 0.2, 0.25]], [0, 0, f]); }
        for (let i = 1; i < 6; i++) { S.col(i % 2 ? col : V.navyLight); for (const f of [1, -1]) S.face([[i * 0.3, -1.6 - i * 0.5, 0], [i * 0.3 + 0.4, -1.8 - i * 0.5, 0], [i * 0.3, -2.0 - i * 0.5, 0]], [0, 0, f]); }
      }, 0.2, WIND + HP);
    }
  }, { name: 'fields' });
}

function rise(X) {
  X.chunk((C, K) => {
    const line = [[58, -58], [80, -54], [108, -50], [140, -48], [176, -52], [214, -58]];
    let prev = null, main;
    line.forEach(([x, z], i) => {
      const [nx, nz] = line[Math.min(i + 1, line.length - 1)], [px, pz] = line[Math.max(i - 1, 0)];
      let w; X.at(C, x, z, face(px, pz, nx, nz), (k) => { w = pylon(k, 22); }, X.h(x, z) - 0.2);
      X.take(x, z, 6);
      if (prev) wires(K, prev, w, 2.6, 0.08);
      if (i === 1) main = w;
      prev = w;
    });
    // a branch line crossing over the loop
    let w2;
    X.at(C, 84, -29.5, 0.1, (k) => { k.push(0, 0, 0, 0, 0, 0, 0.65); w2 = pylon(k, 20); k.pop(); }, X.h(84, -29.5) - 0.2);
    X.take(84, -29.5, 4);
    wires(K, [main[0], main[1], main[2], main[3]], w2.slice(0, 4), 2.0, 0.07);
    for (let x = 60; x < 200; x += 8) X.take(x, x > 100 ? -50 : -56, 6);
    // substation
    X.at(C, 96, -44, -0.3, (k, p) => {
      transformer(k); k.push(4.2, 0, 0); transformer(k); k.pop();
      const q = [[-3, -2.5], [7, -2.5], [7, 2.5], [-3, 2.5], [-3, -2.5]];
      for (let i = 0; i < 4; i++) c.railing(k, [q[i][0], 0, q[i][1]], [q[i + 1][0], 0, q[i + 1][1]], 1.8, 0x8a929e, { gap: 0.5 });
      c.sign(p, 'HIGH VOLTAGE', 2, 1.3, 2.56, 2.2, 0.6, { bg: '#f6b81c', fg: '#2a2c32', frame: 0x2a2c32, style: 'sans', size: 0.7, f: 0.05 });
    });
    X.take(97, -44, 7);
    // line crew's gear
    const P = (x, z, r, f, col, o) => X.put(C, x, z, r, f, col, o);
    P(92.5, -40.5, 0.6, (k) => { spool(k); k.push(1.4, 0, 0.8, 1); spool(k, 0.8); k.pop(); }, 1.1, { r: 0.8 });
    P(74, -42.5, 0.5, (k) => spool(k, 1.1), 0.8);
    P(70, -40, 0.8, (k) => { tp.crate(k, 0.9); k.push(1, 0, 0.3, 0.4); tp.crate(k, 0.7); k.pop(); }, 0.9);
    X.at(C, 66, -44, 0.6, (k) => campTent(k, 0xe8a030, V.navy, 3, 3.4, 2.5)); X.take(66, -44, 3);
    P(86, -45.5, 0, (k) => { metal(k); k.cyl(0, -0.3, 0, 0.06, 0.06, 2.6, 6); enamel(k, V.volt); k.extrude([[-0.6, 1.8], [0.6, 1.8], [0, 2.9]], 0.06, 0.12, { b: 0.01 }); k.mat(0x2a2c32); k.extrude(boltPts(0.3, 0, 2.2), 0.12, 0.14, { b: 0 }); }, 0.15, { r: 0.1 });
    for (const [x, z] of [[90, -33.5], [100, -27]]) X.add('boulder', x, z, 0.9, { space: 2 });
  }, { name: 'pylons', far: 500 });
}

function cove(X) {
  const [cx, cz] = COVE, [mx, mz, myaw] = AT.lostMon;
  X.chunk((C, K) => {
    const P = (x, z, r, f, col, o) => X.put(C, x, z, r, f, col, o);
    // the den behind the lost pet
    X.at(C, mx, mz, myaw, den);
    for (let i = 0; i <= 6; i++) { const a = Math.PI * (1 + i / 6), lx = Math.cos(a) * 3.1, lz = Math.sin(a) * 2.9, s = Math.sin(myaw), co = Math.cos(myaw); X.circ(mx + lx * co + lz * s, mz - lx * s + lz * co, 0.5); }
    X.take(mx, mz, 5);
    // paw prints leading in
    K.mat(0xb89868, 'soil');
    for (let i = 0; i < 16; i++) { const t = i / 16, x = 97 + t * 7 + (i % 2 ? 0.15 : -0.15), z = 8 + t * 9.5 + Math.sin(t * 5) * 0.6; K.lathe(x, X.h(x, z) + 0.02, z, [[0.09, 0], [0, 0.01]], 6); }
    // driftwood
    P(94.8, 17, 1.4, (k) => trunk(k, 5, 0.38), [2.4, 0.45], { r: 0.6 });
    P(106, 13.5, -0.9, (k) => trunk(k, 4.5, 0.35), [2.2, 0.4], { r: 0.6 });
    X.at(C, 90, 19, 0.3, (k) => trunk(k, 8, 0.6)); X.at(C, 114, 17, 2.6, (k) => trunk(k, 7, 0.55)); X.at(C, 70, 23, 0.1, (k) => trunk(k, 7, 0.5));
    X.at(C, 115, 24, 0.5, (k) => { k.push(0, -0.2, 0, 0, 0.15); ribs(k, 9); k.pop(); }); X.take(115, 24, 6);
    X.at(C, 91, 12, 1.2, (k, p) => pp.wreck(p)); X.take(91, 12, 5);
    for (let i = 0; i < 9; i++) {
      const a = 2.2 + i * 0.55, r = 6.5 + (i % 3), x = cx + Math.cos(a) * r * 1.2, z = cz + Math.sin(a) * r * 0.8;
      if (X.clear(x, z, 1.2) && X.h(x, z) > WY + 0.2 && X.ctx.road(x, z) > 0.5) X.add('driftwood', x, z, 1 + (i % 3) * 0.25, { space: 1.5 });
    }
    for (let i = 0; i < qn(16); i++) { const a = X.R() * TAU, r = 2 + X.R() * 9, x = cx + Math.cos(a) * r * 1.3, z = cz + Math.sin(a) * r * 0.7; if (X.h(x, z) > WY + 0.15 && X.clear(x, z, 0)) X.add('shells', x, z, 1.3); }
    // beach camp
    P(101.5, 14.2, 0.8, (k) => { vp.fireRing(k); c.flame(k, 0, 0.1, 0, 0.22, 0.55); }, 0.7);
    P(101.8, 11.8, 0.1, (k) => logSeat(k, 1.8), [0.9, 0.3], { r: 0.4 });
    X.at(C, 107, 8.5, -0.9, (k, p) => pp.shelter(p)); X.take(107, 8.5, 3);
    P(94.5, 20.5, 0.4, (k) => { k.push(0, 0.2, 0, 0, 0.08, 0.2); rowboat(k, 0x6a8aa0, 0xd8ccb4); k.pop(); }, [0.8, 1.8], { r: 1 });
    P(103, 21, 0, (k) => { lobsterPot(k); coil(k, 0.9, 0, 0.4, 0.3); float(k, -0.8, 0.2, 0.3, V.gold, 0.2); }, 0.6, { r: 0.4 });
    // old posts marching into the water
    for (let i = 0; i < 7; i++) { const x = 88 + i * 0.6, z = 22 + i * 2.2; X.at(C, x, z, 0, (k) => cp.gullPost(k, 1.6 - i * 0.12 + (i % 2) * 0.3, i % 3 === 1), WY - 0.3); }
    // rope along the way down
    ropeLine(C, [[93.2, 3], [94.2, 7], [95, 10.5]]); ropeLine(C, [[100.8, 3], [101.8, 7], [103, 10]]);
    // beach set further west
    X.at(C, 60, 24, 0.2, (k) => cp.beachSet(k, V.red)); X.at(C, 64, 25.5, -0.3, (k) => pp.sandcastle(k)); X.at(C, 57, 25, 0.5, (k) => cp.towel(k, V.navyLight));
    X.take(60, 24, 5);
  }, { name: 'cove' });
  // rocky arms
  for (const [ax, az, s] of [[84, 28, 1], [122, 28, 1.15]]) {
    X.add('cliff', ax, az, 0.8 * s, { y: X.h(ax, az) - 1, space: 5 });
    for (let i = 0; i < 7; i++) { const a = (i / 7) * TAU, x = ax + Math.cos(a) * 6 * s, z = az + Math.sin(a) * 7 * s; if (X.edge(x, z) < 3) continue; X.add('boulder', x, z, 1 + (i % 3) * 0.4, { y: Math.max(X.h(x, z), WY - 0.8) - 0.3, space: 2 }); X.foam.ellipse(x, z, 2.2, 2.2, 1.6); }
    X.add('spire', ax + (ax < 100 ? 4 : -5), az + 16, 1.1 * s, { y: WY - 2, variant: ax < 100 ? 0 : 1 }); X.foam.ellipse(ax + (ax < 100 ? 4 : -5), az + 16, 2.8, 2.8, 2.5);
  }
  for (const [x, z, s] of [[160, 45, 1.6], [-125, 45, 1.5]]) { X.add('spire', x, z, s, { y: WY - 2.5 }); X.add('boulder', x + 5, z + 2, 2, { y: WY - 1 }); }
  for (const [x, z, d] of [[110, 9, 1.8], [87, 15, 1.0]]) X.palm(x, z, 0.95, d, { variant: (x | 0) % 3 });
  for (let i = 0; i < qn(40); i++) { const a = Math.PI * (0.9 + X.R() * 1.2), r = 9 + X.R() * 6, x = cx + Math.cos(a) * r * 1.2, z = cz + Math.sin(a) * r; if (X.edge(x, z) > 0.5 && X.free(x, z, 0.3)) X.add('dunegrass', x, z, 1.1 + X.R() * 0.6); }
}

function burrows(X) {
  X.chunk((C, K) => {
    // little diglett mounds around the cave
    const spots = [[128, -6], [126, -20.5], [131, -19], [121, -3.5], [134, -4], [119, -20], [136, -24], [140, 0]];
    spots.forEach(([x, z], i) => {
      if (!X.clear(x, z, 1) || X.ctx.road(x, z) < 1) return;
      X.at(C, x, z, i, (k) => {
        const s = 0.8 + (i % 3) * 0.3;
        k.mat(0xa87a50, 'soil'); k.lathe(0, -0.2, 0, [[1.3 * s, 0, 0.8], [0.8 * s, 0.5 * s], [0.45 * s, 0.65 * s, 1.05], [0.3 * s, 0.4 * s, 0.4], [0, 0.3 * s, 0.2]], 10, { crease: 0 });
        for (let j = 0; j < 5; j++) k.ball(Math.cos(j * 1.3) * 1.2 * s, 0.05, Math.sin(j * 1.3) * 1.2 * s, 0.2, 0.14, 0.18, 5, 3);
      });
    });
    X.put(C, 129, -3.5, 2.4, (k, p) => qp.railCart(k, p, 5), 0, { r: 1.5 });
  }, { name: 'burrows' });
  X.reserve(CAVE.x - 2, CAVE.z - 12, CAVE.x + 16, CAVE.z + 12, 6);
}

export function buildRoute(X) {
  rise(X); cove(X); burrows(X); fields(X);
  X.object(breeze(45, -45, 112, 20));
}
