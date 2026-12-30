// Shared helpers for Tentacool, Tentacruel and Kingler: parametric surfaces merged into the
// baked kit mesh, glossy shading, cartoon eyes, floor-aware chains and the jellyfish rig.
import * as THREE from 'three';
import { creature, clip } from '../kit/index.js';
import { NEUTRAL } from '../kit/clips.js';
import { clamp, lerp, smooth, damp } from '../../../core.js';

export { clamp, lerp, smooth, damp, clip };
export const TAU = Math.PI * 2;
export const V = (x = 0, y = 0, z = 0) => (Array.isArray(x) ? new THREE.Vector3(x[0], x[1], x[2]) : x.isVector3 ? x.clone() : new THREE.Vector3(x, y, z));
export const f = (v) => (v < 0 ? `(${(+v).toFixed(5)})` : (+v).toFixed(5));
export const v2 = (a, b) => `vec2(${f(a)},${f(b)})`;
export const v3 = (a) => { const v = V(a); return `vec3(${f(v.x)},${f(v.y)},${f(v.z)})`; };
export const gauss = (x, w) => Math.exp(-(x / w) * (x / w));
export const spline = (pts, closed = false) => new THREE.CatmullRomCurve3(pts.map((p) => V(p)), closed, 'centripetal');

/** Smooth curve through [[x, y], ...] sorted by x. */
export function curve(K) {
  const n = K.length, m = K.map((_, i) => (i === 0 || i === n - 1 ? 0 : (K[i + 1][1] - K[i - 1][1]) / (K[i + 1][0] - K[i - 1][0])));
  return (x) => {
    if (x <= K[0][0]) return K[0][1];
    if (x >= K[n - 1][0]) return K[n - 1][1];
    let i = 0; while (x > K[i + 1][0]) i++;
    const [x0, a] = K[i], [x1, b] = K[i + 1], h = x1 - x0, t = (x - x0) / h, t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * a + (t3 - 2 * t2 + t) * h * m[i] + (-2 * t3 + 3 * t2) * b + (t3 - t2) * h * m[i + 1];
  };
}
/** Piecewise linear lookup, for crisp points and teeth. */
export const ramp = (K) => (x) => {
  if (x <= K[0][0]) return K[0][1];
  for (let i = 0; i < K.length - 1; i++) if (x <= K[i + 1][0]) return lerp(K[i][1], K[i + 1][1], (x - K[i][0]) / (K[i + 1][0] - K[i][0]));
  return K[K.length - 1][1];
};

// ---------------------------------------------------------------- surfaces
/**
 * Collects parametric surfaces. Each vertex: { p, w, ao, ln, part, d }.
 * `part` (1..7) lands in vAux.z and `d` (up to 8 values in 0..1) in vP0/vP1.
 */
export class Mesh {
  constructor(S) { this.S = S; this.pos = []; this.nor = []; this.aux = []; this.dat = []; this.si = []; this.sw = []; this.idx = []; }
  get n() { return this.pos.length / 3; }
  push(r, o) {
    const p = r.p, u8 = (v) => Math.round(clamp(v, 0, 1) * 255);
    this.pos.push(p.x ?? p[0], p.y ?? p[1], p.z ?? p[2]); this.nor.push(0, 1, 0);
    this.aux.push(u8(r.ao ?? o.ao ?? 1), 0, u8((r.part ?? o.part ?? 1) / 7), u8(r.ln ?? o.ln ?? 1));
    const d = r.d || o.d || []; for (let k = 0; k < 8; k++) this.dat.push(u8(d[k] ?? 0));
    let w = r.w ?? o.w ?? 'hips'; if (typeof w === 'string') w = [[w, 1]];
    w = w.filter((e) => e[1] > 0.004).sort((a, b) => b[1] - a[1]).slice(0, 4);
    const tot = w.reduce((s, e) => s + e[1], 0); let acc = 0;
    for (let k = 0; k < 4; k++) { const e = w[k], q = e ? Math.round((e[1] / tot) * 255) : 0; this.si.push(e ? this.S.idx(e[0]) : 0); this.sw.push(q); acc += q; }
    this.sw[this.sw.length - 4] += 255 - acc;
  }
  /** Grid surface facing cross(du, dv), or the other way with o.flip. o.wrap closes u. */
  grid(nu, nv, fn, o = {}) {
    const base = this.n, t0 = this.idx.length, cu = o.wrap ? nu : nu + 1;
    for (let j = 0; j <= nv; j++) for (let i = 0; i < cu; i++) this.push(fn(i / nu, j / nv, i, j), o);
    const id = (i, j) => base + j * cu + (o.wrap ? i % nu : i);
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
      const a = id(i, j), b = id(i + 1, j), c = id(i + 1, j + 1), d = id(i, j + 1);
      if (o.flip) this.idx.push(a, c, b, a, d, c); else this.idx.push(a, b, c, a, c, d);
    }
    this.normals(base, t0);
    return this;
  }
  normals(base, t0) {
    const n = this.n - base, acc = new Float64Array(n * 3), P = this.pos, I = this.idx;
    for (let t = t0; t < I.length; t += 3) {
      const a = I[t] * 3, b = I[t + 1] * 3, c = I[t + 2] * 3;
      const ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2];
      const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      for (const k of [a, b, c]) { const m = k - base * 3; acc[m] += nx; acc[m + 1] += ny; acc[m + 2] += nz; }
    }
    const weld = new Map();
    for (let i = 0; i < n; i++) {
      const k = (base + i) * 3, key = `${Math.round(P[k] * 2e4)},${Math.round(P[k + 1] * 2e4)},${Math.round(P[k + 2] * 2e4)}`;
      const g = weld.get(key); if (g) g.push(i); else weld.set(key, [i]);
    }
    for (const g of weld.values()) {
      let x = 0, y = 0, z = 0; for (const i of g) { x += acc[i * 3]; y += acc[i * 3 + 1]; z += acc[i * 3 + 2]; }
      const l = Math.hypot(x, y, z) || 1;
      for (const i of g) { const k = (base + i) * 3; this.nor[k] = x / l; this.nor[k + 1] = y / l; this.nor[k + 2] = z / l; }
    }
  }
  /** Ellipsoid, or any closed blob when o.shape(dir) returns a point. */
  blob(c, r, o = {}) {
    const C = V(c || 0), q = o.q || new THREE.Quaternion();
    return this.grid(o.nu || 24, o.nv || 16, (u, v) => {
      const a = u * TAU, b = (v - 0.5) * Math.PI, d = V(Math.sin(a) * Math.cos(b), Math.sin(b), Math.cos(a) * Math.cos(b));
      const p = o.shape ? o.shape(d) : V(d.x * r[0], d.y * r[1], d.z * r[2]).applyQuaternion(q).add(C);
      return { p, ...(o.at ? o.at(d, p) : null) };
    }, { wrap: true, ...o });
  }
  /**
   * Closed tube along a curve. o.w(t) half width, o.h(t) half thickness, o.up initial normal.
   * o.sec(cu, sv, t) reshapes the section; o.along(v) redistributes rings; o.at(t, cu, sv, p) adds data.
   */
  tube(c, o = {}) {
    if (Array.isArray(c)) c = spline(c);
    const nv = o.nv || 16, nu = o.nu || 10, rows = [];
    let up = V(o.up || [0, 1, 0]).normalize();
    for (let j = 0; j <= nv; j++) {
      const t = o.along ? o.along(j / nv) : j / nv, C = c.getPointAt(t), T = c.getTangentAt(clamp(t, 1e-4, 0.9999));
      const S = V().crossVectors(up, T); if (S.lengthSq() < 1e-8) S.set(1, 0, 0).cross(T); S.normalize();
      const N = V().crossVectors(T, S); up = N.clone();
      if (o.twist) { const a = o.twist(t); S.applyAxisAngle(T, a); N.applyAxisAngle(T, a); }
      rows.push({ t, C, S, N, w: o.w(t), h: (o.h || o.w)(t) });
    }
    return this.grid(nu, nv, (u, v, i, j) => {
      const R = rows[j], a = u * TAU, cu = Math.cos(a), sv = Math.sin(a);
      const [x, y] = o.sec ? o.sec(cu, sv, R.t) : [cu, sv];
      const p = R.C.clone().addScaledVector(R.S, x * R.w).addScaledVector(R.N, y * R.h);
      return { p, ...(o.at ? o.at(R.t, cu, sv, p) : null) };
    }, { wrap: true, ...o, w: o.bone });
  }
  /** Run fn for the +X side and add a mirrored copy with L bones renamed to R. */
  both(fn) {
    const from = this.n, t0 = this.idx.length; fn();
    const end = this.n, te = this.idx.length, off = end - from;
    for (let i = from; i < end; i++) {
      this.pos.push(-this.pos[i * 3], this.pos[i * 3 + 1], this.pos[i * 3 + 2]); this.nor.push(-this.nor[i * 3], this.nor[i * 3 + 1], this.nor[i * 3 + 2]);
      for (let k = 0; k < 4; k++) { this.aux.push(this.aux[i * 4 + k]); const b = this.si[i * 4 + k]; this.si.push(this.S.bi[this.S.bones[b].name.replace(/L$/, 'R')] ?? b); this.sw.push(this.sw[i * 4 + k]); }
      for (let k = 0; k < 8; k++) this.dat.push(this.dat[i * 8 + k]);
    }
    for (let t = t0; t < te; t += 3) this.idx.push(this.idx[t] + off, this.idx[t + 2] + off, this.idx[t + 1] + off);
    return this;
  }
  /** Merge into the kit geometry. Baked vertices keep part 0. */
  install(g, replace) {
    const n0 = replace ? 0 : g.attributes.position.count, n = n0 + this.n;
    const cat = (name, T, size, norm) => { const out = new T(n * size); if (n0) out.set(g.attributes[name].array.subarray(0, n0 * size)); g.setAttribute(name, new THREE.BufferAttribute(out, size, norm)); return out; };
    cat('position', Float32Array, 3).set(this.pos, n0 * 3); cat('normal', Float32Array, 3).set(this.nor, n0 * 3);
    const aux = cat('aAux', Uint8Array, 4, true); for (let i = 0; i < n0; i++) aux[i * 4 + 3] = 255; aux.set(this.aux, n0 * 4);
    cat('skinIndex', Uint8Array, 4).set(this.si, n0 * 4); cat('skinWeight', Uint8Array, 4, true).set(this.sw, n0 * 4);
    const p0 = cat('aP0', Uint8Array, 4, true), p1 = cat('aP1', Uint8Array, 4, true);
    for (let i = 0; i < this.n; i++) for (let k = 0; k < 4; k++) { p0[(n0 + i) * 4 + k] = this.dat[i * 8 + k]; p1[(n0 + i) * 4 + k] = this.dat[i * 8 + 4 + k]; }
    const i0 = replace ? 0 : g.index.count, I = new Uint16Array(i0 + this.idx.length);
    if (i0) I.set(g.index.array);
    for (let i = 0; i < this.idx.length; i++) I[i0 + i] = this.idx[i] + n0;
    g.setIndex(new THREE.BufferAttribute(I, 1)); g.computeBoundingBox(); g.computeBoundingSphere();
  }
}

