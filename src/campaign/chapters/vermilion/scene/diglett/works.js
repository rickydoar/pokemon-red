import { lerp } from '../../../../../core.js';
import * as THREE from 'three';
import { Kit, FX, mix, mul, curve, sag } from '../../../../../hd/town/kit.js';
import { PAL } from '../../../../../hd/town/parts.js';
import { crate, barrel } from '../../../../../hd/town/props.js';
import { hring, disc, gem, polyPts, pokeBall } from '../../../../../hd/world/civic/common.js';
import { Mesh3 } from '../../../../../hd/cave/geo.js';
import { lamp, stringLights } from '../../../../../hd/cave/props.js';
import { theodolite, telescope, pickaxe } from '../../../../../hd/world/trails/pewter/props.js';
import { GLOW } from './mat.js';
import { STAIR } from './plan.js';
import { many, segs } from './kit.js';
import { mound, clod, stone, ammonite, fishBones, arch } from './forms.js';

// Things people brought into the burrow: shoring, stairs, the survey camp and buried treasure.

const HP = Math.PI / 2;
const TIMBER = 0xa07450, TIMBER_D = 0x74503a, TIMBER_L = 0xc09870, IRON = 0x4e4a50, STEEL = 0x9aa0aa, BRASS = 0xe0aa48, GOLD = 0xffc23a;
const wood = (K, c = TIMBER) => K.mat(K.vary(c, 0.1), 'wood');
const metal = (K, c = IRON) => K.mat(c, 'plain', FX.gloss);
const glow = (K, c, fx = GLOW.soft) => K.mat(c, 'plain', fx);
const gold = (K, c = GOLD) => K.mat(K.vary(c, 0.08), 'plain', GLOW.gold);

export { lamp, stringLights };

// ---------------- tools ----------------

export function shovel(K, x, y, z, ry = 0, lean = 0.25) {
  K.push(x, y, z, ry, lean, 0, 1.15);
  wood(K, TIMBER_L); K.rod([0, 0.3, 0], [0, 1.35, 0], 0.03, 0.03, 6); K.rod([-0.1, 1.38, 0], [0.1, 1.38, 0], 0.03, 0.03, 5);
  metal(K, STEEL); K.extrude([[-0.15, 0.34], [0.15, 0.34], [0.14, 0.1], [0, -0.04], [-0.14, 0.1]], -0.015, 0.015, { b: 0.005 });
  K.pop();
}
export function bucket(K, x, z, fill = 0x8a5a3a, y = 0) {
  metal(K, 0x8a8e98); K.lathe(x, y, z, [[0.2, 0, 0.7], [0.27, 0.45], [0.25, 0.45], [0.23, 0.36]], 12);
  K.mat(fill, 'soil'); K.lathe(x, y + 0.36, z, [[0.24, 0], [0, 0.1]], 10);
  metal(K); K.torus(x, y + 0.45, z, 0.26, 0.012, 8, 3, Math.PI);
}
function sack(K, x, y, z, s = 1, col = 0xc8a878) {
  K.mat(K.vary(col, 0.08), 'cloth'); K.ball(x, y + 0.3 * s, z, 0.36 * s, 0.36 * s, 0.3 * s, 10, 7, { wob: 0.1, ao: 0.35 });
  K.lathe(x, y + 0.58 * s, z, [[0.1 * s, 0], [0.06 * s, 0.1 * s], [0.13 * s, 0.2 * s], [0, 0.18 * s]], 7);
  K.mat(PAL.rope, 'rope'); K.cyl(x, y + 0.64 * s, z, 0.08 * s, 0.08 * s, 0.04, 7);
}
function ropeCoil(K, x, y, z, r = 0.3) {
  K.mat(PAL.rope, 'rope');
  for (let i = 0; i < 3; i++) hring(K, x, y + 0.04 + i * 0.07, z, r - i * 0.02, 0.04, 12, 4);
}
function lashing(K, x, y, z, r) { K.mat(PAL.rope, 'rope'); for (let i = 0; i < 3; i++) K.cyl(x, y + i * 0.07, z, r, r, 0.06, 8, { b: 0 }); }

// ---------------- shoring ----------------

/** Lantern post; the arm reaches along local +X. */
export function post(C, x, z, ry, o = {}) {
  C.at(x, z, ry, (K) => {
    wood(K, TIMBER_D); K.box(0, 1.4, 0, 0.24, 3.3, 0.24, { ao: 0.3, b: 0.04 });
    wood(K); K.box(0.42, 2.9, 0, 1.15, 0.17, 0.17); K.beam([0.05, 2.3, 0], [0.6, 2.85, 0], 0.12, 0.12);
    lashing(K, 0, 2.62, 0, 0.17);
    metal(K); K.rod([0.85, 2.85, 0], [0.85, 2.7, 0], 0.015, 0.015, 4);
    lamp(C, 0.85, 2.25, 0, 1.35, { power: o.power ?? 2.2, reach: o.reach ?? 9 });
  });
  for (let i = 0; i < 4; i++) stone(C, C.small, x + Math.cos(i * 1.6) * 0.25, C.ground(x, z) + 0.06, z + Math.sin(i * 1.6) * 0.25, 0.2);
}

/** Timber set spanning `w` along local X. */
export function frame(C, x, z, ry, w, h, lampAt, o = {}) {
  const K = C.K, hw = w / 2; K.push(x, o.y ?? 0, z, ry);
  for (const s of [-1, 1]) {
    wood(K, TIMBER_D); K.beam([s * (hw + 0.3), -0.4, 0], [s * (hw - 0.1), h, 0], 0.4, 0.4, { b: 0.05 });
    wood(K); K.beam([s * (hw - 0.05), h - 1.3, 0], [s * (hw - 1.3), h - 0.05, 0], 0.24, 0.24);
    metal(K); K.box(s * (hw - 0.08), h - 0.4, 0, 0.48, 0.14, 0.48, { b: 0.02 });
    lashing(K, s * (hw + 0.22), 0.5, 0, 0.3);
  }
  wood(K); K.box(0, h + 0.15, 0, w + 1.8, 0.46, 0.46, { b: 0.05 });
  if (o.roof) for (let i = -4; i <= 4; i++) { wood(K, TIMBER_D); K.box(i * (w / 9), h + 0.45, K.rnd(-0.1, 0.1), 0.42, 0.12, o.roof, { b: 0.02 }); }
  if (lampAt !== undefined && lampAt !== null) {
    metal(K); K.rod([lampAt, h - 0.05, 0], [lampAt, h - 0.4, 0], 0.018, 0.018, 4);
    lamp(C, lampAt, h - 0.88, 0, 1.4, { reach: 10, power: 2.4 });
  }
  K.pop();
}

/** Planked retaining wall with raking props, running along local X and facing +Z. */
export function shoring(C, x, z, ry, w = 4, h = 2.6) {
  C.at(x, z, ry, (K) => {
    const rows = Math.round(h / 0.36);
    for (let i = 0; i < rows; i++) { wood(K, i % 2 ? TIMBER : 0x9a6638); K.rbox(K.rnd(-0.08, 0.08), 0.15 + i * 0.36, -0.1 - i * 0.07, w + K.rnd(-0.2, 0.3), 0.33, 0.1, -0.18, 0, K.rnd(-0.02, 0.02), { b: 0.02 }); }
    const n = Math.max(2, Math.round(w / 1.8) + 1);
    for (let i = 0; i < n; i++) {
      const px = -w / 2 + 0.2 + (i / (n - 1)) * (w - 0.4);
      wood(K, TIMBER_D); K.beam([px, -0.2, 0.12], [px, h + 0.25, -0.1 - rows * 0.07 + 0.15], 0.26, 0.26);
      if (i % 2 === 0) { wood(K); K.beam([px, -0.1, 1.0], [px, h * 0.7, 0.0], 0.18, 0.18); }
      metal(K); K.box(px, h * 0.7, 0.02, 0.32, 0.12, 0.34, { b: 0.01 });
    }
    wood(K); K.box(0, h + 0.2, -rows * 0.07, w + 0.6, 0.26, 0.3);
  }, 0);
}

