// Move effects: confusion psybeam agility nastyplot leer bite fairywind moonblast sing supersonic screech recover swift
// Each entry is async (C) => { ... C.hit(); }. See ../moves.js and ../kit.js.
import { untint } from './mind/core.js';
import { unexpr } from './mind/common.js';
import * as psychic from './mind/psychic.js';
import * as dark from './mind/dark.js';
import * as fairy from './mind/fairy.js';
import * as sound from './mind/sound.js';
import * as light from './mind/light.js';

const wrap = (fn) => async (C) => {
  try { await fn(C); } finally { untint(C); unexpr(C); if (C.B) C.B.roll = 0; }
};
export const MOVES = Object.fromEntries(Object.entries({ ...psychic, ...dark, ...fairy, ...sound, ...light }).map(([k, f]) => [k, wrap(f)]));
