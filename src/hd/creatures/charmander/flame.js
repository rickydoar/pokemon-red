import * as THREE from 'three';
import { shader, QUALITY } from '../../shared.js';
import { rng } from '../../../core.js';

export const FLAME_H = 0.36;
let flameGeo = null, emberGeo = null, glowGeo = null;

// Rest positions form a small 3D teardrop (used for bounds and when another material is
// substituted); the flame shader unfolds the same grid into a view-facing card.
function getFlameGeo() {
  if (flameGeo) return flameGeo;
  const NU = 16, NV = 14, pos = [], card = [], idx = [];
  for (let j = 0; j <= NV; j++) for (let i = 0; i <= NU; i++) {
    const u = i / NU, v = j / NV, a = u * Math.PI * 2;
    const r = 0.09 * Math.sin(Math.PI * Math.pow(v, 0.6)) * (1 - v * 0.5);
    pos.push(Math.cos(a) * r, v * FLAME_H * 0.85 - 0.02, Math.sin(a) * r);
    card.push(u * 2 - 1, v);
  }
  for (let j = 0; j < NV; j++) for (let i = 0; i < NU; i++) {
    const a = j * (NU + 1) + i, b = a + 1, c = a + NU + 1, d = c + 1;
    idx.push(a, c, b, b, c, d);
  }
  flameGeo = new THREE.BufferGeometry();
  flameGeo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  flameGeo.setAttribute('aCard', new THREE.Float32BufferAttribute(card, 2));
  flameGeo.setIndex(idx);
  flameGeo.computeBoundingBox();
  return flameGeo;
}

function getEmberGeo() {
  if (emberGeo) return emberGeo;
  const n = Math.round(22 * QUALITY.k), R = rng(7), pos = [], seed = [], idx = [];
  for (let i = 0; i < n; i++) {
    const s = [R(), R(), R(), i / n];
    for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { pos.push(x, y, 0); seed.push(...s); }
    idx.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3);
  }
  emberGeo = new THREE.BufferGeometry();
  // Corners live in a side attribute so a substituted material draws nothing.
  emberGeo.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(pos.length), 3));
  emberGeo.setAttribute('aCorner', new THREE.Float32BufferAttribute(pos, 3));
  emberGeo.setAttribute('aSeed', new THREE.Float32BufferAttribute(seed, 4));
  emberGeo.setIndex(idx);
  emberGeo.boundingBox = new THREE.Box3(new THREE.Vector3(-0.05, 0, -0.05), new THREE.Vector3(0.05, 0.1, 0.05));
  return emberGeo;
}
function getGlowGeo() {
  if (glowGeo) return glowGeo;
  glowGeo = new THREE.PlaneGeometry(2, 2);
  glowGeo.setAttribute('aCorner', glowGeo.attributes.position);
  glowGeo.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(12), 3));
  glowGeo.boundingBox = new THREE.Box3(new THREE.Vector3(-0.05, 0, -0.05), new THREE.Vector3(0.05, 0.1, 0.05));
  return glowGeo;
}

const COMMON = /* glsl */`
uniform vec4 uF;    // time, size, flare, alpha
uniform vec3 uBend; // world-space lag offset in flame heights
uniform vec4 uFlash;
`;
const VCOMMON = COMMON + 'float fScale(){ return length(modelMatrix[0].xyz); }\n';
const OUT = /* glsl */`
#include <tonemapping_fragment>
#include <colorspace_fragment>
`;

const flameVS = VCOMMON + /* glsl */`
attribute vec2 aCard; varying vec2 vC; varying vec3 vW; varying float vYaw;
void main(){
  vec3 o = modelMatrix[3].xyz; float S = fScale()*uF.y;
  vec3 toCam = cameraPosition-o; toCam = normalize(toCam+vec3(0.,0.,1e-5));
  vec3 right = cross(vec3(0,1,0), toCam); float rl = length(right);
  right = rl>1e-3 ? right/rl : vec3(1,0,0);
  // tilt partly toward the camera so the flame survives high views
  vec3 up = normalize(mix(vec3(0,1,0), cross(toCam,right), .55));
  float H = ${FLAME_H.toFixed(3)}*S*(1.+uF.z*.2);
  float y = aCard.y*1.4-.25;
  vec3 w = o + right*aCard.x*.75*H + up*y*H;
  float k = max(y,0.);
  w += uBend*H*k*(.4+.8*k);
  w += toCam*.045*S;
  vC = vec2(aCard.x*.75, y); vW = w; vYaw = atan(toCam.x, toCam.z);
  gl_Position = projectionMatrix*viewMatrix*vec4(w,1.);
}`;

