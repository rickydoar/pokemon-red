import { G, give } from '../state.js';
import { ITEMS } from '../data.js';
import { FLAGS } from './frozen.js';

// Progress and the infinite item. Everything lasting lives in G.S.flags. Usable in Node.

export { FLAGS };
export const LEVEL = 48;
export const MOVES = ['triattack', 'airslash', 'surf', 'confuseray'];
export const AREA = 'k_cinnabar';
export const OLDMAN = { id: 'mno_oldman', name: 'Old Man', x: 4.4, z: -14.6, yaw: -0.8 };
export const SPOT = { id: 'mno_wild', cache: 'mno_cache', x: 93, z: 5 };
export const LAUNCH = { x: 71, z: 17.6 };

const flags = () => G.S?.flags || {};
export const met = () => !!flags()[FLAGS.met];
export const beaten = () => !!flags()[FLAGS.beaten];
/** The id of the infinite item, or null. */
export const infinite = () => { const k = flags()[FLAGS.item]; return typeof k === 'string' && eligible(k) ? k : null; };
export const isInfinite = (id) => !!id && infinite() === id;
export const lurking = () => met() && !beaten();
export const owed = () => beaten() && !infinite();

const USES = ['ball', 'heal', 'revive', 'cure', 'pp', 'candy', 'stone', 'repel'];

/** Only things the player uses up qualify. Key items, TMs, HMs, story items and valuables never do. */
export function eligible(id) {
  const it = Object.hasOwn(ITEMS, id) ? ITEMS[id] : null;
  if (!it || it.key || it.tm || it.hm || it.story || it.sellOnly || /^(tm|hm)_/.test(id)) return false;
  return USES.some((u) => it[u]);
}

const BASICS = ['rarecandy', 'ultraball', 'maxpotion', 'revive', 'fullheal'];
const MIN_CHOICES = 5;

/** Consumables in the bag, topped up with a few basics when there are few. */
export function choices() {
  const bag = G.S.bag, out = Object.keys(bag).filter((k) => bag[k] > 0 && eligible(k));
  for (const k of BASICS) if (out.length < MIN_CHOICES && !out.includes(k)) out.push(k);
  return out;
}

export function makeInfinite(id) {
  if (!owed() || !eligible(id)) return false;
  if (!(G.S.bag[id] > 0)) give(id, 1);
  G.S.flags[FLAGS.item] = id;
  return true;
}

/** Restores the item if anything removed it from the bag directly. */
export function keepInfinite() {
  const k = infinite();
  if (k && !(G.S.bag[k] > 0)) G.S.bag[k] = 1;
}

export const nearSpot = (x, z, r) => Math.hypot(x - SPOT.x, z - SPOT.z) < r;
