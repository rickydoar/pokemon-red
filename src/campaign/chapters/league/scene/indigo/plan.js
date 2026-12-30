import { smooth, lerp, fbm, noise } from '../../../../../core.js';
import { shapeSet, bakeGrid } from '../../../../geo.js';

// Shape of the table of land that carries Indigo Plateau, shared by the terrain and the scenery.
// Pure geometry, usable in Node.

/** Height of the sea of clouds below the rim. */
export const CLOUD_Y = -20;
const FLOOR = -60;

const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };

/** Builds the land plan for one layout. */
export function makePlan({ league, center, rise, ground, trails }) {
  const open = ground.filter((g) => !g.cut);
  // The table fills the notches between the courts and carries both buildings.
  const core = shapeSet([
    ...open,
    { rect: [league.x, league.z + 4, league.w / 2 + 12, league.d / 2 + 12, 0, 8] },
    { rect: [0, -18, 33, 22, 0, 8] },
    { rect: [center.x - 1, center.z, 8, 10, 0, 5] },
    { rect: [0, 8, 28, 10, 0, 8] },
    { rect: [0, 22, 30, 13, 0, 10] },
    { rect: [0, 50, 14.5, 26, 0, 6] },
    { oval: [27, 38, 15, 10] },
    { oval: [36, 8, 10, 14] },
  ], 80);
  const walks = shapeSet(trails.map((t) => ({ path: t.pts, w: t.w })), 80);
  const raw = (x, z) => smin(core.d(x, z, 80) - 1.2, walks.d(x, z, 80) - 1.0, 5);
  /** Signed distance to the rim of the table; negative on top. */
  const table = bakeGrid([-110, -130, 110, 130], 1, raw);

  // Land held up behind the League for the foot of the peak, and in the south for the cave mouth.
  const back = (x, z) => Math.hypot(x / 62, (z + 92) / 40) - 1;
  const cave = (x, z) => Math.hypot(x / 24, (z - 88) / 17) - 1;
  const land = (x, z) => Math.min(table(x, z), smin(back(x, z) * 40, cave(x, z) * 17, 8));

  const shape = (x, z) => {
    const top = rise(z), d = land(x, z);
    if (d < 0.8) return top;
    const n = (fbm(x * 0.08 + 3, z * 0.08, 3) - 0.5) * 5 + (noise(x * 0.3, z * 0.3) - 0.5) * 1.2;
    const e = Math.max(0, d - 0.8 + n * smooth(0.8, 5, d));
    const fall = smooth(0, 7, e) * 0.75 + smooth(4, 22, e) * 0.25;
    return lerp(top, FLOOR, fall);
  };
  return { table, land, shape };
}
