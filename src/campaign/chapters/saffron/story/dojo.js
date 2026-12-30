import { F, has } from '../layout/plan.js';
import { AT } from '../layout/dojo.js';
import { act } from './util.js';

// The Fighting Dojo and its choice of prize.

const PRIZES = {
  hitmonlee: { at: AT.lee, other: 'hitmonchan', pitch: 'Hitmonlee, the kicking master. Its legs stretch like springs and its kicks land like falling timber.' },
  hitmonchan: { at: AT.chan, other: 'hitmonlee', pitch: 'Hitmonchan, the punching master. Its fists carry fire, ice and lightning, faster than the eye can follow.' },
};

export default function dojoStory(api) {
  const { say, ask, G } = api;
  api.trainer('dojo', 'saff_d1', 'Black Belt Kenji', 'blackbelt', AT.t1, [['machoke', 35], ['primeape', 36]], 'Hiyah! Wipe your feet and raise your fists!', 'Hoo… hah… I yield.', 'We used to be the official Gym of Saffron. Then the lady next door read all our moves.', { sight: 4.5, turn: false, must: 5 });
  api.trainer('dojo', 'saff_d2', 'Black Belt Daichi', 'blackbelt2', AT.t2, [['primeape', 36], ['machoke', 36]], 'One thousand punches before breakfast! You will be number one thousand and one!', 'My fists have filed a complaint.', 'The master trained on a mountain where even the rocks did push-ups.', { sight: 4.5, turn: false, must: 5, heal: 1 });

  const choose = async (id) => {
    const P = PRIZES[id], name = api.DEX[id].name;
    if (has(F.prize)) return say('', `${name} bows and returns to its training.`);
    api.cry(api.DEX[id].no);
    if (!has(F.master)) return say('', `${P.pitch}`, 'Karate Master|Hands off! Those two go only to someone who can beat me.');
    await say('Karate Master', P.pitch);
    if (!await ask('Karate Master', `Will you take ${name}? You may choose only one.`)) return;
    api.mark(F.prize, id);
    await api.giveMon(id, 35);
    await say('Karate Master', `A fine choice! Train hard together, and come back to show me how strong ${name} has grown.`);
  };
  for (const id in PRIZES) api.mon('dojo', 'saff_' + id, id, PRIZES[id].at, { when: () => G.S.flags[F.prize] !== id, talk: () => choose(id) });

  api.boss({
    area: 'dojo', id: 'saff_master', flag: F.master, name: 'Karate Master', title: 'Karate Master', look: 'blackbelt', at: AT.master, biome: 'dojo', must: 4, heal: true,
    team: [['machoke', 36, ['crosschop', 'rockslide', 'earthquake', 'strength']], ['primeape', 37, ['crosschop', 'rockslide', 'earthquake', 'bodyslam']], ['machamp', 38, ['crosschop', 'rockslide', 'earthquake', 'firepunch']]],
    intro: ['Grr-hah! So you made it past my students!', 'I am the Karate Master of this dojo. Psychic tricks may have stolen our title, but nobody takes our spirit!', 'Face me!'],
    win: ['Hwaaargh! Defeated fair and square!', 'You have earned one of my two finest pupils. Choose the one whose spirit matches yours.'],
    after: 'Discipline every morning, noodles every evening. That is the secret.',
    then: async () => { act(api, 'saff_master', 'bow'); await say('Karate Master', 'Step forward and meet them. Hitmonlee on the left, Hitmonchan on the right.'); },
  });
}
