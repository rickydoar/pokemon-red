import { G } from '../../../../state.js';
import { AREAS } from '../../../registry.js';
import { F, DOORS, has, hasKey, freed } from '../layout/plan.js';
import { AT1, AT2, AT3, P2 } from '../layout/silph.js';
import { goal, act } from './util.js';
import { floorsOf } from '../../../dungeons/floors.js';
import { AREAS as ADDED, directory } from '../floors/silph/index.js';

// The occupation of Silph Co.

const held = () => !freed();
const inside = (a) => G.mode === 'play' && G.area?.id === a;
const open = (id) => has('b_' + id) || freed();
const TOWER = floorsOf('silph');
// A hint for the added floor the player stands on.
const HINT = { silph_9f: 'Optional: an employee in the nap room to the west can heal your team' };
const climb = (t, area, at, o = {}) => {
  const here = G.mode === 'play' && G.area?.id, D = ADDED[here];
  if (!D) return goal(t, area, at, o);
  const door = D.plan.mainDoor, no = TOWER.indexOf(here) + 1;
  if (door && !open(door.id) && TOWER.indexOf(area) > TOWER.indexOf(here)) return goal(`Unlock the way up on ${no}F`, here, door.at, o);
  return goal(t, area, at, { ...o, side: o.side || HINT[here] || '' });
};

export function silphGoal() {
  if (has(F.giovanni)) return goal('Speak with the Silph president on 11F', 'silph3', AT3.president);
  if (!hasKey()) return goal('Find the Card Key on 1F of Silph Co.', 'silph1', AT1.cardkey, { side: inside('silph1') ? 'A warp pad in the west office leads to security' : '' });
  if (!open('saff_door1')) return goal('Unlock the way up to 2F', 'silph1', DOORS.saff_door1, { r: 0.8 });
  if (!has(F.rival)) return climb('Climb to the Research Wing on 7F', 'silph2', AT2.rival);
  if (!open('saff_door4')) return goal('Unlock the way up to 8F', 'silph2', DOORS.saff_door4, { r: 0.8 });
  if (!open('saff_door5')) return climb('Reach the president\'s office on 11F', 'silph3', DOORS.saff_door5, { r: 0.8, side: has(F.lapras) || !inside('silph2') ? '' : 'Optional: someone needs help in the care wing' });
  return goal('Stop Giovanni on 11F and free the president', 'silph3', AT3.giovanni);
}

