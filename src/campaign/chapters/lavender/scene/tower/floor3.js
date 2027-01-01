import { smooth, damp } from '../../../../../core.js';
import { makeEnv, mixEnv } from '../../../../../hd/light.js';
import { mix, curve, archPts } from '../../../../../hd/town/kit.js';
import { RK, emblem, rocketCrate, rocketStash, floodlight, generator, cable, consoleDesk, banner } from '../../../../../hd/cave/props.js';
import { T3 } from '../../layout/tower.js';
import { Tower, LOW, seg } from './core.js';
import { TFX } from './mat.js';
import { buildShell, planExits, buildExits, nook, castMoon, BAYS } from './shell.js';
import { graveRow } from './rows.js';
import { HP, TAU, GOLD, IRON, BLOOMS, candle, candles, bouquet, censer, offering, toro, andon, candelabra, vase, petals, rubble, drape, shimenawa, runner, crescent, stone, metal, mum, miniBall } from './props.js';
import { count, column } from './fx.js';
import { buildGhost } from './ghost.js';

// Top floor: a haunted antechamber, the ghost's passage, the landing Team Rocket has taken over,
// and the quiet sanctuary at the summit.

const GHOST = 0xa878ff, MOON = 0x8ca0ff;
const DARK = { H: 6.5, wall: 0x74728e, trim: 0x9894b0, dado: 0x54526c, glass: 0x8090ff, moon: MOON, cloth: 0x3e2a66, band: 0x8a70c0, sigil: TFX.rune, flame: GHOST, rag: 0.6, web: 0.3, broken: 0.6, crackCol: 0xa060ff, nicheCandles: 0.15 };
const CAMP = { ...DARK, wall: 0x746c8c, flame: 0xff9050, web: 0.3 };
const HOLY = { H: 7, wall: 0xa8a2c0, tex: 'plaster', trim: 0xc8c0d8, dado: 0x8a6a78, dadoTex: 'planks', glass: 0xc8d4ff, moon: 0xd8dcff, cloth: 0xe8e4f4, band: GOLD, band2: GOLD, flame: 0xffd890, cap: 0x9a90b0, castO: { k: 0.8, shaft: 0.16, motes: 16 } };

export function buildTower3(ctx) {
  const C = new Tower(ctx, T3, {
    seed: 37, key: 0.6, flame: GHOST, wisp: 0xb080ff, mist: 0x8478c8, grime: 0.45, bay: 4.5, follow: [0.13, 0.11, 0.2],
    floor: { a: 0x6e6c88, b: 0x666480, c: 0x7a7492, path: 0x88849e, moss: 0x4e5470, inlay: 0xa8a2bc, scale: 1.5, cracks: 0.3, glow: 0x9a50ff, glowK: 0.4 },
  });
  const [, sz0, , sz1] = T3.shrine, [lx0, lz0, lx1, lz1] = T3.landing, [ax, az] = T3.altar || T3.spots.altar;
  const feats = planExits(C, { stone: 0x8a82a8, col: 0xb090ff });
  feats.push(nook(C, ax, sz0, 0, 1, 9, 3, sanctumBack));
  // storage bays behind the landing walls
  feats.push(nook(C, lx0, -4, 1, 0, 5, 1.8, (C2, K, w, H, S) => BAYS.cracked(C2, K, w, H, S)));
  feats.push(nook(C, lx1, -4, -1, 0, 5, 1.8, rocketWall));
  feats.push({ at: [lx0 + 4.5, lz0], w: 5, build: rocketWall }, { at: [lx1 - 4.5, lz0], w: 5, build: rocketWall });
  buildShell(C, (x, z, b) => {
    if (z < sz1 + 0.1) return { ...HOLY, fill: b.len < 3 ? null : ['window', 'banner', 'window'] };
    if (z < lz0 - 0.1) return { ...CAMP, H: 6, fill: ['sconce'] };
    if (z < lz1 + 0.1) return { ...CAMP, fill: b.len < 3 ? null : ['window', 'cracked', 'niches', 'window'] };
    if (z < T3.ante[1] - 0.1) return { ...DARK, H: 4.6, fill: ['cracked', 'sconce'] };
    return { ...DARK, fill: ['window', 'banner', 'cracked', 'sconce', 'window', 'niches'] };
  }, feats);
  buildExits(C);

  antechamber(C);
  landing(C);
  shrine(C, ax, az);

  const [gx, gz] = T3.ghost, [mx, mz] = T3.spots.marowak;
  const ghost = buildGhost(C, [gx, gz], [mx, mz], (T3.passage[2] - T3.passage[0]) / 2);

  // mood follows the ghost's fate and lifts inside the sanctuary
  const M = C.D.tower || {}, env = C.A.light.env, grim = makeEnv(C.D.env), peace = makeEnv(M.peace || C.D.env), holy = makeEnv(M.shrine || C.D.env), tmp = makeEnv();
  let inS = 0;
  C.ups.push((dt, t, cam, P) => {
    const want = 1 - smooth(sz1 - 1, lz0 + 2, P.z);
    inS = C.snap ? want : damp(inS, want, 2.5, dt);
    mixEnv(tmp, grim, peace, ghost.peace); mixEnv(env, tmp, holy, inS);
    const mood = C.U.uTwMood.value;
    mood.x = 1 - ghost.peace * 0.75; mood.z = (1 - ghost.peace * 0.5) * (1 - inS * 0.6); mood.y = 1 + ghost.peace * 0.2;
  });
  C.finish();
}

