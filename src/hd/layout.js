import { clamp, lerp, smooth, fbm, noise } from '../core.js';
import { makeField } from './field.js';
import { TRAILS, TRAIL_GRASS, TRAIL_SPOTS, trailDist as liveDist, trailPathDist as livePath, trailSlope as liveSlope } from '../explore/trails.js';

// Authored geography for the upgraded Pallet Town / Route 1 slice and its battle arena.
// North is -Z, east is +X, one unit is one meter.

export const WATER_Y = -0.9;
export const BOUNDS = { x0: -110, z0: 44, w: 220, d: 200 };
export const inSlice = (x, z) => x > -104 && x < 104 && z > 50;

export const ROUTE = { pts: [[0, 125], [8, 100], [2, 88], [-6, 72], [0, 45]], w: 20 };
export const GRASS = [[13, 111, 5.5], [-6, 106, 5], [8, 70, 5.5], [-12, 62, 4.5]];
export const TOWN = { x: 0, z: 150, w: 30 };
export const POND = { x: -17, z: 165, r: 5 };
export const DOCK = { x: -4, z0: 173, z1: 196, hw: 1.6, y: 0.15 };
export const GATE = { x: 0, z: 124 };
// Bridge deck runs along the direction (dx, dz); half length hl, half width hw.
export const BRIDGE = { x: 2, z: 88, dx: -0.447, dz: -0.894, hl: 7.5, hw: 2.3, y: 0.25, arch: 0.7 };
export const FALLS = { x: -40, z: 85, top: 14, bottom: WATER_Y, width: 8, dx: 1, dz: 0 };
export const POOL = { x: -31, z: 85, r: 9 };
export const LAKE = { x: 52, z: 98, rx: 24, rz: 17 };
export const RIVER = [[-31, 85], [-20, 90], [-9, 92], [2, 88], [14, 85], [26, 90], [38, 96]];
export const GREAT_TREE = { x: -34, z: 112 };
export const WINDMILL = { x: 40, z: 62 };
export const START = { x: -2.5, z: 167, yaw: 0 }; // showcase spawn, camera yaw 0 looks north
export const KEEP_CLEAR = [[3, 132], [-6, 143], [7, 138], [12.8, 100.7], [-9.2, 81.6], [-21, 155], [7, 128], [-1, 170], [-2.5, 167], [-4.5, 75]];

export const KEEP_SPOTS = TRAIL_SPOTS.filter((s) => s[1] > 50);
export const TRAIL_KEY = JSON.stringify(TRAILS.filter((t) => t.pts.some((p) => p[1] > 0)).map((t) => [t.w, t.pts, t.path, t.grass, t.terrace]));
// Level shelves [x, z, r, y] cut into the western hillside, which side trails otherwise climb as it is.
const TERRACES = TRAILS.flatMap((t) => t.terrace || []);
const TRAIL_TALL = TRAIL_GRASS.filter((g) => g.z >= 60).map((g) => [g.x, g.z, g.r]);
// The geography as it was before side trails, for scattering the original scenery unchanged.
let bare = false;
export function withoutTrails(fn, on = true) { const was = bare; bare = on; try { return fn(); } finally { bare = was; } }
const trailDist = (x, z) => (bare ? 1e9 : liveDist(x, z));
const trailPathDist = (x, z) => (bare ? 1e9 : livePath(x, z));
const trailSlope = (x, z) => (bare ? 1e9 : liveSlope(x, z));

const PATHS = [
  { w: 2.3, pts: [[0, 45], [-6, 72], [2, 88], [8, 100], [0, 125], [0, 138], [-1, 150], [-2, 162], [-4, 174]] },
  { w: 1.4, pts: [[-13, 150.5], [-12, 155], [-6, 157], [-1.5, 156]] },
  { w: 1.4, pts: [[13, 149.5], [12, 154], [6, 155], [-1, 153]] },
  { w: 1.7, pts: [[6.5, 164], [2, 164], [-2.5, 165]] },
  { w: 1.3, pts: [[6, 104], [-4, 99], [-14, 99], [-21, 95]] },
];

export function segDist(x, z, a, b) { const dx = b[0] - a[0], dz = b[1] - a[1], l = dx * dx + dz * dz; const t = l ? clamp(((x - a[0]) * dx + (z - a[1]) * dz) / l, 0, 1) : 0; return Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t); }
export function lineDist(x, z, pts) { let d = 1e9; for (let i = 0; i < pts.length - 1; i++) d = Math.min(d, segDist(x, z, pts[i], pts[i + 1])); return d; }
const roadPathDist = (x, z) => { let d = 1e9; for (const p of PATHS) d = Math.min(d, lineDist(x, z, p.pts) - p.w); return d; };
export const pathDist = (x, z) => Math.min(trailPathDist(x, z), roadPathDist(x, z));

