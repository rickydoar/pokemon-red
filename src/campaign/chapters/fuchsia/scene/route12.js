import { smooth } from '../../../../core.js';
import { makeEnv, mixEnv } from '../../../../hd/light.js';
import { SITES } from '../layout/route12.js';
import { makeCtx } from './route12/ctx.js';
import { buildDecks } from './route12/decks.js';
import { buildBay } from './route12/bay.js';
import { buildLanes } from './route12/lanes.js';
import { buildGrove } from './route12/grove.js';
import { buildWoods, farLand } from './route12/woods.js';
import { gate } from './route12/gates.js';
import { flock } from './route12/life.js';

// Scenery of Route 12: the fishing boardwalks over Silence Bay and the fenced lanes of Routes 13-15.

const state = new WeakMap();

export default {
  gate,

  build(ctx) {
    const t0 = performance.now(), B = makeCtx(ctx);
    state.set(ctx.A, B);
    const deck = buildDecks(B);
    buildBay(B, deck);
    buildGrove(B);
    buildLanes(B);
    buildWoods(B);

    // gulls scatter when Snorlax wakes
    const [x, z] = ctx.D.at.snorlax, birds = flock(x, B.Y, z);
    B.root.add(birds.m); B.anim((dt) => birds.update(dt));
    ctx.on('wake', () => { birds.start(); for (const s of [-1, 1]) ctx.A.water?.ripple?.(x + s * 3.5, z, 1.5); });
    ctx.on('flute', () => { for (const s of [-1, 1]) ctx.A.water?.ripple?.(x + s * 3, z, 0.8); });
    B.done();
    ctx.A.r12 = { ms: Math.round(performance.now() - t0), bays: deck.bays.length };
  },

  after(ctx) {
    const { A, D } = ctx, B = state.get(A);
    A.world.cull.add(B.root, { lod: true, far: 260 });
    // turn the open side of the horizon toward the eastern sea
    const hz = A.scene.getObjectByName('horizon'); if (hz) hz.rotation.y = Math.PI / 2;
    A.scene.add(farLand(ctx.F));

    // light shifts from the cool north shore to the bright bay and the shaded grove
    const env = A.light.env, base = makeEnv(D.env), out = makeEnv(D.env);
    const north = makeEnv({ ...D.env, sunColor: 0xf4ecff, ambSky: [0.42, 0.46, 0.7], zenith: 0x3a68c0, horizon: 0xd8d8f0, fog: 0xc0c8e8, fogDensity: 0.0022 });
    const grove = makeEnv({ ...D.env, sunColor: 0xfff0c8, sunPower: 2.5, ambSky: [0.28, 0.4, 0.42], ambGround: [0.2, 0.26, 0.2], charFill: [0.1, 0.12, 0.12], zenith: 0x2a7a90, horizon: 0xa8d0b0, fog: 0x6a9a80, fogDensity: 0.009, bloom: 1.25, shafts: 1.5, vignette: 0.14, wind: 0.7 });
    const [gx, gz] = SITES.grove;
    A.updaters.push((dt, t, cam) => {
      if (!cam) return;
      const { x, y, z } = cam.position, g = smooth(30, 12, Math.hypot(x - gx, z - gz)) * smooth(30, 15, y);
      mixEnv(out, base, north, smooth(-70, -125, z) * 0.8);
      mixEnv(env, out, grove, g);
      B.shafts.set(g);
    });
  },
};
