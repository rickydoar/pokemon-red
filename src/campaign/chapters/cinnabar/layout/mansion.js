import { G } from '../../../../state.js';
import { N, S, E, W, box, has, toward, useHook } from '../util.js';
import { UPPER } from '../floors/mansion/layout.js';

// The Pokémon Mansion. Every statue flips one shared switch. Doors marked `a` stand open while the
// switch is off, doors marked `b` while it is on. Finding the Secret Key releases them all.

export const SW = 'cin_switch';
export const switched = () => has(SW);
export const released = () => has('secretkey');
export const doorOpen = (kind, on = switched()) => !kind || released() || (kind === 'b') === on;

/** Rooms as [x0, z0, x1, z1]. */
const R1 = {
  foyer: [-9, 10, 9, 24],
  atrium: [-9, -8, 9, 8],
  dining: [11, -8, 27, 8],
  kitchen: [11, 10, 25, 22],
  study: [11, -24, 27, -10],
  gallery: [-9, -22, 9, -10],
  stairs: [-25, -24, -11, -10],
  library: [-27, -8, -11, 8],
  parlor: [-25, 10, -11, 22],
  vault: [-40, -5, -30, 5],
};
const R2 = {
  landing: [-8, 12, 8, 24],
  lab: [-10, -6, 10, 10],
  archive: [-28, -6, -12, 10],
  cells: [-28, -24, -12, -8],
  core: [-10, -26, 10, -8],
  sanctum: [12, -26, 28, -10],
  store: [12, -6, 26, 8],
  office: [12, 12, 24, 22],
};

// [from, to, x, z, axis ('x' = passage runs east-west, 'z' = north-south), kind, secret]
const D1 = [
  ['foyer', 'atrium', 0, 9, 'z'],
  ['atrium', 'dining', 10, 0, 'x', 'a'],
  ['dining', 'kitchen', 18, 9, 'z'],
  ['dining', 'study', 19, -9, 'z', 'b'],
  ['study', 'gallery', 10, -16, 'x', 'a'],
  ['gallery', 'stairs', -10, -16, 'x'],
  ['atrium', 'library', -10, 0, 'x', 'b'],
  ['library', 'parlor', -18, 9, 'z'],
  ['parlor', 'foyer', -10, 16, 'x', 'a'],
  ['library', 'vault', -28.5, 0, 'x', null, true],
];
const D2 = [
  ['landing', 'lab', 0, 11, 'z'],
  ['lab', 'archive', -11, 2, 'x', 'a'],
  ['archive', 'cells', -20, -7, 'z', 'b'],
  ['cells', 'core', -11, -16, 'x'],
  ['core', 'sanctum', 11, -18, 'x', 'a'],
  ['lab', 'store', 11, 1, 'x', 'b'],
  ['store', 'office', 18, 10, 'z'],
  ['landing', 'office', 10, 17, 'x'],
];

const door = (fl, [from, to, x, z, axis, kind, secret], i, pre = 'cin_d') => ({ id: `${pre}${fl}_${i}`, from, to, x, z, axis, kind, secret: !!secret, hw: secret ? 1.8 : 2 });

export const FLOORS = {
  mansion1: {
    rooms: R1, doors: D1.map((d, i) => door(1, d, i)),
    statues: { dining: [24, -5], study: [24, -21], gallery: [-6, -19.5], library: [-24, -5] },
    entry: 'foyer', exit: 'stairs',
  },
  mansion2: {
    rooms: R2, doors: D2.map((d, i) => door(2, d, i)),
    statues: { lab: [-7, -3.5], archive: [-25, -3.5], core: [-7, -23], sanctum: [25, -23], store: [23, -3.5] },
    entry: 'landing', exit: 'sanctum',
  },
  ...Object.fromEntries(Object.entries(UPPER).map(([id, F]) => [id, { ...F, doors: F.doors.map((d, i) => door(F.tag, d, i, 'cin_fl_m_d')) }])),
};

