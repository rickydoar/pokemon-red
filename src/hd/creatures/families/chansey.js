// Shared toolkit for Chansey and Tauros: hand-built surfaces baked offline by
// tools/bake/chansey.mjs, expressive faces, a rig with ground contact and small effects.
import * as THREE from 'three';
import { clamp, damp, lerp, smooth, rng } from '../../../core.js';
import { shader, QUALITY } from '../../shared.js';
import { creature } from '../kit/index.js';
import { clip as kitClip, NEUTRAL } from '../kit/clips.js';
import { Sculpt } from '../kit/sculpt.js';
import { eyeRig, mouthRig } from './pikachu.js';

export { clamp, damp, lerp, smooth, rng, eyeRig, mouthRig };

export const TAU = Math.PI * 2;
export const V = (a, y = 0, z = 0) => (a === undefined ? new THREE.Vector3() : typeof a === 'number' ? new THREE.Vector3(a, y, z) : a.isVector3 ? a.clone() : new THREE.Vector3(a[0], a[1], a[2]));
export const arr = (v) => [v.x, v.y, v.z];
export const f = (v) => (+v).toFixed(5);
export const g3 = (a) => `vec3(${f(a[0] ?? a.x)},${f(a[1] ?? a.y)},${f(a[2] ?? a.z)})`;
export const sat = (v) => clamp(v, 0, 1);
export const env = (k, a = 0.15, b = 0.85) => smooth(0, a, k) * (1 - smooth(b, 1, k));
/** Periodic pulse 0..1..0. */
export const pulse = (t, period, len, off = 0) => { const x = (((t + off) % period) + period) % period; return x < len ? Math.sin((x / len) * Math.PI) : 0; };

export function curve(pts) { const c = new THREE.CatmullRomCurve3(pts.map((p) => V(p)), false, 'centripetal'); c.arcLengthDivisions = 400; return c; }

/** Smooth (Catmull-Rom) lookup through [[t, v], ...]. */
export function profile(K) {
  return (t) => {
    if (t <= K[0][0]) return K[0][1];
    const n = K.length; if (t >= K[n - 1][0]) return K[n - 1][1];
    let i = 0; while (t > K[i + 1][0]) i++;
    const [t0, a] = K[i], [t1, b] = K[i + 1], p0 = K[Math.max(0, i - 1)], p3 = K[Math.min(n - 1, i + 2)];
    const m0 = (b - p0[1]) / (t1 - p0[0]), m1 = (p3[1] - a) / (p3[0] - t0), d = t1 - t0, u = (t - t0) / d;
    return (2 * u ** 3 - 3 * u ** 2 + 1) * a + (u ** 3 - 2 * u ** 2 + u) * d * m0 + (-2 * u ** 3 + 3 * u ** 2) * b + (u ** 3 - u ** 2) * d * m1;
  };
}
/** Round off the end of a tube: 1 before `s`, falling to 0 at t = 1. */
export const capEnd = (t, s, e = 2) => (t <= s ? 1 : Math.sqrt(Math.max(0, 1 - ((t - s) / (1 - s)) ** e)));

// ---------- surfaces ----------
function packSkin(S, w) {
  const list = (typeof w === 'string' ? [[w, 1]] : w).filter((x) => x[1] > 0.003).sort((a, b) => b[1] - a[1]).slice(0, 4);
  if (!list.length) throw new Error('vertex without skin weight');
  const tot = list.reduce((s, x) => s + x[1], 0), si = [0, 0, 0, 0], sw = [0, 0, 0, 0]; let acc = 0;
  list.forEach(([b, x], i) => {
    const k = typeof b === 'number' ? b : S.bi[b]; if (k === undefined) throw new Error('unknown bone ' + b);
    si[i] = k; sw[i] = Math.round((x / tot) * 255); acc += sw[i];
  });
  sw[0] += 255 - acc; return [si, sw];
}

/** Weights along a chain of bones at fractional segment index x. */
export function chainSkin(names, x, parent, blend = 0) {
  const n = names.length;
  if (parent && blend > 0 && x < blend) { const w = smooth(-blend, blend, x); return [[names[0], w], [parent, 1 - w]]; }
  if (n === 1) return names[0];
  const g = clamp(x - 0.5, 0, n - 1), i = Math.min(Math.floor(g), n - 2), w = g - i;
  return [[names[i], 1 - w], [names[i + 1], w]];
}

/** Bones spaced evenly along a curve. Returns { names, tip, pts }. */
export function boneChain(S, name, parent, c, n, suffix = '') {
  const pts = c.getSpacedPoints(n), names = [];
  for (let i = 0; i < n; i++) { const b = name + i + suffix; S.bone(b, i ? names[i - 1] : parent, arr(pts[i])); names.push(b); }
  return { names, tip: arr(pts[n]), pts };
}

/**
 * Collects closed surfaces. Each vertex carries part (1..15), a = four values in 0..1,
 * b = four values in -1..1, ao, line (outline width) and face.
 */
