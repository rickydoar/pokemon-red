import { roundRect, curve, sag } from '../../../../../hd/town/kit.js';
import { ART } from '../../../../../hd/rooms/cozy/art.js';
import * as sci from '../../../../../hd/rooms/cozy/science.js';
import { barrel, bench } from '../../../../../hd/town/props.js';
import { ROOMS, AT } from '../../layout/ssanne.js';
import { F, C, HP, PI, many, brass, metal, wood, paint, cloth, rslab, pat, flat } from './kit.js';
import { SEA_Y, BOW, STERN, outline, walls } from './plan.js';
import { runner } from './shell.js';
import { PAINT } from './art.js';
import { onWall, byWall } from './rooms.js';
import * as P from './props.js';

const { f, sea, FLOWERS } = P;
const at = (K, x, z, ry, fn, y = 0) => { K.push(x, y, z, ry); fn(K); K.pop(); };

/** Rails along the open edges of a deck room, except where `skip` says otherwise. */
function edgeRails(K, id, skip) {
  for (const r of walls(ROOMS[id].r)) {
    if (skip(r)) continue;
    const o = 0.12, a = [r.x + r.nx * o, r.z + r.nz * o], b = [a[0] + r.dx * r.len, a[1] + r.dz * r.len];
    P.rail(K, [a, b]);
  }
}

// ================================================================ gangway
export const PIER = { x0: -16, x1: 16, z0: STERN + 9, z1: STERN + 17, y: -1.6 };
export function gangway(B) {
  const K = B.K, hw = 2.6;
  // boarding walk across the stern
  K.mat(0xd8b088, 'plain', F.planks); pat(K, -hw, 34, hw, STERN, 0.004, (x, z) => [z, x]);
  runner(K, -1.5, 34, 1.5, 38.6);
  K.mat(C.carpet, 'cloth'); K.box(0, 0.012, 39.8, 3.4, 0.024, 2.0, { b: 0.008 });
  B.flat('ashore', PAINT.ashore, 0, 0.03, 39.8, 3.3, 1.9, { px: 384 });
  runner(K, -1.5, 41, 1.5, STERN);
  for (const s of [-1, 1]) {
    P.rail(K, [[s * hw, 34.5], [s * hw, STERN]], { h: 1.1 });
    // canvas dodger along the walk
    cloth(K, C.navy); K.box(s * (hw + 0.06), 0.6, (35 + STERN) / 2, 0.03, 0.7, STERN - 35.4, { b: 0 });
    cloth(K, C.linen); K.box(s * (hw + 0.08), 0.62, (35 + STERN) / 2, 0.02, 0.1, STERN - 35.4, { b: 0 });
    for (const z of [34.8, 41.2, STERN - 0.2]) {
      paint(K, C.white); K.box(s * (hw + 0.15), 0.7, z, 0.36, 1.4, 0.36, { b: 0.05, ao: 0.2 });
      brass(K); K.box(s * (hw + 0.15), 1.42, z, 0.44, 0.08, 0.44, { b: 0.02 });
      P.globeLamp(K, s * (hw + 0.15), 1.46, z, 0.2);
      B.glow(s * (hw + 0.15), 1.75, z, 0xffc070, 0.8, 0.25);
    }
    P.flagPole(B, s * (hw + 0.9), 0, 41.2, 3.4, s < 0 ? C.red : C.navy, { stripes: [C.red, C.linen, C.navy], ry: s < 0 ? PI + 0.3 : -0.3 });
    at(K, s * (hw + 1.0), 36.2, 0, (K) => P.planterBox(K, 1.0, 1.0, FLOWERS[s < 0 ? 0 : 1]));
  }
  B.flat('welcome', PAINT.welcome, 0, 0.03, 35.2, 3.6, 1.1, { px: 512 });
  // ramp down to the pier
  const z0 = STERN, z1 = PIER.z0, dy = PIER.y, len = Math.hypot(z1 - z0, dy), ang = Math.atan2(-dy, z1 - z0);
  K.push(0, 0, z0, 0, ang);
  wood(K, 0xd8b088); K.box(0, -0.1, len / 2, hw * 2, 0.2, len + 0.2, { b: 0.02 });
  K.mat(C.carpet, 'plain', F.runner); K.phase = 1.5; pat(K, -1.5, 0, 1.5, len, 0.012);
  K.phase = 0;
  paint(K, C.white); for (const s of [-1, 1]) K.box(s * hw, -0.1, len / 2, 0.15, 0.4, len, { b: 0.02 });
  K.pop();
  for (const s of [-1, 1]) {
    wood(K, C.teak); K.beam([s * hw, 1.05, z0], [s * hw, dy + 1.05, z1], 0.12, 0.08);
    paint(K, C.white); K.rod([s * hw, 0.55, z0], [s * hw, dy + 0.55, z1], 0.03, 0.03, 5);
    for (let i = 0; i <= 6; i++) { const t = i / 6; K.cyl(s * hw, dy * t, z0 + (z1 - z0) * t, 0.04, 0.04, 1.05, 6); }
  }
  // pier
  const { x0, x1, y } = PIER, pz = (PIER.z0 + PIER.z1) / 2;
  K.mat(0xa88868, 'plain', F.deck); pat(K, x0, PIER.z0, x1, PIER.z1 + 30, y, (x, z) => [z, x]);
  wood(K, 0x6a4a34); K.box(0, y - 0.25, pz + 15, x1 - x0, 0.48, PIER.z1 - PIER.z0 + 30, { b: 0, skip: 'Y' });
  for (let x = x0 + 0.5; x <= x1; x += 4.4) { wood(K, 0x5a4030); K.cyl(x, SEA_Y - 1, PIER.z0 + 0.1, 0.25, 0.25, y - SEA_Y + 1.6, 8); }
  for (const s of [-1, 1]) {
    at(K, s * 8, PIER.z0 + 0.8, 0, (K) => P.bollard(K), y);
    K.mat(C.rope, 'rope'); K.tube(sag([s * 8, y + 0.4, PIER.z0 + 0.8], [s * 12, 0.6, STERN - 0.3], 1.0, 10), 0.05, 4);
    P.cargo(K, s * 11, y, pz, 1.4, 1.2, 1.4, 0xc08a55, 0.2, C.red); P.cargo(K, s * 12.6, y, pz + 0.4, 1.2, 1.0, 1.2, 0xa8744a, -0.1); P.cargo(K, s * 11, y + 1.2, pz, 1.0, 0.9, 1.0, 0xc89a60, 0.5);
    at(K, s * 6, pz + 1.5, 0, (K) => P.luggage(K), y);
  }
}

