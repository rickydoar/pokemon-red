import { FUJI } from '../layout/fuji.js';
import { F } from '../layout/flags.js';
import { has, holds, hasScope, critter } from './common.js';
import { giveFlute } from './tower.js';

const A = 'fuji_house';

export function fujiStory(api) {
  const { say, talker } = api, P = FUJI.spots;

  api.npc(A, 'lav_fuji', 'Mr. Fuji', 'fuji', P.fuji, { when: () => has(F.flute), talk: async () => {
    if (!holds('pokeflute')) return giveFlute(api);
    await say('Mr. Fuji', has('snorlax') || has('b_fuch_lax_e') || has('b_fuch_lax_w')
      ? 'I hear the Poké Flute served you well. Music reaches places that force never can.'
      : 'Enormous Pokémon sleep across the road south of town and the road west of Celadon. The Poké Flute should rouse either one gently.');
  } });

  critter(api, A, 'lav_cubone', 'cubone', P.cubone, () => (has(F.flute)
    ? ['Cubone looks up at you and gives a small, brave cry.', 'For the first time in a long while, its eyes are dry.']
    : ['Cubone clutches its bone and stares toward the window, where the tower looms.', 'It lets out a thin, lonely cry for its mother.']), { mood: () => has(F.flute) });
  critter(api, A, 'lav_psyduck', 'psyduck', P.psyduck, 'Psyduck holds its head and stares at nothing in particular. It seems content with that.');
  critter(api, A, 'lav_nidoran', 'nidoran', P.nidoran, 'Nidoran sniffs your hand, decides you\'re acceptable, and goes back to its nap.');

  talker(A, 'lav_vol', 'Volunteer Ana', 'lass3', P.volunteer, () => {
    if (has(F.flute)) return 'Cubone ate a whole bowl this morning! Thank you for bringing Mr. Fuji home.';
    if (hasScope()) return 'Is that a Silph Scope? Then you can reach Mr. Fuji! Please hurry. He\'s at the very top of the tower.';
    return ['This is the Lavender Volunteer Pokémon House. We look after Pokémon with nowhere else to go.', 'That little Cubone lost its mother. She was protecting it from Team Rocket.', 'Mr. Fuji went to the tower to pray for her, and he hasn\'t come back.'];
  });
  talker(A, 'lav_vol2', 'Volunteer Ken', 'nerd2', P.helper, () => (has(F.flute)
    ? 'Mr. Fuji says the best way to honor the departed is to take good care of the living. So I\'m on sweeping duty.'
    : 'I tried to follow Mr. Fuji up the tower, but a ghost blocked the stairs. I couldn\'t even tell what it was.'));

  api.spot(A, 'lav_journal', 'Read journal', P.journal, () => say('', '"Psyduck: headache, as usual. Nidoran: bit the postman, improving. Cubone: cried at the moon again tonight. I must go to her."'), { r: 2.4 });
}
