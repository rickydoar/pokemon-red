import { box, E, W, N, S } from './plan.js';

// Saffron City. Silph Co. stands in the middle of a central plaza; a ring road and three avenues
// to the gates divide the rest into blocks. North is -Z.

/** Walkable paved streets and squares, [x0, z0, x1, z1]. Everything between them is built up. */
export const STREETS = {
  plaza: [-26, -40, 26, 30],
  avenue: [-98, 6, 98, 20],        // Grand Avenue, west gate to east gate
  northAve: [-7, -98, 7, -40],
  southLink: [-7, 30, 7, 44],
  northSt: [-62, -52, 62, -40],
  southSt: [-62, 44, 62, 56],
  westSt: [-62, -52, -50, 56],
  eastSt: [50, -52, 62, 56],
  dojoCourt: [-44, -58, -20, -52],
  gymCourt: [18, -60, 46, -52],
  market: [-8, 56, 26, 80],
  // Lantern Lane: a loop of back alleys through the south-east quarter
  lane1: [40, 56, 46, 78],
  lane2: [40, 72, 80, 78],
  lane3: [74, 20, 80, 78],
  // dead end off Lantern Lane
  depot: [80, 60, 92, 66],
  depotYard: [88, 54, 100, 72],
  // Copycat Row: a side street west of the ring, ending in a small square
  row: [-80, -24, -62, -18],
  rowSq: [-96, -32, -80, -10],
  // cut-through behind the Mart
  cut1: [26, -22, 41, -17],
  cut2: [36, -40, 41, -17],
};

/** Ginkgo Park, the green south-west corner. */
export const PARK = [-70, 56, -16, 90];

/** Inner blocks for towers, [x0, z0, x1, z1, height hint]. Outer skyline is up to the scene. */
export const LOTS = [
  [-49, -39, -27, -6, 46],   // behind the Pokémon Center
  [27, -39, 35, -23, 38],    // north-east sliver
  [42, -39, 49, -17, 52],
  [27, -16, 49, -5, 30],     // behind the Mart
  [-49, 21, -8, 43, 34],
  [8, 21, 49, 43, 40],
  [47, 57, 73, 71, 26],      // inside the Lantern Lane loop
];

export const FOUNTAIN = { x: 0, z: 15, r: 5 };

/** Spots whose dressing changes with the occupation: Rocket barricades and supply dumps before `silph`,
 *  market stalls and flower stands after. Both states share the same footprint (about 4 x 2 m). */
export const POSTS = [[-18, 24, 0], [18, 24, 0], [-20, -32, 0], [20, -32, 0], [-2, 76, N], [10, 76, N], [21, 76, N], [22, 64, W], [-4, 64, E]];

/** People and things. [x, z, yaw] */
export const AT = {
  gymGuard: [32, -55.4, S],
  silphGrunt: [5, 0, W],
  laneGrunt: [45, 64, W],
  rocket1: [-9, -1, 0.3], rocket2: [-15, 22, 0.6], rocket3: [30, -47, -0.6], rocket4: [-70, 8, 0.4], rocket5: [14, 72, N], rocket6: [5, -70, W],
  hide1: [-24, 26, 1.2], hide2: [-86, -28, 0.4], hide3: [-30, 60, 0.5],
  courier: [-66, 17.5, N],
  parcels: [[-92, -14], [96, 68], [-66, 86]],
  // after liberation
  crowd: [[-10, 12, 1.2], [10, 18, -1.4], [-6, 24, 2.6], [7, 7, -0.5], [-2, 72, 0], [12, 72, 0.3], [18, 64, E], [0, 64, W], [26, -48, 0.4], [-28, -49, 0.2], [70, 9, -0.4], [-44, 50, 0.5], [6, 2, -0.4]],
  pets: [[-8, 14, 1], [14, 70, -0.5], [-40, 70, 0.6], [9, 21, -1]],
  mime: [-88, -22, E],
  signN: [5.5, -86, N], signW: [-88, 8, W], signE: [88, 8, E], signGym: [42, -54, S], signDojo: [-40, -54, S],
  secret: [100, 36],
};

const paved = Object.values(STREETS).map((b) => box(...b));
const inPark = (x, z) => x > PARK[0] - 2 && x < PARK[2] + 2 && z > PARK[1] + 1 && z < PARK[3] + 2;