export class Geo {
  constructor(S) { Object.assign(this, { S, pos: [], nor: [], aux: [], A: [], B: [], si: [], sw: [], idx: [], mir: 1 }); }
  get n() { return this.pos.length / 3; }
  both(fn) { this.mir = 1; fn(1, 'L'); this.mir = -1; fn(-1, 'R'); this.mir = 1; }
  bone(b) { return this.mir < 0 && typeof b === 'string' ? b.replace(/L$/, 'R') : b; }
  vert(p, n, o) {
    const m = this.mir;
    this.pos.push(p.x * m, p.y, p.z); this.nor.push(n.x * m, n.y, n.z);
    this.aux.push(o.ao ?? 1, o.face ? 1 : 0, (o.part || 0) / 15.9375, o.line ?? 1);
    const a = o.a || [], b = o.b || [];
    for (let k = 0; k < 4; k++) { this.A.push(a[k] ?? 0); this.B.push(b[k] ?? 0); }
    const w = typeof o.w === 'string' ? this.bone(o.w) : o.w.map(([bn, x]) => [this.bone(bn), x]);
    const [si, sw] = packSkin(this.S, w); this.si.push(...si); this.sw.push(...sw);
    return this.n - 1;
  }
  /**
   * Grid wrapped in u. fn(u, v, i, j) -> { p, w, a, b, ao, ... }.
   * Facing follows the enclosed volume unless o.flip is given.
   * o.normal(p, n, o): may adjust normals.
   */
  grid(nu, nv, fn, o = {}) {
    const base = this.n, Q = [];
    for (let j = 0; j <= nv; j++) for (let i = 0; i < nu; i++) { const q = fn(i / nu, j / nv, i, j); q.p = V(q.p); Q.push(q); }
    const I = (i, j) => j * nu + ((i + nu) % nu), tris = [];
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = I(i, j), b = I(i + 1, j), c = I(i + 1, j + 1), d = I(i, j + 1); tris.push([a, b, c], [a, c, d]); }
    const e1 = V(), e2 = V(), e3 = V();
    let flip = !!o.flip;
    if (o.flip === undefined) {
      const c0 = V(); for (const q of Q) c0.add(q.p); c0.divideScalar(Q.length);
      let vol = 0; for (const [a, b, c] of tris) vol += e1.subVectors(Q[a].p, c0).dot(e3.crossVectors(e2.subVectors(Q[b].p, c0), V().subVectors(Q[c].p, c0)));
      flip = vol < 0;
    }
    const N = Q.map(() => V());
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
      const a = I(i, j), b = I(i + 1, j), c = I(i + 1, j + 1), d = I(i, j + 1);
      e3.crossVectors(e1.subVectors(Q[c].p, Q[a].p), e2.subVectors(Q[d].p, Q[b].p)); if (flip) e3.negate();
      N[a].add(e3); N[b].add(e3); N[c].add(e3); N[d].add(e3);
    }
    for (let j = 0; j <= nv; j++) {
      if (Q[I(0, j)].p.distanceToSquared(Q[I(nu >> 1, j)].p) > 1e-9) continue;
      const s = V(); for (let i = 0; i < nu; i++) s.add(N[I(i, j)]); for (let i = 0; i < nu; i++) N[I(i, j)].copy(s);
    }
    Q.forEach((q, k) => {
      const n = N[k]; if (n.lengthSq() < 1e-24) n.set(0, 1, 0); n.normalize();
      if (o.normal) o.normal(q.p, n, q);
      this.vert(q.p, n, q);
    });
    const rev = flip !== (this.mir < 0);
    for (const [a, b, c] of tris) rev ? this.idx.push(base + a, base + c, base + b) : this.idx.push(base + a, base + b, base + c);
    return this;
  }
  /**
   * Sweep along a curve. sec(t, ang) -> radius or [across, depth]. attr(t, ang, p, c, s) -> vertex data.
   * `up` is the direction of the depth axis at the start.
   */
  sweep(c, nu, nv, sec, attr, o = {}) {
    const at = o.spaced === false ? (t) => c.getPoint(t) : (t) => c.getPointAt(t);
    const tg = o.spaced === false ? (t) => c.getTangent(clamp(t, 0.0005, 0.9995)) : (t) => c.getTangentAt(clamp(t, 0.0005, 0.9995));
    const rows = []; let up = V(o.up || [0, 1, 0]).normalize();
    for (let j = 0; j <= nv; j++) {
      const t = j / nv, C = at(t), T = tg(t);
      const X = V().crossVectors(up, T); if (X.lengthSq() < 1e-8) X.set(1, 0, 0).cross(T); X.normalize();
      const Y = V().crossVectors(T, X); up = Y;
      rows.push({ t, C, X, Y });
    }
    return this.grid(nu, nv, (u, v, i, j) => {
      const { t, C, X, Y } = rows[j], ang = u * TAU, cs = Math.cos(ang), sn = Math.sin(ang), r = sec(t, ang, cs, sn);
      const [x, y] = typeof r === 'number' ? [cs * r, sn * r] : r;
      const p = C.clone().addScaledVector(X, x).addScaledVector(Y, y);
      return { p, t, ...attr(t, ang, p, cs, sn) };
    }, o);
  }
  /** Surface of revolution about local +Y. prof(v) -> [r, y]. */
  lathe(nu, nv, prof, attr, o = {}) {
    const M = o.m || new THREE.Matrix4();
    return this.grid(nu, nv, (u, v, i, j) => {
      const ang = u * TAU, [r, y, rz = r] = prof(v, ang, j);
      const l = V(Math.sin(ang) * r, y, Math.cos(ang) * rz), p = l.clone().applyMatrix4(M);
      return { p, ...attr(v, ang, p, l, j) };
    }, o);
  }
  /** Ellipsoid. */
  blob(c, r, attr, o = {}) {
    const m = new THREE.Matrix4().compose(V(c), o.q || new THREE.Quaternion(), V(1, 1, 1));
    return this.lathe(o.nu || 16, o.nv || 10, (v) => { const a = (v - 0.5) * Math.PI; return [Math.cos(a) * r[0], Math.sin(a) * r[1], Math.cos(a) * r[2]]; }, attr, { ...o, m });
  }
}

