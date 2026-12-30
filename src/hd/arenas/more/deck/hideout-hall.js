import { QUALITY } from '../../../shared.js';
import { S, PAT, FIN, paint, matte, chrome, glow, fin, hoop, emblem3d, extrudeH, FONT, text, TAU, HP } from './kit.js';
import * as P from './hideout-props.js';

const { C } = P;
export const SIDES = 12, WALL = 32, ROOF = 24, WALK = 7, GATE = 37;
const HALF = WALL * Math.tan(Math.PI / SIDES); // half width of one wall face

const octo = (r, cx = 0, cy = 0) => Array.from({ length: 8 }, (_, i) => { const a = Math.PI / 8 + (i / 8) * TAU; return [cx + Math.cos(a) * r, cy + Math.sin(a) * r]; });

/** Frame standing on wall face i, local +Z toward the hall center. */
export function onWall(X, K, i, inset = 0) {
  const a = X.F.a + (i / SIDES) * TAU, r = WALL - inset;
  return K.push(-Math.sin(a) * r, 0, -Math.cos(a) * r, a);
}

function slit(K, x, col) {
  paint(K, C.dark); K.box(x, 18.5, 0.1, 2.3, 4.2, 0.3, { b: 0 });
  fin(K, col, FIN.soft, 0.4); K.box(x, 18.5, 0.27, 1.7, 3.6, 0.05, { b: 0 });
  paint(K, C.black); for (let j = -2; j <= 2; j++) K.box(x, 18.5 + j * 0.7, 0.34, 1.8, 0.22, 0.1, { b: 0 });
}

// Cargo bays lining the recess on either side of the gate.
function flank(X, K, s, corner) {
  const ax = s * 16.5, az = -5, bx = s * (corner + 1.5), bz = GATE - corner + 1;
  const mx = (ax + bx) / 2, mz = (az + bz) / 2, L = Math.hypot(bx - ax, bz - az);
  let nx = -(bz - az) / L, nz = (bx - ax) / L; if (nx * -mx + nz * (20 - mz) < 0) { nx = -nx; nz = -nz; }
  K.push(mx + nx * 1.5, 0, mz + nz * 1.5, Math.atan2(nx, nz));
  S(K, C.mid, PAT.panel); K.box(0, 3.2, 0.15, L, 6.4, 0.3, { b: 0, ao: 0.4 });
  paint(K, C.redDeep); K.box(0, 5.6, 0.33, L, 0.7, 0.1, { b: 0 });
  for (let i = -2; i <= 2; i++) { paint(K, C.dark); K.box(i * 4, 15, 0.4, 0.8, 18, 0.8, { b: 0.05 }); }
  P.pipe(K, [[-L / 2, 13.5, 1.2], [L / 2, 13.5, 1.2]], 0.55, C.steel);
  P.pipe(K, [[-L / 2, 14.8, 1.0], [L / 2, 14.8, 1.0]], 0.3, C.redDeep);
  for (const x of [-6, 2, 6]) slit(K, x, 0xffa040);
  P.ventHousing(X, K, -2 * s, 10.4, 0.05, 1.7, 0xff8040);
  X.cloth.banner(K.world(4.5 * s, 12.4, 1.2).toArray(), X.yaw(K), 2.6, 5, 0x262632, 0xe8202e, 0.12);
  chrome(K, C.steel); K.rod([4.5 * s - 1.5, 12.45, 1.2], [4.5 * s + 1.5, 12.45, 1.2], 0.07, 0.07, 5);
  // big cargo
  const o = 2.5 * s;
  P.container(K, o, 0, 2.2, 0, s < 0 ? 0x8a2a34 : 0x3a4a78, 7, 3, 3);
  P.container(K, o + 0.4, 3, 2.0, 0.05 * s, 0x565c74, 6.4, 3, 3);
  for (const [x, y, z, k] of [[-1, 0, 5.2, 1.5], [1.6, 0, 5.4, 1.5], [0.2, 2.1, 5.2, 1.4], [-3.6, 0, 5.0, 1.3], [-3.4, 1.82, 5.0, 1.0]]) X.crate(K, o + x * s, y, z, (X.R() - 0.5) * 0.3, k, true);
  for (let i = 0; i < 4; i++) X.drum(K, o + s * (3.8 + (i % 2) * 1.1), 0, 4.8 + Math.floor(i / 2) * 1.1);
  P.wallLamp(X, K, o - s * 5, 7.2, 0.1, C.amber, 1, 1.6);
  X.light(K.world(o, 5, 7).toArray(), 0xffc890, 10, 0.7);
  K.pop();
}

