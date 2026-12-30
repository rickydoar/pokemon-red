import { FX, CFX, COL, HP, TAU, LOW, seg, paint, gloss, xdisc, xring, curve, c } from './kit.js';

// Bicycles and motorbikes, authored facing +Z with their wheels on y = 0.

/** Dimensions of the rider's bicycle. */
export const BIKE = { r: 0.31, rear: -0.5, front: 0.52, crank: [0, 0.3, -0.04], arm: 0.13, seat: [0, 0.8, -0.2], grip: [0.25, 0.98, 0.2], head: [0, 0.78, 0.36] };

/** Spoked wheel centred on the origin, axle along X. */
export function bikeWheel(K, r = BIKE.r, rim = COL.chrome, lite = false) {
  const n = lite ? 14 : seg(22, 14);
  K.mat(COL.rubber); xring(K, 0, 0, 0, r - 0.028, 0.03, n, lite ? 4 : 6);
  gloss(K, rim); if (!lite) xring(K, 0, 0, 0, r - 0.062, 0.013, n, 4);
  const sp = lite ? 3 : 6;
  for (let i = 0; i < sp; i++) { const a = (i / sp) * Math.PI, y = Math.cos(a) * (r - 0.06), z = Math.sin(a) * (r - 0.06); K.rod([0, -y, -z], [0, y, z], lite ? 0.012 : 0.007, lite ? 0.012 : 0.007, 3, { top: false }); }
  xdisc(K, 0, 0, 0, 0.035, 0.1, 8);
  if (!lite) { K.mat(COL.orange, 'plain', CFX.lamp); K.box(0, r * 0.55, 0, 0.02, 0.07, 0.04, { b: 0 }); }
}

export function crank(K) {
  gloss(K, COL.chrome); xdisc(K, -0.05, 0, 0, 0.1, 0.015, 12);
  for (const s of [-1, 1]) {
    K.rod([s * 0.07, 0, 0], [s * 0.07, s * BIKE.arm, 0], 0.014, 0.014, 4);
    K.mat(COL.rubber); K.box(s * 0.13, s * BIKE.arm, 0, 0.1, 0.025, 0.07, { b: 0 }); gloss(K, COL.chrome);
  }
}

