import * as THREE from 'three';
import { toon, shader } from '../shared.js';
import { detailTextures } from '../terrain/bake.js';
import { surfaceArray } from '../town/tex.js';
import { LIGHT_GLSL } from './light.js';

export const glc = (hex, k = 1) => { const c = new THREE.Color(hex); return `vec3(${(c.r * k).toFixed(4)},${(c.g * k).toFixed(4)},${(c.b * k).toFixed(4)})`; };

// Occluders between the camera and the player dissolve. uCut drives it when the game enables it;
// uCvCut carries the same target otherwise.
export const CUT_GLSL = /* glsl */`
uniform vec4 uCvCut; uniform float uCvCutR;
float cvCut(vec3 w){
  vec4 C = uCvCut.w < 0. ? vec4(0.) : (uCut.w > 0. ? uCut : uCvCut);
  if (C.w <= 0.) return 1.;
  vec3 ax = C.xyz-cameraPosition; float L = length(ax); if (L < .01) return 1.; ax /= L;
  vec3 r = w-cameraPosition; float t = dot(r,ax);
  vec3 e = r-ax*t; e.y *= .8;
  float d = length(e);
  float rad = mix(2.6, 1.9, clamp(t/L,0.,1.))*uCvCutR;
  float k = smoothstep(rad*.75, rad*1.6, d);
  k = mix(k, 1., smoothstep(L-1.8, L-.6, t));
  k = min(k, smoothstep(1.2, 3.2, length(r)));
  return k;
}
#define CV_DISSOLVE(w, keep) { float ck = max(cvCut(w), keep); if (ck < 1. && ck <= hdIGN(gl_FragCoord.xy)*.98+.01) discard; }
`;

const ROCK_HEAD = LIGHT_GLSL + CUT_GLSL + /* glsl */`
uniform sampler2D uPaint; uniform sampler2D uRock; uniform float uCvWater;
varying vec3 vN; varying vec4 vD;
vec3 cN; float cVein; float cCaus; float cWet; float cGlint;
vec3 cHash(vec2 p){ vec3 q = fract(vec3(p.xyx)*vec3(.1031,.1030,.0973)); q += dot(q,q.yxz+33.33); return fract((q.xxy+q.yzz)*q.zyx); }
`;