/** Smooth weights along a chain; joints[i] is where bones[i + 1] takes over. */
export function chainW(bones, joints, t, soft = 0.08) {
  const w = []; let rest = 1;
  for (let i = 0; i < joints.length; i++) { const k = smooth(joints[i] - soft, joints[i] + soft, t); w.push([bones[i], rest * (1 - k)]); rest *= k; }
  w.push([bones[bones.length - 1], rest]);
  return w;
}

/** Frame on a surface: N outward, X to the viewer's right, Y up. */
export function frame(p, n, up = [0, 1, 0]) {
  const N = V(n).normalize(), X = V().crossVectors(V(up), N).normalize();
  return { p: V(p), n: N, x: X, y: V().crossVectors(N, X) };
}
export const frameG = (name, F) => `const vec3 ${name}P=${v3(F.p)}, ${name}N=${v3(F.n)}, ${name}X=${v3(F.x)}, ${name}Y=${v3(F.y)};\n`;

// ---------------------------------------------------------------- shading
const HEAD = /* glsl */`
uniform vec4 uFx; // x gem or shell charge, y dim, z sheen, w sheen phase
float gGloss = 0., gGlossP = 36., gSheen = 0., gFlat = 0.;
vec3 gEmit = vec3(0.);
float tPx;
float tAA(float d){ return 1.-smoothstep(-tPx, tPx, d); }
float tFill(float d){ float w = clamp(fwidth(d), 1e-5, .02)*.8; return 1.-smoothstep(-w, w, d); }
float tSmax(float a, float b, float k){ return -cSmin(-a, -b, k); }
float tG(float x, float w){ x /= w; return exp(-x*x); }
int tPart(){ return int(vAux.z*7.+.5); }

// Cartoon eye in unit space: e spans -1..1 with x outward. Returns coverage; ec is the eye color.
// lid: resting upper lid height. slant: how far the lid drops toward the nose.
// cut: lower lid height. pup: pupil offset. pr: pupil radii.
float tEye(vec2 e, float lid, float slant, float cut, vec2 pup, vec2 pr, float grow, out vec3 ec, float side){
  float blink = uEye.x, angry = uEye.y, happy = uEye.z, hurt = uEye.w, wide = uEye2.z;
  e /= 1.+.1*wide;
  float ux = clamp(e.x, -1.2, 1.2), bow = max(1.-ux*ux, 0.);
  float alt = step(.5, max(happy, hurt));
  float cy = mix(cut, lid, .4);
  float top = mix(lid + slant*ux - .12*ux*ux, 1.3, wide*.7) - angry*(.42-.4*ux);
  float bot = cut + angry*.15;
  top = mix(top, cy-bow*.12, blink); bot = mix(bot, cy-bow*.12, blink);
  float shape = length(e)-1.;
  float ap = max(shape, max(e.y-top, bot-e.y)) - grow;
  float w = clamp(fwidth(length(e)), .01, .2);
  float open = (1.-smoothstep(-w, w, ap))*(1.-alt)*step(blink, .88);
  ec = mix(uWhite, uWhite*vec3(.7,.72,.86), smoothstep(-.45, 0., e.y-top)*.55);
  vec2 pp = e - pup - vec2(uEye2.x*side*.22, uEye2.y*.12);
  float pd = length(pp/(pr*(1.-.25*wide)*(1.-.15*angry)))-1.;
  float pw = clamp(fwidth(pd), .02, .6);
  ec = mix(ec, vec3(.01,.01,.02), 1.-smoothstep(-pw, pw, pd));
  vec2 c = e - vec2(0., cy);
  float shut = max(abs(c.y+bow*.12)-.11*(.45+.55*bow), abs(c.x)-.85);
  vec2 h = c - vec2(0., -.42);
  float arc = max(abs(length(h)-.72)-.15, -h.y+.22);
  float chev = min(cSeg(c, vec2(.6,.5), vec2(-.55,0.)), cSeg(c, vec2(.6,-.5), vec2(-.55,0.)))-.14;
  float sd = (alt > .5 ? (hurt > .5 ? chev : arc) : shut) - grow;
  float stroke = (1.-smoothstep(-w, w, sd))*max(alt, step(.88, blink));
  ec = mix(uWhite, ec, open);
  return max(open, stroke);
}
`;
const OUTC = /* glsl */`
{
  vec3 tV = normalize(vViewPosition), tN = normal;
  #if NUM_SUN_LIGHTS > 0
  vec3 tL = sunLights[0].direction; vec3 tC = sunLights[0].color*RECIPROCAL_PI;
  #elif NUM_DIR_LIGHTS > 0
  vec3 tL = directionalLights[0].direction; vec3 tC = min(directionalLights[0].color*RECIPROCAL_PI, vec3(1.));
  #else
  vec3 tL = normalize(vec3(.4,.7,.5)); vec3 tC = vec3(.5);
  #endif
  float nl = dot(tN, tL), keep = (1.-gEye)*(1.-gIn), ao = smoothstep(.1, .95, vAux.x);
  float nh = max(dot(tN, normalize(tL+tV+vec3(0.,1e-4,0.))), 0.), sp = pow(nh, gGlossP);
  float spec = (smoothstep(.45, .7, sp)*.65 + sp*.35)*gGloss + pow(nh, 6.)*gSheen*.07;
  float fr = pow(1.-max(dot(tN, tV), 0.), 3.);
  outgoingLight = mix(outgoingLight, diffuseColor.rgb, gFlat);
  outgoingLight += (tC*spec*smoothstep(0., .3, nl)*hdShadow + vec3(.8,.9,1.)*fr*gSheen*.14)*keep*ao;
}
`;
const lines = new Map();
function lineMat(def, shiny) {
  const key = def.id + (shiny ? 's' : ''); if (lines.has(key)) return lines.get(key);
  const L = (shiny && def.shinyLines) || def.lines;
  const m = new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.BackSide });
  const u = { uLn: { value: [0, 1, 2, 3, 4, 5, 6, 7].map((i) => new THREE.Color(L[i] ?? L[0])) } };
  m.customProgramCacheKey = () => 'tentacruel-outline';
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aAux; uniform vec3 uLn[8]; varying vec3 vLn;')
      .replace('#include <project_vertex>', `vLn = uLn[int(aAux.z*7.+.5)];
vec4 mvPosition = modelViewMatrix * vec4(transformed, 1.);
float wpx = clamp(max(-mvPosition.z, .1)*.0022, .0012, .012)*aAux.w;
mvPosition.xyz += normalize(normalMatrix * objectNormal)*wpx; mvPosition.z -= wpx*1.5;
gl_Position = projectionMatrix*mvPosition;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vLn;').replace('#include <color_fragment>', 'diffuseColor.rgb = vLn;');
  };
  lines.set(key, m); return m;
}

// ---------------------------------------------------------------- clips
// Kit channels the runtime leaves alone under the serpent plan. Pairs keep their L/R names.
const SPARE = ['aux', 'aux2', 'flap', 'fold', 'tCurl', 'ear', 'jaw', 'puff', 'bend', 'fx', 'bz', 'by', 'hx', 'hz', 'side', 'upL', 'upR', 'fwL', 'fwR', 'fzL', 'fzR', 'fyL', 'fyR'];
const ZERO = Object.fromEntries(Object.keys(NEUTRAL).map((k) => [k, 0]));
/** Named controls over spare kit channels. A trailing `*` declares a left/right pair. */
export function controls(names) {
  const map = {}, pairs = {}; let i = 0;
  for (const n of names) {
    if (n.endsWith('*')) { const b = n.slice(0, -1); map[b + 'L'] = SPARE[i++]; map[b + 'R'] = SPARE[i++]; pairs[b] = [map[b + 'L'], map[b + 'R']]; }
    else map[n] = SPARE[i++];
  }
  if (i > SPARE.length) throw new Error('too many controls');
  const used = new Set(Object.values(map));
  const tr = (o) => {
    const r = {};
    for (const k in o) {
      if (pairs[k]) for (const c of pairs[k]) r[c] = o[k];
      else if (map[k]) r[map[k]] = o[k];
      else if (used.has(k) || used.has(k + 'L')) throw new Error('channel in use: ' + k);
      else r[k] = o[k];
    }
    return r;
  };
  const C = (dur, K, extra) => clip(dur, K.map(([t, o, e]) => [t, tr(o), e]), extra);
  return {
    clip: C,
    stance: (o) => ({ ...ZERO, ...tr(o) }),
    /** Standard and wind-up-free versions of an action. `post` holds [t, pose, ease] keys after the wind-up. */
    action(dur, fastDur, wind, post, t0 = 0.3) {
      return {
        slow: C(dur, [[0, {}], [t0, wind, 'out'], ...post, [1, {}]]),
        fast: C(fastDur, [[0, wind], ...post.map(([t, p, e]) => [((t - t0) / (1 - t0)) * 0.95, p, e]), [1, {}]]),
      };
    },
    view(o) { const v = {}; for (const n in map) Object.defineProperty(v, n, { get: () => o[map[n]] }); return v; },
  };
}

// ---------------------------------------------------------------- motion
export class Spring {
  constructor(k = 120, c = 10, lim = 1) { this.x = 0; this.v = 0; this.k = k; this.c = c; this.lim = lim; }
  step(t, dt) {
    const n = Math.ceil(dt / 0.012), h = dt / Math.max(n, 1);
    for (let i = 0; i < n; i++) { this.v += ((t - this.x) * this.k - this.v * this.c) * h; this.x += this.v * h; }
    if (Math.abs(this.x) > this.lim) { this.x = clamp(this.x, -this.lim, this.lim); this.v *= 0.5; }
    return this.x;
  }
}
const _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _pq = new THREE.Quaternion(), _e = new THREE.Euler();
const _a = V(), _b = V(), _c = V(), _d = V(), _p = V();
export const AX = V(1, 0, 0), AY = V(0, 1, 0), AZ = V(0, 0, 1);
export const euler = (q, x, y, z, order = 'YXZ') => q.setFromEuler(_e.set(x, y, z, order));
export function turn(b, axis, a) { if (a) b.quaternion.premultiply(_q.setFromAxisAngle(axis, a)); }

/** Position and rotation of a bone in model space (the pivot stays at rest). */
export function modelXf(b, pos, q) {
  pos.set(0, 0, 0); q.identity();
  for (; b && b.isBone; b = b.parent) { pos.applyQuaternion(b.quaternion).add(b.position); q.premultiply(b.quaternion); }
  return pos;
}
/** Place `b` so that it turns about the bind-space point `c`. */
export function placeAbout(b, c, x, y, z) {
  _a.copy(c).sub(b.userData.bind); _b.copy(_a).applyQuaternion(b.quaternion);
  b.position.copy(b.userData.rest).add(_a).sub(_b); b.position.x += x; b.position.y += y; b.position.z += z;
}

const hulls = new WeakMap(), DIRS = [];
for (let i = 0; i < 64; i++) { const y = 1 - (2 * (i + 0.5)) / 64, r = Math.sqrt(1 - y * y), a = i * 2.39996; DIRS.push([Math.cos(a) * r, y, Math.sin(a) * r]); }
DIRS.push([0, -1, 0], [0, 1, 0]);
/** Extreme points of each named bone, relative to its bind position. */
export function hull(ctx, names) {
  const g = ctx.mesh.geometry, key = names.join(); let cache = hulls.get(g); if (!cache) hulls.set(g, (cache = {}));
  if (!cache[key]) {
    const P = g.attributes.position.array, SI = g.attributes.skinIndex.array, slot = new Map(names.map((n, i) => [ctx.bones.indexOf(ctx.B[n]), i]));
    const best = names.map(() => new Float32Array(DIRS.length).fill(-1e9)), at = names.map(() => new Int32Array(DIRS.length).fill(-1));
    for (let i = 0; i < P.length / 3; i++) {
      const s = slot.get(SI[i * 4]); if (s === undefined) continue;
      const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2];
      for (let d = 0; d < DIRS.length; d++) { const v = x * DIRS[d][0] + y * DIRS[d][1] + z * DIRS[d][2]; if (v > best[s][d]) { best[s][d] = v; at[s][d] = i; } }
    }
    cache[key] = names.map((n, s) => [...new Set(at[s])].filter((i) => i >= 0).map((i) => V(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]).sub(ctx.B[n].userData.bind)));
  }
  return names.map((n, i) => ({ b: ctx.B[n], pts: cache[key][i] }));
}
export function lowest(H) {
  let lo = 1e9;
  for (const { b, pts } of H) { modelXf(b, _c, _pq); for (const p of pts) lo = Math.min(lo, _d.copy(p).applyQuaternion(_pq).y + _c.y); }
  return lo;
}

/**
 * A chain of bones posed from target directions in model space, with springy lag and floor contact.
 * tip: bind-space end. rad[i]: clearance at the end of segment i. out: heading used when a segment lies flat.
 */
export class Chain {
  constructor(bones, tip, rad, out) {
    this.b = bones; this.n = bones.length; this.rad = rad; this.out = V(out).setY(0).normalize();
    this.seg = bones.map((b, i) => (i < this.n - 1 ? bones[i + 1].userData.rest.clone() : V(tip).sub(b.userData.bind)));
    this.len = this.seg.map((s) => s.length()); this.rest = this.seg.map((s) => s.clone().normalize());
    this.dir = this.rest.map((d) => d.clone()); // target directions, model space
    this.cur = this.rest.map((d) => d.clone()); this.vel = this.rest.map(() => V());
    this.ready = false; this.q = new THREE.Quaternion();
  }
  /** root: model position of the first joint. pq: parent rotation. k: stiffness at the root. */
  solve(root, pq, dt, k = 220, floor = 0.004, sag = 0) {
    _p.copy(root); _pq.copy(pq);
    const steps = Math.ceil(dt / 0.012), h = dt / Math.max(steps, 1);
    for (let i = 0; i < this.n; i++) {
      const T = this.dir[i], D = this.cur[i], W = this.vel[i], L = this.len[i];
      if (!this.ready) D.copy(T);
      else {
        const kk = k * lerp(1, 0.35, this.n > 1 ? i / (this.n - 1) : 0), cc = 1.5 * Math.sqrt(kk);
        for (let s = 0; s < steps; s++) { W.addScaledVector(_a.subVectors(T, D), kk * h).multiplyScalar(Math.max(0, 1 - cc * h)); D.addScaledVector(W, h); }
        D.normalize();
      }
      _b.copy(D);
      if (sag > 0) { _b.y -= sag * (0.5 + i / this.n); _b.normalize(); }
      const need = floor + this.rad[i] - _p.y;
      if (_b.y * L < need) {
        const dy = clamp(need, -L * 0.95, L * 0.6), hz = Math.sqrt(Math.max(0, L * L - dy * dy));
        let hx = _b.x + this.out.x * 0.35, hzz = _b.z + this.out.z * 0.35; const hl = Math.hypot(hx, hzz) || 1;
        _b.set((hx / hl) * hz, dy, (hzz / hl) * hz).normalize();
      }
      // carry the parent's rotation and add only the swing, which keeps twist out of the chain
      _a.copy(this.rest[i]).applyQuaternion(_pq);
      this.q.setFromUnitVectors(_a, _b).multiply(_pq);
      this.b[i].quaternion.copy(_pq).invert().multiply(this.q);
      _pq.copy(this.q); _p.addScaledVector(_b, L);
    }
    this.ready = true;
  }
}

// Two-bone IK in model space.
const _H = V(), _K = V(), _A = V(), _X = V(), _Y = V(), _Z = V(), _m4 = new THREE.Matrix4(), _q1 = new THREE.Quaternion(), _q3 = new THREE.Quaternion(), _hq = new THREE.Quaternion();
export function frameQ(out, dir, pole) { _Y.copy(dir).normalize(); _X.crossVectors(_Y, pole); if (_X.lengthSq() < 1e-8) _X.set(1, 0, 0); _X.normalize(); _Z.crossVectors(_X, _Y); return out.setFromRotationMatrix(_m4.makeBasis(_X, _Y, _Z)); }
export class Limb {
  constructor(up, lo, end, pole) {
    Object.assign(this, { up, lo, end });
    const h = up.userData.bind, k = lo.userData.bind, a = end.userData.bind;
    this.pole = pole ? V(pole).normalize() : k.clone().sub(h.clone().lerp(a, 0.5)).normalize();
    this.l1 = h.distanceTo(k); this.l2 = k.distanceTo(a); this.rest = a.clone(); this.root = h.clone();
    this.i1 = frameQ(new THREE.Quaternion(), _a.subVectors(k, h), this.pole).invert();
    this.i2 = frameQ(new THREE.Quaternion(), _a.subVectors(a, k), this.pole).invert();
  }
  /** endQ: model-space rotation of the end bone. pole: optional override in model space. */
  solve(target, endQ, pole = this.pole) {
    const { up, lo, end, l1, l2 } = this;
    modelXf(up, _H, _hq);
    let d = _b.subVectors(target, _H).length(); if (d < 1e-5) return;
    _b.divideScalar(d); d = clamp(d, Math.abs(l1 - l2) + 0.01, (l1 + l2) * 0.998);
    const al = (l1 * l1 - l2 * l2 + d * d) / (2 * d), hg = Math.sqrt(Math.max(0, l1 * l1 - al * al));
    _c.copy(pole).addScaledVector(_b, -pole.dot(_b)).normalize();
    _K.copy(_H).addScaledVector(_b, al).addScaledVector(_c, hg); _A.copy(_H).addScaledVector(_b, d);
    frameQ(_q1, _a.subVectors(_K, _H), _c).multiply(this.i1); up.quaternion.copy(_hq).invert().multiply(_q1);
    frameQ(_q3, _a.subVectors(_A, _K), _c).multiply(this.i2); lo.quaternion.copy(_q1).invert().multiply(_q3);
    end.quaternion.copy(_q3).invert(); if (endQ) end.quaternion.multiply(endQ);
  }
}

/**
 * A kit creature with extra parametric surfaces and a rig of its own.
 * def.pal[i] is uPal[i]. def.build(S) may sculpt with the kit; def.mesh(M, S) adds surfaces.
 * def.rig(ctx) returns { pose(ctx), face(ctx) }.
 */
export function mon(def) {
  const colors = {}; for (let i = 1; i < 9; i++) colors['c' + i] = def.pal[i] ?? 0xffffff;
  const shiny = {}; (def.shinyPal || []).forEach((c, i) => { if (c !== undefined && c !== null) shiny[i ? 'c' + i : 'base'] = c; });
  const mod = creature({
    ...def, colors, shiny, base: def.pal[0], res: def.res || 0.05, tris: def.tris || 100,
    shade: { rim: 0.4, soft: 0.2, ramp: -0.08, shade: 0xf4f4ff, amb: 1.35, spec: 0, ...(def.shade || {}) },
    glslHead: HEAD + (def.glslHead || ''),
    glsl: `tPx = max(length(fwidth(p))*.6, 2e-4); gSpec = 0.; gGlow = 0.; int part = tPart();\n${def.glsl}`,
    faceGroups: [],
    build(S) { def.build(S); },
    attach(ctx) {
      const g = ctx.mesh.geometry;
      if (!g.userData.merged) {
        const S = mod.sculpt(), M = new Mesh(S); def.mesh(M, S); M.install(g, !!def.replace); def.refine?.(g, ctx); g.userData.merged = true;
      }
      for (const c of ctx.pivot.children) if (c.isSkinnedMesh) {
        c.boundingBox = g.boundingBox.clone(); c.boundingSphere = g.boundingSphere.clone(); c.boundingSphere.radius *= 1.6;
        if (c !== ctx.mesh && def.lines) c.material = lineMat(def, ctx.shiny);
      }
      const mat = ctx.mesh.material, prev = mat.onBeforeCompile;
      ctx.u.uFx = { value: new THREE.Vector4() };
      if (ctx.shiny && def.shinyAO) ctx.u.uAO.value.set(def.shinyAO);
      mat.customProgramCacheKey = () => 'hd|tentacruel-fam-' + def.id;
      mat.onBeforeCompile = (s, r) => {
        prev.call(mat, s, r);
        s.fragmentShader = s.fragmentShader.replace('vec3 Vd = normalize(vViewPosition);', `}\n${OUTC}\n{\nvec3 Vd = normalize(vViewPosition);`)
          .replace('outgoingLight = base + totalEmissiveRadiance', 'outgoingLight = base + gEmit + totalEmissiveRadiance');
      };
      ctx.rig = def.rig(ctx);
      return { update(dt, c) {
        const e = c.u.uEye.value; if (e.x > c.o.blink + 1e-3) e.x = Math.min(1, e.x * 1.8);
        c.rig.face?.(c);
      } };
    },
    anim: { plan: 'serpent', fall: 'none', squash: 0, energy: 0, ...def.anim, pose(ctx) {
      ctx.pivot.position.set(0, 0, 0); ctx.pivot.quaternion.identity(); ctx.pivot.scale.set(1, 1, 1);
      for (const b of ctx.bones) { b.position.copy(b.userData.rest); b.quaternion.identity(); b.scale.set(1, 1, 1); }
      ctx.rig.pose(ctx);
    } },
  });
  return mod;
}

// ================================================================ jellyfish
export const JP = { bell: 1, gem: 2, body: 3, arm: 4, beak: 5, skirt: 6 };

/**
 * Hollow bell. surf(a, s) -> Vector3 for azimuth a (0 = front) and s 0 (apex) .. 1 (rim).
 * o.wall(a, s) thickness, o.weight(a, s) skin weights, o.inner how far the lining runs back.
 */
export function bell(M, o) {
  const { nu = 72, nOut = 20, nLip = 3, nIn = 5, surf, a0 = -Math.PI, a1 = Math.PI, wrap = true } = o;
  const nrm = (a, s) => {
    if (s < 0.01 && wrap) return V(0, 1, 0);
    const e = 0.008, P = surf(a, s), U = surf(a + e, s).sub(P), W = surf(a, Math.min(1, s + e)).sub(surf(a, Math.max(0, s - e)));
    return W.cross(U).normalize();
  };
  const cols = [];
  for (let i = 0; i <= nu; i++) {
    const u = i / nu, a = o.az ? o.az(u) : lerp(a0, a1, u), P = surf(a, 1), N = nrm(a, 0.995);
    const T = P.clone().sub(surf(a, 0.97)); T.addScaledVector(N, -T.dot(N)).normalize();
    cols.push({ a, P, N, T, len: o.len ? o.len(a) : 0.4 });
  }
  const nv = nOut + nLip + nIn, inner = o.inner ?? 0.6;
  M.grid(nu, nv, (u, v, i, j) => {
    const { a, P, N, T, len } = cols[i];
    let p, s, ins = 0, edge = 0, ao = 1;
    if (j <= nOut) {
      s = o.sAt ? o.sAt(j / nOut) : j / nOut; p = surf(a, s); edge = (1 - s) * len;
      if (o.ao) ao = o.ao(a, s, p);
    } else if (j <= nOut + nLip) {
      const b = ((j - nOut) / nLip) * Math.PI, w = o.wall(a, 1); s = 1;
      p = P.clone().addScaledVector(N, (-w / 2) * (1 - Math.cos(b))).addScaledVector(T, (Math.sin(b) * w) / 2);
      ins = smooth(0.55, 1, b / Math.PI); ao = 1 - 0.3 * (b / Math.PI);
    } else {
      const k = (j - nOut - nLip) / nIn; s = 1 - inner * k ** 1.3;
      p = surf(a, s).addScaledVector(nrm(a, s), -o.wall(a, s)); ins = 1; edge = (1 - s) * len; ao = lerp(0.7, 0.35, k);
    }
    return { p, ao, w: o.weight ? o.weight(a, s) : 'bell', d: [ins, edge / 0.25, s] };
  }, { wrap, flip: true, part: o.part || JP.bell, ln: o.ln });
  return nrm;
}

/**
 * Domed crystal lying on a surface. on(x, y) -> { p, n } maps tangent offsets onto the surface.
 * rx, ry: half extents. h: dome height.
 */
export function crystal(M, on, rx, ry, h, o = {}) {
  const nu = o.nu || 28, nv = o.nv || 9;
  M.grid(nu, nv, (u, v) => {
    const a = u * TAU, r = Math.sin(Math.min(1, v / 0.9) * Math.PI * 0.5), sink = v > 0.9 ? 1 : 0;
    let x = Math.cos(a) * r, y = Math.sin(a) * r;
    if (o.egg) x *= 1 + o.egg * y;
    const { p, n } = on(x * rx, y * ry);
    const lift = sink ? -0.02 : h * Math.sqrt(Math.max(0, 1 - r * r)) ** 1.1 - 0.002;
    return { p: p.addScaledVector(n, lift), d: [x * 0.5 + 0.5, y * 0.5 + 0.5, o.small ? 1 : 0] };
  }, { wrap: true, flip: true, part: JP.gem, w: o.w || 'bell', ln: 0.8 });
}

/** Describe a tentacle: curve, joints and clearance. */
export function tentacle(name, pts, o = {}) {
  const c = spline(pts), n = o.n || 5, j0 = o.j0 ?? 0.04;
  const joints = Array.from({ length: n }, (_, i) => lerp(j0, 1, i / n));
  const jp = joints.map((t) => c.getPointAt(t)), tip = c.getPointAt(1);
  const r = o.r || 0.014, club = o.club || 0.035, flare = o.flare ?? 1.6;
  const W = (t) => {
    let w = r * lerp(flare, 1, smooth(0, 0.16, t)) * lerp(1, 1.15, t);
    w = lerp(w, club, smooth(o.clubAt ?? 0.55, 0.88, t));
    const cap = o.cap ?? 0.1; if (t > 1 - cap) w *= Math.sqrt(Math.max(0, 1 - ((t - (1 - cap)) / cap) ** 2));
    return w;
  };
  const flat = (t) => lerp(1, o.flat ?? 0.6, smooth(o.clubAt ?? 0.55, 0.85, t));
  const bones = joints.map((_, i) => `${name}${i}${o.sided ? 'L' : ''}`);
  const out = V(tip.x - jp[0].x, 0, tip.z - jp[0].z); if (out.length() < 0.05) out.set(jp[0].x, 0, jp[0].z); out.normalize();
  return { ...o, c, joints, jp, tip, W, flat, bones, out };
}
export function tentacleBones(S, T, parent = 'body') { T.jp.forEach((p, i) => S.bone(T.bones[i], i ? T.bones[i - 1] : parent, p.toArray())); }
export function tentacleMesh(M, T) {
  const soft = 0.42 / T.joints.length;
  M.tube(T.c, {
    nu: T.nu || 10, nv: T.nv || 24, up: T.up || T.out.toArray(), part: JP.arm, ln: T.ln ?? 0.75,
    w: T.W, h: (t) => T.W(t) * T.flat(t), twist: T.twist ? (t) => T.twist * smooth(0.3, 0.9, t) : null,
    // a shallow groove along the club
    sec: T.groove ? (cu, sv, t) => [cu, sv > 0 ? sv * (1 - T.groove * smooth(0.6, 0.8, t) * gauss(cu, 0.35)) : sv] : null,
    at: (t, cu, sv) => ({ w: chainW(T.bones, T.joints.slice(1), t, soft), d: [t, cu * 0.5 + 0.5, sv * 0.5 + 0.5], ao: lerp(0.55, 1, smooth(0.05, 0.35, t)) }),
  });
}

// Palette: 0 bell, 1 bell low, 2 lining, 3 crystal, 4 crystal light, 5 body, 6 tentacle, 7 tentacle root, 8 seam
export const JELLY_GLSL = /* glsl */`
vec3 jBell(float y){ return mix(uPal[1], uPal[0], smoothstep(0., 1., y)); }
void jSkin(inout vec3 col, float ins, float edge){
  col = mix(col, col*1.1+.015, (1.-smoothstep(0., .03, edge))*.5);
  float k = smoothstep(.3, .7, ins);
  col = mix(col, uPal[2], k);
  gGloss = .35*(1.-k); gGlossP = 40.; gSheen = .8*(1.-k);
  gFlat = k*.35;
  if (uFx.z > 0.) { float s = vHdL.y*.9 + vHdL.x*.4 + vHdL.z*.3, w = mix(1.3, .2, fract(uFx.w)); gEmit += uGlowC*(tG(s-w, .05)+.5*tG(s-w-.1, .02))*uFx.z*.7*(1.-k); }
}
vec3 jGem(vec2 g, float small, float side){
  float r = length(g);
  vec3 c = mix(uPal[3], uPal[3]*.55, smoothstep(.55, 1., r)*.8);
  c = mix(c, uPal[3]*.7, smoothstep(.0, .9, g.y)*.5);
  // light gathered in the lower half
  float lo = length((g-vec2(.08, -.42))*vec2(1.25, 1.7));
  c = mix(c, uPal[4], (1.-smoothstep(.55, .85, lo))*.75);
  c = mix(c, uPal[4], (1.-smoothstep(.2, 1.1, lo))*.25);
  vec2 h = vec2(g.x*side, g.y);
  float hl = length(cRot(.6)*(h-vec2(-.38, .46))/vec2(.27, .15))-1.;
  hl = min(hl, (length(h-vec2(-.66, .12))-.075)*6.);
  float w = clamp(fwidth(hl), .02, .5), gl = 1.-smoothstep(-w, w, hl);
  c = mix(c, vec3(1., .96, .97), gl*.92);
  float ch = uFx.x, pulse = .5+.5*sin(uFace.w*14.-r*5.);
  c *= 1.-uFx.y*.45;
  c = mix(c, uPal[4], clamp(ch, 0., 1.)*.35*(1.-r*.5));
  gEmit += mix(uPal[3], uPal[4], .3)*(ch*(.6+.5*pulse)*(1.2-r*.7)) + uPal[3]*.06*(1.-uFx.y);
  gEmit += vec3(1.)*gl*.25;
  gFlat = .45; gGloss = .5; gGlossP = 60.; gSheen = .6;
  return c;
}
vec3 jArm(float t, float cu, float sv, float groove){
  vec3 c = mix(uPal[7], uPal[6], smoothstep(.05, .6, t));
  c = mix(c, c*1.12, smoothstep(.7, .95, t)*.6);
  float gr = groove*smoothstep(.62, .75, t)*(1.-smoothstep(.9, .97, t))*step(0., sv);
  c = mix(c, uPal[7]*.8, gr*(1.-smoothstep(.04, .16, abs(cu)))*.7);
  gGloss = .3; gGlossP = 30.; gSheen = .6;
  gEmit += uGlowC*uFx.x*.4*smoothstep(.6, 1., sin(t*9.-uFace.w*12.)*.5+.5);
  return c;
}
`;

export const JK = controls(['flare', 'reach', 'reachR', 'curl', 'wave', 'tuck', 'charge', 'dim', 'sheen', 'brim', 'beak', 'sway', 'limp', 'snap', 'droop']);

/** Clips shared by both jellyfish. k scales the body travel. */
export function jellyAnim(k = 1, o = {}) {
  const K = JK, R = o.reach ?? 1, F = o.flare ?? 1;
  const hid = { y: -0.08, sq: 0.16, flare: -0.5, tuck: 0.8, brim: -0.6, blink: 1 };
  const roar = { y: 0.06, tilt: -0.16, sq: -0.06, flare: 0.75 * F, curl: 0.5, wave: 1.5, brim: 0.8, beak: 0.8, angry: 1, charge: 0.8 };
  const wind = { z: -0.1 * k, y: 0.03, tilt: -0.28, spin: 0.3, sq: 0.08, flare: 0.5 * F, reach: -0.5, reachR: -0.5, curl: 0.6, brim: 0.5, angry: 1, charge: 0.3 };
  const lash = { z: 0.16 * k, y: 0.02, tilt: 0.22, spin: -0.25, sq: -0.08, flare: 0.15, reach: R, reachR: 0.6 * R, curl: -0.1, brim: -0.3, beak: 0.6, angry: 1, snap: 1, charge: 0.4 };
  const lash2 = { ...lash, z: 0.14 * k, spin: 0.25, reach: 0.6 * R, reachR: R, tilt: 0.18, curl: 0.3 };
  const inhale = { z: -0.08 * k, y: 0.04, tilt: -0.3, sq: 0.12, flare: 0.3, curl: 0.5, brim: 0.6, angry: 0.8, charge: 0.7, glow: 0.25 };
  const exhale = { z: 0.07 * k, y: 0.02, tilt: 0.12, sq: -0.08, flare: 0.55 * F, reach: -0.35, reachR: -0.35, wave: 1, brim: 0.7, beak: 1, angry: 1, charge: 1.2, glow: 0.35, shake: 0.5 };
  const ouch = { z: -0.1 * k, y: 0.02, tilt: -0.35, roll: 0.18, sq: 0.12, flare: 0.6 * F, reach: 0.35, reachR: 0.35, brim: 0.8, hurt: 1 };
  const cheer = { y: 0.14, sq: -0.1, tilt: -0.12, flare: 0.8 * F, curl: 0.4, wave: 1.5, brim: 0.9, beak: 0.6, happy: 1, charge: 0.4 };
  const land = { y: -0.04, sq: 0.12, flare: -0.2, wave: 1, brim: -0.4, happy: 1 };
  const brace = { y: -0.05, z: -0.04, tilt: 0.22, sq: 0.1, flare: -0.35, tuck: 0.7, reach: 0.25, reachR: 0.25, curl: -0.6, brim: -0.8, beak: -0.5, angry: 1, blink: 0.3, sheen: 1, glow: 0.2 };
  const ko = { down: 1, roll: o.koRoll ?? 0.75, tilt: 0.25, sq: 0.1, flare: 0.9, limp: 1, brim: -0.5, blink: 1, dim: 1 };
  const atk = K.action(0.75, 0.55, wind, [[0.44, lash, 'snap'], [0.6, lash2, 'out'], [0.74, { ...lash2, z: 0.1 * k, reachR: 0.85 * R }]], 0.28);
  const sht = K.action(1.0, 0.8, inhale, [[0.4, exhale, 'snap'], [0.78, { ...exhale, z: 0.04 * k, shake: 0.3, charge: 1 }]], 0.28);
  return {
    clips: {
      intro: K.clip(1.3, [[0, hid], [0.14, { ...hid, blink: 0, angry: 0.5 }], [0.32, { y: 0.16, sq: -0.12, tilt: -0.1, spin: 0.5, flare: -0.3, wide: 1, brim: -0.3 }, 'out'],
        [0.46, { y: 0.02, sq: 0.1, flare: 0.2, angry: 0.8 }, 'in'], [0.6, { ...roar, shake: 0.5 }, 'back'], [0.82, { ...roar, shake: 0.2 }], [1, {}]]),
      attack: atk.slow, shoot: sht.slow,
      charge: K.clip(1.1, [[0, {}], [0.25, { y: -0.04, tilt: 0.15, sq: 0.1, flare: -0.3, tuck: 0.5, brim: -0.4, angry: 1, charge: 0.5, glow: 0.2, shake: 0.4 }, 'out'],
        [0.8, { y: 0.08, tilt: -0.12, sq: -0.05, flare: 0.7 * F, curl: 0.5, wave: 1.2, brim: 0.8, beak: 0.8, angry: 1, charge: 1.4, glow: 0.45, shake: 0.9 }], [1, {}]]),
      hit: K.clip(0.6, [[0, { ...ouch, sq: 0.16, z: -0.05 * k }], [0.2, ouch, 'out'], [0.55, { z: -0.03, tilt: 0.1, angry: 0.7, blink: 0.4, flare: -0.1 }], [1, {}]], { scaled: true }),
      faint: K.clip(1.2, [[0, ouch], [0.22, { ...ouch, hurt: 0.6, blink: 0.4, roll: -0.15, y: 0.06 }, 'out'], [0.45, { down: 0.35, roll: 0.3, tilt: 0.3, blink: 0.7, flare: 0.5, limp: 0.6, dim: 0.5 }],
        [0.72, ko, 'in'], [0.82, { ...ko, y: 0.04, sq: 0.04 }, 'out'], [0.92, ko, 'in'], [1, ko]], { hold: true }),
      guard: K.clip(0.9, [[0, {}], [0.2, brace, 'back'], [0.75, { ...brace, shake: 0.2 }], [1, {}]]),
      happy: K.clip(1.4, [[0, {}], [0.12, land, 'out'], [0.3, { ...cheer, roll: 0.15 }, 'out'], [0.46, land, 'in'], [0.64, { ...cheer, roll: -0.15 }, 'out'], [0.8, land, 'in'], [1, {}]]),
      taunt: K.clip(1.2, [[0, {}], [0.2, { tilt: -0.15, roll: 0.15, reach: 0.6, curl: 0.6, flare: 0.3, angry: 0.6, charge: 0.6, wave: 1 }, 'back'],
        [0.45, { tilt: -0.1, roll: -0.15, reachR: 0.6, curl: 0.6, flare: 0.3, angry: 0.6, charge: 0.6, wave: 1 }], [0.7, { tilt: -0.15, roll: 0.12, reach: 0.6, flare: 0.3, angry: 0.6, charge: 0.4, wave: 1 }], [1, {}]]),
    },
    fast: { attack: atk.fast, shoot: sht.fast },
    fidgets: [
      // a buoyant pulse upward
      K.clip(2.6, [[0, {}], [0.15, { sq: 0.1, y: -0.03, flare: -0.2 }], [0.35, { y: 0.1, sq: -0.1, flare: -0.3 }, 'out'], [0.65, { y: 0.12, flare: 0.5, brim: 0.5, wave: 1 }], [0.85, { y: 0.02, sq: 0.05 }], [1, {}]]),
      // look around
      K.clip(2.6, [[0, {}], [0.2, { spin: 0.6, roll: 0.1, tilt: -0.05 }], [0.45, { spin: 0.6, roll: 0.1 }], [0.65, { spin: -0.5, roll: -0.1 }], [0.85, { spin: -0.5, roll: -0.1 }], [1, {}]]),
      // crystals shimmer
      K.clip(2.0, [[0, {}], [0.25, { charge: 0.8, tilt: -0.15, y: 0.05, flare: 0.4, brim: 0.5 }], [0.45, { charge: 0.2, tilt: -0.1, y: 0.05, flare: 0.3 }], [0.65, { charge: 0.9, tilt: -0.15, y: 0.07, flare: 0.45, brim: 0.5, sheen: 0.8 }], [1, {}]]),
      // stretch one tentacle
      K.clip(2.2, [[0, {}], [0.3, { reach: 0.7, curl: 0.5, tilt: 0.12, roll: -0.1, spin: 0.2 }], [0.55, { reach: 0.6, curl: -0.4, tilt: 0.15, roll: -0.1, spin: 0.2, wave: 1 }], [0.75, { reach: 0.5, curl: 0.5, tilt: 0.1 }], [1, {}]]),
    ],
    battle: K.stance({ angry: o.angry ?? 0.4, tilt: 0.06, flare: 0.15, wave: 0.4, charge: 0.1 }),
    windup: K.stance(wind), strike: K.stance(lash),
  };
}

/**
 * Jellyfish rig. cfg: { hover, center, body: [bone names kept above the floor], arms: [{ T, side }],
 * brims: [{ bone, axis }], extra(ctx, c, st) }.
 */
export function jellyRig(ctx, cfg) {
  const { B, o, u } = ctx, c = JK.view(o), H = B.hips, center = V(cfg.center);
  const body = hull(ctx, cfg.body);
  const arms = cfg.arms.map(({ T, side = 1, lead = 1 }, i) => {
    const nm = (n) => (side < 0 ? n.replace(/L$/, 'R') : n);
    const tip = V(T.tip.x * side, T.tip.y, T.tip.z), out = V(T.out.x * side, 0, T.out.z);
    const rad = T.joints.map((t, j) => T.W(Math.min(0.93, T.joints[j + 1] ?? 0.93)) * 0.85 + 0.004);
    const ch = new Chain(T.bones.map((n) => B[nm(n)]), tip.toArray(), rad, out);
    ch.side = tip.x >= 0 ? 1 : -1; ch.lead = lead; ch.ph = i * 2.4 + (side < 0 ? 1.3 : 0); ch.T = T; ch.i = i;
    ch.out0 = out.clone(); ch.tan = V().crossVectors(AY, out).normalize();
    ch.front = out.z;
    return ch;
  });
  const Q = new THREE.Quaternion(), root = V(), tgt = V(), prev = V(), vel = V(), lag = V(), tmp = V();
  const st = { ph: 0, wph: 0, sheen: 0, init: false, sq: new Spring(160, 12, 0.3), br: new Spring(90, 8, 1), alive: 1, down: 0, pulse: 0, Q };
  const brims = (cfg.brims || []).map((b, i) => ({ ...b, b: B[b.bone], axis: V().crossVectors(V(b.out), AY).normalize(), i }));
  const rate = cfg.rate || 2.6;

  return {
    pose(cx) {
      const { t, dt, mv, bat } = cx;
      const down = clamp(o.down, 0, 1), alive = 1 - down, limp = clamp(c.limp, 0, 1);
      st.alive = alive; st.down = down;
      st.ph += dt * rate * (1 + mv * 0.9 + bat * 0.2) * (0.2 + 0.8 * alive);
      st.wph += dt * (2.4 + Math.max(0, c.wave) * 3.5 + mv * 2.5);
      st.sheen = c.sheen > 0.02 ? st.sheen + dt * 1.5 : 0;
      // jellyfish stroke: quick squeeze, slow release
      const ph = (st.ph / TAU) % 1, pulse = (ph < 0.3 ? smooth(0, 0.3, ph) : 1 - smooth(0.3, 1, ph)) * alive;
      st.pulse = pulse;
      const sq = st.sq.step(clamp(o.sq, -0.2, 0.25), dt);
      const sh = o.shake * 0.006;
      const y = cfg.hover * (1 - down) - down * (cfg.drop ?? 0.5) + o.y * (1 - down * 0.3) + Math.sin(st.ph - 0.6) * 0.025 * alive + Math.sin(t * 83) * sh * 0.5;
      const x = o.x + Math.sin(t * 71) * sh + Math.sin(t * 0.9) * 0.012 * alive, z = o.z;
      const pitch = o.tilt + o.lean * 0.5 + clamp(o.hp, -0.4, 0.4) * 0.3 * alive + mv * 0.32 + (cfg.pitch || 0) * alive;
      const yaw = o.spin + o.hyaw * 0.6 * alive + o.twist * 0.5;
      const roll = o.roll + Math.sin(t * 1.3) * 0.035 * alive;
      euler(H.quaternion, pitch, yaw, roll);
      placeAbout(H, center, x, y, z);
      if (dt > 0) {
        tmp.set(x, y, z); if (!st.init) { prev.copy(tmp); st.init = true; }
        vel.subVectors(tmp, prev).divideScalar(dt).clampLength(0, 4); prev.copy(tmp);
        lag.lerp(vel, 1 - Math.exp(-dt * 10));
      }
      // the bell squeezes; the body under it stays rigid so chains keep their length
      const squeeze = pulse * (cfg.pulse ?? 0.035) * (1 + mv);
      if (B.bell) B.bell.scale.set(1 + sq * 0.5 - squeeze, 1 - sq + squeeze * 0.6, 1 + sq * 0.5 - squeeze);
      const br = st.br.step(c.brim - pulse * 0.35 * alive, dt);
      for (const b of brims) {
        const k = br + Math.sin(st.wph + b.i * 1.7) * 0.15 * alive;
        turn(b.b, b.axis, k * (b.amp ?? 0.3));
        if (b.grow) { b.b.scale.set(1 + k * b.grow, 1 - k * b.grow * 2, 1 + k * b.grow); }
      }
      cfg.extra?.(cx, c, st);

      const lo = lowest(body);
      if (lo < 0.006) H.position.y += 0.006 - lo; else if (down > 0.5) H.position.y -= (lo - 0.006) * smooth(0.5, 1, down) * (1 - clamp(o.y * 10, 0, 1));

      const snap = clamp(c.snap, 0, 1), tuck = clamp(c.tuck, 0, 1), amp = (cfg.wave ?? 0.16) * (1 + Math.max(0, c.wave) * 0.9 + mv * 0.4) * alive;
      for (const A of arms) {
        modelXf(A.b[0], root, Q);
        const reach = (A.side > 0 ? c.reach : c.reachR) * (A.lead), fw = Math.max(0, reach), back = Math.max(0, -reach);
        const flare = c.flare - pulse * 0.12 + mv * 0.05;
        A.out.copy(A.out0).applyQuaternion(Q).setY(0); if (A.out.lengthSq() < 1e-3) A.out.copy(A.out0); A.out.normalize();
        for (let i = 0; i < A.n; i++) {
          const s = (i + 0.5) / A.n, D = A.dir[i].copy(A.rest[i]);
          // flare outward about the tangent axis
          const fl = flare * (0.55 + 0.6 * s) + c.curl * s * s * 1.6 - tuck * (0.25 + 0.9 * s * s) - (cfg.hang || 0);
          D.applyAxisAngle(A.tan, -fl);
          const w1 = Math.sin(st.wph + A.ph - i * 0.9), w2 = Math.cos(st.wph * 0.8 + A.ph * 1.3 - i * 0.8);
          D.addScaledVector(A.out0, w1 * amp * (0.3 + s)).addScaledVector(A.tan, (w2 * amp + c.sway * 0.5 * A.side) * (0.3 + s));
          D.normalize().applyQuaternion(Q);
          // lashes aim in the creature's heading, whatever the tilt of the bell
          if (fw > 0) {
            tgt.set(A.out0.x * lerp(0.55, -0.3, s) * (cfg.converge ?? 1), lerp(-0.45, 0.6, smooth(0, 0.75, s)) + (cfg.aimY || 0) + c.curl * s * 0.5 + w1 * 0.08, lerp(0.7, 1, s)).normalize().applyAxisAngle(AY, yaw * 0.5);
            D.lerp(tgt, clamp(fw * (0.7 + 0.6 * s), 0, 1));
          }
          if (back > 0) { tgt.set(A.out0.x * 0.6, lerp(-0.4, 0.6, s), -0.8).normalize(); D.lerp(tgt, clamp(back * (0.6 + s), 0, 1)); }
          D.normalize();
          // trail behind motion
          D.x -= lag.x * 0.12 * s; D.z -= (lag.z * 0.12 * (1 - snap) + mv * 0.55 * (1 - fw)) * s; D.y -= lag.y * 0.08 * s;
          D.normalize();
        }
        A.solve(root, Q, dt, lerp(cfg.stiff || 200, 1400, snap), 0.004, limp * 1.2);
      }
    },
    face() { u.uFx.value.set(Math.max(0, c.charge), clamp(c.dim, 0, 1), clamp(c.sheen, 0, 1), st.sheen); },
  };
}
