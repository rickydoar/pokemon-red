// Route 25. See ../trails.js for the format.
import { around, route, disc, stand, mark } from './cerulean.js';

/** Clearings and landmarks, shared with the scenery in src/hd/world/trails/cape.js. */
export const SPOT = { meadow: [285, -341], cove: [318, -343], shrine: [247, -337], camp: [259, -370], bluff: [335, -371], fork: [269, -347], bend: [299, -352] };
const { meadow: M, cove: V, shrine: H, camp: K, bluff: B } = SPOT;
Object.assign(SPOT, {
  stall: around(M, 238, 6), chest: around(H, 235, 4.2), altar: around(H, 235, 9.4),
  tide: around(V, 15, 5.4), ember: around(K, 205, 6), fire: around(K, 300, 3.8), tent: around(K, 305, 8),
  scope: around(B, 90, 4.6),
});

export const QUEST = { tide: 'xq_cape_tide', ember: 'xq_cape_ember', open: 'xq_cape_open' };
const Q = QUEST;
const MARKS = ['Sun', 'Moon', 'Wave', 'Star'];
const CODE = ['Wave', 'Star', 'Moon'];

const clue = (k, lines) => async (api) => { await api.say('', lines); if (!api.flag(k)) { api.sfx('select'); mark(api, k); } };

async function chest(api) {
  if (api.flag(Q.open)) return api.say('', 'The old shrine chest stands empty. A few cherry petals have settled inside.');
  await api.say('', 'A lacquered chest rests before the shrine. Three brass dials seal it, each carved with a sun, a moon, a wave and a star.');
  await api.say('', 'Words run along the lid: "The tide tells the first. The embers in the north tell the rest."');
  if (!await api.ask('', 'Try the dials?')) return;
  const set = [];
  for (const n of ['first', 'second', 'third']) {
    const v = await api.choose('', `Turn the ${n} dial to…`, [...MARKS, { label: 'Leave it', value: null }], { back: null });
    if (!v) return;
    api.sfx('select'); set.push(v);
  }
  if (set.some((v, i) => v !== CODE[i])) { api.sfx('debuff'); return api.say('', `${set.join(', ')}… The dials rattle and spin back to where they started.`); }
  api.sfx('door'); mark(api, Q.open);
  await api.say('', 'Click, click, click! The lid swings open.');
  await api.gotItem('nugget', 1);
  await api.gotItem('ether', 1);
}

