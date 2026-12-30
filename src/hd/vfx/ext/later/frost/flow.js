import * as THREE from 'three';
import { V, ease, seg, rand } from '../../../stage.js';
import { defMat, spawn } from '../../mind/core.js';
import { FP, FLIB } from './core.js';

const cache = {};
const once = (k, f) => (cache[k] ||= f());
function grid(nu, nv, fn = (u, v) => [u, v, 0]) {
  const pos = [], uv = [], idx = [];
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { pos.push(...fn(i / nu, j / nv)); uv.push(i / nu, j / nv); }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, c = a + nu + 1; idx.push(a, a + 1, c, a + 1, c + 1, c); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}
const _v = V();
const span = (f, a, b) => { f.mesh.position.copy(a); f.mesh.lookAt(_v.copy(b)); f.A.w = Math.max(0.1, a.distanceTo(b)); };

// ---------- beams along local +Z ----------
// uA: tail, head, radius, length. uB: style (0 ice, 1 aurora), hue, flare, seed.
const BEAM_VS = /* glsl */`
void main(){
  float t = mix(uA.x, uA.y, uv.y); float an = uv.x*6.28318; float T = uEro.z; float z = t*uA.w;
  float r = uA.z*(.5+.5*smoothstep(0.,.12,t));
  r *= 1.+uB.z*smoothstep(.7,1.,t);
  vec3 off = vec3(0.);
  if (uB.x<.5) { // faceted, with barbs racing down the beam
    float barb = pow(fract(z*.55-T*5.+floor(uv.x*6.)*.37), 3.);
    r *= .85+.35*barb;
  } else {
    r *= 1.+.12*sin(z*1.8-T*22.);
    float env = sin(3.14159*t);
    off = vec3(sin(z*.7-T*9.+uB.w), cos(z*.6-T*7.+uB.w), 0.)*uA.z*.5*env;
  }
  r *= smoothstep(0.,.05,uv.y)*.7+.3; r *= 1.-.7*smoothstep(.95,1.,uv.y);
  vec3 d = vec3(cos(an), sin(an), 0.);
  vec3 p = d*r + off + vec3(0.,0.,z);
  vUv = vec2(uv.x, z); vO = vec3(uv.y, t, 0.);
  vW = (modelMatrix*vec4(p,1.)).xyz; vN = mat3(modelMatrix)*d;
  gl_Position = project(vW);
}`;
const BEAM_FS = FLIB + /* glsl */`
void main(){
  float T = uEro.z; float I = uEro.w;
  vec3 V = snorm(cameraPosition-vW); float ndv = abs(dot(snorm(vN),V));
  vec4 n = texture2D(uTex, vec2(vUv.x*2.+uB.w, vUv.y*.09-T*2.6));
  vec3 c; float a; vec3 g;
  if (uB.x<.5) {
    float f = ndv + (n.b-.5)*.4 - .08 - uEro.x;
    a = aa(0.,f);
    // chevrons of crystal racing forward
    float ch = fract(vUv.y*.55-T*5.+ndv*.5);
    float chev = aa(.62,ch);
    float facet = step(.5, fract(floor(vUv.x*6.)*.618+floor(vUv.y*.55-T*5.)*.37));
    c = mix(uC0, uC1, aa(.2,f));
    c = mix(c, mix(uC1,uC2,.4), facet*.6*aa(.2,f));
    c = mix(c, uC2, aa(.62, f+chev*.25));
    c = mix(c, uC3, aa(.95, f+chev*.15));
    g = c*a*I*(.12+.3*ndv); a *= .96;
  } else {
    float f = ndv + (n.b-.5)*.35 - .1 - uEro.x;
    a = smoothstep(0.,.12,f);
    // bands of colour run side by side along the beam and slowly trade places
    vec3 col = aur(uB.y + vUv.x*1. + ndv*.35 + vUv.y*.035 - T*.6);
    float band = .5+.5*sin(vUv.x*TAU*5.+vUv.y*.8-T*10.);
    c = mix(col, vec3(1.), aa(.85, f+band*.15)*.6);
    c *= .85+.25*band;
    g = col*a*I*(.3+.25*ndv); a *= .94;
  }
  float o = uEro.y*smoothstep(0.,.03,vO.x);
  gl_FragColor = outc(c, a*o, g*o);
}`;
defMat('frost-beam', BEAM_VS, BEAM_FS, { side: THREE.DoubleSide });

