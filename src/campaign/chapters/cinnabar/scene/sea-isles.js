import { lantern, glass } from '../../../../hd/town/parts.js';
import { barrel, crate } from '../../../../hd/town/props.js';
import { ballBadge, pokeBall } from '../../../../hd/world/civic/common.js';
import { SEA } from '../layout/sea.js';
import { C, HIBISCUS, FX, WY, HP, TAU, count, face, curve, sag, paint, gloss, wood, hring, lifeRing, piling, ropeWrap, bamboo, flame, flag, flagPole, bunting, board, thatchCone, canopy, surfboard, withCloth } from './sea-kit.js';
import { hammock, driftwood, gull, hull, rowboat, towel, lounger, cooler, anchor, lobsterPot, ropeCoil, campfire, flotsam, bobber } from './sea-props.js';
import { palm, leafy, duneGrass, shrub, cycad } from './sea-flora.js';

// Stopping places along the route: Driftwood Key, the rest raft, the sandbar and Gull's Rest.

export function buildIsles(B) {
  driftwoodKey(B);
  raft(B);
  sandbar(B);
  gullsRest(B);
}

const inGrass = (B, x, z, m = 0.5) => B.D.patches.some((g) => Math.hypot(g.x - x, g.z - z) < g.r + m);

function tree(B, { K, L }, x, z, cx, cz, o = {}) {
  const t = palm(K, L, x, B.h(x, z), z, { dir: Math.atan2(z - cz, x - cx), ...o });
  B.circ(x, z, 0.35); B.take(x, z, 1);
  return t;
}
function greenery(B, { L }, cx, cz, rx, rz, n) {
  for (let i = 0, k = 0; i < n * 6 && k < count(n); i++) {
    const a = B.R() * TAU, d = 0.3 + B.R() * 0.6, x = cx + Math.cos(a) * rx * d, z = cz + Math.sin(a) * rz * d, y = B.h(x, z);
    if (y < -0.3 || !B.clear(x, z, 2.5) || !B.free(x, z, 0.6) || inGrass(B, x, z)) continue;
    const r = B.R();
    if (B.F.mask('grass', x, z) > 0.5 && r < 0.5) leafy(L, x, y, z, B.rnd(0.8, 1.2));
    else if (r < 0.25) cycad(L, x, y, z, B.rnd(0.7, 1));
    else duneGrass(L, x, y, z, B.rnd(0.8, 1.3));
    k++;
  }
}