function antechamber(C) {
  const [x0, z0, x1, z1] = T3.ante, [, pz0, px1, pz1] = T3.passage;
  const st = { kinds: ['spire', 'obelisk', 'broken', 'gorinto', 'pillar', 'slab'], cols: [0x9a94b8, 0x8a86a8, 0xa49cb8], kerb: 0x807a9e, bed: 0x524c6a, tilt: 0.14, care: 0.4, dead: true, candle: 0.7, flame: GHOST, incense: 0.2, moss: 0.5, mossCol: 0x4a4a70, rune: 0.3, runeCol: GHOST, ruin: 0.8, every: 3, phase: 1, lamp: 'candelabra', fill: 0.3, power: 1.3 };
  for (const g of C.graves) if (g[1] >= z0) graveRow(C, g, { ...st, face: g[0] < 0 ? 1 : -1 });
  C.paths.push({ pts: [[0, z1 - 3], [0, pz0]], w: 2.6 });
  // guardians at the mouth of the passage
  for (const s of [-1, 1]) {
    const x = s * (px1 + 1.1), z = z0 + 0.8;
    C.at(x, 0, z, 0, () => toro(C, 1.2, { col: GHOST, stone: 0x8a84a8, power: 1.3, reach: 7 })); C.A.circ(x, z, 0.5);
    for (let i = 0; i < 6; i++) candles(C, s * (px1 - 0.25), 0, pz0 + 1.8 + i * 1.4, 2, { col: GHOST, halo: 0.25, out: i % 3 === 2 });
  }
  C.grime.push([0, T3.ghost[1], 7, 0.8]);
  for (let i = 0; i < 8; i++) rubble(C, C.pick([-1, 1]) * C.r(3, 9), C.r(z0 + 1, z1 - 1), 0.8, 5, 0x807a9e, 0.18);
  // talismans scattered where someone fled
  C.use(C.F, (K) => { for (let i = 0; i < 8; i++) { K.mat(0xb8b0a0, 'plain'); const x = C.r(-2.5, 2.5), z = C.r(z0 + 0.5, z0 + 6), a = C.r(0, 3); K.rbox(x, 0.012, z, 0.12, 0.01, 0.34, 0, a, 0, { b: 0 }); K.mat(0xc03040); K.rbox(x, 0.02, z, 0.03, 0.01, 0.22, 0, a, 0, { b: 0 }); } });
  for (let i = 0, n = count(26); i < n; i++) C.mist(C.r(x0 + 1, x1 - 1), C.r(0.3, 0.9), C.r(z0 + 1, z1 - 1), C.r(3, 5.5), undefined, 0.36);
  for (let i = 0, n = count(10); i < n; i++) C.mist(C.r(-1.5, 1.5), C.r(0.3, 0.7), C.r(pz0 + 1, pz1 + 2), C.r(2.5, 3.5), 0x9070e0, 0.4, { a: HP, d: 3 });
  for (const [x, z] of [[-4, 13], [4, 16], [-4, 21], [5, 22], [0, 14], [-8, 12], [8, 23]]) C.wisp(x, C.r(1.6, 2.6), z, C.pick([GHOST, 0x8090ff, 0xe070ff]), { rx: 2.5, rz: 2.5 });
  C.motes(0, 2.5, (z0 + z1) / 2, 9, 1.8, 7, 80, 0xc0a0ff, { k: 2 });
}

// ---------------- Team Rocket ----------------
function rocketWall(C, K, w, H) {
  const bw = 2.6, bh = 3.6, top = H - 1.0;
  K.mat(IRON, 'plain', TFX.gloss); K.rod([-bw / 2 - 0.2, top, 0.3], [bw / 2 + 0.2, top, 0.3], 0.05, 0.05, 5);
  K.push(0, top, 0.3, 0, 0, 0.04);
  drape(K, bw, bh, RK.dark, { folds: 2, amp: 0.02, sway: 0.03, band: RK.red, shape: (u) => 0.9 + 0.1 * Math.abs(u - 0.5) * 2 });
  K.mat(RK.red, 'cloth'); K.box(0, -0.25, 0.06, bw, 0.2, 0.02, { b: 0 });
  emblem(K, 0, -bh * 0.45, 0.08, 1.7, RK.red, TFX.soft);
  K.pop();
  C.light(0, 3, 1.8, 0xff4040, 0.9, 6);
}

