import { M, set, metal, gloss, glow, chase, blink, hazard, seg, PI, TAU, W, starPts, ngon, boltPts, curve, sag, mul, Q } from './kit.js';

// Machinery and field kit for the Vermilion power station.
export const C = {
  steel: 0x6c7a90, steelL: 0x98a6ba, steelD: 0x434e66, iron: 0x2e3548, navy: 0x2c3c6a, concrete: 0x8a8c98,
  olive: 0x6f7a44, oliveD: 0x4f5a36, khaki: 0xb8a878, yellow: 0xf4bc22, orange: 0xe8782a, red: 0xc8402e,
  copper: 0xe08848, brass: 0xf0b84a, chrome: 0xa8b8d0, ceramic: 0xe6e0d4, rubber: 0x2a2c36,
  arc: 0x58c8ff, arc2: 0x8aa0ff, amber: 0xffb040, lamp: 0xffe2b0, warn: 0xff4a30, green: 0x60f0a0,
};

/** Stacked ceramic insulator. */
export function insulator(K, x, y, z, r, h, n = 5, col = C.ceramic) {
  gloss(K, col); const pr = [[r * 0.5, 0, 0.7]], st = h / n;
  for (let i = 0; i < n; i++) { const b = i * st; pr.push([r * 0.55, b + st * 0.2, 0.7], [r, b + st * 0.35], [r * 0.95, b + st * 0.55, 1.05], [r * 0.5, b + st * 0.85, 0.8]); }
  pr.push([r * 0.5, h]);
  K.lathe(x, y, z, pr, seg(10, 7), { crease: 0.2 });
  metal(K, C.steelL); K.cyl(x, y + h, z, r * 0.6, r * 0.5, r * 0.5, 8);
}

/** Horizontal torus. */
export function hoop(K, x, y, z, R, r, n = 24, rs = 8) {
  const pr = []; for (let i = 0; i <= rs; i++) { const a = (i / rs) * TAU - PI / 2; pr.push([R + Math.cos(a) * r, y + Math.sin(a) * r, 0.75 + 0.35 * (Math.sin(a) * 0.5 + 0.5)]); }
  K.lathe(x, 0, z, pr, n, { crease: -1 });
}

/**
 * Tesla coil standing at the local origin. Returns world anchors { top, R, y }.
 */
export function tesla(K, h, o = {}) {
  const s = h / 8, n = seg(o.n || 20, 12);
  // armored plinth
  set(K, C.steelD, M.panel, 0, 0.6); K.lathe(0, 0, 0, [[2.1 * s, 0, 0.7], [2.1 * s, 0.9 * s], [1.9 * s, 1.1 * s], [0, 1.1 * s]], 8, { a0: PI / 8 });
  hazard(K, C.yellow, 0.7 * Math.max(1, s)); K.lathe(0, 0.25 * s, 0, [[2.13 * s, 0], [2.13 * s, 0.45 * s]], 8, { a0: PI / 8 });
  set(K, C.olive, M.gloss); K.lathe(0, 1.1 * s, 0, [[1.5 * s, 0, 0.8], [1.4 * s, 0.7 * s], [1.1 * s, 0.9 * s], [0, 0.9 * s]], n);
  // primary winding on struts
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU; set(K, C.iron); K.beam([Math.cos(a) * 0.6 * s, 2.0 * s, Math.sin(a) * 0.6 * s], [Math.cos(a) * 1.75 * s, 2.7 * s, Math.sin(a) * 1.75 * s], 0.14 * s, 0.18 * s, { b: 0 });
  }
  metal(K, C.copper);
  for (let i = 0; i < 4; i++) hoop(K, 0, 2.2 * s + i * 0.17 * s, 0, (0.95 + i * 0.24) * s, 0.07 * s, n, 4);
  // secondary
  set(K, C.copper, M.coil, 0, 1 / Math.max(0.8, s * 0.8)); K.lathe(0, 2.0 * s, 0, [[0.62 * s, 0, 0.7], [0.6 * s, 1 * s], [0.56 * s, 4.6 * s, 1.1]], n);
  metal(K, C.brass); for (const y of [2.0, 6.5]) K.cyl(0, y * s, 0, 0.7 * s, 0.7 * s, 0.22 * s, n);
  chase(K, C.arc, 0.9, o.ph || 0); K.lathe(0, 1.45 * s, 0, [[1.47 * s, 0], [1.45 * s, 0.14 * s]], n);
  // topload
  metal(K, C.chrome); K.cyl(0, 6.7 * s, 0, 0.5 * s, 0.35 * s, 0.6 * s, 12);
  hoop(K, 0, 7.5 * s, 0, 1.25 * s, 0.55 * s, seg(28, 16), seg(10, 6));
  K.lathe(0, 7.2 * s, 0, [[0.9 * s, 0], [0.8 * s, 0.5 * s], [0.3 * s, 0.75 * s], [0, 0.8 * s]], 14);
  if (o.twin) hoop(K, 0, 8.35 * s, 0, 0.7 * s, 0.3 * s, n, 8);
  K.rod([0, 7.9 * s, 0], [0, 9.0 * s, 0], 0.08 * s, 0.04 * s, 6);
  glow(K, C.arc, 1.1); K.ball(0, 9.05 * s, 0, 0.2 * s, 0.2 * s, 0.2 * s, 8, 6);
  // feet cabinets
  for (let i = 0; i < 4; i++) {
    K.push(0, 0, 0, (i / 4) * TAU + PI / 4);
    set(K, C.oliveD); K.box(0, 1.35 * s, 1.55 * s, 0.7 * s, 0.5 * s, 0.4 * s, { b: 0.05 * s });
    blink(K, i % 2 ? C.warn : C.green, i * 0.27 + (o.ph || 0)); K.box(0, 1.4 * s, 1.76 * s, 0.3 * s, 0.1 * s, 0.04 * s, { b: 0 });
    K.pop();
  }
  return { top: W(K, 0, 7.5 * s, 0), tip: W(K, 0, 9.05 * s, 0), R: 1.8 * s, s };
}

