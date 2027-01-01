import { N, S, E, toward } from '../../util.js';
import { stairs } from '../../../../dungeons/kit.js';
import old from '../../layout/seafoam.js';

// Floor plans of the upper Seafoam Islands. `SPOTS` holds every anchor the story uses;
// scene/plans.js tells the scenery how to carve and dress each floor.

export const HOIST = 'cin_fl_s_hoist';

export const SPOTS = {
  seafoam_1f: {
    enter: [0, 30], down: [14, -27],
    guide: toward(3.6, 21.5, 0, 25),
    hoist: [-18, 25, E], hoistAt: [-14, 25, E],
    seel: toward(-12.5, 6, -8, 6),
    boat: [28, 8],
    tide: [-16, -20.5],
  },
  seafoam_b1: {
    enter: [-18, 26], down: [12, -30],
    listener: toward(-21, 17, -17, 20),
    trainer: toward(21, 17, 16, 13),
    chime: [-35.5, 5],
  },
  seafoam_b2: {
    enter: [0, 36], down: [-10, -25],
    hilde: toward(14.5, 22.5, 9, 26),
    fire: [17.5, 26],
    mason: toward(-4.5, 20.5, 0, 24),
    pit: [-22.5, 24],
    log: [5, 27],
  },
  seafoam_b3: {
    enter: [18, 31], down: [-31, -25],
    angler: toward(11, 21.5, 11, 14),
    trainer: toward(-12, 24, -6, 25),
    hoist: [-10, -37, S], hoistAt: [-10, -32.5, S],
    slowpoke: toward(-38, -8, -33, -11),
    gauge: [22, 23.5],
  },
};

const F1 = SPOTS.seafoam_1f, B1 = SPOTS.seafoam_b1, B2 = SPOTS.seafoam_b2, B3 = SPOTS.seafoam_b3;

/** Ice run on B1F: slick ice along a side loop that carries the player across in either direction.
 *  Each end lets go beyond the point where the other direction catches. */
export const CHUTE = { path: [[-11, -1], [-11, -5], [-11, -12], [-8, -17], [-2, -19], [3, -19], [7, -19]], r: 2.4 };

const site = (id, [x, z], entry, exit, purpose, note) => ({ id, kind: 'strength', at: [x, z], size: [20, 20], entry, exit, exitW: 3.6, purpose, note, allow: [] });
const chamber = ([x, z]) => ({ rect: [x, z, 11, 11, 0, 3] });

const SITE2 = site('cin_fl_s_site2', [0, 0], [0, 10], [4, -10],
  'Strength boulder puzzle on the main path of B2F.',
  'Entered from the south through a 6 m passage. The only way on is a straight 3.6 m passage running 11 m north from the exit. The survey camp and the side room lie south of the entry.');
const SITE3 = site('cin_fl_s_site3', [-4, -8], [0, 2], [-14, -12],
  'Strength boulder puzzle on the main path of B3F, beside the channels that feed the torrent below.',
  'Entered from the south through a 6 m passage. The only way on is a straight 3.6 m passage running 9 m west from the exit. The hoist back to 1F lies beyond the exit, so it opens only once this chamber has been crossed.');

const inSite = (s, x, z, m = 0) => Math.abs(x - s.at[0]) < s.size[0] / 2 + m && Math.abs(z - s.at[1]) < s.size[1] / 2 + m;

function floor(id, { back, next, quiet = [], sites, ...o }) {
  const sp = SPOTS[id];
  const calm = [[...sp.enter, 10], [...sp.down, 9], ...quiet];
  return {
    name: 'Seafoam Islands', cave: true, biome: 'ice', music: 'cave', habitat: 'cave',
    shell: old.shell, cam: old.cam, env: old.env,
    exits: stairs(id, { at: sp.enter, yaw: back, r: 1.8, back: 4 }, { at: sp.down, yaw: next, r: 1.8, back: 4 }),
    wild: (x, z) => !calm.some(([a, b, r]) => Math.hypot(x - a, z - b) < r) && !sites?.some((s) => inSite(s, x, z)),
    wildRate: 0.25,
    ...(sites ? { sites } : {}),
    ...o,
  };
}