/** Frame, saddle and bars without wheels or cranks. */
export function bikeFrame(K, col = COL.red, { lite = false, basket = true, accent = COL.white } = {}) {
  const { r, rear, front, crank: P, seat, grip, head } = BIKE, n = lite ? 4 : 6, t = lite ? 0.03 : 0.026;
  const A = [0, r, rear], F = [0, r, front], S = [0, seat[1] - 0.12, seat[2] + 0.03], H2 = [0, head[1] - 0.14, head[2] + 0.04];
  const rod = (a, b, q = t) => K.rod(a, b, q, q, n, { top: false });
  paint(K, col);
  rod(P, S); rod(S, head); rod(P, H2, t * 1.25); rod([0, head[1] + 0.03, head[2] - 0.01], H2, t * 1.3);
  for (const s of [-1, 1]) {
    const o = s * 0.055;
    rod([o, A[1], A[2]], [s * 0.03, P[1], P[2]], t * 0.65); rod([o, A[1], A[2]], [s * 0.02, S[1] - 0.03, S[2]], t * 0.6);
    rod([o, F[1], F[2]], [s * 0.04, H2[1], H2[2]], t * 0.75);
  }
  if (!lite) {
    paint(K, accent);
    // mudguards
    xring(K, 0, r, rear, r + 0.035, 0.03, 10, 4, 2.2, 1.2);
    xring(K, 0, r, front, r + 0.035, 0.03, 8, 4, 1.7, 1.0);
    rod([0, P[1] + 0.2, P[2] + 0.2], [0, P[1] + 0.25, P[2] + 0.25], t * 1.4);
    // chain
    K.mat(0x4a4e5a); K.rod([-0.05, P[1] + 0.09, P[2]], [-0.05, r + 0.04, rear], 0.008, 0.008, 3, { top: false }); K.rod([-0.05, P[1] - 0.09, P[2]], [-0.05, r - 0.04, rear], 0.008, 0.008, 3, { top: false });
  }
  gloss(K, COL.chrome);
  rod(S, [0, seat[1] - 0.02, seat[2]], 0.018);
  const stem = [0, grip[1] - 0.04, head[2] - 0.05];
  rod(head, stem, 0.02);
  K.tube([[-grip[0] - 0.04, grip[1], grip[2] - 0.01], [-grip[0] * 0.7, grip[1], grip[2] + 0.05], [-0.08, stem[1], stem[2]], [0.08, stem[1], stem[2]], [grip[0] * 0.7, grip[1], grip[2] + 0.05], [grip[0] + 0.04, grip[1], grip[2] - 0.01]], 0.016, 5);
  K.mat(0x5a3a2c);
  for (const s of [-1, 1]) K.rod([s * (grip[0] - 0.05), grip[1], grip[2] + 0.03], [s * (grip[0] + 0.05), grip[1], grip[2] - 0.015], 0.024, 0.024, 5, { bottom: true });
  K.ball(0, seat[1], seat[2] - 0.03, 0.1, 0.04, 0.12, 8, 5); K.ball(0, seat[1], seat[2] + 0.08, 0.045, 0.03, 0.1, 6, 4);
  if (basket) {
    const z = head[2] + 0.2, y = head[1] - 0.08;
    K.mat(0xc89a58, 'thatch');
    K.box(0, y, z, 0.3, 0.02, 0.22, { b: 0 });
    for (const s of [-1, 1]) { K.box(s * 0.16, y + 0.1, z, 0.02, 0.2, 0.24, { b: 0 }); K.box(0, y + 0.1, z + s * 0.12, 0.34, 0.2, 0.02, { b: 0 }); }
    K.mat(0x9a6a3c, 'wood'); for (const s of [-1, 1]) { K.box(s * 0.165, y + 0.2, z, 0.03, 0.03, 0.27, { b: 0 }); K.box(0, y + 0.2, z + s * 0.125, 0.36, 0.03, 0.03, { b: 0 }); }
    if (!lite) {
      K.mat(0x8a5a3a); K.box(0, y + 0.1, z, 0.3, 0.02, 0.22, { b: 0 });
      c.pokeBall(K, 0.06, y + 0.17, z, 0.07);
      gloss(K, 0xf8c63a); K.ball(0.12, grip[1] + 0.02, grip[2] + 0.09, 0.03, 0.025, 0.03, 6, 4);
    }
  }
  if (!lite) {
    // rear rack and lamp
    gloss(K, COL.chrome); K.box(0, r * 2 + 0.08, rear - 0.02, 0.14, 0.02, 0.36, { b: 0 });
    for (const s of [-1, 1]) K.rod([s * 0.06, r * 2 + 0.08, rear - 0.15], [s * 0.06, r, rear], 0.01, 0.01, 3, { top: false });
    K.mat(0xff3020, 'plain', CFX.lamp); K.box(0, r * 2 + 0.05, rear - 0.21, 0.08, 0.04, 0.03, { b: 0 });
  }
}

/** Whole parked bicycle. */
export function bicycle(K, col, o = {}) {
  const lite = o.lite ?? true;
  for (const z of [BIKE.rear, BIKE.front]) { K.push(0, BIKE.r, z); bikeWheel(K, BIKE.r, COL.chrome, lite); K.pop(); }
  K.push(...BIKE.crank, 0, 0.8); crank(K); K.pop();
  bikeFrame(K, col, { ...o, lite });
}

// ---------------------------------------------------------------- motorbikes
function motoWheel(K, z, r, w) {
  const n = seg(18, 12);
  K.push(0, r, z, 0, 0, -HP);
  K.mat(COL.rubber);
  K.lathe(0, -w / 2, 0, [[r * 0.62, 0.01, 0.7], [r * 0.86, -0.01], [r * 0.98, w * 0.25], [r, w * 0.5, 1.1], [r * 0.98, w * 0.75], [r * 0.86, w + 0.01], [r * 0.62, w - 0.01, 0.7]], n, { crease: 0 });
  gloss(K, COL.chrome);
  K.lathe(0, 0.01, 0, [[0, 0.02, 0.6], [r * 0.2, 0.02], [r * 0.25, w * 0.4, 0.5], [r * 0.55, w * 0.4, 0.5], [r * 0.64, 0]], n);
  K.lathe(0, w - 0.01, 0, [[r * 0.64, 0], [r * 0.55, -w * 0.4, 0.5], [r * 0.25, -w * 0.4, 0.5], [r * 0.2, -0.02], [0, -0.02, 0.6]], n);
  K.pop();
  if (!LOW) { gloss(K, 0x9aa2b0); for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU; for (const s of [-1, 1]) K.rod([s * w * 0.3, r, z], [s * w * 0.2, r + Math.cos(a) * r * 0.6, z + Math.sin(a) * r * 0.6], 0.022, 0.018, 4, { top: false }); } }
}

