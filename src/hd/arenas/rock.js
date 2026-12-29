import * as THREE from 'three';
import { rng, clamp, lerp, smooth, damp, angDiff, fbm } from '../../core.js';
import { createSky, createHorizon } from '../sky.js';
import { U, POST, QUALITY } from '../shared.js';
import { createNature } from '../nature.js';
import { Kit, C, KIND, Q, seg, surf, addMesh, boulder, column, crag, cliff, rockTube, crystals, emblem, pillar, brazier, archRing, archWall, archPts, oct } from './rock/geo.js';
import { makeField, stoneMat } from './rock/stone.js';
import { makeFlames, makeHalos, makeSparks, makeShafts, makeMist, makeLeaves } from './rock/fx.js';
import { Banners } from './rock/cloth.js';
import { makeCrowd } from './rock/crowd.js';
import { arenaFloor } from './rock/floor.js';

// Rock stadium: a colosseum hewn into a canyon at golden hour. See ./index.js for the contract.
// Battle cameras sit low, so the hero landmark is kept within ~15 degrees of the horizon.

const TAU = Math.PI * 2;
const HERO = Math.PI + 0.27; // azimuth of the sun gate, behind the foe in the idle shot
const WALL = 27, ROWS = 6, ROW_D = 1.7, ROW_H = 0.85, Y0 = 2.4;
const BACK = WALL + 0.8 + ROWS * ROW_D, TOP = Y0 + ROWS * ROW_H;
const GATE_R = 56;
const at = (a, r) => [Math.sin(a) * r, Math.cos(a) * r];
const place = (K, a, r, y = 0) => { const [x, z] = at(a, r); K.push(x, y, z, a + Math.PI); return [x, z]; };
// Revolve a profile [[r,y,k]], listed from the inner foot up and outward, over an azimuth span.
function revolve(K, prof, a0, a1, n) { K.lathe(0, 0, 0, prof.slice().reverse(), n, { a0: Math.PI / 2 - a1, arc: a1 - a0, crease: 0.7 }); }
const ROCKS = [0xb49478, 0xc49a74, 0xa08880, 0x948c98, 0xbca088];

