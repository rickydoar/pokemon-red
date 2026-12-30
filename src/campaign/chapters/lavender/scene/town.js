import { Foliage } from '../../../../hd/world/regions/viridian/foliage.js';
import { makeBuilder, stateOf } from './town/kit.js';
import { tower } from './town/tower.js';
import { fuji, cottage, lavCenter, lavMart } from './town/houses.js';
import { gate } from './town/gates.js';
import { Flora } from './town/flora.js';
import { buildPaving } from './town/paving.js';
import { buildSquare } from './town/square.js';
import { buildLamps } from './town/lamps.js';
import { buildGarden } from './town/garden.js';
import { buildPond } from './town/pond.js';
import { buildGrove } from './town/grove.js';
import { treeAdder, buildDressing, buildWoods } from './town/woods.js';
import { duskSky } from './town/sky.js';
import * as fx from './town/fx.js';
import { GATES } from './town/plan.js';

// Lavender Town at dusk.

export default {
  buildings: { tower, fuji, cottage, center: lavCenter, mart: lavMart },
  gate,
  build(ctx) {
    const { A, D, F } = ctx, B = makeBuilder(ctx);
    if (D.cam && !A.cam) A.cam = { ...D.cam };
    B.flora = new Flora(); B.fol = new Foliage(F.height); B.tree = treeAdder(B);
    duskSky(A, D.dusk);
    B.add(buildPaving(F.height));
    [buildLamps, buildSquare, buildGarden, buildPond, buildGrove, buildDressing, buildWoods].forEach((part, i) => { B.seed(1717 + i * 31); part(B); });
    B.add(B.flora.build());
    const fol = B.fol.build(); B.add(fol.object); B.onUpdate(fol.update);
    B.add(fx.pools(B.pools, F)); B.add(fx.halos(B.glows)); B.add(fx.mist(F, B.mist, [GATES.tunnel_s.x, GATES.tunnel_s.z, 14])); B.add(fx.petals(F)); B.add(fx.wisps(B.wisps));
    B.finish();
  },
  after({ A }) { A.world?.cull?.add(stateOf(A).culled, { lod: true, near: 50, far: 260 }); },
};
