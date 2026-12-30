import * as THREE from 'three';
import { toon, shader, U, GLSL, QUALITY, LOOK } from '../shared.js';
import { getAtlas } from './atlas.js';
import { getAtlas2 } from './atlas2.js';

// Palettes: [deep, shade, mid, light]. Index 0 = custom vertex color.
const PALETTES = [
  [0, 0, 0, 0],
  [0x1d5a55, 0x2f7a48, 0x5c9a36, 0xa9c94a], // 1 broadleaf
  [0x1f5c5c, 0x2c7a52, 0x4f9440, 0x93c552], // 2 cooler broadleaf
  [0x2a5e48, 0x457f3c, 0x7aa636, 0xc2cf52], // 3 warm broadleaf
  [0xa86aa8, 0xe58cb6, 0xf8b4cc, 0xffe6ec], // 4 blossom
  [0x13424c, 0x1b5a4e, 0x32784a, 0x78aa58], // 5 pine
  [0x1a5650, 0x2c7a44, 0x62a036, 0xb4d04e], // 6 great
  [0x1c5a50, 0x2e7c46, 0x5a9c3a, 0xa4cc50], // 7 bush
  [0x1a5a48, 0x2f8046, 0x5aa444, 0xa8d45a], // 8 fern
  [0x6e2a3a, 0xb04428, 0xe8782a, 0xffb444], // 9 autumn orange
  [0x7a3a30, 0xb86024, 0xe8962a, 0xffc850], // 10 autumn amber
  [0x64223e, 0xa0342c, 0xd85a28, 0xf8943c], // 11 autumn russet
  [0x561c40, 0x92243a, 0xcc342c, 0xf8643e], // 12 maple red
  [0x60203e, 0xa02c34, 0xdc4a2a, 0xff8044], // 13 maple vermilion
  [0x8a5a2c, 0xc48a20, 0xeeb424, 0xffdc58], // 14 ginkgo gold
  [0x123e4a, 0x1d5e4c, 0x3a8044, 0x86b04e], // 15 ancient forest
  [0x16464e, 0x24684a, 0x4a8c40, 0x9cc050], // 16 canopy forest
  [0x2a6650, 0x4c8c44, 0x86b448, 0xc8dc6a], // 17 willow
  [0x2c6a50, 0x5a9440, 0x96bc44, 0xd4e070], // 18 birch
  [0x2a5c4c, 0x4c8450, 0x7aa45c, 0xb0c878], // 19 hanging moss
  [0x1a5650, 0x2c8048, 0x58a03a, 0xa4c850], // 20 palm
  [0x3a5a3c, 0x667a34, 0x9a9a38, 0xd0c45a], // 21 acacia
  [0x5a5a38, 0x8a7a36, 0xb8a040, 0xe0cc6a], // 22 dry scrub
  [0x34325e, 0x524e86, 0x7a70a8, 0xb0a0cc], // 23 dusk violet
  [0x1c3a50, 0x2a5660, 0x427a72, 0x7aa898], // 24 dusk teal
  [0x5a3a34, 0x8a4a30, 0xb86a34, 0xe0a048], // 25 ember bloom
];
// Per-palette extras for the newer species: [accent color (texture B), warmth 0..1, shadow lift].
const EXTRA = {
  9: [0xf0a82c, 1, 1.15], 10: [0xd85a28, 1, 1.15], 11: [0xee902c, 1, 1.2], 12: [0xe8642c, 1, 1.25], 13: [0xc02a3c, 1, 1.2],
  14: [0xe8901e, 1, 1.1], 15: [0x6a9a40, 0, 1.1], 16: [0x8aae44, 0, 1.08], 17: [0xb4c85a, 0, 1.05], 18: [0xc8c84a, 0, 1.05], 19: [0x9ab070, 0, 1.15],
  20: [0xa8c848, 0, 1.1], 21: [0xc8b048, 0.3, 1.12], 22: [0x9aa040, 0.4, 1.12], 23: [0x9a80d0, 0.3, 1.25], 24: [0x6a90b0, 0, 1.2], 25: [0xffc040, 1, 1.2],
};
const acc = PALETTES.map((_, i) => { const e = EXTRA[i]; if (!e) return new THREE.Vector4(0, 0, 0, 0); const c = new THREE.Color(e[0]); return new THREE.Vector4(c.r, c.g, c.b, e[1]); });
const lift = PALETTES.map((_, i) => (EXTRA[i] ? EXTRA[i][2] : 1));
const pal = []; for (const p of PALETTES) for (const h of p) pal.push(new THREE.Color(h));

const CUT = /* glsl */`
// 1 = fully visible
float natCutR(vec3 w, float rs){
  if (uCut.w <= 0. || dot(uCut.xyz,uCut.xyz) == 0.) return 1.; // all-zero target = untouched default uniform
  vec3 ax = uCut.xyz-cameraPosition; float L = length(ax); if (L < .01) return 1.; ax /= L;
  vec3 r = w-cameraPosition; float t = dot(r,ax);
  float d = length(r-ax*t);
  float rad = mix(2.4, 1.6, clamp(t/L,0.,1.))*rs;
  float k = smoothstep(rad*.7, rad*1.9, d);
  k = mix(k, 1., smoothstep(L-1.6, L-.2, t));
  k = min(k, smoothstep(.8*rs, 2.6*rs, length(r)));
  return mix(1., k, clamp(uCut.w,0.,1.));
}
float natCut(vec3 w){ return natCutR(w, 1.); }
`;

