import * as THREE from 'three';

// Looks of the built interiors. floor, wall, trim, bg, tex and wallTex keep their original meaning and values.

export const ROOM_STYLES = {
  room: { floor: 0xb08a64, wall: 0xe8dcc4, trim: 0x7a5a40, bg: 0x1a1620, tex: 'planks', wallTex: 'plaster',
    accent: 0xc8604a, accent2: 0x5a8a78, wains: 0xa87a54, cap: 0x6a4a34, lamp: 0xffc880, sun: 0xffdca0, bay: 4.2, outside: 'garden' },
  gym: { floor: 0xa8a8b0, wall: 0xd8d8e0, trim: 0x505868, bg: 0x14161e, tex: 'stone', wallTex: 'masonry',
    accent: 0x3a6ab8, accent2: 0xe8b84a, wains: 0x8a8e9a, cap: 0x4a5060, lamp: 0xfff0d0, sun: 0xfff0d8, bay: 5, outside: 'plaza', tall: 5.5 },
  ship: { floor: 0xb88a58, wall: 0xf2eee4, trim: 0x2a4a80, bg: 0x101828, tex: 'planks', wallTex: 'plaster',
    accent: 0xc8403a, accent2: 0xe0b050, wains: 0x9a5e38, cap: 0x2a3e6a, lamp: 0xffd890, sun: 0xfff0d0, bay: 4, outside: 'sea' },
  hideout: { floor: 0x6a6e7a, wall: 0x8a8e9a, trim: 0xb83030, bg: 0x0e0e14, tex: 'stone', wallTex: 'masonry',
    accent: 0xe83a3a, accent2: 0xf0b030, wains: 0x4a4e5c, cap: 0x2a2c36, lamp: 0xc8e0ff, sun: 0xff5040, bay: 4.5, outside: 'void' },
  tower: { floor: 0x7a7090, wall: 0x9a90b0, trim: 0x4a4060, bg: 0x0c0a16, tex: 'stone', wallTex: 'masonry',
    accent: 0xa080ff, accent2: 0x70e0d0, wains: 0x6e6488, cap: 0x3a3250, lamp: 0xb090ff, sun: 0x90a0ff, bay: 4.5, outside: 'void', tall: 5 },
  office: { floor: 0xc8ccd4, wall: 0xe4e8ee, trim: 0x4a6a9a, bg: 0x12161e, tex: 'stone', wallTex: 'plaster',
    accent: 0x4a6a9e, accent2: 0xe0b050, wains: 0x7a8aa4, cap: 0x3e4a60, lamp: 0xf0f6ff, sun: 0xe8f0ff, bay: 4.5, outside: 'city' },
  mansion: { floor: 0x7a5a44, wall: 0x9a8a78, trim: 0x4a3428, bg: 0x120e0c, tex: 'planks', wallTex: 'plaster',
    accent: 0x8a2a34, accent2: 0xc8a050, wains: 0x5e4030, cap: 0x34241c, lamp: 0xffa860, sun: 0xa8b8ff, bay: 4.5, outside: 'gloom', tall: 5 },
};

