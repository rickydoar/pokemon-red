import * as THREE from 'three';
import { toon } from '../../../../../hd/shared.js';
import { surfaceArray } from '../../../../../hd/town/tex.js';
import { LIGHT_GLSL } from '../../../../../hd/cave/light.js';
import { Kit } from '../../../../../hd/town/kit.js';

// Surfaces of Pokémon Tower: the town Kit's textures lit by a baked volume of candle and moon light,
// walls that sink out of the way of the camera, and a procedural flagstone floor.

/** fx codes for Kit geometry. 7-9 match the cave props (8 is their screen). */
export const TFX = { gloss: 1, glow: 3, cloth: 4, leaf: 5, blink: 7, soft: 9, moon: 10, paper: 11, dark: 12, rune: 13, water: 14, flat: 15 };

/** A Kit that remembers which wall bay each vertex belongs to. */
export class BayKit extends Kit {
  constructor(seed) { super(seed); this.bay = 0; this.B = new Float32Array(this.cap); }
  grow() { super.grow(); const a = new Float32Array(this.cap); a.set(this.B); this.B = a; }
  v(...a) { const i = super.v(...a); this.B[i] = this.bay; return i; }
  geometry() { const g = super.geometry(); g.setAttribute('aB', new THREE.BufferAttribute(this.B.slice(0, this.n), 1)); return g; }
}

export const COMMON = /* glsl */`
uniform sampler2D uBays; uniform vec4 uTwCut; uniform vec4 uTwMap; uniform sampler2D uMoon; uniform vec4 uTwDyn; uniform vec3 uTwDynC; uniform vec4 uTwMood;
float twBay(float i){ return texelFetch(uBays, ivec2(int(i+.5), 0), 0).r; }
float twFogK(vec3 w){ return exp(-length(w-cameraPosition)*uFogDensity*1.1); }
`;

const LIT = LIGHT_GLSL + COMMON + /* glsl */`
vec3 twLight(vec3 p, vec3 n){
  vec3 o = cvBaked(p, n);
  vec3 m = texture2D(uMoon, (p.xz - uTwMap.xy)*uTwMap.zw).rgb;
  o += m*m*3.2*uTwMood.y*(1.-smoothstep(.4,2.6,p.y))*mix(.55,1.,max(n.y,0.));
  vec3 dv = uTwDyn.xyz-p; float dd = length(dv);
  float f = clamp(1.-dd/max(uTwDyn.w,1e-3),0.,1.);
  o += uTwDynC*f*f*(.4+.6*smoothstep(-.4,.6,dot(n,dv/max(dd,1e-3))));
  return o;
}
`;

const CUT = /* glsl */`
float twCut(vec3 w){
  if (uTwCut.w <= 0.) return 1.;
  vec3 ax = uTwCut.xyz-cameraPosition; float L = length(ax); ax /= max(L,1e-3);
  vec3 r = w-cameraPosition; float t = dot(r,ax);
  float d = length(r-ax*t);
  float rad = mix(1.8, 1.1, clamp(t/L,0.,1.));
  float k = smoothstep(rad*.7, rad*1.5, d);
  k = mix(k, 1., smoothstep(L-2.4, L-1.2, t));
  return min(k, smoothstep(1., 2.6, length(r)));
}
`;

