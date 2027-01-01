import { E, W } from '../../layout/plan.js';
import { floor } from './plan.js';

// Plans of the eight added floors. Rooms: [x0, z0, x1, z1, kind]. Corridors: [from, to, centre, door].
// `hero` pins a room's centrepiece; `lane` keeps the way through a room clear of furniture.
// `grunt` on 2F and `supply` on 4F only hold floor space open.

const SPECS = {
  // ---------- 2F Sales Office: a showroom under a giant Poké Ball ----------
  silph_2f: {
    rooms: {
      entry: [-24, 6, -10, 17, 'foyer'],
      show: [-22, -14, 2, 1, 'showroom', { hero: [-6, -7], lane: [[-16, 1], [-15, -6], [-4, -1.5], [2, -8]] }],
      sales: [7, -14, 21, -2, 'sales'],
      stock: [7, 3, 19, 13, 'stock'],
    },
    halls: [['entry', 'show', -16], ['show', 'sales', -8], ['sales', 'stock', 13, 'side']],
    down: ['entry', -16], up: ['sales', 16], lift: ['entry', -21],
    at: { clerk: [-12.5, -1.2, 0.6], look: [-6, -3.6], grunt: [-19, -11, E] },
    finds: [['stock', [17, 11], 'ultraball', 5, 'A carton stamped "SAMPLES — DO NOT SELL". Nobody said anything about taking.']],
  },

  // ---------- 3F Design Studio: drafting tables and a warp hop to the model shop ----------
  silph_3f: {
    rooms: {
      entry: [6, 6, 20, 17, 'foyer'],
      studio: [-6, -13, 20, 1, 'studio', { hero: [3, -6], lane: [[14, 1], [13, -6], [9, -9.5]] }],
      models: [-22, -13, -11, -1, 'models', { isle: 'west' }],
      photo: [-22, 4, -11, 14, 'photo', { isle: 'west' }],
    },
    halls: [['entry', 'studio', 14], ['models', 'photo', -16]],
    pads: [[{ at: [9, -10], land: [10.5, -7.8] }, { at: [-13.5, -5.5], land: [-16, -5] }]],
    down: ['entry', 14], up: ['models', -18], lift: ['entry', 9],
    at: { artist: [17, -4, -0.6], look: [3, -3.4], grunt: [-19.5, 11, E] },
    finds: [['photo', [-13, 12], 'revive', 2]],
  },

  // ---------- 4F Training Center: a practice court and an equipment store ----------
  silph_4f: {
    rooms: {
      entry: [-6, 10, 9, 20, 'foyer'],
      court: [-13, -11, 13, 5, 'court', { hero: [0, -3], lane: [[0, 5], [0, -3], [7, -11]] }],
      supply: [-28, -11, -18, 1, 'supply'],
      lockers: [18, -11, 28, -1, 'lockers', { isle: 'lockers' }],
    },
    halls: [['entry', 'court', 0], ['court', 'supply', -4]],
    pads: [[[10.5, 2.5], [20.5, -3.5]]],
    down: ['entry', 0], up: ['court', 7], lift: ['entry', 6],
    at: { supply: [-25.5, -8, 0.5], coach: [-8, 2.5, 0.8], look: [-9.5, -9.3] },
    finds: [['supply', [-25.5, -8], 'hyperpotion', 3], ['lockers', [26, -9], 'maxpotion', 1, 'A locker left ajar. Inside, a towel, a whistle and something better.']],
  },

  // ---------- 5F Prototype Lab: assembly line and a test chamber behind a shutter ----------
  silph_5f: {
    rooms: {
      entry: [-22, 5, -8, 16, 'foyer'],
      works: [-20, -14, 0, 0, 'works', { hero: [-10, -9], lane: [[-14, 0], [-13, -4], [0, -7]] }],
      test: [5, -14, 21, -1, 'test', { hero: [12, -5] }],
      store: [5, 4, 17, 14, 'vault', { isle: 'store' }],
    },
    halls: [['entry', 'works', -14], ['works', 'test', -7, 'main']],
    pads: [[[-3, -2.5], [8, 11.5]]],
    down: ['entry', -14], up: ['test', 17], lift: ['entry', -19],
    at: { tech: [-17, -3, 0.8], sci: [14, 7, W] },
    finds: [['store', [15, 12], 'rarecandy', 1, 'A crate marked "FAILED PROTOTYPES". One of them is clearly a sweet.']],
    places: [['secret', [11, 9], 'Reject Store', 'Where the prototypes that bounced away ended up']],
  },

  // ---------- 6F Data Center: server aisles around a glowing core ----------
  silph_6f: {
    rooms: {
      entry: [-6, 8, 9, 18, 'foyer'],
      core: [-12, -11, 12, 3, 'core', { hero: [0, -4], lane: [[0, 3], [-5, 0], [-9, -7]] }],
      ops: [17, -11, 29, 1, 'ops', { isle: 'east' }],
      tapes: [-28, -11, -17, -1, 'tapes'],
    },
    halls: [['entry', 'core', 0], ['core', 'tapes', -4, 'side']],
    pads: [[{ at: [-9, -8], land: [-8, -5.6] }, { at: [20, -1.5], land: [22, -3.2] }]],
    down: ['entry', 0], up: ['ops', 25], lift: ['entry', 6],
    at: { admin: [8, 0.5, -0.7], look: [0, -0.8], sci: [-25, -8, E] },
    finds: [['tapes', [-26, -3], 'moonstone', 1, 'A backup tape labelled "DO NOT ERASE". Something heavy rattles inside the case.']],
  },

  // ---------- 8F Management Suites: a long gallery between offices ----------
  silph_8f: {
    rooms: {
      entry: [-26, 5, -12, 15, 'foyer'],
      gallery: [-24, -6, 12, 0, 'promenade'],
      suite: [0, -22, 14, -11, 'suite', { hero: [5, -17] }],
      office: [-24, -22, -11, -11, 'exec'],
      library: [-5, 5, 9, 15, 'library'],
    },
    halls: [['entry', 'gallery', -18], ['gallery', 'suite', 7], ['gallery', 'office', -18, 'side'], ['gallery', 'library', 2]],
    down: ['entry', -18], up: ['suite', 10.5], lift: ['entry', -23],
    at: { manager: [3, -14, 0.5], grunt: [-21, -19, E], look: [-6, -4.5] },
    finds: [['office', [-13, -20], 'nugget', 1, 'The manager\'s "emergency fund" is taped under a stack of expense reports.'], ['library', [7, 13], 'ether', 2]],
  },

  // ---------- 9F Staff Lounge: an indoor garden and a nap room ----------
  silph_9f: {
    rooms: {
      entry: [5, 7, 19, 17, 'foyer'],
      garden: [-10, -13, 18, 2, 'garden', { hero: [4, -5.5], lane: [[13, 2], [11, -6], [-3, -10.5], [-6, -13]] }],
      nap: [-25, -13, -15, -2, 'nap'],
      games: [-12, 7, 1, 17, 'games', { isle: 'games' }],
    },
    halls: [['entry', 'garden', 13], ['garden', 'nap', -7]],
    pads: [[[-7, -0.5], [-1.5, 9.5]]],
    down: ['entry', 13], up: ['garden', -6], lift: ['entry', 8],
    at: { heal: [-20.5, -9.5, 0.4], barista: [14.5, -10.3, -0.4] },
    finds: [['games', [-10, 15], 'maxrevive', 1, 'The high-score prize, still in its box under the arcade cabinet.']],
    places: [['secret', [-5.5, 12], 'Secret Game Room', 'Officially, this room does not exist']],
  },

  // ---------- 10F Security Floor: a checkpoint and the command room ----------
  silph_10f: {
    rooms: {
      entry: [-6, 9, 9, 19, 'foyer'],
      check: [-14, -6, 14, 4, 'checkpoint', { lane: [[0, 4], [0, -6]] }],
      command: [-10, -23, 10, -11, 'command', { hero: [-3, -17] }],
      armoury: [19, -8, 29, 3, 'armoury'],
    },
    halls: [['entry', 'check', 0], ['check', 'command', 0, 'main'], ['check', 'armoury', -1, 'side']],
    down: ['entry', 0], up: ['command', 6], lift: ['entry', 6],
    at: { grunt: [-4.5, 0.5, E], guard: [-11.5, 1.5, 0.8], look: [-3, -14] },
    finds: [['armoury', [27, -6], 'maxpotion', 2, 'An evidence locker tagged "CONFISCATED". You decide to return it to circulation.']],
  },
};

export const AREAS = Object.fromEntries(Object.entries(SPECS).map(([id, s]) => [id, floor(id, s)]));
