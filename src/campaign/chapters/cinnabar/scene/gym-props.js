import { curve, roundRect, circlePts, sag, archPts } from '../../../../hd/town/kit.js';
import { K8 as KIND, Q, seg, surf, boulder, crystals, metal, glow, basalt, flameBadge } from '../../../../hd/arenas/more/magma/kit.js';
import { P, ROCKS, LAVA_Y } from './gym-plan.js';

// Forged iron, carved basalt and brass for the Cinnabar Gym.

const HP = Math.PI / 2, TAU = Math.PI * 2;
const stone = (K, c = P.basalt) => surf(K, c, KIND.cut);
const lava = (K) => surf(K, P.ember, KIND.lava);
const OCT = { a0: Math.PI / 8, crease: 0.95 };

export function hring(K, x, y, z, R, r, n = 20, rs = 5) { K.push(x, y, z, 0, HP); K.torus(0, 0, 0, R, r, n, rs); K.pop(); }
/** Disc in the XY plane. */
export function disc(K, x, y, z, r, d, n = 20, b = 0.02) { K.push(x, y, z); K.extrude(circlePts(r, n), -d / 2, d / 2, { b }); K.pop(); }
/** Side profile [[z, y]] extruded across x. */
export function profile(K, pts, w, x = 0, b = 0.03) { K.push(x, 0, 0, -HP); K.extrude(pts, -w / 2, w / 2, { b, smooth: 0.8 }); K.pop(); }

/** The Volcano Badge on a dark medallion. */
export function emblem(K, x, y, z, r, lit = 0.8) {
  surf(K, P.obsidian, KIND.glass); disc(K, x, y, z - r * 0.2, r * 1.3, r * 0.16, seg(28, 16), r * 0.04);
  metal(K, P.gold); K.torus(x, y, z - r * 0.1, r * 1.3, r * 0.08, seg(32, 16), 5);
  flameBadge(K, x, y - r * 0.05, z, r, { lit });
}

/** Honeycomb of basalt columns rising out of the lava. */
export function columns(K, x, z, R, H, cell = 0.5) { basalt(K, x, LAVA_Y - 0.3, z, R, H, K.pick(ROCKS), { cell, dir: K.R() * 3, sparse: Q < 0.6 ? 0.6 : 1 }); }

// ---------------------------------------------------------------- fire bowls
/** Stone pier standing in the lava, top at y. */
export function pier(K, x, z, r, y = 0) {
  stone(K, P.basaltDark); K.lathe(x, LAVA_Y - 0.3, z, [[r * 1.15, 0, 0.7], [r, y - LAVA_Y + 0.1], [r, y - LAVA_Y + 0.2]], 8, OCT);
  stone(K, P.basaltLight); K.lathe(x, y - 0.12, z, [[r, 0], [r * 1.08, 0.04], [r * 1.04, 0.12], [0, 0.12]], 8, OCT);
}

