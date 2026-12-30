import { F } from '../layout/common.js';
import { AT } from '../layout/mansion.js';
import { act, keyItem } from './util.js';

const A = 'cel_mansion', GRAN = 'Granny Hana';

export default function story(api) {
  const { say, ask, flag } = api;

  api.npc(A, 'cel_granny', GRAN, 'granny', AT.granny, { r: 3, talk: async () => {
    if (flag('tea') && api.count('tea')) {
      return say(GRAN, flag(F.eevee) ? 'How is little Eevee getting on? A stone from the Department Store will help it choose what to become.' : 'Do look in the back room before you go, dear. Someone there has been waiting for a friend.');
    }
    if (flag('tea')) {
      await say(GRAN, 'Out of tea already? That won\'t do. Here is a fresh flask.');
      return keyItem(api, 'tea');
    }
    act(api, 'cel_granny', 'wave');
    await say(GRAN, 'Oh, a visitor! Come in, come in. You have the dusty look of someone who walked the whole of Route 7.',
      'Let me guess. The guards at the Saffron gates wouldn\'t let you by? Poor dears stand in the sun all day with nothing to drink.');
    act(api, 'cel_granny', 'give');
    await say(GRAN, 'I have just brewed a pot of my jasmine blend. Take a flask along. A warm cup opens more doors than any key.');
    api.event('tea');
    await keyItem(api, 'tea');
    api.mark('tea');
    api.heal();
    await say('', 'You share a cup with Granny Hana. Your team feels refreshed!');
    if (!flag(F.eevee)) await say(GRAN, 'And if you have a moment, peek into the back room up the corridor. There is a little one there who could use an adventure.');
  } });

  api.mon(A, 'cel_eevee', 'eevee', AT.eevee, { when: () => !flag(F.eevee), label: 'Greet Eevee', talk: async () => {
    api.cry(api.DEX.eevee.no);
    api.live('cel_eevee')?.c?.play?.('happy');
    await say('', 'Eevee bounds off its cushion and sniffs your hand.', 'A card on the cushion reads: "This Eevee dreams of the open road. Please give it a good home. — Hana"');
    if (!await ask('', 'Take Eevee with you?')) return say('', 'Eevee tilts its head and settles back down to wait.');
    api.event('eevee');
    api.mark(F.eevee);
    await api.giveMon('eevee', 25);
    await say('', 'Eevee can grow into three different forms. Try a Water, Thunder or Fire Stone on it.');
  } });

  api.talker(A, 'cel_designer', 'Game Designer', 'nerd', AT.designer, () => (flag('scope')
    ? ['You took down Team Rocket? Incredible. I\'m writing that into the next chapter.']
    : ['We make games up here! Well, down here. The stairs are being redesigned.', 'My advice as a designer: if a Rocket grunt guards a poster, look behind the poster.']));
  api.talker(A, 'cel_artist', 'Graphic Artist', 'lass2', AT.artist, ['I drew every tree in this city. Then the director asked for "a few more blossoms."', 'There are now four hundred. I counted.']);
  api.npc(A, 'cel_director', 'Director', 'gentleman', AT.director, { talk: async () => {
    const n = Object.values(api.G.S.dex).filter((v) => v === 2).length;
    await say('Director', n >= 60 ? `${n} species caught! You have seen more of this world than most of my staff.` : `${n} species in your Pokédex so far. Keep at it. We hid surprises in every corner of Kanto.`);
  } });
  api.spot(A, 'cel_diploma', 'Read the frame', AT.diploma, () => say('', 'A framed sketch of the whole region hangs above the desks. Someone has pencilled in the margin: "Make it bigger."'));

  api.mon(A, 'cel_m_meowth', 'meowth', AT.meowth, { label: 'Pet Meowth', talk: async () => { api.cry(api.DEX.meowth.no); await say('', 'Meowth purrs and bats at a loose thread on the rug.'); } });
  api.mon(A, 'cel_m_clefairy', 'clefairy', AT.clefairy, { label: 'Greet Clefairy', talk: async () => { api.cry(api.DEX.clefairy.no); await say('', 'Clefairy waves its stubby arms and does a little twirl.'); } });
  api.spot(A, 'cel_piano', 'Play the piano', AT.piano, async () => { api.sfx('level'); await say('', 'You plink out a few notes. Granny Hana hums along from across the room.'); });
  api.spot(A, 'cel_hearth', 'Warm up', AT.fireplace, () => say('', 'A kettle ticks softly by the fire. The whole house smells of jasmine and cedar.'));
  api.spot(A, 'cel_window', 'Look outside', AT.window, () => say('', 'Through the window you glimpse a walled garden behind the mansion. A narrow gap in the trees on the west side seems to lead there.'));
}
