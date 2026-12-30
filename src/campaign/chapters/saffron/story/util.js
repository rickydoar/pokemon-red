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
    if (pad) return { t, area: here, x: pad.at[0], z: pad.at[1], r: 0.6, ...o };
  }
  return { t, area, x, z, ...o };
}

/** Plays a gesture on a character in the scene. */
export const act = (api, id, name, o) => api.live(id)?.h?.play?.(name, o);
