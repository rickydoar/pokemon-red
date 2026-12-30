// Move effects: twister dragonbreath dragonclaw dragonpulse psychic hypnosis amnesia aurasphere darkpulse flashcannon dazzlinggleam triattack hyperbeam
// Each entry is async (C) => { ... C.hit(); }. See ../../moves.js and ../../kit.js.
import { V } from '../../stage.js';
import { spawn, untint } from '../mind/core.js';
import { spr } from '../mind/sprites.js';
import { ribbon, line } from '../mind/ribbons.js';
import { hoop } from '../mind/solids.js';
import { warmGhost } from '../mind/ghost.js';
import { unexpr, unhide, measure } from '../mind/common.js';
import { solid, mesh } from '../earth/core.js';
import { bolt } from '../earth/bolt.js';
import { fx } from './drake/core.js';
import * as dragon from './drake/dragon.js';
import * as mind from './drake/mind.js';
import * as force from './drake/force.js';
import * as cannon from './drake/cannon.js';

// Every move cleans up the screen tint, expressions, camera roll and held parts it borrowed.
const wrap = (fn) => async (C) => {
  try { measure(C); await fn(C); } finally {
    untint(C); unexpr(C); unhide(C); if (C.B) C.B.roll = 0;
    for (const f of C._end || []) { try { f(); } catch (e) { console.error(e); } }
  }
};
export const MOVES = Object.fromEntries(Object.entries({ ...dragon, ...mind, ...force, ...cannon }).map(([k, f]) => [k, wrap(f)]));
export const SHOWS = { status: 'hypnosis', stat: 'amnesia' };

// Materials each move draws with, so a battle only compiles what it needs.
const OWN = {
  spirit: 'dragonclaw dragonpulse',
  orb: 'dragonbreath dragonpulse aurasphere darkpulse flashcannon triattack hyperbeam',
  sigil: 'twister dragonclaw dragonpulse psychic hypnosis darkpulse flashcannon dazzlinggleam triattack',
  emblem: 'hypnosis amnesia triattack',
  beam: 'dragonbreath darkpulse flashcannon triattack hyperbeam',
  funnel: 'twister',
  serpent: 'dragonpulse',
  solid: 'darkpulse flashcannon dazzlinggleam triattack',
  glass: 'dragonpulse psychic amnesia aurasphere hyperbeam',
};
const SHARED = {
  emblem: 'psychic amnesia dazzlinggleam',
  glass: 'twister dragonclaw dragonpulse psychic hypnosis aurasphere darkpulse flashcannon dazzlinggleam triattack hyperbeam',
  aura: 'dragonbreath dragonclaw psychic aurasphere darkpulse hyperbeam',
  sky: 'psychic hyperbeam',
};

// Spawn samples of the materials these moves use. See ../../run.js.
export function prewarm(S, ids) {
  const has = (l) => l.split(' ').some((i) => ids.includes(i));
  spr(S, 0, V()); ribbon(S, line(V(), V(0, 1, 0)), { n: 2 }); spawn(S, 'fx', null);
  for (const [k, l] of Object.entries(OWN)) if (has(l)) fx(S, k, null);
  for (const [k, l] of Object.entries(SHARED)) if (has(l)) spawn(S, k, null);
  if (has(SHARED.glass)) hoop(S);
  if (has('psychic')) warmGhost(S);
  if (has('twister dragonbreath darkpulse triattack hyperbeam')) bolt(S, V(), V(0, 1, 0));
  if (has('psychic aurasphere hyperbeam')) solid(S, 'rock0');
  if (has('triattack hyperbeam')) mesh(S, 'ecard', null, 1);
}
