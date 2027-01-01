import { G } from '../state.js';
import { BUILDINGS, CAVES } from '../map.js';
import { LINKS, LINK, sevenBadges } from './world.js';
import { AREAS } from './registry.js';
import { ANCHORS } from './anchors.js';
import { guardAllows } from './guards/rules.js';

// Finds the way between areas.

/** A story flag or an item in the bag. */
export const held = (k) => !k || !!G.S?.flags[k] || !!G.S?.bag[k];

export const WORLD_PORTALS = Object.fromEntries(Object.entries(ANCHORS).map(([link, p]) => {
  const L = LINK[link], back = p.back ?? 3;
  return [link, { link, area: 'world', to: L.b, r: 2.2, reach: 3.2, ...p, x: p.at[0], z: p.at[1], spawn: { x: p.at[0] + Math.sin(p.yaw) * back, z: p.at[1] + Math.cos(p.yaw) * back } }];
}));
// Blaine can fall before the other leaders; the last Gym waits for all seven badges.
WORLD_PORTALS.vir_gym.open = () => sevenBadges(G.S?.flags) || held('giovanni');
export const portalsOf = (id) => (id === 'world' ? WORLD_PORTALS : AREAS[id]?.portals || {});

export function portalOpen(p) {
  const L = LINK[p.link];
  if (p.gate && !held(p.gate)) return false;
  if (p.open && !p.open()) return false;
  if (!guardAllows(p)) return false;
  return !(L.gate && L.a === p.area && !held(L.gate));
}

const side = (x) => (x > 183 ? 'world:e' : 'world:w');
const OLD = Object.fromEntries(BUILDINGS.filter((b) => b.to).map((b) => [b.to, b]));
const nodeOf = (id, x) => (id === 'world' ? side(x) : id);

let graph = null;
function edges() {
  if (graph) return graph;
  graph = {};
  const add = (a, b, e) => (graph[a] ||= []).push({ to: b, ...e });
  for (const l of LINKS) {
    const pa = portalsOf(l.a)[l.id], pb = portalsOf(l.b)[l.id];
    if (!pa || !pb) continue;
    add(nodeOf(l.a, pa.x), nodeOf(l.b, pb.x), { p: pa }); add(nodeOf(l.b, pb.x), nodeOf(l.a, pa.x), { p: pb });
  }
  add('world:w', 'cave', { at: CAVES.west.door }); add('world:e', 'cave', { at: CAVES.east.door });
  add('cave', 'world:w', { end: 'west' }); add('cave', 'world:e', { end: 'east' });
  for (const [id, b] of Object.entries(OLD)) { add(side(b.x), id, { at: b.door }); add(id, side(b.x), { exit: true }); }
  return graph;
}

// Rough cost of crossing an area, so the long way round through Mt. Moon loses to the direct road.
const cost = (n) => (n === 'cave' || n === 'diglett' ? 6 : n.startsWith('world') ? 3 : AREAS[n]?.land ? 2 : 1);

const cutOff = (L) => (L.clear ? !held(L.clear) && (!held(L.via) || held(L.alt)) : !held(L.via));

function search(from, to, strict) {
  const E = edges(), prev = new Map([[from, null]]), dist = new Map([[from, 0]]), done = new Set();
  for (;;) {
    let n = null, best = Infinity;
    for (const [k, d] of dist) if (d < best && !done.has(k)) { n = k; best = d; }
    if (n === null) return null;
    if (n === to) { let e = prev.get(n); while (e && e.from !== from) e = prev.get(e.from); return e; }
    done.add(n);
    for (const e of E[n] || []) {
      if (done.has(e.to) || (strict && e.p && (!portalOpen(e.p) || cutOff(LINK[e.p.link])))) continue;
      const d = best + cost(e.to);
      if (d < (dist.get(e.to) ?? Infinity)) { dist.set(e.to, d); prev.set(e.to, { ...e, from: n }); }
    }
  }
}

/** The point in the current area that leads toward objective o. */
export function route(o, area, p) {
  if (o.area === area.id) return o;
  const from = nodeOf(area.id, p.x), to = nodeOf(o.area, o.x);
  const e = search(from, to, true) || search(from, to, false);
  if (!e) return null;
  if (e.p) return e.p.wp ||= { x: e.p.x, z: e.p.z, portal: e.p };
  if (e.end) return area.ends[e.end];
  if (e.exit) return area.exit;
  return e.at;
}
