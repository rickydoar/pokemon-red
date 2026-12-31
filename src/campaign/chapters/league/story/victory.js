import { nameOf } from '../../../../data.js';
import { VICTORY } from '../layout/victory.js';
import { stage } from './kit.js';
import { pennant } from './quest.js';
import { VR2 } from '../floors/victoryroad/layout.js';
import { movingUp } from '../floors/victoryroad/moved.js';
import { legend } from '../../../legends/index.js';

const A = 'victoryroad', P = VICTORY.spots;
const DIRS = { north: [0, -1], east: [1, 0], south: [0, 1], west: [-1, 0] };

/** Names a compass direction as the player sees it on screen. */
function seen(dir, yaw) {
  const [x, z] = DIRS[dir], c = Math.cos(yaw), s = Math.sin(yaw);
  const right = x * c - z * s, ahead = -(x * s + z * c);
  return Math.abs(ahead) >= Math.abs(right) ? (ahead > 0 ? 'ahead' : 'back') : right > 0 ? 'right' : 'left';
}

export function install(api) {
  api = movingUp(api);
  const { G, say, flag, mark } = api, K = stage(api);

  // Strength can never be missing for good.
  const lendStrength = async (who) => {
    await say(who, 'No Strength HM? You won\'t get far in here. Lucky for you, the League keeps spares at the entrance.');
    await api.item('hm_strength');
  };
  api.npc(A, 'lg_sapper', 'Sapper Dunn', 'mason', P.sapper, { talk: async () => {
    if (!api.count('hm_strength')) return lendStrength('Sapper Dunn');
    await say('Sapper Dunn', flag('lg_vr2') ? 'Both barriers down. You\'ve got the makings of a sapper yourself. Two more floors to climb, mind.'
      : 'The old League builders sealed this road with stone barriers. Each one drops when boulders rest on its floor switches.',
    'Follow the grooves. The true groove runs clean all the way to a switch. The decoys end in rubble.');
  } });

  const pusher = () => G.S.party.find((m) => m.hp > 0 && api.DEX[m.id].types.some((t) => ['fighting', 'rock', 'ground', 'normal'].includes(t))) || G.S.party.find((m) => m.hp > 0) || G.S.party[0];

  for (const p of VICTORY.puzzles) {
    const gate = K.block(A, p.id), left = () => p.boulders.filter((b) => !flag(b.id)).length;
    const solve = async () => {
      if (flag(p.flag) || left()) return;
      api.sfx('bighit'); await K.fx('solved', p.flag, 2.5);
      await K.open(gate, p.flag);
      await say('', 'Stone grinds against stone, and the barrier sinks into the floor!');
    };
    gate.use = async () => {
      if (!left()) { await solve(); return false; }
      await say('', left() > 1 ? 'A massive stone barrier. Two grooves lead from it toward a pair of floor switches.' : 'A massive stone barrier. A groove leads from its base to a floor switch nearby.');
      return false;
    };
    for (const b of p.boulders) {
      api.spot(A, b.id, 'Push boulder', b.at, async () => {
        if (!api.count('hm_strength')) await lendStrength('Sapper Dunn');
        let dir = b.ways?.[0];
        if (b.ways && !api.auto) {
          const opts = ['ahead', 'left', 'right', 'back'].flatMap((l) => b.ways.filter((w) => seen(w, G.cam.yaw) === l).map((w) => ({ label: 'Push ' + l, value: w })));
          dir = await api.choose('', 'Grooves run out from this boulder. Which way will you push?', [...opts, { label: 'Leave it', value: null }], { back: null });
          if (!dir) return;
        } else if (!api.auto && !await api.ask('', 'A groove runs from this boulder to a floor switch. Use Strength?')) return;
        const m = pusher(); api.cry(api.DEX[m.id].no);
        api.toast(`${nameOf(m)} used Strength!`);
        api.sfx('push');
        if (b.ways && dir !== b.ways[0]) {
          await K.fx('nudge', { id: b.id, dir }, 2);
          api.sfx('rock');
          return say('', 'The boulder rolls into a heap of rubble and rocks back into place. That groove is a dead end.');
        }
        await K.fx('push', { id: b.id, to: b.to }, 3);
        mark(b.id); api.sfx('rock');
        if (left()) await say('', 'The switch sinks with a heavy clunk. One more switch to go.');
        else await solve();
      }, { solid: 1.2, r: 3.2, when: () => !flag(b.id) });
      // the boulder stays solid where it comes to rest
      api.spot(A, b.id + '_set', 'Boulder', b.to, null, { solid: 1.2, r: 0, off: true, when: () => flag(b.id) });
    }
    api.trigger(A, () => !flag(p.flag) && !left() && solve);
  }

  const side = K.block(A, VICTORY.sideBoulder.id);
  side.use = async (a, b) => {
    if (!api.count('hm_strength')) await lendStrength('Sapper Dunn');
    if (!api.auto && !await api.ask('', 'Use Strength to move the boulder?')) return false;
    const m = pusher(); api.cry(api.DEX[m.id].no); api.toast(`${nameOf(m)} used Strength!`); api.sfx('push');
    const v = G.area.blockViews?.get(b); if (v) await v.clear();
    api.toast('A hidden cache lies beyond!');
    return true;
  };

  // ---------- trainers ----------
  const o = { biome: 'cave', sight: 6 };
  K.trainer(A, 'lg_v1', 'Ace Trainer Naomi', 'acetrainer', P.t1, [['persian', 46], ['ninetales', 46], ['venusaur', 47]],
    'Welcome to Victory Road. Most dreams end in this first tunnel.', 'Yours clearly won\'t.', 'Keep your head. The mountain tests patience as much as power.', o);
  K.trainer(A, 'lg_v2', 'Juggler Pell', 'juggler', P.t2, [['hypno', 46], ['mrmime', 46], ['electrode', 47]],
    'Step right up! Watch the balls, watch the balls…', 'I dropped every single one.', 'I juggle to stay calm in the dark. It was working until you showed up.', o);
  K.trainer(A, 'lg_v3', 'Tamer Rhea', 'tamer2', P.t3, [['arcanine', 47], ['rhydon', 47]],
    'My partners can smell a challenger from a mile off.', 'Heel, both of you. Heel!', 'There\'s a boulder choking a side tunnel to the west. I heard something clink behind it.', o);
  K.trainer(A, 'lg_v4', 'Hiker Boulder', 'hiker', P.t4, [['golem', 46], ['onix', 47]],
    'They call me Boulder! Want to guess why?', 'Eroded…', 'My mother named me Gerald. Don\'t tell anyone.', o);
  K.trainer(A, 'lg_v5', 'Ace Trainer Cass', 'cooltrainer', P.t5, [['cloyster', 47], ['gengar', 47], ['blastoise', 48]],
    'Feel that draft? That\'s daylight. You\'ll have to earn it.', 'Go on, then. Into the light.', 'Warm air drifts in from the west, back by the second barrier. Strange for a cave.', o);
  K.trainer(A, 'lg_v6', 'Ace Trainer Idris', 'cooltrainer2', P.t6, [['magneton', 47], ['alakazam', 48], ['charizard', 48]],
    'I am the last trainer before the plateau. Show me you belong up there!', 'You belong up there.', 'The Elite Four fight back to back. Stock up before you go in.', { ...o, must: 6 });

  pennant(api, 2);
  api.npc(A, 'lg_scout', 'Scout Fen', 'scout', P.scout, { talk: async () => {
    if (flag('lg_scout')) return say('Scout Fen', 'I\'m mapping the rest of this place. From right here. Sitting down.');
    await say('Scout Fen', 'You moved that boulder? I\'ve been stuck behind it since breakfast!', 'Here, take some of my supplies. I packed for a month.');
    mark('lg_scout'); await api.item('maxpotion', 3);
  } });
  api.spot(A, 'lg_tablet', 'Read carvings', P.tablet, () => say('',
    'Hundreds of names cover the wall. Near the top, worn smooth: "Oak".',
    `At eye level, still dusty from the chisel: "${G.S.rival} was here first."`));

  legend(api, {
    area: VR2.id, id: 'moltres', lv: 50, at: VR2.spots.moltres, moves: 'flamethrower airslash ancientpower hurricane', iv: 31, biome: 'volcano',
    wake: 'moltres', calm: 'moltres_gone', lift: 0.12, scale: 1.5, once: true, place: ['lg_fl_ember', 'The perch has gone cold'],
    intro: ['Heat rolls off the perch in waves. Wings of living flame unfold above you.', 'Moltres, the legendary bird of fire, lets out a piercing cry!'],
    farewell: {
      caught: 'The roar of the flames fades to a warm glow. Ember Roost is quiet at last.',
      beaten: 'Moltres scatters into a thousand embers that drift up and out of the mountain. Its perch will stay cold from now on.',
      fled: 'As you back away, Moltres beats its wings once and soars off through a cleft in the rock. Ember Roost stands empty for good.',
      lost: 'The last thing you remember is a streak of fire leaving the mountain. Moltres has abandoned its roost for good.',
    },
  });
}
