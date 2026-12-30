import { addKinds } from '../../../../../hd/nature/index.js';
import { EXTRA_KINDS } from '../../../../../hd/nature/extra.js';
import { makeElder, makeArch } from './trees.js';
import { makeHighGrass, makePapyrus } from './plants.js';
import { makeMesa, N_MESA, makeHoodoo, N_HOODOO, makeRockArch } from './rocks.js';

// Scenery unique to the Safari Zone, registered with the shared nature renderer so `ctx.add`
// places it alongside the theme's own plants.

const plant = (n, make, lods, h, r, o = {}) => ({ n, make, lods, h, r, mat: 'plant', cast: 0, sh: 0.2, sink: 0.03, vary: 0.6, ...o });
const crag = (n, make, lods, h, r, o = {}) => ({ n, make, lods, h, r, mat: 'rock', solid: 'crag', cast: 1, sink: 0.2, vary: 0.4, ...o });

// Recolored copies of the theme's own models.
const derive = (kind, fn, o = {}) => { const K = EXTRA_KINDS[kind]; return { ...K, ...o, make: (i, l) => { const g = K.make(i, l); fn(g); return g; } }; };
const greener = (g) => { const D = g.leaf.attributes.aD; for (let k = 0; k < D.count; k++) D.setZ(k, Math.round(D.getZ(k)) === 22 ? 18 : 20); };
const redder = (g) => { const C = g.wood.attributes.color; for (let k = 0; k < C.count; k++) C.setXYZ(k, C.getX(k) * 0.97, C.getY(k) * 0.72, C.getZ(k) * 0.64); };

addKinds({
  safariacacia: derive('acacia', greener, { warm: 0 }),
  safariRock: derive('redrock', redder),
  safariboulder: derive('redboulder', redder),
  safariSpire: derive('redspire', redder),
  safaricliff: derive('redcliff', redder),
  safariElder: { n: 1, make: makeElder, lods: [90, 180, 1e9], h: 23, r: 17, mat: 'leaf2', solid: 'wood', cast: 1, sh: 3.5, sink: 0.4, vary: 0, far: () => null },
  safariRoots: { n: 1, make: makeArch, lods: [50, 140], h: 5, r: 4, mat: 'leaf2', solid: 'wood', cast: 1, sh: 1.4, sink: 0.1, vary: 0, cut: 0.8 },
  safariGrass: plant(2, makeHighGrass, [26, 110], 2.2, 1.6, { warm: 1 }),
  safariPapyrus: plant(2, makePapyrus, [25, 90], 3, 1.2, { sink: 0 }),
  safariMesa: crag(N_MESA, makeMesa, [90, 200, 1e9], 16, 15, { sink: 0.5, vary: 0.3, foot: 6 }),
  safariHoodoo: crag(N_HOODOO, makeHoodoo, [50, 120, 1e9], 6.5, 3.5, { foot: 1.8 }),
  safariArch: crag(1, makeRockArch, [70, 1e9], 8, 8, { vary: 0 }),
});

export { mesaFor } from './rocks.js';