export function cap(K, x, z, ry) {
  K.push(x, 0, z, ry, 0.1, 0.15);
  K.mat(0x2c2c38, 'cloth'); K.lathe(0, 0, 0, [[0.17, 0], [0.17, 0.06], [0.12, 0.14], [0, 0.17]], 10, { crease: 0 });
  K.lathe(0, 0, 0.08, [[0.17, 0.01], [0.16, 0.03], [0, 0.03]], 10, { a0: 0.3, arc: 2.5 });
  K.mat(RK.red); K.box(0, 0.09, 0.155, 0.07, 0.08, 0.02, { b: 0 });
  K.pop();
}
export function duffel(K, x, z, ry) {
  K.push(x, 0, z, ry);
  K.mat(0x34343f, 'cloth'); K.push(0, 0.22, 0, 0, 0, HP); K.lathe(0, -0.45, 0, [[0, 0], [0.18, 0.02], [0.23, 0.15], [0.23, 0.75], [0.18, 0.88], [0, 0.9]], 10, { crease: 0 });
  K.mat(RK.red, 'cloth'); K.lathe(0, -0.05, 0, [[0.235, 0], [0.235, 0.1]], 10); K.pop();
  K.mat(0x1c1c24); K.tube(curve([[-0.25, 0.4, 0], [0, 0.55, 0.1], [0.25, 0.4, 0]], 5), 0.025, 4);
  K.pop();
}
export function radio(C, K, x, z, ry) {
  K.push(x, 0.05, z, ry);
  metal(K, RK.dark); K.box(0, 0, 0, 0.16, 0.08, 0.3, { b: 0.02 }); K.rod([0.05, 0, -0.15], [0.05, 0, -0.4], 0.015, 0.01, 4);
  K.phase = K.R(); K.mat(RK.glow, 'plain', TFX.blink); K.box(-0.03, 0.045, -0.08, 0.04, 0.02, 0.04, { b: 0 }); K.phase = 0;
  K.mat(0x50e0a0, 'plain', TFX.soft); K.box(0, 0.045, 0.03, 0.1, 0.02, 0.08, { b: 0 });
  K.pop();
}
export function torch(C, K, x, z, ry) {
  K.push(x, 0.07, z, ry);
  metal(K, RK.mid); K.rod([0, 0, -0.2], [0, 0, 0.12], 0.045, 0.045, 6); K.rod([0, 0, 0.12], [0, 0, 0.22], 0.05, 0.08, 8);
  K.mat(0xfff0c0, 'plain', TFX.glow); K.rod([0, 0, 0.22], [0, 0, 0.23], 0.07, 0.07, 8);
  const a = K.world(0, 0, 0.25), b = K.world(-0.9, 0, 3.5), c = K.world(0.9, 0, 3.5), m = K.world(0, 0, 2);
  K.pop();
  C.moon.push({ col: 0xffe0b0, k: 1.2, draw: (g, css) => { const gr = g.createLinearGradient(a.x, a.z, m.x * 2 - a.x, m.z * 2 - a.z); gr.addColorStop(0, css(1)); gr.addColorStop(1, 'rgb(0,0,0)'); g.fillStyle = gr; g.beginPath(); g.moveTo(a.x, a.z); g.lineTo(b.x, b.z); g.lineTo(c.x, c.z); g.fill(); } });
  C.halo(a.x, 0.1, a.z, 0.6, 0xffe0b0, 0.5);
}
export function rope(K, x, z) { K.mat(0xc8a878, 'rope'); const p = []; for (let i = 0; i <= 40; i++) { const a = i * 0.5, r = 0.35 - i * 0.004; p.push([x + Math.cos(a) * r, 0.04 + i * 0.003, z + Math.sin(a) * r]); } p.push([x + 0.8, 0.04, z + 0.3], [x + 1.3, 0.04, z - 0.1]); K.tube(p, 0.035, 4); }
export function net(K, x, z, ry) {
  K.push(x, 0.04, z, ry); metal(K, 0x8a92a8); K.rod([0, 0, -1], [0, 0, 0.5], 0.025, 0.025, 5);
  K.push(0, 0, 0.85, 0, HP); K.torus(0, 0, 0, 0.35, 0.025, 14, 4); K.pop();
  K.mat(0xd8d8e0, 'cloth'); K.ball(0.1, 0.03, 0.9, 0.33, 0.06, 0.3, 8, 3, { wob: 0.2 }); K.pop();
}
export function cage(C, K) {
  metal(K, RK.dark); K.box(0, 0.06, 0, 1.5, 0.12, 1.2, { b: 0.02 }); K.box(0, 1.3, 0, 1.5, 0.1, 1.2, { b: 0.02 });
  metal(K, RK.red); K.box(0, 1.36, 0, 1.2, 0.03, 0.3, { b: 0 });
  metal(K, 0x8a92a8);
  for (let i = 0; i <= 6; i++) for (const s of [-1, 1]) K.rod([-0.7 + i * 0.233, 0.1, s * 0.56], [-0.7 + i * 0.233, 1.26, s * 0.56], 0.02, 0.02, 4, { top: false });
  for (let i = 1; i < 5; i++) for (const s of [-1, 1]) K.rod([s * 0.7, 0.1, -0.56 + i * 0.224], [s * 0.7, 1.26, -0.56 + i * 0.224], 0.02, 0.02, 4, { top: false });
  K.mat(0x8a7a60, 'thatch'); K.ball(0, 0.13, 0, 0.6, 0.06, 0.45, 8, 3);
}
export function openCrate(C, K) {
  metal(K, RK.dark); K.box(0, 0.05, 0, 1.3, 0.1, 0.9, { b: 0 });
  for (const s of [-1, 1]) { K.box(0, 0.35, s * 0.43, 1.3, 0.7, 0.06, { b: 0.01 }); K.box(s * 0.63, 0.35, 0, 0.06, 0.7, 0.9, { b: 0.01 }); }
  emblem(K, 0, 0.35, 0.465, 0.45);
  K.mat(0xc8b080, 'thatch'); K.box(0, 0.5, 0, 1.2, 0.1, 0.8, { b: 0 });
  for (let i = 0; i < 6; i++) miniBall(K, -0.4 + (i % 3) * 0.4, 0.62, -0.18 + Math.floor(i / 3) * 0.36, 0.13, i, i % 2 ? 0x3a3a48 : RK.red);
  metal(K, RK.mid); K.rbox(0.2, 0.4, -0.62, 1.3, 0.06, 0.9, 1.2, 0.1, 0, { b: 0.02 });
}
function cot(K) {
  metal(K, 0x6a6e80); for (const s of [-1, 1]) { K.rod([-1, 0.35, s * 0.4], [1, 0.35, s * 0.4], 0.03, 0.03, 4); for (const e of [-0.8, 0.8]) K.rod([e, 0, s * 0.4], [e, 0.35, -s * 0.4], 0.025, 0.025, 4); }
  K.mat(0x4a4e60, 'cloth'); K.box(0, 0.36, 0, 2, 0.04, 0.8, { b: 0 });
  K.mat(0x8a2a34, 'cloth'); K.grid(6, 4, (u, v) => [-0.3 + u * 1.3, 0.42 + Math.sin(u * 9 + v * 4) * 0.04 - Math.max(0, v - 0.8) * 1.2, -0.42 + v * 0.95], { two: true });
  K.mat(0xc8c8d0, 'cloth'); K.ball(-0.7, 0.45, 0, 0.2, 0.08, 0.3, 8, 4);
}

