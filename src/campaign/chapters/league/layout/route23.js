import { smooth, clamp, lerp, noise, fbm } from '../../../../core.js';
import { shapeSet, curve } from '../../../geo.js';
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

// ---- Look of the land. Shared with the scenery so that buildings sit on ground shaped for them. ----
const WATER_Y = -0.9;
let mainRoad, hollowWay;
export const SCENERY = {
  falls: { x: L.x - L.rx - 4, z: L.z, top: 15, bottom: WATER_Y, width: 9, dx: 1, dz: 0 },
  /** Extra half width of the paved road beyond the 2.4 m track; below -2 it is bare earth. */
  paveW: (z) => (z > B.z1 - 2 ? 1.2 : z > CHECKS[0].at[1] ? 0.6 : z > CHECKS[1].at[1] ? -3 : lerp(-0.4, 1.6, clamp((CHECKS[1].at[1] - z) / 130, 0, 1))),
  /** 0 at the League gate, 1 at the mouth of Victory Road. */
  up: (z) => clamp((70 - z) / 220, 0, 1),
  shore: (x, z) => { const u = (x - L.x) / L.rx, v = (z - L.z) / L.rz, k = Math.hypot(u, v); return k < 1e-6 ? -L.rz : ((k - 1) * Math.hypot(x - L.x, z - L.z)) / k; },
};

