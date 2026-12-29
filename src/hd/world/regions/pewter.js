// Dressing for the pewter region: Pewter City, Route 3, the Mt. Moon foothills and west face.
// See ../index.js for the context passed in.
import { makeRegion } from './pewter/common.js';
import { buildGates } from './pewter/gates.js';
import { buildCity } from './pewter/city.js';
import { buildCave } from './pewter/cave.js';
import { buildCamp } from './pewter/camp.js';
import { buildMountain } from './pewter/mountain.js';
import { buildRoute, buildWilds } from './pewter/wilds.js';
import { makeFire, makeLeaves, makeMist, makeGlows, makeSmoke } from './pewter/fx.js';

export function build(ctx) {
  const W = makeRegion(ctx);
  buildGates(W);
  buildCave(W);
  buildCity(W);
  buildCamp(W);
  buildMountain(W);
  buildRoute(W);
  buildWilds(W);

  const fire = W.add(makeFire(W.fires)), glows = W.add(makeGlows(W.glows)), leaves = W.add(makeLeaves(ctx.F, W.has('autumn') ? 70 : 120));
  const smoke = W.smoke.length ? W.add(makeSmoke(W.smoke)) : null;
  W.add(makeMist(W.mist));
  W.root.userData.skipped = W.skipped;
  ctx.part({
    object: W.root,
    update(dt, t, cam) {
      for (const f of W.anims) f(t || 0);
      if (!cam) return;
      W.update(cam);
      const { x, z } = cam.position, d = Math.hypot(Math.max(-40 - x, 0, x - 180), Math.max(-250 - z, 0, z + 150));
      fire.visible = d < 150; glows.visible = d < 200; leaves.visible = d < 40;
      if (smoke) smoke.visible = Math.hypot(x - 140, z + 192) < 200;
    },
  });
}
