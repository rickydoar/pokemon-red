import route12 from '../layout/route12.js';
import cycling from '../layout/cycling.js';
import { F, flag, has, here, goal, side, hooks } from '../common.js';
import { flyGoal, flyStory, letter } from '../../../hm/earn/fly.js';

// The two sleeping Snorlax. Skye's challenge for HM Fly lives in hm/earn/fly.js.
// `snorlax` is done once either Snorlax is awake and the player holds Fly.

const ROADS = [
  { area: 'k_route12', D: route12, key: F.laxE, id: 'fuch_lax_e', biome: 'water', where: 'the boardwalk' },
  { area: 'k_cycling', D: cycling, key: F.laxW, id: 'fuch_lax_w', biome: 'meadow', where: 'the road' },
];
const awake = () => flag(F.laxE) || flag(F.laxW);

export const goals = {
  snorlax() {
    const a = here(), mine = ROADS.find((r) => r.area === a);
    if (awake() && !has('hm_fly')) return flyGoal();
    // the western road passes Skye's cottage, so it is the one suggested
    const r = mine || ROADS[1];
    return goal(r.area, r.D.at.snorlax, r === ROADS[1] ? 'Wake the Snorlax on Route 16' : 'Wake the Snorlax on Route 12', { side: side() || (mine ? '' : 'Route 16 leaves Celadon City to the west') });
  },
};

export function story(api) {
  const { say, ask, G } = api, fled = new Set();
  const finish = () => { if (awake() && has('hm_fly') && !flag('snorlax')) api.mark('snorlax'); };

  for (const r of ROADS) {
    const { area, D, key, id } = r, pos = D.at.snorlax;
    const wake = async () => {
      if (flag(key)) return true;
      if (!has('pokeflute')) {
        await say('', `An enormous Snorlax is fast asleep across ${r.where}. Each snore rattles the ground.`, 'Shouting does nothing. Poking does less. It would take a very particular tune to wake it.');
        return false;
      }
      await say('', `An enormous Snorlax is fast asleep across ${r.where}.`);
      let shoo = false;
      if (!api.auto) {
        if (fled.has(id)) {
          const c = await api.choose('', 'Play the Poké Flute again?', [{ label: 'Wake it and battle', value: 'fight' }, { label: 'Lure it off the road', value: 'shoo' }, { label: 'Not now', value: 'no' }], { back: 'no' });
          if (c === 'no') return false;
          shoo = c === 'shoo';
        } else if (!await ask('', 'Play the Poké Flute?')) return false;
      }
      api.sfx('flute'); api.event('flute');
      await say('', `${G.S.name} played the Poké Flute!`);
      api.event('wake', id);
      const n = api.live(id);
      api.cry(api.DEX.snorlax.no);
      await api.wait(n?.c?.play?.('wake') || 0.5);
      let res = true;
      if (shoo) await say('', 'You keep playing a gentler tune and back away. Snorlax follows the music a few steps, then trundles off toward the smell of berries.');
      else {
        await say('', 'One eye opens. Then the other. Snorlax heaves itself upright, furious about the interruption!');
        res = await api.wild('snorlax', 30, { biome: r.biome, mon: { moves: ['bodyslam', 'headbutt', 'amnesia', 'bite'] } });
      }
      if (res === 'run' || res === false) fled.add(id);
      if (res !== true && res !== 'caught') api.live(id)?.c?.play?.('sleep', { loop: true });
      if (res === 'run') { await say('', 'Snorlax yawns enormously and flops right back down. It will be here when you are ready.'); return false; }
      if (res !== true && res !== 'caught') return false;
      api.mark(key);
      if (res === true && !shoo) await say('', 'Snorlax stretches, scratches its belly and lumbers off to find a quieter bed.');
      else if (res === 'caught') await say('', `${r.where[0].toUpperCase() + r.where.slice(1)} is clear again.`);
      if (has('hm_fly')) finish();
      else await letter(api, r === ROADS[0]);
      return true;
    };
    hooks[id] = wake;
    api.mon(area, id, 'snorlax', pos, { clip: 'sleep', still: true, scale: 1.45, r: 4.4, solid: 0, label: 'Wake Snorlax', when: () => !flag(key), talk: wake });
  }

  flyStory(api, finish);

  // catch up if both halves were earned some other way
  for (const a of ['k_route12', 'k_cycling', 'k_fuchsia']) api.onEnter(a, () => { finish(); });
}
