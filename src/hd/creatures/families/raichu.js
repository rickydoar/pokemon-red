// Shared helpers for Raichu, Clefable and Wigglytuff. Builds on the rigs, faces and
// effects of their pre-evolutions in ./pikachu.js and adds tagged custom surfaces,
// lineage-safe skin weights and a few clip helpers.
import * as THREE from 'three';
import { mon, V, arr, curve, clamp, lerp, smooth, TAU } from './pikachu.js';

export * from './pikachu.js';

const HEAD = /* glsl */`
// Part tag and two surface coordinates written by evolved().
#define PART int(vAux.z*8.+.5)
#define PU vAux.y
#define PV vAux.w
float fTri(float x){ return abs(fract(x)-.5)*2.; }
// Egg: an ellipse that widens toward the bottom by k.
float fEgg(vec2 p, vec2 r, float k){ p.x /= 1.-k*clamp(p.y/r.y,-1.,1.); return cEll(p, r); }
`;

/**
 * mon() with extra per-vertex data. Custom vertices may carry { tag: 1..8, u, v } (u, v in 0..1),
 * read in GLSL as PART, PU and PV. def.tag(p, comp, i) may tag baked shells.
 * def.shinyLook: { line, ao, glow } overrides for the shiny variant.
 */
export function evolved(def) {
  let aux = [];
  const { build, extra, skin, rig } = def;
  def.glslHead = HEAD + (def.glslHead || '');
  def.build = (S, d) => {
    build(S, d);
    if (d.glslFace) d.glslFace = `if (vAux.z < .06) { ${d.glslFace} }`;
  };
  def.extra = (G, S) => {
    aux = [];
    const vert = G.vert.bind(G);
    G.vert = (p, n, w, a = {}) => { aux.push(a.tag || 0, a.u || 0, a.v || 0); return vert(p, n, w, a); };
    extra?.(G, S);
  };
  def.skin = (sk, S) => {
    skin?.(sk, S);
    keepLineage(sk, S);
    if (def.tag) {
      const comp = sk.shells(), A = sk.geo.attributes.aAux.array, P = sk.geo.attributes.position, p = new THREE.Vector3();
      for (let i = 0; i < sk.n; i++) A[i * 4 + 2] = Math.round((def.tag(p.fromBufferAttribute(P, i), comp[i], i, sk) / 8) * 255);
    }
  };
  def.rig = (ctx, S) => {
    const L = ctx.shiny && def.shinyLook;
    if (L) { if (L.line !== undefined) ctx.u.uLine.value.set(L.line); if (L.ao !== undefined) ctx.u.uAO.value.set(L.ao); if (L.glow !== undefined) ctx.u.uGlowC.value.set(L.glow); }
    return rig ? rig(ctx, S) : {};
  };
  const m = mon(def), attach = def.attach;
  def.attach = (ctx) => {
    const geo = ctx.mesh.geometry, fresh = !geo.userData.ready, n0 = geo.attributes.position.count;
    const r = attach(ctx);
    if (fresh) {
      const A = geo.attributes.aAux.array;
      for (let i = 0; i < aux.length / 3; i++) {
        const o = (n0 + i) * 4, tag = aux[i * 3];
        if (!tag) continue;
        A[o + 1] = Math.round(clamp(aux[i * 3 + 1]) * 255); A[o + 2] = Math.round((tag / 8) * 255); A[o + 3] = Math.round(clamp(aux[i * 3 + 2]) * 255);
      }
    }
    return r;
  };
  return m;
}

/** Drop weights of bones that are not ancestors or descendants of the dominant bone. */
function keepLineage(sk, S) {
  const par = S.bones.map((b) => b.parent);
  const up = (a, b) => { for (let x = a; x >= 0; x = par[x]) if (x === b) return true; return false; };
  const ok = par.map((_, a) => par.map((_, b) => up(a, b) || up(b, a)));
  for (const m of sk.w) {
    if (m.size < 2) continue;
    let best = -1, bw = -1;
    for (const [b, x] of m) if (x > bw) { bw = x; best = b; }
    for (const b of [...m.keys()]) if (!ok[best][b]) m.delete(b);
  }
}

