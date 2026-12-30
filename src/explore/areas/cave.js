import { CHAMBERS } from '../../hd/cave/path.js';

// Mt. Moon. The tunnels themselves are in src/hd/cave/path.js. See ../trails.js for the format.

const { hollow, dig, basin, grotto } = CHAMBERS;
// A spot `r` metres from a chamber's centre, at angle `a` (0 = east, PI/2 = south).
const off = ([x, z], a, r) => [+(x + Math.cos(a) * r).toFixed(1), +(z + Math.sin(a) * r).toFixed(1)];
const face = ([x, z], [tx, tz]) => +Math.atan2(tx - x, tz - z).toFixed(2);
const place = (id, [x, z, r], name, sub, kind) => ({ id, at: [x, z], r: r - 1, name, sub, kind });

// Shared with the scenery in src/hd/cave/branches.js.
export const CAVE_SPOTS = {
  compass: [-34.2, 34.6],
  altar: off(grotto, -Math.PI / 2, 3.2),
  sign: [8.2, 36.6],
};

const ASKED = 'xq_cave_asked', FOUND = 'xq_cave_compass', DONE = 'xq_cave_done', RIDDLE = 'xq_cave_riddle';
const DUNN = 'Prospector Dunn', HOLLIS = 'Researcher Hollis';
const CLUE_LINE = 'If you want to find where those Clefairy hide, look for pink glowcaps on the north wall of Echo Basin. There\'s a crack in the rock right behind them.';

async function dunn({ say, choose, flag, setFlag, gotItem, G, sfx }) {
  if (flag(DONE)) return say(DUNN, flag('xd_cv_grotto') ? 'You found the Clefairy\'s grotto? Keep it between us. Some places are better left off the map.' : CLUE_LINE);
  if (flag(FOUND)) {
    sfx('item');
    await say(DUNN, 'My compass! Forty years in these tunnels and it has never once pointed me wrong.', 'A Clefairy dropped it by the north wall of Echo Basin, you say? Ha! That explains the singing.', CLUE_LINE, 'Now, a fair trade for honest work. Pick whichever you like.');
    const pick = await choose(DUNN, 'Which will you take?', [{ label: '3 Great Balls', value: 'greatball' }, { label: 'A Revive', value: 'revive' }]);
    setFlag(DONE); G.dirty = true;
    return pick === 'revive' ? gotItem('revive', 1) : gotItem('greatball', 3);
  }
  if (flag(ASKED)) return say(DUNN, 'Any sign of my brass compass? That Clefairy scampered off toward the sound of falling water, west of the entrance mine.');
  await say(DUNN, 'Mind the rubble! I\'ve been chasing this amber seam for a month.', 'This morning a Clefairy snatched my brass compass right off the crate and scampered away.', 'I followed it as far as the entrance mine. It went west, toward the sound of falling water. These old knees can\'t keep up.', 'If you find my compass, bring it back and I\'ll make it worth your while.');
  setFlag(ASKED); G.dirty = true;
}

async function compass({ say, ask, setFlag, sfx, G }) {
  sfx('coin');
  if (!await ask('', 'A brass compass glints in the dust. The initials "D." are scratched on the lid. Pick it up?')) return;
  setFlag(FOUND); G.dirty = true;
  await say('', 'You picked up the brass compass.', 'Tiny footprints lead away from it, past a cluster of pink glowcaps and into a crack in the rock.');
}

async function hollis({ say, heal, flag, setFlag, gotItem, G }) {
  if (!flag('xq_cave_gift')) {
    await say(HOLLIS, 'Oh, a visitor! I\'m studying how sound travels through Mt. Moon.', 'Sit by the fire a moment. The falls are wonderfully calming.');
    heal(); await say('', 'Your Pokémon feel refreshed!');
    setFlag('xq_cave_gift'); G.dirty = true;
    await say(HOLLIS, 'Here, take these for the road. I always pack too many.');
    await gotItem('repel', 2);
    return say(HOLLIS, 'One odd thing for my notes: at night I hear Clefairy singing behind the north wall, where the pink glowcaps grow. I haven\'t dared to look.');
  }
  heal();
  await say(HOLLIS, 'Back again? Warm up by the fire.');
  await say('', 'Your Pokémon feel refreshed!');
  await say(HOLLIS, flag('xd_cv_grotto') ? 'So the singing really does come from a hidden grotto! I\'ll leave that page out of my report.' : 'Listen closely by the pink glowcaps on the north wall. I swear the singing comes from inside the rock.');
}

