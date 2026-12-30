import * as THREE from 'three';
import { toon, QUALITY } from '../../../shared.js';
import { Kit, rgb, mix } from '../../../town/kit.js';
import { makeField, FIELD_GLSL } from '../../rock/stone.js';
import { clamp } from '../../../../core.js';

// Surfaces shared by the Elite Four hall and the Champion's stadium.
// aS.x = surface kind, aS.y = extra lift (share of key light kept in shade), aS.z = detail, aS.w = seed.

export { Kit, rgb, mix, makeField, FIELD_GLSL };
export const Q = QUALITY.k;
export const TAU = Math.PI * 2;
export const seg = (n, min = 5) => Math.max(min, Math.round(n * clamp(0.5 + 0.5 * Q, 0.65, 1.15)));
export const count = (n, min = 1) => Math.max(min, Math.round(n * Q));
export const gl = (hex, k = 1) => { const c = new THREE.Color(hex); return `vec3(${(c.r * k).toFixed(4)},${(c.g * k).toFixed(4)},${(c.b * k).toFixed(4)})`; };

export const K_ = { marble: 0, block: 1, gold: 2, glow: 3, plain: 4, gem: 5, frieze: 6, coal: 7, run: 9, metal: 10, statue: 11, coffer: 12, gilt: 13 };

export const PAL = {
  marble: 0xe6e0dc, marbleWarm: 0xeadbc6, marbleCool: 0xb9b8d2,
  lapis: 0x3a3a9c, indigo: 0x4a3cc0, indigoDeep: 0x2a2670, night: 0x1c1a48,
  gold: 0xf0b448, goldDeep: 0xc8862e, ivory: 0xf2e8d4,
};

/** Select a surface for the following primitives. */
export function S(K, col, kind = K_.marble, detail = 0) { K.c = rgb(col); K.layer = kind; K.fx = detail; K.k = 1; K.phase = K.R(); K.uo = K.vo = 0; K.us = 1; return K; }
export const gold = (K, col = PAL.gold) => S(K, col, K_.gold);
export const glow = (K, col, k = 1) => { S(K, col, K_.glow); K.k = k; return K; };
export const gem = (K, col) => S(K, col, K_.gem);

export function kitMesh(parent, K, mat, { cast = false, receive = false, name = '' } = {}) {
  if (!K.n) return null;
  const m = new THREE.Mesh(K.geometry(), mat);
  m.castShadow = cast; m.receiveShadow = receive; m.name = name; m.matrixAutoUpdate = false;
  parent.add(m); K.release();
  return m;
}

export const SDF = /* glsl */`
float lgFill(float d, float aa){ return 1.-smoothstep(-aa, aa, d); }
float lgBand(float d, float w, float aa){ return 1.-smoothstep(w-aa, w+aa, abs(d)); }
vec2 lgRot(vec2 p, float a){ float c=cos(a), s=sin(a); return vec2(c*p.x-s*p.y, s*p.x+c*p.y); }
float lgBox(vec2 p, vec2 b){ vec2 d=abs(p)-b; return length(max(d,0.))+min(max(d.x,d.y),0.); }
// four-point star, radius r
float lgStar(vec2 p, float r, float k){ p=abs(p)/r; if(p.y>p.x) p=p.yx; vec2 n=normalize(vec2(k,1.-k)); return (dot(p-vec2(1.,0.),n))*r; }
// n-point star
float lgStarN(vec2 p, float r, float n, float inner){
  float an=3.14159265/n, a=atan(p.x,p.y+1e-6); a=abs(mod(a+an,2.*an)-an);
  vec2 q=length(p)*vec2(sin(a),cos(a)); vec2 A=vec2(0.,r), B=r*inner*vec2(sin(an),cos(an));
  vec2 e=B-A; vec2 nn=normalize(vec2(-e.y,e.x)); return dot(q-A,nn);
}
// Poké Ball sigil: x = outer disc, y = band gap, z = button ring
vec3 lgBall(vec2 p, float r, float aa){
  float l=length(p);
  float disc=lgFill(l-r,aa);
  float gap=max(lgBand(p.y,r*.09,aa), lgFill(l-r*.36,aa));
  float btn=lgFill(l-r*.2,aa);
  return vec3(disc, gap, btn);
}
// League crest: a winged ball beneath a crown. Returns coverage in a unit square (y up).
float lgCrest(vec2 p, float aa){
  vec3 b=lgBall(p, .34, aa);
  float m=max(b.x*(1.-b.y), b.z);
  vec2 q=vec2(abs(p.x),p.y);
  for(int i=0;i<4;i++){
    float fi=float(i);
    vec2 a=vec2(.40, .02-fi*.07);
    vec2 e=vec2(.98-fi*.13, .52-fi*.27);
    vec2 pa=q-a, ba=e-a; float h=clamp(dot(pa,ba)/dot(ba,ba),0.,1.);
    float w=.075*sin(min(h*1.15+.12,1.)*3.14159)+.012;
    m=max(m, lgFill(length(pa-ba*h)-w, aa));
  }
  // crown
  vec2 c=vec2(q.x, p.y-.47);
  float cr=lgBox(c-vec2(0.,.02), vec2(.2,.035));
  cr=min(cr, max(c.x-(.1-(c.y)*.38), -c.y));
  cr=min(cr, max(abs(c.x-.17)-(.07-c.y*.36), -c.y));
  m=max(m, lgFill(cr,aa));
  // pendant
  vec2 d=vec2(q.x, p.y+.52);
  m=max(m, lgFill(d.x*1.4+abs(d.y)-.14, aa));
  return m;
}
`;

