import * as THREE from 'three';
import { shader, U } from '../../../shared.js';
import { PREMUL, COMMON } from '../../mats.js';
import { GEO } from '../../geo.js';
import { vfxTex } from '../../tex.js';
import { V, TAU, rand, clamp } from '../../stage.js';
import { NG } from './geo.js';

// ---------- lifecycle ----------
// An effect object that lives in the stage's list, so lab.clear() and battle cleanup remove it.
export function live(S, obj, life, fn, free) {
  const f = { t: 0, life, speed: 1, dead: false, mesh: obj, u: { uEro: { value: { z: rand(0, 5) } } }, fn,
    kill() { if (f.dead) return; f.dead = true; obj.removeFromParent(); free?.(); } };
  obj.frustumCulled = false; S.root.add(obj); S.list.push(f);
  fn?.(f, 0, 0);
  return f;
}

const _c = new THREE.Color();
const colCache = new Map();
export function rgb(hex) { let c = colCache.get(hex); if (!c) { _c.set(hex); c = [_c.r, _c.g, _c.b]; colCache.set(hex, c); } return c; }
const v4 = () => ({ value: new THREE.Vector4() });
const colU = () => ({ value: new THREE.Color() });
const setPal = (u, pal) => { u.uC0.value.set(pal[0]); u.uC1.value.set(pal[1]); u.uC2.value.set(pal[2]); u.uC3.value.set(pal[3]); };

const SHADE = /* glsl */`
// Key light that always models the form from the viewer's upper left, leaning toward the sun.
vec3 keyDir(){ vec3 k = normalize((vec4(-.45,.75,.5,0.)*viewMatrix).xyz); return snorm(mix(k, uSunDir, .35) + vec3(0.,.25,0.)); }
vec3 ramp3(float l, vec3 a, vec3 b, vec3 c){ return mix(mix(a,b,smoothstep(.36,.46,l)), c, smoothstep(.78,.86,l)); }
`;

// ---------- flow skins: the shared bezier tubes, bands and shapes with our own surfaces ----------
const FHEAD = /* glsl */`
varying vec2 vUv; varying vec2 vL; varying vec3 vN; varying vec3 vW; varying float vF;
uniform vec4 uWin; uniform vec4 uFlow; uniform vec4 uEro; uniform vec4 uMask; uniform vec4 uExt;
uniform vec3 uC0; uniform vec3 uC1; uniform vec3 uC2; uniform vec3 uC3;
` + COMMON + SHADE + /* glsl */`
float ends(){ float tl = uMask.y>0. ? clamp(vL.y/uMask.y,0.,1.) : 1.; float hd = uMask.z>0. ? clamp((1.-vL.y)/uMask.z,0.,1.) : 1.; return min(tl,hd); }
`;