// How far the live environment is from the default daylight. Zero under the default, so the original look is untouched.
const REF = new THREE.Color(LOOK.sunColor).multiplyScalar(LOOK.sunPower / Math.PI);
const ENV = /* glsl */`
float natLum(vec3 c){ return dot(c, vec3(.2126,.7152,.0722)); }
float natEnvDev(){
  vec3 d = abs(uSunCol-vec3(${REF.r.toFixed(4)},${REF.g.toFixed(4)},${REF.b.toFixed(4)})) + abs(uAmbSky-vec3(.4,.47,.64)) + abs(uAmbGround-vec3(.34,.33,.32));
  return smoothstep(.01,.3, d.x+d.y+d.z);
}
// Keeps shaded foliage readable in very dim scenes and stops extreme ambient tints from muddying it.
vec3 natAmb(vec3 amb, float dev){
  if (dev <= 0.) return amb;
  float l = natLum(amb);
  vec3 a = mix(amb, vec3(l), .18*dev);
  float floorL = .16*dev;
  a += (a/max(l,.02)*.6+.4)*max(floorL-l,0.)*.8*dev;
  return a;
}
`;

// Distance fade for the large-world path: negative aI.z is the far limit.
const FADE = /* glsl */`
uniform float uNatDist; // live multiplier on draw distance
float natFade(vec3 o){
  if (aI.z > 0.) { float f = aI.z*uNatDist; return 1.-smoothstep(f*.75, f*.97, distance(o, uNatCam)); }
  if (aI.z < 0.) { float f = -aI.z*uNatDist; return 1.-smoothstep(f*.86, f*.98, distance(o, uNatCam)); }
  return 1.;
}
`;

const COMMON = /* glsl */`
attribute vec4 aI; // x: seed, y: moss, z: shrink-out distance (0 = never), w: shadow offset
uniform vec3 uNatCam;
uniform vec4 uNat; // x: wind scale, y: flutter, z: push response
${FADE}
vec3 natWind(vec3 w, vec3 o, float sw, float ph, float flut){
  float g = hdGust(o.xz + (w.xz-o.xz)*.5);
  vec2 d = uWind.xy; float ws = min(uWind.z, 1.5);
  float t = uTime + aI.x*20.;
  float osc = sin(t*1.3 + o.x*.3)*.5 + sin(t*2.1 + o.z*.2)*.25;
  vec2 off = d*(.25*ws + g*1.1 + osc*(.25*ws+.5*g));
  off += vec2(-d.y,d.x)*sin(t*.9+o.x)*.2*ws;
  vec3 r = vec3(off.x, -g*.15, off.y)*sw;
  float f = ph*6.283;
  float amp = flut*(.35*ws + g);
  r += vec3(sin(t*3.1+f*3.+w.x), sin(t*3.7+f*5.+w.z)*.7, cos(t*2.9+f*7.+w.y))*amp*min(sw*1.5,1.);
  return r*uNat.x;
}
vec3 natPush(vec3 w, float sw){
  vec3 r = vec3(0.);
  if (uNat.z <= 0.) return r;
  for (int i=0;i<4;i++){ vec4 p = uPushers[i]; if (p.w<=0.) continue; vec2 d = w.xz-p.xz; float l = length(d); float k = 1.-smoothstep(p.w*.3, p.w+.3, l); k *= step(abs(w.y-p.y), 2.5); r.xz += d/max(l,1e-3)*k; r.y -= k*.5; }
  if (uWave.w>0.){ vec2 d = w.xz-uWave.xz; float l = length(d); float k = 1.-smoothstep(0., 2.5, abs(l-uWave.w)); r.xz += d/max(l,1e-3)*k*1.5; r.y -= k*.6; }
  return r*sw*uNat.z;
}
`;

// Expands cards and applies wind. Produces natW (world pos) and natOff.
const LEAF_V = /* glsl */`
attribute vec4 aQ; attribute vec4 aD; attribute vec4 aC;
${COMMON}
vec3 natLeaf(out vec3 off, out vec3 w0){
  mat4 M = modelMatrix*instanceMatrix;
  w0 = (M*vec4(position,1.)).xyz;
  float sc = length(M[0].xyz);
  if (aI.z != 0.) { float f = natFade(M[3].xyz); w0 = M[3].xyz + (w0-M[3].xyz)*f; sc *= f; }
  vec3 R = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
  vec3 Up = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
  float fl = sin(uTime*2.3 + aQ.z*40. + aI.x*9.)*.06*uNat.y;
  vec2 q = mat2(cos(fl), sin(fl), -sin(fl), cos(fl))*aQ.xy;
  off = (R*q.x + Up*q.y)*sc;
  float sw = aQ.w*sc;
  return w0 + off + natWind(w0, M[3].xyz, sw, aQ.z, uNat.y*.05) + natPush(w0, sw);
}
`;

