import { glass, gableRoof, gableFill } from '../../../../../hd/town/parts.js';
import { COL, CFX, FX, HP, TAU, LOW, seg, c, paint, gloss, wood, lampOn, xring, curve, mix, archPts, circlePts, board } from './kit.js';
import { bikeWheel, helmet } from './bikes.js';

// Props for Cycling Road, authored at the origin of K and facing +Z.

/** Giant spoked wheel emblem in the XY plane. */
export function bigWheel(K, r, col = COL.red, n = 12) {
  paint(K, col); K.torus(0, 0, 0, r, r * 0.11, seg(28, 16), 6);
  gloss(K, COL.chrome); K.torus(0, 0, 0, r * 0.86, r * 0.035, seg(24, 14), 4);
  for (let i = 0; i < n; i++) { const a = (i / n) * TAU; K.rod([0, 0, 0], [Math.cos(a) * r * 0.86, Math.sin(a) * r * 0.86, 0], r * 0.022, r * 0.022, 4, { top: false }); }
  gloss(K, COL.yellow); c.disc(K, 0, 0, -r * 0.08, r * 0.16, r * 0.16, 12, 0.02);
  K.push(0, 0, 0, Math.PI); c.disc(K, 0, 0, 0, r * 0.16, r * 0.09, 12, 0); K.pop();
}

/** Toll booth, 2.4 x 3 m. */
export function booth(C, col = COL.red) {
  const { K } = C, hw = 1.2, hd = 1.5;
  K.mat(COL.stone, 'stone'); K.box(0, -0.3, 0, 3.0, 1.2, 3.6, { b: 0.08 });
  paint(K, COL.yellow); K.box(0, 0.3, 0, 3.05, 0.1, 3.65, { b: 0.02 });
  paint(K, col); K.box(0, 0.85, 0, hw * 2, 1.1, hd * 2, { b: 0.08, ao: 0.2 });
  paint(K, COL.white); K.box(0, 1.45, 0, hw * 2 + 0.2, 0.12, hd * 2 + 0.2, { b: 0.04 });
  for (const a of [-1, 1]) for (const b of [-1, 1]) K.box(a * (hw - 0.08), 2.1, b * (hd - 0.08), 0.18, 1.3, 0.18, { b: 0.03 });
  for (let i = 0; i < 4; i++) {
    const w = (i % 2 ? hd : hw) - 0.15, d = (i % 2 ? hw : hd) - 0.06;
    K.push(0, 0, 0, i * HP);
    glass(K, [[-w, 1.5], [w, 1.5], [w, 2.7], [-w, 2.7]], d, i === 0);
    paint(K, COL.white); K.box(0, 2.1, d + 0.02, 0.07, 1.2, 0.06, { b: 0 });
    K.pop();
  }
  paint(K, COL.white); K.box(0, 2.85, 0, hw * 2 + 0.1, 0.3, hd * 2 + 0.1, { b: 0.05 });
  c.hipRoof(K, hw + 0.5, hd + 0.5, 3.05, 1.0, { col, alt: mix(col, 0xffffff, 0.2), trim: COL.white, under: COL.cream, tw: 0.6, step: 0.45 });
  c.sign(C, 'TOLL', 0, 0.9, hd, 1.5, 0.5, { bg: '#fbf6ec', fg: '#e8483a', f: 0, shadow: null, px: 64 });
}

/** Raised striped barrier arm. */
export function barrier(K, len = 4.5, lift = 1.25) {
  paint(K, COL.yellow); K.box(0, 0.5, 0, 0.5, 1.2, 0.5, { b: 0.06 });
  paint(K, COL.iron); K.box(0, 1.12, 0, 0.56, 0.1, 0.56, { b: 0.03 });
  K.push(0, 0.95, 0.32, 0, 0, lift);
  const n = Math.round(len / 0.6);
  for (let i = 0; i < n; i++) { paint(K, i % 2 ? COL.white : COL.red); K.box(((i + 0.5) / n) * len, 0, 0, len / n, 0.16, 0.1, { b: 0 }); }
  paint(K, COL.iron); K.box(-0.4, 0, 0, 0.6, 0.3, 0.16, { b: 0.04 });
  K.pop();
  K.mat(0x40e070, 'plain', CFX.pulse); K.ball(0, 1.3, 0, 0.13, 0.13, 0.13, 8, 6);
}

