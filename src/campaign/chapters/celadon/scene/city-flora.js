import * as THREE from 'three';
import { rng, clamp, lerp, smooth } from '../../../../core.js';
import { LeafGeo, V, lin } from '../../../../hd/nature/geo.js';
import { TILE, tileUV } from '../../../../hd/nature/atlas.js';
import { getMaterials } from '../../../../hd/nature/materials.js';
import { Q, TAU, BLOOMS } from './city-kit.js';

// Clipped hedges, topiary, flower beds and climbers, drawn with the trees' leaf material in one mesh.

const DENS = clamp(Q, 0.5, 1.2), CS = 1 / Math.sqrt(DENS);
const cols = new Map();
const L3 = (c) => { let v = cols.get(c); if (!v) cols.set(c, (v = lin(c))); return v; };
export const scheme = (s) => (typeof s === 'string' ? BLOOMS[s] : s);

function resample(pts, step) {
  const out = [pts[0]];
  for (let i = 0; i < pts.length - 1; i++) {
    const [x0, z0] = pts[i], [x1, z1] = pts[i + 1], n = Math.max(1, Math.round(Math.hypot(x1 - x0, z1 - z0) / step));
    for (let k = 1; k <= n; k++) out.push([lerp(x0, x1, k / n), lerp(z0, z1, k / n)]);
  }
  return out;
}

export class Flora {
  constructor(ground) { this.g = ground; this.tall = new LeafGeo(); this.low = new LeafGeo(); this.L = this.tall; this.R = rng(515); }

  card(x, y, z, nx, ny, nz, size, pal = 2, ao = 1, bias = 0, sw = 0.02, tile) {
    const L = this.L, R = this.R, l = Math.hypot(nx, ny, nz) || 1;
    L.pal = pal; L.tr = 0.8;
    L.card(V(x, y, z), V(nx / l, ny / l, nz / l), size * (0.82 + R() * 0.36), R() * TAU, tile ?? (R() < 0.6 ? TILE.leaf : TILE.leaf2), { ph: R(), sw, ao, bias, bend: 0.45, flip: R() < 0.5 });
  }
  bloom(x, y, z, nx, ny, nz, size, col, sw = 0.03, tile = TILE.bloom) {
    const L = this.L, R = this.R, l = Math.hypot(nx, ny, nz) || 1;
    L.pal = 0; L.col = L3(col); L.tr = 0.5;
    L.card(V(x, y, z), V(nx / l, ny / l, nz / l), size * (0.8 + R() * 0.4), R() * TAU, tile, { ph: R(), sw, ao: 1, bias: 0.18, bend: 0.3, flip: R() < 0.5 });
  }
  tone(s) { s = scheme(s); const r = this.R(); return s[r < 0.55 ? 0 : r < 0.85 ? 1 : 2] ?? s[0]; }

  core(rings, pal, col) {
    const L = this.L, m = rings[0].length - 1, pp = (i) => 0.32 + 0.18 * (Math.abs((i % 4) - 2));
    L.pal = col ? 0 : pal; L.tr = 0.4; if (col) L.col = L3(col);
    let prev = null;
    rings.forEach((ring, j) => {
      const ids = ring.map((p, i) => { const [u, v] = tileUV(TILE.leafDense, pp(i), pp(j)); return L.v(V(p[0], p[1], p[2]), V(p[3], p[4], p[5]).normalize(), u, v, 0, 0, 0.3, 0, p[6], p[7], 0); });
      if (prev) for (let i = 0; i < m; i++) L.quad(prev[i], prev[i + 1], ids[i + 1], ids[i]);
      prev = ids;
    });
  }

