// Move effects: confusion psybeam agility nastyplot leer bite fairywind moonblast sing supersonic screech recover swift
// Each entry is async (C) => { ... C.hit(); }. See ../moves.js and ../kit.js.
import { V } from '../stage.js';
import { spawn, untint } from './mind/core.js';
import { spr } from './mind/sprites.js';
import { ribbon, line } from './mind/ribbons.js';
import { hoop } from './mind/solids.js';
import { warmGhost } from './mind/ghost.js';
import { unexpr, unhide, measure } from './mind/common.js';
import * as psychic from './mind/psychic.js';
import * as dark from './mind/dark.js';
import * as fairy from './mind/fairy.js';
import * as sound from './mind/sound.js';
import * as light from './mind/light.js';
import * as rare from '../../../rare/vfx.js';

// Every move cleans up the screen tint, expressions and camera roll it borrowed.
const wrap = (fn) => async (C) => {
  try { measure(C); await fn(C); } finally {
    untint(C); unexpr(C); unhide(C); if (C.B) C.B.roll = 0;
    for (const f of C._end || []) { try { f(); } catch (e) { console.error(e); } }
  }
};
export const MOVES = Object.fromEntries(Object.entries({ ...psychic, ...dark, ...fairy, ...sound, ...light }).map(([k, f]) => [k === 'flashbang' ? 'flash' : k, f]).map(([k, f]) => [k, wrap(f)]).concat(Object.entries(rare.MOVES)));

// Spawn samples of the materials these moves use. See ../../run.js.
export function prewarm(S, ids) {
  const has = (...l) => l.some((i) => ids.includes(i));
  rare.prewarm(S, ids);
  spr(S, 0, V()); ribbon(S, line(V(), V(0, 1, 0)), { n: 2 });
  const kinds = ['fx', 'emblem', 'solid', 'glass'];
  if (has('confusion', 'psybeam')) kinds.push('beam');
  if (has('bite')) kinds.push('maw');
  if (has('leer', 'moonblast')) kinds.push('sky');
  if (ids.some((i) => psychic[i] || dark[i])) kinds.push('aura');
  for (const k of kinds) spawn(S, k, null);
  hoop(S); // double-sided glass
  if (has('agility')) warmGhost(S);
}