const flameFS = COMMON + /* glsl */`
uniform vec3 uC0, uC1, uC2, uC3;
varying vec2 vC; varying vec3 vW; varying float vYaw;
float smin(float a,float b,float k){ float h=max(k-abs(a-b),0.)/k; return min(a,b)-h*h*k*.25; }
// tapered licking tongue rising from b
float tongue(vec2 p, vec2 b, float len, float wid, float lean, float ph, float t){
  vec2 q = p-b; float h = clamp(q.y/len,0.,1.);
  float cx = lean*h*h*len + sin(h*4.-t*7.5+ph)*.07*h*h;
  float r = wid*pow(max(1.-h*h*.35-h*.65,0.),.9)*(1.-.25*h);
  r *= 1.+.12*sin(h*6.-t*9.+ph)*smoothstep(0.,.5,h);
  return (length(vec2(q.x-cx, q.y-h*len))-r)*.85;
}
float body(vec2 p, float t, float ph, float spread){
  vec2 b = p-vec2(0.,.22);
  float d = length(b*vec2(1.,1.0))-.26;
  d = smin(d, tongue(p, vec2(0.,.26), .72+.06*sin(t*6.3+ph), .25, .10*sin(t*2.7+ph), ph, t), .08);
  d = smin(d, tongue(p, vec2(-.11,.24), .44+.08*sin(t*5.1+ph+1.), .15, -.38*spread, ph+2.1, t*1.1), .07);
  d = smin(d, tongue(p, vec2(.11,.24), .48+.08*sin(t*5.9+ph+3.), .15, .38*spread, ph+4.3, t*1.05), .07);
  d = smin(d, tongue(p, vec2(-.03,.4), .45+.07*sin(t*7.7+ph+5.), .14, .25*sin(t*3.3+ph)*spread, ph+1.3, t*1.2), .06);
  float n = texture2D(uNoise, vec2(p.x*.4+ph*.13, p.y*.35-t*.55)).g-.5;
  d += n*.05*smoothstep(.3,.9,p.y);
  return d;
}
float wisps(vec2 p, float t){
  float d=1.;
  for(int i=0;i<2;i++){
    float fi=float(i); float ph=t*1.4+fi*.5; float c=fract(ph), k=floor(ph);
    vec2 o=vec2((hdHash(vec2(k,fi))-.5)*.4, .62+c*.45);
    vec2 q=p-o; q.x+=sin(c*6.+k)*.03;
    float r=.05*sin(c*3.14159);
    q.x*=1.+max(q.y,0.)*12.;
    d=min(d,length(q*vec2(1.2,.75))-r);
  }
  return d;
}
void main(){
  float t = uF.x, fl = uF.z;
  vec2 p = vC+vec2(0.,.08);
  float par = sin(vYaw*2.)*.05;
  float sp = 1.+min(fl,1.)*.25;
  float back = body((p-vec2(par,.0))/vec2(1.05,1.0), t*.85+3.7, 1.7, sp*1.25);
  float d0 = smin(body(p, t, 0., sp), wisps(p,t), .05);
  vec2 p1 = (p-vec2(-par*.5,.0))/vec2(.78,.8);
  float d1 = max(body(p1, t*1.05+.25, .5, sp*.8)*.76, d0+.04);
  vec2 p2 = (p-vec2(-par,.03))/vec2(.54,.56);
  float d2 = max(body(p2, t*1.1+.6, 2.9, .6)*.5, d1+.04);
  float aa = clamp(fwidth(d0),.003,.06);
  float a0 = 1.-smoothstep(-aa,aa,d0), ab = 1.-smoothstep(-aa,aa,back);
  float a1 = 1.-smoothstep(-aa,aa,d1), a2 = 1.-smoothstep(-aa,aa*1.5,d2);
  vec3 c = mix(uC0*1.1, uC0*.85, smoothstep(.2,1.,p.y));
  c = mix(c, mix(uC1, uC1*vec3(1.,.7,.6), smoothstep(.3,.8,p.y)), a1);
  c = mix(c, mix(uC3,uC2,smoothstep(-.06,-.045,d2)), a2);
  float a = max(a0, ab);
  vec3 col = mix(uC0*vec3(.8,.6,.6), c, a0);
  col *= 1.+min(fl,1.)*.12;
  col += uFlash.rgb*uFlash.a*.5;
  col = hdFog(col, vW);
  a *= uF.w;
  if (a<.01) discard;
  gl_FragColor = vec4(col, a);
  ${OUT}
}`;

