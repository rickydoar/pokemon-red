import { clamp, smooth, noise } from '../../../../../core.js';
import { CAMP, HALL, AT } from '../../layout/diglett.js';

// Fixed plan of Diglett's Cave scenery: zones, the alcoves carved beyond the walkable floor,
// the relief of the floor and every collider. Nothing here depends on graphics quality.

export { CAMP, HALL, AT };
export const ROOTS = [12, -20, 6], DEN = [-4, 30, 7], HOLLOW = [-32, -30, 6];
export const BOX = { x0: -84, z0: -66, w: 168, d: 124 };

const ell = (x, z, [cx, cz, rx, rz]) => { const k = Math.hypot((x - cx) / rx, (z - cz) / rz); return (k - 1) * Math.min(rx, rz); };
const segD = (x, z, ax, az, bx, bz) => {
  const dx = bx - ax, dz = bz - az, t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1), 0, 1);
  return Math.hypot(x - ax - dx * t, z - az - dz * t);
};
export const lineD = (x, z, pts) => { let d = 1e9; for (let i = 0; i < pts.length - 1; i++) d = Math.min(d, segD(x, z, pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1])); return d; };

// ---------- exits ----------
// Stairs climb away from each portal, turned a little north so the camera sees their treads.
export const STAIR = { foot: 0.9, n: 13, rise: 0.3, run: 0.46, hw: 1.7 };
STAIR.len = STAIR.n * STAIR.run; STAIR.top = STAIR.n * STAIR.rise;

export function exitFrame(p) {
  const side = Math.sin(p.yaw) < 0 ? 1 : -1; // +1 climbs east
  const a = 0.62, ox = side * Math.cos(a), oz = -Math.sin(a);
  const ry = Math.atan2(-ox, -oz); // local +Z points back into the cave
  const c = Math.cos(ry), s = Math.sin(ry);
  return {
    p, x: p.x, z: p.z, ry, ox, oz, side,
    /** world -> [across, up the stairs] */
    local: (x, z) => { const dx = x - p.x, dz = z - p.z; return [dx * c - dz * s, -(dx * s + dz * c)]; },
    /** [across, up the stairs] -> world [x, z] */
    world: (u, v) => [p.x + u * c - v * s, p.z - u * s - v * c],
  };
}

// ---------- alcoves ----------
// Scenery pockets beyond the edge of the floor: [x, z, rx, rz]
const ALCOVES = [
  [-40.5, -12.6, 6.5, 3.6], // camp tent
  [-35.2, -10.8, 3.2, 2.6], // camp stores
  [1.5, -9.2, 6.5, 3.6], // great mound of the hall
  [8.6, -5.6, 3.2, 3.2],
  [-6.8, 10.6, 3.6, 2.4],
  [45.5, 6.6, 4.6, 2.6], // digger's stores
  [44.5, 21.4, 4.5, 2.2],
  [50.6, 19.4, 2, 1.6],
  [-49.5, -17.2, 3.6, 2.2],
  [-13.4, 26.2, 5.2, 5], // den craters
  [6.2, 31.5, 4.6, 4.8],
  [-6.5, 21.8, 3.6, 3],
  [-32, -36.5, 6.5, 3.4], // hollow crystals
  [-38.8, -30, 2.8, 4],
  [-25.4, -32.5, 2.8, 3.2],
  [10, -27, 7, 3], // root gallery
  [20.5, -23.5, 3.5, 2.6],
  [0, -25, 4, 2.4],
];

// Craters: [x, z, r, depth, rim]. The shallow ones on the floor can be walked through.
export const CRATERS = [
  [-13.2, 26.4, 4.3, 1.7, 0.75],
  [6.4, 31.6, 3.9, 1.5, 0.7],
  [-6.6, 22.2, 2.8, 1.0, 0.5],
];
export const DIPS = [
  [-1.2, 27.2, 2.9, 0.32, 0.14],
  [-5.2, 34.6, 2.3, 0.26, 0.12],
  [-7.6, 28.6, 2.4, 0.28, 0.13],
];