/** Toll-gate arch spanning the road. Local +Z faces oncoming riders. */
export function tollGate(C, { span = 7.8, title = 'CYCLING ROAD', back = 'ROUTE 16', col = COL.red, col2 = COL.teal, sub = 'START' } = {}) {
  const { K } = C, H = 6.4;
  for (const s of [-1, 1]) {
    const x = s * span;
    K.mat(COL.stone, 'masonry'); K.box(x, 0.2, 0, 2.0, 2.6, 2.4, { b: 0.08, ao: 0.3 });
    K.mat(0xe0d6c4, 'stone'); K.box(x, 1.55, 0, 2.2, 0.25, 2.6, { b: 0.06 });
    // twin pylons
    for (const z of [-0.7, 0.7]) {
      paint(K, COL.white); K.box(x, (1.6 + H + 1.6) / 2, z, 0.9, H, 0.7, { b: 0.1 });
      paint(K, col); for (let i = 0; i < 3; i++) K.box(x, 2.6 + i * 1.5, z, 0.96, 0.5, 0.76, { b: 0.04 });
    }
    paint(K, col2); K.box(x, H + 1.8, 0, 1.4, 0.5, 2.6, { b: 0.1 });
    c.flagPole(C, x, H + 2, 0, 3.2, 2.0, 1.2, [col, COL.white, col2]);
    C.rect(x, 0, 1.0, 1.2, 0, 8);
    // hanging banner on the inner face
    K.push(x - s * 0.5, 0, 0, -s * HP);
    c.banner(C, 0, 5.2, 0.25, 1.1, 2.4, col2, { trim: COL.white, mark: circlePts(1, 10), amp: 0.06 });
    K.pop();
  }
  // arched truss
  const arch = (t, lift = 0) => [lerpX(t, span), H + Math.sin(t * Math.PI) * 1.3 + lift];
  const n = 16;
  for (const z of [-0.6, 0.6]) for (const lift of [0, 1.5]) {
    paint(K, lift ? col : COL.white);
    K.sweep(Array.from({ length: n + 1 }, (_, i) => [...arch(i / n, lift), z]), [[-0.16, -0.16], [0.16, -0.16], [0.16, 0.16], [-0.16, 0.16]], { up: [0, 0, 1] });
  }
  paint(K, COL.white);
  for (let i = 0; i < n; i++) for (const z of [-0.6, 0.6]) {
    const a = arch(i / n, i % 2 ? 1.5 : 0), b = arch((i + 1) / n, i % 2 ? 0 : 1.5);
    K.beam([a[0], a[1], z], [b[0], b[1], z], 0.12, 0.12, { b: 0 });
  }
  for (let i = 0; i <= n; i += 2) { const a = arch(i / n, 1.5); K.box(a[0], a[1], 0, 0.14, 0.14, 1.3, { b: 0 }); }
  // canopy skin
  paint(K, col2);
  K.grid(n, 1, (u, v) => [...arch(u, 1.72), (v - 0.5) * 2.6], { two: true, flip: true });
  // name boards
  const hex = '#' + col.toString(16).padStart(6, '0');
  const o = { bg: hex, fg: '#ffffff', edge: '#f8c63a', frame: COL.white, f: 0.16, d: 0.2, r: 0.3, px: 160, size: 0.72 };
  c.sign(C, title, 0, H + 1.55, 0.85, 9.5, 1.7, o);
  K.push(0, 0, 0, Math.PI); c.sign(C, back, 0, H + 1.55, 0.85, 9.5, 1.7, o); K.pop();
  paint(K, COL.white); K.box(0, H + 1.55, 0, 9.6, 1.8, 1.8, { b: 0.05 });
  // chequered valance
  for (let i = 0; i < 28; i++) for (let j = 0; j < 2; j++) {
    K.mat((i + j) % 2 ? COL.white : 0x2c2e38);
    const t0 = 0.08 + (i / 28) * 0.84, t1 = 0.08 + ((i + 1) / 28) * 0.84, l0 = -0.85 + j * 0.35;
    const q = (z) => [[...arch(t0, l0), z], [...arch(t1, l0), z], [...arch(t1, l0 + 0.35), z], [...arch(t0, l0 + 0.35), z]];
    for (const z of [0.7, -0.7]) K.face(q(z), [0, 0, Math.sign(z)]);
  }
  // start lights
  for (const x of [-3, 3]) {
    paint(K, COL.iron); K.box(x, H + 0.1, 0.9, 0.6, 1.3, 0.4, { b: 0.08 }); K.box(x, H + 0.9, 0.9, 0.1, 0.5, 0.1, { b: 0 });
    [0xff4030, 0xffc030, 0x40e070].forEach((q, i) => { K.mat(q, 'plain', i === 2 ? CFX.pulse : CFX.enamel); K.ball(x, H + 0.5 - i * 0.4, 1.1, 0.15, 0.15, 0.08, 8, 6); });
  }
  board(C, sub, 0, H + 0.15, 0.95, 3.2, 0.7, { bg: '#27406e', fg: '#f8c63a', frame: COL.yellow, f: 0.08, d: 0.12, px: 96 });
  // spinning wheel on top
  paint(K, COL.white); K.cyl(0, H + 2.4, 0, 0.25, 0.15, 1.6, 8);
  C.spin(0, H + 5.3, 0, [0, 1, 0], 0.7, (S) => { bigWheel(S, 1.7, col); c.pokeBall(S, 0, 0, 0, 0.5, { both: true }); });
  // bulbs along the arch
  if (!LOW) for (let i = 1; i < 16; i++) { const [x, y] = arch(i / 16, 1.5); if (Math.abs(x) < 5.2) continue; lampOn(K); for (const z of [-0.8, 0.8]) K.ball(x, y, z, 0.1, 0.1, 0.1, 6, 4); }
}
const lerpX = (t, span) => -span + 2 * span * t;

