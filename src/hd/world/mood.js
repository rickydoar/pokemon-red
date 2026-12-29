import { smooth } from '../../core.js';
import { makeEnv, mixEnv } from '../light.js';
import { MOON, edgeDist } from './geo.js';
import { createShafts, forestSpots } from './env/shafts.js';

// createShafts([[x, y, z, radius], ...], { color, length }) -> { object, set(0..1) }
export { createShafts, forestSpots };

// Blends the overworld lighting as the camera travels between regions.

/** makeEnv() options per region. Arena builders may reuse them: createSky(scene, { env: MOODS.forest }).
 * `autumn` tints distant woods; pass it on as createHorizon(scene, { autumn: MOODS.autumn.autumn }). */
export const MOODS = {
  pallet: {},
  viridian: {
    sunColor: 0xfff2d6, sunPower: 2.75, ambSky: [0.4, 0.5, 0.6], ambGround: [0.33, 0.36, 0.3],
    zenith: 0x1c72d4, horizon: 0xc4ecf2, fog: 0xaedcd8, fogDensity: 0.0019, tint: [0.98, 1.02, 0.99],
  },
  forest: {
    sunDir: [0.5, 0.82, 0.3], sunColor: 0xfff0c0, sunPower: 2.5,
    ambSky: [0.2, 0.32, 0.32], ambGround: [0.15, 0.2, 0.14], charFill: [0.16, 0.2, 0.18],
    zenith: 0x2a6a78, horizon: 0x8fb89a, fog: 0x3f6e5c, fogDensity: 0.014,
    cloudShadow: 0.3, wind: 0.6, exposure: 0.95, ao: 1.2, bloom: 1.3, shafts: 2.2, vignette: 0.18, tint: [0.95, 1.03, 0.98],
  },
  pewter: {
    sunColor: 0xffe2bc, sunPower: 2.6, ambSky: [0.44, 0.45, 0.58], ambGround: [0.38, 0.33, 0.3],
    zenith: 0x3a6cb8, horizon: 0xf0dcc4, fog: 0xd8c8b8, fogDensity: 0.002, autumn: 0.5,
  },
  autumn: {
    sunDir: [0.78, 0.44, 0.46], sunColor: 0xffd8a4, sunPower: 2.8,
    ambSky: [0.44, 0.42, 0.6], ambGround: [0.4, 0.32, 0.28],
    zenith: 0x3474c8, horizon: 0xffdca8, fog: 0xeed0aa, fogDensity: 0.0024,
    cloudShadow: 0.25, wind: 1.2, bloom: 1.2, shafts: 1.5, vignette: 0.05, autumn: 1,
  },
  moon: {
    sunDir: [0.3, 0.78, 0.6], sunColor: 0xe4ecff, sunPower: 2.3,
    ambSky: [0.42, 0.47, 0.62], ambGround: [0.33, 0.33, 0.38], charFill: [0.05, 0.06, 0.1],
    zenith: 0x34508e, horizon: 0xb8c4e4, fog: 0x9aa8d0, fogDensity: 0.0042,
    cloudShadow: 0.4, wind: 1.3, vignette: 0.08, tint: [0.95, 0.98, 1.05], autumn: 0.3,
  },
  cerulean: {
    sunDir: [0.66, 0.66, 0.38], sunColor: 0xfff8ee, sunPower: 2.85, ambSky: [0.42, 0.52, 0.7], ambGround: [0.35, 0.36, 0.36],
    zenith: 0x1478e0, horizon: 0xc8f0fa, fog: 0xb0e0f4, fogDensity: 0.0013, cloudShadow: 0.28, exposure: 1.03, wind: 1.1,
  },
  cape: {
    sunDir: [0.7, 0.6, 0.4], sunColor: 0xfff6e8, sunPower: 2.9, ambSky: [0.42, 0.53, 0.7], ambGround: [0.36, 0.36, 0.35],
    zenith: 0x0f7ee0, horizon: 0xc4f2f6, fog: 0xaee4f2, fogDensity: 0.0012, cloudShadow: 0.25, exposure: 1.04, wind: 1.4,
  },
};

const E = {};
for (const k in MOODS) { E[k] = makeEnv(MOODS[k]); E[k].autumn = MOODS[k].autumn || 0; }
const blend = (out, a, b, t) => { mixEnv(out, a, b, t); out.autumn = (a.autumn || 0) + ((b.autumn || 0) - (a.autumn || 0)) * t; return out; };

/** Fills `out` with the lighting for a world position. Returns the forest weight. */
export function moodAt(out, F, x, z) {
  blend(out, E.pallet, E.pallet, 0);
  // Pallet Town and most of Route 1 keep the original look exactly.
  const north = Math.max(smooth(100, 50, z), smooth(110, 160, Math.abs(x)));
  if (north <= 0) return 0;
  blend(out, out, E.viridian, north);
  const forest = smooth(0.15, 0.85, F.mask('forest', x, z));
  if (forest > 0) blend(out, out, E.forest, forest);
  const autumn = smooth(0.15, 0.85, F.mask('autumn', x, z));
  if (autumn > 0) {
    blend(out, out, E.pewter, autumn);
    blend(out, out, E.autumn, autumn * smooth(22, 55, x));
  }
  const moon = smooth(85, 50, Math.hypot(x - MOON.x, (z - MOON.z) * 0.7)) * smooth(108, 134, x) * smooth(250, 222, x);
  const east = smooth(215, 265, x);
  if (east > 0) {
    blend(out, out, E.cerulean, east);
    blend(out, out, E.cape, east * smooth(-240, -275, z));
  }
  if (moon > 0) blend(out, out, E.moon, moon);
  return forest;
}

export function createMood(area, F) {
  const env = area.light.env, target = makeEnv();
  env.autumn = target.autumn = 0;
  const shafts = createShafts(forestSpots(F, [-90, -165, 80, -55], (x, z) => edgeDist(x, z) < 22));
  area.scene.add(shafts.object);
  let first = true, lx = 0, lz = 0, beam = 0;
  return (dt, t, cam) => {
    const { x, z } = cam.position;
    const forest = moodAt(target, F, x, z);
    // snap after teleports and on the first frame
    const jump = first || Math.hypot(x - lx, z - lz) > 40;
    const k = jump ? 1 : 1 - Math.exp(-Math.max(dt || 0, 0) * 1.5);
    first = false; lx = x; lz = z;
    blend(env, env, target, k);
    beam += (forest - beam) * k;
    shafts.set(beam);
  };
}