/** Spots shared by story and scenery. */
export const MANOR = {
  enter: [0, 23],
  up: [-20, -22.5],
  down: [0, 23],
  key: [20, -20],
  // diary pages: [floor, x, z]
  diaries: [['mansion1', 21, 19.5], ['mansion1', 15, -21.5], ['mansion1', -21, 19.5], ['mansion2', -24, 7.5], ['mansion2', -24, -21.5], ['mansion2', 4, -23.5]],
  trainers: {
    t1: toward(14, 4, 14, -3),        // dining, watches the way in
    t2: toward(4, -19, 4, -13),       // gallery
    t3: toward(-16, 6, -16, 0),       // archive
    t4: toward(5, -14, -1, -14),      // core
  },
  survivor: toward(-5, 18, 0, 20),    // a nervous researcher in the foyer
  tank: [20, -23],                    // the shattered containment tank behind the key
  chandelier: [0, 0],
  mon: toward(-37, -2, -32, 0),
};

export function roomAt(fl, x, z) {
  let best = null, bd = 1e9;
  for (const [id, [x0, z0, x1, z1]] of Object.entries(FLOORS[fl].rooms)) {
    const d = Math.hypot(Math.max(x0 - x, 0, x - x1), Math.max(z0 - z, 0, z - z1));
    if (d < bd) { bd = d; best = id; }
  }
  return best;
}

/** The statue to press next on the way to room `to`, or null when the way is open. */
export function nextStatue(fl, from, to, on = switched()) {
  const F = FLOORS[fl], seen = new Set(), q = [[from, on, null]];
  seen.add(from + on);
  while (q.length) {
    const [r, s, first] = q.shift();
    if (r === to) return first;
    const push = (r2, s2, f) => { const k = r2 + s2; if (!seen.has(k)) { seen.add(k); q.push([r2, s2, f]); } };
    for (const d of F.doors) if (doorOpen(d.kind, s)) { if (d.from === r) push(d.to, s, first); else if (d.to === r) push(d.from, s, first); }
    if (F.statues[r]) push(r, !s, first || F.statues[r]);
  }
  return null;
}

/** Writes the door flags for the current switch state. */
export function syncDoors() {
  if (!G.S) return;
  for (const F of Object.values(FLOORS)) for (const d of F.doors) if (d.kind) { if (doorOpen(d.kind)) G.S.flags['b_' + d.id] = 1; else delete G.S.flags['b_' + d.id]; }
}

export function plan(fl) {
  const F = FLOORS[fl], ground = Object.values(F.rooms).map((r) => box(...r)), blocks = [], solids = [];
  for (const d of F.doors) {
    const [a, b] = [F.rooms[d.from], F.rooms[d.to]];
    if (d.axis === 'x') { const x0 = Math.min(a[2], b[2]) - 1.5, x1 = Math.max(a[0], b[0]) + 1.5; ground.push(box(x0, d.z - d.hw, x1, d.z + d.hw)); }
    else { const z0 = Math.min(a[3], b[3]) - 1.5, z1 = Math.max(a[1], b[1]) + 1.5; ground.push(box(d.x - d.hw, z0, d.x + d.hw, z1)); }
    if (d.kind) blocks.push({ id: d.id, kind: 'gate', at: [d.x, d.z], r: 1.6, box: [2.4, 0.5], yaw: d.axis === 'x' ? E : S, door: d.kind, until: 'secretkey', label: 'Inspect sealed door', use: useHook('manorDoor') });
  }
  for (const [x, z] of Object.values(F.statues)) solids.push([x, z, 0.8]);
  for (const [f, x, z] of MANOR.diaries) if (f === fl) solids.push([x, z, 1.0, 0.6]);
  // goals outside the mansion: point at the statue that opens the way back
  const via = (w, p) => {
    if (!w.portal || released()) return null;
    const st = nextStatue(fl, roomAt(fl, p.x, p.z), roomAt(fl, w.x, w.z));
    return st && { area: fl, x: st[0], z: st[1] };
  };
  return { ground, blocks, solids, via };
}

