import { N, E, W, at } from './util.js';

// Diglett's Cave: a burrowed tunnel from Route 11 (east) to Route 2 (west).

export const MAIN = [[52, 14], [40, 14], [28, 6], [14, 10], [0, 2], [-14, 4], [-26, -6], [-40, -4], [-52, -12]];
export const CAMP = [-40, -4, 8]; // the aide's survey camp
export const HALL = [0, 2, 10]; // central burrow

export const AT = {
  aide: at(-41, -8, -38, -2),
  digger: at(40, 10.5, 46, 14),
  t1: at(20, 11, 20, 4),
  t2: at(-18, 4.5, -21, -2),
};

export default {
  name: "Diglett's Cave", sub: 'A tunnel dug entirely by Diglett', cave: true, biome: 'cave', music: 'cave', habitat: 'cave',
  shell: { floor: 0x8a6a4c, wall: 0x6e5240, trim: 0x4a3628, bg: 0x0c0806 },
  cam: { pitch: 0.9, dist: 14, maxDist: 20, maxYaw: 0.7 },
  ground: [
    { path: MAIN, w: 4.5 },
    { disc: [46, 14, 7] },
    { disc: HALL },
    { disc: CAMP },
    { disc: [-50, -11, 5.5] },
  ],
  exits: {
    dig_e: { at: [51.5, 14], yaw: W, label: 'Leave for Route 11' },
    dig_w: { at: [-54, -12.5], yaw: E, gate: 'surge', label: 'Leave for Route 2', locked: 'Loose earth chokes the way out to Route 2. A crew notice reads: "Clearing in progress. Lt. Surge\'s engineers will finish once his Gym challenge is over."' },
  },
  enc: [['diglett', 17, 21, 92], ['dugtrio', 26, 28, 8]],
  wild: (x, z) => x < 38 && Math.hypot(x - CAMP[0], z - CAMP[1]) > 9 && x > -47,
  wildRate: 0.4,
  roam: [[28, 6, 2], [0, 2, 5], [-14, 4, 2], [-26, -6, 2]],
  trails: [
    { id: 'verm_dig_loop', kind: 'loop', w: 3.2, pts: [[28, 6], [26, -10], [12, -20, 6], [-8, -16], [-14, 2]], name: 'Root Gallery', sub: 'Old roots dangle from the ceiling', goal: [12, -20] },
    { id: 'verm_dig_spur', kind: 'spur', w: 3, pts: [[0, 8], [4, 20], [-4, 30, 7]], name: 'Dugtrio Den', sub: 'Something big has been digging here', goal: [-4, 30] },
    { id: 'verm_dig_secret', kind: 'hidden', w: 2, pts: [[-26, -8], [-24, -20], [-32, -30, 6]], name: 'Glimmer Hollow', sub: 'A pocket of buried treasure', goal: [-32, -30] },
  ],
  finds: [
    { id: 'verm_f_roots', at: [14, -23], item: 'revive', n: 2, hide: 'mound' },
    { id: 'verm_f_den', at: [-8, 33], item: 'moonstone', hide: 'rock' },
    { id: 'verm_f_secret', at: [-34, -33], item: 'nugget', n: 2, hide: 'crystal' },
  ],
  folk: [
    { id: 'verm_w_dugtrio', at: [-2, 31], yaw: N, wild: ['dugtrio', 27], text: 'A Dugtrio bursts out of the soil, all three heads glaring.' },
  ],
};

// A.onEvent(name): 'flash' when the aide hands over HM Flash. The west exit stays shut until G.S.flags.surge.