// ---------------- entrances ----------------

export function stores(C, x, z, ry) {
  C.at(x, z, ry, (K) => {
    crate(K, 1.1, 0xc08a55);
    K.at(1.15, 0, 0.25, 0.35, () => crate(K, 0.85, 0xb07a4a));
    K.at(0.1, 1.1, 0, 0.3, () => crate(K, 0.7, 0xc8985e));
    K.at(-1.1, 0, 0.2, 0, () => barrel(K, 1.15));
    K.at(-0.85, 0, -0.65, 0, () => barrel(K, 1.05));
    pickaxe(K, 0.3, 0, 0.85, 0.2, -0.3);
    shovel(K, -0.3, 0, 0.85, -0.2, -0.28);
    ropeCoil(K, 1.15, 0.85, 0.25, 0.26);
    sack(K, 0.6, 0, -0.9, 1);
  });
}

/** Wheelbarrow heaped with earth. */
export function barrow(C, x, z, ry) {
  C.at(x, z, ry, (K) => {
    K.push(0, 0, 0, HP);
    wood(K, TIMBER_D); for (const s of [-1, 1]) { K.beam([s * 0.2, 0.35, 0.8], [s * 0.4, 0.75, -1.2], 0.08, 0.08); K.beam([s * 0.33, 0, -0.45], [s * 0.33, 0.6, -0.4], 0.08, 0.08); }
    K.push(0, 0.32, 0.8, HP); wood(K); K.torus(0, 0, 0, 0.28, 0.06, 14, 5); metal(K); K.torus(0, 0, 0, 0.33, 0.025, 14, 4); K.rod([0, 0, -0.22], [0, 0, 0.22], 0.05, 0.05, 6); K.pop();
    const lo = [[-0.3, 0.55, -0.45], [0.3, 0.55, -0.45], [0.3, 0.55, 0.35], [-0.3, 0.55, 0.35]], hi = [[-0.52, 1.0, -0.65], [0.52, 1.0, -0.65], [0.52, 1.0, 0.7], [-0.52, 1.0, 0.7]];
    metal(K, 0x4e8a78);
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4, q = [lo[i], lo[j], hi[j], hi[i]], mx = (hi[i][0] + hi[j][0]) / 2, mz = (hi[i][2] + hi[j][2]) / 2, l = Math.hypot(mx, mz);
      K.face(q, [mx / l, -0.3, mz / l], [0.7, 0.7, 1, 1]); K.face(q, [-mx / l, 0.3, -mz / l], 0.6);
    }
    K.face(lo, [0, -1, 0], 0.6);
    metal(K, 0x3e6e60); for (let i = 0; i < 4; i++) K.beam(hi[i], hi[(i + 1) % 4], 0.06, 0.06);
    K.mat(0x8c5a3a, 'soil'); K.ball(0, 0.98, 0, 0.48, 0.3, 0.62, 10, 6, { wob: 0.15 });
    for (let i = 0; i < 6; i++) { K.mat(i % 3 ? 0xa06a44 : 0xb8a48c, 'soil'); K.ball(K.rnd(-0.3, 0.3), 1.2, K.rnd(-0.4, 0.4), 0.1, 0.08, 0.1, 6, 4); }
    shovel(K, 0.1, 1.0, -0.1, 0.4, -0.5);
    K.pop();
  });
}

export function toolRack(C, x, z, ry) {
  C.at(x, z, ry, (K) => {
    wood(K, TIMBER_D); for (const s of [-1, 1]) { K.box(s * 0.9, 0.9, 0, 0.14, 1.9, 0.14); K.box(s * 0.9, 0.06, 0, 0.14, 0.12, 0.8); }
    wood(K); K.box(0, 1.7, 0, 2.1, 0.14, 0.12); K.box(0, 0.9, 0, 1.9, 0.1, 0.1);
    shovel(K, -0.55, 0.05, 0.35, 0, -0.22); shovel(K, 0.55, 0.05, 0.35, 0.2, -0.22);
    K.push(0, 0.05, 0.35, 0, -0.22, 0, 1.2); pickaxe(K, 0, 0, 0, 0, 0); K.pop();
    // hard hats
    for (const [px, c] of [[-0.5, 0xf2c030], [0.45, 0xf08a30]]) { metal(K, c); K.lathe(px, 1.77, 0, [[0.24, 0], [0.24, 0.03], [0.18, 0.04], [0.16, 0.15], [0.08, 0.22], [0, 0.23]], 12); }
    K.mat(PAL.rope, 'rope'); for (let i = 0; i < 3; i++) K.torus(1.05, 1.3, 0.05 + i * 0.05, 0.24, 0.035, 12, 4);
    bucket(K, -1.3, 0.3);
  });
}

export function timberStack(C, x, z, ry) {
  C.at(x, z, ry, (K) => {
    for (let r = 0; r < 3; r++) for (let i = 0; i < 4 - r; i++) { wood(K, r % 2 ? TIMBER : TIMBER_L); K.rbox(K.rnd(-0.15, 0.15), 0.14 + r * 0.27, (i - (3 - r) / 2) * 0.32, 3, 0.26, 0.28, 0, K.rnd(-0.04, 0.04), 0); }
    wood(K, TIMBER_D); for (const s of [-1, 1]) K.box(s * 1, 0.05, 0, 0.2, 0.12, 1.6);
  });
}
export function sacks(C, x, z, ry) {
  C.at(x, z, ry, (K) => {
    sack(K, 0, 0, 0, 1.2); sack(K, 0.75, 0, 0.2, 1.05, 0xb89868); sack(K, -0.7, 0, 0.25, 1); sack(K, 0.3, 0, -0.65, 1.1, 0xd0b080);
    K.at(-0.6, 0, -0.6, 0.4, () => crate(K, 0.8, 0xb07a4a));
    lamp(C, -0.6, 1.08, -0.6, 1.1, { power: 1.4, reach: 6 });
  });
}

/** Wooden signboard with a painted Diglett. */
export function signboard(C, x, z, ry) {
  C.at(x, z, ry, (K) => {
    wood(K, TIMBER_D); for (const s of [-1, 1]) K.box(s * 0.7, 0.9, 0, 0.14, 2.2, 0.14);
    wood(K, TIMBER_L); K.box(0, 1.55, 0.08, 1.8, 1.0, 0.1, { b: 0.03 });
    wood(K, TIMBER_D); K.rbox(0, 2.12, 0.1, 2.1, 0.1, 0.4, 0.2);
    // painted burrower
    K.mat(0x8a5a3a, 'plain');
    const body = [[-0.28, 1.25], [0.28, 1.25]]; for (let i = 0; i <= 8; i++) { const a = (i / 8) * Math.PI; body.push([Math.cos(a) * 0.28, 1.6 + Math.sin(a) * 0.28]); }
    K.extrude(body, 0.13, 0.145, { b: 0, back: false });
    K.mat(0x2a2020, 'plain'); for (const s of [-1, 1]) K.box(s * 0.1, 1.66, 0.15, 0.04, 0.12, 0.01, { b: 0 });
    K.mat(0xf08aa0, 'plain'); K.ball(0, 1.52, 0.15, 0.1, 0.06, 0.015, 8, 4);
    K.mat(0x6a5a50, 'plain'); for (let i = 0; i < 6; i++) K.ball(-0.4 + i * 0.16, 1.24, 0.15, 0.1, 0.07, 0.015, 6, 3);
    K.mat(0x5a3420, 'plain'); for (const s of [-1, 1]) for (let i = 0; i < 3; i++) K.box(s * 0.62, 1.75 - i * 0.18, 0.135, 0.26 - i * 0.04, 0.05, 0.01, { b: 0 });
  });
}

