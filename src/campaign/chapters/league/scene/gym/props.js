import { boulder, crystals } from '../../../../../hd/arenas/rock/geo.js';
import { bookshelf, bookStack, bookRow, paperStack, scroll, chest } from '../../../../../hd/rooms/cozy/furn.js';
import { filing } from '../../../../../hd/rooms/cozy/science.js';
import { rocketCrate } from '../../../../../hd/cave/props.js';
import { ammonite } from '../../../../../hd/rooms/civic/exhibits.js';
import { Kit, KIND, P, PI, HP, TAU, seg, count, stone, brick, metal, plain, glow, gem, borrow, blk, rslab, disc, hring, taper, earthBadge, rocketR, curve, archPts } from './kit.js';

// Furniture, treasure and gates of the Viridian Gym. Each piece faces +Z.

const BOOKS = [0x7a2a2a, 0x3a4a3a, 0x5a3a24, 0x2e3448, 0x8a6a3a, 0x4a2a3a, 0x6a6a5a];

// ---------------------------------------------------------------- gates

/** Stone gate spanning 2*hw along X. Kept under 3 m so the standard sink buries it. */
export function gateKit(hw, secret) {
  const K = new Kit(secret ? 8 : 7), W = hw * 2 + 0.3, H = secret ? 2.5 : 2.55;
  if (secret) {
    // a slab of rough rock hiding a steel door
    stone(K, P.iron); blk(K, 0, 0, 0, W, H, 0.7, { b: 0.05 });
    for (let i = 0; i < 9; i++) {
      const x = -hw + 0.3 + (i % 5) * (hw * 2 - 0.6) / 4, y = i < 5 ? 0 : 1.1;
      boulder(K, x, y, 0.25, 0.62, 1.5, i % 2 ? 0x8a5c44 : 0x7a5040, { flat: 0.5, ry: 0, tilt: 0.1 });
    }
    glow(K, P.redGlow, 0.55);
    const crack = [[-0.9, 2.3], [-0.5, 1.8], [-0.65, 1.4], [-0.1, 1.05], [0.1, 0.6], [0.5, 0.15]];
    for (let i = 0; i < crack.length - 1; i++) K.beam([crack[i][0], crack[i][1], 0.62], [crack[i + 1][0], crack[i + 1][1], 0.62], 0.05, 0.05, { b: 0, up: [0, 0, 1] });
    K.push(0, 0, -0.36, PI); rocketR(K, 0, 1.3, 0, 1.2); K.pop();
    return K;
  }
  // two leaves of basalt
  for (const s of [-1, 1]) {
    const cx = s * (W / 4);
    brick(K, P.basalt); blk(K, cx, 0, 0, W / 2 - 0.04, H - 0.3, 0.8, { ao: 0.3, b: 0.06 });
    stone(K, P.ochre); blk(K, cx, H - 0.3, 0, W / 2 - 0.02, 0.3, 0.95);
    stone(K, P.basaltD); blk(K, cx, 0, 0, W / 2 - 0.02, 0.35, 0.95);
    for (const f of [1, -1]) {
      K.push(0, 0, 0, f > 0 ? 0 : PI);
      metal(K, P.bronze);
      for (const y of [0.6, H - 0.6]) K.box(cx, y, 0.42, W / 2 - 0.1, 0.16, 0.08, { b: 0.02 });
      K.box(s * (W / 2 - 0.18), H / 2 - 0.1, 0.42, 0.16, H - 0.9, 0.08, { b: 0.02 });
      metal(K, P.gold);
      for (let i = 0; i < 4; i++) for (const y of [0.6, H - 0.6]) K.ball(s * (0.3 + i * (W / 2 - 0.6) / 3), y, 0.47, 0.06, 0.06, 0.04, 6, 4);
      // stepped chevron relief
      stone(K, P.ochreD);
      for (let i = 0; i < 3; i++) K.extrude([[s * 1.0, 0.85 + i * 0.3], [s * 1.7, 1.1 + i * 0.3], [s * 1.7, 1.25 + i * 0.3], [s * 1.0, 1.0 + i * 0.3]].map(([a, b]) => [a * hw / 2, b]), 0.38, 0.46, { b: 0.02, back: false });
      K.pop();
    }
    // merlons
    stone(K, P.basaltL); for (let i = 0; i < 2; i++) taper(K, s * (0.75 + i * 0.9) * hw / 2, H, 0, 0.55, 0.35, 0.3);
  }
  for (const f of [1, -1]) {
    K.push(0, 0, 0, f > 0 ? 0 : PI);
    glow(K, P.redGlow, 0.7); K.box(0, (H - 0.3) / 2, 0.36, 0.08, H - 0.3, 0.1, { b: 0 });
    // locking seal
    metal(K, P.bronzeD); disc(K, 0, 1.3, 0.38, 0.82, 0.14, 24);
    glow(K, P.redGlow, 0.8); disc(K, 0, 1.3, 0.5, 0.7, 0.04, 24);
    stone(K, P.basaltD); disc(K, 0, 1.3, 0.5, 0.6, 0.08, 24);
    metal(K, P.gold); for (let i = 0; i < 8; i++) { const a = i * TAU / 8; K.rbox(Math.cos(a) * 0.86, 1.3 + Math.sin(a) * 0.86, 0.46, 0.2, 0.16, 0.12, 0, 0, a, { b: 0.02 }); }
    earthBadge(K, 0, 1.32, 0.58, 0.42, { face: 0xc04030, kind: KIND.crystal });
    K.pop();
  }
  return K;
}

