import { fbm, noise, smooth, lerp } from '../../../../../core.js';
import { shapeSet, bakeGrid } from '../../../../geo.js';

// Terrain, light and hand-placed sites of the Safari Zone. Pure data and math, usable in Node:
// layout/safari.js spreads LOOK into the area definition and the scene reads the same sites.

export const WATER = -0.9;
const hyp = (a, b) => Math.sqrt(a * a + b * b);

// ---- sites shared by terrain shaping and dressing ----
/** Watering holes outside walkable ground: [x, z, rx, rz]. */
export const HOLES = [[33, 73, 5.5, 4], [-35, 24, 4.5, 3.6], [58, -82, 5, 4], [111, 14, 4.2, 5], [-107, 0, 4, 5]];
/** Viewing platforms: [x, z, yaw]. */
export const TOWERS = [[-23, 29, 2.6], [-15.5, -49, 0.6], [-40.5, 9, 1.4], [50, -7, -1.6]];
/** Feeding troughs: [x, z, yaw]. */
export const TROUGHS = [[-27, 61, 1.3], [29, 50, -1.2], [100, 1.5, -1.9], [-23, -86, 0.8], [-90, -5, 1.2]];
export const JEEP = [-8.8, 91.5, 2.6];
export const ARCH = [0, 78.5];
export const PUMP = [-42, 25];
export const RIDGE = [104, -28];
export const GROVE = [6, -116];
export const ELDER = [12.5, -127];
export const SECRET = [-102, -28];
export const ISLE = [4, -8];
/** Red rock mesas around the eastern range: [x, z, radius, height]. */
export const MESAS = [
  [128, 30, 13, 20], [134, -8, 12, 26], [134, -52, 13, 24], [104, -62, 10, 17], [118, 62, 12, 14],
  [70, -22, 5, 9], [93, -38, 3.6, 8], [62, -26, 6, 11], [84, 62, 7, 10], [150, 10, 16, 30],
];

// ---- range weights ----
let warpG, hillG, rollG;
const FIELD = [-200, -220, 210, 210];
function grids() {
  warpG = bakeGrid(FIELD, 4, (x, z) => (fbm(x * 0.03 + 11, z * 0.03 + 5, 2) - 0.5) * 26);
  hillG = bakeGrid(FIELD, 4, (x, z) => fbm(x * 0.016 + 31, z * 0.016, 3));
  rollG = bakeGrid(FIELD, 4, (x, z) => (fbm(x * 0.02 + 3, z * 0.02, 3) - 0.5) * 1.6);
}
const warp = (x, z) => { if (!warpG) grids(); return warpG(x, z); };
/** Red rock of the east. */
export const eastK = (x, z, w = warp(x, z)) => smooth(40, 62, x + w * 0.6) * smooth(68, 46, z + w * 0.5) * smooth(-72, -48, z + w * 0.6);
/** Green marsh of the west. */
export const westK = (x, z, w = warp(x, z)) => smooth(-36, -58, x + w * 0.6) * smooth(56, 30, z + w * 0.5) * smooth(-92, -66, z + w * 0.6);
/** High grass of the north. */
export const northK = (x, z, w = warp(x, z)) => smooth(-38, -56, z + w * 0.6) * smooth(-62, -40, x + w * 0.6) * smooth(86, 64, x + w * 0.5);
export const groveK = (x, z) => smooth(34, 14, hyp(x - GROVE[0], z - GROVE[1] - 4)) * smooth(-90, -100, z);
export const secretK = (x, z) => smooth(26, 12, hyp(x - SECRET[0], z - SECRET[1]));

const ovalD = (x, z, [cx, cz, rx, rz]) => {
  const u = (x - cx) / rx, v = (z - cz) / rz, k = hyp(u, v);
  return k < 1e-6 ? -Math.min(rx, rz) : ((k - 1) * hyp(x - cx, z - cz)) / k;
};
/** Distance to the nearest watering hole's rim. */
export function holeD(x, z) {
  let d = 99;
  for (const h of HOLES) if (Math.abs(x - h[0]) < 20 && Math.abs(z - h[1]) < 20) d = Math.min(d, ovalD(x, z, h) + (noise(x * 0.3, z * 0.3) - 0.5) * 1.2);
  return d;
}

// ---- relief ----
export function base(x, z) {
  const east = 4.5 * smooth(38, 78, x) * smooth(64, 24, z) * smooth(-80, -40, z);
  const north = 3 * smooth(-30, -72, z);
  // Sunbaked Ridge climbs out of the eastern range
  const ridge = 4.2 * smooth(-2, -26, z) * smooth(88, 102, x) * smooth(-60, -40, z);
  const west = -0.3 * smooth(-50, -80, x) * smooth(40, 15, z) * smooth(-50, -25, z);
  return east + north + ridge + west;
}
// bowls stay above the lake's water plane
export const holeY = (h) => Math.max(base(h[0], h[1]) - 0.35, WATER + 0.9);

