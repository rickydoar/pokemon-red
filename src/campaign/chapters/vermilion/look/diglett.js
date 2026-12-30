// Look of this area, merged over ../layout/diglett.js: theme, look, terrain, env, horizon, waterLook,
// ambient, scatter, shell, cam and similar fields. Owned by whoever builds the scenery.

const BG = 0x1c110c;

export default {
  shell: { floor: 0xb08458, wall: 0xa8704a, trim: 0x5a3a26, bg: BG },
  // Warm key from the south-east lights the north walls the camera faces.
  env: {
    sunDir: [0.5, 0.78, 0.42], sunColor: 0xfff0dc, sunPower: 1.8,
    ambSky: [0.44, 0.42, 0.5], ambGround: [0.3, 0.24, 0.24],
    zenith: 0x3a2418, horizon: 0x7a4a30, background: BG, fog: BG, fogDensity: 0.008,
    charFill: [0.34, 0.29, 0.26], bloom: 1.1, vignette: 0.14, grade: 0.6, ao: 1.1, far: 50,
  },
  cam: { pitch: 0.76, dist: 15.5, minPitch: 0.6, maxDist: 21, maxYaw: 0.6 },
  // earthy hiding spots with amber crystals, to match the warm soil
  spotLook: 'meadow',
};
