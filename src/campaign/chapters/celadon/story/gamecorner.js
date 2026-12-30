import { F } from '../layout/common.js';
import { AT } from '../layout/gamecorner.js';
import { coins, addCoins, coinPile } from './util.js';

const A = 'gamecorner';

export default function story(api) {
  const { say, flag, G } = api;

  api.grunt(A, 'cel_guard', AT.grunt, [['raticate', 25], ['koffing', 25]],
    ['Hey! This poster is off limits. I\'m guarding it with my life!', '…I mean, there\'s nothing behind it. Nothing at all. Move along!'],
    'Argh! The boss is going to hear about this!', { must: 4.5, turn: false });

  const open = () => flag(F.poster) || flag('scope');
  api.spot(A, 'cel_poster', 'Check poster', AT.poster, async () => {
    if (!flag('t_cel_guard')) return say('', 'The grunt won\'t let you near it.');
    await say('', 'A poster for a jackpot that never seems to pay out. One corner is peeling…', 'There\'s a switch behind the poster!');
    api.sfx('select'); api.event('poster'); api.sfx('push');
    await api.wait(0.8);
    api.mark(F.poster);
    await say('', 'The wall slides aside, revealing a staircase that plunges underground.');
  }, { when: () => !open(), r: 3.2 });

  // ---- prizes ----
  const PRIZES = [
    { id: 'mon1', mon: api.or('dratini', 'abra'), lv: 22, cost: 150 },
    { id: 'mon2', mon: api.or('scyther', 'mrmime'), lv: 26, cost: 300 },
    { id: 'tm', item: 'tm_icebeam', n: 1, cost: 250 },
    { id: 'candy', item: 'rarecandy', n: 2, cost: 120, again: true },
    { id: 'balls', item: 'ultraball', n: 5, cost: 100, again: true },
  ];
  const label = (p) => (p.mon ? `${api.DEX[p.mon].name} (Lv ${p.lv})` : `${p.n > 1 ? p.n + '× ' : ''}${api.ITEMS[p.item].name}`);
  api.npc(A, 'cel_prize', 'Prize Clerk', 'clerk2', AT.prize, { r: 3.8, talk: async () => {
    let text = 'Welcome to the prize counter!';
    for (;;) {
      const list = PRIZES.filter((p) => p.again || !(flag(F.prize + p.id) || (p.item && api.count(p.item))));
      const p = await api.choose('Prize Clerk', `${text} You have ${coins()} coins.`, [
        ...list.map((q) => ({ label: `${label(q)} · ${q.cost}`, value: q, off: coins() < q.cost })),
        { label: 'Buy 50 coins · ₽1000', value: 'buy', off: G.S.money < 1000 },
        { label: 'Leave', value: null }], { back: null });
      if (!p) return;
      if (p === 'buy') {
        if (G.S.money < 1000) return;
        G.S.money -= 1000; addCoins(api, 50); G.refreshHud();
      } else {
        if (coins() < p.cost) return;
        addCoins(api, -p.cost); api.setFlag(F.prize + p.id); api.event('prize');
        if (p.mon) await api.giveMon(p.mon, p.lv); else await api.item(p.item, p.n);
      }
      if (api.auto) return;
      text = 'A fine choice!';
    }
  } });

  api.npc(A, 'cel_host', 'Host', 'gambler', AT.host, { talk: async () => {
    if (!flag(F.welcome)) {
      await say('Host', 'First time at the Game Corner? Here, a handful of coins to get you started.');
      api.setFlag(F.welcome); addCoins(api, 50);
      return say('Host', 'Folks drop coins all over this city. Trade them at the counter on the left. No wagering required!');
    }
    await say('Host', flag('scope') ? 'Business is booming now that those thugs in black have cleared out.' : 'That fellow in the back corner gives me the creeps. He hasn\'t played a single game all week.');
  } });

  api.spot(A, 'cel_cabinet', 'Play the cabinet', AT.cabinet, async () => {
    if (flag(F.jackpot)) { api.sfx('blip'); api.event('spin'); return say('', 'The reels spin and land on three lemons. The machine has paid out all it will today.'); }
    await say('', 'A cabinet blinks invitingly: "ONE FREE SPIN PER CUSTOMER."');
    api.sfx('coin'); api.event('spin'); await api.wait(1); api.sfx('level');
    api.setFlag(F.jackpot); addCoins(api, 60);
    await say('', 'Three stars in a row! Coins clatter into the tray.');
  });

  const lines = ['Coins glint between the floor tiles.', 'A little stack of coins sits forgotten by the wall.', 'Someone\'s lucky stash rolled under a cabinet.'];
  AT.coins.forEach((p, i) => coinPile(api, A, 'g', i, p, 30, lines[i]));

  api.talker(A, 'cel_gamer1', 'Regular', 'gambler2', AT.gamer1, 'Shh. I\'m on a streak. Forty losses in a row. That\'s a kind of streak.');
  api.talker(A, 'cel_gamer2', 'Gamer', 'kid4', AT.gamer2, 'I swear the floor hums at night, like there\'s a whole other building underneath us.');
  api.talker(A, 'cel_gamer3', 'Angler', 'angler', AT.gamer3, 'Fishing, slots… it\'s all waiting for a bite that never comes.');
  api.talker(A, 'cel_lucky', 'Lucky Lou', 'gentleman2', AT.lucky, ['They say the rarest prizes here are Pokémon you won\'t find in any grass nearby.', 'Save up three hundred coins and see for yourself.']);
}
