import { rng, smooth, clamp } from '../../../../core.js';
import { QUALITY } from '../../../shared.js';
import { EXTRA_KINDS } from '../../../nature/extra.js';

export const TAU = Math.PI * 2, HP = Math.PI / 2;
export const QK = QUALITY.k;
/** Scale a decorative count with the quality level. */
export const qn = (n, floor = 0.45) => Math.max(1, Math.round(n * Math.max(floor, QK)));
export const face = (x, z, tx, tz) => Math.atan2(tx - x, tz - z);
export const hasKind = (k) => !!EXTRA_KINDS[k];

// NPC, pickup and sign spots. Kept here as well so the layout never depends on load order.
export const SPOTS = [[6, 18], [-5, 22], [22, 18], [-50, 12], [-101, 12], [-78, 24], [8, -30], [7, 42], [-28, 18]];

export const COL = {
  green: 0x2f7a5a, greenLight: 0x4c9a68, greenDark: 0x24584a, iron: 0x2c4a44,
  cream: 0xf4e8cc, stone: 0xcfc3ac, stoneDark: 0xa89c8a, gold: 0xe8b44a,
};

export function makeCtx(ctx) {
  const { G, F, area } = ctx;
  const R = rng(2207); // layout stream: independent of quality so colliders stay fixed
  const D = rng(9173); // decoration stream
  const spurs = []; // extra walkways painted into the ground: { d(x,z), box }
  const grass = [...G.ZONE.route22.grass, ...G.ZONE.route2.grass];
  const skipped = [];
  ctx.site.object.userData.viridianSkipped = skipped;

  const spurDist = (x, z) => { let d = 1e9; for (const s of spurs) if (x > s.b[0] && x < s.b[2] && z > s.b[1] && z < s.b[3]) d = Math.min(d, s.d(x, z)); return d; };
  const nearSpot = (x, z, m) => SPOTS.some(([a, b]) => Math.hypot(a - x, b - z) < m);
  const nearGrass = (x, z, m) => grass.some(([a, b, r]) => Math.hypot(a - x, b - z) < r + m);

  const V = {
    ...ctx, R, D, spurs, spurDist, nearSpot, nearGrass, skipped,
    rnd: (a, b) => a + (b - a) * R(),
    h: (x, z) => F.height(x, z),
    /** True when a solid of radius m fits. */
    ok(x, z, m = 0.5) {
      if (nearSpot(x, z, m + 2.5) || nearGrass(x, z, m + 1.2) || spurDist(x, z) < m + 0.4) return false;
      return G.clear(x, z, m) && ctx.free(x, z, m * 0.8);
    },
    /** Nearest acceptable point around (x,z), or null. */
    find(x, z, m, reach = 2.5) {
      if (V.ok(x, z, m)) return [x, z];
      for (let d = 0.4; d <= reach; d += 0.4) for (let i = 0; i < 12; i++) {
        const a = (i / 12) * TAU, X = x + Math.cos(a) * d, Z = z + Math.sin(a) * d;
        if (V.ok(X, Z, m)) return [X, Z];
      }
      skipped.push([x, z, m]); return null;
    },
    /** Place a prop built by fn(K, c). o: { r: circle collider, box: [hw, hd], tall, mow, reach } */
    put(C, x, z, ry, m, fn, o = {}) {
      const p = V.find(x, z, m, o.reach ?? 2);
      if (!p) return null;
      const [X, Z] = p, a = typeof ry === 'function' ? ry(X, Z) : ry;
      C.put(X, Z, a, (c) => {
        fn(c.K, c);
        if (o.box) { c.rect(o.ox || 0, o.oz || 0, o.box[0], o.box[1], 0, o.tall || 0); c.mow(o.ox || 0, o.oz || 0, o.box[0], o.box[1], 0, o.mow ?? 0.25); }
        else if (o.r !== 0) { const r = o.r ?? m; c.circ(0, 0, r, o.tall || 0); if (r > 0.3) c.mow(0, 0, r * 0.8, r * 0.8, 0, o.mow ?? 0.25); }
      });
      ctx.take(X, Z, o.space ?? m);
      return [X, Z, a];
    },
    /** Split a polyline into runs whose samples all pass the clearance test. */
    runs(pts, m, step = 1, test = V.ok) {
      const out = []; let cur = [];
      const flush = () => { if (cur.length > 1) out.push(cur); cur = []; };
      for (let i = 0; i < pts.length - 1; i++) {
        const [x0, z0] = pts[i], [x1, z1] = pts[i + 1], n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, z1 - z0) / step));
        for (let k = i ? 1 : 0; k <= n; k++) {
          const x = x0 + ((x1 - x0) * k) / n, z = z0 + ((z1 - z0) * k) / n;
          if (test(x, z, m)) cur.push([x, z]); else flush();
        }
      }
      flush();
      return out.filter((r) => Math.hypot(r[0][0] - r.at(-1)[0], r[0][1] - r.at(-1)[1]) > 1.5);
    },
    /** Collide and reserve along a polyline. */
    solidLine(pts, hw, tall = 0) {
      for (let i = 0; i < pts.length - 1; i++) {
        const [x0, z0] = pts[i], [x1, z1] = pts[i + 1], len = Math.hypot(x1 - x0, z1 - z0);
        if (len < 1e-3) continue;
        if (G.edgeDist((x0 + x1) / 2, (z0 + z1) / 2) < hw + len / 2 + 1) area.rect((x0 + x1) / 2, (z0 + z1) / 2, len / 2, hw, Math.atan2(-(z1 - z0), x1 - x0), tall);
        for (let d = 0; d <= len; d += 1) ctx.take(x0 + ((x1 - x0) * d) / len, z0 + ((z1 - z0) * d) / len, hw + 0.3);
      }
    },
    /** Paint a walkway into the terrain masks (before terrain and grass are generated). */
    spur(b, d, pave = 0) {
      spurs.push({ b: [b[0] - 4, b[1] - 4, b[2] + 4, b[3] + 4], d });
      V.paint(b, (x, z, k) => {
        const w = smooth(0.7, -0.6, d(x, z)); if (w <= 0) return;
        F.A[k] = Math.max(F.A[k], Math.round(w * 255));
        F.B[k] = Math.round(F.B[k] * (1 - smooth(0.1, 0.5, w)));
        if (pave && F.C) F.C[k + 3] = Math.max(F.C[k + 3], Math.round(w * pave * 255));
      });
    },
    spurLine(a, b, w, pave = 0) { V.spur([Math.min(a[0], b[0]) - w, Math.min(a[1], b[1]) - w, Math.max(a[0], b[0]) + w, Math.max(a[1], b[1]) + w], (x, z) => G.segDist(x, z, a, b) - w, pave); },
    spurDisc(cx, cz, r, pave = 0) { V.spur([cx - r, cz - r, cx + r, cz + r], (x, z) => Math.hypot(x - cx, z - cz) - r, pave); },
    paint(b, fn) {
      const i0 = clamp(Math.floor(b[0] - 1 - F.x0), 0, F.nx - 1), i1 = clamp(Math.ceil(b[2] + 1 - F.x0), 0, F.nx - 1);
      const j0 = clamp(Math.floor(b[1] - 1 - F.z0), 0, F.nz - 1), j1 = clamp(Math.ceil(b[3] + 1 - F.z0), 0, F.nz - 1);
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) fn(F.x0 + i * F.step, F.z0 + j * F.step, (j * F.nx + i) * 4);
    },
    /** Soften the ground under a structure. */
    shadeGround(x, z, r, k = 0.7) {
      V.paint([x - r, z - r, x + r, z + r], (X, Z, i) => { const v = 1 - (1 - k) * smooth(r + 1, r * 0.5, Math.hypot(X - x, Z - z)); F.A[i + 3] = Math.min(F.A[i + 3], Math.round(v * 255)); });
    },
    mowLine(pts, hw, keep = 0) {
      for (let i = 0; i < pts.length - 1; i++) {
        const a = pts[i], b = pts[i + 1];
        V.paint([Math.min(a[0], b[0]) - hw, Math.min(a[1], b[1]) - hw, Math.max(a[0], b[0]) + hw, Math.max(a[1], b[1]) + hw], (x, z, k) => {
          const d = Math.max(0, G.segDist(x, z, a, b) - hw); F.B[k] = Math.min(F.B[k], Math.round(255 * Math.min(1, keep + d * 1.5)));
        });
      }
    },
    /** Nature item with its own rotation so the shared stream is untouched. */
    add(kind, x, z, s = 1, o = {}) { ctx.add(kind, x, z, s, { r: ((x * 12.9898 + z * 78.233) % 6.283 + 6.283) % 6.283, ...o }); },
  };
  return V;
}