export const areas = {
  seafoam_1f: floor('seafoam_1f', {
    back: N, next: S,
    exits: stairs('seafoam_1f', { at: F1.enter, yaw: N, r: 1.8, back: 4, label: 'Leave the Seafoam Islands' }, { at: F1.down, yaw: S, r: 1.8, back: 4 }),
    env: { ...old.env, fog: 0x124a70, ambSky: [0.22, 0.32, 0.5], horizon: 0x50a0c8 },
    liftAt: F1.hoistAt,
    ground: [
      { path: [[0, 30], [0, 22]], w: 3.5 },
      { oval: [0, 22, 7, 5.5] },
      // main way round the west shore of the tide pool
      { path: [[0, 20], [-8, 14], [-10, 4], [-4, -6], [6, -11], [13, -17], [14, -27]], w: 3.2 },
      { oval: [-10, 6, 5, 6] },
      { oval: [13, -18, 5, 4.5] },
      // east shore
      { path: [[3, 20], [11, 14], [13, 4], [9, -5], [6, -11]], w: 2.8 },
      // hoist alcove
      { path: [[-4, 23], [-10, 25], [-15, 25, 4.5]], w: 2.6 },
      // wreck cove
      { path: [[13, 5], [19, 10], [25, 9, 5]], w: 2.6 },
      // tide-mark nook
      { path: [[-4, -7], [-9, -14], [-14, -18, 4.5]], w: 2.5 },
    ],
    solids: [[-19.5, 25, 2]],
    places: [{ id: 'cin_fl_s_pool', at: [-10, 6], r: 6, name: 'Brine Pool', sub: 'The tide breathes in and out under the ice' }],
    enc: [['seel', 35, 38, 24], ['psyduck', 35, 38, 16], ['zubat', 34, 37, 14], ['golbat', 37, 39, 8], ['kingler', 36, 39, 12], ['slowpoke', 35, 38, 14], ['staryu', 35, 38, 8]],
    wildRate: 0.22,
    roam: [[-9, 10, 2], [12, 8, 1.5]],
    quiet: [[-15, 25, 7]],
    finds: [
      { id: 'cin_fl_s_f1', at: [26, 12], item: 'hyperpotion', n: 2 },
      { id: 'cin_fl_s_f2', at: [-16, -16], item: 'waterstone', hide: 'shell', text: 'Something glints blue beneath a frosted shell…' },
    ],
  }),

  seafoam_b1: floor('seafoam_b1', {
    back: N, next: S,
    env: { ...old.env, fog: 0x1c2c78 },
    ground: [
      { path: [[-18, 26], [-18, 16], [-12, 7], [-2, 3], [8, 0], [13, -8], [12, -18], [12, -30]], w: 3.2 },
      { oval: [-18, 18, 6, 5] },
      { oval: [0, 2, 9, 7.5] },
      { disc: [0, 1.5, 2.6], cut: true },
      { oval: [12, -20, 5.5, 5] },
      // skater's rink
      { path: [[5, 5], [11, 12], [19, 16, 6.5]], w: 2.8 },
      // ice chute
      { path: [[-11, 5], [-11, -12], [-8, -17], [-2, -19], [10, -19]], w: 2.6 },
    ],
    trails: [
      { id: 'cin_fl_s_chimes', kind: 'hidden', w: 2.2, pts: [[-17, 11], [-24, 10], [-28, 5], [-33, 3, 5]], name: 'Chime Hollow', sub: 'Every icicle here rings a different note' },
    ],
    places: [{ id: 'cin_fl_s_gallery', at: [-5, 4], r: 8, name: 'Hall of Chandeliers', sub: 'A thousand icicles hang overhead' }],
    enc: [['seel', 36, 39, 22], ['golbat', 37, 40, 18], ['slowpoke', 36, 39, 14], ['cloyster', 38, 40, 10], ['dewgong', 39, 41, 8], ['jynx', 38, 40, 6], ['psyduck', 36, 39, 10]],
    roam: [[-6, 4, 1.2], [13, -10, 1.5]],
    quiet: [[-33, 3, 7]],
    finds: [
      { id: 'cin_fl_s_f3', at: [23, 13.5], item: 'ultraball', n: 3 },
      { id: 'cin_fl_s_f4', at: [-35, 1], item: 'rarecandy', hide: 'crystal', text: 'One crystal hums lower than the rest. Something is tucked inside…' },
    ],
  }),

  seafoam_b2: floor('seafoam_b2', {
    back: N, next: E,
    env: { ...old.env, fog: 0x1e3458 },
    ground: [
      { path: [[0, 36], [0, 24], [0, 8]], w: 3 },
      { oval: [0, 24, 8, 6] },
      // survey camp
      { path: [[5, 25], [10, 26], [15, 25, 5.5]], w: 2.8 },
      // old pit
      { path: [[-5, 24], [-12, 28], [-19, 25, 5]], w: 2.6 },
      chamber(SITE2.at),
      { path: [[4, -8], [4, -21]], w: 1.8, sharp: true },
      { path: [[4, -21], [1, -25], [-10, -25]], w: 3 },
      { oval: [-1, -25, 7, 4] },
    ],
    sites: [SITE2],
    solids: [[...B2.fire, 0.8]],
    places: [
      { id: 'cin_fl_s_camp', at: [14, 25], r: 6, name: 'Survey Camp', sub: 'Tents pitched against the cold' },
      { id: 'cin_fl_s_shelf', at: [0, 6], r: 7, name: 'The Shelf', sub: 'Old grooves score the floor' },
    ],
    enc: [['seel', 37, 40, 18], ['golbat', 38, 41, 18], ['graveler', 38, 41, 12], ['slowbro', 39, 42, 8], ['dewgong', 39, 42, 12], ['cloyster', 38, 41, 10], ['machoke', 38, 41, 8]],
    roam: [[-12, 28, 1.2]],
    quiet: [[15, 25, 8]],
    finds: [
      { id: 'cin_fl_s_f5', at: [-19, 28], item: 'revive', n: 2, hide: 'rock' },
      { id: 'cin_fl_s_f6', at: [3.5, -26.5], item: 'ether' },
      { id: 'cin_fl_s_f9', at: [15, 28], item: 'hyperpotion', n: 3 },
    ],
  }),

  seafoam_b3: floor('seafoam_b3', {
    back: N, next: S,
    env: { ...old.env, fog: 0x142878, ambSky: [0.2, 0.26, 0.55] },
    liftAt: B3.hoistAt,
    ground: [
      { path: [[18, 31], [18, 24], [11, 23], [4, 21]], w: 3 },
      { oval: [17, 24.5, 6.5, 4.5] },
      // ice bridge over the channel
      { path: [[4, 22], [3, 13], [0, 0]], w: 3, sharp: true },
      // skater's floe
      { path: [[6, 22], [-3, 25], [-11, 24, 5]], w: 2.6 },
      chamber(SITE3.at),
      { path: [[-12, -12], [-23, -12]], w: 1.8, sharp: true },
      { path: [[-23, -12], [-29, -16], [-31, -25]], w: 3 },
      { oval: [-27, -15, 4.5, 4] },
      // hoist alcove, beyond the chamber
      { path: [[-27, -17], [-21, -29], [-10, -34, 4.5]], w: 2.5 },
      // driftwood nook
      { path: [[-28, -14], [-32, -10], [-37, -7, 4]], w: 2.4 },
    ],
    sites: [SITE3],
    solids: [[-10, -38.5, 2]],
    places: [{ id: 'cin_fl_s_channels', at: [3, 13], r: 6, name: 'Glasswater Crossing', sub: 'The current still runs beneath the ice' }],
    enc: [['seel', 38, 41, 16], ['dewgong', 40, 42, 16], ['slowbro', 40, 42, 10], ['golbat', 38, 42, 14], ['cloyster', 39, 42, 12], ['jynx', 39, 42, 8], ['golduck', 40, 42, 8]],
    wildRate: 0.28,
    roam: [[-2, 25, 1], [8, 22, 1]],
    quiet: [[-10, -34, 7]],
    finds: [
      { id: 'cin_fl_s_f7', at: [-13, 27], item: 'maxpotion' },
      { id: 'cin_fl_s_f8', at: [-37, -4.8], item: 'fullheal', n: 3, hide: 'mound', text: 'A drift of snow hides a frozen satchel…' },
    ],
  }),
};
