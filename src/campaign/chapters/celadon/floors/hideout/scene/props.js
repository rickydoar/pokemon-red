import { ball } from '../../../../../../hd/rooms/civic/props.js';
import { notice } from '../../../../../../hd/rooms/civic/paint.js';
import { crate } from '../../../../../../hd/town/props.js';
import { M, LOW, PI, HP, C, FXM, mul, rBadge, hazard, hazardFlat, flat, framed, particles } from '../../../scene/rocket-kit.js';
import * as art from '../../../scene/rocket-art.js';
import { SCREEN, sign, steelCrate, drum, papers } from '../../../scene/rocket-base.js';

// Fittings of the middle floors of the Rocket Hideout.

const CARGO = [0x56627a, 0x8a3a3a, 0x6a5a50, 0x4a6a5a, 0x7a6a3a];

/** Stairwell set into a north wall, leading down. */
export function stairsDown(room, x, z, label, col = 0xff5030) {
  const { B, K } = room, w = 3.6, d = 4.6, h = 3.2;
  B.at(x, 0, z, 0, () => {
    hazardFlat(K, 0, 0.012, 0.4, w + 0.4, 0.5);
    // housing
    K.m(0x5a6278, M.gloss);
    for (const s of [-1, 1]) K.box(s * (w / 2 + 0.5), 1.4, -d / 2, 1.0, 5.2, d, { b: 0.05, ao: 0.3 });
    K.box(0, 1.4, -d - 0.2, w + 2, 5.2, 0.4, { b: 0 });
    K.box(0, h + 0.4, -0.3, w, 0.8, 0.6, { b: 0.04 });
    K.m(C.ink); for (const s of [-1, 1]) K.box(s * (w / 2 + 0.5), 4.05, -d / 2, 1.1, 0.12, d + 0.1, { b: 0.02 });
    K.m(0x14151c); K.box(0, 1.2, -d + 0.02, w, 4.6, 0.04, { b: 0 });
    // shallow flight into the dark
    const n = 8;
    for (let i = 0; i < n; i++) {
      const y = -i * 0.13, zz = -0.3 - i * 0.52, k = 1 - i / (n + 1);
      K.m(mul(0x8a92a8, k), M.metal); K.box(0, y - 0.6, zz, w, 1.2, 0.52, { b: 0.02, skip: 'y' });
      K.m(mul(C.hazard, k)); flat(K, 0, y + 0.006, zz + 0.18, w - 0.1, 0.1);
      for (const s of [-1, 1]) B.E.set(col, 1.8, FXM.chase, i / n, 0.9).box(s * (w / 2 - 0.03), y + 0.5, zz, 0.05, 0.1, 0.3, { b: 0 });
    }
    for (const s of [-1, 1]) {
      K.m(C.steelLight, M.metal); K.rod([s * (w / 2 - 0.15), 1.1, 0], [s * (w / 2 - 0.15), 0.1, -d + 0.4], 0.05, 0.05, 6);
      K.m(C.steelLight, M.metal); K.box(s * (w / 2 + 0.2), h / 2, 0.1, 0.4, h, 0.4, { b: 0.05 });
      K.push(s * (w / 2 + 0.2), 1.5, 0.305, 0, 0, HP); hazard(K, 0, 0, 0, 2.8, 0.26); K.pop();
      B.E.set(col, 2.4, FXM.blink, s > 0 ? 0.5 : 0, 1).bulb(s * (w / 2 + 0.5), 4.25, -0.3, 0.16); B.orb(s * (w / 2 + 0.5), 4.3, -0.3, col, 1, 0.5);
    }
    sign(B, 'DOWN TO ' + label, 0, h + 0.4, 3.2, 0.62, { mark: false, bg: '#7a1c24', bar: '#f2b632' }, 0.06);
    B.glowHalo(0, 0.6, -d + 0.1, 2.2, 1.8, col, 0.6, 1.2);
    B.glowPool(0, -3, 2.2, 2, col, 0.5, -0.6);
    B.glowPool(0, 1.2, 2.6, 2, col, 0.25, 0.05);
    B.E.set(col, 1.6, FXM.chevron, 0, 1.2).flat(0, 0.03, 1.6, 1.0, 1.2, 1, 1.2);
  });
}

