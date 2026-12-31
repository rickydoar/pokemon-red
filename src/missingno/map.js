import { G } from '../state.js';
import { MISSINGNO } from './data.js';
import { AREA, LEVEL, lurking, beaten } from './rules.js';

// MissingNo. on the atlas: an entry in the list of Pokémon on the water, and no marker for where it waits.

export const missingnoOnMap = (area) => (area === AREA && (lurking() || (beaten() && G.S?.dex[MISSINGNO])) ? [[[MISSINGNO, LEVEL, LEVEL, 1]]] : []);
