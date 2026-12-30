import * as THREE from 'three';
import { rng, lerp } from '../../../core.js';
import { createIndoorLight } from '../../light.js';
import { Kit, S, K_, PAL, gold, glow, gem, seg, Q, TAU, makeField, leagueMat, kitMesh } from './league/mat.js';
import { column, brazier, pedestal, star, crest, sunburst, archBand, archWall, archFrame, stairs, balustrade, spire, crystal, archPts, circlePts, W, yawOf, curve } from './league/parts.js';
import { Cloth } from './league/cloth.js';
import { Fires, Glass, makeHalos, makeSparks, makeShafts, twinkles, quiet } from './league/fx.js';
import { leagueFloor } from './league/floor.js';
import { Statues } from './league/statues.js';
import { mood, plaque } from './league/common.js';

// The Elite Four's hall at Indigo Plateau: a marble basilica whose nave runs from the idle
// camera through the foe to the Gate of Champions. See ../index.js for the contract.

export const meta = { gym: 1, dust: 0xb8b4d8 };

const AXIS = 0.42;            // the nave turns toward the idle camera's line of sight
const NX = 27, WX = 37;       // colonnade and outer wall
const BAY = 11, COLH = 15, SPRING = 17.5, VAULT = 13;
const NORTH = -44, SOUTH = 44;
const GATE = -31;
const FOUR = [ // the four guardians: frost, might, spirit, dragon
  { col: 0x60d8ff, pal: [[0.1, 0.4, 1.3], [0.3, 0.9, 1.8], [1.2, 2.0, 2.4]], halo: [0.08, 0.22, 0.4] },
  { col: 0xff7040, pal: [[1.2, 0.1, 0.03], [1.8, 0.4, 0.05], [2.4, 1.3, 0.4]], halo: [0.4, 0.12, 0.04] },
  { col: 0xb060ff, pal: [[0.5, 0.08, 1.2], [0.9, 0.3, 1.8], [1.9, 1.3, 2.4]], halo: [0.25, 0.08, 0.4] },
  { col: 0x50e0a0, pal: [[0.05, 0.6, 0.5], [0.2, 1.3, 0.7], [1.3, 2.3, 1.6]], halo: [0.06, 0.3, 0.18] },
];
const cs = Math.cos(AXIS), sn = Math.sin(AXIS);
const H = (x, y, z) => [x * cs + z * sn, y, -x * sn + z * cs]; // hall frame -> world

