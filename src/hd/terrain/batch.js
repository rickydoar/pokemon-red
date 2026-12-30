import * as THREE from 'three';
import { ctx } from '../shared.js';

// Draws every chunk of one terrain material in a single multi-draw call. The chunk meshes stay
// in the group as stand-ins: their `visible` flag and geometry still decide what is drawn.

let blank;
function blankTextures() {
  if (!blank) {
    const m = new THREE.DataTexture(new Float32Array(new THREE.Matrix4().elements), 4, 1, THREE.RGBAFormat, THREE.FloatType);
    const id = new THREE.DataTexture(new Uint32Array(1), 1, 1, THREE.RedIntegerFormat, THREE.UnsignedIntType);
    m.needsUpdate = id.needsUpdate = true;
    blank = { m, id };
  }
  return blank;
}

const patched = new WeakSet();
// Chunks are already in the group's space, so the shader needs none of the batching transforms.
function plainShader(mat) {
  if (patched.has(mat)) return;
  patched.add(mat);
  const prev = mat.onBeforeCompile;
  mat.onBeforeCompile = function (s, r) {
    prev.call(this, s, r);
    s.vertexShader = '#undef USE_BATCHING\n' + s.vertexShader;
  };
  mat.needsUpdate = true;
}

const _fr = new THREE.Frustum(), _pm = new THREE.Matrix4(), _v = new THREE.Vector4(), _I = new THREE.Matrix4();
const byDepth = (a, b) => a.z - b.z;

/**
 * pos, nor: shared vertex arrays. capacity: indices the shared buffer holds.
 * Add parts as { mesh, box, sphere, base, key, source() }; `key` names the index list in use
 * and source() returns it, relative to vertex `base`.
 */
