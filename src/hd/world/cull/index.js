import * as THREE from 'three';
import { QUALITY, U } from '../../shared.js';
import { parts, coarsen } from './simplify.js';

// Frame budget for the dressed overworld. Works on whatever the region builders produced:
//  - static meshes switch to coarser index lists with distance
//  - shadow casters whose shadow cannot reach the view are skipped, and the rest cast a coarser shape
//  - the water mirror pass draws coarser shapes and leaves out small and distant things
// Visibility set by the regions themselves is respected: this only narrows it through layers.

const QK = Math.min(1.2, 0.6 + 0.4 * QUALITY.k);
const MID = { min: 0.45, cell: 0.3 }, FAR = { min: 1.1, cell: 0.7 }, SHADE = { min: 0.35, cell: 0.4, leaves: false, faces: false };

const tris = (g) => (g.index ? g.index.count : g.attributes.position.count) / 3;

/** Packs several index lists into one geometry; ranges select between them. */
function pack(g, lists) {
  let n = 0; for (const l of lists) n += l.length;
  const all = new g.index.array.constructor(n), ranges = []; let o = 0;
  for (const l of lists) { all.set(l, o); ranges.push([o, l.length]); o += l.length; }
  const c = new THREE.BufferGeometry();
  for (const k in g.attributes) c.setAttribute(k, g.attributes[k]);
  c.setIndex(new THREE.BufferAttribute(all, 1));
  c.boundingSphere = g.boundingSphere; c.boundingBox = g.boundingBox;
  return { c, ranges };
}

