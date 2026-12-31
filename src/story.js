import { G, flag, setFlag, give, count, addMon, rivalStarter, makeMon } from './state.js';
import { DEX, ITEMS, healMon } from './data.js';
import { say, ask, choose, toast } from './ui.js';
import { sfx, music } from './audio.js';
import { ZONE, BUILDING, CAVES, RESERVED } from './world.js';
import { wait } from './core.js';
import { addMissingnoStory, missingnoTrigger } from './missingno/story.js';
import { addExploration } from './explore/story.js';
import { installCampaign, campaignTrigger, campaignEnter, campaignObjective, campaignWaypoint } from './campaign/story.js';
import { installBlocks } from './campaign/runtime.js';
import { sevenBadges } from './campaign/world.js';

const healed = () => { G.S.party.forEach(healMon); G.refreshHud(); };
const gotBadge = async (id, name) => { if (await G.celebrate?.('badge', id)) return; sfx('badge'); await say('', `You earned the ${name} Badge!`); };
const gotItem = async (id, n = 1) => { give(id, n); sfx('item'); await G.celebrate?.('item', id, n); await say('', `${G.S.name} received ${n > 1 ? n + '× ' : ''}${ITEMS[id].name}!`); };
const along = (zid, t, off = 0) => {
  const p = ZONE[zid].pts, L = []; let tot = 0;
  for (let i = 0; i < p.length - 1; i++) { const l = Math.hypot(p[i + 1][0] - p[i][0], p[i + 1][1] - p[i][1]); L.push(l); tot += l; }
  let d = t * tot, i = 0; while (i < L.length - 1 && d > L[i]) d -= L[i++];
  const dx = (p[i + 1][0] - p[i][0]) / L[i], dz = (p[i + 1][1] - p[i][1]) / L[i];
  return { x: p[i][0] + dx * d - dz * off, z: p[i][1] + dz * d + dx * off, yaw: Math.atan2(dz * Math.sign(off), -dx * Math.sign(off)), back: Math.atan2(-dx, -dz) };
};
export const NPCS = [];
const npc = (area, id, name, look, x, z, o = {}) => { const n = { area, id, name, look, x, z, yaw: 0, r: 2.8, ...o }; NPCS.push(n); if (area === 'world') RESERVED.push([x, z]); return n; };
const talker = (area, id, name, look, x, z, lines, o = {}) => npc(area, id, name, look, x, z, { ...o, talk: () => say(name, typeof lines === 'function' ? lines() : lines) });
function trainer(area, id, name, look, pos, team, pre, post, after, o = {}) {
  const smart = o.smart ?? 0.45, lv = Math.max(...team.map((t) => t[1]));
  const n = npc(area, id, name, look, pos.x, pos.z, { yaw: pos.yaw ?? 0, sight: 11, ...o, team, trainer: true });
  n.talk = async () => {
    if (flag('t_' + id)) return say(name, after);
    await say(name, pre);
    if (await G.fight({ team, trainer: { name, look, smart, prize: o.prize || lv * 60, boss: o.boss }, biome: o.biome })) {
      setFlag('t_' + id); await say(name, post);
      if (o.heal) { sfx('heal'); healed(); toast('Your Pokémon caught their breath. Team healed!'); }
      await o.then?.();
    }
  };
  return n;
}
const route = (zid, t, off, ...a) => trainer('world', a[0], a[1], a[2], along(zid, t, off), ...a.slice(3));
const rivalFight = async (team, o = {}) => G.fight({ team, trainer: { name: G.S.rival, look: 'blue', smart: 0.5, boss: true, prize: team[team.length - 1][1] * 100, ...o.tr }, biome: o.biome, noWhiteout: o.noWhiteout });
const EVO = { charmander: 'charmeleon', squirtle: 'wartortle', bulbasaur: 'ivysaur' };

