import { N, S, E, W, box, block, keepClear } from '../shared.js';

// Viridian Gym. Each of the two lower halls has several arrow tiles. One of them carries the
// player over a floor switch, which drops the gate ahead, and on into the next hall. The others
// spin the player around and dump them back at the start of the hall.

export const GYM = {
  exit: [0, 26.4],
  // floor plan, as [x0, z0, x1, z1]
  rooms: {
    foyer: [-8, 20, 8, 27],
    neck: [-3, 16, 3, 21],
    hall1: [-14, 3, 14, 17],
    lane1: [8, -3, 12, 4],
    hall2: [-14, -16, 14, -2],
    vaultDoor: [-18, -11, -13, -7],
    vault: [-25, -14, -17, -4],
    lane2: [-2, -22, 2, -15],
    throne: [-11, -36, 11, -21],
  },
  gates: [
    { id: 'lg_gymgate1', flag: 'lg_arrow1', at: [10, 0.5], hw: 2 },
    { id: 'lg_gymgate2', flag: 'lg_arrow2', at: [0, -18.5], hw: 2 },
    { id: 'lg_vaultgate', flag: 'lg_vaultopen', at: [-15.5, -9], hw: 2, yaw: E, side: true },
  ],
  /**
   * Arrow tiles. `path` is the ride. `opens` is the flag of the gate this ride unlocks; the
   * switch lies under path[press]. Rides of a stage stop working once `stage` is solved.
   */
  arrows: [
    // first hall
    { id: 'a1', stage: 'lg_arrow1', opens: 'lg_arrow1', at: [-9, 10], path: [[-9, 6], [10, 6], [10, -5.5]], press: 1 },
    { id: 'a2', stage: 'lg_arrow1', at: [-1, 9], path: [[-1, 6.5], [5, 6.5], [5, 14], [1.5, 14]] },
    { id: 'a3', stage: 'lg_arrow1', at: [10, 9.5], path: [[10, 5], [-4, 5], [-4, 14], [-1.5, 14]] },
    // second hall
    { id: 'b1', stage: 'lg_arrow2', opens: 'lg_arrow2', at: [-8, -10.5], path: [[-8, -13.5], [0, -13.5], [0, -24.5]], press: 1 },
    { id: 'b2', stage: 'lg_arrow2', at: [-1, -11], path: [[-1, -13.5], [11.5, -13.5], [11.5, -5], [8, -5]] },
    { id: 'b3', stage: 'lg_arrow2', at: [5, -11.5], path: [[5, -13.5], [-11.5, -13.5], [-11.5, -4.5], [6, -4.5]] },
    { id: 'b4', stage: 'lg_vaultopen', opens: 'lg_vaultopen', at: [-5, -5], path: [[-5, -7.5], [-11, -7.5], [-11, -9], [-20, -9]], press: 1, bonus: true },
  ],
  spots: {
    guide: [-4.5, 23, E],
    statueL: [-6, 21.5, S],
    statueR: [6, 21.5, S],
    t1: [12, 12, W],
    t2: [-12, 13.5, E],
    t3: [2, -4, N],
    t4: [-4.5, -24, 0.8],
    persian: [4, -31, -0.5],
    giovanni: [0, -31.5, S],
    desk: [0, -34.5, S],
    ledger: [-21.5, -12, S],
  },
};

const R = GYM.rooms;
export default {
  name: 'Viridian Gym', sub: 'The ground itself obeys its master', biome: 'earth', music: 'gym', habitat: 'indoor',
  center: 'v_center', spotLook: 'cave',
  ground: Object.values(R).map((r) => box(...r)),
  exits: { vir_gym: { at: GYM.exit, yaw: N, back: 2, r: 1.2, reach: 1.8, label: 'Leave' } },
  cam: { pitch: 0.8, dist: 12, maxDist: 18 },
  shell: { floor: 0x8a7458, wall: 0x6e6258, trim: 0x3a2c24, bg: 0x120e0c, height: 5 },
  keep: keepClear(GYM.spots),
  blocks: GYM.gates.map((g) => block({
    id: g.id, kind: 'gate', look: 'gymgate', at: g.at, yaw: g.yaw || 0, r: 1.8, box: [g.hw + 0.5, 0.5], until: g.flag, label: 'Inspect gate',
    text: 'A heavy stone gate. A groove runs from its base to a switch set into the floor. One of the arrow tiles must lead across it.',
  })),
  places: [{ id: 'lg_vault', at: [-21, -9], r: 3.5, name: 'Hidden Vault', sub: 'Where the Gym kept its other books', kind: 'hidden' }],
  finds: [
    { id: 'lg_f_vault', at: [-22.5, -6.5], item: 'rarecandy', n: 2, hide: 'crate', text: 'The crate is stamped with a faded red R…' },
  ],
};
