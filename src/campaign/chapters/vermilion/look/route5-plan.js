import { shapeSet, curve } from '../../../geo.js';
import layout, { SAFFRON, UNDER, R6, R7, POND, DAYCARE } from '../layout/route5.js';

// Shared shape of Route 5's land: the plateau under Saffron, the sunken Underground Path and the
// fall of Route 6 toward the pond. Pure math, usable in Node.

export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const hash = (x, y) => { let h = (x * 374761393 + y * 668265263) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
export function noise(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  return lerp(lerp(hash(xi, yi), hash(xi + 1, yi), u), lerp(hash(xi, yi + 1), hash(xi + 1, yi + 1), u), v);
}
export function fbm(x, y, oct = 3) { let a = 0.5, s = 0, f = 1, n = 0; for (let i = 0; i < oct; i++) { s += a * noise(x * f + i * 17.3, y * f + i * 9.1); n += a; a *= 0.5; f *= 2.03; } return s / n; }

export const CITY_Y = 2.6; // ground inside Saffron's walls
export const FLOOR = -0.4; // floor of the Underground Path, above the water at -0.9
export const WATER = -0.9;

/** Signed distance to Saffron's rectangle. */
export function cityD(x, z) {
  const qx = Math.max(SAFFRON.x0 - x, x - SAFFRON.x1), qz = Math.max(SAFFRON.z0 - z, z - SAFFRON.z1);
  return Math.hypot(Math.max(qx, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qz), 0);
}
function pondD(x, z) {
  const [cx, cz, rx, rz] = POND, k = Math.hypot((x - cx) / rx, (z - cz) / rz);
  return k < 1e-6 ? -rz : ((k - 1) * Math.hypot(x - cx, z - cz)) / k;
}

// ---------------- polylines ----------------
/** A polyline sampled every `step` metres with arc length s. */
export function line(pts, step = 1) {
  const acc = [0];
  for (let i = 1; i < pts.length; i++) acc.push(acc[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const len = acc[acc.length - 1], n = Math.max(1, Math.round(len / step)), P = [];
  let j = 0;
  for (let i = 0; i <= n; i++) {
    const s = (i / n) * len;
    while (j < pts.length - 2 && acc[j + 1] < s) j++;
    const t = (s - acc[j]) / (acc[j + 1] - acc[j] || 1);
    P.push({ x: lerp(pts[j][0], pts[j + 1][0], t), z: lerp(pts[j][1], pts[j + 1][1], t), s });
  }
  return frame(P);
}
function frame(P) {
  const n = P.length - 1;
  P.forEach((p, i) => {
    const a = P[Math.max(0, i - 1)], b = P[Math.min(n, i + 1)], l = Math.hypot(b.x - a.x, b.z - a.z) || 1;
    p.tx = (b.x - a.x) / l; p.tz = (b.z - a.z) / l;
    // left of travel
    p.nx = p.tz; p.nz = -p.tx;
  });
  P.len = P[n].s; P.step = P.len / n;
  return P;
}
/** Interpolated sample at arc length s. */
export function sample(P, s) {
  const f = clamp(s / P.step, 0, P.length - 1.0001), i = Math.floor(f), t = f - i, a = P[i], b = P[i + 1], o = { s };
  for (const k in a) if (k !== 's') o[k] = a[k] + (b[k] - a[k]) * t;
  const l = Math.hypot(o.tx, o.tz) || 1; o.tx /= l; o.tz /= l; o.nx = o.tz; o.nz = -o.tx;
  return o;
}
/** Nearest point: { s, d, side } with side > 0 on the left. */
function nearest(P, x, z, stride = 1) {
  let best = 1e18, bs = 0, side = 0;
  for (let i = 0; i < P.length - 1; i += stride) {
    const a = P[i], b = P[Math.min(P.length - 1, i + stride)], dx = b.x - a.x, dz = b.z - a.z, l2 = dx * dx + dz * dz || 1e-9;
    const t = clamp(((x - a.x) * dx + (z - a.z) * dz) / l2, 0, 1), ex = x - a.x - dx * t, ez = z - a.z - dz * t, d = ex * ex + ez * ez;
    if (d < best) { best = d; bs = a.s + (b.s - a.s) * t; side = (ex * dz - ez * dx) / Math.sqrt(l2); }
  }
  return { s: bs, d: Math.sqrt(best), side };
}

// ---------------- the passage ----------------
const LEAD = 12; // approach east of UNDER's first point
const raw = [[UNDER[0][0] + LEAD, UNDER[0][1]], ...UNDER, [R6[1][0], R6[1][1]]];
const corridor = shapeSet([{ path: [[16, -50], UNDER[0]], w: 6 }, { path: UNDER, w: 5.5, sharp: true }, { disc: [-44, 0, 9] }]);
/** Distance to the painted roads: the main roads plus narrow footpaths along the side trails. */
const paths = shapeSet([
  ...layout.roads,
  // the footpath fades out in the grass of Picnic Hollow
  ...layout.trails.map((t) => ({ path: curve(t.pts, t.w).map(([x, z, r]) => [x, z, t.id === 'verm_r6_loop' ? 1.15 - 4 * smooth(4.4, 5.2, r) : 1.15]), sharp: true })),
  { path: [[12, 81.5], [20, 80.8], [27, 80.2]], w: 0.8 },
  { disc: [62, -50, 2.6] },
], 6);
export const pathD = (x, z) => paths.d(x, z, 6);

function relax(P, r, passes) {
  for (let k = 0; k < passes; k++) {
    const Q = P.map((p, i) => {
      const w = Math.min(r, i, P.length - 1 - i); let x = 0, z = 0;
      for (let j = -w; j <= w; j++) { x += P[i + j].x; z += P[i + j].z; }
      return [x / (2 * w + 1), z / (2 * w + 1)];
    });
    P = Q.map(([x, z]) => ({ x, z }));
  }
  return line(P.map((p) => [p.x, p.z]), 1);
}

/** Centreline of the passage. `l` and `r` reach the inner (city side) and outer wall faces. */
export const PASS = relax(line(raw, 1), 5, 3);
const sAt = (x, z) => nearest(PASS, x, z).s;
export const S_N = Math.round(sAt(-10, -50)); // north gatehouse
export const S_MID = Math.round(sAt(-44, 0));
export const S_S = Math.round(sAt(-19, 48.8)); // south gatehouse
export const HUB = { x: -44, z: 0, r: 9.7 };
export const HUB_HALF = 9; // half length of the junction hall

for (const p of PASS) {
  const reach = (sg) => { let d = 3; while (d < 12 && corridor.d(p.x + p.nx * d * sg, p.z + p.nz * d * sg) < 0) d += 0.1; return d + 0.75; };
  p.l = reach(1); p.r = reach(-1);
}
// the junction hall keeps one width
for (const p of PASS) {
  const k = smooth(HUB_HALF + 4, HUB_HALF, Math.abs(p.s - S_MID));
  if (k > 0) { p.l = Math.max(p.l, lerp(p.l, HUB.r, k)); p.r = Math.max(p.r, lerp(p.r, HUB.r, k)); }
}
for (const k of ['l', 'r']) {
  const src = PASS.map((p) => p[k]);
  const mx = src.map((_, i) => { let m = 0; for (let j = -3; j <= 3; j++) m = Math.max(m, src[clamp(i + j, 0, src.length - 1)]); return m; });
  PASS.forEach((p, i) => { let a = 0, n = 0; for (let j = -3; j <= 3; j++) { a += mx[clamp(i + j, 0, src.length - 1)]; n++; } p[k] = Math.max(src[i], a / n); });
}

/** Floor height along the passage. */
const SOUTH_Y = 1.5;
function floorAt(s) {
  return FLOOR + (CITY_Y - FLOOR) * (1 - smooth(1, S_N + 17, s)) + (SOUTH_Y - FLOOR) * smooth(S_S - 16, S_S + 8, s);
}
for (const p of PASS) p.y = floorAt(p.s);

/** The branch climbing west out of the junction. */
export const WEST = line(curve(R7, 7), 1);
export const W_0 = 8, W_1 = 30; // ramp along WEST
const WEST_Y = 1.8;
export const westFloor = (s) => lerp(FLOOR, WEST_Y, smooth(W_0, W_1, s));
export const W_HALF = 7.6;

// ---------------- land ----------------
/** Broad level of the land before hills. */
export function base(x, z) {
  // Route 5 climbs gently toward Saffron; Route 6 falls away to the pond and the coast.
  let h = CITY_Y;
  if (z < -50) h -= 1.0 * smooth(-62, -118, z);
  if (z > 34) h = lerp(lerp(CITY_Y, SOUTH_Y, smooth(36, 50, z)), 0.3, smooth(54, 86, z));
  if (x < -50) h = lerp(h, WEST_Y, smooth(-52, -76, x) * smooth(60, 30, Math.abs(z)));
  return h;
}

// Baked lookup of the passage frame around it.
const BOX = [-90, -80, 30, 80];
let grid;
function bake() {
  const st = 1, nx = BOX[2] - BOX[0] + 1, nz = BOX[3] - BOX[1] + 1, S = new Float32Array(nx * nz), O = new Float32Array(nx * nz), WS = new Float32Array(nx * nz), WD = new Float32Array(nx * nz);
  const coarse = PASS.filter((_, i) => i % 3 === 0 || i === PASS.length - 1), wc = WEST.filter((_, i) => (i % 3 === 0 || i === WEST.length - 1));
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const x = BOX[0] + i * st, z = BOX[1] + j * st, k = j * nx + i, q = nearest(coarse, x, z), w = nearest(wc, x, z);
    S[k] = q.s; O[k] = q.side < 0 ? -q.d : q.d; WS[k] = w.s; WD[k] = w.d;
  }
  const at = (A, x, z) => {
    const fx = clamp(x - BOX[0], 0, nx - 1.001), fz = clamp(z - BOX[1], 0, nz - 1.001), i = fx | 0, j = fz | 0, u = fx - i, v = fz - j, k = j * nx + i;
    return (A[k] * (1 - u) + A[k + 1] * u) * (1 - v) + (A[k + nx] * (1 - u) + A[k + nx + 1] * u) * v;
  };
  grid = { S: (x, z) => at(S, x, z), O: (x, z) => at(O, x, z), WS: (x, z) => at(WS, x, z), WD: (x, z) => at(WD, x, z) };
}
const inBox = (x, z) => x > BOX[0] && x < BOX[2] && z > BOX[1] && z < BOX[3];

/**
 * Where a point lies relative to the sunken ground.
 * out.d: distance outside the cut (negative inside); out.y: floor height; out.s: arc length on PASS.
 */
export function cut(x, z, out = {}) {
  out.d = 99; out.y = FLOOR; out.s = -1; out.o = 0; out.w = 0; out.ws = 0;
  if (!inBox(x, z)) return out;
  if (!grid) bake();
  const s = grid.S(x, z), o = grid.O(x, z), p = PASS[clamp(Math.round(s / PASS.step), 0, PASS.length - 1)];
  const d = Math.abs(o) - (o > 0 ? p.l : p.r);
  out.s = s; out.o = o; out.d = d; out.y = floorAt(s);
  const ws = grid.WS(x, z), wd = grid.WD(x, z) - W_HALF;
  out.ws = ws;
  if (ws < W_1 + 8 && wd < d) { out.d = wd; out.y = westFloor(ws); out.w = 1; }
  return out;
}

/** Roads carried on past the exits, purely for show. */
const BEYOND = [
  [[16, -112], [16, -130], [12, -150], [18, -190]],
  [[10, 112], [10, 130], [16, 150], [12, 190]],
  [[-92, 0], [-110, 0], [-130, -6], [-170, -2]],
];
const beyond = shapeSet(BEYOND.map((p) => ({ path: p, w: 2.4 })), 30);
export const beyondD = (x, z) => beyond.d(x, z, 30);

const C0 = {};
/** Final terrain height. */
export function shape(x, z, h0, e) {
  const b = base(x, z), cd = cityD(x, z), wd = pondD(x, z);
  // keep a share of the builder's own relief, calmed near the city and the passages
  let relief = h0 - b;
  const calm = smooth(2, 26, cd);
  const bd = beyondD(x, z);
  relief *= calm * lerp(0.0, 1, smooth(0, 22, bd)) * 0.8;
  if (wd < 34) relief = lerp(relief, e > 0 ? smooth(1, 14, e) * 1.2 + smooth(4, 60, e) * 8 : relief, smooth(34, 12, wd));
  let h = b + relief;
  // level forecourt, orchard and yard
  const flat = Math.min(Math.hypot((x - 16) / 1.2, z + 46) - 14, Math.hypot((x - 52) / 1.8, z + 46) - 9, Math.hypot(x - DAYCARE.x, (z + 80) / 1.3) - 13);
  h = lerp(b, h, smooth(0, 28, flat));
  // a knoll inside Clover Bend and a dip for Picnic Hollow
  h += 1.6 * smooth(13, 2, Math.hypot(x + 15, z + 85));
  h -= 0.5 * smooth(14, 3, Math.hypot(x + 34, z - 84));
  if (cd < 8) h = lerp(CITY_Y, h, smooth(0, 8, cd));

  if (inBox(x, z)) {
    const c = cut(x, z, C0);
    if (c.d < 40) {
      // embankment heaped against the outer wall so the vault sits in the ground
      const outer = c.o < 0 && !c.w ? 1 : 0;
      const along = smooth(S_N - 4, S_N + 12, c.s) * smooth(S_S + 4, S_S - 12, c.s);
      const westClear = smooth(0, 14, grid.WD(x, z) - W_HALF);
      const bank = outer * along * westClear * smooth(0, 5, c.d) * (1 - smooth(6, 26, c.d)) * 3.2 * smooth(0, 8, e);
      const near = (1 - smooth(0, 14, c.d)) * (c.w ? smooth(W_1 + 8, W_1, c.ws) : smooth(S_S + 16, S_S + 4, c.s));
      h = lerp(h, b, near * 0.85) + bank;
      // inner strip between passage and city wall
      if (c.o > 0 && cd > -2) h = lerp(h, Math.max(b, CITY_Y - 0.8 * smooth(S_S - 24, S_S, c.s)), (1 - smooth(4, 16, c.d)) * smooth(S_S + 8, S_S - 4, c.s));
      // ends of the cut fade into open ground
      const tail = c.w ? smooth(W_1 + 6, W_1 - 4, c.ws) : smooth(S_S + 12, S_S + 4, c.s) * smooth(0, 3, c.s);
      const soft = c.w ? lerp(8, 1.2, smooth(W_1, W_1 - 8, c.ws)) : lerp(9, 1.2, smooth(S_S + 6, S_S, c.s) * smooth(1, 6, c.s));
      if (c.d < 1 + soft && tail > 0) h = lerp(lerp(h, c.y, tail), h, smooth(1.0, 1.0 + soft, c.d));
    }
  }
  if (wd < 22) {
    const shore = lerp(WATER + 0.3, Math.max(h, 0.1), smooth(0, 9, wd));
    h = wd < 0 ? WATER + 0.3 - Math.min(2.8, -wd * 0.36) : Math.min(h, shore);
  }
  return h;
}

/** Jetty on the pond's west shore, beside the angler. */
export const JETTY = { x0: 26, x1: 36.5, z: 80.2, hw: 1.2, y: -0.4 };
