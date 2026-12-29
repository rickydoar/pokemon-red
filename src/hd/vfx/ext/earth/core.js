import * as THREE from 'three';
import { shader, QUALITY } from '../../../shared.js';
import { PREMUL, COMMON } from '../../mats.js';
import { vfxTex } from '../../tex.js';
import { GEO } from '../../geo.js';
import { V, rand, clamp } from '../../stage.js';
import { SHAPES } from './geo.js';

export const EP = {
  rock: [0xa8561e, 0xe8a04a, 0xffd898, 0xfff6e4],
  geo: [0xc85a08, 0xffa21c, 0xffdc60, 0xfffbe0],
  earth: [0x9a4c22, 0xdc9448, 0xf8cc8c, 0xfff2dc],
  magma: [0xb82408, 0xff6414, 0xffb43a, 0xfff4c0],
  mud: [0x5e3020, 0xa8643c, 0xd8a070, 0xfff0dc],
  volt: [0xf09000, 0xffcc00, 0xfff070, 0xffffff],
  voltS: [0xff9000, 0xffcc00, 0xfff480, 0xffffff],
  wave: [0xeaaa00, 0xffe030, 0xfff8a0, 0xffffff],
  steel: [0x2c4478, 0x7ea4d8, 0xcfe4ff, 0xffffff],
  steelS: [0x2a3cb0, 0x6aa8ff, 0xc8ecff, 0xffffff],
};

// ---------- lifecycle ----------
// Register a custom effect with the stage so it ticks, expires and is cleaned up with everything else.
export function fx(S, life, fn, end) {
  const f = { t: 0, life: Math.max(life, 1e-3), speed: 1, dead: false, u: { uEro: { value: { z: 0 } } },
    fn: fn ? (o, k, dt) => fn(k, dt, o.t, o) : null,
    kill() { if (f.dead) return; f.dead = true; end?.(f); } };
  S.list.push(f); f.fn?.(f, 0, 0); return f;
}
const perStage = new WeakMap();
export function own(S, key, make) { let m = perStage.get(S); if (!m) perStage.set(S, (m = {})); return (m[key] ||= make()); }

// ---------- solid materials ----------
const SOLID_VS = /* glsl */`
attribute vec3 aE; attribute vec4 iC; attribute vec4 iG;
varying vec3 vW; varying vec3 vN; varying vec3 vL; varying vec3 vLN; varying vec3 vE; varying vec4 vC; varying vec4 vG; varying vec2 vUv;
uniform float uWob;
void main(){
  vec3 p = position;
  if (uWob > 0.) { float T = uTime*14. + iG.w*30.; p *= 1. + uWob*sin(p.x*3.+T)*sin(p.y*3.-T*.8); }
  mat4 M = modelMatrix*instanceMatrix;
  vec4 w = M*vec4(p,1.);
  mat3 m3 = mat3(M); vec3 sc = vec3(dot(m3[0],m3[0]), dot(m3[1],m3[1]), dot(m3[2],m3[2]));
  vN = m3*(normal/max(sc, vec3(1e-8)));
  vW = w.xyz; vL = position; vLN = normal; vE = aE; vC = iC; vG = iG; vUv = uv;
  gl_Position = projectionMatrix*viewMatrix*w;
}`;

const SOLID_HEAD = COMMON + /* glsl */`
varying vec3 vW; varying vec3 vN; varying vec3 vL; varying vec3 vLN; varying vec3 vE; varying vec4 vC; varying vec4 vG; varying vec2 vUv;
uniform vec3 uGlow; uniform vec3 uTop; uniform float uStyle;
vec4 tri(vec3 p, vec3 n, float s){
  vec3 b = abs(n); b *= b; b *= b; b /= (b.x+b.y+b.z+1e-4);
  return texture2D(uTex, p.zy*s)*b.x + texture2D(uTex, p.xz*s+.37)*b.y + texture2D(uTex, p.xy*s+.71)*b.z;
}
vec3 lightIt(vec3 alb, vec3 N, vec3 V, float rimK){
  float nl = dot(N, uSunDir);
  float ramp = smoothstep(-.02, .24, nl);
  float lit = ramp*mix(.7, 1., clamp(nl*.6+.4,0.,1.));
  float band = 1.-abs(ramp*2.-1.);
  vec3 amb = hdAmbient(N)*vec3(.92,.86,1.12);
  vec3 c = alb*uSunCol*lit*1.05 + alb*alb*uSunCol*band*.35 + mix(alb, alb*alb*1.7, .35*(1.-lit))*amb + alb*uCharFill*.8;
  float fr = 1.-max(dot(N,V),0.);
  c += (alb*.6+.4)*uSunCol*smoothstep(.55,.8,fr)*smoothstep(-.3,.5,nl)*rimK;
  // cool bounce on the shadow side keeps forms readable
  c += alb*uAmbSky*smoothstep(.6,.9,fr)*(1.-ramp)*.35;
  return mix(c, hdDim(c), .4);
}
`;