// ---------------- Driftwood Key ----------------
function driftwoodKey(B) {
  const g = B.region('key', 300), { K, L, rocks } = g, [cx, cz] = SEA.palm;
  const a = [47.2, -26.2], b = [51.5, -28.3];
  tree(B, g, ...a, cx, cz, { h: 8, lean: 2.2 });
  tree(B, g, ...b, cx, cz, { h: 7, lean: 2.0 });
  tree(B, g, 58.5, -23.5, cx, cz, { h: 6, lean: 2.4 });
  tree(B, g, 44, -21.5, cx, cz, { h: 6.5, lean: 2.6 });
  tree(B, g, 54.5, -16.5, cx, cz, { h: 7.5, lean: 2.8 });
  hammock(K, B.W, [a[0] - 0.2, B.h(...a) + 1.7, a[1] - 0.2], [b[0], B.h(...b) + 1.7, b[1] - 0.2], C.coral);

  // castaway lean-to of driftwood
  B.at(K, 45.5, -24.2, face(45.5, -24.2, 52, -21), (K, S) => {
    for (const s of [-1, 1]) { wood(K, C.drift); K.rod([s * 1.3, -0.4, 0.8], [s * 1.25, 2.3, 0.75], 0.08, 0.06, 6); K.rod([s * 1.3, -0.4, -1], [s * 1.3, 1.3, -1], 0.08, 0.06, 6); }
    K.rod([-1.6, 2.2, 0.76], [1.6, 2.25, 0.76], 0.07, 0.06, 6, { bottom: true });
    withCloth(K, B.W, (W) => {
      W.mat(C.white, 'cloth', FX.cloth); W.sway = 0.03;
      W.cells(8, 4, (u, v) => [(u - 0.5) * 3, 2.3 - v * 0.95 - Math.sin(u * Math.PI) * 0.12 - Math.sin(v * Math.PI) * 0.1, 1.0 - v * 2.3], (i) => (i % 2 ? C.white : C.aqua), { n: () => [0, 1, -0.3] });
      W.sway = 0;
    });
    for (let i = 0; i < 8; i++) { wood(K, C.drift); K.rbox(-1.2 + i * 0.34, 0.55, -1.05, 0.3, 1.5 + K.rnd(-0.2, 0.1), 0.06, 0, 0, K.rnd(-0.05, 0.05), { b: 0.01 }); }
    K.mat(0xe8a04a, 'gingham'); K.box(0, 0.06, -0.1, 2, 0.12, 1.4, { b: 0.02 });
    K.push(-0.7, 0, -0.5, 0.2); crate(K, 0.55, 0xb09a80); K.pop();
    lantern(K, 0.95, 1.9, 0.8, 1.1);
    S.rect(0, -0.1, 1.3, 0.95);
  });
  B.take(45.5, -24.2, 2); B.mow(45.5, -24.2, 1.5, 1.2, face(45.5, -24.2, 52, -21));
  // campfire
  const fx = 53.3, fz = -21.2, fy = B.h(fx, fz);
  B.at(K, fx, fz, 0, (K) => { campfire(K); flame(K, 0, 0.1, 0, 0.5, 1.2); });
  B.circ(fx, fz, 0.8); B.take(fx, fz, 1.8); B.mow(fx, fz, 1.1, 1.1);
  B.fx.halo(fx, fy + 0.7, fz, 2, [0.3, 0.14, 0.04], 6, { spread: 0.8, fall: -2.5, size: 0.05 });
  for (let i = 0; i < count(6); i++) B.fx.puff(fx + 1.2, fy + 3.5, fz + 0.9, 1.0, { d: [2.4, 5, 1.8], a: 0.25, speed: 0.15, flat: 1, grow: 1.5 });
  // driftwood everywhere
  for (const [x, z, r, l, s] of [[55.3, -20.5, 1.9, 2.2, 0.22], [43.5, -18.5, 0.9, 4, 0.3], [50, -14.8, 0.1, 4.5, 0.32], [60.5, -19.5, 1.3, 3.5, 0.28], [57, -28, -0.5, 3, 0.25], [44.5, -27, 0.7, 3, 0.25], [57.5, -16.5, -0.8, 2.5, 0.2]]) {
    B.at(K, x, z, r, (K) => driftwood(K, l, s));
    if (B.edge(x, z) < 0.5) B.rect(x, z, l / 2, 0.25, r);
    B.take(x, z, 1.2);
  }
  // a driftwood totem with a gull
  B.at(K, 59.5, -26, 2.2, (K, S) => {
    wood(K, C.drift); K.tube(curve([[0, -0.5, 0], [0.1, 1.2, 0], [-0.1, 2.6, 0.1], [0.2, 3.4, 0]], 6), (t) => 0.2 - t * 0.1, 6, { cap: true });
    K.rod([0, 2.2, 0], [1.2, 2.9, 0.2], 0.08, 0.04, 5);
    gull(K, 0.2, 3.4, 0, 1); gull(K, 1.0, 2.82, 0.17, -1);
    board(B, K, 'DRIFTWOOD KEY', 0, 1.5, 0.18, 1.8, 0.45, { frame: C.drift, back: true, style: { bg: '#e8dcc4', fg: '#6a4a30', shadow: null } });
    S.circ(0, 0, 0.3);
  });
  B.at(K, 48.5, -28.8, 1.2, (K) => { K.push(0, 0.15, 0, 0, 0, Math.PI - 0.2); rowboat(K, C.sun, 0xe8dcc8); K.pop(); });
  B.rect(48.5, -28.8, 0.7, 1.8, 1.2);
  for (let i = 0; i < 5; i++) { K.mat(0x7a5a34, 'plain'); K.ball(56.8 + (i % 3) * 0.3, B.h(57, -22) + 0.12 + (i > 2 ? 0.2 : 0), -22 + (i % 2) * 0.25, 0.15, 0.15, 0.15, 6, 4); }
  shrub(K, L, 52.5, B.h(52.5, -25.5), -25.5, 0.7, HIBISCUS); B.circ(52.5, -25.5, 0.5);
  for (const [x, z, r] of [[41.5, -24, 1.4], [42, -25.8, 0.9], [62.5, -24.5, 1.1], [55, -30.5, 1.2]]) rocks.stone(x, WY + 0.1, z, r, { turf: 0.2 });
  greenery(B, g, cx, cz, 10, 8, 14);
  flotsam(B, K, cx, cz, 10, 8, 16);
}