// ---------- frames ----------
/** A plane through `at`: X across, Y up, N = X × Y. at(x, y, z) -> Vector3. */
export function plane(at, X, Y, s = 1) {
  const O = V(at), x = V(X).normalize(), y = V(Y); y.addScaledVector(x, -y.dot(x)).normalize();
  const N = new THREE.Vector3().crossVectors(x, y);
  return { O, X: x, Y: y, N, s, at: (a, b, c = 0) => O.clone().addScaledVector(x, a * s).addScaledVector(y, b * s).addScaledVector(N, c) };
}
const mirror = (p, sg) => (sg > 0 ? p : new THREE.Vector3(-p.x, p.y, p.z));

/** Smooth interpolation through [[t, v], ...]. */
export function ease(keys) {
  return (t) => {
    if (t <= keys[0][0]) return keys[0][1];
    let i = 1; while (i < keys.length - 1 && t > keys[i][0]) i++;
    const [t0, a] = keys[i - 1], [t1, b] = keys[i], u = clamp((t - t0) / (t1 - t0));
    const p = keys[i - 2], n = keys[i + 2];
    const m0 = p ? (b - p[1]) / (t1 - p[0]) : (b - a) / (t1 - t0), m1 = n ? (n[1] - a) / (n[0] - t0) : (b - a) / (t1 - t0);
    const h = t1 - t0, u2 = u * u, u3 = u2 * u;
    return (2 * u3 - 3 * u2 + 1) * a + (u3 - 2 * u2 + u) * h * m0 + (-2 * u3 + 3 * u2) * b + (u3 - u2) * h * m1;
  };
}

// ---------- surfaces ----------
/**
 * Closed lens spanning two edge paths in a plane. A and B: t -> Vector2.
 * thick(t, s) half thickness; bend(t, s) offset along the normal.
 * attr(t, s, front, p) where s runs 0 at A to 1 at B and front is +1 or -1.
 */
export function blade(G, F, A, B, { nv = 16, nu = 6, thick, bend = () => 0, round = 0.6, sg = 1, ts, cap = true }, attr) {
  const rows = [], meta = [];
  // sample across the span, denser near the rims
  const S = []; for (let i = 0; i <= nu; i++) S.push(0.5 - 0.5 * Math.cos((Math.PI * i) / nu));
  const sec = [...S.map((s) => [s, 1]), ...S.slice(1, -1).reverse().map((s) => [s, -1])];
  const T = ts || Array.from({ length: nv + 1 }, (_, j) => j / nv);
  const row = (t, k) => {
    const a = A(t), b = B(t), r = [], m = [];
    for (const [s, side] of sec) {
      const x = lerp(a.x, b.x, s), y = lerp(a.y, b.y, s);
      const h = thick(t, s) * Math.pow(Math.max(0, Math.sin(Math.PI * s)), round) * k;
      r.push(mirror(F.at(x, y, bend(t, s) + h * side), sg)); m.push([t, s, side]);
    }
    rows.push(r); meta.push(m);
  };
  if (cap) row(T[0], 0);
  for (const t of T) row(t, 1);
  if (A(T[T.length - 1]).distanceTo(B(T[T.length - 1])) > 1e-5) row(T[T.length - 1], 0);
  return G.rings(rows, (i, j, p) => { const [t, s, side] = meta[j][i]; return attr(t, s, side, p); });
}

/** Matched edge paths through stations [[ax, ay, bx, by], ...], so the span never folds. */
export function stations(list) {
  const mk = (o) => { const c = curve(list.map((s) => [s[o], s[o + 1], 0])); return (t) => { const p = c.getPoint(clamp(t)); return new THREE.Vector2(p.x, p.y); }; };
  return [mk(0), mk(2)];
}

