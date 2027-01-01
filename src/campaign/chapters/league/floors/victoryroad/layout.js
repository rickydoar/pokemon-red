import { N, S, E, W, keepClear } from '../../shared.js';
import { stairs } from '../../../../dungeons/kit.js';

// The two upper floors of Victory Road. Each has an empty trial hall on the main path,
// kept clear for a later Strength puzzle.

const path = (pts, w = 3.2) => ({ path: pts, w });
const room = (x, z, r) => ({ disc: [x, z, r] });
const pass = (a, b, w = 1.8) => ({ path: [a, b], w, sharp: true });
const exit = (at, yaw, more) => ({ at, yaw, r: 2, back: 4, ...more });

/** A 20 x 20 m trial hall centred on (x, z). The way in and the narrow way out are given as offsets along each wall. */
function hall(id, x, z, entry, out, purpose) {
  const H = 10;
  return {
    ground: [{ rect: [x, z, H, H, 0, 0.6], hall: true }, pass([entry[0], entry[1]], [entry[2], entry[3]], 2.4), pass([out[0], out[1]], [out[2], out[3]], 1.8)],
    site: {
      id, kind: 'strength', at: [x, z], size: [20, 20], entry: entry.slice(4), exit: out.slice(4), exitW: 3.6, purpose,
      note: `Square hall of bare floor, walls on the edges of the site. The way in is 4.8 m wide; the narrow way out runs on to (${out[2]}, ${out[3]}). No wild encounters inside.`,
      allow: [],
    },
  };
}
const inSite = (s, x, z, m = 0) => Math.abs(x - s.at[0]) < s.size[0] / 2 + m && Math.abs(z - s.at[1]) < s.size[1] / 2 + m;
/** A spur that stays narrow until it opens into a round chamber. */
const spur = (pts, [x, z, r]) => { const [a, b] = pts[pts.length - 1], l = Math.hypot(x - a, z - b), k = Math.min(0.9, (r + 0.5) / l); return [...pts, [x + (a - x) * k, z + (b - z) * k], [x, z, r]]; };
const wildAway = (quiet, site) => (x, z) => !inSite(site, x, z, 1) && !quiet.some(([a, b, r]) => Math.hypot(x - a, z - b) < r);

const BASE = {
  name: 'Victory Road', biome: 'cave', music: 'cave', habitat: 'cave', cave: true, center: 'v_center', spotLook: 'cave',
  shell: { floor: 0x8a7a68, wall: 0x6e625a, trim: 0x4a403a, bg: 0x0c0a0a },
};

// ---------------------------------------------------------------- 2F
// The roost keeps the shape it had on 1F, shifted by (OX, OZ).
const OX = 10, OZ = 34, sh = ([x, z, r]) => (r === undefined ? [x + OX, z + OZ] : [x + OX, z + OZ, r]);

const H2 = hall('lg_fl_vr2hall', 8, -6, [4, 3, 4, 9, 4, 4], [12, -15, 12, -22, 12, -16], 'Strength boulder puzzle that opens the way to the stair up to 3F');

export const VR2 = {
  id: 'victoryroad_2f', floor: '2F',
  back: [-8, 31], next: [12, -30],
  ember: sh([-46, -30, 10]),
  site: H2.site,
  // lava chasms beside the way from the landing to the fork and north of the roost tunnel
  chasm: [[-19, 22, 5.5], [3, 28, 4.5], [-9, 1, 4.5]],
  spots: {
    moltres: sh([-48, -32, 1.2]),
    t1: [20.5, 21, 2.4],
    watcher: [-3.5, 13.5, 1.9],
    cairn: [-11.8, 24.5, 1.0],
  },
};

const vr2 = {
  ...BASE, floorTitle: 'Cinder Gallery',
  ground: [
    room(-8, 26, 5.5), pass([-8, 27], [-8, 31.5], 3),
    path([[-8, 24], [-8, 20], [-4, 17], [0, 15]], 3),
    room(0, 15, 5),
    path([[0, 14], [3, 11], [4, 9]], 3),
    ...H2.ground,
    room(12, -25.5, 5), pass([12, -26], [12, -30.5], 3),
  ],
  trails: [
    { id: 'lg_fl_ember', kind: 'spur', w: 3, pts: spur([[-2, 14], [-10, 11], [-20, 12]], [-36, 4, 10]) },
    { id: 'lg_fl_kiln', kind: 'spur', w: 2.6, pts: spur([[3, 16], [9, 18]], [19, 19, 5.5]), name: 'Old Kiln', sub: 'Where the builders fired their bricks' },
    { id: 'lg_fl_ash', kind: 'hidden', w: 2, pts: spur([[15, -25], [20, -26]], [27, -30, 4]), name: 'Ashfall Nook', sub: 'Warm cinders drift down from above' },
  ],
  exits: stairs(VR2.id, exit(VR2.back, N), exit(VR2.next, S)),
  places: [
    { id: 'lg_fl_vr2place', at: [8, -6], r: 10, name: 'Hall of Embers', sub: 'An empty trial floor, swept clean' },
    // named on arrival, but kept off the map so it doesn't point out Moltres
    { id: 'lg_fl_ember', at: [-36, 4], r: 9, name: 'Ember Roost', sub: 'The air shimmers with heat', map: false },
  ],
  enc: [['machoke', 44, 48, 3], ['graveler', 44, 47, 3], ['rapidash', 45, 48, 2], ['marowak', 44, 48, 2], ['golbat', 44, 48, 2], ['onix', 45, 48, 2], ['golem', 46, 48, 1]],
  wild: wildAway([[-8, 28, 10], [12, -27, 10], [-36, 4, 15]], H2.site), wildRate: 0.25,
  roam: [[-14, 11.5, 1.5], [-5, 18, 1.5]],
  finds: [
    { id: 'lg_fl_f_kiln', at: [21, 16.5], item: 'firestone', n: 1, hide: 'rock' },
    { id: 'lg_fl_f_ash', at: [27.5, -30.5], item: 'maxrevive', n: 2, hide: 'mound' },
  ],
  sites: [H2.site],
  keep: keepClear(VR2.spots, 2.5),
};

