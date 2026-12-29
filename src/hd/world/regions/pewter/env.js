import { findPlazas } from '../../../terrain/biome.js';
import { massifTexture } from '../../../terrain/massif-tex.js';
import { MOON_MASSIF } from '../../env/moon.js';

// Shared world features the region builds on. The stand-ins behind each switch remain for
// anyone who turns one off.

/** The terrain paints plaza medallions and fallen leaves itself. */
export const PAINTED_GROUND = !!findPlazas;
/** Tileable cliff relief shared with the Mt. Moon terrain (RG tilt, B relief, A fissure). */
export const sharedCliff = () => massifTexture();
/** Spec of the craggy summit that the terrain raises on Mt. Moon. */
export const MASSIF = MOON_MASSIF;
