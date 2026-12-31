import { G } from '../../state.js';
import { STEPS } from '../world.js';

// Shared state and helpers for HM challenges. Safe in Node.

export const HMS = {
  cut: { item: 'hm_cut', name: 'Cut', step: 'cut', types: ['grass', 'bug', 'normal'], hint: 'The captain of the S.S. Anne in Vermilion knows that technique.' },
  flash: { item: 'hm_flash', name: 'Flash', step: null, types: ['electric', 'psychic', 'fire'], hint: "Professor Oak's aide in Diglett's Cave and the hikers in Rock Tunnel hand it out." },
  fly: { item: 'hm_fly', name: 'Fly', step: 'snorlax', types: ['flying'], hint: 'A bird keeper named Skye is said to teach it to anyone who clears the roads south.' },
  surf: { item: 'hm_surf', name: 'Surf', step: 'surf', types: ['water'], hint: 'They say a hermit in the far corner of the Safari Zone teaches it.' },
  strength: { item: 'hm_strength', name: 'Strength', step: 'strength', types: ['fighting', 'rock', 'ground', 'normal'], hint: 'The Safari warden in northeast Fuchsia City teaches it.' },
};

export const has = (k) => !!G.S?.flags[k];
export const owns = (hm) => !!G.S?.bag[HMS[hm].item];
export const flagOf = (id) => 'hmc_' + id;

/** True once the story has moved past the step that hands this HM over. */
export function earned(hm) {
  const s = HMS[hm].step; if (!s) return false;
  if (has(s)) return true;
  const i = STEPS.findIndex((q) => q.flag === s);
  return STEPS.slice(i + 1).some((q) => has(q.flag));
}

/** Filled in by the browser runtime. Layout and story code call through it. */
export const live = {
  lit: new Set(), // dark groups lit during this visit
  via: null, // (area, w, p) => waypoint | null
  calm: null, // (x, z) => true where wild Pokémon stay away
  act: null, // (kind, id, ...args) => promise
  errand: null, // (objective) => somewhere the autopilot must go first | null
};
export const isLit = (group) => live.lit.has(group);

export const dist = (p, at) => Math.hypot(p.x - at[0], p.z - at[1]);
