// Helpers for Mew: extra skinned geometry, weight editing, clips with full turns,
// a simulated many-boned tail, ground contact and a one-draw sparkle effect.
import * as THREE from 'three';
import { creature, clip as kitClip } from '../kit/index.js';
import { BATTLE, WINDUP, STRIKE } from '../kit/clips.js';
import { shader, QUALITY } from '../../shared.js';
import { rng } from '../../../core.js';

export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
export const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));
export const V = (a) => (a?.isVector3 ? a.clone() : new THREE.Vector3(a[0], a[1], a[2]));
export const arr = (v) => [v.x, v.y, v.z];
export const TAU = Math.PI * 2;
export const curve = (pts) => new THREE.CatmullRomCurve3(pts.map(V), false, 'centripetal');
export const envelope = (k, a = 0.15, b = 0.85) => smooth(0, a, k) * (1 - smooth(b, 1, k));

/** Monotone cubic lookup through [[t, v], ...]. */
export function profile(keys) {
  const n = keys.length, m = [], d = [];
  for (let i = 0; i < n - 1; i++) d.push((keys[i + 1][1] - keys[i][1]) / (keys[i + 1][0] - keys[i][0]));
  m[0] = d[0]; m[n - 1] = d[n - 2];
  for (let i = 1; i < n - 1; i++) m[i] = d[i - 1] * d[i] <= 0 ? 0 : (2 * d[i - 1] * d[i]) / (d[i - 1] + d[i]);
  return (t) => {
    if (t <= keys[0][0]) return keys[0][1];
    if (t >= keys[n - 1][0]) return keys[n - 1][1];
    let i = 0; while (t > keys[i + 1][0]) i++;
    const [t0, a] = keys[i], [t1, b] = keys[i + 1], h = t1 - t0, u = (t - t0) / h, u2 = u * u, u3 = u2 * u;
    return (2 * u3 - 3 * u2 + 1) * a + (u3 - 2 * u2 + u) * h * m[i] + (-2 * u3 + 3 * u2) * b + (u3 - u2) * h * m[i + 1];
  };
}

// ---------- GLSL ----------
export const f = (v) => (+v).toFixed(5);
export const v3 = (a) => `vec3(${f(a[0] ?? a.x)},${f(a[1] ?? a.y)},${f(a[2] ?? a.z)})`;

/** Surface point and decal frame. `front` pulls the normal toward +Z. */
export function spot(S, from, dir, front = 0) {
  const at = S.surf(from, dir);
  const N = V(S.normal(at)).lerp(new THREE.Vector3(0, 0, 1), front).normalize();
  const R = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), N).normalize();
  return { at, n: arr(N), N, R, U: new THREE.Vector3().crossVectors(N, R) };
}
export const aim = (yaw, pitch) => [Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)];
/** Declares `vec2 name` and `float nameD` for a planar decal. */
export const decal = (name, s, src = 'q') => `vec3 ${name}_ = ${src} - ${v3(s.at)}; vec2 ${name} = vec2(dot(${name}_, ${v3(s.R)}), dot(${name}_, ${v3(s.U)})); float ${name}D = dot(${name}_, ${v3(s.N)});`;

const HEAD = /* glsl */`
uniform vec4 uFx; // psychic, wink, tongue
float mCap(vec2 p, vec2 a, vec2 b, float ra, float rb){ vec2 pa=p-a, ba=b-a; float h=clamp(dot(pa,ba)/max(dot(ba,ba),1e-8),0.,1.); return length(pa-ba*h)-mix(ra,rb,h); }
float mBow(vec2 p, float w, float h, float th){
  float x = clamp(p.x/w, -1., 1.); float y = h*(1.-x*x); float sl = -2.*h*x/w;
  float d = abs(p.y-y)/sqrt(1.+sl*sl) - th*(.35+.65*sqrt(max(1.-x*x,0.)));
  return max(d, abs(p.x)-w);
}
float mChevron(vec2 p, float r, float th){
  return min(mCap(p, vec2(r*.8,r*.72), vec2(-r*.7,0.), th*.75, th*1.05), mCap(p, vec2(r*.8,-r*.72), vec2(-r*.7,0.), th*.75, th*1.05));
}
float mSmax(float a, float b, float k){ return -cSmin(-a,-b,k); }
`;

// ---------- clips ----------
// Spare kit channels. hx/hy/hz are free because the rig places the hips itself.
// `beat` is left out: the kit drives it while moving.
const SPARE = ['jaw', 'flap', 'fold', 'bz', 'by', 'aux', 'aux2', 'hx', 'hy', 'hz'];

/**
 * Clip kit with named aliases for spare channels.
 * extra.turns: [[axis 'x'|'y'|'z', from, to, count], ...] full revolutions over that span of the clip.
 * They live outside the pose channels, which the kit fades back to zero at the end of a clip.
 */
export function channels(names) {
  const ch = {}; names.forEach((n, i) => { if (!SPARE[i]) throw new Error('too many channels'); ch[n] = SPARE[i]; });
  const pose = (o) => { const r = {}; for (const k in o) r[ch[k] || k] = o[k]; return r; };
  const clip = (dur, keys, extra = {}) => kitClip(dur, keys.map(([t, o, e]) => [t, pose(o), e]), extra);
  /** Bake fn(k) -> pose into dense linear keys. */
  const gen = (dur, n, fn, extra) => {
    const keys = []; for (let i = 0; i <= n; i++) keys.push([i / n, i === n && !extra?.hold ? {} : fn(i / n), 'lin']);
    return clip(dur, keys, extra);
  };
  const over = (base) => (o) => ({ ...Object.fromEntries(Object.keys(base).map((k) => [k, 0])), ...pose(o) });
  return { clip, gen, get: (o, n) => o[ch[n]], battle: over(BATTLE), windup: over(WINDUP), strike: over(STRIKE) };
}
export const mixPose = (o, k) => { const r = {}; for (const c in o) r[c] = o[c] * k; return r; };
export const blendPose = (a, b, k) => { const r = {}; for (const c of new Set([...Object.keys(a), ...Object.keys(b)])) r[c] = lerp(a[c] || 0, b[c] || 0, k); return r; };

