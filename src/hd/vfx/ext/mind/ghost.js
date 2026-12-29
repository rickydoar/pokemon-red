import * as THREE from 'three';
import { shader, QUALITY } from '../../../shared.js';
import { PREMUL, COMMON } from '../../mats.js';
import { driver, layer } from './core.js';

const VS = /* glsl */`
#include <common>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
varying vec3 vN; varying vec3 vW;
void main(){
  #include <beginnormal_vertex>
  #include <morphnormal_vertex>
  #include <skinbase_vertex>
  #include <skinnormal_vertex>
  #include <begin_vertex>
  #include <morphtarget_vertex>
  #include <skinning_vertex>
  vec4 w = modelMatrix*vec4(transformed,1.);
  vW = w.xyz; vN = mat3(modelMatrix)*objectNormal;
  gl_Position = projectionMatrix*viewMatrix*w;
}`;
const FS = COMMON + /* glsl */`
varying vec3 vN; varying vec3 vW; uniform vec3 uC1; uniform vec3 uC2; uniform float uOp;
void main(){
  vec3 V = snorm(cameraPosition-vW); vec3 N = snorm(vN);
  float fr = 1.-abs(dot(N,V));
  float rim = smoothstep(.4,.75,fr);
  float lit = smoothstep(-.2,.6,N.y);
  float scan = .9+.1*sin(vW.y*36.-uTime*20.);
  vec3 c = mix(uC1*(.8+.3*lit), uC2, rim);
  gl_FragColor = outc(c*scan, (.4+rim*.5)*uOp, c*(.15+rim*.7)*uOp);
}`;

const pool = [];
const getMat = () => pool.pop() || shader({ ...PREMUL, depthWrite: true, side: THREE.FrontSide, vertexShader: VS, fragmentShader: FS,
  uniforms: { uC1: { value: new THREE.Color() }, uC2: { value: new THREE.Color() }, uOp: { value: 1 }, uTex: { value: null } } });

const usable = (m) => {
  if (!m.isMesh || m.isInstancedMesh || !m.geometry?.attributes.normal || !m.geometry.attributes.position) return false;
  const sm = Array.isArray(m.material) ? m.material[0] : m.material;
  return !!sm && sm.side !== THREE.BackSide && !sm.transparent && sm.visible !== false && sm.colorWrite !== false;
};

/**
 * Captures a creature's silhouette once per move. Rigid parts are merged into one mesh;
 * skinned parts keep sharing the live skeleton.
 */
export function ghostSource(c) {
  const src = c.obj; src.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(src.matrixWorld).invert();
  const rigid = [], skinned = [];
  src.traverseVisible((m) => { if (usable(m)) (m.isSkinnedMesh ? skinned : rigid).push(m); });
  let merged = null;
  if (rigid.length) {
    let nv = 0, ni = 0;
    for (const m of rigid) { const g = m.geometry; nv += g.attributes.position.count; ni += g.index ? g.index.count : g.attributes.position.count; }
    const P = new Float32Array(nv * 3), N = new Float32Array(nv * 3), I = new Uint32Array(ni);
    const M4 = new THREE.Matrix4(), M3 = new THREE.Matrix3(), v = new THREE.Vector3();
    let ov = 0, oi = 0;
    for (const m of rigid) {
      const g = m.geometry, pa = g.attributes.position, na = g.attributes.normal;
      M4.multiplyMatrices(inv, m.matrixWorld); M3.getNormalMatrix(M4);
      for (let i = 0; i < pa.count; i++) {
        v.fromBufferAttribute(pa, i).applyMatrix4(M4).toArray(P, (ov + i) * 3);
        v.fromBufferAttribute(na, i).applyMatrix3(M3).normalize().toArray(N, (ov + i) * 3);
      }
      const flip = M4.determinant() < 0, cnt = g.index ? g.index.count : pa.count;
      for (let i = 0; i + 2 < cnt; i += 3) {
        const a = g.index ? g.index.getX(i) : i, b = g.index ? g.index.getX(i + 1) : i + 1, d = g.index ? g.index.getX(i + 2) : i + 2;
        I[oi++] = ov + a; I[oi++] = ov + (flip ? d : b); I[oi++] = ov + (flip ? b : d);
      }
      ov += pa.count;
    }
    merged = new THREE.BufferGeometry();
    merged.setAttribute('position', new THREE.BufferAttribute(P, 3)); merged.setAttribute('normal', new THREE.BufferAttribute(N, 3));
    merged.setIndex(new THREE.BufferAttribute(I.subarray(0, oi), 1));
  }
  const parts = skinned.map((m) => ({ m, local: new THREE.Matrix4().multiplyMatrices(inv, m.matrixWorld) }));
  const tris = parts.reduce((n, { m }) => n + (m.geometry.index || m.geometry.attributes.position).count / 3, merged ? merged.index.count / 3 : 0);
  let live = 0, done = false;
  const free = () => { if (done && !live && merged) { merged.dispose(); merged = null; } };
  return {
    heavy: tris > 40000, // detailed models keep fewer afterimages alive
    roomy: tris * 4 <= 300000 * QUALITY.k, // whether four at once fit the budget
    release() { done = true; free(); },
    // Spawn one afterimage. fn(f, k, dt) moves f.obj and sets f.op.
    spawn(S, pal, life, fn) {
      const mat = getMat(); mat.uniforms.uC1.value.set(pal[1]); mat.uniforms.uC2.value.set(pal[2]);
      const root = new THREE.Group();
      root.position.copy(src.position); root.quaternion.copy(src.quaternion); root.scale.copy(src.scale);
      const add = (g) => { g.frustumCulled = false; g.renderOrder = layer(8); root.add(g); };
      if (merged) add(new THREE.Mesh(merged, mat));
      for (const { m, local } of parts) {
        const g = new THREE.SkinnedMesh(m.geometry, mat); g.bind(m.skeleton, m.bindMatrix);
        if (m.morphTargetInfluences) g.morphTargetInfluences = m.morphTargetInfluences;
        g.matrixAutoUpdate = false; g.matrix.copy(local);
        // Undo the live mesh's transform so the shared pose lands wherever the ghost stands.
        g.updateMatrixWorld = function (force) { THREE.Object3D.prototype.updateMatrixWorld.call(this, force); this.bindMatrixInverse.copy(m.matrixWorld).invert(); };
        add(g);
      }
      live++;
      const f = driver(S, root, life, null, () => { pool.push(mat); live--; free(); });
      f.obj = root; f.op = 1;
      f.fn = (f, k, dt) => { fn?.(f, k, dt); mat.uniforms.uOp.value = Math.max(0, f.op); root.visible = f.op > 0.01; };
      f.fn(f, 0, 0);
      return f;
    },
  };
}

// Skinned and rigid samples for shader prewarming.
let warmGeo, warmSkel;
export function warmGhost(S) {
  if (!warmGeo) {
    warmGeo = new THREE.PlaneGeometry(1, 1);
    warmGeo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(new Array(16).fill(0), 4));
    warmGeo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(new Array(16).fill(0.25), 4));
    warmSkel = new THREE.Skeleton([new THREE.Bone()]);
  }
  const a = getMat(), b = getMat(), g = new THREE.Group(), sk = new THREE.SkinnedMesh(warmGeo, b);
  sk.bind(warmSkel); g.add(new THREE.Mesh(warmGeo, a), sk);
  driver(S, g, 1, null, () => pool.push(a, b));
}