/** Fender arc over a wheel. */
function fender(K, z, r, w, a0, a1, lift = 0.05) {
  K.grid(8, 3, (u, v) => { const a = a0 + (a1 - a0) * u, x = (v - 0.5) * w, rr = r + lift - Math.abs(v - 0.5) * 0.08; return [x, r + Math.sin(a) * rr, z + Math.cos(a) * rr]; }, { two: true });
}

/**
 * Chunky parked motorbike. style 0 cruiser, 1 chopper, 2 sport.
 * `lean` tips it onto its stand.
 */
export function motorbike(K, col, { style = 0, accent = COL.white, lean = 0.12, flame = false } = {}) {
  K.push(0, 0, 0, 0, 0, lean);
  const r = 0.36, rear = -0.78, front = style === 1 ? 1.05 : 0.82;
  motoWheel(K, rear, r, style === 2 ? 0.24 : 0.28);
  motoWheel(K, front, style === 1 ? 0.38 : r, 0.17);
  const head = [0, 1.02, 0.5];
  // forks
  gloss(K, COL.chrome);
  for (const s of [-1, 1]) {
    K.rod([s * 0.13, r, front], [s * 0.12, head[1] + 0.06, head[2] - 0.03], 0.035, 0.035, 6);
    K.rod([s * 0.17, r, rear], [s * 0.15, 0.42, -0.2], 0.04, 0.04, 5);
  }
  K.box(0, head[1] + 0.04, head[2] - 0.02, 0.34, 0.06, 0.12, { b: 0.02 });
  // frame and engine
  K.mat(0x34363f, 'plain', FX.gloss);
  K.tube([[0, head[1], head[2]], [0, 0.45, 0.42], [0, 0.26, 0.25], [0, 0.26, -0.2], [0, 0.7, -0.35]], 0.04, 5);
  K.box(0, 0.42, 0.02, 0.34, 0.26, 0.5, { b: 0.06 });
  gloss(K, COL.chrome);
  for (const s of [-1, 1]) xdisc(K, s * 0.18, 0.42, -0.04, 0.12, 0.04, 10);
  for (const a of [0.45, -0.35]) {
    K.push(0, 0.5, 0.05, 0, a);
    K.mat(0x555a66); K.cyl(0, 0, 0, 0.1, 0.1, 0.28, 8);
    if (!LOW) { gloss(K, 0xb8c0cc); for (let i = 0; i < 4; i++) K.cyl(0, 0.04 + i * 0.06, 0, 0.135, 0.135, 0.025, 8, { b: 0 }); }
    gloss(K, COL.chrome); K.box(0, 0.3, 0, 0.26, 0.07, 0.22, { b: 0.03 });
    K.pop();
  }
  // exhausts
  gloss(K, COL.chrome);
  for (const s of style === 2 ? [-1] : [-1, 1]) {
    K.tube(curve([[s * 0.1, 0.62, 0.25], [s * 0.22, 0.4, 0.3], [s * 0.25, 0.26, 0.05], [s * 0.26, 0.3, -0.4]], 6), 0.035, 5);
    K.rod([s * 0.26, 0.3, -0.35], [s * 0.28, style === 2 ? 0.62 : 0.4, -1.05], 0.05, 0.075, 8);
    K.mat(0x1a1a20); K.rod([s * 0.28, style === 2 ? 0.62 : 0.4, -1.04], [s * 0.281, (style === 2 ? 0.62 : 0.4) + 0.005, -1.065], 0.055, 0.055, 8); gloss(K, COL.chrome);
  }
  // shocks
  for (const s of [-1, 1]) { paint(K, accent); K.rod([s * 0.19, 0.4, -0.68], [s * 0.17, 0.74, -0.5], 0.03, 0.03, 5); }
  // tank
  paint(K, col);
  K.push(0, 0.92, 0.2, 0, -0.18);
  K.ball(0, 0, 0, 0.21, 0.16, 0.36, seg(12, 8), 8);
  if (flame) {
    for (const s of [-1, 1]) {
      paint(K, accent); K.ball(s * 0.1, 0.0, 0.1, 0.125, 0.09, 0.2, 8, 5);
      paint(K, COL.yellow); K.ball(s * 0.11, -0.01, 0.17, 0.115, 0.05, 0.12, 8, 4);
    }
  } else { paint(K, accent); K.ball(0, 0.03, 0, 0.06, 0.14, 0.365, 8, 6); }
  gloss(K, COL.chrome); K.cyl(0, 0.15, 0.08, 0.04, 0.04, 0.03, 8);
  K.pop();
  // seat
  K.mat(style === 1 ? 0x6a3e2a : 0x2e2a30, 'plain', CFX.enamel);
  K.ball(0, 0.8, -0.3, 0.18, 0.08, 0.3, 10, 6);
  if (style !== 1) K.ball(0, 0.86, -0.62, 0.15, 0.07, 0.2, 8, 5);
  // bodywork
  paint(K, col);
  fender(K, rear, r, 0.32, 0.9, 2.9);
  fender(K, front, style === 1 ? 0.38 : r, 0.2, 0.7, 2.4);
  if (style === 2) {
    K.ball(0, 0.98, 0.62, 0.24, 0.24, 0.3, 10, 8);
    for (const s of [-1, 1]) { paint(K, col); K.ball(s * 0.2, 0.62, 0.3, 0.06, 0.26, 0.32, 8, 6); paint(K, accent); K.ball(s * 0.225, 0.62, 0.32, 0.045, 0.08, 0.26, 8, 4); }
    paint(K, col); K.push(0, 0.95, -0.78, 0, 0.35); K.ball(0, 0, 0, 0.16, 0.1, 0.32, 8, 6); K.pop();
    K.mat(0x30406a, 'plain', CFX.dome); K.push(0, 1.2, 0.6, 0, -0.7); K.ball(0, 0, 0, 0.17, 0.2, 0.04, 8, 6); K.pop();
    K.mat(0xfff0c0, 'plain', CFX.lamp); for (const s of [-1, 1]) K.ball(s * 0.1, 0.98, 0.89, 0.07, 0.04, 0.04, 6, 4);
  } else {
    for (const s of [-1, 1]) K.ball(s * 0.17, 0.64, -0.28, 0.04, 0.1, 0.16, 6, 4);
    // headlamp
    gloss(K, COL.chrome); K.push(0, 0.98, 0.66, 0, HP); K.lathe(0, -0.1, 0, [[0.04, 0], [0.12, 0.08], [0.13, 0.18], [0.11, 0.2]], 12); K.mat(0xfff0c0, 'plain', CFX.lamp); K.lathe(0, 0.09, 0, [[0.115, 0], [0.06, 0.03], [0, 0.035]], 12); K.pop();
    K.mat(COL.orange, 'plain', CFX.lamp); for (const s of [-1, 1]) K.ball(s * 0.22, 0.92, 0.64, 0.04, 0.04, 0.05, 6, 4);
  }
  if (style === 1) {
    // sissy bar and tall backrest
    gloss(K, COL.chrome); K.tube([[-0.14, 0.7, -0.6], [-0.12, 1.5, -0.85], [0, 1.62, -0.88], [0.12, 1.5, -0.85], [0.14, 0.7, -0.6]], 0.02, 5);
    K.mat(0x6a3e2a); K.rbox(0, 1.15, -0.72, 0.26, 0.4, 0.08, -0.28, 0, 0, { b: 0.03 });
  }
  if (style === 0) for (const s of [-1, 1]) { K.mat(0x5a3a2a, 'plain', CFX.enamel); K.box(s * 0.3, 0.66, -0.72, 0.16, 0.3, 0.44, { b: 0.06 }); gloss(K, 0xe0aa48); K.box(s * 0.385, 0.68, -0.72, 0.01, 0.06, 0.06, { b: 0 }); }
  // bars
  gloss(K, COL.chrome);
  const by = style === 1 ? 1.5 : style === 2 ? 1.08 : 1.22, bz = style === 2 ? 0.42 : 0.3, bw = style === 2 ? 0.34 : 0.42;
  for (const s of [-1, 1]) {
    K.tube(curve([[s * 0.06, 1.06, 0.47], [s * 0.14, by - 0.05, 0.46], [s * 0.26, by, bz + 0.08], [s * bw, by, bz]], 5), 0.022, 5);
    K.mat(COL.rubber); K.rod([s * (bw - 0.1), by, bz + 0.03], [s * (bw + 0.03), by, bz - 0.01], 0.032, 0.032, 6, { bottom: true });
    gloss(K, COL.chrome);
    if (!LOW) { K.rod([s * 0.26, by, bz + 0.08], [s * 0.34, by + 0.2, bz + 0.1], 0.012, 0.012, 3); K.ball(s * 0.36, by + 0.22, bz + 0.1, 0.07, 0.05, 0.02, 6, 4); }
  }
  K.mat(0xff3020, 'plain', CFX.lamp); K.box(0, style === 2 ? 0.98 : 0.66, style === 2 ? -1.08 : -1.16, 0.14, 0.06, 0.05, { b: 0.01 });
  K.mat(COL.white); K.box(0, 0.52, -1.2, 0.2, 0.13, 0.02, { b: 0 });
  K.pop();
  if (lean) { K.mat(0x34363f); K.rod([-0.12, 0.3, 0], [-0.36 * Math.sign(lean), 0, -0.1], 0.02, 0.02, 4); }
}