// ---------------------------------------------------------------- forge works
export function gear(K, r, n, th = 0.25, col = P.bronze) {
  metal(K, col);
  K.torus(0, 0, 0, r * 0.8, r * 0.11, n * 2, 6);
  for (let i = 0; i < n; i++) { const a = (i / n) * TAU; K.rbox(Math.cos(a) * r * 0.95, Math.sin(a) * r * 0.95, 0, r * 0.24, (r * 3) / n, th, 0, 0, a, { b: 0.02 }); }
  for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU; K.rbox(Math.cos(a) * r * 0.42, Math.sin(a) * r * 0.42, 0, r * 0.8, r * 0.14, th * 0.6, 0, 0, a, { b: 0.02 }); }
  metal(K, P.iron); K.rod([0, 0, -th], [0, 0, th], r * 0.22, r * 0.22, 12, { bottom: true });
  metal(K, P.gold); K.ball(0, 0, th, r * 0.12, r * 0.12, r * 0.08, 8, 5);
}
export function chain(K, a, b, drop = 0, link = 0.32) {
  const pts = sag(a, b, drop, 24), len = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) + drop;
  metal(K, P.ironDark);
  if (Q < 0.6) { K.tube(pts, link * 0.18, 4); return; }
  const n = Math.max(2, Math.round(len / (link * 0.8)));
  const at = (t) => { const f = t * 24, i = Math.min(23, Math.floor(f)), u = f - i; return pts[i].map((v, k) => v + (pts[i + 1][k] - v) * u); };
  for (let i = 0; i < n; i++) {
    const p = at((i + 0.5) / n), q = at((i + 0.6) / n);
    const dx = q[0] - p[0], dy = q[1] - p[1], dz = q[2] - p[2];
    K.push(p[0], p[1], p[2], Math.atan2(dx, dz), -Math.atan2(dy, Math.hypot(dx, dz)), i % 2 ? HP : 0);
    K.push(0, 0, 0, HP, 0, 0, [1.5, 1, 1]); K.torus(0, 0, 0, link * 0.36, link * 0.11, 8, 4); K.pop(); K.pop();
  }
}
export function pipe(K, pts, r = 0.18, col = P.copper) {
  const c = curve(pts, pts.length * 5);
  metal(K, col); K.tube(c, r, 8);
  metal(K, P.iron);
  for (let i = 2; i < c.length - 1; i += 5) { const a = c[i], b = c[i + 1]; const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...d) || 1; K.rod(a, [a[0] + (d[0] / l) * 0.14, a[1] + (d[1] / l) * 0.14, a[2] + (d[2] / l) * 0.14], r * 1.35, r * 1.35, 8, { bottom: true }); }
}
export function valve(K, x, y, z, r = 0.3, ry = 0) {
  K.push(x, y, z, ry); metal(K, P.red); K.torus(0, 0, 0, r, r * 0.14, 14, 5);
  for (let i = 0; i < 4; i++) K.rbox(0, 0, 0, r * 2, r * 0.14, r * 0.12, 0, 0, (i * Math.PI) / 4 * 2 + 0.4, { b: 0 });
  metal(K, P.gold); K.ball(0, 0, 0, r * 0.25, r * 0.25, r * 0.25, 8, 5); K.pop();
}
export function gauge(K, x, y, z, r = 0.2) {
  metal(K, P.gold); disc(K, x, y, z, r, 0.08, 14);
  surf(K, P.cream, KIND.plain); disc(K, x, y, z + 0.04, r * 0.78, 0.02, 14, 0);
  surf(K, P.red, KIND.plain); K.rbox(x + r * 0.15, y + r * 0.15, z + 0.06, r * 0.12, r * 0.6, 0.02, 0, 0, -0.8, { b: 0 });
}
export function anvil(K, s = 1) {
  K.push(0, 0, 0, 0, 0, 0, s);
  stone(K, P.basaltDark); K.lathe(0, 0, 0, [[0.6, 0, 0.7], [0.55, 0.5], [0.5, 0.55], [0, 0.55]], 8, OCT);
  metal(K, P.iron);
  K.extrude([[-0.5, 0.55], [0.5, 0.55], [0.45, 0.68], [0.22, 0.78], [0.22, 0.92], [0.55, 1.05], [0.6, 1.3], [-0.7, 1.3], [-0.7, 1.1], [-0.3, 0.95], [-0.22, 0.9], [-0.22, 0.78], [-0.45, 0.68]], -0.25, 0.25, { b: 0.04, smooth: 1.1 });
  K.rod([0.58, 1.2, 0], [1.15, 1.28, 0], 0.14, 0.02, 8);
  metal(K, P.steel); K.box(-0.05, 1.31, 0, 1.25, 0.04, 0.46, { b: 0.01 });
  glow(K, 0xff6a20, 0.8); K.rbox(-0.1, 1.37, 0, 0.8, 0.07, 0.14, 0, 0.3, 0, { b: 0.02 });
  // hammer
  K.push(-0.3, 1.38, 0.12, -0.5); surf(K, 0x7a4a30, KIND.plain); K.rod([0, 0, 0], [0, 0, 0.6], 0.035, 0.035, 6); metal(K, P.ironDark); K.box(0, 0.03, 0, 0.32, 0.16, 0.16); K.pop();
  K.pop();
}
export function ingots(K, n = 3) {
  for (let l = 0; l < n; l++) for (let i = 0; i < n - l; i++) {
    metal(K, K.vary(l === n - 1 ? P.gold : P.copper, 0.1));
    K.push((i - (n - l - 1) / 2) * 0.36, l * 0.18, 0, HP);
    K.extrude([[-0.45, 0], [0.45, 0], [0.38, 0.18], [-0.38, 0.18]], -0.15, 0.15, { b: 0.03 }); K.pop();
  }
}
/** Rack of smithing tools. */
export function toolRack(K) {
  metal(K, P.ironDark);
  for (const s of [-1, 1]) { K.box(s * 1, 0.8, 0, 0.12, 1.6, 0.12); K.box(s * 1, 0.05, 0, 0.2, 0.1, 0.7); }
  K.box(0, 1.5, 0, 2.2, 0.1, 0.1);
  for (let i = 0; i < 5; i++) {
    const x = -0.75 + i * 0.37;
    surf(K, 0x8a5a38, KIND.plain); K.rod([x, 1.45, 0.1], [x, 0.6 + (i % 2) * 0.2, 0.12], 0.03, 0.03, 5);
    metal(K, i % 2 ? P.steel : P.iron);
    if (i % 2) { K.rod([x - 0.06, 0.8, 0.12], [x + 0.05, 0.35, 0.12], 0.025, 0.02, 4); K.rod([x + 0.06, 0.8, 0.12], [x - 0.05, 0.35, 0.12], 0.025, 0.02, 4); }
    else K.box(x, 0.58, 0.12, 0.3, 0.16, 0.16);
  }
}
/** Tilted crucible on a gantry, pouring toward +Z. Returns the lip in local space. */
export function crucible(K) {
  metal(K, P.ironDark);
  for (const s of [-1, 1]) {
    K.beam([s * 1.5, -1.2, -0.9], [s * 1.5, 3.2, 0], 0.25, 0.25); K.beam([s * 1.5, -1.2, 0.9], [s * 1.5, 3.2, 0], 0.25, 0.25);
    K.box(s * 1.5, 1.0, 0, 0.18, 0.18, 1.3);
    metal(K, P.gold); K.rod([s * 1.0, 2.6, 0], [s * 1.7, 2.6, 0], 0.16, 0.16, 10, { bottom: true }); metal(K, P.ironDark);
  }
  K.box(0, 3.3, 0, 3.4, 0.3, 0.35);
  K.push(0, 2.5, 0, 0, 0.75);
  metal(K, P.iron); K.lathe(0, -0.9, 0, [[0, 0], [0.6, 0.05], [0.95, 0.5], [1.05, 1.3], [1.12, 1.4], [0.95, 1.42], [0.9, 1.2, 0.6]], seg(18, 12));
  metal(K, P.copper); K.lathe(0, -0.9, 0, [[0.99, 0.65], [1.05, 0.7], [1.07, 0.9], [1.02, 0.95]], seg(18, 12));
  lava(K); K.lathe(0, -0.9, 0, [[0.95, 1.3], [0, 1.3]], 16);
  K.pop();
  return [0, 2.5 + 0.5 * Math.cos(0.75) - 1.05 * Math.sin(0.75), 0.5 * Math.sin(0.75) + 1.05 * Math.cos(0.75)];
}
/** Domed brick smelter with a glowing mouth facing +Z. Returns the chimney top. */
export function smelter(K, s = 1) {
  K.push(0, 0, 0, 0, 0, 0, s);
  const n = seg(18, 12);
  stone(K, P.basaltDark); K.lathe(0, -1.2, 0, [[2.0, 0, 0.7], [1.9, 1.5], [1.8, 1.6], [0, 1.6]], 8, OCT);
  surf(K, 0x9a5a48, KIND.brick); K.lathe(0, 0.4, 0, [[1.6, 0, 0.8], [1.6, 1.4], [1.35, 2.3], [0.8, 3.0], [0.55, 3.3], [0.5, 6.5]], n);
  metal(K, P.iron); for (const [r, y] of [[1.62, 0.7], [1.62, 1.75], [1.2, 2.95], [0.56, 4.4], [0.54, 5.8]]) K.lathe(0, y, 0, [[r - 0.05, 0], [r + 0.06, 0.03], [r + 0.06, 0.17], [r - 0.05, 0.2]], n);
  K.lathe(0, 6.8, 0, [[0.5, 0], [0.7, 0.15], [0.7, 0.35], [0.45, 0.35]], n);
  lava(K); K.lathe(0, 7.1, 0, [[0.46, 0], [0, 0]], 10);
  metal(K, P.ironDark); K.push(0, 0.55, 0); K.extrude(archPts(1.5, 1.5), 1.2, 1.68, { b: 0.06 }); K.pop();
  lava(K); K.push(0, 0.7, 0); K.extrude(archPts(1.1, 1.2), 1.6, 1.7, { b: 0, back: false }); K.pop();
  metal(K, P.ironDark); for (const x of [-0.3, 0, 0.3]) K.box(x, 1.25, 1.73, 0.07, 1.1, 0.06, { b: 0 });
  gauge(K, 0.95, 1.9, 1.32, 0.22);
  const top = K.world(0, 7.1, 0), mouth = K.world(0, 1.2, 2.0);
  K.pop();
  return { top, mouth };
}
/** Guardian statue of the gym: a squat horned drake on a plinth. */
export function statue(K) {
  stone(K, P.basaltDark); K.box(0, 0.15, 0, 1.5, 0.3, 1.5, { b: 0.05 });
  stone(K, P.basaltLight); K.box(0, 0.7, 0, 1.2, 0.8, 1.2, { b: 0.05, ao: 0.2 });
  metal(K, P.gold); K.box(0, 0.72, 0.61, 0.8, 0.36, 0.04, { b: 0.01 });
  stone(K, P.basalt); K.box(0, 1.18, 0, 1.4, 0.16, 1.4, { b: 0.04 });
  K.push(0, 1.26, 0);
  const c = P.ash;
  stone(K, c); K.ball(0, 0.55, -0.05, 0.45, 0.58, 0.42, 12, 9);
  for (const s of [-1, 1]) { K.ball(s * 0.3, 0.2, 0.1, 0.2, 0.24, 0.3, 8, 6); K.ball(s * 0.3, 0.08, 0.32, 0.15, 0.1, 0.18, 8, 5); }
  K.ball(0, 1.25, 0.08, 0.32, 0.3, 0.32, 12, 8); K.ball(0, 1.18, 0.36, 0.2, 0.15, 0.22, 10, 6);
  K.tube(curve([[0, 0.3, -0.35], [0.3, 0.12, -0.6], [0.6, 0.1, -0.3], [0.62, 0.25, 0.1]], 8), (t) => 0.16 * (1 - t * 0.7), 6);
  for (const s of [-1, 1]) {
    K.tube(curve([[s * 0.35, 0.85, 0.1], [s * 0.42, 0.6, 0.35], [s * 0.18, 0.62, 0.5]], 6), 0.1, 6);
    K.push(s * 0.3, 0.9, -0.3, s * 0.5);
    K.extrude([[0, 0], [0.75, 0.75], [0.8, 0.2], [0.6, 0.25], [0.55, -0.1], [0.35, 0], [0.2, -0.3]].map(([a, b]) => [a * s, b]), -0.04, 0.04, { b: 0.02 }); K.pop();
  }
  metal(K, P.gold); for (const s of [-1, 1]) K.tube(curve([[s * 0.15, 1.45, 0], [s * 0.28, 1.7, -0.15], [s * 0.25, 1.9, -0.35]], 6), (t) => 0.08 * (1 - t * 0.9), 6);
  glow(K, 0xffa030, 0.8); for (const s of [-1, 1]) K.ball(s * 0.15, 1.32, 0.35, 0.05, 0.04, 0.03, 6, 4);
  surf(K, 0xff5020, KIND.crystal); K.ball(0, 0.68, 0.52, 0.16, 0.16, 0.16, 10, 8);
  K.pop();
}
export function emberCrystals(K, x, y, z, s, n = 5) { crystals(K, x, y, z, s, K.pick([0xb8401c, 0xc86020, 0xa83020]), n); }
export function rubble(K, x, y, z, r, n = 5) { for (let i = 0; i < Math.ceil(n * Q); i++) { const a = K.R() * TAU, d = r * K.rnd(0.3, 1); boulder(K, x + Math.cos(a) * d, y, z + Math.sin(a) * d, K.rnd(0.12, 0.3), K.rnd(0.15, 0.35), K.pick(ROCKS)); } }

