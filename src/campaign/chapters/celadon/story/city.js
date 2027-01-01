import { F } from '../layout/common.js';
import { AT } from '../layout/city.js';
import { blooms } from '../goals.js';
import { coinPile, addCoins, act } from './util.js';

const A = 'k_celadon';
const BLOOMS = [
  ['Moonpetal', 'A silver flower that only opens in hidden gardens.'],
  ['Sunbell', 'A golden bloom that rings faintly in the breeze.'],
  ['Dewdrop Lily', 'A blue lily beaded with water that never dries.'],
];

export default function story(api) {
  const { say, flag, talker } = api;

  // ---------- Route 7 ----------
  talker(A, 'cel_r7guide', 'Traveler', 'camper3', AT.greeter, () => (flag('tea')
    ? 'Celadon\'s fountains are said to grant wishes. I wished for a shorter walk home.'
    : ['Welcome to Route 7! Celadon City lies straight ahead to the west.', 'Thirsty? Everyone in Celadon swears by the tea at the old mansion on the north side.']));
  api.trainer(A, 'cel_r1', 'Lass Poppy', 'lass4', AT.t_lass, [['meowth', 23], ['vulpix', 23]],
    'You look like you need directions. Or a battle!', 'You didn\'t need directions at all.', 'Growlithe and Vulpix both play in this grass. I couldn\'t choose just one.');
  api.trainer(A, 'cel_r2', 'Gambler Vince', 'gambler', AT.t_gambler, [['voltorb', 24], ['growlithe', 24]],
    'Double or nothing, kid! I feel lucky today!', 'The house always wins. Except when it\'s me.', 'I dropped half my coins around Celadon. Finders keepers, I suppose.', { prize: 2500 });
  api.trainer(A, 'cel_r3', 'Biker Rook', 'biker', AT.t_biker, [['grimer', 25], ['koffing', 25]],
    'This is the road to Cycling Road. Toll\'s one battle!', 'Wiped out!', 'Some huge Pokémon is snoring across the road further on. Killed my whole afternoon.');

  api.npc(A, 'cel_saffguard', 'Guard', 'guard', AT.guard, { talk: async () => {
    if (flag(F.shared)) return say('Guard', 'Ahh, that tea saved my shift. Go on through to Saffron whenever you like.');
    if (!api.count('tea')) return say('Guard', 'Road to Saffron\'s closed. Sorry. *cough* My throat is drier than a Sandshrew…');
    await say('Guard', 'Is that… jasmine tea? From Granny Hana herself?');
    if (!await api.ask('Guard', 'Could I trouble you for a cup?')) return say('Guard', 'Oh. Right. Carry on, then.');
    api.mark(F.shared); act(api, 'cel_saffguard', 'cheer');
    await say('', 'You pour the guard a steaming cup. There is plenty left in the flask.');
    await say('Guard', 'That hits the spot! I\'ll radio the other gates. Saffron is open to you.');
  } });
  api.gate('saffron_w', A, () => {
    if (api.count('tea') && !flag(F.shared)) { api.setFlag(F.shared); api.toast('The guard accepts a cup of tea and waves you through.'); }
    return null;
  });

  // ---------- signs ----------
  api.sign(A, 'cel_s1', AT.sign_city, 'CELADON CITY', 'Celadon City: where every dream finds its colour.', AT.sign_city[2]);
  api.sign(A, 'cel_s2', AT.sign_gym, 'CELADON GYM', 'Celadon City Pokémon Gym. Leader: Erika, who lets nature take its course… slowly.', AT.sign_gym[2]);
  api.sign(A, 'cel_s3', AT.sign_r16, 'ROUTE 16', 'Route 16. South-west to Cycling Road and Fuchsia City.', AT.sign_r16[2]);

  // ---------- side quest: the perfumer ----------
  const P = 'Perfumer Odette';
  api.npc(A, 'cel_perfumer', P, 'beauty2', AT.perfumer, { talk: async () => {
    if (flag(F.questDone)) return say(P, 'My "Celadon Dawn" sold out in an hour. Erika herself bought a bottle!');
    if (!flag(F.quest)) {
      await say(P, 'Disaster! The spring gala is tonight and my signature perfume lacks its three rare blooms.');
      if (!await api.ask(P, 'You have the look of an explorer. Would you gather them for me?')) return say(P, 'A pity. Do come back if you change your mind.');
      api.mark(F.quest);
      return say(P, 'Merveilleux! Look for their glow.', 'A Sunbell near the gazebo south of Route 7. A Dewdrop Lily on the far western bank of the pond.', 'And a Moonpetal… they say it grows in a secret garden tucked behind the mansion.');
    }
    const n = blooms();
    if (n < 3) {
      const miss = ['the Moonpetal in the secret garden behind the mansion', 'the Sunbell by the gazebo south of Route 7', 'the Dewdrop Lily on the west bank of the pond'].filter((_, i) => !flag(F.bloom + i));
      return say(P, `${n} of 3 so far. I still need ${miss.join(', and ')}.`);
    }
    act(api, 'cel_perfumer', 'clap');
    await say(P, 'All three! Breathe in… that is Celadon at sunrise.', 'Please, take this. A token from one artist to another.');
    api.event('quest'); api.setFlag(F.questDone);
    await api.item('maxrevive', 2); await api.item('rarecandy', 2);
    api.mark(F.questDone);
  } });
  AT.blooms.forEach((p, i) => api.spot(A, F.bloom + i, 'Pick ' + BLOOMS[i][0], p, async () => {
    if (!flag(F.quest)) return say('', `${BLOOMS[i][1]} Someone in the city might treasure it.`);
    api.sfx('item'); api.event('bloom', i); api.mark(F.bloom + i);
    await say('', `${BLOOMS[i][1]} You carefully pick the ${BLOOMS[i][0]}. (${blooms()}/3)`);
  }, { when: () => !flag(F.bloom + i) }));

  // ---------- townsfolk ----------
  talker(A, 'cel_shopper', 'Shopper', 'elle', AT.shopper, 'A whole department store of wonders and I still spend an hour choosing a Poké Ball.');
  talker(A, 'cel_stroller', 'Stroller', 'gentleman', AT.stroller, 'On bright mornings a rainbow hangs over this fountain. That is how the city earned its nickname.', { wander: 3 });
  talker(A, 'cel_gossip', 'Gossip', 'coral', AT.gossip, () => (flag('scope') ? 'Did you hear? A whole secret base under the Game Corner! I always said the carpet was suspicious.' : 'Have you noticed? Coins go into that Game Corner and never come out. Something fishy is going on.'));
  talker(A, 'cel_lookout', 'Shady Character', 'rocket2', AT.lookout, 'What are you staring at? This is a perfectly ordinary arcade. Keep walking.', { when: () => !flag('scope') });
  talker(A, 'cel_angler', 'Old Angler', 'angler', AT.angler, ['Grimer in a city pond. Would you believe it? The runoff from somewhere below, I reckon.', 'There\'s an old stump on that island. You\'d need to Surf out to reach it.']);
  talker(A, 'cel_kid', 'Kid', 'kid2', AT.kid, 'I\'m going to ride all the way down Cycling Road with no hands! …Once I get a bike.', { wander: 2 });
  talker(A, 'cel_gardener', 'Gardener', 'gardener', AT.gardener, () => (flag('erika') ? 'So you\'re the one who beat Erika! The roses have been gossiping about it all day.' : 'Erika\'s gym is a maze of hedges. Bring something that can Cut, or you\'ll be admiring shrubbery all afternoon.'));
  talker(A, 'cel_elder', 'Old Resident', 'oldman', AT.elder, ['When I was young, Celadon was one meadow and a tea house.', 'The tea house became the mansion. Granny Hana still keeps a hidden garden behind it, through the trees on the west side.']);
  talker(A, 'cel_diner', 'Food Critic', 'merchant', AT.diner, 'The café is fully booked. I have reviewed the smell instead. Five stars.');
  talker(A, 'cel_cyclist', 'Cyclist', 'cyclist', AT.cyclist, () => (flag('snorlax') || flag('b_fuch_lax_w') ? 'The road is clear at last! Race you to Fuchsia!' : 'Cycling Road is that way, but something enormous is asleep across it. My bell did nothing.'));

  const pet = (id, sp, at, line) => api.mon(A, id, sp, at, { label: 'Greet ' + api.DEX[sp].name, talk: async () => { api.cry(api.DEX[sp].no); await say('', line); } });
  pet('cel_c_meowth', 'meowth', AT.meowth, 'Meowth is polishing a coin on the mansion steps. It hisses when you look too closely.');
  pet('cel_c_slowpoke', 'slowpoke', AT.slowpoke, 'Slowpoke stares at the pond. Some time later, it blinks.');
  pet('cel_c_growlithe', 'growlithe', AT.growlithe, 'Growlithe sniffs toward the Game Corner and growls low in its throat.');
  pet('cel_c_pidgeotto', 'pidgeotto', AT.pidgeotto, 'Pidgeotto fluffs its feathers in the spray of the fountain.');

  api.spot(A, 'cel_fountain', 'Make a wish', AT.fountain, async () => {
    if (flag(F.wish)) return say('', 'Coins shimmer at the bottom of the fountain. One wish per visitor, says the plaque.');
    if (api.G.S.money < 100) return say('', 'A plaque reads: "A coin for a wish." Your wallet is a little light.');
    if (!await api.ask('', 'Toss ₽100 into the fountain and make a wish?')) return;
    api.G.S.money -= 100; api.sfx('splash'); api.mark(F.wish);
    await say('', 'The water sparkles, and a little pouch bobs up to the surface.');
    addCoins(api, 20);
    await say('', 'You found 20 prize coins! The Game Corner trades them for prizes.');
  }, { r: 3 });

  const lines = ['A few coins glitter beside the flower bed.', 'Prize coins lie scattered along the promenade.', 'Someone buried a little roll of coins by the hedge.'];
  AT.coins.forEach((p, i) => coinPile(api, A, 'c', i, p, 30, lines[i]));
}
