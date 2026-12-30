import { F } from '../layout/common.js';
import { AT } from '../layout/store.js';
import { counter } from './util.js';

const A = 'cel_mart';

export default function story(api) {
  const { say, flag } = api;
  api.talker(A, 'cel_greeter', 'Concierge', 'clerk2', AT.greeter, () => [
    'Welcome to the Celadon Department Store! Trainer supplies to your left, evolution stones to your right.',
    flag('tea') ? 'Technical Machines and refreshments are at the back. Do enjoy your visit.' : 'Looking for a drink? Our tea sold out this morning. Granny Hana at the mansion next door brews the best in town.',
  ]);
  api.npc(A, 'cel_clerk', 'Supplies Clerk', 'clerk', AT.clerk, { r: 3.8, talk: async () => { await say('Supplies Clerk', 'Everything a trainer needs, at city prices!'); await api.G.openShop(); } });
  api.npc(A, 'cel_stones', 'Gem Dealer', 'merchant', AT.stones, { r: 3.8, talk: async () => {
    if (flag(F.eevee) && !flag(F.stone)) {
      await say('Gem Dealer', 'Is that Granny Hana\'s Eevee with you? She told me to expect you. Your first stone is on the house!');
      const s = await api.choose('Gem Dealer', 'Which stone will it be?', [
        { label: 'Water Stone (Vaporeon)', value: 'waterstone' }, { label: 'Thunder Stone (Jolteon)', value: 'thunderstone' }, { label: 'Fire Stone (Flareon)', value: 'firestone' },
        { label: 'I\'ll decide later', value: null }], { back: null });
      if (s) { api.setFlag(F.stone); await api.item(s); api.mark(F.stone); }
    }
    await counter(api, 'Gem Dealer', 'Stones to unlock hidden potential.', [['waterstone', 2100], ['thunderstone', 2100], ['firestone', 2100], ['leafstone', 2100], ['moonstone', 2100]]);
  } });
  api.npc(A, 'cel_tms', 'TM Specialist', 'nerd2', AT.tms, { r: 3.8, talk: () => counter(api, 'TM Specialist', 'Techniques you may have missed on the road. Each disc works forever.', [['tm_brickbreak', 8000], ['tm_shadowball', 10000], ['tm_swordsdance', 10000]]) });
  api.npc(A, 'cel_drinks', 'Soda Jerk', 'kid3', AT.drinks, { r: 3.8, talk: () => counter(api, 'Soda Jerk', 'Ice-cold bundles from the rooftop machines!', [['superpotion', 1800, 3], ['hyperpotion', 3000, 3], ['fullheal', 600, 3], ['ether', 1400, 2]]) });
  api.talker(A, 'cel_shop1', 'Shopper', 'beauty', AT.shopper1, 'I came in for one Potion. I am leaving with six hats. This store is dangerous.');
  api.talker(A, 'cel_shop2', 'Collector', 'oldman', AT.shopper2, ['A Leaf Stone turns Gloom into Vileplume and Weepinbell into Victreebel.', 'Erika keeps a whole drawer of them. Or so the rumour goes.']);
  api.spot(A, 'cel_directory', 'Read directory', AT.directory, () => say('', 'STORE DIRECTORY — West: Trainer\'s Market. East: Evolution Stones. North: TM Corner and Refreshments. Upper floors: closed for restocking.'));
}
