// Move effects: confusion psybeam agility nastyplot leer bite fairywind moonblast sing supersonic screech recover swift
// Each entry is async (C) => { ... C.hit(); }. See ../moves.js and ../kit.js.
import { untint } from './mind/core.js';
import { unexpr, unhide, measure } from './mind/common.js';
import * as psychic from './mind/psychic.js';
import * as dark from './mind/dark.js';
import * as fairy from './mind/fairy.js';
import * as sound from './mind/sound.js';
import * as light from './mind/light.js';

// Every move cleans up the screen tint, expressions and camera roll it borrowed.
const wrap = (fn) => async (C) => {
  try { measure(C); await fn(C); } finally {
    untint(C); unexpr(C); unhide(C); if (C.B) C.B.roll = 0;
    for (const f of C._end || []) { try { f(); } catch (e) { console.error(e); } }
  }
};
export const MOVES = Object.fromEntries(Object.entries({ ...psychic, ...dark, ...fairy, ...sound, ...light }).map(([k, f]) => [k, wrap(f)]));
