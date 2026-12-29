import { clamp, lerp, smooth } from '../../core.js';
import { rgb, mix } from '../town/kit.js';
import { Field2, n3, f3, smax, surfaceNets, heightGrid } from './geo.js';
import { paint } from './scene.js';

/**
 * A carved cavern. `wall(x,z)` < 0 inside the open floor plan; `roof(x,z)` is the ceiling height;
 * `floor(x,z)` the ground height. `limit(x,z)` optionally caps how far rock may intrude.
 */
export class Cavern {
  constructor(box, { wall, roof, floor, limit, carve, rough = 1, shoulder = 3.5, fieldStep = 0.5 }) {
    Object.assign(this, { box, floor, limit, carve, rough, shoulder });
    this.W = new Field2(box.x0, box.z0, box.w, box.d, fieldStep, wall);
    this.H = new Field2(box.x0, box.z0, box.w, box.d, fieldStep * 2, roof).blur(2, 2);
  }
  sdf(x, y, z) {
    const w = this.W.at(x, z), h = this.H.at(x, z), k = this.rough;
    if (this.carve) return this.carve(x, y, z, this.base(x, y, z, w, h, k));
    return this.base(x, y, z, w, h, k);
  }
  base(x, y, z, w, h, k) {
    if (w > 6 * k) return w;
    if (w < -9 * k && y < h - 6 * k) return Math.max(w, y - h);
    const X = x / k, Y = y / k, Z = z / k;
    // broad masses, vertical ribs and stepped terraces
    const big = f3(X * 0.09, Y * 0.1, Z * 0.09) - 0.5;
    const rib = 1 - Math.abs(n3(X * 0.3 + 9, Y * 0.06, Z * 0.3) * 2 - 1);
    const ly = Y / 3.4 + big * 1.6 + X * 0.03, f = ly - Math.floor(ly);
    const step = (smooth(0.0, 0.25, f) * (1 - f)) * smooth(0.3, 0.55, n3(X * 0.12 + 3, ly * 0.4, Z * 0.12));
    let disp = (big * 4.5 + (rib - 0.55) * 1.8 + step * 0.9) * k;
    if (disp > 0) disp *= 0.75;
    // walls curve in toward the roof
    const lean = smooth(h * 0.3, h, y) * 3 * k;
    let d = smax(w + disp + lean, (y - h) + big * 3.5 * k + (rib - 0.5) * 1.2 * k, this.shoulder * k);
    if (this.limit) d = Math.min(d, this.limit(x, y, z));
    return d;
  }
  /** March from an interior point along (dx,dz) until rock. */
  cast(x, y, z, dx, dz, max = 60) {
    let t = 0;
    for (let i = 0; i < 80 && t < max; i++) { const d = this.sdf(x + dx * t, y, z + dz * t); if (d > -0.05) break; t += Math.max(0.15, -d * 0.6); }
    return [x + dx * t, z + dz * t];
  }
  ceil(x, z) { let y = 2; for (let i = 0; i < 60; i++) { const d = this.sdf(x, y, z); if (d > -0.05) break; y += Math.max(0.2, -d * 0.7); } return y; }

  build(C, { s = 0.6, fs = 0.6, y0 = -2.4, top, near, color, path = () => 0, wet = () => 99, vein = () => 0, floorCol }) {
    const { x0, z0, w, d } = this.box, M = C.shell;
    const v0 = surfaceNets(M, { x0, y0, z0, w, h: top - y0, d, s }, (x, y, z) => this.sdf(x, y, z), (x, z) => this.W.at(x, z) < 7 * this.rough || (near && near(x, z)), [1, 1, 1]);
    paint(M, v0, (x, y, z, nx, ny, nz, o) => {
      // cavity occlusion from the field itself
      const a1 = -this.sdf(x + nx * 1.2 * this.rough, y + ny * 1.2 * this.rough, z + nz * 1.2 * this.rough) / (1.2 * this.rough);
      const a2 = -this.sdf(x + nx * 3 * this.rough, y + ny * 3 * this.rough, z + nz * 3 * this.rough) / (3 * this.rough);
      const ao = lerp(0.45, 1.1, clamp(a1 * 0.5 + a2 * 0.6, 0, 1)) * lerp(0.72, 1, smooth(-0.5, 2.5, y - this.floor(x, z)));
      const c = color(x, y, z);
      o[0] = c[0] * ao; o[1] = c[1] * ao; o[2] = c[2] * ao;
      o[3] = 0; o[4] = 0; o[5] = vein(x, y, z); o[6] = (1 - smooth(0, 6, wet(x, z))) * (1 - smooth(0.5, 5 * this.rough, y));
    });
    const v1 = heightGrid(M, { x0, z0, w, d, s: fs }, this.floor, (x, z) => this.W.at(x, z) < 5 * this.rough, [1, 1, 1]);
    paint(M, v1, (x, y, z, nx, ny, nz, o) => {
      const e = this.W.at(x, z), ao = lerp(1, 0.6, smooth(-3.5, 1, e));
      const c = floorCol(x, y, z);
      o[0] = c[0] * ao; o[1] = c[1] * ao; o[2] = c[2] * ao;
      o[3] = path(x, z); o[4] = smooth(0.6, 0.85, ny); o[5] = 0; o[6] = 0;
    });
  }
  /** Keep baked light from leaking through thick rock. */
  occluder() {
    return (ax, az, bx, bz) => {
      const L = Math.hypot(bx - ax, bz - az), n = Math.ceil(L / 1.5); let deep = 0;
      for (let i = 1; i < n; i++) { const t = i / n, w = this.W.at(ax + (bx - ax) * t, az + (bz - az) * t); if (w > 2.5 * this.rough && L * (1 - t) > 2.5) deep = Math.max(deep, w); }
      return 1 - smooth(2.5 * this.rough, 5 * this.rough, deep);
    };
  }
}
export const tint = (a, b, t) => mix(rgb(a), rgb(b), clamp(t, 0, 1));
