import * as THREE from 'three';
import { creature, clip } from '../kit/index.js';

// Shared helpers for Sandshrew, Nidoran♀ and Mankey: custom eyes and mouths, hand-built
// mesh parts merged into the baked skin, extra shader hooks, two-bone IK and floor contact.

export { clip };

// ---------- vector math on [x, y, z] ----------
export const add = (a, b, s = 1) => [a[0] + b[0] * s, a[1] + b[1] * s, a[2] + b[2] * s];
export const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
export const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const len = (a) => Math.hypot(a[0], a[1], a[2]);
export const norm = (a) => mul(a, 1 / (len(a) || 1));
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const pulse = (t, period, dur, off = 0) => { const x = (((t + off) % period) + period) % period; return x < dur ? Math.sin((x / dur) * Math.PI) : 0; };
export function rng(seed) { let s = seed >>> 0; return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// ---------- GLSL ----------
export const f = (v) => (+v).toFixed(5);
export const v2 = (a, b) => `vec2(${f(a)},${f(b)})`;
export const v3 = (a) => `vec3(${f(a[0])},${f(a[1])},${f(a[2])})`;

const LIB = /* glsl */`
varying vec4 vExt;
uniform vec4 uExt;
float gBump = 0., gSheen = 0., gFlat = 0., gFw = 1e-3; // gFw: pixel footprint in model units
float fHash(vec2 c){ vec3 p3 = fract(vec3(c.xyx) * .1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float fFill(float d){ float w = gFw * .75; return 1. - smoothstep(-w, w, d); }
float fSmax(float a, float b, float k){ return -cSmin(-a, -b, k); }
// tapered stroke from a (radius ra) to b (radius rb)
float fStroke(vec2 p, vec2 a, vec2 b, float ra, float rb){ vec2 pa = p - a, ba = b - a; float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-9), 0., 1.); return length(pa - ba * h) - mix(ra, rb, h); }
// thin line that fades out instead of shimmering at a distance
float fLine(float d, float w){ float fw = gFw; float ww = max(w, fw * .6); return (1. - smoothstep(ww - fw * .7, ww + fw * .7, abs(d))) * clamp(w / ww * 1.3, 0., 1.); }
vec3 fPal(int i, float y){ return mix(uPal2[i], uPal[i], smoothstep(uMat[i].z, uMat[i].w, y)); }
`;

const BUMP = /* glsl */`{
  vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition);
  vec3 r1 = cross(sy, normal), r2 = cross(normal, sx);
  float det = dot(sx, r1);
  vec2 dh = clamp(vec2(dFdx(gBump), dFdy(gBump)), -.004, .004);
  vec3 g = sign(det) * (dh.x * r1 + dh.y * r2);
  vec3 nn = abs(det) * normal - g;
  float l = length(nn);
  if (l > 1e-14 && gEye < .5) normal = nn / l;
}`;

const SHADE = /* glsl */`{
  vec3 V = normalize(vViewPosition);
  #if NUM_SUN_LIGHTS > 0
    vec3 L = sunLights[0].direction; vec3 LC = sunLights[0].color * RECIPROCAL_PI;
  #elif NUM_DIR_LIGHTS > 0
    vec3 L = directionalLights[0].direction; vec3 LC = min(directionalLights[0].color * RECIPROCAL_PI, vec3(1.));
  #else
    vec3 L = normalize(vec3(.4, .7, .5)); vec3 LC = vec3(.5);
  #endif
  float nl = dot(normal, L), keep = 1. - max(gEye, gIn);
  float nh = max(dot(normal, normalize(L + V + vec3(0., 1e-4, 0.))), 0.);
  float fr = pow(1. - max(dot(normal, V), 0.), 3.);
  vec3 lit = outgoingLight - totalEmissiveRadiance - uFlash.rgb * uFlash.a;
  vec3 adj = lit * mix(1., .92 + .13 * smoothstep(-.6, 1., nl), keep);
  adj += (LC * pow(nh, 8.) * gSheen * .1 * smoothstep(0., .3, nl) * hdShadow + (diffuseColor.rgb * .5 + .5) * fr * gSheen * .1) * keep * vAux.x;
  adj = mix(adj, max(diffuseColor.rgb * .95, adj * .8), gFlat * keep);
  outgoingLight += adj - lit;
}`;

// ---------- fast surface queries on the sculpt ----------
function primDist(P, x, y, z) {
  if (P.type === 1) {
    const bx = P.b[0] - P.a[0], by = P.b[1] - P.a[1], bz = P.b[2] - P.a[2];
    let qx = x - P.a[0], qy = y - P.a[1], qz = z - P.a[2];
    if (P.flat !== 1) { const h = (qx * P.up[0] + qy * P.up[1] + qz * P.up[2]) * (1 / P.flat - 1); qx += P.up[0] * h; qy += P.up[1] * h; qz += P.up[2] * h; }
    const l2 = bx * bx + by * by + bz * bz, ra = P.r[0], rb = P.r[1], rr = ra - rb, a2 = l2 - rr * rr;
    if (l2 < 1e-10) return Math.hypot(qx, qy, qz) - Math.max(ra, rb);
    if (a2 <= 1e-8) return ra > rb ? Math.hypot(qx, qy, qz) - ra : Math.hypot(qx - bx, qy - by, qz - bz) - rb;
    const il2 = 1 / l2, yy = qx * bx + qy * by + qz * bz, zz = yy - l2;
    const xv = qx * l2 - bx * yy, yv = qy * l2 - by * yy, zv = qz * l2 - bz * yy, x2 = xv * xv + yv * yv + zv * zv;
    const y2 = yy * yy * l2, z2 = zz * zz * l2, k = (rr < 0 ? -1 : 1) * rr * rr * x2;
    let d;
    if ((zz < 0 ? -1 : 1) * a2 * z2 > k) d = Math.sqrt(x2 + z2) * il2 - rb;
    else if ((yy < 0 ? -1 : 1) * a2 * y2 < k) d = Math.sqrt(x2 + y2) * il2 - ra;
    else d = (Math.sqrt(x2 * a2 * il2) + yy * rr) * il2 - ra;
    return d * Math.min(1, P.flat);
  }
  const wx = x - P.a[0], wy = y - P.a[1], wz = z - P.a[2], r = P.r;
  const px = wx * P.ax[0] + wy * P.ax[1] + wz * P.ax[2], py = wx * P.ay[0] + wy * P.ay[1] + wz * P.ay[2], pz = wx * P.az[0] + wy * P.az[1] + wz * P.az[2];
  if (P.type === 3) return py;
  if (P.type === 4) return Math.hypot(Math.hypot(px, pz) - r[0], py) - r[1];
  if (P.type === 2) { const ex = Math.abs(px) - r[0] + P.round, ey = Math.abs(py) - r[1] + P.round, ez = Math.abs(pz) - r[2] + P.round; return Math.hypot(Math.max(ex, 0), Math.max(ey, 0), Math.max(ez, 0)) + Math.min(Math.max(ex, ey, ez), 0) - P.round; }
  const k0 = Math.hypot(px / r[0], py / r[1], pz / r[2]), k1 = Math.hypot(px / (r[0] * r[0]), py / (r[1] * r[1]), pz / (r[2] * r[2]));
  return k1 < 1e-6 ? -Math.min(r[0], r[1], r[2]) : (k0 * (k0 - 1)) / k1;
}
const smin = (a, b, k) => { if (k <= 1e-6) return Math.min(a, b); const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };

/** Distance field over the current shell's shapes (optionally filtered). Coordinates are unmirrored. */
export function field(S, filter) {
  const prims = S.prims.filter((P) => P.shell === S.cur.shell && P.op <= 2 && (!filter || filter(P)));
  const d = (x, y, z) => { let v = 1e3; for (const P of prims) { const e = primDist(P, x, y, z); v = P.op === 0 ? smin(v, e, P.k) : P.op === 1 ? -smin(-v, e, P.k) : -smin(-v, -e, P.k); } return v; };
  const F = {
    d: (p) => d(p[0], p[1], p[2]),
    n: (p) => { const e = 0.006, [x, y, z] = p; return norm([d(x + e, y, z) - d(x - e, y, z), d(x, y + e, z) - d(x, y - e, z), d(x, y, z + e) - d(x, y, z - e)]); },
    /** March from inside `from` outward to the surface. */
    out: (from, dir, off = 0) => { const D = norm(dir); let t = 0; for (let i = 0; i < 200; i++) { const s = d(from[0] + D[0] * t, from[1] + D[1] * t, from[2] + D[2] * t); if (s > -2e-4) break; t += Math.max(-s * 0.8, 0.001); } return add(from, D, t + off); },
    /** March from outside `from` inward to the surface. */
    hit: (from, dir) => { const D = norm(dir); let t = 0; for (let i = 0; i < 200; i++) { const s = d(from[0] + D[0] * t, from[1] + D[1] * t, from[2] + D[2] * t); if (s < 3e-4) break; t += Math.max(s * 0.9, 0.001); if (t > 3) break; } return add(from, D, t); },
  };
  return F;
}

// ---------- hand-built mesh parts ----------
/**
 * Collects explicit geometry that is merged into the baked skinned mesh at load.
 * Each vertex carries `ext` = (u, v, w, part) readable in GLSL as vExt; baked vertices have part 0.
 */
export class Parts {
  constructor(S) { this.S = S; this.pos = []; this.nor = []; this.ao = []; this.si = []; this.sw = []; this.ext = []; this.idx = []; this.mir = 1; }
  get n() { return this.pos.length / 3; }
  both(fn) { this.mir = 1; fn(1); this.mir = -1; fn(-1); this.mir = 1; }
  bi(name) { const n = this.mir < 0 ? name.replace(/L$/, 'R') : name; const i = this.S.bi[n] ?? this.S.bi[name]; if (i === undefined) throw new Error('unknown bone ' + name); return i; }
  /** w: bone name or [[name, weight], ...] */
  v(p, n, w, ext, ao = 1) {
    const m = this.mir;
    this.pos.push(p[0] * m, p[1], p[2]); this.nor.push(n[0] * m, n[1], n[2]); this.ao.push(ao);
    this.ext.push(ext[0], ext[1], ext[2] || 0, ext[3] || 1);
    if (typeof w === 'string') { this.si.push(this.bi(w), 0, 0, 0); this.sw.push(255, 0, 0, 0); }
    else {
      const L = w.filter((e) => e[1] > 0.001).sort((a, b) => b[1] - a[1]).slice(0, 4), tot = L.reduce((s, e) => s + e[1], 0);
      let acc = 0; const ws = L.map((e) => { const q = Math.round((e[1] / tot) * 255); acc += q; return q; }); ws[0] += 255 - acc;
      for (let i = 0; i < 4; i++) { this.si.push(L[i] ? this.bi(L[i][0]) : 0); this.sw.push(L[i] ? ws[i] : 0); }
    }
    return this.n - 1;
  }
  tri(a, b, c) { if (this.mir < 0) this.idx.push(a, c, b); else this.idx.push(a, b, c); }
  /**
   * Grid surface. fn(u, v) -> { p, w, ext, ao, n? } with u, v in 0..1.
   * Front faces point along cross(du, dv) unless o.flip. Normals come from the grid when omitted.
   */
  grid(nu, nv, fn, o = {}) {
    const wrap = !!o.wrap, cu = wrap ? nu : nu + 1, G = [];
    for (let j = 0; j <= nv; j++) for (let i = 0; i < cu; i++) G.push(fn(i / nu, j / nv, i, j));
    const at = (i, j) => G[clamp(j, 0, nv) * cu + (wrap ? (i + nu) % nu : clamp(i, 0, nu))];
    const N = G.map(() => [0, 0, 0]), quads = [];
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
      const i1 = wrap ? (i + 1) % nu : i + 1;
      let a = j * cu + i, b = j * cu + i1, c = (j + 1) * cu + i1, d = (j + 1) * cu + i;
      if (o.flip) [b, d] = [d, b];
      quads.push([a, b, c], [a, c, d]);
    }
    for (const [a, b, c] of quads) {
      const n = cross(sub(G[b].p, G[a].p), sub(G[c].p, G[a].p));
      for (const k of [a, b, c]) { N[k][0] += n[0]; N[k][1] += n[1]; N[k][2] += n[2]; }
    }
    if (wrap) for (const j of [0, nv]) { // weld poles
      if (len(sub(at(0, j).p, at(nu >> 1, j).p)) > 1e-5) continue;
      let s = [0, 0, 0]; for (let i = 0; i < cu; i++) s = add(s, N[j * cu + i]);
      for (let i = 0; i < cu; i++) N[j * cu + i] = s;
    }
    const base = this.n;
    G.forEach((g, k) => {
      let n = len(N[k]) > 1e-14 ? norm(N[k]) : [0, 1, 0];
      if (g.n) n = g.nb !== undefined ? norm(mix(n, g.n, g.nb)) : g.n;
      this.v(g.p, n, g.w, g.ext || [0, 0, 0, o.part ?? 1], g.ao ?? 1);
    });
    for (const [a, b, c] of quads) {
      const A = G[a].p, B = G[b].p, C = G[c].p;
      if (len(sub(A, B)) < 1e-7 || len(sub(B, C)) < 1e-7 || len(sub(A, C)) < 1e-7) continue;
      this.tri(base + a, base + b, base + c);
    }
    return base;
  }
  /**
   * Closed sweep along a path. path(t) -> point, r(t) -> radius or [rx, ry].
   * o: { up, nu, nv, w(t), ext(u, t), ao(t), nrm(p, n, t), part, cap }
   */
  sweep(path, r, o = {}) {
    const nu = o.nu || 10, nv = o.nv || 8, fr = [];
    let up = norm(o.up || [0, 1, 0]);
    for (let j = 0; j <= nv; j++) {
      const t = j / nv, C = path(t), T = norm(sub(path(Math.min(1, t + 0.01)), path(Math.max(0, t - 0.01))));
      let X = cross(up, T); if (len(X) < 1e-4) X = cross([1, 0, 0], T); if (len(X) < 1e-4) X = cross([0, 0, 1], T);
      X = norm(X); const Y = cross(T, X); up = Y;
      let R = r(t); if (typeof R === 'number') R = [R, R];
      if (j === nv) R = [0, 0];
      if (j === 0 && o.cap) R = [0, 0];
      fr.push({ C, X, Y, R, T });
    }
    return this.grid(nu, nv, (u, t, i, j) => {
      const F = fr[j], a = u * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
      const p = add(add(F.C, F.X, c * F.R[0]), F.Y, s * F.R[1]);
      const g = { p, w: typeof o.w === 'function' ? o.w(t) : o.w, ext: o.ext ? o.ext(u, t, c, s) : [u, t, 0, o.part ?? 1], ao: o.ao ? o.ao(t) : 1 };
      if (o.n) { g.n = o.n; g.nb = o.nb ?? 0.5; }
      return g;
    }, { wrap: true });
  }
  /** Curved claw rooted at `at`. */
  claw(at, dir, length, r, o = {}) {
    const d = norm(dir); let h = norm(o.hook || [0, -1, 0]); h = norm(add(h, d, -dot(h, d)));
    const curl = o.curl ?? 0.15, a = add(at, d, -(o.sink ?? r)), b = add(add(at, d, length), h, length * curl), m = add(mix(a, b, 0.55), h, -length * curl * 0.9);
    const fl = o.flat ?? 0.9, wd = o.wide ?? 1;
    this.sweep(bez(a, m, b), (t) => { const R = r * Math.pow(1 - t * t * 0.97, o.pow ?? 0.75) * (t > 0.9 ? 1 - (t - 0.9) * 6 : 1) * (0.85 + 0.15 * smooth(0, 0.25, t)); return [R * wd, R * fl]; },
      { up: mul(h, -1), nu: o.nu || 10, nv: o.nv || 7, w: o.w, part: o.part || 1, ao: (t) => 0.7 + 0.3 * smooth(0.1, 0.5, t) });
  }
}
export const bez = (a, m, b) => (t) => mix(mix(a, m, t), mix(m, b, t), t);
export function spline(pts) { const c = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)), false, 'centripetal'); return (t) => c.getPoint(clamp(t, 0, 1)).toArray(); }