// Drive f.A (tail, head, radius) and call f.span(a, b).
export function beam(S, o = {}) {
  const st = o.aurora ? 1 : 0;
  const geo = st ? once('b1', () => grid(20, 64)) : once('b0', () => grid(12, 120));
  const f = spawn(S, 'frost-beam', geo, { pal: FP.ice, order: 12, glow: 0.9, ...o, a: [0, 0.001, o.r || 0.3, 1], b: [st, o.hue || 0, o.flare ?? 0.4, rand(0, 5)], fn: null });
  f.span = (a, b) => span(f, a, b);
  f.fn = o.fn; f.fn?.(f, 0, 0); return f;
}

// ---------- aurora curtain ----------
// A hanging sheet along local X (-1..1), rising along +Y. uA: reveal, wave, hue, seed. uB: length in metres, fold, 0, seed.
const CURT_VS = /* glsl */`
void main(){
  float x = uv.x*2.-1., y = uv.y, T = uEro.z, s = uB.w;
  float w = sin(x*5.+T*1.6+s)*.6 + sin(x*11.-T*2.3+s*2.)*.25;
  vec3 p = vec3(x, y + sin(x*4.+T*1.2+s)*.12 - x*x*uB.y, w*uA.y*(1.+y*.5));
  vUv = uv; vO = vec3(w,0.,0.); vN = vec3(0.,0.,1.);
  vW = (modelMatrix*vec4(p,1.)).xyz; gl_Position = project(vW);
}`;
const CURT_FS = FLIB + /* glsl */`
void main(){
  float T = uEro.z, I = uEro.w, y = vUv.y, x = vUv.x;
  float L = x*uB.x;
  float r1 = texture2D(uTex, vec2(L*.09+uA.w+T*.03, .2+T*.05)).b;
  float r2 = texture2D(uTex, vec2(L*.23-T*.05+uA.w, .7)).b;
  float rays = r1*.65+r2*.45;
  float top = .35+.65*rays;
  float body = smoothstep(0.,.06,y)*(1.-smoothstep(top*.25, top, y));
  float hem = exp(-abs(y-.08)*16.);
  float ends = smoothstep(0.,.15,x)*(1.-smoothstep(.85,1.,x));
  float rev = 1.-smoothstep(uA.x*1.2-.2, uA.x*1.2, x);
  float m = (body*(.45+.75*rays) + hem*.6)*ends*rev*smoothstep(0.,.03,y);
  vec3 col = aur(uA.z + y*.55 + x*.25 + (r1-.5)*.15);
  col = mix(col, vec3(1.), hem*.25);
  float o = uEro.y;
  gl_FragColor = outc(col, clamp(m*.5,0.,.8)*o, col*m*I*.75*o);
}`;
defMat('frost-curtain', CURT_VS, CURT_FS);

export function curtain(S, p, w, h, life, o = {}) {
  return spawn(S, 'frost-curtain', once('curt', () => grid(64, 6)), { order: 5, glow: 1, ...o, life, a: [0, o.wave ?? 1, o.hue ?? 0, rand(0, 5)], b: [w * 2, o.fold ?? 0.3, 0, rand(0, 6)], fn: (f) => {
    f.mesh.position.copy(typeof p === 'function' ? p() : p);
    if (o.quat) f.mesh.quaternion.copy(o.quat); else f.mesh.rotation.set(0, Math.atan2(S.cam.position.x - f.mesh.position.x, S.cam.position.z - f.mesh.position.z), 0);
    f.mesh.scale.set(w, h, o.depth ?? 1);
    f.A.x = ease.out(seg(f.t, 0, o.inn || 0.6)); f.op = (o.op ?? 1) * seg(f.t, 0, 0.2) * (1 - seg(f.t, life - (o.out || 0.5), life));
  } });
}

