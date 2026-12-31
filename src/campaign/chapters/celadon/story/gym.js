import { AT } from '../layout/gym.js';

const A = 'cel_gym';

export default function story(api) {
  const { say, flag } = api;
  api.talker(A, 'cel_guide', 'Gym Guide', 'guide', AT.guide, () => (flag('erika')
    ? 'The Rainbow Badge! You pruned this garden like a pro, {name}.'
    : ['Hey, champ in the making! Welcome to Erika\'s glasshouse.', 'The hedge maze winds all the way around. At its heart a little tree blocks the path to Erika. Cut it down.',
      'Her Grass types fear Fire, Flying, Ice and Psychic moves. Watch out for sleep powder!']));
  for (const [i, k] of ['statueL', 'statueR'].entries()) api.spot(A, 'cel_statue' + i, 'Read plaque', AT[k], () => say('', flag('erika') ? 'CELADON GYM. Leader: Erika. Winning trainers: {rival}, {name}.' : 'CELADON GYM. Leader: Erika. Winning trainers: {rival}.'));

  const t = (id, name, look, at, team, pre, post, after, o = {}) => api.trainer(A, id, name, look, at, team, pre, post, after, { turn: false, ...o });
  t('cel_g1', 'Lass Ivy', 'lass', AT.t1, [['weepinbell', 23], ['gloom', 23]],
    'Halt! Only true admirers of flowers may pass.', 'Oh no, my poor petals…', 'The maze is longer than it looks. Erika designed it during a nap.');
  t('cel_g2', 'Beauty Dahlia', 'beauty', AT.t2, [['exeggcute', 24], ['tangela', 24]],
    'Lost, are we? Allow me to show you the way out.', 'How rude. And how well played.', 'This corner is a shortcut for those who know. Now you know.');
  t('cel_g3', 'Picnicker Fern', 'camper2', AT.t3, [['ivysaur', 24], ['parasect', 24]],
    'I was pressing flowers. Now I\'ll press my advantage!', 'Pressed flat myself…', 'I packed extra snacks for everyone. I think I need them more than you do.');
  t('cel_g4', 'Cooltrainer Briar', 'acetrainer', AT.t4, [['weepinbell', 25], ['gloom', 25], ['tangela', 25]],
    'Beyond that sapling waits our lady. Show me you deserve an audience.', 'Your strength is in full bloom.', 'Erika may seem drowsy. Do not be fooled.', { must: 4, smart: 0.6 });

  api.mon(A, 'cel_oddish', 'oddish', AT.oddish, { label: 'Greet Oddish', talk: async () => { api.cry(api.DEX.oddish.no); await say('', 'Oddish has planted itself in a sunbeam and refuses to budge.'); } });

  api.leader({
    area: A, id: 'erika', name: 'Erika', at: AT.erika, biome: 'garden', badge: 'rainbow', tm: 'tm_gigadrain', smart: 0.65,
    team: [
      ['victreebel', 28, ['razorleaf', 'poisonjab', 'sleeppowder', 'acid']],
      ['tangela', 26, ['megadrain', 'vinewhip', 'stunspore', 'ancientpower']],
      ['vileplume', 29, ['gigadrain', 'petaldance', 'acid', 'stunspore']],
    ],
    intro: ['…Mm? Oh! Forgive me. The afternoon sun through the glass is so gentle that I drifted off.',
      'I am Erika. I arrange flowers, and I raise Pokémon of the grass.',
      'You came all this way through my maze. It would be impolite to send you home without a proper match.'],
    win: ['My, what vigour. I concede.', 'Please accept the Rainbow Badge. May your journey be as colourful as this garden.',
      'Take this as well. Giga Drain borrows strength from your opponent and returns it to you.'],
    after: 'The flowers lean toward you now. They remember a worthy challenger.',
    then: async () => {
      api.event('badge');
      if (!flag('scope')) await say('Erika', 'One more thing. Rough people in black have been seen around the Game Corner. Do be careful, {name}.');
    },
  });
}