// ---------------- exits ----------------

/** Timber stair climbing out of the burrow. Built in the exit's frame. */
export function stairs(C, E) {
  const K = C.K, { foot, n, rise, run, hw, len, top } = STAIR;
  K.push(E.x, 0, E.z, E.ry);
  // landing boards
  for (let i = 0; i < 5; i++) { wood(K, i % 2 ? TIMBER : TIMBER_L); K.rbox(K.rnd(-0.06, 0.06), 0.03, 0.9 - i * 0.4, hw * 2 + 0.3 + K.rnd(-0.2, 0.2), 0.07, 0.36, 0, K.rnd(-0.02, 0.02), 0, { b: 0.015 }); }
  for (let i = 0; i < n; i++) {
    const y = (i + 1) * rise, z = -foot - i * run - run / 2;
    wood(K, TIMBER_L); K.rbox(0, y - 0.05, z + 0.03, hw * 2, 0.1, run + 0.08, 0, K.rnd(-0.01, 0.01), 0, { b: 0.02 });
    K.mat(K.vary(0x7a5c46, 0.1), 'soil'); K.box(0, y / 2 - 0.1, z, hw * 2 - 0.1, y, run, { b: 0 });
    wood(K, TIMBER_D); K.box(0, y - rise / 2 - 0.05, z + run / 2, hw * 2 - 0.1, rise - 0.08, 0.06, { b: 0.01 });
  }
  // upper landing
  const zEnd = -foot - len;
  for (let i = 0; i < 7; i++) { wood(K, TIMBER_L); K.box(0, top - 0.05, zEnd - 0.2 - i * 0.42, hw * 2 + 0.4, 0.1, 0.4, { b: 0.015 }); }
  K.mat(0x7a5c46, 'soil'); K.box(0, top / 2 - 0.2, zEnd - 1.5, hw * 2 + 0.6, top, 3, { b: 0 });
  for (const s of [-1, 1]) {
    const x = s * (hw + 0.12);
    wood(K, TIMBER_D); K.beam([x, 0.05, -foot + 0.2], [x, top + 0.05, zEnd], 0.22, 0.4);
    // planked cheeks
    for (let i = 0; i < 6; i++) { const t = i / 5, z = -foot - t * len, y = t * top; wood(K, TIMBER); K.box(x + s * 0.25, y + 0.3, z, 0.12, 1.6, len / 5 + 0.05, { b: 0.02 }); }
    // handrail on posts
    const posts = [0, 0.33, 0.66, 1].map((t) => [x, t * top, -foot - t * len]);
    for (const [px, py, pz] of posts) { wood(K, TIMBER_D); K.box(px, py + 0.45, pz, 0.18, 1.5, 0.18); lashing(K, px, py + 0.95, pz, 0.13); }
    wood(K); K.beam([x, 1.15, -foot], [x, top + 1.15, zEnd], 0.12, 0.12);
    K.mat(PAL.rope, 'rope'); for (let i = 0; i < 3; i++) { const a = posts[i], b = posts[i + 1]; K.tube(sag([a[0], a[1] + 0.65, a[2]], [b[0], b[1] + 0.65, b[2]], 0.12, 6), 0.03, 4); }
    // newel with a lantern
    wood(K, TIMBER_D); K.box(x + s * 0.1, 1.3, -foot + 0.1, 0.28, 2.8, 0.28, { ao: 0.3 });
    wood(K); K.box(x + s * 0.1, 2.6, -foot + 0.45, 0.16, 0.16, 0.9);
    lamp(C, x + s * 0.1, 2.05, -foot + 0.8, 1.2, { power: 1.6, reach: 7 });
  }
  K.pop();
  // portal frame at the head of the stair
  const [hx, hz] = E.world(0, foot + len + 0.6);
  frame(C, hx, hz, E.ry, hw * 2 + 0.6, 3.3, null, { y: top, roof: 2.6 });
  // earth closes around the head of the stair
  const [ax, az] = E.world(0, foot + len + 2.2);
  arch(C, ax, az, E.ox, E.oz, hw * 2 + 1.4, 3.6, 1.3, { y: top, deep: 1.6 });
  for (const s of [-1, 1]) for (let i = 0; i < 5; i++) {
    const v = foot + 1.2 + i * 1.3, [x, z] = E.world(s * (hw + 1.2), v);
    stone(C, C.decor, x, C.ground(x, z) + 0.1, z, 0.6 + i * 0.08, C.pick([0xa08a78, 0x94806e, 0xae9884]));
  }
}

