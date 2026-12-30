import { at, beside, E, PI } from './util.js';
import { ISLAND, PLANT, plantGround, plantZone, plantFinds, inYard } from './plant.js';

// Route 9 runs east out of Cerulean through a rocky canyon, then bends south as Route 10 along a reservoir.
// The Rock Tunnel mouth sits in the cliff at the south end. The Power Plant island lies across the water.

export const ROAD9 = [[-128, -18], [-108, -22], [-88, -10], [-66, -14], [-48, -30], [-24, -32], [-6, -18], [14, -16], [28, -4]];
export const ROAD10 = [[28, -4], [34, 14], [32, 32], [26, 48], [16, 58]];
export const ROAD = [...ROAD9, ...ROAD10.slice(1)];

const mouthYaw = (3 * PI) / 4; // faces north-east, out of the cliff

export const ROUTE = {
  road9: ROAD9, road10: ROAD10,
  entrance: [-128, -18],
  mouth: [12, 62], mouthYaw,
  center: { x: 14, z: 26, ry: PI / 2 },
  // rocky outcrops standing in the clearings: [x, z, r]
  outcrops: [[-88, -22, 3.2], [-36, -20, 3.5], [-6, -30, 2.6]],
  // a natural stone arch spanning the canyon: [x, z, yaw along the road]
  arch: [-66, -14, 1.4],
  camp: [-70, 22],
  lookout: [-40, -62],
  // broken bridge on the mainland shore, pointing at the plant
  shore: [50, 4],
  spots: {
    guide: at(-116, -15, -122, -20),
    sign9: [-114, -26],
    sign10: [16, -10],
    t_camper: beside(ROAD9, 0.33, 3.5),
    t_hiker: beside(ROAD9, 0.47, -3.5),
    t_bird: beside(ROAD9, 0.78, -3.5),
    t_gambler: beside(ROAD10, 0.62, 3.5),
    t_nerd: at(-74, 20, -70, 12),
    camper: at(-66, 25, -70, 18),
    angler: at(46, 10, 56, 8),
    engineer: at(25, 34, 31, 32),
    shoreSign: [45, -1],
    goal: [22, 52],
  },
};

// Reservoir. The river feeds it from the north and drains south.
const RESERVOIR = [
  { rect: [104, -18, 52, 66, 0, 20] },
  { path: [[96, -70], [90, -120], [100, -180]], w: 14 },
  { path: [[100, 40], [92, 90], [104, 170]], w: 14 },
];

const ENC9 = [['machop', 20, 23, 22], ['fearow', 21, 24, 16], ['raticate', 20, 23, 14], ['voltorb', 20, 23, 14], ['growlithe', 20, 23, 10], ['vulpix', 20, 23, 10], ['ekans', 20, 22, 8], ['sandshrew', 20, 22, 8], ['spearow', 19, 20, 6]];
const ENC10 = [['voltorb', 21, 24, 24], ['magnemite', 21, 24, 22], ['machop', 21, 24, 18], ['fearow', 22, 25, 14], ['meowth', 21, 24, 12], ['ponyta', 22, 24, 6], ['farfetchd', 22, 25, 4]];

