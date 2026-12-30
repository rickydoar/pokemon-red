import { at, box, N, S, E, W } from './util.js';

// Pokémon Tower, three floors. Every plan is made of axis-aligned rectangles so the default shell works.
// `graves` are solid rows of headstones [x0, z0, x1, z1], cut out of the floor.

const cut = (g) => box(...g, { cut: true });
const common = { name: 'Pokémon Tower', biome: 'tower', habitat: 'indoor', music: 'tower', style: 'tower', center: 'lav_center', spotLook: 'cave' };

// ---------- first floor: mourners' hall, then the lower graves ----------
export const T1 = {
  door: [0, 20], stairs: [14, -21],
  lobby: [-10, 8, 10, 22],
  hall: [-20, -24, 20, 6],
  graves: [[-16, -2, -6, 0], [6, -2, 16, 0], [-16, -10, -6, -8], [6, -10, 16, -8], [-16, -18, -4, -16], [2, -18, 9, -16]],
  altar: [-12, -22],
  spots: {
    rival: [0, -5, S],
    mourner1: at(-6, 13, -2, 16),
    mourner2: at(6, 12, 2, 16),
    keeper: at(-4, 10, 0, 14),
    t_ch1: [12, -13, W],
    grave: [-12, -20.5],
  },
};
export const tower1 = {
  ...common, sub: 'Lower floors',
  zones: [{ id: 'lav_tower1', name: 'Pokémon Tower', sub: 'Lower floors · Candles for the departed' }],
  ground: [box(...T1.lobby), box(-3, 5, 3, 9), box(...T1.hall), ...T1.graves.map(cut)],
  enc: [['gastly', 20, 24, 80], ['cubone', 20, 23, 20]],
  wild: (x, z) => z < 4, wildRate: 0.3,
  roam: [[-11, -5, 2], [-11, -13, 2]],
  exits: {
    tower1: { at: T1.door, yaw: N, back: 3.5, r: 1.6, label: 'Leave Pokémon Tower' },
    tower_up1: { at: T1.stairs, yaw: S, back: 3.5, r: 1.6, stairs: true, label: 'Climb the stairs' },
  },
  finds: [{ id: 'lav_t1_item', at: [-18, -22], item: 'greatball', n: 5, hide: 'crate' }],
};

// ---------- second floor: a winding graveyard around the healing circle ----------
export const T2 = {
  down: [-20, 18], up: [20, -21],
  circle: [0, -2, 4.5],
  hall: [-24, -24, 24, 20],
  // walls of graves that fold the floor into a winding route through the healing circle
  graves: [
    [-24, 8, 14, 10], // south wall, open on the east
    [-14, -14, 24, -12], // north wall, open on the west
    [-16, -4, -9, -2], [9, -4, 15, -2],
    [-10, 14, 6, 16],
    [-10, -20, 0, -18], [6, -20, 13, -18],
  ],
  alcove: [23, -6, 32, 2],
  spots: {
    t_ch2: [10, 18.5, N],
    t_ch3: [-22, -8, E],
    healer: at(-6, 3, -2, 0),
    haunter: at(29, -3, 24, -2),
  },
};
export const tower2 = {
  ...common, sub: 'Middle floors',
  zones: [{ id: 'lav_tower2', name: 'Pokémon Tower', sub: 'Middle floors · Whispers between the stones' }],
  ground: [box(...T2.hall), box(...T2.alcove), ...T2.graves.map(cut)],
  enc: [['gastly', 21, 25, 60], ['haunter', 25, 27, 20], ['cubone', 21, 24, 20]],
  wild: (x, z) => Math.hypot(x - T2.circle[0], z - T2.circle[1]) > 7 && Math.hypot(x + 20, z - 16) > 6, wildRate: 0.4,
  roam: [[-2, 12, 1.5], [12, 4, 2.5], [-12, 4, 2.5], [3, -22, 1.2]],
  exits: {
    tower_up1: { at: T2.down, yaw: N, back: 3.5, r: 1.6, label: 'Go downstairs' },
    tower_up2: { at: T2.up, yaw: S, back: 3.5, r: 1.6, stairs: true, label: 'Climb the stairs' },
  },
  places: [{ id: 'lav_t2_alcove', at: [28.5, -2], r: 3.5, name: 'Forgotten Alcove', sub: 'A draught slips through the wall', kind: 'hidden' }],
  finds: [{ id: 'lav_t2_item', at: [30.5, 0.5], item: 'tm_shadowball', hide: 'crate' }],
};

// ---------- top floor: the ghost's passage, the Rocket landing and Mr. Fuji's shrine ----------
export const T3 = {
  down: [0, 24],
  ante: [-10, 10, 10, 26],
  passage: [-2.2, 0, 2.2, 11],
  ghost: [0, 6],
  landing: [-12, -18, 12, 1],
  neck: [-3, -24, 3, -17],
  shrine: [-9, -38, 9, -23],
  graves: [[-8, 14, -6, 20], [6, 14, 8, 20], [-10, -10, -6, -8], [6, -10, 10, -8]],
  spots: {
    marowak: [0, 5, S],
    g1: [-3, -4, E],
    g2: [3, -12, W],
    g3: [0, -20.5, S],
    fuji: [0, -32, S],
    altar: [0, -36.5],
  },
};
// The story fills in what happens when the ghost is approached.
export const ghostHook = { use: null, tick: null };

export const tower3 = {
  ...common, sub: 'Upper floors',
  zones: [{ id: 'lav_tower3', name: 'Pokémon Tower', sub: 'Upper floors · A cold wind on the stairs' }],
  ground: [box(...T3.ante), box(...T3.passage), box(...T3.landing), box(...T3.neck), box(...T3.shrine), ...T3.graves.map(cut)],
  enc: [['gastly', 23, 25, 45], ['haunter', 25, 28, 35], ['cubone', 22, 25, 20]],
  wild: (x, z) => z > 11 && z < 20, wildRate: 0.35,
  tick: (api, dt, A) => ghostHook.tick?.(api, dt, A),
  exits: { tower_up2: { at: T3.down, yaw: N, back: 3.5, r: 1.6, label: 'Go downstairs' } },
  blocks: [{ id: 'lav_ghost', kind: 'none', at: T3.ghost, r: 2.4, box: [3, 1], until: 'lav_marowak', name: 'Ghost', label: 'Approach the ghost', bump: true, use: (api, b) => ghostHook.use?.(api, b) }],
  finds: [{ id: 'lav_t3_item', at: [-10, -16], item: 'hyperpotion', n: 3 }],
};
