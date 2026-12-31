import { flatShiny } from '../../../shiny/palette.js';
// Shared toolkit for Wartortle and Blastoise: sculpting helpers, turtle shells, the Squirtle-style
// material and a full-body animator. Geometry is baked by tools/bake/blastoise.mjs into the kit format.
import * as THREE from 'three';
import { creature } from '../kit/index.js';
import { toon, shader } from '../../shared.js';

// ---------------------------------------------------------------- math
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const sat = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
export const mix = (a, b, t) => a + (b - a) * t;
export const ss = (a, b, v) => { const t = sat((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
const { sin, cos, PI, abs, sqrt, max, min, atan2, pow } = Math;
const hyp = (x, y, z) => sqrt(x * x + y * y + z * z);
const hyp2 = (x, y) => sqrt(x * x + y * y);
export const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
export const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const len = (a) => hyp(a[0], a[1], a[2]);
export const norm = (a) => mul(a, 1 / (len(a) || 1));
export const lerp3 = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
export const madd = (o, ...terms) => { const r = [...o]; for (let i = 0; i < terms.length; i += 2) for (let k = 0; k < 3; k++) r[k] += terms[i][k] * terms[i + 1]; return r; };
/** Orthonormal frame [u, v, w] with w along dir and u toward `toward`. */
export function frame(dir, toward) { const w = norm(dir), u = norm(add(toward, w, -dot(toward, w))); return [u, cross(w, u), w]; }

export const RANGE = 0.04; // signed-distance range of the first two vertex channels
const PART = { head: 0, shell: 1, rim: 2, limb: 4, claw: 5, fur: 6, tail: 7, metal: 8, mouth: 10 };

// ---------------------------------------------------------------- distance fields
export const smin = (a, b, k) => { const h = max(k - abs(a - b), 0) / k; return min(a, b) - h * h * k * 0.25; };
export const smax = (a, b, k) => -smin(-a, -b, k);
export function ell(x, y, z, a, b, c) {
  const k0 = hyp(x / a, y / b, z / c), k1 = hyp(x / (a * a), y / (b * b), z / (c * c));
  return k1 < 1e-9 ? -min(a, b, c) : (k0 * (k0 - 1)) / k1;
}
const sph = (c, r) => (x, y, z) => hyp(x - c[0], y - c[1], z - c[2]) - r;
/** Ellipsoid at c with radii r, optionally in frame F = [u, v, w]. */
export function ellipsoid(c, r, F) {
  const [cx, cy, cz] = c, [a, b, d] = r;
  if (!F) return (x, y, z) => ell(x - cx, y - cy, z - cz, a, b, d);
  const [[ux, uy, uz], [vx, vy, vz], [wx, wy, wz]] = F;
  return (x, y, z) => { x -= cx; y -= cy; z -= cz; return ell(x * ux + y * uy + z * uz, x * vx + y * vy + z * vz, x * wx + y * wy + z * wz, a, b, d); };
}
export function cone(A, B, r1, r2 = r1) {
  const [ax, ay, az] = A, bx = B[0] - ax, by = B[1] - ay, bz = B[2] - az, l2 = bx * bx + by * by + bz * bz, rr = r1 - r2, a2 = l2 - rr * rr, il2 = 1 / l2;
  if (a2 <= 1e-8) return r1 > r2 ? sph(A, r1) : sph(B, r2);
  const sg = rr < 0 ? -1 : 1;
  return (x, y, z) => {
    x -= ax; y -= ay; z -= az;
    const yy = x * bx + y * by + z * bz, zz = yy - l2, qx = x * l2 - bx * yy, qy = y * l2 - by * yy, qz = z * l2 - bz * yy, x2 = qx * qx + qy * qy + qz * qz;
    const y2 = yy * yy * l2, z2 = zz * zz * l2, k = sg * rr * rr * x2;
    if ((zz < 0 ? -1 : 1) * a2 * z2 > k) return sqrt(x2 + z2) * il2 - r2;
    if ((yy < 0 ? -1 : 1) * a2 * y2 < k) return sqrt(x2 + y2) * il2 - r1;
    return (sqrt(x2 * a2 * il2) + yy * rr) * il2 - r1;
  };
}
/** Capped cylinder from A along dir. */
export function cyl(A, dir, L, r, round = 0) {
  const w = norm(dir), c = add(A, w, L / 2), [cx, cy, cz] = c, [wx, wy, wz] = w, hl = L / 2 - round, rr = r - round;
  return (x, y, z) => {
    x -= cx; y -= cy; z -= cz; const t = x * wx + y * wy + z * wz;
    const ex = hyp(x - wx * t, y - wy * t, z - wz * t) - rr, ey = abs(t) - hl;
    return hyp2(max(ex, 0), max(ey, 0)) + min(max(ex, ey), 0) - round;
  };
}

function curve(pts) { return new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)), false, 'centripetal'); }
const sample1 = (arr, t) => { if (typeof arr === 'function') return arr(t); if (typeof arr === 'number') return arr; const f = clamp(t, 0, 1) * (arr.length - 1), i = min(arr.length - 2, Math.floor(f)); return mix(arr[i], arr[i + 1], f - i); };

/** Tube along a spline. radii per control point. flat < 1 squashes the section along `up`. */
export function tube(pts, radii, o = {}) {
  const c = curve(pts), n = o.n || (pts.length - 1) * 6, S = [], R = [];
  for (let i = 0; i <= n; i++) { const p = c.getPoint(i / n); S.push(p.x, p.y, p.z); R.push(sample1(radii, i / n)); }
  const flat = o.flat || 1, up = norm(o.up || [1, 0, 0]), [ux, uy, uz] = up, st = 1 / flat - 1;
  const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
  for (let i = 0; i <= n; i++) for (let k = 0; k < 3; k++) { lo[k] = min(lo[k], S[i * 3 + k] - R[i]); hi[k] = max(hi[k], S[i * 3 + k] + R[i]); }
  const seg = new Float64Array(n * 4);
  for (let i = 0; i < n; i++) { const bx = S[i * 3 + 3] - S[i * 3], by = S[i * 3 + 4] - S[i * 3 + 1], bz = S[i * 3 + 5] - S[i * 3 + 2]; seg.set([bx, by, bz, 1 / (bx * bx + by * by + bz * bz || 1)], i * 4); }
  const P = new Float64Array(S);
  const f = (x, y, z) => {
    const out = max(lo[0] - x, x - hi[0], lo[1] - y, y - hi[1], lo[2] - z, z - hi[2]);
    if (out > 0.08) return out;
    let best = 1e9, bt = 0;
    for (let i = 0; i < n; i++) {
      const px = x - P[i * 3], py = y - P[i * 3 + 1], pz = z - P[i * 3 + 2], bx = seg[i * 4], by = seg[i * 4 + 1], bz = seg[i * 4 + 2];
      let t = (px * bx + py * by + pz * bz) * seg[i * 4 + 3]; t = t < 0 ? 0 : t > 1 ? 1 : t;
      let qx = px - bx * t, qy = py - by * t, qz = pz - bz * t;
      if (st) { const h = (qx * ux + qy * uy + qz * uz) * st; qx += ux * h; qy += uy * h; qz += uz * h; }
      const d = sqrt(qx * qx + qy * qy + qz * qz) - (R[i] + (R[i + 1] - R[i]) * t);
      if (d < best) { best = d; bt = i + t; }
    }
    f.t = bt / n; return best * (st ? mix(flat, 1, 0.3) : 1);
  };
  f.t = 0;
  return f;
}

export function normalAt(f, p, e = 0.002) {
  const [x, y, z] = p; return norm([f(x + e, y, z) - f(x - e, y, z), f(x, y + e, z) - f(x, y - e, z), f(x, y, z + e) - f(x, y, z - e)]);
}
/** First surface hit marching from `from` (outside) along dir. */
export function cast(f, from, dir, far = 2) {
  const d = norm(dir); let t = 0;
  for (let i = 0; i < 200 && t < far; i++) { const p = add(from, d, t), s = f(p[0], p[1], p[2]); if (s < 1e-4) return p; t += max(s * 0.8, 0.0005); }
  return add(from, d, t);
}
export const onSurf = (f, c, dir) => { const d = norm(dir); return cast(f, add(c, d, 0.8), mul(d, -1)); };

// ---------------------------------------------------------------- model
export class Model {
  constructor() { this.bones = []; this.bi = {}; this.parts = []; this.bone('root', null, [0, 0, 0]); }
  bone(name, parent, pos) { this.bi[name] = this.bones.length; this.bones.push({ name, parent: parent === null ? -1 : this.idx(parent), pos }); return this; }
  /** Adds the L bone and its mirrored R twin. */
  bone2(name, parent, pos) { this.bone(name, parent, pos); return this.bone(name.replace(/L$/, 'R'), parent.replace(/L$/, 'R'), [-pos[0], pos[1], pos[2]]); }
  idx(n) { const i = this.bi[n]; if (i === undefined) throw new Error('unknown bone ' + n); return i; }
  sdf(name, part, f, o) { this.parts.push({ name, part: PART[part], f, ...o }); return this; }
  mesh(name, part, geo, o) {
    const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
    for (let i = 0; i < geo.V.length; i++) { lo[i % 3] = min(lo[i % 3], geo.V[i]); hi[i % 3] = max(hi[i % 3], geo.V[i]); }
    this.parts.push({ name, part: PART[part], geo, lo, hi, ...o }); return this;
  }
}
/** Weights along a chain: c in 0..names.length-1. */
export const chainW = (names, c) => { c = clamp(c, 0, names.length - 1); const i = min(names.length - 2, Math.floor(c)), t = c - i; return [[names[i], 1 - t], [names[i + 1], t]]; };

