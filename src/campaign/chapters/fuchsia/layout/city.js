import { N, S, E, W, look, or } from '../common.js';
import { shape, paint } from '../scene/city/ground.js';

// Fuchsia City: a walled garden town of animal pens, with the Safari Zone gate to the north
// and a beach opening onto the southern sea.

// inner face of the city wall
const WALL = { x0: -62, x1: 62, z0: -46, z1: 40 };
const GATES = { n: [0, -46], s: [0, 40], e: [62, 0], w: [-62, 0] };
const GATE_W = 4.5;

// animal pens: [id, x, z, hw, hd, species, kind]. Visitors view them from the south fence.
const PENS = [
  { id: 'kangaskhan', x: -36, z: -14, hw: 8, hd: 6, mon: 'kangaskhan', kind: 'meadow' },
  { id: 'slowpoke', x: 34, z: -14, hw: 8, hd: 6, mon: 'slowpoke', kind: 'pond' },
  { id: 'voltorb', x: 24, z: 20, hw: 6, hd: 5, mon: 'voltorb', kind: 'yard' },
  { id: 'chansey', x: 14, z: -26, hw: 5, hd: 4.5, mon: or('chansey', 'exeggcute'), kind: 'grove' },
];
const pen = (id) => PENS.find((p) => p.id === id);
// residents stand near the front fence so visitors can greet them
const front = (id, dx = 0) => { const p = pen(id); return [p.x + dx, p.z + p.hd - 1.3, 0]; };
const plaque = (id) => { const p = pen(id); return [p.x - p.hw + 1.5, p.z + p.hd + 0.9]; };

const at = {
  kangaskhan: front('kangaskhan', 1), slowpoke: front('slowpoke', 1.5), voltorb: front('voltorb', 1), chansey: front('chansey', 0.5),
  plaque_kangaskhan: plaque('kangaskhan'), plaque_slowpoke: plaque('slowpoke'), plaque_voltorb: plaque('voltorb'), plaque_chansey: plaque('chansey'),
  keeper: look(24, -5, 18, 0),
  lost: look(-44, 66, -30, 60),
  signE: [54, -6, 1.2], signW: [-54, -6, -1.2], signCity: [-7, 11, 0.3],
  ranger: look(6.5, -40, 0, -36),
  kid: look(-30, -5, -35, -9),
  elder: look(-12, -5, -6, 0),
  ninja: look(-24, 26, -30, 30),
  gossip: look(12, 6, 6, 2),
  angler: look(48, 23, 44, 28),
  swimmer: look(22, 62, 10, 58),
  beachkid: look(-18, 60, -10, 64),
  lifeguard: look(7, 66, 0, 60),
};

const shore = (x) => 76;

