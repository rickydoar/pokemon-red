import * as THREE from 'three';
import { SunLight } from 'three/addons/lights/SunLight.js';
import { LOOK, QUALITY, U } from './shared.js';
import { outdoorScenes } from './post/registry.js';

// Per-scene lighting. Every upgraded scene, indoors or out, is lit by one SunLight plus the
// ambient terms in U. The pipeline copies the scene's environment into U before drawing it.

const col = (v) => (Array.isArray(v) ? new THREE.Color().setRGB(v[0], v[1], v[2]) : new THREE.Color(v));
const COLORS = ['sunColor', 'ambSky', 'ambGround', 'zenith', 'horizon', 'fog', 'charFill', 'tint'];
const NUMS = ['sunPower', 'fogDensity', 'cloudShadow', 'wind', 'exposure', 'ao', 'bloom', 'shafts', 'vignette', 'grade'];

/**
 * Build an environment description. Colors are sRGB hex, or [r,g,b] in linear light.
 *  sunDir [x,y,z], sunColor, sunPower (2.7 = full daylight)
 *  ambSky, ambGround: ambient light (linear arrays recommended; default [.40,.47,.64] / [.34,.33,.32])
 *  zenith, horizon, fog, fogDensity, cloudShadow (0..1), wind (strength)
 *  charFill: extra ambient on characters only, for dark scenes
 *  exposure, ao, bloom, shafts: post multipliers. vignette: added. grade: 0..1 outdoor grade. tint.
 */
export function makeEnv(o = {}) {
  const e = {
    sunDir: (o.sunDir ? new THREE.Vector3(...(o.sunDir.toArray ? o.sunDir.toArray() : o.sunDir)) : LOOK.sunDir.clone()).normalize(),
    sunColor: col(o.sunColor ?? LOOK.sunColor), sunPower: o.sunPower ?? LOOK.sunPower,
    ambSky: col(o.ambSky ?? [0.4, 0.47, 0.64]), ambGround: col(o.ambGround ?? [0.34, 0.33, 0.32]),
    zenith: col(o.zenith ?? LOOK.skyZenith), horizon: col(o.horizon ?? LOOK.skyHorizon),
    fog: col(o.fog ?? LOOK.fog), fogDensity: o.fogDensity ?? LOOK.fogDensity,
    charFill: col(o.charFill ?? 0), tint: col(o.tint ?? 0xffffff),
    cloudShadow: o.cloudShadow ?? 0.35, wind: o.wind ?? 1,
    exposure: o.exposure ?? 1, ao: o.ao ?? 1, bloom: o.bloom ?? 1, shafts: o.shafts ?? 1, vignette: o.vignette ?? 0, grade: o.grade ?? 1,
  };
  return e;
}

/** out = mix(a, b, t). `out` may alias `a`. */
export function mixEnv(out, a, b, t) {
  for (const k of COLORS) out[k].lerpColors(a[k], b[k], t);
  for (const k of NUMS) out[k] = a[k] + (b[k] - a[k]) * t;
  out.sunDir.lerpVectors(a.sunDir, b.sunDir, t).normalize();
  return out;
}

const DEFAULT = makeEnv();

/** Attach an environment to a scene that already has a SunLight. */
export function bindEnv(scene, env, sun) {
  const reg = outdoorScenes.get(scene) || {};
  reg.env = env; reg.sun = sun; outdoorScenes.set(scene, reg);
  return env;
}
export const envOf = (scene) => outdoorScenes.get(scene)?.env;

/** Copy the scene's environment into the shared uniforms, its sun and its fog. */
export function applyEnv(scene) {
  const reg = outdoorScenes.get(scene), e = reg?.env || DEFAULT;
  U.uSunDir.value.copy(e.sunDir);
  U.uSunCol.value.copy(e.sunColor).multiplyScalar(e.sunPower / Math.PI);
  U.uAmbSky.value.copy(e.ambSky); U.uAmbGround.value.copy(e.ambGround);
  U.uSkyZenith.value.copy(e.zenith); U.uSkyHorizon.value.copy(e.horizon);
  U.uFogCol.value.copy(e.fog); U.uFogDensity.value = e.fogDensity;
  U.uCloudShadow.value = e.cloudShadow; U.uCharFill.value.copy(e.charFill); U.uWind.value.z = e.wind;
  if (!reg?.env) return;
  if (reg.sun) { reg.sun.color.copy(e.sunColor); reg.sun.intensity = e.sunPower; reg.sun.position.copy(e.sunDir); }
  if (scene.fog?.isFogExp2) { scene.fog.color.copy(e.fog); scene.fog.density = e.fogDensity; }
  if (reg.sync) reg.sync(e);
}

/**
 * Light an enclosed scene (room, cave, gym, stage) with the same shading model as outdoors.
 * opts: any makeEnv() field plus `background` (hex), `far` (shadow distance), `shadows` (bool).
 * Returns { sun, env }. Mutate `env` fields later to animate the lighting.
 * Add at most a few PointLights on top; keep their count constant.
 */
export function createIndoorLight(scene, o = {}) {
  const env = makeEnv({ sunDir: [0.45, 0.85, 0.4], sunColor: 0xfff0dc, sunPower: 1.8, ambSky: [0.62, 0.6, 0.66], ambGround: [0.46, 0.4, 0.38], fog: o.background ?? 0x141018, fogDensity: 0, cloudShadow: 0, wind: 0.15, shafts: 0, grade: 0.6, ...o });
  const sun = new SunLight(env.sunColor, env.sunPower); sun.position.copy(env.sunDir);
  sun.castShadow = o.shadows !== false;
  const sm = QUALITY.low ? 1024 : 2048; sun.shadow.mapSize.set(sm, sm); sun.shadow.camera.far = o.far ?? 60; sun.shadow.normalBias = 0.04;
  scene.add(sun);
  scene.background = new THREE.Color(o.background ?? 0x141018);
  if (env.fogDensity > 0 || o.fog !== undefined) scene.fog = new THREE.FogExp2(env.fog, env.fogDensity);
  bindEnv(scene, env, sun);
  return { sun, env };
}