const SKINS = {
  // Thick, glossy goo. uExt: x brightness, y accent amount, z crown fingers, w pulse
  goo: [/* glsl */`
void main(){
  float T = uEro.z; vec2 uv = vUv*uFlow.xy + uFlow.zw*T + uWin.w;
  vec4 a = texture2D(uTex, uv); vec4 b = texture2D(uTex, uv*vec2(1.,1.2)+vec2(.31,.17)+(a.r-.5)*.2);
  float e = ends(); float f = e*.8 + (a.r-.5)*.7 + .3 - uEro.x*1.5;
  if (uExt.z > .5) {
    float fing = texture2D(uTex, vec2(vUv.x+uWin.w, .2+uWin.w)).b, f2 = texture2D(uTex, vec2(vUv.x+uWin.w, .6)).r;
    f = min(f, (.45+fing*.55+(f2-.5)*.5-vL.y)*2.4 + (b.a-.4)*.25 - uEro.x*.9);
  }
  if (f < 0.) discard;
  vec3 V = snorm(cameraPosition-vW), N = snorm(vN); if (dot(N,V)<0.) N=-N;
  vec3 Np = snorm(N + vec3(a.r-.5, b.r-.5, b.a-.4)*.2);
  float ndv = clamp(dot(Np,V),0.,1.), fr = 1.-ndv;
  float l = dot(Np,keyDir())*.5+.5 + (a.r-.5)*.2 + uExt.x;
  vec3 c = ramp3(l-.08, uC0, uC1, mix(uC1,uC2,.45));
  // marbled accent veins
  float vein = aa(.72, a.b*.8+b.r*.3 + uExt.y*.12)*step(.01,uExt.y);
  float spots = aa(.78, b.a + uExt.y*.1)*step(.01,uExt.y);
  c = mix(c, uC2, vein*.45);
  c = mix(c, mix(uC2,uC3,.2), spots*.55);
  float rim = smoothstep(.6,.85,fr);
  c = mix(c, uC2, rim*.6);
  c = mix(c, uC2, (1.-smoothstep(0.,.12,f))*.5);
  vec3 vn = (viewMatrix*vec4(Np,0.)).xyz;
  float sp = aa(.965, dot(vn, normalize(vec3(-.4,.62,.68))));
  float sp2 = aa(.985, dot(vn, normalize(vec3(.5,-.45,.74))));
  c = mix(c, uC2*1.1, sp2*.8); c = mix(c, vec3(1.15), sp);
  c = mix(c, hdFog(c,vW), .6);
  vec3 g = uC2*uEro.w*(vein*.35+spots*.5+rim*.25) + vec3(.6)*sp;
  gl_FragColor = outc(c, 1., g);
}`, true],
  // Soft billowing powder. Works on tubes (uMask.x 0) and bands (1). uExt: x alpha, y sparkle
  mist: [/* glsl */`
void main(){
  float T = uEro.z; vec2 uv = vUv*uFlow.xy + uFlow.zw*T + uWin.w;
  vec4 a = texture2D(uTex, uv); vec4 b = texture2D(uTex, uv*vec2(1.,1.4)+(a.r-.5)*.25+vec2(.4,.2)+uFlow.zw*T*.5);
  vec3 V = snorm(cameraPosition-vW), N = snorm(vN);
  float m = uMask.x>.5 ? 1.-abs(vL.x*2.-1.) : abs(dot(N,V));
  float e = ends();
  float n = a.r*.6+b.r*.4;
  float f = m*e*1.2 + (n-.5)*.8 - .25 - uEro.x*1.3;
  float cov = smoothstep(0.,.45,f)*smoothstep(0.,.35,m);
  float l = (uMask.x>.5 ? vL.x : dot(N,keyDir())*.5+.5) + (b.r-.5)*.8;
  vec3 c = mix(uC0, uC1, smoothstep(.25,.5,l)); c = mix(c, uC2, smoothstep(.6,.85,l));
  float wisp = smoothstep(.55,.9,a.b)*m*e;
  c = mix(c, uC3, wisp*.35);
  vec2 cell = floor(vUv*uFlow.xy*vec2(40.,40.)+uFlow.zw*T*40.);
  float h = hdHash(cell+uWin.w);
  vec2 q = fract(vUv*uFlow.xy*40.+uFlow.zw*T*40.)-.5;
  float tw = step(.93,h)*(1.-smoothstep(.05,.3,length(q)))*(.5+.5*sin(T*9.+h*300.))*uExt.y;
  float al = cov*uExt.x*uEro.y;
  gl_FragColor = outc(c, al, (uC1*cov*uEro.w*.35 + uC2*wisp*cov*uEro.w*.3 + uC3*tw*2.*smoothstep(-.2,.2,f))*uEro.y);
}`, false],
  // Flowing life energy with travelling pulses. uExt: x alpha, y pulse count, z pulse speed, w pulse strength
  life: [/* glsl */`
void main(){
  float T = uEro.z; vec2 uv = vUv*uFlow.xy + uFlow.zw*T + uWin.w;
  vec4 a = texture2D(uTex, uv); vec4 b = texture2D(uTex, uv*vec2(1.,1.3)+vec2(.5,.1)+uFlow.zw*T*.6);
  vec3 V = snorm(cameraPosition-vW), N = snorm(vN);
  float m = uMask.x>.5 ? 1.-abs(vL.x*2.-1.) : abs(dot(N,V));
  float e = ends(); float n = a.b*.6+b.r*.4;
  float ph = fract(vF*uExt.y - T*uExt.z + uWin.w);
  float pulse = smoothstep(0.,.15,ph)*(1.-smoothstep(.15,.6,ph))*uExt.w;
  float f = m*.95*e + (n-.5)*uMask.w - .2 + pulse*.25*e - uEro.x*1.1;
  float cov = aa(0.,f);
  float k = f*1.3 + pulse*.5;
  vec3 c = mix(uC0,uC1,aa(.12,k)); c = mix(c,uC2,aa(.45,k));
  float core = aa(.95,k); c = mix(c,uC3,core);
  float halo = smoothstep(-.35,0.,f)*(1.-cov)*e*.35;
  float o = uEro.y;
  gl_FragColor = outc(c, cov*uExt.x*o, (c*uEro.w*(.1+core*.4+pulse*.35)*cov + uC1*halo*uEro.w)*o);
}`, false],
};
const SKIN_DEF = {
  goo: { flow: [1, 0.25, 0.1, -0.8], mask: [0, 0.1, 0, 0], ext: [0, 0.5, 0, 0], glow: 0.4 },
  mist: { flow: [1, 0.2, 0.05, -0.5], mask: [0, 0.3, 0.3, 0], ext: [0.6, 0.6, 0, 0], glow: 0.5 },
  life: { flow: [1, 0.15, 0.1, -1.5], mask: [0, 0.3, 0.2, 0.6], ext: [0.85, 3, 2, 0.6], glow: 0.9 },
};

const skinPool = {};
// Each skin owns a fixed set of uniforms: three.js caches the uniform list per material.
function ownUniforms(src) {
  const out = {};
  for (const k in src) out[k] = k in U || k === 'uTex' ? src[k] : { value: src[k].value?.clone ? src[k].value.clone() : src[k].value };
  return out;
}
function skin(f, kind, o) {
  const base = f.mat, d = SKIN_DEF[kind];
  let m = skinPool[kind]?.pop();
  if (!m) {
    const [fs, solid] = SKINS[kind];
    m = shader({ ...PREMUL, side: THREE.DoubleSide, depthWrite: solid, vertexShader: '', fragmentShader: FHEAD + fs });
    m.vertexShader = base.vertexShader; // already carries the shared GLSL header
    m.uniforms = ownUniforms(base.uniforms);
  } else for (const k in m.uniforms) { if (k in U || k === 'uTex') continue; const v = base.uniforms[k].value; if (v?.clone) m.uniforms[k].value.copy(v); else m.uniforms[k].value = v; }
  m.depthTest = base.depthTest;
  f.mesh.material = m; f.u = m.uniforms;
  const u = f.u;
  u.uFlow.value.set(...(o.flow || d.flow)); u.uMask.value.set(...(o.mask || d.mask)); u.uExt.value.set(...(o.ext || d.ext)); u.uEro.value.w = o.glow ?? d.glow;
  const kill = f.kill.bind(f);
  f.kill = () => { if (f.dead) return; (skinPool[kind] ||= []).push(m); kill(); };
  if (f.fn) f.fn(f, 0, 0);
  return f;
}
export const tube = (S, kind, o) => skin(S.tube('water', o), kind, o);
export const band = (S, kind, o) => { const p = { ...o, mask: o.mask || [1, ...SKIN_DEF[kind].mask.slice(1)] }; return skin(S.band('water', p), kind, p); };
export const shape = (S, kind, geo, o) => skin(S.shape('water', geo, o), kind, o);

