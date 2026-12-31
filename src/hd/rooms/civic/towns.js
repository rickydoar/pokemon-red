import { F, Q, cached, setupRoom, floorTex } from './kit.js';
import { particles } from './fx.js';
import { floorOpts, centerFloor, martFloor, deptFloor } from './towns-floor.js';
import { centerSkin, centerLocal } from './towns-center.js';
import { buildThemedMart } from './towns-mart.js';

// Themes for the Pokémon Centers and Marts of the later campaign.
// center.js and mart.js ask townTheme() first; ids not listed here keep their original look.

/**
 * main, accent: signature colors. pal: [wall, sofa, pouf, rug] in Centers. wains, band: wainscot and trim.
 * medal: [outer, mid, top] of the floor medallion. light: overrides of the room light. glow: extra lamp by the feature.
 */
const TOWNS = {
  verm: {
    name: 'VERMILION CITY', short: 'VERMILION', main: 0x2f5a9a, accent: 0xf59a48, flowers: [0xff8a4a, 0xfff4e0, 0xffc84a],
    pal: [0xf6ead8, 0x3f6aa8, 0xf59a48, 0xa8c0dc], wains: 0xc8d4e4, band: 0x3a5c98, medal: [0x3a5c98, 0xe8a070, 0xf08050], frame: 0xa8683a,
    light: { sunColor: 0xffe4c4, sunPower: 1.95, ambSky: [0.5, 0.52, 0.68] }, haze: 0xe0b8a0, glow: [-6, 2.4, -4.4, 4, 0xffc890, 0.3],
    motes: 0xffe0b0,
  },
  rt: {
    name: 'ROCK TUNNEL', short: 'ROUTE 10', main: 0x3f7a78, accent: 0xf0a848, flowers: [0xffd04a, 0xfff4e0, 0x90c8e8],
    pal: [0xe6dccb, 0x4a8a84, 0xe0903e, 0xb8c4a8], wains: 0xc8bca8, band: 0x8a5c40, medal: [0x7a7068, 0x8ab0a8, 0x4a9a90], frame: 0x8a5c40, frameFx: 0,
    light: { sunColor: 0xffe8cc, sunPower: 1.75, ambSky: [0.48, 0.5, 0.6], ambGround: [0.42, 0.38, 0.36], charFill: [0.08, 0.07, 0.06] }, haze: 0xa8b4b0, glow: [-6, 2.6, -4.6, 4.5, 0xffb060, 0.45], lamp: 0.45,
    motes: 0xffd8a0, fx: [{ at: [-7.3, 0.4, -1.9], n: 14, box: [0.6, 1.8, 0.6], size: 0.07, col: 0x70f0c8, k: 2, speed: 0.15, drift: 0.15 }],
  },
  lav: {
    name: 'LAVENDER TOWN', short: 'LAVENDER', main: 0x7a60b0, accent: 0xf0c8e8, flowers: [0xb898f0, 0xfff4fa, 0xe0a8e0], serif: true,
    pal: [0xe4d8ec, 0x8a70c0, 0xe0a0c8, 0xc8b8e0], wains: 0xd0c0e4, band: 0x7a60b0, medal: [0x6a54a0, 0xd8b8d8, 0xc088c0], frame: 0x5e4458, frameFx: 0,
    light: { sunDir: [0.6, 0.8, 0.5], sunColor: 0xf4d0e4, sunPower: 1.45, ambSky: [0.47, 0.44, 0.66], ambGround: [0.42, 0.35, 0.44], charFill: [0.14, 0.11, 0.16], vignette: 0.12, bloom: 1.15 }, haze: 0x7a68a0, glow: [-6, 1.8, -4.6, 4.5, 0xffb070, 0.5], lamp: 0.6,
    motes: 0xc8b0ff, fx: [{ at: [-6, 1.2, -5.35], n: 10, box: [0.06, 1.2, 0.06], size: 0.08, col: 0xd8c8ff, k: 0.8, speed: 0.25, drift: 0.12, alpha: 0.6 }, { at: [0, 0.5, 0], n: 16, box: [7, 3.5, 5], size: 0.09, col: 0xb8a0ff, k: 1.8, speed: 0.05, drift: 0.6 }],
  },
  cel: {
    name: 'CELADON CITY', short: 'CELADON', main: 0x2f9078, accent: 0xf4b0c0, flowers: [0xff8aa8, 0xfff4e0, 0xffd04a], serif: true,
    pal: [0xf4f0e2, 0x4aa88c, 0xf0a0b4, 0xf0c8cc], wains: 0xc8e4d4, band: 0x3a9a80, medal: [0xfbf5ec, 0xa8d4c0, 0x58b498], frame: 0xe8b04a, frameFx: F.metal, trim: 0xe8b04a, trimFx: F.metal,
    light: { sunColor: 0xfff4e4, sunPower: 1.95, ambSky: [0.5, 0.54, 0.62] }, haze: 0xa8d0c0, glow: [-6, 2.4, -4.4, 4, 0xfff0d0, 0.2],
    motes: 0xfff4d0, fx: [{ at: [-7.3, 1.0, -1.9], n: 10, box: [0.35, 0.7, 0.35], size: 0.06, col: 0xa0f0ff, k: 1.8, speed: 0.5, shape: 1, drift: 0.05 }],
  },
  fuch: {
    name: 'FUCHSIA CITY', short: 'FUCHSIA', main: 0xc0408a, accent: 0xf4d488, flowers: [0xff4aa8, 0xffc040, 0xff90c8],
    pal: [0xf2e4c8, 0xc8508e, 0xd8b060, 0xb8c090], wains: 0xe4d0a8, band: 0x6a7a40, medal: [0x7a8a48, 0xe8a8c0, 0xd8609a], frame: 0x8a6a48, frameFx: 0,
    light: { sunColor: 0xffe2b8, sunPower: 1.95, ambSky: [0.54, 0.5, 0.6], ambGround: [0.46, 0.4, 0.34] }, haze: 0xd8c0a0, glow: [-6, 2.4, -4.4, 4, 0xffc890, 0.25],
    motes: 0xffe8a0,
  },
  saff: {
    name: 'SAFFRON CITY', short: 'SAFFRON', main: 0xd8861a, accent: 0xfff0c8, flowers: [0xffb020, 0xfff4e0, 0xff70b0],
    pal: [0xf0ece4, 0xe8a030, 0x5a5c70, 0xd0ccc4], wains: 0xe8dcc8, band: 0xe8a030, medal: [0x4a4c5c, 0xf0c880, 0xf0a838], frame: 0x3e4050, trim: 0x3e4050,
    light: { sunColor: 0xfff2e0, sunPower: 1.9, ambSky: [0.52, 0.52, 0.64], ambGround: [0.44, 0.41, 0.42] }, haze: 0xd8c0a8, glow: [-6, 1.8, -4.6, 4, 0x60c0ff, 0.4],
    motes: 0xfff0d8, fx: [{ at: [-7.3, 1.1, -1.9], n: 14, box: [0.5, 1.2, 0.5], size: 0.08, col: 0xff80c8, k: 2, speed: 0.3, shape: 1, swirl: 4, drift: 0.05 }, { at: [-6, 1.0, -5.5], n: 12, box: [1.3, 1.0, 0.3], size: 0.05, col: 0x80e0ff, k: 2, speed: 0.3, drift: 0.05 }],
  },
  cin: {
    name: 'CINNABAR ISLAND', short: 'CINNABAR', main: 0xd0502a, accent: 0x70d8cc, flowers: [0xff4a4a, 0xffa030, 0xffe060],
    pal: [0xf6e0c8, 0xd8683e, 0x48b0b0, 0xf0c8a0], wains: 0xf0c8a8, band: 0x6a5458, medal: [0x5e5058, 0xf0b088, 0xf07848], frame: 0xc86848,
    light: { sunColor: 0xffd8b0, sunPower: 1.95, ambSky: [0.56, 0.48, 0.56], ambGround: [0.5, 0.37, 0.32], charFill: [0.08, 0.06, 0.05] }, haze: 0xe8b898, glow: [-6.8, 1.8, -4.8, 4.5, 0xff8030, 0.55],
    motes: 0xffb070, fx: [{ at: [-6.95, 1.5, -5.55], n: 16, box: [0.15, 1.0, 0.15], size: 0.05, col: 0xff9030, k: 2.4, speed: 0.5, drift: 0.15 }, { at: [-7.3, 0.2, -1.9], n: 12, box: [0.5, 2.0, 0.5], size: 0.05, col: 0xff8030, k: 2.4, speed: 0.3, drift: 0.15 }],
  },
  ind: {
    name: 'INDIGO PLATEAU', short: 'INDIGO PLATEAU', main: 0x4a48b0, accent: 0xf0c860, flowers: [0x8090ff, 0xffffff, 0xf0c860], serif: true,
    pal: [0xe8e6f4, 0x5452b8, 0xe0b050, 0xc8c4ec], wains: 0xd4d0ec, band: 0x4a48b0, medal: [0x4a48b0, 0xe0b860, 0xd84a58], frame: 0xe8b04a, frameFx: F.metal, trim: 0xe8b04a, trimFx: F.metal,
    light: { sunColor: 0xfff0e0, sunPower: 1.95, ambSky: [0.5, 0.5, 0.7], ambGround: [0.42, 0.38, 0.46], bloom: 1.1 }, haze: 0xa8b0e0, glow: [-6, 2.2, -4.6, 4, 0xffd890, 0.4],
    motes: 0xffe8b0, fx: [{ at: [7.3, 1.4, -2.4], n: 14, box: [0.2, 1.4, 0.2], size: 0.05, col: 0xffa040, k: 2.4, speed: 0.5, drift: 0.15 }, { at: [-6, 1.0, -5.5], n: 10, box: [1.3, 1.2, 0.3], size: 0.08, col: 0xffe090, k: 2, speed: 0.25, shape: 1, drift: 0.05 }],
  },
};