/** Follows the full turns of the active clip and eases out of one that was cut short. */
export class Turns {
  constructor() { this.a = { x: 0, y: 0, z: 0 }; this.rest = { x: 0, y: 0, z: 0 }; this.id = -1; }
  step(c, dt) {
    const cl = c.cur;
    if (c.playId !== this.id) {
      // whatever was in flight settles to the nearest whole turn
      for (const k in this.a) { const w = this.a[k] - Math.round(this.a[k] / TAU) * TAU; this.rest[k] = w; }
      this.id = c.playId;
    }
    for (const k in this.a) {
      this.rest[k] = damp(this.rest[k], 0, 9, dt);
      let v = this.rest[k];
      if (cl?.turns) for (const [ax, t0, t1, n] of cl.turns) if (ax === k) { const u = clamp((c.k - t0) / (t1 - t0)); v += n * TAU * (u * u * (3 - 2 * u) * 0.75 + u * 0.25); }
      this.a[k] = v;
    }
    return this.a;
  }
}

// ---------- geometry ----------
function pack(S, w) {
  const W = (typeof w === 'string' ? [[w, 1]] : w).filter((x) => x[1] > 0.004).sort((a, b) => b[1] - a[1]).slice(0, 4);
  const tot = W.reduce((a, x) => a + x[1], 0); let acc = 0; const q = [0, 0, 0, 0], ix = [0, 0, 0, 0];
  W.forEach(([b, x], i) => { ix[i] = typeof b === 'number' ? b : S.bi[b]; if (ix[i] === undefined) throw new Error('unknown bone ' + b); q[i] = Math.round((x / tot) * 255); acc += q[i]; });
  q[0] += 255 - acc; return [ix, q];
}

/** Collects custom triangles merged into the baked mesh. aAux: ao, face, part tag, outline width. */
class Geo {
  constructor(S) { this.S = S; this.pos = []; this.nor = []; this.si = []; this.sw = []; this.aux = []; this.dat = []; this.idx = []; }
  get n() { return this.pos.length / 3; }
  vert(p, n, { w, ao = 1, tag = 1, line = 1, d = [] }) {
    this.pos.push(p.x, p.y, p.z); this.nor.push(n.x, n.y, n.z);
    const [ix, q] = pack(this.S, w); this.si.push(...ix); this.sw.push(...q);
    this.aux.push(ao, 0, tag, line);
    for (let i = 0; i < 4; i++) this.dat.push(d[i] ?? 0);
    return this.n - 1;
  }
  /** Closed tube through rings of points. attr(i, j, p) -> vertex attributes. */
  rings(rows, attr) {
    const nv = rows.length, nu = rows[0].length, base = this.n, tris = [], P = rows.flat();
    for (let j = 0; j < nv - 1; j++) for (let i = 0; i < nu; i++) {
      const a = j * nu + i, b = j * nu + ((i + 1) % nu); tris.push([a, b, b + nu], [a, b + nu, a + nu]);
    }
    // orient outward, judged against each ring's centre
    const C = rows.map((r) => r.reduce((s, p) => s.add(p), new THREE.Vector3()).multiplyScalar(1 / nu));
    const e1 = new THREE.Vector3(), e2 = new THREE.Vector3(), e3 = new THREE.Vector3(); let out = 0;
    for (const [a, b, c] of tris) out += e3.crossVectors(e1.subVectors(P[b], P[a]), e2.subVectors(P[c], P[a])).dot(e1.subVectors(P[a], C[Math.floor(a / nu)]));
    const N = P.map(() => new THREE.Vector3());
    for (const t of tris) {
      if (out < 0) t.reverse();
      e3.crossVectors(e1.subVectors(P[t[1]], P[t[0]]), e2.subVectors(P[t[2]], P[t[0]]));
      for (const i of t) N[i].add(e3);
    }
    for (let j = 0; j < nv; j++) if (rows[j][0].distanceToSquared(rows[j][nu >> 1]) < 1e-10) {
      const s = new THREE.Vector3(); for (let i = 0; i < nu; i++) s.add(N[j * nu + i]); for (let i = 0; i < nu; i++) N[j * nu + i].copy(s);
    }
    P.forEach((p, k) => { if (N[k].lengthSq() < 1e-24) N[k].set(0, 1, 0); this.vert(p, N[k].normalize(), attr(k % nu, Math.floor(k / nu), p)); });
    for (const [a, b, c] of tris) this.idx.push(base + a, base + b, base + c);
    return this;
  }
}

