import { N, at, box } from './util.js';

// Vermilion Gym: a field of trash cans hiding two switches, then an electric barrier.

export const SIZE = [22, 36]; // x -11..11, z -18..18
/** 5 columns by 3 rows. Index = row * 5 + col, row 0 nearest the barrier. */
export const COLS = 5, ROWS = 3;
export const CANS = Array.from({ length: COLS * ROWS }, (_, i) => [-7.2 + (i % COLS) * 3.6, 0.6 + Math.floor(i / COLS) * 3.6]);
export const CAN_R = 0.45;
/** The barrier spans x -3..3 at this z; solid wall fills the rest. */
export const BARRIER = { z: -6, hw: 3 };

export const AT = {
  guide: at(4, 15.5, 0, 15.5),
  t1: at(-5, 13.5, 2, 13.5),
  t2: at(5, 10.8, -2, 10.8),
  t3: at(-4.5, -2.6, 2, -2.6),
  surge: at(0, -13, 0, -6),
};

export default {
  name: 'Vermilion Gym', sub: 'Leader: Lt. Surge', biome: 'electric', music: 'gym', style: 'gym',
  size: SIZE,
  ground: [
    box(-11, -5, 11, 18),
    box(-3, -9, 3, -3),
    box(-9, -18, 9, -7),
  ],
  exits: { verm_gym: { at: [0, 17.2], yaw: N, back: 2, r: 1.2, reach: 2, label: 'Leave' } },
  cam: { pitch: 0.72, dist: 13, minPitch: 0.5, maxYaw: 0.45, maxDist: 17 },
  blocks: [
    { id: 'verm_barrier', kind: 'gate', name: 'Electric barrier', label: 'Inspect barrier', at: [0, BARRIER.z], r: 1.2, box: [3.4, 0.5], until: 'surge', text: 'An electric barrier crackles across the doorway. Two locks hold it shut. The switches must be hidden somewhere in this room.' },
  ],
};

// Contract between story/gym.js and scene/gym.js.
// scene/common.js already adds a collider of radius CAN_R under every can; the scene only draws them.
// The barrier is open when G.S.flags.b_verm_barrier or G.S.flags.surge is set.
// The scene assigns `b.model = (A, b) => Object3D` on D.blocks[0] in build().
// A.onEvent(name, arg):
//   'search'  i          can i is being rummaged (shake, lid pops)
//   'lock1'   i          first switch found in can i: that can and the first lock lamp light up
//   'reset'   i          wrong second can i: sparks, lamps go dark
//   'open'    i          second switch found in can i: both lamps lit, barrier powers down
// On A.arrive() and every frame the scene should reflect the saved state above (no switch found unless open).
