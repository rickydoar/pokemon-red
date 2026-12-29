// Move effects: struggle pound headbutt bodyslam hyperfang superfang harden focusenergy peck karatechop doublekick brickbreak
// Each entry is async (C) => { ... C.hit(); }. See ../moves.js and ../kit.js.
import { struggle, pound, headbutt, bodyslam } from './brawl/body.js';
import { hyperfang, superfang, peck } from './brawl/bite.js';
import { karatechop, doublekick, brickbreak } from './brawl/fight.js';
import { harden, focusenergy } from './brawl/buff.js';

export const MOVES = { struggle, pound, headbutt, bodyslam, hyperfang, superfang, harden, focusenergy, peck, karatechop, doublekick, brickbreak };
