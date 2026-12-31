import { stairs } from '../../../../dungeons/kit.js';
import { at, box, N, S } from '../../layout/util.js';
import { PLANT_ENC } from '../../layout/plant.js';

// Inside the Power Plant. Every room and corridor is an axis-aligned rectangle on whole metres,
// so the scenery raises its walls straight from this plan.
// The way through: lobby (south-west) -> turbine hall -> switchyard -> cable maze -> coil room ->
// control room -> pump gallery -> storm chamber (north).

// [x0, z0, x1, z1]
export const ROOMS = {
  lobby: [-42, 30, -28, 42],
  store: [-42, 19, -32, 26],
  turbine: [-22, 24, 14, 42],
  yard: [20, 26, 40, 42],
  nook: [44, 31, 50, 37],
  coil: [-10, -4, 12, 16],
  control: [-42, 0, -24, 13],
  nest: [-42, -20, -30, -10],
  pump: [-24, -26, -6, -12],
  storm: [8, -54, 36, -30],
  lockers: [-8, -48, 2, -38],
  lift: [40, -46, 46, -38],
  vault: [34, -24, 48, -10],
};

export const VAULT_WAY = [36, -11, 40, 3]; // maze - vault, narrow

export const HALLS = [
  [-29, 33, -21, 39], // lobby - turbine
  [-39, 25, -35, 31], // lobby - store
  [13, 28, 21, 34], // turbine - yard
  [39, 33, 45, 36], // yard - nook
  // cable maze between the switchyard and the coil room
  [33, 20, 38, 27],
  [27, 16, 46, 21],
  [41, 2, 46, 17],
  [26, 2, 42, 7],
  [34, 6, 38, 13], // dead end
  [26, -6, 31, 3],
  [18, -6, 27, -1],
  [18, -2, 23, 21],
  [22, 10, 30, 14], // dead end
  [11, 8, 19, 13], // maze - coil
  VAULT_WAY,
  // coil - control - pump - storm
  [-25, 4, -9, 10],
  [-30, -8, -25, 1],
  [-30, -8, -14, -3],
  [-19, -13, -14, -7],
  [-31, -17, -23, -13], // pump - nest
  [-7, -22, 17, -17],
  [12, -31, 17, -21], // into the storm chamber
  [1, -45, 9, -41], // storm - lockers
  [35, -44, 41, -40], // storm - lift
];

// Machinery cut out of the floor: [x, z, hw, hd, kind, variant, turns]. Footprints match the yard kit.
// `turns` rotates the model by quarter turns; hw and hd are the footprint in the world.
export const MACHINES = [
  // turbine hall: four sets in two staggered rows
  [-13, 29, 4, 2.5, 'turbine', 0, 0],
  [3, 29, 4, 2.5, 'turbine', 1, 0],
  [-5, 38, 4, 2.5, 'turbine', 0, 0],
  [9, 38.5, 2, 2, 'gen', 0, 0],
  [-16, 38.5, 1.5, 1.5, 'gen', 1, 0],
  // switchyard
  [25, 38, 2.5, 3, 'transformer', 0, 0],
  [34, 39.5, 3, 1.5, 'bank', 0, 0],
  [28, 27, 2, 1, 'rack', 0, 0],
  // coil room
  [1, 5, 3, 3, 'coil', 0, 0],
  [-5.5, 11.5, 1.5, 1.5, 'spire', 0, 0],
  [7.5, 0.5, 1.5, 1.5, 'spire', 1, 0],
  // control room
  [-34, 6.5, 3, 1, 'desk', 0, 0],
  [-37, 1, 3, 1, 'rack', 1, 0],
  // pump gallery
  [-18, -21, 2, 4, 'pipes', 0, 0],
  [-11, -23.5, 4, 2, 'pipes', 1, 1],
  // storm chamber flanks
  [11.5, -49, 2, 2, 'spire', 2, 0],
  [32.5, -49, 2, 2, 'spire', 3, 0],
  [30, -35, 2, 2, 'gen', 2, 0],
];
// Low partition walls inside rooms: [x0, z0, x1, z1].
export const WALLS = [
  [9, 34, 14, 35],
  [-4, 24, -3, 29],
];

export const DAIS = [22, -45, 6];
export const DAIS_H = 0.3;
const smooth = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

