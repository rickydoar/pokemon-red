import { N, S, E, W, look, post, or, smooth, lerp, wave, hook } from '../common.js';
import { shapeSet } from '../../../geo.js';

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

// ---- look: ground shaping and the fixed sites the scenery builds on ----
/** Sites shared by the terrain and the scenery. */
export const SITES = {
  mill: [-10, 78], mill2: [-14, 128], mill3: [-58, 132],
  pond: [-102, 55, 5.6, 4.6],
  grove: [-90, 60],
  light: [196, -62],
};
const SHORE = shapeSet(water, 20), PLANK = shapeSet(decks, 8);
const SPUR = shapeSet([{ path: [[-30, 100], [-18, 100], [-11, 98.6]], w: 1.1 }], 4);
const LAND = shapeSet(ground.filter((g) => !g.sharp || g.path === R13 || g.path === R14), 12);
const WY = -0.9;
const nz = (x, z) => Math.sin(x * 0.31 + Math.sin(z * 0.23) * 1.7) * 0.5 + Math.sin(z * 0.47 - x * 0.19) * 0.3 + Math.sin(x * 0.9 + z * 0.7) * 0.2;
const ovalD = ([cx, cz, rx, rz], x, z) => (Math.hypot((x - cx) / rx, (z - cz) / rz) - 1) * Math.min(rx, rz);
const knoll = (x, z, [cx, cz], r, h) => h * smooth(r, r * 0.3, Math.hypot(x - cx, z - cz));
/** Distance to the roads that carry on past both gates. */
const beyond = (x, z) => Math.min(z < -120 ? Math.abs(x - 70 - Math.sin((z + 124) * 0.06) * smooth(-126, -150, z) * 5) : 99, x < -118 ? Math.abs(z - 100 - Math.sin((x + 122) * 0.07) * smooth(-124, -150, x) * 5) : 99);

function shape(x, z, h, e) {
  const wd = x > -30 ? SHORE.d(x, z, 20) : 20;
  if (wd > -1 && wd < 20) {
    // walkable shore sits just under deck height
    const land = LAND.d(x, z, 12), k = smooth(7, 0, land) * smooth(-1, 0.5, wd);
    if (k > 0) h = lerp(h, Math.max(h, lerp(lerp(WY - 0.1, 0.12, smooth(0, 3.2, wd)), Math.max(0.05, Math.min(h, 0.4)), smooth(6, 16, wd))), k);
    const dk = PLANK.d(x, z, 8);
    if (dk < 6 && wd > 0) h = lerp(Math.min(Math.max(h, lerp(WY, 0.2, smooth(0, 2, wd))), 0.22), h, smooth(1.5, 6, dk));
  } else if (wd <= -1 && x < 75) {
    // a gentler shelf in the sheltered western water where lilies grow
    h = Math.max(h, WY - 0.3 - 0.5 * smooth(1, 5, -wd) - 4 * smooth(5, 16, -wd));
  }
  if (z > 40) {
    // gentler banks beside the fenced lanes
    if (e > 0) h = lerp(h * 0.25, h, smooth(2, 16, e));
    const open = smooth(48, 18, Math.hypot(x + 14, (z - 96) * 0.8));
    if (e > 0) h = lerp(h, h * 0.45 + 0.6 * wave(x * 0.7, z * 0.7), open * smooth(2, 10, e));
    h += (knoll(x, z, SITES.mill, 16, 2.6) + knoll(x, z, SITES.mill2, 20, 4) + knoll(x, z, SITES.mill3, 22, 5)) * smooth(2, 8, e);
    const g = Math.hypot(x - SITES.grove[0], z - SITES.grove[1]);
    if (g < 30) h = lerp(0.05 + Math.max(0, h) * 0.3 * smooth(10, 22, g), h, smooth(16, 30, g));
    const p = ovalD(SITES.pond, x, z) + nz(x, z) * 0.5;
    if (p < 6) h = lerp(WY - 1.2, Math.min(h, lerp(WY + 0.35, h, smooth(1.5, 6, p))), smooth(-2, 1.2, p));
  }
  const b = beyond(x, z);
  if (b < 30) h = lerp(Math.min(h, 0.1) * 0.5, h, smooth(5, 30, b));
  return h;
}