function merge(geo, P) {
  if (geo.attributes.aExt) return;
  const A = geo.attributes, n0 = A.position.count, n1 = P ? P.n : 0, n = n0 + n1;
  const grow = (name, src, size, fill) => {
    const a = A[name], arr = new a.array.constructor(n * size); arr.set(a.array);
    if (src) arr.set(src, n0 * size); else if (fill) arr.fill(fill, n0 * size);
    geo.setAttribute(name, new THREE.BufferAttribute(arr, size, a.normalized));
  };
  const ext = new Float32Array(n * 4);
  if (n1) {
    ext.set(P.ext, n0 * 4);
    grow('position', P.pos, 3); grow('normal', P.nor, 3); grow('skinIndex', P.si, 4); grow('skinWeight', P.sw, 4);
    grow('aP0', null, 4, 255); grow('aP1', null, 4, 255);
    const aux = new Uint8Array(n1 * 4); for (let i = 0; i < n1; i++) aux[i * 4] = Math.round(clamp(P.ao[i], 0, 1) * 255);
    grow('aAux', aux, 4);
    const i0 = geo.index.array, idx = new (n > 65535 ? Uint32Array : Uint16Array)(i0.length + P.idx.length); idx.set(i0);
    for (let i = 0; i < P.idx.length; i++) idx[i0.length + i] = P.idx[i] + n0;
    geo.setIndex(new THREE.BufferAttribute(idx, 1));
    geo.computeBoundingBox(); geo.computeBoundingSphere();
  }
  geo.setAttribute('aExt', new THREE.BufferAttribute(ext, 4));
}

