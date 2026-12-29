import * as THREE from 'three';
import { shader, QUALITY } from '../../../shared.js';
import { PREMUL } from '../../mats.js';
import { vfxTex } from '../../tex.js';
import { V, ease, rand, clamp } from '../../stage.js';
import { LIB, driver } from './core.js';

export const G = { note: 0, notes: 1, star: 2, z: 3, plus: 4, heart: 5, petal: 6, moon: 7, fly: 8, mote: 9, swirl: 10, wisp: 11, bolt: 12, bloom: 13, ring: 14, glint: 15, drop: 16, puff: 17, shard: 18, orb: 19 };

const VS = /* glsl */`
attribute vec4 iP; attribute vec4 iC; attribute vec4 iD; attribute vec4 iE;
varying vec2 vQ; varying vec4 vC; varying vec4 vD; varying vec4 vE;
void main(){
  vQ = position.xy; vC = iC; vD = iD; vE = iE;
  vec4 mv = viewMatrix*vec4(iP.xyz,1.);
  vC.a *= smoothstep(.5, 2., -mv.z);
  float c = cos(iD.z), s = sin(iD.z);
  vec2 q = position.xy*vec2(iE.y, iE.z);
  mv.xy += vec2(q.x*c-q.y*s, q.x*s+q.y*c)*iP.w;
  gl_Position = projectionMatrix*mv;
}`;

