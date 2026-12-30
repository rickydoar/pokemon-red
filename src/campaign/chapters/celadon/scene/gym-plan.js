import { sdBox, sdSeg, smin } from '../../../../hd/arenas/water/deck.js';
import gym, { CELL, COLS, ROWS, THICK, SIZE, cell, HEDGES, AT, BOWER, HALL } from '../layout/gym.js';

// Geometry derived from the gym layout: the merged hedge outline, open passages, paths and pools.

export const HX = SIZE[0] / 2, HZ = SIZE[1] / 2;
export const WALL = 0.15; // gap between the walkable edge and the glass line
export const HEDGE_H = 1.5;
export const WATER_Y = -0.22;
export const DAIS = { x: AT.erika[0], z: AT.erika[1] + 1.3, r: 3.6 };
export const MEDAL = { x: 0, z: 19.1, r: 1.75 };

// ---------- merged hedges ----------
const rects = HEDGES.map((h) => [Math.max(-HX - 0.3, h.x - h.hw), h.z - h.hd, Math.min(HX + 0.3, h.x + h.hw), h.z + h.hd]);
const uniq = (a) => [...new Set(a.map((v) => Math.round(v * 1000) / 1000))].sort((p, q) => p - q);
const XS = uniq(rects.flatMap((r) => [r[0], r[2]])), ZS = uniq(rects.flatMap((r) => [r[1], r[3]]));
const NX = XS.length - 1, NZ = ZS.length - 1, FILL = new Uint8Array(NX * NZ);
for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) {
  const x = (XS[i] + XS[i + 1]) / 2, z = (ZS[j] + ZS[j + 1]) / 2;
  FILL[j * NX + i] = rects.some((r) => x > r[0] && x < r[2] && z > r[1] && z < r[3]) ? 1 : 0;
}
const filled = (i, j) => i >= 0 && j >= 0 && i < NX && j < NZ && FILL[j * NX + i] === 1;
const find = (A, v) => { let lo = 0, hi = A.length - 1; if (v < A[0] || v >= A[hi]) return -1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (A[m] <= v) lo = m; else hi = m; } return lo; };
export const inHedge = (x, z) => filled(find(XS, x), find(ZS, z));

// boundary segments of the union, merged along straight runs
const EDGES = [];
for (let j = 0; j <= NZ; j++) {
  let s = -1;
  for (let i = 0; i <= NX; i++) {
    const e = i < NX && filled(i, j) !== filled(i, j - 1);
    if (e && s < 0) s = i; else if (!e && s >= 0) { EDGES.push([XS[s], ZS[j], XS[i], ZS[j]]); s = -1; }
  }
}
for (let i = 0; i <= NX; i++) {
  let s = -1;
  for (let j = 0; j <= NZ; j++) {
    const e = j < NZ && filled(i, j) !== filled(i - 1, j);
    if (e && s < 0) s = j; else if (!e && s >= 0) { EDGES.push([XS[i], ZS[s], XS[i], ZS[j]]); s = -1; }
  }
}
/** Signed distance to the union of all hedges, negative inside. */
export function hedgeD(x, z) {
  let best = 1e9;
  for (let k = 0; k < EDGES.length; k++) {
    const e = EDGES[k];
    const dx = x < e[0] ? e[0] - x : x > e[2] ? x - e[2] : 0, dz = z < e[1] ? e[1] - z : z > e[3] ? z - e[3] : 0, d = dx * dx + dz * dz;
    if (d < best) best = d;
  }
  best = Math.sqrt(best);
  return inHedge(x, z) ? -best : best;
}

// ---------- passages ----------
const DIRS = [[1, 0], [0, 1], [-1, 0], [0, -1]];
/** Open passages: { x, z, dx, dz, a: [c,r], b: [c,r] | null, half }. */
export const PASSAGES = [];
export const CELLS = [];
for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
  const [x, z] = cell(c, r), open = [];
  for (const [dx, dz] of DIRS) {
    const px = x + (dx * CELL) / 2, pz = z + (dz * CELL) / 2;
    if (Math.abs(px) >= HX - 0.1 || inHedge(px, pz)) continue;
    const c2 = c + dx, r2 = r + dz, inside = r2 >= 0 && r2 < ROWS;
    open.push([dx, dz]);
    if (!inside || dx > 0 || dz > 0) PASSAGES.push({ x: px, z: pz, dx, dz, a: [c, r], b: inside ? [c2, r2] : null, half: Math.min(CELL / 2, hedgeD(px, pz)) });
  }
  CELLS.push({ c, r, x, z, open });
}
export const cellAt = (c, r) => CELLS[r * COLS + c];

/** Lattice points of the maze with the hedge arms leaving them. */
export const NODES = [];
for (let r = 0; r <= ROWS; r++) for (let c = 1; c < COLS; c++) {
  const [cx, cz] = cell(c, r), x = cx - CELL / 2, z = cz - CELL / 2;
  if (!inHedge(x, z)) continue;
  const arms = DIRS.filter(([dx, dz]) => inHedge(x + dx * 1.5, z + dz * 1.5));
  NODES.push({ x, z, arms });
}

