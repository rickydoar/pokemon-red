import * as THREE from 'three';
import { rng } from '../../../../core.js';
import { shader } from '../../../shared.js';
import { cloudAtlas, COLS, ROWS, ASPECT } from '../../../sky/clouds.js';
import { Q, gl } from './mat.js';

// A blazing sunset over the summit: a huge low sun framed by towering, fire-lit cumulus.
// The visible sun is art-directed apart from the key light, so fighters stay front lit.

const SKY = /* glsl */`
uniform vec3 uSun;
vec3 chSky(vec3 d){
  float h = max(d.y, 0.);
  float s = max(dot(d, uSun), 0.);
  float az = dot(normalize(d.xz+1e-5), normalize(uSun.xz))*.5+.5;
  float w = pow(az, 10.);
  vec3 low = mix(${gl(0xb04a78)}, ${gl(0xe8603c)}, w);
  vec3 mid = mix(${gl(0x5a3a98)}, ${gl(0xb83468)}, w);
  vec3 high = mix(${gl(0x2c2c88)}, ${gl(0x4a2c90)}, w), top = ${gl(0x10164e)};
  float hh = h*(1.3-.3*w);
  vec3 c = mix(low, mid, smoothstep(.0, .14, hh));
  c = mix(c, high, smoothstep(.08, .36, hh));
  c = mix(c, top, smoothstep(.3, .85, hh));
  c += vec3(1.,.4,.1)*(pow(s,8.)*.08 + pow(s,60.)*.22) + vec3(1.,.65,.3)*pow(s,260.)*.5;
  return mix(c, low*.8, smoothstep(0., -.1, d.y));
}
`;

const DOME_V = 'varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix*vec4(mat3(viewMatrix)*position,1.); gl_Position = p.xyww; }';
const DOME_F = SKY + /* glsl */`
uniform float uExcite; varying vec3 vD;
void main(){
  vec3 d = normalize(vD);
  vec3 c = chSky(d);
  float s = dot(d, uSun);
  // frame around the sun
  vec3 rt = normalize(cross(uSun, vec3(0.,1.,0.))), up = cross(rt, uSun);
  vec2 q = vec2(dot(d,rt), dot(d,up));
  float an = atan(q.y,q.x), front = step(0., s);
  if (d.y > 0.) {
    // streaks of high cirrus catching the last light
    vec2 p = d.xz/(d.y+.12);
    p = mat2(.8,.6,-.6,.8)*p;
    float n = texture2D(uNoise, p*vec2(.05,.22)+vec2(uTime*.002,0.)).r*.65 + texture2D(uNoise, p*vec2(.12,.5)).g*.35;
    float ci = smoothstep(.52,.78,n)*smoothstep(.06,.25,d.y)*(1.-smoothstep(.6,.95,d.y));
    vec3 cc = mix(${gl(0xd060a0)}, vec3(1.6,.75,.35), pow(max(s,0.),3.));
    c = mix(c, cc, ci*.6);
    // first stars
    vec2 g = d.xz/(d.y+.4)*90.; vec2 id = floor(g); float hs = hdHash(id);
    float st = step(.985,hs)*(1.-smoothstep(0.,.25,length(fract(g)-.5)))*smoothstep(.3,.7,d.y);
    c += vec3(1.2,1.2,1.5)*st*(.6+.4*sin(uTime*2.+hs*300.));
  }
  // crepuscular rays fanning out from the sun
  vec2 cq = vec2(cos(an), sin(an));
  float r1 = texture2D(uNoise, cq*.45+vec2(uTime*.004,0.)).r, r2 = texture2D(uNoise, cq*1.3+vec2(.4,-uTime*.006)).g;
  float rays = smoothstep(.5,.72,r1*.6+r2*.45);
  float ang = acos(clamp(s,-1.,1.));
  float fall = exp(-ang*2.6)*front*smoothstep(.04,.12,ang);
  c *= 1.-.28*(1.-rays)*fall;
  c += vec3(1.,.6,.28)*rays*fall*(.6+uExcite*.4);
  // the sun
  float disc = 1.-smoothstep(.05,.053,ang);
  vec3 sc = mix(vec3(3.4,2.5,1.2), vec3(2.8,1.2,.3), smoothstep(.01,.052,ang));
  c = mix(c, sc, disc);
  c += vec3(1.3,.55,.18)*exp(-max(ang-.05,0.)*40.)*.6;
  gl_FragColor = vec4(hdDim(c),1.);
}`;

