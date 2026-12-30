import { at } from './util.js';

// The Pokémon Fan Club.

export const SIZE = [18, 14]; // x -9..9, z -7..7
export const TABLE = { x: 0, z: 0.5, hw: 1.2, hd: 2.2 };
export const PORTRAIT = [0, -6.8]; // the chairman's prize portrait of his Rapidash, on the north wall

export const AT = {
  chair: at(0, -4, 0, 2),
  fan1: at(-2.6, 0, 0, 0),
  fan2: at(2.6, 1, 0, 1),
  fan3: at(6.5, 4, 2, 4),
  mon1: at(-3.4, 2.6, 0, 2.6),
  mon2: at(3.6, -1.6, 0, -1),
  board: [-8.4, -3],
};

export default {
  name: 'Pokémon Fan Club', sub: 'All fans welcome', music: 'town', style: 'room',
  size: SIZE,
  cam: { pitch: 0.62, dist: 11.5, minPitch: 0.45, maxYaw: 0.45, maxDist: 15 },
};

// scene/common.js already adds the collider for TABLE. AT.board is an inspection point on the west wall.
// A.onEvent(name): 'ramble' when the chairman starts his story.
