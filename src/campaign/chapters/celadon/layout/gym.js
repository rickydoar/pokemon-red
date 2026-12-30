import { N, S, E, W, solid, round, spotsOf } from './common.js';

// Celadon Gym: a glasshouse hedge maze. Entrance hall in the south, Erika's bower in the north,
// and between them a maze of 6 m cells. The only way into the bower passes the cut tree.

export const CELL = 6, COLS = 5, ROWS = 4, THICK = 0.7;
export const SIZE = [COLS * CELL, 44]; // z from -22 to 22
const Z0 = -8; // north edge of the maze
/** Centre of maze cell (c, r); c runs west to east, r north to south. */
export const cell = (c, r) => [(c - (COLS - 1) / 2) * CELL, Z0 + (r + 0.5) * CELL];
export const BOWER = [-15, -22, 15, Z0], HALL = [-15, Z0 + ROWS * CELL, 15, 22];

// Open passages. 'h' joins (c, r) to (c+1, r); 'v' joins (c, r) to (c, r+1).
// Main way: in at (2,3), east and up the right side, across the middle, around the west to (2,0).
// The east side loops back to the hall; (4,0) and (0,3) are dead ends.
const OPEN_H = ['0,0', '1,0', '0,1', '1,1', '2,1', '3,1', '0,2', '1,2', '3,2', '1,3', '2,3', '3,3'];
const OPEN_V = ['0,0', '2,1', '4,0', '4,1', '1,2', '3,1', '0,2', '4,2'];
const GATES_S = [2, 4]; // openings from the hall
const GATE_N = 2;       // the cut tree

const hedges = [];
const hwall = (c, r) => { const [x, z] = cell(c, r); hedges.push(solid('hedge', x - CELL / 2 - THICK, z - CELL / 2 - THICK, x + CELL / 2 + THICK, z - CELL / 2 + THICK)); };
const vwall = (c, r) => { const [x, z] = cell(c, r); hedges.push(solid('hedge', x + CELL / 2 - THICK, z - CELL / 2, x + CELL / 2 + THICK, z + CELL / 2)); };
for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
  if (c < COLS - 1 && !OPEN_H.includes(`${c},${r}`)) vwall(c, r);
  if (r < ROWS - 1 && !OPEN_V.includes(`${c},${r}`)) hwall(c, r + 1);
}
for (let c = 0; c < COLS; c++) {
  if (c !== GATE_N) hwall(c, 0);
  if (!GATES_S.includes(c)) hwall(c, ROWS);
}
// narrow the cut-tree gap to about 4 m
{
  const [x, z] = cell(GATE_N, 0);
  hedges.push(solid('hedge', x - 3, z - 3 - THICK, x - 2, z - 3 + THICK), solid('hedge', x + 2, z - 3 - THICK, x + 3, z - 3 + THICK));
}
export const HEDGES = hedges;

const at = (c, r, dx, dz, yaw) => { const [x, z] = cell(c, r); return [x + dx, z + dz, yaw]; };
export const AT = {
  erika: [0, -17.5, S],
  guide: [-4, 19, 0.9],
  t1: at(3, 3, 0, -1.4, S),
  t2: at(2, 2, 0, 1.4, N),
  t3: at(1, 1, -1.4, 0, E),
  t4: at(1, 0, 0, -1.4, S),
  cut: [0, Z0],
  statueL: [-8, 19], statueR: [8, 19],
  oddish: [-6, -14, 0.8],
};

export default {
  sub: 'Leader Erika, the nature-loving princess', biome: 'garden', music: 'gym', center: 'cel_center',
  size: SIZE, style: 'gym', shell: { floor: 0xc8c0a0, wall: 0xd8ecd8, trim: 0x3a7a48, bg: 0x0e1a12, height: 6 },
  cam: { pitch: 0.92, dist: 15, minPitch: 0.7, maxYaw: 0.35, maxDist: 20 },
  speed: 1.15, wide: true, spotLook: 'forest',
  blocks: [{ id: 'cel_cut', kind: 'cut', at: AT.cut, r: 1.9, box: [2.1, 0.6], scale: 1.2, bump: true, text: 'A slender tree fills the only gap in the hedge. Cut would clear the way.' }],
  finds: [
    { id: 'cel_f_gym1', at: cell(0, 3), item: 'fullheal', n: 3, hide: 'flowers' },
    { id: 'cel_f_gym2', at: cell(4, 0), item: 'leafstone', hide: 'bush', text: 'Tucked into the hedge at the far end of the maze…' },
  ],
  solids: [
    ...hedges,
    round('statue', ...AT.statueL, 0.7), round('statue', ...AT.statueR, 0.7),
    solid('pool', -15, -22, -9, -16), solid('pool', 9, -22, 15, -16),
    solid('arbor', -3, -22, 3, -20),
  ],
  keep: spotsOf(AT, 1.5),
};
