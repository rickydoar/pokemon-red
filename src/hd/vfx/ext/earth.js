// Move effects: rockthrow rocktomb rockslide mudslap bulldoze earthquake thundershock thunderwave spark thunderbolt firefang metalclaw
// Each entry is async (C) => { ... C.hit(); }. See ../moves.js and ../kit.js.
import { V } from '../stage.js';
import { solid, mesh } from './earth/core.js';
import { bolt } from './earth/bolt.js';
import { ROCK } from './earth/rock.js';
import { GROUND } from './earth/ground.js';
import { VOLT } from './earth/volt.js';
import { MELEE } from './earth/melee.js';

export const MOVES = { ...ROCK, ...GROUND, ...VOLT, ...MELEE };

// Spawn samples of the materials these moves use. See ../../run.js.
export function prewarm(S, ids) {
  const has = (...l) => l.some((i) => ids.includes(i)), any = (g) => ids.some((i) => g[i]);
  const solids = new Set(), mats = new Set(['ecard']);
  if (any(ROCK) || any(GROUND) || any(MELEE)) solids.add('rock0');
  if (has('rocktomb')) solids.add('tomb');
  if (has('bulldoze', 'earthquake')) { solids.add('slab'); mats.add('ewave'); }
  if (has('mudslap')) { solids.add('mud'); mats.add('mudtube'); mats.add('mudcrown'); }
  if (has('firefang')) solids.add('fang');
  if (has('metalclaw')) solids.add('talon');
  if (any(VOLT)) { mats.add('orb'); mats.add('cloud'); }
  for (const k of solids) solid(S, k);
  for (const k of mats) mesh(S, k, null, 1);
  if (any(VOLT) || any(ROCK) || any(MELEE)) bolt(S, V(), V(0, 1, 0));
}
