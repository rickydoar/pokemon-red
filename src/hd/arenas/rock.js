import * as THREE from 'three';
import { rng, clamp, lerp, smooth, damp, angDiff, fbm } from '../../core.js';
import { createIndoorLight } from '../light.js';
import { makeGlowSky } from './rock/vault.js';
import { U, POST, QUALITY } from '../shared.js';
import { Kit, C, KIND, Q, seg, surf, mul, makeField, stoneMat, addMesh, boulder, crag, spire, crystals, emblem, brazier, archRing, archWall, archPts, cliff, rockTube, facets } from './rock/stone.js';
import { makeFlames, makeHalos, makeSparks, makeShafts } from './rock/fx.js';
import { Banners } from './rock/cloth.js';
import { makeCrowd } from './rock/crowd.js';
import { arenaFloor } from './rock/floor.js';

// Rock stadium: an amphitheater hewn into a sunlit canyon. See ./index.js for the contract.
// Battle cameras sit low, so the scenery that matters stays within ~15 degrees of the horizon.

const TAU = Math.PI * 2;
const HERO = Math.PI + 0.27; // azimuth of the great gate, behind the foe in the idle shot
const WALL = 27, ROWS = 6, ROW_D = 1.8, ROW_H = 0.8, Y0 = 2.2;
const BACK = WALL + 0.8 + ROWS * ROW_D, TOP = Y0 + ROWS * ROW_H;
const at = (a, r) => [Math.sin(a) * r, Math.cos(a) * r];
const place = (K, a, r, y = 0) => { const [x, z] = at(a, r); K.push(x, y, z, a + Math.PI); return [x, z]; };
// Revolve a profile [[r,y,k]], listed from the inner foot up and outward, over an azimuth span.
function revolve(K, prof, a0, a1, n) { K.lathe(0, 0, 0, prof.slice().reverse(), n, { a0: Math.PI / 2 - a1, arc: a1 - a0, crease: 0.7 }); }

const ROCKS = [0xb08a74, 0xc4946e, 0x9c7c78, 0x7e7690, 0xb89a88];

