import { clamp, lerp, smooth, noise, fbm } from '../../../../../core.js';
import { shapeSet, curve, bakeGrid } from '../../../../geo.js';
import layout, { ROUTE, ROAD } from '../../layout/route.js';
import { plantGround } from '../../layout/plant.js';

// Shared plan of the Route 9 canyon: where the floor, cliffs and set pieces lie.
// Pure geometry, so look/route.js can use it in Node.

export const WATER_Y = -0.9;
export const MARGIN = 80;
// Covers the terrain field with some slack.
export const BOX = [-226, -156, 214, 160];

/** Local frame with +Z along `ry`, matching the town kit. */
export function frame(x, z, ry) {
  const c = Math.cos(ry), s = Math.sin(ry);
  return {
    x, z, ry, c, s,
    wx: (a, b) => x + a * c + b * s,
    wz: (a, b) => z - a * s + b * c,
    at: (a, b) => [x + a * c + b * s, z - a * s + b * c],
    la: (px, pz) => (px - x) * c - (pz - z) * s,
    lb: (px, pz) => (px - x) * s + (pz - z) * c,
  };
}

const trail = (id) => layout.trails.find((t) => t.id === id);
const trailShape = (t) => ({ path: t.sharp ? t.pts : curve(t.pts, t.w), w: t.w, sharp: true });
export const ROADLINE = curve([[-134, -18], ...ROAD.slice(1), [10, 64]], 2);

// The road beyond the west gate keeps running toward Cerulean.
export const WEST_ROAD = [[-130, -18], [-150, -16], [-172, -22], [-200, -30], [-240, -30]];

export const CAVE = frame(ROUTE.mouth[0], ROUTE.mouth[1], ROUTE.mouthYaw);
export const CAVE_FACE = 0.4; // local z of the cave mouth
export const CAVE_DEPTH = 9;
export const GATE = frame(ROUTE.entrance[0] - 1.5, ROUTE.entrance[1], Math.PI / 2);
export const LODGE = frame(ROUTE.center.x, ROUTE.center.z, ROUTE.center.ry);

// The arch stands on its anchor and crosses the road squarely.
function roadYaw(x, z) {
  let best = 1, bd = 1e9;
  for (let i = 1; i < ROADLINE.length - 1; i++) { const d = Math.hypot(ROADLINE[i][0] - x, ROADLINE[i][1] - z); if (d < bd) { bd = d; best = i; } }
  const a = ROADLINE[best - 1], b = ROADLINE[best + 1];
  return Math.atan2(b[0] - a[0], b[1] - a[1]);
}
export const ARCH = frame(ROUTE.arch[0], ROUTE.arch[1], roadYaw(ROUTE.arch[0], ROUTE.arch[1]));

export const LOOKOUT = { x: ROUTE.lookout[0], z: ROUTE.lookout[1], r: 8, lift: 8, view: 0.45 }; // view: yaw of the open vista
export const HOLLOW = { x: -96, z: -54, r: 7 };
export const CAMP = { x: ROUTE.camp[0], z: ROUTE.camp[1] };
// The broken bridge leaves the bank just north of the surf lane.
export const BRIDGE = { x: 46.5, z: ROUTE.shore[1] - 9.8, hw: 1.9, len: 13 };
// A fishing jetty south of the surf water.
export const JETTY = { x: 50.5, z: 36 };

/** 1 where this scenery owns the ground, 0 on and around the Power Plant island. */
function own(x, z) {
  const dx = Math.max(70 - x, x - 142, 0), dz = Math.max(-70 - z, z - 30, 0);
  return smooth(0, 10, Math.hypot(dx, dz));
}
export const mine = (x, z, m = 0) => !(x > 68 - m && x < 144 + m && z > -72 - m && z < 32 + m);

