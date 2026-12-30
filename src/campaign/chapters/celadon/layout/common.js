import { G } from '../../../../state.js';

// Shared helpers for the Celadon layouts. Pure data, usable in Node.

export const N = Math.PI, S = 0, E = Math.PI / 2, W = -Math.PI / 2;
export const has = (k) => !!(G.S?.flags[k] || G.S?.bag[k]);
export const num = (k) => +G.S?.flags[k] || 0;

/** Rectangle from its edges. */
export const box = (x0, z0, x1, z1, o = {}) => ({ rect: [(x0 + x1) / 2, (z0 + z1) / 2, (x1 - x0) / 2, (z1 - z0) / 2], ...o });
/**
 * Floor shapes for a set of rooms. Where two rooms overlap only slightly, a hidden bridge fills
 * the seam so the walkable area stays continuous.
 */
export function plan(rooms) {
  const R = Object.values(rooms), out = R.map((r) => box(...r));
  for (let i = 0; i < R.length; i++) for (let j = i + 1; j < R.length; j++) {
    const a = R[i], b = R[j], x0 = Math.max(a[0], b[0]), x1 = Math.min(a[2], b[2]), z0 = Math.max(a[1], b[1]), z1 = Math.min(a[3], b[3]);
    if (x1 < x0 || z1 < z0 || Math.min(x1 - x0, z1 - z0) >= 1.2) continue;
    if (x1 - x0 < z1 - z0) out.push(box(x0 - 1, z0, x1 + 1, z1)); else out.push(box(x0, z0 - 1, x1, z1 + 1));
  }
  return out;
}
/** Solid furniture or wall from its edges. scene/common.js turns these into colliders. */
export const solid = (kind, x0, z0, x1, z1, o = {}) => ({ kind, x: (x0 + x1) / 2, z: (z0 + z1) / 2, hw: (x1 - x0) / 2, hd: (z1 - z0) / 2, ...o });
/** Round solid. */
export const round = (kind, x, z, r, o = {}) => ({ kind, x, z, r, ...o });
/** Goal at a point. */
export const goal = (area, [x, z], t, o = {}) => ({ area, x, z, ...(t && { t }), ...o });

/** Every fixed position in a table of spots, for keeping scenery off them. */
export const spotsOf = (T, r = 2) => Object.values(T).flatMap((v) => (Array.isArray(v) ? (Array.isArray(v[0]) ? v : [v]) : Object.values(v))).map(([x, z]) => [x, z, r]);

// Story flags owned by this chapter. Scenery reads them with has().
// Events sent with api.event(name, arg) to A.onEvent:
//   k_celadon   'bloom' (index 0-2), 'quest' (perfume quest finished)
//   cel_mansion 'tea', 'eevee'
//   cel_gym     'badge'
//   gamecorner  'poster' (stairs revealed), 'spin' (cabinet played), 'prize'
//   hideout1    'lift' (lift unlocked)
//   hideout2    'door' (security door opened), 'boss' (Giovanni defeated), 'scope'
export const F = {
  welcome: 'cel_welcome',
  jackpot: 'cel_jackpot',
  captive: 'cel_captive',
  shared: 'cel_shared',
  wish: 'cel_wish',
  eevee: 'cel_eevee',
  poster: 'cel_poster',
  door: 'cel_door',
  boss: 'cel_boss',
  key: 'cel_liftkey',
  scope: 'cel_scope',
  coins: 'cel_coins',     // number of prize coins held
  coin: 'cel_coin_',      // + area tag and index: a loose pile of coins was picked up
  prize: 'cel_prize_',
  quest: 'cel_q_perfume',
  bloom: 'cel_q_bloom_',
  questDone: 'cel_q_done',
  stone: 'cel_stone',
  cut: 'b_cel_cut',
};