export function createCulling(area) {
  const scene = area.scene, items = [], pending = [];
  const sun = area.light?.sun, shadowFar = sun?.shadow?.camera.far || 140;
  const nearCam = sun?.shadow?.getCamera?.(0);

  /**
   * root: a subtree of scenery. o.lod: build coarser levels. o.far: draw distance for low scenery.
   * o.near: distance at which the middle level takes over.
   */
  function add(root, o = {}) {
    root.updateMatrixWorld(true);
    root.traverse((m) => {
      if (!m.isMesh || m.isSkinnedMesh || Array.isArray(m.material) || !m.geometry?.attributes.position) return;
      const g = m.geometry, mat = m.material;
      if (!m.frustumCulled || g.isInstancedBufferGeometry || m.userData.keep) return;
      if (!g.boundingBox) g.computeBoundingBox();
      if (!g.boundingSphere) g.computeBoundingSphere();
      const box = m.isInstancedMesh ? null : g.boundingBox.clone().applyMatrix4(m.matrixWorld);
      if (!box || box.isEmpty()) return;
      const size = box.getSize(new THREE.Vector3()), h = size.y, span = Math.max(size.x, size.z);
      const fixed = !m.matrixAutoUpdate && m.matrixWorld.equals(IDENT);
      const it = { m, box, h, span, fixed, mask: m.layers.mask, cast: m.castShadow, lvl: 0, ranges: null, o,
        fx: mat.transparent, far: o.far ? (h > 14 ? Math.max(o.far, 420) : h > 7 ? o.far * 1.3 : o.far) * QK : 0,
        refl: !m.userData.noReflect && h > (o.reflMin ?? 1.2) };
      if (o.lod && fixed && g.index && g.attributes.normal && !mat.transparent && !m.customDepthMaterial && tris(g) > 1500 && !g.attributes.aQ && !g.attributes.aL && !g.groups.length) pending.push(it);
      items.push(it);
    });
  }

  function prepare(it) {
    const g = it.m.geometry, known = it.m.userData.lod;
    const hi = known ? known.hi : g, A = parts(hi);
    const mid = known ? known.lo.index.array : coarsen(A, MID).index.array;
    const far = coarsen(A, FAR).index.array;
    const shade = it.cast ? coarsen(A, SHADE).index.array : far;
    const full = hi.index.array;
    const pick = (l, ref) => (l.length && l.length < ref.length * 0.85 ? l : ref);
    const L1 = pick(mid, full), L2 = pick(far, L1), L3 = pick(shade, L1);
    const { c, ranges } = pack(hi, [full, L1, L2, L3]);
    it.ranges = ranges; it.m.geometry = c; c.setDrawRange(...ranges[it.lvl]);
    const m = it.m;
    m.onBeforeShadow = (r, o, cam, sc) => { const q = ranges[sc === nearCam && it.lvl === 0 && it.d < 12 ? 0 : 3]; c.setDrawRange(q[0], q[1]); };
    m.onAfterShadow = () => { const q = ranges[it.lvl]; c.setDrawRange(q[0], q[1]); };
    m.onBeforeRender = (r, s, cam) => { if (cam.userData.waterReflection) { const q = ranges[it.lvl ? 2 : 1]; c.setDrawRange(q[0], q[1]); } };
    m.onAfterRender = (r, s, cam) => { if (cam.userData.waterReflection) { const q = ranges[it.lvl]; c.setDrawRange(q[0], q[1]); } };
  }

  const fr = new THREE.Frustum(), pm = new THREE.Matrix4(), cam = new THREE.Vector3(), swept = new THREE.Box3(), off = new THREE.Vector3();
  const hidden = [];

  function update(camera) {
    camera.updateMatrixWorld();
    cam.setFromMatrixPosition(camera.matrixWorld);
    fr.setFromProjectionMatrix(pm.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    // build coarser levels a few at a time, nearest first
    if (pending.length) {
      for (const it of pending) it.d = it.box.distanceToPoint(cam);
      pending.sort((a, b) => b.d - a.d);
      let budget = 60000;
      while (pending.length && budget > 0) { const it = pending.pop(); budget -= tris(it.m.geometry); prepare(it); }
    }
    const sd = U.uSunDir.value, sy = Math.max(sd.y, 0.2);
    const zoom = Math.min(1.3, Math.max(0.5, (camera.fov || 55) / 55));
    for (const it of items) {
      const m = it.m;
      if (!it.fixed) {
        if (!m.visible) continue;
        m.updateWorldMatrix(true, false); it.box.copy(m.geometry.boundingBox).applyMatrix4(m.matrixWorld);
      }
      const d = (it.d = it.box.distanceToPoint(cam) * zoom);
      const show = !it.far || d < it.far;
      m.layers.mask = show ? it.mask : 0;
      if (!show) continue;
      if (it.ranges) {
        const near = (it.o.near ?? 45) * QK, k = it.lvl ? 0.92 : 1.05;
        const l = d > near * 2.6 * (it.lvl > 1 ? 0.92 : 1.05) ? 2 : d > near * k ? 1 : 0;
        if (l !== it.lvl) { it.lvl = l; const q = it.ranges[l]; m.geometry.setDrawRange(q[0], q[1]); }
      }
      if (it.cast) {
        let on = d < (it.h < 2.5 ? 60 : shadowFar) * (it.h < 2.5 ? QK : 1);
        if (on) {
          const len = (it.h + 3) / sy;
          off.set(-sd.x * len, -sd.y * len, -sd.z * len);
          swept.copy(it.box).expandByScalar(1.5);
          swept.min.x += Math.min(0, off.x); swept.max.x += Math.max(0, off.x);
          swept.min.z += Math.min(0, off.z); swept.max.z += Math.max(0, off.z);
          swept.min.y += off.y;
          on = fr.intersectsBox(swept);
        }
        m.castShadow = on;
      }
    }
  }

  // Hooks for the mirror pass, registered on the scene.
  scene.userData.mirror = {
    begin(pos) {
      for (const it of items) {
        const m = it.m; if (!m.visible || !m.layers.mask) continue;
        const d = it.box.distanceToPoint(pos);
        if (!it.refl || (it.fx && d > 60) || d > (it.h > 10 ? 260 : 110)) { m.layers.mask = 0; hidden.push(it); }
      }
      for (const f of mirrors) f(true, pos);
    },
    end() { for (const it of hidden) it.m.layers.mask = it.mask; hidden.length = 0; for (const f of mirrors) f(false); },
  };
  const mirrors = [];

  const prev = scene.onBeforeRender;
  scene.onBeforeRender = function (r, sc, camera, ...rest) {
    if (camera?.isPerspectiveCamera && !camera.userData.waterReflection && !sc.overrideMaterial) update(camera);
    prev.call(this, r, sc, camera, ...rest);
  };
  return { add, update, onMirror: (f) => mirrors.push(f), items, flush() { while (pending.length) prepare(pending.pop()); } };
}
const IDENT = new THREE.Matrix4();
