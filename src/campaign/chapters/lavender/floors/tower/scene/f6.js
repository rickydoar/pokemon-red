import { damp } from '../../../../../../core.js';
import { makeEnv, mixEnv } from '../../../../../../hd/light.js';
import { mul, archPts } from '../../../../../../hd/town/kit.js';
import { RK, rocketCrate } from '../../../../../../hd/cave/props.js';
import { LOW } from '../../../scene/tower/core.js';
import { TFX } from '../../../scene/tower/mat.js';
import { buildShell, buildExits } from '../../../scene/tower/shell.js';
import { graveRow } from '../../../scene/tower/rows.js';
import { cap, duffel, radio, torch, rope, net, cage, openCrate } from '../../../scene/tower/floor3.js';
import { HP, TAU, candles, grave, rubble, shimenawa, crescent, stone, miniBall } from '../../../scene/tower/props.js';
import { column } from '../../../scene/tower/fx.js';
import { sigil } from '../../../scene/tower/sigil.js';
import { F6 as T, calm } from '../plan.js';
import { begin, rows, lamp, prop, edgeDress, fog, wisps, numberFloors, planGate, buildGate, charmWall, votive } from './kit.js';

// 6F: a restless gallery circling a sealed mausoleum. Stones hang in the air until Marowak is at peace.

const GHOST = 0xa088ff, ROSE = 0xe070ff;
const HALL = { H: 6.5, wall: 0x766e90, trim: 0x9a90b4, dado: 0x564e70, glass: 0x9080ff, moon: 0x9898ff, cloth: 0x40286a, band: 0x9a70d0, sigil: TFX.rune, flame: GHOST, rag: 0.6, web: 0.35, broken: 0.6, crackCol: 0xa060ff, nicheCandles: 0.15 };
const CORE = { ...HALL, H: 4.2, wall: 0x5e5678, trim: 0x8a80a8, dado: 0x463e60, web: 0 };