/** The Thunder Badge: an eight-pointed golden star around an amber octagon. Faces +Z. */
export function thunderBadge(K, r, lit = 1) {
  metal(K, C.brass); K.extrude(starPts(r, 0.62, 8), -r * 0.08, r * 0.08, { b: r * 0.04, smooth: 1.1 });
  for (let i = 0; i < 8; i++) {
    // faceted rays
    const a = PI / 2 + (i / 8) * TAU, b = a + PI / 8, c = a - PI / 8;
    const tip = [Math.cos(a) * r * 0.96, Math.sin(a) * r * 0.96, r * 0.09], mid = [Math.cos(a) * r * 0.5, Math.sin(a) * r * 0.5, r * 0.2];
    const l = [Math.cos(b) * r * 0.6, Math.sin(b) * r * 0.6, r * 0.09], rr = [Math.cos(c) * r * 0.6, Math.sin(c) * r * 0.6, r * 0.09];
    metal(K, 0xffd060); K.face([tip, l, mid], [Math.cos(a + 0.8) * 0.5, Math.sin(a + 0.8) * 0.5, 1]);
    metal(K, 0xd88a28); K.face([tip, mid, rr], [Math.cos(a - 0.8) * 0.5, Math.sin(a - 0.8) * 0.5, 1]);
  }
  metal(K, 0xc87a20); K.extrude(ngon(r * 0.56, 8, PI / 8), 0, r * 0.2, { b: r * 0.05, back: false, smooth: 1.1 });
  glow(K, 0xff8a1a, 0.75 * lit); K.extrude(ngon(r * 0.44, 8, PI / 8), r * 0.18, r * 0.24, { b: r * 0.03, back: false, smooth: 1.1 });
  glow(K, 0xffc040, 0.85 * lit); K.extrude(ngon(r * 0.3, 8, PI / 8), r * 0.23, r * 0.28, { b: r * 0.03, back: false, smooth: 1.1 });
}

