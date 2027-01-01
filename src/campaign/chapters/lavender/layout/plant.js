import { at, box } from './util.js';

// The abandoned Power Plant: an island in the Route 10 reservoir, reachable only with Surf.
// The open generator yard in front of the main hall leads to its great door. The interior is in ../floors/powerplant/.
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
  // forecourt in front of the hall, where steps climb to the great door
  court: [108, -34, 6],
  door: [108, -41],
  spots: {
    console: at(108, -13.8, 108, -5),
    notice: at(86, 0, 80, 4),
  },
  // ground kept clear of clutter where things once stood
  kept: [[108, -35], [96, 10], [119, -14], [101, -27], [126, -38]],
};

const [x0, z0, x1, z1] = PLANT.yard;

export const plantGround = [
  // shore path from the landing to the gate
  { path: [[74, 4], [92, 4]], w: 5, sharp: true },
  box(x0, z0, x1, z1),
  // a service nook behind the south wall
  box(104, 15, 110, 19),
  ...PLANT.machines.map(([x, z, hw, hd]) => ({ rect: [x, z, hw, hd], cut: true })),
];

// Wild Pokémon of the plant. They live inside now.
export const PLANT_ENC = [['magnemite', 33, 37, 25], ['voltorb', 33, 37, 25], ['pikachu', 32, 36, 20], ['magneton', 36, 39, 10], ['grimer', 33, 36, 10], ['electrode', 37, 40, 7], ['raichu', 38, 41, 3]];

export const plantZone = {
  id: 'lav_plant', name: 'Power Plant', sub: 'Something still hums behind the great door',
  ground: [{ rect: [108, -20, 34, 46] }],
  biome: 'electric', habitat: 'indoor', music: 'cave',
};

export const plantFinds = [
  { id: 'lav_plant_stone', at: [107, 17.5], item: 'thunderstone', hide: 'crate', text: 'The crate crackles as you lift the lid…' },
  { id: 'lav_plant_candy', at: [92.5, -39.5], item: 'rarecandy', hide: 'barrel' },
];