/** Row of bike hoops under a canopy. */
export function bikeRack(C, w = 6) {
  const { K } = C;
  K.mat(0xd8ccb6, 'stone'); K.box(0, -0.15, -0.2, w + 1.2, 0.4, 3.0, { b: 0.05 });
  gloss(K, COL.steel);
  K.rod([-w / 2, 0.12, -0.6], [w / 2, 0.12, -0.6], 0.05, 0.05, 6, { bottom: true });
  for (let i = 0; i < 6; i++) {
    const x = -w / 2 + 0.5 + (i * (w - 1)) / 5;
    xring(K, x, 0.5, -0.45, 0.28, 0.035, 8, 5, Math.PI);
    for (const s of [-1, 1]) K.rod([x, 0.05, -0.45 + s * 0.28], [x, 0.5, -0.45 + s * 0.28], 0.035, 0.035, 5, { top: false });
  }
  // shelter
  for (const s of [-1, 1]) {
    paint(K, COL.navy);
    K.tube(curve([[s * (w / 2 + 0.3), 0, -1.3], [s * (w / 2 + 0.3), 2.2, -1.3], [s * (w / 2 + 0.3), 2.9, -0.8], [s * (w / 2 + 0.3), 3.0, 1.0]], 8), 0.09, 6);
  }
  const n = 12, W = w + 1.2;
  for (let i = 0; i < n; i++) {
    K.mat(i % 2 ? COL.white : COL.teal, 'cloth');
    const x0 = -W / 2 + (i * W) / n;
    K.grid(1, 6, (u, v) => [x0 + (u * W) / n, 2.75 + Math.sin(v * 2.4) * 0.4, -1.7 + v * 3.0], { two: true, flip: true });
    K.grid(2, 1, (u, v) => [x0 + (u * W) / n, 3.02 - v * (0.22 + Math.sin(u * Math.PI) * 0.1), 1.3], { two: true });
  }
  paint(K, COL.navy); K.box(0, 1.3, -1.45, w + 0.6, 0.1, 0.1, { b: 0 });
  K.mat(COL.wood, 'boards'); K.box(0, 0.9, -1.5, w + 0.4, 1.7, 0.08, { ao: 0.3 });
  for (const s of [-1.8, 1.8]) { paint(K, COL.navy); K.box(s, 3.3, 0.6, 0.08, 0.8, 0.08, { b: 0 }); }
  board(C, 'BIKE HIRE', 0, 3.85, 0.6, 4.4, 0.9, { bg: '#e8483a', fg: '#ffffff', edge: '#f8c63a', frame: COL.white, f: 0.1, r: 0.25, px: 128 });
  [COL.red, COL.yellow, COL.blue, COL.lime].forEach((q, i) => helmet(K, -2.2 + i * 1.45, 1.95, -1.3, q));
  wood(K, COL.woodDark); K.box(0, 1.92, -1.3, w, 0.06, 0.4, { b: 0.01 });
}

export function airPump(K) {
  paint(K, COL.blue); K.box(0, 0.7, 0, 0.4, 1.5, 0.3, { b: 0.08 });
  K.mat(COL.white); c.disc(K, 0, 1.15, 0.15, 0.13, 0.03, 12, 0);
  K.mat(COL.rubber); K.tube(curve([[0.2, 1.0, 0], [0.45, 0.6, 0.1], [0.4, 0.25, 0.15], [0.25, 0.5, 0.18]], 6), 0.025, 4);
  paint(K, COL.yellow); K.box(0, 1.5, 0, 0.46, 0.12, 0.36, { b: 0.04 });
}

// ---------------------------------------------------------------- biker clutter
export function fireBarrel(C, smoke = false) {
  const { K } = C;
  K.mat(0x5a4a48, 'plain'); K.lathe(0, 0, 0, [[0.32, 0, 0.7], [0.32, 0.9], [0.29, 0.9], [0.29, 0.7, 0.3]], 12);
  K.mat(0xff7a2a, 'plain', CFX.lamp); for (let i = 0; i < 6; i++) { const a = i * 1.05; K.ball(Math.cos(a) * 0.31, 0.35 + (i % 2) * 0.2, Math.sin(a) * 0.31, 0.04, 0.04, 0.04, 5, 3); }
  K.lathe(0, 0.78, 0, [[0.29, 0], [0, 0.02]], 10);
  c.flame(K, 0, 0.78, 0, 0.26, 0.8);
  if (smoke) C.puff(0, 1.6, 0);
}

export function cooler(K, col = COL.blue) {
  paint(K, col); K.box(0, 0.22, 0, 0.7, 0.44, 0.42, { b: 0.05 });
  paint(K, COL.white); K.box(0, 0.48, 0, 0.74, 0.1, 0.46, { b: 0.04 });
  for (let i = 0; i < 2; i++) { gloss(K, i ? COL.red : COL.lime); K.cyl(-0.15 + i * 0.25, 0.53, 0.05 * i, 0.04, 0.04, 0.13, 8); }
}

export function jerryCan(K, col = COL.red) {
  paint(K, col); K.box(0, 0.22, 0, 0.36, 0.44, 0.18, { b: 0.04 });
  K.box(-0.05, 0.48, 0, 0.2, 0.05, 0.06, { b: 0.01 });
  gloss(K, COL.yellow); K.rod([0.12, 0.42, 0], [0.2, 0.54, 0], 0.03, 0.025, 6);
}

export function campChair(K, col) {
  gloss(K, COL.iron);
  for (const s of [-0.28, 0.28]) { K.rod([s, 0, 0.25], [s, 0.95, -0.3], 0.02, 0.02, 4); K.rod([s, 0, -0.28], [s, 0.45, 0.28], 0.02, 0.02, 4); K.rod([s, 0.65, -0.15], [s, 0.62, 0.25], 0.02, 0.02, 4); }
  K.mat(col, 'cloth');
  K.grid(2, 4, (u, v) => { const x = (u - 0.5) * 0.54; return v < 0.5 ? [x, 0.44 - Math.sin(v * 2 * Math.PI) * 0.06, 0.28 - v * 0.9] : [x, 0.44 + (v - 0.5), -0.17 - (v - 0.5) * 0.26]; }, { two: true });
}

