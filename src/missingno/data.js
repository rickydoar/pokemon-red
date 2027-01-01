// MissingNo.'s species entry and move pool. Imports nothing: data.js and compat.js call in.

export const MISSINGNO = 'missingno';
export const isMissingno = (id) => id === MISSINGNO;

// The original's Water Gun and Sky Attack, padded with scrambled odds and ends.
const LEARN = '1:watergun 1:gust 1:tackle 6:supersonic 10:swift 14:waterpulse 18:harden 22:psybeam 26:confuseray '
  + '30:ancientpower 34:airslash 38:triattack 42:surf 46:recover 50:hurricane 56:hydropump 62:hyperbeam';
const MORE = 'quickattack headbutt bodyslam leer screech bubble aquajet waterfall twister thunderwave thunderbolt '
  + 'icebeam shadowball flashcannon darkpulse agility amnesia nastyplot toxic takedown';

const learn = () => LEARN.split(' ').map((s) => { const [l, m] = s.split(':'); return [+l, m]; });

export function addMissingno(DEX) {
  DEX[MISSINGNO] = {
    id: MISSINGNO, no: 0, name: 'MissingNo.', types: ['normal', 'flying'],
    base: [90, 100, 85, 100, 75, 60], cr: 45, exp: 220, evo: null, learn: learn(),
    dex: 'No record of this Pokémon exists. Researchers who study it for too long report that their supplies have quietly multiplied.',
  };
}

export function addMissingnoCompat(POOL) {
  POOL[MISSINGNO] = new Set([...learn().map(([, m]) => m), ...MORE.split(' ')]);
}

/** Species counted in the Pokédex total. MissingNo. joins only once it has been met. */
export const dexTotal = (DEX, seen) => Object.keys(DEX).length - (DEX[MISSINGNO] && !seen?.[MISSINGNO] ? 1 : 0);
