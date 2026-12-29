import * as THREE from 'three';
import { clamp, lerp, smooth, noise, fbm } from '../../core.js';
import { QUALITY } from '../shared.js';
import { CaveScene, MOON } from '../cave/scene.js';
import { Cavern, tint } from '../cave/cavern.js';
import { smin } from '../cave/geo.js';
import { stalagmite, stalactite, column, boulder, buttress, crag, crystal } from '../cave/forms.js';
import * as P from '../cave/props.js';
import * as fx from '../cave/fx.js';

// Cave battle arena. See ./index.js for the contract.

const WATER_Y = -0.4;
const MOON_DIR = [0.15, 1, -0.35];
// Axis from the idle camera through the foe, toward the landmark.
const AX = -0.3, AZ = -0.954;
const along = (d, s = 0) => [AX * d - AZ * s, AZ * d + AX * s]; // s > 0 is screen right
const ell = (x, z, cx, cz, rx, rz) => (Math.hypot((x - cx) / rx, (z - cz) / rz) - 1) * Math.min(rx, rz);
const polar = (a, d) => [Math.cos(a) * d, Math.sin(a) * d];

export function build(A) {
  const box = { x0: -84, z0: -112, w: 148, d: 172, y0: -4, h: 48 };
  const C = new CaveScene(A, {
    seed: 77, box, waterY: WATER_Y, rock: 0x8684a8, lightStep: 2.5, key: 0.4,
    env: { sunDir: [0.5, 0.8, 0.35], sunColor: 0xd8e0ff, sunPower: 1.8, ambSky: [0.3, 0.33, 0.58], ambGround: [0.2, 0.18, 0.32], fog: 0x1a2260, background: 0x0c1030, fogDensity: 0.012, charFill: [0.45, 0.44, 0.52], far: 60, bloom: 1.2, vignette: 0.15 },
  });
  C.U.uCvScale.value = 2;
  C.U.uCvArena.value = 0.3; C.U.uCvGem.value = 0.85;
  const R = C.R, r = (a, b) => C.r(a, b);
  const loc = (x, z) => [x * AX + z * AZ, -x * AZ + z * AX]; // [along, side]

  const HEART = along(54, -3), BREACH = along(90, 4);
  const lakeD = (x, z) => {
    const [d, s] = loc(x, z);
    let e = (Math.hypot((d - 52) / 36, (s + 6) / 34) - 1) * 30 + (fbm(x * 0.07, z * 0.07, 2) - 0.5) * 8;
    e = smin(e, Math.max(Math.abs(s - 4) - 22, 60 - d), 6); // the lake runs on out through the breach
    return Math.max(e, 17 - Math.hypot(x, z));
  };
  const wall = (x, z) => {
    const a = Math.atan2(z, x), [d, s] = loc(x, z);
    const rad = 42 + (noise(Math.cos(a) * 1.5 + 5, Math.sin(a) * 1.5 + 5) - 0.5) * 12;
    return smin(Math.hypot(x, z) - rad, (Math.hypot((d - 50) / 40, (s + 4) / 36) - 1) * 34, 10);
  };
  const roof = (x, z) => 40 - smooth(15, 70, Math.hypot(x, z)) * 8;
  // a breach high in the far wall opens onto the night sky
  const breachD = (x, y, z) => { const [d, s] = loc(x, z); return Math.max(Math.hypot((s - 4) * 0.7, (y - 13) * 1.15) - 15 + (noise(s * 0.15, y * 0.15) - 0.5) * 6, 60 - d); };
  const carve = (x, y, z, d) => (d < -12 ? d : smin(d, breachD(x, y, z), 4));
  const MINE = [30, 2];
  const floor = (x, z) => {
    const d = Math.hypot(x, z);
    if (d < 15.5) return 0;
    const ld = lakeD(x, z);
    let h = smooth(18, 46, d) * (1.5 + fbm(x * 0.06, z * 0.06, 3) * 8);
    h = lerp(h, 0.3 * smooth(17, 24, d), 1 - smooth(10, 20, Math.hypot((x - MINE[0]) * 1.3, (z - MINE[1]) * 0.6)));
    if (ld < 5) h = lerp(ld > 0 ? WATER_Y * (1 - smooth(0, 3, ld)) : WATER_Y - 4 * smooth(0, -10, ld) - 0.03, h, smooth(2.5, 5, ld));
    return h * smooth(15.5, 16.8, d);
  };
  const cav = new Cavern(box, { wall, roof, floor, carve, rough: 3, shoulder: 4, fieldStep: 1.5 });
  C.ground = floor;
  const veins = [], taken = [];
  const free = (x, z, q) => !taken.some(([a, b, c]) => Math.hypot(a - x, b - z) < c + q);
  const D = new THREE.Vector3(...MOON_DIR).normalize();
  const sky = [];
  const moon = (x, y, z, rad, col, o = {}) => { const len = (cav.ceil(x + D.x * 30, z + D.z * 30) - y) / D.y + 2; sky.push([x + D.x * len, z + D.z * len]); C.moonShaft(x, y, z, rad, MOON_DIR, len, col, { inset: 5, moteK: 2.2, k: 0.16, ...o }); };
  const isle = (x, z, s, h = 2.6) => {
    boulder(C.decor, R, x, -1.4, z, s, h, s * 0.85, C.rock, { vein: 0.8, caus: 0.4, form: 0.5 });
    for (let i = 0; i < 7; i++) { const a = (i / 7) * 6.28 + r(0, 0.6); crag(C.decor, R, x + Math.cos(a) * s * 0.85, -3.5, z + Math.sin(a) * s * 0.75, s * 0.28, r(3.6, 6), s * 0.26, C.rock, { caus: 0.4, form: 0.5 }); }
  };
  const giant = (x, z, size, col, alt, o = {}) => {
    const l = Math.hypot(x, z), wet = lakeD(x, z) < 2, lean = o.lean ?? 0.25;
    if (wet) isle(x, z, size * 0.45);
    veins.push([x, z, size * 1.5]); taken.push([x, z, size * 0.5]);
    return C.gemsAt(x, wet ? 0.5 : floor(x, z) + 0.3, z, size, col, [(-x / l) * lean, 1, (-z / l) * lean], { n: 12, alt, power: 3, reach: size * 2.2 + 10, glow: 0.13, ...o });
  };

  // ---------- the moon beyond the breach ----------
  const disc = fx.nightSky(C.U, 50, [0.1, 0.04, 0.15]);
  const [bx, bz] = along(98, 4);
  disc.position.set(bx, 14, bz); disc.lookAt(bx - AX, 14, bz - AZ); C.extra.push(disc);
  C.halo(BREACH[0], 15, BREACH[1], 34, 0x7090ff, 0.14);
  { const [x, z] = along(76, 4); C.lightAt(x, 12, z, 0x7098ff, 2.5, 40, { through: true }); }
  for (const [s, e, w] of [[8, 14, 5], [2, 4, 4], [14, 22, 3]]) {
    const [sx, sz] = along(96, s), [ex, ez] = along(62, e);
    C.beamL.push({ a: [sx, 18, sz], b: [ex, 0, ez], r0: w, r1: w * 1.6, col: 0x8aa8ff, k: 0.06, fade: 0.7 });
  }

  // ---------- the heart of the mountain ----------
  const [hx, hz] = HEART;
  boulder(C.decor, R, hx, -1.6, hz, 11, 3.6, 9, C.rock, { vein: 1, caus: 0.4, form: 0.4 });
  for (const [dd, s, h, w] of [[4, -7, 7, 2.6], [5, 6, 5, 2.4], [1, -10, 4.5, 2.2], [0, 10, 4.2, 2], [-6, -5, 3.4, 2.4], [-7, 4, 3.2, 2.2], [7, -2, 6, 3]]) {
    const [x, z] = along(54 + dd, -3 + s); crag(C.decor, R, x, -2.5, z, w, h, w * 0.9, C.rock, { form: 0.5, vein: 1, caus: 0.3 });
  }
  // rocks framing the breach
  for (let i = 0; i < 14; i++) {
    const a = 0.15 + (i / 13) * (Math.PI - 0.3), [x, z] = along(84 + r(-3, 3), 4 + Math.cos(a) * 25);
    boulder(C.decor, R, x, 12 + Math.sin(a) * 16, z, r(5, 8), r(4, 6), r(5, 7), C.rock, { form: 0.2 });
  }
  veins.push([hx, hz, 30]); taken.push([hx, hz, 14]);
  C.gemsAt(hx, 2, hz, 14, MOON.cyan, [-0.12, 1, 0.05], { n: 15, alt: MOON.azure, power: 4, reach: 50, glow: 0.12, base: false });
  for (const [s, t, len, col] of [[1, 0.55, 9.5, MOON.silver], [-1, 0.6, 10, MOON.azure], [0.6, 1, 6, MOON.cyan], [-0.7, 1, 6, MOON.silver]]) {
    const [ox, oz] = along(0, s);
    crystal(C.gems, R, new THREE.Vector3(hx + ox * 3, 2, hz + oz * 3 + 1), new THREE.Vector3(ox * t, 1, oz * t + 0.1), len, len * 0.15, col);
  }
  C.shards(hx, 10, hz, 12, 12, 1.8, MOON.cyan);
  C.refl.push({ x: hx, y: 8, z: hz, col: MOON.cyan, size: 12, k: 1.2 });

  giant(...along(46, -26), 10, MOON.violet, MOON.azure);
  giant(...along(62, 25), 10, MOON.azure, MOON.violet);
  giant(...along(32, -22), 5, MOON.cyan, MOON.azure);
  giant(...along(36, 16), 4.5, MOON.violet, MOON.pink);
  giant(...along(40, -12), 3, MOON.cyan, MOON.silver);

  // framing columns and a natural bridge across the lake
  for (const [d, s, rad] of [[38, -36, 3], [34, 30, 3]]) { const [x, z] = along(d, s); column(C.decor, x, z, 40, rad, C.rock, { y: -4, form: 0.3 }); taken.push([x, z, rad * 2.5]); }
  for (const [a, s] of [[2.3, 1], [0.5, 0.8]]) {
    const [x, z] = along(83, 4 + Math.cos(a) * 21);
    C.gemsAt(x, 12 + Math.sin(a) * 12.5, z, 5 * s, MOON.cyan, [0.3, -1, 0.6], { base: false, n: 7, power: 2, reach: 20 });
  }

  // cascades down stepped cliffs on both flanks of the lake
  const cascade = (d, s, side, top, w, col) => {
    const [x, z] = along(d, s), [fx_, fz] = along(-0.55, -side);
    const l = Math.hypot(fx_, fz), dx = fx_ / l, dz = fz / l, rot = Math.atan2(dx, dz);
    // cliff mass behind the falls
    crag(C.decor, R, x - dx * 6, -4, z - dz * 6, w * 1.1, top + 4, 6.5, C.rock, { rot, taper: 0.85, tilt: 0.03, lean: [0, 0], form: 0.3, caus: 0.3 });
    crag(C.decor, R, x - dx * 13, -4, z - dz * 13, w * 1.5, top + 14, 8, C.rock, { rot, taper: 0.8, form: 0.3 });
    for (const k of [-1, 1]) buttress(C.decor, R, x - dz * k * (w * 0.6 + 3) - dx * 2, -4, z + dx * k * (w * 0.6 + 3) - dz * 2, top + r(4, 9), 3.2, C.rock, { dx: -dx, dz: -dz, n: 3, caus: 0.4 });
    C.falls(x + dx * 0.8, top - 0.3, z + dz * 0.8, w, dx, dz, col, 3);
    taken.push([x, z, w + 6]);
  };
  cascade(60, -24, -1, 13, 6, 0x58b8ff);
  cascade(48, 30, 1, 12, 5, 0x7088ff);
  { const [x, z] = along(42, 13); moon(x, WATER_Y, z, 4.5, 0xa8c8ff, { k: 0.16, sky: false }); }
  { const [x, z] = along(36, -6); C.threads(x, cav.ceil(x, z), z, 18, 140, 8, 0x50c8ff); }

  // ---------- mine works on the east shelf ----------
  const track = P.rails(C, [[25, 22], [26.5, 10], [27, 0], [26.5, -10], [26, -22]], 0.3);
  P.cart(C, track, 0.36, MOON.cyan); P.cart(C, track, 0.56, null); P.cart(C, track, 0.63, MOON.azure);
  const lift = (fn, x, z, ...a) => { C.K.push(0, 0.3, 0); fn(C, x, z, ...a); C.K.pop(); };
  lift(P.scaffold, 32, -4, -Math.PI / 2, 9, 6);
  lift(P.scaffold, 32, 8, -Math.PI / 2, 7, 4);
  lift(P.supplies, 30.5, -13, -1.5); lift(P.supplies, 30.5, 15, -1.7); lift(P.supplies, 30, 2.2, -1.6);
  for (const z of [-15, -6, 4, 13]) P.lampPost(C, 24.3, z, Math.PI, 0.3);
  for (const z of [-12, 0, 12]) P.support(C, 27, z, 0, 7, 7.5, { lamp: 0, y: 0.3 });
  P.stringLights(C, [23.5, 7.4, -12], [23.5, 7.4, 0], 10, 0xffb050, 1.2); P.stringLights(C, [23.5, 7.4, 0], [23.5, 7.4, 12], 10, 0xffb050, 1.2);
  for (const z of [-8, 6]) C.lightAt(29, 6, z, 0xffa050, 2.2, 24);
  const onMine = (x, z) => x > 21 && z > -25 && z < 25;

  // ---------- the rest of the ring ----------
  giant(24, 34, 10, MOON.violet, MOON.azure);
  giant(-10, 38, 11, MOON.azure, MOON.cyan);
  giant(-34, 20, 9, MOON.violet, MOON.pink);
  giant(36, -28, 8, MOON.cyan, MOON.azure);
  moon(-20, 1, 30, 4, 0xa8c8ff, { sky: false });
  // soft moonlight over the fighting ground
  C.bake.shaft(0, 0, 0, 13, D, 0xeee4ff, 0.7, true);

  const zone = (x, z) => (z > 15 ? (x > 5 ? MOON.violet : MOON.azure) : x < -20 ? MOON.violet : MOON.cyan);
  for (let i = 0; i < 40; i++) {
    const a = (i / 40) * 6.283 + r(-0.06, 0.06), d = r(23, 36), [x, z] = polar(a, d);
    if (onMine(x, z) || lakeD(x, z) < 2 || cav.W.at(x, z) > -1 || !free(x, z, 1.5)) continue;
    const y = floor(x, z), roll = R();
    taken.push([x, z, 2]);
    if (roll < 0.25) C.gemsAt(x, y + 0.2, z, r(1.8, 3.6), zone(x, z), [(-x / d) * 0.5, 1, (-z / d) * 0.5], { n: 7, power: 1.6, reach: 12 });
    else if (roll < 0.7) {
      const h = r(2.5, 7) * smooth(21, 32, d) + 1.5, rad = h * 0.22;
      stalagmite(C.decor, x, y, z, h, rad, C.rock, { form: 0.6 });
      for (let k = 0; k < 3; k++) { const b = r(0, 6.28), px = x + Math.cos(b) * rad * 2, pz = z + Math.sin(b) * rad * 2; stalagmite(C.decor, px, floor(px, pz), pz, h * r(0.3, 0.55), rad * 0.5, C.rock); }
    } else if (roll < 0.85) C.caps(x, z, i % 2 ? 0x50d8ff : 0xb090ff, 7, r(0.5, 0.8));
    else { const s = r(1.2, 2.5); boulder(C.decor, R, x, y + s * 0.2, z, s * 1.3, s, s, C.rock); }
  }
  for (let i = 0; i < 44; i++) {
    const a = (i / 44) * 6.283 + r(-0.05, 0.05), dx = Math.cos(a), dz = Math.sin(a);
    const [x, z] = cav.cast(0, 4, 0, dx, dz, 110);
    const [d, s] = loc(x, z);
    if (Math.hypot(x, z) > 100 || (d > 60 && Math.abs(s) < 26) || !free(x, z, 3)) continue;
    buttress(C.decor, R, x + dx * 1.5, Math.max(floor(x, z), -3) - 1, z + dz * 1.5, r(10, 24), r(3.5, 6), C.rock, { dx, dz, caus: lakeD(x, z) < 4 ? 0.3 : 0 });
    if (i % 4 === 0) { const y = r(12, 22), [cx, cz] = cav.cast(0, y, 0, dx, dz, 110); if (Math.hypot(cx, cz) < 100) { C.gemsAt(cx + dx * 0.5, y, cz + dz * 0.5, r(4, 7), zone(cx, cz), [-dx, -0.15, -dz], { base: false, n: 6, power: 2, reach: 20 }); veins.push([cx, cz, 10]); } }
  }
  for (let i = 0, n = 0, max = fx.count(100); i < 2000 && n < max; i++) {
    const cx = r(-60, 40), cz = r(-80, 40);
    if (cav.W.at(cx, cz) > -6) continue;
    for (let k = 0; k < 4; k++) {
      const x = cx + r(-5, 5), z = cz + r(-5, 5);
      if (sky.some(([a, b]) => Math.hypot(a - x, b - z) < 9)) continue;
      const c = cav.ceil(x, z); if (c < 20) continue;
      const h = k ? r(3, 6) : r(7, 12); stalactite(C.decor, x, c + 1.5, z, h, h * 0.16, C.rock, { form: 0.5 }); n++;
    }
  }
  for (let i = 0, n = 0, max = fx.count(120); i < 3000 && n < max; i++) {
    const [x, z] = polar(r(0, 6.28), r(18, 30));
    if (lakeD(x, z) < 2 || onMine(x, z) || fbm(x * 0.15, z * 0.15, 2) < 0.47) continue;
    C.grass(x, z, x < 0 ? 0x60b0ff : 0x9090ff, r(0.5, 0.9)); n++;
  }
  for (let i = 0, n = 0, max = fx.count(140); i < 2000 && n < max; i++) {
    const d = r(9, 26), [x, z] = polar(r(0, 6.28), d);
    if (lakeD(x, z) < 2) continue;
    const s = r(0.06, 0.18) * (d > 16 ? 2.5 : 1); boulder(C.decor, R, x, floor(x, z), z, s * 1.3, s * 0.6, s, 0x9a94b0, { planes: 4 }); n++;
  }
  for (let i = 0, n = 0; i < 8000 && n < 70; i++) {
    const x = r(-60, 30), z = r(-60, 10), ld = lakeD(x, z);
    if (ld < -0.5 || ld > 1.2 || Math.hypot(x, z) < 18 || cav.W.at(x, z) > 0) continue;
    const s = r(0.3, 1.2); boulder(C.decor, R, x, floor(x, z), z, s * 1.3, s * 0.6, s, 0x8a88a8, { sides: 9, rings: 6 }); n++;
  }

  // ---------- shell ----------
  const veinAt = (x, y, z) => { let v = 0; for (const [a, b, q] of veins) { const d = Math.hypot(a - x, b - z); if (d < q) v = Math.max(v, 1 - d / q); } return v * (1 - smooth(14, 30, y)); };
  const q = clamp(Math.sqrt(QUALITY.k), 0.7, 1.1);
  cav.build(C, {
    s: 2 / q, fs: 1.25, y0: -6, top: 50,
    near: (x, z) => { const [d, s] = loc(x, z); return d > 55 && Math.abs(s - 4) < 36; },
    color: (x, y, z) => tint(0x8684a8, 0x565c98, smooth(8, 36, y)),
    floorCol: (x, y, z) => tint(0x807c98, 0x9a8ea0, fbm(x * 0.06, z * 0.06, 2) * 1.6 - 0.3),
    path: (x, z) => (1 - smooth(4, 12, Math.hypot(x * 1.2, z * 0.9))) * 0.62,
    wet: lakeD, vein: veinAt,
  });
  C.pool([{ x0: -80, z0: -110, w: 120, d: 120, s: 1.5 }], (x, z) => ((cav.W.at(x, z) > 8 && loc(x, z)[0] < 70) || lakeD(x, z) > 2.5 ? -1 : WATER_Y - floor(x, z)), () => 0x3888f0);
  for (let i = 0; i < 14; i++) { const [x, z] = along(r(28, 80), r(-28, 24)); C.mist(x, r(1, 3), z, r(10, 18), 0x5080ff, 0.07); }
  C.lightAt(hx, 3, hz + 10, 0x4090ff, 1, 36);
  C.lightAt(0, 14, 0, 0x8090ff, 0.45, 34);
  for (let i = 0; i < fx.count(600); i++) { const [x, z] = polar(r(0, 6.28), r(12, 55)); C.mote(x, r(0.8, 18), z, R() < 0.6 ? 0x90c8ff : zone(x, z), { rise: 3, drift: 1.5, k: 1.8, s: r(0.06, 0.13) }); }
  C.finish({ shadows: false });

  A.dust = 0x9a94b8;
  A.focus = new THREE.Vector3(hx, 8, hz);
  A.camLimit = 21;
  A.floorAt = (x, z) => Math.max(WATER_Y, floor(x, z));
  A.waterDist = lakeD;
  A.water = { ripple: (x, z, s) => C.ripple(x, z, s), setReflections: (on) => C.water.setReflections(on) };
  const [i0x, i0z] = along(16, 11), [i1x, i1z] = along(9, 16), [l0x, l0z] = along(60, 4);
  A.intro = { pos: [[i0x, 4, i0z], [i1x, 6, i1z], [14, 5, 2], [8.5, 2.8, 11]], look: [[l0x, 10, l0z], [hx * 0.7, 7, hz * 0.7], [-3, 2, -8], [-0.5, 1.3, -1.5]] };
  return true;
}
