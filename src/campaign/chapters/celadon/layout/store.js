import { S, E, W, solid, round, spotsOf } from './common.js';

// Celadon Department Store: one grand sales floor with four counters around an atrium display.

export const AT = {
  greeter: [2.6, 6.5, -0.6],
  clerk: [-8.5, 1, E],
  stones: [8.5, 1, W],
  tms: [-5, -7.6, S],
  drinks: [5, -7.6, S],
  shopper1: [-3.5, 3.5, 2.4],
  shopper2: [4, -3.5, -2.2],
  directory: [-2.8, 7],
};

export default {
  sub: 'Everything under one roof', music: 'city', center: 'cel_center',
  size: [24, 20], style: 'office', shell: { floor: 0xe8e0d0, wall: 0xf0e8d8, trim: 0x3a8a78, bg: 0x141c1c, height: 5.5 },
  cam: { pitch: 0.72, dist: 13, minPitch: 0.55, maxYaw: 0.4, maxDist: 18 },
  solids: [
    solid('counter', -7.6, -1.5, -6.8, 3.5, { dept: 'mart' }),
    solid('counter', 6.8, -1.5, 7.6, 3.5, { dept: 'stones' }),
    solid('counter', -7.5, -6.8, -2.5, -6, { dept: 'tms' }),
    solid('counter', 2.5, -6.8, 7.5, -6, { dept: 'drinks' }),
    solid('shelves', -12, -5, -11, 6, { dept: 'mart' }),
    solid('shelves', 11, -5, 12, 6, { dept: 'stones' }),
    solid('shelves', -9, -10, -1.5, -9.2, { dept: 'tms' }),
    solid('vending', 2.5, -10, 7.5, -9.2, { dept: 'drinks' }),
    round('display', 0, 0, 1.8),
    round('plant', -11, 9, 0.6), round('plant', 11, 9, 0.6), round('plant', 0, -9.2, 0.6),
    solid('stairs', 8.8, -10, 12, -6.5),
  ],
  keep: spotsOf(AT, 1.2),
};
