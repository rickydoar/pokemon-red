import { at, E, N, PI } from './util.js';

// Lavender Town. The tower rises on the north side over a quiet square.
// Rock Tunnel opens in the north-west hills, Route 8 leaves west for Saffron and Route 12 leaves south.

const mouth = [-54, -16];
const mouthYaw = Math.atan2(1, -0.12);

export const TOWN = {
  mouth, mouthYaw,
  west: [-74, 26], south: [4, 76],
  tower: { x: 12, z: -46, w: 18, d: 18 },
  square: [0, 8, 14],
  // memorial fountain in the middle of the square [x, z, r], cut out of the floor
  memorial: [0, 8, 3],
  pond: [46, 30, 11, 8],
  graveyard: [48, -22],
  grove: [-40, 54],
  // three memorial lanterns for the side quest; each stands just off the end of a path
  lanterns: [[52, -30], [-42, 59], [62, 30]],
  roads: {
    north: [[-56, -16], [-36, -18], [-18, -12], [-6, 0]],
    tower: [[2, -2], [10, -16], [12, -34]],
    west: [[-10, 12], [-36, 22], [-76, 26]],
    south: [[2, 18], [4, 44], [4, 78]],
    east: [[10, 8], [30, 6], [42, -6], [48, -20], [51, -27]],
    pond: [[28, 6], [30, 24], [38, 42], [56, 43], [61, 33]],
    lane: [[-30, 20], [-38, 38], [-41, 55]],
  },
  spots: {
    greeter: at(-38, -14, -46, -17),
    sign: [-36, -22.5],
    keeper: at(6, 13, 10, 18),
    girl: at(6, -24, 11, -22),
    mourner: at(43, -20, 48, -26),
    channeler: at(18, -30, 12, -28),
    guard: at(-64, 21.5, -60, 25),
    fisher: at(40, 40.5, 44, 32),
    kid: at(-12, 24, -4, 20),
    rater: at(9, 53, 4, 50),
    sign12: [9, 64],
    goal: [-34, -18],
  },
};

const R = TOWN.roads;
export default {
  name: 'Lavender Town', sub: 'Where old friends are remembered', theme: 'dusk', biome: 'autumn', habitat: 'meadow', music: 'lavender',
  style: 'pewter', spotLook: 'forest', spawn: [mouth[0] + Math.sin(mouthYaw) * 5, mouth[1] + Math.cos(mouthYaw) * 5, mouthYaw],
  zones: [{ id: 'lavender', name: 'Lavender Town', sub: 'Where old friends are remembered', town: true, at: [0, 0], r: 90 }],
  ground: [
    { oval: [0, 10, 36, 30] },
    { oval: [8, -16, 20, 14] },
    { rect: [12, -32, 15, 5] },
    { path: R.north, w: 7 },
    { path: R.west, w: 6 },
    { path: R.south, w: 7 },
    { path: R.east, w: 6 },
    { oval: [48, -22, 13, 13] },
    { oval: [46, 30, 22, 19] },
    { path: R.pond, w: 5 },
    { path: R.lane, w: 5 },
    { disc: [-40, 54, 9] },
    { path: [[3, 38], [-12, 38]], w: 5 },
    { path: [[4, 50], [14, 50]], w: 4 },
    { path: [[4, 60], [-6, 60]], w: 4 },
    { path: [[-50, 24], [-49.5, 18]], w: 4 },
    { disc: TOWN.memorial, cut: true },
  ],
  roads: [
    ...Object.values(R).map((p) => ({ path: p, w: 2 })),
    { path: R.tower, w: 3 },
    { path: [[3, 38], [-12, 38]], w: 1.5 },
    { disc: [0, 8, 12] },
    { rect: [12, -32, 8, 4] },
  ],
  water: [{ oval: TOWN.pond }],
  exits: {
    tunnel_s: { at: mouth, yaw: mouthYaw, back: 5, label: 'Enter Rock Tunnel' },
    saffron_e: { at: TOWN.west, yaw: E, back: 5, label: 'Travel to Saffron City', locked: 'Guard|The road to Saffron is closed, I\'m afraid. My throat is parched, so please don\'t make me explain twice.' },
    route12: { at: TOWN.south, yaw: N, back: 5, label: 'Travel to Route 12' },
  },
  buildings: [
    { id: 'lav_tower', kind: 'tower', style: 'tower', ...TOWN.tower, ry: 0, roof: 0x5a4a7a, to: 'tower1', name: 'Pokémon Tower' },
    { id: 'lav_center_b', kind: 'center', x: -25, z: 3, ry: 1.25, to: 'lav_center' },
    { id: 'lav_mart_b', kind: 'mart', x: 26, z: -10, ry: -0.5, to: 'lav_mart' },
    { id: 'lav_fuji_b', kind: 'house', style: 'fuji', x: -18, z: 38, ry: PI / 2, w: 12, d: 9, roof: 0x7a5a9a, to: 'fuji_house', name: "Mr. Fuji's House" },
    { id: 'lav_house1', kind: 'house', style: 'cottage', x: 19, z: 50, ry: -PI / 2, roof: 0x5c5478, name: "Name Rater's House", locked: 'A note on the door: "Out looking for better names. Back Tuesday. Or a day with a nicer name."' },
    { id: 'lav_house2', kind: 'house', style: 'cottage', x: -50, z: 13, ry: 0.1, roof: 0x6a5a80, name: 'Quiet House', locked: 'Soft music drifts through the shutters. It feels wrong to knock.' },
    { id: 'lav_house3', kind: 'house', style: 'cottage', x: -11, z: 60, ry: PI / 2, roof: 0x54486c, name: 'Old House', locked: 'Dried lavender hangs on the door. Nobody answers.' },
  ],
  finds: [
    { id: 'lav_town_grave', at: [40, -28], item: 'fullheal', n: 3, hide: 'flowers' },
    { id: 'lav_town_pond', at: [50, 46], item: 'nugget', hide: 'stump' },
  ],
};