// vD: x = worn path, y = floor-ness, z = crystal veins, w = water caustics
const ROCK_FRAG = /* glsl */`
{
  vec3 P = vHdW; vec3 N0 = normalize(vN);
  vec3 dPx = dFdx(P), dPy = dFdy(P);
  float px = max(length(dPx), length(dPy));
  float dist = length(P-cameraPosition);
  float near = 1.-smoothstep(16., 40., dist);
  float floorK = vD.y;
  CV_DISSOLVE(P, max(floorK, 1.-smoothstep(.15,.6,P.y)))
  cN = N0; cVein = 0.; cCaus = 0.; cWet = 0.; cGlint = 0.;
  vec3 col = diffuseColor.rgb;
  float top = smoothstep(.55,.85,N0.y);
  float fl = clamp(floorK,0.,1.);

  if (fl < .99) {
    // biplanar chiseled rock
    vec3 an = abs(N0); vec2 bw = pow(an.xz+1e-3, vec2(4.)); bw /= bw.x+bw.y;
    const vec2 S = vec2(1./13., 1./15.);
    vec4 rx = textureGrad(uRock, P.zy*S, dPx.zy*S, dPy.zy*S);
    vec4 rz = textureGrad(uRock, P.xy*S+.37, dPx.xy*S, dPy.xy*S);
    vec4 r = rx*bw.x + rz*bw.y;
    vec2 t2 = r.rg*2.-1.;
    vec3 tilt = vec3(0., t2.y, t2.x)*bw.x + vec3(t2.x, t2.y, 0.)*bw.y;
    vec2 puv = mix(P.xy*bw.y+P.zy*bw.x, P.xz, top);
    vec4 pn = texture2D(uPaint, puv/9.);
    float macro = texture2D(uNoise, (P.xz+P.y*.6)/38.).r;
    float side = 1.-top;
    float sy = (P.y + P.x*.12 + macro*3.)*.55;
    float layer = floor(sy), f = fract(sy);
    vec3 lh = cHash(vec2(layer, 3.7));
    vec3 rc = col*mix(vec3(.9,.92,1.08), vec3(1.1,1.,.98), smoothstep(.2,.8,lh.y*.6+macro*.4));
    float strat = (.3+.7*lh.x)*side;
    tilt.y += (smoothstep(.85,.97,f)*.5 - (1.-smoothstep(0.,.14,f))*.45)*strat;
    rc *= mix(1., .86+.24*f, strat);
    float fs = t2.x*.8 + t2.y*.9;
    float fstep = smoothstep(-.45,-.2,fs)*.5 + smoothstep(.1,.35,fs)*.5;
    rc *= mix(vec3(1.), mix(vec3(.76,.76,.9), vec3(1.12,1.08,1.04), fstep), side*.85);
    rc *= .82+.36*r.b + (pn.r-.5)*.16;
    rc = mix(rc, rc*vec3(.6,.58,.75), clamp(r.a*.7*side,0.,1.));
    // pale dust settles on ledges
    rc = mix(rc, rc*vec3(1.12,1.1,1.12), top*.6);
    if (vD.z > .01) {
      float vn = texture2D(uPaint, puv/16.+.2).b;
      float br = texture2D(uNoise, puv/9.).g;
      cVein = smoothstep(.72,.95,vn)*smoothstep(.55,.75,br)*vD.z*(1.-fl);
    }
    cN = normalize(N0 + tilt*.55*side*(1.-fl));
    col = mix(rc, col, fl);
  }
  if (fl > .01) {
    vec2 xz = P.xz;
    vec4 p1 = textureGrad(uPaint, xz/6., dPx.xz/6., dPy.xz/6.);
    vec4 p2 = textureGrad(uPaint, xz/19.+.3, dPx.xz/19., dPy.xz/19.);
    vec3 base = diffuseColor.rgb;
    // broad flagstone slabs off the path
    vec2 su = xz/14. + (p2.g-.5)*.05;
    float cr = textureGrad(uPaint, su, dPx.xz/14., dPy.xz/14.).b;
    float slabMask = smoothstep(.5,.7,texture2D(uNoise,xz/34.).g);
    vec3 fc = base*(.9+.2*p2.g) * (1.+(p1.r-.5)*.14+(p2.a-.5)*.12);
    float pe = vD.x+(p1.g-.5)*.25+(p2.g-.5)*.3;
    float path = smoothstep(.3,.65,pe);
    float crack = smoothstep(.75,.95,cr)*slabMask*(1.-path);
    fc = mix(fc, fc*vec3(.7,.68,.8), crack*.6);
    vec3 pc = ${glc(0xb8aca8)}*(.92+.14*p2.g)*(1.+(p1.a-.5)*.12);
    pc *= mix(vec3(1.), base/max(dot(base,vec3(.333)),.01), .25);
    float edge = smoothstep(.1,.35,pe)*(1.-path);
    fc *= 1.-edge*.18;
    fc = mix(fc, pc, path*.85);
    if (near > 0.) {
      vec2 g = xz*1.6; vec2 c = floor(g); vec3 h = cHash(c);
      if (h.z < mix(.16,.06,path)) {
        float rr = .07+.1*fract(h.x*5.1);
        vec2 o = fract(g)-(.5+(h.xy-.5)*.5); o.y *= 1.3;
        float dd = length(o)/rr, aa = px*1.6/rr;
        float m = 1.-smoothstep(1.-aa,1.+aa,dd);
        float sh = 1.-smoothstep(.9,1.5,length(o-vec2(.03,.04))/rr);
        fc *= 1.-sh*.25*near;
        fc = mix(fc, fc*(1.05+.35*h.y)*(1.-o.y/rr*.2), m*near);
      }
    }
    // damp shoreline
    float above = P.y-uCvWater;
    cWet = (1.-smoothstep(.02,.22,above+(p1.g-.5)*.08))*fl;
    fc *= mix(vec3(1.), vec3(.62,.66,.8), cWet);
    col = mix(col, fc, fl);
    cN = normalize(mix(cN, normalize(N0+vec3(p1.g-.5,0.,p1.a-.5)*.25), fl));
  }
  if (vD.w > .01) {
    vec2 cp = P.xz + vec2(P.y*.7, P.y*.4);
    float c1 = texture2D(uPaint, cp/6.+uTime*vec2(.03,.02)).b;
    float c2 = texture2D(uPaint, mat2(.8,.6,-.6,.8)*cp/7.3-uTime*vec2(.025,.03)).b;
    cCaus = smoothstep(.4,1.,max(min(c1,c2)*1.7,(c1+c2)*.5))*vD.w;
  }
  diffuseColor.rgb = col;
}
`;

