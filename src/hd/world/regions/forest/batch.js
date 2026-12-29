import * as THREE from 'three';
import { clamp } from '../../../../core.js';
import { QUALITY, U } from '../../../shared.js';
import { Solid, Leaves } from './geo.js';

const QK = clamp(0.5 + 0.5 * QUALITY.k, 0.7, 1.25);
const hidden = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });

/** Spatial buckets of merged one-off geometry with a near and a far version. */
export function makeChunks(size = 32) {
  const map = new Map();
  const get = (x, z) => {
    const k = Math.floor(x / size) + ',' + Math.floor(z / size);
    let c = map.get(k);
    if (!c) map.set(k, (c = { S: new Solid(), L: new Leaves(), s: new Solid(), l: new Leaves(), P: new Solid(), F: new Leaves() }));
    return c;
  };
  function finish(M, root) {
    const list = [], nearD = 48 * QK, shadow = new Solid();
    const mk = (B, mat, name, o = {}) => {
      if (!B.n) return null;
      const m = new THREE.Mesh(B.build(o.pad || 0), mat);
      m.matrixAutoUpdate = false; m.castShadow = !!o.cast; m.receiveShadow = mat === M.solid || mat === M.small; m.name = 'forest-' + name;
      if (o.noReflect) m.userData.noReflect = true;
      root.add(m); return m;
    };
    for (const c of map.values()) {
      const near = [mk(c.S, M.solid, 'wood'), mk(c.L, M.leaf, 'leaves', { pad: 4 })].filter(Boolean);
      const far = [mk(c.s, M.solid, 'wood-far'), mk(c.l, M.leaf, 'leaves-far', { pad: 5 })].filter(Boolean);
      const small = [mk(c.P, M.small, 'floor', { noReflect: true }), mk(c.F, M.plant, 'plants', { pad: 1, noReflect: true })].filter(Boolean);
      const all = [...near, ...far, ...small]; if (!all.length) continue;
      if (c.s.n) shadow.stamp(c.s, 0, 0, 0);
      const sph = all[0].geometry.boundingSphere.clone();
      for (const m of all) sph.union(m.geometry.boundingSphere);
      list.push({ near, far, small, sph, isNear: false });
    }
    map.clear();
    // the coarse version of everything casts the shadows, in one draw
    if (shadow.n) { const m = new THREE.Mesh(shadow.build(), hidden); m.castShadow = true; m.matrixAutoUpdate = false; m.name = 'forest-shadow'; m.userData.noReflect = true; root.add(m); }
    return (cam) => {
      for (const c of list) {
        const d = Math.max(0, c.sph.center.distanceTo(cam) - c.sph.radius * 0.5);
        c.isNear = d < nearD * (c.isNear ? 1.08 : 1);
        for (const m of c.near) m.visible = c.isNear;
        for (const m of c.far) m.visible = !c.isNear && d < 240;
        for (const m of c.small) m.visible = d < 70 * QK;
      }
    };
  }
  return { get, finish };
}

/**
 * Instanced models with distance levels and frustum culling.
 * define(name, { lods: [{ S, L }], dist: [..], r, h, small, cast })
 */
export function makeInstances(M, root) {
  const kinds = new Map(), mtx = new THREE.Matrix4(), q = new THREE.Quaternion(), q2 = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), p = new THREE.Vector3(), s3 = new THREE.Vector3();
  const api = {
    define(name, o) { kinds.set(name, { name, ...o, items: [], dist: o.dist.map((d) => d * QK) }); },
    has: (name) => kinds.has(name),
    add(name, x, y, z, ry = 0, s = 1, o = {}) {
      const K = kinds.get(name);
      q.setFromAxisAngle(up, ry);
      if (o.n) q.premultiply(q2.setFromUnitVectors(up, o.n));
      if (o.q) q.copy(o.q);
      const sy = o.sy ?? s;
      mtx.compose(p.set(x, y, z), q, s3.set(s, sy, s));
      K.items.push({ m: Float32Array.from(mtx.elements), c: new THREE.Vector3(x, y + (K.h || 1) * sy * 0.5, z), r: Math.max(K.r || 1, (K.h || 1) * 0.6) * Math.max(s, sy) + 0.5, t: o.tint || [1, 1, 1], lod: -1 });
    },
    finish() {
      for (const K of kinds.values()) {
        const n = K.items.length; if (!n) continue;
        K.levels = K.lods.map((L, l) => {
          const out = [];
          const mk = (B, mat, pad, cast) => {
            if (!B || !B.n) return;
            const m = new THREE.InstancedMesh(B.build(pad), mat, n);
            m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
            if (B instanceof Leaves) m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage);
            m.count = 0; m.visible = false; m.frustumCulled = false; m.matrixAutoUpdate = false; m.castShadow = cast; m.receiveShadow = B instanceof Solid;
            m.name = 'forest-' + K.name; if (K.small || (K.h || 0) < 5 && K.h !== 0) m.userData.noReflect = true;
            root.add(m); out.push(m);
          };
          mk(L.S, K.small ? M.small : M.solid, 0, !!K.cast && (l > 0 || K.lods.length === 1));
          mk(L.L, K.small ? M.plant : M.leaf, 3, false);
          return out;
        });
        // near instances cast through the coarse model
        if (K.cast && K.lods.length > 1 && K.lods[1].S) {
          const m = new THREE.InstancedMesh(K.levels[K.levels.length - 1][0].geometry, hidden, n);
          m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.count = 0; m.visible = false; m.frustumCulled = false; m.matrixAutoUpdate = false; m.castShadow = true; m.name = 'forest-shadow'; m.userData.noReflect = true;
          root.add(m); K.proxy = m;
        }
      }
    },
    update(camera) {
      camera.updateMatrixWorld();
      fr.setFromProjectionMatrix(pm.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
      cam.setFromMatrixPosition(camera.matrixWorld);
      const sd = U.uSunDir.value;
      for (const K of kinds.values()) {
        if (!K.levels) continue;
        for (const L of K.levels) for (const m of L) m.count = 0;
        if (K.proxy) K.proxy.count = 0;
        const nl = K.levels.length, maxD = K.dist[nl - 1];
        for (const it of K.items) {
          const d = it.c.distanceTo(cam);
          if (d > maxD) { it.lod = -1; continue; }
          let l = 0; while (l < nl - 1 && d > K.dist[l] * (it.lod === l ? 1.07 : 1)) l++;
          it.lod = l;
          sph.center.copy(it.c); sph.radius = it.r;
          let vis = fr.intersectsSphere(sph);
          if (K.proxy && l === 0) put(K.proxy, it);
          if (!vis && K.cast && l > 0 && d < 90) { sph.center.addScaledVector(sd, -it.r); sph.radius = it.r * 1.8; vis = fr.intersectsSphere(sph); }
          if (vis) for (const m of K.levels[l]) put(m, it);
        }
        for (const L of K.levels) for (const m of L) flush(m);
        if (K.proxy) flush(K.proxy);
      }
    },
  };
  const fr = new THREE.Frustum(), pm = new THREE.Matrix4(), cam = new THREE.Vector3(), sph = new THREE.Sphere();
  return api;
}
function put(m, it) { const i = m.count++; m.instanceMatrix.array.set(it.m, i * 16); if (m.instanceColor) m.instanceColor.array.set(it.t, i * 3); }
function flush(m) {
  m.visible = m.count > 0; if (!m.count) return;
  for (const a of [m.instanceMatrix, m.instanceColor]) if (a) { a.clearUpdateRanges(); a.addUpdateRange(0, m.count * a.itemSize); a.needsUpdate = true; }
}
