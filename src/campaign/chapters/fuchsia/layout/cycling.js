import { N, S, E, W, look, post, smooth, lerp, wave, hook } from '../common.js';

// Route 16 leaves Celadon westward, Cycling Road (Route 17) sweeps downhill to the south,
// and Route 18 turns east toward Fuchsia City.

const R16 = [[90, -100], [64, -100], [50, -100]];
const NECK = [[50, -100], [20, -100]];
const TOP = [[20, -100], [0, -100], [-24, -96]];
// the long descent
const ROAD = [[-24, -96], [-46, -80], [-50, -50], [-30, -24], [-18, 4], [-30, 32], [-52, 54], [-50, 82], [-28, 100]];
const R18 = [[-28, 100], [0, 104], [30, 98], [70, 100]];

export const TOP_Y = 30;
/** x of the western shoreline. */
export const coast = (z) => -96;
/** Height of the hillside: a plateau in the north falling to the plain in the south. */
export const slope = (x, z) => TOP_Y * (1 - smooth(-92, 100, z)) * 0.35 + TOP_Y * 0.65 * (1 - Math.min(1, Math.max(0, (z + 92) / 192)));

const at = {
  snorlax: [34, -100, E],
  flyMeet: [14, -104, E], flyBird: [11.5, -105.5, E],
  sign16: [80, -105.5, 0.6],
  local: look(66, -95, 72, -100),
  cut: [60, -119],
  skye: look(60, -147, 60, -138), skyeBird: look(63.5, -148, 60, -138),
  bikes: look(-12, -104, -12, -97),
  sign17: [-14, -90, 2.6],
  biker1: post(ROAD, 0.2, 5.2),
  biker2: post(ROAD, 0.3, -5.2),
  biker3: post(ROAD, 0.86, 5.2),
  biker4: post(ROAD, 0.52, -5.2),
  mechanic: look(13, 12, 6, 10),
  sign18: [-18, 94, -0.3],
  bird: post(R18, 0.55, 4),
  rest: look(44, 108, 44, 100),
};

const trails = [
  // behind the Cut tree: the hidden cottage
  { id: 'fuch_cottage', kind: 'spur', w: 2, pts: [[60, -106], [60, -119], [60, -140]], goal: [60, -143], goalR: 9, name: 'Featherlight Cottage', sub: 'A quiet house above Route 16', path: 0.8 },
  // scenic loop on the east side of the descent
  { id: 'fuch_overlook', kind: 'loop', w: 3.2, pts: [[-30, -24], [-8, -16], [10, 8, 8], [0, 30], [-30, 32]], name: 'Seabreeze Overlook', sub: 'A rest stop for tired legs', goal: [10, 8] },
  // dead end west
  { id: 'fuch_bluff', kind: 'spur', w: 3, pts: [[-52, 56], [-64, 52], [-74, 46, 7]], name: 'Gull Bluff', sub: 'Where bikers come to cool off' },
];

