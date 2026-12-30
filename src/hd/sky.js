import * as THREE from 'three';
import { SunLight } from 'three/addons/lights/SunLight.js';
import { LOOK, QUALITY, ctx, shader } from './shared.js';
import { skyBake, makeDome } from './sky/dome.js';
import { makeAtmos, syncAtmos } from './sky/atmos.js';
import { buildHorizon } from './sky/horizon.js';
import { outdoorScenes } from './post/registry.js';
import { makeEnv, bindEnv } from './light.js';

const envCache = new WeakMap();
// Reflections for legacy PBR materials use the plain gradient, which keeps their exposure stable.
function envMap(renderer) {
  let t = envCache.get(renderer);
  if (t) return t;
  const es = new THREE.Scene();
  const m = new THREE.Mesh(new THREE.SphereGeometry(100, 32, 16), shader({ side: THREE.BackSide, depthWrite: false, vertexShader: 'varying vec3 vD; void main(){ vD=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying vec3 vD; void main(){ gl_FragColor=vec4(hdSky(normalize(vD)),1.); }' }));
  es.add(m);
  const pm = new THREE.PMREMGenerator(renderer); t = pm.fromScene(es, 0.02, 0.1, 500).texture; pm.dispose();
  m.geometry.dispose(); m.material.dispose();
  envCache.set(renderer, t);
  return t;
}

const atmosCache = new WeakMap();
export function atmosFor(scene) {
  let a = atmosCache.get(scene);
  if (!a) atmosCache.set(scene, (a = makeAtmos()));
  return a;
}

// Returns { sky, sun, dir, fog, env, update(dt, t, camera) }. `env` takes makeEnv() options.
export function createSky(scene, { far = 140, env: envOpts } = {}) {
  const atmos = atmosFor(scene);
  const sky = makeDome(skyBake(ctx.renderer), atmos);
  scene.environment = envMap(ctx.renderer);
  scene.environmentIntensity = 0.8; scene.add(sky);
  outdoorScenes.set(scene, { mist: () => atmos.uMist.value });
  const sun = new SunLight(LOOK.sunColor, LOOK.sunPower); sun.position.copy(LOOK.sunDir); sun.castShadow = true;
  const sm = QUALITY.low ? 1024 : 2048; sun.shadow.mapSize.set(sm, sm); sun.shadow.camera.far = far; sun.shadow.normalBias = 0.04; scene.add(sun);
  scene.fog = new THREE.FogExp2(LOOK.fog, LOOK.fogDensity);
  const env = bindEnv(scene, makeEnv(envOpts), sun);
  outdoorScenes.get(scene).sync = (e) => { atmos.uHazeCol.value.copy(e.fog); atmos.uMist.value = THREE.MathUtils.clamp((e.fogDensity - LOOK.fogDensity) / 0.011, 0, 1); syncAtmos(atmos, e); };
  return {
    sky, sun, env, dir: env.sunDir, fog: env.fogDensity,
    update(dt, t, cam) {
      if (cam) sky.position.copy(cam.position);
      const f = scene.fog;
      if (f && f.isFogExp2) { atmos.uHazeCol.value.copy(f.color); atmos.uMist.value = THREE.MathUtils.clamp((f.density - LOOK.fogDensity) / 0.011, 0, 1); }
    },
  };
}

// Distant layered scenery. openSouth leaves the +Z side open to the sea.
// Optional: autumn (0..1 tints distant woods), snow (0..1), apron (false drops the ground ring).
export function createHorizon(scene, { x = 0, z = 0, radius = 600, height = 220, openSouth = false, ...extra } = {}) {
  return buildHorizon(scene, atmosFor(scene), { x, z, radius, height, openSouth: !!openSouth, ...extra });
}
