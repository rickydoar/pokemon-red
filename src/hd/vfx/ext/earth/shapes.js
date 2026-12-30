import * as THREE from 'three';
import { GEO } from '../../geo.js';
import { V, UP, rand, seg, ease, clamp } from '../../stage.js';
import { defMat, mesh, u4, uc, utex, shader, PREMUL, COMMON, EP } from './core.js';

const v3 = () => ({ value: V() });
const VARY = /* glsl */`varying vec2 vUv; varying vec2 vL; varying vec3 vW; varying vec3 vN; uniform vec4 uS; // time, seed, erosion, glow
`;

// ---------- viscous mud ----------
const MUD_SHADE = /* glsl */`
vec3 mudShade(vec3 N, vec3 V, vec4 n, float glow){
  vec3 Np = snorm(N + vec3(n.r-.5, n.b-.5, n.r-n.b)*.3);
  float lit = dot(Np,uSunDir)*.5+.5 + (n.r-.5)*.3;
  vec3 amb = hdAmbient(Np)*1.1 + uCharFill*.6;
  vec3 alb = mix(vec3(.24,.105,.05), vec3(.4,.2,.09), smoothstep(.35,.65,n.r));
  float ramp = smoothstep(.45,.62,lit);
  vec3 c = alb*(amb*vec3(.95,.88,1.1) + uSunCol*ramp);
  vec3 vn = (viewMatrix*vec4(Np,0.)).xyz;
  float d = dot(vn, normalize(vec3(-.4,.62,.68)));
  c += alb*smoothstep(.7,.95,d)*.3;
  c = mix(c, vec3(1.15,1.,.85), aa(.95,d)*.8);
  float fr = 1.-abs(dot(N,V));
  c += uSkyHorizon*smoothstep(.7,.95,fr)*.12;
  c = mix(c, hdDim(c), .4);
  return c + vec3(1.,.45,.08)*glow*(smoothstep(.7,.95,fr)*1.1 + aa(.88,n.b)*.8);
}`;

const TUBE_VS = VARY + /* glsl */`
uniform sampler2D uTex; uniform vec3 uP0; uniform vec3 uP1; uniform vec3 uP2; uniform vec4 uW; // tail, head, r0, r1
uniform vec4 uT; // taper, cap, lump, length
vec3 bz(float t){ float s=1.-t; return s*s*uP0+2.*s*t*uP1+t*t*uP2; }
vec3 sn(vec3 v){ float l=length(v); return l>1e-5?v/l:vec3(0.,0.,1.); }
void main(){
  float l = uv.y, t = mix(uW.x,uW.y,l);
  vec3 c = bz(t), T = sn(bz(min(t+.01,1.))-bz(max(t-.01,0.)));
  vec3 ref = abs(T.y)>.95 ? vec3(1.,0.,0.) : vec3(0.,1.,0.);
  vec3 X = sn(cross(ref,T)), Y = cross(T,X);
  float r = mix(uW.z,uW.w,l);
  float kt = clamp(l/max(uT.x,1e-3),0.,1.); r *= 1.-(1.-kt)*(1.-kt);
  float kh = 1.-clamp((1.-l)/max(uT.y,1e-3),0.,1.); r *= sqrt(max(1.-kh*kh,0.));
  float along = t*uT.w;
  float n = textureLod(uTex, vec2(uv.x+uS.y, along*.25-uS.x*.5), 1.5).r-.5;
  r *= 1.+n*uT.z + sin(along*5.+uS.y*9.)*uT.z*.25;
  float a = uv.x*6.28318; vec3 d = X*cos(a)+Y*sin(a);
  vW = c+d*max(r,0.); vN = sn(d+T*(kh*1.5-(1.-kt))); vUv = vec2(uv.x, along); vL = uv;
  gl_Position = projectionMatrix*viewMatrix*vec4(vW,1.);
}`;
const TUBE_FS = VARY + COMMON + MUD_SHADE + /* glsl */`
void main(){
  vec4 n = texture2D(uTex, vec2(vUv.x+uS.y, vUv.y*.3-uS.x*.8));
  float f = 1. - uS.z*1.6 + (n.r-.5)*.9 - (1.-vL.y)*.25;
  if (f<0.) discard;
  gl_FragColor = vec4(min(hdFog(mudShade(snorm(vN), snorm(cameraPosition-vW), n, uS.w),vW),vec3(8.)),1.);
}`;
defMat('mudtube', () => shader({ side: THREE.DoubleSide, vertexShader: TUBE_VS, fragmentShader: TUBE_FS, uniforms: { uTex: utex(), uS: u4(), uP0: v3(), uP1: v3(), uP2: v3(), uW: u4(), uT: u4() } }));

