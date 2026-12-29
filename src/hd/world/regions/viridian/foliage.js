import * as THREE from 'three';
import { rng, clamp, lerp, smooth } from '../../../../core.js';
import { LeafGeo, V, lin } from '../../../nature/geo.js';
import { TILE, tileUV } from '../../../nature/atlas.js';
import { getMaterials } from '../../../nature/materials.js';
import { TAU, QK, resample } from './util.js';

// Clipped garden foliage (hedges, topiary, cypresses) and hanging vines, drawn with the
// same leaf material as the surrounding trees so the gardens sit naturally in the world.

const DENS = clamp(QK, 0.5, 1.25), CS = 1 / Math.sqrt(DENS);

export class Foliage {
  constructor(ground) {
    this.ground = ground; this.R = rng(5150); this.cells = new Map();
  }
  // one merged batch per 80 m column keeps culling useful
  at(x, z) {
    const k = Math.floor((x + 40) / 80) + ',' + Math.floor((z + 70) / 140);
    let c = this.cells.get(k);
    if (!c) this.cells.set(k, (c = { L: new LeafGeo(), ox: Math.floor((x + 40) / 80) * 80, oz: 0 }));
    return c;
  }
  card(x, y, z, nx, ny, nz, size, o = {}) {
    const c = this.at(x, z), L = c.L, R = this.R;
    L.pal = o.pal ?? 2; L.tr = o.tr ?? 0.8;
    if (o.col) { L.pal = 0; L.col = o.col; L.tr = 0.5; }
    const n = V(nx, ny, nz).normalize();
    L.card(V(x - c.ox, y, z - c.oz), n, size, R() * TAU, o.tile ?? (R() < 0.6 ? TILE.leaf : TILE.leaf2), { ph: R(), sw: o.sw ?? 0.025, ao: o.ao ?? 1, bias: o.bias ?? 0, bend: 0.45, flip: R() < 0.5 });
  }
  /** Core surface between rings of [x,y,z,nx,ny,nz,ao,bias], textured with the dense leaf tile. */
  core(rings, pal = 2, sw = 0.01) {
    const r0 = rings[0][0], c = this.at(r0[0], r0[2]), L = c.L; L.pal = pal; L.tr = 0.4;
    const m = rings[0].length - 1;
    // ping-pong uvs inside the opaque middle of the tile
    const pp = (i) => 0.3 + 0.4 * (Math.abs(((i % 4) + 4) % 4 - 2) / 2);
    let prev = null;
    rings.forEach((ring, j) => {
      const ids = ring.map((p, i) => { const [u, v] = tileUV(TILE.leafDense, pp(i), pp(j)); return L.v(V(p[0] - c.ox, p[1], p[2] - c.oz), V(p[3], p[4], p[5]).normalize(), u, v, 0, 0, 0.3, sw, p[6], p[7], 0); });
      if (prev) for (let i = 0; i < m; i++) L.quad(prev[i], prev[i + 1], ids[i + 1], ids[i]);
      prev = ids;
    });
  }