// ---------- strands: batched tubes along arbitrary per-frame paths ----------
const STR_VS = /* glsl */`
attribute vec4 aS; // along (0..1), glow, erosion, seed
varying vec2 vUv; varying vec3 vN; varying vec3 vW; varying vec4 vS;
void main(){ vUv=uv; vN=normal; vW=position; vS=aS; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }`;
const STR_FS = COMMON + SHADE + /* glsl */`
varying vec2 vUv; varying vec3 vN; varying vec3 vW; varying vec4 vS;
uniform vec3 uC0; uniform vec3 uC1; uniform vec3 uC2; uniform vec3 uC3; uniform vec4 uP; // style, time, glow, opacity
void main(){
  int st = int(uP.x+.5); float T = uP.y;
  vec3 V = snorm(cameraPosition-vW), N = snorm(vN); if (dot(N,V)<0.) N=-N;
  float ndv = clamp(dot(N,V),0.,1.);
  vec4 n = texture2D(uTex, vec2(vUv.x, vUv.y*.25)+vS.w);
  if (vS.z>0. && n.r*.8+.1 < vS.z) discard;
  if (st==0) { // vine
    float l = dot(N,keyDir())*.5+.5;
    vec3 c = ramp3(l, uC0, uC1, uC2);
    float tw = fract(vUv.x*3.+vUv.y*.9+vS.w);
    c = mix(c, uC0, aa(0.,.08-abs(tw-.5))*.35);
    float node = aa(0., .03-abs(fract(vUv.y*1.1+vS.w)-.5));
    c = mix(c, uC2, node*.5);
    float rim = smoothstep(.62,.8,1.-ndv);
    c = mix(c, uC2, rim*.45);
    c = mix(c, hdFog(c,vW), .6);
    float vein = aa(.7, n.g*.8+n.r*.3);
    float gl = vS.y + uP.z;
    gl_FragColor = outc(mix(c,uC3,clamp(vS.y*.5,0.,.7)), 1., uC2*(vein*.8+rim*.4+node*.4)*gl + uC1*vS.y*.6);
  } else if (st==1) { // silk
    float a = smoothstep(0.,.5,ndv);
    float sheen = .5+.5*sin(vUv.y*3.-T*8.+vS.w*20.);
    vec3 c = mix(uC1, uC3, smoothstep(.2,.8,ndv));
    gl_FragColor = outc(c, a*uP.w, uC2*(.15+sheen*.35)*(uP.z+vS.y)*a*uP.w);
  } else if (st==2) { // light thread / bolt
    float core = smoothstep(.55,.85,ndv);
    vec3 c = mix(uC1,uC3,core);
    float a = smoothstep(0.,.4,ndv)*uP.w;
    gl_FragColor = outc(c, a*.85, (uC1*.8+uC2*core)*(uP.z+vS.y)*a);
  } else { // glossy tendril
    float l = dot(N,keyDir())*.5+.5;
    vec3 c = ramp3(l+(n.r-.5)*.3, uC0, uC1, uC2);
    vec3 vn = (viewMatrix*vec4(N,0.)).xyz;
    float sp = aa(.93, dot(vn, normalize(vec3(-.4,.62,.68))));
    float rim = smoothstep(.6,.85,1.-ndv);
    c = mix(c,uC2,rim*.5); c = mix(c,vec3(1.1),sp*.8);
    c = mix(c,uC2,clamp(vS.y*.8,0.,.8));
    gl_FragColor = outc(c, 1., uC2*(rim*.4+vS.y*.5)*(uP.z+vS.y)+uC1*vS.y*.5);
  }
}`;
const STR_STYLE = { vine: 0, silk: 1, light: 2, flesh: 3 };
const strPool = { s: [], t: [] };
const _T = V(), _X = V(), _Y = V(), _prev = V();

// B.set(i, (t, out) => radius) fills strand i. B.glow(i, fn) and B.ero(i, v) are optional.
export function strands(S, style, count, o = {}) {
  const segs = o.segs || 40, sides = o.sides || (style === 'silk' || style === 'light' ? 5 : 10);
  const solid = style === 'vine' || style === 'flesh', pool = strPool[solid ? 's' : 't'];
  const m = pool.pop() || shader({ ...PREMUL, side: THREE.DoubleSide, depthWrite: solid, vertexShader: STR_VS, fragmentShader: STR_FS, uniforms: { uTex: { value: vfxTex() }, uC0: colU(), uC1: colU(), uC2: colU(), uC3: colU(), uP: v4() } });
  setPal(m.uniforms, o.pal); m.uniforms.uP.value.set(STR_STYLE[style], 0, o.glow ?? 0, o.op ?? 1); m.depthTest = o.depthTest ?? true;
  const row = sides + 1, per = (segs + 1) * row, nv = per * count;
  const P = new Float32Array(nv * 3), N = new Float32Array(nv * 3), UV = new Float32Array(nv * 2), A = new Float32Array(nv * 4), I = [];
  for (let s = 0; s < count; s++) {
    const seed = rand(0, 1);
    for (let j = 0; j <= segs; j++) for (let i = 0; i <= sides; i++) {
      const q = s * per + j * row + i; UV[q * 2] = i / sides; A[q * 4] = j / segs; A[q * 4 + 3] = seed;
      if (j < segs && i < sides) I.push(q, q + 1, q + row, q + 1, q + row + 1, q + row);
    }
  }
  const g = new THREE.BufferGeometry();
  const dyn = (arr, n) => new THREE.BufferAttribute(arr, n).setUsage(THREE.DynamicDrawUsage);
  g.setAttribute('position', dyn(P, 3)); g.setAttribute('normal', dyn(N, 3)); g.setAttribute('uv', dyn(UV, 2)); g.setAttribute('aS', dyn(A, 4)); g.setIndex(I);
  const mesh = new THREE.Mesh(g, m); mesh.renderOrder = o.order ?? (solid ? 6 : 16);
  const cs = [], sn = []; for (let i = 0; i <= sides; i++) { cs.push(Math.cos((i / sides) * TAU)); sn.push(Math.sin((i / sides) * TAU)); }
  const pts = Array.from({ length: count }, () => Array.from({ length: segs + 1 }, () => V()));
  const rad = new Float32Array(segs + 1);
  const B = {
    pts, segs, u: m.uniforms,
    set(s, fn, glow) {
      const L = pts[s];
      for (let j = 0; j <= segs; j++) rad[j] = Math.max(0, fn(j / segs, L[j], j) || 0);
      let len = 0;
      for (let j = 0; j <= segs; j++) {
        _T.subVectors(L[Math.min(segs, j + 1)], L[Math.max(0, j - 1)]);
        if (_T.lengthSq() < 1e-10) _T.set(0, 1, 0); _T.normalize();
        if (j === 0) { _X.crossVectors(_T, Math.abs(_T.y) > 0.9 ? _prev.set(1, 0, 0) : _prev.set(0, 1, 0)).normalize(); }
        else { len += L[j].distanceTo(L[j - 1]); _X.addScaledVector(_T, -_X.dot(_T)); if (_X.lengthSq() < 1e-8) _X.set(1, 0, 0); _X.normalize(); }
        _Y.crossVectors(_T, _X);
        const p = L[j], r = rad[j], gl = glow ? (typeof glow === 'number' ? glow : glow(j / segs)) : 0;
        for (let i = 0; i <= sides; i++) {
          const q = s * per + j * row + i, nx = _X.x * cs[i] + _Y.x * sn[i], ny = _X.y * cs[i] + _Y.y * sn[i], nz = _X.z * cs[i] + _Y.z * sn[i];
          P[q * 3] = p.x + nx * r; P[q * 3 + 1] = p.y + ny * r; P[q * 3 + 2] = p.z + nz * r;
          N[q * 3] = nx; N[q * 3 + 1] = ny; N[q * 3 + 2] = nz;
          UV[q * 2 + 1] = len; A[q * 4 + 1] = gl;
        }
      }
    },
    hide(s) { P.fill(0, s * per * 3, (s + 1) * per * 3); },
    ero(v, s = -1) { const a = s < 0 ? 0 : s * per, b = s < 0 ? nv : a + per; for (let q = a; q < b; q++) A[q * 4 + 2] = v; },
    // point and tangent on a strand that was already filled
    at(s, t, out = V(), tan) { const x = clamp(t, 0, 1) * segs, j = Math.min(segs - 1, Math.floor(x)), L = pts[s]; if (tan) tan.subVectors(L[j + 1], L[j]).normalize(); return out.lerpVectors(L[j], L[j + 1], x - j); },
  };
  return live(S, mesh, o.life ?? 2, (f, k, dt) => {
    f.B = B; m.uniforms.uP.value.y = f.t; o.fn?.(B, f.t, k, dt);
    for (const n of ['position', 'normal', 'uv', 'aS']) g.attributes[n].needsUpdate = true;
  }, () => { g.dispose(); pool.push(m); });
}

