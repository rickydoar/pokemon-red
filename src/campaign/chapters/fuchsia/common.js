import { G } from '../../../state.js';
import { DEX } from '../../../data.js';
import { face, along, curve } from '../../geo.js';

// Small helpers shared by the Fuchsia chapter. Usable in Node.

export { face, along, curve };
export const N = Math.PI, S = 0, E = Math.PI / 2, W = -Math.PI / 2;

export const flag = (k) => !!G.S?.flags[k];
export const has = (k) => !!G.S?.bag[k];
export const here = () => G.area?.id || G.S?.area;

/** A rare-set species when that set is installed, else `fallback`. */
export const or = (id, fallback) => (DEX[id] ? id : fallback);

/** [x, z, yaw] at (x, z) facing (tx, tz). */
export const look = (x, z, tx, tz) => [x, z, face(x, z, tx, tz)];
/** [x, z, yaw] beside a polyline, facing across it. */
export const post = (pts, t, off, sharp) => { const p = along(sharp ? pts : curve(pts, 1), t, off); return [+p.x.toFixed(2), +p.z.toFixed(2), +p.yaw.toFixed(3)]; };

export const goal = (area, at, t, o = {}) => ({ area, x: at[0], z: at[1], t, ...o });

export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
/** Cheap smooth variation in 0..1 for terrain paint. */
export const wave = (x, z) => 0.5 + 0.25 * Math.sin(x * 0.11 + Math.sin(z * 0.07) * 2) + 0.25 * Math.sin(z * 0.13 + x * 0.05 + Math.sin(x * 0.09) * 1.5);

/** Story flags of this chapter. */
export const F = {
  laxE: 'b_fuch_lax_e', laxW: 'b_fuch_lax_w',
  teeth: 'fuch_teeth',
  safari: 'fuch_safari',
  quest: 'fuch_quest', questFound: 'fuch_quest_found', questDone: 'fuch_quest_done',
  reveal: 'fuch_reveal',
};

export const side = () => (flag(F.quest) && !flag(F.questDone) ? (flag(F.questFound) ? 'Side: tell Keeper Odile her Slowpoke is on its way' : 'Side: find the missing Slowpoke on Fuchsia beach') : '');

/** Handlers the story fills in for obstacles declared in the layouts. */
export const hooks = {};
export const hook = (id) => (api, b) => hooks[id]?.(api, b);
