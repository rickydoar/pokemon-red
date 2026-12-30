import * as THREE from 'three';
import { rgb, mix, mul } from '../../../hd/town/kit.js';

// Looks of the campaign caves: the public styles, per-area flavors and their lighting.

export const CAVE_STYLES = {
  cave: { floor: 0x7a7068, wall: 0x6a6268, trim: 0x4a4448, bg: 0x0b0a12, tex: 'soil', wallTex: 'stone', kind: 'cave' },
  ice: { floor: 0xb8d4e8, wall: 0x8ab8dc, trim: 0x5a88b8, bg: 0x0c1c34, tex: 'soil', wallTex: 'stone', kind: 'ice' },
};

const BASE = {
  cave: {
    ice: false, rock: 0x9a909c, rock2: 0xa8989a, rockTop: 0x7c7688, soil: 0x948a94, soil2: 0xa3989c, path: 0xb4aaac, dust: 0xb0a8b0,
    strata: 1, stones: 0, rough: 1, height: 5, soft: 0, glowVein: 0x60c0ff,
    gems: [0x38b8ff, 0x5a80ff, 0xa868ff, 0x30e0c0], gemK: 1, gemSize: 1, gemGlow: 1,
    caps: [0x30e0c0, 0xa888ff], capK: 1, grass: 0x48d8d0, grassK: 1,
    spikes: 1, crags: 1, rubble: 1, lamps: 0.5, roots: 0, mounds: 0, runes: 0, shards: 0.3, falls: 1,
    shaft: 0xa8c4ff, shaftK: 1, mote: 0xb8ccff, moteK: 1, mist: 0x7080c0, mistK: 1, bounce: 0x7888e0, bounceK: 0.42,
    water: 0x38b8f0, deep: 0x0a1a48, day: 0xffd8a0, tunnel: 0xffa860,
    key: 0.5, follow: [0.3, 0.28, 0.32], followR: 11, timber: true,
    env: { sunDir: [0.42, 0.82, 0.38], sunColor: 0xdcd8ff, sunPower: 1.55, ambSky: [0.4, 0.4, 0.56], ambGround: [0.26, 0.23, 0.32], zenith: 0x1c1c40, horizon: 0x3c3c70, fog: 0x0b0a12, fogDensity: 0.009, charFill: [0.34, 0.33, 0.42], bloom: 1.1, vignette: 0.14, grade: 0.7 },
  },
  ice: {
    ice: true, rock: 0x3c9ce8, rock2: 0x58c4f0, rockTop: 0xe4f2ff, soil: 0x3c8cd0, soil2: 0x62b4e4, path: 0xe8f4ff, dust: 0xe6f0fa,
    strata: 0.5, stones: 0, rough: 0.9, height: 5.2, soft: 0.6, glowVein: 0x50d0ff,
    gems: [0x70d8ff, 0x90b8ff, 0xa0f0ff], gemK: 0.5, gemSize: 0.9, gemGlow: 0.6,
    caps: [], capK: 0, grass: 0, grassK: 0,
    spikes: 1.1, crags: 1, rubble: 0.6, lamps: 0, roots: 0, mounds: 0, runes: 0, shards: 0, falls: 1,
    shaft: 0xb8e4ff, shaftK: 1.2, mote: 0xd8f0ff, moteK: 0.5, mist: 0xa8d8ff, mistK: 1.6, bounce: 0x70b8ff, bounceK: 0.25,
    water: 0x30c8e8, deep: 0x06306a, day: 0xd8ecff, tunnel: 0x70c8ff,
    key: 0.55, follow: [0.1, 0.13, 0.18], followR: 11, timber: false, snow: 1,
    env: { sunDir: [0.45, 0.8, 0.4], sunColor: 0xe4f2ff, sunPower: 1.6, ambSky: [0.42, 0.54, 0.74], ambGround: [0.24, 0.34, 0.52], zenith: 0x18407a, horizon: 0x5a90c8, fog: 0x0c1c34, fogDensity: 0.01, charFill: [0.22, 0.24, 0.3], bloom: 1.0, vignette: 0.12, grade: 0.6 },
  },
};

