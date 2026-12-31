import pallet from './areas/pallet.js';
import viridian from './areas/viridian.js';
import forest from './areas/forest.js';
import pewter from './areas/pewter.js';
import cerulean from './areas/cerulean.js';
import cape from './areas/cape.js';
import cave from './areas/cave.js';
import { CAMPAIGN_EXPLORE } from '../campaign/explore.js';

// Side paths off the main road, and what waits along them. Pure data and geometry, usable in Node.
//
// Each file in ./areas describes one stretch of the world:
//   trails: [{ id, zone, kind, w, pts, name?, sub?, path?, grass?, enc?, map? }]
//     zone   id of the zone in src/map.js that owns the trail (music, battle backdrop, default encounters)
//     kind   'spur' (dead end), 'loop' (rejoins the road) or 'hidden' (narrow, no dirt path, off the map until found)
//     w      half width of the walkable strip in metres
//     pts    [[x, z, w?], ...]; a third number widens or narrows the strip at that point, e.g. for a clearing.
//            Corners are rounded; `sharp: true` keeps them
//     name   banner shown on entering; `sub` is its second line
//     path   half width of the dirt path (default 1.1, 0 for hidden)
//     grass  [[x, z, r], ...] patches of tall grass
//     enc    encounter table for those patches, same format as zones
//     dress  false to skip the generic edge dressing
//     biome  battle backdrop for wild encounters on this trail
//     terrace [[x, z, r, y], ...] level shelves on the hillside west of Route 1
//     clear  (on finds and folk) radius kept free of scenery, default 2.5
//   finds: [{ id, at: [x, z], item, n?, hide?, yaw?, text?, area? }]
//     biome, s  optional look and size of the hiding spot (see ./spots.js)
//     hide   a key of SPOTS in ./spots.js: bush, tree, rock, flowers, stump, log, grass, crate, crystal, mushroom, shell, barrel, mound.
//            Leave out for an ordinary visible pickup. `text` replaces the default discovery line.
//   folk: [{ id, at: [x, z], yaw?, name, look?, mon?, area?, ... }]
//     talker   { lines: [..] }  optionally { gift: [item, n], giftMon: [species, level], giftLine, after: [..], heal, wander }
//              `mon: species` draws a Pokémon instead of a person; `spot: true` is an invisible inspection point
//     trainer  { team: [[species, level], ..], pre, post, after, sight?, money?, gift?, heal?, then?: async (api, f) => {} }
//     wild     { wild: [species, level], text }  a one-off encounter, drawn as that Pokémon
//     sign     { sign: 'TITLE', text }
//     needs / until   story flag required before this appears / that removes it. `when(api)` for custom checks
//     script   async (api, f) => {}  custom behaviour; api is listed in ./story.js
//   Flags: finds set 'x_<id>', gifts and wild encounters 'xg_<id>', trainers 't_x_<id>', discovered trails 'xd_<id>'.

export const AREAS = { pallet, viridian, forest, pewter, cerulean, cape, cave };
const all = (k) => Object.entries({ ...AREAS, campaign: CAMPAIGN_EXPLORE }).flatMap(([a, d]) => (d[k] || []).map((o) => ({ area: a === 'cave' ? 'cave' : 'world', ...o, set: a })));

// Rounds the corners of a polyline (Catmull-Rom through the authored points).
function curve(pts, w) {
  const P = pts.map(([x, z, r = w]) => [x, z, r]), out = [];
  for (let i = 0; i < P.length - 1; i++) {
    const a = P[Math.max(0, i - 1)], b = P[i], c = P[i + 1], d = P[Math.min(P.length - 1, i + 2)];
    const n = Math.max(1, Math.ceil(Math.hypot(c[0] - b[0], c[1] - b[1]) / 4));
    for (let k = 0; k < n; k++) {
      const t = k / n, f = (j) => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t * t * t);
      out.push([f(0), f(1), b[2] + (c[2] - b[2]) * t]);
    }
  }
  out.push(P[P.length - 1]); return out;
}
export const TRAILS = all('trails').map((t) => ({ w: 3.5, kind: 'spur', ...t, pts: t.sharp ? t.pts : curve(t.pts, t.w ?? 3.5), path: t.path ?? (t.kind === 'hidden' ? 0 : 1.1) }));
/** Named places announced on entering: named trails plus `places: [{ id, at, r, name, sub, kind }]` (for the cave). */
export const PLACES = [...TRAILS.filter((t) => t.name), ...all('places')];
export const FINDS = all('finds');
export const FOLK = all('folk');