// ---------------- Pallet ----------------
npc('home', 'mom', 'Mom', 'mom', 2.4, -1.0, { yaw: -0.6, talk: async () => {
  if (!G.S.party.length) { setFlag('mom'); await say('Mom', 'There you are! Professor Oak stopped by at breakfast. He sounded more excited than usual.', 'His lab is the big one with the windmill, just southeast of here. Go on, before {rival} beats you to it.'); return; }
  await say('Mom', 'Welcome home, {name}. Sit for a minute. Your team looks worn out.'); sfx('heal'); healed(); await say('', 'You and your Pokémon feel completely rested!');
} });
npc('world', 'oak_out', 'Professor Oak', 'oak', 3, 132, { yaw: -0.4, when: () => !flag('oakmet'), talk: () => oakMeets() });
async function oakMeets() {
  await say('Professor Oak', '{name}! Hold on a moment. That grass up ahead is full of wild Pokémon.', 'I have something for you back at the lab. Three somethings, actually. Come with me!');
  setFlag('oakmet'); setFlag('mom'); await G.warp('lab');
}
npc('lab', 'oak', 'Professor Oak', 'oak', 0, -3.5, { talk: async () => {
  setFlag('oakmet'); setFlag('mom');
  if (!G.S.starter) return say('Professor Oak', 'Welcome, {name}. Fifty years of studying Pokémon taught me one thing: you learn most with one at your side.', 'Three partners wait on the table beside me. Choose the one that feels right.');
  if (count('parcel')) {
    await say('Professor Oak', 'Is that my parcel? Splendid! Custom-tuned sensors, fresh off the ferry.'); give('parcel', -1); setFlag('dex'); sfx('item'); await G.celebrate?.('item', 'dex');
    await say('', 'Professor Oak handed you a Pokédex!', 'Professor Oak|It records every Pokémon you meet. Fill its pages and you will help finish my life\'s work.', '{rival}|Hey, Gramps! Saving the best gadgets for {name} again?', 'Professor Oak|Patience. There is one for each of you, and a starter kit of Poké Balls.');
    await gotItem('pokeball', 10); await gotItem('potion', 5);
    await say('Professor Oak', 'Weaken a wild Pokémon before you throw. North of Viridian Forest waits the Pewter Gym, and your first real test.'); healed(); return;
  }
  if (!flag('dex')) return say('Professor Oak', 'Would you do me a favor? A parcel for me is waiting at the Poké Mart in Viridian City, just up Route 1.');
  const c = Object.values(G.S.dex).filter((v) => v === 2).length;
  await say('Professor Oak', `Let me see… ${c} species recorded. ${c < 10 ? 'A fine start. Keep exploring every patch of grass.' : 'Remarkable fieldwork, {name}!'}`);
} });
['bulbasaur', 'charmander', 'squirtle'].forEach((id, i) => npc('lab', 'st_' + id, DEX[id].name, null, 2.8 + i * 1.2, -1.5, { prop: 'starter', mon: id, r: 2.0, when: () => !G.S.starter, talk: async () => {
  const blurb = { bulbasaur: 'A calm Grass-type with a budding seed on its back.', charmander: 'A spirited Fire-type. Oak notes it has trained to crack stone with Metal Claw.', squirtle: 'A sturdy Water-type that can take a hit.' }[id];
  await say('Professor Oak', `${DEX[id].name}. ${blurb}`);
  if (!await ask('Professor Oak', `Take ${DEX[id].name} as your partner?`)) return;
  G.S.starter = id; setFlag('oakmet'); setFlag('mom'); addMon(makeMon(id, 5, { iv: 31, shiny: false, met: 'Pallet Town' })); sfx('catch'); G.refreshNpcs(); G.refreshHud(); await G.celebrate?.('mon', id);
  await say('', `${G.S.name} received ${DEX[id].name}! Your lead Pokémon now follows you around.`, `{rival}|Then this one's mine. ${DEX[rivalStarter()].name} looks tougher anyway.`, 'Professor Oak|When the Surge gauge fills in battle, unleash it for a strike that never misses.');
} }));
npc('lab', 'rival1', '{rival}', 'blue', -2, -1.5, { yaw: 1, when: () => !flag('rival1'), talk: () => (G.S.starter ? rival1() : say('{rival}', 'Took you long enough. Go on, pick first. I\'ll just take whatever beats yours.')) });
async function rival1() {
  await say('{rival}', 'Hold it, {name}! We\'ve both got Pokémon now. Let\'s find out who picked better.');
  const w = await rivalFight([[rivalStarter(), 5]], { biome: 'meadow', noWhiteout: true, tr: { smart: 0.1, boss: false, prize: 200, soft: 0.5 } }); setFlag('rival1');
  await say('{rival}', w ? 'Beginner\'s luck. Next time I won\'t be holding back. See you out there!' : 'Ha! Told you. Train up and maybe I\'ll give you a rematch.'); healed(); await say('Professor Oak', 'Let me patch your partner up. Now, about that parcel at the Viridian Mart…');
}
talker('lab', 'aide', 'Lab Aide', 'aide', -3, 4, 'I file the Professor\'s notes. He has written more about Rattata than anyone should.', { yaw: 1 });
talker('world', 't1', 'Neighbor', 'oldman', -6, 143, 'Modern Poké Balls fold space itself. In my day we just whistled and hoped.', { yaw: 1 });
talker('world', 't2', 'Kid', 'kid', 7, 138, () => (flag('dex') ? 'Press M to check the map! The gold marker shows where you\'re headed.' : 'Race you to the gate! Well… you should probably check in with Professor Oak first.'), { yaw: -1, wander: 2 });
talker('world', 't3', 'Scout', 'scout', ...xz(along('route1', 0.3, 0), 5), 'Pokémon peek out of the tall grass. Walk into one to battle it. Push deeper into the grass and hidden ones may jump out too.', { yaw: -1.6 });
function xz(p, dx = 0, dz = 0) { return [p.x + dx, p.z + dz]; }

