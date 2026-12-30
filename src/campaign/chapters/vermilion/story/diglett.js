import { AT } from '../layout/diglett.js';
import { act, fighters } from './util.js';

const A = 'diglett';

export default function story(api) {
  const { say, flag, G } = api;
  const fight = fighters(api, A, { biome: 'cave', sight: 6 });

  api.talker(A, 'verm_digger', 'Digger Flint', 'hiker4', AT.digger, ['Every inch of this tunnel was dug by Diglett. Imagine the manpower! The molepower!', 'One of Professor Oak\'s aides set up camp near the far end.']);

  fight('diga', 'Hiker Cobble', 'hiker', AT.t1, [['geodude', 21], ['diglett', 21], ['sandshrew', 22]],
    'Oho! A fellow tunneler! Let\'s make some noise!', 'Caved in!',
    'I felt a draft from the north wall further on. Probably nothing. Probably.');

  const K = "Oak's Aide";
  api.npc(A, 'verm_aide', K, 'aide', AT.aide, { r: 3.2, talk: async () => {
    if (api.count('hm_flash')) return say(K, flag('surge')
      ? flag('lavender') ? 'I hope Flash lit your way through Rock Tunnel!' : 'The way out to Route 2 is clear. Flash will serve you well in Rock Tunnel, east of Cerulean.'
      : 'The crew says this exit will open once Lt. Surge signs off on the inspection. Beat him and it\'s a shortcut to Route 2!');
    act(api, 'verm_aide', 'wave');
    const seen = Object.values(G.S.dex).filter((v) => v >= 2).length;
    await say(K, `Oh! You must be {name}. I'm one of Professor Oak's aides.`, `He asked me to pass this along. ${seen} kinds of Pokémon caught so far? He'll be delighted.`);
    api.event('flash'); G.warpFlash('#ffffff'); api.sfx('surge'); await api.wait(0.5);
    await api.item('hm_flash');
    api.mark('verm_flash');
    await say(K, 'That\'s Flash. Keep it in your bag and your team can light up even the darkest cave.', 'You\'ll want it for Rock Tunnel on the way to Lavender Town.');
  } });
}
