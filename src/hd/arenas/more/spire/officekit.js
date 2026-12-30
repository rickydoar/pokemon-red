import { F, PI, TAU, Q, seg, mul, curve, part, face, FONT } from './kit.js';
import { rng } from '../../../../core.js';
import { grad, fill, circ, rr, text, glow, ball2d } from '../../../rooms/civic/paint.js';
import { ball, sofa, coffeeTable } from '../../../rooms/civic/props.js';

// Props for the Silph Co. floor.
export const O = {
  white: 0xeef0f4, pearl: 0xd8dce6, steel: 0xa8b4c8, slate: 0x4a5470, navy: 0x26304e, ink: 0x1a1f33,
  red: 0xe0483e, gold: 0xe0b060, wood: 0xb07a50, cyan: 0x40c8ff, teal: 0x30e0c0, violet: 0xa060ff, warm: 0xffd8a0,
};

export const white = (K, c = O.white) => K.m(c, F.gloss);
export const metal = (K, c = O.steel) => K.m(c, F.metal);
export const dark = (K, c = O.navy) => K.m(c, F.gloss);
export const led = (K, c = O.cyan, k = 1.8, fx = F.glow) => K.e(c, k, fx);

/** Server cabinet, 1.3 x 3.6 x 1.5, front at +Z. */
export function rackGeo(v) {
  return part('spire-rack' + v, (K) => {
    const w = 1.3, h = 3.6, d = 1.5, col = [O.cyan, O.teal, 0x6a90ff][v % 3];
    dark(K, O.ink); K.box(0, h / 2, 0, w, h, d, { b: 0.04, skip: 'y' });
    dark(K, 0x343c58);
    for (const s of [-1, 1]) K.box(s * (w / 2 - 0.06), h / 2, d / 2 + 0.02, 0.12, h, 0.1, { b: 0.02 });
    K.box(0, h - 0.12, d / 2 + 0.02, w, 0.24, 0.1, { b: 0.02 }); K.box(0, 0.1, d / 2 + 0.02, w, 0.2, 0.1, { b: 0 });
    K.m(col, F.rack); K.phase = 0.13 + v * 0.31;
    K.quadUV([0, v * 0.64, 1.04, v * 0.64 + 3.1], 0, 1.78, d / 2 + 0.01, 1.04, 3.1);
    K.phase = 0;
    led(K, col, 1.6, F.run); K.box(-w / 2 + 0.06, h / 2, d / 2 + 0.075, 0.03, h - 0.6, 0.02, { b: 0 });
    led(K, v === 1 ? 0xffb040 : 0x60ff90, 2); K.box(0.35, h - 0.12, d / 2 + 0.075, 0.25, 0.06, 0.02, { b: 0 });
    metal(K); K.box(w / 2 - 0.2, 1.8, d / 2 + 0.1, 0.04, 0.6, 0.05, { b: 0 });
    // side vents
    K.m(0x2a3048, F.slats); for (const s of [-1, 1]) K.box(s * (w / 2 + 0.005), 1.8, 0, 0.02, 2.6, 1.1, { b: 0 });
    // cable drop
    dark(K, O.slate); K.box(0, h + 0.1, -0.2, 0.7, 0.2, 0.6, { b: 0.03 });
  });
}

