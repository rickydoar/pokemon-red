import { NEUTRAL, expand } from '../kit/clips.js';
import { add, sub, norm, cross, dot, len, lerp, smooth, f, v2, bez } from './sandshrew.js';

// Shared helpers for Arbok, Sandslash and Primeape. Each one builds on the family code of the
// species it evolves from; this file holds what the three have in common.

/** Full channel set, so the kit's default stance values never leak into a custom rig. */
export const stance = (o) => ({ ...NEUTRAL, ...expand(o) });

/** Catmull-Rom lookup over [[t, v], ...] for silhouettes that must not show steps. */
export function profile(K) {
  const n = K.length, slope = K.map((_, i) => {
    const a = K[Math.max(0, i - 1)], b = K[Math.min(n - 1, i + 1)];
    return (b[1] - a[1]) / (b[0] - a[0]);
  });
  return (t) => {
    if (t <= K[0][0]) return K[0][1];
    if (t >= K[n - 1][0]) return K[n - 1][1];
    let i = 0; while (t > K[i + 1][0]) i++;
    const h = K[i + 1][0] - K[i][0], u = (t - K[i][0]) / h, u2 = u * u, u3 = u2 * u;
    return (2 * u3 - 3 * u2 + 1) * K[i][1] + (u3 - 2 * u2 + u) * h * slope[i] + (-2 * u3 + 3 * u2) * K[i + 1][1] + (u3 - u2) * h * slope[i + 1];
  };
}

/** GLSL signed-distance function for a closed polygon. */
export function polyGLSL(name, pts) {
  const V = (i) => v2(pts[i][0], pts[i][1]);
  let g = `float ${name}(vec2 p){ vec2 d0 = p - ${V(0)}; float d = dot(d0, d0), s = 1.;\n`;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    g += `{ vec2 a = ${V(i)}, b = ${V(j)}, e = b - a, w = p - a; vec2 q2 = w - e * clamp(dot(w, e) / dot(e, e), 0., 1.); d = min(d, dot(q2, q2));
  bvec3 c = bvec3(p.y >= a.y, p.y < b.y, e.x * w.y > e.y * w.x); if (all(c) || all(not(c))) s = -s; }\n`;
  }
  return g + 'return s * sqrt(d); }\n';
}

/** GLSL expression for a tapered stroke through [[x, y, r], ...]. */
export function strokeGLSL(p, pts) {
  let g = '';
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i], b = pts[i + 1], s = `aStroke(${p}, ${v2(a[0], a[1])}, ${v2(b[0], b[1])}, ${f(a[2])}, ${f(b[2])})`;
    g = i ? `min(${g}, ${s})` : s;
  }
  return g;
}

export const STROKE_GLSL = 'float aStroke(vec2 p, vec2 a, vec2 b, float ra, float rb){ vec2 pa = p - a, ba = b - a; float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-9), 0., 1.); return length(pa - ba * h) - mix(ra, rb, h); }\n';

/** Sample a quadratic curve into stroke points. */
export function arc(a, m, b, ra, rb, n = 6, bulge = 0) {
  const out = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n, u = 1 - t;
    out.push([u * u * a[0] + 2 * u * t * m[0] + t * t * b[0], u * u * a[1] + 2 * u * t * m[1] + t * t * b[1], lerp(ra, rb, t) + bulge * Math.sin(t * Math.PI)]);
  }
  return out;
}

// ---------- parts for the Sandshrew family builder ----------

/**
 * A tapered blade from `a` to `b`, bowed through `m`. `w` and `th` are half width and half thickness.
 * `up` is the direction the flat face looks toward. ext = (across -1..1, along 0..1, face -1..1, part).
 */
