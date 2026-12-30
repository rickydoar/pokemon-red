import { makeFire, makeGlows, makeSmoke, makeMist } from '../../../../hd/world/regions/pewter/fx.js';
import { gateway } from '../../../build/props.js';
import { ROUTE } from '../layout/route.js';
import { makeWorld } from './route/common.js';
import { trailGate, dressGate, canyonLodge } from './route/gate.js';
import { buildCave, caveGate } from './route/cave.js';
import { buildOutcrops, buildArch } from './route/landmarks.js';
import { buildCamp, buildLookout, buildHollow, buildWayside } from './route/sites.js';
import { buildShore } from './route/shore.js';
import { buildCliffs } from './route/cliffs.js';
import { buildWilds } from './route/wilds.js';
import { makeRaptors, makeDust } from './route/life.js';

// Scenery of Route 9 and Route 10: a layered canyon in late-afternoon light.
// The Power Plant island in the same area belongs to scene/plant.js.

// Gates are built before reserve() hands over the context, so their fires and glows wait here.
const pending = new WeakMap();
const worlds = new WeakMap();
function collector(A) {
  let c = pending.get(A);
  if (!c) pending.set(A, (c = {
    fires: [], glows: [],
    fire(K, x, y, z, s = 1) { const p = K.world(x, y, z); c.fires.push({ x: p.x, y: p.y, z: p.z, s }); },
    glow(K, x, y, z, r, col = [0.26, 0.13, 0.04], motes = 0) { const p = K.world(x, y, z); c.glows.push({ x: p.x, y: p.y, z: p.z, r, c: col, motes }); },
  }));
  return c;
}

export default {
  buildings: { lodge: canyonLodge },

  gate(K, C, p) {
    const c = collector(C.area);
    if (p.link === 'east') trailGate(c, K, C);
    else if (p.link === 'tunnel_n') caveGate(c, K, C);
    else gateway(K, 3);
  },

  reserve(ctx) {
    for (const [x, z] of Object.values(ROUTE.spots)) ctx.take(x, z, 2.4);
  },

  build(ctx) {
    const W = makeWorld(ctx), c = collector(ctx.A);
    W.fires.push(...c.fires); W.glows.push(...c.glows); pending.delete(ctx.A);
    worlds.set(ctx.A, W);

    dressGate(W);
    buildCave(W);
    buildOutcrops(W);
    buildArch(W);
    buildCamp(W);
    buildLookout(W);
    buildHollow(W);
    buildShore(W);
    buildWayside(W);
    buildCliffs(W);
    buildWilds(W);
    W.flush();

    const fx = W.fx, near = [];
    // effects only draw while the camera is within reach of one of their sources
    const add = (make, list, reach) => { if (!list.length) return; const m = make(list); fx.add(m); near.push([m, list, reach]); };
    add(makeFire, W.fires, 150); add(makeGlows, W.glows, 180); add(makeSmoke, W.smoke, 180);
    if (W.mist.length) fx.add(makeMist(W.mist));
    fx.add(makeRaptors([[-90, 30, -20, 16], [-84, 34, -26, 12], [-36, 34, -40, 18], [-10, 28, -24, 14], [20, 36, 50, 20], [26, 40, 44, 15], [-70, 26, 18, 13]]));
    fx.add(makeDust(ctx.F));
    ctx.part({ object: W.root });
    ctx.part({ object: fx, update(dt, t, cam) {
      if (!cam) return;
      const { x, z } = cam.position;
      for (const [m, list, reach] of near) m.visible = list.some((s) => Math.abs(s.x - x) < reach && Math.abs(s.z - z) < reach);
    } });
  },

  after(ctx) {
    const W = worlds.get(ctx.A);
    if (W) ctx.A.world.cull.add(W.root, { lod: true, near: 60, far: 320 });
    worlds.delete(ctx.A);
  },
};
