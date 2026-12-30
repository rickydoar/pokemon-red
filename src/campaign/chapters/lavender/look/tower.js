// Scenery tuning per tower floor, merged over layout/tower.js. Pure data: must import in Node.
// `tower` holds the moods scene/tower/ blends between as the player moves or the story advances.

const base = { sunDir: [-0.45, 0.85, 0.4], zenith: 0x1c1640, horizon: 0x4a3c80, wind: 0.3, grade: 0.8, far: 45, ao: 1.1 };
const cam = { pitch: 0.66, dist: 11.5, maxDist: 18, minPitch: 0.45 };

const t1 = { ...base, sunColor: 0xb8c0ff, sunPower: 1.25, ambSky: [0.3, 0.28, 0.52], ambGround: [0.18, 0.15, 0.28], charFill: [0.3, 0.27, 0.4], background: 0x0e0b1c, fog: 0x1a1434, fogDensity: 0.012, bloom: 1.2, vignette: 0.14 };
const t2 = { ...base, sunColor: 0xa8b0ff, sunPower: 1.1, ambSky: [0.26, 0.23, 0.5], ambGround: [0.15, 0.12, 0.26], charFill: [0.34, 0.3, 0.46], background: 0x0b0818, fog: 0x1c1238, fogDensity: 0.016, bloom: 1.3, vignette: 0.2 };
const t3 = { ...base, sunColor: 0xa8b0ff, sunPower: 1.05, ambSky: [0.25, 0.23, 0.46], ambGround: [0.15, 0.12, 0.24], charFill: [0.36, 0.33, 0.46], background: 0x090714, fog: 0x1a1234, fogDensity: 0.018, bloom: 1.35, vignette: 0.24 };

export default {
  tower1: { env: t1, cam },
  tower2: { env: t2, cam: { ...cam, dist: 12 } },
  tower3: {
    env: t3, cam: { ...cam, pitch: 0.62, dist: 11 },
    tower: {
      peace: { ...t3, sunColor: 0xd0d4ff, sunPower: 1.4, ambSky: [0.4, 0.38, 0.64], ambGround: [0.26, 0.22, 0.38], fog: 0x221c44, fogDensity: 0.012, vignette: 0.14 },
      shrine: { ...t3, sunColor: 0xfff0e0, sunPower: 1.35, ambSky: [0.4, 0.4, 0.58], ambGround: [0.26, 0.24, 0.36], charFill: [0.3, 0.28, 0.36], fog: 0x2a2448, fogDensity: 0.01, bloom: 1.25, vignette: 0.1 },
    },
  },
};