/** Material for Kit geometry. `walls` sinks bays listed in uBays; otherwise tall props dissolve near the sight line. */
export function propMat(U, walls = false) {
  return toon({
    vertexColors: true, key: walls ? 'lav-tower-wall' : 'lav-tower-prop', soft: 0.2, ramp: 0.02, amb: 1.1, rim: 0.18, shade: 0xe4dcff,
    uniforms: { ...U, uSurf: { value: surfaceArray() } },
    vhead: `attribute vec4 aS; varying vec4 vS; varying vec2 vT; varying float vSink;${walls ? 'attribute float aB; uniform sampler2D uBays;' : ''}`,
    vert: /* glsl */`vS = aS; vT = uv; vSink = 0.;
      if (aS.y > 0.) { float ph = aS.w*6.283 + transformed.y*1.6 + transformed.x*.8 + transformed.z*.6;
        transformed.x += sin(uTime*1.3+ph)*aS.y; transformed.z += cos(uTime*1.05+ph*1.3)*aS.y; }
      ${walls ? `vSink = texelFetch(uBays, ivec2(int(aB+.5), 0), 0).r;
      if (transformed.y > .55) transformed.y = .55 + (transformed.y-.55)*mix(1., .035, vSink);` : ''}`,
    fhead: LIT + CUT + 'uniform highp sampler2DArray uSurf; varying vec4 vS; varying vec2 vT; varying float vSink;',
    frag: /* glsl */`
      ${walls ? '' : `if (vHdW.y > 2.3) { float ck = mix(1., twCut(vHdW), smoothstep(2.3,2.8,vHdW.y)); if (ck < 1. && ck <= hdIGN(gl_FragCoord.xy)*.98+.01) discard; }`}
      float tfx = floor(vS.z+.5);
      vec3 tx = texture(uSurf, vec3(vT, floor(vS.x+.5))).rgb*1.25;
      float macro = texture2D(uNoise, vHdW.xz*.07+vHdW.y*.05).r;
      diffuseColor.rgb *= tx*(.9+macro*.2);`,
    outc: /* glsl */`{
      vec3 Vw = normalize(cameraPosition-vHdW);
      vec3 Nw = transformDirectionByInverseViewMatrix(normal, viewMatrix);
      vec3 alb = diffuseColor.rgb; float ndv = max(dot(Nw,Vw),0.);
      if (tfx == 3.) {
        outgoingLight = alb*(1.7+1.8*ndv*ndv)*(.92+.08*sin(uTime*9.+vHdW.x*3.)*sin(uTime*5.3+vHdW.z));
      } else if (tfx == 7.) {
        outgoingLight = alb*(.35+3.2*smoothstep(.35,.6,.5+.5*sin(uTime*3.2+vS.w*6.283)));
      } else if (tfx == 8.) {
        vec2 q = vT; float scan = .85+.15*sin(q.y*90.-uTime*6.);
        float bars = step(.5, fract(q.x*7.))*step(fract(q.y), .25+.5*hdHash(vec2(floor(q.x*7.), floor(uTime*1.5))));
        float line = 1.-smoothstep(0.,.03,abs(q.y-.6-.15*sin(q.x*9.+uTime*2.)));
        outgoingLight = alb*(.45+bars*.5+line*2.2)*scan*1.5;
      } else if (tfx == 9.) {
        outgoingLight = alb*(.75+.8*ndv)*(.85+.15*sin(uTime*1.6+vS.w*6.283));
      } else if (tfx == 10.) {
        // moonlit stained glass with diamond leading
        vec2 q = vT; vec2 g = vec2(q.x*5., q.y*9.);
        vec2 dm = vec2(g.x+g.y*.6, g.x-g.y*.6);
        vec2 cell = floor(dm), f = abs(fract(dm)-.5);
        float lead = smoothstep(.40,.47,max(f.x,f.y));
        float h = hdHash(cell+floor(vHdW.xz*.3));
        float sky = .55+.75*smoothstep(.0,1.,q.y) + .5*(1.-smoothstep(.0,.6,length((q-vec2(.5,.62))*vec2(1.,1.6))));
        vec3 c = alb*sky*(.75+.5*h);
        c = mix(c, c*vec3(1.25,.8,1.3), step(.82,h));
        c = mix(c, c*vec3(.7,1.15,1.2), step(h,.12));
        float cl = texture2D(uNoise, q*vec2(.3,.5)+vec2(uTime*.01,0.)).r;
        outgoingLight = mix(c*(.8+.5*cl)*1.25*uTwMood.y, alb*.06, lead*.85);
      } else if (tfx == 11.) {
        // paper lantern: warm core, ribs
        float rib = .82+.18*smoothstep(.1,.4,abs(fract(vHdW.y*9.)-.5));
        outgoingLight = alb*(.9+1.5*ndv*ndv)*rib*(.95+.05*sin(uTime*6.+vHdW.x*2.));
      } else if (tfx == 12.) {
        outgoingLight = alb*.25;
      } else if (tfx == 13.) {
        float w = .5+.5*sin(uTime*1.4 - vHdW.y*2.5 + vHdW.x*.7 + vHdW.z*.5);
        outgoingLight = alb*(.5+1.9*w*w)*uTwMood.x;
      } else if (tfx == 14.) {
        float r1 = texture2D(uNoise, vHdW.xz*.2+vec2(uTime*.015,uTime*.01)).r, r2 = texture2D(uNoise, vHdW.xz*.33-vec2(uTime*.012,-uTime*.008)).g;
        float c = 1.-smoothstep(0.,.025,abs(r1-r2));
        outgoingLight = alb*(.45+.3*r1) + (alb+.3)*c*.18 + twLight(vHdW,Nw)*.06;
      } else {
        vec3 B = twLight(vHdW, Nw);
        outgoingLight = outgoingLight*uCvKey + alb*B;
        if (tfx == 1.) {
          vec3 H = normalize(Vw+uSunDir);
          float s = pow(max(dot(Nw,H),0.), 30.), fr = 1.-ndv;
          outgoingLight += (alb*.6+.25)*smoothstep(.3,.6,s)*.3*hdShadow + (B*.6+.1)*(alb+.2)*fr*fr*.6;
        } else if (tfx == 5.) {
          outgoingLight += alb*(B*.25+.06);
        } else if (tfx == 15.) {
          outgoingLight = max(outgoingLight, alb*.55);
        }
        // cool rim so silhouettes separate from the gloom
        float rim = smoothstep(.55,.95,1.-ndv)*smoothstep(-.2,.6,Nw.y+.3);
        outgoingLight += (alb*.5+.08)*vec3(.5,.45,1.)*rim*.35;
      }
      ${walls ? `outgoingLight *= mix(1., .45, vSink*step(.5,vHdW.y));
      outgoingLight *= smoothstep(-9.,-.2,vHdW.y);` : ''}
    }`,
  });
}