/** Edge paths either side of a centre line c(t) along +x, with half width w(t). */
export function edges(L, c, w, asym = 1) {
  return [(t) => new THREE.Vector2(t * L, c(t) + Math.max(0, w(t))), (t) => new THREE.Vector2(t * L, c(t) - Math.max(0, w(t)) * asym)];
}

/**
 * Closed fan around the origin of plane F, for star-shaped outlines such as lobed wings.
 * reach(a) -> radius at angle a; angles span [a0, a1]. thick(a, k) half thickness at k = 0..1 outward.
 */
export function fan(G, F, a0, a1, reach, { na = 48, nr = 6, thick, bend = () => 0, sg = 1, r0 = 0.02 }, attr) {
  const rows = [], meta = [];
  for (let j = 0; j <= na; j++) {
    const a = lerp(a0, a1, j / na), R = reach(a), ca = Math.cos(a), sa = Math.sin(a), row = [], m = [];
    const put = (k, side) => {
      const r = lerp(r0, R, k), h = thick(a, k, r, R) * Math.sqrt(Math.max(0, 1 - k ** 2.5));
      row.push(mirror(F.at(ca * r, sa * r, bend(a, k, r) + h * side), sg)); m.push([a, k, r, side]);
    };
    for (let i = 0; i <= nr; i++) put(Math.sin((i / nr) * Math.PI * 0.5), 1);
    for (let i = nr - 1; i >= 0; i--) put(Math.sin((i / nr) * Math.PI * 0.5), -1);
    rows.push(row); meta.push(m);
  }
  return G.rings(rows, (i, j, p) => { const [a, k, r, side] = meta[j][i]; return attr(a, k, r, side, p); });
}

/** Tube along a curve, evenly spaced. r(t) -> radius; the end closes in a round cap. */
export function cord(G, c, r, attr, { nu = 8, nv = 24, up = [0, 1, 0], flat = 1, sg = 1, end = true } = {}) {
  let N = V(up); const rows = [], T = [];
  const add = (t, k, off = 0) => {
    const Tg = c.getTangentAt(clamp(t, 0.001, 0.999)), C = c.getPointAt(t).addScaledVector(Tg, off);
    const X = new THREE.Vector3().crossVectors(N, Tg); if (X.lengthSq() < 1e-8) X.set(1, 0, 0); X.normalize(); N = new THREE.Vector3().crossVectors(Tg, X);
    const R = r(t) * k, row = [];
    for (let i = 0; i < nu; i++) { const a = (i / nu) * TAU; row.push(mirror(C.clone().addScaledVector(X, Math.cos(a) * R).addScaledVector(N, Math.sin(a) * R * flat), sg)); }
    rows.push(row); T.push(t);
  };
  for (let j = 0; j <= nv; j++) add(j / nv, 1);
  if (end) { const R = r(1); add(1, 0.7, R * 0.7); add(1, 0, R); }
  return G.rings(rows, (i, j, p) => attr(T[j], (i / nu) * TAU, p));
}

/** Ellipsoid in an arbitrary frame. */
function blob(G, c, r, attr, { X = [1, 0, 0], Y = [0, 1, 0], nu = 14, nv = 9 } = {}) {
  const C = V(c), x = V(X).normalize(), y = V(Y); y.addScaledVector(x, -y.dot(x)).normalize(); const z = new THREE.Vector3().crossVectors(x, y), rows = [];
  for (let j = 0; j <= nv; j++) { const th = (j / nv) * Math.PI, row = []; for (let i = 0; i < nu; i++) { const a = (i / nu) * TAU; row.push(C.clone().addScaledVector(x, Math.sin(th) * Math.cos(a) * r[0]).addScaledVector(y, Math.cos(th) * r[1]).addScaledVector(z, Math.sin(th) * Math.sin(a) * r[2])); } rows.push(row); }
  return G.rings(rows, (i, j, p) => attr(p));
}