// ---------------- Viridian ----------------
talker('world', 'v1', 'Coach', 'coach', 6, 18, () => (flag('giovanni') ? 'All eight badges! The League gate waits at the end of Route 22. Go show them what Viridian\'s challengers are made of.' : sevenBadges(G.S.flags) ? 'The Gym up in the north-west corner has finally opened! Its leader favors Ground types, so bring Water, Grass or Ice.' : 'The Gym in this town has been shut for months. Head west to Route 22 if you want to catch Mankey or Nidoran. Both can handle rocky foes.'), { yaw: -1.2 });
talker('world', 'v2', 'Gardener', 'gardener', -5, 22, 'A tip from the roadside: your whole team shares experience, so nobody falls far behind.', { yaw: 1, wander: 2 });
talker('world', 'v3', 'Camper', 'camper', 22, 18, 'Stock up on Poké Balls before the forest. They say a yellow spark darts between the trees in there.', { yaw: -1.5 });
async function parcel() {
  await say('Clerk', 'You must be from Pallet Town! Do you know Professor Oak?'); await say('Clerk', 'His parcel finally arrived. Could you run it down to him?'); await gotItem('parcel'); setFlag('parcel');
}
npc('world', 'rival22', '{rival}', 'blue', -50, 12, { yaw: 0.1, sight: 16, trigger: 1, when: () => flag('dex') && !flag('rival22'), talk: async () => {
  await say('{rival}', 'Sneaking off to scout the League gate, {name}? The guard only laughs at trainers with no badges.');
  if (await rivalFight([['pidgey', 8], [rivalStarter(), 9]], { biome: 'meadow' })) { setFlag('rival22'); await say('{rival}', 'Tch. I was saving my strength. See you in Cerulean.'); }
} });
talker('world', 'league', 'Gate Guard', 'guard', -101, 12, () => (flag('champion') ? 'Welcome back, Champion! The gate is always open to you.' : flag('giovanni') ? 'Eight badges, every one accounted for. The road to the Pokémon League is yours. Good luck!' : 'Beyond here lies the road to the Pokémon League. Come back with eight badges.'), { yaw: 1.57 });

// ---------------- Forest ----------------
route('forest', 0.3, 5, 'f1', 'Bug Catcher Pip', 'bug', [['weedle', 6], ['caterpie', 6]], 'Freeze! You nearly stepped on my best catch. Battle me for it!', 'Squashed flat…', 'Catching a Caterpie pays off. It becomes a Butterfree by level 10.');
route('forest', 0.52, -4.5, 'f2', 'Bug Catcher Oren', 'bug2', [['metapod', 8]], 'I\'ve camped here three days waiting for a challenger!', 'Three days for that?', 'I should go home. Which way was home?');
route('forest', 0.89, 5, 'f3', 'Bug Catcher Wren', 'bug3', [['caterpie', 7], ['kakuna', 8], ['weedle', 8]], 'My swarm and I rule this trail!', 'My swarm has filed a complaint.', 'Pewter City is just past those trees.', { heal: 1 });

