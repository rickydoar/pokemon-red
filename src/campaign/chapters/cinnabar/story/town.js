import { G } from '../../../../state.js';
import { TOWN } from '../layout/town.js';
import { has, here, S, E, lastGymOpen } from '../util.js';

// Cinnabar Island: townsfolk, the Old Amber and Collector Nils's survey.

const A = 'k_cinnabar';
const STAKES = [
  ['the Ash Walk behind the mansion', 'The stake leans in a drift of warm cinders. You brush it off and copy down the reading.'],
  ['Ember Point, southeast of the Pokémon Center', 'The stake is crusted with salt. You scrape it clean and copy down the reading.'],
  ['the northern road toward Pallet Town', 'The stake hums faintly with the mountain\'s heat. You copy down the reading.'],
];
const staked = () => STAKES.filter((_, i) => has('cin_stake' + i)).length;

/** Optional hint shown under the main objective. */
export function sideHint() {
  const a = here();
  if (a === 'k_sea' && !has('cin_articuno')) return 'Optional: explore the Seafoam Islands';
  if (has('cin_nils') && !has('cin_nils_done')) return staked() < 3 ? `Optional: check Nils's survey stakes (${staked()}/3)` : 'Optional: report back to Nils';
  if (G.S?.bag.amber) return 'Optional: revive the Old Amber at the Cinnabar Lab';
  if (a === A && !has('cin_amber') && has('cin_amber_hint')) return 'Optional: find the Old Amber in the Petrified Grove';
  return '';
}

/** The fossil the player left behind in Mt. Moon. */
export function otherFossil() {
  const S = G.S, owns = (item, ...ids) => !!S.bag[item] || ids.some((id) => S.dex[id] === 2);
  const helix = owns('helix', 'omanyte', 'omastar'), dome = owns('dome', 'kabuto', 'kabutops');
  return helix && dome ? null : helix ? 'dome' : 'helix';
}