// Scene light and the shell's own response to it.
export const MOODS = {
  room: { env: { sunDir: [-0.4, 0.9, 0.5], sunColor: 0xffe8cc, sunPower: 1.8, ambSky: [0.5, 0.5, 0.62], ambGround: [0.42, 0.36, 0.34], charFill: [0.08, 0.07, 0.06], bloom: 1.1, grade: 0.8, vignette: 0.1 },
    key: 0.92, sheen: 0.08, lampK: 0.7, fill: 0.25, motes: { col: 0xffe0a0, n: 1, k: 1.4 } },
  gym: { env: { sunDir: [0.35, 1.0, 0.45], sunColor: 0xfff2e0, sunPower: 2.0, ambSky: [0.5, 0.52, 0.66], ambGround: [0.42, 0.4, 0.42], charFill: [0.1, 0.1, 0.1], bloom: 1.15, grade: 0.85, vignette: 0.08 },
    key: 0.95, sheen: 0.12, lampK: 0.6, fill: 0.25, motes: { col: 0xfff0d0, n: 0.8, k: 1.6 } },
  ship: { env: { sunDir: [0.4, 0.95, 0.45], sunColor: 0xfff0d8, sunPower: 1.9, ambSky: [0.5, 0.56, 0.7], ambGround: [0.44, 0.38, 0.34], charFill: [0.08, 0.08, 0.1], bloom: 1.1, grade: 0.85, vignette: 0.08 },
    key: 0.92, sheen: 0.1, lampK: 0.7, fill: 0.25, motes: { col: 0xfff4e0, n: 0.6, k: 1.3 } },
  hideout: { env: { sunDir: [0.3, 1.0, 0.35], sunColor: 0xd0dcff, sunPower: 1.3, ambSky: [0.34, 0.36, 0.48], ambGround: [0.24, 0.2, 0.26], charFill: [0.3, 0.3, 0.38], bloom: 1.3, grade: 0.7, vignette: 0.18 },
    key: 0.6, sheen: 0.12, lampK: 1.7, fill: 0.3, follow: [0.22, 0.22, 0.28], motes: { col: 0xff8070, n: 0.5, k: 1.6 } },
  tower: { env: { sunDir: [0.3, 1.0, 0.4], sunColor: 0xb8b0ff, sunPower: 1.25, ambSky: [0.34, 0.3, 0.52], ambGround: [0.22, 0.18, 0.32], charFill: [0.34, 0.32, 0.46], bloom: 1.35, grade: 0.75, vignette: 0.2, fog: 0x1a1430, fogDensity: 0.012 },
    key: 0.62, sheen: 0.08, lampK: 1.6, fill: 0.32, follow: [0.24, 0.22, 0.32], motes: { col: 0xb8a0ff, n: 1.6, k: 2.2, s: 1.4 }, mist: [0x8070d0, 0.12] },
  office: { env: { sunDir: [0.3, 1.1, 0.5], sunColor: 0xf4f8ff, sunPower: 1.9, ambSky: [0.54, 0.57, 0.68], ambGround: [0.44, 0.44, 0.48], charFill: [0.08, 0.08, 0.1], bloom: 1.05, grade: 0.7, vignette: 0.06 },
    key: 0.86, sheen: 0.1, lampK: 0.6, fill: 0.2, motes: { col: 0xe0ecff, n: 0.4, k: 1.2 } },
  mansion: { env: { sunDir: [-0.35, 0.95, 0.45], sunColor: 0xc8c8f0, sunPower: 1.3, ambSky: [0.36, 0.34, 0.46], ambGround: [0.28, 0.22, 0.22], charFill: [0.32, 0.28, 0.3], bloom: 1.25, grade: 0.75, vignette: 0.22, fog: 0x1a1418, fogDensity: 0.008 },
    key: 0.72, sheen: 0.1, lampK: 1.5, fill: 0.4, follow: [0.28, 0.23, 0.2], motes: { col: 0xe0d0b0, n: 1.5, k: 1.3 } },
};

// Per-gym palettes: [accent, accent2, emblem, floor tint, wall tint, mood]
export const GYMS = {
  electric: [0xe8a820, 0x3a4a68, 'bolt', 0xb8b4a8, 0xe4dcc8],
  garden: [0x4a9a50, 0xf08aa8, 'leaf', 0xc8c0a0, 0xe8ecd8],
  dojo: [0xb8402e, 0x3a2a24, 'fist', 0xc0a078, 0xe8dcc4],
  psychic: [0xc850a0, 0xf0c860, 'eye', 0xc8b8c8, 0xe8d8e8],
  volcano: [0xd8502a, 0xf0a030, 'flame', 0x6e6664, 0x9a8e8a, 'dark'],
  earth: [0xa8703a, 0x6a8a4a, 'rock', 0xb8a888, 0xd8ccb4],
  poison: [0x8a4aa8, 0x70b060, 'drop', 0x9a94a0, 0xc8c0c8, 'dim'],
  ice: [0x58b0e0, 0xe8f8ff, 'flake', 0xc0d8e8, 0xdcecf8],
  ghost: [0x7a58b0, 0x60d0c0, 'wisp', 0x8a84a0, 0xa8a0c0, 'dark'],
  dragon: [0x4a50c0, 0xe86a3a, 'claw', 0x8a90a8, 0xb8bcd0, 'dim'],
  champion: [0x2e4aa8, 0xf0c040, 'crown', 0xd8d0c0, 0xf0e8d8],
  league: [0x3a4aa0, 0xe8c050, 'crown', 0xd0c8b8, 0xe8e4dc],
  water: [0x3a90d8, 0x80e0f0, 'drop', 0xc0d0d8, 0xe0ecf0],
  rock: [0x9a7a58, 0xd8b070, 'rock', 0xb0a898, 0xd0c8b8],
};
const GYM_IDS = { verm_gym: 'electric', cel_gym: 'garden', fuch_gym: 'poison', saff_gym: 'psychic', dojo: 'dojo', cin_gym: 'volcano', vir_gym: 'earth', e4_lorelei: 'ice', e4_bruno: 'dojo', e4_agatha: 'ghost', e4_lance: 'dragon', e4_champion: 'champion' };
const ALIAS = { grass: 'garden', forest: 'garden', fighting: 'dojo', fire: 'volcano', ground: 'earth' };

