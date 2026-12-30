import { shapeSet } from '../../../geo.js';
import { N, S, E, W, solid, round, spotsOf } from './common.js';

// Celadon City, Route 7 to the east and the start of Route 16 to the south-west.
// North row: Department Store, Mansion, Pokémon Center. Middle: the boulevard and Rainbow Plaza.
// South: the pond, the Game Corner and the walled garden around the Gym.

export const ROUTE7 = [[150, -34], [132, -30], [118, -14], [96, -8], [76, -16], [56, -12], [40, -10]];
export const ROUTE16 = [[-50, 36], [-72, 46], [-92, 62], [-104, 84]];

export const AT = {
  // Route 7
  greeter: [118, -20, 2.2],
  t_lass: [104, -4.5, N],
  t_gambler: [84, -18.5, S],
  t_bird: [64, -8.5, N],
  t_biker: [-89, 54.5, 0.9],
  guard: [141, 5.5, -1.8],
  // town
  sign_city: [38, -16, 0.9],
  sign_gym: [-8, 66, S],
  sign_r16: [-70, 39.5, 0.4],
  perfumer: [8, -17, -0.5],
  blooms: [[-16, -71], [99, 31], [-86, 14]],
  shopper: [-52, -24, 0.4],
  stroller: [-30, -4, 1.2],
  gossip: [-5, 29, -0.8],
  lookout: [-28, 26, 0.6],
  angler: [-54, 12, W],
  kid: [-47, 28, -2.4],
  gardener: [-36, 66, 1.2],
  elder: [28, 31, -0.4],
  diner: [15, 27, 0.5],
  cyclist: [-78, 57, -2.8],
  meowth: [-8, -30, 0.3],
  slowpoke: [-64, 29.5, 2.9],
  growlithe: [27, 2, -1],
  pidgeotto: [-26, 4, 0.8],
  fountain: [-20, -4.6],
  coins: [[-70, -24], [33, -24], [-36, 40]],
};

// Landmarks the scenery dresses.
export const MARK = {
  plaza: [-20, -10, 15],
  pond: [-66, 12, 17, 14],
  isle: [-69, 11, 4.5],
  dock: [-52, 12],
  garden: [-20, 58, 22, 15],
  gazebo: [96, 34],
  shrine: [-20, -78],
  orchard: [78, -52],
  overlook: [-114, 44],
  cafe: [16, 26],
  boutique: [-64, 62],
  gate: [44, -10],
};

