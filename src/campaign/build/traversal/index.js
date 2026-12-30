import * as THREE from 'three';
import { G } from '../../../state.js';
import { anim, ease, lerp, smooth } from '../../../core.js';
import { sfx } from '../../../audio.js';
import { MOBILE } from '../../../mobile/device.js';
import { createSurf } from './surf.js';
import { createMarkers, destName, isShut } from './markers.js';
import { createMount, WATERLINE } from './mount.js';
import { rider, holdPose, dropPose, DROP } from './rider.js';
import { quiet } from './fx.js';

// Glue between the campaign runtime and the traversal pieces.

export function createTraversal({ play, P, C, setSurf, isOn }) {
  const surf = createSurf({ play, P, C, setSurf, isOn });
  const marks = createMarkers({ P });
  let ferry = null;

  return {
    surf,
    enter(A) {
      this.arrived();
      surf.enter(A); marks.enter(A);
      if (!A.travTick) { A.travTick = true; A.updaters.push((dt) => { if (G.area === A) marks.update(A, dt); }); }
      if (A.sites) for (const k in A.sites) A.sites[k].sync();
    },

    /** Offers a portal, with a plainer prompt while it is shut and a little more reach on touch screens. */
    offer(p, t, consider) {
      const shut = isShut(p);
      t.base ??= t.label;
      t.label = shut && (p.shut || !p.label) ? p.shut || 'Inspect the way to ' + destName(p) : p.label || (p.to === 'world' ? 'Go to ' + destName(p) : t.base);
      const reach = (p.reach || p.r + 1) + (MOBILE ? 0.6 : 0);
      // an open way wins over bystanders; a shut one yields to them
      consider(t, p, reach, shut ? 0.8 : -0.6);
    },

    /** Whether walking along (mx, mz) carries the player through portal p. */
    through(p, mx, mz, d) {
      // shut ways in the old overworld wait to be inspected, so passers-by are not stopped
      if (p.shut && isShut(p)) return false;
      if (d >= p.r + (MOBILE ? 0.3 : 0)) return false;
      if (p.any) return true;
      const into = -(mx * Math.sin(p.yaw) + mz * Math.cos(p.yaw));
      if (into > (MOBILE ? 0.35 : 0.5)) return true;
      // heading straight at it from an angle counts too
      return d > 0.3 && into > 0 && ((p.x - P.x) * mx + (p.z - P.z) * mz) / d > 0.85 && !isShut(p);
    },

    /** Before leaving through a portal. */
    async depart(A, p) {
      const L = A.sites?.[p.link]?.launch;
      if (!L || quiet()) return;
      ferry ||= createMount();
      const x0 = P.x, z0 = P.z, y0 = A.ground(x0, z0), wy = (A.slice?.F.waterY ?? -0.9) - WATERLINE;
      P.yaw = Math.atan2(L.x - x0, L.z - z0);
      ferry.obj.position.set(L.x, wy, L.z); ferry.obj.rotation.y = L.yaw; ferry.attach(A, A.slice?.water); ferry.obj.visible = true; ferry.rise = 1;
      L.wait.visible = false;
      const o = P.h.obj, s = new THREE.Vector3(), fx = Math.sin(L.yaw), fz = Math.cos(L.yaw); let k = 0, phase = 0, run = 0;
      const tick = (dt) => {
        if (phase) { run = Math.min(10, run + dt * 14); ferry.obj.position.x += fx * run * dt; ferry.obj.position.z += fz * run * dt; P.x = ferry.obj.position.x; P.z = ferry.obj.position.z; rider.go = ferry.go; }
        ferry.update(dt, run, A); ferry.seatAt(s);
        if (!phase) { o.position.set(lerp(x0, s.x, k), lerp(y0, s.y - DROP, k) + Math.sin(k * Math.PI) * 1.1, lerp(z0, s.z, k)); rider.sit = smooth(0.4, 1, k); }
        else { o.position.set(s.x, s.y - DROP, s.z); o.rotation.y = ferry.obj.rotation.y; }
        holdPose(P.h, dt);
      };
      A.updaters.push(tick);
      rider.sit = 0; rider.air = 1; sfx('jump');
      await anim(0.5, (v) => { k = v; }, ease.lin);
      phase = 1; rider.air = 0; P.yaw = L.yaw; ferry.kick(2); ferry.splash(0.8); sfx('splash');
      await anim(0.5, null);
      play.walkDir = null;
      this.landed = () => { A.updaters.splice(A.updaters.indexOf(tick), 1); ferry.obj.visible = false; L.wait.visible = true; if (!isOn()) dropPose(P.h); };
    },
    arrived() { this.landed?.(); this.landed = null; },

    /** Faces an obstacle before using it. */
    face(b) { if (Math.hypot(b.x - P.x, b.z - P.z) > 0.3) P.yaw = Math.atan2(b.x - P.x, b.z - P.z); },
  };
}
