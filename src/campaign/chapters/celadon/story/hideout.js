import { F } from '../layout/common.js';
import { AT as H1 } from '../layout/hideout1.js';
import { AT as H2 } from '../layout/hideout2.js';
import { addCoins, keyItem } from './util.js';

export default function story(api) {
  const { say, flag } = api;
  const live = () => !flag('scope');
  const grunt = (area, id, at, team, pre, post, o = {}) => api.grunt(area, id, at, team, pre, post, { when: live, turn: false, ...o, then: async () => { addCoins(api, 25); await o.then?.(); } });

  // ---------- upper floor ----------
  const U = 'hideout1';
  grunt(U, 'cel_h1', H1.g1, [['drowzee', 24], ['machop', 24]], 'An intruder?! Who left the poster unlocked?', 'I\'m too dizzy from those floor tiles for this…', { must: 5 });
  grunt(U, 'cel_h5', H1.g5, [['raticate', 25], ['golbat', 25]], 'You made it across the spinner floor? Nobody makes it across the spinner floor!', 'Even I get lost in there…', { must: 6, heal: 1 });
  grunt(U, 'cel_h3', H1.g3, [['arbok', 25], ['machop', 25]], 'Looking for the Lift Key? You\'ll have to get past me first!', 'Fine! It\'s in the office. I never liked that guy anyway.', { look: 'rocket2', must: 4 });
  grunt(U, 'cel_h4', H1.g4, [['koffing', 26], ['drowzee', 26]], 'I\'m in charge of the Lift Key. Very important job. Very shiny key.', 'No! My one responsibility!', {
    must: 7, then: async () => { await say('', 'The grunt dropped something shiny while fleeing!'); },
  });
  api.pickup(U, F.key, H1.key, 'liftkey', 1, { when: () => flag('t_cel_h4') && !api.count('liftkey') && live(), label: 'Pick up Lift Key', r: 2.8, then: async () => { api.event('lift'); api.mark(F.key); } });
  api.spot(U, 'cel_notes', 'Read memo', H1.notes, () => say('', 'MEMO TO ALL GRUNTS: To cross the spinner hall, take the middle arrow, then the arrow in the north-west corner of that pad, then north. Stop getting lost. — Management'));
  api.spot(U, 'cel_board', 'Read notice board', H1.board, () => say('', 'OPERATION SILPH: Phase one complete. The Scope stays with the Boss on the lowest floor, B4F. Lift Key held by the east office.'));
  api.npc(U, F.captive, 'Nervous Clerk', 'aide', H1.scientist, { talk: async () => {
    if (!flag(F.captive)) {
      await say('Nervous Clerk', 'You\'re not one of them? Thank goodness! They dragged me down from the store to count their coins.', 'Here, take these. They won\'t miss them.');
      api.setFlag(F.captive); addCoins(api, 100);
      return say('', 'The clerk presses a heavy pouch of prize coins into your hands.');
    }
    await say('Nervous Clerk', flag('scope') ? 'Is it safe now? I\'ll head home as soon as my knees stop shaking.' : 'I\'ll hide here until it\'s quiet. Please be careful down there.');
  } });

  // ---------- lower floor ----------
  const L = 'hideout2';
  const unlock = async () => {
    if (flag(F.door) || !flag('t_cel_h8') || !flag('t_cel_h9')) return;
    api.event('door'); api.sfx('push');
    const b = api.G.area.camp?.blocks.find((q) => q.id === 'cel_bossdoor'), v = b && api.G.area.blockViews?.get(b);
    if (v) await v.clear();
    api.mark(F.door);
    await say('', 'With both guards beaten, the security door grinds open.');
  };
  grunt(L, 'cel_h6', H2.g1, [['sandslash', 26], ['arbok', 26]], 'Hey, the barracks are for napping! Get out!', 'I\'ll just… nap somewhere else.');
  grunt(L, 'cel_h8', H2.g3, [['golbat', 27], ['hypno', 27]], 'This door stays shut. Boss\'s orders!', 'My half of the switch…!', { must: 6, then: unlock });
  grunt(L, 'cel_h9', H2.g4, [['machoke', 27], ['raticate', 27]], 'You think you can just waltz in on the Boss?', 'We\'re finished…', { look: 'rocket2', must: 6, heal: 1, then: unlock });
  // recover if the door flag was ever missed
  api.onEnter(L, () => (!flag(F.door) && flag('t_cel_h8') && flag('t_cel_h9') ? unlock : null));

  api.boss({
    area: L, id: 'cel_giovanni', flag: F.boss, name: 'Giovanni', title: 'Rocket Boss Giovanni', look: 'giovanni', at: H2.boss, biome: 'hideout', must: 8,
    when: () => !flag(F.boss) && live(),
    team: [
      ['onix', 26, ['rockslide', 'bulldoze', 'crunch', 'screech']],
      ['rhyhorn', 27, ['bulldoze', 'rockthrow', 'takedown', 'rockslide']],
      ['kangaskhan', 30, ['bodyslam', 'crunch', 'firepunch', 'leer']],
    ],
    intro: ['So. You are the child who has been trampling through my hideout.',
      'I am Giovanni. Team Rocket answers to me, and soon all of Kanto will do the same.',
      'Pokémon are tools for profit and power. Allow me to demonstrate.'],
    win: ['…Impossible. Beaten by a mere child.', 'Keep this trinket. Team Rocket has no more use for it, and I have larger plans.', 'We will meet again. Remember that.'],
    then: async () => { api.event('boss'); await say('', 'Giovanni vanished into the shadows, leaving something behind on the carpet.'); },
  });
  api.mon(L, 'cel_persian', 'persian', H2.persian, { when: () => !flag(F.boss) && live(), label: 'Eye Persian', talk: async () => { api.cry(api.DEX.persian.no); await say('', 'Persian regards you with bored, golden eyes.'); } });

  api.pickup(L, F.scope, H2.scope, 'silphscope', 1, { when: () => flag(F.boss) && live(), label: 'Pick up Silph Scope', r: 3, then: async () => {
    api.event('scope'); api.mark('scope');
    await say('', 'Through the Silph Scope, hidden shapes come into focus. This could unmask the ghost in Pokémon Tower!', 'The hum of the spinner floors dies away, and a service lift lights up in the corner of the office.');
  } });
  api.spot(L, 'cel_escape', 'Ride service lift up', H2.exit, async () => {
    if (!await api.ask('', 'Ride the service lift back to the surface?')) return;
    const p = api.G.campaign.AREAS.k_celadon.portals.gamecorner;
    await api.warp('k_celadon', p.spawn.x, p.spawn.z, p.yaw);
  }, { when: () => flag('scope') });
  api.spot(L, 'cel_plans', 'Study the plans', H2.plans, () => say('', 'Blueprints of Silph Co. cover the table. One line is circled in red: "MASTER BALL — seize at any cost."'));

  // A finished step always leaves its item in the bag.
  for (const a of ['k_celadon', U, L]) api.onEnter(a, () => (flag('scope') && !api.count('silphscope') ? () => keyItem(api, 'silphscope') : null));
}