export default {
  trails: [
    {
      id: 'r25_loop', zone: 'route25', kind: 'loop', w: 3.2, sharp: true, name: 'Kitewind Loop', sub: 'Where the cape catches the breeze',
      pts: route(3.2, [[292.5, -308, 2.6], [291, -317], [288, -327, 4], disc(M, 8.5), [292, -349], SPOT.bend, [308, -350], disc(V, 7.5), [320.8, -331], [320.6, -324], [318.2, -317, 2.8], [317.8, -312, 2.6]]),
      grass: [[288.3, -326, 4]],
      enc: [['pidgey', 12, 14, 3], ['oddish', 12, 14, 3], ['abra', 12, 14, 2], ['nidoran', 12, 14, 2], ['pidgeotto', 15, 16, 0.8]],
    },
    {
      id: 'r25_west', zone: 'route25', kind: 'spur', w: 3, sharp: true, name: 'Lantern Shrine', sub: 'An old shrine behind the pagoda hill',
      pts: route(3, [around(M, 300, 5), [275, -346.5], SPOT.fork, [260, -346.5], [253, -342.5], disc(H, 8)]),
    },
    {
      id: 'r25_north', zone: 'route25', kind: 'spur', w: 2.8, sharp: true, name: 'Ember Hollow', sub: 'Woodsmoke in the northern hills',
      pts: route(2.8, [SPOT.fork, [269.5, -356, 3.6], [266, -364], disc(K, 8)]),
      grass: [[269.3, -356.5, 3.6]],
      enc: [['mankey', 13, 15, 3], ['paras', 13, 15, 2], ['geodude', 13, 15, 2], ['raticate', 15, 16, 1], ['pikachu', 13, 15, 0.7]],
    },
    {
      id: 'r25_bluff', zone: 'route25', kind: 'hidden', w: 2.2, sharp: true, name: 'Starwatch Bluff', sub: 'Bill comes here to think',
      pts: route(2.2, [SPOT.bend, [301, -359], [307, -366], [318, -370], [327, -371], disc(B, 7)]),
    },
  ],
  finds: [
    { id: 'r25_road', at: [330, -299.5], item: 'superpotion', hide: 'flowers', text: 'A bottle lies in the daisies, half hidden by the petals.' },
    { id: 'r25_meadow', at: around(M, 105, 7.3), item: 'greatball', n: 2, hide: 'bush', text: 'Tangled in the bush with a snapped kite string…' },
    { id: 'r25_cove', at: around(V, 120, 5.6), item: 'revive', hide: 'shell' },
    { id: 'r25_tree', at: [260, -348.7], item: 'repel', n: 2, hide: 'tree' },
    { id: 'r25_log', at: around(H, 160, 6.8), item: 'ether', hide: 'log', yaw: 0.6 },
    { id: 'r25_shroom', at: around(K, 65, 6.8), item: 'fullheal', hide: 'mushroom' },
    { id: 'r25_star', at: around(B, 20, 5.8), item: 'waterstone', hide: 'crystal', text: 'The crystals hum faintly. One of them comes loose in your hand.' },
  ],
  folk: [
    {
      id: 'r25_kid', ...stand(around(M, 208, 4), M), name: 'Kite Flyer Pip', look: 'kid3', clear: 1.6,
      lines: ['Best wind in Kanto! My kite snapped its string yesterday and sailed off north.', 'I chased it to the top of this loop, where two big rocks lean together. There\'s a gap between them with purple flowers.', 'Bill was up there with a telescope. He told me a Pidgeotto nests up on that bluff!'],
    },
    {
      id: 'r25_camper', ...stand(around(K, 232, 3.4), around(K, 130, 6)), name: 'Camper Juniper', look: 'camper2', heal: true, clear: 1.6,
      lines: ['Pull up a log. The kettle\'s on and there\'s room by the fire for your Pokémon.', 'See that carved stone by the tents? Old shrine keepers left it. I think it goes with the chest down the west path.'],
    },
    { id: 'r25_chest', at: SPOT.chest, name: 'shrine chest', spot: true, label: 'Open shrine chest', r: 2.8, clear: 1.5, script: chest },
    { id: 'r25_tide', at: SPOT.tide, name: 'carved stone', spot: true, label: 'Read carved stone', r: 2.8, clear: 1.4, script: clue(Q.tide, ['A weathered stone faces the bay. A wave is carved deep into it.', '"First comes the Wave, which carried us to this shore."']) },
    { id: 'r25_ember', at: SPOT.ember, name: 'carved stone', spot: true, label: 'Read carved stone', r: 2.8, clear: 1.4, script: clue(Q.ember, ['Soot darkens this carved stone, but the marks are still clear.', '"Second, the Star that guided us. Last, the Moon that watched us sleep."']) },
    { id: 'r25_pidgeotto', ...stand(around(B, 175, 3.2), around(B, 270, 5)), wild: ['pidgeotto', 18], clear: 1.6, text: 'A Pidgeotto is perched on the bluff, its crest streaming in the wind.', after: 'The bluff falls quiet. Only the wind moves now.' },
    {
      id: 'r25_hiker', ...stand([275.5, -343.6], [281, -344]), name: 'Hiker Torvald', look: 'hiker2', team: [['geodude', 14], ['mankey', 15]], clear: 1.6,
      pre: 'Nobody passes this fork without a proper warm-up!', post: 'I\'m warmed up, all right. Warmed right through.', after: 'West to the shrine, north to the camp. Either way, mind your step.',
    },
    {
      id: 'r25_nerd', ...stand(around(V, 225, 4.2), around(V, 300, 6)), name: 'Super Nerd Orrin', look: 'nerd2', team: [['nidoran', 14], ['psyduck', 15], ['butterfree', 15]], clear: 1.6,
      pre: 'I calculated a 97% chance of beating you. Observe!', post: 'The other 3%…', after: 'That stone by the water must be part of a code. I\'m still running the numbers.',
    },
  ],
};