export function createBatch(group, material, pos, nor, capacity) {
  // Without multi-draw the visible chunks are packed into one range of a plain mesh.
  const packed = !!ctx.renderer?.extensions && !ctx.renderer.extensions.has('WEBGL_multi_draw');
  if (!packed) plainShader(material);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  let index = new THREE.BufferAttribute(new Uint32Array(capacity), 1);
  geo.setIndex(index);
  geo.boundingBox = new THREE.Box3(); geo.boundingSphere = new THREE.Sphere();

  const mesh = new THREE.Mesh(geo, material), T = blankTextures();
  // the fields WebGLRenderer reads from a BatchedMesh
  if (!packed) Object.assign(mesh, { isBatchedMesh: true, _matricesTexture: T.m, _indirectTexture: T.id, _colorsTexture: null, _multiDrawStarts: new Int32Array(1), _multiDrawCounts: new Int32Array(1), _multiDrawCount: 0 });
  mesh.receiveShadow = true; mesh.matrixAutoUpdate = false; mesh.frustumCulled = false;
  mesh.raycast = () => {};
  // Callers that toggle every child of the group reach the stand-ins; this mesh follows them.
  Object.defineProperty(mesh, 'visible', { get: () => true, set: () => {}, configurable: true });

  const parts = [], live = [];
  let used = 0;

  const api = {
    mesh, parts,
    add(p) {
      p.slots = []; p.slot = null; p.z = 0;
      parts.push(p);
      geo.boundingBox.union(p.box); geo.boundingBox.getBoundingSphere(geo.boundingSphere);
      if (!packed && mesh._multiDrawStarts.length < parts.length) { mesh._multiDrawStarts = new Int32Array(parts.length * 2); mesh._multiDrawCounts = new Int32Array(parts.length * 2); }
      p.mesh.layers.mask = 0;
      return p;
    },
    /** Copies a chunk's index list into the shared buffer. Returns false when it is full. */
    store(p, key, src) {
      if (used + src.length > index.count) return false;
      const dst = index.array, base = p.base;
      for (let i = 0; i < src.length; i++) dst[used + i] = src[i] + base;
      p.slots[key] = [used, src.length];
      index.addUpdateRange(used, src.length); index.needsUpdate = true;
      used += src.length;
      return true;
    },
    /** Empties the shared buffer, growing it when `need` exceeds its size. */
    reset(need) {
      for (const p of parts) p.slots.length = 0;
      used = 0;
      if (need > index.count) { index = new THREE.BufferAttribute(new Uint32Array(Math.ceil(need * 1.5)), 1); geo.setIndex(index); }
      index.clearUpdateRanges(); index.needsUpdate = true;
    },
  };

  const fill = (p) => p.slots[p.key] || (api.store(p, p.key, p.source()) ? p.slots[p.key] : null);

  // fallback: one packed list for the view and one for the mirror pass
  const lists = [{ at: 0, n: 0, sig: [] }, { at: 0, n: 0, sig: [] }];
  function pack(camera) {
    const L = lists[camera.userData.waterReflection ? 1 : 0], sig = L.sig;
    let same = sig.length === live.length * 2, need = 0;
    for (let i = 0; i < live.length; i++) {
      const p = live[i]; need += p.source().length;
      if (same && (sig[i * 2] !== p || sig[i * 2 + 1] !== p.key)) same = false;
    }
    if (!same) {
      const half = Math.max(need, lists[0].n, lists[1].n);
      if (half * 2 > index.count) {
        index = new THREE.BufferAttribute(new Uint32Array(half * 3), 1); geo.setIndex(index);
        for (const o of lists) { o.n = 0; o.sig.length = 0; }
      }
      L.at = L === lists[0] ? 0 : index.count >> 1; L.n = need; sig.length = 0;
      let o = L.at;
      for (const p of live) {
        const src = p.source();
        for (let i = 0; i < src.length; i++) index.array[o++] = src[i] + p.base;
        sig.push(p, p.key);
      }
      if (need) { index.addUpdateRange(L.at, need); index.needsUpdate = true; }
    }
    geo.setDrawRange(L.at, L.n);
  }

  mesh.onBeforeRender = (r, scene, camera) => {
    _pm.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    if (!mesh.matrixWorld.equals(_I)) _pm.multiply(mesh.matrixWorld);
    _fr.setFromProjectionMatrix(_pm);
    live.length = 0;
    let full = false;
    for (let i = 0; i < parts.length; i++) {
      const p = parts[i], m = p.mesh;
      if (!m.visible || m.parent !== group || !_fr.intersectsBox(p.box)) continue;
      p.z = _v.set(p.sphere.center.x, p.sphere.center.y, p.sphere.center.z, 1).applyMatrix4(_pm).z;
      live.push(p);
      if (!packed && !full && !(p.slot = fill(p))) full = true;
    }
    if (full) {
      let need = 0; for (const p of live) need += p.source().length;
      api.reset(need);
      for (const p of live) p.slot = fill(p);
    }
    if (packed) return pack(camera);
    live.sort(byDepth);
    const S = mesh._multiDrawStarts, C = mesh._multiDrawCounts;
    for (let i = 0; i < live.length; i++) { const s = live[i].slot; S[i] = s[0] * 4; C[i] = s[1]; }
    mesh._multiDrawCount = live.length;
  };
  group.add(mesh);
  return api;
}

/** Batches the plain chunk meshes of a group the first time it is drawn, after any stitching. */
export function batchLater(group) {
  let done = false;
  group.updateMatrixWorld = function (force) {
    if (!done) {
      let s = group; while (s.parent) s = s.parent;
      if (s.isScene) { done = true; batchNow(group); }
    }
    THREE.Object3D.prototype.updateMatrixWorld.call(this, force);
  };
}

function batchNow(group) {
  const list = group.children.filter((m) => m.isMesh && m.geometry.index);
  if (list.length < 3 || list.some((m) => m.material !== list[0].material)) return;
  let nv = 0, ni = 0;
  for (const m of list) { nv += m.geometry.attributes.position.count; ni += m.geometry.index.count; }
  const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3);
  const B = createBatch(group, list[0].material, pos, nor, ni);
  B.mesh.receiveShadow = list[0].receiveShadow;
  let v = 0;
  for (const m of list) {
    const g = m.geometry, P = g.attributes.position, N = g.attributes.normal, src = g.index.array;
    pos.set(P.array, v * 3); nor.set(N.array, v * 3);
    // the stand-ins share the batch's copy
    P.array = pos.subarray(v * 3, v * 3 + P.count * 3); N.array = nor.subarray(v * 3, v * 3 + N.count * 3);
    const p = B.add({ mesh: m, box: g.boundingBox, sphere: g.boundingSphere, base: v, key: 0, source: () => src });
    if (B.mesh.isBatchedMesh) B.store(p, 0, src);
    v += P.count;
  }
  B.mesh.geometry.index.clearUpdateRanges();
}
