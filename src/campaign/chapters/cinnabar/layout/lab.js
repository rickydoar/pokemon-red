import { toward } from '../util.js';

// Cinnabar Lab: fossil revival at the back, research benches to either side.

export const LAB = {
  chamber: [0, -6.2],                    // the revival chamber against the back wall
  doctor: toward(2.6, -4.2, 0, 0),
  trader: toward(-7, 1.5, -3, 2),
  student: toward(7, 2.5, 3, 3),
  aide: toward(6.5, -3.5, 3, -1),
  display: [-6.5, -5.5],                 // fossil display case
  board: [6.5, -6.6],                    // research board
  photo: [-9.2, -1.5],                   // old photograph on the west wall
  pet: toward(-4, 4.5, 0, 5),
};

export default {
  name: 'Cinnabar Lab', sub: 'Where ancient life wakes again', size: [20, 16], style: 'office', music: 'city', biome: 'office',
  cam: { pitch: 0.55, dist: 13.5, minPitch: 0.42, maxYaw: 0.45, maxDist: 17 },
  solids: [[0, -6.4, 1.8], [-6.5, -5.8, 1.6, 0.7]],
};