const ROCK_OUT = /* glsl */`
{
  vec3 alb = diffuseColor.rgb;
  vec3 B = cvBaked(vHdW, cN);
  vec3 V = normalize(cameraPosition-vHdW);
  // keep the key light's shadows readable inside baked pools
  float sh = mix(1., .6+.4*hdShadow, clamp(vD.y,0.,1.)*.8);
  vec3 o = outgoingLight*uCvKey + alb*B*sh;
  float fr = 1.-max(dot(cN,V),0.);
  o += B*fr*fr*fr*.18*(1.-vD.y);
  o += B*cVein*1.2;
  o += (B*.8+vec3(.05,.16,.22))*cCaus*.9;
  o += B*cWet*fr*fr*.5;
  outgoingLight = o;
}
`;

export function rockMat(U) {
  const T = detailTextures();
  return toon({
    vertexColors: true, key: 'mtmoon-rock', ramp: 0, soft: 0.3, shade: 0xe8e4ff,
    uniforms: { ...U, uPaint: { value: T.paint }, uRock: { value: T.rock } },
    vhead: 'attribute vec4 aD; varying vec3 vN; varying vec4 vD;',
    vert: 'vN = normalize(mat3(modelMatrix)*objectNormal); vD = aD;',
    fhead: ROCK_HEAD, frag: ROCK_FRAG,
    fnorm: 'normal = normalize((viewMatrix*vec4(cN,0.)).xyz);',
    outc: ROCK_OUT,
  });
}

// Props built with the town Kit. Extra fx codes: 7 pulsing lamp, 8 screen, 9 soft glow.
export const CFX = { blink: 7, screen: 8, soft: 9 };
export function propMat(U) {
  return toon({
    vertexColors: true, key: 'mtmoon-prop', soft: 0.18, ramp: 0.02, amb: 1.15, rim: 0.15,
    uniforms: { ...U, uSurf: { value: surfaceArray() } },
    vhead: 'attribute vec4 aS; varying vec4 vS; varying vec2 vT;',
    vert: /* glsl */`vS = aS; vT = uv;
      if (aS.y > 0.) { float ph = aS.w*6.283 + transformed.y*2.2; transformed.x += sin(uTime*1.7+ph)*aS.y; transformed.z += cos(uTime*1.3+ph*1.3)*aS.y*.8; }`,
    fhead: LIGHT_GLSL + CUT_GLSL + 'uniform highp sampler2DArray uSurf; varying vec4 vS; varying vec2 vT;',
    frag: /* glsl */`
      CV_DISSOLVE(vHdW, 1.-smoothstep(.12,.4,vHdW.y))
      vec3 tx = texture(uSurf, vec3(vT, floor(vS.x+.5))).rgb*1.25;
      diffuseColor.rgb *= tx;`,
    outc: /* glsl */`
      float fx = floor(vS.z+.5);
      vec3 Vw = normalize(cameraPosition-vHdW);
      vec3 Nw = transformDirectionByInverseViewMatrix(normal, viewMatrix);
      vec3 alb = diffuseColor.rgb;
      float ndv = max(dot(Nw,Vw),0.);
      if (fx == 3.) {
        outgoingLight = alb*(1.8+2.2*ndv*ndv)*(.93+.07*sin(uTime*9.+vHdW.x*3.)*sin(uTime*5.3+vHdW.z));
      } else if (fx == 7.) {
        float b = smoothstep(.35,.6,.5+.5*sin(uTime*3.2+vS.w*6.283));
        outgoingLight = alb*(.35+3.6*b);
      } else if (fx == 8.) {
        vec2 q = vT; float scan = .85+.15*sin(q.y*90.-uTime*6.);
        float bars = step(.5, fract(q.x*7.))*step(fract(q.y*1.), .25+.5*hdHash(vec2(floor(q.x*7.), floor(uTime*1.5))));
        float line = smoothstep(.03,0.,abs(q.y-.6-.15*sin(q.x*9.+uTime*2.)));
        outgoingLight = alb*(.45+bars*.5+line*2.2)*scan*1.6;
      } else if (fx == 9.) {
        outgoingLight = alb*(.7+.9*ndv)*(.85+.15*sin(uTime*1.6+vS.w*6.283));
      } else {
        vec3 B = cvBaked(vHdW, Nw);
        outgoingLight = outgoingLight*uCvKey*1.15 + alb*B;
        if (fx == 1.) {
          vec3 H = normalize(Vw+uSunDir);
          float s = pow(max(dot(Nw,H),0.), 30.);
          float fr = 1.-ndv;
          outgoingLight += (alb*.6+.25)*smoothstep(.3,.6,s)*.35*hdShadow + (B*.5+.08)*(alb+.2)*fr*fr*.6;
        }
      }`,
  });
}

