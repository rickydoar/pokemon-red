// Look of this area, merged over ../layout/ssanne.js: theme, look, terrain, env, horizon, waterLook,
// ambient, scatter, shell, cam and similar fields. Owned by whoever builds the scenery.

const SUN = [-0.5, 0.78, 0.42];

export default {
  // A touch lower and wider than the default so the cutaway rooms and their walls read.
  cam: { pitch: 0.86, dist: 16, minPitch: 0.62, maxDist: 22, maxYaw: 0.6 },
  shell: { bg: 0x2a78c0 },
  spotLook: 'coast',
  // Warm daylight below decks.
  env: {
    sunDir: SUN, sunColor: 0xfff0d8, sunPower: 2.15,
    ambSky: [0.56, 0.56, 0.66], ambGround: [0.44, 0.38, 0.36],
    zenith: 0x1f6fd6, horizon: 0xbfe4f7, fog: 0xa9d3ee, fogDensity: 0.0012,
    cloudShadow: 0, wind: 0.8, far: 60, bloom: 1.05, ao: 1.05, grade: 0.85, vignette: 0.06,
    charFill: [0.08, 0.07, 0.06],
  },
  // Brighter, crisper light the scene blends toward on open deck.
  look: {
    deck: {
      sunDir: SUN, sunColor: 0xfff4e2, sunPower: 2.75,
      ambSky: [0.46, 0.54, 0.72], ambGround: [0.36, 0.38, 0.4],
      zenith: 0x1f6fd6, horizon: 0xbfe4f7, fog: 0xa9d3ee, fogDensity: 0.0012,
      cloudShadow: 0.12, wind: 1, shafts: 0, bloom: 1.1, ao: 1, grade: 1, vignette: 0.02,
      charFill: [0.06, 0.06, 0.06],
    },
  },
};
