import { along } from '../../../geo.js';
import { lantern, coneRoof } from '../../../../hd/town/parts.js';
import { routeLantern, barrel, crate } from '../../../../hd/town/props.js';
import { balustrade } from '../../../../hd/world/civic/common.js';
import { picnicTable, milestone, log, stump, mushrooms } from '../../../../hd/world/regions/viridian/props.js';
import { fruitBasket, telescope } from '../../../../hd/world/trails/pallet/props.js';
import { ladder, hive } from '../../../../hd/world/trails/cerulean/props.js';
import { MARK, AT, ROUTE7, ROUTE16 } from '../layout/city.js';
import { FX, CFX, COL, TAU, HP, qn, face, curve, iron, glaze, stone, bx, scroll, finial, plaque } from './city-kit.js';
import { COURT } from './city-paving.js';
import { bench, benchModel, globe, railing, bike, bikeRack, dove, lamp } from './city-props.js';

// Route 7, Linden Walk, the old orchard and the riders' rest on Route 16.

const trail = (X, id) => X.D.trails.find((t) => t.id === id);
const W = (K, x, y, z) => K.world(x, y, z).toArray();

function gazebo(X) {
  const [gx, gz] = MARK.gazebo, r = 3.2, n = 8, H = 3.2, y0 = X.h(gx, gz);
  // one bay faces the Sunbell; bays toward the two arms of the walk stay open too
  const [bxp, bzp] = AT.blooms[1], ab = Math.atan2(bzp - gz, bxp - gx), a0 = ab - TAU / 16;
  const open = new Set([0, 5, 2, 7]);
  const P = (i, rr = r) => { const a = a0 + (i / n) * TAU; return [Math.cos(a) * rr, Math.sin(a) * rr]; };
  X.paving.round(gx, gz, r + 0.6, COURT.round, 0);
  X.put(gx, gz, 0, (K) => {
    stone(K, COL.cream); K.lathe(0, -0.3, 0, [[r + 0.75, 0, 0.8], [r + 0.75, 0.37], [r + 0.5, 0.38], [r + 0.45, 0.3]], 32);
    for (let i = 0; i < n; i++) {
      const [x, z] = P(i), [x2, z2] = P(i + 1), mx = (x + x2) / 2, mz = (z + z2) / 2;
      stone(K, COL.stone); K.box(x, 0.15, z, 0.5, 0.6, 0.5, { b: 0.04 });
      K.mat(COL.white, 'wood'); K.lathe(x, 0.45, z, [[0.16, 0], [0.16, 0.15], [0.11, 0.25], [0.1, H - 0.8], [0.16, H - 0.65], [0.18, H - 0.5]], 8);
      K.beam([x, H, z], [x2, H, z2], 0.18, 0.3, { ext: 0.12 });
      glaze(K, COL.jade); K.beam([x, H + 0.2, z], [x2, H + 0.2, z2], 0.24, 0.1, { ext: 0.14, b: 0 });
      iron(K);
      K.tube(curve([[x, H - 0.9, z], [x + (mx - x) * 0.3, H - 0.35, z + (mz - z) * 0.3], [mx, H - 0.2, mz], [x2 + (mx - x2) * 0.3, H - 0.35, z2 + (mz - z2) * 0.3], [x2, H - 0.9, z2]], 10), 0.035, 4);
      K.push(mx, H - 0.2, mz, Math.atan2(-(z2 - z), x2 - x)); for (const s of [-1, 1]) scroll(K, 0, 0, 0, 0.16, s, HP, 1.1, 0.02); K.pop();
      if (!open.has(i)) {
        railing(K, [x, 0, z], [x2, 0, z2], 0.9, { scrolls: true });
        if (i === 3 || i === 4) { const [sx, sz] = P(i + 0.5, r - 0.6); K.push(sx, 0, sz, face(sx, sz, 0, 0)); benchModel(K); K.pop(); }
        for (const o of [-0.2, 0, 0.2]) { const [px, pz] = P(i + 0.5 + o, r + 1.5); X.flora.mound(gx + px, y0 + 0.15, gz + pz, 0.55, 0.42, 0.55, i % 2 ? 'sun' : 'ivory'); }
      }
      if (i % 2 === 0) X.flora.wrap([W(K, x, 0.4, z), W(K, x * 1.03, 1.8, z * 1.03), W(K, x, H, z)], 0.2, { pal: 7, bloom: 'blush', nb: 0.4 });
    }
    X.flora.wrap(Array.from({ length: 17 }, (_, i) => { const [x, z] = P(i / 2, r + 0.15); return W(K, x, H + 0.05, z); }), 0.22, { pal: 7, bloom: 'blush', nb: 0.45 });
    coneRoof(K, 0, H + 0.35, 0, r + 1.0, 2.8, { seg: n, a0, flat: true, col: COL.jadeDeep, alt: COL.jade, ridge: COL.jadeDark, under: COL.cream, flare: 0.6, tw: 0.6, step: 0.45 });
    // cupola
    K.mat(COL.white, 'wood'); K.cyl(0, H + 2.3, 0, 0.6, 0.6, 0.9, 8, { a0 });
    K.mat(0xffc070, 'plain', CFX.lamp); K.cyl(0, H + 2.55, 0, 0.62, 0.62, 0.4, 8, { a0, top: false });
    glaze(K, COL.jadeDeep); K.lathe(0, H + 3.2, 0, [[0.85, 0], [0.6, 0.3], [0.2, 0.9], [0, 1.1]], 8, { a0 });
    finial(K, 0, H + 4.2, 0, 1.6);
    iron(K); K.rod([0, H + 0.5, 0], [0, H - 0.1, 0], 0.02, 0.02, 4); globe(K, 0, H - 0.35, 0, 0.26);
  }, { y: y0 });
  for (let i = 0; i < n; i++) {
    const [x, z] = P(i), [x2, z2] = P(i + 1);
    X.circ(gx + x, gz + z, 0.25);
    if (!open.has(i)) X.wall(gx + x, gz + z, gx + x2, gz + z2, 0.12);
  }
  X.take(gx, gz, r + 2);
  X.life.push([gx, gz, 9]);

  // linden trees along the walk
  const t = trail(X, 'cel_gazebo');
  for (let i = 0; i < 16; i++) for (const s of [-1, 1]) {
    const p = along(t.pts, 0.08 + (i / 16) * 0.86 + (s > 0 ? 0.025 : 0), s * 5.2);
    if (Math.hypot(p.x - gx, p.z - gz) < 11 || !X.occ.free(p.x, p.z, 2.5)) continue;
    X.tree(i % 5 === 2 ? 'blossom' : 'tree', p.x, p.z, X.rnd(0.85, 1.0), { variant: 0, force: true });
    const q = along(t.pts, 0.1 + (i / 16) * 0.86, s * 2.6);
    if (X.grass(q.x, q.z) > 1 && Math.hypot(q.x - gx, q.z - gz) > 12 && X.kept.free(q.x, q.z, 0.5)) X.plant('flowers', q.x, q.z, 1.1, { tint: [1, 0, 2, 4][i % 4] });
  }
  for (const [u, s] of [[0.3, 1], [0.7, -1]]) { const p = along(t.pts, u, s * 2.6); if (X.grass(p.x, p.z) > 1.5 && Math.hypot(p.x - gx, p.z - gz) > 12) bench(X, p.x, p.z, p.yaw, true, COL.wood); }
  for (const u of [0.12, 0.4, 0.62, 0.9]) { const p = along(t.pts, u, 2.4); if (X.grass(p.x, p.z) > 1 && Math.hypot(p.x - gx, p.z - gz) > 12) lamp(X, p.x, p.z, 0, 0, null, true); }
  // a grand old tree inside the loop
  X.tree('tree', 92, 13, 1.7, { variant: 1, force: true });
  X.take(92, 13, 6);
}

