import { face } from '../geo.js';

// Where the jump crossings lie. See README.md for the fields.
// `trails`, `decks` and `finds` extend the area in the usual layout format.

/** A bare deck under a crossing over existing water, so routes may pass. */
const deck = (a, b, w = 2.2, y = -0.6) => ({ path: [a, b], w, y, sharp: true });
/** A crossing centred on (x, z) heading toward (tx, tz). */
const toward = (x, z, tx, tz) => ({ at: [x, z], yaw: face(x, z, tx, tz) });

const POND_LAV = [[35.4, 27.2], [54.8, 34.8]];

export const PLACES = {
  k_route5: {
    noteSpots: true,
    finds: [{ id: 'jump_f_reeds', at: [45.5, 98.2], item: 'waterstone' }],
    jumps: [
      { id: 'r6_brook', main: true, kind: 'gap', look: 'brook', wet: true, at: [-6.5, 51], yaw: 1.3, len: 5, w: 3.2, drop: 1.4,
        span: [6, 11], pit: 6, tail: 2.5, walls: [[-8.3, 57.5, -17, 57]], label: 'Jump across the brook' },
      { id: 'r5_fence', kind: 'hurdle', look: 'fence', on: ['verm_r5_loop', 0.17], w: 2.6, label: 'Jump over the fence' },
      { id: 'r6_stones', kind: 'stones', look: 'river', wet: true, sealed: true, on: ['verm_r6_spur', 0.47], len: 8.5, hops: 3, drop: 1.0, tail: 5, label: 'Hop across the stepping stones' },
    ],
  },
  k_vermilion: {
    finds: [{ id: 'jump_f_light', at: [-63.5, 21.2], item: 'greatball', n: 5 }],
    jumps: [
      { id: 'v_crates', kind: 'hurdle', look: 'crates', sealed: true, on: ['verm_light', 0.44], len: 1.1, w: 2.4, label: 'Jump over the cargo' },
      { id: 'v_spools', kind: 'hurdle', look: 'barrier', on: ['verm_r11_loop', 0.27], w: 2.8, label: 'Jump over the barrier' },
    ],
  },
  k_route9: {
    finds: [{ id: 'jump_f_r9', at: [-105.5, 5.5], item: 'revive', n: 2 }],
    jumps: [
      { id: 'r9_chasm', main: true, kind: 'gap', look: 'canyon', at: [-17, -27.5], yaw: 1.3, len: 5.6, w: 3.4, drop: 6, pit: 9, tail: 3, label: 'Jump across the chasm' },
      { id: 'r9_log', kind: 'hurdle', look: 'pine', on: ['lav_r9_loop', 0.155], len: 1.1, w: 3, label: 'Jump over the fallen pine' },
    ],
  },
  k_celadon: {
    trails: [{ id: 'jump_glade', w: 2.8, sharp: true, pts: [[84, -52], [100, -52], [122, -52, 5.5]], name: 'Dewdrop Glade', sub: 'A garden stream guards this nook' }],
    finds: [{ id: 'jump_f_glade', at: [123.5, -52], item: 'rarecandy' }],
    jumps: [
      { id: 'cel_hedge', kind: 'hurdle', look: 'hedge', on: ['cel_gazebo', 0.27], len: 1.1, w: 2.6, label: 'Jump over the hedge' },
      { id: 'cel_lilies', kind: 'stones', look: 'lily', sealed: true, wet: true, ...toward(108, -52, 120, -52), len: 8.5, hops: 3, drop: 0.9, tail: 5, sand: 0.4, label: 'Hop across the lily pads' },
    ],
  },
  k_lavender: {
    decks: [deck([34.3, 26.8], [56, 35.3])],
    jumps: [
      { id: 'lav_stones', kind: 'stones', look: 'lantern', over: true, tint: 0xd0b0ff, from: POND_LAV[0], to: POND_LAV[1], hops: 6, label: 'Hop across the lantern stones' },
    ],
  },
  k_cycling: {
    trails: [{ id: 'jump_nook', w: 2.8, sharp: true, pts: [[-12, 106], [-12, 118], [-10, 134, 5.5]], name: 'Driftwood Nook', sub: 'A tide channel cuts it off' }],
    finds: [{ id: 'jump_f_nook', at: [-9.8, 135.5], item: 'ultraball', n: 5 }],
    jumps: [
      { id: 'cyc_gully', kind: 'gap', look: 'bridge', on: ['fuch_overlook', 0.765], len: 6.4, w: 2.6, drop: 6, pit: 5, tail: 4, label: 'Jump the broken bridge' },
      { id: 'cyc_posts', kind: 'stones', look: 'posts', sealed: true, wet: true, ...toward(-11.4, 123, -10, 134), len: 7.5, hops: 3, drop: 1.0, tail: 6, label: 'Hop across the posts' },
    ],
  },
};
