import { G } from '../../state.js';

// Shared state and helpers for HM challenges. Safe in Node.

export const HMS = {
  cut: { item: 'hm_cut', name: 'Cut', step: 'cut', hint: 'Captain Hale, at the bow of the S.S. Anne in Vermilion harbor, knows that technique.' },
  flash: { item: 'hm_flash', name: 'Flash', step: null, hint: "Professor Oak's aide keeps it in the gatehouse on Route 2 East, up the side stair at the west end of Diglett's Cave. He gives it to trainers with 10 species registered in their Pokédex." },
  fly: { item: 'hm_fly', name: 'Fly', step: 'snorlax', hint: 'Skye, a bird keeper, knows it. She lives in a cottage hidden behind the small tree north of Route 16, west of Celadon City.' },
  surf: { item: 'hm_surf', name: 'Surf', step: 'surf', hint: 'The hermit in the Secret House, at the far western edge of the Safari Zone, teaches it.' },
  strength: { item: 'hm_strength', name: 'Strength', step: 'strength', hint: 'The Safari warden in northeast Fuchsia City teaches it.' },
};

export const has = (k) => !!G.S?.flags[k];
export const owns = (hm) => !!G.S?.bag[HMS[hm].item];
export const flagOf = (id) => 'hmc_' + id;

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
