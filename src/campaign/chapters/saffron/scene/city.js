import { makeEnv, mixEnv } from '../../../../hd/light.js';
import { makeSmoke } from '../../../../hd/town/mat.js';
import { smooth } from '../../../../core.js';
import { AT } from '../layout/city.js';
import { F, has, freed } from '../layout/plan.js';
import { reserve } from './common.js';
import { makeCity, LO, Q } from './city/util.js';
import { uFree } from './city/facade.js';
import { buildBlocks, fillOuter } from './city/blocks.js';
import { buildGround } from './city/ground.js';
import { buildFountain } from './city/fountain.js';
import { gateColliders, buildGate } from './city/gates.js';
import { buildPosts } from './city/stalls.js';
import { dresser, dressStreets } from './city/streets.js';
import { buildDistricts } from './city/districts.js';
import { confetti, halos, parcels } from './city/fx.js';

// Saffron City: golden towers around Silph Co., held by Team Rocket and then free again.

// The sun stands high enough to reach between the towers.
const SUN = [0.7, 0.85, 0.48];
const HELD = makeEnv({
  sunDir: SUN, sunColor: 0xe4dcf0, sunPower: 1.9, ambSky: [0.40, 0.41, 0.56], ambGround: [0.34, 0.31, 0.34], charFill: [0.08, 0.08, 0.12],
  zenith: 0x4a5a88, horizon: 0xb8b0c0, fog: 0xa8a4b8, fogDensity: 0.003, cloudShadow: 0.45, wind: 1.3,
  exposure: 0.95, bloom: 0.9, shafts: 0.5, vignette: 0.14, tint: [0.97, 0.97, 1.04],
});
const FREE = makeEnv({
  sunDir: SUN, sunColor: 0xffe4bc, sunPower: 2.85, ambSky: [0.46, 0.49, 0.64], ambGround: [0.44, 0.39, 0.35], charFill: [0.05, 0.04, 0.03],
  zenith: 0x2a72d0, horizon: 0xf8e4c4, fog: 0xe6d8c4, fogDensity: 0.0017, cloudShadow: 0.2, wind: 1.1,
  exposure: 1.02, bloom: 1.1, shafts: 1.1, vignette: 0.03, tint: [1.02, 1.0, 0.98],
});

const gates = [];

export default {
  k_saffron: {
    gate(K, C, p) { gateColliders(C); gates.push(p); },
    reserve(ctx) { reserve(ctx, AT); },
    build(ctx) {
      const X = (ctx.city = makeCity(ctx));
      const blocks = buildBlocks(X);
      for (const p of gates.splice(0)) buildGate(X, p);
      buildGround(X);
      buildFountain(X);
      buildPosts(X);
      const D = dresser(X);
      buildDistricts(X, D);
      fillOuter(X, blocks);
      dressStreets(X, D);

      const G = (X.groups = X.finish());
      const conf = confetti(); G.free.add(conf.mesh);
      const warm = [], cold = [];
      for (const [x, z, y] of X.anchors.lamps) { warm.push([x, y, z, 1.6, 0.30, 0.2, 0.08]); cold.push([x, y, z, 1.4, 0.22, 0.18, 0.14]); }
      for (let z = 61; z < 72; z += 4.5) warm.push([43, 4.2, z + 0.7, 3.5, 0.22, 0.1, 0.04]);
      for (let x = 48; x < 72; x += 5) warm.push([x + 0.7, 4.2, 75, 3.5, 0.22, 0.1, 0.04]);
      for (let z = 26; z < 72; z += 5) warm.push([77, 4.2, z + 0.7, 3.5, 0.22, 0.1, 0.04]);
      warm.push([9, 5, 68, 9, 0.16, 0.1, 0.04], [0, 8.5, 15, 4, 0.3, 0.22, 0.08]);
      if (!LO) { G.free.add(halos(warm, 'saffron-glow')); G.held.add(halos(cold, 'saffron-glow-dim')); }
      if (X.smoke.length) X.root.add(makeSmoke(X.smoke, LO ? 6 : 9));
      const mail = parcels(X);

      // k runs from 0 (occupied) to 1 (free)
      const A = ctx.A, env = A.light.env;
      let k = freed() ? 1 : 0, hold = 0, burst = 0;
      const apply = () => {
        const e = smooth(0, 1, k);
        uFree.value = e; mixEnv(env, HELD, FREE, e); env.autumn = 0.4;
        G.free.visible = k > 0.5; G.held.visible = !G.free.visible;
        conf.u.uBurst.value = burst;
      };
      apply();
      A.arrive = () => {
        // the first walk out of a liberated Silph Co. waits a moment for the 'freed' event
        hold = freed() && !has(F.freed) ? 2 : 0;
        k = freed() && !hold ? 1 : 0; burst = 0;
        apply(); mail.sync();
      };
      A.onEvent = (name, arg) => {
        if (name === 'freed') { hold = 0; k = k >= 1 ? 0.6 : Math.max(k, 0.4); burst = 1; apply(); }
        else if (name === 'parcel') mail.take(arg);
      };
      ctx.part({
        object: X.root,
        update(dt, t, cam) {
          if (hold > 0) hold -= dt;
          const want = freed() && hold <= 0 ? 1 : 0;
          if (k !== want || burst > 0) {
            k = want ? Math.min(1, k + dt / 2.5) : 0;
            burst = Math.max(0, burst - dt / 14);
            apply();
          }
          mail.update(dt, t);
          for (const u of X.updates) u(dt, t, cam);
        },
      });
    },
    after(ctx) {
      const cull = ctx.A.world?.cull, G = ctx.city.groups;
      const sets = [[G.city, 70, 0], [G.base, 35, 200], [G.near, 30, 90], [G.held, 35, 180], [G.free, 35, 180]], own = [];
      for (const [g, near, far] of sets) {
        for (const m of g.children) if (m.userData.lod) own.push({ l: m.userData.lod, near: near * (0.6 + 0.4 * Q) });
        cull?.add(g, far ? { lod: true, near, far } : { lod: true, near });
      }
      // coarse chunks stand in until the world culler has prepared its own levels
      ctx.city.updates.push((dt, t, cam) => {
        if (!cam) return;
        for (const { l, near } of own) {
          const g = l.m.geometry; if (g !== l.hi && g !== l.lo) continue;
          const low = l.hi.boundingBox.distanceToPoint(cam.position) > near + (l.low ? -3 : 3);
          if (low !== l.low) { l.low = low; l.m.geometry = low ? l.lo : l.hi; }
        }
      });
    },
  },
};
