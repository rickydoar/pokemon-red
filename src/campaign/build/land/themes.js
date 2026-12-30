// Looks for outdoor campaign areas. `look` on an area overrides any field.
//
// hills, trees, woods, bush, rocks, biome: the original fields.
// relief: shape of the land around walkable ground
//   cliff 0..1 share of the rim that rises as rock faces, terrace 0..1 stepped slopes,
//   ridge 0..1 sharpness of crests, beach width of sand in meters, bank steepness of shores
// dress: what grows where (see scatter.js)
// ground: palette from palette.js. env, water, ambient, horizon, motes: defaults for those systems.

const FRESH = { sunColor: 0xfff2d6, sunPower: 2.75, ambSky: [0.4, 0.5, 0.62], ambGround: [0.33, 0.36, 0.3], zenith: 0x1c72d4, horizon: 0xc4ecf2, fog: 0xaedcd8, fogDensity: 0.0018, tint: [0.98, 1.02, 0.99] };

export const THEMES = {
  meadow: {
    hills: 14, trees: ['tree', 'tree', 'tree', 'pine', 'birch'], woods: 1, bush: 'bush', biome: {},
    relief: { cliff: 0.3, terrace: 0, ridge: 0.2, beach: 2.2 },
    dress: { shore: ['willow', 'tree'], hero: 'tree', under: ['fern', 'bush'], verge: ['tuft', 'flowers', 'tuft', 'tuft', 'pebbles'], flowers: [0, 1, 2, 3, 4, 6], bloom: 1, props: ['log', 'stump'], lily: 1, fence: 0.5 },
    env: FRESH, gate: 'timber', deck: 'bridge',
  },
  forest: {
    hills: 12, trees: ['canopy', 'tree', 'pine', 'birch'], woods: 1.4, bush: 'fern', biome: { forest: 0.8 },
    relief: { cliff: 0.3, terrace: 0, ridge: 0.2, beach: 1.2 },
    dress: { shore: ['willow', 'tree'], hero: 'ancient', bushes: ['bush', 'fern'], under: ['fern', 'fern', 'mushroom'], verge: ['fern', 'mushroom', 'tuft', 'fern', 'pebbles'], flowers: [0, 3, 4], bloom: 0.35, props: ['log', 'stump', 'log'], lily: 0.6, glade: 0.25 },
    env: { sunDir: [0.5, 0.82, 0.3], sunColor: 0xfff0c0, sunPower: 2.55, ambSky: [0.26, 0.37, 0.38], ambGround: [0.19, 0.24, 0.18], charFill: [0.14, 0.18, 0.16], zenith: 0x2a6a88, horizon: 0x9cc4a8, fog: 0x5a8a74, fogDensity: 0.008, cloudShadow: 0.3, wind: 0.6, ao: 1.15, bloom: 1.2, shafts: 1.5, vignette: 0.12, tint: [0.96, 1.03, 0.98] },
    water: { palette: 'forest' }, ambient: { shafts: 0.8, spores: 0.6 }, gate: 'timber', gateLook: { roof: 0x4a7a48, alt: 0x6a8a40, wood: 0x7a5a40, sign: '#3a5a34' }, deck: 'rustic',
  },
  autumn: {
    hills: 16, trees: ['autumn', 'maple', 'ginkgo', 'pine'], woods: 1, bush: 'autumnbush', biome: { autumn: 0.9 },
    relief: { cliff: 0.5, terrace: 0.25, ridge: 0.3, beach: 1.8 },
    dress: { shore: ['maple', 'autumn'], hero: 'autumn', under: ['rustgrass', 'fern', 'mushroom'], verge: ['rustgrass', 'rustgrass', 'mushroom', 'rustgrass', 'pebbles'], flowers: [1, 5, 0], bloom: 0.3, props: ['log', 'stump'], lily: 0.3, fence: 0.4 },
    env: { sunDir: [0.78, 0.44, 0.46], sunColor: 0xffd8a4, sunPower: 2.8, ambSky: [0.44, 0.42, 0.6], ambGround: [0.4, 0.32, 0.28], zenith: 0x3474c8, horizon: 0xffdca8, fog: 0xeed0aa, fogDensity: 0.0024, cloudShadow: 0.25, wind: 1.2, bloom: 1.2, shafts: 1.5, vignette: 0.05 },
    water: { palette: 'autumn' }, gate: 'timber', gateLook: { roof: 0x6a4a5a, alt: 0x8a5a50, wood: 0x8a5030, sign: '#7a3420', leaf: 0xd8742a }, deck: 'bridge',
  },
  rocky: {
    hills: 30, trees: ['pine', 'pine', 'tree'], woods: 0.5, bush: 'rock', rocks: 2.5, biome: { rocky: 0.7 },
    relief: { cliff: 0.85, terrace: 0.7, ridge: 0.7, beach: 1.6, bank: 1.4 },
    dress: { bushes: ['rock', 'rock', 'bush'], under: ['tuft', 'fern'], verge: ['pebbles', 'tuft', 'pebbles'], flowers: [0, 1, 4], bloom: 0.3, props: ['stump'], crags: 1.6, reeds: 0.3, glade: 0.45 },
    env: { sunDir: [0.6, 0.62, 0.45], sunColor: 0xffe8cc, sunPower: 2.7, ambSky: [0.43, 0.47, 0.62], ambGround: [0.37, 0.34, 0.32], zenith: 0x2c64c0, horizon: 0xd8e4ec, fog: 0xc0d0e0, fogDensity: 0.0018, wind: 1.3 },
    water: { palette: 'alpine' }, horizon: { height: 1.35 }, gate: 'stone', deck: 'rustic',
  },
  dusk: {
    hills: 14, trees: ['duskwillow', 'duskpine', 'duskpine', 'cypress', 'gnarled'], woods: 0.9, bush: 'duskbush', biome: { forest: 0.4, rocky: 0.2 },
    ground: 'dusk', stone: 'dusk',
    relief: { cliff: 0.35, terrace: 0.1, ridge: 0.3, beach: 1.6 },
    dress: { shore: ['duskwillow'], hero: 'duskwillow', under: ['duskgrass', 'glowshroom', 'duskgrass'], verge: ['duskgrass', 'flowers', 'glowshroom', 'duskgrass'], flowers: [4, 4, 3, 0], bloom: 0.7, props: ['stump', 'log'], lily: 0.6, variants: { cypress: [2], gnarled: [0, 1], glowshroom: [1] }, lamps: 1 },
    env: { sunDir: [-0.75, 0.32, 0.5], sunColor: 0xffb890, sunPower: 2.1, ambSky: [0.38, 0.4, 0.62], ambGround: [0.3, 0.28, 0.38], charFill: [0.14, 0.13, 0.2], zenith: 0x2c3478, horizon: 0xf0a8a0, fog: 0x8c84b0, fogDensity: 0.0036, cloudShadow: 0.15, wind: 0.6, exposure: 1.08, bloom: 1.4, shafts: 1.2, vignette: 0.14, tint: [1.0, 0.97, 1.03] },
    water: { palette: { clear: 0x8a90d0, shallow: 0x6a70c0, mid: 0x4a4ca0, deep: 0x34307a, abyss: 0x241e58, foam: 0xd8d0f0 }, waves: 0.6, reflectivity: 1.3, glow: 0.08 },
    ambient: { mood: 'forest', shafts: 0, fireflies: 0, spores: 0 }, motes: 'wisp',
    horizon: { height: 0.9, snow: 0.3, tint: [0.8, 0.75, 1.15] }, gate: 'shrine', deck: 'bridge', deckLook: { paint: 0x6a4a9a, wood: [0x9a8478, 0x8a746c, 0xa48e80] },
  },
  coast: {
    hills: 10, trees: ['palm', 'tree', 'palm', 'pine', 'tree'], woods: 0.7, bush: 'bush', biome: {},
    sea: true,
    relief: { cliff: 0.5, terrace: 0.15, ridge: 0.3, beach: 8 },
    dress: { shore: ['palm', 'palm', 'palm'], bushes: ['bush', 'hibiscus', 'palmlet'], under: ['dunegrass', 'monstera', 'fern'], verge: ['dunegrass', 'flowers', 'tuft', 'dunegrass'], flowers: [0, 1, 5, 7], bloom: 0.5, props: ['driftwood'], sand: ['dunegrass', 'dunegrass', 'shells'], crags: 0.8, stacks: 1, fence: 0.3, glade: 0.45 },
    env: { sunDir: [0.7, 0.6, 0.4], sunColor: 0xfff6e8, sunPower: 2.9, ambSky: [0.42, 0.53, 0.7], ambGround: [0.36, 0.36, 0.35], zenith: 0x0f7ee0, horizon: 0xc4f2f6, fog: 0xaee4f2, fogDensity: 0.0012, cloudShadow: 0.25, exposure: 1.04, wind: 1.4 },
    ambient: { mood: 'coast' }, horizon: { height: 0.8, snow: 0 }, gate: 'timber', gateLook: { roof: 0x2f78b0, alt: 0x3a9aa8, wood: 0xa87850, sign: '#245a8a', white: 1 }, deck: 'pier',
  },
  savanna: {
    hills: 12, trees: ['acacia', 'acacia', 'acacia', 'baobab'], woods: 0.35, bush: 'scrub', biome: { autumn: 0.45 },
    ground: 'savanna', stone: 'red',
    relief: { cliff: 0.4, terrace: 0.8, mesa: 1, ridge: 0.1, beach: 2.5 },
    dress: { shore: ['acacia', 'palm'], hero: 'baobab', under: ['drygrass', 'drygrass', 'aloe'], verge: ['drygrass', 'drygrass', 'pebbles'], flowers: [1, 5], bloom: 0.15, props: ['mound'], crags: 0.5, kopje: 1, grove: 1, glade: 0.6, tufts: 1.6, variants: { aloe: [0, 1] }, reeds: 1.2 },
    env: { sunDir: [0.7, 0.55, 0.4], sunColor: 0xffe4b8, sunPower: 2.85, ambSky: [0.46, 0.46, 0.58], ambGround: [0.42, 0.34, 0.26], zenith: 0x3a78c8, horizon: 0xf6e2bc, fog: 0xe8d4b0, fogDensity: 0.002, cloudShadow: 0.25, wind: 1.1, bloom: 1.1 },
    water: { palette: { clear: 0x8ac0a0, shallow: 0x5aa898, mid: 0x3a8888, deep: 0x2a6a78, abyss: 0x1e4c60 }, clarity: 0.8 },
    ambient: { mood: 'meadow', density: 0.8 }, motes: 'dust',
    horizon: { height: 0.75, snow: 0, mesa: 1, tint: [1.25, 1.0, 0.7] }, gate: 'safari', deck: 'rustic',
  },
  city: {
    hills: 8, trees: ['tree', 'blossom', 'birch', 'cypress'], woods: 0.6, bush: 'bush', biome: {},
    relief: { cliff: 0.1, terrace: 0, ridge: 0.1, beach: 1.5 },
    dress: { shore: ['willow', 'blossom'], hero: 'tree', under: ['flowers', 'fern'], verge: ['flowers', 'tuft'], flowers: [2, 7, 0, 1], bloom: 1, props: [], lily: 1, hedge: 1, variants: { cypress: [0, 1] }, glade: 0.45 },
    env: { sunDir: [0.66, 0.66, 0.38], sunColor: 0xfff8ee, sunPower: 2.85, ambSky: [0.42, 0.52, 0.7], ambGround: [0.35, 0.36, 0.36], zenith: 0x1478e0, horizon: 0xc8f0fa, fog: 0xb0e0f4, fogDensity: 0.0013, cloudShadow: 0.28, exposure: 1.03, wind: 1.0 },
    gate: 'civic', deck: 'bridge', deckLook: { paint: 0x3a6a8a },
  },
  island: {
    hills: 6, trees: ['palm', 'palm', 'palm', 'gnarled'], woods: 0.4, bush: 'rock', rocks: 1.5, biome: { rocky: 0.4 },
    ground: 'volcanic', stone: 'lava', sea: true, volcanic: true,
    relief: { cliff: 0.7, terrace: 0.4, ridge: 0.7, beach: 6, lift: 1.8 },
    dress: { shore: ['palm'], bushes: ['rock', 'emberbush', 'aloe'], under: ['ashgrass', 'aloe', 'ashgrass'], verge: ['ashgrass', 'ashgrass', 'pebbles', 'ashgrass'], flowers: [5, 1], bloom: 0.15, props: ['basalt', 'vent'], sand: ['ashgrass', 'pebbles'], crags: 1.4, stacks: 1.2, glade: 0.45, variants: { gnarled: [2], aloe: [2], basalt: [2] } },
    env: { sunDir: [0.72, 0.5, 0.42], sunColor: 0xffdcb4, sunPower: 2.8, ambSky: [0.46, 0.46, 0.62], ambGround: [0.42, 0.33, 0.3], charFill: [0.06, 0.05, 0.05], zenith: 0x2a68c0, horizon: 0xf4dcc8, fog: 0xd8c8c8, fogDensity: 0.0016, cloudShadow: 0.25, wind: 1.2, bloom: 1.25 },
    water: { palette: 'tropical' }, ambient: { mood: 'coast' }, motes: 'embers',
    horizon: { height: 0.8, snow: 0, volcano: 1, tint: [0.9, 0.8, 0.8] }, gate: 'stone', gateLook: { stone: 0x6a6268, cap: 0x847a7c, glow: 0xff7a30, sign: '#4a2a24' }, deck: 'pier',
  },
};

