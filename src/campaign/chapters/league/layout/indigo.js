import { smooth } from '../../../../core.js';
import { makePlan } from '../scene/indigo/plan.js';
import { N, S, E, W, keepClear } from '../shared.js';

// Indigo Plateau: a high table of land above the clouds. A ceremonial avenue climbs from the
// Victory Road exit in the south to the Pokémon League in the north.

export const INDIGO = {
  league: { x: 0, z: -52, w: 44, d: 24 },   // door at (0, -38.8)
  center: { x: -30, z: -6, ry: E },          // door at (-24.8, -6)
  stall: { x: 26, z: -4, ry: W },            // supply stall; the clerk stands in front of it
  avenue: [[0, 70], [0, 30], [0, 0], [0, -38]],
  plaza: [0, -8, 18],
  // eight plinths for the badges, lining the avenue
  plinths: [0, 1, 2, 3].flatMap((i) => [[-9, 40 - i * 7], [9, 40 - i * 7]]),
  // ornamental basins, cut out of the walkable ground
  ponds: [[-26, 22, 7, 5], [26, 22, 7, 5]],
  spots: {
    herald: [5, 48, -0.8],
    clerk: [23.5, -4, W],
    warden: [-4.5, -35, 0.4],
    rivalfan: [10, -14, -1.2],
    veteran: [-12, -16, 1.0],
    keeper: [44, 36, -2.0],
    painter: [-49, 15, 2.4],
    sign: [-5, 54, 0.4],
  },
};

// The avenue rises gently toward the League.
export const rise = (z) => smooth(58, 36, z) * 4 + smooth(-16, -30, z) * 2;

const { league: LG, center: C } = INDIGO;

const def = {
  name: 'Indigo Plateau', sub: 'Seat of the Pokémon League', biome: 'league', music: 'league', habitat: 'mountain',
  theme: 'city', style: 'pewter',
  look: { hills: 0, woods: 0.5, trees: ['pine', 'blossom', 'ginkgo', 'pine'], bush: 'bush', rocks: 0.6, biome: { rocky: 0.1 } },
  env: { sunDir: [0.62, 0.6, 0.5], sunColor: 0xfff0d6, sunPower: 2.8, ambSky: [0.43, 0.48, 0.7], ambGround: [0.37, 0.35, 0.38], zenith: 0x1d5fd0, horizon: 0xcfe2fa, fog: 0xbccff0, fogDensity: 0.0011, cloudShadow: 0.22, wind: 1.25, bloom: 1.1 },
  horizon: false, scatter: false, ambient: { shafts: 0, density: 1 },
  ground: [
    { path: [[0, 60], [0, -30]], w: 12, sharp: true },
    { disc: [0, -8, 24] },
    { rect: [0, -30, 30, 10, 0, 4] },
    { rect: [0, -6, 30, 10, 0, 4] },
    { oval: [-26, 22, 16, 13] },
    { oval: [26, 22, 16, 13] },
    { disc: [0, 54, 10] },
    ...INDIGO.ponds.map((p) => ({ oval: p, cut: true })),
  ],
  roads: [{ path: INDIGO.avenue, w: 4 }, { path: [[-24, -6], [0, -6], [22, -4]], w: 2.5 }],
  zones: [{ id: 'indigo', name: 'Indigo Plateau', sub: 'Seat of the Pokémon League', town: 1, ground: [{ rect: [0, 10, 6, 62] }, { disc: [0, -8, 17] }, { rect: [0, -33, 26, 8] }, { rect: [0, -6, 26, 3.5] }], pave: 1, paveInset: 0 }],
  buildings: [
    { id: 'lg_league', kind: 'league', style: 'league', name: 'Pokémon League', label: 'POKÉMON LEAGUE', x: LG.x, z: LG.z, w: LG.w, d: LG.d, ry: 0, roof: 0x4a3a9a, wall: 0xece4d4, to: 'e4_1' },
    { id: 'lg_center', kind: 'center', name: 'Pokémon Center', x: C.x, z: C.z, ry: C.ry, to: 'lobby' },
  ],
  exits: {
    victory_n: { at: [0, 69], yaw: N, back: 5, r: 2.4, label: 'Descend into Victory Road' },
    e4_1: { label: 'Enter the Pokémon League', r: 1.8, back: 2.5, reach: 3.2 },
  },
  trails: [
    { id: 'lg_indloop', kind: 'loop', w: 3.5, pts: [[10, 50], [28, 48], [44, 36], [48, 14], [40, -2], [26, -10]], name: 'Sunrise Walk', sub: 'The whole of Kanto lies below' },
    { id: 'lg_indlook', kind: 'spur', w: 3.2, pts: [[-36, 18], [-44, 15], [-50, 12, 6]], name: 'Painters\' Ledge', sub: 'The best view on the plateau' },
  ],
  finds: [
    { id: 'lg_f_walk', at: [49, 16], item: 'maxrevive', hide: 'bush' },
    { id: 'lg_f_ledge', at: [-53, 8], item: 'nugget', n: 2, hide: 'rock' },
  ],
  keep: keepClear(INDIGO.spots, 3),
  terrain: {
    base: (x, z) => rise(z),
    roll: 0.25, hills: 0, margin: 90, valleys: false, backdrop: false,
    flats: [[0, -50, 26, 6], [-30, -6, 9, 4], [26, -4, 6, 4]],
    // A level table that falls away into the clouds just past the rim.
    shape: (x, z) => LAND.shape(x, z),
    paint(x, z, o) {
      const d = LAND.land(x, z);
      o.path = 0; o.rock = smooth(0.6, 2, d); o.grass = 1 - o.rock; o.ao = 1;
    },
  },
};

export const LAND = makePlan({ league: LG, center: C, rise, ground: def.ground, trails: def.trails });
export default def;