// iC: rgb tint, a dissolve.  iG: x glow, y flash, z ground AO, w seed.
const STONE_FS = SOLID_HEAD + /* glsl */`
float seg2(vec2 p, vec2 a, vec2 b){ vec2 pa=p-a, ba=b-a; float h=clamp(dot(pa,ba)/dot(ba,ba),0.,1.); return length(pa-ba*h); }
// Carved glyph: a diamond over stacked chevrons.
float glyph(vec2 p){
  vec2 q = vec2(abs(p.x), p.y);
  float d = seg2(q, vec2(0.,2.55), vec2(.26,2.2));
  d = min(d, seg2(q, vec2(.26,2.2), vec2(0.,1.85)));
  d = min(d, seg2(q, vec2(0.,1.85), vec2(0.,.75)));
  d = min(d, seg2(q, vec2(0.,1.35), vec2(.3,1.62)));
  d = min(d, seg2(q, vec2(0.,.95), vec2(.3,1.22)));
  return d;
}
void main(){
  vec3 N = snorm(vN), V = snorm(cameraPosition-vW), LN = snorm(vLN);
  vec3 q = vL + vG.w*7.3;
  vec4 n = tri(q, LN, .28);
  vec4 n2 = tri(q, LN, .6);
  float dis = vC.a*1.25 - n.r*.8 - n2.r*.3;
  if (vC.a > 0. && dis > 0.) discard;
  vec3 alb = vC.rgb*vE.y;
  // broad painted strata and soft mottling
  float sy = vL.y*2.6 + vL.x*.5 + n.r*1.4;
  float strata = smoothstep(.42,.5,fract(sy))*(1.-smoothstep(.8,.9,fract(sy)));
  alb *= mix(vec3(.86,.82,.88), vec3(1.08,1.05,1.), smoothstep(.4,.6,n.r));
  alb = mix(alb, alb*vec3(1.12,1.02,.9), strata*.7);
  if (uStyle > .5 && uStyle < 1.5) alb *= mix(vec3(.72,.68,.8), vec3(1.12,1.08,1.), smoothstep(0.,3.2,vL.y));
  if (uStyle > 1.5) { // ground slab: lighter crust on top, darker strata below
    float crust = aa(.0, vL.y + .16 + (n.r-.5)*.16);
    float layer = fract(vL.y*2.4 + n.r*.5);
    vec3 soil = alb*mix(1.,.68,smoothstep(-.2,-1.4,vL.y))*mix(.86,1.1,aa(.55,layer)*aa(.55,1.4-layer));
    alb = mix(soil, uTop*mix(.92,1.08,smoothstep(.4,.6,n.r)), crust);
  }
  float bev = smoothstep(.3,.9,vE.x);
  alb = mix(alb, alb*1.3+.05, bev*.75);
  float rune = 0., halo = 0.;
  if (uStyle > .5 && uStyle < 1.5 && vE.z > .5 && abs(LN.z) > .8) {
    float d = glyph(vL.xy);
    rune = aa(0., .045-d); halo = exp(-d*9.);
    alb *= 1.-aa(0., .07-d)*.55;
  }
  vec3 c = lightIt(alb, N, V, .4);
  c *= mix(1., mix(.5,1.,smoothstep(-.1,1.,vW.y)), vG.z);
  vec3 g = vec3(0.);
  if (vG.x > 0.001) {
    float pulse = .85+.15*sin(uTime*9.+vL.y*3.);
    float fr = pow(1.-max(dot(N,V),0.),3.);
    if (uStyle > .5 && uStyle < 1.5) {
      float seam = aa(.7, n.g*.9 + n2.r*.2)*(1.-smoothstep(.2,1.6,vL.y));
      g = uGlow*(rune*3.4 + halo*.6 + seam*1.6 + bev*.15 + fr*.35)*vG.x*pulse + vec3(1.,.9,.7)*rune*vG.x*.8;
    } else {
      float web = n.g + (n2.r-.5)*.25;
      float seam = aa(.8, web);
      float soft = smoothstep(.55,.85,web)*.18;
      if (uStyle > 1.5) { float low = 1.-smoothstep(-.6,-.15,vL.y); seam *= mix(.2,1.,low); soft = soft*.5 + low*smoothstep(-.2,-1.2,vL.y)*.5; }
      g = uGlow*(seam*2.4 + soft + bev*.12 + fr*.3)*vG.x*pulse;
      c *= 1.-.3*min(vG.x,1.);
    }
  }
  if (vC.a > 0.) g += mix(vec3(1.,.8,.5), uGlow, .5)*smoothstep(-.08,0.,dis)*1.2;
  c = mix(c, vec3(1.3,1.2,1.05), vG.y);
  gl_FragColor = vec4(min(hdFog(c, vW)+g, vec3(12.)), 1.);
}`;