export default {
  name: 'Fuchsia City', sub: 'Pink walls and wild neighbors', biome: 'meadow', music: 'city', habitat: 'meadow', theme: 'city', style: 'cerulean', spotLook: 'meadow',
  look: {
    hills: 12, woods: 0.75, trees: ['blossom', 'tree', 'blossom', 'tree', 'cypress', 'birch'], biome: {}, roadside: false,
    dress: { shore: ['palm', 'palm', 'tree'], hedge: 0, lily: 0, reeds: 0, sand: ['dunegrass', 'shells'], crags: 0.3 },
  },
  env: { sunDir: [0.68, 0.62, 0.4], sunColor: 0xfff2e4, sunPower: 2.8, ambSky: [0.42, 0.5, 0.68], ambGround: [0.37, 0.34, 0.35], zenith: 0x1a74dc, horizon: 0xd0e8f6, fog: 0xbcdcf0, fogDensity: 0.0014, cloudShadow: 0.28 },
  horizon: { openSouth: true, snow: 0.4 },
  waterLook: { palette: 'tropical', waves: 0.9, foam: 1.2 },
  ambient: { density: 1.2, shafts: 0.3 },
  scatter: 0.9,
  terrain: { roll: 0.25, margin: 60, flats: [[0, -3, 70, 0]], shape, paint },
  ground: [
    { rect: [0, -3, 62, 43, 0, 6] },
    { rect: [0, -50, GATE_W, 10] },
    { rect: [0, 44, GATE_W, 8] },
    { rect: [68, 0, GATE_W + 6, GATE_W] },
    { rect: [-68, 0, GATE_W + 6, GATE_W] },
    { rect: [0, 62, 58, 13, 0, 8] },
    ...PENS.map((p) => ({ rect: [p.x, p.z, p.hw, p.hd, 0, 1], cut: true })),
  ],
  water: [{ rect: [0, 200, 260, 124] }],
  surf: [{ rect: [0, 92, 50, 22, 0, 6] }],
  surfEnc: [['tentacool', 28, 32, 50], ['kingler', 30, 33, 20], ['staryu', 29, 32, 15], ['tentacruel', 33, 35, 10], ['magikarp', 28, 30, 5]],
  surfBiome: 'sea',
  roads: [
    { path: [[-80, 0], [80, 0]], w: 3 },
    { path: [[0, -60], [0, 52]], w: 3 },
    { disc: [0, 0, 10] },
    { path: [[-14, -18], [-14, 0]], w: 1.6 },
    { path: [[14, -8], [14, 0]], w: 1.6 },
    { path: [[-30, 22], [-30, 30], [-4, 30]], w: 2 },
    { path: [[40, -30], [48, -24], [50, 0]], w: 1.8 },
    { path: [[24, 29], [44, 29], [44, 21]], w: 1.4 }, { path: [[4, 30], [24, 29]], w: 1.4 },
  ],
  exits: {
    route15: { at: [76, 0], yaw: W, back: 4, label: 'Go to Route 15' },
    route18: { at: [-76, 0], yaw: E, back: 4, label: 'Go to Route 18' },
    safari: { at: [0, -58], yaw: S, back: 4, label: 'Enter the Safari Zone' },
    sea_e: { at: [0, 73], yaw: N, back: 4, r: 2.6, label: 'Surf toward Route 19', locked: 'The southern sea rolls away toward the Seafoam Islands and Cinnabar. You would need Surf to cross it.' },
  },
  buildings: [
    { id: 'fuch_center', kind: 'center', to: 'fuch_center', x: -14, z: -24 },
    { id: 'fuch_mart', kind: 'mart', to: 'fuch_mart', x: 14, z: -12 },
    { id: 'fuch_gym', kind: 'gym', style: 'ninjagym', to: 'fuch_gym', x: -30, z: 16, w: 16, d: 12, roof: 0x6a3a78, name: 'Fuchsia Gym' },
    { id: 'warden_house', kind: 'house', style: 'warden', to: 'warden_house', x: 40, z: -36, w: 12, d: 9, roof: 0x8a6a3a, name: "Warden's House" },
    { id: 'fuch_angler', kind: 'house', style: 'angler', x: 44, z: 16, w: 8, d: 7, roof: 0x3a8aa8, name: "Angler's House" },
    { id: 'fuch_home1', kind: 'house', style: 'pinkhouse', x: -46, z: -36, w: 9, d: 7, roof: 0xc8507a, name: 'House', locked: 'A note on the door: "Gone to the Safari Zone. Back when I catch something impressive. Pack extra sandwiches."' },
    { id: 'fuch_home3', kind: 'house', style: 'pinkhouse', x: -52, z: 16, ry: E, w: 8, d: 7, roof: 0xc8608a, name: 'House', locked: 'Through the window you see a very serious game of cards between a grandmother and a Slowpoke.' },
    { id: 'fuch_home4', kind: 'house', style: 'pinkhouse', x: -26, z: -38, w: 8, d: 6, roof: 0xa84a88, name: 'House', locked: 'Locked. A paper star is pinned to the door. Best not to pry.' },
    { id: 'fuch_home2', kind: 'house', style: 'pinkhouse', x: -13, z: 18, ry: E, w: 8, d: 7, roof: 0xb04a80, name: 'House', locked: 'Someone inside is practicing bird calls. They are getting worse.' },
  ],
  zones: [
    { id: 'fuchsia', name: 'Fuchsia City', sub: 'Pink walls and wild neighbors', town: true, ground: [{ rect: [0, -6, 80, 52] }] },
    { id: 'fuch_beach', name: 'Fuchsia Beach', sub: 'Route 19 lies across the waves', town: true, center: 'fuch_center', music: 'city', ground: [{ rect: [0, 80, 70, 32] }] },
  ],
  finds: [
    { id: 'fuch_f_wall', at: [-55, 33], item: 'maxrevive', hide: 'flowers' },
    { id: 'fuch_f_beach', at: [50, 66], item: 'waterstone', hide: 'mound', biome: 'coast' },
  ],
  at,
  plan: { WALL, GATES, GATE_W, PENS, plaza: [0, 0, 10], shore },
  solids: [[0, 0, 2.6]],
};
