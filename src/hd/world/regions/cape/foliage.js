import * as THREE from 'three';
import { LeafGeo, V, lin } from '../../../nature/geo.js';
import { TILE } from '../../../nature/atlas.js';
import { getMaterials } from '../../../nature/materials.js';
import { rng, noise } from '../../../../core.js';
import { Q, TAU } from './kit.js';

const DENS = Math.min(1.2, 0.5 + 0.5 * Q);

/** Wrap merged geometry for the instanced nature materials. */
export function natureMesh(g, mat, depth, aI, name) {
  g.setAttribute('aI', new THREE.InstancedBufferAttribute(new Float32Array(aI), 4));
  const m = new THREE.InstancedMesh(g, mat, 1);
  m.setMatrixAt(0, new THREE.Matrix4()); m.setColorAt(0, new THREE.Color(1, 1, 1));
  if (depth) m.customDepthMaterial = depth;
  m.castShadow = true; m.receiveShadow = true; m.matrixAutoUpdate = false;
  m.computeBoundingSphere(); m.boundingSphere.radius += 1; m.name = name;
  return m;
}

// Clipped hedges, topiary and climbing plants drawn with the same leaf material as the surrounding trees.
export class Foliage {
  constructor() { this.L = new LeafGeo(); this.R = rng(4242); this.L.pal = 7; }
  card(p, n, size, ao, bias, tile, sw = 0.03) {
    const R = this.R;
    this.L.card(p, n, size * (0.85 + R() * 0.3), R() * TAU, tile ?? (R() < 0.5 ? TILE.leaf : TILE.leaf2), { ph: R(), sw, ao, bias, bend: 0.4, flip: R() < 0.5 });
  }
  bloom(p, n, col, size = 0.32) {
    const L = this.L, keep = L.pal; L.pal = 0; L.col = lin(col);
    L.card(p, n, size, this.R() * 6, TILE.bloom2, { ph: this.R(), sw: 0.04, ao: 1, bias: 0.2, bend: 0.2 });
    L.pal = keep;
  }
  pick(a) { return a[(this.R() * a.length) | 0]; }

  /** A clipped hedge between two points: a solid core dressed in small leaf clusters. */
  hedge(a, b, gy, { h = 1.2, w = 1.0, flowers = null, pal = 7, nf = 0.1 } = {}) {
    const L = this.L, R = this.R; L.pal = pal;
    const [x0, z0] = a, [x1, z1] = b, len = Math.hypot(x1 - x0, z1 - z0), dx = (x1 - x0) / len, dz = (z1 - z0) / len;
    const ext = 0.25, total = len + ext * 2, hw = w / 2;
    // cross-section from one foot over the top to the other
    const sec = [[1, -0.15], [1, 0.55], [0.93, 0.86], [0.65, 1], [-0.65, 1], [-0.93, 0.86], [-1, 0.55], [-1, -0.15]];
    const nrm = [[1, 0.3], [1, 0.45], [0.75, 0.8], [0.25, 1], [-0.25, 1], [-0.75, 0.8], [-1, 0.45], [-1, 0.3]];
    const at = (t) => { const d = -ext + t * total; return [x0 + dx * d, z0 + dz * d]; };
    const hh = (x, z) => h + (noise(x * 0.4, z * 0.4) - 0.5) * 0.08;
    const rows = Math.max(1, Math.ceil(total / 1.5)), ts = [0, ...Array.from({ length: rows + 1 }, (_, i) => (0.15 + ((total - 0.3) * i) / rows) / total), 1];
    let prev = null;
    ts.forEach((t, i) => {
      const [x, z] = at(t), y = gy(x, z), H = hh(x, z), end = i === 0 ? -1 : i === ts.length - 1 ? 1 : 0, k = end ? 0.55 : 0.85;
      const row = sec.map(([s, u], j) => {
        const n = V(-dz * nrm[j][0] + dx * end, nrm[j][1], dx * nrm[j][0] + dz * end).normalize();
        return L.sv(V(x - dz * s * hw * k, y + u * H * (end ? 0.8 : 0.92), z + dx * s * hw * k), n, 0, 0, 0.6 + 0.3 * Math.max(0, u), -0.05);
      });
      if (prev) for (let j = 0; j < row.length - 1; j++) L.quad(prev[j], prev[j + 1], row[j + 1], row[j]);
      if (end) for (let j = 1; j < row.length - 1; j++) L.tri(row[0], row[j], row[j + 1]);
      prev = row;
    });
    const cs = 0.56 / Math.sqrt(DENS), n = Math.round(((total * (2 * h + w)) / 0.15) * DENS);
    for (let i = 0; i < n; i++) {
      const j = Math.min(6, (R() * 7) | 0), f = R();
      const s = sec[j][0] + (sec[j + 1][0] - sec[j][0]) * f, u = Math.max(0.08, sec[j][1] + (sec[j + 1][1] - sec[j][1]) * f);
      const ns = nrm[j][0] + (nrm[j + 1][0] - nrm[j][0]) * f, nu = nrm[j][1] + (nrm[j + 1][1] - nrm[j][1]) * f;
      const [x, z] = at(0.03 + R() * 0.94), y = gy(x, z), H = hh(x, z);
      const p = V(x - dz * s * hw * 0.95, y + u * H * 0.97, z + dx * s * hw * 0.95), nn = V(-dz * ns, nu + 0.1, dx * ns).normalize();
      this.card(p, nn, cs, 0.75 + 0.25 * Math.min(1, u * 1.2), (u - 0.5) * 0.16);
      if (flowers && u > 0.3 && R() < nf) this.bloom(p.clone().addScaledVector(nn, 0.2), nn, this.pick(flowers), 0.3);
    }
    for (const e of [-1, 1]) {
      const [x, z] = at(e < 0 ? 0.02 : 0.98), y = gy(x, z);
      for (let i = 0; i < 16 * DENS; i++) { const s = R() * 1.6 - 0.8, u = 0.1 + R() * 0.85; this.card(V(x - dz * s * hw, y + u * h, z + dx * s * hw), V(dx * e - dz * s * 0.5, 0.3, dz * e + dx * s * 0.5).normalize(), cs, 0.75 + 0.25 * u, (u - 0.5) * 0.16); }
    }
  }

