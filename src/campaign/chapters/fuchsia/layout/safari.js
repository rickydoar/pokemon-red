import { N, S, E, W, look, or, smooth, wave } from '../common.js';

// The Safari Zone: four savanna ranges around a central lake.
// Center (entrance, south) -> East (rocky rise) -> North (high grass) -> West (marsh and the Secret House).

const CENTER = [0, 52], EAST = [78, 14], NORTH = [14, -70], WEST = [-76, -6];
const LAKE = [0, -6, 34, 26];
const ISLE = [4, -8, 7, 6];

const LINKS = {
  ce: [[24, 58], [44, 60], [56, 46], [68, 34]],
  en: [[80, -10], [84, -30], [66, -44], [60, -60], [44, -66]],
  nw: [[-16, -70], [-36, -74], [-48, -58], [-66, -50], [-70, -30]],
  wc: [[-70, 18], [-60, 34], [-44, 38], [-36, 52], [-22, 54]],
};

const at = {
  ranger: look(6, 86, 0, 90),
  signC: [-6, 84, 0.3],
  signE: [60, 36, -0.6],
  signN: [44, -60, 0.8],
  signW: [-64, -30, 2.4],
  restC: look(-12, 70, -4, 72),
  restE: look(88, 24, 80, 20),
  restN: look(24, -80, 20, -72),
  scout: look(76, 26, 72, 32),
  teeth: [104, -30],
  keeper: look(-98, -22, -92, -14),
  // lured encounters
  lure1: look(94, -6, 84, 0),
  lure2: look(-18, -82, -12, -74),
  lure3: look(-84, -2, -76, -4),
  watcher: look(-50, -62, -48, -56),
};

const enc = {
  c: [['nidorina', 28, 31, 22], ['exeggcute', 28, 31, 22], ['rhyhorn', 28, 31, 18], ['venomoth', 30, 32, 14], ['parasect', 28, 31, 14], ['tangela', 29, 31, 6], [or('scyther', 'farfetchd'), 30, 32, 4]],
  e: [['rhyhorn', 29, 32, 26], ['cubone', 28, 30, 14], ['marowak', 30, 32, 10], ['sandslash', 29, 32, 16], ['exeggcute', 29, 32, 14], ['kangaskhan', 30, 33, 8], [or('tauros', 'rapidash'), 31, 33, 6], ['rhydon', 34, 35, 2]],
  n: [['exeggcute', 29, 32, 20], ['parasect', 29, 32, 18], ['nidorina', 29, 32, 16], ['tangela', 30, 32, 12], ['venomoth', 30, 33, 14], ['kangaskhan', 31, 33, 8], [or('chansey', 'wigglytuff'), 30, 33, 6], [or('scyther', 'farfetchd'), 31, 33, 6]],
  w: [['nidorina', 30, 33, 18], ['exeggcute', 30, 33, 18], ['tangela', 30, 33, 14], ['golduck', 31, 33, 12], ['arbok', 30, 33, 12], ['kangaskhan', 31, 34, 10], [or('tauros', 'nidoking'), 32, 34, 6], [or('chansey', 'nidoqueen'), 32, 34, 5], ['exeggutor', 33, 35, 3]],
};

const zone = (id, name, sub, c, r, e, grass) => ({ id, name, sub, at: c, r, enc: e, grass, biome: 'savanna', habitat: 'safari', music: 'safari' });

