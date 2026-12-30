import * as THREE from 'three';
import { ctx } from '../shared.js';

// Draws every model that shares a material in one multi-draw call. Per-item transforms and
// attributes live in a static texture; each frame only the list of visible items changes.

export const canMultiDraw = () => !!ctx.renderer?.extensions?.has?.('WEBGL_multi_draw');

const W = 256; // items per row, 8 texels each: 4 matrix columns, aI, tint

const PARS = /* glsl */`
#include <batching_pars_vertex>
uniform highp sampler2D uNatItems;
mat4 instanceMatrix; vec4 aI; vec3 instanceColor;
vec4 natItem(int i, int k){ return texelFetch(uNatItems, ivec2((i % ${W})*8 + k, i / ${W}), 0); }
void natLoad(){
  int i = int(getIndirectIndex(gl_DrawID) + .5);
  instanceMatrix = mat4(natItem(i,0), natItem(i,1), natItem(i,2), natItem(i,3));
  aI = natItem(i,4); instanceColor = natItem(i,5).xyz;
}
`;

function adapt(src, items) {
  const m = src.isMeshDepthMaterial ? new THREE.MeshDepthMaterial() : new THREE.MeshLambertMaterial();
  for (const k of ['map', 'side', 'alphaTest', 'alphaToCoverage', 'vertexColors', 'shadowSide', 'fog']) if (src[k] !== undefined) m[k] = src[k];
  m.userData = src.userData;
  const key = src.customProgramCacheKey() + '|multi';
  m.customProgramCacheKey = () => key;
  m.onBeforeCompile = (s, r) => {
    src.onBeforeCompile(s, r);
    s.uniforms.uNatItems = items;
    s.vertexShader = s.vertexShader
      .replace(/attribute vec4 aI;/g, '')
      .replace('#include <batching_pars_vertex>', '')
      .replace('#include <common>', '#include <common>\n' + PARS)
      .replace(/void main\(\)\s*\{/, 'void main(){ natLoad();')
      .replace('#include <batching_vertex>', 'mat4 batchingMatrix = instanceMatrix;')
      .replace('#include <color_vertex>', '#include <color_vertex>\n#ifdef USE_COLOR\nvColor.rgb *= instanceColor;\n#endif')
      .replace('{ vec4 hw = vec4(transformed,1.);', '{ vec4 hw = instanceMatrix*vec4(transformed,1.);');
  };
  return m;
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

/** Collects models per material, then builds one mesh for each. */
export function createMulti(root, items) {
  const bins = new Map(), meshes = [];
  const bin = (mat, depth, cast, reflect, name) => {
    const key = `${mat.id}|${depth ? depth.id : 0}|${cast ? 1 : 0}|${reflect ? 1 : 0}`;
    let b = bins.get(key); if (!b) bins.set(key, (b = { mat, depth, cast, reflect, name, geos: [], max: 0, parts: [] }));
    return b;
  };
  return {
    /** Returns a handle with add(itemIndex). */
    part(geo, mat, depth, cast, reflect, name, max) {
      const b = bin(mat, depth, cast, reflect, name), p = { b, i: b.geos.length, start: 0, count: 0 };
      b.geos.push(geo); b.max += max; b.parts.push(p);
      return p;
    },
    bind(t) { items.value = t.value; for (const b of meshes) b.mesh._matricesTexture = t.value; },
    build() {
      for (const b of bins.values()) {
        const { geo, ranges } = merge(b.geos);
        b.parts.forEach((p, i) => Object.assign(p, ranges[i]));
        const side = Math.max(4, Math.ceil(Math.sqrt(b.max)));
        const ids = new THREE.DataTexture(new Uint32Array(side * side), side, side, THREE.RedIntegerFormat, THREE.UnsignedIntType);
        ids.needsUpdate = true;
        const m = new THREE.Mesh(geo, adapt(b.mat, items));
        // the fields WebGLRenderer reads from a BatchedMesh
        Object.assign(m, { isBatchedMesh: true, _matricesTexture: items.value, _indirectTexture: ids, _colorsTexture: null, _multiDrawStarts: new Int32Array(b.max), _multiDrawCounts: new Int32Array(b.max), _multiDrawCount: 0, _multiDrawBytesPerElement: 4 });
        m.name = 'nature-' + b.name; m.frustumCulled = false; m.matrixAutoUpdate = false; m.visible = false;
        m.castShadow = !!b.cast; m.receiveShadow = true;
        if (b.cast) m.customDepthMaterial = adapt(b.depth || plainDepth(), items);
        m.raycast = () => {};
        if (!b.reflect) m.userData.noReflect = true;
        b.mesh = m; b.ids = ids.image.data; b.sig = 0; b.prev = -1; b.geos = null;
        root.add(m); meshes.push(b);
      }
    },
    begin() { for (const b of meshes) { b.mesh._multiDrawCount = 0; b.sig = 0; } },
    add(p, i) {
      const b = p.b, m = b.mesh, n = m._multiDrawCount++;
      m._multiDrawStarts[n] = p.start; m._multiDrawCounts[n] = p.count; b.ids[n] = i;
      b.sig = (Math.imul(b.sig, 31) + i + 1) | 0;
    },
    end() {
      let calls = 0;
      for (const b of meshes) {
        const m = b.mesh, n = m._multiDrawCount, sig = n * 7919 + b.sig;
        m.visible = n > 0; if (n) calls++;
        if (n && sig !== b.prev) m._indirectTexture.needsUpdate = true;
        b.prev = sig;
      }
      return calls;
    },
    dispose() { for (const b of meshes) { b.mesh.geometry.dispose(); b.mesh.material.dispose(); b.mesh.customDepthMaterial?.dispose(); b.mesh._indirectTexture.dispose(); } items.value.dispose(); },
  };
}
