import { G } from '../../../../state.js';
import { F } from '../layout/flags.js';

export const has = (k) => !!G.S?.flags?.[k];
export const holds = (k) => !!G.S?.bag?.[k];
export const goal = (area, [x, z], t, o = {}) => ({ t, area, x, z, ...o });
export const dist = (p, [x, z]) => Math.hypot(p.x - x, p.z - z);

export const hasScope = () => holds('silphscope') || has('scope');
export const calmed = () => has(F.marowak) || has(F.flute);

/** Runs fn on arrival, and also when a save is loaded inside the area. */
export function onArrive(api, area, key, fn) {
  const run = async () => { if (has(key)) return; api.setFlag(key); await fn(); api.mark(key); };
  api.onEnter(area, () => (has(key) ? null : run));
  api.trigger(area, () => !has(key) && run);
}

/** A Pokémon that answers with a cry and a line. */
export function critter(api, area, id, species, at, lines, o = {}) {
  return api.mon(area, id, species, at, {
    label: 'Pet ' + (o.name || api.DEX[species].name), ...o,
    talk: async () => { api.cry(api.DEX[species].no); if (!o.mood || o.mood()) api.live(id)?.c?.play?.('happy'); await api.say('', typeof lines === 'function' ? lines() : lines); },
  });
}

/** Walks the player a few metres during a script. */
export async function stepBack(api, dx, dz) {
  const P = api.G.player, A = api.G.area, d = Math.hypot(dx, dz);
  let done = 0;
  await api.anim(Math.max(0.2, d / 6), (k) => { const s = k - done; done = k; A.move(P, dx * s, dz * s, 0.4); });
}