function shape(x, z, h, e) {
  const { gate, cave, camp, hollow, falls: F, up: upAt, shore } = SCENERY;
  const base = climb(z), up = upAt(z);
  // level ground inside the side clearings
  for (const q of [camp, hollow]) { const d = Math.hypot(x - q.x, z - q.z); if (d < q.r + 16) h = lerp(q.y, h, smooth(q.r + 2, q.r + 14, d)); }
  if (e > 0) {
    const n = fbm(x * 0.025 + 11, z * 0.025 + 3, 3), ridge = 1 - Math.abs(noise(x * 0.035 + 7, z * 0.035) * 2 - 1);
    const south = smooth(96, 112, z);
    // hills: gentle meadows in the south, steep terraced walls further up
    const reach = lerp(34, 24, up);
    let hill = smooth(0.5, 8, e) * 1.2 + smooth(3, reach, e) * lerp(7, 16, up) * (0.55 + n * 0.9) + smooth(reach, 70, e) * lerp(16, 40, up) * (0.5 + n + ridge * 0.4);
    hill *= lerp(1, 0.45, south);
    // the ridge that each checkpoint is built into
    let flat = 0;
    for (const c of CHECKS) {
      const dz = Math.abs(z - c.at[1]), dx = Math.abs(x - c.at[0]);
      if (dz > 30) continue;
      const wall = smooth(14, 4, dz + (n - 0.5) * 8) * smooth(14, 26, dx);
      hill = Math.max(hill, wall * (11 + c.i * 3) * (0.8 + n * 0.5));
      flat = Math.max(flat, smooth(22, 15, dx) * smooth(14, 7, dz));
    }
    const st = 6, q = hill / st, fl = Math.floor(q), terr = (fl + smooth(0.5, 0.95, q - fl)) * st;
    hill = lerp(hill, terr, 0.65 * smooth(0, 0.3, up));
    let out = base + hill * (1 - flat);
    for (const q2 of [camp, hollow]) { const d = Math.hypot(x - q2.x, z - q2.z); if (d < q2.r + 20) out = lerp(q2.y, out, smooth(q2.r + 5, q2.r + 16, d)); }
    // a shoulder of rock hides the garden from the road
    const hx = hollow.x - x, hz = Math.abs(z - hollow.z);
    if (hx > 14 && hx < 40 && hz < 18) out += smooth(40, 32, hx) * smooth(14, 22, hx) * smooth(18, 10, hz) * smooth(1.5, 7, e) * (7 + n * 6);
    // ground for the League gate and its walls
    if (z > gate.z - 14) out = lerp(out, base + smooth(gate.z + 30, gate.z + 70, z) * 8 * (0.6 + n) * smooth(4, 20, Math.abs(x - gate.x)), smooth(60, 44, Math.abs(x - gate.x)));
    // the mountain that holds Victory Road
    const cz = cave.z - z, cx = Math.abs(x - cave.x);
    if (cz > -30) {
      const m = smooth(-22 + smooth(10, 40, cx) * 6, 14, cz + (n - 0.5) * 10) * (34 + n * 30) * smooth(0, 6, e);
      out = Math.max(out, base + m);
      const recess = smooth(9, 6, cx) * smooth(16, 12, cz);
      out = lerp(out, base - 0.15, recess);
    }
    h = lerp(h, out, smooth(0, 1.5, e));
  } else {
    // ease the ground up to the ends of the bridge
    const bx = Math.abs(x - B.x) - B.hw, bz = Math.max(B.z0 - z, z - B.z1);
    if (bx < 6 && bz < 7) h = lerp(B.y - 0.03, h, smooth(0, 6, Math.max(bx, bz)));
  }
  // the lake: its shore follows the water the player cannot walk on
  if (Math.abs(z - L.z) < 50) {
    let wd = shore(x, z);
    const plunge = Math.hypot((x - F.x - 7) / 9, (z - F.z) / 8);
    wd = Math.min(wd, (plunge - 1) * 8);
    if (wd < 18) {
      const [ix, iz, ir] = ROUTE23.isle, di = Math.hypot(x - ix, z - iz) - ir;
      const bed = Math.max(WATER_Y - 0.25 - Math.min(3.6, -wd * 0.45 + 0.1), WATER_Y + 0.6 - Math.max(0, di - 0.6) * 0.8);
      const bank = lerp(WATER_Y - 0.25, Math.max(h, WATER_Y + 0.5), smooth(-0.6, 3.5, wd));
      const far = lerp(Math.min(h, WATER_Y + 0.9 + Math.max(0, wd) * 0.25), h, smooth(4, 18, wd));
      h = wd < -0.6 ? bed : e > 0 ? lerp(bank, Math.max(far, WATER_Y - 0.25), smooth(2, 6, wd)) : bank;
      if (e <= 0 && wd >= -0.6) {
        const bx = Math.abs(x - B.x) - B.hw, bz = Math.max(B.z0 - z, z - B.z1);
        h = lerp(h, B.y - 0.04, smooth(3, 0, Math.max(bx, bz)) * smooth(0, 2.5, wd));
      }
    }
  }
  // escarpment of the waterfall
  const along = (x - F.x) * F.dx, ac = Math.abs(z - F.z);
  if (along < 20 && along > -90 && ac < 50) {
    const n = fbm(x * 0.04, z * 0.04, 3);
    const face = along + (noise(ac * 0.12, 5) - 0.5) * 6 * smooth(F.width * 0.6, F.width * 1.6, ac) + Math.max(0, ac - 10) * 0.5;
    const k = smooth(1.6, -1.6, face) * smooth(40, 18, ac) * smooth(-85, -45, along);
    if (k > 0) {
      let top = F.top + 0.6 + smooth(F.width * 0.8, F.width * 3, ac) * (n - 0.3) * 12 + smooth(-12, -45, along) * 10;
      top -= smooth(F.width * 0.75, F.width * 0.45, ac) * 0.9;
      h = Math.max(h, lerp(h, top, k));
    }
  }
  return h;
}

