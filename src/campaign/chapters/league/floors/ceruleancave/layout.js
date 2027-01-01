import { N, S, E, keepClear } from '../../shared.js';
import { stairs } from '../../../../dungeons/kit.js';

// The two upper floors of Cerulean Cave. 1F is the crystal mouth, 2F a cavern split by a sunken lake.

const path = (pts, w = 3) => ({ path: pts, w });
const room = (x, z, r) => ({ disc: [x, z, r] });
const exit = (at, yaw, more) => ({ at, yaw, r: 2, back: 4, ...more });
/** A spur that stays narrow until it opens into a round chamber. */
const spur = (pts, [x, z, r]) => { const [a, b] = pts[pts.length - 1], l = Math.hypot(x - a, z - b), k = Math.min(0.9, (r + 0.5) / l); return [...pts, [x + (a - x) * k, z + (b - z) * k], [x, z, r]]; };
const wildAway = (quiet) => (x, z) => !quiet.some(([a, b, r]) => Math.hypot(x - a, z - b) < r);

const BASE = {
  name: 'Cerulean Cave', biome: 'cave', music: 'cave', habitat: 'cave', cave: true, center: 'c_center', spotLook: 'cave',
  shell: { floor: 0x6a6a88, wall: 0x4e4c70, trim: 0x8a70d0, bg: 0x07060f },
};

// ---------------------------------------------------------------- 1F
const WAY1 = [[0, 27], [0, 20], [-8, 13], [-12, 5], [-6, -3], [5, -5], [11, -12], [8, -20], [8, -25]];

export const CC1 = {
  id: 'ceruleancave_1f', floor: '1F',
  back: [0, 30], next: [8, -27], way: WAY1,
  lift: [-2, 23],
  pools: [[4, 8, 5.5, 0x30d8e0], [-22, -8, 8, 0x38b8ff], [24, -20, 8, 0x4a6cff], [-16, 28, 7, 0x30d8e0]],
  spots: {
    aide: [3.6, 23.5, -1.3],
    gate: [-5.2, 24, E],
    t1: [19, 10, 0.9],
    journal: [-27, 9, 1.2],
  },
};

const cc1 = {
  ...BASE,
  ground: [
    room(0, 25, 6.5),
    path(WAY1),
    room(-11, 6, 5), room(5, -5, 4.5),
    room(8, -23, 5),
  ],
  trails: [
    { id: 'lg_fl_ccglow', kind: 'loop', w: 2.8, pts: [[3, 21], [11, 18], [15, 14], [18, 9, 5], [17.5, 3.5], [14, -1], [8, -4]], name: 'Glowcap Hollow', sub: 'Spores drift like slow snow' },
    { id: 'lg_fl_cccamp', kind: 'spur', w: 2.6, pts: spur([[-14, 6], [-18, 8]], [-26, 10, 5]), name: 'Abandoned Camp', sub: 'The lanterns here went out long ago' },
    { id: 'lg_fl_ccgeode', kind: 'hidden', w: 2, pts: spur([[-6, -4], [-8, -11]], [-13, -19, 4.5]), name: 'Geode Heart', sub: 'Inside a single hollow crystal' },
  ],
  exits: stairs(CC1.id, exit(CC1.back, N, { label: 'Leave Cerulean Cave' }), exit(CC1.next, S)),
  liftAt: [CC1.lift[0], CC1.lift[1], E],
  enc: [['golbat', 54, 58, 4], ['parasect', 54, 58, 3], ['magneton', 55, 59, 2], ['electrode', 55, 59, 2], ['venomoth', 54, 58, 2], ['dugtrio', 55, 59, 2], ['kadabra', 54, 57, 1.5]],
  wild: wildAway([[0, 26, 12], [8, -24, 10]]), wildRate: 0.25,
  roam: [[-11, 6, 2], [5, -5, 1.5]],
  finds: [
    { id: 'lg_fl_f_cccamp', at: [-26, 12.5], item: 'ultraball', n: 5, hide: 'crate' },
    { id: 'lg_fl_f_ccgeode', at: [-13.5, -19.5], item: 'nugget', n: 2, hide: 'crystal' },
  ],
  keep: keepClear(CC1.spots, 2.5),
};

// ---------------------------------------------------------------- 2F
// The lake runs east to west across the whole cavern. For now its middle is a ford of shallows.
const LAKE = { x: 0, z: 0, hw: 10, hd: 7, y: -0.45, dip: 0.8 };
const ease = (t) => { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t); };
/** How far the bed of the ford has sunk at a point, 0 on its shores and 1 a few steps in. */
export const fordK = (x, z) => ease((LAKE.hd + 1.4 - (0.5 + 0.5 * Math.sin(x * 0.55 + (z > 0 ? 0 : 2)) * Math.cos(x * 0.23)) * 1.3 - Math.abs(z - LAKE.z)) / 3.2);
const fordY = (x, z) => -LAKE.dip * fordK(x, z);

