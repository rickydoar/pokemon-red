import { FX } from '../../../town/kit.js';
import { PAL } from '../../../town/parts.js';
import * as P from '../../../town/props.js';
import { face } from './common.js';
import { ST, AUTUMN_FLOWERS, MUMS, wallRun, stoneLantern, brazier, stoneBench, planter, serpentStatue, guardianStatue, fossilStatue, wingStatue, obelisk, banner, prism, cairn, bowl } from './stone.js';

const arcPts = (cx, cz, r, a0, a1, n = 8) => Array.from({ length: n + 1 }, (_, i) => { const a = a0 + ((a1 - a0) * i) / n; return [cx + Math.cos(a) * r, cz + Math.sin(a) * r]; });

/** Flush inlaid medallion in the middle of the plaza. No collider. */
function medallion(K) {
  const ring = (r0, r1, n, cols, y, gap = 0.02) => {
    for (let i = 0; i < n; i++) {
      const a0 = (i / n) * 6.2832 + gap / r1, a1 = ((i + 1) / n) * 6.2832 - gap / r1;
      K.mat(K.vary(cols[i % cols.length], 0.05), 'stone');
      const p = (a, r) => [Math.cos(a) * r, y, Math.sin(a) * r];
      K.face([p(a0, r0), p(a1, r0), p(a1, r1), p((a0 + a1) / 2, r1), p(a0, r1)], [0, 1, 0]);
    }
  };
  K.mat(0x8a847e, 'stone'); K.lathe(0, 0, 0, [[4.3, -0.05], [4.2, 0.025], [0, 0.025]], 40);
  ring(3.5, 4.1, 28, [0xcfc6b6, 0xc2b9aa], 0.035);
  ring(2.5, 3.45, 16, [0x8e929c, 0xb9b0a2], 0.035);
  ring(2.2, 2.45, 24, [0xc89a50], 0.035, 0.01);
  const oct = (r, y, col) => { K.mat(col, 'stone'); K.face(Array.from({ length: 8 }, (_, i) => [Math.cos(i * 0.7854 + 0.39) * r, y, Math.sin(i * 0.7854 + 0.39) * r]), [0, 1, 0]); };
  oct(2.05, 0.035, 0x7c808a); oct(1.6, 0.042, 0xcfc6b6); oct(0.8, 0.048, 0xc89a50);
}

function masonYard(C) {
  const { K } = C;
  const blocks = [[-1.2, 0, -0.6, 1.3, 0.8, 0.9], [0.2, 0, -0.8, 1.1, 0.8, 0.9], [-0.6, 0.8, -0.7, 1.1, 0.7, 0.8], [1.5, 0, -0.3, 0.9, 0.6, 0.9], [-1.6, 0, 0.6, 0.8, 0.5, 0.7]];
  for (const [x, y, z, w, h, d] of blocks) { K.mat(K.vary(K.pick(ST.cols), 0.06), 'stone'); K.rbox(x, y + h / 2, z, w, h, d, 0, K.rnd(-0.2, 0.2), 0, { b: 0.07, ao: 0.2 }); }
  // half-carved column drum on a trestle
  K.mat(PAL.timber, 'wood'); K.box(0.5, 0.7, 0.8, 1.4, 0.12, 0.8); for (const a of [-1, 1]) for (const b of [-1, 1]) K.box(0.5 + a * 0.55, 0.33, 0.8 + b * 0.3, 0.12, 0.7, 0.12);
  K.mat(ST.carve, 'stone'); K.cyl(0.4, 0.76, 0.8, 0.3, 0.28, 0.5, 12); K.ball(0.4, 1.45, 0.8, 0.25, 0.25, 0.25, 8, 6, { wob: 0.15 });
  K.mat(PAL.timberLight, 'wood'); K.rod([0.9, 0.8, 0.9], [1.15, 0.8, 0.7], 0.025, 0.025, 5); K.rod([1.1, 0.82, 0.62], [1.22, 0.82, 0.78], 0.07, 0.07, 8, { bottom: true });
  K.mat(ST.base, 'stone'); for (let i = 0; i < 10; i++) K.ball(K.rnd(-1, 1.8), 0.03, K.rnd(0.9, 1.6), 0.08, 0.05, 0.07, 5, 3);
  // hoist
  K.mat(PAL.timber, 'wood');
  for (let i = 0; i < 3; i++) { const a = i * 2.09 + 0.5; K.rod([-0.4 + Math.cos(a) * 1.5, 0, -0.6 + Math.sin(a) * 1.3], [-0.4, 3.6, -0.6], 0.08, 0.06, 6); }
  K.mat(PAL.rope, 'rope'); K.rod([-0.4, 3.5, -0.6], [-0.4, 2.3, -0.6], 0.02, 0.02, 4);
  K.mat(ST.trim, 'stone'); K.rbox(-0.4, 2.05, -0.6, 0.6, 0.45, 0.5, 0, 0.4, 0, { b: 0.05 });
}

