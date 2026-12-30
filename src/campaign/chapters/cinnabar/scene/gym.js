import * as THREE from 'three';
import { G } from '../../../../state.js';
import { rng, clamp, lerp, smooth, damp, ease } from '../../../../core.js';
import { POST, QUALITY } from '../../../../hd/shared.js';
import { contours, rim } from '../../../../hd/arenas/water/deck.js';
import { Kit, K8, TAU, count, seg, surf, addMesh, metal, glow, prism, basalt, horn, flameBadge, plaque, boulder, archRing, archWall, archPts } from '../../../../hd/arenas/more/magma/kit.js';
import { makeField } from '../../../../hd/arenas/more/magma/mat.js';
import { Flows } from '../../../../hd/arenas/more/magma/lava.js';
import { Cloth } from '../../../../hd/arenas/more/magma/cloth.js';
import { brazier } from '../../../../hd/arenas/more/magma/forge.js';
import { makeHalos, makeSparks, makeSmoke, makeSpouts, makeBubbles } from '../../../../hd/arenas/more/magma/fx.js';
import { GYM } from '../layout/gym.js';
import { has } from '../util.js';
import { P, ROCKS, LAVA_Y, WX, NZ, SZ, BRIDGE, DAIS_H, rooms, deck } from './gym-plan.js';
import { hallState, forgeMat, floorMat, lavaLake, screens, lampMat } from './gym-mat.js';
import { groups, flames as makeFlames, fireWall, bursts, glows, alarmBeams, shimmer } from './gym-fx.js';
import * as pr from './gym-props.js';

// Cinnabar Gym: basalt chambers over a lake of lava inside a working forge.
// Scenery contract: ../../../README.md and ../scene.js.

const HP = Math.PI / 2, NQ = GYM.quiz.length;
const ARENA = rooms[NQ];
const FORGE_Z = ARENA.z0 - 1.2; // front of the great forge