/** Large floor number on a wall plate. */
export function floorPlate(B, x, z, label, sub) {
  B.at(x, 0, z, 0, () => {
    B.K.m(C.ink, M.metal); B.K.box(0, 1.9, 0.15, 2.6, 1.9, 0.2, { b: 0.05 });
    B.dec(B.art('fp' + label, 320, 224, (g, w, h) => {
      art.fill(g, w, h, '#a01c24');
      g.fillStyle = '#f2eee8'; g.fillRect(10, 10, w - 20, 6); g.fillRect(10, h - 62, w - 20, 4);
      art.text(g, label, w / 2, h * 0.4, 120, '#ffffff', { max: w - 40 });
      art.text(g, sub, w / 2, h - 32, 30, '#ffe0a0', { max: w - 30 });
    }), 0, 1.9, 0.256, 2.4, 1.7, 1, 1.15);
    B.glowHalo(0, 1.9, 0.1, 2.2, 1.8, 0xff4030, 0.25);
  });
}

/** Notice board on a north wall. */
export function board(B, x, z, y = 1.8) {
  B.at(x, 0, z, 0, () => {
    B.K.m(0xa87848, 0, 'wood'); B.K.box(0, y, 0.15, 2.2, 1.4, 0.12, { b: 0.03 });
    B.dec(B.art('memo', 256, 160, notice(8)), 0, y, 0.216, 2.0, 1.22, 0, 1.2);
    B.glint(0.7, y + 0.5, 0.4, 0xfff0c0, 0.4, 2, 0.2, 0.5);
  });
  papers(B, x + 0.4, 0.01, z + 1.0, 3);
}

/** Low reading stand for a memo away from a tall wall. */
export function stand(B, x, z) {
  B.at(x, 0, z, 0, () => {
    const K = B.K;
    K.m(C.dark, M.metal); K.cyl(0, 0, 0, 0.35, 0.3, 0.08, 12); K.cyl(0, 0, 0, 0.06, 0.06, 1.0, 8);
    B.at(0, 1.1, 0, 0, () => {
      K.m(0xa87848, 0, 'wood'); K.box(0, 0, -0.04, 1.3, 0.85, 0.08, { b: 0.02 });
      B.dec(B.art('memo', 256, 160, notice(8)), 0, 0, 0.006, 1.18, 0.74, 0, 1.2);
    }, -1.0);
    B.glint(0.4, 1.5, 0, 0xfff0c0, 0.4, 2, 0.4, 0.5);
  });
}

/** Gate posts with warning lamps either side of a passage. */
export function posts(B, x, z, half, col = 0xffa020) {
  hazardFlat(B.K, x, 0.012, z, half * 2, 0.5);
  for (const s of [-1, 1]) {
    const px = x + s * (half + 0.45);
    B.K.m(C.dark, M.metal); B.K.box(px, 1.2, z, 0.8, 2.4, 0.8, { b: 0.06 });
    hazard(B.K, px, 1.2, z + 0.405, 0.7, 0.5);
    B.E.set(col, 2.4, FXM.blink, s > 0 ? 0.5 : 0, 1).ball(px, 2.55, z, 0.2, 0.2, 0.2, 10, 6, { ao: 0 });
    B.orb(px, 2.6, z, col, 1.2, 0.5);
  }
}

/** Pallet racking loaded with cargo. */
export function rack(B, s, ry) {
  framed(B, s, ry, (w, d) => {
    const K = B.K, n = Math.max(1, Math.round(w / 2)), bw = w / n, h = 2.8;
    K.m(0xd8642a, M.gloss);
    for (let i = 0; i <= n; i++) for (const e of [-1, 1]) K.box(-w / 2 + i * bw, h / 2, e * (d / 2 - 0.06), 0.12, h, 0.12, { b: 0.01 });
    for (const y of [0.15, 1.5]) {
      K.m(0x3a6aa8, M.gloss); for (const e of [-1, 1]) K.box(0, y, e * (d / 2 - 0.06), w, 0.14, 0.1, { b: 0.01 });
      K.m(C.steelDark, M.metal); K.box(0, y + 0.05, 0, w, 0.04, d - 0.1, { b: 0 });
      for (let i = 0; i < n; i++) {
        const x = -w / 2 + (i + 0.5) * bw, k = (i + (y > 1 ? 1 : 0)) % 3;
        if (k === 0) steelCrate(K, x, y + 0.07, 0, bw - 0.4, 1.05, d - 0.25, CARGO[(i * 2 + (y > 1)) % 5]);
        else if (k === 1) for (const e of [-0.45, 0.45]) K.at(x + e, y + 0.07, 0, K.rnd(-0.1, 0.1), () => crate(K, 0.8, 0xb88a58));
        else { drum(K, x - 0.45, y + 0.07, 0, 0xc03a30, 0.95); drum(K, x + 0.45, y + 0.07, 0, 0x3a6aa8, 0.95); }
      }
    }
  });
}

