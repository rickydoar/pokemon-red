import { MARGIN, base, shape, paint } from '../scene/route/plan.js';

// Scenery tuning for k_route9, merged over layout/route.js. Pure data: must import in Node.
export default {
  // warm late-afternoon sun from the east-south-east, high enough to reach the canyon floor
  env: {
    sunDir: [0.78, 0.6, 0.3], sunColor: 0xffdcae, sunPower: 2.9,
    ambSky: [0.48, 0.49, 0.64], ambGround: [0.46, 0.37, 0.31],
    zenith: 0x2c64b8, horizon: 0xf6d2a8, fog: 0xe2c4a8, fogDensity: 0.0021,
    cloudShadow: 0.2, wind: 1.1, shafts: 1.2, charFill: [0.08, 0.07, 0.06],
  },
  terrain: { base, shape, paint, margin: MARGIN },
  look: { trees: ['pine'], woods: 0.3, biome: { rocky: 0.7 } },
  horizon: { autumn: 0.55, height: 260 },
  waterLook: {
    sea: false, palette: { preset: 'alpine', shallow: 0x58b4b8, mid: 0x2f86a8, deep: 0x1f5c8c },
    waves: 0.8, sparkle: 1.3,
    flows: [{ pts: [[100, -180], [90, -120], [96, -70], [66, -40], [64, 10], [100, 44], [92, 90], [104, 170]], width: 14, strength: 0.35, basin: true }],
  },
  ambient: { shafts: 0.5, density: 0.8 },
  // scene/route/wilds.js plants the canyon itself
  scatter: false,
};
