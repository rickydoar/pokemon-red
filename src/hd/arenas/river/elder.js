import * as THREE from 'three';
import { clamp } from '../../../core.js';
import { QUALITY } from '../../shared.js';
import { makeGreat } from '../../nature/trees.js';
import { getMaterials } from '../../nature/materials.js';
import { TILE } from '../../nature/atlas.js';
import { V } from '../../nature/geo.js';
import { registerSources } from '../../nature/sources.js';
import { ELDER, wx, wz } from './layout.js';

// An ancient cherry: the great tree's frame redressed in blossom.

function instanced(geo, mat, depth, m, sh) {
  geo.setAttribute('aI', new THREE.InstancedBufferAttribute(new Float32Array([0.37, 1, 0, sh]), 4));
  const o = new THREE.InstancedMesh(geo, mat, 1);
  o.setMatrixAt(0, m); o.setColorAt(0, new THREE.Color(1, 1, 1));
  o.castShadow = true; o.receiveShadow = true; o.customDepthMaterial = depth;
  o.computeBoundingSphere(); o.boundingSphere.radius += 3;
  return o;
}

export function buildElder(F) {
  const x = wx(ELDER.u, ELDER.v), z = wz(ELDER.u, ELDER.v), y = F.height(x, z) - 0.2, s = 0.9, r = 1.3;
  const c = Math.cos(r), sn = Math.sin(r);
  const ground = (lx, lz) => clamp((F.height(x + (lx * c + lz * sn) * s * 1.12, z + (-lx * sn + lz * c) * s * 1.12) - y) / (s * 0.78), -4, 3);
  const { wood, leaf } = makeGreat(QUALITY.low ? 1 : 0, ground);

  const swap = { [TILE.leaf]: TILE.bloom, [TILE.leaf2]: TILE.bloom, [TILE.leafDense]: TILE.bloomDense, [TILE.sprig]: TILE.bloom2 };
  const uv = leaf.attributes.uv, d = leaf.attributes.aD, q = leaf.attributes.aQ;
    for (let i = 0; i < uv.count; i += 4) {
    const cu = (uv.getX(i) + uv.getX(i + 2)) / 2, cv = (uv.getY(i) + uv.getY(i + 2)) / 2;
    const t = Math.floor(cu * 4) + Math.floor(cv * 4) * 4, n = swap[t] ?? TILE.bloom;
    const du = ((n % 4) - (t % 4)) / 4, dv = ((n >> 2) - (t >> 2)) / 4;
    for (let k = i; k < i + 4; k++) { uv.setXY(k, uv.getX(k) + du, uv.getY(k) + dv); d.setZ(k, 4); q.setXY(k, q.getX(k) * 1.15, q.getY(k) * 1.15); }
  }
  const col = wood.attributes.color, w = wood.attributes.aW;
  for (let i = 0; i < col.count; i++) { col.setXYZ(i, col.getX(i) * 0.78, col.getY(i) * 0.62, col.getZ(i) * 0.68); w.setZ(i, w.getZ(i) * 0.5); }

  // a broader, lower crown than the oak it borrows its frame from
  const sy = s * 0.78, sx = s * 1.12;
  const M = getMaterials(), m = new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), r), V(sx, sy, sx));
  const g = new THREE.Group(); g.name = 'river-elder';
  g.add(instanced(wood, M.bark, M.barkD, m, 0), instanced(leaf, M.leaf, M.leafD, m, 3));
  registerSources(F, [{ kind: 'blossom', c: V(x, y + 8, z), s: 2 }]);
  return g;
}
