// Pewter City, Route 3 and the Mt. Moon foothills. See ../trails.js for the format.

const yaw = (x, z, tx, tz) => Math.atan2(tx - x, tz - z);

// Clearings, shared with the scenery in src/hd/world/trails/pewter/. `h` lifts a clearing above the road.
export const SITES = {
  quarry: { x: 2, z: -248, r: 9 },
  falls: { x: -38, z: -212, r: 5 },
  camp: { x: 66, z: -232, r: 7, h: 3.2 },
  lookout: { x: 98, z: -231, r: 6.5, h: 4.4 },
  dig: { x: 62, z: -260, r: 8, h: 4.4 },
  grotto: { x: 106, z: -259, r: 6, h: 4.4 },
  dock: { x: 60.5, z: -166, r: 6.5 },
  shrine: { x: 106.5, z: -165, r: 6.5 },
};

// ---------- the lost field journal ----------
const Q = { asked: 'xq_pewter_asked', journal: 'xq_pewter_journal', returned: 'xq_pewter_returned', cache: 'xq_pewter_cache' };
const OTIS = 'Researcher Otis';
const CLUE = [
  '"Grandmother\'s dig lies north of Ember Ridge. Walk the ridge path between the camp and the great cairn, and look north for blue bellflowers."',
  '"They grow between two leaning rocks. Slip through and follow them."',
  '"Her supply chest opens to one number: count the standing stones that keep watch around the great skeleton."',
];
const mark = (api, k) => { api.setFlag(k); api.G.dirty = true; };

async function otis(api) {
  const { say, flag } = api;
  if (flag(Q.returned)) {
    if (flag(Q.cache)) return say(OTIS, 'You found Grandmother\'s dig! I\'ll bring the museum team up tomorrow. Thank you for keeping her work alive.');
    return say(OTIS, 'Still curious about that dig? Here, read the page again.', ...CLUE);
  }
  if (flag(Q.journal)) {
    await say(OTIS, 'My field journal! You actually found it!', 'Half of these pages are my grandmother\'s notes. I thought I\'d lost them for good.');
    const pick = await api.choose(OTIS, 'Please, take something from my supplies. What would help you most?', [
      { label: 'Rare Candy', value: 'candy' }, { label: '5 Great Balls', value: 'balls' }, { label: '2 Revives and 2 Super Potions', value: 'kit' },
    ]);
    mark(api, Q.returned);
    if (pick === 'candy') await api.gotItem('rarecandy', 1);
    else if (pick === 'balls') await api.gotItem('greatball', 5);
    else { await api.gotItem('revive', 2); await api.gotItem('superpotion', 2); }
    if (flag(Q.cache)) return say(OTIS, 'Wait, you\'ve already been to her dig? Then you read the clue. Clever!');
    return say(OTIS, 'If you have time, look for her old dig. It\'s somewhere north of this ridge, past the blue bellflowers.');
  }
  if (flag(Q.asked)) return say(OTIS, 'Any luck? I last had my journal by the little shrine on the east shore of Mirror Lake, south of Route 3.');
  await say(OTIS, 'Oh no, oh no… I\'ve lost my field journal.', 'I was sketching by Mirror Lake this morning, down the path south of Route 3. I think I set it beside the little shrine on the east shore.');
  mark(api, Q.asked);
  await say(OTIS, 'If you find it, could you bring it back up here? I\'d be so grateful.');
}

async function journal(api) {
  api.sfx('item');
  await api.say('', 'A leather field journal rests on the flat stone. The cover reads "Otis, Pewter Museum".', 'A loose page sticks out of it.');
  mark(api, Q.journal);
  await api.say('', ...CLUE);
  await api.say('', 'You tuck the journal away. Its owner is probably camped up on Ember Ridge, north of Route 3.');
}