// ---------------- rest raft ----------------
function raft(B) {
  const { K, L } = B.region('raft', 300), [x, z, ry] = SEA.raftFolk, d = B.D.decks.find((q) => q.disc), R = d.disc[2], y = d.y;
  B.at(K, x, z, ry, (K, S) => {
    const wy = WY - y;
    // plank disc
    const n = 16, pw = (R * 2) / n;
    for (let i = 0; i < n; i++) {
      const u = -R + (i + 0.5) * pw, l = Math.sqrt(Math.max(0, R * R - u * u)) * 2;
      wood(K, K.pick([0xd8ac78, 0xc89868, 0xe0b888])); K.box(u, -0.06, 0, pw - 0.03, 0.12, l, { b: 0.015, grain: 2 });
    }
    K.mat(0x7a5438, 'wood'); K.cyl(0, -0.3, 0, R - 0.1, R - 0.1, 0.2, 24);
    // bamboo rim and pontoons
    wood(K, C.bamboo); hring(K, 0, -0.08, 0, R + 0.05, 0.14, 32, 6);
    K.mat(C.rope, 'rope'); hring(K, 0, 0.02, 0, R + 0.12, 0.04, 32, 4);
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * TAU; paint(K, i % 2 ? C.white : C.coral);
      K.push(Math.cos(a) * (R - 0.3), wy + 0.05, Math.sin(a) * (R - 0.3), -a);
      K.ball(0, 0, 0, 0.45, 0.35, 0.8, 10, 6); K.pop();
    }
    // woven mat under the healer
    K.mat(0xe8c888, 'thatch'); K.cyl(0, 0, 0, 1.5, 1.5, 0.02, 20, { b: 0 });
    K.mat(C.pink, 'cloth'); K.lathe(0, 0.025, 0, [[1.5, 0], [1.3, 0]], 20);
    // outrigger platform behind the healer carrying the canopy and stores
    const bz = -R - 0.9;
    K.mat(0xc89868, 'planks'); K.box(0, -0.08, bz, 4.2, 0.16, 2.4, { b: 0.03 });
    for (const s of [-1, 1]) { paint(K, C.coral); K.rod([s * 1.8, wy + 0.05, bz - 1.3], [s * 1.8, wy + 0.05, bz + 1.2], 0.35, 0.35, 10, { bottom: true }); }
    // canopy posts: two on the back platform, two at the rim
    const posts = [[-1.9, bz - 1.0], [1.9, bz - 1.0], [-2.75, -1.2], [2.75, -1.2]];
    for (const [a, b] of posts) { bamboo(K, [a, -0.2, b], [a, 3.0, b], 0.09); ropeWrap(K, a, 2.6, b, 0.09); }
    for (const [a, b] of posts.slice(2)) S.circ(a, b, 0.15);
    thatchCone(K, 0, 2.85, -2.6, 3.6, 2.3, { seg: 20, tiers: 4 });
    for (let i = 0; i < 4; i++) { const [a, b] = posts[i]; wood(K, C.woodDark); K.rod([a, 2.95, b], [0, 4.6, -2.6], 0.06, 0.06, 5); }
    // healing counter
    K.mat(0xfff4ec, 'boards'); K.box(0, 0.5, bz - 0.2, 2.6, 1.0, 0.8, { b: 0.04 });
    paint(K, 0xf0708a); K.box(0, 1.04, bz - 0.2, 2.8, 0.1, 0.95, { b: 0.03 });
    ballBadge(K, 0, 0.55, bz + 0.2, 0.28, { rim: 0xffffff });
    paint(K, 0xd8e0e8); K.box(-0.6, 1.18, bz - 0.25, 1.0, 0.18, 0.6, { b: 0.04 });
    for (let i = 0; i < 6; i++) pokeBall(K, -0.9 + (i % 3) * 0.3, 1.36, bz - 0.38 + (i > 2 ? 0.26 : 0), 0.1);
    for (let i = 0; i < 3; i++) { gloss(K, [0xb070e0, 0x60b0f0, 0xf0c040][i]); K.lathe(0.4 + i * 0.3, 1.09, bz - 0.2, [[0.08, 0], [0.09, 0.2], [0.04, 0.28], [0.05, 0.36], [0, 0.36]], 8); }
    K.push(1.6, 0, bz + 0.6, 0.3); cooler(K, C.pink); K.pop();
    K.push(-1.6, 0, bz + 0.5); barrel(K, 0.8); K.pop();
    board(B, K, 'REST STOP', 0, 3.35, 0.95, 2.4, 0.6, { frame: C.white, back: true, style: { bg: '#f0708a', fg: '#ffffff', icon: true } });
    flagPole(K, B.W, 0, 5.2, -2.6, 1.8, 1.5, 0.8, [0xf0708a, C.white, 0xf0708a]);
    for (const s of [-1, 1]) lantern(K, s * 2.2, 2.45, -1.3, 1.2);
    // lantern posts at the front corners and bunting
    for (const s of [-1, 1]) {
      const a = s * 2.6, b = 1.6;
      bamboo(K, [a, -0.2, b], [a, 2.2, b], 0.07); S.circ(a, b, 0.12);
      lantern(K, a, 2.5, b, 1.2);
      bunting(K, B.W, [s * 2.75, 2.8, -1.2], [a, 2.1, b], 0.3, 6, [C.pink, C.white, C.sun], 0.35);
      K.push(s * 3.35, -0.15, 0.2, s * HP); lifeRing(K, 0, 0, 0, 0.3); K.pop();
    }
    // ladder at the front
    paint(K, 0xd8e0e8);
    for (const s of [-0.3, 0.3]) K.tube([[s + 1.2, 0.05, R - 0.4], [s + 1.2, 0.1, R - 0.1], [s + 1.2, wy - 0.8, R - 0.05]], 0.03, 4);
    S.rect(0, bz - 0.2, 2.1, 1.0);
    // potted palms on the back corners
    for (const s of [-1, 1]) {
      K.mat(0xd2734a, 'clay'); K.cyl(s * 1.7, 0, bz - 0.7, 0.22, 0.3, 0.45, 8);
      const p = K.world(s * 1.7, 0.45, bz - 0.7); leafy(L, p.x, p.y, p.z, 0.9);
    }
  }, y);
  B.fx.foam(x, z, R + 0.1, R + 0.1, 1.4, { k: 0.8 });
  // mooring floats
  for (let i = 0; i < 6; i++) {
    const a = ry + 0.9 + i * 0.9, d2 = 6.5 + (i % 2);
    if (Math.abs(Math.atan2(Math.sin(a - ry - Math.PI), Math.cos(a - ry - Math.PI))) < 0.8) continue;
    B.float(x + Math.sin(a) * d2, z + Math.cos(a) * d2, 0, (K) => bobber(K, i % 2 ? C.pink : C.white, 0.25), { amp: 0.06 });
  }
}

