import * as THREE from 'three';
import { GEO } from '../../geo.js';
import { V, rand, seg, ease, lerp, TAU } from '../../stage.js';
import { faceCam } from '../../kit.js';
import { defMat, mesh, u4, uc, utex, shader, PREMUL, COMMON, EP } from './core.js';

const VS = /* glsl */`varying vec2 vUv; varying vec3 vW; void main(){ vUv=uv; vW=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.); }`;
const FS = COMMON + /* glsl */`
varying vec2 vUv; varying vec3 vW;
uniform vec4 uA; // kind, k, seed, opacity
uniform vec4 uB; // glow, erosion, aspect, extra
uniform vec3 uC0; uniform vec3 uC1; uniform vec3 uC2;
float h1(float n){ return fract(sin(n*127.1+uA.z*311.7)*43758.5453); }
float triw(float x){ return abs(fract(x)-.5)*2.-.5; }
// distance to a jagged radial fracture field; returns signed inside
float fracture(vec2 p, float N, float W, float grow){
  float r = length(p), u = atan(p.y,p.x+1e-6)/6.28318+.5;
  float best = -1.;
  for (int i=0;i<12;i++){
    float fi=float(i); if (fi>=N) break;
    float a = (fi+h1(fi)*.7)/N*6.28318;
    vec2 d = vec2(cos(a),sin(a)); float x = dot(p,d), y = dot(p,vec2(-d.y,d.x));
    y += (triw(x*2.2+h1(fi+3.))*.12 + triw(x*5.3+h1(fi+9.))*.04)*smoothstep(0.,.3,x);
    float len = (.55+.42*h1(fi+20.));
    float w = W*max(0.,1.-x/len);
    float f = w-abs(y); f = min(f, x+.02); f = min(f, (grow*len-x)*2.);
    // side branch
    float bx = len*.45; vec2 q = vec2(x-bx, (y)*(h1(fi+5.)>.5?1.:-1.));
    float by = q.y - q.x*.7 - triw(q.x*6.)*.03;
    float bf = min(W*.5*max(0.,1.-q.x/(len*.4))-abs(by), q.x); bf = min(bf,(grow*len-x)*2.);
    best = max(best, max(f,bf));
  }
  return best;
}
void main(){
  vec2 p = vUv*2.-1.; float r = length(p); int kind = int(uA.x+.5); float k = uA.y, sd = uA.z;
  vec3 c = uC0; float a = 0.; vec3 g = vec3(0.);
  float ang = atan(p.y,p.x+1e-6), u = ang/6.28318+.5;
  if (kind==0) { // crater with fractures
    vec4 n = texture2D(uTex, p*.5+sd);
    float f = fracture(p, 9., .05, k);
    float pit = .34-r+(n.r-.5)*.25;
    float ring = abs(r-.5-(n.r-.5)*.3-triw(u*14.)*.04); float rf = min(.012-ring, texture2D(uTex,vec2(u*1.5,sd)).r-.45);
    f = max(f, k>.6? rf : -1.);
    float cr = aa(0., f);
    float dustA = smoothstep(-.1,.35,.75-r+(n.r-.5)*.6);
    c = hdDim(mix(uC0*2.2, uC0, max(cr, smoothstep(0.,.15,pit))));
    a = max(max(cr*.9, smoothstep(-.02,.1,pit)*.75), dustA*.3);
    g = mix(uC1,uC2,aa(.015,f))*cr*uB.x*2.2*(1.-r*.7) + uC1*exp(-max(-f,0.)*30.)*.35*uB.x*(1.-r);
    a *= 1.-uB.y;
  } else if (kind==1) { // long fissure along y
    float x = p.x, y = vUv.y; float asp = uB.z;
    float off = triw(y*asp*.9+sd*7.)*.5 + triw(y*asp*2.7+sd*3.)*.22;
    float n = texture2D(uTex, vec2(x*.3, y*asp*.4)+sd).r;
    float env = smoothstep(0.,.08,y)*(1.-smoothstep(.85,1.,y)) ;
    float w = (.16+.14*n)*env*clamp((k-y)*6.,0.,1.);
    float f = w-abs(x-off); if (y>k) f=-1.;
    // hairline branches
    float cy = y*asp*1.6; float ci = floor(cy); float side = h1(ci)>.5?1.:-1.;
    float lx = (x-off)*side; float ly = (fract(cy)-.15)*1.25;
    float bf = (.05*(1.-lx/.8)) - abs(ly - lx*.5 - triw(lx*4.)*.06); bf = min(bf, lx); if (y>k || h1(ci+7.)<.35) bf=-1.;
    f = max(f,bf);
    float cr = aa(0.,f);
    float lip = smoothstep(-.25,0.,f)*(1.-cr)*step(y,k);
    c = hdDim(mix(uC0*2.5,uC0,cr)); a = max(cr*.95, lip*.35)*(1.-uB.y);
    float core = aa(.06,f);
    g = (mix(uC1,uC2,core)*cr*2.4 + uC1*exp(-max(-f,0.)*9.)*.5*step(y,k)*env)*uB.x*(.85+.15*sin(uTime*12.+y*20.));
    g *= 1.-smoothstep(.8,1.,abs(x));
  } else if (kind==2) { // mud splat
    vec4 n = texture2D(uTex, p*.45+sd);
    float lobes = texture2D(uTex, vec2(u*2.+sd, sd*.7)).b;
    float R = .42 + (lobes-.5)*.45 + (n.r-.5)*.2;
    float f = R-r;
    for (int i=0;i<9;i++){ float fi=float(i); float an=h1(fi)*6.283; float d=.55+h1(fi+11.)*.33; vec2 o=vec2(cos(an),sin(an))*d; f=max(f,(.03+h1(fi+4.)*.06)-length(p-o)); }
    f -= uB.y*.4;
    a = aa(0.,f)*.95;
    float inner = smoothstep(0.,.12,f);
    vec3 base = mix(uC0, uC1, inner*(.6+.4*smoothstep(.4,.6,n.a)));
    float hl = aa(.0, .025-abs(f-.07))*smoothstep(.1,.5,dot(normalize(p+1e-4),vec2(-.6,.8)))*step(.4,n.r);
    c = mix(base, uC2, hl*.8);
    if (uB.w<.5) c = mix(c, hdDim(c), .6);
  } else if (kind==3) { // soft contact shadow
    a = (1.-smoothstep(.2,1.,r))*.55; c = vec3(.03,.02,.05);
  } else if (kind==4) { // electric ground web
    float t = floor(uTime*14.);
    vec4 n = texture2D(uTex, p*.55+sd+vec2(t*.137,t*.291)*.15);
    float f = fracture(p, 11., .035, k);
    float cr = aa(0.,f);
    float web = aa(.72,n.g)*(1.-smoothstep(.2,.7*k+.01,r))*.6;
    float m = max(cr,web);
    c = mix(uC1,uC2,aa(.01,f)); a = m*.85;
    g = (mix(uC1,uC2,.5)*m*1.3 + uC1*exp(-max(-f,0.)*25.)*.4*(1.-r) + uC1*max(0.,1.-r)*.25)*uB.x;
  } else if (kind==5) { // chrome claw gash along y, revealed top to bottom
    float y = 1.-vUv.y; // 0 at top
    float bend = (1.-p.y*p.y)*.35;
    float prof = pow(max(0.,sin(3.14159*clamp(y*1.05,0.,1.))),.8);
    float w = .34*prof*(1.-uB.y*.8);
    float x = (p.x-bend+.15)/max(w,.001);
    float f = (1.-abs(x))*w; f = min(f,(k*1.1-y)*3.);
    a = aa(0.,f)*step(.001,w);
    // polished steel: bright edge, dark core line, cool body
    c = mix(uC0, uC1, aa(-.2,x)); c = mix(c, uC2, aa(.35,x)); c = mix(c, uC2, aa(.7,-x)*.7);
    float sheen = exp(-pow(abs(y-(uB.w*1.6-.3))*6.,2.));
    g = (uC1*.5 + uC2*aa(.35,x)*.8 + vec3(1.)*sheen*2.)*a*uB.x + uC1*exp(-max(-f,0.)*12.)*.45*uB.x*prof*step(y,k)*(1.-smoothstep(.7,1.,abs(p.x)));
  } else if (kind==6) { // furrow along y
    float y = vUv.y, asp=uB.z; vec4 n = texture2D(uTex, vec2(p.x*.6, y*asp*.25)+sd);
    float f = .8-abs(p.x)+(n.r-.5)*.4; f = min(f,(k-y)*asp); f=min(f,y*asp*1.5);
    float groove = sin(p.x*14.+n.r*3.);
    c = hdDim(mix(uC0,uC1,smoothstep(-.3,.6,groove)*.7 + smoothstep(.2,0.,f)*.3));
    a = smoothstep(0.,.12,f-uB.y*.8)*.75;
    g = uC2*aa(.6,n.g)*uB.x*a;
  } else if (kind==7) { // jagged electric shock ring
    float t = floor(uTime*20.);
    float R = .8 + triw(u*18.+t*.37)*.07 + triw(u*7.+t*.11)*.06;
    float w = .05*(1.-k)+.012;
    float d = abs(r-R);
    float brk = aa(0., texture2D(uTex, vec2(u*2.,sd+t*.05)).r+.5-k*1.1);
    a = aa(0., w-d)*brk;
    c = mix(uC1, vec3(1.), aa(0., w*.5-d));
    g = (uC1*exp(-d*14.)*.7*brk + c*a*.8)*uB.x*(1.-smoothstep(.9,1.,r));
  }
  gl_FragColor = outc(c, a*uA.w, g*uA.w*(1.-uB.y));
}`;
defMat('ecard', () => shader({ ...PREMUL, side: THREE.DoubleSide, vertexShader: VS, fragmentShader: FS, uniforms: { uTex: utex(), uA: u4(), uB: u4(), uC0: uc(), uC1: uc(), uC2: uc() } }));