/** Open-face helmet. */
export function helmet(K, x, y, z, col, ry = 0) {
  K.push(x, y, z, ry);
  gloss(K, col); K.lathe(0, 0, 0, [[0.13, 0], [0.16, 0.08], [0.15, 0.17], [0.09, 0.25], [0, 0.27]], 10, { crease: 0 });
  K.mat(0x2a3048, 'plain', CFX.dome); K.ball(0, 0.12, 0.1, 0.12, 0.06, 0.08, 8, 5);
  paint(K, COL.white); K.ball(0, 0.16, -0.01, 0.03, 0.115, 0.155, 6, 5);
  K.pop();
}

/** Stack of tyres. */
export function tyres(K, n = 3, r = 0.38) {
  for (let i = 0; i < n; i++) {
    const x = K.rnd(-0.04, 0.04), z = K.rnd(-0.04, 0.04);
    K.mat(K.vary(0x34363e, 0.1));
    K.lathe(x, i * 0.24, z, [[r * 0.55, 0.02, 0.5], [r * 0.9, 0, 0.7], [r, 0.06], [r, 0.18, 1.15], [r * 0.9, 0.24, 1.2], [r * 0.58, 0.23], [r * 0.55, 0.05, 0.4]], seg(14, 10), { crease: 0.3 });
  }
}