// ---------------------------------------------------------------- throne hall

export function desk(K, w = 3.6, d = 1.2) {
  const h = 1.0;
  plain(K, P.woodD); blk(K, 0, 0, 0, w - 0.1, 0.14, d - 0.05);
  plain(K, P.wood); blk(K, 0, 0.14, 0, w - 0.2, h - 0.26, d - 0.15, { ao: 0.25 });
  // panelled front
  for (const s of [-1, 1]) {
    plain(K, P.woodL); K.box(s * w * 0.3, 0.52, d / 2 - 0.07, w * 0.26, 0.56, 0.06, { b: 0.03 });
    metal(K, P.bronze); K.box(s * w * 0.3, 0.52, d / 2 - 0.035, w * 0.2, 0.4, 0.02, { b: 0 });
    plain(K, P.woodD); K.box(s * w * 0.3, 0.52, d / 2 - 0.025, w * 0.2 - 0.06, 0.34, 0.02, { b: 0 });
    metal(K, P.gold); K.rbox(s * w * 0.3, 0.52, d / 2 - 0.01, 0.14, 0.14, 0.03, 0, 0, PI / 4, { b: 0.01 });
    metal(K, P.bronze); K.box(s * (w / 2 - 0.12), 0.52, d / 2 - 0.08, 0.1, 0.76, 0.1, { b: 0.02 });
  }
  plain(K, P.ink); disc(K, 0, 0.52, d / 2 - 0.09, 0.3, 0.05, 20);
  earthBadge(K, 0, 0.53, d / 2 - 0.04, 0.22);
  metal(K, P.gold); K.box(0, h - 0.13, 0, w + 0.02, 0.05, d + 0.02, { b: 0.015 });
  stone(K, 0x2e3a36); rslab(K, 0, 0, w + 0.12, d + 0.1, h - 0.11, h, 0.08, { b: 0.03 });
  plain(K, P.crimson); K.box(0, h + 0.006, -0.05, 1.2, 0.012, 0.6, { b: 0 });
  // papers, pen, lamp, a Poké Ball on a stand
  borrow(K, (T) => {
    paperStack(T, -0.95, h, 0.1, 5); bookStack(T, -1.4, h, -0.15, 3, BOOKS, 1.1);
    T.mat(0xf2e8d0); T.rbox(0.1, h + 0.016, 0, 0.34, 0.008, 0.44, 0, 0.12, 0, { b: 0 });
    T.mat(0x4a4048); for (let i = 0; i < 6; i++) T.rbox(0.1, h + 0.022, -0.14 + i * 0.055, 0.24, 0.004, 0.015, 0, 0.12, 0, { b: 0 });
  });
  metal(K, P.gold); K.rod([0.4, h + 0.03, 0.15], [0.5, h + 0.03, -0.1], 0.015, 0.015, 5);
  // banker's lamp
  metal(K, P.gold); K.cyl(1.35, h, -0.25, 0.14, 0.1, 0.05, 10); K.rod([1.35, h, -0.25], [1.35, h + 0.42, -0.25], 0.02, 0.02, 5);
  gem(K, P.jade); K.push(1.35, h + 0.42, -0.2, 0, 0, HP); K.lathe(0, -0.22, 0, [[0.12, 0], [0.12, 0.44]], 8, { a0: -HP, arc: PI }); K.pop();
  glow(K, 0xffd890, 0.8); K.box(1.35, h + 0.41, -0.2, 0.36, 0.02, 0.14, { b: 0 });
  // ball on a cushion
  plain(K, P.crimson); K.cyl(0.85, h, 0.2, 0.17, 0.15, 0.06, 10);
  pokeBall(K, 0.85, h + 0.18, 0.2, 0.13);
  // nameplate
  metal(K, P.gold); K.rbox(0, h + 0.06, d / 2 - 0.12, 0.6, 0.12, 0.06, -0.3, 0, 0, { b: 0.01 });
}

