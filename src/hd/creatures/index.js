import * as squirtle from './squirtle.js';
import * as pidgey from './pidgey.js';
import * as charmander from './charmander.js';
const MODS = { squirtle, pidgey, charmander };
export const preloadCreatures = () => Promise.all(Object.values(MODS).map((m) => m.preload?.()));
// Returns a creature or null to fall back to the classic model.
export const makeHDCreature = (id, shiny) => MODS[id]?.make(shiny) || null;