export const common = {
  style: 'mansion', biome: 'mansion', music: 'tower', habitat: 'indoor', spotLook: 'autumn',
  shell: { floor: 0x6e5040, wall: 0x8a7868, trim: 0x3a2a22, bg: 0x100c0c, height: 3.6 },
  env: { sunDir: [-0.38, 0.86, -0.3], sunColor: 0xffd8b0, sunPower: 1.6, ambSky: [0.42, 0.38, 0.48], ambGround: [0.3, 0.24, 0.22], charFill: [0.32, 0.3, 0.32], bloom: 1.2, vignette: 0.15, background: 0x15110f },
  // maxYaw only switches off auto-follow; the camera still orbits freely and walls are cut away in the shader
  cam: { pitch: 0.82, dist: 16, minPitch: 0.62, maxYaw: 4, maxDist: 22 },
  wildRate: 0.35, navDoors: true,
  // doors follow the switch even when the state changed elsewhere (another floor, a loaded save)
  tick(api, dt, A) {
    const k = (switched() ? 1 : 0) + (released() ? 2 : 0);
    if (A.cinSync === k && A.cinSave === G.S) return;
    A.cinSync = k; A.cinSave = G.S;
    syncDoors(); G.campaign.sync(); G.refreshNpcs();
  },
};

const p1 = plan('mansion1'), p2 = plan('mansion2');

export const mansion1 = {
  ...common, ...p1,
  name: 'Pokémon Mansion', sub: 'Charred halls of a forgotten estate',
  exits: {
    mansion1: { at: MANOR.enter, yaw: N, back: 3, label: 'Leave the mansion' },
    mansion_up: { at: MANOR.up, yaw: S, back: 3.5, stairs: true, label: 'Take the stairs to the guest wing' },
  },
  enc: [['koffing', 37, 40, 22], ['grimer', 37, 40, 22], ['growlithe', 38, 41, 16], ['vulpix', 38, 41, 14], ['ponyta', 38, 41, 12], ['raticate', 38, 41, 10], ['weezing', 41, 42, 4]],
  wild: (x, z) => z < 9 || Math.abs(x) > 10,
  roam: [[-18, 0, 3], [20, 2, 3], [0, -15, 3]],
  places: [{ id: 'cin_vault', at: [-35, 0], r: 4, kind: 'hidden', name: "The Founder's Vault", sub: 'Hidden behind a scorched bookcase' }],
  finds: [
    { id: 'cin_f_kitchen', at: [14, 20], item: 'hyperpotion', n: 3, hide: 'barrel' },
    { id: 'cin_f_vault', at: [-37, 3], item: 'rarecandy', n: 2 },
  ],
};

export const mansion2 = {
  ...common, ...p2,
  env: { ...common.env, sunDir: [0.35, 0.9, -0.3], sunColor: 0xc8d0ff, sunPower: 1.3, ambSky: [0.36, 0.4, 0.58], ambGround: [0.24, 0.22, 0.32], charFill: [0.34, 0.34, 0.42], background: 0x0b0b14 },
  solids: [...p2.solids, [MANOR.tank[0], MANOR.tank[1] - 0.5, 2.2]],
  name: 'Pokémon Mansion', sub: 'The sealed research wing',
  zones: [{ id: 'mansion2', name: 'Pokémon Mansion', sub: 'Where something impossible was born' }],
  exits: { mansion_down: { at: MANOR.down, yaw: N, back: 3, stairs: true, label: 'Climb the long stairwell to the attic', floorLabel: 'Climb the long stairwell to 3F' } },
  enc: [['muk', 40, 43, 20], ['weezing', 40, 43, 20], ['grimer', 38, 41, 14], ['koffing', 38, 41, 12], ['haunter', 39, 42, 12], ['ponyta', 39, 42, 10], ['rapidash', 42, 43, 6], ['kadabra', 40, 42, 6]],
  wild: (x, z) => z < 11,
  roam: [[0, 3, 3], [-20, -15, 3], [19, 2, 3]],
  places: [{ id: 'cin_sanctum', at: [20, -16], r: 6, name: 'Containment Chamber', sub: 'The glass broke from the inside' }],
  finds: [
    { id: 'cin_f_store', at: [23, 5.5], item: 'maxpotion', hide: 'crate' },
    { id: 'cin_f_cells', at: [-16, -22], item: 'ether', n: 2, hide: 'crate' },
  ],
};