/** Wire cages of confiscated belongings. */
export function cages(B, s, ry) {
  framed(B, s, ry, (w, d) => {
    const K = B.K, n = Math.max(1, Math.round(w / 2)), bw = w / n, h = 2.3;
    for (let i = 0; i < n; i++) B.at(-w / 2 + (i + 0.5) * bw, 0, 0, 0, () => {
      K.m(C.dark, M.metal); K.box(0, 0.08, 0, bw - 0.05, 0.16, d, { b: 0.02 }); K.box(0, h, 0, bw - 0.05, 0.1, d, { b: 0.02 });
      for (const a of [-1, 1]) for (const b of [-1, 1]) K.box(a * (bw / 2 - 0.07), h / 2, b * (d / 2 - 0.05), 0.1, h, 0.1, { b: 0 });
      K.m(C.steel, M.metal);
      for (let x = -bw / 2 + 0.25; x < bw / 2 - 0.15; x += LOW ? 0.4 : 0.22) K.box(x, h / 2, d / 2 - 0.04, 0.03, h, 0.03, { b: 0 });
      for (const y of [0.8, 1.6]) K.box(0, y, d / 2 - 0.04, bw - 0.1, 0.04, 0.04, { b: 0 });
      K.m(C.gold, M.metal); K.box(bw / 2 - 0.3, 1.15, d / 2 + 0.02, 0.16, 0.18, 0.08, { b: 0.02 });
      K.m(C.white); K.box(-0.3, 1.6, d / 2, 0.5, 0.3, 0.02, { b: 0 });
      if (i % 3 === 0) { for (let b = 0; b < 9; b++) ball(K, K.rnd(-0.6, 0.6), 0.32 + (b > 5 ? 0.25 : 0), K.rnd(-0.35, 0.35) * (b > 5 ? 0.5 : 1), 0.16, [0xe8483c, 0x3a7ad8, 0xf0b030][b % 3], b); }
      else if (i % 3 === 1) { K.at(-0.3, 0.16, 0, 0.2, () => crate(K, 0.9, 0xb88a58)); K.m(0x6a8a50, M.cloth); K.puff(0.5, 0.5, 0.1, 0.5, 0.7, 0.4, 0.5, 10); }
      else { // a confiscated bicycle
        K.m(C.ink); for (const e of [-0.5, 0.5]) K.torus(e, 0.55, 0, 0.36, 0.04, 16, 5);
        K.m(0x40a0e0, M.gloss); K.rod([-0.5, 0.55, 0], [-0.1, 0.6, 0], 0.04); K.rod([-0.1, 0.6, 0], [-0.2, 1.05, 0], 0.04); K.rod([-0.2, 1.0, 0], [0.35, 1.0, 0], 0.04); K.rod([-0.1, 0.6, 0], [0.35, 1.0, 0], 0.04); K.rod([0.5, 0.55, 0], [0.3, 1.2, 0], 0.04);
        K.m(C.ink); K.box(-0.22, 1.1, 0, 0.28, 0.07, 0.16); K.rod([0.3, 1.2, -0.25], [0.3, 1.2, 0.25], 0.03);
      }
    });
  });
}

/** Conveyor belt outside the floor, centred on (x, z) and carrying crates along its local X. */
export function conveyor(room, x, z, L, ry = 0, y = 0.6) {
  const { B, K } = room, x0 = -L / 2, x1 = L / 2, cx = 0;
  B.at(x, 0, z, ry, () => { z = 0;
  K.m(C.dark, M.metal); K.box(cx, y - 0.15, z, L, 0.3, 1.5, { b: 0.04 });
  for (let x = x0 + 0.5; x < x1; x += 3) for (const e of [-0.6, 0.6]) K.box(x, (y - 1.2) / 2, z + e, 0.15, y + 1.2, 0.15, { b: 0 });
  K.m(0x1c1e28); flat(K, cx, y + 0.005, z, L - 0.2, 1.2);
  B.E.set(0x6a5030, 1, FXM.chevron, 0, 1.2); B.E.push(cx, y + 0.012, z, -HP); B.E.flat(0, 0, 0, 1.0, L - 0.4, 1, L); B.E.pop();
  K.m(C.hazard, M.gloss); for (const e of [-0.75, 0.75]) K.box(cx, y + 0.08, z + e, L, 0.16, 0.1, { b: 0.02 });
  for (const x of [x0, x1]) { // tunnel mouths
    K.m(0x4a5268, M.gloss); K.box(x, y + 0.2, z, 2.2, 3.0, 2.4, { b: 0.08, ao: 0.3 });
    K.m(C.red, M.gloss); K.box(x, y + 1.2, z, 2.24, 0.25, 2.44, { b: 0 });
    B.E.set(0xffa020, 2.2, FXM.blink, x, 0.8).bulb(x, y + 1.85, z, 0.15); B.orb(x, y + 1.9, z, 0xffa020, 1, 0.5);
  }
  const n = Math.max(2, Math.floor(L / 4));
  for (let i = 0; i < n; i++) {
    if (LOW) steelCrate(K, x0 + ((i + 0.5) * L) / n, y, 0, 0.9, 0.8, 0.9, CARGO[i % 5], 0.1 * i);
    else B.mover(x0, y, 0, (k) => steelCrate(k, 0, 0, 0, 0.9, 0.8, 0.9, CARGO[i % 5], 0.15 * (i % 3)), (m, t) => { m.position.x = x0 + ((((t * 1.2) / L + i / n) % 1) * L); });
  }
  });
}