const emberVS = VCOMMON + /* glsl */`
attribute vec4 aSeed; attribute vec3 aCorner; varying vec2 vQ; varying float vL; varying vec3 vW;
void main(){
  vec3 o = modelMatrix[3].xyz; float S = fScale()*uF.y;
  float sp = .7+aSeed.x*.8;
  float ph = uF.x*sp*(1.)+aSeed.y*7.;
  float l = fract(ph), cyc = floor(ph);
  float ang = aSeed.z*6.283+cyc*2.4;
  float rad = (.03+.09*l)*(.5+aSeed.x);
  vec3 off = vec3(cos(ang)*rad, .12+l*(.38+.25*aSeed.z), sin(ang)*rad);
  off.x += sin(l*9.+aSeed.y*20.)*.03*l; off.z += cos(l*7.+aSeed.x*20.)*.03*l;
  off += uBend*.34*(.5+l*1.8);
  vec3 w = o+off*S*(1.+uF.z*.2);
  float on = step(aSeed.w, .4+uF.z*.45);
  float sz = (.005+.005*aSeed.x)*sin(l*3.14159)*fScale()*on*(1.+uF.z*.4)*min(uF.y*1.5,1.);
  vec4 mv = viewMatrix*vec4(w,1.);
  mv.xy += aCorner.xy*vec2(sz, sz*1.5);
  vQ = aCorner.xy; vL = l; vW = w;
  gl_Position = projectionMatrix*mv;
}`;
const emberFS = COMMON + /* glsl */`
varying vec2 vQ; varying float vL; varying vec3 vW;
void main(){
  float r = length(vQ); if (r>1.) discard;
  float a = (1.-smoothstep(.3,1.,r))*uF.w;
  vec3 c = mix(vec3(3.2,1.5,.2), vec3(2.,.3,.02), vL);
  gl_FragColor = vec4(hdFog(c,vW), a);
  ${OUT}
}`;
const glowVS = VCOMMON + /* glsl */`
attribute vec3 aCorner; varying vec2 vQ;
void main(){
  vec3 o = modelMatrix[3].xyz; float S = fScale()*uF.y;
  vec4 mv = viewMatrix*vec4(o+vec3(0.,.11*S,0.)+uBend*.05*S,1.);
  mv.xy += aCorner.xy*.36*S*(1.+uF.z*.5);
  mv.z -= .05*S;
  vQ = aCorner.xy; gl_Position = projectionMatrix*mv;
}`;
const glowFS = COMMON + /* glsl */`
varying vec2 vQ;
void main(){
  float r = max(1.-length(vQ),0.);
  float a = r*r*r*(.22+min(uF.z,1.)*.15)*uF.w*(.9+.1*sin(uF.x*11.));
  gl_FragColor = vec4(vec3(1.6,.55,.12)*a, 0.);
}`;

export function makeFlame(shiny) {
  const u = { uF: { value: new THREE.Vector4(0, 1, 0, 1) }, uBend: { value: new THREE.Vector3() }, uFlash: { value: new THREE.Vector4(0, 0, 0, 0) } };
  const C = (r, g, b) => ({ value: new THREE.Color().setRGB(r, g, b) });
  const pal = shiny
    ? { uC0: C(1.25, 0.16, 0.01), uC1: C(1.7, 0.62, 0.02), uC2: C(2.3, 1.5, 0.15), uC3: C(3.0, 2.7, 1.2) }
    : { uC0: C(1.3, 0.11, 0.01), uC1: C(1.7, 0.5, 0.01), uC2: C(2.2, 1.35, 0.1), uC3: C(2.8, 2.4, 0.9) };
  const common = { transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true };
  const flame = new THREE.Mesh(getFlameGeo(), shader({ uniforms: { ...u, ...pal }, vertexShader: flameVS, fragmentShader: flameFS, ...common }));
  const embers = new THREE.Mesh(getEmberGeo(), shader({ uniforms: u, vertexShader: emberVS, fragmentShader: emberFS, ...common }));
  const glow = new THREE.Mesh(getGlowGeo(), shader({
    uniforms: u, vertexShader: glowVS, fragmentShader: glowFS, ...common,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
  }));
  const group = new THREE.Group();
  glow.renderOrder = 5; flame.renderOrder = 6; embers.renderOrder = 7;
  const parts = [glow, flame, embers];
  const mats = parts.map((m) => m.material);
  for (const m of parts) { m.frustumCulled = false; m.raycast = () => {}; group.add(m); }
  return { group, u, dispose() { for (const m of mats) m.dispose(); } };
}