export const FLAVORS = {
  plain: {},
  earth: {
    rock: 0xa48a74, rock2: 0xb09880, rockTop: 0x86705f, soil: 0x9c8672, soil2: 0xa89078, path: 0xb8a48e, dust: 0xb8a490,
    strata: 1.5, stones: -0.3, rough: 0.85, height: 4.2, soft: 1, glowVein: 0xffb050,
    gems: [0xffb040, 0xff8a40], gemK: 0.25, gemSize: 0.7, caps: [0xffc070, 0xd8e070], capK: 0.6, grass: 0xc8d060, grassK: 0.5,
    spikes: 0.15, crags: 0.35, rubble: 1.3, lamps: 0.6, roots: 1, mounds: 1, shards: 0,
    shaft: 0xffe4c0, mote: 0xffd0a0, mist: 0xb09880, mistK: 0.6, bounce: 0xc8a890, bounceK: 0.36, follow: [0.3, 0.27, 0.24], trailK: 0.6,
    env: { sunColor: 0xfff0e0, ambSky: [0.46, 0.44, 0.5], ambGround: [0.32, 0.27, 0.25], fog: 0x120c0a, zenith: 0x2a1c18, horizon: 0x5a3c2c, charFill: [0.36, 0.31, 0.28] },
  },
  dark: {
    rock: 0x84808e, rock2: 0x8e8490, rockTop: 0x5e5c70, soil: 0x847e88, soil2: 0x8e868e, path: 0xa49ca4, dust: 0x9894a0,
    strata: 1.1, stones: 0.05, rough: 1.1, height: 5.4, glowVein: 0x50e0b0,
    gems: [0x40e0a8, 0x48b0ff, 0x90e070], gemK: 0.45, gemSize: 0.75, caps: [0x50e8b0, 0x60c0ff], capK: 1.3, grass: 0x50e0b0, grassK: 1.1,
    spikes: 1.1, lamps: 1, shards: 0, shaft: 0x90a8e8, shaftK: 0.6, mote: 0x90e0c0, moteK: 0.8, mist: 0x506080, bounce: 0x5870b0, bounceK: 0.3,
    key: 0.36, follow: [0.62, 0.56, 0.5], followR: 12,
    env: { sunColor: 0xc8ccf0, sunPower: 1.35, ambSky: [0.34, 0.35, 0.5], ambGround: [0.22, 0.21, 0.3], fog: 0x06070c, fogDensity: 0.016, charFill: [0.42, 0.41, 0.5], vignette: 0.24 },
  },
  crystal: {
    rock: 0x8c88b4, rock2: 0x9c8cb8, rockTop: 0x6868a0, soil: 0x8a86a8, soil2: 0x9a90b4, path: 0xaca8c4, dust: 0xa8a4c8,
    stones: 0.08, height: 5.6, glowVein: 0xb080ff,
    gems: [0xb070ff, 0x50c0ff, 0xff70c8, 0x7088ff], gemK: 2, gemSize: 1.25, caps: [0xd090ff, 0x60d0ff], capK: 0.8, grass: 0xb090ff,
    shards: 1.5, lamps: 0, shaft: 0xb8b0ff, mote: 0xc8b8ff, moteK: 1.5, mist: 0x8070e0, bounce: 0x8888e0, bounceK: 0.32,
    water: 0x6878ff, deep: 0x100c48, tunnel: 0xb080ff, timber: false, key: 0.46, trailK: 0.55,
    env: { sunColor: 0xd0d4ff, ambSky: [0.36, 0.38, 0.62], ambGround: [0.24, 0.2, 0.38], fog: 0x0c0c24, zenith: 0x1a2050, horizon: 0x3a4488, bloom: 1.15 },
  },
  rugged: {
    rock: 0xa8948a, rock2: 0xb49c88, rockTop: 0x8a7a78, soil: 0xa09088, soil2: 0xae9c8c, path: 0xc4b4a4, dust: 0xc0b0a0,
    strata: 1.4, stones: 0.12, rough: 1.3, height: 6, glowVein: 0xffc060,
    gems: [0xffc050, 0xff9050], gemK: 0.3, gemSize: 0.8, caps: [0xffc070], capK: 0.2, grass: 0x90c060, grassK: 0.3,
    spikes: 0.6, crags: 1.7, rubble: 1.5, lamps: 0.7, runes: 1, shards: 0,
    shaft: 0xffe8c8, shaftK: 1.3, mote: 0xffd8a8, mist: 0xb0a090, mistK: 0.7, bounce: 0xa8a0b0, bounceK: 0.4, key: 0.52, follow: [0.3, 0.27, 0.25],
    env: { sunColor: 0xfff0e0, sunPower: 1.65, ambSky: [0.42, 0.44, 0.56], ambGround: [0.32, 0.28, 0.28], fog: 0x100e10, zenith: 0x2a2838, horizon: 0x5a5058 },
  },
  ember: {
    rock: 0x6e6268, rock2: 0x7e6a68, rockTop: 0x544a52, soil: 0x7a6c6c, soil2: 0x867670, path: 0x9a8a84, dust: 0x8a7c7c,
    glowVein: 0xff7028, gems: [0xff7030, 0xffa040], gemK: 0.8, capK: 0, grassK: 0, lamps: 0.3, shaft: 0xffb080, mote: 0xff9040, moteK: 1.4,
    mist: 0xc06040, bounce: 0xe07040, bounceK: 0.5, tunnel: 0xff7030, key: 0.48, follow: [0.36, 0.26, 0.2],
    env: { sunColor: 0xffd8c0, ambSky: [0.5, 0.38, 0.4], ambGround: [0.4, 0.24, 0.2], fog: 0x140808, zenith: 0x301414, horizon: 0x6a2c20 },
  },
};