// ================================================================ promenade
/** The promenade is built in two halves, split at z = 6, so that each can be culled alone. */
export function promenade(B, fore) {
  const K = B.K, id = 'promenade', cut = 6, z0 = fore ? -24 : cut, z1 = fore ? cut : 31;
  const mine = (z) => (z < cut) === fore;
  for (const r of walls(ROOMS[id].r)) {
    const za = r.z, zb = r.z + r.dz * r.len;
    if (!r.dz) { if (mine(r.z)) P.rail(K, [[r.x, r.z + r.nz * 0.12], [r.x + r.dx * r.len, r.z + r.nz * 0.12]]); continue; }
    const lo = Math.max(z0, Math.min(za, zb)), hi = Math.min(z1, Math.max(za, zb));
    if (hi <= lo) continue;
    if (r.side === 'e') { P.rail(K, [[r.x + 0.12, lo], [r.x + 0.12, hi]]); continue; }
    // inboard side: white bulkhead of the superstructure
    const len = hi - lo;
    K.push(r.x, 0, hi, r.ry);
    paint(K, C.white); K.box(len / 2, 0.65, -0.8, len, 1.3, 1.6, { b: 0, ao: 0.2, skip: 'y' });
    paint(K, C.navy); K.box(len / 2, 0.12, 0.01, len, 0.24, 0.04, { b: 0 });
    wood(K, C.teak); K.box(len / 2, 1.34, -0.1, len, 0.1, 0.4, { b: 0 });
    K.mat(0x7f9a94, 'plain'); flat(K, 0, -1.6, len, -0.3, 1.31);
    brass(K); K.rod([lo === Math.min(za, zb) ? len - 0.2 : len, 0.95, 0.12], [hi === Math.max(za, zb) ? 0.2 : 0, 0.95, 0.12], 0.025, 0.025, 5);
    for (let x = 1.5, i = 0; x < r.len - 1; x += 3, i++) {
      const z = r.z - x, t = hi - z;
      if (z < lo || z >= hi) continue;
      if (i % 3 === 1) P.lifeRing(K, t, 0.72, 0.2, 0.3);
      else { brass(K); K.box(t, 0.62, 0.03, 1.0, 0.5, 0.06, { b: 0.02 }); K.mat(0x5a88c0, 'plain', F.glass); K.box(t, 0.62, 0.065, 0.88, 0.38, 0.01, { b: 0 }); }
    }
    K.pop();
  }
  // darker margin boards
  K.mat(0x8a5a38, 'plain', F.deck); pat(K, 20.5, z0, 21, z1, 0.004); pat(K, 16, z0, 16.4, z1, 0.004);
  // benches and planters against the bulkhead
  for (const z of [-14, -3, 14, 22].filter(mine)) B.put(16.55, z, HP, 2.0, 0.6, (K) => bench(K, C.teakL));
  for (const [z, i] of [[-17, 0], [-6, 3], [11.2, 1], [19, 0]]) if (mine(z)) B.put(16.45, z, HP, 1.8, 0.55, (K) => P.planterBox(K, 1.8, 0.55, FLOWERS[i]));
  for (const z of [-10, 2, 17].filter(mine)) B.put(16.6, z, HP, 1.9, 0.75, (K) => { K.push(0, 0, 0, HP); P.lounger(K, z > 10 ? C.red : C.navy); K.pop(); });
  // shuffleboard
  if (fore) {
    B.flat('shuffle', PAINT.shuffle, 18.8, 0.012, -9, 2.2, 3.2, { px: 256 });
    for (const [x, z, c] of [[18.7, -9.6, C.red], [19.2, -8.6, C.ink], [18.5, -8.2, C.red], [19.0, -5.5, C.ink]]) { K.mat(c, 'plain', F.gloss); K.cyl(x, 0.01, z, 0.16, 0.16, 0.06, 12); }
  }
  // viewers and life rings on the sea rail
  for (const z of [-20, 4, 24].filter(mine)) B.round(20.6, z, 0.25, (K) => P.viewer(K), { ry: HP });
  for (const z of [-12, -2, 12, 20].filter(mine)) at(K, 21.0, z, -HP, (K) => P.lifeRing(K, 0, 0.7, 0, 0.3));
  // lamp posts along the rail
  for (let z = -23.5; z <= 31; z += 9) {
    if (!mine(z)) continue;
    paint(K, C.white); K.cyl(21.15, 0, z, 0.06, 0.05, 2.3, 6); P.globeLamp(K, 21.15, 2.3, z, 0.16);
    if (z + 9 <= 31) P.festoon(B, [21.15, 2.25, z], [21.15, 2.25, z + 9], 0.5, [0xffd890], 0.9);
  }
  if (!fore) B.put(18.5, 30.5, PI, 2.4, 0.6, (K) => P.planterBox(K, 2.4, 0.6, FLOWERS[3]));
}

