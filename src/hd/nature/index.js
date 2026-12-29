import * as THREE from 'three';
import { QUALITY, U } from '../shared.js';
import { clamp } from '../../core.js';
import { getMaterials, natCam } from './materials.js';
import { makeBroadleaf, makePine, makeBush, makeGreat, N_BROAD, N_BLOSSOM } from './trees.js';
import { makeRock, N_ROCK, N_BOULDER } from './rocks.js';
import { makeFern, makeReeds, makeFlowers, makeLily, FLOWER_PALS } from './plants.js';
import { registerSources } from './sources.js';
import { EXTRA_KINDS, FALLBACK } from './extra.js';

export { createAmbient } from './ambient.js';

const cache = new Map();
const cached = (k, f) => { let g = cache.get(k); if (!g) cache.set(k, (g = f())); return g; };
const hash = (x, z) => { const s = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453; return s - Math.floor(s); };

// kind -> spec. lods: max distance of each level. h/r: bounding. sh: shadow lookup offset.
const KINDS = {
  tree: { n: N_BROAD, make: (i, l) => makeBroadleaf(i, l), lods: [40, 95, 1e9], h: 8, r: 4.5, mat: 'leaf', cast: 1, sh: 1.6, sink: 0.1, vary: 1 },
  blossom: { n: N_BLOSSOM, make: (i, l) => makeBroadleaf(i, l, true), lods: [40, 95, 1e9], h: 7, r: 4.5, mat: 'leaf', cast: 1, sh: 1.6, sink: 0.1, vary: 0.4 },
  pine: { n: 2, make: makePine, lods: [40, 95, 1e9], h: 10, r: 3.2, mat: 'leaf', cast: 1, sh: 1.3, sink: 0.1, vary: 0.8 },
  great: { n: 1, make: (i, l) => makeGreat(l), lods: [110, 1e9], h: 22, r: 13, mat: 'leaf', cast: 1, sh: 3.5, sink: 0.2, vary: 0 },
  bush: { n: 3, make: makeBush, lods: [35, 130], h: 1.2, r: 1.3, mat: 'leaf', cast: 1, sh: 0.5, sink: 0.08, vary: 1 },
  fern: { n: 2, make: makeFern, lods: [22, 60], h: 0.8, r: 1, mat: 'plant', cast: 0, sh: 0.2, sink: 0.03, vary: 1 },
  reeds: { n: 2, make: makeReeds, lods: [25, 80], h: 1.4, r: 0.8, mat: 'plant', cast: 0, sh: 0.2, sink: 0, vary: 0.6 },
  flowers: { n: FLOWER_PALS.length, make: makeFlowers, lods: [24, 80], h: 0.5, r: 1, mat: 'plant', cast: 0, sh: 0.15, sink: 0, vary: 0, conform: 1 },
  lily: { n: 2, make: makeLily, lods: [25, 90], h: 0.3, r: 1, mat: 'lily', cast: 0, sh: 0.1, sink: 0, vary: 0 },
  rock: { n: N_ROCK, make: (i, l) => makeRock(i, l), lods: [35, 140], h: 1, r: 1, mat: 'rock', cast: 1, sink: 0.08, vary: 0.5 },
  boulder: { n: N_BOULDER, make: (i, l) => makeRock(i, l, true), lods: [60, 1e9], h: 2.5, r: 2.2, mat: 'rock', cast: 1, sink: 0.15, vary: 0.5 },
};
Object.assign(KINDS, EXTRA_KINDS);

function batch(geo, mat, depth, cap, cast) {
  const g = new THREE.BufferGeometry();
  for (const k in geo.attributes) g.setAttribute(k, geo.attributes[k]);
  g.setIndex(geo.index); g.boundingSphere = geo.boundingSphere;
  const aI = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4).setUsage(THREE.DynamicDrawUsage);
  g.setAttribute('aI', aI);
  const m = new THREE.InstancedMesh(g, mat, cap);
  m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3).setUsage(THREE.DynamicDrawUsage);
  m.count = 0; m.visible = false; m.frustumCulled = false; m.matrixAutoUpdate = false;
  m.castShadow = !!cast; m.receiveShadow = true;
  if (depth) m.customDepthMaterial = depth;
  return m;
}