function appleTree(X, x, z, s, col) {
  const y = X.h(x, z), lobes = [[0, 3.1, 0, 1.5]];
  const a0 = X.R() * TAU;
  for (let i = 0; i < 4; i++) { const a = a0 + i * HP; lobes.push([Math.cos(a) * 1.2, 2.5 + X.rnd(-0.1, 0.3), Math.sin(a) * 1.2, 1.05]); }
  for (const [lx, ly, lz, r] of lobes) X.flora.clump(x + lx * s, y + ly * s, z + lz * s, r * s, { pal: 3, size: 0.95, sy: 0.8, sw: 0.06 });
  X.put(x, z, 0, (K) => {
    K.push(0, 0, 0, 0, 0, 0, s);
    K.mat(K.vary(0x7a5a44, 0.1), 'wood');
    K.tube(curve([[0, -0.4, 0], [0.12, 0.7, 0.05], [-0.08, 1.5, 0], [0, 2.6, 0]], 6), (t) => 0.3 - t * 0.18, 7);
    for (const [lx, ly, lz] of lobes.slice(1)) K.tube(curve([[0, 1.4, 0], [lx * 0.5, 1.9, lz * 0.5], [lx, ly, lz]], 4), (t) => 0.13 - t * 0.08, 5);
    K.mat(col, 'plain', FX.gloss);
    for (const [lx, ly, lz, r] of lobes.slice(1)) for (let i = 0; i < qn(4, 2); i++) {
      const a = Math.atan2(lz, lx) + K.rnd(-1.2, 1.2), e = K.rnd(-0.7, 0.3), d = r * 1.12;
      K.col(K.vary(col, 0.12)); K.ball(lx + Math.cos(a) * Math.cos(e) * d, ly + Math.sin(e) * d * 0.8, lz + Math.sin(a) * Math.cos(e) * d, 0.13, 0.12, 0.13, 6, 4);
    }
    for (let i = 0; i < 3; i++) K.ball(Math.cos(i * 2.3) * 1.3, 0.08, Math.sin(i * 2.3) * 1.3, 0.11, 0.1, 0.11, 6, 3);
    K.pop();
  }, { y });
  if (X.edge(x, z) < 1) X.circ(x, z, 0.4); else X.take(x, z, 2);
}

