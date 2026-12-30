import { clamp, lerp, smooth, fbm, noise } from '../../core.js';
import { ZONES, ZONE, BUILDINGS, CAVES, RESERVED, zoneDist, zoneAt } from '../../map.js';
import { makeField } from '../field.js';
import * as SL from '../layout.js';
import { TRAILS, TRAIL_GRASS, TRAIL_SPOTS, trailAt, trailDist, trailPathDist, slopeOf, outerTrailDist, fadeTrail } from '../../explore/trails.js';

// Shared geography for the overworld north of Route 1. North is -Z, one unit is one meter.
// The walkable corridors, buildings, caves and NPC spots match the original campaign map.

export const WATER_Y = SL.WATER_Y;
export const BOUNDS = { x0: -190, z0: -410, w: 660, d: 470 }; // z up to 60, tucked under the Pallet slice
const { segDist, lineDist } = SL;

// ---------- regions ----------
export const REGIONS = {
  viridian: { zones: ['viridian', 'route22', 'route2'], box: [-190, -60, 110, 60] },
  forest: { zones: ['forest'], box: [-190, -175, 150, -40] },
  pewter: { zones: ['pewter', 'route3', 'moonfoot'], box: [-190, -410, 190, -140] },
  cerulean: { zones: ['route4', 'cerulean'], box: [180, -262, 470, 60] },
  cape: { zones: ['route24', 'route25'], box: [180, -410, 470, -240] },
};
const REGION_OF = {}; for (const [r, d] of Object.entries(REGIONS)) for (const z of d.zones) REGION_OF[z] = r;
REGION_OF.route1 = REGION_OF.pallet = 'viridian';
/** Which dressing region owns a point. */
export function regionAt(x, z) {
  if (x > 183 && z < -150) return z < -246 ? 'cape' : 'cerulean';
  if (x > 183) return 'cerulean';
  if (x > 120 && z > -150) return 'cerulean';
  const r = REGION_OF[zoneAt(x, z).id];
  return r === 'cape' || r === 'cerulean' ? 'pewter' : r;
}
REGIONS.cerulean.box = [120, -262, 470, 60];

// ---------- landmarks ----------
export const NUGGET = { x: 292, z0: -243, z1: -297, hw: 4.5, y: 0.25, arch: 1.6 };
export const LEAGUE_GATE = { x: -110, z: 10, ry: Math.PI / 2 };
export const MOON = { x: 184, z: -215 };
export const GATES = [
  { x: 0, z: -20, ry: 0, text: 'ROUTE 2' }, { x: -1, z: -55, ry: 0.4, text: 'VIRIDIAN FOREST' },
  { x: 0, z: -153, ry: 0, text: 'PEWTER CITY' }, { x: 35, z: -191.4, ry: -1.3, text: 'ROUTE 3' },
];
export const PLAZAS = { viridian: { x: 0, z: 15, r: 8 }, pewter: { x: 0, z: -188, r: 9 }, cerulean: { x: 292, z: -207, r: 11 } };
export const FOUNTAINS = [{ x: -14, z: 36, r: 3 }, { x: 292, z: -207, r: 5 }];

// Waterfalls: (x,z) is the lip, (dx,dz) the flow direction. Each sits in its own escarpment.
export const FALLS = {
  nugget: { x: 214, z: -272, top: 20, bottom: WATER_Y, width: 13, dx: 1, dz: 0, span: 34 },
  league: { x: -74, z: -30, top: 13, bottom: WATER_Y, width: 8, dx: 0, dz: 1, span: 26 },
  forest: { x: -72, z: -108, top: 11, bottom: WATER_Y, width: 7, dx: 0.94, dz: 0.34, span: 20 },
  pewter: { x: -66, z: -214, top: 15, bottom: WATER_Y, width: 9, dx: 0.8, dz: 0.6, span: 26 },
};
export const RIVER = [[222, -272], [245, -270], [270, -271], [292, -270], [320, -268], [350, -266], [390, -262]];

