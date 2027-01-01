import { G } from '../../state.js';
import { DEX, nameOf } from '../../data.js';
import { canLearn } from '../../compat.js';
import { has, owns } from './common.js';

// Who does the pushing when Strength is used. Only a Pokémon travelling in the party can. Safe in Node.

const knows = (m) => !!m.moves?.some((q) => q.id === 'strength');
const able = (m) => canLearn(m.id, 'strength');
const best = (list) => list.find(knows) || list.find(able) || null;
const known = (list) => (list || []).filter((m) => DEX[m.id]);

export const canLift = (id) => !!DEX[id] && canLearn(id, 'strength');

/**
 * { id, shiny, name, mon } or null. A party member that knows Strength comes first, then one that
 * can learn it; conscious Pokémon before fainted ones.
 */
export function lifter(S = G.S) {
  const party = known(S?.party);
  const m = best(party.filter((q) => q.hp > 0)) || best(party);
  return m ? { id: m.id, shiny: !!m.shiny, name: nameOf(m), mon: m } : null;
}

/** A Pokémon in PC storage that could push, if there is one. */
export const stored = (S = G.S) => best(known(S?.box));

export const TOO_HEAVY = 'This boulder requires Strength to move!';

/** Where the HM comes from, given how far the player has come. */
export function hmSource() {
  if (has('strength')) return 'The Safari warden in northeast Fuchsia City can give you another copy.';
  if (G.S?.bag.goldteeth || has('fuch_teeth') || has('surf')) return 'Bring the Gold Teeth back to the Safari warden in northeast Fuchsia City. He may know how.';
  return 'The Safari warden in northeast Fuchsia City knows Strength. He lost his Gold Teeth on the ridge in the northeast of the Safari Zone.';
}

/** Where to catch a Pokémon that can push, near the given area. */
export function habitat(area = G.area?.id || '') {
  if (/^victoryroad/.test(area)) return { short: 'Catch a Machoke or Graveler here in Victory Road', long: 'Wild Machoke and Graveler live right here in Victory Road and are strong enough to push it.' };
  if (area === 'k_route23') return { short: 'Catch a Primeape on Route 23', long: 'Wild Primeape in the grass along Route 23 are strong enough to push it.' };
  return { short: 'Catch a Rhyhorn in the Safari Zone', long: 'Wild Rhyhorn in the tall grass of the Safari Zone, north of Fuchsia City, are strong enough to push it.' };
}

/** What to tell a player who holds the HM but has nobody to use it. */
export function noLifter(area) {
  const m = stored();
  return [
    'You have the Strength HM, but none of the Pokémon with you can use Strength.',
    m ? `${nameOf(m)} in your PC storage can. Take ${nameOf(m)} into your party at any Pokémon Center.` : `Bring a Pokémon that can learn Strength. ${habitat(area).long}`,
  ];
}

/** A short line for the objective while Strength cannot be used. */
export function missing(area) {
  if (!owns('strength')) return 'Get Strength from the Safari warden in northeast Fuchsia City';
  if (lifter()) return '';
  const m = stored();
  return m ? `Take ${nameOf(m)} from the PC to use Strength` : `${habitat(area).short} to use Strength`;
}

/**
 * True when the player holds Strength and has a Pokémon to use it. Otherwise says what is missing.
 * Strength is never handed out here: only the Safari warden gives it.
 */
export async function canPush(api, { look = '', who = '' } = {}) {
  if (!owns('strength')) {
    if (who) await api.say(who, [look, `You would need Strength for this. ${hmSource()}`].filter(Boolean));
    else await api.say('', [look, TOO_HEAVY, hmSource()].filter(Boolean));
    return false;
  }
  if (lifter()) return true;
  await api.say(who, noLifter(api.G.area?.id));
  return false;
}