/** Height offset of one crater at distance d from its centre. */
export function craterH(x, z, [cx, cz, r, depth, rim]) {
  const dx = x - cx, dz = z - cz; let q = Math.hypot(dx, dz) / r;
  if (q > 1.7) return 0;
  const a = Math.atan2(dz, dx);
  q *= 1 + 0.07 * Math.sin(a * 3 + cx) + 0.04 * Math.sin(a * 7 + cz);
  const bowl = q < 1 ? -depth * Math.pow(1 - q * q, 1.3) : 0;
  const lip = rim * Math.exp(-(((q - 1.02) / 0.2) ** 2)) * (0.75 + 0.25 * Math.sin(a * 5 + cx * 2));
  const churn = depth * 0.06 * Math.sin(q * 16 + a * 2) * (1 - smooth(0.6, 1.1, q));
  return bowl + lip + churn;
}

/** Height of the walkable floor. */
export function floorY(x, z) {
  if (z < 20 || x < -16 || x > 12) return 0;
  let h = 0;
  for (const c of DIPS) h += craterH(x, z, c);
  return h;
}

// ---------- zones ----------
const near = (x, z, [cx, cz, r], pad) => 1 - smooth(r, r + pad, Math.hypot(x - cx, z - cz));
const ROOT_LINE = [[27.5, -4], [26, -10], [19, -17], [12, -20], [2, -20], [-8, -16], [-11.5, -9]];
const DEN_LINE = [[3.5, 21], [0, 26], [-4, 30], [-10, 27]];
const HOLLOW_LINE = [[-25, -22], [-28, -26], [-32, -30]];

export function zones(x, z, o = {}) {
  const n = (noise(x * 0.2 + 3, z * 0.2) - 0.5) * 3;
  o.roots = z < 2 ? 1 - smooth(3, 7.5, lineD(x, z, ROOT_LINE) + n - 1.5) : 0;
  o.den = z > 12 ? (1 - smooth(6, 11, lineD(x, z, DEN_LINE) + n)) * smooth(14, 19, z) : 0;
  o.hollow = z < -14 ? 1 - smooth(5, 8.5, lineD(x, z, HOLLOW_LINE) + n) : 0;
  o.camp = near(x, z, CAMP, 4);
  o.hall = near(x, z, HALL, 4);
  o.day = Math.max(1 - smooth(4, 11, Math.hypot(x - 58, z - 9.5) + n), 1 - smooth(4, 10, Math.hypot(x + 60.5, z + 17) + n), 1 - smooth(4, 10, Math.hypot(x + 63, z - 10.5) + n));
  return o;
}

// ---------- fixed placements ----------
// Big mounds of the hall and tunnels: [x, z, r, h, hole]
export const MOUNDS = [
  [1.2, -9.4, 3.6, 3.0, 1],
  [-3.6, -8.0, 2.0, 1.6, 0],
  [5.6, -7.6, 2.2, 1.9, 1],
  [9.2, -4.6, 2.1, 1.7, 0],
  [10.4, -0.6, 1.5, 1.2, 1],
  [-7.2, -5.4, 1.6, 1.3, 1],
  [-9.6, -2.2, 1.1, 0.85, 0],
  [-7.4, 10.4, 2.0, 1.2, 1],
  [-4.2, 11.8, 1.4, 0.9, 0],
  [-10.6, 8.6, 1.1, 0.7, 0],
  [8.4, -1.8, 1.1, 0.85, 1],
  [-1.4, -6.6, 0.9, 0.7, 0],
  [3.4, -6.5, 0.9, 0.75, 0],
  [10.6, 3.6, 1.2, 0.9, 0],
];

// Camp furniture: name -> [x, z, ry, collider]
export const CAMP_SET = {
  tent: [-41.2, -13.0, 0.12, 2.3],
  table: [-36.9, -12.0, -0.3, 1.1],
  board: [-44.8, -13.2, 0.4, 0.8],
  stores: [-34.4, -10.6, -0.5, 1.4],
  seismo: [-38.4, -9.8, -0.2, 0.55],
  theodolite: [-43.6, -9.6, 1.9, 0.45],
  horn: [-35.0, -8.8, 1.2, 0.45],
  postA: [-46.0, -12.0, 0.4, 0.3],
  postB: [-33.2, -9.6, 2.6, 0.3],
  fire: [-42.4, 2.2, 0, 0.85],
  crates: [-38.2, 2.6, 2.8, 1.1],
  grid: [-46.4, -0.6, 0.6, 1.2],
};

