import * as THREE from 'three';
import { U, QUALITY } from '../shared.js';

// Half resolution planar reflection rendered from a mirrored camera.

let busy = false, replaying = false;
export const reflecting = () => busy;

export function createReflection(waterY, visible) {
  const rt = new THREE.WebGLRenderTarget(256, 256, { type: THREE.HalfFloatType, depthBuffer: true, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter });
  const cam = new THREE.PerspectiveCamera();
  cam.userData.waterReflection = true;
  const uniforms = { uRefl: { value: rt.texture }, uReflMat: { value: new THREE.Matrix4() }, uReflOn: { value: 0 } };
  const pos = new THREE.Vector3(), fwd = new THREE.Vector3(), up = new THREE.Vector3(), tgt = new THREE.Vector3();
  const plane = new THREE.Plane(), clip = new THREE.Vector4(), q = new THREE.Vector4(), size = new THREE.Vector2();
  const frustum = new THREE.Frustum(), vp = new THREE.Matrix4();
  const bias = new THREE.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
  const hidden = [];
  let skip = [], scanAge = 0, broken = false;
  const scale = QUALITY.k > 1 ? 0.6 : 0.4;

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

  function render(renderer, scene, camera, self) {
    if (busy) return false;
    uniforms.uReflOn.value = 0;
    if (api.share) api.share.uReflOn.value = 0;
    if (broken || !api.enabled || !camera?.isPerspectiveCamera || scene.overrideMaterial || renderer.xr?.isPresenting) return false;
    if (renderer.capabilities.reversedDepthBuffer) return false;
    pos.setFromMatrixPosition(camera.matrixWorld);
    if (pos.y < waterY + 0.05) return false;
    frustum.setFromProjectionMatrix(vp.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    if (!visible(frustum, pos)) return false;

    const prev = renderer.getRenderTarget();
    if (prev) size.set(prev.width, prev.height); else renderer.getDrawingBufferSize(size);
    const w = Math.max(64, Math.min(QUALITY.k > 1 ? 1280 : 1024, Math.round(size.x * scale))), h = Math.max(64, Math.min(QUALITY.k > 1 ? 1280 : 1024, Math.round(size.y * scale)));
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
    const sh = renderer.shadowMap.autoUpdate, shN = renderer.shadowMap.needsUpdate, xr = renderer.xr.enabled, cut = U.uCut.value.w, auto = renderer.autoClear;
    busy = true; self.visible = false;
    for (const o of skip) if (o.visible) { o.visible = false; hidden.push(o); }
    const gate = scene.userData.mirror;
    gate?.begin(pos);
    try {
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
        if (o === s && shown && render(r, s, camera, self)) {
          replaying = true;
          try { s.onBeforeRender.call(this, r, sc, camera, ...rest); } finally { replaying = false; }
          return;
        }
        if (o !== s || !shown) uniforms.uReflOn.value = 0;
      }
      prev.call(this, r, sc, camera, ...rest);
    };
  }
  const api = { enabled: true, uniforms, render, attach, share: null, dispose: () => { hooked = null; rt.dispose(); } };
  return api;
}
