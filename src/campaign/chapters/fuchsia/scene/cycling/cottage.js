import { PAL, FLOWERS, bush, pot, wall, hole, windowUnit, roundWindow, door, gableRoof, gableFill, coneRoof, lantern, chimney, wallLantern } from '../../../../../hd/town/parts.js';
import { barrel, bench, mailbox, picketFence } from '../../../../../hd/town/props.js';
import { FX, HP, TAU, LOW, c, paint, gloss, wood, curve, mix, archPts, chamferRect } from './kit.js';

// Featherlight Cottage: a bird keeper's house with birdhouses, perches and a dovecote.

const WALL = 0xfbf0d8, TIMBER = 0x8a5c3c, WHITE = 0xfffaf0, GOLD = 0xf2b84a, CORAL = 0xee7a5a, SKY = 0x7ab4e8;
const STONES = [0xcfc2ac, 0xc2b6a4, 0xd8ccb4];
const BIRDS = [[0xc8945a, 0xf4e2c0, 0x8a5a3a], [0x5a9ae0, 0xf8f0e0, 0x3a6ab8], [0xe86a4a, 0xf8d8a0, 0xa8402e], [0xf4c840, 0xfff4d0, 0xd88a2a], [0x7ac08a, 0xf4f4d8, 0x4a9a6a]];
const DOVE = [0xfaf8f4, 0xffffff, 0xd8dce8];

/** Plump little bird standing on (x, y, z), facing ry. */
export function bird(K, x, y, z, ry = 0, pal = BIRDS[0], s = 1) {
  const [body, belly, wing] = pal;
  K.push(x, y, z, ry, 0, 0, s);
  K.mat(body); K.ball(0, 0.13, 0, 0.1, 0.1, 0.14, 8, 6); K.ball(0, 0.24, 0.08, 0.085, 0.085, 0.085, 8, 6);
  K.col(belly); K.ball(0, 0.11, 0.05, 0.085, 0.08, 0.1, 6, 4);
  K.col(wing); for (const q of [-1, 1]) K.ball(q * 0.09, 0.14, -0.03, 0.03, 0.065, 0.11, 6, 4);
  K.rbox(0, 0.13, -0.18, 0.1, 0.02, 0.16, -0.3, 0, 0, { b: 0 });
  K.col(0xf0a030); K.rod([0, 0.24, 0.15], [0, 0.23, 0.22], 0.025, 0.004, 5);
  if (!LOW) { K.col(0x20202a); for (const q of [-1, 1]) K.ball(q * 0.06, 0.26, 0.13, 0.014, 0.016, 0.014, 4, 3); }
  K.pop();
}
export const birdPal = (i) => BIRDS[i % BIRDS.length];

/** Bird that bobs and turns now and then. */
export function liveBird(C, x, y, z, ry, pal, s = 1.2) {
  C.spin(x, y, z, [1, 0, 0], 2.2 + C.K.R() * 1.5, (S) => bird(S, 0, 0, 0, 0, pal, s), 0.18, ry);
}

/** Birdhouse standing on y = 0, hole toward +Z. */
export function birdhouse(K, col = SKY, roof = CORAL, s = 1) {
  K.push(0, 0, 0, 0, 0, 0, s);
  K.mat(col, 'wood'); K.extrude([[-0.22, 0], [0.22, 0], [0.22, 0.36], [0, 0.56], [-0.22, 0.36]], -0.2, 0.2, { b: 0.02 });
  K.mat(roof, 'wood'); for (const q of [-1, 1]) K.rbox(q * 0.16, 0.47, 0.02, 0.46, 0.05, 0.56, 0, 0, -q * 0.74, { b: 0.015 });
  K.mat(0x2a2028); c.disc(K, 0, 0.27, 0.2, 0.08, 0.01, 10, 0);
  K.mat(WHITE, 'wood'); K.torus(0, 0.27, 0.21, 0.09, 0.018, 10, 4);
  K.mat(TIMBER, 'wood'); K.rod([0, 0.12, 0.2], [0, 0.12, 0.34], 0.018, 0.018, 5);
  K.box(0, -0.02, 0, 0.52, 0.05, 0.48, { b: 0.01 });
  K.pop();
}

