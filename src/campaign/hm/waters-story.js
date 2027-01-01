import { G } from '../../state.js';
import { has, owns, dist } from './common.js';
import { WATERS, wflag } from './waters.js';

// People and small games on the water laid out in waters.js. Runs in Node too.

/** The race under way, if any: { g, area, i, t, on, save }. `fx(kind, x, z)` is filled in by the view. */
export const play = { race: null, fx: null };

const got = (g) => g.keys.filter(has).length;

// ---------------------------------------------------------------- what people say

const GATHER = {
  cargo: {
    name: 'Skipper Maren', look: 'captain', one: 'cargo crate', many: 'crates', prize: [['rarecandy', 2]],
    ask: ['Last night\'s squall tossed four of my crates overboard. They float, thankfully. My dignity sank.',
      'I spotted them drifting around this cay: one to the west, one to the east, one near the stone arch, and one far off toward Starfall Key in the west.'],
    some: (n, all) => `${n} of ${all} crates! The rest are still bobbing around the southern channels. Just ride over them to haul them in.`,
    done: 'Every last crate! You\'ve got the makings of a deckhand. Here, take the good stuff from the top crate.',
    after: 'Next squall, I\'m tying the cargo down. And myself, for good measure.',
  },
  balls: {
    name: 'Pip', look: 'kid3', one: 'beach ball', many: 'beach balls', prize: [['greatball', 5]],
    early: 'My beach balls blew out to sea! If only somebody could surf out and get them.',
    ask: ['You can surf? Three of my beach balls blew out into the bay. They\'re floating out past the buoys, mostly to the west.', 'Ride right into them and they\'ll come along.'],
    some: (n, all) => `That's ${n} of ${all}! Keep looking out in the bay.`,
    done: 'You found every beach ball! Here, these ones are for catching Pokémon.',
    after: 'I\'m holding on to them with both hands now. And one foot.',
  },
  pots: {
    name: 'Net Mender Oona', look: 'granny', one: 'crab pot', many: 'crab pots', prize: [['ultraball', 3]],
    ask: ['A Kingler snipped the lines on three of my crab pots. Spiteful little thing.', 'They drifted north, around Driftwood Bar and up toward Angler\'s End. Scoop them up as you pass?'],
    some: (n, all) => `${n} of ${all} pots. The others must be bobbing further up the bay.`,
    done: 'My pots! Empty, of course, but they\'re mine. Take these for your trouble.',
    after: 'Double knots from now on. Let\'s see that Kingler chew through those.',
  },
  lanterns: {
    name: 'Sage Ivara', look: 'channeler2', one: 'floating lantern', many: 'lanterns', prize: [['rarecandy', 2]],
    ask: ['Each year challengers set lanterns on this lake for luck. This year the current carried four of them astray.',
      'Gather them from the western water, near the falls, and from beside the old islet. Then I can set them right.'],
    some: (n, all) => `${n} of ${all} lanterns. Look across the lake, on both sides of the bridge.`,
    done: 'Four small lights, home again. Whatever luck they carried is yours now.',
    after: 'The League will still be there tomorrow. The lake, too.',
  },
  floats: {
    name: 'Surveyor Quill', look: 'researcher2', one: 'survey float', many: 'floats', prize: [['maxrevive', 1], ['ultraball', 5]],
    ask: ['Oh, thank goodness, a swimmer. I rowed out here to read my survey floats and my boat rowed itself home.',
      'Could you collect the four floats on the lake? They glow, so they\'re hard to miss.'],
    some: (n, all) => `${n} of ${all} floats. They bob on either side of the crossing.`,
    done: 'All four, and the readings are fascinating. Please, take some of my supplies. I\'ll swim back. Eventually.',
    after: 'I\'ve decided to study this rock a while longer. For science.',
  },
};

