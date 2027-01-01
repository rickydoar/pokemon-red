import { F } from '../../layout/flags.js';
import { has, holds, dist, critter } from '../../story/common.js';
import { lightOffer, flashToast } from '../../story/tunnel.js';
import { B1, b1 } from './layout.js';

// Rock Tunnel B1F. Pure data and story, usable in Node.
const A = 'rocktunnel_b1';
export const areas = { [A]: b1 };

export function story(api) {
  const { say } = api, P = B1.spots;
  const { offer, greet } = lightOffer(api);

  api.onEnter(A, () => flashToast(api));

  // Travellers from Lavender Town meet the same choice of light here.
  const who = 'Hiker Bramble';
  const hello = greet('lav_fl_r_hiker', who, ['Hold on, traveller! The lower passage swallows light whole.', 'I keep a few spares for anyone crossing to Route 10.']);
  api.trigger(A, (p) => !has(F.asked) && !holds('hm_flash') && (dist(p, P.hiker) < 9 || dist(p, B1.out, 9)) && hello);
  api.npc(A, 'lav_fl_r_hiker', who, 'hiker4', P.hiker, { talk: async () => {
    if (holds('hm_flash')) return say(who, ['That light of yours reaches every corner down here. Almost every corner.', 'There\'s a narrow passage east of the bend that even my best lantern can\'t touch. Someone left a pack at the end of it.']);
    return offer(who);
  } });

  api.trainer(A, 'lav_fl_r_t1', 'Hiker Flint', 'hiker', P.trainer, [['geodude', 23], ['machop', 24]],
    'These old diggings are mine! Well, they\'re a mine. Either way, let\'s battle!',
    'Dug my own hole there.',
    'The miners left their carts down here and never came back for them. I\'m keeping them company.', { sight: 5.5, turn: false });

  api.pickup(A, 'lav_fl_r_supply', P.supply, 'superpotion', 2);

  api.pickup(A, 'lav_fl_r_cache', P.reward, 'rarecandy', 2);

  api.spot(A, 'lav_fl_r_cart', 'Inspect cart', P.cart, () => say('', 'An ore cart, still half full. Someone chalked "BACK AFTER LUNCH" on its side. The chalk has nearly worn away.'), { r: 3 });
  api.spot(A, 'lav_fl_r_cairn', 'Read marker', P.cairn, () => say('', 'A plank wedged into a cairn reads: "East passage. No lichen, no lamps. Bring a proper light."'), { r: 2.6 });

  critter(api, A, 'lav_fl_r_paras', 'paras', P.paras, 'A Paras is tending the glowing mushrooms. It seems proud of them.');
}
