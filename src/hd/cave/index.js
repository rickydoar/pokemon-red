import * as THREE from 'three';
import { clamp, lerp, smooth, damp, noise, fbm } from '../../core.js';
import { G } from '../../state.js';
import { QUALITY, U } from '../shared.js';
import { FX, rgb } from '../town/kit.js';
import { CaveScene, MOON, WARM } from './scene.js';
import { Cavern, tint } from './cavern.js';
import { smin, n3 } from './geo.js';
import { stalagmite, stalactite, column, boulder, crystal, buttress } from './forms.js';
import * as P from './props.js';
import { CFX } from './mats.js';
import * as fx from './fx.js';

// Mt. Moon interior. See ../rooms/index.js for the contract.

// Mirrors CAVE_PATH in src/interiors.js (importing it here would be circular).
const PATH = [[0, 40, 6], [0, 26, 6], [-14, 14, 9], [-6, 0, 6], [12, -8, 10], [10, -24, 6], [-4, -34, 9], [-4, -48, 5]];
const SPOTS = [[-8, 20, 3], [6, -4, 3], [10, -20, 3], [0, -31, 3], [-4, -38, 4.5], [-17.6, 4.6, 2.5], [18, -15, 2.5], [-11, -36, 2.5], [0, 40, 4], [-4, -47, 4], [0, 44, 4], [-4, -51, 4]];
const WATER_Y = -0.3;
const MOON_DIR = [0.22, 1, -0.28];

// Side grottoes carved beyond the walkable tunnel: [x, z, rx, rz]
const ALCOVES = [[-24, 14, 8, 9.5], [25, -7, 8, 9], [1, -15, 5, 4.5], [-15, -41, 5.5, 5.5], [7.5, -42, 5.5, 5.5], [-2, 12, 3.5, 4]];
// Pools: [x, z, rx, rz]
const POOLS = [[-23, 14, 7.5, 8], [24, -6.5, 7.8, 7.5], [-14.5, -41.5, 4.2, 4.2], [7, -42.5, 4.2, 4.2]];

const ell = (x, z, [cx, cz, rx, rz]) => (Math.hypot((x - cx) / rx, (z - cz) / rz) - 1) * Math.min(rx, rz);
const segD = (x, z, a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], t = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz), 0, 1); return Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t); };

// The worn trail bends around the pedestal.
const TRAIL = [[0, 56], [0, 40], [-0.5, 27], [-9, 19], [-12, 12], [-6, 1], [4, -4], [11, -10], [10.5, -23], [3, -29], [-1, -33], [-0.5, -38], [-3, -43], [-4, -60]];
const trailCurve = new THREE.CatmullRomCurve3(TRAIL.map(([x, z]) => new THREE.Vector3(x, 0, z))).getSpacedPoints(90).map((p) => [p.x, p.z]);
const trailD = (x, z) => { let d = 1e9; for (let i = 0; i < trailCurve.length - 1; i++) { const a = trailCurve[i]; if (Math.abs(a[1] - z) > 12) continue; d = Math.min(d, segD(x, z, a, trailCurve[i + 1])); } return d; };

function zoneColor(z) { return z > 24 ? MOON.azure : z > 6 ? MOON.cyan : z > -2 ? MOON.teal : z > -27 ? MOON.violet : MOON.pink; }

