import { G } from '../../state.js';
import { DEX, ITEMS, BADGES } from '../../data.js';
import { ZONES as OLD_ZONES, ZONE as OLD_ZONE, BUILDINGS, zoneAt as oldZoneAt } from '../../map.js';
import { MOON } from '../../hd/world/geo.js';
import { TRAILS, trailAt } from '../../explore/trails.js';
import { SECRETS, HIDDEN_FINDS, seen, taken, placeInfo } from '../../hd/explore/progress.js';
import { AREAS, ZONES } from '../registry.js';
import { AREA_INFO, LINKS, LINK, CENTERS, STEPS } from '../world.js';
import { GOALS } from '../chapters/index.js';
import { ANCHORS } from '../anchors.js';
import { held, portalsOf, portalOpen } from '../route.js';
import { SITES, OLD_SITES } from './layout.js';
import { rootOf, siteAt, roadsOf } from './geo2d.js';
import { lineAt, lineLen } from './kit.js';
import { FLOORS } from '../dungeons/floors.js';

// The places shown on the region map and what the player knows about them.

const has = (k) => !!G.S?.flags?.[k];
const safe = (f) => { try { return f(); } catch { return undefined; } };

// ---------- visits ----------
/** Remembers that the player has stood in this zone. */
export function visit(z) {
  if (!G.S || !z || G.showcase) return;
  const F = G.S.flags, a = 'kv_' + (z.area || G.area?.id), b = 'kz_' + z.id;
  if (!F[a] || !F[b]) { F[a] = 1; F[b] = 1; G.dirty = true; }
}

// ---------- model ----------
const OLD_CENTERS = { v_center: 'viridian', p_center: 'pewter', m_center: 'moonfoot', c_center: 'cerulean' };
const CENTER_NAMES = { rt_center: 'Route 10' };
const OLD_ROOMS = { home: 'Your House', lab: "Professor Oak's Lab", museum: 'Pewter Museum', cottage: "Bill's Sea Cottage" };
const OLD_CHAIN = [['pallet', 'route1'], ['route1', 'viridian'], ['viridian', 'route22'], ['viridian', 'route2'], ['route2', 'forest'], ['forest', 'pewter'], ['pewter', 'route3'], ['route3', 'moonfoot'], ['moonfoot', 'cave'], ['cave', 'route4'], ['route4', 'cerulean'], ['cerulean', 'route24'], ['route24', 'route25']];

let MODEL = null;
const family = (D) => AREA_INFO[D.id]?.name || D.name;