/** Editable per-vertex weights of the baked mesh. */
class Skin {
  constructor(geo, S) {
    this.geo = geo; this.S = S; this.n = geo.attributes.position.count;
    const SI = geo.attributes.skinIndex.array, SW = geo.attributes.skinWeight.array;
    this.w = []; for (let i = 0; i < this.n; i++) { const m = new Map(); for (let k = 0; k < 4; k++) if (SW[i * 4 + k]) m.set(SI[i * 4 + k], SW[i * 4 + k] / 255); this.w.push(m); }
    const I = geo.index.array, nb = Array.from({ length: this.n }, () => new Set());
    for (let i = 0; i < I.length; i += 3) for (let k = 0; k < 3; k++) { const a = I[i + k], b = I[i + ((k + 1) % 3)]; nb[a].add(b); nb[b].add(a); }
    this.nb = nb.map((s) => [...s]);
    this.line = new Float32Array(this.n).fill(1);
  }
  each(fn) {
    const p = new THREE.Vector3(), P = this.geo.attributes.position;
    for (let i = 0; i < this.n; i++) { p.fromBufferAttribute(P, i); const r = fn(p, this.w[i], i); if (r) this.w[i] = new Map(r.filter((x) => x[1] > 0).map(([b, x]) => [this.S.bi[b], x])); }
  }
  get(i, b) { return this.w[i].get(this.S.bi[b]) || 0; }
  blur(iters = 4, mask = null) {
    for (let it = 0; it < iters; it++) {
      this.w = this.w.map((m, i) => {
        if (mask && !mask[i]) return m; const o = new Map(), nb = this.nb[i];
        for (const [b, x] of m) o.set(b, x * 0.4);
        for (const j of nb) for (const [b, x] of this.w[j]) o.set(b, (o.get(b) || 0) + (x * 0.6) / nb.length);
        return o;
      });
    }
  }
  soften(iters, k) {
    const N = this.geo.attributes.normal, P = this.geo.attributes.position, p = new THREE.Vector3();
    const K = new Float32Array(this.n); for (let i = 0; i < this.n; i++) K[i] = k(p.fromBufferAttribute(P, i), i);
    for (let it = 0; it < iters; it++) {
      const a = N.array, b = a.slice();
      for (let i = 0; i < this.n; i++) {
        if (K[i] <= 0) continue; let x = 0, y = 0, z = 0; const nb = this.nb[i];
        for (const j of nb) { x += a[j * 3]; y += a[j * 3 + 1]; z += a[j * 3 + 2]; }
        const w = K[i] * 0.6; x = lerp(a[i * 3], x / nb.length, w); y = lerp(a[i * 3 + 1], y / nb.length, w); z = lerp(a[i * 3 + 2], z / nb.length, w);
        const l = Math.hypot(x, y, z) || 1; b[i * 3] = x / l; b[i * 3 + 1] = y / l; b[i * 3 + 2] = z / l;
      }
      a.set(b);
    }
  }
  shells() {
    if (this.comp) return this.comp;
    const comp = new Int32Array(this.n).fill(-1); let k = 0;
    for (let i = 0; i < this.n; i++) { if (comp[i] >= 0) continue; const st = [i]; comp[i] = k; while (st.length) { const a = st.pop(); for (const b of this.nb[a]) if (comp[b] < 0) { comp[b] = k; st.push(b); } } k++; }
    return (this.comp = comp);
  }
  /** Bend normals near a seam toward those of the main shell. */
  graft(k) {
    const N = this.geo.attributes.normal, P = this.geo.attributes.position, p = new THREE.Vector3(), n = new THREE.Vector3(), e = 0.006;
    const d = (x, y, z) => this.S.dist([p.x + x, p.y + y, p.z + z], 0);
    for (let i = 0; i < this.n; i++) {
      p.fromBufferAttribute(P, i); const w = k(p, i); if (w <= 0) continue;
      const b = new THREE.Vector3(d(e, 0, 0) - d(-e, 0, 0), d(0, e, 0) - d(0, -e, 0), d(0, 0, e) - d(0, 0, -e)).normalize();
      n.fromBufferAttribute(N, i).lerp(b, w).normalize(); N.setXYZ(i, n.x, n.y, n.z);
    }
  }
  ao(fn) { const A = this.geo.attributes.aAux, P = this.geo.attributes.position, p = new THREE.Vector3(); for (let i = 0; i < this.n; i++) A.setX(i, clamp(fn(A.getX(i), p.fromBufferAttribute(P, i), i))); }
  write() {
    const SI = this.geo.attributes.skinIndex.array, SW = this.geo.attributes.skinWeight.array, A = this.geo.attributes.aAux.array;
    this.w.forEach((m, i) => { const [ix, q] = pack(this.S, [...m]); SI.set(ix, i * 4); SW.set(q, i * 4); A[i * 4 + 3] = Math.round(clamp(this.line[i]) * 255); });
  }
}

function merge(geo, G) {
  const n0 = geo.attributes.position.count, n1 = G.n, n = n0 + n1;
  const cat = (name, T, size, src, norm, unit) => {
    const a = new T(n * size); a.set(geo.attributes[name].array);
    if (!src) a.fill(255, n0 * size);
    else if (unit) for (let i = 0; i < src.length; i++) a[n0 * size + i] = Math.round(clamp(src[i]) * 255);
    else a.set(src, n0 * size);
    geo.setAttribute(name, new THREE.BufferAttribute(a, size, norm));
  };
  cat('position', Float32Array, 3, G.pos); cat('normal', Float32Array, 3, G.nor);
  cat('skinIndex', Uint8Array, 4, G.si); cat('skinWeight', Uint8Array, 4, G.sw, true);
  cat('aAux', Uint8Array, 4, G.aux, true, true); cat('aP0', Uint8Array, 4, G.dat, true, true); cat('aP1', Uint8Array, 4, null, true);
  const I = new Uint16Array(geo.index.count + G.idx.length); I.set(geo.index.array);
  for (let i = 0; i < G.idx.length; i++) I[geo.index.count + i] = G.idx[i] + n0;
  geo.setIndex(new THREE.BufferAttribute(I, 1));
  geo.computeBoundingBox(); geo.computeBoundingSphere();
}