const mainland = layout.ground.filter((g) => !g.cut && !plantGround.includes(g));
const floorShapes = [
  ...mainland, ...layout.trails.map(trailShape),
  { path: WEST_ROAD, w: 6 },
  { rect: [ROUTE.center.x - 2, ROUTE.center.z, 9, 12, 0, 3] }, // yard around the lodge
  { oval: [CAMP.x, CAMP.z + 0.5, 14.5, 13] }, // room for tents around the camp
  { rect: [BRIDGE.x + 1, BRIDGE.z, 6, 4.5, 0, 2] }, // bridge abutment
];
const floorSet = shapeSet(floorShapes, 90);
const mainSet = shapeSet(mainland, 40);
const waterSet = shapeSet(layout.water.filter((w) => !w.cut), 60);
const surfSet = shapeSet(layout.surf, 60);
const roadSet = shapeSet([...layout.roads, { path: WEST_ROAD, w: 2.2 }], 12);
// Trail points carry their clearing width, which would widen the worn track to match.
const trackSet = shapeSet([...layout.roads, ...layout.trails.map((t) => ({ path: trailShape(t).path.map(([x, z]) => [x, z]), w: 1.3, sharp: true }))], 6);
const lookPts = curve(trail('lav_r9_lookout').pts, 3.5);
const lookLen = [0]; for (let i = 1; i < lookPts.length; i++) lookLen.push(lookLen[i - 1] + Math.hypot(lookPts[i][0] - lookPts[i - 1][0], lookPts[i][1] - lookPts[i - 1][1]));

const waterRaw = (x, z) => Math.min(waterSet.d(x, z, 60), surfSet.d(x, z, 60));
const roadDist = (x, z) => roadSet.d(x, z, 12);

function lookLift(x, z) {
  if (x < -90 || x > 10 || z > -25 || z < -110) return 0;
  let best = 1e9, t = 0;
  for (let i = 0; i < lookPts.length - 1; i++) {
    const [ax, az] = lookPts[i], [bx, bz] = lookPts[i + 1], dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz;
    const u = clamp(((x - ax) * dx + (z - az) * dz) / l2, 0, 1), d = Math.hypot(x - ax - dx * u, z - az - dz * u);
    if (d < best) { best = d; t = (lookLen[i] + (lookLen[i + 1] - lookLen[i]) * u) / lookLen[lookLen.length - 1]; }
  }
  const k = smooth(0.02, 0.8, t) * LOOKOUT.lift;
  // hold the height across the trail and fall away just outside it
  const dl = Math.hypot(x - LOOKOUT.x, z - LOOKOUT.z) - LOOKOUT.r;
  const out = Math.min(best - 4, dl);
  const m = mainSet.d(x, z, 40);
  return k * smooth(lerp(9, 4.5, smooth(0.6, 0.8, t)), 1.2, out) * smooth(0.5, 7, m);
}

/** How open the view from the lookout is at (x, z): 1 inside the vista. */
export function vista(x, z) {
  const dx = x - LOOKOUT.x, dz = z - LOOKOUT.z, d = Math.hypot(dx, dz);
  if (d < 1) return 1;
  const c = (dx * Math.sin(LOOKOUT.view) + dz * Math.cos(LOOKOUT.view)) / d;
  return smooth(0.5, 0.78, c) * smooth(60, 40, d);
}

function baseRaw(x, z) {
  // the pass climbs gently out of Cerulean and drops to the reservoir
  let h = 3.2 * smooth(-150, -60, x) * smooth(30, -10, x) * smooth(14, 40, Math.hypot(x - CAVE.x, z - CAVE.z));
  h -= 1.6 * smooth(30, 8, Math.hypot(x - CAMP.x, z - CAMP.z));
  h -= 0.8 * smooth(16, 4, Math.hypot(x - HOLLOW.x, z - HOLLOW.z));
  h += lookLift(x, z);
  return h * smooth(4, 22, waterRaw(x, z));
}

const ridge = (x, z) => 1 - Math.abs(noise(x, z) * 2 - 1);