// ---------------- Pewter ----------------
talker('world', 'p1', 'Guide', 'guide', -8, -182, 'Brock\'s rock Pokémon shrug off plain tackles. Water and Grass melt them, and Fighting or Steel moves crack them open.', { yaw: 1.5 });
talker('world', 'p2', 'Fossil Fan', 'nerd2', 6, -198, 'The museum scientist can bring fossils back to life. Fossils turn up in Mt. Moon, east of here.', { yaw: -0.5 });
talker('world', 'p3', 'Stonemason', 'mason', 8, -180, 'Every autumn the hills toward Mt. Moon turn gold. Best season for hiking.', { wander: 3 });
npc('museum', 'museumguy', 'Dr. Vale', 'vale', 2, -3.5, { yaw: -0.3, talk: async () => {
  const f = count('helix') ? ['helix', 'omanyte'] : count('dome') ? ['dome', 'kabuto'] : null;
  if (!f) return say('Dr. Vale', flag('revived') ? 'How is our ancient friend adjusting to the modern world?' : 'Bring me any fossil and my revival chamber will do the rest. Mt. Moon is rich with them.');
  if (!await ask('Dr. Vale', `A genuine ${ITEMS[f[0]].name}! Shall I revive it?`)) return;
  give(f[0], -1); setFlag('revived'); sfx('surge'); G.area.onEvent?.('revive'); await wait(0.8); sfx('catch'); const b = addMon(makeMon(f[1], 15, { iv: 25, met: 'Pewter Museum' })); G.refreshHud(); await G.celebrate?.('mon', f[1]);
  await say('', `The ${ITEMS[f[0]].name} hummed with light… and ${DEX[f[1]].name} emerged!${b ? ' It was sent to your PC.' : ''}`);
} });
trainer('p_gym', 'g1', 'Jr. Trainer Flint', 'camper2', { x: 2.5, z: 1.8, yaw: -2.2 }, [['geodude', 9, ['tackle', 'rockthrow', 'harden']], ['sandshrew', 10, ['scratch', 'mudslap', 'harden']]], 'Nobody reaches Brock without going through me!', 'I\'m out of steam.', 'Brock is tougher than I am. Way tougher.', { sight: 5, biome: 'rock', heal: 1 });
npc('p_gym', 'brock', 'Brock', 'brock', 0, -9.5, { talk: async () => {
  if (flag('brock')) return say('Brock', 'The road east leads through Mt. Moon. Stay steady.');
  await say('Brock', 'I\'m Brock, leader of the Pewter Gym. My Pokémon and I were shaped by this mountain stone.', 'Show me whether your resolve is harder than rock.');
  if (!await G.fight({ team: [['geodude', 10, ['tackle', 'rockthrow', 'harden']], ['onix', 12, ['tackle', 'rocktomb', 'screech', 'harden']]], trainer: { name: 'Leader Brock', look: 'brock', smart: 0.45, boss: true, soft: 0.65, prize: 1500 }, biome: 'rock' })) return;
  setFlag('brock'); G.S.badges.push('boulder'); await say('Brock', 'I misjudged you. Your team bends where mine would break.'); await gotBadge('boulder', 'Boulder');
  await gotItem('tm_bomb'); await gotItem('revive', 1); healed(); await say('Brock', 'Use that disc from your bag to teach Rock Tomb. Marts will now stock better supplies for you.');
} });

// ---------------- Route 3 & Mt Moon ----------------
route('route3', 0.18, 5, 'r31', 'Youngster Tobin', 'kid2', [['rattata', 10], ['ekans', 10]], 'New shorts, new route, new battle!', 'Even my shorts are sad.', 'I\'ll win next autumn.');
route('route3', 0.45, 5, 'r32', 'Lass Maren', 'lass', [['jigglypuff', 11], ['spearow', 11]], 'You\'re standing in my leaf pile. Duel!', 'Fair enough, you can keep a leaf.', 'Someone in black uniforms hiked into the cave this morning.');
route('route3', 0.75, 5, 'r33', 'Youngster Ivo', 'kid3', [['mankey', 12], ['spearow', 11]], 'Last one to the mountain buys lunch!', 'Guess lunch is on me.', 'There\'s a Pokémon Center at the foot of Mt. Moon.', { heal: 1 });
npc('world', 'karpguy', 'Fish Merchant', 'merchant', 150, -195, { yaw: -2, talk: async () => {
  if (flag('karp')) return say('Fish Merchant', 'No refunds. Be patient with that one.');
  if (!await ask('Fish Merchant', 'Psst. A legendary catch, only ₽500. Want my Magikarp?')) return say('Fish Merchant', 'Your loss, friend.');
  if (G.S.money < 500) return say('Fish Merchant', 'Come back when your pockets jingle.');
  G.S.money -= 500; setFlag('karp'); sfx('coin'); const b = addMon(makeMon('magikarp', 15, { iv: 28, met: 'Mt. Moon Foothills' })); G.refreshHud(); await say('', `You got a Magikarp!${b ? ' It was sent to the PC.' : ''}`);
} });
trainer('cave', 'c1', 'Hiker Gruff', 'hiker2', { x: -8, z: 20, yaw: 0.6 }, [['geodude', 11], ['onix', 12]], 'Whoa! Mind the dark. A warm-up battle?', 'Solid as bedrock, kid.', 'Follow the glowing crystals to find your way.', { sight: 9, biome: 'cave' });
const rocket = (id, pos, team, pre, post, o = {}) => trainer('cave', id, 'Rocket Grunt', 'rocket', pos, team, pre, post, '…', { sight: 11, biome: 'cave', when: () => !flag('t_' + id), ...o });
rocket('c2', { x: 6, z: -4, yaw: -0.8 }, [['rattata', 12], ['zubat', 12]], 'Team Rocket business. This cave and every fossil in it belongs to us!', 'The boss is not going to like this.');
rocket('c3', { x: 10, z: -20, yaw: 0 }, [['ekans', 12], ['sandshrew', 13], ['zubat', 12]], 'End of the tunnel for you, pipsqueak.', 'Retreat! Pretend you never saw us!', { heal: 1 });
trainer('cave', 'c4', 'Collector Nils', 'nerd', { x: 0, z: -31, yaw: 0.9 }, [['ekans', 13], ['clefairy', 13]], 'Hey! I found those fossils first. Well… I saw them first.', 'Okay, okay. We\'ll split them.', 'Show your fossil to Dr. Vale at the Pewter Museum. Take the east exit to reach Cerulean.', { sight: 9, biome: 'cave' });
const fossil = (id, foe, x) => npc('cave', id, ITEMS[id].name, null, x, -38, { prop: 'fossil', r: 3, when: () => !flag('fossil'), talk: async () => {
  if (!['c2', 'c3', 'c4'].every((t) => flag('t_' + t))) return say('', `A ${ITEMS[id].name} rests here. This chamber isn't safe yet.`);
  if (!await ask('', `Take the ${ITEMS[id].name}? The other will stay with Nils.`)) return;
  setFlag('fossil'); await gotItem(id); await gotItem('waterstone'); await say('Collector Nils', `Then the ${ITEMS[foe].name} is mine. Pleasure doing business!`); G.refreshNpcs();
} });
fossil('helix', 'dome', -4.9); fossil('dome', 'helix', -3.1);

