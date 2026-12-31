import { G } from '../../state.js';
import { FLOORS, floorsOf } from './floors.js';

// Shared helpers for dungeon floors. Usable in Node. See README.md.

const CAVE = new Set(['rocktunnel', 'seafoam', 'victoryroad', 'ceruleancave']);
const held = (k) => !k || !!G.S?.flags[k] || !!G.S?.bag[k];
const tagged = (f, text) => (text && text.startsWith(f.floor + ' ') ? text : `${f.floor} · ${text || f.title}`);

/**
 * Labels a floor before registry.js normalizes it: subtitle, zone subtitles and the stairs to its neighbours.
 * A definition may set `floorTitle` to rename its floor, and `floorLabel` on an exit to word that prompt.
 */
export function labelFloor(id, raw) {
  const f = FLOORS[id];
  if (!f) return raw;
  if (raw.floorTitle) { f.title = raw.floorTitle; f.sub = `${f.floor} · ${f.title}`; }
  return { ...raw, sub: f.sub, floor: f, zones: raw.zones?.map((z) => ({ ...z, sub: tagged(f, z.sub) })) };
}

/** Second pass, once every floor has its title. */
export function labelStairs(AREAS) {
  for (const f of Object.values(FLOORS)) {
    const D = AREAS[f.id]; if (!D) continue;
    for (const z of D.zoneList) z.hud = `${f.floor} · ${z.name}`;
    for (const p of Object.values(D.portals)) {
      const t = FLOORS[p.to]; if (!t || t.dungeon !== f.dungeon) continue;
      const up = t.level > f.level, cave = CAVE.has(f.dungeon);
      p.dest = `${up ? '▲' : '▼'} ${t.sub}`;
      p.label = p.floorLabel || `${up ? (cave ? 'Climb' : 'Go up') : (cave ? 'Descend' : 'Go down')} to ${t.sub}`;
      if (f.isNew && p.stairs === undefined) p.stairs = up ? 'up' : 'down';
    }
  }
}

/** The two exits of a floor. `back` leads toward the entrance, `next` deeper in. Each is { at, yaw, ... }. */
export function stairs(id, back, next) {
  const f = FLOORS[id], o = { r: 1.6, back: 3.2 };
  const out = { [f.back]: { ...o, ...back } };
  if (f.next && next) out[f.next] = { ...o, ...next };
  return out;
}

// ---------- story helpers ----------

/** Where a traveller arrives on a floor: its `liftAt` [x, z, yaw] or the arrival point of its way in. */
export function arrival(api, id) {
  const D = api.G.campaign.AREAS[id], p = D.portals[FLOORS[id]?.back];
  if (D.liftAt) return D.liftAt;
  return p ? [p.spawn.x, p.spawn.z, p.yaw] : [D.start.x, D.start.z, D.yaw];
}

/** A one-way shortcut to another floor. `needs` is a flag, an item or a test. */
export function shortcut(api, area, id, at, to, { label = 'Take the shortcut', ask, needs, shut = 'This way is shut for now.', look = null, name, ...o } = {}) {
  const t = FLOORS[to];
  const talk = async () => {
    if (typeof needs === 'function' ? !needs() : !held(needs)) return api.say(look ? name : '', shut);
    if (!await api.ask(look ? name : '', ask || `Take the shortcut to ${t ? t.sub : 'the exit'}?`)) return;
    // within one area, move without arriving again
    if (to === area) await api.blink(...arrival(api, to)); else await api.warp(to, ...arrival(api, to));
  };
  return look ? api.npc(area, id, name, look, at, { r: 3, ...o, talk }) : api.spot(area, id, label, at, talk, o);
}

/**
 * Keeps old saves sound. `fix(flags, bag)` may set flags the new floors expect from progress already made.
 * Runs on arrival at any floor of the dungeon.
 */
export function mend(api, key, fix) {
  for (const id of floorsOf(key)) api.onEnter(id, () => { if (G.S && fix(G.S.flags, G.S.bag, id)) { G.dirty = true; G.refreshNpcs?.(); G.campaign?.sync(); } });
}
