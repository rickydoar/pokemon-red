import { VR3 } from './layout.js';

// Trainers declared in story/victory.js who now wait on 3F.

const MOVED = {
  lg_v5: { at: VR3.spots.t5, after: 'Warm air drifts up from the floor below, out of a tunnel heading west. Strange for a cave.' },
  lg_v6: { at: VR3.spots.t6 },
};

/** The story api, with the moved trainers registered on 3F and without post-battle heals. */
export function movingUp(api) {
  const trainer = (area, id, name, look, at, team, pre, post, after, o = {}) => {
    const m = MOVED[id];
    if (!m) return api.trainer(area, id, name, look, at, team, pre, post, after, o);
    const { heal, ...rest } = o;
    return api.trainer(VR3.id, id, name, look, m.at, team, pre, post, m.after ?? after, rest);
  };
  return Object.create(api, { trainer: { value: trainer } });
}