// ---------- fast distance queries on a sculpt (bake time) ----------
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

/** Queries over the shapes of one shell. */
export function field(S, shell = S.cur.shell) {
  const prims = S.prims.filter((P) => P.shell === shell && P.op <= 2);
  const d = (x, y, z) => { let v = 1e3; for (const P of prims) { const e = primDist(P, x, y, z); v = P.op === 0 ? smin(v, e, P.k) : P.op === 1 ? -smin(-v, e, P.k) : -smin(-v, -e, P.k); } return v; };
  const n = (p, e = 0.006) => V(d(p.x + e, p.y, p.z) - d(p.x - e, p.y, p.z), d(p.x, p.y + e, p.z) - d(p.x, p.y - e, p.z), d(p.x, p.y, p.z + e) - d(p.x, p.y, p.z - e)).normalize();
  return {
    d: (p) => d(p.x, p.y, p.z), n,
    /** March from an inside point out to the surface. */
    out(from, dir, off = 0) { const o = V(from), D = V(dir).normalize(); let t = 0; for (let i = 0; i < 300; i++) { const s = d(o.x + D.x * t, o.y + D.y * t, o.z + D.z * t); if (s > -2e-4) break; t += Math.max(-s * 0.8, 0.0008); } return o.addScaledVector(D, t + off); },
  };
}

// ---------- shading ----------
const HEAD = /* glsl */`
uniform vec4 uFx;
float gSoft = 0., gSheen = 0.;
vec3 gAdd = vec3(0.);
float fSmax(float a, float b, float k){ return -cSmin(-a,-b,k); }
float fEll3(vec3 p, vec3 r){ float k0=length(p/r), k1=length(p/(r*r)); return k0*(k0-1.)/max(k1,1e-4); }
float fCap(vec2 p, vec2 a, vec2 b, float ra, float rb){ vec2 pa=p-a, ba=b-a; float h=clamp(dot(pa,ba)/max(dot(ba,ba),1e-8),0.,1.); return length(pa-ba*h)-mix(ra,rb,h); }
float fBow(vec2 p, float w, float h, float th){
  float x = clamp(p.x/w, -1., 1.); float y = h*(1.-x*x); float sl = -2.*h*x/w;
  float d = abs(p.y-y)/sqrt(1.+sl*sl) - th*(.35+.65*sqrt(max(1.-x*x,0.)));
  return max(d, abs(p.x)-w);
}
float fChevron(vec2 p, float r, float th){
  return min(fCap(p, vec2(r*.8,r*.7), vec2(-r*.7,0.), th*.8, th*1.05), fCap(p, vec2(r*.8,-r*.7), vec2(-r*.7,0.), th*.8, th*1.05));
}
vec3 fPal(int i, float y){ return mix(uPal2[i], uPal[i], smoothstep(uMat[i].z, uMat[i].w, y)); }
`;

const SHADE = /* glsl */`{
  vec3 V_ = normalize(vViewPosition);
  #if NUM_SUN_LIGHTS > 0
    vec3 L_ = sunLights[0].direction; vec3 LC = sunLights[0].color*RECIPROCAL_PI;
  #elif NUM_DIR_LIGHTS > 0
    vec3 L_ = directionalLights[0].direction; vec3 LC = min(directionalLights[0].color*RECIPROCAL_PI, vec3(1.));
  #else
    vec3 L_ = normalize(vec3(.4,.7,.5)); vec3 LC = vec3(.5);
  #endif
  float nl = dot(normal, L_), keep = 1.-max(gEye, gIn);
  float nh = max(dot(normal, normalize(L_+V_+vec3(0.,1e-4,0.))), 0.);
  float fr = pow(1.-max(dot(normal,V_),0.), 3.);
  vec3 lit = outgoingLight - totalEmissiveRadiance - uFlash.rgb*uFlash.a;
  vec3 adj = lit*mix(1., .9+.16*smoothstep(-.7,1.,nl), keep*gSoft);
  adj += (LC*pow(nh,10.)*gSheen*.12*smoothstep(0.,.3,nl)*hdShadow + (diffuseColor.rgb*.5+.5)*fr*gSheen*.12)*keep*vAux.x;
  outgoingLight += adj - lit + gAdd;
}`;