export function build(A) {
  const Sc = A.scene, R = rng(1501), rnd = (a, b) => a + R() * (b - a);
  const sunDir = new THREE.Vector3(...H(0.55, 0.78, 0.42)).normalize();
  A.light = createIndoorLight(Sc, {
    far: 60, background: 0x100e2c, sunDir, sunColor: 0xffdcb0, sunPower: 2.9,
    ambSky: [0.27, 0.27, 0.5], ambGround: [0.26, 0.2, 0.28], zenith: 0x2a2a80, horizon: 0x8a80d0,
    fog: 0x221f58, fogDensity: 0.005, wind: 0.35, charFill: [0.26, 0.25, 0.3], bloom: 1.2, vignette: 0.16, grade: 0.8,
  });

  const K = new Kit(11), shell = new Kit(12), hero = new Kit(13);
  for (const k of [K, shell, hero]) k.push(0, 0, 0, AXIS);
  hero.sway = 0.75;
  const cloth = new Cloth(), glass = new Glass(), statues = new Statues();
  const fires = new Fires({ reach: 7, power: 1.0 });
  const four = FOUR.map((f) => new Fires({ pal: f.pal, halo: f.halo, spark: f.pal[1].map((v) => v * 1.6), per: 10 }));
  const halos = fires.halos, shafts = [], beams = [], pools = [{ x: 0, z: 0, r: 22, core: 0.6 }];
  const halo = (p, r, c, push = 1) => halos.push({ x: p[0], y: p[1], z: p[2], r, c, push });
  const banner = (k, x, y, z, w, h, style = 0, o = {}) => cloth.banner(W(k, x, y, z), yawOf(k), w, h, o.col || PAL.indigo, style, { K: k, amp: 0.7, ...o });
  const statue = (k, id, x, y, z, h, o = {}) => { const [wx, wy, wz] = W(k, x, y, z); statues.add(id, { x: wx, y: wy, z: wz, ry: yawOf(k) + (o.turn || 0), h, ...o }); };
  const shaft = (x, z, w, i, lit = false, L = 34) => {
    const b = H(x, -0.5, z), a = [b[0] + sunDir.x * L, b[1] + sunDir.y * L, b[2] + sunDir.z * L];
    shafts.push({ a, b, w0: w * 0.65, w1: w, i }); if (lit) beams.push({ a, b, w: w * 1.1 });
  };

  // ---------------- colonnade and side aisles ----------------
  const zs = []; for (let z = -33; z <= 33; z += BAY) zs.push(z);
  const guardians = ['blastoise', 'venusaur', 'onix', 'gyarados', 'pidgeotto', 'charmeleon', 'sandshrew', 'mankey', 'geodude', 'nidoran', 'wartortle', 'raticate'];
  let gi = 0;
  for (const s of [-1, 1]) {
    zs.forEach((z, i) => {
      K.push(s * NX, 0, z, -s * Math.PI / 2);
      column(K, 0, 0, 0, 1.35, COLH, { bands: [0.62], plinth: 2.2 });
      // sconce on the plinth face
      gold(K); K.box(0, 1.1, 2.0, 1.6, 1.0, 0.12, { b: 0.03 });
      S(K, PAL.indigoDeep); K.box(0, 1.1, 2.05, 1.3, 0.75, 0.1, { b: 0 });
      gold(K); star(K, 0, 1.1, 2.1, 0.34);
      if (i % 2 === 0) banner(K, 0, COLH - 2.6, 1.75, 2.6, 8.6, 0, { amp: 0.45 });
      else {
        // wall-mounted lamp
        gold(K); K.tube(curve([[0, 5.2, 1.2], [0, 5.0, 2.0], [0, 5.5, 2.5]], 6), 0.1, 5);
        fires.add(brazier(K, 0, 5.4, 2.5, 0.75, 0.3), 0.8);
      }
      K.pop();
    });
    // entablature
    S(K, PAL.marbleWarm); K.box(s * NX, COLH + 0.5, 0, 3.6, 1.0, 92, { b: 0.12 });
    S(K, PAL.lapis, K_.frieze, 1.2); K.grid(1, 1, (u, v) => [s * (NX - 1.72), COLH + 1.0 + v * 1.2, s * (u - 0.5) * -92], { su: 92, sv: 1.2, n: () => [-s, 0, 0] });
    S(K, PAL.lapis); K.box(s * NX, COLH + 1.6, 0, 3.4, 1.2, 92, { b: 0 });
    S(K, PAL.marble); K.box(s * NX, COLH + 2.45, 0, 4.4, 0.5, 92, { b: 0.12 });
    gold(K); K.box(s * (NX - 1.85), COLH + 0.95, 0, 0.12, 0.14, 92, { b: 0 });
    S(shell, 0x6a68a8, K_.block); shell.box(s * (NX + 0.6), SPRING + 6, 0, 1.6, 12, 92, { b: 0 });
    // aisle ceiling
    S(shell, PAL.indigoDeep, K_.coffer, 3.3); shell.grid(1, 1, (u, v) => [s * lerp(NX, WX, u), SPRING, lerp(-46, 46, v)], { su: 10, sv: 92, n: () => [0, -1, 0] });

    // outer wall
    S(shell, 0x4a4888, K_.block); shell.box(s * (WX + 0.5), 15, 0, 1, 30, 96, { b: 0, ao: 0.35 });
    S(shell, PAL.lapis); shell.box(s * (WX - 0.2), 0.7, 0, 0.5, 1.4, 92, { b: 0.08 });
    gold(shell); shell.box(s * (WX - 0.46), 1.3, 0, 0.08, 0.12, 92, { b: 0 });

    for (let i = -1; i < zs.length; i++) {
      const z = (i < 0 ? zs[0] - BAY : zs[i]) + BAY / 2;
      K.push(s * WX, 0, z, -s * Math.PI / 2);
      // tall stained window
      glass.arch(K, 0, 4.2, 0.06, 5, 11.5, 0, 1.15, i % 2 ? 0x5a58ff : 0x7a50f0);
      S(K, PAL.marbleCool); K.push(0, 4.2, 0); archFrame(K, 5, 11.5, 0.6, 0.8, 0.3); K.pop();
      gold(K); archBand(K, 0, 4.2 + 9, 0.75, 5 / 2 + 0.05, 0.18, 0.2);
      S(K, PAL.marble); K.box(0, 4.0, 0.5, 7, 0.5, 1.2, { b: 0.1 });
      gold(K); star(K, 0, 16.6, 0.7, 0.7);
      S(K, PAL.marbleCool); K.box(BAY / 2, 8.5, 0.3, 1.6, 17, 0.8, { b: 0.1, ao: 0.3 });
      K.pop();
      // clerestory lancet above the arcade
      K.push(s * (NX - 0.2), SPRING + 1.5, z, -s * Math.PI / 2);
      glass.arch(K, 0, 0, 0.05, 3.4, 6.5, 0, 1.0, 0x6a70ff);
      S(K, PAL.marbleCool); archFrame(K, 3.4, 6.5, 0.4, 0.5, 0.2);
      K.pop();
      if (i < 0 || i === zs.length - 1) continue;
      // swag between capitals
      cloth.swag(H(s * (NX - 1.9), COLH + 0.1, z - BAY / 2 + 1.6), H(s * (NX - 1.9), COLH + 0.1, z + BAY / 2 - 1.6), 1.8, PAL.indigo, H(-s, 0, 0));

      // a guardian statue in every bay
      const id = guardians[(gi++ * 5 + (s > 0 ? 3 : 0)) % guardians.length];
      K.push(s * (NX + 1.2), 0, z, -s * Math.PI / 2);
      const top = pedestal(K, 0, 0, 0, 2.3, 2.6);
      statue(K, id, 0, top, 0, 6.2, { maxW: 7.5, tris: s < 0 ? 7000 : 4500 });
      K.pop();
      const [px, , pz] = H(s * (NX - 1), 0, z); pools.push({ x: px, z: pz, r: 6, core: 0.4, i: 0.8 });
      // brazier before the court
      if (Math.abs(z) < 20 && i % 2 === 0) fires.add(brazier(K, s * (NX - 2.8), 0, z + 3.9, 1.15, 1.3));
    }
    // transverse arches over the aisle
    for (const z of zs) { K.push(s * (NX + WX) / 2, SPRING - 5, z); S(K, PAL.marbleCool); archBand(K, 0, 0, 0, (WX - NX) / 2 - 0.6, 0.6, 1.2, 12); K.pop(); }
  }

  // ---------------- vault ----------------
  const vault = (t, inset = 0) => { const a = t * Math.PI; return [Math.cos(a) * (NX - inset), SPRING + 3 + Math.sin(a) * (VAULT - inset)]; };
  S(shell, 0x2a2870, K_.coffer, 4.2);
  shell.grid(seg(20, 12), 1, (u, v) => { const [x, y] = vault(u); return [x, y, lerp(NORTH - 8, SOUTH + 2, v), 0.8 + 0.3 * Math.sin(u * Math.PI)]; }, { su: 84, sv: 98, n: (p) => [-p[0], SPRING - p[1], 0] });
  for (const z of zs) {
    const pts = Array.from({ length: 21 }, (_, i) => [...vault(i / 20, 0.3), z]);
    S(shell, PAL.marbleCool); shell.sweep(pts, [[-0.7, -0.5], [0.7, -0.5], [0.7, 0.5], [-0.7, 0.5]], { up: [0, 0, 1] });
    gold(shell); shell.tube(pts.map(([x, y]) => [x * 0.975, SPRING + 3 + (y - SPRING - 3) * 0.95, z]), 0.16, 4);
    for (const s of [-1, 1]) { S(shell, PAL.marbleCool); shell.box(s * (NX - 0.3), SPRING + 1.5, z, 1.2, 3.2, 1.6, { b: 0.1 }); }
  }
  // chandeliers
  for (const z of [16.5, 33]) {
    const y = 20, r = 4.2;
    gold(shell);
    for (const [rr, yy] of [[r, y], [r * 0.6, y - 1.6]]) shell.lathe(0, yy, z, [[rr, -0.18], [rr + 0.18, 0], [rr, 0.18], [rr - 0.18, 0], [rr, -0.18]], 32);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * TAU, x = Math.cos(a) * r, zz = z + Math.sin(a) * r;
      gold(shell); shell.cyl(x, y, zz, 0.12, 0.2, 0.4, 6);
      if (i % 3 === 0) { shell.rod([x, y, zz], [0, y + 6, z], 0.05, 0.05, 4); shell.rod([x, y, zz], [Math.cos(a) * r * 0.6, y - 1.6, z + Math.sin(a) * r * 0.6], 0.06, 0.06, 4); }
      glow(shell, 0xffc070, 1.1); shell.ball(x, y + 0.65, zz, 0.18, 0.3, 0.18, 6, 4);
      if (i % 2) crystal(shell, x, y - 0.8, zz, 0.16, 0.8, 0x8a80ff);
    }
    gold(shell); shell.rod([0, y + 6, z], [0, SPRING + 3 + VAULT, z], 0.1, 0.1, 4); shell.rod([0, y - 2, z], [0, y + 6, z], 0.12, 0.12, 6);
    crystal(shell, 0, y - 2.8, z, 0.5, 2, 0x9a88ff);
    halo(H(0, y, z), 7, [0.22, 0.14, 0.08], 0);
  }

  // ---------------- the Gate of Champions ----------------
  const G = hero;
  G.push(0, 0, GATE);
  // apse behind
  S(shell, 0x56549a, K_.block); shell.box(0, 20, NORTH - 6, 80, 40, 1, { b: 0 });
  S(shell, PAL.marbleCool); shell.box(0, 18.6, NORTH - 5.3, 76, 0.8, 1, { b: 0.1 });
  for (const s of [-1, 1]) { S(shell, 0x4c4a8c, K_.block); shell.box(s * (WX + 0.5), 15, NORTH - 3, 1, 30, 10, { b: 0 }); }
  G.push(0, 0, 6);
  const GY = stairs(G, 24, 5, 0.3, 0.9, 26, { cw: 6 });
  G.pop();
  for (const s of [-1, 1]) {
    S(G, PAL.lapis); G.box(s * 13.2, 1.0, 3.6, 2.6, 2.0, 5.6, { b: 0.12, ao: 0.3, skip: 'y' });
    S(G, PAL.marble); G.box(s * 13.2, 2.15, 3.6, 3.0, 0.35, 6, { b: 0.08 });
    gold(G); G.box(s * 13.2, 1.7, 6.42, 2.6, 0.14, 0.1, { b: 0 }); star(G, s * 13.2, 0.95, 6.4, 0.55);
    fires.add(brazier(G, s * 13.2, 2.3, 5.2, 1.2, 0.3, { tall: 1.2 }), 1.3);
    balustrade(G, [s * 14.6, GY, 1.2], [s * 26, GY, 1.2]);
    S(G, 0x8a88b8, K_.block); G.box(s * 24, GY / 2, -9, 26, GY, 21, { b: 0.08, skip: 'y' });
    gold(G); G.box(s * 25.5, GY - 0.3, 1.52, 22, 0.14, 0.1, { b: 0 });
  }
  G.push(0, GY, -4);

  // portal: kept low so the crest crowns it inside the battle camera's frame
  const OW = 10, OH = 8.2, TOPY = 10.4;
  S(G, 0x9a98c4, K_.block); archWall(G, 14, OH + 0.6, OW, OH, -6, -1.5, 0.1);
  for (const s of [-1, 1]) G.box(s * 10, TOPY / 2, -3.75, 6.4, TOPY, 4.5, { b: 0.1 });
  glass.arch(G, 0, 0, -5.5, OW, OH, 2, 1.3, 0x7a58ff);
  S(G, 0x6a58e0, K_.run); G.k = 0.6; archFrame(G, OW - 0.5, OH - 0.25, 0.12, 0.15, -2.6);
  S(G, PAL.lapis); archWall(G, OW + 2, OH + 1, OW - 0.6, OH - 0.3, -5.4, -4.4, 0.05);
  S(G, 0x8a70ff, K_.run); archFrame(G, OW - 1.0, OH - 0.5, 0.16, 0.2, -4.3);
  S(G, PAL.marble); archFrame(G, OW, OH, 0.9, 1.4, -1.2);
  gold(G); archFrame(G, OW + 0.1, OH + 0.05, 0.2, 0.3, -0.45);
  S(G, PAL.lapis); archFrame(G, OW + 1.8, OH + 0.9, 0.6, 0.8, -1.3);
  gold(G); archFrame(G, OW + 3.0, OH + 1.5, 0.18, 0.4, -1.2);
  for (const s of [-1, 1]) {
    G.push(s * (OW / 2 - 0.3), 0, -3.4, s * 1.2);
    S(G, 0x3a3480, K_.metal); G.box(-s * 2.3, 2.6, 0, 4.6, 5.2, 0.4, { b: 0.08 });
    gold(G); for (const y of [0.5, 4.7]) G.box(-s * 2.3, y, 0.22, 4.4, 0.22, 0.1, { b: 0 });
    star(G, -s * 2.3, 2.6, 0.2, 1.3);
    G.pop();
  }
  for (const s of [-1, 1]) {
    for (const dx of [8.0, 11.6]) column(G, s * dx, 0, 0.4, 1.05, TOPY, { plinth: 1.4 });
    banner(G, s * 9.8, TOPY - 0.6, 1.9, 2.8, 7.6, 1, { amp: 0.4 });
    // attic wings either side of the crest
    S(G, PAL.marbleWarm); G.box(s * 9.9, TOPY + 0.5, -2, 7.6, 1.0, 8, { b: 0.12 });
    S(G, PAL.lapis, K_.frieze, 1.2); G.grid(1, 1, (u, v) => [s * 9.9 + (u - 0.5) * 7, TOPY + 1 + v * 1.2, 1.62], { su: 7, sv: 1.2 });
    S(G, PAL.lapis); G.box(s * 9.9, TOPY + 1.6, -2.2, 7, 1.2, 7.6, { b: 0 });
    S(G, PAL.marble); G.box(s * 9.9, TOPY + 2.5, -2, 8.2, 0.6, 8.4, { b: 0.12 });
    S(G, PAL.marbleCool); G.box(s * 11.6, TOPY + 4, -1, 2.6, 2.6, 2.6, { b: 0.12 });
    spire(G, s * 11.6, TOPY + 5.3, -1, 1.0, 7);
    fires.add(brazier(G, s * 8.2, TOPY + 2.8, 0, 1.3, 0.4), 0.8);
  }
  // great arch rising behind the crest
  const AY = 9.0, AR = 8.5;
  S(G, PAL.indigoDeep); G.extrude(archPts(AR * 2, AY + AR + 3, AR, 28), -8, -6.2, { b: 0.1, back: false });
  glass.rose(G, 0, AY + 3, -6.1, AR - 0.3, 1.25, 0x5a50ff);
  S(G, PAL.marble); archBand(G, 0, AY + 3, -6.4, AR, 1.5, 2.6, 32);
  gold(G); archBand(G, 0, AY + 3, -5.0, AR + 0.1, 0.3, 0.3, 32); archBand(G, 0, AY + 3, -5.0, AR + 1.2, 0.25, 0.3, 32);
  for (const s of [-1, 1]) { S(G, PAL.marble); G.box(s * (AR + 0.75), (AY + 3) / 2, -6.4, 1.5, AY + 3, 2.6, { b: 0.1 }); }
  for (let i = 1; i < 12; i++) { const a = (i / 12) * Math.PI; gold(G); G.push(Math.cos(a) * (AR + 1.5), AY + 3 + Math.sin(a) * (AR + 1.5), -6.4, 0, 0, a - Math.PI / 2); G.lathe(0, 0, 0, [[0.45, 0], [0, i === 6 ? 5 : 2.2]], 4); G.pop(); }
  // the crest
  G.push(0, 8.9, 0.4);
  S(G, PAL.night); G.extrude(circlePts(2.7, 32), -2.2, -0.5, { b: 0.1, back: false });
  gold(G); G.torus(0, 0, -0.5, 2.7, 0.15, 32, 5);
  G.push(0, 0, -0.48); sunburst(G, 2.0, 4.6, 20, 0.25); G.pop();
  crest(G, 6.4);
  G.pop();
  halo(W(G, 0, 8.9, 1.5), 7, [0.22, 0.15, 0.2], 1.5);
  halo(W(G, 0, 3, -3), 9, [0.14, 0.12, 0.36], 2);
  halo(W(G, 0, 15, -5), 12, [0.1, 0.08, 0.26], 2);

  // colossal guardians on either side of the gate
  for (const s of [-1, 1]) {
    const x = s * 21.5;
    const top = pedestal(G, x, 0, 2.5, 3.4, 1.6, { n: 8 });
    statue(G, 'charizard', x, top, 2.5, 8.6, { maxW: 13, turn: -s * 0.5, tris: 12000, lift: 1 });
    G.push(x, 0, -5);
    S(G, PAL.indigoDeep); G.extrude(archPts(10, 14, 5, 20), -1, 0, { b: 0.1, back: false });
    S(G, PAL.marbleCool); archFrame(G, 10, 14, 0.9, 1.2, 0.2);
    gold(G); archFrame(G, 9.6, 13.8, 0.18, 0.2, 0.15);
    G.push(0, 8.5, 0.05); sunburst(G, 2.5, 4.7, 16, 0.15); G.pop();
    spire(G, 0, 14.8, 0, 0.7, 3);
    G.pop();
    // lancets high on the end wall
    for (const [dx, hh] of [[-4.5, 7], [0, 10], [4.5, 7]]) {
      G.push(x + dx, 17.5, -14.4);
      glass.arch(G, 0, 0, 0.05, 3, hh, 0, 1.1, dx ? 0x5a58ff : 0x7a50f0);
      S(G, PAL.marbleCool); archFrame(G, 3, hh, 0.4, 0.6, 0.2);
      G.pop();
    }
    column(G, s * 14.6, 0, -12, 1.3, 22, { plain: true });
    banner(G, s * 14.6, 20, -10.4, 3.2, 7, 0, { amp: 0.4 });
  }
  G.pop(); G.pop();

  // four pylons of the Elite Four, each burning with its own flame
  [[-18.5, -19.5], [-23.8, -10.5], [18.5, -19.5], [23.8, -10.5]].forEach(([x, z], i) => {
    const f = FOUR[i], F4 = four[i];
    K.push(x, 0, z, Math.atan2(-x, -z));
    const o8 = { crease: 0.95, a0: 0.39 };
    S(K, PAL.lapis); K.lathe(0, 0, 0, [[1.3, 0, 0.7], [1.3, 0.45], [1.1, 0.6], [0.95, 0.65]], 8, o8);
    S(K, PAL.marble); K.lathe(0, 0, 0, [[0.85, 0.6, 0.8], [0.68, 2.3]], 8, o8);
    gold(K); K.lathe(0, 0, 0, [[0.68, 2.2], [0.9, 2.4], [0.9, 2.6], [0.6, 2.7]], 8, o8);
    gem(K, f.col); K.push(0, 1.45, 0.74, 0, 0, 0, [1, 1.4, 1]); star(K, 0, 0, 0, 0.36, 4, 0.5); K.pop();
    F4.add(brazier(K, 0, 2.65, 0, 1.15, 0.3, { coal: f.col, tall: 1.4 }));
    K.pop();
  });

  // ---------------- entrance behind the challenger ----------------
  K.push(0, 0, SOUTH - 6, Math.PI);
  S(shell, 0x4c4a8c, K_.block); shell.box(0, 20, SOUTH + 1, 80, 40, 1, { b: 0 });
  S(K, PAL.marbleCool, K_.block); archWall(K, 24, 16, 10, 12, -7, -3, 0.1);
  S(K, 0x3a3480, K_.metal); K.extrude(archPts(10, 12, 5, 16), -6, -5.5, { b: 0 });
  gold(K); K.box(0, 6, -5.4, 0.3, 12, 0.2, { b: 0 });
  for (const s of [-1, 1]) for (const y of [2.5, 6.5]) star(K, s * 2.5, y, -5.5, 1.3);
  S(K, PAL.marble); archFrame(K, 10, 12, 1.2, 1.2, -2.8);
  for (const s of [-1, 1]) {
    column(K, s * 9, 0, -1.5, 1.2, 15, { plinth: 1.8 });
    banner(K, s * 16, 14, -6.5, 4, 11, 0);
    const top = pedestal(K, s * 21, 0, -2, 2.6, 2.6); statue(K, s < 0 ? 'onix' : 'blastoise', s * 21, top, -2, 7, { maxW: 8, tris: 4500 });
    fires.add(brazier(K, s * 6.5, 0, 2, 1.6, 1.4));
  }
  S(K, PAL.marbleWarm); K.box(0, 15.6, -4, 26, 1.2, 7, { b: 0.15 });
  const sign = plaque('POKÉMON LEAGUE', 11); sign.position.set(...W(K, 0, 17.2, -0.6)); sign.rotation.y = AXIS + Math.PI; Sc.add(sign);
  S(K, PAL.lapis); K.box(0, 17.2, -1.2, 12, 2.2, 1.1, { b: 0.1 });
  for (const s of [-1, 1]) { glass.arch(K, s * 30, 4, -6.9, 5, 12, 0, 1.1); K.push(s * 30, 4, -6.9); S(K, PAL.marbleCool); archFrame(K, 5, 12, 0.6, 0.8, 0.3); K.pop(); column(K, s * 25.5, 0, -5, 1.1, 15); }
  glass.rose(K, 0, 24.5, -6.9, 5.5, 1.1); gold(K); K.torus(0, 24.5, -6.7, 5.5, 0.3, 48, 6);
  K.push(0, 12.6, -1.6); crest(K, 4.5); K.pop();
  K.pop();

  // ---------------- light ----------------
  shaft(-8, -22, 4, 1, true); shaft(6, -26, 3.5, 0.9, true); shaft(-20, -6, 4, 0.9, true); shaft(-18, 12, 3.5, 0.8, true);
  shaft(14, -12, 3, 0.7); shaft(-4, -30, 5, 0.8, true); shaft(18, 14, 3.5, 0.7); shaft(-22, -20, 3, 0.9, true);
  const [gx, , gz] = H(0, 0, GATE); pools.push({ x: gx, z: gz, r: 16, core: 0.5 });

  const F = makeField({ fires: fires.lights, pools, beams, half: 56, shade: [0.5, 6, 20, 0.45], yRange: 20, fireH: 5, wobble: 4,
    haze: [30, 0.012, 30, 0.3], hazeCol: [0.07, 0.06, 0.2], beamCol: [0.26, 0.22, 0.24], fireCol: [1.0, 0.48, 0.16] });
  const mo = { block: [3, 1.5], fade: [16, 34, 0.55], rim: [0.2, 0.18, 0.45], rimDir: H(0, 0.4, -1) };
  const mat = leagueMat(F, mo);
  const floor = leagueFloor(F, AXIS);
  Sc.add(floor.mesh);
  kitMesh(Sc, shell, mat, { name: 'hall-shell' });
  kitMesh(Sc, K, mat, { name: 'hall' });
  kitMesh(Sc, hero, mat, { name: 'hall-gate' });
  Sc.add(statues.build(F, mo), cloth.build(F, { lift: 0.55 }), glass.build(F));
  fires.build(Sc, F); for (const f of four) { f.build(Sc, F); halos.push(...f.halos); }
  Sc.add(makeHalos(halos, F), quiet(makeShafts(shafts, [1.0, 0.85, 0.8], 0.26), 'shafts'));
  const motes = Array.from({ length: 70 }, () => { const [x, y, z] = H(rnd(-26, 26), rnd(0, 8), rnd(-32, 30)); return { x, y, z, s: 1 }; });
  Sc.add(quiet(makeSparks(motes, { per: 3, rise: 7, col: [1.2, 1.1, 2.0], size: 0.06, speed: 0.07, spread: 5, drift: 2 }), 'motes'));
  Sc.add(twinkles(Array.from({ length: Math.round(60 * Q) }, () => H(rnd(-30, 30), rnd(3, 18), rnd(-36, 30))), F, { col: [1.2, 1.1, 2.2], size: 0.45, rate: 0.2, duty: 0.12 }));

  A.enclosed = true;
  A.vfxLook = { calm: 0.1, dimK: 0.8 };
  A.focus = new THREE.Vector3(...H(0, 8, GATE - 4));
  A.camLimit = 20.5;
  A.floorAt = () => 0;
  A.dust = meta.dust;
  A.intro = {
    pos: [H(-7, 9, 2), H(5, 8, 6), H(13, 5.5, 10), [8.5, 2.8, 11]],
    look: [H(0, 11, GATE - 4), H(0, 8, GATE), H(-1, 2.5, -8), [-0.5, 1.3, -1.5]],
  };
  mood(A, F, floor);
  return true;
}