// Per-house palettes.
const HOUSES = {
  fanclub: { accent: 0xe0607a, accent2: 0xe8b040, wall: 0xf6e4dc },
  fuji_house: { accent: 0x7a68a8, accent2: 0x6a8a70, wall: 0xe4dcd8, floor: 0xa08060 },
  cel_mansion: { accent: 0x3a8a68, accent2: 0xd8a848, wall: 0xe8ecdc },
  warden_house: { accent: 0x8a7a3a, accent2: 0x5a7a40, wall: 0xe8dcc0, floor: 0xa87c50 },
  gamecorner: { accent: 0xd83a6a, accent2: 0xf0c040, wall: 0x5a3a78, floor: 0x6a4a5a, wains: 0x3a2a58, trim: 0x8a3a6a, cap: 0x2e2040, lamp: 0xff90c0, mood: 'dim', outside: 'void' },
};
const BY_BIOME = { ship: 'ship', hideout: 'hideout', tower: 'tower', office: 'office', mansion: 'mansion' };
const BY_ID = [[/^ssanne/, 'ship'], [/^tower\d/, 'tower'], [/^hideout/, 'hideout'], [/^silph/, 'office'], [/^mansion\d/, 'mansion'], [/^cin_lab/, 'office']];

/** Style for an area that names none. */
export function defaultStyle(D) {
  if (D.cave) return D.id === 'seafoam' || D.biome === 'ice' ? 'ice' : 'cave';
  if (/gym|dojo|e4_/.test(D.id)) return 'gym';
  for (const [re, s] of BY_ID) if (re.test(D.id)) return s;
  return BY_BIOME[D.biome] || 'room';
}

// Colors the shell itself is drawn in where the author left the style's own.
const TUNE = { room: { floor: 0xb98a5c, wall: 0xeee0c6 }, gym: { floor: 0xc4c0b8, wall: 0xdcd8d0 }, ship: { floor: 0xc09058 }, hideout: { floor: 0x6e7280 }, tower: { floor: 0x847a98 }, office: { floor: 0xc4c8d0, wall: 0xdfe3ea }, mansion: { floor: 0x8a6448, wall: 0x8a6a68 } };

const shade = (c, k) => new THREE.Color(c).multiplyScalar(k).getHex();
const blend = (a, b, t) => new THREE.Color(a).lerp(new THREE.Color(b), t).getHex();
const hsl = (c) => new THREE.Color(c).getHSL({}, THREE.SRGBColorSpace);
const vivid = (c) => { const h = hsl(c); return h.s > 0.3 && h.l > 0.3 && h.l < 0.8; };