export function pokeBall(K, x, y, z, r, top = 0xd83030) {
  plain(K, 0xf0ece4); K.ball(x, y, z, r, r, r, 10, 8, { ao: 0.1 });
  plain(K, top); K.lathe(x, y, z, [[r * 1.02, 0], [r * 0.9, r * 0.5], [r * 0.52, r * 0.88], [0, r * 1.03]], 10);
  plain(K, 0x202028); K.cyl(x, y - r * 0.1, z, r * 1.04, r * 1.04, r * 0.2, 10, { top: false });
  K.ball(x, y, z + r, r * 0.3, r * 0.3, r * 0.12, 8, 4);
  plain(K, 0xffffff); K.ball(x, y, z + r * 1.08, r * 0.17, r * 0.17, r * 0.08, 6, 4);
}

/** High-backed throne. */
export function throne(K) {
  stone(K, P.basaltD); blk(K, 0, 0, 0, 1.7, 0.5, 1.3);
  metal(K, P.gold); K.box(0, 0.5, 0, 1.76, 0.08, 1.36, { b: 0.02 });
  plain(K, P.crimson); K.box(0, 0.62, 0.08, 1.2, 0.18, 1.05, { b: 0.07 });
  // back
  stone(K, P.basalt); K.extrude([[-0.85, 0.5], [0.85, 0.5], [0.95, 2.6], [0.6, 3.3], [0, 3.9], [-0.6, 3.3], [-0.95, 2.6]], -0.7, -0.42, { b: 0.06 });
  metal(K, P.gold); K.extrude([[-0.66, 0.7], [0.66, 0.7], [0.74, 2.55], [0.45, 3.1], [0, 3.55], [-0.45, 3.1], [-0.74, 2.55]], -0.45, -0.39, { b: 0.02, back: false });
  plain(K, P.crimson); K.extrude([[-0.56, 0.7], [0.56, 0.7], [0.63, 2.5], [0.38, 3.0], [0, 3.38], [-0.38, 3.0], [-0.63, 2.5]], -0.42, -0.32, { b: 0.05, back: false });
  metal(K, P.gold); for (let i = 0; i < 4; i++) for (const s of [-1, 1]) K.ball(s * 0.25 * (i % 2 ? 1 : 0.5), 1.1 + i * 0.45, -0.31, 0.04, 0.04, 0.03, 6, 4);
  gem(K, P.red); K.rbox(0, 3.0, -0.3, 0.22, 0.22, 0.1, 0, 0, PI / 4);
  for (const s of [-1, 1]) {
    stone(K, P.basaltL); blk(K, s * 0.75, 0.5, 0.05, 0.28, 0.45, 1.2);
    metal(K, P.bronze); K.box(s * 0.75, 0.99, 0.08, 0.34, 0.1, 1.25, { b: 0.03 });
    metal(K, P.gold); K.ball(s * 0.75, 1.05, 0.68, 0.17, 0.17, 0.17, 8, 6);
    metal(K, P.gold); K.rod([s * 0.85, 2.7, -0.56], [s * 1.25, 3.6, -0.56], 0.12, 0.02, 6);
    K.rod([s * 0.5, 3.3, -0.56], [s * 0.7, 4.0, -0.56], 0.1, 0.02, 6);
  }
  metal(K, P.gold); K.rod([0, 3.8, -0.56], [0, 4.5, -0.56], 0.12, 0.02, 6);
}

export function shelf(K, w, h) {
  borrow(K, (T) => bookshelf(T, w, h, 0.55, P.wood, { pal: BOOKS, base: 0.7, clutter: 0.25 }));
  metal(K, P.gold); K.box(0, h + 0.12, 0.03, w + 0.24, 0.06, 0.72, { b: 0.02 });
}