export function story(api) {
  const { say, flag } = api;

  api.sign(A, 'cin_sign', TOWN.sign, 'CINNABAR', 'Cinnabar Island. "Where the mountain keeps the kettle warm."', E);
  api.sign(A, 'cin_sign_n', TOWN.northSign, 'ROUTE 21', 'Route 21. North across the water to Pallet Town.', S);

  api.talker(A, 'cin_greeter', 'Harbormaster Odo', 'sailor', TOWN.greeter, () => (flag('blaine')
    ? lastGymOpen() ? 'Heard the roar from the Gym clear down here. Heading for Viridian? The north pier points straight at Pallet Town.' : 'Heard the roar from the Gym clear down here. Heading back to the mainland? The north pier points straight at Pallet Town.'
    : flag('secretkey') ? 'Is that Blaine\'s key? The Gym sits right under the volcano, west of the plaza.'
      : ['Welcome ashore! First visitor in a week who didn\'t arrive by accident.', 'Here for Blaine? Bad news. He locked himself in the Gym and lost the spare key poking around the old Pokémon Mansion, out on the west side.']));

  api.npc(A, 'cin_gymguard', 'Gym Hopeful', 'cooltrainer', TOWN.gymGuard, { talk: async () => {
    if (flag('blaine')) return say('Gym Hopeful', 'You beat Blaine? I\'ve been standing here memorizing type matchups for three days.');
    if (flag('secretkey')) return say('Gym Hopeful', 'You actually found the key! Go on ahead. I still mix up Ground and Rock.');
    await say('Gym Hopeful', 'Locked. Blaine swears he left his spare key in the Pokémon Mansion, southwest of here.', 'I went in after it once. The doors kept moving on their own, so I left. Bravely.');
  } });

  api.gate('cin_gym', A, () => {
    if (api.held('secretkey') && !flag('cin_unlocked')) { api.setFlag('cin_unlocked'); api.event('unlock'); api.sfx('push'); api.toast('The Secret Key opened the Cinnabar Gym!'); }
    return null;
  });

  api.talker(A, 'cin_kid', 'Islander Pip', 'kid3', TOWN.kid, ['When the volcano rumbles, Grandma says it\'s just hungry.', 'Ponyta run through the grass up by the Sulfur Vents. I tried to race one. Once.'], { wander: 3 });
  api.talker(A, 'cin_elder', 'Granny Sora', 'granny', TOWN.elder, ['I remember when that mansion was the finest house in Kanto. Its master loved Pokémon more than anyone.', 'Then strangers in fine suits started visiting. A year later the whole place burned in a single night. Nobody ever said why.']);
  api.npc(A, 'cin_bather', 'Bather Mika', 'beauty', TOWN.bather, { talk: async () => {
    await say('Bather Mika', 'These springs are heated by the volcano itself. Sit a while. Your Pokémon will thank you.');
    api.heal(); await say('', 'Warm steam soaks away every ache. Your team is fully rested!');
  } });
  api.talker(A, 'cin_watcher', 'Angler Tobiah', 'angler', TOWN.watcher, ['On a clear day you can see the windmill at Pallet Town from this pier.', 'Funny how a journey around all of Kanto ends up one short swim from home.']);
  api.mon(A, 'cin_slowpoke', 'slowpoke', [TOWN.bather[0] + 3, TOWN.bather[1] + 1, -0.6], { talk: async () => { api.cry(api.DEX.slowpoke.no); await say('', 'Slowpoke is soaking up the warmth. It may notice you sometime tomorrow.'); } });

  // Old Amber
  api.spot(A, 'cin_amber', 'Take the Old Amber', TOWN.amber, async () => {
    await say('', 'In the hollow of a petrified trunk rests a lump of golden amber. Something ancient is curled up inside.');
    api.setFlag('cin_amber'); api.event('amber'); G.refreshNpcs();
    await api.item('amber'); api.mark('cin_amber');
    await say('', 'The researchers at the Cinnabar Lab would know what to do with this.');
  }, { r: 3.2, when: () => !flag('cin_amber') });

  // Side quest: Nils's survey
  TOWN.stakes.forEach((at, i) => api.spot(A, 'cin_stake' + i, 'Check survey stake', at, async () => {
    if (flag('cin_stake' + i)) return say('', 'You already copied this stake\'s reading.');
    if (!flag('cin_nils')) return say('', 'A survey stake with a little flag. The tag reads "Property of Nils. Do not lick."');
    api.sfx('item'); api.mark('cin_stake' + i); api.event('stake', i);
    await say('', STAKES[i][1]);
    api.toast(staked() < 3 ? `Survey stakes checked: ${staked()}/3` : 'All stakes checked. Report back to Nils!');
  }, { r: 3 }));

  api.npc(A, 'cin_nils', 'Collector Nils', 'nerd', TOWN.nils, { talk: async () => {
    const who = 'Collector Nils';
    if (flag('cin_nils_done')) return say(who, 'Those readings point to a whole fossil bed under the north slope. This time I\'m bringing a bigger shovel. And a hat.');
    if (!flag('cin_nils')) {
      await say(who, 'Wait. I know you! Mt. Moon? The fossils? We split them, remember?', 'I\'ve gone legitimate. Volcanic survey work! Only I planted three stakes around the island and now my knees refuse to visit them.');
      if (!await api.ask(who, 'Could you read my survey stakes for me? I\'ll make it worth your while.')) return say(who, 'No rush. The volcano isn\'t going anywhere. I hope.');
      api.mark('cin_nils');
    }
    if (staked() < 3) return say(who, 'Still need a reading from ' + STAKES.filter((_, i) => !flag('cin_stake' + i)).map((s) => s[0]).join('; ') + '.');
    await say(who, 'All three readings! Beautiful. Look at that thermal gradient!', 'A deal\'s a deal. I never did get around to reviving my half of our Mt. Moon find. You\'ll give it a better life than my display shelf.');
    api.mark('cin_nils_done');
    const f = otherFossil();
    if (f) { await api.item(f); await say(who, 'Take it to the Cinnabar Lab, just northeast of the plaza. They do wonders in there.'); }
    else await api.item('rarecandy', 3);
  } });
}
