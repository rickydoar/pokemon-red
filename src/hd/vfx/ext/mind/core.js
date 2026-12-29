import * as THREE from 'three';
import { shader, POST } from '../../../shared.js';
import { PREMUL, COMMON } from '../../mats.js';
import { vfxTex } from '../../tex.js';
import { GEO } from '../../geo.js';
import { V, rand } from '../../stage.js';

// Palettes: deep, body, light, core.
export const MP = {
  psy: [0x6a1aa8, 0xe040c0, 0xff9ae8, 0xfff2fc],
  psy2: [0x3a22b0, 0x8c58ff, 0xc8b0ff, 0xf6f0ff],
  agile: [0x8a2ab0, 0xff5cb8, 0xffb8e4, 0xffffff],
  agile2: [0x2a48c8, 0x48a8ff, 0xa8e4ff, 0xffffff],
  dark: [0x1c0c34, 0x4a2488, 0xa060ff, 0xe8d0ff],
  plot: [0x1e0c38, 0x5a2a9a, 0xc070ff, 0xffe0ff],
  hex: [0x4a1a90, 0xa850ff, 0xe0b0ff, 0xffffff],
  leer: [0x30060f, 0xe0203a, 0xff7a50, 0xfff0c8],
  fang: [0x1e0c38, 0x6a30c0, 0xc8a0ff, 0xffffff],
  fairy: [0xc02a88, 0xff58b0, 0xffa8dc, 0xffffff],
  lilac: [0x6a40d0, 0xa070ff, 0xd4c0ff, 0xffffff],
  mint: [0x2088b0, 0x50c8f0, 0xb0ecff, 0xffffff],
  moon: [0x7a50d0, 0xf080d0, 0xffd0ee, 0xfffbe8],
  night: [0x0c0c34, 0x2c2470, 0x8a5ac8, 0xffe8f8],
  song: [0x5a48c8, 0x9c84ff, 0xdcd2ff, 0xffffff],
  sonic: [0x1850c0, 0x28b4f0, 0xa8f0ff, 0xffffff],
  sonic2: [0x6030c8, 0xa868ff, 0xe0c4ff, 0xffffff],
  screech: [0x901838, 0xff4a48, 0xffb848, 0xfffbe0],
  heal: [0x14906e, 0x48dc98, 0xb8f8c8, 0xfbffe8],
  heal2: [0xd88a20, 0xffc848, 0xfff0a8, 0xffffff],
  star: [0xe07010, 0xffb424, 0xffe868, 0xfffff0],
  down: [0x2a2aa0, 0x5a6cff, 0xa0b4ff, 0xeef2ff],
};