// ================================================================ sun deck
export function sunDeck(B) {
  const K = B.K, id = 'deck';
  edgeRails(K, id, (r) => r.side === 's');
  edgeRails(K, 'bow', (r) => r.side === 's');
  // margin boards and a compass inlay where the rival waits
  K.mat(0x8a5a38, 'plain', F.deck);
  pat(K, -15, -54, -14.5, -30, 0.004); pat(K, 14.5, -54, 15, -30, 0.004);
  pat(K, -14.5, -54, -8, -53.5, 0.004); pat(K, 8, -54, 14.5, -53.5, 0.004);
  const [rx, rz] = AT.rival;
  brass(K); K.cyl(rx, 0, rz + 1.5, 3.1, 3.1, 0.02, 56, { b: 0.01 });
  B.flat('inlay', PAINT.inlay, rx, 0.026, rz + 1.5, 6.0, 6.0, { round: true, px: 768 });
  // pale inlaid walkway down the middle
  K.mat(0xe0b888, 'plain', F.deck); pat(K, -2.6, -53, 2.6, -30, 0.004, (x, z) => [x, z]);
  K.mat(0x7a4a30, 'plain', F.deck); for (const s of [-1, 1]) { pat(K, s * 2.7 - 0.1, -53, s * 2.7 + 0.1, -30, 0.006); pat(K, s * 3.05 - 0.04, -53, s * 3.05 + 0.04, -30, 0.006); }
  K.mat(0x7a4a30, 'wood');
  for (const z of [-36, -44]) { K.cyl(0, 0, z, 1.5, 1.5, 0.01, 32, { b: 0 }); K.mat(0xe0b888, 'plain', F.deck); K.face(Array.from({ length: 32 }, (_, i) => [Math.cos((i / 32) * 6.2832) * 1.35, 0.014, z + Math.sin((i / 32) * 6.2832) * 1.35]), [0, 1, 0]); K.push(0, 0.02, z, 0, -HP, 0, [0.9, 0.9, 0.1]); P.anchorMark(K, 0, 0, 0, 1, 0x7a4a30, 0); K.pop(); K.mat(0x7a4a30, 'wood'); }

  // inlaid bands break up the open boards
  K.mat(0xa06c44, 'plain', F.deck);
  for (const z of [-40, -48]) for (const s of [-1, 1]) { const a = s * 3.2, b = s * 14.5; pat(K, Math.min(a, b), z - 0.1, Math.max(a, b), z + 0.1, 0.005, (x, zz) => [zz, x]); }
  for (const s of [-1, 1]) pat(K, s * 11.6 - 0.06, -53.5, s * 11.6 + 0.06, -30, 0.006);
  // pool in the southwest corner
  const px = -11.2, pz = -36.2, pw = 5.6, pd = 8.4;
  paint(K, C.white); rslab(K, px, pz, pw + 1.2, pd + 1.2, 1.4, 0, 0.32, { b: 0.06 });
  K.mat(0x3a8ad0, 'plain', F.enamel); rslab(K, px, pz, pw + 0.3, pd + 0.3, 0.95, 0.3, 0.335, { b: 0 });
  K.mat(0xffffff, 'plain', F.pool); K.phase = pd / 2 - 1.2;
  const pts = roundRect(pw, pd, 0.8, 5), c0 = K.rawUV(K.v(px, 0.345, pz, 0, 1, 0), 0, 0), ids = pts.map(([x, z]) => K.rawUV(K.v(px + x, 0.345, pz + z, 0, 1, 0), x, z));
  for (let i = 0; i < ids.length; i++) K.otri(c0, ids[i], ids[(i + 1) % ids.length]);
  K.phase = 0;
  B.A.rect(px - 0.5, pz + 0.8, pw / 2 + 1.1, pd / 2 + 1.4);
  B.blobs.add(px, pz, pw / 2 + 0.6, pd / 2 + 0.6, 0, 0.25, 0.02);
  metal(K, 0xd8e0e8);
  for (const d of [-0.3, 0.3]) K.tube(curve([[px + pw / 2 + 0.45, 0.3, pz + 2 + d], [px + pw / 2 + 0.45, 1.0, pz + 2 + d], [px + pw / 2 + 0.1, 1.15, pz + 2 + d], [px + pw / 2 - 0.2, 0.9, pz + 2 + d], [px + pw / 2 - 0.2, 0.34, pz + 2 + d]], 10), 0.03, 6);
  // diving board
  paint(K, C.white); K.box(px, 0.45, pz - pd / 2 - 0.3, 0.7, 0.3, 0.6, { b: 0.04 });
  paint(K, C.gold); K.box(px, 0.64, pz - pd / 2 + 0.5, 0.55, 0.07, 2.2, { b: 0.02 });
  B.mover(px - 0.8, 0.45, pz + 1.2, (k) => P.floatRing(k, 0, 0, 0, 0xff6a8a, 0.55), (m, t) => { m.position.set(px - 0.8 + Math.sin(t * 0.3) * 0.6, 0.45 + Math.sin(t * 2) * 0.03, pz + 1.2 + Math.cos(t * 0.25) * 0.8); m.rotation.y = t * 0.2; });
  B.mover(px + 1.2, 0.45, pz - 1.2, (k) => {
    P.floatRing(k, 0, 0, 0, 0xffd040, 0.5);
    k.mat(0xffd040, 'plain', F.gloss); k.tube(curve([[0, 0.05, 0.5], [0, 0.5, 0.62], [0, 0.75, 0.55]], 6), 0.13, 8); k.ball(0, 0.85, 0.58, 0.22, 0.2, 0.22, 10, 8);
    k.mat(0xff8a20, 'plain', F.gloss); k.ball(0, 0.8, 0.82, 0.12, 0.05, 0.12, 8, 5);
    k.mat(C.ink, 'plain'); for (const s of [-1, 1]) k.ball(s * 0.1, 0.92, 0.76, 0.03, 0.04, 0.02, 5, 3);
  }, (m, t) => { m.position.set(px + 1.1 + Math.cos(t * 0.22) * 0.5, 0.45 + Math.sin(t * 1.7) * 0.03, pz - 1.0 + Math.sin(t * 0.3) * 0.7); m.rotation.y = Math.sin(t * 0.3) * 1.5; });
  B.many(4, 10, px, 0.4, pz, 0xc0f0ff, 0.1, { a: 0.2, b: 2.5, k: 1.5 });
  // towel rack and lifeguard post by the pool
  B.put(-6.6, -30.6, PI, 1.4, 0.6, (K) => { wood(K, C.teak); K.box(0, 0.4, 0, 1.4, 0.8, 0.6, { b: 0.03, ao: 0.2 }); for (let i = 0; i < 3; i++) for (let j = 0; j < 3 - (i % 2); j++) { cloth(K, [C.linen, 0x5ab0e0, C.coral][(i + j) % 3]); K.box(-0.45 + i * 0.45, 0.86 + j * 0.11, 0, 0.4, 0.1, 0.45, { b: 0.04 }); } });
  B.round(-14.4, -41.8, 0.3, (K) => { paint(K, C.white); K.box(0, 0.7, 0, 0.12, 1.4, 0.12); K.push(0, 0, 0.12); P.lifeRing(K, 0, 1.05, 0, 0.3); K.pop(); });
  P.beachBall(K, -7.2, 0, -32.0, 0.32);

  // loungers and parasols
  const pair = (x, z, ry, c1, c2, um) => {
    const cx = Math.cos(ry), sz = -Math.sin(ry), fx = Math.sin(ry), fz = Math.cos(ry);
    for (const s of [-1, 1]) B.put(x + cx * s * 0.62, z + sz * s * 0.62, ry, 0.8, 2.0, (K) => P.lounger(K, s < 0 ? c1 : c2, s < 0 ? C.gold : 0xff9ab0), { solid: false });
    B.A.rect(x, z, 1.05, 1.05, ry);
    B.at(x - fx * 1.0, 0, z - fz * 1.0, 0, () => P.parasol(B, um, 1.35, 2.7, 0.05));
  };
  const row = (x, z, ry, n, cols) => {
    const cx = Math.cos(ry), sz = -Math.sin(ry);
    for (let i = 0; i < n; i++) { const o = (i - (n - 1) / 2) * 1.15; B.put(x + cx * o, z + sz * o, ry, 0.8, 2.0, (K) => P.lounger(K, cols[i % cols.length], i % 2 ? C.linen : null), { solid: false }); }
    B.A.rect(x, z, (n * 1.15) / 2, 1.05, ry);
  };
  pair(13.5, -42.6, -HP, C.navy, C.navy, C.red);
  row(13.7, -45.8, -HP, 3, [C.teal, C.coral, C.gold]);
  pair(13.5, -49.0, -HP, C.red, C.teal, C.navy);
  pair(-13.5, -44.2, HP, C.teal, C.coral, 0xf0a030);
  row(-13.7, -47.4, HP, 3, [C.navy, C.red, C.navy]);
  pair(10.0, -52.6, 0, C.navy, C.coral, C.teal);
  pair(-9.9, -52.6, 0, C.coral, C.navy, C.red);
  pair(12.6, -37.6, -HP, C.coral, C.teal, 0xf0a030);
  // flat inlaid medallions either side of the walkway
  for (const [x, z] of [[-9.6, -43.2], [9.6, -43.2]]) {
    K.mat(0x7a4a30, 'wood'); K.cyl(x, 0, z, 1.7, 1.7, 0.008, 32, { b: 0 });
    K.mat(0xdcb080, 'plain', F.deck); K.face(Array.from({ length: 32 }, (_, i) => [x + Math.cos((i / 32) * 6.2832) * 1.55, 0.011, z + Math.sin((i / 32) * 6.2832) * 1.55]), [0, 1, 0]);
    K.mat(0x9a6440, 'wood');
    for (let i = 0; i < 8; i++) { const a = i * 0.7854, L = i % 2 ? 0.9 : 1.45, p = (t, r) => [x + Math.cos(t) * r, 0.014, z + Math.sin(t) * r]; K.face([[x, 0.014, z], p(a - 0.5, 0.35), p(a, L), p(a + 0.5, 0.35)], [0, 1, 0]); }
  }
  for (const [x, z] of [[12.0, -53.2], [-7.9, -53.3], [-12.0, -42.4]]) B.round(x, z, 0.3, (K) => { paint(K, C.white); K.cyl(0, 0, 0, 0.05, 0.05, 0.55, 6); K.cyl(0, 0.55, 0, 0.32, 0.32, 0.04, 14); P.glassOf(K, 0.1, 0.59, 0, 0xf08a30); P.glassOf(K, -0.12, 0.59, 0.08, 0xe8406a); });
  // sun mats and painted games on the open boards
  for (const [x, z, c, r] of [[-5.6, -34.5, C.coral, 0.2], [-5.8, -38.5, C.teal, -0.15], [6.8, -44.5, C.gold, 0.1], [7.4, -48.4, 0x8a6ad0, -0.2], [10.2, -47.6, C.blue, 0.25], [-10.4, -47.4, 0x3aa88a, -0.2], [-8.8, -47.8, C.gold, 0.1]]) {
    K.push(x, 0, z, r); K.mat(c, 'cloth', F.stripe); pat(K, -0.5, -1.0, 0.5, 1.0, 0.012, (a, b) => [b * 2.5, a]);
    cloth(K, C.linen); K.rod([-0.35, 0.1, -0.75], [0.35, 0.1, -0.75], 0.1, 0.1, 8, { bottom: true }); K.pop();
  }
  B.flat('shuffle', PAINT.shuffle, 5.6, 0.012, -34.2, 2.0, 3.0, { px: 256 });
  for (const [x, z, c] of [[5.5, -34.6, C.red], [5.9, -33.8, C.ink], [5.3, -33.4, C.red]]) { K.mat(c, 'plain', F.gloss); K.cyl(x, 0.01, z, 0.15, 0.15, 0.05, 12); }

  // juice bar in the southeast corner
  B.put(11.5, -31.0, PI, 5.0, 1.4, (K) => {
    wood(K, C.teak); K.box(0, 0.52, 0.2, 5.0, 1.04, 0.8, { b: 0.04, ao: 0.2 });
    for (let i = 0; i < 10; i++) { paint(K, i % 2 ? C.white : C.teal); K.box(-2.25 + i * 0.5, 0.55, 0.61, 0.5, 0.8, 0.03, { b: 0 }); }
    wood(K, C.teakL); K.box(0, 1.08, 0.25, 5.2, 0.08, 1.0, { b: 0.03 });
    for (const s of [-1, 1]) { wood(K, C.teakD); K.cyl(s * 2.4, 0, -0.5, 0.07, 0.07, 2.7, 6); }
    f.fruitBowl(K, -1.5, 1.12, 0.2); f.fruitBowl(K, 1.6, 1.12, 0.1);
    for (let i = 0; i < 5; i++) P.glassOf(K, -0.8 + i * 0.4, 1.12, 0.4, [0xf08a30, 0xe8406a, 0x80d060, 0xf8d040, 0x60c0f0][i]);
    for (let i = 0; i < 3; i++) { K.mat([0xf8a030, 0xf06a80, 0xf8e060][i], 'plain', F.gloss); K.cyl(-0.6 + i * 0.6, 1.12, -0.05, 0.16, 0.16, 0.4, 12); metal(K); K.cyl(-0.6 + i * 0.6, 1.52, -0.05, 0.17, 0.12, 0.06, 12); }
  });
  B.A.rect(11.5, -30.6, 2.5, 0.6);
  // striped awning over the bar
  const W = B.C;
  for (let i = 0; i < 10; i++) {
    W.mat(i % 2 ? C.linen : C.teal, 'cloth', F.cloth);
    const x0 = 8.8 + i * 0.54;
    W.swayFn = (x, y, z) => Math.max(0, -30 - z) * 0.03;
    W.grid(1, 3, (u, v) => [x0 + u * 0.54, 2.75 - v * 0.4 - Math.sin(v * PI) * 0.05, -29.9 - v * 2.3], { n: () => [0, 1, 0] });
    W.grid(2, 1, (u, v) => [x0 + u * 0.54, 2.35 - v * (0.15 + Math.sin(u * PI) * 0.1), -32.2], { n: () => [0, 0.5, 1] });
    W.swayFn = null;
  }
  for (let i = 0; i < 4; i++) B.round(9.8 + i * 1.15, -32.4, 0.22, (K) => P.barStool(K, i % 2 ? C.coral : C.gold));
  for (const [x, z] of [[14.3, -34.5], [14.3, -40.5], [-4.2, -30.7], [4.2, -30.7]]) B.round(x, z, 0.4, (K) => P.palm(K, 1.05, C.white));
  B.put(14.5, -37.5, -HP, 3.6, 0.6, (K) => P.planterBox(K, 3.6, 0.6, FLOWERS[1]));
  B.put(6.6, -30.5, PI, 2.4, 0.6, (K) => P.planterBox(K, 2.4, 0.6, FLOWERS[0]));
  B.round(14.4, -53.3, 0.38, (K) => barrel(K, 1));

  // bunting strung between masts along both sides and across the deck
  const masts = [[-15.3, -30.5], [-15.3, -42], [-15.3, -54.3], [15.3, -54.3], [15.3, -42], [15.3, -30.5]];
  for (const [x, z] of masts) P.flagPole(B, x, 0, z, 4.6, x < 0 ? C.red : C.blue, { pennant: true, w: 1.4, fh: 0.5, ry: -0.4 });
  for (let i = 0; i < masts.length - 1; i++) { if (i === 2) continue; const [a, b] = masts[i], [c, d] = masts[i + 1]; P.bunting(B, [a, 4.0, b], [c, 4.0, d], 0.9, undefined, 0.5); }
  for (const s of [-1, 1]) {
    P.flagPole(B, s * 9.3, 0, -60.3, 4.2, C.gold, { pennant: true, w: 1.2, fh: 0.45, ry: -0.4 });
    P.bunting(B, [s * 15.3, 4.0, -54.3], [s * 9.3, 3.7, -60.3], 0.5, undefined, 0.45);
    P.bunting(B, [s * 9.3, 3.7, -60.3], [s * 7.3, 2.6, -61.6], 0.2, undefined, 0.4);
    P.bunting(B, [s * 15.3, 4.0, -42], [s * 5.5, 3.6, -30.2], 0.8, undefined, 0.45);
    paint(K, C.white); K.cyl(s * 5.5, 0, -29.9, 0.07, 0.05, 3.7, 6); brass(K); K.ball(s * 5.5, 3.75, -29.9, 0.1, 0.1, 0.1, 8, 6);
    paint(K, C.white); K.cyl(s * 7.3, 0, -61.6, 0.07, 0.05, 2.7, 6);
  }

  P.bunting(B, [-15.3, 4.0, -42], [15.3, 4.0, -42], 1.0, undefined, 0.5);

  // bow: capstans, bollards and the lookout's telescope
  for (const s of [-1, 1]) {
    B.round(s * 7.6, -58.8, 0.55, (K) => P.capstan(K));
    B.put(s * 8.5, -56.0, HP, 1.1, 0.5, (K) => P.bollard(K));
    P.coil(K, s * 5.6, 0, -59.4, 0.42); B.A.circ(s * 5.6, -59.4, 0.4);
    B.put(s * 3.6, -59.6, 0, 1.6, 0.55, (K) => P.planterBox(K, 1.6, 0.55, FLOWERS[s < 0 ? 3 : 0]));
  }
  const [lx, lz] = AT.lookout;
  B.round(lx - 1.9, lz - 0.6, 0.25, (K) => P.viewer(K), { ry: -HP });
  runner(K, -1.5, -60, 1.5, -57.6);
}