export default {
  name: 'Route 9', sub: 'A canyon road through the eastern crags', theme: 'rocky', habitat: 'mountain', music: 'route', style: 'pewter',
  spotLook: 'autumn',
  ground: [
    { path: [[-132, -18], ...ROAD9.slice(1)], w: 8 },
    { oval: [-88, -14, 15, 15] },
    { oval: [-34, -27, 20, 15] },
    { oval: [-4, -24, 13, 13] },
    { path: [...ROAD10, [9, 65]], w: 8 },
    { oval: [30, 40, 14, 18] },
    { oval: [24, 26, 12, 12] },
    { oval: [32, -6, 11, 10] },
    // down to the water
    { path: [[30, 4], [44, 4], [58, 4]], w: 7 },
    ...ROUTE.outcrops.map((d) => ({ disc: d, cut: true })),
    ...plantGround,
  ],
  roads: [{ path: [[-134, -18], ...ROAD.slice(1), [10, 64]], w: 2.2 }, { path: [[30, 4], [50, 4]], w: 1.5 }, { path: [[32, 26], [20, 26]], w: 1.5 }],
  water: [...RESERVOIR, { ...ISLAND, cut: true }],
  surf: [{ rect: [67, 4, 17, 24, 0, 6] }, { rect: [108, -20, 28, 40, 0, 10], cut: true }],
  surfEnc: [['tentacool', 30, 35, 40], ['psyduck', 30, 34, 20], ['slowpoke', 30, 34, 20], ['magikarp', 25, 32, 12], ['gyarados', 34, 37, 5], ['tentacruel', 35, 38, 3]],
  surfBiome: 'river',
  zones: [
    { id: 'lav_route9', name: 'Route 9', sub: 'A canyon road through the eastern crags', path: ROAD9.slice(0, 8), w: 20, biome: 'rock', habitat: 'mountain', enc: ENC9,
      grass: [[-92, -6, 6], [-40, -36, 7], [-26, -24, 5], [0, -28, 6]] },
    { id: 'route10', name: 'Route 10', sub: 'The riverside road to Rock Tunnel', path: [[26, -6], ...ROAD10.slice(1)], w: 16, biome: 'rock', habitat: 'mountain', enc: ENC10,
      grass: [[37, 44, 5.5], [36, -6, 5]] },
    plantZone,
  ],
  wild: (x, z) => inYard(x, z) && Math.hypot(x - PLANT.dais[0], z - PLANT.dais[1]) > 8,
  wildRate: 0.45,
  roam: [[96, -14, 3], [116, 6, 3], [114, -24, 3]],
  exits: {
    east: { at: ROUTE.entrance, yaw: E, back: 5, label: 'Return to Cerulean City' },
    tunnel_n: { at: ROUTE.mouth, yaw: mouthYaw, back: 5, label: 'Enter Rock Tunnel' },
  },
  buildings: [
    { id: 'lav_rt_center', kind: 'center', ...ROUTE.center, to: 'rt_center', name: 'Rock Tunnel Center', style: 'lodge' },
  ],
  trails: [
    // loop south around a crag
    { id: 'lav_r9_loop', kind: 'loop', w: 4, pts: [[-108, -18], [-106, 4], [-90, 16], [-70, 20, 9], [-54, 8], [-56, -20]], name: "Hikers' Rest", sub: 'A sheltered camp below the crags', goal: [-70, 20], goalR: 8,
      grass: [[-98, 12, 5]] },
    // dead end up to a lookout
    { id: 'lav_r9_lookout', kind: 'spur', w: 3.5, pts: [[-46, -36], [-54, -50], [-40, -62, 8]], name: 'Crag Lookout', sub: 'The whole canyon lies below',
      grass: [[-52, -50, 4]], enc: [['ponyta', 22, 25, 30], ['growlithe', 22, 25, 25], ['rhyhorn', 22, 25, 20], ['fearow', 22, 25, 25]] },
    // a thicket hides a side pocket
    { id: 'lav_r9_thicket', kind: 'spur', w: 2.2, pts: [[-100, -26], [-100, -44], [-96, -54, 7]], sharp: true, name: 'Overgrown Hollow', sub: 'Nobody has passed this way in years' },
  ],
  blocks: [{ id: 'lav_r9_cut', kind: 'cut', at: [-100, -38], r: 2.4 }],
  finds: [
    { id: 'lav_r9_lookout_item', at: [-38, -66], item: 'tm_brickbreak', hide: 'rock' },
    { id: 'lav_r9_hollow', at: [-96, -57], item: 'firestone', hide: 'stump' },
    { id: 'lav_r9_camp', at: [-76, 26], item: 'superpotion', n: 3, hide: 'barrel' },
    { id: 'lav_r9_grass', at: [-38, -39], item: 'greatball', n: 5, hide: 'grass' },
    { id: 'lav_r10_shore', at: [38, 28], item: 'revive', n: 2 },
    ...plantFinds,
  ],
  folk: [
    { id: 'lav_r9_farfetchd', at: [-92, -52], yaw: -0.6, wild: ['farfetchd', 24], text: 'A Farfetch\'d is guarding its patch of leeks.', biome: 'rock' },
  ],
};
