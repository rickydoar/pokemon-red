import { N, S, E, W, look, post, smooth, lerp, hook, clamp, curve } from '../common.js';

// Route 16 leaves Celadon westward, Cycling Road (Route 17) sweeps downhill to the south,
// and Route 18 turns east toward Fuchsia City.

const R16 = [[90, -100], [64, -100], [50, -100]];
const NECK = [[50, -100], [20, -100]];
const TOP = [[20, -100], [0, -100], [-24, -96]];
// the long descent
const ROAD = [[-24, -96], [-46, -80], [-50, -50], [-30, -24], [-18, 4], [-30, 32], [-52, 54], [-50, 82], [-28, 100]];
const R18 = [[-28, 100], [0, 104], [30, 98], [70, 100]];

export const TOP_Y = 30;
/** x of the western shoreline. */
export const coast = (z) => -96;
/** Height of the hillside: a plateau in the north falling to the plain in the south. */
export const slope = (x, z) => TOP_Y * (1 - smooth(-92, 100, z)) * 0.35 + TOP_Y * 0.65 * (1 - Math.min(1, Math.max(0, (z + 92) / 192)));

const at = {
  snorlax: [34, -100, E],
  flyMeet: [14, -104, E], flyBird: [11.5, -105.5, E],
  sign16: [80, -105.5, 0.6],
  local: look(66, -95, 72, -100),
  cut: [60, -119],
  skye: look(60, -147, 60, -138), skyeBird: look(63.5, -148, 60, -138),
  bikes: look(-12, -104, -12, -97),
  sign17: [-14, -90, 2.6],
  biker1: post(ROAD, 0.2, 5.2),
  biker2: post(ROAD, 0.3, -5.2),
  biker3: post(ROAD, 0.86, 5.2),
  biker4: post(ROAD, 0.52, -5.2),
  mechanic: look(13, 12, 6, 10),
  sign18: [-18, 94, -0.3],
  bird: post(R18, 0.55, 4),
  rest: look(44, 108, 44, 100),
};

const trails = [
  // behind the Cut tree: the hidden cottage
  { id: 'fuch_cottage', kind: 'spur', w: 2, pts: [[60, -106], [60, -119], [60, -140]], goal: [60, -143], goalR: 9, name: 'Featherlight Cottage', sub: 'A quiet house above Route 16', path: 0.8 },
  // scenic loop on the east side of the descent
  { id: 'fuch_overlook', kind: 'loop', w: 3.2, pts: [[-30, -24], [-8, -16], [10, 8, 8], [0, 30], [-30, 32]], name: 'Seabreeze Overlook', sub: 'A rest stop for tired legs', goal: [10, 8] },
  // dead end west
  { id: 'fuch_bluff', kind: 'spur', w: 3, pts: [[-52, 56], [-64, 52], [-74, 46, 7]], name: 'Gull Bluff', sub: 'Where bikers come to cool off' },
];