/** Relax baked skin weights across the surface so unrelated neighbouring bones blend. */
function smoothSkin(geo, nb, iters) {
  const SI = geo.attributes.skinIndex.array, SW = geo.attributes.skinWeight.array, I = geo.index.array, n = SI.length / 4;
  let W = new Float32Array(n * nb), T = new Float32Array(n * nb);
  for (let v = 0; v < n; v++) for (let k = 0; k < 4; k++) W[v * nb + SI[v * 4 + k]] += SW[v * 4 + k] / 255;
  const deg = new Float32Array(n);
  for (let i = 0; i < I.length; i++) deg[I[i]] += 2;
  for (let it = 0; it < iters; it++) {
    T.fill(0);
    for (let i = 0; i < I.length; i += 3) for (let e = 0; e < 3; e++) {
      const a = I[i + e] * nb, b = I[i + ((e + 1) % 3)] * nb;
      for (let j = 0; j < nb; j++) { T[a + j] += W[b + j]; T[b + j] += W[a + j]; }
    }
    for (let v = 0; v < n; v++) { if (!deg[v]) continue; const o = v * nb, inv = 0.6 / deg[v]; for (let j = 0; j < nb; j++) W[o + j] = W[o + j] * 0.4 + T[o + j] * inv; }
  }
  for (let v = 0; v < n; v++) {
    const o = v * nb, top = [-1, -1, -1, -1];
    for (let j = 0; j < nb; j++) {
      if (W[o + j] < 0.01) continue;
      for (let k = 0; k < 4; k++) if (top[k] < 0 || W[o + j] > W[o + top[k]]) { top.splice(k, 0, j); top.pop(); break; }
    }
    let tot = 0; for (const j of top) if (j >= 0) tot += W[o + j];
    let acc = 0;
    for (let k = 0; k < 4; k++) { const j = top[k], q = j >= 0 ? Math.round((W[o + j] / tot) * 255) : 0; SI[v * 4 + k] = Math.max(j, 0); SW[v * 4 + k] = q; acc += q; }
    SW[v * 4] = clamp(SW[v * 4] + 255 - acc, 0, 255);
  }
}