const BY_AREA = [[/diglett/, 'earth'], [/rocktunnel/, 'dark'], [/ceruleancave/, 'crystal'], [/victoryroad|bruno|vir_gym/, 'rugged']];

const num = (v, d) => (v === false ? 0 : v === true || v === undefined || v === null ? d : Number.isFinite(+v) ? +v : d);
const list = (v) => (Array.isArray(v) ? v : [v]);

const lum = (c) => c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11;

/**
 * Re-tints a palette color toward an authored one. Authors pick colors for a plainly lit shell, so the
 * hue is followed closely while brightness moves only part of the way from the palette's own level.
 */
function shift(c, ref, from, to, follow = 0.8) {
  const k = rgb(c), r = rgb(ref), a = rgb(from), b = rgb(to);
  const lb = Math.max(lum(b), 0.004), la = lum(a), lr = lum(r), lk = lum(k);
  const target = lr * Math.min(1.5, Math.max(0.72, Math.pow(lb / la, 0.4)));
  // strong hues are eased off; baked light saturates them further
  const raw = [0, 1, 2].map((i) => b[i] / lb), sat = Math.max(...raw) - Math.min(...raw), ease = sat > 0.7 ? 0.7 / sat * 0.6 + 0.4 : 1;
  const hue = [0, 1, 2].map((i) => (1 + (raw[i] - 1) * ease) * (k[i] / lk / (r[i] / lr)));
  const own = [0, 1, 2].map((i) => k[i] / lk);
  const L2 = (target * lk) / lr;
  return [0, 1, 2].map((i) => Math.min(1.2, (own[i] + (hue[i] - own[i]) * follow) * L2));
}

export const kindOf = (S) => (S?.kind === 'ice' ? 'ice' : 'cave');