// ---------------- Cerulean ----------------
talker('world', 'r4', 'Hiker', 'hiker', 226, -215, 'Downhill all the way to Cerulean from here. Mind the Ekans.', { yaw: -1 });
npc('world', 'rival3', '{rival}', 'blue', 292, -234, { yaw: 0, sight: 10, trigger: 1, when: () => !flag('rival3'), talk: async () => {
  await say('{rival}', '{name}! Still one step behind me. I just cleaned out the Gym and flattened five trainers on that bridge.', 'Let me show you what real training looks like.');
  if (await rivalFight([['pidgeotto', 16], ['rattata', 15], ['abra', 15], [EVO[rivalStarter()] || 'ivysaur', 17]], { tr: { surge: true }, biome: 'meadow' })) { setFlag('rival3'); healed(); await say('{rival}', 'Grr. Fine. There\'s a collector named Bill out on the cape. Try not to get lost.'); }
} });
talker('world', 'k1', 'Officer Dana', 'officer', 284, -214, 'Team Rocket has been nosing around Nugget Bridge. If a stranger offers you a job, think twice.', { yaw: 1.5 });
talker('world', 'k2', 'Cyclist', 'cyclist', 304, -210, 'Misty\'s water team drowns most challengers. Grass and Electric moves turn the tide.', { wander: 2 });
talker('world', 'k3', 'Angler', 'angler', 300, -198, 'Abra naps in the grass past the bridge. Hard to catch, worth every ball.', { yaw: -2 });
trainer('c_gym', 'g2', 'Swimmer Coral', 'coral', { x: -3.5, z: 1.6, yaw: 0.6 }, [['staryu', 15], ['psyduck', 16]], 'The water\'s fine. Dive in!', 'Wiped out!', 'Misty is the current you can\'t swim against.', { sight: 6, biome: 'water', heal: 1 });
npc('c_gym', 'misty', 'Misty', 'misty', 0, -9.5, { talk: async () => {
  if (flag('misty')) return say('Misty', 'Cross Nugget Bridge and find Bill. He\'s odd, but brilliant.');
  await say('Misty', 'So you\'re the new challenger. I\'m Misty, and my strategy is simple: all-out attack with Water types.', 'Ready to get soaked?');
  if (!await G.fight({ team: [['staryu', 17, ['waterpulse', 'swift', 'tackle', 'harden']], ['starmie', 20, ['waterpulse', 'swift', 'watergun', 'confusion']]], trainer: { name: 'Leader Misty', look: 'misty', smart: 0.55, boss: true, surge: true, prize: 2500 }, biome: 'water' })) return;
  setFlag('misty'); G.S.badges.push('cascade'); await say('Misty', 'Whoa. You really rode that wave. Take this, you earned it.'); await gotBadge('cascade', 'Cascade'); await gotItem('tm_pulse'); await gotItem('superpotion', 3); healed();
} });
// ---------------- Nugget Bridge ----------------
const bridge = [['Bug Catcher Sol', 'bug4', [['butterfree', 15], ['beedrill', 15]], 'Bridge rule number one: nobody crosses for free!', 'Rule two: lose gracefully.'],
  ['Lass Juno', 'lass3', [['nidoran', 15], ['oddish', 16]], 'One down, four to go. I\'m number two!', 'Okay, three to go.'],
  ['Youngster Bram', 'kid4', [['sandshrew', 16], ['mankey', 16]], 'You look tired. Perfect time to battle!', 'You were not tired.'],
  ['Camper Elle', 'elle', [['pidgeotto', 16], ['ekans', 16]], 'I can smell victory from here.', 'That was just the river.'],
  ['Jr. Trainer Rex', 'camper3', [['raticate', 17]], 'Last stop before the prize!', 'Go claim it, champ.']];