// ---------------------------------------------------------------- swept meshes
/** Grid surface. fn(u, v, i, j) -> {p, d?, w?, ao?}. Normals from the grid; `flip` reverses facing. */
export function grid(nu, nv, fn, o = {}) {
  const wrap = o.wrap !== false, cols = wrap ? nu : nu + 1, n = cols * (nv + 1);
  const V = new Float32Array(n * 3), N = new Float32Array(n * 3), D = new Float32Array(n * 6), AO = new Float32Array(n).fill(1), W = [], T = [];
  let hasW = false;
  for (let j = 0; j <= nv; j++) for (let i = 0; i < cols; i++) {
    const r = fn(i / nu, j / nv, i, j), k = j * cols + i;
    V.set(r.p, k * 3); D.set([RANGE, RANGE, 0, 0, 0, 0], k * 6);
    if (r.d) r.d.forEach((v, m) => { if (v !== undefined) D[k * 6 + m] = v; });
    if (r.ao !== undefined) AO[k] = r.ao;
    if (r.w) { W[k] = r.w; hasW = true; }
  }
  const at = (i, j) => { const k = (clamp(j, 0, nv) * cols + (wrap ? (i + nu) % nu : clamp(i, 0, nu))) * 3; return [V[k], V[k + 1], V[k + 2]]; };
  for (let j = 0; j <= nv; j++) for (let i = 0; i < cols; i++) {
    const k = j * cols + i;
    let du = sub(at(i + 1, j), at(i - 1, j)); const dv = sub(at(i, j + 1), at(i, j - 1));
    if (len(du) < 1e-6) { const jj = j === 0 ? 1 : j - 1; du = sub(at(i + 1, jj), at(i - 1, jj)); }
    const nn = norm(cross(du, dv));
    N.set(o.flip ? mul(nn, -1) : nn, k * 3);
    if (j < nv && i < nu) {
      const a = k, b = j * cols + ((i + 1) % cols), c = b + cols, d = a + cols;
      if (o.flip) T.push(a, c, b, a, d, c); else T.push(a, b, c, a, c, d);
    }
  }
  return { V, N, D, AO, T: new Uint32Array(T), W: hasW ? W : null };
}
export function merge(...gs) {
  const n = gs.reduce((s, g) => s + g.V.length / 3, 0), out = { V: new Float32Array(n * 3), N: new Float32Array(n * 3), D: new Float32Array(n * 6), AO: new Float32Array(n), T: [], W: gs[0].W ? [] : null };
  let o = 0;
  for (const g of gs) { out.V.set(g.V, o * 3); out.N.set(g.N, o * 3); out.D.set(g.D, o * 6); out.AO.set(g.AO, o); for (const t of g.T) out.T.push(t + o); if (out.W) out.W.push(...g.W); o += g.V.length / 3; }
  out.T = new Uint32Array(out.T); return out;
}

/**
 * Closed sweep along a spline. w(t) half width across, h(t) half thickness along `up`.
 * o.sec(cu, sv, t) may reshape the section; o.d(cu, t, sv) and o.w8(t) fill data and weights.
 */
