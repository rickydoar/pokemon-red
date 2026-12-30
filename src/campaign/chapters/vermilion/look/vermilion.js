import L from '../layout/vermilion.js';
import { base, shape, paint, smooth } from './vermilion-plan.js';

// Look of Vermilion City and Route 11, merged over ../layout/vermilion.js.

export default {
  theme: 'coast',
  style: 'viridian',
  look: {
    hills: 14, trees: ['tree', 'pine', 'tree', 'cypress', 'palm'], woods: 0.6, rocks: 0.5, biome: {}, roadside: false,
    relief: { cliff: 0.08, terrace: 0, ridge: 0.3 },
    ground: {
      preset: 'tropical',
      grass: [0x3f7438, 0x6c9a40, 0x9cb44c, 0xc8cc70], alt: 0x9a9a48, altK: 0.4,
      tall: [0x2c5a30, 0x5a8a38, 0xc0c860], tallH: 1.05, grassH: 1.05,
      soil: [0xa88a60, 0xc0a478], open: 0.05, stone: [0xb0a08a, 0xe0d0b8],
      path: [0xb08a60, 0xccaa7c, 0xe0c49a], sand: [0xe8cc98, 0xf6e4bc], rock: [1.15, 1.0, 0.86], moss: -0.3,
    },
    dress: {
      shore: ['palm', 'tree', 'palm', 'pine'], bushes: ['bush', 'hibiscus', 'scrub', 'palmlet'], under: ['dunegrass', 'drygrass', 'fern'],
      verge: ['dunegrass', 'flowers', 'drygrass', 'tuft'], flowers: [5, 1, 0, 6], bloom: 0.6, props: ['driftwood'],
      sand: ['dunegrass', 'dunegrass', 'shells'], crags: 0.2, stacks: 0, reeds: 0, fence: 0, glade: 0.55, variants: { cypress: [0, 1] },
    },
  },
  terrain: { margin: 80, step: 1, roll: 0, base, shape, paint, backdrop: true },
  // Bright afternoon sun from the east-northeast, so the liner's town side catches the light.
  env: {
    sunDir: [0.78, 0.62, -0.3], sunColor: 0xffe6c4, sunPower: 2.9,
    ambSky: [0.46, 0.52, 0.68], ambGround: [0.42, 0.37, 0.32],
    zenith: 0x1470dc, horizon: 0xd8e8ec, fog: 0xc4dcea, fogDensity: 0.0011,
    cloudShadow: 0.22, wind: 1.4, exposure: 1.03, bloom: 1.1, tint: [1.03, 1.0, 0.97],
  },
  horizon: { openSouth: true, height: 170, snow: 0 },
  waterLook: {
    // calmer inside the harbor, open swell off Route 11
    sea: (x, z) => Math.max(smooth(42, 70, Math.abs(x - 2)), smooth(80, 110, z)),
    palette: { clear: 0x7ae8dc, shallow: 0x3cc8c8, mid: 0x1698c4, deep: 0x0f68b4, abyss: 0x0c4a98 },
    sparkle: 1.3, clarity: 1.1,
  },
  ambient: { mood: 'coast', shafts: 0 },
  scatter: 0.9,
  decks: L.decks.map((d) => ({ ...d, bare: true })),
  zones: L.zones.map((z) => (z.id === 'vermilion' ? { ...z, pave: 0, style: 'viridian' } : z)),
};