/** Stacks of cargo in the dark outside the rooms. */
export function cargo(K, x, z, n = 3, seed = 0) {
  for (let i = 0; i < n; i++) {
    const px = x + (i % 2) * 1.7, pz = z + Math.floor(i / 2) * 1.7, c = CARGO[(i + seed) % 5];
    steelCrate(K, px, -1.2, pz, 1.6, 2.2, 1.6, c);
    if ((i + seed) % 3 !== 1) steelCrate(K, px + 0.1, 1.0, pz, 1.3, 1.1, 1.3, CARGO[(i + seed + 2) % 5], 0.2 * ((i % 3) - 1));
  }
}

/** Holographic war table. */
export function warTable(B, s) {
  framed(B, s, 0, (w, d) => {
    const K = B.K;
    K.m(C.dark, M.metal); K.block(0, 0, 0, w - 0.8, 0.8, d - 0.6, 0.3);
    K.m(0x4a5068, M.gloss); K.block(0, 0.8, 0, w, 0.15, d, 0.35);
    K.m(C.red, M.gloss); K.block(0, 0.76, 0, w - 0.05, 0.05, d - 0.05, 0.33);
    B.flatDec(B.art('ops', 384, 256, art.opsMap(true)), 0, 0.956, 0, w - 0.6, d - 0.4, 1, 1.4);
    B.glowPool(0, 0, w * 0.6, d * 0.7, 0x40c0ff, 0.4, 1.0, 1.5);
    for (let i = 0; i < 7; i++) {
      const x = Math.sin(i * 2.4) * (w / 2 - 0.7), z = Math.cos(i * 1.7) * (d / 2 - 0.5), h = 0.2 + ((i * 7) % 5) * 0.1;
      B.E.set(i % 3 ? 0x50c8ff : 0xff4030, 1.6, FXM.breathe, i * 0.2, 3).box(x, 0.96 + h / 2, z, 0.12, h, 0.12, { b: 0 });
    }
    B.orb(0, 1.5, 0, 0x40c0ff, 2, 0.3);
  });
}

/** Radio desk with dials and a reel deck. */
export function radioDesk(B, s, ry) {
  framed(B, s, ry, (w, d) => {
    const K = B.K;
    K.m(0x4a5268, M.gloss); K.box(0, 0.45, 0, w, 0.9, d - 0.1, { b: 0.05, ao: 0.2 });
    K.m(C.dark, M.metal); K.box(0, 1.6, -d / 2 + 0.25, w, 1.4, 0.45, { b: 0.05 });
    for (let i = 0; i < 3; i++) B.screen((i - 1) * (w / 3), 1.85, -d / 2 + 0.48, w / 3 - 0.25, 0.6, 1 + i * 2, SCREEN[(i + 3) % 4]);
    for (let i = 0; i < 12; i++) B.E.set(SCREEN[i % 4], 1.8, FXM.blink, i * 0.31, 0.7 + (i % 4) * 0.5).box(-w / 2 + 0.3 + (i * (w - 0.6)) / 11, 1.25, -d / 2 + 0.49, 0.14, 0.14, 0.03, { b: 0 });
    K.m(C.ink); K.box(0, 0.93, 0.2, w - 0.4, 0.06, 0.5, { b: 0.01 });
    for (const x of [-1.2, 1.2]) { K.m(C.steelLight, M.metal); K.cyl(x, 0.96, 0.2, 0.2, 0.2, 0.04, 14); }
    K.m(C.dark, M.metal); K.rod([0, 0.95, 0.1], [0, 1.3, 0.3], 0.025); K.ball(0, 1.33, 0.32, 0.08);
    K.m(C.red, M.gloss); K.torus(0.6, 1.1, 0.3, 0.14, 0.03, 12, 5, PI);
    B.glowPool(0, 1.4, 2.4, 1.4, 0x50e0a0, 0.3, 0.05);
    B.glint(0.8, 2.5, 0.2, 0xc0ffe0, 0.4, 2, 0.1, 0.5);
  });
}

