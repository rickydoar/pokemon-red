import { G } from '../../../../state.js';
import { P1, P2, P3 } from '../layout/silph.js';
import { GYM } from '../layout/gym.js';

export const PLANS = { silph1: P1, silph2: P2, silph3: P3, saff_gym: GYM };
const FLOORS = ['silph1', 'silph2', 'silph3'];
// Where to head on each floor when the goal lies elsewhere: [toward the street, upward].
const WAYS = { silph1: [[0, 23.4], [24, -23.2]], silph2: [[-23, 21.4], [25, -27.2]], silph3: [[0, 23.4], [0, 23.4]], saff_gym: [[0, 40.6], [0, 40.6]] };

/** An objective that leads through warp pads on the way. */
export function goal(t, area, [x, z], o = {}) {
  const here = G.mode === 'play' && G.area?.id, P = PLANS[here];
  if (P && G.player) {
    const way = here === area ? [x, z] : WAYS[here][FLOORS.indexOf(area) > FLOORS.indexOf(here) ? 1 : 0];
    const pad = P.next(G.player, { x: way[0], z: way[1] });
    if (pad) return { t, ...o, area: here, x: pad.at[0], z: pad.at[1], r: 0.6 };
  }
  return { t, area, x, z, ...o };
}

/** Plays a gesture on a character in the scene. */
export const act = (api, id, name, o) => api.live(id)?.h?.play?.(name, o);

/**
 * The story api, with a lost battle counting as a loss. G.fight resolves to the string 'lose',
 * which the shared trainer, leader and boss handlers would take for a win.
 */
export function strict(api) {
  const guard = (n) => {
    const talk = n.talk;
    n.talk = async (...a) => {
      const fight = G.fight;
      G.fight = async (o) => { const r = await fight(o); return r === 'lose' ? false : r; };
      try { return await talk(...a); } finally { G.fight = fight; }
    };
    return n;
  };
  const a = Object.create(api);
  a.trainer = (...x) => guard(api.trainer(...x));
  a.grunt = (...x) => guard(api.grunt(...x));
  a.leader = (s) => guard(api.leader(s));
  a.boss = (s) => {
    // api.boss keeps its handler private, so run the trigger through the guarded talk
    const n = guard(api.boss({ ...s, must: 0 }));
    if (s.must) { const r = s.must === true ? 7 : s.must, k = s.flag || s.id; api.trigger(s.area, (q) => !api.flag(k) && Math.hypot(q.x - n.x, q.z - n.z) < r && (!n.when || n.when()) && n.talk); }
    return n;
  };
  return a;
}
