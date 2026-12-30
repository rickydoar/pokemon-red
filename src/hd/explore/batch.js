import * as THREE from 'three';
import { SOLID, LEAF, FX } from './geo.js';
import { createSlots, createMats, caveUniforms } from './mats.js';

// Every live hiding spot shares one mesh per material. Each vertex carries its spot's slot.

const LAYOUTS = { solid: SOLID, leaf: LEAF, fxs: FX };

function makeBuffer(layout, cap = 4096) {
  const B = { layout, cap: 0, n: 0, ni: 0, arr: {}, idx: null, geo: null, meshes: [] };
  const grow = (nv, ni) => {
    let c = Math.max(B.cap, cap), ci = Math.max(B.idx?.length || 0, cap * 2);
    while (c < nv) c *= 2;
    while (ci < ni) ci *= 2;
    const g = new THREE.BufferGeometry();
    for (const [k, s] of layout) {
      const a = new Float32Array(c * s); if (B.arr[k]) a.set(B.arr[k].subarray(0, B.n * s));
      B.arr[k] = a; g.setAttribute(k, new THREE.BufferAttribute(a, s));
    }
    const idx = new Uint32Array(ci); if (B.idx) idx.set(B.idx.subarray(0, B.ni));
    B.idx = idx; B.cap = c; g.setIndex(new THREE.BufferAttribute(idx, 1));
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e5);
    B.geo?.dispose(); B.geo = g;
    for (const m of B.meshes) m.geometry = g;
  };
  grow(cap, cap * 2);
  B.fill = (list, key) => {
    let nv = 0, ni = 0;
    for (const s of list) { const d = s.model[key]; if (d) { nv += d.n; ni += d.idx.length; } }
    if (nv > B.cap || ni > B.idx.length) grow(nv, ni);
    let v = 0, i = 0;
    for (const s of list) {
      const d = s.model[key]; if (!d) continue;
      for (const [k, sz] of layout) B.arr[k].set(d[k], v * sz);
      const X = B.arr.aX; for (let j = 0; j < d.n; j++) X[(v + j) * 2] = s.slot;
      for (let j = 0; j < d.idx.length; j++) B.idx[i + j] = d.idx[j] + v;
      v += d.n; i += d.idx.length;
    }
    B.n = v; B.ni = i;
    const touch = (at, len) => { at.clearUpdateRanges(); if (len) { at.addUpdateRange(0, len); at.needsUpdate = true; } };
    for (const [k, s] of layout) touch(B.geo.attributes[k], v * s);
    touch(B.geo.index, i);
    B.geo.setDrawRange(0, i);
    for (const m of B.meshes) m.visible = i > 0;
  };
  return B;
}

let shared = null;
export function getBatch() {
  if (shared) return shared;
  const slots = createSlots(), group = new THREE.Group();
  group.name = 'explore-spots';
  const buf = { solid: makeBuffer(LAYOUTS.solid, 16384), leaf: makeBuffer(LAYOUTS.leaf, 16384), fxs: makeBuffer(LAYOUTS.fxs, 1024) };
  const mesh = (key, shadow, order = 0) => {
    const m = new THREE.Mesh(buf[key].geo); m.frustumCulled = false; m.matrixAutoUpdate = false; m.castShadow = shadow; m.receiveShadow = key === 'solid'; m.renderOrder = order; m.visible = false;
    m.userData.noReflect = true; buf[key].meshes.push(m); group.add(m); return m;
  };
  const solid = mesh('solid', true), leaf = mesh('leaf', true), fx = mesh('fxs', false, 5);
  const mats = new Map();
  let live = [], dirty = false;
  shared = {
    slots, group,
    attach(scene, cave) {
      let M = mats.get(scene);
      if (!M) { const cu = cave ? caveUniforms(scene) : null; M = cu ? createMats(slots, cu) : (mats.get(0) || createMats(slots)); if (!cu) mats.set(0, M); mats.set(scene, M); }
      solid.material = M.solid; solid.customDepthMaterial = M.solidD; leaf.material = M.leaf; leaf.customDepthMaterial = M.leafD; fx.material = M.fx;
      if (group.parent !== scene) scene.add(group);
    },
    add(s) { live.push(s); dirty = true; },
    remove(s) { const i = live.indexOf(s); if (i >= 0) { live.splice(i, 1); dirty = true; } },
    flush() { if (dirty) { dirty = false; for (const k in buf) buf[k].fill(live, k); } slots.flush(); },
    get stats() { return { spots: live.length, verts: buf.solid.n + buf.leaf.n + buf.fxs.n, tris: (buf.solid.ni + buf.leaf.ni + buf.fxs.ni) / 3, calls: [solid, leaf, fx].filter((m) => m.visible).length }; },
  };
  return shared;
}