export default {
  name: 'Cycling Road', sub: 'All downhill to Fuchsia', biome: 'meadow', music: 'route', habitat: 'meadow', theme: 'coast', style: 'viridian',
  look: { hills: 12, woods: 0.8, trees: ['tree', 'pine', 'tree', 'birch'], roadside: false },
  speed: 1.5, pockets: true,
  // afternoon sun from the south-west lights the sea cliffs
  env: { sunDir: [-0.62, 0.62, 0.48], sunColor: 0xfff2dc, sunPower: 2.85, ambSky: [0.42, 0.52, 0.7], ambGround: [0.36, 0.35, 0.34], zenith: 0x1278de, horizon: 0xc6eefa, fog: 0xaee0f4, fogDensity: 0.0011, cloudShadow: 0.25, exposure: 1.03, wind: 1.3 },
  horizon: { height: 170 },
  waterLook: { palette: { preset: 'tropical', deep: 0x0e78c0 }, waves: 1.1, foam: 1.2 },
  ambient: { shafts: 0.25 },
  scatter: false,
  // `shape` replaces the builder's heights; `hills` only sets the relief of its backdrop
  terrain: { base: (x, z) => bed(x, z), roll: 0, hills: 14, margin: 60, shape: (x, z, h, e) => shape(x, z, h, e), paint: (x, z, o, e) => paint(x, z, o, e) },
  water: [{ rect: [-246, 0, 150, 300] }],
  ground: [
    { path: [[94, -100], [64, -100], [52, -100]], w: 8 },
    { disc: [64, -100, 11] },
    { path: [[50, -100], [18, -100]], w: 2, sharp: true },
    { path: [[14, -100], [0, -100], [-24, -96]], w: 9 },
    { disc: [-12, -98, 12] },
    { path: ROAD, w: 7 },
    { disc: [-28, 100, 11] },
    { path: R18, w: 8 },
    { disc: [44, 102, 11] },
    { disc: [60, -145, 10] },
  ],
  trails,
  roads: [
    { path: [[96, -100], [0, -100], [-24, -96]], w: 2.6 },
    { path: ROAD, w: 5 },
    { path: R18, w: 2.6 },
  ],
  exits: {
    route16: { at: [92, -100], yaw: W, back: 4, label: 'Go to Celadon City' },
    route18: { at: [72, 100], yaw: W, back: 4, label: 'Go to Fuchsia City' },
  },
  buildings: [{ id: 'fuch_flyhouse', kind: 'house', style: 'flyhouse', x: 60, z: -155, ry: 0, w: 9, d: 7, roof: 0x4a7ab8, name: 'Featherlight Cottage' }],
  zones: [
    { id: 'fuch_r16', name: 'Route 16', sub: 'West of Celadon City', ground: [{ rect: [60, -120, 40, 50] }], center: 'cel_center',
      enc: [['raticate', 26, 28, 25], ['fearow', 26, 28, 25], ['meowth', 26, 28, 18], ['ponyta', 27, 29, 14], ['farfetchd', 27, 29, 6], ['grimer', 26, 28, 12]], grass: [[70, -93, 5], [54, -104, 4]] },
    { id: 'fuch_r17', name: 'Cycling Road', sub: 'Route 17 · mind your brakes', ground: [{ rect: [-40, -10, 60, 100] }],
      enc: [['fearow', 28, 30, 28], ['raticate', 28, 30, 22], ['ponyta', 28, 30, 18], ['grimer', 28, 30, 14], ['koffing', 28, 30, 12], ['primeape', 29, 31, 6]], grass: [[-73, 48, 4], [12, 3, 4]] },
    { id: 'fuch_r18', name: 'Route 18', sub: 'East to Fuchsia City', ground: [{ rect: [30, 104, 60, 16] }],
      enc: [['fearow', 29, 31, 28], ['raticate', 29, 31, 20], ['ponyta', 29, 31, 20], ['pidgeotto', 29, 31, 16], ['persian', 30, 32, 6], ['farfetchd', 30, 32, 6]], grass: [[14, 106, 5], [40, 96, 5]] },
  ],
  blocks: [
    { id: 'fuch_lax_w', kind: 'none', use: hook('fuch_lax_w'), at: [34, -100], r: 2.2, box: [1.2, 3.4], bump: true, name: 'Snorlax', label: 'Wake Snorlax' },
    { id: 'fuch_cut16', kind: 'cut', at: [60, -119], r: 2.2, box: [3.2, 0.8] },
  ],
  finds: [
    { id: 'fuch_f_r16', at: [70, -108.5], item: 'fullheal', n: 2, hide: 'flowers' },
    { id: 'fuch_f_bluff', at: [-78, 42], item: 'nugget', hide: 'rock' },
    { id: 'fuch_f_r18', at: [50, 110], item: 'revive', n: 2, hide: 'log' },
  ],
  at,
  plan: { R16, NECK, TOP, ROAD, R18, roadW: 5, rack: { x: -12, z: -108 } },
  solids: [[-12, -108.5, 3, 0.8, 0, 0]],
};