export function birdhousePost(C, h = 1.8, i = 0) {
  const { K } = C, cols = [[SKY, CORAL], [0xf8d878, 0x4a7ab8], [0xa8d8a0, CORAL], [0xf8b0b8, 0x5a8a6a]][i % 4];
  wood(K, TIMBER); K.box(0, h / 2 - 0.2, 0, 0.12, h + 0.4, 0.12, { ao: 0.3 });
  K.push(0, h, 0); birdhouse(K, cols[0], cols[1], 1.3); K.pop();
  if (i % 2 === 0) liveBird(C, 0, h + 0.76, 0, 0.5, birdPal(i + 1), 1.1);
}

/** T-shaped perch. */
export function perch(C, h = 1.7, w = 1.3, n = 2, seed = 0) {
  const { K } = C;
  K.mat(0x8a6448, 'wood'); K.cyl(0, -0.3, 0, 0.07, 0.055, h + 0.3, 7);
  K.rod([-w / 2, h, 0], [w / 2, h, 0], 0.04, 0.04, 6, { bottom: true });
  K.rod([-w * 0.3, h * 0.68, 0], [w * 0.3, h * 0.68, 0], 0.03, 0.03, 5, { bottom: true });
  K.mat(PAL.rope, 'rope'); K.cyl(0, h - 0.15, 0, 0.075, 0.075, 0.12, 7, { top: false });
  gloss(K, 0xd8a040); for (const q of [-1, 1]) K.lathe(q * w * 0.3, h * 0.68 - 0.02, 0.08, [[0.05, 0], [0.1, 0.1], [0, 0.08]], 8);
  for (let i = 0; i < n; i++) liveBird(C, (i - (n - 1) / 2) * 0.5, h + 0.03, 0, (i - 0.5) * 0.9 + seed, birdPal(i + seed), 1.3);
}

/** Branching roost for larger birds. */
export function roost(C, h = 3.2) {
  const { K } = C;
  K.mat(0x86603f, 'wood');
  K.tube(curve([[0, -0.4, 0], [0.08, h * 0.4, 0], [-0.06, h * 0.75, 0.05], [0.05, h, 0]], 6), (t) => 0.16 - t * 0.08, 7);
  const arms = [[1.3, h * 0.72, 0.3], [-1.2, h * 0.86, -0.2], [0.3, h * 0.6, 1.0], [-0.5, h * 0.55, -0.9]];
  arms.forEach(([x, y, z], i) => {
    K.mat(0x86603f, 'wood');
    K.tube(curve([[0, y - 0.6, 0], [x * 0.4, y - 0.15, z * 0.4], [x, y, z]], 5), (t) => 0.08 - t * 0.04, 6, { cap: true });
    if (i < 3) liveBird(C, x * 0.85, y, z * 0.85, i * 2, birdPal(i * 2), 1.6);
  });
  // nest on top
  K.mat(0xa8845a, 'thatch'); K.lathe(0.05, h - 0.1, 0, [[0.15, 0, 0.7], [0.45, 0.15], [0.5, 0.3], [0.4, 0.32], [0.3, 0.18, 0.5], [0, 0.15, 0.5]], 12);
  K.mat(0xcfe8f0, 'plain', FX.gloss); for (let i = 0; i < 3; i++) K.ball(0.05 + Math.cos(i * 2.1) * 0.12, h + 0.14, Math.sin(i * 2.1) * 0.12, 0.09, 0.12, 0.09, 8, 5);
}

