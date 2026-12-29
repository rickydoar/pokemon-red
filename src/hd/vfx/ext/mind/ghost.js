import * as THREE from 'three';
import { shader } from '../../../shared.js';
import { PREMUL, COMMON } from '../../mats.js';
import { driver } from './core.js';

const VS = /* glsl */`
#include <common>
#include <skinning_pars_vertex>
varying vec3 vN; varying vec3 vW;
void main(){
  #include <beginnormal_vertex>
  #include <skinbase_vertex>
  #include <skinnormal_vertex>
  #include <begin_vertex>
  #include <skinning_vertex>
  vec4 w = modelMatrix*vec4(transformed,1.);
  vW = w.xyz; vN = mat3(modelMatrix)*objectNormal;
  gl_Position = projectionMatrix*viewMatrix*w;
}`;
const FS = COMMON + /* glsl */`
varying vec3 vN; varying vec3 vW; uniform vec3 uC1; uniform vec3 uC2; uniform float uOp;
void main(){
  vec3 V = snorm(cameraPosition-vW); float fr = 1.-abs(dot(snorm(vN),V));
  float rim = smoothstep(.45,.7,fr);
  float scan = .85+.15*sin(vW.y*40.);
  vec3 c = mix(uC1, uC2, rim);
  gl_FragColor = outc(c*scan, (.45+rim*.45)*uOp, c*(.2+rim*.7)*uOp);
}`;

const pool = [];
const getMat = () => pool.pop() || shader({ ...PREMUL, depthWrite: true, side: THREE.FrontSide, vertexShader: VS, fragmentShader: FS,
  uniforms: { uC1: { value: new THREE.Color() }, uC2: { value: new THREE.Color() }, uOp: { value: 1 }, uTex: { value: null } } });

/**
 * Translucent afterimage of a creature. Shares geometry (and the live skeleton), so it mirrors the pose.
 * Returns a driver with .obj (Group placed like the creature) and .op.
 */
export function ghost(S, c, pal, life, fn) {
  const mat = getMat(); mat.uniforms.uC1.value.set(pal[1]); mat.uniforms.uC2.value.set(pal[2]); mat.uniforms.uOp.value = 0;
  const root = new THREE.Group(), inner = new THREE.Group(); root.add(inner);
  const src = c.obj; src.updateMatrixWorld(true);
  root.position.copy(src.position); root.quaternion.copy(src.quaternion); root.scale.copy(src.scale);
  const inv = new THREE.Matrix4().copy(src.matrixWorld).invert();
  let count = 0;
  src.traverseVisible((m) => {
    if (!m.isMesh || m.isInstancedMesh || count > 60) return;
    const sm = Array.isArray(m.material) ? m.material[0] : m.material;
    if (!sm || sm.side === THREE.BackSide || sm.transparent || sm.visible === false || !m.geometry?.attributes.normal) return;
    let g;
    if (m.isSkinnedMesh) {
      g = new THREE.SkinnedMesh(m.geometry, mat); g.bind(m.skeleton, m.bindMatrix);
      // Undo the live mesh's world transform so the shared pose lands wherever the ghost stands.
      g.updateMatrixWorld = function (force) { THREE.Object3D.prototype.updateMatrixWorld.call(this, force); this.bindMatrixInverse.copy(m.matrixWorld).invert(); };
      g.updateMatrixWorld();
    }
    else g = new THREE.Mesh(m.geometry, mat);
    g.matrixAutoUpdate = false; g.matrix.multiplyMatrices(inv, m.matrixWorld);
    g.frustumCulled = false; g.renderOrder = 8; inner.add(g); count++;
  });
  const f = driver(S, root, life, null, () => pool.push(mat));
  f.obj = root; f.op = 1; f.count = count;
  f.fn = (f, k, dt) => { fn?.(f, k, dt); mat.uniforms.uOp.value = Math.max(0, f.op); root.visible = f.op > 0.01; };
  f.fn(f, 0, 0);
  return f;
}
