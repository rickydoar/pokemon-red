// Move effects: vinewhip absorb megadrain razorleaf seedflare sleeppowder stunspore bugbite stringshot leechlife poisonsting acid sludge
// Each entry is async (C) => { ... C.hit(); }. See ../moves.js and ../kit.js.
import { prep } from './nature/common.js';
import { GRASS } from './nature/grass.js';
import { POWDER } from './nature/powder.js';
import { BUG } from './nature/bug.js';
import { POISON } from './nature/poison.js';

export const MOVES = Object.fromEntries(Object.entries({ ...GRASS, ...POWDER, ...BUG, ...POISON }).map(([id, fn]) => [id, (C) => fn(prep(C))]));