// ---------------------------------------------------------------- quiz machine
export const SCREEN = { y: 1.62, z: 0.2, w: 0.92, h: 0.66, tilt: 0.32 };
export const MARK_Y = 3.05;

/** Retro quiz cabinet facing +Z on a 1.4 x 1.0 footprint. L collects status lamps. */
export function quizMachine(K, L, i) {
  const lamp = (beacon = 0, ph = 0) => { L.phase = i; L.fx = beacon; L.sway = ph; };
  metal(K, P.ironDark); K.box(0, 0.08, 0, 1.4, 0.16, 1.0, { b: 0.04 });
  // cabinet body
  surf(K, P.cream, KIND.plain);
  profile(K, [[-0.45, 0.14], [0.36, 0.14], [0.36, 0.85], [0.52, 0.98], [0.52, 1.1], [0.3, 1.24], [0.06, 2.0], [0.22, 2.08], [0.22, 2.4], [-0.45, 2.4]], 1.16, 0, 0.04);
  surf(K, P.red, KIND.plain);
  for (const s of [-1, 1]) profile(K, [[-0.5, 0.1], [0.42, 0.1], [0.42, 0.84], [0.58, 0.97], [0.58, 1.13], [0.36, 1.28], [0.13, 1.98], [0.28, 2.06], [0.28, 2.46], [-0.5, 2.46]], 0.12, s * 0.63, 0.03);
  metal(K, P.gold);
  for (const s of [-1, 1]) { K.box(s * 0.7, 0.5, -0.05, 0.03, 0.08, 0.8, { b: 0 }); K.push(s * 0.7, 1.5, -0.2, s * HP); flameBadge(K, 0, 0, 0.02, 0.24, { lit: 0.6 }); K.pop(); metal(K, P.gold); }
  // lower front: coin door and vents
  surf(K, P.redDark, KIND.plain); K.box(0, 0.52, 0.37, 0.8, 0.52, 0.04, { b: 0.015 });
  metal(K, P.gold); K.box(-0.18, 0.58, 0.4, 0.2, 0.26, 0.03, { b: 0.01 });
  glow(K, 0xffa040, 0.6); K.box(-0.18, 0.6, 0.42, 0.03, 0.1, 0.02, { b: 0 });
  metal(K, P.ironDark); for (let k = 0; k < 4; k++) K.box(0.18, 0.4 + k * 0.08, 0.4, 0.3, 0.035, 0.02, { b: 0 });
  // control deck
  K.push(0, 1.17, 0.41, 0, 0.56);
  surf(K, P.obsidian, KIND.plain); K.box(0, 0.01, 0, 1.08, 0.03, 0.26, { b: 0.01 });
  for (const [x, c] of [[-0.28, 0x40e070], [0.28, 0xff4030]]) {
    metal(K, P.gold); K.cyl(x, 0.02, 0, 0.11, 0.1, 0.03, 12);
    glow(K, c, 0.55); K.lathe(x, 0.05, 0, [[0.085, 0], [0.085, 0.03], [0.05, 0.06], [0, 0.065]], 12);
  }
  metal(K, P.steel); K.rod([0, 0.02, 0], [0, 0.16, 0], 0.015, 0.015, 5); surf(K, P.gold, KIND.plain); K.ball(0, 0.18, 0, 0.045, 0.045, 0.045, 8, 6);
  K.pop();
  // screen bezel
  K.push(0, SCREEN.y, SCREEN.z, 0, -SCREEN.tilt);
  surf(K, P.obsidian, KIND.plain); K.extrude(roundRect(1.1, 0.84, 0.08), -0.12, -0.005, { b: 0.02 });
  metal(K, P.gold);
  for (const s of [-1, 1]) { K.box(s * 0.5, 0, 0.01, 0.06, 0.78, 0.05, { b: 0.015 }); K.box(0, s * 0.37, 0.01, 1.06, 0.06, 0.05, { b: 0.015 }); }
  K.pop();
  // marquee with chasing bulbs
  surf(K, P.redDark, KIND.plain); K.box(0, 2.24, 0.23, 1.1, 0.28, 0.04, { b: 0.01 });
  for (let k = 0; k < 7; k++) { lamp(0, k / 7); L.pushM(K.M); L.ball(-0.45 + k * 0.15, 2.24, 0.26, 0.045, 0.045, 0.03, 8, 5); L.pop(); }
  lamp(0, 0.5); L.pushM(K.M); L.box(0, 0.2, 0.38, 1.0, 0.05, 0.04, { b: 0 }); L.pop();
  // exhaust stacks and the crown that carries the question mark
  for (const s of [-1, 1]) {
    metal(K, P.copper); K.cyl(s * 0.42, 2.4, -0.25, 0.08, 0.08, 0.3, 8);
    metal(K, P.ironDark); K.cyl(s * 0.42, 2.68, -0.25, 0.11, 0.12, 0.07, 8);
  }
  metal(K, P.gold); K.lathe(0, 2.4, -0.1, [[0.3, 0], [0.3, 0.06], [0.12, 0.12], [0.06, 0.25], [0, 0.25]], 12);
  // dark roundel behind the question mark
  K.push(0, MARK_Y, -0.1, 0, -0.25);
  surf(K, P.obsidian, KIND.plain); disc(K, 0, 0, -0.06, 0.56, 0.08, 24);
  metal(K, P.gold); K.torus(0, 0, -0.04, 0.57, 0.05, 28, 5);
  L.pushM(K.M); L.push(0, 0, 0.03, 0, 0, 0, 1.15); questionMark(L, i); L.pop(); L.pop();
  K.pop();
}
/** Glowing question mark on the roundel. */
function questionMark(L, i) {
  L.phase = i; L.fx = 2; L.sway = 0.2;
  const pts = [];
  for (let k = 0; k <= 14; k++) { const a = Math.PI * 1.02 - (k / 14) * Math.PI * 1.42; pts.push([Math.cos(a) * 0.17, 0.15 + Math.sin(a) * 0.17, 0]); }
  pts.push([0, -0.08, 0], [0, -0.15, 0]);
  L.tube(curve(pts, 28), 0.055, 8, { cap: true });
  L.ball(0, -0.32, 0, 0.07, 0.07, 0.06, 10, 8);
}