const MUD_FS = SOLID_HEAD + /* glsl */`
void main(){
  vec3 N = snorm(vN), V = snorm(cameraPosition-vW);
  vec4 n = texture2D(uTex, vUv*vec2(2.,1.)+vG.w);
  vec3 Np = snorm(N + vec3(n.r-.5, n.b-.5, n.r-n.b)*.3);
  vec3 alb = vC.rgb*mix(.9,1.12,smoothstep(.35,.65,n.r));
  vec3 c = lightIt(alb, Np, V, .45);
  vec3 vn = (viewMatrix*vec4(Np,0.)).xyz;
  float sp = aa(.95, dot(vn, normalize(vec3(-.4,.62,.68))));
  float sheen = smoothstep(.7,.95,dot(vn, normalize(vec3(-.4,.62,.68))));
  float fr = 1.-max(dot(N,V),0.);
  c += uSkyHorizon*smoothstep(.65,.95,fr)*.14 + alb*sheen*.25;
  c = mix(c, vec3(1.15,1.,.85), sp*.8);
  // charged mud: a warm rim and a few flowing streaks
  float fl = texture2D(uTex, vUv*vec2(1.,.6)+vec2(vG.w, uTime*.4)).b;
  c += uGlow*vG.x*(smoothstep(.7,.95,fr)*1.2 + aa(.93,fl)*.6);
  gl_FragColor = vec4(min(hdFog(c,vW),vec3(12.)),1.);
}`;

// Emissive fangs and chrome talons. iC.a = erosion, iG.x = heat / sheen sweep.
const FANG_FS = SOLID_HEAD + /* glsl */`
void main(){
  vec3 N = snorm(vN), V = snorm(cameraPosition-vW);
  float t = vUv.y; float fc = abs(dot(N,V));
  vec4 n = texture2D(uTex, vec2(vUv.x, t*.7+uTime*1.6)+vG.w);
  float f = fc*.75 + (n.r-.5)*.6 + .3 - vC.a*1.6 - (1.-smoothstep(0.,.18,t))*.45;
  if (f < 0.) discard;
  float heat = f*.6 + smoothstep(.0,.9,t)*.62 + vG.x*.15 + (n.b-.5)*.3;
  vec3 c = vec3(.7,.04,.01);
  c = mix(c, vec3(1.,.25,.02), aa(.5,heat));
  c = mix(c, vec3(1.,.6,.1), aa(.78,heat));
  float core = aa(1.02,heat);
  c = mix(c, vec3(1.5,1.35,1.), core);
  gl_FragColor = vec4(c*(1.05+core*.4),1.);
}`;
const STEEL_FS = SOLID_HEAD + /* glsl */`
void main(){
  vec3 N = snorm(vN), V = snorm(cameraPosition-vW);
  if (dot(N,V)<0.) N=-N;
  float t = vUv.y, x = vUv.x;
  float n = texture2D(uTex, vUv*vec2(.5,1.)+vG.w).r;
  if (vC.a > 0. && vC.a*1.4 > n*.5+t*.8) discard;
  vec3 R = reflect(-V,N);
  float h = R.y*.8 + (t-.45)*1.3 + (x-.5)*.5;
  // polished chrome: two-tone blade with a horizon reflection
  vec3 c;
  if (x > .5) c = mix(vec3(.45,.58,.85), vec3(1.05,1.1,1.2), smoothstep(-.3,.5,h));
  else c = mix(vec3(.05,.07,.16), vec3(.3,.4,.65), smoothstep(-.6,.6,h));
  float band = aa(0., .06-abs(fract(h*.8+.3)-.5));
  c += vec3(.5,.6,.8)*band*.5;
  c *= vC.rgb;
  float edge = smoothstep(.82,.95,x);
  float ridge = 1.-smoothstep(0.,.06,abs(x-.5));
  c = mix(c, vec3(1.6,1.7,1.9), max(edge, ridge*.6));
  c += uGlow*(1.-smoothstep(0.,.15,x))*.9;
  float sweep = exp(-pow(abs(t-vG.x)*6.,2.));
  c += vec3(.9,1.,1.2)*sweep*2.2 + vG.y;
  gl_FragColor = vec4(min(c,vec3(8.)),1.);
}`;