const buildings = [
  { id: 'cel_store', kind: 'mart', style: 'store', to: 'cel_mart', name: 'Celadon Department Store', x: -64, z: -42, w: 26, d: 16, roof: 0x3a8a78 },
  { id: 'cel_manor', kind: 'house', style: 'manor', to: 'cel_mansion', name: 'Celadon Mansion', x: -20, z: -44, w: 20, d: 13, roof: 0x5a7a9a },
  { id: 'cel_center', kind: 'center', to: 'cel_center', x: 22, z: -38, w: 11, d: 9 },
  { id: 'cel_corner', kind: 'house', style: 'corner', to: 'gamecorner', name: 'Rocket Game Corner', x: -20, z: 16, w: 20, d: 11, roof: 0xc83a50 },
  { id: 'cel_gym', kind: 'gym', style: 'gym', to: 'cel_gym', name: 'Celadon Gym', x: -20, z: 54, w: 18, d: 12, roof: 0x58a860 },
  { id: 'cel_diner', kind: 'house', style: 'diner', name: 'Café Céladon', x: 16, z: 16, w: 13, d: 10, roof: 0xd88a50, locked: 'A card in the window reads: "Fully booked until spring. Walk-ins may admire the pastries from outside."' },
  { id: 'cel_hotel', kind: 'house', style: 'hotel', name: 'Hotel Verdure', x: 20, z: 52, w: 16, d: 11, roof: 0x8a6aa8, locked: 'The lobby is closed while the staff polish the chandeliers. Again.' },
  { id: 'cel_villa1', kind: 'house', style: 'villa', name: 'Townhouse', x: -96, z: -22, ry: E, w: 11, d: 9, roof: 0x6a9a80, locked: 'Nobody answers. A Meowth watches you from the upstairs window.' },
  { id: 'cel_villa2', kind: 'house', style: 'villa', name: 'Townhouse', x: 10, z: -60, w: 11, d: 9, roof: 0xc87a6a, locked: 'A note on the door: "Gone to the Department Store. Back when the sales end."' },
  { id: 'cel_villa3', kind: 'house', style: 'villa', name: 'Townhouse', x: 42, z: 14, ry: W, w: 11, d: 9, roof: 0x5a8ab0, locked: 'Piano practice drifts through the door. The same four bars, over and over.' },
  { id: 'cel_villa4', kind: 'house', style: 'villa', name: 'Townhouse', x: -96, z: -6, ry: E, w: 11, d: 9, roof: 0xb88a50, locked: 'The brass knocker is shaped like a Slowpoke. You decide not to wake it.' },
  { id: 'cel_villa5', kind: 'house', style: 'villa', name: 'Townhouse', x: 32, z: -58, w: 11, d: 9, roof: 0x7a6a9a, locked: 'Someone inside calls out, "No more salesmen today, thank you!"' },
  { id: 'cel_boutique', kind: 'house', style: 'boutique', name: 'Petal & Thread', x: -64, z: 62, ry: N, w: 12, d: 9, roof: 0xd87a90, locked: 'The boutique is closed for a private fitting. Silk kimonos shimmer behind the glass.' },
];

const roads = [
  { path: [[44, -10], [-4, -10]], w: 3.6, sharp: true },
  { path: [[-36, -10], [-86, -10]], w: 3.2, sharp: true },
  { disc: [-20, -10, 14] },
  { path: [[-86, -28], [32, -28]], w: 2.6, sharp: true },
  { path: [[-42, -28], [-42, 32]], w: 2.6, sharp: true },
  { path: [[0, -28], [0, 32]], w: 2.6, sharp: true },
  { path: [[-20, -37], [-20, -22]], w: 3, sharp: true },
  { path: [[22, -33], [22, -10]], w: 2.2, sharp: true },
  { path: [[-64, -33], [-64, -10]], w: 3.6, sharp: true },
  { path: [[-46, 32], [32, 32]], w: 3, sharp: true },
  { path: [[-20, 22], [-20, 32]], w: 3, sharp: true },
  { path: [[32, -10], [32, 32]], w: 2.2, sharp: true },
  { path: [[6, 32], [6, 68], [-46, 68], [-46, 34]], w: 2, sharp: true },
  { path: [[-20, 61], [-20, 68]], w: 2.4, sharp: true },
  { path: [[20, 58], [20, 68], [6, 68]], w: 1.8, sharp: true },
  { path: [[-86, -28], [-86, -4]], w: 2.2, sharp: true },
  { path: [[0, -52], [0, -28]], w: 1.8, sharp: true },
  { path: [[0, -52], [32, -52]], w: 1.8, sharp: true },
  { path: [[-46, 52], [-64, 52], [-64, 57]], w: 1.8, sharp: true },
];
const paved = shapeSet(roads);
const WATER = [{ oval: MARK.pond }, { disc: MARK.isle, cut: true }];
const shore = shapeSet(WATER, 40);
// The builder carves the wider surf area too; restore the true shoreline.
function shoreline(x, z, h) {
  if (Math.abs(x + 66) > 38 || Math.abs(z - 12) > 34) return h;
  const wd = shore.d(x, z, 40);
  if (wd < 0) return -0.4 - Math.min(2.6, -wd * 0.35 + 0.6);
  return wd < 14 ? -0.4 + 0.4 * smooth(0, 6, wd) : h;
}
const smooth = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