function paint(x, z, o, e) {
  const { gate, cave, camp, hollow, up: upAt, shore } = SCENERY;
  const up = upAt(z), n = noise(x * 0.25, z * 0.25) - 0.5;
  o.rocky = clamp(0.1 + up * 0.75, 0, 0.85) * lerp(0.45, 1, smooth(0, 8, e));
  o.forest = 0;
  const wd = Math.abs(z - L.z) < 40 ? shore(x, z) : 40;
  o.sand = smooth(3.2, 0.8, wd + n * 2);
  if (e <= 0) o.rock = 0;
  let pave = 0;
  // paved courts before each checkpoint
  for (const c of CHECKS) {
    const dz = z - c.at[1]; if (Math.abs(dz) > 20) continue;
    const dx = x - c.at[0];
    pave = Math.max(pave, smooth(7.2, 6.4, Math.hypot(dx, dz - 10)), smooth(6.2, 5.4, Math.hypot(dx, dz + 10)), Math.abs(dz) < 10 ? smooth(c.hw + 0.8, c.hw, Math.abs(dx)) : 0);
  }
  // the avenue from the League gate to the bridge
  if (z > B.z1 - 2) {
    const rd = mainRoad.d(x, z, 8);
    pave = Math.max(pave, smooth(1.6, 0.8, rd), smooth(9.4, 8.6, Math.hypot(x - gate.x, z - (gate.z - 12))));
  } else if (z < B.z0 + 2 && e < 2) {
    // the road turns to flagstones as it climbs
    const rd = mainRoad.d(x, z, 8), w = SCENERY.paveW(z);
    if (w > -2) pave = Math.max(pave, smooth(w + 0.5, w - 0.5, rd));
    pave = Math.max(pave, smooth(11.4, 10.6, Math.hypot(x - cave.x, z - (cave.z + 18))), z < cave.z + 18 ? smooth(5, 4, Math.abs(x - cave.x)) : 0);
  }
  // bare earth at camp
  const dc = Math.hypot(x - camp.x, z - camp.z);
  if (dc < camp.r + 6) o.path = Math.max(smooth(camp.r - 1, camp.r - 5, dc + n * 5 + (fbm(x * 0.2, z * 0.2, 2) - 0.5) * 6) * 0.8, smooth(2.5, 1, Math.abs(z - camp.z) + n) * (x > camp.x ? 1 : 0));
  // the hollow stays green
  if (x > 8 && Math.abs(z - hollow.z) < 40) {
    const g = smooth(22, 8, hollowWay.d(x, z, 30)) * smooth(hollow.x - 24, hollow.x - 12, x);
    o.rocky *= 1 - g; o.forest = 0.3 * g;
    if (e < 6) o.rock *= 1 - g;
  }
  if (Math.abs(x - cave.x) < 8 && z < cave.z) o.ao = lerp(1, 0.3, smooth(cave.z, cave.z - 8, z));
  o.pave = pave;
  o.path *= 1 - pave;
  o.rock *= 1 - pave;
  o.grass = (1 - smooth(0.15, 0.6, Math.max(o.path, o.sand, o.rock, o.pave))) * (o.h > WATER_Y + 0.25 ? 1 : 0);
}

const LAND = {
  name: 'Route 23', sub: 'The long climb to the League', biome: 'rock', music: 'route', habitat: 'mountain',
  theme: 'rocky', center: 'v_center',
  look: { hills: 30, woods: 0.5, trees: ['pine', 'pine', 'tree'], bush: 'bush', rocks: 2, biome: { rocky: 0.4 } },
  scatter: false,
  env: { sunDir: [0.62, 0.66, 0.42], sunColor: 0xfff0d8, sunPower: 2.8, ambSky: [0.42, 0.49, 0.66], ambGround: [0.35, 0.34, 0.33], zenith: 0x1a6ad4, horizon: 0xc6e6f6, fog: 0xb0d6ee, fogDensity: 0.0015, cloudShadow: 0.3 },
  horizon: { height: 300, snow: 1, autumn: 0 },
  waterLook: { extent: 400, sea: false, palette: 'alpine', falls: [SCENERY.falls], flows: [{ pts: [[SCENERY.falls.x + 3, L.z], [L.x - 20, L.z], [L.x, L.z]], width: 8, strength: 0.35, basin: true }] },
  ambient: { shafts: 0.5, fireflies: 0.6, spores: 0.4 },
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
    shape, paint,
  },
};

const trail = (id) => LAND.trails.find((t) => t.id === id), way = trail('lg_r23hermit');
const clearing = (id) => { const [x, z, r] = trail(id).pts.at(-1); return { x, z, r, y: climb(z) }; };
Object.assign(SCENERY, {
  gate: { x: LAND.exits.league.at[0], z: LAND.exits.league.at[1] + 1.5 },
  cave: { x: LAND.exits.victory_s.at[0], z: LAND.exits.victory_s.at[1] + 1 },
  camp: clearing('lg_r23camp'),
  hollow: clearing('lg_r23hermit'),
});
mainRoad = shapeSet([{ path: ROAD, w: 2.4 }], 12);
hollowWay = shapeSet([{ path: curve(way.pts, way.w), w: way.w, sharp: true }], 30);

export default LAND;