/** Banner pole. */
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
  const { K, W: Wc } = C;
  K.mat(ST.base, 'masonry'); K.lathe(0, -6, 0, [[4.6, 0, 0.7], [4.2, 7], [3.5, 8], [3.1, 18]], 16);
  K.mat(ST.trim, 'stone');
  for (const [y, r] of [[2, 3.6], [7, 3.45]]) K.lathe(0, y, 0, [[r - 0.2, 0], [r + 0.15, 0.1], [r + 0.15, 0.4], [r - 0.2, 0.5]], 16);
  K.lathe(0, 11.5, 0, [[3.1, 0], [3.9, 0.8], [3.9, 1.6], [3.4, 1.6], [3.4, 1.2], [0, 1.2]], 16);
  for (let i = 0; i < 12; i++) { const a = (i / 12) * 6.2832; K.rbox(Math.cos(a) * 3.65, 13.45, Math.sin(a) * 3.65, 1.0, 0.8, 0.55, 0, -a + 1.5708, 0, { b: 0.05 }); }
  K.mat(PAL.glow, 'plain', FX.glow);
  for (let i = 0; i < 5; i++) { const a = i * 1.2566; K.rbox(Math.cos(a) * 3.25, 9.3, Math.sin(a) * 3.25, 0.5, 1.4, 0.2, 0, -a + 1.5708, 0, { b: 0 }); }
  bowl(W, K, 0, 12.7, 0, 1.6);
  K.mat(PAL.timberDark, 'wood'); K.rod([2.6, 12.7, 0], [2.6, 19, 0], 0.12, 0.08, 6);
  Wc.push(2.6, 18, 0, -0.64); P.flag(Wc, 3.5, 1.8, ST.red, { amp: 0.6 }); Wc.pop();
}

