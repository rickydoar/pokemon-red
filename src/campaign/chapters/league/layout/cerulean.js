import { N, S, W, keepClear } from '../shared.js';

// Cerulean Cave. A maze of crystal tunnels on a loose grid, ending in Mewtwo's sanctum.

const G = 13; // spacing of the maze grid
const at = (i, j) => [(i - 3) * G, (3 - j) * G + 10];

// Tunnels between grid cells [i, j], j grows northward.
const EDGES = [
  // the true way
  [3, 0, 3, 1], [3, 1, 2, 1], [2, 1, 1, 1], [1, 1, 1, 2], [1, 2, 0, 2], [0, 2, 0, 3], [0, 3, 0, 4], [0, 4, 1, 4], [1, 4, 2, 4],
  [2, 4, 2, 3], [2, 3, 3, 3], [3, 3, 4, 3], [4, 3, 4, 2], [4, 2, 5, 2], [5, 2, 6, 2], [6, 2, 6, 3], [6, 3, 6, 4], [6, 4, 6, 5],
  [6, 5, 5, 5], [5, 5, 4, 5], [4, 5, 3, 5], [3, 5, 3, 6],
  // loops
  [3, 1, 4, 1], [4, 1, 5, 1], [5, 1, 5, 2],
  [1, 2, 2, 2], [2, 2, 2, 3],
  [5, 5, 5, 4], [5, 4, 4, 4], [4, 4, 4, 3],
  // dead ends
  [1, 1, 0, 1], [0, 1, 0, 0],
  [5, 1, 6, 1], [6, 1, 6, 0],
  [3, 3, 3, 2],
  [1, 4, 1, 3],
  [0, 4, 0, 5], [0, 5, 1, 5], [1, 5, 2, 5],
  [4, 5, 4, 6], [4, 6, 5, 6],
];
const TRUE = EDGES.slice(0, 22);
const way = [at(3, 0), ...TRUE.map((e) => at(e[2], e[3]))];

const SANCTUM = [0, -54, 13];

export const CERULEAN = {
  entry: [0, 55],
  way,
  sanctum: SANCTUM,
  cells: EDGES.map(([a, b, c, d]) => [at(a, b), at(c, d)]),
  spots: {
    researcher: [4, 50, -1.2],
    mewtwo: [0, -58, S],
    notes: [...at(3, 2), S],
    relic: [...at(2, 5), W],
    t1: [at(1, 4)[0] + 1.5, at(1, 4)[1] - 1.5, 0.6],
    t2: [at(6, 4)[0] + 1.6, at(6, 4)[1], W],
  },
};

// The uncommon entries let one save fill the Pokédex despite the exclusive choices and one-off encounters.
const ENC = [['golbat', 55, 60, 4], ['parasect', 55, 60, 3], ['magneton', 56, 61, 3], ['electrode', 56, 61, 3], ['rhydon', 57, 62, 3], ['venomoth', 55, 60, 2], ['hitmonlee', 55, 58, 1.5], ['hitmonchan', 55, 58, 1.5], ['eevee', 50, 55, 1.5], ['snorlax', 56, 60, 1]];
const ENC2 = [['alakazam', 58, 63, 2], ['hypno', 56, 61, 3], ['golem', 57, 62, 3], ['wigglytuff', 56, 60, 2], ['clefable', 58, 62, 1.5], ['raichu', 58, 62, 2], ['slowbro', 57, 62, 2], ['marowak', 57, 62, 2], ['kangaskhan', 58, 62, 1.5], ['bulbasaur', 50, 55, 1.2], ['charmander', 50, 55, 1.2], ['squirtle', 50, 55, 1.2]];

const jitter = (i, j) => { const [x, z] = at(i, j); return (i === 3 && (j === 0 || j === 6)) ? [x, z] : [x + Math.sin(i * 7.1 + j * 3.3) * 1.6, z + Math.cos(i * 2.9 + j * 5.7) * 1.6]; };

export default {
  name: 'Cerulean Cave', sub: 'Something powerful waits in the deep', biome: 'cave', music: 'cave', habitat: 'cave', cave: true,
  center: 'c_center', spotLook: 'cave',
  shell: { floor: 0x6a6a88, wall: 0x4e4c70, trim: 0x8a70d0, bg: 0x07060f },
  ground: [
    { disc: [0, 50, 7] },
    ...EDGES.map(([a, b, c, d]) => ({ path: [jitter(a, b), jitter(c, d)], w: 3 })),
    ...[[1, 4], [3, 3], [6, 2], [5, 5], [0, 0], [6, 0], [2, 5], [5, 6], [3, 2]].map(([i, j]) => ({ disc: [...at(i, j), 5] })),
    { path: [at(3, 6), [0, -44]], w: 3.2 },
    { disc: SANCTUM },
  ],
  trails: [
    { id: 'lg_ccsecret', kind: 'hidden', w: 2.2, pts: [at(5, 6), [36, -34], [42, -42], [44, -50, 6.5]], name: 'Prism Grotto', sub: 'Light with no source' },
  ],
  exits: { ccave_down1: { at: CERULEAN.entry, yaw: N, back: 4, r: 2, floorLabel: 'Climb to 2F · Sunken Lake' } },
  liftAt: [-1.5, 50, Math.PI / 2], // where the warp crystal from 1F sets the player down
  zones: [
    { id: 'lg_cc_upper', name: 'Cerulean Cave', sub: 'Something powerful waits in the deep', ground: [{ rect: [0, 40, 80, 30] }], enc: ENC },
    { id: 'lg_cc_deep', name: 'Cerulean Cave Depths', sub: 'The crystals hum louder here', ground: [{ rect: [0, -30, 80, 40] }], enc: ENC2 },
  ],
  places: [{ id: 'lg_ccsanctum', at: [0, -54], r: 11, name: 'The Sanctum', sub: 'Silence, and a mind that is watching' }],
  wild: (x, z) => z < 42 && z > -36 && x < 44,
  wildRate: 0.3,
  roam: [[...at(5, 1), 2], [...at(0, 3), 2], [...at(6, 3), 2], [...at(4, 4), 2]],
  finds: [
    { id: 'lg_f_cc1', at: [at(0, 0)[0] - 1.5, at(0, 0)[1] + 1], item: 'maxrevive', n: 2, hide: 'crystal' },
    { id: 'lg_f_cc2', at: [at(6, 0)[0] + 1.5, at(6, 0)[1] + 1], item: 'ultraball', n: 10 },
    { id: 'lg_f_cc3', at: [46, -52], item: 'rarecandy', n: 5, hide: 'crystal' },
  ],
  keep: keepClear([CERULEAN.spots, [-5, 51]], 2.5),
};