// ================================================================ bridge
export function bridge(B) {
  const K = B.K, id = 'bridge';
  runner(K, -1.9, -65.2, 1.9, -62);
  const [cx, cz] = AT.captain;
  B.roundRug('caprug', ['#26407a'], cx, cz, 2.6, ART.emblemRug('#26407a', '#f0e0c0', '#d8a040'));

  // forward windows
  onWall(B, id, 'n', 0, (K) => {
    for (let i = -3; i <= 3; i++) P.windowPane(K, i * 1.9, 2.05, 1.6, 1.15, { bars: 0, t: 0.12, col: C.mahog });
    brass(K); K.box(0, 1.36, 0.12, 13.6, 0.06, 0.2, { b: 0.02 });
    wood(K, C.mahog); K.box(0, 2.85, 0.15, 14, 0.25, 0.3, { b: 0.03 });
    for (let i = -3; i <= 3; i += 2) B.sun(i * 1.9, 1.6, 3.2, 1.0, 0.08, 1.2);
  });
  // helm
  const [wx, wz] = AT.wheel;
  B.put(wx, wz - 0.25, 0, 1.3, 0.9, (K) => {
    wood(K, C.mahog); K.box(0, 0.08, -0.2, 1.5, 0.16, 1.1, { b: 0.04 });
    K.extrude([[-0.35, 0.1], [0.35, 0.1], [0.22, 1.0], [0.3, 1.35], [0, 1.6], [-0.3, 1.35], [-0.22, 1.0]], -0.45, -0.05, { b: 0.05 });
    brass(K); K.box(0, 0.6, -0.04, 0.3, 0.4, 0.03, { b: 0.01 }); K.rod([0, 1.25, -0.1], [0, 1.25, 0.25], 0.06, 0.06, 8);
  });
  B.A.rect(wx, -71.7, 0.7, 0.4);
  B.mover(wx, 1.3, wz + 0.1, (k) => P.helm(k, 0.75), (m, t) => { m.rotation.z = Math.sin(t * 0.5) * 0.3 + (B.spin || 0); }, { cast: true });
  B.round(wx - 1.7, wz - 0.3, 0.3, (K) => P.binnacle(K));
  B.round(wx + 1.7, wz - 0.3, 0.3, (K) => P.telegraph(K));
  // consoles
  for (const s of [-1, 1]) byWall(B, id, 'n', s * 4.6, 3.8, 0.9, (K) => {
    wood(K, C.mahog); K.box(0, 0.45, 0, 3.8, 0.9, 0.9, { b: 0.04, ao: 0.2 });
    K.push(0, 1.02, 0, 0, 0.35); paint(K, 0x2c3448); K.box(0, 0, 0, 3.7, 0.12, 0.85, { b: 0.03 }); K.pop();
    B.at(0, 1.09, 0.02, 0, () => {
      for (let i = 0; i < 3; i++) B.screen(-1.2 + i * 1.2, 0.08, 0, 0.8, 0.42, [3, 1, 4][(i + (s > 0 ? 1 : 0)) % 3], [0x50ff90, 0x50d0ff, 0xffc050][i]);
      f.buttons(K, 0, -0.27, 0.01, 16, 0.2, undefined, 0.03);
    }, -HP + 0.35);
  });
  // chart desk
  const [dx, dz] = AT.desk;
  B.put(dx, dz, 0, 2.2, 1.2, (K) => {
    f.cabinet(K, 2.1, 0.9, 1.1, C.mahog, { rows: 4, n: 2, top: C.teak });
    brass(K); K.box(0, 0.93, -0.56, 2.2, 0.06, 0.04, { b: 0.01 });
    B.flat('chart', PAINT.chart, -0.15, 0.908, 0.05, 1.5, 0.95, { px: 384, ry: 0.05 });
    f.scroll(K, 0.85, 0.9, 0.1, 0.6, HP); f.scroll(K, 0.95, 0.9, 0.05, 0.6, HP + 0.1); f.scroll(K, 0.9, 0.97, 0.1, 0.55, HP);
    brass(K); K.cyl(0.3, 0.91, 0.2, 0.1, 0.1, 0.04, 14); K.mat(C.linen, 'plain'); K.cyl(0.3, 0.95, 0.2, 0.08, 0.08, 0.005, 14, { b: 0 });
    K.mat(C.red, 'plain'); K.rbox(0.3, 0.96, 0.2, 0.02, 0.01, 0.12, 0, 0.5, 0, { b: 0 });
    brass(K); K.rod([-0.5, 0.92, 0.1], [-0.3, 0.92, 0.35], 0.012, 0.012, 4); K.rod([-0.5, 0.92, 0.1], [-0.6, 0.92, 0.38], 0.012, 0.012, 4);
    sci.deskLamp(B, -0.85, 0.9, -0.4, 0.4, false);
  }, { cw: 2.0, cd: 1.0 });
  B.light(dx, dz + 0.8, 1.6, 0xffc070, 0.12);
  // bucket
  const [bx, bz] = AT.bucket;
  B.round(bx, bz, 0.28, (K) => { K.push(0, 0, 0, 0, 0, 0, 1.15); P.bucket(K); K.pop(); });

  // captain's quarters on the starboard side
  byWall(B, id, 'e', -68.6, 2.4, 1.3, (K) => { K.push(0, 0, 0, HP); P.bed(K, 1.3, 2.4, { frame: C.mahog, cover: C.navy, acc: C.gold, throw: C.carpet, head: 1.3 }); K.pop(); });
  byWall(B, id, 'e', -70.45, 0.6, 0.5, () => P.nightstand(B, C.mahog, C.navy));
  onWall(B, id, 'e', -70.4, (K) => P.porthole(K, 0, 1.65, 0.3));
  onWall(B, id, 'w', -70.4, (K) => P.porthole(K, 0, 1.65, 0.3));
  onWall(B, id, 'e', -68.2, () => f.picture(B, 'ship', 0, 1.05, 0.8, 0.4, C.brass, { t: 0.05, px: 192 }));
  byWall(B, id, 'e', -65.6, 1.4, 0.6, (K) => P.wardrobe(K, 1.4, 1.5, C.mahog));
  // coat stand with the captain's spare coat
  B.round(6.4, -63.4, 0.3, (K) => {
    wood(K, C.mahog); K.cyl(0, 0, 0, 0.25, 0.2, 0.06, 10); K.cyl(0, 0, 0, 0.035, 0.03, 1.8, 6);
    cloth(K, C.navy); K.lathe(0, 0.7, 0, [[0.26, 0], [0.22, 0.5], [0.24, 0.85], [0.08, 0.98]], 10);
    brass(K); for (const s of [-1, 1]) K.box(s * 0.2, 1.6, 0, 0.14, 0.04, 0.16, { b: 0.01 });
    cloth(K, C.linen); K.lathe(0, 1.8, 0, [[0.13, 0], [0.14, 0.08], [0.2, 0.14], [0, 0.18]], 12);
    K.mat(C.ink, 'plain', F.gloss); K.box(0, 1.81, 0.15, 0.2, 0.02, 0.12, { b: 0.01 });
  });
  byWall(B, id, 's', 4.3, 1.2, 0.65, (K) => P.trunk(K, 1.2, C.navy));
  // port side: books, signal flags, telescope
  byWall(B, id, 'w', -65.8, 2.2, 0.5, (K) => { f.bookshelf(K, 2.2, 1.3, 0.45, C.mahog, { base: 0.3, rows: 2, pal: [C.navy, 0x8a2a2a, 0xc89040, 0x2f5a44] }); sea.shipModel(K, 0.3, 1.4, 0, 0.8); });
  byWall(B, id, 'w', -68.4, 1.6, 0.45, (K) => { wood(K, C.mahog); K.box(0, 0.5, 0, 1.6, 1.0, 0.45, { b: 0.03 }); B.art('flags', PAINT.flags, 0, 0.55, 0.235, 1.45, 0.75, { px: 256 }); });
  B.round(-6.3, -63.0, 0.4, (K) => sci.telescope(K), { ry: -2.2 });
  byWall(B, id, 's', -4.2, 1.05, 0.95, (K) => P.armchair(K, 0x8a3a2a));
  B.round(-3.1, -62.5, 0.3, (K) => { f.roundTable(K, 0.3, 0.6, C.mahog); f.globe(B, 0, 0.6, 0, 0.22); });
  // bridge wings and the sign over the windows
  for (const s of [-1, 1]) {
    at(K, s * 8.8, -70.4, 0, (K) => P.deckhouse(K, 2.8, 3.4, 1.5, { r: 0.8 }));
    at(K, s * 9.2, -70.6, 0, (K) => { paint(K, C.white); K.cyl(0, 0, 0, 0.1, 0.08, 0.6, 8); K.mat(s < 0 ? 0xff4030 : 0x40ff80, 'plain', F.glow); K.ball(0, 0.75, 0, 0.18, 0.2, 0.18, 10, 8); }, 1.5);
  }
  B.at(0, 3.45, -72.2, 0, () => B.sign('S.S. ANNE', 0, 0, 0, 3.6, 0.7), -0.4);
}