/** Express lift in a north wall, with a green UP ONLY sign. */
export function expressBay(room, x, z) {
  const { B, K } = room, w = 2.8, h = 2.8, col = 0x50e0ff;
  B.at(x, 0, z, 0, () => {
    K.m(0x4a5268, M.gloss);
    for (const s of [-1, 1]) K.box(s * (w / 2 + 0.5), 1.6, -1.2, 1.0, 5.2, 2.4, { b: 0.05, ao: 0.3 });
    K.box(0, h + 0.7, -1.2, w, 1.4, 2.4, { b: 0.05 }); K.box(0, 1.4, -2.4, w, 3, 0.2, { b: 0 });
    K.m(0x6a6e80, M.gloss); K.box(0, -0.05, -1.2, w, 0.1, 2.4, { b: 0 });
    K.m(0x9aa4b8, M.metal); K.box(0, h / 2, -2.28, w, h, 0.05, { b: 0 });
    for (let i = 0; i < 3; i++) B.E.set(col, 2, FXM.chase, i / 3, 1).extrude([[-0.7, 0.6 + i * 0.6], [0, 1.0 + i * 0.6], [0.7, 0.6 + i * 0.6], [0.7, 0.85 + i * 0.6], [0, 1.25 + i * 0.6], [-0.7, 0.85 + i * 0.6]], -2.25, -2.22, { b: 0, back: false });
    for (const s of [-1, 1]) {
      K.m(C.hazard, M.gloss); K.box(s * (w / 2 + 0.15), h / 2, 0.1, 0.3, h, 0.3, { b: 0.04 });
      B.E.set(col, 2, FXM.scan, s, 0.8).box(s * (w / 2 + 0.15), h / 2, 0.26, 0.1, h - 0.4, 0.03, { b: 0 });
      B.E.set(col, 2, FXM.breathe, 0, 3).flat(s * (w / 2 - 0.1), 0.03, 1.3, 0.1, 2.4);
    }
    B.E.set(col, 2, FXM.breathe, 0, 3).flat(0, 0.03, 2.5, w - 0.1, 0.1);
    B.E.set(col, 1.8, FXM.chevron, 0, 1.2).flat(0, 0.03, 1.3, 1.2, 1.6, 1, 1.6);
    sign(B, 'EXPRESS B1F', 0, h + 0.65, 3.4, 0.75, { mark: false, bg: '#0c3a40', fg: '#a0f0ff', bar: '#50e0ff' }, 0.06);
    B.glowHalo(0, 1.5, -2.2, 2, 1.8, col, 0.5, 1.5); B.glowPool(0, 1.4, 2.8, 2.4, col, 0.4, 0.06, 2);
  });
  room.add(particles({ n: 20, box: [1.2, 3, 1], size: 0.07, col, k: 1.6, speed: 0.4, swirl: 3, drift: 0.05, seed: 12 }), x, 0, z - 1);
}

/** Big screen on the north wall of a spinner hall. */
export function bigScreen(B, x, z, key, paint, col, w = 5) {
  B.at(x, 0, z, 0, () => {
    B.K.m(C.dark, M.metal); B.K.box(0, 1.9, 0.15, w + 0.5, 2.8, 0.3, { b: 0.08 });
    B.dec(B.art(key, 512, 256, paint), 0, 1.9, 0.306, w, 2.4, 1, 1.3);
    B.glowHalo(0, 1.9, 0.32, w * 0.8, 2.6, col, 0.3); B.glowPool(0, 2.5, w * 0.7, 3, col, 0.25, 0.06);
  });
}

export function emblem(B, x, z) {
  B.at(x, 0, z, 0, () => {
    B.K.m(C.dark, M.metal); B.K.box(0, 1.6, 0.15, 3.0, 2.8, 0.3, { b: 0.06 });
    rBadge(B.K, 0, 1.6, 0.3, 1.1, { glow: 1.9, d: 0.14 });
    B.glowHalo(0, 1.6, 0.32, 2.6, 2.4, 0xff2a20, 0.45, 1.2); B.glowPool(0, 2.5, 3.5, 3, 0xff3020, 0.25, 0.06);
  });
}