export default {
  name: 'Saffron City', sub: 'The golden heart of Kanto', biome: 'meadow', music: 'city', habitat: 'meadow',
  theme: 'city', style: 'cerulean', scatter: false,
  look: { trees: ['ginkgo', 'ginkgo', 'maple', 'tree'], biome: { autumn: 0.35 } },
  horizon: { autumn: 0.4 },
  spawn: [-93, 13, E],
  zones: [{ id: 'saffron', town: true, ground: paved, pave: 1 }],
  ground: [...paved, box(PARK[0], PARK[1] - 1, PARK[2], PARK[3])],
  terrain: {
    margin: 60, hills: 0, roll: 0, shape: () => 0,
    paint(x, z, o, e) {
      const green = inPark(x, z) || (x > 80 && z > 24 && z < 50 && e < 3);
      o.pave = green ? 0 : e < 40 ? 1 : 0; o.grass = green ? 1 : e < 40 ? 0 : 1; o.path = 0; o.ao = 1;
    },
  },
  enc: [['drowzee', 32, 35, 5], ['meowth', 31, 34, 4], ['growlithe', 32, 35, 3], ['kadabra', 33, 35, 2], ['pidgeotto', 32, 35, 3], ['persian', 35, 36, 1]],
  grass: [[-56, 76, 7], [-32, 80, 6]],
  trails: [
    { id: 'saff_secret', kind: 'hidden', w: 2, pts: [[78, 40], [88, 42], [94, 37], [100, 36, 7]], goal: [100, 36], goalR: 6, name: 'The Forgotten Courtyard', sub: 'An old well the towers grew around' },
  ],
  places: [
    { id: 'saff_park', at: [-43, 73], r: 14, name: 'Ginkgo Park', sub: 'A patch of autumn between the towers' },
    { id: 'saff_market', at: [9, 68], r: 10, name: 'South Market', sub: 'Stalls, snacks and gossip' },
    { id: 'saff_lane', at: [60, 75], r: 8, name: 'Lantern Lane', sub: 'The back way through the old quarter' },
    { id: 'saff_row', at: [-88, -21], r: 8, name: 'Copycat Row', sub: 'A quiet square off the ring road' },
  ],
  exits: {
    saffron_n: { at: [0, -96], yaw: S, r: 3.5, back: 5, label: 'North gate to Route 5' },
    saffron_w: { at: [-96, 13], yaw: E, r: 3.5, back: 5, label: 'West gate to Celadon City' },
    saffron_e: { at: [96, 13], yaw: W, r: 3.5, back: 5, label: 'East gate to Lavender Town' },
    saff_gym: { gate: 'silph', locked: 'A Rocket grunt is planted in front of the Gym door.' },
  },
  buildings: [
    { id: 'saff_silph', kind: 'silph', style: 'silph', to: 'silph1', name: 'Silph Co.', x: 0, z: -16, w: 24, d: 20, roof: 0xd8b040 },
    { id: 'saff_gymx', kind: 'gym', style: 'saffgym', to: 'saff_gym', name: 'Saffron Gym', x: 32, z: -66, w: 20, d: 14, roof: 0xc050a0, label: 'SAFFRON GYM' },
    { id: 'saff_dojox', kind: 'dojo', style: 'dojo', to: 'dojo', name: 'Fighting Dojo', x: -32, z: -63, w: 16, d: 12, roof: 0x4a5670 },
    { id: 'saff_centerx', kind: 'center', to: 'saff_center', x: -38, z: 1 },
    { id: 'saff_martx', kind: 'mart', to: 'saff_mart', x: 38, z: 1.5 },
  ],
  finds: [
    { id: 'saff_f_depot', at: [97, 57], item: 'maxrevive', hide: 'crate', text: 'Under a stack of Rocket ration bars, you find something useful.' },
    { id: 'saff_f_park', at: [-20, 87], item: 'maxpotion', hide: 'bush', biome: 'autumn' },
    { id: 'saff_f_secret', at: [103, 33], item: 'rarecandy', n: 3 },
    { id: 'saff_f_cut', at: [40, -18.5], item: 'ultraball', n: 3, hide: 'barrel' },
    { id: 'saff_f_north', at: [-22, 2], item: 'nugget', hide: 'flowers', text: 'Someone dropped a little gold in the flower bed.' },
  ],
};