export function birdBath(C) {
  const { K } = C;
  K.mat(STONES[0], 'stone'); K.lathe(0, -0.2, 0, [[0.45, 0, 0.7], [0.42, 0.35], [0.18, 0.5], [0.13, 1.0], [0.32, 1.1], [0.7, 1.25], [0.72, 1.33], [0.64, 1.33], [0.58, 1.24]], 16);
  c.pool(K, c.polyPts(0.62, 16), 1.09, 0x4ab8d8);
  liveBird(C, 0.66, 1.12, 0, -1.2, BIRDS[1], 1.2); liveBird(C, -0.4, 1.12, 0.52, 2.4, BIRDS[2], 1.1);
}

/** Hanging seed feeder below (x, y, z). */
function feeder(C, x, y, z, drop = 0.6) {
  C.spin(x, y, z, [1, 0, 0], 1.8, (S) => {
    S.mat(PAL.rope, 'rope'); S.rod([0, 0, 0], [0, -drop, 0], 0.012, 0.012, 3);
    paint(S, CORAL); S.lathe(0, -drop - 0.15, 0, [[0, 0], [0.2, 0], [0.02, 0.16]], 8);
    S.mat(0xd8b878, 'plain'); S.cyl(0, -drop - 0.5, 0, 0.08, 0.08, 0.36, 8);
    paint(S, CORAL); S.cyl(0, -drop - 0.54, 0, 0.2, 0.2, 0.04, 10, { bottom: true });
    bird(S, 0.15, -drop - 0.5, 0, -HP, BIRDS[3], 0.8);
  }, 0.12);
}

/** Feather outline in the XY plane. */
const feather = (L, w) => { const o = []; for (let i = 0; i <= 8; i++) { const t = i / 8; o.push([Math.sin(t * Math.PI) ** 0.7 * w + t * t * w * 0.6, t * L]); } for (let i = 7; i > 0; i--) { const t = i / 8; o.push([-1 * Math.sin(t * Math.PI) ** 0.7 * w * 0.7 + t * t * w * 0.6, t * L]); } return o; };

