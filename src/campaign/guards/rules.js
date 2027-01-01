import { G } from '../../state.js';
import { BUILDINGS } from '../../map.js';
import { FINDS, FOLK, PLACES } from '../../explore/trails.js';
import { AREA_INFO, LINK, STEPS } from '../world.js';
import { AREAS } from '../registry.js';

// Who may pass each guarded way. Pure logic, usable in Node. route.js asks `guardAllows` from portalOpen.

/** The eight badges in the intended order. `needs` lists the steps that must be done before the leader can be reached. */
export const LEADERS = [
  { badge: 'boulder', name: 'Boulder Badge', flag: 'brock', who: 'Brock', gym: 'the Pewter Gym', where: 'on the west side of Pewter City', goal: { t: 'Defeat Brock at the Pewter Gym', area: 'p_gym', x: 0, z: -9.5 } },
  { badge: 'cascade', name: 'Cascade Badge', flag: 'misty', who: 'Misty', gym: 'the Cerulean Gym', where: 'on the northwest side of Cerulean City', goal: { t: 'Defeat Misty at the Cerulean Gym', area: 'c_gym', x: 0, z: -9.5 } },
  { badge: 'thunder', name: 'Thunder Badge', flag: 'surge', who: 'Lt. Surge', gym: 'the Vermilion Gym', where: 'on the west side of Vermilion City', needs: ['cut'] },
  { badge: 'rainbow', name: 'Rainbow Badge', flag: 'erika', who: 'Erika', gym: 'the Celadon Gym', where: 'in the garden on the south side of Celadon City', needs: ['cut'] },
  { badge: 'soul', name: 'Soul Badge', flag: 'koga', who: 'Koga', gym: 'the Fuchsia Gym', where: 'in the southwest of Fuchsia City', needs: ['scope', 'flute', 'snorlax'] },
  { badge: 'marsh', name: 'Marsh Badge', flag: 'sabrina', who: 'Sabrina', gym: 'the Saffron Gym', where: 'in the northeast of Saffron City', needs: ['tea', 'silph'] },
  { badge: 'volcano', name: 'Volcano Badge', flag: 'blaine', who: 'Blaine', gym: 'the Cinnabar Gym', where: 'beneath the volcano on the west side of Cinnabar Island', needs: ['scope', 'flute', 'snorlax', 'surf', 'secretkey'] },
  { badge: 'earth', name: 'Earth Badge', flag: 'giovanni', who: 'the mysterious leader', gym: 'the Viridian Gym', where: 'in the northwest corner of Viridian City', needs: ['surge', 'erika', 'koga', 'sabrina', 'blaine'] },
];
export const LEADER = Object.fromEntries(LEADERS.map((l) => [l.badge, l]));

const has = (k) => !!G.S?.flags?.[k];
const held = (k) => !k || has(k) || !!G.S?.bag?.[k];

export const hasBadge = (b) => !!G.S?.badges?.includes(b) || has(LEADER[b].flag);

// ---------- ground of the first chapter that lies past a guard ----------
/** The Route 3 gate east of Pewter (GATES in src/hd/world/geo.js) and the foot of Nugget Bridge. `yaw` faces the town side. */
export const ROUTE3_GATE = { x: 35, z: -191.4, yaw: -1.3 };
export const NUGGET_GATE = { x: 292, z: -246, yaw: 0 };
const G3X = Math.sin(ROUTE3_GATE.yaw), G3Z = Math.cos(ROUTE3_GATE.yaw);
/** East of the Route 3 gate, through Mt. Moon and beyond. */
export const pastRoute3 = (x, z) => x > 183 || (z < -148 && x > 25 && (x - ROUTE3_GATE.x) * G3X + (z - ROUTE3_GATE.z) * G3Z < 1.5);
/** North of the foot of Nugget Bridge. */
export const pastNugget = (x, z) => x > 200 && z < NUGGET_GATE.z + 1.5;
const ROOM = Object.fromEntries(BUILDINGS.filter((b) => b.to).map((b) => [b.to, b]));

