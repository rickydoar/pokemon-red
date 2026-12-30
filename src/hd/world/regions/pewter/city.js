import { FX } from '../../../town/kit.js';
import { PAL } from '../../../town/parts.js';
import * as P from '../../../town/props.js';
import { QUALITY } from '../../../shared.js';
import { face } from './common.js';
import { PAINTED_GROUND } from './env.js';
import { ST, AUTUMN_FLOWERS, MUMS, wallRun, stoneLantern, brazier, stoneBench, planter, obelisk, banner, prism, cairn, bowl } from './stone.js';
import { serpentStatue, guardianStatue, fossilStatue, wingStatue } from './statues.js';

const arcPts = (cx, cz, r, a0, a1, n = 8) => Array.from({ length: n + 1 }, (_, i) => { const a = a0 + ((a1 - a0) * i) / n; return [cx + Math.cos(a) * r, cz + Math.sin(a) * r]; });
const LEAVES = [0xe0a030, 0xd0702a, 0xc04a2a, 0xe8bc48];

export function leafBit(K, x, y, z, s) {
  K.mat(K.vary(K.pick(LEAVES), 0.1), 'plain', FX.leaf);
  const a = K.R() * 6.28, c = Math.cos(a) * s, d = Math.sin(a) * s, tilt = K.rnd(-0.3, 0.3) * s;
  K.quad(K.v(x - c, y, z - d, 0, 1, 0), K.v(x - d * 0.5 - c * 0.2, y + tilt, z + c * 0.5 - d * 0.2, 0, 1, 0), K.v(x + c * 1.15, y + 0.02, z + d * 1.15, 0, 1, 0), K.v(x + d * 0.5 - c * 0.2, y - tilt, z - c * 0.5 - d * 0.2, 0, 1, 0));
}

/** Concentric rings of flush flagstones. */
function rings(K, r0, r1, cols = ST.cols, y = 0.03, w = 0.6) {
  K.mat(0x77726e, 'stone'); K.lathe(0, 0, 0, [[r1 + 0.12, -0.08], [r1 + 0.04, y - 0.012], [Math.max(0, r0 - 0.1), y - 0.012]], 40);
  const n = Math.max(1, Math.round((r1 - r0) / w)), dw = (r1 - r0) / n;
  for (let j = 0; j < n; j++) {
    const a = r0 + j * dw + 0.025, b = a + dw - 0.05, m = Math.max(6, Math.round((6.2832 * (a + b)) / 2 / 0.9)), off = K.R();
    for (let i = 0; i < m; i++) {
      const t0 = ((i + off) / m) * 6.2832 + 0.025 / b, t1 = ((i + 1 + off) / m) * 6.2832 - 0.025 / b;
      K.mat(K.vary(cols[(i + j) % cols.length], 0.06), 'stone');
      const p = (t, r) => [Math.cos(t) * r, y, Math.sin(t) * r];
      K.face([p(t0, a), p(t1, a), p(t1, b), p((t0 + t1) / 2, b), p(t0, b)], [0, 1, 0]);
    }
  }
}

/** Flush inlaid medallion in the middle of the plaza. No collider. */
function medallion(K) {
  K.mat(0x77726e, 'stone'); K.lathe(0, 0, 0, [[4.6, -0.06], [4.5, 0.02], [0, 0.02]], 48);
  rings(K, 3.7, 4.4, [0xcfc6b6, 0xc2b9aa], 0.035, 0.7);
  rings(K, 2.6, 3.7, [0x8e929c, 0xb9b0a2], 0.035, 0.55);
  rings(K, 2.3, 2.6, [0xc89a50], 0.035, 0.3);
  const oct = (r, y, col) => { K.mat(col, 'stone'); K.face(Array.from({ length: 8 }, (_, i) => [Math.cos(i * 0.7854 + 0.39) * r, y, Math.sin(i * 0.7854 + 0.39) * r]), [0, 1, 0]); };
  oct(2.15, 0.035, 0x7c808a); oct(1.7, 0.042, 0xcfc6b6); oct(0.85, 0.048, 0xc89a50);
}

