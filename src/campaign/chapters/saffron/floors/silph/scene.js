import { floorScene } from '../../scene/silph.js';
import { AREAS } from './floors.js';
import { THEMES } from './scene/themes.js';
import { ROOMS } from './scene/rooms.js';

// Scenery of the added floors of Silph Co., keyed by area id. Built by the same generator as 1F, 7F and 11F.

/** Keeps each room's main route clear before furniture goes in. */
function dress(B, L) {
  for (const r of L.rooms) {
    const l = r.src.lane || [];
    for (let i = 1; i < l.length; i++) r.lane(l[i - 1][0], l[i - 1][1], l[i][0], l[i][1], 1.5, 'lane');
  }
}

export default Object.fromEntries(Object.entries(AREAS).map(([id, D]) => [id, floorScene(D.at, { theme: THEMES[id], rooms: ROOMS, dress })]));