const KINDS = {
  rock0: [STONE_FS, 0], rock1: [STONE_FS, 0], rock2: [STONE_FS, 0], chip: [STONE_FS, 0], spire: [STONE_FS, 0], tomb: [STONE_FS, 1], tomb2: [STONE_FS, 1], slab: [STONE_FS, 2], shelf: [STONE_FS, 2],
  mud: [MUD_FS, 0], mudLo: [MUD_FS, 0], fang: [FANG_FS, 0], talon: [STEEL_FS, 0],
};
const mats = {};
function solidMat(kind) {
  const [fs, style] = KINDS[kind], key = kind.startsWith('mud') ? 'mud' : fs === STONE_FS ? 'stone' + style : kind;
  return (mats[key] ||= shader({ vertexShader: SOLID_VS, fragmentShader: fs, side: kind === 'fang' || kind === 'talon' ? THREE.DoubleSide : THREE.FrontSide,
    uniforms: { uTex: { value: vfxTex() }, uGlow: { value: new THREE.Color(0xffa030) }, uTop: { value: new THREE.Color(0xd8b888) }, uStyle: { value: style }, uWob: { value: key === 'mud' ? 0.07 : 0 } } }));
}

// ---------- instanced solids ----------
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion();
class Batch {
  constructor(S, kind, max) {
    this.S = S; this.max = max; this.items = []; this.driver = null;
    const src = SHAPES[kind](), g = new THREE.BufferGeometry();
    for (const k in src.attributes) g.setAttribute(k, src.attributes[k]);
    g.setIndex(src.index);
    this.C = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4).setUsage(THREE.DynamicDrawUsage);
    this.G = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4).setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('iC', this.C); g.setAttribute('iG', this.G);
    this.mat = solidMat(kind);
    this.mesh = new THREE.InstancedMesh(g, this.mat, max);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.count = 0; this.mesh.frustumCulled = false;
    this.mesh.castShadow = !QUALITY.low && KINDS[kind][0] === STONE_FS && kind !== 'chip';
    this.mesh.renderOrder = 6;
  }
  add(it) {
    if (this.items.length >= this.max) { it.dead = true; return it; }
    this.items.push(it);
    if (!this.driver || this.driver.dead) {
      this.S.root.add(this.mesh);
      this.driver = fx(this.S, 1e6, (k, dt) => this.tick(dt), () => { this.items.length = 0; this.mesh.count = 0; this.mesh.removeFromParent(); });
    }
    this.write(this.items.length - 1, it); this.flush();
    return it;
  }
  write(i, it) {
    const s = it.scale, hid = it.t < 0 || !it.vis;
    _m.compose(it.pos, it.quat, hid ? _zero : s);
    this.mesh.setMatrixAt(i, _m);
    const c = this.C.array, g = this.G.array, j = i * 4;
    c[j] = it.col.r; c[j + 1] = it.col.g; c[j + 2] = it.col.b; c[j + 3] = it.dis;
    g[j] = it.glow; g[j + 1] = it.flash; g[j + 2] = it.ao; g[j + 3] = it.seed;
  }
  flush() { this.mesh.count = this.items.length; this.mesh.instanceMatrix.needsUpdate = true; this.C.needsUpdate = true; this.G.needsUpdate = true; }
  tick(dt) {
    if (!this.driver) return;
    const L = this.items; let n = 0;
    for (let i = 0; i < L.length; i++) {
      const it = L[i]; if (it.dead) continue;
      it.t += dt;
      if (it.t >= 0) {
        const k = clamp(it.t / it.life, 0, 1);
        if (it.vel) physics(it, dt);
        try { it.fn?.(it, k, dt); } catch (e) { console.error(e); it.dead = true; }
        if (k >= 1 && !it.dead) { it.dead = true; it.end?.(it); }
      }
      if (!it.dead) { L[n] = it; this.write(n++, it); }
    }
    L.length = n; this.flush();
    if (!n) this.driver.kill();
  }
}
const _zero = V();
function physics(it, dt) {
  const v = it.vel; v.y -= it.g * dt; it.pos.addScaledVector(v, dt);
  if (it.spin) { _q.setFromAxisAngle(it.axis, it.spin * dt); it.quat.premultiply(_q); }
  const fl = it.r * (it.fl ?? 0.55);
  if (it.pos.y < fl && v.y < 0) {
    it.pos.y = fl; it.land?.(it, -v.y);
    v.y *= -(it.bounce ?? 0.35); v.x *= 0.6; v.z *= 0.6; it.spin *= 0.5;
    if (v.y < 1.2) { v.set(0, 0, 0); it.spin = 0; it.g = 0; }
  }
  const k = it.t / it.life, out = clamp((k - 0.7) / 0.3, 0, 1);
  it.scale.setScalar(Math.max(1e-3, it.r * (1 - out * out)));
}