// Mart fixtures: [main, accent, dark, pale, soft].
const MARTS = {
  verm: { fix: [0x2f5a9a, 0xf59a48, 0x26406e, 0xd4dcec, 0x8aa8d8] },
  lav: { fix: [0x7a62b4, 0xe8b0d8, 0x54427e, 0xe0d6ee, 0xb8a4dc] },
  cel: { dept: true },
  fuch: { fix: [0x6a8a40, 0xe860a8, 0x4e6a34, 0xe8dcc0, 0xb8c088] },
  saff: { fix: [0xe8961e, 0x4a4c5c, 0x44465a, 0xe8e2d8, 0xf4cc80] },
  cin: { fix: [0xd85a34, 0x48c0b8, 0x5e4c54, 0xf0dccc, 0xf0a880] },
};

const THEMES = {};
Object.entries(TOWNS).forEach(([key, t], i) => {
  const base = { ...t, key, seed: 101 + i * 17 };
  THEMES[key + '_center'] = { ...base, id: key + '_center', kind: 'center', pal: [...t.pal, t.wains, t.band], floorOpts: floorOpts(key) };
  if (MARTS[key]) {
    const m = MARTS[key], f = m.fix || [];
    THEMES[key + '_mart'] = { ...base, ...m, id: key + '_mart', kind: 'mart', seed: base.seed + 5, pal: [t.pal[0], f[0], f[1], f[2], f[3], f[4]], floorOpts: floorOpts(key, m.dept) };
  }
});