function frame(n) {
  const N = V(n).normalize(), up = Math.abs(N.y) > 0.98 ? V(0, 0, -1) : V(0, 1, 0);
  const R = V().crossVectors(up, N).normalize();
  return { N, R, U: V().crossVectors(N, R) };
}
/** Declares vec2 `name` and float `nameD` for a planar decal. */
export function decal(name, at, n, src = 'q') {
  const F = frame(n);
  return `vec3 ${name}_ = ${src} - ${g3(at)}; vec2 ${name} = vec2(dot(${name}_, ${g3(F.R)}), dot(${name}_, ${g3(F.U)})); float ${name}D = dot(${name}_, ${g3(F.N)});`;
}

// ---------- clips ----------
/** Named aliases over spare kit channels. */
export function channels(map) {
  const pose = (o) => { const r = {}; for (const k in o) r[map[k] || k] = o[k]; return r; };
  const clip = (dur, keys, extra) => kitClip(dur, keys.map(([t, o, e]) => [t, pose(o), e]), extra);
  const gen = (dur, n, fn, extra) => {
    const keys = []; for (let i = 0; i <= n; i++) keys.push([i / n, i === n && !extra?.hold ? {} : fn(i / n), 'lin']);
    return clip(dur, keys, extra);
  };
  const full = (o) => {
    const r = { ...NEUTRAL }, p = pose(o);
    for (const k in p) { if (k in NEUTRAL) r[k] = p[k]; else if (k + 'L' in NEUTRAL) r[k + 'L'] = r[k + 'R'] = p[k]; else throw new Error('unknown channel ' + k); }
    return r;
  };
  return { clip, gen, full, get: (o, n) => o[map[n]] };
}
/** Blend two poses. */
function blend(a, b, t) { const r = {}; for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) r[k] = lerp(a[k] || 0, b[k] || 0, t); return r; }
export const scalePose = (o, k) => blend({}, o, k);

// ---------- motion ----------
export class Spring {
  constructor(k = 120, c = 10, lim = 1) { this.x = 0; this.v = 0; this.k = k; this.c = c; this.lim = lim; }
  step(target, dt) {
    const n = Math.ceil(dt / 0.01), h = dt / Math.max(n, 1);
    for (let i = 0; i < n; i++) { this.v += ((target - this.x) * this.k - this.v * this.c) * h; this.x += this.v * h; }
    if (Math.abs(this.x) > this.lim) { this.x = clamp(this.x, -this.lim, this.lim); this.v *= 0.3; }
    return this.x;
  }
}

/** World motion of the creature in model units per second, in its own frame. */
export class Motion {
  constructor() { this.prev = V(); this.vel = V(); this.speed = 0; this.yaw = 0; this.turn = 0; this.init = false; }
  update(ctx) {
    const c = ctx.c, dt = ctx.dt; if (!c || dt <= 0) return this;
    const o = c.obj, s = Math.max(o.scale.x, 1e-3);
    if (!this.init) { this.prev.copy(o.position); this.yaw = o.rotation.y; this.init = true; }
    _a.subVectors(o.position, this.prev).divideScalar(dt * s); this.prev.copy(o.position);
    if (_a.length() > 40) _a.set(0, 0, 0);
    this.vel.lerp(_a, 1 - Math.exp(-10 * dt));
    this.speed = Math.hypot(this.vel.x, this.vel.z);
    let dy = o.rotation.y - this.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); this.yaw = o.rotation.y;
    this.turn = damp(this.turn, clamp(dy / dt, -8, 8), 8, dt);
    return this;
  }
}

/** Foot cycle: fills out.z (-1..1 forward), out.y (0..1 lift) and out.s (swing progress or -1). */
export function stride(ph, duty, out) {
  const u = ((ph % 1) + 1) % 1;
  if (u < duty) { out.z = 1 - (2 * u) / duty; out.y = 0; out.s = -1; return out; }
  const s = (u - duty) / (1 - duty);
  out.z = -1 + 2 * (s * s * (3 - 2 * s)); out.y = Math.sin(s * Math.PI); out.s = s; return out;
}

const _a = V(), _b = V(), _c = V(), _d = V(), _e = V(), _X = V(), _Y = V(), _Z = V();
const _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _m = new THREE.Matrix4(), _eu = new THREE.Euler(0, 0, 0, 'YXZ');
export const euler = (out, x, y, z, order = 'YXZ') => out.setFromEuler(_eu.set(x, y, z, order));
function basis(out, dir, pole) {
  _Y.copy(dir).normalize(); _X.crossVectors(_Y, pole); if (_X.lengthSq() < 1e-8) _X.set(1, 0, 0); _X.normalize(); _Z.crossVectors(_X, _Y);
  return out.setFromRotationMatrix(_m.makeBasis(_X, _Y, _Z));
}

