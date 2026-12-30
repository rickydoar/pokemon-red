import { makeEnv, mixEnv } from '../../../../hd/light.js';
import { G } from '../../../../state.js';
import { DAY } from '../look/route5.js';
import { smooth } from '../look/route5-plan.js';
import { makeWorld } from './route5/kit.js';
import { buildCity } from './route5/city.js';
import { buildGate } from './route5/gates.js';
import { buildPassage } from './route5/passage.js';
import { daycare, buildPaddock } from './route5/daycare.js';

// Scenery of Route 5, walled Saffron, the Underground Path, Route 6 and Route 7.

const worlds = new WeakMap();
const worldOf = (A, ctx) => { let W = worlds.get(A); if (!W) worlds.set(A, (W = makeWorld(ctx))); return W; };

const UNDER = { ...DAY, sunPower: 1.9, ambSky: [0.46, 0.38, 0.36], ambGround: [0.4, 0.3, 0.24], charFill: [0.2, 0.14, 0.09], fog: 0x6a5040, fogDensity: 0.006, cloudShadow: 0, bloom: 1.35, vignette: 0.2, wind: 0.3, tint: [1.05, 0.99, 0.93] };
const SOUTH = { ...DAY, sunColor: 0xfff4e4, ambSky: [0.42, 0.53, 0.68], zenith: 0x1478e0, horizon: 0xc8f0f6, fog: 0xb0e0ee, wind: 1.3 };

export default {
  buildings: { daycare },
  gate(K, C, portal) { (C.area.r5gates ||= []).push(portal); },
  build(ctx) {
    const W = worldOf(ctx.A, ctx);
    for (const p of ctx.A.r5gates || []) buildGate(W, p);
    buildCity(W);
    W.enclose = buildPassage(W);
    buildPaddock(W);
    W.finish();
  },
  after({ A }) {
    const W = worlds.get(A);
    for (const [m, o] of W.culls) A.world.cull.add(m, o);
    const day = makeEnv(DAY), south = makeEnv(SOUTH), under = makeEnv(UNDER), env = A.light.env;
    let k = -1;
    const mood = (dt, snap) => {
      const P = G.player; if (!P) return;
      const want = W.enclose(P.x, P.z);
      k = snap || k < 0 ? want : k + (want - k) * Math.min(1, dt * 2.5);
      mixEnv(env, day, south, smooth(45, 75, P.z));
      if (k > 0.001) mixEnv(env, env, under, k);
    };
    let lx = 0, lz = 0;
    A.updaters.push((dt) => { const P = G.player; if (!P || G.area !== A) return; const jump = Math.hypot(P.x - lx, P.z - lz) > 8; lx = P.x; lz = P.z; mood(dt, jump); });
  },
};