/** Points along an arc. */
export function arc(cx, cz, r, a0, a1, step = 1.2) {
  const n = Math.max(1, Math.ceil((Math.abs(a1 - a0) * r) / step)), out = [];
  for (let i = 0; i <= n; i++) { const a = a0 + ((a1 - a0) * i) / n; out.push([cx + Math.cos(a) * r, cz + Math.sin(a) * r]); }
  return out;
}
/** Resample a polyline at roughly `step` spacing. */
export function resample(pts, step) {
  const out = [pts[0]];
  for (let i = 0; i < pts.length - 1; i++) {
    const [x0, z0] = pts[i], [x1, z1] = pts[i + 1], n = Math.max(1, Math.round(Math.hypot(x1 - x0, z1 - z0) / step));
    for (let k = 1; k <= n; k++) out.push([x0 + ((x1 - x0) * k) / n, z0 + ((z1 - z0) * k) / n]);
  }
  return out;
}
/** Drop collinear interior points. */
export function simplify(pts) {
  if (pts.length < 3) return pts;
  const out = [pts[0]];
  for (let i = 1; i < pts.length - 1; i++) {
    const a = out.at(-1), b = pts[i], c = pts[i + 1];
    const ux = b[0] - a[0], uz = b[1] - a[1], vx = c[0] - b[0], vz = c[1] - b[1];
    if (Math.abs(ux * vz - uz * vx) / (Math.hypot(ux, uz) * Math.hypot(vx, vz) || 1) > 0.02) out.push(b);
  }
  out.push(pts.at(-1));
  return out;
}