const DIRS = [];
for (let i = 0; i < 30; i++) { const y = 1 - (2 * (i + 0.5)) / 30, r = Math.sqrt(1 - y * y), a = i * 2.39996; DIRS.push([Math.cos(a) * r, y, Math.sin(a) * r]); }
DIRS.push([0, -1, 0], [0, 1, 0]);
function hulls(geo, bones) {
  const P = geo.attributes.position.array, SI = geo.attributes.skinIndex.array, SW = geo.attributes.skinWeight.array, n = P.length / 3, D = DIRS.length;
  const best = new Float32Array(bones.length * D).fill(-1e9), idx = new Int32Array(bones.length * D).fill(-1);
  for (let i = 0; i < n; i++) {
    if (SW[i * 4] < 110) continue;
    const o = SI[i * 4] * D, x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2];
    for (let k = 0; k < D; k++) { const d = DIRS[k], s = x * d[0] + y * d[1] + z * d[2]; if (s > best[o + k]) { best[o + k] = s; idx[o + k] = i; } }
  }
  return bones.map((b, i) => {
    const set = [...new Set(idx.subarray(i * D, i * D + D))].filter((j) => j >= 0), out = new Float32Array(set.length * 3), c = b.userData.bind;
    set.forEach((j, k) => { out[k * 3] = P[j * 3] - c.x; out[k * 3 + 1] = P[j * 3 + 1] - c.y; out[k * 3 + 2] = P[j * 3 + 2] - c.z; });
    return out;
  });
}

/** Forward kinematics in the space of the skeleton root. */
class Rig {
  constructor(ctx) {
    this.ctx = ctx; this.bones = ctx.bones; this.B = ctx.B; this.hull = ctx.mesh.geometry.userData.hull;
    this.bones.forEach((b, i) => Object.assign(b.userData, { i, wp: V(), wq: new THREE.Quaternion(), wm: new THREE.Matrix4() }));
  }
  reset() { for (const b of this.bones) { b.position.copy(b.userData.rest); b.quaternion.identity(); b.scale.set(1, 1, 1); } this.fk(this.bones[0]); }
  fk(b) {
    const u = b.userData;
    if (u.i === 0) { u.wp.copy(b.position); u.wq.copy(b.quaternion); return b; }
    const p = b.parent.userData; u.wp.copy(b.position).applyQuaternion(p.wq).add(p.wp); u.wq.multiplyQuaternions(p.wq, b.quaternion); return b;
  }
  fkAll(from = 1) { for (let i = from; i < this.bones.length; i++) this.fk(this.bones[i]); }
  rot(b, x, y, z) { euler(b.quaternion, x, y, z); return this.fk(b); }
  setQ(b, q) { b.quaternion.copy(_q.copy(b.parent.userData.wq).invert()).multiply(q); return this.fk(b); }
  /** Place b at a root-space point. */
  setP(b, p) { const u = b.parent.userData; b.position.copy(p).sub(u.wp).applyQuaternion(_q.copy(u.wq).invert()); return this.fk(b); }
  /** Where a bind-space point carried by b is now. */
  at(b, p, out) { return out.copy(p).sub(b.userData.bind).applyQuaternion(b.userData.wq).add(b.userData.wp); }
  low(b) {
    const u = b.userData, H = this.hull[u.i]; if (!H.length) return 1e9;
    const e = _m.makeRotationFromQuaternion(u.wq).elements; let lo = 1e9;
    for (let i = 0; i < H.length; i += 3) { const y = e[1] * H[i] + e[5] * H[i + 1] + e[9] * H[i + 2]; if (y < lo) lo = y; }
    return lo + u.wp.y;
  }
  lowest(list) { let lo = 1e9; for (const b of list) lo = Math.min(lo, this.low(b)); return lo; }
  /** Lowest point of the whole posed body under the pivot, honoring scale. */
  floor() {
    const pv = this.ctx.pivot; pv.updateMatrix(); let lo = 1e9;
    for (let i = 0; i < this.bones.length; i++) {
      const b = this.bones[i], m = b.userData.wm; b.updateMatrix();
      m.multiplyMatrices(i ? b.parent.userData.wm : pv.matrix, b.matrix);
      const H = this.hull[i], e = m.elements;
      for (let k = 0; k < H.length; k += 3) { const y = e[1] * H[k] + e[5] * H[k + 1] + e[9] * H[k + 2] + e[13]; if (y < lo) lo = y; }
    }
    return lo;
  }
}

