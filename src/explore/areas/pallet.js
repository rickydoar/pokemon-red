// Pallet Town and Route 1: a loop around the eastern lake, a shrine grove under the great tree
// and a hidden way through the woods to a cove on the southeast coast.

const face = (x, z, tx, tz) => Math.atan2(tx - x, tz - z);

/** Anchors shared with the scenery in src/hd/world/trails/pallet.js. */
export const SITES = {
  orchard: [59, 123.5],
  stall: [61.2, 128.9],
  camp: [81, 101],
  lookout: [68, 79.5],
  meadow: [33, 82],
  post1: [71.2, 78],
  post2: [37.4, 78.3],
  gap: [74.8, 121],
  glade: [75.5, 153],
  cove: [66.5, 204],
  grove: [-34, 128.6],
  shrine: [-39.8, 128],
};

// ---------- the Lakeside Stamp Rally ----------
const CARD = 'xq_pallet_card', DONE = 'xq_pallet_done', BLESSED = 'xq_pallet_blessed';
const mark = (api, k) => { api.setFlag(k); api.G.dirty = true; };
const CLUE = 'Walk back toward the rally booth. Where the path bends, slip between the two rocks and follow the red poppies all the way to the sand.';

const STOPS = [
  {
    flag: 'xq_pallet_stamp1', stamp: 'Lookout Stamp', where: 'beside the lookout tower, past the angler\'s camp',
    q: 'Follow the shore with your eyes toward the high cliffs. What pours down from them into the stream?',
    opts: ['A landslide', 'A waterfall', 'A flock of Pidgey'], a: 1,
    hint: 'Not quite. A note below reads: "Listen for the roar beyond the wooden bridge."',
  },
  {
    flag: 'xq_pallet_stamp2', stamp: 'Hayfield Stamp', where: 'by the hay bales on the far side of the lake',
    q: 'How many round bales of hay are stacked up beside this post?',
    opts: ['Two', 'Four', 'Three'], a: 2,
    hint: 'Not quite. A note below reads: "Count every bale in the stack, top and bottom!"',
  },
];
const missing = (api) => STOPS.filter((s) => !api.flag(s.flag));

async function refresh(api, line) { api.heal(); await api.say('', line); }

async function host(api, f) {
  const who = f.name, left = missing(api);
  if (api.flag(DONE)) {
    await api.say(who, 'Back for another lap, champ? Have a cup of lemonade before you go.');
    return refresh(api, 'Your Pokémon feel refreshed!');
  }
  if (!left.length) {
    await api.say(who, api.flag(CARD) ? 'Both stamps! You really kept your eyes open out there.' : 'Wait, you\'ve already collected both rally stamps? You\'re a natural!', 'Every finisher gets a prize. Go on, pick one!');
    const pick = await api.choose(who, 'Which prize will you take?', [{ label: 'Psyduck (Lv. 5)', value: 'mon' }, { label: '2 Super Potions', value: 'heal' }, { label: '5 Poké Balls', value: 'balls' }]);
    mark(api, DONE);
    if (pick === 'mon') {
      await api.say(who, 'This Psyduck has been following me around the lake all week. I think it wants an adventure.');
      await api.giveMon('psyduck', 5, { met: 'Lakeside Loop' });
    } else if (pick === 'heal') await api.gotItem('superpotion', 2);
    else await api.gotItem('pokeball', 5);
    return refresh(api, 'Tilly pours lemonade for everyone. Your Pokémon feel refreshed!');
  }
  if (!api.flag(CARD)) {
    await api.say(who, 'Welcome to the Lakeside Stamp Rally! It\'s how we send new trainers off from Pallet Town.', 'Two stamp posts wait along the far shore. Answer the question on each one and you earn its stamp.');
    mark(api, CARD); api.sfx('item');
    await api.say('', 'You received a rally stamp card!');
    if (left.length < STOPS.length) await api.say(who, 'Oh, you\'ve already found one? Then you\'re halfway there!');
  }
  await api.say(who, left.length > 1 ? `Look for the first post ${left[0].where}, and the second ${left[1].where}.` : `Just one stamp to go. The post stands ${left[0].where}.`);
  await refresh(api, 'Tilly shares some lemonade. Your Pokémon feel refreshed!');
}

const stampPost = (s) => async (api) => {
  if (api.flag(s.flag)) return api.say('', `You've already earned the ${s.stamp} here.`);
  await api.say('', 'A rally stamp post. A question is pinned above three buttons.');
  // scripted playthroughs always take the first option
  const pick = api.G.autoDialog ? s.a : await api.choose('', s.q, s.opts.map((label, value) => ({ label, value })), { back: -1 });
  if (pick < 0) return;
  if (pick !== s.a) { api.sfx('back'); return api.say('', s.hint); }
  mark(api, s.flag); api.sfx('badge');
  const left = missing(api);
  await api.say('', `Ka-chunk! You earned the ${s.stamp}!`, left.length ? `One more post waits ${left[0].where}.` : 'Both stamps collected! Tilly will have a prize waiting at the rally booth.');
};