/** Cave-in choking an exit, with the crew's barrier and notice. Returns a group. */
export function rubble(C, E) {
  const M = new Mesh3(4096), K = new Kit(77), keep = { forms: C.forms, decor: C.decor, small: C.small, ground: C.ground };
  Object.assign(C, { forms: M, decor: M, small: M, ground: () => 0 });
  const { foot, hw, rise, run } = STAIR;
  const W = (u, v) => E.world(u, v);
  const stairY = (v) => Math.max(0, ((v - foot) / run) * rise);
  // the main heap
  for (const [u, v, r, h] of [[0, 2.6, 2.9, 2.8], [-1.9, 1.9, 1.8, 1.7], [1.9, 2.0, 1.8, 1.9], [0, 4.6, 3.0, 3.2], [-0.6, 1.2, 1.4, 0.9], [1.0, 1.1, 1.2, 0.7], [0, 6.6, 3.0, 3.4], [0, 8.8, 3.4, 4.2]]) {
    const [x, z] = W(u, v); mound(C, x, z, r, h, 0, { M, y: Math.min(stairY(v), STAIR.top) - 0.4, col: C.pick([0x8e6a4e, 0x9a7456, 0x84624a]), clods: 6 });
  }
  for (let i = 0; i < 60; i++) {
    const u = C.r(-2.8, 2.8), v = C.r(0.5, 4.8), [x, z] = W(u, v);
    const heap = Math.max(0, 2.8 * Math.sqrt(Math.max(0, 1 - (u / 3.3) ** 2 - ((v - 3.2) / 3) ** 2)));
    const s = C.r(0.2, 0.7) * (v < 1 ? 0.6 : 1), y = stairY(v) + heap * 0.85 - 0.2;
    if (i % 2 === 0) stone(C, M, x, y, z, s, C.pick([0xa89078, 0x94806e, 0xb09a80])); else clod(C, M, x, y, z, s);
  }
  for (let i = 0; i < 18; i++) { const [x, z] = W(C.r(-2.6, 2.6), C.r(-0.8, 0.4)); clod(C, M, x, 0.04, z, C.r(0.06, 0.16)); }
  Object.assign(C, keep);

  K.push(E.x, 0, E.z, E.ry);
  // snapped timbers sticking out of the heap
  for (const [a, b] of [[[-1.6, 1.0, -1.4], [-0.4, 3.6, -2.6]], [[1.4, 1.0, -1.2], [0.5, 3.3, -2.8]], [[-2.4, 2.3, -2.2], [1.8, 1.7, -1.2]], [[0.2, 2.8, -2.6], [1.9, 4.4, -3.8]]]) { wood(K, TIMBER_D); K.beam(a, b, 0.3, 0.3); }
  // barrier
  const bz = -0.1;
  for (const s of [-1, 1]) { wood(K, TIMBER_D); K.beam([s * 1.5, 0, bz - 0.4], [s * 1.5, 1.2, bz], 0.12); K.beam([s * 1.5, 0, bz + 0.4], [s * 1.5, 1.2, bz], 0.12); }
  for (let i = 0; i < 10; i++) { K.mat(i % 2 ? 0x3a3030 : 0xf2b830, 'plain'); K.box(-1.62 + i * 0.36, 1.05, bz + 0.08, 0.36, 0.34, 0.08, { b: 0 }); }
  K.phase = 0.3; glow(K, 0xff7020, GLOW.blink); K.ball(1.5, 1.38, bz, 0.13, 0.13, 0.13, 8, 6); K.phase = 0;
  // crew notice, turned toward the camera
  K.push(-0.5, 0, bz + 0.5, -E.ry * 0.6);
  wood(K, TIMBER_D); K.box(0, 0.8, 0, 0.12, 1.7, 0.12);
  K.push(0, 1.55, 0.08, 0, -0.35);
  wood(K); K.box(0, 0, 0, 1.1, 0.8, 0.06);
  K.mat(0xf6ecd0, 'plain'); K.box(0, 0, 0.035, 0.9, 0.62, 0.01, { b: 0 });
  K.mat(0xd8402e, 'plain'); K.box(0, 0.2, 0.045, 0.8, 0.12, 0.01, { b: 0 });
  K.mat(0x5a4a40, 'plain'); for (let i = 0; i < 3; i++) K.box(-0.05 * i, 0.02 - i * 0.11, 0.045, 0.66 - i * 0.12, 0.04, 0.01, { b: 0 });
  K.pop(); K.pop();
  shovel(K, 2.3, 0.1, -0.4, 0.5, -0.4);
  K.push(-2.4, 0.3, -0.6, 0.3, 0, 0.5, 1.2); pickaxe(K, 0, 0, 0, 0, 0); K.pop();
  for (const s of [-1, 1]) { K.mat(0xf07a28, 'plain'); K.lathe(s * (hw + 0.6), 0, 0.9, [[0.25, 0], [0.25, 0.05], [0.18, 0.06], [0.04, 0.6], [0, 0.6]], 10); K.mat(0xf8f0e0, 'plain'); K.lathe(s * (hw + 0.6), 0.28, 0.9, [[0.128, 0], [0.1, 0.12]], 10); }
  const beacon = K.world(1.5, 1.38, bz);
  K.pop();
  const g = new THREE.Group(), earth = new THREE.Mesh(M.geometry(), null), props = new THREE.Mesh(K.geometry(), null);
  for (const m of [earth, props]) { m.castShadow = true; m.receiveShadow = true; g.add(m); }
  g.userData = { earth, props, beacon };
  return g;
}

// ---------------- survey camp ----------------

/** Canvas expedition tent with an awning over its door. Door faces +Z. */
export function tent(C, x, z, ry) {
  C.at(x, z, ry, (K) => {
    const hw = 2.1, hd = 1.8, wall = 1.5, h = 3.3, CAN = 0xeee0bc, TRIM = 0x3f8a78, TRIM2 = 0xd8703c;
    K.mat(0x7a6450, 'cloth'); K.box(0, 0.02, 0, hw * 2, 0.06, hd * 2, { b: 0 });
    // walls
    K.mat(CAN, 'cloth');
    K.grid(6, 2, (u, v) => [lerp(-hw, hw, u), v * wall, -hd, 0.75 + v * 0.25], { two: true, su: 4, sv: 1.5 });
    for (const s of [-1, 1]) {
      K.mat(CAN, 'cloth'); K.grid(6, 2, (u, v) => [s * (hw - Math.sin(u * 9.42) * 0.03), v * wall, lerp(-hd, hd, u), 0.75 + v * 0.25], { two: true, su: 3.6, sv: 1.5 });
      K.mat(TRIM, 'cloth'); K.grid(1, 1, (u, v) => [s * (hw + 0.04), v * 0.4, lerp(-hd, hd, u)], { two: true });
      // front panels
      K.mat(CAN, 'cloth'); K.grid(2, 2, (u, v) => [s * lerp(hw, 1.0, u), v * wall, hd, 0.75 + v * 0.25], { two: true });
      K.mat(TRIM, 'cloth'); K.grid(1, 1, (u, v) => [s * lerp(hw, 1.0, u), v * 0.4, hd + 0.02], { two: true });
      K.mat(mul(CAN, 0.92), 'cloth'); K.cyl(s * 1.0, 0.1, hd + 0.08, 0.13, 0.1, wall - 0.1, 8);
      K.mat(TRIM2, 'rope'); K.cyl(s * 1.0, 0.8, hd + 0.08, 0.13, 0.13, 0.08, 8);
      // roof
      const roof = (u, v) => { const sg = Math.sin(u * Math.PI) * Math.sin(v * Math.PI) * 0.12; return [s * (hw + 0.25) * (1 - v), wall - 0.12 + (h - wall + 0.12) * v - sg, lerp(-hd - 0.2, hd + 0.2, u), 0.88 + v * 0.15]; };
      K.mat(CAN, 'cloth'); K.cells(8, 4, roof, (i, j) => (j === 0 ? TRIM : i === 0 || i === 7 ? mix(CAN, TRIM, 0.2) : CAN), { two: true, su: 0.5, sv: 0.6 });
      // guy ropes
      for (const q of [-1, 0, 1]) { K.mat(PAL.rope, 'rope'); K.tube([[s * (hw + 0.2), wall - 0.1, q * hd], [s * (hw + 1.1), 0, q * (hd + 0.3)]], 0.018, 3); wood(K); K.cyl(s * (hw + 1.1), -0.1, q * (hd + 0.3), 0.04, 0.04, 0.3, 5); }
    }
    K.mat(CAN, 'cloth'); K.face([[-hw, wall, -hd], [hw, wall, -hd], [0, h, -hd]], [0, 0, -1]);
    K.face([[-hw, wall, hd], [hw, wall, hd], [0, h, hd]], [0, 0, 1]);
    pokeBall(K, 0, wall + 0.6, hd + 0.02, 0.32);
    // warm interior
    glow(K, 0x8a5a30); K.face([[-hw + 0.05, 0, -hd + 0.05], [hw - 0.05, 0, -hd + 0.05], [hw - 0.05, wall, -hd + 0.05], [-hw + 0.05, wall, -hd + 0.05]], [0, 0, 1], [0.5, 0.5, 0.9, 0.9]);
    K.mat(0x4a78b8, 'cloth'); K.box(-0.9, 0.14, -0.2, 0.9, 0.18, 2.1, { b: 0.08 }); K.mat(0xf4ecd8, 'cloth'); K.box(-0.9, 0.27, -1.0, 0.6, 0.12, 0.35, { b: 0.05 });
    K.at(1.1, 0, -0.9, 0.2, () => crate(K, 0.8));
    K.mat(0x8a3a40, 'plain'); for (let i = 0; i < 4; i++) { K.col([0x8a3a40, 0x3a6a8a, 0xc8a040, 0x4a8a5a][i]); K.box(0.85 + i * 0.13, 0.97, -0.9, 0.1, 0.34, 0.26, { b: 0.01 }); }
    wood(K); for (const q of [-1, 1]) K.rod([0, 0, q * hd], [0, h + 0.5, q * hd], 0.05, 0.04, 6);
    // pennant
    K.push(0, h + 0.35, hd, 0.4); K.mat(TRIM2, 'cloth'); K.phase = 0.3; K.swayFn = (px) => px * 0.12;
    K.grid(5, 1, (u, v) => [u * 0.9, (v - 0.5) * 0.4 * (1 - u * 0.95), 0], { two: true }); K.swayFn = null; K.phase = 0; K.pop();
    // striped awning
    K.mat(CAN, 'cloth');
    const aw = (u, v) => [lerp(-1.5, 1.5, u), 2.25 - v * 0.3 - Math.sin(u * Math.PI) * 0.08, hd + 0.05 + v * 1.5];
    K.cells(8, 2, aw, (i) => (i % 2 ? CAN : TRIM2), { two: true });
    for (let i = 0; i < 8; i++) { K.col(i % 2 ? CAN : TRIM2); K.grid(3, 1, (u, v) => { const p = aw((i + u) / 8, 1); return [p[0], p[1] - v * (0.12 + 0.1 * Math.sin(u * Math.PI)), p[2]]; }, { two: true }); }
    wood(K); for (const s of [-1, 1]) K.rod([s * 1.5, 0, hd + 1.55], [s * 1.5, 2.05, hd + 1.55], 0.045, 0.04, 6);
    lamp(C, 0, 1.75, hd + 0.9, 1.0, { power: 1.8, reach: 7 });
    lamp(C, 0.2, 1.2, -0.6, 0.9, { power: 1.0, reach: 4 });
  });
}

