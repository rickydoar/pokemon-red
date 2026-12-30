// Scenery tuning for rocktunnel, merged over layout/tunnel.js. Pure data: must import in Node.

// Lighting of one mode. `env` drives characters, pickups and post effects; the rest lights the cave itself.
// key, sky, ground: linear light over the whole cave. pool: [r, g, b] and reach of the light around the player.
// lamps: strength of fixed lights (lanterns, daylight, mushrooms). glow: strength of lichen and glints.
const MODES = {
  flash: {
    env: { sunColor: 0xfff0dc, sunPower: 1.9, ambSky: [0.56, 0.54, 0.58], ambGround: [0.4, 0.35, 0.32], charFill: [0.12, 0.11, 0.1], fog: 0x1c1612, fogDensity: 0.008, bloom: 0.9, vignette: 0.04, exposure: 1 },
    key: [1.1, 0.98, 0.82], sky: [0.44, 0.45, 0.52], ground: [0.3, 0.26, 0.25],
    pool: [0.25, 0.23, 0.2], reach: 14, core: 0.2, lamps: 0.55, glow: 0.5, halo: 0.6, lamp: 0,
  },
  lantern: {
    env: { sunColor: 0xffc890, sunPower: 0.9, ambSky: [0.24, 0.2, 0.2], ambGround: [0.2, 0.15, 0.12], charFill: [0.34, 0.25, 0.17], fog: 0x0c0907, fogDensity: 0.016, bloom: 1.15, vignette: 0.2, exposure: 1 },
    key: [0.05, 0.05, 0.065], sky: [0.075, 0.075, 0.1], ground: [0.05, 0.042, 0.045],
    pool: [1.55, 1.05, 0.6], reach: 13, core: 0.38, lamps: 1, glow: 1, halo: 1, lamp: 9,
  },
  dark: {
    env: { sunColor: 0xa8b8e0, sunPower: 0.55, ambSky: [0.16, 0.18, 0.26], ambGround: [0.1, 0.1, 0.13], charFill: [0.3, 0.33, 0.44], fog: 0x07080c, fogDensity: 0.02, bloom: 1.25, vignette: 0.26, exposure: 1 },
    key: [0.045, 0.052, 0.08], sky: [0.06, 0.068, 0.1], ground: [0.035, 0.035, 0.05],
    pool: [0.5, 0.54, 0.7], reach: 7.5, core: 0.25, lamps: 0.85, glow: 1.5, halo: 1, lamp: 0,
  },
};

export default {
  cam: { pitch: 0.7, dist: 12, minPitch: 0.5, maxDist: 17 },
  env: { sunDir: [0.5, 0.8, 0.35], far: 40, background: 0x0c0907, zenith: 0x3a3430, horizon: 0x4a403a, grade: 0.7, ...MODES.dark.env },
  look: {
    modes: MODES,
    fade: 1.6, // seconds a change of light takes
    rock: { a: 0x8c7d70, b: 0x7a7470, warm: 0x9a8068, deep: 0x6e6866 },
    floor: { a: 0x84766a, b: 0x766c64, path: 0x9c8a76 },
    lichen: 0xa8d890,
  },
};