const SITE = {
  id: 'lg_fl_cclake', kind: 'surf', at: [LAKE.x, LAKE.z], size: [LAKE.hw * 2, LAKE.hd * 2],
  entry: [0, 9], exit: [0, -9], exitW: 20,
  purpose: 'Surf crossing of the sunken lake, the only way from the south half of 2F to the stair down to B1F',
  note: 'The site is the crossable stretch of the lake, x -10..10 and z -7..7, now a ford of shallows over open ground. '
    + 'South shore (entry side) at z = 7, north shore (exit side) at z = -7, each 20 m wide. Deeper scenery water continues east and west of it. '
    + 'To make it a surf crossing, put `water` and `surf` from this site on the area and drop `floorY`; the scenery then draws deep water.',
  water: [{ rect: [LAKE.x, LAKE.z, LAKE.hw + 2, LAKE.hd] }],
  surf: [{ rect: [LAKE.x, LAKE.z, LAKE.hw, LAKE.hd + 3] }],
  waterY: LAKE.y,
  extent: [-LAKE.hw, -LAKE.hd, LAKE.hw, LAKE.hd],
  shores: { south: { at: [0, 9], edge: [[-10, 7], [10, 7]] }, north: { at: [0, -9], edge: [[-10, -7], [10, -7]] } },
  allow: [],
};

export const CC2 = {
  id: 'ceruleancave_2f', floor: '2F',
  back: [-14, 29], next: [12, -31], lake: LAKE, site: SITE,
  way: [[-14, 26], [-14, 21], [-8, 15], [0, 11], [0, 0], [0, -11], [7, -15], [12, -21], [12, -28]],
  pools: [[-24, 15, 5, 0x4a6cff], [26, -20, 7, 0x6a5cff], [-4, -27, 7, 0xa05cff]],
  spots: {
    well: [16, 21, -2.6],
    t1: [-18, -18, -2.4],
    angler: [5.5, 11, -2.8],
    gauge: [-6.5, 10.5, 0.4],
  },
};

const cc2 = {
  ...BASE,
  ground: [
    room(-14, 25, 5),
    path([[-14, 24], [-13, 19], [-8, 15], [-2, 12]]),
    { rect: [0, 0, LAKE.hw, LAKE.hd + 3] },
    { oval: [0, 10, 10, 4] }, { oval: [0, -10, 10, 4] },
    path([[2, -11], [7, -15], [12, -21], [12, -26]]),
    room(10, -18, 4.5),
    room(12, -27, 5),
  ],
  trails: [
    { id: 'lg_fl_ccwell', kind: 'spur', w: 2.6, pts: spur([[8, 11], [11, 13]], [15, 20, 5]), name: 'Stillwater Well', sub: 'The humming stops at the water\'s edge' },
    { id: 'lg_fl_ccshelf', kind: 'spur', w: 2.6, pts: spur([[-8, -11], [-11, -13]], [-18, -19, 5]), name: 'Drowned Shelf', sub: 'Old tide marks ring the walls' },
    { id: 'lg_fl_ccgrotto', kind: 'hidden', w: 2, pts: spur([[-17, 23], [-22, 25]], [-29, 30, 4.5]), name: 'Echoing Grotto', sub: 'Something here remembers your footsteps' },
  ],
  exits: stairs(CC2.id, exit(CC2.back, N), exit(CC2.next, S)),
  floorY: fordY,
  places: [{ id: 'lg_fl_cclakeplace', at: [0, 0], r: 10, name: 'Sunken Lake', sub: 'Light wells up from far below' }],
  enc: [['golduck', 55, 60, 3], ['slowbro', 56, 60, 3], ['golbat', 55, 60, 3], ['rhydon', 56, 60, 2], ['hypno', 56, 60, 2], ['marowak', 56, 60, 2], ['wigglytuff', 55, 59, 1.5]],
  wild: (x, z) => Math.abs(z) > LAKE.hd + 1 && wildAway([[-14, 26, 10], [12, -28, 10], [15, 20, 7]])(x, z), wildRate: 0.25,
  roam: [[-9, 16, 1.5], [10, -18, 1.5]],
  finds: [
    { id: 'lg_fl_f_ccwell', at: [13, 19.5], item: 'maxrevive', n: 2 },
    { id: 'lg_fl_f_ccshelf', at: [-20, -21], item: 'maxpotion', n: 3, hide: 'shell' },
    { id: 'lg_fl_f_ccgrotto', at: [-29.5, 30.5], item: 'maxrevive', n: 2, hide: 'crystal' },
  ],
  sites: [SITE],
  mapPaint(g) { g.fillStyle = 'rgba(70,150,230,0.55)'; g.fillRect(-LAKE.hw, -LAKE.hd, LAKE.hw * 2, LAKE.hd * 2); },
  keep: keepClear(CC2.spots, 2.5),
};

// The lower end of the warp crystal, in the entrance chamber of B1F.
export const CCB1 = { gate: [-5, 51, E], lift: [-1.5, 50, E] };

export const UPPER = { [CC1.id]: CC1, [CC2.id]: CC2 };
export const areas = { [CC1.id]: cc1, [CC2.id]: cc2 };