const RACE = {
  race: {
    name: 'Coach Tavi', look: 'swimmerf2', prize: [['rarecandy', 2], ['ultraball', 3]],
    ask: ['Welcome to Sunwake Surf Club! Think you can ride my course?',
      'Pass through every hoop in order. The clock starts at the first one, just west of here, and the course loops around the beacon rock and back past this key.'],
    offer: (t) => `Take on the hoop course? You get ${t} seconds.`,
    go: 'Ride through the golden hoop to start the clock!',
    win: (t) => `${t} seconds! That\'s club-record pace. The prize is yours.`,
    again: (t) => `${t} seconds. Still flying!`,
    lose: 'Out of time! Come back and give it another go.',
    after: 'Back for another lap? The hoops miss you.',
  },
  lap: {
    name: 'Ranger Zuri', look: 'safariman', prize: [['ultraball', 5]],
    early: 'This landing leads out onto the great lake. Come back once you can surf and I\'ll show you my patrol lap.',
    ask: ['Rangers check the lake by riding one lap around Mirror Isle. We time it, purely for science.',
      'Follow the hoops west around the island. The clock starts at the first hoop.'],
    offer: (t) => `Ride the patrol lap? You get ${t} seconds.`,
    go: 'Ride through the golden hoop to start the lap!',
    win: (t) => `${t} seconds around the lake. The Psyduck barely noticed you. Here\'s a ranger\'s thank-you.`,
    again: (t) => `${t} seconds. Neat riding!`,
    lose: 'Time\'s up. The lake isn\'t going anywhere, so try again.',
    after: 'Fancy another lap of the lake?',
  },
};

// ---------------------------------------------------------------- games

function gatherer(api, W, g) {
  const T = GATHER[g.id], all = g.keys.length;
  api.npc(W.area, wflag(g.host), T.name, T.look, W.at[g.host], { talk: async () => {
    if (has(g.flag)) return api.say(T.name, T.after);
    const n = got(g);
    if (n === all) {
      await api.say(T.name, T.done);
      api.mark(g.flag);
      for (const [id, k] of T.prize) await api.item(id, k);
      return;
    }
    if (!n && T.early && !owns('surf')) return api.say(T.name, T.early);
    await api.say(T.name, n ? T.some(n, all) : T.ask);
  } });
}

function racer(api, W, g) {
  const T = RACE[g.id];
  api.npc(W.area, wflag(g.host), T.name, T.look, W.at[g.host], { talk: async () => {
    if (T.early && !owns('surf')) return api.say(T.name, T.early);
    if (play.race?.g === g) {
      if (await api.ask(T.name, 'Give up this run?')) play.race = null;
      return;
    }
    await api.say(T.name, has(g.flag) ? T.after : T.ask);
    if (!await api.ask(T.name, T.offer(g.time))) return;
    play.race = { g, area: W.area, i: 0, t: 0, on: false, save: G.S, warned: false };
    api.sfx('select'); api.toast(T.go);
  } });
  api.trigger(W.area, () => {
    const R = play.race;
    if (!R || R.g !== g || !R.end) return null;
    return async () => {
      play.race = null;
      if (R.end === 'lose') { api.sfx('debuff'); await api.say(T.name, T.lose); return; }
      api.sfx('level');
      const t = R.t.toFixed(1);
      if (has(g.flag)) return api.say(T.name, T.again(t));
      await api.say(T.name, T.win(t));
      api.mark(g.flag);
      for (const [id, k] of T.prize) await api.item(id, k);
    };
  });
}

/** Per-frame checks while the player may move. */
export function tickWaters(api, W, dt) {
  const p = G.player, riding = !!G.campaign?.surfing;
  for (const id in W.games) {
    const g = W.games[id];
    if (g.kind !== 'gather' || !riding || has(g.flag)) continue;
    for (let i = 0; i < g.pts.length; i++) {
      if (has(g.keys[i]) || dist(p, g.pts[i]) > g.r) continue;
      api.mark(g.keys[i]);
      api.sfx('item'); play.fx?.('pick', ...g.pts[i]);
      const n = got(g), T = GATHER[g.id];
      api.toast(n === g.keys.length ? `All ${n} ${T.many} found! Return to ${T.name}.` : `Picked up a ${T.one} (${n}/${g.keys.length})`);
    }
  }
  const R = play.race;
  if (!R || R.end) return;
  if (R.area !== W.area || R.save !== G.S) { play.race = null; return; }
  const g = R.g;
  if (R.on) {
    R.t += dt;
    if (!R.warned && g.time - R.t < 10) { R.warned = true; api.toast('10 seconds left!'); }
    if (R.t > g.time) { R.end = 'lose'; return; }
  }
  if (riding && dist(p, g.pts[R.i]) < g.r) {
    play.fx?.('hoop', ...g.pts[R.i]);
    R.on = true; R.i++;
    if (R.i >= g.pts.length) { R.end = 'win'; return; }
    api.sfx('coin');
    api.toast(`Hoop ${R.i}/${g.pts.length} · ${Math.ceil(g.time - R.t)} s left`);
  }
}

