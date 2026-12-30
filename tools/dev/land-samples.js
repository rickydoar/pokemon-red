// Sample outdoor areas for the campaign land builder, one per theme. See land.js.
// views: { name: [x, z, tx, tz, dist?, pitch?] } stands at (x, z) looking toward (tx, tz).

const PI = Math.PI;

// A winding route with a river crossing, a pond, a loop, a spur and a hidden trail.
const main = [[0, 80], [6, 50], [-8, 20], [-4, -10], [14, -40], [8, -80]];
const river = [[-220, -6], [-60, -14], [-4, -8], [50, -2], [220, -12]];
const route = (theme, a, b, extra = {}) => ({
  theme,
  ground: [{ path: main, w: 11 }, { disc: [4, 42, 20] }, { oval: [12, -46, 24, 16] }],
  roads: [main],
  water: [{ path: river, w: 6 }, { oval: [34, 40, 12, 9] }],
  decks: [{ path: [[-5.5, 2], [-4.5, -18]], w: 2.2, y: 0.3 }],
  trails: [
    { id: 'loop', kind: 'loop', pts: [[-8, 22], [-34, 26], [-46, 44], [-30, 58], [-6, 50]] },
    { id: 'spur', kind: 'spur', pts: [[14, -44], [44, -50], [58, -62, 7]] },
    { id: 'secret', kind: 'hidden', w: 2.4, pts: [[-4, -28], [-26, -30], [-40, -44, 6]] },
  ],
  grass: [[14, 40, 6], [-14, 18, 5], [22, -46, 6], [-46, 44, 3]],
  exits: { [a]: { at: [0, 88], yaw: PI }, [b]: { at: [8, -88], yaw: 0 } },
  views: {
    main: [4, 62, -2, 20],
    bridge: [-12, 6, -4, -8, 8, 0.3],
    gate: [9, -74, 8, -90, 6, 0.15],
    secret: [3, -28, -20, -30, 4, 0.15],
    pond: [16, 44, 40, 38, 6, 0.2],
    high: [0, 40, 0, -40, 70, 0.45],
  },
  ...extra,
});