export function sweep(pts, o) {
  const c = curve(pts), nu = o.nu || 12, nv = o.nv || 12, fr = [];
  let up = norm(o.up || [0, 1, 0]);
  for (let j = 0; j <= nv; j++) {
    const t = j / nv, C = c.getPoint(t).toArray(), T = c.getTangent(clamp(t, 0.001, 0.999)).toArray();
    let S = cross(o.fixedUp ? norm(o.up) : up, T); S = len(S) < 1e-5 ? frame(T, [1, 0, 0])[0] : norm(S);
    const N = cross(T, S); up = N;
    fr.push({ t, C, S, N, w: max(1e-4, sample1(o.w, t)), h: max(1e-4, sample1(o.h ?? o.w, t)) });
  }
  return grid(nu, nv, (u, v, i, j) => {
    const F = fr[j], a = u * PI * 2, cu = cos(a), sv = sin(a);
    const [x, y] = o.sec ? o.sec(cu, sv, F.t) : [cu * F.w, sv * F.h];
    return { p: madd(F.C, F.S, x, F.N, y), d: o.d?.(cu, F.t, sv), w: o.w8?.(F.t), ao: o.ao?.(F.t) };
  });
}
/** Curved claw from base along dir, bending toward `bend`. */
export function claw(base, dir, L, r, o = {}) {
  const d = norm(dir), b = norm(o.bend || [0, -1, 0]), k = o.curve ?? 0.25;
  const pts = [add(base, d, -r * 0.8), base, madd(base, d, L * 0.5, b, L * k * 0.2), madd(base, d, L, b, L * k)];
  const prof = (t) => r * pow(max(0, 1 - max(0, t - 0.15) / 0.85), o.pow ?? 0.75) + 0.0006;
  return sweep(pts, { w: (t) => prof(t) * (o.wide || 1), h: (t) => prof(t) * (o.flat || 0.85), up: mul(b, -1), nu: o.nu || 10, nv: o.nv || 7, d: (u, t) => [undefined, undefined, t], ao: (t) => mix(0.7, 1, ss(0.1, 0.5, t)) });
}
/** Surface of revolution about axis dir from origin. prof: [[radius, along, data?], ...]. */
export function lathe(origin, dir, prof, o = {}) {
  const [U, Vv, W] = frame(dir, abs(norm(dir)[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0]), n = prof.length - 1;
  return grid(o.nu || 24, n, (u, v, i, j) => {
    const a = u * PI * 2, [r, s, dd, ao] = prof[j];
    return { p: madd(origin, U, cos(a) * r, Vv, sin(a) * r, W, s), d: dd, ao };
  }, o);
}

// ---------------------------------------------------------------- turtle shell
/**
 * Shell in its own frame: origin c, pitched by `tilt` (negative leans forward). +y runs up the spine, -z out the back.
 * a, b: half width and half length of the rim. back, front: depths.
 */
export function makeShell(o) {
  const { c, a, b, back, front, tilt = 0, egg = 0.04, swell = [0.1, 0.06], scutes, uvk = 0.22 } = o;
  const ct = cos(tilt), st = sin(tilt);
  const toL = (x, y, z) => { y -= c[1]; z -= c[2]; return [x - c[0], y * ct - z * st, y * st + z * ct]; };
  const toW = (x, y, z) => [x + c[0], y * ct + z * st + c[1], -y * st + z * ct + c[2]];
  const rimZ = o.rimZ;
  const shape = o.shape || ((ang) => 1);
  // rim outline radius scale by angle; ang 0 = +x, PI/2 = top
  const rimPt = (ang) => { const s = shape(ang), cy = sin(ang), e = 1 - egg * cy; return [cos(ang) * a * e * s, cy * b * s]; };
  const rimPlane = (x, y) => {
    const s = shape(atan2(y / b, x / a)), A = a * (1 - egg * (y / b)) * s, B = b * s, ex = x / A, ey = y / B, r = hyp2(ex, ey);
    return r < 1e-4 ? -A : (r - 1) / (hyp2(ex / A, ey / B) / r);
  };
  const uv = (x, y, z) => {
    let dx = x / a, dy = y / b, dz = (z - 0.06) / (back + 0.06); const l = hyp(dx, dy, dz) || 1; dx /= l; dy /= l; dz /= l;
    const th = Math.acos(clamp(-dz, -1, 1)), m = max(hyp2(dx, dy), 1e-5); return [(dx / m) * th * uvk, (dy / m) * th * uvk];
  };
  const edge = (u, v) => {
    let best = 1e9, bi = 0;
    for (let i = 0; i < scutes.length; i++) { const d = (u - scutes[i][0]) ** 2 + (v - scutes[i][1]) ** 2; if (d < best) { best = d; bi = i; } }
    let e = 1e9; const [px, py] = scutes[bi];
    for (let i = 0; i < scutes.length; i++) if (i !== bi) { const dx = scutes[i][0] - px, dy = scutes[i][1] - py, l = hyp2(dx, dy); e = min(e, -((u - (px + scutes[i][0]) / 2) * dx + (v - (py + scutes[i][1]) / 2) * dy) / l); }
    return e;
  };
  const relief = o.relief ?? 0.008, rw = o.reliefW ?? 0.08;
  const dome = (x, y, z, grooves = true) => {
    const zz = z - rimZ(x, y), s = shape(atan2(y / b, x / a)), e = 1 - egg * (y / b), sw = ss(0, -(o.swellD || 0.09), zz);
    let d = ell(x, y, zz, a * e * s * (0.99 + swell[0] * sw), b * s * (0.99 + swell[1] * sw), zz < 0 ? back : 0.05);
    if (grooves && zz < 0.01 && d < 0.05) { const [u, v] = uv(x, y, z); d -= ss(-0.01, -0.06, zz) * relief * (ss(0, rw, edge(u, v)) - 0.4); }
    return d;
  };
  const belly = (x, y, z) => { const zz = z - rimZ(x, y), v = y / b, s = shape(atan2(y / b, x / a)); return ell(x, y + 0.006, zz, a * (1 - egg * v) * s * (0.97 - 0.08 * v * v), b * s * 0.98, zz < 0 ? 0.06 : front); };
  const S = { ...o, tilt, toL, toW, uv, rimZ, dome, belly, uvk };
  // rim as a swept band; sec(ang) -> [half width in plane, half depth]
  S.rimGeo = (nu = 72, nv = 10, sec = () => [o.rimR, o.rimR], off = () => [0, 0]) => grid(nv, nu, (u, v) => {
    const ang = v * PI * 2, [x, y] = rimPt(ang), [x2, y2] = rimPt(ang + 0.01), [x1, y1] = rimPt(ang - 0.01);
    let nx = y2 - y1, ny = -(x2 - x1); const l = hyp2(nx, ny); nx /= l; ny /= l;
    const [rw2, rd] = sec(ang), [o1, o2] = off(ang), t = u * PI * 2, sq = o.rimSq || 1;
    const cc = cos(t), s2 = sin(t), ex = Math.sign(cc) * pow(abs(cc), sq) * rw2 + o1, ez = Math.sign(s2) * pow(abs(s2), sq) * rd + o2;
    return { p: toW(x + nx * ex, y + ny * ex, rimZ(x, y) + ez), d: [undefined, undefined, 0.5 + 0.5 * s2, 0.5 + 0.5 * cc] };
  }, { flip: true });
  S.rimF = (x, y, z) => { const r = o.rimR; return hyp2(rimPlane(x, y), z - rimZ(x, y)) - r; };
  S.world = (f) => (x, y, z) => { y -= c[1]; z -= c[2]; return f(x - c[0], y * ct - z * st, y * st + z * ct); };
  return S;
}

// ---------------------------------------------------------------- GLSL
export const f5 = (v) => (+v).toFixed(5);
export const v3 = (a) => `vec3(${a.map(f5).join(',')})`;
export const v2 = (a) => `vec2(${a.map(f5).join(',')})`;

export function shellGLSL(S) {
  const ct = cos(S.tilt), st = sin(S.tilt), n = S.scutes.length;
  return /* glsl */`
const vec3 SC = ${v3(S.c)}; const vec2 SAB = ${v2([S.a, S.b])}; const vec2 SDEP = ${v2([S.back, S.front])};
const vec2 SCUTE[${n}] = vec2[${n}](${S.scutes.map(v2).join(',')});
vec3 shellL(vec3 p){ p -= SC; return vec3(p.x, p.y*${f5(ct)} - p.z*${f5(st)}, p.y*${f5(st)} + p.z*${f5(ct)}); }
vec3 shellW(vec3 p){ return vec3(p.x, p.y*${f5(ct)} + p.z*${f5(st)}, -p.y*${f5(st)} + p.z*${f5(ct)}); }
vec2 shellUV(vec3 q){
  vec3 d = normalize(vec3(q.x/SAB.x, q.y/SAB.y, (q.z-.06)/(SDEP.x+.06)));
  float th = acos(clamp(-d.z,-1.,1.)); return d.xy/max(length(d.xy),1e-5)*th*${f5(S.uvk)};
}
float scute(vec2 s, out vec2 g, out float id, out float rad){
  int bi=0; float best=1e9;
  for(int i=0;i<${n};i++){ vec2 d=s-SCUTE[i]; float k=dot(d,d); if(k<best){best=k;bi=i;} }
  float e=1e9; g=vec2(0.);
  for(int i=0;i<${n};i++){ if(i==bi) continue; vec2 d=normalize(SCUTE[i]-SCUTE[bi]); float k=-dot(s-(SCUTE[i]+SCUTE[bi])*.5,d); e=min(e,k);
    float b=1.-smoothstep(0.,.045,k); g+=d*b*b; }
  g += (s-SCUTE[bi])*1.2; id=float(bi); rad=sqrt(best); return e;
}
vec3 paintScutes(vec3 q, float px, float gw, float amt){
  vec2 s=shellUV(q), g; float id, rad; float e=scute(s,g,id,rad);
  float v=fract(sin(id*12.989+1.7)*437.58);
  vec3 col=mix(uShell,uShell2,clamp(.25+.5*v+.5*(1.-smoothstep(0.,.13,rad)),0.,1.));
  col*=1.-.07*(1.-smoothstep(.0,.005,abs(e-.028)))*amt;
  col=mix(col,uShell*.62,(1.-smoothstep(.004,.018,e))*amt);
  float gr=aaW(e-gw,px)*amt;
  col=mix(col,uGroove,gr);
  gBump=shellW(vec3(g*.55,0.))*amt;
  gGloss=.5*(1.-gr); gGlossP=26.; gSheen=1.-gr;
  return col;
}`;
}

/** Eye frame constants. */
export function eyeGLSL(at, n) {
  const N = norm(n), X = norm(cross([0, 1, 0], N)), Y = cross(N, X);
  return `const vec3 EYE=${v3(at)}, EN=${v3(N)}, EX=${v3(X)}, EY=${v3(Y)};\n`;
}

const LIB = /* glsl */`
varying vec4 vAux; varying vec4 vDat; varying vec3 vBN; varying vec3 vAX; varying vec3 vAY; varying vec3 vAZ;
uniform vec3 uSkin, uSkinDeep, uShell, uShell2, uGroove, uRimC, uBelly, uBellyLine, uIris, uIris2, uClaw, uAcc, uAcc2, uAcc3, uGlowC;
uniform vec4 uEye;   // lookX, lookY, blink, determined
uniform vec4 uExpr;  // happy, hurt, dizzy, closed
uniform vec4 uMouth; // open, width, smile, round
uniform vec4 uMisc;  // time, blush, surprise, glow
uniform vec4 uX;     // hide, charge, fire, spare
uniform vec4 uFlash;
float gGloss = .1, gGlossP = 70., gSheen = .3, gEmit = 0., gFlat = 0., gMetal = 0., gSoft = 0., gFacet = 0.;
vec3 gBump = vec3(0.), gAdd = vec3(0.), gFN = vec3(0.);
const vec3 INK = vec3(.03, .022, .05);
float aaW(float d, float w){ return 1.-smoothstep(-w, w, d); }
float sminf(float a, float b, float k){ float h = max(k-abs(a-b),0.)/k; return min(a,b)-h*h*k*.25; }
float smaxf(float a, float b, float k){ return -sminf(-a,-b,k); }
float seg(vec2 p, vec2 a, vec2 b){ vec2 pa=p-a, ba=b-a; return length(pa-ba*clamp(dot(pa,ba)/dot(ba,ba),0.,1.)); }
float segT(vec2 p, vec2 a, vec2 b){ vec2 pa=p-a, ba=b-a; return clamp(dot(pa,ba)/dot(ba,ba),0.,1.); }
float ell(vec2 p, vec2 r){ float k0=length(p/r), k1=length(p/(r*r)); return k0*(k0-1.)/max(k1,1e-4); }
float tri(vec2 p, vec2 a, vec2 b, vec2 c){ vec2 e0=b-a,e1=c-b,e2=a-c,v0=p-a,v1=p-b,v2=p-c; vec2 q0=v0-e0*clamp(dot(v0,e0)/dot(e0,e0),0.,1.),q1=v1-e1*clamp(dot(v1,e1)/dot(e1,e1),0.,1.),q2=v2-e2*clamp(dot(v2,e2)/dot(e2,e2),0.,1.); float s=sign(e0.x*e2.y-e0.y*e2.x); vec2 d=min(min(vec2(dot(q0,q0),s*(v0.x*e0.y-v0.y*e0.x)),vec2(dot(q1,q1),s*(v1.x*e1.y-v1.y*e1.x))),vec2(dot(q2,q2),s*(v2.x*e2.y-v2.y*e2.x))); return -sqrt(d.x)*sign(d.y); }
mat2 rot(float a){ float c=cos(a), s=sin(a); return mat2(c,s,-s,c); }
float strokeArc(vec2 e, float w, float h, float th){
  float s = h<0. ? -1. : 1.; float H = abs(h); vec2 p = vec2(abs(e.x), e.y*s);
  float R = (w*w+H*H)/(2.*H); vec2 c = vec2(0., H-R); vec2 v = p-c;
  float d = (v.x*(0.-c.y) > v.y*w) ? length(p-vec2(w,0.)) : abs(length(v)-R);
  return d - th*(1.-.35*clamp(p.x/w,0.,1.));
}
// Closed, happy, hurt and dizzy eyes. k scales the Squirtle-sized strokes.
vec3 exprEyes(vec3 col, vec2 e, float side, float k, float w, float closed){
  e /= k; w /= k;
  col = mix(col, INK, aaW(strokeArc(e-vec2(0.,-.012), .04, -.009, .0048), w)*closed);
  float sp = 0.;
  if (uExpr.x > .01) sp = max(sp, aaW(strokeArc(e-vec2(0.,-.014), .038, .028, .0075), w)*smoothstep(.4,.8,uExpr.x));
  if (uExpr.y > .01) { vec2 c = vec2(-.03, 0.); sp = max(sp, aaW(min(seg(e, c, vec2(.034,.028)), seg(e, c, vec2(.034,-.026))) - .0066, w)*smoothstep(.4,.8,uExpr.y)); }
  if (uExpr.w > .01) sp = max(sp, aaW(strokeArc(e-vec2(0.,-.004), .04, -.015, .0058), w)*smoothstep(.4,.8,uExpr.w));
  if (uExpr.z > .01) {
    vec2 s = vec2(e.x*side, e.y); float r = length(s), a = atan(s.y, s.x) + uMisc.x*7.;
    float sd = max(abs(fract(r/.019 - a/6.2832)-.5)*.019 - .004, r-.044), on = smoothstep(.4,.8,uExpr.z), disc = aaW(r-.05, w)*on;
    col = mix(col, vec3(.95,.95,1.), disc); gFlat = max(gFlat, disc*.7);
    sp = max(sp, aaW(min(sd, abs(r-.05)-.003), w)*on);
  }
  gFlat = max(gFlat, sp*.5);
  return mix(col, INK, sp);
}
vec3 mouthIn(float depth, float tg, float px){
  vec3 mc = mix(vec3(.12,.015,.03), vec3(.34,.05,.08), depth);
  return mix(mc, mix(vec3(.9,.3,.34), vec3(.7,.18,.24), smoothstep(-.02,0.,tg)), aaW(tg, px*1.5));
}
`;

const OUTC = /* glsl */`
{
  vec3 V=normalize(vViewPosition); vec3 N=normal;
  #if NUM_SUN_LIGHTS > 0
  vec3 L=sunLights[0].direction; vec3 LC=sunLights[0].color*RECIPROCAL_PI;
  #elif NUM_DIR_LIGHTS > 0
  vec3 L=directionalLights[0].direction; vec3 LC=min(directionalLights[0].color*RECIPROCAL_PI, vec3(1.));
  #else
  vec3 L=normalize(vec3(.4,.7,.5)); vec3 LC=vec3(.5);
  #endif
  float nl=dot(N,L);
  outgoingLight *= mix(1., .9+.16*smoothstep(-.6,1.,nl), 1.-gFlat);
  vec3 H=normalize(L+V+vec3(0.,1e-4,0.));
  float nh=max(dot(N,H),0.), keep=1.-gFlat;
  float sp=pow(nh,gGlossP);
  float spec=(smoothstep(.45,.75,sp)*.6+sp*.4)*gGloss;
  float broad=pow(nh,6.)*gSheen*.08;
  vec3 R=reflect(-V,N); vec3 wr=inverseTransformDirection(R,viewMatrix);
  float env=smoothstep(.1,.9,wr.y)*gSheen*.07;
  float fr=pow(1.-max(dot(N,V),0.),3.);
  if (gMetal > 0.) {
    // stylized steel: sky above, a dark horizon band and a warm bounce below
    float hy = wr.y + .15;
    vec3 refl = mix(vec3(.30,.32,.40), vec3(.95,1.02,1.12), smoothstep(-.05,.35,hy));
    refl = mix(refl, vec3(.62,.56,.52), smoothstep(-.25,-.7,hy));
    refl += vec3(.5)*smoothstep(.75,.85,sin(wr.x*5.+wr.z*3.)*.5+.5)*smoothstep(-.2,.3,hy)*.5;
    float amb = clamp(dot(outgoingLight, vec3(.33))/max(dot(diffuseColor.rgb,vec3(.33)),.05), .45, 1.2);
    outgoingLight = mix(outgoingLight, diffuseColor.rgb*refl*amb*1.05, gMetal*.75);
  }
  outgoingLight += (LC*(spec+broad)*smoothstep(0.,.3,nl)*hdShadow + vec3(.8,.9,1.)*(env+fr*gSheen*.12))*keep*tAO;
  outgoingLight += diffuseColor.rgb*gSoft*(.10+fr*.5);
  vec3 flatC = diffuseColor.rgb*.95 + totalEmissiveRadiance;
  outgoingLight = mix(outgoingLight, max(flatC, outgoingLight*.8), gFlat*.6);
  outgoingLight += gEmit*.12 + gAdd;
  outgoingLight += uGlowC*uMisc.w*(fr*2.5+.12);
  outgoingLight += uFlash.rgb*uFlash.a;
}`;

const PKEYS = { skin: 'uSkin', deep: 'uSkinDeep', shell: 'uShell', shell2: 'uShell2', groove: 'uGroove', rim: 'uRimC', belly: 'uBelly', bellyLine: 'uBellyLine', iris: 'uIris', iris2: 'uIris2', claw: 'uClaw', acc: 'uAcc', acc2: 'uAcc2', acc3: 'uAcc3' };

function makeMaterial(spec, pal) {
  const z4 = () => ({ value: new THREE.Vector4() });
  const u = { uEye: z4(), uExpr: z4(), uMouth: z4(), uMisc: z4(), uX: z4(), uFlash: z4(), uGlowC: { value: new THREE.Color(0x60c8ff) } };
  for (const k in PKEYS) u[PKEYS[k]] = { value: new THREE.Color(pal[k] ?? 0) };
  return toon({
    character: true, rim: 0.28, soft: 0.24, ramp: -0.12, shade: 0xf0f2ff, amb: 1.4, key: 'blastoise-fam-' + spec.id, uniforms: u,
    vhead: 'attribute vec4 aAux; attribute vec4 aP0; varying vec4 vAux; varying vec4 vDat; varying vec3 vBN; varying vec3 vAX; varying vec3 vAY; varying vec3 vAZ;',
    vert: `vAux=aAux; vDat=aP0; vBN=normal;
#ifdef USE_SKINNING
mat3 tM = mat3(modelViewMatrix) * mat3(skinMatrix);
#else
mat3 tM = mat3(modelViewMatrix);
#endif
vAX = tM[0]; vAY = tM[1]; vAZ = tM[2];`,
    fhead: LIB + spec.glsl,
    frag: `vec3 tP = vHdL; float tPx = max(length(fwidth(tP))*.6, 2e-4);
int part = int(vAux.y*15.9375+.5);
vec2 tD = (vAux.zw-.5)*${f5(2 * RANGE)};
vec3 tC = mix(uSkin, uSkinDeep, .35*smoothstep(.2,-.9,vBN.y));
tC = paint(part, tP, tC, tD, vDat, tPx);
float tAO = vAux.x;
tC *= mix(vec3(.55,.55,.72), vec3(1.), smoothstep(.15,1.,tAO));
diffuseColor.rgb = tC;`,
    fnorm: 'if (gFacet > 0.) normal = normalize(mix(normal, normalize(mat3(vAX, vAY, vAZ)*gFN), gFacet)); if (dot(gBump,gBump)>1e-8) normal=normalize(normal+normalize(vAX)*gBump.x+normalize(vAY)*gBump.y+normalize(vAZ)*gBump.z);',
    outc: OUTC,
  });
}

const outlines = new Map();
function makeOutline(spec, pal, key) {
  if (outlines.has(key)) return outlines.get(key);
  const m = new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.BackSide });
  const u = { uL1: { value: new THREE.Color(pal.line) }, uL2: { value: new THREE.Color(pal.lineShell) }, uL3: { value: new THREE.Color(pal.line3) } };
  m.customProgramCacheKey = () => 'blastoise-fam-outline';
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 aAux; varying float vPart;')
      .replace('#include <project_vertex>', `vPart = aAux.y*15.9375;
vec4 mvPosition = modelViewMatrix * vec4(transformed, 1.);
float wpx = clamp(max(-mvPosition.z, .1)*.0022, .0012, .012);
if (vPart > 9.5) wpx = 0.;
mvPosition.xyz += normalize(normalMatrix * objectNormal)*wpx; mvPosition.z -= wpx*1.5;
gl_Position = projectionMatrix*mvPosition;`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec3 uL1, uL2, uL3; varying float vPart;')
      .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb = (vPart>.5&&vPart<3.5)?uL2:((vPart>4.5&&vPart<6.5)||vPart>7.5)?uL3:uL1;');
  };
  outlines.set(key, m); return m;
}

