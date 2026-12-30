// Viridian Forest. See ../trails.js for the format.
// East of the road lies a maze: at every fork the straight way on is a dead end, and the true way turns aside.
// West of the road a single path leads down to the pool below the falls.

const t = (id, kind, w, pts, o = {}) => ({ id, zone: 'forest', kind, w, pts, dress: false, ...o });
const r2 = (v) => Math.round(v * 100) / 100;
const face = (a, b) => r2(Math.atan2(b[0] - a[0], b[1] - a[1]));

/**
 * A clearing at the end of a trail. `from` is the point it is entered from.
 * at(a, b) maps local metres to the world: +b points back to the entrance, +a to the left of someone walking in.
 */
function glade(x, z, r, from) {
  const ry = Math.atan2(from[0] - x, from[1] - z), c = Math.cos(ry), s = Math.sin(ry);
  const at = (a, b) => [r2(x + a * c + b * s), r2(z - a * s + b * c)];
  return { x, z, r, ry, at, end: [x, z, r], face: (a, b) => face(at(a, b), [x, z]) };
}

export const GLADES = {
  camp: glade(36.5, -71.5, 5, [27, -70]),
  bower: glade(104, -72, 5.5, [93, -70.5]),
  hollow: glade(68.5, -102.5, 5, [71, -95]),
  ruins: glade(106.5, -92.5, 5, [97.5, -89.5]),
  seal: glade(60, -120.5, 5, [68, -119.5]),
  grove: glade(104.5, -130, 8, [105.5, -121]),
  falls: glade(-55, -118.5, 5, [-49.5, -126]),
};
const { camp, bower, hollow, ruins, seal, grove, falls } = GLADES;

/** Where the puzzle stones stand in their clearings, shared with the scenery. */
export const STONES = { moon: [bower, -2.6, -2.4], drop: [hollow, 2.9, -1.6], leaf: [ruins, 0, -3.2], seal: [seal, 0, -3.6] };

const BUGS = [['caterpie', 4, 6, 3], ['weedle', 4, 6, 3], ['metapod', 5, 7, 2], ['kakuna', 5, 7, 2], ['oddish', 5, 7, 2], ['paras', 5, 7, 1.5], ['pikachu', 5, 7, 1.5]];

const trails = [
  // Only the first stretch carries the name, so the banner does not return after every wrong turn.
  t('f_maze', 'loop', 2.6, [[-15, -66], [-9, -72], [-1, -74.5], [9, -73.5], [17, -71.5, 3.4]], { name: 'Tanglewood Maze', sub: 'The straight way is never the true one' }),
  t('f_maze2', 'loop', 2.6, [
    [17, -71.5, 3.4], [18.5, -79], [23, -85], [32, -88.5], [41, -90], [47, -88.5],
    [52, -82.5], [54, -75.5], [58.5, -70.5], [68, -70.5, 3.4],
    [70.5, -78], [71, -86, 3.4],
    [80, -87], [88, -88.5, 3.4],
    [90.5, -97], [89.5, -107], [90, -117, 3.4],
    [83, -119], [76, -119, 3.4],
    [75, -128], [71, -135], [61, -137], [51, -137.5], [41, -140.5], [32, -140.5], [24, -138.5],
  ], { grass: [[53, -79, 4], [72.5, -133, 3.6]], enc: BUGS }),
  t('f_camp', 'spur', 2.7, [[17, -71.5], [27, -70], camp.end], { name: 'Mapmaker\'s Camp', sub: 'Every map here ends in a question mark' }),
  t('f_bower', 'spur', 2.7, [[68, -70.5], [80, -69.5], [93, -70.5], bower.end], {
    name: 'Cocoon Bower', sub: 'Something is dreaming in the silk', grass: [[80, -69.5, 3.6]],
    enc: [['metapod', 5, 7, 4], ['kakuna', 5, 7, 4], ['caterpie', 5, 7, 2], ['weedle', 5, 7, 2]],
  }),
  t('f_hollow', 'spur', 2.7, [[71, -86], [71, -95], hollow.end], { name: 'Toadstool Hollow', sub: 'Caps as wide as umbrellas' }),
  t('f_ruins', 'spur', 2.7, [[88, -88.5], [97.5, -89.5], ruins.end], { name: 'Mossgrown Ruins', sub: 'The forest took this temple back' }),
  t('f_seal', 'spur', 2.7, [[76, -119], [68, -119.5], seal.end], { name: 'Elder\'s Shadow', sub: 'An old seal waits behind the great tree' }),
  t('f_grove', 'hidden', 2.2, [[89.5, -107], [97, -108.5], [103.5, -113], [105.5, -121], grove.end], { name: 'Moonbloom Grove', sub: 'A secret the forest keeps in flower' }),
  t('f_falls', 'spur', 2.7, [[-30, -108], [-30.5, -120], [-29.5, -130], [-36, -136], [-45, -133], [-49.5, -126], falls.end], {
    name: 'Falls Landing', sub: 'Spray drifts over the old jetty', grass: [[-38, -136, 3.6]],
    enc: [['oddish', 5, 7, 3], ['paras', 5, 7, 2], ['psyduck', 6, 8, 1.5], ['caterpie', 5, 7, 2], ['pidgey', 5, 7, 2]],
  }),
];