/** Fills in derived colors. `over` is what the author set. */
export function resolveStyle(kind, S, D) {
  const base = ROOM_STYLES[kind] || ROOM_STYLES.room, over = D.shell || {};
  const o = { ...base, ...S, kind: ROOM_STYLES[kind] ? kind : 'room' };
  const set = (k, v) => { if (over[k] === undefined && v !== undefined) o[k] = v; };
  for (const k in TUNE[o.kind]) if (o[k] === base[k]) set(k, TUNE[o.kind][k]);
  if (o.kind === 'gym') {
    const th = over.theme || GYM_IDS[D.id] || ALIAS[D.biome] || D.biome, G = GYMS[th] || GYMS[ALIAS[th]];
    o.emblem = over.emblem || 'ball';
    if (G) {
      set('accent', G[0]); set('accent2', G[1]); o.emblem = over.emblem || G[2]; set('floor', G[3]); set('wall', G[4]);
      set('trim', blend(G[0], 0x30303a, 0.55)); set('wains', blend(shade(G[3], 0.6), G[0], 0.2)); set('cap', blend(G[0], 0x202028, 0.65));
      set('lamp', blend(G[0], 0xfff4e8, 0.7)); set('sun', blend(G[0], 0xfff4e8, 0.75)); if (G[5]) set('mood', G[5]);
      if (G[5] === 'dark') set('outside', 'void');
    }
  } else if (o.kind === 'room' && HOUSES[D.id] && over.theme !== false) for (const k in HOUSES[D.id]) set(k, HOUSES[D.id][k]);
  // follow the author's colors
  const woody = o.kind === 'room' || o.kind === 'ship' || o.kind === 'mansion';
  if (over.wall !== undefined && !woody) set('wains', shade(over.wall, 0.6));
  if (over.trim !== undefined) {
    { const l = hsl(over.trim).l; set('cap', l > 0.42 ? shade(blend(over.trim, over.wall ?? base.wall, 0.45), 0.3) : shade(over.trim, 0.7)); }
    if ((o.kind === 'gym' || o.kind === 'office' || o.kind === 'hideout') && vivid(over.trim)) {
      if (o.kind === 'gym' && hsl(over.trim).h > 0.08 && hsl(over.trim).h < 0.17 && o.emblem !== 'bolt') set('accent2', over.trim); else set('accent', over.trim);
    }
    if (o.kind === 'room' || o.kind === 'mansion') set('wains', blend(over.trim, o.wall, 0.3));
  }
  // bright trim works as gilding; the heavy stonework takes a deeper tone
  if (o.kind === 'gym' && over.trim !== undefined && hsl(over.trim).l > 0.45) o.trim = shade(blend(over.trim, o.wall, 0.6), 0.5);
  if (over.trim !== undefined && woody && hsl(over.trim).l > 0.5) { set('wains', shade(over.wall ?? base.wall, 0.6)); if (vivid(over.trim)) set('accent2', over.trim); }
  // dark palettes chosen by hand read as enclosed, lamplit halls
  const gloom = (over.floor !== undefined && hsl(over.floor).l < 0.3) || (over.wall !== undefined && hsl(over.wall).l < 0.32);
  if (gloom && !o.mood && (o.kind === 'gym' || o.kind === 'room' || o.kind === 'office')) set('mood', 'dim');
  if (gloom && o.kind === 'gym') set('windows', false);
  if (o.kind === 'room' && (gloom || over.tex === 'cloth')) { set('windows', false); set('outside', 'void'); }
  o.customFloor = over.tex !== undefined && over.tex !== base.tex;
  o.customWall = over.wallTex !== undefined && over.wallTex !== base.wallTex;
  return o;
}

export function moodOf(o, env) {
  const M = moodFor(o);
  // an author who lit the scene by hand gets most of that light back
  return env && (env.sunPower !== undefined || env.ambSky !== undefined) ? { ...M, key: 1 - (1 - M.key) * 0.5 } : M;
}
function moodFor(o) {
  const M = MOODS[o.kind] || MOODS.room;
  if (!o.mood || o.mood === 'bright') return M;
  const dark = o.mood === 'dark', k = dark ? 0.62 : 0.8, e = M.env;
  return { ...M, key: M.key * (dark ? 0.7 : 0.85), lampK: M.lampK * (dark ? 2.2 : 1.5), fill: M.fill * 1.6, follow: M.follow || [0.18, 0.17, 0.2],
    env: { ...e, sunPower: e.sunPower * k, ambSky: e.ambSky.map((v) => v * k), ambGround: e.ambGround.map((v) => v * k), charFill: dark ? [0.3, 0.28, 0.34] : [0.2, 0.2, 0.24], bloom: 1.3, vignette: dark ? 0.18 : 0.12 } };
}
