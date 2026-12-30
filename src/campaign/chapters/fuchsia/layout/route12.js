import { N, S, E, W, look, post, or, smooth, wave, hook } from '../common.js';

// Route 12's fishing boardwalks run south from Lavender over Silence Bay, then bend west
// through the fenced lanes of Routes 13, 14 and 15 toward Fuchsia City.

const Y = 0.3;
const deck = (path, w = 2.6) => ({ path, w, sharp: true, y: Y, bare: true });
const dock = (x, z, hw, hd) => ({ rect: [x, z, hw, hd], y: Y, bare: true });

// ---- Route 12: the boardwalk ----
const MAIN = [[70, -104], [70, -66], [88, -66], [88, -34], [88, -14], [88, -4], [64, -4], [64, 26], [64, 44]];
const decks = [
  deck([[70, -106], [70, -74]], 2),          // Snorlax's narrow pier
  dock(70, -68, 7, 6),                       // first landing
  deck([[70, -66], [88, -66], [88, -30]]),
  deck([[88, -12], [88, -4], [64, -4], [64, 22]]),
  dock(64, 24, 6, 5),                        // second landing
  deck([[64, 24], [64, 46]]),
  // loop west around the reed islet
  deck([[66, -68], [44, -68], [44, -46]], 2.2),
  deck([[44, -34], [44, -4], [64, -4]], 2.2),
  // dead-end pier east
  deck([[88, -48], [112, -48]], 2),
  dock(116, -48, 5, 5),
  // angler's jetty off the second landing
  deck([[68, 24], [84, 24]], 1.8),
  dock(87, 24, 3.5, 3.5),
];
// islets (land cut out of the bay)
const ISLETS = [[88, -22, 13, 11], [45, -41, 13, 12], [112, 14, 9, 8]];

// ---- Routes 13-15: fenced lanes ----
const R13 = [[64, 50], [64, 62], [40, 62], [40, 80], [14, 80], [14, 62], [-8, 62]];
const R14 = [[-8, 62], [-30, 62], [-30, 104], [-52, 104]];
const R15 = [[-52, 104], [-52, 84], [-84, 84], [-84, 100], [-122, 100]];
const lane = (path, w = 4) => ({ path, w, sharp: true });

const at = {
  snorlax: [70, -88, N],
  flyMeet: [67, -70, N], flyBird: [64.5, -71, N],
  watcher: look(75, -111, 70, -104),
  sign12: [65.5, -112, 0.3],
  fisher1: [89.8, -58, W],
  fisher2: [66, 10, W],
  guru: look(47.5, -41.5, 44, -38),
  fisher3: [114, -51.5, S],
  sign13: [69, 55, -0.6],
  bird1: post(R13, 0.5, 3, true),
  lass: post(R13, 0.84, -3, true),
  sign14: [-34.5, 57.5, 0.5],
  bird2: post(R14, 0.5, -3.2, true),
  camper: look(-6, 100, -10, 96),
  sign15: [-60, 81, 0.6],
  beauty: post(R15, 0.36, 3.2, true),
  biker: post(R15, 0.78, -3.2, true),
  farfetchd: look(-92, 58, -84, 66),
  slowpoke: look(112, 12, 100, 20),
};

const ground = [
  // north shore below Lavender
  { oval: [70, -114, 13, 10] },
  { path: [[70, -124], [70, -104]], w: 4 },
  // islets
  { oval: [88, -22, 10, 8] },
  { oval: [44, -40, 8, 7] },
  { oval: [112, 14, 6.5, 5.5] },
  ...decks.map(({ bare, y, ...s }) => s),
  // landing on the south shore
  { oval: [64, 52, 11, 8] },
  lane(R13), lane(R14, 4.4), lane(R15, 4.4),
  { disc: [40, 80, 8] }, { disc: [14, 62, 7] },
  { disc: [-30, 62, 7] }, { disc: [-30, 104, 9] },
  { disc: [-52, 84, 7] }, { disc: [-84, 100, 8] },
  { rect: [-108, 100, 12, 7, 0, 3] },
];

const trails = [
  // loop through the fence maze of Route 13
  { id: 'fuch_r13loop', kind: 'loop', w: 3, sharp: true, pts: [[58, 62], [58, 96], [14, 96], [14, 80]], name: 'Hedge Maze', sub: 'Mind the fences', goal: [36, 96], grass: [[36, 96, 4]] },
  // dead end off Route 14
  { id: 'fuch_r14camp', kind: 'spur', w: 2.8, pts: [[-30, 100], [-18, 100], [-8, 98, 7]], name: 'Kite Meadow', sub: 'A breezy clearing off Route 14' },
  // hidden grove off Route 15
  { id: 'fuch_r15grove', kind: 'hidden', w: 1.8, pts: [[-84, 84], [-82, 72], [-90, 60, 7]], name: 'Whispering Grove', sub: 'Something rustles with a leek in hand' },
];

const water = [
  { rect: [160, 20, 170, 260] },
  { rect: [40, -180, 80, 72], cut: true },
  { oval: [70, -114, 22, 12], cut: true },
  { oval: [104, -116, 20, 16], cut: true },
  { rect: [20, 160, 70, 110], cut: true },
  { oval: [64, 54, 18, 13], cut: true },
  { oval: [90, 84, 22, 36], cut: true }, { oval: [84, 120, 24, 30], cut: true },
  { oval: [30, 54, 30, 14], cut: true }, { oval: [44, 48, 10, 6], cut: true },
  { rect: [-10, -20, 26, 110], cut: true }, { oval: [14, -20, 16, 100], cut: true }, { oval: [22, -60, 8, 14], cut: true }, { oval: [26, 18, 10, 16], cut: true },
  { oval: [24, -96, 16, 20], cut: true },
  ...ISLETS.map((o) => ({ oval: o, cut: true })),
];