// Crystals. vD: x = height 0..1, y = across-face -1..1, z = seed, w = face random
export function crystalMat(U) {
  return shader({
    uniforms: U, vertexColors: true,
    vertexShader: /* glsl */`
      attribute vec4 aD; varying vec3 vW; varying vec3 vN; varying vec3 vC; varying vec4 vD;
      void main(){ vW = (modelMatrix*vec4(position,1.)).xyz; vN = normal; vC = color; vD = aD; gl_Position = projectionMatrix*viewMatrix*vec4(vW,1.); }`,
    fragmentShader: CUT_GLSL + /* glsl */`
      varying vec3 vW; varying vec3 vN; varying vec3 vC; varying vec4 vD;
      void main(){
        CV_DISSOLVE(vW, 0.)
        vec3 N = normalize(vN), V = normalize(cameraPosition-vW);
        float h = vD.x, u = vD.y, seed = vD.z, fr = vD.w;
        float ndv = max(dot(N,V),0.);
        float fres = pow(1.-ndv, 2.);
        // inner depth: noise shifted by the view ray
        vec3 ip = vW - V*.6;
        float n1 = texture2D(uNoise, ip.xy*.35+ip.z*.21+seed).r;
        float n2 = texture2D(uNoise, vec2(u*.15+fr*3., h*.5-uTime*.03)+seed).g;
        float core = 1.-abs(u);
        float pulse = .85+.15*sin(uTime*1.4+seed*6.283);
        float wave = smoothstep(.75,1.,sin(h*5.-uTime*1.2+seed*6.283)*.5+.5);
        vec3 sat = vC*vC*1.4;
        vec3 deep = sat*.3 + vec3(.01,.01,.05);
        vec3 mid = mix(vC,sat,.6)*1.05;
        vec3 hot = mix(vC, vec3(1.), .3)*2.3;
        float g = clamp(h*.8 + (n1-.5)*.45 + (fr-.5)*.5, 0., 1.2);
        vec3 c = mix(deep, mid, smoothstep(.1,.65,g));
        c = mix(c, hot, smoothstep(.72,1.2,g+core*.12));
        // facet shading from a fixed light so each face separates
        float facet = .5+.7*smoothstep(-.6,.8,dot(N, normalize(vec3(.5,.6,.62))));
        c *= facet;
        // diagonal glint
        float gl = fract(h*1.3+u*.25+fr*7.+dot(V,N)*.6);
        c += mix(vC,vec3(1.),.6)*smoothstep(.0,.03,gl)*(1.-smoothstep(.08,.12,gl))*.45*step(.45,fr);
        c += sat*smoothstep(.55,.8,n2)*.5;
        // bright bevelled edges
        float e = smoothstep(.78,.98,abs(u));
        c += mix(vC,vec3(1.),.35)*e*(.2+.7*h);
        c += sat*fres*.7 + hot*wave*.12*core;
        c *= pulse;
        gl_FragColor = vec4(hdDim(hdFog(c, vW)), 1.);
      }`,
  });
}

/** Shadow caster that ignores overhead beams, so the key light leaves no stripes across the path. */
export function lowShadow(maxY = 3.6) {
  const m = new THREE.MeshDepthMaterial();
  m.customProgramCacheKey = () => 'mtmoon-depth' + maxY;
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying float vCvY;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvCvY = (modelMatrix*vec4(transformed,1.)).y;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vCvY;').replace('void main() {', `void main() {\nif (vCvY > ${maxY.toFixed(2)}) discard;`);
  };
  return m;
}
