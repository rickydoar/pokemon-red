import { G } from '../../state.js';

// Whether each legendary Pokémon is still waiting. Safe in Node and cheap enough to read every frame.

/** Species -> the flag (and NPC id) that records its one encounter. */
export const LEGENDS = { zapdos: 'lav_zapdos', articuno: 'cin_articuno', moltres: 'lg_moltres', mewtwo: 'lg_mewtwo' };

/** Flags older saves set beside `cin_articuno` when a defeated Articuno was due to return. */
export const LEGACY = { articuno: ['cin_articuno_fled', 'cin_articuno_away'] };

/** 'caught', 'beaten', 'fled', 'lost' or 'met' (the game was closed mid-battle), or null while it still waits. */
export function legendFate(id) {
  const f = G.S?.flags, v = f?.[LEGENDS[id]];
  if (!v || LEGACY[id]?.some((k) => f[k])) return null;
  return typeof v === 'string' ? v : 'caught'; // older saves only set the flag on a catch
}
export const legendGone = (id) => legendFate(id) !== null;
export const legendCaught = (id) => legendFate(id) === 'caught';
