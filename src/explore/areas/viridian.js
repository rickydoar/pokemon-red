// Viridian City, Route 22 and Route 2. See ../trails.js for the format.
// Territory: x -150..115, z -56..46. The Pokédex gate closes z < -22, so both trails that cross it run due north.

/** Clearings shared with the scenery in src/hd/world/trails/viridian.js: [x, z, r, bearing of the focal point in degrees]. */
export const SITES = {
  meadow: [50, 1, 8.5, -100],
  landing: [63, -35, 7.5, -15],
  tower: [92, 10, 8.5, -85],
  hollow: [90, -40, 7.5, -60],
  camp: [-28.5, -36.5, 8, -100],
};
/** Point `d` metres from a clearing's centre, `deg` degrees clockwise from its focal point. */
export function around(site, deg, d) {
  const [x, z, , b] = SITES[site], a = ((b + deg) * Math.PI) / 180;
  return [+(x + Math.cos(a) * d).toFixed(2), +(z + Math.sin(a) * d).toFixed(2)];
}
const yaw = (x, z, tx, tz) => +Math.atan2(tx - x, tz - z).toFixed(2);
/** `{ at, yaw }` for someone standing in a clearing and facing its centre. */
const stand = (site, deg, d) => { const at = around(site, deg, d); return { at, yaw: yaw(at[0], at[1], SITES[site][0], SITES[site][1]) }; };

const mark = (api, k) => { api.setFlag('xq_viridian_' + k); api.G.dirty = true; };
const has = (api, k) => api.flag('xq_viridian_' + k);

// ---------- The stolen bell ----------
// A Spearow took Marigold's brass bell to the old watchtower and hid it in one of three nests.
// Marigold and the Bug Catcher on the way both say which one; a wrong guess only costs a hint.

const NESTS = {
  low: 'The low nest holds three bottle caps and a very offended beetle.',
  middle: 'The middle nest is full of string, a spoon and somebody\'s left shoelace.',
};
const HOLLOW_CLUE = 'One more secret. On the far side of Willowmere, just before you reach the angler\'s hut, bluebells wander off east between two mossy boulders. Follow them.';

async function marigold(api, f) {
  const who = f.name;
  if (has(api, 'done')) return api.say(who, 'Hear that? Every Oddish in the meadow came running when I rang it.', api.flag('xd_viridian_hollow') ? 'So you found Bluebell Hollow! Keep it our little secret.' : HOLLOW_CLUE);
  if (has(api, 'bell')) {
    await api.say(who, 'My bell! You went all the way out to that old tower for me?', 'Grandpa hung it here the year he planted the first clover. I can\'t thank you enough.');
    api.sfx('level');
    await api.say('', 'Marigold rings the brass bell. Leaves rustle all across the meadow.');
    const pick = await api.choose(who, 'Please, take something from my stores. What would help you most?', [
      { label: '3 Great Balls', value: 'balls' }, { label: '2 Revives', value: 'revive' }, { label: '3 Super Potions', value: 'potion' },
    ]);
    mark(api, 'done');
    await api.gotItem(...{ balls: ['greatball', 3], revive: ['revive', 2], potion: ['superpotion', 3] }[pick]);
    return api.say(who, HOLLOW_CLUE);
  }
  if (has(api, 'asked')) return api.say(who, 'The old watchtower is at the end of the path heading east, past the great tree.', 'Remember: that Spearow always stashes its best prize in the highest nest, where the sun hits first.');
  await api.say(who, 'Welcome to Honeybell Meadow! I keep the hives that supply the Viridian market.', 'Or I would be keeping them, if a cheeky Spearow hadn\'t snatched my brass bell. I ring it to call my Oddish helpers home.');
  mark(api, 'asked');
  await api.say(who, 'It flew east, toward the old watchtower. That bird keeps three nests in the ruins.', 'It always stashes its best prize in the highest nest, the one the morning sun hits first. Could you fetch my bell back?');
}

async function nests(api) {
  if (has(api, 'bell')) return api.say('', 'Three untidy nests sit in the old wall. The highest one is empty now.');
  await api.say('', 'Three Spearow nests are wedged into the broken wall, one above another.');
  if (!has(api, 'asked')) await api.say('', 'The stones leading up to the top nest are worn smooth by claws.');
  const pick = await api.choose('', 'Which nest will you search?', [
    { label: 'The low nest', value: 'low' }, { label: 'The middle nest', value: 'middle' }, { label: 'The highest nest', value: 'high' }, { label: 'Leave them be', value: null },
  ], { back: null });
  if (!pick) return;
  api.sfx('rustle');
  if (pick !== 'high') return api.say('', NESTS[pick], 'From somewhere higher up, you hear a faint metallic chime.');
  mark(api, 'bell'); api.sfx('item');
  await api.say('', 'You found a brass bell! A little honeybee is engraved on its side.', has(api, 'asked') ? 'Marigold will want this back.' : 'This must belong to the beekeeper in Honeybell Meadow.');
}

