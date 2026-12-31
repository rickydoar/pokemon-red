import { at, S } from './util.js';

// Mr. Fuji's volunteer house. Door on the south wall. Furniture footprints are [x, z, hw, hd].
export const FUJI = {
  size: [16, 12],
  furniture: {
    hearth: [0, -5.3, 1.8, 0.6],
    table: [-3.5, 0, 1.2, 0.9],
    shelf: [-6.5, -5.4, 1.3, 0.5],
    beds: [5.8, -3.6, 1.8, 1.8],
    cabinet: [7.4, 1.5, 0.5, 1.4],
  },
  spots: {
    fuji: [0, -3.4, S],
    cubone: at(3.2, -1.2, 1, 2),
    volunteer: at(-5.6, 1.6, -3, 3),
    helper: at(4.5, 3, 2, 3),
    psyduck: at(5.6, -0.8, 3, 1),
    nidoran: at(-6, -3.4, -3, -2),
    journal: [-6.5, -4.6],
  },
};

export default {
  name: "Mr. Fuji's House", sub: 'Lavender Volunteer Pokémon House', size: FUJI.size, music: 'lavender', style: 'room', center: 'lav_center',
};