export default {
  name: 'Safari Zone', sub: 'Where the rare ones roam', biome: 'savanna', music: 'safari', habitat: 'safari', theme: 'savanna', style: 'viridian', spotLook: 'autumn',
  center: 'fuch_center',
  look: { hills: 14, woods: 0.3, trees: ['tree', 'ginkgo'], bush: 'autumnbush', rocks: 1.4, biome: { autumn: 0.6 } },
  env: { sunColor: 0xffe2b0, fog: 0xe8d8b8 },
  waterLook: { palette: [0x6ab8a0, 0x2a7a80], waves: 0.5 },
  terrain: {
    roll: 0.9, margin: 60,
    base: (x, z) => 4 * smooth(40, 80, x) * smooth(60, 20, z) + 3 * smooth(-30, -70, z),
    paint(x, z, o, e, wd) {
      // dry golden grass with dusty clearings; greener toward the western marsh
      const n = wave(x, z), west = smooth(-40, -70, x);
      o.autumn = 0.75 - west * 0.5 + (n - 0.5) * 0.3;
      o.forest = west * 0.35;
      if (x > 50) o.rock = Math.max(o.rock, smooth(0.62, 0.8, n) * 0.6 * (1 - o.tall));
      if (e < 0 && !o.tall) o.path = Math.max(o.path, smooth(0.7, 0.9, wave(x * 1.7 + 50, z * 1.7)) * 0.5 * (1 - west));
      o.grass *= 1 - smooth(0.15, 0.6, Math.max(o.path, o.rock));
    },
  },
  ground: [
    { path: [[0, 104], [0, 70]], w: 5 }, { oval: [0, 86, 11, 8] },
    { oval: [...CENTER, 32, 24] }, { disc: [22, 40, 16] }, { disc: [-20, 66, 15] }, { oval: [0, 30, 20, 14] },
    { oval: [...EAST, 24, 30] }, { disc: [92, -4, 14] }, { disc: [62, 6, 13] }, { disc: [90, 30, 13] },
    { oval: [...NORTH, 38, 22] }, { disc: [-16, -80, 14] }, { disc: [36, -80, 14] }, { oval: [6, -50, 18, 12] },
    { oval: [...WEST, 24, 30] }, { disc: [-62, -22, 14] }, { disc: [-84, 16, 13] }, { disc: [-56, 4, 12] },
    ...Object.values(LINKS).map((path) => ({ path, w: 5.5 })),
    // the Secret House clearing
    { path: [[-84, -12], [-94, -18]], w: 5 },
    { disc: [-96, -20, 10] },
    // lake shore access and the island
    // outcrops inside the ranges
    { disc: [-6, 44, 4], cut: true }, { disc: [80, 12, 4], cut: true }, { disc: [22, -60, 4], cut: true }, { disc: [-70, 4, 3.5], cut: true },
    { oval: [ISLE[0], ISLE[1], ISLE[2] - 1.5, ISLE[3] - 1.2] },
  ],
  trails: [
    { id: 'fuch_teethridge', kind: 'spur', w: 3, pts: [[92, 0], [104, -12], [104, -28, 7]], name: 'Sunbaked Ridge', sub: 'Something glints between the rocks' },
    { id: 'fuch_hollow', kind: 'hidden', w: 1.8, pts: [[0, -90], [-6, -104], [6, -116, 8]], name: 'Elder Grove', sub: 'The oldest trees in the reserve' },
  ],
  water: [{ oval: LAKE }, { oval: [24, 8, 16, 12] }, { oval: [-22, -22, 16, 12] }, { oval: [-92, 12, 7, 9] }, { oval: [ISLE[0], ISLE[1], ISLE[2] + 1, ISLE[3] + 1], cut: true }],
  surf: [{ oval: [LAKE[0], LAKE[1], LAKE[2] + 5, LAKE[3] + 5] }, { oval: [24, 8, 21, 17] }, { oval: [-22, -22, 21, 17] }],
  surfEnc: [['psyduck', 28, 31, 30], ['slowpoke', 28, 31, 30], ['golduck', 32, 34, 15], ['kingler', 30, 33, 15], [or('dratini', 'slowbro'), 28, 32, 8], [or('dragonair', 'gyarados'), 33, 35, 2]],
  surfBiome: 'water',
  roads: [
    { path: [[0, 106], [0, 70], [4, 56]], w: 2.2 },
    { path: [[4, 56], ...LINKS.ce, [72, 14], ...LINKS.en, [14, -70], ...LINKS.nw, [-76, -8], [-78, 6], ...LINKS.wc, [4, 56]], w: 1.8 },
    { path: [[-76, -8], [-94, -18]], w: 1.4 },
  ],
  exits: { safari: { at: [0, 104], yaw: N, back: 4, label: 'Leave the Safari Zone' } },
  buildings: [
    { id: 'fuch_secrethouse', kind: 'house', style: 'secrethouse', x: -102, z: -28, ry: 0.6, w: 9, d: 7, roof: 0x5a7a4a, name: 'Secret House' },
    { id: 'fuch_rest_c', kind: 'house', style: 'resthouse', x: -19, z: 68, ry: 1.2, w: 8, d: 6, roof: 0xb08a50, name: 'Rest House' },
    { id: 'fuch_rest_e', kind: 'house', style: 'resthouse', x: 94, z: 28, ry: -1.9, w: 8, d: 6, roof: 0xb08a50, name: 'Rest House' },
    { id: 'fuch_rest_n', kind: 'house', style: 'resthouse', x: 28, z: -88, ry: -0.4, w: 8, d: 6, roof: 0xb08a50, name: 'Rest House' },
  ],
  zones: [
    zone('fuch_saf_c', 'Safari Zone · Center', 'Golden plains', CENTER, 36, enc.c, [[16, 44, 8], [-18, 44, 7], [18, 68, 6], [4, 34, 5]]),
    zone('fuch_saf_e', 'Safari Zone · East', 'Red rock rise', EAST, 34, enc.e, [[64, 22, 6], [84, -4, 6], [62, 4, 7], [92, 14, 5]]),
    zone('fuch_saf_n', 'Safari Zone · North', 'The high grass', NORTH, 40, enc.n, [[-8, -64, 8], [6, -56, 7], [38, -78, 7], [4, -82, 6]]),
    zone('fuch_saf_w', 'Safari Zone · West', 'Marsh and thicket', WEST, 34, enc.w, [[-62, -22, 7], [-60, 8, 7], [-80, 18, 6]]),
  ],
  places: [
    { id: 'fuch_secret', at: [-95, -19], r: 9, name: 'Secret House', sub: 'The farthest corner of the reserve' },
    { id: 'fuch_isle', at: [4, -8], r: 5, name: 'Mirror Isle', sub: 'In the middle of the lake' },
  ],
  finds: [
    { id: 'fuch_f_saf1', at: [99, 6], item: 'maxpotion', hide: 'rock' },
    { id: 'fuch_f_saf2', at: [9, -119], item: 'leafstone', hide: 'stump' },
    { id: 'fuch_f_saf3', at: [4, -8], item: 'rarecandy' },
  ],
  at,
  plan: { CENTER, EAST, NORTH, WEST, LAKE, ISLE, LINKS, marsh: [-92, 12, 7, 9], outcrops: [[-6, 44, 4], [80, 12, 4], [22, -60, 4], [-70, 4, 3.5]] },
  solids: [],
};
