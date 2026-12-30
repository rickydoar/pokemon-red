import { has, F, N, S, E, W, box, solid, round, spotsOf } from './common.js';

// Rocket Game Corner: rows of arcade cabinets, the prize counter on the west and, in the
// north-east corner, the poster that hides the stairs down.

export const ROOMS = { floor: [-14, -10, 14, 11], nook: [7, -13, 13, -9.5] };

export const AT = {
  grunt: [10, -8.2, S],
  poster: [10, -12.2],
  prize: [-10.5, -6.5, S],
  host: [3, 8.5, -0.7],
  gamer1: [-3.6, 2, E],
  gamer2: [3.6, -2, W],
  gamer3: [8.4, 4, W],
  lucky: [-9, 5, 1.2],
  cabinet: [3.2, 5],
  coins: [[-12.5, 9.5], [0, -8.2], [12.5, 9]],
};

const open = () => has(F.poster) || has('scope');

export default {
  sub: 'Lights, bells and a whiff of trouble', music: 'city', biome: 'hideout', center: 'cel_center',
  style: 'room', shell: { floor: 0x7a2a40, wall: 0x3a2a50, trim: 0xe8b840, bg: 0x120c18, tex: 'cloth', height: 4.5 },
  cam: { pitch: 0.75, dist: 13, minPitch: 0.58, maxYaw: 0.4, maxDist: 18 },
  wide: true,
  ground: Object.values(ROOMS).map((r) => box(...r)),
  exits: {
    gamecorner: { at: [0, 10.4], yaw: N, back: 1.8, r: 1.2, reach: 1.8, label: 'Leave' },
    hideout_in: { at: [10, -12], yaw: S, back: 3.2, r: 1.3, reach: 2.4, bare: true, label: 'Take the hidden stairs', open, hidden: () => !open() },
  },
  solids: [
    solid('cabinets', -2.6, -5, -1.4, 6.5),
    solid('cabinets', 1.4, -5, 2.6, 6.5),
    solid('cabinets', 6.4, -3, 7.6, 6.5),
    solid('cabinets', -14, -1, -13, 7),
    solid('cabinets', 13, -3, 14, 7),
    solid('cabinets', -5, -10, 5, -9.2),
    solid('counter', -13.5, -5.6, -7.5, -4.8),
    solid('prizes', -14, -10, -7, -9),
    round('plant', 5.8, -9.3, 0.5),
  ],
  keep: spotsOf(AT, 1.2),
};
