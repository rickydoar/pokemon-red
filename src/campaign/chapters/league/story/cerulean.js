import { CERULEAN } from '../layout/cerulean.js';
import { stage, mon } from './kit.js';
import { legend, legendCaught } from '../../../legends/index.js';

const A = 'ceruleancave', P = CERULEAN.spots;

export function install(api) {
  const { say, flag, mark } = api, K = stage(api);

  api.npc(A, 'lg_researcher', 'Dr. Imre', 'researcher', P.researcher, { talk: async () => {
    if (flag('lg_mewtwo')) return say('Dr. Imre', legendCaught('mewtwo') ? 'The readings have gone flat. You actually caught it? Extraordinary.'
      : 'The readings have gone flat. Whatever lived down here has left for good. I suppose some questions stay unanswered.');
    await say('Dr. Imre', 'Champion! Thank goodness. My instruments have been screaming for weeks.',
      'Something born in the Cinnabar lab fled into these tunnels. The notes called it Mewtwo.',
      'The way on from here twists like a knot. Head west first, then follow the faint glow in the crystals.');
    if (!flag('lg_imre')) { mark('lg_imre'); await say('Dr. Imre', 'Take these. You will want every ball you can carry.'); await api.item('ultraball', 10); }
  } });

  api.spot(A, 'lg_notes', 'Read notes', P.notes, () => say('', 'A torn page from a field journal.', '"It spoke without a sound. It asked me who it was. When I had no answer, the walls began to crack."'));
  api.spot(A, 'lg_relic', 'Examine wreckage', P.relic, () => say('', 'Twisted restraints of heavy steel, stamped with the Cinnabar lab seal. They were broken from the inside.'));

  const o = { biome: 'cave', sight: 6, smart: 0.75 };
  K.trainer(A, 'lg_c1', 'Psychic Sable', 'psychic', P.t1, [mon('mrmime', 62), mon('hypno', 62), mon('alakazam', 64, 'psychic shadowball aurasphere recover')],
    'I foresaw a Champion walking these halls. I did not foresee losing.', 'The future is… blurry today.', 'The presence below is lonely. I can feel it even here.', o);
  K.trainer(A, 'lg_c2', 'Ace Trainer Orion', 'cooltrainer', P.t2, [mon('snorlax', 63), mon('lapras', 63), mon('arcanine', 64), mon('gengar', 64)],
    'Only former finalists train down here. Show me that title wasn\'t a fluke.', 'Not a fluke. Definitely not a fluke.', 'Whatever sleeps ahead, I turned back before I saw it.', o);

  legend(api, {
    area: A, id: 'mewtwo', lv: 70, at: P.mewtwo, moves: 'psychic aurasphere shadowball icebeam', iv: 31, biome: 'psychic',
    wake: 'awaken', calm: 'calm', scale: 1.4, lift: 0.4, once: true, place: ['lg_ccsanctum', 'Only silence remains'],
    intro: ['The crystals fall silent. A pressure builds behind your eyes.', 'Mewtwo|So. The one they call Champion has come.', 'Mewtwo|Humans made me to be the strongest. Prove to me that strength means something more.'],
    farewell: {
      caught: ['For the first time, the voice in your mind is quiet.', 'Then, softly: "…Very well. Show me your world."'],
      beaten: ['Mewtwo|So this is defeat. Then my answer lies somewhere beyond this cave.', 'Mewtwo closes its eyes and vanishes in a shimmer of violet light. The sanctum is empty for good.'],
      fled: ['Mewtwo|You came all this way only to turn your back. I will not wait for another.', 'When you look again, Mewtwo is gone. Nothing stirs in the sanctum.'],
      lost: ['A voice reaches you one last time, faint and far away.', 'Mewtwo|I have learned all I can from this cave. Do not look for me there again.'],
    },
  });
}