// ---------- distance field ----------
const CELL = 16, REACH = 40, grid = new Map();
const key = (i, j) => (i + 512) * 1024 + j + 512;
const segs = [];
for (const t of TRAILS) {
  for (let i = 0; i < t.pts.length - 1; i++) {
    const [ax, az, aw = t.w] = t.pts[i], [bx, bz, bw = t.w] = t.pts[i + 1];
    const s = { t, ax, az, aw, dw: bw - aw, dx: bx - ax, dz: bz - az, l2: (bx - ax) ** 2 + (bz - az) ** 2 || 1 };
    segs.push(s);
    const m = Math.max(aw, bw) + REACH;
    for (let ci = Math.floor((Math.min(ax, bx) - m) / CELL); ci <= Math.floor((Math.max(ax, bx) + m) / CELL); ci++)
      for (let cj = Math.floor((Math.min(az, bz) - m) / CELL); cj <= Math.floor((Math.max(az, bz) + m) / CELL); cj++) {
        const k = key(ci, cj); let l = grid.get(k); if (!l) grid.set(k, (l = [])); l.push(s);
      }
  }
}
const _hit = { d: 1e9, c: 1e9, t: null };
/** Nearest trail: d = distance outside its walkable strip (negative inside), c = distance to its centre line. Shared object. */
export function trailAt(x, z) {
  _hit.d = 1e9; _hit.c = 1e9; _hit.t = null;
  const l = grid.get(key(Math.floor(x / CELL), Math.floor(z / CELL)));
  if (!l) return _hit;
  for (let i = 0; i < l.length; i++) {
    const s = l[i], u = Math.max(0, Math.min(1, ((x - s.ax) * s.dx + (z - s.az) * s.dz) / s.l2));
    const c = Math.hypot(x - s.ax - s.dx * u, z - s.az - s.dz * u), d = c - (s.aw + s.dw * u);
    if (d < _hit.d) { _hit.d = d; _hit.c = c; _hit.t = s.t; }
  }
  return _hit;
}
export const trailDist = (x, z) => trailAt(x, z).d;
/** Distance outside a trail's dirt path. */
export function trailPathDist(x, z) {
  const l = grid.get(key(Math.floor(x / CELL), Math.floor(z / CELL)));
  let best = 1e9; if (!l) return best;
  for (let i = 0; i < l.length; i++) {
    const s = l[i]; if (!s.t.path) continue;
    const u = Math.max(0, Math.min(1, ((x - s.ax) * s.dx + (z - s.az) * s.dz) / s.l2));
    const d = Math.hypot(x - s.ax - s.dx * u, z - s.az - s.dz * u) - s.t.path;
    if (d < best) best = d;
  }
  return best;
}
/** Terrain influence: trails cut a narrower valley than the main road. */
export const slopeOf = (d) => (d < 1.5 ? d : 1.5 + (d - 1.5) * 1.8);
export const trailSlope = (x, z) => slopeOf(trailDist(x, z));
/** trailDist ignoring the trails inside the Pallet slice, which shape their own ground. */
export function outerTrailDist(x, z) {
  const l = grid.get(key(Math.floor(x / CELL), Math.floor(z / CELL)));
  let best = 1e9; if (!l) return best;
  for (let i = 0; i < l.length; i++) {
    const s = l[i]; if (s.t.set === 'pallet') continue;
    const u = Math.max(0, Math.min(1, ((x - s.ax) * s.dx + (z - s.az) * s.dz) / s.l2));
    const d = Math.hypot(x - s.ax - s.dx * u, z - s.az - s.dz * u) - (s.aw + s.dw * u);
    if (d < best) best = d;
  }
  return best;
}
/** Blends trail influence `v` back into the original distance `e` before the distance field ends. */
export function fadeTrail(e, v, d, a, b) {
  if (v >= e || d <= a) return Math.min(e, v);
  const k = Math.min(1, (d - a) / (b - a));
  return v + (e - v) * k * k * (3 - 2 * k);
}

export const TRAIL_GRASS = TRAILS.flatMap((t) => (t.grass || []).map(([x, z, r]) => ({ x, z, r, t })));
export function trailGrass(x, z, k = 1) {
  for (const g of TRAIL_GRASS) if (Math.abs(x - g.x) < g.r * k && Math.hypot(x - g.x, z - g.z) < g.r * k) return g;
  return null;
}
/** Spots that scenery must leave free. */
export const TRAIL_SPOTS = [...FINDS, ...FOLK].filter((o) => o.area === 'world').map((o) => [o.at[0], o.at[1], o.clear ?? 2.5]);

/** Samples along a trail every `step` metres: [{ x, z, w, nx, nz, u }]. */
export function alongTrail(t, step = 3) {
  const out = []; let total = 0; const lens = [];
  for (let i = 0; i < t.pts.length - 1; i++) { const l = Math.hypot(t.pts[i + 1][0] - t.pts[i][0], t.pts[i + 1][1] - t.pts[i][1]) || 1e-6; lens.push(l); total += l; }
  let acc = 0, next = 0;
  lens.forEach((l, i) => {
    const [ax, az, aw = t.w] = t.pts[i], [bx, bz, bw = t.w] = t.pts[i + 1], dx = (bx - ax) / l, dz = (bz - az) / l;
    for (; next < acc + l; next += step) { const s = next - acc; const k = s / l; out.push({ x: ax + dx * s, z: az + dz * s, w: aw + (bw - aw) * k, nx: -dz, nz: dx, u: (acc + s) / total }); }
    acc += l;
  });
  return out;
}

/** Box [x0, z0, x1, z1] around the walkable overworld. */
export const WORLD_BOX = TRAILS.reduce((b, t) => { for (const [x, z, w = t.w] of t.pts) { b[0] = Math.min(b[0], Math.floor(x - w - 2)); b[1] = Math.min(b[1], Math.floor(z - w - 2)); b[2] = Math.max(b[2], Math.ceil(x + w + 2)); b[3] = Math.max(b[3], Math.ceil(z + w + 2)); } return b; }, [-115, -330, 375, 200]);

/** Like trailDist, but hidden trails stay off the map. */
export function mappedDist(x, z) {
  const l = grid.get(key(Math.floor(x / CELL), Math.floor(z / CELL)));
  let best = 1e9; if (!l) return best;
  for (const s of l) {
    if (s.t.kind === 'hidden' || s.t.map === false) continue;
    const u = Math.max(0, Math.min(1, ((x - s.ax) * s.dx + (z - s.az) * s.dz) / s.l2));
    best = Math.min(best, Math.hypot(x - s.ax - s.dx * u, z - s.az - s.dz * u) - (s.aw + s.dw * u));
  }
  return best;
}
