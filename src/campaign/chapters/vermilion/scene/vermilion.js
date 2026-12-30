import { gulls } from '../../../../hd/world/regions/cape/fx.js';
import { makeCtx, stateOf } from './vermilion/kit.js';
import { gym } from './vermilion/gym.js';
import { fanclub, harbor, harbor2, warehouse, services } from './vermilion/houses.js';
import { buildShip } from './vermilion/ship.js';
import { buildHarbor } from './vermilion/harbor.js';
import { buildTown } from './vermilion/town.js';
import { buildYard, gate } from './vermilion/yard.js';
import { buildRoute } from './vermilion/route.js';
import { puffs, inlay } from './vermilion/fx.js';
import { TY } from '../look/vermilion-plan.js';

// Scenery of Vermilion City, its harbour and Route 11.

export default {
  buildings: { gym, fanclub, harbor, harbor2, warehouse, ...services },
  gate(K, C, p) { gate(K, stateOf(C.area).dress(C), p); },
  build(ctx) {
    const X = makeCtx(ctx);
    const tops = buildShip(X);
    X.object(puffs(tops.slice(0, 2), { rise: 16, drift: 40, r0: 2, r1: 8, alpha: 0.7 }));
    buildHarbor(X);
    buildYard(X);
    buildTown(X);
    buildRoute(X);
    X.object(inlay(ctx.F, TY));
    X.object(gulls([[-20, 14, 36, 12, 5], [20, 18, 44, 14, 5], [-80, 24, 34, 12, 4], [100, 12, 26, 12, 4], [-8, 16, -10, 14, 3]]));
    X.finish();
  },
};