// ---------------------------------------------------------------- the command gate
function commandGate(X, K) {
  const { F, fx, cloth, signs } = X;
  F.push(K, 0, 0, GATE);
  // recess walls joining the gate to the hall
  S(K, C.dark, PAT.panel); K.box(0, 13, -7, 50, 26, 4, { b: 0 });
  const corner = (WALL / Math.cos(Math.PI / SIDES)) * Math.SQRT1_2;
  for (const s of [-1, 1]) {
    S(K, C.concrete, PAT.concrete);
    K.beam([s * 16.5, 13, -5], [s * (corner + 1.5), 13, GATE - corner + 1], 3, 26, { b: 0, ao: 0.4 });
  }
  for (const s of [-1, 1]) flank(X, K, s, corner);

  // dais and stairs
  const DY = 1.2;
  for (let i = 0; i < 4; i++) {
    const h = (DY / 4) * (i + 1), z = 10 - i * 0.7, w = 16 - i * 0.6;
    paint(K, i % 2 ? C.mid : C.steel); K.box(0, h / 2, z - 3, w, h, 6, { b: 0.03, skip: 'y' });
    matte(K, C.redDeep); K.box(0, h / 2 + 0.015, z - 3 + 0.02, 4.6, h, 6, { b: 0, skip: 'y' });
    fin(K, C.glow, FIN.chase, 0.8, i * 0.12); for (const s of [-1, 1]) K.box(s * 2.45, h - 0.07, z + 0.02, 0.14, 0.1, 0.04, { b: 0 });
  }
  K.phase = 0;
  S(K, C.dark, PAT.panel); K.box(0, DY / 2, 1.5, 32, DY, 13, { b: 0.08, skip: 'y' });
  matte(K, C.redDeep); K.box(0, DY + 0.015, 4, 4.6, 0.03, 8, { b: 0 });
  S(K, C.haz, PAT.hazard); for (const s of [-1, 1]) K.box(s * 12, DY - 0.3, 8.02, 7.6, 0.4, 0.06, { b: 0 });
  for (const s of [-1, 1]) {
    P.guardRail(K, [[s * 8.2, 7.8], [s * 13, 7.8]], DY);
    for (let i = 0; i < 3; i++) X.seat(K, s * (9 + i * 1.6), DY, 6.6 - (i % 2) * 0.7, -s * 0.3);
  }

  // monumental frame around the vault
  const EY = 7.0, ER = 4.3;
  S(K, C.mid, PAT.panel, 1);
  K.extrude([[-11, 0], [11, 0], [11, 9], [6, 14.4], [-6, 14.4], [-11, 9]], -5, -1.5, { b: 0.4, back: false });
  paint(K, C.dark); K.extrude([[-9.6, 0], [9.6, 0], [9.6, 8.6], [5.4, 13.2], [-5.4, 13.2], [-9.6, 8.6]], -1.5, -1.2, { b: 0.15, back: false });
  for (const s of [-1, 1]) {
    paint(K, C.red); K.extrude([[s * 10.0, DY], [s * 10.6, DY], [s * 10.6, 8.9], [s * 5.9, 14.0], [s * 5.5, 13.6], [s * 10.0, 8.7]], -1.5, -1.3, { b: 0.03, back: false });
    for (let i = 0; i < 6; i++) { fin(K, C.glow, FIN.chase, 1, i / 6); K.rbox(s * 8.3, DY + 1.4 + i * 1.1, -1.1, 1.3, 0.32, 0.2, 0, 0, s * 0.5, { b: 0 }); }
    K.phase = 0;
    chrome(K); K.rod([s * 6.6, DY, -0.6], [s * 6.6, DY + 4, -0.6], 0.25, 0.25, 10);
    paint(K, C.dark); K.cyl(s * 6.6, DY, -0.6, 0.45, 0.45, 2.0, 10);
    S(K, C.haz, PAT.hazard); K.box(s * 8.4, DY + 0.35, -1.1, 2.4, 0.6, 0.2, { b: 0 });
  }

  // the vault door bearing the emblem
  K.push(0, EY, -1.2);
  paint(K, C.steel); extrudeH(K, octo(ER + 1.5), [octo(ER)], 0, 1.2, 0.25);
  paint(K, C.dark); extrudeH(K, octo(ER + 0.3), [octo(ER - 0.3)], 0, 1.5, 0.1);
  for (let i = 0; i < 8; i++) { // locking bolts
    K.push(0, 0, 0.6, 0, 0, (i / 8) * TAU);
    chrome(K, C.light); K.box(ER + 1.7, 0, 0, 1.4, 0.7, 0.6, { b: 0.08 });
    paint(K, C.dark); K.box(ER + 1.0, 0, 0.65, 0.9, 1.3, 0.3, { b: 0.06 });
    K.pop();
  }
  matte(K, 0x14141c); K.extrude(octo(ER), 0, 0.1, { b: 0, back: false });
  for (let i = 0; i < 16; i++) {
    K.push(0, 0, 0.12, 0, 0, (i / 16) * TAU);
    fin(K, i % 2 ? 0x6a0c1c : 0x3a0a16, FIN.soft, 1); K.extrude([[1.2, -0.2], [ER - 0.2, -0.85], [ER - 0.2, 0.85], [1.2, 0.2]], 0, 0.04, { b: 0, back: false });
    K.pop();
  }
  fin(K, C.glow, FIN.neon, 0.8); extrudeH(K, octo(ER - 0.3), [octo(ER - 0.6)], 0.3, 0.6, 0);
  for (let i = 0; i < 32; i++) {
    const a = (i / 32) * TAU; fin(K, i % 4 ? C.amber : 0xffe0c0, FIN.chase, 0.9, i / 8);
    K.ball(Math.cos(a) * (ER + 0.75), Math.sin(a) * (ER + 0.75), 1.25, 0.14, 0.14, 0.1, 6, 4);
  }
  K.phase = 0;
  paint(K, C.black); emblem3d(K, 0, 0, 0.1, 6.0, 0.9, 0.01, 0.05);
  fin(K, 0xfff0e8, FIN.soft, 0.9); emblem3d(K, 0, 0, 0.8, 6.0, 0.4, 0.004, 0.028);
  fin(K, 0xe0101c, FIN.neon, 0.7); emblem3d(K, 0, 0, 1.0, 6.0, 0.8, 0.016);
  const hub = K.world(0, 0, 2.5).toArray();
  K.pop();
  fx.halo(hub, 10, C.glow, 0.25, { push: 2 });
  X.light(K.world(0, 6, 5).toArray(), C.glow, 16, 1.0);
  X.light(K.world(0, 2, 9).toArray(), C.glow, 10, 0.6);

  const sign = signs.add(1024, 128, (g, w, h) => {
    g.fillStyle = '#16161e'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#f0b020';
    for (const x0 of [0, w - 150]) { g.save(); g.beginPath(); g.rect(x0, 0, 150, h); g.clip(); for (let i = -4; i < 8; i++) { g.beginPath(); g.moveTo(x0 + i * 48, h); g.lineTo(x0 + i * 48 + 24, h); g.lineTo(x0 + i * 48 + 24 + h, 0); g.lineTo(x0 + i * 48 + h, 0); g.fill(); } g.restore(); }
    text(g, 'TEAM ROCKET', w / 2, h / 2 + 4, 104, w - 360, { font: FONT.punch, style: 'italic 800', fill: '#ff4a48', spacing: 0.12 });
  });
  paint(K, C.black); K.box(0, 15.3, -2.6, 12.4, 1.9, 1.6, { b: 0.1 });
  signs.put(K, sign, 0, 15.3, -1.78, 12, 1.5, 1.3);

  for (const s of [-1, 1]) {
    // flanking towers with banners and beacons
    const tx = s * 13.6;
    S(K, C.dark, PAT.panel); K.box(tx, 9, -1, 4.4, 18, 5, { b: 0.25, ao: 0.4 });
    paint(K, C.steel); K.box(tx, 13, 1.6, 4.8, 0.6, 0.8, { b: 0.1 }); K.box(tx, 18, -1, 5, 0.8, 5.6, { b: 0.1 });
    cloth.banner(K.world(tx, 12.4, 2.1).toArray(), F.ry, 3.2, 9, 0x262632, 0xe8202e, 0.15);
    chrome(K, C.steel); K.rod([tx - 1.9, 12.45, 2.1], [tx + 1.9, 12.45, 2.1], 0.09, 0.09, 6);
    P.beacon(X, K, tx, 18.4, 0, 2.2, C.glow, 8);
    // forward pylons
    const px = s * 14.6;
    S(K, C.mid, PAT.panel); K.box(px, 3, 7, 2.6, 6, 2.6, { b: 0.18, ao: 0.4 });
    S(K, C.haz, PAT.hazard); K.box(px, 0.8, 7, 2.7, 1.0, 2.7, { b: 0.05 });
    paint(K, C.steel); K.box(px, 6.2, 7, 3.0, 0.45, 3.0, { b: 0.1 });
    for (let i = 0; i < 3; i++) { fin(K, C.amber, FIN.chase, 1, i / 3); K.box(px, 2.6 + i * 1.0, 8.32, 1.4, 0.35, 0.1, { b: 0 }); }
    K.phase = 0;
    P.beacon(X, K, px, 6.42, 7, 1.8, C.glow, 7);
    P.wallLamp(X, K, s * 10.3, 11.2, -1.6, C.amber, 1, 1.4);
    for (let i = 0; i < 3; i++) { const x = s * (8 + i * 1.1); P.pipe(K, [[x, 12 - i, -3], [x, ROOF, -3]], 0.4 - i * 0.07, [C.steel, C.redDeep, 0x4a6a8a][i]); }
    fx.smoke(K.world(s * 7.5, DY + 0.3, 1.5).toArray(), { n: 8, vel: [0, 7, 0], r0: 0.7, r1: 2.8, life: 5, c: 0xc8b8d8, a: 0.28, jitter: 0.6 });
  }
  K.pop();
}

