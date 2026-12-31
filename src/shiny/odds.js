// How often a wild Pokémon is shiny. This module has no imports so src/data.js can use it.

/** Chance that one wild Pokémon is shiny. */
export const SHINY_RATE = 1 / 1024;

// Pokémon roaming the overworld spawn several times per wild battle, and again whenever an area
// is entered. A visible, glinting shiny among them would be found far more often than 1 in 1024
// battles. So roamers share one roll per stretch of travel, about the distance between wild
// battles on a typical route. Roamers spawned in between are ordinary.
export const ROAM_ROLL_DISTANCE = 120;
const ROAM_BANK = 2;

const state = { force: false, bank: 0, last: null, area: null };

/** Debug only: makes every new roll shiny. src/shiny/debug.js calls it under ?debug. */
export function forceShiny(on) { state.force = !!on; return state.force; }
export const shinyForced = () => state.force;

export const rollShiny = (rnd = Math.random) => state.force || rnd() < SHINY_RATE;

/** Counts distance travelled in areas with wild Pokémon toward the next roamer roll. */
export function roamTravel(area, x, z) {
  if (state.last && state.area === area) {
    const d = Math.hypot(x - state.last.x, z - state.last.z);
    if (d < 5) state.bank = Math.min(ROAM_BANK, state.bank + d / ROAM_ROLL_DISTANCE); // longer jumps are warps
  }
  state.area = area; state.last = { x, z };
}

/** Settles whether a freshly rolled roamer keeps its roll. Returns the same Pokémon. */
export function settleRoamer(m) {
  if (state.force) { m.shiny = true; return m; }
  if (state.bank >= 1) state.bank -= 1; else m.shiny = false;
  return m;
}

/**
 * Whether a one-off encounter waiting at a fixed spot is shiny. The answer is fixed per save,
 * so the model in the world matches the battle and walking away does not reroll it.
 */
export function fixedShiny(save, key) {
  if (state.force) return true;
  if (!save) return false;
  if (save.shinySeed === undefined) save.shinySeed = Math.floor(Math.random() * 2 ** 31);
  let h = (2166136261 ^ save.shinySeed) >>> 0;
  for (const ch of String(key)) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b); h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35); h ^= h >>> 16;
  return (h >>> 0) / 2 ** 32 < SHINY_RATE;
}