const R12ENC = [['slowpoke', 27, 29, 22], ['gloom', 27, 29, 20], ['weepinbell', 27, 29, 20], ['pidgeotto', 27, 29, 18], ['kingler', 28, 30, 10], ['farfetchd', 28, 30, 6]];
const R13ENC = [['gloom', 28, 30, 22], ['weepinbell', 28, 30, 22], ['pidgeotto', 28, 30, 20], ['venomoth', 29, 31, 14], ['raticate', 28, 30, 12], ['farfetchd', 29, 31, 6]];
const R15ENC = [['venomoth', 29, 31, 20], ['gloom', 29, 31, 18], ['weepinbell', 29, 31, 18], ['fearow', 29, 31, 16], ['tangela', 29, 31, 10], ['ponyta', 29, 31, 10], ['pidgeot', 31, 32, 4]];

export default {
  name: 'Route 12', sub: 'Silence Bridge', biome: 'meadow', music: 'route', habitat: 'meadow', theme: 'coast', style: 'cerulean', spotLook: 'meadow',
  look: { hills: 10, woods: 0.9, trees: ['tree', 'tree', 'willow', 'birch', 'blossom'] },
  waterLook: { palette: 'tropical', waves: 0.7 },
  terrain: {
    roll: 0.5, margin: 60,
    paint(x, z, o, e) {
      // lush verges along the fenced lanes
      if (z > 50 && e > 0) { o.forest = 0.25 * wave(x, z); }
      if (z < 46 && e > -2 && o.sand > 0) o.sand *= smooth(-2, 3, e) * 0.6 + 0.4;
    },
  },
  ground, water, decks, trails,
  // surfing only south of Snorlax, so nobody paddles around it
  surf: [{ rect: [104, 12, 26, 22, 0, 8] }],
  surfEnc: [['tentacool', 26, 29, 40], ['slowpoke', 27, 30, 25], ['magikarp', 25, 28, 15], ['kingler', 28, 31, 15], [or('dratini', 'golduck'), 28, 30, 5]],
  surfBiome: 'water',
  roads: [{ path: [[70, -126], [70, -104]], w: 2.4 }, ...[R13, R14, R15].map((path) => ({ path, w: 1.8, sharp: true }))],
  exits: {
    route12: { at: [70, -124], yaw: S, back: 4, label: 'Go to Lavender Town' },
    route15: { at: [-122, 100], yaw: E, back: 4, label: 'Go to Fuchsia City' },
  },
  zones: [
    { id: 'fuch_r12', name: 'Route 12', sub: 'Silence Bridge', ground: [{ rect: [80, -40, 60, 90] }], biome: 'water', habitat: 'water', enc: R12ENC, center: 'lav_center', grass: [[92, -22, 5], [41, -40, 4.5]] },
    { id: 'fuch_r13', name: 'Route 13', sub: 'The fenced lanes', ground: [{ rect: [36, 78, 44, 28] }], enc: R13ENC, grass: [[42, 82, 5.5], [13, 61, 5], [70, 54, 4]] },
    { id: 'fuch_r14', name: 'Route 14', sub: 'Windy pasture', ground: [{ rect: [-26, 84, 18, 34] }], enc: R13ENC, grass: [[-31, 106, 6], [-30, 76, 4]] },
    { id: 'fuch_r15', name: 'Route 15', sub: 'West to Fuchsia City', ground: [{ rect: [-86, 84, 42, 34] }], enc: R15ENC, grass: [[-53, 83, 5], [-84, 102, 5.5], [-104, 104, 4]] },
  ],
  places: [
    { id: 'fuch_pier', at: [116, -48], r: 6, name: "Angler's End", sub: 'The last plank before open sea' },
    { id: 'fuch_reedisle', at: [44, -40], r: 8, name: 'Reed Islet', sub: 'Home of the fishing brothers' },
    { id: 'fuch_sandbar', at: [112, 14], r: 7, name: 'Driftwood Bar', sub: 'Reachable only by Surf' },
  ],
  blocks: [{ id: 'fuch_lax_e', kind: 'none', use: hook('fuch_lax_e'), at: [70, -88], r: 2.2, box: [3.4, 1.2], bump: true, name: 'Snorlax', label: 'Wake Snorlax' }],
  finds: [
    { id: 'fuch_f_pier', at: [119, -45], item: 'ultraball', n: 3, hide: 'barrel', biome: 'coast' },
    { id: 'fuch_f_hedge', at: [58, 97.5], item: 'nugget', hide: 'bush' },
    { id: 'fuch_f_kite', at: [-3, 97], item: 'hyperpotion', n: 2, hide: 'stump' },
    { id: 'fuch_f_bar', at: [115, 16], item: 'rarecandy', hide: 'shell', biome: 'coast' },
  ],
  at,
  // geometry for scenery
  plan: { MAIN, R13, R14, R15, ISLETS, deckY: Y, hut: { x: 49.5, z: -46, ry: -0.5, w: 4, d: 3.4 } },
  solids: [[49.5, -46, 2, 1.7, -0.5, 4]],
};
