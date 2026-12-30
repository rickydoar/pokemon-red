// Look of Vermilion Gym, merged over ../layout/gym.js. The shell itself is built in ../scene/gym.js.
export default {
  shell: { floor: 0x5c6878, wall: 0x4a5668, trim: 0xf0b020, bg: 0x0c1018 },
  env: {
    sunDir: [0.42, 0.95, 0.5], sunColor: 0xfff0d8, sunPower: 2.3,
    ambSky: [0.32, 0.38, 0.58], ambGround: [0.24, 0.22, 0.28],
    zenith: 0x24304a, horizon: 0x6a7c9a, fog: 0x121826, fogDensity: 0.006, background: 0x0c1018,
    charFill: [0.16, 0.16, 0.18], far: 50, wind: 0.3, bloom: 1.25, ao: 1.1, vignette: 0.14, grade: 0.75,
  },
  cam: { pitch: 0.47, dist: 13.5, minPitch: 0.36, maxYaw: 0.4, maxDist: 17 },
};
