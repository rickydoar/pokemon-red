// Save flags and the guard src/state.js calls whenever an item count changes. No imports.

export const FLAGS = {
  met: 'mno_met',         // heard the old man's story
  spotted: 'mno_spotted', // noticed the disturbance off Cinnabar
  faced: 'mno_faced',     // heard that it can come back
  beaten: 'mno_beaten',   // defeated or caught, until the old man brings it back
  wins: 'mno_wins',       // how many times it has been beaten or caught
  owed: 'mno_owed',       // rewards not yet claimed
  item: 'mno_item',       // id of the first infinite item
  more: 'mno_more',       // ids of the ones chosen after it
};

/** Every stored infinite item id, oldest first. */
export function stored(flags) {
  const first = flags?.[FLAGS.item], more = flags?.[FLAGS.more];
  return [...(typeof first === 'string' && first ? [first] : []), ...(Array.isArray(more) ? more : [])];
}

/** True when `id` is an infinite item, whose count never moves. */
export function frozen(S, id) {
  const f = S.flags;
  if (!id || !f || !(S.bag[id] > 0)) return false;
  return f[FLAGS.item] === id || (Array.isArray(f[FLAGS.more]) && f[FLAGS.more].includes(id));
}