/** Height of the first cliff tier above the floor. */
function tierRaw(x, z) {
  const n = fbm(x * 0.035 + 11, z * 0.035, 3);
  // northern walls tower; southern walls stay lower so the sun reaches the floor
  const south = smooth(-22, 0, z) * smooth(10, -10, x);
  let t = lerp(9.5, 5.2, south) * (0.55 + n * 0.95);
  // the crag inside the loop
  const loop = smooth(26, 12, Math.hypot((x + 80) * 0.8, (z - 2) * 1.6));
  t = lerp(t, 7.5, loop);
  // open up toward Cerulean
  t *= lerp(1, 0.45, smooth(-125, -165, x));
  // the hollow sits in a deeper bowl
  t = lerp(t, 9, smooth(22, 10, Math.hypot(x - HOLLOW.x, z - HOLLOW.z)));
  // the massif that holds Rock Tunnel
  const b = CAVE.lb(x, z), a = Math.abs(CAVE.la(x, z));
  const mass = smooth(26, -4, b + (n - 0.5) * 20) * smooth(64, 22, a + (n - 0.5) * 20);
  t = lerp(t, 17 + n * 8, mass);
  // low banks by the water
  t *= lerp(0.25, 1, smooth(6, 26, waterRaw(x, z)));
  return t * (1 - vista(x, z));
}

let G = null;
function grids() {
  if (G) return G;
  const st = 2;
  const edge = bakeGrid(BOX, st, (x, z) => floorSet.d(x, z, 90));
  const water = bakeGrid(BOX, st, waterRaw);
  const base = bakeGrid(BOX, st, baseRaw);
  const tier = bakeGrid(BOX, 4, (x, z) => tierRaw(x, z));
  const far = bakeGrid(BOX, 4, (x, z) => {
    const n = fbm(x * 0.012 + 40, z * 0.012 + 7, 4), r = ridge(x * 0.02 + 3, z * 0.02 + 9) * 0.65 + ridge(x * 0.05, z * 0.05 + 4) * 0.35;
    const south = smooth(-10, 50, z) * smooth(0, -30, x);
    return (18 + n * 34 + r * 22) * lerp(1, 0.6, south) * lerp(1, 0.5, smooth(-130, -200, x)) * lerp(1, 0.55, smooth(20, 70, x) * (1 - smooth(60, 90, z) * smooth(60, 30, x)));
  });
  return (G = { edge, water, base, tier, far });
}

/** Distance to the open floor, ignoring outcrop cut-outs. */
export const floorDist = (x, z) => grids().edge(x, z);
export const waterDist = (x, z) => grids().water(x, z);
export const base = (x, z) => grids().base(x, z);
export const tier = (x, z) => grids().tier(x, z);

/** Distance from the floor at which the first wall rises. */
const wallAt = (x, z) => 2.2 + (noise(x * 0.09 + 5, z * 0.09) - 0.5) * 2.4;

// Stepped profile: flat benches between steep risers.
function steps(v, n, sharp = 0.35) {
  const q = v * n, i = Math.floor(q), f = q - i;
  return (i + smooth(0.5 - sharp / 2, 0.5 + sharp / 2, f)) / n;
}

/** Rock relief above the floor. */
function relief(x, z) {
  const g = grids(), e = g.edge(x, z);
  if (e <= 0) return 0;
  const w0 = wallAt(x, z), t = g.tier(x, z);
  const wob = (noise(x * 0.04 + 21, z * 0.04) - 0.5) * 22 + (noise(x * 0.13, z * 0.13 + 8) - 0.5) * 6;
  let h = smooth(0, w0, e) * 0.5 * Math.min(1, t / 3);
  // first wall, split in two ledges where it is tall
  const two = smooth(6, 10, t);
  h += t * (1 - 0.4 * two) * smooth(w0, w0 + 2.6, e);
  h += t * 0.4 * two * smooth(w0 + 5, w0 + 7.5, e + wob * 0.2);
  // upper benches and the massif behind
  const u = clamp((e - 10 + wob * smooth(4, 20, e)) / 50, 0, 1);
  if (u > 0) {
    const v = vista(x, z);
    h += g.far(x, z) * lerp(steps(u, 3.5, 0.4), u, 0.3) * (1 - v);
    h += (ridge(x * 0.08, z * 0.08 + 3) - 0.5) * 5 * smooth(0.05, 0.4, u) * (1 - v);
  }
  return h;
}

/** Terrain height for terrain.shape. `h` is the builder's default. */
export function shape(x, z, h) {
  const k = own(x, z);
  if (k <= 0) return h;
  const y = height(x, z);
  return y;
}

