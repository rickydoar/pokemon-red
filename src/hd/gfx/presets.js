// Graphics presets, persistence and the choice of build quality at boot.
// No imports: src/hd/shared.js reads this before anything else is built.

export const STORE_KEY = 'pokemon-red-3d-graphics-v1';

// World detail is fixed when the world is built. `level` stays one of the four original names.
export const DETAIL = {
  low: { k: 0.4, level: 'low', label: 'Low' },
  modest: { k: 0.55, level: 'medium', label: 'Modest' },
  medium: { k: 0.7, level: 'medium', label: 'Medium' },
  balanced: { k: 0.85, level: 'medium', label: 'Balanced' },
  high: { k: 1, level: 'high', label: 'High' },
  ultra: { k: 1.4, level: 'ultra', label: 'Ultra' },
};

// Draw distance and foliage are absolute, with 100 meaning the original High.
// These are the amounts a world built at `k` has on its own.
export const builtDist = (k) => Math.round(60 + 40 * k);
export const builtFoliage = (k) => Math.round(50 + 50 * k);
export const builtShadow = (k) => (k <= 0.4 ? 'low' : 'high');
export const builtRefl = (k) => (k > 1 ? 'ultra' : k >= 1 ? 'high' : 'off');

export const SHADOWS = {
  off: { size: 512, reach: 0, label: 'Off' },
  low: { size: 1024, reach: 0.7, label: 'Low' },
  medium: { size: 1536, reach: 0.85, label: 'Medium' },
  high: { size: 2048, reach: 1, label: 'High' },
  ultra: { size: 3072, reach: 1.2, label: 'Ultra' },
};

const pct = (v) => [v, v + '%'];
export const OPTIONS = {
  scale: [50, 60, 70, 75, 80, 85, 90, 95, 100, 110, 125, 150].map(pct),
  shadow: Object.entries(SHADOWS).map(([k, s]) => [k, s.label]),
  dist: [60, 68, 76, 82, 88, 94, 100, 108, 116, 125].map(pct),
  foliage: [40, 50, 60, 70, 78, 85, 93, 100, 110, 120].map(pct),
  refl: [['off', 'Off'], ['low', 'Light'], ['high', 'Standard'], ['ultra', 'Sharp']],
  post: [['off', 'Off'], ['low', 'Low'], ['medium', 'Medium'], ['balanced', 'Balanced'], ['high', 'High'], ['ultra', 'Ultra']],
  aa: [['off', 'Off'], ['fxaa', 'FXAA'], ['2x', 'MSAA 2×'], ['4x', 'MSAA 4×']],
  detail: Object.entries(DETAIL).map(([k, d]) => [k, d.label]),
  cap: [[30, '30 FPS'], [40, '40 FPS'], [45, '45 FPS'], [60, '60 FPS'], [90, '90 FPS'], [120, '120 FPS'], [0, 'Unlimited']],
  adaptive: [[false, 'Off'], [true, 'On']],
  fps: [[false, 'Off'], [true, 'On']],
};
export const QUALITY_KEYS = ['scale', 'shadow', 'dist', 'foliage', 'refl', 'post', 'aa', 'detail'];
export const DISPLAY_KEYS = ['cap', 'adaptive', 'fps'];

const make = (id, label, detail, blurb, o = {}) => {
  const k = DETAIL[detail].k;
  return { id, label, blurb, v: { scale: 100, shadow: builtShadow(k), dist: builtDist(k), foliage: builtFoliage(k), refl: builtRefl(k), post: DETAIL[detail].level, aa: { low: 'fxaa', medium: '2x', high: '4x', ultra: '4x' }[DETAIL[detail].level], detail, ...o } };
};

