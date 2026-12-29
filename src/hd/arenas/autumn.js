import * as THREE from 'three';
import { rng, fbm, noise, smooth, lerp } from '../../core.js';
import { createSky, createHorizon } from '../sky.js';
import { Leaves, SolidGeo, V, TAU, dirA, count, at, at3, toView, clearance, worn, arenaField, ground, leafMaterial, barkMaterial, mesh, planter, assemble, halos } from './wild/kit.js';
import { motes, mist, fallingLeaves, litter } from './wild/fx.js';
import { Rocks, rockMaterial } from './wild/rocks.js';
import { AUTUMN_PALS, elderMaple, pampas, autumnStandIns, propMaterial, stoneLantern, fence } from './wild/autumnkit.js';
import { gild, mtMoon, moonDisc, farLand, ridge } from './wild/moon.js';

// Autumn battle arena: a golden-hour terrace on the slopes below Mt. Moon. See ./index.js for the contract.

// Low sun from the right of the idle view, raking across the terrace.
const SUN = at3(0.1, 0.5, 1).normalize();
const MOON_D = 1000, MOON_H = 300, MOON_Y = -50;
const [MX, MZ] = at(MOON_D, 130);

// 1 on the uphill flank (left and behind the camera's left), 0 toward the valley.
const uphill = (f, s) => smooth(4, -22, s + Math.max(f, 0) * 0.85 - Math.max(-f, 0) * 0.6);
const wobble = (x, z) => (fbm(x * 0.06, z * 0.06 + 3, 2) - 0.5) * 12;
const SHELVES = [[0, 2.6], [12, 3.6], [28, 5], [50, 6]];
const shelfQ = (x, z, r) => r - clearance(x, z) - 5 - wobble(x, z);
const lipE = (x, z, r) => r - 26 - wobble(x, z) * 0.4;

function height(x, z) {
  const r = Math.hypot(x, z); if (r < 15.5) return 0;
  const [f, s] = toView(x, z), n = fbm(x * 0.03 + 7, z * 0.03, 3), up = uphill(f, s);
  const q = shelfQ(x, z, r);
  let rise = 0; for (const [e, h] of SHELVES) rise += smooth(e, e + 1.4, q) * h;
  rise *= 0.8 + n * 0.5;
  const e = lipE(x, z, r);
  const drop = -(smooth(0, 2, e) * 7 + smooth(10, 12.5, e) * 10 + smooth(22, 60, e) * (16 + n * 12));
  const roll = (fbm(x * 0.1, z * 0.1, 2) - 0.5) * 1.0 * smooth(15.5, 22, r);
  return (rise * smooth(0.3, 0.9, up) + drop * (1 - smooth(0.1, 0.7, up)) + roll) * smooth(15.5, 19, r);
}
function far(x, z) {
  const [f, s] = toView(x, z), n = fbm(x * 0.005 + 2, z * 0.005, 3), r = Math.hypot(x, z);
  // rolling foothills that climb toward Mt. Moon
  const hills = -58 + n * 20;
  return lerp(hills, 14 + n * 40 + smooth(150, 700, r) * 50, smooth(0.2, 0.8, uphill(f, s + Math.max(r - 100, 0) * 0.3)));
}
const trailS = (f) => lerp(1.5, 8, smooth(3, 26, f)) + Math.sin(f * 0.28) * 1.3;

