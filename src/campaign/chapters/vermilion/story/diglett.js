import { AT } from '../layout/diglett.js';
import { fighters } from './util.js';

const A = 'diglett';

export default function story(api) {
  const { say } = api;
  const fight = fighters(api, A, { biome: 'cave', sight: 6 });

  api.talker(A, 'verm_digger', 'Digger Flint', 'hiker4', AT.digger, ['Every inch of this tunnel was dug by Diglett. Imagine the manpower! The molepower!', 'One of Professor Oak\'s aides keeps a camp near the far end. The side stair just south of it climbs up to his gatehouse on Route 2 East.']);

  fight('diga', 'Hiker Cobble', 'hiker', AT.t1, [['geodude', 21], ['diglett', 21], ['sandshrew', 22]],
    'Oho! A fellow tunneler! Let\'s make some noise!', 'Caved in!',
    'I felt a draft from the north wall further on. Probably nothing. Probably.');

  api.spot(A, 'verm_campnote', 'Read note', AT.aide, () => say('', 'A note on the survey table reads: "Gone up to the gatehouse on Route 2 East. Take the side stair just south of camp. Trainers with 10 species in their Pokédex, come and see me! —Oak\'s aide"'), { r: 3.2 });
}