// ---------------------------------------------------------------- landform
// Everything below only shapes the look of the ground. The scenery module reads the same helpers.

const SEA = -0.9;
const hash2 = (i, j) => { let h = (Math.imul(i, 374761393) + Math.imul(j, 668265263)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
/** Value noise in 0..1. */
export function vn(x, z) {
  const i = Math.floor(x), j = Math.floor(z), u = x - i, v = z - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v);
  return lerp(lerp(hash2(i, j), hash2(i + 1, j), a), lerp(hash2(i, j + 1), hash2(i + 1, j + 1), a), b);
}
export const fb = (x, z) => vn(x, z) * 0.57 + vn(x * 2.03 + 17.3, z * 2.03 + 9.1) * 0.29 + vn(x * 4.1 + 3.7, z * 4.1 + 31.7) * 0.14;

/** A polyline resampled every `step` metres, with arc length and smooth tangents. */
function track(pts, step = 1) {
  const cum = [0];
  for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const len = cum[cum.length - 1], n = Math.ceil(len / step), ds = len / n, P = [];
  // the source curve is sampled every 4 m; a second Catmull-Rom pass rounds off its corners
  const cr = (a, b, c, d, t) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
  for (let k = 0, i = 0; k <= n; k++) {
    const s = k * ds; while (i < pts.length - 2 && cum[i + 1] < s) i++;
    const t = clamp((s - cum[i]) / (cum[i + 1] - cum[i] || 1), 0, 1), A = pts[Math.max(0, i - 1)], B = pts[i], C = pts[i + 1], D = pts[Math.min(pts.length - 1, i + 2)];
    P.push({ s, x: cr(A[0], B[0], C[0], D[0], t), z: cr(A[1], B[1], C[1], D[1], t), w: lerp(B[2] ?? 0, C[2] ?? 0, t), y: 0 });
  }
  for (let k = 0; k <= n; k++) {
    const a = P[Math.max(0, k - 2)], b = P[Math.min(n, k + 2)], l = Math.hypot(b.x - a.x, b.z - a.z) || 1;
    P[k].tx = (b.x - a.x) / l; P[k].tz = (b.z - a.z) / l;
  }
  for (let k = 0; k <= n; k++) {
    const a = P[Math.max(0, k - 5)], b = P[Math.min(n, k + 5)];
    P[k].turn = (a.tz * b.tx - a.tx * b.tz) / ((b.s - a.s) || 1); // > 0 bends left
  }
  const T = {
    P, len, ds,
    /** Frame at arc length s, shifted `off` to the rider's right. */
    at(s, off = 0) {
      const f = clamp(s / ds, 0, n - 1e-6), i = Math.floor(f), t = f - i, a = P[i], b = P[i + 1];
      let tx = lerp(a.tx, b.tx, t), tz = lerp(a.tz, b.tz, t); const l = Math.hypot(tx, tz) || 1; tx /= l; tz /= l;
      const ext = s < 0 ? s : s > len ? s - len : 0;
      return { s, x: lerp(a.x, b.x, t) + tx * ext - tz * off, z: lerp(a.z, b.z, t) + tz * ext + tx * off, y: lerp(a.y, b.y, t), tx, tz, yaw: Math.atan2(tx, tz), turn: lerp(a.turn, b.turn, t), w: lerp(a.w, b.w, t) };
    },
    /** Nearest point: { s, d, off, y }. */
    near(x, z, out = {}) {
      let best = 1e18, bi = 0;
      for (let i = 0; i <= n; i += 6) { const q = (P[i].x - x) ** 2 + (P[i].z - z) ** 2; if (q < best) { best = q; bi = i; } }
      let bs = 0, bd = 1e18, bo = 0, by = 0;
      for (let i = Math.max(0, bi - 8); i < Math.min(n, bi + 8); i++) {
        const a = P[i], b = P[i + 1], dx = b.x - a.x, dz = b.z - a.z, t = clamp(((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz), 0, 1);
        const ox = x - a.x - dx * t, oz = z - a.z - dz * t, q = ox * ox + oz * oz;
        if (q < bd) { bd = q; bs = a.s + ds * t; bo = (oz * dx - ox * dz) > 0 ? 1 : -1; by = lerp(a.y, b.y, t); }
      }
      out.s = bs; out.d = Math.sqrt(bd); out.off = out.d * bo; out.y = by;
      return out;
    },
  };
  return T;
}

/** The paved descent, from the top of the hill to Route 18. */
export const road = track(curve(ROAD, 5));
/** Arc lengths of the two toll gates. */
export const GATES = [9, 228];

// Grade of the descent as [arc length, height]: a brisk start, a long sweep and a final run-out.
const GRADE = [[0, TOP_Y], [8, TOP_Y], [50, 23.6], [92, 17.6], [150, 10.6], [188, 6.6], [236, 0], [road.len + 20, 0]];
{
  const raw = (s) => { let i = 0; while (i < GRADE.length - 2 && s > GRADE[i + 1][0]) i++; const [s0, y0] = GRADE[i], [s1, y1] = GRADE[i + 1]; return lerp(y0, y1, clamp((s - s0) / (s1 - s0), 0, 1)); };
  for (const p of road.P) { let y = 0; for (let k = -8; k <= 8; k += 2) y += raw(p.s + k); p.y = p.s > 244 ? 0 : y / 9; }
  for (const p of road.P) if (p.s > 236) p.y *= 1 - smooth(236, road.len, p.s);
}

// Seabreeze Overlook sits a little above the road beside it.
export const loop = track(curve(trails[1].pts, trails[1].w));
export const REST = { x: 10, z: 8, r: 11, y: 15.2 };
{
  const y0 = road.near(-30, -24).y, y1 = road.near(-30, 32).y, mid = loop.near(REST.x, REST.z).s;
  for (const p of loop.P) p.y = p.s < mid ? lerp(y0, REST.y, smooth(6, mid - 12, p.s)) : lerp(REST.y, y1, smooth(mid + 14, loop.len - 6, p.s));
}
/** Where the snack kiosk stands. */
export const KIOSK = { x: 17.5, z: -3 };
// Gull Bluff climbs gently out onto its headland.
export const spur = track(curve(trails[2].pts, trails[2].w));
export const BLUFF = { x: -74, z: 46, r: 8, y: 9.2, deck: -1.45 }; // deck: bearing of the viewing platform
{
  const y0 = road.near(-52, 56).y;
  for (const p of spur.P) p.y = lerp(y0, BLUFF.y, smooth(6, spur.len - 5, p.s));
}

/** Level pull-outs behind the bikers, just off the walkable verge. */
export const HANGOUTS = ['biker1', 'biker2', 'biker4', 'biker3'].map((id, i) => {
  const q = road.near(at[id][0], at[id][1]), side = Math.sign(q.off), f = road.at(q.s, side * 10.5);
  return { id, i, s: q.s, side, x: f.x, z: f.z, y: f.y, yaw: f.yaw, half: 7 };
});

/** x of the road's centre line at a given z. */
const spine = (() => {
  const T = new Float32Array(260);
  for (let k = 0; k < 260; k++) {
    const z = k - 120; let x = z < -96 ? road.P[0].x : road.P[road.P.length - 1].x;
    for (let i = 0; i < road.P.length - 1; i++) { const a = road.P[i], b = road.P[i + 1]; if (z >= a.z && z <= b.z) { x = lerp(a.x, b.x, (z - a.z) / (b.z - a.z || 1)); break; } }
    T[k] = x;
  }
  return T;
})();
export const spineX = (z) => { const f = clamp(z + 120, 0, 258.99), i = Math.floor(f); return lerp(spine[i], spine[i + 1], f - i); };

// Height of the walkable ground, blended outward and baked once on a coarse grid.
const G0 = { x0: -170, z0: -240, st: 2, nx: 180, nz: 220 };
let bedGrid = null;
function bedExact(x, z) {
  const r = road.near(x, z), l = loop.near(x, z), b = spur.near(x, z);
  const dr = Math.max(0, r.d - 7.5), dr0 = Math.min(Math.hypot(x - REST.x, z - REST.z) - REST.r, Math.hypot((x - REST.x - 8) * 1.2, (z - REST.z - 2) * 0.8) - 12, Math.hypot(x - REST.x - 6, z - REST.z + 13) - 8), dl = Math.max(0, Math.min(l.d - 4, dr0)), db = Math.max(0, Math.min(b.d - 4, Math.hypot(x - BLUFF.x, z - BLUFF.z) - BLUFF.r));
  const yl = lerp(REST.y, l.y, smooth(0, 6, dr0)), yb = Math.hypot(x - BLUFF.x, z - BLUFF.z) < BLUFF.r ? BLUFF.y : b.y;
  // far from every path the land follows a plain north-south fall
  const far = TOP_Y * (1 - clamp((z + 95) / 190, 0, 1));
  // Route 16 holds the plateau and Route 18 the plain
  const dn = Math.max(0, Math.hypot(Math.max(0, -12 - x), Math.max(0, z + 96)) - 12), ds = Math.max(0, Math.hypot(Math.max(0, -28 - x), Math.max(0, 102 - z)) - 12);
  const W = (d) => 1 / (d * d + 0.5) ** 1.5, wr = W(dr), wl = W(dl), wb = W(db), wn = W(dn), ws = W(ds), wf = W(45);
  return (r.y * wr + yl * wl + yb * wb + TOP_Y * wn + far * wf) / (wr + wl + wb + wn + ws + wf);
}
function bake() {
  const { x0, z0, st, nx, nz } = G0; bedGrid = new Float32Array(nx * nz);
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const x = x0 + i * st, z = z0 + j * st;
    bedGrid[j * nx + i] = z < -100 ? TOP_Y : z > 112 ? 0 : bedExact(x, z);
  }
}
const tmpR = {}, tmpL = {}, tmpB = {};
/** Height of the graded ground under and around the paths. */
export function bed(x, z) {
  if (z < -104) return TOP_Y;
  if (z > 116) return 0;
  if (!bedGrid) bake();
  const fx = clamp((x - G0.x0) / G0.st, 0, G0.nx - 1.001), fz = clamp((z - G0.z0) / G0.st, 0, G0.nz - 1.001), i = fx | 0, j = fz | 0, u = fx - i, v = fz - j, k = j * G0.nx + i;
  let y = (bedGrid[k] * (1 - u) + bedGrid[k + 1] * u) * (1 - v) + (bedGrid[k + G0.nx] * (1 - u) + bedGrid[k + G0.nx + 1] * u) * v;
  if (x < -2 && x > -70) { road.near(x, z, tmpR); if (tmpR.d < 12) y = lerp(tmpR.y, y, smooth(7.5, 12, tmpR.d)); }
  return y;
}

/** Level ground kept for buildings beside the paths: [x, z, rx, rz, yaw]. */
const PADS = [
  ...HANGOUTS.map((h) => [h.x, h.z, 5.5, h.half + 1, h.yaw]),
  ...GATES.map((s) => { const f = road.at(s); return [f.x, f.z, 14, 6, f.yaw]; }),
  [REST.x + 8, REST.z + 2, 9, 15, 0],
  [REST.x + 6, REST.z - 14, 8, 8, 0],
  [-12, -112, 8, 4, 0],
];
/** Distance outside the nearest level pad (negative inside). */
export function padDist(x, z, n = PADS.length) {
  let best = 99;
  for (let i = 0; i < n; i++) {
    const [px, pz, rx, rz, yaw] = PADS[i], dx = x - px, dz = z - pz; if (Math.abs(dx) > 30 || Math.abs(dz) > 30) continue;
    const c = Math.cos(yaw), s = Math.sin(yaw), lx = (dx * c - dz * s) / rx, lz = (dx * s + dz * c) / rz;
    best = Math.min(best, (Math.hypot(lx, lz) - 1) * Math.min(rx, rz));
  }
  return best;
}

// Headlands that jut west of the road: [x, z, r].
export const HEADS = [[-80, -136, 26], [-58, -120, 18], [-83, 45, 8.5]];
/** Lighthouse point on the northern headland. */
export const LIGHT = { x: -90, z: -128 };

/** Signed distance inland from the cliff edge (negative over the sea). */
export function inland(x, z, e) {
  const n = (fb(x * 0.05 + 11, z * 0.05) - 0.5) * 7 + (vn(x * 0.21, z * 0.21 + 5) - 0.5) * 2.2;
  // how much ground is left between the verge and the drop
  const verge = 3 + 4.5 * vn(z * 0.045, 3.3) + smooth(75, 115, z) * 10;
  let c = verge - Math.min(e, padDist(x, z) + 1.5) + n;
  for (const [hx, hz, r] of HEADS) c = Math.max(c, r - Math.hypot(x - hx, z - hz) + n);
  // the plateau runs on northward behind a fixed shore
  const north = Math.min(x + 98 + (z + 150) * 0.2, -140 - z + (x + 90) * 0.5) + n * 2;
  c = Math.max(c, north);
  // everything east of the road is land, down to the southern beach
  const sx = spineX(z);
  c = Math.max(c, x - sx + 6);
  const south = 140 + Math.max(0, x + 40) * 0.35 + n * 2.5 - z;
  return Math.min(c, south);
}

/** Steps a height into level terraces with steep risers. */
const terrace = (h, step, sharp = 0.3) => { const f = h / step, i = Math.floor(f), t = f - i; return (i + smooth(0.5 - sharp / 2, 0.5 + sharp / 2, t)) * step; };

function landform(x, z, e) {
  const b = bed(x, z);
  if (e < 0.8) return b;
  const pd = padDist(x, z), ee = Math.min(e, pd + 1);
  const n = fb(x * 0.03 + 7, z * 0.03), m = vn(x * 0.11, z * 0.11 + 40);
  const sx = spineX(z), west = smooth(sx + 2, sx - 6, x) * smooth(-112, -96, z);
  let h = b;
  if (west < 1) {
    const inLoop = smooth(-24, -14, z) * smooth(34, 24, z) * smooth(14, 4, x);
    const plateau = smooth(-80, -100, z);
    // eastern hillside climbs in broad level shelves
    let rise = smooth(2, 10, ee) * 1.4 + smooth(6, 80, ee) * (8 + n * 20) + (n - 0.5) * 5 * smooth(4, 24, ee);
    rise *= lerp(1, 0.55, plateau) * (1 - inLoop * 0.92);
    rise *= 1 - 0.75 * smooth(96, 118, z);
    // keep the cottage glade and the exits open
    rise *= smooth(12, 30, Math.hypot(x - 60, z + 150)) * 0.8 + 0.2;
    rise *= 0.25 + 0.75 * smooth(4, 14, Math.min(x > 90 ? Math.abs(z + 100) : 99, x > 70 ? Math.abs(z - 100) : 99));
    const raw = b + Math.max(0, rise);
    const shelf = terrace(raw + (m - 0.5) * 0.8, 6, 0.4);
    h = lerp(raw, Math.max(b, shelf), smooth(4, 12, ee) * 0.85 * smooth(0.42, 0.62, vn(x * 0.025 + 50, z * 0.025)) * (1 - inLoop) * (1 - plateau * 0.6));
    h += (m - 0.5) * 0.5 * smooth(1, 6, ee);
    // rocky banks walling in Snorlax's passage
    const neck = smooth(19, 26, x) * smooth(49, 42, x) * smooth(34, 14, Math.abs(z + 100));
    if (neck > 0) h += neck * (smooth(1.5, 6, e) * 1.6 + smooth(5, 16, e) * 2.5 + (m - 0.5) * 1.0 * smooth(1, 4, e));
  }
  // seaward verge falls away gently before the drop
  if (west > 0) h = lerp(h, b - smooth(1.5, 14, ee) * 1.8 * (1 - smooth(80, 100, z)) + (m - 0.5) * 0.8 * smooth(1, 5, ee), west);
  if (pd < 6) h = lerp(b, h, smooth(0, 5, pd));

  // the drop to the sea
  const c = inland(x, z, e);
  if (c < 14) {
    const top = h, tall = smooth(3, 12, top);
    // tall cliffs fall in two or three broken steps; low shores shelve into a beach
    const run = lerp(16, 7, tall);
    const t = clamp(1 - (c + run * 0.75) / run, 0, 1.6);
    const steps = 2 + (vn(x * 0.08, z * 0.08) > 0.5 ? 1 : 0);
    const q = clamp(t, 0, 1), f = q * steps, fi = Math.floor(f), ft = f - fi;
    const broken = Math.min(1, (fi + smooth(0.15, 0.75, ft)) / steps);
    const fall = lerp(q * q * (3 - 2 * q), lerp(q, broken, 0.75), tall);
    const floor = lerp(SEA - 0.5, SEA - 1.2, tall);
    let y = lerp(top, floor, fall);
    if (c < -run * 0.75) y = floor - Math.min(7, (-run * 0.75 - c) * lerp(0.12, 0.3, tall));
    h = Math.min(h, y);
  }
  return lerp(b, h, smooth(0.8, 2.2, e));
}

// The builder shapes every cell of its grid before painting, so paint reads slopes back from here.
const SG = { x0: -200, z0: -260, n: 480, H: null };
function shape(x, z, h, e) {
  const v = landform(x, z, e), i = Math.round(x) - SG.x0, j = Math.round(z) - SG.z0;
  SG.H ||= new Float32Array(SG.n * SG.n).fill(NaN);
  if (i >= 0 && j >= 0 && i < SG.n && j < SG.n) SG.H[j * SG.n + i] = v;
  return v;
}
function steepness(x, z, h, e) {
  const k = (Math.round(z) - SG.z0) * SG.n + Math.round(x) - SG.x0, H = SG.H;
  const a = H?.[k - 1], b = H?.[k + 1], c = H?.[k - SG.n], d = H?.[k + SG.n];
  const s = Math.hypot(b - a, d - c) / 2;
  return s >= 0 ? s : Math.hypot(landform(x + 1, z, e) - h, landform(x, z + 1, e) - h);
}

function paint(x, z, o, e) {
  const n = vn(x * 0.25, z * 0.25) - 0.5, big = fb(x * 0.04 + 90, z * 0.04);
  o.sand = 0;
  const above = o.h - SEA;
  // beaches on the low southern shore
  if (above < 2.2 && e > 2) o.sand = smooth(2.0, 1.0, above + n * 0.8) * (1 - o.rock) * smooth(16, 8, inland(x, z, e) + n * 4);
  // bare rock wherever the ground is steep
  if (e > 1.5 && o.rock < 1) {
    o.rock = Math.max(o.rock, smooth(0.6, 1.0, steepness(x, z, o.h, e) + n * 0.2));
  }
  if (e < 1) o.rock = 0;
  // side paths stay narrow where their clearings widen
  if (o.path > 0 && z > -30 && z < 62) {
    loop.near(x, z, tmpL); spur.near(x, z, tmpB);
    const d = Math.min(tmpL.d, tmpB.d);
    if (d < 12) {
      // the spur's path carries on to the viewing deck
      const ux = Math.sin(BLUFF.deck), uz = Math.cos(BLUFF.deck), t = clamp((x - BLUFF.x) * ux + (z - BLUFF.z) * uz, 0, 10);
      o.path = smooth(2.0, 1.0, Math.min(d, Math.hypot(x - BLUFF.x - ux * t, z - BLUFF.z - uz * t)) + n * 1.2);
    }
  }
  // under and beside the asphalt
  if (x < 0 && x > -75 && z > -110 && z < 115) {
    road.near(x, z, tmpR);
    const d = tmpR.d - 5;
    if (d < 3) {
      o.path = Math.max(o.path * smooth(1.5, 3, d), smooth(1.6, 0.6, d + n * 0.8) * 0.85);
      o.pave = smooth(-0.4, -1.2, d);
      if (o.pave > 0) o.path *= 1 - o.pave;
    }
    const pd = padDist(x, z, HANGOUTS.length);
    if (pd < 1) o.path = Math.max(o.path, smooth(-0.8, -2.6, pd + n * 2) * 0.85);
  }
  // paved aprons at both gates and at the rest stop
  const top = Math.hypot(x + 13, z + 100) - 8.5;
  if (top < 1) { const v = smooth(0.5, -0.5, top); o.pave = Math.max(o.pave, v); o.path *= 1 - v; }
  const rest = Math.hypot(x - REST.x - 1, z - (REST.z + 5)) - 6.5;
  // apron in front of the garage
  const apron = Math.hypot((x - REST.x - 8) * 0.8, z - (REST.z + 6)) - 4.5;
  if (apron < 1) { const v = smooth(0.5, -0.5, apron); o.pave = Math.max(o.pave, v); o.path *= 1 - v; }
  const court = Math.hypot(x - KIOSK.x, z - KIOSK.z) - 6;
  if (court < 1) { const v = smooth(0.5, -0.5, court) * (1 - o.tall); o.pave = Math.max(o.pave, v); o.path *= 1 - v; }
  if (rest < 1) { const v = smooth(0.5, -0.5, rest) * (1 - o.tall); o.pave = Math.max(o.pave, v); o.path *= 1 - v; }
  // the dirt road carries on through both exits
  if ((x > 90 && Math.abs(z + 100) < 5) || (x > 68 && Math.abs(z - 100) < 5)) o.path = Math.max(o.path, smooth(3, 1.8, Math.abs(Math.abs(z) - 100) + n * 1.2) * smooth(160, 130, x));
  // the thicket hides its path, and the cottage stands in a lawn
  if (z < -109 && Math.abs(x - 60) < 16) o.path = Math.min(o.path, smooth(1.3, 0.5, Math.abs(x - 60) + n)) * (z > -121 ? 0.25 : 0.8);
  // woodland floor around the thicket, drier grass on the clifftops
  o.forest = Math.max(smooth(26, 12, Math.hypot((x - 60) * 0.8, z + 124)) * smooth(8, 16, Math.hypot(x - 60, z + 148)) * 0.75, smooth(20, 50, e) * smooth(0.4, 0.6, big) * 0.6);
  if (x < spineX(z) && z > -100) o.autumn = 0.18 * smooth(0.4, 0.7, big) * smooth(0, 4, e);
  o.rocky = o.rock * 0.5;
  o.grass = (1 - smooth(0.15, 0.6, Math.max(o.path, o.sand, o.rock, o.pave))) * (above > 0.3 ? 1 : 0);
  if (o.tall > 0) { o.path *= 1 - o.tall; o.grass = Math.max(o.grass, o.tall); }
  o.ao = 1 - smooth(0, 12, e) * 0.18;
}