/** A run of n cabinets centered on the origin, facing +Z, with an overhead cable tray. */
export function rackRow(B, n, { back = false, tray = true, s = 1.25 } = {}) {
  const K = B.K, w = 1.32 * s, len = n * w;
  for (let i = 0; i < n; i++) {
    const x = (i - (n - 1) / 2) * w;
    B.push(x, 0, 0, 0, 0, 0, s); B.place(rackGeo(Math.floor(B.R() * 3))); B.pop();
    if (back) { B.push(x, 0, -1.5 * s - 0.02, PI, 0, 0, s); B.place(rackGeo(Math.floor(B.R() * 3))); B.pop(); }
  }
  const H = 3.6 * s;
  dark(K, O.slate); K.box(0, 0.06, back ? -0.95 : 0, len + 0.6, 0.12, back ? 4.4 : 2.5, { b: 0.03, skip: 'y' });
  led(K, O.cyan, 1.4, F.run); K.box(0, 0.08, 1.27, len + 0.4, 0.05, 0.05, { b: 0 });
  if (tray) {
    metal(K, O.slate);
    const y = H + 1.1;
    for (const z of [-0.6, 0.3]) K.box(0, y, z, len + 0.4, 0.18, 0.08, { b: 0 });
    for (let x = -len / 2; x <= len / 2; x += 0.8) K.box(x, y - 0.05, -0.15, 0.06, 0.05, 0.9, { b: 0 });
    const cols = [0x3a7ae0, 0xe0a030, 0x30b0a0, 0xd04848];
    cols.forEach((c, i) => { K.m(c, F.gloss); K.rod([-len / 2, y + 0.05, -0.45 + i * 0.2], [len / 2, y + 0.05, -0.45 + i * 0.2], 0.07, 0.07, 5); });
    for (let i = 0; i < n; i += 2) {
      const x = (i - (n - 1) / 2) * w;
      K.m(cols[i % 4], F.gloss); K.tube(curve([[x, H, -0.25], [x + 0.1, H + 0.5, -0.3], [x + 0.5, y + 0.05, -0.3]], 5), 0.09, 5);
    }
    metal(K, O.slate); for (const x of [-len / 2 + 0.3, len / 2 - 0.3]) K.box(x, H + 0.55, -0.6, 0.1, 1.1, 0.1, { b: 0 });
  }
  B.light(0, 1.5, 3, len * 0.6 + 4, O.cyan, 0.7);
}

/** Master Ball prototype centered at the origin, button toward +Z. */
export function masterBall(K, r) {
  const n = seg(40, 24), rows = seg(12, 8);
  const half = (s, k = 1, a0 = 0, a1 = PI / 2 - 0.1) => {
    const p = []; for (let i = 0; i <= rows; i++) { const a = a0 + ((a1 - a0) * i) / rows; p.push([Math.cos(a) * r * k, s * (r * 0.08 + Math.sin(a) * r * 0.92 * k)]); }
    if (a1 > 1.4) p[rows][0] = 0; return s > 0 ? p : p.reverse();
  };
  white(K, 0xf6f4fa); K.lathe(0, 0, 0, half(-1), n, { crease: -1 });
  K.m(0x7a3cc8, F.gloss); K.lathe(0, 0, 0, half(1), n, { crease: -1 });
  dark(K, 0x24203a); K.lathe(0, 0, 0, [[r * 0.99, -r * 0.09], [r * 1.005, 0], [r * 0.99, r * 0.09]], n, { crease: -1 });
  for (const s of [-1, 1]) {
    K.push(s * r * 0.55, r * 0.55, r * 0.18, 0, 0.3, -s * 0.8);
    K.m(0xf0509a, F.gloss); K.ball(0, r * 0.12, 0, r * 0.3, r * 0.2, r * 0.3, 20, 10);
    K.pop();
  }
  K.push(0, 0, r * 0.93, 0, PI / 2);
  dark(K, 0x24203a); K.cyl(0, 0, 0, r * 0.3, r * 0.28, r * 0.12, 28, { b: 0.02 * r });
  led(K, 0xf0e8ff, 1.5, F.pulse); K.cyl(0, r * 0.08, 0, r * 0.18, r * 0.17, r * 0.08, 24, { b: 0.02 * r });
  K.pop();
  // the M
  K.push(0, r * 0.6, r * 0.8, 0, -0.62, 0, r * 0.2);
  white(K, 0xffffff);
  K.extrude([[-1, -0.8], [-0.55, -0.8], [-0.55, 0.1], [0, -0.5], [0.55, 0.1], [0.55, -0.8], [1, -0.8], [1, 0.8], [0.55, 0.8], [0, 0.15], [-0.55, 0.8], [-1, 0.8]], -0.3, 0.25, { b: 0.08, smooth: 1.1 });
  K.pop();
}