// ---------- props: instanced solid shapes ----------
const PROP_VS = /* glsl */`
attribute vec4 iA; attribute vec4 iB; attribute vec4 iC; // color+glow, tip color+erosion, seed/flex
varying vec2 vUv; varying vec3 vN; varying vec3 vW; varying vec4 vA; varying vec4 vB; varying vec4 vC; varying vec3 vO;
uniform vec4 uP;
void main(){
  vec3 p = position; vO = position;
  p.z += iC.y*uv.y*uv.y; // flex
  if (iC.z != 0.) { float T = uTime*7.+iC.x*30.; p += normal*iC.z*(sin(p.x*3.1+T)*sin(p.y*2.7-T*.8)+.6*sin(p.z*4.3+p.y*2.+T*1.3)); }
  vec4 w = instanceMatrix*vec4(p,1.);
  mat3 M = mat3(instanceMatrix);
  vec3 sc = vec3(dot(M[0],M[0]),dot(M[1],M[1]),dot(M[2],M[2]));
  vN = M*(normal/max(sc,vec3(1e-8)));
  vW = w.xyz; vUv = uv; vA = iA; vB = iB; vC = iC;
  gl_Position = projectionMatrix*viewMatrix*w;
}`;
const PROP_FS = COMMON + SHADE + /* glsl */`
varying vec2 vUv; varying vec3 vN; varying vec3 vW; varying vec4 vA; varying vec4 vB; varying vec4 vC; varying vec3 vO;
uniform vec4 uP; // style
void main(){
  int st = int(uP.x+.5);
  vec4 n = texture2D(uTex, vUv*vec2(.6,.8)+vC.x*7.);
  float er = 9.;
  if (vB.w>0.) { er = n.r*.75+.2-vB.w*1.05; if (er<0.) discard; }
  vec3 V = snorm(cameraPosition-vW), N = snorm(vN); if (dot(N,V)<0.) N=-N;
  float ndv = clamp(dot(N,V),0.,1.), fr = 1.-ndv;
  float l = dot(N,keyDir())*.5+.5;
  vec3 base = mix(vA.rgb, vB.rgb, smoothstep(.1,1.,vUv.y));
  vec3 c; vec3 g = vec3(0.); float gl = vA.w;
  vec3 vn = (viewMatrix*vec4(N,0.)).xyz;
  float sp = aa(.95, dot(vn, normalize(vec3(-.4,.62,.68))));
  if (st<=1) { // leaf, petal
    float x = vUv.x*2.-1., ax = abs(x);
    float side = st==0 ? (x>0. ? .08 : -.08) : 0.;
    vec3 dk = base*vec3(.32,.42,.55), lt = mix(base*1.25, vec3(1.,1.,.8), .18);
    c = ramp3(l+side, dk, base, lt);
    if (st==0) {
      float mid = aa(0., .05*(1.-vUv.y*.7)-ax);
      float vein = aa(0., .07-abs(fract(vUv.y*6.-ax*1.6)-.5))*(1.-smoothstep(.5,.85,ax));
      c = mix(c, lt*1.1, max(mid, vein*.45));
      float edge = smoothstep(.72,.95,ax);
      c = mix(c, mix(lt,vec3(1.),.4), edge*clamp(gl,0.,1.)*.8);
      g = (base*(.25+edge*1.3+mid*.6) + vec3(1.,1.,.85)*edge*.3)*gl;
    } else {
      c = mix(c, base*1.1+vec3(.06), .35);
      float st2 = .5+.5*sin(x*14.);
      c *= .95+.08*st2;
      g = base*gl*(.15+.6*(1.-vUv.y)+fr*.4);
    }
  } else if (st==2) { // chitin / glossy solid
    vec3 dk = base*vec3(.3,.3,.5), lt = mix(base*1.3, vec3(1.), .2);
    c = ramp3(l, dk, base, lt);
    float rim = smoothstep(.6,.8,fr);
    c = mix(c, lt, rim*.6); c = mix(c, vec3(1.15), sp*.85);
    g = vA.rgb*gl*(.2+rim*1.0+vUv.y*.3) + vec3(.3)*sp;
  } else if (st==3) { // seed with glowing seams
    vec3 dk = base*vec3(.3,.35,.5), lt = mix(base*1.3, vec3(1.,1.,.8), .2);
    c = ramp3(l, dk, base, lt);
    float seam = aa(0., .1+gl*.08-abs(fract(vUv.x*6.+.5)-.5)*2.*.5);
    float vein = aa(.68, n.g*.8+n.r*.3);
    float s = max(seam, vein*.7)*clamp(gl*1.5,0.,1.);
    c = mix(c, vec3(1.,1.,.8), s*.8); c = mix(c, vec3(1.1), sp*.6);
    g = (vB.rgb*1.1+vec3(.2,.2,.05))*s*min(gl,2.)*1.2 + vB.rgb*fr*fr*min(gl,2.)*.6;
  } else { // spotted cap
    vec3 dk = base*vec3(.4,.3,.5), lt = mix(base*1.25, vec3(1.), .2);
    c = ramp3(l, dk, base, lt);
    float spot = aa(.6, texture2D(uTex, vO.xz*.8+vC.x).a)*step(.3,vUv.y);
    c = mix(c, ramp3(l, vec3(.6,.55,.6), vec3(.95,.92,.85), vec3(1.1)), spot);
    if (vUv.y<.2) c = vec3(.75,.62,.5)*(.6+.4*l);
    g = base*gl*(.3+fr)+vec3(1.,.9,.6)*spot*gl*.6;
  }
  if (er<.08) { c = vB.rgb; g += vB.rgb*1.2; }
  c = mix(c, hdFog(c,vW), .5);
  gl_FragColor = outc(c, 1., g);
}`;
const PROP_STYLE = { leaf: 0, petal: 1, chitin: 2, seed: 3, cap: 4 };
const propMats = {};
const propMat = (st) => (propMats[st] ||= shader({ ...PREMUL, side: THREE.DoubleSide, depthWrite: true, vertexShader: PROP_VS, fragmentShader: PROP_FS, uniforms: { uTex: { value: vfxTex() }, uP: { value: new THREE.Vector4(PROP_STYLE[st], 0, 0, 0) } } }));

