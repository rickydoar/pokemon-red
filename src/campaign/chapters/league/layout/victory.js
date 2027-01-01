import { N, S, E, W, block, keepClear } from '../shared.js';

// Victory Road. Two stone barriers seal the way north. Each drops when boulders are pushed
// with Strength onto the floor switches in front of it.

const path = (pts, w = 3.6) => ({ path: pts, w });
const room = (x, z, r) => ({ disc: [x, z, r] });

export const VICTORY = {
  south: [0, 62],
  north: [0, -66],
  /**
   * Boulders. `at` is where the boulder rests, `to` the switch it belongs on. `ways` lists the
   * directions offered to the player; the first is correct. Without `ways` the push is direct.
   */
  puzzles: [
    {
      id: 'lg_vr1', flag: 'lg_vr1', gate: [0, 22], hw: 2.2,
      boulders: [{ id: 'lg_vrb1', at: [-6, 33], to: [-6, 28] }],
    },
    {
      id: 'lg_vr2', flag: 'lg_vr2', gate: [6, -30], hw: 2.2,
      boulders: [
        { id: 'lg_vrb2', at: [0, -18], to: [0, -23], ways: ['north', 'west', 'south'] },
        { id: 'lg_vrb3', at: [11, -17], to: [15, -17], ways: ['east', 'north', 'west'] },
      ],
    },
  ],
  // a third boulder that simply blocks a side tunnel
  sideBoulder: { id: 'lg_vrb4', at: [-30, 2], push: [0, -3] },
  ember: [-46, -30, 10], // Moltres' old roost. `spots.moltres` still places its perch
  spots: {
    sapper: [4, 54, -1.2],
    t1: [2.2, 45, W],
    t2: [-12, 10, 0.4],
    t3: [20, 4, -1.9],
    t4: [21, 49, -1.2],
    t5: [-2, -44, 1.3],
    t6: [2.6, -52, W],
    moltres: [-48, -32, 1.2],
    scout: [-36, 4, E],
    tablet: [24, -46, -1.2],
  },
};

const ENC = [['machoke', 42, 46, 4], ['graveler', 42, 46, 4], ['golbat', 42, 46, 3], ['onix', 43, 47, 2], ['marowak', 43, 46, 2], ['venomoth', 42, 45, 2], ['rhyhorn', 43, 46, 2]];
const ENC_DEEP = [['machoke', 44, 48, 3], ['golem', 45, 48, 2], ['golbat', 44, 48, 3], ['onix', 45, 48, 2], ['marowak', 44, 48, 2], ['rhydon', 46, 48, 1], ['machamp', 46, 48, 0.7], ['rapidash', 45, 48, 1]];

export default {
  name: 'Victory Road', sub: 'The final trial beneath the mountain', biome: 'cave', music: 'cave', habitat: 'cave', cave: true,
  center: 'v_center', spotLook: 'cave',
  liftAt: [-2, 56, E], // where the hoist from 3F sets the player down
  shell: { floor: 0x8a7a68, wall: 0x6e625a, trim: 0x4a403a, bg: 0x0c0a0a },
  ground: [
    room(0, 56, 8), { path: [[0, 56], [0, 63]], w: 3, sharp: true },
    path([[0, 52], [0, 40]]),
    // first puzzle hall
    { oval: [0, 33, 11, 8] },
    { path: [[0, 28], [0, 16]], w: 2.2, sharp: true },
    room(0, 13, 6),
    // middle: west way, east way and a crossing form a loop
    path([[0, 13], [-14, 8], [-18, -4], [-8, -14], [4, -18]]),
    room(-14, 7, 6),
    path([[0, 13], [16, 12], [24, 2], [20, -10], [8, -17]]),
    room(22, 3, 7),
    path([[-16, 0], [0, -2], [20, 0]], 3),
    room(0, -2, 5),
    // second puzzle hall
    { oval: [6, -19, 13, 8.5] },
    { path: [[6, -25], [6, -35]], w: 2.2, sharp: true },
    path([[6, -36], [0, -44], [0, -58]], 4),
    room(1, -46, 7),
    room(0, -60, 7), { path: [[0, -60], [0, -67]], w: 3, sharp: true },
  ],
  trails: [
    { id: 'lg_vrloop', kind: 'loop', w: 3, pts: [[6, 56], [18, 52], [24, 42], [18, 35], [8, 33]], name: 'Echo Gallery', sub: 'Every footstep comes back twice' },
    { id: 'lg_vrcache', kind: 'spur', w: 2.2, sharp: true, pts: [[-17, 2], [-30, 2], [-34, 2], [-39, 3, 6]], name: 'Sealed Cache', sub: 'Supplies left by an earlier expedition' },
    { id: 'lg_vrember', kind: 'spur', w: 3, pts: [[-5, -20], [-18, -24], [-30, -22], [-38, -28], [-46, -30, 10]], name: 'Abandoned Roost', sub: 'Warm ashes and an empty nest', goalR: 9 },
    { id: 'lg_vrshrine', kind: 'spur', w: 3, pts: [[4, -45], [14, -48], [24, -46, 6]], name: 'Hall of Names', sub: 'Every challenger carved a mark here' },
  ],
  exits: {
    victory_s: { at: VICTORY.south, yaw: N, back: 4, r: 2, label: 'Leave for Route 23' },
    victory_up1: { at: VICTORY.north, yaw: S, back: 4, r: 2, floorLabel: 'Climb to 2F · Cinder Gallery' },
  },
  zones: [
    { id: 'lg_vr_low', name: 'Victory Road', sub: 'The final trial beneath the mountain', ground: [{ rect: [0, 40, 80, 35] }], enc: ENC },
    { id: 'lg_vr_deep', name: 'Victory Road Depths', sub: 'Only the strongest press on', ground: [{ rect: [0, -35, 80, 40] }], enc: ENC_DEEP },
  ],
  wild: (x, z) => z < 48 && z > -54 && Math.hypot(x + 46, z + 30) > 14 && !VICTORY.puzzles.some((p) => Math.hypot(x - p.gate[0], z - p.gate[1] - 10) < 12),
  wildRate: 0.35,
  roam: [[-14, 8, 3], [22, 3, 3], [0, -2, 2.5], [22, 44, 1.5]],
  finds: [
    { id: 'lg_f_echo', at: [24.5, 42], item: 'maxpotion', n: 2, hide: 'rock' },
    { id: 'lg_f_cache', at: [-41, 1], item: 'tm_swordsdance' },
    { id: 'lg_f_deep', at: [26, 0], item: 'ultraball', n: 5, hide: 'crystal' },
    { id: 'lg_f_names', at: [26, -49], item: 'rarecandy', n: 2, hide: 'mound' },
  ],
  keep: keepClear([VICTORY.spots, [-5.5, 57.5], VICTORY.puzzles.flatMap((p) => p.boulders.flatMap((b) => [b.at, b.to]))], 2.5),
  blocks: [
    ...VICTORY.puzzles.map((p) => block({ id: p.id, kind: 'gate', look: 'stonegate', at: p.gate, r: 2.2, box: [p.hw + 1, 0.7], until: p.flag, label: 'Inspect barrier', puzzle: p.id })),
    block({ id: VICTORY.sideBoulder.id, kind: 'strength', at: VICTORY.sideBoulder.at, r: 2.2, box: [3.2, 1], push: VICTORY.sideBoulder.push, yaw: -Math.PI / 2 }),
  ],
};