/**
 * Resolves the full look of one cave from its definition and style. Optional fields of `D.shell`:
 *   floor, wall, trim, bg   colors; floor and wall re-tint the palette, a vivid trim tints the glow
 *   flavor                  'plain' | 'earth' | 'dark' | 'crystal' | 'rugged' | 'ember' (picked by area id otherwise)
 *   decor                   false or a density for all dressing
 *   crystals                false, a density, one color or a list of colors; crystalDensity sets the amount
 *   mushrooms, lamps, falls, mist, motes, snow, drifts    false or a density
 *   lights                  [[x, y, z, col, power, r] | [x, z, col, power, r] | { x, y, z, col, power, r }], or false for no automatic fill
 *   shafts                  false, a density, or [[x, z, r, col] | { x, z, r, col, power }]; shaftColor
 *   height, rough, low      wall height, ruggedness, height of the south wall in rooms
 *   clear                   [[x, z, r]] kept free of decoration
 *   open, pools             extra open ground and decorative water outside the floor ([x, z, r] or geo.js shapes)
 *   tints                   [[x, z, r, col, k, glow]] local color zones
 *   trail                   false, a strength, or a polyline [[x, z], ...]
 *   water, waterDeep, waterY, waterDrop, waterDepth
 *   key, bounce             strength of the key light on rock, color of the fill light
 *   stairs                  'stairs' | 'ladder'; timber: wooden frames at the doors
 *   roof, cutaway, seed     force the roofed cavern, turn off the cutaway, vary the layout
 */