export function build(A) {
  const caveD = A.caveD;
  const box = { x0: -40, z0: -70, w: 80, d: 136, y0: -3, h: 24 };
  const C = new CaveScene(A, { seed: 21, box, waterY: WATER_Y, rock: 0x8c88aa });
  const R = C.R, r = (a, b) => C.r(a, b);

  const poolD = (x, z) => { let d = 1e9; for (const p of POOLS) d = Math.min(d, ell(x, z, p)); return d + (noise(x * 0.25, z * 0.25) - 0.5) * 1.6; };
  const wall = (x, z) => {
    let d = caveD(x, z) - 1.3;
    for (const a of ALCOVES) d = smin(d, ell(x, z, a), 3);
    // exit passages run on past the walkable ends
    d = smin(d, segD(x, z, [0, 40], [0, 58]) - 4.2, 2);
    d = smin(d, segD(x, z, [-4, -48], [-4, -62]) - 4, 2);
    return d;
  };
  const ROOFS = [[0, 40, 8.5], [0, 28, 8.5], [-16, 14, 15], [-6, 0, 10], [14, -8, 17], [10, -23, 10], [-4, -36, 17], [-4, -52, 8.5]];
  const roof = (x, z) => { let s = 0, w = 0; for (const [a, b, h] of ROOFS) { const k = 1 / (Math.pow(Math.hypot(x - a, z - b), 4) + 400); s += h * k; w += k; } return s / w; };
  const floor = (x, z) => {
    const pd = poolD(x, z), cd = caveD(x, z);
    let h = 0;
    if (cd > 0.3) h = smooth(0.3, 6, cd) * (0.4 + fbm(x * 0.2, z * 0.2, 2) * 1.4) * (1 - smooth(44, 40, -Math.abs(z)) * 0);
    if (Math.abs(x) < 5 && z > 44 || Math.abs(x + 4) < 5 && z < -50) h = 0;
    if (pd < 2.5) h = lerp(h, pd > 0 ? WATER_Y * (1 - smooth(0, 1.6, pd)) : WATER_Y - 2.2 * smooth(0, -5, pd) - 0.02, 1 - smooth(1.2, 2.5, pd));
    return h;
  };
  // Rock never enters the walkable tunnel below head height.
  const limit = (x, y, z) => (y < 4 ? Math.max(caveD(x, z) + 0.1, y - 4 + Math.max(0, caveD(x, z))) : 99);
  const cav = new Cavern(box, { wall, roof, floor, limit });
  C.ground = floor;
  C.bake.occlude = cav.occluder();

  const taken = SPOTS.map((s) => [...s]);
  const claim = (x, z, rad) => taken.push([x, z, rad]);
  const free = (x, z, rad) => !taken.some(([a, b, q]) => Math.hypot(a - x, b - z) < q + rad);
  const veins = [];

  // ---------- colliders for water inside the tunnel ----------
  for (let x = -26; x <= 26; x += 1) for (let z = -56; z <= 48; z += 1) if (caveD(x, z) < 0.5 && poolD(x, z) < 0.9) A.circ(x, z, 0.75);

  // ---------- entrance mine ----------
  const track = P.rails(C, [[3.4, 58], [3.4, 44], [3.4, 34], [3.2, 28], [1.5, 23.5], [-1.5, 20.5]]);
  P.cart(C, track, 0.62, null); P.cart(C, track, 0.86, MOON.cyan); P.buffer(C, track, 1);
  for (let t = 0; t <= 1; t += 0.05) { const p = track.getPointAt(t); claim(p.x, p.z, 1.6); }
  [[41, -1.8], [35, 1.2], [29.5, -1.8]].forEach(([z, l], i) => P.support(C, 0, z, 0, 10.4, 5.6, { lamp: l, roof: i < 2 ? 5.6 : 0 }));
  P.supplies(C, -4.2, 32.5, 1.4); claim(-4.2, 32.5, 2.5);

  // exits
  for (const [x, z, s] of [[0, 57, 1], [-4, -61, -1]]) {
    P.support(C, x, z - s * 9, 0, 6.6, 5.2, { lamp: 0 });
    P.support(C, x, z - s * 4, 0, 6.4, 5.2);
    const door = fx.opening(C.U, new THREE.PlaneGeometry(12, 12), 1, 0xffe2b0);
    door.position.set(x, 4, z + s * 1.5); C.extra.push(door);
    C.lightAt(x, 3, z - s * 3, 0xffd8a0, 3.2, 16); C.lightAt(x, 2.5, z - s * 10, 0xffd8a0, 1.2, 10);
    C.halo(x, 3, z - s * 1, 7, 0xffd8a0, 0.5);
    C.beamL.push({ a: [x, 4.5, z], b: [x, 0.5, z - s * 16], r0: 3, r1: 4, col: 0xffd8a0, k: 0.08, fade: 0.8 });
  }

  // ---------- hiker's camp ----------
  P.tent(C, -14.6, 22.6, 2.7); claim(-14.6, 22.6, 2.8);
  P.lampPost(C, -11.5, 25.2, -2.2); claim(-11.5, 25.2, 1);

  // ---------- crystal grotto ----------
  const hero = (x, z, size, col, dir, o) => { veins.push([x, z, size * 2.2]); claim(x, z, size * 0.5); return C.gemsAt(x, floor(x, z) + 0.2, z, size, col, dir, o); };
  hero(-26, 11.5, 7.5, MOON.cyan, [0.35, 1, 0.1], { n: 11, power: 3.2, reach: 20 });
  boulder(C.forms, R, -26, -0.6, 11.5, 3.4, 1.6, 3.2, C.rock, { vein: 1, caus: 0.6 });
  hero(-24.5, 20, 4, MOON.azure, [0.4, 1, -0.3]);
  hero(-21, 7.5, 3.6, MOON.teal, [0.5, 1, 0.4]);
  C.moonShaft(-20, WATER_Y, 15, 2.6, MOON_DIR, cav.ceil(-17.5, 12) + 0.5);
  column(C.decor, -1.2, 11.5, cav.ceil(-1.2, 11.5), 1.5, C.rock); claim(-1.2, 11.5, 3);
  hero(-3.4, 13.6, 2.6, MOON.cyan, [-0.6, 1, 0.4]);
  A.circ(-3.4, 13.6, 1);

  // ---------- passage ----------
  P.support(C, -6.5, 1, -0.75, 11, 5.8, { lamp: 0 });
  P.lampPost(C, -13.5, 3.2, -0.6); claim(-13.5, 3.2, 1);
  hero(-1.5, 5.5, 2.4, MOON.teal, [-0.7, 1, -0.3]);

  // ---------- Team Rocket dig ----------
  P.drillRig(C, 2.6, -12.6, Math.PI + 0.75); claim(2.6, -12.6, 4.5);
  hero(-1.2, -17, 5, MOON.violet, [0.6, 1, 0.6], { power: 2.6, reach: 14 });
  P.generator(C, -1.6, -8.4, 1.3); claim(-1.6, -8.4, 2);
  P.consoleDesk(C, 7.2, -14.6, -0.3); claim(7.2, -14.6, 2);
  P.tank(C, 5.6, -17.3, MOON.violet); P.tank(C, 9.2, -17.2, MOON.cyan); claim(7.4, -17.3, 3);
  P.floodlight(C, 3.2, -8.6, Math.PI + 0.2); claim(3.2, -8.6, 1);
  P.cable(C, [[-1, -9], [0.5, -10.5], [1.8, -11.5]]); P.cable(C, [[-0.8, -8.2], [1.5, -7.8], [3.2, -8.6]]); P.cable(C, [[4.4, -13.5], [6, -13.6], [6.6, -14.6]]);
  P.rocketStash(C, 11.5, -0.6, 0.3); claim(11.5, -0.6, 2.6);
  P.banner(C, 14.2, -1.2, 0.2); P.banner(C, 5.2, -11.2, 0.3); claim(14.2, -1.2, 1.5);

  // great lake
  hero(27.5, -8, 9, MOON.violet, [-0.3, 1, 0.15], { n: 13, power: 3.4, reach: 24 });
  boulder(C.forms, R, 27.5, -0.6, -8, 4, 1.8, 3.8, C.rock, { vein: 1, caus: 0.6 });
  hero(25, 0.5, 4.2, MOON.azure, [-0.4, 1, -0.4]);
  hero(24, -13.5, 3.8, MOON.pink, [-0.5, 1, 0.4]);
  {
    const [wx, wz] = cav.cast(24, 8, -3, 1, 0.1);
    C.extra.push(fx.waterfall(C.U, wx - 0.6, 9, wz, WATER_Y, 2.6, -1, -0.1, 0x70c8ff));
    boulder(C.decor, R, wx + 0.3, 9.6, wz, 2.2, 1.2, 2.6, C.rock);
    C.lightAt(wx - 3, 3, wz, 0x60b8ff, 1.4, 10);
    for (let i = 0; i < 4; i++) C.mistL.push({ x: wx - 2.5, y: 0.6 + i * 0.3, z: wz + r(-1.5, 1.5), r: 3.5, col: 0x80c0ff, k: 0.12 });
  }
  C.moonShaft(21.5, WATER_Y, -4.5, 3, MOON_DIR, cav.ceil(24, -8) + 0.5);

  // checkpoint
  P.barricade(C, 6.2, -21.5, 0.15); P.barricade(C, 14.6, -21.2, -0.15); claim(6.2, -21.5, 2); claim(14.6, -21.2, 2);
  P.rocketStash(C, 15.3, -25.5, -1.3); claim(15.3, -25.5, 2.4);
  P.floodlight(C, 13.8, -18.3, -0.6, 0xffd0c0); claim(13.8, -18.3, 1);
  P.stringLights(C, [4.5, 5.5, -19], [16.5, 5.5, -19], 9, 0xff7050, 1);
  P.support(C, 10.4, -19, 0.1, 12.4, 6.2);

  // ---------- fossil sanctum ----------
  pedestal(C, -4, -38); A.circ(-4, -38, 1.7);
  C.moonShaft(-4, 0, -38, 2.7, MOON_DIR, cav.ceil(-1, -42) + 0.5, 0xc0d0ff, { power: 1.5, k: 0.13 });
  hero(-15.5, -42.5, 6.5, MOON.pink, [0.4, 1, 0.25], { n: 11, power: 3, reach: 18 });
  hero(8, -43, 6.5, MOON.silver, [-0.4, 1, 0.25], { n: 11, power: 3, reach: 18 });
  for (const [x, z] of [[-15.5, -42.5], [8, -43]]) boulder(C.forms, R, x, -0.5, z, 2.6, 1.3, 2.6, C.rock, { vein: 1, caus: 0.6 });
  hero(-12.5, -29.5, 2.8, MOON.violet, [0.5, 1, -0.5]);
  P.supplies(C, -6.5, -25.6, 2.9); claim(-6.5, -25.6, 2.4);
  P.lampPost(C, -1.5, -25.3, -1.9); claim(-1.5, -25.3, 1);
  

  // ---------- scattered dressing along the walls ----------
  const edge = [];
  for (let i = 0; i < 2600; i++) {
    const x = r(-34, 34), z = r(-56, 50), w = cav.W.at(x, z);
    if (w > -2.6 && w < -0.6) edge.push([x, z]);
  }
  let nG = 0, nS = 0, nC = 0;
  for (const [x, z] of edge) {
    if (z > 45 || z < -50 || poolD(x, z) < 0.8 || !free(x, z, 1.2)) continue;
    const [gx, gz] = cav.W.grad(x, z), cd = caveD(x, z), y = floor(x, z), roll = R();
    const mine = z > 27;
    if (roll < 0.3 && nG < 26 && free(x, z, 3)) {
      const s = r(1.1, 2.3) * (mine ? 0.7 : 1);
      C.gemsAt(x, y + 0.1, z, s, R() < 0.8 ? zoneColor(z) : MOON.azure, [-gx * 0.6, 1, -gz * 0.6], { n: 6 });
      veins.push([x, z, 4]); claim(x, z, 3.5); nG++;
      if (cd < 0.3) A.circ(x, z, s * 0.4);
    } else if (roll < 0.62 && nS < 40) {
      const h = r(1.2, 3.6) * (mine ? 0.6 : 1), rad = h * r(0.22, 0.3);
      stalagmite(C.forms, x, y, z, h, rad, C.rock);
      for (let k = 0; k < 2; k++) { const a = r(0, 6.28), q = rad * 1.5; stalagmite(C.forms, x + Math.cos(a) * q, y, z + Math.sin(a) * q, h * r(0.3, 0.55), rad * 0.55, C.rock); }
      if (cd < 0.4) A.circ(x, z, rad * 1.1);
      claim(x, z, 1.6); nS++;
    } else if (roll < 0.8 && nC < 18 && !mine) {
      C.caps(x - gx * 0.6, z - gz * 0.6, z < -27 ? 0xff90d0 : MOON.teal, 5, r(0.25, 0.4)); claim(x, z, 2); nC++;
    } else if (roll < 0.95) {
      const s = r(0.5, 1.3); boulder(C.forms, R, x + gx * 0.4, y + s * 0.2, z + gz * 0.4, s * 1.2, s * 0.8, s, C.rock); claim(x, z, s);
    }
  }
  // buttresses break up the walls
  for (let i = 0, n = 0; i < 4000 && n < 46; i++) {
    const x = r(-36, 36), z = r(-54, 46), w = cav.W.at(x, z);
    if (w < -0.8 || w > 0.6 || caveD(x, z) < 1.2 || !free(x, z, 0.5) || (z > 26 && z < 46)) continue;
    const [gx, gz] = cav.W.grad(x, z), h = r(3, 8);
    buttress(C.decor, R, x + gx * 0.6, Math.max(floor(x, z), -1.5), z + gz * 0.6, h, r(1.3, 2.4), C.rock, { dx: gx, dz: gz, caus: poolD(x, z) < 3 ? 0.6 : 0 });
    claim(x, z, 2.5); n++;
  }
  // crystals high on the walls
  for (let i = 0, n = 0; i < 400 && n < 22; i++) {
    const [px, pz] = PATH[1 + ((R() * 6) | 0)], a = r(0, 6.28), y = r(4.5, 9), dx = Math.cos(a), dz = Math.sin(a);
    const [x, z] = cav.cast(px, y, pz, dx, dz, 30);
    if (Math.hypot(x - px, z - pz) > 28 || cav.sdf(x - dx, y, z - dz) > 0) continue;
    C.gemsAt(x + dx * 0.2, y, z + dz * 0.2, r(1.4, 2.8), zoneColor(z), [-dx, -0.1, -dz], { n: 5, base: false, power: 1.4 });
    veins.push([x, z, 4]); n++;
  }
  // stalactites
  for (let i = 0, n = 0, max = fx.count(150); i < 3000 && n < max; i++) {
    const x = r(-32, 32), z = r(-52, 44);
    if (cav.W.at(x, z) > -2 || (z > 26 && Math.abs(x) < 6)) continue;
    if (Math.hypot(x + 2, z + 41) < 4 || Math.hypot(x + 19, z - 13) < 4 || Math.hypot(x - 23, z + 7) < 4.5) continue;
    const c = cav.ceil(x, z); if (c < 8) continue;
    const h = Math.min(c - 6.5, r(1, 3.2) * (c > 12 ? 1.4 : 1));
    stalactite(C.decor, x, c, z, h, h * r(0.16, 0.24), C.rock); n++;
  }
  // pebbles on the floor
  for (let i = 0, n = 0, max = fx.count(160); i < 3000 && n < max; i++) {
    const x = r(-24, 24), z = r(-50, 44), cd = caveD(x, z);
    if (cd > 0 || poolD(x, z) < 1.5 || trailD(x, z) < 2.2) continue;
    const s = r(0.06, 0.2); boulder(C.decor, R, x, 0.02, z, s * 1.3, s * 0.7, s, 0x9a94b0, { sides: 6, rings: 4, planes: 4 }); n++;
  }
  // shore stones
  for (const [cx, cz, rx, rz] of POOLS) for (let i = 0; i < 26; i++) {
    const a = (i / 26) * 6.283 + r(-0.1, 0.1); let q = 0.6;
    while (q < 1.5 && poolD(cx + Math.cos(a) * rx * q, cz + Math.sin(a) * rz * q) < 0.3) q += 0.03;
    const x = cx + Math.cos(a) * rx * q, z = cz + Math.sin(a) * rz * q;
    if (cav.W.at(x, z) > 0 || R() < 0.35) continue;
    const s = r(0.25, 0.6); boulder(C.forms, R, x, floor(x, z) + 0.05, z, s * 1.3, s * 0.6, s, 0x8a88a8, { sides: 8, rings: 5 });
  }

  // ---------- shell ----------
  const veinAt = (x, y, z) => { let v = 0; for (const [a, b, q] of veins) { const d = Math.hypot(a - x, b - z); if (d < q) v = Math.max(v, 1 - d / q); } return v * (1 - smooth(6, 12, y)); };
  const q = clamp(Math.sqrt(QUALITY.k), 0.7, 1.1);
  cav.build(C, {
    s: 0.62 / q, fs: 0.6, top: 22,
    color: (x, y, z) => tint(tint(0x8e88ac, 0xa898a8, smooth(20, 34, z)), 0x6c6a98, smooth(4, 16, y)),
    floorCol: (x, y, z) => tint(0x8a84a0, 0x9c90a4, fbm(x * 0.08, z * 0.08, 2) * 1.6 - 0.3),
    path: (x, z) => Math.max(1 - smooth(1.2, 3.2, trailD(x, z)), (1 - smooth(3.5, 5, Math.hypot(x + 4, z + 38))) * 0.9),
    wet: poolD, vein: veinAt,
  });
  const tints = [0x30c8f0, 0x6070ff, 0xd070e0, 0x7090ff];
  POOLS.forEach(([cx, cz, rx, rz], i) => {
    C.pool({ x0: cx - rx - 2, z0: cz - rz - 2, w: rx * 2 + 4, d: rz * 2 + 4, s: 0.5 }, (x, z) => (cav.W.at(x, z) > 3 ? -1 : WATER_Y - floor(x, z)), tints[i]);
    C.lightAt(cx, 0.8, cz, tints[i], 0.8, rx * 1.8);
    for (let k = 0; k < 5; k++) C.mistL.push({ x: cx + r(-0.5, 0.5) * rx, y: 0.5, z: cz + r(-0.5, 0.5) * rz, r: rx * 0.8, col: tints[i], k: 0.07 });
  });
  // broad ambient bounce per chamber so the route stays readable
  for (const [x, z, c, p] of [[0, 34, 0xffb070, 0.5], [-12, 14, 0x50a8ff, 0.6], [-6, 0, 0x40c8c0, 0.5], [11, -8, 0x9070ff, 0.6], [10, -23, 0xff8070, 0.45], [-4, -35, 0xc090ff, 0.6]]) C.lightAt(x, 5, z, c, p * 0.6, 15, { through: true });

  for (let i = 0, n = 0, max = fx.count(700); i < 5000 && n < max; i++) {
    const x = r(-32, 32), z = r(-58, 54); if (cav.W.at(x, z) > -1) continue;
    C.mote(x, r(0.6, 6), z, z > 27 ? 0xffc080 : R() < 0.5 ? zoneColor(z) : 0xb0c8ff, { rise: 1.5, drift: 1, k: 1.8 }); n++;
  }
  C.finish({ chunkSize: 34 });

  // ---------- camera ----------
  A.cam = { pitch: 0.3, dist: 8.5, minPitch: 0.12, maxDist: 12 };
  C.U.uCvFollow.value.w = 9; C.U.uCvFollowC.value.setRGB(0.22, 0.21, 0.26);
  let pull = 1;
  const dir = new THREE.Vector3();
  A.updaters.push((dt, t, cam) => {
    const live = G.area === A && G.cam && !G.freeCam;
    const cut = C.U.uCvCut.value;
    if (G.area === A && G.freeCam) { cut.w = -1; C.U.uCvFollow.value.set(G.player.x, 3.5, G.player.z, 9); return; }
    if (!live) { if (U.uCut.value.w > 0) { cut.w = 0; C.U.uCvFollow.value.set(U.uCut.value.x, 3.5, U.uCut.value.z, 9); } else cut.w = -1; return; }
    const L = G.cam.look;
    cut.set(L.x, L.y, L.z, 1);
    C.U.uCvFollow.value.set(L.x, 3.5, L.z + 0.5, 9);
    if (!cam) return;
    // keep the follow camera inside the cavern
    dir.subVectors(cam.position, L); const len = dir.length(); if (len < 0.1) return; dir.divideScalar(len);
    let ok = len;
    for (let d = 1.5; d <= len + 0.01; d += 0.4) if (cav.sdf(L.x + dir.x * d, L.y + dir.y * d, L.z + dir.z * d) > -0.9) { ok = Math.max(2.5, d - 0.4); break; }
    const want = Math.min(1, ok / len);
    pull = want < pull || dt <= 0 ? want : damp(pull, want, 2.5, dt);
    if (pull < 0.999) { cam.position.copy(L).addScaledVector(dir, len * pull); cam.updateMatrixWorld(); }
  });
  return true;
}