export function townTheme(id, kind) {
  const T = Object.hasOwn(THEMES, id) ? THEMES[id] : null;
  return T && T.kind === kind ? T : null;
}

/** setupRoom with the town's light folded in. */
export function townRoom(T) {
  return (A, light, opts) => {
    const lights = opts.lights.map((l, i) => (T.lamp && i >= 2 ? [...l.slice(0, 5), T.lamp] : l));
    while (lights.length < 5) lights.push(null);
    lights[5] = T.glow;
    return setupRoom(A, { ...light, ...T.light }, { ...opts, haze: T.haze, lights });
  };
}

export function townFloor(T) {
  const ppm = Q < 0.6 ? 32 : 48;
  if (T.kind === 'center') return cached('tfloor:' + T.id, () => floorTex(8, 6, centerFloor(T), ppm));
  return cached('tfloor:' + T.id, () => floorTex(7, 5.5, T.dept ? deptFloor : martFloor(T), ppm));
}
export const townLayout = (T, base) => cached('center:towns', () => centerSkin(base));
export const townLocal = (T) => centerLocal(T);

export function addFx(A, list = []) {
  list.forEach(({ at, ...o }, i) => { const p = particles({ seed: 20 + i, ...o }); p.position.set(...at); A.scene.add(p); });
}
export const townFx = (A, R, T) => addFx(A, T.fx);

export const buildTownMart = (A, T, base) => buildThemedMart(A, T, base, { floor: () => townFloor(T), addFx });
