import { makeAcacia, N_ACACIA, makeBaobab, N_BAOBAB, makePalm, N_PALM, makeSnag, makeElder, makeArch } from './trees.js';
import { makeTuft, N_TUFT, makeScrub, N_SCRUB, makeAloe, makePapyrus, makeBroadleaf } from './plants.js';
import { makeMesa, N_MESA, makeHoodoo, N_HOODOO, makeSlabs, makeKopje, N_KOPJE, makeStone, N_STONE, makeMound, N_MOUND, makeRockArch } from './rocks.js';

const tree = (n, make, h, r, o = {}) => ({ n, make, lods: [45, 110, 1e9], h, r, cast: 1, sh: 1.4, sink: 0.1, vary: 0.8, ...o });
const plant = (n, make, lods, h, r, o = {}) => ({ n, make, lods, h, r, leaf: 'plant', solid: 'woodS', cast: 0, sh: 0.2, sink: 0.03, vary: 0.8, ...o });
const rock = (n, make, lods, h, r, o = {}) => ({ n, make, lods, h, r, solid: 'crag', cast: 1, sink: 0.2, vary: 0.4, ...o });

export const KINDS = {
  acacia: tree(N_ACACIA, (i, l) => makeAcacia(i, l), 8, 6.5),
  greenAcacia: tree(2, (i, l) => makeAcacia(i * 2, l, { pal: 'lush', alt: 'palm' }), 8, 6.5),
  baobab: tree(N_BAOBAB, makeBaobab, 10, 7, { lods: [55, 130, 1e9], sh: 1.8, sink: 0.3, vary: 0.5 }),
  palm: tree(N_PALM, makePalm, 9, 4, { lods: [40, 100, 1e9] }),
  snag: tree(2, makeSnag, 7, 3, { lods: [35, 90, 220] }),
  elder: tree(1, makeElder, 23, 17, { lods: [90, 180, 1e9], sh: 3.5, sink: 0.4, vary: 0, castLods: 3 }),
  arch: tree(1, makeArch, 5, 4, { lods: [50, 140], vary: 0, cut: 0.8 }),
  tuft: plant(N_TUFT, makeTuft, [22, 75], 1.5, 1.4),
  highgrass: plant(2, (i, l) => makeTuft(i + 1, l), [26, 110], 2.2, 1.6),
  scrub: plant(N_SCRUB, makeScrub, [32, 120], 1.4, 1.5, { leaf: 'leaf', cast: 1, castLods: 1, sh: 0.5, sink: 0.1, cut: 0.6 }),
  aloe: plant(2, makeAloe, [20, 60], 1.4, 0.8),
  papyrus: plant(2, makePapyrus, [25, 90], 3, 1.2, { sink: 0 }),
  ear: plant(2, makeBroadleaf, [22, 65], 1.3, 1.2),
  mesa: rock(N_MESA, makeMesa, [90, 200, 1e9], 16, 15, { sink: 0.5, vary: 0.3 }),
  hoodoo: rock(N_HOODOO, makeHoodoo, [50, 120, 1e9], 6.5, 3.5),
  slabs: rock(2, makeSlabs, [45, 160], 2.4, 3.2),
  kopje: rock(N_KOPJE, makeKopje, [50, 220], 5, 4),
  stone: rock(N_STONE, makeStone, [35, 130], 1.3, 1.5, { sink: 0.1 }),
  mound: rock(N_MOUND, makeMound, [40, 160], 4, 1.8, { sink: 0.1 }),
  rockArch: rock(1, makeRockArch, [70, 1e9], 8, 8, { vary: 0 }),
};