async function altar({ say, choose, flag, setFlag, gotItem, sfx, G }) {
  if (flag(RIDDLE)) return say('', 'The crescent altar hums softly in the moonlight.');
  await say('', 'A stone crescent cradles a glowing crystal. Words are carved around its base:', '"I have no voice, yet I answer every call. I live in the hollow places and fade when you fall silent. What am I?"');
  const a = await choose('', 'Three runes glow beneath the words.', [{ label: 'A shadow', value: 0 }, { label: 'An echo', value: 1 }, { label: 'The wind', value: 0 }, { label: 'Leave it', value: -1 }], { back: -1 });
  if (a < 0) return;
  if (!a) { sfx('weak'); return say('', 'The runes dim and nothing happens. Somewhere, water drips and the sound comes back twice.'); }
  sfx('psychic'); setFlag(RIDDLE); G.dirty = true;
  await say('', 'Your answer rings around the grotto again and again. A small drawer slides open in the base of the altar.');
  await gotItem('greatball', 5);
}

const find = (id, at, item, n, hide, text, to) => ({ id, at, item, n, ...(hide && { hide }), ...(text && { text }), ...(to && { yaw: face(at, to) }) });

const fen = off(hollow, 2.2, 3.2), odo = [22.8, 13.4], dunnAt = off(dig, 1.1, 2.8), hollisAt = off(basin, 0.75, 3.4), clef = off(grotto, 2.3, 2.6);

export default {
  trails: [],
  places: [
    place('cv_hollow', hollow, 'Glowcap Hollow', 'A grove that has never seen the sun', 'loop'),
    place('cv_dig', dig, 'Amber Dig', 'An old seam, still glittering', 'spur'),
    place('cv_basin', basin, 'Echo Basin', 'Where the mountain\'s water gathers', 'spur'),
    place('cv_grotto', grotto, 'Moonwell Grotto', 'The secret dancing ground of the Clefairy', 'hidden'),
  ],
  finds: [
    find('cv_crate1', [-4.4, 36.9], 'potion', 2, 'crate', 'A supply crate left by the miners. Something rattles inside…', [0, 37]),
    find('cv_rock1', [-9.5, 22.5], 'fullheal', 2, 'rock', null, [-7, 20]),
    find('cv_rock2', [21.6, 38.8], 'pokeball', 5, 'rock', null, [19.5, 36]),
    find('cv_shroom1', off(hollow, 2.75, 6.6), 'ether', 1, 'mushroom', null, hollow),
    find('cv_gem1', [15.6, 10.6], 'greatball', 3, 'crystal', null, [17, 8]),
    find('cv_crate2', off(dig, 2.65, 6.3), 'superpotion', 2, 'crate', 'One of the dig crew\'s crates was never unpacked…', dig),
    find('cv_nugget', off(dig, -0.5, 5.2), 'nugget', 1),
    find('cv_shroom2', [-18.6, 39.2], 'repel', 1, 'mushroom', null, [-18, 36]),
    find('cv_gem2', off(grotto, 0.35, 6.6), 'rarecandy', 1, 'crystal', 'A sweet wrapped in silver foil is tucked between the crystals…', grotto),
    find('cv_revive', off(grotto, 2.9, 5.6), 'revive', 1),
  ],
  folk: [
    { id: 'cv_sign', at: CAVE_SPOTS.sign, name: 'signpost', spot: true, label: 'Read signpost', text: ['LANTERN DRIFT. This old miners\' passage winds east through Glowcap Hollow and comes out further along the main tunnel.', 'Someone has scratched underneath: "Amber Dig, keep going east."'] },
    { id: 'cv_fen', at: fen, yaw: face(fen, [25, 31]), name: 'Bug Catcher Fen', look: 'bug3', team: [['paras', 10], ['paras', 11]],
      pre: 'Shh! You\'ll scare the Paras. Too late, now we have to battle!', post: 'My mushrooms got trampled…', after: 'Paras love these giant glowcaps. I think they come here to compare spots.' },
    { id: 'cv_odo', at: odo, yaw: face(odo, [27, 17]), name: 'Hiker Odo', look: 'hiker4', team: [['geodude', 11], ['sandshrew', 12]],
      pre: 'Hah! Taking the long way round? That\'s the spirit of a true hiker!', post: 'You\'ve got legs of granite, kid.', after: 'This passage comes out near where those folks in black are digging. Watch yourself.' },
    { id: 'cv_dunn', at: dunnAt, yaw: face(dunnAt, [54, 30.5]), name: DUNN, look: 'mason', script: dunn },
    { id: 'cv_compass', at: CAVE_SPOTS.compass, name: 'compass', spot: true, label: 'Inspect glint', until: FOUND, script: compass },
    { id: 'cv_hollis', at: hollisAt, yaw: face(hollisAt, [-27, 39.5]), name: HOLLIS, look: 'aide', script: hollis },
    { id: 'cv_altar', at: CAVE_SPOTS.altar, name: 'altar', spot: true, label: 'Read inscription', r: 3.6, clear: 3, script: altar },
    { id: 'cv_clefairy', at: clef, yaw: 0.6, wild: ['clefairy', 14], text: 'A Clefairy is dancing in the moonlight. It stops and tilts its head at you.', after: 'The grotto falls quiet. Only the moonlight keeps dancing on the stones.' },
  ],
};