function build() {
  const list = [], byId = {}, ofArea = {};
  const add = (q) => { const p = { areas: [], zones: [], rooms: [], centers: [], roads: [], links: [], ...q }; list.push(p); byId[p.id] = p; return p; };

  for (const zn of [...OLD_ZONES, OLD_ZONE.cave]) {
    const o = OLD_SITES[zn.id] || {}, cave = zn.id === 'cave';
    const at = cave ? [MOON.x, MOON.z] : o.at || lineAt(zn.pts, 0.5);
    const p = add({ id: zn.id, old: zn, name: zn.name, sub: zn.sub, kind: zn.town ? 'town' : cave ? 'dungeon' : 'route', x: at[0], z: at[1], r: cave ? 26 : zn.pts.length === 1 ? zn.w : 14, lab: o.lab, badge: o.badge, proof: o.seen, line: cave ? null : zn.pts });
    p.zones.push({ id: zn.id, name: zn.name, sub: zn.sub, enc: zn.enc, area: cave ? 'cave' : 'world', old: true });
  }
  ofArea.cave = byId.cave;
  for (const b of BUILDINGS) {
    if (!b.to) continue;
    const p = byId[OLD_CENTERS[b.to] || oldZoneAt(b.x, b.z).id]; ofArea[b.to] = p;
    if (b.kind === 'center') p.centers.push({ id: b.to, place: p, name: p.name, x: b.x, z: b.z, door: { area: 'world', x: b.door.x + b.fx * 1.6, z: b.door.z + b.fz * 1.6, yaw: b.ry } });
    else p.rooms.push({ id: b.to, name: OLD_ROOMS[b.to] || (b.kind === 'mart' ? 'Poké Mart' : b.kind === 'gym' ? p.name.replace(/ City| Town/, '') + ' Gym' : b.to), kind: b.kind });
  }

  for (const D of Object.values(AREAS)) {
    const r = rootOf(D.id), R = AREAS[r]; if (!R) continue;
    let p = byId[r];
    if (!p) {
      const S = SITES[r];
      if (!S && R.kind !== 'land' && R.kind !== 'dungeon') {
        // a room opening straight off the first chapter belongs to the zone outside it
        const [x, z] = siteAt(r); p = byId[oldZoneAt(x, z).id];
      } else {
        const [x, z] = siteAt(r), town = R.zoneList.some((q) => q.town) || Object.entries(CENTERS).some(([k, c]) => AREAS[c]?.parent === r && !/^route/.test(k));
        const kind = S?.kind || (R.kind === 'dungeon' ? 'dungeon' : town ? 'town' : 'route');
        const many = R.kind === 'dungeon' && Object.values(AREAS).some((q) => q !== R && rootOf(q.id) === r), name = many ? family(R) : R.name;
        const main = R.zoneList.find((q) => q.name === R.name) || (R.zoneList.length === 1 ? R.zoneList[0] : null);
        p = add({ id: r, D: R, name, sub: (many && S?.sub) || R.sub || main?.sub || S?.sub || R.zoneList[0]?.sub || '', kind, x, z, r: S?.r || (kind === 'town' ? 32 : 16), lab: S?.lab, badge: S?.badge, proof: S?.seen, art: S?.art });
      }
    }
    ofArea[D.id] = p; p.areas.push(D);
  }
  // floors in walking order
  const order = (D) => { if (FLOORS[D.id]) return FLOORS[D.id].index; let n = 0; for (let q = D; q && q.parent && n < 30; q = AREAS[q.parent]) n++; return n; };
  for (const p of list) {
    p.areas.sort((a, b) => order(a) - order(b) || a.id.localeCompare(b.id));
    const floors = p.areas.filter((D) => D.kind === 'dungeon' || D.kind === 'land');
    for (const D of p.areas) {
      const main = floors.includes(D);
      D.zoneList.forEach((z, i) => {
        if (!main && !z.enc) return;
        let name = z.name;
        if (D.floor && floors.length > 1) name = D.zoneList.length > 1 && i ? `${D.floor.floor} · ${i + 1}` : D.floor.floor;
        else if (floors.length > 1 && name === p.name) name = `Floor ${floors.indexOf(D) + 1}` + (D.zoneList.length > 1 ? ` · ${i + 1}` : '');
        else if (D.zoneList.length > 1) {
          // "Safari Zone · East" reads as "East" under the Safari Zone heading
          const m = name.startsWith(p.name) && name.slice(p.name.length).match(/^\s*[·:\-–—,]\s*(.+)$/);
          if (m) name = m[1];
          else if (z.sub && z.sub.length <= 28 && D.zoneList.some((q) => q !== z && q.name === z.name)) name = z.sub;
        }
        p.zones.push({ id: z.id, name, sub: name === z.sub ? '' : z.sub, enc: z.enc, area: D.id, z, D });
      });
      if (!main && D.kind !== 'center') p.rooms.push({ id: D.id, name: D.name, kind: D.kind === 'mart' ? 'mart' : /gym/.test(D.id) ? 'gym' : 'house' });
    }
  }

  for (const [zid, cid] of Object.entries(CENTERS)) {
    const C = AREAS[cid], p = ofArea[cid]; if (!C || !p) continue;
    const host = AREAS[C.parent], door = host && Object.values(host.portals).find((q) => q.to === cid);
    const zn = ZONES[zid] || (door && host.zoneAt(door.x, door.z));
    const name = p.kind === 'town' ? p.name : ZONES[zid]?.name || CENTER_NAMES[cid] || zn?.name || p.name;
    p.centers.push({ id: cid, place: p, name, x: p.x, z: p.z, door: door && host.land ? { area: host.id, x: door.spawn.x, z: door.spawn.z, yaw: door.yaw, portal: door } : null });
  }

  // connections
  const link = (a, b, pts, road) => { if (!a || !b || a === b) return; a.links.push({ to: b, pts, road }); b.links.push({ to: a, pts: [...pts].reverse(), road }); };
  const endNear = (p, q) => { const L = p.line; if (!L || L.length < 2) return [p.x, p.z]; const f = L[0], l = L[L.length - 1]; return Math.hypot(f[0] - q[0], f[1] - q[1]) < Math.hypot(l[0] - q[0], l[1] - q[1]) ? f : l; };
  const spine = (p, from) => { if (!p.line || p.line.length < 2) return [[p.x, p.z]]; const e = endNear(p, from); const L = e === p.line[0] ? p.line : [...p.line].reverse(); return L; };
  for (const [i, j] of OLD_CHAIN) {
    const a = byId[i], b = byId[j];
    const A = spine(a, [b.x, b.z]).reverse(), B = spine(b, [a.x, a.z]);
    link(a, b, [...A, ...B]);
  }
  for (const r of roadsOf()) {
    const a = r.a === 'world' ? byId[oldZoneAt(...(ANCHORS[r.link]?.at || r.pts[0])).id] : ofArea[r.a];
    const b = r.b === 'world' ? byId[oldZoneAt(...(ANCHORS[r.link]?.at || r.pts[r.pts.length - 1])).id] : ofArea[r.b];
    if (!a || !b) continue;
    if (r.style !== 'none' && r.style !== 'under') {
      // each route owns the half of the road next to it
      const half = Math.max(1, r.pts.length >> 1);
      if (a.kind === 'route' && !a.old) a.roads.push(r.pts.slice(0, b.kind === 'route' && !b.old ? half + 1 : r.pts.length));
      if (b.kind === 'route' && !b.old) b.roads.push(r.pts.slice(a.kind === 'route' && !a.old ? half : 0));
    }
    link(a, b, [[a.x, a.z], ...r.pts, [b.x, b.z]], r);
  }
  MODEL = { list, byId, ofArea };
  for (const p of list) for (const c of p.centers) if (!p.old && p.kind !== 'town') {
    const q = c.door ? mapPos(c.door.area, c.door.x, c.door.z) : { x: p.x + 30, z: p.z };
    c.x = q.x; c.z = q.z;
  }
  // a dungeon inside a town hangs off that town
  for (const p of list) if (p.D && p.kind === 'dungeon') { const host = p.links.find((l) => l.road?.style === 'none' || l.road?.style === 'pier'); if (host && !host.to.old && p.links.length === 1) { p.host = host.to; (host.to.inner ||= []).push(p); } }
  return MODEL;
}
const model = () => MODEL || build();
export const places = () => model().list;

