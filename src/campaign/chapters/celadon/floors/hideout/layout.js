import { stairs } from '../../../../dungeons/kit.js';
import { FLOORS } from '../../../../dungeons/floors.js';
import { N, S, E, W, plan, solid, round, spotsOf } from '../../layout/common.js';
import { spinnerMaze } from '../../layout/spinners.js';

// The two middle floors of the Rocket Hideout. Each has a short spinner hall: two rides across,
// one ride back, and a detour to a prize pad.

export const FL = { seen2: 'cel_fl_seen2', seen3: 'cel_fl_seen3', porter: 'cel_fl_porter', coins: 'cel_fl_coins' };

const common = {
  name: 'Rocket Hideout', biome: 'hideout', music: 'hideout', center: 'cel_center', habitat: 'indoor',
  style: 'hideout', shell: { floor: 0x565a68, wall: 0x767a8c, trim: 0xc03030, bg: 0x0b0b11, height: 3.2, low: 0.5 },
  cam: { pitch: 0.95, dist: 15, maxDist: 21, maxYaw: 0.5 },
  pockets: true, spotLook: 'cave',
};

// ---------------------------------------------------------------- B2F: Storage Depot
// The lift sets down in the south-west. The freight floor leads north-east to the stairs.
const R2 = {
  dock: [-12, 14, 0, 24],
  neck: [-8.5, 9, -3.5, 15],
  hall: [-13, -10, 13, 10],
  north: [0, -21, 12, -9],
  // sorting bay off the dock
  eastA: [-1, 17, 9, 21.5],
  sorting: [8, 14, 20, 25],
  // lost-and-found cage off the stair hall
  westA: [-8, -18, 1, -13.5],
  cage: [-19, -23, -7, -13],
};
const M2 = spinnerMaze('hideout_b2', R2.hall, {
  start: [[-10, 4, -2, 10]],
  mid: [[-11, -7, -4, 0]],
  decoy: [[1, 1, 7, 7]],
  prize: [[-2, -8.5, 3, -3.5]],
  end: [[5, -10, 11, -3]],
}, [
  ['start', 'mid', [-6, 5], [[-6, 2], [-7.5, 2], [-7.5, -3.5]]],
  ['start', 'decoy', [-3, 7.5], [[4, 7.5], [4, 4]]],
  ['mid', 'end', [-5, -1], [[9, -1], [9, -6.5]]],
  ['mid', 'prize', [-5, -6], [[0.5, -6]]],
  ['mid', 'start', [-10, -1], [[-10, 2.5], [-8.5, 2.5], [-8.5, 8], [-6, 8]]],
  ['prize', 'mid', [-1, -4.5], [[-7.5, -4.5], [-7.5, -3.5]]],
  ['decoy', 'start', [2, 5.5], [[-4.5, 5.5], [-4.5, 8], [-6, 8]]],
  ['end', 'start', [10, -4], [[10, 9], [-6, 9], [-6, 8]]],
]);
const region2 = (x, z) => (z < -9.5 ? 'end' : 'start');
const AT2 = {
  grunt: [13, 21.5, E],
  porter: [-15.5, -16.5, E],
  manifest: [-10.5, 15.2],
  memo: [10.5, -12],
  coins: [18.5, 23.5],
};

// ---------------------------------------------------------------- B3F: Operations Floor
// Stairs arrive in the south. The supply room and the express lift sit either side of the landing.
const R3 = {
  landing: [-6, 14, 6, 24],
  neck: [-2.5, 9, 2.5, 15],
  hall: [-13, -10, 13, 10],
  north: [-12, -21, 0, -9],
  westA: [-11, 17, -5, 21.5],
  supply: [-22, 14, -10, 25],
  eastA: [5, 17, 10, 21.5],
  express: [9, 15, 17, 23],
  northA: [-1, -18, 7, -13.5],
  radio: [6, -23, 18, -13],
};
const M3 = spinnerMaze('hideout_b3', R3.hall, {
  start: [[-4.5, 4, 4, 10]],
  decoy: [[-11, 0, -6.5, 6]],
  mid: [[5, -3, 11, 3]],
  prize: [[-3, -8.5, 2, -3.5]],
  end: [[-11, -10, -5.5, -4]],
}, [
  ['start', 'mid', [3, 7], [[8, 7], [8, 0]]],
  ['start', 'decoy', [-3.5, 5.5], [[-8.75, 5.5], [-8.75, 2.5]]],
  ['mid', 'end', [6, 1.5], [[-7.5, 1.5], [-7.5, -7]]],
  ['mid', 'prize', [8, -2], [[8, -6], [-0.5, -6]]],
  ['mid', 'start', [10, 2], [[10, 9], [0, 9], [0, 7.5]]],
  ['prize', 'mid', [1, -4.5], [[7, -4.5], [7, 0], [8, 0]]],
  ['decoy', 'start', [-10, 5], [[-10, 8.2], [0, 8.2], [0, 7.5]]],
  ['end', 'start', [-10, -5], [[-10, -2], [0, -2], [0, 7.5]]],
]);
const region3 = (x, z) => (z < -9.5 ? 'end' : 'start');
const AT3 = {
  grunt: [13.5, -18.5, S],
  clerk: [-17.5, 18.5, 0.6],
  roster: [-16, 15.2],
  express: [13, 16.2],
  briefing: [-4.2, 15.2],
  radio: [15, -21.4],
  memo: [-1.5, -12],
};

