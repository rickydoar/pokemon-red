import * as THREE from 'three';
import { clamp, lerp, smooth, damp, noise, fbm } from '../../core.js';
import { G } from '../../state.js';
import { QUALITY, U } from '../shared.js';
import { FX } from '../town/kit.js';
import { CaveScene, MOON } from './scene.js';
import { Cavern, tint } from './cavern.js';
import { smin, smax, Field2 } from './geo.js';
import { stalagmite, stalactite, boulder, crystal, buttress, crag } from './forms.js';
import * as P from './props.js';
import { CFX } from './mats.js';
import * as fx from './fx.js';
import { CAVE_PATH } from './path.js';
import { CAVERN_BOX, SIDE_POOLS, SIDE_WATER, sideShape, reserve, dress } from './branches.js';

// Mt. Moon interior. See ../rooms/index.js for the contract.

// NPC, pickup and exit spots that stay clear: [x, z, radius]
const SPOTS = [[-8, 20, 3], [6, -4, 3], [10, -20, 3], [0, -31, 3], [-4, -38, 5], [-17.5, 4.5, 3], [18, -15, 2.6], [-11, -36, 2.6], [0, 40, 4], [-4, -47, 4], [0, 44, 4], [-4, -51, 4]];
const WATER_Y = -0.3;
const MOON_DIR = [0.2, 1, -0.3];

// Side grottoes carved beyond the walkable tunnel: [x, z, rx, rz]
const ALCOVES = [[3, 14, 7, 7], [-25, 12, 8, 10], [-18, 22, 4, 4], [-22, 0, 7, 7], [-3, -13.5, 7, 6], [1, -17, 4, 3.5], [15, -28, 3, 3], [-15, -30.5, 3.5, 3.5], [26, -8, 8, 10], [24, -19, 6, 6], [-15, -42, 6, 6], [7.5, -43, 6, 6]];
// Pools: [x, z, rx, rz, tint]
const POOLS = [[-25.5, 11.5, 7, 7, 0x30c0f0], [-23.5, 0.5, 5.5, 5.5, 0x30c0f0], [26, -7, 7.5, 8, 0x5878ff], [25, -18, 5, 5, 0x5878ff], [-15, -42.5, 4.6, 4.6, 0xc070f0], [7.5, -43.5, 4.6, 4.6, 0x7090ff]];

const ell = (x, z, [cx, cz, rx, rz]) => (Math.hypot((x - cx) / rx, (z - cz) / rz) - 1) * Math.min(rx, rz);
const segD = (x, z, a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], t = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz), 0, 1); return Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t); };

// The worn trail bends around the pedestal.
const TRAIL = [[0, 60], [0, 40], [-0.5, 27], [-8, 20], [-11.5, 13], [-7, 3], [-2, -2], [6, -6], [11, -11], [10.5, -23], [4, -28.5], [-1.5, -32.5], [-0.6, -38], [-3, -43.5], [-4, -64]];

function zoneColor(z) { return z > 22 ? MOON.azure : z > 4 ? MOON.cyan : z > -3 ? MOON.teal : z > -27 ? MOON.violet : MOON.pink; }