  /** Clipped hedge along a polyline. w is the half width. */
  hedge(pts, { h = 1, w = 0.4, pal = 2, bloom = null, nb = 0.08, y0 = 0, size } = {}) {
    const P = resample(pts, 1), n = P.length, R = this.R; this.L = h < 0.7 && !y0 ? this.low : this.tall;
    const fr = P.map((p, i) => {
      const a = P[Math.max(0, i - 1)], b = P[Math.min(n - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, tx = (b[0] - a[0]) / l, tz = (b[1] - a[1]) / l;
      return { x: p[0], z: p[1], y: this.g(p[0], p[1]) + y0, tx, tz, sx: -tz, sz: tx };
    });
    const cs = size ?? clamp(0.3 + h * 0.14, 0.32, 0.62), ins = cs * 0.25, r = Math.min(0.3, w * 0.7, h * 0.4);
    const prof = [[-w, -0.15, -1, 0.1], [-w, h - r, -1, 0.2], [-w + r * 0.3, h - r * 0.3, -0.7, 0.7], [-w + r, h, -0.15, 1], [w - r, h, 0.15, 1], [w - r * 0.3, h - r * 0.3, 0.7, 0.7], [w, h - r, 1, 0.2], [w, -0.15, 1, 0.1]];
    const ring = (f, ext = 0, k = 1) => prof.map(([s, u, ns, nu]) => {
      const S = s * Math.max(0.3, 1 - ins / w) * k, U = u > 0 ? (u - ins) * (0.6 + 0.4 * k) : u;
      return [f.x + f.sx * S + f.tx * ext, f.y + U, f.z + f.sz * S + f.tz * ext, f.sx * ns + f.tx * ext * 3, nu, f.sz * ns + f.tz * ext * 3, 0.5 + 0.4 * clamp(u / h, 0, 1), -0.12];
    });
    this.core([ring(fr[0], 0.02, 0.5), ...fr.map((f) => ring(f)), ring(fr[n - 1], -0.02, 0.5)], pal);
    const per = 2 * h + 2 * w;
    for (let i = 0; i < n - 1; i++) {
      const f = fr[i], g = fr[i + 1], len = Math.hypot(g.x - f.x, g.z - f.z), cnt = Math.round(((per * len * 2.6) / (cs * cs)) * DENS);
      for (let j = 0; j < cnt; j++) {
        const d = R() * per, t = R();
        let s, u, ns, nu;
        if (d < h) { s = -w; u = d; ns = -1; nu = 0.1; } else if (d < h + 2 * w) { s = d - h - w; u = h; ns = (s / w) * 0.35; nu = 1; } else { s = w; u = per - d; ns = 1; nu = 0.1; }
        const e = Math.min(w - Math.abs(s), h - u); if (e < r) { const q = (r - e) * 0.4; s -= Math.sign(s) * q; u -= q; ns = Math.sign(s) * 0.75; nu = 0.75; }
        const in2 = ins * (0.8 + R() * 0.5), x = lerp(f.x, g.x, t) + f.sx * (s - ns * in2), z = lerp(f.z, g.z, t) + f.sz * (s - ns * in2), y = lerp(f.y, g.y, t) + Math.max(0.1, u - nu * in2);
        const k = clamp(u / h, 0, 1);
        this.card(x, y, z, f.sx * ns, nu + 0.25, f.sz * ns, cs * CS * 1.12, pal, 0.58 + 0.42 * smooth(0, 0.8, k), (k - 0.5) * 0.22, 0.01 + k * 0.015);
        if (bloom && u > 0.25 && R() < nb) this.bloom(x + f.sx * ns * 0.16, y + nu * 0.16, z + f.sz * ns * 0.16, f.sx * ns, nu + 0.4, f.sz * ns, 0.3, this.tone(bloom), 0.02, TILE.bloom2);
      }
    }
    for (const [f, sg] of [[fr[0], -1], [fr[n - 1], 1]]) {
      const cnt = Math.round(((2 * w * h * 3.6) / (cs * cs)) * DENS) + 2;
      for (let j = 0; j < cnt; j++) {
        const s = (R() * 2 - 1) * w * 0.85, u = 0.1 + R() * (h - 0.15), k = u / h;
        this.card(f.x + f.sx * s - f.tx * sg * ins * 0.6, f.y + u, f.z + f.sz * s - f.tz * sg * ins * 0.6, f.tx * sg + f.sx * s, 0.3, f.tz * sg + f.sz * s, cs * CS, pal, 0.58 + 0.42 * k, (k - 0.5) * 0.22);
      }
    }
    this.L = this.tall;
  }

  /** Revolved clipped shape standing on y. */
  shape(x, y, z, h, rad, { pal = 2, size = 0.36, sw = 0.03, bloom = null, nb = 0.1, bias = 0, maxR = 0.6 } = {}) {
    const R = this.R, sg = 8, rows = 7, rings = [];
    const slope = (t) => clamp((rad(Math.min(1, t + 0.04)) - rad(Math.max(0, t - 0.04))) / (0.08 * h), -3, 3);
    for (let i = 0; i <= rows; i++) {
      const t = i / rows, r = Math.max(0, rad(t) - size * 0.28), sl = slope(t), ring = [];
      for (let j = 0; j <= sg; j++) { const a = (j / sg) * TAU; ring.push([x + Math.cos(a) * r, y + t * h, z + Math.sin(a) * r, Math.cos(a), -sl, Math.sin(a), 0.55 + 0.35 * t, -0.12 + bias]); }
      rings.push(ring);
    }
    this.core(rings, pal);
    const acc = [0]; for (let i = 1; i <= 16; i++) acc.push(acc[i - 1] + TAU * (rad((i - 0.5) / 16) + 0.05) * (h / 16));
    const cnt = Math.round(((acc[16] * 3.4) / (size * size)) * DENS);
    let k = 1;
    for (let i = 0; i < cnt; i++) {
      const target = ((i + R()) / cnt) * acc[16]; while (k < 16 && acc[k] < target) k++;
      const t = (k - 1 + R()) / 16, a = i * 2.39996, rr = rad(t), r = Math.max(0, rr - size * 0.24), sl = slope(t), ca = Math.cos(a), sa = Math.sin(a);
      this.card(x + ca * r, y + t * h, z + sa * r, ca, -sl + 0.2, sa, size * CS * 1.12 * clamp(0.45 + rr / maxR, 0.5, 1), pal, 0.62 + 0.38 * smooth(0, 0.6, t), bias + (t - 0.5) * 0.18, sw * (0.3 + t));
      if (bloom && R() < nb) this.bloom(x + ca * (r + 0.14), y + t * h, z + sa * (r + 0.14), ca, 0.4, sa, 0.28, this.tone(bloom), sw * t, TILE.bloom2);
    }
  }
  ball(x, y, z, r, o = {}) { this.shape(x, y - r, z, 2 * r, (t) => r * Math.sqrt(Math.max(0, 1 - (2 * t - 1) ** 2)), { maxR: r, size: clamp(r * 0.7, 0.24, 0.5), ...o }); }
  cone(x, y, z, r, h, o = {}) { this.shape(x, y, z, h, (t) => r * Math.pow(1 - t, 0.85) * (0.8 + 0.2 * smooth(0, 0.12, t)), { maxR: r, size: 0.38, sw: 0.04, bias: -0.04, ...o }); }
  cypress(x, y, z, h = 6, r = 0.8) {
    const ph = this.R() * 6;
    this.shape(x, y + 0.1, z, h, (t) => r * Math.pow(Math.sin(Math.PI * Math.pow(t, 0.6) * 0.97 + 0.08), 0.8) * (1 - t * 0.4) * (1 + 0.07 * Math.sin(t * 17 + ph)), { pal: 5, maxR: r, size: 0.75, sw: 0.1, bias: 0.1 });
  }
  /** Spiral topiary. */
  spiral(x, y, z, r, h, o = {}) {
    this.shape(x, y, z, h, (t) => r * (1 - t * 0.85) * (0.72 + 0.28 * Math.abs(Math.sin(t * Math.PI * 3.2))), { maxR: r, size: 0.3, sw: 0.03, ...o });
  }

  /** Mound of flowers. */
  mound(x, y, z, rx, ry, rz = rx, s = 'rose', { pal = 7, fill = 1, size } = {}) {
    const R = this.R, cs = (size ?? clamp(0.26 + Math.max(rx, rz) * 0.22, 0.3, 0.55)) * CS;
    const area = Math.PI * (rx * rz + ry * (rx + rz)), n = Math.max(5, Math.round((area / (cs * cs)) * 1.7));
    this.L = y - this.g(x, z) < 0.6 ? this.low : this.tall;
    this.card(x, y + ry * 0.3, z, 0, 1, 0, Math.max(rx, rz) * 1.7, pal, 0.65, -0.12, 0.01, TILE.leafDense);
    const j = R() * 6;
    for (let i = 0; i < n; i++) {
      const v = 1 - (1.15 * (i + 0.5)) / n, q = Math.sqrt(Math.max(0, 1 - v * v)), a = i * 2.39996 + j, dx = Math.cos(a) * q, dz = Math.sin(a) * q;
      const px = x + dx * rx * 0.85, py = y + v * ry * 0.85, pz = z + dz * rz * 0.85;
      if (i % 2 === 0 || R() > fill) this.card(px, py, pz, dx, v + 0.3, dz, cs * 1.25, pal, 0.7 + 0.3 * (v * 0.5 + 0.5), v * 0.1, 0.02);
      else this.bloom(px + dx * 0.08, py + 0.08, pz + dz * 0.08, dx, v + 0.6, dz, cs, this.tone(s), 0.03, i % 4 === 1 ? TILE.bloom : TILE.bloom2);
    }
    this.L = this.tall;
  }
  /** Flower border along a polyline. */
  border(pts, s, { w = 0.45, h = 0.4, y0 = 0, step = 0.7, alt } = {}) {
    const P = resample(pts, step);
    P.forEach(([x, z], i) => this.mound(x + (this.R() - 0.5) * 0.15, this.g(x, z) + y0 + h * 0.35, z + (this.R() - 0.5) * 0.15, w, h, w, alt && i % 4 > 1 ? alt : s));
  }
  /** Fills a disc or ellipse with flowers. */
  bed(x, z, rx, rz, s, { h = 0.45, y0 = 0, inner } = {}) {
    const n = Math.max(1, Math.round((rx * rz) / 0.42));
    for (let i = 0; i < n; i++) {
      const d = Math.sqrt((i + 0.5) / n) * 0.9, a = i * 2.39996, px = x + Math.cos(a) * rx * d, pz = z + Math.sin(a) * rz * d;
      this.mound(px, this.g(px, pz) + y0 + h * 0.3, pz, 0.5, h * (1.25 - d * 0.5), 0.5, inner && d < 0.55 ? inner : s);
    }
  }

  /** Foliage wrapped around a 3D path. */
  wrap(pts, r, { pal = 2, bloom = null, nb = 0.2, size = 0.42 } = {}) {
    const R = this.R;
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i], b = pts[i + 1], len = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), cnt = Math.ceil(((len * 16 * (r + 0.1)) / (size * size)) * 0.5 * DENS);
      for (let j = 0; j < cnt; j++) {
        const t = R(), d = V(R() - 0.5, R() - 0.5, R() - 0.5).normalize(), x = lerp(a[0], b[0], t), y = lerp(a[1], b[1], t), z = lerp(a[2], b[2], t);
        this.card(x + d.x * r * 0.7, y + d.y * r * 0.7, z + d.z * r * 0.7, d.x, d.y + 0.3, d.z, size * CS, pal, 0.72 + 0.28 * (d.y * 0.5 + 0.5), d.y * 0.1, 0.03);
        if (bloom && R() < nb) this.bloom(x + d.x * (r + 0.12), y + d.y * (r + 0.12), z + d.z * (r + 0.12), d.x, d.y + 0.4, d.z, 0.34, this.tone(bloom), 0.03, TILE.bloom2);
      }
    }
  }
  /** Loose leafy clump. */
  clump(x, y, z, r, { pal = 7, size = 0.8, sy = 0.8, sw = 0.05, bloom, nb = 0.15 } = {}) {
    const R = this.R, cnt = Math.round(clamp((r * r * 26) / (size * size), 6, 70) * DENS);
    this.card(x, y, z, 0, 1, 0, r * 1.7, pal, 0.6, -0.15, sw, TILE.leafDense);
    for (let i = 0; i < cnt; i++) {
      const dy = 1 - (1.7 * (i + 0.5)) / cnt, q = Math.sqrt(1 - dy * dy), a = i * 2.4, dx = Math.cos(a) * q, dz = Math.sin(a) * q, k = 0.7 + R() * 0.25;
      this.card(x + dx * r * k, y + dy * r * sy * k, z + dz * r * k, dx, dy + 0.2, dz, size * CS, pal, 0.6 + 0.4 * (dy * 0.5 + 0.5), dy * 0.12, sw);
      if (bloom && R() < nb) this.bloom(x + dx * r, y + dy * r * sy, z + dz * r, dx, dy + 0.4, dz, 0.4, this.tone(bloom), sw, TILE.bloom2);
    }
  }
  /** Hanging curtain of vines. */
  vine(x, y, z, nx, nz, w, len, { pal = 7, out = 0.2, col } = {}) {
    const L = this.L; L.pal = col ? 0 : pal; L.tr = 0.9; if (col) L.col = L3(col);
    const s = V(-nz, 0, nx).normalize().multiplyScalar(w / 2), n = V(nx, 0.5, nz).normalize(), rows = [];
    for (let i = 0; i <= 3; i++) { const t = i / 3; rows.push({ c: V(x + nx * out * t, y - len * t, z + nz * out * t), s, n, t: 1 - t, sw: 0.02 + t * 0.1, ao: 0.75 + t * 0.25, bias: 0.05 }); }
    L.strip(rows, TILE.vine, this.R());
  }
  /** Hanging raceme of wisteria. */
  raceme(x, y, z, len, s = 'wisteria') {
    const n = Math.max(3, Math.round(len / 0.16)), c = this.tone(s);
    for (let i = 0; i < n; i++) { const t = i / n; this.bloom(x + (this.R() - 0.5) * 0.06, y - t * len, z + (this.R() - 0.5) * 0.06, this.R() - 0.5, 0.5, this.R() - 0.5, 0.3 * (1 - t * 0.65), i > n * 0.6 ? scheme(s)[2] : c, 0.03 + t * 0.06); }
  }
  /** Upright tuft of blades. */
  tuft(x, y, z, w, h, pal = 1) {
    const L = this.L; L.pal = pal; L.tr = 0.8;
    const a = this.R() * TAU, ph = this.R();
    for (let i = 0; i < 2; i++) {
      const s = V(Math.cos(a + i * 1.57) * w / 2, 0, Math.sin(a + i * 1.57) * w / 2), n = V(Math.cos(a) * 0.3, 1, Math.sin(a) * 0.3).normalize();
      L.strip([{ c: V(x, y - 0.05, z), s, n, t: 0, sw: 0, ao: 0.6, bias: -0.05 }, { c: V(x, y + h, z), s, n, t: 1, sw: 0.08, ao: 1, bias: 0.15 }], TILE.grass, ph);
    }
  }

  /** Tall foliage casts shadows; low beds do not. */
  build() { return [this.mesh(this.tall, true), this.mesh(this.low, false)].filter(Boolean); }
  mesh(L, cast) {
    if (!L.count) return null;
    const M = getMaterials(), g = L.build();
    g.setAttribute('aI', new THREE.InstancedBufferAttribute(new Float32Array([0.37, 0.45, 0, 0.45]), 4));
    const m = new THREE.InstancedMesh(g, M.leaf, 1);
    m.setMatrixAt(0, new THREE.Matrix4());
    m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array([1, 1, 1]), 3);
    m.castShadow = cast; m.receiveShadow = true; m.customDepthMaterial = M.leafD; m.matrixAutoUpdate = false;
    m.computeBoundingSphere(); m.name = cast ? 'celadon-flora' : 'celadon-beds'; m.userData.noReflect = true;
    return m;
  }
}
