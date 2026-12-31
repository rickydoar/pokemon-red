import { sdBox, smin } from '../../../../hd/arenas/water/deck.js';
import { GYM } from '../layout/gym.js';

// Shared measurements of the Cinnabar Gym hall.

export const LAVA_Y = -0.5;
export const WX = 15.5;      // inner face of the side walls
export const NZ = -41;     // inner face of the north wall
export const SZ = 44;        // the hall runs on south of the entrance, behind the camera
export const BRIDGE = 2.15;  // half width of each bridge
export const DAIS_H = 0.1;

export const P = {
  basalt: 0x5c5668, basaltDark: 0x3e3a4c, basaltLight: 0x7c7486, ash: 0x8e8288, warm: 0x7a5e5c, brick: 0x6e5a60,
  obsidian: 0x2c2838, iron: 0x4a4856, ironDark: 0x34323e, steel: 0x8a8896, bronze: 0xa86a3c, copper: 0xc8743e, gold: 0xf0b048,
  red: 0xc83a2c, redDark: 0x8a2428, cream: 0xf0dcc0, ember: 0xff7a28, hot: 0xffb040,
};
export const ROCKS = [0x5a5262, 0x665a66, 0x4e4a5e, 0x6e5c5c];

export const rooms = GYM.rooms.map(([x0, z0, x1, z1]) => ({ x0, z0, x1, z1, cx: (x0 + x1) / 2, cz: (z0 + z1) / 2, hw: (x1 - x0) / 2, hd: (z1 - z0) / 2 }));

/** Signed distance to the basalt decks (negative on the floor). */
export function deck(x, z) {
  let d = 1e9;
  for (const r of rooms) d = Math.min(d, sdBox(x, z, r.cx, r.cz, r.hw + 0.05, r.hd - 0.15, 0.9));
  for (const q of GYM.quiz) d = smin(d, sdBox(x, z, q.door[0], q.door[1], BRIDGE, 1.6), 0.5);
  d = smin(d, sdBox(x, z, GYM.enter[0], rooms[0].z1 + 10, 2.6, 11), 0.6);
  // the arena's deck runs back under the great forge
  d = smin(d, sdBox(x, z, 0, NZ + 3, 7, 4, 1), 0.8);
  return d;
}

/** Where the processional inlay runs through each quiz chamber: [inX, outX]. */
export const route = GYM.quiz.map((q, i) => [i ? GYM.quiz[i - 1].door[0] : GYM.enter[0], q.door[0]]);
/** Centre of each chamber's medallion, where the inlay turns. */
export const medals = route.map(([a, b], i) => [(a + b) / 2, rooms[i].cz + (i ? 0.6 : 0.9)]);