// ---------- the three waystones and the seal ----------
const Q = (k) => 'xq_forest_' + k;
const mark = (api, k) => { api.setFlag(Q(k)); api.G.dirty = true; };
// In the order the seal wants them, which is not the order they are found in.
const ORDER = ['drop', 'leaf', 'moon'];
const VERSE = {
  moon: { where: 'under the cocoons', text: '"Last of all, the moon keeps watch over the sleeping wood."' },
  drop: { where: 'among the giant toadstools', text: '"First comes the rain, waking the thirsty roots."' },
  leaf: { where: 'in the old ruins', text: '"Then the leaf unfurls to drink its fill."' },
};
const SIGN = { moon: 'Moon', sun: 'Sun', drop: 'Raindrop', leaf: 'Leaf' };
const read = (api) => ORDER.filter((k) => api.flag(Q(k)));
const unread = (api) => ['moon', 'drop', 'leaf'].filter((k) => !api.flag(Q(k))).map((k) => VERSE[k].where);
const list = (a) => (a.length < 2 ? a[0] : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1]);
const CLUE = '"Where the long eastern path runs north, pink petals slip through the hedge. Follow them to the grove."';

const waystone = (k) => {
  const [g, a, b] = STONES[k];
  return {
    id: 'f_stone_' + k, at: g.at(a, b), yaw: g.face(a, b), name: 'Waystone', spot: true, label: 'Read waystone', r: 3, clear: 1.6,
    async script(api) {
      await api.say('', `A ${SIGN[k].toLowerCase()} is carved into the mossy waystone.`, VERSE[k].text);
      if (api.flag(Q(k))) return;
      mark(api, k); api.sfx('select');
      const n = read(api).length;
      api.toast(`Waystones read: ${n} of 3`);
      if (n === 3) await api.say('', 'That is the third verse. An old seal somewhere deep in the maze may answer to them.');
    },
  };
};

async function openSeal(api) {
  if (api.flag(Q('open'))) return api.say('', 'The seal stands open. Words glow softly inside.', api.flag('xd_f_grove') ? 'You have already found the grove they speak of.' : CLUE);
  await api.say('', 'Four carvings circle a sealed stone: a moon, a sun, a raindrop and a leaf.', '"Speak the forest\'s day in its true order. The waystones at the ends of false paths remember."');
  const left = unread(api);
  if (left.length) return api.say('', `You have read ${3 - left.length} of the 3 waystones. ${left.length === 3 ? 'They wait' : left.length > 1 ? 'The others wait' : 'The last one waits'} ${list(left)}.`);
  await api.say('', 'You recall the verses from the waystones:', VERSE.moon.text, VERSE.drop.text, VERSE.leaf.text);
  const rest = Object.keys(SIGN);
  for (let i = 0; i < 3; i++) {
    const v = await api.choose('', ['Which carving do you touch first?', 'Which comes second?', 'And which comes last?'][i], rest.map((k) => ({ label: SIGN[k], value: k })), { back: null });
    if (!v) return;
    if (v !== ORDER[i]) { api.sfx('debuff'); return api.say('', 'The carvings flicker and go dark. That was not the right order.'); }
    api.sfx('buff'); rest.splice(rest.indexOf(v), 1);
  }
  api.sfx('level');
  await api.say('', 'The roots loosen and the seal grinds open. Two treasures rest inside, but the roots are already closing again.');
  const pick = await api.choose('', 'You only have time to take one.', [{ label: 'Revive', value: 'revive' }, { label: '3 Great Balls', value: 'balls' }]);
  mark(api, 'open');
  if (pick === 'balls') await api.gotItem('greatball', 3); else await api.gotItem('revive', 1);
  await api.say('', 'As the seal settles, words light up on its face.', CLUE);
}

async function mapper(api, f) {
  const who = f.name;
  if (api.flag(Q('open'))) {
    if (!api.flag(Q('thanks'))) {
      await api.say(who, 'You opened the seal behind the Elder? Incredible! Let me copy those verses down.', 'Here, take these for the road. You have earned them.');
      mark(api, 'thanks'); await api.gotItem('superpotion', 2);
    }
    return api.say(who, api.flag('xd_f_grove') ? 'A grove in full bloom, hidden behind a hedge? That one stays off my map. Some places should.' : 'The seal spoke of a grove? Look for pink petals on the long eastern path. I would love to see that.');
  }
  if (!api.flag(Q('met'))) {
    mark(api, 'met');
    await api.say(who, 'Welcome to the end of the line! I walked straight ahead, and here I am.', 'That is the trick of this maze. At every fork the straight path is a dead end. The way through always turns aside.');
    await api.say(who, 'But the dead ends hide something. Three waystones each hold one verse, and together they open an old seal behind the great Elder tree.', 'If you find all three, come and tell me what was inside!');
    return;
  }
  const left = unread(api);
  if (!left.length) return api.say(who, 'You have all three verses! The seal waits at the last dead end, in the shadow behind the Elder.');
  await api.say(who, `Still ${left.length === 1 ? 'one waystone' : left.length + ' waystones'} to find. Look ${list(left)}.`, 'Remember, the waystones sit where the straight paths end.');
}