export const INSIDE = {
  door: [-36, 41],
  dais: DAIS,
  // where the service lift sets travellers down
  liftTo: [-31.5, 34, S],
  spots: {
    zapdos: [22, -46, S],
    console: at(1, 9.2, 1, 14),
    raichu: at(-38, -16, -32, -15),
    engineer: at(-39.5, 38, -36, 37),
    lift: [44.5, -42],
    liftHome: [-31.5, 31],
    board: [-40.8, 33.5],
    log: [-34, 8.6],
    gauge: [-11, -20.6],
  },
  // [id, species, level, x, z]
  traps: [
    ['lav_voltorb1', 'voltorb', 38, -20, 40],
    ['lav_voltorb2', 'voltorb', 38, 36, 11.5],
    ['lav_electrode', 'electrode', 41, -7.5, -1.5],
    ['lav_fl_p_voltorb3', 'voltorb', 38, -40, 21],
    ['lav_fl_p_voltorb4', 'voltorb', 39, 28.5, 12],
    ['lav_fl_p_electrode2', 'electrode', 41, 25.5, -4],
    ['lav_fl_p_electrode3', 'electrode', 42, -22, -24],
    ['lav_fl_p_voltorb5', 'voltorb', 39, 34, -32],
  ],
  // [id, item, n, x, z]
  items: [
    ['lav_fl_p_item1', 'hyperpotion', 3, 12, 26],
    ['lav_fl_p_item2', 'ultraball', 5, 20.5, 19],
    ['lav_fl_p_item3', 'fullheal', 3, -40, 11],
    ['lav_fl_p_item4', 'maxpotion', 1, 9.5, 14],
    ['lav_fl_p_item5', 'maxrevive', 1, 41, -20.5],
    ['lav_fl_p_item6', 'hyperpotion', 2, -3, -45],
  ],
};

export const SITE = {
  id: 'lav_fl_p_vault', kind: 'strength', at: [41, -11], size: [14, 26],
  entry: [38, 0], exit: [41, -20.5], exitW: 4,
  purpose: 'Side vault behind a narrow passage, for an optional Strength or Flash obstacle',
  note: 'A 4 m wide passage runs north from the cable maze (x 36..40, z 2..-10) into an empty 14 x 14 m vault (x 34..48, z -24..-10). The reward pickup stands at the exit point. Suits a boulder in the passage or a darkened vault.',
  allow: ['lav_fl_p_item5'],
};

const inR = (x, z, [a, b, c, d], m = 0) => x > a - m && x < c + m && z > b - m && z < d + m;
const CALM = ['lobby', 'storm', 'lockers', 'lift'];
const DEEP = [['magnemite', 35, 38, 15], ['voltorb', 35, 38, 15], ['pikachu', 34, 37, 15], ['magneton', 37, 40, 20], ['grimer', 34, 37, 8], ['muk', 38, 40, 4], ['electrode', 38, 41, 15], ['raichu', 39, 42, 8]];
const zone = (id, sub, r, enc) => ({ id, name: 'Power Plant', sub, ground: [box(...r)], ...(enc ? { enc } : {}) });

export const inside = {
  name: 'Power Plant', biome: 'electric', habitat: 'indoor', music: 'cave', style: 'hideout',
  ground: [
    ...Object.values(ROOMS).map((r) => box(...r)),
    ...HALLS.map((r) => box(...r)),
    ...WALLS.map((r) => box(...r, { cut: true })),
    ...MACHINES.map(([x, z, hw, hd]) => ({ rect: [x, z, hw, hd], cut: true })),
  ],
  zones: [
    zone('powerplant', 'Generator Halls', [-50, 22, 60, 50]),
    zone('lav_fl_p_coils', 'Coil Room', [-50, -9, 60, 22]),
    zone('lav_fl_p_core', 'Storm Core', [-50, -60, 60, -9], DEEP),
  ],
  enc: PLANT_ENC,
  wild: (x, z) => !CALM.some((k) => inR(x, z, ROOMS[k], 1)),
  wildRate: 0.3,
  roam: [[-5, 33, 1.5], [31, 32, 2], [20.5, 3, 1.5], [-5, 3, 2], [-29, 10, 1.5], [-11, -16, 1.5]],
  exits: stairs('powerplant', { at: INSIDE.door, yaw: N, back: 4, r: 1.8, label: 'Leave the Power Plant', dest: 'Route 10' }),
  floorY: (x, z) => DAIS_H * smooth(DAIS[2] + 0.4, DAIS[2] - 0.6, Math.hypot(x - DAIS[0], z - DAIS[1])),
  places: [{ id: 'lav_fl_p_nook', at: [47, 34], r: 3, name: 'Forgotten Breaker Room', sub: 'Dust lies thick on the fuses', kind: 'hidden' }],
  finds: [
    { id: 'lav_fl_p_nook_item', at: [48, 33], item: 'thunderstone', hide: 'crate', text: 'The crate crackles as you lift the lid…' },
    { id: 'lav_fl_p_nest_item', at: [-40, -12], item: 'rarecandy', hide: 'barrel' },
    { id: 'lav_fl_p_store_item', at: [-34, 21], item: 'ether', n: 2, hide: 'crate' },
  ],
  sites: [SITE],
  cam: { pitch: 0.78, dist: 15, minPitch: 0.55, maxDist: 21 },
  env: {
    sunDir: [0.4, 0.85, 0.35], sunColor: 0xffe8c8, sunPower: 1.5, ambSky: [0.42, 0.45, 0.58], ambGround: [0.3, 0.27, 0.28],
    charFill: [0.22, 0.22, 0.26], zenith: 0x2a3448, horizon: 0x5a6478, background: 0x0c0e14, fog: 0x10131c, fogDensity: 0.01,
    far: 50, wind: 0.3, bloom: 1.15, vignette: 0.14, grade: 0.7,
  },
};
