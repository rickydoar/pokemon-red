import { rng, clamp } from '../../../../core.js';
import { QUALITY } from '../../../../hd/shared.js';
import { Kit, FX, mix, mul, curve, sag } from '../../../../hd/town/kit.js';
import { mesh } from '../../../../hd/town/mat.js';
import { CFX, civicMat } from '../../../../hd/world/civic/mat.js';
import { shapeSet, bakeGrid, face } from '../../../geo.js';
import { occupancy } from '../../../build/util.js';
import { AT } from '../layout/city.js';

// Shared palette, geometry helpers and the placement context for Celadon's outdoors.

export { FX, CFX, mix, mul, curve, sag, face };
export const TAU = Math.PI * 2, HP = Math.PI / 2;
export const Q = clamp(QUALITY.k, 0.4, 1.3);
/** Decorative count scaled by quality. Never use for anything that adds colliders. */
export const qn = (n, min = 1) => Math.max(min, Math.round(n * Q));
export const seg = (n, min = 5) => Math.max(min, Math.round(n * clamp(0.5 + 0.5 * Q, 0.6, 1.1)));

export const COL = {
  jade: 0x8ccbb0, jadeLight: 0xbfe6d2, jadeDeep: 0x4f9c86, jadeDark: 0x2f6e62,
  cream: 0xf4e8d0, stone: 0xe6d8bc, stoneDark: 0xc4b496, white: 0xfbf4e6,
  iron: 0x2c3e3c, gold: 0xe8b44e, wood: 0xb07a4c, woodDark: 0x7a5034, woodLight: 0xd0a070,
  soil: 0x6e4a34, glow: 0xffc070, water: 0x48b8c8, rose: 0xf07a9a,
};

// Flower schemes: [main, second, accent].
export const BLOOMS = {
  rose: [0xff5a86, 0xff9ab8, 0xfff2ea],
  blush: [0xff8ab8, 0xffc0d8, 0xffffff],
  sun: [0xffc22a, 0xff8a2a, 0xfff0b0],
  lilac: [0xa878ff, 0xd0a8ff, 0xfff4ff],
  sky: [0x5a90ff, 0x9cc0ff, 0xffffff],
  coral: [0xff5a40, 0xff9a70, 0xffe0a0],
  red: [0xe8304a, 0xff6a70, 0xfff0e8],
  ivory: [0xffffff, 0xfff0c8, 0xffd860],
  wisteria: [0x9a78f0, 0xb898ff, 0xd8c0ff],
};
export const SCHEMES = ['rose', 'sun', 'lilac', 'sky', 'coral', 'blush'];
// Matching palettes of the nature library's `flowers`.
export const WILD = { rose: 2, blush: 7, sun: 1, lilac: 4, sky: 3, coral: 5, red: 5, ivory: 0, wisteria: 4 };
export const RAINBOW = [0xff5a5a, 0xff9a3a, 0xffd84a, 0x6ad06a, 0x4aa8ff, 0x7a6aff, 0xc86ae8];

// material shorthands
export const iron = (K, c = COL.iron) => K.mat(c, 'plain', FX.gloss);
export const gold = (K, c = COL.gold) => K.mat(c, 'plain', FX.gloss);
export const glaze = (K, c = COL.jade) => K.mat(c, 'plain', CFX.enamel);
export const stone = (K, c = COL.stone, tex = 'stone') => K.mat(c, tex);
export const lampGlow = (K, c = COL.glow) => K.mat(c, 'plain', CFX.lamp);

/** Horizontal ring. */
export function ring(K, x, y, z, R, r, n = 16, rs = 4) { K.push(x, y, z, 0, HP); K.torus(0, 0, 0, R, r, n, rs); K.pop(); }
/** Disc facing +Z. */
export function disc(K, x, y, z, r, d = 0.05, n = 16) { K.push(x, y, z, 0, HP); K.cyl(0, 0, 0, r, r, d, n, { b: 0 }); K.pop(); }
/** Flat disc facing up. */
export function top(K, x, y, z, r, n = 16) { K.lathe(x, y, z, [[r, 0], [0, 0]], n); }
/** Cheap unbevelled box. */
export const bx = (K, x, y, z, w, h, d, o) => K.box(x, y, z, w, h, d, { b: 0, ...o });

/** Wrought-iron scroll in the XY plane, curling inward from (x, y). */
export function scroll(K, x, y, z, r, dir = 1, a0 = 0, turns = 1.25, t = 0.022) {
  const n = seg(12, 8), pts = [];
  for (let i = 0; i <= n; i++) {
    const u = i / n, a = a0 + u * turns * TAU, rr = r * (1 - u * 0.72);
    pts.push([x + dir * (Math.cos(a) * rr - Math.cos(a0) * r), y + Math.sin(a) * rr - Math.sin(a0) * r, z]);
  }
  K.tube(pts, t, 4);
}

