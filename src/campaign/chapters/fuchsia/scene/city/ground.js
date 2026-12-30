import { shapeSet, curve } from '../../../../geo.js';
import { fbm, noise } from '../../../../../core.js';
import { smooth, lerp, clamp } from '../../common.js';

// Ground plan of Fuchsia City, shared by the layout's terrain and the scenery. Pure data, usable in Node.

const WY = -0.9;
const W = { x0: -62, x1: 62, z0: -46, z1: 40 };

/** Distance outside the city wall (negative inside). */
export const outside = (x, z) => Math.max(W.x0 - x, x - W.x1, W.z0 - z, z - W.z1);

// ---------------------------------------------------------------- paths
// Paved walks: [half width, points]. The avenues and side streets follow D.roads.
export const AVENUES = [
  [2.8, [[-70, 0], [-9, 0]]], [2.8, [[9, 0], [70, 0]]], [2.8, [[0, -53], [0, -9]]], [2.8, [[0, 9], [0, 44]]],
];
export const WALKS = [
  [1.5, [[-14, -20.5], [-14, -2]]],
  [1.5, [[14, -9], [14, -2]]],
  [1.9, [[-30, 21.5], [-30, 28], [-28.5, 30], [-2, 30]]],
  [1.6, [[40, -32], [41, -29], [48, -24], [49.5, -14], [50, -2]]],
  [1.3, [[2, 30], [14, 29.5], [24, 29], [42, 29], [44, 27], [44, 19]]],
  // garden walks added for the scenery
  [2.2, [[-41, -4.2], [-31, -4.2]]],
  [2.2, [[29.5, -4.2], [39.5, -4.2]]],
  [1.4, [[20, 27.3], [28.5, 27.3]]],
  [1.0, [[2, -19], [8, -18.6], [14.5, -18.8], [19, -19]]],
  [1.0, [[-9.8, 18], [-2, 18]]],
  [1.0, [[-46, -33], [-46.5, -27], [-46.8, -20], [-46.8, -10], [-47, -2]]],
  [1.0, [[-26, -35.5], [-25.5, -30], [-24, -22], [-24.5, -12], [-23, -2]]],
  [1.0, [[-49, 16], [-44, 16.5], [-42.5, 10], [-42, 2]]],
  [1.0, [[-44, 16.5], [-42.5, 23], [-38, 27.5], [-28.5, 30]]],
  [1.0, [[-24.3, -23.5], [-33, -23.2], [-40, -23.5], [-46.8, -24.5]]],
  [1.0, [[-36, -23.2], [-36, -29]]],
  [1.0, [[19, -19], [22.5, -22], [25, -29], [31, -29.5], [40.5, -29.5]]],
  [1.0, [[26.5, -29.3], [26.5, -34]]],
  [1.0, [[35, 2.5], [35.5, 12], [35, 20], [34, 29]]],
  [0.9, [[-25.8, -32], [-20, -32], [-14, -34]]],
  [1.0, [[55, 2.5], [55.5, 10], [54.5, 15]]],
];
const walkSet = shapeSet([...AVENUES, ...WALKS].map(([w, path]) => ({ path, w })), 6);
export const pathDist = (x, z) => walkSet.d(x, z, 6);
export const walkDist = (x, z) => Math.min(walkSet.d(x, z, 6), Math.hypot(x, z) - 10.4);
export const walkCurve = (path) => curve(path, 1);

// ---------------------------------------------------------------- ponds
// Each pond is a union of ovals [x, z, rx, rz].
/** Height of the garden ponds' surface. */
export const POND_Y = 0.12;
export const PEN_POND = [[32.8, -15.2, 5.4, 3.3], [37.8, -15.8, 3.0, 2.6], [30.4, -13.0, 2.8, 2.2]];
export const GARDEN_POND = [[-54.8, -17.5, 4.6, 4.4], [-54.2, -12.6, 3.2, 2.8], [-56, -22.6, 3.0, 2.6]];
const ovalD = (list, x, z) => {
  let d = 1e9;
  for (const [cx, cz, rx, rz] of list) {
    const u = (x - cx) / rx, v = (z - cz) / rz, k = Math.hypot(u, v);
    const e = k < 1e-4 ? -Math.min(rx, rz) : ((k - 1) * Math.hypot(x - cx, z - cz)) / k;
    // smooth union
    const h = clamp(0.5 + (0.5 * (e - d)) / 1.5, 0, 1); d = lerp(e, d, h) - 1.5 * h * (1 - h);
  }
  return d;
};
export const pondDist = (x, z) => {
  if (x > 22 && x < 46 && z > -24 && z < -6) return ovalD(PEN_POND, x, z);
  if (x < -46 && x > -64 && z > -30 && z < -5) return ovalD(GARDEN_POND, x, z);
  return 20;
};