/** Carved moon dais, 0.8 m tall, where the two fossils rest. */
function pedestal(C, x, z) {
  const K = C.K; K.push(x, 0, z, 0);
  K.mat(0xb4aec8, 'stone');
  K.lathe(0, -0.05, 0, [[1.95, 0, 0.7], [1.95, 0.2], [1.85, 0.27], [1.6, 0.27], [1.5, 0.35, 0.8], [1.42, 0.68], [1.62, 0.74], [1.62, 0.82], [1.55, 0.85], [0, 0.85]], 40);
  K.mat(0x8c86b0, 'stone'); K.lathe(0, 0.8, 0, [[1.3, 0.005], [0, 0.005]], 40);
  K.mat(0x9cc8ff, 'plain', CFX.soft);
  K.lathe(0, 0.42, 0, [[1.5, 0], [1.48, 0.08]], 40);
  K.lathe(0, 0.8, 0, [[1.36, 0.012], [1.28, 0.012]], 40);
  // inlaid ring on the floor
  K.lathe(0, 0, 0, [[3.3, 0.015], [3.15, 0.015]], 64);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * 6.283 + 0.39;
    K.push(Math.cos(a) * 1.5, 0.45, Math.sin(a) * 1.5, -a + Math.PI / 2); K.mat(0xe0c890, 'plain', FX.gloss); K.box(0, 0, 0, 0.22, 0.4, 0.16, { b: 0.04 }); K.pop();
  }
  // cushions of light under each fossil
  for (const s of [-0.9, 0.9]) { K.mat(0xffd890, 'plain', CFX.soft); K.lathe(s, 0.8, 0, [[0.42, 0.02], [0.34, 0.02]], 24); }
  K.pop();
  for (let i = 0; i < 10; i++) {
    const a = Math.PI + (i / 9) * Math.PI, d = 2.05;
    if (Math.abs(Math.cos(a)) > 0.2 || true) crystal(C.gems, C.R, new THREE.Vector3(x + Math.cos(a) * d * 0.95, -0.05, z + Math.sin(a) * d * 0.95), new THREE.Vector3(Math.cos(a) * 0.5, 1, Math.sin(a) * 0.5), C.r(0.35, 0.7), 0.1, i % 2 ? MOON.silver : MOON.pink);
  }
  C.halo(x, 1.3, z, 3, 0xa8c0ff, 0.15);
}
