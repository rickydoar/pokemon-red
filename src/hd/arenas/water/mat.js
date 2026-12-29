import * as THREE from 'three';
import { toon, QUALITY } from '../../shared.js';
import { Kit, FX, rgb, mix, mul } from '../../town/kit.js';
import { foamTex } from '../../water/textures.js';

// Shared surfaces for the Cerulean Gym hall and its battle stadium.
export { Kit, FX, rgb, mix, mul };

export const C = {
  ivory: 0xefe4d0, pearl: 0xf7f0e2, sand: 0xe9d6b4, stone: 0xcfc6bc,
  navy: 0x1d4f9c, blue: 0x2a7fd0, sky: 0x6cc0ee, aqua: 0x3cc6c8, teal: 0x1f9aa8, mint: 0xa8e6dc,
  gold: 0xf0b44a, coral: 0xff7a62, pink: 0xff9cc0, yellow: 0xffd04a, leaf: 0x3f9a50, leaf2: 0x7cc04a,
  glow: 0x7fe8ff, warm: 0xffc878,
};
// Surface patterns understood by aquaMat (stored in Kit.layer).
export const S = { plain: 0, tile: 1, mosaic: 2, flute: 3, stone: 4, wave: 5, scale: 6, wood: 7, marble: 8 };
export const GOLD = 7, PEARL = 8, GEM = 9, LAMP = 10; // extra fx ids
export const pearl = (K, c = 0xfff2ee) => set(K, c, 0, PEARL);
export const gem = (K, c = 0x2f9cf0) => set(K, c, 0, GEM);
export const lamp = (K, c = C.glow) => set(K, c, 0, LAMP);
export const set = (K, c, s = S.plain, fx = 0) => { K.mat(c, 0, fx); K.layer = s; return K; };
export const gold = (K) => set(K, C.gold, 0, GOLD);
export const glow = (K, c = C.glow) => set(K, c, 0, FX.glow);
export const gloss = (K, c, s = 0) => set(K, c, s, FX.gloss);

export const lin = (hex, k = 1) => new THREE.Color(hex).multiplyScalar(k);
export const gl = (hex) => { const c = new THREE.Color(hex); return `vec3(${c.r.toFixed(3)},${c.g.toFixed(3)},${c.b.toFixed(3)})`; };

export const AQ_GLSL = /* glsl */`
uniform sampler2D uAqFoam;
const mat2 AQROT = mat2(.8,.6,-.6,.8);
float aqCaustic(vec2 p, float sc){
  vec2 q = p/sc;
  vec2 w = texture2D(uNoise, q*.35 + uTime*.012).rg - .5;
  q += w*.22;
  float a = texture2D(uAqFoam, q + vec2(.031,.019)*uTime).a;
  float b = texture2D(uAqFoam, AQROT*q*.83 - vec2(.024,-.027)*uTime).a;
  return smoothstep(.12,.62,min(a,b))*1.1 + (a*a+b*b)*.12;
}
float aqAA(float e, float v, float w){ return smoothstep(e-w, e+w, v); }
// distance to a water-drop outline (Cascade Badge), about 1 tall and centered on the origin
float aqDrop(vec2 p){
  p.x = abs(p.x); p.y += .2;
  const float r1 = .3, r2 = .025, h = .66;
  const float b = (r1-r2)/h; float a = sqrt(1.-b*b);
  float k = dot(p, vec2(-b,a));
  if (k < 0.) return length(p)-r1;
  if (k > a*h) return length(p-vec2(0.,h))-r2;
  return dot(p, vec2(a,b))-r1;
}
// fine mosaic tesserae: returns brightness variation, x = tone, y = grout
vec2 aqTess(vec2 p, float s, float w){
  vec2 g = p/s, f = abs(fract(g)-.5);
  float fade = 1.-smoothstep(s*.1, s*.4, w);
  float e = (.5-max(f.x,f.y))*s;
  return vec2((hdHash(mod(floor(g),263.))-.5)*fade, (1.-smoothstep(s*.03, s*.06+w, e))*fade);
}
`;

/**
 * One material for all static architecture.
 * o.caus: [waterY, reach, strength, scale] reflected caustics climbing walls above the water.
 * o.shade: GLSL returning a 0..1 light factor `aqSun` (skylight pattern) given vHdW.
 */