export const FINDS = gym.finds.map((f) => f.at);
export const nearFind = (x, z, r) => FINDS.some(([a, b]) => Math.hypot(x - a, z - b) < r);
export const nearKeep = (x, z, r) => gym.keep.some(([a, b]) => Math.hypot(x - a, z - b) < r);

// ---------- paths ----------
// Each path is a polyline of [x, z]. Corners are cut so the stones wander like a garden walk.
export const PATHS = [];
for (const C of CELLS) {
  const end = ([dx, dz]) => [C.x + (dx * CELL) / 2, C.z + (dz * CELL) / 2];
  const mid = ([dx, dz], k) => [C.x + dx * CELL * k, C.z + dz * CELL * k];
  const o = C.open;
  if (o.length === 2 && o[0][0] !== -o[1][0]) {
    const [a, b] = o;
    PATHS.push({ pts: [end(a), mid(a, 0.3), mid(a, 0.14).map((v, i) => v + b[i] * 0.25), [C.x + (a[0] + b[0]) * 0.5, C.z + (a[1] + b[1]) * 0.5], mid(b, 0.14).map((v, i) => v + a[i] * 0.25), mid(b, 0.3), end(b)] });
  } else if (o.length === 2) {
    PATHS.push({ pts: [end(o[0]), [C.x, C.z], end(o[1])] });
  } else for (const d of o) {
    const stop = nearFind(C.x, C.z, 1) ? 0.3 : 0;
    PATHS.push({ pts: [end(d), mid(d, stop)], skipEnd: stop === 0 });
  }
}
// from the cut gate up to the dais, and two spurs toward the pools
PATHS.push({ pts: [[AT.cut[0], AT.cut[1]], [0.25, -10], [-0.2, -11.6], [0, DAIS.z + DAIS.r - 0.2]], wide: true });
PATHS.push({ pts: [[-0.6, -11.2], [-2.6, -12.0], [-4.4, -12.6], [-5.0, -12.9]], skipStart: true });
PATHS.push({ pts: [[0.6, -11.0], [3.2, -11.8], [5.6, -13.4], [7.2, -14.6]], skipStart: true });

const SEGS = PATHS.flatMap((p) => p.pts.slice(1).map((q, i) => [p.pts[i][0], p.pts[i][1], q[0], q[1]]));
export function pathD(x, z) {
  let d = 1e9;
  for (const s of SEGS) { if (Math.abs(x - s[0]) > 9 || Math.abs(z - s[1]) > 9) continue; d = Math.min(d, sdSeg(x, z, s[0], s[1], s[2], s[3], 0)); }
  return d;
}

// ---------- pools ----------
export const POOLS = gym.solids.filter((s) => s.kind === 'pool').map((s) => ({ ...s, side: Math.sign(s.x) }));
export const ARBOR = gym.solids.find((s) => s.kind === 'arbor');
export const STATUES = gym.solids.filter((s) => s.kind === 'statue');

/** Signed distance to the water of a pool, negative inside. */
export function poolD(x, z) {
  let d = 1e9;
  for (const p of POOLS) {
    // u runs from the inner edge (0) out to the side wall, v from the south edge north
    const u = (x - p.x) * p.side + p.hw, v = p.z + p.hd - z;
    if (u < -6 || v < -6) { d = Math.min(d, 6); continue; }
    const wob = 0.12 * Math.sin(u * 1.7 + v * 1.1 + p.side) + 0.08 * Math.sin(v * 2.9 - u * 2.1);
    let q = sdBox(u, v, p.hw + 0.05, p.hd - 0.05, p.hw - 0.5, p.hd - 0.55, 1.5);
    q = smin(q, Math.hypot(u - 1.7, v - 1.6) - 1.15, 0.6);
    // the cascade rockery fills the outer back corner
    q = Math.max(q, 1.75 - Math.hypot(u - p.hw * 2 + 0.5, v - p.hd * 2 + 0.5));
    q = Math.max(q, 0.75 - Math.hypot(u - 0.75, v - p.hd * 2 + 1.0));
    d = Math.min(d, q + wob);
  }
  return d;
}
/** World position from pool-local (u outward, v northward). */
export const poolAt = (p, u, v) => [p.x + (u - p.hw) * p.side, p.z + p.hd - v];

// ---------- extra planting beds with colliders ----------
// [x0, z0, x1, z1]. Kept against walls, clear of every route.
export const BEDS = [
  [-9, -22, -3, -20.6], [3, -22, 9, -20.6],
  [-15, -16, -13.7, -8.7], [13.7, -16, 15, -8.7],
  [-13.4, 21.1, -9.8, 22], [9.8, 21.1, 13.0, 22],
];
export const LANTERNS = [[-3.1, -9.9], [3.1, -9.9], [-4.6, -18.6], [4.6, -18.6]];

export { CELL, COLS, ROWS, THICK, cell, AT, BOWER, HALL, sdBox, sdSeg, smin };