function oldSpot(id, x, z) {
  if (id === 'world') return x === undefined ? null : { x, z };
  const b = ROOM[id]; return b ? { x: b.x, z: b.z } : null;
}

// ---------- regions behind the guards ----------
// chapters: campaign chapters inside. proof: flags and items only obtainable inside.
// prefix: chapter-owned flag prefixes. via: regions that can only have been reached through this one.
const ALL8 = LEADERS.map((l) => l.badge);
const R = (id, o) => ({ id, chapters: [], proof: [], prefix: [], via: [], ...o, badges: o.badges || [o.badge] });
export const REGIONS = Object.fromEntries([
  R('route3', { badge: 'boulder', ground: pastRoute3, cave: true, prefix: ['xq_cerulean_', 'xq_cape_'],
    proof: ['v_m_center', 'v_c_center', 't_r31', 't_r32', 't_r33', 'karp', 't_c1', 't_c2', 't_c3', 't_c4', 'fossil', 'rival3', 'misty', 'i8', 'i9', 'i10', 'i11', 'i12', 'xq_pewter_journal', 'xq_pewter_cache'],
    via: ['nugget', 'route5'] }),
  R('nugget', { badge: 'cascade', ground: pastNugget, prefix: ['xq_cape_'], proof: ['t_nb0', 't_nb1', 't_nb2', 't_nb3', 't_nb4', 'nugget', 't_nbr', 't_r251', 'i13', 'bill'] }),
  R('route5', { badge: 'cascade', chapters: ['vermilion'], prefix: ['verm_'], via: ['thunder'] }),
  R('thunder', { badge: 'thunder', chapters: ['lavender', 'celadon'], prefix: ['lav_', 'cel_'], via: ['fuchsia', 'saffron'] }),
  // Diglett's Cave is open from Vermilion before the badge, so having been inside proves nothing.
  R('diglett', { badge: 'thunder', strict: true }),
  R('fuchsia', { badge: 'rainbow', chapters: ['fuchsia'], prefix: ['fuch_'], proof: ['hm_fly', 'hm_surf', 'goldteeth', 'hm_strength'], via: ['cinnabar'] }),
  R('saffron', { badge: 'soul', chapters: ['saffron'], prefix: ['saff_'], proof: ['cardkey'] }),
  R('cinnabar', { badge: 'marsh', chapters: ['cinnabar'], prefix: ['cin_'], proof: ['secretkey'] }),
  R('league', { badges: ALL8, chapters: ['league'], skip: ['vir_gym', 'ceruleancave'], prefix: ['lg_check', 'lg_vr', 'lg_rival23'] }),
].map((r) => [r.id, r]));

const REGION_OF = {};
for (const r of Object.values(REGIONS)) {
  r.areas = new Set(Object.values(AREA_INFO).filter((a) => r.chapters.includes(a.chapter) && !r.skip?.includes(a.id)).map((a) => a.id));
  for (const a of r.areas) REGION_OF[a] = r;
  r.keys = new Set(r.proof);
  for (const s of STEPS) if (r.chapters.includes(s.chapter) && s.flag !== 'giovanni') r.keys.add(s.flag);
  r.re = r.prefix.length ? new RegExp(`^(?:t_|b_|x_|xg_|xd_|t_x_)?(?:${r.prefix.join('|')})`) : null;
}

/** Whether a spot lies inside region r. */
export function inRegion(r, id, x, z) {
  if (!r.ground) return r.areas.has(id);
  if (id === 'cave') return !!r.cave;
  const p = oldSpot(id, x, z);
  return !!p && r.ground(p.x, p.z);
}
/** Regions whose guards stand between the start of the game and a spot, outermost first. */
export function regionsAt(id, x, z) {
  if (AREA_INFO[id]) {
    const out = [];
    for (let r = REGION_OF[id]; r && !out.includes(r); r = Object.values(REGIONS).find((q) => q.via.includes(r.id))) out.unshift(r);
    return out;
  }
  return [REGIONS.route3, REGIONS.nugget].filter((r) => inRegion(r, id, x, z));
}