export function aquaMat(key, o = {}) {
  const [wy, reach, str, sc] = o.caus || [0, 5, 0.5, 5];
  return toon({
    vertexColors: true, key: 'aqua-' + key, soft: o.soft ?? 0.18, ramp: 0.02, amb: o.amb ?? 1.1, rim: 0.1, shade: 0xe4ecff,
    side: o.side ?? THREE.FrontSide, trans: o.trans ?? 0,
    uniforms: { uAqFoam: { value: foamTex() }, uExcite: o.excite || { value: 0 }, uCaus: { value: new THREE.Vector4(wy, reach, str, sc) }, ...(o.uniforms || {}) },
    vhead: 'attribute vec4 aS; varying vec4 vAq; varying vec3 vAqN;',
    vert: `vAq = aS; vAqN = normal;
    if (aS.y > 0.) {
      float ph = aS.w*6.283 + transformed.x*.6 + transformed.z*.45;
      float fl = sin(uTime*2.3 + ph - transformed.y*1.4)*.6 + sin(uTime*3.9 + ph*1.7 + transformed.y)*.3;
      transformed += vec3(fl, .15*fl, cos(uTime*1.9+ph-transformed.y*1.2)*.7)*aS.y;
    }`,
    fhead: `varying vec4 vAq; varying vec3 vAqN; uniform vec4 uCaus; uniform float uExcite; ${AQ_GLSL} ${o.fhead || ''}`,
    frag: /* glsl */`
      vec3 aN = normalize(vAqN);
      vec3 aA = abs(aN);
      vec2 aP = aA.y > .7 ? vHdW.xz : vec2(dot(vHdW.xz, normalize(vec2(-aN.z, aN.x)+1e-5)), vHdW.y);
      ${o.proj || ''}
      float aW = max(length(fwidth(aP)), 1e-4);
      float kind = floor(vAq.x+.5);
      float macro = texture2D(uNoise, aP*.06).r;
      vec3 alb = diffuseColor.rgb*(.95+macro*.1);
      if (kind == 1. || kind == 2. || kind == 4.) {
        vec2 sz = kind == 1. ? vec2(.5) : kind == 2. ? vec2(.22) : vec2(1.6,.8);
        vec2 g = aP/sz; if (kind == 4.) g.x += floor(g.y)*.5;
        vec2 id = floor(g), f = fract(g);
        float h = hdHash(mod(id, 289.));
        vec2 e = min(f, 1.-f)*sz;
        float gw = kind == 4. ? .025 : kind == 1. ? .014 : .01;
        float fade = 1.-smoothstep(sz.y*.12, sz.y*.5, aW);
        float line = 1.-aqAA(gw, min(e.x,e.y), aW*.7);
        alb *= 1. + (h-.5)*(kind == 2. ? .32 : .1)*fade;
        alb = mix(alb, kind == 4. ? alb*.78 : mix(alb, vec3(.9,.95,1.), .35)*.9, line*fade*.8);
        alb *= 1. + .06*smoothstep(.3,.9,f.y-f.x*.4)*fade;
      } else if (kind == 3.) {
        float f = fract(aP.x*3.);
        float fade = 1.-smoothstep(.05,.2,aW);
        alb *= 1. - .16*smoothstep(.55,.95,abs(f-.5)*2.)*fade;
      } else if (kind == 5.) {
        // running wave frieze
        float y = fract(aP.y/1.2 + .18*sin(aP.x*2.4));
        float band = aqAA(.5, y, aW) ;
        float y2 = fract(aP.y/1.2 + .18*sin(aP.x*2.4) + .5);
        alb = mix(alb, vec3(.85,.93,.97), (1.-aqAA(.09, abs(y2-.5), aW))*.85);
        alb *= mix(.85, 1.1, band);
      } else if (kind == 6.) {
        // fish-scale tiles
        vec2 g = aP*1.5; float d = 1., hh = 0.;
        for (int i = 1; i >= 0; i--) {
          vec2 q = g + vec2(0., float(i)*.5); float row = floor(q.y*2.)*.5;
          vec2 c = vec2(floor(q.x + mod(row*2.,2.)*.5)+.5 - mod(row*2.,2.)*.5, row);
          float e = length(g-c);
          if (e < .5) { d = e; hh = hdHash(mod(c*2.,211.)); }
        }
        float fade = 1.-smoothstep(.05,.25,aW);
        alb *= mix(1., (.8+.45*smoothstep(.15,.5,d))*(.9+.2*hh), fade);
      } else if (kind == 8.) {
        float v = texture2D(uNoise, aP*.12).r*6. + aP.x*.7 + aP.y*.4;
        alb *= 1. - .07*(1.-smoothstep(0.,.12,abs(fract(v)-.5)));
      } else if (kind == 7.) {
        float g = aP.y*4.; float f = fract(g);
        alb *= .9+.16*hdHash(vec2(floor(g),3.));
        alb *= 1.-.25*(1.-aqAA(.05,min(f,1.-f),aW*4.));
      }
      diffuseColor.rgb = alb;
    `,
    outc: /* glsl */`
      float fx = floor(vAq.z+.5);
      vec3 Vw = normalize(cameraPosition - vHdW);
      vec3 Nw = transformDirectionByInverseViewMatrix(normal, viewMatrix);
      float nv = max(dot(Nw,Vw),0.);
      float aqSun = 1.;
      ${o.shade || ''}
      outgoingLight -= reflectedLight.directDiffuse*(1.-aqSun)*.75;
      float hgt = vHdW.y - uCaus.x;
      if (fx == 3.) {
        outgoingLight = diffuseColor.rgb*(1.25+1.3*nv*nv)*(.94+.06*sin(uTime*2.+vHdW.x+vHdW.z));
      } else if (fx == 10.) {
        float run = .5+.5*sin(vHdW.x*.35+vHdW.z*.3-uTime*2.);
        outgoingLight = diffuseColor.rgb*(1.3+.9*run+1.5*uExcite);
      } else if (fx == 8.) {
        vec3 irid = .5+.5*cos(6.2832*(nv*1.3+vHdW.y*.15+vec3(0.,.33,.67)));
        outgoingLight = mix(outgoingLight, outgoingLight*(.75+.5*irid), .45) + vec3(.9,.95,1.)*smoothstep(.9,.97,nv)*.35;
      } else if (fx == 9.) {
        float fr = 1.-nv;
        vec3 R = reflect(-Vw, Nw);
        float gl2 = smoothstep(.55,.8,sin(R.x*6.+R.y*9.+uTime*.6)*.5+.5);
        float cs = aqCaustic(vHdW.xy+vHdW.zy*.5, 3.);
        outgoingLight = diffuseColor.rgb*(.55+.9*nv) + diffuseColor.rgb*fr*fr*1.6 + vec3(.6,.9,1.)*(cs*.12+gl2*.18) + uExcite*diffuseColor.rgb;
      } else if (fx == 7.) {
        vec3 R = reflect(-Vw, Nw);
        float env = smoothstep(-.3,.6,R.y)*.55 + .45*smoothstep(.2,.5,sin(R.x*5.+R.y*7.+R.z*3.)*.5+.5);
        vec3 g = mix(vec3(.42,.20,.06), vec3(1.25,.82,.30), env);
        outgoingLight = mix(outgoingLight, g*(.55+.5*hdShadow*aqSun+.2), .7);
        outgoingLight += vec3(1.2,1.,.6)*smoothstep(.93,.97,dot(R,uSunDir))*.8;
      } else {
        if (fx == 1.) {
          vec3 H = normalize(Vw+uSunDir);
          outgoingLight += uSunCol*smoothstep(.93,.96,dot(Nw,H))*.35*hdShadow*aqSun;
          outgoingLight += (diffuseColor.rgb*.5+.3)*(1.-nv)*(1.-nv)*.3;
        } else if (fx == 5.) {
          outgoingLight += diffuseColor.rgb*uSunCol*.14*hdShadow;
        }
        // turquoise bounce and dancing caustics thrown up from the pool
        float ck = 1.-smoothstep(0., uCaus.y, hgt);
        ck = pow(ck, 1.3);
        if (ck > .01 && fx != 5. && fx != 4.) {
          float face = 1.-smoothstep(.5,.9,Nw.y);
          vec2 cp = aA.y > .7 ? vHdW.xz : vec2(vHdW.x+vHdW.z*.7, vHdW.y*1.25);
          float cs = aqCaustic(cp, uCaus.w);
          outgoingLight += diffuseColor.rgb*vec3(.10,.55,.70)*ck*face*uCaus.z*.55;
          outgoingLight += (diffuseColor.rgb*.6+.35)*vec3(.35,.95,1.1)*cs*ck*face*uCaus.z*(1.2-.35*hdLit);
        }
      }
      ${o.outc || ''}
    `,
  });
}

export function kitMesh(K, mat, { cast = true, receive = true, name = '' } = {}) {
  const m = new THREE.Mesh(K.geometry(), mat);
  m.castShadow = cast; m.receiveShadow = receive; m.name = name;
  m.matrixAutoUpdate = false;
  return m;
}
export const seg = (n, min = 6) => Math.max(min, Math.round(n * Math.min(1.2, 0.5 + QUALITY.k * 0.5)));