/** Silph mark: three swept blades around a core, in XY. */
export function silphMark(K, r, d = r * 0.12) {
  for (let i = 0; i < 3; i++) {
    K.push(0, 0, 0, 0, 0, (i / 3) * TAU);
    const pts = [];
    for (let k = 0; k <= 10; k++) { const t = k / 10, a = t * 1.9; pts.push([Math.cos(a) * r, Math.sin(a) * r]); }
    for (let k = 10; k >= 0; k--) { const t = k / 10, a = t * 1.9 + 0.25, rr2 = r * (0.62 + 0.3 * t); pts.push([Math.cos(a) * rr2, Math.sin(a) * rr2]); }
    K.m(i === 0 ? O.red : O.white, F.gloss); K.extrude(pts, 0, d, { b: d * 0.3, back: false });
    K.pop();
  }
  led(K, O.cyan, 1.8, F.pulse); K.disc(0, 0, 0, r * 0.36, d, 24);
}

export function screen(K, x, y, z, w, h, col = O.cyan, seed = 0) {
  dark(K, O.ink); K.box(0 + x, y, z - 0.06, w + 0.12, h + 0.12, 0.1, { b: 0.02 });
  K.m(col, F.screen); K.phase = seed; face(K, x, y, z, w, h); K.phase = 0;
}

/** Workstation desk with monitors and a chair. */
export function desk(K, seed = 0) {
  white(K); K.box(0, 1.0, 0, 3.0, 0.1, 1.3, { b: 0.03 });
  metal(K, O.slate); for (const s of [-1, 1]) K.box(s * 1.35, 0.5, 0, 0.1, 1.0, 1.1, { b: 0.02 });
  K.m(O.wood, F.slats); K.box(0, 0.6, -0.55, 2.6, 0.7, 0.06, { b: 0 });
  for (const [x, ry] of [[-0.6, 0.2], [0.6, -0.2]]) {
    K.push(x, 1.05, -0.3, ry);
    metal(K); K.box(0, 0.2, -0.1, 0.08, 0.4, 0.06, { b: 0 }); K.box(0, 0.02, -0.05, 0.4, 0.04, 0.3, { b: 0 });
    screen(K, 0, 0.62, 0, 1.1, 0.66, seed % 2 ? O.teal : O.cyan, (seed * 0.37 + x * 0.1 + 1) % 1);
    K.pop();
  }
  dark(K, O.slate); K.box(0, 1.07, 0.25, 0.8, 0.03, 0.28, { b: 0 });
  K.m(0xf4f0e8); K.rbox(1.05, 1.07, 0.25, 0.35, 0.04, 0.45, 0, 0.3, 0, { b: 0 });
  // chair
  K.push(0.2 * ((seed % 3) - 1), 0, 1.1, PI + (seed % 5) * 0.15 - 0.3);
  metal(K, O.ink); K.cyl(0, 0.1, 0, 0.05, 0.05, 0.5, 6); for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU; K.rod([0, 0.12, 0], [Math.cos(a) * 0.4, 0.06, Math.sin(a) * 0.4], 0.03, 0.03, 4); }
  K.m(seed % 2 ? O.red : O.navy, F.cloth, 'cloth'); K.puff(0, 0.65, 0, 0.75, 0.16, 0.72, 0.4, 12); K.puff(0, 1.15, -0.36, 0.7, 0.9, 0.14, 0.4, 12);
  K.pop();
}