// Signed distance to fresh water (negative inside).
export function freshDist(x, z) {
  const wob = (noise(x * 0.12, z * 0.12) - 0.5) * 1.6;
  const river = lineDist(x, z, RIVER) - 3.6 - wob * 0.6;
  const pool = Math.hypot((x - POOL.x) * (x < POOL.x ? 0.8 : 1), z - POOL.z) - POOL.r - wob;
  const lake = (Math.hypot((x - LAKE.x) / LAKE.rx, (z - LAKE.z) / LAKE.rz) - 1) * LAKE.rz - wob * 2;
  const pond = Math.hypot(x - POND.x, (z - POND.z) * 1.15) - POND.r - wob * 0.5;
  return Math.min(river, pool, lake, pond);
}
// z of the shoreline at a given x; the coast wraps south on both sides into a bay.
export const shoreZ = (x) => 179 + Math.sin(x * 0.07 + 1) * 1.5 + 34 * Math.sin(clamp((Math.abs(x) - 22) / 75, 0, 1) * Math.PI) ** 0.8;

// Distance outside the walkable region (<= 0 inside).
export const edgeDist = (x, z) => Math.min(roadDist(x, z), trailDist(x, z));
export function roadDist(x, z) {
  const town = Math.hypot(x, (z - TOWN.z) * 1.05) - TOWN.w;
  const route = lineDist(x, z, ROUTE.pts) - ROUTE.w;
  const glade = Math.hypot(x + 16, z - 96) - 10;
  const beach = Math.max(Math.abs(x) - 24, 160 - z, z - 181);
  return Math.min(town, route, glade, beach);
}

function bridgeLocal(x, z) { const ox = x - BRIDGE.x, oz = z - BRIDGE.z; return [ox * BRIDGE.dx + oz * BRIDGE.dz, -ox * BRIDGE.dz + oz * BRIDGE.dx]; }
export const onBridge = (x, z, m = 0) => { const [a, b] = bridgeLocal(x, z); return Math.abs(a) < BRIDGE.hl + m && Math.abs(b) < BRIDGE.hw + m; };
export const onDock = (x, z, m = 0) => Math.abs(x - DOCK.x) < DOCK.hw + m && z > DOCK.z0 - m && z < DOCK.z1 + m;
export const bridgeY = (x, z) => { const a = clamp(bridgeLocal(x, z)[0] / BRIDGE.hl, -1, 1); return BRIDGE.y + BRIDGE.arch * (1 - a * a); };

export function walkable(x, z) {
  if (onDock(x, z, -0.3) || onBridge(x, z, -0.4)) return true;
  if (edgeDist(x, z) > 0) return false;
  if (freshDist(x, z) < 0.8) return false;
  return z < shoreZ(x) + 1.5;
}

export function tallAt(x, z) { let v = 0; for (const [gx, gz, r] of GRASS) v = Math.max(v, smooth(r + 0.8, r - 1.2, Math.hypot(x - gx, z - gz) + (noise(x * 0.3, z * 0.3) - 0.5) * 3)); if (!bare) for (const [gx, gz, r] of TRAIL_TALL) v = Math.max(v, smooth(r + 0.8, r - 1.2, Math.hypot(x - gx, z - gz) + (noise(x * 0.3, z * 0.3) - 0.5) * 3)); return v; }

