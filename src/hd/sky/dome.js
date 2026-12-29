import * as THREE from 'three';
import { rng } from '../../core.js';
import { U, QUALITY, shader } from '../shared.js';
import { ATMOS_GLSL } from './atmos.js';
import { cloudAtlas, COLS, ROWS, ASPECT } from './clouds.js';
import { blit, fsMat, isolated } from './util.js';

const CIRRUS_F = /* glsl */`
uniform sampler2D tN;
void main(){
  vec2 p = vUv;
  // long, gently curved fibres; integer frequencies keep the tile seamless
  float bend = sin(p.x*6.2832)*.04 + (texture2D(tN,p).g-.5)*.12;
  vec2 q = vec2(p.x, p.y+bend);
  float a = texture2D(tN, vec2(q.x, q.y*6.)).r;
  float b = texture2D(tN, vec2(q.x*2., q.y*12.)+.5).g;
  float c = texture2D(tN, vec2(q.x, q.y*5.)+.2).a;
  float mask = smoothstep(.5,.8,texture2D(tN, p*vec2(1.,2.)+vec2(.5,.2)).g);
  float v = a*.55+b*.3+c*.25;
  float streak = smoothstep(.5,1.,v)*mask;
  float veil = smoothstep(.45,.9,texture2D(tN, vec2(q.x,q.y*3.)+.7).r)*mask;
  gl_FragColor = vec4(streak, veil, 0., 1.);
}`;

const cache = new WeakMap();
export function skyBake(renderer) {
  let b = cache.get(renderer);
  if (b) return b;
  const clouds = cloudAtlas;
  const rt = new THREE.WebGLRenderTarget(512, 512, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping });
  isolated(renderer, () => { const m = fsMat(CIRRUS_F, { tN: U.uNoise }); blit(renderer, m, rt); m.dispose(); });
  b = { clouds, cirrus: rt.texture, layout: makeLayout() };
  cache.set(renderer, b);
  return b;
}

// Azimuth in degrees: 0 = north (-Z), 90 = east (+X). Sun sits near 120.
function makeLayout() {
  const R = rng(7), list = [];
  // [azimuth, elevation of base, angular height, shape, nearness 0 far .. 1 near]
  const hero = [
    [-14, 4.0, 30, 0, 0.9], [30, 3.0, 22, 1, 0.65], [70, 4.0, 28, 2, 0.85], [-58, 4.0, 29, 4, 0.9],
    [100, 5.0, 16, 5, 0.6], [150, 2.5, 28, 7, 0.9], [200, 2.0, 20, 3, 0.65], [240, 4.0, 28, 1, 0.85], [-96, 3.0, 20, 7, 0.65],
    [10, 1.0, 13, 3, 0.35], [-36, 1.0, 13, 5, 0.35], [50, 1.0, 12, 6, 0.3], [176, 0.5, 12, 5, 0.35], [262, 1.0, 12, 3, 0.35], [-78, 1.0, 12, 6, 0.3], [126, 1.0, 11, 3, 0.3], [220, 1.0, 11, 6, 0.3],
    // higher, smaller drifters
    [12, 30, 8, 6, 1], [-40, 38, 9, 3, 1], [88, 32, 8, 6, 1], [222, 30, 9, 6, 1], [-112, 36, 9, 3, 1], [176, 36, 8, 6, 1],
  ];
  for (const [az, el, h, s, k] of hero) list.push({ az, el, h, s, k, seed: R() });
  const extra = Math.round(16 * Math.min(1.2, QUALITY.k + 0.2));
  for (let i = 0; i < extra; i++) list.push({ az: (i / extra) * 360 + R() * 20, el: -1 + R() * 1.2, h: 5 + R() * 4, s: [3, 6, 5, 6][i % 4], k: 0.05 + R() * 0.1, seed: R() });
  list.sort((a, b) => a.k - b.k);
  return list;
}

const DOME_V = /* glsl */`
varying vec3 vD;
void main(){ vD = position; vec4 p = projectionMatrix*vec4(mat3(viewMatrix)*position,1.); gl_Position = p.xyww; }`;
const DOME_F = ATMOS_GLSL + /* glsl */`
uniform sampler2D tCirrus; varying vec3 vD;
void main(){
  vec3 d = normalize(vD);
  vec3 c = skyBase(d);
  float s = max(dot(d,uSunDir),0.);
  if (d.y > 0.) {
    vec2 p = d.xz/(d.y+.35);
    p = mat2(.8,.6,-.6,.8)*p;
    vec2 uv = p*vec2(.35,.6) + vec2(uTime*.0012, 0.);
    vec4 ci = texture2D(tCirrus, uv);
    float fade = smoothstep(.1,.4,d.y)*(1.-uMist);
    vec3 cc = mix(vec3(.95,1.,1.08), vec3(1.25,1.15,1.0), pow(s,4.))*uSkyLit;
    c = mix(c, cc, (ci.r*.28 + ci.g*.08)*fade*(1.+uSkyK.x*.8));
  }
  // soft sun disc
  float disc = smoothstep(.99955,.99975,s);
  c += uSunCol*disc*7.*(1.-uMist);
  c += uSunCol*pow(s,2000.)*.8;
  gl_FragColor = vec4(hdDim(c),1.);
}`;

