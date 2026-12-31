import * as THREE from 'three';
import { G } from '../../state.js';
import { clamp, lerp, smooth, noise } from '../../core.js';
import { shapeSet, curve } from '../geo.js';
import { pitD, carveAt, inBand, LAND, laneU } from './shape.js';
import { dress } from './looks.js';
import { makeMarks } from './marks.js';

// Fits jump crossings into a built area: carves the ground, keeps scenery off, adds colliders and models.

const listOf = (D) => (Array.isArray(D.jumps) && D.jumps[0]?.wx ? D.jumps : null);

/** Visits every field cell within r of (x, z). */
function cells(F, x, z, r, fn) {
  const i0 = Math.max(0, Math.floor((x - r - F.x0) / F.step)), i1 = Math.min(F.nx - 1, Math.ceil((x + r - F.x0) / F.step));
  const j0 = Math.max(0, Math.floor((z - r - F.z0) / F.step)), j1 = Math.min(F.nz - 1, Math.ceil((z + r - F.z0) / F.step));
  for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) fn(j * F.nx + i, F.x0 + i * F.step, F.z0 + j * F.step);
}
const b8 = (v) => (v <= 0 ? 0 : v >= 1 ? 255 : (v * 255 + 0.5) | 0);

/** Measures the banks of one crossing on the untouched ground. */
function survey(J, H, waterY) {
  const S = Object.create(J);
  const lo = -J.left - J.tail - 3, hi = J.right + J.tail + 3, n = Math.ceil(hi - lo) + 1, off = J.hd + 1.6;
  const bank = [-1, 1].map((sg) => {
    const a = new Float32Array(n);
    for (let i = 0; i < n; i++) a[i] = H(J.wx(lo + i, sg * off), J.wz(lo + i, sg * off));
    return a;
  });
  const at = (k, u) => { const f = clamp(u - lo, 0, n - 1.001), i = f | 0; return lerp(bank[k][i], bank[k][i + 1], f - i); };
  S.bank = (u, sg) => at(sg < 0 ? 0 : 1, u);
  S.span = (u, v) => lerp(at(0, u), at(1, u), clamp((v + off) / (2 * off), 0, 1));
  S.mid = S.span(0, 0);
  S.low = Math.min(S.bank(0, -1), S.bank(0, 1));
  // level of the water or the floor of the pit
  S.floor = J.over ? waterY : J.wet ? S.low - J.drop * 0.45 : S.low - J.drop;
  S.stone = J.over ? Math.max(waterY + 0.38, Math.min(S.low, waterY + 0.6)) : S.low - 0.12;
  return S;
}

