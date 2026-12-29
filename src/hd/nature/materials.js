import * as THREE from 'three';
import { toon, U, GLSL, QUALITY } from '../shared.js';
import { getAtlas } from './atlas.js';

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
];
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

const COMMON = /* glsl */`
attribute vec4 aI; // x: seed, y: moss, z: shrink-out distance (0 = never), w: shadow offset
uniform vec3 uNatCam;
uniform vec4 uNat; // x: wind scale, y: flutter, z: push response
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
  if (aI.z > 0.) { float f = 1.-smoothstep(aI.z*.75, aI.z*.97, distance(M[3].xyz, uNatCam)); w0 = M[3].xyz + (w0-M[3].xyz)*f; sc *= f; }
  vec3 R = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
  vec3 Up = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
  float fl = sin(uTime*2.3 + aQ.z*40. + aI.x*9.)*.06*uNat.y;
  vec2 q = mat2(cos(fl), sin(fl), -sin(fl), cos(fl))*aQ.xy;
  off = (R*q.x + Up*q.y)*sc;
  float sw = aQ.w*sc;
  return w0 + off + natWind(w0, M[3].xyz, sw, aQ.z, uNat.y*.05) + natPush(w0, sw);
}
`;

let mats;
export const natCam = { value: new THREE.Vector3() };
export function getMaterials() {
  if (mats) return mats;
  const map = getAtlas();
  const a2c = QUALITY.k >= 1; // matches the multisampled quality tiers

  const leafMat = (key, { wind = 1, flut = 1, push = 0, cut = 1, shadowK = 0.55 } = {}) => {
    const m = toon({
      map, side: THREE.DoubleSide, alphaTest: 0.5, alphaToCoverage: a2c, keepNormal: true, key: 'natleaf' + key,
      uniforms: { uNatCam: natCam, uNat: { value: new THREE.Vector4(wind, flut, push, 0) }, uPal: { value: pal }, uLeaf: { value: new THREE.Vector4(cut, shadowK, 0, 0) } },
      vhead: LEAF_V + CUT + `uniform vec4 uLeaf; varying vec4 vD; varying vec4 vC; varying vec3 vN; varying vec3 vT; varying float vF;`,
      vert: `
        vec3 nOff, nW0; vec3 nW = natLeaf(nOff, nW0);
        vF = 1.;
        if (uLeaf.x > .5 && uCut.w > 0. && dot(aQ.xy,aQ.xy) == 0.) vF = -1.;
        else if (uLeaf.x > .5 && uCut.w > 0.) {
          // each cluster shrinks away on its own schedule
          float ck = natCutR(nW0, aI.y);
          if (ck < 1.) { float e = clamp((ck - aQ.z*.45)/.55, 0., 1.); e = e*e*(3.-2.*e); nW -= nOff*(1.-e); vF = e; }
        }
        mat3 nM = mat3(modelMatrix*instanceMatrix);
        vec3 wn = normalize(nM*normal);
        float ol = length(nOff);
        vN = normalize(wn + nOff/max(ol,1e-4)*aD.w*step(1e-5,ol));
        vD = aD; vC = aC; vT = instanceColor;
        vec4 natWorld = vec4(nW,1.);
      `,
      fhead: CUT + `uniform vec3 uPal[${pal.length}]; uniform vec4 uLeaf; varying vec4 vD; varying vec4 vC; varying vec3 vN; varying vec3 vT; varying float vF;`,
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
        vec3 amb = hdAmbient(N);
        vec3 shadeC = mix(c0,c1,smoothstep(.05,.6,g + leafv*.2))*vT;
        if (pi==16) { shadeC = mix(shadeC, vec3(.7,.18,.35), tx.b*.3)*1.35; }
        vec3 shadowCol = shadeC*amb*vec3(1.0,1.15,1.3)*mix(.75,1.1,vD.x);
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
        col += trc*uSunCol*tr*.9;
        // gentle rim on the lit silhouette
        float fr = 1.-max(dot(N,Vd),0.);
        col += alb*uSunCol*smoothstep(.6,1.,fr)*smoothstep(-.1,.6,nl)*.18*sh;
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
        .replace('#include <worldpos_vertex>', '#if defined( USE_ENVMAP ) || defined( USE_SHADOWMAP ) || defined ( USE_TRANSMISSION ) || NUM_SPOT_LIGHT_COORDS > 0\nvec4 worldPosition = vec4(nW0 + (wn*.6 + uSunDir*.8)*aI.w, 1.);\n#endif');
      s.fragmentShader = s.fragmentShader
        .replace('float hdShadow = 1.;', 'float hdShadow = 1.; vec3 natSunDirect = vec3(0.);')
        .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>');
      s.fragmentShader = s.fragmentShader.replace('hdKey = 1.; hdShadow = 1.;', 'hdKey = 1.; hdShadow = 1.; natSunDirect = -reflectedLight.directDiffuse;').replace(/(getSunLightInfo[\s\S]*?reflectedLight \);)/, '$1\nnatSunDirect += reflectedLight.directDiffuse;');
    };
    return m;
  };

  const leafDepth = (key, { wind = 1, flut = 1, push = 0 } = {}) => {
    const m = new THREE.MeshDepthMaterial();
    const u = { uNatCam: natCam, uNat: { value: new THREE.Vector4(wind, flut, push, 0) } };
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
    uniforms: { uNatCam: natCam, uNat: { value: new THREE.Vector4(1, 0, 0, 0) } },
    vhead: SOLID_V + 'varying vec4 vW; varying vec2 vUv2; varying vec3 vN;',
    vert: `mat4 M = modelMatrix*instanceMatrix; vec3 w0=(M*vec4(position,1.)).xyz; float sc=length(M[0].xyz);
      vec4 natWorld = vec4(w0 + natWind(w0, M[3].xyz, aW.x*sc, 0., 0.),1.); vW=aW; vUv2=uv; vN=normalize(mat3(M)*normal);`,
    fhead: CUT + 'varying vec4 vW; varying vec2 vUv2; varying vec3 vN;',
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
    outc: `outgoingLight *= mix(.75,1.,vW.y);`,
  });
  patchSolid(bark);

  const barkDepth = new THREE.MeshDepthMaterial();
  barkDepth.customProgramCacheKey = () => 'natbarkd';
  barkDepth.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U, { uNatCam: natCam, uNat: { value: new THREE.Vector4(1, 0, 0, 0) } });
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${GLSL}\n${SOLID_V}`)
      .replace('#include <project_vertex>', 'mat4 M = modelMatrix*instanceMatrix; vec3 w0=(M*vec4(position,1.)).xyz; float sc=length(M[0].xyz); vec4 mvPosition = viewMatrix*vec4(w0 + natWind(w0, M[3].xyz, aW.x*sc, 0., 0.),1.); gl_Position = projectionMatrix*mvPosition;');
  };

  const rock = toon({
    vertexColors: true, key: 'natrock', ramp: 0.05, soft: 0.14, rim: 0.08, shade: 0xd4e0f4, amb: 1.2,
    vhead: 'attribute vec4 aW; attribute vec4 aI; varying vec4 vW; varying vec3 vN; varying vec3 vQ;',
    vert: 'vW=aW; vN=normalize(mat3(modelMatrix*instanceMatrix)*normal); vW.z*=aI.y; vQ = (modelMatrix*instanceMatrix*vec4(position,1.)).xyz;',
    fhead: 'varying vec4 vW; varying vec3 vN; varying vec3 vQ;',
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
  });

  const tree = { wind: 1, flut: 1, push: 0, cut: 1, shadowK: 0.6 };
  const small = { wind: 1, flut: 0.6, push: 2.5, cut: 0, shadowK: 0.85 };
  const still = { wind: 0.15, flut: 0.2, push: 0, cut: 0, shadowK: 0.85 };
  mats = {
    leaf: leafMat('T', tree), leafD: leafDepth('T', tree),
    plant: leafMat('P', small), plantD: leafDepth('P', small),
    lily: leafMat('L', still),
    bark, barkD: barkDepth, rock,
  };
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