export function ecard(S, kind, life, o, fn) {
  return mesh(S, 'ecard', null, life, (f, k, dt) => fn(f, k, dt, f.U.uA.value, f.U.uB.value), { order: o.order ?? 2, depthTest: o.depthTest, init: (f) => {
    f.U.uA.value.set(kind, 0, rand(0, 1), o.op ?? 1); f.U.uB.value.set(o.glow ?? 0, 0, o.asp ?? 1, o.extra ?? 0);
    f.U.uC0.value.set(o.c0 ?? 0x2a1c24); f.U.uC1.value.set(o.c1 ?? 0xffa030); f.U.uC2.value.set(o.c2 ?? 0xfff0b0);
  } });
}
const flat = (m, p, rot = 0, y = 0.08) => { m.position.set(p.x, y, p.z); m.rotation.set(-Math.PI / 2, 0, rot); };

export function crater(S, p, r, o = {}) {
  const pal = o.pal || EP.rock, rot = rand(0, TAU), gl = o.glow ?? 0.6;
  return ecard(S, 0, o.life || 3.2, { c0: 0x2e2030, c1: pal[1], c2: pal[2], glow: gl }, (f, k, dt, A, B) => {
    if (f.t === 0) { flat(f.mesh, p, rot, 0.075 + rand(0, 0.01)); f.mesh.scale.setScalar(r); }
    A.y = ease.out(seg(f.t, 0, o.grow || 0.25)); B.x = gl * (1 - seg(f.t, o.hold ?? 0.2, (o.hold ?? 0.2) + 1.1)); B.y = seg(k, 0.65, 1);
  });
}
// Strip from a to b on the ground. Returns f; set f.k to drive the reveal manually.
function strip(S, kind, a, b, w, o) {
  const d = V(b.x - a.x, 0, b.z - a.z), L = Math.max(0.1, d.length()), mid = a.clone().lerp(b, 0.5);
  const rot = Math.atan2(-d.x, -d.z);
  return ecard(S, kind, o.life || 3.5, { ...o, asp: L / (w * 2) }, (f, k, dt, A, B) => {
    if (f.t === 0) { flat(f.mesh, mid, rot, 0.09); f.mesh.scale.set(w, L / 2, 1); f.rev = 0; }
    A.y = f.manual ? f.rev : seg(f.t, 0, o.grow || 0.4) * 1.02;
    B.x = (o.glow ?? 0) * (1 - seg(f.t, o.hold ?? 1, (o.hold ?? 1) + 1)); B.y = seg(k, 0.7, 1);
  });
}
export const fissure = (S, a, b, w, o = {}) => { const pal = o.pal || EP.earth; return strip(S, 1, a, b, w, { c0: 0x24182a, c1: pal[1], c2: pal[2], glow: 0.5, ...o }); };
export const furrow = (S, a, b, w, o = {}) => strip(S, 6, a, b, w, { c0: 0x6a4430, c1: 0xa87850, c2: (o.pal || EP.earth)[1], ...o });

