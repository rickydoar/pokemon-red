import * as THREE from 'three';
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
float kink(float x, float s){ float i=floor(x), f=fract(x); return mix(h1(i+s),h1(i+1.+s),f)-.5; }
vec3 dimG(vec3 c){ return hdFog(hdDim(c), vW); }
// Signed field of jagged radial fractures (>0 inside).
float fracture(vec2 p, float N, float W, float grow, float wob){
  float best = -1.;
  for (int i=0;i<12;i++){
    float fi=float(i); if (fi>=N) break;
    float a = (fi+h1(fi)*.7)/N*6.28318;
    vec2 d = vec2(cos(a),sin(a)); float x = dot(p,d), y = dot(p,vec2(-d.y,d.x));
    y += (kink(x*5.,fi*13.)*.16 + kink(x*13.,fi*7.+50.)*.05)*wob*smoothstep(0.,.3,x);
    float len = .45+.5*h1(fi+20.);
    float w = W*pow(max(0.,1.-x/len),1.2);
    float f = min(w-abs(y), x+.02); f = min(f, (grow*len-x)*2.);
    float bx = len*(.35+.2*h1(fi+8.)); vec2 q = vec2(x-bx, y*(h1(fi+5.)>.5?1.:-1.));
    float by = q.y - q.x*.8 - kink(q.x*14.,fi)*.05;
    float bf = min(W*.55*max(0.,1.-q.x/(len*.45))-abs(by), q.x); bf = min(bf,(grow*len-x)*2.);
    if (q.x>len*.45) bf=-1.;
    if (x>len) f=-1.;
    best = max(best, max(f,bf));
  }
  return best;
}
void main(){
  vec2 p = vUv*2.-1.; float r = length(p); int kind = int(uA.x+.5); float k = uA.y, sd = uA.z;
  vec3 c = uC0; float a = 0.; vec3 g = vec3(0.);
  float ang = atan(p.y,p.x+1e-6), u = ang/6.28318+.5;
  if (kind==0) { // crater: scuffed earth, a sunken pit and fractures
    vec4 n = texture2D(uTex, p*.45+sd);
    float f = fracture(p, 7., .04, k, 1.3);
    float cr = aa(0., f);
    float lip = aa(0., f+.018)*(1.-cr);
    float pit = .3-r+(n.r-.5)*.22;
    float scuff = smoothstep(-.05,.3,.72-r+(n.r-.5)*.7);
    float rim = aa(0., .05-abs(pit+.03))*(.5+.5*n.a);
    vec3 soil = mix(uC0*3.2, uC0*4.5, smoothstep(.4,.6,n.a+n.r*.3));
    c = mix(soil, uC0*1.6, smoothstep(-.02,.12,pit));
    c = mix(c, soil*1.5, max(lip, rim)*.8);
    c = mix(c, uC0, cr);
    c = dimG(c);
    a = max(max(cr*.8, lip*.4), max(max(smoothstep(-.02,.08,pit)*.7, rim*.4), scuff*.4));
    g = mix(uC1,uC2,aa(.012,f))*cr*uB.x*2.2*(1.-r*.7) + uC1*exp(-max(-f,0.)*30.)*.3*uB.x*(1.-r) + uC1*smoothstep(0.,.25,pit)*.6*uB.x;
    a *= 1.-uB.y;
  } else if (kind==1) { // long fissure along y
    float x = p.x, y = vUv.y; float asp = uB.z;
    float off = (kink(y*asp*1.3,3.)*.8 + kink(y*asp*4.,9.)*.25)/max(1.,uB.w*1.2);
    float n = texture2D(uTex, vec2(x*.3, y*asp*.4)+sd).r;
    float env = smoothstep(0.,.06,y)*(1.-smoothstep(.8,1.,y));
    float w = (.26+.16*n)*env*clamp((k-y)*8.,0.,1.)*uB.w;
    float dx = x-off;
    float f = y>k ? -1. : w-abs(dx);
    float cy = y*asp*1.4; float ci = floor(cy); float side = h1(ci)>.5?1.:-1.;
    float lx = dx*side; float ly = (fract(cy)-.2)*1.4;
    float bf = .07*max(0.,1.-lx/.75) - abs(ly - lx*.6 - kink(lx*8.,ci)*.12);
    if (y>k || h1(ci+7.)<.3 || lx>.75 || lx<0.) bf=-1.;
    float F = max(f,bf*env);
    float cr = aa(0.,F);
    float lip = aa(0., F+.07)*(1.-cr);
    float scuff = smoothstep(-.6,0.,f+(n-.5)*.5)*step(y,k)*env;
    vec3 soil = uC0*3.6;
    // inner wall catches light on one side for depth
    float wall = smoothstep(0.,.5,dx/max(w,.01))*cr;
    c = mix(soil, soil*1.6, lip);
    c = mix(c, mix(uC0*.6, uC0*2.2, wall), cr);
    c = dimG(c);
    a = max(max(cr*.96, lip*.6), scuff*.4)*(1.-uB.y);
    g = (mix(uC1,uC2,aa(.16,f))*cr*1.5 + uC1*exp(-max(-f,0.)*7.)*.4*step(y,k)*env)*uB.x*(.85+.15*sin(uTime*10.+y*20.));
    g *= 1.-smoothstep(.75,1.,abs(x));
  } else if (kind==2) { // mud splat with flung fingers and droplets
    vec4 n = texture2D(uTex, p*.4+sd);
    float f = (uB.w>.5 ? .3 : .46)-r+(n.r-.5)*.25;
    for (int i=0;i<9;i++){
      float fi=float(i); float an=(fi+h1(fi)*.8)/9.*6.283; vec2 d=vec2(cos(an),sin(an));
      float L=.52+h1(fi+11.)*.22; float x=clamp(dot(p,d),0.,L);
      float w=mix(uB.w>.5 ? .13 : .16,.05,x/L)*(.75+.5*h1(fi+3.));
      float e=w-length(p-d*x);
      float tip=(.06+h1(fi+4.)*.04)-length(p-d*L);
      float drop=h1(fi+9.)>.4 ? (.02+h1(fi+6.)*.03)-length(p-d*min(.92,L+.17)) : -1.;
      float m=max(e,tip); float hh=clamp(.5+.5*(m-f)/.14,0.,1.); f=mix(f,m,hh)+.14*hh*(1.-hh);
      f=max(f,drop);
    }
    f -= uB.y*.35;
    a = aa(0.,f);
    float inner = smoothstep(.0,.1,f);
    vec3 base = mix(uC0, uC1, inner);
    base = mix(base, uC1*1.25, smoothstep(.12,.2,f+(n.r-.5)*.1)*.6);
    float hl = aa(0., .018-abs(f-.06))*smoothstep(.2,.6,dot(normalize(p+1e-4),vec2(-.6,.8)));
    hl = max(hl, aa(0., .05-length((p-vec2(-.14,.16))*vec2(1.,1.8))));
    c = mix(base, uC2, hl*.85);
    c = uB.w<.5 ? mix(c, dimG(c), .8) : c*1.25;
  } else if (kind==3) { // soft contact shadow
    a = (1.-smoothstep(.25,1.,r))*.5; c = vec3(.03,.02,.05);
  } else if (kind==4) { // electric ground web
    float t = floor(uTime*12.);
    float f = fracture(p+vec2(h1(t),h1(t+3.))*.02, 10., .03, k, 1.8);
    float cr = aa(0.,f);
    vec4 n = texture2D(uTex, p*.5+sd+vec2(h1(t),h1(t+1.))*.3);
    float web = aa(.75,n.g)*(1.-smoothstep(.1,.6*k+.01,r))*.5;
    float m = max(cr,web);
    c = mix(uC1,uC2,aa(.008,f)); a = m*.9;
    g = (mix(uC1,uC2,.4)*m*1.2 + uC1*exp(-max(-f,0.)*22.)*.4*(1.-r) + uC1*max(0.,1.-r)*.3)*uB.x;
  } else if (kind==5) { // chrome claw gash, revealed top to bottom
    float y = 1.-vUv.y;
    float bend = sin(3.14159*y)*.42;
    float prof = pow(max(0.,sin(3.14159*clamp(y,0.,1.))),.9)*mix(.7,1.15,y);
    float w = .24*prof*(1.-uB.y*.85);
    float xx = p.x-bend+.2;
    float x = xx/max(w,.001);
    float f = min((1.-abs(x))*w,(k*1.1-y)*3.);
    a = aa(0.,f)*step(.002,w);
    // dark steel back, cool body, white cutting edge
    c = mix(uC0*.6, uC1, aa(-.35,x)); c = mix(c, uC2, aa(.15,x)); c = mix(c, vec3(1.), aa(.5,x));
    float sheen = exp(-pow(abs(y-(uB.w*1.6-.3))*5.,2.));
    float halo = exp(-max(-f,0.)*10.)*prof*step(y,k*1.1)*(1.-smoothstep(.7,1.,abs(p.x)));
    g = (uC2*aa(.15,x)*.7 + vec3(1.)*sheen*2.)*a*uB.x + uC1*halo*.6*uB.x;
  } else if (kind==6) { // plowed furrow along y
    float y = vUv.y, asp=uB.z; vec4 n = texture2D(uTex, vec2(p.x*.5, y*asp*.2)+sd);
    float f = min(min(.82-abs(p.x)+(n.r-.5)*.35,(k-y)*asp),y*asp*1.5);
    float groove = sin(p.x*11.+n.r*2.5);
    float berm = 1.-smoothstep(.05,.25,f);
    c = mix(uC0,uC1,smoothstep(-.2,.5,groove)*.6);
    c = mix(c,uC1*1.2,berm*.8);
    c = dimG(c);
    a = smoothstep(0.,.1,f-uB.y*.9)*.8;
    g = uC2*aa(.9,groove)*smoothstep(.4,.6,n.r)*uB.x*a*1.2;
  } else if (kind==7) { // crackling shock ring
    float t = floor(uTime*16.);
    float s = u*24.; float i0=mod(floor(s),24.), i1=mod(i0+1.,24.);
    float j = mix(h1(i0+t*7.),h1(i1+t*7.),fract(s))-.5;
    float R = .8 + j*.09;
    float w = .035*(1.-k)+.008;
    float d = abs(r-R);
    float brk = aa(0., texture2D(uTex, vec2(u*2.,sd)).r+.4-k*1.3);
    a = aa(0., w-d)*brk;
    c = mix(uC0, uC1, aa(0., w*.75-d)); c = mix(c, vec3(1.), aa(0., w*.35-d));
    g = (uC1*exp(-d*16.)*.6*brk + c*a*.6)*uB.x*(1.-smoothstep(.9,1.,r));
  } else if (kind==8) { // earthen seal: broken stone rings and angular ticks
    float rot = uTime*.5;
    float uu = fract(u+rot*.1);
    float seg8 = fract(uu*8.);
    float ring = aa(0., .016-abs(r-.92))*step(.08,seg8) + aa(0., .008-abs(r-.74)) + aa(0., .012-abs(r-.4))*step(.2,fract(fract(u-rot*.15)*6.));
    float sN = 16.; float si = floor(uu*sN); vec2 q = vec2((fract(uu*sN)-.5)*.33, r-.83);
    float tick = aa(0., .012-abs(abs(q.x)+q.y*(h1(si)>.5?1.:-1.)-.01))*step(abs(q.y),.045)*step(abs(q.x),.08);
    vec2 hp = mat2(cos(rot),-sin(rot),sin(rot),cos(rot))*p;
    float ha = atan(hp.y,hp.x+1e-6); float hs = mod(ha,1.0472)-.5236; float hd = r*cos(hs);
    float hx = aa(0., .01-abs(hd-.6)) + aa(0., .012-abs(hd-.5))*step(.25,abs(hs));
    float rev = aa(r, k*1.1);
    float m = clamp(ring+tick+hx,0.,1.)*rev;
    c = mix(uC1,uC2,.3); a = m*.75;
    g = (uC1*m + uC1*exp(-abs(r-.92)*14.)*.25*(1.-smoothstep(.95,1.,r)))*rev*uB.x;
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
const SOILC = 0x45302c;

export function crater(S, p, r, o = {}) {
  const pal = o.pal || EP.rock, rot = rand(0, TAU), gl = o.glow ?? 0, hold = o.hold ?? 0.2;
  return ecard(S, 0, o.life || 3.2, { c0: SOILC, c1: pal[1], c2: pal[2], glow: gl, op: o.op }, (f, k, dt, A, B) => {
    if (f.t === 0) { flat(f.mesh, p, rot, 0.075 + rand(0, 0.01)); f.mesh.scale.setScalar(r); }
    A.y = ease.out(seg(f.t, 0, o.grow || 0.25)); B.x = gl * (1 - seg(f.t, hold, hold + 1.1)); B.y = seg(k, 0.65, 1);
  });
}
// Strip from a to b on the ground. With f.manual set, drive the reveal through f.rev.
function strip(S, kind, a, b, w, o) {
  const d = V(b.x - a.x, 0, b.z - a.z), L = Math.max(0.1, d.length()), mid = a.clone().lerp(b, 0.5), rot = Math.atan2(-d.x, -d.z);
  const hold = o.hold ?? 1;
  return ecard(S, kind, o.life || 3.5, { ...o, asp: L / (w * 2) }, (f, k, dt, A, B) => {
    if (f.t === 0) { flat(f.mesh, mid, rot, 0.09); f.mesh.scale.set(w, L / 2, 1); f.rev = 0; }
    A.y = f.manual ? f.rev : seg(f.t, 0, o.grow || 0.4) * 1.15;
    B.x = (o.glow ?? 0) * (1 - seg(f.t, hold, hold + 1)); B.y = seg(k, 0.7, 1);
  });
}
export const fissure = (S, a, b, w, o = {}) => { const pal = o.pal || EP.earth; return strip(S, 1, a, b, w, { c0: SOILC, c1: pal[1], c2: pal[2], glow: 0, extra: o.width ?? 1, ...o }); };
export const furrow = (S, a, b, w, o = {}) => strip(S, 6, a, b, w, { c0: 0x6e4a36, c1: 0xa87c58, c2: (o.pal || EP.earth)[1], ...o });

export function splat(S, p, r, o = {}) {
  const rot = o.face ? rand(-0.6, 0.6) : rand(0, TAU);
  return ecard(S, 2, o.life || (o.face ? 0.6 : 3.5), { c0: 0x5a3022, c1: 0x94603e, c2: 0xf4d2b0, extra: o.face ? 1 : 0, order: o.face ? 26 : 2, depthTest: !o.face }, (f, k, dt, A, B) => {
    const s = r * (0.35 + 0.65 * ease.back(seg(f.t, 0, 0.16)));
    if (o.face) { f.mesh.position.copy(p); f.mesh.position.y -= k * k * r * 0.5; faceCam(S, f.mesh, rot); f.mesh.scale.set(s, s * (1 + k * 0.3), 1); }
    else { if (f.t === 0) flat(f.mesh, p, rot, 0.085 + rand(0, 0.01)); f.mesh.scale.setScalar(s); }
    B.y = seg(k, o.face ? 0.45 : 0.7, 1); A.w = 1 - seg(k, 0.8, 1);
  });
}
export function shadow(S, life, fn) {
  return ecard(S, 3, life, { order: 1 }, (f, k, dt, A) => { const [p, r, a] = fn(k); flat(f.mesh, p, 0, 0.1); f.mesh.scale.setScalar(Math.max(0.01, r)); A.w = a; });
}
export function voltWeb(S, p, r, o = {}) {
  const pal = o.pal || EP.volt, rot = rand(0, TAU);
  return ecard(S, 4, o.life || 0.7, { c1: pal[1], c2: pal[3], glow: o.glow ?? 1, order: 4 }, (f, k, dt, A) => { if (f.t === 0) { flat(f.mesh, p, rot, 0.11); f.mesh.scale.setScalar(r); } A.y = ease.out(seg(f.t, 0, 0.15)); A.w = 1 - seg(k, 0.4, 1); });
}
export function voltRing(S, p, r, o = {}) {
  const pal = o.pal || EP.volt, roll = rand(0, 6);
  return ecard(S, 7, o.life || 0.4, { c0: pal[0], c1: pal[1], glow: o.glow ?? 1, order: o.ground ? 4 : 27, depthTest: !!o.ground }, (f, k, dt, A) => {
    if (o.ground) flat(f.mesh, p, roll, 0.13); else { f.mesh.position.copy(p); faceCam(S, f.mesh, roll); }
    f.mesh.scale.setScalar(lerp(r * 0.25, r * 1.2, ease.out(k))); A.y = k; A.w = 1 - k * k;
  });
}
export function gash(S, p, len, roll, o = {}) {
  const pal = o.pal || EP.steel, d = o.delay || 0, life = o.life || 0.55;
  return ecard(S, 5, life + d, { c0: pal[0], c1: pal[1], c2: pal[2], glow: o.glow ?? 1, order: 28, depthTest: false }, (f, _, dt, A, B) => {
    const k = seg(f.t, d, d + life); f.mesh.visible = k > 0; f.mesh.position.copy(p); faceCam(S, f.mesh, roll);
    f.mesh.scale.set(len * 0.4 * (o.flip ? -1 : 1), len, 1); A.y = ease.out(seg(k, 0, 0.2)); B.w = seg(k, 0.1, 0.65); B.y = ease.in(seg(k, 0.45, 1));
  });
}
export function seal(S, p, r, life, o = {}) {
  const pal = o.pal || EP.geo;
  return ecard(S, 8, life, { c1: pal[1], c2: pal[2], glow: o.glow ?? 1, order: 3 }, (f, k, dt, A) => { if (f.t === 0) { flat(f.mesh, p, 0, 0.12); f.mesh.scale.setScalar(r); } A.y = ease.out(seg(f.t, 0, 0.35)); A.w = 1 - seg(k, 0.75, 1); });
}
