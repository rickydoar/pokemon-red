// Move effects: vinewhip absorb megadrain razorleaf seedflare sleeppowder stunspore bugbite stringshot leechlife poisonsting acid sludge
// Each entry is async (C) => { ... C.hit(); }. See ../moves.js and ../kit.js.
import { warmSamples } from './nature/core.js';
import { prep } from './nature/common.js';
import { GRASS } from './nature/grass.js';
import { POWDER } from './nature/powder.js';
import { BUG } from './nature/bug.js';
import { POISON } from './nature/poison.js';

export const MOVES = Object.fromEntries(Object.entries({ ...GRASS, ...POWDER, ...BUG, ...POISON }).map(([id, fn]) => [id, (C) => fn(prep(C))]));

// Spawn samples of the materials these moves use. See ../../run.js.
export function prewarm(S, ids) {
  const skins = new Set();
  for (const id of ids) {
    if (GRASS[id] || BUG[id]) skins.add('life');
    if (POWDER[id] || POISON[id]) skins.add('mist');
    if (POISON[id]) skins.add('goo');
  }
  warmSamples(S, { skins, pal: [0, 0, 0, 0] });
}
