import * as THREE from 'three';
import { shader, QUALITY } from '../shared.js';
import { PREMUL, COMMON } from './mats.js';
import { vfxTex } from './tex.js';

export const SH = { spark: 0, drop: 1, glint: 2, puff: 3, flame: 4, leaf: 5, bubble: 6, shard: 7, glow: 8, ring: 9, feather: 10 };

const VS = /* glsl */`
attribute vec4 iP; attribute vec4 iV; attribute vec4 iC; attribute vec4 iD;
varying vec2 vQ; varying vec4 vC; varying vec4 vD; varying float vRot; varying float vNear;
void main(){
  vQ = position.xy; vC = iC; vD = iD;
  vec4 mv = viewMatrix*vec4(iP.xyz,1.);
  float size = iP.w; int sh = int(iD.x+.5);
  vNear = smoothstep(.6, 2.5, -mv.z);
  vRot = iV.w;
  if (sh==9) { // flat on the ground
    vec3 w = iP.xyz + vec3(position.x,0.,position.y)*size;
    gl_Position = projectionMatrix*viewMatrix*vec4(w,1.); return;
  }
  if (sh==0 || sh==1 || sh==4) {
    vec3 vv = mat3(viewMatrix)*iV.xyz;
    float sp = length(vv.xy);
    vec2 d = sp>1e-3 ? vv.xy/sp : vec2(0.,1.);
    vec2 s = vec2(-d.y,d.x);
    float len = size + min(sp*iV.w, size*14.);
    mv.xy += s*position.x*size + d*(position.y*len - (len-size)*.6);
  } else {
    float c = cos(iV.w), s = sin(iV.w);
    vec2 q = position.xy;
    if (sh==5 || sh==7 || sh==10) q.x *= .35+.65*abs(sin(iV.w*1.7+iD.z*20.));
    mv.xy += vec2(q.x*c-q.y*s, q.x*s+q.y*c)*size;
  }
  gl_Position = projectionMatrix*mv;
}`;

