import { at, box, S } from './util.js';

// The abandoned Power Plant: an island in the Route 10 reservoir, reachable only with Surf.
// There is no interior area for it, so the plant is played as an open-roofed ruin in front of its main hall.
// The island's land spans roughly x 78..134, z -62..22. Everything inside `yard` is the plant compound.

export const ISLAND = { rect: [106, -20, 28, 42, 0, 12] }; // land cut out of the reservoir

export const PLANT = {
  // where surfers come ashore on the west shore
  landing: [80, 4],
  gate: [90, 4],
  // the main turbine hall, a solid landmark north of the yard
  hall: { x: 108, z: -50, w: 36, d: 14 },
  // compound outline [x0, z0, x1, z1]
  yard: [90, -42, 128, 16],
  // solid machinery inside the yard: [x, z, hw, hd, kind]. These are cut out of the floor.
  machines: [
    [100, -6, 4, 2.5, 'turbine'],
    [116, -6, 4, 2.5, 'turbine'],
    [108, -18, 3, 3, 'coil'],
    [124, 8, 2.5, 3, 'transformer'],
    [95, -24, 2, 4, 'pipes'],
    [122, -24, 2, 4, 'pipes'],
  ],
  // Zapdos' dais in front of the hall
  dais: [108, -34, 6],
  spots: {
    zapdos: [108, -35, S],
    voltorb1: [96, 10],
    voltorb2: [119, -14],
    electrode: [101, -27],
    console: at(108, -13.8, 108, -5),
    notice: at(86, 0, 80, 4),
    raichu: at(126, -38, 118, -32),
  },
};

const [x0, z0, x1, z1] = PLANT.yard;
export const inPlant = (x, z) => x > 74 && z > -66 && z < 26;
export const inYard = (x, z) => x > x0 + 1 && x < x1 && z > z0 && z < z1;

export const plantGround = [
  // shore path from the landing to the gate
  { path: [[74, 4], [92, 4]], w: 5, sharp: true },
  box(x0, z0, x1, z1),
  // a service nook behind the south wall
  box(104, 15, 110, 19),
  ...PLANT.machines.map(([x, z, hw, hd]) => ({ rect: [x, z, hw, hd], cut: true })),
];

export const plantZone = {
  id: 'lav_plant', name: 'Power Plant', sub: 'Something still hums in the dark',
  ground: [{ rect: [108, -20, 34, 46] }],
  biome: 'electric', habitat: 'indoor', music: 'cave',
  enc: [['magnemite', 33, 37, 25], ['voltorb', 33, 37, 25], ['pikachu', 32, 36, 20], ['magneton', 36, 39, 10], ['grimer', 33, 36, 10], ['electrode', 37, 40, 7], ['raichu', 38, 41, 3]],
};

export const plantFinds = [
  { id: 'lav_plant_stone', at: [107, 17.5], item: 'thunderstone', hide: 'crate', text: 'The crate crackles as you lift the lid…' },
  { id: 'lav_plant_candy', at: [92.5, -39.5], item: 'rarecandy', hide: 'barrel' },
];