/** Smooth-shaded slab with rounded rims from a closed outline [[x, y], ...] in plane F. */
export function slab(G, F, outline, { thick = 0.02, bev = 0.012, step = 0.04, w }, attr = {}) {
  const pts = outline.map(([x, y]) => new THREE.Vector2(x * F.s, y * F.s));
  if (THREE.ShapeUtils.isClockWise(pts)) pts.reverse();
  const P = [];
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i], b = pts[(i + 1) % pts.length], n = Math.max(1, Math.round(a.distanceTo(b) / step));
    for (let k = 0; k < n; k++) P.push(a.clone().lerp(b, k / n));
  }
  const n = P.length;
  const inward = P.map((p, i) => {
    const e1 = p.clone().sub(P[(i + n - 1) % n]).normalize(), e2 = P[(i + 1) % n].clone().sub(p).normalize();
    const n1 = new THREE.Vector2(-e1.y, e1.x), n2 = new THREE.Vector2(-e2.y, e2.x), m = n1.clone().add(n2).normalize();
    return m.multiplyScalar(1 / Math.max(0.45, m.dot(n1)));
  });
  const W = (p, z) => F.O.clone().addScaledVector(F.X, p.x).addScaledVector(F.Y, p.y).addScaledVector(F.N, z);
  const D = (v, z) => F.X.clone().multiplyScalar(v.x).addScaledVector(F.Y, v.y).normalize().addScaledVector(F.N, z).normalize();
  const th = (p) => (typeof thick === 'function' ? thick(p.x / F.s, p.y / F.s) : thick);
  const wt = (p) => (typeof w === 'function' ? w(p.x / F.s, p.y / F.s) : w);
  const inset = P.map((p, i) => p.clone().addScaledVector(inward[i], Math.min(bev, th(p) * 1.2)));
  const mid = P.map((p, i) => p.clone().lerp(inset[i], 0.3));
  const tris = THREE.ShapeUtils.triangulateShape(inset, []);
  const ring = (list, z, nz) => list.map((p, i) => G.vert(W(p, z * th(P[i])), D(inward[i].clone().negate(), nz), wt(P[i]), attr));
  const quad = (a, b, c, d) => G.idx.push(a, b, c, a, c, d);
  const R = [ring(inset, -1, -6), ring(mid, -0.72, -1), ring(P, 0, 0), ring(mid, 0.72, 1), ring(inset, 1, 6)];
  for (let r = 0; r < 4; r++) for (let i = 0; i < n; i++) { const j = (i + 1) % n; quad(R[r][i], R[r][j], R[r + 1][j], R[r + 1][i]); }
  for (const [a, b, c] of tris) {
    const cr = (inset[b].x - inset[a].x) * (inset[c].y - inset[a].y) - (inset[b].y - inset[a].y) * (inset[c].x - inset[a].x);
    const [b2, c2] = cr < 0 ? [c, b] : [b, c];
    G.idx.push(R[4][a], R[4][b2], R[4][c2], R[0][a], R[0][c2], R[0][b2]);
  }
  return G;
}

/** Quadratic arc between a and b bowed by k (perpendicular, + is left of travel). */
export function arc(a, b, k, n = 6) {
  const out = [], dx = b[0] - a[0], dy = b[1] - a[1];
  for (let i = 0; i < n; i++) { const t = i / n, o = Math.sin(Math.PI * t) * k; out.push([a[0] + dx * t - dy * o, a[1] + dy * t + dx * o]); }
  return out;
}

/**
 * A rolled lock in plane F. `lead` points ([x, y, z] in plane units) flow into a spiral
 * around (cx, cy). r: [[t, radius]]. Returns { c, seam } where seam(from, to) is GLSL distance.
 */