const _m = new THREE.Matrix4(), _s = V();
// Immediate-mode batch: inside fn(P, t, k, dt) call P.put(...) for each visible instance.
export function props(S, geo, style, max, o = {}) {
  const src = NG[geo](), g = new THREE.BufferGeometry();
  g.setIndex(src.index); for (const k of ['position', 'normal', 'uv']) g.setAttribute(k, src.attributes[k]);
  const bufs = ['iA', 'iB', 'iC'].map((n) => { const b = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4).setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, b); return b; });
  const mesh = new THREE.InstancedMesh(g, propMat(style), max); mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); mesh.count = 0; mesh.renderOrder = o.order ?? 7;
  const [A, B, C] = bufs.map((b) => b.array);
  let n = 0;
  const P = {
    max,
    put(p, q, s, c0, c1 = c0, glow = 0, ero = 0, seed = 0, flex = 0, wob = 0) {
      if (n >= max || ero >= 1) return;
      if (typeof s === 'number') { if (s < 0.002) return; _s.setScalar(s); } else { if (Math.abs(s.y) < 0.002) return; _s.copy(s); }
      _m.compose(p, q, _s); _m.toArray(mesh.instanceMatrix.array, n * 16);
      const a = rgb(c0), b = rgb(c1), j = n * 4;
      A[j] = a[0]; A[j + 1] = a[1]; A[j + 2] = a[2]; A[j + 3] = glow;
      B[j] = b[0]; B[j + 1] = b[1]; B[j + 2] = b[2]; B[j + 3] = ero;
      C[j] = seed; C[j + 1] = flex; C[j + 2] = wob; n++;
    },
  };
  return live(S, mesh, o.life ?? 2, (f, k, dt) => {
    n = 0; f.P = P; o.fn?.(P, f.t, k, dt); mesh.count = n;
    mesh.instanceMatrix.needsUpdate = true; for (const b of bufs) b.needsUpdate = true;
  }, () => { mesh.dispose(); g.dispose(); });
}

