// Move effects: rockthrow rocktomb rockslide mudslap bulldoze earthquake thundershock thunderwave spark thunderbolt firefang metalclaw
// Each entry is async (C) => { ... C.hit(); }. See ../moves.js and ../kit.js.
import { ROCK } from './earth/rock.js';
import { GROUND } from './earth/ground.js';
import { VOLT } from './earth/volt.js';
import { MELEE } from './earth/melee.js';

export const MOVES = { ...ROCK, ...GROUND, ...VOLT, ...MELEE };