const ell = (x, z, cx, cz, rx, rz) => (Math.hypot((x - cx) / rx, (z - cz) / rz) - 1) * Math.min(rx, rz);
const pool = (f, d, r) => [f.x + f.dx * d, f.z + f.dz * d, r];
// [x, z, rx, rz]
export const LAKES = [
  [...pool(FALLS.league, 11, 10), 9], [-50, -14, 12, 8],
  [38, -34, 15, 11],
  [...pool(FALLS.forest, 10, 9), 10], [-2, -128, 7, 6],
  [...pool(FALLS.pewter, 12, 11), 10], [-24, -164, 3.5, 3.5],
  [84, -160, 14, 9],
  [...pool(FALLS.nugget, 14, 14), 15],
  [340, -160, 26, 20], [440, -250, 70, 110], [372, -346, 44, 17],
];
const STREAMS = [
  { w: 3, pts: [[-60, -16], [-50, -14]] },
  { w: 3.2, pts: [[-48, -196], [-44, -180], [-40, -160], [-36, -152]] },
  { w: 4, pts: [[350, -168], [372, -190], [392, -210]] },
];

/** Signed distance to water (negative inside). */
export function waterDist(x, z) {
  let d = 1e9;
  for (const [cx, cz, rx, rz] of LAKES) { const q = ell(x, z, cx, cz, rx, rz); if (q < d) d = q; }
  if (x > 200 && z < -230 && z > -300) {
    const c = -270 + Math.sin(x * 0.05) * 2 + smooth(330, 390, x) * 8;
    d = Math.min(d, Math.max(Math.abs(z - c) - (17 + smooth(330, 380, x) * 8), 220 - x, x - 420));
  }
  for (const s of STREAMS) d = Math.min(d, lineDist(x, z, s.pts) - s.w);
  if (d > 30) return d;
  d += (fbm(x * 0.03, z * 0.03, 2) - 0.5) * 6 * smooth(300, 340, x);
  return d + (noise(x * 0.09, z * 0.09) - 0.5) * 2.4 * (d < -20 ? 0 : 1);
}

// ---------- paths ----------
export const PATHS = [];
for (const zn of ZONES) if (zn.pts.length > 1 && !zn.bridge && zn.id !== 'route1') PATHS.push({ w: zn.id === 'forest' ? 1.9 : 2.3, pts: zn.pts });
PATHS.push({ w: 2.3, pts: [[0, 60], [0, 15]] }, { w: 2.3, pts: [[0, 15], [0, -15]] }, { w: 2.3, pts: [[0, 15], [-30, 12]] }, { w: 2.3, pts: [[0, -155], [0, -188], [30, -190]] },
  { w: 2.2, pts: [[138, -200], [158, -201]] }, { w: 2.2, pts: [[207, -227], [218, -225]] }, { w: 2.4, pts: [[265, -212], [282, -208]] }, { w: 3, pts: [[292, -216], [292, -246]] }, { w: 3, pts: [[292, -294], [292, -304]] },
  { w: 2.3, pts: [[-95, 10], [-108, 10]] });