export default {
  name: 'Cycling Road', sub: 'All downhill to Fuchsia', biome: 'meadow', music: 'route', habitat: 'meadow', theme: 'coast', style: 'viridian',
  look: { hills: 12, woods: 0.8, trees: ['tree', 'pine', 'tree', 'birch'] },
  speed: 1.5,
  terrain: {
    base: slope, roll: 0.4, margin: 60,
    flats: [[60, -148, 14, TOP_Y], [10, 8, 9]],
    shape(x, z, h, e) {
      // sea cliffs: hold the hillside up until it drops to the water
      const c = coast(z) + (wave(x, z * 1.5) - 0.5) * 6, b = slope(x, z);
      if (x > c + 30) return h;
      const top = Math.max(h, b + 1 + wave(x * 2, z) * 3);
      const cliff = lerp(-4, top, smooth(c - 6, c + 6, x));
      return lerp(h, lerp(cliff, h, smooth(c + 14, c + 30, x)), smooth(1, 5, e));
    },
    paint(x, z, o, e) {
      if (e > 6 && x < coast(z) + 16 && z < 60) { o.rock = Math.max(o.rock, 0.8 * wave(x, z)); o.grass *= 1 - o.rock; }
    },
  },
  water: [{ rect: [-246, 0, 150, 300] }],
  ground: [
    { path: [[94, -100], [64, -100], [52, -100]], w: 8 },
    { disc: [64, -100, 11] },
    { path: [[50, -100], [18, -100]], w: 2, sharp: true },
    { path: [[14, -100], [0, -100], [-24, -96]], w: 9 },
    { disc: [-12, -98, 12] },
    { path: ROAD, w: 7 },
    { disc: [-28, 100, 11] },
    { path: R18, w: 8 },
    { disc: [44, 102, 11] },
    { disc: [60, -145, 10] },
  ],
  trails,
  roads: [
    { path: [[96, -100], [0, -100], [-24, -96]], w: 2.6 },
    { path: ROAD, w: 5 },
    { path: R18, w: 2.6 },
  ],
  exits: {
    route16: { at: [92, -100], yaw: W, back: 4, label: 'Go to Celadon City' },
    route18: { at: [72, 100], yaw: W, back: 4, label: 'Go to Fuchsia City' },
  },
  buildings: [{ id: 'fuch_flyhouse', kind: 'house', style: 'flyhouse', x: 60, z: -155, ry: 0, w: 9, d: 7, roof: 0x4a7ab8, name: 'Featherlight Cottage' }],
  zones: [
    { id: 'fuch_r16', name: 'Route 16', sub: 'West of Celadon City', ground: [{ rect: [60, -120, 40, 50] }], center: 'cel_center',
      enc: [['raticate', 26, 28, 25], ['fearow', 26, 28, 25], ['meowth', 26, 28, 18], ['ponyta', 27, 29, 14], ['farfetchd', 27, 29, 6], ['grimer', 26, 28, 12]], grass: [[70, -93, 5], [54, -104, 4]] },
    { id: 'fuch_r17', name: 'Cycling Road', sub: 'Route 17 · mind your brakes', ground: [{ rect: [-40, -10, 60, 100] }],
      enc: [['fearow', 28, 30, 28], ['raticate', 28, 30, 22], ['ponyta', 28, 30, 18], ['grimer', 28, 30, 14], ['koffing', 28, 30, 12], ['primeape', 29, 31, 6]], grass: [[-73, 48, 4], [12, 3, 4]] },
    { id: 'fuch_r18', name: 'Route 18', sub: 'East to Fuchsia City', ground: [{ rect: [30, 104, 60, 16] }],
      enc: [['fearow', 29, 31, 28], ['raticate', 29, 31, 20], ['ponyta', 29, 31, 20], ['pidgeotto', 29, 31, 16], ['persian', 30, 32, 6], ['farfetchd', 30, 32, 6]], grass: [[14, 106, 5], [40, 96, 5]] },
  ],
  blocks: [
    { id: 'fuch_lax_w', kind: 'none', use: hook('fuch_lax_w'), at: [34, -100], r: 2.2, box: [1.2, 3.4], bump: true, name: 'Snorlax', label: 'Wake Snorlax' },
    { id: 'fuch_cut16', kind: 'cut', at: [60, -119], r: 2.2, box: [3.2, 0.8] },
  ],
  finds: [
    { id: 'fuch_f_r16', at: [70, -108.5], item: 'fullheal', n: 2, hide: 'flowers' },
    { id: 'fuch_f_bluff', at: [-78, 42], item: 'nugget', hide: 'rock' },
    { id: 'fuch_f_r18', at: [50, 110], item: 'revive', n: 2, hide: 'log' },
  ],
  at,
  plan: { R16, NECK, TOP, ROAD, R18, roadW: 5, rack: { x: -12, z: -108 } },
  solids: [[-12, -108.5, 3, 0.8, 0, 0]],
};
