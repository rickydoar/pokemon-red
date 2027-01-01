import { TUNNEL } from '../layout/tunnel.js';
import { F, tunnelLight } from '../layout/flags.js';
import { has, holds, dist } from './common.js';

const A = 'rocktunnel';

let told = false;
/** Greets holders of Flash once a session, on whichever floor they enter. */
export function flashToast(api) {
  if (holds('hm_flash') && !told) { told = true; api.toast('Flash lights up Rock Tunnel!'); }
}

/** The light a hiker offers on either floor: offer(who) and greet(id, who, intro). */
export function lightOffer(api) {
  const { say, G } = api;

  const shine = async (line) => {
    api.event('light', tunnelLight()); api.sfx('buff'); G.warpFlash('#fff4d8');
    await api.wait(0.5); await say('', line);
  };

  const offer = async (who) => {
    api.setFlag(F.asked);
    if (holds('hm_flash')) return say(who, 'With Flash lighting the way, this old tunnel might as well have windows. Enjoy the walk!');
    const opts = [{ label: 'Take HM Flash', value: 'flash' }];
    if (!has(F.lantern)) opts.push({ label: 'Borrow a lantern', value: 'lantern' });
    opts.push({ label: has(F.lantern) ? 'Keep the lantern' : 'Brave the dark', value: 'no' });
    const pick = api.auto ? 'flash' : await api.choose(who, has(F.lantern) ? 'Changed your mind about Flash? It lights the whole cave at once.' : 'How do you want to light your way?', opts, { back: 'no' });
    if (pick === 'flash') {
      await say(who, 'Good choice. Teach Flash to one of your Pokémon from your bag, and it can light up any cave.');
      await api.item('hm_flash'); G.dirty = true;
      await shine('A brilliant light floods Rock Tunnel!');
    } else if (pick === 'lantern') {
      await say(who, 'Old-fashioned. I respect that. Bring it back whenever. Or don\'t. I have eleven.');
      api.mark(F.lantern);
      await shine('The lantern throws a warm circle of light around you.');
    } else if (!has(F.lantern)) await say(who, 'Brave! Or forgetful. Follow the glinting lichen and you\'ll find your way. Come back if the dark gets old.');
    else await say(who, 'Suit yourself. That lantern has plenty of oil left.');
  };

  const greet = (id, who, intro) => async () => {
    const n = api.live(id); if (n) n.yaw = Math.atan2(G.player.x - n.x, G.player.z - n.z);
    api.sfx('alert');
    await say(who, intro);
    await offer(who);
  };
  return { offer, greet };
}

export function tunnelStory(api) {
  const { say, trainer, G } = api, P = TUNNEL.spots;
  const { offer, greet } = lightOffer(api);

  api.onEnter(A, () => {
    if (!has(F.mouth) && dist(G.player, TUNNEL.entrance) < 20) api.setFlag(F.mouth);
    flashToast(api);
  });

  const greetN = greet('lav_hiker', 'Hiker Moss', ['Hold it right there, friend! You\'re about to walk into the darkest hole in Kanto.', 'I keep spare lights for travellers. Nobody gets lost on my watch. Not twice, anyway.']);
  const greetS = greet('lav_hiker2', 'Hiker Fern', 'Whoa, you climbed all the way up from the lower passage in the dark? Need a light for the rest?');
  api.trigger(A, (p) => !has(F.asked) && !holds('hm_flash') && (dist(p, P.hiker) < 9 ? greetN : dist(p, P.hiker2) < 7 ? greetS : null));

  api.npc(A, 'lav_hiker', 'Hiker Moss', 'hiker2', P.hiker, { talk: () => offer('Hiker Moss') });
  api.npc(A, 'lav_hiker2', 'Hiker Fern', 'hiker3', P.hiker2, { talk: () => offer('Hiker Fern') });

  trainer(A, 'lav_t6', 'Hiker Cobb', 'hiker', P.t_hiker, [['machop', 23], ['geodude', 23], ['onix', 24]],
    'I heard footsteps! Footsteps mean a challenger!',
    'Oof. I need to sit on a rock about this.',
    'This tunnel twists like a dropped rope. Find the steps down to the lower passage and you\'ll come out in Lavender.', { must: 7 });
  trainer(A, 'lav_t7', 'Pokémaniac Ned', 'nerd2', P.t_nerd, [['slowpoke', 23], ['cubone', 24]],
    'Is that a rare Pokémon? Let me see! Let me SEE!',
    'My collection! My beautiful, mediocre collection!',
    'They say an enormous Onix sleeps behind a crack in the north-west wall. I\'d look, but I value my legs.');
  trainer(A, 'lav_t8', 'Picnicker Ivy', 'lass2', P.t_picnicker, [['meowth', 23], ['gloom', 24]],
    'A picnic in a cave seemed romantic this morning. Now I just want to battle someone.',
    'Even my sandwiches lost.',
    'I packed sandwiches for twelve. Next time I\'ll picnic somewhere with a sky.');
  trainer(A, 'lav_t9', 'Black Belt Rocco', 'blackbelt', P.t_blackbelt, [['mankey', 24], ['machop', 25]],
    'I train in the dark to sharpen my spirit! Hiyah!',
    'My spirit needs sharpening.',
    'The steps down are just ahead. Cross the lower passage and you\'ll reach Lavender, where it always seems to be dusk.', { must: 7 });

  api.npc(A, 'lav_lost', 'Lost Tourist', 'gentleman', P.lost, { talk: async () => {
    if (has('lav_tourist')) return say('Lost Tourist', 'I\'ll find my own way out. Eventually. These mushrooms are wonderful company.');
    await say('Lost Tourist', 'Oh, thank goodness, a person! I came in to admire one rock and that was Tuesday.', 'You\'ve given me the courage to try again. Please, take this for your trouble.');
    api.setFlag('lav_tourist'); await api.item('revive', 2); api.mark('lav_tourist');
  } });

  api.mon(A, 'lav_onix', 'onix', P.onix, { r: 5, scale: 1.4, solid: 1.5, when: () => !has('lav_onix'), talk: async () => {
    api.cry(api.DEX.onix.no); api.sfx('rock');
    if (!await api.ask('', 'The cavern wall shifts. A huge Onix uncoils from its den! Stand your ground?')) return;
    const r = await api.wild('onix', 28, { biome: 'cave', mon: { iv: 28 } });
    if (r === true || r === 'caught') api.mark('lav_onix');
  } });
}