// `look: { volcanic: false }` turns the island theme into a green tropical one.
const TROPICAL = {
  trees: ['palm', 'palm', 'tree'], bush: 'hibiscus', rocks: 0.8, biome: {}, ground: 'tropical', stone: '',
  relief: { cliff: 0.5, terrace: 0.1, ridge: 0.5, beach: 8, lift: 1.5 },
  dress: { shore: ['palm'], bushes: ['hibiscus', 'palmlet', 'monstera'], under: ['monstera', 'fern', 'dunegrass'], verge: ['dunegrass', 'flowers', 'tuft'], flowers: [5, 2, 1, 0], bloom: 0.8, props: ['driftwood'], sand: ['dunegrass', 'shells'], crags: 0.8, stacks: 1, glade: 0.4 },
  env: THEMES.coast.env, motes: null, horizon: { height: 0.8, snow: 0 }, gate: 'timber', gateLook: { roof: 0xc8a050, alt: 0xb08840, wood: 0x9a7048, sign: '#2a6a5a' },
};

const SIGNATURE = {
  savanna: { trees: ['acacia', 'acacia', 'acacia', 'baobab'], old: ['tree', 'ginkgo'], keep: [], oldBush: ['bush', 'autumnbush'] },
  island: { trees: ['palm', 'palm', 'palm', 'gnarled'], old: ['tree', 'pine'], keep: [], oldBush: ['bush'] },
  dusk: { trees: ['duskwillow', 'duskpine', 'duskpine', 'cypress', 'gnarled'], old: ['willow', 'pine', 'tree'], keep: [], oldBush: ['bush'] },
};

