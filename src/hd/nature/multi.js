import * as THREE from 'three';
import { ctx } from '../shared.js';

// Draws every model that shares a material in one multi-draw call. Per-item transforms and
// attributes live in a static texture; each frame only the list of visible items changes.
// Items that share a model go out as one instanced sub-draw, and each pass (view, shadow
// cascades, water mirror) gets its own list holding only what that pass can see.

export const canMultiDraw = () => !!ctx.renderer?.extensions?.has?.('WEBGL_multi_draw');

const W = 256; // items per row, 8 texels each: 4 matrix columns, aI, tint
const IW = 1024; // ids per row

const pars = (inst) => /* glsl */`
#include <batching_pars_vertex>
uniform highp sampler2D uNatItems;
mat4 instanceMatrix; vec4 aI; vec3 instanceColor;
vec4 natItem(int i, int k){ return texelFetch(uNatItems, ivec2((i % ${W})*8 + k, i / ${W}), 0); }
int natId(int i){ return int(texelFetch(batchingIdTexture, ivec2(i & ${IW - 1}, i >> 10), 0).r); }
void natLoad(){
  int i = ${inst ? 'natId(natId(gl_DrawID) + gl_InstanceID)' : 'natId(gl_DrawID)'};
  instanceMatrix = mat4(natItem(i,0), natItem(i,1), natItem(i,2), natItem(i,3));
  aI = natItem(i,4); instanceColor = natItem(i,5).xyz;
}
`;