// ---------------------------------------------------------------- animation
const REST = {
  x: 0, y: 0, z: 0, sq: 0, spin: 0, flip: 0,
  hx: 0, hy: -0.01, hz: 0, pitch: 0.03, yaw: 0, roll: 0, puff: 0,
  hp: 0, hyaw: 0, hroll: 0, hfwd: 0, hup: 0, cheek: 0,
  azL: 0.5, elL: -0.8, bdL: 0.3, twL: 0.6, wrL: 0, azR: 0.5, elR: -0.8, bdR: 0.3, twR: 0.6, wrR: 0,
  fxL: 0, fyL: 0, fzL: 0, fpL: 0, fxR: 0, fyR: 0, fzR: 0, fpR: 0, free: 0,
  tyaw: 0, tpitch: 0, tcurl: 0, twag: 0, tlay: 0,
  ear: 0, earL: 0, earR: 0, // + perks up, - folds back
  aim: 0, ext: 0, kick: 0, fire: 0, chg: 0, // cannons
  hide: 0, tuck: 0,
  ex: 0, ey: 0, blink: 0, det: 0, happy: 0, hurt: 0, dizzy: 0, shut: 0, sur: 0, blush: 0,
  open: 0, wide: 1, smile: 0.5, round: 0, glow: 0,
};
const KEYS = Object.keys(REST);
const MIR = ['az', 'el', 'bd', 'tw', 'wr', 'fx', 'fy', 'fz', 'fp'];
const copyPose = (d, s) => { for (let i = 0; i < KEYS.length; i++) d[KEYS[i]] = s[KEYS[i]]; return d; };
const mixPose = (d, a, b, k) => { for (let i = 0; i < KEYS.length; i++) { const n = KEYS[i]; d[n] = a[n] + (b[n] - a[n]) * k; } return d; };
function expand(o) { const r = {}; for (const k in o) { if (MIR.includes(k)) { r[k + 'L'] = o[k]; r[k + 'R'] = o[k]; } else if (k in REST) r[k] = o[k]; else throw new Error('unknown channel ' + k); } return r; }
export const E = { in: (t) => t * t, out: (t) => 1 - (1 - t) ** 3, snap: (t) => 1 - (1 - t) ** 5, back: (t) => 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2 };
export const env = (u, a, b, c, d) => ss(a, b, u) * (1 - ss(c, d, u));
export const arc = (u, a, b) => { const t = sat((u - a) / (b - a)); return 4 * t * (1 - t); };
export const ring = (u, a, f = 30, k = 8) => (u < a ? 0 : Math.exp(-(u - a) * k) * cos((u - a) * f));

/** Keyframes [[u, pose|null, ease]]. Channels hold until changed; null returns to the underlying pose. */
export function track(keys) {
  const chans = new Set(), ks = keys.map(([u, o, e]) => { const x = o && expand(o); if (x) for (const k in x) chans.add(k); return { u, x, e }; });
  const list = [...chans].map((c) => { let prev = null; return { c, v: ks.map((k) => { if (!k.x) prev = null; else if (c in k.x) prev = k.x[c]; return prev; }) }; });
  return (P, u) => {
    let i = 0; while (i < ks.length - 2 && u > ks[i + 1].u) i++;
    const A = ks[i], B = ks[i + 1]; let f = sat((u - A.u) / max(1e-5, B.u - A.u));
    f = B.e ? B.e(f) : f * f * (3 - 2 * f);
    for (const { c, v } of list) { const a = v[i] ?? P[c], b = v[i + 1] ?? P[c]; P[c] = a + (b - a) * f; }
  };
}

class Spring {
  constructor(k = 120, c = 9) { this.x = 0; this.v = 0; this.k = k; this.c = c; }
  step(target, dt) {
    const n = Math.ceil(dt / (1 / 120)), h = dt / max(1, n);
    for (let i = 0; i < n; i++) { this.v += ((target - this.x) * this.k - this.v * this.c) * h; this.x += this.v * h; }
    return this.x;
  }
}