const cleared = () => bridge.every((_, i) => flag('t_nb' + i));
bridge.forEach(([n, l, t, a, b], i) => trainer('world', 'nb' + i, n, l, { x: 292 + (i % 2 ? 2 : -2), z: -252 - i * 9 }, t, a, b, 'Nice match! Keep going.', { sight: 7, heal: i % 2 === 1, prize: 600, biome: 'river', when: () => flag('misty') }));
npc('world', 'nbwall', 'Bridge Warden', 'warden', 292, -246, { when: () => !flag('misty'), talk: () => say('Bridge Warden', 'Nugget Bridge is open to trainers holding the Cascade Badge. Earn it from Misty first.') });
trainer('world', 'nbr', 'Recruiter', 'recruiter', { x: 293, z: -302 }, [['ekans', 17], ['raticate', 17], ['zubat', 17]], 'Congratulations, you cleared the gauntlet! Have a Nugget.', 'You\'ll regret turning us down.', '', { sight: 12, biome: 'meadow', when: () => !flag('t_nbr'), prize: 1000 });
{ const n = NPCS[NPCS.length - 1]; n.talk = async () => {
  if (!flag('nugget')) { await say('Recruiter', 'Five for five! Have a Nugget on the house.'); setFlag('nugget'); await gotItem('nugget'); }
  await say('Recruiter', 'Now, how would you like to join Team Rocket? Great pay. Matching outfits.'); await choose('', 'Your answer?', [{ label: 'No way!', value: 1 }, { label: 'Absolutely not.', value: 1 }]);
  if (await G.fight({ team: n.team, trainer: { name: 'Rocket Recruiter', look: 'recruiter', smart: 0.5, prize: 1000 }, biome: 'meadow' })) { setFlag('t_nbr'); healed(); await say('Recruiter', 'You\'ll regret turning us down!'); }
}; }
route('route25', 0.8, -4, 'r251', 'Hiker Dune', 'hiker3', [['onix', 17], ['geodude', 17]], 'A stranger on my favorite hike! Let\'s rumble!', 'That rattled my canteen.', 'Bill\'s cottage sits at the tip of the cape.');

// ---------------- Bill ----------------
npc('cottage', 'billmon', 'Clefairy?', null, -1.5, -1.5, { prop: 'mon', mon: 'clefairy', yaw: 0.5, when: () => !flag('bill'), talk: async () => {
  await say('Clefairy?', 'Hi! Don\'t be alarmed. It\'s me, Bill. I\'m a person. Mostly.', 'My teleport experiment went sideways and fused me with a Clefairy. Could you run the separation program on that console?');
  if (!await ask('', 'Start the Cell Separator?')) return say('Bill', 'I\'ll just… wait here. Being round.');
  music(null); sfx('surge'); G.area.onEvent?.('separate'); G.warpFlash(); await wait(1.5); sfx('pop'); setFlag('bill'); G.refreshNpcs();
  await say('Bill', 'Hands! I have hands again! Thank you, {name}.', 'Take this. There\'s a party aboard the S.S. Anne in Vermilion City, and I\'d much rather stay home with my research.');
  await gotItem('ticket'); setFlag('ending'); G.dirty = true;
  await say('Bill', 'Vermilion lies south of Cerulean. Take the road past the gardens below town. Fair winds, {name}!');
} });
talker('cottage', 'bill', 'Bill', 'bill', -1.5, -1.5, 'Enjoy the S.S. Anne for me. And keep filling that Pokédex!', { yaw: 0.5, when: () => flag('bill') });