// ---------------------------------------------------------------- furnace door
export const DOOR_W = 3.9, DOOR_H = 2.3;

/** Jambs either side of a doorway, centred on the origin. */
export function doorFrame(K, L, i, grand = false) {
  for (const s of [-1, 1]) {
    const x = s * 2.5;
    stone(K, P.basaltDark); K.box(x, (LAVA_Y - 0.3 + 0.4) / 2, 0, 1.1, 0.7 - LAVA_Y, 1.5, { b: 0.06 });
    surf(K, P.brick, KIND.brick); K.box(x, 1.2, 0, 0.9, 1.7, 1.1, { b: 0.05, ao: 0.25 });
    metal(K, P.ironDark); K.box(x - s * 0.47, 1.15, 0, 0.14, 2.3, 0.7, { b: 0.02 });
    for (const y of [0.75, 1.75]) K.box(x, y, 0, 0.98, 0.14, 1.18, { b: 0.02 });
    stone(K, P.basaltLight); K.box(x, 2.15, 0, 1.15, 0.24, 1.35, { b: 0.05 });
    metal(K, P.gold); K.box(x, 2.0, 0, 0.96, 0.06, 1.16, { b: 0 });
    // rivets and a status slit
    metal(K, P.steel); for (const y of [0.75, 1.75]) for (const o of [-0.3, 0, 0.3]) K.ball(x + o, y, 0.6, 0.04, 0.04, 0.03, 6, 4);
    surf(K, P.obsidian, KIND.plain); K.box(x, 1.25, 0.56, 0.4, 0.7, 0.04, { b: 0.01 });
    L.pushM(K.M); L.phase = i; L.fx = 0;
    for (let k = 0; k <= i; k++) { L.sway = k * 0.25; L.box(x, 1.02 + k * 0.15 + (3 - i) * 0.075, 0.585, 0.26, 0.08, 0.03, { b: 0 }); }
    // alarm beacon
    metal(K, P.iron); K.cyl(x, 2.27, 0, 0.3, 0.26, 0.12, 10);
    L.fx = 1; L.sway = 0; L.lathe(x, 2.39, 0, [[0.22, 0], [0.22, 0.16], [0.16, 0.28], [0, 0.32]], 12); L.pop();
    metal(K, P.gold); hring(K, x, 2.42, 0, 0.25, 0.03, 12, 4);
    for (let k = 0; k < 4; k++) { const a = k * HP + 0.78; K.rod([x + Math.cos(a) * 0.25, 2.4, Math.sin(a) * 0.25], [x + Math.cos(a) * 0.1, 2.74, Math.sin(a) * 0.1], 0.02, 0.02, 4); }
    if (grand) { metal(K, P.gold); K.box(x, 2.3, 0, 0.9, 0.08, 1.0, { b: 0.02 }); }
  }
  // threshold plate
  metal(K, P.ironDark); K.box(0, 0.012, 0, DOOR_W + 0.2, 0.024, 0.6, { b: 0 });
  metal(K, P.bronze); for (const s of [-1, 1]) K.box(0, 0.02, s * 0.3, DOOR_W + 0.2, 0.03, 0.08, { b: 0 });
}