export function build6F(ctx) {
  const C = begin(ctx, T, {
    seed: 91, key: 0.6, flame: GHOST, wisp: 0xb080ff, mist: 0x8a74cc, grime: 0.42, follow: [0.13, 0.11, 0.2],
    floor: { a: 0x706a8a, b: 0x66607e, c: 0x7c7494, path: 0x8a82a0, moss: 0x544e70, inlay: 0x5e5678, scale: 1.5, cracks: 0.3, glow: 0x9060ff, glowK: 0.3 },
  }, { stone: 0x8c84aa, col: 0xb090ff });
  const [x0, z0, x1, z1] = T.hall;
  const feats = [...C.feats, planGate(C, T.spots.gate, T.landing[1], false), { at: [0, T.core[3]], w: 5, build: sealDoor }];
  const onCore = (x, z) => Math.abs(x) < 5.1 && Math.abs(z) < 5.1;
  buildShell(C, (x, z, b) => (onCore(x, z) ? { ...CORE, fill: ['cracked', 'banner'] }
    : { ...HALL, fill: b.len < 4 ? null : x > x1 && z < 0 ? ['sconce', 'plain'] : ['window', 'cracked', charmWall, 'window', 'niches', 'banner', 'cracked'] }), feats);
  buildExits(C); buildGate(C, 0x8c84aa);
  numberFloors(C, '6F', { col: 0xd0b0ff, side: { down: 1, up: 1 } });

  const st = { kinds: ['spire', 'obelisk', 'broken', 'gorinto', 'pillar', 'slab'], cols: [0x9a94b8, 0x8a86a8, 0xa49cb8], kerb: 0x827a9e, bed: 0x544c6c, tilt: 0.15, care: 0.35, dead: true, candle: 0.65, flame: GHOST, incense: 0.15, moss: 0.5, mossCol: 0x4a4a70, rune: 0.35, runeCol: GHOST, ruin: 0.8, every: 4, fill: 0.35, power: 1.3, lamp: 'candelabra' };
  rows(C).forEach((g, i) => graveRow(C, g, { ...st, ...(g[1] > 10 ? { kinds: ['broken', 'boulder', 'jizo', 'slab'] } : {}), phase: i, spine: i < 2 ? 0.6 : 0, gap: 1.8 }));

  mausoleum(C);
  ossuary(C);

  // the keepers' landing
  const [lx0, lz0, lx1, lz1] = T.landing;
  C.inlays.push((g) => g.fillRect(lx0, lz0, lx1 - lx0, lz1 - lz0));
  C.grime.push([22, -10, 7, -1]);
  lamp(C, lx1 - 0.9, lz1 - 0.9, 'toro', { col: 0x70d8e8, stone: 0x9a94b4 }); lamp(C, lx1 - 0.9, lz0 + 0.9, 'toro', { col: 0x70d8e8, stone: 0x9a94b4, power: 0.8 });
  C.paths.push({ pts: [[12.5, -8], [16, -10], [22, -10]], w: 2.2 });

  for (const [x, z] of [[x0 + 1, z0 + 1], [x1 - 1, z1 - 1], [x1 - 1, 1], [-6, z1 - 1], [9, z0 + 1]]) lamp(C, x, z, 'candelabra', { power: 1.3 });
  edgeDress(C, T.hall, { ...st, kinds: ['broken', 'boulder', 'spire', 'jizo'] }, { skip: [[-14.5, 13, 3], [-1.5, -13, 3]] });

  // traces of Team Rocket's passage
  C.use(C.F, (K) => {
    cap(K, 10, 5, 0.6); cap(K, 9, -10.5, 2.2); radio(C, K, 13.5, 4, 1.2); torch(C, K, 10.5, 1, 2.6); rope(K, 7.5, -1); net(K, -3, 8.8, 1.4);
    duffel(K, x1 - 0.7, -3.5, 1.5);
    for (let i = 0; i < 6; i++) miniBall(K, C.r(7, 14), 0.1, C.r(-2, 12), 0.1, C.r(0, 6), i % 2 ? 0x3a3a48 : RK.red);
    for (let i = 0; i < 14; i++) { K.mat(0xb8b0a0, 'plain'); const x = C.r(-6, 8), z = C.r(-12, -6), a = C.r(0, 3); K.rbox(x, 0.012, z, 0.12, 0.01, 0.34, 0, a, 0, { b: 0 }); K.mat(0xc03040); K.rbox(x, 0.02, z, 0.03, 0.01, 0.22, 0, a, 0, { b: 0 }); }
  });
  for (let i = 0; i < 16; i++) { const x = C.r(x0 + 1, x1 - 1), z = C.r(z0 + 1, z1 - 1); if (!onCore(x, z)) { rubble(C, x, z, 0.9, 5, st.kerb, 0.2); C.grime.push([x, z, 3.5, 0.5]); } }

  for (const r of T.rooms.slice(0, 4)) fog(C, r, r[2] - r[0] > 20 ? 16 : 7, 0.34, undefined, { d: 3.5 });
  wisps(C, [[-10, 8], [-3, 7.5], [9, 3], [12, -6], [6, -9], [-7, -7], [-13, -6], [9, 11]], [GHOST, 0x8090ff, ROSE]);
  C.motes(0, 2.5, 0, 14, 1.8, 13, 130, 0xc0a0ff, { k: 2 });
  C.finish();
}

