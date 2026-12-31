import { G } from '../../state.js';
import { ITEMS } from '../../data.js';
import { TRAILS, PLACES, FINDS, trailAt, mappedDist } from '../../explore/trails.js';
import * as SL from '../layout.js';
import * as WG from '../world/geo.js';
import { zoneAt } from '../../map.js';
import { openCaveD } from '../cave/path.js';

// Exploration progress, read only from G.S.flags: 'xd_<id>' for discovered places, 'x_<id>' for finds.

const has = (k) => !!G.S?.flags?.[k];
export const seen = (p) => has('xd_' + p.id);
export const taken = (f) => has('x_' + f.id);

// An unnamed hidden stretch that runs into a named secret is that secret's way in.
const leadIns = new Map(), joined = new Map(), loose = [];
const meets = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]) < 1.5;
for (const t of TRAILS) {
  if (t.kind !== 'hidden' || t.name) continue;
  const host = TRAILS.find((o) => o.kind === 'hidden' && o.name && meets(t.pts[t.pts.length - 1], o.pts[0]));
  if (host) { leadIns.set(host, t.pts); joined.set(t, host); } else loose.push(t);
}
/** The place a trail belongs to. */
export const placeOf = (t) => joined.get(t) || t;

/** Every discoverable place: named trails and places, plus hidden trails that carry no name. */
export const SPOT_PLACES = [...PLACES, ...loose];
export const SECRETS = SPOT_PLACES.filter((p) => p.kind === 'hidden');
export const HIDDEN_TRAILS = SECRETS.filter((p) => p.pts);
export const HIDDEN_FINDS = FINDS.filter((f) => f.hide && ITEMS[f.item]);

const info = new Map();
const near = (pts, w, x, z) => {
  let best = 1e9, s = 0, acc = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, az, aw = w] = pts[i], [bx, bz, bw = w] = pts[i + 1], dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz || 1e-9, l = Math.sqrt(l2);
    const u = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l2)), d = Math.hypot(x - ax - dx * u, z - az - dz * u) - (aw + (bw - aw) * u);
    if (d < best) { best = d; s = acc + u * l; }
    acc += l;
  }
  return { d: best, s };
};
// Distance from a trail end to ground the player already knows.
function outside(t, [x, z]) {
  let d = Math.min(mappedDist(x, z), (SL.blend(x, z) > 0.5 ? SL : WG).roadDist(x, z));
  if (d > 1) for (const o of TRAILS) if (o !== t && o.kind === 'hidden') d = Math.min(d, near(o.pts, o.w, x, z).d + 1.5);
  return d;
}

/** Length, destination and bounds of a place. */
export function placeInfo(p) {
  let o = info.get(p);
  if (o) return o;
  if (p.pts) {
    let pts = leadIns.has(p) ? [...leadIns.get(p), ...p.pts.slice(1)] : p.pts;
    const d0 = outside(p, pts[0]), d1 = outside(p, pts[pts.length - 1]);
    if (d0 > 1 && d1 < d0 - 1) pts = [...pts].reverse(); // authored from the far end
    const through = d0 <= 1 && d1 <= 1;
    let len = 0; const at = [0];
    for (let i = 1; i < pts.length; i++) at.push((len += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])));
    // the widest point past the entrance is where the trail leads
    let best = pts.length - 1;
    if (through) best = at.findIndex((v) => v >= len / 2);
    const w0 = pts[best][2] ?? p.w;
    for (let i = pts.length - 1; i > 0; i--) if (at[i] > len * (through ? 0.2 : 0.4) && (!through || at[i] < len * 0.8) && (pts[i][2] ?? p.w) > Math.max(w0, pts[best][2] ?? p.w) + 0.01) best = i;
    const [x, z, r = p.w] = pts[best];
    const box = [1e9, 1e9, -1e9, -1e9];
    for (const [a, b, w = p.w] of pts) { box[0] = Math.min(box[0], a - w); box[1] = Math.min(box[1], b - w); box[2] = Math.max(box[2], a + w); box[3] = Math.max(box[3], b + w); }
    o = { x, z, r, len, pts, through, box, zone: p.zone };
  } else {
    const [x, z] = p.at || [0, 0], r = p.r || 5;
    o = { x, z, r, len: 0, box: [x - r, z - r, x + r, z + r], zone: p.zone || (p.area === 'world' ? zoneAt(x, z).id : p.area) };
  }
  info.set(p, o);
  return o;
}

/** True once a point lies well inside a hidden trail. */
export function deepIn(t, x, z) {
  const o = placeInfo(t), b = o.box;
  if (x < b[0] || z < b[1] || x > b[2] || z > b[3]) return false;
  const { d, s } = near(o.pts, t.w, x, z);
  if (d >= 0) return false;
  const depth = o.through ? Math.min(s, o.len - s) : s;
  return depth > Math.min(o.len * (o.through ? 0.3 : 0.5), 14) || (!o.through && Math.hypot(x - o.x, z - o.z) < o.r + 1);
}

const zoneOf = new Map();
function findZone(f) {
  let z = zoneOf.get(f);
  if (!z) {
    if (f.zone) z = f.zone;
    else if (f.area !== 'world') z = f.area;
    else { const h = trailAt(f.at[0], f.at[1]); z = h.t && h.d < 4 ? h.t.zone : zoneAt(f.at[0], f.at[1]).id; }
    zoneOf.set(f, z);
  }
  return z;
}

/** { secrets: [found, total], finds: [found, total], list } overall, or within one zone. */
export function tally(zone) {
  // a find that expired before it was taken can never be collected, so it leaves the total
  const S = zone ? SECRETS.filter((p) => placeInfo(p).zone === zone) : SECRETS;
  const F = HIDDEN_FINDS.filter((f) => (!zone || findZone(f) === zone) && !(f.until && has(f.until) && !taken(f)));
  const list = S.filter(seen);
  return { secrets: [list.length, S.length], finds: [F.filter(taken).length, F.length], list };
}

/** True when a point in the first chapter lies in a secret the player has not found. */
export function inSecret(A, x, z) {
  if (A.id === 'world') {
    const { t, d } = trailAt(x, z);
    if (!t || d > 1.5 || (t.kind !== 'hidden' && t.map !== false)) return false;
    if (t.map !== false && seen(placeOf(t))) return false;
    return outside(t, [x, z]) > 0.5;
  }
  if (A.cave && A.caveD && caveMapD(A) !== A.caveD && openCaveD(x, z) > 0 && A.caveD(x, z) < 1) return true;
  return SECRETS.some((p) => !p.pts && p.area === A.id && !seen(p) && Math.hypot(p.at[0] - x, p.at[1] - z) < (p.r || 5));
}

/** Distance field the cave map draws: hidden tunnels stay off it until found. */
export function caveMapD(A) { return SECRETS.some((p) => p.area === 'cave' && !seen(p)) ? openCaveD : A.caveD; }