// ---------- finds ----------
const find = (id, at, item, n, hide, o = {}) => ({ id: 'f_' + id, at, item, n, ...(hide && { hide }), clear: 1.8, ...o });
const inGlade = (id, g, a, b, item, n, hide, o = {}) => find(id, g.at(a, b), item, n, hide, { yaw: g.face(a, b), ...o });

const finds = [
  find('road1', [-27.6, -68], 'potion', 2, 'bush', { yaw: 2.52, clear: 1.4 }),
  find('road2', [14.6, -101.3], 'pokeball', 3, 'stump', { yaw: -2.48, clear: 1.4 }),
  inGlade('supplies', camp, 3.6, 1.2, 'repel', 2, 'crate', { text: 'A supply crate marked "FOR LOST TRAVELLERS". You lift the lid…' }),
  find('thicket', [54.6, -80.5], 'fullheal', 2, 'grass', { yaw: -1.3 }),
  inGlade('silk', bower, 3.6, -1.2, 'ether', 1, 'log', { text: 'Silk threads cling to the hollow log. Something is tucked inside…' }),
  inGlade('cap', hollow, -3.2, 0.6, 'superpotion', 1, 'mushroom'),
  inGlade('rubble', ruins, -3.3, 0.4, 'nugget', 1, 'rock', { text: 'You shift a fallen block of temple stone…' }),
  inGlade('roots', seal, 3.4, 1.0, 'greatball', 2, 'tree'),
  inGlade('bloom', grove, 0, -3.6, 'rarecandy', 1, null),
  inGlade('shore', falls, 3.2, -1.6, 'greatball', 2, 'shell', { text: 'A river shell lies in the spray. You turn it over…' }),
];

// ---------- folk ----------
const folk = [
  { id: 'f_mapper', at: camp.at(-1.8, -1.4), yaw: r2(camp.ry), name: 'Mapmaker Juno', look: 'scout', clear: 1.4, script: mapper },
  waystone('moon'), waystone('drop'), waystone('leaf'),
  { id: 'f_sealstone', at: seal.at(STONES.seal[1], STONES.seal[2]), yaw: r2(seal.ry), name: 'Forest Seal', spot: true, label: 'Touch the seal', r: 3.6, clear: 2, script: openSeal },
  { id: 'f_paras', at: hollow.at(-0.6, -2.8), yaw: r2(hollow.ry), wild: ['paras', 7], clear: 1.5, text: 'A Paras is nibbling at the roots of a giant toadstool.' },
  { id: 'f_pikachu', at: grove.at(-3.2, -0.4), yaw: r2(grove.ry + 0.5), wild: ['pikachu', 8], clear: 1.8, text: 'A Pikachu is dozing among the moonblooms. Its cheeks crackle as it wakes.', after: 'Petals drift down over the quiet grove.' },
  {
    id: 'f_t1', at: [38, -91.2], yaw: face([38, -91.2], [28, -87]), name: 'Bug Catcher Tam', look: 'bug4', clear: 1.5,
    team: [['caterpie', 5], ['weedle', 5], ['metapod', 6]],
    pre: 'You turned off the straight path? Then you must be a real explorer. Prove it!', post: 'Okay, okay, you proved it.',
    after: 'I got lost in here for an hour. Turns out the straight way is always wrong.',
  },
  {
    id: 'f_t2', at: [94, -69.2], yaw: face([94, -69.2], [84, -70.5]), name: 'Lass Clover', look: 'lass3', clear: 1.5,
    team: [['oddish', 6], ['paras', 6]],
    pre: 'Shh! The cocoons are sleeping. …Actually, let\'s battle. Quietly!', post: 'That was not quiet at all.',
    after: 'This path goes nowhere, but I like it here. Did you read the old stone under the cocoons?',
  },
  {
    id: 'f_t3', at: [57, -135.6], yaw: face([57, -135.6], [67, -136.5]), name: 'Jr. Trainer Rook', look: 'camper3', clear: 1.5, heal: 1,
    team: [['kakuna', 7], ['pidgey', 7], ['pikachu', 8]],
    pre: 'Nobody gets through the Tanglewood without beating me!', post: 'You found the way through my team too.',
    after: 'The main road is just ahead. Pewter City is right around the corner.',
  },
];

export default { trails, finds, folk };