// ---------- sprites ----------
export const SP = { orb: 0, z: 1, plus: 2, spore: 3, cloud: 4, zap: 5, mote: 6, moon: 7, bug: 8, bubble: 9, streak: 10, drop: 11, flake: 12 };
const SPR_VS = /* glsl */`
attribute vec4 iP; attribute vec4 iC; attribute vec4 iD; attribute vec4 iE; // pos+size, color+alpha, shape/rot/k/glow, dir+stretch or seed
varying vec2 vQ; varying vec4 vC; varying vec4 vD; varying float vSeed; varying float vNear;
void main(){
  vQ = position.xy; vC = iC; vD = iD;
  vec4 mv = viewMatrix*vec4(iP.xyz,1.); float s = iP.w;
  vNear = smoothstep(.5,2.,-mv.z);
  int sh = int(iD.x+.5);
  if (sh==10 || sh==11) {
    vec3 vv = mat3(viewMatrix)*iE.xyz; float l = length(vv.xy);
    vec2 d = l>1e-4 ? vv.xy/l : vec2(0.,1.); vec2 w = vec2(-d.y,d.x);
    float len = s + iE.w*l;
    mv.xy += w*position.x*s + d*(position.y*len-(len-s)*.7); vSeed = 0.;
  } else {
    float c = cos(iD.y), n = sin(iD.y); vSeed = iE.x;
    mv.xy += vec2(position.x*c-position.y*n, position.x*n+position.y*c)*s;
  }
  gl_Position = projectionMatrix*mv;
}`;
const SPR_FS = COMMON + /* glsl */`
varying vec2 vQ; varying vec4 vC; varying vec4 vD; varying float vSeed; varying float vNear;
float sdSeg(vec2 p, vec2 a, vec2 b){ vec2 pa=p-a, ba=b-a; return length(pa-ba*clamp(dot(pa,ba)/dot(ba,ba),0.,1.)); }
float sdBox(vec2 p, vec2 b){ vec2 d=abs(p)-b; return length(max(d,0.))+min(max(d.x,d.y),0.); }
void main(){
  int sh = int(vD.x+.5); float k = vD.z, I = vD.w; vec2 q = vQ; float r = length(q);
  vec3 c = vC.rgb, g = vec3(0.); float a = 0.;
  float edge = 1.-smoothstep(.7,1.,r);
  if (sh==0) { // life orb
    float body = aa(0., .42-r), core = aa(0., .24-length(q-vec2(-.04,.05)));
    float halo = max(0.,1.-r); halo*=halo;
    g = c*halo*I*1.2 + mix(c,vec3(1.),.5)*core*I*.6;
    c = mix(c, mix(c,vec3(1.),.75), core); a = body*.9;
  } else if (sh==1 || sh==2) { // Z and plus, with an outline
    float d = sh==1 ? min(min(sdSeg(q,vec2(-.42,.45),vec2(.42,.45)), sdSeg(q,vec2(.42,.45),vec2(-.42,-.45))), sdSeg(q,vec2(-.42,-.45),vec2(.42,-.45)))-.13
                    : min(sdBox(q,vec2(.55,.16)), sdBox(q,vec2(.16,.55)))-.06;
    float fill = aa(0.,-d), line = aa(0.,.16-d);
    g = c*exp(-max(d,0.)*7.)*.5*I*(1.-smoothstep(.8,1.,max(abs(q.x),abs(q.y))));
    c = mix(c*.25, mix(c,vec3(1.),.6+.3*q.y), fill); a = line;
  } else if (sh==3) { // spiky spore
    float an = atan(q.y,q.x+1e-5);
    float R = .5+.16*pow(abs(cos(an*5.)),6.);
    a = aa(0.,R-r);
    float l = dot(q, vec2(-.6,.8));
    c = mix(c*vec3(.75,.55,.5), c, aa(-.1,l)); c = mix(c, mix(c,vec3(1.),.6), aa(0.,.14-length(q-vec2(-.18,.2))));
    c = mix(c*.6, c, aa(.0,R-r-.08));
    g = vC.rgb*max(0.,1.-r)*I*.6;
  } else if (sh==4) { // soft cloud
    vec4 n = texture2D(uTex, q*.35+vSeed*13.+vec2(k*.15,0.));
    float f = 1.-r*1.1+(n.r-.5)*.6-k*.45;
    a = smoothstep(0.,.4,f)*edge;
    c = mix(c*vec3(.72,.72,.92), c, smoothstep(-.5,.4,q.y+(n.r-.5)));
    g = vC.rgb*a*I*.4;
  } else if (sh==5) { // zigzag spark
    float fl = floor(k*10.)+vSeed*50.;
    float y = q.y*3.; float i = floor(y);
    float x0 = (hdHash(vec2(i,fl))-.5)*.9, x1 = (hdHash(vec2(i+1.,fl))-.5)*.9;
    float d = sdSeg(q, vec2(x0,i/3.), vec2(x1,(i+1.)/3.));
    float w = .07*(1.-abs(q.y)*.8);
    a = aa(0.,w-d)*step(abs(q.y),.95);
    g = c*exp(-d*9.)*I*(1.-abs(q.y)); c = mix(c,vec3(1.),aa(0.,w*.5-d));
  } else if (sh==6) { // soft mote
    float s = max(0.,1.-r);
    a = aa(0.,.3-r)*.7; g = c*(s*s+a*.5)*I; c = mix(c,vec3(1.),.4);
  } else if (sh==7) { // crescent moon
    float d = max(r-.62, .55-length(q-vec2(.28,.16)));
    a = aa(0.,-d);
    g = c*(exp(-max(d,0.)*5.)*.6+a*.5)*I*edge;
    c = mix(c, vec3(1.), .35+.3*smoothstep(.1,0.,-d));
  } else if (sh==8) { // tiny winged bug
    float flap = .35+.65*abs(sin(uTime*60.+vSeed*40.));
    vec2 w = vec2(abs(q.x)-.38, q.y-.15);
    float wing = aa(0., .4-length(w*vec2(1.,1.6/flap)));
    float body = aa(0., .3-length(q*vec2(1.5,.8)));
    float stripe = step(.5,fract(q.y*4.));
    g = c*max(0.,1.-r)*I*.5;
    c = mix(vec3(.9,.95,1.), mix(c, c*.15, stripe*.8), body); a = max(body, wing*.6);
  } else if (sh==9) { // toxic bubble
    float m = aa(0.,.9-r), rim = smoothstep(.45,.85,r);
    float hl = aa(0.,.2-length(q-vec2(-.35,.38)));
    a = m*max(.45, max(rim,hl));
    g = c*rim*m*I*.6; c = mix(c*.7, c*1.2, rim); c = mix(c, vec3(1.2), hl);
  } else if (sh==10) { // streak
    float w = mix(.1,1.,smoothstep(-1.,.7,q.y))*(1.-smoothstep(.7,1.,q.y)*.7);
    float d = abs(q.x)/max(w,.05); float m = (1.-smoothstep(.3,1.,d))*smoothstep(-1.,.3,q.y);
    a = m*.7; g = c*m*I*.7; c = mix(c,vec3(1.),(1.-smoothstep(0.,.5,d))*.6);
  } else if (sh==11) { // droplet in any colour
    float w = q.y>.3 ? sqrt(max(0.,1.-pow((q.y-.3)/.7,2.))) : mix(.2,1.,smoothstep(-1.,.3,q.y));
    float d = abs(q.x)/max(w,.02);
    a = aa(0.,1.-d)*step(abs(q.y),.995);
    float hl = aa(0.,.3-length(vec2(q.x+.3,(q.y-.35)*.9)));
    g = c*smoothstep(.5,1.,d)*a*I*.5;
    c = mix(c*1.1, c*.5, smoothstep(.1,.9,q.x/max(w,.1))*.7); c = mix(c, mix(vC.rgb,vec3(1.),.4), smoothstep(.7,1.,d)*.5); c = mix(c, vec3(1.2), hl);
  } else { // round powder fleck
    a = aa(0.,.7-r); c = mix(c*.8, mix(c,vec3(1.),.3), aa(0.,q.y-q.x*.5)); g = vC.rgb*max(0.,1.-r)*I*.6;
  }
  float o = vC.a*vNear;
  gl_FragColor = outc(c, a*o, g*o);
}`;
let sprMat, sprTop;
const spriteMat = (top) => {
  const mk = () => shader({ ...PREMUL, side: THREE.DoubleSide, depthTest: !top, vertexShader: SPR_VS, fragmentShader: SPR_FS, uniforms: { uTex: { value: vfxTex() } } });
  return top ? (sprTop ||= mk()) : (sprMat ||= mk());
};

