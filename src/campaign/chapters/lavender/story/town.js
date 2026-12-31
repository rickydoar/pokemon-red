import { TOWN } from '../layout/town.js';
import { F, lampLit } from '../layout/flags.js';
import { has, holds, hasScope, calmed, onArrive } from './common.js';

const A = 'k_lavender';
const lit = () => TOWN.lanterns.filter((_, i) => lampLit(i)).length;

/** Side objective shown under the main goal. */
export function townSide() {
  if (!has(F.quest) || has(F.questDone)) return '';
  const n = lit();
  return n < 3 ? `Optional: relight the memorial lanterns (${n}/3)` : 'Optional: return to Keeper Sable in Lavender';
}

const phase = () => (has(F.flute) ? 3 : calmed() ? 2 : has(F.ghost) ? 1 : 0);

export function townStory(api) {
  const { say, ask, talker, sign, spot } = api, P = TOWN.spots;
  const by = (lines) => () => lines[Math.min(phase(), lines.length - 1)];

  onArrive(api, A, F.lavender, async () => {
    api.setFlag(F.mouth);
    await say('', 'A hush lies over Lavender Town. Above the rooftops, Pokémon Tower fades into the violet sky.');
  });

  sign(A, 'lav_signtown', P.sign, 'LAVENDER', 'Lavender Town. Speak softly. Remember kindly.', 0.3);
  sign(A, 'lav_sign12', P.sign12, 'ROUTE 12', 'South: Route 12 and Silence Bridge. Lately, travellers report loud snoring.', -1.2);

  talker(A, 'lav_greeter', 'Villager Hollis', 'oldman', P.greeter, by([
    ['Welcome to Lavender, traveller. This is where people come to remember Pokémon who have passed on.', 'Lately something restless haunts the upper floors of the tower. And old Mr. Fuji went up there alone this morning.'],
    'You met the ghost too, then. Nobody can make out what it is. I hear Silph Co. built a lens that sees through such things, but Team Rocket got their hands on it in Celadon.',
    'The wind from the tower has changed. Did you find Mr. Fuji up there?',
    'Mr. Fuji is home and the tower is quiet again. Lavender owes you a great deal.',
  ]));

  talker(A, 'lav_girl', 'Little Mei', 'lass', P.girl, by([
    ['Do you believe in ghosts?', 'Then why is there a pale hand on your shoulder?', '…Hee hee. Sorry. I couldn\'t help it.'],
    'You saw a real one? I only make mine up. I\'m going to stand a bit further from the door now.',
    'The tower doesn\'t feel scary anymore. Just a little sad.',
    'I left flowers for Cubone\'s mother today. Purple ones.',
  ]));

  talker(A, 'lav_ch_out', 'Channeler Rue', 'channeler', P.channeler, () => {
    if (calmed()) return 'The grieving spirit has moved on. My sisters upstairs will have terrible headaches and no memory of why.';
    if (hasScope()) return 'That lens you carry… it hums with clarity. Go. The spirit on the upper floor is waiting to be seen.';
    if (has(F.ghost)) return ['A spirit without a face cannot be fought or comforted.', 'Seek the Silph Scope. Whispers say Team Rocket hides beneath the Game Corner in Celadon City, far to the west.'];
    return 'The spirits grow restless the higher you climb. On the middle floor there is a warded circle. Rest inside it.';
  });

  talker(A, 'lav_mourner', 'Mourner', 'granny', P.mourner, ['My Nidorina loved this garden. She used to dig up every tulip I planted.', 'I plant extras now, just in case.']);
  talker(A, 'lav_guard', 'Gate Guard', 'guard', P.guard, () => (holds('tea') || has('tea')
    ? 'Is that fresh tea I smell? Go right on through to Saffron. My colleague inside will be thrilled.'
    : 'This gate leads west along Route 8 to Saffron City. It\'s shut for now, and we guards are all terribly thirsty.'));
  talker(A, 'lav_fisher', 'Old Fisher', 'angler', P.fisher, 'I haven\'t caught a thing in twenty years. At this point the Magikarp and I just enjoy each other\'s company.');
  talker(A, 'lav_kid', 'Tobi', 'kid2', P.kid, by([
    'Men in black suits climbed the tower yesterday. They didn\'t even take their boots off.',
    'Mr. Fuji lives in the house with the purple roof, south of the square. His volunteers are really worried.',
    'Is Mr. Fuji coming home soon?',
    'Mr. Fuji waved at me from his window! He does a very slow wave.',
  ]), { wander: 2 });
  talker(A, 'lav_rater', 'Name Rater', 'gentleman', P.rater, ['I rate nicknames for a living. Today I\'m rating the weather.', '"Dusk." Seven out of ten. A little short.']);

  // side quest: the three memorial lanterns
  const K = 'Keeper Sable';
  api.npc(A, 'lav_keeper', K, 'channeler2', P.keeper, { talk: async () => {
    if (has(F.questDone)) return say(K, 'Three small lights against the evening. Thank you for tending them.');
    if (lit() === 3) {
      await say(K, 'I can see all three from here. The whole town looks warmer.', 'A traveller left this with me long ago. I think it was waiting for you.');
      api.event('lamps_done'); api.setFlag(F.questDone);
      await api.giveMon('vulpix', 22);
      await api.item('rarecandy');
      return api.mark(F.questDone);
    }
    if (has(F.quest)) return say(K, `${3 - lit()} still dark. Look in the graveyard garden to the north-east, the willow grove to the south-west, and the far bank of the pond.`);
    await say(K, 'Each evening I light three memorial lanterns around town, so wandering spirits can find their way.', 'But the chill from the tower snuffed them out, and my knees won\'t carry me that far tonight.');
    if (!await ask(K, 'Would you light them for me?')) return say(K, 'Of course. The offer keeps, like most things in Lavender.');
    api.mark(F.quest);
    await say(K, 'Bless you. One stands in the graveyard garden to the north-east, one in the willow grove to the south-west, and one on the far bank of the pond.');
  } });

  const memories = ['"For Sparky, who was afraid of thunder."', '"For Biscuit. Best seat on the sofa, forever."', '"For Admiral, the slowest and bravest."'];
  TOWN.lanterns.forEach((p, i) => spot(A, 'lav_lamp' + i, 'Memorial lantern', p, async () => {
    await say('', `A name is carved into the stone. ${memories[i]}`);
    if (lampLit(i)) return say('', 'The little flame burns steadily.');
    if (!has(F.quest)) return say('', 'The wick is cold. The keeper by the memorial in the square might know about it.');
    api.mark(F.lamp(i)); api.event('lamp', i); api.sfx('fire');
    await say('', lit() === 3 ? 'The last lantern glows to life. Keeper Sable will want to know.' : `The lantern glows to life. ${lit()} of 3 are lit.`);
  }, { r: 3.2 }));
}