// ---------------------------------------------------------------- special ground
// [x, z, hw, hd]
export const ZEN = [-45.5, 33.5, 4.6, 3.0];
const YARD = [24, 20, 5.8, 4.8];
export const CAMP = [26.5, -38, 5.5, 4.5];
export const DOJO_YARD = [-14, 35.6, 5, 2.4];
export const MARKET = [11, 20.5, 4.2, 8.5];
const rectD = ([cx, cz, hw, hd], x, z, r = 1.5) => { const qx = Math.abs(x - cx) - hw + r, qz = Math.abs(z - cz) - hd + r; return Math.hypot(Math.max(qx, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qz), 0) - r; };

// ---------------------------------------------------------------- coast
/** z of the waterline at x. Gentle cusps along the swimming beach, headlands closing a bay beyond it. */
export function coast(x) {
  const ax = Math.abs(x);
  const cusp = 0.5 + 0.5 * Math.sin(x * 0.16 + 1.3) * 0.7 + 0.15 * Math.sin(x * 0.41 + 0.4);
  let c = 75.6 + cusp * 3.4 + smooth(4, 40, ax) * 1.2;
  c -= 1.2 * (1 - smooth(3, 12, ax));
  // headlands
  const west = smooth(52, 100, -x), east = smooth(54, 92, x);
  c += west * 34 + east * 26 + smooth(50, 70, ax) * (Math.sin(x * 0.09 + 2) * 6 + (noise(x * 0.08, 3.3) - 0.5) * 8);
  return c;
}
/** Offshore islets: [x, z, r, h]. Kept clear of the surf lane. */
export const ISLETS = [[-70, 124, 10, 5], [68, 118, 8, 4], [26, 142, 11, 6], [-30, 146, 7, 3.5], [104, 132, 9, 7]];

function beach(x, z) {
  const c = coast(x), d = c - z; // metres inland of the waterline
  let h;
  if (d > 0) {
    h = WY + 0.9 * (1 - Math.exp(-d / 11)) + 0.05 * Math.sin(x * 0.3 + z * 0.2) * smooth(3, 10, d);
    // low dunes behind the beach, away from the gate
    const dune = smooth(6, 16, Math.abs(x)) * smooth(43, 48, z) * (1 - smooth(50, 57, z + (noise(x * 0.1, 1) - 0.5) * 6));
    h += dune * (0.25 + 0.9 * noise(x * 0.12 + 5, z * 0.2)) * (0.5 + smooth(50, 62, Math.abs(x)));
    h = lerp(0, h, smooth(42, 50, z));
  } else {
    const o = -d;
    h = WY - 0.55 * (1 - Math.exp(-o / 5)) - smooth(6, 40, o + (noise(x * 0.05, z * 0.05) - 0.5) * 14) * 4.2;
    // sandbars
    h += 0.35 * Math.max(0, Math.sin(o * 0.35 + noise(x * 0.04, 9) * 6)) * smooth(4, 10, o) * (1 - smooth(18, 30, o));
  }
  for (const [ix, iz, r, ih] of ISLETS) {
    const q = Math.hypot(x - ix, z - iz) / r + (noise(x * 0.15, z * 0.15) - 0.5) * 0.35;
    if (q < 2.2) {
      const top = q < 1 ? WY + 0.5 + ih * smooth(0.85, 0.25, q) + (1 - q) * 0.8 : WY + 0.5 - (q - 1) * 4;
      h = Math.max(h, top);
    }
  }
  return h;
}

export function shape(x, z, h) {
  const o = outside(x, z);
  let y;
  if (o <= 0) {
    return 0;
  }
  // flat apron around the wall and level corridors out of the gates
  const corr = Math.min(Math.abs(z) - 5, z < 0 ? Math.abs(x) - 5 : 1e9);
  const lift = Math.max(0, h) * smooth(4, 22, o) * smooth(2, 18, corr);
  y = lift + (fbm(x * 0.05, z * 0.05, 2) - 0.5) * 1.2 * smooth(3, 10, o) * smooth(1, 8, corr);
  if (z > 30) {
    const ax = Math.abs(x), b = beach(x, z);
    // rocky headlands rise behind the ends of the beach
    const head = smooth(60, 85, ax), d = coast(x) - z;
    const cliff = head * smooth(2, 16, d) * (4 + 9 * fbm(x * 0.04 + 3, z * 0.04, 3));
    const shoreH = b + cliff * smooth(30, 60, z);
    const k = smooth(42, 52, z - head * 8);
    y = lerp(y, lerp(Math.max(shoreH, y), shoreH, smooth(44, 62, z)), k);
  }
  return y;
}