export function placeOf(id, x = 0, z = 0) {
  const M = model();
  if (id === 'world') return M.byId[oldZoneAt(x, z).id];
  return M.ofArea[id] || M.byId.pallet;
}

// ---------- positions ----------
/** Where a point inside an area falls on the region map. */
export function mapPos(id, x = 0, z = 0) {
  if (id === 'world') return { x, z };
  if (id === 'cave') return { x: MOON.x, z: MOON.z };
  const D = AREAS[id];
  if (!D) { const b = BUILDINGS.find((q) => q.to === id); return b ? { x: b.x, z: b.z } : { x: 0, z: 150 }; }
  const p = placeOf(id);
  if (p.old) { const a = ANCHORS[rootOf(id)]?.at; return a ? { x: a[0], z: a[1] } : { x: p.x, z: p.z }; }
  if (D !== p.D) {
    // inside a room: stand at its door
    let q = D, n = 0; while (q && q.parent !== p.D.id && n++ < 20) q = AREAS[q.parent];
    const door = q && Object.values(p.D.portals).find((o) => o.to === q.id);
    return door ? mapPos(p.D.id, door.x, door.z) : { x: p.x, z: p.z };
  }
  const b = D.box, cx = (b[0] + b[2]) / 2, cz = (b[1] + b[3]) / 2, span = Math.max(20, b[2] - b[0], b[3] - b[1]);
  if (p.kind !== 'route') {
    const k = (p.r * 1.1) / span;
    return { x: p.x + (x - cx) * k, z: p.z + (z - cz) * k };
  }
  // along a route, lean toward the exit the point is nearest to
  const dc = Math.hypot(x - cx, z - cz) / span;
  let sw = 1 / (0.04 + dc * dc * 4), sx = p.x * sw, sz = p.z * sw;
  for (const o of Object.values(D.portals)) {
    const l = p.links.find((q) => q.road?.link === o.link); if (!l || l.road.style === 'none') continue;
    const pts = l.road.a === D.id ? l.road.pts : [...l.road.pts].reverse();
    const reach = Math.min(0.5, 70 / Math.max(1, lineLen(pts))) * (l.to.kind === 'route' && !l.to.old ? 1 : 1.3);
    const [ax, az] = lineAt(pts, Math.min(0.75, reach)), d = Math.hypot(x - o.x, z - o.z) / span, w = 1 / (0.02 + d * d * 4);
    sx += ax * w; sz += az * w; sw += w;
  }
  return { x: sx / sw, z: sz / sw };
}

