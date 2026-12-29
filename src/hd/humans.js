import { createHuman } from './humans/index.js';

// Geometry is generated on first use of each look (about 20-100 ms) and cached.
export async function preloadHumans() {}
// look: key into LOOKS from src/models.js; def: that entry.
// Returns { obj, speed, reach, cheer, update(dt), hd, play(name, opts), lookAt, hand(v), bones, dispose() }.
// play: 'throw' (0.9 s, release at about half), 'wave', 'cheer', 'point'; opts.dur overrides the duration.
export function makeHDHuman(look, def) {
  try { return createHuman(look, def || (look && typeof look === 'object' ? look : null)); }
  catch (e) { console.error('makeHDHuman failed', look, e); return null; }
}
