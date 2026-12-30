import { N, S, keepClear } from '../shared.js';

// The five halls of the Pokémon League. The player enters from the south and leaves north.
// `ground` is the walkable floor; everything outside it belongs to the scenery.

const disc = (x, z, r) => ({ disc: [x, z, r] });
const rect = (x, z, hw, hd, round = 0) => ({ rect: [x, z, hw, hd, 0, round] });
const lane = (pts, w) => ({ path: pts, w, sharp: true });

export const ELITE = {
  lorelei: {
    area: 'e4_lorelei', in: 'e4_1', out: 'e4_2', name: "Lorelei's Hall", sub: 'First of the Elite Four', biome: 'ice',
    entry: [0, 13], exit: [0, -13], boss: [0, -6, S],
    ground: [disc(0, -3, 9), { oval: [0, 5, 6, 6] }, lane([[0, 13], [0, -13]], 2.2)],
    shell: { floor: 0xbfe4f4, wall: 0x8cc4e8, trim: 0xe8f8ff, bg: 0x0c1c40 },
    cam: { pitch: 0.27, dist: 13, maxDist: 17, minPitch: 0.18, maxYaw: 0.45 },
    env: { sunDir: [-0.6, 0.75, 0.45], sunColor: 0xe4f0ff, sunPower: 2.2, ambSky: [0.3, 0.4, 0.72], ambGround: [0.14, 0.24, 0.5], zenith: 0x102a70, horizon: 0x80c8f0, fog: 0x24489a, fogDensity: 0.006, charFill: [0.12, 0.14, 0.2], bloom: 1.25, vignette: 0.1, grade: 0.8, wind: 0.5, far: 55 },
  },
  bruno: {
    area: 'e4_bruno', in: 'e4_2', out: 'e4_3', name: "Bruno's Hall", sub: 'Second of the Elite Four', biome: 'dojo',
    entry: [0, 13], exit: [0, -13], boss: [0, -6, S],
    ground: [rect(0, -2, 9, 8, 1), rect(0, 9, 3.5, 5), lane([[0, -8], [0, -13]], 2.2)],
    shell: { floor: 0xa08a6c, wall: 0x7a5e48, trim: 0x4a3020, bg: 0x1c100c },
    cam: { pitch: 0.32, dist: 13, maxDist: 17, minPitch: 0.2, maxYaw: 0.45 },
    env: { sunDir: [0.55, 0.8, 0.45], sunColor: 0xffe4c4, sunPower: 2.2, ambSky: [0.38, 0.4, 0.6], ambGround: [0.36, 0.26, 0.26], zenith: 0x3a2030, horizon: 0xc07040, fog: 0x3a2a34, fogDensity: 0.009, charFill: [0.16, 0.12, 0.1], bloom: 1.25, vignette: 0.14, grade: 0.85, wind: 0.4, far: 55 },
  },
  agatha: {
    area: 'e4_agatha', in: 'e4_3', out: 'e4_4', name: "Agatha's Hall", sub: 'Third of the Elite Four', biome: 'tower',
    entry: [0, 14], exit: [0, -14], boss: [0, -7, S],
    ground: [disc(0, -5, 8), { path: [[0, 14], [0, 11], [-4, 7], [3, 3], [0, 0]], w: 2.6 }, lane([[0, -10], [0, -14]], 2.2)],
    shell: { floor: 0x5a5070, wall: 0x4a4060, trim: 0x2a2038, bg: 0x0e0a1c },
    cam: { pitch: 0.33, dist: 13, maxDist: 17, minPitch: 0.22, maxYaw: 0.45 },
    env: { sunDir: [-0.4, 0.85, 0.5], sunColor: 0xc4c4ff, sunPower: 1.7, ambSky: [0.38, 0.38, 0.6], ambGround: [0.24, 0.24, 0.38], zenith: 0x1a1040, horizon: 0x6a50a0, fog: 0x2a2048, fogDensity: 0.012, charFill: [0.24, 0.22, 0.32], bloom: 1.35, vignette: 0.18, grade: 0.8, wind: 0.4, far: 55 },
  },
  lance: {
    area: 'e4_lance', in: 'e4_4', out: 'e4_5', name: "Lance's Hall", sub: 'Last of the Elite Four', biome: 'league',
    entry: [0, 18], exit: [0, -16], boss: [0, -8, S],
    ground: [lane([[0, 18], [0, 2]], 3), { oval: [0, -5, 11, 9] }, lane([[0, -12], [0, -16]], 2.4)],
    shell: { floor: 0x6a5a78, wall: 0x8a3a3a, trim: 0xd8a840, bg: 0x1a080c },
    cam: { pitch: 0.3, dist: 13.5, maxDist: 18, minPitch: 0.2, maxYaw: 0.45 },
    env: { sunDir: [0.45, 0.85, 0.5], sunColor: 0xffdcb0, sunPower: 2.3, ambSky: [0.5, 0.4, 0.52], ambGround: [0.6, 0.26, 0.2], zenith: 0x2a0a18, horizon: 0xc04030, fog: 0x40141a, fogDensity: 0.007, charFill: [0.16, 0.12, 0.12], bloom: 1.3, vignette: 0.12, grade: 0.85, wind: 0.5, far: 60 },
  },
  champion: {
    area: 'e4_champion', in: 'e4_5', name: "Champion's Hall", sub: 'The summit of Kanto', biome: 'champion', music: 'league',
    entry: [0, 18], boss: [0, -8, S],
    // where the challenger stands for the duel, and the route Professor Oak walks in
    mark: [0, -4.5, N],
    oakFrom: [0, 17], oak: [2.6, -5.6, -1.2],
    fame: [0, -15],
    ground: [lane([[0, 18], [0, 4]], 3.5), disc(0, -6, 11)],
    shell: { floor: 0xe8e0d0, wall: 0x3a3470, trim: 0xe8c050, bg: 0x2a2050 },
    cam: { pitch: 0.22, dist: 13, maxDist: 18, minPitch: 0.14, maxYaw: 0.5 },
    env: { sunDir: [-0.6, 0.7, 0.5], sunColor: 0xffdcb8, sunPower: 2.3, ambSky: [0.42, 0.42, 0.74], ambGround: [0.44, 0.34, 0.46], zenith: 0x2a2a90, horizon: 0xffa890, fog: 0xb07ab0, fogDensity: 0.0015, charFill: [0.1, 0.09, 0.12], bloom: 1.3, vignette: 0.08, grade: 0.9, wind: 0.7, far: 60 },
  },
};

export const ORDER = ['lorelei', 'bruno', 'agatha', 'lance', 'champion'];

const areas = {};
ORDER.forEach((k, i) => {
  const R = ELITE[k], next = ELITE[ORDER[i + 1]];
  const exits = { [R.in]: { at: R.entry, yaw: N, back: 2.6, r: 1.2, reach: 2, label: i ? 'Go back' : 'Leave the League' } };
  if (R.out) exits[R.out] = { at: R.exit, yaw: S, back: 2.6, r: 1.3, reach: 2.4, label: 'Enter ' + next.name, locked: `The door will not open until ${k[0].toUpperCase() + k.slice(1)} is defeated.` };
  areas[R.area] = {
    name: R.name, sub: R.sub, biome: R.biome, music: R.music || 'league', habitat: 'indoor', center: 'ind_center',
    ground: R.ground, exits, shell: R.shell, wide: true,
    cam: { pitch: 0.62, dist: 12, maxDist: 18, minPitch: 0.35, ...R.cam }, env: R.env,
    keep: keepClear([R.boss, R.mark, R.oak].filter(Boolean), 3),
  };
});
export default areas;