for (const b of BUILDINGS) {
  if (b.z > 60) continue;
  const zn = zoneAt(b.x, b.z), c = PLAZAS[zn.id] ? [PLAZAS[zn.id].x, PLAZAS[zn.id].z] : zn.pts[zn.pts.length - 1];
  const mid = [b.door.x + b.fx * 3, b.door.z + b.fz * 3];
  PATHS.push({ w: b.kind === 'house' ? 1.4 : 1.8, pts: [[b.door.x - b.fx, b.door.z - b.fz], mid, c] });
}
/** Distance outside the nearest path (negative on it). */
export function pathDist(x, z) {
  let d = trailPathDist(x, z);
  for (const p of PATHS) {
    const bb = p.bb || (p.bb = [Math.min(...p.pts.map((q) => q[0])), Math.min(...p.pts.map((q) => q[1])), Math.max(...p.pts.map((q) => q[0])), Math.max(...p.pts.map((q) => q[1]))]);
    if (x < bb[0] - 20 || x > bb[2] + 20 || z < bb[1] - 20 || z > bb[3] + 20) continue;
    d = Math.min(d, lineDist(x, z, p.pts) - p.w);
  }
  for (const k in PLAZAS) { const p = PLAZAS[k]; d = Math.min(d, Math.hypot(x - p.x, z - p.z) - p.r); }
  return Math.min(d, 20);
}
export function buildingDist(x, z) {
  let d = 1e9;
  for (const b of BUILDINGS) {
    const dx = x - b.x, dz = z - b.z; if (Math.abs(dx) > 30 || Math.abs(dz) > 30) continue;
    const c = b.fz, s = b.fx; d = Math.min(d, Math.max(Math.abs(dx * c - dz * s) - b.w / 2, Math.abs(dx * s + dz * c) - b.d / 2));
  }
  return d;
}

// ---------- zone influence ----------
const info = { e: 0, town: 0, forest: 0, autumn: 0, rocky: 0, zn: null };
/** Distance outside walkable ground plus biome weights. Returns a shared scratch object. */
export function zoneInfo(x, z, o = info) {
  o.e = 1e9; o.town = o.forest = o.autumn = o.rocky = 0;
  for (const zn of ZONES) {
    if (zn.id === 'pallet') continue;
    const e = zoneDist(zn, x, z) - zn.w;
    if (e < o.e) { o.e = e; o.zn = zn; }
    if (zn.town || zn.flat) o.town = Math.max(o.town, smooth(10, 0, e));
  }
  const tr = trailAt(x, z);
  if (tr.t && tr.d < o.e) { const zn = ZONE[tr.t.zone], d = tr.t.set === 'pallet' ? outerTrailDist(x, z) : tr.d; o.e = fadeTrail(o.e, d, d, 20, 40); o.zn = zn; }
  // broad, soft biome regions
  const wob = (fbm(x * 0.02 + 3, z * 0.02, 3) - 0.5) * 30;
  o.autumn = smooth(-150, -172, z + wob * 0.6) * smooth(200, 170, x + wob * 0.5);
  o.forest = smooth(-48, -66, z + wob * 0.5) * (1 - o.autumn) * smooth(130, 90, x + wob);
  o.rocky = Math.max(smooth(40, 80, x + wob) * smooth(-150, -175, z + wob) * smooth(250, 215, x + wob), smooth(-215, -240, z + wob) * smooth(200, 170, x));
  return o;
}
/** Distance outside the main corridors, ignoring side trails. */
export const roadDist = (x, z) => { let e = 1e9; for (const zn of ZONES) e = Math.min(e, zoneDist(zn, x, z) - zn.w); return e; };
export const edgeDist = (x, z) => Math.min(roadDist(x, z), trailDist(x, z));

const FALL_LIST = Object.values(FALLS);
function cliff(f, x, z, h, n) {
  const ox = x - f.x, oz = z - f.z; if (Math.abs(ox) > 90 || Math.abs(oz) > 90) return h;
  const along = ox * f.dx + oz * f.dz, ac = Math.abs(-ox * f.dz + oz * f.dx);
  const face = along + (noise(ac * 0.12 + f.x, 5) - 0.5) * 8 * smooth(f.width * 0.6, f.width * 1.6, ac) + Math.max(0, ac - 10) * 0.6;
  const k = smooth(1.6, -1.6, face) * smooth(f.span + 16, f.span - 10, ac) * smooth(-80, -40, along);
  if (k <= 0) return h;
  let top = f.top + 0.6 + smooth(f.width * 0.8, f.width * 3, ac) * (n - 0.35) * 12 + smooth(-10, -45, along) * 8;
  top -= smooth(f.width * 0.75, f.width * 0.45, ac) * 0.9;
  return Math.max(h, lerp(h, top, k));
}

