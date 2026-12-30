// Scenery tuning for fuji_house, merged over layout/fuji.js. Pure data: must import in Node.
// `env` lights the characters and the garden outside; `look` tunes the light inside the room.
export default {
  shell: { floor: 0xa8744e, wall: 0xe8d4b6, trim: 0x6e4632, bg: 0x3a3050 },
  env: {
    sunDir: [-0.5, 0.85, 0.45], sunColor: 0xffb088, sunPower: 0.95,
    ambSky: [0.36, 0.33, 0.56], ambGround: [0.3, 0.25, 0.32], charFill: [0.3, 0.23, 0.22],
    zenith: 0x4a4a90, horizon: 0xf0a080, bloom: 1.2, ao: 1.1, grade: 0.8, vignette: 0.2, wind: 0.5,
  },
  look: {
    beamDir: [-0.6, 0.55, -0.6],
    lit: { beam: [1.6, 0.8, 0.46], sky: [0.42, 0.36, 0.5], gnd: [0.38, 0.27, 0.26], key: [0.18, 0.12, 0.1], spill: [0.44, 0.28, 0.3], shade: [0.9, 0.82, 1.08] },
    shaft: 0.9,
  },
  cam: { pitch: 0.56, dist: 11.5, minPitch: 0.4, maxYaw: 0.45, maxDist: 16 },
};