/** Woven rug on the camp floor. */
export function rug(C, x, z, ry, w, d) {
  C.at(x, z, ry, (K) => {
    const cols = [0x8a4a3c, 0xc8b088, 0x4a6a64, 0xc8b088, 0x8a4a3c];
    cols.forEach((c, i) => { K.mat(c, 'cloth'); const m = i * 0.22; K.box(0, 0.015 + i * 0.006, 0, w - m * 2, 0.02, d - m * 2, { b: 0 }); });
    K.mat(0xc8b088, 'cloth'); for (let i = -1; i <= 1; i++) K.rbox(i * w * 0.22, 0.05, 0, 0.4, 0.01, 0.4, 0, 0.785, 0, { b: 0 });
    K.mat(0xf0e0c0, 'rope'); for (const s of [-1, 1]) for (let i = 0; i < 12; i++) K.box(s * (w / 2 + 0.08), 0.015, -d / 2 + 0.1 + (i * (d - 0.2)) / 11, 0.16, 0.015, 0.05, { b: 0 });
  }, 0);
}

/** Field table: maps, sample jars, a microscope and a lantern. */
export function fieldTable(C, x, z, ry) {
  C.at(x, z, ry, (K) => {
    K.mat(0xb88050, 'planks'); K.box(0, 0.95, 0, 2.5, 0.1, 1.2, { b: 0.02 });
    wood(K, TIMBER_D); for (const s of [-1, 1]) { K.beam([s * 1.05, 0, -0.5], [s * 1.05, 0.92, 0.4], 0.1); K.beam([s * 1.05, 0, 0.5], [s * 1.05, 0.92, -0.4], 0.1); }
    K.box(0, 0.45, 0, 2.1, 0.08, 0.08);
    K.push(-0.35, 1.01, 0.1, 0.12);
    K.mat(0xf0e2c0, 'plain'); K.box(0, 0, 0, 1.2, 0.02, 0.8, { b: 0 });
    K.mat(0x8a5a3a, 'plain'); K.tube(curve([[-0.5, 0.012, 0.2], [-0.2, 0.012, 0.05], [0, 0.012, 0.1], [0.25, 0.012, -0.15], [0.5, 0.012, -0.2]], 10), 0.025, 3);
    K.tube(curve([[-0.2, 0.012, 0.05], [-0.1, 0.012, -0.25], [0.2, 0.012, -0.15]], 6), 0.015, 3);
    K.mat(0xd8402e, 'plain'); K.cyl(0.25, 0.01, -0.15, 0.05, 0.05, 0.02, 8);
    K.pop();
    // sample jars of layered soil
    for (let i = 0; i < 4; i++) {
      const jx = -1.0 + i * 0.3, jz = -0.42;
      [0x7a4a30, 0xc88a50, 0xe0b47a].forEach((c, k) => { K.mat(mix(c, 0x6a8a50, i === 3 ? 0.4 : 0), 'soil'); K.cyl(jx, 1.0 + k * 0.08, jz, 0.1, 0.1, 0.08, 10); });
      metal(K, BRASS); K.cyl(jx, 1.24, jz, 0.11, 0.11, 0.05, 10);
    }
    // microscope
    K.push(0.6, 1.0, 0.15, -0.5);
    metal(K, 0x3a3e4a); K.box(0, 0.03, 0, 0.26, 0.06, 0.32); K.tube(curve([[0, 0.05, -0.12], [0, 0.3, -0.14], [0, 0.42, -0.02]], 6), 0.035, 6);
    K.box(0, 0.18, 0.03, 0.2, 0.02, 0.18); metal(K, BRASS); K.rod([0, 0.26, 0.05], [0, 0.55, -0.06], 0.045, 0.04, 8);
    K.pop();
    K.mat(0x8a3a40); K.box(1.0, 1.05, 0.3, 0.32, 0.1, 0.42, { b: 0.01 }); K.mat(0x3a6a8a); K.rbox(1.0, 1.14, 0.3, 0.28, 0.08, 0.38, 0, 0.3, 0, { b: 0.01 });
    K.push(0.2, 1.04, -0.35, 0, -HP); ammonite(K, 0.18); K.pop();
    lamp(C, 0.95, 1.27, -0.35, 1.1, { power: 1.6, reach: 7 });
    // stool and case
    wood(K); K.cyl(-0.4, 0.5, 1.0, 0.25, 0.25, 0.06, 10, { bottom: true }); for (let i = 0; i < 3; i++) K.rod([-0.4 + Math.cos(i * 2.1) * 0.22, 0, 1.0 + Math.sin(i * 2.1) * 0.22], [-0.4 + Math.cos(i * 2.1) * 0.12, 0.5, 1.0 + Math.sin(i * 2.1) * 0.12], 0.03, 0.03, 5);
    metal(K, 0x5a7a8a); K.box(0.5, 0.2, 0, 0.7, 0.4, 0.45, { b: 0.04 });
  });
}