/** Gilded finial. */
export function finial(K, x, y, z, s = 1) {
  gold(K);
  K.lathe(x, y, z, [[0.12 * s, 0], [0.14 * s, 0.06 * s], [0.06 * s, 0.14 * s], [0.13 * s, 0.26 * s], [0.06 * s, 0.38 * s], [0.025 * s, 0.5 * s], [0, 0.8 * s]], 8, { crease: 0.2 });
}

/** Five-petal flower emblem in the XY plane, the city's crest. */
export function crest(K, x, y, z, r, col = COL.gold, core = COL.jadeDeep, d = 0.06) {
  for (let i = 0; i < 5; i++) {
    const a = HP + (i / 5) * TAU, pts = [];
    for (let k = 0; k <= 8; k++) {
      const t = (k / 8) * TAU, u = 0.55 + Math.cos(t) * 0.45, v = Math.sin(t) * 0.3;
      pts.push([x + (Math.cos(a) * u - Math.sin(a) * v) * r, y + (Math.sin(a) * u + Math.cos(a) * v) * r]);
    }
    glaze(K, col); K.extrude(pts.slice(0, 8), z, z + d, { b: 0, back: false });
  }
  glaze(K, core); disc(K, x, y, z, r * 0.28, d * 1.6, 12);
}

/** Framed sign facing +Z. */
export function plaque(C, text, x, y, z, w, h, o = {}) {
  const K = C.K;
  K.mat(o.frame ?? COL.gold, 'plain', FX.gloss); K.box(x, y, z, w + 0.14, h + 0.14, 0.1, { b: 0.03 });
  C.label(text, x, y, z + 0.058, w, h, { bg: o.bg || '#2c6a5c', fg: o.fg || '#fff4dc', edge: o.edge === undefined ? '#e8c070' : o.edge, shadow: 'rgba(10,40,30,0.6)' }, o.px || 96);
}

/** Lathe whose radius swells into `n` lobes. prof: [r, y, k, w]. */
export function lobed(K, prof, n, amp, segN = 64, x = 0, z = 0) {
  const m = prof.length - 1;
  K.grid(segN, m, (u, v) => {
    const a = u * TAU, [r, py, k = 1, w = 1] = prof[Math.round(v * m)], rr = r + amp * w * Math.cos(a * n);
    return [x + Math.cos(a) * rr, py, z + Math.sin(a) * rr, k];
  }, { flip: true, su: 16, sv: 3 });
}

/** Points on an arc in plan. */
export function arc(cx, cz, r, a0, a1, step = 1) {
  const n = Math.max(2, Math.ceil((Math.abs(a1 - a0) * r) / step)), out = [];
  for (let i = 0; i <= n; i++) { const a = a0 + ((a1 - a0) * i) / n; out.push([cx + Math.cos(a) * r, cz + Math.sin(a) * r]); }
  return out;
}

/** Standalone mesh in the civic material. */
export function solo(fn, seed = 7, o = {}) { const K = new Kit(seed); fn(K); const m = mesh(K, civicMat(), o); K.release(); return m; }

const b8 = (v) => Math.max(0, Math.min(255, Math.round(v * 255)));

/**
 * Placement context. Props are queued and merged into a few wide chunks; colliders and
 * reservations are recorded at once so that placement never depends on quality.
 */