/** Armillary globe on a stand. */
export function globe(K) {
  stone(K, P.basaltD); K.cyl(0, 0, 0, 0.5, 0.42, 0.2, 8);
  metal(K, P.bronze); K.lathe(0, 0.2, 0, [[0.2, 0], [0.1, 0.2], [0.08, 0.7], [0.16, 0.8], [0, 0.85]], 10);
  stone(K, P.ochre); K.ball(0, 1.55, 0, 0.42, 0.42, 0.42, seg(16, 10), 10);
  plain(K, P.jadeD); for (let i = 0; i < 7; i++) { K.push(0, 1.55, 0, i * 2.4, Math.sin(i * 1.7) * 0.7); K.ball(0, 0, 0.38, 0.17, 0.13, 0.07, 8, 5); K.pop(); }
  metal(K, P.gold);
  K.push(0, 1.55, 0, 0.3, 0, 0.4); K.torus(0, 0, 0, 0.58, 0.03, 24, 5); K.pop();
  K.push(0, 1.55, 0, 1.4, 1.2, 0); K.torus(0, 0, 0, 0.64, 0.025, 24, 5); K.pop();
  hring(K, 0, 1.55, 0, 0.7, 0.035);
}

/** Display plinth with a fossil or mineral. */
export function exhibit(K, kind = 0) {
  stone(K, P.basaltD); blk(K, 0, 0, 0, 1.1, 0.2, 1.1);
  stone(K, P.basalt); blk(K, 0, 0.2, 0, 0.85, 0.85, 0.85, { ao: 0.3 });
  metal(K, P.gold); K.box(0, 1.07, 0, 1.0, 0.06, 1.0, { b: 0.02 });
  plain(K, P.crimson); blk(K, 0, 1.1, 0, 0.7, 0.08, 0.7);
  metal(K, P.gold); K.box(0, 0.7, 0.43, 0.4, 0.16, 0.02, { b: 0 });
  if (kind === 0) { metal(K, P.bronzeD); K.rod([0, 1.18, 0], [0, 1.4, 0], 0.04); borrow(K, (T) => { T.push(0, 1.75, 0, 0.3); ammonite(T, 0.45, 0xd8b888); T.pop(); }); }
  else if (kind === 1) { boulder(K, 0, 1.18, 0, 0.3, 0.25, 0x6a5a60); crystals(K, 0, 1.3, 0, 0.6, P.jade, 6); }
  else if (kind === 2) { gem(K, 0xffa030); K.ball(0, 1.5, 0, 0.24, 0.32, 0.2, 8, 6); metal(K, P.gold); hring(K, 0, 1.22, 0, 0.2, 0.04, 12); }
  else { for (let i = 0; i < 4; i++) { stone(K, [P.sienna, P.ochre, P.ochreL, P.ochreD][i]); K.rbox(0, 1.26 + i * 0.15, 0, 0.55 - i * 0.06, 0.15, 0.45 - i * 0.05, 0, i * 0.3, 0, { b: 0.03 }); } }
}

/** Terracotta amphora. */
export function urn(K, x, y, z, s = 1, col = P.sienna) {
  K.push(x, y, z, 0, 0, 0, s);
  stone(K, col); K.lathe(0, 0, 0, [[0.2, 0, 0.7], [0.22, 0.08], [0.42, 0.5], [0.44, 0.75], [0.3, 1.0], [0.18, 1.1], [0.24, 1.25], [0.18, 1.25], [0.14, 1.1, 0.4], [0, 1.1, 0.3]], seg(14, 10));
  plain(K, P.ink); K.lathe(0, 0, 0, [[0.435, 0.58], [0.448, 0.72]], seg(14, 10));
  metal(K, P.gold); K.lathe(0, 0, 0, [[0.44, 0.63], [0.446, 0.67]], seg(14, 10));
  stone(K, col); for (const e of [-1, 1]) K.tube(curve([[e * 0.2, 1.12, 0], [e * 0.45, 1.15, 0], [e * 0.4, 0.85, 0]], 5), 0.04, 5);
  K.pop();
}

/** Stone bench along X. */
export function bench(K, w = 2.4) {
  stone(K, P.basaltD); for (const s of [-1, 1]) blk(K, s * (w / 2 - 0.3), 0, 0, 0.35, 0.42, 0.6);
  stone(K, P.ochreL); blk(K, 0, 0.42, 0, w, 0.14, 0.75);
  plain(K, P.crimson); blk(K, 0, 0.56, 0, w - 0.3, 0.08, 0.55, { b: 0.03 });
}