/** The theme of an area with its overrides applied. */
export function themeOf(D) {
  const name = THEMES[D.theme] ? D.theme : 'meadow', look = D.look || {};
  let base = THEMES[name];
  if (base.volcanic && look.volcanic === false) base = { ...base, ...TROPICAL };
  else if (!base.volcanic && look.volcanic === true) { const { hills, woods, ...v } = THEMES.island; base = { ...base, ...v }; }
  const T = { ...base, ...look, name };
  T.biome = T.biome || {};
  T.trees = T.trees?.length ? T.trees : base.trees;
  T.relief = { ...base.relief, ...look.relief };
  T.dress = { ...base.dress, ...look.dress };
  // Authors who list their own trees get those. In the themes that gained species of their own,
  // a list made only of the old stand-ins is blended with the new species unless `pure` is set.
  const sig = !look.pure && base.ground && SIGNATURE[name] && !(name === 'island' && !T.volcanic) && SIGNATURE[name];
  if (look.trees?.length) {
    if (sig && look.trees.every((t) => sig.old.includes(t))) T.trees = [...sig.trees, ...look.trees.filter((t) => sig.keep.includes(t))];
    else for (const f of ['shore', 'hero']) if (look.dress?.[f] === undefined) T.dress[f] = null;
  }
  if (look.bush) {
    if (sig && sig.oldBush.includes(look.bush)) T.bush = base.bush;
    else if (!look.dress?.bushes) T.dress.bushes = null;
  }
  return T;
}