const V = (a) => (a ? new THREE.Vector3(...a) : new THREE.Vector3());
const _e = new THREE.Euler(0, 0, 0, 'YXZ'), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _q3 = new THREE.Quaternion(), _q4 = new THREE.Quaternion(), _q5 = new THREE.Quaternion(), _m4 = new THREE.Matrix4();
const _a = V(), _b = V(), _c = V(), _d = V(), _t = V(), _k = V(), _x = V(), _y = V(), _z = V(), _h = V();
const XA = V([1, 0, 0]), YA = V([0, 1, 0]);
// Like basis, but keyed on the hinge axis so a deeply bent limb cannot flip.
function hinge(out, d, ax) { _z.copy(d).normalize(); _x.copy(ax).addScaledVector(_z, -ax.dot(_z)).normalize(); _y.crossVectors(_z, _x); return out.setFromRotationMatrix(_m4.makeBasis(_x, _y, _z)); }
function basis(out, d, pole) { _z.copy(d).normalize(); _x.crossVectors(pole, _z); if (_x.lengthSq() < 1e-8) _x.set(1, 0, 0); _x.normalize(); _y.crossVectors(_z, _x); return out.setFromRotationMatrix(_m4.makeBasis(_x, _y, _z)); }

/** Extreme vertices per bone, skinned on the CPU to keep the body above the ground. */
function hull(geo, bones) {
  if (geo.userData.hull) return geo.userData.hull;
  const P = geo.attributes.position, I = geo.attributes.skinIndex, W = geo.attributes.skinWeight, dirs = [];
  for (let i = 0; i < 64; i++) { const y = 1 - (2 * (i + 0.5)) / 64, r = sqrt(1 - y * y), a = i * 2.39996; dirs.push([r * cos(a), y, r * sin(a)]); }
  dirs.push([0, -1, 0], [0, 1, 0], [1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1]);
  const best = bones.map(() => new Float32Array(dirs.length).fill(-1e9)), pick = bones.map(() => new Int32Array(dirs.length).fill(-1));
  for (let i = 0; i < P.count; i++) {
    const b = I.getX(i), x = P.getX(i), y = P.getY(i), z = P.getZ(i), B = best[b], K = pick[b];
    for (let k = 0; k < dirs.length; k++) { const d = x * dirs[k][0] + y * dirs[k][1] + z * dirs[k][2]; if (d > B[k]) { B[k] = d; K[k] = i; } }
  }
  const seen = new Set(), out = [];
  pick.forEach((K, b) => {
    const pts = [];
    for (const i of K) {
      if (i < 0 || seen.has(i)) continue; seen.add(i);
      const w = []; for (let k = 0; k < 4; k++) { const v = W.getComponent(i, k); if (v > 0) w.push([I.getComponent(i, k), v]); }
      pts.push([P.getX(i), P.getY(i), P.getZ(i), w]);
    }
    if (pts.length) out.push({ b, name: bones[b].name, pts });
  });
  return (geo.userData.hull = out);
}

class Solver {
  constructor(R, B, bones, pivot, geo) {
    this.R = R; this.b = B; this.bones = bones; this.pivot = pivot; this.hull = hull(geo, bones);
    this.piv = V(R.pivot);
    this.tail = []; for (let i = 0; B['tail' + i]; i++) this.tail.push(B['tail' + i]);
    this.sides = [['L', 1], ['R', -1]].map(([s, sg]) => {
      const g = (n) => B[n + s], m = (a) => V([a[0] * sg, a[1], a[2]]).normalize();
      const leg = g('leg'), shin = g('shin'), foot = g('foot'), u = shin.userData.rest.clone(), l = foot.userData.rest.clone();
      const ad = m(R.armDir), ab = m(R.armBend), ax = u.clone().add(l).normalize();
      const pole = u.clone().addScaledVector(ax, -u.dot(ax)).normalize(); // the bind-pose knee bend
      const hx = V().crossVectors(pole, ax).normalize();
      const ears = []; for (let i = 0; g('ear' + i); i++) ears.push(g('ear' + i));
      return { s, sg, arm: g('arm'), fore: g('fore'), hand: g('hand'), leg, shin, foot, u, l, lu: u.length(), ll: l.length(), pole, ears, gun: g('gun'),
        ad, ai: basis(new THREE.Quaternion(), ad, ab).invert(), bax: V().crossVectors(ad, ab).normalize(),
        i1: hinge(new THREE.Quaternion(), u, hx).invert(), i2: hinge(new THREE.Quaternion(), l, hx).invert(), rest: u.clone().add(l).length(),
        gd: R.gunDir ? m(R.gunDir) : null };
    });
    this.sec = { ty: this.tail.map(() => 0), tp: this.tail.map(() => 0), arm: 0, head: 0, headY: 0, ear: 0, earY: 0, gun: 0 };
    this.mats = bones.map(() => new THREE.Matrix4());
    // tailLay: the tail's orientation in the ground frame once the body has come to rest
    this.tlay = R.tailLay ? new THREE.Quaternion().setFromEuler(new THREE.Euler(...R.tailLay, 'YXZ')) : null;
    if (this.tlay && this.tail.length > 1) {
      this.tailAx = this.tail[this.tail.length - 1].userData.bind.clone().sub(this.tail[0].userData.bind).normalize();
      this.tailFrame = new THREE.Quaternion().setFromRotationMatrix(_m4.makeBasis(XA, this.tailAx, V().crossVectors(XA, this.tailAx))).invert();
      this.tailHull = [];
      for (const h of this.hull) if (h.name.startsWith('tail')) for (const p of h.pts) this.tailHull.push(V(p).sub(this.tail[0].userData.bind));
    }
  }

  lowest(only, skip) {
    const bs = this.bones, M = this.mats;
    for (let i = 0; i < bs.length; i++) { const b = bs[i]; b.updateMatrix(); if (i === 0) M[0].copy(b.matrix); else M[i].multiplyMatrices(M[b.userData.pi], b.matrix); }
    let lo = 1e9;
    for (const h of this.hull) {
      if ((only && !h.name.startsWith(only)) || (skip && h.name.startsWith(skip))) continue;
      const e0 = M[h.b].elements; if (abs(e0[0]) + abs(e0[1]) + abs(e0[2]) < 0.5) continue;
      for (const [x, y, z, w] of h.pts) {
        let s = 0;
        for (const [b, k] of w) { const e = M[b].elements, o = bs[b].userData.bind; s += k * (e[1] * (x - o.x) + e[5] * (y - o.y) + e[9] * (z - o.z) + e[13]); }
        if (s < lo) lo = s;
      }
    }
    return lo;
  }

  /**
   * Swings a tall tail out to lie flat beside a toppling body. In world space the tail first turns out to
   * the side, then rolls flat and settles, tipping up off the floor on the way so it never props the body up.
   */
  layTail(P, sy) {
    const t0 = this.tail[0], k = min(1, P.tlay), body = _q4.copy(this.b.root.quaternion).multiply(this.b.hips.quaternion);
    const floor = min(0, P.y + this.lowest(null, 'tail') * sy) - P.y;
    const base = _t.setFromMatrixPosition(this.mats[this.bones.indexOf(t0)]).y * sy - floor;
    const w = _q5.copy(this.tlay);
    if (k < 1) {
      w.setFromAxisAngle(YA, P.spin).multiply(this.b.hips.quaternion).multiply(t0.quaternion);
      // heading and elevation of the tail axis, and the roll of its side normal
      const a0 = _a.copy(this.tailAx).applyQuaternion(w), a1 = _b.copy(this.tailAx).applyQuaternion(this.tlay);
      const h0 = atan2(a0.x, a0.z), h1 = atan2(a1.x, a1.z), e0 = Math.asin(clamp(a0.y, -1, 1)), e1 = Math.asin(clamp(a1.y, -1, 1));
      const hd = h0 + atan2(sin(h1 - h0), cos(h1 - h0)) * ss(0, 0.6, k), el = mix(e0, e1, ss(0.4, 1, k)) + sin(k * PI) * 0.2;
      const n0 = _c.set(1, 0, 0).applyQuaternion(w).applyAxisAngle(YA, hd - h0), n1 = _d.set(1, 0, 0).applyQuaternion(this.tlay).applyAxisAngle(YA, hd - h1);
      _a.set(sin(hd) * cos(el), sin(el), cos(hd) * cos(el));
      n0.addScaledVector(_a, -n0.dot(_a)).normalize(); n1.addScaledVector(_a, -n1.dot(_a)).normalize();
      _x.copy(n0).lerp(n1, ss(0.3, 0.95, k)); _x.addScaledVector(_a, -_x.dot(_a)).normalize(); _z.crossVectors(_x, _a);
      w.setFromRotationMatrix(_m4.makeBasis(_x, _a, _z)).multiply(this.tailFrame);
    }
    const low = () => { const e = _m4.makeRotationFromQuaternion(w).elements; let m = 1e9; for (const p of this.tailHull) m = min(m, e[1] * p.x + e[5] * p.y + e[9] * p.z); return m * sy; };
    _a.copy(this.tailAx).applyQuaternion(w); _b.set(-_a.z, 0, _a.x);
    if (_b.lengthSq() > 1e-4) {
      _b.normalize();
      for (let i = 0; i < 12; i++) {
        const d = -(base + low()); if (d <= 0.002) break;
        w.premultiply(_q.setFromAxisAngle(_b, clamp(d / (this.R.tailLen || 0.3), 0.01, 0.25)));
      }
    }
    t0.quaternion.copy(body).invert().multiply(w);
  }