// ================================================================ superstructure
const steam = (B, x, y, z) => { B.many(1, 12, x, y, z, 0xffffff, 1.1, { a: 4 }); B.many(1, 6, x + 0.3, y + 0.4, z + 0.4, 0xe8eef8, 0.9, { a: 4.5 }); };
const stack = (B, x, y, z, rx, rz, h) => { at(B.K, x, z, 0, (K) => P.funnel(K, rx, rz, h), y); steam(B, x, y + h + 0.1, z + h * 0.1); };
const boat = (K, x, y, z, s, L, cover) => {
  at(K, x, z, 0, (K) => P.lifeboat(K, L, 2.0, { cover }), y + 0.15);
  for (const d of [-L * 0.36, L * 0.36]) at(K, x - s * 1.6, z + d, s < 0 ? PI : 0, (K) => P.davit(K, 2.1, 1.6), y);
};
const CANVAS = 0xe8e0cc;

function aft(B) {
  const K = B.K;
  // between lobby and promenade
  at(K, 12.5, 23.4, 0, (K) => P.deckhouse(K, 6.0, 5.4, 1.2, { r: 0.8 }));
  at(K, 12.0, 23.4, 0, (K) => P.skylight(K, 2.6, 2.4), 1.2);
  at(K, 14.5, 22.3, 0.3, (K) => P.cowl(K, 0.8), 1.2); at(K, 14.5, 24.8, 0, (K) => P.mushroom(K, 0.8), 1.2);
  at(K, 12.5, 32.4, 0, (K) => P.deckhouse(K, 6, 3.8, 0.8, { r: 0.6 }));
  at(K, 11.5, 32.4, 0, (K) => P.ventBox(K, 1.8, 0.6, 1.2), 0.8); at(K, 14, 32.4, 0, (K) => P.lifeRaft(K), 0.8);
  // aft deck, kept low so the lobby stays in view
  at(K, 11.5, 41.8, 0, (K) => P.deckhouse(K, 11, 8, 0.6, { r: 2 }));
  stack(B, 10, 0.6, 42, 1.4, 1.9, 2.3);
  at(K, 14.2, 41.8, HP, (K) => P.skylight(K, 4.2, 2.4), 0.6);
  for (const [x, z] of [[7.4, 39.4], [7.4, 44.2], [12.2, 39], [12.2, 44.6]]) at(K, x, z, 0, (K) => P.mushroom(K, 0.7), 0.6);
  for (const x of [7, 9.5, 14.5]) at(K, x, 47.8, 0, (K) => P.lifeRaft(K));
  boat(K, 19.6, 0, 38.5, 1, 6, CANVAS);
  at(K, -5.3, 42.5, 0, (K) => P.hatch(K, 3.0, 5));
  at(K, -5.3, 47.8, 0, (K) => P.capstan(K));
  for (const s of [-1, 1]) { at(K, s * 12, STERN - 1.0, 0, (K) => P.bollard(K)); P.coil(K, s * 4.2, 0, 49.8, 0.5); }
  at(K, -15.5, 48.8, 0, (K) => P.ventBox(K, 3, 0.6, 1));
  at(K, -10, 48.9, 0, (K) => P.lifeRaft(K));
  P.flagPole(B, 17.5, 0, 48.6, 3.6, C.navy, { stripes: [C.red, C.linen, C.red], w: 1.8, fh: 1.1 });
  // galley exhaust
  at(K, -18.3, 35.5, 0, (K) => P.mushroom(K, 0.7), 0.8); at(K, -10.3, 35.5, 0, (K) => P.ventBox(K, 2, 0.5, 1), 0.8);
}