function landing(C) {
  const [x0, z0, x1, z1] = T3.landing, R = C.caveCtx();
  // the old graves here have been shoved aside and piled with loot
  const st = { kinds: ['broken', 'slab', 'pillar'], cols: [0x9a94b0, 0x8a86a4], kerb: 0x847e9c, bed: 0x58526c, tilt: 0.2, care: 0.2, dead: true, candle: 0.2, flame: GHOST, ruin: 1, fill: 0, moss: 0.3, mossCol: 0x4a4a70 };
  for (const g of C.graves) if (g[3] <= z1) graveRow(C, g, { ...st, gap: 1.9 }, (i) => (i === (g[0] < 0 ? 0 : 1) ? (C2, K) => {
    rocketCrate(K, 1.0); K.at(0.05, 1.0, 0, 0.4, () => rocketCrate(K, 0.65));
  } : null));

  // storage bays
  C.at(x0 - 0.9, 0, -4, HP, (K) => {
    K.at(-1.5, 0, -0.1, 0.1, () => { rocketCrate(K, 1.2); K.at(0, 1.2, 0, 0.3, () => rocketCrate(K, 0.8)); });
    K.at(0.2, 0, 0.1, -0.1, () => openCrate(C, K));
    K.at(1.7, 0, 0, 0.2, () => rocketCrate(K, 1.0));
  });
  C.at(x1 + 0.9, 0, -4, -HP, (K) => { K.at(-1.3, 0, 0, 0, () => cage(C, K)); K.at(0.5, 0, 0, 0.15, () => cage(C, K)); K.at(1.85, 0, 0, 0, () => rocketCrate(K, 0.9)); });
  C.lightAt(x0 - 0.5, 2.5, -4, 0xff7050, 1.2, 6);

  // camp along the walls, leaving the middle and the trainers' sight lines open
  rocketStash(R, x1 - 2.6, z1 - 1.4, 0.15);
  rocketStash(R, x1 - 2.4, z0 + 1.5, -0.2);
  generator(R, x1 - 1.0, -13.2, -HP);
  consoleDesk(R, -6.6, z0 + 0.8, 0);
  floodlight(R, x1 - 1.0, -7.0, -HP - 0.6, 0xffe8d0);
  floodlight(R, x0 + 1.2, -12.5, HP + 0.5, 0xffe8d0);
  cable(R, [[x1 - 1.5, -13], [x1 - 2.4, -11.6], [x1 - 1.0, -10.8], [x1 - 0.8, -8.5], [x1 - 1.0, -7.1]]);
  cable(R, [[-7.2, z0 + 1.2], [-7.6, z0 + 3], [x0 + 3.5, -13.5], [x0 + 1.4, -12.6]]);
  for (const s of [-1, 1]) banner(R, s * 3.7, z0 + 0.6, s > 0 ? 0 : Math.PI, 3.8);
  C.at(x0 + 2.2, 0, z1 - 1.3, 0.1, (K) => cot(K)); C.A.rect(x0 + 2.2, z1 - 1.3, 1.05, 0.45);
  C.at(x0 + 5.0, 0, z1 - 1.0, -0.3, (K) => openCrate(C, K)); C.A.circ(x0 + 5.0, z1 - 1.0, 0.75);

  // dropped gear, low enough to step over
  C.use(C.F, (K) => {
    cap(K, -1.5, -1.5, 0.5); cap(K, 5, -14.5, 2); cap(K, -6.5, -5.5, 4);
    radio(C, K, 1.8, -6.5, 1); radio(C, K, -4.5, -13, 2.5);
    torch(C, K, -2, -9, 0.8); torch(C, K, 6.5, -3, -2.2);
    rope(K, 4.5, -1.2); rope(K, -7.5, -14.5);
    net(K, -5.5, -2.5, 1.2); net(K, 7.5, -12.5, -0.6);
    duffel(K, x0 + 0.6, -0.4, 1.5); duffel(K, 5.5, z0 + 0.7, 0.2); duffel(K, x0 + 3.8, z1 - 2.6, 0.7);
    for (let i = 0; i < 9; i++) miniBall(K, C.r(-8, 8), 0.1, C.r(z0 + 2, z1 - 2), 0.1, C.r(0, 6), i % 3 ? 0x3a3a48 : RK.red);
    for (let i = 0; i < 9; i++) { K.mat(0xb0aca8); K.rbox(C.r(-9, 9), 0.012, C.r(z0 + 1, z1 - 1), 0.3, 0.01, 0.4, 0, C.r(0, 3), 0, { b: 0 }); }
    // hazard tape torn down across the approach
    for (let i = 0; i < 18; i++) { const t = i / 18; K.mat(i % 2 ? RK.haz : 0x2a2a30); K.rbox(-4 + t * 8, 0.015, -15.2 + Math.sin(t * 7) * 0.4, 0.46, 0.01, 0.14, 0, -Math.cos(t * 7) * 0.33, 0, { b: 0 }); }
  });
  C.lightAt(0, 4, -8, 0x8078c8, 0.5, 12);
  C.lightAt(x0 + 3, 2.5, z1 - 2.5, 0xffa060, 1.3, 7); C.lightAt(x1 - 3, 2.5, z1 - 2.5, 0xff8060, 1.0, 7);
  C.lightAt(x1 - 3, 3, z0 + 3, 0xff5040, 1.0, 7);
  C.paths.push({ pts: [[0, z1], [0, z0], [0, T3.shrine[3]]], w: 3 });
  for (let i = 0, n = count(14); i < n; i++) C.mist(C.r(x0 + 2, x1 - 2), 0.4, C.r(z0 + 2, z1 - 1), C.r(3, 5), undefined, 0.22);
  C.wisp(-9, 2.2, -13, GHOST, { rx: 2, rz: 2 }); C.wisp(8, 2.4, -6, GHOST, { rx: 2, rz: 2 });
}

