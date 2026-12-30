import { N, S, E, W, PI, toward, archipelago, shore, smooth, lerp, fbm, noise, shapeSet } from '../util.js';

// Cinnabar Island: a town on the southern flank of a smouldering volcano.

export const TOWN = {
  volcano: [-32, -74, 66, 58],          // [x, z, base radius, height]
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
  lava: [[[-42, -68], [-54, -58], [-62, -46], [-78, -46], [-92, -54]], [[-22, -80], [-10, -88], [-2, -102], [0, -118]]],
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
const lavaSet = shapeSet(TOWN.lava.map((p) => ({ path: p, w: 2 })), 20);

function volcano(x, z) {
  const [cx, cz, r, h] = TOWN.volcano, d = Math.hypot(x - cx, z - cz) / r;
  if (d >= 1.05) return 0;
  const a = Math.atan2(z - cz, x - cx), gully = Math.sin(a * 9 + fbm(x * 0.05, z * 0.05) * 4) * 0.5 + 0.5;
  const rim = 0.2;
  let y = d > rim ? h * Math.pow(Math.max(0, 1 - (d - rim) / (1.05 - rim)), 1.7) : h - (rim - d) * 70;
  y *= 0.92 + 0.12 * gully * smooth(0.2, 0.6, d);
  return y + (fbm(x * 0.08, z * 0.08) - 0.5) * 5 * smooth(1, 0.5, d);
}

const B = (id, kind, [x, z], o) => ({ id, kind, x, z, ry: 0, ...o });

export default {
  name: 'Cinnabar Island', sub: 'A town warmed by the sleeping volcano', biome: 'volcano', music: 'town', habitat: 'volcano', spotLook: 'coast',
  theme: 'island', look: { woods: 0.3, rocks: 0, biome: { rocky: 0.5 } }, scatter: false, style: 'pewter',
  ground, trails, roads, water: isle.water,
  surf: [{ path: [[34, -84], [34, -120]], w: 14 }, { oval: [86, 22, 16, 18] }],
  surfEnc: [['tentacool', 35, 39, 40], ['tentacruel', 39, 42, 15], ['staryu', 36, 40, 20], ['kingler', 37, 41, 15], ['magikarp', 32, 38, 10]],
  decks: [{ rect: [76, 22, 10, 2.4], y: 0.6 }, { rect: [34, -92, 2.2, 9], y: 0.5 }],
  enc: [['tangela', 37, 41, 26], ['growlithe', 38, 41, 22], ['ponyta', 38, 41, 20], ['vulpix', 38, 41, 18], ['raticate', 37, 40, 10], ['rapidash', 42, 43, 4]],
  grass: [[35, -56, 5], [-24, 48, 5]],
  zones: [{ id: 'cinnabar', name: 'Cinnabar Island', sub: 'A town warmed by the sleeping volcano', town: true, at: [8, 14], r: 60 }],
  exits: {
    sea_w: { at: TOWN.east, yaw: W, back: 8, label: 'Surf east to Route 20' },
    sea_n: { at: TOWN.north, yaw: S, back: 10, label: 'Surf north to Pallet Town' },
    cin_gym: { gate: 'secretkey', locked: 'The Cinnabar Gym is locked tight. A scorched note on the door reads: "Lost my spare key in the old mansion again. Challengers with grit will find it. —B."' },
  },
  buildings: [
    B('cin_gym', 'gym', TOWN.gym, { w: 18, d: 14, to: 'cin_gym', name: 'Cinnabar Gym', roof: 0xc8402a, style: 'cin_gym' }),
    B('mansion1', 'mansion', TOWN.mansion, { w: 20, d: 14, ry: PI / 2, to: 'mansion1', name: 'Pokémon Mansion', roof: 0x4a3a36, style: 'mansion' }),
    B('cin_lab', 'lab', TOWN.lab, { w: 16, d: 11, to: 'cin_lab', name: 'Cinnabar Lab', roof: 0xd8d0c0, label: 'CINNABAR LAB', style: 'cin_lab' }),
    B('cin_center', 'center', TOWN.center, { to: 'cin_center' }),
    B('cin_mart', 'mart', TOWN.mart, { to: 'cin_mart' }),
    B('cin_h1', 'house', [-10, -8], { w: 9, d: 7, style: 'cin_house', roof: 0xd8683a, name: 'Bathhouse', locked: 'Steam curls under the door. A sign says the baths are fully booked by Slowpoke.' }),
    B('cin_h2', 'house', [10, -8], { w: 9, d: 7, style: 'cin_house', roof: 0x3a8a9a, name: 'Quiz House', locked: 'A card on the door: "Gone to study for Blaine\'s next quiz. Back never."' }),
    B('cin_h3', 'house', [12, 44], { w: 8, d: 7, ry: PI, style: 'cin_house', roof: 0xe0a040, name: 'Glassblower', locked: 'The glassblower is out gathering black sand.' }),
  ],
  finds: [
    { id: 'cin_f_vents', at: [70, -33], item: 'firestone', hide: 'rock', biome: 'cave', text: 'The rock is warm. Something glows in a crack beneath it…' },
    { id: 'cin_f_point', at: [63, 50], item: 'rarecandy', hide: 'shell' },
    { id: 'cin_f_ash', at: [-75, 35], item: 'maxrevive', hide: 'stump', biome: 'autumn' },
  ],
  terrain: {
    margin: 50, hills: 0, roll: 0, step: 1,
    shape(x, z, h, e) {
      const c = isle.coast(x, z);
      let y = shore(c, 1.0, 10, 7);
      if (c < 0) {
        const inland = smooth(4, 16, -c);
        y += (fbm(x * 0.05, z * 0.05) - 0.5) * 0.7 * inland * smooth(8, 20, Math.hypot(x - 8, z - 14));
        const v = volcano(x, z);
        const rise = smooth(1, 16, e) * (2.5 + fbm(x * 0.06, z * 0.06) * 4) * inland;
        y += Math.max(rise, v * smooth(0, 30, e)) * smooth(0, 10, -c);
        const l = lavaSet.d(x, z, 6); if (l < 4) y = Math.max(Math.min(y, 0.2), y - 1.5 * smooth(4, -1, l) * smooth(2, 8, e));
      }
      return y;
    },
    paint(x, z, o, e) {
      const c = isle.coast(x, z), n = noise(x * 0.2, z * 0.2) - 0.5, [cx, cz, r] = TOWN.volcano;
      const v = Math.hypot(x - cx, z - cz) / r + n * 0.15;
      const ash = smooth(1.3, 0.9, v);
      o.rock = Math.max(ash * 0.85, smooth(6, 16, e) * 0.5);
      o.rocky = Math.max(0.3, ash);
      o.autumn = 0.5 * smooth(0.9, 1.3, v) * smooth(1.8, 1.4, v);
      o.sand = smooth(-8, -3, c + n * 2) * (1 - ash * 0.7);
      o.pave = smooth(1, -1, Math.hypot(x - 8, z - 14) - 10 + n);
      o.grass = (1 - smooth(0.15, 0.6, Math.max(o.path, o.sand, o.rock, o.pave))) * (c < -1 ? 1 : 0);
      if (o.tall > 0) { o.rock *= 1 - o.tall; o.sand *= 1 - o.tall; }
    },
  },
  env: { sunColor: 0xffe2c0, fog: 0xd8c8c0, horizon: 0xf0d8c8, fogDensity: 0.0018 },
  waterLook: { sea: true, palette: 'tropical' },
  horizon: false,
  ambient: { mood: 'coast', arena: false, shafts: 0 },
};