const CLOUD_V = /* glsl */`
uniform vec3 uSun;
attribute vec4 aC; attribute vec4 aS;
varying vec2 vUv; varying vec3 vD; varying vec3 vL; varying vec2 vK;
void main(){
  float k = aC.w;
  float az = aC.x + sin(uTime*.01+aS.z*6.)*.01;
  float el = aC.y + position.y*aC.z;
  float an = az + position.x*aC.z*${ASPECT.toFixed(5)}/max(cos(aC.y+aC.z*.4),.5);
  vec3 d = vec3(sin(an)*cos(el), sin(el), -cos(an)*cos(el));
  vD = d;
  float ce = aC.y+aC.z*.45;
  vec3 f = vec3(sin(az)*cos(ce), sin(ce), -cos(az)*cos(ce));
  vec3 r = vec3(cos(az),0.,sin(az)); vec3 u = cross(r,f);
  vL = vec3(dot(uSun,r)*aS.w, dot(uSun,u), -dot(uSun,f));
  vUv = (aS.xy+vec2(position.x*aS.w+.5, position.y))/vec2(${COLS}.,${ROWS}.);
  vK = vec2(k, position.y);
  vec4 p = projectionMatrix*vec4(mat3(viewMatrix)*d,1.); gl_Position = p.xyww;
}`;
const CLOUD_F = SKY + /* glsl */`
uniform sampler2D tA; uniform sampler2D tB;
varying vec2 vUv; varying vec3 vD; varying vec3 vL; varying vec2 vK;
void main(){
  vec3 B = texture2D(tB,vUv).rgb;
  B.b = clamp((B.b-.02)/.98,0.,1.);
  if (B.b < .004) discard;
  vec3 A = texture2D(tA,vUv).rgb;
  vec3 d = normalize(vD); vec3 L = normalize(vL);
  float side = L.x < 0. ? A.r : A.g;
  float ws = abs(L.x)*1.3+.7, wf = max(L.z,0.)*.6, wb = max(-L.z,0.);
  // low sun: undersides glow
  float under = (1.-A.b)*.8 + side*.3;
  float lit = (side*ws + B.r*wf + (side*.6+under*.35)*wb)/(ws+wf+wb);
  float amb = B.g, s = max(dot(d,uSun),0.);
  float ramp = smoothstep(.22,.58,lit);
  ramp = mix(ramp, clamp(lit*1.25,0.,1.), .35);
  vec3 shade = mix(${gl(0x2c2a6e)}, ${gl(0x7a5aa8)}, smoothstep(.05,.85,amb));
  vec3 sun = mix(${gl(0xe8606a, 1.1)}, vec3(1.9,1.05,.45), smoothstep(.4,.9,lit)*(.4+.6*s));
  vec3 c = mix(shade, sun, ramp);
  c += vec3(.25,.04,.02)*(1.-abs(ramp*2.-1.));
  float soft = textureLod(tB, vUv, 4.).b;
  float rim = clamp((1.-soft)*1.7,0.,1.)*smoothstep(.3,.9,B.b);
  c += vec3(1.6,.85,.4)*rim*(.15 + wb*.5 + pow(s,4.)*2.2);
  c += vec3(1.,.5,.2)*pow(s,16.)*(.1+.5*(1.-soft));
  float haze = mix(.55,.05,smoothstep(0.,.85,vK.x));
  haze = max(haze, (1.-smoothstep(-.02,.1,d.y))*.6);
  c = mix(c, chSky(d), clamp(haze,0.,1.));
  gl_FragColor = vec4(hdDim(c), B.b*smoothstep(-.03,.03,d.y));
}`;