export const SAMPLES = {
  meadow: ['k_route5', route('meadow', 'route6', 'south')],
  forest: ['k_route12', route('forest', 'route15', 'route12')],
  autumn: ['k_cycling', route('autumn', 'route18', 'route16')],
  rocky: ['k_route9', route('rocky', 'east', 'tunnel_n')],
  dusk: ['k_lavender', route('dusk', 'route12', 'tunnel_s')],
  savanna: ['k_safari', route('savanna', 'safari', 'safari', {
    ground: [{ path: main, w: 16 }, { oval: [0, 40, 40, 28] }, { oval: [10, -50, 44, 26] }],
    exits: { safari: { at: [8, -92], yaw: 0 } },
    views: { main: [4, 62, -2, 20], bridge: [-12, 6, -4, -8, 8, 0.3], gate: [9, -78, 8, -94, 6, 0.15], high: [0, 40, 0, -40, 70, 0.45] },
  })],
  city: ['k_saffron', {
    theme: 'city',
    ground: [{ rect: [0, 0, 60, 50, 0, 12] }, { path: [[0, -40], [0, -90]], w: 8 }, { path: [[-50, 0], [-90, 0]], w: 8 }],
    zones: [{ id: 'saffron', at: [0, 0], r: 16, pave: 1, town: 1 }, { id: 'streets', ground: [{ rect: [0, 0, 58, 4] }, { rect: [0, -20, 4, 70] }], pave: 1 }],
    buildings: [{ kind: 'center', x: -28, z: -18 }, { kind: 'mart', x: 28, z: -18 }, { kind: 'house', x: -30, z: 24, ry: PI }, { kind: 'house', x: 30, z: 24, ry: PI }, { kind: 'gym', x: 0, z: 38, ry: PI }],
    water: [{ oval: [44, 34, 10, 8] }],
    decks: [{ rect: [38, 30, 4, 2], y: 0.2 }],
    exits: { saffron_n: { at: [0, -94], yaw: 0 }, saffron_w: { at: [-94, 0], yaw: PI / 2 } },
    views: { main: [0, 14, 0, -40, 8, 0.2], gate: [0, -80, 0, -96, 6, 0.15], bridge: [28, 22, 40, 32, 7, 0.25], high: [0, 40, 0, -30, 80, 0.45] },
  }],
  coast: ['k_vermilion', {
    theme: 'coast',
    ground: [{ path: [[-90, 0], [-40, 6], [10, 0], [60, 8], [95, 0]], w: 10 }, { disc: [0, -20, 22] }, { disc: [-10, 4, 12] }],
    roads: [[[-90, -2], [-40, 2], [10, -4], [60, 4], [95, -2]]],
    water: [{ rect: [0, 326, 500, 308] }, { oval: [-10, 22, 24, 8] }],
    surf: [{ rect: [0, 52, 100, 42] }],
    decks: [{ path: [[20, 8], [20, 40], [30, 48]], w: 2, y: 0.3 }, { rect: [34, 50, 5, 4], y: 0.3 }],
    trails: [{ id: 'secret', kind: 'hidden', w: 2.4, pts: [[-50, -6], [-56, -30], [-70, -42, 6]] }],
    grass: [[-20, -8, 6], [60, -2, 5]],
    exits: { route6: { at: [-102, 0], yaw: PI / 2 }, dig_e: { at: [106, 0], yaw: -PI / 2 }, harbor: { at: [36, 51], yaw: -PI / 2 } },
    views: { main: [-30, 4, 20, 10], sea: [-10, 10, 0, 80, 6, 0.15], bridge: [14, 2, 24, 40, 7, 0.22], gate: [92, 0, 108, 0, 6, 0.15], high: [0, 40, 0, -20, 80, 0.4] },
  }],
  island: ['k_cinnabar', {
    theme: 'island',
    ground: [{ oval: [0, 10, 40, 30] }, { path: [[0, -10], [0, -50]], w: 8 }, { disc: [0, -52, 12] }, { path: [[0, 30], [0, 58]], w: 6 }],
    roads: [[[0, 40], [6, 10], [-6, -20], [0, -60]]],
    water: [{ rect: [0, 0, 600, 600] }, { oval: [0, 0, 64, 62], cut: true }, { disc: [0, -45, 30], cut: true }],
    surf: [{ rect: [0, 0, 110, 110] }],
    decks: [{ rect: [0, 66, 2, 10], y: 0.3 }],
    grass: [[20, 10, 7], [-24, -6, 6]],
    trails: [{ id: 'spur', kind: 'spur', pts: [[-20, -12], [-34, -30, 6]] }],
    exits: { sea_w: { at: [100, 10], yaw: -PI / 2 }, sea_n: { at: [0, -100], yaw: 0 } },
    views: { main: [2, 34, 0, -30], sea: [34, 10, 110, 10, 6, 0.15], bridge: [6, 50, 0, 70, 7, 0.25], high: [0, 50, 0, -20, 110, 0.4] },
  }],
  sea: ['k_sea', {
    theme: 'coast',
    ground: [{ disc: [-40, 0, 9] }, { oval: [50, -20, 14, 9] }],
    water: [{ rect: [0, 0, 600, 600] }, { disc: [-40, 0, 17], cut: true }, { oval: [50, -20, 21, 15], cut: true }],
    surf: [{ rect: [0, 0, 110, 60] }],
    exits: { sea_e: { at: [104, 0], yaw: -PI / 2 }, sea_w: { at: [-104, 0], yaw: PI / 2 }, seafoam: { at: [58, -22], yaw: -PI / 2 } },
    views: { main: [0, 10, 50, -20], gate: [88, 0, 110, 0, 6, 0.15], high: [0, 30, 0, -30, 90, 0.4] },
  }],
};
