import { G } from '../../state.js';
import { G as GEO } from '../../core.js';
import { MOBILE } from '../../mobile/device.js';
import { QUALITY, U, ctx } from '../shared.js';

// Keeps the most recently used areas and arenas and lets the rest go, to be rebuilt on the next visit.
// Letting a scene go frees the GPU copies of the buffers, textures, materials and render targets that only
// it used. Anything seen in more than one scene counts as shared and is left alone. Compiled shader
// programs stay, so a rebuilt scene does not compile them again.

const small = MOBILE || QUALITY.k < 0.8 || (globalThis.navigator?.deviceMemory || 8) <= 4;
/** How many scenes of each kind stay built, the current one included. */
export const LIMITS = small ? { land: 2, indoor: 3, arena: 2 } : { land: 3, indoor: 5, arena: 3 };

const SHARED = -1;
const owner = new WeakMap(); // buffer, geometry or texture -> serial of the scene using it, or SHARED
const entries = new WeakMap(); // Area -> entry
const pools = { land: [], indoor: [], arena: [] }; // most recent first
const hooks = [];
let serial = 0, released = 0;

const buf = (a) => (a?.isInterleavedBufferAttribute ? a.data : a);
function claim(r, id) {
  if (!r) return;
  const o = owner.get(r);
  if (o === undefined) owner.set(r, id); else if (o !== id && o !== SHARED) owner.set(r, SHARED);
}
function mark(g, id) {
  claim(g, id);
  for (const k in g.attributes) claim(buf(g.attributes[k]), id);
  if (g.index) claim(g.index, id);
}
for (const g of Object.values(GEO)) mark(g, SHARED);

const MAPS = ['map', 'alphaMap', 'aoMap', 'emissiveMap', 'normalMap', 'bumpMap', 'roughnessMap', 'metalnessMap', 'lightMap', 'specularMap', 'gradientMap', 'displacementMap', 'matcap'];
const SKIP = /^(sun|directional|point|spot)ShadowMap|^sunShadow|^dfgLUT|^ltc_|^envMap$/;

function eachTexture(m, f) {
  if (!m) return;
  for (const k of MAPS) if (m[k]?.isTexture) f(m[k]);
  const props = ctx.renderer?.properties;
  for (const u of [m.uniforms, m.userData?.u, props?.has(m) ? props.get(m).uniforms : null]) {
    if (!u) continue;
    for (const k in u) {
      const s = u[k], v = s?.value;
      if (!v || typeof v !== 'object' || s === U[k]) continue;
      if (v.isTexture) { if (!SKIP.test(k)) f(v); }
      else if (Array.isArray(v) && v[0]?.isTexture && !SKIP.test(k)) for (const t of v) if (t?.isTexture) f(t);
    }
  }
}

/** Calls back with every resource a subtree draws with. */
function scan(root, geo, tex, obj, seen) {
  const mats = new Set();
  const mat = (m, o) => { if (m && !mats.has(m)) { mats.add(m); seen?.(m, o); eachTexture(m, tex); } };
  root.traverse((o) => {
    if (o.isLight) { if (o.shadow?.map) obj?.(o); return; }
    if (!o.geometry?.isBufferGeometry) return;
    geo(o.geometry, o);
    const lod = o.userData.lod; if (lod?.hi) { geo(lod.hi, o); geo(lod.lo, o); }
    if (Array.isArray(o.material)) for (const m of o.material) mat(m, o); else mat(o.material, o);
    mat(o.customDepthMaterial, o); mat(o.customDistanceMaterial, o);
    if (o.isBatchedMesh) {
      for (const t of [o._matricesTexture, o._indirectTexture, o._colorsTexture]) if (t) tex(t);
      for (const L of o._lists || []) if (L?.tex) tex(L.tex);
    }
    obj?.(o);
  });
}

const survey = (e) => scan(e.A.scene, (g, o) => { if (o.isSkinnedMesh || o.isSprite) mark(g, SHARED); else { mark(g, e.id); e.geos.add(g); } }, (t) => claim(t, e.id), null,
  (m, o) => { if (o.isSkinnedMesh) owner.set(m, SHARED); else { claim(m, e.id); e.mats.add(m); } });

/** Marks everything in a scene that stays for good, such as the overworld, as shared. */
export function pin(scene) { scan(scene, (g) => mark(g, SHARED), (t) => claim(t, SHARED), null, (m) => claim(m, SHARED)); }
/** f(A) runs when an area or arena is let go, so caches keyed by it can drop it. */
export const onRelease = (f) => hooks.push(f);