export function build(A) {
  const box = CAVERN_BOX;
  const CF = new Field2(box.x0, box.z0, box.w, box.d, 0.5, A.caveD), caveD = (x, z) => CF.at(x, z);
  const C = new CaveScene(A, { seed: 21, box, waterY: WATER_Y, rock: 0x8e8aac });
  const R = C.R, r = (a, b) => C.r(a, b);

  const trail = new THREE.CatmullRomCurve3(TRAIL.map(([x, z]) => new THREE.Vector3(x, 0, z))).getSpacedPoints(100).map((p) => [p.x, p.z]);
  const TF = new Field2(box.x0, box.z0, box.w, box.d, 1, (x, z) => { let d = 10; for (let i = 0; i < trail.length - 1; i++) if (Math.abs(trail[i][1] - z) < 10 && Math.abs(trail[i][0] - x) < 10) d = Math.min(d, segD(x, z, trail[i], trail[i + 1])); return d; });
  const trailD = (x, z) => TF.at(x, z);

  const S = sideShape(box, (mainD) => (x, z) => {
    let d = mainD(x, z) - 1.4;
    for (const a of ALCOVES) d = smin(d, ell(x, z, a), 3.5);
    d = smin(d, segD(x, z, [0, 40], [0, 60]) - 4.4, 2);
    return smin(d, segD(x, z, [-4, -48], [-4, -64]) - 4.2, 2);
  });
  const PF = new Field2(box.x0, box.z0, box.w, box.d, 0.5, (x, z) => {
    let d = 1e9; for (const p of POOLS) d = smin(d, ell(x, z, p), 3);
    if (d > 12) return Math.min(d, S.pool(x, z));
    d += (noise(x * 0.22, z * 0.22) - 0.5) * 2;
    // keep dry ground around pickups and along the trail
    for (const [sx, sz, sr] of SPOTS) d = smax(d, sr + 0.5 - Math.hypot(x - sx, z - sz), 1.5);
    return smax(d, 4.5 - trailD(x, z), 1.5);
  });
  const poolD = (x, z) => PF.at(x, z);
  const flatK = (x, z) => Math.max(1 - smooth(5, 9, Math.hypot(x - 3.5, z - 18)), 1 - smooth(6, 10, Math.hypot(x + 2, z + 13)), S.flat(x, z));
  const exitK = (x, z) => Math.max(flatK(x, z), z > 44 ? 1 - smooth(4, 7, Math.abs(x)) : z < -50 ? 1 - smooth(4, 7, Math.abs(x + 4)) : 0);
  const wall = S.wall;
  const ROOFS = [[0, 42, 9], [0, 30, 9], [2, 15, 14], [-16, 12, 17], [-22, 0, 16], [-6, 0, 11], [14, -8, 19], [24, -14, 19], [10, -24, 11], [-4, -37, 19], [-4, -54, 9]];
  const roof = (x, z) => { let s = 0, w = 0; for (const [a, b, h] of ROOFS) { const k = 1 / (Math.pow(Math.hypot(x - a, z - b), 4) + 400); s += h * k; w += k; } return s / w; };
  const floor = (x, z) => {
    const pd = poolD(x, z), cd = caveD(x, z);
    let h = cd > 0.3 ? smooth(0.3, 6, cd) * (0.4 + fbm(x * 0.2, z * 0.2, 2) * 1.4) * (1 - exitK(x, z)) : 0;
    if (pd < 2.5) h = lerp(pd > 0 ? WATER_Y * (1 - smooth(0, 1.6, pd)) : WATER_Y - 2.2 * smooth(0, -5, pd) - 0.02, h, smooth(1.4, 2.5, pd));
    return h;
  };
  // Rock never enters the walkable tunnel below head height.
  const limit = (x, y, z) => { if (y > 8) return 99; const cd = caveD(x, z); return Math.min(y > 5 ? 99 : Math.max(cd + 0.1, (y - 3.5) * 2 + Math.min(cd, 0)), S.limit(x, y, z)); };
  const cav = new Cavern(box, { wall, roof: S.roof(roof), floor, limit, carve: S.carve });
  C.ground = floor;
  C.bake.occlude = cav.occluder();

  const taken = SPOTS.map((s) => [...s]);
  const claim = (x, z, rad) => taken.push([x, z, rad]);
  const free = (x, z, rad) => !taken.some(([a, b, q]) => Math.hypot(a - x, b - z) < q + rad);
  const put = (rad, fn, x, z, ...rest) => { claim(x, z, rad); return fn(C, x, z, ...rest); };
  const veins = [], skylights = [];
  reserve(claim, S);

  for (let x = -26; x <= 26; x += 1) for (let z = -56; z <= 48; z += 1) if (caveD(x, z) < 0.5 && poolD(x, z) < 0.9) A.circ(x, z, 0.75);

  const hero = (x, z, size, col, dir, o = {}) => {
    veins.push([x, z, size * 2]); claim(x, z, size * 0.55);
    let y = floor(x, z) + 0.2;
    if (poolD(x, z) < 1) { // island of rock
      y = 0.3; boulder(C.forms, R, x, -0.5, z, size * 0.5, 1.4, size * 0.46, C.rock, { vein: 1, caus: 0.5 });
      for (let i = 0; i < 4; i++) { const a = r(0, 6.28), d = size * 0.45; crag(C.forms, R, x + Math.cos(a) * d, -1.5, z + Math.sin(a) * d, size * 0.16, r(1.6, 2.8), size * 0.15, C.rock, { caus: 0.5 }); }
    }
    if (caveD(x, z) < size * 0.3) A.circ(x, z, size * 0.35);
    return C.gemsAt(x, y, z, size, col, dir, { n: 11, power: 2 + size * 0.2, reach: 8 + size * 1.8, ...o });
  };
  const D = new THREE.Vector3(...MOON_DIR).normalize();
  const moon = (x, y, z, rad, col, o) => {
    const len = (cav.ceil(x + D.x * 12, z + D.z * 12) - y) / D.y + 1;
    skylights.push([x + D.x * len, z + D.z * len, rad + 2]);
    C.moonShaft(x, y, z, rad, MOON_DIR, len, col, o);
  };
  const fall = (x, z, dx, dz, top, w, col) => {
    const l = Math.hypot(dx, dz); dx /= l; dz /= l;
    const [wx, wz] = cav.cast(x, top, z, dx, dz);
    const [bx, bz] = cav.cast(x, 1.5, z, dx, dz);
    // start from whichever is nearer so the sheet clears the rock
    const near = Math.min(Math.hypot(wx - x, wz - z), Math.hypot(bx - x, bz - z)) - 0.8;
    const px = x + dx * near, fz = z + dz * near;
    C.falls(px, top, fz, w, -dx, -dz, col);
    boulder(C.decor, R, px + dx * 2.2, top - 1.1, fz + dz * 2.2, w * 0.75, 1.2, 2.6, C.rock, { rot: Math.atan2(dx, dz) });
    boulder(C.decor, R, px + dx * 3, top + 1.6, fz + dz * 3, w * 0.9, 1.3, 2.4, C.rock, { rot: Math.atan2(dx, dz) });
    for (const s of [-1, 1]) buttress(C.decor, R, px - dz * s * (w * 0.5 + 1.6) + dx, -1.5, fz + dx * s * (w * 0.5 + 1.6) + dz, top + 2, 1.6, C.rock, { dx, dz, n: 2, caus: 0.6 });
    claim(px, fz, w + 2);
  };

  // ---------- entrance mine ----------
  const track = P.rails(C, [[3.3, 60], [3.3, 44], [3.3, 34], [3.3, 27], [3.5, 21], [3.8, 17.5]]);
  P.cart(C, track, 0.6, null); P.cart(C, track, 0.8, MOON.cyan); P.buffer(C, track, 1);
  for (let t = 0; t <= 1; t += 0.04) { const p = track.getPointAt(t); claim(p.x, p.z, 1.8); }
  [[42, -1.6], [36, 1.4], [30, -1.6]].forEach(([z, l], i) => P.support(C, 0, z, 0, 10.6, 5.8, { lamp: l, roof: i < 2 ? 5.8 : 0 }));
  P.stringLights(C, [-5, 5.2, 42], [-5, 5.2, 30], 10, 0xffb050, 0.7);
  put(2.5, P.supplies, -4.3, 33.2, 1.4);
  put(1.2, P.lampPost, -4.8, 39, 0.2);

  for (const [x, z, s] of [[0, 59, 1], [-4, -63, -1]]) {
    P.support(C, x, z - s * 11, 0, 7, 5.6, { lamp: 0 });
    P.support(C, x, z - s * 6.5, 0, 6.8, 5.6, { roof: 4.6 });
    // rock jambs narrow the mouth around the daylight
    for (const k of [-1, 1]) {
      crag(C.decor, R, x + k * 4.6, -0.5, z - s * 2, 2, 7.5, 2.2, C.rock, { rot: 0, taper: 0.8, lean: [-k * 0.12, 0], form: 0.5 });
      crag(C.decor, R, x + k * 3.9, -0.5, z - s * 0.5, 1.4, 3.5 + r(0, 1.5), 1.5, C.rock, { form: 0.5 });
    }
    boulder(C.decor, R, x, 7.6, z - s * 1.5, 5.5, 2, 2.6, C.rock, { rot: 0, form: 0.5 });
    const door = fx.opening(C.U, new THREE.PlaneGeometry(16, 14), 1, 0xffe2b0);
    door.position.set(x, 5, z + s * 1.5); if (s > 0) door.rotation.y = Math.PI; C.extra.push(door);
    C.lightAt(x, 3, z - s * 3, 0xffd8a0, 3, 16); C.lightAt(x, 2.5, z - s * 11, 0xffd8a0, 1.1, 10);
    C.halo(x, 3, z - s * 3, 6, 0xffd8a0, 0.35);
    C.beamL.push({ a: [x, 5, z], b: [x, 0.5, z - s * 18], r0: 3, r1: 4.5, col: 0xffd8a0, k: 0.07, fade: 0.8 });
  }

  // ---------- first grotto, seen straight down the entrance ----------
  hero(2.5, 11.5, 6.5, MOON.azure, [-0.1, 1, 0.35], { alt: MOON.cyan });
  hero(-1.8, 13.5, 3, MOON.cyan, [-0.4, 1, 0.5]);
  hero(7, 14.5, 3.2, MOON.cyan, [-0.5, 1, 0.4]);
  C.shards(2, 8.5, 13, 2.5, 5, 0.9, MOON.cyan);
  moon(4, 0, 17.5, 2.2);

  // ---------- hiker's camp ----------
  put(2.6, P.tent, -17.2, 21.6, 2.3);
  put(2, P.campfire, -13.4, 21.8);
  put(1, P.lampPost, -4.2, 18.2, 2.6);

  // ---------- western lake ----------
  hero(-26.5, 4, 8.5, MOON.cyan, [0.35, 1, 0.25], { n: 13, alt: MOON.azure });
  hero(-30, 15, 5, MOON.azure, [0.5, 1, 0.1], { alt: MOON.cyan });
  hero(-24, 18.5, 3, MOON.teal, [0.5, 1, -0.3]);
  hero(-18.5, -0.5, 3.2, MOON.teal, [0.3, 1, 0.6]);
  fall(-22.5, 2, 0.05, -1, 10, 3.2, 0x50c8ff);
  moon(-22.5, WATER_Y, 12, 2.8);
  C.shards(-24, 9, 5, 3.5, 7, 1.2, MOON.cyan);
  
  C.threads(-20, cav.ceil(-20, 12), 12, 4, 60, 3, 0x40d0ff);

  // ---------- passage ----------
  // timber gantry across the narrows, strung with lanterns
  {
    const ax = -12.6, az = -1.6, bx = -1.8, bz = 6, mx = (ax + bx) / 2, mz = (az + bz) / 2, len = Math.hypot(bx - ax, bz - az), ry = Math.atan2(-(bz - az), bx - ax);
    P.support(C, mx, mz, ry, len, 6.2, { lamp: 0 });
    P.stringLights(C, [ax, 5.6, az], [bx, 5.6, bz], 11, 0xffb050, 1.1);
    claim(ax, az, 2); claim(bx, bz, 2);
  }
  put(1, P.lampPost, -13.8, 3.5, -0.5);
  hero(0.6, 4.8, 2.4, MOON.teal, [-0.4, 1, -0.6], { power: 1.5, reach: 8 });

  // ---------- Team Rocket dig ----------
  put(4.5, P.drillRig, -1.5, -11.5, Math.PI + 0.6);
  hero(-5.5, -16, 6, MOON.violet, [0.5, 1, 0.6], { alt: MOON.pink });
  put(1.8, P.generator, -5.2, -7.2, 1.2);
  put(1, P.floodlight, 1.8, -8.4, Math.PI + 0.7);
  P.cable(C, [[-4.6, -8], [-3.6, -9.6], [-2.6, -10.6]]); P.cable(C, [[-4.4, -7], [-1, -7.6], [1.8, -8.4]]);
  put(1.8, P.consoleDesk, 6.4, -15.6, -0.2);
  put(1.2, P.tank, 4.3, -15.2, MOON.violet); put(1.2, P.tank, 3.2, -17.4, MOON.cyan);
  P.cable(C, [[0.3, -12.8], [3, -14], [5.8, -15.8]]);
  put(2.6, P.rocketStash, 12.5, -0.4, 0.25);
  put(1.2, P.banner, 15.6, -0.6, 0.1); put(1.2, P.banner, 8.6, -0.2, 0.4);

  // ---------- great lake ----------
  hero(27, -17, 10, MOON.violet, [-0.35, 1, 0.3], { n: 14, alt: MOON.azure });
  hero(29.5, -6, 6, MOON.azure, [-0.5, 1, 0], { alt: MOON.violet });
  hero(24.5, 0.5, 3.8, MOON.pink, [-0.4, 1, -0.4]);
  hero(21.5, -21.5, 3.6, MOON.pink, [-0.3, 1, 0.6]);
  fall(27, -10, 1, -0.1, 11, 3.6, 0x7090ff);
  moon(22.5, WATER_Y, -6, 3.2, 0xb0b8ff);
  C.shards(26, 11, -14, 4, 8, 1.4, MOON.violet);
  C.threads(22, cav.ceil(22, -10), -10, 5, 70, 3.5, 0xa080ff);

  // ---------- checkpoint ----------
  P.support(C, 10.5, -18.5, 0.1, 13, 6.4);
  P.stringLights(C, [4.2, 5.6, -18.2], [16.8, 5.6, -19.4], 10, 0xff7050, 1);
  put(1.8, P.barricade, 6.4, -22.5, 0.2); put(1.8, P.barricade, 14.4, -22.3, -0.2);
  put(2.4, P.rocketStash, 14.6, -27.4, -1.1);
  put(1, P.floodlight, 13.2, -25.6, -0.5, 0xffc8b0);
  put(1.2, P.banner, 5.4, -20.4, 0.3);

  // ---------- fossil sanctum ----------
  pedestal(C, -4, -38); A.circ(-4, -38, 1.7);
  C.U.uCvRing.value.set(-4, -38, 6.2, 4.4);
  moon(-4, 0, -38, 2.8, 0xc0d0ff, { power: 1.6, k: 0.15 });
  hero(-16, -44, 8, MOON.pink, [0.35, 1, 0.3], { n: 13, alt: MOON.violet });
  hero(8.5, -45, 8, MOON.azure, [-0.35, 1, 0.3], { n: 13, alt: MOON.silver });
  hero(-12, -46.5, 3, MOON.violet, [0.5, 1, 0.5]); hero(4.2, -47.5, 3, MOON.silver, [-0.5, 1, 0.5]);
  C.shards(-4, 9, -39, 5, 10, 1.1, MOON.silver);
  put(2.4, P.digTable, -8.5, -27.6, 2.7);
  hero(-15.8, -30.5, 3.4, MOON.violet, [0.7, 1, -0.2]);
  C.threads(-4, cav.ceil(-4, -36), -36, 8, 80, 3, 0xff90d8);

  // ---------- scattered dressing along the walls ----------
  const edge = [];
  for (let i = 0; i < 4000; i++) { const x = r(-36, 36), z = r(-56, 50), w = cav.W.at(x, z); if (w > -2.8 && w < -0.6 && !S.owns(x, z)) edge.push([x, z]); }
  let nG = 0, nS = 0, nC = 0;
  for (const [x, z] of edge) {
    if (z > 45 || z < -50 || poolD(x, z) < 0.8 || !free(x, z, 1.2) || trailD(x, z) < 3.5) continue;
    const [gx, gz] = cav.W.grad(x, z), cd = caveD(x, z), y = floor(x, z), roll = R(), mine = z > 27;
    if (roll < 0.3 && nG < 24 && free(x, z, 3)) {
      const s = r(1.2, 2.5) * (mine ? 0.7 : 1);
      C.gemsAt(x, y + 0.1, z, s, R() < 0.8 ? zoneColor(z) : MOON.azure, [-gx * 0.6, 1, -gz * 0.6], { n: 7 });
      veins.push([x, z, 4]); claim(x, z, 3.5); nG++;
      if (cd < 0.3) A.circ(x, z, s * 0.4);
    } else if (roll < 0.6 && nS < 34) {
      const h = r(1.4, 4) * (mine ? 0.6 : 1), rad = h * r(0.2, 0.27);
      stalagmite(C.forms, x, y, z, h, rad, C.rock);
      for (let k = 0; k < 2; k++) { const a = r(0, 6.28), q = rad * r(1.4, 2.2), px = x + Math.cos(a) * q, pz = z + Math.sin(a) * q; stalagmite(C.small, px, floor(px, pz), pz, h * r(0.25, 0.55), rad * 0.5, C.rock); }
      if (cd < 0.4) A.circ(x, z, rad * 1.1);
      claim(x, z, 1.6); nS++;
    } else if (roll < 0.8 && nC < 20 && !mine) {
      C.caps(x - gx * 0.6, z - gz * 0.6, z < -27 ? 0xff90d0 : z < -3 ? 0xb090ff : MOON.teal, 6, r(0.25, 0.45)); claim(x, z, 1.8); nC++;
    } else {
      const s = r(0.5, 1.2); boulder(C.decor, R, x + gx * 0.4, y + s * 0.2, z + gz * 0.4, s * 1.2, s * 0.8, s, C.rock); claim(x, z, s);
    }
  }
  // glowing grass along the foot of the walls and shores
  for (let i = 0, n = 0, max = fx.count(150); i < 6000 && n < max; i++) {
    const x = r(-34, 34), z = r(-50, 28), w = cav.W.at(x, z), pd = poolD(x, z);
    if (w > -0.5 || pd < 0.8 || S.owns(x, z) || trailD(x, z) < 3.5 || (w < -4.5 && pd > 3) || fbm(x * 0.2, z * 0.2, 2) < 0.45) continue;
    C.grass(x, z, z < -27 ? 0xe080ff : z < -3 ? 0x8090ff : 0x40e0d0, r(0.35, 0.7)); n++;
  }
  // buttresses break up the walls
  for (let i = 0, n = 0; i < 5000 && n < 34; i++) {
    const x = r(-37, 38), z = r(-54, 46), w = cav.W.at(x, z);
    if (w < -0.6 || w > 0.8 || caveD(x, z) < 1.4 || S.owns(x, z) || !free(x, z, 0.8) || z > 27) continue;
    const [gx, gz] = cav.W.grad(x, z), h = r(3.5, 9);
    buttress(C.decor, R, x + gx * 0.8, Math.max(floor(x, z), -1.5), z + gz * 0.8, h, r(1.3, 2.2), C.rock, { dx: gx, dz: gz, caus: poolD(x, z) < 3 ? 0.5 : 0 });
    claim(x, z, 2.5); n++;
  }
  // crystals high on the walls
  for (let i = 0, n = 0; i < 500 && n < 24; i++) {
    const [px, pz] = CAVE_PATH[1 + ((R() * 6) | 0)], a = r(0, 6.28), y = r(5, 10), dx = Math.cos(a), dz = Math.sin(a);
    const [x, z] = cav.cast(px, y, pz, dx, dz, 30);
    if (z > 24 || S.owns(x, z) || Math.hypot(x - px, z - pz) > 28 || cav.sdf(x - dx, y, z - dz) > 0 || veins.some(([a2, b2]) => Math.hypot(a2 - x, b2 - z) < 5)) continue;
    C.gemsAt(x + dx * 0.2, y, z + dz * 0.2, r(1.5, 3), zoneColor(z), [-dx, -0.1, -dz], { n: 6, base: false, power: 1.5 });
    veins.push([x, z, 4]); n++;
  }
  // stalactites in clumps
  for (let i = 0, n = 0, max = fx.count(130); i < 3000 && n < max; i++) {
    const cx = r(-32, 34), cz = r(-52, 44);
    if (cav.W.at(cx, cz) > -2.5 || S.owns(cx, cz) || (cz > 27 && Math.abs(cx) < 7)) continue;
    for (let k = 0; k < 5; k++) {
      const x = cx + r(-2, 2) * (k ? 1 : 0), z = cz + r(-2, 2) * (k ? 1 : 0);
      if (skylights.some(([a, b, q]) => Math.hypot(a - x, b - z) < q)) continue;
      const c = cav.ceil(x, z); if (c < 9) continue;
      const h = Math.min(c - 7, (k ? r(0.8, 2.2) : r(2.2, 4)) * (c > 13 ? 1.4 : 1));
      stalactite(C.decor, x, c, z, h, h * r(0.15, 0.22), C.rock); n++;
    }
  }
  // pebbles
  for (let i = 0, n = 0, max = fx.count(220); i < 4000 && n < max; i++) {
    const x = r(-24, 24), z = r(-50, 44), cd = caveD(x, z);
    if (cd > 0 || S.owns(x, z) || poolD(x, z) < 1.5 || trailD(x, z) < 2.4 || Math.hypot(x + 4, z + 38) < 6.5) continue;
    const s = r(0.06, 0.22); boulder(C.small, R, x, 0.02, z, s * 1.3, s * 0.7, s, 0x9a94b0, { planes: 4 }); n++;
  }
  // shore stones
  for (let i = 0, n = 0; i < 8000 && n < 90; i++) {
    const x = r(-34, 36), z = r(-50, 24), pd = poolD(x, z);
    if (pd < -0.2 || pd > 0.7 || cav.W.at(x, z) > -0.5) continue;
    const s = r(0.2, 0.65); boulder(C.small, R, x, floor(x, z) + 0.05, z, s * 1.3, s * 0.6, s, 0x8a88a8, { sides: 8, rings: 5 }); n++;
  }

  dress({ A, C, cav, S, caveD, poolD, floor, claim, free, put, hero, moon, fall, veins, skylights });

  // ---------- shell ----------
  const veinAt = (x, y, z) => { let v = 0; for (const [a, b, q] of veins) { const d = Math.hypot(a - x, b - z); if (d < q) v = Math.max(v, 1 - d / q); } return v * (1 - smooth(6, 12, y)); };
  const q = clamp(Math.sqrt(QUALITY.k), 0.7, 1.1);
  cav.build(C, {
    s: 0.78 / q, fs: 0.8, top: 24,
    color: (x, y, z) => tint(S.rock(x, z, tint(0x8e8aac, 0xae9aa4, smooth(22, 34, z))), 0x66689a, smooth(5, 18, y)),
    floorCol: (x, y, z) => S.rock(x, z, tint(tint(0x8a86a2, 0x9e94a8, fbm(x * 0.08, z * 0.08, 2) * 1.6 - 0.3), 0xa89898, smooth(24, 34, z) * 0.6), 0.5),
    path: (x, z) => Math.max(1 - smooth(1.3, 3.4, trailD(x, z)), S.path(x, z)),
    wet: poolD, vein: veinAt,
  });
  const tintAt = (x, z) => { let best = 1e9, c = 0; for (const p of [...POOLS, ...SIDE_POOLS]) { const d = ell(x, z, p); if (d < best) { best = d; c = p[4]; } } return c; };
  C.pool([{ x0: -36, z0: -10, w: 22, d: 34, s: 0.6 }, { x0: 16, z0: -28, w: 22, d: 32, s: 0.6 }, { x0: -23, z0: -51, w: 38, d: 16, s: 0.6 }, ...SIDE_WATER],
    (x, z) => (cav.W.at(x, z) > 3 || poolD(x, z) > 1 ? -1 : WATER_Y - floor(x, z)), tintAt);
  for (const [cx, cz, rx, rz, c] of POOLS) {
    C.lightAt(cx, 0.8, cz, c, 0.8, rx * 1.8);
    for (let k = 0; k < 4; k++) C.mist(cx + r(-0.5, 0.5) * rx, 0.5, cz + r(-0.5, 0.5) * rz, rx * 0.8, c, 0.07);
  }
  // soft bounce light keeps each chamber readable
  for (const [x, z, c, p] of [[0, 34, 0xffb070, 0.3], [-10, 14, 0x60a8ff, 0.4], [-6, 0, 0x60b0d0, 0.3], [10, -8, 0x9080ff, 0.4], [10, -23, 0xff9080, 0.3], [-4, -35, 0xc0a0ff, 0.4]]) C.lightAt(x, 5, z, c, p * 1.2, 17, { through: true });

  for (let i = 0, n = 0, max = fx.count(800); i < 6000 && n < max; i++) {
    const x = r(-32, 34), z = r(-60, 56); if (cav.W.at(x, z) > -1 || S.owns(x, z)) continue;
    C.mote(x, r(0.6, 7), z, z > 27 ? 0xffc080 : R() < 0.5 ? zoneColor(z) : 0xb0c8ff, { rise: 1.5, drift: 1, k: 1.8 }); n++;
  }
  C.finish({ chunkSize: 48 }); A.water = C.water;

  // ---------- camera ----------
  A.cam = { pitch: 0.27, dist: 8.5, minPitch: 0.12, maxDist: 12 };
  C.U.uCvFollow.value.w = 9; C.U.uCvFollowC.value.setRGB(0.24, 0.23, 0.28);
  let pull = 1;
  const dir = new THREE.Vector3(), cut = C.U.uCvCut.value, fol = C.U.uCvFollow.value;
  A.updaters.push((dt, t, cam) => {
    if (G.area !== A || !G.cam) {
      const u = U.uCut.value; cut.w = u.w > 0 ? 0 : -1; if (u.w > 0) fol.set(u.x, 3.5, u.z, 9);
      return;
    }
    fol.set(G.player.x, 3.5, G.player.z + 0.5, 9);
    if (G.freeCam) { cut.w = -1; return; }
    const L = G.cam.look;
    cut.set(L.x, L.y, L.z, 1);
    if (!cam) return;
    // keep the follow camera inside the cavern
    dir.subVectors(cam.position, L); const len = dir.length(); if (len < 0.1) return; dir.divideScalar(len);
    const rig = G.cam;
    if (rig.cur !== undefined && (Math.abs(len - rig.cur) > 0.05 || Math.abs(dir.y - Math.sin(rig.pitch)) > 0.02)) { cut.w = -1; return; } // scripted camera
    let ok = len;
    // narrower side passages let the camera ride a little closer to the rock
    const gap = lerp(1, 0.6, S.k(L.x, L.z));
    for (let d = 1.5; d <= len + 0.01; d += 0.4) if (cav.sdf(L.x + dir.x * d, L.y + dir.y * d, L.z + dir.z * d) > -gap) { ok = Math.max(2.5, d - 0.4); break; }
    const want = Math.min(1, ok / len);
    pull = want < pull || dt <= 0 ? want : damp(pull, want, 2.5, dt);
    if (pull < 0.999) { cam.position.copy(L).addScaledVector(dir, len * pull); cam.updateMatrixWorld(); }
  });
  return true;
}