const FS = LIB + /* glsl */`
varying vec2 vQ; varying vec4 vC; varying vec4 vD; varying vec4 vE;
float note(vec2 p){
  float d = sdEll(rot(-.4)*(p-vec2(-.2,-.42)), vec2(.27,.2));
  d = min(d, sdBox(p-vec2(.03,.08), vec2(.065,.52)));
  // flag
  vec2 q = p-vec2(.03,.6);
  float fl = max(length(q-vec2(-.12,-.38))-.5, -(length(q-vec2(-.2,-.62))-.5));
  fl = max(fl, -q.x);
  return min(d, fl);
}
float notes(vec2 p){
  float d = sdEll(rot(-.4)*(p-vec2(-.42,-.45)), vec2(.23,.17));
  d = min(d, sdEll(rot(-.4)*(p-vec2(.25,-.3)), vec2(.23,.17)));
  d = min(d, sdBox(p-vec2(-.23,-.02), vec2(.055,.45)));
  d = min(d, sdBox(p-vec2(.44,.13), vec2(.055,.45)));
  d = min(d, sdSeg(p, vec2(-.23,.42), vec2(.44,.57))-.11);
  return d;
}
void main(){
  int sh = int(vD.x+.5); float k = vD.y; float par = vD.w; float I = vE.x; float seed = vE.w;
  vec2 q = vQ; float r = length(q);
  vec3 base = vC.rgb; vec3 c = base; float a = 0.; vec3 g = vec3(0.);
  float d = 1.; float line = .08; bool glyph = true;
  if (sh==0) d = note(q*1.05)/1.05;
  else if (sh==1) d = notes(q*1.1)/1.1;
  else if (sh==2) d = sdStar(q, .62, .5)-.07;
  else if (sh==3) { d = min(min(sdSeg(q,vec2(-.38,.42),vec2(.38,.42)), sdSeg(q,vec2(.38,.42),vec2(-.38,-.42))), sdSeg(q,vec2(-.38,-.42),vec2(.4,-.42)))-.12; }
  else if (sh==4) { d = min(sdBox(q, vec2(.17,.55)), sdBox(q, vec2(.55,.17)))-.08; }
  else if (sh==5) { d = sdHeart(vec2(q.x, q.y+.6)*.95)/.95; }
  else if (sh==7) { d = max(length(q)-.66, -(length(q-vec2(.3,.2))-.56)); }
  else if (sh==12) { // lightning zigzag
    d = min(min(sdSeg(q,vec2(.2,.7),vec2(-.25,.05))-.1, sdSeg(q,vec2(-.25,.05),vec2(.22,-.05))-.1), sdSeg(q,vec2(.22,-.05),vec2(-.2,-.7))-.08);
  }
  else if (sh==16) { // sweat drop
    vec2 p = q; d = smin(length(p-vec2(0.,-.2))-.38, sdSeg(p, vec2(0.,-.1), vec2(0.,.62))-.04, .3);
  }
  else glyph = false;
  if (glyph) {
    float body = fill(d), outer = fill(d-line);
    vec3 deep = base*base*.5 + base*.1;
    float lit = q.y*.8 - q.x*.4;
    vec3 inner = mix(base*.82, base*1.08, aa(-.15, lit));
    inner = mix(inner, mix(base, vec3(1.), .65), aa(.3, lit)*.8);
    c = mix(deep, inner, body); a = outer*.97;
    g = (inner*body*.35 + base*exp(-max(d,0.)*9.)*.35)*I;
    g *= 1.-smoothstep(.8,1.,max(abs(q.x),abs(q.y)));
  } else if (sh==6) { // blossom petal with a notched tip
    vec2 p = q; p.x /= .62;
    float w = p.y;
    d = length(vec2(p.x*(1.-.35*w), w))-.85;
    d = max(d*.7, -(length(q-vec2(0.,.95))-.2));
    a = fill(d)*.95;
    c = mix(base, mix(base,vec3(1.),.6), smoothstep(-.5,.7,q.y));
    c *= mix(.85,1.,aa(0.,q.x+.1));
    g = base*a*I*.3;
  } else if (sh==8) { // butterfly
    vec2 p = vec2(abs(q.x)/max(.18, abs(cos(par))), q.y);
    float up = sdEll(rot(-.5)*(p-vec2(.42,.22)), vec2(.45,.32));
    float lo = sdEll(rot(.5)*(p-vec2(.3,-.32)), vec2(.3,.24));
    d = min(up, lo);
    float body = sdEll(q, vec2(.06,.4));
    a = fill(min(d,body));
    c = mix(base*.7, mix(base,vec3(1.),.55), aa(-.1, -d));
    c = mix(c, base*.4, fill(body));
    g = c*a*I*.5;
  } else if (sh==9) { // soft-edged mote with a bright core
    float core = fill(r-.32);
    float halo = max(0.,1.-r); halo*=halo;
    c = mix(base, vec3(1.), .55); a = core*.9;
    g = (base*halo*.9 + c*core*.5)*I;
  } else if (sh==10) { // dizzy swirl
    float an = atan(q.y,q.x+1e-6);
    float s = (r*3.2 - an/TAU);
    float f = abs(fract(s)-.5)/3.2;
    d = max(f-.075, r-.78);
    float body = fill(d), outer = fill(d-.05);
    c = mix(base*.3, mix(base,vec3(1.),.35), body); a = outer*.95; g = base*body*I*.5;
  } else if (sh==11) { // curling shadow lick
    vec4 n = texture2D(uTex, vec2(q.x*.3, q.y*.3-k*.8)+seed*5.1);
    float h = q.y*.5+.5;
    float x = q.x + sin(h*5.-k*7.+seed*9.)*.3*h + (n.r-.5)*.5*h;
    float w = .5*pow(max(0.,1.-h),.9)*smoothstep(0.,.25,h);
    float f = (w-abs(x))*2. + (n.b-.5)*.6 - k*.8;
    f = min(f, (1.-abs(q.x))*5.);
    a = aa(0., f);
    float rim = 1.-aa(.18, f);
    c = mix(base*.1+vec3(.01,0.,.02), base, rim*.9);
    g = base*rim*a*I*.7; a *= .9;
  } else if (sh==13) { // five-petal blossom
    float an = atan(q.y,q.x+1e-6); float sec = TAU/5.;
    vec2 p = rot(floor(an/sec+.5)*-sec)*q;
    d = length(p-vec2(.4,0.))-.3;
    a = fill(d)*.95;
    c = mix(base, mix(base,vec3(1.),.5), aa(.4,r));
    c = mix(c, vec3(1.,.75,.2), fill(r-.17));
    g = base*a*I*.3;
  } else if (sh==14) { // thin ring
    float w = .07*(1.-k*.7)+.015;
    a = fill(abs(r-.85)-w)*.9; c = mix(base,vec3(1.),.4); g = base*a*I;
  } else if (sh==17) { // soft cloud puff
    float n = texture2D(uTex, q*.35+seed*3.7+k*.1).r;
    float f = 1.-r+(n-.5)*.5;
    a = smoothstep(.1,.7,f)*.8*(1.-smoothstep(.8,1.,r));
    c = mix(base*vec3(.75,.72,.95), base, smoothstep(-.5,.4,q.y+(n-.5)));
    g = base*a*I*.3;
  } else if (sh==18) { // crystal shard
    float d = abs(q.x)*2.4+abs(q.y)-.95;
    a = fill(d); c = mix(base, mix(base,vec3(1.),.6), step(0.,q.x)); g = c*a*I*.6; a*=.92;
  } else if (sh==19) { // glossy orb
    float d = r-.55;
    float body = fill(d);
    float l = dot(q/.55, vec2(-.5,.7));
    c = mix(base*.7, base, aa(-.2,l)); c = mix(c, mix(base,vec3(1.),.5), aa(.35,l));
    c = mix(c, vec3(1.), fill(length(q-vec2(-.2,.22))-.12));
    a = body*.95;
    float halo = max(0.,1.-r);
    g = (base*halo*halo*1.2 + base*body*.3)*I;
  } else { // four-point glint
    vec2 b = abs(q); float s = 1.-(pow(b.x+.001,.5)+pow(b.y+.001,.5))*1.02;
    a = aa(0., s); c = mix(base, vec3(1.), smoothstep(.05,.35,s)); g = (c*a + base*exp(-r*6.)*.4)*I; a*=.85;
  }
  float o = vC.a;
  gl_FragColor = outc(c, a*o, g*o);
}`;