// ---------------------------------------------------------------- bays around the hall
function shell(X, K, i) {
  S(K, C.concrete, PAT.concrete); K.box(0, ROOF / 2, -1, HALF * 2 + 1.5, ROOF, 2, { b: 0, ao: 0.45 });
  S(K, C.mid, PAT.panel); K.box(0, 3.2, 0.15, HALF * 2, 6.4, 0.3, { b: 0, ao: 0.4 });
  paint(K, C.redDeep); K.box(0, 5.6, 0.33, HALF * 2, 0.7, 0.1, { b: 0 });
  S(K, C.haz, PAT.hazard); K.box(0, 0.35, 0.35, HALF * 2, 0.7, 0.12, { b: 0 });
  // upper pipe run
  P.pipe(K, [[-HALF - 0.5, 13.5, 1.0], [HALF + 0.5, 13.5, 1.0]], 0.55, C.steel);
  P.pipe(K, [[-HALF - 0.5, 14.8, 0.8], [HALF + 0.5, 14.8, 0.8]], 0.3, i % 2 ? C.redDeep : 0x4a6a8a);
  P.pipe(K, [[-HALF - 0.5, 12.5, 0.6], [HALF + 0.5, 12.5, 0.6]], 0.18, C.haz, false);
}

function catwalk(X, K, crowdN = 3) {
  const d = 3;
  paint(K, C.dark); K.box(0, WALK - 0.15, d / 2, HALF * 2 + 0.4, 0.3, d, { b: 0 });
  S(K, C.haz, PAT.hazard); K.box(0, WALK - 0.15, d + 0.02, HALF * 2 - 1, 0.26, 0.06, { b: 0 });
  P.guardRail(K, [[-HALF + 0.8, d - 0.1], [HALF - 0.8, d - 0.1]], WALK);
  paint(K, C.mid); for (const x of [-5, 0, 5]) K.beam([x, WALK - 2.4, 0.3], [x, WALK - 0.3, d - 0.3], 0.2, 0.25, { b: 0 });
  for (let k = 0; k < crowdN; k++) if (QUALITY.k > 0.5 || k % 2 === 0) X.seat(K, (X.R() - 0.5) * 12, WALK, d - 0.8 - X.R() * 0.6, (X.R() - 0.5) * 0.6);
  // strip light under the walk
  glow(K, C.cool, 0.9); K.box(0, WALK - 0.36, d - 0.6, 8, 0.1, 0.3, { b: 0 });
  X.light(K.world(0, 3, d + 1).toArray(), 0x90b0ff, 9, 0.55);
}

