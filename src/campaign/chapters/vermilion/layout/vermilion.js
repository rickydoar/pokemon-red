import { N, S, E, W, at, beside, box } from './util.js';

// Vermilion City, its harbor and Route 11.

export const SHORE = 30; // the quay ends and the harbor begins
export const QUAY = { x0: -44, x1: 44, z0: 18, z1: SHORE };
export const PIER = { x: 6, z0: 26, z1: 52, hw: 4 };
/** The liner moored along the end of the pier, bow toward +X. */
export const SHIP = { x: 4, z: 63, len: 84, beam: 16 };
export const PLAZA = [-8, -14, 13];
/** Walled yard of the gym, open only through the gap at AT.tree. */
export const YARD = { x0: -84, z0: -30, x1: -56, z1: 8 };
export const SITE = { x: 21, z: -34, hw: 8, hd: 6 }; // construction lot
export const LIGHTHOUSE = [-84, 30];
export const R11 = [[30, -12], [52, -16], [72, -8], [94, -14], [116, -10], [132, -12]];

/** Walkable ground of the town itself. */
export const TOWN = [
  { rect: [-8, -14, 30, 32, 0, 12] },
  { rect: [-30, -6, 14, 26, 0, 8] },
  { rect: [14, -24, 18, 22, 0, 8] },
  { rect: [0, 20, 44, 10, 0, 3] },
  box(QUAY.x0, 22, QUAY.x1, QUAY.z1),
];

export const AT = {
  tree: [-50, 0],
  // people
  greeter: at(-3, -52, -8, -56),
  sailor: at(9, 44, 5, 40),
  dockhand: at(-12, 25, -8, 20),
  guru: at(-32, 39.5, -32, 34),
  kid: at(2, -8, -6, -12),
  lady: at(-18, -20, -10, -14),
  machop: at(21, -33, 13, -30),
  builder: at(12, -30, 4, -30),
  gymFan: at(-41, 5, -46, 0),
  officer: at(34, -19, 30, -12),
  lostOwner: at(24, 23, 20, 18),
  lostMon: at(106, 19, 100, 14),
  // trainers on Route 11
  t1: beside(R11, 0.36, -3.6),
  t2: beside(R11, 0.6, 3.6),
  t3: beside(R11, 0.82, -3.6),
  t4: at(84, -40, 80, -34),
  // signs
  sCity: [-14, -56], sGym: [-42, -5], s11: [40, -9], sPier: [0, 26], sDig: [124, -18],
};