// ---------------------------------------------------------------- 3F
const H3 = hall('lg_fl_vr3hall', -4, 0, [5, 4, 10, 4, 6, 4], [-8, -9, -8, -15, -8, -10], 'Strength boulder puzzle that opens the way to the stair out to Indigo Plateau');

export const VR3 = {
  id: 'victoryroad_3f', floor: '3F',
  back: [10, 28], next: [-3, -37],
  site: H3.site,
  lift: [11, 22], // where the hoist sets the player down
  spots: {
    t5: [-9.5, -18.5, 1.2],
    t6: [-0.6, -25.5, W],
    t1: [29, 0, 2.2],
    spring: [-5, 20.5, 0.6],
    hoist: [17.5, 24, W],
    keeper: [6.8, 23.5, 1.3],
    lookout: [-21, -28.5, 0.5],
  },
};

const vr3 = {
  ...BASE, floorTitle: 'Windswept Heights',
  ground: [
    room(10, 23, 5.5), pass([10, 24], [10, 28.5], 3),
    path([[10, 21], [12, 16], [16, 11], [15, 6], [10, 4]], 3.2),
    room(16, 9, 4.5),
    ...H3.ground,
    room(-7, -19, 5.5),
    path([[-7, -20], [-3.5, -24], [-3, -29]], 3.6),
    room(-3, -31, 7), pass([-3, -32], [-3, -38], 3),
  ],
  trails: [
    { id: 'lg_fl_hoistway', kind: 'spur', w: 2.6, pts: [[13, 23.5], [17, 24, 3.6]] },
    { id: 'lg_fl_spring', kind: 'spur', w: 2.6, pts: spur([[11, 17], [5, 17.5]], [-4, 22, 5]), name: 'Summit Spring', sub: 'Snowmelt, clear and cold' },
    { id: 'lg_fl_dojo', kind: 'spur', w: 2.6, pts: spur([[18, 9], [22, 7]], [28, 1, 5.5]), name: 'Training Ledge', sub: 'Wind whistles through the cracks' },
    { id: 'lg_fl_lookout', kind: 'hidden', w: 2, pts: spur([[-11, -20], [-14, -22]], [-21, -26.5, 4.5]), name: 'Sky Window', sub: 'A glimpse of the clouds below' },
  ],
  exits: stairs(VR3.id, exit(VR3.back, N), exit(VR3.next, S, { label: 'Climb to Indigo Plateau' })),
  liftAt: [VR3.lift[0], VR3.lift[1], N],
  places: [{ id: 'lg_fl_vr3place', at: [-4, 0], r: 10, name: 'Hall of Gales', sub: 'The last trial floor stands empty' }],
  enc: [['machoke', 45, 48, 3], ['golem', 46, 48, 2], ['golbat', 45, 48, 3], ['onix', 45, 48, 2], ['rhydon', 46, 48, 1.5], ['venomoth', 45, 47, 2], ['machamp', 47, 48, 0.8]],
  wild: wildAway([[11, 25, 11], [-3, -29, 14], [-4, 22, 7]], H3.site), wildRate: 0.25,
  roam: [[14, 13, 1.5]],
  finds: [
    { id: 'lg_fl_f_spring', at: [-2.5, 23.5], item: 'maxrevive', n: 1 },
    { id: 'lg_fl_f_dojo', at: [30.5, 3], item: 'maxpotion', n: 2, hide: 'crate' },
    { id: 'lg_fl_f_sky', at: [-23, -25.5], item: 'rarecandy', n: 2, hide: 'crystal' },
  ],
  sites: [H3.site],
  keep: keepClear(VR3.spots, 2.5),
};

// The lower end of the hoist, in the entrance hall of 1F.
export const VR1 = { hoist: [-5.5, 57.5, E], lift: [-2, 56, E], nest: [-48, -32, 1.2] };

export const FLOORS3 = { [VR2.id]: VR2, [VR3.id]: VR3 };
export const areas = { [VR2.id]: vr2, [VR3.id]: vr3 };