// Ordered from cheapest to richest. low, medium, high and ultra match the original ?q= levels.
export const PRESETS = [
  make('minimum', 'Minimum', 'low', 'For the slowest devices. Fewer pixels, no shadows or effects.', { scale: 75, shadow: 'off', dist: 60, foliage: 50, post: 'off' }),
  make('low', 'Low', 'low', 'Lighter scenery and simple effects.'),
  make('modest', 'Modest', 'modest', 'A step up from Low, with fuller grass and ambient shading.', { shadow: 'medium', aa: 'fxaa' }),
  make('medium', 'Medium', 'medium', 'Sharp shadows and smoother edges.'),
  make('balanced', 'Balanced', 'balanced', 'Adds water reflections and richer scenery.', { refl: 'low', post: 'balanced' }),
  make('fine', 'High−', 'high', 'Just under High. Lighter reflections, effects and foliage.', { scale: 95, dist: 94, foliage: 93, refl: 'low', post: 'balanced', aa: '2x' }),
  make('high', 'High', 'high', 'The intended look of the game.'),
  make('ultra', 'Ultra', 'ultra', 'Longer views, denser grass and sharper reflections.'),
];
export const PRESET = Object.fromEntries(PRESETS.map((p) => [p.id, p]));
const ALIAS = { lowest: 'minimum', min: 'minimum', med: 'medium', mid: 'medium', max: 'ultra' };
export const presetId = (s) => { const id = ALIAS[s] || s; return typeof id === 'string' && Object.hasOwn(PRESET, id) ? id : null; };

const valid = (k, v) => OPTIONS[k]?.some(([o]) => o === v);
export function clean(src, keys) {
  const out = {};
  if (src && typeof src === 'object') for (const k of keys) if (valid(k, src[k])) out[k] = src[k];
  return out;
}

export function readStored() {
  try {
    const s = JSON.parse(localStorage.getItem(STORE_KEY));
    if (!s || s.v !== 1) return {};
    return { preset: presetId(s.preset), custom: clean(s.custom, QUALITY_KEYS), ...clean(s, DISPLAY_KEYS) };
  } catch { return {}; }
}
export function writeStored(s) {
  try { localStorage.setItem(STORE_KEY, JSON.stringify({ v: 1, ...s })); return true; } catch { return false; }
}

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

/** Live multipliers for a world built at `k`. Settings that match that world give the neutral values. */
export function knobsFor(v, k) {
  const built = SHADOWS[builtShadow(k)].reach, sh = SHADOWS[v.shadow].reach;
  return {
    dist: clamp(v.dist / builtDist(k), 0.5, 1.3),
    foliage: clamp(v.foliage / builtFoliage(k), 0.3, 1),
    shadow: sh ? clamp(sh / built, 0.5, 1.2) : 0,
    refl: v.refl === builtRefl(k) ? null : v.refl,
  };
}

/** Filled in by bootQuality(). */
export const BOOT = { preset: 'high', device: { preset: 'high' }, values: { ...PRESET.high.v }, stored: {}, forced: false, k: 1, level: 'high' };

/**
 * Picks the quality the world is built with: ?low or ?q= first, then the player's saved
 * settings, then `device`.
 *
 * `device` is the default for this hardware. It may be a preset name ('medium', 'balanced'),
 * the QUALITY object src/hd/shared.js computed ({ level }), or an object of defaults:
 *   { preset: 'modest', cap: 60, adaptive: true, maxPR: 1.25, pixelRatio: () => 1.1, ...overrides }
 * `pixelRatio` or `maxPR` (with an optional `maxPixels` budget) sets what 100% render scale means.
 * A numeric `fps` is read as a frame cap. Any key of OPTIONS may be overridden.
 */
export function bootQuality(params, device = 'high') {
  const d = typeof device === 'string' ? { preset: device } : device || {};
  const devPreset = presetId(d.preset) || presetId(d.quality) || presetId(d.level) || 'high';
  const dev = { ...d, ...(typeof d.fps === 'number' ? { cap: d.cap ?? d.fps } : {}), fps: d.fps === true, preset: devPreset, overrides: clean(d, QUALITY_KEYS) };
  const stored = readStored();
  const url = params.has('low') ? 'low' : presetId(params.get('q'));
  const preset = url || stored.preset || devPreset;
  const values = { ...PRESET[preset].v };
  if (!url) Object.assign(values, stored.preset ? stored.custom : dev.overrides);
  const D = DETAIL[values.detail];
  Object.assign(BOOT, { preset, device: dev, values, stored, forced: !!url, k: D.k, level: D.level });
  return { level: D.level, k: D.k, low: D.level === 'low' };
}
