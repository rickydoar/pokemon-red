import * as THREE from 'three';
import { U, QUALITY } from '../shared.js';
import { KNOBS } from '../gfx/knobs.js';

// Half resolution planar reflection rendered from a mirrored camera.

let busy = false, replaying = false;
export const reflecting = () => busy;
/** Multiplier on how far reflections draw scenery. */
export const mirrorReach = () => (KNOBS.refl === 'low' ? 0.6 : 1);

/** `built` false makes a reflection that stays off until the live setting asks for one. */
export function createReflection(waterY, visible, built = true) {
  const rt = new THREE.WebGLRenderTarget(256, 256, { type: THREE.HalfFloatType, depthBuffer: true, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter });
  rt.mirror = true; // redrawn every frame, so it may be freed while unused
  const cam = new THREE.PerspectiveCamera();
  cam.userData.waterReflection = true;
  const uniforms = { uRefl: { value: rt.texture }, uReflMat: { value: new THREE.Matrix4() }, uReflOn: { value: 0 } };
  const pos = new THREE.Vector3(), fwd = new THREE.Vector3(), up = new THREE.Vector3(), tgt = new THREE.Vector3();
  const plane = new THREE.Plane(), clip = new THREE.Vector4(), q = new THREE.Vector4(), size = new THREE.Vector2();
  const frustum = new THREE.Frustum(), vp = new THREE.Matrix4();
  const bias = new THREE.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
  const hidden = [], sph = new THREE.Sphere();
  let skip = [], scanAge = 0, broken = false, fresh = false;

  // Dense ground cover and effects add cost and little to a reflection.
  function scan(scene) {
    skip = [];
    const walk = (o) => {
      for (const c of o.children) {
        if (c.userData.noReflect || c.userData.reflect === false || c.isPoints || (c.name && /grass|flower|mote|particle|ambient|vfx/i.test(c.name))) skip.push(c);
        else if (c.children.length && !c.isBone) walk(c);
      }
    };
    walk(scene);
  }

  // Cheap reflections leave out scenery whose mirrored image is small, and distant characters.
  function thin(o) {
    const ch = o.children;
    for (let i = 0; i < ch.length; i++) {
      const c = ch[i];
      if (!c.visible || !c.layers.mask) continue;
      if (c.isSkinnedMesh) {
        const e = c.matrixWorld.elements;
        if (Math.hypot(e[12] - pos.x, e[14] - pos.z) > 25) { c.visible = false; hidden.push(c); continue; }
      } else if (c.isMesh && c.frustumCulled && !c.isBatchedMesh) {
        const b = c.isInstancedMesh ? c.boundingSphere : c.geometry.boundingSphere;
        if (b) {
          sph.copy(b).applyMatrix4(c.matrixWorld);
          const d = sph.center.distanceTo(pos) - sph.radius;
          if (d > 30 && (d > 200 || d > sph.radius * 8)) { c.visible = false; hidden.push(c); continue; }
        }
      }
      if (c.children.length && !c.isBone && !c.isSkinnedMesh) thin(c);
    }
  }

  function render(renderer, scene, camera, self) {
    if (busy) return false;
    uniforms.uReflOn.value = 0;
    if (api.share) api.share.uReflOn.value = 0;
    const mode = KNOBS.refl, low = mode === 'low';
    if (mode === 'off' || (!built && !mode) || api.follower) return false;
    if (broken || !api.enabled || !camera?.isPerspectiveCamera || scene.overrideMaterial || renderer.xr?.isPresenting) return false;
    if (renderer.capabilities.reversedDepthBuffer) return false;
    pos.setFromMatrixPosition(camera.matrixWorld);
    if (pos.y < waterY + 0.05) return false;
    frustum.setFromProjectionMatrix(vp.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    if (!visible(frustum, pos)) return false;

    const prev = renderer.getRenderTarget();
    if (prev) size.set(prev.width, prev.height); else renderer.getDrawingBufferSize(size);
    const sharp = mode ? mode === 'ultra' : QUALITY.k > 1;
    const sc = low ? 0.25 : sharp ? 0.6 : 0.4, cap = low ? 512 : sharp ? 1280 : 1024;
    const w = Math.max(64, Math.min(cap, Math.round(size.x * sc))), h = Math.max(64, Math.min(cap, Math.round(size.y * sc)));
    if (rt.width !== w || rt.height !== h) rt.setSize(w, h);

    cam.position.set(pos.x, 2 * waterY - pos.y, pos.z);
    fwd.set(0, 0, -1).transformDirection(camera.matrixWorld); fwd.y = -fwd.y;
    up.set(0, 1, 0).transformDirection(camera.matrixWorld); up.y = -up.y;
    cam.up.copy(up); cam.lookAt(tgt.copy(cam.position).add(fwd));
    cam.near = camera.near; cam.far = camera.far; cam.fov = camera.fov; cam.aspect = camera.aspect; cam.layers.mask = camera.layers.mask;
    cam.updateMatrixWorld();
    const e = cam.projectionMatrix.copy(camera.projectionMatrix).elements;
    e[8] *= -1; e[12] *= -1;
    uniforms.uReflMat.value.copy(bias).multiply(cam.projectionMatrix).multiply(cam.matrixWorldInverse);

    // oblique near plane at the water surface
    plane.normal.set(0, 1, 0); plane.constant = -(waterY - 0.08);
    plane.applyMatrix4(cam.matrixWorldInverse);
    clip.set(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant);
    q.set((Math.sign(clip.x) + e[8]) / e[0], (Math.sign(clip.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]);
    clip.multiplyScalar(2 / clip.dot(q));
    e[2] = clip.x; e[6] = clip.y; e[10] = clip.z + 1 - 0.002; e[14] = clip.w;
    cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();

    if (scanAge-- <= 0) { scan(scene); scanAge = 120; }
    const sh = renderer.shadowMap.autoUpdate, shN = renderer.shadowMap.needsUpdate, xr = renderer.xr.enabled, cut = U.uCut.value.w, auto = renderer.autoClear, mw = scene.matrixWorldAutoUpdate;
    busy = true; self.visible = false;
    for (const o of skip) if (o.visible) { o.visible = false; hidden.push(o); }
    const gate = scene.userData.mirror;
    gate?.begin(pos);
    if (low && gate) thin(scene);
    try {
      // called from the outer render's hook, the scene's matrices are already current
      if (fresh) scene.matrixWorldAutoUpdate = false;
      renderer.xr.enabled = false; renderer.shadowMap.autoUpdate = false; renderer.shadowMap.needsUpdate = false; U.uCut.value.w = 0;
      renderer.autoClear = true;
      renderer.setRenderTarget(rt);
      renderer.state.buffers.depth.setMask(true);
      renderer.render(scene, cam);
      uniforms.uReflOn.value = 1;
      if (api.share) { api.share.uRefl.value = rt.texture; api.share.uReflMat.value = uniforms.uReflMat.value; api.share.uReflOn.value = 1; }
    } catch (err) {
      broken = true; console.warn('water reflection disabled:', err);
    } finally {
      scene.matrixWorldAutoUpdate = mw;
      renderer.xr.enabled = xr; renderer.shadowMap.autoUpdate = sh; renderer.shadowMap.needsUpdate = shN; U.uCut.value.w = cut; renderer.autoClear = auto;
      renderer.setRenderTarget(prev);
      if (camera.viewport !== undefined) renderer.state.viewport(camera.viewport);
      gate?.end();
      for (const o of hidden) o.visible = true; hidden.length = 0;
      self.visible = true; busy = false;
    }
    return true;
  }

  // The mirror pass runs before the main pass builds its render lists, so culling hooks that
  // other systems attach to the scene end up prepared for the main camera.
  let hooked = null;
  function attach(self) {
    let s = self; while (s.parent) s = s.parent;
    if (!s.isScene || s === hooked) return;
    hooked = s;
    const prev = s.onBeforeRender;
    s.onBeforeRender = function (r, sc, camera, ...rest) {
      if (!busy && !replaying && hooked === s) {
        let shown = true, o = self;
        for (; o.parent; o = o.parent) if (!o.visible) shown = false;
        fresh = true;
        let drew;
        try { drew = o === s && shown && render(r, s, camera, self); } finally { fresh = false; }
        if (drew) {
          replaying = true;
          try { s.onBeforeRender.call(this, r, sc, camera, ...rest); } finally { replaying = false; }
          return;
        }
        if (o !== s || !shown) uniforms.uReflOn.value = 0;
      }
      prev.call(this, r, sc, camera, ...rest);
    };
  }
  const api = { enabled: true, uniforms, render, attach, share: null, follower: false, dispose: () => { hooked = null; rt.dispose(); } };
  if (!built) {
    // Until the live setting turns it on, switching it does nothing, as when there was none.
    let on = true;
    Object.defineProperty(api, 'enabled', { enumerable: true, get: () => on, set: (v) => { if (KNOBS.refl && KNOBS.refl !== 'off') on = v; } });
  }
  return api;
}