function midships(B) {
  const K = B.K;
  // port boat deck: two funnels with lifeboats between
  at(K, -19.0, 4.5, 0, (K) => P.deckhouse(K, 4.0, 32, 0.9, { r: 1.4, windows: false }));
  for (const z of [-3.5, 12.5]) stack(B, -19.1, 0.9, z, 1.25, 1.9, 3.6);
  boat(K, -19.4, 0.9, 4.5, -1, 6.4, null);
  for (const [z, r] of [[-8.5, 0.5], [8.9, -0.4], [17.2, 0.4]]) at(K, -19.2, z, r, (K) => P.cowl(K, 0.9), 0.9);
  at(K, -19, 0.2, 0, (K) => P.ventBox(K, 1.6, 0.6, 1), 0.9);
  at(K, -19, 19.2, 0, (K) => P.mushroom(K, 0.8), 0.9);
  // skylights and vents in the gaps between cabins
  for (const z of [10, -1, 21]) for (const x of [-10.5, 9.5]) {
    at(K, x, z, 0, (K) => P.skylight(K, 3.2, 0.8, 0.12), 0.8);
    for (const d of [-3.2, 3.2]) at(K, x + d, z, 0, (K) => P.mushroom(K, 0.55), 0.8);
  }
  for (let z = -9; z < 20; z += 5.5) at(K, 15.1, z, 0, (K) => P.mushroom(K, 0.55), 1.3);
}