const outlines = new Map();
function outline(color) {
  if (outlines.has(color)) return outlines.get(color);
  const m = new THREE.MeshBasicMaterial({ color, side: THREE.BackSide });
  m.customProgramCacheKey = () => 'mew-outline';
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aAux;')
      .replace('#include <project_vertex>', `vec4 mvPosition = modelViewMatrix * vec4(transformed, 1.);
float wpx = clamp(max(-mvPosition.z, .1)*.002, .0011, .011)*aAux.w; mvPosition.xyz += normalize(normalMatrix * objectNormal)*wpx; mvPosition.z -= wpx*1.5;
gl_Position = projectionMatrix*mvPosition;`);
  };
  outlines.set(color, m); return m;
}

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
export class Twitch {
  constructor(gap = [2, 5], dur = 0.35) { this.gap = gap; this.dur = dur; this.wait = lerp(gap[0], gap[1], Math.random()) * 0.6; this.t = -1; this.side = 1; }
  step(dt) {
    if (this.t < 0) { if ((this.wait -= dt) < 0) { this.t = 0; this.side = Math.random() < 0.5 ? 1 : -1; } return 0; }
    this.t += dt / this.dur; if (this.t >= 1) { this.t = -1; this.wait = lerp(this.gap[0], this.gap[1], Math.random()); return 0; }
    return Math.sin(this.t * Math.PI);
  }
}

const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _d = new THREE.Vector3(), _s = new THREE.Vector3();
const _X = new THREE.Vector3(), _Y = new THREE.Vector3(), _Z = new THREE.Vector3();
const _e = new THREE.Vector3(), _g = new THREE.Vector3(), _h = new THREE.Vector3();
const _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _m = new THREE.Matrix4(), _m2 = new THREE.Matrix4();

/** Quaternion whose +Y runs along dir and whose +Z leans toward pole. */
function frameQ(out, dir, pole) {
  _Y.copy(dir).normalize(); _X.crossVectors(_Y, pole); if (_X.lengthSq() < 1e-10) _X.set(1, 0, 0); _X.normalize(); _Z.crossVectors(_X, _Y);
  return out.setFromRotationMatrix(_m2.makeBasis(_X, _Y, _Z));
}

/** Matrix of a bone in the space of the pivot's parent (the creature's own space). */
export function bodyMat(ctx, b, out) {
  out.identity(); const top = ctx.pivot.parent;
  for (; b && b !== top; b = b.parent) { b.updateMatrix(); out.premultiply(b.matrix); }
  return out;
}

// ---------- tail ----------
/**
 * Resample a path into n+1 evenly spaced points. Points past the second are scaled about it
 * until the path spans `len`; with `keep`, that many trailing points stay put and the middle stretches.
 */
export function resample(pts, n, len, keep = 0) {
  let P = pts.map(V); const o = P[1].clone(), m = P.length - keep;
  for (let it = 0; it < 12; it++) {
    const L = curve(P).getLength(), fixed = P[0].distanceTo(P[1]), k = (len - fixed) / (L - fixed);
    if (keep) P = P.map((p, i) => { if (i < 2 || i >= m) return p; const w = Math.sin((Math.PI * (i - 1)) / (m - 1)); const s = 1 + (k - 1) * 1.8 * w; return new THREE.Vector3(p.x * s, p.y, p.z * s); });
    else P = P.map((p, i) => (i < 2 ? p : p.clone().sub(o).multiplyScalar(k).add(o)));
  }
  const c = curve(P);
  let out = []; for (let i = 0; i <= n; i++) out.push(c.getPointAt(i / n));
  // relax tight bends
  for (let it = 0; it < 3; it++) out = out.map((p, i) => (i < 2 || i === n ? p : p.clone().lerp(out[i - 1].clone().add(out[i + 1]).multiplyScalar(0.5), 0.5)));
  // equal links, so every shape of one tail agrees
  const seg = len / n, res = [out[0].clone()];
  for (let i = 1; i <= n; i++) res.push(out[i].clone().sub(out[i - 1]).setLength(seg).add(res[i - 1]));
  return res;
}

function carryUp(u, d, n, k) {
  u.addScaledVector(d, -u.dot(d)); if (u.lengthSq() < 1e-8) u.set(0, 1, 0).addScaledVector(d, -d.y); u.normalize();
  if (k > 0) {
    _s.copy(n).addScaledVector(d, -n.dot(d));
    if (_s.lengthSq() > 1e-4) { _s.normalize(); u.lerp(_s, k); if (u.lengthSq() < 1e-6) u.copy(_s); u.normalize(); }
  }
}
/** Reference normals carried along a tail; `face` ({ n, k(t) }) turns the tip's flat side. */
export function tailUps(P, up, face) {
  const u = V(up).normalize(), d = new THREE.Vector3(), out = [];
  for (let i = 0; i < P.length - 1; i++) { d.subVectors(P[i + 1], P[i]).normalize(); carryUp(u, d, face?.n, face ? face.k(i / (P.length - 1)) : 0); out.push(u.clone()); }
  return out;
}

/**
 * A tail of n bones driven by a simulated chain of points in creature space.
 * Shapes are lists of n+1 points in bind space. Each frame the caller blends shapes into `goal`.
 */