function adapt(src, items, inst, tint) {
  const m = src.isMeshDepthMaterial ? new THREE.MeshDepthMaterial() : new THREE.MeshLambertMaterial();
  for (const k of ['map', 'side', 'alphaTest', 'alphaToCoverage', 'vertexColors', 'shadowSide', 'fog']) if (src[k] !== undefined) m[k] = src[k];
  m.userData = src.userData;
  tint = tint && !src.vertexColors && !src.isMeshDepthMaterial;
  const key = src.customProgramCacheKey() + (inst ? '|multi-i' : '|multi') + (tint ? '|t' : '');
  m.customProgramCacheKey = () => key;
  m.onBeforeCompile = (s, r) => {
    src.onBeforeCompile(s, r);
    s.uniforms.uNatItems = items;
    // InstancedMesh multiplies its color into diffuseColor, which local lights pick up
    if (tint) {
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vNatTint;').replace('#include <color_vertex>', '#include <color_vertex>\nvNatTint = instanceColor;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vNatTint;').replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= vNatTint;');
    }
    s.vertexShader = s.vertexShader
      .replace(/attribute vec4 aI;/g, '')
      .replace('#include <batching_pars_vertex>', '')
      .replace('#include <common>', '#include <common>\n' + pars(inst))
      .replace(/void main\(\)\s*\{/, 'void main(){ natLoad();')
      .replace('#include <batching_vertex>', 'mat4 batchingMatrix = instanceMatrix;')
      .replace('#include <color_vertex>', '#include <color_vertex>\n#ifdef USE_COLOR\nvColor.rgb *= instanceColor;\n#endif')
      .replace('{ vec4 hw = vec4(transformed,1.);', '{ vec4 hw = instanceMatrix*vec4(transformed,1.);');
  };
  return m;
}

// WebGLRenderer only issues plain multi-draws. While one of our meshes draws, its call is
// turned into the instanced form. The swap lasts for that single draw.
let armed = null, plainCall = null, armedExt = null, armedInfo = null;
function instancedCall(mode, counts, co, type, starts, so, n) {
  const L = armed;
  if (!L || starts !== L.starts) return plainCall.call(this, mode, counts, co, type, starts, so, n);
  armedExt.multiDrawElementsInstancedWEBGL(mode, counts, 0, type, starts, 0, L.inst, 0, n);
  armedInfo.render.triangles += L.extra / 3;
}
function canInstance(r) {
  const ext = r?.extensions?.get?.('WEBGL_multi_draw');
  if (!ext || typeof ext.multiDrawElementsInstancedWEBGL !== 'function') return false;
  const f = ext.multiDrawElementsWEBGL;
  try { ext.multiDrawElementsWEBGL = instancedCall; const ok = ext.multiDrawElementsWEBGL === instancedCall; ext.multiDrawElementsWEBGL = f; return ok; } catch { return false; }
}
function arm(r, L) {
  if (!L.n) return;
  const ext = r.extensions.get('WEBGL_multi_draw');
  if (ext.multiDrawElementsWEBGL !== instancedCall) { plainCall = ext.multiDrawElementsWEBGL; ext.multiDrawElementsWEBGL = instancedCall; }
  armed = L; armedExt = ext; armedInfo = r.info;
}
function disarm() {
  if (!armed) return;
  if (armedExt.multiDrawElementsWEBGL === instancedCall) armedExt.multiDrawElementsWEBGL = plainCall;
  armed = null;
}

let plain;
const plainDepth = () => (plain ||= Object.assign(new THREE.MeshDepthMaterial(), { customProgramCacheKey: () => 'natplaind' }));

/** Static per-item data in culler order. */
export function itemTexture(D, stride, n) {
  const rows = Math.max(1, Math.ceil(n / W)), data = new Float32Array(W * 8 * 4 * rows);
  for (let i = 0; i < n; i++) {
    const o = i * stride, t = i * 32;
    for (let k = 0; k < 16; k++) data[t + k] = D[o + k];
    for (let k = 0; k < 4; k++) data[t + 16 + k] = D[o + 19 + k];
    for (let k = 0; k < 3; k++) data[t + 20 + k] = D[o + 16 + k];
  }
  const tex = new THREE.DataTexture(data, W * 8, rows, THREE.RGBAFormat, THREE.FloatType); tex.needsUpdate = true;
  return { value: tex };
}

const boundsCache = new WeakMap();
/** Sphere around everything a model can cover, in model units: [x, y, z, r]. */
export function reachOf(geo) {
  let out = boundsCache.get(geo); if (out) return out;
  const P = geo.attributes.position.array, Q = geo.attributes.aQ?.array, A = geo.attributes.aW?.array, n = P.length / 3;
  let x0 = 1e9, y0 = 1e9, z0 = 1e9, x1 = -1e9, y1 = -1e9, z1 = -1e9;
  for (let i = 0; i < n * 3; i += 3) {
    const x = P[i], y = P[i + 1], z = P[i + 2];
    if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; if (z < z0) z0 = z; if (z > z1) z1 = z;
  }
  if (!n) x0 = y0 = z0 = x1 = y1 = z1 = 0;
  const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, cz = (z0 + z1) / 2;
  let r = 0, sw = 0;
  for (let i = 0; i < n; i++) {
    const dx = P[i * 3] - cx, dy = P[i * 3 + 1] - cy, dz = P[i * 3 + 2] - cz;
    let d = Math.sqrt(dx * dx + dy * dy + dz * dz);
    if (Q) { const qx = Q[i * 4], qy = Q[i * 4 + 1]; d += Math.sqrt(qx * qx + qy * qy); if (Q[i * 4 + 3] > sw) sw = Q[i * 4 + 3]; }
    else if (A && A[i * 4] > sw) sw = A[i * 4];
    if (d > r) r = d;
  }
  out = [cx, cy, cz, r, sw];
  boundsCache.set(geo, out);
  return out;
}

function merge(geos) {
  const names = {}; let nv = 0, ni = 0;
  for (const g of geos) { nv += g.attributes.position.count; ni += g.index.count; for (const k in g.attributes) names[k] = g.attributes[k].itemSize; }
  const out = new THREE.BufferGeometry(), arrs = {};
  for (const k in names) arrs[k] = new Float32Array(nv * names[k]);
  const idx = new Uint32Array(ni), ranges = [];
  let v = 0, q = 0;
  for (const g of geos) {
    const c = g.attributes.position.count, I = g.index.array;
    for (const k in names) { const a = g.attributes[k]; if (a) arrs[k].set(a.array, v * names[k]); }
    for (let i = 0; i < I.length; i++) idx[q + i] = I[i] + v;
    ranges.push({ start: q * 4, count: I.length });
    v += c; q += I.length;
  }
  for (const k in names) out.setAttribute(k, new THREE.BufferAttribute(arrs[k], names[k]));
  out.setIndex(new THREE.BufferAttribute(idx, 1));
  out.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e5);
  return { geo: out, ranges };
}