/** Olive ammunition crate. */
export function ammo(K, x, y, z, w = 1.8, h = 1, d = 1, ry = 0) {
  K.push(x, y, z, ry);
  set(K, K.vary(C.olive, 0.1), M.matte, 'planks'); K.box(0, h / 2, 0, w, h, d, { b: 0.04, ao: 0.25 });
  set(K, C.oliveD, M.matte, 'wood'); for (const s of [-1, 1]) K.box(s * w * 0.36, h / 2, 0, 0.14, h + 0.05, d + 0.05, { b: 0.02 });
  K.box(0, h * 0.78, 0, w + 0.03, 0.05, d + 0.03, { b: 0 });
  set(K, C.yellow); K.box(0, h * 0.45, d / 2 + 0.01, w * 0.36, h * 0.12, 0.02, { b: 0 }); K.box(-w * 0.06, h * 0.28, d / 2 + 0.01, w * 0.24, h * 0.07, 0.02, { b: 0 });
  metal(K, C.steelL); for (const s of [-1, 1]) K.box(s * w * 0.2, h * 0.78, d / 2 + 0.03, 0.1, 0.18, 0.05, { b: 0 });
  K.pop();
}
export function drumBarrel(K, x, y, z, col = C.olive, s = 1.3) {
  gloss(K, K.vary(col, 0.08)); K.lathe(x, y, z, [[0.4 * s, 0, 0.7], [0.42 * s, 0.05 * s], [0.42 * s, 1.2 * s], [0.38 * s, 1.22 * s], [0.37 * s, 1.16 * s, 0.7], [0, 1.16 * s, 0.8]], 12);
  for (const t of [0.4, 0.82]) K.lathe(x, y + t * s, z, [[0.42 * s, 0], [0.45 * s, 0.03 * s], [0.42 * s, 0.07 * s]], 12);
  hazard(K, C.yellow, 0.35); K.lathe(x, y + 0.52 * s, z, [[0.425 * s, 0], [0.425 * s, 0.22 * s]], 12);
}
export function sandbags(K, len, rows = 3) {
  const n = Math.round(len / 0.9);
  for (let j = 0; j < rows; j++) for (let i = 0; i < n - (j % 2); i++) {
    const x = (i - (n - 1 - (j % 2)) / 2) * 0.9;
    set(K, K.vary(C.khaki, 0.1), M.matte, 'cloth');
    K.push(x, 0.2 + j * 0.36, K.rnd(-0.04, 0.04), K.rnd(-0.08, 0.08)); K.puff(0, 0, 0, 1.0, 0.44, 0.62, 0.5, Q < 0.6 ? 8 : 10, { ao: 0.4 }); K.pop();
  }
}

/** Transformer with cooling fins and three bushings. Returns bushing tips. */
export function transformer(K, s = 1) {
  K.push(0, 0, 0, 0, 0, 0, s);
  set(K, C.concrete, M.matte, 'plaster'); K.box(0, 0.2, 0, 4.4, 0.4, 3.2, { b: 0.05 });
  set(K, 0x7c8a94, M.gloss); K.box(0, 1.8, 0, 3, 2.8, 1.8, { b: 0.12, ao: 0.25 });
  set(K, C.steelD); K.box(0, 3.3, 0, 3.3, 0.25, 2.1, { b: 0.06 });
  set(K, 0x6a7884); for (let i = 0; i < 9; i++) for (const sd of [-1, 1]) K.box(-1.2 + i * 0.3, 1.75, sd * 1.15, 0.07, 2.1, 0.55, { b: 0 });
  for (const sd of [-1, 1]) for (let i = 0; i < 5; i++) K.box(sd * 1.75, 1.75, -0.6 + i * 0.3, 0.55, 2.1, 0.07, { b: 0 });
  gloss(K, 0x7c8a94); K.rod([-1.3, 4.1, -0.9], [1.3, 4.1, -0.9], 0.38, 0.38, 10, { bottom: true });
  set(K, C.iron); for (const x of [-0.9, 0.9]) K.box(x, 3.6, -0.9, 0.12, 0.5, 0.3, { b: 0 });
  const tips = [];
  for (const x of [-0.95, 0, 0.95]) { insulator(K, x, 3.4, 0.35, 0.24, 1.3, 5, 0xb8684a); tips.push(W(K, x, 4.8, 0.35)); }
  set(K, C.yellow); K.extrude([[-0.45, 1.5], [0.45, 1.5], [0, 2.3]], 1.43, 1.47, { b: 0, back: false });
  set(K, C.rubber); K.extrude(boltPts(0.22, 0, 1.8), 1.47, 1.49, { b: 0, back: false });
  K.pop(); return tips;
}