/** Mud strand on a quadratic curve. Drive f.win(a,b) and f.ero from fn(f,k). */
export function mudTube(S, a, c, b, o, fn) {
  const sd = rand(0, 5), L = a.distanceTo(c) + c.distanceTo(b);
  return mesh(S, 'mudtube', o.lo ? GEO.tubeLo() : GEO.tube(), o.life || 0.6, (f, k) => { f.U.uS.value.x = f.t; fn(f, k); f.U.uS.value.z = f.ero; }, { order: 7, init: (f) => {
    f.ero = 0; f.U.uS.value.set(0, sd, 0, o.glow || 0);
    f.path = (p0, p1, p2) => { f.U.uP0.value.copy(p0); f.U.uP1.value.copy(p1); f.U.uP2.value.copy(p2); };
    f.win = (t0, t1) => { f.U.uW.value.x = t0; f.U.uW.value.y = Math.max(t1, t0 + 0.001); f.mesh.visible = t1 - t0 > 0.005; };
    f.path(a, c, b); f.U.uW.value.set(0, 1, o.r0 ?? o.r, o.r1 ?? o.r); f.U.uT.value.set(o.taper ?? 0.6, o.cap ?? 0.25, o.lump ?? 0.7, L);
  } });
}
export function mudStreak(S, a, c, b, r, fly, o = {}) {
  const len = o.len ?? 0.45, d = o.delay || 0;
  return mudTube(S, a, c, b, { r0: r * 0.25, r1: r, life: d + fly * (1 + len), taper: 0.8, cap: 0.3, glow: o.glow, lo: r < 0.5 }, (f) => {
    const h = Math.max(0, (f.t - d) / fly); f.win(clamp(h - len, 0, 1), clamp(h, 0, 1)); f.ero = seg(h, 1, 1 + len) * 0.8;
  });
}
export function mudTendrils(S, p, n, len, o = {}) {
  for (let i = 0; i < n; i++) {
    const d = V(rand(-1, 1), rand(-0.3, 1), rand(-1, 1)); if (o.dir) d.multiplyScalar(0.8).add(o.dir); d.y += o.up ?? 0.4; d.normalize();
    const L = len * rand(0.6, 1.2), b = p.clone().addScaledVector(d, L); b.y = Math.max(0.05, b.y - L * 0.4);
    const c = p.clone().addScaledVector(d, L * 0.55); c.y += L * 0.35; const r = (o.r || 0.12) * rand(0.7, 1.3);
    mudTube(S, p, c, b, { r0: r * 0.5, r1: r, life: (o.life || 0.5) * rand(0.8, 1.2), taper: 0.8, cap: 0.3, lo: true, glow: o.glow }, (f, k) => { f.win(ease.in(k) * 0.9 + k * 0.1, ease.out(seg(k, 0, 0.5))); f.ero = seg(k, 0.45, 1) * 0.8; });
  }
}

