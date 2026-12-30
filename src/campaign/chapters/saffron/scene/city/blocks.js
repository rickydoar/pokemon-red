import { rng } from '../../../../../core.js';
import { LOTS } from '../../layout/city.js';
import { ST } from './facade.js';
import { tower, farTower, KINDS } from './towers.js';
import { HP, LO } from './util.js';

// Where every tower of Saffron stands. Inner lots are laid out by hand; the blocks around the
// streets are packed automatically into whatever ground the districts leave free.

/** Ground kept for landmarks, gates and the low districts. */
export const KEEP = {
  dojo: [-47, -78, -17, -52],
  gym: [15, -82, 49, -52],
  gateN: [-16, -200, 16, -97],
  gateW: [-200, -3, -97, 29],
  gateE: [97, -3, 200, 27],
  park: [-80, 56, -14, 100],
  market: [-14, 56, 32, 92],
  lane: [32, 56, 88, 88],
  lane3: [66, 21, 88, 56],
  court: [80, 26, 112, 50],
  depot: [80, 50, 112, 84],
  row: [-106, -42, -63, -2],
};

// [x0, z0, x1, z1, height, kind, extra]
const INNER = [
  // behind the Pokémon Center
  [-49, -39, -27, -24, 46, 'deco', { acc: 5, stone: 0xf0d8a8 }],
  [-49, -23, -39, -6, 30, 'moderne', { acc: 1 }],
  [-38, -23, -27, -6, 38, 'glass', { acc: 0 }],
  // around the cut-through
  [27, -39, 35, -23, 38, 'tokyo', { acc: 3 }],
  [42, -39, 49, -17, 52, 'deco', { acc: 1 }],
  [27, -16, 37, -5, 34, 'bank', { acc: 1 }],
  [38, -16, 49, -5, 27, 'slab', { acc: 2 }],
  // south-west block
  [-49, 21, -36, 43, 34, 'stack', { acc: 1 }],
  [-35, 21, -22, 33, 24, 'slab', { acc: 0 }],
  [-35, 34, -22, 43, 40, 'glass', { acc: 0 }],
  [-21, 21, -8, 43, 36, 'deco', { acc: 0, stone: 0xeac080 }],
  // south-east block
  [8, 21, 21, 43, 32, 'moderne', { acc: 5, stone: 0xf4e2c0 }],
  [22, 21, 35, 32, 22, 'bank', { acc: 1 }],
  [22, 33, 35, 43, 42, 'deco', { acc: 2 }],
  [36, 21, 49, 43, 40, 'glass', { acc: 5 }],
];
// low wings beside the Center and the Mart
const WINGS = [
  [-49.2, -4.5, -45, 4.5, 12, 'slab'], [-31, -4.5, -26.8, 4.5, 13, 'tokyo'],
  [26.8, -3.5, 32.2, 4.5, 12, 'tokyo'], [43.8, -3.5, 49.2, 4.5, 11, 'slab'],
];

// frontage along the outer avenues
const OUTER = [
  [-96, -1, -81, 5, 16, 'tokyo', { face: 0 }], [-80, -1, -64, 5, 18, 'slab', { face: 0 }],
  [-96, 21, -81, 36, 26, 'deco', { face: 2 }], [-80, 21, -64, 37, 30, 'glass', { face: 2 }],
  [-96, 38, -81, 54, 24, 'moderne'], [-80, 39, -64, 54, 22, 'bank'],
  [64, -10, 79, 5, 30, 'deco', { face: 0 }], [80, -12, 96, 5, 26, 'stack', { face: 0 }],
  [-16.5, -96, -8.5, -80, 30, 'tokyo', { face: 1 }], [8.5, -96, 16, -80, 34, 'deco', { face: 3 }],
  [-16.5, -78, -8.5, -66, 36, 'glass', { face: 1 }], [8.5, -78, 14.5, -66, 28, 'tokyo', { face: 3 }],
  [-16.5, -65, -8.5, -53.5, 32, 'bank', { face: 1 }], [8.5, -65, 14.5, -53.5, 38, 'glass', { face: 3 }],
  [-63, -68, -48, -53.5, 30, 'moderne', { face: 0 }], [50, -68, 63, -53.5, 32, 'deco', { face: 0 }],
  [-80, -58, -64, -43, 34, 'deco', { face: 1 }],
];