// Sprite batch with both immediate drawing and simple simulated particles.
// fn(B, t, k, dt) may call B.put(shape, p, size, color, {a, I, rot, k, seed, dir, len}).
// B.add(shape, p, v, o) spawns a simulated sprite.
export function sprites(S, max, o = {}) {
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
  const bufs = ['iP', 'iC', 'iD', 'iE'].map((n) => { const b = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4).setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, b); return b; });
  g.instanceCount = 0;
  const mesh = new THREE.Mesh(g, spriteMat(!!o.top)); mesh.renderOrder = o.order ?? (o.top ? 29 : 21);
  const [P, C, D, E] = bufs.map((b) => b.array);
  let n = 0; const sim = [];
  const write = (sh, x, y, z, s, c, a, rot, k, I, ex, ey, ez, ew) => {
    if (n >= max || s < 0.002 || a <= 0.003) return; const j = n++ * 4;
    P[j] = x; P[j + 1] = y; P[j + 2] = z; P[j + 3] = s; C[j] = c[0]; C[j + 1] = c[1]; C[j + 2] = c[2]; C[j + 3] = a;
    D[j] = sh; D[j + 1] = rot; D[j + 2] = k; D[j + 3] = I; E[j] = ex; E[j + 1] = ey; E[j + 2] = ez; E[j + 3] = ew;
  };
  const B = {
    put(sh, p, s, c, a = 1, I = 1, rot = 0, k = 0, seed = 0) { write(sh, p.x, p.y, p.z, s, rgb(c), a, rot, k, I, seed, 0, 0, 0); },
    trail(sh, p, dir, len, s, c, a = 1, I = 1) { write(sh, p.x, p.y, p.z, s, rgb(c), a, 0, 0, I, dir.x, dir.y, dir.z, len); },
    add(sh, p, v, q = {}) {
      if (sim.length >= max) return null;
      const it = { sh, x: p.x, y: p.y, z: p.z, vx: v?.x || 0, vy: v?.y || 0, vz: v?.z || 0, t: -(q.delay || 0), life: q.life || 0.8, s: q.s ?? 0.15, s1: q.s1 ?? q.s ?? 0.15, c: rgb(q.c ?? 0xffffff), a: q.a ?? 1, I: q.I ?? 1, g: q.g || 0, drag: q.drag || 0, rot: q.rot ?? 0, spin: q.spin || 0, wob: q.wob || 0, seed: rand(), floor: q.floor || false, str: q.str ?? 0.03, pop: q.pop || false, att: q.att ?? 0.12, fade: q.fade ?? 0.35 };
      sim.push(it); return it;
    },
  };
  o.init?.(B);
  return live(S, mesh, o.life ?? 2, (f, k, dt) => {
    n = 0; f.B = B;
    let m = 0;
    for (let i = 0; i < sim.length; i++) {
      const it = sim[i]; it.t += dt; if (it.t >= it.life) continue;
      if (it.t >= 0) {
        const d = Math.exp(-it.drag * dt); it.vx *= d; it.vy = it.vy * d - it.g * dt; it.vz *= d;
        if (it.wob) { it.vx += Math.sin(it.t * 5 + it.seed * 40) * it.wob * dt; it.vz += Math.cos(it.t * 4.3 + it.seed * 70) * it.wob * dt; it.vy += Math.sin(it.t * 3.1 + it.seed * 20) * it.wob * 0.4 * dt; }
        it.x += it.vx * dt; it.y += it.vy * dt; it.z += it.vz * dt; it.rot += it.spin * dt;
        if (it.floor && it.y < 0.03 && it.vy < 0) continue;
        const u = it.t / it.life, inn = Math.min(1, u / it.att);
        let s = it.s + (it.s1 - it.s) * (1 - (1 - u) ** 2);
        s *= it.pop ? 1 + 2.7 * (inn - 1) ** 3 + 1.7 * (inn - 1) ** 2 : 0.5 + 0.5 * inn;
        const a = it.a * Math.min(1, (1 - u) / it.fade) * (it.pop ? 1 : inn);
        if (it.sh === 10 || it.sh === 11) { const sp = Math.hypot(it.vx, it.vy, it.vz) || 1; write(it.sh, it.x, it.y, it.z, s, it.c, a, 0, u, it.I, it.vx / sp, it.vy / sp, it.vz / sp, Math.min(sp * it.str, s * 12)); }
        else write(it.sh, it.x, it.y, it.z, s, it.c, a, it.rot, u, it.I, it.seed, 0, 0, 0);
      }
      sim[m++] = it;
    }
    sim.length = m;
    o.fn?.(B, f.t, k, dt);
    g.instanceCount = n;
    for (const b of bufs) { b.clearUpdateRanges(); b.addUpdateRange(0, Math.max(4, n * 4)); b.needsUpdate = true; }
  }, () => g.dispose());
}

