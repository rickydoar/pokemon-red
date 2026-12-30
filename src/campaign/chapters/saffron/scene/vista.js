import { G } from '../../../../state.js';
import { clock, lerp } from '../../../../core.js';

// A slow aerial drift over Saffron toward the Silph Co. tower, shown while the arrival lines play.

const HAZE = 0.0008;

/** Returns { start(side), stop() }. `side` -1 drifts in from the west, 1 from the east. */
export function vista(A) {
  let t = 0, side = 1, held = null, fov = 55, fog = 0;
  const env = A.light.env;
  const shoot = (cam, dt) => {
    if (G.area !== A || !G.busy) return stop();
    if (!held) { held = cam; fov = cam.fov; }
    t += dt || 0;
    const k = 1 - Math.exp(-t / 9), a = side * lerp(0.7, 0.3, k), r = lerp(190, 160, k), tall = cam.aspect < 1;
    cam.position.set(Math.sin(a) * r, lerp(80, 68, k), -16 + Math.cos(a) * r);
    cam.lookAt(0, 44, -16);
    if (env.fogDensity !== HAZE) { fog = env.fogDensity; env.fogDensity = HAZE; }
    cam.fov = tall ? 75 : 55; cam.updateProjectionMatrix();
  };
  function start(s = 1) {
    if (G.freeCam || G.noRender || G.autoDialog || clock.skip) return;
    t = 0; side = s; G.freeCam = shoot;
  }
  function stop() {
    if (G.freeCam !== shoot) return;
    G.freeCam = null;
    if (env.fogDensity === HAZE) env.fogDensity = fog;
    if (held) { held.fov = fov; held.updateProjectionMatrix(); held = null; }
  }
  return { start, stop };
}