// ---------------------------------------------------------------- vault

export function ledgerStand(K) {
  stone(K, P.basaltD); K.cyl(0, 0, 0, 0.5, 0.45, 0.15, 8);
  metal(K, P.bronzeD); K.lathe(0, 0.15, 0, [[0.3, 0], [0.14, 0.15], [0.1, 0.7], [0.2, 0.85], [0, 0.9]], 10);
  metal(K, P.gold); hring(K, 0, 0.6, 0, 0.13, 0.03, 12);
  K.push(0, 1.08, 0, 0, 0.4);
  plain(K, P.wood); K.box(0, 0, 0, 1.05, 0.08, 0.75, { b: 0.02 });
  metal(K, P.gold); K.box(0, 0.06, 0.37, 1.08, 0.08, 0.05, { b: 0.01 });
  plain(K, 0x6a1a20); K.box(0, 0.06, 0, 0.92, 0.04, 0.62, { b: 0.01 });
  for (const s of [-1, 1]) {
    plain(K, 0xf0e2c0);
    K.grid(6, 1, (u, v) => [s * u * 0.43, 0.1 + Math.sin(u * PI * 0.85) * 0.06, (v - 0.5) * 0.56, 0.8 + u * 0.3], { flip: s > 0 });
    plain(K, 0x4a3a40);
    for (let i = 0; i < 7; i++) {
      const z = -0.2 + i * 0.065, len = 0.18 + ((i * 7 + s) % 3) * 0.04;
      if (i === 5 && s > 0) plain(K, 0xc02020);
      K.box(s * (0.08 + len / 2), 0.163, z, len, 0.006, 0.018, { b: 0 });
      plain(K, 0x4a3a40);
    }
  }
  plain(K, P.red); K.box(0.03, 0.12, 0.3, 0.04, 0.01, 0.3, { b: 0 });
  K.pop();
}

export function goldBars(K, n = 3) {
  metal(K, P.gold);
  for (let l = 0; l < n; l++) for (let i = 0; i < n - l; i++) {
    const x = (i - (n - l - 1) / 2) * 0.3;
    K.push(x, l * 0.14, 0, 0, 0, 0, [1, 1, 2]); taper(K, 0, 0, 0, 0.28, 0.2, 0.14); K.pop();
  }
}
export function coins(K, x, z, r) {
  metal(K, P.gold); K.lathe(x, 0, z, [[r, 0, 0.7], [r * 0.7, r * 0.25], [r * 0.3, r * 0.5], [0, r * 0.58]], 12);
  for (let i = 0; i < count(10, 4); i++) { const a = K.R() * TAU, d = r * K.rnd(0.8, 1.4); K.cyl(x + Math.cos(a) * d, 0, z + Math.sin(a) * d, 0.07, 0.07, 0.025, 6, { b: 0 }); }
}
export function treasureChest(K) {
  plain(K, P.wood); blk(K, 0, 0, 0, 1.3, 0.65, 0.8);
  metal(K, P.gold); for (const s of [-0.45, 0.45]) K.box(s, 0.33, 0, 0.1, 0.67, 0.83, { b: 0.01 });
  K.box(0, 0.64, 0, 1.34, 0.06, 0.84, { b: 0.01 });
  K.ball(0, 0.68, 0, 0.58, 0.2, 0.34, 10, 6);
  gem(K, P.red); K.ball(0.2, 0.86, 0.05, 0.08); gem(K, P.jade); K.ball(-0.25, 0.84, 0, 0.08); gem(K, 0x50a0ff); K.ball(0, 0.88, 0.15, 0.07);
  K.push(0, 0.65, -0.4, 0, -1.9);
  plain(K, P.wood); K.push(0, 0, 0.4, HP); K.extrude(archPts(0.8, 0.3, 0.3, 6), -0.65, 0.65, { b: 0.02 }); K.pop();
  K.pop();
}
export function crates(K, n = 3) {
  borrow(K, (T) => {
    rocketCrate(T, 1.1);
    if (n > 1) T.at(1.3, 0, 0.1, 0.2, () => rocketCrate(T, 0.95, 1.2));
    if (n > 2) T.at(0.1, 1.1, 0, -0.25, () => rocketCrate(T, 0.8));
  });
}
export function cabinets(K, n = 3) {
  borrow(K, (T) => { for (let i = 0; i < n; i++) T.at((i - (n - 1) / 2) * 0.66, 0, 0, 0, () => { const h = filing(T, 0x5a5e70, 4); if (i % 2) bookStack(T, 0, h, 0, 3, BOOKS); else scroll(T, 0, h, 0, 0.45, 0.4); }); });
}
export function closedChest(K) { borrow(K, (T) => chest(T, 1.1, 0.8, 0.7, P.woodL)); }