export const LIB = COMMON + /* glsl */`
#define PI 3.14159265
#define TAU 6.2831853
mat2 rot(float a){ float c=cos(a), s=sin(a); return mat2(c,s,-s,c); }
float fill(float d){ float w = clamp(fwidth(d)*.8, .0015, .12); return 1.-smoothstep(-w, w, d); }
float sdSeg(vec2 p, vec2 a, vec2 b){ vec2 pa=p-a, ba=b-a; float h=clamp(dot(pa,ba)/max(dot(ba,ba),1e-6),0.,1.); return length(pa-ba*h); }
float sdBox(vec2 p, vec2 b){ vec2 d=abs(p)-b; return length(max(d,0.))+min(max(d.x,d.y),0.); }
float sdEll(vec2 p, vec2 r){ float k0=length(p/r), k1=length(p/(r*r)); return k1<1e-5 ? -min(r.x,r.y) : k0*(k0-1.)/k1; }
float sdStar(vec2 p, float r, float rf){
  const vec2 k1=vec2(.809016994,-.587785252), k2=vec2(-.809016994,-.587785252);
  p.x=abs(p.x); p-=2.*max(dot(k1,p),0.)*k1; p-=2.*max(dot(k2,p),0.)*k2; p.x=abs(p.x); p.y-=r;
  vec2 ba=rf*vec2(-k1.y,k1.x)-vec2(0,1); float h=clamp(dot(p,ba)/dot(ba,ba),0.,r);
  return length(p-ba*h)*sign(p.y*ba.x-p.x*ba.y);
}
float sdHeart(vec2 p){
  p.x=abs(p.x);
  if(p.y+p.x>1.) return length(p-vec2(.25,.75))-.35355;
  vec2 a=p-vec2(0.,1.), b=p-.5*max(p.x+p.y,0.);
  return sqrt(min(dot(a,a),dot(b,b)))*sign(p.x-p.y);
}
float smin(float a, float b, float k){ float h=clamp(.5+.5*(b-a)/k,0.,1.); return mix(b,a,h)-k*h*(1.-h); }
float hsh(float n){ return fract(sin(n*127.1+17.3)*43758.5453); }
// Psychic spectrum: magenta, violet, azure, aqua, gold.
vec3 spec(float t){
  t = fract(t)*5.;
  vec3 a=vec3(1.,.1,.5), b=vec3(.5,.1,1.), c=vec3(.1,.35,1.), d=vec3(.1,.85,.9), e=vec3(1.,.62,.12);
  float f=smoothstep(.3,.7,fract(t));
  if(t<1.) return mix(a,b,f); if(t<2.) return mix(b,c,f); if(t<3.) return mix(c,d,f); if(t<4.) return mix(d,e,f); return mix(e,a,f);
}
vec3 ramp4(float k, vec3 a, vec3 b, vec3 c, vec3 d){
  vec3 o = mix(a,b,aa(.18,k)); o = mix(o,c,aa(.5,k)); return mix(o,d,aa(.82,k));
}
`;

export const HEAD = /* glsl */`
varying vec2 vUv; varying vec3 vN; varying vec3 vW; varying vec3 vO;
uniform vec4 uEro; // erosion, opacity, time, glow
uniform vec4 uA; uniform vec4 uB; uniform vec4 uC;
uniform vec3 uC0; uniform vec3 uC1; uniform vec3 uC2; uniform vec3 uC3;
uniform float uPull; // view depth backdrop geometry is compressed toward
`;
// Backdrops keep their place on screen but test depth just behind the fighters, so scenery never cuts into them.
export const PULL = /* glsl */`
vec4 project(vec3 w){
  vec4 mv = viewMatrix*vec4(w,1.);
  if (uPull>0. && -mv.z>uPull) mv.xyz *= (uPull+(-mv.z-uPull)*.02)/(-mv.z);
  return projectionMatrix*mv;
}`;
export const CARD_VS = /* glsl */`
void main(){ vUv=uv; vO=position; vN=vec3(0.,0.,1.); vW=(modelMatrix*vec4(position,1.)).xyz; gl_Position=project(vW); }`;

const v4 = () => ({ value: new THREE.Vector4() });
const col = () => ({ value: new THREE.Color() });
const DEFS = {}, pools = {};
export function defMat(kind, vs, fs, o = {}) { DEFS[kind] = { vs, fs, o }; }
function getMat(kind) {
  const m = pools[kind]?.pop(); if (m) return m;
  const { vs, fs, o } = DEFS[kind];
  const mat = shader({ ...PREMUL, side: THREE.DoubleSide, ...o, vertexShader: HEAD + PULL + vs, fragmentShader: HEAD + LIB + fs,
    uniforms: { uTex: { value: vfxTex() }, uPull: { value: 0 }, uEro: v4(), uA: v4(), uB: v4(), uC: v4(), uC0: col(), uC1: col(), uC2: col(), uC3: col() } });
  mat.userData.kind = kind; mat.userData.side = mat.side;
  return mat;
}

// Backdrop layers draw after arena scenery effects (up to 9) and before the shared effects (from 10).
export const layer = (o) => (o < 10 ? 9 + (o + 1) / 12 : o);