const DIRS = [[0, 1], [1, 0], [0, -1], [-1, 0]];

export function buildBlocks(X) {
  const { D } = X, R = rng(2024), r = (a, b) => a + (b - a) * R();
  let seed = 1;
  const placed = (X.placed = []);

  /** How much street lies in front of each world side of a box. */
  const exposure = ([x0, z0, x1, z1], reach = 4) => DIRS.map(([dx, dz]) => {
    let n = 0;
    for (let i = 1; i < 6; i++) {
      const t = i / 6, x = dx ? (dx > 0 ? x1 : x0) + dx * reach : x0 + (x1 - x0) * t, z = dz ? (dz > 0 ? z1 : z0) + dz * reach : z0 + (z1 - z0) * t;
      if (D.open.d(x, z, 5) < 0) n++;
    }
    return n;
  });

  const put = (b, h, kind, o = {}) => {
    const [x0, z0, x1, z1] = b, ex = exposure(b, o.reach || 3.5);
    let f = 0; for (let i = 1; i < 4; i++) if (ex[i] > ex[f]) f = i;
    if (o.face !== undefined) f = o.face;
    const w = (x1 - x0) / 2, d = (z1 - z0) / 2, x = (x0 + x1) / 2, z = (z0 + z1) / 2;
    const open = [0, 1, 2, 3].map((i) => (ex[(i + f) % 4] >= 2 ? 1 : 0));
    if (o.face !== undefined) open[0] = 1;
    const t = { x, z, hw: f % 2 ? d : w, hd: f % 2 ? w : d, h, ry: f * HP, kind, seed: seed++, open, lod: o.lod ?? 0, box: b, ...o };
    placed.push(t);
    // only towers the camera can reach need a collider
    if (D.walk.d(x, z, 60) - Math.hypot(w, d) < 14) X.solid(x0, z0, x1, z1, h);
    tower(X, X.towers, t);
    return t;
  };
  X.putTower = put;

  for (const [x0, z0, x1, z1, h, kind, o] of INNER) put([x0, z0, x1, z1], h, kind, o);
  // any lot the hand layout misses still gets a tower
  for (const [x0, z0, x1, z1, h] of LOTS) {
    const cz = (z0 + z1) / 2;
    if (cz > 50 || placed.some((t) => t.x > x0 && t.x < x1 && t.z > z0 && t.z < z1)) continue;
    put([x0, z0, x1, z1], h, 'deco');
  }
  for (const [x0, z0, x1, z1, h, kind, o] of OUTER) put([x0, z0, x1, z1], h, kind, o);
  for (const [x0, z0, x1, z1, h, kind] of WINGS) put([x0, z0, x1, z1], h, kind, { face: 0, wing: true });
  return { put, exposure, R, r };
}

