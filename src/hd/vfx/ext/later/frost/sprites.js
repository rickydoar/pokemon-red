import * as THREE from 'three';
import { QUALITY } from '../../../../shared.js';
import { PREMUL, shader } from '../../../mats.js';
import { vfxTex } from '../../../tex.js';
import { V, ease, rand, clamp } from '../../../stage.js';
import { LIB, driver } from '../../mind/core.js';
import { FLIB } from './core.js';

export const SP = { flake: 0, snow: 1, wisp: 2, chick: 3, what: 4, goo: 5, soul: 6, fog: 7, hail: 8, chip: 9, ember: 10 };

const VS = /* glsl */`
attribute vec4 iP; attribute vec4 iC; attribute vec4 iD; attribute vec4 iE;
varying vec2 vQ; varying vec4 vC; varying vec4 vD; varying vec4 vE;
void main(){
  vQ = position.xy; vC = iC; vD = iD; vE = iE;
  vec4 mv = viewMatrix*vec4(iP.xyz,1.);
  vC.a *= smoothstep(.6, 2.2, -mv.z);
  float c = cos(iD.z), s = sin(iD.z);
  vec2 q = position.xy*vec2(iE.y, iE.z);
  mv.xy += vec2(q.x*c-q.y*s, q.x*s+q.y*c)*iP.w;
  gl_Position = projectionMatrix*mv;
}`;