/** Loose stepping stones from (x0,z0) to (x1,z1). */
function steps(C, x0, z0, x1, z1) {
  const { K } = C, len = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.round(len / 1.1)), ux = (x1 - x0) / len, uz = (z1 - z0) / len;
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n, o = (i % 2 ? 0.2 : -0.2), x = x0 + (x1 - x0) * t - uz * o, z = z0 + (z1 - z0) * t + ux * o, r = K.rnd(0.42, 0.55);
    K.mat(K.vary(K.pick(ST.cols), 0.06), 'stone'); K.lathe(x, C.gy(x, z) - 0.1, z, [[r, 0, 0.7], [r, 0.15], [r * 0.88, 0.19], [0, 0.2]], 8, { a0: K.R() * 3 });
    C.mow(x, z, r, r, 0, 0.3);
  }
}

function masonYard(C) {
  const { K } = C;
  const blocks = [[-1.2, 0, -0.7, 1.3, 0.8, 0.9], [0.2, 0, -0.9, 1.1, 0.8, 0.9], [-0.6, 0.8, -0.8, 1.1, 0.7, 0.8], [1.5, 0, -0.4, 0.9, 0.6, 0.9], [-1.6, 0, 0.6, 0.8, 0.5, 0.7]];
  for (const [x, y, z, w, h, d] of blocks) { K.mat(K.vary(K.pick(ST.cols), 0.06), 'stone'); K.rbox(x, y + h / 2, z, w, h, d, 0, K.rnd(-0.2, 0.2), 0, { b: 0.07, ao: 0.2 }); }
  K.mat(PAL.timber, 'wood'); K.box(0.5, 0.7, 0.8, 1.4, 0.12, 0.8); for (const a of [-1, 1]) for (const b of [-1, 1]) K.box(0.5 + a * 0.55, 0.33, 0.8 + b * 0.3, 0.12, 0.7, 0.12);
  K.mat(ST.carve, 'stone'); K.cyl(0.4, 0.76, 0.8, 0.3, 0.28, 0.5, 12); K.ball(0.4, 1.45, 0.8, 0.25, 0.25, 0.25, 8, 6, { wob: 0.15 });
  K.mat(PAL.timberLight, 'wood'); K.rod([0.9, 0.8, 0.9], [1.15, 0.8, 0.7], 0.025, 0.025, 5); K.rod([1.1, 0.82, 0.62], [1.22, 0.82, 0.78], 0.07, 0.07, 8, { bottom: true });
  K.mat(ST.base, 'stone'); for (let i = 0; i < 12; i++) K.ball(K.rnd(-1, 1.8), 0.03, K.rnd(1.2, 1.8), 0.08, 0.05, 0.07, 5, 3);
  K.mat(PAL.timber, 'wood');
  for (let i = 0; i < 3; i++) { const a = i * 2.09 + 0.5; K.rod([-0.4 + Math.cos(a) * 1.6, 0, -0.7 + Math.sin(a) * 1.3], [-0.4, 3.8, -0.7], 0.08, 0.06, 6); }
  K.mat(PAL.rope, 'rope'); K.rod([-0.4, 3.7, -0.7], [-0.4, 2.4, -0.7], 0.02, 0.02, 4);
  K.mat(ST.trim, 'stone'); K.rbox(-0.4, 2.15, -0.7, 0.6, 0.45, 0.5, 0, 0.4, 0, { b: 0.05 });
}

