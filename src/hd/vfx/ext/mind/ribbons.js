import * as THREE from 'three';
import { shader } from '../../../shared.js';
import { PREMUL } from '../../mats.js';
import { vfxTex } from '../../tex.js';
import { V, clamp, ease, rand, seg } from '../../stage.js';
import { LIB, driver, MP } from './core.js';

export const R = { silk: 0, line: 1, staff: 2, prism: 3, smoke: 4, beam: 5, neon: 6, wisp: 7, air: 8 };

const VS = /* glsl */`
attribute vec4 aT; attribute vec4 aS; attribute vec4 aC; attribute vec4 aD; attribute vec4 aX;
varying vec4 vS; varying vec4 vC; varying vec4 vD; varying vec2 vL;
void main(){
  vec3 V = cameraPosition-position; float dist = length(V); V/=max(dist,1e-4);
  vec3 W = cross(aT.xyz, V); float l = length(W); W = l>1e-4 ? W/l : vec3(0.,1.,0.);
  float face = 1.;
  if (dot(aX.xyz,aX.xyz)>.1) W = aX.xyz;
  if (aX.w!=0.) { // twist the ribbon about its tangent
    vec3 B = cross(aT.xyz, W); float cs = cos(aX.w), sn = sin(aX.w);
    W = W*cs + B*sn; face = cs;
  }
  vS = aS; vC = aC; vD = aD; vL = vec2(uv.y, face);
  vS.w *= smoothstep(.4,1.8,dist);
  gl_Position = projectionMatrix*viewMatrix*vec4(position+W*aS.x*aT.w,1.);
}`;
const FS = LIB + /* glsl */`
varying vec4 vS; varying vec4 vC; varying vec4 vD; varying vec2 vL;
void main(){
  float x = vS.x, l = vS.y; int st = int(vS.z+.5); float I = vC.a; float ero = vD.a;
  vec3 c1 = vC.rgb, c2 = vD.rgb; float ax = abs(x); float L = vL.x;
  vec4 n = texture2D(uTex, vec2(x*.2+c1.g*3.1, L*.1-uTime*1.1));
  vec3 c = c1; float a = 0.; vec3 g = vec3(0.);
  float ends = smoothstep(0.,.1,l)*(1.-smoothstep(.93,1.,l));
  if (st==0) { // silk: translucent body, one bright hem, fine threads
    float f = (1.-ax) + (n.b-.5)*.25 - .12 - ero;
    float cov = aa(0.,f);
    float s = x*.5+.5;
    float back = step(vL.y, 0.);
    float hem = aa(.72, s)*cov;
    float thr = aa(.62, texture2D(uTex, vec2(x*.6+c1.r, L*.05-uTime*.8)).b);
    c = mix(c1, c2, smoothstep(.2,1.,s)*.7);
    c = mix(c, c1*.8+c2*.1, back*.5);
    c = mix(c, vec3(1.), hem*.45+thr*.15);
    a = cov*mix(.65,.95,max(hem, s*.6));
    g = c*cov*I*(.2+.4*hem+.15*thr);
  } else if (st==1) { // clean energy line
    float f = 1.-ax - ero*.8 - (n.b-.5)*ero;
    a = aa(.4,f);
    c = mix(c1, c2, aa(.72,f));
    g = (c1*smoothstep(0.,.7,f)*.55 + c2*a*.4)*I; a*=.88;
  } else if (st==2) { // five-line music staff
    float s = (x*.5+.5)*5.; float d = abs(fract(s)-.5);
    float ln = fill(d-.1);
    float wash = .2*(1.-ax*ax*.6);
    float keep = aa(0., n.r+.6-ero*1.7);
    c = mix(c1, c2, ln*.7); a = max(ln*.92, wash)*ends*keep; g = c1*(ln*.7+wash*.5)*I*ends*keep;
  } else if (st==3) { // prismatic ribbon
    float f = (1.-ax) + (n.b-.5)*.3 - .15 - ero;
    a = aa(0.,f);
    vec3 pc = spec(L*.07 - uTime*1.4 + x*.12 + c1.r);
    c = mix(pc, vec3(1.), aa(.6,f)*.7);
    g = pc*a*I*.6; a*=.92;
  } else if (st==4) { // shadow smoke: dark body, soft lit rim
    vec4 m = texture2D(uTex, vec2(x*.3+c2.r, L*.16-uTime*.7));
    float f = (1.-ax)*1.2 + (n.r-.5)*.8 + (m.b-.5)*.5 - .4 - ero;
    a = smoothstep(0.,.12,f);
    float rim = 1.-smoothstep(.05,.3,f);
    c = mix(c1, c1*2.2+c2*.08, aa(.55, f+(m.r-.5)*.5)*.6);
    c = mix(c, c2, rim*.85);
    g = c2*rim*a*I*.6; a*=.88;
  } else if (st==5) { // thick beam with flowing bands
    float f = (1.-ax) + (n.b-.5)*.3 - .12 - ero;
    a = aa(0.,f);
    float bands = fract(L*.3-uTime*4.+ax*.6);
    float k = f*1.2 + step(.6,bands)*.12;
    c = mix(c1, c2, aa(.4,k)); c = mix(c, vec3(1.), aa(.75,k));
    g = c*a*I*.5; a*=.95;
  } else if (st==6) { // neon stroke with a deeper outline for contrast
    float f = 1.-ax-ero;
    a = aa(.3,f);
    c = mix(c1*.45, c1, aa(.42,f)); c = mix(c, c2, aa(.7,f));
    g = c1*smoothstep(0.,.6,f)*I*.55; a*=.95;
  } else if (st==7) { // aura flame lick: l=0 at the root
    vec4 m = texture2D(uTex, vec2(x*.2+c2.g*2., L*.2-uTime*1.1));
    float f = (1.-ax)*1.2 + (m.r-.5)*.5 + (m.b-.5)*.25 - .3 - l*.4 - ero;
    a = aa(0.,f)*smoothstep(0.,.3,l);
    float rim = 1.-aa(.16,f);
    c = mix(c1, mix(c1,c2,.3), aa(.4,f)*.7);
    c = mix(c, c2, rim*.9);
    g = c2*rim*a*I*.6; a*=.88;
  } else { // airy wind streak
    float thr = texture2D(uTex, vec2(x*.5+c1.b*2., L*.06-uTime*1.5)).b;
    float f = (1.-ax)*.9 + (thr-.5)*.8 - .3 - ero;
    float cov = smoothstep(0.,.2,f);
    c = mix(c1, c2, smoothstep(.1,.6,f));
    a = cov*(.35+.5*smoothstep(.2,.7,f));
    g = c*cov*I*.35;
  }
  float o = vS.w*(1.-smoothstep(.92,1.,ax));
  gl_FragColor = outc(c, a*o, g*o);
}`;