/** Jacob's ladder on a cabinet. Returns the two lower electrode points and the climb. */
export function ladder(K, s = 1) {
  K.push(0, 0, 0, 0, 0, 0, s);
  set(K, C.navy, M.panel, 0, 0.5); K.box(0, 0.8, 0, 2.2, 1.6, 1.4, { b: 0.08, ao: 0.3 });
  hazard(K, C.yellow, 0.4); K.box(0, 1.45, 0, 2.24, 0.22, 1.44, { b: 0 });
  set(K, C.iron, M.vent); K.box(0, 0.7, 0.71, 1.5, 0.8, 0.04, { b: 0 });
  for (const sd of [-1, 1]) {
    insulator(K, sd * 0.45, 1.6, 0, 0.2, 0.7, 3);
    metal(K, C.chrome); K.tube([[sd * 0.45, 2.35, 0], [sd * 0.25, 2.7, 0], [sd * 0.8, 5.4, 0]], 0.05, 6);
    K.ball(sd * 0.8, 5.45, 0, 0.13, 0.13, 0.13, 8, 6);
  }
  const a = W(K, -0.25, 2.7, 0), b = W(K, 0.25, 2.7, 0); K.pop();
  return { a, b, rise: [0, 2.7 * s, 0] };
}

/** Tall capacitor tank with a glowing charge gauge. */
export function capacitor(K, r, h, ph = 0, col = C.arc) {
  const n = seg(18, 12);
  set(K, C.steelD); K.lathe(0, 0, 0, [[r * 1.15, 0, 0.7], [r * 1.15, 0.5], [r, 0.7]], n);
  gloss(K, C.steel); K.lathe(0, 0.7, 0, [[r, 0, 0.75], [r, h * 0.5], [r, h - 0.7]], n);
  metal(K, C.steelL); K.lathe(0, h, 0, [[r, 0], [r * 0.92, r * 0.35], [r * 0.6, r * 0.65], [0, r * 0.75]], n);
  for (const t of [0.15, 0.85]) { metal(K, C.copper); K.lathe(0, 0.7 + (h - 0.7) * t, 0, [[r, 0], [r * 1.06, 0.05], [r * 1.06, 0.3], [r, 0.35]], n); }
  hazard(K, C.yellow, 0.5); K.lathe(0, 0.75, 0, [[r * 1.01, 0], [r * 1.01, 0.4]], n);
  const cells = 6, y0 = 0.7 + (h - 0.7) * 0.15 + 0.6, ch = ((h - 0.7) * 0.7 - 0.9) / cells;
  set(K, C.iron); K.box(0, y0 + (ch * cells) / 2, r * 0.95, r * 0.7, ch * cells + 0.2, 0.3, { b: 0.05 });
  for (let i = 0; i < cells; i++) { chase(K, col, 0.8, ph); K.box(0, y0 + (i + 0.5) * ch, r * 0.95 + 0.16, r * 0.5, ch * 0.7, 0.04, { b: 0 }); }
  insulator(K, 0, h + r * 0.7, 0, r * 0.3, r * 1.1, 4);
  metal(K, C.chrome); K.ball(0, h + r * 2.1, 0, r * 0.35, r * 0.35, r * 0.35, 12, 8);
  return W(K, 0, h + r * 2.1, 0);
}

/** Lattice girder between two points. */
export function truss(K, a, b, w, d = w, n = 0, t = 0.12) {
  const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], len = Math.hypot(dx, dy, dz);
  const T = [dx / len, dy / len, dz / len];
  let S = Math.abs(T[1]) > 0.95 ? [1, 0, 0] : [-T[2], 0, T[0]]; const sl = Math.hypot(...S); S = S.map((v) => v / sl);
  const U = [S[1] * T[2] - S[2] * T[1], S[2] * T[0] - S[0] * T[2], S[0] * T[1] - S[1] * T[0]];
  const at = (f, i, j) => [0, 1, 2].map((k) => a[k] + (b[k] - a[k]) * f + S[k] * i * w * 0.5 + U[k] * j * d * 0.5);
  const cs = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
  for (const [i, j] of cs) K.beam(at(0, i, j), at(1, i, j), t * 1.6, t * 1.6, { b: 0 });
  n = n || Math.max(2, Math.round(len / (w * 1.2)));
  for (let k = 0; k < n; k++) for (let c = 0; c < 4; c++) {
    const p = cs[c], q = cs[(c + 1) % 4], f0 = k / n, f1 = (k + 1) / n;
    K.beam(at(k % 2 ? f1 : f0, ...p), at(k % 2 ? f0 : f1, ...q), t, t, { b: 0 });
  }
}