// ---------- face ----------
function frameOf(F, o) {
  const at = o.at || F.out(o.from, o.dir);
  let n = norm(o.n || F.n(at));
  if (o.front) n = norm(mix(n, [0, 0, 1], o.front));
  const R = norm(cross([0, 1, 0], n)), U = cross(n, R);
  return { at, n, R, U };
}

/**
 * Hand-drawn eyes. Registers the palette on S and returns GLSL for glslFace.
 * shape: GLSL setting `float shape` from e (x points outward) and er.
 * fill: GLSL setting `vec3 ec` and `float gl` from e, ip (gaze shifted), er, ap, top.
 */
export function eyes(S, F, o) {
  const { at, n, R, U } = frameOf(F, o);
  S.eyes({ at: [0, -50, 0], n: [0, 0, 1], w: 0.01, h: 0.01, color: o.color, color2: o.color2, color3: o.color3, white: o.white });
  const s = Math.min(o.w, o.h), big = Math.max(o.w, o.h), lw = o.line ?? s * 0.12;
  const cw = o.closedW ?? Math.max(o.w, o.h * 0.7), ct = o.closedT ?? Math.max(s * 0.12, 0.0045);
  return /* glsl */`{
    vec3 ed = q - ${v3(at)}; vec2 e = vec2(dot(ed, ${v3(R)}), dot(ed, ${v3(U)}));
    vec2 er = ${v2(o.w, o.h)};
    if (abs(dot(ed, ${v3(n)})) < ${f(o.depth || big * 1.3)} && length(e) < ${f(big * 2.6)}) {
      ${o.blushAt === false ? '' : `vec2 bp = (e - ${v2(...(o.blushAt || [o.w * 0.3, -o.h * 1.3]))}) * vec2(.75, 1.4);
      col = mix(col, vec3(1., .2, .18), (1. - smoothstep(0., ${f(big * 0.8)}, length(bp))) * .38 * uFace.y${o.blushGate ? ' * ' + o.blushGate : ''});`}
      float blink = uEye.x, angry = uEye.y, happy = uEye.z, hurt = uEye.w, wide = uEye2.z;
      e = cRot(${f(o.tilt || 0)}) * e; er *= 1. + wide * .08;
      float shape = 1.;
      ${o.shape}
      float ux = clamp(e.x / er.x, -1.3, 1.3), bow = max(1. - ux * ux, 0.), ob = 1. - blink;
      float closeY = ${f(o.closeY ?? -o.h * 0.25)};
      float top = mix(er.y * 1.2, closeY, blink) - angry * ${f(o.anger ?? 1)} * (er.y * .75 - er.y * .6 * ux) * ob + bow * er.y * mix(.1, -.15, blink);
      float bot = mix(-er.y * 1.2, closeY, blink) - bow * er.y * .15 + angry * ${f(o.anger ?? 1)} * .2 * er.y * ob;
      float ap = max(shape, max(e.y - top, bot - e.y));
      float emo = smoothstep(.35, .6, max(happy, hurt));
      float vis = (1. - emo) * (1. - smoothstep(.88, 1., blink));
      float inside = cFill(ap) * vis;
      vec2 ip = e - vec2(uEye2.x * side, uEye2.y) * er * .14;
      vec3 ec = uWhite; float gl = 0.;
      ${o.fill}
      ec = mix(ec, vec3(1.), gl); gGlint = gl * inside;
      float ow = ${f(lw)} * mix(${f(o.lineLo ?? 0.6)}, 1.2, smoothstep(-er.y * .6, er.y * .7, e.y));
      float outline = cFill(max(shape - ow, max(e.y - top - ${f(lw * 1.4)}, bot - e.y - ${f(lw * 0.7)}))) * vis;
      vec3 ink = uLine * .4;
      ${o.extra || ''}
      float cw = ${f(cw)}, ct = ${f(ct)};
      vec2 ce = e - ${v2(...(o.closedAt || [0, o.closeY ?? -o.h * 0.25]))};
      float cx = clamp(ce.x / cw, -1., 1.), cb = 1. - cx * cx;
      float closed = cFill(max(abs(ce.y + cb * cw * .25 - cw * .1) - ct * (.35 + .65 * cb), abs(ce.x) - cw)) * smoothstep(.8, .95, blink) * (1. - emo);
      col = mix(col, ink, max(outline, closed));
      col = mix(col, ec, inside); gEye = inside;
      float hx = clamp(ce.x / cw, -1., 1.);
      col = mix(col, ink, cFill(max(abs(ce.y - ((1. - hx * hx) * cw * .7 - cw * .3)) - ct * 1.2 * (1. - .55 * hx * hx), abs(ce.x) - cw)) * smoothstep(.35, .6, happy));
      float hd = min(fStroke(ce, vec2(cw * .7, cw * .65), vec2(-cw * .65, 0.), ct * .8, ct * 1.3), fStroke(ce, vec2(cw * .7, -cw * .65), vec2(-cw * .65, 0.), ct * .8, ct * 1.3));
      col = mix(col, ink, cFill(hd) * smoothstep(.35, .6, hurt));
    }
  }`;
}

