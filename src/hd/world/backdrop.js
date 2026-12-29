import * as THREE from 'three';
import { lerp, smooth, fbm } from '../../core.js';
import { toon } from '../shared.js';
import { createHorizon } from '../sky.js';

// Land and mountains beyond the detailed terrain.
export function buildBackdrop(area, F) {
  createHorizon(area.scene, { x: 130, z: -80, radius: 650, height: 260, openSouth: true });
  const ring = [], M = 80, x0 = F.x0, z0 = F.z0, x1 = x0 + F.w, z1 = 280;
  for (let i = 0; i < M; i++) ring.push([lerp(x0, x1, i / M), z0]);
  for (let i = 0; i < M; i++) ring.push([x1, lerp(z0, z1, i / M)]);
  for (let i = 0; i < M; i++) ring.push([lerp(x1, x0, i / M), z1]);
  for (let i = 0; i < M; i++) ring.push([x0, lerp(z1, z0, i / M)]);
  ring.push(ring[0]);
  const rows = [0, 20, 60, 140, 300, 1000], pos = [], col = [], idx = [], c = new THREE.Color(), cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
  for (const [x, z] of ring) {
    const h0 = z > 60 ? -10 : F.height(x, z), dx = (x - cx) / (F.w / 2), dz = (z - cz) / ((z1 - z0) / 2);
    rows.forEach((r, j) => {
      const X = x + dx * r, Z = z + dz * r, sea = smooth(120, 200, Z);
      const y = j ? lerp(h0, lerp(25 + fbm(X * 0.006, Z * 0.006) * 70, -10, sea), smooth(0, 140, r)) : h0 - 0.3;
      pos.push(X, y, Z); c.set(0x4a7a34).multiplyScalar(0.8 + fbm(X * 0.02, Z * 0.02) * 0.5); col.push(c.r, c.g, c.b);
    });
  }
  const n = rows.length;
  for (let i = 0; i < ring.length - 1; i++) for (let j = 0; j < n - 1; j++) { const a = i * n + j, b = a + n; idx.push(a, a + 1, b, b, a + 1, b + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals();
  const m = new THREE.Mesh(g, toon({ vertexColors: true, side: THREE.DoubleSide, soft: 0.4 })); m.userData.noReflect = true; area.scene.add(m);
}
