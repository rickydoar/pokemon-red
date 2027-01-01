import { NEW_TYPES, TYPE_EDGES, NEW_MOVES } from './moves.js';
import { NEW_SPECIES, OLDER, BRANCHES } from './species.js';
import { NEW_ITEMS, NEW_BADGES } from './items.js';
import { addHMCompat } from './hm-compat.js';

// Folds the later campaign's data into the tables in src/data.js and src/compat.js.
const words = (s) => s.split(' ').filter(Boolean);
const parse = (s) => words(s).map((w) => { const [l, m] = w.split(':'); return [+l, m]; });
const own = (s) => parse(s.replace(/^!/, ''));

export function addTypes(TYPES) {
  for (const [t, [c, e]] of Object.entries(NEW_TYPES)) { TYPES[t] ||= [c, {}]; Object.assign(TYPES[t][1], e); }
  for (const [t, e] of Object.entries(TYPE_EDGES)) Object.assign(TYPES[t][1], e);
}

export function addMoves(MOVES) {
  for (const [id, name, type, cat, pow, acc, pp, fx, x] of NEW_MOVES) MOVES[id] ||= { id, name, type, cat, pow, acc, pp, fx, ...x };
}

const merge = (base, more) => [...base.filter(([, m]) => !more.some(([, n]) => n === m)), ...more].sort((a, b) => a[0] - b[0]);

export function addSpecies(DEX, MOVES) {
  const old = new Set(Object.keys(DEX)), later = {};
  for (const [id, [evo, learn]] of Object.entries(OLDER)) {
    if (evo) DEX[id].evo = evo;
    DEX[id].learn = merge(DEX[id].learn, parse(learn));
    later[id] = parse(learn);
  }
  // Later moves added to an older species pass down to its older evolutions, as their compatibility does.
  for (const id of old) {
    const to = DEX[id].evo?.[1];
    if (!later[id]?.length || !old.has(to)) continue;
    const more = later[id].filter(([, m]) => !DEX[to].learn.some(([, n]) => n === m));
    DEX[to].learn = merge(DEX[to].learn, more);
    later[to] = [...(later[to] || []), ...more];
  }
  for (const [id, no, name, types, base, cr, exp, from, learn, , evo, dex] of NEW_SPECIES) {
    const mine = own(learn);
    for (const [, m] of mine) if (!MOVES[m]) throw new Error('move ' + m);
    const inherited = from && !learn.startsWith('!') ? DEX[from].learn : [];
    DEX[id] = { id, no, name, types: types.split('/'), base, cr, exp, evo, dex, learn: merge(inherited, mine) };
    if (BRANCHES[id]) DEX[id].branches = BRANCHES[id];
  }
}

export function addItems(ITEMS) {
  for (const [id, it] of Object.entries(NEW_ITEMS)) ITEMS[id] ||= it;
  ITEMS.waterstone.desc = 'Evolves Staryu and Eevee.';
}
export const addBadges = (BADGES) => BADGES.push(...NEW_BADGES);

/** Extends the compatibility pools. Older species pass their additions down their lines. */
export function addCompat(POOL, TABLE) {
  const extra = {};
  for (const id of Object.keys(TABLE)) {
    const from = TABLE[id][0], o = OLDER[id];
    extra[id] = [...(extra[from] || []), ...(o ? [...words(o[2]), ...parse(o[1]).map((l) => l[1])] : [])];
    for (const m of extra[id]) POOL[id].add(m);
  }
  for (const [id, , , , , , , from, learn, more] of NEW_SPECIES) POOL[id] = new Set([...(POOL[from] || []), ...own(learn).map((l) => l[1]), ...words(more)]);
}

/** Grants the HM moves to their learners and down each evolution line. */
export function addHMs(POOL, TABLE) {
  const next = {};
  const link = (from, to) => { if (from) (next[from] ||= []).push(to); };
  for (const id in TABLE) link(TABLE[id][0], id);
  for (const [id, , , , , , , from] of NEW_SPECIES) link(from, id);
  addHMCompat(POOL, (id) => next[id] || []);
}

/** What `item` evolves this species into, or null. */
export function stoneEvo(d, item) {
  if (d.evo?.[0] === item) return d.evo[1];
  return d.branches?.find((b) => b[0] === item)?.[1] || null;
}