export function lock({ F, cx = 0, cy = 0, r0, r1, a0, turns, lead = [], r, push = 0, wide = 1 }) {
  const n = Math.ceil(Math.abs(turns) * 16), pts = lead.map((p) => F.at(p[0], p[1], p[2] || 0));
  const leadLen = pts.length ? curve([...pts, F.at(cx + Math.cos(a0) * r0, cy + Math.sin(a0) * r0)]).getLength() : 0;
  for (let i = 0; i <= n; i++) { const t = i / n, a = a0 + turns * TAU * t, rr = lerp(r0, r1, t); pts.push(F.at(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr, push * t)); }
  const c = curve(pts), R = ease(r), t0 = leadLen / c.getLength();
  const T = Math.abs(turns), sg = Math.sign(turns), pitch = (r0 - r1) / T;
  const g = (v) => (+v).toFixed(5), g3 = (v) => `vec3(${g(v.x)},${g(v.y)},${g(v.z)})`;
  return {
    c, R, t0, F,
    build(G, attr, { nu = 14, nv = 56, core = 0.75 } = {}) {
      cord(G, c, (t) => Math.max(0.004, R(t)), (t, a, p) => attr(t, clamp(1 - Math.abs(Math.sin(a)) * 1.6), p), { nu, nv, up: arr(F.N), flat: wide });
      if (core) blob(G, F.at(cx, cy, push * 0.4), [r0 * core, r0 * core, R(0.5) * wide * 0.8], (p) => attr(0.7, 0.8, p), { X: F.X, Y: F.Y });
    },
    seam: (from = 0.1, to = 1) => `fSeam(p-${g3(F.at(cx, cy))}, ${g3(F.X)}, ${g3(F.Y)}, vec4(${g(r0 - pitch / 2)},${g(pitch)},${g(a0)},${g(sg)}), vec2(${g(from)},${g(to * T - 0.5)}))`,
  };
}

/** Weights along bones placed at parameters `at` (ascending), blending around each joint. */
export function joints(bones, at, soft = 0.08) {
  return (t) => {
    for (let i = at.length - 1; i >= 1; i--) {
      if (t > at[i] + soft) return bones[i];
      if (t > at[i] - soft) { const k = smooth(at[i] - soft, at[i] + soft, t); return [[bones[i - 1], 1 - k], [bones[i], k]]; }
    }
    return bones[0];
  };
}

/**
 * Local rotations that lay a bone chain along target directions (in the space of the
 * chain's parent). pts: bind positions of each bone plus the tip.
 */
export function layChain(pts, dirs) {
  const acc = new THREE.Quaternion(), out = [];
  for (let i = 0; i < dirs.length; i++) {
    const d0 = V(pts[i + 1]).sub(V(pts[i])).normalize().applyQuaternion(acc);
    const w = new THREE.Quaternion().setFromUnitVectors(d0, V(dirs[i]).normalize());
    const next = w.multiply(acc), local = acc.clone().invert().multiply(next);
    out.push(local); acc.copy(next);
  }
  return { q: out, acc };
}

/** Frame on the ground for a foot at `o` turned outward by yaw. */
export function footFrame(o, yaw) {
  const fw = new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw)), rt = new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw));
  return { fw, rt, yaw, at: (a, b, y) => arr(new THREE.Vector3(o[0], y, o[2]).addScaledVector(fw, a).addScaledVector(rt, b)) };
}

/** Standard and windup-free versions of an attack-like clip. */
export function pair(clip, wind, hit, settle, { dur = 0.75, w = 0.3, h = 0.46, s = 0.66, fdur = 0.55, fh = 0.25, fs = 0.55 } = {}) {
  return [
    clip(dur, [[0, {}], [w, wind, 'out'], [h, hit, 'snap'], [s, settle, 'out'], [1, {}]]),
    clip(fdur, [[0, wind], [fh, hit, 'snap'], [fs, settle, 'out'], [1, {}]]),
  ];
}
export const SHOOT = { dur: 1.0, w: 0.28, h: 0.4, s: 0.78, fdur: 0.8, fh: 0.15, fs: 0.72 };