/**
 * Hand-drawn mouth. `coords` is GLSL setting vec2 m (x across, y up) and float gate (0..1).
 * `curve` is a GLSL expression for the lip line given t (0..1 across).
 */
export function mouth(S, o) {
  S.mouth({ at: o.at, n: [0, 0, 1], none: true, inside: o.inside, tongue: o.tongue });
  const lw = o.line ?? 0.0035;
  return /* glsl */`{
    vec2 m = vec2(0.); float gate = 1.;
    ${o.coords}
    const float MW = ${f(o.w)}, MO = ${f(o.open)};
    if (gate > 0. && abs(m.x) < MW * 1.6 && abs(m.y) < MO * 2. + MW) {
      float t = clamp(abs(m.x) / MW, 0., 1.5);
      float op = max(uFace.x, ${f(o.rest || 0)});
      float curve = ${o.curve};
      float s = m.y - curve;
      float tt = clamp(t / mix(.6, 1., smoothstep(0., .6, op)), 0., 1.5);
      float prof = sqrt(max(1. - tt * tt, 0.));
      float lo = -MO * op * pow(prof, ${f(o.round ?? 0.8)}), hi = MO * op * ${f(o.lift ?? 0.15)} * prof;
      float inD = max(max(lo - s, s - hi), (tt - 1.) * MW);
      float ok = smoothstep(.03, .15, op) * gate;
      float lineD = max(abs(s) - ${f(lw)} * (1. - .65 * smoothstep(.5, 1., t)), (t - 1.) * MW);
      float v = clamp((s - lo) / max(hi - lo, 1e-4), 0., 1.);
      vec3 inner = mix(uMouth * 1.25, uMouth * .55, smoothstep(.2, 1., v));
      inner = mix(inner, uTongue, cFill(cEll(vec2(m.x, s - lo + MO * .05), vec2(MW * .75, MO * .42 * max(op, .3)))));
      ${o.inner || ''}
      col = mix(col, uLine, max(${o.hidden ? '0.' : `cFill(lineD) * gate * ${f(o.lineA ?? 0.9)}`}, cFill(inD - ${f(lw)}) * ok));
      float inM = cFill(inD) * ok; col = mix(col, inner, inM); gIn = inM;
      ${o.over || ''}
    }
  }`;
}