export const STONE = [0xc09a72, 0xb09078, 0xc8a478, 0xa8948a];
export const SOIL = [0xa07a5c, 0x92705a, 0xaa8464];

/**
 * Spawn one solid. o: pos, s (number|V), quat, col, glow, life, delay, fn(it,k,dt), end, ao,
 * or ballistic: vel, g, spin, bounce, land.
 */
export function solid(S, kind, o = {}) {
  if (kind === 'rock') kind = 'rock' + Math.floor(rand(0, 3));
  const B = own(S, 'b_' + kind, () => new Batch(S, kind, kind === 'chip' || kind === 'mudLo' ? 220 : 96));
  const it = { pos: o.pos ? o.pos.clone() : V(), quat: o.quat ? o.quat.clone() : new THREE.Quaternion(), scale: o.s?.isVector3 ? o.s.clone() : V().setScalar(o.s ?? 1),
    col: new THREE.Color(o.col ?? STONE[Math.floor(rand(0, 4))]), glow: o.glow || 0, flash: 0, dis: 0, ao: o.ao || 0, seed: rand(0, 1),
    t: -(o.delay || 0), life: o.life || 1, fn: o.fn, end: o.end, vis: true, dead: false, kill() { this.dead = true; } };
  if (o.vel) { it.vel = o.vel.clone(); it.g = o.g ?? 22; it.r = o.s ?? 0.2; it.spin = o.spin ?? rand(4, 10); it.axis = V(rand(-1, 1), rand(-1, 1), rand(-1, 1)).normalize(); it.bounce = o.bounce; it.land = o.land; it.fl = o.fl; it.quat.setFromAxisAngle(it.axis, rand(0, 6)); }
  if (it.t >= 0 && !it.vel) it.fn?.(it, 0, 0);
  return B.add(it);
}
export function setGlow(kind, hex, top) { const m = solidMat(kind); m.uniforms.uGlow.value.set(hex); if (top !== undefined) m.uniforms.uTop.value.set(top); }

// ---------- pooled custom meshes ----------
const pools = {};
const defs = {};
export function defMat(kind, make) { defs[kind] = make; }
/** A custom-shaded mesh with its own uniforms. fn(f, k, dt). */
export function mesh(S, kind, geo, life, fn, o = {}) {
  const mat = pools[kind]?.pop() || defs[kind]();
  const m = new THREE.Mesh(geo || GEO.quad(), mat); m.frustumCulled = false; m.renderOrder = o.order ?? 10;
  mat.depthTest = o.depthTest ?? true;
  S.root.add(m);
  const f = fx(S, life, null, () => { m.removeFromParent(); (pools[kind] ||= []).push(mat); o.end?.(); });
  f.mesh = m; f.U = mat.uniforms;
  if (o.init) o.init(f);
  if (fn) { f.fn = (_, k, dt) => fn(f, k, dt); fn(f, 0, 0); }
  return f;
}
export const u4 = (x = 0, y = 0, z = 0, w = 0) => ({ value: new THREE.Vector4(x, y, z, w) });
export const uc = (c = 0xffffff) => ({ value: new THREE.Color(c) });
export const utex = () => ({ value: vfxTex() });
export { PREMUL, COMMON, shader };