// ---------- cards ----------
export const NC = { pool: 0, web: 1, bloom: 2, rays: 3, splat: 4 };
const CARD_VS = /* glsl */`varying vec2 vUv; varying vec3 vW; void main(){ vUv=uv; vW=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.); }`;
const CARD_FS = COMMON + /* glsl */`
varying vec2 vUv; varying vec3 vW;
uniform vec3 uC0; uniform vec3 uC1; uniform vec3 uC2; uniform vec3 uC3;
uniform vec4 uEro; uniform vec4 uK; // kind, k, seed, extra
float h1(float n){ return fract(sin(n*127.1+uK.z*311.7)*43758.5453); }
void main(){
  vec2 p = vUv*2.-1.; float r = length(p); float an = atan(p.y,p.x+1e-6); float u = an/6.28318+.5;
  int kind = int(uK.x+.5); float k = uK.y, T = uEro.z, G = uEro.w;
  vec3 c = uC1, g = vec3(0.); float a = 0.;
  if (kind==0 || kind==4) { // toxic pool / splat
    vec4 n = texture2D(uTex, p*.4+uK.z);
    float N = 11.; float s = u*N; float i = floor(s);
    float ray = (h1(i)*.35)*pow(max(0.,1.-abs(fract(s)-.5)*2.4),2.);
    float f = (kind==4 ? .5+ray : .68) - r + (n.r-.5)*.45 - uEro.x;
    float sat = kind==4 ? aa(.62, texture2D(uTex,p*.9+uK.z*3.).a)*step(r,.92)*(1.-uEro.x) : 0.;
    float m = max(aa(0.,f), sat);
    float inner = smoothstep(.05,.4,f);
    c = mix(uC1, uC0, inner*.75);
    float lip = aa(0.,.05-abs(f-.06));
    c = mix(c, uC2, lip*.7);
    vec4 b = texture2D(uTex, p*.8+vec2(T*.04,-T*.03)+uK.z);
    float sw = aa(.7, b.g*.8+n.r*.3)*inner;
    c = mix(c, uC2, sw*.4);
    float bub = 0.;
    for (int j=0;j<4;j++){ float fj=float(j); float tt=T*1.3+fj*.27; float ph=fract(tt), id=floor(tt); vec2 o=(vec2(h1(fj+id*7.),h1(fj*3.+id*5.))-.5)*.8; float d=length(p-o); bub += aa(0.,.015-abs(d-ph*.16))*(1.-ph); }
    bub *= inner*uK.w;
    c = mix(c, uC3, clamp(bub,0.,1.)*.7);
    c = mix(c, hdDim(c), .5);
    a = m*.92; g = uC2*(sw*.5+lip*.3+bub*.6)*m*G;
  } else if (kind==1) { // spider web
    float N = 12.; float s = u*N; float fr = fract(s);
    float sp = abs(fract(s+.5)-.5)*6.28318/N*r;
    float sag = r + .05*sin(fr*3.14159)*r*1.6;
    float ringd = abs(fract(sag*7.)-.5)/7.;
    float w = .006+r*.004;
    float m = max(aa(0.,w-sp), aa(0.,w*.8-ringd)*step(.12,r));
    float lim = .95-.06*sin(fr*3.14159);
    m *= aa(0.,lim-r)*aa(r,k*1.1);
    c = mix(uC1,uC3,.6); a = m*.9; g = uC2*m*G*(.4+.4*sin(r*12.-T*6.));
  } else if (kind==2) { // floral sigil
    float rot = T*.6;
    float pet = abs(cos((an+rot)*4.));
    float pet2 = abs(cos((an-rot*.7)*6.));
    float l1 = aa(0.,.018-abs(r-(.25+pet*.4)));
    float l2 = aa(0.,.012-abs(r-(.55+pet2*.3)));
    float l3 = aa(0.,.015-abs(r-.93)) + aa(0.,.012-abs(r-.2));
    float fill = (1.-smoothstep(.0,.02,r-(.25+pet*.4)))*.18;
    float m = clamp(l1+l2+l3,0.,1.);
    float rev = aa(r,k*1.2);
    c = mix(uC1,uC3,m*.5); a = (m*.75+fill)*rev; g = uC1*(m+fill)*rev*G;
  } else if (kind==3) { // god rays
    float s1 = texture2D(uTex, vec2(u*2.+T*.03+uK.z, .3)).b, s2 = texture2D(uTex, vec2(u*3.-T*.05, .7)).b;
    float rays = smoothstep(.5,.85,s1*.6+s2*.5);
    float fall = max(0.,1.-r);
    float core = exp(-r*6.);
    g = (uC1*rays*fall*fall*1.4 + uC2*core)*G*(1.-smoothstep(.8,1.,r));
    c = uC2; a = rays*fall*.15;
  }
  gl_FragColor = outc(c, a*uEro.y, g*uEro.y);
}`;
const cardPool = [];
export function card(S, kind, o = {}) {
  const m = cardPool.pop() || shader({ ...PREMUL, side: THREE.DoubleSide, vertexShader: CARD_VS, fragmentShader: CARD_FS, uniforms: { uTex: { value: vfxTex() }, uC0: colU(), uC1: colU(), uC2: colU(), uC3: colU(), uEro: v4(), uK: v4() } });
  const u = m.uniforms; setPal(u, o.pal); u.uEro.value.set(0, 1, rand(0, 5), o.glow ?? 0.6); u.uK.value.set(kind, 0, rand(0, 1), o.x ?? 1); m.depthTest = o.depthTest ?? true;
  const mesh = new THREE.Mesh(GEO.quad(), m); mesh.renderOrder = o.order ?? 3;
  return live(S, mesh, o.life ?? 1, (f, k, dt) => { f.e = u.uEro.value; f.kk = u.uK.value; u.uEro.value.z += dt; o.fn?.(f, k, dt); }, () => cardPool.push(m));
}

// ---------- orientation helpers ----------
const _a = V(), _b = V(), _d = V(), _bm = new THREE.Matrix4(), _q = new THREE.Quaternion(), YAX = V(0, 1, 0);
// Quaternion that points a prop's +Y along dir and turns its +Z face toward `face`.
export function orient(out, dir, face, roll = 0) {
  _a.copy(dir); if (_a.lengthSq() < 1e-10) _a.set(0, 1, 0); _a.normalize();
  _b.copy(face || YAX); _d.crossVectors(_a, _b);
  if (_d.lengthSq() < 1e-8) _d.crossVectors(_a, Math.abs(_a.x) < 0.9 ? _b.set(1, 0, 0) : _b.set(0, 0, 1));
  _d.normalize(); _b.crossVectors(_d, _a);
  out.setFromRotationMatrix(_bm.makeBasis(_d, _a, _b));
  if (roll) out.multiply(_q.setFromAxisAngle(YAX, roll));
  return out;
}

// One sample of each material family, for shader prewarming.
export function warmSamples(S, { skins = [], pal }) {
  const a = V(), b = V(0, 1, 0);
  for (const k of skins) tube(S, k, { a, b, pal });
  strands(S, 'silk', 1, { segs: 2, pal }); props(S, 'leaf', 'leaf', 1); sprites(S, 1); card(S, 0, { pal });
}
