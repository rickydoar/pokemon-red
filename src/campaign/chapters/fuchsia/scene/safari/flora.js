import * as THREE from 'three';
import { clamp } from '../../../../../core.js';
import { QUALITY } from '../../../../../hd/shared.js';
import { KNOBS } from '../../../../../hd/gfx/knobs.js';
import { getMaterials2, natCam, natDist } from '../../../../../hd/nature/materials.js';
import { createCuller, makeSlot } from '../../../../../hd/nature/cull.js';
import { canMultiDraw, createMulti, itemTexture, unionReach } from '../../../../../hd/nature/multi.js';
import { liveDist, thinRank } from '../../../../../hd/nature/live.js';
import { cost } from '../../../../../hd/nature/far.js';
import { savannaAtlas } from './atlas.js';

// Instanced savanna plants and rocks. They borrow the nature library's shading, culling and
// multi-draw batching, with their own atlas and palettes.

// [deep, shade, mid, light, accent, warmth]
const PALS = {
  acacia: [0x3a5a3c, 0x5c7a34, 0x8ea23a, 0xc8c85a, 0xd8b83a, 0.35],
  acacia2: [0x2e5a44, 0x4a7a3a, 0x7c9e3c, 0xb4c458, 0xc4b040, 0.2],
  dry: [0x5a5a34, 0x86803a, 0xb0a040, 0xdcc860, 0xd89a3a, 0.6],
  baobab: [0x2c5a40, 0x4c7e3a, 0x84a83e, 0xc0cc5c, 0xd0b848, 0.25],
  straw: [0x7a5a2c, 0xa87c34, 0xd0a444, 0xf0d080, 0xf6e6c0, 0.8],
  bronze: [0x74482c, 0xa8682e, 0xcc9040, 0xecc070, 0xf4dcb0, 0.9],
  lush: [0x1a5248, 0x2c7a48, 0x56a040, 0xa4cc50, 0x8ab848, 0],
  deep: [0x123e48, 0x1d5e4c, 0x3a8044, 0x86b04e, 0x6a9a40, 0],
  palm: [0x245a40, 0x3e8238, 0x76ac3a, 0xc0d05a, 0xc8c050, 0.2],
  elder: [0x1c4a44, 0x2f7044, 0x5e9a3c, 0xc4cc58, 0xf0c040, 0.3],
  blossom: [0x2a5a44, 0x447e3c, 0x78a440, 0xb8c85a, 0xfff0c8, 0.3],
  flame: [0x3a5a3a, 0x5a7e36, 0x86a03c, 0xbcc45a, 0xff6a2a, 0.4],
  reed: [0x3a5e38, 0x5e8438, 0x94a844, 0xc8c868, 0xc8a060, 0.3],
  moss: [0x3a5c44, 0x5c8450, 0x8aa860, 0xc0cc80, 0xa8b070, 0.2],
  sage: [0x3c5a4c, 0x5e7c58, 0x8aa070, 0xc0c890, 0xb0a870, 0.2],
};
// slots 9..19 and 1..3, 5..8 of the borrowed palette table (4 is reserved for blossom)
const SLOTS = [9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 1, 2, 3, 5, 6, 7, 8];
export const P = {};
Object.keys(PALS).forEach((k, i) => (P[k] = SLOTS[i]));

function borrow(src, over, map) {
  const m = new THREE.MeshLambertMaterial();
  for (const k of ['map', 'side', 'alphaTest', 'alphaToCoverage', 'vertexColors', 'shadowSide', 'fog']) if (src[k] !== undefined) m[k] = src[k];
  if (map) m.map = map;
  m.userData = { u: { ...src.userData.u, ...over } };
  m.customProgramCacheKey = src.customProgramCacheKey;
  m.onBeforeCompile = (s, r) => { src.onBeforeCompile(s, r); Object.assign(s.uniforms, over); };
  return m;
}

let mats;
function materials() {
  if (mats) return mats;
  const M = getMaterials2(), U0 = M.leaf.userData.u;
  const pal = U0.uPal.value.map((c) => c.clone()), acc = U0.uAcc.value.map((c) => c.clone()), lift = U0.uLift.value.slice();
  for (const [k, p] of Object.entries(PALS)) {
    const i = P[k];
    for (let j = 0; j < 4; j++) pal[i * 4 + j].set(p[j]);
    const a = new THREE.Color(p[4]); acc[i].set(a.r, a.g, a.b, p[5]); lift[i] = 1.1;
  }
  const own = { uPal: { value: pal }, uAcc: { value: acc }, uLift: { value: lift } }, map = savannaAtlas();
  mats = {
    leaf: [borrow(M.leaf, own, map), M.leafD],
    plant: [borrow(M.plant, own, map), M.plantD],
    wood: [M.wood, M.barkD], woodS: [M.woodS, M.barkD],
    crag: [M.crag, null], cragS: [M.cragS, null],
  };
  return mats;
}

function instanced(geo, mat, depth, cap, cast) {
  const g = new THREE.BufferGeometry();
  for (const k in geo.attributes) g.setAttribute(k, geo.attributes[k]);
  g.setIndex(geo.index); g.boundingSphere = geo.boundingSphere;
  g.setAttribute('aI', new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4).setUsage(THREE.DynamicDrawUsage));
  const m = new THREE.InstancedMesh(g, mat, cap);
  m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3).setUsage(THREE.DynamicDrawUsage);
  m.count = 0; m.visible = false; m.frustumCulled = false; m.matrixAutoUpdate = false;
  m.castShadow = !!cast; m.receiveShadow = true;
  if (depth) m.customDepthMaterial = depth;
  return m;
}