// ---------- vortex ----------
// Open funnel, base radius 1 at y=0. uA: style (0 snow, 1 shadow, 2 aurora, 3 flame), spin, top radius, seed.
const VORT_VS = /* glsl */`
void main(){
  float an = uv.x*6.28318, y = uv.y, T = uEro.z;
  float r = mix(1., uA.z, pow(y,1.2))*(1.+.08*sin(y*9.-T*8.+an*2.));
  vec3 d = vec3(cos(an),0.,sin(an));
  vec3 p = d*r + vec3(sin(T*5.+y*3.+uA.w)*.12*y, y, cos(T*4.+y*3.)*.12*y);
  vUv = uv; vO = p; vN = mat3(modelMatrix)*d; vW = (modelMatrix*vec4(p,1.)).xyz;
  gl_Position = project(vW);
}`;
const VORT_FS = FLIB + /* glsl */`
void main(){
  float T = uEro.z, I = uEro.w; int st = int(uA.x+.5);
  vec3 V = snorm(cameraPosition-vW); float ndv = abs(dot(snorm(vN),V));
  float y = vUv.y;
  vec2 q = vec2(vUv.x - T*uA.y*.5 + y*.6 + uA.w, y);
  vec4 n = texture2D(uTex, vec2(q.y*1.1, q.x));
  vec4 n2 = texture2D(uTex, vec2(q.y*1.8+.3, q.x*2.-T*uA.y*.25));
  float s = n.b*.6+n2.r*.5;
  float env = smoothstep(0.,.15,y)*(1.-smoothstep(.45,1.,y));
  float f = s*env*1.25 - .5 - uEro.x*.8;
  float side = smoothstep(0.,.35,ndv);
  vec3 c; float a; vec3 g;
  if (st==0) {
    a = smoothstep(0.,.3,f)*.55;
    c = mix(uC1, uC3, smoothstep(.05,.4,f));
    g = uC2*a*I*.2;
  } else if (st==1) {
    a = aa(0.,f);
    float rim = 1.-aa(.08,f);
    c = mix(mix(uC0,uC1,aa(.3,f)*.6), uC2, rim);
    g = uC2*rim*a*I*.7; a *= .85;
  } else if (st==2) {
    a = smoothstep(0.,.2,f);
    c = aur(y*.6+vUv.x+T*.3); g = c*a*I*.7; a *= .6;
  } else { // spiralling tongues of flame
    vec4 m = texture2D(uTex, vec2(vUv.x*2.+y*.5-T*uA.y*.4+uA.w, y*.6-T*1.6));
    float lick = .5+.5*sin((vUv.x*5.+y*1.2-T*uA.y)*TAU);
    float ff = (1.-y)*1.1 + (m.r-.5)*.9 + (m.b-.5)*.5 + lick*.35 - .55 - uEro.x;
    a = aa(0.,ff)*smoothstep(0.,.08,y);
    c = ramp4(ff*1.6, uC0, uC1, uC2, uC3); g = c*a*I*.4; a *= .9;
  }
  float o = uEro.y*side*(gl_FrontFacing?1.:.7);
  gl_FragColor = outc(c, a*o, g*o);
}`;
defMat('frost-vortex', VORT_VS, VORT_FS);
export const VX = { snow: 0, shadow: 1, aurora: 2, flame: 3 };

export function vortex(S, p, r, h, life, o = {}) {
  return spawn(S, 'frost-vortex', once('vort', () => grid(40, 16)), { pal: FP.frost, order: 12, glow: 0.8, ...o, life, a: [o.st || 0, o.spin ?? 1.2, o.top ?? 1.8, rand(0, 5)], fn: (f, k) => {
    const q = typeof p === 'function' ? p() : p, e = ease.out(seg(f.t, 0, o.inn || 0.35));
    f.mesh.position.set(q.x, q.y, q.z); const rr = r * (0.4 + 0.6 * e) * (1 + k * (o.grow ?? 0.15));
    f.mesh.scale.set(rr, h * (0.3 + 0.7 * e) + 0.01, rr);
    f.ero = seg(k, o.out ?? 0.65, 1); f.op = (o.op ?? 1) * Math.min(1, k * 8);
  } });
}

