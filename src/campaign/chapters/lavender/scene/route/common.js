import * as THREE from 'three';
import { rng, smooth, noise } from '../../../../../core.js';
import { ROUTE } from '../../layout/route.js';
import { Rocks } from './rock.js';

export const face = (x, z, tx, tz) => Math.atan2(tx - x, tz - z);
export const WARM = [0.26, 0.13, 0.04];

/** Working state shared by the builders of one area. */
export function makeWorld(ctx) {
  const { A, D, F } = ctx;
  const root = new THREE.Group(); root.name = 'r9-rocks';
  const fx = new THREE.Group(); fx.name = 'r9-fx';
  const cells = new Map();
  const keep = [...Object.values(ROUTE.spots).map(([x, z]) => [x, z, 2.6]), ...D.spots];
  const W = {
    ctx, A, D, F, site: ctx.site, root, fx,
    R: rng(909), // layout, identical at every quality
    V: rng(1010), // decoration
    fires: [], glows: [], smoke: [], mist: [],
    walk: (x, z) => D.walk.d(x, z, 20),
    tall: (x, z, m = 0) => D.patches.some((g) => Math.hypot(x - g.x, z - g.z) < g.r + m),
    /** Clear of people, finds, portals and the road. */
    ok(x, z, m = 0.5) {
      if (ctx.road(x, z) < m + 0.8) return false;
      for (const [a, b, r] of keep) if (Math.hypot(a - x, b - z) < m + r) return false;
      return true;
    },
    find(x, z, m, reach = 4, test = () => true) {
      for (let r = 0; r <= reach; r += 0.5) {
        const n = r ? Math.ceil(r * 8) : 1;
        for (let i = 0; i < n; i++) {
          const a = (i / n) * 6.2832, px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r;
          if (W.ok(px, pz, m) && ctx.free(px, pz, m) && test(px, pz)) return [px, pz];
        }
      }
      return null;
    },
    /** Places a prop in a world-space chunk. `r` adds a round collider. */
    put(C, x, z, ry, fn, o = {}) {
      C.put(x, z, ry, (c) => {
        fn(c.K, c);
        if (o.r) c.circ(0, 0, o.r, o.tall || 0);
        const m = o.mow ?? o.r ?? 0; if (m > 0.3) c.mow(0, 0, m * 0.8, m * 0.8, 0, 0.2);
      }, o.y);
      ctx.take(x, z, o.space ?? (o.r || 0.6) + 0.3);
      return [x, z];
    },
    /** Same, nudged to the nearest clear spot. */
    near(C, x, z, ry, m, fn, o = {}) {
      const p = W.find(x, z, m, o.reach ?? 3, o.test); if (!p) return null;
      return W.put(C, p[0], p[1], typeof ry === 'function' ? ry(p[0], p[1]) : ry, fn, { r: m, ...o });
    },
    fire(K, x, y, z, s = 1) { const p = K.world(x, y, z); W.fires.push({ x: p.x, y: p.y, z: p.z, s }); },
    glow(K, x, y, z, r, c = WARM, motes = 0) { const p = K.world(x, y, z); W.glows.push({ x: p.x, y: p.y, z: p.z, r, c, motes }); },
    /** Rock batch for the region around (x, z). */
    rocks(x, z) {
      const k = Math.floor((x + 240) / 150);
      let g = cells.get(k); if (!g) cells.set(k, (g = new Rocks(100 + cells.size * 7, { ground: F.height })));
      return g;
    },
    flush() { for (const g of cells.values()) { const m = g.mesh({ name: 'r9-rocks' }); if (m) root.add(m); } cells.clear(); },
    add(kind, x, z, s, o) { ctx.add(kind, x, z, s, o); },
    slope(x, z, e = 1.5) { return Math.hypot(F.height(x + e, z) - F.height(x - e, z), F.height(x, z + e) - F.height(x, z - e)) / (2 * e); },
    low(x, z, r) { let h = F.height(x, z); for (let i = 0; i < 8; i++) { const a = i * 0.785; h = Math.min(h, F.height(x + Math.cos(a) * r, z + Math.sin(a) * r)); } return h; },
    /** Wears a patch of bare earth into the ground. */
    tread(x, z, rx, rz = rx) {
      const e = Math.max(rx, rz) + 2;
      for (let j = Math.max(0, Math.floor((z - e - F.z0) / F.step)); j <= Math.min(F.nz - 1, Math.ceil((z + e - F.z0) / F.step)); j++)
        for (let i = Math.max(0, Math.floor((x - e - F.x0) / F.step)); i <= Math.min(F.nx - 1, Math.ceil((x + e - F.x0) / F.step)); i++) {
          const px = F.x0 + i * F.step, pz = F.z0 + j * F.step, k = j * F.nx + i;
          const d = (Math.hypot((px - x) / rx, (pz - z) / rz) - 1) * Math.min(rx, rz) + (noise(px * 0.4, pz * 0.4) - 0.5) * 1.6;
          const v = smooth(0.8, -0.8, d); if (v <= 0) continue;
          F.A[k * 4] = Math.max(F.A[k * 4], Math.round(v * 255)); F.B[k * 4] = Math.min(F.B[k * 4], Math.round(255 * (1 - smooth(0.1, 0.5, v))));
        }
      F.uniforms.uFieldA.value.needsUpdate = true;
    },
  };
  return W;
}
