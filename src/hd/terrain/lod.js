import * as THREE from 'three';
import { QUALITY } from '../shared.js';
import { KNOBS } from '../gfx/knobs.js';
import { createBatch } from './batch.js';
import { mirrorReach } from '../water/reflect.js';

// Chunked terrain with distance LOD for large fields. Each chunk owns one vertex buffer and
// swaps index buffers; skirts hide cracks between neighbours of different detail.

const LEVELS = [1, 2, 4, 8];

function axis(a, b, s) { const out = []; for (let i = a; i < b; i += s) out.push(i); out.push(b); return out; }

/**
 * cut: [x0, z0, x1, z1] rectangle left empty (another terrain covers it).
 * alt: { box, material } chunks touching box use another material and finer levels.
 */
export function buildLodChunks(F, G, material, { size = 64, cut = null, alt = null } = {}) {
  const { nx, nz, H, x0, z0, step } = F, { NX, NY, NZ } = G;
  const group = new THREE.Group(); group.name = 'terrain';
  // Split so that chunk borders land on the cut rectangle.
  const splits = (n, o, marks) => {
    const fixed = [0, n - 1, ...marks.map((m) => Math.round((m - o) / step)).filter((i) => i > 0 && i < n - 1)].sort((a, b) => a - b), out = [0];
    for (let q = 0; q < fixed.length - 1; q++) { const a = fixed[q], len = fixed[q + 1] - a, c = Math.max(1, Math.round(len / size)); for (let i = 1; i <= c; i++) out.push(a + Math.round((i * len) / c)); }
    return out;
  };
  const xs = splits(nx, x0, cut ? [cut[0], cut[2]] : []), zs = splits(nz, z0, cut ? [cut[1], cut[3]] : []);
  const chunks = [];
  for (let cj = 0; cj < zs.length - 1; cj++) for (let ci = 0; ci < xs.length - 1; ci++) {
    const i0 = xs[ci], i1 = xs[ci + 1], j0 = zs[cj], j1 = zs[cj + 1];
    const mx = x0 + ((i0 + i1) / 2) * step, mz = z0 + ((j0 + j1) / 2) * step;
    if (cut && mx > cut[0] && mx < cut[2] && mz > cut[1] && mz < cut[3]) continue;
    const w = i1 - i0 + 1, h = j1 - j0 + 1, rim = 2 * (w + h), nv = w * h + rim;
    const pa = new THREE.BufferAttribute(new Float32Array(nv * 3), 3), na = new THREE.BufferAttribute(new Float32Array(nv * 3), 3);
    const pos = pa.array, nor = na.array;
    let lo = 1e9, hi = -1e9;
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const k = (j0 + j) * nx + i0 + i, o = (j * w + i) * 3, y = H[k];
      pos[o] = x0 + (i0 + i) * step; pos[o + 1] = y; pos[o + 2] = z0 + (j0 + j) * step;
      nor[o] = NX[k]; nor[o + 1] = NY[k]; nor[o + 2] = NZ[k];
      if (y < lo) lo = y; if (y > hi) hi = y;
    }
    // skirt vertices: top row, bottom row, left column, right column
    const edge = [ (i) => i, (i) => (h - 1) * w + i, (j) => j * w, (j) => j * w + w - 1 ];
    const skirt = [w * h, w * h + w, w * h + 2 * w, w * h + 2 * w + h];
    for (let e = 0; e < 4; e++) for (let i = 0; i < (e < 2 ? w : h); i++) {
      const a = edge[e](i) * 3, b = (skirt[e] + i) * 3;
      pos[b] = pos[a]; pos[b + 1] = pos[a + 1] - 4; pos[b + 2] = pos[a + 2];
      nor[b] = nor[a]; nor[b + 1] = nor[a + 1]; nor[b + 2] = nor[a + 2];
    }
    // geometric error of each coarser level
    const err = LEVELS.map((s) => {
      if (s === 1) return 0;
      let m = 0, sum = 0, c = 0;
      for (let j = 0; j < h - 1; j += s) for (let i = 0; i < w - 1; i += s) {
        const ib = Math.min(w - 1, i + s), jb = Math.min(h - 1, j + s);
        const A = pos[(j * w + i) * 3 + 1], B = pos[(j * w + ib) * 3 + 1], C = pos[(jb * w + i) * 3 + 1], D = pos[(jb * w + ib) * 3 + 1];
        const st = s > 2 ? 2 : 1;
        for (let v = j; v < jb; v += st) for (let u = i + (v & 1); u < ib; u += st) {
          const fu = (u - i) / (ib - i), fv = (v - j) / (jb - j);
          const d = Math.abs(pos[(v * w + u) * 3 + 1] - ((A + (B - A) * fu) * (1 - fv) + (C + (D - C) * fu) * fv));
          if (d > m) m = d; sum += d; c++;
        }
      }
      return Math.max(m * 0.35, (sum / c) * 2);
    });
    const box = new THREE.Box3(new THREE.Vector3(x0 + i0 * step, lo - 4, z0 + j0 * step), new THREE.Vector3(x0 + i1 * step, hi, z0 + j1 * step));
    const sphere = box.getBoundingSphere(new THREE.Sphere());
    const geos = [];
    const build = (l) => {
      if (geos[l]) return geos[l];
      const s = LEVELS[l], U = axis(0, w - 1, s), V = axis(0, h - 1, s), pos = pa.array;
      const idx = new (nv > 65535 ? Uint32Array : Uint16Array)(((U.length - 1) * (V.length - 1) + 2 * (U.length + V.length)) * 6);
      let q = 0;
      for (let j = 0; j < V.length - 1; j++) for (let i = 0; i < U.length - 1; i++) {
        const a = V[j] * w + U[i], d = V[j] * w + U[i + 1], b = V[j + 1] * w + U[i], c = V[j + 1] * w + U[i + 1];
        if (Math.abs(pos[a * 3 + 1] - pos[c * 3 + 1]) < Math.abs(pos[b * 3 + 1] - pos[d * 3 + 1])) { idx[q++] = a; idx[q++] = b; idx[q++] = c; idx[q++] = a; idx[q++] = c; idx[q++] = d; }
        else { idx[q++] = a; idx[q++] = b; idx[q++] = d; idx[q++] = b; idx[q++] = c; idx[q++] = d; }
      }
      for (let e = 0; e < 4; e++) {
        const L = e < 2 ? U : V, flip = e === 0 || e === 3;
        for (let i = 0; i < L.length - 1; i++) {
          const a = edge[e](L[i]), b = edge[e](L[i + 1]), c = skirt[e] + L[i], d = skirt[e] + L[i + 1];
          if (flip) { idx[q++] = a; idx[q++] = b; idx[q++] = c; idx[q++] = b; idx[q++] = d; idx[q++] = c; }
          else { idx[q++] = a; idx[q++] = c; idx[q++] = b; idx[q++] = b; idx[q++] = c; idx[q++] = d; }
        }
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', pa); g.setAttribute('normal', na);
      g.setIndex(new THREE.BufferAttribute(idx.subarray(0, q), 1));
      g.boundingBox = box; g.boundingSphere = sphere;
      return (geos[l] = g);
    };
    const inAlt = alt && box.max.x > alt.box[0] && box.min.x < alt.box[2] && box.max.z > alt.box[1] && box.min.z < alt.box[3];
    const mesh = new THREE.Mesh(build(2), inAlt ? alt.material : material);
    mesh.receiveShadow = true; mesh.matrixAutoUpdate = false;
    group.add(mesh);
    chunks.push({ mesh, box, err, build, l: 2, k: inAlt ? 0.6 : 1, ci, cj, merged: false, far: 2, sphere, pa, na, cells: (w - 1) * (h - 1) });
  }

  const tol = 0.006 / Math.sqrt(QUALITY.k), near = 30 * Math.sqrt(QUALITY.k);

  // Distant chunks of the same material settle on a coarse level together, in blocks of 3 x 3.
  const blocks = new Map();
  for (const c of chunks) {
    const key = `${Math.floor(c.ci / 3)},${Math.floor(c.cj / 3)},${c.k}`;
    if (!blocks.has(key)) blocks.set(key, { list: [], box: new THREE.Box3(), on: false });
    const b = blocks.get(key); b.list.push(c); b.box.union(c.box);
    c.far = c.err[3] <= 190 * tol * c.k ? 3 : 2;
  }

  // Every chunk of one material is drawn in a single call.
  const show = (c, l) => { c.mesh.geometry = c.build(l); c.part.key = l; };
  for (const mat of new Set(chunks.map((c) => c.mesh.material))) {
    const list = chunks.filter((c) => c.mesh.material === mat);
    let nv = 0, cells = 0;
    for (const c of list) { nv += c.pa.count; cells += c.cells; }
    const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3);
    // room for the coarser levels of every chunk and the finest level of those nearby
    const B = createBatch(group, mat, pos, nor, Math.ceil(cells * 6 * 0.45) + 400000);
    let v = 0;
    for (const c of list) {
      const n = c.pa.count * 3;
      pos.set(c.pa.array, v * 3); nor.set(c.na.array, v * 3);
      c.pa.array = pos.subarray(v * 3, v * 3 + n); c.na.array = nor.subarray(v * 3, v * 3 + n);
      const p = (c.part = B.add({ mesh: c.mesh, box: c.box, sphere: c.sphere, base: v, key: c.l, source: () => c.build(p.key).index.array }));
      v += c.pa.count;
    }
  }

  const cam = new THREE.Vector3(), last = new THREE.Vector3(1e9, 0, 0);
  let reach = 1;
  function update(p) {
    if (p.distanceToSquared(last) < 4 && reach === KNOBS.dist) return;
    last.copy(p); reach = KNOBS.dist;
    for (const b of blocks.values()) {
      if (b.list.length < 3) continue;
      const on = b.box.distanceToPoint(p) > (b.on ? 170 : 190) * (b.list[0].k < 1 ? 1.6 : 1);
      if (on === b.on) continue;
      b.on = on;
      for (const c of b.list) { c.merged = on; show(c, on ? c.far : c.l); }
    }
    for (const c of chunks) {
      if (c.merged) continue;
      const d = c.box.distanceToPoint(p) / reach;
      let l = 0;
      // allow a fixed screen-space error; never coarsen the ground right around the viewer
      const budget = (d * tol + (d > near ? 0.05 : 0.012)) * c.k;
      while (l < LEVELS.length - 1 && c.err[l + 1] <= budget * (l < c.l ? 1.15 : 0.9)) l++;
      if (d > 450) l = Math.max(l, 2);
      if (l !== c.l) { c.l = l; show(c, l); }
    }
  }
  let hooked = null;
  function hook() {
    let s = group; while (s.parent) s = s.parent;
    if (!s.isScene || s === hooked) return;
    hooked = s; const prev = s.onBeforeRender;
    s.onBeforeRender = function (r, sc, camera, ...rest) {
      if (!camera.userData.waterReflection) update(cam.setFromMatrixPosition(camera.matrixWorld));
      prev.call(this, r, sc, camera, ...rest);
    };
  }
  group.addEventListener('added', hook);
  // The parent may not be in a scene yet when we are added, so also check from the first draw.
  for (const m of group.children) if (m.isBatchedMesh) {
    const draw = m.onBeforeRender;
    m.onBeforeRender = (r, sc, camera, ...rest) => {
      if (!hooked && !camera.userData.waterReflection) { hook(); update(cam.setFromMatrixPosition(camera.matrixWorld)); }
      draw(r, sc, camera, ...rest);
    };
  }
  group.userData.update = (camera) => { if (camera) update(camera.position); };
  // The mirror pass uses coarser chunks and none far away.
  group.userData.mirror = (on, p) => {
    const k = mirrorReach();
    for (const c of chunks) {
      if (c.merged) { c.mesh.visible = !on || c.k < 1; continue; }
      if (on) { c.mesh.visible = c.box.distanceToPoint(p) < (c.k < 1 ? 300 : 160) * k; show(c, Math.min(3, c.l + (k < 1 ? 2 : 1))); }
      else { c.mesh.visible = true; show(c, c.l); }
    }
  };
  return group;
}