function upper(X, K, i) {
  if (i % 3 === 0) P.ventHousing(X, K, 0, 10.2, 0.05, 1.9, i % 2 ? 0xff8040 : 0x60a0ff);
  else if (i % 3 === 1) {
    for (const s of [-1, 1]) {
      X.cloth.banner(K.world(s * 4, 12, 0.8).toArray(), X.yaw(K), 2.4, 4.2, 0x262632, 0xe8202e, 0.12);
      chrome(K, C.steel); K.rod([s * 4 - 1.4, 12.05, 0.8], [s * 4 + 1.4, 12.05, 0.8], 0.07, 0.07, 5);
    }
  } else {
    S(K, C.dark, PAT.grate); K.box(0, 10, 0.2, 9, 3.2, 0.4, { b: 0.05 });
    paint(K, C.steel); K.box(0, 11.7, 0.3, 9.4, 0.25, 0.6, { b: 0.03 }); K.box(0, 8.3, 0.3, 9.4, 0.25, 0.6, { b: 0.03 });
  }
  // clerestory slits
  for (let k = -2; k <= 2; k++) slit(K, k * 3, i % 2 ? 0xff5040 : 0xffa040);
}

function stack(X, K, x, z, n = 5, spread = 2.5) {
  const spots = [[0, 0, 0], [1.8, 0, 0.2], [-1.8, 0, -0.1], [0.8, 1.4, 0.1], [0.3, 0, 1.7], [-0.9, 1.4, 0], [0.6, 2.8, 0.1], [2.2, 0, 1.9]];
  for (let i = 0; i < Math.min(n, spots.length); i++) { const [a, y, b] = spots[i]; X.crate(K, x + a, y, z + b * (spread / 2.5), (X.R() - 0.5) * 0.35, 1); }
}
function drums(X, K, x, z, n = 4) { for (let i = 0; i < n; i++) X.drum(K, x + (i % 3) * 1.0 + (X.R() - 0.5) * 0.2, 0, z + Math.floor(i / 3) * 1.0 + (i % 2) * 0.3); }