export function spoolTable(K) {
  wood(K, 0xa87848);
  K.cyl(0, 0, 0, 0.65, 0.65, 0.08, 14); K.cyl(0, 0.08, 0, 0.3, 0.3, 0.62, 10); K.cyl(0, 0.7, 0, 0.7, 0.7, 0.08, 14, { bottom: true });
  for (let i = 0; i < 4; i++) { gloss(K, [COL.red, COL.lime, COL.purple, COL.yellow][i]); K.cyl(Math.cos(i * 1.7) * 0.4, 0.78, Math.sin(i * 1.7) * 0.4, 0.04, 0.04, 0.13, 8); }
  helmet(K, 0, 0.78, 0, COL.purple, 0.6);
}

export function boombox(K) {
  paint(K, 0x3a3e4c); K.box(0, 0.2, 0, 0.8, 0.4, 0.22, { b: 0.04 });
  for (const s of [-1, 1]) { K.mat(0x1c1c24); c.disc(K, s * 0.24, 0.2, 0.11, 0.14, 0.02, 12, 0); gloss(K, COL.chrome); K.torus(s * 0.24, 0.2, 0.13, 0.14, 0.015, 12, 3); }
  K.mat(0x60e0ff, 'plain', CFX.lamp); K.box(0, 0.26, 0.115, 0.14, 0.08, 0.01, { b: 0 });
  gloss(K, COL.chrome); K.tube([[-0.3, 0.4, 0], [-0.3, 0.5, 0], [0.3, 0.5, 0], [0.3, 0.4, 0]], 0.02, 4);
}

/** Old sofa left by the roadside. */
export function sofa(K, col = 0x8a5a7a) {
  K.mat(col, 'cloth');
  K.box(0, 0.25, 0, 2.1, 0.3, 0.9, { b: 0.08 }); K.box(0, 0.65, -0.35, 2.1, 0.7, 0.25, { b: 0.1 });
  for (const s of [-1, 1]) K.box(s * 1.0, 0.45, 0, 0.28, 0.6, 0.92, { b: 0.1 });
  K.col(mix(col, 0xffffff, 0.15)); for (const s of [-1, 1]) K.box(s * 0.43, 0.47, 0.08, 0.84, 0.16, 0.66, { b: 0.07 });
  K.col(COL.yellow); K.rbox(0.5, 0.7, -0.12, 0.4, 0.36, 0.14, -0.3, 0.3, 0.2, { b: 0.06 });
}

const gearPts = (n = 10) => Array.from({ length: n * 4 }, (_, i) => { const a = (i / (n * 4)) * TAU, r = i % 4 < 2 ? 1 : 0.78; return [Math.cos(a) * r, Math.sin(a) * r]; });

/** Gang flag on a tall pole. */
export function gangFlag(C, col = 0x2c2a38, mark = COL.purple, h = 4.6) {
  const { K } = C;
  gloss(K, COL.iron); K.cyl(0, -0.4, 0, 0.06, 0.045, h + 0.4, 6);
  gloss(K, COL.chrome); K.ball(0, h + 0.08, 0, 0.1, 0.1, 0.1, 8, 5);
  c.banner(C, 0.65, h - 0.15, 0, 1.15, 1.9, col, { trim: mark, mark: gearPts(), markCol: COL.lime, amp: 0.1, tail: 0.4, rod: COL.iron });
  K.rod([0, h - 0.15, 0], [0.2, h - 0.15, 0], 0.04, 0.04, 4);
}

/** Painted plywood gang sign. */
export function gangSign(C, text, col = '#8a4ac8') {
  const { K } = C;
  wood(K, 0x6a4a34); for (const s of [-1, 1]) K.rbox(s * 1.3, 1.0, -0.1, 0.16, 2.8, 0.16, 0, 0, s * 0.04);
  K.push(0, 2.1, 0, 0, 0, 0.04);
  K.mat(0x8a6a4a, 'planks'); K.box(0, 0, -0.04, 3.5, 1.3, 0.08, { b: 0.02 });
  C.text(text, 0, 0, 0.012, 3.3, 1.1, { id: 'gang' + text, bg: '#2c2a38', art: (g, w, h, font) => {
    g.fillStyle = '#2c2a38'; g.fillRect(0, 0, w, h);
    g.fillStyle = col; for (let i = 0; i < 14; i++) { const x = (i / 14) * w; g.fillRect(x, 0, w / 20, h * (0.12 + ((i * 7) % 5) * 0.06)); g.beginPath(); g.arc(x + w / 40, h * (0.12 + ((i * 7) % 5) * 0.06), w / 40, 0, 7); g.fill(); }
    g.fillRect(0, 0, w, h * 0.1);
    let fs = h * 0.42; g.font = font('round', fs); const tw = g.measureText(text).width; if (tw > w * 0.9) { fs *= (w * 0.9) / tw; g.font = font('round', fs); }
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
    g.save(); g.translate(w / 2, h * 0.6); g.rotate(-0.04);
    g.strokeStyle = col; g.lineWidth = fs * 0.3; g.strokeText(text, 0, 0); g.fillStyle = '#c8f060'; g.fillText(text, 0, 0); g.restore();
  } }, 128);
  K.pop();
}

