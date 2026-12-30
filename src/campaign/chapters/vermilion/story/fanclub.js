import { AT, PORTRAIT } from '../layout/fanclub.js';
import { act, pet } from './util.js';

const A = 'fanclub', C = 'Chairman';

const TALE = [
  'Splendid! Now, my Rapidash. Where to begin? With the mane, naturally.',
  'It blazes like a sunrise over the harbor. No, like two sunrises. I had it insured. The insurer wept.',
  'And fast! One morning I sneezed in Vermilion and finished the sneeze in Celadon.',
  'Clever, too. She sorts my mail. Bills go in the fireplace. A tremendous help.',
  'Then there was the Grand Gallop of my youth. Rain, mud, forty rivals. She leapt the river! Sideways!',
  'Did I mention her tail? Each hair individually magnificent. I counted. It took a whole winter.',
  '…and her whinny, pitched in perfect C sharp… and the way she eats sugar cubes, so dainty… and another thing…',
];

export default function story(api) {
  const { say, flag, G } = api;

  api.npc(A, 'verm_chair', C, 'gentleman', AT.chair, { r: 3.2, talk: async () => {
    if (flag('verm_fanclub')) return say(C, 'Back for the sequel? Volume two covers her hooves. …Perhaps another day. My throat needs a rest.');
    act(api, 'verm_chair', 'wave');
    await say(C, 'Welcome, welcome! I chair the Pokémon Fan Club. Over a hundred Pokémon have passed through my care!');
    if (!await api.ask(C, 'But my Rapidash is the crown jewel. Would you like to hear all about her?')) {
      act(api, 'verm_chair', 'sad');
      return say(C, 'Hmph. Come back when you have time for greatness.');
    }
    api.event('ramble'); act(api, 'verm_chair', 'cheer');
    await say(C, TALE.slice(0, 4));
    const more = await api.choose(C, 'Shall I go on? I\'m only getting warmed up.', [{ label: 'Please, continue!', value: 1 }, { label: 'How much longer is this?', value: 0 }]);
    await say(C, more ? 'A true connoisseur!' : 'Only three or four chapters, my dear!');
    act(api, 'verm_chair', 'fistpump');
    await say(C, TALE.slice(4));
    await api.fade(1, '#000', 600); await api.wait(0.6); await api.fade(0, '#000', 600);
    await say('', '…Some hours later…');
    await say(C, 'And that is why she has her own tailor. Goodness, you listened to every word!', 'Nobody has ever lasted this long. Please accept a token of my appreciation.');
    api.setFlag('verm_fanclub'); G.dirty = true;
    await api.item('firestone');
    await api.item('rarecandy', 2);
    api.mark('verm_fanclub');
    await say(C, 'Consider yourself an honorary member!');
  } });

  api.talker(A, 'verm_fan1', 'Fan Dottie', 'lass3', AT.fan1, ['Isn\'t my Pikachu the most adorable thing you\'ve ever seen?', '|Across the table, someone coughs loudly.']);
  api.talker(A, 'verm_fan2', 'Fan Mortimer', 'nerd2', AT.fan2, 'Adorable? Pah. My Seel has gravitas. Elegance. Whiskers of distinction.');
  api.talker(A, 'verm_fan3', 'Club Secretary', 'clerk2', AT.fan3, () => flag('verm_fanclub')
    ? 'You survived the full Rapidash saga. I\'ve entered your name in the club minutes. In gold.'
    : 'Those two have been arguing since spring. The chairman has been talking since winter.');
  pet(api, A, 'verm_fanmon1', 'pikachu', AT.mon1, 'Pikachu strikes a pose. "Pika-pi!" It knows exactly how cute it is.');
  pet(api, A, 'verm_fanmon2', 'seel', AT.mon2, 'Seel balances an invisible ball on its nose and claps for itself.');
  api.spot(A, 'verm_portrait', 'Admire portrait', [PORTRAIT[0] + 3.5, PORTRAIT[1] + 0.6], () => say('', 'A plaque beneath the great portrait reads: "Our Rapidash. Painted from life. The frame has been replaced six times due to fire."'));
  api.spot(A, 'verm_board', 'Read notice board', AT.board, () => say('', 'Club rules: 1. Compliment every Pokémon. 2. No battling over whose is cutest. 3. Let the chairman finish.'));
}