// ---------- clips ----------
/** { name: [dur, keys, extra] } -> { clips, fast }. Attack and shoot also get a primed variant. */
export function clipSet(spec) {
  const clips = {}, fast = {};
  for (const [name, [dur, keys, extra]] of Object.entries(spec)) {
    clips[name] = clip(dur, keys, extra || (name === 'hit' ? { scaled: true } : name === 'faint' ? { hold: true } : {}));
    if (name === 'attack' || name === 'shoot') {
      const t0 = keys[1][0], lead = name === 'attack' ? 0.12 : 0;
      const rest = keys.slice(1).map(([t, p, e], i) => [i ? lead + ((t - t0) / (1 - t0)) * (1 - lead) : 0, p, e]);
      if (lead) rest.splice(1, 0, [lead, keys[1][1], 'lin']);
      fast[name] = clip(dur * (1 - t0), rest);
    }
  }
  return { clips, fast };
}
/** Swap left and right channels of a pose. */
export function mirror(p) {
  const r = {};
  for (const k in p) {
    if (/^(up|fw|fz|fy)L$/.test(k)) r[k.slice(0, 2) + 'R'] = p[k];
    else if (/^(up|fw|fz|fy)R$/.test(k)) r[k.slice(0, 2) + 'L'] = p[k];
    else if (['twist', 'hyaw', 'side', 'hr', 'roll', 'tCurl', 'hx', 'x', 'spin'].includes(k)) r[k] = -p[k];
    else r[k] = p[k];
  }
  return r;
}

