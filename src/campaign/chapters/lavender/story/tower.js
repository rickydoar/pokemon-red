import { G } from '../../../../state.js';
import { MOVES } from '../../../../data.js';
import { T1, T2, T3, ghostHook } from '../layout/tower.js';
import { F, ghostState } from '../layout/flags.js';
import { has, holds, hasScope, calmed, dist, goal, stepBack } from './common.js';

const GRUNTS = ['lav_g1', 'lav_g2', 'lav_g3'];
const rivalDone = () => has(F.rival) || has(F.ghost) || has(F.flute);
const gruntDone = (id) => has('t_' + id) || has(F.flute);

export function ghostGoal() {
  if (!rivalDone()) return goal('tower1', T1.spots.rival, 'Investigate Pokémon Tower');
  return goal('tower3', T3.ghost, 'Climb to 7F of Pokémon Tower');
}
export function fluteGoal() {
  if (!rivalDone()) return goal('tower1', T1.spots.rival, 'Return to Pokémon Tower');
  if (!calmed()) return goal('tower3', T3.ghost, has(F.revealed) ? 'Calm the spirit of Marowak' : 'Unmask the ghost on 7F of Pokémon Tower', G.area?.id === 'tower_1f' ? { side: 'The keepers\' stair in the east waiting room leads to 6F' } : {});
  const i = GRUNTS.findIndex((id) => !gruntDone(id));
  if (i >= 0) return goal('tower3', T3.spots['g' + (i + 1)], 'Drive Team Rocket out of the tower');
  return goal('tower3', T3.spots.fuji, 'Rescue Mr. Fuji');
}

export function towerStory(api) {
  firstFloor(api); secondFloor(api); topFloor(api);
}

function firstFloor(api) {
  const { say, talker, G } = api, A = 'tower1', P = T1.spots;

  const rivalTeam = () => {
    const cover = api.rivalPick({ charmander: ['gyarados', 'exeggcute'], squirtle: ['exeggcute', 'growlithe'], bulbasaur: ['growlithe', 'gyarados'] });
    return [['pidgeotto', 25], [cover[0], 23], [cover[1], 22], ['kadabra', 22], [api.rivalMon(1), 26]];
  };
  const rival = async () => {
    if (rivalDone()) return;
    await say('{rival}', ['{name}! What are you doing in a gloomy place like this?', 'Your Pokémon aren\'t… gone, are they? No? Then let\'s see if they\'ve gotten any tougher!']);
    if (!await api.rival(rivalTeam(), { biome: 'tower', tr: { smart: 0.6 } })) return;
    api.setFlag(F.rival);
    await say('{rival}', ['Unbelievable. I trained all week for that.', 'Don\'t bother going higher. There\'s some ghost up there and my attacks went right through it. Not that I ran away.', 'I\'m off to fill my Pokédex. Smell ya later!']);
    api.mark(F.rival);
  };
  api.npc(A, 'lav_rival', '{rival}', 'blue', P.rival, { when: () => !rivalDone(), talk: rival, trigger: 1, r: 3.2 });
  api.trigger(A, (p) => !rivalDone() && p.z < 3 && (() => G.engage('lav_rival')));

  talker(A, 'lav_t1m1', 'Mourner', 'granny', P.mourner1, 'I come to tell my Butterfree about my week. It\'s mostly about soup. She always liked soup.');
  talker(A, 'lav_t1m2', 'Mourner', 'merchant', P.mourner2, () => (calmed()
    ? 'Did you feel that? Like the whole building finally let out its breath.'
    : 'Those Rocket thugs marched straight past the offerings. Have they no shame at all?'));
  talker(A, 'lav_t1k', 'Tower Attendant', 'channeler', P.keeper, () => (calmed()
    ? 'Peace has returned to these halls. Walk gently all the same.'
    : ['This is the second floor of Pokémon Tower. Please keep your voice low.', 'The channelers on the upper floors have fallen under some spell. Forgive them if they lash out.']));

  api.trainer(A, 'lav_t10', 'Channeler Opal', 'channeler', P.t_ch1, [['gastly', 23], ['gastly', 24]],
    'Grrraaah… Turn… back…', 'Huh? Where am I? Why am I growling?',
    'I\'m so sorry. Something cold crawled into my head.');
  api.spot(A, 'lav_t1grave', 'Read memorial', P.grave, () => say('', '"Here rest the friends who walked beside us. The road goes on, and so does our love."'));
}