export function buildCity(W) {
  const { G, F, ctx, site } = W, pz = G.PLAZAS.pewter, cx = pz.x, cz = pz.z;
  const toC = (x, z) => face(x, z, cx, cz);
  const tree = (kind, x, z, s = 1, reach = 3) => { const p = W.find(x, z, 1.2, reach, 2.2); if (p) ctx.add(kind, p[0], p[1], s, { solid: 0.5, space: 2.2 }); return p; };

  // ---- plaza ----
  site.chunk(0, 0, 0, 0, (C) => {
    C.put(cx, cz, 0, (c) => medallion(c.K));
    // hero statues around the square
    W.put(C, -11.5, -197.5, toC, 2.3, (K) => serpentStatue(K, 1.15), { r: 2.2, tall: 7, space: 3.5 });
    W.put(C, 17, -182, (x, z) => face(x, z, 4, -176), 2.0, (K) => wingStatue(K, 1.1), { r: 1.9, tall: 6, space: 3.5 });
    W.put(C, -10, -174.5, (x, z) => face(x, z, 0, -166), 2.0, (K) => fossilStatue(K, 1.05), { r: 1.9, tall: 5, space: 3.2 });
    // guardians flanking the gym approach
    W.put(C, -11.3, -190.6, 1.5708, 0.9, (K) => guardianStatue(K, 0.8), { reach: 1.5, r: 0.9, space: 1.1 });
    W.put(C, -11.8, -181.2, 1.5708, 0.9, (K) => guardianStatue(K, 0.8), { reach: 1.5, r: 0.9, space: 1.1 });
    // braziers at the mouths of the square
    for (const [x, z] of [[-4.6, -176.8], [12.5, -184.8], [13, -194.5], [-7.5, -197.8], [5, -166.5], [-4.8, -166.5]]) W.put(C, x, z, 0, 0.55, (K) => brazier(W, K, 1.5, 1.1), { reach: 2.5, space: 1 });
    for (const [x, z, col] of [[-4.8, -171], [21, -185.2], [22, -195.5, ST.ochre], [-7.5, -200.5, ST.ochre]]) W.put(C, x, z, toC, 0.5, (K, c) => pole(c, col || ST.red), { reach: 2.5, r: 0.45, space: 1 });
    // curved low walls
    wallRun(W, C, arcPts(cx, cz, 11.2, -0.75, -0.35, 3), { lamp: true, h: 0.7 });
    wallRun(W, C, arcPts(cx, cz, 11.2, -2.75, -2.2, 3), { lamp: true, h: 0.7 });
    wallRun(W, C, arcPts(cx, cz, 11.2, 2.0, 2.5, 3), { lamp: true, h: 0.7 });
    wallRun(W, C, arcPts(cx, cz, 11.2, 0.25, 0.5, 2), { lamp: true, h: 0.7 });
    // avenue walls
    wallRun(W, C, [[-4.2, -160.5], [-4.2, -164.5]], { lamp: true });
    wallRun(W, C, [[15, -184.6], [19.5, -184.9]], { h: 0.7 });
    wallRun(W, C, [[15.5, -194.6], [20, -194.9]], { h: 0.7, lamp: true });
    W.put(C, 6.2, -169.5, -1.5708, 1.0, (K) => planter(K, 1.0, 0.5, MUMS), { reach: 2 });
    W.put(C, 24, -183.5, 3.14, 1.0, (K, c) => { stoneBench(K); c.rect(0, 0, 1.1, 0.35); }, { r: 0 });
    W.put(C, 26, -197, 0.3, 1.0, (K, c) => { stoneBench(K); c.rect(0, 0, 1.1, 0.35); }, { r: 0 });
  }, 220);

  // ---- gardens ----
  site.chunk(0, 0, 0, 0, (C) => {
    W.put(C, 13.5, -180.8, (x, z) => face(x, z, 8, -180), 2.0, (K, c) => masonYard(c), { r: 1.9, space: 2.6, reach: 4 });
    W.put(C, -19, -199.5, 0.6, 0.8, (K) => obelisk(K, 4.5), { r: 0.8, tall: 5, space: 2 });
    W.put(C, 10.5, -213, 0, 0.8, (K) => obelisk(K, 4), { r: 0.8, space: 1.5 });
    const planted = (kind, x, z, s) => { const p = W.put(C, x, z, 0, 1.4, (K) => planter(K, 1.4, 0.45, AUTUMN_FLOWERS, false), { r: 1.4, space: 2.5 }); if (p) ctx.add(kind, p[0], p[1], s, { y: F.height(p[0], p[1]) + 0.45 }); };
    planted('maple', -9, -162.5, 0.95);
    planted('ginkgo', 13, -163.5, 0.95);
    planted('ginkgo', -16, -196, 0.9);
    planted('maple', 27, -181, 1.0);
    planted('autumn', -24, -176, 1.0);
    W.put(C, -17.5, -166, (x, z) => face(x, z, -24, -164), 1.0, (K, c) => { stoneBench(K); c.rect(0, 0, 1.1, 0.35); }, { r: 0 });
    W.put(C, -14.5, -200.8, 0.8, 1.0, (K, c) => { stoneBench(K); c.rect(0, 0, 1.1, 0.35); }, { r: 0 });
    for (const [x, z] of [[-13.5, -177.5], [-20, -172], [-25, -196], [27, -185], [28, -199], [11, -207], [-14, -205], [14, -159.5], [-13, -159]]) W.put(C, x, z, 0, 0.45, (K) => stoneLantern(K, 1.6), { space: 0.8 });
    wallRun(W, C, [[-22, -178], [-26, -176.5], [-29, -177]], { h: 0.75 });
    wallRun(W, C, arcPts(-24, -164, 6.2, -1.5, -0.2, 5), { h: 0.6, lamp: true });
    wallRun(W, C, [[-23, -204], [-18, -203.5], [-14, -204]], { h: 0.75, lamp: true });
    W.put(C, 24.5, -177, 0.4, 0.9, (K, c) => { P.crate(K, 0.85); K.push(0.1, 0.85, 0, 0.5); P.crate(K, 0.55); K.pop(); K.push(1.0, 0, 0.2); P.barrel(K); K.pop(); }, { r: 0.9 });
    W.put(C, 24, -209, 1.2, 1.6, (K, c) => { P.cart(K); c.rect(0.3, 0, 1.5, 0.9); }, { r: 0, reach: 4 });
    W.put(C, -8, -216, 0, 1.0, (K) => P.woodpile(K, 2), { r: 0.9 });
    W.put(C, 4, -216.5, 0.3, 1.0, (K) => { P.hayBale(K); K.push(1.4, 0, 0.3, 0.8); P.hayBale(K); K.pop(); }, { r: 1.1 });
    W.put(C, -28, -190, 0, 0.5, (K) => cairn(K, 1.2));
    W.put(C, 20, -162, 0, 0.5, (K) => cairn(K, 1.1));
  }, 160);

  for (const [k, x, z, s] of [['maple', -26, -201, 1.1], ['autumn', -17, -211, 1.1], ['ginkgo', -29, -183, 1], ['autumn', 29, -202, 1.05], ['maple', -21, -174, 0.9], ['ginkgo', 18, -160, 0.9], ['autumn', -2, -217.5, 1], ['maple', 12, -216, 0.95], ['ginkgo', -12, -168, 0.85], ['autumn', 23, -180.5, 0.9]]) tree(k, x, z, s);

  // ---- terraced rampart around the northern half ----
  site.chunk(0, 0, 0, 0, (C) => {
    const segs = [[2.75, 3.35], [3.95, 4.45], [4.5, 5.0], [5.05, 5.55]];
    for (const [a0, a1] of segs) {
      const pts = arcPts(cx, cz, 35.5, a0, a1, 6);
      wallRun(W, C, pts, { h: 1.8, th: 1.2, step: 3, force: true, solid: false, cheap: true, lamp: true, every: 2 });
      for (const [x, z] of pts) ctx.take(x, z, 2.2);
    }
  }, 260);

  // watchtower on the north-east hill
  const tx = 30, tz = -246;
  site.chunk(tx, F.height(tx, tz), tz, 0, (C) => tower(W, C), 450);
  ctx.take(tx, tz, 7);
}