async function walt(api, f) {
  const who = f.name, k = 'xg_' + f.id;
  if (!api.flag(k)) {
    await api.say(who, 'Forty years at sea, and now I fish a lake. The Magikarp here are just as stubborn.');
    mark(api, k);
    await api.say(who, 'Take these. My knees are done with long walks through the grass.');
    await api.gotItem('repel', 2);
  }
  if (api.flag('x_pallet_shell') || api.flag('xg_pallet_sandshrew')) return api.say(who, 'Found my old boat, did you? She ran aground in a storm and I never had the heart to move her.');
  if (api.flag('xd_pallet_cove')) return api.say(who, 'So you found the gap in the woods! Keep following the poppies and you\'ll reach my old boat.');
  await api.say(who, 'My old boat still rests in a cove south of here. Hardly anyone knows the way.', CLUE);
}

async function shrine(api) {
  await api.say('', 'A weathered shrine rests in the shade of the great tree. Moss creeps over its stone base.');
  if (!await api.ask('', 'Offer a quiet wish for safe travels?')) return;
  api.heal();
  await api.say('', 'A warm breeze stirs the leaves overhead. Your Pokémon feel refreshed!');
  if (!api.flag(BLESSED)) {
    mark(api, BLESSED);
    await api.say('', 'Something left behind by an earlier traveler catches your eye.');
    await api.gotItem('ether', 1);
  }
}

const [ox, oz] = SITES.orchard, [cx, cz] = SITES.camp, [lx, lz] = SITES.lookout, [mx, mz] = SITES.meadow;
const [gx, gz] = SITES.glade, [vx, vz] = SITES.cove, [rx, rz] = SITES.grove, [sx, sz] = SITES.shrine;