/** Survey board pinned with a map of the tunnels and a sketch of a Diglett. */
export function board(C, x, z, ry) {
  C.at(x, z, ry, (K) => {
    wood(K, TIMBER_D); for (const s of [-1, 1]) { K.beam([s * 0.9, 0, 0.3], [s * 0.8, 2.6, -0.1], 0.1); K.beam([s * 0.8, 0, -0.9], [s * 0.8, 2.3, -0.1], 0.08); }
    K.push(0, 1.75, 0.08, 0, -0.17);
    wood(K); K.box(0, 0, 0, 2.3, 1.5, 0.08);
    K.mat(0xc8a070, 'soil'); K.box(0, 0, 0.045, 2.1, 1.3, 0.02, { b: 0 });
    K.mat(0xf4e8c8, 'plain'); K.rbox(-0.35, 0.05, 0.06, 1.2, 0.95, 0.01, 0, 0, 0.03, { b: 0 });
    K.mat(0x8a5a3a, 'plain');
    K.tube(curve([[-0.85, -0.1, 0.07], [-0.6, -0.05, 0.07], [-0.35, -0.2, 0.07], [-0.1, -0.25, 0.07], [0.15, -0.3, 0.07]], 10), 0.03, 3);
    K.tube(curve([[-0.55, -0.08, 0.07], [-0.45, 0.3, 0.07], [-0.1, 0.3, 0.07], [0.0, -0.27, 0.07]], 10), 0.02, 3);
    K.mat(0xd8402e, 'plain'); for (const [px, py] of [[-0.8, -0.1], [-0.35, -0.2], [-0.3, 0.33]]) K.ball(px, py, 0.09, 0.04, 0.04, 0.03, 6, 4);
    K.mat(0xfff8e8, 'plain'); K.rbox(0.65, 0.2, 0.06, 0.6, 0.7, 0.01, 0, 0, -0.06, { b: 0 });
    K.mat(0x9a6a48, 'plain'); K.ball(0.65, 0.15, 0.07, 0.16, 0.22, 0.01, 10, 6);
    K.mat(0x2a2020, 'plain'); for (const s of [-1, 1]) K.box(0.65 + s * 0.06, 0.24, 0.085, 0.025, 0.07, 0.01, { b: 0 });
    K.mat(0xf08aa0, 'plain'); K.ball(0.65, 0.15, 0.085, 0.06, 0.035, 0.01, 6, 4);
    [0xf0d060, 0x90c8e0, 0xf0a0a0].forEach((c, i) => { K.mat(c, 'plain'); K.rbox(0.45 + i * 0.22, -0.4 + (i % 2) * 0.06, 0.06, 0.18, 0.18, 0.01, 0, 0, i * 0.2 - 0.2, { b: 0 }); });
    K.pop();
    wood(K); K.box(0, 2.65, 0.1, 0.12, 0.1, 0.7);
    lamp(C, 0, 2.35, 0.42, 0.8, { power: 1.2, reach: 5 });
  });
}

/** Seismograph cart with a live trace, a drum recorder and probes in the ground. */
export function seismo(C, x, z, ry) {
  C.at(x, z, ry, (K) => {
    metal(K, 0xd8dce0); K.box(0, 0.55, 0, 1.0, 0.7, 0.65, { b: 0.06, ao: 0.2 });
    metal(K, 0xd8503c); K.box(0, 0.32, 0, 1.02, 0.14, 0.67, { b: 0.03 });
    metal(K); for (const s of [-1, 1]) for (const q of [-1, 1]) K.ball(s * 0.38, 0.12, q * 0.25, 0.12, 0.12, 0.06, 8, 5);
    K.push(0, 1.2, -0.15, 0, -0.4);
    metal(K, 0x3a3e4a); K.box(0, 0, 0, 0.9, 0.6, 0.1, { b: 0.03 });
    glow(K, 0x50f0a0, GLOW.screen);
    const ids = K.face([[-0.4, -0.25, 0.055], [0.4, -0.25, 0.055], [0.4, 0.25, 0.055], [-0.4, 0.25, 0.055]], [0, 0, 1]);
    [[0, 0], [1, 0], [1, 1], [0, 1]].forEach(([u, v], i) => K.rawUV(ids[i], u, v));
    K.pop();
    // drum
    K.mat(0xf6f0e0, 'plain'); K.rod([-0.35, 1.02, 0.18], [0.15, 1.02, 0.18], 0.12, 0.12, 12, { bottom: true });
    K.mat(0xd8402e, 'plain'); const tr = []; for (let i = 0; i <= 12; i++) tr.push([-0.33 + i * 0.038, 1.145, 0.18 + (i % 2 ? 0.05 : -0.05) * (i % 3 ? 1 : 0.3)]); K.tube(tr, 0.008, 3);
    [0x40ff80, 0xffc030, 0xff5040].forEach((c, i) => { K.phase = i * 0.37; glow(K, c, i === 1 ? GLOW.blink : GLOW.soft); K.ball(0.25 + (i % 2) * 0.12, 0.92, 0.1 + i * 0.07, 0.04, 0.03, 0.04, 6, 4); });
    K.phase = 0;
    metal(K, STEEL); K.rod([0.42, 0.9, -0.25], [0.42, 2.3, -0.25], 0.02, 0.012, 4);
    K.phase = 0.6; glow(K, 0xff5040, GLOW.blink); K.ball(0.42, 2.33, -0.25, 0.06, 0.06, 0.06, 6, 4); K.phase = 0;
    // probes
    for (const [px, pz] of [[-1.1, 0.5], [1.0, 0.7], [0.9, -0.6]]) {
      K.mat(0x2c2c38, 'plain'); K.tube(curve([[px * 0.4, 0.4, pz * 0.3], [px * 0.7, 0.03, pz * 0.8], [px, 0.2, pz]], 8), 0.02, 4);
      metal(K, 0xf0b030); K.cyl(px, 0, pz, 0.07, 0.09, 0.3, 8); metal(K); K.cyl(px, 0.3, pz, 0.1, 0.06, 0.08, 8);
    }
    const w = K.world(0, 1.3, 0.4); C.lightAt(w.x, w.y, w.z, 0x50f0a0, 0.7, 3.5);
  });
}

export function surveyor(C, x, z, ry, kind = 0) {
  C.at(x, z, ry, (K) => {
    K.push(0, 0, 0, 0, 0, 0, 1.25);
    if (kind) telescope(K); else { theodolite(K); metal(K, 0xf0b030); K.box(0, 1.52, 0, 0.2, 0.2, 0.22, { b: 0.03 }); metal(K, 0x3a3e4a); K.rod([0, 1.64, -0.25], [0, 1.67, 0.3], 0.07, 0.08, 10, { bottom: true }); }
    K.pop();
    if (!kind) {
      // ranging pole
      for (let i = 0; i < 8; i++) { K.mat(i % 2 ? 0xf8f0e0 : 0xd8402e, 'plain'); K.cyl(0.9, i * 0.25, -0.5, 0.035, 0.035, 0.25, 6, { b: 0 }); }
      metal(K, 0x5a7a8a); K.rbox(-0.7, 0.18, 0.2, 0.6, 0.36, 0.4, 0, 0.4, 0, { b: 0.04 });
    }
  });
}

/** Listening horn on a tripod. */
export function listeningHorn(C, x, z, ry) {
  C.at(x, z, ry, (K) => {
    wood(K, TIMBER_D); for (let i = 0; i < 3; i++) { const a = i * 2.094; K.rod([0, 1.3, 0], [Math.cos(a) * 0.6, 0, Math.sin(a) * 0.6], 0.045, 0.04, 5); }
    K.push(0, 1.5, -0.4, 0, 1.75);
    metal(K, BRASS);
    const pr = [[0.06, 0], [0.08, 0.35], [0.14, 0.7], [0.26, 1.0], [0.45, 1.2], [0.5, 1.25]];
    K.lathe(0, 0, 0, pr, 16); K.lathe(0, 0, 0, pr.map(([r, y]) => [r * 0.95, y, 0.6]).reverse(), 16);
    K.pop();
    metal(K, 0x5a7a8a); K.box(0.7, 0.25, -0.3, 0.5, 0.5, 0.4, { b: 0.04 });
    K.mat(0xf6f0e0, 'plain'); disc(K, 0.7, 0.3, -0.1, 0.13, 0.02, 12, 0);
    K.mat(0xd8402e, 'plain'); K.rbox(0.72, 0.33, -0.075, 0.02, 0.12, 0.01, 0, 0, -0.6, { b: 0 });
  });
}

