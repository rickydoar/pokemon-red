// Move effects: firepunch fireblast waterfall crabhammer thunderpunch thunder gigadrain petaldance solarbeam sludgebomb toxic earthpower airslash hurricane bugbuzz
// Each entry is async (C) => { ... C.hit(); }. See ../../moves.js and ../../kit.js.
import { V } from '../../stage.js';
import { solid, mesh } from '../earth/core.js';
import { bolt } from '../earth/bolt.js';
import { voltWeb } from '../earth/cards.js';
import { plasma } from '../earth/shapes.js';
import { prop, icon } from '../brawl/kit.js';
import { G as BG } from '../brawl/geo.js';
import { warmSamples } from '../nature/core.js';
import { spawn } from '../mind/core.js';
import { ribbon, line } from '../mind/ribbons.js';
import { card } from '../mind/cards.js';
import { orb, lightColumn } from '../mind/solids.js';
import { prep } from './storm/common.js';
import { warmStorm } from './storm/mats.js';
import { SG } from './storm/geo.js';
import { FIRE } from './storm/fire.js';
import { WATER } from './storm/water.js';
import { VOLT } from './storm/volt.js';
import { GRASS } from './storm/grass.js';
import { POISON } from './storm/poison.js';
import { EARTH } from './storm/earth.js';
import { WIND } from './storm/wind.js';

const wrap = (fn) => async (C) => {
  try { await fn(prep(C)); } finally { for (const f of C._held || []) f.kill(); }
};
export const MOVES = Object.fromEntries(Object.entries({ ...FIRE, ...WATER, ...VOLT, ...GRASS, ...POISON, ...EARTH, ...WIND }).map(([id, fn]) => [id, wrap(fn)]));
export const SHOWS = { drain: 'gigadrain', status: 'toxic' };

const WARM = [0, 0, 0, 0];

// Spawn samples of the materials these moves use. See ../../../run.js.
export function prewarm(S, ids) {
  const has = (...l) => l.some((i) => ids.includes(i)), any = (g) => ids.some((i) => g[i]);
  warmStorm(S);
  if (has('firepunch', 'thunderpunch', 'crabhammer', 'airslash', 'bugbuzz')) icon(S, 0);
  if (has('firepunch', 'thunderpunch')) prop(S, BG.fist());
  if (has('crabhammer')) { prop(S, SG.claw()); SG.finger(); }
  if (has('crabhammer', 'thunderpunch', 'thunder', 'solarbeam', 'earthpower')) voltWeb(S, V(), 1);
  if (any(VOLT) || has('hurricane')) bolt(S, V(), V(0, 1, 0));
  if (has('thunder')) plasma(S, 1, WARM, () => {});
  if (has('thunder', 'hurricane')) mesh(S, 'cloud', null, 1);
  if (has('thunder', 'earthpower', 'hurricane')) solid(S, 'rock0');
  if (has('earthpower')) solid(S, 'shelf');
  const skins = [];
  if (any(GRASS)) skins.push('life');
  if (any(POISON)) skins.push('goo', 'mist');
  if (skins.length || has('bugbuzz')) warmSamples(S, { skins, pal: WARM });
  if (any(GRASS) || any(POISON) || any(WIND)) { card(S, 0); ribbon(S, line(V(), V(0, 1, 0)), { n: 2 }); }
  if (has('gigadrain', 'solarbeam')) { orb(S); lightColumn(S, V(), 1, 1, 1); }
  if (has('thunder', 'hurricane')) spawn(S, 'sky', null);
}
