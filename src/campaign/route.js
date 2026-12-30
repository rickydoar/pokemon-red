import { G } from '../state.js';
import { BUILDINGS, CAVES } from '../map.js';
import { LINKS, LINK } from './world.js';
import { AREAS } from './registry.js';
import { ANCHORS } from './anchors.js';

// Finds the way between areas.

/** A story flag or an item in the bag. */
export const held = (k) => !k || !!G.S?.flags[k] || !!G.S?.bag[k];

export const WORLD_PORTALS = Object.fromEntries(Object.entries(ANCHORS).map(([link, p]) => {
  const L = LINK[link], back = p.back ?? 3;
  return [link, { link, area: 'world', to: L.b, r: 2.2, reach: 3.2, ...p, x: p.at[0], z: p.at[1], spawn: { x: p.at[0] + Math.sin(p.yaw) * back, z: p.at[1] + Math.cos(p.yaw) * back } }];
}));
export const portalsOf = (id) => (id === 'world' ? WORLD_PORTALS : AREAS[id]?.portals || {});

export function portalOpen(p) {
  const L = LINK[p.link];
  if (p.gate && !held(p.gate)) return false;
  if (p.open && !p.open()) return false;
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

function search(from, to, strict) {
  const E = edges(), prev = new Map([[from, null]]), q = [from];
  while (q.length) {
    const n = q.shift();
    if (n === to) { let e = prev.get(n); while (e && e.from !== from) e = prev.get(e.from); return e; }
    for (const e of E[n] || []) {
      if (prev.has(e.to) || (strict && e.p && (!portalOpen(e.p) || !held(LINK[e.p.link].via)))) continue;
      prev.set(e.to, { ...e, from: n }); q.push(e.to);
    }
  }
  return null;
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
