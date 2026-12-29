import { makeEnv, mixEnv } from '../light.js';

// Blends the overworld lighting as the camera travels between regions.
const BASE = makeEnv();
const FOREST = makeEnv({ sunPower: 2.0, sunColor: 0xfff0c8, fog: 0x7fa58a, fogDensity: 0.012, ambSky: [0.34, 0.46, 0.5] });
const AUTUMN = makeEnv({ sunColor: 0xffdcae, fog: 0xd8c8b8, horizon: 0xf0dcc0 });

export function createMood(area, F) {
  const env = area.light.env, target = makeEnv();
  let first = true;
  return (dt, t, cam) => {
    const { x, z } = cam.position;
    mixEnv(target, BASE, FOREST, F.mask('forest', x, z));
    mixEnv(target, target, AUTUMN, F.mask('autumn', x, z));
    mixEnv(env, env, target, first ? 1 : Math.min(1, dt * 1.5)); first = false;
  };
}