/** Round dovecote tower. */
function dovecote(C, x, z, r, H, roof) {
  const { K } = C, n = 16;
  K.mat(STONES[1], 'masonry'); K.lathe(x, -1, z, [[r + 0.2, 0, 0.7], [r + 0.12, 2.4], [r, 2.6]], n);
  K.mat(WALL, 'plaster'); K.lathe(x, 1.5, z, [[r, 0, 0.85], [r - 0.05, (H - 1.5) * 0.5], [r - 0.1, H - 1.5, 0.85]], n, { crease: 0 });
  K.mat(STONES[2], 'stone'); K.lathe(x, 1.55, z, [[r + 0.05, 0], [r + 0.16, 0.06], [r + 0.16, 0.18], [r, 0.22]], n);
  // tiers of nesting holes with landing ledges
  const tiers = [H - 2.5, H - 1.6, H - 0.7];
  tiers.forEach((y, t) => {
    K.mat(WHITE, 'wood'); K.lathe(x, y - 0.12, z, [[r - 0.12, 0, 0.7], [r + 0.32, 0.04], [r + 0.32, 0.12], [r - 0.12, 0.12]], n);
    const m = 10;
    for (let i = 0; i < m; i++) {
      const a = ((i + (t % 2) * 0.5) / m) * TAU;
      K.push(x, y, z, a); K.push(0, 0, r - 0.1);
      K.mat(roof.col, 'wood'); K.extrude(archPts(0.42, 0.56, 0.21, 6), -0.05, 0.06, { b: 0.015, back: false });
      K.mat(0x2e2834); K.extrude(archPts(0.28, 0.44, 0.14, 6), 0.04, 0.075, { b: 0, back: false });
      K.pop(); K.pop();
      if ((i * 3 + t * 5) % 7 === 0) liveBird(C, x + Math.sin(a) * (r + 0.16), y, z + Math.cos(a) * (r + 0.16), a + 0.4, DOVE, 1.3);
    }
  });
  K.mat(TIMBER, 'wood'); K.lathe(x, H - 0.1, z, [[r - 0.1, 0], [r + 0.05, 0], [r + 0.05, 0.2], [r, 0.2]], n);
  coneRoof(K, x, H + 0.05, z, r + 0.65, 3.0, { col: roof.col, alt: roof.alt, flare: 0.6, tw: 0.5, step: 0.4, lite: true, under: TIMBER, seg: 16 });
  // little cupola
  const top = H + 2.3;
  K.mat(WHITE, 'wood'); K.cyl(x, top, z, 0.42, 0.42, 0.9, 8);
  K.mat(0x2e2834); for (let i = 0; i < 4; i++) { K.push(x, top + 0.35, z, i * HP + 0.4); K.extrude(archPts(0.2, 0.36, 0.1, 5), 0.36, 0.44, { b: 0, back: false }); K.pop(); }
  paint(K, GOLD); K.lathe(x, top + 0.85, z, [[0, 0], [0.65, 0], [0.3, 0.4], [0.05, 1.0], [0, 1.05]], 10);
  gloss(K, PAL.brass); K.rod([x, top + 1.8, z], [x, top + 3.0, z], 0.03, 0.02, 5);
  // weathervane bird
  C.spin(x, top + 2.9, z, [0, 1, 0], 0.5, (S) => {
    gloss(S, PAL.brass); S.rod([-0.7, 0, 0], [0.7, 0, 0], 0.025, 0.025, 4);
    S.extrude([[0.7, 0.12], [0.95, 0], [0.7, -0.12]], -0.02, 0.02, { b: 0 });
    S.extrude([[-0.9, 0.18], [-0.6, 0], [-0.9, -0.18]], -0.02, 0.02, { b: 0 });
    S.extrude([[-0.5, 0.25], [-0.2, 0.3], [0.1, 0.42], [0.3, 0.5], [0.45, 0.42], [0.3, 0.36], [0.15, 0.15], [-0.15, 0.12]], -0.03, 0.03, { b: 0.01 });
    S.extrude([[-0.15, 0.3], [-0.35, 0.85], [0.0, 0.7], [0.12, 0.4]], -0.02, 0.02, { b: 0 });
  }, 0.6);
  // lower windows and a small door
  for (const a of [0.3, 1.5, 2.7]) { K.push(x, 0, z, a); K.push(0, 0, r - 0.06); roundWindow(K, 0, 2.9, 0.32, { trim: WHITE, frame: TIMBER, lit: a < 1 }); K.pop(); K.pop(); }
  K.push(x, 0, z, -0.5); K.push(0, 0, r + 0.05);
  K.mat(TIMBER, 'wood'); K.extrude(archPts(1.2, 2.0, 0.6), -0.3, 0.12, { b: 0.03, back: false });
  K.mat(roof.col, 'planks'); K.extrude(archPts(0.95, 1.85, 0.47), 0.05, 0.16, { b: 0.02, back: false, swap: true });
  gloss(K, PAL.brass); K.ball(0.28, 0.95, 0.2, 0.05, 0.05, 0.05, 6, 4);
  K.pop(); K.pop();
  return top + 3;
}

