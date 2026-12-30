import D from '../layout/route12.js';
import { F, flag, has } from '../common.js';

const A = 'k_route12', at = D.at;

export function story(api) {
  const { say } = api;
  const T = (id, ...a) => api.trainer(A, id, ...a);
  const sign = (id, title, text) => api.sign(A, 'fuch_' + id, at[id], title, text, at[id][2]);

  sign('sign12', 'ROUTE 12', 'Silence Bridge. South along the boardwalk to Routes 13, 14 and 15 and Fuchsia City.');
  sign('sign13', 'ROUTE 13', 'The fenced lanes. West to Fuchsia City. Please keep off the hedges.');
  sign('sign14', 'ROUTE 14', 'Windy pasture. Hold on to your hat.');
  sign('sign15', 'ROUTE 15', 'Fuchsia City ahead. Mind the tall grass.');

  api.talker(A, 'fuch_watcher12', 'Angler Moss', 'angler', at.watcher, () => flag(F.laxE)
    ? 'Quiet at last. They call it Silence Bridge, you know. Hard to tell with that snoring.'
    : has('pokeflute') ? ['That lump has been asleep on the pier for days. My best fishing spot is on the other side!', 'Is that a Poké Flute? Go on, give it a toot.']
    : ['A Snorlax fell asleep right across the pier. Nothing wakes it.', 'Old Mr. Fuji up in Lavender Town keeps a flute that could rouse a mountain. If only someone knew where he went.']);

  T('fuch_r1', 'Fisherman Wade', 'angler', at.fisher1, [['tentacool', 29], ['kingler', 30], ['golduck', 30]],
    'Shh! You are scaring the fish. Now you owe me a battle.', 'The one that got away. Again.', 'Patience catches more than bait does.', { turn: false });
  T('fuch_r2', 'Fisherman Bram', 'sailor', at.fisher2, [['magikarp', 30], ['seel', 30], ['gyarados', 31]],
    'Nobody crosses my stretch of planks for free!', 'Sunk without a trace.', 'I raised that Magikarp from a puddle. Show some respect.', { turn: false, must: 5, heal: 1 });
  api.talker(A, 'fuch_r3', 'Old Salt Dell', 'sailor', at.fisher3, ['Forty years I have fished off this pier.', 'Caught one boot and a great deal of perspective.']);

  api.npc(A, 'fuch_guru', 'Fishing Guru', 'oldman', at.guru, { talk: async () => {
    if (flag('fuch_guru')) return say('Fishing Guru', 'My brother fishes off the beach side of Fuchsia. Tell him I said his knots are sloppy.');
    await say('Fishing Guru', ['Do you like to fish?', 'Does not matter! Everyone likes a gift. I hooked these instead of dinner.']);
    api.mark('fuch_guru');
    await api.item('ultraball', 5);
  } });

  T('fuch_r4', 'Bird Keeper Perry', 'birdkeeper', at.bird1, [['pidgeotto', 30], ['fearow', 31]],
    'My flock spotted you three fences ago!', 'Clipped my wings.', 'These fences go on forever. I think the builder got paid by the post.');
  T('fuch_r5', 'Picnicker Alma', 'elle', at.lass, [['gloom', 30], ['weepinbell', 30], ['ponyta', 31]],
    'You are standing on my picnic blanket!', 'And there goes dessert.', 'There is a way around through the hedge maze if you like getting lost.');
  T('fuch_r6', 'Bird Keeper Soren', 'birdkeeper2', at.bird2, [['fearow', 31], ['pidgeot', 32]],
    'Feel that wind? Perfect flying weather. Perfect battling weather!', 'Blown clean off course.', 'Head west with the wind at your back.', { must: 7, heal: 1 });
  T('fuch_r7', 'Beauty Lila', 'beauty', at.beauty, [['wigglytuff', 32], ['persian', 32]],
    'Oh, a challenger. Try not to scuff my shoes.', 'How rude. Impressive, but rude.', 'Fuchsia is lovely this time of year. Everything is pink.');
  T('fuch_r8', 'Biker Gus', 'biker2', at.biker, [['koffing', 32], ['grimer', 32], ['machoke', 33]],
    'Wrong road, kid. This one is mine.', 'Wiped out!', 'The rest of the gang rides Cycling Road. Tell them Gus says... nothing. Forget it.');

  api.npc(A, 'fuch_camper', 'Kite Flier Tam', 'camper3', at.camper, { talk: async () => {
    await say('Kite Flier Tam', 'Long walk from Lavender, huh? Have a sandwich. I packed for twelve.');
    api.heal(); await say('', 'Your team feels refreshed!');
  } });

  api.mon(A, 'fuch_leek', 'farfetchd', at.farfetchd, { when: () => !flag('fuch_leek'), talk: async () => {
    api.cry(api.DEX.farfetchd.no);
    if (!await api.ask('', 'A Farfetch\'d brandishes its leek like a duelist. Accept the challenge?')) return;
    const r = await api.wild('farfetchd', 32, { biome: 'forest' });
    if (r === true || r === 'caught') api.mark('fuch_leek');
  } });
  api.mon(A, 'fuch_barpoke', 'slowbro', at.slowpoke, { talk: async () => { api.cry(api.DEX.slowbro.no); await say('', 'Slowbro has been sunbathing on this sandbar since before the boardwalk was built.'); } });
}