function appleCrate(K, col = 0xe0402e) {
  K.mat(K.vary(0xb88a58, 0.1), 'planks'); K.box(0, 0.22, 0, 0.9, 0.44, 0.6, { b: 0.02, grain: 0 });
  K.mat(col, 'plain', FX.gloss);
  for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) { K.col(K.vary(col, 0.12)); K.ball(-0.3 + i * 0.2, 0.47, -0.18 + j * 0.18, 0.1, 0.1, 0.1, 6, 3); }
}

function orchard(X) {
  const [ox, oz] = MARK.orchard, fruit = [0xe0402e, 0xe0402e, 0xf0a030, 0xa8c840];
  let n = 0;
  for (let i = -4; i <= 4; i++) for (let j = -4; j <= 3; j++) {
    const x = ox + i * 5.5 + (j % 2) * 1.2, z = oz + j * 5.5;
    if (Math.hypot(x - ox, z - oz) > 19) continue;
    const e = X.edge(x, z);
    if (e < 1.2 && !(e < -1.5 && X.kept.free(x, z, 2.5) && Math.hypot(x - ox, z - oz) > 7 && z < oz + 2 && X.grass(x, z) > 2)) continue;
    if (X.R() < 0.12) { if (e > 1) X.put(x, z, 0, (K) => stump(K, 0.4)); continue; }
    appleTree(X, x, z, X.rnd(1.0, 1.25), fruit[n++ % 4]);
  }
  for (const a of [3.3, 3.9, 5.6, 0.2, 2.6]) { const x = ox + Math.cos(a) * 12, z = oz + Math.sin(a) * 12; if (X.occ.free(x, z, 1.5)) appleTree(X, x, z, 1.15, fruit[n++ % 4]); }
  // keep the wild woods off the rows
  for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) X.ctx.take(ox + i * 7, oz + j * 7, 5);
  // props around the clearing
  X.put(84.5, -50, 0.4, (K) => { appleCrate(K); K.push(1, 0, 0.1, 0.2); appleCrate(K, 0xf0a030); K.pop(); K.push(0.4, 0.55, 0, -0.2); appleCrate(K); K.pop(); }, { r: 1 });
  X.put(71.5, -49, 0, (K) => { fruitBasket(K); K.push(0.8, 0, 0.4, 1); fruitBasket(K, 0xa8c840); K.pop(); });
  X.put(85, -56, 0.6, (K) => { barrel(K); K.push(0.8, 0, 0.2); barrel(K, 0.9); K.pop(); }, { r: 0.8 });
  X.put(72, -60.5, 0.5, (K) => hive(K), { r: 0.5 }); X.put(70, -58.5, 0.8, (K) => hive(K), { r: 0.5 });
  X.put(88.5, -53, -HP, (K) => ladder(K, 3));
  X.put(82, -44.5, 0.9, (K) => log(K, 2.6, 0.3), { box: [1.3, 0.3] });
  X.put(83.5, -46, 0, (K) => mushrooms(K, 0, 0, 0, 1.3));
  // weathered fence and a rustic arch at the entrance
  X.world(ox, oz, (K) => {
    let prev = null;
    for (let i = 0; i <= 26; i++) {
      const a = Math.PI * 0.72 + (i / 26) * Math.PI * 1.55, x = ox + Math.cos(a) * 10.6, z = oz + Math.sin(a) * 10.6, y = X.h(x, z);
      if (X.edge(x, z) < -0.5 || (i > 9 && i < 12)) { prev = null; continue; }
      K.mat(K.vary(0x8a7058, 0.12), 'wood'); K.rbox(x, y + 0.5, z, 0.2, 1.6, 0.2, K.rnd(-0.1, 0.1), 0, K.rnd(-0.1, 0.1), { b: 0.03 });
      if (prev && K.R() > 0.15) for (const h of [0.55, 1.0]) { K.mat(K.vary(0xa08868, 0.1), 'wood'); K.beam([prev[0], prev[1] + h, prev[2]], [x, y + h - (K.R() < 0.15 ? 0.4 : 0), z], 0.08, 0.14, { b: 0, ext: 0.2 }); }
      prev = [x, y, z];
    }
  });
  const t = trail(X, 'cel_orchard'), p = along(t.pts, 0.14);
  X.put(p.x, p.z, p.fwd, (K, C) => {
    K.mat(0x8a7058, 'wood');
    for (const s of [-1, 1]) { K.rbox(s * 2.6, 1.8, 0, 0.28, 4.2, 0.28, 0, 0, s * 0.02, { b: 0.03 }); }
    K.rbox(0, 3.8, 0, 6.2, 0.28, 0.28, 0, 0, 0.02, { b: 0.03 });
    K.push(0, 0, 0, Math.PI); plaque(C, 'OLD ORCHARD', 0, 3.35, 0, 2.4, 0.5, { frame: 0x6e5040, bg: '#6a4a30', edge: null, px: 80 }); K.pop();
    X.flora.wrap([W(K, -2.6, 0.5, 0), W(K, -2.6, 3.95, 0), W(K, 0, 4.05, 0), W(K, 2.6, 3.95, 0)], 0.2, { pal: 3, bloom: 'ivory', nb: 0.2 });
  });
  for (const s of [-1, 1]) X.circ(p.x + Math.cos(p.fwd) * s * 2.6, p.z - Math.sin(p.fwd) * s * 2.6, 0.2);
  X.deco(16, (i) => { const a = X.R() * TAU, d = X.rnd(3, 9), x = ox + Math.cos(a) * d, z = oz + Math.sin(a) * d; if (X.kept.free(x, z, 0.3)) X.plant(i % 5 ? 'flowers' : 'mushroom', x, z, 1, { tint: i % 2 ? 6 : 1 }); });
  X.life.push([ox, oz, 9]);
}