export function lookOf(D = {}, S = {}) {
  const kind = kindOf(S), pub = CAVE_STYLES[kind], base = BASE[kind], own = (D.shell && typeof D.shell === 'object') ? D.shell : {};
  const opt = (k) => own[k];
  const foreign = !D.cave && S.kind !== 'cave' && S.kind !== 'ice' && !CAVE_STYLES[D.style];
  let fl = opt('flavor');
  if (!Object.hasOwn(FLAVORS, fl)) fl = kind === 'ice' ? 'plain' : (BY_AREA.find(([r]) => r.test(D.id || ''))?.[1] || (D.biome === 'volcano' || D.habitat === 'volcano' ? 'ember' : 'plain'));
  const F = kind === 'ice' ? {} : FLAVORS[fl];
  const L = { ...base, ...F, kind, flavor: fl, env: { ...base.env, ...F.env } };

  // authored colors re-tint the palette
  const wall = S.wall ?? own.wall ?? pub.wall, floor = S.floor ?? own.floor ?? pub.floor;
  const custom = (v, d) => v !== undefined && v !== null && v !== d;
  const src = { ...L }, follow = kind === 'ice' ? 0.45 : 0.75;
  if (custom(wall, pub.wall)) {
    if (foreign) { L.rock = rgb(wall); L.rock2 = mul(wall, 1.08); L.rockTop = mul(wall, 0.8); }
    else for (const k of ['rock', 'rock2', 'rockTop']) L[k] = shift(src[k], src.rock, pub.wall, wall, follow);
  }
  if (custom(floor, pub.floor)) {
    if (foreign) { L.soil = rgb(floor); L.soil2 = mul(floor, 1.08); L.path = mix(floor, 0xffffff, 0.12); }
    else {
      for (const k of ['soil', 'soil2']) L[k] = shift(src[k], src.soil, pub.floor, floor, follow);
      if (kind !== 'ice') { L.path = shift(src.path, src.soil, pub.floor, floor, 0.5); L.dust = shift(src.dust, src.soil, pub.floor, floor, 0.5); }
    }
  }
  for (const k of ['rock', 'rock2', 'rockTop', 'soil', 'soil2', 'path', 'dust']) L[k] = rgb(L[k]);
  const trim = S.trim ?? own.trim;
  L.trim = custom(trim, pub.trim) ? trim : null;

  L.decor = Math.max(0, Math.min(3, num(opt('decor'), foreign ? 0.5 : 1)));
  const cr = opt('crystals');
  if (cr === false || cr === 0) L.gemK = 0;
  else if (typeof cr === 'number' && cr < 20) L.gemK = cr;
  else if (cr !== undefined && cr !== true) { L.gems = list(cr); if (!L.gems.length) L.gemK = 0; else L.gemK = Math.max(L.gemK, 1); }
  else if (cr === true) L.gemK = Math.max(L.gemK, 1);
  else if (foreign) L.gemK = 0;
  if (opt('crystalDensity') !== undefined) L.gemK = num(opt('crystalDensity'), L.gemK);
  if (L.gemK && cr !== undefined && cr !== false) L.glowVein = L.gems[0];
  else if (L.trim !== null && !foreign) {
    // a vivid trim color tints the glow of the cave
    const hsl = new THREE.Color(L.trim).getHSL({}, THREE.SRGBColorSpace);
    if (hsl.s > 0.4 && hsl.l > 0.4) { L.glowVein = new THREE.Color().setHSL(hsl.h, 0.9, 0.6, THREE.SRGBColorSpace).getHex(); if (fl === 'crystal' || fl === 'plain') L.gems = [L.glowVein, ...L.gems]; }
  }
  if (foreign) { L.capK = 0; L.grassK = 0; L.lamps = 0; L.shaftK = 0; L.moteK = 0.3; L.shards = 0; }
  if (opt('mushrooms') !== undefined) { const m = opt('mushrooms'); L.capK = num(typeof m === 'number' && m < 20 ? m : !!m, 1); if (Array.isArray(m) || m > 20) L.caps = list(m); if (!L.caps.length) L.caps = BASE.cave.caps; }
  L.lamps = num(opt('lamps'), L.lamps);
  L.snow = num(opt('snow'), L.snow || 0);
  L.mistK = num(opt('mist'), L.mistK);
  L.moteK = num(opt('motes'), L.moteK);
  L.falls = num(opt('falls'), L.falls);
  L.rough = num(opt('rough'), L.rough);
  L.height = Math.max(1.5, Math.min(16, num(opt('height'), L.height)));
  if (opt('water') !== undefined && opt('water') !== false) L.water = opt('water');
  if (opt('waterDeep') !== undefined) L.deep = opt('waterDeep');
  if (opt('shaftColor') !== undefined) L.shaft = opt('shaftColor');
  if (opt('bounce') !== undefined) L.bounce = opt('bounce');
  if (opt('key') !== undefined) L.key = opt('key');
  if (opt('timber') !== undefined) L.timber = !!opt('timber');
  L.trail = (Array.isArray(opt('trail')) ? 1 : num(opt('trail'), 1)) * (L.trailK ?? 0.75);

  const sh = opt('shafts');
  L.shaftList = Array.isArray(sh) ? sh : null;
  if (!L.shaftList) L.shaftK = num(sh, L.shaftK);
  L.lights = Array.isArray(opt('lights')) ? opt('lights') : [];
  L.autoLight = opt('lights') !== false;

  // background
  const bg = own.bg ?? (custom(S.bg, pub.bg) ? S.bg : L.env.fog);
  L.bg = bg; L.env.background = bg; L.env.fog = bg;
  L.tints = (Array.isArray(opt('tints')) ? opt('tints') : []).map((t) => (Array.isArray(t) ? { x: t[0], z: t[1], r: t[2], col: t[3], k: t[4] ?? 0.7, glow: t[5] } : { x: t.x ?? t.at?.[0], z: t.z ?? t.at?.[1], r: t.r ?? 10, col: t.col ?? t.color, k: t.k ?? 0.7, glow: t.glow }));
  L.tints = L.tints.filter((t) => Number.isFinite(t.x + t.z) && t.col !== undefined);
  L.opt = opt;
  return L;
}

export const tintTo = (c, to, k) => { const a = rgb(c), b = rgb(to), m = lum(a) / Math.max(lum(b), 0.01); return mix(a, [b[0] * m, b[1] * m, b[2] * m], k); };
export const hexOf = (c) => (Array.isArray(c) ? new THREE.Color().setRGB(c[0], c[1], c[2]).getHex() : c);
