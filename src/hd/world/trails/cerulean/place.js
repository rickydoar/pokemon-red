import * as THREE from 'three';
import { TRAILS, TRAIL_SPOTS, trailAt, trailGrass, alongTrail } from '../../../../explore/trails.js';
import { G as GAME } from '../../../../state.js';
import { rng } from '../../../../core.js';
import { Kit } from '../../../town/kit.js';
import { mesh } from '../../../town/mat.js';

// Placement helpers shared by the Cerulean and cape trail scenery.

export const yawTo = ([x, z], [tx, tz]) => Math.atan2(tx - x, tz - z);
/** Local frame: (a, b) -> world [x, z], with +b along yaw. */
export const frameAt = ([x, z], ry) => { const c = Math.cos(ry), s = Math.sin(ry); return (a, b = 0) => [x + a * c + b * s, z - a * s + b * c]; };
/** Rotation that points a signpost arm (+X) toward `to`. */
export const armTo = (p, to) => yawTo(p, to) - Math.PI / 2;
export const hasFlag = (k) => !!GAME.S?.flags?.[k];

/** A prop that comes and goes with a story flag. Returns { object, update }. */
export function toggled([x, z], y, ry, shown, fn, seed = 7) {
  const K = new Kit(seed); fn(K);
  const object = new THREE.Group(); object.add(mesh(K));
  object.position.set(x, y, z); object.rotation.y = ry;
  const update = () => { object.visible = shown(); }; update();
  return { object, update };
}

const SOFT = /flowers|fern|pebbles|mushroom|glowshroom|reeds/;

export function placer(set, { G, F, take, free, add }) {
  const R = rng(set.length * 977), lines = {};
  for (const t of TRAILS) if (t.set === set) lines[t.id] = alongTrail(t, 0.5);
  const nearSpot = (x, z, m) => TRAIL_SPOTS.some(([a, b, r]) => Math.abs(a - x) < 8 && Math.hypot(a - x, b - z) < Math.min(r, 2) + m);
  const put = (kind, x, z, s = 1, o = {}) => add(kind, x, z, s, { r: R() * 6.283, ...o, trail: true });
  const P = {
    R, lines, add: put, nearSpot,
    rnd: (a, b) => a + (b - a) * R(),
    pick: (a) => a[Math.floor(R() * a.length)],
    /** Sample of trail `id` nearest to (x, z); `yaw` runs along the trail and at(o) steps sideways. */
    on(id, x, z) {
      let best, bd = 1e9;
      for (const p of lines[id]) { const d = Math.hypot(p.x - x, p.z - z); if (d < bd) { bd = d; best = p; } }
      return { ...best, c: [best.x, best.z], yaw: Math.atan2(best.nz, -best.nx), at: (o, f = 0) => [best.x + best.nx * o + best.nz * f, best.z + best.nz * o - best.nx * f] };
    },
    /** Points along one edge of a trail between two places. */
    edge(id, a, b, o, step = 2.5) {
      const L = lines[id], idx = ([x, z]) => { let k = 0, bd = 1e9; L.forEach((p, i) => { const d = Math.hypot(p.x - x, p.z - z); if (d < bd) { bd = d; k = i; } }); return k; };
      const i0 = idx(a), i1 = idx(b), n = Math.max(1, Math.round(Math.abs(i1 - i0) / 2 / step)), out = [];
      for (let k = 0; k <= n; k++) { const p = L[Math.round(i0 + ((i1 - i0) * k) / n)], q = typeof o === 'function' ? o(p) : o; out.push([p.x + p.nx * q, p.z + p.nz * q]); }
      return out;
    },
    hold(pts, r = 0.8) {
      for (let i = 0; i < pts.length - 1; i++) {
        const [ax, az] = pts[i], [bx, bz] = pts[i + 1], n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / r));
        for (let k = 0; k <= n; k++) take(ax + ((bx - ax) * k) / n, az + ((bz - az) * k) / n, r);
      }
    },
    low([x, z], r) { let h = F.height(x, z); for (let i = 0; i < 8; i++) h = Math.min(h, F.height(x + Math.cos(i * 0.785) * r, z + Math.sin(i * 0.785) * r)); return h; },
    high([x, z], r) { let h = F.height(x, z); for (let i = 0; i < 8; i++) h = Math.max(h, F.height(x + Math.cos(i * 0.785) * r, z + Math.sin(i * 0.785) * r)); return h; },
    /** One nature item if the spot is open. */
    plant(kind, [x, z], s = 1, o = {}, m = 0.5) {
      const soft = SOFT.test(kind), t = trailAt(x, z);
      if (G.waterDist(x, z) < (o.wet ?? 1) || nearSpot(x, z, soft ? -0.9 : m) || trailGrass(x, z, 1.1) || G.tallAt(x, z) > 0.05) return false;
      if (t.t && t.c < (soft ? 1.9 : (o.lane ?? 2.4) + m)) return false;
      if (!free(x, z, soft ? 0.05 : m)) return false;
      const { wet, lane, ...rest } = o;
      put(kind, x, z, s, soft ? rest : { space: m, ...rest });
      return true;
    },
    /** Scatters up to n items in a ring sector around c (degrees clockwise from north). */
    scatter(c, n, [r0, r1], [a0, a1], pick, m = 0.5) {
      for (let i = 0, made = 0; i < n * 5 && made < n; i++) {
        const a = ((a0 + R() * (a1 - a0)) * Math.PI) / 180, d = r0 + R() * (r1 - r0);
        const [kind, s, o] = pick(made);
        if (P.plant(kind, [c[0] + Math.sin(a) * d, c[1] - Math.cos(a) * d], s, o, m)) made++;
      }
    },
    /** Scatters items along both sides of a trail. */
    verge(id, every, [o0, o1], pick, { m = 0.4, skip = () => false } = {}) {
      const L = lines[id], n = Math.max(1, Math.round(every * 2));
      for (let i = 0, k = 0; i < L.length; i += n, k++) for (const side of [-1, 1]) {
        const p = L[i], o = side * (p.w + o0 + R() * (o1 - o0)), x = p.x + p.nx * o, z = p.z + p.nz * o;
        if (skip(x, z, p)) continue;
        const it = pick(k, side, x, z); if (it) P.plant(it[0], [x, z], it[1], it[2], m);
      }
    },
  };
  return P;
}
