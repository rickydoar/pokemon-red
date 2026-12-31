import { SEA } from '../layout/sea.js';
import { S } from '../util.js';

// Routes 19 and 20: swimmers and islanders.

const A = 'k_sea';

export function story(api) {
  const { say, flag } = api;
  api.sign(A, 'cin_sign19', SEA.sign, 'ROUTE 19', 'Route 19. Swim south, then west along Route 20 to Cinnabar Island. Beware of Tentacool.', S);
  api.talker(A, 'cin_lifeguard', 'Lifeguard Kai', 'coach', SEA.lifeguard, ['Heading out? Walk into the water and your Pokémon will carry you.', 'Follow the buoys south and then west. Those two frosty peaks halfway along are the Seafoam Islands. Bring Strength if you plan to poke around inside.']);

  const swim = (n, name, look, team, pre, post, after, o = {}) => {
    const at = SEA['swim' + n];
    api.trainer(A, 'cin_s' + n, name, look, at, team, pre, post, after, { swim: true, turn: [at[2]], sight: 7, biome: 'sea', smart: 0.5, ...o });
  };
  swim(1, 'Swimmer Reef', 'swimmer', [['tentacool', 38], ['kingler', 39]], 'Last one across buys the ice cream. Battle first!', 'Washed up already?', 'I\'ve been treading water since breakfast. My legs have opinions.');
  swim(2, 'Swimmer Marisol', 'swimmerf', [['staryu', 38], ['starmie', 40]], 'Race you! Oh, you\'d rather battle? Even better.', 'You made a bigger splash.', 'There\'s a palm islet just west of here if you need to dry off.');
  swim(3, 'Swimmer Dax', 'swimmer2', [['golduck', 40], ['tentacruel', 40]], 'Nobody paddles past Dax!', 'Glub. I mean, good match.', 'Keep west and you\'ll smell Cinnabar before you see it. Sulfur, mostly.', { heal: 1 });
  swim(4, 'Swimmer Nerissa', 'swimmerf2', [['dewgong', 40], ['cloyster', 40]], 'The water off Seafoam is freezing. Perfect for a warm-up battle!', 'Brr. That chilled me.', 'Sometimes at night I see a pale light behind the northern reef. Probably nothing.');
  swim(5, 'Triathlete Jett', 'swimmer', [['kingler', 40], ['gyarados', 41]], 'Swim, bike, battle. I\'m on the third leg!', 'I\'m cramping up. Everywhere.', 'Cinnabar\'s dead ahead. Tell Blaine I said hi. Loudly.', { heal: 1 });

  api.npc(A, 'cin_castaway', 'Castaway Pell', 'gentleman', SEA.palmFolk, { talk: async () => {
    if (flag('cin_pell')) return say('Castaway Pell', 'Rescue? Heavens no. This is the first holiday I\'ve had in twenty years.');
    await say('Castaway Pell', 'A visitor! Do come in. Mind the sand, I\'ve just swept it.', 'My yacht sailed off without me on Tuesday. Best thing that ever happened. Have this, I\'ve no use for it here.');
    api.mark('cin_pell'); await api.item('nugget');
  } });
  api.npc(A, 'cin_raftmedic', 'Medic Coraline', 'swimmerf', SEA.raftFolk, { talk: async () => {
    await say('Medic Coraline', 'Halfway point! Pull up and let me look over your team.');
    api.heal(); await say('', 'Your Pokémon are rested and ready for the open water.');
  } });
  api.talker(A, 'cin_climber', 'Hiker Brannoch', 'hiker3', SEA.caveFolk, () => (flag('cin_articuno')
    ? 'The wind out of that cave feels gentler now. Whatever lived inside must have found its match.'
    : api.held('hm_strength') ? 'Feel that draft? Ice, in the middle of a tropical sea. Boulders choke the tunnels in there, so it\'s lucky you know Strength.'
      : 'Boulders choke the deep tunnels in there. Without Strength you won\'t reach the bottom. The Safari warden in Fuchsia teaches it, I hear.'));
  api.talker(A, 'cin_birder', 'Bird Keeper Alder', 'birdkeeper', SEA.twinFolk, 'Forty years I\'ve watched these rocks. Once, just once, I saw wings of ice spread over them at dawn.');
  api.talker(A, 'cin_salvager', 'Salvager Pike', 'sailor2', SEA.wreckFolk, ['This old trawler ran aground the night the Cinnabar mansion burned. Captain swore the sky turned violet.', 'I come out here for the quiet. And for whatever the tide leaves in the barrels.']);
  api.mon(A, 'cin_covemon', 'lapras', SEA.coveMon, { when: () => !flag('cin_covemon'), talk: async () => {
    api.cry(api.DEX.lapras.no);
    if (!await api.ask('', 'A Lapras rests in the hidden cove, singing softly. Approach it?')) return;
    const r = await api.wild('lapras', 40, { biome: 'sea' });
    if (r === true || r === 'caught') { api.mark('cin_covemon'); if (r === true) await say('', 'The song fades over the water. The cove is still.'); }
  } });
}
