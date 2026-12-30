import { S, W, PI, toward, archipelago } from '../util.js';
import { VOLCANO, LAVA, makeLand } from '../scene/town-land.js';

// Cinnabar Island: a town on the southern flank of a smouldering volcano.

export const TOWN = {
  volcano: VOLCANO,                     // [x, z, base radius, height]
  plaza: [8, 14, 11],
  east: [84, 22],                       // end of the pier toward Route 20
  north: [34, -99],                     // end of the pier toward Pallet Town
  gym: [-30, -6],
  mansion: [-52, 30],
  lab: [36, -6],
  center: [30, 38],
  mart: [52, 8],
  springs: [-8, 50],                    // hot spring pools south of the plaza
  // people
  greeter: toward(62, 18, 70, 22),
  sign: [60, 27],
  gymGuard: toward(-25, 4, -30, 6),
  nils: toward(20, 30, 14, 24),         // side quest giver
  nilsCamp: [24, 27],
  bather: toward(-2, 44, -8, 50),
  kid: [12, 20, 0.5],
  elder: toward(-40, 44, -46, 40),
  watcher: toward(40, -74, 34, -78),
  northSign: [29, -72],
  // side quest: three survey stakes
  stakes: [[-56, 3], [57, 46], [42, -44]],
  amber: [-76, -23],                    // Old Amber in the petrified grove
  grove: [-74, -20],
  vent: [66, -30],                      // dead end: steam vents
  lava: LAVA,
};

const isles = [
  { oval: [0, 16, 80, 50] },
  { disc: [-32, -72, 70] }, { oval: [20, -50, 40, 40] },
  { oval: [-70, -6, 28, 40] }, { oval: [-62, 30, 26, 26] },
  { path: [[30, -10], [40, -40], [36, -70], [34, -88]], w: 16 },
  { oval: [34, -80, 20, 14] },
  { oval: [64, -28, 16, 14] },
  { oval: [58, 46, 16, 13] },
];
const isle = archipelago(isles);
export const townCoast = isle.coast;

const ground = [
  { oval: [6, 20, 58, 36] },
  { oval: [-42, 30, 22, 20] },
  { oval: [-30, 2, 18, 14] },
  { oval: [50, 16, 22, 20] },
  { path: [[30, -14], [38, -38], [36, -66], [34, -86]], w: 7 },
  { oval: [34, -79, 14, 9] },
  { oval: [-8, 50, 14, 9] },
];

const trails = [
  // loop around the back of the mansion up to the gym
  { id: 'cin_ashwalk', kind: 'loop', w: 3.5, pts: [[-54, 46], [-72, 40], [-78, 20], [-64, 2], [-44, 4]], name: 'Ash Walk', sub: 'Cinders crunch underfoot', grass: [[-77, 24, 4.5]] },
  // spur to the petrified grove
  { id: 'cin_grove', kind: 'spur', w: 3, pts: [[-64, 2], [-68, -10], [-74, -20, 8]], name: 'Petrified Grove', sub: 'Trees the eruption turned to stone' },
  // spur to the vents
  { id: 'cin_vents', kind: 'spur', w: 3.2, pts: [[38, -34], [52, -30], [66, -30, 8]], name: 'Sulfur Vents', sub: 'The mountain breathes here', grass: [[64, -27, 4.5]], enc: [['growlithe', 38, 41, 30], ['ponyta', 38, 41, 25], ['vulpix', 38, 41, 25], ['koffing', 37, 40, 12], ['rapidash', 42, 44, 5], ['ninetales', 43, 44, 3]] },
  // spur to the southeast point
  { id: 'cin_point', kind: 'spur', w: 3.2, pts: [[40, 46], [52, 50], [60, 48, 7]], name: 'Ember Point', sub: 'Warm black sand and tide pools' },
];

const roads = [
  { path: [[72, 22], [50, 22], [20, 16]], w: 2.6 },
  { disc: [8, 14, 10] },
  { path: [[0, 12], [-16, 8], [-30, 4]], w: 2.4 },
  { path: [[14, 10], [30, 6], [36, 2]], w: 2.2 },
  { path: [[40, 20], [52, 15]], w: 2 },
  { path: [[16, 20], [20, 36], [24, 46], [30, 46]], w: 2.2 },
  { path: [[-2, 18], [-24, 28], [-42, 30]], w: 2.2 }, { path: [[-30, 29], [-44, 44], [-54, 46]], w: 1.4 },
  { path: [[2, 22], [-6, 42]], w: 1.8 },
  { path: [[24, 10], [24, -10], [32, -20], [38, -38], [36, -66], [34, -80]], w: 2.2 },
];
export const townLand = makeLand(TOWN, townCoast);

