import { AT } from '../layout/vermilion.js';
import { N, E, W, at } from '../layout/util.js';
import { act, pet, fighters } from './util.js';

const A = 'k_vermilion';

/** Runs before the player boards the S.S. Anne. */
export async function board(api) {
  const { say, flag, G } = api;
  if (flag('verm_boarded') || flag('cut')) return;
  act(api, 'verm_sailor', 'salute');
  await say('Sailor Bram', 'Welcome aboard the S.S. Anne! May I see your ticket?');
  if (!api.count('ticket')) {
    await say('Sailor Bram', 'No ticket? Hold on… you\'re the trainer Bill radioed about. He vouched for you. Here\'s a spare.');
    await api.item('ticket');
  }
  await say('', `${G.S.name} flashed the S.S. Ticket!`);
  await say('Sailor Bram', 'All in order. Enjoy the party! The captain is up at the bow, if he\'s feeling well enough for visitors.');
  api.mark('verm_boarded');
}

export default function story(api) {
  const { say, flag, G } = api;
  const fight = fighters(api, A);

  api.talker(A, 'verm_greeter', 'Harbor Guide', 'guide', AT.greeter, () => flag('surge')
    ? 'The whole harbor heard about your win over Lt. Surge. The roads to Celadon and Route 9 are open again!'
    : flag('cut') ? 'Got Cut from the captain? Then that scrubby tree west of the plaza won\'t stop you reaching the Gym.'
      : ['Welcome to Vermilion City! See those funnels down by the water? That\'s the S.S. Anne.', 'The pier is straight ahead, past the plaza.']);

  // ---------- boarding ----------
  api.npc(A, 'verm_sailor', 'Sailor Bram', 'sailor', AT.sailor, { talk: async () => {
    if (flag('cut')) return say('Sailor Bram', 'The S.S. Anne is staying in port for repairs. A Tentacool got tangled in the propeller.', 'Come aboard whenever you like. The party hasn\'t stopped!');
    if (flag('verm_boarded')) return say('Sailor Bram', 'Go right on up. Your ticket is good all season.');
    await say('Sailor Bram', 'This gangway leads aboard the S.S. Anne, the finest liner on the seven seas. Walk on up when you\'re ready.');
  } });

  // ---------- townsfolk ----------
  api.talker(A, 'verm_dockhand', 'Dockhand Rook', 'sailor2', AT.dockhand, ['They call this the port of exquisite sunsets. Stick around till evening and you\'ll see why.', 'Or don\'t. I\'ve got forty crates to shift either way.']);
  api.npc(A, 'verm_guru', 'Fishing Guru', 'angler', AT.guru, { talk: async () => {
    if (flag('verm_guru')) return say('Fishing Guru', 'Patience, young angler. The sea rewards those who wait. Eventually.');
    await say('Fishing Guru', 'I am the Fishing Guru! Do you love to fish?');
    const yes = await api.ask('Fishing Guru', 'Well? Do you?');
    await say('Fishing Guru', yes ? 'Splendid! A kindred spirit!' : 'Honest! I respect that. The fish respect it more.');
    await say('Fishing Guru', 'I\'m out of spare rods, but take these. I hooked them this morning.');
    api.setFlag('verm_guru'); G.dirty = true;
    await api.item('greatball', 3);
  } });
  api.talker(A, 'verm_kid', 'Kid Milo', 'kid2', AT.kid, 'Lt. Surge hid the switches to his door inside trash cans. Who does that? A genius, that\'s who.', { wander: 2 });
  api.talker(A, 'verm_lady', 'Lady Marguerite', 'beauty', AT.lady, ['The Fan Club chairman could talk about his Rapidash for a week.', 'Humor him, though. He\'s terribly generous to anyone who listens.']);
  api.talker(A, 'verm_builder', 'Foreman Gus', 'mason', AT.builder, 'My Machop is flattening this lot for a new building. No machines needed. Just enthusiasm.');
  pet(api, A, 'verm_machop', 'machop', AT.machop, 'Machop stomps the ground flat and flexes at you. "Chop! Machop!"');
  api.talker(A, 'verm_gymfan', 'Challenger Ike', 'coach', AT.gymFan, () => flag('b_verm_tree')
    ? 'You cleared the way! I\'d go in after you, but I only brought Pidgey.'
    : flag('cut') ? 'You know Cut? Go on, then. Show that tree who\'s boss.'
      : ['I trained for months to face Lt. Surge, and this one little tree stops me cold.', 'They say the captain of the S.S. Anne knows a technique for clearing brush like this.']);
  api.talker(A, 'verm_officer', 'Officer Reyes', 'officer', AT.officer, ['Route 11 runs east to Diglett\'s Cave. The tunnel goes all the way under to Route 2.', 'Watch for Drowzee in the grass. Half my patrol is asleep out there.']);

  // ---------- side quest: the runaway Meowth ----------
  const O = 'Fishmonger Barnaby';
  api.npc(A, 'verm_owner', O, 'merchant', AT.lostOwner, { talk: async () => {
    if (flag('verm_quest')) return say(O, 'Biscuit hasn\'t left my side since. Well, except to raid the fish stall.');
    if (flag('verm_found')) {
      act(api, 'verm_owner', 'cheer');
      await say(O, 'Biscuit! You rascal, I was worried sick!', '|Meowth hops onto a crate and pretends nothing happened.');
      await say(O, 'You\'ve saved my week. Please, take this. Biscuit dug it up on some beach years ago.');
      api.mark('verm_quest');
      await api.item('waterstone');
      await api.item('rarecandy');
      return;
    }
    act(api, 'verm_owner', 'sad');
    if (flag('verm_asked')) return say(O, 'Any sign of Biscuit? She loves shiny things and the sound of waves. Try the shore east of town, off Route 11.');
    await say(O, 'Oh dear, oh dear. Have you seen a Meowth? Cream fur, gold coin, guilty expression?', 'That\'s Biscuit. She bolted off toward Route 11 this morning chasing a gull.');
    await say(O, 'She adores the shore. If you find her, tell her Barnaby has fresh fish waiting.');
    api.mark('verm_asked');
  } });
  api.mon(A, 'verm_biscuit', 'meowth', AT.lostMon, { name: 'Biscuit', label: 'Approach Meowth', when: () => !flag('verm_found'), talk: async () => {
    api.cry(api.DEX.meowth.no);
    await say('', 'A Meowth is batting a seashell around in the sand. Its collar reads "Biscuit".');
    if (!await api.ask('', flag('verm_asked') ? 'Tell Biscuit that Barnaby has fresh fish waiting?' : 'It looks lost. Mention that someone in Vermilion might be missing it?')) return;
    api.cry(api.DEX.meowth.no);
    await say('', 'Biscuit\'s ears perk up. She snatches one last shell and dashes off toward the harbor!');
    api.mark('verm_found');
    api.toast('Biscuit ran home to the Vermilion quay.');
  } });
  pet(api, A, 'verm_biscuit2', 'meowth', at(AT.lostOwner[0] + 1.8, AT.lostOwner[1] + 0.6, AT.lostOwner[0] - 2, AT.lostOwner[1] - 4), 'Biscuit purrs and shows off her new seashell.', { name: 'Biscuit', when: () => flag('verm_found') });

  // ---------- Route 11 ----------
  fight('r11a', 'Gambler Lou', 'gambler', AT.t1, [['voltorb', 20], ['magnemite', 20]],
    'Feeling lucky? I\'ll bet my lunch on this one!', 'Should\'ve folded.',
    'Never bet against a kid with two badges. Writing that down.', { prize: 2000 });
  fight('r11b', 'Engineer Volta', 'engineer', AT.t2, [['magnemite', 20], ['voltorb', 20], ['pikachu', 21]],
    'Careful, these lines are live. So am I!', 'Blown fuse!',
    'Electric types gather up on Pylon Rise, just north of here.', { heal: 1 });
  fight('r11c', 'Youngster Dash', 'kid3', AT.t3, [['ekans', 20], ['sandshrew', 21], ['drowzee', 21]],
    'I caught all of these before breakfast!', 'Guess I should\'ve eaten breakfast.',
    'Diglett\'s Cave is right there. Bring extra Poké Balls.');

  api.sign(A, 'verm_scity', AT.sCity, 'VERMILION CITY', 'Vermilion City. The port of exquisite sunsets.', N);
  api.sign(A, 'verm_sgym', AT.sGym, 'VERMILION GYM', 'Vermilion City Pokémon Gym. Leader: Lt. Surge, the Lightning Lieutenant.', E);
  api.sign(A, 'verm_s11', AT.s11, 'ROUTE 11', 'Route 11. East to Diglett\'s Cave.', W);
  api.sign(A, 'verm_spier', AT.sPier, 'S.S. ANNE', 'Pier 1. Now boarding: the S.S. Anne. Ticket required.', N);
  api.sign(A, 'verm_sdig', AT.sDig, "DIGLETT'S CAVE", 'Diglett\'s Cave. Through passage to Route 2.', -0.8);
}