export function build(A) {
  const S = A.scene, R = rng(2024), rnd = (a, b) => a + R() * (b - a);
  const sunDir = new THREE.Vector3(0.8, 0.52, 0.3).normalize();
  const sky = (A.light = createSky(S, { far: 70, env: {
    sunDir, sunColor: 0xffd29a, sunPower: 3.3, ambSky: [0.32, 0.38, 0.62], ambGround: [0.36, 0.29, 0.28],
    zenith: 0x1f55b8, horizon: 0xf2c8a0, fog: 0xb8a8c4, fogDensity: 0.0016, cloudShadow: 0, wind: 0.9,
    charFill: [0.2, 0.19, 0.21], bloom: 1.2, vignette: 0.1, shafts: 1,
  } }));
  const hz = createHorizon(S, { x: 0, z: 0, radius: 420, height: 200 });
  const apron = hz?.getObjectByName?.('horizon-ground'); if (apron) apron.visible = false;

  const near = new Kit(11); // casts shadows
  const sectors = Array.from({ length: 6 }, (_, i) => new Kit(100 + i));
  const kitAt = (a) => sectors[Math.floor(((((a % TAU) + TAU) % TAU) / TAU) * 6) % 6];
  const far = new Kit(7), hero = new Kit(8);
  const B = new Banners();
  const flames = [], fires = [], halos = [], seats = [];
  const fire = (K, x, y, z, s, h, glow = 1) => {
    const f = brazier(K, x, y, z, s, h); flames.push(f);
    fires.push({ x: f.x, y: f.y + 0.3 * s, z: f.z, r: 5.5 * s, i: 0.9 * glow });
    halos.push({ x: f.x, y: f.y + 1.0 * s, z: f.z, r: 2.6 * s, c: [0.35, 0.14, 0.03], push: 1.2 * s });
    return f;
  };
  const hang = (K, x, y, z, ...rest) => { const w = K.world(x, y, z), e = K.M.elements; B.hang(K, w.x, w.y, w.z, Math.atan2(e[8], e[10]), ...rest); };

  // ---- stands
  const GATE = 0.46, SMALL = 0.11;
  const gates = [{ a: HERO, w: GATE, big: 1 }, { a: HERO + Math.PI, w: SMALL }, { a: HERO + 1.75, w: SMALL }, { a: HERO - 1.75, w: SMALL }]
    .map((g) => ({ ...g, a: ((g.a % TAU) + TAU) % TAU })).sort((p, q) => p.a - q.a);
  const spacing = 1.1 / Math.sqrt(clamp(Q, 0.5, 1.2));
  let bayN = 0;
  gates.forEach((g, gi) => {
    const nx = gates[(gi + 1) % gates.length];
    const s0 = g.a + g.w, s1 = (nx.a <= g.a ? nx.a + TAU : nx.a) - nx.w;
    const bays = Math.max(1, Math.round((s1 - s0) / 0.42)), bw = (s1 - s0) / bays;
    for (let b = 0; b < bays; b++, bayN++) {
      const a0 = s0 + b * bw, a1 = a0 + bw, am = (a0 + a1) / 2, K = kitAt(am), n = seg(10, 6), team = bayN % 2;
      const col = team ? C.teal : C.red;
      surf(K, C.stoneCool, KIND.brick); revolve(K, [[WALL, -0.5, 0.6], [WALL, Y0, 1]], a0, a1, n);
      surf(K, C.slate); revolve(K, [[WALL - 0.3, -0.2, 0.7], [WALL - 0.3, 0.4], [WALL - 0.2, 0.5], [WALL, 0.5]], a0, a1, n);
      surf(K, C.stoneLight); revolve(K, [[WALL, Y0 - 0.4, 0.8], [WALL - 0.3, Y0 - 0.25], [WALL - 0.3, Y0 + 0.45], [WALL - 0.2, Y0 + 0.55], [WALL + 0.5, Y0 + 0.55], [WALL + 0.6, Y0 + 0.45], [WALL + 0.6, Y0]], a0, a1, n);
      surf(K, C.gold, KIND.metal); revolve(K, [[WALL - 0.32, Y0 - 0.05], [WALL - 0.32, Y0 + 0.13]], a0, a1, n);
      const prof = [[WALL + 0.6, Y0, 0.7]];
      for (let i = 0; i < ROWS; i++) { const r = WALL + 0.8 + (i + 1) * ROW_D, y = Y0 + i * ROW_H; prof.push([r, y, 0.6], [r, y + ROW_H - 0.1, 0.95], [r + 0.1, y + ROW_H, 1.05]); }
      surf(K, 0x8e8488); revolve(K, prof, a0, a1, n);
      for (let i = 0; i < ROWS; i++) {
        const r = WALL + 0.8 + (i + 0.55) * ROW_D, y = Y0 + i * ROW_H, cnt = Math.floor((bw * r - 2.4) / spacing);
        for (let k = 0; k < cnt; k++) {
          if (R() < 0.08) continue;
          const a = am + ((k + 0.5) / cnt - 0.5) * (bw - 2.6 / r) + rnd(-0.004, 0.004), [x, z] = at(a, r + rnd(-0.1, 0.1));
          seats.push({ x, y, z, ry: a + Math.PI, lo: i > 2 || QUALITY.low, team });
        }
      }
      // balustrade
      surf(K, C.stone, KIND.brick); revolve(K, [[BACK, TOP, 0.7], [BACK, TOP + 1.3]], a0, a1, n);
      surf(K, C.stoneLight); revolve(K, [[BACK, TOP + 1.2], [BACK - 0.3, TOP + 1.3], [BACK - 0.3, TOP + 1.7], [BACK + 6, TOP + 1.7]], a0, a1, n);
      surf(K, col, KIND.plain); revolve(K, [[BACK - 0.05, TOP + 0.5], [BACK - 0.05, TOP + 1.0]], a0, a1, n);
      // divider and colossal pier
      place(K, a0, WALL);
      surf(K, C.stoneLight); K.beam([0, Y0 + 0.15, -0.6], [0, TOP + 0.15, -(BACK - WALL)], 1.3, 0.6, { b: 0.08 });
      surf(K, C.stone); K.box(0, Y0 / 2 + 0.3, 0.2, 1.8, Y0 + 0.6, 1.2, { b: 0.12, ao: 0.3, skip: 'y' });
      surf(K, C.slate); K.box(0, Y0 + 0.8, 0.2, 2.2, 0.45, 1.6, { b: 0.1 });
      const pz = -(BACK - WALL) - 1.6;
      pillar(K, 0, TOP, pz, 1.3, 4.5);
      if (bayN % 2) fire(K, 0, TOP + 4.5, pz, 2.0, 0.5, 0.8);
      else {
        surf(K, C.iron, KIND.metal); K.cyl(0, TOP + 4.5, pz - 0.6, 0.25, 0.18, 10, 8);
        surf(K, C.gold, KIND.metal); K.lathe(0, TOP + 14.4, pz - 0.6, [[0.2, 0], [0.5, 0.5], [0, 2]], 8);
        hang(K, 0, TOP + 13.6, pz - 0.2, 3.2, 7.5, col, 0, 0.8);
      }
      K.pop();
      for (const o of [-0.27, 0.27]) {
        const a = am + o * bw, [x, z] = at(a, WALL - 0.12);
        B.hang(K, x, Y0 - 0.45, z, a + Math.PI, 2.4, 1.8, col, 1, 0.3);
      }
      const [fx, fz] = at(am, 24.8);
      fire(near, fx, 0, fz, 1.5, 1.1);
    }
  });
  for (const g of gates) if (!g.big) sideGate(kitAt(g.a), g);

  function sideGate(K, g) {
    const w = 2 * WALL * Math.sin(g.w) + 1.5, H = TOP + 3;
    place(K, g.a, WALL + 0.3);
    surf(K, C.stone, KIND.brick); archWall(K, w, H, 4, 5.4, -(BACK - WALL) - 4, 0, 0.1);
    surf(K, 0x1e1a28, KIND.plain); K.extrude(archPts(4.2, 5.5), -5, -4.8, { b: 0, back: false });
    surf(K, 0x8a4a28, KIND.glow); K.k = 0.3; K.extrude(archPts(4.1, 5.4), -4.8, -4.75, { b: 0, back: false });
    surf(K, C.iron, KIND.metal); for (let i = -3; i <= 3; i++) K.box(i * 0.55, 2.6, -1.5, 0.12, 5.2, 0.12, { b: 0 });
    for (const y of [1.2, 2.6, 4]) K.box(0, y, -1.5, 4, 0.12, 0.14, { b: 0 });
    archRing(K, 0, 3.4, 0.1, 2, 0.8, 0.8, { n: 9 });
    for (const s of [-1, 1]) { surf(K, C.stoneLight); K.box(s * 2.4, 1.7, 0.1, 0.8, 3.4, 0.8, { b: 0.08, ao: 0.3 }); }
    surf(K, C.stoneLight); K.box(0, H, -1, w + 0.8, 0.7, 3, { b: 0.12 });
    emblem(K, 0, 8.2, 0.1, 1.4);
    fire(K, 0, H + 0.3, -1.5, 2.4, 0.5);
    K.pop();
  }

  // ---- the great gate
  place(hero, HERO, WALL);
  const K = hero, W = WALL * Math.tan(GATE), GZ = -(GATE_R - WALL);
  // terraced wings close off the stands and step back toward the gate
  for (const s of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      const h = Y0 + 1.4 + i * 1.7, z = -2 - i * 4, x = s * (W + 1.2 + i * 1.75);
      surf(K, C.stoneCool, KIND.brick); K.box(x, h / 2, z, 4, h, 4.2, { b: 0.18, ao: 0.35, skip: 'y' });
      surf(K, C.stoneLight); K.box(x, h, z, 4.5, 0.6, 4.6, { b: 0.12 });
      if (i % 2 === 0) fire(K, x, h + 0.3, z, 1.8 + i * 0.2, 0.5);
    }
  }
  surf(K, 0x7e7480, KIND.brick); K.box(0, -0.27, -30, 90, 0.5, 62, { b: 0 });
  const STEPS = 5, SH = 0.3;
  for (let i = 0; i < STEPS; i++) {
    const h = SH * (i + 1), front = -8 - i * 1.2, d = front - (GZ - 8), w = 34 - i * 0.8;
    surf(K, i % 2 ? C.stone : C.stoneLight); K.box(0, h / 2, front - d / 2, w, h, d, { b: 0.06, skip: 'y' });
    surf(K, C.red, KIND.plain); K.box(0, h / 2 + 0.02, front - d / 2 + 0.03, 6, h, d, { b: 0 });
  }
  const GY = STEPS * SH;
  K.push(0, GY, GZ);
  // colossal octagonal ring gate, echoing the badge
  const RY = 6, RR = 12, RT = 3.6;
  const op = (r, k) => { const a = Math.PI / 8 + (k * Math.PI) / 4; return [Math.cos(a) * r, RY + Math.sin(a) * r]; };
  const L = (r, k, t) => { const a = op(r, k), b = op(r, k + 1); return [lerp(a[0], b[0], t), lerp(a[1], b[1], t)]; };
  for (let k = -1; k < 5; k++) {
    for (let m = 0; m < 3; m++) {
      const t0 = m / 3 + 0.005, t1 = (m + 1) / 3 - 0.005, key = k === 1 && m === 1, ro = RR + RT + (key ? 1.4 : 0);
      surf(K, key ? C.gold : K.vary(m === 1 ? C.stone : C.stoneLight, 0.05), key ? KIND.metal : KIND.cut);
      K.extrude([L(RR, k, t0), L(ro, k, t0), L(ro, k, t1), L(RR, k, t1)], -2.4, 2.4 + (key ? 0.5 : 0), { b: 0.28, smooth: 1.1 });
    }
    surf(K, C.slate); K.extrude([L(RR + RT, k, 0), L(RR + RT + 1.2, k, 0), L(RR + RT + 1.2, k, 1), L(RR + RT, k, 1)], -3.2, 1.2, { b: 0.2 });
    const a = op(RR - 0.15, k), b = op(RR - 0.15, k + 1);
    surf(K, 0xffa040, KIND.glow); K.k = 0.8; K.beam([a[0], a[1], 0.8], [b[0], b[1], 0.8], 0.6, 0.45, { b: 0 });
  }
  for (let k = 0; k <= 4; k++) { const [x, y] = op(RR + RT / 2, k); emblem(K, x, y, 2.45, 1.1); }
  for (const s of [-1, 1]) {
    surf(K, C.slate); K.box(s * 12.5, 1.5, 0, 9, 3, 7.5, { b: 0.3 });
    surf(K, C.gold, KIND.metal); K.box(s * 12.5, 3.1, 0, 8.4, 0.4, 7, { b: 0.1 });
    const px = s * 21;
    surf(K, C.slate); K.box(px, 0, -1, 8, 5, 8, { b: 0.3 });
    surf(K, C.stoneWarm, KIND.brick); K.extrude([[px - 3.4, 2], [px + 3.4, 2], [px + 2.5, 22], [px - 2.5, 22]], -4, 2, { b: 0.25 });
    surf(K, C.stoneLight); K.box(px, 22.5, -1, 7.2, 1.4, 7.6, { b: 0.2 });
    surf(K, C.gold, KIND.metal); K.box(px, 21.3, -1, 5.5, 0.5, 6.4, { b: 0.1 });
    fire(K, px, 23.2, -1, 3.6, 0.5, 1);
    hang(K, px, 20.6, 2.5, 4.2, 15, C.red, 0, 0.5);
    surf(K, C.stoneLight); K.box(px, 4, -1, 7.6, 0.8, 7, { b: 0.15 });
    for (const e of [-1, 1]) { surf(K, C.slate); K.box(px + e * 3.3, 8, -1, 1.2, 10, 3, { b: 0.15 }); }
    // outer stair of terraces climbing into the cliff
    for (let i = 0; i < 3; i++) {
      const tx = s * (28 + i * 5), th = 6 + i * 6;
      surf(K, C.stoneCool, KIND.brick); K.box(tx, th / 2 - GY, -4 - i * 3, 6, th, 8, { b: 0.25, ao: 0.4 });
      surf(K, C.stoneLight); K.box(tx, th - GY, -4 - i * 3, 6.6, 0.8, 8.6, { b: 0.15 });
      if (i < 2) fire(K, tx, th - GY + 0.4, -3 - i * 3, 2.6, 0.5);
    }
    fire(K, s * 8, 0, 6, 2.3, 0.9, 1.2);
    // colonnade receding behind the gate
    for (let i = 0; i < 3; i++) pillar(K, s * 9, -GY, -12 - i * 9, 1.3, 12 - i);
  }
  const BY = 7.6;
  surf(K, C.slateDark); K.extrude(oct(4.5, BY), -1.0, 0.2, { b: 0.3 });
  surf(K, 0xffb050, KIND.glow); K.k = 0.9; K.extrude(oct(4.05, BY), 0.2, 0.3, { b: 0, back: false });
  emblem(K, 0, BY, 0.4, 3.35, { face: 0xb4b4c4 });
  surf(K, C.gold, KIND.metal);
  for (let i = 0; i < 8; i++) { K.push(0, BY, -0.4, 0, 0, (i / 8) * TAU); K.extrude([[4.1, -0.6], [i % 2 ? 5.8 : 6.9, 0], [4.1, 0.6]], -0.25, 0.25, { b: 0.1 }); K.pop(); }
  const hub = K.world(0, BY, -0.4);
  K.pop(); K.pop();

  // ---- rubble along the foot of the wall
  for (let i = 0; i < 36 * clamp(Q, 0.6, 1.2); i++) {
    const a = R() * TAU; if (gates.some((g) => Math.abs(angDiff(g.a, a)) < g.w + 0.03)) continue;
    const [x, z] = at(a, rnd(26.2, 26.9)), r = rnd(0.5, 1.2);
    if (flames.some((f) => Math.hypot(f.x - x, f.z - z) < 2.4)) continue;
    boulder(near, x, 0, z, r, r * rnd(0.9, 1.5), ROCKS[i % 5]);
  }

  // ---- canyon
  const ring = (r0, hf, a0, a1) => (u) => { const a = lerp(a0, a1, u), [x, z] = at(a, r0); return { x, z, nx: -Math.sin(a), nz: -Math.cos(a), h: hf(a) }; };
  const ridge = (a, k) => fbm(Math.cos(a) * k + 5, Math.sin(a) * k + 3, 3);
  const GAP = 0.55, nS = 6, span = (TAU - GAP * 2) / nS, CR = BACK + 14;
  const wallH = (a) => { const d = Math.abs(angDiff(HERO, a)); return 30 + 30 * smooth(0.3, 0.7, ridge(a, 2.2)) + 20 * Math.exp(-(((d - 0.85) / 0.3) ** 2)); };
  for (let i = 0; i < nS; i++) {
    const a0 = HERO + GAP + i * span, a1 = a0 + span;
    cliff(far, ring(CR, wallH, a0, a1), { len: CR * span, y0: 0, col: ROCKS[0], col2: ROCKS[1], depth: 4.5, seed: 10 + i, cap: 30, lean: 0.08, jag: 0.3 });
  }
  surf(far, 0x6e7a48, KIND.plain); revolve(far, [[BACK + 5, TOP + 1.6], [CR + 10, TOP + 4]], HERO + GAP - 0.1, HERO + TAU - GAP + 0.1, 48);
  surf(far, 0x7c8a4a, KIND.plain); revolve(far, [[40, -0.6], [500, -0.6]], 0, TAU, 32);
  const trees = [], kinds = ['autumn', 'maple', 'ginkgo', 'pine'];
  const nT = Math.round(30 * clamp(Q, 0.5, 1.2));
  for (let i = 0; i < nT; i++) {
    const a = HERO + GAP + 0.1 + ((i + R() * 0.7) / nT) * (TAU - 2 * GAP - 0.2), [x, z] = at(a, BACK + 8 + rnd(0, 2));
    trees.push({ kind: kinds[Math.floor(i / 3) % 4], variant: i % 2, x, y: TOP + 2, z, s: rnd(0.9, 1.4), r: R() * 6 });
  }
  for (let i = 0; i < 12; i++) {
    const a = HERO + GAP + 0.25 + (i / 11) * (TAU - 2 * GAP - 0.5), [x, z] = at(a, CR - 3);
    crag(kitAt(a), x, TOP, z, rnd(5, 7), rnd(16, 32), ROCKS[i % 5], { n: 3 });
  }
  // outer mesas
  for (let i = 0; i < 18; i++) {
    const a = HERO + 0.7 + (i / 17) * (TAU - 1.4), [x, z] = at(a, rnd(120, 170));
    crag(far, x, -5, z, rnd(16, 26), rnd(60, 110), ROCKS[i % 5], { n: 3 });
  }
  // the gorge beyond the gate
  place(far, HERO, GATE_R);
  for (const s of [-1, 1]) {
    crag(far, s * 40, -2, -12, 13, 70, ROCKS[1], { n: 5 });
    crag(far, s * 33, -2, 6, 7, 24, ROCKS[0], { n: 3 });
    cliff(far, (u) => ({ x: s * (40 + u * 50 + Math.sin(u * 7) * 6), z: -15 - u * 200, nx: -s, nz: 0, h: 50 + 30 * fbm(u * 4 + s * 3, 1) }), { len: 200, y0: -5, col: ROCKS[0], col2: ROCKS[2], depth: 8, seed: s > 0 ? 3 : 4, cap: 40, jag: 0.35 });
    for (let i = 0; i < 10; i++) { const w = far.world(s * rnd(14, 30 + i * 3), -0.6, -16 - i * 9); trees.push({ kind: kinds[(i >> 1) % 4], variant: i % 2, x: w.x, y: w.y, z: w.z, s: rnd(1.4, 2.2), r: R() * 6 }); }
  }
  rockTube(far, [[-48, -5, -80], [-42, 22, -80], [-18, 36, -82], [18, 37, -80], [42, 22, -78], [48, -5, -80]], (t) => 4.5 + 7 * Math.abs(t - 0.5) ** 1.5 * 2.8, ROCKS[1], { n: 12 });
  // a titanic bridge of rock over the approach
  rockTube(far, [[-52, 20, -10], [-30, 44, -14], [0, 52, -16], [30, 45, -14], [52, 20, -10]], (t) => 5 + 9 * Math.abs(t - 0.5) ** 1.5 * 2.8, ROCKS[0], { n: 12, seed: 9 });
  // distant colossal spire
  crag(far, -10, -5, -190, 22, 110, ROCKS[1], { n: 5 });
  crag(far, 40, -5, -140, 12, 60, ROCKS[0], { n: 3 });
  crag(far, -45, -5, -120, 10, 48, ROCKS[2], { n: 3 });
  far.pop();

  // ---- light
  const pools = [{ x: 0, z: 0, r: 19, core: 0.65 }];
  const shafts = [], beams = [];
  const beam = (x, z, w, i, lit = true) => {
    const L = 90, a = [x + sunDir.x * L, sunDir.y * L, z + sunDir.z * L], b = [x, -1, z];
    shafts.push({ a, b, w0: w * 0.7, w1: w, i }); if (lit) beams.push({ a, b, w: w * 1.1 });
  };
  for (const [da, r, w] of [[-0.7, 32, 4.5], [-0.95, 28, 2.5], [-1.35, 32, 5], [0.75, 32, 4], [1.3, 30, 4.5], [-2.2, 30, 4.5], [2.3, 30, 4.5], [3.1, 32, 4]]) {
    const [x, z] = at(HERO + da, r); beam(x, z, w, 1);
  }
  const F = makeField({ fires, pools, beams, half: 64, shade: [0.3, 12, 32, 1.05], yRange: 40, fireH: 5, wobble: 14,
    haze: [50, 0.006, 60, 0.35], hazeCol: [0.55, 0.5, 0.68], beamCol: [0.9, 0.65, 0.38], fireCol: [0.9, 0.4, 0.12] });
  const mat = stoneMat(F, { brick: [2.2, 1.1], scale: 0.6, ring: true, rockScale: 30, moss: 0.4 });
  const heroMat = stoneMat(F, { brick: [2.6, 1.3], scale: 0.6, rockScale: 30, lift: 0.75 });
  const farMat = stoneMat(F, { scale: 0.35, rockScale: 55, moss: 0.45 });
  S.add(arenaFloor(F, 30, WALL));
  addMesh(S, near, mat, true);
  for (const k of sectors) addMesh(S, k, mat, false, false);
  addMesh(S, hero, heroMat, false, false);
  addMesh(S, far, farMat, false, false);
  S.add(B.build(F), makeCrowd(seats, F, 1));
  // stones held aloft around the badge
  const orbit = new THREE.Group(); orbit.position.copy(hub); orbit.rotation.y = HERO + Math.PI; S.add(orbit);
  const spin = new THREE.Group(); orbit.add(spin);
  const floaters = [];
  for (let i = 0; i < 6; i++) {
    const k = new Kit(300 + i), a = (i / 6) * TAU + 0.5, r = 8.4;
    boulder(k, 0, 0, 0, 1.1 + (i % 3) * 0.3, 1.8 + (i % 2) * 0.6, ROCKS[i % 5], { center: true, k0: 0.8 });
    crystals(k, 0, 0.5, 0, 0.9, 0xffa040, 3);
    const m = addMesh(spin, k, heroMat, false, false); m.position.set(Math.cos(a) * r, Math.sin(a) * r, 0.5); floaters.push(m);
  }
  S.add(makeFlames(flames, F), makeHalos(halos, F), makeSparks(flames, { per: 10, rise: 5, size: 0.06, drift: 2 }), makeShafts(shafts, [1, 0.7, 0.38], 0.42));
  const motes = Array.from({ length: 60 }, () => { const [x, z] = at(R() * TAU, rnd(4, 26)); return { x, y: rnd(0, 6), z, s: 1 }; });
  S.add(makeSparks(motes, { per: 3, rise: 6, col: [1.6, 1.1, 0.6], size: 0.05, speed: 0.08, spread: 4, drift: 4 }));
  const mist = Array.from({ length: 10 }, (_, i) => { const [x, z] = at(HERO + rnd(-0.3, 0.3), 90 + i * 12); return { x, y: 6, z, w: 40, h: 12, a: 0.4 }; });
  S.add(makeMist(mist, [0.9, 0.75, 0.75]), makeLeaves(160));

  const nature = createNature(trees, { arena: true });
  nature.object.traverse((o) => { o.castShadow = false; });
  S.add(nature.object);

  const [gx, gz] = at(HERO, GATE_R);
  A.focus = new THREE.Vector3(gx, 10, gz);
  A.camLimit = 21;
  A.floorAt = () => 0;
  A.dust = 0xc0a890;
  A.intro = {
    pos: [[0, 10, -14], [10, 9, -6], [14, 5.5, 6], [8.5, 2.8, 11]],
    look: [[gx, 13, gz], [gx * 0.8, 8, gz * 0.8], [-4, 2.5, -8], [-0.5, 1.3, -1.5]],
  };
  let ex = 0;
  A.cheer = (v = 1) => { ex = Math.max(ex, v); };
  A.updaters.push((dt, t, cam) => {
    dt = dt > 0 ? dt : 0;
    sky.update(dt, t, cam); nature.update(dt, t, cam);
    t = Number.isFinite(t) ? t : 0;
    spin.rotation.z = t * 0.08;
    floaters.forEach((m, i) => { m.rotation.set(t * 0.3 + i, t * 0.4 + i * 2, -spin.rotation.z); m.position.z = 0.5 + Math.sin(t * 0.8 + i * 1.7) * 0.8; });
    if (U.uWave.value.w > 0 || POST.impact > 0.2 || U.uDim.value > 0.3) ex = Math.max(ex, 0.8);
    ex = damp(ex, 0, 0.6, dt);
    F.uExcite.value = damp(F.uExcite.value, ex, 4, dt);
  });
  return true;
}