// Effect object that lives in the shared stage list.
export class MFx {
  constructor(S, kind, geo, o = {}) {
    this.S = S; this.mat = getMat(kind); this.u = this.mat.uniforms;
    this.mesh = new THREE.Mesh(geo || GEO.quad(), this.mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = layer(o.order ?? 12); this.mesh.userData.noReflect = true;
    this.u.uEro.value.set(o.ero || 0, o.op ?? 1, rand(0, 5), o.glow ?? 0.8);
    this.u.uA.value.set(...(o.a || [0, 0, 0, 0])); this.u.uB.value.set(...(o.b || [0, 0, 0, 0])); this.u.uC.value.set(...(o.c || [0, 0, 0, 0]));
    this.pal(o.pal || MP.psy);
    this.u.uPull.value = o.pull || 0;
    this.mat.depthTest = o.depthTest ?? true; this.mat.side = o.side ?? this.mat.userData.side;
    this.t = 0; this.life = o.life ?? 1; this.fn = o.fn; this.dead = false; this.speed = 1; this.delay = o.delay || 0;
    S.root.add(this.mesh); S.list.push(this);
  }
  pal(p) { this.u.uC0.value.set(p[0]); this.u.uC1.value.set(p[1]); this.u.uC2.value.set(p[2]); this.u.uC3.value.set(p[3]); return this; }
  get A() { return this.u.uA.value; } get B() { return this.u.uB.value; } get C() { return this.u.uC.value; }
  set ero(v) { this.u.uEro.value.x = v; } get ero() { return this.u.uEro.value.x; }
  set op(v) { this.u.uEro.value.y = v; } get op() { return this.u.uEro.value.y; }
  set glow(v) { this.u.uEro.value.w = v; }
  set pull(v) { this.u.uPull.value = v; }
  kill() { if (this.dead) return; this.dead = true; this.mesh.removeFromParent(); (pools[this.mat.userData.kind] ||= []).push(this.mat); this.onKill?.(); }
}
export function spawn(S, kind, geo, o = {}) {
  const f = new MFx(S, kind, geo, o);
  if (o.delay) {
    const fn = o.fn, d = o.delay, L = f.life; f.life = L + d;
    f.fn = (f, k, dt) => { const on = f.t >= d; f.mesh.visible = on; if (on) fn?.(f, Math.min(1, (f.t - d) / L), dt); };
  }
  f.fn?.(f, 0, 0); return f;
}
// A bare driver in the stage list, for batches and groups.
export function driver(S, obj, life, fn, onKill) {
  const f = { t: 0, life, speed: 0, dead: false, u: { uEro: { value: new THREE.Vector4() } }, fn, mesh: obj,
    kill() { if (f.dead) return; f.dead = true; obj?.removeFromParent(); onKill?.(); } };
  if (obj) S.root.add(obj);
  S.list.push(f); fn?.(f, 0, 0); return f;
}

// ---------- camera helpers ----------
const _r = V(), _u = V(), _f = V();
export const camRight = (S, out = V()) => out.set(1, 0, 0).applyQuaternion(S.cam.quaternion);
export const camUp = (S, out = V()) => out.set(0, 1, 0).applyQuaternion(S.cam.quaternion);
export const camBack = (S, out = V()) => out.set(0, 0, 1).applyQuaternion(S.cam.quaternion);
// Offset a point in screen space.
export const scr = (S, p, x, y, z = 0) => p.clone().addScaledVector(camRight(S, _r), x).addScaledVector(camUp(S, _u), y).addScaledVector(camBack(S, _f), z);
// Horizontal direction from p toward the camera.
export const flatToCam = (S, p) => { const d = V(S.cam.position.x - p.x, 0, S.cam.position.z - p.z); return d.lengthSq() < 1e-6 ? d.set(1, 0, 0) : d.normalize(); };

// Gentle sustained screen tint, restored by the wrapper in mind.js.
export function tint(C, hex, k) {
  if (!C._tint0) C._tint0 = POST.tint.clone();
  POST.tint.copy(C._tint0).lerp(_tc.set(hex), k);
}
const _tc = new THREE.Color();
export function untint(C) { if (C._tint0) { POST.tint.copy(C._tint0); C._tint0 = null; } }