export class Tail {
  constructor(ctx, bones, bind, up, { stiff = [200, 30], drag = 0.6, follow = 0.4, radius = () => 0.015, face = null, bend = () => 0.8 } = {}) {
    Object.assign(this, { ctx, bones, stiff, drag, follow, face });
    const n = (this.n = bones.length);
    this.len = []; for (let i = 0; i < n; i++) this.len.push(bind[i].distanceTo(bind[i + 1]));
    this.P = bind.map(V); this.O = bind.map(() => new THREE.Vector3()); this.vel = bind.map(() => new THREE.Vector3()); this.T = bind.map(V); this.T0 = bind.map(V); this.goal = bind.map(V);
    this.rad = bind.map((_, i) => radius(i / n));
    this.bend = bind.map((_, i) => bend(i / n));
    this.inv = []; this.up = V(up).normalize();
    const ups = tailUps(bind, this.up, face);
    for (let i = 0; i < n; i++) this.inv.push(frameQ(new THREE.Quaternion(), _a.subVectors(bind[i + 1], bind[i]), ups[i]).invert());
    this.faceN = new THREE.Vector3();
    this.M = new THREE.Matrix4(); this.iM = new THREE.Matrix4();
    this.q = new THREE.Quaternion(); this.fresh = true; this.colliders = [];
  }
  /** Start a new goal from a shape. */
  set(shape) { for (let i = 0; i <= this.n; i++) this.goal[i].copy(shape[i]); }
  /**
   * Blend toward another shape link by link, so the tail keeps its length.
   * `lag` lets the change travel from the root to the tip.
   */
  mix(shape, w, lag = 0) {
    if (w <= 0.001) return; if (w >= 0.999) return this.set(shape);
    const g = this.goal; _c.copy(g[0]);
    for (let i = 1; i <= this.n; i++) {
      const k = lag ? smooth(0, 1, w * (1 + lag) - (lag * i) / this.n) : w;
      _a.subVectors(g[i], _c).normalize(); _c.copy(g[i]);
      _b.subVectors(shape[i], shape[i - 1]).normalize();
      _q.setFromUnitVectors(_a, _b); _q2.identity().slerp(_q, k); _a.applyQuaternion(_q2);
      g[i].copy(g[i - 1]).addScaledVector(_a, this.len[i - 1]);
    }
  }
  /** Travelling wave across the goal. */
  wave(ph, amp, freq = 5, from = 0.1) {
    if (amp <= 0.001) return;
    const g = this.goal; _c.copy(g[0]); _b.copy(this.up);
    for (let i = 0; i < this.n; i++) {
      const t = i / this.n, k = amp * smooth(from, 0.6, t);
      _a.subVectors(g[i + 1], _c).normalize(); _c.copy(g[i + 1]);
      _b.addScaledVector(_a, -_b.dot(_a)); if (_b.lengthSq() < 1e-8) _b.set(1, 0, 0); _b.normalize();
      _d.crossVectors(_a, _b);
      _a.addScaledVector(_b, Math.sin(ph - t * freq) * k).addScaledVector(_d, Math.sin(ph * 0.71 - t * freq * 0.8 + 1.3) * k * 0.8).normalize();
      g[i + 1].copy(g[i]).addScaledVector(_a, this.len[i]);
    }
  }
  /**
   * Advance the simulation. M maps bind space to creature space.
   * Each link carries a springy offset from its goal, fed by the goal's motion and shared with its neighbours.
   * o.carry: share of the goal's motion taken rigidly. o.drift: creature-space shift of the world (inertia of travel).
   * o.floor: lowest y. o.gain scales stiffness. o.settle lays the tail on the floor.
   */
  step(M, dt, { carry = this.follow, drift = null, floor = 0.0, gain = 1, settle = 0 } = {}) {
    const { n, P, vel, T, T0, O, goal, len } = this;
    for (let i = 0; i <= n; i++) T[i].copy(goal[i]).applyMatrix4(M);
    if (settle > 0) {
      for (let i = 2; i <= n; i++) T[i].y = lerp(T[i].y, floor + this.rad[i], settle * smooth(1, 5, i));
      for (let i = 1; i <= n; i++) T[i].y = Math.max(T[i].y, floor + this.rad[i]);
    } else {
      // a goal that would dip under the floor is flattened upward as a whole, keeping its length
      const y0 = T[0].y; let k = 1;
      for (let i = 1; i <= n; i++) { const fl = floor + this.rad[i] + 0.08; if (T[i].y < fl && y0 > fl) k = Math.min(k, (y0 - fl) / (y0 - T[i].y)); }
      if (k < 1) {
        for (let i = 1; i <= n; i++) if (T[i].y < y0) T[i].y = y0 + (T[i].y - y0) * k;
        _c.copy(T[0]);
        for (let i = 1; i <= n; i++) { _a.subVectors(T[i], _c).normalize(); _c.copy(T[i]); T[i].copy(T[i - 1]).addScaledVector(_a, len[i - 1]); }
      }
      for (let i = 1; i <= n; i++) T[i].y = Math.max(T[i].y, floor + this.rad[i]);
    }
    if (this.fresh || T[0].distanceToSquared(T0[0]) > 1) {
      for (let i = 0; i <= n; i++) { T0[i].copy(T[i]); O[i].set(0, 0, 0); vel[i].set(0, 0, 0); }
      this.fresh = false;
    } else if (dt > 0) {
      const sub = Math.max(1, Math.ceil(dt / 0.0125)), h = dt / sub;
      for (let i = 1; i <= n; i++) {
        const t = i / n, w = smooth(0, 0.4, t);
        _a.subVectors(T[i], T0[i]).clampLength(0, 4 * dt);
        O[i].addScaledVector(_a, -(1 - carry) * w);
        if (drift) O[i].addScaledVector(drift, w);
      }
      for (let s = 0; s < sub; s++) {
        for (let i = 1; i <= n; i++) {
          const k = lerp(this.stiff[0], this.stiff[1], Math.sqrt(i / n)) * gain, c = 2 * Math.sqrt(k) * this.drag;
          vel[i].addScaledVector(O[i], -k * h).multiplyScalar(Math.exp(-c * h));
          O[i].addScaledVector(vel[i], h);
        }
        // share offsets and velocities along the chain so motion flows down it
        for (let i = 1; i < n; i++) {
          _a.addVectors(O[i - 1], O[i + 1]).multiplyScalar(0.5); O[i].lerp(_a, 0.3);
          _a.addVectors(vel[i - 1], vel[i + 1]).multiplyScalar(0.5); vel[i].lerp(_a, 0.3);
        }
        O[n].lerp(O[n - 1], 0.3); vel[n].lerp(vel[n - 1], 0.3);
      }
      for (let i = 1; i <= n; i++) O[i].clampLength(0, 0.03 + 0.3 * (i / n));
    }
    for (let i = 0; i <= n; i++) T0[i].copy(T[i]);
    // rebuild the chain from the goal's directions, leaning toward the offset points
    P[0].copy(T[0]);
    for (let i = 1; i <= n; i++) {
      const L = len[i - 1];
      _g.subVectors(T[i], T[i - 1]).normalize();
      _b.addVectors(T[i], O[i]).sub(P[i - 1]).addScaledVector(_g, -L).multiplyScalar(0.35).clampLength(0, L * 0.7);
      if (_b.y < 0 && settle <= 0) _b.y *= smooth(0.02, 0.2, P[i - 1].y - floor - this.rad[i]);
      _a.copy(_g).multiplyScalar(L).add(_b).normalize();
      let lim = this.bend[i - 1];
      if (i > 1) { _e.subVectors(P[i - 1], P[i - 2]).normalize(); if (settle > 0) lim = Math.max(lim, _h.subVectors(T[i - 1], T[i - 2]).angleTo(_g)); this.limit(lim); }
      P[i].copy(P[i - 1]).addScaledVector(_a, L);
      if (this.collide(i)) {
        _a.subVectors(P[i], P[i - 1]).normalize();
        if (i > 1) this.limit(lim);
        P[i].copy(P[i - 1]).addScaledVector(_a, L);
      }
      this.ground(P, i, floor + this.rad[i]);
    }
    this.place(M);
  }
  /** Lay link i, running along _a, onto the floor if its end dips below. */
  ground(P, i, fl) {
    if (P[i].y >= fl) return;
    const L = this.len[i - 1], o = P[i - 1];
    const dy = clamp(fl - o.y, -L, L), hl = Math.sqrt(Math.max(0, L * L - dy * dy));
    let x = _a.x, z = _a.z;
    if (i > 1) { x += (o.x - P[i - 2].x) / L * 0.5; z += (o.z - P[i - 2].z) / L * 0.5; }
    const l = Math.hypot(x, z) || 1;
    P[i].set(o.x + (x / l) * hl, Math.max(fl, o.y + dy), o.z + (z / l) * hl);
  }
  /** Keep the direction _a within `lim` radians of the previous link _e. */
  limit(lim) {
    const ang = _e.angleTo(_a);
    if (ang <= lim) return;
    _q.setFromUnitVectors(_e, _a); _q2.identity().slerp(_q, lim / ang); _a.copy(_e).applyQuaternion(_q2);
  }
  collide(i) {
    if (i < 3) return false; const p = this.P[i], r = this.rad[i]; let hit = false;
    for (const c of this.colliders) {
      _c.subVectors(p, c.c); const d = _c.length(), R = c.r + r;
      if (d < R && d > 1e-5) { p.copy(c.c).addScaledVector(_c, R / d); hit = true; }
    }
    return hit;
  }
  /** Bones are siblings under one parent, so each is placed directly. */
  place(M) {
    const { n, P, bones } = this, par = bones[0].parent;
    bodyMat(this.ctx, par, this.M); this.iM.copy(this.M).invert();
    this.M.decompose(_s, this.q, _c); _q2.copy(this.q).invert();
    _q.setFromRotationMatrix(_m.extractRotation(M));
    const u = _d.copy(this.up).applyQuaternion(_q), F = this.face;
    if (F) this.faceN.copy(F.n).applyQuaternion(_q);
    for (let i = 0; i < n; i++) {
      _a.subVectors(P[i + 1], P[i]).normalize();
      carryUp(u, _a, F && this.faceN, F ? F.k(i / n) : 0);
      const b = bones[i];
      b.position.copy(P[i]).applyMatrix4(this.iM);
      frameQ(b.quaternion, _a, u).multiply(this.inv[i]).premultiply(_q2);
    }
  }
}