// ---------------- sanctuary ----------------
function sanctumBack(C, K, w, H, S) {
  // a great moon window
  const y = 4.0, r = 2.3;
  K.mat(0x8a80a8, 'stone'); K.extrude(archPts(6.4, 6.6, 3.2, 16), 0, 0.05, { b: 0, back: false });
  K.mat(0xd8e0ff, 'plain', TFX.moon);
  const c = K.rawUV(K.v(0, y, 0.08, 0, 0, 1), 0.5, 0.5), ids = [];
  for (let i = 0; i <= 40; i++) { const a = (i / 40) * TAU; ids.push(K.rawUV(K.v(Math.cos(a) * r, y + Math.sin(a) * r, 0.08, 0, 0, 1), 0.5 + Math.cos(a) * 0.5, 0.5 + Math.sin(a) * 0.5)); }
  for (let i = 0; i < 40; i++) K.otri(c, ids[i], ids[i + 1]);
  K.mat(0xfff8e8, 'plain', TFX.soft); K.push(0.3, y + 0.3, 0.1, 0, HP); K.cyl(0, 0, 0, 1.1, 1.1, 0.02, 32, { b: 0 }); K.pop();
  metal(K, GOLD); K.torus(0, y, 0.15, r + 0.08, 0.14, 40, 6); K.torus(0, y, 0.12, r + 0.45, 0.05, 40, 4);
  for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU, l = i % 2 ? 0.4 : 0.7; K.beam([Math.cos(a) * (r + 0.2), y + Math.sin(a) * (r + 0.2), 0.12], [Math.cos(a) * (r + 0.2 + l), y + Math.sin(a) * (r + 0.2 + l), 0.12], 0.06, 0.06, { b: 0, up: [0, 0, 1] }); }
  for (const s of [-1, 1]) { K.push(s * 3.7, H - 0.5, 0.5); drape(K, 1.6, H - 1.0, 0xf0ecf8, { amp: 0.12, sway: 0.06, band: GOLD }); K.pop(); }
  C.halo(0, y, 0.8, 5, 0xd8e0ff, 0.2);
  castMoon(C, 3.6, 2.4, 3.4, 0xe0e4ff, { run: 1.6, skew: 0, k: 1.0, shaft: 0.18, motes: 30 });
}