function secondFloor(api) {
  const { say, talker, G } = api, A = 'tower2', P = T2.spots, C = T2.circle;

  let inside = false;
  api.onEnter(A, () => { inside = false; });
  const hurt = () => G.S.party.some((m) => m.hp < m.stats.hp || m.status || m.moves.some((v) => v.pp < MOVES[v.id].pp));
  const restore = async () => {
    api.event('heal'); G.warpFlash('#fff6e0'); api.heal();
    await say('', 'A gentle light wraps around your team. Your Pokémon are fully restored!');
  };
  api.trigger(A, (p) => {
    const d = dist(p, C);
    if (d > C[2] + 1.5) inside = false;
    if (inside || d > C[2]) return null;
    inside = true;
    if (!has('lav_circle')) return async () => { api.setFlag('lav_circle'); await say('', 'You step into a warded circle. The whispers fall silent.'); await restore(); };
    if (hurt()) return restore;
    return null;
  });

  talker(A, 'lav_healer', 'Channeler Willow', 'channeler2', P.healer, ['Stay within the circle as long as you need. No spirit can cross it.', 'My sisters weren\'t so lucky. If you must battle them, be kind about it.']);

  api.trainer(A, 'lav_t11', 'Channeler Vesper', 'channeler2', P.t_ch2, [['gastly', 24], ['haunter', 25]],
    'Give… me… your… warmth…', 'The fog in my head is lifting!',
    'Thank you. I dreamed I was a very rude teapot.');
  api.trainer(A, 'lav_t12', 'Channeler Juno', 'channeler', P.t_ch3, [['gastly', 23], ['gastly', 24], ['haunter', 25]],
    'Kekeke! Join us! JOIN US!', 'Wha— I would never cackle like that!',
    'Whatever waits above isn\'t evil. It\'s heartbroken. That can be far more dangerous.', { must: 11 });

  api.mon(A, 'lav_haunter', 'haunter', P.haunter, { when: () => !has('lav_haunter'), talk: async () => {
    api.cry(api.DEX.haunter.no);
    if (!await api.ask('', 'A Haunter grins down from the shadows of the alcove. Challenge it?')) return;
    const r = await api.wild('haunter', 27, { biome: 'tower', mon: { iv: 28 } });
    if (r === true || r === 'caught') api.mark('lav_haunter');
  } });
}

/** A wild battle in which Poké Balls pass straight through the foe. */
async function spiritFight(api, foe) {
  const { G, ITEMS } = api, done = api.fight({ foes: [foe], biome: 'tower' });
  const B = G.battle;
  if (B) {
    const spawn = B.spawn.bind(B);
    B.spawn = (m, mine) => { const s = spawn(m, mine); if (!mine && s?.c) s.c.ghost = 1; return s; };
    B.tryCatch = async (item) => { api.give(item, 1); api.sfx('whoosh'); await B.msg('The ball passes right through! This spirit can\'t be caught.'); return false; };
    const choose = B.chooseAction.bind(B);
    B.chooseAction = async () => {
      if (!G.autoBattle) return choose();
      const stash = Object.keys(G.S.bag).filter((k) => ITEMS[k]?.ball).map((k) => [k, G.S.bag[k]]);
      for (const [k] of stash) delete G.S.bag[k];
      try { return choose(); } finally { for (const [k, n] of stash) G.S.bag[k] = n; }
    };
  }
  return done;
}

