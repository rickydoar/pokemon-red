import * as squirtle from './squirtle.js';
import * as pidgey from './pidgey.js';
import * as charmander from './charmander.js';

// Every file in ./species/<id>.js exports { preload(), make(shiny) }. Assets load on demand.
const MODS = { squirtle, pidgey, charmander };
for (const [path, m] of Object.entries(import.meta.glob('./species/*.js', { eager: true }))) MODS[path.slice(10, -3)] = m.default || m;
const ready = new Set(), loading = new Map();

export function loadCreature(id) {
  const m = MODS[id]; if (!m || ready.has(id)) return Promise.resolve();
  if (!loading.has(id)) loading.set(id, Promise.resolve().then(() => m.preload?.()).then(() => ready.add(id), (e) => { console.error('creature', id, e); loading.delete(id); }));
  return loading.get(id);
}
export const loadCreatures = (ids) => Promise.all([...new Set(ids)].filter(Boolean).map(loadCreature));
/** True when make() can run now without falling back. */
export const creatureReady = (id) => !MODS[id] || ready.has(id);
export const preloadCreatures = () => loadCreatures(['squirtle', 'pidgey', 'charmander']);
// Returns a creature or null to fall back to the classic model.
export const makeHDCreature = (id, shiny) => {
  if (!MODS[id]) return null;
  if (!ready.has(id)) { loadCreature(id); return null; }
  try { return MODS[id].make(shiny) || null; } catch (e) { console.error('creature', id, e); return null; }
};