function lotus(K, x, y, z, s, col = 0xffd0e4) {
  K.mat(0x4e7e6a, 'plain', TFX.leaf); K.lathe(x, y, z, [[0.4 * s, 0], [0, 0.01]], 10, { arc: 5.6 });
  for (let ring = 0; ring < 2; ring++) for (let i = 0; i < 7; i++) {
    const a = (i / 7) * TAU + ring * 0.45, L = (ring ? 0.16 : 0.24) * s, h = (ring ? 0.2 : 0.1) * s, cx = Math.cos(a), cz = Math.sin(a), w = 0.07 * s;
    K.mat(ring ? 0xfff0f6 : col, 'plain', TFX.flat);
    K.face([[x, y + 0.02, z], [x + cx * L * 0.5 - cz * w, y + h * 0.6, z + cz * L * 0.5 + cx * w], [x + cx * L, y + h, z + cz * L], [x + cx * L * 0.5 + cz * w, y + h * 0.6, z + cz * L * 0.5 - cx * w]], [cx * 0.4, 1, cz * 0.4], [0.7, 1, 1.1, 1]);
  }
  K.mat(0xffd060, 'plain', TFX.glow); K.ball(x, y + 0.08 * s, z, 0.04 * s, 0.04 * s, 0.04 * s, 6, 3);
}