function sealDoor(C, K, w, H, S) {
  K.mat(0x2a2440, 'stone'); K.extrude(archPts(2.8, 3.5, 1.3, 10), 0, 0.08, { b: 0.03, back: false });
  K.mat(S.trim, 'stone'); K.tube(archPts(3.0, 3.6, 1.4, 10).slice(1).concat([[-1.5, 0]]).map(([a, b]) => [a, b, 0.14]), 0.18, 6);
  K.mat(0x14101e, 'plain', TFX.dark); K.box(0, 1.7, 0.09, 0.05, 3.4, 0.02, { b: 0 });
  K.mat(GHOST, 'plain', TFX.rune); K.torus(0, 1.8, 0.12, 0.95, 0.05, 28, 4); K.torus(0, 1.8, 0.12, 0.7, 0.03, 24, 4);
  crescent(K, -0.08, 1.8, 0.1, 0.45, ROSE, TFX.rune);
  for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; K.phase = i / 8; K.mat(GHOST, 'plain', TFX.rune); K.rbox(Math.cos(a) * 1.15, 1.8 + Math.sin(a) * 1.15, 0.11, 0.08, 0.2, 0.02, 0, 0, a, { b: 0 }); }
  K.phase = 0;
  shimenawa(K, [-1.9, 3.0, 0.4], [1.9, 3.0, 0.4], 0.45, 5);
  C.halo(0, 1.8, 0.8, 3, GHOST, 0.3); C.light(0, 2, 1.8, 0x9888ff, 1.3, 8);
}

function mausoleum(C) {
  // a stepped roof and spire rising out of the walled core
  C.at(0, 0, 0, 0, (K) => {
    K.mat(0x4a4464, 'masonry'); K.box(0, 1.0, 0, 8.6, 6, 8.6, { b: 0 });
    for (let i = 0; i < 4; i++) {
      const w = 8.8 - i * 2.0, y = 4.0 + i * 0.55;
      stone(K, mul(0x7a7298, 0.9 + i * 0.07), 0.03); K.box(0, y + 0.28, 0, w, 0.56, w, { b: 0.06 });
      K.mat(GHOST, 'plain', TFX.rune); K.box(0, y + 0.3, 0, w + 0.03, 0.06, w + 0.03, { b: 0 });
    }
    K.push(0, 6.2, 0, Math.PI / 4); stone(K, 0x9a90b8); K.lathe(0, 0, 0, [[1.3, 0], [0.7, 2.6], [0, 4.2]], 4, { crease: 2 }); K.pop();
    for (const a of [-1, 1]) for (const b of [-1, 1]) { K.push(a * 3.8, 4.5, b * 3.8, Math.PI / 4); stone(K, 0x8a80a8); K.lathe(0, 0, 0, [[0.45, 0], [0.3, 1.2], [0, 1.8]], 4, { crease: 2 }); K.pop(); C.flame(a * 3.8, 6.3, b * 3.8, 0.2, GHOST, 2.2); }
  });
  C.halo(0, 10.4, 0, 3.5, GHOST, 0.3);
  for (const s of [-1, 1]) lamp(C, s * 3.4, 5.8, 'toro', { stone: 0x8a84a8, s: 1.15 });
  C.inlays.push((g) => g.fillRect(-7.5, -7.5, 15, 15));

  // stones adrift around the mausoleum; they settle once the tower is calm
  const floaters = [];
  const spots = [[-7, -2], [-7.5, 1.5], [-2.5, -7], [3, -7.2], [7.5, 0], [8, 4], [-5.5, 6.5], [6, 6.8], [11, -11], [-13, 6.5], [0, 0], [2.5, 2], [-2.5, -1.5]];
  spots.forEach(([x, z], i) => {
    if (LOW && i % 2) return;
    const high = Math.abs(x) < 5 && Math.abs(z) < 5, y = high ? 8 + i * 0.2 : 3.2 + (i % 3) * 0.5, s = 0.5 + (i % 4) * 0.15;
    const m = C.mover(x, y, z, (K) => {
      if (i % 3 === 0) { stone(K, 0x9a94b8); K.push(0, -0.6 * s * 1.4, 0, 0, 0, 0, s * 1.3); K.extrude(archPts(0.7, 1.0, 0.3, 6), -0.12, 0.12, { b: 0.04 }); K.mat(GHOST, 'plain', TFX.rune); K.box(0, 0.5, 0.13, 0.08, 0.5, 0.02, { b: 0 }); K.box(0, 0.5, -0.13, 0.08, 0.5, 0.02, { b: 0 }); K.pop(); }
      else for (let k = 0; k < 3; k++) { stone(K, 0x8a84a8, 0.15); K.ball(Math.cos(k * 2.1) * 0.5 * (k ? 1 : 0), k * 0.25 - 0.2, Math.sin(k * 2.1) * 0.5 * (k ? 1 : 0), s * (k ? 0.35 : 0.6), s * (k ? 0.3 : 0.5), s * (k ? 0.35 : 0.55), 6, 4, { wob: 0.3 }); }
    });
    m.castShadow = false;
    floaters.push({ m, x, y, z, i, high });
  });
  const S = C.add(sigil(2.0, 0x9040ff, 0xe0c0ff, 1)); S.position.set(0, 0.04, 7.6);
  const col = C.add(column(3.5, 1.5, 9, GHOST, 0.2)); col.position.set(0, 5, 0);

  const grim = makeEnv(C.D.env), peace = makeEnv(C.D.tower?.peace || C.D.env);
  let k = 0;
  C.ups.push((dt, t) => {
    const want = calm() ? 1 : 0;
    k = C.snap ? want : damp(k, want, 1.5, dt);
    mixEnv(C.A.light.env, grim, peace, k);
    const mood = C.U.uTwMood.value; mood.x = 1 - k * 0.7; mood.z = 1 - k * 0.55; mood.y = 1 + k * 0.2;
    S.userData.u.uK.value = 0.7 - k * 0.6; S.userData.spin(dt * (1 - k));
    col.userData.k.value = 0.22 * (1 - k); col.visible = k < 0.98;
    for (const f of floaters) {
      const bob = Math.sin(t * 0.9 + f.i * 1.7) * 0.3;
      f.m.position.set(f.x + Math.sin(t * 0.3 + f.i) * 0.4 * (1 - k), (f.y + bob) * (1 - k) + (f.high ? 6 : 0.15) * k, f.z);
      f.m.rotation.set(Math.sin(t * 0.5 + f.i) * 0.3 * (1 - k), t * 0.25 * (1 - k) + f.i, Math.cos(t * 0.4 + f.i) * 0.3 * (1 - k));
      f.m.visible = k < 0.95;
      f.m.scale.setScalar(Math.max(0.01, 1 - Math.max(0, k - 0.6) * 2.5));
    }
  });
}