// Raw terrain height inside the slice.
export function sliceHeight(x, z) {
  const west = x < 0 && z > 100, e = Math.min(roadDist(x, z), west ? 1e9 : trailSlope(x, z)), pd = west ? roadPathDist(x, z) : pathDist(x, z), fd = freshDist(x, z);
  const townK = smooth(34, 24, Math.hypot(x, z - TOWN.z));
  let h = ((fbm(x * 0.045 + 7, z * 0.045) - 0.45) * 2.4) * (1 - townK) * smooth(0, 7, pd) * smooth(0, 8, fd);
  h = Math.max(h, -0.2) + 0.15 * (1 - townK) * smooth(-2, 6, fd) * smooth(0, 5, pd);
  // rolling hills and stepped cliffs outside the walkable area
  const out = Math.max(0, e);
  const n = fbm(x * 0.03 + 11, z * 0.03 + 3);
  let hill = smooth(0, 40, out) * (3 + n * 14) + smooth(30, 90, out) * 16 * n;
  // hills close back in behind side trails, so the skyline around town stays as it was
  const td = west ? 1e9 : trailDist(x, z);
  if (td < 1e8) { const o0 = Math.max(0, roadDist(x, z)); hill = lerp(hill, smooth(0, 40, o0) * (3 + n * 14) + smooth(30, 90, o0) * 16 * n, smooth(1, 24, td)); }
  // keep the eastern lakeside open
  hill *= lerp(1, 0.2, smooth(45, 20, Math.hypot(x - LAKE.x, (z - LAKE.z) * 1.2)));
  const knoll = Math.hypot(x - GREAT_TREE.x, z - GREAT_TREE.z); hill = Math.max(hill, smooth(18, 5, knoll) * 3.5);
  const mk = Math.hypot(x - WINDMILL.x, z - WINDMILL.z); hill = lerp(hill, 7, smooth(22, 6, mk));
  h += hill * smooth(1, 14, fd);
  if (west && !bare) for (const [tx, tz, r, y] of TERRACES) h = lerp(h, y, smooth(r + 8, r, Math.hypot(x - tx, z - tz)));
  // fresh water basins
  if (fd < 4) {
    const depth = 1.3 + smooth(0, -10, fd) * 2.5;
    h = lerp(h, WATER_Y - depth * smooth(0.5, -4, fd) + 0.25 * smooth(0, 1.5, fd), smooth(4, 0.5, fd));
  }
  // west escarpment that carries the waterfall
  const dz = Math.abs(z - FALLS.z);
  const face = x - FALLS.x + (noise(z * 0.09, 3) - 0.5) * 7 * smooth(5, 14, dz) + Math.max(0, dz - 14) * 0.9;
  const cliff = smooth(1.2, -1.2, face) * smooth(48, 30, dz);
  if (cliff > 0) {
    let top = FALLS.top + 0.6 + smooth(8, 30, dz) * n * 6 + smooth(-12, -60, face) * 10;
    top -= smooth(FALLS.width * 0.75, FALLS.width * 0.45, dz) * 0.9;
    h = Math.max(h, lerp(h, top, cliff));
  }
  // coast
  const s = z - shoreZ(x);
  const head = smooth(30, 50, Math.abs(x)) * smooth(92, 75, Math.abs(x)) * smooth(2, 16, trailDist(x, z));
  if (s > -14) {
    const beach = lerp(h, -0.9 + -s * 0.09, smooth(-14, -6, s) * (1 - head));
    const sea = WATER_Y - Math.min(9, Math.max(0, s) * (0.16 + head * 0.6));
    h = s > 0 ? Math.min(lerp(sea, h, head * smooth(6, 0, s)), Math.max(sea, lerp(sea, h, head))) : beach;
    if (s > 0 && head > 0) h = lerp(h, sea, smooth(0, 8, s));
  }
  return h;
}

const HOUSES = [[-13, 146, 4.5, 3.5], [13, 145, 4.5, 3.5], [12, 164, 4.5, 6.5]];
const houseDist = (x, z) => Math.min(...HOUSES.map(([a, b, hw, hd]) => Math.max(Math.abs(x - a) - hw, Math.abs(z - b) - hd)));

export function sampleSlice(x, z, o, legacy) {
  let h = sliceHeight(x, z);
  if (legacy) h = lerp(legacy(x, z), h, blend(x, z));
  o.h = h;
  const e = 0.8, sl = Math.hypot(sliceHeight(x + e, z) - sliceHeight(x - e, z), sliceHeight(x, z + e) - sliceHeight(x, z - e)) / (2 * e);
  const fd = freshDist(x, z), s = z - shoreZ(x), pd = pathDist(x, z) + (noise(x * 0.5, z * 0.5) - 0.5) * 0.7;
  o.rock = smooth(0.75, 1.3, sl);
  o.sand = Math.max(smooth(-11, -6, s + (noise(x * 0.2, 9) - 0.5) * 4 + (s > -30 && Math.abs(x) > 45 ? 7 * smooth(4, -3, trailDist(x, z)) : 0)) * Math.max(1 - smooth(30, 45, Math.abs(x)), smooth(14, 2, trailDist(x, z))), smooth(2.2, 0.3, fd) * 0.85 * (h < 2 ? 1 : 0));
  o.path = smooth(0.6, -0.5, pd) * (1 - o.sand * 0.8);
  const hd = houseDist(x, z);
  o.ao = 0.55 + 0.45 * smooth(-0.5, 3, hd);
  o.tall = tallAt(x, z);
  const clearDeck = onDock(x, z, 0.3) || onBridge(x, z, 0.3) ? 0 : 1;
  if (inFeeder(FALLS, x, z)) o.rock = Math.max(o.rock, 0.8);
  o.grass = (1 - smooth(0.1, 0.5, Math.max(o.path, o.sand, o.rock))) * smooth(-0.2, 0.8, hd) * clearDeck * (h > WATER_Y + 0.25 ? 1 : 0);
}
// 1 fully inside the slice, fading to 0 at its northern and side borders.
export const blend = (x, z) => smooth(46, 60, z) * smooth(108, 90, Math.abs(x));

