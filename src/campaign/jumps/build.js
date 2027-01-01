import * as THREE from 'three';
import { lerp, smooth, noise } from '../../core.js';
import { shapeSet, curve } from '../geo.js';
import { dist, poolD, TUNE } from './shape.js';
import { dress } from './looks.js';

// Fits jump obstacles into a built area: levels the ground, keeps scenery off, adds colliders and models.

const listOf = (D) => (Array.isArray(D.jumps) && D.jumps[0]?.blocks ? D.jumps : null);
const b8 = (v) => (v <= 0 ? 0 : v >= 1 ? 255 : (v * 255 + 0.5) | 0);

function cells(F, x, z, r, fn) {
  const i0 = Math.max(0, Math.floor((x - r - F.x0) / F.step)), i1 = Math.min(F.nx - 1, Math.ceil((x + r - F.x0) / F.step));
  const j0 = Math.max(0, Math.floor((z - r - F.z0) / F.step)), j1 = Math.min(F.nz - 1, Math.ceil((z + r - F.z0) / F.step));
  for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) fn(j * F.nx + i, F.x0 + i * F.step, F.z0 + j * F.step);
}
const boxD = (S, u, v, pad = 0) => {
  const [u0, v0, u1, v1] = S.box, du = Math.max(u0 - u, u - u1, 0), dv = Math.max(v0 - pad - v, v - v1 - pad, 0);
  return Math.hypot(du, dv);
};

/** A per-build copy of a compiled site. */
function survey(J, H) {
  const S = Object.create(J);
  S.blocks = J.blocks.map((b) => ({ ...b, site: S }));
  const [u0, v0, u1, v1] = J.box;
  let sum = 0, n = 0;
  for (let i = 0; i <= 4; i++) for (let k = 0; k <= 4; k++) {
    const u = lerp(Math.max(u0, -5), Math.min(u1, 5), i / 4), v = lerp(v0 - 1, v1 + 1, k / 4);
    sum += H(J.wx(u, v), J.wz(u, v)); n++;
  }
  S.base = sum / n;
  return S;
}

function shape(F, S, wet) {
  const { A, B, C, H } = F, half = F.uniforms.uFieldH.value.image.data, P = S.pool;
  if (wet && P) S.base = Math.max(S.base, F.waterY + 1.3);
  if (P) S.water = S.base - 0.35;
  cells(F, S.x, S.z, S.bound + 10, (k, x, z) => {
    const u = S.u(x, z), v = S.v(x, z), q = k * 4, d = boxD(S, u, v, 2.5);
    let h = H[k];
    if (S.level !== false && d < 6) h = lerp(h, S.base, smooth(6, 0.5, d));
    if (d < 3) {
      const t = smooth(2.5, 0, d);
      B[q + 1] = b8((B[q + 1] / 255) * (1 - t));
      let near = 9; for (const b of S.blocks) near = Math.min(near, dist(b, x, z));
      const m = smooth(1.2, 0.2, near);
      B[q] = b8((B[q] / 255) * (1 - m));
      A[q + 3] = Math.min(A[q + 3], b8(lerp(1, 0.6, smooth(1.6, 0, near))));
    }
    if (P) {
      const e = poolD(P, u, v), n = (noise(x * 0.4, z * 0.4) - 0.5) * 1.2;
      if (e < 3) {
        h = Math.min(h, lerp(h, S.base - 1.1, smooth(0.8, -1.0, e)));
        const t = smooth(2.2, 0.6, e + n * 0.5);
        B[q] = b8((B[q] / 255) * (1 - t)); B[q + 1] = b8((B[q + 1] / 255) * (1 - t)); C[q + 3] = b8((C[q + 3] / 255) * (1 - t));
        A[q] = b8((A[q] / 255) * (1 - t));
        A[q + 1] = Math.max(A[q + 1], b8(t * (P.sand ?? 0.8)));
        A[q + 3] = Math.min(A[q + 3], b8(lerp(1, 0.75, smooth(0.8, -2, e))));
      }
    }
    if (h !== H[k]) { H[k] = h; half[k] = THREE.DataUtils.toHalfFloat(h); }
  });
}

function track(F, t) {
  const set = shapeSet([{ path: (t.sharp ? t.pts : curve(t.pts, t.w)).map(([x, z]) => [x, z]), w: 0.9, sharp: true }], 4);
  const [x0, z0, x1, z1] = set.box;
  cells(F, (x0 + x1) / 2, (z0 + z1) / 2, Math.max(x1 - x0, z1 - z0) / 2 + 3, (k, x, z) => {
    const v = smooth(0.9, -0.6, set.d(x, z, 3) + (noise(x * 0.3, z * 0.3) - 0.5)) * 0.85, q = k * 4;
    if (v <= 0) return;
    F.A[q] = Math.max(F.A[q], b8(v)); F.A[q + 2] = b8((F.A[q + 2] / 255) * (1 - v)); F.B[q] = b8((F.B[q] / 255) * (1 - v));
  });
}