  apply(P, t) {
    const b = this.b, S = this.sec, R = this.R;
    const sq = clamp(P.sq, -0.3, 0.3) * (1 - 0.6 * min(1, abs(P.flip))), sy = 1 - sq, sxz = 1 + sq * 0.55;
    this.pivot.scale.set(sxz, sy, sxz); this.pivot.rotation.set(0, 0, 0);
    this.pivot.position.set(P.x, P.y, P.z);
    const root = b.root;
    root.quaternion.setFromEuler(_e.set(P.flip, P.spin, 0, 'YXZ'));
    root.position.copy(this.piv).sub(_a.copy(this.piv).applyQuaternion(root.quaternion));

    const hide = P.hide, hk = sat(hide), tuck = P.tuck;
    const hips = b.hips;
    hips.position.copy(hips.userData.rest); hips.position.x += P.hx; hips.position.y += P.hy; hips.position.z += P.hz;
    hips.quaternion.setFromEuler(_e.set(P.pitch, P.yaw, P.roll, 'YXZ'));
    const pf = 1 + P.puff * (R.puff ?? 0.05);
    hips.scale.set(pf, 1 + P.puff * 0.02, pf);

    const head = b.head, hh = [0, -0.16, -0.07], ht = R.headTuck || [0, -0.05, -0.04];
    head.position.copy(head.userData.rest);
    head.position.y += P.hup + hh[1] * hide + ht[1] * tuck; head.position.z += P.hfwd + hh[2] * hide + ht[2] * tuck;
    const my = R.maxYaw ?? 1.2;
    head.quaternion.setFromEuler(_e.set(P.hp + S.head + hk * 0.3, clamp(P.hyaw + S.headY, -my, my), P.hroll, 'YXZ'));
    const hs = max(0.05, 1 - hide * 0.95) * (1 - tuck * 0.08);
    head.scale.set(hs * (1 + P.cheek * 0.06), hs, hs * (1 + P.cheek * 0.03));
    if (b.jaw) b.jaw.rotation.set(pow(clamp(P.open, 0, 1.2), R.jawPow || 1) * (R.jaw ?? 0.14), 0, 0);

    const free = max(P.free, hk);
    for (const L of this.sides) {
      const s = L.s, sg = L.sg;
      const az = clamp(P['az' + s], -0.1 - 0.6 * sat(P.free), 1.9), tw = P['tw' + s];
      let el = min(P['el' + s] + S.arm, R.maxEl ?? 0.8), bd = P['bd' + s];
      const lift = sat((el + 0.1) / 0.8); bd *= 1 - (R.liftRelax ?? 0.5) * lift;
      _d.set(cos(el) * cos(az) * sg, sin(el), cos(el) * sin(az));
      // bend pole: tw 0 curls upward, tw 1.57 curls inward
      _a.set(0, 1, 0).addScaledVector(_d, -_d.y); if (_a.lengthSq() < 1e-4) _a.set(0, 0, 1); _a.normalize();
      _b.crossVectors(_d, _a).multiplyScalar(sg); // inward
      _c.copy(_a).multiplyScalar(cos(tw)).addScaledVector(_b, sin(tw));
      basis(L.arm.quaternion, _d, _c).multiply(L.ai);
      L.fore.quaternion.setFromAxisAngle(L.bax, bd);
      L.hand.quaternion.setFromAxisAngle(L.bax, bd * (R.wrist ?? 0.4) + P['wr' + s]);
      L.arm.position.copy(L.arm.userData.rest).addScaledVector(L.ad, -hide * 0.1 - tuck * 0.03);
      L.arm.position.x += sg * (R.liftOut ?? 0.03) * lift * (1 - hk);
      L.arm.scale.setScalar(max(0.05, 1 - hide * 0.95));

      // legs
      const hipW = _a.copy(L.leg.userData.bind).sub(hips.userData.bind).multiply(hips.scale).applyQuaternion(hips.quaternion).add(hips.position);
      const tgt = _t.copy(L.foot.userData.bind); tgt.x += P['fx' + s] * sg; tgt.y += P['fy' + s]; tgt.z += P['fz' + s];
      // feet shuffle after the hips once a stride gets too long for these short legs
      if (R.shuffle) {
        const ox = hipW.x - L.leg.userData.bind.x, oz = hipW.z - L.leg.userData.bind.z - P['fz' + s], o = hyp2(ox, oz);
        const k = o > R.shuffle ? ((o - R.shuffle) / o) * (1 - free) : 0; tgt.x += ox * k; tgt.z += oz * k;
      }
      if (free > 0) { _c.copy(tgt).sub(hips.userData.bind).applyQuaternion(hips.quaternion).add(hips.position); tgt.lerp(_c, free); }
      if (hide !== 0) { hipW.lerp(hips.position, hk * 0.35); tgt.lerp(hipW, hk * 0.6); }
      const ls = max(0.05, 1 - hide * 0.95);
      L.leg.scale.setScalar(ls); L.leg.position.copy(hipW);
      const dir = _d.subVectors(tgt, hipW); let dist = dir.length(); dir.divideScalar(dist || 1);
      // stubby legs stretch a little and squash rather than fold in half
      const reach = (L.lu + L.ll) * ls, fold = L.rest * ls * (R.fold ?? 0.8);
      const soft = mix(L.rest * ls, reach, 0.4);
      const stc = dist < fold ? max(0.6, dist / fold) : clamp(dist / soft, 1, R.stretch ?? 1.2);
      const lu = L.lu * ls * stc, ll = L.ll * ls * stc;
      dist = clamp(dist, abs(lu - ll) + 0.02 * ls, (lu + ll) * 0.999);
      const along = (lu * lu - ll * ll + dist * dist) / (2 * dist), h = sqrt(max(0, lu * lu - along * along));
      const pole = _c.copy(L.pole).applyQuaternion(_q.identity().slerp(hips.quaternion, 0.5 + free * 0.5));
      _h.crossVectors(pole, dir); if (_h.lengthSq() < 1e-6) _h.copy(XA); _h.normalize();
      pole.crossVectors(dir, _h).normalize();
      _k.copy(dir).multiplyScalar(along).addScaledVector(pole, h);
      hinge(L.leg.quaternion, _k, _h).multiply(L.i1);
      _b.copy(dir).multiplyScalar(dist).sub(_k);
      hinge(_q2, _b, _h).multiply(L.i2);
      L.shin.quaternion.copy(L.leg.quaternion).invert().multiply(_q2);
      L.shin.position.copy(L.u).multiplyScalar(stc); L.foot.position.copy(L.l).multiplyScalar(stc);
      // planted feet stay flat; pitch only comes in as the foot lifts
      _q.setFromAxisAngle(XA, P['fp' + s] * max(free, sat(P['fy' + s] / 0.04)));
      if (R.shuffle && free < 1) _q.premultiply(_q3.setFromAxisAngle(YA, P.yaw * 0.7 * (1 - free)));
      if (free > 0) _q.premultiply(_q3.identity().slerp(hips.quaternion, free));
      L.foot.quaternion.copy(_q2).invert().multiply(_q);

      // ears
      const ne = L.ears.length, ev = P.ear + P['ear' + s];
      for (let i = 0; i < ne; i++) {
        const w = i === 0 ? 0.6 : 0.4 / max(1, ne - 1) * 1.5, fl = sin(t * 2.3 + i + sg) * 0.025, calm = 1 - 0.8 * sat(P.free);
        L.ears[i].quaternion.setFromEuler(_e.set((ev * 0.5 + S.ear * calm) * w + fl, S.earY * calm * w, (sg * ev * 0.2 + fl) * w, 'YXZ'));
      }
      // cannons
      if (L.gun) {
        const g = L.gun, aim = P.aim;
        // level the barrel against body pitch and swing it toward the target
        _a.copy(L.gd); _b.set(L.gd.x * (1 - (R.converge ?? 0.8)), R.aimY ?? 0.05, 1).normalize();
        _b.applyAxisAngle(XA, -P.pitch * R.aimComp);
        _a.lerp(_b, sat(aim)).normalize();
        g.quaternion.setFromUnitVectors(L.gd, _a);
        const slide = P.ext * (R.gunExt ?? 0.04) - P.kick * (R.gunKick ?? 0.05) + S.gun * 0.01 - hk * 0.1 + (P.fire > 0 ? sin(t * 70 + sg) * 0.003 * P.fire : 0);
        g.position.copy(g.userData.rest).addScaledVector(_a, slide);
        g.scale.setScalar(1 + max(0, P.kick) * 0.04);
      }
    }

    const n = this.tail.length, tw8 = R.tailW || this.tail.map((_, i) => 1 / n);
    for (let i = 0; i < n; i++) {
      const w = tw8[i], ph = sin(t * (R.wagRate || 14) - i * 0.9) * P.twag;
      const cw = R.curlW ? R.curlW[i] : w;
      this.tail[i].quaternion.setFromEuler(_e.set((P.tpitch + S.tp[i]) * w * 1.5 + P.tcurl * cw, (P.tyaw + S.ty[i]) * w + ph * 0.2, 0, 'YXZ'));
    }
    if (n) {
      const t0 = this.tail[0];
      t0.position.copy(t0.userData.rest); t0.position.z += hide * 0.06; t0.position.y += hide * 0.05;
      t0.scale.setScalar(max(0.05, 1 - hide * 0.95));
    }

    if (n && P.tlay > 0 && this.tailHull) this.layTail(P, sy);
    else if (n && hk < 0.5) {
      // raise the tail rather than let it dig into the floor
      // (once the body lies on the floor, the floor is wherever the body rests)
      const floor = P.free > 0.5 ? min(0, P.y + this.lowest('hips') * sy) : 0;
      for (let i = 0; i < 4; i++) {
        const d = floor - (P.y + this.lowest('tail') * sy) + 0.004; if (d <= 0.004) break;
        this.tail[0].quaternion.multiply(_q.setFromAxisAngle(XA, min(0.6, d / (R.tailLen || 0.3))));
      }
    }

    // keep everything above the floor
    const lo = this.lowest();
    const wy = P.y + lo * sy;
    if (wy < 0) this.pivot.position.y -= wy;
  }
}

