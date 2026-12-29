import * as THREE from 'three';
import { LOOK } from '../shared.js';

// Optional color and style settings for water surfaces and waterfalls.

const BASE = { clear: 0x5fdcd8, shallow: LOOK.waterShallow, mid: 0x1aa3c4, deep: LOOK.waterDeep, abyss: 0x0c4c9c };

/** Named palettes accepted by opts.palette. */
export const WATER_PALETTES = {
  default: {},
  tropical: { clear: 0x8af0e0, shallow: 0x40dcc8, mid: 0x14b4c8, deep: 0x0c84c0, abyss: 0x0a5aa0, clarity: 1.3 },
  forest: { clear: 0x6ab89a, shallow: 0x3f9a84, mid: 0x24786e, deep: 0x16564e, abyss: 0x0e3a3a, clarity: 0.8, waves: 0.7, sparkle: 0.6 },
  autumn: { clear: 0x7cc0b0, shallow: 0x4aa4a4, mid: 0x2a7c94, deep: 0x1e5a7c, abyss: 0x163e60, clarity: 0.9 },
  swamp: { clear: 0x8a9a58, shallow: 0x6a7e44, mid: 0x4a6038, deep: 0x34482e, abyss: 0x24321f, foam: 0xc8c8a0, clarity: 0.45, waves: 0.4, caustics: 0.2, sparkle: 0.3 },
  cave: { clear: 0x4a8ab0, shallow: 0x2e6c9c, mid: 0x1e4c80, deep: 0x16346a, abyss: 0x0e2050, foam: 0xa8c8e8, clarity: 0.7, waves: 0.5, caustics: 0.3, sparkle: 0.5, reflectivity: 1.2 },
  crystal: { clear: 0x90e8ff, shallow: 0x58c8ff, mid: 0x3a90f0, deep: 0x4a58d8, abyss: 0x3a2ca0, glow: 0.35, clarity: 1.2, sparkle: 1.6, waves: 0.6 },
  pool: { clear: 0x80e8f8, shallow: 0x50d0f0, mid: 0x30b0e8, deep: 0x2090d8, abyss: 0x1870c0, clarity: 1.8, waves: 0.6, caustics: 1.6, shoreFoam: 0.4 },
  alpine: { clear: 0x90d8e0, shallow: 0x60b8d0, mid: 0x3a8cb8, deep: 0x2a64a0, abyss: 0x1e4680, clarity: 1.2 },
  murky: { clear: 0x9a9070, shallow: 0x80785c, mid: 0x6a6450, deep: 0x565244, abyss: 0x44403a, foam: 0xd8d0c0, clarity: 0.4, caustics: 0 },
  poison: { clear: 0xc890e0, shallow: 0xa860d0, mid: 0x8040b0, deep: 0x5c2c90, abyss: 0x3c1c68, foam: 0xe0c0f0, clarity: 0.5, glow: 0.2, waves: 0.5 },
  lava: { clear: 0xffd060, shallow: 0xffa030, mid: 0xff6a18, deep: 0xe04010, abyss: 0xa02008, foam: 0xffc040, clarity: 0.2, glow: 1.6, caustics: 0, sparkle: 0, reflectivity: 0, waves: 0.6, speed: 0.3 },
};

const STYLE = { clarity: 1, depth: 1, waves: 1, scale: 1, speed: 1, flowSpeed: 1, shoreFoam: 1, caustics: 1, sparkle: 1, reflectivity: 1, glow: 0, opacity: 1, swell: 1 };

const toCol = (v) => (Array.isArray(v) ? new THREE.Color().setRGB(v[0], v[1], v[2]) : new THREE.Color(v));

function resolve(p) {
  if (p === undefined || p === null) return {};
  if (typeof p === 'string' && WATER_PALETTES[p]) return WATER_PALETTES[p];
  if (typeof p === 'number' || typeof p === 'string' || p.isColor) return { deep: p };
  if (Array.isArray(p)) {
    if (p.length === 5) return { clear: p[0], shallow: p[1], mid: p[2], deep: p[3], abyss: p[4] };
    if (p.length === 3) return { shallow: p[0], mid: p[1], deep: p[2] };
    if (p.length === 2) return { shallow: p[0], deep: p[1] };
    return { deep: p[0] };
  }
  return { ...(typeof p.preset === 'string' ? WATER_PALETTES[p.preset] : null), ...p };
}

/** Returns null when nothing custom was asked for. */
export function waterStyle(opts) {
  const P = resolve(opts.palette);
  const has = Object.keys(P).length > 0 || Object.keys(STYLE).some((k) => opts[k] !== undefined) || opts.foam !== undefined;
  if (!has) return null;
  const c = {};
  for (const k in BASE) if (P[k] !== undefined) c[k] = toCol(P[k]);
  if (Object.keys(c).length) {
    const white = new THREE.Color(1, 1, 1);
    if (!c.deep) c.deep = c.mid ? c.mid.clone().multiplyScalar(0.7) : c.shallow ? c.shallow.clone().multiplyScalar(0.5) : c.clear ? c.clear.clone().multiplyScalar(0.4) : c.abyss.clone().multiplyScalar(1.5);
    if (!c.shallow) c.shallow = c.mid ? c.mid.clone().lerp(white, 0.25) : c.clear ? c.clear.clone().lerp(c.deep, 0.2) : c.deep.clone().lerp(white, 0.4);
    if (!c.mid) c.mid = c.shallow.clone().lerp(c.deep, 0.5);
    if (!c.clear) c.clear = c.shallow.clone().lerp(white, 0.15);
    if (!c.abyss) c.abyss = c.deep.clone().multiplyScalar(0.6);
  } else for (const k in BASE) c[k] = toCol(BASE[k]);
  const s = { ...c, foam: toCol(P.foam ?? 0xffffff), custom: Object.keys(BASE).some((k) => P[k] !== undefined) };
  for (const k in STYLE) { const v = opts[k] ?? P[k]; s[k] = Number.isFinite(v) ? v : STYLE[k]; }
  // `foam` is accepted as a color in the palette or as a strength on opts
  if (Number.isFinite(opts.foam)) { if (opts.foam <= 8) s.shoreFoam = opts.foam; else s.foam = toCol(opts.foam); }
  else if (opts.foam !== undefined) s.foam = toCol(opts.foam);
  return s;
}
