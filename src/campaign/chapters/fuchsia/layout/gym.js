import { N, S, E, W, look } from '../common.js';

// Koga's dojo. The maze walls are invisible panes between the entry hall and the dais.

const CELL = 4, X0 = -10, Z0 = -6; // grid of 5 x 4 cells
// Walls on the grid. Each string is a row boundary (north edge of that row), '#' = wall.
// H[r][c]: wall on the north side of cell (c, r). V[r][c]: wall on the west side of cell (c, r).
const H = ['##.##', '.##.#', '#..#.', '.####', '##.##'];
const V = ['#.#..#', '#.#..#', '#....#', '#....#'];

export const cell = (c, r) => [X0 + (c + 0.5) * CELL, Z0 + (r + 0.5) * CELL];

const walls = [];
H.forEach((row, r) => [...row].forEach((ch, c) => { if (ch === '#') walls.push([X0 + c * CELL, Z0 + r * CELL, X0 + (c + 1) * CELL, Z0 + r * CELL]); }));
V.forEach((row, r) => [...row].forEach((ch, c) => { if (ch === '#') walls.push([X0 + c * CELL, Z0 + r * CELL, X0 + c * CELL, Z0 + (r + 1) * CELL]); }));

const at = {
  koga: [0, -12, S],
  guide: look(5.2, 12.6, 0, 14),
  t1: [-9, 3, E],
  t2: [9, 4, W],
  t3: [5, -5, S],
  incense: [-4, -4.8],
};

export default {
  name: 'Fuchsia Gym', sub: 'Leader Koga, master of shadows', biome: 'dojo', style: 'gym',
  size: [22, 34],
  shell: { floor: 0x8a7458, wall: 0x4a3e58, trim: 0x2a2034, bg: 0x120c18, tex: 'planks', height: 5 },
  cam: { pitch: 0.68, dist: 14, minPitch: 0.48, maxYaw: 0.4, maxDist: 18 },
  env: { sunDir: [-0.4, 0.85, 0.45], sunColor: 0xd8d0ff, sunPower: 1.7, ambSky: [0.46, 0.42, 0.66], ambGround: [0.36, 0.28, 0.38], charFill: [0.16, 0.14, 0.2],
    fog: 0x1c1230, fogDensity: 0.006, background: 0x140c20, bloom: 1.2, vignette: 0.14, grade: 0.7, wind: 0.3 },
  at,
  // walls: [x0, z0, x1, z1] segments of invisible wall
  plan: { walls, CELL, X0, Z0, H, V, dais: [0, -12, 5, 3], incense: [-4, -5.2],
    // the way through, for clues
    route: [[2, 3], [1, 3], [0, 3], [0, 2], [1, 2], [2, 2], [2, 1], [3, 1], [3, 0], [2, 0]].map(([c, r]) => cell(c, r)) },
  solids: [
    ...walls.map(([a, b, c, d]) => [(a + c) / 2, (b + d) / 2, Math.abs(c - a) / 2 + 0.15, Math.abs(d - b) / 2 + 0.15]),
    // close the strips beside the maze
    [-10.6, 2, 0.6, 8.15], [10.6, 2, 0.6, 8.15],
    [-4, -5.3, 0.4],
  ],
};