function index() {
  const add = (id, x, z, ...keys) => {
    const rs = AREA_INFO[id] ? [REGION_OF[id]].filter(Boolean) : regionsAt(id, x, z);
    for (const r of rs) for (const k of keys) r.keys.add(k);
  };
  for (const D of Object.values(AREAS)) {
    if (!REGION_OF[D.id]) continue;
    add(D.id, 0, 0, 'kv_' + D.id, 'v_' + D.id, ...D.blocks.map((b) => b.key));
  }
  for (const f of FINDS) add(f.area, f.at[0], f.at[1], 'x_' + f.id);
  for (const f of FOLK) add(f.area, f.at[0], f.at[1], 'xg_' + f.id, 't_x_' + f.id);
  for (const p of PLACES) { const at = p.at || p.goal || p.pts?.[p.pts.length >> 1]; if (at) add(p.area, at[0], at[1], 'xd_' + p.id); }
}
index();
/** Records that beating trainer or taking pickup `key` proves a visit to that spot. */
export function noteProof(id, x, z, key) {
  for (const r of AREA_INFO[id] ? [REGION_OF[id]].filter(Boolean) : regionsAt(id, x, z)) r.keys.add(key);
}

// Where the player stands. Inside the overworld only arrival counts (see notePresence), so walking over a line proves nothing.
const here = () => (G.area && G.mode === 'play' ? G.area.id : G.S?.area);

// The flag that proved a visit is remembered, so later questions cost one lookup.
const memo = new WeakMap();
function proven(r) {
  const F = G.S.flags;
  if (F['bg_seen_' + r.id]) return true;
  let m = memo.get(F); if (!m) memo.set(F, (m = {}));
  if (m[r.id] && held(m[r.id])) return true;
  let k = null;
  for (const q of r.keys) if (held(q)) { k = q; break; }
  if (!k && r.re) for (const q in F) if (F[q] && r.re.test(q)) { k = q; break; }
  m[r.id] = k;
  return !!k;
}

/** Whether this save has already been inside region r. */
export function reached(r) {
  if (r.strict || !G.S) return false;
  if (inRegion(r, here()) || inRegion(r, G.S.respawn)) return true;
  return proven(r) || r.via.some((v) => reached(REGIONS[v]));
}

export const missingBadges = (r) => r.badges.filter((b) => !hasBadge(b));
/** Whether region r lets the player in. */
export const regionOpen = (r) => !G.S || r.badges.every(hasBadge) || reached(r);

/** Remembers that a save without the badge was found inside a region, so it may come back. */
export function notePresence(id, x, z) {
  if (!G.S || G.showcase) return;
  for (const r of regionsAt(id, x, z)) {
    if (r.badges.every(hasBadge) || has('bg_seen_' + r.id)) continue;
    G.S.flags['bg_seen_' + r.id] = 1; G.dirty = true;
  }
}

// ---------- guarded links ----------
// Only travel from the link's `a` side to its `b` side is checked. Diglett's west exit is checked both ways.
export const GUARDED = {
  south: 'route5', east: 'thunder', route7: 'thunder', dig_w: 'diglett',
  route12: 'fuchsia', route16: 'fuchsia',
  saffron_n: 'saffron', saffron_w: 'saffron', saffron_e: 'saffron',
  sea_e: 'cinnabar', sea_n: 'cinnabar', league: 'league',
};
/** The region a guard protects on this side of a link, or null. */
export function guardedBy(p) {
  const id = GUARDED[p.link]; if (!id) return null;
  const r = REGIONS[id];
  return r.strict || LINK[p.link].a === p.area ? r : null;
}
export function guardAllows(p) { const r = guardedBy(p); return !r || regionOpen(r); }

/** Whether fast travel or Fly may carry the player to area `id`. */
export function canTravel(id) {
  if (!G.S) return true;
  return regionsAt(id).every(regionOpen);
}

/** What the region map says about a guarded way, or ''. */
export function guardHint(p) {
  const r = p && guardedBy(p);
  if (!r || regionOpen(r)) return '';
  return r.badges.length > 1 ? 'Earn all eight badges to pass.' : `Earn the ${LEADER[r.badge].name} to pass.`;
}
