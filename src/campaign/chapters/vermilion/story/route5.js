import { nameOf } from '../../../../data.js';
import { AT } from '../layout/route5.js';
import { N, E } from '../layout/util.js';
import { ARRIVE } from './goals.js';
import { act, pet, fighters, live } from './util.js';

const A = 'k_route5';
const CAP = 30; // the Day Care won't train past this level

/** The guard accepts a drink and opens the Saffron gate. */
export async function shareTea(api) {
  if (api.flag('verm_tea')) return;
  act(api, 'verm_guard', 'surprise');
  await api.say('Gate Guard', 'Is that… fresh tea? For me?', '|The guard drains a cup in one long gulp.');
  act(api, 'verm_guard', 'salute');
  await api.say('Gate Guard', 'Ahh! That hit the spot. Go on through, friend. I\'ll radio the other gates to let you pass.');
  api.mark('verm_tea');
}

export default function story(api) {
  const { say, flag, G } = api;
  const fight = fighters(api, A);

  api.trigger(A, (p) => { if (p.z > ARRIVE[1] - 8 && !flag('verm_arrived')) { api.setFlag('verm_arrived'); G.dirty = true; } return null; });

  api.talker(A, 'verm_greeter5', 'Jogger Tamsin', 'cyclist', AT.greeter, () => flag('surge')
    ? ['Is that the Thunder Badge? Nice! The road west to Celadon has finally reopened.']
    : ['Off to Vermilion? Saffron\'s gates are shut tight, so everyone takes the Underground Path around the west wall.', 'It comes out on Route 6. Follow your nose to the sea!']);

  // ---------- Saffron gate ----------
  const thirsty = async () => {
    act(api, 'verm_guard', 'sad');
    await say('Gate Guard', 'Halt. Saffron City is closed to visitors. Orders from up top.', 'And I have been standing in this sun since dawn with an empty canteen. What I wouldn\'t give for a drink…');
    if (flag('surge')) await say('Gate Guard', 'They say the old lady in Celadon brews the finest tea in Kanto. Ah, forget I said anything.');
    else await say('Gate Guard', 'Head west through the Underground Path if you want Vermilion.');
  };
  api.gate('saffron_n', A, () => (api.held('tea') ? null : thirsty));
  api.npc(A, 'verm_guard', 'Gate Guard', 'guard', AT.guard, { talk: async () => {
    if (!api.held('tea')) return thirsty();
    if (!flag('verm_tea')) return shareTea(api);
    await say('Gate Guard', 'Gate\'s open for you. Thanks again for the tea!');
  } });

  // ---------- Day Care ----------
  const K = 'Keeper Odell';
  api.npc(A, 'verm_keeper', K, 'oldman', AT.keeper, { talk: async () => {
    if (!flag('verm_daycare')) {
      act(api, 'verm_keeper', 'wave');
      await say(K, 'Welcome to the Day Care! Trainers leave their Pokémon with us to play, nap and grow.', 'These days I run short sessions, so you never have to leave a friend behind.');
      api.mark('verm_daycare');
    }
    const pick = await api.choose(K, 'What can I do for your team?', [
      { label: 'Let them rest (free)', value: 'rest' },
      { label: 'Play session', value: 'play' },
      { label: 'Nothing, thanks', value: null },
    ], { back: null });
    if (pick === 'rest') {
      await say(K, 'Go on, little ones. Roll in the clover.');
      await api.fade(1, '#000', 400); api.heal(); await api.wait(0.5); await api.fade(0, '#000', 400);
      return say(K, 'There. Brushed, fed and full of beans.');
    }
    if (pick !== 'play' || !live.grow) return say(K, 'Drop by any time!');
    const opts = G.S.party.map((m, i) => ({ label: `${nameOf(m)}  Lv. ${m.lv}  ·  ₽${m.lv * 100}`, value: i, off: m.lv >= CAP }));
    const i = await api.choose(K, `One session raises a Pokémon by a level. I can only coach them up to Lv. ${CAP}.`, [...opts, { label: 'Never mind', value: -1 }], { back: -1 });
    if (i < 0) return say(K, 'Another time, then.');
    const m = G.S.party[i], cost = m.lv * 100;
    if (m.lv >= CAP) return say(K, `${nameOf(m)} has outgrown my little yard. The open road is the best teacher now.`);
    if (G.S.money < cost) return say(K, `That session costs ₽${cost}. Feed isn\'t cheap, I\'m afraid.`);
    G.S.money -= cost; api.sfx('coin');
    await api.fade(1, '#000', 400); await api.wait(0.6); await api.fade(0, '#000', 400);
    api.cry(api.DEX[m.id].no);
    await say(K, `${nameOf(m)} chased the others around the paddock all afternoon!`);
    await live.grow(m);
    api.heal(); G.dirty = true;
  } });
  pet(api, A, 'verm_pen1', 'growlithe', AT.penMon1, 'Growlithe drops a slobbery stick at your feet and waits.');
  pet(api, A, 'verm_pen2', 'meowth', AT.penMon2, 'Meowth is polishing the coin on its forehead. It ignores you completely.');
  pet(api, A, 'verm_pen3', 'ponyta', AT.penMon3, 'Ponyta trots a proud lap of the paddock, mane flickering.');

  // ---------- Underground Path ----------
  api.npc(A, 'verm_vendor', 'Peddler Moss', 'merchant', AT.vendor, { talk: async () => {
    if (flag('verm_vendor')) return say('Peddler Moss', 'Best foot traffic in Kanto down here. Nobody can take a shortcut past my stall!');
    await say('Peddler Moss', 'Psst! First time through the passage? Have a sample. Tell your friends about Moss.');
    api.setFlag('verm_vendor'); G.dirty = true;
    await api.item('repel', 2);
  } });

  // ---------- Route 6 ----------
  api.talker(A, 'verm_angler6', 'Angler Fenn', 'angler', AT.angler, ['Psyduck and Slowpoke loaf around the far bank. I fish here mostly for the company.', 'Once I saw a Farfetch\'d sipping at the water. Rarest thing on this route.']);
  api.npc(A, 'verm_picnic', 'Picnicker Bea', 'granny', AT.picnicker, { talk: async () => {
    await say('Picnicker Bea', 'Sit, sit. I always pack far too many sandwiches.');
    api.heal();
    await say('', 'Your Pokémon polish off the sandwiches and feel refreshed!');
  } });

  // ---------- trainers ----------
  fight('r5a', 'Camper Hollis', 'camper', AT.t1, [['meowth', 18], ['mankey', 19]],
    'I\'ve been camping here for a week waiting for a decent battle!', 'Back to the tent I go.',
    'Meowth keeps stealing my marshmallows.');
  fight('r5b', 'Lass Poppy', 'lass', AT.t5, [['bellsprout', 18], ['oddish', 18], ['growlithe', 19]],
    'You found my secret meadow! Now you have to battle me.', 'My flowers wilted…',
    'Something shiny was hiding in the flower bed. Did you look?');
  fight('r6a', 'Bug Catcher Teo', 'bug2', AT.t3, [['butterfree', 19], ['beedrill', 19], ['paras', 19]],
    'Hear that buzzing? That\'s my team saying hello!', 'Squashed flat.',
    'I\'m saving up to see the S.S. Anne. From the dock. Tickets are pricey.', { heal: 1 });
  fight('r6b', 'Jr. Trainer Wren', 'camper2', AT.t4, [['psyduck', 19], ['pidgeotto', 20]],
    'Last battle before Vermilion. Make it count!', 'Whew, you\'re ready for the big city.',
    'The Pokémon Center is just inside the city, on your right.', { heal: 1 });

  api.sign(A, 'verm_s5', AT.s5, 'ROUTE 5', 'Route 5. North to Cerulean City, south to Saffron City.', N);
  api.sign(A, 'verm_sgate', AT.sGate, 'SAFFRON CITY', 'Saffron City, the shining golden land of commerce. A notice is pinned below: "Closed until further notice."', N);
  api.sign(A, 'verm_sunder', AT.sUnder, 'UNDERPASS', 'Underground Path. Around Saffron City to Route 6 and Vermilion. Route 7 to Celadon branches off halfway.', E);
  api.sign(A, 'verm_s7', AT.s7, 'ROUTE 7', 'Route 7. West to Celadon City.', E);
  api.sign(A, 'verm_s6', AT.s6, 'ROUTE 6', 'Route 6. South to Vermilion City.', N);
  api.sign(A, 'verm_sverm', AT.sVerm, 'VERMILION', 'Vermilion City ahead. Home of the S.S. Anne and Lt. Surge\'s Gym.', N);
}