const enc7 = [['growlithe', 21, 24, 4], ['meowth', 20, 23, 4], ['vulpix', 21, 24, 3], ['pidgeotto', 21, 24, 4], ['gloom', 21, 23, 2], ['weepinbell', 21, 23, 2], ['primeape', 25, 26, 0.6]];
const enc16 = [['raticate', 22, 25, 4], ['fearow', 22, 25, 4], ['grimer', 22, 24, 2], ['koffing', 22, 24, 2], ['farfetchd', 24, 26, 0.8]];

export default {
  sub: 'The city of rainbow dreams', biome: 'meadow', theme: 'city', style: 'viridian', music: 'city',
  look: { trees: ['tree', 'tree', 'tree', 'blossom', 'birch', 'tree', 'ginkgo'], woods: 0.8, hills: 9 },
  env: { sunDir: [0.55, 0.75, 0.45], sunColor: 0xfff0d8, sunPower: 2.7 },
  terrain: {
    hills: 9, roll: 0.35, margin: 60, depth: 2.6,
    flats: [[-20, -10, 16, 0], [-20, 58, 22, 0], [-20, -30, 8, 0], [96, 34, 8, 0], [-20, -74, 8, 0]],
    shape: shoreline,
    paint(x, z, o, e) {
      const wd = shore.d(x, z, 40);
      const p = smooth(0.5, -0.5, paved.d(x, z, 2));
      if (p > 0) { o.pave = Math.max(o.pave, p); o.grass *= 1 - p; o.path *= 1 - p; }
      // a trimmed lawn edge around the pond instead of a beach
      if (wd < 12) { o.sand = 0.5 * smooth(1.5, 0, wd); o.rock = 0; o.grass = (1 - Math.max(o.pave, o.path)) * smooth(0.3, 1.5, wd); }
    },
  },
  ground: [
    { rect: [-24, -22, 66, 44, 0, 12] },
    { rect: [-24, 30, 64, 46, 0, 12] },
    { rect: [-60, 10, 32, 26, 0, 10] },
    { rect: [18, -50, 24, 18, 0, 8] },
    { path: ROUTE7, w: 9 },
    { disc: [128, -6, 10] },
    { path: [[118, -14], [130, -4], [146, 4]], w: 6 },
    { path: ROUTE16, w: 8 },
  ],
  water: WATER,
  surf: [{ oval: [-66, 12, 20, 17] }, { disc: [-69, 11, 2], cut: true }],
  surfEnc: [['slowpoke', 24, 28, 4], ['grimer', 24, 28, 4], ['psyduck', 24, 28, 3], ['magikarp', 22, 26, 3], ['muk', 32, 34, 0.5]],
  surfBiome: 'river',
  decks: [{ rect: [-52, 12, 5, 1.6], y: 0.1 }],
  roads: [{ path: ROUTE7, w: 2.6 }, { path: [[118, -14], [130, -4], [148, 4]], w: 2.4 }, { path: ROUTE16, w: 3 }, { path: [[-46, 32], [-50, 36]], w: 3 }],
  paving: roads,
  zones: [
    { id: 'celadon', name: 'Celadon City', sub: 'The city of rainbow dreams', town: true, ground: [{ rect: [-24, 4, 66, 72] }], music: 'city', biome: 'meadow' },
    { id: 'cel_route7', name: 'Route 7', sub: 'The leafy way west', path: [...ROUTE7.slice(0, 6)], w: 14, enc: enc7, music: 'route', biome: 'meadow', grass: [[108, -16, 6], [90, -4, 6], [70, -20, 5.5]] },
    { id: 'cel_route16', name: 'Route 16', sub: 'Gateway to Cycling Road', path: ROUTE16.slice(2), w: 6, enc: enc16, music: 'route', biome: 'meadow', grass: [[-97, 72, 5.5]] },
  ],
  exits: {
    route7: { at: [153, -34.5], yaw: -1.35, label: 'Go to Route 5' },
    saffron_w: { at: [148, 4.5], yaw: -2.03, label: 'Enter Saffron City', locked: 'Guard|Sorry, the road to Saffron is closed. Ugh, I am so thirsty… What I wouldn\'t give for a cup of tea.' },
    route16: { at: [-105.5, 86.5], yaw: 2.64, label: 'Go to Cycling Road' },
  },
  buildings,
  trails: [
    { id: 'cel_gazebo', kind: 'loop', w: 3.4, name: 'Linden Walk', sub: 'A quiet turn around the gazebo', pts: [[112, -6], [112, 14], [104, 30], [96, 34, 9], [82, 30], [72, 14], [70, -8]], goal: [96, 34], grass: [[112, 14, 4.5], [73, 12, 4.5]], enc: enc7 },
    { id: 'cel_orchard', kind: 'spur', w: 3.2, name: 'Old Orchard', sub: 'Rows of forgotten fruit trees', pts: [[78, -22], [74, -36], [78, -52, 10]], grass: [[75, -36, 4]], enc: [['vulpix', 22, 25, 4], ['growlithe', 22, 25, 4], ['exeggcute', 22, 25, 3], ['tangela', 24, 26, 1.5]] },
    { id: 'cel_overlook', kind: 'spur', w: 3, name: 'Riders\' Rest', sub: 'Last stop before the long downhill', pts: [[-94, 62], [-106, 54], [-114, 44, 8]] },
    { id: 'cel_shrine', kind: 'hidden', w: 2.4, name: 'Moonlit Tea Garden', sub: 'The mansion\'s best-kept secret', pts: [[-36, -62], [-34, -70], [-20, -74, 8]], goal: [-20, -74] },
  ],
  places: [
    { id: 'cel_plaza', at: [-20, -10], r: 13, name: 'Rainbow Plaza', sub: 'Where the fountains sing' },
    { id: 'cel_pond', at: [-52, 12], r: 6, name: 'Lily Pond', sub: 'Mind the Slowpoke' },
    { id: 'cel_garden', at: [-20, 66], r: 8, name: 'Erika\'s Garden', sub: 'Petals on every breeze' },
  ],
  finds: [
    { id: 'cel_f_orchard', at: [80, -58], item: 'leafstone', hide: 'tree', text: 'You shake the oldest tree in the orchard. Something green tumbles down…' },
    { id: 'cel_f_gazebo', at: [100, 39], item: 'hyperpotion', n: 2, hide: 'flowers' },
    { id: 'cel_f_isle', at: [-69, 11], item: 'rarecandy', n: 2, hide: 'stump', text: 'You reach into the stump on the little island…' },
    { id: 'cel_f_shrine', at: [-25, -74], item: 'tm_swordsdance', hide: 'rock', text: 'Behind the mossy garden stone lies a lacquered box…' },
    { id: 'cel_f_rest', at: [-117, 41], item: 'nugget', hide: 'crate' },
    { id: 'cel_f_garden', at: [-36, 50], item: 'revive', n: 2, hide: 'bush' },
    { id: 'cel_f_store', at: [-66, -57], item: 'ether', hide: 'barrel', text: 'A delivery barrel behind the Department Store. Inside…' },
  ],
  folk: [
    { id: 'cel_farf', at: [74, -54], yaw: 0.4, wild: ['farfetchd', 26], text: 'A Farfetch\'d is guarding the fallen apples with its leek.', after: 'The orchard falls quiet again.' },
  ],
  solids: [
    round('fountain', -20, -10, 5.2),
    round('fountain_s', -75, -19, 2.4),
    round('fountain_s', 11, -1, 2.4),
    // hedges around the gym garden, open at the south-east and south-west corners
    solid('hedge', -42, 43, 2, 44.4),
    solid('hedge', -42, 44.4, -40.6, 64),
    solid('hedge', 0.6, 44.4, 2, 64),
    solid('hedge', -42, 72, 2, 73.4),
    solid('stall', 6, -21, 10, -19),
    round('cafe_table', 11, 25.5, 0.9), round('cafe_table', 21, 25.5, 0.9),
  ],
  keep: spotsOf(AT, 2.5),
};
