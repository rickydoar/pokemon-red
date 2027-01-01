import { G } from '../../state.js';
import { nameOf } from '../../data.js';
import { has, owns } from './common.js';
import { userOf, canTake, storedFor, refusalFor, lacking, mayUse } from './known.js';

// Who does the pushing when Strength is used. Only a party member that knows Strength can. Safe in Node.

export const canLift = (id) => canTake(id, 'strength');

/** { id, shiny, name, mon } or null: a party member that knows Strength, conscious before fainted. */
export function lifter(S = G.S) {
  const m = userOf('strength', S);
  return m ? { id: m.id, shiny: !!m.shiny, name: nameOf(m), mon: m } : null;
}

/** A Pokémon in PC storage that knows Strength or could learn it, if there is one. */
export const stored = (S = G.S) => storedFor('strength', S);

export const TOO_HEAVY = 'This boulder requires Strength to move!';

/** Where the HM comes from, given how far the player has come. */
export function hmSource() {
  if (has('strength')) return 'The Safari warden in northeast Fuchsia City can give you another copy.';
  if (G.S?.bag.goldteeth || has('fuch_teeth') || has('surf')) return 'Bring the Gold Teeth back to the Safari warden in northeast Fuchsia City. He may know how.';
  return 'The Safari warden in northeast Fuchsia City knows Strength. He lost his Gold Teeth on the ridge in the northeast of the Safari Zone.';
}

/** What to tell a player who holds the HM but has nobody who knows Strength. */
export const noLifter = (area) => refusalFor('strength', area);

/** A short line for the objective while Strength cannot be used. */
export function missing(area) {
  if (!owns('strength')) return 'Get Strength from the Safari warden in northeast Fuchsia City';
  return lacking('strength', area);
}

/**
 * True when the player holds Strength and a party member knows it. Otherwise says what is missing.
 * Strength is never handed out here: only the Safari warden gives it.
 */
export async function canPush(api, { look = '', who = '' } = {}) {
  if (!owns('strength')) {
    if (who) await api.say(who, [look, `You would need Strength for this. ${hmSource()}`].filter(Boolean));
    else await api.say('', [look, TOO_HEAVY, hmSource()].filter(Boolean));
    return false;
  }
  return mayUse(api, 'strength', who);
}
