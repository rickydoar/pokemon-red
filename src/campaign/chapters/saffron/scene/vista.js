import { G } from '../../../../state.js';
import { clock, lerp } from '../../../../core.js';

// A slow drift over the rooftops toward the Silph Co. tower, shown while the arrival lines play.

/** Returns { start(side), stop() }. `side` -1 looks in from the west, 1 from the east. */
export function vista(A) {
  let t = 0, side = 1, held = null, fov = 55;
  const shoot = (cam, dt) => {
    if (G.area !== A || !G.busy) return stop();
    if (!held) { held = cam; fov = cam.fov; }
    t += dt || 0;
    const k = 1 - Math.exp(-t / 8), a = side * lerp(0.85, 0.6, k), r = lerp(125, 108, k), tall = cam.aspect < 1;
    cam.position.set(Math.sin(a) * r, lerp(66, 60, k), -16 + Math.cos(a) * r);
    cam.lookAt(0, 50, -16);
    cam.fov = tall ? 80 : 60; cam.updateProjectionMatrix();
  };
  function start(s = 1) {
    if (G.freeCam || G.noRender || G.autoDialog || clock.skip) return;
    t = 0; side = s; G.freeCam = shoot;
  }
  function stop() {
    if (G.freeCam !== shoot) return;
    G.freeCam = null;
    if (held) { held.fov = fov; held.updateProjectionMatrix(); held = null; }
  }
  return { start, stop };
}