const FS = LIB + FLIB + /* glsl */`
varying vec2 vQ; varying vec4 vC; varying vec4 vD; varying vec4 vE;
void main(){
  int sh = int(vD.x+.5); float k = vD.y; float par = vD.w; float I = vE.x; float seed = vE.w;
  vec2 q = vQ; float r = length(q);
  vec3 base = vC.rgb; vec3 c = base; float a = 0.; vec3 g = vec3(0.);
  float box = 1.-smoothstep(.82,1.,max(abs(q.x),abs(q.y)));
  if (sh==0) { // snowflake
    float d = flakeD(q*1.15, .085)/1.15;
    float body = fill(d), outer = fill(d-.06);
    c = mix(base*vec3(.35,.6,1.), mix(base,vec3(1.),.75), body); a = max(body, outer*.6);
    g = base*(body*.35+exp(-r*4.)*.4)*I*box;
  } else if (sh==1) { // snow mote
    a = 1.-smoothstep(.35,.8,r);
    c = mix(base*vec3(.75,.85,1.), vec3(1.), smoothstep(-.4,.3,q.y-q.x*.4));
    g = base*a*I*.3;
  } else if (sh==2) { // little ghost flame
    float t = clamp((q.y+.7)/1.6, 0., 1.);
    float n = texture2D(uTex, vec2(q.x*.3, q.y*.25-uTime*.9)+seed*4.).r;
    float x = q.x - sin(t*5.-uTime*9.+seed*20.)*.22*t - (n-.5)*.4*t;
    float w = .5*sqrt(smoothstep(0.,.3,t))*pow(max(1.-t,0.),.9)*1.25;
    float f = w-abs(x) - k*.25 - (n-.5)*.2*t;
    f = min(f, (1.-t)*2.);
    a = aa(0.,f)*step(.001,t);
    c = mix(base*vec3(.7,.5,1.), base, aa(.08,f));
    c = mix(c, mix(base,vec3(1.),.6), aa(.2,f-t*.3));
    c = mix(c, vec3(1.), aa(.32,f-t*.5));
    g = c*a*I*.5 + base*exp(-length(q-vec2(0.,-.3))*3.)*.4*I*box;
  } else if (sh==3) { // dizzy chick
    float flap = sin(par)*.12;
    float body = length(q-vec2(0.,-.05))-.5;
    float tail = taper(q, vec2(-.35,0.), vec2(-.72,.18), .14, .05);
    float tuft = taper(q, vec2(0.,.4), vec2(.1,.68), .08, .03);
    float d = min(min(body,tail),tuft);
    float beak = taper(q, vec2(.42,-.02), vec2(.74,-.08), .13, .03);
    float wing = sdEll(rot(.4+flap*3.)*(q-vec2(-.12,-.14+flap*.4)), vec2(.26,.16));
    float all = min(d,beak);
    float outer = fill(all-.07), m = fill(d);
    vec3 ink = vec3(.35,.14,.02);
    c = ink;
    c = mix(c, vec3(1.,.35,.05), fill(beak));
    c = mix(c, mix(base*vec3(1.,.8,.6), base, aa(-.25,q.y-q.x*.2)), m);
    c = mix(c, base*vec3(1.,.62,.3), fill(wing)*m);
    c = mix(c, ink, fill(length(q-vec2(.2,.1))-.075));
    c = mix(c, vec3(1.,.4,.4), fill(length(q-vec2(.22,-.1))-.07)*.6);
    a = outer; g = base*m*I*.25;
  } else if (sh==4) { // question mark
    vec2 h = q-vec2(0.,.28);
    float arc = abs(length(h)-.27)-.12;
    arc = max(arc, -(min(-h.x, -h.y+.02)));
    float d = min(arc, sdSeg(q, vec2(.1,.03), vec2(0.,-.2))-.11);
    d = min(d, sdSeg(q, vec2(.2,.1), vec2(.05,-.02))-.11);
    d = min(d, length(q-vec2(0.,-.6))-.14);
    float m = fill(d), outer = fill(d-.09);
    c = mix(base*base*.4, mix(base, vec3(1.), aa(.2,q.y-q.x*.5)*.6), m); a = outer;
    g = base*(m*.4+exp(-max(d,0.)*8.)*.4)*I*box;
  } else if (sh==5) { // glossy droplet
    float d = smin(length(q-vec2(0.,-.22))-.42, sdSeg(q, vec2(0.,-.1), vec2(0.,.7))-.03, .35);
    float m = fill(d);
    c = mix(base*.75, base, aa(-.1,-q.x+q.y*.3));
    c = mix(c, vec3(1.), fill(sdEll(q-vec2(-.15,-.15), vec2(.08,.16))));
    c = mix(c, base*.5, (1.-fill(d+.06))*.6);
    a = m*.92; g = base*m*I*.3;
  } else if (sh==6) { // tiny lost soul
    vec2 p = q; p.x += sin(p.y*5.+uTime*8.+seed*9.)*.12*(1.-smoothstep(-.9,0.,p.y));
    float d = smin(length(p-vec2(0.,.25))-.45, taper(p, vec2(0.,.2), vec2(0.,-.85), .4, .02), .15);
    float m = fill(d);
    float eyes = fill(sdEll(vec2(abs(p.x)-.16, p.y-.28), vec2(.07,.12)));
    c = mix(mix(base,vec3(1.),.5), base, (1.-smoothstep(-.7,.3,p.y)));
    c = mix(c, base*.15, eyes);
    a = m*mix(.95,.3,(1.-smoothstep(-.85,0.,p.y)));
    g = base*(m*(1.-eyes)*.5+exp(-max(d,0.)*7.)*.4)*I*box;
  } else if (sh==7) { // soft fog
    vec4 n = texture2D(uTex, q*.32+seed*5.3+vec2(k*.15,0.));
    float f = 1.-r+(n.r-.5)*.7-k*.3;
    a = smoothstep(.05,.65,f)*(1.-smoothstep(.75,1.,r))*.75;
    c = mix(base*vec3(.78,.82,.98), base, smoothstep(-.6,.5,q.y+(n.r-.5)));
    g = base*a*I*.3;
  } else if (sh==8) { // hailstone
    vec2 p = hex6(q);
    float d = p.x-.6;
    a = fill(d);
    float sec = floor((atan(q.y,q.x+1e-6)+PI)/(TAU/3.));
    c = mix(base*.7, mix(base,vec3(1.),.7), sec*.5);
    c = mix(c, vec3(1.), fill(length(q-vec2(-.2,.25))-.15));
    g = base*a*I*.3;
  } else if (sh==9) { // ice chip
    vec2 p = q; p.x += p.y*.25;
    float d = max(abs(p.x)*1.9+abs(p.y)-.95, p.x*1.2-p.y*.5-.5);
    a = fill(d)*.95;
    c = mix(base*.75, mix(base,vec3(1.),.7), step(0.,p.x+p.y*.2));
    c = mix(c, vec3(1.), (1.-fill(d+.1))*.6);
    g = c*a*I*.5;
  } else { // glowing ember
    float core = fill(r-.28); float halo = max(0.,1.-r); halo*=halo;
    c = mix(base,vec3(1.),.6); a = core*.9; g = (base*halo+c*core*.5)*I;
  }
  gl_FragColor = outc(c, a*vC.a, g*vC.a);
}`;

let MAT;
const mat = () => (MAT ||= shader({ ...PREMUL, side: THREE.DoubleSide, vertexShader: VS, fragmentShader: FS, uniforms: { uTex: { value: vfxTex() } } }));
const batches = new WeakMap();

