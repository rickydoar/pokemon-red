// Save flags and the guard src/state.js calls whenever an item count changes. No imports.

export const FLAGS = {
  met: 'mno_met',         // heard the old man's story
  spotted: 'mno_spotted', // noticed the disturbance off Cinnabar
  faced: 'mno_faced',     // heard that it is one of a kind
  beaten: 'mno_beaten',   // defeated or caught MissingNo.
  item: 'mno_item',       // id of the infinite item
};

/** True when `id` is the infinite item, whose count never moves. */
export const frozen = (S, id) => !!id && S.flags?.[FLAGS.item] === id && S.bag[id] > 0;