export default {
  trails: [
    // Unnamed lead-ins keep the discovery banners off the main road.
    { id: 'pallet_turnoff', zone: 'route1', kind: 'loop', w: 2.8, path: 1.2, pts: [[3, 116.4], [9, 117.1], [14, 119.6], [19, 121.2], [24, 121]] },
    {
      id: 'pallet_lake', zone: 'route1', kind: 'loop', w: 2.8, path: 1.2, name: 'Lakeside Loop', sub: 'The long way round the water',
      pts: [[24, 121], [29, 119.8, 2.5], [32, 119.6, 2.6], [36, 119.6, 3.6], [41, 118.6, 2.6], [46, 118.2, 2.5], [51.5, 119.6, 3.2], [ox, oz, 7], [66, 121.6, 3],
        [71.5, 116.3, 2.6], [75, 109.5, 2.5], [78, 105.5, 3.2], [cx, cz, 6.2], [82, 96, 3.2], [82.6, 92.5, 2.5], [80, 87.5, 2.6], [75, 83],
        [lx, lz, 4.6], [59, 77.8, 2.6], [50, 78.4, 2.6], [42, 79.8, 2.6], [mx, mz, 5], [26, 80.8], [20, 80]],
      grass: [[36, 120.4, 3.2], [mx - 1, mz + 0.5, 4]],
      enc: [['pidgey', 2, 4, 4], ['rattata', 2, 4, 3], ['spearow', 3, 5, 3], ['mankey', 3, 5, 1.5]],
    },
    { id: 'pallet_return', zone: 'route1', kind: 'loop', w: 2.6, path: 1.0, pts: [[20, 80], [15, 79.4], [10, 79.6]] },
    {
      id: 'pallet_cove', zone: 'route1', kind: 'hidden', w: 2.2, name: 'Driftwood Cove', sub: 'A forgotten trail toward the sea',
      pts: [[71.5, 116.3], [...SITES.gap, 2.4], [75, 128], [74.5, 140], [gx, gz, 4.8], [73, 162], [74, 172], [73, 181], [70, 188, 2.3], [68, 194, 3.4], [vx, vz, 9]],
      grass: [[gx + 1, gz + 2.4, 3]],
      enc: [['nidoran', 3, 5, 4], ['oddish', 3, 5, 3], ['ekans', 3, 5, 2]],
    },
    { id: 'pallet_grove_path', zone: 'route1', kind: 'spur', w: 2.6, pts: [[-12, 121.5], [-20, 125.4]] },
    {
      id: 'pallet_grove', zone: 'route1', kind: 'spur', w: 2.6, dress: false, name: 'Great Tree Shrine', sub: 'In the shade of the great tree',
      pts: [[-20, 125.4], [-25, 127.8, 3.0], [-29, 128.5, 3.4], [rx, rz, 5.4]],
      grass: [[-30.5, 130.6, 2.6]],
      // [x, z, r, y]: a level shelf for the shrine on the hillside (read by src/hd/layout.js)
      terrace: [[sx + 1.0, sz + 0.1, 2.8, 2.9]],
      enc: [['caterpie', 2, 4, 4], ['oddish', 3, 5, 3], ['pidgey', 2, 4, 3]],
    },
  ],
  finds: [
    { id: 'pallet_bush', at: [19.6, 118.6], item: 'potion', hide: 'bush', yaw: -1.1, s: 1.3, clear: 3, text: 'You rustle through the leaves beside the path… Someone tucked this away for a new trainer!' },
    { id: 'pallet_flowers', at: [-14.5, 109], item: 'fullheal', hide: 'flowers', clear: 1.8 },
    { id: 'pallet_rock', at: [24.5, 107], item: 'potion', n: 2, hide: 'rock', yaw: -1.6, clear: 2 },
    { id: 'pallet_tree', at: [ox - 4.4, oz + 4], item: 'repel', n: 2, hide: 'tree', yaw: 2.3, clear: 2.4, text: 'You shake the little orchard tree… Something tumbles down from the branches!' },
    { id: 'pallet_crate', at: [cx + 1.2, cz + 5.4], item: 'revive', hide: 'crate', yaw: -2.4, clear: 1.8, text: 'You pry open an old tackle crate…' },
    { id: 'pallet_log', at: [54.5, 75.7], item: 'potion', n: 2, hide: 'log', yaw: 0.1, clear: 2.2 },
    { id: 'pallet_grass', at: [mx - 1.5, mz + 3.8], item: 'fullheal', hide: 'grass', clear: 1.5 },
    { id: 'pallet_stump', at: [gx - 3.4, gz - 2.6], item: 'superpotion', hide: 'stump', yaw: 1.6, s: 1.2, biome: 'forest', clear: 2 },
    { id: 'pallet_mushroom', at: [rx + 0.4, rz + 4.6], item: 'greatball', n: 2, hide: 'mushroom', yaw: 3.1, biome: 'forest', clear: 1.4 },
    { id: 'pallet_shell', at: [vx + 6.6, vz + 0.6], item: 'nugget', hide: 'shell', yaw: -1.8, s: 1.3, clear: 2, text: 'You turn over the big shell… Something heavy and golden rolls into the sand!' },
  ],
  folk: [
    { id: 'pallet_host', at: [ox - 0.8, oz + 3.2], yaw: face(ox - 0.8, oz + 3.2, ox - 6, oz - 2), name: 'Tilly', look: 'clerk2', clear: 1.5, script: host },
    ...STOPS.map((s, i) => ({ id: 'pallet_post' + (i + 1), at: SITES['post' + (i + 1)], name: 'stamp post', spot: true, label: 'Use stamp post', r: 2.6, clear: 1.2, script: stampPost(s) })),
    { id: 'pallet_walt', at: [cx - 2.6, cz - 0.4], yaw: face(cx - 2.6, cz - 0.4, cx, cz + 3), name: 'Old Walt', look: 'angler', clear: 1.5, script: walt },
    { id: 'pallet_shrine', at: [-36.8, 128.4], name: 'shrine', spot: true, label: 'Visit shrine', r: 3, clear: 1.5, script: shrine },
    {
      id: 'pallet_kip', at: [49.6, 121.3], yaw: face(49.6, 121.3, 50.5, 117), name: 'Youngster Kip', look: 'kid5', clear: 1.5,
      team: [['rattata', 3], ['pidgey', 3]], smart: 0.15, heal: true,
      pre: 'Hey! Nobody walks past my favorite lake without a battle!', post: 'Whoa, you\'re good! And you only just started?',
      after: 'I come here every day to skip stones. My record is four.',
    },
    {
      id: 'pallet_poppy', at: [61.5, 76.3], yaw: face(61.5, 76.3, 60, 80), name: 'Lass Poppy', look: 'lass4', clear: 1.5,
      team: [['oddish', 4], ['spearow', 5]], smart: 0.25, heal: true,
      pre: 'You took the scenic route too? Then let\'s have a scenic battle!', post: 'Oh no! I was too busy admiring the view.',
      after: 'From up here you can see all the way back to Pallet Town.',
    },
    { id: 'pallet_sandshrew', at: [vx + 0.5, vz + 4.6], yaw: 2.6, wild: ['sandshrew', 5], needs: 'dex', clear: 2, text: 'A Sandshrew is curled up in the warm sand beside a sandcastle. It uncurls and blinks at you.' },
  ],
};