let MAT;
const mat = () => (MAT ||= shader({ ...PREMUL, side: THREE.DoubleSide, vertexShader: VS, fragmentShader: FS, uniforms: { uTex: { value: vfxTex() } } }));
const batches = new WeakMap();

class Batch {
  constructor(S) {
    this.S = S; const max = (this.max = Math.round(500 * clamp(QUALITY.k, 0.6, 1.2)));
    const g = (this.geo = new THREE.InstancedBufferGeometry());
    g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    this.buf = ['iP', 'iC', 'iD', 'iE'].map((n) => { const b = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4); b.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, b); return b; });
    g.instanceCount = 0;
    this.mesh = new THREE.Mesh(g, mat()); this.mesh.frustumCulled = false; this.mesh.renderOrder = 22;
    this.list = [];
    this.drv = driver(S, this.mesh, 1e9, (f, k, dt) => this.update(dt), () => { this.list.length = 0; g.dispose(); batches.delete(S); });
  }
  update(dt) {
    const L = this.list, [P, C, D, E] = this.buf.map((b) => b.array);
    let n = 0, m = 0;
    const N = L.length;
    for (let i = 0; i < N; i++) {
      const s = L[i]; s.t += dt;
      if (s.t >= s.life || s.dead) continue;
      L[n++] = s;
      if (s.t < 0) continue;
      const k = s.t / s.life;
      if (s.fn) {
        try { s.fn(s, k, s.t, dt); } catch (e) { console.error(e); s.dead = true; continue; }
      } else {
        const dr = Math.exp(-s.drag * dt); s.v.multiplyScalar(dr); s.v.y -= s.g * dt;
        if (s.wob) { s.v.x += Math.sin(s.t * 6 + s.seed * 40) * s.wob * dt; s.v.z += Math.cos(s.t * 5 + s.seed * 70) * s.wob * dt; }
        s.p.addScaledVector(s.v, dt);
        if (s.p.y < 0.08 && s.v.y < 0) { s.p.y = 0.08; s.v.set(0, 0, 0); s.spin = 0; }
        s.rot += s.spin * dt; s.par += s.flap * dt;
        const pop = s.pop ? ease.back(Math.min(1, k / s.pop)) : 1;
        const out = clamp((1 - k) / s.fade, 0, 1);
        s.size = (s.s0 + (s.s1 - s.s0) * k) * Math.max(0, pop) * (s.shrink ? out : 1);
        s.a = s.a0 * (s.shrink ? 1 : out);
        if (s.flip) s.sx = 0.35 + 0.65 * Math.abs(Math.sin(s.t * s.flip + s.seed * 20));
        if (s.sh === G.glint) s.size = s.s0 * Math.sin(Math.PI * k);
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

/**
 * Add one glyph sprite. Either give physics (v, g, drag, spin...) or fn(s, k, t, dt) that writes
 * s.p, s.size, s.rot, s.a, s.par, s.sx, s.sy.
 */
export function spr(S, sh, p, o = {}) {
  let B = batches.get(S);
  if (!B || B.drv.dead) { B = new Batch(S); batches.set(S, B); }
  if (B.list.length >= B.max) return null;
  const s0 = o.s ?? 0.3;
  const s = { sh, p: p.clone(), v: o.v ? o.v.clone() : V(), c: new THREE.Color(o.c ?? 0xffffff), t: -(o.delay || 0), life: o.life || 0.8,
    s0, s1: o.s1 ?? s0, size: s0, a0: o.a ?? 1, a: o.a ?? 1, I: o.I ?? 0.6, rot: o.rot ?? 0, spin: o.spin || 0, g: o.g || 0, drag: o.drag || 0, wob: o.wob || 0,
    pop: o.pop ?? 0.2, fade: o.fade ?? 0.3, shrink: o.shrink ?? true, flip: o.flip || 0, par: o.par ?? rand(0, 6), flap: o.flap ?? (sh === G.fly ? 16 : 0),
    sx: o.sx ?? 1, sy: o.sy ?? 1, seed: Math.random(), fn: o.fn, dead: false };
  B.list.push(s); return s;
}
