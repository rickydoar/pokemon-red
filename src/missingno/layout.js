import { G } from '../state.js';
import { AREA, SPOT, lurking, owed } from './rules.js';

// Widens the water off Cinnabar's east pier and adds side hints under the objective. Usable in Node.

function hint() {
  if (G.showcase) return '';
  if (owed()) return 'Open your Bag to choose an infinite item';
  if (lurking() && G.area?.id === AREA) return "Optional: surf out to the disturbance off Cinnabar's east pier";
  return '';
}

export function addMissingnoLayout(DEFS, GOALS) {
  const D = DEFS[AREA];
  if (D) D.surf = [...(D.surf || []), { disc: [SPOT.x, SPOT.z, 10] }];
  for (const [k, g] of Object.entries(GOALS)) {
    GOALS[k] = () => {
      const o = typeof g === 'function' ? g() : g, h = o && hint();
      if (!h) return o;
      return { ...o, side: owed() ? h : o.side || h };
    };
  }
}