export function createNature(items = [], opts = {}) {
  const { F, arena } = opts || {};
  const root = new THREE.Group(); root.name = 'nature';
  const M = getMaterials();
  const qk = clamp(0.45 + 0.55 * QUALITY.k, 0.6, 1.3) * (arena ? 1.25 : 1);
  const groups = new Map(), list = [];
  const mtx = new THREE.Matrix4(), q = new THREE.Quaternion(), q2 = new THREE.Quaternion(), pos = new THREE.Vector3(), scl = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), nrm = new THREE.Vector3();
  const hasF = F && typeof F.height === 'function';

  for (let it of items || []) {
    if (it && !KINDS[it.kind] && FALLBACK[it.kind]) it = { ...it, kind: FALLBACK[it.kind][0], tint: FALLBACK[it.kind][1] };
    const K = it && KINDS[it.kind]; if (!K) continue;
    const s = it.s > 0 ? it.s : 1, r = it.r || 0, x = it.x || 0, z = it.z || 0;
    let y = Number.isFinite(it.y) ? it.y : hasF ? F.height(x, z) : 0;
    const h1 = hash(x, z), h2 = hash(z + 3.1, x - 1.7);
    let v = Math.floor(h1 * K.n) % K.n;
    if (it.kind === 'flowers') { const t = Number.isFinite(it.tint) ? Math.floor(it.tint) : Math.floor(h1 * K.n); v = ((t % K.n) + K.n) % K.n; }
    if (Number.isInteger(it.variant)) v = ((it.variant % K.n) + K.n) % K.n;
    let key = it.kind + v, make = (l) => cached(key + ':' + l, () => K.make(v, l));
    if (it.kind === 'great' && hasF) {
      // unique roots that follow the terrain under this tree
      const c = Math.cos(r), sn = Math.sin(r), y0 = y - K.sink * s;
      const ground = (lx, lz) => { const wx = x + (lx * c + lz * sn) * s, wz = z + (-lx * sn + lz * c) * s; return clamp((F.height(wx, wz) - y0) / s, -6, 4); };
      key = 'great@' + list.length; make = (l) => makeGreat(l, ground);
    }
    let G = groups.get(key);
    if (!G) groups.set(key, (G = { K, kind: it.kind, make, items: [], lods: [] }));

    q.setFromAxisAngle(up, r);
    let sink = K.sink * s;
    if (hasF && it.kind !== 'lily' && it.kind !== 'great') {
      const e = (K.mat === 'rock' ? K.r * 0.8 : K.conform ? 0.7 : 0.4) * s;
      const hx1 = F.height(x + e, z), hx0 = F.height(x - e, z), hz1 = F.height(x, z + e), hz0 = F.height(x, z - e);
      if (K.conform || it.kind === 'fern' || it.kind === 'bush') {
        nrm.set(hx0 - hx1, 2 * e, hz0 - hz1).normalize(); if (!K.conform) nrm.lerp(up, 0.5).normalize();
        if (nrm.y > 0.7) q.premultiply(q2.setFromUnitVectors(up, nrm));
      }
      if (K.mat === 'rock') sink += clamp(y - Math.min(hx0, hx1, hz0, hz1), 0, K.h * s * 0.5) * 0.7;
    }
    const sy = arena && it.kind === 'flowers' ? 0.75 : K.vary && K.mat !== 'rock' ? 0.94 + h2 * 0.12 : 1;
    mtx.compose(pos.set(x, y - sink, z), q, scl.set(s, s * sy, s));
    // per-instance tint
    const vv = K.vary, w = (h2 - 0.5) * vv, b = 1 + (hash(x * 1.3, z * 0.7) - 0.5) * 0.16 * vv;
    let tint = [b * (1 + w * 0.22), b * (1 + w * 0.04), b * (1 - w * 0.25)];
    if (K.mat === 'rock') tint = [b, b, b * (1 - w * 0.1)];
    if (it.kind !== 'flowers' && it.tint !== undefined && it.tint !== null && (typeof it.tint !== 'number' || it.tint > 255)) { const c = new THREE.Color(it.tint); tint = [c.r, c.g, c.b]; }
    let moss = it.kind === 'bush' ? 0.6 : 1; // cut radius scale for foliage
    if (K.mat === 'rock' && hasF && F.mask) { const wet = y < (F.waterY ?? -1e9) + 0.3; moss = wet ? 0.55 : F.mask('sand', x, z) > 0.5 ? 0.5 : 1; }
    const rec = { G, m: Float32Array.from(mtx.elements), tint, a: [h1, moss, K.mat !== 'rock' && K.lods.at(-1) < 1e8 ? K.lods.at(-1) * qk : 0, (K.sh || 0) * s], c: new THREE.Vector3(x, y + K.h * s * 0.5, z), rad: Math.max(K.r, K.h * 0.55) * s + 0.5, lod: -1, kind: it.kind, s };
    G.items.push(rec); list.push(rec);
  }

  for (const G of groups.values()) {
    const K = G.K;
    G.dist = K.lods.map((d) => (d > 1e8 ? d : d * qk));
    G.lods = K.lods.map((_, l) => {
      const geo = G.make(l), out = [];
      const cast = K.cast && !(QUALITY.low && l > 1 && K.h < 5) && !(K.mat === 'rock' && K.h < 2 && l > 0);
      if (geo.wood) out.push(K.mat === 'rock' ? batch(geo.wood, M.rock, null, G.items.length, cast) : batch(geo.wood, M.bark, M.barkD, G.items.length, cast));
      if (geo.leaf) out.push(batch(geo.leaf, M[K.mat], M[K.mat + 'D'], G.items.length, cast));
      for (const m of out) { m.name = 'nature-' + G.kind; if (K.h < 2) m.userData.noReflect = true; root.add(m); }
      return out;
    });
  }

  const fr = new THREE.Frustum(), pm = new THREE.Matrix4(), sph = new THREE.Sphere(), cam = new THREE.Vector3(), last = new Float32Array(32).fill(NaN);
  function refresh(camera, force) {
    if (!camera || !camera.isCamera) return;
    camera.updateMatrixWorld();
    natCam.value.setFromMatrixPosition(camera.matrixWorld);
    const e = camera.matrixWorld.elements, p = camera.projectionMatrix.elements;
    let same = !force;
    for (let i = 0; i < 16; i++) { if (last[i] !== Math.fround(e[i]) || last[16 + i] !== Math.fround(p[i])) same = false; last[i] = e[i]; last[16 + i] = p[i]; }
    if (same) return;
    fr.setFromProjectionMatrix(pm.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    cam.setFromMatrixPosition(camera.matrixWorld);
    const sd = U.uSunDir.value, zoom = camera.isPerspectiveCamera ? clamp(camera.fov / 55, 0.5, 1.3) : 1;
    for (const G of groups.values()) {
      for (const L of G.lods) for (const m of L) m.count = 0;
      const nl = G.lods.length;
      for (const it of G.items) {
        const d = it.c.distanceTo(cam) * zoom;
        let l = 0; while (l < nl - 1 && d > G.dist[l] * (it.lod === l ? 1.06 : 1)) l++;
        if (it.c.distanceTo(cam) > G.dist[nl - 1]) l = nl;
        if (l >= nl) { it.lod = -1; continue; }
        it.lod = l;
        sph.center.copy(it.c); sph.radius = it.rad;
        if (!fr.intersectsSphere(sph)) {
          // keep off-screen casters whose shadow may reach the view
          if (!G.K.cast || d > 120) continue;
          const len = (G.K.h * it.s) / Math.max(sd.y, 0.25);
          sph.center.addScaledVector(sd, -len * 0.6); sph.radius = it.rad + len * 0.5;
          if (!fr.intersectsSphere(sph)) continue;
        }
        for (const m of G.lods[l]) {
          const i = m.count++;
          m.instanceMatrix.array.set(it.m, i * 16);
          m.instanceColor.array.set(it.tint, i * 3);
          m.geometry.attributes.aI.array.set(it.a, i * 4);
        }
      }
      for (const L of G.lods) for (const m of L) {
        m.visible = m.count > 0;
        if (!m.count) continue;
        for (const a of [m.instanceMatrix, m.instanceColor, m.geometry.attributes.aI]) { a.clearUpdateRanges(); a.addUpdateRange(0, m.count * a.itemSize); a.needsUpdate = true; }
      }
    }
  }

  // Refresh right before the scene is drawn so culling always matches the camera actually used.
  let hooked = null;
  const hook = () => {
    let s = root; while (s.parent) s = s.parent;
    if (!s.isScene || s === hooked) return;
    hooked = s; const prev = s.onBeforeRender;
    // Nested renders (water reflections) reuse the main view's selection.
    s.onBeforeRender = function (r, sc, camera, ...rest) {
      prev.call(this, r, sc, camera, ...rest);
      if (camera && camera.isPerspectiveCamera && !camera.userData.waterReflection && !sc.overrideMaterial && root.parent) refresh(camera);
    };
  };
  const umw = root.updateMatrixWorld.bind(root);
  root.updateMatrixWorld = (f) => { if (!hooked) hook(); umw(f); };

  // Until a camera is known, show everything at its cheapest level.
  for (const G of groups.values()) for (const m of G.lods[G.lods.length - 1]) {
    G.items.forEach((it, i) => { m.instanceMatrix.array.set(it.m, i * 16); m.instanceColor.array.set(it.tint, i * 3); m.geometry.attributes.aI.array.set(it.a, i * 4); });
    m.count = G.items.length; m.visible = true;
  }
  registerSources(F, list);

  return {
    object: root,
    update(dt, t, camera) { hook(); if (camera) refresh(camera); },
    dispose() { root.removeFromParent(); root.traverse((o) => { if (o.isInstancedMesh) o.dispose(); }); },
  };
}