function forward(B) {
  const K = B.K;
  at(K, -17.8, -21, 0, (K) => P.deckhouse(K, 5.4, 15, 0.8, { r: 1.5, windows: false }));
  boat(K, -18.6, 0.8, -24.8, -1, 6.2, null); boat(K, -18.6, 0.8, -17.4, -1, 6.2, CANVAS);
  at(K, -15.9, -21, HP, (K) => P.ventBox(K, 2, 0.6, 0.8), 0.8);
  for (const z of [-13, -29]) for (const x of [-9, 9]) { at(K, x, z, 0, (K) => P.skylight(K, 4, 0.8, 0.12), 0.8); at(K, x + 3.6, z, 0, (K) => P.mushroom(K, 0.55), 0.8); }
  at(K, 18.5, -26.8, 0, (K) => P.deckhouse(K, 4.5, 4, 0.9, { r: 1 }));
  at(K, 18.5, -26.8, 0.3, (K) => P.cowl(K, 0.9), 0.9);
}

/** Outboard of the sun deck and bow. */
function shoulders(B) {
  const K = B.K;
  for (const s of [-1, 1]) {
    boat(K, 18.4 * s, 0, -35, s, 6.4, s < 0 ? CANVAS : null);
    for (const z of [-41.5, -44]) at(K, s * 17.8, z, HP, (K) => P.lifeRaft(K));
    at(K, s * 17.3, -48, s * 0.4, (K) => P.cowl(K, 1.0));
    at(K, s * 16.6, -51.5, 0, (K) => P.mushroom(K, 0.8));
    at(K, s * 12.6, -58.3, 0, (K) => P.hatch(K, 3.2, 3.6, 0x4a6a8a));
    at(K, s * 11.5, -64.5, 0, (K) => P.capstan(K));
    at(K, s * 13.2, -62.5, 0.35 * s + HP, (K) => P.bollard(K));
    P.coil(K, s * 9.6, 0, -65.5, 0.5);
  }
  const O = outline().filter(([, z]) => z < -30 && z > BOW + 4);
  for (const s of [-1, 1]) P.rail(K, O.filter(([x]) => Math.sign(x) === s).filter((_, i) => i % 2 === 0).map(([x, z]) => [x - s * 0.15, z]), { y: 0.55, h: 0.5, gap: 3 });
}