export function build(A) {
  const S = A.scene, R = rng(808), rnd = (a, b) => a + R() * (b - a);
  const sky = createSky(S, { far: 100, env: {
    sunDir: SUN.toArray(), sunColor: 0xffd29c, sunPower: 3.0, ambSky: [0.42, 0.43, 0.62], ambGround: [0.4, 0.32, 0.28],
    zenith: 0x3568c4, horizon: 0xffd8a8, fog: 0xeccaa8, fogDensity: 0.0022, cloudShadow: 0.15, wind: 1.2,
    charFill: [0.1, 0.08, 0.08], bloom: 1.2, shafts: 1.4, vignette: 0.06,
  } });
  sky.env.autumn = 1;
  const horizon = createHorizon(S, { x: 0, z: 0, radius: 900, height: 230, autumn: 1, snow: 0.4, apron: false });
  const apron = horizon.getObjectByName('horizon-ground'); if (apron) apron.visible = false;
  horizon.position.y = -30;
  gild(sky.sky, horizon);

  const F = arenaField({ x0: -100, z0: -100, w: 200, d: 200, step: 0.8, biome: { autumn: 1, rocky: 0.5 }, height, mask: (x, z, o, sl) => {
    const r = Math.hypot(x, z), [f, s] = toView(x, z);
    o.rock = smooth(0.75, 1.25, sl);
    const trail = f > 3 && f < 34 ? Math.abs(s - trailS(f)) - 1.2 + (noise(x * 0.5, z * 0.5) - 0.5) * 0.8 : 9;
    o.path = Math.max(r < 14 ? worn(x, z, 2.5) : 0, smooth(0.6, -0.5, trail) * 0.75 * (1 - o.rock));
    o.grass = 1 - smooth(0.15, 0.6, Math.max(o.path, o.rock));
    o.tall = r > 14 && r < 55 ? smooth(0.56, 0.7, fbm(x * 0.08 + 20, z * 0.08, 2)) * smooth(14, 19, r) * o.grass : 0;
  } });
  const { terrain, grass, legacy } = ground(F, 'autumn', 'float gv = texture2D(uNoise, vHdW.xz/40.).r; vec3 gold = mix(vec3(1.5,1.2,.4), vec3(2.2,1.2,.35), smoothstep(.35,.65,gv)); c = mix(c, L*gold*1.1, green*.85);');

  const W = new SolidGeo(), L = new Leaves(), B = new SolidGeo(), glowList = [];
  const K = new Rocks(rng(77), { col: 0xb2a28e, turf: 0.44, ground: F.height });
  const leaf = leafMaterial(AUTUMN_PALS, { shadeTint: [1.3, 1.1, 1.1], trans: [1.2, 0.95, 0.75], offset: 1.8, accent: 0.4 });
  const bark = barkMaterial({ moss: [0x7a7a34, 0xa89a44] });
  const stand = autumnStandIns(leaf, bark);
  const P = planter(F, 21, (kind, x, y, z, s, r, RR) => {
    if (stand.stand(kind, x, y, z, s, r, RR)) return true;
    if (kind === 'spire') { K.outcrop(x, y, z, 2.2 * s, 8 * s, { n: 2, taper: 0.45, top: 0.5, tilt: 0.4 }); return true; }
    if (kind === 'cliff') { K.outcrop(x, y, z, 3.6 * s, 6 * s, { n: 3 }); return true; }
    return kind === 'pebbles';
  });
  const faceIn = (x, z) => Math.atan2(-x, -z);
  const low = (x, z, r) => Math.min(F.height(x, z), F.height(x + r, z), F.height(x - r, z), F.height(x, z + r), F.height(x, z - r));
  const tree = (k, x, z, s = 1, y) => P.add(k, x, z, s, { h: k === 'maple' ? 6.5 : k === 'ginkgo' ? 9 : k === 'pine' ? undefined : 8, y });

  // hero maple on a crag to the left, reaching toward the view
  {
    const [x, z] = at(27, -21), y0 = low(x, z, 5);
    const top = K.outcrop(x, y0, z, 6, 3.2 - y0, { n: 5, taper: 0.12, tilt: 0.04, top: 0.15 });
    const dir = at3(0.15, 0, 1).normalize();
    elderMaple(W, L, R, x, top - 0.2, z, dir, 0.9, (px, pz) => (Math.hypot(px - x, pz - z) < 4 ? top : top - 3));
    K.rubble(x, z, 7, 8, 0.8);
    P.take(x, z, 9);
  }
  // wooded spurs stepping down into the valley on either side of the view
  for (const [f, s, r, h, k] of [[60, 52, 9, -5, 'maple'], [20, 64, 8, -6, 'autumn'], [-25, 66, 9, -4, 'ginkgo']]) {
    const [x, z] = at(f, s), y0 = Math.min(low(x, z, r), -24);
    const top = K.outcrop(x, y0, z, r, h - y0, { n: 4, taper: 0.25, tilt: 0.05, beds: 4 });
    tree(k, x, z, 1.5, top); tree('autumn', x + 3, z + 2, 1.1, top - 0.5); P.take(x, z, r + 2);
  }
  // lookout fence and lanterns where the trail meets the lip
  {
    const pts = []; for (let s = -2; s <= 13; s += 2.5) { let f = 20; while (f < 32) { const [x, z] = at(f, s); if (lipE(x, z, Math.hypot(x, z)) > -1.2) break; f += 0.5; } pts.push(at(f, s)); }
    fence(B, pts, F.height); for (const [x, z] of pts) P.take(x, z, 1.5);
    for (const [f, o] of [[21, -3], [21, 3], [16.5, -3.2]]) {
      const [x, z] = at(f, trailS(f) + o), c = stoneLantern(B, x, F.height(x, z), z, faceIn(x, z), 1.05);
      glowList.push([c.x, c.y, c.z, 2, 0.45, 0.22, 0.07, R() * 6]); P.take(x, z, 1.3);
    }
  }
  // rock faces dressing the shelf edges
  for (let i = 0; i < 60; i++) {
    const a = (i / 60) * TAU + R() * 0.05, d = dirA(a), [e, h] = SHELVES[i % 3];
    let r = 15; while (r < 95 && shelfQ(d.x * r, d.z * r, r) < e + 1) r += 0.5;
    const x = d.x * r, z = d.z * r, [f, s] = toView(x, z);
    if (uphill(f, s) < 0.8 || !F.contains(x * 1.08, z * 1.08) || !P.free(x, z, 2)) continue;
    const y0 = F.height(d.x * (r - 3), d.z * (r - 3)), y1 = F.height(d.x * (r + 3), d.z * (r + 3));
    if (y1 - y0 < 1.5) continue;
    const w = rnd(2.4, 4), extra = R() < 0.2 ? rnd(1, 2.5) : rnd(-0.4, 0.4);
    K.column(x, y0, z, w, w * 0.7, y1 - y0 + extra, { rot: -a + Math.PI / 2, taper: 0.12, beds: h > 4 ? 2 : 1, lod: r > 60 ? 1 : 0 });
    K.column(x - d.z * w - d.x, y0, z + d.x * w - d.z, w * 0.6, w * 0.5, (y1 - y0) * rnd(0.4, 0.7), { beds: 1, tilt: 0.3, lod: r > 60 ? 1 : 0 });
    P.take(x, z, w);
  }
  // buttresses where the flank falls away into the valley
  for (let i = 0; i < 9; i++) {
    const f = 36 + i * 7, s = -f * 0.85 - 12 + rnd(-4, 4), [x, z] = at(f, s);
    if (!F.contains(x * 1.1, z * 1.1)) continue;
    const [ux, uz] = at(f, s - 14), y0 = low(x, z, 5), y1 = F.height(ux, uz) + rnd(-2, 5);
    const top = K.outcrop(x, y0, z, rnd(5, 7.5), y1 - y0, { n: 3, taper: 0.2, beds: 4, lod: f > 70 ? 1 : 0 });
    if (i % 2 === 0) tree(i % 4 ? 'pine' : 'autumn', x, z, 1.4, top);
    P.take(x, z, 8);
  }
  for (const [f, s, r, h] of [[23, -8, 2.0, 1.3], [24, 18, 2.8, 2.4], [8, 25, 3, 2.0], [-8, 26, 3.2, 2.4], [-24, 18, 4, 3.2]]) {
    const [x, z] = at(f, s); K.outcrop(x, low(x, z, r), z, r, h + 0.5, { tilt: 0.25, top: 0.3 }); K.rubble(x, z, 4, r * 1.4, 0.5); P.take(x, z, r + 1);
  }
  for (const [f, s, k, sc] of [[30, -40, 'cliff', 1.4], [-5, -45, 'cliff', 1.5], [-40, -30, 'spire', 1.4], [40, -55, 'spire', 1.8], [-50, 0, 'cliff', 1.5]]) {
    const [x, z] = at(f, s); P.take(x, z, 5); P.add(k, x, z, sc, { r: faceIn(x, z), h: k === 'spire' ? 8 : 6 });
  }

  // framing trees
  for (const [k, f, s, sc] of [['ginkgo', 20, 27, 1.2], ['maple', 23, -13, 0.95], ['autumn', 8, -27, 1.3], ['maple', -4, -24, 1.4], ['ginkgo', -14, -27, 1.25], ['autumn', -28, -10, 1.3], ['maple', -29, 10, 1.4], ['autumn', -16, 27, 1.2], ['ginkgo', -8, 31, 1.15], ['maple', 25, 22, 1.0]]) {
    const [x, z] = at(f, s); P.take(x, z, 4); tree(k, x, z, sc);
  }
  const open = (x, z) => { const [f, s] = toView(x, z); return f > 10 && Math.abs(s - f * 0.08) < 12 + f * 0.35; };
  for (let i = 0, n = 0; i < 4000 && n < count(170, 90); i++) {
    const a = R() * TAU, d = 24 + R() * 80, x = Math.cos(a) * d, z = Math.sin(a) * d;
    if (!F.contains(x * 1.04, z * 1.04) || d < clearance(x, z) + 5 || F.mask('rock', x, z) > 0.2 || F.mask('path', x, z) > 0.1 || !P.free(x, z, 3)) continue;
    const h = F.height(x, z); if (open(x, z) && h > -12) continue;
    if (h > -12 && fbm(x * 0.05, z * 0.05, 2) < 0.4) continue;
    if (h > -5 && h < 3 && toView(x, z)[1] > 20 && Math.abs(toView(x, z)[0]) < 14) continue;
    P.take(x, z, 3); n++;
    const q = R(), zone = fbm(x * 0.03 + 9, z * 0.03, 2);
    const k = (h > 12 && q < 0.45) || q < 0.12 ? 'pine' : q < 0.3 ? 'maple' : zone > 0.58 ? 'ginkgo' : 'autumn';
    tree(k, x, z, rnd(1, 1.6) + (h < -10 ? 0.8 : 0));
  }
  for (let i = 0; i < 1000; i++) {
    const a = R() * TAU, d0 = dirA(a), e = -4 + R() * 28, d = clearance(d0.x, d0.z) + e, x = d0.x * d, z = d0.z * d, q = R();
    if (F.mask('path', x, z) > 0.1 || F.mask('rock', x, z) > 0.4) continue;
    if (e > 2 && q < 0.1 && P.free(x, z, 1.4)) { P.take(x, z, 1.4); P.add(q < 0.065 ? 'autumnbush' : q < 0.09 ? 'rock' : 'boulder', x, z, rnd(0.9, 1.6)); }
    else if (e > -1 && e < 10 && q > 0.3 && q < 0.5 && fbm(x * 0.12 + 3, z * 0.12, 2) > 0.55 && P.free(x, z, 0.6)) { P.take(x, z, 0.5); pampas(L, R, x, F.height(x, z), z, rnd(0.8, 1.25)); }
    else if (e < 5 && q > 0.82 && fbm(x * 0.15 + 5, z * 0.15, 2) > 0.58) P.add(q > 0.96 ? 'pebbles' : 'flowers', x, z, q > 0.96 ? 1.4 : 1, q > 0.96 ? {} : { tint: q > 0.9 ? 5 : 1 });
  }
  for (let i = 0, n = 0; i < 1500 && n < 18; i++) {
    const a = R() * TAU, d = 20 + R() * 40, x = Math.cos(a) * d, z = Math.sin(a) * d;
    if (F.mask('rock', x, z) < 0.5 || !P.free(x, z, 2.5)) continue;
    P.take(x, z, 2.5); n++; P.add('boulder', x, z, rnd(1.1, 2.2));
  }

  const LEAVES = [0xc8452a, 0xe07a28, 0xe8b03a, 0xa83a2a], fallen = [], nF = count(legacy ? 450 : 90, 40);
  for (let i = 0; i < 4000 && fallen.length < nF; i++) {
    const a = R() * TAU, d = Math.sqrt(R()) * 18, x = Math.cos(a) * d, z = Math.sin(a) * d, onPath = F.mask('path', x, z) > 0.3;
    if (R() < (onPath ? 0.4 : 0.75)) continue;
    fallen.push([x, F.height(x, z) + (onPath ? 0 : 0.12 + smooth(10, 17, d) * 0.14), z, rnd(0.07, 0.11), LEAVES[i % 4]]);
  }

  const moon = mtMoon(MX, MZ, MOON_H, { y: MOON_Y });
  const disc = moonDisc(moon.localToWorld(V(0.36 * MOON_H, 0.9 * MOON_H, -400)), 30);
  const ridges = [[780, 100, 120, 0.4, 0.25], [560, 70, 95, 0.3, 0.3], [390, 50, 78, 0.22, 0.35], [270, 30, 64, 0.15, 0.4], [185, 20, 52, 0.1, 0.4]].map(([f, s, H, haze, dip], i) => { const [x, z] = at(f, s); return ridge(x, -52, z, H, { aspect: 7, haze, dip, seed: 0.13 + i * 0.27 }); });
  for (const [f, s, H, i] of [[60, 400, 70, 5], [-260, 330, 70, 6], [-400, 80, 70, 7]]) { const [x, z] = at(f, s); ridges.push(ridge(x, -52, z, H, { aspect: 6, haze: 0.25, seed: i * 0.31 })); }
  const haze = [];
  for (let i = 0; i < 8; i++) { const [x, z] = at(rnd(200, 500), rnd(-250, 400)); haze.push([x, -30, z, 120, 18, 0.2]); }
  for (const [lx, ly, w] of [[-260, 50, 220], [240, 60, 200], [0, 25, 320]]) { const p = moon.localToWorld(V(lx, ly, 100)); haze.push([p.x, p.y, p.z, w, w * 0.14, 0.35]); }

  const v3 = (f, y, s) => at3(f, y, s).toArray();
  return assemble(A, {
    sky, F, terrain, dust: 0xb08860,
    parts: [grass, P.build()],
    objects: [mesh(W.build(), bark, { name: 'elder-maple' }), mesh(L.build(), leaf, { name: 'maple-leaves' }), mesh(K.build(), rockMaterial(), { name: 'crags' }), mesh(B.build(), propMaterial(), { name: 'lookout' }),
      ...stand.build(), moon, disc, ...ridges, farLand(F, far),
      halos(glowList), mist(haze, [1.0, 0.8, 0.68]), motes([[0, 0.3, 0, 16, count(100)]], [1.3, 0.9, 0.45], { size: 0.04, rise: 4 }),
      litter(fallen), fallingLeaves(F, count(110), [0xd8452a, 0xec8428, 0xf0b838], { size: 0.09, span: 40, height: 11, drift: 10 })],
    focus: moon.localToWorld(V(-0.1 * MOON_H, 150, 0)),
    intro: { pos: [v3(24, 11, 14), v3(10, 8.5, 17), v3(-4, 5, 14), [8.5, 2.8, 11]], look: [v3(80, 20, 8), v3(40, 7, 2), [-3, 1.8, -8], [-0.5, 1.3, -1.5]] },
    floorAt: (x, z) => (Math.hypot(x, z) < 30 ? Math.max(0, F.height(x, z)) : F.height(x, z)),
  });
}
