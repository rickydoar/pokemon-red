import { smooth } from '../../../../core.js';
import { createWaterfall } from '../../../../hd/water.js';
import { createShafts } from '../../../../hd/world/env/shafts.js';
import { makeFire, makeGlows, makeMist, makeSmoke } from '../../../../hd/world/regions/pewter/fx.js';
import { gulls } from '../../../../hd/world/regions/cape/fx.js';
import { LOOKS } from '../shared.js';
import { ROUTE23, SCENERY, climb } from '../layout/route23.js';
import { makeBuilder } from './route23/kit.js';
import { buildGate } from './route23/gate.js';
import { buildBridge } from './route23/bridge.js';
import { buildChecks, makeBarrier } from './route23/checks.js';
import { buildCave } from './route23/cave.js';
import { buildRoad } from './route23/road.js';
import { buildPlaces } from './route23/places.js';
import { buildWilds } from './route23/wilds.js';
import { createMood, createDrift, installEvents } from './route23/fx.js';

// Scenery of Route 23, the ceremonial climb from the League gate to Victory Road.

LOOKS.checkgate = makeBarrier;

const built = new WeakMap();

export default {
  k_route23: {
    // both exits get landmarks of their own
    gate() {},
    reserve(ctx) { for (const [x, z, r] of ctx.D.keep || []) ctx.take(x, z, r); },
    build(ctx) {
      const B = makeBuilder(ctx);
      built.set(ctx.A, B); B.lakeZ = ROUTE23.lake.z;
      buildGate(B);
      buildBridge(B);
      buildChecks(B);
      buildCave(B);
      buildPlaces(B);
      buildRoad(B);
      buildWilds(B);
      ctx.part(B.finish());

      const { hollow: H, cave } = SCENERY, L = ROUTE23.lake;
      for (const [list, make] of [[B.fires, makeFire], [B.glows, makeGlows], [B.mist, makeMist], [B.smoke, makeSmoke]]) if (list.length) B.root.add(make(list));
      B.root.add(gulls([[L.x, 16, L.z, 18, 4], [cave.x, climb(cave.z) + 40, cave.z + 25, 22, 4], [0, climb(-60) + 32, -60, 20, 3]]));

      const shafts = createShafts([[-3, 2, 2], [3, -2, 2.5], [0, 5, 1.6], [5, 3, 1.8], [-5, -3, 1.5], [-14, -3, 2]].map(([a, b, r]) => [H.x + a, H.y - 0.5, H.z + b, r]), { color: [0.09, 0.085, 0.05] });
      const petals = createDrift(0, H.x, H.y, H.z), snow = createDrift(1);
      B.root.add(shafts.object, petals.object, snow.object);
      const mood = createMood(B);
      B.anims.push((dt, t, cam) => {
        if (!cam) return;
        const g = mood(dt, t, cam);
        shafts.set(g); petals.set(g > 0.01 ? 1 : 0);
        snow.set(smooth(-70, -130, cam.position.z) * (1 - g));
      });
    },
    after(ctx) {
      const B = built.get(ctx.A), { cull } = ctx.A.world;
      cull.add(B.solids, { lod: true, near: 40, far: 220 });
      cull.add(B.rocks, { lod: true, far: 320 });
      // the waterfall reads the terrain registered by the water surface
      ctx.part(createWaterfall(SCENERY.falls));
      installEvents(B);
    },
  },
};