// ---------------- services ----------------
for (const id of ['v_center', 'p_center', 'm_center', 'c_center']) {
  npc(id, 'nurse', 'Nurse', 'nurse', 0, -4.3, { r: 3.6, talk: async () => { await say('Nurse', 'Welcome in! Let me take care of your team.'); sfx('heal'); G.area.onEvent?.('heal'); G.warpFlash('#ffd0e0'); healed(); G.S.respawn = id; G.save(); await wait(0.8); await say('Nurse', 'All rested and ready. I saved your progress too. Safe travels!'); } });
  npc(id, 'pc', 'PC', null, 6, -4.4, { prop: 'none', r: 2.2, talk: () => G.openPC() });
  talker(id, 'guest', 'Trainer', { v_center: 'kid5', p_center: 'lass4', m_center: 'hiker4', c_center: 'swimmer' }[id], -4, 1.5, { v_center: 'Extra Pokémon you catch go straight to the PC in the corner.', p_center: 'If you\'re struggling with Brock, try catching a Mankey on Route 22.', m_center: 'Clefairy hide deep in Mt. Moon. Carry a few extra balls.', c_center: 'Filled the Surge gauge? Save it for the foe\'s strongest Pokémon.' }[id], { yaw: 0.8 });
}
for (const id of ['v_mart', 'p_mart', 'c_mart']) npc(id, 'clerk', 'Clerk', 'clerk', -6, -1.5, { yaw: Math.PI / 2, r: 3.8, talk: async () => { if (id === 'v_mart' && flag('rival1') && !flag('parcel')) return parcel(); await say('Clerk', 'Welcome! What can I get you?'); await G.openShop(); } });

// ---------------- ground items & signs ----------------
export const PICKUPS = [['i1', 'world', ...xz(along('route1', 0.55), -8), 'potion', 2], ['i2', 'world', -21, 155, 'potion', 1], ['i3', 'world', -78, 24, 'pokeball', 5], ['i4', 'world', 8, -30, 'fullheal', 2], ['i5', 'world', ...xz(along('forest', 0.33), -7), 'pokeball', 5], ['i6', 'world', ...xz(along('forest', 0.68), 6), 'rarecandy', 1], ['i7', 'world', -16, -170, 'ether', 1], ['i8', 'world', ...xz(along('route3', 0.35), -8), 'revive', 1], ['i9', 'cave', -18, 4, 'rarecandy', 1], ['i10', 'cave', 18, -15, 'superpotion', 2], ['i11', 'cave', -11, -36, 'greatball', 3], ['i12', 'world', 250, -226, 'nugget', 1], ['i13', 'world', 340, -318, 'rarecandy', 1]];
for (const [id, area, x, z, it, n] of PICKUPS) npc(area, id, 'Item', null, x, z, { prop: 'item', r: 2.4, when: () => !flag(id), talk: async () => { setFlag(id); G.refreshNpcs(); await gotItem(it, n); } });
for (const [id, x, z, yaw, t, txt] of [['s1', 7, 128, 0, 'ROUTE 1', 'North to Viridian City.'], ['s2', 7, 42, 0, 'VIRIDIAN CITY', 'Viridian City. Green in every season.'], ['s3', -28, 18, 0.8, 'ROUTE 22', 'West to the Pokémon League gate.'], ['s4', 8, -162, 0, 'PEWTER CITY', 'Pewter City, carved from the mountain.'], ['s5', 270, -203, -1.4, 'CERULEAN CITY', 'Cerulean City, where blossoms meet the water.'], ['s6', 154, -206, -1.2, 'MT. MOON', 'Mt. Moon tunnel. Exit on the far side leads to Cerulean.']]) npc('world', id, 'Sign', null, x, z, { prop: 'sign', text: t, yaw, talk: () => say('', txt) });

addMissingnoStory({ npc });
addExploration({ npc, trainer, gotItem });
installCampaign({ npc, trainer, gotItem, gotBadge });
installBlocks(npc, () => G.campaign);