/** Smooth weights along a chain of n equal segments. */
export function chainW(names, t, root, rootLen = 0.04) {
  const n = names.length, x = clamp(t * n - 0.5, 0, n - 1.0001), i = Math.floor(x), k = x - i;
  const w = [[names[i], 1 - k], [names[i + 1], k]];
  if (root && t < rootLen) { const r = 1 - smooth(0, rootLen, t); return [[root, r], [names[i], (1 - k) * (1 - r)], [names[i + 1], k * (1 - r)]]; }
  return w;
}

// ---------- ground contact ----------
const DIRS = [new THREE.Vector3(0, -1, 0), new THREE.Vector3(0, 1, 0)];
for (let i = 0; i < 32; i++) { const y = 1 - (2 * (i + 0.5)) / 32, r = Math.sqrt(1 - y * y), a = i * 2.39996; DIRS.push(new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r)); }
function probes(geo, bones, skip) {
  const P = geo.attributes.position, SI = geo.attributes.skinIndex, SW = geo.attributes.skinWeight;
  const best = bones.map(() => DIRS.map(() => ({ d: -1e9, i: -1 }))), v = new THREE.Vector3();
  for (let i = 0; i < P.count; i++) {
    if (SW.getX(i) < 0.5 || skip(bones[SI.getX(i)].name)) continue; const B = best[SI.getX(i)]; v.fromBufferAttribute(P, i);
    for (let k = 0; k < DIRS.length; k++) { const d = v.dot(DIRS[k]); if (d > B[k].d) { B[k].d = d; B[k].i = i; } }
  }
  return best.map((list, b) => ({ b, pts: [...new Set(list.map((x) => x.i))].filter((i) => i >= 0).map((i) => new THREE.Vector3().fromBufferAttribute(P, i).sub(bones[b].userData.bind)) })).filter((x) => x.pts.length);
}
/** Lowest point of the posed body. */
export function lowest(ctx) {
  const walk = (b, parent) => {
    b.updateMatrix(); b.userData.pm = (b.userData.pm || new THREE.Matrix4()).multiplyMatrices(parent, b.matrix);
    for (const c of b.children) if (c.isBone && !c.userData.skip) walk(c, b.userData.pm);
  };
  ctx.pivot.updateMatrix(); walk(ctx.bones[0], ctx.pivot.matrix);
  let lo = 1e9;
  for (const { b, pts } of ctx.mesh.geometry.userData.probes) { const e = ctx.bones[b].userData.pm.elements; for (const p of pts) { const y = e[1] * p.x + e[5] * p.y + e[9] * p.z + e[13]; if (y < lo) lo = y; } }
  return lo;
}