function ossuary(C) {
  const z0 = T.ossuary[1], x1 = T.ossuary[2], z1 = T.ossuary[3];
  C.at(21.5, 0, z0 + 0.8, 0, () => votive(C, 3, { stone: 0x827a9e, out: 0.5 })); C.A.rect(21.5, z0 + 0.8, 1.5, 0.65);
  prop(C, x1 - 1.1, 9, -HP, 0.85, (K) => cage(C, K));
  prop(C, 20, z1 - 1.1, 0.2, 0.8, (K) => { rocketCrate(K, 1.1); K.at(0.05, 1.1, 0, 0.5, () => rocketCrate(K, 0.7)); });
  prop(C, 22, z1 - 1.0, Math.PI + 0.2, 0.75, (K) => openCrate(C, K));
    C.use(C.F, (K) => { rope(K, 23, 8); net(K, 21, 10.5, 0.7); duffel(K, x1 - 0.7, z1 - 0.8, 0.8); torch(C, K, 24, 7, -1.2); });
  candles(C, x1 - 0.6, 0, 11.5, 4, { s: 1.4, power: 1.2, reach: 6 });
  C.lightAt(23, 3, 9, 0xff7060, 0.7, 7); C.lightAt(24, 2.5, 11, GHOST, 1.0, 7);
  fog(C, T.ossuary, 6, 0.3); C.wisp(23, 2, 9, ROSE, { rx: 2.5, rz: 2 });
}