class Animator {
  constructor(c, spec, solver, u) {
    this.c = c; this.spec = spec; this.A = spec.anim; this.solver = solver; this.u = u;
    this.rest = { ...REST, ...expand(this.A.rest || {}) };
    this.base = { ...this.rest }; this.cur = { ...this.rest }; this.from = { ...this.rest }; this.tmp = { ...this.rest };
    this.turn = 1; this.t = Math.random() * 10; this.phase = 0; this.mv = 0; this.bt = 0; this.lg = 0;
    this.act = null; this.fid = null; this.fade = 1; this.fadeDur = 0.12;
    this.blinkT = 1 + Math.random() * 2; this.blink = -1; this.fidT = 3 + Math.random() * 4; this.lastFid = '';
    this.gazeT = 1; this.gx = 0; this.gy = 0; this.ex = 0; this.ey = 0; this.lyaw = 0; this.lpit = 0;
    this.lastEnd = { name: '', at: -9 }; this.started = false;
    const k = this.A.stiff || 1, n = solver.tail.length;
    this.sp = { ty: Array.from({ length: n }, (_, i) => new Spring((140 - i * 14) * k, 8)), tp: Array.from({ length: n }, (_, i) => new Spring((150 - i * 14) * k, 8)),
      arm: new Spring(110 * k, 8), head: new Spring(160 * k, 12), headY: new Spring(120, 10), ear: new Spring(130, 7), earY: new Spring(120, 7), gun: new Spring(260, 14) };
    this.prev = V(); this.vel = V(); this.hasPrev = false; this.prevYaw = 0;
    this.fidNames = Object.keys(this.A.fidgets || {});
  }
  play(name, opts) {
    const C = this.A.clips, clip = Object.prototype.hasOwnProperty.call(C, name) ? C[name] : null;
    if (!clip) return 0;
    opts = opts || {};
    if (this.act?.name === 'faint' && name === 'hit') return 0;
    const dur = opts.dur > 0 && Number.isFinite(+opts.dur) ? clamp(+opts.dur, 0.1, 20) : clip.dur;
    const power = clamp(Number.isFinite(opts.power) ? opts.power : 0.7, 0, 1);
    const primed = this.act?.name === 'charge' || (this.lastEnd.name === 'charge' && this.t - this.lastEnd.at < 0.6) || this.c.lunge < -0.2 || this.lg < -0.2;
    const fast = (name === 'shoot' || name === 'attack') && (opts.windup === undefined ? primed : !opts.windup);
    this.snapshot(name === 'hit' ? 0.04 : name === 'intro' ? 0.02 : fast ? 0.05 : 0.1);
    this.act = { name, clip, t: 0, dur, o: { fast, power } };
    this.fid = null; this.fidT = 4 + Math.random() * 4;
    if (name === 'intro') { this.fade = 1; this.update(0); }
    return dur;
  }
  fidget(name) { const clip = this.A.fidgets?.[name]; if (clip) { this.snapshot(0.15); this.fid = { name, clip, t: 0, dur: clip.dur, o: {} }; } }
  stop() { this.snapshot(0.2); this.act = null; this.fid = null; }
  snapshot(d) { copyPose(this.from, this.cur); this.from.spin = atan2(sin(this.from.spin), cos(this.from.spin)); this.fade = 0; this.fadeDur = d; }

  update(dt) {
    const c = this.c, A = this.A; dt = clamp(dt || 0, 0, 0.1); this.t += dt;
    const P = this.base;
    this.mv = damp(this.mv, this.act ? 0 : clamp(c.move || 0, 0, 1), 10, dt);
    this.bt = this.started ? damp(this.bt, c.battle ? 1 : 0, 5, dt) : c.battle ? 1 : 0; if (dt > 0) this.started = true;
    this.lg = damp(this.lg, clamp(c.lunge || 0, -1, 1.4), 18, dt);
    this.turn = damp(this.turn, this.act ? 0 : 1, 12, dt);
    copyPose(P, this.rest);
    const m = this.mv;
    if (m > 0.001) this.phase = (this.phase + dt * mix(A.cadence[0], A.cadence[1], m)) % (PI * 2);
    // Angle toward the battle camera, which sits on the world's +X side for both fighters.
    const sd = cos(c.obj.rotation.y) < 0 ? -1 : 1;
    A.loco(P, { t: this.t, m, b: this.bt * (1 - m), idle: 1 - m, ph: this.phase, sd, turn: this.turn, lead: sd < 0 ? 'L' : 'R', rear: sd < 0 ? 'R' : 'L' });

    this.gazeT -= dt;
    if (this.gazeT < 0) { this.gazeT = 1 + Math.random() * 2.5; const z = Math.random() < 0.4; this.gx = z ? 0 : (Math.random() - 0.5) * 1.4; this.gy = z ? 0 : (Math.random() - 0.5) * 0.9; }
    let ty = 0, tp = 0, gx = this.gx * (1 - m) * (1 - this.bt * 0.7), gy = this.gy * (1 - m);
    if (c.lookAt && Number.isFinite(c.lookAt.x)) {
      c.obj.updateWorldMatrix(true, false);
      _a.copy(c.lookAt).applyMatrix4(_m4.copy(c.obj.matrixWorld).invert()); _a.y -= this.spec.height * 0.8;
      const yaw = atan2(_a.x, _a.z), d = hyp2(_a.x, _a.z), lim = A.look ?? 0.8;
      if (abs(yaw) < 2.2 && d > 0.05) { ty = clamp(yaw, -lim, lim); tp = clamp(-atan2(_a.y, d), -0.35, 0.3); gx = clamp((yaw - ty * 0.8) * 2, -1, 1); gy = clamp(-tp * 1.5, -1, 1); }
    }
    this.lyaw = damp(this.lyaw, ty, 6, dt); this.lpit = damp(this.lpit, tp, 6, dt);
    this.ex = damp(this.ex, gx, 18, dt); this.ey = damp(this.ey, gy, 18, dt);
    P.hyaw += this.lyaw * 0.8; P.hp += this.lpit * 0.7; P.ex += this.ex; P.ey += this.ey;

    c.wobble = max(0, (c.wobble || 0) - dt * 2);
    const acting = !!this.act, l = this.lg * (acting ? 0.3 : 1);
    if (l < 0) { const a = -l; P.pitch -= 0.18 * a; P.hy -= 0.03 * a; P.hz -= 0.04 * a; P.sq += 0.06 * a; P.hp -= 0.08 * a; P.azL -= 0.5 * a; P.azR -= 0.5 * a; P.elL += 0.4 * a; P.elR += 0.4 * a; P.det += 0.6 * a; }
    else if (l > 0) { P.pitch += 0.2 * l; P.hz += 0.05 * l; P.hp -= 0.15 * l; P.sq -= 0.04 * l; P.azL -= 0.6 * l; P.azR -= 0.6 * l; P.elL += 0.4 * l; P.elR += 0.4 * l; P.det += 0.6 * l; P.open += 0.5 * min(1, l); P.round += 0.4 * min(1, l); }
    if (c.wobble > 0 && !acting) {
      const w = c.wobble; P.roll += sin(this.t * 40) * 0.1 * w; P.pitch -= 0.12 * w; P.sq += 0.05 * w;
      if (c.battle) { P.hurt = max(P.hurt, ss(0.2, 0.5, w)); P.open = 0.3 * w; P.smile = -0.5; }
      else { P.happy = ss(0.05, 0.3, w); P.open = 0.5 * w; P.elL += w * 0.6; P.elR += w * 0.6; }
    }

    if (!acting && !this.fid && m < 0.05 && !c.battle && !this.noFidget && this.fidNames.length) {
      this.fidT -= dt;
      if (this.fidT < 0) { let n; do n = this.fidNames[Math.floor(Math.random() * this.fidNames.length)]; while (n === this.lastFid && this.fidNames.length > 1); this.lastFid = n; this.fidget(n); }
    }
    if (this.fid && (m > 0.2 || c.battle)) { this.snapshot(0.2); this.fid = null; this.fidT = 3; }

    const act = this.act || this.fid;
    if (act) {
      act.t += dt; const u = min(1, act.t / act.dur);
      if (act.name === 'hit' && act.o.power < 1) {
        copyPose(this.tmp, P); act.clip.fn(this.tmp, u, act.t, act.o);
        const h = this.tmp.hurt; mixPose(P, P, this.tmp, 0.45 + 0.55 * act.o.power); P.hurt = h;
      } else act.clip.fn(P, u, act.t, act.o);
      if (u >= 1 && !act.clip.hold) { if (act === this.act) { this.lastEnd = { name: act.name, at: this.t }; this.act = null; } else { this.fid = null; this.fidT = 4 + Math.random() * 6; } }
    }
    this.fade = min(1, this.fade + dt / this.fadeDur);
    if (this.fade < 1) mixPose(this.cur, this.from, P, ss(0, 1, this.fade)); else copyPose(this.cur, P);
    const C = this.cur;

    this.blinkT -= dt;
    if (this.blinkT < 0 && this.blink < 0) { this.blink = 0; this.blinkT = Math.random() < 0.2 ? 0.3 : 2 + Math.random() * 3; }
    let bl = 0;
    if (this.blink >= 0) { this.blink += dt / 0.16; bl = min(1, sin(min(1, this.blink) * PI) * 1.3); if (this.blink >= 1) this.blink = -1; }

    this.secondary(C, dt);
    this.solver.apply(C, this.t);
    const u = this.u;
    u.uEye.value.set(clamp(C.ex, -1, 1), clamp(C.ey, -1, 1), sat(max(C.blink, bl)), sat(C.det));
    u.uExpr.value.set(sat(C.happy), sat(C.hurt), sat(C.dizzy), sat(C.shut));
    u.uMouth.value.set(clamp(C.open, 0, 1.1), C.wide, clamp(C.smile, -1, 1.2), sat(C.round));
    u.uMisc.value.set(this.t % 100, C.blush, sat(C.sur), max(0, C.glow));
    u.uX.value.set(ss(0.1, 0.6, C.hide), max(0, C.chg), max(0, C.fire), 0);
    this.after?.(C, dt);
  }

