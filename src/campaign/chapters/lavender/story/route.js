import { ROUTE } from '../layout/route.js';
import { PLANT } from '../layout/plant.js';
import { F } from '../layout/flags.js';
import { has, holds, dist } from './common.js';

const A = 'k_route9';

export function routeStory(api) {
  const { say, ask, trainer, talker, sign, spot } = api, P = ROUTE.spots;

  api.trigger(A, (p) => !has(F.mouth) && dist(p, P.goal) < 14 && (async () => api.mark(F.mouth)));

  sign(A, 'lav_sign9', P.sign9, 'ROUTE 9', 'Route 9. East to Route 10 and Rock Tunnel. Watch for falling rocks and ambitious hikers.', -0.5);
  sign(A, 'lav_sign10', P.sign10, 'ROUTE 10', 'Route 10. South to the Rock Tunnel Center. East, across the water, to the Power Plant. The bridge is out.', 2.6);
  spot(A, 'lav_signshore', 'Read sign', P.shoreSign, () => say('', '"Bridge closed by order of the Power Plant. The Power Plant is also closed." Someone has scratched underneath: "Then who keeps turning the lights on?"'), { r: 3 });

  talker(A, 'lav_guide', 'Ranger Oda', 'warden', P.guide, () => (has(F.lavender)
    ? 'Back through the canyon? The rocks missed you. I think. It\'s hard to tell with rocks.'
    : ['Heading for Lavender Town? Follow this canyon east, then turn south along the water.', 'Rock Tunnel is the only way through, and it is darker than the inside of a boot. A hiker camps just inside the entrance. He\'ll sort you out with a light.']));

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
    'I\'d bet on the weather next, but the weather cheats.', { heal: 1, prize: 3000 });

  api.npc(A, 'lav_cook', 'Camp Cook Mabel', 'elle', P.camper, { talk: async () => {
    await say('Camp Cook Mabel', 'Sit a moment. Nobody passes my fire hungry, and that goes for Pokémon too.');
    api.heal(); await say('', 'Your team shares a pot of camp stew and feels refreshed!');
  } });

  talker(A, 'lav_angler', 'Angler Pike', 'angler', P.angler, () => (holds('hm_surf')
    ? ['You can cross the water now? Then the old Power Plant is yours to poke around.', 'The Pokémon over there are a lot meaner than the ones on this bank. Stock up first.']
    : ['See that hulk across the water? The old Power Plant. Shut down years ago.', 'On stormy nights the whole island lights up gold. You\'d need a Pokémon that can Surf to get a closer look.']));

  talker(A, 'lav_engineer', 'Engineer Dot', 'engineer', P.engineer, () => (has(F.zapdos)
    ? 'The needles on my meter have gone quiet. Whatever lived in that plant, I suspect it\'s travelling with you now.'
    : ['I used to work the night shift at the Power Plant. We shut every generator down before we left.', 'My meter still jumps off the scale whenever I point it east. Something in there makes its own electricity.']));

  plantStory(api);
}

function plantStory(api) {
  const { say, ask, spot } = api, P = PLANT.spots;

  spot(A, 'lav_notice', 'Read notice', P.notice, () => say('', '"DANGER: HIGH VOLTAGE. Staff must not feed the Voltorb. Staff must stop mistaking the Voltorb for lunch."'), { r: 3 });
  spot(A, 'lav_console', 'Inspect console', P.console, () => say('', has(F.zapdos)
    ? 'The dials rest at zero. For the first time in years, the plant is truly asleep.'
    : ['The main breaker is switched off and rusted solid, yet every dial is pinned at maximum.', 'The logbook\'s last entry reads: "Golden feathers in turbine three. I\'m going home."']), { r: 3 });

  // Voltorb and Electrode disguised as items
  const trap = (id, sp, lv) => api.npc(A, id, 'Item', null, P[id.slice(4)], {
    prop: 'item', item: 'pokeball', r: 2.4, when: () => !has(id),
    talk: async () => {
      api.sfx('electric'); api.cry(api.DEX[sp].no);
      await say('', `That's no item! It's a ${api.DEX[sp].name}!`);
      const r = await api.wild(sp, lv, { biome: 'electric' });
      if (r === true || r === 'caught') api.mark(id);
    },
  });
  trap('lav_voltorb1', 'voltorb', 38);
  trap('lav_voltorb2', 'voltorb', 38);
  trap('lav_electrode', 'electrode', 41);

  api.mon(A, 'lav_raichu', 'raichu', P.raichu, { when: () => !has('lav_raichu'), talk: async () => {
    api.cry(api.DEX.raichu.no);
    if (!await ask('', 'A Raichu is curled up on a warm cable, soaking in the current. Disturb it?')) return;
    const r = await api.wild('raichu', 42, { biome: 'electric' });
    if (r === true || r === 'caught') api.mark('lav_raichu');
  } });

  // A knocked-out Zapdos returns on a later visit.
  let away = false;
  api.onEnter(A, () => { if (away) { away = false; api.G.refreshNpcs(); } });
  api.mon(A, 'lav_zapdos', 'zapdos', P.zapdos, {
    scale: 1.6, r: 4.5, solid: 1.2, when: () => !has(F.zapdos) && !away,
    talk: async () => {
      api.event('zapdos'); api.sfx('electric'); api.G.warpFlash('#fff2a0'); api.cry(api.DEX.zapdos.no);
      await say('', 'The air snaps and hums. Every hair on your arms stands on end.');
      if (!await ask('', 'Zapdos spreads its crackling wings. Face the storm?')) return;
      const r = await api.wild('zapdos', 50, { biome: 'electric', opts: { music: 'boss' }, mon: { iv: 28, moves: ['thunderbolt', 'drillpeck', 'thunderwave', 'agility'] } });
      if (r === 'caught') { api.event('zapdos_gone'); api.mark(F.zapdos); await say('', 'The hum of the Power Plant fades to silence. The storm travels with you now.'); }
      else if (r === true) { away = true; api.event('zapdos_gone'); api.G.refreshNpcs(); await say('', 'Zapdos bursts into the sky in a flash of lightning. You have a feeling it will be back once you leave and return.'); }
    },
  });
}