export function campStores(C, x, z, ry) {
  C.at(x, z, ry, (K) => {
    crate(K, 1.0, 0xc08a55); K.at(1.05, 0, 0.2, 0.3, () => crate(K, 0.8, 0xb07a4a)); K.at(0.05, 1.0, -0.05, -0.25, () => crate(K, 0.7, 0xc8985e));
    // sample trays
    K.at(-1.1, 0, 0.1, -0.2, () => {
      crate(K, 0.8, 0xb07a4a);
      wood(K, TIMBER_L); K.box(0, 0.86, 0, 0.9, 0.12, 0.7);
      for (let i = 0; i < 6; i++) { K.mat([0x7a4a30, 0xc88a50, 0xe0b47a, 0xa85a3a, 0x8a8a70, 0xd0a080][i], 'soil'); K.ball(-0.28 + (i % 3) * 0.28, 0.93, i < 3 ? -0.16 : 0.16, 0.11, 0.07, 0.11, 7, 4); }
    });
    K.at(0.2, 0, -1.0, 0, () => barrel(K, 1.1, 0x6a8a9a));
    // core samples in a rack
    K.push(-0.9, 0, -0.9, 0.2);
    wood(K, TIMBER_D); K.box(0, 0.5, 0, 1.1, 0.08, 0.4); for (const s of [-1, 1]) K.box(s * 0.5, 0.5, 0, 0.08, 1.0, 0.3);
    for (let i = 0; i < 4; i++) for (let k = 0; k < 5; k++) { K.mat([0x6a4030, 0xa86a40, 0xd8a868, 0xb5653c, 0x8a7a60][(i + k) % 5], 'soil'); K.cyl(-0.36 + i * 0.24, 0.1 + k * 0.26, 0, 0.09, 0.09, 0.26, 8, { b: 0 }); }
    K.pop();
    sack(K, 1.0, 0, -0.7, 0.9);
  });
}

export function campfire(C, x, z) {
  const K = C.K;
  for (let i = 0; i < 10; i++) { const a = (i / 10) * 6.283; stone(C, C.small, x + Math.cos(a) * 0.65, 0.08, z + Math.sin(a) * 0.65, 0.2); }
  K.push(x, 0, z, 0);
  wood(K, 0x5a3a2a); for (let i = 0; i < 4; i++) { const a = i * 1.57 + 0.4; K.rod([Math.cos(a) * 0.45, 0.05, Math.sin(a) * 0.45], [0, 0.4, 0], 0.07, 0.05, 5); }
  glow(K, 0xff7020, FX.glow); K.ball(0, 0.1, 0, 0.35, 0.1, 0.35, 8, 4);
  for (let i = 0; i < 5; i++) { const a = i * 1.26, d = i ? 0.14 : 0, h = i ? 0.4 : 0.65; glow(K, i ? 0xff8030 : 0xffc050, FX.glow); K.lathe(Math.cos(a) * d, 0.12, Math.sin(a) * d, [[0.05, 0], [0.14, h * 0.3], [0.08, h * 0.65], [0, h]], 6); }
  metal(K); for (let i = 0; i < 3; i++) { const a = i * 2.09; K.rod([Math.cos(a) * 0.8, 0, Math.sin(a) * 0.8], [0, 1.6, 0], 0.025, 0.025, 4); }
  K.rod([0, 1.6, 0], [0, 1.2, 0], 0.012, 0.012, 3);
  metal(K, 0xc8603c); K.lathe(0, 0.85, 0, [[0, 0], [0.18, 0.02], [0.24, 0.15], [0.16, 0.3], [0.08, 0.34], [0, 0.38]], 12); K.rod([0.18, 1.0, 0], [0.36, 1.12, 0], 0.05, 0.03, 6);
  for (const [a, d] of [[2.6, 1.7], [0.9, 1.7]]) { const cx = Math.cos(a) * d, cz = Math.sin(a) * d, tx = -Math.sin(a) * 0.7, tz = Math.cos(a) * 0.7; wood(K, TIMBER_D); K.rod([cx - tx, 0.22, cz - tz], [cx + tx, 0.22, cz + tz], 0.24, 0.22, 9, { bottom: true }); }
  K.pop();
  C.lightAt(x, 1.0, z, 0xff8a40, 2.4, 9); C.halo(x, 0.5, z, 2.3, 0xff8a40, 0.45, { flicker: 1 });
  for (let i = 0; i < many(16); i++) C.mote(x + C.r(-0.2, 0.2), C.r(0.8, 2.4), z + C.r(-0.2, 0.2), 0xff9040, { rise: 1.2, drift: 0.3, k: 4, s: 0.035 });
}

/** Staked excavation grid with a half-uncovered fossil. */
export function digGrid(C, x, z, ry) {
  const c = Math.cos(ry), s = Math.sin(ry), w = (u, v) => [x + u * c + v * s, z - u * s + v * c];
  const [mx, mz] = w(1.9, -0.6); mound(C, mx, mz, 0.9, 0.6, 0, { M: C.decor });
  C.at(x, z, ry, (K) => {
    K.mat(0x7a4e34, 'soil'); K.box(0, 0.02, 0, 2.4, 0.05, 1.8, { b: 0 });
    K.mat(0xa8704a, 'soil'); for (const q of [-1, 1]) { K.box(0, 0.06, q * 0.95, 2.6, 0.12, 0.16, { b: 0.05 }); K.box(q * 1.25, 0.06, 0, 0.16, 0.12, 2.0, { b: 0.05 }); }
    for (let i = 0; i <= 3; i++) for (let j = 0; j <= 2; j++) {
      const px = -1.2 + i * 0.8, pz = -0.9 + j * 0.9;
      if (i % 3 === 0 || j % 2 === 0) { wood(K, TIMBER_L); K.rod([px, 0, pz], [px, 0.4, pz], 0.03, 0.03, 4); K.mat(0xf07a28, 'cloth'); K.box(px + 0.08, 0.36, pz, 0.14, 0.08, 0.01, { b: 0 }); }
      K.mat(0xf0e6d0, 'rope');
      if (i < 3) K.rod([px, 0.25, pz], [px + 0.8, 0.25, pz], 0.012, 0.012, 3);
      if (j < 2) K.rod([px, 0.25, pz], [px, 0.25, pz + 0.9], 0.012, 0.012, 3);
    }
    K.push(-0.3, 0.08, 0.1, 0.2, -HP); fishBones(K, 1.5); K.pop();
    K.push(0.8, 0.1, -0.45, 0, -HP); ammonite(K, 0.28); K.pop();
    bucket(K, 1.7, 0.7); shovel(K, 1.8, 0.3, -0.5, 1, 0.3);
  });
}

// ---------------- treasure ----------------

function coin(K, x, y, z, r = 0.09) { K.push(x, y, z, K.R() * 6, K.rnd(-0.5, 0.5), K.rnd(-0.5, 0.5)); gold(K); K.cyl(0, 0, 0, r, r, 0.025, 7, { b: 0 }); K.pop(); }
function jewel(K, x, y, z, r, col) { K.push(x, y, z, K.R() * 6, -1.1); gem(K, polyPts(r, 6), r * 0.5, col, GLOW.soft); K.pop(); }
const JEWELS = [0xff4a6a, 0x40e0a0, 0x50b0ff, 0xc070ff];