// ---------------- sandbar ----------------
function sandbar(B) {
  const { K, rocks } = B.region('bar', 260), cx = -8, cz = -44;
  B.at(K, -4.5, -45, 0.3, (K, S) => {
    K.push(0, 0, 0, 0, 0.12, -0.1); paint(K, C.white); K.cyl(0, -0.4, 0, 0.04, 0.04, 3.0, 6); canopy(K, 0, 2.65, 0, 1.6, C.sky); K.pop();
    K.push(0.9, 0, 0.4, 0.2); lounger(K, C.sky); K.pop();
    towel(K, -0.9, 0.6, -0.3, C.sun, S.gy);
    surfboard(K, 1.9, -0.3, -0.8, 2.3, C.coral, C.white, 0.5, 0.1);
    S.circ(0, 0, 0.2); S.rect(0.9, 0.4, 0.35, 0.9, 0.2);
  });
  B.at(K, -9, -47, 0.2, (K) => driftwood(K, 3, 0.22));
  B.at(K, -1, -42.5, 0, (K) => { piling(K, 0, 0, -0.6, 1.5, 0.15, WY - 3, C.drift); ropeWrap(K, 0, 1.1, 0, 0.15); gull(K, 0, 1.5, 0, 2); });
  B.circ(-1, -42.5, 0.2);
  for (const [x, z, r] of [[-17.5, -45, 1.1], [-16.5, -47, 0.7], [1.5, -46, 1.0]]) rocks.stone(x, WY + 0.1, z, r);
  for (let i = 0; i < 4; i++) gull(K, -7 + i * 0.9, B.h(-7 + i * 0.9, -41.5 - (i % 2) * 0.6), -41.5 - (i % 2) * 0.6, i * 1.7);
  flotsam(B, K, cx, cz, 8, 4.5, 14);
}