/** Gathers the reach of several models of one kind into a single sphere [x, y, z, r]. */
export function unionReach(list) {
  let x0 = 1e9, y0 = 1e9, z0 = 1e9, x1 = -1e9, y1 = -1e9, z1 = -1e9;
  const S = list.map(([geo, mat]) => {
    const [x, y, z, r, sw] = reachOf(geo), u = mat.userData.u?.uNat?.value;
    // wind travel, plus the shove of actors and shockwaves for plants that react to them
    const R = r + (u ? sw * (3.2 * u.x + 5.5 * u.z) + 0.1 * u.y : 0);
    x0 = Math.min(x0, x - R); y0 = Math.min(y0, y - R); z0 = Math.min(z0, z - R); x1 = Math.max(x1, x + R); y1 = Math.max(y1, y + R); z1 = Math.max(z1, z + R);
    return [x, y, z, R];
  });
  if (!S.length) return [0, 0, 0, 0];
  const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, cz = (z0 + z1) / 2;
  let r = 0; for (const [x, y, z, R] of S) r = Math.max(r, Math.hypot(x - cx, y - cy, z - cz) + R);
  return [cx, cy, cz, r];
}

/** Writes the world sphere of an item placed by matrix m (at offset o) into out[i*4]. */
export function placeReach(out, i, m, o, [x, y, z, r]) {
  out[i * 4] = m[o] * x + m[o + 4] * y + m[o + 8] * z + m[o + 12];
  out[i * 4 + 1] = m[o + 1] * x + m[o + 5] * y + m[o + 9] * z + m[o + 13];
  out[i * 4 + 2] = m[o + 2] * x + m[o + 6] * y + m[o + 10] * z + m[o + 14];
  const s = Math.max(Math.hypot(m[o], m[o + 1], m[o + 2]), Math.hypot(m[o + 4], m[o + 5], m[o + 6]));
  out[i * 4 + 3] = r * s + 0.25;
}

const IDENT = new THREE.Matrix4();