function paint(x, z, o, e, wd) {
  const n = nz(x, z), wv = wave(x, z);
  if (wd < 16) {
    const land = LAND.d(x, z, 12);
    o.sand = Math.min(o.sand, smooth(6, 2.5, wd + n * 1.4)) * (land < 0 ? 0.85 : 1);
    o.rock *= smooth(3, 8, wd);
    // Driftwood Bar is all sand
    const bar = ovalD(ISLETS[2], x, z);
    if (bar < 6) o.sand = Math.max(o.sand, smooth(6, 2, bar));
    // worn paths across the islets between the deck ends
    const cross = Math.min(z > -30 && z < -12 ? Math.abs(x - 88) - 1.5 : 9, z > -46 && z < -34 ? Math.abs(x - 44) - 1.2 : 9, z > 44 && z < 52 ? Math.abs(x - 64) - 1.8 : 9);
    if (cross < 2 && o.tall < 0.5) { const c = smooth(0.8, -0.6, cross + n * 0.8); o.path = Math.max(o.path, c); o.sand *= 1 - c; }
    if (PLANK.d(x, z, 4) < 1.5 && wd > -1) o.sand = Math.max(o.sand, 0.7);
  }
  if (z > 46) {
    // lush verges along the fenced lanes
    if (e > 0) o.forest = 0.22 * wv;
    const pasture = smooth(40, 20, Math.hypot(x + 16, (z - 94) * 0.8));
    o.autumn = pasture * 0.28 * smooth(0.3, 0.8, wv);
    o.forest *= 1 - pasture;
    const g = Math.hypot(x - SITES.grove[0], (z - SITES.grove[1] - 4) * 0.85);
    const grove = smooth(30, 14, g + n * 3) * smooth(84, 76, z);
    if (grove > 0) { o.forest = Math.max(o.forest, grove * lerp(0.12, 0.9, smooth(-3, 3, e))); o.ao *= 1 - grove * 0.15 * smooth(-3, 6, e); }
    // Kite Meadow: the trail's widening would otherwise paint the whole clearing as dirt
    if (x > -24 && x < 2 && z > 88 && z < 108) o.path = Math.min(o.path, smooth(0.7, -0.5, SPUR.d(x, z, 4) + n * 0.6) * smooth(-10, -14, x));
    const p = ovalD(SITES.pond, x, z);
    if (p < 3) { o.rock = 0; o.sand = smooth(1.2, 0, p + n) * 0.6; o.path = Math.max(o.path, smooth(2, 0.5, p) * 0.5); }
  } else if (z < -100) {
    o.forest = Math.max(o.forest, 0.35 * smooth(-104, -130, z));
  }
  const b = beyond(x, z);
  if (b < 5) { o.path = Math.max(o.path, smooth(3, 1.8, b + n * 0.6)); o.rock = 0; }
  o.grass = (1 - smooth(0.15, 0.6, Math.max(o.path, o.sand, o.rock, o.pave))) * (o.h > WY + 0.25 ? 1 : 0) * smooth(64, 44, e);
}

export default {
  name: 'Route 12', sub: 'Silence Bridge', biome: 'meadow', music: 'route', habitat: 'meadow', theme: 'coast', style: 'cerulean', spotLook: 'meadow',
  look: {
    hills: 9, woods: 0.8, trees: ['tree', 'tree', 'willow', 'birch', 'blossom'], roadside: false,
    relief: { cliff: 0.15, terrace: 0, ridge: 0.2, beach: 4 },
    // the scene plants its own woods; the builder adds verges and the trees beyond the field
    dress: { shore: null, hero: null, bushes: ['bush'], under: ['fern', 'tuft'], verge: ['tuft', 'flowers', 'tuft'], flowers: [0, 1, 2, 7], bloom: 0.7, props: [], crags: 0, stacks: 0, fence: 0 },
    rocks: 0,
  },
  env: { sunDir: [0.7, 0.58, 0.42], sunColor: 0xfff1dc, sunPower: 2.85, ambSky: [0.42, 0.5, 0.68], ambGround: [0.36, 0.35, 0.33], zenith: 0x1676dc, horizon: 0xc6ecf4, fog: 0xb0dcee, fogDensity: 0.0013, cloudShadow: 0.28, wind: 1.25, exposure: 1.03 },
  horizon: { snow: 0.3 },
  // calm water in the sheltered west of the bay, open sea to the east
  waterLook: { palette: { preset: 'tropical', clear: 0x7ee6d6, shallow: 0x3ccfc4, mid: 0x16a6c4, deep: 0x0e78b8 }, waves: 0.6, foam: 0.8, sparkle: 1.1, sea: (x) => smooth(55, 110, x) },
  ambient: { shafts: 0.5, density: 1.1, fireflies: 0.8 },
  scatter: 0.5,
  terrain: { roll: 0.45, margin: 60, shape, paint },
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