/** Packs towers into the free ground outside the ring road. */
export function fillOuter(X, { put, R, r }) {
  const { D } = X, S = 2, X0 = -150, Z0 = -150, N = 150;
  const occ = new Uint8Array(N * N);
  const mark = ([x0, z0, x1, z1], v = 1) => {
    for (let j = Math.max(0, Math.floor((z0 - Z0) / S)); j < Math.min(N, Math.ceil((z1 - Z0) / S)); j++)
      for (let i = Math.max(0, Math.floor((x0 - X0) / S)); i < Math.min(N, Math.ceil((x1 - X0) / S)); i++) occ[j * N + i] = v;
  };
  mark([-63, -53, 63, 57]);
  for (const k in KEEP) mark(KEEP[k]);
  for (const t of X.placed) mark(t.box);
  const dist = new Float32Array(N * N);
  const cells = [];
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const x = X0 + (i + 0.5) * S, z = Z0 + (j + 0.5) * S, d = D.walk.d(x, z, 80);
    dist[j * N + i] = d;
    if (d < 1.8) occ[j * N + i] = 1;
    else if (!occ[j * N + i] && d < 52) cells.push(j * N + i);
  }
  cells.sort((a, b) => dist[a] - dist[b] || a - b);
  const free = (i, j, w, d) => {
    if (i < 0 || j < 0 || i + w > N || j + d > N) return false;
    for (let b = j; b < j + d; b++) for (let a = i; a < i + w; a++) if (occ[b * N + a]) return false;
    return true;
  };
  let last = '';
  for (const c of cells) {
    if (occ[c]) continue;
    const i = c % N, j = (c / N) | 0, d = dist[c];
    const want = d < 8 ? [5, 10] : [7, 11];
    const w = Math.round(r(want[0], want[1])), h = Math.round(r(want[0], want[1]));
    let got = null;
    // grow from this cell in whichever direction fits best
    for (let shrink = 0; shrink < 10 && !got; shrink++) {
      const ww = Math.max(3, w - (shrink % 2 ? shrink : shrink >> 1)), hh = Math.max(3, h - (shrink % 2 ? shrink >> 1 : shrink));
      for (const [ox, oz] of [[0, 0], [1, 0], [0, 1], [1, 1], [0.5, 0], [0.5, 1], [0, 0.5], [1, 0.5]]) {
        const a = i - Math.round((ww - 1) * ox), b = j - Math.round((hh - 1) * oz);
        if (free(a, b, ww, hh)) { got = [a, b, ww, hh]; break; }
      }
    }
    if (!got) { occ[c] = 2; continue; }
    const [a, b, ww, hh] = got;
    const box = [X0 + a * S, Z0 + b * S, X0 + (a + ww) * S, Z0 + (b + hh) * S];
    if (near0(d)) mark(box, 2); else mark([box[0] - 2, box[1] - 2, box[2] + 2, box[3] + 2], 2);
    const cx = (box[0] + box[2]) / 2, cz = (box[1] + box[3]) / 2;
    let kind; do kind = KINDS[Math.floor(R() * KINDS.length)]; while (kind === last);
    last = kind;
    // towers on the sunny side stay lower so the streets keep their light
    const sunny = cz > 40 || cx > 70;
    const near = d < 8;
    let hgt = near ? r(20, 40) : r(28, 56);
    if (sunny) hgt *= 0.8;
    if (cz < -50 && Math.abs(cx) < 60) hgt = r(30, 52);
    if (Math.min(ww, hh) < 5) { kind = 'tokyo'; hgt = Math.min(hgt, 30); }
    const g = 0.2;
    put([box[0] + g, box[1] + g, box[2] - g, box[3] - g], hgt, kind, { lod: near ? 0 : 1, reach: 5, ground: R() < 0.15 ? ST.lobby : ST.shop });
  }

  // the distant skyline
  const K = X.skyline, step = LO ? 34 : 28;
  for (let gx = -330; gx <= 330; gx += step) for (let gz = -330; gz <= 330; gz += step) {
    const x = gx + r(-6, 6), z = gz + r(-6, 6), rad = Math.hypot(x, z);
    const hw = r(7, 12), hd = r(7, 12), v = r(0, 1), ry = rad > 220 ? Math.atan2(x, z) * 0.15 : 0;
    if (rad > 340) continue;
    if (Math.abs(x) < 150 + hw && Math.abs(z) < 150 + hd && D.walk.d(x, z, 80) < 62) continue;
    if (inKeep(x, z, hw + 2)) continue;
    // leave the roads out of town open for a while
    if (rad < 230 && ((Math.abs(x) < hw + 10 && z < 0) || Math.abs(z - 13) < hd + 10)) continue;
    const fall = rad > 240 ? 0.75 : 1;
    farTower(K, x, z, hw, hd, (18 + v * v * 48) * fall, R, ry);
  }
  // close the view down each road out of town
  for (const [x, z, ry] of [[0, -250, 0], [-250, 13, HP], [250, 13, -HP]]) farTower(K, x, z, 16, 12, 50, R, ry);
}
const near0 = (d) => d < 8;
const inKeep = (x, z, m) => Object.values(KEEP).some(([x0, z0, x1, z1]) => x > x0 - m && x < x1 + m && z > z0 - m && z < z1 + m);