function pole(C, col) {
  const { K } = C;
  K.mat(ST.base, 'stone'); prism(K, 0, -0.3, 0, [[0.5, 0, 0.7], [0.5, 0.7], [0.4, 0.8], [0, 0.8]]);
  K.mat(PAL.timberDark, 'wood'); K.cyl(0, 0.5, 0, 0.11, 0.08, 5.3, 8);
  K.mat(ST.gold, 'plain', FX.gloss); K.ball(0, 5.9, 0, 0.16, 0.16, 0.16, 8, 6);
  K.mat(ST.bronze, 'plain', FX.gloss); K.rod([0, 5.45, 0], [0, 5.45, 0.2], 0.04, 0.04, 5);
  banner(C, 0, 5.4, 0.22, 1.1, 2.8, col);
}

/** Lookout tower on the hills behind town. */
function tower(W, C) {
  const { K, W: Wc } = C, lift = 7;
  // tall plinth so the beacon clears the rooftops
  K.mat(ST.base, 'masonry'); K.lathe(0, -8, 0, [[5.6, 0, 0.7], [5.0, 8 + lift - 0.6], [4.6, 8 + lift]], 18);
  K.mat(ST.trim, 'stone'); K.lathe(0, lift - 1, 0, [[4.9, 0], [5.25, 0.1], [5.25, 0.5], [4.8, 0.6]], 18);
  K.push(0, lift, 0, 0, 0, 0, 1.15); Wc.push(0, lift, 0, 0, 0, 0, 1.15);
  K.mat(ST.base, 'masonry'); K.lathe(0, -8, 0, [[4.8, 0, 0.7], [4.3, 9], [3.6, 10], [3.2, 20]], 18);
  K.mat(ST.trim, 'stone');
  for (const [y, r] of [[2, 3.7], [7, 3.55]]) K.lathe(0, y, 0, [[r - 0.2, 0], [r + 0.15, 0.1], [r + 0.15, 0.4], [r - 0.2, 0.5]], 18);
  K.lathe(0, 11.5, 0, [[3.2, 0], [4.0, 0.8], [4.0, 1.6], [3.5, 1.6], [3.5, 1.2], [0, 1.2]], 18);
  for (let i = 0; i < 12; i++) { const a = (i / 12) * 6.2832; K.rbox(Math.cos(a) * 3.75, 13.45, Math.sin(a) * 3.75, 1.0, 0.8, 0.55, 0, -a + 1.5708, 0, { b: 0.05 }); }
  for (let i = 0; i < 5; i++) {
    const a = i * 1.2566 + 0.6; K.push(Math.cos(a) * 3.3, 9.3, Math.sin(a) * 3.3, -a + 1.5708);
    K.mat(ST.trim, 'stone'); K.box(0, 0, 0, 0.9, 1.9, 0.2, { b: 0.04 }); K.mat(PAL.glow, 'plain', FX.glow); K.box(0, 0, 0.06, 0.5, 1.4, 0.12, { b: 0 }); K.pop();
  }
  bowl(W, K, 0, 12.7, 0, 1.7);
  K.mat(PAL.timberDark, 'wood'); K.rod([2.7, 12.7, 0], [2.7, 19.5, 0], 0.12, 0.08, 6);
  Wc.push(2.7, 18.4, 0, -0.64); P.flag(Wc, 3.8, 1.9, ST.red, { amp: 0.6 }); Wc.pop();
  K.pop(); Wc.pop();
}

