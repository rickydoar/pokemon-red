import { SignAtlas } from '../../../../hd/town/tex.js';
import { mesh, signMat } from '../../../../hd/town/mat.js';
import { label, tuft, leaf } from '../../../../hd/town/parts.js';
import { Kit, seg, C, S, BLOOMS, RAINBOW, TILE, TAU, HP, iron, gold, stoneM, wood, jewel, curve, slab, blossom, petal, shrub, pot, mix, mul } from './gym-kit.js';
import { flowerBed } from './gym-bower.js';
import { STATUES, BEDS } from './gym-plan.js';

// Gym statues, the cuttable tree and the entrance hall.

const CARVE = 0xcfc8b8;

/** Carved leaf, thick enough to read as stone. */
function carvedLeaf(K, x, y, z, a, len, wid, rise, curl, col) {
  const c = Math.cos(a), s = Math.sin(a);
  K.mat(col, 'stone');
  K.grid(4, 6, (u, v) => {
    const e = u * 2 - 1, w = e * wid * Math.sin(Math.PI * Math.min(0.98, v * 0.95 + 0.05)), f = len * v;
    return [x + c * f - s * w, y + len * (rise * v + curl * v * v) - Math.abs(e) * wid * 0.35, z + s * f + c * w, 0.75 + v * 0.3 - Math.abs(e) * 0.1];
  }, { two: true });
}

/** Gym statue: a sprout guardian on a plinth, facing +Z. */
function statue(G, T, rect, s) {
  const { K, L } = G, sd = Math.sign(s.x);
  K.push(s.x, 0, s.z, -sd * 0.3);
  const oct = (r) => Array.from({ length: 8 }, (_, i) => [Math.cos((i + 0.5) * TAU / 8) * r, Math.sin((i + 0.5) * TAU / 8) * r]);
  stoneM(K, C.stoneDark); slab(K, oct(0.78), -0.05, 0.2, { b: 0.04 });
  stoneM(K, C.stone); slab(K, oct(0.68), 0.2, 0.32, { b: 0.03 });
  stoneM(K, C.cream); K.box(0, 0.72, 0, 0.96, 0.8, 0.96, { b: 0.04, ao: 0.25 });
  stoneM(K, C.stone); for (const a of [-1, 1]) for (const b of [-1, 1]) K.box(a * 0.46, 0.72, b * 0.46, 0.14, 0.8, 0.14, { b: 0.03 });
  stoneM(K, C.stone); K.box(0, 1.17, 0, 1.14, 0.12, 1.14, { b: 0.04 });
  stoneM(K, C.cream); K.box(0, 1.27, 0, 1.02, 0.1, 1.02, { b: 0.03 });
  // plaque
  gold(K); K.box(0, 0.74, 0.49, 0.8, 0.5, 0.04, { b: 0.015 });
  T.M.copy(K.M); T.NM.copy(K.NM); label(T, rect, 0, 0.74, 0.515, 0.72, 0.42);
  // inlaid rainbow studs around the cap
  for (let i = 0; i < 7; i++) { jewel(K, RAINBOW[i], i / 7); K.box(-0.42 + i * 0.14, 1.17, 0.575, 0.1, 0.06, 0.03, { b: 0 }); }
  K.phase = 0;

  K.push(0, 1.32, 0, 0, -0.12, 0, 1.3);
  const y = 0, carve = (k = 1) => K.mat(mul(CARVE, k), 'stone');
  carve(0.92);
  for (const e of [-1, 1]) K.ball(e * 0.2, y + 0.08, 0.1, 0.14, 0.1, 0.18, 10, 6);
  carve();
  K.ball(0, y + 0.52, 0, 0.44, 0.46, 0.42, seg(20, 12), seg(14, 8), { ao: 0.3 });
  K.mat(0x6a6670, 'stone');
  for (const e of [-1, 1]) K.ball(e * 0.15, y + 0.6, 0.385, 0.045, 0.075, 0.03, 8, 6);
  K.tube(curve([[-0.09, y + 0.44, 0.405], [0, y + 0.4, 0.42], [0.09, y + 0.44, 0.405]], 6), 0.016, 4);
  if (sd < 0) {
    // sprouting leaves
    for (let i = 0; i < 5; i++) carvedLeaf(K, 0, y + 0.88, 0, i * 1.2566 + 0.94, 0.62, 0.22, 1.7 - (i % 2) * 0.4, -1.2, mix(CARVE, 0x6aa070, 0.65));
    carvedLeaf(K, 0, y + 0.9, 0, -1.57, 0.25, 0.18, 3.4, -0.8, mix(CARVE, 0x6aa070, 0.65));
  } else {
    // a great bloom for a crown
    K.push(0, y + 0.95, -0.12, 0, -0.3);
    for (let i = 0; i < 5; i++) {
      const a = i * 1.2566 + 1.57;
      carvedLeaf(K, 0, 0, 0, a, 0.72, 0.34, 0.7, -0.8, mix(CARVE, 0xd88a8a, 0.55));
      carve(1.1); K.ball(Math.cos(a) * 0.42, 0.1, Math.sin(a) * 0.42, 0.07, 0.03, 0.07, 8, 4);
    }
    carve(1.05); K.lathe(0, 0, 0, [[0.2, 0], [0.22, 0.15], [0.16, 0.25], [0.08, 0.22], [0, 0.18]], 12);
    gold(K); K.ball(0, 0.22, 0, 0.09, 0.06, 0.09, 8, 5);
    K.pop();
    for (const e of [-1, 1]) { carve(); K.ball(e * 0.46, y + 0.42, 0.05, 0.13, 0.1, 0.11, 8, 6); }
  }
  K.pop();
  // garland of real flowers around the plinth
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU;
    if (Math.sin(a) > 0.75) continue;
    const p = K.world(Math.cos(a) * 0.85, 0.1, Math.sin(a) * 0.85);
    L.use('green').card(p.x, p.y + 0.05, p.z, Math.cos(a), 1, Math.sin(a), 0.45, TILE.leaf2, 0.9, 0.05);
    blossom(K, Math.cos(a) * 0.88, 0.3, Math.sin(a) * 0.88, 0.11, RAINBOW[i % 8], [Math.cos(a) * 0.5, 1, Math.sin(a) * 0.5]);
  }
  K.pop();
}