const FS = COMMON + /* glsl */`
varying vec2 vQ; varying vec4 vC; varying vec4 vD; varying float vRot; varying float vNear;
void main(){
  int sh = int(vD.x+.5); float k = vD.y; float seed = vD.z; float I = vD.w;
  vec2 q = vQ; float r = length(q);
  vec3 c = vC.rgb; float a = 0.; vec3 g = vec3(0.);
  if (sh==0) { // spark: tapered needle, head at +y
    float w = mix(.15, 1., smoothstep(-1.,.6,q.y)) * (1.-smoothstep(.6,1.,q.y)*.8);
    float d = abs(q.x)/max(w,.05);
    float m = 1.-smoothstep(.55,1.,d);
    float core = 1.-smoothstep(.1,.5,d);
    c = mix(c, vec3(1.), core*.45); a = m*.8; g = c*m*I*.6;
  } else if (sh==1) { // droplet
    float w = q.y>0.3 ? sqrt(max(0.,1.-pow((q.y-.3)/.7,2.))) : mix(.25,1.,smoothstep(-1.,.3,q.y));
    float d = abs(q.x)/max(w,.02);
    a = aa(0., 1.-d)*step(abs(q.y),.995);
    float hl = aa(0., .32-length(vec2(q.x+.3,(q.y-.35)*.9)));
    float lo = smoothstep(.2,.9,q.x/max(w,.1));
    c = mix(c*1.1, c*vec3(.45,.6,.95), lo*.7);
    c = mix(c, vec3(.75,.95,1.), smoothstep(.6,1.,d)*.5);
    c = mix(c, vec3(1.3), hl); g = vec3(.8,.95,1.)*hl*I; a *= .95;
  } else if (sh==2) { // glint
    vec2 b = abs(q); float s = 1.-(pow(b.x+.001,.5)+pow(b.y+.001,.5))*1.02;
    float m = aa(0., s); float halo = exp(-r*6.)*.35;
    c = mix(c, vec3(1.), smoothstep(.1,.4,s)); a = m*.8; g = (c*m + vC.rgb*halo)*I;
  } else if (sh==3) { // toon puff: union of round lobes that shrink away
    float cr = cos(vRot), sr = sin(vRot); vec2 w = vec2(q.x*cr-q.y*sr, q.x*sr+q.y*cr);
    float f = -1.; float l = 0.;
    for (int i=0;i<5;i++){
      float fi = float(i); float an = fi*1.9+seed*30.;
      vec2 o = i==0 ? vec2(0.) : vec2(cos(an),sin(an)*.8)*.42;
      float rr = (i==0 ? .55 : .36+.1*sin(fi*7.+seed*50.)) * (1.-smoothstep(.35+fi*.06,1.,k)*.95);
      vec2 d = (w-o)/max(rr,.01); float e = (1.-length(d))*rr;
      if (e>f) { f = e; l = d.y*.7 - d.x*.35 + w.y*.6; }
    }
    float n = texture2D(uTex, q*.3+seed*7.31).r;
    f -= smoothstep(.4,1.,k)*(n)*.25;
    a = smoothstep(0.,.07,f);
    c = mix(c*vec3(.74,.77,.9), c, smoothstep(-.25,-.05,l));
  } else if (sh==4) { // flame lick
    vec4 n = texture2D(uTex, vec2(q.x*.25, q.y*.2-k*.5)+seed*5.1);
    float w = .7*(1.-smoothstep(-.3,1.,q.y)*.9)*sqrt(smoothstep(-1.,-.3,q.y));
    float f = (w-abs(q.x+(n.r-.5)*.6*smoothstep(-.5,1.,q.y)))*1.5 + (n.b-.5)*.5 - k*.7;
    f = min(f,(1.-abs(q.y))*5.); f=min(f,(1.-abs(q.x))*5.);
    a = aa(0.,f);
    c = mix(c*vec3(.75,.3,.4), c, aa(.12,f));
    c = mix(c, vec3(1.,.6,.12), aa(.4,f-k*.5));
    g = c*a*I*.4; a*=.95;
  } else if (sh==5 || sh==10) { // leaf / feather
    float wd = sh==5 ? .55 : .32;
    float w = wd*max(0.,1.-q.y*q.y);
    float x = q.x - (sh==10? .15*q.y*q.y : 0.);
    a = aa(0., w-abs(x));
    c *= x>0. ? 1. : .72;
    c = mix(c, c*1.25, aa(0., .04-abs(x))*.6);
    g = c*a*I;
  } else if (sh==6) { // small bubble
    float m = aa(0., .95-r);
    float rim = smoothstep(.55,.9,r);
    float hl = aa(0., .2-length(q-vec2(-.35,.38)));
    c = mix(c, vec3(1.2), max(hl, rim*.4)); a = m*max(max(.15, rim*.85), hl); g = vC.rgb*rim*m*I;
  } else if (sh==7) { // shard
    float d = abs(q.x)*2.2+abs(q.y);
    a = aa(0., 1.-d); c = mix(c, vec3(1.), step(0.,q.x)*.5); g = c*a*I; a*=.85;
  } else if (sh==8) {
    float s = max(0.,1.-r); g = c*s*s*I;
  } else if (sh==9) { // ground ripple
    float R = .2+.75*(1.-(1.-k)*(1.-k));
    a = aa(0., .07*(1.-k)+.01-abs(r-R))*(1.-k);
    g = c*a*I;
  }
  float o = vC.a*vNear;
  gl_FragColor = outc(c, a*o, g*o);
}`;

const _c = new THREE.Color();

