import { shapeSet, bakeGrid } from '../../../geo.js';
import L, { SHORE, PLAZA, YARD, SITE, TOWN } from '../layout/vermilion.js';

// Ground plan shared by the terrain painter and the scenery. Pure data, usable in Node.

export const WY = -0.9; // sea level, matches build/land.js
export const TY = 0.3; // town and quay level, flush with the pier
/** Ends of the stone seawall. */
export const WALL = { x0: -47, x1: 50, z: SHORE + 1.3 };
export const CAVE = { x: 138.5, z: -12 };
export const COVE = [102, 18];
const RISE = [84, -38];

export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const hash = (i, j) => { let h = (Math.imul(i, 374761393) + Math.imul(j, 668265263)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
function noise(x, y) {
  const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v);
  return lerp(lerp(hash(i, j), hash(i + 1, j), a), lerp(hash(i, j + 1), hash(i + 1, j + 1), a), b);
}
const fbm = (x, y, o = 3) => { let s = 0, a = 0.5, n = 0; for (let i = 0; i < o; i++) { s += a * noise(x, y); n += a; a *= 0.5; x = x * 2.03 + 17.1; y = y * 2.03 + 9.7; } return s / n; };

const rect = (x0, z0, x1, z1, r = 0, o = {}) => ({ rect: [(x0 + x1) / 2, (z0 + z1) / 2, (x1 - x0) / 2, (z1 - z0) / 2, 0, r], ...o });
const [PX, PZ, PR] = PLAZA;

/** Main walking routes through town: [half width, ...points]. Scenery stays off them. */
const ROUTES = [
  [4, [-8, -80], [-8, -24]], // north avenue
  [4.5, [-7, -4], [-3, 6], [4, 16], [6, 27]], // down to the pier
  [3.4, [3, -14], [30, -12], [44, -14.5], [52, -16]], // east to Route 11
  [2.8, [-17, -8], [-28, -2], [-36, 0], [-46, 0]], // west to the gym
  [2.8, [-10, -29], [-17, -33], [-23, -36.5]], // Pokémon Center
  [2.6, [-6, -37], [0, -41], [6, -44]], // Mart
  [2.2, [-19, -17], [-31.5, -18]], // Seaside House
  [2.4, [-1, -23], [6, -27], [12, -30], [17, -32]], // building site
  [2.2, [26, -13], [28, -22], [30.6, -28], [30.8, -34]], // warehouse door
  [3.0, [-46, 22.5], [-30, 21], [0, 21], [42, 21]], // quay promenade
  [2.2, [3, 15], [14, 12.5]],
  [2.2, [-29, 20], [-29.2, 12.5]],
  [2.2, [-32, 20], [-32, 29]],
  [2.2, [32.5, 20], [32.5, 10]],
  [2.2, [-40, 1], [-40, 12], [-40, 21]],
  [2.2, [12, -30], [12, -24], [16, -15]],
];
export const routes = shapeSet(ROUTES.map(([w, ...path]) => ({ path, w })), 20);

/** Lawns cut into the paving. */
export const LAWNS = [
  { oval: [-33, -28.5, 9, 5.2] }, // north-west park
  { oval: [-17.5, -42.5, 3.6, 4.5] }, // beside the Center
  { oval: [-28, -10.5, 5, 3] },
  { oval: [-36, -7.5, 6, 2.6] },
  { oval: [-16, 6.5, 6.5, 5] }, // palm garden
  { oval: [17, -4.5, 9.5, 3.6] }, // south of the east street
  { oval: [6.5, -4, 3.2, 3.4] },
  { oval: [26, -21.5, 4, 3.6] },
  { oval: [-0.5, -31.5, 2.4, 3] },
  { oval: [40, -3, 8, 5] },
  { oval: [26, 3, 2.6, 5] },
];
const lawns = shapeSet(LAWNS, 10);

const paving = shapeSet([
  ...ROUTES.slice(0, 9).map(([w, ...path]) => ({ path: path.map(([x, z]) => [Math.min(x, 40), Math.max(z, -74)]), w: w + 1.3 })),
  { disc: [PX, PZ, PR + 0.8] },
  { disc: [-22.5, -35.5, 6] }, { disc: [6, -43, 5.5] }, { disc: [-30, -18, 3.5] },
  { oval: [13, -21.5, 11, 6] }, // market
  { oval: [8, -32, 5, 6] },
  rect(-44, 13.5, 46, 31, 3), rect(WALL.x0, 20, WALL.x1, 31),
  { disc: [14, 12, 6] }, { disc: [32.5, 11, 5] }, { disc: [-29, 13, 5] },
  { oval: [-8, -30, 8, 5] },
], 10);
const townSet = shapeSet(TOWN, 60);
const siteSet = shapeSet([rect(SITE.x - SITE.hw, SITE.z - SITE.hd, SITE.x + SITE.hw, SITE.z + SITE.hd, 1.5)], 10);
const yardSet = shapeSet([rect(YARD.x0, YARD.z0, YARD.x1, YARD.z1, 4)], 20);
const yardPave = shapeSet([
  { path: [[-44, 0], [-62, 0], [-70, -6], [-70, -14]], w: 2.6 },
  rect(-78, -15, -62, -8, 2), { disc: [-70, -4, 6.5] }, { oval: [-70, 1, 7, 4] },
], 10);

/** Signed distance to paved ground (negative inside). */
export function paveD(x, z) {
  if (x < -50) return yardPave.d(x, z, 6);
  if (x > 60 || z < -90) return 10;
  let d = paving.d(x, z, 8);
  if (d > 4) return d;
  d = Math.max(d, -lawns.d(x, z, 6), -siteSet.d(x, z, 6));
  if (z > -46 && z < 18 && x < 40) d = Math.max(d, townSet.d(x, z, 8) + 0.8);
  return d;
}
const siteD = (x, z) => siteSet.d(x, z, 8);

// ---------------- coast ----------------
const water = shapeSet(L.water, 60);
const walk = shapeSet([...L.ground, ...L.trails.map((t) => ({ path: t.pts, w: t.w }))], 60);

/** z of the shoreline beyond the mapped coast. */
function farShore(x) {
  const wob = (fbm(x * 0.006 + 3, 1.7, 3) - 0.5) * 120;
  if (x < 0) { const o = Math.max(0, -x - 150); return 20 + smooth(0, 500, o) * 230 + wob * smooth(0, 150, o); }
  const o = Math.max(0, x - 210); return 12 + smooth(0, 600, o) * 260 + wob * smooth(0, 150, o);
}

function coastRaw(x, z) {
  let c = water.d(x, z, 60);
  // beyond the layout's water shapes the coast carries on
  if (x < -128) c = lerp(c, clamp(farShore(x) - z, -60, 60), smooth(-128, -160, x));
  if (x > 175) c = lerp(c, clamp(farShore(x) - z, -60, 60), smooth(175, 215, x));
  if (z > 20 && x > -80 && x < -44) {
    // soften the square headland under the lighthouse
    const k = smooth(-80, -74, x) * smooth(-44, -50, x);
    const shore = 28.5 + 1.5 * Math.sin(x * 0.21) + smooth(-66, -76, x) * 10;
    c = lerp(c, Math.min(c, shore - z), k);
  }
  if (x > 48 && x < 200) {
    // natural wobble away from walkable ground
    const free = smooth(1, 8, walk.d(x, z, 10));
    c += (fbm(x * 0.08, z * 0.08, 2) - 0.5) * 7 * free * smooth(50, 58, x);
    // rocky arms cradle Driftwood Cove
    const arm = (ax, az, rx, rz) => (1 - Math.hypot((x - ax) / rx, (z - az) / rz)) * Math.min(rx, rz);
    c = Math.max(c, arm(84, 27, 7, 9), arm(122, 27, 8, 10));
  }
  return c;
}
const coastGrid = bakeGrid([-180, -40, 240, 150], 2, coastRaw);
/** Distance inland from the shoreline; negative at sea. */
export function coast(x, z) {
  if (x > -176 && x < 236 && z > -36 && z < 146) return coastGrid(x, z);
  if (z <= -36 && x > -176 && x < 236) return 60;
  return clamp(farShore(x) - z, -200, 200);
}

const inWall = (x) => smooth(WALL.x0 - 3, WALL.x0, x) * smooth(WALL.x1 + 3, WALL.x1, x);

/** Weight of the level town ground. */
function townK(x, z) {
  const d = Math.max(-96 - x, x - 52, -82 - z);
  return smooth(14, 0, d);
}

const bump = (x, z, cx, cz, r) => { const q = Math.hypot(x - cx, z - cz) / r; return q >= 1 ? 0 : (1 - q * q) ** 2; };

/** x of the road leaving north through the gate. */
export const northRoad = (z) => -8 + Math.sin((z + 80) * 0.05) * 5 * smooth(-80, -110, z);

/** Rolling floor of the fields east of town. */
export function base(x, z) {
  const tk = townK(x, z);
  if (tk >= 1) return TY;
  let g = TY + (fbm(x * 0.025 + 5, z * 0.025, 2) - 0.5) * 1.6;
  g += 3.4 * bump(x, z, RISE[0], RISE[1] - 2, 30) + 1.2 * bump(x, z, 60, -40, 16);
  g += 2 * smooth(-85, -130, z);
  return lerp(g, TY, tk);
}

const rockiness = (x, z) => clamp(Math.max(smooth(-70, -76, x) * smooth(-100, -92, x), bump(x, z, 84, 27, 14) * 2, bump(x, z, 122, 27, 15) * 2, smooth(128, 140, x)), 0, 1);

/** `g` is the height the shared builder proposed; its hills are kept beyond the town. */
export function shape(x, z, g, e) {
  let h = base(x, z);
  if (e > 0) {
    // keep the ground around town level for the back streets
    const near = lerp(1, smooth(24, 60, Math.max(-92 - x, x - 46, -72 - z)), smooth(70, 50, x));
    const south = x > 44 ? 0.2 + 0.8 * smooth(12, -24, z) : 1; // fields fall open toward the sea
    const road = z < -70 ? smooth(3, 22, Math.abs(x - northRoad(z))) : 1;
    h += Math.max(0, g - h) * near * south * road * (x > 44 ? 0.55 + 0.45 * smooth(15, 45, e) : 1);
    // the mound Diglett's Cave burrows into
    const m = Math.hypot((x - 175) / 40, (z - CAVE.z) / 60);
    if (m < 1.5) h = lerp(h, Math.min(h, base(x, z) + 4), smooth(1.5, 0.8, m)) + (5 + fbm(x * 0.05, z * 0.05, 3) * 8) * smooth(1.3, 0.2, m) * smooth(0, 25, e);
  }
  // behind the cave mouth the earth closes over
  const cm = Math.hypot(x - CAVE.x - 8, (z - CAVE.z) * 0.8);
  if (cm < 16 && x > CAVE.x) {
    h += 5 * smooth(CAVE.x + 9, CAVE.x + 16, x) * smooth(16, 5, cm);
  }
  if (z < -30 && x > -90) return h;
  const wk = inWall(x);
  let out = h;
  if (wk < 1) {
    const c = coast(x, z), cove = bump(x, z, COVE[0], COVE[1] + 2, 26), rk = rockiness(x, z);
    const run = lerp(lerp(12, 16, clamp(cove * 2, 0, 1)), 4, rk);
    if (c < 0) out = WY + 0.05 - 7 * (1 - Math.exp(c * lerp(0.045, 0.12, rk) * (1 - cove * 0.35))) - 0.05;
    else {
      // hills fall back from the shore
      const top = Math.max(lerp(Math.min(h, 1.2), h, smooth(run, run + 30 - rk * 20, c)), WY + 0.6);
      const t = clamp(c / run, 0, 1);
      out = lerp(WY + 0.05, top, lerp(t * (2 - t), smooth(0, 1, t), 0.5 + rk * 0.5));
      if (e < 0) out = Math.max(out, lerp(WY + 0.3, out, smooth(0, 3, c)));
      // dunes behind the beach
      if (e > 1 && c > 6 && x > 50 && rk < 0.5) out += smooth(6, 11, c) * smooth(26, 15, c) * smooth(1, 5, e) * (0.5 + fbm(x * 0.12, z * 0.12, 2) * 1.8);
    }
    // keep a dry lip under walkable ground near the water
    if (e < 1 && c > -1.5 && c < 2 && x > 60) out = Math.max(out, WY + 0.25 - Math.max(0, e) * 0.3);
  }
  if (wk > 0) {
    // sheer drop hidden inside the seawall
    const q = z < SHORE + 0.2 ? h : Math.min(h, WY - 3.2 - Math.min(3, (z - WALL.z) * 0.15));
    out = lerp(out, q, wk);
  }
  // level ground under the tunnel
  if (x > CAVE.x - 4 && x < CAVE.x + 12 && Math.abs(z - CAVE.z) < 8) {
    const k = smooth(CAVE.x - 4, CAVE.x - 1, x) * smooth(CAVE.x + 12, CAVE.x + 9.5, x) * smooth(8, 5, Math.abs(z - CAVE.z));
    out = lerp(out, base(CAVE.x - 2.5, CAVE.z), k);
  }
  return out;
}

export function paint(x, z, o, e) {
  const n = noise(x * 0.3, z * 0.3) - 0.5, h = o.h;
  o.pave = 0; o.sand = 0; o.autumn = 0; o.rocky = 0;
  const wk = inWall(x), c = z < -30 && x > -90 ? 60 : coast(x, z);
  let path = o.path;

  if (x < 56 && z > -100) {
    const d = paveD(x, z);
    o.pave = smooth(1, -1, d);
    // the dirt road gives way to paving inside town
    const inTown = smooth(4, -2, townSet.d(x, z, 8));
    path *= 1 - inTown;
    if (x < -44 && z < 12 && z > -34) path = 0;
    if (x > -44 && x < -36 && Math.abs(z) < 6) path = 0;
    const s = siteD(x, z);
    if (s < 3) path = Math.max(path, smooth(2.2, 0.8, s + n));
    if (z > 18 && wk > 0.5 && z < WALL.z + 1) o.pave = 1;
    // parade ground in the gym yard
    if (x < -54 && z < 10 && z > -32) {
      const yd = yardSet.d(x, z, 6);
      const drill = Math.hypot((x + 78) / 1.2, z + 1) - 5;
      path = Math.max(path, smooth(1, -1, Math.min(drill, Math.hypot(x + 61, z + 9) - 3.5) + n * 1.5) * smooth(0, -1, yd));
    }
    if (z < -74 && Math.abs(x + 8) < 10) path = smooth(3.6, 2.4, Math.abs(x - northRoad(z)) + n);
  }

  if (wk < 1 && c < 40) {
    const cove = clamp(bump(x, z, COVE[0], COVE[1] - 1, 24) * 2.2, 0, 1);
    const width = (x < 0 ? 3.5 : 10) + cove * 11;
    let s = smooth(width + 1.5, width - 1.5, c + n * 3 + (fbm(x * 0.1, z * 0.1, 2) - 0.5) * 5);
    s = Math.max(s, smooth(WY + 0.75, WY + 0.5, h));
    if (cove > 0) s = Math.max(s, smooth(13, 10, Math.hypot((x - COVE[0]) * 0.9, z - COVE[1] - 1) + n * 3));
    // sand creeps up the path into the cove
    if (x > 90 && x < 106 && z > 0) s = Math.max(s, path * smooth(2, 8, z));
    const rocky = rockiness(x, z);
    o.sand = s * (1 - wk) * (1 - smooth(0.4, 0.8, rocky));
    if (rocky > 0.2) o.rock = Math.max(o.rock, smooth(0.3, 0.7, rocky) * smooth(7, 3, c + n * 3));
    path *= 1 - o.sand;
  }
  if (wk > 0.5) { o.rock = 0; if (z > WALL.z) o.sand = 1; }
  if (x > -78 && x < -44 && z > 15) o.rock *= smooth(-1, 2, e);

  // lush lawns in town, sun-dried turf along Route 11
  o.forest = 0.6 * smooth(56, 40, x);
  o.bare = smooth(10, 40, e) * 0.4;
  if (x > 40) {
    const k = smooth(44, 70, x);
    o.rocky = k * 0.5 * smooth(0.45, 0.7, fbm(x * 0.03, z * 0.03, 2)) * (0.5 + 0.5 * smooth(-40, 10, z));
    o.bare = Math.max(o.bare, k * 0.25 * smooth(14, 6, c));
    // churned earth at the burrow
    const cm = Math.hypot(x - CAVE.x + 2, (z - CAVE.z) * 1.1);
    path = Math.max(path, smooth(9, 6, cm + n * 3), smooth(9, 6, Math.hypot(x - CAVE.x - 6, z - CAVE.z)));
    o.rock *= smooth(25, 50, Math.hypot(x - CAVE.x - 20, z - CAVE.z)) * (0.3 + 0.7 * smooth(10, 30, e));
  }
  o.path = path * (1 - o.tall);
  o.grass = (1 - smooth(0.15, 0.6, Math.max(o.path, o.sand, o.rock, o.pave))) * (h > WY + 0.25 ? 1 : 0) * smooth(64, 44, e);
}