function build(ctx) {
  const { A, D } = ctx, Sc = A.scene, R = rng(126), rnd = (a, b) => a + R() * (b - a);
  const S = hallState(), GR = groups();
  const W = new Kit(41), K = new Kit(42), H = new Kit(43), L = new Kit(44);
  const flows = new Flows(), cloth = new Cloth();
  const flames = [], fires = [], halos = [], smoke = [], spouts = [], hot = [], rocks = [], haze = [], sparks = [], movers = [];
  const [dx, dz, dr] = GYM.dais;

  const halo = (x, y, z, r, k = 1, push = 1) => halos.push({ x, y, z, r, c: [0.36 * k, 0.12 * k, 0.03 * k], push });
  const flame = (x, y, z, s, o = {}) => { const f = { x, y, z, s, tall: 1.1, ...o }; flames.push(f); return f; };
  const fire = (Kt, x, y, z, s = 0.8, h = 1.2, g = 0) => {
    const f = brazier(Kt, x, y, z, s, h); f.g = g; flames.push(f);
    fires.push({ x, y: Math.max(0.5, f.y), z, r: 6.5 * s, i: 0.75 });
    halo(x, f.y + 0.9 * s, z, 2.6 * s, 1, s);
    return f;
  };
  const isle = (x, z, r) => rocks.push([x, z, r]);
  const fall = (x, top, z, w, fx, fz, reach = 1, bottom = LAVA_Y - 0.1, splash = true) => {
    flows.fall(x, top, z, bottom, w, fx, fz, reach);
    const ex = x + fx * reach, ez = z + fz * reach;
    halo(ex, bottom + 0.8, ez, 1.6 + w, 0.8, 1);
    if (splash) {
      hot.push([ex, ez, 1.5 + w]); fires.push({ x: ex, y: 1.5, z: ez, r: 6 + w, i: 0.7 });
      spouts.push({ x: ex, y: bottom, z: ez, h: 1.1, spread: w * 0.8, n: 10, s: 0.14, rate: 0.6, always: true });
      haze.push({ x: ex, y: bottom, z: ez, w: w + 1, h: 4, a: 1.2 });
    }
  };
  const mover = (fn, x, y, z, ry, tick, mat) => { const k = new Kit(movers.length + 60); fn(k); movers.push({ k, x, y, z, ry, tick, mat }); };

  // ---------------------------------------------------------------- decks
  const loops = contours((x, z) => Math.max(deck(x, z), z - (SZ - 2), NZ - 0.5 - z), -13.07, NZ - 1.03, 13.1, SZ, 0.2);
  const floorGeos = loops.map((l) => new THREE.ShapeGeometry(new THREE.Shape(l.map(([x, z]) => new THREE.Vector2(x, -z)))).rotateX(-HP));
  for (const l of loops) {
    surf(W, P.basaltDark, K8.brick); rim(W, deck, l, [[0.2, LAVA_Y - 0.3, 0.7], [0.1, -0.25, 1]]);
    surf(W, P.basaltLight, K8.cut); rim(W, deck, l, [[0.1, -0.26, 0.8], [0.15, -0.22, 0.9], [0.15, -0.05], [0.1, 0.0], [-0.06, 0.0]]);
  }
  // low kerbs along every edge that drops into the lava
  const kerb = (x0, z0, x1, z1, h = 0.32) => {
    const len = Math.hypot(x1 - x0, z1 - z0); if (len < 0.6) return;
    const n = Math.max(1, Math.round(len / 1.6)), ry = Math.atan2(x1 - x0, z1 - z0), st = len / n;
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n;
      W.push(lerp(x0, x1, t), 0, lerp(z0, z1, t), ry);
      surf(W, W.vary(i % 2 ? P.basalt : P.basaltLight, 0.06)); W.box(0, h / 2, 0, 0.42, h, st - 0.05, { b: 0.06, skip: 'y' });
      if (i % 2 === 0) { metal(W, P.bronze); W.box(0, h + 0.01, 0, 0.16, 0.03, st * 0.5, { b: 0 }); }
      W.pop();
    }
  };
  const run = (x0, x1, z, gap, gw, h) => { if (gap === null) kerb(x0, z, x1, z, h); else { kerb(x0, z, gap - gw, z, h); kerb(gap + gw, z, x1, z, h); } };
  rooms.forEach((r, i) => {
    const c = 0.7, zn = r.z0 + 0.3, zs = r.z1 - 0.3;
    for (const s of [-1, 1]) kerb(s * (r.hw - 0.1), r.z0 + c, s * (r.hw - 0.1), r.z1 - c);
    const out = GYM.quiz[i], inn = GYM.quiz[i - 1];
    // the far kerb stays a flat brass strip so the lava beyond it shows
    if (out) for (const [a, b] of [[r.x0 + c, out.door[0] - 3.0], [out.door[0] + 3.0, r.x1 - c]]) { metal(W, P.bronze); W.box((a + b) / 2, 0.04, zn - 0.05, b - a, 0.08, 0.2, { b: 0.02 }); }
    if (inn) run(r.x0 + c, r.x1 - c, zs, inn.door[0], BRIDGE + 0.3, 0.22);
    else run(r.x0 + c, r.x1 - c, zs, GYM.enter[0], 2.7, 0.22);
    if (!out) for (const s of [-1, 1]) kerb(s * 7.6, zn, s * (r.hw - c), zn, 0.3);
    // braziers on piers where each channel meets the side rivers
    if (out) for (const s of [-1, 1]) {
      const x = s * (r.hw + 0.9), z = out.door[1];
      pr.pier(K, x, z, 0.85, 0.1); isle(x, z, 0.9);
      fire(K, x, 0.1, z, 0.85, 1.0);
    }
  });

  // ---------------------------------------------------------------- entrance
  {
    const z1 = rooms[0].z1;
    for (const s of [-1, 1]) {
      kerb(s * 2.65, z1 + 0.8, s * 2.65, SZ - 3);
      // guardian statues beside the way in
      const x = s * 7.6, z = z1 - 3.2;
      K.at(x, 0, z, -s * 0.55, () => { K.push(0, 0, 0, 0, 0, 0, 0.9); pr.statue(K); K.pop(); });
      A.circ(x, z, 0.75);
    }
    metal(W, P.gold); W.box(0, 0.015, z1 - 0.3, 3.4, 0.03, 0.14, { b: 0 });
    glow(W, 0xffb050, 0.5); W.box(0, 0.02, z1 - 0.55, 2.4, 0.03, 0.08, { b: 0 });
  }

  // ---------------------------------------------------------------- hall walls
  const WH = 13, depth = SZ - NZ, mz = (SZ + NZ) / 2;
  for (const s of [-1, 1]) {
    surf(W, P.brick, K8.brick); W.box(s * (WX + 0.5), WH / 2 - 1, mz, 1, WH + 2, depth + 2, { b: 0, ao: 0.3 });
    surf(W, P.basaltDark); W.box(s * (WX - 0.2), 0, mz, 0.6, 3, depth, { b: 0.06 });
    surf(W, P.basaltLight); W.box(s * (WX - 0.3), 1.6, mz, 0.8, 0.3, depth, { b: 0.06 }); W.box(s * (WX - 0.3), 9.2, mz, 0.9, 0.5, depth, { b: 0.08 });
    surf(W, P.basaltDark, K8.brick); W.box(s * (WX + 0.6), WH + 8, mz, 1, 18, depth + 2, { b: 0 });
    pr.pipe(W, [[s * (WX - 0.55), 8.5, SZ], [s * (WX - 0.55), 8.5, mz], [s * (WX - 0.55), 8.5, NZ + 1]], 0.22);
  }
  surf(W, P.brick, K8.brick); W.box(0, 12, NZ - 0.5, WX * 2 + 2, 28, 1, { b: 0, ao: 0.3 });
  surf(W, P.basaltDark); for (const s of [-1, 1]) W.box(s * (WX + 12), -0.5, mz, 22, 1, depth + 20, { b: 0 });

  const BAY = 6, bays = [];
  for (let z = 34; z > NZ + 2; z -= BAY) bays.push(z);
  for (const s of [-1, 1]) bays.forEach((z, i) => {
    const ry = -s * HP;
    // buttress
    W.push(s * WX, 0, z + BAY / 2, ry);
    surf(W, P.basaltDark); W.extrude([[-0.8, -1.2], [0.8, -1.2], [0.65, 10], [-0.65, 10]], 0, 1.1, { b: 0.1, back: false });
    metal(W, P.iron); for (const y of [2.2, 5.5, 8.2]) W.box(0, y, 0.6, 1.7, 0.25, 1.2, { b: 0.04 });
    glow(W, 0xff6a20, 0.6); W.box(0, 3.85, 1.11, 0.14, 2.4, 0.04, { b: 0 });
    W.pop();
    if (i % 2 === 0 && z < 30) {
      const bx = s * (WX - 2.0), bz = z + BAY / 2;
      metal(W, P.iron); W.rod([s * (WX - 0.8), 7.6, bz], [bx - s * 0.2, 7.6, bz], 0.07, 0.07, 6);
      W.push(bx, 7.5, bz, -s * 0.7); cloth.hang(W, 0, 0, 0, 1.5, 3.6, i % 4 ? 0x3a2a36 : 0xa82a24, 0, 0.5); W.pop();
    }
    W.push(s * WX, 0, z, ry);
    surf(W, P.basalt, K8.brick); W.push(0, 1.7, 0); archWall(W, BAY - 1.2, 7.3, 3.2, 6.2, -0.1, 0.4, 0.05); W.pop();
    archRing(W, 0, 1.7 + 4.6, 0.45, 1.6, 0.45, 0.35, { n: 9, col: P.basaltLight, key: P.bronze });
    const kind = i % 3;
    if (kind === 1) {
      // furnace window
      surf(W, P.ember, K8.lava); W.push(0, 1.7, 0); W.extrude(archPts(3.3, 6.3), 0, 0.05, { b: 0, back: false }); W.pop();
      metal(W, P.ironDark);
      for (let k = -2; k <= 2; k++) W.box(k * 0.6, 4.6, 0.15, 0.14, 5.9 - Math.abs(k) * 0.3, 0.14, { b: 0 });
      for (const y of [3.4, 5.2, 6.4]) W.box(0, y, 0.15, 3.3, 0.14, 0.14, { b: 0 });
      fires.push({ x: s * (WX - 1.5), y: 4, z, r: 7, i: 0.6 }); halo(s * (WX - 0.5), 4.5, z, 4, 0.7, 1);
    } else if (kind === 2) {
      // spout pouring into the side river
      surf(W, P.obsidian, K8.glass); W.push(0, 1.7, 0); W.extrude(archPts(3.3, 6.3), 0, 0.05, { b: 0, back: false }); W.pop();
      surf(W, P.basaltLight); W.box(0, 4.3, 0.8, 2.4, 0.5, 1.8, { b: 0.08 });
      for (const e of [-1, 1]) W.box(e * 1.05, 4.75, 0.8, 0.3, 0.5, 1.8, { b: 0.06 });
      surf(W, P.ember, K8.lava); W.box(0, 4.6, 0.85, 1.8, 0.1, 1.7, { b: 0 });
      W.push(0, 4.6, 0); W.extrude(archPts(1.8, 1.8), 0, 0.08, { b: 0, back: false }); W.pop();
      surf(W, P.basaltDark); W.beam([0, 2.2, 0.1], [0, 4.1, 1.4], 1.2, 0.5);
      fall(s * (WX - 1.7), 4.65, z, 1.7, -s, 0, 1.1);
    } else {
      surf(W, P.obsidian, K8.glass); W.push(0, 1.7, 0); W.extrude(archPts(3.3, 6.3), 0, 0.05, { b: 0, back: false }); W.pop();
      pr.emblem(W, 0, 5.0, 0.3, 0.95, 0.6);
    }
    W.pop();
  });

  // ---------------------------------------------------------------- forge works in the side rivers
  const SX = 12.9;
  const platform = (x, z, r, y = 0.1) => { pr.pier(K, x, z, r, y); isle(x, z, r); return y; };
  const smelt = (s, z) => {
    const x = s * (SX + 0.4); isle(x, z, 1.9);
    K.push(x, 0, z, -s * 0.75); const o = pr.smelter(K, 0.95); K.pop();
    flame(o.top.x, o.top.y, o.top.z, 0.6, { tall: 1.3 });
    smoke.push({ x: o.top.x, y: o.top.y + 0.8, z: o.top.z, s: 0.9, rise: 6, n: 6, drift: 1.5, a: 0.8 });
    fires.push({ x: o.mouth.x, y: 1.2, z: o.mouth.z, r: 6, i: 0.9 }); halo(o.mouth.x, o.mouth.y, o.mouth.z, 2.4, 1, 0.6);
  };
  const pour = (s, z) => {
    const x = s * (SX + 0.5), ry = -s * 1.0;
    K.push(x, 0, z, ry); const lip = K.world(...pr.crucible(K)); K.pop();
    isle(x, z, 1.0);
    fall(lip.x, lip.y, lip.z, 0.7, Math.sin(ry), Math.cos(ry), 0.7);
    pr.chain(K, [x, 3.4, z], [s * (WX - 0.5), 8.5, z - 1], 0.3);
  };
  const smithy = (s, z) => {
    const x = s * SX, y = platform(x, z, 2.0);
    K.at(x, y, z, -s * 0.6, () => {
      K.push(0, 0, 0.5); pr.anvil(K, 1.1); K.pop();
      K.push(0, 0, -1.0); pr.toolRack(K); K.pop();
      K.push(1.2, 0, -0.1, 0.4); pr.ingots(K, 3); K.pop();
      // quench barrel
      metal(K, P.iron); K.lathe(-1.3, 0, 0.1, [[0.35, 0, 0.7], [0.42, 0.4], [0.38, 0.8], [0.33, 0.8], [0.33, 0.7]], 12);
      surf(K, 0x3a6a8a, K8.glass); K.lathe(-1.3, 0.72, 0.1, [[0.34, 0], [0, 0]], 12);
    });
    sparks.push({ x, y: 1.6, z: z + 0.3, s: 0.6 });
    smoke.push({ x: x - s * 1.1, y: 0.9, z: z + 0.8, s: 0.4, rise: 2.5, n: 4, drift: 0.5, a: 0.5 });
  };
  const gears = (s, z) => {
    const x = s * (SX + 0.8), ry = -s * 0.8, c = Math.cos(ry), sn = Math.sin(ry);
    const at = (lx, lz = 0) => [x + c * lx + sn * lz, z - sn * lx + c * lz];
    K.push(x, 0, z, ry);
    surf(K, P.basaltDark, K8.brick); K.box(0, 0.2, -0.5, 4.4, 2.6, 1.4, { b: 0.1 });
    surf(K, P.basaltLight); K.box(0, 1.55, -0.5, 4.6, 0.25, 1.6, { b: 0.06 });
    metal(K, P.ironDark); K.box(-0.6, 3, -0.6, 0.5, 3, 0.5); K.box(1.3, 2.4, -0.6, 0.4, 2, 0.4); K.beam([-0.6, 4.2, -0.6], [1.3, 3.0, -0.6], 0.3, 0.3);
    pr.gauge(K, -1.2, 0.9, 0.22, 0.3); pr.valve(K, 1.2, 0.9, 0.35, 0.32);
    K.pop(); isle(x, z, 1.8);
    const [ax, az] = at(-0.6, -0.1), [bx, bz] = at(1.3, -0.1);
    mover((k) => pr.gear(k, 1.5, 16, 0.3), ax, 4.0, az, ry, (m, t) => { m.rotation.z = t * 0.5 * s; });
    mover((k) => pr.gear(k, 0.85, 9, 0.3, P.copper), bx, 2.95, bz, ry, (m, t) => { m.rotation.z = -t * 0.5 * s * (16 / 9) + 0.2; });
  };
  const crags = (s, z, h = 4) => {
    const x = s * (SX + 0.3);
    pr.columns(K, x, z, 1.9, h, 0.55); isle(x, z, 1.7);
    pr.emberCrystals(K, x - s * 1.5, LAVA_Y + 0.3, z + 1.0, 1.3, 5);
    boulder(K, x - s * 1.4, LAVA_Y - 0.2, z + 1.0, 0.8, 0.9, ROCKS[0]);
    fires.push({ x: x - s * 1.5, y: 0.5, z: z + 1, r: 4, i: 0.5 });
  };
  const vent = (s, z) => {
    const x = s * SX;
    surf(K, P.basaltDark, K8.rock, 0.6); K.lathe(x, LAVA_Y - 0.3, z, [[1.7, 0, 0.7], [1.0, 1.0], [0.8, 1.4], [0.55, 1.3, 0.6]], 9, { crease: 0.9 });
    surf(K, P.ember, K8.lava); K.lathe(x, LAVA_Y + 1.02, z, [[0.6, 0], [0, 0]], 9);
    isle(x, z, 1.4);
    flame(x, LAVA_Y + 1.0, z, 0.9, { tall: 1.8, pulse: R() + 0.01 });
    spouts.push({ x, y: LAVA_Y + 1.1, z, h: 3.5, spread: 1.6, n: 18, s: 0.2, rate: 0.2 });
    fires.push({ x, y: 1.5, z, r: 6, i: 0.8 }); halo(x, 1.5, z, 3, 1, 1);
    haze.push({ x, y: 0.5, z, w: 1.8, h: 5, a: 1.3 });
  };
  const WORKS = [[crags, smithy], [pour, smelt], [gears, vent], [smelt, pour]];
  GYM.quiz.forEach((q, i) => {
    const z = rooms[i].cz;
    WORKS[i][0](-1, z + (i % 2 ? 0.8 : -0.5)); WORKS[i][1](1, z + (i % 2 ? -0.6 : 0.8));
  });
  crags(-1, 33, 3); crags(1, 34, 3);
  for (const s of [-1, 1]) vent(s * 1.05, -26);

  // stepping stones and low vents in the cross channels
  GYM.quiz.forEach((q, i) => {
    const [qx, qz] = q.door;
    for (let x = -8.5; x <= 8.5; x += 2.6) {
      if (Math.abs(x - qx) < 4.2) continue;
      const k = Math.round(x * 3 + i);
      if (k % 3 === 0) {
        surf(K, P.basaltDark, K8.rock, 0.5); prism(K, x, LAVA_Y - 0.3, qz, 0.55, 0.55, { b: 0.1, rot: k });
        surf(K, P.ember, K8.lava); prism(K, x, LAVA_Y + 0.24, qz, 0.36, 0.03, { b: 0, rot: k });
        isle(x, qz, 0.55);
        flame(x, LAVA_Y + 0.25, qz, 0.42, { tall: 1.1 });
        fires.push({ x, y: 0.3, z: qz, r: 4, i: 0.5 });
      } else if (k % 3 === 1) {
        surf(K, K.pick(ROCKS), K8.rock, 0.4); prism(K, x, LAVA_Y - 0.3, qz + rnd(-0.2, 0.2), rnd(0.35, 0.5), rnd(0.4, 0.55), { b: 0.08, rot: k, tilt: 0.1 });
        isle(x, qz, 0.45);
      }
    }
    for (const x of [-6, 0, 6]) if (Math.abs(x - qx) > 3) { haze.push({ x, y: LAVA_Y, z: qz, w: 3.2, h: 2.6, a: 1 }); fires.push({ x, y: 0, z: qz, r: 4.5, i: 0.45 }); }
  });
  for (const s of [-1, 1]) for (let z = 28; z > -36; z -= 8) { haze.push({ x: s * 12.5, y: LAVA_Y, z, w: 2.6, h: 4, a: 0.9 }); fires.push({ x: s * 12, y: 0, z, r: 5, i: 0.4 }); }

  // a little forge clutter tucked into the corners of each chamber
  GYM.quiz.forEach((q, i) => {
    const r = rooms[i];
    for (const s of [-1, 1]) {
      const x = s * (r.hw - 1.0), z = r.z0 + 1.0;
      if (Math.abs(x - q.door[0]) < 4.5) continue;
      A.circ(x, z, 0.75);
      K.at(x, 0, z, -s * 0.7, () => {
        const v = (i + (s > 0 ? 1 : 0)) % 3;
        if (v === 0) { pr.ingots(K, 3); K.push(0.1, 0, -0.75, 0.2); pr.ingots(K, 2); K.pop(); }
        else if (v === 1) { boulder(K, 0, -0.1, 0, 0.7, 0.7, ROCKS[1]); pr.emberCrystals(K, 0, 0.35, 0, 1.0, 5); }
        else { pr.anvil(K, 0.85); }
      });
      // a low bed of coals midway along each side
      const bx = s * (r.hw - 0.75), bz = r.cz + (i ? 0.8 : -1.2);
      A.rect(bx, bz, 0.45, 1.3);
      surf(K, P.basaltDark); K.box(bx, 0.2, bz, 0.9, 0.4, 2.6, { b: 0.06 });
      metal(K, P.bronze); K.box(bx, 0.4, bz, 0.98, 0.06, 2.68, { b: 0.02 });
      surf(K, P.ember, K8.lava); K.box(bx, 0.43, bz, 0.66, 0.04, 2.36, { b: 0 });
      for (let k = 0; k < 6; k++) boulder(K, bx + rnd(-0.2, 0.2), 0.4, bz - 1 + k * 0.4, 0.16, 0.16, 0x2a2028, { lo: true });
      for (const o of [-0.7, 0, 0.7]) flame(bx, 0.45, bz + o, 0.32, { tall: 1.0 });
      fires.push({ x: bx, y: 0.8, z: bz, r: 4.5, i: 0.6 }); halo(bx, 0.8, bz, 1.8, 0.7, 0.5);
      if (i > 0 && Math.abs(x - GYM.quiz[i - 1].door[0]) > 4.5) {
        const cz = r.z1 - 1.1;
        A.circ(x, cz, 0.7);
        boulder(K, x, -0.15, cz, 0.75, 0.8, ROCKS[(i + 2) % 4]); pr.emberCrystals(K, x, 0.35, cz, 0.8, 4);
      }
    }
  });

  // ---------------------------------------------------------------- quiz machines and doors
  const scr = [], glowList = [], burstList = [], beams = [];
  const quizzes = GYM.quiz.map((q, i) => {
    const [mx, mzz] = q.machine, [qx, qz] = q.door, grand = i === NQ - 1;
    K.at(mx, 0, mzz, 0, () => pr.quizMachine(K, L, i));
    K.at(qx, 0, qz, 0, () => pr.doorFrame(K, L, i, grand));
    for (const s of [-1, 1]) isle(qx + s * 2.5, qz, 0.7);
    scr.push({ i, c: [mx, pr.SCREEN.y, mzz + pr.SCREEN.z + 0.005], w: pr.SCREEN.w, h: pr.SCREEN.h, tilt: pr.SCREEN.tilt });
    const g0 = glowList.length;
    glowList.push({ x: mx, y: 1.7, z: mzz + 0.5, r: 1.5 }, { x: mx, y: pr.MARK_Y, z: mzz, r: 0.9 }, { x: qx - 2.5, y: 2.6, z: qz, r: 1.6 }, { x: qx + 2.5, y: 2.6, z: qz, r: 1.6 }, { x: qx, y: 1.2, z: qz + 0.4, r: 3.2 });
    beams.push({ x: qx - 2.5, y: 2.6, z: qz, i }, { x: qx + 2.5, y: 2.6, z: qz, i });
    burstList.push({ x: mx, y: 2.5, z: mzz, g: i + 1, n: 40, sp: 2.5, up: 5 }, { x: qx, y: 1.2, z: qz + 0.4, g: i + 1, n: 60, w: 3.5, sp: 3, up: 6 });
    // burst flames for a wrong answer
    for (const s of [-1, 1]) {
      flame(mx + s * 0.42, 2.72, mzz - 0.25, 0.4, { g: i + 1, tall: 2.2 });
      flame(qx + s * 2.5, 2.6, qz, 0.7, { g: i + 1, tall: 1.6 });
      flame(qx + s * 3.6, LAVA_Y, qz, 1.0, { g: i + 1, tall: 1.7 });
      flame(qx + s * 1.2, 0.1, qz + 0.5, 1.0, { g: i + 1, tall: 1.2 });
    }
    fires.push({ x: qx, y: 1, z: qz + 1, r: 4.5, i: 0.35 });
    const b = D.blocks.find((o) => o.quiz === i);
    return { q, i, mx, mz: mzz, qx, qz, grand, g0, key: b?.key, open: 0, t: -1, wrong: -1, latch: false, solved: false };
  });

  // ---------------------------------------------------------------- Blaine's arena
  A.ground = (x, z) => DAIS_H * clamp((dr + 0.4 - Math.hypot(x - dx, z - dz)) / 0.4, 0, 1);
  const daisGeo = new THREE.CircleGeometry(dr, 64).rotateX(-HP).translate(dx, DAIS_H, dz);
  surf(W, P.basaltDark); W.lathe(dx, 0, dz, [[dr + 0.4, 0], [dr + 0.05, DAIS_H], [dr - 0.02, DAIS_H]], 64);
  glow(W, 0xff6a20, 0.6); W.lathe(dx, 0, dz, [[dr + 0.3, 0.035], [dr + 0.2, 0.065]], 64);
  for (const s of [-1, 1]) {
    // great braziers flanking the dais
    const bx = s * 6.6, bz = dz - 1.5;
    surf(K, P.basaltDark); prism(K, bx, 0, bz, 1.25, 0.35, { n: 8, rot: Math.PI / 8, b: 0.08 });
    fire(K, bx, 0.35, bz, 1.25, 1.0, 6); A.circ(bx, bz, 1.2);
    // smaller pair guarding the approach
    fire(K, s * 4.6, 0, ARENA.z1 - 1.6, 0.7, 1.1, 6); A.circ(s * 4.6, ARENA.z1 - 1.6, 0.5);
    // obsidian obelisks along the sides
    for (const z of [-27, -31.5]) {
      const x = s * (ARENA.hw - 1.1);
      surf(K, P.basaltDark); prism(K, x, 0, z, 0.8, 0.4, { n: 4, rot: Math.PI / 4 });
      surf(K, P.obsidian, K8.glass); prism(K, x, 0.4, z, 0.55, 2.6, { n: 4, rot: Math.PI / 4, top: 0.6, b: 0.05 });
      prism(K, x, 3.0, z, 0.33, 0.6, { n: 4, rot: Math.PI / 4, top: 0.05, b: 0 });
      metal(K, P.gold); prism(K, x, 0.9, z, 0.55, 0.14, { n: 4, rot: Math.PI / 4, b: 0.02 }); prism(K, x, 2.6, z, 0.42, 0.12, { n: 4, rot: Math.PI / 4, b: 0.02 });
      L.phase = NQ; L.fx = 0; L.sway = 0;
      L.extrude([[x, 1.4], [x + 0.14, 1.8], [x, 2.2], [x - 0.14, 1.8]], z + 0.3, z + 0.4, { b: 0 });
      A.circ(x, z, 0.7);
    }
  }
  // ring of jets around the dais for the challenge and for victory
  for (let k = 0; k < 10; k++) {
    const a = (k / 10) * TAU + TAU / 20, x = dx + Math.sin(a) * (dr + 0.25), z = dz + Math.cos(a) * (dr + 0.25);
    if (Math.cos(a) > 0.5) continue;
    flame(x, 0, z, 0.85, { g: 5, tall: 1.3 });
    if (Math.cos(a) < 0.2) flame(x, 0, z, 0.35, { g: 7, tall: 1.2 });
  }
  burstList.push({ x: dx, y: 0.3, z: dz - 1, g: 5, n: 140, w: 10, d: 6, sp: 3, up: 8 });
  const arenaGlow = glowList.length;
  glowList.push({ x: 0, y: 3.9, z: FORGE_Z + 0.5, r: 7 });

  // ---------------------------------------------------------------- the great forge
  {
    const Z = FORGE_Z;
    H.push(0, 0, Z);
    // hearth steps and the plaque plinth
    surf(H, P.basaltDark); H.box(0, 0.2, -1.2, 13, 0.4, 4.4, { b: 0.08 });
    surf(H, P.basalt); H.box(0, 0.6, -1.5, 12, 0.4, 3.8, { b: 0.08 });
    surf(H, P.basaltLight); H.box(0, 0.75, 0.3, 6.4, 1.5, 0.9, { b: 0.08 });
    metal(H, P.bronze); H.box(0, 1.55, 0.3, 6.7, 0.14, 1.1, { b: 0.04 });
    // trough of fire behind the plinth
    surf(H, P.ember, K8.lava); H.box(0, 0.82, -1.3, 10, 0.06, 1.8, { b: 0 });
    // the furnace mouth
    surf(H, P.basaltDark, K8.brick); H.push(0, 0.6, 0); archWall(H, 13, 12, 8.4, 9.6, -3.6, -2.2, 0.12); H.pop();
    surf(H, 0x1c1018, K8.plain); H.push(0, 0.6, 0); H.extrude(archPts(8.6, 9.8), -3.7, -3.6, { b: 0, back: false }); H.pop();
    archRing(H, 0, 0.6 + 5.4, -2.1, 4.2, 0.9, 0.7, { n: 13, col: P.basaltLight, key: P.gold });
    for (const s of [-1, 1]) {
      surf(H, P.basaltLight); H.box(s * 4.65, 3.3, -2.1, 0.9, 5.4, 0.8, { b: 0.08 });
      // buttress pylons
      surf(H, P.basalt); H.extrude([[s * 5.2, 0], [s * 7.4, 0], [s * 6.8, 7.5], [s * 5.6, 8.5]], -3.2, -0.6, { b: 0.15 });
      metal(H, P.bronze); for (const y of [1.6, 4.2, 6.6]) H.box(s * 6.25, y, -0.58, 2.0 - y * 0.1, 0.25, 0.14, { b: 0.03 });
      glow(H, 0xff6a20, 0.65); for (const y of [2.9, 5.4]) H.extrude([[s * 6.25, y - 0.7], [s * 6.25 + 0.3, y], [s * 6.25, y + 0.7], [s * 6.25 - 0.3, y]], -0.62, -0.54, { b: 0, back: false });
      // horns sweeping up around the crest
      const pts = [[s * 6.2, 7.5, -1.8], [s * 7.2, 9.5, -1.8], [s * 6.4, 12, -1.8], [s * 4.2, 13.6, -1.6]];
      surf(H, P.obsidian, K8.glass); horn(H, pts, 1.0, { n: seg(18, 10), sides: 8 });
      metal(H, P.gold); H.lathe(s * 6.2, 7.9, -1.8, [[1.15, 0], [1.2, 0.15], [1.15, 0.4]], 10);
      // gilded wings of flame fanning out low, where the camera sees them
      for (let k = 0; k < 3; k++) {
        const a = 0.25 + k * 0.42, len = 2.6 - k * 0.3, ox = 2.9, oy = 1.5;
        metal(H, k % 2 ? P.bronze : P.gold);
        horn(H, [[s * ox, oy, 0.2], [s * (ox + Math.cos(a) * len * 0.55), oy + Math.sin(a) * len * 0.4, 0.2], [s * (ox + Math.cos(a) * len), oy + 0.5 + Math.sin(a) * len, 0.1]], 0.26, { n: 8, sides: 6 });
      }
    }
    // crest
    const BY = 3.9;
    surf(H, P.obsidian, K8.glass); pr.disc(H, 0, BY, -1.5, 1.8, 0.25, 32, 0.06);
    metal(H, P.iron); H.torus(0, BY, -1.5, 1.9, 0.2, seg(40, 24), 6);
    metal(H, P.gold); H.torus(0, BY, -1.3, 1.9, 0.09, seg(40, 24), 5);
    flameBadge(H, 0, BY - 0.1, -1.25, 1.35, { lit: 0.85 });
    metal(H, P.iron); H.box(0, 1.6, -1.6, 0.8, 2, 0.4);
    H.pop();
    mover((k) => {
      for (let i = 0; i < 16; i++) {
        metal(k, i % 2 ? P.bronze : P.gold); k.push(0, 0, 0, 0, 0, (i / 16) * TAU);
        k.extrude([[2.05, -0.22], [2.05 + (i % 2 ? 0.55 : 1.0), 0], [2.05, 0.22]], -0.08, 0.08, { b: 0.04 }); k.pop();
      }
    }, 0, BY, Z - 1.7, 0, (m, t, dt) => { m.rotation.z += dt * (0.12 + S.uSurge.value * 1.5); });
    const sign = plaque('CINNABAR GYM', 5.6, { bg: '#1e1418', fg0: '#fff0b0', fg1: '#ff8a30', edge: '#e0883a', gain: 1.1 });
    sign.position.set(0, 0.95, Z + 0.77); Sc.add(sign);
    for (const k of [-3, 3]) flame(k * 1.45, 0.8, Z - 1.1, 0.8, { g: 6, tall: 1.5 });
    flame(0, 2.5, Z - 2.4, 2.6, { g: 6, tall: 1.2 });
    fires.push({ x: 0, y: 3, z: Z, r: 13, i: 1.0 });
    halo(0, BY, Z - 0.5, 5, 0.5, 2);
    haze.push({ x: 0, y: 1, z: Z - 0.5, w: 6, h: 8, a: 1.4 });
    smoke.push({ x: 0, y: 8, z: Z - 2.5, s: 1.8, rise: 8, n: 6, spread: 4, drift: 1, a: 0.6 });
    sparks.push({ x: -2.5, y: 1.5, z: Z - 1, s: 1.6 }, { x: 2.5, y: 1.5, z: Z - 1, s: 1.6 });
    for (const s of [-1, 1]) flame(s * 6.25, 0.4, Z + 0.6, 0.8, { g: 5, tall: 2.4 });
  }

  // terraced lava falls either side of the forge
  for (const s of [-1, 1]) {
    const cx = s * 11.6, cz = NZ + 3.6, dir = Math.atan2(1, -s * 0.45), c = Math.cos(dir), d = Math.sin(dir);
    const tiers = [[3.3, 1.0], [2.3, 3.0], [1.4, 5.0]];
    isle(cx, cz, 3.4);
    tiers.forEach(([r, top], j) => {
      const off = j * 0.75, x = cx - c * off, z = cz - d * off, bot = j ? tiers[j - 1][1] - 0.1 : LAVA_Y - 0.1;
      surf(H, P.basaltDark, K8.rock, 0.6); H.lathe(x, 0, z, [[r + 0.3, -1.5, 0.7], [r, top - 0.2], [r - 0.15, top + 0.04], [r - 0.45, top - 0.15, 0.7]], seg(22, 14), { crease: 0.8 });
      surf(H, P.ember, K8.lava); H.lathe(x, 0, z, [[r - 0.3, top - 0.04], [0, top - 0.04]], 16);
      const arc = 1.3 - j * 0.12;
      flows.arc(x, top + 0.06, z, r - 0.1, dir - arc / 2, arc, bot, 0.5 + (top - bot) * 0.1);
      const n = Math.round(r * 4);
      for (let k = 0; k < n; k++) {
        const t = dir + arc / 2 + 0.15 + (k / (n - 1)) * (TAU - arc - 0.3), back = 0.5 - 0.5 * Math.cos(t - dir);
        surf(H, H.vary(k % 2 ? P.basalt : P.basaltDark, 0.12), K8.rock, 0.5);
        prism(H, x + Math.cos(t) * r, -1.5, z + Math.sin(t) * r, (r * 2.6) / n + 0.15, top + 1.7 + back * r * 0.6 + rnd(0, 0.5), { b: 0.1, rot: k });
      }
      const fx = x + c * (r + 0.6), fz = z + d * (r + 0.6);
      halo(fx, bot + 0.8, fz, r * 1.3, 0.8, 1.5);
      if (!j) { hot.push([fx, fz, r + 1]); fires.push({ x: fx, y: 2, z: fz, r: 9, i: 0.9 }); spouts.push({ x: fx, y: LAVA_Y, z: fz, h: 1.6, spread: 2, n: 14, s: 0.16, rate: 0.5, always: true }); haze.push({ x: fx, y: LAVA_Y, z: fz, w: 3, h: 5, a: 1.2 }); }
      if (j === 2) { flame(x, top, z, 1.2, { g: 6, tall: 1.3 }); spouts.push({ x, y: top, z, h: 3.5, spread: 2.5, n: 16, s: 0.22, rate: 0.2 }); }
    });
    basalt(H, s * 8.6, -1.2, NZ + 1.5, 2.0, 9, P.basaltDark, { cell: 0.8 });
    basalt(H, s * 15, -1.2, NZ + 1.2, 2.2, 12, P.basalt, { cell: 0.9 });
    pr.emberCrystals(H, s * 8.2, 0, FORGE_Z + 0.6, 1.2, 5);
  }
  for (let i = -2; i <= 2; i++) basalt(H, i * 4, 8, NZ + 0.5, 2.6, 8 + (2 - Math.abs(i)) * 2, i % 2 ? P.basaltDark : P.basalt, { cell: 1.1 });

  // ---------------------------------------------------------------- assemble
  const pools = rooms.map((r) => ({ x: r.cx, z: r.cz, r: 11, core: 0.5, i: 0.95 }));
  pools.push({ x: dx, z: dz, r: 9, core: 0.6, i: 1 });
  const F = makeField({ fires, pools, half: 48, shade: [0.6, 4, 14, 0.75], yRange: 10, fireH: 3.5, wobble: 2, fireCol: [1.0, 0.42, 0.12], haze: [22, 0.025, 14, 0.45], hazeCol: [0.22, 0.08, 0.08] });
  const mat = forgeMat(F, S), heroMat = forgeMat(F, S, { lift: 0.7, veins: 0.3 });
  const fm = floorMat(F, S);
  for (const g of [...floorGeos, daisGeo]) { const m = new THREE.Mesh(g, fm); m.receiveShadow = true; Sc.add(m); }
  const lake = lavaLake(F, S, hot, rocks); Sc.add(lake.mesh, flows.build(F.uExcite));
  addMesh(Sc, W, mat, false, true); addMesh(Sc, K, mat, true, true); addMesh(Sc, H, heroMat, false, false);
  const lm = lampMat(S); addMesh(Sc, L, lm, false, false);
  Sc.add(screens(S, scr), cloth.build(F, { crest: [0.9, 0.25, 0.04], trim: [0.9, 0.5, 0.12] }));
  const wall = fireWall(8.6, 8.5, F, S); wall.position.set(0, 0.7, FORGE_Z - 2.9); Sc.add(wall);

  const geo = (fn) => { const k = new Kit(9); fn(k); return k.geometry(); };
  const mesh = (g, m = mat, cast = false) => { const o = new THREE.Mesh(g, m); o.castShadow = cast; o.receiveShadow = true; Sc.add(o); return o; };
  for (const mv of movers) { mv.o = mesh(mv.k.geometry(), mv.mat || mat); mv.o.position.set(mv.x, mv.y, mv.z); mv.o.rotation.order = 'YXZ'; mv.o.rotation.y = mv.ry; }
  const leafG = [false, true].map((gr) => [1, -1].map((d) => geo((k) => pr.doorLeaf(k, d, gr))));
  const wheelG = geo(pr.doorWheel);
  for (const Q of quizzes) {
    const set = leafG[Q.grand ? 1 : 0];
    Q.leaves = [mesh(set[0], mat, true), mesh(set[1], mat, true)];
    Q.leaves.forEach((o, k) => o.position.set(Q.qx + (k ? 1 : -1) * pr.DOOR_W / 2, 0, Q.qz));
    Q.wheel = mesh(wheelG); Q.leaves[0].add(Q.wheel); Q.wheel.position.set(pr.DOOR_W / 2, 1.2, 0.36);
  }

  const live = flames.filter((f) => !f.g || f.g === 6);
  Sc.add(makeFlames(flames, GR, F), makeHalos(halos, F), makeSparks([...live, ...sparks], { per: 6, rise: 4, size: 0.05, drift: 0.8 }));
  const motes = [];
  for (let i = 0; i < 70; i++) motes.push({ x: rnd(-15, 15), y: rnd(-0.5, 2), z: rnd(-38, 30), s: 1 });
  Sc.add(makeSparks(motes, { per: 5, rise: 7, col: [2.6, 0.9, 0.2], size: 0.045, speed: 0.12, spread: 6, drift: 1.5 }));
  Sc.add(makeSmoke(smoke, { dark: [0.1, 0.07, 0.1], lit: [0.9, 0.28, 0.06], alpha: 0.45, speed: 0.12 }), makeSpouts(spouts, F.uExcite));
  const bub = [];
  for (let i = 0; i < 400 && bub.length < count(50); i++) {
    const x = rnd(-15, 15), z = rnd(-38, 30);
    if (deck(x, z) > 0.6 && !rocks.some(([a, b, r]) => Math.hypot(x - a, z - b) < r + 0.4)) bub.push([x, LAVA_Y, z, rnd(0.15, 0.4)]);
  }
  Sc.add(makeBubbles(bub));
  if (!QUALITY.low) Sc.add(shimmer(QUALITY.k < 1 ? haze.filter((_, i) => i % 2 === 0) : haze));
  const B = bursts(burstList), GL = glows(glowList);
  Sc.add(B.mesh, GL.mesh, alarmBeams(beams, S, NQ));

  // ---------------------------------------------------------------- state and events
  const isOpen = (Q) => has(Q.q.flag) || (!!Q.key && has(Q.key));
  let surge = -1, won = false, flash = 0, flashC = [0, 0, 0];
  const env = A.light.env, bloom0 = env.bloom;
  const burst = (g, r, gg, b) => B.uB[g].set(0, r, gg, b);
  const flashAt = (x, z, c, k = 1, rad = 13) => { S.uFlashP.value.set(x, 1.5, z, rad); flashC = c; flash = k; };

  const pose = (Q, t) => {
    const k = Q.open, unlock = smooth(0, 0.3, k), swing = ease.io(clamp((k - 0.3) / 0.7, 0, 1));
    const shake = (k > 0 && k < 1 ? 0.015 : 0) + (Q.wrong >= 0 ? 0.03 * Math.max(0, 1 - Q.wrong) : 0);
    Q.leaves.forEach((o, j) => {
      const s = j ? -1 : 1;
      o.rotation.y = s * swing * 1.75;
      o.position.x = Q.qx - s * pr.DOOR_W / 2 + Math.sin(t * 70 + j) * shake;
    });
    Q.wheel.rotation.z = unlock * Math.PI * 1.5;
  };
  const light = (Q, t) => {
    const u = S.uQuiz.value[Q.i], g = u.y, r = u.z, idle = 0.8 + 0.2 * Math.sin(t * 3 + Q.i);
    const c = r > 0.02 ? [1.4 * (0.5 + 0.5 * Math.sin(t * 30)) * Math.min(1, r * 2), 0.06, 0.03] : Q.solved ? [0.06 + g, 0.25 + g * 1.4, 0.1 + g * 0.4] : [0.35 * idle, 0.16 * idle, 0.03];
    GL.set(Q.g0, c[0] * 0.6, c[1] * 0.6, c[2] * 0.6); GL.set(Q.g0 + 1, c[0] * 0.25, c[1] * 0.25, c[2] * 0.25);
    const b = r > 0.02 ? 1.6 : Q.solved ? 0.8 : 0.15;
    for (const j of [2, 3]) GL.set(Q.g0 + j, c[0] * b, c[1] * b, c[2] * b);
    const shut = 1 - Q.open;
    GL.set(Q.g0 + 4, 0.22 * shut + g * 0.1 + r * 0.8, 0.07 * shut + g * 0.6, g * 0.15);
  };

  const snap = () => {
    for (const Q of quizzes) {
      Q.latch = false; Q.solved = isOpen(Q); Q.open = Q.solved ? 1 : 0; Q.t = Q.wrong = -1;
      S.uQuiz.value[Q.i].set(Q.open, 0, 0, 0); GR.value[Q.i + 1] = 0;
    }
    won = has('blaine'); S.uWon.value = won ? 1 : 0; GR.value[7] = S.uWon.value; GR.value[5] = 0; GR.value[6] = 1;
    surge = -1; S.uSurge.value = 0; F.uExcite.value = 0; flash = 0; S.uFlashC.value.set(0, 0, 0); env.bloom = bloom0;
    for (const b of B.uB) b.x = 9;
    for (const Q of quizzes) { pose(Q, 0); light(Q, 0); }
    GL.set(arenaGlow, 0, 0, 0);
  };
  const find = (arg) => {
    if (typeof arg === 'number') return quizzes[arg];
    if (arg && typeof arg === 'object') return quizzes[arg.i ?? arg.quiz];
    if (typeof arg === 'string') return quizzes.find((Q) => Q.q.flag === arg) || quizzes[+arg];
    const p = G.player; return p && quizzes.reduce((a, Q) => (Math.hypot(Q.mx - p.x, Q.mz - p.z) < Math.hypot(a.mx - p.x, a.mz - p.z) ? Q : a));
  };
  const right = (Q) => {
    Q.solved = true; Q.t = 0; Q.wrong = -1; GR.value[Q.i + 1] = 0; S.uQuiz.value[Q.i].z = 0;
    burst(Q.i + 1, 0.3, 1.2, 0.45); flashAt((Q.mx + Q.qx) / 2, Q.qz + 2, [0.12, 0.7, 0.25], 1.1);
    POST.flash = Math.max(POST.flash, 0.12); POST.flashColor.setRGB(0.4, 1, 0.5);
  };
  ctx.gym = {
    right(arg) { const Q = find(arg); if (Q) { Q.latch = true; right(Q); } },
    wrong(arg) {
      const Q = find(arg); if (!Q) return;
      Q.wrong = 0; burst(Q.i + 1, 1.4, 0.45, 0.1); flashAt((Q.mx + Q.qx) / 2, Q.qz + 2, [1.2, 0.08, 0.04], 1.3);
      lake.pulse(Q.qx, Q.qz, 1.2);
      POST.flash = Math.max(POST.flash, 0.18); POST.flashColor.setRGB(1, 0.2, 0.1); POST.aberration = 0.5;
    },
    blaine() {
      surge = 0; burst(5, 1.4, 0.6, 0.12); flashAt(dx, dz, [0.6, 0.2, 0.04], 1, 16);
      lake.pulse(dx, dz, 1.5);
      POST.flash = Math.max(POST.flash, 0.15); POST.flashColor.setRGB(1, 0.55, 0.2); POST.radialBlur = 0.3;
    },
  };
  // Ease the camera down near Blaine so the great forge fills the frame. Only the change is
  // applied, so a pitch the player chose is kept.
  let tilt = 0;
  const tiltAt = () => (G.player ? 0.15 * smooth(ARENA.z1 + 4, ARENA.z1 - 4, G.player.z) : 0);
  const aim = (snapNow) => {
    if (!G.cam || G.area !== A) return;
    const want = tiltAt();
    if (snapNow) tilt = 0;
    G.cam.pitch -= want - tilt; tilt = want;
  };
  A.arrive = () => { snap(); aim(true); };
  snap();

  A.updaters.push((dt, t) => {
    dt = Math.min(dt || 0, 0.1); t = t || 0;
    lake.update(dt); aim(false);
    for (const mv of movers) mv.tick(mv.o, t, dt);
    for (const b of B.uB) if (b.x < 9) b.x += dt;
    let alarm = 0;
    for (const Q of quizzes) {
      const u = S.uQuiz.value[Q.i], on = isOpen(Q);
      if (on) Q.latch = false;
      const want = on || Q.latch;
      if (want && !Q.solved) right(Q);
      else if (!want && Q.solved) { Q.solved = false; Q.open = 0; Q.t = -1; }
      if (Q.solved && Q.open < 1) Q.open = Math.min(1, Q.open + dt / 1.8);
      u.x = Q.solved ? Math.min(1, u.x + dt * 3) : 0;
      if (Q.t >= 0) { Q.t += dt; u.y = Math.max(0, 1 - Q.t / 1.6); if (Q.t > 1.6) { Q.t = -1; u.y = 0; } }
      if (Q.wrong >= 0) {
        Q.wrong += dt; const w = Q.wrong;
        u.z = Math.max(0, 1 - smooth(1.8, 2.6, w)); u.w = t * 9;
        GR.value[Q.i + 1] = smooth(0, 0.12, w) * (1 - smooth(0.9, 1.7, w)) * (1.1 + 0.3 * Math.exp(-w * 4));
        alarm = Math.max(alarm, u.z);
        if (w > 2.6) { Q.wrong = -1; u.z = 0; GR.value[Q.i + 1] = 0; }
      }
      pose(Q, t); light(Q, t);
    }
    // the leader's challenge and defeat
    const nowWon = has('blaine');
    if (nowWon && !won) { burst(5, 1.4, 1.0, 0.3); flashAt(dx, dz, [1.0, 0.7, 0.2], 1, 16); surge = -1; }
    won = nowWon;
    S.uWon.value = damp(S.uWon.value, won ? 1 : 0, 2, dt); GR.value[7] = S.uWon.value;
    let ex = 0;
    if (surge >= 0) {
      surge += dt;
      ex = smooth(0, 0.3, surge) * (1 - smooth(2.5, 5, surge));
      GR.value[5] = smooth(0, 0.2, surge) * (1 - smooth(1.6, 3, surge));
      if (surge > 5) { surge = -1; GR.value[5] = 0; }
    }
    S.uSurge.value = ex; F.uExcite.value = ex * 0.4; GR.value[6] = 1 + ex * 0.15 - S.uWon.value * 0.2;
    GL.set(arenaGlow, 0.25 * ex + 0.08 * S.uWon.value, 0.08 * ex + 0.06 * S.uWon.value, 0.03 * ex);
    env.bloom = bloom0 + ex * 0.15;
    flash = Math.max(0, flash - dt * 1.1);
    const pulse = alarm * (0.35 + 0.35 * Math.sin(t * 12));
    const f = Math.max(flash, pulse);
    S.uFlashC.value.set(flashC[0] * f, flashC[1] * f, flashC[2] * f);
    if (f === 0 && POST.flash < 0.01) POST.flashColor.setRGB(1, 1, 1);
  });
}

export default {
  shell: false, doors: false,
  build,
  model: () => new THREE.Group(),
  events: {
    right: (arg, ctx) => ctx.gym?.right(arg),
    wrong: (arg, ctx) => ctx.gym?.wrong(arg),
    blaine: (arg, ctx) => ctx.gym?.blaine(arg),
  },
};
