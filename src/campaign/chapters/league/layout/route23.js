import { smooth, clamp } from '../../../../core.js';
import { N, S, block, keepClear } from '../shared.js';

// Route 23: the League gate in the south, a lake crossing, then four badge checkpoints
// climbing north through a canyon to the mouth of Victory Road.

// Each checkpoint inspects two badges. The road runs due north through every one of them.
const CHECKS = [
  { at: [-6, 36], y: 0, badges: ['boulder', 'cascade'] },
  { at: [16, -14], y: 7, badges: ['thunder', 'rainbow'] },
  { at: [-12, -64], y: 14, badges: ['soul', 'marsh'] },
  { at: [8, -114], y: 21, badges: ['volcano', 'earth'] },
].map((c, i) => ({ ...c, i, id: 'lg_check' + (i + 1), flag: 'lg_check' + (i + 1), hw: 2.6, guard: [c.at[0] - 3.4, c.at[1] + 8, 1.3] }));

// Height of the road: level around each checkpoint, ramps in between.
const TOP = 25;
const STEPS = [...CHECKS.map((c) => [c.at[1], c.y]), [-156, TOP]];
export function climb(z) {
  if (z >= STEPS[0][0]) return 0;
  for (let i = 0; i < STEPS.length - 1; i++) {
    const [z0, y0] = STEPS[i], [z1, y1] = STEPS[i + 1];
    if (z >= z1) return y0 + (y1 - y0) * smooth(z0 - 11, z1 + 11, z);
  }
  return TOP;
}

const ROAD = [[0, 132], [0, 112], [2, 98], [2, 70], [-4, 58], [-6, 46], [-6, 26], [5, 11], [16, -4], [16, -24], [2, -39], [-12, -54], [-12, -74], [-2, -89], [8, -104], [8, -124], [0, -138], [0, -162]];

export const ROUTE23 = {
  road: ROAD,
  checks: CHECKS,
  lake: { x: 4, z: 84, rx: 48, rz: 11 },
  bridge: { x: 2, z0: 68, z1: 100, hw: 2.6, y: 0.3 },
  isle: [30, 84, 4.5],
  spots: {
    gatekeeper: [5, 124, -1.2],
    rival: [0, 108, S],
    sign: [-7, 118, 0.5],
    veteran: [-12, 66, 1.4],
    t1: [9, 14, -2.5],
    t2: [-1, -36, 2.3],
    t3: [-6, -91, 1.0],
    t4: [8, -134, -2.1],
    camper: [-44, -50, 1.6],
    hermit: [44, -88, -1.4],
    medic: [-6, -146, 1.2],
  },
};

const neck = (c) => ({ path: [[c.at[0], c.at[1] + 8], [c.at[0], c.at[1] - 8]], w: c.hw, sharp: true });
const apron = (c) => ({ disc: [c.at[0], c.at[1] + 10, 6.5] });
const after = (c) => ({ disc: [c.at[0], c.at[1] - 10, 5.5] });
const leg = (pts, w = 8) => ({ path: pts, w });
const between = (a, b, mid) => leg([[a.at[0], a.at[1] - 14], mid, [b.at[0], b.at[1] + 14]], 8);
const [c1, c2, c3, c4] = CHECKS;
const L = ROUTE23.lake, B = ROUTE23.bridge;

const ENC_LOW = [['fearow', 42, 45, 4], ['primeape', 42, 45, 4], ['arbok', 42, 45, 3], ['sandslash', 42, 45, 3], ['nidorina', 42, 44, 2]];
const ENC_HIGH = [['primeape', 44, 47, 4], ['sandslash', 44, 47, 3], ['fearow', 44, 47, 3], ['rapidash', 44, 47, 2], ['nidoking', 45, 47, 1], ['nidoqueen', 45, 47, 1]];

