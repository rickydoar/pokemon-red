import { E, W, S } from './plan.js';

// Fighting Dojo: one long training hall. The entrance is south, the master and the two prizes north.
export const AT = {
  t1: [-4.5, 5, E],
  t2: [4.5, 0, W],
  master: [0, -6, S],
  lee: [-3, -10.5, 0.2],
  chan: [3, -10.5, -0.2],
};

export default {
  name: 'Fighting Dojo', sub: 'Home of the Karate Master', biome: 'dojo', music: 'gym', center: 'saff_center',
  size: [18, 28], wide: true,
  shell: { floor: 0xb88a58, wall: 0xe8dcc0, trim: 0x5a2e20, bg: 0x1a100c, tex: 'planks', wallTex: 'plaster', height: 5.5 },
  cam: { pitch: 0.6, dist: 12, minPitch: 0.42, maxYaw: 0.5, maxDist: 16 },
  finds: [{ id: 'saff_f_dojo', at: [-7.5, -12.5], item: 'maxrevive', hide: 'barrel', text: 'A barrel of training weights. The master keeps emergency supplies at the bottom.' }],
};