// Distant trees: each vertex is fetched from the row of uFar named by aI.w (see ./far.js).
const FAR_V = /* glsl */`
attribute vec4 aI; uniform vec3 uNatCam; uniform highp sampler2D uFar;
${FADE}
vec4 farQ, farD, farC; vec3 farN; vec2 farUv;
vec3 natLeaf(out vec3 off, out vec3 w0){
  int i = int(position.x+.5)*4, row = int(aI.w+.5);
  vec4 t0 = texelFetch(uFar, ivec2(i,row), 0), t1 = texelFetch(uFar, ivec2(i+1,row), 0), t2 = texelFetch(uFar, ivec2(i+2,row), 0), t3 = texelFetch(uFar, ivec2(i+3,row), 0);
  mat4 M = modelMatrix*instanceMatrix;
  float f = natFade(M[3].xyz), sc = length(M[0].xyz)*f;
  w0 = M[3].xyz + mat3(M)*t0.xyz*f;
  vec3 R = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
  vec3 Up = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
  off = (R*t2.z + Up*t2.w)*sc;
  farQ = vec4(t2.zw, 0., 0.); farD = vec4(t1.w, t3.w, t0.w, .6); farC = vec4(t3.rgb, t0.w < .5 ? 0. : 1.); farN = t1.xyz;
  farUv = t2.xy;
  return w0 + off;
}
#define aQ farQ
#define aD farD
#define aC farC
`;

// Lifts bark and stone out of near-black in very dim environments.
const FILL = `{ float dv = natEnvDev(); if (dv > 0.) { vec3 a0 = hdAmbient(N); outgoingLight += diffuseColor.rgb*max(natAmb(a0,dv)-a0, vec3(0.))*1.2; } }`;

