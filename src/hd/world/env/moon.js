import { smooth } from '../../../core.js';
import { MOON, CAVES, FALLS, edgeDist, waterDist } from '../geo.js';

// Visual-only shaping of Mt. Moon. Walkable ground, cave mouths and the falls stay untouched.
export const MOON_MASSIF = {
  x: MOON.x, z: MOON.z, rx: 85, rz: 150,
  peaks: [[186, -196, 30, 32], [180, -252, 28, 28], [190, -226, 16, 10], [172, -168, 22, 16], [196, -282, 20, 14], [204, -186, 16, 12]],
  keep: [...Object.values(CAVES).map((c) => [c.x, c.z, 14]), [FALLS.nugget.x, FALLS.nugget.z, 16]],
  free: (x, z) => smooth(6, 14, edgeDist(x, z)) * smooth(4, 12, waterDist(x, z)),
};
