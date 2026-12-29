import * as THREE from 'three';
import { rng } from '../../../../core.js';
import { EXTRA_KINDS } from '../../../nature/extra.js';
import { RockGeo } from './rock.js';

// Fixed spots from tools/dev/spots.md, kept here so placement is identical even when the story module is not loaded.
export const SPOTS = {
  p1: [-8, -182], p2: [6, -198], p3: [8, -180], r31: [50.6, -190.7], r32: [77.2, -192.1], r33: [111.8, -189.4],
  karpguy: [150, -195], i7: [-16, -170], i8: [59.4, -199.4], s4: [8, -162], s6: [154, -206],
};
const SPOT_LIST = Object.values(SPOTS);

export const face = (x, z, tx, tz) => Math.atan2(tx - x, tz - z);

export function makeRegion(ctx) {
  const { G, F, area, site } = ctx;
  const root = new THREE.Group(); root.name = 'pewter-extra';
  const culled = [];
  const W = {
    ctx, G, F, area, site, root, R: rng(2024), D: rng(99), // R: layout (deterministic), D: decoration
    fires: [], glows: [], mist: [], anims: [], skipped: [],
    ok(x, z, m = 0.5) {
      if (!G.clear(x, z, m)) return false;
      for (const [a, b] of SPOT_LIST) if (Math.hypot(a - x, b - z) < m + 2.5) return false;
      return true;
    },
    /** Nearest clear, free point around (x,z). */
    find(x, z, m, reach = 4, space = m) {
      for (let r = 0; r <= reach; r += 0.5) {
        const n = r ? Math.ceil(r * 8) : 1;
        for (let i = 0; i < n; i++) {
          const a = (i / n) * 6.2832, px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r;
          if (W.ok(px, pz, m) && ctx.free(px, pz, space)) return [px, pz];
        }
      }
      W.skipped.push([x, z, m]); return null;
    },
    /** Place a solid prop in a world-space chunk. ry may be a function (x,z)=>ry. */
    put(C, x, z, ry, m, fn, o = {}) {
      const p = W.find(x, z, m, o.reach ?? 3, o.space ?? m); if (!p) return null;
      const [px, pz] = p, a = typeof ry === 'function' ? ry(px, pz) : ry;
      C.put(px, pz, a, (c) => {
        fn(c.K, c);
        if (o.col !== false && o.r !== 0) c.circ(0, 0, o.r ?? m, o.tall || 0);
        if (m > 0.3) c.mow(0, 0, m * 0.8, m * 0.8, 0, 0.25);
      }, o.y);
      ctx.take(px, pz, o.space ?? m);
      return [px, pz, a];
    },
    fire(K, x, y, z, s = 1) { const p = K.world(x, y, z); W.fires.push({ x: p.x, y: p.y, z: p.z, s }); },
    glow(K, x, y, z, r, c, motes = 0) { const p = K.world(x, y, z); W.glows.push({ x: p.x, y: p.y, z: p.z, r, c, motes }); },
    rocks(seed, o = {}) { return new RockGeo(seed, { ground: F.height, ...o }); },
    add(obj, far = 0) {
      root.add(obj);
      if (far && obj.geometry?.boundingSphere) culled.push([obj, far]);
      return obj;
    },
    /** Scale that makes `kind` about `h` tall, falling back to `fb`. */
    fit(kind, h, fb = 1) {
      const K = EXTRA_KINDS[kind]; if (!K) return fb;
      const s = h / (K.h || h);
      return Math.min(2.5, Math.max(0.4, s));
    },
    slope(x, z, e = 1.5) { return Math.hypot(F.height(x + e, z) - F.height(x - e, z), F.height(x, z + e) - F.height(x, z - e)) / (2 * e); },
    low(x, z, r) { let h = F.height(x, z); for (let i = 0; i < 8; i++) { const a = i * 0.785; h = Math.min(h, F.height(x + Math.cos(a) * r, z + Math.sin(a) * r)); } return h; },
    update(cam) {
      if (!cam) return;
      for (const [o, far] of culled) { const s = o.geometry.boundingSphere; o.visible = s.center.distanceTo(cam.position) - s.radius < far; }
    },
  };
  return W;
}