function carve(F, S) {
  const { A, B, C, H } = F, half = F.uniforms.uFieldH.value.image.data;
  cells(F, S.x, S.z, S.bound, (k, x, z) => {
    const u = S.u(x, z), v = S.v(x, z), q = k * 4, a = Math.abs(v) - S.hd;
    if (u < -S.left - S.tail - 3 || u > S.right + S.tail + 3 || a > 6) return;
    const n = (noise(x * 0.4, z * 0.4) - 0.5) * 1.2;
    const wear = smooth(Math.min(S.w, 2) + 0.4, Math.min(S.w, 2) - 0.8, Math.abs(u) + n) * smooth(3.2, 0.8, a) * (S.wear ?? 0.55) * (1 - C[q + 3] / 255);
    if (!S.over) B[q + 1] = b8((B[q + 1] / 255) * Math.max(smooth(S.w, S.w + 2, Math.abs(u) + n), smooth(3, 5, a + n)));
    if (wear > 0 && !S.over) {
      A[q] = Math.max(A[q], b8(wear)); B[q] = b8((B[q] / 255) * (1 - wear)); B[q + 1] = b8((B[q + 1] / 255) * (1 - wear));
    }
    if (!S.carve) {
      if (S.kind === 'hurdle' && Math.abs(v) < 1.6 && u > -S.left && u < S.right) {
        const t = smooth(0.5, 1.6, Math.abs(v));
        B[q + 1] = b8((B[q + 1] / 255) * t); B[q] = b8((B[q] / 255) * (0.3 + 0.7 * t)); A[q + 3] = b8((A[q + 3] / 255) * (0.7 + 0.3 * t));
      }
      return;
    }
    const d = pitD(S, u, v);
    if (d > 3) return;
    if (S.dry) {
      // the ground stays whole; openChasms cuts the hole when it is drawn
      const t = smooth(1.6, 0.2, d + n * 0.4);
      B[q] = b8((B[q] / 255) * (1 - t)); B[q + 1] = b8((B[q + 1] / 255) * (1 - t));
      A[q] = Math.max(A[q], b8(t * 0.8));
      return;
    }
    let h = carveAt(S, x, z, H[k], S.low);
    if (S.hasWater) h = Math.max(h, Math.min(H[k], F.waterY + 0.15));
    H[k] = h; half[k] = THREE.DataUtils.toHalfFloat(h);
    const t = smooth(2.2, 0.6, d + n * 0.5);
    B[q] = b8((B[q] / 255) * (1 - t)); B[q + 1] = b8((B[q + 1] / 255) * (1 - t)); C[q + 3] = b8((C[q + 3] / 255) * (1 - t));
    A[q] = b8((A[q] / 255) * (1 - t));
    A[q + 1] = Math.max(A[q + 1], b8(t * (S.sand ?? 0.8)));
    A[q + 3] = Math.min(A[q + 3], b8(lerp(1, 0.75, smooth(0.8, -2, d))));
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

/** Opens the terrain, and any water plane hidden beneath it, over each chasm. The outline matches crackHalf in shape.js. */
function openChasms(roots, sites) {
  const list = sites.filter((S) => S.dry && S.carve);
  if (!list.length) return;
  const n = list.length, V = (f) => ({ value: list.map((S) => new THREE.Vector4(...f(S))) });
  const U = {
    uJumpA: V((S) => [S.x, S.z, S.c, S.s]),
    uJumpB: V((S) => [S.pl, S.pr, S.hd, S.tail]),
    uJumpC: V((S) => [S.seed, S.w, S.square ? 0 : 1, S.bound]),
  };
  const head = `uniform vec4 uJumpA[${n}]; uniform vec4 uJumpB[${n}]; uniform vec4 uJumpC[${n}];
bool jumpHole(vec2 p, float m){
  for (int i = 0; i < ${n}; i++) {
    vec4 a = uJumpA[i], b = uJumpB[i], c = uJumpC[i];
    vec2 d = p - a.xy;
    if (abs(d.x) > c.w || abs(d.y) > c.w) continue;
    float u = d.x*a.z - d.y*a.w, v = d.x*a.w + d.y*a.z;
    float o = u < 0. ? -u - b.x : u - b.y;
    if (o > b.w + m || abs(v) > b.z + 1. + m) continue;
    float ph = c.x + (v < 0. ? 0. : 2.1);
    float wob = c.z*(sin(u*.7 + ph)*.3 + sin(u*1.9 + ph*1.7)*.12)*(.4 + .6*smoothstep(c.y*.6, c.y + 1.5, abs(u)));
    if (abs(v) < (b.z + wob)*(1. - smoothstep(0., b.w, o)) + m) return true;
  }
  return false;
}
`;
  roots.forEach((root, i) => root?.traverse((o) => {
    const m = o.material;
    if (!m?.userData.u || m.userData.jumpHole) return;
    m.userData.jumpHole = true;
    Object.assign(m.userData.u, U);
    const prev = m.onBeforeCompile, key = m.customProgramCacheKey() + '|jump' + n + (i ? 'w' : '');
    m.customProgramCacheKey = () => key;
    m.onBeforeCompile = function (s, r) {
      prev.call(this, s, r);
      const at = '#include <color_fragment>';
      s.fragmentShader = s.fragmentShader.replace('varying vec3 vHdW;', 'varying vec3 vHdW;\n' + head).replace(at, `${at}\nif (jumpHole(vHdW.xz, ${i ? '0.6' : '0.'})) discard;\n`);
    };
    m.needsUpdate = true;
  }));
}

/** Wraps an area's scenery so that crossings are carved first and kept clear. */
export function jumpScene(D, scene) {
  const list = listOf(D);
  if (!list || !D.land) return scene;
  return {
    ...scene,
    reserve(ctx) {
      const { A, F } = ctx;
      for (const t of D.jumpTrails || []) track(F, t);
      const sites = (A.jumps = list.map((J) => Object.assign(survey(J, F.height, F.waterY), { hasWater: !D.waterSet.empty || !D.surfSet?.empty || !!D.terrain?.sea })));
      for (const S of sites) carve(F, S);
      for (const k of ['uFieldH', 'uFieldA', 'uFieldB', 'uFieldC']) F.uniforms[k].value.needsUpdate = true;
      const keep = [];
      for (const S of sites) {
        const ext0 = S.carve ? S.tail : 0;
        for (let u = -S.left - ext0; u <= S.right + ext0; u += 2) {
          const ext = Math.abs(u) < S.w + 1 ? S.hd + 3 : u < -S.pl - ext0 || u > S.pr + ext0 ? 1 : S.hd + 0.5;
          for (let v = -ext; v <= ext + 0.01; v += 2) keep.push([S.wx(u, v), S.wz(u, v), 1.8]);
        }
      }
      for (const S of sites) for (const [ax, az, bx, bz] of S.walls || []) for (let t = 0; t <= 1; t += 0.25) keep.push([lerp(ax, bx, t), lerp(az, bz, t), 1.8]);
      for (const q of keep) ctx.take(...q);
      // scenery that reads D.spots sees the crossings too
      if (!D.jumpSpots) { D.jumpSpots = true; D.spots.push(...keep); }
      // plants the scenery would drop into a crossing are left out
      const add = ctx.add, big = /tree|pine|willow|birch|maple|palm$|blossom|canopy|ancient|boulder|cliff|cypress|ginkgo|autumn$/;
      ctx.add = (kind, x, z, s = 1, o) => {
        for (const S of sites) {
          if (Math.abs(x - S.x) > S.bound + 4 || Math.abs(z - S.z) > S.bound + 4) continue;
          const u = S.u(x, z), v = S.v(x, z), m = big.test(kind) ? 2.2 : 0.4;
          if (Math.abs(u) < S.w + m && Math.abs(v) < S.hd + 3 + m) return;
          if (S.carve ? pitD(S, u, v) < m + 0.6 : inBand(S, x, z, m)) return;
        }
        return add(kind, x, z, s, o);
      };
      scene.reserve?.(ctx);
    },
    build(ctx) {
      scene.build?.(ctx);
      dress(ctx.A, ctx.A.jumps, ctx);
    },
    after(ctx) {
      scene.after?.(ctx);
      openChasms([ctx.A.world?.terrain, ctx.A.water?.object], ctx.A.jumps);
    },
  };
}

const box = (S, u0, u1, hd, passable) => {
  const u = (u0 + u1) / 2;
  return { x: S.wx(u, 0), z: S.wz(u, 0), hw: (u1 - u0) / 2, hd, ry: S.yaw, c: S.c, s: S.s, tall: 0, passable, jump: S };
};

/** Height walkers and the camera use over a crossing. */
export function deckY(S, u, v, h) {
  if (S.kind === 'hurdle') return h;
  if (S.kind === 'stones') {
    const k = smooth(S.hd + 0.6, S.hd - 1.4, Math.abs(v));
    return lerp(S.over ? h : S.span(u, v), S.stone, k);
  }
  return S.span(u, v);
}

/** Adds colliders, the walking height over each crossing and the markers. */
export function buildJumps(A, D) {
  const list = listOf(D); if (!list) return;
  const ground = A.ground;
  if (!A.jumps) {
    A.jumps = list.map((J) => survey(J, ground, A.field?.waterY ?? -0.9));
    for (const S of A.jumps) S.carve = false;
    dress(A, A.jumps, null);
  }
  const sites = A.jumps;
  for (const S of sites) {
    S.cols = [box(S, -S.w, S.w, S.hd, true)];
    for (const [sg, p, e] of [[-1, S.pl, S.left], [1, S.pr, S.right]]) {
      const add = (a, b, hd) => { if (b > a + 0.2) S.cols.push(sg < 0 ? box(S, -b, -a, hd, false) : box(S, a, b, hd, false)); };
      add(S.w, p, S.hd); add(p, e, S.wing);
    }
    for (const [ax, az, bx, bz] of S.walls || []) {
      const ry = Math.atan2(-(bz - az), bx - ax);
      S.cols.push({ x: (ax + bx) / 2, z: (az + bz) / 2, hw: Math.hypot(bx - ax, bz - az) / 2 + 0.5, hd: 0.8, ry, c: Math.cos(ry), s: Math.sin(ry), tall: 0, passable: false, jump: S });
    }
    for (const c of S.cols) A.addCol(c);
  }
  if (!A.navBlocked) A.navBlocked = (x, z, r) => { for (const [ox, oz] of [[0, 0], [-1, 0], [1, 0], [0, -1], [0, 1]]) for (const c of A.near(x + ox * r, z + oz * r)) if (!c.passable && A.hitTest(c, x, z, r)) return true; return false; };

  const open = sites.filter((S) => S.open);
  if (open.length) {
    A.ground = (x, z) => {
      const h = ground(x, z);
      for (let i = 0; i < open.length; i++) {
        const S = open[i];
        if (Math.abs(x - S.x) > S.bound || Math.abs(z - S.z) > S.bound) continue;
        const u = S.u(x, z), v = S.v(x, z);
        if (Math.abs(v) > S.hd + 1.6 || u < -S.pl - 1 || u > S.pr + 1) continue;
        const y = deckY(S, u, v, h);
        return S.over || S.dry ? y : lerp(Math.max(h, y), h, smooth(S.hd + 0.8, S.hd + 1.6, Math.abs(v)));
      }
      return h;
    };
  }
  for (const S of sites) {
    /** A clear spot on bank sg (-1 near, +1 far), as close to lateral offset u as the ground allows. */
    S.spot = (sg, u = 0, back = LAND, r = 0.45) => {
      const u0 = laneU(S, u);
      for (const dv of [0, 0.5, -0.4, 1.1, 1.8, 2.6]) for (const du of [0, 0.6, -0.6, 1.2, -1.2, 2, -2]) {
        const q = laneU(S, u0 + du, 0.3), p = S.at(q, sg * (S.hd + Math.max(0.6, back + dv)));
        if (A.inside(p.x, p.z) && !A.blocked(p.x, p.z, r)) return p;
      }
      return S.at(0, sg * (S.hd + back));
    };
  }
  if (!G.noRender) makeMarks(A, sites);
}
