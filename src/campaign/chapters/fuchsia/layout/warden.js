import { look, S } from '../common.js';

// The Safari warden's cluttered lodge. A boulder corks the storeroom on the east side.

const at = {
  warden: [0, -2.2, S],
  aide: look(-4.5, 1.5, -1, 2),
  pet: look(-3, -2.5, 0, 0),
  display: [4.2, -4.6],
  boulder: [8.6, 0],
};

export default {
  name: "Warden's House", sub: 'Keeper of the Safari Zone', style: 'room',
  size: [16, 13],
  ground: [
    { rect: [0, 0, 8, 6.5] },
    { rect: [9, 0, 1.5, 1.7] },
    { rect: [13, 0, 3, 3.5] },
  ],
  wide: true, pockets: true,
  shell: { floor: 0x9a7048, wall: 0xe0cca0, trim: 0x5a3c24 },
  cam: { pitch: 0.62, dist: 11.5, minPitch: 0.42, maxYaw: 0.45, maxDist: 16 },
  blocks: [{ id: 'fuch_warden_rock', kind: 'strength', at: [8.6, 0], r: 1.3, box: [0.8, 1.9], push: [3, 0], scale: 0.9, text: 'A boulder plugs the doorway to the storeroom. The warden must have a very odd filing system.' }],
  finds: [{ id: 'fuch_f_store', at: [14, -1], item: 'rarecandy' }],
  at,
  plan: { room: [8, 6.5], store: [13, 0, 3, 3.5], door: [9, 0, 1.5, 1.7], desk: [0, -4.4, 2.2, 0.7], display: [4.6, -5.6, 1.6, 0.6] },
  solids: [[0, -4.4, 2.2, 0.7], [4.6, -5.6, 1.6, 0.6]],
};
