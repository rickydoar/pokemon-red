import * as THREE from 'three';
import { shader, QUALITY } from '../../../shared.js';
import { PREMUL, COMMON } from '../../mats.js';
import { V, rand, clamp, rdir, TAU } from '../../stage.js';
import { fx, own, EP } from './core.js';

// Every live lightning stroke on a stage is drawn as one camera-facing ribbon batch.
const MAXV = 12000;
const VS = /* glsl */`
attribute vec3 aT; attribute vec4 aD; attribute vec4 aC; attribute vec3 aC2;
varying vec4 vD; varying vec4 vC; varying vec3 vC2;
void main(){
  vec3 V = cameraPosition-position; float dist = length(V); V /= max(dist,1e-4);
  vec3 W = cross(aT, V); float l = length(W); W = l>1e-4 ? W/l : vec3(1.,0.,0.);
  float w = max(aD.y, dist*.004);
  vD = aD; vC = aC; vC2 = aC2;
  gl_Position = projectionMatrix*viewMatrix*vec4(position + W*aD.x*w*3.*aD.w, 1.);
}`;
const FS = COMMON + /* glsl */`
varying vec4 vD; varying vec4 vC; varying vec3 vC2;
void main(){
  float x = abs(vD.x)*3.;
  float body = aa(0., 1.-x);
  float mid = aa(0., .82-x);
  float hot = aa(0., .55-x);
  float core = aa(0., .36-x);
  // amber rim, saturated body, white-hot core: stays legible against bright skies
  vec3 c = vC.rgb; c = mix(c, vC2, mid); c = mix(c, mix(vC2, vec3(1.), .55), hot); c = mix(c, vec3(1.), core);
  float halo = max(0., 1.-x/3.); halo = halo*halo*halo;
  float o = vC.a;
  vec3 g = (mix(vC.rgb,vC2,.5)*halo*.7*(1.-body*.6) + vC2*body*.3 + vec3(1.,.97,.85)*core*1.1)*vD.z;
  gl_FragColor = outc(c, body*o, g*o);
}`;
let MAT;