const B = (id, kind, [x, z], o) => ({ id, kind, x, z, ry: 0, ...o });

export default {
  name: 'Cinnabar Island', sub: 'A town warmed by the sleeping volcano', biome: 'volcano', music: 'town', habitat: 'volcano', spotLook: 'coast',
  theme: 'island', look: { woods: 0.3, rocks: 0, biome: {}, ground: false }, scatter: false, style: 'viridian',
  ground, trails, roads, water: isle.water,
  surf: [{ path: [[34, -84], [34, -120]], w: 14 }, { oval: [86, 22, 16, 18] }],
  surfEnc: [['tentacool', 35, 39, 40], ['tentacruel', 39, 42, 15], ['staryu', 36, 40, 20], ['kingler', 37, 41, 15], ['magikarp', 32, 38, 10]],
  decks: [{ rect: [76, 22, 10, 2.4], y: 0.6, bare: true }, { rect: [34, -92, 2.2, 9], y: 0.5, bare: true }],
  enc: [['tangela', 37, 41, 26], ['growlithe', 38, 41, 22], ['ponyta', 38, 41, 20], ['vulpix', 38, 41, 18], ['raticate', 37, 40, 10], ['rapidash', 42, 43, 4]],
  grass: [[35, -56, 5], [-24, 48, 5]],
  zones: [{ id: 'cinnabar', name: 'Cinnabar Island', sub: 'A town warmed by the sleeping volcano', town: true, at: [8, 14], r: 60 }],
  exits: {
    sea_w: { at: TOWN.east, yaw: W, back: 8, label: 'Surf east to Route 20', bare: true },
    sea_n: { at: TOWN.north, yaw: S, back: 10, label: 'Surf north to Pallet Town', bare: true },
    cin_gym: { gate: 'secretkey', locked: 'The Cinnabar Gym is locked tight. A scorched note on the door reads: "Lost my spare key in the old mansion again. Challengers with grit will find it. —B."' },
  },
  buildings: [
    B('cin_gym', 'gym', TOWN.gym, { w: 18, d: 14, to: 'cin_gym', name: 'Cinnabar Gym', roof: 0xc8402a, style: 'cin_gym' }),
    B('mansion1', 'mansion', TOWN.mansion, { w: 20, d: 14, ry: PI / 2, to: 'mansion1', name: 'Pokémon Mansion', roof: 0x4a3a36, style: 'mansion' }),
    B('cin_lab', 'lab', TOWN.lab, { w: 16, d: 11, to: 'cin_lab', name: 'Cinnabar Lab', roof: 0xd8d0c0, label: 'CINNABAR LAB', style: 'cin_lab' }),
    B('cin_center', 'center', TOWN.center, { to: 'cin_center' }),
    B('cin_mart', 'mart', TOWN.mart, { to: 'cin_mart' }),
    B('cin_h1', 'house', [-10, -8], { w: 9, d: 7, style: 'cin_house', roof: 0xd8683a, name: 'Bathhouse', locked: 'Steam curls under the door. A sign says the baths are fully booked by Slowpoke.' }),
    B('cin_h2', 'house', [10, -8], { w: 9, d: 7, style: 'cin_house', roof: 0xc4532e, name: 'Quiz House', locked: 'A card on the door: "Gone to study for Blaine\'s next quiz. Back never."' }),
    B('cin_h3', 'house', [12, 44], { w: 8, d: 7, ry: PI, style: 'cin_house', roof: 0xe08a3c, name: 'Glassblower', locked: 'The glassblower is out gathering black sand.' }),
  ],
  finds: [
    { id: 'cin_f_vents', at: [70, -33], item: 'firestone', hide: 'rock', biome: 'cave', text: 'The rock is warm. Something glows in a crack beneath it…' },
    { id: 'cin_f_point', at: [63, 50], item: 'rarecandy', hide: 'shell' },
    { id: 'cin_f_ash', at: [-75, 35], item: 'maxrevive', hide: 'stump', biome: 'autumn' },
  ],
  terrain: { margin: 50, hills: 0, roll: 0, step: 1, backdrop: false, shape: townLand.shape, paint: townLand.paint },
  env: { sunDir: [0.62, 0.6, 0.5], sunColor: 0xffe4c2, sunPower: 2.8, ambSky: [0.42, 0.46, 0.62], ambGround: [0.4, 0.33, 0.3], zenith: 0x2a72d0, horizon: 0xf4dcc4, fog: 0xe2cfc4, fogDensity: 0.0015, cloudShadow: 0.25, bloom: 1.15 },
  waterLook: { sea: true, palette: 'tropical' },
  horizon: false,
  ambient: { mood: 'coast', arena: false, shafts: 0 },
};
