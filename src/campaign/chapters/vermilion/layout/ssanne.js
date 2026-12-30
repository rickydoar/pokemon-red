import { N, at, box } from './util.js';

// Aboard the S.S. Anne. The bow points north (-Z); passengers board over the stern.

/** Named rooms as [x0, z0, x1, z1]. `open` rooms are open deck under the sky. */
export const ROOMS = {
  gangway: { r: [-2.5, 34, 2.5, 41], open: true },
  lobby: { r: [-9, 22, 9, 34] },
  galley: { r: [-20, 22, -11, 34] },
  hold: { r: [-20, 37, -8, 47] },
  hall: { r: [-3, -12, 3, 22] },
  cabA: { r: [-16, 11, -5, 20] },
  cabB: { r: [-16, 0, -5, 9] },
  cabC: { r: [-16, -11, -5, -2] },
  cabD: { r: [5, 11, 14, 20] },
  cabE: { r: [5, 0, 14, 9] },
  cabF: { r: [5, -11, 14, -2] },
  promenade: { r: [16, -24, 21, 31], open: true },
  lounge: { r: [-14, -28, 14, -14] },
  deck: { r: [-15, -54, 15, -30], open: true },
  bow: { r: [-9, -60, 9, -54], open: true },
  bridge: { r: [-7, -72, 7, -62] },
};
/** Doorways joining the rooms. */
export const DOORS = [
  [-5, 14, -3, 17], [-5, 3, -3, 6], [-5, -8, -3, -5],
  [3, 14, 5, 17], [3, 3, 5, 6], [3, -8, 5, -5],
  [9, 26.5, 16, 30], [14, -23, 16, -19.5],
  [-11, 26.5, -9, 30], [-16, 34, -12.5, 37],
  [-3, 21, 3, 23], [-2.5, 33, 2.5, 35], [-8, -55, 8, -53],
  [-3, -14, 3, -12], [-3, -30, 3, -28], [-2, -62, 2, -60],
];
/** Rough outline of the hull around everything, for the scenery. */
export const HULL = { x0: -22, x1: 22, z0: -80, z1: 49 };

export const AT = {
  purser: at(-5.5, 25, 0, 30),
  steward: at(5.5, 25, 0, 30),
  guest: at(-12, 4.5, -5, 4.5),
  restBed: [-13.5, -8.5],
  cook: at(-16, 26, -11, 28),
  waiter: at(-8, -22, 0, -20),
  dancer: at(7, -23, 0, -20),
  stroller: at(18.5, 8, 18.5, 16),
  lookout: at(-12.5, -51, -16, -51),
  t1: at(-12.5, 17, -5, 15.5),
  t2: at(11.5, 4.5, 3, 4.5),
  t3: at(1.8, -10, -1, -3),
  t4: at(7, -38, 0, -38),
  t5: at(-7, -46, 0, -46),
  rival: at(0, -56, 0, -44),
  captain: at(0, -67.5, 0, -62),
  bucket: [1.7, -68],
  wheel: [0, -71],
  desk: [-4.5, -68.5],
};

// Doorways reach a little into the rooms they join, since walkers keep 0.4 m off every edge.
const doorway = ([x0, z0, x1, z1]) => {
  const inside = (x, z) => Object.values(ROOMS).some(({ r }) => x > r[0] && x < r[2] && z > r[1] && z < r[3]);
  const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
  return inside(x0 - 0.5, cz) && inside(x1 + 0.5, cz) ? box(x0 - 1, z0, x1 + 1, z1) : box(x0, z0 - 1, x1, z1 + 1);
};

export default {
  name: 'S.S. Anne', sub: 'The pride of Vermilion harbor', biome: 'ship', music: 'ship', habitat: 'indoor', style: 'ship',
  cam: { pitch: 0.95, dist: 14, maxDist: 20, maxYaw: 0.6 },
  center: 'verm_center',
  ground: [...Object.values(ROOMS).map((q) => box(...q.r)), ...DOORS.map(doorway)],
  exits: { harbor: { at: [0, 39.8], yaw: N, back: 2.5, r: 1.6, label: 'Go ashore' } },
  places: [
    { id: 'verm_ss_hold', at: [-14, 42], r: 5, name: 'Cargo Hold', sub: 'Crates from every port in the world' },
    { id: 'verm_ss_deck', at: [0, -36], r: 6, name: 'Sun Deck', sub: 'Sea breeze and deck chairs' },
  ],
  finds: [
    { id: 'verm_f_hold', at: [-18, 45], item: 'rarecandy', hide: 'crate' },
    { id: 'verm_f_galley', at: [-18.3, 32.3], item: 'superpotion', n: 3, hide: 'barrel', text: 'The cook\'s "emergency provisions" barrel. Inside…' },
    { id: 'verm_f_cab', at: [12.5, -9.5], item: 'greatball', n: 4 },
    { id: 'verm_f_deck', at: [13, -52], item: 'ether', hide: 'barrel', text: 'A forgotten barrel by the rail. You lift the lid…' },
  ],
};

// A.onEvent(name): 'rub' while the player rubs the captain's back, 'cured' when he recovers.
// G.S.flags.cut is set once HM Cut is received. AT.restBed is a bed the player can rest in.