// ---------- knowledge ----------
function goalArea(flag) { const g = GOALS[flag]; const o = typeof g === 'function' ? safe(g) : g; return o?.area; }
let proofCache = null, proofKey = '';
/** Places the story says the player must have passed through. */
function proven() {
  const key = STEPS.map((s) => (has(s.flag) ? 1 : 0)).join('') + Object.keys(G.S.flags).filter((k) => k.startsWith('v_')).length;
  if (proofCache && proofKey === key) return proofCache;
  const out = new Set(), start = model().byId.cerulean;
  // a gate counts as open only if the story had opened it before step `upto`
  const opens = {}; STEPS.forEach((s, i) => { opens[s.flag] = i; for (const it of s.items || []) opens[it] ??= i; });
  const reach = (p, upto = STEPS.length) => {
    if (!p || out.has(p)) return;
    const pass = (l) => {
      const g = l.road?.gate;
      if (l.road?.style === 'under' || (g && (!held(g) || opens[g] >= upto))) return false;
      // nobody crosses a town without unlocking its Center
      return l.to === p || l.to.old || !l.to.centers.length || l.to.centers.some((c) => has('v_' + c.id)) || (l.to.proof && has(l.to.proof));
    };
    // walk back along the shortest way from Cerulean
    const prev = new Map([[start, null]]), q = [start];
    while (q.length) { const n = q.shift(); if (n === p) break; for (const l of n.links) if (!prev.has(l.to) && pass(l)) { prev.set(l.to, n); q.push(l.to); } }
    for (let n = p; n; n = prev.get(n)) { if (out.has(n) && n !== p) break; out.add(n); }
  };
  STEPS.forEach((s, i) => {
    if (!has(s.flag)) return;
    for (const p of places()) if (!p.old && p.proof === s.flag) reach(p, i);
    const a = goalArea(s.flag); if (a && AREAS[a]) reach(placeOf(a), i);
  });
  for (const p of places()) if (!p.old && ((p.proof && has(p.proof)) || p.centers.some((c) => has('v_' + c.id)))) reach(p);
  proofKey = key; return (proofCache = out);
}