export function paint(x, z, o) {
  const n = noise(x * 0.3, z * 0.3) - 0.5, out = outside(x, z);
  o.ao = 1;
  if (out < 3) {
    const wd = walkDist(x, z);
    o.path = smooth(0.9, -0.1, wd + n * 0.4);
    o.rock = 0; o.sand = 0;
    const p = pondDist(x, z);
    if (p < 4) { o.sand = smooth(1.2, 0.2, p + n * 0.6); o.forest = 0.5 * smooth(4, 1, p); o.path *= smooth(0.5, 2, p); }
    const zen = rectD(ZEN, x, z); if (zen < 2) o.sand = Math.max(o.sand, smooth(0.8, -0.2, zen));
    const yard = rectD(YARD, x, z, 1); if (yard < 2) { o.path = Math.max(o.path, smooth(0.6, -0.6, yard + n)); o.rocky = 0.8; }
    const camp = rectD(CAMP, x, z, 3.5); if (camp < 3) o.path = Math.max(o.path, smooth(1, -1.5, camp + n * 3));
    const mk = rectD(MARKET, x, z, 3); if (mk < 2) o.path = Math.max(o.path, smooth(0.8, -0.6, mk + n));
    const dj = rectD(DOJO_YARD, x, z, 2); if (dj < 2) o.sand = Math.max(o.sand, smooth(0.8, -0.4, dj + n));
    // trampled earth in the meadow pen, moss in the grove
    if (Math.abs(x + 36) < 9 && Math.abs(z + 14) < 7) { o.autumn = 0.35; o.path = Math.max(o.path, smooth(3.2, 1, Math.hypot(x + 35, (z + 10.5) * 1.4) + n * 2) * 0.9, smooth(0.55, 0.7, fbm(x * 0.2, z * 0.2, 2))); }
    if (Math.abs(x - 14) < 6 && Math.abs(z + 26) < 5.5) o.forest = 0.7;
    if (Math.abs(x + 43) < 6 && z > 4 && z < 28) o.forest = 0.4;
    o.ao = 1 - 0.2 * smooth(-3, 0, out);
  } else {
    // roads carry on beyond the exits
    const road = Math.min(Math.abs(z) - 2.6, z < 0 ? Math.abs(x) - 2.6 : 1e9);
    o.path = z < 40 ? smooth(0.8, -0.6, road + n * 1.5) : 0;
    o.forest = 0.35 * smooth(8, 30, out);
    if (z < -50) o.autumn = 0.5 * smooth(-50, -75, z) * (1 - smooth(30, 70, Math.abs(x)));
  }
  if (z > 40) {
    const edge = 48.5 + (fbm(x * 0.07, 4.2, 3) - 0.5) * 14 + n * 2 - 4 * (1 - smooth(3, 10, Math.abs(x)));
    const s = smooth(edge - 1.5, edge + 1.5, z);
    const d = coast(x) - z, head = smooth(62, 80, Math.abs(x)) * smooth(5, 12, d);
    let sand = s * (1 - head);
    if (o.h > 2.5 && head > 0.1) o.rock = Math.max(o.rock, head * smooth(3, 8, d) * (1 - smooth(14, 26, d)));
    else if (z > 46) o.rock *= head;
    for (const [ix, iz, r] of ISLETS) if (Math.hypot(x - ix, z - iz) < r * 1.3) sand = 1 - smooth(0.6, 1.6, o.h + n);
    o.sand = Math.max(out < 3 ? o.sand : 0, sand);
    if (z > 44) { o.path *= 1 - s; o.forest *= 1 - s; }
  }
  o.grass = (1 - smooth(0.15, 0.6, Math.max(o.path, o.sand, o.rock))) * (o.h > WY + 0.25 ? 1 : 0);
  if (out < 3) o.grass *= 0.85 * smooth(0.5, 1.4, walkDist(x, z));
}