function overlook(X) {
  const [ox, oz] = MARK.overlook, y0 = X.h(ox, oz);
  // the view opens westward over the hills
  const view = Math.atan2(0.2, -1);
  X.paving.round(ox, oz, 6.2, COURT.deck);
  X.world(ox, oz, (K) => {
    const N = 9, r = 7.2;
    for (let i = 0; i < N; i++) {
      const a = view - 1.2 + (i / N) * 2.4, b = view - 1.2 + ((i + 1) / N) * 2.4;
      const A = [ox + Math.cos(a) * r, 0, oz + Math.sin(a) * r], B = [ox + Math.cos(b) * r, 0, oz + Math.sin(b) * r];
      A[1] = X.h(A[0], A[2]); B[1] = X.h(B[0], B[2]);
      stone(K, COL.stoneDark, 'masonry'); K.beam([A[0], A[1] - 0.3, A[2]], [B[0], B[1] - 0.3, B[2]], 0.6, 1.0, { ext: 0.2 });
      balustrade(K, [A[0], A[1] + 0.2, A[2]], [B[0], B[1] + 0.2, B[2]], 0.8, COL.cream);
      if (i % 3 === 0) { stone(K, COL.stone); K.box(A[0], A[1] + 0.5, A[2], 0.6, 1.6, 0.6, { b: 0.04 }); if (i % 6 === 0) { iron(K); K.cyl(A[0], A[1] + 1.3, A[2], 0.1, 0.05, 0.5, 6); globe(K, A[0], A[1] + 2.05, A[2], 0.22); } }
    }
    dove(K, ox + Math.cos(view + 0.4) * r, y0 + 1.08, oz + Math.sin(view + 0.4) * r, 1);
  });
  for (let i = 0; i < 9; i++) { const a = view - 1.2 + (i / 9) * 2.4, b = a + 2.4 / 9; X.wall(ox + Math.cos(a) * 7.2, oz + Math.sin(a) * 7.2, ox + Math.cos(b) * 7.2, oz + Math.sin(b) * 7.2, 0.3); }
  // clear the woods in front of the view
  for (let d = 10; d < 44; d += 6) for (let k = -1; k <= 1; k++) X.ctx.take(ox + Math.cos(view + k * 0.35) * d, oz + Math.sin(view + k * 0.35) * d, 6);
  const at = (a, d) => [ox + Math.cos(a) * d, oz + Math.sin(a) * d];
  const out = (a) => face(0, 0, Math.cos(a), Math.sin(a));
  X.put(...at(view, 5.6), out(view), (K) => telescope(K), { r: 0.4 });
  X.put(...at(view + 0.5, 5.6), out(view + 0.5), (K) => telescope(K), { r: 0.4 });
  bench(X, ...at(view - 0.55, 5.2), out(view - 0.55), true, 0x3a78b8);
  // shelter with a picnic table on the north-east side
  const [sx, sz] = at(-0.9, 5.0);
  X.put(sx, sz, out(-0.9) + Math.PI, (K, C) => {
    for (const a of [-1.8, 1.8]) for (const b of [-1.3, 1.3]) { K.mat(COL.woodDark, 'wood'); K.box(a, b > 0 ? 1.4 : 1.2, b, 0.2, b > 0 ? 3.4 : 3.0, 0.2, { b: 0.03 }); }
    K.mat(COL.wood, 'wood'); K.box(0, 3.0, 1.3, 4.2, 0.2, 0.2); K.box(0, 2.6, -1.3, 4.2, 0.2, 0.2);
    K.mat(0x3a78b8, 'shingle'); K.rbox(0, 3.0, 0, 4.6, 0.14, 3.8, -0.15, 0, 0, { b: 0.03 });
    K.mat(COL.wood, 'planks'); K.box(0, 1.3, -1.35, 3.6, 2.4, 0.08, { b: 0 });
    plaque(C, "RIDERS' REST", 0, 3.0, 1.45, 2.8, 0.5, { bg: '#1f5fae', edge: '#ffd040', px: 80 });
    picnicTable(K);
    // route map on the back wall
    K.mat(0xf0e4c0); bx(K, 0, 1.7, -1.3, 1.8, 1.0, 0.02);
    K.mat(0xe8503a); K.tube([[-0.7, 1.4, -1.28], [-0.2, 1.8, -1.28], [0.2, 1.6, -1.28], [0.7, 2.0, -1.28]], 0.03, 3);
    lantern(K, 0, 2.45, 0.6, 1.2);
  }, { box: [1.9, 1.4] });
  bikeRack(X, ...at(0.05, 5.6), out(0.05) + Math.PI, 3, true);
  // drinking fountain and a pump
  X.put(...at(view + 1.05, 5.6), out(view + 1.05) + Math.PI, (K) => {
    glaze(K, 0x3a78b8); K.lathe(0, -0.2, 0, [[0.25, 0], [0.18, 0.3], [0.15, 1.1], [0.35, 1.2], [0.35, 1.28], [0, 1.22]], 10);
    K.mat(0xd0d4dc, 'plain', FX.gloss); K.tube(curve([[0, 1.05, -0.25], [0, 1.3, -0.2], [0, 1.3, -0.05]], 4), 0.025, 4);
    glaze(K, 0xe8503a); K.cyl(0.8, 0, 0, 0.06, 0.06, 1.2, 6); bx(K, 0.8, 1.2, 0, 0.4, 0.05, 0.05);
    iron(K); K.tube(curve([[0.8, 0.2, 0], [1.1, 0.5, 0.1], [0.9, 0.9, 0.05]], 6), 0.015, 3);
  }, { r: 0.5 });
  X.put(...at(-1.65, 6.4), 0.4, (K) => { crate(K, 0.7); K.push(0.8, 0, 0, 0.5); crate(K, 0.6); K.pop(); }, { r: 0.7 });
  // the slope beyond the rail is a meadow of wildflowers framed by birches
  X.deco(70, (i) => { const [x, z] = at(view + X.rnd(-0.6, 0.6), X.rnd(10, 34)); X.plant(i % 9 ? 'flowers' : 'bush', x, z, X.rnd(1.1, 1.8), { tint: [0, 1, 3, 7][Math.floor(i / 6) % 4] }); });
  for (const k of [-1, 1]) for (let i = 0; i < 4; i++) X.tree(i % 2 ? 'birch' : 'blossom', ...at(view + k * (0.75 + i * 0.05), 13 + i * 7), 1.1, { force: true });
}