const hash = (x, z) => { const s = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453; return s - Math.floor(s); };
const cache = new Map();

/**
 * kinds: { name: { n, make(i, lod) -> { wood, leaf }, lods, h, r, leaf, solid, cast, sh, sink, cut, vary } }
 * Returns { add(kind, x, y, z, s, o), build(scene) -> { object, update } }.
 */
export function createFlora(kinds) {
  const groups = new Map(), list = [];
  const mtx = new THREE.Matrix4(), q = new THREE.Quaternion(), q2 = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), pos = new THREE.Vector3(), scl = new THREE.Vector3(), nrm = new THREE.Vector3();

  function add(kind, x, y, z, s = 1, o = {}) {
    const K = kinds[kind];
    const h1 = hash(x, z), h2 = hash(z + 3.1, x - 1.7);
    const v = o.v !== undefined ? o.v % K.n : Math.floor(h1 * K.n) % K.n, key = kind + v;
    let G = groups.get(key);
    if (!G) groups.set(key, (G = { K, kind, key, v, items: [] }));
    q.setFromAxisAngle(up, o.r ?? h2 * 6.283);
    if (o.tilt) q.premultiply(q2.setFromUnitVectors(up, nrm.set(o.tilt[0], 1, o.tilt[1]).normalize()));
    const sy = o.sy ?? 1, sx = o.sx ?? 1;
    mtx.compose(pos.set(x, y - (K.sink ?? 0.1) * s, z), q, scl.set(s * sx, s * sy, s * sx));
    const vv = K.vary ?? 1, w = (h2 - 0.5) * vv, b = 1 + (hash(x * 1.3, z * 0.7) - 0.5) * 0.16 * vv;
    const tint = o.tint || [b * (1 + w * 0.18), b * (1 + w * 0.04), b * (1 - w * 0.2)];
    const last = K.lods[K.lods.length - 1], qk = clamp(0.45 + 0.55 * QUALITY.k, 0.6, 1.3);
    const it = {
      G, m: Float32Array.from(mtx.elements), tint, s, kind,
      a: [h1, K.solid?.startsWith('crag') ? (o.moss ?? 1) : (K.cut ?? 1), last < 1e8 ? last * qk : -420, (K.sh || 0) * s],
      c: new THREE.Vector3(x, y + K.h * s * sy * 0.5, z), rad: Math.max(K.r * sx, K.h * 0.55 * sy) * s + 0.5,
      rank: !K.cast && !o.keep ? thinRank(x, z) : -1,
    };
    G.items.push(it); list.push(it);
    return it;
  }

  function build(scene) {
    const M = materials(), root = new THREE.Group(); root.name = 'safari-flora';
    const qk = clamp(0.45 + 0.55 * QUALITY.k, 0.6, 1.3), maxDist = 420;
    const multi = canMultiDraw() ? createMulti(root, { value: null }) : null;
    for (const G of groups.values()) {
      const K = G.K, n = K.lods.length, all = [];
      G.levels = K.lods.map((d, l) => {
        const ck = G.key + ':' + l;
        let geo = cache.get(ck); if (!geo) cache.set(ck, (geo = K.make(G.v, l)));
        const cast = !!K.cast && l < (K.castLods ?? 2);
        const parts = [];
        if (geo.wood) { const [m, dm] = M[K.solid || 'wood']; parts.push([geo.wood, m, cast ? dm : null]); }
        if (geo.leaf) { const [m, dm] = M[K.leaf || 'leaf']; parts.push([geo.leaf, m, cast ? dm : null]); }
        all.push(...parts);
        const tier = d > 1e8 ? 3 : n === 2 && l === 1 ? 2 : Math.min(l, 2);
        const L = { cost: cost(geo), d: d > 1e8 ? maxDist : Math.min(d * qk, maxDist), tier, slot: null };
        if (multi) L.parts = parts.map(([g, m, dm]) => multi.part(g, m, dm, cast, K.h >= 3, 'safari', G.items.length));
        else L.slot = makeSlot((cap) => parts.map(([g, m, dm]) => instanced(g, m, dm, cap, cast)), G.items.length);
        return L;
      });
      if (multi) G.bound = unionReach(all);
    }
    multi?.build();
    const culler = createCuller({ groups, list, root, qk, maxDist, multi: multi && ((D, stride, n, B) => { multi.bind(itemTexture(D, stride, n), B); return multi; }) });
    const last = new Float32Array(32).fill(NaN); let rev = -1;
    const refresh = (cam) => {
      if (!cam?.isCamera) return;
      cam.updateMatrixWorld();
      natCam.value.setFromMatrixPosition(cam.matrixWorld); natDist.value = liveDist();
      const e = cam.matrixWorld.elements, p = cam.projectionMatrix.elements;
      let same = rev === KNOBS.rev; rev = KNOBS.rev;
      for (let i = 0; i < 16; i++) if (last[i] !== Math.fround(e[i]) || last[16 + i] !== Math.fround(p[i])) { same = false; last[i] = e[i]; last[16 + i] = p[i]; }
      if (!same) culler.refresh(cam);
    };
    const prev = scene.onBeforeRender;
    scene.onBeforeRender = function (r, sc, cam, ...rest) {
      prev.call(this, r, sc, cam, ...rest);
      if (cam?.isPerspectiveCamera && !cam.userData.waterReflection && !sc.overrideMaterial) refresh(cam);
    };
    return { object: root, stats: culler.stats, update: (dt, t, cam) => refresh(cam) };
  }
  return { add, build, count: () => list.length };
}
