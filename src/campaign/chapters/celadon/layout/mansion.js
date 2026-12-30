import { N, S, box, solid, round, spotsOf } from './common.js';

// Celadon Mansion: a grand front hall with the landlady's tea table, the developers' studio to the
// west, and a back room up a short corridor where Eevee waits.

export const ROOMS = {
  hall: [-8, -6, 8, 8],
  studio: [-20, -4, -10, 6],
  studioDoor: [-10.5, -1, -7.5, 2.5],
  corridor: [3, -10, 7, -5.5],
  back: [-1, -19, 11, -9.5],
};

export const AT = {
  granny: [-3.5, -0.5, 0.5],
  eevee: [5, -16.5, S],
  designer: [-17, -1.6, 0.3],
  artist: [-17.5, 3, 1.2],
  director: [-12.5, 3.5, -0.8],
  meowth: [-5.5, 2.5, 0.8],
  clefairy: [6, 4, -0.8],
  piano: [6.2, -3.2],
  fireplace: [-3, -4.6],
  window: [1.6, -18.4],
  diploma: [-15, -2.6],
};

export default {
  sub: 'Home of tea, tenants and tall tales', music: 'town', biome: 'mansion', center: 'cel_center',
  style: 'room', shell: { floor: 0x9a6a48, wall: 0xe6dcc0, trim: 0x4a6a58, bg: 0x161a18, height: 4.2 },
  cam: { pitch: 0.78, dist: 12, minPitch: 0.6, maxYaw: 0.4, maxDist: 17 },
  wide: true,
  ground: Object.values(ROOMS).map((r) => box(...r)),
  exits: { cel_mansion: { at: [0, 7.4], yaw: N, back: 1.8, r: 1.2, reach: 1.8, label: 'Leave' } },
  places: [{ id: 'cel_backroom', at: [5, -14], r: 4, name: 'The Back Room', sub: 'Sunlight and soft cushions' }],
  solids: [
    round('teatable', -5, 0.8, 0.9),
    solid('sofa', -7.8, -3.5, -6.6, -1),
    solid('fireplace', -5, -6, -1, -5.2),
    solid('piano', 5.5, -5.8, 7.8, -4),
    solid('shelf', -0.5, -6, 2.4, -5.3),
    solid('desk', -19, -4, -11, -2.8),
    solid('desk', -20, 0, -18.8, 5),
    solid('cushion', 3.8, -18.8, 6.2, -17.6),
    solid('shelf', 8, -19, 11, -18.2),
    solid('armchair', 9.4, -13, 10.8, -11.5),
    round('plant', -7.2, 7.2, 0.5), round('plant', 7.2, 7.2, 0.5), round('plant', -0.2, -18.2, 0.5),
  ],
  keep: spotsOf(AT, 1.2),
};
