import { N, S, E, W, toward, has, useHook } from '../util.js';

// Seafoam Islands: an ice cave running north from the entrance. Two boulders dropped into pits dam the torrent.

export const FOAM = {
  enter: [0, 50],
  guide: toward(4, 42, 0, 46),
  sign: [-4, 43],
  // first cavern loops around an ice pillar
  pillar: [0, 22, 6],
  trainer1: toward(-18, 20, -10, 20),
  spur: [30, 26],                 // dead-end alcove east of the first cavern
  boulder1: [0, 2],               // blocks the passage north
  // torrent cavern
  torrent: { z: -22, x0: -30, x1: 30, hd: 3.5 },   // the rushing channel across the cavern
  crossing: [0, -22],
  trainer2: toward(6, -12, 0, -12),
  boulderW: [-34, -8], pitW: [-37.5, -8],
  boulderE: [34, -10], pitE: [37.5, -10],
  grotto: [34, -40],              // hidden grotto
  grottoMon: toward(35, -42, 31, -37),
  articuno: [0, -61, S],
  dais: [0, -61, 5],
  pools: [[-14, 42, 3], [16, 6, 3], [-18, -44, 4], [10, -42, 2.5]],  // suggested frozen pools [x, z, r] outside the floor
};

export const dammed = () => has('b_cin_ice_w') && has('b_cin_ice_e');

const boulder = (id, at, push, o = {}) => ({ id, kind: 'strength', at, r: 2.2, push, scale: 1.5, text: 'A frost-crusted boulder. It would take Strength to shift it. The Safari warden in Fuchsia is said to teach that.', ...o });

export default {
  name: 'Seafoam Islands', sub: 'Caves of ancient ice', cave: true, biome: 'ice', music: 'cave', habitat: 'cave',
  shell: { floor: 0x9cc4dc, wall: 0x5a86b0, trim: 0x3a5a80, bg: 0x0a1830 },
  env: { sunDir: [0.35, 0.9, 0.3], sunColor: 0xc8e0ff, sunPower: 1.4, ambSky: [0.2, 0.28, 0.52], ambGround: [0.1, 0.15, 0.32], zenith: 0x1a3a80, horizon: 0x4a80c8, fog: 0x14306a, fogDensity: 0.012, charFill: [0.5, 0.55, 0.68], bloom: 1.15, vignette: 0.1, grade: 0.8, far: 50 },
  cam: { pitch: 0.17, dist: 9, minPitch: 0.1, maxDist: 12 },
  ground: [
    { path: [[0, 52], [0, 40]], w: 4 },
    { oval: [0, 40, 9, 7] },
    // ring around the pillar
    { path: [[0, 36], [-12, 31], [-14, 20, 6], [-7, 10], [0, 8]], w: 4.5 },
    { path: [[0, 36], [10, 31], [13, 21], [8, 11], [0, 8]], w: 3.6 },
    // east spur
    { path: [[13, 22], [22, 28], [30, 26, 6]], w: 2.8 },
    // narrow passage
    { path: [[0, 9], [0, -6]], w: 2.2, sharp: true },
    // south bank of the torrent
    { oval: [0, -11, 18, 7.5] },
    { path: [[-14, -10], [-22, -3], [-33, -8, 7]], w: 3 },
    { path: [[14, -11], [24, -14], [33, -10, 7]], w: 3 },
    // crossing
    { path: [[0, -14], [0, -30]], w: 3, sharp: true },
    // north bank and Articuno's hall
    { oval: [0, -32, 12, 6] },
    { path: [[0, -34], [-6, -42], [0, -50]], w: 4 },
    { oval: [0, -58, 15, 13] },
  ],
  trails: [
    { id: 'cin_grotto', kind: 'hidden', w: 2.2, pts: [[10, -32], [20, -34], [26, -40], [34, -40, 6]], name: 'Rimeglass Grotto', sub: 'Ice older than the islands themselves' },
  ],
  places: [
    { id: 'cin_torrent', at: [0, -11], r: 8, name: 'Riptide Hollow', sub: 'A torrent thunders through the ice' },
    { id: 'cin_roost', at: [0, -54], r: 9, name: "Articuno's Roost", sub: 'The air itself seems frozen' },
  ],
  exits: { seafoam: { at: FOAM.enter, yaw: N, back: 4, label: 'Leave the Seafoam Islands' } },
  enc: [['seel', 36, 40, 24], ['dewgong', 40, 43, 14], ['slowpoke', 36, 39, 14], ['slowbro', 40, 43, 8], ['golbat', 38, 42, 16], ['cloyster', 39, 43, 10], ['jynx', 39, 42, 8], ['golduck', 40, 43, 6]],
  wild: (x, z) => z < 36 && z > -44 && Math.hypot(x - 34, z + 40) > 9,
  wildRate: 0.4,
  roam: [[-12, 28, 2], [11, 16, 2], [-10, -11, 2.5], [6, -32, 2]],
  blocks: [
    boulder('cin_ice_1', FOAM.boulder1, [0, -5], { yaw: N }),
    boulder('cin_ice_w', FOAM.boulderW, [-3.5, 0], { yaw: W, label: 'Push boulder into the pit', then: useHook('dam') }),
    boulder('cin_ice_e', FOAM.boulderE, [3.5, 0], { yaw: E, label: 'Push boulder into the pit', then: useHook('dam') }),
    { id: 'cin_torrent', kind: 'none', at: FOAM.crossing, r: 3.5, box: [4, 3], until: 'cin_dammed', label: 'Inspect the torrent', use: useHook('torrent'), clear: 4 },
  ],
  finds: [
    { id: 'cin_f_spur', at: [32, 26], item: 'maxpotion', hide: 'crystal' },
    { id: 'cin_f_west', at: [-30, -12], item: 'ultraball', n: 5 },
    { id: 'cin_f_grotto', at: [37, -38], item: 'tm_icebeam', hide: 'crystal', text: 'Something flat and round is frozen between the crystals…' },
  ],
};