class Bolts {
  constructor(S) {
    this.S = S; this.list = []; this.driver = null;
    const g = new THREE.BufferGeometry(), mk = (n, s) => { const a = new THREE.BufferAttribute(new Float32Array(MAXV * s), s).setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, a); return a; };
    this.P = mk('position', 3); this.T = mk('aT', 3); this.D = mk('aD', 4); this.C = mk('aC', 4); this.C2 = mk('aC2', 3);
    const idx = new Uint16Array(MAXV * 3); this.I = new THREE.BufferAttribute(idx, 1).setUsage(THREE.DynamicDrawUsage); g.setIndex(this.I);
    MAT ||= shader({ ...PREMUL, side: THREE.DoubleSide, vertexShader: VS, fragmentShader: FS });
    this.mesh = new THREE.Mesh(g, MAT); this.mesh.frustumCulled = false; this.mesh.renderOrder = 24;
  }
  add(b) {
    this.list.push(b);
    if (!this.driver || this.driver.dead) { this.S.root.add(this.mesh); this.driver = fx(this.S, 1e6, (k, dt) => this.tick(dt), () => { this.list.length = 0; this.mesh.removeFromParent(); }); }
    return b;
  }
  tick(dt) {
    if (!this.driver) return;
    this.nv = 0; this.ni = 0;
    this.list = this.list.filter((b) => {
      if (b.dead) return false;
      b.t += dt; if (b.t < 0) return true;
      if (b.t >= b.life) { b.dead = true; return false; }
      b.step(dt); for (const s of b.strokes) this.emit(b, s);
      return true;
    });
    const g = this.mesh.geometry; g.setDrawRange(0, this.ni);
    for (const a of [this.P, this.T, this.D, this.C, this.C2]) { a.clearUpdateRanges(); a.addUpdateRange(0, Math.max(a.itemSize, this.nv * a.itemSize)); a.needsUpdate = true; }
    this.I.clearUpdateRanges(); this.I.addUpdateRange(0, Math.max(3, this.ni)); this.I.needsUpdate = true;
    if (!this.list.length) this.driver.kill();
  }
  emit(b, s) {
    const pts = s.pts, n = pts.length; if (n < 2 || this.nv + n * 2 > MAXV) return;
    const P = this.P.array, T = this.T.array, D = this.D.array, C = this.C.array, C2 = this.C2.array, I = this.I.array, v0 = this.nv;
    let prev = false;
    for (let i = 0; i < n; i++) {
      const u = i / (n - 1), along = s.u0 + (s.u1 - s.u0) * u;
      const on = along >= b.tail - 1e-4 && along <= b.head + 1e-4;
      const p = pts[i];
      let a = pts[Math.max(0, i - 1)], c = pts[Math.min(n - 1, i + 1)];
      if (b.o.loop) { if (i === 0) a = pts[n - 2]; if (i === n - 1) c = pts[1]; }
      _t0.subVectors(p, a); _t1.subVectors(c, p);
      const l0 = _t0.length(), l1 = _t1.length();
      if (l0 > 1e-6) _t0.divideScalar(l0); if (l1 > 1e-6) _t1.divideScalar(l1);
      _tm.addVectors(_t0, _t1);
      let miter = 1;
      if (l0 > 1e-6 && l1 > 1e-6) { const tl = _tm.length(); if (tl > 1e-4) miter = Math.min(1.8, 2 / Math.max(tl, 0.5)); else _tm.copy(_t1); }
      let w = b.w * s.w * b.wk;
      if (s.taper) w *= 1 - u * 0.92;
      else { w *= b.prof ? b.prof(u) : 1; if (b.ends) w *= Math.min(1, 0.2 + Math.min(u, 1 - u) * 6); }
      for (let j = 0; j < 2; j++) {
        const v = this.nv++, i3 = v * 3, i4 = v * 4;
        P[i3] = p.x; P[i3 + 1] = p.y; P[i3 + 2] = p.z;
        T[i3] = _tm.x; T[i3 + 1] = _tm.y; T[i3 + 2] = _tm.z;
        D[i4] = j ? 1 : -1; D[i4 + 1] = Math.max(w, 0.002); D[i4 + 2] = b.glow; D[i4 + 3] = miter;
        C[i4] = b.c1.r; C[i4 + 1] = b.c1.g; C[i4 + 2] = b.c1.b; C[i4 + 3] = b.op;
        C2[i3] = b.c2.r; C2[i3 + 1] = b.c2.g; C2[i3 + 2] = b.c2.b;
      }
      if (on && prev) { const q = v0 + i * 2; I[this.ni++] = q - 2; I[this.ni++] = q - 1; I[this.ni++] = q; I[this.ni++] = q - 1; I[this.ni++] = q + 1; I[this.ni++] = q; }
      prev = on;
    }
  }
}
const _t0 = V(), _t1 = V(), _tm = V();

const get = (x) => (typeof x === 'function' ? x() : x);

// Midpoint displacement offsets in a normalized 2D frame, kept between restrikes.
function offsets(levels, rough) {
  let o = [[0, 0], [0, 0]], amp = 1;
  for (let l = 0; l < levels; l++) {
    const r = [o[0]];
    for (let i = 1; i < o.length; i++) { const a = o[i - 1], b = o[i]; r.push([(a[0] + b[0]) / 2 + rand(-1, 1) * amp, (a[1] + b[1]) / 2 + rand(-1, 1) * amp], b); }
    o = r; amp *= rough;
  }
  return o;
}
// Bold anime zigzag: alternating kinks.
function zig(n) { const o = [[0, 0, 0]]; let s = rand() < 0.5 ? 1 : -1; for (let i = 1; i < n; i++) { o.push([s * rand(0.6, 1.2), rand(-0.2, 0.2), (0.3 + rand(0, 0.25)) / n]); s = -s; } o.push([0, 0, 0]); return o; }

