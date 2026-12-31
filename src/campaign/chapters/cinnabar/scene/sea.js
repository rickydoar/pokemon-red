import { smooth } from '../../../../core.js';
import { G } from '../../../../state.js';
import { makeEnv, mixEnv } from '../../../../hd/light.js';
import { gulls } from '../../../../hd/world/regions/cape/fx.js';
import { SEA } from '../layout/sea.js';
import { makeBuilder, WY } from './sea-kit.js';
import { swimmerRings } from './sea-fx.js';
import { buildHorizon } from './sea-horizon.js';
import { buildBeach } from './sea-beach.js';
import { buildTwins } from './sea-twins.js';
import { buildIsles } from './sea-isles.js';
import { buildCove } from './sea-cove.js';
import { buildLanes } from './sea-lanes.js';

// Scenery for Routes 19 and 20. See ../../../README.md and ../scene.js.

export default {
  build(ctx) {
    const B = makeBuilder(ctx);
    buildBeach(B);
    buildTwins(B);
    buildIsles(B);
    buildCove(B);
    buildLanes(B);
    B.object(buildHorizon(ctx.A.scene));
    B.object(gulls([[104, 12, -58, 14, 6], [-58, 11, 78, 10, 9], [52, 11, -22, 9, 3], [0, 22, 10, 26, 6], [66, 9, 50, 8, 3], [-130, 16, 24, 12, 4], [135, 22, 6, 10, 3]]));
    mood(B);
    const built = (ctx.A.seaScenery = B.finish());
    ctx.part(built);
    ctx.part(swimmerRings(ctx.A, WY));
  },
  after({ A }) {
    const { solid, soft } = A.seaScenery;
    A.world?.cull?.add(solid, { lod: true, near: 60, far: 320 });
    A.world?.cull?.add(soft, { near: 60 });
    delete A.seaScenery;
  },
};

/** The light cools near the Seafoam twins and turns dusky violet inside Moonpool Cove. */
function mood({ A, D, anim }) {
  const { env } = A.light;
  const base = makeEnv(D.env);
  const cold = makeEnv({ ...D.env, sunColor: 0xeef4ff, ambSky: [0.42, 0.5, 0.7], ambGround: [0.34, 0.38, 0.46], fog: 0xc4e0f4, fogDensity: 0.0022, tint: [0.97, 1.0, 1.04] });
  const moon = makeEnv({ ...D.env, sunColor: 0xd8d0ff, sunPower: 1.7, ambSky: [0.36, 0.38, 0.66], ambGround: [0.28, 0.28, 0.44], zenith: 0x24308c, horizon: 0xa8b0f0, fog: 0x98a8e4, fogDensity: 0.0025, tint: [0.97, 0.97, 1.05], bloom: 1.4, charFill: [0.1, 0.1, 0.16], cloudShadow: 0 });
  let last = '';
  anim((dt, t, cam) => {
    const p = G.player && G.area === A ? G.player : cam?.position; if (!p) return;
    const c = smooth(70, 30, Math.hypot(p.x, p.z - 5)), m = smooth(34, 14, Math.hypot(p.x - SEA.cove[0], p.z - SEA.cove[1]));
    const key = c.toFixed(2) + m.toFixed(2); if (key === last) return;
    last = key;
    mixEnv(env, base, cold, c);
    if (m > 0) mixEnv(env, env, moon, m);
  });
}
