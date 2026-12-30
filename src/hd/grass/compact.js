import * as THREE from 'three';
import { ctx } from '../shared.js';

// Draws the tiles of one grass bucket one by one inside a single multi-draw call. Each tile
// draws only the blades that can be seen: the prefix its distance needs, without the blades
// that stand where the shader would hide them (paths, paving, bare ground).

export const canMultiDraw = () => !!ctx.renderer?.extensions?.has?.('WEBGL_multi_draw');

export const ALL = null; // every blade of the tile may show
const NONE = new Uint16Array(0);

// Lowest mask values at which groundCover() hides grass whatever its noise adds.
const COVER = [0.76, 0.74, 0.8].map((v) => v * 255);
const PAVE = 0.45 * 255;

/** Finds, per tile, the blades of a layer that the shader cannot hide. */
export function liveBlades(F, G, blades, T, tall) {
  const { nx, nz } = F, U = G.uniforms;
  const D = U.uGroundD.value.image.data, M = U.uGroundM.value.image.data, B = U.uFieldB.value.image.data;
  const C = G.biome ? U.uFieldC.value.image.data : null;
  const texs = [U.uGroundD.value, U.uGroundM.value, U.uFieldB.value, U.uFieldC.value];
  const rect = U.uFieldRect.value, sx = (nx - 1) / rect.z, sz = (nz - 1) / rect.w;
  const n = blades.length, rx = new Float32Array(n), rz = new Float32Array(n);
  for (let i = 0; i < n; i++) { rx[i] = blades[i].r[0]; rz[i] = blades[i].r[1]; }
  const tmp = new Uint16Array(n);
  let cache = new Map(), stamp = -1;

  // 0 = every point of the cell may grow grass, 1 = none can, 2 = depends on the point
  const cell = new Uint8Array((nx - 1) * (nz - 1));
  const row = nx * 4;
  function classify(k) {
    const a = k, b = k + 4, c = k + row, d = c + 4;
    const d0 = D[a + 2], d1 = D[b + 2], d2 = D[c + 2], d3 = D[d + 2];
    if (Math.max(d0, d1, d2, d3) <= 2) return 1;
    let mixed = Math.min(d0, d1, d2, d3) <= 3;
    if (tall) {
      const t0 = B[a + 1], t1 = B[b + 1], t2 = B[c + 1], t3 = B[d + 1];
      if (Math.max(t0, t1, t2, t3) < 20) return 1;
      if (Math.min(t0, t1, t2, t3) < 21) mixed = true;
    }
    for (let q = 0; q < 3; q++) {
      const m0 = M[a + q], m1 = M[b + q], m2 = M[c + q], m3 = M[d + q], lim = COVER[q];
      if (Math.min(m0, m1, m2, m3) > lim + 1) return 1;
      if (Math.max(m0, m1, m2, m3) > lim) mixed = true;
    }
    if (C) {
      const p0 = C[a + 3], p1 = C[b + 3], p2 = C[c + 3], p3 = C[d + 3];
      if (Math.min(p0, p1, p2, p3) > PAVE + 1) return 1;
      if (Math.max(p0, p1, p2, p3) > PAVE) mixed = true;
    }
    return mixed ? 2 : 0;
  }
  // Bilinear sample, pushed toward `dir` by more than texture filtering can be off.
  function bound(A, k, u, v, dir) {
    const a = A[k], b = A[k + 4], c = A[k + row], d = A[k + row + 4];
    const s = (a + (b - a) * u) * (1 - v) + (c + (d - c) * u) * v;
    return s + dir * (1.5 + 0.04 * (Math.max(a, b, c, d) - Math.min(a, b, c, d)));
  }
  function dead(k, u, v) {
    if (bound(D, k + 2, u, v, 1) <= 2.5) return true;
    if (tall && bound(B, k + 1, u, v, 1) < 20) return true;
    for (let q = 0; q < 3; q++) if (bound(M, k + q, u, v, -1) >= COVER[q]) return true;
    return !!C && bound(C, k + 3, u, v, -1) >= PAVE;
  }

  function scan(x0, z0, r) {
    const clip = G.clip ? U.uGClip.value : null, keepIn = clip && U.uGClipIn.value > 0, e = 0.01;
    const cw = nx - 1, ch = nz - 1;
    const i0 = Math.max(0, Math.min(cw - 1, Math.floor((x0 - 0.5 - rect.x) * sx))), i1 = Math.max(0, Math.min(cw - 1, Math.floor((x0 + T + 0.5 - rect.x) * sx)));
    const j0 = Math.max(0, Math.min(ch - 1, Math.floor((z0 - 0.5 - rect.y) * sz))), j1 = Math.max(0, Math.min(ch - 1, Math.floor((z0 + T + 0.5 - rect.y) * sz)));
    let any = x0 - 0.5 <= rect.x || z0 - 0.5 <= rect.y || x0 + T + 0.5 >= rect.x + rect.z || z0 + T + 0.5 >= rect.y + rect.w;
    if (clip && !any) {
      const inside = x0 - 0.5 > clip.x && x0 + T + 0.5 < clip.z && z0 - 0.5 > clip.y && z0 + T + 0.5 < clip.w;
      const outside = x0 + T + 0.5 < clip.x || x0 - 0.5 > clip.z || z0 + T + 0.5 < clip.y || z0 - 0.5 > clip.w;
      any = keepIn ? !inside : !outside;
    }
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) if ((cell[j * cw + i] = classify((j * nx + i) * 4))) any = true;
    if (!any) return ALL;
    let m = 0;
    for (let b = 0; b < n; b++) {
      const px = rx[b], pz = rz[b];
      const x = x0 + (r === 0 ? px : r === 1 ? T - pz : r === 2 ? T - px : pz);
      const z = z0 + (r === 0 ? pz : r === 1 ? px : r === 2 ? T - pz : T - px);
      const fx = x - rect.x, fz = z - rect.y;
      if (fx < -e || fz < -e || fx > rect.z + e || fz > rect.w + e) continue;
      if (clip) {
        const g = keepIn ? e : -e;
        if ((x >= clip.x - g && x < clip.z + g && z >= clip.y - g && z < clip.w + g) !== keepIn) continue;
      }
      const gx = Math.max(0, Math.min(cw, fx * sx)), gz = Math.max(0, Math.min(ch, fz * sz));
      const i = Math.min(cw - 1, gx | 0), j = Math.min(ch - 1, gz | 0), s = cell[j * cw + i];
      if (s === 1 || (s === 2 && dead((j * nx + i) * 4, gx - i, gz - j))) continue;
      tmp[m++] = b;
    }
    return m === 0 ? NONE : m > n * 0.94 ? ALL : tmp.slice(0, m);
  }

  return {
    /** Drops cached results when the ground textures changed. Returns true if it did. */
    sync() {
      let s = G.clip ? 1 : 0; for (const t of texs) s += t.version;
      if (s === stamp) return false;
      stamp = s; cache = new Map();
      return true;
    },
    of(id, x, z, r) {
      let l = cache.get(id);
      if (l === undefined) { if (cache.size > 4000) cache.clear(); cache.set(id, (l = scan(x, z, r))); }
      return l;
    },
  };
}

