import { makeAutumn, N_AUTUMN, makeMaple, N_MAPLE, makeGinkgo, N_GINKGO, makeAutumnBush, N_AUTUMNBUSH, makeBirch, N_BIRCH, makeWillow, N_WILLOW, makeCanopy, N_CANOPY, makeAncient, N_ANCIENT } from './trees2.js';
import { makeMushroom, N_MUSHROOM, GLOW_MUSHROOM, makeLog, N_LOG, makeStump, N_STUMP } from './props.js';
import { makeSpire, N_SPIRE, makeCliff, N_CLIFF, makePebbles, N_PEBBLES } from './crags.js';

// Additional nature kinds for the wider world, merged into KINDS in ./index.js.
// Each entry has the same shape as those in KINDS, plus:
//   solid: material for the `wood` part      fade: shrink out at the last distance (solids too)
//   tilt: partial alignment to the ground    foot: radius sampled for ground contact
//   warm: keep per-instance variation gentle on warm foliage
const tree = (n, make, h, r, o = {}) => ({ n, make, lods: [40, 95, 1e9], h, r, mat: 'leaf2', solid: 'wood', cast: 1, sh: 1.6, sink: 0.1, vary: 0.8, ...o });
const prop = (n, make, lods, h, r, o = {}) => ({ n, make, lods, h, r, mat: 'prop', solid: 'woodS', cast: 1, sink: 0.04, vary: 0.4, fade: 1, ...o });
const crag = (n, make, lods, h, r, o = {}) => ({ n, make, lods, h, r, mat: 'rock', solid: 'crag', cast: 1, sink: 0.3, vary: 0.5, ...o });

export const EXTRA_KINDS = {
  autumn: tree(N_AUTUMN, makeAutumn, 8, 4.5, { vary: 0.6, warm: 1 }),
  maple: tree(N_MAPLE, makeMaple, 6, 4, { sh: 1.3, vary: 0.5, warm: 1 }),
  ginkgo: tree(N_GINKGO, makeGinkgo, 9, 3.5, { sh: 1.4, vary: 0.5, warm: 1 }),
  autumnbush: { n: N_AUTUMNBUSH, make: makeAutumnBush, lods: [35, 130], h: 1.2, r: 1.3, mat: 'leaf2', cast: 1, sh: 0.5, sink: 0.08, vary: 0.6, warm: 1, tilt: 1, cut: 0.6 },
  ancient: tree(N_ANCIENT, makeAncient, 18, 9.5, { lods: [60, 130, 1e9], sh: 3, sink: 0.3, foot: 2.5, vary: 0.5 }),
  canopy: tree(N_CANOPY, makeCanopy, 14, 7.5, { lods: [45, 110, 1e9], sh: 2.4, sink: 0.2, foot: 1.2 }),
  willow: tree(N_WILLOW, makeWillow, 8, 4.8, { sh: 1.8, vary: 0.6 }),
  birch: tree(N_BIRCH, makeBirch, 9, 3.2, { sh: 1.2 }),
  // variants: 0 red toadstools, 1 tan caps, 2 softly glowing. `glow: true|false` on an item decides;
  // otherwise glowing clusters turn up now and then, more often in forest.
  mushroom: prop(N_MUSHROOM, makeMushroom, [20, 55], 0.5, 0.5, { cast: 0, sink: 0.02, vary: 0.3, tilt: 1, pick: (it, v, h, forest) => (it.glow ? GLOW_MUSHROOM : it.glow === false || it.glow === 0 || h > 0.12 + 0.3 * forest ? v % GLOW_MUSHROOM : GLOW_MUSHROOM) }),
  glowshroom: prop(2, (i, l) => makeMushroom(GLOW_MUSHROOM + i, l), [20, 70], 0.5, 0.5, { cast: 0, sink: 0.02, vary: 0, tilt: 1 }),
  log: prop(N_LOG, makeLog, [30, 100], 0.8, 2.2, { sink: 0.06, conform: 1, foot: 1.6 }),
  stump: prop(N_STUMP, makeStump, [25, 90], 0.8, 0.9, { sink: 0.06, foot: 0.5 }),
  spire: crag(N_SPIRE, makeSpire, [50, 120, 1e9], 8, 2.6, { sink: 0.3, foot: 1.6 }),
  cliff: crag(N_CLIFF, makeCliff, [50, 120, 1e9], 6, 4.6, { sink: 0.3, foot: 2.5 }),
  pebbles: crag(N_PEBBLES, makePebbles, [18, 50], 0.2, 0.9, { solid: 'cragS', cast: 0, sink: 0, conform: 1, fade: 1, foot: 0.7 }),
};
// Stand-ins for kinds that do not exist: [kind, tint]. Every kind is implemented now.
export const FALLBACK = {};