  /** Clipped hedge along a polyline. */
  hedge(pts, { h = 1.0, w = 0.45, pal = 2, bloom = null } = {}) {
    const P = resample(pts, 0.5), n = P.length, R = this.R;
    const fr = P.map((p, i) => {
      const a = P[Math.max(0, i - 1)], b = P[Math.min(n - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      const tx = (b[0] - a[0]) / l, tz = (b[1] - a[1]) / l;
      return { x: p[0], z: p[1], y: this.ground(p[0], p[1]), tx, tz, sx: -tz, sz: tx };
    });
    // rounded cross-section: [side, up, nSide, nUp]
    const r = Math.min(0.28, w * 0.6);
    const prof = [[-w, -0.2, -1, 0], [-w, h - r, -1, 0.15], [-w + r * 0.3, h - r * 0.3, -0.7, 0.7], [-w + r, h, -0.15, 1], [w - r, h, 0.15, 1], [w - r * 0.3, h - r * 0.3, 0.7, 0.7], [w, h - r, 1, 0.15], [w, -0.2, 1, 0]];
    const inset = 0.1;
    const ring = (f, ext = 0, k = 1) => prof.map(([s, u, ns, nu]) => {
      const S = s * (1 - inset / w) * k, U = u > 0 ? (u - inset) * (0.6 + 0.4 * k) : u;
      return [f.x + f.sx * S + f.tx * ext, f.y + U, f.z + f.sz * S + f.tz * ext, f.sx * ns + f.tx * ext * 3, nu, f.sz * ns + f.tz * ext * 3, 0.5 + 0.4 * clamp(u / h, 0, 1), -0.12];
    });
    const rings = [ring(fr[0], -0.12, 0.55), ...fr.filter((_, i) => i % 2 === 0 || i === n - 1).map((f) => ring(f)), ring(fr[n - 1], 0.12, 0.55)];
    this.core(rings, pal);
    const per = 2 * h + 2 * w, size = 0.42 * CS;
    const cols = [bloom].flat().filter(Boolean).map(lin);
    for (let i = 0; i < n; i++) {
      const f = fr[i], cnt = Math.round((per * 0.5 * 24) * DENS);
      for (let j = 0; j < cnt; j++) {
        // sample along the cross-section
        let d = R() * per, s, u, ns, nu;
        if (d < h) { s = -w; u = d; ns = -1; nu = 0.1; } else if (d < h + 2 * w) { s = d - h - w; u = h; ns = (s / w) * 0.35; nu = 1; } else { s = w; u = per - d; ns = 1; nu = 0.1; }
        const edge = Math.min(w - Math.abs(s), h - u); if (edge < r) { const q = (r - edge) * 0.4; s -= Math.sign(s) * q; u -= q; ns = Math.sign(s) * 0.75; nu = 0.75; }
        const t = (R() - 0.5) * 0.5, in2 = 0.1 + R() * 0.06;
        const x = f.x + f.sx * (s - ns * in2) + f.tx * t, z = f.z + f.sz * (s - ns * in2) + f.tz * t, y = f.y + Math.max(0.12, u - nu * in2);
        const k = clamp(u / h, 0, 1);
        this.card(x, y, z, f.sx * ns, nu + 0.25, f.sz * ns, size * (0.8 + R() * 0.4), { pal, ao: 0.55 + 0.45 * smooth(0, 0.8, k), bias: (k - 0.5) * 0.22, sw: 0.012 + k * 0.02 });
        if (cols.length && R() < 0.07 && u > 0.3) this.card(x + f.sx * ns * 0.14, y + nu * 0.14, z + f.sz * ns * 0.14, f.sx * ns, nu + 0.4, f.sz * ns, 0.3, { col: cols[(R() * cols.length) | 0], tile: TILE.bloom2, bias: 0.2 });
      }
    }
    for (const [f, sg] of [[fr[0], -1], [fr[n - 1], 1]]) {
      const cnt = Math.round(2 * w * h * 26 * DENS);
      for (let j = 0; j < cnt; j++) {
        const s = (R() * 2 - 1) * w * 0.85, u = 0.12 + R() * (h - 0.2), k = u / h;
        this.card(f.x + f.sx * s + f.tx * sg * 0.02, f.y + u, f.z + f.sz * s + f.tz * sg * 0.02, f.tx * sg + f.sx * s, 0.3, f.tz * sg + f.sz * s, size, { pal, ao: 0.55 + 0.45 * k, bias: (k - 0.5) * 0.22 });
      }
    }
  }

  /** Revolved clipped shape. rad(t) for t in 0..1 over height h. */
  shape(x, y, z, h, rad, { pal = 2, size = 0.4, sw = 0.03, bloom = null, nb = 0.08, bias = 0, maxR = 0.6, tile } = {}) {
    const R = this.R, seg = 14, rows = 12, rings = [];
    const slope = (t) => clamp((rad(Math.min(1, t + 0.03)) - rad(Math.max(0, t - 0.03))) / (0.06 * h), -3, 3);
    for (let i = 0; i <= rows; i++) {
      const t = i / rows, r = Math.max(0, rad(t) - size * 0.25), sl = slope(t), ring = [];
      for (let j = 0; j <= seg; j++) { const a = (j / seg) * TAU; ring.push([x + Math.cos(a) * r, y + t * h, z + Math.sin(a) * r, Math.cos(a), -sl, Math.sin(a), 0.55 + 0.35 * t, -0.12 + bias]); }
      rings.push(ring);
    }
    this.core(rings, pal, sw * 0.5);
    const cols = [bloom].flat().filter(Boolean).map(lin);
    // distribute cards by surface area
    const acc = [0]; for (let i = 1; i <= 20; i++) acc.push(acc[i - 1] + TAU * (rad((i - 0.5) / 20) + 0.05) * (h / 20));
    const cnt = Math.round(((acc[20] * 6.5) / (size * size)) * DENS);
    let k = 1;
    for (let i = 0; i < cnt; i++) {
      const target = ((i + R()) / cnt) * acc[20]; while (k < 20 && acc[k] < target) k++;
      const t = (k - 1 + R()) / 20, a = i * 2.39996, rr = rad(t), r = Math.max(0, rr - size * 0.22), sl = slope(t), ca = Math.cos(a), sa = Math.sin(a);
      const sz = size * CS * (0.8 + R() * 0.4) * clamp(0.45 + rr / maxR, 0.5, 1);
      this.card(x + ca * r, y + t * h, z + sa * r, ca, -sl + 0.2, sa, sz, { pal, tile, ao: 0.6 + 0.4 * smooth(0, 0.6, t), bias: bias + (t - 0.5) * 0.18, sw: sw * (0.3 + t) });
      if (cols.length && R() < nb) this.card(x + ca * (r + 0.14), y + t * h, z + sa * (r + 0.14), ca, 0.4, sa, 0.28, { col: cols[(R() * cols.length) | 0], tile: TILE.bloom2, bias: 0.2, sw: sw * t });
    }
  }
  ball(x, y, z, r, o = {}) { this.shape(x, y - r, z, 2 * r, (t) => r * Math.sqrt(Math.max(0, 1 - (2 * t - 1) ** 2)), { maxR: r, size: Math.min(0.4, r * 0.65), ...o }); }
  cone(x, y, z, r, h, o = {}) { this.shape(x, y, z, h, (t) => r * Math.pow(1 - t, 0.85) * (0.8 + 0.2 * smooth(0, 0.12, t)), { maxR: r, size: 0.36, sw: 0.04, bias: -0.04, ...o }); }
  cypress(x, y, z, h = 6, r = 0.8) {
    const ph = this.R() * 6;
    this.shape(x, y + 0.1, z, h, (t) => r * Math.pow(Math.sin(Math.PI * Math.pow(t, 0.6) * 0.97 + 0.08), 0.8) * (1 - t * 0.4) * (1 + 0.07 * Math.sin(t * 17 + ph)), { pal: 5, maxR: r, size: 0.7, sw: 0.12, bias: 0.08 });
  }
  /** Upright tuft of grass blades. */
  tuft(x, y, z, w, h, { pal = 1, bias = 0.05 } = {}) {
    const c = this.at(x, z), L = c.L; L.pal = pal; L.tr = 0.8;
    const a = this.R() * TAU, ph = this.R();
    for (let i = 0; i < 2; i++) {
      const s = V(Math.cos(a + i * 1.57) * w / 2, 0, Math.sin(a + i * 1.57) * w / 2), n = V(Math.cos(a) * 0.3, 1, Math.sin(a) * 0.3).normalize();
      L.strip([{ c: V(x - c.ox, y - 0.05, z - c.oz), s, n, t: 0, sw: 0, ao: 0.6, bias: bias - 0.1 }, { c: V(x - c.ox, y + h, z - c.oz), s, n, t: 1, sw: 0.08, ao: 1, bias: bias + 0.1 }], TILE.grass, ph);
    }
  }
  /** Foliage wrapped around a 3D path (arches, garlands). */
  wrap(pts, r, { pal = 2, bloom = null, nb = 0.15, size = 0.45 } = {}) {
    const R = this.R, cols = [bloom].flat().filter(Boolean).map(lin);
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i], b = pts[i + 1], len = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), cnt = Math.ceil((len * 34 * r) / 0.3 * DENS);
      for (let j = 0; j < cnt; j++) {
        const t = R(), d = V(R() - 0.5, R() - 0.5, R() - 0.5); if (d.lengthSq() < 1e-4) d.set(0, 1, 0); d.normalize();
        const x = lerp(a[0], b[0], t), y = lerp(a[1], b[1], t), z = lerp(a[2], b[2], t);
        this.card(x + d.x * r * 0.7, y + d.y * r * 0.7, z + d.z * r * 0.7, d.x, d.y + 0.3, d.z, size * CS * (0.8 + R() * 0.4), { pal, ao: 0.7 + 0.3 * (d.y * 0.5 + 0.5), bias: d.y * 0.1, sw: 0.03 });
        if (cols.length && R() < nb) this.card(x + d.x * (r + 0.12), y + d.y * (r + 0.12), z + d.z * (r + 0.12), d.x, d.y + 0.4, d.z, 0.36, { col: cols[(R() * cols.length) | 0], tile: TILE.bloom2, bias: 0.2, sw: 0.03 });
      }
    }
  }
  /** Loose clump of leaves. */
  clump(x, y, z, r, { pal = 7, size = 0.8, sy = 0.8 } = {}) {
    const R = this.R, cnt = Math.round(clamp((r * r * 30) / (size * size), 6, 60) * DENS);
    this.card(x, y, z, 0, 1, 0, r * 1.8, { pal, tile: TILE.leafDense, ao: 0.6, bias: -0.15 });
    for (let i = 0; i < cnt; i++) {
      const dy = 1 - (1.6 * (i + 0.5)) / cnt, q = Math.sqrt(1 - dy * dy), a = i * 2.4, dx = Math.cos(a) * q, dz = Math.sin(a) * q, k = 0.7 + R() * 0.25;
      this.card(x + dx * r * k, y + dy * r * sy * k, z + dz * r * k, dx, dy + 0.2, dz, size * CS * (0.8 + R() * 0.4), { pal, ao: 0.6 + 0.4 * (dy * 0.5 + 0.5), bias: dy * 0.12, sw: 0.05 });
    }
  }
  /** Curtain of vines hanging from (x,y,z), facing (nx,nz). */
  vine(x, y, z, nx, nz, w, len, { pal = 7, out = 0.3 } = {}) {
    const c = this.at(x, z), L = c.L; L.pal = pal; L.tr = 0.9;
    const s = V(-nz, 0, nx).multiplyScalar(w / 2), n = V(nx, 0.5, nz).normalize(), rows = [];
    for (let i = 0; i <= 3; i++) { const t = i / 3; rows.push({ c: V(x - c.ox + nx * out * t, y - len * t, z - c.oz + nz * out * t), s, n, t: 1 - t, sw: 0.02 + t * 0.12, ao: 0.75 + t * 0.25, bias: 0.05 }); }
    L.strip(rows, TILE.vine, this.R());
  }

  /** Vines following a list of points down a slope. */
  drape(pts, nx, nz, w, pal = 7) {
    const c = this.at(pts[0][0], pts[0][2]), L = c.L; L.pal = pal; L.tr = 0.9;
    const s = V(-nz, 0, nx).multiplyScalar(w / 2), n = V(nx, 0.6, nz).normalize();
    L.strip(pts.map((p, i) => { const t = i / (pts.length - 1); return { c: V(p[0] - c.ox, p[1], p[2] - c.oz), s, n, t: 1 - t, sw: 0.02 + t * 0.1, ao: 0.75 + t * 0.25, bias: 0.05 }; }), TILE.vine, this.R());
  }

  build() {
    const M = getMaterials(), object = new THREE.Group(); object.name = 'viridian-foliage';
    const list = [];
    for (const c of this.cells.values()) {
      const g = c.L.build();
      g.setAttribute('aI', new THREE.InstancedBufferAttribute(new Float32Array([0.37, 0.45, 0, 0.45]), 4));
      const m = new THREE.InstancedMesh(g, M.leaf, 1);
      m.setMatrixAt(0, new THREE.Matrix4().makeTranslation(c.ox, 0, c.oz));
      m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array([1, 1, 1]), 3);
      m.castShadow = true; m.receiveShadow = true; m.customDepthMaterial = M.leafD; m.matrixAutoUpdate = false;
      m.computeBoundingSphere();
      object.add(m); list.push(m);
    }
    const far = 150 * (0.6 + 0.4 * QK);
    return { object, update(dt, t, cam) { if (cam) for (const m of list) { const s = m.boundingSphere; m.visible = s.center.distanceTo(cam.position) - s.radius < far; } } };
  }
}