let mats, leafMaker, depthMaker;
export const natCam = { value: new THREE.Vector3() };
export const natDist = { value: 1 };
export function getMaterials() {
  if (mats) return mats;
  const map = getAtlas();
  const a2c = QUALITY.k >= 1; // matches the multisampled quality tiers

  const leafMat = (key, { wind = 1, flut = 1, push = 0, cut = 1, shadowK = 0.55, atlas = map, far = null } = {}) => {
    const m = toon({
      map: atlas, side: THREE.DoubleSide, alphaTest: 0.5, alphaToCoverage: a2c, keepNormal: true, key: 'natleaf' + key,
      uniforms: { uNatCam: natCam, uNatDist: natDist, uNat: { value: new THREE.Vector4(wind, flut, push, 0) }, uPal: { value: pal }, uAcc: { value: acc }, uLift: { value: lift }, uLeaf: { value: new THREE.Vector4(cut, shadowK, 0, 0) }, ...(far ? { uFar: { value: far } } : {}) },
      vhead: (far ? FAR_V : LEAF_V) + CUT + `uniform vec4 uLeaf; varying vec4 vD; varying vec4 vC; varying vec3 vN; varying vec3 vT; varying float vF;`,
      vert: `
        vec3 nOff, nW0; vec3 nW = natLeaf(nOff, nW0);${far ? ' vMapUv = farUv;' : ''}
        vF = 1.;
        if (uLeaf.x > .5 && uCut.w > 0. && dot(aQ.xy,aQ.xy) == 0.) vF = -1.;
        else if (uLeaf.x > .5 && uCut.w > 0.) {
          // each cluster shrinks away on its own schedule
          float ck = natCutR(nW0, aI.y);
          if (ck < 1.) { float e = clamp((ck - aQ.z*.45)/.55, 0., 1.); e = e*e*(3.-2.*e); nW -= nOff*(1.-e); vF = e; }
        }
        mat3 nM = mat3(modelMatrix*instanceMatrix);
        vec3 wn = normalize(nM*${far ? 'farN' : 'normal'});
        float ol = length(nOff);
        vN = normalize(wn + nOff/max(ol,1e-4)*aD.w*step(1e-5,ol));
        vD = aD; vC = aC; vT = instanceColor;
        vec4 natWorld = vec4(nW,1.);
      `,
      fhead: CUT + ENV + `uniform vec3 uPal[${pal.length}]; uniform vec4 uAcc[${acc.length}]; uniform float uLift[${lift.length}]; uniform vec4 uLeaf; varying vec4 vD; varying vec4 vC; varying vec3 vN; varying vec3 vT; varying float vF;`,
      frag: `
        vec4 tx = diffuseColor;
        if (vF < -.5) { float ck = natCut(vHdW); if (ck < .999 && hdIGN(gl_FragCoord.xy) >= ck) discard; }
        else if (vF < .999) {
          if (vF <= .02) discard;
          tx.a *= mix(.6, 1., vF);
          if (vF < .35 && hdIGN(gl_FragCoord.xy) > vF/.35) discard;
        }
        diffuseColor.a = tx.a;
        vec3 N = normalize(vN);
        vec3 Vd = normalize(cameraPosition - vHdW);
        float nl = dot(N, uSunDir);
        int pi = int(vD.z+.5)*4;
        float leafv = (tx.r-.55);
        float g = clamp(nl*.5+.5 + vD.y + leafv*.45 + (tx.g-.5)*.06, 0., 1.2);
        g *= mix(.45, 1., vD.x);
        vec3 c0,c1,c2,c3;
        if (pi==0) { c2 = vC.rgb; c0 = c2*vec3(.55,.62,.85); c1 = c2*vec3(.8,.82,.95); c3 = c2*vec3(1.12,1.08,1.); }
        else { c0=uPal[pi]; c1=uPal[pi+1]; c2=uPal[pi+2]; c3=uPal[pi+3]; }
        vec3 alb = mix(c0,c1,smoothstep(.12,.42,g));
        alb = mix(alb,c2,smoothstep(.36,.66,g));
        alb = mix(alb,c3,smoothstep(.66,1.08,g));
        if (pi==16) alb = mix(alb, vec3(.8,.2,.38), tx.b*.35);
        vec4 acc = uAcc[pi/4];
        if (pi > 32) {
          alb = mix(alb, acc.rgb*mix(.45,1.05,smoothstep(.2,.9,g)), tx.b*.55);
          alb *= 1. + (tx.g-.5)*mix(vec3(.10,.08,.12), vec3(.06,.22,.1), acc.a);
        }
        alb *= vT;
        diffuseColor.rgb = alb;
      `,
      fnorm: `normal = normalize((viewMatrix*vec4(N,0.)).xyz);`,
      outc: `
      #if NUM_SUN_LIGHTS > 0
      {
        float sh = mix(1., hdShadow, uLeaf.y);
        float lit = smoothstep(.34,.74,g);
        float litS = lit*sh;
        float dev = natEnvDev();
        vec3 amb = natAmb(hdAmbient(N), dev);
        vec3 shadeC = mix(c0,c1,smoothstep(.05,.6,g + leafv*.2))*vT;
        if (pi==16) { shadeC = mix(shadeC, vec3(.7,.18,.35), tx.b*.3)*1.35; }
        vec3 cool = vec3(1.0,1.15,1.3);
        if (pi > 32) { shadeC = mix(shadeC, acc.rgb*.6, tx.b*.4)*uLift[pi/4]; cool = mix(cool, vec3(1.3,1.02,1.0), acc.a); }
        if (dev > 0.) {
          // under a low or weak sun the lit share of the crown widens a little, and the fixed cool tint relaxes
          cool = mix(cool, vec3(1.08,1.12,1.18), dev*.6*(1.-acc.a));
          float low = (1.-smoothstep(.15,.5,uSunDir.y))*dev;
          litS = max(litS, smoothstep(.26,.7,g)*sh*low);
        }
        vec3 shadowCol = shadeC*amb*cool*mix(.75,1.1,vD.x);
        vec3 litCol = alb*(amb*.55 + uSunCol*1.05);
        vec3 col = mix(shadowCol, litCol, litS);
        // soft wrap so the terminator stays painterly
        col += alb*uSunCol*.10*smoothstep(.2,.6,g)*sh;
        // backlit translucency
        float back = max(dot(Vd,-uSunDir),0.);
        float edgeT = 1.-abs(dot(N,Vd));
        float thin = pi==0 ? .8 : (.12 + 1.1*edgeT*edgeT + .25*smoothstep(-.1,.2,leafv))*vD.x*vD.x;
        float tr = (pow(back,4.)*1.3 + pow(back,1.5)*.3)*thin*vC.a*mix(.5,1.,hdShadow);
        vec3 trc = pi==0 ? alb : mix(c2,c3,.7)*vec3(1.15,1.1,.8);
        if (pi==16) trc = c2*vec3(1.1,.85,.9);
        if (pi > 32) trc = mix(trc, mix(c2,c3,.5)*vec3(1.1,.95,.8)*vT, acc.a);
        col += trc*uSunCol*tr*.9;
        // gentle rim on the lit silhouette
        float fr = 1.-max(dot(N,Vd),0.);
        col += alb*uSunCol*smoothstep(.6,1.,fr)*smoothstep(-.1,.6,nl)*.18*sh;
        if (dev > 0. || pi > 32) {
          // soft shoulder keeps saturated leaves under strong colored light out of the bloom range
          float pk = max(col.r, max(col.g, col.b));
          if (pk > 1.1) col *= mix(1., (1.1 + (pk-1.1)/(1.+(pk-1.1)*1.2))/pk, pi > 32 ? 1. : dev);
        }
        outgoingLight = col + reflectedLight.directDiffuse - natSunDirect;
      }
      #endif
      `,
    });
    m.shadowSide = THREE.DoubleSide;
    const prev = m.onBeforeCompile;
    m.onBeforeCompile = (s, r) => {
      prev(s, r);
      s.vertexShader = s.vertexShader
        .replace('#include <project_vertex>', 'vec4 mvPosition = viewMatrix*natWorld; gl_Position = projectionMatrix*mvPosition;')
        .replace(/\{ vec4 hw = vec4\(transformed,1\.\);[\s\S]*?vHdW = \(modelMatrix\*hw\)\.xyz; \}/, 'vHdW = natWorld.xyz;')
        .replace('#include <worldpos_vertex>', `#if defined( USE_ENVMAP ) || defined( USE_SHADOWMAP ) || defined ( USE_TRANSMISSION ) || NUM_SPOT_LIGHT_COORDS > 0\nvec4 worldPosition = vec4(nW0 + (wn*.6 + uSunDir*.8)*${far ? '2.' : 'aI.w'}, 1.);\n#endif`);
      s.fragmentShader = s.fragmentShader
        .replace('float hdShadow = 1.;', 'float hdShadow = 1.; vec3 natSunDirect = vec3(0.);')
        .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>');
      s.fragmentShader = s.fragmentShader.replace('hdKey = 1.; hdShadow = 1.;', 'hdKey = 1.; hdShadow = 1.; natSunDirect = -reflectedLight.directDiffuse;').replace(/(getSunLightInfo[\s\S]*?reflectedLight \);)/, '$1\nnatSunDirect += reflectedLight.directDiffuse;');
    };
    return m;
  };

  const leafDepth = (key, { wind = 1, flut = 1, push = 0 } = {}) => {
    const m = new THREE.MeshDepthMaterial();
    const u = { uNatCam: natCam, uNatDist: natDist, uNat: { value: new THREE.Vector4(wind, flut, push, 0) } };
    m.customProgramCacheKey = () => 'natleafd';
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, U, u);
      s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${GLSL}\n${LEAF_V}`)
        .replace('#include <project_vertex>', 'vec3 nOff, nW0; vec4 mvPosition = viewMatrix*vec4(natLeaf(nOff,nW0),1.); gl_Position = projectionMatrix*mvPosition;');
    };
    return m;
  };

  const SOLID_V = `attribute vec4 aW;\n${COMMON}`;
  const bark = toon({
    vertexColors: true, key: 'natbark', ramp: 0.0, soft: 0.25, rim: 0.12, shade: 0xdcd8f4, amb: 1.25,
    uniforms: { uNatCam: natCam, uNatDist: natDist, uNat: { value: new THREE.Vector4(1, 0, 0, 0) } },
    vhead: SOLID_V + 'varying vec4 vW; varying vec2 vUv2; varying vec3 vN;',
    vert: `mat4 M = modelMatrix*instanceMatrix; vec3 w0=(M*vec4(position,1.)).xyz; float sc=length(M[0].xyz); if (aI.z != 0.) { float f = natFade(M[3].xyz); w0 = M[3].xyz + (w0-M[3].xyz)*f; sc *= f; }
      vec4 natWorld = vec4(w0 + natWind(w0, M[3].xyz, aW.x*sc, 0., 0.),1.); vW=aW; vUv2=uv; vN=normalize(mat3(M)*normal);`,
    fhead: CUT + ENV + 'varying vec4 vW; varying vec2 vUv2; varying vec3 vN;',
    frag: `
      float cutK = natCutR(vHdW, .8);
      if (cutK < .999 && hdIGN(gl_FragCoord.xy) >= cutK) discard;
      vec2 bu = vUv2;
      float n1 = texture2D(uNoise, vec2(bu.x*.9, bu.y*.22)).r;
      float n2 = texture2D(uNoise, vec2(bu.x*1.7+.3, bu.y*.35)).a;
      float grain = n1*.7+n2*.3;
      float groove = smoothstep(.36,.46,grain);
      vec3 bc = diffuseColor.rgb*mix(.72,1.08,groove)*(.92+.2*n2);
      bc *= mix(vec3(.8,.85,1.05), vec3(1.), groove);
      vec3 N = normalize(vN);
      float mn = texture2D(uNoise, vHdW.xz*.35+vHdW.y*.2).r;
      float moss = smoothstep(.55,.65, vW.z*(.35+max(N.y,0.)*1.3) + (mn-.5)*.7);
      vec3 mc = mix(vec3(.10,.24,.05), vec3(.26,.42,.07), smoothstep(.3,.8,n2*.5+N.y*.5+.2));
      diffuseColor.rgb = mix(bc, mc, moss)*mix(.45,1.,vW.y);
    `,
    outc: `outgoingLight *= mix(.75,1.,vW.y);` + FILL,
  });
  patchSolid(bark);

  const barkDepth = new THREE.MeshDepthMaterial();
  barkDepth.customProgramCacheKey = () => 'natbarkd';
  barkDepth.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U, { uNatCam: natCam, uNatDist: natDist, uNat: { value: new THREE.Vector4(1, 0, 0, 0) } });
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${GLSL}\n${SOLID_V}`)
      .replace('#include <project_vertex>', 'mat4 M = modelMatrix*instanceMatrix; vec3 w0=(M*vec4(position,1.)).xyz; float sc=length(M[0].xyz); if (aI.z != 0.) { float f = natFade(M[3].xyz); w0 = M[3].xyz + (w0-M[3].xyz)*f; sc *= f; } vec4 mvPosition = viewMatrix*vec4(w0 + natWind(w0, M[3].xyz, aW.x*sc, 0., 0.),1.); gl_Position = projectionMatrix*mvPosition;');
  };

  const rockMat = (fade) => toon({
    vertexColors: true, key: fade ? 'natrockf' : 'natrock', ramp: 0.05, soft: 0.14, rim: 0.08, shade: 0xd4e0f4, amb: 1.2,
    uniforms: fade ? { uNatCam: natCam, uNatDist: natDist } : {},
    vhead: 'attribute vec4 aW; attribute vec4 aI; varying vec4 vW; varying vec3 vN; varying vec3 vQ;' + (fade ? 'uniform vec3 uNatCam;' + FADE : ''),
    vert: 'vW=aW; vN=normalize(mat3(modelMatrix*instanceMatrix)*normal); vW.z*=aI.y; vQ = (modelMatrix*instanceMatrix*vec4(position,1.)).xyz;' + (fade ? 'transformed *= natFade((modelMatrix*instanceMatrix)[3].xyz);' : ''),
    fhead: ENV + 'varying vec4 vW; varying vec3 vN; varying vec3 vQ;',
    frag: `
      vec3 N = normalize(vN);
      vec3 q = vQ;
      vec3 bw = abs(N)+1e-3; bw *= bw; bw /= (bw.x+bw.y+bw.z);
      vec4 t1 = texture2D(uNoise, q.zy*.3)*bw.x + texture2D(uNoise, q.xz*.3)*bw.y + texture2D(uNoise, q.xy*.3)*bw.z;
      vec4 t2 = texture2D(uNoise, q.xz*.9+q.y*.31);
      vec3 rc = diffuseColor.rgb*(.9+.2*t1.r);
      rc *= mix(vec3(.92,.94,1.04), vec3(1.05,1.02,.97), smoothstep(-.3,.8,N.y));
      rc *= 1.+vW.x*.16;
      float strata = smoothstep(.4,.6,texture2D(uNoise, vec2(q.x*.05+q.z*.05, q.y*.8+t1.r*.1)).g); rc *= .96+.07*strata;
      float mv = (vW.w - .62)*2. + (vW.z-.42)*1.6 + (t1.g-.5)*1.1 + (t2.a-.5)*.35;
      float moss = smoothstep(.0,.08,mv)*step(.01,vW.z);
      vec3 mc = mix(vec3(.12,.27,.045), vec3(.30,.46,.07), smoothstep(.3,.8,t1.r*.7+t2.r*.4));
      diffuseColor.rgb = mix(rc, mc, moss)*mix(.6,1.,vW.y);
    `,
    outc: FILL,
  });
  const rock = rockMat(false);

  const tree = { wind: 1, flut: 1, push: 0, cut: 1, shadowK: 0.6 };
  const small = { wind: 1, flut: 0.6, push: 2.5, cut: 0, shadowK: 0.85 };
  const still = { wind: 0.15, flut: 0.2, push: 0, cut: 0, shadowK: 0.85 };
  leafMaker = leafMat; depthMaker = leafDepth;
  mats = {
    leaf: leafMat('T', tree), leafD: leafDepth('T', tree),
    plant: leafMat('P', small), plantD: leafDepth('P', small),
    lily: leafMat('L', still),
    bark, barkD: barkDepth, rock,
  };
  Object.defineProperty(mats, 'rockF', { get() { const r = rockMat(true); Object.defineProperty(mats, 'rockF', { value: r }); return r; }, configurable: true });
  return mats;
}

