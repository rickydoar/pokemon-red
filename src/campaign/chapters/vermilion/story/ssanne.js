import { AT } from '../layout/ssanne.js';
import { act, walk, turnTo, fighters } from './util.js';

const A = 'ssanne';

export default function story(api) {
  const { say, flag, G } = api;
  const fight = fighters(api, A, { biome: 'ship', sight: 6 });

  // ---------- lobby ----------
  api.talker(A, 'verm_purser', 'Purser Cleo', 'beauty2', AT.purser, () => flag('cut')
    ? ['We\'re docked for repairs, so the party goes on indefinitely. The guests are thrilled. The cook, less so.']
    : ['Welcome aboard the S.S. Anne! Cabins line the main hall, the lounge is just beyond, and the captain\'s quarters are at the bow.', 'If you\'re tired, the guest cabin at the far end of the hall on the left has a free bed.']);
  api.talker(A, 'verm_steward', 'Steward Pip', 'kid4', AT.steward, 'A spiky-haired trainer stormed through here a minute ago. Said he\'d already beaten everyone worth beating.');

  // ---------- cabins and galley ----------
  api.talker(A, 'verm_guest', 'Passenger Odile', 'granny', AT.guest, ['I\'ve sailed on this ship eleven times. I still get lost between my cabin and the buffet.', 'The promenade on the starboard side is a lovely way around to the lounge.']);
  api.spot(A, 'verm_bed', 'Rest in bed', AT.restBed, async () => {
    if (!await api.ask('', 'A soft, freshly made bed. Take a nap?')) return;
    await api.fade(1, '#000', 500); api.heal(); await api.wait(0.8); await api.fade(0, '#000', 500);
    await say('', 'The gentle rocking of the ship lulled you to sleep. Your Pokémon are fully rested!');
  }, { r: 3 });
  api.npc(A, 'verm_cook', 'Chef Roux', 'merchant', AT.cook, { talk: async () => {
    if (flag('verm_cook')) return say('Chef Roux', 'Out of my galley, please! Unless you\'re here to peel potatoes.');
    await say('Chef Roux', 'Mon ami! You look famished. The captain hasn\'t touched his dinner, poor man.', 'Here, provisions for the road. And stay out of the cargo hold. Probably.');
    api.setFlag('verm_cook'); G.dirty = true;
    await api.item('fullheal', 2);
  } });

  // ---------- lounge and deck ----------
  api.talker(A, 'verm_waiter', 'Waiter Jules', 'gentleman', AT.waiter, 'Canapé? No? They\'re shaped like Poké Balls. I spent all morning on them.');
  api.talker(A, 'verm_dancer', 'Dancer Lulu', 'lass4', AT.dancer, 'This party has the best music in Kanto. Even the Machop in the engine room are dancing!');
  api.talker(A, 'verm_stroller', 'Stargazer Ansel', 'nerd', AT.stroller, 'From this rail you can see all the way to Cinnabar Island. Well, on a clear day. With a telescope. And imagination.');
  api.talker(A, 'verm_lookout', 'Lookout Mae', 'swimmerf', AT.lookout, () => flag('cut')
    ? 'Repairs will take ages. Honestly? Best shore leave ever.'
    : 'Hear that groaning from the bow? That\'s our captain. Forty years at sea and he still gets seasick in port.');

  // ---------- trainers ----------
  fight('ssa', 'Gentleman Arthur', 'gentleman', AT.t1, [['growlithe', 20], ['ponyta', 20]],
    'Ah, a visitor. Shall we have a civilized bout before tea?', 'Most impressive. Most impressive indeed.',
    'Do wipe your shoes. This carpet came from very far away.', { prize: 2500 });
  fight('ssb', 'Lass Marina', 'lass2', AT.t2, [['jigglypuff', 20], ['nidorina', 21]],
    'You knocked! Nobody knocks. Let\'s battle!', 'Eek! My winning streak!',
    'I packed six outfits for a one-day cruise.');
  fight('ssc', 'Sailor Duncan', 'sailor', AT.t3, [['machop', 20], ['tentacool', 21]],
    'Ahoy! Nobody passes this hall without a scrap!', 'Man overboard!',
    'Need a breather? The cabin right here has the softest bunk on board.', { must: 5, heal: 1 });
  fight('ssd', 'Sailor Flynn', 'sailor2', AT.t4, [['machop', 21], ['psyduck', 21]],
    'Sea legs check! Let\'s see if you can stand and fight.', 'I\'m the one who fell over.',
    'We swab this deck twice a day. Worth it.');
  fight('sse', 'Ace Trainer Cora', 'cooltrainer', AT.t5, [['kadabra', 21], ['raticate', 21]],
    'Some loudmouth just beat me. I need a win to feel better!', 'Not feeling better.',
    'That loudmouth is waiting up at the bow. Avenge me!', { heal: 1 });

  // ---------- rival ----------
  const R = 'verm_rival';
  const rival = async () => {
    const P = G.player, n = api.live(R);
    api.sfx('alert'); turnTo(api, R); act(api, R, 'surprise');
    await say('{rival}', 'Well, well. {name}! They let you on board?');
    if (n) { const d = Math.hypot(P.x - n.x, P.z - n.z); if (d > 2.4) await walk(api, R, P.x + ((n.x - P.x) / d) * 2.2, P.z + ((n.z - P.z) / d) * 2.2); }
    P.yaw = Math.atan2((n?.x ?? 0) - P.x, (n?.z ?? -56) - P.z);
    act(api, R, 'laugh');
    await say('{rival}', 'I came to meet the famous captain. He took one look at me and turned green.', 'Must be my overwhelming talent. Want a demonstration?');
    const team = [['pidgeotto', 20], ['raticate', 20], ['kadabra', 20], [api.rivalMon(1), 22]];
    if (!await api.rival(team, { biome: 'ship' })) return;
    api.setFlag(R); G.dirty = true;
    act(api, R, 'shrug');
    await say('{rival}', 'Tch. The deck was rocking, that\'s all.', 'I\'ve caught dozens of Pokémon already. Try to keep up. Smell ya later!');
    await walk(api, R, 4, -50, 7); await walk(api, R, 2, -36, 8);
    api.mark(R);
    api.heal(); api.toast('Your Pokémon caught their breath. Team healed!');
  };
  const waiting = () => !flag(R) && !flag('cut');
  api.npc(A, R, '{rival}', 'blue', AT.rival, { when: waiting, talk: rival, trigger: 1 });
  api.trigger(A, (p) => p.z < AT.rival[1] + 6 && waiting() && rival);

  // ---------- captain ----------
  const C = 'Captain Hale';
  api.npc(A, 'verm_captain', C, 'captain', AT.captain, { r: 3.2, talk: async () => {
    if (flag('cut')) {
      if (!api.count('hm_cut')) { await say(C, 'Lost your HM? Good thing I keep spares in my coat.'); await api.item('hm_cut'); }
      return say(C, 'We\'re staying in port while the crew patches the hull. You\'re welcome aboard any time, {name}.', 'Give Lt. Surge my regards. And maybe wear rubber soles.');
    }
    act(api, 'verm_captain', 'sad');
    await say(C, 'Oooghh… Welcome aboard, youngster. Forgive me. The sea and I are… having a disagreement.', 'Urrp. Would you… rub my back a moment?');
    await api.choose('', 'The captain looks miserable.', [{ label: 'Rub his back', value: 1 }, { label: 'Gently pat his back', value: 1 }]);
    api.event('rub');
    for (let i = 0; i < 3; i++) { api.sfx('rustle'); await api.wait(0.35); }
    await say('', 'Rub… rub… rub…');
    api.event('cured'); act(api, 'verm_captain', 'stretch'); api.sfx('heal');
    await say(C, 'Ahhh! The horizon has stopped spinning! You have a healer\'s hands, my friend.', 'A captain always repays a kindness. Take this. It holds the secret art of Cut.');
    if (!api.count('hm_cut')) await api.item('hm_cut');
    api.mark('cut');
    await say(C, 'With that in your bag, your team can clear away small trees. No need to teach it to anyone.', 'There\'s a pesky one guarding the Vermilion Gym, if I recall. Now, if you\'ll excuse me, I hear there\'s a buffet.');
  } });
}