export function splat(S, p, r, o = {}) {
  const rot = rand(0, TAU);
  return ecard(S, 2, o.life || (o.face ? 0.6 : 3.5), { c0: 0x5a2c1c, c1: 0x9a5a34, c2: 0xf0c8a0, extra: o.face ? 1 : 0, order: o.face ? 26 : 2, depthTest: !o.face }, (f, k, dt, A, B) => {
    if (o.face) { f.mesh.position.copy(p); f.mesh.position.y -= k * k * r * 0.4; faceCam(S, f.mesh, rot); } else if (f.t === 0) flat(f.mesh, p, rot, 0.085 + rand(0, 0.01));
    f.mesh.scale.setScalar(r * (0.3 + 0.7 * ease.back(seg(f.t, 0, 0.14)))); B.y = seg(k, o.face ? 0.5 : 0.7, 1); A.w = 1 - seg(k, 0.85, 1);
  });
}
export function shadow(S, life, fn) {
  return ecard(S, 3, life, { order: 1 }, (f, k, dt, A) => { const [p, r, a] = fn(k); flat(f.mesh, p, 0, 0.1); f.mesh.scale.setScalar(Math.max(0.01, r)); A.w = a; });
}
export function voltWeb(S, p, r, o = {}) {
  const pal = o.pal || EP.volt, rot = rand(0, TAU);
  return ecard(S, 4, o.life || 0.7, { c1: pal[1], c2: pal[3], glow: o.glow ?? 1, order: 4 }, (f, k, dt, A, B) => { if (f.t === 0) { flat(f.mesh, p, rot, 0.11); f.mesh.scale.setScalar(r); } A.y = ease.out(seg(f.t, 0, 0.15)); A.w = 1 - seg(k, 0.4, 1); });
}
export function voltRing(S, p, r, o = {}) {
  const pal = o.pal || EP.volt, roll = rand(0, 6);
  return ecard(S, 7, o.life || 0.4, { c1: pal[1], glow: o.glow ?? 1, order: o.ground ? 4 : 27, depthTest: !!o.ground }, (f, k, dt, A) => {
    if (o.ground) flat(f.mesh, p, roll, 0.13); else { f.mesh.position.copy(p); faceCam(S, f.mesh, roll); }
    f.mesh.scale.setScalar(lerp(r * 0.25, r * 1.2, ease.out(k))); A.y = k; A.w = 1 - k * k;
  });
}
export function gash(S, p, len, roll, o = {}) {
  const pal = o.pal || EP.steel, d = o.delay || 0, life = o.life || 0.55;
  return ecard(S, 5, life + d, { c0: pal[0], c1: pal[1], c2: pal[3], glow: o.glow ?? 1, order: 28, depthTest: false }, (f, _, dt, A, B) => {
    const k = seg(f.t, d, d + life); f.mesh.visible = k > 0; f.mesh.position.copy(p); faceCam(S, f.mesh, roll);
    f.mesh.scale.set(len * 0.42 * (o.flip ? -1 : 1), len, 1); A.y = ease.out(seg(k, 0, 0.18)); B.w = seg(k, 0.1, 0.6); B.y = ease.in(seg(k, 0.45, 1));
  });
}