function bench(K, x, z, ry) {
  K.push(x, 0, z, ry);
  iron(K);
  for (const e of [-0.8, 0.8]) {
    K.tube(curve([[e, 0, 0.28], [e, 0.25, 0.2], [e, 0.45, 0.25], [e, 0.68, 0.3], [e, 0.7, 0.05], [e, 0.68, -0.22]], 10), 0.03, 5);
    K.tube(curve([[e, 0, -0.3], [e, 0.4, -0.2], [e, 0.95, -0.32]], 6), 0.03, 5);
    K.rod([e, 0.42, -0.22], [e, 0.42, 0.25], 0.03, 0.03, 4);
  }
  wood(K, C.woodLight);
  for (let i = 0; i < 4; i++) K.box(0, 0.46, -0.18 + i * 0.13, 1.8, 0.04, 0.11, { b: 0.01 });
  for (let i = 0; i < 3; i++) K.rbox(0, 0.62 + i * 0.14, -0.25 - i * 0.03, 1.8, 0.1, 0.04, -0.2, 0, 0, { b: 0.01 });
  K.pop();
}

function wateringCan(K, x, y, z, ry) {
  K.push(x, y, z, ry, 0, 0, 1.3);
  K.mat(0x5aa890, 'plain', S.enamel);
  K.cyl(0, 0, 0, 0.16, 0.14, 0.3, 12);
  K.rod([0.12, 0.08, 0], [0.42, 0.36, 0], 0.03, 0.02, 6);
  K.rod([0.41, 0.35, 0], [0.47, 0.41, 0], 0.03, 0.07, 8);
  K.tube(curve([[0.08, 0.3, 0], [-0.05, 0.45, 0], [-0.24, 0.3, 0], [-0.15, 0.1, 0]], 8), 0.018, 4);
  K.pop();
}

