import { KNOBS } from '../gfx/knobs.js';
import { clamp } from '../../core.js';

// Live graphics settings as nature applies them.

const num = (v, d) => (Number.isFinite(v) ? v : d);

/** Multiplier on level-of-detail and draw distances. */
export const liveDist = () => (KNOBS.dist === 1 ? 1 : clamp(num(KNOBS.dist, 1), 0.25, 2));

/** Share of small decorative plants to keep. */
export function liveFoliage(gentle) {
  if (KNOBS.foliage === 1) return 1;
  const f = clamp(num(KNOBS.foliage, 1), 0, 1);
  return gentle ? 1 - (1 - f) * 0.5 : f;
}

/** Multiplier on shadow casting distance; 0 means shadows are off. */
export const liveShadow = () => (KNOBS.shadow === 1 ? 1 : clamp(num(KNOBS.shadow, 1), 0, 2));

// Only kinds that cast no shadow, which are the small non-solid ground cover, may thin out.
export const thinnable = (K, it) => !K.cast && !it.solid;

/** Stable rank in 0..1 for thinning, independent of the hashes that pick models. */
export function thinRank(x, z) {
  let h = Math.imul(Math.round(x * 16) | 0, 0x27d4eb2d) ^ Math.imul(Math.round(z * 16) | 0, 0x165667b1);
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b); h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35); h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}