export function flyhouse(C, b) {
  const { K } = C, hw = b.w / 2, hd = b.d / 2, F0 = 0.6, H = 3.6;
  const blue = b.roof ?? 0x4a7ab8, alt = mix(blue, 0x9ac8f0, 0.3);
  const roof = { col: blue, alt, trim: TIMBER, barge: WHITE, under: 0xb88a5c, round: 0.9, arch: 0.05, tw: 0.5, step: 0.4, thick: 0.26, flare: 0.55, ridge: CORAL };
  c.plinth(K, hw, hd, F0, { gap: 0.95, cols: STONES, col: STONES[0] });
  c.posts(K, hw, hd, F0, H, TIMBER);
  const W = (h, o) => windowUnit(K, h.x, h.y, h.w, h.h, { trim: WHITE, shutter: blue, sw: 0.4, curtain: 0xf8dca0, boxCol: CORAL, ...o });
  c.allSides(K, hw, hd, (w, i) => {
    const D = hole(0, 1.35, 1.5, 2.5);
    const ws = i === 0 ? [hole(-2.75, 2.1, 1.25, 1.35), hole(2.75, 2.1, 1.25, 1.35)] : i === 2 ? [hole(-2, 2.1, 1.2, 1.3), hole(2, 2.1, 1.2, 1.3)] : [hole(i === 1 ? 1.3 : -1.2, 2.1, 1.2, 1.3)];
    K.mat(WALL, 'plaster'); wall(K, -w, w, 0, H, i === 0 ? [D, ...ws] : ws);
    if (i === 0) door(K, 0, 0.1, 1.5, 2.5, { col: GOLD, frame: TIMBER, wall: WALL, rise: 0.65 });
    ws.forEach((h, k) => W(h, { lit: (i + k) % 2 === 0, flowers: i === 0 ? FLOWERS[k ? 1 : 3] : i === 3 ? FLOWERS[0] : null }));
    c.timberFrame(K, w, F0, H, TIMBER, i === 0 ? [-1.35, 1.35] : [0], i === 0 ? 0.95 : 0);
    K.mat(TIMBER, 'wood');
    for (const s of [-1, 1]) c.brace(K, s * (w - 0.15), H - 1.0, s * (w - 0.9), H - 0.2);
  });
  const R = gableRoof(K, { hl: hw, hd, y: H, rise: 3.5, over: 0.85, gover: 0.65, sagY: 0.22, ...roof });
  for (const i of [1, 3]) c.facade(K, i, hw, hd, () => {
    K.mat(WALL, 'plaster'); gableFill(K, R, hd, H, hw);
    K.mat(TIMBER, 'wood'); K.box(0, H + 0.05, 0.08, hd * 2 + 0.2, 0.26, 0.22);
    for (const s of [-1, 1]) K.box(s * 1.0, H + 1.0, 0.06, 0.18, 2.0, 0.16);
    roundWindow(K, 0, H + 1.15, 0.55, { trim: WHITE, frame: TIMBER, lit: true, spokes: true });
    K.push(0, H + 2.0, 0.2); birdhouse(K, CORAL, GOLD, 1.0); K.pop();
  });

  // tall front gable over the door, shaped like a birdhouse
  const gw = 1.75, dep = 1.3, gy = 3.5;
  K.push(0, 0, hd + dep);
  const R2 = c.gableZ(K, { hl: 2, hd: gw, y: gy, rise: 3.3, over: 0.5, x0: -0.55, x1: dep + hd, barge1: false, rafters: false, sagY: 0, ...roof, rr: 0.18 });
  K.mat(0xcfe4f4, 'boards'); gableFill(K, R2, gw, gy, 0);
  for (const s of [-1, 1]) {
    K.mat(0xcfe4f4, 'boards'); K.face([[s * gw, gy - 0.15, 0], [s * gw, gy - 0.15, -dep - 0.6], [s * gw, gy + 0.1, -dep - 0.6], [s * gw, gy + 0.1, 0]], [s, 0, 0]);
    K.mat(WHITE, 'wood'); K.box(s * gw, gy / 2, 0, 0.22, gy + 0.4, 0.22, { ao: 0.2 });
    K.box(s * gw, gy - 0.1, -dep / 2 - 0.3, 0.2, 0.26, dep + 1.0);
    K.sweep(curve([[s * gw, gy - 1.0, 0], [s * (gw - 0.15), gy - 0.5, 0], [s * (gw - 0.7), gy - 0.2, 0]], 5), chamferRect(0.12, 0.12, 0.03), { up: [0, 0, 1] });
    K.mat(STONES[0], 'stone'); K.box(s * gw, 0.2, 0, 0.4, 0.5, 0.4, { b: 0.05 });
    C.circ(s * gw, hd + dep, 0.18);
  }
  K.mat(WHITE, 'wood'); K.box(0, gy - 0.1, 0, gw * 2 + 0.4, 0.28, 0.24);
  K.mat(0xb88a5c, 'planks'); K.box(0, gy, -dep / 2, gw * 2, 0.06, dep, { b: 0 });
  // big round loft opening with a perch
  K.mat(0x3a2c30); c.disc(K, 0, gy + 1.25, 0.0, 0.5, 0.03, 18, 0);
  K.mat(GOLD, 'wood'); K.torus(0, gy + 1.25, 0.06, 0.54, 0.1, 20, 6);
  K.mat(TIMBER, 'wood'); K.rod([0, gy + 0.55, 0], [0, gy + 0.55, 0.8], 0.05, 0.05, 6);
  liveBird(C, 0, gy + 0.6, 0.6, 0.3, BIRDS[0], 2.0);
  // feather finials crossing at the peak
  for (const s of [-1, 1]) { K.push(0, gy + 3.2, 0.6, 0, 0, s * 0.6); K.push(0, 0, 0, 0, 0, 0, [s, 1, 1]); paint(K, s > 0 ? GOLD : CORAL); K.extrude(feather(1.3, 0.22), -0.04, 0.04, { b: 0.02 }); K.pop(); K.pop(); }
  c.sign(C, 'FEATHERLIGHT', 0, gy - 0.08, 0.12, 3.0, 0.52, { bg: '#3a68a8', fg: '#fff3d6', edge: '#f2b84a', frame: WHITE, tex: 'wood', r: 0.08, d: 0.08, f: 0.07 });
  K.mat(PAL.iron); K.rod([0, gy, -0.7], [0, gy - 0.35, -0.7], 0.015, 0.015, 4); lantern(K, 0, gy - 0.55, -0.7, 0.9);
  K.pop();
  c.steps(K, hd, 2.6, STONES[2], { mat: CORAL });

  // birdhouse dormers on the roof
  for (const s of [-1, 1]) {
    const x = s * 3.1, z = 2.0, y = R.Y(x, z) + 0.1;
    K.push(x, y, z);
    K.mat(s < 0 ? 0xf8d878 : 0xf8b8b0, 'boards'); K.box(0, 0.2, -0.8, 1.3, 1.8, 1.6, { b: 0.03 });
    const R3 = c.gableZ(K, { hl: 1, hd: 0.65, y: 1.1, rise: 0.9, over: 0.25, x0: -0.3, x1: 1.8, barge1: false, rafters: false, sagY: 0, thick: 0.14, col: CORAL, alt: 0xf49a6a, trim: WHITE, barge: WHITE, tw: 0.4, step: 0.3, rr: 0.12, lite: true, flare: 0.3 });
    K.mat(s < 0 ? 0xf8d878 : 0xf8b8b0, 'boards'); gableFill(K, R3, 0.65, 1.1, 0);
    K.mat(0x3a2c30); c.disc(K, 0, 0.85, 0, 0.24, 0.02, 14, 0);
    K.mat(WHITE, 'wood'); K.torus(0, 0.85, 0.03, 0.26, 0.05, 14, 5);
    K.mat(TIMBER, 'wood'); K.rod([0, 0.45, 0], [0, 0.45, 0.5], 0.035, 0.035, 5);
    K.pop();
    liveBird(C, x, y + 0.48, z + 0.38, s * 0.4, birdPal(s < 0 ? 1 : 4), 1.5);
  }
  // birds along the ridge
  [[-3.6, 0], [-3.0, 2], [1.2, 3], [1.7, 1]].forEach(([x, p], i) => liveBird(C, x, R.Y(x, 0) + 0.42, 0, (i - 1.5) * 0.5, birdPal(p), 1.5));

  // chimney and dovecote
  const sc = { cols: STONES, col: STONES[0], row: 0.36 };
  chimney(K, -hw - 0.3, -1.2, -0.3, 2.8, 1.0, 1.7, { ...sc, bare: true });
  C.smoke.push(chimney(K, -hw - 0.2, -1.2, 2.8, R.top + 0.9, 0.95, 1.1, sc));
  C.rect(-hw - 0.3, -1.2, 0.55, 0.9, 0, 8);
  const tx = hw + 1.3, tz = 0.6, top = dovecote(C, tx, tz, 1.75, 7.2, roof);
  C.circ(tx, tz, 1.95, 10); C.block(tx, tz, 3.2);

  // birdhouses and feeders under the eaves
  K.push(0, 0, hd);
  for (const s of [-1, 1]) wallLantern(K, s * 1.35, 2.5);
  K.pop();
  for (const s of [-1, 1]) { const y = R.Y(s * 4.1, hd + 0.65); K.mat(PAL.rope, 'rope'); K.rod([s * 4.1, y + 0.1, hd + 0.65], [s * 4.1, y - 0.1, hd + 0.65], 0.02, 0.02, 4); feeder(C, s * 4.1, y - 0.05, hd + 0.65, s < 0 ? 0.35 : 0.5); }
  // swallow nests
  for (const x of [-2.6, 2.4, 2.9]) { K.mat(0xb89a78, 'clay'); K.ball(x, H - 0.4, hd + 0.12, 0.2, 0.16, 0.16, 8, 5, { wob: 0.1 }); K.mat(0x3a2c30); K.ball(x, H - 0.36, hd + 0.26, 0.06, 0.05, 0.03, 5, 3); }
  c.facade(K, 0, hw, hd, () => c.ivy(K, -4.2, 0.3, 2.4, 0.6, [0xff8aa8, 0xffffff]));
  c.facade(K, 3, hw, hd, () => { c.ivy(K, 0.6, 0.3, 3.2, 0.9, [0xffd84a, 0xffffff]); [[1.8, 2.4], [2.5, 1.8]].forEach(([x, y], i) => { K.push(x, y, 0.22); birdhouse(K, i ? GOLD : CORAL, blue, 1); K.pop(); }); });

  // garden by the door
  for (const s of [-1, 1]) { bush(K, s * 3.0, 0.4, hd + 0.6, 0.6, { sx: 1.5, flowers: FLOWERS[s < 0 ? 3 : 1], nf: 14 }); C.rect(s * 3.0, hd + 0.5, 0.95, 0.4); }
  C.put(-hw - 0.7, 1.6, -0.4, (P) => { barrel(P.K, 0.9); P.circ(0, 0, 0.35); });
  C.put(-2.3, hd + 1.5, 0, (P) => { pot(P.K, 0, 0, 0, 1.1, FLOWERS[1], blue); P.circ(0, 0, 0.3); });
  C.put(2.3, hd + 1.5, 0, (P) => { pot(P.K, 0, 0, 0, 1.1, FLOWERS[0], blue); P.circ(0, 0, 0.3); });
  // sacks of birdseed
  C.put(-hw - 0.8, 0.4, 0, (P) => {
    for (const [x, z] of [[0, 0], [0.1, -0.6]]) { P.K.mat(0xe6d4ac, 'cloth'); P.K.ball(x, 0.32, z, 0.3, 0.36, 0.26, 8, 6, { wob: 0.1 }); P.K.mat(0xc8a060, 'soil'); P.K.ball(x, 0.64, z, 0.2, 0.06, 0.18, 8, 4); }
    bird(P.K, 0, 0.66, 0, -1, BIRDS[0], 1.2); P.circ(0, -0.3, 0.5);
  });
  // windsock-like streamers from the dovecote to the gable
  c.bunting(C, [tx - 1.2, 4.3, tz + 1.3], [gw, gy + 0.2, hd + dep], 0.5, 9, [SKY, WHITE, GOLD, CORAL]);
  return Math.min(12, top);
}