// ---------------- triggers ----------------
// Returns a handler if stepping here should fire a story event.
export function trigger(area, p) {
  if (G.showcase) return p.z < 58 && area === 'world' ? async () => { await say('', 'The showcase ends here. Start a New Game from the title screen to travel on to Viridian City.'); G.nudge(0, 4); } : null;
  if (area === 'world') {
    if (!flag('oakmet') && p.z < 130) return oakMeets;
    if (G.S.starter && !flag('rival1')) return async () => { await G.warp('lab'); await rival1(); };
    if (!flag('dex') && p.z < -22 && G.S.party.length) return async () => { await say('Guard', `The ${p.x < -20 ? 'trail ahead' : 'road to the forest'} is closed to unregistered trainers. Bring a Pokédex from Professor Oak.`); G.nudge(0, 4); };
    if (!flag('brock') && p.x > 36 && p.z < -150 && p.x < 170) return async () => { await say('Guide', 'Hey! Brock has been hoping for a challenger. His Gym is on the west side of town. Come back with a badge!'); G.nudge(-4, 0); };
    if (!flag('misty') && p.z < -248 && p.x > 270) return async () => { await say('Bridge Warden', 'Cascade Badge holders only, sorry!'); G.nudge(0, 4); };
    if (flag('misty')) for (let i = 0; i < 5; i++) if (!flag('t_nb' + i) && p.z < -253 - i * 9 && p.x > 285) return () => G.engage('nb' + i);
    if (!flag('t_nbr') && (p.z < -305 ? p.x > 200 : p.z < -285 && p.x > 200 && p.x < 284) && cleared()) return () => G.engage('nbr');
  }
  if (area === 'cave') {
    if (!flag('t_c2') && p.z < -8) return () => G.engage('c2');
    if (!flag('t_c3') && p.z < -24) return () => G.engage('c3');
    if (!flag('t_c4') && p.z < -33) return () => G.engage('c4');
    if (!flag('fossil') && p.z < -43) return async () => { await say('Collector Nils', 'Wait! Pick a fossil before you head out!'); G.nudge(0, 4); };
  }
  if (area === 'lab' && G.S.starter && !flag('rival1') && p.z > 2.5) return rival1;
  return campaignTrigger(area, p) || missingnoTrigger(area, p);
}
export async function onEnter(area) {
  if (area.out?.kind === 'center') G.S.respawn = area.id;
  if (area.id === 'v_mart' && flag('rival1') && !flag('parcel')) return parcel;
  if (area.id === 'lab' && !flag('oakmet')) return async () => { setFlag('oakmet'); setFlag('mom'); };
  return G.showcase ? null : campaignEnter(area);
}

// ---------------- objectives ----------------
const at = (area, x, z) => ({ area, x, z });
export function objective() {
  if (!flag('mom') && !flag('oakmet') && G.area?.id === 'home') return { t: 'Talk to Mom', ...at('home', 2.4, -1) };
  if (!G.S.starter) return G.area?.id === 'lab' ? { t: 'Choose a partner Pokémon', ...at('lab', 4, -1.5) } : { t: 'Find Professor Oak', ...at('lab', 0, -3.5) };
  if (!flag('rival1')) return { t: 'Leave the lab', ...at('lab', -2, -1.5) };
  if (!flag('parcel')) return { t: 'Visit the Poké Mart in Viridian City', ...at('v_mart', -6, -1.5) };
  if (!flag('dex')) return { t: "Deliver Oak's Parcel to Professor Oak", ...at('lab', 0, -3.5) };
  if (!flag('brock')) return { t: 'Defeat Brock at the Pewter Gym', ...at('p_gym', 0, -9.5), side: flag('rival22') ? '' : 'Optional: {rival} waits on Route 22' };
  if (!flag('fossil')) return { t: 'Investigate Mt. Moon', ...at('cave', -4.9, -38) };
  if (!flag('rival3')) return { t: 'Travel to Cerulean City', ...at('world', 292, -234), side: 'Optional: revive your fossil in Pewter' };
  if (!flag('misty')) return { t: 'Defeat Misty at the Cerulean Gym', ...at('c_gym', 0, -9.5) };
  if (!cleared()) { const i = bridge.findIndex((_, k) => !flag('t_nb' + k)); return { t: `Conquer Nugget Bridge (${i}/5)`, ...at('world', 292, -252 - i * 9) }; }
  if (!flag('t_nbr')) return { t: 'Claim the prize past the bridge', ...at('world', 293, -302) };
  if (!flag('ending')) return { t: "Visit Bill's Sea Cottage", ...at('cottage', -1.5, -1.5) };
  return campaignObjective();
}
// Translate an objective into a point inside the current area.
export function waypoint(o, area, p) {
  if (!o || o.free) return null;
  const via = campaignWaypoint(o, area, p); if (via !== undefined) return via;
  if (o.area === area.id) return o;
  const side = (x) => (x > 183 ? 'east' : 'west');
  const out = area.id === 'cave' ? null : area.out;
  const target = o.area === 'world' ? o : o.area === 'cave' ? CAVES.west.door : Object.values(BUILDING).find((b) => b.to === o.area).door;
  if (area.id === 'cave') return area.ends[side(target.x)];
  if (out) return area.exit;
  if (o.area === 'cave') return CAVES[side(p.x)].door;
  if (side(p.x) !== side(target.x)) return CAVES[side(p.x)].door;
  return target;
}
