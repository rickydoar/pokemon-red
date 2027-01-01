import { ROUTE } from '../layout/route.js';
import { PLANT } from '../layout/plant.js';
import { F } from '../layout/flags.js';
import { has, holds, dist } from './common.js';
import { legendCaught } from '../../../legends/state.js';

const A = 'k_route9';

export function routeStory(api) {
  const { say, ask, trainer, talker, sign, spot } = api, P = ROUTE.spots;

  api.trigger(A, (p) => !has(F.mouth) && dist(p, P.goal) < 14 && (async () => api.mark(F.mouth)));

  sign(A, 'lav_sign9', P.sign9, 'ROUTE 9', 'Route 9. East to Route 10 and Rock Tunnel. Watch for falling rocks and ambitious hikers.', -0.5);
  sign(A, 'lav_sign10', P.sign10, 'ROUTE 10', 'Route 10. South to the Rock Tunnel Center. East, across the water, to the Power Plant. The bridge is out.', 2.6);
  spot(A, 'lav_signshore', 'Read sign', P.shoreSign, () => say('', '"Bridge closed by order of the Power Plant. The Power Plant is also closed." Someone has scratched underneath: "Then who keeps turning the lights on?"'), { r: 3 });

  talker(A, 'lav_guide', 'Ranger Oda', 'warden', P.guide, () => (has(F.lavender)
    ? 'Back through the canyon? The rocks missed you. I think. It\'s hard to tell with rocks.'
    : ['Heading for Lavender Town? Follow this canyon east, then turn south along the water.', 'Rock Tunnel is the only way through, and it is darker than the inside of a boot.', holds('hm_flash') ? 'Good thing you brought Flash.' : 'You\'ll need Flash. Professor Oak\'s aide keeps it in the gatehouse on Route 2 East, through Diglett\'s Cave.']));

  trainer(A, 'lav_t1', 'Camper Bram', 'camper', P.t_camper, [['machop', 22], ['voltorb', 22]],
    'I\'ve been camping out here for nine days. Please battle me. I\'ve run out of things to whittle.',
    'Well, that was worth nine days. Almost.',
    'My tent is held up by one stick and pure optimism.');
  trainer(A, 'lav_t2', 'Hiker Gus', 'hiker', P.t_hiker, [['geodude', 22], ['onix', 23]],
    'Hah! This canyon is my living room, and you didn\'t wipe your feet!',
    'Flattened in my own living room!',
    'Mind the loose gravel. I put some of it there myself, for atmosphere.', { must: 9 });
  trainer(A, 'lav_t3', 'Bird Keeper Wren', 'birdkeeper', P.t_bird, [['spearow', 21], ['pidgeotto', 22], ['fearow', 23]],
    'The updrafts in this canyon are perfect. So is my aim!',
    'Grounded. How embarrassing for a bird person.',
    'On clear evenings you can see the tip of Pokémon Tower from the lookout to the north.');
  trainer(A, 'lav_t4', 'Super Nerd Felix', 'nerd', P.t_nerd, [['magnemite', 22], ['grimer', 22], ['koffing', 23]],
    'Shh! I\'m measuring the magnetic field of this campsite. Oh, you\'ve ruined it. Battle!',
    'My readings were off. So was my strategy.',
    'Every compass I own points at the old Power Plant. That can\'t be a coincidence.');
  trainer(A, 'lav_t5', 'Gambler Lou', 'gambler', P.t_gambler, [['voltorb', 23], ['growlithe', 24]],
    'Double or nothing, kid! I bet my last coin you can\'t beat me.',
    'Nothing it is, then.',
    'I\'d bet on the weather next, but the weather cheats.', { prize: 3000 });

  api.talker(A, 'lav_cook', 'Camp Cook Mabel', 'elle', P.camper, 'This stew has been simmering since sunrise. It needs another hour. It always needs another hour.');

  talker(A, 'lav_angler', 'Angler Pike', 'angler', P.angler, () => (holds('hm_surf')
    ? ['Got Surf? With a Pokémon that knows it, the old Power Plant is yours to poke around.', 'The Pokémon over there are a lot meaner than the ones on this bank. Stock up first.']
    : ['See that hulk across the water? The old Power Plant. Shut down years ago.', 'On stormy nights the whole island lights up gold. You\'d need a Pokémon that can Surf to get a closer look.']));

  talker(A, 'lav_engineer', 'Engineer Dot', 'engineer', P.engineer, () => (has(F.zapdos)
    ? 'The needles on my meter have gone quiet. ' + (legendCaught('zapdos') ? 'Whatever lived in that plant, I suspect it\'s travelling with you now.' : 'Whatever lived in that plant has moved on for good.')
    : ['I used to work the night shift at the Power Plant. We shut every generator down before we left.', 'My meter still jumps off the scale whenever I point it east. Something in there makes its own electricity.']));

  plantStory(api);
}

function plantStory(api) {
  const { say, spot } = api, P = PLANT.spots;

  spot(A, 'lav_notice', 'Read notice', P.notice, () => say('', '"DANGER: HIGH VOLTAGE. Staff must not feed the Voltorb. Staff must stop mistaking the Voltorb for lunch."'), { r: 3 });
  spot(A, 'lav_fl_p_yardcon', 'Inspect console', P.console, () => say('', has(F.zapdos)
    ? 'The yard console is dark. A last reading points toward the great door of the main hall.'
    : ['Every cable from this console runs north, under the great door of the main hall.', 'A note taped to the screen reads: "Main breaker is in the coil room, inside. Good luck."']), { r: 3 });
}