export function visited(p) {
  if (!p) return false;
  if (G.area && placeOf(G.area.id, G.player?.x, G.player?.z) === p) return true;
  if (p.centers.some((c) => has('v_' + c.id))) return true;
  if (p.old) {
    if (p.id === 'route22') return has('rival22') || has('giovanni') || has('kv_k_route23');
    return has('ending') || has(p.proof) || p.id === 'pallet' || p.areas.some((D) => has('kv_' + D.id));
  }
  return p.areas.some((D) => has('kv_' + D.id)) || proven().has(p);
}
export function zoneVisited(p, z) {
  if (z.old || has('kz_' + z.id)) return visited(p);
  if (G.zone?.id === z.id && G.area?.id === z.area) return true;
  // saves from before visits were recorded only know the place as a whole
  return !p.areas.some((D) => has('kv_' + D.id)) && visited(p);
}

const GATE_TEXT = { ending: 'Finish your errand for Bill first.', surge: 'Earn the Thunder Badge to pass.', giovanni: 'Earn all eight badges to pass.', champion: 'Only a League Champion may enter.', blaine: 'The door is locked.' };
const gateText = (g) => GATE_TEXT[g] || (ITEMS[g] ? `Needs ${ITEMS[g].name.replace('HM: ', '')}.` : STEPS.find((s) => s.flag === g) ? `First: ${STEPS.find((s) => s.flag === g).t}.` : 'The way is closed for now.');

/** What keeps the player from following link l out of place `from`, or null. */
function shutBy(from, l) {
  const L = l.road && LINK[l.road.link]; if (!L) return null;
  const fwd = L.a === 'world' ? !!from.old : placeOf(L.a) === from;
  if (fwd && L.gate && !held(L.gate)) return L.gate;
  const q = portalsOf(fwd ? L.a : L.b)[L.id];
  if (q && safe(() => portalOpen(q)) === false) return q.gate && !held(q.gate) ? q.gate : '?';
  return null;
}
/** Whether the way into a place is still a secret. */
export function secretWay(p) {
  if (!p.D || visited(p)) return false;
  const ways = waysIn(p);
  return ways.length > 0 && ways.every((q) => safe(() => q.hidden?.()));
}
function waysIn(p) {
  const out = [];
  for (const l of LINKS) {
    const a = l.a === 'world' ? null : placeOf(l.a), b = placeOf(l.b);
    if (b === p && a !== p) out.push(portalsOf(l.a)[l.id] || {}); else if (a === p && b !== p) out.push(portalsOf(l.b)[l.id] || {});
  }
  return out;
}

/** Why a place cannot be reached yet, or ''. */
export function barrier(p) {
  if (p.old || visited(p)) return '';
  const open = new Set(), why = new Map();
  const q = places().filter((o) => visited(o)); q.forEach((o) => open.add(o));
  const shut = (from, l) => shutBy(from, l);
  while (q.length) { const n = q.shift(); for (const l of n.links) if (!open.has(l.to) && !shut(n, l)) { open.add(l.to); q.push(l.to); } }
  if (open.has(p)) return '';
  const q2 = [...open];
  while (q2.length) { const n = q2.shift(); for (const l of n.links) if (!open.has(l.to) && !why.has(l.to)) { why.set(l.to, why.get(n) || shut(n, l)); q2.push(l.to); } }
  return why.get(p) ? gateText(why.get(p)) : '';
}

// ---------- contents ----------
function merge(tables) {
  const m = new Map();
  for (const t of tables) for (const e of t || []) {
    if (!e || !DEX[e[0]]) continue;
    const o = m.get(e[0]);
    if (o) { o[1] = Math.min(o[1], e[1]); o[2] = Math.max(o[2], e[2]); o[3] += e[3] || 1; } else m.set(e[0], [e[0], e[1], e[2], e[3] || 1]);
  }
  return [...m.values()].sort((a, b) => b[3] - a[3]);
}
const trailShown = (t) => (t.kind !== 'hidden' && t.map !== false) || has('xd_' + t.id);

