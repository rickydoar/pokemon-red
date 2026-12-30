import { F, N, S, E, W, box, solid, round, spotsOf } from './common.js';
import { spinnerMaze } from './spinners.js';

// Rocket Hideout, lower floor. The lift opens in the south. A second spinner hall guards the way
// north to Giovanni's office; side wings hold the barracks and a forgotten records room.

export const ROOMS = {
  lift: [-6, 24, 6, 34],
  spine: [-3, 17, 3, 25],
  hall: [-20, -14, 20, 18],
  ante: [-7, -26, 7, -13],
  door: [-2, -31, 2, -25],
  boss: [-12, -50, 12, -30],
  // barracks loop on the west of the lift hall
  westA: [-26, 27, -5, 32],
  barracks: [-36, 20, -25, 36],
  // records spur off the antechamber
  eastA: [6, -22, 22, -17],
  records: [21, -28, 33, -12],
  // maintenance loop east of the lift hall
  loopA: [5, 25, 24, 29.5],
  loopB: [19.5, 25, 24, 40],
  loopC: [8, 35.5, 24, 40],
  loopD: [8, 25, 12.5, 40],
};

export const MAZE = spinnerMaze('hideout2', ROOMS.hall, {
  start: [[-5, 12, 5, 18]],
  a: [[-16.5, 7.5, -9.5, 14.5]],
  b: [[8, 6, 14, 12]],
  c: [[-4, 0.5, 3.5, 7.5]],
  d: [[-17.5, -8.5, -10.5, -1.5]],
  e: [[10, -11, 17, -5]],
  end: [[-5, -14, 5, -8]],
}, [
  ['start', 'a', [-4, 15.5], [[-13, 15.5], [-13, 11]]],
  ['start', 'b', [4, 15.5], [[11, 15.5], [11, 9]]],
  ['start', 'c', [0, 13], [[0, 4]]],
  ['a', 'd', [-13, 8.5], [[-13, -4.5]]],
  ['a', 'start', [-10.5, 13.5], [[-7, 13.5], [-7, 16.5], [0, 16.5], [0, 15.5]]],
  ['b', 'e', [13, 7], [[13, -8]]],
  ['b', 'c', [9, 10.5], [[6, 10.5], [6, 4], [0, 4]]],
  ['c', 'start', [2.5, 6.5], [[2.5, 14], [0, 14], [0, 15.5]]],
  ['c', 'a', [-3, 6.5], [[-8, 6.5], [-8, 11], [-13, 11]]],
  ['d', 'end', [-14, -7.5], [[-14, -11], [0, -11]]],
  ['d', 'c', [-16.5, -2.5], [[-16.5, 2], [0, 2], [0, 4]]],
  ['e', 'b', [16, -6], [[16, 9], [11, 9]]],
  ['end', 'start', [4, -11], [[4, -3], [7, -3], [7, 11], [-2, 11], [-2, 15.5], [0, 15.5]]],
]);
export const regionOf = (x, z) => (z < -13.5 ? 'end' : 'start');

export const AT = {
  g1: [-14, 28.2, S],
  g2: [21.8, 33, N],
  g3: [-4.5, -18, E],
  g4: [4.5, -23, W],
  g5: [26, -20, W],
  boss: [0, -44, S],
  scope: [0, -42],
  persian: [3, -45, -0.4],
  plans: [-8, -48.3],
  exit: [9.5, -34],
};

export default {
  name: 'Rocket Hideout', sub: 'Lower floor', biome: 'hideout', music: 'hideout', center: 'cel_center', habitat: 'indoor',
  style: 'hideout', shell: { floor: 0x50545f, wall: 0x70748a, trim: 0xc03030, bg: 0x0a0a10, height: 3.2, low: 0.5 },
  cam: { pitch: 0.95, dist: 15, maxDist: 21, maxYaw: 0.5 },
  pockets: true, spotLook: 'cave',
  ground: Object.values(ROOMS).map((r) => box(...r)),
  exits: {
    hideout_down: { at: [0, 33], yaw: N, back: 3, r: 1.6, reach: 2.6, label: 'Ride the lift up' },
  },
  slides: MAZE.slides,
  blocks: [{ id: 'cel_bossdoor', kind: 'gate', at: [0, -28], r: 1.8, box: [2.2, 0.5], until: F.door, bump: true, label: 'Inspect security door', text: 'A heavy security door. The two guards in this room must carry the release switch.' }],
  places: [
    { id: 'cel_office', at: [0, -38], r: 7, name: 'The Boss\'s Office', sub: 'Red carpet, cold welcome' },
    { id: 'cel_records', at: [27, -20], r: 5, name: 'Records Room', sub: 'Ledgers nobody was meant to read' },
  ],
  finds: [
    { id: 'cel_f_h2a', at: [15.5, -10], item: 'maxrevive' },
    { id: 'cel_f_h2b', at: [-34, 23], item: 'ultraball', n: 5, hide: 'crate' },
    { id: 'cel_f_h2c', at: [31, -26], item: 'rarecandy', hide: 'barrel' },
  ],
  solids: [
    ...MAZE.rails,
    solid('desk', -3, -48.5, 3, -47),
    solid('sofa', 9.5, -46, 11.5, -40),
    solid('safe', 8, -50, 11.5, -48),
    solid('maptable', -11.5, -50, -5, -49),
    solid('bunks', -36, 28, -33.5, 35),
    solid('files', 31.5, -22, 33, -13),
    solid('files', 22, -28, 28, -27),
    round('plant', -11, -31, 0.5), round('plant', 11, -31, 0.5),
  ],
  keep: spotsOf(AT, 1.5),
};