export function height(x, z) {
  const I = zoneInfo(x, z), town = I.town, rocky = I.rocky, forest = I.forest;
  let e = I.e;
  const td = outerTrailDist(x, z);
  if (td < 40) {
    e = 1e9; for (const zn of ZONES) if (zn.id !== 'pallet') e = Math.min(e, zoneDist(zn, x, z) - zn.w);
    e = fadeTrail(e, slopeOf(td), td, 12, 40);
  }
  const wd = waterDist(x, z), pd = e < 20 ? pathDist(x, z) : 20;
  const n = fbm(x * 0.025 + 11, z * 0.025 + 3);
  let h = ((fbm(x * 0.045 + 7, z * 0.045) - 0.45) * 2.6) * (1 - town) * smooth(0, 7, pd) * smooth(0, 8, wd);
  h = Math.max(h, -0.2) + 0.15 * (1 - town) * smooth(-2, 6, wd) * smooth(0, 5, pd);
  // hills beyond the corridors
  const out = Math.max(0, e - 1);
  if (out > 0) {
    let hill = smooth(0, 45, out) * (4 + n * 16) + smooth(35, 140, out) * (10 + 30 * n);
    // terraced ledges in rocky country
    if (rocky > 0.01) {
      const raw = smooth(0, 30, out) * (8 + n * 22) + smooth(30, 120, out) * 30 * n;
      const st = 6, q = raw / st, fl = Math.floor(q), terr = (fl + smooth(0.55, 0.95, q - fl)) * st;
      hill = lerp(hill, lerp(raw, terr, 0.75), rocky);
    }
    hill *= 1 - forest * 0.35;
    // keep the eastern shore low
    hill *= lerp(1, 0.25, smooth(320, 350, x));
    // flat apron in front of the League gate
    hill *= smooth(10, 26, Math.hypot(x - LEAGUE_GATE.x, z - LEAGUE_GATE.z));
    h += hill * smooth(1, 16, wd);
  }
  // Mt. Moon
  const mm = Math.hypot((x - MOON.x) / 1.0, (z - MOON.z) / 1.9);
  if (mm < 75) {
    const mass = smooth(70, 8, mm) * smooth(1, 16, e) * smooth(0, 14, wd);
    if (mass > 0) {
      const ridge = 1 - Math.abs(fbm(x * 0.04, z * 0.04) * 2 - 1);
      let m = mass * (60 + ridge * 45);
      const q = m / 9, fl = Math.floor(q); m = lerp(m, (fl + smooth(0.4, 1, q - fl)) * 9, 0.5);
      h += m;
    }
  }
  // rock face behind each cave mouth
  for (const k in CAVES) {
    const cv = CAVES[k], ox = x - cv.x, oz = z - cv.z; if (Math.abs(ox) > 40 || Math.abs(oz) > 40) continue;
    const fx = Math.sin(cv.ry), fz = Math.cos(cv.ry), a = ox * fx + oz * fz, c = Math.abs(-ox * fz + oz * fx);
    h = Math.max(h, smooth(-1, -5, a + Math.max(0, c - 8) * 0.5) * smooth(26, 12, c) * (12 + Math.max(0, -a) * 0.8));
    h = lerp(h, 0, smooth(14, 8, c) * smooth(-2, 0, a) * smooth(16, 8, a));
  }
  if (wd < 5) {
    const depth = 1.2 + smooth(0, -14, wd) * 3.2;
    h = lerp(h, WATER_Y - depth * smooth(0.5, -5, wd) + 0.25 * smooth(0, 1.5, wd), smooth(5, 0.5, wd));
  }
  for (const f of FALL_LIST) h = cliff(f, x, z, h, n);
  // banks that carry the ends of Nugget Bridge
  if (Math.abs(x - NUGGET.x) < 12) {
    const k = smooth(10, 5, Math.abs(x - NUGGET.x)) * Math.max(smooth(-252, -246, z), smooth(-288, -294, z)) * (z < -230 && z > -310 ? 1 : 0);
    h = Math.max(h, lerp(h, 0, k));
  }
  // meet the Pallet slice
  const b = SL.blend(x, z);
  if (b > 0) h = lerp(h, SL.sliceHeight(x, z), b);
  return h;
}

