import { has, N, S, E, W, plan, solid, round, spotsOf } from './common.js';
import { spinnerMaze } from './spinners.js';

// Rocket Hideout, upper floor. Arrive in the south lobby, cross the spinner hall, take the Lift Key
// from the grunt in the east office and ride the lift down from the north lobby.

export const ROOMS = {
  lobby: [-9, 20, 9, 32],
  neck: [-4, 15, 4, 21],
  hall: [-18, -16, 18, 16],
  north: [-8, -30, 8, -15],
  // west service loop around the generator block
  westA: [-30, 27, -8, 31.5],
  westB: [-30, 18, -25, 31.5],
  westC: [-30, 18, -8, 22.5],
  store: [-40, 19, -29, 31],
  // east office wing
  eastA: [7, -26, 24, -21],
  office: [22, -32, 36, -14],
  eastB: [26, -15, 31, 4],
  vault: [22, 3, 34, 13],
};

export const MAZE = spinnerMaze('hideout1', ROOMS.hall, {
  start: [[-6, 10, 6, 16]],
  west: [[-16, 5, -10, 12]],
  mid: [[-3, -1, 4, 5]],
  east: [[9, 2, 15, 9]],
  high: [[-12, -10, -5, -4]],
  prize: [[10, -13, 16, -7]],
  end: [[-3, -16, 6, -10]],
}, [
  ['start', 'mid', [0.5, 11], [[0.5, 2]]],
  ['start', 'east', [5, 13], [[12, 13], [12, 5.5]]],
  ['start', 'west', [-5, 13], [[-13, 13], [-13, 8.5]]],
  ['west', 'mid', [-11, 6], [[-7, 6], [-7, 2], [0.5, 2]]],
  ['west', 'start', [-15, 11], [[-15, 15], [0, 15], [0, 13.5]]],
  ['mid', 'high', [-2, 0], [[-2, -7], [-8.5, -7]]],
  ['mid', 'start', [3, 4], [[3, 8], [-2.5, 8], [-2.5, 13.5], [0, 13.5]]],
  ['east', 'prize', [12, 3], [[12, -10]]],
  ['east', 'start', [10, 8], [[7, 8], [7, 14.5], [0, 14.5], [0, 13.5]]],
  ['prize', 'east', [15, -8], [[15, -1], [14, -1], [14, 5.5], [12, 5.5]]],
  ['high', 'end', [-8.5, -9.2], [[-8.5, -13], [1, -13]]],
  ['high', 'mid', [-11, -5], [[-11, 4], [0.5, 4], [0.5, 2]]],
  ['end', 'start', [5, -13], [[8.5, -13], [8.5, 11.5], [2.5, 11.5], [2.5, 13.5], [0, 13.5]]],
]);
// Everything north and east of the hall belongs with 'end', everything south with 'start'.
export const regionOf = (x, z) => (z < -15.5 || x > 18.5 ? 'end' : 'start');

export const AT = {
  g1: [3, 21.5, -0.6],
  g3: [14, -24.8, S],
  g4: [30, -24, W],
  g5: [-3, -21, 0.5],
  key: [31, -22],
  notes: [-5, 31],
  board: [29, -31],
  scientist: [28, 10, N],
  lift: [0, -29],
};

export default {
  name: 'Rocket Hideout', sub: 'Upper floor', biome: 'hideout', music: 'hideout', center: 'cel_center', habitat: 'indoor',
  style: 'hideout', shell: { floor: 0x5a5e6c, wall: 0x7c8090, trim: 0xc03030, bg: 0x0c0c12, height: 3.2, low: 0.5 },
  cam: { pitch: 0.95, dist: 15, maxDist: 21, maxYaw: 0.5 },
  pockets: true, spotLook: 'cave',
  ground: plan(ROOMS),
  exits: {
    hideout_in: { at: [0, 31], yaw: N, back: 3, r: 1.6, stairs: true, label: 'Back up to the Game Corner' },
    hideout_down: { at: [0, -29], yaw: S, back: 3, r: 1.6, reach: 2.8, label: 'Ride the lift down', floorLabel: 'Ride the lift down to B2F', open: () => has('liftkey') || has('scope'), locked: 'The lift panel is dark. A slot beside it is marked "LIFT KEY".' },
  },
  slides: MAZE.slides, via: MAZE.via(regionOf),
  places: [
    { id: 'cel_spinhall', at: [0, 13], r: 5, name: 'Spinner Hall', sub: 'Mind your step' },
    { id: 'cel_vault', at: [28, 8], r: 4.5, name: 'Confiscation Vault', sub: 'Property of… someone else' },
  ],
  finds: [
    { id: 'cel_f_h1a', at: [-37, 22], item: 'moonstone', hide: 'crate' },
    { id: 'cel_f_h1b', at: [14.5, -11.8], item: 'rarecandy' },
    { id: 'cel_f_h1c', at: [32, 11], item: 'nugget', hide: 'crate', text: 'A crate stamped "EVIDENCE". Under the straw…' },
  ],
  solids: [
    ...MAZE.rails,
    solid('crates', -40, 27, -37.5, 31),
    solid('crates', 6.5, 20, 9, 22),
    solid('table', 26, -20, 30, -18),
    solid('desk', 32, -32, 36, -30),
    solid('lockers', -8, -30, -4, -29),
    solid('lockers', 4, -30, 8, -29),
    solid('machines', 22, 3, 24, 13),
    round('plant', 8, 31, 0.5), round('plant', -8, 31, 0.5),
  ],
  keep: spotsOf(AT, 1.5),
};
