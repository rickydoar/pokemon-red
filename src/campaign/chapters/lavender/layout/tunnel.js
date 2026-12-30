import { at, beside, N, S } from './util.js';

// Rock Tunnel. Entered at the south end (from Route 10) and left at the north end (to Lavender Town).
// The main passage winds through four chambers.

export const PASSAGE = [[-30, 44], [-30, 30], [-14, 22], [8, 24], [26, 14], [24, -4], [6, -10], [-14, -6], [-28, -16], [-22, -32], [-2, -36], [16, -34], [28, -46]];

export const TUNNEL = {
  passage: PASSAGE,
  entrance: [-30, 45], exit: [29, -48],
  // named chambers [x, z, r]
  halls: { mouth: [-30, 34, 8], echo: [4, 23, 10], bend: [26, 4, 8], deep: [-12, -7, 10], north: [4, -35, 9], exit: [26, -43, 7] },
  // stone pillars cut out of the floor [x, z, r]
  pillars: [[8, 19, 1.6], [-14, -11, 1.8]],
  grotto: [46, -14],
  nook: [-46, 6],
  secret: [-36, -48],
  spots: {
    hiker: at(-26, 33, -30, 40),
    hiker2: at(22, -41, 28, -45),
    t_hiker: at(-12, 25, -12, 19),
    t_nerd: at(22, 8, 28, 8),
    t_picnicker: beside(PASSAGE, 0.5, 2.2),
    t_blackbelt: beside(PASSAGE, 0.8, -2.2),
    lost: at(47, -16, 40, -12),
    onix: at(-37, -50, -32, -44),
  },
};

const H = TUNNEL.halls;
export default {
  name: 'Rock Tunnel', sub: 'A long dark winds beneath the mountain', cave: true, biome: 'cave', habitat: 'cave', music: 'cave', style: 'cave',
  ground: [
    { path: [[-30, 46], ...PASSAGE.slice(1), [30, -50]], w: 4 },
    ...Object.values(H).map((d) => ({ disc: d })),
    ...TUNNEL.pillars.map((d) => ({ disc: d, cut: true })),
  ],
  enc: [['machop', 21, 24, 24], ['zubat', 20, 23, 20], ['geodude', 21, 24, 18], ['mankey', 21, 24, 12], ['onix', 22, 25, 10], ['golbat', 23, 25, 6], ['rhyhorn', 22, 24, 6], ['graveler', 25, 25, 4]],
  wild: (x, z) => Math.hypot(x + 30, z - 38) > 14 && Math.hypot(x - 28, z + 46) > 10,
  wildRate: 0.4,
  roam: [[0, 24, 3], [36, 30, 2], [28, 2, 2.5], [-10, -4, 3], [6, -36, 3]],
  exits: {
    tunnel_n: { at: TUNNEL.entrance, yaw: N, back: 4, label: 'Leave for Route 10' },
    tunnel_s: { at: TUNNEL.exit, yaw: -0.8, back: 4, label: 'Leave for Lavender Town' },
  },
  trails: [
    // a side gallery looping between the echo hall and the deep hall
    { id: 'lav_rt_loop', kind: 'loop', w: 3, pts: [[6, 28], [22, 36], [40, 26], [42, 10], [30, 4]] },
    { id: 'lav_rt_nook', kind: 'spur', w: 3, pts: [[-20, 24], [-32, 16], [-46, 6, 6]], name: 'Dripping Nook', sub: 'Water ticks somewhere in the dark' },
    { id: 'lav_rt_grotto', kind: 'spur', w: 3, pts: [[26, -2], [40, -4], [46, -14, 7]], name: 'Glowcap Grotto', sub: 'Mushrooms light the way' },
    { id: 'lav_rt_secret', kind: 'hidden', w: 2.4, pts: [[-24, -30], [-34, -36], [-36, -48, 7]], name: "Onix's Den", sub: 'Something enormous sleeps here' },
  ],
  finds: [
    { id: 'lav_rt_nook_item', at: [-48, 4], item: 'moonstone', hide: 'crystal' },
    { id: 'lav_rt_grotto_item', at: [50, -13], item: 'ether', n: 2, hide: 'mushroom' },
    { id: 'lav_rt_den', at: [-40, -47], item: 'rarecandy', hide: 'mound' },
    { id: 'lav_rt_deep', at: [-18, -3], item: 'repel', n: 3 },
  ],
};