/** Potting table against the west wall. */
function pottingTable(G, x, z) {
  const { K } = G;
  K.push(x, 0, z, HP);
  wood(K);
  for (const a of [-1, 1]) for (const b of [-1, 1]) K.box(a * 1.0, 0.45, b * 0.3, 0.08, 0.9, 0.08, { b: 0.01 });
  K.mat(C.woodLight, 'planks'); K.box(0, 0.92, 0, 2.3, 0.07, 0.8, { b: 0.02 }); K.box(0, 0.3, 0, 2.1, 0.05, 0.65, { b: 0.01 });
  wood(K); K.box(0, 1.25, -0.38, 2.3, 0.6, 0.05, { b: 0.01 });
  for (let i = 0; i < 4; i++) { K.mat(C.terra, 'clay'); K.lathe(-0.8 + (i % 2) * 0.02, 0.33 + i * 0.08, 0, [[0.1, 0], [0.15, 0.2], [0.13, 0.2]], 10); }
  K.mat(0xc8b088, 'cloth'); K.ball(0.5, 0.48, 0, 0.35, 0.18, 0.25, 8, 5, { wob: 0.1 });
  // seed tray
  K.mat(0x4a4a50); K.box(0.45, 0.99, 0.05, 0.7, 0.07, 0.45, { b: 0.01 });
  for (let i = 0; i < 8; i++) { K.mat(0x8ac850, 'plain', S.leaf); K.ball(0.2 + (i % 4) * 0.17, 1.07, -0.05 + (i >> 2) * 0.2, 0.06, 0.05, 0.06, 6, 4); }
  const spots = [[-0.85, 0], [-0.35, 0.05]].map(([a, b]) => K.world(a, 0.955, b));
  const can = K.world(1.5, 0, 0.1);
  K.pop();
  pot(G, spots[0].x, spots[0].y, spots[0].z, 0.6, 'flower', BLOOMS.sun);
  pot(G, spots[1].x, spots[1].y, spots[1].z, 0.55, 'leaf');
  wateringCan(K, can.x, 0, can.z, 0.6);
}

/** Colliders for the hall furniture: [x, z, r] or [x, z, hw, hd]. */
export const HALL_COLS = [
  [-14.5, 18.6, 0.45, 1.2], [-11.2, 17.35, 0.95, 0.35], [5.2, 21.55, 1.6, 0.45], [-5.2, 21.55, 1.6, 0.45],
  [-2.9, 21.5, 0.4], [2.9, 21.5, 0.4], [-3.3, 17.15, 0.35], [3.3, 17.15, 0.35], [-14.1, 20.3, 0.6], [14.2, 21.2, 0.7],
];

export function buildHall(G) {
  const { K } = G;
  const atlas = new SignAtlas(1024, 512), T = new Kit(3);
  const style = { bg: '#2f6a58', fg: '#fff4d8', edge: '#e8b85a' };
  const rects = ['CELADON', 'ERIKA'].map((t) => atlas.add(t, 0.72 / 0.42, { ...style, size: 0.5 }, 200));
  STATUES.forEach((s, i) => statue(G, T, rects[i % 2], s));

  // name board on the gate arch
  const big = atlas.add('CELADON GYM', 5, { ...style, icon: 'ball' }, 160);
  K.push(0, 3.75, 16.7, 0, -0.5);
  gold(K); K.box(0, 0, 0, 3.0, 0.72, 0.1, { b: 0.04 });
  T.M.copy(K.M); T.NM.copy(K.NM); label(T, big, 0, 0, 0.06, 2.85, 0.57);
  K.pop();
  iron(K, C.ivory); for (const e of [-1, 1]) K.rod([e * 1.2, 3.75, 16.65], [e * 1.2, 3.93, 15.4], 0.035, 0.035, 4);

  pottingTable(G, -14.5, 18.6);
  bench(K, -11.2, 17.35, 0);
  flowerBed(G, BEDS[4], [[2, BLOOMS.rose], [0, BLOOMS.white], [4, BLOOMS.violet]]);
  flowerBed(G, BEDS[5], [[1, BLOOMS.sun], [5, BLOOMS.rose]]);
  for (const sd of [-1, 1]) flowerBed(G, sd < 0 ? [-6.8, 21.1, -3.6, 22] : [3.6, 21.1, 6.8, 22], [[2, BLOOMS.blush], [6, BLOOMS.white], [3, BLOOMS.sky]], { tall: false });

  // potted topiaries flanking the door and the gate
  for (const sd of [-1, 1]) {
    pot(G, sd * 2.9, 0, 21.5, 1.25, 'ball', null, 0x3a6ab0);
    pot(G, sd * 3.3, 0, 17.15, 1.1, 'rose', BLOOMS.rose, 0xe8e0d0);
  }
  pot(G, -14.3, 0, 20.2, 1.3, 'leaf');
  pot(G, -13.6, 0, 20.5, 0.9, 'fern');
  pot(G, 14.4, 0, 21.4, 1.3, 'leaf', null, 0x3a6ab0);
  pot(G, 13.6, 0, 21.55, 0.9, 'flower', BLOOMS.violet);
  pot(G, 14.5, 0, 20.6, 0.85, 'fern');
  shrub(G, 7.2, 0, 17.1, 0.4, BLOOMS.sun, { n: 4 });
  shrub(G, -7.4, 0, 17.1, 0.4, BLOOMS.sun, { n: 4 });

  const m = mesh(T, signMat(atlas.texture()), { cast: false }); m.name = 'gym-signs';
  return m;
}