class Bolt {
  constructor(a, b, o) {
    this.A = a; this.B = b; this.o = o;
    this.t = -(o.delay || 0); this.life = o.life || 0.3; this.w = o.w || 0.05;
    const pal = o.pal || EP.volt; this.c1 = new THREE.Color(pal[0]); this.c2 = new THREE.Color(pal[1]);
    this.glow = o.glow ?? 1; this.every = o.every ?? 0.06; this.next = 0; this.ends = o.ends ?? true; this.prof = o.prof;
    this.head = 1; this.tail = 0; this.op = 1; this.wk = 1; this.strokes = []; this.dead = false; this.cam = null;
  }
  kill() { this.dead = true; }
  regen() {
    const o = this.o, L = o.path ? 0 : get(this.A).distanceTo(get(this.B));
    this.jag = o.jag ?? Math.min(L * 0.16, o.maxJag ?? 1.6);
    const n = o.n || clamp(Math.round(L * 1.1), 4, 12);
    this.off = o.path ? Array.from({ length: (o.n || 24) + 1 }, () => [rand(-1, 1), rand(-1, 1), rand(-1, 1)]) : o.zig ? zig(n) : offsets(o.levels ?? (L > 6 ? 4 : 3), o.rough ?? 0.6);
    if (o.path && o.loop) this.off[this.off.length - 1] = this.off[0];
    this.br = [];
    const nb = Math.round((o.branches || 0) * Math.min(1, 0.4 + QUALITY.k * 0.6));
    for (let i = 0; i < nb; i++) this.br.push({ i: Math.floor(rand(0.12, 0.8) * (this.off.length - 1)), d: rdir(1), len: rand(0.18, 0.38) * (o.brLen || 1), off: offsets(2, 0.6) });
    this.fl = rand(0.75, 1.15);
  }
  step(dt) {
    const o = this.o, k = this.t / this.life;
    if (this.t >= this.next || !this.off) { this.regen(); this.next = this.t + this.every * rand(0.7, 1.3); }
    this.head = o.grow ? clamp(this.t / o.grow, 0, 1) : 1;
    this.tail = o.recede ? clamp((k - (1 - o.recede)) / o.recede, 0, 1) : 0;
    const fade = clamp((1 - k) / (o.fade ?? 0.4), 0, 1);
    this.wk = (0.35 + 0.65 * fade) * this.fl * (o.wk ? o.wk(k, this.t) : 1);
    this.op = Math.min(1, fade * 1.6) * (o.op ?? 1);
    const N = this.off.length, pts = [];
    if (o.path) {
      for (let i = 0; i < N; i++) { const u = i / (N - 1), p = o.path(u, V()), f = this.off[i], e = (o.loop ? 1 : Math.min(1, Math.min(u, 1 - u) * 5)) * (o.jag ?? 0.12); pts.push(p.set(p.x + f[0] * e, p.y + f[1] * e, p.z + f[2] * e)); }
      this.strokes = [{ pts, w: 1, u0: 0, u1: 1 }]; return;
    }
    const a = get(this.A), b = get(this.B), d = _d.subVectors(b, a), L = d.length();
    if (o.zig || o.planar) { // keep the kinks in the picture plane
      _x.crossVectors(d, _b.subVectors(this.cam.position, a)); if (_x.lengthSq() < 1e-6) _x.crossVectors(d, _X); _x.normalize();
    } else _x.crossVectors(d, Math.abs(d.y) > L * 0.9 ? _X : _Y).normalize();
    _y.crossVectors(_x, d).normalize();
    const ctl = o.ctl ? get(o.ctl) : null;
    for (let i = 0; i < N; i++) {
      const u = clamp(i / (N - 1) + (this.off[i][2] || 0), 0, 1), p = V();
      if (ctl) { const s = 1 - u; p.addScaledVector(a, s * s).addScaledVector(ctl, 2 * s * u).addScaledVector(b, u * u); } else p.lerpVectors(a, b, u);
      const e = this.jag * (o.zig ? Math.sqrt(Math.max(0, Math.sin(Math.PI * u))) : 1);
      p.addScaledVector(_x, this.off[i][0] * e).addScaledVector(_y, this.off[i][1] * e * (o.flat ?? 1));
      if (o.ground) p.y = Math.max(0.06, o.ground === true ? 0.08 : p.y);
      pts.push(p);
    }
    this.strokes = [{ pts, w: 1, u0: 0, u1: 1 }];
    for (const br of this.br) {
      const s = pts[br.i], len = L * br.len, dir = _b.copy(d).normalize().addScaledVector(br.d, 0.9).normalize(), q = [];
      for (let i = 0; i < br.off.length; i++) { const u = i / (br.off.length - 1), p = s.clone().addScaledVector(dir, len * u).addScaledVector(_x, br.off[i][0] * len * 0.25).addScaledVector(_y, br.off[i][1] * len * 0.25); if (p.y < 0.05) p.y = 0.05; q.push(p); }
      const u0 = br.i / (N - 1); this.strokes.push({ pts: q, w: 0.55, taper: true, u0, u1: Math.min(1, u0 + br.len) });
    }
  }
}
const _d = V(), _x = V(), _y = V(), _b = V(), _X = V(1, 0, 0), _Y = V(0, 1, 0);