export default function silphStory(api) {
  const { say, ask, flag, mark } = api;
  const grunt = (a, id, at, team, pre, post, o = {}) => api.grunt(a, id, at, team, pre, post, { sight: 6, turn: false, ...o, when: held });
  const sci = (a, id, name, look, at, team, pre, post, after, o = {}) => api.trainer(a, id, name, look, at, team, pre, post, after, { sight: 6, turn: false, ...o });
  const staff = (a, id, name, look, at, before, after, o = {}) => api.talker(a, id, name, look, at, () => (freed() ? after : before), o);

  // The autopilot stops just short of a door; let it swipe the key there.
  for (const [area, id] of [['silph1', 'saff_door1'], ['silph2', 'saff_door4'], ['silph3', 'saff_door5']]) {
    const [x, z] = DOORS[id];
    api.trigger(area, (p) => api.auto && hasKey() && !open(id) && Math.hypot(p.x - x, p.z - z) < 1.2 && (() => api.G.campaign.useBlock(api.G.area.camp.blocks.find((b) => b.id === id))));
  }

  // The occupation theme gives way to the city's once the building is free.
  for (const a of TOWER) for (const z of AREAS[a].zoneList) Object.defineProperty(z, 'music', { get: () => (freed() ? 'city' : 'hideout'), configurable: true });

  // ---------- 1F ----------
  staff('silph1', 'saff_desk', 'Receptionist', 'clerk', AT1.desk,
    ['Welcome to Silph Co. Please keep your voice down and your hands where the men in black can see them.', 'They sealed the stairs with our own security shutters. The spare Card Key is in the security office, but that room only has a warp pad now. Try the west office.'],
    ['Welcome to Silph Co.! Every floor is open and nobody is confiscating staplers.', 'The staff lift in the main hall stops on all eleven floors now. And the express lift on 11F runs straight back to the street.'], { r: 3.6 });
  api.spot('silph1', 'saff_board', 'Read directory', AT1.board, () => say('', ...directory(), freed() ? 'A fresh note is pinned below: "Thank you, {name}!"' : 'Someone has scrawled "UNDER NEW MANAGEMENT" across it in red marker.'));
  grunt('silph1', 'saff_g1', AT1.grunt1, [['raticate', 34], ['golbat', 35]], 'Visitor? Sign in here. Under "purpose of visit" write "losing".', 'I\'m putting this down as a scheduling conflict.', { must: 7 });
  grunt('silph1', 'saff_g2', AT1.grunt2, [['arbok', 34], ['machoke', 35]], 'This hallway is Rocket property. So is the carpet. Especially the carpet.', 'Fine. Walk on the carpet. See if I care.', { look: 'rocket2' });
  sci('silph1', 'saff_s1', 'Researcher Pell', 'researcher', AT1.sci1, [['magneton', 35], ['electrode', 35]], 'Team Rocket doubled my research budget! Ethics were a line item anyway.', 'My hypothesis was… flawed.', 'I\'ve gone back to honest work. The coffee is worse, but I sleep better.', { heal: 1, must: 9 });
  staff('silph1', 'saff_w1', 'Sales Clerk', 'gentleman', AT1.worker1,
    ['They made me sell them forty Ultra Balls at a hundred percent discount.', 'That glowing pad in the corner goes to security. I\'d go myself, but I bruise easily.'],
    'Sales are through the roof! Turns out people buy more Poké Balls when nobody is threatening them.');
  staff('silph1', 'saff_w2', 'Canteen Cook', 'merchant', AT1.worker2,
    ['Third day in a row those thugs have eaten every sandwich. They don\'t even say thank you.'],
    'Free soup for the hero of Silph! Well, it would be free. We\'re out of soup.');
  api.pickup('silph1', F.cardkey, AT1.cardkey, 'cardkey', 1, { when: () => !flag(F.cardkey) && !hasKey(), label: 'Take Card Key' });

  // ---------- 7F ----------
  staff('silph2', 'saff_w4', 'Lab Assistant', 'aide', AT2.worker4,
    ['The only way to the east wing is the warp pad in the meeting room. We designed it that way for "synergy".', 'A spiky-haired kid stormed through here an hour ago. Very rude. Very strong.'],
    'We\'re voting on whether to keep the warp pads. Half the staff voted from the wrong room.');
  staff('silph2', 'saff_w3', 'Engineer', 'engineer', AT2.worker3,
    ['Shh! I\'ve been hiding in this meeting since Tuesday. Honestly, it\'s the calmest meeting I\'ve ever had.'],
    'Back to real meetings. I almost miss the occupation.');
  sci('silph2', 'saff_s2', 'Researcher Voss', 'researcher2', AT2.sci2, [['weezing', 35], ['muk', 36]], 'Careful! This experiment is extremely volatile. So am I.', 'Back to the drawing board.', 'The vault north of here was locked for a reason. Mostly to hide the snacks.');
  grunt('silph2', 'saff_g3', AT2.grunt3, [['hypno', 35], ['raticate', 35], ['golbat', 36]], 'I\'m guarding the servers. I don\'t know what a server is, but nobody touches it!', 'Okay, touch the servers. Whatever they are.', { turn: [0, -Math.PI / 2] });
  grunt('silph2', 'saff_g4', AT2.grunt4, [['marowak', 36], ['sandslash', 36]], 'Another kid? What is this, a field trip?', 'Worst field trip ever.', { look: 'rocket2', must: 8 });

  const rivalTeam = () => [
    ['pidgeot', 37],
    api.rivalPick({ charmander: ['gyarados', 36], squirtle: ['arcanine', 36], bulbasaur: ['gyarados', 36] }),
    api.rivalPick({ charmander: ['exeggutor', 36], squirtle: ['exeggutor', 36], bulbasaur: ['arcanine', 36] }),
    ['alakazam', 36],
    [api.rivalMon(2), 38],
  ];
  const rival = async () => {
    if (flag(F.rival)) return;
    act(api, 'saff_rival', 'taunt');
    await say('{rival}', 'Took you long enough, {name}. I\'ve been waiting in this hallway so long I nearly applied for a job.', 'I heard Team Rocket\'s boss is upstairs. Figured I\'d check whether you\'re even worth sending up there.');
    if (await api.rival(rivalTeam(), { biome: 'office', tr: { soft: 0.8 } }) !== true) return;
    api.setFlag(F.rival);
    await say('{rival}', 'Tch. Not bad. You\'ve actually been training.', 'Go on, then. The boss is all yours. I\'ve got a League to get ready for. Try to keep up!');
    mark(F.rival);
    api.G.warpFlash('#ffffff'); api.sfx('teleport');
    api.heal(); api.toast('Your team caught its breath. Fully healed!');
  };
  api.npc('silph2', 'saff_rival', '{rival}', 'blue', AT2.rival, { when: () => !flag(F.rival) && held(), talk: rival, trigger: true });
  api.trigger('silph2', (p) => !flag(F.rival) && held() && P2.roomAt(p.x, p.z).id === 'gallery' && p.z < 0 && rival);

  const offerLapras = async () => {
    if (flag(F.lapras)) return say('Carer Mina', 'Is Lapras enjoying the open water? It spent far too long in that little tank.');
    await say('Carer Mina', 'Oh, thank goodness, a friendly face! I look after the Pokémon in our care wing.', freed() ? 'This Lapras was rescued off the coast. It has outgrown our little tank, and it has been humming at the door ever since you chased Team Rocket off.' : 'This Lapras was rescued off the coast. Team Rocket wants it for their collection, and I can\'t hide something this big under a desk.');
    if (!await ask('Carer Mina', 'Would you take Lapras with you? It trusts you already. I can tell.')) return say('Carer Mina', 'I understand. Come back if you change your mind.');
    mark(F.lapras);
    await api.giveMon('lapras', 32);
    await say('Carer Mina', 'Look after each other. Lapras loves a good song, by the way.');
  };
  api.npc('silph2', 'saff_carer', 'Carer Mina', 'lass3', AT2.carer, { talk: offerLapras });
  api.mon('silph2', 'saff_lapras', 'lapras', AT2.lapras, { when: () => !flag(F.lapras), solid: 1, talk: async () => { api.cry(api.DEX.lapras.no); await offerLapras(); } });
  api.once('silph2', F.laprasAsked, [21, -19], 3.5, async () => {
    await say('Carer Mina', 'Psst! Over here, in the care wing to the west! Please, I need your help!');
  }, () => !flag(F.lapras));

  // ---------- 11F ----------
  api.npc('silph3', 'saff_sec', 'Secretary', 'beauty', AT3.secretary, { talk: async () => {
    if (freed()) return say('Secretary', 'The president hasn\'t stopped talking about you. I\'ve had to pencil "gratitude" into his calendar.');
    await say('Secretary', 'Their boss took the president into the boardroom. You can only get in through the teleport room, past the west offices.');
  } });
  staff('silph3', 'saff_w5', 'Accountant', 'oldman', AT3.worker5,
    ['They asked me to launder money. I told them I only do spreadsheets.'],
    'Replacing every window those Rockets broke will cost a fortune. Worth it.');
  grunt('silph3', 'saff_g5', AT3.grunt5, [['weezing', 36], ['arbok', 36], ['machoke', 37]], 'Executive floor. Executives only. Do you look like an executive?', 'You… might look a little like an executive.', { must: 8 });
  sci('silph3', 'saff_s3', 'Chief Researcher Oren', 'researcher', AT3.sci3, [['magneton', 36], ['electrode', 36], ['hypno', 37]], 'I built the prototype they\'re after. I won\'t let a child ruin the deal of a lifetime!', 'Impossible. The numbers were perfect.', 'I owe the president an apology. Several, actually. I\'ve drafted a chart.', { must: 10, heal: 1 });

  const reward = async () => {
    if (freed()) return say('President', 'Silph Co. owes you everything, {name}. Use that Master Ball on something truly special.');
    if (!flag(F.giovanni)) return say('President', 'Please, be careful! That man is dangerous!');
    act(api, 'saff_president', 'bow');
    await say('President', 'You saved my company, my staff and, frankly, my afternoon. I am in your debt.', 'Team Rocket came for this: our one and only prototype. A Poké Ball that never fails.');
    mark('silph');
    if (!hasKey()) api.give('cardkey');
    await api.item('masterball');
    api.event('freed');
    api.music('city');
    await say('President', 'I would rather it went to someone who protects Pokémon than to someone who would cage them.');
    if (await ask('President', 'I expect Saffron has a celebration waiting. Shall I have my private lift take you down to the street?')) await rideDown();
    else await say('President', 'Take your time. The express lift by this floor\'s entrance runs whenever you need it.');
  };
  const rideDown = () => { const p = api.G.campaign.AREAS.k_saffron.portals.silph1; return api.warp('k_saffron', p.spawn.x, p.spawn.z + 1.5, 0); };

  api.boss({
    area: 'silph3', id: 'saff_giovanni', flag: F.giovanni, name: 'Giovanni', title: 'Rocket Boss Giovanni', look: 'giovanni', at: AT3.giovanni, biome: 'office', must: 8,
    when: () => !flag(F.giovanni) && held(),
    team: [['nidoking', 37, ['earthpower', 'poisonjab', 'icebeam', 'rockslide']], ['kangaskhan', 37, ['bodyslam', 'crunch', 'brickbreak', 'rockslide']], ['rhyhorn', 37, ['earthquake', 'rockslide', 'megahorn', 'takedown']], ['nidoqueen', 39, ['earthpower', 'sludgebomb', 'crunch', 'flamethrower']]],
    intro: ['So. The child who has been meddling in my affairs finally arrives.', 'The president and I are discussing a merger. Silph Co. builds the future, and Team Rocket will own it.', 'You have spirit. Spirit is cheap. Allow me to show you what power costs.'],
    get win() { return [flag('cel_boss') || flag('scope') ? '…Defeated. Again, by the same child.' : '…Defeated. By a mere child.', 'Keep this tower. Team Rocket does not cling to lost investments.', 'Remember my name, {name}. Our next meeting will be on my terms.']; },
    then: async () => { api.G.warpFlash('#301010'); api.sfx('whoosh'); await say('', 'Giovanni straightens his coat and walks out without looking back.'); await reward(); },
  });
  api.npc('silph3', 'saff_president', 'President', 'president', AT3.president, { r: 3.4, talk: reward });

  api.spot('silph3', 'saff_lift', 'Take express lift', AT3.liftHome, async () => {
    if (!freed()) return say('', 'The express lift is locked down. A red light reads "SECURITY HOLD".');
    if (!await ask('', 'Ride the express lift down to the street?')) return;
    await rideDown();
  });
}