// ---------- effects ----------
const TRAIL = 14;
const FX_VS = /* glsl */`
attribute vec2 aC; attribute vec4 aI;
uniform vec4 uA; // time, sparkle, psychic, bubble
uniform vec4 uB; // centre xyz, aura
uniform vec4 uC; // cast point xyz, cast
uniform vec3 uF; // cast direction
uniform vec4 uT[${TRAIL}];
varying vec2 vC; varying vec4 vI; varying float vK;
void main(){
  float S = length(modelMatrix[0].xyz), t = uA.x, k = aI.x;
  vec3 c = uB.xyz; float sz = 0.; vK = 0.; float push = 0.; vI = aI; vC = aC;
  if (k < .5) { // aura behind the body
    sz = .62 + .1*uA.z; vK = uB.w; push = -.32;
  } else if (k < 1.5) { // drifting glints
    float ph = t*(.32+aI.y*.25)+aI.z*7.; float l = fract(ph), cyc = floor(ph);
    float h1 = hdHash(vec2(cyc, aI.y*91.)), h2 = hdHash(vec2(aI.z*57., cyc+3.));
    float a = h1*6.2832 + t*.35, r = .3+.2*h2;
    c += vec3(cos(a)*r, (aI.y-.55)*.75 + l*.16, sin(a)*r*.8);
    float on = smoothstep(aI.w*.9, aI.w*.9+.12, uA.y);
    float tw = sin(l*3.14159); sz = (.022+.026*h2)*tw*tw*(1.+uA.z*.5); vK = on;
    vI.y = h1; vI.z = l;
  } else if (k < 2.5) { // trail left by the tail tip
    vec4 T = uT[int(aI.y+.5)]; c = T.xyz; float l = T.w;
    c += vec3(sin(aI.z*40.), cos(aI.w*30.)-.5, sin(aI.w*50.))*.07*l;
    sz = (.018+.022*aI.z)*(1.-l)*smoothstep(0.,.1,l); vK = step(l, .999)*smoothstep(0.,.08,l); vI.y = aI.z; vI.z = l;
  } else if (k < 3.5) { // bubble
    float b = uA.w; sz = .5*b*(1.+.015*sin(t*9.)); vK = smoothstep(0.,.3,b);
  } else if (k < 4.5) { // psychic rings around the body
    float l = fract(t*1.1+aI.y); sz = mix(.3,.6,l); vK = uA.z*sin(l*3.14159)*.55; push = -.2; vI.z = l;
  } else { // rings leaving the cast point
    float l = fract(t*2.+aI.y); c = uC.xyz + uF*(.02+l*.3); sz = mix(.05,.14,l); vK = uC.w*sin(l*3.14159)*.8; push = .05; vI.z = l;
  }
  vec4 mv = modelViewMatrix*vec4(c,1.);
  mv.xy += aC*sz*S; mv.z += push*S;
  if (vK < .005) mv = vec4(0.,0.,10.,1.);
  gl_Position = projectionMatrix*mv;
}`;
const FX_FS = /* glsl */`
uniform vec4 uA; uniform vec3 uC0, uC1; uniform float uFade;
varying vec2 vC; varying vec4 vI; varying float vK;
void main(){
  float k = vI.x, r = length(vC), a = 0., occ = 0.; vec3 c = uC0;
  if (k < .5) {
    float g = max(1.-r,0.); a = g*g*.4*vK; c = mix(uC0, uC1, g); occ = .12;
  } else if (k < 2.5) {
    float an = vI.y*1.2 + vI.z*.8; vec2 q = abs(mat2(cos(an),sin(an),-sin(an),cos(an))*vC);
    float d = sqrt(q.x)+sqrt(q.y);
    float star = 1.-smoothstep(.62,.9,d), halo = max(1.-r,0.); halo *= halo*.45;
    a = (star*.95+halo)*vK; c = mix(mix(uC0,uC1,vI.y), vec3(1.6), star*.55)*1.25; occ = .45*star;
  } else if (k < 3.5) {
    if (r > 1.) discard;
    float an = atan(vC.y, vC.x);
    float rim = smoothstep(.68,.98,r); rim = rim*rim;
    float edge = 1.-smoothstep(.0,.025,abs(r-.965));
    vec3 irid = .5+.5*cos(6.2832*(vec3(0.,.33,.67)+an*.32+r*1.5+uA.x*.25));
    c = mix(uC0, irid*1.2, .22);
    vec2 h = vC-vec2(-.42,.5); float hl = (1.-smoothstep(.03,.08,abs(length(vC)-.78)))*(1.-smoothstep(.12,.34,length(h)));
    float hl2 = 1.-smoothstep(.03,.07,length(vC-vec2(-.66,.2)));
    a = (.035+rim*.3+edge*.4+hl*.8+hl2*.7)*vK; c = mix(c, vec3(1.4), max(hl,hl2)); occ = .3;
  } else {
    float d = abs(r-.86); a = ((1.-smoothstep(.0,.03,d)) + (1.-smoothstep(0.,.12,d))*.3)*vK*step(r,1.)*.8;
    c = mix(uC0, uC1, vI.z)*1.3; occ = .3;
  }
  a *= uFade;
  gl_FragColor = vec4(c*a, min(a*occ,1.));
}`;