function topFloor(api) {
  const { say, G } = api, A = 'tower3', P = T3.spots;
  const spirit = () => api.live('lav_spirit')?.c;
  const hauntBody = () => { const c = spirit(); if (c) c.ghost = 1; };
  const back = async () => { G.player.yaw = 0; await stepBack(api, 0, Math.max(0, 13 - G.player.z)); };

  const haunt = async () => {
    api.event('haunt'); api.sfx('psychic'); G.warpFlash('#6a4aa0');
    await say('Ghost', 'Leave… Leave this place…');
    if (!has(F.ghost)) {
      await say('', 'A shapeless shadow fills the passage. You can\'t tell what it is, and your Pokémon shrink away from it.');
      api.mark(F.ghost);
      await back();
      await say('', ['There must be some way to see its true form. Perhaps someone in Celadon City, to the west, would know.', 'Far below, an iron gate creaks open. The keepers\' stair on 6F now leads straight down to 1F.']);
      return;
    }
    await say('', 'The ghost is impossible to make out. You need something that can reveal its true form.');
    await back();
  };

  const confront = async () => {
    if (calmed()) return true;
    if (!hasScope()) { await haunt(); return false; }
    if (!has(F.ghost)) api.setFlag(F.ghost);
    if (!has(F.revealed)) {
      api.event('haunt'); api.sfx('psychic');
      await say('Ghost', 'Leave… Leave this place…');
      await say('', 'The Silph Scope grows warm in your hands. You raise it to your eye…');
      api.sfx('surge'); G.warpFlash('#c8f0ff'); api.event('reveal');
      api.mark(F.revealed); hauntBody(); await api.wait(1.6);
      api.cry(api.DEX.marowak.no); spirit()?.play?.('wail');
      await say('', 'The shadow peels away. The ghost was the restless spirit of Cubone\'s mother, Marowak!');
    }
    await say('', 'Marowak\'s spirit bars the way, trembling with grief and fury.');
    if (!api.auto && !await api.ask('', 'Face Marowak and calm her spirit?')) { await back(); return false; }
    const foe = api.makeMon('marowak', 30, { iv: 20, shiny: false, moves: ['bonemerang', 'headbutt', 'focusenergy', 'growl'] });
    const r = await spiritFight(api, foe);
    if (r === 'run') { await back(); return false; }
    if (r !== true && r !== 'caught') return false;
    api.sfx('heal'); hauntBody(); spirit()?.play?.('calm');
    await say('', 'Marowak lowers her club. The fury drains out of her, and she bows her head.');
    await say('', 'She gazes down toward the little house where her child is safe.');
    api.event('calm');
    const o = api.live('lav_spirit')?.obj;
    if (o) { const s0 = o.scale.x, y0 = o.position.y; await api.anim(1.4, (k) => { o.position.y = y0 + k * 1.6; o.scale.setScalar(Math.max(0.01, s0 * (1 - k))); }, api.ease.in); }
    api.mark(F.marowak);
    await say('', 'At peace at last, her spirit drifts away into the light.');
    return true;
  };

  ghostHook.use = confront; ghostHook.tick = hauntBody;
  api.trigger(A, () => has(F.flute) && !has(F.marowak) && (async () => api.mark(F.marowak)));
  api.trigger(A, (p) => !calmed() && p.z < 10.5 && p.z > 4 && Math.abs(p.x) < 3 && confront);
  api.mon(A, 'lav_spirit', 'marowak', P.marowak, { name: 'Ghost Marowak', label: 'Face Marowak', solid: 0, r: 0, scale: 1.7, when: () => ghostState() === 'marowak', talk: confront });

  const o = { when: () => !has(F.flute) };
  api.grunt(A, GRUNTS[0], P.g1, [['zubat', 27], ['golbat', 28], ['koffing', 27]],
    'How\'d you get past that ghost?! We had to take the long way. The very long way.',
    'I want a transfer. Anywhere with fewer ghosts.', { ...o, must: 8 });
  api.grunt(A, GRUNTS[1], P.g2, [['drowzee', 28], ['grimer', 28], ['raticate', 28]],
    'Cubone skulls fetch a fortune, you know. The old man just doesn\'t understand business.',
    'Okay! Okay! I\'m reconsidering my career!', { ...o, look: 'rocket2', must: 8 });
  api.grunt(A, GRUNTS[2], P.g3, [['arbok', 29], ['koffing', 29], ['golbat', 30]],
    'Nobody talks to the old geezer until he agrees to work for Team Rocket. That includes you!',
    'The boss is gonna hear about this! …Actually, let\'s not tell the boss.', { ...o, name: 'Rocket Captain', look: 'recruiter', smart: 0.6, must: 6 });

  // Nobody slips past the landing untouched.
  api.trigger(A, (p) => {
    if (p.z > -15 || !calmed()) return null;
    const id = GRUNTS.find((g) => !gruntDone(g));
    return id && (() => G.engage(id));
  });

  api.npc(A, 'lav_fuji_top', 'Mr. Fuji', 'fuji', P.fuji, { r: 3.2, when: () => !has(F.flute), talk: async () => {
    if (GRUNTS.some((id) => !gruntDone(id))) return say('Mr. Fuji', 'Be careful, child. Those ruffians are still about.');
    await say('Mr. Fuji', ['So you are the one who calmed Marowak. I came up here hoping to do the same.', 'She only ever wanted her little one to be safe. Thank you for helping her see that it is.']);
    await say('Mr. Fuji', 'Come, let us leave this place to its rest. My house stands at the foot of the tower.');
    await api.warp('fuji_house', 0, 0.5, Math.PI);
    await giveFlute(api);
  } });

  api.spot(A, 'lav_altar', 'Pay respects', P.altar, () => say('', 'Fresh flowers lie before a small stone carved with a mother and child. You bow your head.'), { r: 3 });
}

export async function giveFlute(api) {
  const { say } = api;
  if (has(F.flute) && holds('pokeflute')) return;
  await say('Mr. Fuji', has(F.flute) ? 'You\'ve misplaced the flute? No matter. I keep another for just such days.' : ['Your kindness deserves an answer. Please accept this.', 'Its song can wake any sleeper, however deep. I suspect the roads south will give you cause to play it.']);
  api.setFlag(F.lavender); api.setFlag(F.ghost); api.setFlag(F.marowak);
  if (!holds('pokeflute')) await api.item('pokeflute');
  api.sfx('flute');
  api.mark(F.flute);
}
