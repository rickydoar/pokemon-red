import { stairs } from '../../../../dungeons/kit.js';
import { at, dress, N, W } from '../../layout/util.js';
import tunnelLook from '../../look/tunnel.js';

// Rock Tunnel B1F: the damp lower gallery. Stairs from 1F land at the south end, the passage winds
// past an underground pool and climbs out to Lavender Town in the north-east.

export const PASSAGE = [[-12, 23], [-12, 17], [-5, 11], [6, 11], [12, 4], [10, -5], [2, -9], [-3, -16], [2, -22], [11, -24], [21, -24]];

export const B1 = {
  passage: PASSAGE,
  up: [-12, 23], out: [21, -24],
  halls: { foot: [-12, 18, 5], pool: [3, 11, 6.5], bend: [11, -2, 5], mouth: [12, -24, 5.5] },
  pillars: [[4.5, 8.2, 1.2]],
  // side rooms
  dig: [-27, 3], // old diggings off the first bend
  den: [-22, -22], // hidden hollow
  dark: [31, -3], // end of the passage kept for Flash
  spots: {
    hiker: at(11.5, -27, 17, -24),
    trainer: at(-29, 1, -25, 5),
    supply: [6, 14.5],
    cart: [-29.5, 5.5],
    reward: [32.5, -3],
    cairn: [13.4, 0.8],
    paras: [-20, -24, 0.6],
  },
};

const H = B1.halls;
const far = (x, z, [a, b], r) => Math.hypot(x - a, z - b) > r;

export const SITE = {
  id: 'lav_fl_r_flash', kind: 'flash', at: [26, -3], size: [18, 8],
  entry: [18.5, -3], exit: [32.5, -3], exitW: 4,
  purpose: 'Side passage to a reward that needs Flash',
  note: 'A straight 4 m wide passage runs east from the bend hall (x 16..28, z -5..-1) into a round chamber of radius 4 centred on (31, -3). The reward pickup stands at the exit point. No props or lights inside.',
  allow: ['lav_fl_r_cache'],
};

const def = {
  name: 'Rock Tunnel', floorTitle: 'Sunken Gallery', cave: true, biome: 'cave', habitat: 'cave', music: 'cave', style: 'cave',
  ground: [
    { path: [[-12, 24], ...PASSAGE.slice(1, -1), [22, -24]], w: 3 },
    ...Object.values(H).map((d) => ({ disc: d })),
    // the passage kept for Flash
    { path: [[14, -3], [29, -3]], w: 2, sharp: true },
    { disc: [...B1.dark, 4] },
    ...B1.pillars.map((d) => ({ disc: d, cut: true })),
  ],
  enc: [['machop', 22, 25, 22], ['zubat', 21, 24, 16], ['geodude', 22, 25, 18], ['mankey', 22, 25, 10], ['onix', 23, 25, 12], ['golbat', 24, 25, 8], ['rhyhorn', 23, 25, 8], ['graveler', 25, 25, 6]],
  wild: (x, z) => far(x, z, B1.up, 11) && far(x, z, B1.out, 14),
  wildRate: 0.28,
  roam: [[0, 12, 2], [10, -3, 1.8], [-2, -15, 1.5], [-17, 9, 1.2]],
  exits: stairs('rocktunnel_b1',
    { at: B1.up, yaw: N, back: 4, r: 2, floorLabel: 'Climb the steps to 1F' },
    { at: B1.out, yaw: W, back: 4, r: 2, label: 'Leave for Lavender Town' }),
  trails: [
    { id: 'lav_fl_r_dig', kind: 'spur', w: 2.4, pts: [[-9, 13], [-18, 9], [...B1.dig, 5]], name: 'Old Diggings', sub: 'Pick marks cover every wall' },
    { id: 'lav_fl_r_den', kind: 'hidden', w: 2, pts: [[-4, -16], [-13, -17], [...B1.den, 4.5]], name: 'Embercap Hollow', sub: 'Mushrooms glow like coals' },
  ],
  finds: [
    { id: 'lav_fl_r_dig_item', at: [-27, -0.5], item: 'nugget', hide: 'mound', text: 'Something heavy glints under the loose gravel…' },
    { id: 'lav_fl_r_bend_item', at: [9.5, -5.8], item: 'superpotion', n: 3, hide: 'barrel' },
    { id: 'lav_fl_r_den_item', at: [-24, -23.5], item: 'fullheal', n: 3, hide: 'mushroom' },
  ],
  sites: [SITE],
};

// Cooler, wetter stone than the floor above. Lichen and path colors are shared with 1F's shader.
export const b1 = dress(def, {
  ...tunnelLook,
  look: { ...tunnelLook.look, rock: { a: 0x7c7a7c, b: 0x6e7078, warm: 0x8a7a70, deep: 0x646870 }, floor: { ...tunnelLook.look.floor, a: 0x7a726c, b: 0x6c6868 } },
});
