import { makeBuilder } from './cycling/kit.js';
import { buildAsphalt, buildRoadside } from './cycling/road.js';
import { buildGates, buildPlaza, buildHangouts, buildRestStop, buildBluff, buildRoute16, buildRoute18, exitGate } from './cycling/places.js';
import { buildCliffs, buildSeamarks, buildGreenery, buildBackdropTrees } from './cycling/land.js';
import { flyhouse } from './cycling/cottage.js';
import { installRide } from './cycling/ride.js';

// Cycling Road: Route 16 on the plateau, the cliffside descent of Route 17 and Route 18 below.

export default {
  buildings: { flyhouse },
  gate: exitGate,
  build(ctx) {
    const B = makeBuilder(ctx), W = ctx.D.plan.roadW;
    const info = buildAsphalt(B, W);
    buildGates(B);
    buildPlaza(B);
    buildHangouts(B);
    buildRestStop(B);
    buildBluff(B);
    buildRoadside(B, W, info);
    buildRoute16(B);
    buildRoute18(B);
    buildSeamarks(B);
    buildCliffs(B);
    buildGreenery(B);
    buildBackdropTrees(B);
    B.finish();
    installRide(ctx);
  },
  after(ctx) {
    const solid = ctx.A.scene.getObjectByName('cycling-props');
    if (solid) ctx.A.world.cull.add(solid, { lod: true, far: 320 });
  },
};