/** Corrugated lean-to shelter. */
export function shack(K, w = 5, d = 3, col = 0x7a8494) {
  const hw = w / 2, hd = d / 2;
  wood(K, 0x6e5040);
  for (const a of [-1, 1]) { K.box(a * hw, 1.2, hd, 0.16, 3.0, 0.16); K.box(a * hw, 1.0, -hd, 0.16, 2.6, 0.16); }
  K.mat(0x8a6c54, 'planks'); K.box(0, 1.0, -hd, w, 2.4, 0.08, { ao: 0.4, b: 0 });
  K.box(-hw, 1.0, 0, 0.08, 2.4, d, { ao: 0.4, b: 0 });
  const n = Math.round(w / 0.25);
  K.mat(col, 'plain', CFX.enamel);
  K.grid(LOW ? 4 : n * 2, 1, (u, v) => [(u - 0.5) * (w + 0.6), 2.75 - v * 0.5 + (Math.round(u * n * 2) % 2) * 0.04, hd + 0.4 - v * (d + 0.7)], { two: true });
  // workbench
  wood(K, 0x9a7048); K.box(0.3, 0.9, -hd + 0.45, w - 1.6, 0.08, 0.7);
  for (const s of [-1, 1]) K.box(0.3 + s * (w / 2 - 1), 0.45, -hd + 0.7, 0.1, 0.9, 0.1, { b: 0 });
  gloss(K, COL.chrome); for (let i = 0; i < 6; i++) K.box(-1 + i * 0.4, 1.6, -hd + 0.07, 0.05, 0.3 + (i % 3) * 0.08, 0.03, { b: 0 });
  lampOn(K); K.ball(0, 2.2, 0, 0.1, 0.12, 0.1, 6, 4);
}

export function hayWall(K, n = 3) {
  for (let i = 0; i < n; i++) for (let j = 0; j < (i % 2 ? 1 : 2); j++) {
    K.mat(K.vary(0xe2c060, 0.07), 'thatch'); K.rbox((i - (n - 1) / 2) * 1.25 + j * 0.3, 0.28 + j * 0.55, 0, 1.2, 0.56, 0.65, 0, K.rnd(-0.1, 0.1), 0, { b: 0.1 });
  }
}

// ---------------------------------------------------------------- rest stop
export function vending(C, col = COL.red) {
  const { K } = C;
  paint(K, col); K.box(0, 1.0, 0, 1.2, 2.0, 0.8, { b: 0.06, ao: 0.2 });
  K.mat(0xe8f4ff, 'plain', CFX.lamp); K.box(-0.1, 1.35, 0.4, 0.85, 1.0, 0.02, { b: 0 });
  const cols = [0x40b0f0, 0xf08050, 0xf0d040, 0x70c860, 0xc070e0];
  for (let r = 0; r < 3; r++) {
    for (let i = 0; i < 5; i++) { gloss(K, cols[(i + r * 2) % 5]); K.box(-0.42 + i * 0.16, 1.02 + r * 0.32, 0.43, 0.09, 0.2, 0.05, { b: 0 }); }
    K.mat(0x8090a0); K.box(-0.1, 0.91 + r * 0.32, 0.43, 0.85, 0.03, 0.06, { b: 0 });
  }
  K.mat(0x2a2e3a); K.box(-0.1, 0.35, 0.41, 0.8, 0.25, 0.02, { b: 0 }); K.box(0.46, 1.1, 0.41, 0.12, 0.3, 0.02, { b: 0 });
  C.text('DRINKS', -0.1, 0.66, 0.415, 0.85, 0.24, { bg: '#ffffff', fg: '#e8483a', shadow: null }, 40);
}