let fxGeo = null;
function getFxGeo() {
  if (fxGeo) return fxGeo;
  const c = [], info = [], idx = []; let n = 0;
  const quad = (k, a = 0, b = 0, d = 0) => { for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { c.push(x, y); info.push(k, a, b, d); } idx.push(n, n + 1, n + 2, n, n + 2, n + 3); n += 4; };
  const R = rng(151);
  quad(0);
  const m = Math.max(8, Math.round(22 * QUALITY.k));
  for (let i = 0; i < m; i++) quad(1, R(), R(), i / m);
  for (let i = 0; i < TRAIL; i++) quad(2, i, R(), R());
  quad(3);
  for (let i = 0; i < 2; i++) quad(4, i / 2);
  for (let i = 0; i < 4; i++) quad(5, i / 4);
  fxGeo = new THREE.BufferGeometry();
  // Zeroed positions keep the cards invisible should another material be substituted.
  fxGeo.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(n * 3), 3));
  fxGeo.setAttribute('aC', new THREE.Float32BufferAttribute(c, 2));
  fxGeo.setAttribute('aI', new THREE.Float32BufferAttribute(info, 4));
  fxGeo.setIndex(idx); fxGeo.boundingBox = new THREE.Box3(new THREE.Vector3(), new THREE.Vector3()); fxGeo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 0.01);
  return fxGeo;
}

/** Sparkles, aura, bubble and psychic rings in one draw call, in the space of the mesh's parent. */
export function makeFx(c0, c1) {
  const trail = Array.from({ length: TRAIL }, () => new THREE.Vector4(0, 0, 0, 1));
  const u = { uA: { value: new THREE.Vector4() }, uB: { value: new THREE.Vector4() }, uC: { value: new THREE.Vector4() }, uF: { value: new THREE.Vector3(0, 0, 1) }, uT: { value: trail },
    uC0: { value: new THREE.Color().setRGB(...c0) }, uC1: { value: new THREE.Color().setRGB(...c1) }, uFade: { value: 1 } };
  const mat = shader({ uniforms: u, vertexShader: FX_VS, fragmentShader: FX_FS, transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor });
  const mesh = new THREE.Mesh(getFxGeo(), mat); mesh.frustumCulled = false; mesh.raycast = () => {}; mesh.renderOrder = 8; mesh.name = 'mew-fx';
  let next = 0, acc = 0;
  return {
    mesh, u,
    emit(p, dt, rate, drift) {
      for (const T of trail) if (T.w < 1) { T.w = Math.min(1, T.w + dt * 1.5); if (drift) { T.x += drift.x; T.y += drift.y; T.z += drift.z; } }
      if (rate > 0.05) { acc += dt * rate * 22; while (acc >= 1) { acc -= 1; trail[next].set(p.x, p.y, p.z, 0); next = (next + 1) % TRAIL; } }
    },
    flash(col, v) { u.uFade.value = v > 1 ? 0 : 1; },
    dispose() { mat.dispose(); },
  };
}

/**
 * Wrap creature(). Extra def fields:
 *  look / lookShiny: { iris:[c,c2,c3], line, ao, glow, shade, outline }
 *  skin(skin, S), extra(G, S), rig(ctx, S) -> { pose(ctx), flash, dispose }
 */
export function mon(def) {
  let G = null, S0 = null;
  const build = def.build;
  def.glslHead = HEAD + (def.glslHead || '');
  def.build = (S) => { S0 = S; build(S, def); if (def.extra) { G = new Geo(S); def.extra(G, S); } };
  const skip = def.noProbe || (() => false);
  // The kit does not say which clip it samples, so each clip reports itself when read.
  let seen = null;
  const A = def.anim;
  for (const cl of [...Object.values(A.clips || {}), ...Object.values(A.fast || {}), ...(A.fidgets || [])]) {
    for (const key of cl.keys) { const e = key.e; key.e = (t) => { seen = cl; return e(t); }; }
  }
  def.anim = { ...A, pose: (ctx) => {
    const cl = ctx.clip ? seen : null; seen = null;
    if (cl !== ctx.cur || (cl && ctx.k < ctx.k0)) { ctx.cur = cl; ctx.playId++; }
    ctx.k0 = ctx.k;
    ctx.rig?.pose?.(ctx);
  } };
  def.attach = (ctx) => {
    const geo = ctx.mesh.geometry;
    if (!geo.userData.ready) {
      const sk = new Skin(geo, S0); def.skin?.(sk, S0); sk.write();
      if (G) merge(geo, G);
      geo.userData.probes = probes(geo, ctx.bones, skip); geo.userData.ready = true;
    }
    for (const b of ctx.bones) if (skip(b.name)) b.userData.skip = true;
    ctx.mesh.boundingBox.copy(geo.boundingBox); ctx.mesh.boundingSphere.copy(geo.boundingSphere); ctx.mesh.boundingSphere.radius *= 1.8;
    const L = { ...def.look, ...(ctx.shiny ? def.lookShiny : null) }, u = ctx.u;
    u.uFx = { value: new THREE.Vector4() };
    if (L.iris) { u.uIris.value.set(L.iris[0]); u.uIris2.value.set(L.iris[1]); u.uIris3.value.set(L.iris[2]); }
    for (const [k, n] of [['line', 'uLine'], ['ao', 'uAO'], ['glow', 'uGlowC'], ['shade', 'uHdShade']]) if (L[k] !== undefined) u[n].value.set(L[k]);
    for (const o of ctx.pivot.children) if (o.isSkinnedMesh && o !== ctx.mesh) o.material = outline(L.outline);
    ctx.cur = null; ctx.playId = 0; ctx.k0 = 0;
    const rig = (ctx.rig = def.rig(ctx, S0));
    return { flash: (col, v) => rig.flash?.(col, v), dispose: () => rig.dispose?.() };
  };
  const m = creature(def), make = m.make;
  m.make = (shiny) => { const c = make(shiny); if (c && def.zoff !== undefined) c.zoff = def.zoff * (def.size || 1); return c; };
  return m;
}