/**
 * Flagstone floor. uCtl: r ambient occlusion, g worn path, b moss and grime, a polished inlay.
 * o: { a, b, c (slab colors), path, moss, inlay, scale, cracks, glow }
 */
export function floorMat(U, o) {
  return toon({
    key: 'lav-tower-floor', soft: 0.3, ramp: 0, amb: 1.1, shade: 0xe4dcff,
    uniforms: {
      ...U, uFA: { value: new THREE.Color(o.a) }, uFB: { value: new THREE.Color(o.b) }, uFC: { value: new THREE.Color(o.c) },
      uFP: { value: new THREE.Color(o.path) }, uFM: { value: new THREE.Color(o.moss) }, uFI: { value: new THREE.Color(o.inlay) },
      uFG: { value: new THREE.Color(o.glow || 0x000000) }, uFK: { value: new THREE.Vector4(o.scale || 1.3, o.cracks ?? 0.3, o.glowK || 0, o.polish || 0) },
    },
    fhead: LIT + /* glsl */`
      uniform sampler2D uCtl; uniform vec3 uFA, uFB, uFC, uFP, uFM, uFI, uFG; uniform vec4 uFK;
      vec3 fN; float fAO; float fGlow; float fPol;
      vec3 fHash(vec2 p){ vec3 q = fract(vec3(p.xyx)*vec3(.1031,.1030,.0973)); q += dot(q,q.yxz+33.33); return fract((q.xxy+q.yzz)*q.zyx); }
      // running-bond slabs of mixed length: returns (edge distance, hash, hash2, tilt seed)
      vec4 slabs(vec2 p, float s, out vec2 dir){
        vec2 q = p/s; float row = floor(q.y);
        float rh = fHash(vec2(row, 7.)).x;
        float len = 1. + floor(rh*2.)*.5;
        q.x = q.x/len + rh*5.;
        vec2 id = vec2(floor(q.x), row), f = fract(q);
        vec3 h = fHash(id);
        vec2 e = min(f, 1.-f)*vec2(len,1.);
        float d = min(e.x, e.y);
        dir = e.x < e.y ? vec2(f.x < .5 ? -1. : 1., 0.) : vec2(0., f.y < .5 ? -1. : 1.);
        return vec4(d*s, h);
      }`,
    frag: /* glsl */`{
      vec2 p = vHdW.xz;
      vec4 C = texture2D(uCtl, (p-uTwMap.xy)*uTwMap.zw);
      vec4 n1 = texture2D(uNoise, p*.045), n2 = texture2D(uNoise, p*.23), n3 = texture2D(uNoise, p*.9);
      float aa = max(length(fwidth(p)), .002);
      vec2 dir;
      float path = smoothstep(.35,.65,C.g+(n2.r-.5)*.5);
      float inl = smoothstep(.4,.6,C.a);
      vec2 wp = p + (n2.rg-.5)*.06;
      vec4 S = slabs(wp, uFK.x, dir);
      if (inl > .5) { vec2 r = mat2(.7071,.7071,-.7071,.7071)*p; S = slabs(r, uFK.x*.62, dir); dir = mat2(.7071,-.7071,.7071,.7071)*dir; }
      float gap = .012 + .012*n2.a;
      float grout = 1.-smoothstep(gap, gap+aa*1.2+.01, S.x);
      float bev = 1.-smoothstep(gap, gap+.09, S.x);
      vec3 c = mix(uFA, uFB, S.y); c = mix(c, uFC, step(.8,S.z)*.8);
      c *= .9+.2*n1.r; c *= .94+.12*n3.a;
      c = mix(c, uFP*(.92+.16*S.w), path*.75);
      c = mix(c, uFI*(S.y > .5 ? 1.08 : .86)*(.95+.1*n2.g), inl);
      // painted chips and wear on slab edges
      c *= 1. + bev*.06*(1.-grout);
      float crack = 0.;
      if (S.w < uFK.y*(1.-inl) + C.b*.25*(1.-inl)) {
        float an = S.y*6.28+S.z*3.;
        vec2 cp = mat2(cos(an),sin(an),-sin(an),cos(an))*(p+S.zw*9.);
        float warp = (texture2D(uNoise, cp*.21).r-.5)*.9 + (texture2D(uNoise, cp*.7).a-.5)*.16;
        float cr = abs(fract(cp.y*.5+warp*.5+S.z)-.5)*2.;
        float wd = .004+.012*smoothstep(.3,.7,n2.g);
        crack = 1.-smoothstep(wd, wd+.008+aa, cr);
      }
      float mv = C.b*(.45+.9*n1.g) + bev*.3*min(C.b*2.,1.) + (n2.r-.5)*.35 + (n3.a-.5)*.15;
      float moss = smoothstep(.5,.68, mv)*(1.-inl);
      c = mix(c, uFM*(.85+.3*n3.r), moss*.6);
      c *= 1.-.18*smoothstep(.3,.7,C.b*n1.r*1.6);
      c = mix(c, c*.58, max(grout, crack*.8)*(1.-path*.4));
      fGlow = crack*uFK.z*smoothstep(.35,.7,n1.g+C.b*.3);
      fN = normalize(vec3(dir.x*bev*.5 + (S.z-.5)*.12, 1., dir.y*bev*.5 + (S.w-.5)*.12));
      fAO = C.r; fPol = max(inl*.8, uFK.w)*(1.-grout);
      diffuseColor.rgb = c;
    }`,
    fnorm: 'normal = normalize((viewMatrix*vec4(fN,0.)).xyz);',
    outc: /* glsl */`{
      vec3 alb = diffuseColor.rgb; vec3 B = twLight(vHdW, fN);
      vec3 o = (outgoingLight*uCvKey + alb*B)*mix(.35,1.,fAO);
      if (fPol > 0.) { vec3 Vw = normalize(cameraPosition-vHdW); float fr = pow(1.-max(Vw.y,0.),3.); o += (B*.25+uAmbSky*.25)*fPol*(.25+fr); }
      o += uFG*fGlow*(.5+.5*sin(uTime*1.2+vHdW.x*.4+vHdW.z*.3))*uTwMood.x*1.6;
      outgoingLight = o;
    }`,
  });
}