  core(x, y, z, rx, ry, rz, cone) {
    const L = this.L, n = 8, m = 5, base = L.count;
    for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) {
      const a = (i / n) * TAU, t = j / m;
      let d, p;
      if (cone) { d = V(Math.cos(a), 0.45, Math.sin(a)).normalize(); const r = rx * (1 - t); p = V(x + Math.cos(a) * r, y + t * ry, z + Math.sin(a) * r); }
      else { const v = -0.9 + t * 1.9, s = Math.sqrt(Math.max(0, 1 - v * v)); d = V(Math.cos(a) * s, v, Math.sin(a) * s); p = V(x + d.x * rx, y + d.y * ry, z + d.z * rz); }
      L.sv(p, d, 0, 0, 0.65 + 0.25 * t, -0.05);
      if (i && j) { const q = base + j * (n + 1) + i; L.quad(q - n - 2, q - n - 1, q, q - 1); }
    }
  }

  /** Rounded topiary ball, shrub or cone. */
  topiary(x, y, z, r, { h = r, rz = r, cone = false, flowers = null, pal = 2, every = 4, bs = 0.28, size } = {}) {
    const L = this.L, R = this.R; L.pal = pal;
    const cs = size ?? Math.min(0.6, 0.22 + r * 0.42);
    const area = cone ? Math.PI * r * h : 4 * Math.PI * r * (r + h) * 0.45;
    const n = Math.max(10, Math.round((area / (cs * cs * 0.38)) * DENS));
    this.core(x, y, z, r * 0.82, cone ? h * 0.92 : h * 0.82, rz * 0.82, cone);
    for (let i = 0; i < n; i++) {
      const a = i * 2.39996, t = (i + 0.5) / n;
      let d, p, f;
      if (cone) { const q = 1 - Math.sqrt(1 - t), rr = r * (1 - q) * 0.9; d = V(Math.cos(a), 0.5, Math.sin(a)).normalize(); p = V(x + Math.cos(a) * rr, y + q * h, z + Math.sin(a) * rr); f = q; }
      else { const v = 1 - 1.6 * t, s = Math.sqrt(Math.max(0, 1 - v * v)); d = V(Math.cos(a) * s, v, Math.sin(a) * s); p = V(x + d.x * r * 0.92, y + d.y * h * 0.92, z + d.z * rz * 0.92); f = v * 0.5 + 0.5; }
      this.card(p, V(d.x, d.y + 0.15, d.z).normalize(), cs / Math.sqrt(DENS) * (cone ? 1 - f * 0.4 : 1), 0.72 + 0.28 * f, (f - 0.45) * 0.2);
      if (flowers && i % every === 0) this.bloom(p.clone().addScaledVector(d, cs * 0.4), d, flowers[((R() * flowers.length) | 0)], bs);
    }
  }

  /** Foliage clump around a point, for climbing plants. */
  clump(x, y, z, r, flowers, { n = 6, nb = 2, pal = 7, bs = 0.32 } = {}) {
    const R = this.R; this.L.pal = pal;
    this.L.card(V(x, y, z), V(0, 1, 0), r * 1.5, R() * 6, TILE.leafDense, { ph: R(), sw: 0.02, ao: 0.7, bias: -0.1, bend: 0.6 });
    for (let i = 0; i < n; i++) { const d = V(R() - 0.5, R() - 0.4, R() - 0.5).normalize(); this.card(V(x + d.x * r * 0.6, y + d.y * r * 0.6, z + d.z * r * 0.6), d, r * 1.25, 0.9, 0.02); }
    if (flowers) for (let i = 0; i < nb; i++) { const d = V(R() - 0.5, R() * 0.8 - 0.2, R() - 0.5).normalize(); this.bloom(V(x + d.x * r, y + d.y * r, z + d.z * r), d, this.pick(flowers), bs); }
  }

  /** Trailing strand of leaves and blossoms hanging from a point. */
  trail(x, y, z, len, nx, nz, flowers, r = 0.22) {
    const R = this.R, n = Math.max(2, Math.round(len / (r * 0.9)));
    this.L.pal = 7;
    for (let i = 0; i < n; i++) {
      const t = i / n, o = Math.sin(t * 5 + x) * r * 0.5, p = V(x - nz * o + nx * 0.05, y - t * len, z + nx * o + nz * 0.05), d = V(nx, 0.5, nz).normalize();
      this.card(p, d, r * 2 * (1 - t * 0.5), 0.9, 0, undefined, 0.03 + t * 0.08);
      if (flowers && R() < 0.4) this.bloom(p.clone().addScaledVector(d, r * 0.6), d, this.pick(flowers), r * 1.1);
    }
  }

  build() {
    if (!this.L.count) return null;
    const M = getMaterials(), m = natureMesh(this.L.build(), M.leaf, M.leafD, [0.3, 0.45, 0, 0.4], 'cape-hedges');
    m.userData.noReflect = true;
    return m;
  }
}
