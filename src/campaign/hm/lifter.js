import { G } from '../../state.js';
import { DEX, nameOf } from '../../data.js';
import { canLearn } from '../../compat.js';

// Who does the pushing when Strength is used. Safe in Node.

/** Lent by the Safari warden when none of the player's Pokémon can use Strength. */
export const LENT_LIFTER = 'machoke';

const knows = (m) => !!m.moves?.some((q) => q.id === 'strength');
const able = (m) => canLearn(m.id, 'strength');
const best = (list) => list.find(knows) || list.find(able) || null;

/**
 * { id, shiny, name, mon, from: 'party' | 'box' | 'lent' }.
 * A party member that knows Strength comes first, then one that can learn it; conscious ones before
 * fainted ones. After that a Pokémon from storage, and last a Machoke lent by the warden.
 */
export function lifter(S = G.S) {
  const party = (S?.party || []).filter((m) => DEX[m.id]), box = (S?.box || []).filter((m) => DEX[m.id]);
  const m = best(party.filter((q) => q.hp > 0)) || best(party);
  if (m) return { id: m.id, shiny: !!m.shiny, name: nameOf(m), mon: m, from: 'party' };
  const b = best(box);
  if (b) return { id: b.id, shiny: !!b.shiny, name: nameOf(b), mon: b, from: 'box' };
  return { id: LENT_LIFTER, shiny: false, name: DEX[LENT_LIFTER].name, mon: null, from: 'lent' };
}

/** What to tell the player when the helper comes from outside the party. */
export const lifterNote = (L) => (L.from === 'box' ? `The HM calls ${L.name} over from storage!` : L.from === 'lent' ? `The warden's ${L.name} answers the HM's call!` : '');