let MAT;
const mat = () => (MAT ||= shader({ ...PREMUL, side: THREE.DoubleSide, vertexShader: VS, fragmentShader: FS, uniforms: { uTex: { value: vfxTex() } } }));
const batches = new WeakMap();
const MAXV = 9000;

class Batch {
  constructor(S) {
    const g = (this.geo = new THREE.BufferGeometry());
    const mk = (n, s) => { const b = new THREE.BufferAttribute(new Float32Array(MAXV * s), s); b.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, b); return b; };
    this.P = mk('position', 3); this.T = mk('aT', 4); this.S = mk('aS', 4); this.C = mk('aC', 4); this.D = mk('aD', 4); this.X = mk('aX', 4); this.U = mk('uv', 2);
    this.all = [this.P, this.T, this.S, this.C, this.D, this.X, this.U];
    this.I = new THREE.BufferAttribute(new Uint16Array(MAXV * 3), 1); this.I.setUsage(THREE.DynamicDrawUsage); g.setIndex(this.I);
    g.setDrawRange(0, 0);
    this.mesh = new THREE.Mesh(g, mat()); this.mesh.frustumCulled = false; this.mesh.renderOrder = 13;
    this.list = [];
    this.drv = driver(S, this.mesh, 1e9, (f, k, dt) => this.update(dt), () => { this.list.length = 0; g.dispose(); batches.delete(S); });
  }
  update(dt) {
    const P = this.P.array, T = this.T.array, S = this.S.array, C = this.C.array, D = this.D.array, X = this.X.array, U = this.U.array, I = this.I.array;
    let v = 0, ix = 0, n = 0; const L = this.list, N = L.length;
    for (let i = 0; i < N; i++) {
      const r = L[i]; r.t += dt;
      if (r.t >= r.life || r.dead) continue;
      L[n++] = r;
      if (r.t < 0) continue;
      const k = r.t / r.life;
      try { r.fn(r, k, r.t, dt); } catch (e) { console.error(e); r.dead = true; continue; }
      const a = clamp(r.a, 0, 1), b = clamp(r.b, 0, 1);
      if (b - a < 0.005 || r.op <= 0.01) continue;
      const seg = r.n;
      if (v + (seg + 1) * 2 > MAXV) continue;
      const pts = r.pts;
      for (let j = 0; j <= seg; j++) r.path(a + ((b - a) * j) / seg, pts[j], r);
      let len = a * r.len;
      const base = v;
      for (let j = 0; j <= seg; j++) {
        const p = pts[j], p0 = pts[Math.max(0, j - 1)], p1 = pts[Math.min(seg, j + 1)];
        if (j) len += p.distanceTo(pts[j - 1]);
        _t.subVectors(p1, p0); if (_t.lengthSq() < 1e-10) _t.set(0, 1, 0); else _t.normalize();
        const l = j / seg, u = a + (b - a) * l;
        const w = r.w * r.prof(l, u, r), tw = r.twist ? r.twist * (u * 6.283 + r.seed) + r.t * r.roll : 0;
        for (let s = 0; s < 2; s++, v++) {
          const i3 = v * 3, i4 = v * 4;
          P[i3] = p.x; P[i3 + 1] = p.y; P[i3 + 2] = p.z;
          T[i4] = _t.x; T[i4 + 1] = _t.y; T[i4 + 2] = _t.z; T[i4 + 3] = w;
          S[i4] = s ? 1 : -1; S[i4 + 1] = l; S[i4 + 2] = r.st; S[i4 + 3] = r.op;
          C[i4] = r.c1.r; C[i4 + 1] = r.c1.g; C[i4 + 2] = r.c1.b; C[i4 + 3] = r.I;
          D[i4] = r.c2.r; D[i4 + 1] = r.c2.g; D[i4 + 2] = r.c2.b; D[i4 + 3] = r.ero;
          if (r.axis) { X[i4] = r.axis.x; X[i4 + 1] = r.axis.y; X[i4 + 2] = r.axis.z; } else X[i4] = X[i4 + 1] = X[i4 + 2] = 0;
          X[i4 + 3] = tw;
          U[v * 2] = s; U[v * 2 + 1] = len + r.seed;
        }
        if (j < seg) { const q = base + j * 2; I[ix++] = q; I[ix++] = q + 1; I[ix++] = q + 2; I[ix++] = q + 1; I[ix++] = q + 3; I[ix++] = q + 2; }
      }
    }
    for (let i = N; i < L.length; i++) L[n++] = L[i];
    L.length = n;
    this.geo.setDrawRange(0, ix);
    if (ix) {
      for (const b of this.all) { b.clearUpdateRanges(); b.addUpdateRange(0, v * b.itemSize); b.needsUpdate = true; }
      this.I.clearUpdateRanges(); this.I.addUpdateRange(0, ix); this.I.needsUpdate = true;
    }
    if (!n && this.drv) this.drv.kill();
  }
}
const _t = V();