// Number of entries of the ascending list below `need`.
function below(l, need) {
  if (!l.length || l[l.length - 1] < need) return l.length;
  let a = 0, b = l.length;
  while (a < b) { const m = (a + b) >> 1; if (l[m] < need) a = m + 1; else b = m; }
  return a;
}

let ids;
function blankIds() {
  if (!ids) { ids = new THREE.DataTexture(new Uint32Array(1), 1, 1, THREE.RedIntegerFormat, THREE.UnsignedIntType); ids.needsUpdate = true; }
  return ids;
}

/**
 * S: static geometry of `count` blades with `per` indices each. The index buffer holds the full
 * list followed by `slots` lists trimmed for single tiles.
 */
export function tileBatch(S, count, per, maxTiles, slots) {
  const geo = new THREE.BufferGeometry();
  for (const k in S.attrs) geo.setAttribute(k, S.attrs[k]);
  const full = count * per, wide = S.attrs.position.count > 65535, bytes = wide ? 4 : 2;
  slots = Math.min(slots, maxTiles);
  const idx = new (wide ? Uint32Array : Uint16Array)(full * (slots + 1));
  idx.set(S.index.array.subarray(0, full));
  const index = new THREE.BufferAttribute(idx, 1);
  geo.setIndex(index);
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e6);

  const W = 64, rows = Math.ceil(maxTiles / W), data = new Float32Array(W * rows * 4);
  const tex = new THREE.DataTexture(data, W, rows, THREE.RGBAFormat, THREE.FloatType); tex.needsUpdate = true;
  const mesh = new THREE.Mesh(geo);
  // the fields WebGLRenderer reads from a BatchedMesh
  Object.assign(mesh, { isBatchedMesh: true, _matricesTexture: tex, _indirectTexture: blankIds(), _colorsTexture: null, _multiDrawStarts: new Int32Array(maxTiles), _multiDrawCounts: new Int32Array(maxTiles), _multiDrawCount: 0 });
  mesh.raycast = () => {};

  const owner = new Array(slots).fill(null), used = new Int32Array(slots), held = new Map();
  const queue = [];
  let n = 0, frame = 0, dirty = false;

  function claim(list) {
    let s = -1;
    for (let i = 0; i < slots; i++) if (used[i] !== frame && (s < 0 || used[i] < used[s])) { s = i; if (!owner[i]) break; }
    if (s < 0) return -1;
    if (owner[s]) held.delete(owner[s]);
    owner[s] = list; held.set(list, s);
    const src = S.index.array, len = below(list, count);
    let o = full * (s + 1);
    for (let i = 0; i < len; i++) { const f = list[i] * per; for (let q = 0; q < per; q++) idx[o++] = src[f + q]; }
    if (len) { index.addUpdateRange(full * (s + 1), len * per); index.needsUpdate = true; }
    return s;
  }

  return {
    mesh, geo,
    begin() { n = 0; frame++; },
    add(x, z, y, r, need, list) {
      const q = (queue[n] ||= {}); n++;
      q.x = x; q.z = z; q.y = y; q.r = r; q.need = need; q.list = list;
      if (list) { const s = held.get(list); if (s !== undefined) used[s] = frame; }
    },
    end() {
      let c = 0;
      for (let i = 0; i < n; i++) {
        const q = queue[i];
        let start = 0, len = q.need;
        if (q.list) {
          len = below(q.list, q.need);
          if (!len) continue;
          if (len < q.need) {
            let s = held.get(q.list);
            if (s === undefined) s = claim(q.list);
            if (s < 0) len = q.need; else { used[s] = frame; start = full * (s + 1); }
          }
        }
        mesh._multiDrawStarts[c] = start * bytes; mesh._multiDrawCounts[c] = len * per;
        const o = c++ * 4, y = Math.fround(q.y);
        if (data[o] !== q.x || data[o + 1] !== q.z || data[o + 2] !== y || data[o + 3] !== q.r) { data[o] = q.x; data[o + 1] = q.z; data[o + 2] = y; data[o + 3] = q.r; dirty = true; }
      }
      mesh._multiDrawCount = c; mesh.visible = c > 0;
      if (dirty) { tex.needsUpdate = true; dirty = false; }
    },
    dispose() { tex.dispose(); },
  };
}