/** Retaining terrace with a balustrade along an arc outside town. */
function terrace(W, C, cx, cz, r, a0, a1, h) {
  const { K } = C, n = Math.round(((a1 - a0) * r) / 3), pts = arcPts(cx, cz, r, a0, a1, n);
  let top = -1e9; for (const [x, z] of arcPts(cx, cz, r + 3, a0, a1, n)) top = Math.max(top, C.gy(x, z));
  top = Math.min(top, h + 2); top = Math.max(top, h);
  for (let i = 0; i < n; i++) {
    const [x0, z0] = pts[i], [x1, z1] = pts[i + 1], mx = (x0 + x1) / 2, mz = (z0 + z1) / 2, len = Math.hypot(x1 - x0, z1 - z0) + 0.1, ry = face(mx, mz, cx, cz);
    K.push(mx, 0, mz, ry);
    K.mat(K.vary(ST.base, 0.04), 'masonry'); K.box(0, (top - 1.5) / 2, -2, len, top + 1.5, 4, { b: 0, ao: 0.35, skip: 'y' });
    K.mat(0x8a8a3c, 'leaf'); K.box(0, top + 0.02, -2.2, len, 0.06, 3.6, { b: 0, skip: 'y' });
    K.mat(ST.trim, 'stone'); K.box(0, top + 0.05, 0, len, 0.25, 0.7, { b: 0.04 }); K.box(0, top + 0.85, 0, len, 0.16, 0.4, { b: 0.03 });
    for (let b = 0; b < 5; b++) K.box(-len / 2 + ((b + 0.5) * len) / 5, top + 0.47, 0, 0.16, 0.65, 0.16, { b: 0, skip: 'yY' });
    if (i % 2 === 0) { K.mat(ST.cols[1], 'stone'); K.box(-len / 2, (top - 1) / 2, 0.15, 0.7, top + 1, 0.5, { b: 0.05 }); K.mat(ST.trim, 'stone'); K.box(-len / 2, top + 0.6, 0, 0.6, 1.1, 0.6, { b: 0.05 }); K.ball(-len / 2, top + 1.35, 0, 0.25, 0.25, 0.25, 8, 5); }
    K.pop();
    W.ctx.take(mx, mz, 3);
  }
  return top;
}