function roadside(X) {
  // lanterns, fences and milestones along Route 7
  for (let i = 0; i < 12; i++) {
    const u = 0.1 + i * 0.072, s = i % 2 ? 1 : -1, p = along(ROUTE7, u, s * 4.4);
    if (X.ok(p.x, p.z, 0.4, { edge: 0.5 }) && X.D.trailSet.d(p.x, p.z, 6) > 1) X.put(p.x, p.z, p.yaw - HP, (K) => routeLantern(K), { r: 0.25 });
  }
  for (const [u0, u1, s] of [[0.02, 0.14, 1], [0.04, 0.12, -1], [0.62, 0.7, 1], [0.86, 0.95, -1], [0.88, 0.96, 1]]) {
    const pts = []; for (let u = u0; u <= u1; u += 0.02) { const p = along(ROUTE7, u, s * 6.5); if (X.ok(p.x, p.z, 0.6)) pts.push([p.x, p.z]); else if (pts.length) break; }
    if (pts.length < 2) continue;
    X.world(pts[0][0], pts[0][1], (K) => {
      pts.forEach(([x, z], i) => {
        const y = X.h(x, z);
        K.mat(COL.white, 'wood'); K.box(x, y + 0.4, z, 0.2, 1.3, 0.2, { b: 0.03 }); K.ball(x, y + 1.12, z, 0.1, 0.1, 0.1, 6, 4);
        if (i) { const [a, b] = pts[i - 1], ya = X.h(a, b); for (const h of [0.45, 0.85]) K.beam([a, ya + h, b], [x, y + h, z], 0.07, 0.12, { b: 0 }); }
      });
    });
    for (let i = 1; i < pts.length; i++) X.wall(...pts[i - 1], ...pts[i], 0.12);
    X.flora.border(pts.map(([x, z]) => [x, z + 0.7 * -s]), fenceBloom(u0), { w: 0.4, h: 0.35, step: 1.1 });
  }
  for (const [u, s] of [[0.2, -1], [0.75, 1]]) { const p = along(ROUTE7, u, s * 3.6); X.try(p.x, p.z, p.yaw, (K) => milestone(K), { r: 0.4 }); }
  // rest stop in the clearing by the Saffron fork
  X.try(132, -12, 0.5, (K) => picnicTable(K), { box: [1, 0.9], fit: 1.4 });
  bench(X, 126, -13, 0.3, false, COL.wood);
  X.tree('tree', 134, -9, 1.0, { variant: 1 });
  // blossom trees framing the approach to the city
  for (const [x, z] of [[52, -19], [53, -2], [60, -22], [58, 0]]) X.tree('blossom', x, z, 1.0, { variant: 1, force: X.edge(x, z) > 0.5 });
  X.deco(60, (i) => {
    const p = along(ROUTE7, X.R(), (X.R() < 0.5 ? -1 : 1) * X.rnd(3.4, 8));
    if (X.ok(p.x, p.z, 0.3)) X.plant('flowers', p.x, p.z, X.rnd(0.9, 1.3), { tint: [0, 1, 2, 4, 7][Math.floor(p.x / 15) % 5] });
  });
  // Route 16
  for (let i = 0; i < 6; i++) {
    const p = along(ROUTE16, 0.12 + i * 0.13, (i % 2 ? 1 : -1) * 4.6);
    if (X.ok(p.x, p.z, 0.4)) X.put(p.x, p.z, p.yaw - HP, (K) => routeLantern(K), { r: 0.25 });
  }
  const [cx, cz] = AT.cyclist;
  X.try(cx + 2.8, cz + 1.2, 0.6, (K) => { K.push(0, 0, 0, 0, 0.12); bike(K, 0x3a8ad8); K.pop(); }, { r: 0.6, fit: 0.5 });
  X.deco(24, (i) => { const p = along(ROUTE16, X.R(), (X.R() < 0.5 ? -1 : 1) * X.rnd(3.8, 7.5)); if (X.ok(p.x, p.z, 0.3)) X.plant('flowers', p.x, p.z, 1.1, { tint: i % 2 ? 3 : 0 }); });
}
const fenceBloom = (u) => ['sun', 'rose', 'ivory', 'lilac'][Math.floor(u * 10) % 4];

export function buildRoute(X) {
  for (const t of X.D.trails) if (t.path) X.regrass(t);
  gazebo(X);
  orchard(X);
  overlook(X);
  roadside(X);
}
