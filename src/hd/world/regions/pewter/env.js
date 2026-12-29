// Shared world features that may or may not be present yet. Each is optional: the region
// adapts to them when they exist and supplies its own stand-in when they do not.
const found = import.meta.glob(['../../../terrain/biome.js', '../../../terrain/massif-tex.js', '../../env/moon.js'], { eager: true });
const mod = (name) => Object.entries(found).find(([p]) => p.endsWith(name))?.[1] || null;

const biome = mod('/biome.js'), cliff = mod('/massif-tex.js'), moon = mod('/moon.js');

/** The terrain paints plaza medallions and fallen leaves itself. */
export const PAINTED_GROUND = !!biome?.findPlazas;
/** Tileable cliff relief shared with the Mt. Moon terrain (RG tilt, B relief, A fissure). */
export const sharedCliff = () => cliff?.massifTexture?.() || null;
/** Spec of the craggy summit that the terrain raises on Mt. Moon, or null. */
export const MASSIF = moon?.MOON_MASSIF || null;