const CROWN_VS = VARY + /* glsl */`
uniform sampler2D uTex; uniform float uOpen;
void main(){
  vec3 p = position; float n = textureLod(uTex, vec2(uv.x*2.+uS.y, uv.y*.5-uS.x*.6), 1.).r-.5;
  p.xz *= 1.+uOpen*uv.y*uv.y; p += normal*n*.2*uv.y;
  vUv=uv; vL=uv; vW=(modelMatrix*vec4(p,1.)).xyz; vN=mat3(modelMatrix)*normal; gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.);
}`;
const CROWN_FS = VARY + COMMON + MUD_SHADE + /* glsl */`
void main(){
  vec4 n = texture2D(uTex, vec2(vUv.x*2.+uS.y, vUv.y*.5-uS.x*.6));
  float fing = texture2D(uTex, vec2(vUv.x+uS.y,.3)).b;
  float f = (.45+fing*.6 - vUv.y)*2. + (n.r-.5)*.4 - uS.z*1.5 + (1.-vUv.y)*.3;
  if (f<0.) discard;
  vec3 V = snorm(cameraPosition-vW), N = snorm(vN); if (dot(N,V)<0.) N=-N;
  gl_FragColor = vec4(min(hdFog(mudShade(N,V,n,uS.w),vW),vec3(8.)),1.);
}`;
defMat('mudcrown', () => shader({ side: THREE.DoubleSide, vertexShader: CROWN_VS, fragmentShader: CROWN_FS, uniforms: { uTex: utex(), uS: u4(), uOpen: { value: 0 } } }));
export function mudCrown(S, p, r, h, o = {}) {
  const sd = rand(0, 5);
  return mesh(S, 'mudcrown', GEO.crown(Math.floor(rand(0, 3))), o.life || 0.7, (f, k) => {
    const m = f.mesh;
    if (f.t === 0) { m.position.copy(p); if (o.dir) m.quaternion.setFromUnitVectors(UP, o.dir); m.rotateY(sd); }
    const e = ease.out(seg(k, 0, 0.5)), rr = r * (0.4 + 0.7 * e);
    m.scale.set(rr, Math.max(0.01, h * (0.2 + 0.8 * ease.out(seg(k, 0, 0.3))) * (1 - seg(k, 0.4, 1) * 0.7)), rr);
    f.U.uS.value.set(f.t, sd, ease.in(seg(k, 0.3, 1)) + k * 0.15, o.glow || 0); f.U.uOpen.value = 0.4 * k;
  }, { order: 7 });
}

