import { makeWorks } from './city/kit.js';
import { buildWalls, exitMarker } from './city/walls.js';
import { ninjaGym } from './city/dojo.js';
import { pinkHouse, wardenLodge, anglerHouse, center, mart } from './city/houses.js';
import { buildPaving, buildPlaza } from './city/plaza.js';
import { buildPens } from './city/pens.js';
import { buildGardens, buildWilds } from './city/gardens.js';
import { buildBeach } from './city/beach.js';
import { buildLife } from './city/life.js';

// Fuchsia City: a walled garden town of animal pens above a southern beach.

export default {
  buildings: { ninjagym: ninjaGym, warden: wardenLodge, angler: anglerHouse, pinkhouse: pinkHouse, center, mart },
  gate: exitMarker,
  build(ctx) {
    const X = makeWorks(ctx);
    buildWalls(X);
    buildPaving(X);
    buildPlaza(X);
    buildPens(X);
    buildGardens(X);
    buildBeach(X);
    buildWilds(X);
    buildLife(X);
    X.finish();
  },
  after(ctx) { if (ctx.A.world?.cull) ctx.A.world.cull.add(ctx.A.scene.getObjectByName('fuchsia-extra'), { far: 260 }); },
};
