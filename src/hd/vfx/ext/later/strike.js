// Move effects: slash takedown strength extremespeed swordsdance crosschop highjumpkick poisonjab bonemerang
// aerialace drillpeck xscissor megahorn ancientpower stoneedge crunch ironhead playrough
// Each entry is async (C) => { ... C.hit(); }. See ../../moves.js and ../../kit.js.
import { V } from '../../stage.js';
import { prop, icon } from '../brawl/kit.js';
import { G as BG } from '../brawl/geo.js';
import { solid as rock, mesh } from '../earth/core.js';
import { bolt } from '../earth/bolt.js';
import { spawn } from '../mind/core.js';
import { spr } from '../mind/sprites.js';
import { ribbon, line } from '../mind/ribbons.js';
import { warmGhost } from '../mind/ghost.js';
import { hoop } from '../mind/solids.js';
import { warmSamples } from '../nature/core.js';
import { prep, cleanup } from './strike/common.js';
import { solid, glyph } from './strike/mats.js';
import { GEO } from './strike/geo.js';
import * as blade from './strike/blade.js';
import * as body from './strike/body.js';
import * as pierce from './strike/pierce.js';
import * as wild from './strike/wild.js';

// Every move hands back whatever it borrowed from the fighters, even when it fails.
const wrap = (fn) => async (C) => { try { prep(C); await fn(C); } finally { cleanup(C); } };
export const MOVES = Object.fromEntries(Object.entries({ ...blade, ...body, ...pierce, ...wild, cut: blade.slash, fly: blade.aerialace }).map(([id, fn]) => [id, wrap(fn)]));
export const SHOWS = { stat: 'swordsdance' };

// Props each move sculpts, built ahead of time.
const PROPS = {
  slash: [GEO.claws], cut: [GEO.claws], fly: [GEO.wing], swordsdance: [GEO.sword], aerialace: [GEO.wing], xscissor: [GEO.scythe], strength: [GEO.palm], ironhead: [GEO.helm],
  poisonjab: [GEO.spear], drillpeck: [GEO.drill], megahorn: [GEO.horn], bonemerang: [GEO.bone], ancientpower: [GEO.relic], crunch: [GEO.maw],
  stoneedge: [GEO.spike, () => GEO.shard(0), () => GEO.shard(1), () => GEO.shard(2)],
  crosschop: [BG.hand], highjumpkick: [BG.foot],
};

// Spawn samples of the materials these moves use. See ../../run.js.
export function prewarm(S, ids) {
  const has = (...l) => l.some((i) => ids.includes(i));
  for (const id of ids) for (const g of PROPS[id] || []) g();
  icon(S, 0); glyph(S, 0, { life: 1 });
  spr(S, 0, V()); ribbon(S, line(V(), V(0, 1, 0)), { n: 2 }); spawn(S, 'fx', null);
  solid(S, GEO.spike(), { life: 1 });
  prop(S, BG.rock()); prop(S, BG.rock(), { n: 1, ink: 0.02 });
  if (has('slash', 'cut', 'fly', 'extremespeed', 'aerialace', 'ironhead')) warmGhost(S);
  if (has('strength', 'ancientpower', 'stoneedge', 'bonemerang')) rock(S, 'rock0');
  if (has('strength', 'ancientpower', 'stoneedge', 'takedown', 'bonemerang')) mesh(S, 'ecard', null, 1);
  if (has('ancientpower', 'crunch')) { bolt(S, V(), V(0, 1, 0)); spawn(S, 'glass', null); }
  if (has('ancientpower')) hoop(S); // double-sided glass
  if (has('crunch')) spawn(S, 'aura', null);
  if (has('poisonjab')) warmSamples(S, { skins: ['goo'], pal: [0, 0, 0, 0] });
}