// The builder samples each point several times, so whole-metre samples are remembered.
const HW = BOX[2] - BOX[0] + 1, HH = BOX[3] - BOX[1] + 1;
let memo = null;
function height(x, z) {
  const i = x - BOX[0], j = z - BOX[1];
  if (!Number.isInteger(i) || !Number.isInteger(j) || i < 0 || j < 0 || i >= HW || j >= HH) return heightRaw(x, z);
  memo ||= new Float32Array(HW * HH).fill(NaN);
  const q = j * HW + i;
  return memo[q] === memo[q] ? memo[q] : (memo[q] = heightRaw(x, z));
}

function heightRaw(x, z) {
  const g = grids(), wd = g.water(x, z);
  let y = g.base(x, z) + (fbm(x * 0.03 + 3, z * 0.03, 2) - 0.5) * 0.9;
  // keep set pieces level
  const flat = Math.max(smooth(20, 14, Math.hypot(x - ROUTE.center.x, z - ROUTE.center.z)), smooth(16, 10, Math.hypot(x - CAVE.x, z - CAVE.z)),
    smooth(12, 8, Math.hypot(x - LOOKOUT.x, z - LOOKOUT.z)), smooth(18, 14, Math.hypot(x - CAMP.x, z - CAMP.z)), smooth(12, 7, Math.hypot(x - GATE.x, z - GATE.z)));
  y = lerp(y, g.base(x, z), flat);
  const e = g.edge(x, z);
  let r = relief(x, z);

  // Rock Tunnel: the cliff closes across the end of the road, with a slot left for the passage.
  const a = CAVE.la(x, z), b = CAVE.lb(x, z);
  if (Math.abs(a) < 50 && b < 6 && b > -70) {
    const face = CAVE_FACE - 1.5 - Math.max(0, Math.abs(a) - 6) * 0.15;
    const wall = smooth(face, face - 4, b) * smooth(40, 14, Math.abs(a) + (noise(x * 0.1, z * 0.1) - 0.5) * 10) * smooth(-68, -40, b);
    r = Math.max(r, wall * (16 + 14 * smooth(-6, -30, b)));
    const slot = smooth(8.5, 6, Math.abs(a)) * smooth(-CAVE_DEPTH - 6, -CAVE_DEPTH - 2.5, b);
    r *= 1 - slot;
  }
  y += r;

  if (wd < 30) {
    if (wd < 0) y = WATER_Y + 0.5 - Math.min(4.5, -wd * 0.4 + 0.6);
    else {
      const beach = lerp(WATER_Y + 0.45, Math.max(g.base(x, z), WATER_Y + 0.7), smooth(0, 9, wd));
      // rocky bluffs rise behind a narrow shingle beach away from the landing
      const bluff = smooth(3, 16, e) * smooth(2.5, 7, wd + (noise(x * 0.08, z * 0.08) - 0.5) * 4);
      const cliff = beach + Math.max(r, 6 + g.far(x, z) * 0.7 * steps(clamp((wd - 10) / 40, 0, 1), 3) * smooth(8, 30, e)) * bluff;
      y = lerp(lerp(beach, y, smooth(4, 14, wd)), Math.max(cliff, lerp(beach, y, smooth(4, 14, wd))), bluff);
      y = lerp(y, g.base(x, z) + r, smooth(18, 30, wd));
    }
  }
  return y;
}