function shrine(C, ax, az) {
  const [x0, z0, x1, z1] = T3.shrine, [fx, fz] = T3.spots.fuji;
  C.inlays.push((g) => { g.fillRect(x0 - 1, z0 - 4, x1 - x0 + 2, z1 - z0 + 4); g.fillRect(T3.neck[0], z1 - 1, T3.neck[2] - T3.neck[0], 2.5); });
  C.grime.push([0, (z0 + z1) / 2, 14, -1]);
  C.use(C.F, (K) => {
    C.at(0, 0, (z1 + fz) / 2 + 1.5, 0, () => runner(K, 2.6, z1 - fz - 1, 0x8a78c0));
    K.mat(GOLD, 'plain', TFX.gloss); K.lathe(fx, 0.014, fz, [[2.6, 0], [2.5, 0]], 48); K.lathe(fx, 0.014, fz, [[2.2, 0], [2.16, 0]], 48);
    K.mat(0xb0a4cc, 'stone');
    for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU, p = (r, o) => [fx + Math.cos(a + o) * r, 0.012, fz + Math.sin(a + o) * r]; K.face([p(1.0, 0), p(1.5, 0.16), p(2.05, 0), p(1.5, -0.16)], [0, 1, 0]); }
    K.mat(0x7a68b0, 'cloth'); K.cyl(fx, 0, fz, 0.75, 0.7, 0.08, 20);
  });

  // the altar: its front edge sits at the anchor and the rest recedes into the apse
  const front = az - 0.25;
  C.at(ax, 0, front, 0, (K) => {
    for (let i = 0; i < 3; i++) { stone(K, mix(0x9a92b0, 0xc0b8d0, i / 2), 0.02); const d = 4.2 - i * 0.45; K.box(0, 0.1 + i * 0.2, -i * 0.45 - d / 2, 7.6 - i * 1.0, 0.2, d, { b: 0.04 }); }
    const y = 0.6;
    // lacquered table
    K.mat(0x6a3a4a, 'wood', TFX.gloss); K.box(0, y + 0.85, -1.6, 3.8, 0.14, 1.2, { b: 0.04 });
    for (const s of [-1, 1]) { K.box(s * 1.6, y + 0.4, -1.6, 0.2, 0.8, 1.0, { b: 0.03 }); }
    K.box(0, y + 0.65, -1.6, 3.3, 0.3, 1.0, { b: 0.02 });
    metal(K, GOLD); K.box(0, y + 0.78, -0.99, 3.84, 0.05, 0.03, { b: 0 });
    K.mat(0xf4f0fa, 'cloth'); K.box(0, y + 0.93, -1.6, 1.4, 0.03, 1.26, { b: 0 }); K.box(0, y + 0.55, -0.98, 1.4, 0.78, 0.03, { b: 0 });
    crescent(K, 0, y + 0.55, -0.96, 0.22, GOLD);
    // a small stone of a mother sheltering her child, with fresh flowers before it
    const ty = y + 0.94;
    stone(K, 0xb8b0c8, 0.02); K.box(0, ty + 0.08, -1.75, 1.1, 0.16, 0.7, { b: 0.03 });
    const figure = (x, z, s, lean) => {
      K.push(x, ty + 0.16, z, 0, 0, lean, s);
      K.mat(0xa8a0b8, 'stone');
      K.lathe(0, 0, 0, [[0.24, 0, 0.75], [0.25, 0.2], [0.2, 0.45], [0.13, 0.58]], seg(12, 8), { crease: 0 });
      K.ball(0, 0.74, 0.02, 0.2, 0.19, 0.2, seg(12, 8), 8);
      K.ball(0, 0.7, 0.2, 0.11, 0.09, 0.12, 8, 6);
      for (const e of [-1, 1]) { K.rod([e * 0.1, 0.86, -0.04], [e * 0.2, 1.02, -0.14], 0.06, 0.01, 6); K.mat(0x4a4460); K.ball(e * 0.1, 0.78, 0.18, 0.035, 0.03, 0.02, 6, 4); K.mat(0xa8a0b8, 'stone'); }
      K.tube(curve([[0, 0.15, -0.2], [0, 0.08, -0.4], [0.1, 0.05, -0.55]], 4), (t) => 0.1 * (1 - t * 0.8), 6);
      K.pop();
    };
    figure(-0.14, -1.8, 1.05, -0.12); figure(0.3, -1.62, 0.6, 0.1);
    K.mat(0xa8a0b8, 'stone'); K.tube(curve([[0.0, ty + 0.7, -1.75], [0.2, ty + 0.68, -1.6], [0.3, ty + 0.72, -1.55]], 4), 0.05, 5);
    for (let i = 0; i < 9; i++) mum(K, -0.6 + i * 0.15, ty + 0.06, -1.2 + (i % 2) * 0.1, 0.08, BLOOMS[i % 2 ? 0 : 3][i % 3]);
    C.halo(0, ty + 1.0, -2.2, 2.0, 0xc8d8ff, 0.15);
    // gilded halo screen behind the reliquary
    K.mat(0x5a4a80, 'plain', TFX.gloss); K.push(0, y, -2.6); K.extrude(archPts(2.6, 3.0, 1.3, 12), -0.1, 0.1, { b: 0.04 });
    metal(K, GOLD); K.tube(archPts(2.6, 3.0, 1.3, 12).slice(1).concat([[-1.3, 0]]).map(([a, b]) => [a, b, 0.12]), 0.06, 5);
    K.torus(0, 1.85, 0.13, 0.85, 0.04, 32, 4);
    for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; K.beam([Math.cos(a) * 0.5, 1.85 + Math.sin(a) * 0.5, 0.12], [Math.cos(a) * 0.8, 1.85 + Math.sin(a) * 0.8, 0.12], 0.05, 0.04, { b: 0, up: [0, 0, 1] }); }
    K.pop();
    C.halo(0, ty + 0.92, -1.6, 2.2, 0xc8d8ff, 0.45);
    censer(C, 0, 0.4, -0.68, 0.9, { col: 0xb08a48, n: 10, rise: 3, s: 0.2 });
    for (const s of [-1, 1]) {
      bouquet(C, s * 1.5, ty, -1.7, 2.1, BLOOMS[0], { vase: 0xf0ecf8 });
      candles(C, s * 0.95, ty, -1.3, 3, { col: 0xffc070 });
      offering(C, s * 0.8, 0.4, -0.68);
      C.at(s * 3.0, 0.4, -1.0, 0, () => candelabra(C, 1.6, { metal: 0xb08a48, col: 0xffc070, power: 1.2 }));
      C.at(s * 2.4, y, -2.8, 0, () => vase(C, 1.5, BLOOMS[s > 0 ? 2 : 0], { col: 0xf0ecf8 }));
      for (let i = 0; i < 4; i++) candle(C, s * (1.0 + i * 0.5), 0.2, -0.22, 0.14 + (i % 2) * 0.1, 0.05, { col: 0xffc070 });
    }
    // canopy posts and sacred rope
    for (const s of [-1, 1]) { K.mat(0x7a4a5a, 'wood'); K.cyl(s * 3.9, 0, -1.6, 0.2, 0.17, 5.2, 10); metal(K, GOLD); K.cyl(s * 3.9, 0, -1.6, 0.26, 0.24, 0.5, 10); K.cyl(s * 3.9, 4.6, -1.6, 0.22, 0.22, 0.15, 10); }
    K.mat(0x7a4a5a, 'wood'); K.sweep([[-4.5, 5.45, -1.6], [-3, 5.25, -1.6], [0, 5.2, -1.6], [3, 5.25, -1.6], [4.5, 5.45, -1.6]], [[-0.2, -0.15], [0.2, -0.15], [0.2, 0.15], [-0.2, 0.15]]);
    shimenawa(K, [-3.8, 4.9, -1.4], [3.8, 4.9, -1.4], 0.7, 7);
    C.light(0, 3, 0, 0xffe0c0, 0.9, 10);
  });
  C.A.rect(ax, front - 1.2, 3.8, 1.2);

  // still pools with lotus along both sides
  for (const s of [-1, 1]) {
    const px = s * (x1 - 1.3), pz = (z0 + z1) / 2 - 0.5, len = 7;
    C.at(px, 0, pz, 0, (K) => {
      stone(K, 0xb8b0c8, 0.02);
      for (const e of [-1, 1]) { K.box(e * 1.0, 0.2, 0, 0.25, 0.4, len + 0.25, { b: 0.05 }); K.box(0, 0.2, e * len / 2, 2.25, 0.4, 0.25, { b: 0.05 }); }
      K.mat(0x4a6ab8, 'plain', TFX.water); K.face([[-0.9, 0.3, -len / 2], [0.9, 0.3, -len / 2], [0.9, 0.3, len / 2], [-0.9, 0.3, len / 2]], [0, 1, 0]);
      for (let i = 0, n = LOW ? 4 : 6; i < n; i++) lotus(K, C.r(-0.45, 0.45), 0.31, -len / 2 + 0.7 + ((i + C.r(0, 0.6)) / n) * (len - 1.2), C.r(0.8, 1.3));
      C.light(0, 1.2, 0, 0x90b0ff, 0.8, 6);
    });
    C.A.rect(px, pz, 1.15, len / 2 + 0.15);
    for (const e of [-1, 1]) { C.at(px, 0, pz + e * (len / 2 + 1.1), 0, () => toro(C, 1.15, { col: 0xffd890, stone: 0xc0b8d0, power: 0.9 })); C.A.circ(px, pz + e * (len / 2 + 1.1), 0.45); }
    C.at(s * 3.9, 0, z1 - 0.7, 0, () => andon(C, 1.3, 0xffd8a0, { power: 0.8 })); C.A.circ(s * 3.9, z1 - 0.7, 0.4);
    C.at(s * 5.6, 0, z0 + 1.0, 0, () => vase(C, 1.7, BLOOMS[0], { col: 0xc8c0e8 })); C.A.circ(s * 5.6, z0 + 1.0, 0.5);
  }
  petals(C, 0, (z0 + z1) / 2, 6.5, 120, [0xffffff, 0xffd8ec, 0xe0d8ff]);
  C.motes(0, 3, (z0 + z1) / 2, 7, 2.2, 6, 90, 0xfff0d8, { k: 2, rise: 3, sp: 0.6 });
  for (let i = 0, n = count(14); i < n; i++) C.mote(C.r(-6, 6), C.r(1, 4), C.r(z0 + 2, z1 - 2), 0xffffff, { star: true, s: 0.14 });
  const beam = C.add(column(2.6, 2.0, 10, 0xd8e0ff, 0.16)); beam.position.set(fx, 0, fz);
  C.lightAt(fx, 4, fz + 2, 0xe0d8ff, 0.4, 12);
}
