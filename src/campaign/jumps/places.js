import { face } from '../geo.js';

// Where climbable blocks and low obstacles lie. See README.md for the fields.

const box = (u, v, w, d, h, o) => ({ u, v, w, d, h, ...o });
const post = (u, v, r, h, o) => ({ u, v, r, h, ...o });
const toward = (x, z, tx, tz) => ({ at: [x, z], yaw: face(x, z, tx, tz) });

/** A low hurdle across the path, closed off on both sides by something too tall to jump. */
const hurdle = (w, d, h, side, o = {}) => (S) => {
  const out = [box(0, 0, w * 2, d, h, { hurdle: true })];
  for (const sg of [-1, 1]) {
    const end = (o.span ? o.span[sg < 0 ? 0 : 1] : S.reach(sg, 0, w)) + 0.8;
    if (end > w + 1) out.push(box(sg * (w + end) / 2, 0, end - w, o.deep ?? 1, 2.2, { look: side, wall: true }));
  }
  return out;
};
/** Steps rising along v. Each [depth, height, width, u]. */
const stairs = (v, list, o) => list.map(([d, h, w, u = 0, more]) => { const b = box(u, v + d / 2, w, d, h, { ...o, ...more }); v += d; return b; });
/** Stepping stones along v, `gap` apart. */
const stones = (n, r, gap, h, zig = 0.5, o) => Array.from({ length: n }, (_, i) => post((i % 2 ? 1 : -1) * zig, (i - (n - 1) / 2) * (r * 2 + gap), r, h, o));

export const PLACES = {
  k_route5: {
    jumps: [
      // Route 6: one low, wide step across the road out of the underpass
      { id: 'r6_step', main: true, look: 'timber', at: [-6.5, 51], yaw: 1.3, from: [0, -3.6], to: [0, 3.6], parts: (S) => {
        const out = hurdle(4, 2.2, 0.45, 'thicket', { span: [6, 11], deep: 1.4 })(S);
        const ax = -8.3, az = 57.5, bx = -18, bz = 57, mx = (ax + bx) / 2, mz = (az + bz) / 2;
        out.push(box(S.u(mx, mz), S.v(mx, mz), Math.hypot(bx - ax, bz - az), 1.4, 2.2, { look: 'thicket', wall: true, ry: Math.atan2(-(bz - az), bx - ax) - S.yaw }));
        return out;
      } },
      // Route 5: a paddock fence to hop, with hay bales beside it
      { id: 'r5_fence', look: 'fence', on: ['verm_r5_loop', 0.17], parts: hurdle(2.6, 0.3, 0.6, 'rails', { deep: 0.5 }) },
      // Reed Shore: stepping stones over a stream
      { id: 'r6_stones', look: 'stone', sealed: true, on: ['verm_r6_spur', 0.45], pool: { d: 4.2, tail: 5 },
        parts: stones(2, 1.25, 1.1, 0.1), prize: { id: 'jump_f_reeds', at: [0.5, 9], item: 'waterstone' } },
    ],
  },
  k_vermilion: {
    jumps: [
      // Lighthouse Point: stacked cargo with a prize on top
      { id: 'v_crates', look: 'crate', at: [-57, 20.6], yaw: -Math.PI / 2, from: [0, -6.5], to: [0, 3.4],
        parts: stairs(-4.2, [[3, 0.65, 2.6], [3, 1.3, 2.6], [4.2, 1.95, 3]]),
        prize: { id: 'jump_f_light', at: [0, 4.2], item: 'greatball', n: 5 } },
      // Pylon Rise: a roadworks barrier
      { id: 'v_spools', look: 'barrier', on: ['verm_r11_loop', 0.27], parts: hurdle(2.8, 0.4, 0.6, 'drums', { deep: 1.2 }) },
    ],
  },
  k_route9: {
    jumps: [
      // sandstone ledges winding up beside the road
      { id: 'r9_shelf', look: 'mesa', at: [-26.5, -20], yaw: 0, from: [-2.2, -7.5], to: [1.6, 2],
        parts: [post(-2.2, -3.6, 1.5, 0.6), post(-2.2, -1, 1.5, 1.2), post(-1.8, 1.7, 1.6, 1.8), post(1.6, 2, 2.4, 2.4)],
        prize: { id: 'jump_f_r9', at: [2, 2.4], item: 'revive', n: 2 } },
      { id: 'r9_log', look: 'log', on: ['lav_r9_loop', 0.155], parts: hurdle(3, 0.6, 0.6, 'boughs', { deep: 1.2 }) },
    ],
  },
  k_celadon: {
    trails: [{ id: 'jump_glade', w: 3.2, sharp: true, pts: [[84, -52], [100, -52], [124, -52, 6]], name: 'Dewdrop Glade', sub: 'Lily pads float on a garden stream' }],
    jumps: [
      { id: 'cel_hedge', look: 'hedge', on: ['cel_gazebo', 0.27], parts: hurdle(2.6, 0.7, 0.6, 'tallhedge') },
      { id: 'cel_lilies', look: 'lily', sealed: true, ...toward(108, -52, 120, -52), pool: { d: 4.2, tail: 5, sand: 0.4 },
        parts: stones(2, 1.25, 1.1, 0.1), prize: { id: 'jump_f_glade', at: [0, 17], item: 'rarecandy' } },
    ],
  },
  k_lavender: {
    jumps: [
      // old mossy terraces on the green south-east of the square
      { id: 'lav_terrace', look: 'terrace', ...toward(13.5, 31, 20, 31), from: [0, -6.5], to: [0, 3],
        parts: stairs(-4.4, [[2.6, 0.6, 3.4], [2.6, 1.2, 3.4], [3.8, 1.8, 4]]),
        prize: { id: 'jump_f_lav', at: [0, 3.4], item: 'fullheal' } },
    ],
  },
  k_cycling: {
    trails: [{ id: 'jump_nook', w: 3.2, sharp: true, pts: [[-12, 106], [-12, 116], [-12, 134, 6.5]], name: 'Driftwood Nook', sub: 'Old pilings lead up to a lookout' }],
    jumps: [
      // a low boardwalk to hop onto on the way to the overlook
      { id: 'cyc_deck', look: 'deck', on: ['fuch_overlook', 0.27], parts: hurdle(2.6, 2.6, 0.55, 'planter', { deep: 1.2, span: [3.6, 3.6] }) },
      { id: 'cyc_posts', look: 'piling', ...toward(-12, 130, -12, 140), from: [0, -9], to: [0, 5.5],
        parts: [post(0, -5.6, 1.4, 0.6), post(1, -1.9, 1.4, 1.15), post(-0.4, 1.8, 1.4, 1.7), box(0, 6, 4.4, 4, 2.25, { look: 'deck' })],
        prize: { id: 'jump_f_nook', at: [0, 6.5], item: 'ultraball', n: 5 } },
    ],
  },
};