async function cache(api) {
  const { say, flag } = api;
  if (flag(Q.cache)) return say('', 'The old supply chest stands empty. Someone carved "For whoever keeps digging" inside the lid.');
  await say('', 'A heavy supply chest with a numbered dial. Words are carved into the lid:', '"As many as the stones that stand watch around the sleeper."');
  if (flag(Q.journal)) await say('', 'The journal mentioned this. Count the standing stones around the great skeleton.');
  const n = await api.choose('', 'Which number do you set?', [
    { label: '3', value: 3 }, { label: '4', value: 4 }, { label: '5', value: 5 }, { label: '6', value: 6 }, { label: 'Leave it', value: 0 },
  ], { back: 0 });
  if (!n) return;
  if (n !== 5) { api.sfx('weak'); return say('', 'The dial clicks and springs back. The lid won\'t budge.'); }
  api.sfx('rock'); mark(api, Q.cache);
  await say('', 'Five stones, five clicks. The lid swings open!');
  await api.gotItem('nugget', 1);
}

export default {
  trails: [
    {
      id: 'pewter_quarry', zone: 'pewter', kind: 'spur', w: 3, name: 'Old Quarry', sub: 'Where Pewter cut its first stones',
      pts: [[10.2, -204, 2.5], [10.4, -212, 2.6], [10.2, -222, 3], [8, -231], [4.5, -239, 3.6], [2, -248, 9]],
    },
    {
      id: 'pewter_falls', zone: 'pewter', kind: 'spur', w: 2.6, name: 'Falls Terrace', sub: 'Mist drifts over the western pool',
      pts: [[-25, -211], [-31, -212.5], [-38, -212, 5]],
    },
    {
      id: 'pewter_ridge', zone: 'route3', kind: 'loop', w: 3, name: 'Ember Ridge', sub: 'The high road above Route 3',
      pts: [[76, -206], [76.5, -214], [73, -222], [66, -232, 7], [78, -237], [88, -236], [98, -231, 6.5], [108, -226], [113, -217], [112.5, -203]],
      grass: [[74.5, -219.5, 3.4], [112.4, -219, 3.4]],
      enc: [['geodude', 9, 12, 3], ['spearow', 9, 11, 2.5], ['mankey', 10, 12, 2.5], ['ekans', 9, 11, 2], ['zubat', 9, 11, 1]],
    },
    {
      id: 'pewter_dig', zone: 'route3', kind: 'hidden', w: 2.2, name: 'Forgotten Dig', sub: 'Old bones sleep in the red earth',
      pts: [[82, -236.8], [84, -244], [82, -252], [73, -257.5, 2.6], [62, -260, 8]],
      grass: [[83.2, -249, 2.6]],
      enc: [['paras', 10, 12, 3], ['geodude', 10, 12, 2], ['sandshrew', 10, 12, 2], ['clefairy', 10, 12, 0.6]],
    },
    {
      id: 'pewter_grotto', zone: 'route3', kind: 'spur', w: 2.8, name: 'Moonstone Hollow', sub: 'A shard of the moon fell here',
      pts: [[106.5, -226.8], [109, -237], [108, -248], [106, -259, 6]],
    },
    {
      id: 'pewter_lake', zone: 'route3', kind: 'loop', w: 3, name: 'Mirror Lake', sub: 'A quiet shore south of Route 3',
      pts: [[57, -189], [57, -181], [58.5, -173], [60.5, -166, 6.5], [69, -169.8, 3], [77, -171, 2.5], [84, -171.5, 2.5], [91, -170.5, 2.5], [98.5, -168, 3], [106.5, -165, 6.5], [108, -174], [106, -184]],
      grass: [[57.3, -179, 3.4], [107.6, -176, 3.4]],
      enc: [['psyduck', 9, 11, 3], ['jigglypuff', 9, 11, 2], ['oddish', 9, 11, 2.5], ['nidoran', 9, 11, 2]],
    },
  ],

  finds: [
    // near the main road
    { id: 'pewter_f_road1', at: [70, -210.5], item: 'potion', n: 2, hide: 'bush' },
    { id: 'pewter_f_road2', at: [84, -184], item: 'superpotion', hide: 'stump' },
    { id: 'pewter_f_town', at: [-29.5, -176], item: 'repel', n: 2, hide: 'flowers' },
    // off the road
    { id: 'pewter_f_crate', at: [8.6, -245.2], item: 'superpotion', hide: 'crate', yaw: -1.9, text: 'You pry open a dusty quarry crate…' },
    { id: 'pewter_f_falls', at: [-37.5, -208.4], item: 'fullheal' },
    { id: 'pewter_f_rock', at: [78.6, -214.5], item: 'pokeball', n: 3, hide: 'rock' },
    { id: 'pewter_f_grass', at: [111.2, -217.3], item: 'ether', hide: 'grass' },
    { id: 'pewter_f_crystal', at: [110.6, -260.5], item: 'revive', hide: 'crystal' },
    { id: 'pewter_f_shell', at: [86.5, -169.7], item: 'greatball', n: 2, hide: 'shell' },
    { id: 'pewter_f_shroom', at: [111.6, -168.2], item: 'superpotion', n: 2, hide: 'mushroom' },
  ],

  folk: [
    {
      id: 'pewter_t_quarry', at: [4.5, -250.5], yaw: yaw(4.5, -250.5, 3, -243), name: 'Hiker Bram', look: 'hiker3', biome: 'autumn',
      team: [['geodude', 8], ['sandshrew', 9]],
      pre: 'This quarry is where I toughen up my team. Show me you\'re ready for Brock!',
      post: 'Solid as granite! You\'ve got what it takes.',
      after: 'The crane hasn\'t lifted a block in years, but the stones still make fine training.',
    },
    {
      id: 'pewter_t_ridge', at: [101.5, -227.2], yaw: yaw(101.5, -227.2, 97, -230), name: 'Hiker Gareth', look: 'hiker4',
      team: [['mankey', 11], ['geodude', 11], ['sandshrew', 12]],
      pre: 'You climbed all the way up Ember Ridge? Then you\'ve got legs for a battle!',
      post: 'Whew! That knocked the wind out of me.',
      after: 'Take a look south from here. On a clear day you can see the lake glittering past the road.',
    },
    {
      id: 'pewter_t_lake', at: [104.5, -168.8], yaw: yaw(104.5, -168.8, 100, -167.5), name: 'Picnicker June', look: 'lass3',
      team: [['oddish', 10], ['psyduck', 11]],
      pre: 'I came down here for a quiet picnic, but a battle sounds even better!',
      post: 'Aww, my sandwiches got squished.',
      after: 'Psyduck loves this lake. It stares at the water for hours.',
    },
    { id: 'pewter_otis', at: [65.2, -235.2], yaw: yaw(65.2, -235.2, 68, -231), name: OTIS, look: 'aide', script: otis },
    { id: 'pewter_journal', at: [104.2, -160.6], name: 'Field journal', spot: true, label: 'Pick up journal', until: Q.journal, clear: 1, r: 2.6, script: journal },
    { id: 'pewter_cache', at: [58.4, -259.6], name: 'Supply chest', spot: true, label: 'Open chest', clear: 1, r: 2.6, script: cache },
    {
      id: 'pewter_angler', at: [63.2, -161.8], yaw: yaw(63.2, -161.8, 60, -166), name: 'Angler Otto', look: 'angler',
      lines: ['Shh. The fish are thinking.', 'A young researcher from the ridge came by this morning, sketching everything in sight. He hurried off from the shrine on the east shore without looking back.'],
      gift: ['potion', 2], giftLine: 'Here, take these. I packed too many.',
      after: ['The fish are still thinking.', 'They say blue flowers grow only in one spot up on Ember Ridge. Odd, isn\'t it?'],
    },
    {
      id: 'pewter_w_clefairy', at: [106, -260.3], yaw: 0, wild: ['clefairy', 12], biome: 'cave',
      text: 'A Clefairy is dancing in the glow of the moon crystals.',
      after: 'The crystals hum softly in the quiet hollow.',
    },
    { id: 'pewter_sign_quarry', at: [13.2, -216.5], yaw: -0.6, sign: 'QUARRY', text: 'Old Quarry ahead. Mind the loose stones.' },
  ],
};