// ---------- plowed earth wave ----------
// A wedge of churned soil driven toward +Z. uv.x across, uv.y from the back ramp over the crest down the steep face.
const WAVE_VS = VARY + /* glsl */`
uniform sampler2D uTex; uniform vec4 uWv; // half width, height, bow, travel
vec3 wp(float x, float v){
  float env = pow(max(0.,1.-x*x*x*x),.7);
  float n = textureLod(uTex, vec2(x*.45+uS.y, uWv.w*.03), 2.).r;
  float H = uWv.y*env*(.85+.3*n);
  float y, z;
  if (v<.6) { float t=v/.6; z = mix(-1.5,0.,t); y = t*t*(1.6-.6*t); }
  else { float t=(v-.6)/.4; z = .1*sin(t*3.14159)+.75*t*t+.12*t; y = 1.-t*(.75+.25*t); }
  float lump = textureLod(uTex, vec2(x*.5+uS.y, v*.3-uWv.w*.06), 2.).r-.5;
  float D = max(uWv.y,.3)*.85;
  return vec3(x*uWv.x, H*y + lump*H*.16*y - .06, z*D*(.5+.5*env) - (x*x*.6+abs(x)*.4)*uWv.z);
}
void main(){
  float x = uv.x*2.-1., v = uv.y;
  vec3 p = wp(x,v), px = wp(x+.02,v), pv = wp(x,v+.015);
  vec3 n = normalize(cross(pv-p, px-p)+vec3(0.,1e-5,0.));
  vUv = vec2(x*uWv.x, v*3.-uWv.w*.4); vL = uv;
  vW=(modelMatrix*vec4(p,1.)).xyz; vN=mat3(modelMatrix)*n; gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.);
}`;
const WAVE_FS = VARY + COMMON + /* glsl */`
void main(){
  vec4 n = texture2D(uTex, vUv*vec2(.35,.3)+uS.y);
  float st = texture2D(uTex, vUv*vec2(.5,.18)+uS.y*2.).b;
  float edge = min(min(vL.y*4., (1.-vL.y)*8.), (1.-abs(vL.x*2.-1.))*6.);
  if (edge + (n.r-.5)*1.1 - .4 - uS.z*2. < 0.) discard;
  vec3 N = snorm(snorm(vN)+vec3(n.r-.5, st-.5, n.r-st)*.25);
  float face = smoothstep(.58,.64,vL.y);
  // churned furrows on the ramp, layered soil on the face, a pale lip along the crest
  vec3 ramp = mix(vec3(.27,.15,.1), vec3(.4,.24,.14), aa(.55, st*.7+n.r*.3));
  float layer = fract(vL.y*9.+n.r*.9);
  vec3 wall = mix(vec3(.22,.12,.1), vec3(.34,.2,.13), aa(.5,layer)*(1.-aa(.92,layer)));
  vec3 alb = mix(ramp, wall, face);
  float lip = 1.-abs(vL.y-.6)*9.;
  alb = mix(alb, vec3(.56,.4,.26), aa(.45, lip+(n.r-.5)*.8));
  float nl = dot(N,uSunDir), lit = smoothstep(.0,.25,nl);
  vec3 c = alb*(hdAmbient(N)*vec3(.95,.88,1.12) + uSunCol*lit + uCharFill*.7);
  c *= mix(.65,1.,smoothstep(0.,.7,vW.y));
  c = mix(c,hdDim(c),.4);
  c += vec3(1.,.35,.05)*uS.w*(aa(.84,st)*1.4 + aa(.9,1.-abs(layer-.5)*2.)*face*.8 + smoothstep(.8,1.,vL.y)*1.2);
  gl_FragColor = vec4(hdFog(c,vW),1.);
}`;
defMat('ewave', () => shader({ side: THREE.DoubleSide, vertexShader: WAVE_VS, fragmentShader: WAVE_FS, uniforms: { uTex: utex(), uS: u4(), uWv: u4() } }));
export function earthWave(S, dir, life, o, fn) {
  const sd = rand(0, 5), yaw = Math.atan2(dir.x, dir.z);
  return mesh(S, 'ewave', GEO.tube(), life, (f, k) => { f.U.uS.value.x = f.t; fn(f, k, f.U.uWv.value); f.U.uS.value.z = f.ero; }, { order: 6, init: (f) => { f.ero = 0; f.U.uS.value.set(0, sd, 0, o.glow || 0); f.mesh.rotation.y = yaw; } });
}
/** Matches the wave shader: how far back the crest sits and how tall it is at x in -1..1. */
export const waveBack = (x) => x * x * 0.6 + Math.abs(x) * 0.4;
export const waveEnv = (x) => Math.pow(Math.max(0, 1 - x ** 4), 0.7);