/** Open-fronted repair garage, 7 x 4.5 m. */
export function garage(C) {
  const { K } = C, hw = 3.5, hd = 2.2, H = 3.4;
  K.mat(0xb8b0a4, 'stone'); K.box(0, -0.4, 0.6, hw * 2 + 0.6, 1.0, hd * 2 + 1.8, { b: 0.05 });
  K.mat(COL.cream, 'boards');
  K.box(0, H / 2, -hd, hw * 2, H, 0.2, { ao: 0.3 });
  for (const s of [-1, 1]) K.box(s * hw, H / 2, 0, 0.2, H, hd * 2, { ao: 0.3 });
  paint(K, COL.teal);
  for (const s of [-1, 1]) { K.box(s * (hw - 0.4), H / 2, hd, 1.0, H, 0.3, { b: 0.04 }); K.box(s * (hw + 0.02), 0.5, 0, 0.22, 1.0, hd * 2 + 0.02, { b: 0 }); }
  K.box(0, 0.5, -hd - 0.02, hw * 2, 1.0, 0.22, { b: 0 });
  paint(K, COL.white); K.box(0, H - 0.2, hd, hw * 2 + 0.2, 0.5, 0.36, { b: 0.05 });
  // rolled-up door
  gloss(K, COL.steel); K.rod([-hw + 0.9, H - 0.6, hd - 0.1], [hw - 0.9, H - 0.6, hd - 0.1], 0.2, 0.2, 8, { bottom: true });
  const R = gableRoof(K, { hl: hw, hd, y: H, rise: 1.5, over: 0.6, gover: 0.4, col: COL.red, alt: 0xf06a4a, trim: COL.white, barge: COL.white, under: COL.wood, lite: true, tw: 0.7, step: 0.5, flare: 0.1, sagY: 0, rafters: false });
  for (const s of [-1, 1]) { K.push(s * hw, 0, 0, s * HP); K.mat(COL.cream, 'boards'); gableFill(K, R, hd, H, hw); K.pop(); }
  // interior
  K.mat(0x8a7a6a, 'planks'); K.box(0, 1.9, -hd + 0.12, 4.5, 1.4, 0.04, { b: 0 });
  gloss(K, COL.chrome); for (let i = 0; i < 9; i++) K.rbox(-1.9 + i * 0.45, 1.9 + (i % 2) * 0.2, -hd + 0.17, 0.06, 0.4 + (i % 3) * 0.1, 0.04, 0, 0, (i % 3) * 0.3 - 0.3, { b: 0 });
  for (let i = 0; i < 3; i++) { K.push(-hw + 0.3, 2.5, -1.2 + i * 1.0, 0, 0, 0, 1.2); bikeWheel(K, 0.31, COL.chrome, true); K.pop(); }
  wood(K); K.box(0, 0.95, -hd + 0.55, 4.6, 0.1, 0.8);
  paint(K, COL.red); for (const s of [-1.6, 1.6]) K.box(s, 0.5, -hd + 0.55, 1.2, 0.85, 0.7, { b: 0.03 });
  lampOn(K, 0xfff0d0); for (const s of [-1.4, 1.4]) K.box(s, H - 0.1, 0, 0.2, 0.08, 1.8, { b: 0 });
  // rooftop sign
  for (const s of [-2, 2]) { paint(K, COL.iron); K.box(s, H + 1.3, 1.2, 0.12, 2.0, 0.12, { b: 0 }); }
  board(C, "DOT'S REPAIRS", 0, H + 2.5, 1.3, 5.6, 1.1, { bg: '#1f9aa0', fg: '#ffffff', edge: '#f8c63a', frame: COL.white, f: 0.12, r: 0.3, px: 128 });
  // healing cross
  paint(K, COL.white); c.disc(K, hw - 0.4, 2.2, hd + 0.15, 0.4, 0.06, 16);
  K.mat(0xf05a7a, 'plain', CFX.lamp); K.box(hw - 0.4, 2.2, hd + 0.22, 0.44, 0.14, 0.03, { b: 0 }); K.box(hw - 0.4, 2.2, hd + 0.22, 0.14, 0.44, 0.03, { b: 0 });
}

/** Snack kiosk, 4 x 3 m. */
export function kiosk(C, title = 'SEABREEZE SNACKS', col = COL.orange) {
  const { K } = C, hw = 2, hd = 1.4;
  K.mat(COL.stone, 'stone'); K.box(0, -0.3, 0, hw * 2 + 0.4, 0.9, hd * 2 + 0.4, { b: 0.05 });
  K.mat(COL.white, 'boards');
  K.box(0, 1.5, -hd, hw * 2, 2.8, 0.16, { ao: 0.25 });
  for (const s of [-1, 1]) K.box(s * hw, 1.5, 0, 0.16, 2.8, hd * 2, { ao: 0.25 });
  K.mat(col, 'boards'); K.box(0, 0.6, hd, hw * 2, 1.0, 0.2, { ao: 0.25 });
  wood(K, 0xc8945c); K.box(0, 1.14, hd + 0.15, hw * 2 + 0.4, 0.1, 0.7, { b: 0.03 });
  paint(K, COL.white); for (const s of [-1, 1]) K.box(s * hw, 2.0, hd, 0.2, 1.8, 0.2);
  K.box(0, 2.85, hd, hw * 2 + 0.2, 0.3, 0.2);
  // menu and goods
  K.mat(0x2e4a44); K.box(-0.6, 2.0, -hd + 0.1, 1.8, 0.9, 0.03, { b: 0 });
  K.mat(COL.white); for (let i = 0; i < 4; i++) K.box(-0.7, 2.28 - i * 0.18, -hd + 0.12, 1.2 - (i % 2) * 0.3, 0.04, 0.01, { b: 0 });
  for (let i = 0; i < 6; i++) { gloss(K, [0x60c0f0, 0xf8c63a, 0xf07a8a][i % 3]); K.cyl(0.6 + (i % 3) * 0.3, 1.5 + Math.floor(i / 3) * 0.5, -hd + 0.3, 0.07, 0.07, 0.26, 8); }
  wood(K); for (const y of [1.47, 1.97]) K.box(0.9, y, -hd + 0.3, 1.2, 0.05, 0.4, { b: 0 });
  for (let i = 0; i < 3; i++) { K.mat(0xfff4e0); K.cyl(-1.2 + i * 0.3, 1.19, hd + 0.2, 0.06, 0.08, 0.18, 8); gloss(K, [COL.red, COL.yellow, COL.lime][i]); K.cyl(-1.2 + i * 0.3, 1.37, hd + 0.2, 0.085, 0.05, 0.05, 8); }
  gloss(K, COL.chrome); K.box(1.1, 1.4, hd - 0.3, 0.6, 0.45, 0.45, { b: 0.05 });
  c.hipRoof(K, hw + 0.5, hd + 0.5, 3.0, 1.2, { col: COL.teal, alt: 0x3ab0b0, trim: COL.white, under: COL.cream, tw: 0.6, step: 0.45 });
  K.push(0, 0, hd + 0.1); c.awning(C, 0, hw * 2 + 0.4, 2.85, 1.3, 0.45, col, COL.white); K.pop();
  for (const s of [-1.2, 1.2]) { paint(K, COL.white); K.box(s, 3.6, 0.6, 0.1, 1.0, 0.1, { b: 0 }); }
  board(C, title, 0, 4.3, 0.7, 4.2, 0.8, { bg: '#fbf6ec', fg: '#e8702a', edge: '#1f9aa0', frame: COL.teal, f: 0.1, r: 0.3, px: 112 });
}