function forecastle(B) {
  const K = B.K;
  at(K, 0, -75.0, 0, (K) => P.deckhouse(K, 12, 4.4, 1.6, { r: 2 }));
  paint(K, C.white); K.cyl(0, 1.6, -75.5, 0.3, 0.16, 5.5, 10); K.box(0, 5.6, -75.5, 5, 0.16, 0.2, { b: 0.04 }); K.box(0, 4.2, -75.5, 2, 0.14, 1.2, { b: 0.04 });
  B.mover(0, 7.3, -75.5, (k) => { paint(k, C.white); k.box(0, 0, 0, 3.2, 0.25, 0.3, { b: 0.06 }); metal(k, C.iron); k.cyl(0, -0.3, 0, 0.15, 0.15, 0.3, 8); }, (m, t) => { m.rotation.y = t * 1.2; }, { far: 80 });
  for (const s of [-1, 1]) {
    P.bunting(B, [s * 2.4, 5.6, -75.5], [s * 9.0, 2.3, -70.4], 0.3, undefined, 0.4);
    at(K, s * 4, -75.2, 0, (K) => { paint(K, C.white); K.cyl(0, 0, 0, 0.2, 0.2, 0.4, 8); K.ball(0, 1.0, 0, 0.7, 0.7, 0.7, 14, 10); }, 1.6);
  }
  P.bunting(B, [0, 6.6, -75.5], [0, 3.2, BOW + 3], 0.8, undefined, 0.45);
  P.flagPole(B, 0, 0, BOW + 3, 3.4, C.red, { stripes: [C.navy, C.gold, C.navy] });
  for (const s of [-1, 1]) {
    at(K, s * 2.2, -81, 0, (K) => {
      paint(K, 0x4a6a5a); K.box(0, 0.3, 0, 1.6, 0.6, 1.2, { b: 0.06 });
      metal(K, C.iron); K.rod([-0.9, 0.8, 0], [0.9, 0.8, 0], 0.35, 0.35, 12, { bottom: true });
      for (const d of [-0.6, 0.6]) K.rod([d - 0.05, 0.8, 0], [d + 0.05, 0.8, 0], 0.5, 0.5, 12, { bottom: true });
    });
    metal(K, 0x4a4a54);
    const n = many(16, 8);
    for (let i = 0; i < n; i++) { const t = i / n; K.push(s * (2.2 + t * 0.6), 0.06, -81.6 - t * 5, 0, i % 2 ? 0 : HP, i % 2 ? HP : 0); K.torus(0, 0, 0, 0.12, 0.04, 8, 4); K.pop(); }
    metal(K, C.iron); K.cyl(s * 2.8, 0, -86.8, 0.4, 0.35, 0.2, 10);
    at(K, s * 5.2, -80.5, s * 0.45 + HP, (K) => P.bollard(K));
  }
}
export const SUPER = [aft, midships, forward, shoulders, forecastle];

/** Gulls wheeling over the water and a few small craft. */
export function seascape(B) {
  const birds = many(7, 3);
  for (let i = 0; i < birds; i++) {
    const cx = (i % 2 ? 1 : -1) * (26 + (i % 3) * 4), cz = -70 + i * (110 / birds), R = 7 + (i % 3) * 3, y = 6 + (i % 4);
    B.mover(cx, y, cz, (k) => {
      k.mat(0xffffff, 'plain'); k.ball(0, 0, 0, 0.12, 0.11, 0.35, 6, 4);
      for (const s of [-1, 1]) {
        k.mat(0xf4f4f4, 'plain'); k.grid(2, 1, (u, v) => [s * (0.05 + u * 0.8), Math.sin(u * PI) * 0.15, (v - 0.5) * 0.3 * (1 - u * 0.6) - u * 0.15], { two: true });
        k.mat(0x4a5060, 'plain'); k.grid(1, 1, (u, v) => [s * (0.85 + u * 0.25), 0, (v - 0.5) * 0.12 * (1 - u * 0.8) - 0.15 - u * 0.08], { two: true });
      }
      k.mat(0xf0a030, 'plain'); k.ball(0, 0, 0.38, 0.04, 0.03, 0.08, 4, 3);
    }, (m, t) => {
      const a = t * (0.35 + (i % 3) * 0.07) * (i % 2 ? 1 : -1) + i * 2;
      m.position.set(cx + Math.cos(a) * R, y + Math.sin(t * 0.7 + i) * 0.8, cz + Math.sin(a) * R);
      m.rotation.set(0, Math.atan2(-Math.sin(a), Math.cos(a)) + (i % 2 ? 0 : PI), (i % 2 ? 0.3 : -0.3));
      m.scale.y = 1 + Math.sin(t * 7 + i) * 0.9;
    }, { far: 70 });
  }
  [[34, -30, 0.4, C.red], [-36, 10, -0.5, C.gold], [38, 20, 2.6, C.teal], [-32, -55, 0.2, C.blue]].forEach(([x, z, r, c], i) => {
    B.mover(x, SEA_Y, z, (k) => {
      k.push(0, 0, 0, 0, 0, 0, 1.3); P.lifeboat(k, 5, 1.9, { band: c }); k.pop();
      wood(k, C.teakD); k.cyl(0, 0.8, -0.5, 0.08, 0.06, 6.5, 6);
      k.mat(C.linen, 'cloth'); k.grid(4, 6, (u, v) => [Math.sin(u * PI) * 0.35 * (1 - v), 2 + v * 5, -0.4 + u * 2.8 * (1 - v * 0.97)], { two: true });
      k.mat(c, 'cloth'); k.grid(3, 5, (u, v) => [Math.sin(u * PI) * 0.3 * (1 - v), 1.8 + v * 4.4, -0.7 - u * 2.2 * (1 - v * 0.97)], { two: true });
    }, (m, t) => { m.position.y = SEA_Y - 0.3 + Math.sin(t * 1.2 + i) * 0.12; m.rotation.set(Math.sin(t + i) * 0.03, r, Math.sin(t * 0.8 + i * 2) * 0.06); }, { far: 90 });
  });
}