const GRASS = ZONES.filter((q) => q.grass && q.id !== 'route1').flatMap((q) => q.grass).concat(TRAIL_GRASS.filter((g) => g.z < 60).map((g) => [g.x, g.z, g.r]));
export function tallAt(x, z) { let v = 0; for (const [gx, gz, r] of GRASS) { if (Math.abs(x - gx) > r + 4 || Math.abs(z - gz) > r + 4) continue; v = Math.max(v, smooth(r + 0.8, r - 1.2, Math.hypot(x - gx, z - gz) + (noise(x * 0.3, z * 0.3) - 0.5) * 3)); } return v; }

export function sample(x, z, o, h, slope) {
  const I = zoneInfo(x, z), e = I.e;
  o.forest = I.forest; o.autumn = I.autumn; o.rocky = I.rocky;
  o.h = h;
  const wd = waterDist(x, z), pd = e < 20 ? pathDist(x, z) + (noise(x * 0.5, z * 0.5) - 0.5) * 0.7 : 20;
  const n = fbm(x * 0.06 + 3, z * 0.06, 3);
  o.rock = Math.max(smooth(0.75, 1.3, slope), I.rocky * smooth(0.6, 0.7, n) * smooth(2, 8, pd) * smooth(30, 10, e) * 0.9, smooth(45, 70, h));
  for (const f of FALL_LIST) if (SL.inFeeder(f, x, z)) o.extra = 1;
  o.sand = h < 2 ? smooth(x > 330 ? 6 : 2.6, 0.4, wd) * (1 - I.forest * 0.6) : 0;
  o.path = smooth(0.7, -0.6, pd);
  o.pave = 0; for (const k in PLAZAS) { const p = PLAZAS[k]; o.pave = Math.max(o.pave, smooth(p.r + 0.5, p.r - 0.5, Math.hypot(x - p.x, z - p.z))); }
  const bd = buildingDist(x, z);
  o.ao = 0.55 + 0.45 * smooth(-0.5, 3, bd);
  o.tall = tallAt(x, z);
  if (o.tall > 0.3) { o.rock *= 1 - o.tall; }
  o.grass = (1 - smooth(0.1, 0.5, Math.max(o.path, o.sand, o.rock))) * smooth(-0.2, 0.8, bd) * (h > WATER_Y + 0.25 ? 1 : 0) * smooth(60, 40, e) * (o.extra ? 0 : 1);
}

export const onNugget = (x, z, m = 0) => Math.abs(x - NUGGET.x) < NUGGET.hw + m && z < NUGGET.z0 + m && z > NUGGET.z1 - m;
export const nuggetY = (z) => { const a = clamp((z - (NUGGET.z0 + NUGGET.z1) / 2) / ((NUGGET.z0 - NUGGET.z1) / 2), -1, 1); return NUGGET.y + NUGGET.arch * (1 - a * a); };

export function walkable(x, z) {
  for (const zn of ZONES) if (zoneDist(zn, x, z) < zn.w) return zn.bridge ? true : waterDist(x, z) > 0.6;
  return trailDist(x, z) < 0 && waterDist(x, z) > 0.6;
}

