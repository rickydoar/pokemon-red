import { SITES, ROADS, EXTENT } from './layout.js';
import { smoothLine } from './kit.js';
import { AREAS } from '../registry.js';
import { AREA_INFO, LINKS } from '../world.js';
import { ANCHORS } from '../anchors.js';
import { DUNGEONS, FLOORS } from '../dungeons/floors.js';

// Where each campaign area sits on the region map and how the roads between them run.

const info = (id) => AREAS[id] || AREA_INFO[id];
const family = (id) => id.replace(/\d+$/, '');

/** The area that stands for `id` on the region map. */
export function rootOf(id) {
  if (FLOORS[id]) return DUNGEONS[FLOORS[id].dungeon].root;
  let D = info(id), guard = 0;
  while (D && guard++ < 20) {
    if (SITES[D.id] || D.kind === 'land') return D.id;
    const P = info(D.parent);
    if (!P) return D.id;
    if (D.kind === 'dungeon' && !(P.kind === 'dungeon' && (family(P.id) === family(D.id) || AREA_INFO[P.id]?.name === AREA_INFO[D.id]?.name))) return D.id;
    D = P;
  }
  return id;
}

const worldEnd = (id) => { const l = LINKS.find((q) => (q.a === 'world' && q.b === id) || (q.b === 'world' && q.a === id)); return l && ANCHORS[l.id]?.at; };

export function siteAt(id) {
  const r = rootOf(id);
  if (SITES[r]) return SITES[r].at;
  const D = info(r); if (!D) return [0, 150];
  const P = info(D.parent);
  if (D.kind === 'dungeon' && P) { const [x, z] = siteAt(P.id); return [x + 40, z - 36]; }
  if (D.kind !== 'land' && D.kind !== 'dungeon') return worldEnd(r) || [D.x ?? 0, D.z ?? 150];
  return [Math.min(EXTENT.x0 + EXTENT.w - 100, Math.max(EXTENT.x0 + 100, D.x ?? 0)), Math.min(EXTENT.z0 + EXTENT.h - 100, Math.max(EXTENT.z0 + 100, D.z ?? 0))];
}

/** Every road drawn between two sites: { link, a, b, pts, style, gate }. Ends in the first chapter keep a = 'world'. */
let roads = null;
export function roadsOf() {
  if (roads) return roads;
  roads = [];
  for (const l of LINKS) {
    const a = l.a === 'world' ? 'world' : rootOf(l.a), b = l.b === 'world' ? 'world' : rootOf(l.b);
    if (a === b) continue;
    const R = ROADS[l.id] || {};
    const p = R.from || (a === 'world' ? ANCHORS[l.id]?.at : siteAt(a)), q = R.to || (b === 'world' ? ANCHORS[l.id]?.at : siteAt(b));
    if (!p || !q) continue;
    const style = R.style || (l.door || (a === 'world' && info(b)?.kind === 'room') ? 'none' : 'road');
    roads.push({ link: l.id, a, b, pts: smoothLine([p, ...(R.via || []), q], 5), style, gate: l.gate || R.gate });
  }
  return roads;
}