/** Two-bone IK. */
export class Limb {
  constructor(rig, up, lo, end, pole) {
    this.rig = rig; this.up = rig.B[up]; this.lo = rig.B[lo]; this.end = end.isBone ? end : rig.B[end];
    const h = this.up.userData.bind, k = this.lo.userData.bind, a = this.end.isBone ? this.end.userData.bind : this.end;
    this.rest = a.clone(); this.l1 = h.distanceTo(k); this.l2 = k.distanceTo(a); this.pole = V(pole).normalize();
    this.i1 = basis(new THREE.Quaternion(), V().subVectors(k, h), this.pole).invert();
    this.i2 = basis(new THREE.Quaternion(), V().subVectors(a, k), this.pole).invert();
    this.t = V(); this.q = new THREE.Quaternion(); this.pl = V(); this.Q = new THREE.Quaternion(); this.min = 0.3;
  }
  solve(poleQ, stretch = 1) {
    const { rig, up, lo, end, Q } = this, l1 = this.l1 * stretch, l2 = this.l2 * stretch;
    lo.position.copy(lo.userData.rest).multiplyScalar(stretch);
    if (end.isBone) end.position.copy(end.userData.rest).multiplyScalar(stretch);
    rig.fk(up); const H = up.userData.wp;
    this.pl.copy(this.pole); if (poleQ) this.pl.applyQuaternion(poleQ);
    const D = _a.subVectors(this.t, H); let d = Math.max(D.length(), 1e-5); D.divideScalar(d);
    d = clamp(d, Math.max(Math.abs(l1 - l2) + 0.01, (l1 + l2) * this.min), (l1 + l2) * 0.995);
    const al = (l1 * l1 - l2 * l2 + d * d) / (2 * d), hg = Math.sqrt(Math.max(0, l1 * l1 - al * al));
    const P = _b.copy(this.pl).addScaledVector(D, -this.pl.dot(D)).normalize();
    const K = _c.copy(H).addScaledVector(D, al).addScaledVector(P, hg), E = _d.copy(H).addScaledVector(D, d);
    rig.setQ(up, basis(Q, _e.subVectors(K, H), this.pl).multiply(this.i1));
    rig.setQ(lo, basis(Q, _e.subVectors(E, K), this.pl).multiply(this.i2));
    if (end.isBone) rig.setQ(end, this.q);
  }
}

/** A chain posed by aiming each segment through model-space points. */
export class Chain {
  constructor(rig, { names, tip }) {
    this.rig = rig; this.b = names.map((n) => rig.B[n]); this.n = this.b.length;
    this.bind = [...this.b.map((b) => b.userData.bind.clone()), V(tip)];
    this.dir = []; this.len = [];
    for (let i = 0; i < this.n; i++) { const d = V().subVectors(this.bind[i + 1], this.bind[i]); this.len.push(d.length()); this.dir.push(d.normalize()); }
    this.p = this.bind.map((v) => v.clone()); this.q = new THREE.Quaternion();
  }
  start() { const r = this.b[0]; this.rig.fk(r); this.p[0].copy(r.userData.wp); return this.p[0]; }
  apply() {
    const { rig, b } = this; this.q.copy(b[0].parent.userData.wq);
    for (let i = 0; i < this.n; i++) {
      _a.copy(this.dir[i]).applyQuaternion(this.q); _b.subVectors(this.p[i + 1], this.p[i]).normalize();
      this.q.premultiply(_q2.setFromUnitVectors(_a, _b));
      rig.setQ(b[i], this.q);
    }
  }
}

/** Rotate the pivot about a centre height. */
export function place(pivot, cy, x, y, z, tilt, spin, roll, sq = 0) {
  pivot.scale.set(1 + sq * 0.5, 1 - sq, 1 + sq * 0.5);
  pivot.rotation.set(tilt, spin, roll);
  _a.set(0, cy, 0).multiply(pivot.scale).applyEuler(pivot.rotation);
  pivot.position.set(x - _a.x, y + cy * pivot.scale.y - _a.y, z - _a.z);
}