/** True when a prop of radius m can stand here without blocking paths, doors, NPCs or grass. */
export function clear(x, z, m = 1) {
  if (pathDist(x, z) < m + 0.8 || buildingDist(x, z) < m + 1 || waterDist(x, z) < m) return false;
  if (tallAt(x, z) > 0.02) return false;
  // keep a lane open down every side trail
  const tr = trailAt(x, z); if (tr.t && tr.c < m + Math.min(2.2, tr.c - tr.d - 0.4)) return false;
  for (const b of BUILDINGS) if (Math.hypot(b.door.x - x, b.door.z - z) < m + 3) return false;
  for (const k in CAVES) if (Math.hypot(CAVES[k].door.x - x, CAVES[k].door.z - z) < m + 6) return false;
  for (const [a, b, r] of TRAIL_SPOTS) if (Math.hypot(a - x, b - z) < m + r) return false;
  for (const [a, b] of RESERVED) if (Math.hypot(a - x, b - z) < m + 2.5) return false;
  for (const f of FOUNTAINS) if (Math.hypot(f.x - x, f.z - z) < f.r + m + 2) return false;
  return true;
}

let worldF, baked;
const STEP = 1;
/** Compute the field from scratch (slow). tools/bake/world.mjs stores the result. */
export function computeWorldField() {
  const step = STEP, { x0, z0, w, d } = BOUNDS, nx = w / step + 1, nz = d / step + 1, H = new Float32Array(nx * nz);
  // sample coarsely far from the corridors
  const C = 4, cx = Math.ceil((nx - 1) / C) + 1, cz = Math.ceil((nz - 1) / C) + 1, G = new Float32Array(cx * cz), far = new Uint8Array(cx * cz);
  for (let j = 0; j < cz; j++) for (let i = 0; i < cx; i++) {
    const x = x0 + i * C, z = z0 + j * C; G[j * cx + i] = height(x, z);
    far[j * cx + i] = edgeDist(x, z) > 70 && waterDist(x, z) > 25 && !FALL_LIST.some((f) => Math.hypot(f.x - x, f.z - z) < 80) ? 1 : 0;
  }
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const a = Math.min(cx - 2, Math.floor(i / C)), b = Math.min(cz - 2, Math.floor(j / C)), k = b * cx + a;
    if (far[k] && far[k + 1] && far[k + cx] && far[k + cx + 1]) { const u = (i - a * C) / C, v = (j - b * C) / C; H[j * nx + i] = lerp(lerp(G[k], G[k + 1], u), lerp(G[k + cx], G[k + cx + 1], u), v); }
    else H[j * nx + i] = height(x0 + i * step, z0 + j * step);
  }
  return makeField({ ...BOUNDS, step, waterY: WATER_Y, biome: true, sample: (x, z, o) => {
    const i = Math.round(x - x0), j = Math.round(z - z0), k = j * nx + i;
    const l = i > 0 ? k - 1 : k, r = i < nx - 1 ? k + 1 : k, u = j > 0 ? k - nx : k, dn = j < nz - 1 ? k + nx : k;
    sample(x, z, o, H[k], Math.hypot((H[r] - H[l]) / (r - l), (H[dn] - H[u]) / ((dn - u) / nx)));
  } });
}
// Baked layout: gzip of [int16 heights in cm, delta coded per row][A][B][C].
export async function preloadWorld() {
  try {
    const r = await fetch(import.meta.env.BASE_URL + 'hd/world/field.bin');
    if (!r.ok) throw new Error('world field ' + r.status);
    baked = await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  } catch (e) { console.warn(e); }
}
export function getWorldField() {
  if (worldF) return worldF;
  if (!baked) return (worldF = computeWorldField());
  const nx = BOUNDS.w / STEP + 1, n = nx * (BOUNDS.d / STEP + 1), D = new Int16Array(baked, 0, n), H = new Float32Array(n);
  for (let k = 0; k < n; k++) { if (k % nx) D[k] += D[k - 1]; H[k] = D[k] / 100; }
  const part = (i) => new Uint8Array(baked, n * 2 + i * n * 4, n * 4);
  return (worldF = makeField({ ...BOUNDS, step: STEP, waterY: WATER_Y, data: { H, A: part(0), B: part(1), C: part(2) } }));
}
export { TRAILS, trailAt, trailDist, ZONE, ZONES, BUILDINGS, CAVES, RESERVED, zoneAt, zoneDist, segDist };