// ---------- the cut tree ----------
/** Tier of long pointed leaves, the look of a tree that Cut can clear. */
function tier(K, y, r, n, lift, c0, c1, rot = 0) {
  for (let i = 0; i < n; i++) {
    const a = rot + (i / n) * TAU + K.rnd(-0.12, 0.12), l = r * K.rnd(0.9, 1.1);
    petal(K, 0, y, 0, a, l, l * 0.55, lift, -0.75, c0, K.vary(c1, 0.06), { nv: 4, cup: -0.35 });
  }
}

/** Built in model space; the block scales it by 1.2 and spans about 4 m. */
export function cutTree(K) {
  const lo = 0x5f9420, hi = 0xdcec48, mid = 0xa0c830, bark = 0xb07a44;
  // slender trunk leaning back so the high camera sees it below the crown
  const trunk = [[0, -0.1, 0.45], [0.06, 0.45, 0.4], [-0.06, 0.95, 0.25], [0.03, 1.5, 0.0], [0, 2.1, -0.3]];
  K.mat(bark, 'wood');
  K.tube(curve(trunk, 12), (t) => 0.19 - t * 0.11 + (t < 0.1 ? (0.1 - t) * 1.4 : 0), 10, { k: (t) => 0.8 + t * 0.3 });
  for (let i = 0; i < 5; i++) { const a = i * 1.26; K.tube(curve([[0, 0.2, 0.45], [Math.cos(a) * 0.28, 0.06, 0.45 + Math.sin(a) * 0.28], [Math.cos(a) * 0.5, -0.02, 0.45 + Math.sin(a) * 0.45]], 4), (t) => 0.09 - t * 0.07, 5); }
  // a glowing dashed cut line and a red bow
  K.push(0.03, 0.6, 0.36, 0, -0.25, 0.2);
  for (let i = 0; i < 8; i++) { K.mat(i % 2 ? 0x5a3420 : 0xfff4c8, 'plain', i % 2 ? 0 : S.glow); if (!(i % 2)) K.k = 0.6; K.lathe(0, -0.05, 0, [[0.185, 0], [0.19, 0.05], [0.18, 0.1]], 3, { a0: (i / 8) * TAU, arc: TAU / 8 }); }
  K.pop();
  K.push(-0.05, 1.02, 0.23, 0, -0.3);
  K.mat(0xf03a3a, 'cloth');
  K.lathe(0, -0.07, 0, [[0.17, 0], [0.18, 0.07], [0.165, 0.14]], 12);
  K.ball(0, 0, 0.2, 0.07, 0.07, 0.06, 6, 4);
  for (const e of [-1, 1]) {
    K.push(e * 0.17, 0.04, 0.21, 0, 0, e * 0.3); K.ball(0, 0, 0, 0.15, 0.1, 0.04, 8, 5); K.pop();
    K.grid(1, 4, (u, v) => [e * (0.04 + v * 0.22) + (u - 0.5) * 0.1, -v * 0.3, 0.22 + v * 0.1], { two: true });
  }
  K.pop();
  // side limbs reaching across the gap
  for (const e of [-1, 1]) {
    K.mat(bark, 'wood');
    K.tube(curve([[0, 1.35, 0.1], [e * 0.5, 1.4, 0.05], [e * 0.95, 1.5, -0.05], [e * 1.3, 1.75, -0.1]], 8), (t) => 0.09 - t * 0.05, 6);
    K.push(e * 1.3, 1.65, -0.1, 0, 0, -e * 0.25, [1.1, 1.1, 0.85]);
    K.mat(mid, 'leaf', S.leaf); tuft(K, 0, 0.2, 0, 0.4, 0.3, 0.4, 14);
    tier(K, 0.12, 0.62, 8, 0.45, lo, hi, e); tier(K, 0.36, 0.45, 6, 0.8, lo, hi, e + 1);
    K.pop();
  }
  // crown of stacked leaf tiers
  K.push(0, 0.5, -0.4, 0, 0, 0, [1.15, 0.95, 0.8]);
  K.swayFn = (x, y) => Math.max(0, y - 1.2) * 0.04;
  K.mat(mid, 'leaf', S.leaf);
  tuft(K, 0, 1.7, 0, 0.72, 0.5, 0.68, 28); tuft(K, 0, 2.15, 0, 0.5, 0.42, 0.48, 18);
  tier(K, 1.45, 1.08, 13, 0.5, lo, hi);
  tier(K, 1.8, 0.95, 11, 0.6, lo, hi, 0.3);
  tier(K, 2.12, 0.74, 9, 0.75, lo, 0xeef46a, 0.7);
  tier(K, 2.4, 0.42, 6, 1.2, mid, 0xf8fa90, 0.2);
  K.swayFn = null; K.pop();
  // thorny brambles closing the rest of the gap
  for (const e of [-1, 1]) {
    for (let k = 0; k < 4; k++) {
      const z = (k - 1.5) * 0.22, h = 0.55 + (k % 2) * 0.45 + k * 0.08;
      const pts = curve([[e * 0.15, 0.15 + k * 0.1, 0.2 + z * 0.3], [e * 0.65, h, z], [e * 1.1, h * 0.6, -z * 0.5], [e * 1.5, h * 0.9, z], [e * 1.85, 0.5 + k * 0.2, z * 0.6]], 14);
      K.mat(0x8a5e36, 'wood'); K.tube(pts, (t) => 0.05 - t * 0.02, 5);
      for (let i = 2; i < 14; i += 2) {
        const [x, y, zz] = pts[i];
        K.mat(0xfff0c0); K.rod([x, y, zz], [x + e * 0.05, y + 0.14, zz + 0.07], 0.03, 0.003, 4);
        if (i % 4 === 0) leaf(K, x, y, zz, K.R() * TAU, 0.34, 0.2, 0.6, 0.5, mid, 0.03);
      }
    }
    K.mat(mid, 'leaf', S.leaf); tuft(K, e * 0.95, 0.3, 0.05, 0.38, 0.3, 0.35, 12); tuft(K, e * 1.5, 0.38, -0.05, 0.35, 0.38, 0.35, 10);
    for (let i = 0; i < 6; i++) leaf(K, e * (0.6 + i * 0.22), 0, K.rnd(-0.2, 0.2), K.R() * TAU, 0.55, 0.25, 1.3, 0.9, i % 2 ? mid : hi, 0.03);
  }
}

/** What is left once the tree is cut: a low stump and scattered leaves, flat enough to walk over. */
export function cutStump(K) {
  K.push(1.35, 0, 0.2);
  K.mat(0xa8703e, 'wood'); K.lathe(0, -0.05, 0, [[0.34, 0, 0.7], [0.24, 0.1], [0.21, 0.2]], 12);
  K.mat(0xf0d8a0, 'endgrain'); K.lathe(0, 0.15, 0, [[0.21, 0], [0, 0.005]], 12);
  K.pop();
  for (let i = 0; i < 18; i++) {
    const a = K.R() * TAU, d = K.rnd(0.5, 1.8);
    petal(K, Math.cos(a) * d, 0.09, Math.sin(a) * d * 0.6, K.R() * TAU, 0.3, 0.14, 0.05, 0, 0x8ab028, 0xd8e050, { nv: 2 });
  }
}