/** Wild Pokémon of a place, or of one of its zones: { land, water }. */
export function wildOf(p, only) {
  const land = [], water = [], ok = (id) => !only || only.id === id;
  for (const z of p.zones) if (ok(z.id)) land.push(z.enc);
  if (p.old) for (const t of TRAILS) if (t.zone === p.id && t.enc && trailShown(t)) land.push(t.enc);
  for (const D of p.areas) {
    for (const t of D.trails) if (t.enc && trailShown(t) && ok(t.zone || D.zoneAt(t.pts[0][0], t.pts[0][1]).id)) land.push(t.enc);
    if (D.surfTable && (!only || only.area === D.id)) water.push(D.surfTable.enc);
  }
  return { land: merge(land), water: merge(water) };
}

/** Exploration tally across a place, or one of its zones. */
export function tallyOf(p, only) {
  const areas = new Set(p.areas.map((D) => D.id));
  const mine = (o, zone) => (only ? zone === only.id && (!only.area || only.old || (o.area || 'world') === only.area) : areas.has(o.area) || (p.old && (o.area === 'world' || o.area === 'cave' || !o.area) && zone === p.id));
  const S = SECRETS.filter((s) => mine(s, placeInfo(s).zone));
  const F = HIDDEN_FINDS.filter((f) => !(f.until && has(f.until) && !taken(f)) && mine(f, f.zone || (f.area !== 'world' ? f.area : findZone(f))));
  const list = S.filter(seen);
  return { secrets: [list.length, S.length], finds: [F.filter(taken).length, F.length], list };
}
const fz = new Map();
function findZone(f) {
  let z = fz.get(f);
  if (!z) {
    const h = trailAt(f.at[0], f.at[1]); z = h.t && h.d < 4 ? h.t.zone : oldZoneAt(f.at[0], f.at[1]).id; fz.set(f, z);
  }
  return z;
}

export const badgeOf = (p) => { const b = p.badge && BADGES.find((q) => q[0] === p.badge); return b ? { id: b[0], name: b[1], color: b[2], won: !!G.S.badges?.includes(b[0]) } : null; };

export const travelSpots = () => places().flatMap((p) => p.centers).filter((c) => has('v_' + c.id));

/** The way across the region from one place to another, as a polyline. */
export function wayBetween(a, b) {
  if (!a || !b || a === b) return null;
  for (const strict of [true, false]) {
    const prev = new Map([[a, null]]), q = [a];
    while (q.length) {
      const n = q.shift();
      if (n === b) { const out = []; for (let m = b; prev.get(m); m = prev.get(m).from) out.unshift(...prev.get(m).l.pts); return out; }
      for (const l of n.links) {
        if (prev.has(l.to)) continue;
        if (strict && shutBy(n, l)) continue;
        if (strict && l.road?.style === 'under' && !visited(l.to) && l.to !== b) continue;
        prev.set(l.to, { from: n, l }); q.push(l.to);
      }
    }
  }
  return null;
}

export const doorOf = (c) => {
  const d = c.door; if (!d) return null;
  const D = AREAS[d.area];
  if (!D) return d;
  const dry = (x, z) => D.deckSet.d(x, z) < 0 || (D.walk.d(x, z) < -0.5 && (D.waterSet.empty || D.waterSet.d(x, z) > 1));
  if (d.portal.before || d.portal.hidden || !dry(d.x, d.z)) return null;
  // a step further out than the doorstep, when there is room
  const x = d.x + Math.sin(d.yaw) * 1.5, z = d.z + Math.cos(d.yaw) * 1.5;
  return dry(x, z) ? { ...d, x, z } : d;
};