// ---------- effects: camera-facing cards in one draw ----------
const FX_VS = /* glsl */`
attribute vec2 aCorner; attribute vec4 aSeed;
uniform vec4 uF; // time, amount, size, spread
uniform vec3 uAt; uniform float uKind;
varying vec2 vQ; varying float vL; varying vec4 vS; varying vec3 vW;
void main(){
  float S = length(modelMatrix[0].xyz), t = uF.x, amt = uF.y;
  vec3 c = uAt; float sz = uF.z, life, rot = 0.;
  vec3 rt = normalize((inverse(modelMatrix)*vec4(viewMatrix[0].x, viewMatrix[1].x, viewMatrix[2].x, 0.)).xyz*vec3(1.,0.,1.)+vec3(1e-4,0.,0.));
  float sd = aSeed.z < .5 ? -1. : 1.;
  if (uKind < .5) { // rising hearts and glints beside the body
    float ph = t*(.6+aSeed.x*.4)+aSeed.y; life = fract(ph); float cyc = floor(ph);
    float h1 = hdHash(vec2(cyc, aSeed.x*31.));
    c += rt*sd*(uF.w*(.8+.45*h1) + sin(life*7.+aSeed.y*9.)*.04) + vec3(0., life*.55 + (aSeed.x-.5)*.25, 0.);
    rot = sin(life*5.+aSeed.z*6.)*.3;
    sz *= (.7+.6*aSeed.x)*smoothstep(0.,.15,life)*(1.-smoothstep(.7,1.,life));
    sz *= smoothstep(aSeed.w*.8, aSeed.w*.8+.2, amt);
    vS = vec4(aSeed.xyz, hdHash(vec2(cyc, aSeed.w*13.)));
  } else if (uKind < 1.5) { // snorts of breath from both nostrils
    float ph = t*(1.5+aSeed.x*.6)+aSeed.y*.5; life = fract(ph);
    vec3 d = normalize(vec3(sd*(.55+.5*aSeed.x), -.75+.4*aSeed.w, 1.));
    c += vec3(sd*.035, 0., 0.) + d*(1.-(1.-life)*(1.-life))*uF.w*(.7+.5*aSeed.x) + vec3(0., life*life*.06, 0.);
    sz *= (.45+1.1*life)*(.7+.6*aSeed.w)*smoothstep(0.,.1,life)*amt;
    rot = aSeed.x*6.28; vS = aSeed;
  } else { // dust kicked back from the ground
    float ph = t*(1.6+aSeed.x*.8)+aSeed.y; life = fract(ph);
    c += vec3((aSeed.z-.5)*.5*life + (aSeed.w-.5)*.08, .03+life*.12*(.5+aSeed.x), -life*uF.w*(.6+.6*aSeed.w));
    sz *= (.5+1.2*life)*(.7+.6*aSeed.x)*smoothstep(0.,.12,life)*amt;
    rot = aSeed.y*6.28; vS = aSeed;
  }
  vec4 w = modelMatrix*vec4(c,1.); vW = w.xyz;
  vec4 mv = viewMatrix*w;
  float cs = cos(rot), sn = sin(rot); vec2 k = aCorner;
  mv.xy += vec2(k.x*cs-k.y*sn, k.x*sn+k.y*cs)*sz*S;
  mv.z += .05*S;
  vQ = k; vL = life;
  gl_Position = projectionMatrix*mv;
}`;
const FX_FS = /* glsl */`
uniform float uKind, uFade; uniform vec3 uC0, uC1;
varying vec2 vQ; varying float vL; varying vec4 vS; varying vec3 vW;
float heart(vec2 p){ p.x = abs(p.x); p.y += .55; p *= 1.15;
  if (p.y+p.x > 1.) return (length(p-vec2(.25,.75))-.3536)/1.15;
  return sqrt(min(dot(p-vec2(0.,1.),p-vec2(0.,1.)), dot(p-.5*max(p.x+p.y,0.), p-.5*max(p.x+p.y,0.))))*sign(p.x-p.y)/1.15; }
void main(){
  vec2 p = vQ;
  if (uKind < .5) {
    if (vS.w < .55) {
      float d = heart(p*1.25), aa = fwidth(d)+.01;
      float fill = 1.-smoothstep(-aa,aa,d), edge = 1.-smoothstep(-aa,aa,d-.1);
      vec3 c = mix(vec3(1.1), mix(uC0, uC1, vS.x*.6), fill);
      c = mix(c, vec3(1.2), (1.-smoothstep(.08,.14,length(p-vec2(-.3,.25))))*.8);
      float a = edge*uFade; gl_FragColor = vec4(hdFog(c,vW)*a, a);
    } else {
      vec2 q = abs(p); float d = sqrt(q.x)+sqrt(q.y), tw = .65+.35*sin(vL*25.+vS.x*20.);
      float s = (1.-smoothstep(.7,1.,d))*tw + exp(-length(p)*5.)*.5*(1.-smoothstep(.6,1.,length(p)));
      gl_FragColor = vec4(mix(uC0,uC1,.6)*s*1.8*uFade, 0.);
    }
  } else {
    float d = min(min(length(p-vec2(-.25,-.1))-.5, length(p-vec2(.28,-.05))-.45), length(p-vec2(0.,.25))-.45);
    float a = (1.-smoothstep(-.25,.12,d))*(1.-smoothstep(.35,1.,vL))*.7*uFade;
    vec3 c = mix(uC1, uC0, smoothstep(-.6,.5,p.y));
    gl_FragColor = vec4(hdFog(c,vW)*a, a);
  }
}`;