function patchSolid(m) {
  const prev = m.onBeforeCompile;
  m.onBeforeCompile = (s, r) => {
    prev(s, r);
    s.vertexShader = s.vertexShader
      .replace('#include <project_vertex>', 'vec4 mvPosition = viewMatrix*natWorld; gl_Position = projectionMatrix*mvPosition;')
      .replace(/\{ vec4 hw = vec4\(transformed,1\.\);[\s\S]*?vHdW = \(modelMatrix\*hw\)\.xyz; \}/, 'vHdW = natWorld.xyz;');
    // lift self-shadowing so intertwined limbs don't turn into black blotches
    s.fragmentShader = s.fragmentShader.replace('float lit = ramp * mix(.72, 1., soft) * hdShadow;', 'hdShadow = mix(mix(.4,.75,vW.w), 1., hdShadow); ramp = mix(ramp, smoothstep(-.6,.6,nl), vW.w); float lit = ramp * mix(.72, 1., soft) * hdShadow;');
  };
}

/** Shared material for distant trees. */
export function farMaterial(tex) { getMaterials(); return leafMaker('F', { wind: 0, flut: 0, cut: 0, shadowK: 0.5, far: tex }); }

const SHRINK = 'if (aI.z != 0.) { float f = natFade(M[3].xyz); w0 = M[3].xyz + (w0-M[3].xyz)*f; sc *= f; }';