/** Maze and steering data per added floor. */
export const LEVELS = {
  hideout_b2: { rooms: R2, maze: M2, regionOf: region2, at: AT2 },
  hideout_b3: { rooms: R3, maze: M3, regionOf: region3, at: AT3 },
};

/** Steers a goal through the maze of an added floor. */
export function steerFloor(id, g) {
  const L = LEVELS[id], deeper = (FLOORS[g.area]?.dungeon === 'hideout') && FLOORS[g.area].index > FLOORS[id].index;
  return L.maze.steer(g, deeper ? 'end' : 'start', L.regionOf);
}

export const areas = {
  hideout_b2: {
    ...common,
    ground: plan(R2),
    exits: stairs('hideout_b2',
      { at: [-6, 23], yaw: N, back: 3, reach: 2.6, floorLabel: 'Ride the lift up to B1F' },
      { at: [6, -20], yaw: S, back: 3 }),
    slides: M2.slides, via: M2.via(region2),
    places: [
      { id: 'cel_fl_freight', at: [-6, 8], r: 4, name: 'Freight Floor', sub: 'Parcels ride free' },
      { id: 'cel_fl_cage', at: [-13, -18], r: 4.5, name: 'Lost and Found', sub: 'Mostly lost. Never returned.' },
    ],
    finds: [
      { id: 'cel_fl_f_pad2', at: [1.8, -7.3], item: 'revive', n: 2 },
      { id: 'cel_fl_f_cage', at: [-17.5, -21], item: 'greatball', n: 5, hide: 'crate', text: 'A crate tagged "RETURN TO SENDER". Nobody ever did.' },
    ],
    solids: [
      ...M2.rails,
      solid('crates', -12, 21.5, -10, 24),
      solid('rack', 9, 14, 15, 15.2),
      solid('machines', 18, 14, 20, 20),
      solid('crates', 9.5, -21, 12, -18.5),
      solid('cages', -15, -23, -9, -21.5),
      solid('crates', -19, -15.5, -17, -13),
    ],
    keep: spotsOf(AT2, 1.5),
  },
  hideout_b3: {
    ...common,
    ground: plan(R3),
    exits: stairs('hideout_b3',
      { at: [0, 23], yaw: N, back: 3 },
      { at: [-6, -20], yaw: S, back: 3, reach: 2.8, floorLabel: 'Ride the lift down to B4F' }),
    slides: M3.slides, via: M3.via(region3),
    places: [
      { id: 'cel_fl_supply', at: [-16, 20], r: 4.5, name: 'Supply Room', sub: 'Sign for everything. Nobody does.' },
      { id: 'cel_fl_radio', at: [12, -18], r: 4.5, name: 'Listening Post', sub: 'Every line in Celadon runs through here' },
    ],
    finds: [
      { id: 'cel_fl_f_pad3', at: [-1.8, -7.3], item: 'ether', n: 2 },
      { id: 'cel_fl_f_radio', at: [16.5, -14.5], item: 'superpotion', n: 3, hide: 'barrel' },
      { id: 'cel_fl_f_supply', at: [-14, 21.5], item: 'superpotion', n: 3 },
      { id: 'cel_fl_f_med', at: [-20.5, 23.5], item: 'fullheal', n: 2, hide: 'crate' },
    ],
    solids: [
      ...M3.rails,
      solid('lockers', -22, 14, -18.5, 15),
      solid('crates', -22, 17, -20.5, 21),
      solid('wartable', 8.5, -20, 12, -18.2),
      solid('radio', 13, -23, 17, -21.8),
      solid('lockers', -12, -21, -9.6, -20),
      round('plant', 5, 23, 0.5), round('plant', -5, 23, 0.5),
    ],
    keep: spotsOf(AT3, 1.5),
  },
};
