import { F, has, freed } from '../layout/plan.js';
import { AT } from '../layout/city.js';
import { act } from './util.js';

// Saffron City under Team Rocket, and after.

const A = 'k_saffron';
const held = () => !freed();

const GUARD = ['Beat it, kid. The Gym is closed by order of Team Rocket.', 'The boss says the lady inside gives him headaches. Nobody goes in while we run this town.'];

const ROCKETS = [
  ['rocket1', 'rocket2', 'This is a private skyscraper now. Private to us. Move along.'],
  ['rocket2', 'rocket', 'Nice fountain. I threw a coin in and wished for a promotion. Then I took the coin back.'],
  ['rocket3', 'rocket2', 'I\'m on patrol. Patrolling means standing here looking tough, right?'],
  ['rocket4', 'rocket', 'Who let you through the gate? Those guards would sell the city for a cup of tea.'],
  ['rocket5', 'rocket2', 'Market\'s closed. I confiscated all the dumplings. For evidence.'],
  ['rocket6', 'rocket', 'Keep walking. Actually, keep walking somewhere else.'],
];
const HIDING = [
  ['hide1', 'Nervous Clerk', 'gentleman', ['Please don\'t draw attention to me. They took over Silph Co. three days ago and locked our president on the top floor.', 'If you\'re really going in there, stock up at the Mart first.']],
  ['hide2', 'Worried Mother', 'granny', ['My son works in the Silph labs. He hasn\'t come home since those ruffians arrived.', 'You have the look of someone who doesn\'t scare easily. Please, help them.']],
  ['hide3', 'Groundskeeper', 'gardener', ['Even the Pokémon in the park are on edge. I keep raking the same leaves so the guards think I\'m busy.']],
];
const CROWD = [
  ['Office Worker', 'gentleman2', 'Fresh air! Sunlight! I had forgotten the sky came in this color.', 3],
  ['Shopper', 'beauty', 'Did you hear? Some young trainer threw Team Rocket out single-handed. …Wait. Was that you?'],
  ['Tourist', 'camper', 'I came all this way to see the golden towers. Worth every step.', 3],
  ['Student', 'kid3', 'When I grow up I\'m going to work at Silph Co. On a floor with fewer warp pads.'],
  ['Noodle Vendor', 'merchant', 'Hot noodles! First bowl\'s on the house for heroes. Second bowl is full price.'],
  ['Fruit Seller', 'gardener', 'Golden apples, sweet as a Saffron sunset! Get them before the Pidgey do.'],
  ['Busker', 'juggler', 'Three days locked indoors and I learned to juggle five balls. Watch this! …Four. Four balls.'],
  ['Granny Opal', 'granny', 'The market is loud again. I never thought I\'d miss the noise.'],
  ['Jogger', 'cooltrainer', 'Sabrina hasn\'t lost in years. People say she finishes your sentences before you think of them.'],
  ['Dojo Hopeful', 'blackbelt2', 'The Karate Master gives a Pokémon to anyone who beats him. I\'ve tried eleven times. My bruises have bruises.'],
  ['Courier', 'cyclist', 'Deliveries are moving again! Lavender by noon if the wind behaves.', 2],
  ['Sightseer', 'lass2', 'From up on the Silph roof you can see all the way to the sea. Or so my brother claims.', 3],
  ['Silph Engineer', 'engineer', 'We\'re renaming the boardroom after you. Kidding! Probably. There\'s a committee.'],
];
const PETS = [['growlithe', 'Growlithe wags so hard its whole body wiggles.'], ['meowth', 'Meowth is eyeing the coins in the noodle vendor\'s tip jar.'], ['pidgey', 'Pidgey pecks happily at the fallen ginkgo leaves.'], ['jigglypuff', 'Jigglypuff is warming up for a song. Best not to stay for the whole thing.']];

