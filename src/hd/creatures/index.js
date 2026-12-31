import * as squirtle from './squirtle.js';
import * as pidgey from './pidgey.js';
import * as charmander from './charmander.js';
import { economize } from './lod.js';
import { hold, fetchModule } from '../../lazy.js';

import bulbasaur from './species/bulbasaur.js';
import ivysaur from './species/ivysaur.js';
import venusaur from './species/venusaur.js';
import charmeleon from './species/charmeleon.js';
import charizard from './species/charizard.js';
import wartortle from './species/wartortle.js';
import blastoise from './species/blastoise.js';
import caterpie from './species/caterpie.js';
import weedle from './species/weedle.js';
import metapod from './species/metapod.js';
import kakuna from './species/kakuna.js';
import butterfree from './species/butterfree.js';
import beedrill from './species/beedrill.js';
import pidgeotto from './species/pidgeotto.js';
import spearow from './species/spearow.js';
import rattata from './species/rattata.js';
import raticate from './species/raticate.js';
import ekans from './species/ekans.js';
import pikachu from './species/pikachu.js';
import sandshrew from './species/sandshrew.js';
import nidoran from './species/nidoran.js';
import clefairy from './species/clefairy.js';
import jigglypuff from './species/jigglypuff.js';
import zubat from './species/zubat.js';
import oddish from './species/oddish.js';
import paras from './species/paras.js';
import mankey from './species/mankey.js';
import psyduck from './species/psyduck.js';
import abra from './species/abra.js';
import geodude from './species/geodude.js';
import onix from './species/onix.js';
import staryu from './species/staryu.js';
import starmie from './species/starmie.js';
import magikarp from './species/magikarp.js';
import gyarados from './species/gyarados.js';
import omanyte from './species/omanyte.js';
import kabuto from './species/kabuto.js';

// Every file in ./species/<id>.js exports { preload(), make(shiny) }. Assets load on demand.
const MODS = { squirtle, pidgey, charmander };
for (const [id, m] of Object.entries({ bulbasaur, ivysaur, venusaur, charmeleon, charizard, wartortle, blastoise, caterpie, weedle, metapod, kakuna, butterfree, beedrill, pidgeotto, spearow, rattata, raticate, ekans, pikachu, sandshrew, nidoran, clefairy, jigglypuff, zubat, oddish, paras, mankey, psyduck, abra, geodude, onix, staryu, starmie, magikarp, gyarados, omanyte, kabuto })) if (m) MODS[id] = m;
// Later species register themselves by file name. Their code loads along with their assets.
for (const [f, load] of Object.entries(import.meta.glob('./species/*.js', { import: 'default' }))) {
  const id = f.slice(10, -3);
  if (!MODS[id]) MODS[id] = { preload: () => hold(fetchModule(load)).then((m) => { if (m) { MODS[id] = m; return m.preload?.(); } }) };
}
const ready = new Set(), loading = new Map();
for (const [f, m] of Object.entries(import.meta.glob(['./species/mew.js', './species/dratini.js', './species/dragonair.js', './species/dragonite.js', './species/chansey.js', './species/scyther.js', './species/tauros.js'], { eager: true, import: 'default' }))) MODS[f.slice(10, -3)] = m;

export function loadCreature(id) {
  const m = MODS[id]; if (!m || ready.has(id)) return Promise.resolve();
  if (!loading.has(id)) loading.set(id, Promise.resolve().then(() => m.preload?.()).then(() => ready.add(id), (e) => { console.error('creature', id, e); loading.delete(id); }));
  return loading.get(id);
}
export const loadCreatures = (ids) => Promise.all([...new Set(ids)].filter(Boolean).map(loadCreature));
/** True when make() can run now without falling back. */
export const creatureReady = (id) => !MODS[id] || ready.has(id);
export const creatureDef = (id) => MODS[id]?.def || null;
export const preloadCreatures = () => loadCreatures(['squirtle', 'pidgey', 'charmander']);
// Returns a creature or null to fall back to the classic model.
export const makeHDCreature = (id, shiny) => {
  if (!MODS[id]) return null;
  if (!ready.has(id)) { loadCreature(id); return null; }
  let c;
  try { c = MODS[id].make(shiny) || null; } catch (e) { console.error('creature', id, e); return null; }
  if (c) try { economize(c); } catch (e) { console.warn('creature lod', id, e); }
  return c;
};
