import * as THREE from 'three';
import { createMulti, itemTexture, unionReach, placeReach } from './multi.js';

// Multi-draw output for small scenes. Selection stays in ./index.js; this only draws what it picks.
// Callers may switch shadows off on the children right after creation, by mesh name. Until the
// first draw each kind is therefore represented by a stand-in mesh, and the shared batches are
// assembled from whatever those stand-ins say then.

const STRIDE = 23;
let blank;
const blankGeo = () => (blank ||= new THREE.BufferGeometry());

export function createSmallBatch({ root, groups, list, castsAt, partsOf, glow }) {
  const stand = new Map(), glows = [];
  const N = list.length, D = new Float32Array(N * STRIDE), B = new Float32Array(N * 4);
  list.forEach((it, i) => {
    it.i = i;
    D.set(it.m, i * STRIDE); D.set(it.tint, i * STRIDE + 16); D.set(it.a, i * STRIDE + 19);
  });
  for (const G of groups.values()) {
    const K = G.K, all = [];
    G.lv = K.lods.map((_, l) => {
      const geo = G.make(l), cast = !!castsAt(K, l);
      const parts = partsOf(K, geo, true).filter(([g]) => g.index?.count);
      all.push(...parts);
      const key = G.kind + (cast ? '+' : '-');
      let S = stand.get(key);
      if (!S) {
        S = new THREE.Mesh(blankGeo(), parts[0]?.[1]);
        S.name = 'nature-' + G.kind; S.visible = false; S.matrixAutoUpdate = false;
        S.castShadow = cast; S.receiveShadow = true;
        if (K.h < 2) S.userData.noReflect = true;
        root.add(S); stand.set(key, S);
      }
      const g = geo.glow ? glow(G, geo) : [];
      for (const m of g) { root.add(m); glows.push(m); }
      return { parts, S, out: [], glow: g };
    });
    const bound = unionReach(all);
    for (const it of G.items) placeReach(B, it.i, it.m, 0, bound);
  }

  let md = null, limited = false;
  function assemble() {
    md = createMulti(root, { value: null }, true);
    for (const G of groups.values()) for (const L of G.lv) {
      const S = L.S, cast = S.castShadow, refl = !S.userData.noReflect && S.userData.reflect !== false;
      L.out = L.parts.map(([g, m, dm]) => md.part(g, m, cast ? dm : null, cast, refl, G.kind, G.items.length, S.receiveShadow));
      L.parts = L.S = null;
    }
    for (const S of stand.values()) root.remove(S);
    stand.clear();
    md.build();
    md.bind(itemTexture(D, STRIDE, N), B);
    root.updateMatrixWorld(true);
  }

  const api = {
    /** Assembles with everything at its cheapest level when no camera has been seen yet. */
    settle() {
      if (md) return;
      api.begin(false);
      for (const G of groups.values()) for (const it of G.items) api.add(it, G.lv.length - 1, false);
      api.end();
    },
    begin(limit) {
      if (!md) assemble();
      md.begin();
      if (limited) md.castAll();
      limited = limit;
      for (const m of glows) m.count = 0;
    },
    add(it, l, noCast) {
      const L = it.G.lv[l];
      if (noCast) md.noShadow(it.i);
      for (let q = 0; q < L.out.length; q++) md.add(L.out[q], it.i);
      for (const m of L.glow) {
        const i = m.count++;
        m.instanceMatrix.array.set(it.m, i * 16);
        m.instanceColor.array.set(it.tint, i * 3);
        m.geometry.attributes.aI.array.set(it.a, i * 4);
      }
    },
    end() {
      md.end();
      for (const m of glows) {
        m.visible = m.count > 0;
        if (!m.count) continue;
        for (const a of [m.instanceMatrix, m.instanceColor, m.geometry.attributes.aI]) { a.clearUpdateRanges(); a.addUpdateRange(0, m.count * a.itemSize); a.needsUpdate = true; }
      }
    },
    dispose() { md?.dispose(); },
  };
  return api;
}