/** Timber pergola, w x d. */
export function pergola(K, w = 5, d = 4, h = 3) {
  wood(K, COL.woodDark);
  for (const a of [-1, 1]) for (const b of [-1, 1]) { K.box((a * w) / 2, h / 2 - 0.2, (b * d) / 2, 0.22, h + 0.4, 0.22, { ao: 0.3 }); K.beam([(a * w) / 2, h - 0.7, (b * d) / 2], [a * (w / 2 - 0.7), h, (b * d) / 2], 0.12, 0.12); }
  wood(K); for (const b of [-1, 1]) K.box(0, h, (b * d) / 2, w + 1, 0.24, 0.16);
  const n = Math.round(w / 0.6);
  for (let i = 0; i <= n; i++) { wood(K, 0xc8945c); K.box(-w / 2 - 0.3 + (i * (w + 0.6)) / n, h + 0.2, 0, 0.1, 0.18, d + 1, { b: 0.02 }); }
}

/** Coin-operated viewer looking along +Z. */
export function viewer(K, col = COL.teal) {
  paint(K, COL.navy); K.lathe(0, -0.2, 0, [[0.3, 0], [0.28, 0.3], [0.1, 0.4], [0.08, 1.3], [0.14, 1.4]], 10);
  paint(K, col); K.box(0, 1.42, 0, 0.5, 0.36, 0.5, { b: 0.1 });
  for (const s of [-1, 1]) {
    gloss(K, COL.chrome); K.rod([s * 0.13, 1.44, 0.2], [s * 0.13, 1.44, 0.42], 0.1, 0.12, 10);
    K.mat(0x2a4a7a, 'plain', CFX.dome); c.disc(K, s * 0.13, 1.44, 0.42, 0.1, 0.01, 10, 0);
    K.mat(COL.rubber); K.rod([s * 0.1, 1.44, -0.22], [s * 0.1, 1.44, -0.34], 0.05, 0.06, 8);
    gloss(K, COL.chrome); K.tube([[s * 0.25, 1.5, 0], [s * 0.38, 1.45, -0.05], [s * 0.38, 1.3, -0.05], [s * 0.25, 1.3, 0]], 0.02, 4);
  }
}

export function bin(K, col = COL.teal) {
  paint(K, col); K.cyl(0, 0, 0, 0.28, 0.32, 0.85, 10);
  paint(K, COL.navy); K.lathe(0, 0.85, 0, [[0.35, 0], [0.3, 0.15], [0.12, 0.25], [0, 0.26]], 10);
}

/** Map board. */
export function mapBoard(C, title) {
  const { K } = C;
  wood(K, COL.woodDark); for (const s of [-1, 1]) K.box(s * 1.2, 1.2, 0, 0.18, 3.0, 0.18, { ao: 0.3 });
  wood(K); K.box(0, 1.5, 0, 2.3, 1.5, 0.1);
  K.rbox(0, 2.85, 0.1, 3.0, 0.1, 0.8, 0.25, 0, 0);
  c.sign(C, title, 0, 2.5, 0.02, 2.3, 0.4, { bg: '#1f9aa0', fg: '#ffffff', frame: COL.white, f: 0.05, d: 0.06, px: 64 });
  C.text('map', 0, 1.5, 0.065, 2.1, 1.3, { id: 'roadmap', bg: '#8fd0e8', art: (g, w, h) => {
    g.fillStyle = '#6cc0e4'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#9ccc6a'; g.beginPath(); g.moveTo(w * 0.3, 0); g.bezierCurveTo(w * 0.1, h * 0.3, w * 0.5, h * 0.5, w * 0.25, h); g.lineTo(w, h); g.lineTo(w, 0); g.fill();
    g.strokeStyle = '#5d6474'; g.lineWidth = h * 0.07; g.lineCap = 'round'; g.beginPath(); g.moveTo(w * 0.95, h * 0.12); g.lineTo(w * 0.5, h * 0.12); g.bezierCurveTo(w * 0.2, h * 0.3, w * 0.7, h * 0.5, w * 0.4, h * 0.85); g.lineTo(w * 0.95, h * 0.88); g.stroke();
    g.strokeStyle = '#f8c63a'; g.lineWidth = h * 0.015; g.setLineDash([8, 8]); g.stroke(); g.setLineDash([]);
    g.fillStyle = '#e8483a'; g.beginPath(); g.arc(w * 0.56, h * 0.5, h * 0.07, 0, 7); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 4; g.stroke();
  } }, 160);
}