/** Control console with a sloped bank of screens. */
export function consoleDesk(B, w = 5, seed = 0) {
  const K = B.K;
  white(K); K.block(0, 0, 0, w, 1.2, 1.4, 0.3);
  dark(K, O.navy); K.block(0, 0, 0.02, w - 0.2, 0.25, 1.42, 0.3);
  led(K, O.cyan, 1.5, F.run); K.box(0, 1.0, 0.71, w - 0.6, 0.06, 0.03, { b: 0 });
  const n = Math.round(w / 1.6);
  for (let i = 0; i < n; i++) {
    const x = (i - (n - 1) / 2) * (w / n);
    K.push(x, 1.25, 0.1, 0, -1.0); screen(K, 0, 0.4, 0, w / n - 0.2, 0.8, i % 2 ? O.teal : O.cyan, ((seed + i) * 0.21 + 0.01) % 1); K.pop();
    K.push(x, 1.5, -0.55, -x * 0.08); screen(K, 0, 0.75, 0, w / n - 0.15, 1.0, O.cyan, ((seed + i) * 0.33 + 0.05) % 1); K.pop();
  }
  B.light(0, 1.5, 1.5, 5, O.cyan, 0.6);
}

/** Teleport pad. */
export function warpPad(B, r = 1.6) {
  const K = B.K;
  metal(K, O.slate); K.lathe(0, 0, 0, [[r * 1.15, 0, 0.7], [r * 1.1, 0.15], [r, 0.25], [0, 0.25]], seg(32, 16));
  white(K); K.lathe(0, 0.2, 0, [[r, 0], [r * 0.95, 0.1], [r * 0.8, 0.1]], seg(32, 16));
  led(K, O.teal, 1.3, F.pulse); K.lathe(0, 0.27, 0, [[r * 0.8, 0], [0, 0]], 24);
  led(K, 0xc0fff4, 2, F.run); K.ring(0, 0.3, 0, r * 0.55, 0.05, 24, 4);
  for (let i = 0; i < 3; i++) { const a = (i / 3) * TAU + 0.5; metal(K); K.tube(curve([[Math.cos(a) * r, 0.2, Math.sin(a) * r], [Math.cos(a) * r * 1.15, 1.0, Math.sin(a) * r * 1.15], [Math.cos(a) * r * 0.95, 1.6, Math.sin(a) * r * 0.95]], 5), (t) => 0.12 - t * 0.06, 6); led(K, O.teal, 2); K.ball(Math.cos(a) * r * 0.95, 1.65, Math.sin(a) * r * 0.95, 0.12, 0.12, 0.12, 8, 6); }
  B.shaft([0, 0.3, 0], [0, 5, 0], r * 0.8, r * 0.6, O.teal, 0.35);
  B.light(0, 0.5, 0, 6, O.teal, 1);
  for (let i = 0; i < 14 * Q; i++) { const a = B.R() * TAU, d = B.R() * r * 0.7; B.mote(Math.cos(a) * d, 0.3, Math.sin(a) * d, 0.06, O.teal, 2, { rise: 4, sp: 0.35, drift: 0.1, stretch: 3 }); }
}

/** Glass display vitrine with a product inside. */
export function vitrine(B, i) {
  const K = B.K;
  white(K); K.cyl(0, 0, 0, 0.9, 0.8, 1.4, seg(20, 12), { b: 0.05, k0: 0.8 });
  metal(K, O.gold); K.cyl(0, 1.4, 0, 0.85, 0.85, 0.1, seg(20, 12));
  led(K, O.cyan, 1.5); K.lathe(0, 1.51, 0, [[0.6, 0], [0, 0]], 16);
  const cols = [0xe8483c, 0x3a70e0, 0xe8b020, 0x40b070];
  if (i % 3 === 2) {
    // Silph Scope
    K.push(0, 2.2, 0, 0.4);
    dark(K, O.slate); K.puff(0, 0, 0, 0.9, 0.45, 0.4, 0.4, 12);
    for (const s of [-1, 1]) { K.push(s * 0.22, 0, 0.15, 0, PI / 2); metal(K); K.cyl(0, 0, 0, 0.17, 0.17, 0.2, 12); led(K, 0xff6040, 1.8); K.cyl(0, 0.2, 0, 0.12, 0.12, 0.02, 12); K.pop(); }
    K.pop();
  } else ball(K, 0, 2.2, 0, 0.42, cols[i % 4], 0.3);
  B.G.c = [0.7, 0.85, 1]; B.G.lathe(0, 1.5, 0, [[0.75, 0], [0.75, 1.5]], 16);
  metal(K, O.gold); K.cyl(0, 3.0, 0, 0.82, 0.7, 0.15, seg(20, 12), { bottom: true });
  B.halo(0, 2.2, 0, 1.3, O.cyan, 0.2, { push: 0.8 });
}

