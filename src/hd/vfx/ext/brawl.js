// Move effects: struggle pound headbutt bodyslam hyperfang superfang harden focusenergy peck karatechop doublekick brickbreak
// Each entry is async (C) => { ... C.hit(); }. See ../moves.js and ../kit.js.
import { prop, icon, shell } from './brawl/kit.js';
import { G } from './brawl/geo.js';
import { struggle, pound, headbutt, bodyslam } from './brawl/body.js';
import { hyperfang, superfang, peck } from './brawl/bite.js';
import { karatechop, doublekick, brickbreak } from './brawl/fight.js';
import { harden, focusenergy } from './brawl/buff.js';

export const MOVES = { struggle, pound, headbutt, bodyslam, hyperfang, superfang, harden, focusenergy, peck, karatechop, doublekick, brickbreak };

// Spawn samples of the materials these moves use. See ../../run.js.
export function prewarm(S, ids) {
  icon(S, 0);
  if (ids.includes('harden')) shell(S);
  if (ids.some((i) => i !== 'harden')) { prop(S, G.rock()); prop(S, G.rock(), { n: 1, ink: 0.02 }); }
}