function settle(S, H) {
  for (const b of S.blocks) {
    const g = H(b.x, b.z);
    b.top = (S.level === false ? g : S.base) + b.h;
    let lo = g;
    for (const [a, c] of [[1, 1], [1, -1], [-1, 1], [-1, -1], [1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const lu = a * (b.r || b.hw), lv = c * (b.r || b.hd);
      lo = Math.min(lo, H(b.x + lu * b.c + lv * b.s, b.z - lu * b.s + lv * b.c));
    }
    b.foot = lo;
  }
}

/** Wraps an area's scenery so that obstacles are fitted first and kept clear. */
export function jumpScene(D, scene) {
  const list = listOf(D);
  if (!list || !D.land) return scene;
  return {
    ...scene,
    reserve(ctx) {
      const { A, F } = ctx;
      for (const t of D.jumpTrails || []) track(F, t);
      const sites = (A.jumps = list.map((J) => survey(J, F.height)));
      const wet = !D.waterSet.empty || !D.surfSet.empty || !!D.terrain?.sea;
      for (const S of sites) { shape(F, S, wet); settle(S, F.height); }
      for (const k of ['uFieldH', 'uFieldA', 'uFieldB', 'uFieldC']) F.uniforms[k].value.needsUpdate = true;
      const keep = [];
      for (const S of sites) {
        const [u0, v0, u1, v1] = S.box, e = S.pool ? S.pool.tail : 0;
        for (let u = u0 - e; u <= u1 + e + 1.9; u += 2) for (let v = v0 - 2.5; v <= v1 + 4.4; v += 2) keep.push([S.wx(u, v), S.wz(u, v), 1.8]);
      }
      for (const q of keep) ctx.take(...q);
      if (!D.jumpSpots) { D.jumpSpots = true; D.spots.push(...keep); }
      const add = ctx.add, big = /tree|pine|willow|birch|maple|palm$|blossom|canopy|ancient|boulder|cliff|cypress|ginkgo|autumn$|kopje|spire/;
      ctx.add = (kind, x, z, s = 1, o) => {
        for (const S of sites) {
          if (Math.abs(x - S.x) > S.bound + 8 || Math.abs(z - S.z) > S.bound + 8) continue;
          const u = S.u(x, z), v = S.v(x, z), m = big.test(kind) ? 2.5 : 0.5;
          if (boxD(S, u, v, 3) < m || (S.pool && poolD(S.pool, u, v) < m + 0.5)) return;
        }
        return add(kind, x, z, s, o);
      };
      scene.reserve?.(ctx);
    },
    build(ctx) {
      scene.build?.(ctx);
      dress(ctx.A, ctx.A.jumps, ctx.F.height);
    },
  };
}

const collider = (b, passable) => (b.r ? { x: b.x, z: b.z, r: b.r, tall: 0, passable, climb: b } : { x: b.x, z: b.z, hw: b.hw, hd: b.hd, ry: b.yaw, c: b.c, s: b.s, tall: 0, passable, climb: b });

/** Adds colliders and folds block tops into the ground height. */
export function buildJumps(A, D) {
  const list = listOf(D); if (!list) return;
  const ground = A.ground;
  if (!A.jumps) {
    A.jumps = list.map((J) => { const S = survey(J, ground); S.pool = null; settle(S, ground); return S; });
    dress(A, A.jumps, ground);
  }
  const sites = A.jumps, W = (A.climb = { sites, ground, ghost: false });

  for (const S of sites) {
    for (const b of S.blocks) A.addCol(collider(b, !b.wall));
    if (S.pool) {
      const P = S.pool;
      A.addCol({ x: S.wx(0, P.v), z: S.wz(0, P.v), hw: P.w + P.tail, hd: P.d, ry: S.yaw, c: S.c, s: S.s, tall: 0, passable: true, climb: S });
    }
  }
  // Everyone else treats blocks and pools as solid. The player and their partner move through their own rules.
  const hit = A.hitTest.bind(A);
  A.hitTest = (c, x, z, r) => (c.climb && W.ghost ? null : hit(c, x, z, r));
  if (!A.navBlocked) A.navBlocked = (x, z, r) => { for (const [ox, oz] of [[0, 0], [-1, 0], [1, 0], [0, -1], [0, 1]]) for (const c of A.near(x + ox * r, z + oz * r)) if (!c.passable && A.hitTest(c, x, z, r)) return true; return false; };

  /** The site around a point, if any. */
  W.siteAt = (x, z, m = TUNE.near) => {
    for (let i = 0; i < sites.length; i++) {
      const S = sites[i], R = S.bound + m;
      if (Math.abs(x - S.x) > R || Math.abs(z - S.z) > R) continue;
      if (boxD(S, S.u(x, z), S.v(x, z)) <= m) return S;
    }
    return null;
  };
  /** Highest block top under a point, or -Infinity. */
  W.top = (S, x, z, m = 0, lim = Infinity) => {
    let t = -Infinity;
    for (const b of S.blocks) if (b.top > t && b.top <= lim && Math.abs(x - b.x) < b.ext + m && Math.abs(z - b.z) < b.ext + m && dist(b, x, z) < m) t = b.top;
    return t;
  };
  W.blockAt = (S, x, z, m = 0) => {
    let best = null;
    for (const b of S.blocks) if ((!best || b.top > best.top) && dist(b, x, z) < m) best = b;
    return best;
  };
  /** Terrain height, level with the banks over a pool's rim. */
  W.floor = (S, x, z) => {
    if (!S.pool) return ground(x, z);
    const e = poolD(S.pool, S.u(x, z), S.v(x, z));
    return e > 1.5 ? ground(x, z) : e > 0 ? Math.max(ground(x, z), S.base) : S.water - 0.3;
  };
  W.wet = (S, x, z) => !!S.pool && poolD(S.pool, S.u(x, z), S.v(x, z)) < 0;
  /** Surface height at a point. */
  W.y = (S, x, z) => Math.max(W.floor(S, x, z), W.top(S, x, z));
  /** Solid scenery of the area itself. */
  W.solid = (x, z, r) => { W.ghost = true; const s = A.blocked(x, z, r); W.ghost = false; return s; };

  A.ground = (x, z) => {
    for (let i = 0; i < sites.length; i++) {
      const S = sites[i];
      if (Math.abs(x - S.x) > S.bound + 2 || Math.abs(z - S.z) > S.bound + 2) continue;
      return W.y(S, x, z);
    }
    return ground(x, z);
  };
}