async function veteran(api, f) {
  const who = f.name;
  if (!has(api, 'camp')) {
    mark(api, 'camp');
    await api.say(who, 'Forty years ago I pitched my tent right here, dreaming of the League. I never did get past that gate.', 'Now I patch up the youngsters who still might. Sit a moment.');
  } else await api.say(who, 'Back for another round? Sit, sit.');
  api.heal();
  await api.say('', 'Your Pokémon feel refreshed!');
  if (!has(api, 'gift')) {
    mark(api, 'gift');
    await api.say(who, 'Take these for the road. Brock\'s rocks in Pewter laugh at weak hits, so train a Mankey or two while you\'re out here.');
    await api.gotItem('pokeball', 5);
  }
}

export default {
  trails: [
    {
      id: 'viridian_meadow', zone: 'viridian', kind: 'loop', w: 3, name: 'Honeybell Meadow', sub: 'Where Viridian\'s honey comes from',
      pts: [[19.5, 2], [28, 2.6], [35, 2.4], [40.5, 1.6, 3.2], [45, 1.2, 5.5], [50, 1, 8.5]],
    },
    {
      // Crosses the Pokédex gate (z = -22) heading due north.
      id: 'viridian_lake', zone: 'route2', kind: 'loop', w: 3, name: 'Willowmere Shore', sub: 'The long way round to the forest',
      pts: [[50, 1], [57, -1.5, 3.2], [61.5, -7, 3.2], [62.5, -14, 3.4], [62.5, -19], [62.5, -26], [62.8, -30.5, 5.5], [63, -35, 7.5], [61.5, -40, 4.5], [58.5, -44.5, 3.2], [53, -49], [44, -51, 2.8], [34, -50.8, 2.8], [25, -49.5, 4.2], [15, -49.3, 3], [3, -49]],
      grass: [[25, -51, 3.6]],
      enc: [['psyduck', 4, 6, 3], ['pidgey', 4, 5, 3], ['oddish', 4, 6, 2], ['caterpie', 4, 5, 2]],
    },
    {
      id: 'viridian_tower', zone: 'viridian', kind: 'spur', w: 3, name: 'Watchtower Trail', sub: 'Ivy keeps watch here now',
      pts: [[50, 1], [56, 6.5, 3], [63, 9, 3], [70, 12.5, 4.5], [75, 20, 3.2], [79, 27, 3], [86, 29.5, 3], [91, 26, 3], [92, 19, 3.6], [92, 10, 8.5]],
      grass: [[70.5, 12, 3.6]],
      enc: [['oddish', 3, 5, 3], ['spearow', 3, 5, 3], ['nidoran', 4, 5, 2], ['weedle', 3, 5, 2]],
    },
    // The way in stays unnamed so the banner waits until the hollow itself.
    { id: 'viridian_gap', zone: 'route2', kind: 'hidden', w: 2.2, pts: [[62.5, -26], [69, -25.8], [75.5, -27], [80.5, -30.5]] },
    {
      id: 'viridian_hollow', zone: 'route2', kind: 'hidden', w: 2.2, name: 'Bluebell Hollow', sub: 'Old stones hum in the quiet',
      pts: [[80.5, -30.5], [83.5, -33.8], [86, -36, 3.5], [90, -40, 7.5]],
      grass: [[...around('hollow', 95, 5), 3]],
      enc: [['oddish', 5, 6, 3], ['paras', 5, 6, 3], ['jigglypuff', 5, 6, 1.5]],
    },
    {
      // Also crosses the Pokédex gate heading due north.
      id: 'viridian_camp', zone: 'route22', kind: 'spur', w: 3, name: 'Hopefuls\' Camp', sub: 'Where challengers train for the League',
      pts: [[-35, 12.5], [-35.5, 4], [-33.5, -4], [-31.5, -11, 4], [-31, -17], [-31, -26], [-30, -31, 5], [-28.5, -36.5, 8]],
      grass: [[-30, -11, 3.4]],
      enc: [['mankey', 4, 6, 4], ['nidoran', 4, 6, 3], ['spearow', 4, 5, 2], ['sandshrew', 4, 6, 1.5]],
    },
  ],
  finds: [
    // near the main road
    { id: 'viridian_f_road22', at: [-68, 27.7], item: 'pokeball', n: 3, hide: 'rock', yaw: 3.14, clear: 1.8, text: 'A hopeful trainer must have stashed these behind the rock…' },
    { id: 'viridian_f_road2', at: [-10.9, -38.8], item: 'potion', n: 2, hide: 'stump', yaw: 1.57, clear: 1.6 },
    { id: 'viridian_f_mart', at: [29.6, 7.5], item: 'fullheal', n: 2, hide: 'crate', yaw: -1.57, text: 'This crate behind the Mart was never unpacked…' },
    // along the trails
    { id: 'viridian_f_meadow', ...stand('meadow', -135, 7.2), item: 'potion', n: 2, hide: 'flowers', clear: 2, text: 'Bees drift lazily aside as you part the clover…' },
    { id: 'viridian_f_shore', ...stand('landing', -135, 6.6), item: 'greatball', n: 2, hide: 'shell', clear: 1.8, text: 'A big river mussel lies half buried in the sand…' },
    { id: 'viridian_f_bank', at: [59.9, -13], item: 'repel', n: 2, hide: 'bush', yaw: 1.57, clear: 2 },
    { id: 'viridian_f_log', at: [77.3, 19.2], item: 'ether', hide: 'log', yaw: -1.05, clear: 2 },
    { id: 'viridian_f_tower', at: around('tower', 75, 6.5), item: 'revive', clear: 1.5 },
    { id: 'viridian_f_hollow', ...stand('hollow', -80, 6.3), item: 'rarecandy', hide: 'mushroom', clear: 1.8, text: 'The mushroom cap glows faintly as you lift it…' },
    { id: 'viridian_f_camp', at: [-28.6, -10.6], item: 'superpotion', hide: 'grass', yaw: -1.7, text: 'Someone dropped their training kit in the grass…' },
  ],
  folk: [
    { id: 'viridian_marigold', ...stand('meadow', -30, 4.6), name: 'Beekeeper Marigold', look: 'gardener', clear: 1.5, script: marigold },
    { id: 'viridian_nests', at: around('tower', 22, 4.4), name: 'Spearow nests', spot: true, label: 'Search nests', r: 3, clear: 1, script: nests },
    { id: 'viridian_veteran', ...stand('camp', -24, 4.8), name: 'Old Hollis', look: 'oldman', clear: 1.5, script: veteran },
    {
      id: 'viridian_jiggly', ...stand('hollow', -60, 1.6), wild: ['jigglypuff', 6], needs: 'dex', biome: 'forest', clear: 1.5,
      text: 'A Jigglypuff is humming to the standing stones, and the stones seem to hum back.',
      after: 'The hollow falls quiet. A few bluebells are still swaying.',
    },
    {
      id: 'viridian_t_lake', ...stand('landing', 20, 3.8), name: 'Picnicker Wren', look: 'lass3', needs: 'dex', biome: 'river', clear: 1.5,
      team: [['psyduck', 5], ['pidgey', 5]],
      pre: 'You took the scenic route too? Then you have time for a battle!', post: 'My picnic plans are ruined!',
      after: 'The angler who owns this hut swears the bluebells down the shore lead somewhere. I think he just naps too much.',
    },
    {
      id: 'viridian_t_tower', at: [94.3, 18.6], yaw: yaw(94.3, 18.6, 91, 25), name: 'Bug Catcher Tobin', look: 'bug3', needs: 'dex', clear: 1.5,
      team: [['caterpie', 4], ['weedle', 4], ['paras', 5]],
      pre: 'Shh! The ruins are crawling with bugs. Battle me quietly!', post: 'That was not quiet at all.',
      after: 'A Spearow keeps three nests in that broken wall. It always puts the shiniest thing in the top one.',
    },
    {
      id: 'viridian_t_camp', ...stand('camp', 95, 3.6), name: 'Youngster Dace', look: 'kid3', needs: 'dex', clear: 1.5, gift: ['potion', 3],
      team: [['mankey', 5], ['nidoran', 6]],
      pre: 'Welcome to Hopefuls\' Camp! New arrivals have to spar. Those are the rules!', post: 'Okay, you\'re League material. Take these, champ!',
      after: 'I\'m doing a hundred more laps before I try that gate again.',
    },
    { id: 'viridian_s_meadow', at: [33, 4.8], yaw: -2.2, sign: 'HONEYBELL', clear: 1.5, text: 'Honeybell Meadow, straight ahead. North around Willowmere to Route 2. East to the old watchtower.' },
    { id: 'viridian_s_lake', at: [14, -46.9], yaw: -2.3, sign: 'WILLOWMERE', clear: 1.5, text: 'Willowmere Shore. Follow the water east and south to reach Viridian City.' },
    { id: 'viridian_s_camp', at: [-38, 2.5], yaw: 0.4, sign: 'CAMP', clear: 1.5, text: 'Hopefuls\' Camp, north along the lake. Sparring partners welcome. Bring grit.' },
  ],
};
