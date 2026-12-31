// Plays the MissingNo. encounter through the story scripts in Node, for campaign-dex.mjs,
// whose sweep never visits the old man in the first chapter's overworld.
// Returns the species that can be caught this way.
import { FLAGS, OLDMAN, SPOT } from '../../src/missingno/rules.js';

export async function missingnoSources(story, report) {
  const { G, newState } = await import('../../src/state.js');
  const man = story.NPCS.find((n) => n.id === OLDMAN.id), mon = story.NPCS.find((n) => n.id === SPOT.id);
  if (!man || !mon) { report(false, 'missingno: old man or encounter missing'); return []; }
  const keep = { S: G.S, fight: G.fight, autoDialog: G.autoDialog, npcs: G.npcs };
  const out = [];
  try {
    G.S = newState(); G.S.flags.dex = 1; G.autoDialog = true; G.npcs = [];
    G.fight = async (o) => { out.push(o.foes[0].id); return 'caught'; };
    if (mon.when()) report(false, 'missingno appears before the old man is met');
    await man.talk();
    if (!G.S.flags[FLAGS.met] || !mon.when()) report(false, 'missingno: talking to the old man does not reveal it');
    else await mon.talk();
  } catch (e) { report(false, 'missingno: ' + e.message); } finally { Object.assign(G, keep); }
  return out;
}