const BAYS = {
  store(X, K) { P.shelving(X, K, 0, 1.6, 0, 4, 2); stack(X, K, -3, 5.5, 5); drums(X, K, 3.5, 5, 5); },
  lab(X, K, i) {
    const col = i % 2 ? 0x40e0c0 : 0xb070ff;
    for (const x of [-4.5, 0, 4.5]) { P.tank(X, K, x, 0, 2.6, 1.4, 4.6, col); P.pipe(K, [[x, 5.6, 2.6], [x, 6.3, 2.6], [x, 6.3, 0.3]], 0.25, C.steel, false); }
    P.consoleDesk(X, K, -2.2, 0, 6.2, 0.2, 2.8, col); P.ballCage(X, K, 3.5, 6.3, -0.3);
  },
  control(X, K) {
    P.screenWall(X, K, 0, 3.6, 0.6, 4, 2, 2.3, 1.45, 0x40c8ff);
    for (const x of [-3.4, 0, 3.4]) P.consoleDesk(X, K, x, 0, 4.2 + Math.abs(x) * 0.2, -x * 0.08, 3, 0x40c8ff);
    for (const x of [-7, 7]) P.rack(K, x, 0, 1.2);
    X.seat(K, -1.5, 0, 5.6, Math.PI); X.seat(K, 2.6, 0, 6.2, Math.PI + 0.4);
  },
  cargo(X, K, i) {
    P.container(K, -2.5, 0, 2.4, 0.05, i % 2 ? 0x8a2a34 : 0x3a4a78); P.container(K, -2.2, 3, 2.2, -0.06, 0x4a5068);
    P.container(K, 5.2, 0, 4.2, HP + 0.15, 0x6a6e80, 6);
    stack(X, K, -3.5, 6.2, 6); P.forklift(K, 1.2, 7, -0.7); X.crate(K, 0.05, 0.55, 8.4, -0.7, 0.9);
  },
  plant(X, K) {
    for (const x of [-5, -3.6, 4.5]) P.pipe(K, [[x, 0, 1.2], [x, 5, 1.2], [x, 6.2, 0.2]], x > 0 ? 0.7 : 0.45, x > 0 ? 0x4a6a8a : C.steel);
    P.pipe(K, [[-7.5, 2.2, 1.6], [7.5, 2.2, 1.6]], 0.5, C.redDeep);
    P.valve(K, -1, 2.2, 2.6, 0.6); P.valve(K, 2, 2.2, 2.6, 0.45);
    // generator block
    paint(K, C.mid); K.box(0.5, 1.3, 4.6, 5, 2.6, 2.4, { b: 0.15, ao: 0.3 });
    S(K, C.dark, PAT.grate); K.box(-0.6, 1.4, 5.82, 2.2, 1.6, 0.06, { b: 0 });
    S(K, C.haz, PAT.hazard); K.box(0.5, 2.65, 4.6, 5.1, 0.2, 2.5, { b: 0.03 });
    for (let k = 0; k < 4; k++) { fin(K, k % 2 ? C.green : C.amber, FIN.blink, 1, k * 0.27); K.box(1.4 + k * 0.35, 1.8, 5.83, 0.2, 0.2, 0.06, { b: 0 }); }
    K.phase = 0;
    P.pipe(K, [[2, 2.7, 4.4], [2, 4.5, 4.4], [2, 4.5, 1.6]], 0.3, C.steel, false);
    X.fx.smoke(K.world(-4.3, 3.5, 2).toArray(), { n: 10, vel: [0, 6, 0], r0: 0.5, r1: 2.4, life: 4, c: 0xc0c8e0, a: 0.35, jitter: 0.4 });
    drums(X, K, 4.5, 5.5, 4);
  },
  lift(X, K) {
    // freight elevator
    paint(K, C.dark); K.box(0, 3.4, 0.5, 9, 6.8, 1, { b: 0.1 });
    S(K, C.steel, PAT.rib); K.push(0, 2.9, 1.02, 0, 0, HP); K.box(0, 0, 0, 5.6, 7, 0.1, { b: 0 }); K.pop();
    S(K, C.haz, PAT.hazard); for (const s of [-1, 1]) K.box(s * 4, 3, 1.05, 0.7, 6, 0.2, { b: 0 });
    K.box(0, 6.1, 1.05, 8.7, 0.6, 0.2, { b: 0 });
    X.signs.put(K, X.level, 0, 3.2, 1.1, 4.4, 1.65);
    for (const s of [-1, 1]) { P.wallLamp(X, K, s * 5.4, 4.5, 0.3, C.glow, 1, 1.4); stack(X, K, s * 6, 4, 3); }
    S(K, C.amber, PAT.chevron); for (const s of [-1, 1]) { K.push(s * 5.4, 2.2, 0.34, 0, 0, s > 0 ? Math.PI : 0); const ids = [[-1, 0], [1, 0], [1, 1], [-1, 1]].map(([u, v]) => K.v(u, v - 0.5, 0, 0, 0, 1, u, v)); K.quad(...ids); K.pop(); }
  },
};