export function build(A) {
  const S = A.scene, R = rng(2024), rnd = (a, b) => a + R() * (b - a);
  const sunDir = new THREE.Vector3(0.42, 0.86, 0.3).normalize();
  A.light = createIndoorLight(S, {
    far: 70, background: 0x1a1626, sunDir, sunColor: 0xffe0b4, sunPower: 3.1, ambSky: [0.30, 0.32, 0.52], ambGround: [0.30, 0.22, 0.22],
    zenith: 0x3a4a80, horizon: 0xc89878, fog: 0x4a4468, fogDensity: 0.006, wind: 0.6,
    charFill: [0.16, 0.15, 0.18], bloom: 1.25, vignette: 0.12, grade: 0.8,
  });
  const [hx, hz] = at(HERO, 1);
  S.add(makeGlowSky(new THREE.Vector3(hx, 0.25, hz), { low: [0.9, 0.5, 0.3], high: [0.35, 0.55, 1.0], glow: [2.4, 1.6, 0.8] }));

  const near = new Kit(11); // casts shadows
  const sectors = Array.from({ length: 6 }, (_, i) => new Kit(100 + i));
  const kitAt = (a) => sectors[Math.floor(((((a % TAU) + TAU) % TAU) / TAU) * 6) % 6];
  const far = new Kit(7);
  const B = new Banners();
  const flames = [], fires = [], halos = [], seats = [];
  const fire = (K, x, y, z, s, h, glow = 1) => {
    const f = brazier(K, x, y, z, s, h), w = K.world(f.x, f.y, f.z); f.x = w.x; f.y = w.y; f.z = w.z; flames.push(f);
    fires.push({ x: f.x, y: f.y + 0.5 * s, z: f.z, r: 5 * s, i: 0.8 * glow });
    halos.push({ x: f.x, y: f.y + 0.9 * s, z: f.z, r: 3 * s, c: [0.5, 0.22, 0.06], push: 1.5 * s });
    return f;
  };
  const hang = (K, x, y, z, ...rest) => { const w = K.world(x, y, z), e = K.M.elements; B.hang(K, w.x, w.y, w.z, Math.atan2(e[8], e[10]), ...rest); };

  const GATE = 0.34, SMALL = 0.12;
  const gates = [{ a: HERO, w: GATE, big: 1 }, { a: HERO + Math.PI, w: SMALL }, { a: HERO + Math.PI / 2, w: SMALL }, { a: HERO - Math.PI / 2, w: SMALL }]
    .map((g) => ({ ...g, a: ((g.a % TAU) + TAU) % TAU })).sort((p, q) => p.a - q.a);
  const spacing = 1.05 / Math.sqrt(clamp(Q, 0.5, 1.2));

  gates.forEach((g, gi) => {
    const nx = gates[(gi + 1) % gates.length];
    const s0 = g.a + g.w, s1 = (nx.a <= g.a ? nx.a + TAU : nx.a) - nx.w;
    const bays = Math.max(1, Math.round((s1 - s0) / 0.4)), bw = (s1 - s0) / bays;
    for (let b = 0; b < bays; b++) {
      const a0 = s0 + b * bw, a1 = a0 + bw, am = (a0 + a1) / 2, K = kitAt(am), n = seg(10, 6);
      surf(K, C.stoneCool, KIND.brick); revolve(K, [[WALL, -0.5, 0.6], [WALL, Y0, 1]], a0, a1, n);
      surf(K, C.slate); revolve(K, [[WALL - 0.3, -0.2, 0.7], [WALL - 0.3, 0.4], [WALL - 0.2, 0.5], [WALL, 0.5]], a0, a1, n);
      surf(K, C.stoneLight); revolve(K, [[WALL, Y0 - 0.4, 0.8], [WALL - 0.3, Y0 - 0.25], [WALL - 0.3, Y0 + 0.45], [WALL - 0.2, Y0 + 0.55], [WALL + 0.5, Y0 + 0.55], [WALL + 0.6, Y0 + 0.45], [WALL + 0.6, Y0]], a0, a1, n);
      surf(K, C.gold, KIND.metal); revolve(K, [[WALL - 0.32, Y0 - 0.05], [WALL - 0.32, Y0 + 0.13]], a0, a1, n);
      const prof = [[WALL + 0.6, Y0, 0.7]];
      for (let i = 0; i < ROWS; i++) { const r = WALL + 0.8 + (i + 1) * ROW_D, y = Y0 + i * ROW_H; prof.push([r, y, 0.6], [r, y + ROW_H - 0.1, 0.95], [r + 0.1, y + ROW_H, 1.05]); }
      surf(K, b % 2 ? 0x9a8a84 : 0xa89484); revolve(K, prof, a0, a1, n);
      surf(K, C.stone, KIND.brick); revolve(K, [[BACK, TOP, 0.7], [BACK, TOP + 1.6]], a0, a1, n);
      surf(K, C.stoneLight); revolve(K, [[BACK, TOP + 1.4], [BACK - 0.3, TOP + 1.5], [BACK - 0.3, TOP + 1.9], [BACK + 3, TOP + 1.9]], a0, a1, n);
      for (let i = 0; i < ROWS; i++) {
        const r = WALL + 0.8 + (i + 0.55) * ROW_D, y = Y0 + i * ROW_H, cnt = Math.floor((bw * r - 2.4) / spacing);
        for (let k = 0; k < cnt; k++) {
          if (R() < 0.1) continue;
          const a = am + ((k + 0.5) / cnt - 0.5) * (bw - 2.6 / r) + rnd(-0.004, 0.004);
          const [x, z] = at(a, r + rnd(-0.1, 0.1));
          seats.push({ x, y, z, ry: a + Math.PI, lo: i > 2 });
        }
      }
      const col = (b + gi) % 2 ? C.teal : C.red;
      if (b > 0) {
        place(K, a0, WALL);
        surf(K, C.stoneLight); K.beam([0, Y0 + 0.15, -0.6], [0, TOP + 0.15, -(BACK - WALL)], 1.3, 0.6, { b: 0.08 });
        surf(K, C.stone); K.box(0, Y0 / 2 + 0.3, 0.2, 1.8, Y0 + 0.6, 1.2, { b: 0.12, ao: 0.3, skip: 'y' });
        surf(K, C.slate); K.box(0, Y0 + 0.8, 0.2, 2.2, 0.45, 1.6, { b: 0.1 });
        // standard pole rising from the back of the stands
        const pz = -(BACK - WALL) - 0.8;
        surf(K, C.stone); K.box(0, TOP + 1.5, pz, 2.2, 3, 2.2, { b: 0.15 });
        surf(K, C.iron, KIND.metal); K.cyl(0, TOP + 3, pz, 0.22, 0.16, 8.5, 8);
        surf(K, C.gold, KIND.metal); K.lathe(0, TOP + 11.4, pz, [[0.2, 0], [0.45, 0.4], [0, 1.6]], 8);
        hang(K, 0, TOP + 10.6, pz + 0.4, 2.8, 6.2, col, 0);
        K.pop();
      }
      for (const o of [-0.25, 0.25]) {
        const a = am + o * bw, [x, z] = at(a, WALL - 0.12);
        B.hang(K, x, Y0 - 0.45, z, a + Math.PI, 2.2, 1.6, col, 1, 0.3);
      }
      const [fx, fz] = at(am, 24.6);
      fire(near, fx, 0, fz, 1.45, 1.1);
    }
  });

  for (const g of gates) (g.big ? greatGate : sideGate)(kitAt(g.a), g);

  function sideGate(K, g) {
    const w = 2 * WALL * Math.sin(g.w) + 1.5, H = TOP + 2.5;
    place(K, g.a, WALL + 0.3);
    surf(K, C.stone, KIND.brick); archWall(K, w, H, 4, 5.2, -(BACK - WALL) - 2, 0, 0.1);
    surf(K, 0x2a2434, KIND.plain); K.extrude(archPts(4.2, 5.3), -5, -4.8, { b: 0, back: false });
    archRing(K, 0, 3.2, 0.1, 2, 0.8, 0.8, { n: 9 });
    for (const s of [-1, 1]) { surf(K, C.stoneLight); K.box(s * 2.4, 1.6, 0.1, 0.8, 3.2, 0.8, { b: 0.08, ao: 0.3 }); }
    surf(K, C.stoneLight); K.box(0, H, -1, w + 0.8, 0.7, 3, { b: 0.12 });
    surf(K, C.slate); K.box(0, H + 0.9, -1.2, w * 0.55, 1.2, 2, { b: 0.15 });
    emblem(K, 0, 7.6, 0.1, 1.25);
    K.pop();
  }

  function greatGate(K, g) {
    // Local frame: origin on the wall line, +Z toward the arena.
    place(K, g.a, WALL);
    const W = WALL * Math.tan(g.w);
    for (const s of [-1, 1]) {
      for (let i = 0; i < 4; i++) {
        const h = Y0 + 1.2 + i * 1.6, z = -1.5 - i * 3.4, x = s * (W + 0.6 + i * 1.15);
        surf(K, C.stoneCool, KIND.brick); K.box(x, h / 2, z, 2.6, h, 3.6, { b: 0.15, ao: 0.35, skip: 'y' });
        surf(K, C.stoneLight); K.box(x, h, z, 3, 0.5, 3.9, { b: 0.1 });
      }
      fire(K, s * (W + 0.6), Y0 + 1.45, -1.5, 1.5, 0.5);
    }
    surf(K, 0x7a6e70, KIND.brick); K.box(0, -0.27, -20, 60, 0.5, 42, { b: 0 });
    // grand stair
    for (let i = 0; i < 5; i++) {
      const h = 0.3 * (i + 1), d = 16 - i * 1.0;
      surf(K, i % 2 ? C.stone : C.stoneLight); K.box(0, h / 2, -13 - i * 0.5, 18 - i * 0.6, h, d, { b: 0.05, skip: 'y' });
      surf(K, C.red, KIND.plain); K.box(0, h / 2 + 0.02, -13 - i * 0.5 + 0.03, 4.4, h, d, { b: 0 });
    }
    // monolith pylons carrying the great lintel
    K.push(0, 1.5, -14);
    for (const s of [-1, 1]) {
      const px = s * 8.5;
      surf(K, C.slate); K.box(px, 0.8, 0, 5.6, 1.6, 5.6, { b: 0.2 });
      surf(K, C.stone); K.lathe(px, 1.6, 0, [[3.0, 0, 0.75], [2.7, 6], [2.4, 13]], 8, { a0: 0.39 });
      surf(K, C.gold, KIND.metal); for (const y of [2.2, 13.6]) K.cyl(px, y, 0, y < 5 ? 3.1 : 2.6, y < 5 ? 3.1 : 2.6, 0.45, 8, { a0: 0.39 });
      surf(K, C.slate); K.box(px, 15.2, 0, 5.4, 1.4, 5.4, { b: 0.2 });
      hang(K, px, 13.2, 3.0, 3.2, 9.5, C.red, 0, 0.5);
      fire(K, s * 5.2, 0, 4.2, 2.3, 0.9, 1.2);
      // outer obelisks
      surf(K, C.stoneCool); K.lathe(s * 15, -1.5, -3, [[2.6, 0, 0.7], [1.6, 16]], 4, { a0: 0.785 });
      surf(K, 0xffa040, KIND.crystal); K.lathe(s * 15, 14.5, -3, [[1.6, 0], [0, 4]], 4, { a0: 0.785 });
    }
    surf(K, C.stoneLight); K.extrude([[-13.5, 17.6], [-11, 15.9], [11, 15.9], [13.5, 17.6], [13.5, 18.6], [-13.5, 18.6]], -2.6, 2.6, { b: 0.25 });
    surf(K, C.slate); K.box(0, 19.2, 0, 22, 1.2, 4.4, { b: 0.2 });
    // the colossal badge suspended in the gate
    const oct = (r, y) => Array.from({ length: 8 }, (_, i) => [Math.cos(0.3927 + i * 0.7854) * r, y + Math.sin(0.3927 + i * 0.7854) * r]);
    surf(K, C.slateDark); K.extrude(oct(4.6, 10.6), -1.2, 0.4, { b: 0.3 });
    surf(K, 0xffa040, KIND.glow); K.k = 0.8; K.extrude(oct(4.05, 10.6), 0.4, 0.5, { b: 0, back: false });
    emblem(K, 0, 10.6, 0.6, 3.3, { face: 0xc0bcc8 });
    surf(K, C.gold, KIND.metal);
    for (const s of [-1, 1]) K.rod([s * 2.2, 14.5, -0.4], [s * 3.2, 16, -0.4], 0.3, 0.3, 6);
    // throne block
    surf(K, C.slate); K.box(0, 0.5, -3, 6, 1, 3, { b: 0.15 });
    surf(K, C.stoneCool); K.extrude([[-2, 1], [2, 1], [2.4, 4], [0, 5.6], [-2.4, 4]].map(([x, y]) => [x, y]), -4.2, -3.2, { b: 0.2 });
    K.pop(); K.pop();
  }

  // rubble along the foot of the wall
  for (let i = 0; i < 40 * clamp(Q, 0.6, 1.2); i++) {
    const a = R() * TAU; if (gates.some((g) => Math.abs(angDiff(g.a, a)) < g.w)) continue;
    const [x, z] = at(a, rnd(26, 26.8)), r = rnd(0.5, 1.2);
    if (flames.some((f) => Math.hypot(f.x - x, f.z - z) < 2.2)) continue;
    boulder(near, x, 0, z, r, r * rnd(0.8, 1.4), ROCKS[i % 5]);
  }

  // ---- the mountain's hollow
  const ring = (r0, hf, a0 = 0, a1 = TAU) => (u) => { const a = lerp(a0, a1, u), [x, z] = at(a, r0); return { x, z, nx: -Math.sin(a), nz: -Math.cos(a), h: hf(a) }; };
  const ridge = (a, k) => fbm(Math.cos(a) * k + 5, Math.sin(a) * k + 3, 3);
  const GAP = 0.2;
  const nS = 6, span = (TAU - GAP * 2) / nS;
  for (let i = 0; i < nS; i++) {
    const a0 = HERO + GAP + i * span, a1 = a0 + span, K = kitAt(a0 + span / 2);
    cliff(K, ring(BACK + 8, (a) => 22 + 16 * ridge(a, 2.5), a0, a1), { len: (BACK + 8) * span, y0: TOP - 6, col: ROCKS[0], col2: ROCKS[2], depth: 3, seed: 10 + i, cap: 14, lean: 0.05 });
    cliff(far, ring(BACK + 22, (a) => 60 + 20 * ridge(a + 1, 2), a0, a1), { len: (BACK + 22) * span, y0: 0, col: ROCKS[3], col2: ROCKS[2], depth: 5, seed: 30 + i, cap: 20, lean: -0.05 });
  }
  surf(far, 0x6a5a60, KIND.rock); revolve(far, [[BACK + 2, TOP + 1, 0.6], [BACK + 30, TOP + 2, 0.7]], HERO + 0.3, HERO + TAU - 0.3, 48);
  // vault overhead with an oculus
  {
    const G = [], nu = 48, nv = 10;
    for (let j = 0; j <= nv; j++) { const row = []; for (let i = 0; i <= nu; i++) {
      const a = (i / nu) * TAU, t = j / nv, n = fbm(Math.cos(a) * 3 + t * 3, Math.sin(a) * 3, 3);
      const r = lerp(BACK + 34, 16, t) + (n - 0.5) * 14, y = lerp(55, 85, Math.sin(t * 1.57)) + (n - 0.5) * 16;
      row.push([Math.sin(a) * r, y, Math.cos(a) * r, 0.5 + n * 0.6]); } G.push(row); }
    surf(far, ROCKS[3], KIND.rock); facets(far, G, (p) => [p[0] * 1.2, p[1] + 10, p[2] * 1.2], 0.6);
  }
  for (let i = 0; i < 40 * clamp(Q, 0.5, 1); i++) {
    const a = R() * TAU, r = rnd(30, 62), [x, z] = at(a, r);
    spire(far, x, lerp(84, 66, (r - 30) / 32), z, rnd(2, 4.5), rnd(10, 24), ROCKS[3], { rx: Math.PI });
  }
  // the cleft behind the gate: receding fins
  place(far, HERO, BACK + 10);
  for (const s of [-1, 1]) {
    crag(far, s * 17, -2, 0, 8, 70, ROCKS[1], { tiers: 5, taper: 0.15, lean: 0.02 });
    for (let i = 1; i < 5; i++) crag(far, s * (14 + i * 3 + rnd(-2, 2)), -2, -i * 22, 10, 90, ROCKS[i % 5], { tiers: 4, taper: 0.1, lean: 0.02 });
  }
  rockTube(far, [[-22, 20, -30], [-10, 34, -30], [10, 35, -30], [22, 22, -30]], (t) => 4 + 4 * Math.abs(t - 0.5) * 2, ROCKS[0]);
  rockTube(far, [[-20, 40, -4], [0, 50, -4], [20, 42, -4]], (t) => 6 + 5 * Math.abs(t - 0.5) * 2, ROCKS[2], { seed: 8 });
  far.pop();
  for (const s of [-1, 1]) {
    const [cx, cz] = at(HERO + s * 0.3, 30);
    boulder(near, cx, 0, cz, 1.5, 1.3, ROCKS[3]);
    crystals(near, cx, 0.8, cz, 1.7, 0xffa63a, 6);
  }
  for (let i = 0; i < 12; i++) { const a = HERO + 0.55 + i * 0.47; const [x, z] = at(a, BACK + 4); crystals(kitAt(a), x, TOP + 1.5, z, rnd(2.2, 3.6), i % 3 === 1 ? 0x58c8d8 : 0xffa63a, 5); }

  // ---- light
  const pools = [{ x: 0, z: 0, r: 18, core: 0.6 }];
  const shafts = [];
  const beam = (x, z, w, i, len = 80) => shafts.push({ a: [x + sunDir.x * len, sunDir.y * len, z + sunDir.z * len], b: [x - sunDir.x * 3, -sunDir.y * 3, z - sunDir.z * 3], w0: w * 0.7, w1: w, i });
  beam(-3, -6, 8, 0.45);
  for (const [da, r, w] of [[-0.5, 21, 3.5], [0.45, 22, 3], [-1.0, 23, 4], [1.1, 22, 3.5], [2.4, 22, 4], [-2.3, 22, 4], [0.1, 20, 2.5]]) {
    const [x, z] = at(HERO + da, r); beam(x, z, w, 1); pools.push({ x, z, r: w * 1.6, i: 1, core: 0.3 });
  }
  const F = makeField({ fires, pools, half: 50, shade: [0.3, 20, 60, 0.5], yRange: 30, fireH: 5, wobble: 10, haze: [30, 0.008, 40, 0.2], hazeCol: [0.16, 0.14, 0.26] });
  const mat = stoneMat(F, { brick: [2.2, 1.1], scale: 0.6, ring: true });
  const farMat = stoneMat(F, { scale: 0.25 });
  S.add(arenaFloor(F, 30));
  addMesh(S, near, mat, true);
  for (const K of sectors) addMesh(S, K, mat, false, false);
  addMesh(S, far, farMat, false, false);
  S.add(B.build(F), makeCrowd(seats, F));
  S.add(makeFlames(flames, F), makeHalos(halos, F), makeSparks(flames, { per: 10, rise: 5, size: 0.06, drift: 2 }), makeShafts(shafts, [1, 0.75, 0.45], 0.32));
  const motes = Array.from({ length: 60 }, () => { const [x, z] = at(R() * TAU, rnd(4, 26)); return { x, y: rnd(0, 6), z, s: 1 }; });
  S.add(makeSparks(motes, { per: 3, rise: 6, col: [1.6, 1.1, 0.6], size: 0.05, speed: 0.08, spread: 4, drift: 4 }));

  const [gx, gz] = at(HERO, WALL + 14);
  A.focus = new THREE.Vector3(gx, 8, gz);
  A.camLimit = 21;
  A.floorAt = () => 0;
  A.dust = 0xc8a888;
  A.intro = {
    pos: [[2, 9, -12], [11, 8.5, -5], [14, 5.5, 6], [8.5, 2.8, 11]],
    look: [[gx, 11, gz], [gx * 0.8, 7, gz * 0.8], [-4, 2.5, -8], [-0.5, 1.3, -1.5]],
  };
  let ex = 0;
  A.cheer = (v = 1) => { ex = Math.max(ex, v); };
  A.updaters.push((dt, t, cam) => {
    dt = dt > 0 ? dt : 0;
    if (U.uWave.value.w > 0 || POST.impact > 0.2 || U.uDim.value > 0.3) ex = Math.max(ex, 0.8);
    ex = damp(ex, 0, 0.6, dt);
    F.uExcite.value = damp(F.uExcite.value, ex, 4, dt);
  });
  return true;
}