export function makeCity(ctx) {
  const { A, D, F } = ctx;
  const R = rng(20261230), decoR = rng(77), occ = occupancy(), queue = [];
  const paved = shapeSet(D.paving, 20);
  const paveD = bakeGrid([-100, -70, 60, 85], 0.5, (x, z) => paved.d(x, z, 12));
  const keep = [];
  for (const [k, v] of Object.entries(AT)) {
    if (Array.isArray(v[0])) for (const [x, z] of v) keep.push([x, z, 1.8]);
    else keep.push([v[0], v[1], k === 'stroller' ? 4 : k === 'kid' ? 3 : k === 'fountain' ? 1.5 : 2.2]);
    // trainers need a clear line of sight
    if (k.startsWith('t_')) for (let d = 2; d <= 11; d += 1.5) keep.push([v[0] + Math.sin(v[2]) * d, v[1] + Math.cos(v[2]) * d, 1.6]);
  }
  for (const f of [...D.finds, ...D.folk]) keep.push([f.at[0], f.at[1], f.hide === 'tree' ? 3 : 2.2]);
  for (const p of Object.values(D.portals)) keep.push([p.x, p.z, 3], [p.spawn.x, p.spawn.z, 2.6]);
  for (const b of D.buildings) keep.push([b.door.x + b.fx, b.door.z + b.fz, 2.6]);
  const kept = occupancy();
  for (const [x, z, r] of keep) kept.add(x, z, r);

  const houseD = (x, z) => {
    let best = 1e9;
    for (const b of D.buildings) {
      const dx = x - b.x, dz = z - b.z, lx = Math.abs(dx * b.fz - dz * b.fx) - b.w / 2, lz = Math.abs(dx * b.fx + dz * b.fz) - b.d / 2;
      best = Math.min(best, Math.hypot(Math.max(lx, 0), Math.max(lz, 0)) + Math.min(Math.max(lx, lz), 0));
    }
    return best;
  };
  const solidD = (x, z) => {
    let best = 1e9;
    for (const s of D.solids) {
      if (s.r) { best = Math.min(best, Math.hypot(x - s.x, z - s.z) - s.r); continue; }
      const lx = Math.abs(x - s.x) - s.hw, lz = Math.abs(z - s.z) - s.hd;
      best = Math.min(best, Math.hypot(Math.max(lx, 0), Math.max(lz, 0)) + Math.min(Math.max(lx, lz), 0));
    }
    return best;
  };

  const cells = (x0, z0, x1, z1, fn) => {
    const i0 = Math.max(0, Math.floor((x0 - F.x0) / F.step)), i1 = Math.min(F.nx - 1, Math.ceil((x1 - F.x0) / F.step));
    const j0 = Math.max(0, Math.floor((z0 - F.z0) / F.step)), j1 = Math.min(F.nz - 1, Math.ceil((z1 - F.z0) / F.step));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) fn(F.x0 + i * F.step, F.z0 + j * F.step, (j * F.nx + i) * 4);
  };

  const X = {
    ctx, A, D, F, R, h: F.height, paved, occ, kept, cells,
    rnd: (a = 0, b = 1) => a + (b - a) * X.R(),
    /** Runs quality-scaled decoration on its own random stream, so colliders placed later never shift. */
    deco(n, fn) { const keepR = X.R; X.R = decoR; for (let i = 0, m = qn(n); i < m; i++) fn(i); X.R = keepR; },
    pave: (x, z) => (x > -100 && x < 60 && z > -70 && z < 85 ? paveD(x, z) : 12),
    road: (x, z) => D.roadSet.d(x, z, 10),
    shore: (x, z) => D.waterSet.d(x, z, 20),
    edge: (x, z) => D.walk.d(x, z, 30),
    house: houseD, solid: solidD,
    grass: (x, z) => { let b = 1e9; for (const g of D.patches) b = Math.min(b, Math.hypot(x - g.x, z - g.z) - g.r); return b; },
    /** True when a disc of radius r is clear of paths, buildings, people and earlier props. */
    ok(x, z, r = 0.5, o = {}) {
      if (X.pave(x, z) < r + (o.pave ?? 0.2) || X.road(x, z) < r + (o.road ?? 0.3)) return false;
      if (houseD(x, z) < r + (o.house ?? 1.2) || solidD(x, z) < r + 0.2) return false;
      if (X.shore(x, z) < r + (o.shore ?? 1) || X.grass(x, z) < r + 0.5) return false;
      if (o.inside !== false && X.edge(x, z) > -r - (o.edge ?? 0.3)) return false;
      return kept.free(x, z, r) && occ.free(x, z, r);
    },
    take(x, z, r) { occ.add(x, z, r); ctx.take(x, z, r); },
    reserve(x, z, r) { kept.add(x, z, r); ctx.take(x, z, r); },
    /** Keeps a walking lane clear. */
    lane(pts, r = 1.4) {
      for (let i = 0; i < pts.length - 1; i++) {
        const [ax, az] = pts[i], [bx2, bz] = pts[i + 1], n = Math.ceil(Math.hypot(bx2 - ax, bz - az) / (r * 0.8));
        for (let k = 0; k <= n; k++) X.reserve(ax + ((bx2 - ax) * k) / n, az + ((bz - az) * k) / n, r);
      }
    },
    circ(x, z, r, tall = 0) { A.circ(x, z, r, tall); X.take(x, z, r + 0.2); },
    rect(x, z, hw, hd, ry = 0, tall = 0) {
      A.rect(x, z, hw, hd, ry, tall);
      const c = Math.cos(ry), s = Math.sin(ry), long = hw >= hd, L = long ? hw : hd, w = long ? hd : hw, n = Math.max(0, Math.ceil((L - w) / Math.max(w, 0.6)));
      for (let i = -n; i <= n; i++) { const t = n ? (i / n) * (L - w) : 0, u = long ? t : 0, v = long ? 0 : t; X.take(x + u * c + v * s, z - u * s + v * c, w + 0.2); }
    },
    /** Collider along a segment. */
    wall(ax, az, bx2, bz, w = 0.2) { X.rect((ax + bx2) / 2, (az + bz) / 2, Math.hypot(bx2 - ax, bz - az) / 2, w, Math.atan2(-(bz - az), bx2 - ax)); },
    /** Queues a prop at (x, z). fn(K, C). */
    put(x, z, ry, fn, o = {}) {
      queue.push([x, z, ry, fn, o.y ?? F.height(x, z)]);
      if (o.r) X.circ(x, z, o.r, o.tall || 0);
      if (o.box) X.rect(x, z, o.box[0], o.box[1], ry, o.tall || 0);
      if (o.space) X.take(x, z, o.space);
    },
    /** Queues geometry authored in world coordinates. */
    world(x, z, fn) { queue.push([x, z, 0, fn, 0, true]); },
    /** Puts a prop only where it fits. */
    try(x, z, ry, fn, o = {}) { if (!X.ok(x, z, o.fit ?? o.r ?? (o.box ? Math.max(...o.box) : 0.5), o)) return false; X.put(x, z, ry, fn, o); return true; },
    tree(kind, x, z, s = 1, o = {}) {
      const { fit, force, ...rest } = o;
      if (!force && !X.ok(x, z, fit ?? 0.8, { house: 2.5 * s, pave: 0.4, ...o.ok })) return false;
      delete rest.ok;
      ctx.add(kind, x, z, s, { r: X.R() * TAU, ...rest });
      if (X.edge(x, z) < 1) A.circ(x, z, 0.45 * Math.max(1, s), 6);
      X.take(x, z, 1.6 * s);
      return true;
    },
    plant(kind, x, z, s = 1, o = {}) { ctx.add(kind, x, z, s, { r: X.R() * TAU, ...o }); },
    /** Thins the grass in a disc or, with hd, a rectangle. */
    mow(x, z, r, keepK = 0, hd) {
      const e = (hd === undefined ? r : Math.max(r, hd)) + 1;
      cells(x - e, z - e, x + e, z + e, (px, pz, k) => {
        const d = hd === undefined ? Math.hypot(px - x, pz - z) - r : Math.max(Math.abs(px - x) - r, Math.abs(pz - z) - hd);
        if (d < 1) F.B[k] = Math.min(F.B[k], b8(keepK + Math.max(0, d) * (1 - keepK)));
      });
    },
    /** Paints a terrain mask ('path', 'sand', 'pave', 'forest') inside a distance function. */
    paint(name, x0, z0, x1, z1, dist, amt = 1, soft = 0.8) {
      const [arr, c] = { path: [F.A, 0], sand: [F.A, 1], forest: [F.C, 0], pave: [F.C, 3] }[name];
      cells(x0, z0, x1, z1, (px, pz, k) => {
        const v = clamp(0.5 - dist(px, pz) / (soft * 2), 0, 1) * amt;
        if (v <= 0) return;
        arr[k + c] = Math.max(arr[k + c], b8(v));
        if (name !== 'forest') F.B[k] = Math.min(F.B[k], b8(1 - v));
      });
    },
    /** Turns the wide dirt clearings of side trails back into lawn, keeping a narrow path. */
    regrass(t, w = 1.4) {
      const line = shapeSet([{ path: t.pts.map(([x, z]) => [x, z]), w, sharp: true }], 4), main = shapeSet(D.roads, 4);
      const [x0, z0, x1, z1] = shapeSet([{ path: t.pts, sharp: true }]).box;
      cells(x0 - 2, z0 - 2, x1 + 2, z1 + 2, (x, z, k) => {
        if (main.d(x, z, 3) < 1) return;
        const v = clamp(0.5 - line.d(x, z, 3) / 1.2, 0, 1);
        if (b8(v) < F.A[k]) { F.A[k] = b8(v); F.B[k] = Math.max(F.B[k], b8(1 - v)); }
      });
    },
    flush() {
      // Three wide chunks; the world culler splits each into cells.
      const groups = [[], [], []];
      for (const q of queue) groups[q[0] > 50 ? 2 : q[1] > 30 ? 1 : 0].push(q);
      for (const g of groups) {
        if (!g.length) continue;
        const before = ctx.site.object.children.length;
        ctx.site.chunk(0, 0, 0, 0, (C) => {
          for (const [x, z, ry, fn, y, w] of g) {
            if (w) fn(C.K, C); else C.put(x, z, ry, (c) => fn(c.K, c), y);
          }
        }, 320);
        const m = ctx.site.object.children[before];
        if (m) { m.material = civicMat(); m.name = 'celadon-city'; }
      }
      queue.length = 0;
      for (const k of ['uFieldA', 'uFieldB', 'uFieldC']) F.uniforms[k].value.needsUpdate = true;
    },
  };
  return X;
}