export class Particles {
  constructor(parent, max = 2400) {
    this.max = max = Math.round(max * Math.min(1.2, Math.max(0.5, QUALITY.k)));
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    this.buf = ['iP', 'iV', 'iC', 'iD'].map((n) => { const b = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4); b.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, b); return b; });
    g.instanceCount = 0;
    this.mat = shader({ ...PREMUL, side: THREE.DoubleSide, vertexShader: VS, fragmentShader: FS, uniforms: { uTex: { value: vfxTex() } } });
    this.mesh = new THREE.Mesh(g, this.mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = 20;
    parent.add(this.mesh);
    this.list = []; this.free = [];
  }
  // o: sh, c, c2, I, a, s, s1, life, g, drag, str (stretch) or spin, delay, floor ('die'|'ripple'|'stick'), wob, att
  add(sh, p, v, o = {}) {
    if (this.list.length >= this.max) return null;
    const it = this.free.pop() || {};
    it.sh = sh; it.x = p.x; it.y = p.y; it.z = p.z; it.vx = v ? v.x : 0; it.vy = v ? v.y : 0; it.vz = v ? v.z : 0;
    it.t = -(o.delay || 0); it.life = o.life || 0.6; it.s0 = o.s ?? 0.1; it.s1 = o.s1 ?? (sh === SH.puff || sh === SH.drop || sh === SH.leaf || sh === SH.feather || sh === SH.ring ? it.s0 : 0);
    it.g = o.g || 0; it.drag = o.drag || 0; it.a = o.a ?? 1; it.I = o.I ?? 1; it.str = o.str ?? 0.04;
    it.rot = o.rot ?? Math.random() * 6.28; it.spin = o.spin || 0; it.seed = Math.random();
    _c.set(o.c ?? 0xffffff); it.r = _c.r; it.gg = _c.g; it.b = _c.b;
    if (o.c2 !== undefined) _c.set(o.c2); it.r2 = _c.r; it.g2 = _c.g; it.b2 = _c.b;
    it.floor = o.floor || 0; it.wob = o.wob || 0; it.att = o.att ?? 0.08; it.fade = o.fade ?? 0.3; it.orb = o.orb || null; it.grow = o.grow || 0;
    this.list.push(it); return it;
  }
  update(dt) {
    const L = this.list, [P, V, C, D] = this.buf.map((b) => b.array);
    let n = 0;
    for (let i = 0; i < L.length; i++) {
      const it = L[i]; it.t += dt;
      if (it.t >= it.life) { this.free.push(it); continue; }
      L[n++] = it;
    }
    L.length = n;
    let m = 0; const born = [];
    for (let i = 0; i < n; i++) {
      const it = L[i]; if (it.t < 0) continue;
      const k = it.t / it.life;
      if (it.orb) { // orbit around a center: {x,y,z,r,r1,a,w,vy}
        const o = it.orb; o.a += o.w * dt; const rr = o.r + (o.r1 - o.r) * k * (o.ease ? k : 1);
        const nx = o.x + Math.cos(o.a) * rr, nz = o.z + Math.sin(o.a) * rr; it.y += it.vy * dt;
        if (dt > 0) { it.vx = (nx - it.x) / dt; it.vz = (nz - it.z) / dt; }
        it.x = nx; it.z = nz;
      } else {
        const d = Math.exp(-it.drag * dt); it.vx *= d; it.vy = it.vy * d - it.g * dt; it.vz *= d;
        if (it.wob) { it.vx += Math.sin(it.t * 7 + it.seed * 40) * it.wob * dt; it.vz += Math.cos(it.t * 6 + it.seed * 70) * it.wob * dt; }
        it.x += it.vx * dt; it.y += it.vy * dt; it.z += it.vz * dt;
        if (it.floor && it.y < 0.04 && it.vy < 0) {
          if (it.floor === 2) { if (it.seed < 0.12) born.push(it.x, it.z, it.s0); it.t = it.life; continue; }
          if (it.floor === 1) { it.t = it.life; continue; }
          it.y = 0.04; it.vx *= 0.3; it.vz *= 0.3; it.vy *= -0.3; it.spin *= 0.5; if (Math.abs(it.vy) < 0.6) { it.vy = 0; it.g = 0; it.vx = it.vz = 0; it.spin = 0; }
        }
      }
      it.rot += it.spin * dt;
      const e = it.grow ? 1 - (1 - k) ** 3 : k;
      let s = it.s0 + (it.s1 - it.s0) * e;
      const inn = Math.min(1, k / it.att);
      if (it.sh === SH.glint) s = it.s0 * Math.sin(Math.PI * k);
      else if (it.sh !== SH.ring) s *= 0.4 + 0.6 * inn;
      const j = m * 4; m++;
      P[j] = it.x; P[j + 1] = it.y; P[j + 2] = it.z; P[j + 3] = s;
      V[j] = it.vx; V[j + 1] = it.vy; V[j + 2] = it.vz; V[j + 3] = it.sh === 0 || it.sh === 1 || it.sh === 4 ? it.str : it.rot;
      C[j] = it.r + (it.r2 - it.r) * k; C[j + 1] = it.gg + (it.g2 - it.gg) * k; C[j + 2] = it.b + (it.b2 - it.b) * k;
      C[j + 3] = it.a * (it.sh === SH.puff || it.sh === SH.ring || it.sh === SH.flame ? Math.min(1, inn + 0.3) : Math.min(1, (1 - k) / it.fade));
      D[j] = it.sh; D[j + 1] = k; D[j + 2] = it.seed; D[j + 3] = it.I;
    }
    for (let i = 0; i < born.length; i += 3) this.add(SH.ring, _p.set(born[i], 0.09, born[i + 1]), null, { s: 0.12 + born[i + 2] * 2.2, life: 0.4, c: 0xbfeaff, I: 0.1, a: 0.6 });
    this.mesh.geometry.instanceCount = m;
    for (const b of this.buf) { b.clearUpdateRanges(); b.addUpdateRange(0, Math.max(4, m * 4)); b.needsUpdate = true; }
  }
  clear() { for (const it of this.list) this.free.push(it); this.list.length = 0; this.mesh.geometry.instanceCount = 0; }
  dispose() { this.mesh.removeFromParent(); this.mesh.geometry.dispose(); }
}
const _p = new THREE.Vector3();
