// Scenery tuning for k_lavender, merged over layout/town.js. Pure data: must import in Node.
export default {
  env: {
    sunDir: [-0.75, 0.32, 0.45], sunColor: 0xffa888, sunPower: 1.7,
    ambSky: [0.36, 0.32, 0.58], ambGround: [0.26, 0.22, 0.32], charFill: [0.12, 0.1, 0.18],
    zenith: 0x2c2a66, horizon: 0xe89a9a, fog: 0x8a78a8, fogDensity: 0.0045,
    cloudShadow: 0.2, wind: 0.6, bloom: 1.4, vignette: 0.15, tint: [1.0, 0.95, 1.06],
  },
  ambient: { mood: 'forest', shafts: 0.2, fireflies: 1.5 },
};
