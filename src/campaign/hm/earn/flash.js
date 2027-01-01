import { G } from '../../../state.js';
import { DEX } from '../../../data.js';
import { AREA_INFO } from '../../world.js';
import { HMS, has, owns, flagOf } from '../common.js';
import { lacking, remedy, pupil } from '../known.js';
import { MEADOW, GATEHOUSE, TREE, SPOTS } from './layout.js';

// Flash comes only from Oak's aide in the Route 2 gatehouse, and only to a trainer who has
// registered enough species. Safe in Node.

export const NEED = 10;
export const GIVEN = 'verm_flash';
const MET = 'verm_r2aide';
const K = "Oak's Aide", E = Math.PI / 2;

/** How many different species the Pokédex holds as caught. */
export const registered = (S = G.S) => Object.keys(S?.dex || {}).filter((id) => S.dex[id] >= 2 && DEX[id]).length;

const goal = (t, area, [x, z], side) => ({ t, area, x, z, side });
const tally = () => `${Math.min(registered(), NEED)}/${NEED}`;

/** Where to go next on the way to Flash. */
export function flashGoal() {
  const here = G.area?.id || G.S?.area, n = registered();
  if (has(MET) && n < NEED) return goal(`Register ${NEED} species for Oak's aide (${tally()})`, MEADOW, SPOTS.grass, 'Catch new kinds of Pokémon in the tall grass of Route 2 East');
  const t = "Get Flash from Oak's aide on Route 2 East";
  if (here === GATEHOUSE) return goal(t, GATEHOUSE, SPOTS.aide, `He asks for ${NEED} registered species (${tally()})`);
  if (here === MEADOW) return goal(t, GATEHOUSE, SPOTS.aide, has('b_' + TREE) ? 'The gatehouse stands at the north end of the path' : 'Cut the small tree north of the meadow to reach the gatehouse');
  if (here === 'diglett') return goal(t, GATEHOUSE, SPOTS.aide, 'Take the side stair south of the camp at the west end of the cave');
  return goal(t, GATEHOUSE, SPOTS.aide, "Go through Diglett's Cave, east of Vermilion on Route 11");
}

/** The objective for the crossing of Rock Tunnel while Flash is still missing. */
export function tunnelGoal(o) {
  if (!o || !G.S || owns('flash') || has(flagOf('tunnelseal')) || has('lavender')) return o;
  const here = G.area?.id || G.S?.area || '';
  // a save already beyond the tunnel carries on
  if (here === 'k_lavender' || here === 'rocktunnel_b1' || ['fuchsia', 'saffron', 'cinnabar'].includes(AREA_INFO[here]?.chapter)) return o;
  const g = flashGoal();
  const cut = here === MEADOW && g.area === GATEHOUSE && !has('b_' + TREE) && lacking('cut', MEADOW);
  return cut ? { ...g, side: `${g.side} · ${cut}` } : g;
}

export function flashStory(api) {
  const { say } = api;

  api.npc(GATEHOUSE, 'verm_aide', K, 'aide', [...SPOTS.aide, 0], { r: 3.2, talk: async () => {
    if (owns('flash')) return say(K, has('lavender') ? 'I hope Flash lit your way through Rock Tunnel!' : 'Flash will serve you well in Rock Tunnel, east of Cerulean City.');
    const n = registered();
    api.live('verm_aide')?.h?.play?.('wave');
    if (!has(MET)) {
      api.setFlag(MET); G.dirty = true;
      await say(K, "Oh! You must be {name}. I'm one of Professor Oak's aides.", `The Professor left a reward with me for any trainer who registers ${NEED} different species in their Pokédex.`);
    }
    if (n < NEED) {
      const left = NEED - n;
      await say(K, `Let me see your Pokédex... Only ${n} species registered. You need ${left} more.`, 'Seeing a Pokémon is not enough. Catch each kind, and the reward is yours. The meadow outside is full of them.');
      return;
    }
    await say(K, `Let me see your Pokédex... ${n} species registered! Splendid work. This is yours.`);
    api.sfx('surge'); G.warpFlash?.('#fff4d8');
    await api.item(HMS.flash.item);
    api.mark(GIVEN);
    await say(K, "That's Flash. Teach it to one of your Pokémon from your bag, and that Pokémon can light up even the darkest cave.",
      lacking('flash', MEADOW) && !pupil('flash') ? remedy('flash', MEADOW) : '',
      has('lavender') ? '' : "You'll want it for Rock Tunnel on the way to Lavender Town.");
  } });

  api.talker(GATEHOUSE, 'verm_r2clerk', 'Gatekeeper Bram', 'guard', [...SPOTS.clerk, E], () => (owns('flash')
    ? 'Off to Rock Tunnel? The road east of Cerulean leads straight there.'
    : [`${registered()} kinds in your Pokédex, eh? The aide over there only hands out his prize at ${NEED}.`, 'Oddish, Paras, Meowth... the grass out front is a fine place to fill a few pages.']));
  api.mon(GATEHOUSE, 'verm_r2pet', 'pikachu', [...SPOTS.pet, -0.6], { talk: async () => { api.cry(DEX.pikachu.no); await say('', "The aide's Pikachu sparks its cheeks and the whole room brightens for a moment."); } });

  api.sign(MEADOW, 'verm_r2sign', SPOTS.sign, 'ROUTE 2 EAST', 'Route 2 East. North to the gatehouse. East, down into Diglett\'s Cave.', -1.2);
  api.talker(MEADOW, 'verm_r2kid', 'Youngster Tobin', 'kid3', [...SPOTS.kid, 1.4], () => (has('b_' + TREE)
    ? 'You cut that tree! Now I can finally visit the gatehouse.'
    : ['Professor Oak\'s aide works in the gatehouse up north, past that little tree.', 'I\'ve been trying to chew through it. Don\'t tell anyone.']));
  api.trainer(MEADOW, 'verm_r2t1', 'Picnicker Hollis', 'lass2', [...SPOTS.t1, -E], [['nidoran', 19], ['oddish', 20], ['meowth', 20]],
    'Filling your Pokédex too? Show me what you\'ve got!', 'Back to the drawing board.', 'The aide counts every kind you\'ve caught, even the ones resting in your PC.', { turn: false, sight: 6 });
}