export const ENTRY_SET = {
  stores: [44.2, 6.6, 0.2, 1.4],
  barrow: [47.8, 7.6, -0.5, 0.9],
  rack: [41.0, 7.6, 0.6, 0.9],
  postA: [37.6, 8.0, 0.6, 0.3],
  postB: [50.2, 9.0, 2.2, 0.3],
  timber: [43.6, 21.2, 0.2, 1.2],
  sacks: [47.6, 21.0, -0.3, 1.0],
  sign: [50.4, 19.0, -0.45, 0.8],
  wStores: [-49.4, -17.0, 0.1, 1.3],
  wPost: [-47.0, -15.6, 2.4, 0.3],
  wBarrow: [-52.6, -6.6, 0.8, 0.8],
};

// Landmarks of the side chambers
export const HOLLOW_SET = {
  hoard: [-30.6, -36.2, 0.1, 1.8],
  chest: [-36.6, -34.4, 0.7, 0.9],
  urns: [-26.6, -33.8, -0.7, 1.0],
};
// [x, z, size, colour index]
export const GEMS = [
  [-34.4, -38.0, 4.6, 0], [-27.2, -37.4, 3.8, 1], [-39.4, -31.5, 3.6, 2], [-39.0, -27.6, 2.4, 0],
  [-24.8, -31.0, 3.0, 0], [-31.4, -38.8, 5.2, 1], [-36.6, -26.0, 1.5, 1], [-32.6, -23.6, 1.2, 2], [-25.6, -34.8, 2.6, 2],
];
// Giant mushrooms: [x, z, h, r, colour index]
export const CAPS = [
  [7.5, -27.2, 4.2, 1.9, 0], [11.2, -27.6, 2.8, 1.3, 1], [4.2, -26.2, 2.4, 1.2, 2],
  [19.8, -24.0, 3.2, 1.5, 1], [-1.5, -25.0, 2.8, 1.3, 0], [23.8, -20.2, 2.2, 1.1, 2],
  [-9.6, -20.0, 2.0, 1.0, 1], [30.6, -9.5, 1.8, 0.9, 0],
];
// Root columns along the gallery: [x, z, r]
export const ROOT_COLS = [[16.8, -25.6, 0.7], [0.8, -24.6, 0.6], [23.0, -21.6, 0.5], [-6.5, -21.6, 0.55], [31.0, -5.5, 0.45], [-14.6, -11, 0.45]];
// The hidden mouth and the boulders flanking it: [x, z, r]
export const MOUTH = { x: -25.0, z: -11.8, rocks: [[-28.0, -11.4, 1.1], [-22.0, -11.0, 1.0]] };

export function alcoveD(x, z) {
  let d = 1e9;
  for (const a of ALCOVES) { if (Math.abs(x - a[0]) > a[2] + 12 || Math.abs(z - a[1]) > a[3] + 12) continue; d = Math.min(d, ell(x, z, a)); }
  return d;
}

/** Every collider of the scenery, as [x, z, r] or { x, z, hw, hd, ry }. */
export function colliders(D) {
  const out = [];
  const add = (x, z, r) => { if (D.walk.d(x, z, 6) < r + 0.2) out.push([x, z, r]); };
  for (const [x, z, r] of MOUNDS) add(x, z, r * 0.72);
  for (const set of [CAMP_SET, ENTRY_SET, HOLLOW_SET]) for (const [x, z, , r] of Object.values(set)) add(x, z, r);
  for (const [x, z, s] of GEMS) add(x, z, s * 0.3);
  for (const [x, z, , r] of CAPS) add(x, z, r * 0.35);
  for (const [x, z, r] of ROOT_COLS) add(x, z, r);
  for (const [x, z, r] of MOUTH.rocks) add(x, z, r * 0.85);
  for (const [cx, cz, r] of CRATERS) {
    // fence off the bowls where they bite into the floor
    for (let i = 0; i < 20; i++) { const a = (i / 20) * 6.2832, x = cx + Math.cos(a) * r * 0.78, z = cz + Math.sin(a) * r * 0.78; add(x, z, r * 0.26); }
  }
  for (const p of Object.values(D.portals)) {
    const E = exitFrame(p), [x, z] = E.world(0, STAIR.foot + 0.5 + 4);
    out.push({ x, z, hw: STAIR.hw + 3.5, hd: 4, ry: E.ry });
  }
  return out;
}