// ---------------- Gull's Rest ----------------
function gullsRest(B) {
  const g = B.region('wreck', 320), { K, rocks } = g;
  // The hull lies along the northwest-southeast diagonal, nudged off the anchor so the castaway
  // to the northeast and the barrel to the south both keep their room.
  const [wx, wz] = SEA.wreck, cx = wx - 1.0, cz = wz - 0.9, ry = face(cx, cz, cx - 1, cz - 0.55);
  B.at(K, cx, cz, ry, (K, S) => {
    trawler(B, K);
    S.rect(0, -0.4, 1.8, 4.9, 0, 4);
    S.rect(0, 4.9, 0.9, 0.8);
  }, B.h(cx, cz), 0.88);
  B.take(cx, cz, 5); B.mow(cx, cz, 1.8, 5, ry);

  // spilled cargo and gear
  const put = (x, z, r, fn, col = 0.5) => { B.at(K, x, z, r, fn); if (col) B.circ(x, z, col); B.take(x, z, 1); B.mow(x, z, 0.8, 0.8); };
  put(-52.3, 81.6, 0.4, (K) => { crate(K, 0.8, 0xa89070); K.push(0.9, 0, 0.2, 0.5); crate(K, 0.6, 0x9a8468); K.pop(); K.push(0.05, 0.8, 0, 0.6); lobsterPot(K); K.pop(); }, 0.8);
  put(-53.5, 84, 0, (K) => { K.push(0, 0.3, 0, 0.8, HP); K.push(0, -0.45, 0); barrel(K, 0.95, 0x8a7058); K.pop(); K.pop(); }, 0.5);
  put(-49.8, 80.8, -0.8, (K) => { K.push(0, -0.3, 0, 0, -0.5, 0.3); anchor(K, 1.1); K.pop(); }, 0.6);
  put(-58.8, 85.3, 0.3, (K) => { lobsterPot(K); K.push(0.2, 0.5, 0, 0.7); lobsterPot(K); K.pop(); }, 0.5);
  put(-59.6, 72.6, 0.3, (K) => { ropeCoil(K); K.push(0.8, 0, 0); barrel(K, 0.9, 0x8a7058); K.pop(); }, 0.7);
  // net drying rack
  B.at(K, -56.5, 83.3, 2.6, (K, S) => {
    wood(K, 0x8a7058);
    for (const s of [-1, 1]) { K.rod([s * 1.4, -0.3, 0.4], [s * 1.4, 2.3, -0.05], 0.07, 0.05, 5); K.rod([s * 1.4, -0.3, -0.4], [s * 1.4, 2.3, 0.05], 0.07, 0.05, 5); }
    K.rod([-1.7, 2.15, 0], [1.7, 2.15, 0], 0.06, 0.06, 5, { bottom: true });
    net(K, (u, v) => [(u - 0.5) * 2.6, 2.15 - v * (1.5 + 0.25 * Math.sin(u * 5)), 0.05 + v * 0.4], 10, 6);
    S.rect(0, 0, 1.5, 0.4);
  });
  B.take(-56.5, 83.3, 1.8);
  // castaway's fire and a plank sign
  const fx = -51.3, fz = 78.3;
  put(fx, fz, 0, (K) => { K.push(0, 0, 0, 0, 0, 0, 0.7); campfire(K); flame(K, 0, 0.1, 0, 0.5, 1.2); K.pop(); }, 0.6);
  B.fx.halo(fx, B.h(fx, fz) + 0.5, fz, 1.6, [0.3, 0.14, 0.04]);
  for (let i = 0; i < count(5); i++) B.fx.puff(fx + 1, B.h(fx, fz) + 3, fz + 0.8, 0.9, { d: [2, 4.5, 1.6], a: 0.22, speed: 0.15, flat: 1, grow: 1.5 });
  put(-56.6, 72.8, Math.PI + 0.2, (K) => {
    wood(K, C.drift); K.rod([0, -0.4, 0], [0.05, 2.0, 0], 0.08, 0.07, 6);
    board(B, K, "GULL'S REST", 0, 1.5, 0.08, 1.7, 0.45, { frame: 0x7a6450, back: true, style: { bg: '#d8c8a8', fg: '#5a3a28', shadow: null } });
    gull(K, 0.05, 2.0, 0, 0.5);
  }, 0.2);
  // mooring posts in the shallows, each with a gull
  for (const [x, z, h] of [[-62, 71.5, 1.6], [-63.5, 72.3, 1.1], [-49, 73.5, 1.4], [-47.5, 82, 1.8], [-66, 86, 1.3]]) {
    piling(K, x, z, WY - 2, h, 0.18, WY, 0x8a7864); ropeWrap(K, x, h - 0.4, z, 0.18, 2);
    gull(K, x, h, z, x * 3, 1.3);
  }
  // rocks the trawler struck, off the stern
  for (const [x, z, r, h] of [[-50, 88.5, 2.4, 3.5], [-53.5, 90, 1.8, 2.2], [-47, 86, 1.5, 1.6], [-71, 82, 1.6, 1.8], [-60, 90.5, 1.3, 1.2]]) {
    rocks.col(x, z, WY - 2, h, r, { taper: 0.6, crown: 0.4, turf: 0.3 });
    if (B.surf(x, z) < r) B.circ(x, z, r);
  }
  tree(B, g, -67.8, 78.5, -58, 80, { h: 6.5, lean: 2.5 });
  tree(B, g, -56, 86.3, -58, 80, { h: 5.5, lean: 2.2 });
  for (const [x, z, r] of [[-66.5, 81.5, 1.4], [-61.5, 86.5, 0.3]]) B.at(K, x, z, r, (K) => driftwood(K, 3, 0.22));
  for (let i = 0; i < 4; i++) B.float(-46 + i * 1.5, 74 - i * 2.2, i, (K) => bobber(K, i % 2 ? C.orange : C.sun, 0.3));
  greenery(B, g, -58, 80, 10, 7, 10);
  flotsam(B, K, -58, 79, 10, 7, 10);
}