export const PROF = {
  comet: (l) => Math.pow(l, 0.7) * Math.sqrt(Math.min(1, (1 - l) / 0.12 + 0.05)),
  leaf: (l) => Math.pow(Math.max(0, Math.sin(Math.PI * l)), 0.7),
  flat: () => 1,
  lick: (l) => Math.pow(Math.max(0, Math.sin(Math.PI * Math.pow(l, 0.6))), 0.8),
  soft: (l) => Math.min(1, l * 8 + 0.3, (1 - l) * 8 + 0.3),
};

/**
 * Ribbon along path(u, out, r). By default a window of length `win` sweeps from 0 to 1.
 * Override with fn(r, k, t, dt) writing r.a, r.b, r.w, r.op, r.ero.
 */
export function ribbon(S, path, o = {}) {
  let B = batches.get(S);
  if (!B || B.drv.dead) { B = new Batch(S); batches.set(S, B); }
  const pal = o.pal || MP.psy, n = o.n || 40, win = o.win ?? 0.6, e = o.ease || ease.out;
  const st = o.st ?? R.silk;
  const r = { path, n, st, pts: Array.from({ length: n + 1 }, () => V()), t: -(o.delay || 0), life: o.life || 0.6, a: 0, b: 1, w: o.w ?? 0.2, w0: o.w ?? 0.2, op: o.op ?? 1, ero: 0,
    c1: new THREE.Color(o.c1 ?? (st === R.smoke || st === R.wisp ? pal[0] : pal[1])), c2: new THREE.Color(o.c2 ?? pal[2]), I: o.I ?? 0.8,
    prof: o.prof || PROF.comet, axis: o.axis || null, twist: o.twist || 0, roll: o.roll ?? 3, seed: rand(0, 20), len: o.len || 8, dead: false,
    fn: o.fn || ((r, k) => { const h = e(k) * (1 + win); r.a = h - win; r.b = h; r.ero = seg(k, 0.55, 1) * 0.8; }) };
  B.list.push(r); return r;
}

// ---- path builders ----
export const bez = (a, c, b) => (u, out) => { const s = 1 - u; return out.set(0, 0, 0).addScaledVector(a, s * s).addScaledVector(c, 2 * s * u).addScaledVector(b, u * u); };
export const bez3 = (a, c1, c2, b) => (u, out) => { const s = 1 - u; return out.set(0, 0, 0).addScaledVector(a, s * s * s).addScaledVector(c1, 3 * s * s * u).addScaledVector(c2, 3 * s * u * u).addScaledVector(b, u * u * u); };
export const line = (a, b) => (u, out) => out.lerpVectors(a, b, u);
export function basis(a, b) {
  const T = V().subVectors(b, a).normalize(); const X = V().crossVectors(Math.abs(T.y) > 0.95 ? V(1, 0, 0) : V(0, 1, 0), T).normalize(); const Y = V().crossVectors(T, X);
  return { T, X, Y };
}
// Helix around a base path running from a to b.
export function helix(base, a, b, r0, r1, turns, ph = 0, spin = 0) {
  const { X, Y } = basis(a, b);
  return (u, out, r) => { base(u, out, r); const an = ph + u * turns * Math.PI * 2 + (r ? r.t : 0) * spin, rr = r0 + (r1 - r0) * u; return out.addScaledVector(X, Math.cos(an) * rr).addScaledVector(Y, Math.sin(an) * rr); };
}
