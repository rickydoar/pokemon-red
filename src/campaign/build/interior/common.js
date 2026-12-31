import { G } from '../../../state.js';
import { NPCS } from '../../../story.js';
import { LINK, AREA_INFO } from '../../world.js';
import { refusal } from '../../story.js';

// Facts about an interior that both the room and the cave builders read.

/** 1 for stairs up, -1 for stairs down, 0 for no stairs. */
export function stairDir(p) {
  const s = p.stairs;
  // the way back down a staircase link
  if (s === undefined && /_up/.test(p.link || '') && LINK[p.link]?.b === p.area) return -1;
  if (!s) return 0;
  if (s === 'down' || s === -1) return -1;
  if (s === 'up') return 1;
  const L = LINK[p.link];
  if (!L) return 1;
  const fwd = L.a === p.area;
  if (/down|hideout_in/.test(L.id)) return fwd ? -1 : 1;
  if (/up/.test(L.id)) return fwd ? 1 : -1;
  return 1;
}

/** Whether a portal leads outdoors. */
export const leadsOut = (p) => p.to === 'world' || AREA_INFO[p.to]?.kind === 'land';

export const portalLocked = (p) => { try { return !!G.S && !!refusal(p); } catch { return false; } };
export const portalHidden = (p) => { try { return !!p.hidden?.(); } catch { return false; } };

/** Spots that decoration should leave alone: [x, z, r]. */
export function keepClear(D) {
  const out = (D.spots || []).map((s) => [...s]);
  for (const n of NPCS) if (n.area === D.id) out.push([n.x, n.z, n.prop === 'none' ? 1.6 : 1.2]);
  for (const p of D.pads || []) { out.push([p.at[0], p.at[1], (p.r || 1) + 0.6]); out.push([p.to[0], p.to[1], 1.4]); }
  for (const s of D.slides || []) out.push([s.at[0], s.at[1], (s.r || 1.2) + 0.4]);
  for (const s of D.signs || []) out.push([s.x, s.z, 1.6]);
  if (Array.isArray(D.shell?.clear)) for (const c of D.shell.clear) if (Array.isArray(c)) out.push([c[0], c[1], c[2] ?? 2]); else if (c) out.push([c.x, c.z, c.r ?? 2]);
  return out;
}

/** Distance behind a portal (against its yaw) to the edge of the walkable floor, or Infinity. */
export function wallBehind(D, p, max = 4) {
  const dx = -Math.sin(p.yaw), dz = -Math.cos(p.yaw);
  let t = 0;
  for (let i = 0; i < 40 && t <= max; i++) {
    const d = D.walk.d(p.x + dx * t, p.z + dz * t, max + 2);
    if (d > -0.02) return t;
    t += Math.max(0.1, -d);
  }
  return Infinity;
}
