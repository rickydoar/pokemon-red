import * as THREE from 'three';
import { LeafGeo, V, lin } from '../../../nature/geo.js';
import { TILE } from '../../../nature/atlas.js';
import { getMaterials } from '../../../nature/materials.js';
import { rng, noise } from '../../../../core.js';
import { Q, TAU } from './kit.js';

// Clipped hedges and topiary drawn with the same leaf material as the surrounding trees.
export class Foliage {
  constructor() { this.L = new LeafGeo(); this.R = rng(4242); this.L.pal = 7; }
  card(p, n, size, ao, bias, tile) {
    const R = this.R;
    this.L.card(p, n, size * (0.85 + R() * 0.3), R() * TAU, tile ?? (R() < 0.5 ? TILE.leaf : TILE.leaf2), { ph: R(), sw: 0.04, ao, bias, bend: 0.45, flip: R() < 0.5 });
  }
  bloom(p, n, col, size = 0.34) {
    const L = this.L, keep = L.pal; L.pal = 0; L.col = lin(col);
    L.card(p, n, size, this.R() * 6, TILE.bloom2, { ph: this.R(), sw: 0.05, ao: 1, bias: 0.2, bend: 0.2 });
    L.pal = keep;
  }
  /** A clipped hedge along a polyline. */
  hedge(pts, gy, { h = 1.25, w = 1.0, flowers = null, pal = 7 } = {}) {
    const L = this.L, R = this.R; L.pal = pal;
    const dens = Math.min(1.2, 0.5 + 0.5 * Q), cs = 0.62 / Math.sqrt(dens);
    for (let i = 0; i < pts.length - 1; i++) {
      const [x0, z0] = pts[i], [x1, z1] = pts[i + 1], len = Math.hypot(x1 - x0, z1 - z0), dx = (x1 - x0) / len, dz = (z1 - z0) / len;
      const steps = Math.max(1, Math.round(len / 0.7));
      for (let k = 0; k <= steps; k++) {
        const t = k / steps, x = x0 + (x1 - x0) * t, z = z0 + (z1 - z0) * t, y = gy(x, z);
        const hh = h + (noise(x * 0.3, z * 0.3) - 0.5) * 0.15;
        // solid core
        L.card(V(x, y + hh * 0.5, z), V(0, 1, 0), hh * 0.95, R() * 0.5, TILE.leafDense, { ph: R(), sw: 0.02, ao: 0.6, bias: -0.15, bend: 0.6 });
        const n = Math.round(13 * dens);
        for (let j = 0; j < n; j++) {
          // sample the rounded cross-section
          const a = (R() * 1.2 - 0.1) * Math.PI, ca = Math.cos(a), sa = Math.sin(a);
          const sq = (v) => Math.sign(v) * Math.pow(Math.abs(v), 0.6);
          const side = sq(ca) * w * 0.42, up = hh * 0.45 + sq(sa) * hh * 0.5;
          const o = (R() - 0.5) * 0.8;
          const p = V(x + dx * o - dz * side, y + Math.max(0.15, up), z + dz * o + dx * side);
          const nn = V(-dz * ca, sa * 0.9 + 0.25, dx * ca).normalize();
          const f = Math.min(1, up / hh);
          this.card(p, nn, cs, 0.55 + 0.45 * f, (f - 0.6) * 0.2);
          if (flowers && R() < 0.16) this.bloom(p.clone().addScaledVector(nn, 0.22), nn, flowers[(R() * flowers.length) | 0]);
        }
      }
    }
  }
  /** Rounded topiary ball or cone. */
  topiary(x, y, z, r, { h = r, cone = false, flowers = null, pal = 2 } = {}) {
    const L = this.L, R = this.R; L.pal = pal;
    const n = Math.round((26 + r * 40) * Math.min(1.2, 0.5 + 0.5 * Q));
    for (let i = 0; i < 4; i++) L.card(V(x, y + (cone ? (i / 4) * h * 0.8 : 0), z), V(0, 1, 0), r * (cone ? 1.6 - i * 0.35 : 1.5), i, TILE.leafDense, { ph: R(), sw: 0.02, ao: 0.65, bias: -0.12, bend: 0.6 });
    for (let i = 0; i < n; i++) {
      const a = i * 2.39996;
      let d, p;
      if (cone) { const t = (i + 0.5) / n, rr = r * (1 - t) * 0.85; d = V(Math.cos(a), 0.5, Math.sin(a)).normalize(); p = V(x + Math.cos(a) * rr, y + t * h, z + Math.sin(a) * rr); }
      else { const v = 1 - (1.7 * (i + 0.5)) / n, s = Math.sqrt(Math.max(0, 1 - v * v)); d = V(Math.cos(a) * s, v, Math.sin(a) * s); p = V(x + d.x * r * 0.85, y + d.y * h * 0.85, z + d.z * r * 0.85); }
      const f = cone ? (p.y - y) / h : d.y * 0.5 + 0.5;
      this.card(p, d.clone().setY(d.y + 0.15).normalize(), Math.min(0.7, 0.3 + r * 0.45), 0.6 + 0.4 * f, (f - 0.5) * 0.2);
      if (flowers && i % 5 === 0) this.bloom(p.clone().addScaledVector(d, 0.18), d, flowers[i % flowers.length], 0.3);
    }
  }
  /** Foliage clump around a point, for climbing plants. */
  clump(x, y, z, r, flowers) {
    const R = this.R; this.L.pal = 7;
    for (let i = 0; i < 6; i++) { const d = V(R() - 0.5, R() - 0.3, R() - 0.5).normalize(); this.card(V(x + d.x * r * 0.6, y + d.y * r * 0.6, z + d.z * r * 0.6), d, r * 1.3, 0.9, 0.02); }
    if (flowers) for (let i = 0; i < 2; i++) { const d = V(R() - 0.5, R() * 0.6, R() - 0.5).normalize(); this.bloom(V(x + d.x * r, y + d.y * r, z + d.z * r), d, flowers[(R() * flowers.length) | 0], 0.36); }
  }
  build() {
    if (!this.L.count) return null;
    const M = getMaterials(), g = this.L.build();
    g.setAttribute('aI', new THREE.InstancedBufferAttribute(new Float32Array([0.3, 0.5, 0, 0.5]), 4));
    const m = new THREE.InstancedMesh(g, M.leaf, 1);
    m.setMatrixAt(0, new THREE.Matrix4()); m.setColorAt(0, new THREE.Color(1, 1, 1));
    m.customDepthMaterial = M.leafD; m.castShadow = true; m.receiveShadow = true;
    m.computeBoundingSphere(); m.name = 'cape-hedges'; m.userData.noReflect = true;
    return m;
  }
}