// True over the feeder stream behind a waterfall lip.
export function inFeeder(f, x, z) { const ox = x - f.x, oz = z - f.z, a = ox * f.dx + oz * f.dz, c = Math.abs(-ox * f.dz + oz * f.dx); return a < 3 && a > -40 && c < f.width * 0.8; }
let sliceField;
let sliceSource;
/** Supplies prebaked field data: fn(legacy) => { H, A, B, C } or null to compute it here. */
export function setSliceSource(fn) { sliceSource = fn; }
export function getSliceField(legacy) { return (sliceField ||= makeField({ ...BOUNDS, step: 0.5, waterY: WATER_Y, data: sliceSource?.(legacy) || null, sample: (x, z, o) => sampleSlice(x, z, o, legacy) })); }

// ---------- battle arena ----------
// Player stands at +Z, foe at -Z. The idle camera sits at +X,+Z looking toward -X,-Z.
// Everything within r=15 of the origin is flat at y=0.
export const ARENA = {
  bounds: { x0: -100, z0: -110, w: 200, d: 190 },
  falls: { x: -24, z: -60, top: 15, bottom: WATER_Y, width: 11, dx: 0.37, dz: 0.93 },
  tree: { x: 30, z: -30 },
};
export function arenaWaterDist(x, z) {
  const wob = (fbm(x * 0.06, z * 0.06) - 0.5) * 8;
  const d = (Math.hypot((x + 14) / 40, (z + 39) / 25) - 1) * 22 + wob * smooth(16, 24, Math.hypot(x, z));
  return Math.max(d, 15.5 - Math.hypot(x, z));
}
export function arenaHeight(x, z) {
  const r = Math.hypot(x, z), wd = arenaWaterDist(x, z), n = fbm(x * 0.035 + 3, z * 0.035);
  let h = smooth(16, 60, r) * (4 + n * 16) + (fbm(x * 0.1, z * 0.1) - 0.5) * 2 * smooth(15, 22, r);
  h *= smooth(0, 14, wd);
  // cliff wall behind the lake
  const F = ARENA.falls, along = (x - F.x) * F.dx + (z - F.z) * F.dz, across = -(x - F.x) * F.dz + (z - F.z) * F.dx;
  const ac = Math.abs(across);
  const face = along + (noise(across * 0.12, 5) - 0.5) * 10 * smooth(7, 16, ac) + Math.max(0, ac - 12) * 0.45;
  const cliff = smooth(1.5, -1.5, face) * smooth(40, 14, ac);
  let top = F.top + 0.6 + smooth(9, 30, ac) * (n - 0.35) * 16 + smooth(-10, -50, along) * 12;
  top -= smooth(F.width * 0.75, F.width * 0.45, Math.abs(across)) * 0.9;
  if (wd < 5) h = lerp(h, WATER_Y - (1.2 + smooth(0, -12, wd) * 3) * smooth(0.5, -5, wd) + 0.25 * smooth(0, 1.5, wd), smooth(5, 0.5, wd));
  return Math.max(h, lerp(h, top, cliff));
}
let arenaField;
export function getArenaField() {
  return (arenaField ||= makeField({ ...ARENA.bounds, step: 0.5, waterY: WATER_Y, sample: (x, z, o) => {
    const h = (o.h = arenaHeight(x, z)), e = 0.8;
    const sl = Math.hypot(arenaHeight(x + e, z) - arenaHeight(x - e, z), arenaHeight(x, z + e) - arenaHeight(x, z - e)) / (2 * e);
    const wd = arenaWaterDist(x, z);
    o.rock = inFeeder(ARENA.falls, x, z) ? 0.8 : smooth(0.75, 1.3, sl);
    o.sand = smooth(3.5, 0.5, wd) * (h < 2 ? 1 : 0);
    // worn oval of packed earth where the fighters stand
    const ring = Math.min(Math.hypot(x, z - 4.3), Math.hypot(x, z + 4.3), Math.hypot(x * 1.9, z * 0.62)) / 2.3 + (noise(x * 0.6, z * 0.6) - 0.5) * 0.5;
    o.path = smooth(1.2, 0.6, ring) * 0.7;
    o.grass = (1 - smooth(0.15, 0.6, Math.max(o.path, o.sand, o.rock))) * (h > WATER_Y + 0.25 ? 1 : 0);
    o.tall = smooth(0.55, 0.7, fbm(x * 0.08 + 20, z * 0.08)) * smooth(13, 18, Math.hypot(x, z)) * o.grass;
  } }));
}