// ---------- tongue ----------
// A flattened tube along a cubic curve. uA, uB, uC hold p0..p2 and uC0 holds p3; uA.w width, uB.w reach, uC.w flatten.
// The surface normal of the tongue's top faces uC1.
const TONGUE_VS = /* glsl */`
vec3 bz(float t){ float s=1.-t; return s*s*s*uA.xyz+3.*s*s*t*uB.xyz+3.*s*t*t*uC.xyz+t*t*t*uC0; }
void main(){
  float l = uv.y; float t = l*uB.w; float an = uv.x*6.28318;
  vec3 c = bz(t);
  vec3 T = bz(min(t+.02,1.))-bz(max(t-.02,0.)); T = length(T)>1e-5 ? normalize(T) : vec3(0.,1.,0.);
  vec3 X = cross(T, uC1); X = length(X)>1e-4 ? normalize(X) : vec3(1.,0.,0.);
  vec3 Y = cross(X, T);
  float w = uA.w*mix(.55,1.15,smoothstep(0.,.65,l));
  float capT = clamp((l-.76)/.24,0.,1.);
  float cap = sqrt(max(0.,1.-capT*capT));
  w *= cap*mix(.6,1.,smoothstep(0.,.08,l));
  float cx = cos(an), sy = sin(an);
  float th = w*uC.w;
  // groove down the middle of the top
  float groove = sy>0. ? -.45*exp(-cx*cx*14.)*(1.-capT) : 0.;
  vec3 p = c + X*cx*w + Y*(sy+groove)*th;
  vN = normalize(X*cx*uC.w*1.4 + Y*sy + T*capT*1.5 + X*(-cx*exp(-cx*cx*10.)*step(0.,sy))*.8);
  vUv = vec2(cx, l); vO = vec3(sy, t, 0.); vW = p;
  gl_Position = project(p);
}`;
const TONGUE_FS = /* glsl */`
void main(){
  vec3 V = snorm(cameraPosition-vW); vec3 N = snorm(vN);
  vec3 vn = snorm((viewMatrix*vec4(N,0.)).xyz);
  float lit = dot(vn, normalize(vec3(-.4,.75,.5)));
  vec3 deep = vec3(.4,.02,.1), body = vec3(.85,.12,.26), lite = vec3(1.,.3,.42);
  vec3 c = mix(deep, body, aa(-.15,lit));
  c = mix(c, lite, aa(.8,lit)*.7);
  float top = step(0.,vO.x);
  float groove = (1.-smoothstep(.03,.12,abs(vUv.x)))*top*(1.-smoothstep(.6,.85,vUv.y));
  c = mix(c, deep, groove*.7);
  // taste buds
  vec2 cell = vec2(vUv.x*5., vUv.y*16.); vec2 id = floor(cell);
  float bud = fill(length(fract(cell)-.5-(vec2(hdHash(id),hdHash(id+7.))-.5)*.4)-.13)*step(.5,hdHash(id+3.));
  c = mix(c, lite, bud*top*.5);
  // wet highlights
  float stripe = fill(abs(vUv.x+.5)-.06)*top*smoothstep(.3,.36,vUv.y)*(1.-smoothstep(.55,.62,vUv.y));
  float stripe2 = fill(length(vec2((vUv.x+.45), (vUv.y-.72)*5.))-.08)*top;
  float wet = max(stripe,stripe2);
  c = mix(c, vec3(1.), wet);
  float fr = 1.-abs(dot(N,V));
  c = mix(c, deep*.6, smoothstep(.7,.85,fr)*.8);
  float o = uEro.y*smoothstep(0.,.06,vUv.y);
  gl_FragColor = outc(c, o, vec3(1.,.8,.9)*wet*.25*o + uC2*smoothstep(.5,.9,fr)*.3*uEro.w*o);
}`;
defMat('frost-tongue', TONGUE_VS, TONGUE_FS, { depthWrite: true });

export function tongue(S, o = {}) {
  const f = spawn(S, 'frost-tongue', once('tongue', () => grid(20, 40)), { pal: FP.hex, order: 18, glow: 0.6, ...o, fn: null });
  f.set = (a, b, c, d, w, reach, up, flat = 0.38) => {
    f.A.set(a.x, a.y, a.z, w); f.B.set(b.x, b.y, b.z, Math.max(0.02, reach)); f.C.set(c.x, c.y, c.z, flat);
    f.u.uC0.value.setRGB(d.x, d.y, d.z); f.u.uC1.value.setRGB(up.x, up.y, up.z);
  };
  f.fn = o.fn; f.fn?.(f, 0, 0); return f;
}
