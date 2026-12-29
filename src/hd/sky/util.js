import * as THREE from 'three';

let tri, cam;
export const FS_VERT = 'varying vec2 vUv; void main(){ vUv = position.xy*.5+.5; gl_Position = vec4(position.xy,0.,1.); }';

/** Draws a material over the whole current viewport of `target`. */
export function blit(renderer, material, target) {
  if (!tri) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
    tri = new THREE.Mesh(g); tri.frustumCulled = false;
    cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  }
  tri.material = material;
  renderer.setRenderTarget(target);
  renderer.render(tri, cam);
}

export function fsMat(fragmentShader, uniforms = {}, o = {}) {
  return new THREE.ShaderMaterial({ vertexShader: FS_VERT, fragmentShader: 'varying vec2 vUv;\n' + fragmentShader, uniforms, depthTest: false, depthWrite: false, ...o });
}

/** Runs fn with renderer state isolated, restoring it afterwards. */
export function isolated(renderer, fn) {
  const prev = renderer.getRenderTarget(), ac = renderer.autoClear, cc = renderer.getClearColor(new THREE.Color()), ca = renderer.getClearAlpha();
  const xr = renderer.xr.enabled; renderer.xr.enabled = false;
  renderer.autoClear = false; renderer.setClearColor(0x000000, 0);
  try { return fn(); } finally {
    renderer.setRenderTarget(prev); renderer.autoClear = ac; renderer.setClearColor(cc, ca); renderer.xr.enabled = xr;
  }
}