export function buildCity(W) {
  const { G, F, ctx, site } = W, pz = G.PLAZAS.pewter, cx = pz.x, cz = pz.z;
  const toC = (x, z) => face(x, z, cx, cz);
  const trees = [];
  const tree = (kind, x, z, s = 1, reach = 4.5) => { const p = W.find(x, z, 1.2, reach, 2.4); if (p) { ctx.add(kind, p[0], p[1], s, { solid: 0.5, space: 2.4 }); trees.push(p); } return p; };
  const bench = (C, x, z, ry) => W.put(C, x, z, ry, 1.0, (K, c) => { stoneBench(K); c.rect(0, 0, 1.1, 0.35); }, { r: 0 });

  // A monument on its own paved apron, joined to the nearest path.
  const monument = (C, x, z, ry, m, fn, tall) => {
    const p = W.put(C, x, z, ry, m, (K, c) => { fn(K); rings(K, m * 0.9, m + 1.5); c.mow(0, 0, m + 1.2, m + 1.2); }, { r: m, tall, space: m + 1.6 });
    if (!p) return null;
    let best = null, bd = 1e9;
    for (let i = 0; i < 32; i++) { const a = (i / 32) * 6.2832; for (let d = m; d < 14; d += 0.5) { const qx = p[0] + Math.cos(a) * d, qz = p[1] + Math.sin(a) * d; if (G.buildingDist(qx, qz) < 0.5) break; if (G.pathDist(qx, qz) < 0) { if (d < bd) { bd = d; best = [Math.cos(a), Math.sin(a)]; } break; } } }
    if (best) { const [ux, uz] = best; steps(C, p[0] + ux * (m + 1.6), p[1] + uz * (m + 1.6), p[0] + ux * (bd + 0.3), p[1] + uz * (bd + 0.3)); for (let d = m; d < bd; d += 1.5) ctx.take(p[0] + ux * d, p[1] + uz * d, 1.2); }
    return p;
  };

  // ---- plaza ----
  site.chunk(0, 0, 0, 0, (C) => {
    if (!PAINTED_GROUND) C.put(cx, cz, 0, (c) => medallion(c.K));
    monument(C, -13, -198.5, (x, z) => face(x, z, 2, -184), 2.3, (K) => serpentStatue(K, 1.1), 8);
    monument(C, 18.5, -181.5, (x, z) => face(x, z, 6, -186), 2.0, (K) => wingStatue(K, 1.1), 7);
    monument(C, -11, -173.5, (x, z) => face(x, z, 0, -165), 2.0, (K) => fossilStatue(K, 1.05), 5);
    // guardians flanking the gym approach
    W.put(C, -11.5, -190.8, 1.5708, 0.9, (K) => guardianStatue(K, 0.75), { reach: 1.5, r: 0.9, space: 1.2 });
    W.put(C, -12, -181, 1.5708, 0.9, (K) => guardianStatue(K, 0.75), { reach: 3, r: 0.9, space: 1.2 });
    // braziers at the mouths of the square
    for (const [x, z] of [[-4.6, -177.5], [13, -194.6], [-7.2, -198.5], [4.8, -165.5], [-4.8, -165.5], [4.8, -176.5]]) W.put(C, x, z, 0, 0.55, (K) => brazier(W, K, 1.5, 1.1), { reach: 2, space: 1 });
    for (const [x, z, col] of [[-4.8, -161, ST.red], [22, -196, ST.ochre], [27.5, -186.5, ST.red]]) W.put(C, x, z, toC, 0.5, (K, c) => pole(c, col), { reach: 3, r: 0.45, space: 1 });
    // low walls edging the square and avenues
    wallRun(W, C, arcPts(cx, cz, 11.3, -0.8, -0.4, 3), { lamp: true, h: 0.7 });
    wallRun(W, C, arcPts(cx, cz, 11.3, -2.75, -2.25, 3), { lamp: true, h: 0.7 });
    wallRun(W, C, arcPts(cx, cz, 11.3, 2.05, 2.5, 3), { lamp: true, h: 0.7 });
    wallRun(W, C, [[4.6, -168.5], [4.6, -173]], { h: 0.6 });
    wallRun(W, C, [[15.5, -194.8], [20, -195.6]], { h: 0.7, lamp: true });
  }, 220);

  // ---- gardens ----
  site.chunk(0, 0, 0, 0, (C) => {
    W.put(C, 25, -182.5, (x, z) => face(x, z, 20, -190), 2.0, (K, c) => masonYard(c), { r: 1.9, space: 2.8, reach: 5 });
    W.put(C, -22, -200, 0.6, 0.8, (K, c) => { obelisk(K, 4.5); rings(K, 0.9, 2.0); c.mow(0, 0, 1.8, 1.8); }, { r: 0.8, tall: 5, space: 2.4 });
    W.put(C, 5.5, -219.5, 0, 0.8, (K) => obelisk(K, 4), { r: 0.8, space: 1.5 });
    const planted = (kind, x, z, s) => { const p = W.put(C, x, z, 0, 1.4, (K) => planter(K, 1.4, 0.45, AUTUMN_FLOWERS, false), { r: 1.4, space: 2.6, reach: 5 }); if (p) { ctx.add(kind, p[0], p[1], s, { y: F.height(p[0], p[1]) + 0.45 }); trees.push(p); } };
    planted('maple', -9.5, -162.5, 1.1);
    planted('ginkgo', 12, -160, 0.95);
    planted('maple', 27, -200, 1.1);
    planted('autumn', -23, -175.5, 0.95);
    W.put(C, 18, -198.5, 0, 1.1, (K) => planter(K, 1.1, 0.5, MUMS), { reach: 3 });
    W.put(C, -8, -169.5, 0, 0.9, (K) => planter(K, 0.9, 0.5, MUMS), { reach: 2 });
    bench(C, -18, -165.5, (x, z) => face(x, z, -24, -164));
    bench(C, -26, -197, 1.2);
    bench(C, 29, -184.5, 3.14);
    bench(C, 11.5, -166.5, -1.2);
    for (const [x, z] of [[-15, -178], [-20, -171], [-25.5, -195], [30, -198], [13.6, -212], [-15, -207.5], [26, -178]]) W.put(C, x, z, 0, 0.45, (K) => stoneLantern(K, 1.6), { space: 0.8 });
    wallRun(W, C, arcPts(-24, -164, 6.2, -1.6, -0.1, 5), { h: 0.6, lamp: true });
    wallRun(W, C, [[-26, -204], [-21, -204.5], [-15, -205.5]], { h: 0.75, lamp: true });
    wallRun(W, C, [[-28, -178], [-26, -172], [-27, -169]], { h: 0.75 });
    wallRun(W, C, [[16, -165], [21, -164.5], [25, -167]], { h: 0.75, lamp: true });
    W.put(C, 25, -173, 0.4, 0.9, (K) => { P.crate(K, 0.85); K.push(0.1, 0.85, 0, 0.5); P.crate(K, 0.55); K.pop(); K.push(1.0, 0, 0.2); P.barrel(K); K.pop(); }, { r: 0.9 });
    W.put(C, 25, -207, 1.2, 1.6, (K, c) => { P.cart(K); c.rect(0.3, 0, 1.5, 0.9); }, { r: 0, reach: 4 });
    W.put(C, -8, -216, 0, 1.0, (K) => P.woodpile(K, 2), { r: 0.9 });
    W.put(C, 0, -218.5, 0.3, 1.0, (K) => { P.hayBale(K); K.push(1.4, 0, 0.3, 0.8); P.hayBale(K); K.pop(); }, { r: 1.1 });
    W.put(C, 19, -161, 0, 0.5, (K) => cairn(K, 1.1));
  }, 160);

  for (const [k, x, z, s] of [['maple', -27, -201, 1.25], ['autumn', -14, -214, 1.0], ['ginkgo', -29.5, -182, 1], ['autumn', 30, -204, 1.05], ['maple', -19, -177, 1.0], ['ginkgo', 21, -161.5, 0.9], ['maple', 16.5, -214.5, 1.1], ['ginkgo', -15, -161, 0.85], ['autumn', -20, -216, 1.0]]) tree(k, x, z, s);

  // leaf litter under the town trees
  if (!PAINTED_GROUND) site.chunk(0, 0, 0, 0, (C) => {
    const { K } = C;
    for (const [x, z] of trees) for (let i = 0; i < 50 * QUALITY.k; i++) { const a = K.R() * 6.28, d = 1.5 + K.R() * 3, px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d; leafBit(K, px, F.height(px, pz) + (G.pathDist(px, pz) < 0 ? 0.05 : 0.16), pz, 0.12); }
  }, 90);

  const tx = -33, tz = -238;
  // ---- terraces stepping up the northern hillside, parted where the quarry path climbs through ----
  site.chunk(0, 0, 0, 0, (C) => {
    for (const [a0, a1, r, h] of [[4.05, 4.6, 36, 2.2], [4.68, 4.88, 36, 2.2], [5.11, 5.24, 36, 2.2], [5.3, 5.75, 37, 2.0]]) {
      const top = terrace(W, C, cx, cz, r, a0, a1, h);
      const m = a1 - a0 < 0.3 ? 2 : 4;
      for (let i = 1; i < m; i++) { const a = a0 + ((a1 - a0) * i) / m, x = cx + Math.cos(a) * (r + 2.4), z = cz + Math.sin(a) * (r + 2.4), tall = i === 2 && Math.abs(x - cx - (tx - cx) * ((z - cz) / (tz - cz))) > 8; ctx.add(tall ? 'maple' : 'autumnbush', x, z, tall ? 1.0 : 1.3, { y: Math.max(top, F.height(x, z)) }); }
    }
  }, 260);

  site.chunk(tx, F.height(tx, tz), tz, 0, (C) => tower(W, C), 450);
  ctx.take(tx, tz, 8);
  // keep the sightline from the plaza open
  for (let t = 0.1; t < 0.5; t += 0.08) ctx.take(tx + (cx - tx) * t, tz + (cz - tz) * t, 5);
}