  secondary(C, dt) {
    if (dt <= 0) return;
    const o = this.c.obj, S = this.solver.sec, sp = this.sp, g = this.A.jiggle ?? 1;
    const sc = max(0.05, o.scale.x || 1), yaw = o.rotation.y;
    _b.set(o.position.x / sc, o.position.y / sc, o.position.z / sc);
    const lx = C.x + C.hx, ly = C.y + C.hy, lz = C.z + C.hz;
    _b.x += lx * cos(yaw) + lz * sin(yaw); _b.y += ly; _b.z += -lx * sin(yaw) + lz * cos(yaw);
    const Y = yaw + C.spin + C.yaw;
    if (!this.hasPrev) { this.prev.copy(_b); this.prevYaw = Y; this.hasPrev = true; }
    _a.subVectors(_b, this.prev).divideScalar(dt); this.prev.copy(_b);
    if (_a.lengthSq() > 400) _a.set(0, 0, 0);
    const vx = _a.x * cos(yaw) - _a.z * sin(yaw), vz = _a.x * sin(yaw) + _a.z * cos(yaw), vy = _a.y;
    const dyaw = clamp(atan2(sin(Y - this.prevYaw), cos(Y - this.prevYaw)) / dt, -12, 12); this.prevYaw = Y;
    const ay = clamp((vy - this.vel.y) / dt, -60, 60), az = clamp((vz - this.vel.z) / dt, -60, 60);
    this.vel.set(vx, vy, vz);
    let gy = clamp(vx * 0.12 - dyaw * 0.05, -0.5, 0.5) * g, gp = clamp(-vy * 0.1 - vz * 0.03, -0.4, 0.4) * g;
    for (let i = 0; i < sp.ty.length; i++) { S.ty[i] = sp.ty[i].step(gy, dt); S.tp[i] = sp.tp[i].step(gp, dt); gy = sp.ty[i].x; gp = sp.tp[i].x; }
    sp.arm.v -= ay * dt * 1.2 * g; S.arm = clamp(sp.arm.step(clamp(-vy * 0.15, -0.4, 0.4) * g, dt), -0.4, 0.4);
    sp.head.v += (az * 0.25 + ay * 0.15) * dt * g; S.head = clamp(sp.head.step(0, dt), -0.15, 0.15);
    S.headY = clamp(sp.headY.step(clamp(-dyaw * 0.03, -0.3, 0.3), dt), -0.3, 0.3);
    sp.ear.v += (ay * 0.8 - az * 0.8) * dt; S.ear = clamp(sp.ear.step(clamp(-vz * 0.08 + vy * 0.15, -0.4, 0.4), dt), -0.5, 0.5);
    S.earY = clamp(sp.earY.step(clamp(-dyaw * 0.05 + vx * 0.1, -0.4, 0.4), dt), -0.4, 0.4);
    sp.gun.v -= (ay + az) * dt * 2; S.gun = clamp(sp.gun.step(0, dt), -1, 1);
  }
}

/**
 * Wraps a family species as a kit creature. The kit loads the baked mesh and builds the skeleton;
 * this module supplies the material and drives the rig.
 */
export function turtle(spec) {
  spec.pal.shiny = flatShiny(spec.pal.normal, spec.pal.shiny, spec.id, 'skin');
  let ctx0 = null;
  const def = {
    id: spec.id, size: spec.size, height: spec.height, radius: spec.radius, center: spec.center, base: spec.pal.normal.skin, ownShiny: true,
    build() {}, anim: { fidgets: [] },
    attach(ctx) { ctx0 = ctx; return {}; },
  };
  const kit = creature(def);
  return {
    def, model: spec.model, preload: kit.preload,
    make(shiny) {
      const c = kit.make(shiny); if (!c) return null;
      const { B, bones, mesh, pivot } = ctx0; ctx0 = null;
      bones.forEach((b) => { b.userData.pi = bones.indexOf(b.parent); b.rotation.set(0, 0, 0); b.scale.set(1, 1, 1); b.position.copy(b.userData.rest); });
      const pal = shiny ? { ...spec.pal.normal, ...spec.pal.shiny } : spec.pal.normal;
      const old = mesh.material, mat = makeMaterial(spec, pal); mesh.material = mat; old.dispose();
      const line = pivot.children.find((o) => o !== mesh && o.isSkinnedMesh);
      if (line) line.material = makeOutline(spec, pal, spec.id + (shiny ? 's' : ''));
      mesh.boundingSphere.radius *= 1.3;
      const an = new Animator(c, spec, new Solver(spec.rig, B, bones, pivot, mesh.geometry), mat.userData.u);
      const u = mat.userData.u, col = new THREE.Color();
      const mb = B[spec.mouthBone || 'head'], mp = V(spec.mouth).sub(mb.userData.bind);
      const dispose = c.dispose;
      Object.assign(c, {
        update: (dt) => an.update(dt), play: (n, o) => an.play(n, o), stop: () => an.stop(), fidget: (n) => an.fidget(n),
        mouth(target = V()) { c.obj.updateMatrixWorld(true); return target.copy(mp).applyMatrix4(mb.matrixWorld); },
        flash(h = 0xffffff, v = 0) { const a = v > 0 ? v : 0; if (a > 0) { col.set(h); u.uFlash.value.set(col.r, col.g, col.b, a); } else u.uFlash.value.w = 0; if (line) line.visible = a <= 1.5; },
        dispose() { mat.dispose(); dispose(); },
      });
      Object.defineProperty(c, '_an', { value: an });
      Object.defineProperty(c, 'action', { get: () => (an.act ? an.act.name : null) });
      spec.setup?.(c, an, B);
      an.update(0);
      return c;
    },
  };
}

// ---------------------------------------------------------------- cannon streams
let jetGeo = null;
/**
 * Battle effects leave from the muzzle of the cannon on the camera side; both muzzles throw a short
 * pressurized plume while firing.
 */
export function cannonJets(c, an, B, { muzzle, dir, r, reach }) {
  if (!jetGeo) {
    const NU = 12, NV = 16, a = [], idx = [];
    for (let s = 0; s < 2; s++) {
      const o = s * (NU + 1) * (NV + 1);
      for (let j = 0; j <= NV; j++) for (let i = 0; i <= NU; i++) a.push(i / NU, j / NV, s);
      for (let j = 0; j < NV; j++) for (let i = 0; i < NU; i++) { const p = o + j * (NU + 1) + i; idx.push(p, p + NU + 1, p + 1, p + 1, p + NU + 1, p + NU + 2); }
    }
    jetGeo = new THREE.BufferGeometry();
    jetGeo.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(a.length), 3));
    jetGeo.setAttribute('aJ', new THREE.Float32BufferAttribute(a, 3)); jetGeo.setIndex(idx);
    jetGeo.boundingBox = new THREE.Box3(V([-0.05, 0.4, -0.05]), V([0.05, 0.5, 0.05])); jetGeo.boundingSphere = new THREE.Sphere(V([0, 0.5, 0]), 1.5);
  }
  const u = { uA: { value: [V(), V()] }, uC: { value: [V(), V()] }, uB: { value: [V(), V()] }, uJ: { value: new THREE.Vector4(0, r, 0, 0) } };
  const mat = shader({
    uniforms: u, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: `attribute vec3 aJ; uniform vec3 uA[2]; uniform vec3 uC[2]; uniform vec3 uB[2]; uniform vec4 uJ; varying vec3 vJ; varying vec3 vN; varying vec3 vV; varying vec3 vW;
void main(){
  int s = int(aJ.z+.5); vec3 A=uA[s], C=uC[s], B=uB[s]; float t=aJ.y*uJ.z;
  vec3 p=mix(mix(A,C,t),mix(C,B,t),t), T=normalize(mix(C-A,B-C,t)+1e-5);
  vec3 X=normalize(cross(T,vec3(0.,1.,0.))), Y=cross(X,T);
  float an=aJ.x*6.2831853; vec3 n=X*cos(an)+Y*sin(an);
  float w=uJ.y*(.85+.8*t)*(1.+.1*sin(t*22.-uTime*45.+an*2.))*smoothstep(0.,.3,uJ.x);
  vec4 wp=modelMatrix*vec4(p+n*w,1.); vW=wp.xyz; vN=normalize(mat3(modelMatrix)*n); vV=normalize(cameraPosition-wp.xyz); vJ=vec3(aJ.x,t,aJ.z);
  gl_Position=projectionMatrix*viewMatrix*wp;
}`,
    fragmentShader: `uniform vec4 uJ; varying vec3 vJ; varying vec3 vN; varying vec3 vV; varying vec3 vW;
void main(){
  float n=texture2D(uNoise,vec2(vJ.x+vJ.z*.3,vJ.y*.35-uTime*2.5)).r, m=texture2D(uNoise,vec2(vJ.x*2.,vJ.y*.5-uTime*3.5)).g;
  float f=abs(dot(normalize(vN),normalize(vV)));
  vec3 col=mix(vec3(.12,.45,1.),vec3(.45,.8,1.2),smoothstep(.35,.6,n));
  col=mix(col,vec3(1.2,1.35,1.5),smoothstep(.62,.72,m*.55+n*.5+(1.-f)*.25));
  float a=smoothstep(0.,.4,f)*smoothstep(0.,.25,uJ.x)*(1.-smoothstep(.4,1.,vJ.y+(n-.5)*.4));
  gl_FragColor=vec4(hdFog(col,vW),a*.92);
}`,
  });
  const mesh = new THREE.Mesh(jetGeo, mat); mesh.visible = false; mesh.frustumCulled = false; mesh.renderOrder = 10; mesh.raycast = () => {};
  B.hips.add(mesh);
  const guns = [B.gunL, B.gunR], dirs = [V(dir), V([-dir[0], dir[1], dir[2]])], d = V();
  let len0 = 0;
  const main = () => (cos(c.obj.rotation.y) < 0 ? 1 : 0);
  c.mouth = (target = V()) => {
    const i = main(); c.obj.updateMatrixWorld(true);
    return target.copy(dirs[i]).multiplyScalar(muzzle + 0.03).applyMatrix4(guns[i].matrixWorld);
  };
  an.after = (P, dt) => {
    const k = sat(P.fire); mesh.visible = k > 0.02;
    len0 = k > 0.02 ? min(1, len0 + dt * 6) : 0;
    if (!mesh.visible) return;
    u.uJ.value.set(k, r, max(0.05, len0), 0);
    guns.forEach((g, i) => {
      d.copy(dirs[i]).applyQuaternion(g.quaternion);
      const A = u.uA.value[i].copy(g.position).addScaledVector(d, muzzle);
      const L = i === main() ? reach * 0.5 : reach * 1.6; // the free cannon fires alongside the main jet
      u.uC.value[i].copy(A).addScaledVector(d, L * 0.35);
      u.uB.value[i].copy(A).addScaledVector(d, L); u.uB.value[i].x *= 0.5;
    });
  };
  const dispose = c.dispose; c.dispose = () => { mat.dispose(); dispose(); };
}