const LAKE_WATER = shapeSet([{ oval: [0, -6, 34, 26] }, { oval: [24, 8, 16, 12] }, { oval: [-22, -22, 16, 12] }, { oval: [-92, 12, 7, 9] }, { oval: [4, -8, 8, 7], cut: true }]);
const LAKE_SURF = shapeSet([{ oval: [0, -6, 39, 31] }, { oval: [24, 8, 21, 17] }, { oval: [-22, -22, 21, 17] }]);
let wetG, surfG;
function wet(x, z) {
  if (!wetG) {
    const box = [-130, -70, 80, 60];
    wetG = bakeGrid(box, 1, (a, b) => LAKE_WATER.d(a, b, 30));
    surfG = bakeGrid(box, 1, (a, b) => LAKE_SURF.d(a, b, 30));
  }
  return x < -128 || x > 78 || z < -68 || z > 58 ? 30 : wetG(x, z);
}
const surfD = (x, z) => (x < -128 || x > 78 || z < -68 || z > 58 ? 30 : surfG(x, z));

/** Visible shoreline distance: the surf edge, pushed back wherever walkable ground reaches into it. */
export function shoreD(x, z, e) {
  const w = wet(x, z);
  if (w >= 30) return 30;
  const s = Math.min(w, surfD(x, z));
  // keep a lip of dry land under walkable ground; the island keeps its own rim
  if (hyp(x - ISLE[0], z - ISLE[1]) < 14) return w - 1.3;
  return Math.min(w - 0.3, Math.max(s, 0.4 - e));
}

const OUTCROPS = [[-6, 44, 4, 1.1], [80, 12, 4, 0.8], [22, -60, 4, 1.3], [-70, 4, 3.5, 0.7]];
const PADS = [[SECRET[0], SECRET[1], 8], [28, -88, 7], [94, 28, 7], ...TOWERS.map(([x, z]) => [x, z, 3.5]), [JEEP[0], JEEP[1], 4], [0, 104, 12], [ELDER[0], ELDER[1], 6]];

function shape(x, z, h, e) {
  // the builder's hills are replaced by an open, rolling plain
  let y = h;
  if (e > 0) {
    const w = warp(x, z), E = eastK(x, z, w), W = westK(x, z, w), G = groveK(x, z);
    const flat = base(x, z) + rollG(x, z), n = hillG(x, z);
    let rise = smooth(0.5, 10, e) * 0.7 + smooth(8, 60, e) * (3 + 9 * n) * (1 - 0.6 * W);
    // terraced red rock benches in the east
    if (E > 0) {
      const t = smooth(3, 40, e) * (6 + 12 * n), st = 3.2, q = t / st, f = q - Math.floor(q);
      rise = lerp(rise, (Math.floor(q) + smooth(0.55, 0.85, f)) * st + smooth(1, 6, e) * 0.6, E);
    }
    rise += G * smooth(1, 12, e) * 3;
    y = lerp(h, flat + rise, smooth(0, 3, e));
    for (const [px, pz, r] of PADS) {
      const d = hyp(x - px, z - pz);
      if (d < r + 8) y = lerp(base(px, pz), y, smooth(r, r + 8, d));
    }
    // flanks of Sunbaked Ridge fall away
    const rd = hyp(x - RIDGE[0], z - RIDGE[1]);
    if (rd < 30) y -= smooth(1, 9, e) * 3.5 * smooth(30, 14, rd) * smooth(-8, -20, z);
  }
  for (const [ox, oz, r, k] of OUTCROPS) {
    const d = hyp(x - ox, z - oz);
    if (d < r) y += k * smooth(r, r * 0.3, d);
  }
  // watering holes
  for (const hl of HOLES) {
    if (Math.abs(x - hl[0]) > 20 || Math.abs(z - hl[1]) > 20) continue;
    const d = ovalD(x, z, hl) + (noise(x * 0.3, z * 0.3) - 0.5) * 1.2, hy = holeY(hl);
    if (d < 14) {
      const bowl = d < 0 ? hy - Math.min(0.5, -d * 0.25) : hy + Math.min(d, 3) * 0.12;
      y = lerp(bowl, y, smooth(3, 13, d));
      if (e < 2) y = lerp(h, y, smooth(-1, 2, e));
    }
  }
  // lake and marsh
  const wd = shoreD(x, z, e);
  if (wd < 18) {
    const isle = hyp(x - ISLE[0], z - ISLE[1]) < 14;
    if (wd < 0) y = WATER - Math.min(3.2, 0.08 - wd * (isle ? 0.5 : 0.32));
    else {
      const bank = WATER + 0.06 + Math.min(wd, 3) * 0.16 + Math.max(0, wd - 3) * 0.12;
      y = lerp(bank, Math.max(y, WATER + 0.5), smooth(2, 16, wd));
      if (isle) y = WATER + 0.06 + 0.95 * smooth(0, 4.5, wd);
    }
  }
  return y;
}