/** Materials for the newer kinds, built on first use. */
export function getMaterials2() {
  const M = getMaterials();
  if (M.leaf2) return M;
  const tree = { wind: 1, flut: 1, push: 0, cut: 1, shadowK: 0.6, atlas: getAtlas2() };
  M.leaf2 = leafMaker('T', tree); M.leaf2D = depthMaker('T', tree);

  const SV = `attribute vec4 aW;\n${COMMON}`;
  const wood = (key, cut, mossScale) => {
    const m = toon({
      vertexColors: true, key: 'natwood' + key, ramp: 0.0, soft: 0.25, rim: 0.12, shade: 0xdcd8f4, amb: 1.25,
      uniforms: { uNatCam: natCam, uNatDist: natDist, uNat: { value: new THREE.Vector4(1, 0, 0, 0) }, uWoodCut: { value: cut }, uMossScale: { value: mossScale } },
      vhead: SV + 'attribute vec2 aS; varying vec4 vW; varying vec2 vUv2; varying vec3 vN; varying vec2 vS; varying float vSeed;',
      vert: `mat4 M = modelMatrix*instanceMatrix; vec3 w0=(M*vec4(position,1.)).xyz; float sc=length(M[0].xyz); ${SHRINK}
        vec4 natWorld = vec4(w0 + natWind(w0, M[3].xyz, aW.x*sc, 0., 0.),1.); vW=aW; vUv2=uv; vN=normalize(mat3(M)*normal); vS=aS; vSeed=aI.x;`,
      fhead: CUT + ENV + 'uniform float uWoodCut; uniform float uMossScale; varying vec4 vW; varying vec2 vUv2; varying vec3 vN; varying vec2 vS; varying float vSeed;',
      frag: `
        if (uWoodCut > 0.) { float cutK = natCutR(vHdW, uWoodCut); if (cutK < .999 && hdIGN(gl_FragCoord.xy) >= cutK) discard; }
        vec2 bu = vUv2; vec3 N = normalize(vN); vec3 base = diffuseColor.rgb; vec3 bc = base;
        float st = floor(vS.x+.5);
        float n1 = texture2D(uNoise, vec2(bu.x*.9, bu.y*.22)).r;
        float n2 = texture2D(uNoise, vec2(bu.x*1.7+.3, bu.y*.35)).a;
        float glow = vS.y;
        if (st < .5) {
          float groove = smoothstep(.36,.46,n1*.7+n2*.3);
          bc = base*mix(.72,1.08,groove)*(.92+.2*n2)*mix(vec3(.8,.85,1.05), vec3(1.), groove);
        } else if (st < 1.5) {
          // birch: papery white with dark horizontal lenticels
          // rows of short dashes on a jittered grid
          vec2 gq = vec2(bu.x*3., bu.y*6.);
          gq.x += hdHash(vec2(floor(gq.y), 3.1))*7.;
          vec2 cell = floor(gq), f = fract(gq)-.5;
          float h = hdHash(cell+vSeed*13.);
          f.y += (h-.5)*.4;
          vec2 e = f/vec2(.25+.22*fract(h*7.), .1+.12*fract(h*3.));
          float mark = (1.-smoothstep(.8,1.,length(e)))*step(.25,h);
          float l1 = texture2D(uNoise, vec2(bu.x*.8+vSeed, bu.y*1.6)).r;
          mark = max(mark, smoothstep(.76,.8,l1)*.9);
          bc = mix(base*(.94+.1*n2), vec3(.07,.06,.07), mark*.9);
        } else if (st < 2.5) {
          // cut end grain: uv centered on the pith
          float r = length(bu) + (texture2D(uNoise, bu*.8).r-.5)*.12;
          float ring = smoothstep(.55,.9,sin(r*34.));
          bc = base*mix(1.05,.8,ring*.7)*mix(.85,1.,smoothstep(0.,.3,r));
          bc = mix(bc, base*.55, smoothstep(.86,.92,length(bu)));
        } else if (st < 3.5) {
          bc = base*(.95+.1*n2);
        } else if (st < 4.5) {
          vec2 gq = vec2(bu.x*7.5, bu.y*9.); gq.x += mod(floor(gq.y),2.)*.5;
          vec2 cell = vec2(mod(floor(gq.x),9.), floor(gq.y)), f = fract(gq)-.5;
          float h = hdHash(cell+floor(vSeed*20.));
          f -= (vec2(h, fract(h*7.3))-.5)*.3;
          float sp = 1.-smoothstep(.24,.28,length(f)/(.7+.5*fract(h*3.1)));
          bc = mix(base*(.95+.1*n2), glow > 0. ? vec3(.85,1.,.95) : vec3(.95,.88,.75), sp);
          glow *= 1.+sp*.8;
        } else if (st < 5.5) {
          bc = base*mix(.78,1.05,smoothstep(-.3,.6,sin(bu.x*150.)));
        } else {
          vec4 mt = texture2D(uNoise, vHdL.xz*1.6+vHdL.y*.9);
          bc = base*mix(.9,1.08,smoothstep(.2,.8,mt.b*.4+mt.r*.6));
        }
        if (vW.z > .01) {
          // triplanar in object space, so patches keep their shape on trunks and logs alike
          vec3 bw = abs(N)+1e-3; bw *= bw; bw /= bw.x+bw.y+bw.z;
          vec3 q = vHdL*uMossScale + vSeed*3.7;
          vec4 mt = texture2D(uNoise, q.zy*vec2(1.,.6))*bw.x + texture2D(uNoise, q.xz)*bw.y + texture2D(uNoise, q.xy*vec2(1.,.6))*bw.z;
          vec3 q2 = q*1.25+.31;
          float clump = texture2D(uNoise, q2.zy).b*bw.x + texture2D(uNoise, q2.xz).b*bw.y + texture2D(uNoise, q2.xy).b*bw.z;
          // moss settles on upward faces; the authored weight decides where else it climbs
          float mv = vW.z*(.55+max(N.y,0.)*1.1) - .62 + (mt.r-.5)*.8 + (clump-.55)*.3 + (mt.a-.5)*.12;
          float moss = smoothstep(0.,.07,mv);
          bc *= 1.-.25*smoothstep(-.08,0.,mv); // soft contact shade along the hem
          vec3 mc = mix(vec3(.11,.26,.05), vec3(.27,.43,.07), smoothstep(.1,1.1,clump*.3+mt.g*.45+max(N.y,0.)*.3+smoothstep(0.,.4,mv)*.15));
          bc = mix(bc, mc, moss);
        }
        diffuseColor.rgb = bc*mix(.45,1.,vW.y);
      `,
      outc: `outgoingLight *= mix(.75,1.,vW.y);` + FILL + `
        if (glow > 0.) {
          float pulse = .85+.15*sin(uTime*1.6+vSeed*30.);
          float fr = 1.-max(dot(N, normalize(cameraPosition-vHdW)),0.);
          outgoingLight += (base*.7+.05)*glow*pulse*(.6+.5*fr*fr);
        }`,
    });
    patchSolid(m);
    return m;
  };
  M.wood = wood('T', 0.8, 0.22); M.woodS = wood('S', 0, 0.6);

  // Stratified stone. aW = (edge light, ao, moss, cap); uv.x = strata strength.
  const crag = (key, cut) => {
    const m = toon({
      vertexColors: true, key: 'natcrag' + key, ramp: 0.05, soft: 0.14, rim: 0.08, shade: 0xd4e0f4, amb: 1.2,
      uniforms: { uNatCam: natCam, uNatDist: natDist, uNat: { value: new THREE.Vector4(0, 0, 0, 0) }, uCragCut: { value: cut } },
      vhead: SV + 'varying vec4 vW; varying vec3 vN; varying vec3 vQ; varying float vStrata;',
      vert: `mat4 M = modelMatrix*instanceMatrix; vec3 w0=(M*vec4(position,1.)).xyz; float sc=length(M[0].xyz); ${SHRINK}
        vec4 natWorld = vec4(w0,1.); vW=aW; vW.z*=aI.y; vN=normalize(mat3(M)*normal); vQ=w0; vStrata=uv.x;`,
      fhead: CUT + ENV + 'uniform float uCragCut; varying vec4 vW; varying vec3 vN; varying vec3 vQ; varying float vStrata;',
      frag: `
        if (uCragCut > 0.) { float cutK = natCutR(vHdW, uCragCut); if (cutK < .999 && hdIGN(gl_FragCoord.xy) >= cutK) discard; }
        vec3 N = normalize(vN); vec3 q = vQ;
        vec3 bw = abs(N)+1e-3; bw *= bw; bw /= (bw.x+bw.y+bw.z);
        vec4 t1 = texture2D(uNoise, q.zy*.16)*bw.x + texture2D(uNoise, q.xz*.16)*bw.y + texture2D(uNoise, q.xy*.16)*bw.z;
        vec4 t2 = texture2D(uNoise, q.xz*.7+q.y*.31);
        vec3 rc = diffuseColor.rgb*(.9+.2*t1.r);
        rc *= mix(vec3(.92,.94,1.04), vec3(1.05,1.02,.97), smoothstep(-.3,.8,N.y));
        rc *= 1.+vW.x*.16;
        if (vStrata > 0.) {
          float side = 1.-smoothstep(.55,.85,N.y);
          float hz = vHdL.x*.8+vHdL.z*.6;
          float y = vHdL.y*1.1 + vHdL.x*.08 + vHdL.z*.04 + (t1.g-.5)*.6;
          float f = fract(y), layer = floor(y), lh = hdHash(vec2(layer, 3.7));
          float brk = smoothstep(.3,.6,texture2D(uNoise, vec2(hz*.06, layer*.137)).g);
          vec3 band = mix(vec3(.86,.87,.97), vec3(1.12,1.02,.88), lh);
          rc *= mix(vec3(1.), band, side*vStrata*.8);
          rc *= 1. - (1.-smoothstep(0.,.12,f))*.16*side*brk*vStrata;
          rc *= 1. + smoothstep(.8,.97,f)*.08*side*brk*vStrata;
          float sk = texture2D(uNoise, vec2(hz*.3, vHdL.y*.07)).g;
          rc *= mix(1., mix(.88,1.06,smoothstep(.38,.56,sk)), side*vStrata*.8);
        }
        float mv = (vW.w - .62)*2. + (vW.z-.42)*1.6 + (t1.g-.5)*1.3 + (t1.a-.5)*.4 - (1.-smoothstep(.2,.65,N.y))*1.5;
        float moss = smoothstep(.0,.08,mv)*step(.01,vW.z);
        vec3 mc = mix(vec3(.12,.27,.045), vec3(.30,.46,.07), smoothstep(.3,.8,t1.r*.7+t2.r*.4));
        diffuseColor.rgb = mix(rc, mc, moss)*mix(.55,1.,vW.y);
      `,
      outc: FILL + `outgoingLight *= mix(.7,1.,vW.y); outgoingLight += diffuseColor.rgb*uAmbSky*.15*max(N.y*.5+.5,0.)*(1.-hdLit);`,
    });
    const prev = m.onBeforeCompile;
    m.onBeforeCompile = (s, r) => {
      prev(s, r);
      s.vertexShader = s.vertexShader
        .replace('#include <project_vertex>', 'vec4 mvPosition = viewMatrix*natWorld; gl_Position = projectionMatrix*mvPosition;')
        .replace(/\{ vec4 hw = vec4\(transformed,1\.\);[\s\S]*?vHdW = \(modelMatrix\*hw\)\.xyz; \}/, 'vHdW = natWorld.xyz;');
    };
    return m;
  };
  M.crag = crag('L', 0.7); M.cragS = crag('S', 0);

  // Soft additive halo around glowing props. aQ.xy = billboard offset, aC = color + strength.
  M.glow = shader({
    uniforms: { uNatCam: natCam, uNatDist: natDist }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: `attribute vec4 aI; attribute vec4 aQ; attribute vec4 aC; uniform vec3 uNatCam; ${FADE}
      varying vec2 vUv; varying vec3 vCol;
      void main(){
        mat4 M = modelMatrix*instanceMatrix; vec3 w0=(M*vec4(position,1.)).xyz; float sc=length(M[0].xyz);
        float f = natFade(M[3].xyz);
        vec4 mv = viewMatrix*vec4(w0,1.);
        float d = length(mv.xyz);
        mv.xyz -= mv.xyz/max(d,1e-3)*min(.25*sc, d*.5);
        mv.xy += aQ.xy*sc;
        vUv = sign(aQ.xy);
        float pulse = .85+.15*sin(uTime*1.6+aI.x*30.);
        float fog = exp(-d*uFogDensity*1.1);
        // halos read more strongly when the surroundings are dim
        float dim = 1.-smoothstep(.1,.6,dot(uAmbSky,vec3(.3,.5,.2)));
        vCol = aC.rgb*aC.a*pulse*f*fog*(1.-uDim)*(.6+.6*dim)*smoothstep(.3,1.2,d);
        gl_Position = projectionMatrix*mv;
      }`,
    fragmentShader: `varying vec2 vUv; varying vec3 vCol; void main(){ float r = max(1.-length(vUv),0.); gl_FragColor = vec4(vCol*r*r*r, 1.); }`,
  });
  return M;
}