/** Collects models per material, then builds one mesh for each. */
export function createMulti(root, items, tint = false) {
  const bins = new Map(), meshes = [];
  const inst = canInstance(ctx.renderer);
  // per item: bounding sphere of the drawn model, and whether it may cast
  let B = null, noCast = null;
  const passes = new Map();
  let gen = 0, cull = true;
  const fr = new THREE.Frustum(), pm = new THREE.Matrix4();

  const bin = (mat, depth, cast, reflect, name, receive) => {
    const key = `${mat.id}|${depth ? depth.id : 0}|${cast ? 1 : 0}|${reflect ? 1 : 0}|${receive ? 1 : 0}`;
    let b = bins.get(key); if (!b) bins.set(key, (b = { mat, depth, cast, reflect, receive, name, geos: [], max: 0, parts: [] }));
    return b;
  };

  function makeList(b) {
    const nd = inst ? Math.min(b.parts.length, b.max) : b.max;
    const rows = Math.max(1, Math.ceil((b.max + (inst ? nd : 0)) / IW));
    const ids = new Uint32Array(IW * rows);
    const tex = new THREE.DataTexture(ids, IW, rows, THREE.RedIntegerFormat, THREE.UnsignedIntType);
    tex.needsUpdate = true;
    return { tex, ids, starts: new Int32Array(nd), counts: new Int32Array(nd), inst: inst ? new Int32Array(nd) : null, n: 0, extra: 0, ver: -1, sig: -1 };
  }

  // The pass a camera draws. Its version changes whenever its frustum or the selection does.
  function passFor(cam, shadow) {
    let P = passes.get(cam);
    if (!P) {
      if (passes.size >= 8) { passes.clear(); for (const b of meshes) for (const L of b.lists) if (L) L.ver = -1; }
      passes.set(cam, (P = { i: passes.size, shadow, e: new Float64Array(16).fill(NaN), pl: new Float32Array(24), ver: 0, gen: -1, frame: -1 }));
    }
    const f = ctx.renderer.info.render.frame;
    if (P.frame === f && P.gen === gen) return P;
    P.frame = f;
    const e = pm.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse).elements;
    let same = true;
    for (let i = 0; i < 16; i++) if (P.e[i] !== e[i]) { same = false; P.e[i] = e[i]; }
    if (!same) {
      fr.setFromProjectionMatrix(pm, cam.coordinateSystem, cam.reversedDepth);
      for (let i = 0; i < 6; i++) { const p = fr.planes[i]; P.pl[i * 4] = p.normal.x; P.pl[i * 4 + 1] = p.normal.y; P.pl[i * 4 + 2] = p.normal.z; P.pl[i * 4 + 3] = p.constant; }
    }
    if (!same || P.gen !== gen) { P.gen = gen; P.ver++; }
    return P;
  }

  function fill(b, L, P) {
    const { sel, selP, cnt, at, order, keep, keepP, parts } = b, pl = P.pl, skip = P.shadow ? noCast : null;
    let n = 0, nd = 0, sig = 0;
    for (let k = 0; k < b.n; k++) {
      const i = sel[k];
      if (skip && skip[i]) continue;
      if (cull) {
        const o = i * 4, x = B[o], y = B[o + 1], z = B[o + 2], r = B[o + 3];
        let p = 0;
        for (; p < 24; p += 4) if (pl[p] * x + pl[p + 1] * y + pl[p + 2] * z + pl[p + 3] < -r) break;
        if (p < 24) continue;
      }
      const q = selP[k];
      keep[n] = i; keepP[n++] = q;
      sig = (Math.imul(sig, 31) + i * 7 + q + 1) | 0;
      if (cnt[q]++ === 0) order[nd++] = q;
    }
    sig = sig * 65536 + n;
    L.ver = P.ver;
    if (sig === L.sig) { for (let d = 0; d < nd; d++) cnt[order[d]] = 0; return; }
    L.sig = sig;
    const ids = L.ids;
    if (inst) {
      let o = nd, extra = 0;
      for (let d = 0; d < nd; d++) {
        const q = order[d], p = parts[q], c = cnt[q];
        L.starts[d] = p.start; L.counts[d] = p.count; L.inst[d] = c;
        ids[d] = o; at[q] = o; o += c; extra += p.count * (c - 1); cnt[q] = 0;
      }
      for (let k = 0; k < n; k++) ids[at[keepP[k]]++] = keep[k];
      L.n = nd; L.extra = extra;
    } else {
      for (let d = 0; d < nd; d++) cnt[order[d]] = 0;
      for (let k = 0; k < n; k++) { const p = parts[keepP[k]]; L.starts[k] = p.start; L.counts[k] = p.count; ids[k] = keep[k]; }
      L.n = n;
    }
    if (n) L.tex.needsUpdate = true;
  }

  function use(b, r, cam, shadow) {
    const P = passFor(cam, shadow), m = b.mesh;
    const L = b.lists[P.i] || (b.lists[P.i] = makeList(b));
    if (L.ver !== P.ver) fill(b, L, P);
    m._multiDrawStarts = L.starts; m._multiDrawCounts = L.counts; m._multiDrawCount = m._subDraws = L.n; m._indirectTexture = L.tex;
    if (inst) arm(r, L);
  }

  return {
    /** Returns a handle for add(). */
    part(geo, mat, depth, cast, reflect, name, max, receive = true) {
      const b = bin(mat, depth, cast, reflect, name, receive), p = { b, i: b.geos.length, start: 0, count: 0 };
      b.geos.push(geo); b.max += max; b.parts.push(p);
      return p;
    },
    /** bounds: per item [x, y, z, r] in the same order as the item texture. */
    bind(t, bounds) {
      items.value = t.value; B = bounds; noCast = new Uint8Array(bounds.length / 4);
      for (const b of meshes) b.mesh._matricesTexture = t.value;
    },
    build() {
      for (const b of bins.values()) {
        const { geo, ranges } = merge(b.geos);
        b.parts.forEach((p, i) => Object.assign(p, ranges[i]));
        const np = b.parts.length;
        Object.assign(b, { sel: new Int32Array(b.max), selP: new Int32Array(b.max), keep: new Int32Array(b.max), keepP: new Int32Array(b.max), cnt: new Int32Array(np), at: new Int32Array(np), order: new Int32Array(np), lists: [], n: 0, sig: 0, prev: -1, geos: null });
        const L = (b.lists[0] = makeList(b));
        const m = new THREE.Mesh(geo, adapt(b.mat, items, inst, tint));
        // the fields WebGLRenderer reads from a BatchedMesh
        Object.assign(m, { isBatchedMesh: true, _matricesTexture: items.value, _indirectTexture: L.tex, _colorsTexture: null, _multiDrawStarts: L.starts, _multiDrawCounts: L.counts, _multiDrawCount: 0, _subDraws: 0, _multiDrawBytesPerElement: 4 });
        m._lists = b.lists;
        m.name = 'nature-' + b.name; m.frustumCulled = false; m.matrixAutoUpdate = false; m.visible = false;
        m.castShadow = !!b.cast; m.receiveShadow = !!b.receive;
        if (b.cast) m.customDepthMaterial = adapt(b.depth || plainDepth(), items, inst, false);
        m.raycast = () => {};
        if (!b.reflect) m.userData.noReflect = true;
        m.onBeforeRender = b.reflect ? (r, s, cam) => use(b, r, cam, false) : (r, s, cam) => {
          // batches assembled after the mirror last scanned for noReflect stay out of it too
          if (cam.userData.waterReflection) m._multiDrawCount = m._subDraws = 0; else use(b, r, cam, false);
        };
        m.onBeforeShadow = (r, o, cam, scam) => use(b, r, scam, true);
        if (inst) m.onAfterRender = m.onAfterShadow = disarm;
        b.mesh = m;
        root.add(m); meshes.push(b);
      }
    },
    begin() { for (const b of meshes) { b.n = 0; b.sig = 0; } },
    add(p, i) {
      const b = p.b, n = b.n++;
      b.sel[n] = i; b.selP[n] = p.i;
      b.sig = (Math.imul(b.sig, 31) + i * 7 + p.i + 1) | 0;
    },
    /** Keeps item i out of the shadow passes until castAll(). */
    noShadow(i) { noCast[i] = 1; gen++; },
    castAll() { if (noCast) { noCast.fill(0); gen++; } },
    end() {
      let calls = 0;
      const c = root.matrixWorld.equals(IDENT);
      if (c !== cull) { cull = c; gen++; }
      for (const b of meshes) {
        const n = b.n, sig = n * 7919 + b.sig;
        b.mesh.visible = n > 0; if (n) calls++;
        if (sig !== b.prev) { b.prev = sig; gen++; }
      }
      return calls;
    },
    dispose() {
      for (const b of meshes) { b.mesh.geometry.dispose(); b.mesh.material.dispose(); b.mesh.customDepthMaterial?.dispose(); for (const L of b.lists) L?.tex.dispose(); }
      items.value.dispose(); passes.clear();
    },
  };
}