export function railing(K, pts, h = 1.1, col = C.yellow, gap = 2) {
  gloss(K, col);
  K.tube(pts.map((p) => [p[0], p[1] + h, p[2]]), 0.05, 5);
  K.tube(pts.map((p) => [p[0], p[1] + h * 0.5, p[2]]), 0.035, 4);
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i], b = pts[i + 1], n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[2] - a[2]) / gap));
    for (let k = 0; k < n + (i === pts.length - 2 ? 1 : 0); k++) { const t = k / n, x = a[0] + (b[0] - a[0]) * t, y = a[1] + (b[1] - a[1]) * t, z = a[2] + (b[2] - a[2]) * t; K.rod([x, y, z], [x, y + h, z], 0.045, 0.045, 4, { top: false }); }
  }
}

export function cable(K, a, b, drop, r = 0.08, col = C.rubber) { set(K, col, M.gloss); K.tube(sag(a, b, drop, 10), r, 5); }
export function pipe(K, pts, r, col = C.steel) {
  gloss(K, col); const c = curve(pts, pts.length * 5); K.tube(c, r, 8);
  metal(K, mul(col, 0.8));
  for (let i = 2; i < c.length - 1; i += 5) K.rod(c[i], c[i].map((v, k) => v + (c[i + 1][k] - v) * 0.25), r * 1.25, r * 1.25, 8, { bottom: true, b: 0 });
}

/** Bank of floodlights facing +Z. */
export function floodBank(K, cols = 3, rows = 2, s = 1) {
  const w = cols * 0.9 * s, h = rows * 0.8 * s;
  set(K, C.iron); K.box(0, 0, -0.15 * s, w + 0.3 * s, h + 0.3 * s, 0.3 * s, { b: 0.05 });
  for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
    const x = (i - (cols - 1) / 2) * 0.9 * s, y = (j - (rows - 1) / 2) * 0.8 * s;
    set(K, C.steelD); K.box(x, y, 0.1 * s, 0.78 * s, 0.66 * s, 0.3 * s, { b: 0.04 });
    glow(K, C.lamp, 1.5); K.box(x, y, 0.26 * s, 0.62 * s, 0.5 * s, 0.04 * s, { b: 0 });
  }
  return W(K, 0, 0, 0.5 * s);
}

/** Caged warning beacon. */
export function beacon(K, x, y, z, s = 1, ph = 0, col = C.amber) {
  set(K, C.iron); K.cyl(x, y, z, 0.3 * s, 0.26 * s, 0.2 * s, 8);
  blink(K, col, ph, 1.2); K.lathe(x, y + 0.2 * s, z, [[0.2 * s, 0], [0.2 * s, 0.25 * s], [0.12 * s, 0.38 * s], [0, 0.42 * s]], 8);
  return W(K, x, y + 0.4 * s, z);
}

/** Rotor blades in local XY. */
export function rotor(K, r, n = 12, col = C.steelL, hub = 0.3) {
  metal(K, col);
  for (let i = 0; i < n; i++) {
    K.push(0, 0, 0, 0, 0, (i / n) * TAU);
    K.push(r * (0.5 + hub / 2), 0, 0, 0, 0.5);
    const l = r * (0.5 - hub / 2), w = (r * 2.6) / n;
    K.extrude([[-l, -w * 0.5], [l, -w * 0.8], [l, w * 0.7], [-l, w * 0.5]], -r * 0.015, r * 0.015, { b: 0 });
    K.pop(); K.pop();
  }
  metal(K, C.steelD); K.disc(0, 0, -r * 0.06, r * hub, r * 0.12, 16);
}

/** Control console with screens. */
export function consoleDesk(K, D, screen, w = 3) {
  set(K, C.oliveD, M.gloss); K.box(0, 0.5, 0, w, 1, 1, { b: 0.06, ao: 0.3 });
  set(K, C.iron); K.rbox(0, 1.05, 0.1, w, 0.15, 0.9, 0.3, 0, 0, { b: 0.03 });
  for (let i = 0; i < 8; i++) { blink(K, [C.green, C.amber, C.warn, C.arc][i % 4], i * 0.31, 0.8); K.box(-w * 0.4 + (i / 7) * w * 0.8, 1.14, 0.15 + (i % 2) * 0.15 - 0.07, 0.12, 0.06, 0.1, { b: 0 }); }
  set(K, C.iron); K.box(0, 1.75, -0.4, w, 1.3, 0.2, { b: 0.05 });
  D.put(K, screen, 0, 1.75, -0.29, w - 0.2, 1.1, 1.6);
}