/** Round vault door swung open, or a safe. */
export function safe(K, w = 1.6, h = 2.2) {
  metal(K, 0x4a4c5c); blk(K, 0, 0, 0, w, h, 1.0, { b: 0.08, ao: 0.2 });
  metal(K, 0x6a6e84); K.box(0, h / 2, 0.52, w - 0.25, h - 0.3, 0.08, { b: 0.03 });
  metal(K, P.gold); disc(K, 0, h * 0.55, 0.55, 0.32, 0.06);
  for (let i = 0; i < 3; i++) K.rbox(0, h * 0.55, 0.66, 0.8, 0.06, 0.06, 0, 0, i * PI / 3, { b: 0 });
  K.torus(0, h * 0.55, 0.66, 0.36, 0.04, 20, 5);
  rocketR(K, 0, h * 0.82, 0.565, 0.32, P.red, KIND.plain, 1, 0x6a6e84);
  glow(K, P.redGlow, 0.8); K.ball(w * 0.3, h * 0.3, 0.57, 0.05);
}

/** Rack of confiscated Poké Balls. */
export function ballRack(K, w = 2.4) {
  metal(K, P.iron); blk(K, 0, 0, 0, w, 2.2, 0.2);
  for (const s of [-1, 1]) K.box(s * w / 2, 1.1, 0.2, 0.1, 2.2, 0.5);
  const tops = [0xd83030, 0x3060d0, 0x303038, 0xd83030];
  for (let r = 0; r < 4; r++) {
    metal(K, 0x6a6e84); K.box(0, 0.4 + r * 0.5, 0.25, w, 0.05, 0.4, { b: 0 });
    const n = Math.floor(w / 0.36);
    for (let i = 0; i < n; i++) if (K.R() > 0.15) pokeBall(K, -w / 2 + 0.25 + i * (w - 0.5) / (n - 1), 0.55 + r * 0.5, 0.28, 0.12, tops[(i + r * 3) % 4]);
  }
}

/** Surveillance console. */
export function terminal(K) {
  metal(K, P.iron); blk(K, 0, 0, 0, 2.2, 0.95, 0.8);
  plain(K, P.red); K.box(0, 0.75, 0.41, 2.0, 0.08, 0.02, { b: 0 });
  for (let i = 0; i < 3; i++) {
    const x = (i - 1) * 0.75;
    K.push(x, 1.5, -0.2, -(i - 1) * 0.3);
    metal(K, P.iron); K.box(0, 0, 0, 0.72, 0.6, 0.15);
    glow(K, i === 1 ? 0xff4030 : 0x40c080, 0.35); K.box(0, 0, 0.08, 0.62, 0.5, 0.02, { b: 0 });
    glow(K, i === 1 ? 0xff8060 : 0x80ffb0, 0.7); for (let j = 0; j < 4; j++) K.box(-0.2 + j * 0.13, -0.18 + 0.05 * (j + 1), 0.095, 0.07, 0.1 * ((j * 7 + i) % 4 + 1) * 0.8, 0.01, { b: 0 });
    K.pop();
  }
  for (let i = 0; i < 8; i++) { glow(K, [P.redGlow, 0xffc030, 0x40ff80][i % 3], 0.6); K.box(-0.8 + i * 0.22, 0.97, 0.2, 0.1, 0.04, 0.1, { b: 0 }); }
}

export function recordShelf(K, w, h) {
  borrow(K, (T) => bookshelf(T, w, h, 0.5, 0x3e3a48, { pal: [0x8a2028, 0x2a2a34, 0x6a6a78, 0xa08040], clutter: 0, fill: (T2, x0, x1, y, rh, r) => { if (r % 2) return false; bookRow(T2, x0, x1, y, 0.03, rh - 0.1, 0.34, [0x8a2028, 0x7a1c24]); return true; } }));
}