/** Oil drum. */
export function drum(K, col = COL.red) {
  paint(K, K.vary(col, 0.08));
  K.lathe(0, 0, 0, [[0.3, 0, 0.7], [0.3, 0.28], [0.32, 0.3], [0.3, 0.32], [0.3, 0.6], [0.32, 0.62], [0.3, 0.64], [0.3, 0.9], [0.32, 0.92], [0.28, 0.93], [0.27, 0.9, 0.8], [0, 0.9, 0.8]], seg(12, 8));
  K.mat(COL.yellow); K.lathe(0, 0.4, 0, [[0.305, 0], [0.305, 0.12]], seg(12, 8));
}

export function cone(K) {
  K.mat(0xf06a20, 'plain', CFX.enamel); K.box(0, 0.03, 0, 0.42, 0.06, 0.42, { b: 0.02 });
  K.lathe(0, 0.06, 0, [[0.16, 0], [0.04, 0.62], [0, 0.63]], 10);
  K.mat(COL.white); K.lathe(0, 0.34, 0, [[0.112, 0], [0.088, 0.13]], 10);
}

export function toolbox(K, col = COL.red) {
  paint(K, col); K.box(0, 0.45, 0, 0.9, 0.75, 0.5, { b: 0.04 });
  gloss(K, COL.chrome); for (let i = 0; i < 4; i++) K.box(0, 0.22 + i * 0.16, 0.255, 0.6, 0.025, 0.02, { b: 0 });
  K.mat(COL.rubber); K.box(0, 0.84, 0, 0.92, 0.03, 0.52, { b: 0 });
  for (const a of [-1, 1]) for (const b of [-1, 1]) K.ball(a * 0.36, 0.05, b * 0.18, 0.05, 0.05, 0.03, 6, 4);
}