export default {
  name: 'Vermilion City', sub: 'The port of exquisite sunsets', biome: 'meadow', music: 'city', theme: 'coast', style: 'cerulean', spotLook: 'coast',
  horizon: { openSouth: true },
  spawn: [-8, -70, S],
  ground: [
    { path: [[-8, -72], [-8, -40]], w: 7 },
    ...TOWN,
    // gym yard and the one narrow way in
    { path: [[-40, 0], [-60, 0]], w: 2, sharp: true },
    { rect: [-70, -11, 14, 19, 0, 4] },
    // pier (the deck makes it walkable over water)
    box(PIER.x - PIER.hw, PIER.z0, PIER.x + PIER.hw, PIER.z1),
    box(-34, 28, -30, 42),
    // Route 11
    { path: R11, w: 10 },
    { oval: [84, -12, 26, 15] },
  ],
  water: [
    box(-400, SHORE, 500, 500),
    { oval: [104, 40, 50, 18] },
    { oval: [170, 40, 40, 30] },
    { oval: [-120, 20, 28, 40] },
    { rect: [-82, 30, 10, 10, 0, 8], cut: true },
  ],
  decks: [
    { ...box(PIER.x - PIER.hw, PIER.z0, PIER.x + PIER.hw, PIER.z1), y: 0.3 },
    { ...box(-34, 28, -30, 42), y: 0.3 },
  ],
  roads: [
    { path: [[-8, -76], [-8, -20]], w: 3 },
    { path: [[0, -14], ...R11], w: 2.6 },
    { path: [[-36, 0], [-62, 0], [-70, -8]], w: 1.6 },
  ],
  exits: {
    route6: { at: [-8, -74], yaw: S, label: 'Return to Route 6' },
    harbor: { at: [6, 50.5], yaw: N, r: 2, label: 'Board the S.S. Anne' },
    dig_e: { at: [136, -12], yaw: W, label: "Enter Diglett's Cave" },
  },
  buildings: [
    { id: 'verm_center', kind: 'center', x: -25, z: -42, ry: 0.3, to: 'verm_center' },
    { id: 'verm_mart', kind: 'mart', x: 8, z: -49, ry: -0.35, to: 'verm_mart' },
    { id: 'verm_gym', kind: 'gym', style: 'gym', name: 'Vermilion Gym', x: -70, z: -20, ry: 0, w: 16, d: 12, roof: 0xf0b020, wall: 0x5a6470, label: 'VERMILION GYM', to: 'verm_gym' },
    { id: 'fanclub', kind: 'house', style: 'fanclub', name: 'Pokémon Fan Club', x: 16, z: 6, ry: -0.3, w: 12, d: 9, roof: 0xe8604a, label: 'FAN CLUB', to: 'fanclub' },
    { id: 'verm_h1', kind: 'house', style: 'harbor', name: 'Fishing Hut', x: -30, z: 8, ry: 0.2, w: 9, d: 7, roof: 0x2f8aa8, locked: 'A hand-painted board: "Gone to catch the big one. Back when it bites."' },
    { id: 'verm_h2', kind: 'house', style: 'harbor2', name: 'Chandlery', x: 34, z: 5, ry: -0.3, w: 9, d: 8, roof: 0xd87a30, locked: 'The chandlery is shut. Every sailor in town is aboard the S.S. Anne.' },
    { id: 'verm_h4', kind: 'house', style: 'warehouse', name: 'Harbor Warehouse', x: 37, z: -34, ry: -E, w: 14, d: 10, roof: 0x8a4a3a, locked: 'The warehouse is locked up tight. Crates for the S.S. Anne are stacked inside.' },
    { id: 'verm_h3', kind: 'house', style: 'harbor', name: 'Seaside House', x: -36, z: -18, ry: E, w: 9, d: 7, roof: 0xc8503a, locked: 'You hear a radio playing sea shanties. Nobody comes to the door.' },
  ],
  zones: [
    { id: 'vermilion', name: 'Vermilion City', sub: 'The port of exquisite sunsets', town: true, music: 'city', ground: TOWN, pave: 0.8, paveInset: 4 },
    { id: 'route11', name: 'Route 11', sub: 'Windswept fields east of the port', music: 'route', habitat: 'meadow', ground: [{ path: R11.slice(1), w: 16 }], enc: [['drowzee', 18, 21, 32], ['ekans', 18, 21, 16], ['sandshrew', 18, 21, 16], ['spearow', 18, 20, 14], ['magnemite', 18, 21, 12], ['raticate', 20, 22, 10]], grass: [[62, -6, 6], [86, -20, 6.5], [108, -4, 6]] },
  ],
  trails: [
    { id: 'verm_r11_loop', kind: 'loop', w: 3.6, pts: [[58, -18], [64, -34], [82, -38, 7], [100, -32], [106, -16]], name: 'Pylon Rise', sub: 'Power lines hum overhead', goal: [82, -38], grass: [[80, -40, 4.5]], enc: [['magnemite', 19, 22, 45], ['voltorb', 19, 22, 35], ['pikachu', 19, 21, 20]] },
    { id: 'verm_r11_spur', kind: 'spur', w: 3, pts: [[94, -6], [98, 8], [102, 19, 8]], name: 'Driftwood Cove', sub: 'Where the tide leaves its finds', goal: [102, 18] },
    { id: 'verm_light', kind: 'spur', w: 3, pts: [[-42, 24], [-60, 22], [-74, 24, 5]], name: 'Lighthouse Point', sub: 'The old beacon of Vermilion', goal: [-72, 23] },
  ],
  blocks: [
    { id: 'verm_tree', kind: 'cut', at: AT.tree, r: 2.3, yaw: E, scale: 1.3, text: 'A wiry little tree fills the only gap in the gym\'s hedge. The captain of the S.S. Anne is said to know a trick for clearing these.' },
  ],
  finds: [
    { id: 'verm_f_light', at: [-76, 22], item: 'nugget', hide: 'barrel', biome: 'coast' },
    { id: 'verm_f_cove', at: [99, 21], item: 'revive', n: 2, hide: 'shell', biome: 'coast' },
    { id: 'verm_f_pylon', at: [88, -41], item: 'thunderstone', hide: 'crate', text: 'A toolbox left by the line crew. Inside, something crackles…' },
  ],
};

// AT.tree is the cut tree in the 4 m wide gap between town and YARD. Enclose YARD with hedge or fence.
// The boarding point is the south end of PIER; a gangway should lead from there onto SHIP.