export default {
  name: 'Route 23', sub: 'The long climb to the League', biome: 'rock', music: 'route', habitat: 'mountain',
  theme: 'rocky', center: 'v_center',
  look: { hills: 34, woods: 0.45, trees: ['pine', 'pine', 'maple', 'pine'], bush: 'bush', rocks: 2.5, biome: { rocky: 0.55, autumn: 0.25 } },
  ground: [
    { oval: [0, 118, 14, 17] },
    leg([[0, 130], [0, 112], [2, 100]], 7),
    leg([[-16, 101], [2, 101], [20, 101]], 8),
    leg([[-16, 67], [2, 67], [20, 67]], 8),
    leg([[2, 66], [-4, 58], [-6, 50]], 8),
    between(c1, c2, [5, 11]),
    between(c2, c3, [2, -39]),
    between(c3, c4, [-2, -89]),
    leg([[8, -128], [0, -138], [0, -160]], 8),
    { disc: [0, -146, 11] },
    ...CHECKS.flatMap((c) => [neck(c), apron(c), after(c)]),
  ],
  water: [{ oval: [L.x, L.z, L.rx, L.rz] }],
  surf: [{ oval: [L.x, L.z, L.rx + 4, L.rz + 4] }],
  surfEnc: [['golduck', 42, 46, 4], ['slowbro', 42, 46, 3], ['kingler', 42, 46, 3], ['gyarados', 44, 47, 1]],
  surfBiome: 'river',
  // drawn by the scenery
  decks: [
    { rect: [B.x, (B.z0 + B.z1) / 2, B.hw, (B.z1 - B.z0) / 2], y: B.y, bare: true },
    { disc: ROUTE23.isle, y: 0.3, bare: true },
  ],
  roads: [{ path: ROAD, w: 2.4 }],
  zones: [
    { id: 'lg_r23gate', name: 'Route 23', sub: 'Beyond the League gate', ground: [{ rect: [0, 100, 80, 50] }], enc: ENC_LOW, biome: 'meadow', grass: [[-15, 102, 4.5], [18, 102, 4.5], [16, 66, 5]] },
    { id: 'lg_r23climb', name: 'Route 23', sub: 'The badge checkpoints', ground: [{ rect: [0, -60, 80, 110] }], enc: ENC_HIGH, biome: 'rock', grass: [[0, 8, 4.5], [7, -42, 4.5], [2, -86, 4]] },
  ],
  exits: {
    league: { at: [0, 133], yaw: N, back: 4, r: 2.4, label: 'Return to Route 22' },
    victory_s: { at: [0, -165], yaw: S, back: 4, r: 2.4, label: 'Enter Victory Road' },
  },
  trails: [
    // a loop beside the first climb, between the first two checkpoints
    { id: 'lg_r23loop', kind: 'loop', w: 3.6, pts: [[-8, 22], [-24, 22], [-38, 12], [-34, 0], [-16, -2], [10, 2]], name: 'Juniper Bend', sub: 'An old shepherds\' trail' },
    { id: 'lg_r23camp', kind: 'spur', w: 3.4, pts: [[-12, -50], [-26, -52], [-36, -50], [-46, -50, 8]], name: 'Last Camp', sub: 'Where challengers rest their boots' },
    { id: 'lg_r23hermit', kind: 'hidden', w: 2.6, pts: [[2, -90], [16, -84], [28, -92], [36, -90], [46, -88, 7]], name: 'Hermit\'s Hollow', sub: 'A garden nobody was meant to find' },
  ],
  finds: [
    { id: 'lg_f_isle', at: [31, 83], item: 'tm_icebeam' },
    { id: 'lg_f_bend', at: [-39, 11], item: 'maxpotion', hide: 'stump' },
    { id: 'lg_f_shore', at: [-20, 66], item: 'ultraball', n: 5, hide: 'bush' },
    { id: 'lg_f_camp', at: [-49, -54], item: 'maxrevive', hide: 'barrel' },
    { id: 'lg_f_hollow', at: [49, -91], item: 'rarecandy', n: 3, hide: 'flowers' },
  ],
  keep: keepClear([ROUTE23.spots, CHECKS.map((c) => c.guard)], 3),
  blocks: CHECKS.map((c) => block({
    id: c.id, kind: 'gate', look: 'checkgate', at: c.at, r: 2.6, box: [c.hw + 2, 0.6], until: c.flag, bump: true, label: 'Show badges', check: c.i,
  })),
  terrain: {
    base: (x, z) => climb(z),
    roll: 0.5,
    flats: [...CHECKS.map((c) => [c.at[0], c.at[1], 12, c.y]), [0, -150, 14, TOP]],
    shape(x, z, h, e) {
      if (e <= 0) return h;
      // steep canyon walls beside every checkpoint
      let k = 0;
      for (const c of CHECKS) k = Math.max(k, smooth(10, 3, Math.abs(z - c.at[1])) * smooth(60, 30, Math.abs(x - c.at[0])));
      if (k > 0) h += k * smooth(0.5, 6, e) * 9;
      // the mountain that holds Victory Road
      if (z < -160) h += smooth(-160, -185, z) * smooth(0, 8, e) * 30;
      return h;
    },
    paint(x, z, o, e) {
      o.autumn = clamp(0.45 - (110 - z) / 450, 0, 0.45);
      o.rocky = clamp(0.25 + (70 - z) / 260, 0.25, 0.9);
      for (const c of CHECKS) { const d = Math.hypot(x - c.at[0], z - c.at[1] - 4); if (d < 13 && e < 1) { const v = smooth(13, 10, d); o.pave = Math.max(o.pave, v); o.grass *= 1 - v; } }
    },
  },
};