/** Long planter trough with greenery. */
export function trough(K, len, kind = 0) {
  white(K); K.block(0, 0, 0, len, 0.9, 1.3, 0.3);
  dark(K, O.navy); K.block(0, 0, 0, len + 0.04, 0.2, 1.34, 0.3);
  K.m(0x5a4030, 0, 'soil'); K.box(0, 0.9, 0, len - 0.3, 0.04, 1.0, { b: 0 });
  const n = Math.max(2, Math.round(len / 1.3));
  for (let i = 0; i < n; i++) {
    const x = (i - (n - 1) / 2) * ((len - 1) / n);
    if ((i + kind) % 3 === 0) K.flora.broadleaf(x, 0.9, 0, 1.5);
    else if ((i + kind) % 3 === 1) K.flora.shrub(x, 1.35, 0, 0.75, { pal: 'cool', size: 0.6, n: 2 });
    else K.flora.fern(x, 0.9, 0, 1.3);
  }
}

/** Indoor tree in a round planter. */
export function tree(K, s = 1) {
  K.push(0, 0, 0, K.R() * 6, 0, 0, s);
  white(K); K.lathe(0, 0, 0, [[1.3, 0, 0.75], [1.5, 0.2], [1.5, 0.9], [1.4, 1.0], [1.25, 1.0], [1.2, 0.85, 0.6]], seg(24, 14));
  metal(K, O.gold); K.lathe(0, 0.7, 0, [[1.52, 0], [1.52, 0.08]], seg(24, 14));
  K.m(0x5a4030, 0, 'soil'); K.lathe(0, 0.88, 0, [[1.25, 0], [0, 0.05]], 14);
  K.m(0x8a6a58, 0, 'wood');
  K.tube(curve([[0, 0.8, 0], [0.2, 2.2, 0], [-0.1, 3.6, 0.1], [0.1, 4.8, 0]], 8), (t) => 0.2 - t * 0.12, 7);
  K.tube(curve([[0.1, 2.6, 0], [0.7, 3.2, 0.2], [1.1, 4.0, 0.3]], 5), (t) => 0.1 - t * 0.05, 5);
  K.tube(curve([[0, 3.2, 0], [-0.7, 3.7, -0.2], [-1.1, 4.4, -0.3]], 5), (t) => 0.1 - t * 0.05, 5);
  K.tube(curve([[0, 3.4, 0], [0.2, 3.9, 0.7], [0.3, 4.4, 1.2]], 5), (t) => 0.09 - t * 0.05, 5);
  K.tube(curve([[0, 3.0, 0], [-0.2, 3.5, -0.7], [-0.3, 4.0, -1.2]], 5), (t) => 0.09 - t * 0.05, 5);
  const o = { pal: 'green', size: 1.0, sw: 0.04, minY: -0.75, dens: 1.1 };
  for (const [x, y, z, r] of [[0.1, 5.4, 0, 1.5], [1.3, 4.4, 0.3, 1.15], [-1.3, 4.8, -0.3, 1.2], [0.3, 4.6, 1.3, 1.05], [-0.3, 4.2, -1.3, 1.05], [0.8, 5.9, -0.5, 0.9]]) K.flora.clump(x, y, z, r, r * 0.8, r, o);
  K.flora.fern(0.5, 0.9, 0.4, 0.9); K.flora.fern(-0.5, 0.9, -0.3, 0.9);
  K.pop();
}