/** One leaf of the double door. The hinge is at the origin and the leaf reaches toward `dir` (+1 or -1). */
export function doorLeaf(K, dir, grand = false) {
  const w = DOOR_W / 2, h = DOOR_H, X = (v) => v * dir;
  metal(K, 0x3c3a48);
  K.extrude([[0, 0.04], [w - 0.02, 0.04], [w - 0.02, h], [0.55, h], [0, h - 0.4]].map(([a, b]) => [X(a), b]), -0.18, 0.18, { b: 0.05, smooth: 1.1 });
  for (const f of [1, -1]) {
    K.push(0, 0, 0, f > 0 ? 0 : Math.PI);
    const x = (v) => v * dir * f;
    // firebox window behind bars
    K.push(x(0.72), 0.55, 0);
    metal(K, P.ironDark); K.extrude(archPts(0.85, 1.25, 0.42), 0.16, 0.23, { b: 0.03, back: false });
    lava(K); K.push(0, 0.1, 0); K.extrude(archPts(0.64, 1.04, 0.32), 0.21, 0.24, { b: 0, back: false }); K.pop();
    metal(K, P.ironDark);
    for (const o of [-0.17, 0, 0.17]) K.box(o, 0.6, 0.27, 0.06, 1.0, 0.06, { b: 0 });
    K.box(0, 0.6, 0.27, 0.7, 0.06, 0.06, { b: 0 });
    K.pop();
    // straps and rivets
    metal(K, grand ? P.gold : P.bronze);
    K.box(x(w / 2), 0.3, 0.21, w - 0.1, 0.2, 0.08, { b: 0.02 }); K.box(x(w / 2 + 0.2), h - 0.2, 0.21, w - 0.5, 0.16, 0.08, { b: 0.02 });
    K.box(x(0.14), 1.0, 0.21, 0.16, 1.8, 0.08, { b: 0.02 }); K.box(x(w - 0.12), h / 2, 0.21, 0.14, h - 0.2, 0.08, { b: 0.02 });
    metal(K, P.steel); for (let k = 0; k < 5; k++) K.ball(x(0.25 + k * 0.36), 0.3, 0.26, 0.045, 0.045, 0.03, 6, 4);
    // half of the lock boss
    const half = (r) => Array.from({ length: 13 }, (_, k) => { const a = -HP + (k / 12) * Math.PI; return [x(w - 0.02 - Math.cos(a) * r), 1.2 + Math.sin(a) * r]; });
    metal(K, P.ironDark); K.extrude(half(0.66), 0.18, 0.27, { b: 0.02, back: false });
    glow(K, 0xff6a20, 0.6); K.tube(half(0.6).map(([a, b]) => [a, b, 0.28]), 0.035, 4);
    K.pop();
  }
  metal(K, P.ironDark); for (const y of [0.5, 1.6]) K.cyl(0, y - 0.2, 0, 0.16, 0.16, 0.4, 8, { bottom: true });
  metal(K, P.gold); for (let k = 0; k < 4; k++) K.cyl(X(0.7 + k * 0.36), h - 0.02, 0, 0.1, 0.01, 0.22, 4, { b: 0 });
}
/** Locking wheel across the seam of the two leaves. */
export function doorWheel(K) {
  metal(K, P.gold); K.torus(0, 0, 0, 0.42, 0.065, 24, 6);
  for (let k = 0; k < 6; k++) { const a = (k / 6) * TAU; K.rod([0, 0, 0], [Math.cos(a) * 0.56, Math.sin(a) * 0.56, 0], 0.04, 0.04, 6); K.ball(Math.cos(a) * 0.58, Math.sin(a) * 0.58, 0, 0.07, 0.07, 0.07, 6, 4); }
  metal(K, P.red); disc(K, 0, 0, 0.02, 0.2, 0.14, 14, 0.03);
  flameBadge(K, 0, -0.01, 0.11, 0.15, { lit: 0.7 });
}