export default function cityStory(api) {
  const { say, mark } = api;

  // Lines spoken over a view of the skyline.
  const over = async (...lines) => {
    api.event('vista', api.G.player.x < -20 ? -1 : 1);
    try { await say('', ...lines); } finally { api.event('vista', 0); }
  };
  api.onEnter(A, () => {
    if (!freed() && !has(F.arrived)) return async () => {
      mark(F.arrived);
      await over('Saffron City should be buzzing. Instead the avenues are empty, and black banners hang from the golden towers.', 'Team Rocket has taken over. The Silph Co. skyscraper looms at the center of it all.');
    };
    if (freed() && !has(F.freed)) return async () => {
      mark(F.freed); api.event('freed'); api.sfx('level');
      api.banner('Saffron City', 'Free again');
      await say('', 'Word travels fast. Shutters fly open, music spills into the streets, and all of Saffron comes out to celebrate.');
    };
  });

  // occupation
  api.npc(A, 'saff_guard', 'Rocket Grunt', 'rocket', AT.gymGuard, { when: held, r: 3.2, talk: async () => { act(api, 'saff_guard', 'angry'); await say('Rocket Grunt', GUARD); } });
  api.gate('saff_gym', A, () => (held() ? () => say('Rocket Grunt', GUARD) : null));
  ROCKETS.forEach(([k, look, line], i) => api.talker(A, 'saff_' + k, 'Rocket Grunt', look, AT[k], line, { when: held, wander: i === 2 ? 3 : 0 }));
  for (const [k, name, look, lines] of HIDING) api.talker(A, 'saff_' + k, name, look, AT[k], lines, { when: held });
  api.grunt(A, 'saff_c1', AT.silphGrunt, [['raticate', 34], ['koffing', 34], ['golbat', 35]], 'Hold it! Silph Co. is closed for a hostile takeover. Emphasis on hostile.', 'Ugh. Go in, then. There are plenty more of us upstairs.', { when: held, must: 7, turn: false });
  api.grunt(A, 'saff_c2', AT.laneGrunt, [['machoke', 35], ['arbok', 35]], 'Lantern Lane is our supply route. No tourists!', 'I\'m telling the boss you were ten feet tall.', { when: held, look: 'rocket2', turn: false });

  // after liberation
  CROWD.forEach(([name, look, line, wander], i) => api.talker(A, 'saff_crowd' + i, name, look, AT.crowd[i], line, { when: freed, ...(wander ? { wander } : {}) }));
  PETS.forEach(([id, line], i) => api.mon(A, 'saff_pet' + i, id, AT.pets[i], { when: freed, talk: async () => { api.cry(api.DEX[id].no); await say('', line); } }));
  api.npc(A, 'saff_mimefan', 'Mimic Mara', 'lass4', AT.mime, { when: freed, talk: async () => {
    if (has(F.mime)) return say('Mimic Mara', '"How is Mr. Mime?" See, I knew you\'d ask that. I\'m working on my act.');
    await say('Mimic Mara', '"Hello! Are you the one who saved the city?" Ha! I was copying you. Well, copying what I hoped you\'d say.', 'My Mr. Mime wants to see the world, and I\'ve got stage fright just walking to the corner. Would you take it along?');
    if (!await api.ask('Mimic Mara', 'Take Mr. Mime with you?')) return say('Mimic Mara', '"Not right now." Called it.');
    mark(F.mime); await api.giveMon('mrmime', 32);
  } });

  // side quest: the courier's lost parcels
  const got = () => AT.parcels.filter((_, i) => has(F.parcel(i))).length;
  api.npc(A, 'saff_courier', 'Courier Pip', 'cyclist', AT.courier, { talk: async () => {
    if (has(F.questDone)) return say('Courier Pip', 'Every parcel delivered, and only slightly late. You\'re a lifesaver!');
    if (!has(F.quest)) {
      mark(F.quest);
      await say('Courier Pip', 'Oh no, oh no. A gang of Rockets tipped my cart and ran off with three parcels!', 'I saw them scatter. One went toward Copycat Row up the west side, one into Ginkgo Park, and one down the back alleys in the south-east.', 'Could you look for them? I have to guard what\'s left of the cart.');
      if (!got()) return;
    }
    if (got() < 3) return say('Courier Pip', `You've found ${got()} of 3 parcels. Try Copycat Row in the west, Ginkgo Park in the south-west, and the yard at the end of Lantern Lane.`);
    await say('Courier Pip', 'All three! Not even dented. Well, one is a little dented. That one was dented before.');
    mark(F.questDone);
    await say('Courier Pip', 'This one was addressed to "whoever helps out". I think that\'s you.');
    await api.item('maxrevive'); await api.item('ultraball', 5);
  } });
  AT.parcels.forEach((at, i) => api.spot(A, F.parcel(i), 'Pick up parcel', at, async () => {
    api.sfx('item'); mark(F.parcel(i)); api.event('parcel', i);
    await say('', `You found a lost parcel stamped "Saffron Express". (${got()}/3)`);
    if (!has(F.quest)) api.toast('Someone near the west gate may be missing this.');
  }, { when: () => !has(F.parcel(i)) }));

  const sign = (k, title, text) => api.sign(A, 'saff_' + k, AT[k].slice(0, 2), title, text, AT[k][2]);
  sign('signN', 'SAFFRON CITY', 'Saffron City, where every road in Kanto comes to do business.');
  sign('signW', 'SAFFRON CITY', 'Saffron City. West gate to Celadon City.');
  sign('signE', 'SAFFRON CITY', 'Saffron City. East gate to Lavender Town.');
  sign('signGym', 'SAFFRON GYM', 'Saffron City Pokémon Gym. Leader: Sabrina, the master of Psychic Pokémon.');
  sign('signDojo', 'FIGHTING DOJO', 'Fighting Dojo. All challengers welcome. Shoes off, fists up.');
}