/** Timber railing along world points. */
export function timberRail(K, pts, gy, { h = 1.0, col = COL.wood, post = COL.woodDark, every = 2.2 } = {}) {
  let prev = null;
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, az] = pts[i], [bx, bz] = pts[i + 1], n = Math.max(1, Math.round(Math.hypot(bx - ax, bz - az) / every));
    for (let k = i ? 1 : 0; k <= n; k++) {
      const x = ax + ((bx - ax) * k) / n, z = az + ((bz - az) * k) / n, y = gy(x, z);
      wood(K, post); K.box(x, y + h / 2 - 0.3, z, 0.18, h + 0.7, 0.18, { b: 0.03, ao: 0.3 });
      if (prev) { wood(K, col); K.beam([prev[0], prev[1] + h, prev[2]], [x, y + h, z], 0.16, 0.1, { ext: 0.1, b: 0.02 }); K.beam([prev[0], prev[1] + h * 0.5, prev[2]], [x, y + h * 0.5, z], 0.07, 0.12, { b: 0 }); }
      prev = [x, y, z];
    }
  }
}

/** Flat round deck or paved disc with a skirt. */
export function roundDeck(K, r, { col = 0xc08c5c, tex = 'planks', rim = COL.woodDark, y = 0.06, n = 24 } = {}) {
  K.mat(col, tex); K.lathe(0, y, 0, [[r, 0], [r * 0.5, 0.01], [0, 0.01]], n);
  K.mat(rim, tex === 'planks' ? 'wood' : 'stone'); K.lathe(0, y, 0, [[r + 0.1, -1.5, 0.6], [r + 0.1, 0.02], [r - 0.15, 0.03], [r - 0.15, 0]], n);
}

export function lifeRing(K, x, y, z, r = 0.36) {
  for (let i = 0; i < 8; i++) { paint(K, i % 2 ? COL.white : COL.orange); K.push(x, y, z, 0, 0, (i / 8) * TAU); K.torus(0, 0, 0, r, r * 0.26, 3, 6, TAU / 8); K.pop(); }
}

/** Small wind turbine for the headland. */
export function turbine(C, h = 16, r = 6) {
  const { K } = C;
  paint(K, COL.white); K.lathe(0, -2, 0, [[0.9, 0, 0.8], [0.7, 2.5], [0.4, h + 2]], 12);
  paint(K, COL.red); K.lathe(0, h * 0.7, 0, [[0.5, 0], [0.48, 1.2]], 12);
  paint(K, COL.white); K.box(0, h + 0.2, -0.4, 1.1, 1.1, 2.8, { b: 0.3 });
  C.spin(0, h + 0.2, 1.2, [0, 0, 1], 1.1 + K.R() * 0.4, (S) => {
    paint(S, COL.white); S.ball(0, 0, 0, 0.5, 0.5, 0.7, 10, 6);
    for (let i = 0; i < 3; i++) {
      S.push(0, 0, 0, 0, 0, (i / 3) * TAU);
      paint(S, COL.white); S.extrude([[-0.2, 0.3], [0.45, 1.2], [0.2, r * 0.8], [-0.12, r * 0.8]], -0.06, 0.06, { b: 0.02 });
      paint(S, COL.red); S.extrude([[-0.12, r * 0.8], [0.2, r * 0.8], [0.1, r], [-0.08, r]], -0.06, 0.06, { b: 0.02 });
      S.pop();
    }
  });
}

/** Distant lighthouse. Returns the lamp position. */
export function lighthouse(K, h = 16) {
  const n = seg(18, 12), R = (y) => 2.8 - (y / h) * 1.0;
  K.mat(0xb8aa96, 'masonry'); K.cyl(0, -4, 0, 3.8, 3.6, 5.2, n);
  for (let i = 0; i < 5; i++) { const a = 1.2 + ((h - 1.2) * i) / 5, b = 1.2 + ((h - 1.2) * (i + 1)) / 5; K.mat(i % 2 ? COL.red : COL.white, 'plaster'); K.lathe(0, 0, 0, [[R(a), a, 0.9], [R(b), b]], n); }
  for (let i = 0; i < 4; i++) { K.push(0, 4 + i * 3, 0, i * 1.9); K.push(0, 0, R(4 + i * 3) - 0.05); paint(K, COL.navy); K.extrude(archPts(0.8, 1.3), -0.2, 0.12, { b: 0.02 }); K.pop(); K.pop(); }
  K.mat(0xe0d6c4, 'stone'); K.lathe(0, h - 0.8, 0, [[R(h), 0, 0.7], [3.0, 0.8], [3.0, 1.1], [0, 1.1]], n);
  gloss(K, COL.navy); c.hring(K, 0, h + 1.3, 0, 2.9, 0.06, n, 4);
  for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU; K.rod([Math.cos(a) * 2.9, h + 0.3, Math.sin(a) * 2.9], [Math.cos(a) * 2.9, h + 1.3, Math.sin(a) * 2.9], 0.05, 0.05, 4, { top: false }); }
  K.mat(0xffc870, 'plain', FX.glow); K.cyl(0, h + 0.3, 0, 1.4, 1.4, 2.4, 10, { top: false });
  gloss(K, COL.navy); for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; K.rod([Math.cos(a) * 1.5, h + 0.3, Math.sin(a) * 1.5], [Math.cos(a) * 1.5, h + 2.7, Math.sin(a) * 1.5], 0.08, 0.08, 4, { top: false }); }
  paint(K, COL.red); K.lathe(0, h + 2.7, 0, [[0, 0], [2.1, 0], [2.1, 0.2], [1.5, 0.6], [1.1, 1.5], [0.3, 2.3], [0, 2.4]], n);
  gloss(K, COL.yellow); K.rod([0, h + 5, 0], [0, h + 6.5, 0], 0.08, 0.03, 5);
  return K.world(0, h + 1.5, 0);
}
