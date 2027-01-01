import route12 from '../layout/route12.js';
import cycling from '../layout/cycling.js';
import { F, flag, has, here, goal, side, hooks } from '../common.js';

// The two sleeping Snorlax and Skye, who hands out HM Fly.
// `snorlax` is done once either Snorlax is awake and the player holds Fly.

const ROADS = [
  { area: 'k_route12', D: route12, key: F.laxE, id: 'fuch_lax_e', biome: 'water', where: 'the boardwalk' },
  { area: 'k_cycling', D: cycling, key: F.laxW, id: 'fuch_lax_w', biome: 'meadow', where: 'the road' },
];
const WEST = new Set(['k_cycling', 'k_celadon', 'cel_center', 'cel_mart', 'cel_gym', 'cel_mansion', 'gamecorner', 'hideout1', 'hideout_b2', 'hideout_b3', 'hideout2', 'k_route5', 'k_vermilion']);
const awake = () => flag(F.laxE) || flag(F.laxW);
const SKYE = 'Skye';

export const goals = {
  snorlax() {
    const a = here(), mine = ROADS.find((r) => r.area === a);
    if (awake() && !has('hm_fly')) {
      const r = mine && flag(mine.key) ? mine : ROADS.find((q) => flag(q.key));
      return goal(r.area, r.D.at.flyMeet, 'Talk to the girl who flew in', { side: side() });
    }
    const r = mine || (WEST.has(a) ? ROADS[1] : ROADS[0]);
    return goal(r.area, r.D.at.snorlax, r === ROADS[1] ? 'Wake the Snorlax on Route 16' : 'Wake the Snorlax on Route 12', { side: side() });
  },
};

export function story(api) {
  const { say, ask, G } = api, fled = new Set();
  const finish = () => { if (awake() && has('hm_fly') && !flag('snorlax')) api.mark('snorlax'); };

  const handOver = async () => {
    await api.item('hm_fly');
    finish();
    await say(SKYE, 'Teach Fly to a bird Pokémon from your bag. It will carry you over gaps too wide to jump, and you can call on it from your map. Fearow and Pidgeotto live in the grass along these roads.');
  };

  // lands Skye and her bird beside the player
  const land = (r) => {
    const P = G.player, A = G.area, n = api.live(r.id + '_skye'), m = api.live(r.id + '_bird');
    if (!n || Math.hypot(n.x - P.x, n.z - P.z) < 4) return;
    const a0 = Math.atan2(n.x - P.x, n.z - P.z);
    const spot = (d, off) => {
      for (let i = 0; i < 16; i++) {
        const a = a0 + off + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 0.4, x = P.x + Math.sin(a) * d, z = P.z + Math.cos(a) * d;
        if (A.inside(x, z) && !A.blocked(x, z, 0.6)) return { x, z };
      }
      return null;
    };
    const put = (e, q) => { if (!e || !q) return; Object.assign(e, q); e.home = { ...q }; e.yaw = Math.atan2(P.x - q.x, P.z - q.z); if (e.ai) e.ai.rest = e.yaw; e.obj.position.set(q.x, A.ground(q.x, q.z), q.z); e.obj.rotation.y = e.yaw; };
    put(n, spot(2.4, 0)); put(m, spot(3.6, 0.9));
    P.yaw = Math.atan2(n.x - P.x, n.z - P.z);
    G.warpFlash('#e8f4ff');
  };

  const meet = async (r) => {
    if (has('hm_fly')) return finish();
    land(r);
    api.cry(api.DEX.pidgeot.no);
    await say(SKYE, [
      'Um, excuse me! Sorry. I usually let Pidgeot do the talking.',
      `I live in the cottage tucked away north of Route 16. I heard a flute all the way from there, and then ${r.where} started shaking.`,
      'You woke that Snorlax? It has been napping on my only way to the shops for a week.',
      'Please take this. I have been saving it for someone brave enough to deserve it. That was never going to be me.',
    ]);
    await handOver();
    await say(SKYE, 'If you ever find my cottage, come and say hello. Quietly, if you can.');
    api.mark('fuch_skye_met');
  };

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
      else {
        api.sfx('whoosh');
        await say('', 'A rush of wings overhead, and someone drops out of the sky beside you!');
        await meet(r);
      }
      return true;
    };
    hooks[id] = wake;
    api.mon(area, id, 'snorlax', pos, { clip: 'sleep', still: true, scale: 1.45, r: 4.4, solid: 0, label: 'Wake Snorlax', when: () => !flag(key), talk: wake });

    const waiting = () => flag(key) && !has('hm_fly');
    api.npc(area, id + '_skye', SKYE, 'acetrainer2', D.at.flyMeet, { r: 3.2, when: waiting, talk: () => meet(r) });
    api.mon(area, id + '_bird', 'pidgeot', D.at.flyBird, { when: waiting, talk: async () => { api.cry(api.DEX.pidgeot.no); await meet(r); } });
    // she steps in as soon as the player moves on
    api.trigger(area, (p) => waiting() && Math.hypot(p.x - D.at.flyMeet[0], p.z - D.at.flyMeet[1]) < 26 && (() => meet(r)));
  }

  // Skye at home
  const C = cycling.at;
  api.npc('k_cycling', 'fuch_skye', SKYE, 'acetrainer2', C.skye, { r: 3.2, when: () => !(flag(F.laxW) || flag(F.laxE)) || has('hm_fly'), talk: async () => {
    if (has('hm_fly')) {
      finish();
      return say(SKYE, flag('fuch_skye_met') ? ['Oh! You found my cottage after all. Come in. Well, stand near it. The inside is mostly feathers.', 'How is flying? Better than walking, I hope.'] : ['How is flying treating you?', 'Pidgeot says hello. That screech was hello.']);
    }
    await say(SKYE, ['Eep! A visitor! Nobody ever cuts through that thicket.', 'No, stay. I have been working up the nerve to give this to a passing trainer for months.', 'It is the secret of Fly. With it, the whole of Kanto is one short hop away.']);
    await handOver();
  } });
  api.mon('k_cycling', 'fuch_skye_bird', 'pidgeot', C.skyeBird, { when: () => !awake() || has('hm_fly'), talk: async () => { api.cry(api.DEX.pidgeot.no); await say('', 'Pidgeot eyes you sternly, then fluffs its crest. You have been approved.'); } });

  // catch up if both halves were earned some other way
  for (const a of ['k_route12', 'k_cycling', 'k_fuchsia']) api.onEnter(a, () => { finish(); });
}