class Batch {
  constructor(S) {
    const max = (this.max = Math.round(700 * clamp(QUALITY.k, 0.6, 1.2)));
    const g = (this.geo = new THREE.InstancedBufferGeometry());
    g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    this.buf = ['iP', 'iC', 'iD', 'iE'].map((n) => { const b = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4); b.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, b); return b; });
    g.instanceCount = 0;
    this.mesh = new THREE.Mesh(g, mat()); this.mesh.frustumCulled = false; this.mesh.renderOrder = 22; this.mesh.userData.noReflect = true;
    this.list = [];
    this.drv = driver(S, this.mesh, 1e9, (f, k, dt) => this.update(dt), () => { this.list.length = 0; g.dispose(); batches.delete(S); });
  }
  update(dt) {
    const L = this.list, [P, C, D, E] = this.buf.map((b) => b.array), N = L.length;
    let n = 0, m = 0;
    for (let i = 0; i < N; i++) {
      const s = L[i]; s.t += dt;
      if (s.t >= s.life || s.dead) continue;
      L[n++] = s;
      if (s.t < 0) continue;
      const k = s.t / s.life;
      if (s.fn) {
        try { s.fn(s, k, s.t, dt); } catch (e) { console.error(e); s.dead = true; continue; }
      } else {
        s.v.multiplyScalar(Math.exp(-s.drag * dt)); s.v.y -= s.g * dt;
        if (s.wob) { s.v.x += Math.sin(s.t * 6 + s.seed * 40) * s.wob * dt; s.v.z += Math.cos(s.t * 5 + s.seed * 70) * s.wob * dt; }
        s.p.addScaledVector(s.v, dt);
        if (s.p.y < 0.08 && s.v.y < 0) { s.p.y = 0.08; s.v.set(0, 0, 0); s.spin = 0; }
        s.rot += s.spin * dt;
        const pop = s.pop ? ease.back(Math.min(1, k / s.pop)) : 1, out = clamp((1 - k) / s.fade, 0, 1);
        s.size = (s.s0 + (s.s1 - s.s0) * k) * Math.max(0, pop) * (s.shrink ? out : 1);
        s.a = s.a0 * (s.shrink ? 1 : out * (s.inn ? Math.min(1, k / s.inn) : 1));
        if (s.flip) s.sx = 0.35 + 0.65 * Math.abs(Math.sin(s.t * s.flip + s.seed * 20));
      }
      if (s.size <= 0.001 || s.a <= 0.003) continue;
      const j = m++ * 4;
      P[j] = s.p.x; P[j + 1] = s.p.y; P[j + 2] = s.p.z; P[j + 3] = s.size;
      C[j] = s.c.r; C[j + 1] = s.c.g; C[j + 2] = s.c.b; C[j + 3] = s.a;
      D[j] = s.sh; D[j + 1] = k; D[j + 2] = s.rot; D[j + 3] = s.par;
      E[j] = s.I; E[j + 1] = s.sx; E[j + 2] = s.sy; E[j + 3] = s.seed;
    }
    for (let i = N; i < L.length; i++) L[n++] = L[i];
    L.length = n;
    this.geo.instanceCount = m;
    if (m) for (const b of this.buf) { b.clearUpdateRanges(); b.addUpdateRange(0, m * 4); b.needsUpdate = true; }
    if (!n && this.drv) this.drv.kill();
  }
}

/** One sprite. Physics (v, g, drag, spin...) or fn(s, k, t, dt) writing s.p, s.size, s.rot, s.a, s.par, s.sx, s.sy. */
export function sp(S, sh, p, o = {}) {
  let B = batches.get(S);
  if (!B || B.drv.dead) { B = new Batch(S); batches.set(S, B); }
  if (B.list.length >= B.max) return null;
  const s0 = o.s ?? 0.3, soft = sh === SP.fog;
  const s = { sh, p: p.clone(), v: o.v ? o.v.clone() : V(), c: new THREE.Color(o.c ?? 0xffffff), t: -(o.delay || 0), life: o.life || 0.8,
    s0, s1: o.s1 ?? s0, size: s0, a0: o.a ?? 1, a: o.a ?? 1, I: o.I ?? 0.6, rot: o.rot ?? 0, spin: o.spin || 0, g: o.g || 0, drag: o.drag || 0, wob: o.wob || 0,
    pop: o.pop ?? (soft ? 0 : 0.2), inn: o.inn ?? (soft ? 0.2 : 0), fade: o.fade ?? (soft ? 0.6 : 0.3), shrink: o.shrink ?? !soft, flip: o.flip || 0, par: o.par ?? rand(0, 6),
    sx: o.sx ?? 1, sy: o.sy ?? 1, seed: Math.random(), fn: o.fn, dead: false };
  B.list.push(s); return s;
}