function paint(x, z, o, e) {
  const w = warp(x, z), E = eastK(x, z, w), W = westK(x, z, w), N = northK(x, z, w), G = groveK(x, z);
  const f = noise(x * 0.3, z * 0.3) - 0.5;
  const wd = shoreD(x, z, e), hd = holeD(x, z);
  const clear = 1 - smooth(0.05, 0.3, o.tall);
  // shared biome weights only steer ambient life: fireflies and light shafts in the grove and marsh
  o.autumn = 0; o.rocky = 0; o.pave = 0;
  o.forest = Math.max(G, W * 0.55, secretK(x, z) * 0.8);

  // shore: sand on the lake, mud in the marsh
  const marsh = x < -70 ? 1 : 0;
  o.sand = marsh ? 0 : smooth(3.6, 1.6, wd + f * 1.6 + (wd < 8 ? (fbm(x * 0.07 + 40, z * 0.07, 3) - 0.5) * 3 : 0) + (hyp(x - ISLE[0], z - ISLE[1]) < 12 ? 1.2 : 0)) * clear;
  let dirt = o.path;
  if (marsh) dirt = Math.max(dirt, smooth(2.4, 1.0, wd + f * 2) * clear);
  dirt = Math.max(dirt, smooth(3.4, 1.8, hd + f * 1.5));
  // dusty clearings on the plains, broad red earth in the east
  const dry = (1 - W) * (1 - N * 0.7) * (1 - G), dust = dry > 0.4 ? smooth(0.66, 0.7, fbm(x * 0.12 + 40, z * 0.12, 3)) * dry : 0;
  const red = E > 0.3 ? E * smooth(0.5, 0.56, fbm(x * 0.09 + 7, z * 0.09 + 3, 3)) : 0;
  const bog = W > 0.4 ? (1 - secretK(x, z)) * W * smooth(0.64, 0.68, fbm(x * 0.14 + 70, z * 0.14, 3)) : 0;
  dirt = Math.max(dirt, Math.max(dust, red, bog) * clear);
  // trampled ground at the gate, around troughs and on the ridge
  dirt = Math.max(dirt, smooth(1.1, 0.8, hyp(x / 7.5, (z - 87) / 6) + f * 0.25));
  dirt = Math.max(dirt, smooth(1, 0.7, hyp((x - JEEP[0]) / 4, (z - JEEP[1]) / 4) + f * 0.3));
  dirt = Math.max(dirt, smooth(0.5, -0.5, Math.max(Math.abs(x) - 5.5, Math.abs(z - 110) - 6) + f));
  for (const [tx, tz] of TROUGHS) { const d = hyp(x - tx, z - tz); if (d < 5) dirt = Math.max(dirt, smooth(3.4, 2.2, d + f * 1.4) * clear); }
  const rd = hyp(x - RIDGE[0], z - RIDGE[1] + 1);
  if (rd < 14) dirt = Math.max(dirt, smooth(-0.5, -2.5, e + f * 2));
  o.path = dirt;

  // bare rock on steep benches and scattered slabs in the east
  if (E > 0.3 && e > 1) o.rock = Math.max(o.rock, E * smooth(0.62, 0.68, fbm(x * 0.12 + 90, z * 0.12, 2)) * clear);
  if (rd < 20) o.rock = e < 0 ? 0 : Math.max(o.rock, smooth(0.5, 2, e + f * 3) * smooth(20, 14, rd));
  if (wd < 4) o.rock = 0;
  o.rock *= clear;
  const s = Math.max(o.path, o.sand, o.rock);
  o.grass = (1 - smooth(0.15, 0.6, s)) * (o.h > WATER + 0.25 && hd > 0.5 ? 1 : 0);
  o.ao = 1 - smooth(0, 12, e) * (0.1 + 0.2 * Math.max(W, G));
  for (const [ox, oz, r] of OUTCROPS) { const d = hyp(x - ox, z - oz); if (d < r + 3) o.ao = Math.min(o.ao, lerp(0.6, 1, smooth(r * 0.5, r + 3, d))); }
}

export const ENV = {
  sunDir: [0.74, 0.5, 0.44], sunColor: 0xffdcae, sunPower: 2.75,
  ambSky: [0.45, 0.44, 0.6], ambGround: [0.42, 0.34, 0.27],
  zenith: 0x2f72c8, horizon: 0xf6dcb4, fog: 0xecd2ae, fogDensity: 0.0021,
  cloudShadow: 0.25, wind: 1.15, bloom: 1.1, shafts: 1.3, vignette: 0.04,
};

export const LOOK = {
  look: { hills: 8, woods: 0, trees: ['tree'], bush: 'bush', rocks: 0, biome: { forest: 0 } },
  env: ENV,
  horizon: { autumn: 0.85, snow: 0.35, height: 150, apron: false },
  waterLook: { palette: { clear: 0x8ad8c0, shallow: 0x4cbaa8, mid: 0x2a94a4, deep: 0x1c6c94, abyss: 0x164c78 }, waves: 0.55, extent: 300, sea: false },
  ambient: { density: 0.8, shafts: 0.7, spores: 0.6 },
  scatter: false,
  terrain: {
    roll: 0.8, margin: 64, base, shape, paint,
    flats: [[RIDGE[0], RIDGE[1], 7], [GROVE[0], GROVE[1], 7], [0, 88, 8], [0, 100, 7]],
  },
};