/** sun: direction of the visible sun. */
export function sunsetSky(sun, excite) {
  const U2 = { uSun: { value: sun.clone().normalize() }, uExcite: excite };
  const dome = new THREE.Mesh(new THREE.SphereGeometry(100, 48, 24), shader({ uniforms: U2, vertexShader: DOME_V, fragmentShader: DOME_F, side: THREE.BackSide, depthWrite: false, depthFunc: THREE.LessEqualDepth }));
  dome.name = 'sky'; dome.frustumCulled = false; dome.renderOrder = 900;
  if (!cloudAtlas) return dome;
  const R = rng(77), list = [], D = Math.PI / 180, az0 = Math.atan2(sun.x, -sun.z) / D;
  // [offset from the sun, base elevation, height, shape, nearness]
  const hero = [[-30, 0, 34, 0, 0.95], [32, -1, 38, 2, 0.95], [-70, 2, 30, 4, 0.8], [74, 2, 32, 7, 0.8], [112, 1, 34, 1, 0.85], [-108, 1, 30, 1, 0.8],
    [150, 0, 38, 0, 0.9], [-146, 1, 30, 4, 0.85], [180, 2, 24, 7, 0.7],
    [-15, -3, 11, 3, 0.5], [16, -3, 10, 5, 0.5], [-52, 0, 16, 5, 0.45], [54, 0, 15, 3, 0.45], [92, 0, 14, 6, 0.4], [-90, 0, 14, 6, 0.4], [130, 0, 14, 3, 0.4], [-128, 0, 14, 5, 0.4], [165, 0, 12, 6, 0.35],
    [0, 30, 9, 6, 0.9], [-22, 42, 8, 3, 0.9], [60, 40, 9, 6, 0.9], [140, 38, 9, 3, 0.9], [-100, 40, 8, 6, 0.9]];
  for (const [o, el, h, s, k] of hero) list.push({ az: az0 + o, el, h, s, k, seed: R(), flip: o < 0 ? 1 : -1 });
  const extra = Math.round(14 * Math.min(1.2, Q + 0.2));
  for (let i = 0; i < extra; i++) list.push({ az: az0 + (i / extra) * 360 + R() * 15, el: -1.5 + R(), h: 5 + R() * 4, s: [3, 6, 5][i % 3], k: 0.1, seed: R(), flip: R() > 0.5 ? 1 : -1 });
  list.sort((a, b) => a.k - b.k);
  const pos = [], C = [], S = [], idx = [], NX = 8, NY = 4;
  for (const c of list) {
    const o = pos.length / 3;
    for (let j = 0; j <= NY; j++) for (let i = 0; i <= NX; i++) { pos.push(i / NX - 0.5, j / NY, 0); C.push(c.az * D, (c.el - c.h * 0.12) * D, c.h * D, c.k); S.push(c.s % COLS, Math.floor(c.s / COLS), c.seed, c.flip); }
    for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) { const a = o + j * (NX + 1) + i, b = a + NX + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aC', new THREE.Float32BufferAttribute(C, 4)); g.setAttribute('aS', new THREE.Float32BufferAttribute(S, 4)); g.setIndex(idx);
  const clouds = new THREE.Mesh(g, shader({
    uniforms: { ...U2, tA: { value: cloudAtlas.a }, tB: { value: cloudAtlas.b } }, vertexShader: CLOUD_V, fragmentShader: CLOUD_F,
    side: THREE.DoubleSide, depthWrite: false, depthFunc: THREE.LessEqualDepth,
    blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
  }));
  clouds.name = 'clouds'; clouds.frustumCulled = false; clouds.renderOrder = 901;
  dome.add(clouds);
  return dome;
}

/** Layered alpine ranges around the plateau, painted in the sunset's colours. */
export function ranges(sun, gapAz) {
  const pos = [], a = [], idx = [], N = 160;
  const layers = [[1400, 240, 0.72, 0.13], [1100, 170, 0.5, 0.47], [850, 100, 0.3, 0.81]];
  layers.forEach(([r, h, haze, seed], li) => {
    const o = pos.length / 3;
    for (let i = 0; i <= N; i++) {
      const t = (i / N) * Math.PI * 2, x = Math.sin(t) * r, z = Math.cos(t) * r;
      const da = Math.abs(Math.atan2(Math.sin(t - gapAz), Math.cos(t - gapAz)));
      const dip = 0.35 + 0.65 * Math.min(1, Math.max(0, (da - 0.08) / 0.45));
      for (const v of [-1, 1.1]) { pos.push(x, v * h * (v > 0 ? 1 : 3) - 20, z); a.push(i / N, v > 0 ? 1.1 : -3, haze, seed + li, dip); }
      if (i) { const b = o + (i - 1) * 2; idx.push(b, b + 2, b + 1, b + 1, b + 2, b + 3); }
    }
  });
  const g = new THREE.BufferGeometry();
  const A4 = [], dip = []; for (let i = 0; i < a.length; i += 5) { A4.push(a[i], a[i + 1], a[i + 2], a[i + 3]); dip.push(a[i + 4]); }
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aL', new THREE.Float32BufferAttribute(A4, 4)); g.setAttribute('aDip', new THREE.Float32BufferAttribute(dip, 1)); g.setIndex(idx);
  const m = new THREE.Mesh(g, shader({
    side: THREE.DoubleSide, uniforms: { uSun: { value: sun.clone().normalize() } },
    vertexShader: 'attribute vec4 aL; attribute float aDip; varying vec4 vL; varying float vDip; varying vec3 vW; void main(){ vL=aL; vDip=aDip; vW=position; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }',
    fragmentShader: SKY + /* glsl */`
      varying vec4 vL; varying float vDip; varying vec3 vW;
      float ridge(float x, float s){
        float n1 = textureLod(uNoise, vec2(x*3., s), 0.).r, n2 = textureLod(uNoise, vec2(x*9., s+.3), 0.).g, n3 = textureLod(uNoise, vec2(x*23., s+.6), 0.).a;
        float pk = 1.-abs(n1*2.-1.);
        return .25 + pk*.6 + (n2-.5)*.35 + (n3-.5)*.12;
      }
      void main(){
        float x = vL.x, y = vL.y, s = vL.w;
        float H = ridge(x, s)*vDip;
        if (y > H) discard;
        vec3 d = normalize(vW-cameraPosition);
        // facets run down from each peak
        float e = .003, xw = x + (H-y)*.03*(textureLod(uNoise, vec2(x*7., y*.2+s),0.).r-.5);
        float sl = ridge(xw+e,s)-ridge(xw-e,s);
        vec3 rt = normalize(cross(d, vec3(0.,1.,0.)));
        float face = smoothstep(-.01,.01, sl*dot(rt,uSun)*1.5 + (textureLod(uNoise, vec2(x*40., y*.8),0.).g-.5)*.03);
        vec3 rock = mix(${gl(0x2a2860)}, ${gl(0x8a4a78)}, face);
        float snow = smoothstep(.5,.56, y + (textureLod(uNoise, vec2(x*30., y),0.).r-.5)*.3);
        rock = mix(rock, mix(${gl(0x6a68b8)}, vec3(1.3,.75,.6), face), snow*.85);
        vec3 air = chSky(normalize(vec3(d.x, .03, d.z)));
        float hz = clamp(vL.z + (1.-smoothstep(-.3,.5,y))*.5, 0., .95);
        gl_FragColor = vec4(hdDim(mix(rock, air, hz)),1.);
      }`,
  }));
  m.name = 'ranges'; m.frustumCulled = false; m.userData.noReflect = true;
  return m;
}
