import * as THREE from 'three';
import { batchLater } from './batch.js';

// Splits the field grid into chunks. Every vertex sits exactly on F.H.
export function buildChunks(F, G, material, size = 64) {
  const { nx, nz, H, x0, z0, step } = F, { NX, NY, NZ } = G;
  const group = new THREE.Group();
  group.name = 'terrain';
  const cx = Math.ceil((nx - 1) / size), cz = Math.ceil((nz - 1) / size);
  for (let cj = 0; cj < cz; cj++) for (let ci = 0; ci < cx; ci++) {
    const i0 = Math.round((ci * (nx - 1)) / cx), i1 = Math.round(((ci + 1) * (nx - 1)) / cx);
    const j0 = Math.round((cj * (nz - 1)) / cz), j1 = Math.round(((cj + 1) * (nz - 1)) / cz);
    const w = i1 - i0 + 1, h = j1 - j0 + 1;
    const pos = new Float32Array(w * h * 3), nor = new Float32Array(w * h * 3);
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const k = (j0 + j) * nx + i0 + i, o = (j * w + i) * 3;
      pos[o] = x0 + (i0 + i) * step; pos[o + 1] = H[k]; pos[o + 2] = z0 + (j0 + j) * step;
      nor[o] = NX[k]; nor[o + 1] = NY[k]; nor[o + 2] = NZ[k];
    }
    const idx = new (w * h > 65535 ? Uint32Array : Uint16Array)((w - 1) * (h - 1) * 6);
    let q = 0;
    for (let j = 0; j < h - 1; j++) for (let i = 0; i < w - 1; i++) {
      const a = j * w + i, b = a + w, c = b + 1, d = a + 1;
      // split along the flatter diagonal so cliff edges stay clean
      if (Math.abs(pos[a * 3 + 1] - pos[c * 3 + 1]) < Math.abs(pos[b * 3 + 1] - pos[d * 3 + 1])) {
        idx[q++] = a; idx[q++] = b; idx[q++] = c; idx[q++] = a; idx[q++] = c; idx[q++] = d;
      } else {
        idx[q++] = a; idx[q++] = b; idx[q++] = d; idx[q++] = b; idx[q++] = c; idx[q++] = d;
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    g.setIndex(new THREE.BufferAttribute(idx, 1));
    g.computeBoundingBox(); g.computeBoundingSphere();
    const m = new THREE.Mesh(g, material);
    m.receiveShadow = true; m.matrixAutoUpdate = false;
    group.add(m);
  }
  batchLater(group);
  return group;
}