/** kind: 'hearts' | 'snort' | 'dust'. */
export function makeFx(kind, parent, at, { n = 12, size = 0.06, spread = 0.5, c0 = [1, 0.3, 0.5], c1 = [1, 0.8, 0.6], seed = 7 } = {}) {
  n = Math.max(4, Math.round(n * QUALITY.k));
  const R = rng(seed), corner = [], sd = [], idx = [];
  for (let i = 0; i < n; i++) {
    const s = [R(), (i + R() * 0.5) / n, i % 2 ? 0.25 : 0.75, (i * 0.618 + 0.1) % 1];
    for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { corner.push(x, y); sd.push(...s); }
    idx.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3);
  }
  const g = new THREE.BufferGeometry();
  // Zeroed positions keep the cards out of measurements and invisible under other materials.
  g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(n * 12), 3));
  g.setAttribute('aCorner', new THREE.Float32BufferAttribute(corner, 2));
  g.setAttribute('aSeed', new THREE.Float32BufferAttribute(sd, 4));
  g.setIndex(idx); g.boundingBox = new THREE.Box3(V(), V()); g.boundingSphere = new THREE.Sphere(V(), 0.01);
  const u = { uF: { value: new THREE.Vector4(0, 0, size, spread) }, uAt: { value: V(at) }, uKind: { value: { hearts: 0, snort: 1, dust: 2 }[kind] }, uC0: { value: new THREE.Color().setRGB(...c0) }, uC1: { value: new THREE.Color().setRGB(...c1) }, uFade: { value: 1 } };
  const mat = shader({ uniforms: u, vertexShader: FX_VS, fragmentShader: FX_FS, transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor });
  const mesh = new THREE.Mesh(g, mat); mesh.frustumCulled = false; mesh.raycast = () => {}; mesh.renderOrder = 8; mesh.visible = false;
  parent.add(mesh);
  let amt = 0;
  return {
    mesh, at: u.uAt.value,
    set(t, target, dt) { amt = dt > 0 ? damp(amt, target, target > amt ? 12 : 6, dt) : amt; u.uF.value.x = t; u.uF.value.y = amt; mesh.visible = amt > 0.03; },
    flash(col, v) { u.uFade.value = v > 1 ? 0 : 1; },
    dispose() { g.dispose(); mat.dispose(); },
  };
}

// ---------- assembly ----------
/**
 * def adds to the kit's fields:
 *  build(S, def): skeleton and sculpt shapes, plus def.glsl / def.glslFace
 *  mesh(G, S, body): hand-built surfaces (bake time only)
 *  skin(body, S): edits the sculpted surface (bake time only)
 *  rig(r, ctx): returns { pose(ctx, o), fx }
 *  shinyLook: { line, outline, ao, shade }
 * In GLSL: part (0 = sculpted), dA (0..1), dB (-1..1), uFx.
 */
export function mon(def) {
  def.glslHead = HEAD + (def.glslHead || '');
  const build = def.build;
  def.build = (S) => {
    build(S, def);
    def.glsl = `float part = floor(vAux.z*15.9375+.5); vec4 dA = vP0, dB = vP1*2.-1.;
      col = fPal(0, p.y); gSpec = 0.; gGlow = 0.;
      ${def.glsl || ''}`;
    S.eyes({ at: [0, -50, 0], n: [0, 0, 1], depth: 0.01, ...(def.eyes || {}) });
  };
  // The kit's own gait is silenced; rigs drive locomotion themselves.
  def.anim = { plan: 'serpent', fall: 'custom', ...def.anim, pose: (ctx) => { ctx.rig.reset(); ctx.drive.pose(ctx, ctx.o); } };
  def.attach = (ctx) => {
    const geo = ctx.mesh.geometry;
    geo.userData.hull ||= hulls(geo, ctx.bones);
    ctx.mesh.boundingSphere.radius = geo.boundingSphere.radius * 1.9;
    ctx.u.uFx = { value: new THREE.Vector4() };
    const look = ctx.shiny && def.shinyLook;
    if (look?.line !== undefined) ctx.u.uLine.value.set(look.line);
    if (look?.ao !== undefined) ctx.u.uAO.value.set(look.ao);
    if (look?.shade !== undefined) ctx.u.uHdShade.value.set(look.shade);
    const mat = ctx.mesh.material, prev = mat.onBeforeCompile, key = mat.customProgramCacheKey();
    mat.customProgramCacheKey = () => 'chanseyfam-' + key;
    mat.onBeforeCompile = (s) => {
      prev(s);
      s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', `${SHADE}\n#include <opaque_fragment>`);
    };
    const line = ctx.pivot.children.find((c) => c.isSkinnedMesh && c !== ctx.mesh);
    if (line && !line.material.userData.fam) {
      const lm = line.material, lp = lm.onBeforeCompile; lm.userData.fam = true;
      if (look?.outline !== undefined) lm.color.set(look.outline);
      lm.customProgramCacheKey = () => 'chanseyfam-outline';
      lm.onBeforeCompile = (s) => {
        lp(s);
        s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aAux;').replace('mvPosition.xyz +=', 'wpx *= aAux.w; mvPosition.xyz +=');
      };
    }
    ctx.rig = new Rig(ctx);
    const drive = (ctx.drive = def.rig(ctx.rig, ctx)), fx = drive.fx || [];
    return {
      update(dt, c) {
        const lo = ctx.rig.floor(), sink = 0.003, rest = smooth(0.3, 0.95, c.o.down);
        if (lo < -sink) c.pivot.position.y += -sink - lo;
        else if (rest > 0) c.pivot.position.y -= Math.max(0, lo + sink - Math.max(0, c.o.y)) * rest;
      },
      flash: (col, v) => fx.forEach((x) => x.flash(col, v)),
      dispose: () => fx.forEach((x) => x.dispose()),
    };
  };
  const m = creature(def);
  // Hidden from tools/bake/kit.mjs, which would overwrite the asset with a bare sculpt.
  m.skeleton = () => { const S = new Sculpt(def); build(S, { ...def }); return S; };
  delete m.sculpt;
  return m;
}