/** Heap of coins. */
export function hoard(C, x, z, r, h, o = {}) {
  const K = C.K, y = C.ground(x, z), ph = C.r(0, 6);
  const H = (q) => h * Math.pow(Math.max(0, 1 - q * q), 1.4);
  gold(K, 0xd89820);
  K.grid(segs(20, 12), 7, (u, v) => { const a = u * 6.2832, q = 1 - v, w = 1 + 0.1 * Math.sin(a * 3 + ph); return [x + Math.cos(a) * r * q * w, y + H(q) - 0.03, z + Math.sin(a) * r * q * w, 0.7 + v * 0.4]; }, { n: (p, n) => (n[1] < 0 ? [-n[0], -n[1], -n[2]] : n) });
  for (let i = 0, n = many(70 * r + 10); i < n; i++) { const a = C.r(0, 6.28), q = Math.sqrt(C.R()) * 1.25; coin(K, x + Math.cos(a) * r * q, y + H(q) + 0.01, z + Math.sin(a) * r * q, C.r(0.08, 0.13)); }
  for (let i = 0; i < 3 + r * 3; i++) { const a = C.r(0, 6.28), q = C.r(0.2, 0.9); jewel(K, x + Math.cos(a) * r * q, y + H(q) + 0.08, z + Math.sin(a) * r * q, C.r(0.1, 0.17), C.pick(JEWELS)); }
  for (let i = 0; i < many(5 + r * 5); i++) { const a = C.r(0, 6.28), q = C.r(0, 1); C.glint(x + Math.cos(a) * r * q, y + H(q) + 0.2, z + Math.sin(a) * r * q, C.r(0.35, 0.7)); }
  if (o.light !== 0) { C.lightAt(x, y + h + 1, z + 0.5, 0xffb840, o.light ?? 1.4, 4 + r * 2.5); C.halo(x, y + h, z, r * 1.8, 0xffb840, 0.16); }
  return (q) => y + H(q);
}

export function goblet(K, x, y, z, s = 1) {
  K.push(x, y, z, 0, 0, 0, s); gold(K);
  K.lathe(0, 0, 0, [[0.14, 0], [0.14, 0.03], [0.04, 0.08], [0.035, 0.22], [0.14, 0.3], [0.17, 0.48], [0.15, 0.48], [0.1, 0.34], [0, 0.33]], 12);
  K.pop();
}
export function crown(K, x, y, z, s = 1) {
  K.push(x, y, z, 0.3, 0.25, 0.15, s); gold(K);
  K.lathe(0, 0, 0, [[0.3, 0], [0.32, 0.16], [0.29, 0.16], [0.28, 0]], 16);
  for (let i = 0; i < 8; i++) { const a = (i / 8) * 6.283; gold(K); K.rod([Math.cos(a) * 0.31, 0.14, Math.sin(a) * 0.31], [Math.cos(a) * 0.36, 0.4, Math.sin(a) * 0.36], 0.07, 0.01, 4); glow(K, JEWELS[i % 4]); K.ball(Math.cos(a) * 0.33, 0.08, Math.sin(a) * 0.33, 0.045, 0.045, 0.045, 6, 4); }
  K.pop();
}

/** Open chest spilling gold. */
export function treasureChest(C, x, z, ry) {
  C.at(x, z, ry, (K) => {
    K.push(0, 0, 0, 0, 0, 0, 1.25);
    K.mat(0x8a4a2c, 'planks'); K.box(0, 0.35, 0, 1.3, 0.7, 0.8, { b: 0.03, ao: 0.3 });
    gold(K); for (const s of [-0.45, 0.45]) K.box(s, 0.36, 0, 0.1, 0.72, 0.84, { b: 0.01 });
    K.box(0, 0.68, 0, 1.34, 0.07, 0.84, { b: 0.01 }); K.box(0, 0.52, 0.42, 0.2, 0.24, 0.05);
    gold(K, 0xf0b030); K.ball(0, 0.72, 0, 0.6, 0.2, 0.36, 12, 6, { wob: 0.1 });
    for (let i = 0; i < 14; i++) coin(K, K.rnd(-0.5, 0.5), 0.86 - 0.05, K.rnd(-0.25, 0.25));
    for (let i = 0; i < 4; i++) jewel(K, -0.4 + i * 0.27, 0.9, K.rnd(-0.1, 0.15), 0.09, JEWELS[i]);
    K.push(0, 0.7, -0.4, 0, -1.25);
    K.push(0, 0, 0.4, 0, 0, HP);
    K.mat(0x8a4a2c, 'wood'); K.lathe(0, -0.65, 0, [[0.4, 0], [0.4, 1.3]], 10, { a0: -HP, arc: Math.PI }); K.lathe(0, -0.65, 0, [[0.37, 1.3, 0.5], [0.37, 0, 0.5]], 10, { a0: -HP, arc: Math.PI });
    gold(K); for (const s of [-0.45, 0.45]) K.lathe(0, s - 0.05, 0, [[0.42, 0], [0.42, 0.1]], 10, { a0: -HP, arc: Math.PI });
    K.pop();
    K.mat(0x7a4a2c, 'wood'); for (const s of [-1, 1]) { const pts = Array.from({ length: 7 }, (_, i) => { const a = (i / 6) * Math.PI; return [s * 0.65, Math.sin(a) * 0.4, 0.4 + Math.cos(a) * 0.4]; }); K.face(pts, [s, 0, 0]); K.face(pts, [-s, 0, 0], 0.6); }
    K.pop(); K.pop();
    const w = K.world(0, 1.3, 0.2);
    C.lightAt(w.x, w.y + 0.4, w.z + 0.5, 0xffb840, 1.3, 6); C.halo(w.x, w.y, w.z, 1.8, 0xffb840, 0.2);
    for (let i = 0; i < 5; i++) C.glint(w.x + C.r(-0.6, 0.6), w.y + C.r(-0.2, 0.3), w.z + C.r(-0.3, 0.4), C.r(0.4, 0.7));
  });
}

/** Clay amphorae, one tipped and spilling coins. */
export function urns(C, x, z, ry) {
  const pr = [[0.15, 0, 0.7], [0.3, 0.2, 0.85], [0.42, 0.55], [0.38, 0.8], [0.18, 1.0], [0.16, 1.15], [0.24, 1.22], [0.2, 1.24], [0.13, 1.15, 0.4], [0, 1.0, 0.3]];
  const urn = (K, col) => {
    K.mat(col, 'clay'); K.lathe(0, 0, 0, pr, 14);
    gold(K); K.lathe(0, 0.6, 0, [[0.425, 0], [0.415, 0.08]], 14);
    K.mat(col, 'clay'); for (const s of [-1, 1]) K.tube(curve([[s * 0.16, 1.08, 0], [s * 0.42, 1.1, 0], [s * 0.36, 0.8, 0]], 6), 0.04, 5);
  };
  C.at(x, z, ry, (K) => {
    K.push(0, 0, 0, 0.3, 0, 0, 1.3); urn(K, 0xc8703e); K.pop();
    K.push(0.95, 0, -0.3, 1, 0, 0, 1.0); urn(K, 0xa85a3a); K.pop();
    K.push(-0.9, 0.38, 0.5, 0.6, 0, 1.75, 1.0); urn(K, 0xd08a50); K.pop();
    goblet(K, 0.7, 0, 0.7, 1.3);
  });
}

export { coin, jewel };