// ---------- mud sheets: crowns and gloops ----------
const MUD_VS = /* glsl */`
uniform vec4 uM; // time, seed, open, wobble
uniform sampler2D uTex; varying vec2 vUv; varying vec3 vW; varying vec3 vN;
void main(){
  vec3 p = position; float n = textureLod(uTex, vec2(uv.x*2.+uM.y, uv.y*.5-uM.x*.6), 1.).r-.5;
  p.xz *= 1.+uM.z*uv.y*uv.y; p += normal*n*uM.w*uv.y;
  vUv=uv; vW=(modelMatrix*vec4(p,1.)).xyz; vN=mat3(modelMatrix)*normal; gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.);
}`;
const MUD_FS = COMMON + /* glsl */`
uniform vec4 uM; uniform float uE; varying vec2 vUv; varying vec3 vW; varying vec3 vN;
void main(){
  vec4 n = texture2D(uTex, vec2(vUv.x*3.+uM.y, vUv.y*.6-uM.x*.8));
  float fing = texture2D(uTex, vec2(vUv.x*2.+uM.y,.3)).b;
  float f = (.4+fing*.7 - vUv.y)*2. + (n.a-.4)*.5 - uE*1.4 + (1.-vUv.y)*.3;
  if (f<0.) discard;
  vec3 V = snorm(cameraPosition-vW), N = snorm(vN); if (dot(N,V)<0.) N=-N;
  vec3 Np = snorm(N+(n.rga-vec3(.5,.2,.4))*.5);
  float lit = dot(Np,uSunDir)*.5+.5 + (n.r-.5)*.5;
  vec3 c = mix(vec3(.16,.06,.04), vec3(.42,.17,.07), smoothstep(.4,.55,lit));
  c = mix(c, vec3(.7,.38,.18), smoothstep(.75,.85,lit));
  vec3 vn = (viewMatrix*vec4(Np,0.)).xyz;
  c = mix(c, vec3(1.2,1.,.85), aa(.94,dot(vn,normalize(vec3(-.4,.6,.7))))*.8);
  c = mix(c, hdDim(c), .45);
  gl_FragColor = outc(c,1.,vec3(0.));
}`;
defMat('mudsheet', () => shader({ ...PREMUL, depthWrite: true, side: THREE.DoubleSide, vertexShader: MUD_VS, fragmentShader: MUD_FS, uniforms: { uTex: utex(), uM: u4(), uE: { value: 0 } } }));
export function mudCrown(S, p, r, h, o = {}) {
  const sd = rand(0, 5);
  return mesh(S, 'mudsheet', GEO.crown(Math.floor(rand(0, 3))), o.life || 0.7, (f, k) => {
    const m = f.mesh;
    if (f.t === 0) { m.position.copy(p); if (o.dir) m.quaternion.setFromUnitVectors(V(0, 1, 0), o.dir); m.rotateY(sd); }
    const e = ease.out(seg(k, 0, 0.5)), rr = r * (0.4 + 0.7 * e);
    m.scale.set(rr, Math.max(0.01, h * (0.2 + 0.8 * ease.out(seg(k, 0, 0.3))) * (1 - seg(k, 0.4, 1) * 0.7)), rr);
    f.U.uM.value.set(f.t, sd, 0.4 * k, 0.2); f.U.uE.value = ease.in(seg(k, 0.3, 1)) + k * 0.2;
  });
}
