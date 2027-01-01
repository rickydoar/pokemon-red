import { G } from '../../../../state.js';
import { TUNNEL } from '../layout/tunnel.js';
import { player } from '../layout/flags.js';
import { makePlan } from './tunnel/plan.js';
import { buildShell } from './tunnel/shell.js';
import { TunnelScene } from './tunnel/kit.js';
import { dress } from './tunnel/dress.js';
import { lightUniforms, createLighting } from './tunnel/light.js';

// Rock Tunnel: an old mine driven through rough granite, seen from above with the near walls cut down.

/** Scenery of one floor of Rock Tunnel. */
export const tunnelScene = (plan, pillars, furnish, seed) => ({
  shell: false, doors: false,
  build({ A, D }) {
    const look = D.look, P = plan(D);
    P.pillars = pillars;
    const C = new TunnelScene(A, P, look, seed);
    const U = lightUniforms(A.light.env.sunDir);
    const shell = buildShell(C.shell, P, look);
    furnish(C, shell);
    C.finish(U);
    const light = createLighting(A, D, U);

    const focus = U.uRtFocus.value, view = U.uRtView.value;
    const aim = (cam) => {
      const p = player();
      if (!p) { focus.w = 0; return; }
      if (!cam || G.freeCam) { focus.set(p.x, 0, p.z, 0); return; }
      const dx = p.x - cam.position.x, dz = p.z - cam.position.z, h = Math.hypot(dx, dz);
      if (h > 0.3) view.set(dx / h, dz / h, h, cam.position.y / h);
      else view.w = 4;
      focus.set(p.x, 0, p.z, 1);
    };
    A.arrive = () => {
      light.arrive();
      // aim the cutaway before the first frame is drawn
      const p = player(), c = G.cam; if (!p || !c) return;
      const h = Math.cos(c.pitch) * c.dist;
      view.set(-Math.sin(c.yaw), -Math.cos(c.yaw), h, (1.45 + Math.sin(c.pitch) * c.dist) / Math.max(h, 0.3));
      focus.set(p.x, 0, p.z, G.freeCam ? 0 : 1);
    };
    A.onEvent = (name) => { if (name === 'light') light.event(); };
    A.updaters.push((dt, t, cam) => { aim(cam); light.update(dt, t); for (const u of C.ups) u(dt, t, cam); });
  },
});

export default tunnelScene(makePlan, TUNNEL.pillars, dress);