export function blade(P, a, m, b, o) {
  const path = bez(a, m, b), prof = o.prof || ((t) => Math.pow(1 - t, 0.8) * (0.75 + 0.25 * smooth(0, 0.3, t)));
  const nu = o.nu || 8, nv = o.nv || 6, ridge = o.ridge || 0;
  const fr = []; let up = norm(o.up || [0, 1, 0]);
  for (let j = 0; j <= nv; j++) {
    const t = j / nv, C = path(t), T = norm(sub(path(Math.min(1, t + 0.01)), path(Math.max(0, t - 0.01))));
    let X = cross(up, T); if (len(X) < 1e-4) X = cross([1, 0, 0], T);
    X = norm(X); const Y = cross(T, X); up = Y;
    const k = j === nv ? 0 : prof(t);
    fr.push({ C, X, Y, t, k });
  }
  return P.grid(nu, nv, (u, _, i, j) => {
    const F = fr[j], ang = u * Math.PI * 2, c = Math.cos(ang), s = Math.sin(ang);
    // ridge sharpens the cross-section toward a lens with a keel
    const ss = ridge ? Math.sign(s) * lerp(Math.abs(s), 1 - Math.abs(c), ridge) : s;
    const th = (s < 0 ? o.under ?? o.th : o.th) * F.k;
    const p = add(add(F.C, F.X, c * o.w * F.k), F.Y, ss * th);
    const g = { p, w: o.skin, ext: [c, F.t, s, o.part || 1], ao: o.ao ? o.ao(F.t) : 1 };
    if (o.n) { g.n = o.n; g.nb = o.nb ?? 0.5; }
    return g;
  }, { wrap: true });
}

/** Cupped pointed ear. ext = (across, along, signed distance of the inner patch, part). */
export function ear(P, A, B, o) {
  const ax = norm(sub(B, A)), L = len(sub(B, A));
  let n = norm(o.n || [0.3, 0.1, 1]); const X = norm(cross(ax, n)); n = cross(X, ax);
  const sink = o.sink ?? 0.04, root = add(A, ax, -sink), W = o.w, T = o.th;
  P.grid(o.nu || 16, o.nv || 9, (u, t) => {
    const a = u * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
    const k = t >= 1 ? 0 : (o.prof ? o.prof(t) : Math.pow(1 - t, 0.9));
    const cup = s > 0 ? -(o.cup ?? 0.025) * (1 - c * c) * k : 0;
    const p = add(add(add(add(root, ax, t * (L + sink)), X, c * W * k), n, s * T * k + cup), o.bend || [0, 0, 0], t * t);
    const inner = Math.max((Math.abs(c) - (o.inner ?? 0.66)) * 0.08, (t - (o.innerEnd ?? 0.8)) * 0.15, -s * 0.05);
    return { p, w: o.skin, ext: [c, t, inner, o.part || 2], ao: 0.8 + 0.2 * smooth(0.1, 0.5, t) };
  }, { wrap: true, flip: true });
}

/** A closed band around the axis through `c`. */
export function band(P, c, axis, R, half, th, o) {
  const T = norm(axis); let X = cross([0, 0, 1], T); if (len(X) < 1e-3) X = [1, 0, 0]; X = norm(X); const Y = cross(T, X);
  // rounded rectangle cross-section, from the inner bottom edge around the outside
  const sec = [[-1, 0], [-1, 0.8], [-0.85, 1], [0, 1.02], [0.85, 1], [1, 0.8], [1, 0]];
  P.grid(o.nu || 18, sec.length - 1, (u, _, i, j) => {
    const a = u * Math.PI * 2, [h, r] = sec[j], rad = R + r * th;
    const p = add(add(add(c, T, h * half), X, Math.cos(a) * rad), Y, Math.sin(a) * rad);
    return { p, w: o.skin, ext: [u, h, r, o.part || 3], ao: 0.85 + 0.15 * Math.min(1, r) };
  }, { wrap: true });
}

/** Unit vector perpendicular to `n`, closest to `d`. */
export const along = (d, n) => norm(add(d, n, -dot(d, n)));