export const MARBLE = /* glsl */`
// x: soft clouding, y: veins
vec2 lgMarble(vec2 p, float seed){
  vec2 w=texture2D(uNoise, p*.11+seed).rg-.5;
  float n=texture2D(uNoise, p*.23+w*.5+seed*1.7).r;
  float f=texture2D(uNoise, p*.9+w).a;
  float v=abs(fract(n*2.6+p.x*.12+p.y*.2+(f-.5)*.25)-.5);
  float vein=(1.-smoothstep(.0,.05,v))*smoothstep(.35,.6,w.x+.5);
  float soft=1.-smoothstep(.0,.22,v);
  return vec2(n*.7+soft*.3, vein);
}
`;

/**
 * One material for all static architecture of an arena.
 * o.ring: radius used to unwrap block courses around the origin. o.block: course size.
 * o.rim: [r,g,b] back light added on grazing edges. o.rimDir: direction it comes from.
 * o.fade: [y0, y1, k] darkens the upper reaches of a hall.
 */
export function leagueMat(F, o = {}) {
  const v3 = (a) => ({ value: new THREE.Vector3(...a) });
  return toon({
    vertexColors: true, key: 'lg-mat', ramp: 0.03, soft: 0.18, rim: 0.1, shade: 0xdcdcf8, amb: o.amb ?? 1.05,
    side: o.side ?? THREE.FrontSide,
    uniforms: {
      ...F,
      uBlk: { value: new THREE.Vector4(...(o.block || [2.4, 1.2]), o.ring || 0, o.lift ?? 0) },
      uRimC: v3(o.rim || [0, 0, 0]), uRimD: { value: new THREE.Vector3(...(o.rimDir || [0, 1, 0])).normalize() },
      uFade: v3(o.fade || [100, 200, 1]), uGoldK: { value: o.goldK ?? 1 },
    },
    vhead: 'attribute vec4 aS; varying vec4 vS; varying vec3 vNw; varying vec2 vT;',
    vert: `vS = aS; vT = uv; vNw = normalize(mat3(modelMatrix)*objectNormal);
#ifdef USE_INSTANCING
      vNw = normalize(mat3(modelMatrix)*mat3(instanceMatrix)*objectNormal);
#endif`,
    fhead: FIELD_GLSL + SDF + MARBLE + 'varying vec4 vS; varying vec3 vNw; varying vec2 vT; uniform vec4 uBlk; uniform vec3 uRimC; uniform vec3 uRimD; uniform vec3 uFade; uniform float uGoldK;',
    frag: /* glsl */`
      float kind = floor(vS.x+.5);
      vec3 Nw = normalize(vNw);
      if (!gl_FrontFacing) Nw = -Nw;
      vec3 aN = abs(Nw);
      vec2 tng = normalize(vec2(-Nw.z, Nw.x)+1e-5);
      vec2 P = aN.y > .75 ? vHdW.xz : vec2(dot(vHdW.xz, tng), vHdW.y);
      vec2 M = aN.y > .75 ? vHdW.xz : vec2(vHdW.x*.8+vHdW.z*.6, vHdW.y+vHdW.z*.3);
      float px = max(length(fwidth(vHdW))*.7, 1e-4);
      vec3 alb = diffuseColor.rgb;
      float gild = 0.;
      if (kind < 1.5 || kind == 11. || kind == 12.) {
        vec2 mb = lgMarble(M*(kind == 11. ? 1.6 : 1.), vS.w*3.);
        float lum = dot(alb, vec3(.3,.5,.2));
        float amt = kind == 11. ? .45 : 1.;
        alb *= 1. + (mb.x-.55)*.22*amt;
        vec3 vc = lum > .25 ? alb*vec3(.72,.72,.86) : alb*1.9+vec3(.03,.03,.06);
        alb = mix(alb, vc, mb.y*.55*amt*(1.-smoothstep(.05,.2,px)));
      }
      if (kind == 1.) {
        vec2 sz = uBlk.xy;
        vec2 b = (uBlk.z > 0. && aN.y < .75) ? vec2(atan(vHdW.z, vHdW.x)*uBlk.z, vHdW.y) : P;
        b /= sz; float row = floor(b.y); b.x += mod(row,2.)*.5;
        vec2 id = floor(b), f = fract(b); vec2 e = min(f,1.-f)*sz; float ed = min(e.x,e.y);
        float fade = 1.-smoothstep(.06,.25,px);
        alb *= 1.+(hdHash(mod(id,251.))-.5)*.14*fade;
        alb *= 1.+.08*(1.-smoothstep(.03,.12,ed))*fade;
        alb *= 1.-.3*lgFill(ed-.025,px)*fade;
      } else if (kind == 6.) {
        // running meander frieze, in metres along uv.x; vS.z = band height
        float hgt = max(vS.z, .2);
        vec2 g = vec2(fract(vT.x/(hgt*1.2)), fract(vT.y/hgt));
        float aa = px/hgt;
        vec2 c = (g-.5)*vec2(1.2,1.);
        float dia = abs(c.x)+abs(c.y);
        float pat = max(lgBand(dia-.3,.045,aa), lgFill(dia-.13,aa));
        pat = max(pat, lgBand(abs(c.y)-.42,.035,aa));
        pat = max(pat, lgFill(length(vec2(abs(c.x)-.6,c.y))-.08,aa));
        gild = mix(pat, .3, smoothstep(.08,.3,aa));
      } else if (kind == 12.) {
        float s = max(vS.z, 1.);
        vec2 c = (fract(vT/s)-.5)*s; float aa = px;
        float d = lgBox(c, vec2(s*.36));
        alb *= mix(.62, 1., smoothstep(-aa,aa,d));
        alb *= 1.-.25*(1.-smoothstep(0.,s*.12,-d))*step(d,0.);
        gild = max(lgBand(d, s*.018, aa), lgFill(lgStar(c, s*.17, .3), aa));
      }
      diffuseColor.rgb = alb;
    `,
    outc: /* glsl */`
      vec4 fld = rkField(vHdW);
      float sunK = max(max(rkSun(vHdW, fld), uBlk.w), vS.y);
      vec3 Vw = normalize(cameraPosition - vHdW);
      float nv = max(dot(Nw,Vw),0.);
      vec3 extra = rkFire(vHdW, fld)*(.8+.2*Nw.y) + rkExtra(vHdW, Nw);
      vec3 lit = reflectedLight.indirectDiffuse + reflectedLight.directDiffuse*sunK + diffuseColor.rgb*extra;
      vec3 R = reflect(-Vw, Nw);
      float fr = 1.-nv;
      lit += uRimC*(diffuseColor.rgb*.7+.3)*smoothstep(.45,.85,fr)*smoothstep(-.2,.6,dot(Nw,uRimD));
      if (kind == 2. || kind == 10. || kind == 13. || gild > 0.) {
        float env = smoothstep(-.4,.7,R.y)*.6 + .4*smoothstep(.25,.6,sin(R.x*5.+R.y*7.+R.z*3.)*.5+.5);
        vec3 tint = kind == 10. || kind == 2. || kind == 13. ? diffuseColor.rgb : vec3(.85,.46,.08);
        vec3 g = tint*mix(vec3(.38,.30,.34), vec3(1.45,1.35,1.2), env)*uGoldK*(.7+.4*sunK);
        g += tint*extra*.8;
        g += (tint*.5+.5)*smoothstep(.9,.96,dot(R,uSunDir))*.7*max(sunK,.3);
        g += tint*fr*fr*.4;
        if (kind == 10.) g = mix(lit, g*.8, .6);
        if (kind == 13.) {
          float md = dot(Nw, normalize(vec3(uSunDir.x*.8, .75, uSunDir.z*.8)));
          g = tint*(uAmbSky*.7 + uSunCol*smoothstep(-.1,.5,md)*1.1)*(.75+.5*env) + vec3(1.,.8,.5)*smoothstep(.92,.97,dot(Nw,normalize(Vw+uSunDir)))*.5 + uRimC*smoothstep(.5,.9,fr)*.5;
        }
        lit = mix(lit, g, (kind == 2. || kind == 10. || kind == 13.) ? .85 : gild);
      } else if (kind == 3.) {
        lit = diffuseColor.rgb*(1.5+1.1*nv*nv)*(.93+.07*sin(uTime*4.+vHdW.x*1.7+vHdW.z))*(1.+uExcite*.6);
      } else if (kind == 9.) {
        float run = .5+.5*sin(atan(vHdW.z,vHdW.x)*12.-uTime*2.2+vHdW.y*.8);
        lit = diffuseColor.rgb*(1.1+1.3*run*run+2.*uExcite);
      } else if (kind == 5.) {
        float gl2 = smoothstep(.6,.85,sin(R.x*6.+R.y*9.+uTime*.7)*.5+.5);
        float pulse = .85+.15*sin(uTime*1.4+vHdW.x*.3);
        lit = (diffuseColor.rgb*(.6+1.1*nv*nv) + diffuseColor.rgb*fr*fr*1.5 + vec3(.8,.8,1.)*gl2*.25)*pulse*(1.+uExcite*.7);
      } else if (kind == 7.) {
        vec2 lp = (vHdW.xz + vHdW.y*.8)*.5;
        float a = texture2D(uNoise, lp + vec2(0., uTime*.05)).b, b = texture2D(uNoise, lp*1.7 - uTime*.04).r;
        lit = diffuseColor.rgb*mix(.5, 3.2, smoothstep(.3,.8,a*.6+b*.6))*(.85+.15*sin(uTime*2.+b*6.))*(1.+uExcite*.5);
      } else if (kind < 1.5 || kind == 11.) {
        vec3 H = normalize(Vw + uSunDir);
        lit += uSunCol*smoothstep(.55,.8,pow(max(dot(Nw,H),0.), 36.))*.16*sunK;
        lit += uAmbSky*fr*fr*fr*.18;
        if (kind == 11.) {
          // sculpted form: a fixed modelling light and a cool edge keep statues legible from any side
          vec3 Lm = normalize(vec3(uSunDir.x*.8, .75, uSunDir.z*.8));
          float md = dot(Nw, Lm);
          lit = diffuseColor.rgb*(uAmbSky*(.55+.35*Nw.y) + uSunCol*smoothstep(-.15,.45,md)*.85*max(sunK,.5) + extra);
          lit += (uAmbSky*.6+vec3(.1))*smoothstep(.6,.9,fr)*.5;
        }
      }
      if (kind != 3. && kind != 5. && kind != 9.) lit *= mix(1., uFade.z, smoothstep(uFade.x, uFade.y, vHdW.y));
      outgoingLight = rkHaze(lit, vHdW);
    `,
  });
}