/** Surface masks for terrain.paint. */
export function paint(x, z, o) {
  const k = own(x, z);
  if (k <= 0) return;
  const g = grids(), e = g.edge(x, z), wd = g.water(x, z);
  const n = fbm(x * 0.07 + 60, z * 0.07, 3), f = noise(x * 0.3, z * 0.3) - 0.5;
  const y = height(x, z), sl = e > -1 || wd < 30 ? Math.hypot(height(x + 1, z) - y, height(x, z + 1) - y) : 0;
  const hollow = smooth(17, 8, Math.hypot(x - HOLLOW.x, z - HOLLOW.z) + f * 2) + smooth(7, 3, Math.abs(x + 100)) * smooth(-30, -38, z) * smooth(-50, -44, z);
  const green = Math.min(1, hollow);
  const west = smooth(-120, -160, x);

  let rock = smooth(0.55, 0.95, sl), path = Math.min(o.path, smooth(0.8, -0.4, trackSet.d(x, z, 4) + f * 1.4)), sand = 0;
  // bare slabs and scree on the floor, thickest under the walls
  const scree = smooth(-3.5, 1, e + (n - 0.5) * 4);
  let grit = smooth(0.7, 0.76, n + scree * 0.25) * (1 - green) * (1 - west * 0.7) * smooth(10, 14, Math.hypot(x - CAMP.x, z - CAMP.z));
  for (const [ox, oz, r] of ROUTE.outcrops) { const d = Math.hypot(x - ox, z - oz) - r; if (d < 4) grit = Math.max(grit, smooth(2.2, 0.3, d + f * 2)); }
  rock = Math.max(rock * smooth(-1, 1, e), grit * smooth(0, 2.5, e));
  path = Math.max(path, grit * smooth(3, 0.5, e));
  if (e > 6) rock = Math.max(rock, smooth(0.45, 0.52, n + 0.04) * (1 - green * 0.8));

  // worn ground
  const worn = (cx, cz, rx, rz) => smooth(1.5, -1.5, (Math.hypot((x - cx) / rx, (z - cz) / rz) - 1) * Math.min(rx, rz) + f * 2);
  if (x < -130) path = Math.max(path, smooth(0.6, -0.6, roadDist(x, z) + f * 1.2));
  path = Math.max(path, worn(CAMP.x - 1, CAMP.z + 1.5, 7.5, 5.5), worn(21, 26, 4, 5), worn(CAVE.wx(0, 1), CAVE.wz(0, 1), 5, 5));
  const ca = Math.abs(CAVE.la(x, z)), cb = CAVE.lb(x, z);
  if (ca < 9 && cb < 3 && cb > -18) { path = 1; rock = 0; }
  path = Math.max(path, worn(BRIDGE.x, BRIDGE.z + 2, 4, 5) * 0.9);
  if (green > 0.3) path *= 1 - green * 0.85;
  rock *= 1 - smooth(0.3, 0.7, path);

  if (wd < 14) {
    const beach = smooth(7, 3.5, wd + f * 2 + (n - 0.5) * 5);
    sand = beach * (1 - smooth(0.5, 0.9, sl));
    if (wd > 0.5) rock = Math.max(rock, smooth(0.5, 0.8, sl)); else rock = 0;
    path *= smooth(1, 4, wd);
  }
  path = Math.max(path, worn(LOOKOUT.x, LOOKOUT.z, 6.5, 6.5));
  rock *= 1 - smooth(0.3, 0.7, path);
  if (o.tall > 0) { rock *= 1 - o.tall; path *= 1 - o.tall; }

  const cover = Math.max(path, sand, rock);
  const grass = (1 - smooth(0.15, 0.6, cover)) * (o.h > WATER_Y + 0.25 ? 1 : 0) * (e > 25 ? 0.5 : 1);
  const ao = 1 - 0.3 * smooth(-3, 1.5, e) * smooth(6, 2, e) * smooth(1, 5, g.tier(x, z));

  // dry golden turf in the canyon, greener toward Cerulean and in the hollow
  // bare rock takes the warm cast; the floor keeps only a little, so few leaves blow about
  const warm = 1 - smooth(-20, 30, x + z * 0.6);
  const autumn = lerp(lerp(0.12 + (fbm(x * 0.02, z * 0.02 + 30, 2) - 0.5) * 0.3, 0.3 + 0.6 * warm, smooth(0.3, 0.8, rock) * smooth(0, 3, e)), 0, Math.max(green, west)) * (1 - o.tall);
  const soft = Math.max(smooth(18, 10, Math.hypot(x - CAMP.x, z - CAMP.z)), smooth(16, 8, wd) * 0.6);
  const rocky = lerp(rock > 0.5 ? 1 : lerp(0.95, 0.3, soft), 0.2, Math.max(green, west * 0.8));
  o.path = lerp(o.path, path, k); o.sand = lerp(o.sand, sand, k); o.rock = lerp(o.rock, rock, k);
  o.grass = lerp(o.grass, grass, k); o.ao = lerp(o.ao, ao, k);
  o.rocky = lerp(o.rocky, rocky, k); o.autumn = autumn * k; o.forest = green * 0.75 * k;
}