export function buildHall(X, K, T) {
  commandGate(X, K);
  X.level = X.signs.add(512, 192, (g, w, h) => { g.clearRect(0, 0, w, h); text(g, 'B4F', w / 2, h / 2 + 6, 190, w - 30, { font: FONT.punch, style: 'italic 800', fill: '#f0b020', stroke: '#1a1a22', lw: 14 }); });
  const plan = [null, null, 'cargo', 'lab', 'control', 'store', 'lift', 'plant', 'lab', 'store', 'cargo', null];
  for (let i = 0; i < SIDES; i++) {
    // column on each corner
    const a = X.F.a + ((i + 0.5) / SIDES) * TAU, rc = WALL / Math.cos(Math.PI / SIDES) - 0.8;
    if (i >= 1 && i <= 10) {
      K.push(-Math.sin(a) * rc, 0, -Math.cos(a) * rc, a);
      P.column(K, 0, 0, ROOF, 1.6);
      if (i % 2) P.beacon(X, K, 0, 4.6, 1.6, 1.3, i % 4 === 1 ? C.glow : C.amber, 7);
      else P.wallLamp(X, K, 0, 4.4, 0.9, C.glow, 1, 1.5);
      if (i % 2) { paint(K, C.dark); K.box(0, 4.5, 1.3, 1.2, 0.2, 1.2, { b: 0.03 }); }
      K.pop();
    }
    if (!plan[i]) continue;
    onWall(X, K, i);
    shell(X, K, i); catwalk(X, K, i === 6 ? 5 : 3); upper(X, K, i); BAYS[plan[i]](X, K, i);
    K.pop();
  }

  // ---- roof
  matte(T, 0x2a2c3a); T.lathe(0, ROOF, 0, [[0, 0], [60, 0]], 24);
  for (let i = 0; i < 6; i++) {
    const a = X.F.a + ((i + 0.5) / SIDES) * TAU, x = Math.sin(a) * 34, z = Math.cos(a) * 34;
    P.truss(T, [x, ROOF - 2, z], [-x, ROOF - 2, -z], 2, C.dark);
  }
  paint(T, C.mid); hoop(T, 0, ROOF - 3.4, 0, 13, 0.35, 48, 6); hoop(T, 0, ROOF - 3.4, 0, 24, 0.3, 48, 6);
  // lighting ring over the court
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU, x = Math.cos(a) * 13, z = Math.sin(a) * 13;
    T.push(x, ROOF - 4.1, z, Math.atan2(-x, -z), 0.7);
    paint(T, C.black); T.box(0, 0, 0, 1.1, 0.9, 1.0, { b: 0.08 });
    glow(T, 0xfff2e0, 1.4); T.box(0, 0, 0.52, 0.9, 0.7, 0.05, { b: 0 });
    T.pop();
    X.fx.halo([x * 0.97, ROOF - 4.4, z * 0.97], 2.2, 0xfff0e0, 0.3, { push: 1 });
    if (i % 2 === 0) X.fx.beam([x, ROOF - 4.3, z], [x * 0.45, 0, z * 0.45], 0.6, 4.5, 0xc8d8ff, 0.07);
  }
  for (let i = 2; i <= 10; i += 2) { const a = X.F.a + (i / SIDES) * TAU; P.hangLamp(X, T, -Math.sin(a) * 24, 13.5, -Math.cos(a) * 24, ROOF - 3.4, 0xffd8a8, 4.5, 0.1); }
  for (let i = 0; i < 8; i++) { const a = X.F.a + ((i * 1.5 + 0.3) / SIDES) * TAU, b = a + 0.5; P.cable(T, [-Math.sin(a) * 30, 17, -Math.cos(a) * 30], [-Math.sin(b) * 24, ROOF - 3.4, -Math.cos(b) * 24], 2.5); }

  // loose cargo between the bays, outside the camera ring
  for (let i = 2; i < 10; i++) {
    const a = X.F.a + ((i + 0.5) / SIDES) * TAU, r = 25.5;
    K.push(-Math.sin(a) * r, 0, -Math.cos(a) * r, a);
    if (i % 3 === 0) P.floodlight(X, K, 0, 0, 0, 0.3, 4.5, 0xd8e8ff, 9);
    else if (i % 3 === 1) { stack(X, K, 0, 0, 4); drums(X, K, 3, 0.5, 3); }
    else { P.ballCage(X, K, 0, 0, 0.2); drums(X, K, -3.5, -0.5, 3); }
    K.pop();
  }
}