// ---------- posing ----------
const _e = new THREE.Euler(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _q3 = new THREE.Quaternion(), _hq = new THREE.Quaternion();
const _v = new THREE.Vector3(), _w = new THREE.Vector3(), _c = new THREE.Vector3(), _m = new THREE.Matrix4();
const AX = new THREE.Vector3(1, 0, 0), AY = new THREE.Vector3(0, 1, 0), AZ = new THREE.Vector3(0, 0, 1);
export { AX, AY, AZ };

/** Mirrored euler. x+ pitches forward/down, y+ swings the front outward, z+ raises the outer side. */
export function rot(b, sg, x, y, z, order = 'YXZ') { b.rotation.set(x, y * sg, z * sg, order); }
/** Rotate a bone about an arbitrary axis given for the +X side. */
export function turn(b, sg, axis, ang) { _v.set(axis[0], axis[1] * sg, axis[2] * sg).normalize(); b.quaternion.setFromAxisAngle(_v, ang); }
export function turnMore(b, sg, axis, ang) { _v.set(axis[0], axis[1] * sg, axis[2] * sg).normalize(); b.quaternion.premultiply(_q.setFromAxisAngle(_v, ang)); }

export class Spring {
  constructor(k = 120, c = 10) { this.x = 0; this.v = 0; this.k = k; this.c = c; }
  step(t, dt) { if (dt <= 0) return this.x; const n = Math.ceil(dt / 0.016), h = dt / n; for (let i = 0; i < n; i++) { this.v += ((t - this.x) * this.k - this.v * this.c) * h; this.x += this.v * h; } return this.x; }
}

/** Add a whole-body rotation about `center` (model space) on top of the kit's transform. */
export function pivotAbout(ctx, center, tilt, spin, roll) {
  const pv = ctx.pivot;
  _e.set(pv.rotation.x + tilt, pv.rotation.y + spin, pv.rotation.z + roll, 'YXZ');
  _q.setFromEuler(_e);
  _c.set(center[0], center[1], center[2]).multiply(pv.scale);
  _v.copy(_c).applyQuaternion(pv.quaternion);
  _w.copy(_c).applyQuaternion(_q);
  pv.position.add(_v).sub(_w);
  pv.quaternion.copy(_q);
}

const _X = new THREE.Vector3(), _Y = new THREE.Vector3(), _Z = new THREE.Vector3();
function frameQ(out, dir, pole) { _Y.copy(dir).normalize(); _X.crossVectors(_Y, pole); if (_X.lengthSq() < 1e-8) _X.set(1, 0, 0); _X.normalize(); _Z.crossVectors(_X, _Y); return out.setFromRotationMatrix(_m.makeBasis(_X, _Y, _Z)); }
function relTo(bone, top, pos, q) { pos.set(0, 0, 0); q.identity(); for (let b = bone; b && b !== top; b = b.parent) { pos.applyQuaternion(b.quaternion).add(b.position); q.premultiply(b.quaternion); } }
const H_ = new THREE.Vector3(), D_ = new THREE.Vector3(), P_ = new THREE.Vector3(), K_ = new THREE.Vector3(), A_ = new THREE.Vector3(), G_ = new THREE.Vector3();

/** Two-bone IK in root space. solve(target, footQ, free) where free blends toward the FK pose. */
export class Limb {
  constructor(ctx, up, lo, end, pole) {
    const B = ctx.B; this.top = ctx.bones[0]; this.up = B[up]; this.lo = B[lo]; this.end = B[end];
    const h = this.up.userData.bind, k = this.lo.userData.bind, a = this.end.userData.bind;
    this.bind = a; this.sg = h.x < 0 ? -1 : 1;
    this.pole = pole ? new THREE.Vector3(pole[0] * this.sg, pole[1], pole[2]).normalize() : k.clone().sub(h.clone().lerp(a, 0.5)).normalize();
    this.l1 = h.distanceTo(k); this.l2 = k.distanceTo(a);
    this.i1 = frameQ(new THREE.Quaternion(), G_.subVectors(k, h), this.pole).invert();
    this.i2 = frameQ(new THREE.Quaternion(), G_.subVectors(a, k), this.pole).invert();
    this.t = new THREE.Vector3(); this.fq = new THREE.Quaternion();
  }
  /** Place the end at bind + (dx outward, dy, dz) with foot pitch/yaw/roll. */
  place(dx, dy, dz, pitch = 0, yaw = 0, roll = 0, free = 0) {
    this.t.copy(this.bind); this.t.x += dx * this.sg; this.t.y += dy; this.t.z += dz;
    this.fq.setFromEuler(_e.set(pitch, yaw * this.sg, roll * this.sg, 'YXZ'));
    this.solve(this.t, this.fq, free);
  }
  solve(target, fq, free = 0) {
    const { up, lo, end, l1, l2 } = this;
    relTo(up.parent, this.top, G_, _hq);
    H_.copy(up.position).applyQuaternion(_hq).add(G_); D_.subVectors(target, H_);
    let d = D_.length(); if (d < 1e-5) return; D_.divideScalar(d);
    d = clamp(d, Math.abs(l1 - l2) + 0.02, (l1 + l2) * 0.995);
    const al = (l1 * l1 - l2 * l2 + d * d) / (2 * d), hg = Math.sqrt(Math.max(0, l1 * l1 - al * al));
    P_.copy(this.pole).addScaledVector(D_, -this.pole.dot(D_)).normalize();
    K_.copy(H_).addScaledVector(D_, al).addScaledVector(P_, hg); A_.copy(H_).addScaledVector(D_, d);
    frameQ(_q, G_.subVectors(K_, H_), this.pole).multiply(this.i1);
    _q2.copy(_hq).invert().multiply(_q);
    if (free > 0) up.quaternion.slerp(_q2, 1 - free); else up.quaternion.copy(_q2);
    frameQ(_q3, G_.subVectors(A_, K_), this.pole).multiply(this.i2);
    _q2.copy(_q).invert().multiply(_q3);
    if (free > 0) lo.quaternion.slerp(_q2, 1 - free); else lo.quaternion.copy(_q2);
    _q2.copy(_q3).invert().multiply(fq);
    if (free > 0) end.quaternion.slerp(_q2, 1 - free); else end.quaternion.copy(_q2);
  }
}

/** Position of a bone (plus a bind-space offset) in root space. */
export function boneAt(ctx, bone, off, out) {
  relTo(bone, ctx.bones[0], out, _hq);
  if (off) out.add(_v.set(off[0], off[1], off[2]).applyQuaternion(_hq));
  return out;
}
export function boneQ(ctx, bone, out) { relTo(bone, ctx.bones[0], _w, out); return out; }

/** Walk cycle sample: returns [forward -1..1, lift 0..1] for a phase in radians. */
export function stepCycle(ph, duty = 0.55) {
  const u = (((ph / (Math.PI * 2)) % 1) + 1) % 1;
  if (u < duty) return [1 - (2 * u) / duty, 0];
  const s = (u - duty) / (1 - duty);
  return [-1 + 2 * s * s * (3 - 2 * s), Math.sin(s * Math.PI)];
}

// ---------- floor contact ----------
function hull(geo, nb) {
  const P = geo.attributes.position.array, SI = geo.attributes.skinIndex.array, n = P.length / 3, dirs = [];
  for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (let k = -1; k <= 1; k++) if (i || j || k) dirs.push(norm([i, j, k]));
  const nd = dirs.length, best = new Float32Array(nb * nd).fill(-1e9), idx = new Int32Array(nb * nd).fill(-1);
  for (let v = 0; v < n; v++) {
    const b = SI[v * 4] * nd, x = P[v * 3], y = P[v * 3 + 1], z = P[v * 3 + 2];
    for (let d = 0; d < nd; d++) { const D = dirs[d], s = x * D[0] + y * D[1] + z * D[2]; if (s > best[b + d]) { best[b + d] = s; idx[b + d] = v; } }
  }
  return Array.from({ length: nb }, (_, b) => { const out = []; for (const v of new Set(idx.subarray(b * nd, (b + 1) * nd))) if (v >= 0) out.push(P[v * 3], P[v * 3 + 1], P[v * 3 + 2]); return new Float32Array(out); });
}

/**
 * Wraps creature(). Extra definition fields:
 *   parts(P, S)   hand-built geometry merged into the skin
 *   vert, vhead   extra vertex code (after skinning; `transformed`, aExt, uExt, uFace in scope)
 *   bump          enable gBump normal perturbation
 *   rig(ctx)      returns a per-instance function (ctx) => void run after the kit poses the bones
 *   settle(ctx)   0..1, pulls an airborne body down to the floor
 *   lineCol       [normal, shiny] outline colors
 *   smoothSkin    iterations of weight relaxation on the baked mesh
 *   fixAO(ao, x, y, z, paint) adjusts baked occlusion
 */
export function make(def) {
  let parts = null, H = null;
  const build = def.build;
  const full = {
    ...def,
    glslHead: LIB + (def.glslHead || ''),
    glsl: 'gFw = clamp(length(fwidth(p)) * .7, 1e-4, .02);\n' + (def.glsl || ''),
    build(S) { build(S, full); },
    attach(ctx) {
      const geo = ctx.mesh.geometry, mat = ctx.mesh.material;
      if (!geo.attributes.aExt) {
        if (def.parts && !parts) { parts = new Parts(mod.sculpt()); def.parts(parts, mod.sculpt()); }
        if (def.fixAO) {
          const A = geo.attributes.aAux.array, Q = geo.attributes.position.array, C = geo.attributes.aP0.array;
          for (let i = 0; i < Q.length / 3; i++) A[i * 4] = Math.round(clamp(def.fixAO(A[i * 4] / 255, Q[i * 3], Q[i * 3 + 1], Q[i * 3 + 2], C.subarray(i * 4, i * 4 + 4)), 0, 1) * 255);
        }
        if (def.smoothSkin) smoothSkin(geo, ctx.bones.length, def.smoothSkin);
        merge(geo, parts); H = hull(geo, ctx.bones.length);
      }
      ctx.mesh.boundingBox.copy(geo.boundingBox); ctx.mesh.boundingSphere.copy(geo.boundingSphere); ctx.mesh.boundingSphere.radius *= 1.8;
      ctx.u.uExt = { value: new THREE.Vector4() };
      const base = mat.onBeforeCompile;
      mat.onBeforeCompile = (s, r) => {
        base(s, r);
        s.vertexShader = s.vertexShader
          .replace('varying vec4 vAux;', 'attribute vec4 aExt; varying vec4 vExt; uniform vec4 uExt; uniform vec4 uFace; varying vec4 vAux;' + (def.vhead || ''))
          .replace('vAux=aAux;', 'vAux=aAux; vExt=aExt;' + (def.vert || ''));
        if (def.bump) s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + BUMP);
        s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', SHADE + '\n#include <opaque_fragment>');
      };
      const line = ctx.pivot.children.find((c) => c !== ctx.mesh && c.isSkinnedMesh);
      if (line && def.lineCol) line.material.color.set(def.lineCol[ctx.shiny ? 1 : 0]);
      const drive = def.rig ? def.rig(ctx) : null;
      const M = ctx.bones.map(() => new THREE.Matrix4()), par = ctx.bones.map((b) => ctx.bones.indexOf(b.parent));
      const slack = def.slack ?? 0.008;
      return {
        update(dt, c) {
          drive?.(c);
          const pv = c.pivot; pv.updateMatrix();
          let lo = 1e9;
          for (let i = 0; i < c.bones.length; i++) {
            const b = c.bones[i]; b.updateMatrix();
            const e = M[i].multiplyMatrices(i ? M[par[i]] : pv.matrix, b.matrix).elements;
            const h = H[i], o = b.userData.bind;
            for (let j = 0; j < h.length; j += 3) {
              const y = e[1] * (h[j] - o.x) + e[5] * (h[j + 1] - o.y) + e[9] * (h[j + 2] - o.z) + e[13];
              if (y < lo) lo = y;
            }
          }
          if (lo < -slack) pv.position.y -= lo + slack;
          const st = def.settle ? def.settle(c) : smooth(0.2, 0.9, c.o.down);
          if (st > 0 && lo > 0) pv.position.y -= Math.max(0, lo - Math.max(0, c.o.y)) * st;
        },
      };
    },
  };
  const mod = creature(full);
  return mod;
}