export function lounge(K, col = O.navy) {
  K.push(0, 0, 0, 0, 0, 0, 1.35);
  K.m(0x8a90a8, F.cloth, 'cloth'); K.cyl(0, 0, 0.8, 2.6, 2.6, 0.03, 32, { b: 0 });
  K.push(0, 0, -0.6); sofa(K, 3.2, (k) => K.m(mul(col, k), F.cloth, 'cloth'), O.red, O.ink); K.pop();
  for (const s of [-1, 1]) { K.push(s * 2.2, 0, 1.2, -s * 1.3); sofa(K, 1.3, (k) => K.m(mul(O.pearl, k), F.cloth, 'cloth'), col, O.ink); K.pop(); }
  K.push(0, 0, 1.1); coffeeTable(K, 0.7, O.white, O.ink); K.pop();
  K.pop();
}

/** Structural column with light seams. */
export function column(K, x, z, h, r = 0.8) {
  white(K); K.lathe(x, 0, z, [[r * 1.25, 0, 0.8], [r * 1.25, 0.5], [r, 0.8], [r, h - 1.5], [r * 1.6, h]], seg(20, 12));
  metal(K, O.gold); K.lathe(x, 0.8, z, [[r * 1.03, 0], [r * 1.03, 0.15]], seg(20, 12));
  for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU + PI / 4; led(K, O.warm, 1.6); K.rbox(x + Math.cos(a) * r, h / 2, z + Math.sin(a) * r, 0.08, h - 4, 0.1, 0, -a, 0, { b: 0 }); }
}

/** Elevator bank in a marble core wall, facing +Z. */
export function elevators(B, n, H, sign) {
  const K = B.K, w = n * 4.2 + 2;
  K.m(0x3a4466, F.marble); K.box(0, H / 2, -3, w, H, 6, { b: 0.1, skip: 'y' });
  K.m(O.wood, F.slats); for (const s of [-1, 1]) K.box(s * (w / 2 + 2), H / 2, -3.2, 4, H, 5.6, { b: 0, skip: 'y' });
  for (let i = 0; i < n; i++) {
    const x = (i - (n - 1) / 2) * 4.2;
    metal(K, O.gold); K.box(x, 2.4, 0.05, 3.2, 4.8, 0.3, { b: 0.05 });
    metal(K, 0xc8d0dc); for (const s of [-1, 1]) K.box(x + s * 0.66, 2.2, 0.2, 1.3, 4.4, 0.1, { b: 0.02 });
    led(K, O.warm, 1.8); K.box(x, 5.2, 0.1, 1.4, 0.3, 0.1, { b: 0 });
    led(K, O.cyan, 2); K.box(x + 1.9, 1.8, 0.05, 0.15, 0.4, 0.1, { b: 0 });
  }
  led(K, O.warm, 1.5); K.box(0, 6.2, 0.1, w, 0.1, 0.1, { b: 0 });
  if (sign) B.decal(sign, 0, 8.4, 0.05, 10, 2.5, 1, 1.1);
  B.light(0, 2, 3, 10, O.warm, 0.5);
}