/** Carved moon dais, 0.8 m tall, where the two fossils rest. */
function pedestal(C, x, z) {
  const K = C.K; K.push(x, 0, z, 0);
  K.mat(0xb8b2cc, 'stone');
  K.lathe(0, -0.05, 0, [[2.0, 0, 0.7], [2.0, 0.2], [1.9, 0.27], [1.62, 0.27], [1.5, 0.36, 0.8], [1.44, 0.66], [1.64, 0.73], [1.64, 0.81], [1.57, 0.85], [0, 0.85]], 48);
  K.mat(0x7c78a8, 'stone'); K.lathe(0, 0.8, 0, [[1.32, 0.006], [0, 0.006]], 48);
  K.mat(0x90c0ff, 'plain', CFX.soft);
  K.lathe(0, 0.42, 0, [[1.505, 0], [1.49, 0.08]], 48);
  K.lathe(0, 0.8, 0, [[1.4, 0.012], [1.32, 0.012]], 48);
  K.lathe(0, 0.22, 0, [[1.8, 0.01], [1.72, 0.01]], 48);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * 6.283 + 0.26;
    K.push(Math.cos(a) * 1.5, 0.45, Math.sin(a) * 1.5, -a + Math.PI / 2); K.mat(0xd8c8a0, 'stone'); K.box(0, 0, 0, 0.2, 0.42, 0.18, { b: 0.04 }); K.pop();
  }
  for (const s of [-0.9, 0.9]) {
    K.mat(0xe8c070, 'plain', FX.gloss); K.lathe(s, 0.8, 0, [[0.45, 0], [0.45, 0.04], [0.38, 0.08], [0, 0.08]], 24);
    K.mat(0xffd890, 'plain', CFX.soft); K.lathe(s, 0.8, 0, [[0.3, 0.085], [0, 0.085]], 24);
    C.halo(x + s, 1.3, z, 1.1, 0xffd890, 0.18);
  }
  K.pop();
  for (let i = 0; i < 11; i++) {
    const a = Math.PI * (1.05 + (i / 10) * 0.9), d = 2.05, k = Math.sin((i / 10) * Math.PI);
    crystal(C.gems, C.R, new THREE.Vector3(x + Math.cos(a) * d, -0.05, z + Math.sin(a) * d), new THREE.Vector3(Math.cos(a) * 0.45, 1, Math.sin(a) * 0.45), 0.35 + k * 0.45 + C.r(0, 0.25), 0.1 + k * 0.06, i % 2 ? MOON.silver : MOON.pink);
  }
  C.halo(x, 1.3, z, 3.2, 0xa8c0ff, 0.14);
}