const CLOUD_V = /* glsl */`
attribute vec4 aC; // azimuth, elevation, height, layer
attribute vec4 aS; // cell x, cell y, seed, flip
varying vec2 vUv; varying vec3 vD; varying vec3 vL; varying vec2 vK;
void main(){
  float k = aC.w;
  float az = aC.x + uTime*mix(.0006,.0022,k);
  float el = aC.y + position.y*aC.z;
  float an = az + position.x*aC.z*${ASPECT.toFixed(5)}/max(cos(aC.y+aC.z*.4),.5);
  vec3 d = vec3(sin(an)*cos(el), sin(el), -cos(an)*cos(el));
  vD = d;
  float ca = az, ce = aC.y+aC.z*.45;
  vec3 f = vec3(sin(ca)*cos(ce), sin(ce), -cos(ca)*cos(ce));
  vec3 r = vec3(cos(ca),0.,sin(ca)); vec3 u = cross(r,f);
  vL = vec3(dot(uSunDir,r)*aS.w, dot(uSunDir,u), -dot(uSunDir,f));
  vec2 uv = vec2(position.x*aS.w+.5, position.y);
  vUv = (aS.xy+uv)/vec2(${COLS}.,${ROWS}.);
  vK = vec2(k, position.y);
  vec4 p = projectionMatrix*vec4(mat3(viewMatrix)*d,1.); gl_Position = p.xyww;
}`;
const CLOUD_F = ATMOS_GLSL + /* glsl */`
uniform sampler2D tA; uniform sampler2D tB;
varying vec2 vUv; varying vec3 vD; varying vec3 vL; varying vec2 vK;
void main(){
  vec3 B = texture2D(tB,vUv).rgb;
  B.b = clamp((B.b-.02)/.98,0.,1.);
  if (B.b < .004) discard;
  vec3 A = texture2D(tA,vUv).rgb;
  vec3 d = normalize(vD); vec3 L = normalize(vL);
  float side = L.x < 0. ? A.r : A.g;
  // keep some side light even head-on so every cloud keeps a readable form
  float ws = abs(L.x)*1.2+.6, wt = max(L.y,0.)*.55, wf = max(L.z,0.)*.45, wb = max(-L.z,0.);
  float lit = (side*ws + A.b*wt + B.r*wf + (side*.55+A.b*.2)*wb)/(ws+wt+wf+wb);
  float amb = B.g;
  float s = max(dot(d,uSunDir),0.);
  // broad painterly masses with a soft terminator
  lit *= mix(.72,1.08,smoothstep(.15,.8,vK.y));
  float ramp = smoothstep(.24,.6,lit);
  ramp = mix(ramp, clamp(lit*1.25,0.,1.), .35);
  vec3 shade = mix(vec3(.26,.35,.62), vec3(.50,.62,.87), smoothstep(.05,.85,amb));
  vec3 sun = mix(vec3(1.05,1.0,1.0), vec3(1.42,1.30,1.14), smoothstep(.5,.95,lit));
  shade *= uSkyShade; sun *= uSkyLit;
  vec3 c = mix(shade, sun, ramp);
  float band = 1.-abs(ramp*2.-1.);
  c += vec3(.12,.035,-.01)*band*(1.+uSkyK.x);
  // silver lining from the thin fringe
  float soft = textureLod(tB, vUv, 4.).b;
  float rim = clamp((1.-soft)*1.6,0.,1.)*smoothstep(.2,.7,amb)*smoothstep(.3,.9,B.b);
  float back = wb*.8 + pow(s,5.)*1.6;
  c += vec3(1.,.94,.84)*uSkyLit*rim*(.1 + back*1.2)*(1.+uSkyK.x*.6);
  c += vec3(1.,.9,.75)*uSkyLit*pow(s,8.)*(.15+.35*(1.-soft));
  float haze = mix(.6,.06,smoothstep(0.,.85,vK.x));
  haze = max(haze, (1.-smoothstep(0.,.16,d.y))*.7);
  vec3 bg = skyBase(d);
  c = mix(c, bg, clamp(haze+uMist*.7,0.,1.));
  float a = B.b*smoothstep(-.01,.04,d.y)*mix(.85,1.,vK.x);
  gl_FragColor = vec4(hdDim(c), a);
}`;

export function makeDome(bake, atmos) {
  const dome = new THREE.Mesh(new THREE.SphereGeometry(100, 48, 24), shader({
    uniforms: { ...atmos, tCirrus: { value: bake.cirrus } }, vertexShader: DOME_V, fragmentShader: DOME_F,
    side: THREE.BackSide, depthWrite: false, depthFunc: THREE.LessEqualDepth,
  }));
  dome.name = 'sky'; dome.frustumCulled = false; dome.renderOrder = 900;

  if (!bake.clouds) return dome;
  const pos = [], C = [], S = [], idx = []; const NX = 8, NY = 4, D = Math.PI / 180;
  for (const c of bake.layout) {
    const o = pos.length / 3;
    for (let j = 0; j <= NY; j++) for (let i = 0; i <= NX; i++) {
      pos.push(i / NX - 0.5, j / NY, 0);
      C.push(c.az * D, (c.el - c.h * 0.12) * D, c.h * D, c.k);
      S.push(c.s % COLS, Math.floor(c.s / COLS), c.seed, c.seed > 0.5 ? -1 : 1);
    }
    for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) { const a = o + j * (NX + 1) + i, b = a + NX + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('aC', new THREE.Float32BufferAttribute(C, 4)); g.setAttribute('aS', new THREE.Float32BufferAttribute(S, 4));
  g.setIndex(idx);
  // Drawn in the opaque list right after the dome, so transparent effects still land on top.
  const clouds = new THREE.Mesh(g, shader({
    uniforms: { ...atmos, tA: { value: bake.clouds.a }, tB: { value: bake.clouds.b } }, vertexShader: CLOUD_V, fragmentShader: CLOUD_F,
    side: THREE.DoubleSide, depthWrite: false, depthFunc: THREE.LessEqualDepth,
    blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
  }));
  clouds.name = 'clouds'; clouds.frustumCulled = false; clouds.renderOrder = 901;
  dome.add(clouds);
  return dome;
}
