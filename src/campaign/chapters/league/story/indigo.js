import { AREAS } from '../../../registry.js';
import { INDIGO } from '../layout/indigo.js';
import { stage } from './kit.js';
import { tam } from './quest.js';

const A = 'k_indigo', P = INDIGO.spots;

export function install(api) {
  const { G, say, flag } = api, K = stage(api);

  const shop = async () => {
    await say('Clerk', flag('champion') ? 'Shopping for the Champion! What an honor. What will it be?' : 'Last supplies before the Elite Four! Max Potions, revives, anything you need.');
    await G.openShop();
  };
  api.npc(A, 'lg_clerk', 'Clerk', 'clerk', P.clerk, { r: 3.6, label: 'Shop', talk: shop });
  api.npc('ind_center', 'lg_clerk2', 'Clerk', 'clerk', [-5.6, -3.4, 0.5], { r: 3.2, label: 'Shop', talk: shop });

  api.sign(A, 'lg_indsign', P.sign, 'INDIGO PLATEAU', 'Indigo Plateau, home of the Pokémon League. Beyond these steps, only the best remain.', P.sign[2]);

  api.once(A, 'lg_summit', [0, 60], 9, async () => {
    await K.approach('lg_herald', 2.4, 6);
    K.act('lg_herald', 'salute');
    await say('Herald', 'A new challenger emerges from Victory Road! Welcome to Indigo Plateau.',
      'Rest at the Pokémon Center on the west side and visit the supply stall to the east. Beyond the great doors, the Elite Four are waiting.');
  });
  api.talker(A, 'lg_herald', 'Herald', 'guard', P.herald, () => (flag('champion')
    ? 'All hail the Champion of Kanto! I\'ve been practicing that all morning.'
    : ['Lorelei, Bruno, Agatha and Lance. Four masters, one after another.', 'Each victory is recorded, so even if you fall you may return to where you left off. The League is strict, but fair.']));

  api.talker(A, 'lg_warden', 'League Warden', 'officer', P.warden, () => (flag('champion') ? 'The Elite Four would be glad to spar with you again, Champion.'
    : flag('lorelei') ? 'Your progress stands. The doors you have opened remain open.'
      : ['These doors open only for those who hold eight badges.', 'Earlier today another challenger went through. We haven\'t seen anyone come back out.']));

  AREAS[A].portals.e4_1.before = async () => {
    if (api.auto || flag('lg_entered') || flag('lorelei')) return true;
    if (!await api.ask('League Warden', 'The Elite Four wait inside. Are you ready to begin your challenge?')) { G.nudge(0, 2.5); return false; }
    api.mark('lg_entered');
    return true;
  };

  api.talker(A, 'lg_fan', 'Superfan Tilly', 'lass', P.rivalfan, () => (flag('champion')
    ? '{name}! Can I get your autograph? I\'ve already crossed out the other name on my banner.'
    : 'Did you see {rival} go in? So confident! So windswept! I made this banner on the way up.'));
  api.talker(A, 'lg_coach', 'Coach Marlow', 'coach', P.veteran, [
    'A word of advice. Lorelei\'s ice melts to Fire and cracks under Fighting. Bruno\'s fighters can\'t guard their minds against Psychic moves.',
    'Agatha\'s ghosts fear Psychic and Ground attacks. And Lance\'s dragons? Nothing cools them like Ice.',
  ]);
  api.npc(A, 'lg_tam2', 'Old Tam', 'oldman', P.keeper, { talk: () => tam(api, true) });
  api.talker(A, 'lg_painter', 'Painter Elodie', 'beauty', P.painter, ['From this ledge you can see all the way to the sea. I\'ve painted it two hundred times.', 'It has never once looked the same.']);
}