const backed = (a) => !!buf(a)?.array?.length;
const kept = new WeakSet();
function dropGeometry(g, id) {
  if (owner.get(g) !== id) return 0;
  const attrs = g.attributes, index = g.index, mine = {};
  let all = true;
  for (const k in attrs) { if (owner.get(buf(attrs[k])) === id && backed(attrs[k])) mine[k] = attrs[k]; else all = false; }
  const ownIndex = !index || (owner.get(index) === id && backed(index));
  // Buffers another scene draws from must survive, since its vertex arrays still point at them.
  // The geometry's own vertex arrays go either way: the renderer holds on to their attributes otherwise.
  if (!all || !ownIndex) { g.attributes = mine; g.index = ownIndex ? index : null; g.dispose(); g.attributes = attrs; g.index = index; }
  else g.dispose();
  return 1;
}
// The renderer keeps every shader material it has drawn until that material is disposed.
function dropMaterial(m, id) {
  const props = ctx.renderer?.properties;
  if (owner.get(m) !== id || !props?.has(m)) return 0;
  const progs = props.get(m).programs; if (!progs) return 0;
  for (const p of progs.values()) if (!kept.has(p)) { kept.add(p); p.usedTimes++; }
  m.dispose();
  return 1;
}
function dropTexture(t, id) {
  if (owner.get(t) !== id) return 0;
  const rt = t.renderTarget;
  if (rt) { if (!rt.mirror) return 0; rt.dispose(); return 1; }
  const img = t.image;
  if (!img || t.isRenderTargetTexture || t.isDepthTexture || t.isCubeTexture || t.isVideoTexture) return 0;
  if (!(img.data?.length || (img.width > 0 && img.height > 0 && !('data' in img)))) return 0;
  t.dispose(); return 1;
}

function free(e) {
  const { A, id } = e, texs = new Set(), objs = [];
  scan(A.scene, (g) => e.geos.add(g), (t) => texs.add(t), (o) => objs.push(o));
  for (const m of e.mats) eachTexture(m, (t) => texs.add(t));
  let n = 0;
  for (const o of objs) {
    if (o.isLight) { o.shadow.map.dispose(); o.shadow.mapPass?.dispose(); o.shadow.needsUpdate = true; n++; }
    else if (o.isInstancedMesh) o.dispose();
  }
  for (const g of e.geos) n += dropGeometry(g, id);
  for (const t of texs) n += dropTexture(t, id);
  for (const m of e.mats) n += dropMaterial(m, id);
  return n;
}

function drop(e) {
  const list = pools[e.kind], i = list.indexOf(e);
  if (i >= 0) list.splice(i, 1);
  entries.delete(e.A);
  try { free(e); } catch (err) { console.warn('release', e.A.id, err); }
  e.A.onRelease?.(); e.evict(e.A);
  // Shared props left behind, and hooks on the scene, must not keep the rest alive.
  const S = e.A.scene;
  for (const c of S.children) c.parent = null;
  S.children = []; S.userData = {};
  for (const k of ['onBeforeRender', 'onAfterRender', 'updateMatrixWorld']) delete S[k];
  for (const f of hooks) f(e.A);
  released++;
}

const inUse = (A) => A === G.area || A.scene === G.view?.scene || A === G.battle?.arena;

/**
 * Notes that area or arena A is in use. `kind` is 'land', 'indoor' or 'arena'; `evict(A)` removes it
 * from its cache. The least recently used scenes beyond the limit are let go.
 */
export function reside(A, kind, evict) {
  const list = pools[kind];
  let e = entries.get(A);
  if (e) { const i = list.indexOf(e); if (i === 0) return; list.splice(i, 1); }
  else { e = { A, kind, evict, id: ++serial, geos: new Set(), mats: new Set() }; entries.set(A, e); survey(e); }
  list.unshift(e);
  // scenes dropped from their cache by someone else
  for (let i = list.length - 1; i > 0; i--) if (kind !== 'arena' && G.areas[list[i].A.id] !== list[i].A) { entries.delete(list[i].A); list.splice(i, 1); }
  trim(kind);
}

function trim(kind, max = LIMITS[kind]) {
  const list = pools[kind];
  if (list.length <= max) return;
  // whatever arrived in the scenes since they were built
  for (const k in pools) for (const e of pools[k]) survey(e);
  for (const A of Object.values(G.areas)) if (A?.scene && !entries.has(A)) pin(A.scene);
  for (let i = list.length - 1; i >= 0 && list.length > max; i--) if (!inUse(list[i].A)) drop(list[i]);
}

/** Lets go of every scene not in use. For tests. */
export function releaseIdle() { for (const k in pools) trim(k, 0); }
export const residency = () => ({ limits: LIMITS, released, ...Object.fromEntries(Object.entries(pools).map(([k, l]) => [k, l.map((e) => e.A.id)])) });
