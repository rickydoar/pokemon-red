import * as THREE from 'three';
import { defMat, fx } from './mats.js';

// Full-screen pass that reworks the frame drawn so far. The scene target is resolved into a private
// copy just before the pass draws, so everything ordered after it stays untouched.
// Shaders read tGrab and uGrab: (1/width, 1/height, aspect, 1 when the copy is usable).

const VS = /* glsl */`void main(){ vUv=uv; vO=position; vN=vec3(0.,0.,1.); vW=vec3(0.); gl_Position=vec4(position.xy,0.,1.); }`;
const HEAD = /* glsl */`
uniform sampler2D tGrab; uniform vec4 uGrab;
vec3 grab(vec2 uv){ return clamp(texture2D(tGrab, clamp(uv, .001, .999)).rgb, 0., 16.); }
float lum(vec3 c){ return dot(c, vec3(.2126,.7152,.0722)); }
`;

export function defGrab(kind, fs) {
  defMat(kind, VS, HEAD + fs, { depthTest: false }, () => ({ tGrab: { value: null }, uGrab: { value: new THREE.Vector4() } }));
}

let copy = null, owner = null, broken = false, checked = false;

function grabFrame(r, cam, f, S) {
  const u = f.u.uGrab.value, rt = r.getRenderTarget();
  u.w = 0;
  if (broken || !rt?.isWebGLRenderTarget || cam !== S.cam || rt.textures?.length > 1) return;
  try {
    const gl = r.getContext(), sp = r.properties.get(rt);
    const src = sp.__webglMultisampledFramebuffer || sp.__webglFramebuffer;
    if (!src || Array.isArray(src) || !gl.blitFramebuffer) return;
    const w = rt.width, h = rt.height, type = rt.texture.type;
    if (!copy || owner !== r || copy.width !== w || copy.height !== h || copy.texture.type !== type) {
      copy?.dispose(); owner = r; checked = false;
      copy = new THREE.WebGLRenderTarget(w, h, { type, format: rt.texture.format, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
      r.initRenderTarget(copy);
    }
    const dst = r.properties.get(copy).__webglFramebuffer;
    if (!dst) return;
    if (!checked) for (let i = 0; i < 8 && gl.getError() !== gl.NO_ERROR; i++);
    r.state.bindFramebuffer(gl.READ_FRAMEBUFFER, src);
    r.state.bindFramebuffer(gl.DRAW_FRAMEBUFFER, dst);
    gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT, gl.NEAREST);
    r.state.bindFramebuffer(gl.FRAMEBUFFER, src);
    if (!checked) { checked = true; if (gl.getError() !== gl.NO_ERROR) { broken = true; return; } }
    f.u.tGrab.value = copy.texture;
    u.set(1 / w, 1 / h, w / h, 1);
  } catch (e) { broken = true; }
}

/** Spawn a pass defined with defGrab. */
export function grabFx(S, kind, o = {}) {
  const f = fx(S, kind, null, { ...o, depthTest: false });
  f.u.uGrab.value.set(0, 0, S.cam.aspect || 1.78, 0);
  f.mesh.onBeforeRender = (r, scene, cam) => { grabFrame(r, cam, f, S); f.mat.uniformsNeedUpdate = true; };
  const kill = f.kill.bind(f);
  f.kill = () => { if (f.dead) return; f.u.tGrab.value = null; copy?.dispose(); copy = null; kill(); };
  return f;
}