/** Garden around the cottage, laid out from the walkable ground. */
export function cottageGarden(B, C, b) {
  const { K } = C, cx = b.x, cz = b.z + 10;
  // find where the walkable glade ends along a bearing
  const rim = (a, extra = 0) => { let r = 2; while (r < 20 && B.edge(cx + Math.sin(a) * r, cz + Math.cos(a) * r) < extra) r += 0.25; return [cx + Math.sin(a) * r, cz + Math.cos(a) * r]; };
  const clear = (x, z, m) => B.free(x, z, m) && Math.hypot(x - (b.x + b.w / 2 + 1.3), z - (b.z + 0.6)) > 3 + m && !(Math.abs(x - b.x) < b.w / 2 + 1.5 + m && Math.abs(z - b.z) < b.d / 2 + 1 + m);
  const place = (a, extra, m, fn, col, turn = 0) => {
    for (const da of [0, 0.12, -0.12, 0.25, -0.25]) {
      const [x, z] = rim(a + da, extra); if (!clear(x, z, m)) continue;
      C.put(x, z, a + da + Math.PI + turn, (P) => { fn(P); if (col) P.circ(0, 0, col); });
      B.take(x, z, m); return [x, z];
    }
    return null;
  };
  // picket fence hugging the rim, open toward the path and the house
  for (const [a0, a1] of [[0.42, 2.3], [-0.42, -2.6]]) {
    let run = [];
    const flush = () => { if (run.length > 1) { picketFence(C, run, WHITE); for (const [x, z] of run) B.take(x, z, 0.8); } run = []; };
    const n = Math.round(Math.abs(a1 - a0) / 0.22);
    for (let i = 0; i <= n; i++) { const p = rim(a0 + ((a1 - a0) * i) / n, 0.5); if (clear(...p, 0.1) || (Math.abs(p[0] - b.x) > b.w / 2 + 1.6 && Math.hypot(p[0] - (b.x + b.w / 2 + 1.3), p[1] - (b.z + 0.6)) > 2.6)) run.push(p); else flush(); }
    flush();
  }
  place(-1.25, -2.2, 1.0, birdBath, 0.6);
  place(-0.75, -1.4, 0.8, (P) => perch(P, 1.8, 1.5, 2, 0), 0.15);
  place(0.8, -1.4, 0.8, (P) => perch(P, 1.6, 1.3, 2, 2), 0.15);
  place(1.35, -1.5, 1.1, (P) => bench(P.K, 0xd8a870), 0.8);
  place(-1.9, 1.8, 1.2, (P) => roost(P, 3.6));
  place(1.7, 2.2, 1.2, (P) => roost(P, 3.0));
  place(-2.3, 1.6, 0.5, (P) => birdhousePost(P, 2.2, 1));
  place(-1.5, 1.6, 0.5, (P) => birdhousePost(P, 1.9, 2));
  place(1.1, 1.6, 0.5, (P) => birdhousePost(P, 2.0, 0));
  place(0.55, 1.4, 0.5, (P) => birdhousePost(P, 1.7, 3), 0, 0.6);
  place(-0.55, 1.4, 0.5, (P) => birdhousePost(P, 1.8, 4), 0, -0.6);
  place(0.45, -0.8, 0.4, (P) => { mailbox(P.K, b.roof); bird(P.K, 0, 1.42, 0, 0.4, BIRDS[3], 1.1); }, 0.2, 2.4);
  // stepping stones from the path to the door
  for (let i = 0; i < 12; i++) {
    const z = b.z + b.d / 2 + 1.9 + i * 1.05, x = b.x + Math.sin(i * 1.3) * 0.25;
    if (B.edge(x, z) > -0.5) break;
    K.mat(K.vary(0xd8ccb4, 0.07), 'stone'); K.push(x, B.h(x, z) - 0.08, z, i, 0, 0, [1.3, 1, 1]);
    K.lathe(0, 0, 0, [[0.4, 0, 0.7], [0.4, 0.11], [0.34, 0.14], [0, 0.15]], 9); K.pop();
  }
  // flowers along the fence
  for (let i = 0; i < 40; i++) { const a = 0.4 + (i / 40) * 2.2, [x, z] = rim(i % 2 ? a : -a, 1.4 + B.R() * 2.5); if (B.free(x, z, 0.3)) B.add('flowers', x, z, 1 + B.R() * 0.5, { tint: i % 5 }); }
}
