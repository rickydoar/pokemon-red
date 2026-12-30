// Move effects: iceshard aurorabeam icepunch icebeam blizzard lick nightshade shadowclaw shadowball confuseray willowisp
// Each entry is async (C) => { ... C.hit(); }. See ../../moves.js and ../../kit.js.
import { V } from '../../stage.js';
import { spawn, untint } from '../mind/core.js';
import { ribbon, line } from '../mind/ribbons.js';
import { hoop, column } from '../mind/solids.js';
import { warmGhost } from '../mind/ghost.js';
import { unexpr, unhide, measure } from '../mind/common.js';
import { bolt } from '../earth/bolt.js';
import { IG, ice, crystals } from './frost/core.js';
import { sp } from './frost/sprites.js';
import { beam, curtain, vortex, tongue } from './frost/flow.js';
import * as ICE from './frost/ice.js';
import * as GHOST from './frost/ghost.js';

// Every move cleans up the screen tint, expressions, camera roll and held effects it borrowed.
const wrap = (fn) => async (C) => {
  try { measure(C); await fn(C); } finally {
    untint(C); unexpr(C); unhide(C); if (C.B) C.B.roll = 0;
    for (const f of C._end || []) { try { f(); } catch (e) { console.error(e); } }
  }
};
export const MOVES = Object.fromEntries(Object.entries({ ...ICE, ...GHOST }).map(([k, f]) => [k, wrap(f)]));
export const SHOWS = { status: 'confuseray willowisp' };

// Spawn samples of the materials these moves use. See ../../../run.js.
export function prewarm(S, ids) {
  const has = (...l) => l.some((i) => ids.includes(i));
  sp(S, 0, V()); ribbon(S, line(V(), V(0, 1, 0)), { n: 2 });
  spawn(S, 'fx', null);
  if (ids.some((i) => ICE[i])) {
    spawn(S, 'frost-icard', null); crystals(S, IG.spike(), 1); crystals(S, IG.chunk(), 1);
    if (has('iceshard', 'icebeam', 'blizzard')) IG.shard();
    if (has('icepunch', 'icebeam', 'blizzard')) IG.cluster();
    if (has('icepunch')) spawn(S, 'frost-fist', null);
    if (has('aurorabeam', 'icebeam')) { ice(S, IG.gem()); beam(S); column(S); }
    if (has('icebeam', 'blizzard')) ice(S, IG.tomb(), { clear: true });
    if (has('aurorabeam')) curtain(S, V(), 1, 1, 1);
  }
  if (ids.some((i) => GHOST[i])) spawn(S, 'frost-gcard', null);
  if (has('aurorabeam', 'blizzard', 'nightshade', 'shadowball', 'willowisp')) vortex(S, V(), 1, 1, 1);
  if (has('aurorabeam', 'blizzard', 'nightshade')) spawn(S, 'sky', null);
  if (has('nightshade', 'shadowclaw', 'willowisp')) spawn(S, 'aura', null);
  if (has('icebeam', 'lick', 'shadowball')) bolt(S, V(), V(0, 1, 0));
  if (has('confuseray', 'willowisp')) spawn(S, 'emblem', null);
  if (has('confuseray')) hoop(S);
  if (has('lick')) tongue(S);
  if (has('nightshade')) warmGhost(S);
}