/** Lightning from a to b (Vector3 or getter). o: w, life, delay, jag, branches, every, grow, recede, ctl, zig, path(u,out), loop, pal, glow. */
export function bolt(S, a, b, o = {}) { const B = new Bolt(a, b, o); B.cam = S.cam; return own(S, 'bolts', () => new Bolts(S)).add(B); }
export const arcPath = (S, path, o = {}) => bolt(S, null, null, { ...o, path });

/** A crackling loop around center c. */
export function loop(S, c, r, o = {}) {
  const q = o.quat || new THREE.Quaternion().setFromAxisAngle(_X, -Math.PI / 2), span = o.span || TAU, a0 = o.a0 || 0, full = span >= TAU - 0.01;
  const st = { r, a: a0 };
  const b = arcPath(S, (u, out) => { const a = st.a + u * span, rr = st.r * (o.wave ? 1 + Math.sin(u * o.wave * TAU + b.t * 18) * (o.amp ?? 0.07) : 1); return out.set(Math.cos(a) * rr, Math.sin(a) * rr, 0).applyQuaternion(q).add(get(c)); }, { n: o.n || Math.round(10 + r * 10 * (span / TAU)), loop: full, ends: !full, jag: o.jag ?? Math.min(0.2, 0.06 + r * 0.08), ...o });
  b.st = st; return b;
}

/** Short arcs crawling over a body. */
export function crackle(S, c, r, dur, o = {}) {
  const rate = (o.rate || 18) * Math.max(0.5, QUALITY.k), n = Math.max(1, Math.round(rate * dur));
  for (let i = 0; i < n; i++) S.after((i / n) * dur + rand(0, dur / n), () => {
    const p = get(c), d = rdir(1), e = d.clone().add(rdir(1.1)).normalize();
    const a = p.clone().addScaledVector(d, r * 0.75), b = p.clone().addScaledVector(e, r * (o.out ? rand(1.3, 1.9) : 1.05));
    a.y = Math.max(0.08, a.y); b.y = Math.max(0.08, b.y);
    bolt(S, a, b, { w: o.w || 0.035, life: rand(0.1, 0.18), levels: 3, jag: r * 0.22, pal: o.pal, ctl: p.clone().addScaledVector(d.add(e).normalize(), r * 1.4), glow: o.glow });
  });
}