function net(K, P, nu, nv, col = 0x7aa898) {
  K.mat(col, 'rope');
  const row = (f, n) => Array.from({ length: n + 1 }, (_, i) => f(i / n));
  for (let i = 0; i <= nu; i++) K.tube(row((v) => P(i / nu, v), 4), 0.018, 3);
  for (let j = 1; j <= nv; j++) K.tube(row((u) => P(u, j / nv), 6), 0.018, 3);
  for (let i = 0; i <= 4; i++) { const p = P(i / 4, 1); gloss(K, i % 2 ? C.white : C.orange); K.ball(p[0], p[1], p[2], 0.1, 0.1, 0.1, 6, 4); }
}

/** Beached fishing trawler, bow toward +Z, heeled over with its stove-in side showing. */
function trawler(B, K) {
  const len = 11.5, beam = 3.9, depth = 2.4;
  const body = 0x5a8494, faded = 0xd8ccb4, red = 0xa05a48, bare = 0x8a7058;
  K.push(0, 0.45, 0, 0, -0.1, -0.26);
  const hole = (t, v, s) => {
    const a = Math.hypot((t - 0.6) * 6, (v - 0.55) * 3.0), b = Math.hypot((t - 0.3) * 9, (v - 0.6) * 4);
    const jag = 0.3 * Math.sin(Math.floor(v * 8) * 12.9 + 1);
    return s < 0 ? a < 1 + jag : b < 1 + jag;
  };
  const H = hull(K, len, beam, depth, { cols: [0x6a6a50, red, red, body, body, body, faded, body], weather: bare, inner: bare, rail: 0x7a6048, rs: 2, transom: 0.75, sheer: 0.22, prow: 0.35, strakes: 8, nu: 32, hole, full: 0.55 });
  // ribs
  wood(K, 0x6e5640);
  for (let i = 1; i < 14; i++) { const t = i / 14; for (const s of [-1, 1]) K.tube([0.05, 0.3, 0.55, 0.8, 1].map((v) => H.P(t, v, s, 0.12)), 0.07, 4); }
  K.box(0, H.keel(0.5) + 0.1, 0, 0.25, 0.25, len * 0.8, { b: 0 });
  // broken deck
  const dy = (t) => H.sheer(t) - 0.45;
  for (let i = 0; i < 22; i++) {
    const t = (i + 0.5) / 22, w = H.half(t) * 1.9, z = (t - 0.5) * len;
    wood(K, 0xa88c6c);
    if (t > 0.55 && t < 0.7) { K.box(w * 0.3, dy(t), z, w * 0.4, 0.08, 0.48, { b: 0 }); continue; }
    K.rbox(0, dy(t), z, w, 0.08, 0.49, 0, 0, K.rnd(-0.02, 0.02), { b: 0 });
  }
  // bulwark inside
  K.mat(0x9a8068, 'planks');
  for (const s of [-1, 1]) K.grid(14, 1, (u, v) => { const p = H.P(u, 1, s, 0.1); return [p[0], p[1] - v * 0.5, p[2], 0.7]; }, { flip: s > 0, su: len, sv: 0.5 });
  // name board and portholes
  for (const s of [-1, 1]) {
    const p = H.P(0.3, 0.8, s, -0.1);
    if (s < 0) { K.push(p[0], p[1], p[2], s * (HP + 0.08)); board(B, K, 'OLD MARIGOLD', 0, 0, 0, 1.9, 0.36, { d: 0.05, f: 0.04, frame: bare, style: { bg: '#d8ccb4', fg: '#3a5a70', shadow: null } }); K.pop(); }
    for (const t of s < 0 ? [0.82] : [0.15, 0.5]) { const q = H.P(t, 0.8, s, -0.02); K.push(q[0], q[1], q[2], s * HP); gloss(K, 0xb08a48); K.torus(0, 0, 0, 0.2, 0.05, 10, 4); K.mat(0x203040); K.push(0, 0, 0, 0, HP); K.cyl(0, -0.02, 0, 0.18, 0.18, 0.03, 10); K.pop(); K.pop(); }
    // tyre fenders
    for (const t of [0.1, 0.44]) { const q = H.P(t, 0.85, s, -0.15); K.push(q[0], q[1], q[2], s * HP); K.mat(0x34343c); K.torus(0, 0, 0, 0.3, 0.13, 10, 5); K.pop(); }
  }
  // wheelhouse
  const y = dy(0.42), cz = -0.6;
  K.push(0, y, cz, 0, 0.03, -0.05);
  K.mat(faded, 'boards'); K.box(0, 1.1, 0, 2.3, 2.3, 2.4, { b: 0.06, ao: 0.3 });
  K.mat(body, 'wood'); K.box(0, 0.5, 0, 2.34, 0.25, 2.44, { b: 0 });
  K.mat(red, 'wood'); K.rbox(0, 2.35, 0.1, 2.8, 0.2, 3.1, -0.05, 0, 0.04, { b: 0.06 });
  for (let i = 0; i < 4; i++) {
    K.push(0, 0, 0, i * HP); K.push(0, 0, i % 2 ? 1.16 : 1.21);
    if (i === 2) { K.mat(0x5a4434, 'planks'); K.box(0.4, 1.0, 0.02, 0.8, 1.9, 0.05, { b: 0 }); glass(K, [[-0.9, 1.3], [-0.3, 1.3], [-0.3, 1.9], [-0.9, 1.9]], 0.02); }
    else for (const u of [-0.52, 0.52]) {
      if ((i + (u > 0 ? 1 : 0)) % 3 === 0) { K.mat(0x2a2a30); K.face([[u - 0.42, 1.3, 0.02], [u + 0.42, 1.3, 0.02], [u + 0.42, 1.95, 0.02], [u - 0.42, 1.95, 0.02]], [0, 0, 1]); wood(K, bare); K.rbox(u, 1.6, 0.05, 1.0, 0.16, 0.04, 0, 0, 0.5, { b: 0 }); }
      else glass(K, [[u - 0.42, 1.3], [u + 0.42, 1.3], [u + 0.42, 1.95], [u - 0.42, 1.95]], 0.02);
    }
    if (i === 3) lifeRing(K, 0, 0.75, 0.1, 0.36, 0xd8604a);
    K.pop(); K.pop();
  }
  // stack and searchlight
  K.mat(0x4a4a50, 'plain'); K.rod([0.7, 2.3, -0.8], [0.8, 3.6, -1.0], 0.18, 0.16, 8);
  K.mat(red); K.rod([0.77, 3.2, -0.94], [0.79, 3.45, -0.98], 0.19, 0.185, 8);
  gull(K, -0.6, 2.45, 0.6, 0.8, 1.4); gull(K, 0.2, 2.45, 1.1, -0.5, 1.3);
  K.mat(0x9a7a50, 'thatch'); K.lathe(-0.7, 2.42, -0.7, [[0.3, 0], [0.5, 0.2], [0.45, 0.3], [0, 0.15, 0.6]], 8);
  K.pop();
  // snapped mast and boom
  const mz = 2.0, my = dy(0.67);
  wood(K, 0x9a7a58); K.cyl(0, my - 0.5, mz, 0.17, 0.12, 5.8, 8);
  K.rod([0, my + 5.2, mz], [-1.6, my + 6.6, mz - 0.6], 0.11, 0.08, 6);
  K.rod([-1.3, my + 4.3, mz], [1.3, my + 4.5, mz], 0.07, 0.07, 5, { bottom: true });
  K.mat(bare, 'wood'); K.lathe(0, my + 3.4, mz, [[0.2, 0], [0.55, 0.1], [0.6, 0.6], [0.52, 0.6], [0.5, 0.2]], 8);
  gull(K, 1.1, my + 4.55, mz, 1.5, 1.3); gull(K, -1.0, my + 4.4, mz, -2, 1.3);
  flag(K, B.W, -1.55, my + 6.5, mz - 0.6, 1.4, 0.7, [0xc86a58, 0xd8ccb0], { pennant: true });
  K.rod([0, my + 1.6, mz], [0.6, my + 3.6, mz + 3.0], 0.09, 0.06, 6);
  // stern gantry
  K.mat(0xa86a48, 'stone');
  const gz = -4.6, gy = dy(0.1);
  for (const s of [-1, 1]) K.rod([s * 1.3, gy, gz + 0.4], [s * 1.0, gy + 3.2, gz - 0.6], 0.1, 0.08, 6);
  K.rod([-1.1, gy + 3.2, gz - 0.6], [1.1, gy + 3.2, gz - 0.6], 0.09, 0.09, 6, { bottom: true });
  gull(K, 0.4, gy + 3.28, gz - 0.6, 3, 1.3);
  // winch
  K.mat(0x6a6a70); K.rod([-0.6, gy + 0.5, -3], [0.6, gy + 0.5, -3], 0.35, 0.35, 10, { bottom: true });
  K.mat(0x6a9a88, 'rope'); K.rod([-0.45, gy + 0.5, -3], [0.45, gy + 0.5, -3], 0.42, 0.42, 10);
  // rigging and hanging net
  K.mat(0xc8b890, 'rope');
  K.tube(sag([0, my + 5, mz], [0, H.sheer(1), len / 2], 0.3, 6), 0.025, 3);
  K.tube(sag([0, my + 5, mz], [0, gy + 3.2, gz - 0.6], 0.8, 8), 0.025, 3);
  for (const s of [-1, 1]) K.tube(sag([s * 1.2, my + 4.4, mz], H.P(0.55, 1, s), 0.2, 5), 0.02, 3);
  net(K, (u, v) => { const x = -1 + 2.6 * u + v * 0.9, z = gz - 0.6 + u * 0.4 - v * 0.8; return [x, gy + 3.1 - v * (2.4 + Math.sin(u * 4) * 0.5), z + Math.sin(u * 7) * 0.1]; }, 10, 8);
  // tattered sail scrap
  withCloth(K, B.W, (W) => {
    W.mat(0xe0d4b8, 'cloth', FX.cloth); W.phase = 0.3; W.swayFn = (x, yy) => Math.max(0, my + 4.4 - yy) * 0.12;
    for (let i = 0; i < 6; i++) { const l = 0.8 + ((i * 7) % 5) * 0.35; W.grid(1, 3, (u, v) => [-1.2 + (i + u * (1 - v * 0.5)) * 0.4, my + 4.35 - v * l, mz + 0.05 + v * 0.2]); }
    W.swayFn = null;
  });
  // weed and barnacles along the waterline
  for (let i = 0; i < count(26); i++) {
    const s = i % 2 ? 1 : -1, t = K.rnd(0.05, 0.9), p = H.P(t, K.rnd(0.25, 0.5), s, -0.03);
    if (i % 3) { K.mat(0xd8d4c8, 'stone'); K.ball(p[0], p[1], p[2], 0.07, 0.07, 0.07, 5, 3); }
    else { K.mat(0x4a8a50, 'leaf', FX.leaf); K.ball(p[0], p[1], p[2], 0.08, 0.25, 0.3, 5, 3, { wob: 0.3 }); }
  }
  K.push(-0.8, dy(0.2), -3.6, 0.4); crate(K, 0.7, 0x9a8468); K.pop();
  K.pop();
  // loose planks
  for (let i = 0; i < 5; i++) { wood(K, i % 2 ? body : bare); K.rbox(-2.6 - K.rnd(0, 0.6), 0.05, -1 + i * 1.1, 0.25, 0.06, 1.4, 0, K.rnd(-1, 1), 0.05, { b: 0 }); }
}
