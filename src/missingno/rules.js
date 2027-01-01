import { G, give } from '../state.js';
import { ITEMS } from '../data.js';
import { FLAGS, stored } from './frozen.js';

// Progress and the infinite items. Everything lasting lives in G.S.flags. Usable in Node.

export { FLAGS };
export const LEVEL = 48;
export const MOVES = ['triattack', 'airslash', 'surf', 'confuseray'];
export const AREA = 'k_cinnabar';
export const OLDMAN = { id: 'mno_oldman', name: 'Old Man', x: 4.2, z: -12.8, yaw: -0.9 };
export const SPOT = { id: 'mno_wild', cache: 'mno_cache', x: 93, z: 5 };
export const LAUNCH = { x: 71, z: 17.6 };

const flags = () => G.S?.flags || {};
export const met = () => !!flags()[FLAGS.met];
export const beaten = () => !!flags()[FLAGS.beaten];
/** Ids of the infinite items, oldest first. */
export const infinite = () => [...new Set(stored(flags()))].filter(eligible);
export const isInfinite = (id) => !!id && stored(flags()).includes(id) && eligible(id);
export const lurking = () => met() && !beaten();
/** Eligible items that are not infinite yet. */
export const remaining = () => Object.keys(ITEMS).filter((k) => eligible(k) && !isInfinite(k));
export const exhausted = () => !remaining().length;
/** Times MissingNo. has been beaten or caught. Saves from before it could return hold only `beaten`. */
export const wins = () => flags()[FLAGS.wins] ?? (beaten() ? 1 : 0);
/** Rewards waiting to be claimed. */
export function pending() {
  const f = flags(), n = f[FLAGS.owed] ?? (beaten() && !infinite().length ? 1 : 0);
  return n > 0 ? Math.min(n, remaining().length) : 0;
}
export const owed = () => pending() > 0;

// Writes the counters out, so that a save from before respawning reads the same from here on.
function settle() { const w = wins(), p = pending(); G.S.flags[FLAGS.wins] = w; G.S.flags[FLAGS.owed] = p; }
export function recordWin() { settle(); G.S.flags[FLAGS.beaten] = 1; G.S.flags[FLAGS.wins]++; G.S.flags[FLAGS.owed]++; }
/** Brings a beaten MissingNo. back. Unclaimed rewards carry over. */
export function respawn() {
  if (!beaten()) return false;
  settle();
  const f = G.S.flags; f[FLAGS.met] = 1; delete f[FLAGS.beaten]; delete f[FLAGS.spotted];
  return true;
}

const USES = ['ball', 'heal', 'revive', 'cure', 'pp', 'candy', 'stone', 'repel'];

/** Only things the player uses up qualify. Key items, TMs, HMs, story items and valuables never do. */
export function eligible(id) {
  const it = Object.hasOwn(ITEMS, id) ? ITEMS[id] : null;
  if (!it || it.key || it.tm || it.hm || it.story || it.sellOnly || /^(tm|hm)_/.test(id)) return false;
  return USES.some((u) => it[u]);
}

const BASICS = ['rarecandy', 'ultraball', 'maxpotion', 'revive', 'fullheal'];
const MIN_CHOICES = 5;

/** Consumables in the bag that aren't infinite yet, topped up with basics, then anything left, when there are few. */
export function choices() {
  const bag = G.S.bag, left = remaining(), out = Object.keys(bag).filter((k) => bag[k] > 0 && left.includes(k));
  for (const k of [...BASICS, ...left]) if (out.length < MIN_CHOICES && left.includes(k) && !out.includes(k)) out.push(k);
  return out;
}

export function makeInfinite(id) {
  if (!owed() || !eligible(id) || isInfinite(id)) return false;
  settle();
  if (!(G.S.bag[id] > 0)) give(id, 1);
  const f = G.S.flags, all = [...infinite(), id];
  f[FLAGS.item] = all[0];
  if (all.length > 1) f[FLAGS.more] = all.slice(1);
  f[FLAGS.owed]--;
  return true;
}

/** Restores any infinite item that something removed from the bag directly. */
export function keepInfinite() {
  for (const k of infinite()) if (!(G.S.bag[k] > 0)) G.S.bag[k] = 1;
}

export const nearSpot = (x, z, r) => Math.hypot(x - SPOT.x, z - SPOT.z) < r;