// ---------------------------------------------------------------- painted signs
export function logoSign(g, w, h) {
  fill(g, w, h, grad(g, 0, 0, 0, h, ['#1c2544', '#121830']));
  g.fillStyle = '#e0483e'; g.fillRect(0, h - h * 0.08, w, h * 0.08);
  text(g, 'SILPH CO.', w / 2, h * 0.47, h * 0.62, '#ffffff', { font: FONT.sans, weight: 900, max: w * 0.86, spacing: 0.08 });
}
export function floorSign(label, sub) {
  return (g, w, h) => {
    fill(g, w, h, '#141a30');
    g.fillStyle = '#e0483e'; g.fillRect(0, 0, w * 0.04, h);
    text(g, label, w * 0.1, h * 0.4, h * 0.5, '#ffffff', { font: FONT.sans, weight: 800, align: 'left', max: w * 0.85 });
    text(g, sub, w * 0.1, h * 0.78, h * 0.2, '#7fd8ff', { font: FONT.sans, weight: 600, align: 'left', max: w * 0.85, spacing: 0.1 });
  };
}
export function poster(i) {
  return (g, w, h) => {
    const pals = [['#3a1a78', '#c040a0'], ['#0e3a78', '#20a0c0'], ['#8a1e28', '#f08a40']][i % 3];
    fill(g, w, h, grad(g, 0, 0, w, h, pals));
    glow(g, w / 2, h * 0.42, w * 0.6, 'rgba(255,255,255,.45)');
    g.strokeStyle = 'rgba(255,255,255,.25)'; g.lineWidth = 3;
    for (let k = 1; k < 5; k++) { g.beginPath(); g.arc(w / 2, h * 0.42, w * (0.2 + k * 0.1), 0, 7); g.stroke(); }
    if (i % 3 === 1) {
      rr(g, w * 0.25, h * 0.33, w * 0.5, h * 0.18, 20, '#2a3048');
      for (const s of [-1, 1]) { circ(g, w / 2 + s * w * 0.12, h * 0.42, w * 0.09, '#c8d0dc'); circ(g, w / 2 + s * w * 0.12, h * 0.42, w * 0.065, '#ff7040'); }
    } else ball2d(g, w / 2, h * 0.42, w * 0.24, i % 3 ? '#e8483c' : '#7a3cc8');
    text(g, ['PROTOTYPE', 'SILPH SCOPE', 'CATCH MORE'][i % 3], w / 2, h * 0.78, h * 0.09, '#fff', { font: FONT.sans, weight: 900, max: w * 0.85 });
    text(g, 'SILPH CO.', w / 2, h * 0.9, h * 0.05, 'rgba(255,255,255,.8)', { font: FONT.sans, weight: 700, spacing: 0.2 });
  };
}
export function wallMap(g, w, h) {
  const R = rng(9);
  fill(g, w, h, grad(g, 0, 0, 0, h, ['#0c1a3a', '#0a1230']));
  g.strokeStyle = 'rgba(80,180,255,.15)'; g.lineWidth = 1;
  for (let x = 0; x < w; x += 32) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); }
  for (let y = 0; y < h; y += 32) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
  // schematic of the region's towns
  const towns = [[0.2, 0.75], [0.2, 0.5], [0.2, 0.25], [0.55, 0.22], [0.55, 0.45], [0.55, 0.68], [0.4, 0.45], [0.72, 0.45], [0.45, 0.85], [0.2, 0.9]];
  g.strokeStyle = '#40c8ff'; g.lineWidth = 5; g.lineJoin = 'round';
  for (const path of [[9, 0, 1, 2, 3, 4, 5], [6, 4, 7], [5, 8, 9], [7, 8]]) { g.beginPath(); path.forEach((t, i) => { const [x, y] = towns[t]; const X = x * w * 0.8, Y = y * h; if (i) { g.lineTo(X, Y); } else g.moveTo(X, Y); }); g.stroke(); }
  towns.forEach(([x, y], i) => { const X = x * w * 0.8, Y = y * h; if (i === 4) glow(g, X, Y, 50, 'rgba(255,90,80,.8)'); circ(g, X, Y, i === 4 ? 13 : 8, i === 4 ? '#ff6050' : '#e8f8ff'); });
  for (let i = 0; i < 8; i++) { const y = 40 + i * ((h - 80) / 8); g.fillStyle = 'rgba(80,180,255,.25)'; g.fillRect(w * 0.68, y, w * 0.27, 14); g.fillStyle = i % 3 ? '#40e0c0' : '#ffb040'; g.fillRect(w * 0.68, y, w * 0.27 * (0.3 + R() * 0.7), 14); }
}