// ---------------------------------------------------------------- places

function critter(api, W, id, species, line) {
  api.mon(W.area, wflag(W.area.slice(2) + '_' + id), species, W.at[id], { talk: async () => { api.cry(api.DEX[species].no); await api.say('', line); } });
}

function sea(api, W) {
  const A = W.area, { say } = api;
  const swim = (id, name, look, team, pre, post, after) => {
    const at = W.at[id];
    api.trainer(A, wflag(id), name, look, at, team, pre, post, after, { swim: true, turn: [at[2]], sight: 7, biome: 'sea', smart: 0.5 });
  };
  swim('swimmer1', 'Swimmer Bodhi', 'swimmer2', [['starmie', 40], ['dewgong', 40]], 'Off the beaten lane? I like your style. Battle me!', 'You rode right over me.', 'Swim under that stone arch. Everyone does it at least twice.');
  swim('swimmer2', 'Swimmer Leilani', 'swimmerf', [['cloyster', 40], ['golduck', 41]], 'The scenic route has a toll, and the toll is a battle!', 'Consider the toll waived.', 'The stargazer on the key ahead claims the sea has its own constellations.');

  critter(api, W, 'barMon', 'kingler', 'Kingler is guarding this sandbar with tremendous seriousness. It waves its big claw at a passing cloud.');

  const mon = wflag('rime_mon');
  api.mon(A, mon, 'dewgong', W.at.rimeMon, { when: () => !has(mon), talk: async () => {
    api.cry(api.DEX.dewgong.no);
    if (!await api.ask('', 'A Dewgong basks among the frost crystals. It lifts its head and calls out. Approach it?')) return;
    const r = await api.wild('dewgong', 42, { biome: 'sea' });
    if (r === true || r === 'caught') { api.mark(mon); if (r === true) await say('', 'Dewgong slips into the cold water and is gone.'); }
  } });

  // a star chart that leads to a buried cache
  const g = W.games.chart, who = 'Stargazer Orin', read = g.flag + '_read';
  const clue = '"Where gulls stand in a row on the sand north of the twin peaks, dig just west of the blue umbrella."';
  api.npc(A, wflag('gazer'), who, 'gentleman2', W.at.gazer, { talk: async () => {
    if (has(g.flag)) return say(who, 'So the old chart was true! I\'d have dug it up myself, but I get seasick. On an island. It\'s a whole thing.');
    if (has(read)) return say(who, ['Did you write it down? Here it is again:', clue]);
    await say(who, ['A visitor, and in daylight! I chart the stars from here. Lately I\'ve been charting something else.',
      'My grandmother hid a sailor\'s cache and left the directions on that brass orrery. Go on, have a look. You\'re spryer than I am.']);
  } });
  api.spot(A, wflag('orrery'), 'Read the orrery', W.at.orrery, async () => {
    if (has(g.flag)) return say('', 'The brass rings turn slowly. The engraving has given up its secret.');
    await say('', 'Tiny words are engraved around the brass rings:', clue);
    api.mark(read);
  }, { r: 3 });
  api.spot(A, wflag('cache'), 'Dig in the sand', W.at.cache, async () => {
    await say('', 'You dig where the chart said. Your hand strikes a wooden lid!');
    api.sfx('item'); api.mark(g.flag);
    await api.item('moonstone'); await api.item('nugget');
  }, { r: 3, when: () => has(read) && !has(g.flag) });
}

export function watersStory(api) {
  for (const W of Object.values(WATERS)) {
    for (const g of Object.values(W.games)) {
      if (g.kind === 'gather') gatherer(api, W, g);
      if (g.kind === 'race') racer(api, W, g);
    }
  }
  if (WATERS.k_sea) sea(api, WATERS.k_sea);
  if (WATERS.k_fuchsia) critter(api, WATERS.k_fuchsia, 'barMon', 'psyduck', 'Psyduck swam all the way out to this sandbar and now can\'t remember why.');
  if (WATERS.k_safari) critter(api, WATERS.k_safari, 'lotusMon', 'slowpoke', 'Slowpoke is fishing with its tail. It has been waiting here since spring.');
}