// ---------- storm cloud ----------
const CLOUD_VS = VARY + /* glsl */`
uniform sampler2D uTex;
void main(){
  vec3 p = position; float n = textureLod(uTex, uv*vec2(2.,1.)+vec2(uS.y+uS.x*.05,0.), 1.5).r-.5;
  p += normal*n*.3*sin(3.14159*uv.y);
  if (p.y<0.) p.y*=.6;
  vUv=uv; vL=uv; vW=(modelMatrix*vec4(p,1.)).xyz; vN=mat3(modelMatrix)*normal; gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.);
}`;
const CLOUD_FS = VARY + COMMON + /* glsl */`
uniform vec3 uC;
void main(){
  vec4 n = texture2D(uTex, vUv*vec2(2.,1.)+vec2(uS.y+uS.x*.08, uS.y));
  vec3 N = snorm(vN), V = snorm(cameraPosition-vW);
  float fc = max(dot(N,V),0.);
  float f = fc*1.4 + (n.r-.5)*.8 - .2 - uS.z*1.6;
  float a = smoothstep(0.,.4,f)*.9;
  if (a<.01) discard;
  float l = N.y*.7 + (n.r-.5)*.7;
  vec3 c = mix(vec3(.08,.08,.16), vec3(.19,.2,.33), smoothstep(-.15,.1,l));
  c = mix(c, vec3(.36,.38,.55), smoothstep(.4,.6,l));
  c += vec3(.25,.27,.4)*(1.-smoothstep(.1,.5,fc))*.6;
  float under = smoothstep(.2,-.7,N.y);
  vec3 g = mix(uC, vec3(.8,.8,1.), .35)*uS.w*(under*.5+.05)*(.5+n.r);
  gl_FragColor = outc(c, a, g*a);
}`;
defMat('cloud', () => shader({ ...PREMUL, vertexShader: CLOUD_VS, fragmentShader: CLOUD_FS, uniforms: { uTex: utex(), uS: u4(), uC: uc() } }));
/** A bank of storm cloud. Call handle.flash() to light it from within. */
export function stormCloud(S, c, r, dur, pal = EP.volt) {
  const h = { lit: 0, flash(v = 1) { h.lit = Math.max(h.lit, v); } };
  S.task(dur, (k, dt) => { h.lit = Math.max(0, h.lit - dt * 5); });
  const n = 11;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * 6.283 * 2 + rand(0.5), d = i ? r * (i < 7 ? rand(0.6, 0.9) : rand(0.2, 0.45)) : 0, s = r * (i ? (i < 7 ? rand(0.34, 0.46) : 0.5) : 0.6), sd = rand(0, 5), y = (i >= 7 ? 0.25 : i ? rand(-0.05, 0.08) : 0.2) * r, w = rand(0.4, 1);
    mesh(S, 'cloud', GEO.sphere(), dur, (f, k) => {
      const g = ease.out(seg(f.t, i * 0.02, 0.45 + i * 0.02)), an = a + f.t * 0.25;
      f.mesh.position.set(c.x + Math.cos(an) * d * (0.6 + 0.4 * g), c.y + y, c.z + Math.sin(an) * d * (0.6 + 0.4 * g));
      f.mesh.scale.set(s * 1.25 * g + 0.01, s * 0.85 * g + 0.01, s * 1.25 * g + 0.01);
      f.U.uS.value.set(f.t, sd, (1 - g) * 0.6 + seg(k, 0.75, 1), h.lit * w);
    }, { order: 8, init: (f) => f.U.uC.value.set(pal[1]) });
  }
  return h;
}

// ---------- plasma orb ----------
const ORB_VS = VARY + /* glsl */`void main(){ vUv=uv; vL=uv; vW=(modelMatrix*vec4(position,1.)).xyz; vN=mat3(modelMatrix)*normal; gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.); }`;
const ORB_FS = VARY + COMMON + /* glsl */`
uniform vec3 uC0; uniform vec3 uC1; uniform vec3 uC2;
void main(){
  vec3 N = snorm(vN), V = snorm(cameraPosition-vW); float fc = max(dot(N,V),0.);
  float t = floor(uS.x*15.);
  vec4 n = texture2D(uTex, vUv*vec2(2.,1.)+vec2(uS.x*.7, -uS.x*.4)+uS.y);
  vec4 m = texture2D(uTex, vUv*vec2(3.,1.5)+vec2(t*.173,t*.311));
  float f = fc + (n.r-.5)*.5 - .12;
  float a = aa(0.,f);
  float fil = aa(.7, m.g);
  vec3 c = mix(uC0,uC1,aa(.15,f)); c = mix(c,uC2,max(aa(.5,f),fil)); c = mix(c,vec3(1.),aa(.72,f));
  gl_FragColor = outc(c, a, (c*.35 + vec3(1.)*aa(.72,f)*.8 + uC1*fil*.6)*a*uS.w);
}`;
defMat('orb', () => shader({ ...PREMUL, vertexShader: ORB_VS, fragmentShader: ORB_FS, uniforms: { uTex: utex(), uS: u4(), uC0: uc(), uC1: uc(), uC2: uc() } }));
export function plasma(S, life, pal, fn) {
  const sd = rand(0, 5);
  return mesh(S, 'orb', GEO.sphere(), life, (f, k, dt) => { f.U.uS.value.x = f.t; fn(f, k, dt); }, { order: 23, init: (f) => { f.U.uS.value.set(0, sd, 0, 1); f.U.uC0.value.set(pal[0]); f.U.uC1.value.set(pal[1]); f.U.uC2.value.set(pal[2]); } });
}
